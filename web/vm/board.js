import { PeripheralBus } from "./peripheralBus.js";
import { ScopeRecorder } from "./scopeRecorder.js";
import { ST841_MAP } from "./st841Map.js";
const PORT_NAMES = ["P0", "P1", "P2", "P3"];
export class Board {
    constructor() {
        this.bus = new PeripheralBus();
        this.scope = new ScopeRecorder();
        this.ports = {
            P0: 0xff,
            P1: 0xff,
            P2: 0x00,
            P3: 0xff,
        };
        // Optional external digital drivers used by the logic-schematic editor.
        // A set mask bit means that an external circuit is actively driving that pin.
        this.externalDriveMask = { P0: 0, P1: 0, P2: 0, P3: 0 };
        this.externalDriveValue = { P0: 0, P1: 0, P2: 0, P3: 0 };
        // Optional external analog voltages connected to ADuC841 AIN0..AIN7.
        this.externalAdcChannels = new Map();
        this.lastCapturedAdcVoltage = new Map();
        this.resetListeners = new Set();
        this.abortSignal = null;
        this.extraDevices = {};
        this.joystick = { x: 2048, y: 2048 };
        this.keypadPressed = new Set();
        this.busContext = {
            joystick: this.joystick,
            keypadPressed: this.keypadPressed,
        };
        this.inputRevision = 0;
        this.visualRevision = 0;
    }
    onReset(listener) {
        this.resetListeners.add(listener);
        return () => {
            this.resetListeners.delete(listener);
        };
    }
    reset() {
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
            }
            else if (device && typeof device.clear === "function") {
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
            }
            catch {
                // Keep board reset resilient even if an external listener throws.
            }
        }
    }
    setSimulationCycle(cycle) {
        this.scope.setCycle(cycle);
    }
    setAbortSignal(signal) {
        this.abortSignal = signal;
    }
    formatHex8(v) {
        return "0x" + (v & 0xff).toString(16).padStart(2, "0").toUpperCase();
    }
    readPort(name) {
        if (name === "P0") {
            const p36 = this.readBit("P3", 6);
            if (p36 === 0) {
                const busVal = this.bus.read(this.ports.P2, this.busContext);
                return this.applyExternalDrive(name, busVal == null ? 0xff : busVal & 0xff);
            }
        }
        return this.applyExternalDrive(name, this.ports[name] & 0xff);
    }
    getPortRaw(name) {
        return this.ports[name] & 0xff;
    }
    writePort(name, value) {
        const v = value & 0xff;
        const previous = this.ports[name] & 0xff;
        if (previous === v)
            return;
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
    applyCpuPorts(ports) {
        this.applyCpuPortValues(ports.p0, ports.p1, ports.p2, ports.p3);
    }
    applyCpuPortValues(p0, p1, p2, p3) {
        // Keep latch semantics and oscilloscope recording centralized in writePort().
        this.writePort("P3", p3 & 0xff);
        this.writePort("P1", p1 & 0xff);
        this.writePort("P0", p0 & 0xff);
        this.writePort("P2", p2 & 0xff);
    }
    readBit(name, bit) {
        const v = (this.readPort(name) >>> bit) & 1;
        return (v ? 1 : 0);
    }
    setExternalDigitalDrive(name, bit, value) {
        if (!Number.isInteger(bit) || bit < 0 || bit > 7)
            return;
        const before = this.readBit(name, bit);
        const mask = 1 << bit;
        if (value == null) {
            this.externalDriveMask[name] &= ~mask;
            this.externalDriveValue[name] &= ~mask;
        }
        else {
            this.externalDriveMask[name] |= mask;
            if (value)
                this.externalDriveValue[name] |= mask;
            else
                this.externalDriveValue[name] &= ~mask;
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
    getExternalDigitalDrive(name, bit) {
        if (!Number.isInteger(bit) || bit < 0 || bit > 7)
            return null;
        const mask = 1 << bit;
        if ((this.externalDriveMask[name] & mask) === 0)
            return null;
        return (this.externalDriveValue[name] & mask) !== 0 ? 1 : 0;
    }
    setExternalDigitalDrives(drives) {
        const before = {
            P0: this.readPort("P0"),
            P1: this.readPort("P1"),
            P2: this.readPort("P2"),
            P3: this.readPort("P3"),
        };
        const nextMask = { P0: 0, P1: 0, P2: 0, P3: 0 };
        const nextValue = { P0: 0, P1: 0, P2: 0, P3: 0 };
        for (const drive of drives) {
            if (!drive || !(drive.port in nextMask))
                continue;
            if (!Number.isInteger(drive.bit) || drive.bit < 0 || drive.bit > 7)
                continue;
            const mask = 1 << drive.bit;
            nextMask[drive.port] |= mask;
            if (drive.value)
                nextValue[drive.port] |= mask;
            else
                nextValue[drive.port] &= ~mask;
        }
        const maskChanged = nextMask.P0 !== this.externalDriveMask.P0 ||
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
            if (changed === 0)
                continue;
            this.visualRevision += 1;
            for (let bit = 0; bit < 8; bit += 1) {
                if (((changed >>> bit) & 1) === 0)
                    continue;
                this.captureEffectivePortBit(name, bit);
            }
            if (name === "P3" && ((changed >>> 6) & 1) !== 0) {
                this.refreshScopeDerivedSignals();
            }
        }
        return this.getAllPortContentions();
    }
    getPortContention(name, bit) {
        if (!Number.isInteger(bit) || bit < 0 || bit > 7)
            return null;
        const mask = 1 << bit;
        if ((this.externalDriveMask[name] & mask) === 0)
            return null;
        const externalDrive = (this.externalDriveValue[name] & mask) !== 0 ? 1 : 0;
        const mcuLatch = ((this.ports[name] >>> bit) & 1) !== 0 ? 1 : 0;
        if (externalDrive === 1 && mcuLatch === 0) {
            return { port: name, bit, mcuLatch, externalDrive };
        }
        return null;
    }
    getAllPortContentions() {
        const contentions = [];
        for (const port of PORT_NAMES) {
            const drivenMask = this.externalDriveMask[port] & 0xff;
            if (drivenMask === 0)
                continue;
            const drivenHigh = drivenMask & (this.externalDriveValue[port] & 0xff);
            const conflictMask = drivenHigh & (~this.ports[port] & 0xff);
            if (conflictMask === 0)
                continue;
            for (let bit = 0; bit < 8; bit += 1) {
                if (((conflictMask >>> bit) & 1) === 0)
                    continue;
                contentions.push({ port, bit, mcuLatch: 0, externalDrive: 1 });
            }
        }
        return contentions;
    }
    setExternalAdcChannel(channel, voltage, vrefMode = "auto") {
        if (!Number.isInteger(channel) || channel < 0 || channel > 7)
            return;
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
    getExternalAdcChannel(channel) {
        if (!Number.isInteger(channel) || channel < 0 || channel > 7)
            return null;
        const entry = this.externalAdcChannels.get(channel);
        return entry ? { ...entry } : null;
    }
    getExternalAdcChannels() {
        const result = new Map();
        for (const [channel, entry] of this.externalAdcChannels.entries()) {
            result.set(channel, { ...entry });
        }
        return result;
    }
    clearExternalAdcChannels() {
        if (this.externalAdcChannels.size > 0) {
            this.inputRevision += 1;
        }
        this.externalAdcChannels.clear();
        this.lastCapturedAdcVoltage.clear();
    }
    writeBit(name, bit, value) {
        const mask = 1 << bit;
        const cur = this.ports[name] & 0xff;
        this.writePort(name, value ? cur | mask : cur & ~mask);
    }
    async delay(ms) {
        const clamped = Math.max(0, Math.min(60000, ms | 0));
        await new Promise((resolve, reject) => {
            const t = window.setTimeout(resolve, clamped);
            const sig = this.abortSignal;
            if (!sig)
                return;
            const onAbort = () => {
                window.clearTimeout(t);
                sig.removeEventListener("abort", onAbort);
                reject(new Error("Aborted"));
            };
            if (sig.aborted)
                return onAbort();
            sig.addEventListener("abort", onAbort);
        });
    }
    setJoystick(x, y) {
        const nextX = clamp(x);
        const nextY = clamp(y);
        if (nextX === this.joystick.x && nextY === this.joystick.y)
            return;
        this.joystick.x = nextX;
        this.joystick.y = nextY;
        this.inputRevision += 1;
        this.extraDevices.adc?.set(this.joystick.x, this.joystick.y);
        this.scope.captureAnalog("joystick", (this.joystick.x / 4095) * 5);
    }
    getJoystick() {
        return { ...this.joystick };
    }
    getInputRevision() {
        return this.inputRevision;
    }
    getVisualRevision() {
        return this.visualRevision;
    }
    keypadPress(index, hold = true) {
        const wasPressed = this.keypadPressed.has(index);
        this.keypadPressed.add(index);
        if (!wasPressed)
            this.inputRevision += 1;
        this.extraDevices.keypad?.press(index);
        if (!hold) {
            this.keypadPressed.delete(index);
            this.inputRevision += 1;
            this.extraDevices.keypad?.release(index);
        }
    }
    keypadRelease(index) {
        if (this.keypadPressed.delete(index))
            this.inputRevision += 1;
        this.extraDevices.keypad?.release(index);
    }
    getPressedKeys() {
        return Array.from(this.keypadPressed).sort((a, b) => a - b);
    }
    getKeypadBusPreview() {
        const col1 = this.bus.read(0x60, this.busContext);
        const col2 = this.bus.read(0x50, this.busContext);
        const col3 = this.bus.read(0x30, this.busContext);
        return {
            col1: (col1 ?? 0xff) & 0xff,
            col2: (col2 ?? 0xff) & 0xff,
            col3: (col3 ?? 0xff) & 0xff,
        };
    }
    applyExternalDrive(name, latchValue) {
        const mask = this.externalDriveMask[name] & 0xff;
        const external = this.externalDriveValue[name] & 0xff;
        // 8051 GPIO is quasi-bidirectional: an externally driven low always wins;
        // a driven high cannot force a pin high while the MCU latch drives it low.
        return (latchValue & (~mask | external)) & 0xff;
    }
    captureEffectivePortBit(name, bit) {
        this.scope.captureDigital(`${name}.${bit}`, this.readBit(name, bit) === 1);
    }
    captureAllPortBits() {
        for (const name of ["P0", "P1", "P2", "P3"]) {
            const value = this.ports[name] & 0xff;
            for (let bit = 0; bit < 8; bit += 1) {
                this.scope.captureDigital(`${name}.${bit}`, ((value >>> bit) & 1) === 1);
            }
        }
    }
    captureChangedPortBits(name, previous, next) {
        const changed = (previous ^ next) & 0xff;
        for (let bit = 0; bit < 8; bit += 1) {
            if (((changed >>> bit) & 1) === 0)
                continue;
            this.scope.captureDigital(`${name}.${bit}`, ((next >>> bit) & 1) === 1);
        }
    }
    refreshScopeDerivedSignals() {
        const address = this.ports.P2 & 0xff;
        const txMode = this.readBit("P3", 6) === 1;
        const rxMode = !txMode;
        const writeSelected = txMode && address !== 0;
        // General channel is the real peripheral address/write gate, not a template.
        this.scope.captureDigital("general", writeSelected);
        this.scope.captureDigital("sevenSeg", writeSelected && ST841_MAP.sevenSegAddrs.some((item) => item === address));
        this.scope.captureDigital("ledBar", writeSelected && address === ST841_MAP.ledBarAddr);
        this.scope.captureDigital("matrix", writeSelected && (address === ST841_MAP.matrixRowsAddr || address === ST841_MAP.matrixColsAddr));
        this.scope.captureDigital("lcd", writeSelected && address === ST841_MAP.lcdAddr);
        this.scope.captureDigital("keypad", rxMode && isKeypadAddress(address));
    }
    render(ctx, w, h, theme = "dark", deviceLayout) {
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
        const drawDevice = (id, x, y) => {
            const layout = deviceLayout?.[id];
            if (layout?.visible === false)
                return;
            const device = this.extraDevices[id];
            if (!device?.render)
                return;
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
function isKeypadAddress(address) {
    const value = address & 0xff;
    return (value === 0xef ||
        value === 0xdf ||
        value === 0xbf ||
        value === 0x60 ||
        value === 0x50 ||
        value === 0x30);
}
function clamp(v) {
    return Math.max(0, Math.min(4095, v | 0));
}
function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill)
        ctx.fill();
    if (stroke)
        ctx.stroke();
}
