import { PeripheralBus } from "./peripheralBus";
import { ScopeRecorder } from "./scopeRecorder";
import { ST841_MAP } from "./st841Map";

export type PortName = "P0" | "P1" | "P2" | "P3";
export type DrawnDeviceId = "sevenSeg" | "ledBar" | "matrix" | "lcd";
export type BoardDrawnLayout = Partial<Record<DrawnDeviceId, {
  x: number; // percent of the 720 x 720 board canvas
  y: number;
  scale: number;
  visible: boolean;
}>>;

export type AdcVrefMode = "auto" | "2.5V" | "5.0V";

export interface ExternalAdcInput {
  voltage: number;
  vrefMode: AdcVrefMode;
}

export interface PortContention {
  port: PortName;
  bit: number;
  mcuLatch: 0 | 1;
  externalDrive: 0 | 1;
}

const PORT_NAMES: readonly PortName[] = ["P0", "P1", "P2", "P3"];

export class Board {
  public readonly bus = new PeripheralBus();
  public readonly scope = new ScopeRecorder();

  private ports: Record<PortName, number> = {
    P0: 0xff,
    P1: 0xff,
    P2: 0x00,
    P3: 0xff,
  };

  // Optional external digital drivers used by the logic-schematic editor.
  // A set mask bit means that an external circuit is actively driving that pin.
  private externalDriveMask: Record<PortName, number> = { P0: 0, P1: 0, P2: 0, P3: 0 };
  private externalDriveValue: Record<PortName, number> = { P0: 0, P1: 0, P2: 0, P3: 0 };

  // Optional external analog voltages connected to ADuC841 AIN0..AIN7.
  private externalAdcChannels = new Map<number, ExternalAdcInput>();
  private lastCapturedAdcVoltage = new Map<number, number>();
  private resetListeners = new Set<() => void>();

  private abortSignal: AbortSignal | null = null;
  public extraDevices: Record<string, any> = {};

  private joystick = { x: 2048, y: 2048 };
  private keypadPressed = new Set<number>();
  private readonly busContext = {
    joystick: this.joystick,
    keypadPressed: this.keypadPressed,
  };
  private inputRevision = 0;
  private visualRevision = 0;

  onReset(listener: () => void): () => void {
    this.resetListeners.add(listener);
    return () => {
      this.resetListeners.delete(listener);
    };
  }

  reset(): void {
    this.scope.reset();
    this.ports = { P0: 0xff, P1: 0xff, P2: 0x00, P3: 0xff };
    this.externalDriveMask = { P0: 0, P1: 0, P2: 0, P3: 0 };
    this.externalDriveValue = { P0: 0, P1: 0, P2: 0, P3: 0 };
    this.joystick.x = 2048;
    this.joystick.y = 2048;
    this.abortSignal = null;
    this.keypadPressed.clear();
    this.inputRevision += 1;
    this.visualRevision += 1;

    for (const device of Object.values(this.extraDevices)) {
      if (device && typeof device.reset === "function") {
        device.reset();
      } else if (device && typeof device.clear === "function") {
        device.clear();
      }
    }
    this.captureAllPortBits();
    this.refreshScopeDerivedSignals();
    this.scope.captureAnalog("joystick", (this.joystick.x / 4095) * 5);
    this.scope.captureDigital("motor", 0);
    this.scope.captureAnalog("audio", 0);

    this.externalAdcChannels.clear();
    this.lastCapturedAdcVoltage.clear();
    for (const listener of Array.from(this.resetListeners)) {
      try {
        listener();
      } catch {
        // Keep board reset resilient even if an external listener throws.
      }
    }
  }

  setSimulationCycle(cycle: number): void {
    this.scope.setCycle(cycle);
  }

  setAbortSignal(signal: AbortSignal): void {
    this.abortSignal = signal;
  }

  formatHex8(v: number): string {
    return "0x" + (v & 0xff).toString(16).padStart(2, "0").toUpperCase();
  }

  readPort(name: PortName): number {
    if (name === "P0") {
      const p36 = this.readBit("P3", 6);
      if (p36 === 0) {
        const busVal = this.bus.read(this.ports.P2, this.busContext);
        return this.applyExternalDrive(name, busVal == null ? 0xff : busVal & 0xff);
      }
    }

    return this.applyExternalDrive(name, this.ports[name] & 0xff);
  }

  getPortRaw(name: PortName): number {
    return this.ports[name] & 0xff;
  }

  writePort(name: PortName, value: number): void {
    const v = value & 0xff;
    const previous = this.ports[name] & 0xff;
    if (previous === v) return;

    const effectivePrevious = this.applyExternalDrive(name, previous);
    const effectiveNext = this.applyExternalDrive(name, v);
    this.ports[name] = v;
    this.visualRevision += 1;
    this.captureChangedPortBits(name, effectivePrevious, effectiveNext);

    if (name === "P2") {
      // ST841 latch write: P2 transition ADR -> 0 in TX mode.
      if (previous !== 0x00 && v === 0x00 && this.readBit("P3", 6) === 1) {
        this.bus.write(previous, this.ports.P0 & 0xff);
      }
    }

    if (name === "P2" || name === "P3") {
      this.refreshScopeDerivedSignals();
    }
  }

  applyCpuPorts(ports: { p0: number; p1: number; p2: number; p3: number }): void {
    this.applyCpuPortValues(ports.p0, ports.p1, ports.p2, ports.p3);
  }

  applyCpuPortValues(p0: number, p1: number, p2: number, p3: number): void {
    // Keep latch semantics and oscilloscope recording centralized in writePort().
    this.writePort("P3", p3 & 0xff);
    this.writePort("P1", p1 & 0xff);
    this.writePort("P0", p0 & 0xff);
    this.writePort("P2", p2 & 0xff);
  }

  readBit(name: PortName, bit: number): 0 | 1 {
    const v = (this.readPort(name) >>> bit) & 1;
    return (v ? 1 : 0) as 0 | 1;
  }

  setExternalDigitalDrive(name: PortName, bit: number, value: 0 | 1 | null): void {
    if (!Number.isInteger(bit) || bit < 0 || bit > 7) return;
    const before = this.readBit(name, bit);
    const mask = 1 << bit;
    if (value == null) {
      this.externalDriveMask[name] &= ~mask;
      this.externalDriveValue[name] &= ~mask;
    } else {
      this.externalDriveMask[name] |= mask;
      if (value) this.externalDriveValue[name] |= mask;
      else this.externalDriveValue[name] &= ~mask;
    }
    this.inputRevision += 1;
    const after = this.readBit(name, bit);
    if (after !== before) {
      this.visualRevision += 1;
      this.captureEffectivePortBit(name, bit);
      if (name === "P3" && bit === 6) {
        this.refreshScopeDerivedSignals();
      }
    }
  }

  getExternalDigitalDrive(name: PortName, bit: number): 0 | 1 | null {
    if (!Number.isInteger(bit) || bit < 0 || bit > 7) return null;
    const mask = 1 << bit;
    if ((this.externalDriveMask[name] & mask) === 0) return null;
    return (this.externalDriveValue[name] & mask) !== 0 ? 1 : 0;
  }

  setExternalDigitalDrives(
    drives: Array<{ port: PortName; bit: number; value: 0 | 1 }>,
  ): PortContention[] {
    const before: Record<PortName, number> = {
      P0: this.readPort("P0"),
      P1: this.readPort("P1"),
      P2: this.readPort("P2"),
      P3: this.readPort("P3"),
    };

    const nextMask: Record<PortName, number> = { P0: 0, P1: 0, P2: 0, P3: 0 };
    const nextValue: Record<PortName, number> = { P0: 0, P1: 0, P2: 0, P3: 0 };
    for (const drive of drives) {
      if (!drive || !(drive.port in nextMask)) continue;
      if (!Number.isInteger(drive.bit) || drive.bit < 0 || drive.bit > 7) continue;
      const mask = 1 << drive.bit;
      nextMask[drive.port] |= mask;
      if (drive.value) nextValue[drive.port] |= mask;
      else nextValue[drive.port] &= ~mask;
    }

    const maskChanged =
      nextMask.P0 !== this.externalDriveMask.P0 ||
      nextMask.P1 !== this.externalDriveMask.P1 ||
      nextMask.P2 !== this.externalDriveMask.P2 ||
      nextMask.P3 !== this.externalDriveMask.P3 ||
      nextValue.P0 !== this.externalDriveValue.P0 ||
      nextValue.P1 !== this.externalDriveValue.P1 ||
      nextValue.P2 !== this.externalDriveValue.P2 ||
      nextValue.P3 !== this.externalDriveValue.P3;

    this.externalDriveMask = nextMask;
    this.externalDriveValue = nextValue;
    if (maskChanged) {
      this.inputRevision += 1;
    }

    for (const name of PORT_NAMES) {
      const after = this.readPort(name);
      const changed = (before[name] ^ after) & 0xff;
      if (changed === 0) continue;
      this.visualRevision += 1;
      for (let bit = 0; bit < 8; bit += 1) {
        if (((changed >>> bit) & 1) === 0) continue;
        this.captureEffectivePortBit(name, bit);
      }
      if (name === "P3" && ((changed >>> 6) & 1) !== 0) {
        this.refreshScopeDerivedSignals();
      }
    }

    return this.getAllPortContentions();
  }

  getPortContention(name: PortName, bit: number): PortContention | null {
    if (!Number.isInteger(bit) || bit < 0 || bit > 7) return null;
    const mask = 1 << bit;
    if ((this.externalDriveMask[name] & mask) === 0) return null;
    const externalDrive: 0 | 1 = (this.externalDriveValue[name] & mask) !== 0 ? 1 : 0;
    const mcuLatch: 0 | 1 = ((this.ports[name] >>> bit) & 1) !== 0 ? 1 : 0;
    if (externalDrive === 1 && mcuLatch === 0) {
      return { port: name, bit, mcuLatch, externalDrive };
    }
    return null;
  }

  getAllPortContentions(): PortContention[] {
    const contentions: PortContention[] = [];
    for (const port of PORT_NAMES) {
      const drivenMask = this.externalDriveMask[port] & 0xff;
      if (drivenMask === 0) continue;
      const drivenHigh = drivenMask & (this.externalDriveValue[port] & 0xff);
      const conflictMask = drivenHigh & (~this.ports[port] & 0xff);
      if (conflictMask === 0) continue;
      for (let bit = 0; bit < 8; bit += 1) {
        if (((conflictMask >>> bit) & 1) === 0) continue;
        contentions.push({ port, bit, mcuLatch: 0, externalDrive: 1 });
      }
    }
    return contentions;
  }

  setExternalAdcChannel(
    channel: number,
    voltage: number | null,
    vrefMode: AdcVrefMode = "auto",
  ): void {
    if (!Number.isInteger(channel) || channel < 0 || channel > 7) return;
    if (voltage == null || !Number.isFinite(voltage)) {
      if (this.externalAdcChannels.delete(channel)) {
        this.inputRevision += 1;
      }
      this.lastCapturedAdcVoltage.delete(channel);
      return;
    }
    const previous = this.externalAdcChannels.get(channel);
    this.externalAdcChannels.set(channel, { voltage, vrefMode });
    if (!previous || previous.voltage !== voltage || previous.vrefMode !== vrefMode) {
      this.inputRevision += 1;
    }
    const lastCaptured = this.lastCapturedAdcVoltage.get(channel);
    if (!previous || lastCaptured === undefined || Math.abs(lastCaptured - voltage) > 1e-4) {
      this.lastCapturedAdcVoltage.set(channel, voltage);
      this.scope.captureAnalog(`AIN${channel}`, voltage);
    }
  }

  getExternalAdcChannel(channel: number): ExternalAdcInput | null {
    if (!Number.isInteger(channel) || channel < 0 || channel > 7) return null;
    const entry = this.externalAdcChannels.get(channel);
    return entry ? { ...entry } : null;
  }

  getExternalAdcChannels(): Map<number, ExternalAdcInput> {
    const result = new Map<number, ExternalAdcInput>();
    for (const [channel, entry] of this.externalAdcChannels.entries()) {
      result.set(channel, { ...entry });
    }
    return result;
  }

  clearExternalAdcChannels(): void {
    if (this.externalAdcChannels.size > 0) {
      this.inputRevision += 1;
    }
    this.externalAdcChannels.clear();
    this.lastCapturedAdcVoltage.clear();
  }

  writeBit(name: PortName, bit: number, value: 0 | 1): void {
    const mask = 1 << bit;
    const cur = this.ports[name] & 0xff;
    this.writePort(name, value ? cur | mask : cur & ~mask);
  }

  async delay(ms: number): Promise<void> {
    const clamped = Math.max(0, Math.min(60_000, ms | 0));
    await new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(resolve, clamped);
      const sig = this.abortSignal;
      if (!sig) return;
      const onAbort = () => {
        window.clearTimeout(t);
        sig.removeEventListener("abort", onAbort);
        reject(new Error("Aborted"));
      };
      if (sig.aborted) return onAbort();
      sig.addEventListener("abort", onAbort);
    });
  }

  setJoystick(x: number, y: number): void {
    const nextX = clamp(x);
    const nextY = clamp(y);
    if (nextX === this.joystick.x && nextY === this.joystick.y) return;
    this.joystick.x = nextX;
    this.joystick.y = nextY;
    this.inputRevision += 1;
    this.extraDevices.adc?.set(this.joystick.x, this.joystick.y);
    this.scope.captureAnalog("joystick", (this.joystick.x / 4095) * 5);
  }

  getJoystick(): { x: number; y: number } {
    return { ...this.joystick };
  }

  getInputRevision(): number {
    return this.inputRevision;
  }

  getVisualRevision(): number {
    return this.visualRevision;
  }

  keypadPress(index: number, hold = true): void {
    const wasPressed = this.keypadPressed.has(index);
    this.keypadPressed.add(index);
    if (!wasPressed) this.inputRevision += 1;
    this.extraDevices.keypad?.press(index);
    if (!hold) {
      this.keypadPressed.delete(index);
      this.inputRevision += 1;
      this.extraDevices.keypad?.release(index);
    }
  }

  keypadRelease(index: number): void {
    if (this.keypadPressed.delete(index)) this.inputRevision += 1;
    this.extraDevices.keypad?.release(index);
  }

  getPressedKeys(): number[] {
    return Array.from(this.keypadPressed).sort((a, b) => a - b);
  }

  getKeypadBusPreview(): { col1: number; col2: number; col3: number } {
    const col1 = this.bus.read(0x60, this.busContext);
    const col2 = this.bus.read(0x50, this.busContext);
    const col3 = this.bus.read(0x30, this.busContext);
    return {
      col1: (col1 ?? 0xff) & 0xff,
      col2: (col2 ?? 0xff) & 0xff,
      col3: (col3 ?? 0xff) & 0xff,
    };
  }

  private applyExternalDrive(name: PortName, latchValue: number): number {
    const mask = this.externalDriveMask[name] & 0xff;
    const external = this.externalDriveValue[name] & 0xff;
    // 8051 GPIO is quasi-bidirectional: an externally driven low always wins;
    // a driven high cannot force a pin high while the MCU latch drives it low.
    return (latchValue & (~mask | external)) & 0xff;
  }

  private captureEffectivePortBit(name: PortName, bit: number): void {
    this.scope.captureDigital(`${name}.${bit}`, this.readBit(name, bit) === 1);
  }

  private captureAllPortBits(): void {
    for (const name of ["P0", "P1", "P2", "P3"] as PortName[]) {
      const value = this.ports[name] & 0xff;
      for (let bit = 0; bit < 8; bit += 1) {
        this.scope.captureDigital(`${name}.${bit}`, ((value >>> bit) & 1) === 1);
      }
    }
  }

  private captureChangedPortBits(name: PortName, previous: number, next: number): void {
    const changed = (previous ^ next) & 0xff;
    for (let bit = 0; bit < 8; bit += 1) {
      if (((changed >>> bit) & 1) === 0) continue;
      this.scope.captureDigital(`${name}.${bit}`, ((next >>> bit) & 1) === 1);
    }
  }

  private refreshScopeDerivedSignals(): void {
    const address = this.ports.P2 & 0xff;
    const txMode = this.readBit("P3", 6) === 1;
    const rxMode = !txMode;
    const writeSelected = txMode && address !== 0;

    // General channel is the real peripheral address/write gate, not a template.
    this.scope.captureDigital("general", writeSelected);
    this.scope.captureDigital(
      "sevenSeg",
      writeSelected && ST841_MAP.sevenSegAddrs.some((item) => item === address),
    );
    this.scope.captureDigital("ledBar", writeSelected && address === ST841_MAP.ledBarAddr);
    this.scope.captureDigital(
      "matrix",
      writeSelected && (address === ST841_MAP.matrixRowsAddr || address === ST841_MAP.matrixColsAddr),
    );
    this.scope.captureDigital("lcd", writeSelected && address === ST841_MAP.lcdAddr);
    this.scope.captureDigital("keypad", rxMode && isKeypadAddress(address));
  }

  render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    theme: "dark" | "light" = "dark",
    deviceLayout?: BoardDrawnLayout,
  ): void {
    const light = theme === "light";
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = light ? "#d9e1e9" : "#18212c";
    ctx.fillRect(0, 0, w, h);

    const boardX = 0;
    const boardY = 0;
    const boardW = w;
    const boardH = h;

    ctx.fillStyle = light ? "#d9e1e9" : "#18212c";
    ctx.strokeStyle = light ? "#8f9eae" : "#394758";
    ctx.lineWidth = 2;
    roundRect(ctx, boardX, boardY, boardW, boardH, 12, true, false);
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, boardX, boardY, boardW, boardH, 14, false, false);
    ctx.clip();
    const drawDevice = (id: DrawnDeviceId, x: number, y: number) => {
      const layout = deviceLayout?.[id];
      if (layout?.visible === false) return;
      const device = this.extraDevices[id];
      if (!device?.render) return;
      ctx.save();
      ctx.translate(layout ? w * layout.x / 100 : x, layout ? h * layout.y / 100 : y);
      const scale = layout?.scale ?? 1;
      ctx.scale(scale, scale);
      device.render(ctx, 0, 0);
      ctx.restore();
    };
    drawDevice("sevenSeg", boardX + boardW - 282, boardY + 34);
    drawDevice("ledBar", boardX + 28, boardY + 178);
    drawDevice("matrix", boardX + 72, boardY + 256);
    drawDevice("lcd", boardX + boardW - 306, boardY + 252);
    ctx.restore();
  }
}

function isKeypadAddress(address: number): boolean {
  const value = address & 0xff;
  return (
    value === 0xef ||
    value === 0xdf ||
    value === 0xbf ||
    value === 0x60 ||
    value === 0x50 ||
    value === 0x30
  );
}

function clamp(v: number): number {
  return Math.max(0, Math.min(4095, v | 0));
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: boolean,
  stroke: boolean,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}
