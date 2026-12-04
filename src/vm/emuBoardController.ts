import { Board, type AdcVrefMode } from "./board";
import { Emu8051Wasm, parseIntelHex } from "./emu8051Wasm";
import { SFR, ST841_MAP } from "./st841Map";
import { ADUC841_MACHINE_CYCLE_HZ } from "./scopeRecorder";

export type CpuTraceEntry = {
  pc: number;
  opcode: number;
  acc: number;
  p0: number;
  p2: number;
  tick: number;
};

type PortKey = "p0" | "p1" | "p2" | "p3";
type PortAccess = { readonly port: PortKey; readonly kind: "write" | "rmw" };

const PORT_WRITE: Record<PortKey, PortAccess> = {
  p0: { port: "p0", kind: "write" },
  p1: { port: "p1", kind: "write" },
  p2: { port: "p2", kind: "write" },
  p3: { port: "p3", kind: "write" },
};

const PORT_RMW: Record<PortKey, PortAccess> = {
  p0: { port: "p0", kind: "rmw" },
  p1: { port: "p1", kind: "rmw" },
  p2: { port: "p2", kind: "rmw" },
  p3: { port: "p3", kind: "rmw" },
};

export class EmuBoardController {
  private emu: Emu8051Wasm | null = null;
  private rafId = 0;
  private running = false;
  private adcPending: { channel: number; ticksLeft: number } | null = null;
  private instructions = 0;
  private machineCycles = 0;
  private pwmScopeActive = false;
  private pwmScopeDuty = 0;
  private pwmScopeFrequencyHz = 0;
  private pwmScopeLastLevel: 0 | 1 = 0;
  private lastAudioDac0 = -1;
  private lastPwmRegisters = [-1, -1, -1, -1, -1];
  private lastAudioRegisters = [-1, -1, -1, -1, -1];
  private lastAdcConfig = -1;
  private lastAdcInputRevision = -1;
  private lastAdcLow = -1;
  private lastAdcHigh = -1;
  private batchSize = 184320;
  private speedMultiplier = 1;
  private runCycleDebt = 0;
  private lastRunFrameMs = 0;
  private portLatches = { p0: 0xff, p1: 0xff, p2: 0x00, p3: 0xff };
  private preTickEffective = { p0: 0xff, p1: 0xff, p2: 0x00, p3: 0xff };
  private static readonly TIMER0_ACCEL = 6;
  private static readonly TRACE_SAMPLE_WHILE_RUN = 64;
  private static readonly TRACE_CAPACITY = 400;
  private static readonly RUN_FRAME_BUDGET_MS = 12;
  private traceEnabled = false;
  private trace: Array<CpuTraceEntry | undefined> = new Array(
    EmuBoardController.TRACE_CAPACITY,
  );
  private traceStart = 0;
  private traceCount = 0;

  constructor(private board: Board) {}

  async init(): Promise<void> {
    if (!this.emu) {
      this.emu = await Emu8051Wasm.create();
      this.seedPorts();
    }
  }

  async reset(): Promise<void> {
    await this.init();
    this.stop();
    this.emu?.reset(true);
    this.board.reset();
    this.adcPending = null;
    this.instructions = 0;
    this.machineCycles = 0;
    this.pwmScopeActive = false;
    this.pwmScopeDuty = 0;
    this.pwmScopeFrequencyHz = 0;
    this.pwmScopeLastLevel = 0;
    this.lastAudioDac0 = -1;
    this.lastPwmRegisters.fill(-1);
    this.lastAudioRegisters.fill(-1);
    this.lastAdcConfig = -1;
    this.lastAdcInputRevision = -1;
    this.lastAdcLow = -1;
    this.lastAdcHigh = -1;
    this.board.setSimulationCycle(0);
    this.clearTrace();
    this.portLatches = { p0: 0xff, p1: 0xff, p2: 0x00, p3: 0xff };
    this.preTickEffective = { ...this.portLatches };
    this.seedPorts();
    this.syncCpuToBoard();
  }

  async loadHex(hexText: string): Promise<number> {
    await this.reset();
    const image = parseIntelHex(hexText);
    // Model full 64K ROM. Empty addresses are NOP so ORG gaps are valid.
    for (let addr = 0; addr <= 0xffff; addr++) {
      this.emu?.writeCode(addr, 0x00);
    }
    for (const item of image) {
      this.emu?.writeCode(item.addr, item.value);
    }
    this.syncCpuToBoard();
    return image.length;
  }

  step(instructions = 1, deadlineMs = Number.POSITIVE_INFINITY): number {
    if (!this.emu) return 0;
    let executed = 0;
    for (let index = 0; index < instructions; index++) {
      if ((index & 0xff) === 0 && performance.now() >= deadlineMs) break;
      this.board.setSimulationCycle(this.machineCycles);
      const pc = this.emu.getPC() & 0xffff;
      const opcode = this.emu.readCode(pc) & 0xff;
      const op1 = this.emu.readCode((pc + 1) & 0xffff) & 0xff;
      const isMovAP0 = opcode === 0xe5 && op1 === SFR.p0;
      const prePcon = this.emu.getSfr(SFR.pcon) & 0xff;
      const portAccess = this.decodePortAccess(pc, opcode, op1);
      const shouldTrace = this.traceEnabled && (
        !this.running || index % EmuBoardController.TRACE_SAMPLE_WHILE_RUN === 0
      );

      this.syncBoardInputsToCpu();
      // Make MOV A,P0 always sample live keypad value in RX mode.
      if (isMovAP0) {
        this.board.applyCpuPortValues(
          this.portLatches.p0,
          this.portLatches.p1,
          this.portLatches.p2,
          this.portLatches.p3,
        );
        if (this.board.readBit("P3", 6) === 0) {
          const p0Effective = this.board.readPort("P0");
          this.emu.setSfr(SFR.p0, p0Effective);
          this.preTickEffective.p0 = p0Effective;
        }
      }
      // Real 8051 RMW instructions read the output latch rather than the external pin,
      // preventing externally pulled-low sibling bits from being corrupted.
      if (portAccess && portAccess.kind === "rmw") {
        this.emu.setSfr(portKeyToSfr(portAccess.port), this.portLatches[portAccess.port]);
      }

      const instructionStarted = this.emu.tick();
      this.machineCycles += 1;
      this.board.setSimulationCycle(this.machineCycles);
      const instructionExecuted = instructionStarted && (prePcon & 0x03) === 0;
      if (instructionStarted) {
        this.instructions += 1;
        if (shouldTrace) {
          this.pushTrace({
            pc,
            opcode,
            acc: this.emu.getSfr(SFR.acc) & 0xff,
            p0: this.emu.getSfr(SFR.p0) & 0xff,
            p2: this.emu.getSfr(SFR.p2) & 0xff,
            tick: this.instructions,
          });
        }
        this.syncCpuToBoard(instructionExecuted ? portAccess : null, instructionExecuted);
      }
      this.servicePwmScope();
      executed += 1;
    }
    return executed;
  }

  setSpeed(batchSize: number): void {
    this.speedMultiplier = Math.max(1 / 16700, Number(batchSize) / 16700);
    this.batchSize = Math.max(1, Math.min(500000, batchSize | 0));
  }

  run(batchSize = this.batchSize): void {
    if (!this.emu || this.running) return;
    this.batchSize = Math.max(1, Math.min(500000, batchSize | 0));
    this.running = true;
    this.runCycleDebt = 0;
    this.lastRunFrameMs = performance.now();

    const frame = (frameTimeMs: number) => {
      if (!this.running) return;
      const elapsedMs = Math.max(0, Math.min(100, frameTimeMs - this.lastRunFrameMs));
      this.lastRunFrameMs = frameTimeMs;
      const targetCyclesPerSecond = ADUC841_MACHINE_CYCLE_HZ * this.speedMultiplier;
      const maxDebt = targetCyclesPerSecond * 0.25;
      this.runCycleDebt = Math.min(
        maxDebt,
        this.runCycleDebt + (elapsedMs / 1000) * targetCyclesPerSecond,
      );
      const requestedCycles = Math.min(500000, Math.floor(this.runCycleDebt));
      if (requestedCycles > 0) {
        const completedCycles = this.step(
          requestedCycles,
          performance.now() + EmuBoardController.RUN_FRAME_BUDGET_MS,
        );
        this.runCycleDebt = Math.max(0, this.runCycleDebt - completedCycles);
      }
      this.rafId = window.requestAnimationFrame(frame);
    };

    this.rafId = window.requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    this.runCycleDebt = 0;
    this.lastRunFrameMs = 0;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  getPC(): number {
    return this.emu?.getPC() ?? 0;
  }

  getSfr(addr: number): number {
    return this.emu?.getSfr(addr) ?? 0;
  }

  setSfr(addr: number, value: number): void {
    const v = value & 0xff;
    this.emu?.setSfr(addr, v);
    const isPort = addr === SFR.p0 || addr === SFR.p1 || addr === SFR.p2 || addr === SFR.p3;
    if (addr === SFR.p0) this.portLatches.p0 = v;
    if (addr === SFR.p1) this.portLatches.p1 = v;
    if (addr === SFR.p2) this.portLatches.p2 = v;
    if (addr === SFR.p3) this.portLatches.p3 = v;
    if (isPort) {
      this.board.applyCpuPortValues(
        this.portLatches.p0,
        this.portLatches.p1,
        this.portLatches.p2,
        this.portLatches.p3,
      );
      this.serviceAudio();
    }
  }

  readCode(addr: number): number {
    return this.emu?.readCode(addr) ?? 0;
  }

  readIram(addr: number): number {
    return this.emu?.readIram(addr) ?? 0;
  }

  writeIram(addr: number, value: number): void {
    this.emu?.writeIram(addr, value & 0xff);
  }

  readXram(addr: number): number {
    return this.emu?.readXram(addr) ?? 0;
  }

  getInstructionCount(): number {
    return this.instructions;
  }

  getMachineCycleCount(): number {
    return this.machineCycles;
  }

  getSimulationTimeSeconds(): number {
    return this.machineCycles / ADUC841_MACHINE_CYCLE_HZ;
  }

  getAdcReferenceVoltage(mode: AdcVrefMode = "auto"): number {
    if (mode === "2.5V") return 2.5;
    if (mode === "5.0V") return 5.0;
    const adcon1 = this.emu?.getSfr(ST841_MAP.adc.adcon1) ?? 0;
    return (adcon1 & 0x40) !== 0 ? 5.0 : 2.5;
  }

  getTrace(limit = 40): CpuTraceEntry[] {
    const requested = Math.max(1, Math.min(200, limit | 0));
    const count = Math.min(requested, this.traceCount);
    const result: CpuTraceEntry[] = [];
    const first =
      (this.traceStart + this.traceCount - count) % EmuBoardController.TRACE_CAPACITY;
    for (let index = 0; index < count; index += 1) {
      const entry = this.trace[(first + index) % EmuBoardController.TRACE_CAPACITY];
      if (entry) result.push(entry);
    }
    return result;
  }

  clearTrace(): void {
    this.trace.fill(undefined);
    this.traceStart = 0;
    this.traceCount = 0;
  }

  setTraceEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next === this.traceEnabled) return;
    this.traceEnabled = next;
    if (!next) this.clearTrace();
  }

  private seedPorts(): void {
    this.emu?.setSfr(SFR.p0, 0xff);
    this.emu?.setSfr(SFR.p1, 0xff);
    // Real 8051 reset stack pointer.
    this.emu?.setSfr(SFR.sp, 0x07);
    this.emu?.setSfr(SFR.p2, 0x00);
    this.emu?.setSfr(SFR.p3, 0xff);
    this.portLatches = { p0: 0xff, p1: 0xff, p2: 0x00, p3: 0xff };
    this.preTickEffective = { ...this.portLatches };
    this.emu?.setSfr(ST841_MAP.adc.adcon1, 0x00);
    this.emu?.setSfr(ST841_MAP.adc.adcon2, 0x00);
    this.emu?.setSfr(ST841_MAP.adc.dataLow, 0x00);
    this.emu?.setSfr(ST841_MAP.adc.dataHigh, 0x00);
  }

  private syncBoardInputsToCpu(): void {
    if (!this.emu) return;
    this.serviceTimer0();
    this.serviceAdc();
    this.servicePwm();

    // Preserve MCU output latches separately from externally driven pin levels.
    this.board.applyCpuPortValues(
      this.portLatches.p0,
      this.portLatches.p1,
      this.portLatches.p2,
      this.portLatches.p3,
    );
    this.preTickEffective.p0 = this.board.readPort("P0");
    this.preTickEffective.p1 = this.board.readPort("P1");
    this.preTickEffective.p2 = this.board.readPort("P2");
    this.preTickEffective.p3 = this.board.readPort("P3");
    this.emu.setSfr(SFR.p0, this.preTickEffective.p0);
    this.emu.setSfr(SFR.p1, this.preTickEffective.p1);
    this.emu.setSfr(SFR.p2, this.preTickEffective.p2);
    this.emu.setSfr(SFR.p3, this.preTickEffective.p3);

    // In RX mode the keypad / future peripherals can additionally drive P0.
    if (((this.preTickEffective.p3 >> 6) & 1) === 0) {
      this.emu.setSfr(SFR.p0, this.board.readPort("P0"));
      this.preTickEffective.p0 = this.emu.getSfr(SFR.p0) & 0xff;
    }
  }

  private decodePortAccess(pc: number, opcode: number, op1: number): PortAccess | null {
    switch (opcode) {
      case 0x10:
      case 0x92:
      case 0xb2:
      case 0xc2:
      case 0xd2: {
        const port = bitAddressToPortKey(op1);
        return port ? PORT_RMW[port] : null;
      }

      case 0x05:
      case 0x15:
      case 0x42:
      case 0x43:
      case 0x52:
      case 0x53:
      case 0x62:
      case 0x63:
      case 0xc5:
      case 0xd5: {
        const port = sfrAddressToPortKey(op1);
        return port ? PORT_RMW[port] : null;
      }

      case 0x75:
      case 0x88:
      case 0x89:
      case 0x8a:
      case 0x8b:
      case 0x8c:
      case 0x8d:
      case 0x8e:
      case 0x8f:
      case 0xd0:
      case 0xf5: {
        const port = sfrAddressToPortKey(op1);
        return port ? PORT_WRITE[port] : null;
      }

      case 0x85: {
        if (!this.emu) return null;
        const op2 = this.emu.readCode((pc + 2) & 0xffff) & 0xff;
        const port = sfrAddressToPortKey(op2);
        return port ? PORT_WRITE[port] : null;
      }

      case 0x86:
      case 0x87: {
        if (!this.emu) return null;
        const bank = (this.emu.getSfr(SFR.psw) >> 3) & 0x03;
        const targetAddr = this.emu.readIram((opcode & 1) + 8 * bank) & 0xff;
        const port = sfrAddressToPortKey(targetAddr);
        return port ? PORT_WRITE[port] : null;
      }

      default:
        return null;
    }
  }

  private syncCpuToBoard(
    executedPortAccess: PortAccess | null = null,
    instructionExecuted = false,
  ): void {
    if (!this.emu) return;
    const after = {
      p0: this.emu.getSfr(SFR.p0) & 0xff,
      p1: this.emu.getSfr(SFR.p1) & 0xff,
      p2: this.emu.getSfr(SFR.p2) & 0xff,
      p3: this.emu.getSfr(SFR.p3) & 0xff,
    };
    if (instructionExecuted) {
      for (const name of ["p0", "p1", "p2", "p3"] as const) {
        if (executedPortAccess && executedPortAccess.port === name) {
          this.portLatches[name] = after[name];
        } else if (after[name] !== this.preTickEffective[name]) {
          this.portLatches[name] = after[name];
        }
      }
    }
    this.emu.setSfr(SFR.p0, this.portLatches.p0);
    this.emu.setSfr(SFR.p1, this.portLatches.p1);
    this.emu.setSfr(SFR.p2, this.portLatches.p2);
    this.emu.setSfr(SFR.p3, this.portLatches.p3);
    this.board.applyCpuPortValues(
      this.portLatches.p0,
      this.portLatches.p1,
      this.portLatches.p2,
      this.portLatches.p3,
    );
    this.serviceAudio();
  }

  private serviceAdc(): void {
    if (!this.emu) return;

    const adcon1 = this.emu.getSfr(ST841_MAP.adc.adcon1) & 0xff;
    const adcon2 = this.emu.getSfr(ST841_MAP.adc.adcon2) & 0xff;
    const channel = adcon2 & 0x0f;
    const inputRevision = this.board.getInputRevision();
    const config = ((adcon1 & 0x40) << 8) | (adcon2 & ~(ST841_MAP.adc.sconvMask | ST841_MAP.adc.adciMask));
    const needsSample =
      config !== this.lastAdcConfig ||
      inputRevision !== this.lastAdcInputRevision ||
      this.lastAdcLow < 0 ||
      this.lastAdcHigh < 0;

    if (needsSample) {
      const joystick = this.board.getJoystick();
      const sample = this.readAdcChannel(channel, joystick);
      this.lastAdcLow = sample & 0xff;
      this.lastAdcHigh = ((channel & 0x0f) << 4) | ((sample >> 8) & 0x0f);
      this.lastAdcConfig = config;
      this.lastAdcInputRevision = inputRevision;
    }

    if ((this.emu.getSfr(ST841_MAP.adc.dataLow) & 0xff) !== this.lastAdcLow) {
      this.emu.setSfr(ST841_MAP.adc.dataLow, this.lastAdcLow);
    }
    if ((this.emu.getSfr(ST841_MAP.adc.dataHigh) & 0xff) !== this.lastAdcHigh) {
      this.emu.setSfr(ST841_MAP.adc.dataHigh, this.lastAdcHigh);
    }

    // Keep lab snippets unblocked: conversion is treated as always-ready.
    const nextAdcon2 =
      (this.emu.getSfr(ST841_MAP.adc.adcon2) & ~ST841_MAP.adc.sconvMask) |
      ST841_MAP.adc.adciMask;
    if (nextAdcon2 !== adcon2) this.emu.setSfr(ST841_MAP.adc.adcon2, nextAdcon2);
  }

  private serviceTimer0(): void {
    if (!this.emu) return;
    const tcon = this.emu.getSfr(SFR.tcon) & 0xff;
    const tmod = this.emu.getSfr(SFR.tmod) & 0xff;
    const tr0 = (tcon & 0x10) !== 0;
    if (!tr0) return;

    const mode = tmod & 0x03;
    if (mode !== 0x01) return; // Lab code uses 16-bit mode

    const current =
      ((this.emu.getSfr(SFR.th0) & 0xff) << 8) |
      (this.emu.getSfr(SFR.tl0) & 0xff);
    const advanced = current + EmuBoardController.TIMER0_ACCEL;
    const next = advanced & 0xffff;
    if (advanced > 0xffff) {
      this.emu.setSfr(SFR.tcon, (tcon | 0x20) & 0xff); // TF0=1
    }
    this.emu.setSfr(SFR.tl0, next & 0xff);
    this.emu.setSfr(SFR.th0, (next >> 8) & 0xff);
  }

  private readAdcChannel(
    channel: number,
    joystick: { x: number; y: number },
  ): number {
    const ch = channel & 0x0f;
    const external = this.board.getExternalAdcChannel(ch);
    if (external != null) {
      const vref = this.getAdcReferenceVoltage(external.vrefMode);
      if (!Number.isFinite(external.voltage) || vref <= 0) return 0;
      return Math.max(0, Math.min(4095, Math.round((external.voltage / vref) * 4095)));
    }

    switch (ch) {
      case ST841_MAP.adc.xChannel:
        return mapJoystickToLabLevel(selectLabJoystickAxis(joystick.x, joystick.y));
      case ST841_MAP.adc.yChannel:
        return mapJoystickToLabLevel(selectLabJoystickAxis(joystick.y, joystick.x));
      case 0x00:
        return joystick.x & 0x0fff;
      case 0x01:
        return joystick.y & 0x0fff;
      case 0x0b:
        return 0;
      case 0x0c:
        return 0x0fff;
      default:
        return 0x0800;
    }
  }

  private pushTrace(entry: CpuTraceEntry): void {
    const capacity = EmuBoardController.TRACE_CAPACITY;
    if (this.traceCount < capacity) {
      this.trace[(this.traceStart + this.traceCount) % capacity] = entry;
      this.traceCount += 1;
      return;
    }
    this.trace[this.traceStart] = entry;
    this.traceStart = (this.traceStart + 1) % capacity;
  }

  private servicePwm(): void {
    if (!this.emu) return;

    const motor = this.board.extraDevices.motor;
    if (!motor || typeof motor.setPwmState !== "function") return;

    const pwmcon = this.emu.getSfr(SFR.pwmcon) & 0xff;
    const pwm0 =
      ((this.emu.getSfr(SFR.pwm0h) & 0xff) << 8) |
      (this.emu.getSfr(SFR.pwm0l) & 0xff);
    const pwm1 =
      ((this.emu.getSfr(SFR.pwm1h) & 0xff) << 8) |
      (this.emu.getSfr(SFR.pwm1l) & 0xff);
    const pwm0h = (pwm0 >> 8) & 0xff;
    const pwm0l = pwm0 & 0xff;
    const pwm1h = (pwm1 >> 8) & 0xff;
    const pwm1l = pwm1 & 0xff;
    if (
      this.lastPwmRegisters[0] === pwmcon &&
      this.lastPwmRegisters[1] === pwm0h &&
      this.lastPwmRegisters[2] === pwm0l &&
      this.lastPwmRegisters[3] === pwm1h &&
      this.lastPwmRegisters[4] === pwm1l
    ) {
      return;
    }
    this.lastPwmRegisters[0] = pwmcon;
    this.lastPwmRegisters[1] = pwm0h;
    this.lastPwmRegisters[2] = pwm0l;
    this.lastPwmRegisters[3] = pwm1h;
    this.lastPwmRegisters[4] = pwm1l;

    const singleOutputMasked = ((pwmcon >> 7) & 0x01) === 1;
    const mode = (pwmcon >> 4) & 0x07;
    const cdiv = (pwmcon >> 2) & 0x03;
    const csel = pwmcon & 0x03;

    const sourceClock = selectPwmClock(csel);
    const divider = [1, 4, 16, 64][cdiv] ?? 1;
    const countClock = sourceClock / divider;
    const periodCounts = Math.max(0, pwm1 + 1);
    const compareCounts = Math.max(0, Math.min(pwm0 + 1, periodCounts));
    const duty =
      periodCounts > 0 ? Math.max(0, Math.min(1, compareCounts / periodCounts)) : 0;
    const frequencyHz = periodCounts > 0 ? countClock / periodCounts : 0;

    motor.setPwmState({
      active: !singleOutputMasked && mode === 1 && periodCounts > 0 && duty > 0,
      mode,
      duty,
      frequencyHz,
      periodCounts,
      compareCounts,
      sourceLabel: pwmClockLabel(csel),
      dividerLabel: `/ ${divider}`,
    });
    this.pwmScopeActive = !singleOutputMasked && mode === 1 && periodCounts > 0 && duty > 0;
    this.pwmScopeDuty = duty;
    this.pwmScopeFrequencyHz = frequencyHz;
  }

  private serviceAudio(): void {
    if (!this.emu) return;

    const audio = this.board.extraDevices.audio;
    if (!audio || typeof audio.setState !== "function") return;

    const p3 = this.emu.getSfr(SFR.p3) & 0xff;
    const dac0 =
      ((this.emu.getSfr(SFR.dac0h) & 0x0f) << 8) |
      (this.emu.getSfr(SFR.dac0l) & 0xff);
    const dac1 =
      ((this.emu.getSfr(SFR.dac1h) & 0x0f) << 8) |
      (this.emu.getSfr(SFR.dac1l) & 0xff);
    const daccon = this.emu.getSfr(SFR.daccon) & 0xff;
    const p34 = ((p3 >> 4) & 1) as 0 | 1;
    const p35 = ((p3 >> 5) & 1) as 0 | 1;
    const stateChanged =
      this.lastAudioRegisters[0] !== daccon ||
      this.lastAudioRegisters[1] !== dac0 ||
      this.lastAudioRegisters[2] !== dac1 ||
      this.lastAudioRegisters[3] !== p34 ||
      this.lastAudioRegisters[4] !== p35;

    if (stateChanged) {
      this.lastAudioRegisters[0] = daccon;
      this.lastAudioRegisters[1] = dac0;
      this.lastAudioRegisters[2] = dac1;
      this.lastAudioRegisters[3] = p34;
      this.lastAudioRegisters[4] = p35;
      audio.setState({ daccon, dac0, dac1, p34, p35, tick: this.machineCycles });
    }

    if (!this.board.scope.isRecordingEnabled()) {
      this.lastAudioDac0 = -1;
    } else if (dac0 !== this.lastAudioDac0) {
      this.lastAudioDac0 = dac0;
      this.board.scope.captureAnalog("audio", (dac0 / 4095) * 5, this.machineCycles);
    }
  }

  private servicePwmScope(): void {
    if (!this.board.scope.isRecordingEnabled()) return;
    let level: 0 | 1 = 0;
    if (this.pwmScopeActive && this.pwmScopeFrequencyHz > 0 && this.pwmScopeDuty > 0) {
      const phase = ((this.machineCycles * this.pwmScopeFrequencyHz) / ADUC841_MACHINE_CYCLE_HZ) % 1;
      level = phase < this.pwmScopeDuty ? 1 : 0;
    }
    if (level === this.pwmScopeLastLevel) return;
    this.pwmScopeLastLevel = level;
    this.board.scope.captureDigital("motor", level, this.machineCycles);
  }
}

function sfrAddressToPortKey(addr: number): PortKey | null {
  switch (addr & 0xff) {
    case SFR.p0:
      return "p0";
    case SFR.p1:
      return "p1";
    case SFR.p2:
      return "p2";
    case SFR.p3:
      return "p3";
    default:
      return null;
  }
}

function bitAddressToPortKey(bitAddr: number): PortKey | null {
  const addr = bitAddr & 0xff;
  if (addr < 0x80) return null;
  return sfrAddressToPortKey(addr & 0xf8);
}

function portKeyToSfr(port: PortKey): number {
  switch (port) {
    case "p0":
      return SFR.p0;
    case "p1":
      return SFR.p1;
    case "p2":
      return SFR.p2;
    case "p3":
      return SFR.p3;
  }
}

function mapJoystickToLabLevel(value: number): number {
  const levels = [0x01, 0x03, 0x05, 0x07, 0x09, 0x0b, 0x0c, 0x0e, 0x0f];
  const clamped = Math.max(0, Math.min(4095, value | 0));
  const idx = Math.round((clamped / 4095) * (levels.length - 1));
  return ((levels[idx] & 0x0f) << 8) | 0x80;
}

function selectLabJoystickAxis(primary: number, alternate: number): number {
  const primaryOffset = Math.abs((primary | 0) - 2048);
  const alternateOffset = Math.abs((alternate | 0) - 2048);
  if (primaryOffset < 280 && alternateOffset > 420) {
    return alternate;
  }
  return primary;
}

function selectPwmClock(csel: number): number {
  switch (csel & 0x03) {
    case 0x00:
      return 11_059_200 / 15;
    case 0x01:
      return 11_059_200;
    case 0x02:
      return 11_059_200;
    case 0x03:
      return 11_059_200;
    default:
      return 11_059_200;
  }
}

function pwmClockLabel(csel: number): string {
  switch (csel & 0x03) {
    case 0x00:
      return "fXTAL / 15";
    case 0x01:
      return "fXTAL";
    case 0x02:
      return "T0 input";
    case 0x03:
      return "fVCO / fOSC";
    default:
      return "fXTAL";
  }
}
