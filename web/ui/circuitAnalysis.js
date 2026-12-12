import { bjtCollectorCurrent, evaluateAnalogCircuit, formatAnalogPrimaryValue, formatEngineering, getAnalogDefinition, getAnalogPins, isAnalogKind, } from "./analogCircuit.js";
import { COMPONENT_LIBRARY, cloneProject, getComponentPins, isFreeWireEndpoint, } from "./logicCircuit.js";
// ---------------------------------------------------------------------------
// Internal Constants & Shared Utilities
// ---------------------------------------------------------------------------
const BOLTZMANN_OVER_Q = 8.617333262145e-5;
const HALF_POWER_DROP_DB = -20 * Math.log10(Math.SQRT1_2); // 3.010299956639812 dB
const GMIN_AC = 1e-12;
const AC_PREFERRED_SOURCES = new Set([
    "A_FUNCTION_GEN",
    "A_VAC",
    "A_PULSE_VOLTAGE_SOURCE",
    "A_PWM_SOURCE",
]);
const DC_VOLTAGE_SOURCES = new Set([
    "A_VDC",
    "A_BATTERY",
    "A_THERMOCOUPLE",
    "A_MICROPHONE",
]);
const ALL_VOLTAGE_SOURCES = new Set([
    ...AC_PREFERRED_SOURCES,
    ...DC_VOLTAGE_SOURCES,
]);
function safeFinite(value, fallback) {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") {
        return fallback;
    }
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
}
function clamp(value, min, max) {
    if (!Number.isFinite(value))
        return min;
    return value < min ? min : value > max ? max : value;
}
function posProp(props, key, fallback, minPositive = 1e-12) {
    const n = safeFinite(props[key], fallback);
    return n > minPositive ? n : Math.max(minPositive, fallback);
}
function pinKey(componentId, pinId) {
    return `${componentId}:${pinId}`;
}
function parsePinKey(key) {
    const idx = key.indexOf(":");
    if (idx <= 0 || idx >= key.length - 1)
        return null;
    return { componentId: key.slice(0, idx), pinId: key.slice(idx + 1) };
}
function naturalCompare(a, b) {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}
function escapeCsvCell(value) {
    const raw = String(value);
    if (/[",\r\n]/.test(raw)) {
        return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
}
function formatSpiceValue(value) {
    if (!Number.isFinite(value))
        return "0";
    if (value === 0)
        return "0";
    const abs = Math.abs(value);
    const scales = [
        [1e12, "T"],
        [1e9, "G"],
        [1e6, "MEG"],
        [1e3, "k"],
        [1, ""],
        [1e-3, "m"],
        [1e-6, "u"],
        [1e-9, "n"],
        [1e-12, "p"],
        [1e-15, "f"],
    ];
    const [scale, suffix] = scales.find(([threshold]) => abs >= threshold * (1 - 1e-12)) ?? [1e-15, "f"];
    const scaled = value / scale;
    const rounded = Number(scaled.toPrecision(4));
    return `${rounded}${suffix}`;
}
// The transient engine clamps dt to <= 1 s and models C / L with backward-Euler
// companions (G = C/dt, G = dt/L). A single dt = 1 s solve is therefore NOT a DC
// solution (e.g. 1 MΩ + 1 µF behaves like a 1 MΩ/1 MΩ divider). For DC analyses
// we operate on a private clone and make capacitors open / inductors short.
const DC_OPEN_CAPACITANCE = 1e-15;
const DC_SHORT_INDUCTANCE = 1e-6;
function applyDcSteadyStateOverrides(circuit) {
    for (const component of circuit.components) {
        switch (String(component.kind)) {
            case "A_CAPACITOR":
            case "A_ELECTROLYTIC_CAPACITOR":
            case "A_VARIABLE_CAPACITOR":
            case "A_PIEZO":
                component.props.capacitance = DC_OPEN_CAPACITANCE;
                break;
            case "A_VARACTOR":
                component.props.zeroBiasCapacitance = DC_OPEN_CAPACITANCE;
                break;
            case "A_INDUCTOR":
            case "A_VARIABLE_INDUCTOR":
            case "A_FERRITE_BEAD":
            case "A_SOLENOID": {
                const ind = safeFinite(component.props.inductance, DC_SHORT_INDUCTANCE);
                component.props.inductance = ind > 0 ? Math.min(ind, DC_SHORT_INDUCTANCE) : DC_SHORT_INDUCTANCE;
                break;
            }
            default:
                break;
        }
    }
}
function componentDisplayLabel(component) {
    const trimmed = component.label?.trim();
    return trimmed || String(component.kind);
}
function uniqueStrings(items) {
    return Array.from(new Set(items.filter(Boolean)));
}
class UnionFind {
    constructor() {
        this.parent = new Map();
    }
    add(key) {
        if (!this.parent.has(key))
            this.parent.set(key, key);
    }
    find(key) {
        this.add(key);
        let root = key;
        while (this.parent.get(root) !== root) {
            root = this.parent.get(root);
        }
        let current = key;
        while (current !== root) {
            const next = this.parent.get(current);
            this.parent.set(current, root);
            current = next;
        }
        return root;
    }
    union(a, b) {
        const ra = this.find(a);
        const rb = this.find(b);
        if (ra !== rb)
            this.parent.set(rb, ra);
    }
}
function buildAnalogNetlist(circuit) {
    const analogComponents = circuit.components.filter((c) => isAnalogKind(String(c.kind)));
    const componentById = new Map(circuit.components.map((c) => [c.id, c]));
    const uf = new UnionFind();
    const analogPinKeys = new Set();
    for (const component of analogComponents) {
        for (const pin of getAnalogPins(String(component.kind), component)) {
            const key = pinKey(component.id, pin.id);
            uf.add(key);
            analogPinKeys.add(key);
        }
    }
    const connectedPins = new Set();
    const wireNameCandidates = [];
    for (const wire of circuit.wires) {
        // Only routed physical wires belong to the electrical netlist.
        if (wire.mode === "air")
            continue;
        if (isFreeWireEndpoint(wire.from) || isFreeWireEndpoint(wire.to))
            continue;
        const fromKey = pinKey(wire.from.componentId, wire.from.pinId);
        const toKey = pinKey(wire.to.componentId, wire.to.pinId);
        if (!analogPinKeys.has(fromKey) || !analogPinKeys.has(toKey))
            continue;
        uf.union(fromKey, toKey);
        connectedPins.add(fromKey);
        connectedPins.add(toKey);
        const netName = wire.netName?.trim();
        if (netName) {
            wireNameCandidates.push({ key: fromKey, name: netName });
        }
    }
    const groundKeys = analogComponents
        .filter((c) => String(c.kind) === "A_GND")
        .map((c) => pinKey(c.id, "1"));
    for (let i = 1; i < groundKeys.length; i += 1) {
        uf.union(groundKeys[0], groundKeys[i]);
    }
    const wireNetNamesByRoot = new Map();
    for (const candidate of wireNameCandidates) {
        const root = uf.find(candidate.key);
        if (!wireNetNamesByRoot.has(root)) {
            wireNetNamesByRoot.set(root, candidate.name);
        }
    }
    return {
        analogComponents,
        componentById,
        uf,
        analogPinKeys,
        connectedPins,
        wireNetNamesByRoot,
        groundKeys,
    };
}
// ---------------------------------------------------------------------------
// Complex Double-Precision MNA Linear System Solver
// ---------------------------------------------------------------------------
class ComplexMnaSystem {
    constructor(dimension) {
        this.dim = dimension;
        this.re = new Float64Array(dimension * dimension);
        this.im = new Float64Array(dimension * dimension);
        this.rhsRe = new Float64Array(dimension);
        this.rhsIm = new Float64Array(dimension);
        this.solRe = new Float64Array(dimension);
        this.solIm = new Float64Array(dimension);
    }
    reset(nodeCount) {
        this.re.fill(0);
        this.im.fill(0);
        this.rhsRe.fill(0);
        this.rhsIm.fill(0);
        for (let node = 0; node < nodeCount; node += 1) {
            this.re[node * this.dim + node] += GMIN_AC;
        }
    }
    addA(row, col, reVal, imVal = 0) {
        if (row < 0 || col < 0)
            return;
        const idx = row * this.dim + col;
        this.re[idx] += reVal;
        this.im[idx] += imVal;
    }
    addRhs(row, reVal, imVal = 0) {
        if (row < 0)
            return;
        this.rhsRe[row] += reVal;
        this.rhsIm[row] += imVal;
    }
    stampAdmittance(a, b, yRe, yIm) {
        if (!Number.isFinite(yRe) || !Number.isFinite(yIm))
            return;
        if (a >= 0)
            this.addA(a, a, yRe, yIm);
        if (b >= 0)
            this.addA(b, b, yRe, yIm);
        if (a >= 0 && b >= 0) {
            this.addA(a, b, -yRe, -yIm);
            this.addA(b, a, -yRe, -yIm);
        }
    }
    stampResistance(a, b, resistance) {
        const r = Math.max(1e-12, Number.isFinite(resistance) ? resistance : 1e12);
        this.stampAdmittance(a, b, 1 / r, 0);
    }
    stampImpedance(a, b, zRe, zIm) {
        const denom = zRe * zRe + zIm * zIm;
        if (denom <= 1e-30 || !Number.isFinite(denom)) {
            this.stampAdmittance(a, b, 1e12, 0);
            return;
        }
        this.stampAdmittance(a, b, zRe / denom, -zIm / denom);
    }
    stampVccs(outP, outN, ctrlP, ctrlN, gmRe, gmIm = 0) {
        if (!Number.isFinite(gmRe) || !Number.isFinite(gmIm))
            return;
        if (outP >= 0 && ctrlP >= 0)
            this.addA(outP, ctrlP, gmRe, gmIm);
        if (outP >= 0 && ctrlN >= 0)
            this.addA(outP, ctrlN, -gmRe, -gmIm);
        if (outN >= 0 && ctrlP >= 0)
            this.addA(outN, ctrlP, -gmRe, -gmIm);
        if (outN >= 0 && ctrlN >= 0)
            this.addA(outN, ctrlN, gmRe, gmIm);
    }
    /**
     * Stamps V(a) - V(b) - seriesR * I_branch = vRe + j*vIm, where I_branch leaves node a.
     */
    stampVoltageSource(a, b, branch, vRe, vIm = 0, seriesR = 0) {
        if (a >= 0) {
            this.addA(a, branch, 1, 0);
            this.addA(branch, a, 1, 0);
        }
        if (b >= 0) {
            this.addA(b, branch, -1, 0);
            this.addA(branch, b, -1, 0);
        }
        if (seriesR > 0) {
            this.addA(branch, branch, -seriesR, 0);
        }
        this.addRhs(branch, vRe, vIm);
    }
    /**
     * Stamps V(outP) - V(outN) - gain*(V(inP) - V(inN)) - rOut * I_branch = 0.
     * When outN < 0 and only outP drives a ground-referenced stage (e.g. op-amp/INA),
     * set currentReturnToOutN = false if outN is a high-Z reference input (REF).
     */
    stampControlledVoltage(outP, outN, inP, inN, branch, gainRe, gainIm, rOut = 0, currentReturnToOutN = true) {
        if (outP >= 0) {
            this.addA(outP, branch, 1, 0);
            this.addA(branch, outP, 1, 0);
        }
        if (outN >= 0) {
            if (currentReturnToOutN)
                this.addA(outN, branch, -1, 0);
            this.addA(branch, outN, -1, 0);
        }
        if (inP >= 0)
            this.addA(branch, inP, -gainRe, -gainIm);
        if (inN >= 0)
            this.addA(branch, inN, gainRe, gainIm);
        if (rOut > 0)
            this.addA(branch, branch, -rOut, 0);
    }
    stampTransformer(p1, p2, s1, s2, ratio, ip, is) {
        if (p1 >= 0) {
            this.addA(p1, ip, 1, 0);
            this.addA(ip, p1, 1, 0);
        }
        if (p2 >= 0) {
            this.addA(p2, ip, -1, 0);
            this.addA(ip, p2, -1, 0);
        }
        if (s1 >= 0) {
            this.addA(s1, is, 1, 0);
            this.addA(ip, s1, -ratio, 0);
        }
        if (s2 >= 0) {
            this.addA(s2, is, -1, 0);
            this.addA(ip, s2, ratio, 0);
        }
        this.addA(is, ip, ratio, 0);
        this.addA(is, is, 1, 0);
    }
    /**
     * Solves A * x = b in-place using Gaussian elimination with partial pivoting
     * by complex magnitude hypot(re, im).
     */
    solve() {
        const n = this.dim;
        if (n === 0)
            return true;
        const { re, im, rhsRe, rhsIm, solRe, solIm } = this;
        for (let col = 0; col < n; col += 1) {
            let pivotRow = col;
            let maxMag = Math.hypot(re[col * n + col], im[col * n + col]);
            for (let row = col + 1; row < n; row += 1) {
                const idx = row * n + col;
                const mag = Math.hypot(re[idx], im[idx]);
                if (mag > maxMag) {
                    maxMag = mag;
                    pivotRow = row;
                }
            }
            if (maxMag < 1e-18 || !Number.isFinite(maxMag))
                return false;
            if (pivotRow !== col) {
                const colBase = col * n;
                const pivBase = pivotRow * n;
                for (let c = col; c < n; c += 1) {
                    const tRe = re[colBase + c];
                    re[colBase + c] = re[pivBase + c];
                    re[pivBase + c] = tRe;
                    const tIm = im[colBase + c];
                    im[colBase + c] = im[pivBase + c];
                    im[pivBase + c] = tIm;
                }
                const trRe = rhsRe[col];
                rhsRe[col] = rhsRe[pivotRow];
                rhsRe[pivotRow] = trRe;
                const trIm = rhsIm[col];
                rhsIm[col] = rhsIm[pivotRow];
                rhsIm[pivotRow] = trIm;
            }
            const colBase = col * n;
            const pRe = re[colBase + col];
            const pIm = im[colBase + col];
            const pDen = pRe * pRe + pIm * pIm;
            if (pDen < 1e-36 || !Number.isFinite(pDen))
                return false;
            for (let row = col + 1; row < n; row += 1) {
                const rowBase = row * n;
                const aRe = re[rowBase + col];
                const aIm = im[rowBase + col];
                if (aRe === 0 && aIm === 0)
                    continue;
                const fRe = (aRe * pRe + aIm * pIm) / pDen;
                const fIm = (aIm * pRe - aRe * pIm) / pDen;
                if (Math.hypot(fRe, fIm) < 1e-24)
                    continue;
                re[rowBase + col] = 0;
                im[rowBase + col] = 0;
                for (let c = col + 1; c < n; c += 1) {
                    const uRe = re[colBase + c];
                    const uIm = im[colBase + c];
                    re[rowBase + c] -= fRe * uRe - fIm * uIm;
                    im[rowBase + c] -= fRe * uIm + fIm * uRe;
                }
                const bRe = rhsRe[col];
                const bIm = rhsIm[col];
                rhsRe[row] -= fRe * bRe - fIm * bIm;
                rhsIm[row] -= fRe * bIm + fIm * bRe;
            }
        }
        for (let row = n - 1; row >= 0; row -= 1) {
            const rowBase = row * n;
            let sRe = rhsRe[row];
            let sIm = rhsIm[row];
            for (let c = row + 1; c < n; c += 1) {
                const mRe = re[rowBase + c];
                const mIm = im[rowBase + c];
                const xRe = solRe[c];
                const xIm = solIm[c];
                sRe -= mRe * xRe - mIm * xIm;
                sIm -= mRe * xIm + mIm * xRe;
            }
            const dRe = re[rowBase + row];
            const dIm = im[rowBase + row];
            const dDen = dRe * dRe + dIm * dIm;
            if (dDen < 1e-36 || !Number.isFinite(dDen))
                return false;
            const outRe = (sRe * dRe + sIm * dIm) / dDen;
            const outIm = (sIm * dRe - sRe * dIm) / dDen;
            if (!Number.isFinite(outRe) || !Number.isFinite(outIm))
                return false;
            solRe[row] = outRe;
            solIm[row] = outIm;
        }
        return true;
    }
}
// ---------------------------------------------------------------------------
// Passive & Nonlinear Device Linearization Models (Consistent with analogCircuit.ts)
// ---------------------------------------------------------------------------
function evalNtcResistance(component) {
    const r0 = posProp(component.props, "resistance", 10000, 1e-9);
    const t0 = clamp(safeFinite(component.props.referenceTemperatureC, 25) + 273.15, 1, 10000);
    const t = clamp(safeFinite(component.props.temperatureC, 25) + 273.15, 1, 10000);
    const beta = Math.max(0, safeFinite(component.props.betaCoefficient, 3950));
    return Math.max(1e-9, r0 * Math.exp(clamp(beta * (1 / t - 1 / t0), -40, 40)));
}
function evalPtcResistance(component) {
    const r0 = posProp(component.props, "resistance", 1000, 1e-9);
    const delta = safeFinite(component.props.temperatureC, 25) - safeFinite(component.props.referenceTemperatureC, 25);
    const alpha = Math.max(0, safeFinite(component.props.temperatureCoefficient, 0.007));
    return Math.max(1e-9, r0 * Math.max(0.001, 1 + alpha * delta));
}
function evalLdrResistance(component) {
    const illumination = clamp(safeFinite(component.props.illumination, 0.5), 0, 1);
    const dark = posProp(component.props, "darkResistance", 1000000, 1e-9);
    const light = posProp(component.props, "lightResistance", 500, 1e-9);
    return Math.exp(Math.log(dark) * (1 - illumination) + Math.log(light) * illumination);
}
function evalHeaterResistance(component) {
    const base = posProp(component.props, "resistanceAt25C", 12, 1e-9);
    const alpha = safeFinite(component.props.temperatureCoefficient, 0.004);
    const temp = safeFinite(component.state.temperatureC, safeFinite(component.props.ambientTemperatureC, 25));
    return Math.max(1e-9, base * Math.max(0.01, 1 + alpha * (temp - 25)));
}
function evalSolarShunt(component) {
    const illumination = clamp(safeFinite(component.props.illumination, 1), 0, 1);
    const generated = illumination * Math.max(0, safeFinite(component.props.shortCircuitCurrent, 0.1));
    const darkShunt = posProp(component.props, "shuntResistance", 1000, 1e-6);
    if (generated <= 1e-12)
        return darkShunt;
    const voc = posProp(component.props, "openCircuitVoltage", 0.6, 1e-6);
    return Math.max(1e-6, Math.min(darkShunt, voc / generated));
}
function evalVaractorCapacitance(component, dcVoltage) {
    const c0 = posProp(component.props, "zeroBiasCapacitance", 100e-12, 1e-15);
    const vj = Math.max(1e-6, Math.abs(safeFinite(component.props.junctionVoltage, 1)));
    const m = clamp(safeFinite(component.props.gradingCoefficient, 0.5), 0.05, 2);
    const reverse = Math.max(0, -dcVoltage);
    return c0 / Math.pow(1 + reverse / vj, m);
}
function shockleySmallSignalConductance(vTotal, forwardHint, seriesR, offR, ideality = 1.8, iRef = 0.001, tempC = 25) {
    const vt = BOLTZMANN_OVER_Q * (clamp(tempC, -200, 1000) + 273.15);
    const nvt = Math.max(1e-6, Math.max(0.5, ideality) * vt);
    const vf = Math.max(0.01, Math.abs(forwardHint));
    const rs = Math.max(0, seriesR);
    const gLeak = 1 / Math.max(1e6, offR);
    const vSafe = clamp(vTotal, -1e6, 1e6);
    const expNegVf = Math.exp(clamp(-vf / nvt, -60, -1e-9));
    const scale = Math.max(1e-12, iRef) / Math.max(1e-12, 1 - expNegVf);
    let vd = vSafe <= vf
        ? vSafe
        : Math.min(vSafe, vf + nvt * Math.log(1 + (vSafe - vf) / Math.max(1e-6, rs * iRef)));
    if (rs > 0) {
        for (let i = 0; i < 8; i += 1) {
            const expU = Math.exp(clamp((vd - vf) / nvt, -60, 40));
            const id = scale * (expU - expNegVf);
            const gd = (scale * expU) / nvt;
            const residual = vd + rs * id - vSafe;
            if (Math.abs(residual) <= 1e-11 * Math.max(1, Math.abs(vSafe)))
                break;
            vd -= residual / (1 + rs * gd);
        }
    }
    const expFinal = Math.exp(clamp((vd - vf) / nvt, -60, 40));
    const gdFinal = (scale * expFinal) / nvt;
    const gEff = gdFinal / (1 + gdFinal * rs);
    return clamp(gEff + gLeak, 1e-12, 1e6);
}
function mosfetCurrentModel(vds, vgs, component, pChannel) {
    const transformedVgs = pChannel ? -vgs : vgs;
    const threshold = Math.abs(safeFinite(component.props.thresholdVoltage, pChannel ? -2 : 2));
    const offR = Math.max(1e6, posProp(component.props, "offResistance", 1e9, 1e6));
    const onR = Math.max(1e-5, posProp(component.props, "onResistance", 0.1, 1e-5));
    const driveAtRating = Math.max(threshold + 0.25, Math.abs(safeFinite(component.props.gateDriveVoltage, threshold < 2 ? 4.5 : 10)));
    const norm = clamp((transformedVgs - threshold) / Math.max(0.05, driveAtRating - threshold), 0, 1);
    const smooth = norm * norm * (3 - 2 * norm);
    const gChan = 1 / offR + smooth / onR;
    const lambda = Math.max(0, safeFinite(component.props.channelLengthModulation, 0.01));
    return vds * gChan * (1 + lambda * Math.abs(vds));
}
function jfetCurrentModel(vds, vgs, component, pChannel) {
    const transformedVgs = pChannel ? -vgs : vgs;
    const cutoff = Math.max(0.05, Math.abs(safeFinite(component.props.cutoffVoltage, pChannel ? 3 : -3)));
    const onR = Math.max(0.01, posProp(component.props, "onResistance", 100, 0.01));
    const offR = Math.max(1e6, posProp(component.props, "offResistance", 1e9, 1e6));
    const factor = clamp(1 + transformedVgs / cutoff, 0, 1.5);
    const gChan = 1 / offR + (factor * factor) / onR;
    const lambda = Math.max(0, safeFinite(component.props.channelLengthModulation, 0.01));
    return vds * gChan * (1 + lambda * Math.abs(vds));
}
// ---------------------------------------------------------------------------
// 1. Small-Signal AC Phasor Frequency Sweep (Bode Plotter Engine)
// ---------------------------------------------------------------------------
function interpolateLogFrequency(f1, y1, f2, y2, targetY) {
    const denom = y2 - y1;
    if (Math.abs(denom) < 1e-12)
        return Math.sqrt(f1 * f2);
    const t = clamp((targetY - y1) / denom, 0, 1);
    return Math.pow(10, Math.log10(f1) + t * (Math.log10(f2) - Math.log10(f1)));
}
function findLogCrossing(points, startIdx, endIdx, targetDb, direction) {
    const step = startIdx <= endIdx ? 1 : -1;
    for (let i = startIdx; step > 0 ? i < endIdx : i > endIdx; i += step) {
        const a = step > 0 ? points[i] : points[i - 1];
        const b = step > 0 ? points[i + 1] : points[i];
        const down = a.magDb >= targetDb && b.magDb <= targetDb;
        const up = a.magDb <= targetDb && b.magDb >= targetDb;
        if ((direction === "down" && down) || (direction === "up" && up) || (direction === "either" && (down || up))) {
            return interpolateLogFrequency(a.frequencyHz, a.magDb, b.frequencyHz, b.magDb, targetDb);
        }
    }
    return null;
}
function analyzeBodeResponse(points) {
    if (!points.length) {
        return {
            cutoff3dBHz: null,
            cutoffType: "unknown",
            dcGainDb: null,
            peakMagDb: null,
            peakFreqHz: null,
            phaseMarginDeg: null,
        };
    }
    let peakIdx = 0;
    let minDb = points[0].magDb;
    for (let i = 0; i < points.length; i += 1) {
        if (points[i].magDb > points[peakIdx].magDb)
            peakIdx = i;
        if (points[i].magDb < minDb)
            minDb = points[i].magDb;
    }
    const lastIdx = points.length - 1;
    const firstDb = points[0].magDb;
    const lastDb = points[lastIdx].magDb;
    const peakMagDb = points[peakIdx].magDb;
    const peakFreqHz = points[peakIdx].frequencyHz;
    const dcGainDb = firstDb;
    const spanDb = peakMagDb - minDb;
    let cutoffType = "unknown";
    let cutoff3dBHz = null;
    if (spanDb < 1.0) {
        cutoffType = "flat";
    }
    else {
        const lowAtten = peakMagDb - firstDb;
        const highAtten = peakMagDb - lastDb;
        if (lowAtten < 2.5 && highAtten >= 3.0) {
            cutoffType = "lowpass";
            const targetDb = firstDb - HALF_POWER_DROP_DB;
            cutoff3dBHz =
                findLogCrossing(points, peakIdx, lastIdx, targetDb, "down") ??
                    findLogCrossing(points, 0, lastIdx, targetDb, "down");
        }
        else if (lowAtten >= 3.0 && highAtten < 2.5) {
            cutoffType = "highpass";
            cutoff3dBHz = findLogCrossing(points, 0, lastIdx, lastDb - HALF_POWER_DROP_DB, "up");
        }
        else if (lowAtten >= 3.0 && highAtten >= 3.0) {
            cutoffType = "bandpass";
            const targetDb = peakMagDb - HALF_POWER_DROP_DB;
            cutoff3dBHz =
                findLogCrossing(points, peakIdx, lastIdx, targetDb, "down") ??
                    findLogCrossing(points, peakIdx, 0, targetDb, "up");
        }
        else if (spanDb >= 3.0) {
            cutoff3dBHz = findLogCrossing(points, 0, lastIdx, peakMagDb - HALF_POWER_DROP_DB, "either");
        }
    }
    // Phase margin at the downward 0 dB gain crossover (when circuit exhibits > 0 dB gain).
    let phaseMarginDeg = null;
    for (let i = 0; i < lastIdx; i += 1) {
        const p1 = points[i];
        const p2 = points[i + 1];
        if (p1.magDb >= 0 && p2.magDb <= 0 && (p1.magDb > 0.05 || p2.magDb < -0.05)) {
            const denom = p2.magDb - p1.magDb;
            const t = Math.abs(denom) > 1e-12 ? clamp((0 - p1.magDb) / denom, 0, 1) : 0.5;
            const phaseAtZeroDb = p1.phaseDeg + t * (p2.phaseDeg - p1.phaseDeg);
            phaseMarginDeg = 180 + phaseAtZeroDb;
            break;
        }
    }
    return { cutoff3dBHz, cutoffType, dcGainDb, peakMagDb, peakFreqHz, phaseMarginDeg };
}
export function runAcFrequencySweep(project, circuitId, options = {}) {
    const fail = (error, warnings = []) => ({
        ok: false,
        error,
        warnings: uniqueStrings(warnings),
        points: [],
        cutoff3dBHz: null,
        cutoffType: "unknown",
        dcGainDb: null,
        peakMagDb: null,
        peakFreqHz: null,
        phaseMarginDeg: null,
        sourceLabel: "",
        outputLabel: "",
    });
    // Step 1: Clone project (never mutate caller's schematic) & build electrical netlist.
    const cloned = cloneProject(project);
    const circuit = cloned.circuits[circuitId];
    if (!circuit)
        return fail(`Схему «${circuitId}» не знайдено.`);
    const netlist = buildAnalogNetlist(circuit);
    const { analogComponents, componentById, uf, analogPinKeys, connectedPins, groundKeys } = netlist;
    if (!analogComponents.length) {
        return fail("Схема не містить аналогових компонентів для AC-аналізу.");
    }
    const warnings = [];
    // Identify Bode Plotter if present.
    const bodePlotter = options.bodePlotterId
        ? analogComponents.find((c) => c.id === options.bodePlotterId && String(c.kind) === "A_BODE_PLOTTER")
        : analogComponents.find((c) => String(c.kind) === "A_BODE_PLOTTER");
    // Step 2: Run DC operating point to linearize nonlinear semiconductors around DC bias.
    let dcPinVoltages = new Map();
    if (groundKeys.length > 0) {
        // Separate clone: the AC stamps below must still see the real C / L values.
        const dcProject = cloneProject(cloned);
        applyDcSteadyStateOverrides(dcProject.circuits[circuitId]);
        const dcEval = evaluateAnalogCircuit(dcProject, circuitId, {
            dtSeconds: 1,
            timeSeconds: 0,
            advanceState: false,
        });
        dcPinVoltages = dcEval.pinVoltages;
        if (!dcEval.converged) {
            warnings.push("DC-робоча точка не повністю збіглася; лінеаризацію виконано в останньому наближенні.");
        }
    }
    // Step 3: Resolve excitation source and input/output measurement terminals.
    const pinConnected = (comp, pId) => connectedPins.has(pinKey(comp.id, pId));
    const findNetMatch = (comp, targetKey) => {
        if (!connectedPins.has(targetKey))
            return false;
        const targetRoot = uf.find(targetKey);
        return getAnalogPins(String(comp.kind), comp).some((pin) => pinConnected(comp, pin.id) && uf.find(pinKey(comp.id, pin.id)) === targetRoot);
    };
    let activeSource;
    if (options.sourceComponentId) {
        activeSource = analogComponents.find((c) => c.id === options.sourceComponentId);
    }
    let useVirtualBodeInjector = false;
    if (!activeSource && bodePlotter) {
        const inPlusKey = pinKey(bodePlotter.id, "IN+");
        const acSources = analogComponents.filter((c) => AC_PREFERRED_SOURCES.has(String(c.kind)));
        activeSource =
            acSources.find((c) => findNetMatch(c, inPlusKey)) ??
                acSources[0];
        if (!activeSource) {
            const dcOnInput = analogComponents.find((c) => DC_VOLTAGE_SOURCES.has(String(c.kind)) && findNetMatch(c, inPlusKey));
            if (dcOnInput) {
                activeSource = dcOnInput;
            }
            else {
                useVirtualBodeInjector = true;
            }
        }
    }
    else if (!activeSource) {
        activeSource =
            analogComponents.find((c) => AC_PREFERRED_SOURCES.has(String(c.kind))) ??
                analogComponents.find((c) => DC_VOLTAGE_SOURCES.has(String(c.kind))) ??
                analogComponents.find((c) => String(c.kind) === "A_IDC");
    }
    if (!activeSource && !useVirtualBodeInjector) {
        return fail("Не знайдено джерело сигналу для AC-аналізу. Додайте генератор (XFG / VAC / VDC) або графопобудовник АЧХ (XBP).", warnings);
    }
    // Resolve Ground root (A_GND pins, or fallback to "-" / "COM" of primary source).
    let groundRoot;
    if (groundKeys.length > 0) {
        groundRoot = uf.find(groundKeys[0]);
    }
    else {
        warnings.push("Схема не має вузла GND — як опорний вузол (0 В) використано мінусовий вивід джерела.");
        let fallbackGndKey = null;
        if (activeSource) {
            const k = String(activeSource.kind);
            if (k === "A_FUNCTION_GEN") {
                fallbackGndKey = pinConnected(activeSource, "COM")
                    ? pinKey(activeSource.id, "COM")
                    : pinKey(activeSource.id, "-");
            }
            else {
                fallbackGndKey = pinKey(activeSource.id, "-");
            }
        }
        else if (bodePlotter) {
            fallbackGndKey = pinKey(bodePlotter.id, "IN-");
        }
        if (!fallbackGndKey || !analogPinKeys.has(fallbackGndKey)) {
            fallbackGndKey = analogPinKeys.values().next().value ?? "";
        }
        groundRoot = uf.find(fallbackGndKey);
    }
    // Assign contiguous MNA node indices 0..(nodeCount-1); ground is -1.
    const rootToNode = new Map();
    for (const key of analogPinKeys) {
        const root = uf.find(key);
        if (root === groundRoot || rootToNode.has(root))
            continue;
        rootToNode.set(root, rootToNode.size);
    }
    const nodeCount = rootToNode.size;
    const nodeOfKey = (key) => {
        if (!analogPinKeys.has(key))
            return -1;
        const root = uf.find(key);
        return root === groundRoot ? -1 : (rootToNode.get(root) ?? -1);
    };
    const nodeOf = (component, pId) => nodeOfKey(pinKey(component.id, pId));
    // Resolve input/output measurement nodes & labels.
    let inPosNode = -1;
    let inNegNode = -1;
    let outPosNode = -1;
    let outNegNode = -1;
    let sourceLabel = "";
    let outputLabel = "";
    if (bodePlotter) {
        inPosNode = nodeOf(bodePlotter, "IN+");
        inNegNode = pinConnected(bodePlotter, "IN-") ? nodeOf(bodePlotter, "IN-") : -1;
        outPosNode = nodeOf(bodePlotter, "OUT+");
        outNegNode = pinConnected(bodePlotter, "OUT-") ? nodeOf(bodePlotter, "OUT-") : -1;
        sourceLabel = activeSource
            ? componentDisplayLabel(activeSource)
            : `${componentDisplayLabel(bodePlotter)} (IN)`;
        outputLabel = `${componentDisplayLabel(bodePlotter)} (OUT)`;
        if (inPosNode === inNegNode) {
            return fail(`${componentDisplayLabel(bodePlotter)}: вхідні клеми IN+ та IN− закорочені або не підключені.`, warnings);
        }
        if (outPosNode === outNegNode) {
            return fail(`${componentDisplayLabel(bodePlotter)}: вихідні клеми OUT+ та OUT− закорочені або не підключені.`, warnings);
        }
    }
    else {
        // Excitation reference from active source.
        const srcKind = String(activeSource.kind);
        sourceLabel = componentDisplayLabel(activeSource);
        if (srcKind === "A_FUNCTION_GEN") {
            inPosNode = nodeOf(activeSource, "+");
            inNegNode = pinConnected(activeSource, "COM")
                ? nodeOf(activeSource, "COM")
                : nodeOf(activeSource, "-");
        }
        else {
            inPosNode = nodeOf(activeSource, "+");
            inNegNode = nodeOf(activeSource, "-");
        }
        // Reference pin override.
        if (options.referencePinKey) {
            const parsedRef = parsePinKey(options.referencePinKey);
            if (parsedRef && analogPinKeys.has(options.referencePinKey)) {
                outNegNode = nodeOfKey(options.referencePinKey);
            }
        }
        // Output pin resolution.
        if (options.outputPinKey && analogPinKeys.has(options.outputPinKey)) {
            outPosNode = nodeOfKey(options.outputPinKey);
            const parsedOut = parsePinKey(options.outputPinKey);
            const outComp = parsedOut ? componentById.get(parsedOut.componentId) : undefined;
            outputLabel = outComp ? `${componentDisplayLabel(outComp)}:${parsedOut.pinId}` : options.outputPinKey;
        }
        else {
            const probe = analogComponents.find((c) => String(c.kind) === "A_VOLTAGE_PROBE" && pinConnected(c, "1"));
            const voltmeter = analogComponents.find((c) => String(c.kind) === "A_VOLTMETER" && pinConnected(c, "+"));
            const multimeter = analogComponents.find((c) => String(c.kind) === "A_MULTIMETER" && pinConnected(c, "+"));
            const scope = analogComponents.find((c) => String(c.kind) === "A_OSCILLOSCOPE_2CH" && pinConnected(c, "A+"));
            const opAmp = analogComponents.find((c) => String(c.kind) === "A_OP_AMP" && pinConnected(c, "OUT"));
            const ina = analogComponents.find((c) => String(c.kind) === "A_INSTRUMENTATION_AMP" && pinConnected(c, "OUT"));
            const cap = analogComponents.find((c) => (String(c.kind) === "A_CAPACITOR" || String(c.kind) === "A_ELECTROLYTIC_CAPACITOR") &&
                getAnalogPins(String(c.kind), c).some((p) => pinConnected(c, p.id)));
            if (probe) {
                outPosNode = nodeOf(probe, "1");
                outputLabel = componentDisplayLabel(probe);
            }
            else if (voltmeter) {
                outPosNode = nodeOf(voltmeter, "+");
                if (!options.referencePinKey && pinConnected(voltmeter, "-"))
                    outNegNode = nodeOf(voltmeter, "-");
                outputLabel = componentDisplayLabel(voltmeter);
            }
            else if (multimeter) {
                outPosNode = nodeOf(multimeter, "+");
                if (!options.referencePinKey && pinConnected(multimeter, "-"))
                    outNegNode = nodeOf(multimeter, "-");
                outputLabel = componentDisplayLabel(multimeter);
            }
            else if (scope) {
                outPosNode = nodeOf(scope, "A+");
                if (!options.referencePinKey && pinConnected(scope, "A-"))
                    outNegNode = nodeOf(scope, "A-");
                outputLabel = `${componentDisplayLabel(scope)} (CH A)`;
            }
            else if (opAmp) {
                outPosNode = nodeOf(opAmp, "OUT");
                outputLabel = `${componentDisplayLabel(opAmp)}:OUT`;
            }
            else if (ina) {
                outPosNode = nodeOf(ina, "OUT");
                outputLabel = `${componentDisplayLabel(ina)}:OUT`;
            }
            else if (cap) {
                const capPins = getAnalogPins(String(cap.kind), cap);
                const preferred = capPins.find((p) => {
                    const n = nodeOf(cap, p.id);
                    return n >= 0 && n !== inPosNode;
                }) ??
                    capPins.find((p) => nodeOf(cap, p.id) >= 0) ??
                    capPins[0];
                outPosNode = nodeOf(cap, preferred.id);
                outputLabel = `${componentDisplayLabel(cap)}:${preferred.id}`;
            }
            else {
                // Fallback: pick any non-ground node other than the source positive terminal.
                let fallbackNode = -1;
                for (let n = 0; n < nodeCount; n += 1) {
                    if (n !== inPosNode) {
                        fallbackNode = n;
                        break;
                    }
                }
                outPosNode = fallbackNode >= 0 ? fallbackNode : inPosNode;
                outputLabel = outPosNode >= 0 ? `N${String(outPosNode + 1).padStart(3, "0")}` : "GND";
            }
        }
        if (outPosNode === outNegNode) {
            return fail("Вихідний вузол для AC-аналізу збігається з опорним (0 В). Підключіть щуп або XBP.", warnings);
        }
    }
    // Allocate MNA branch rows for voltage-constrained elements.
    const branchIndex = new Map();
    const addBranch = (name) => {
        const existing = branchIndex.get(name);
        if (existing !== undefined)
            return existing;
        const idx = nodeCount + branchIndex.size;
        branchIndex.set(name, idx);
        return idx;
    };
    if (useVirtualBodeInjector) {
        addBranch("__BODE_AC_INJECTOR__");
    }
    for (const component of analogComponents) {
        const kind = String(component.kind);
        switch (kind) {
            case "A_VDC":
            case "A_VAC":
            case "A_BATTERY":
            case "A_PULSE_VOLTAGE_SOURCE":
            case "A_PWM_SOURCE":
            case "A_THERMOCOUPLE":
            case "A_MICROPHONE":
            case "A_OP_AMP":
            case "A_INSTRUMENTATION_AMP":
            case "A_VCVS":
            case "A_AMMETER":
            case "A_CURRENT_PROBE":
                addBranch(component.id);
                break;
            case "A_MULTIMETER": {
                const mode = String(component.props.mode ?? "VDC").toUpperCase();
                if (mode === "IDC" || mode === "IAC")
                    addBranch(component.id);
                break;
            }
            case "A_WATTMETER":
                addBranch(`${component.id}:I`);
                break;
            case "A_FUNCTION_GEN":
                addBranch(`${component.id}:P`);
                addBranch(`${component.id}:N`);
                break;
            case "A_TRANSFORMER":
                addBranch(`${component.id}:P`);
                addBranch(`${component.id}:S`);
                break;
            case "A_SOLAR_CELL":
                if (activeSource?.id === component.id)
                    addBranch(component.id);
                break;
            default:
                break;
        }
    }
    const dimension = nodeCount + branchIndex.size;
    const mna = new ComplexMnaSystem(dimension);
    // Build logarithmically spaced frequency grid.
    const defaultStart = bodePlotter ? posProp(bodePlotter.props, "startFreqHz", 1, 1e-3) : 1;
    const defaultStop = bodePlotter ? posProp(bodePlotter.props, "stopFreqHz", 1000000, 1) : 1000000;
    const defaultPpd = bodePlotter ? safeFinite(bodePlotter.props.pointsPerDecade, 25) : 25;
    const startHz = Math.max(1e-3, safeFinite(options.startHz, defaultStart));
    const stopHz = Math.max(startHz * 1.05, safeFinite(options.stopHz, defaultStop));
    const pointsPerDecade = clamp(Math.round(safeFinite(options.pointsPerDecade, defaultPpd)), 5, 200);
    const logStart = Math.log10(startHz);
    const logStop = Math.log10(stopHz);
    const decades = Math.max(0.05, logStop - logStart);
    const totalSteps = clamp(Math.round(decades * pointsPerDecade), 5, 2000);
    const dcV = (comp, pId) => dcPinVoltages.get(pinKey(comp.id, pId)) ?? 0;
    const points = [];
    let prevPhaseDeg = null;
    let singularCount = 0;
    for (let step = 0; step <= totalSteps; step += 1) {
        const frac = step / totalSteps;
        const freqHz = step === 0 ? startHz : step === totalSteps ? stopHz : Math.pow(10, logStart + frac * (logStop - logStart));
        const omega = 2 * Math.PI * freqHz;
        mna.reset(nodeCount);
        if (useVirtualBodeInjector) {
            mna.stampVoltageSource(inPosNode, inNegNode, branchIndex.get("__BODE_AC_INJECTOR__"), 1, 0, 0);
        }
        for (const component of analogComponents) {
            const kind = String(component.kind);
            const props = component.props;
            const p = (id) => nodeOf(component, id);
            const isActiveSource = activeSource?.id === component.id;
            switch (kind) {
                case "A_GND":
                    break;
                // --- Independent Voltage & Current Sources ---
                case "A_VDC":
                case "A_BATTERY":
                case "A_VAC":
                case "A_PULSE_VOLTAGE_SOURCE":
                case "A_PWM_SOURCE":
                case "A_THERMOCOUPLE":
                case "A_MICROPHONE": {
                    const rSer = Math.max(0, safeFinite(props.seriesResistance ?? props.internalResistance ?? props.outputResistance, 0));
                    mna.stampVoltageSource(p("+"), p("-"), branchIndex.get(component.id), isActiveSource ? 1 : 0, 0, rSer);
                    break;
                }
                case "A_FUNCTION_GEN": {
                    const rawRout = safeFinite(props.outputResistance, 50);
                    const rOut = rawRout > 1e-6 ? rawRout : 0;
                    const comConnected = pinConnected(component, "COM");
                    const negConnected = pinConnected(component, "-");
                    const vAc = isActiveSource ? (!comConnected && negConnected ? 0.5 : 1) : 0;
                    mna.stampVoltageSource(p("+"), p("COM"), branchIndex.get(`${component.id}:P`), vAc, 0, rOut);
                    mna.stampVoltageSource(p("COM"), p("-"), branchIndex.get(`${component.id}:N`), vAc, 0, rOut);
                    break;
                }
                case "A_SOLAR_CELL": {
                    const shunt = evalSolarShunt(component);
                    if (isActiveSource) {
                        mna.stampVoltageSource(p("+"), p("-"), branchIndex.get(component.id), 1, 0, shunt);
                    }
                    else {
                        mna.stampResistance(p("+"), p("-"), shunt);
                    }
                    break;
                }
                case "A_IDC": {
                    mna.stampResistance(p("+"), p("-"), 1e12);
                    if (isActiveSource) {
                        mna.addRhs(p("+"), 1, 0);
                        mna.addRhs(p("-"), -1, 0);
                    }
                    break;
                }
                // --- Passive Resistive Branches ---
                case "A_RESISTOR":
                    mna.stampResistance(p("1"), p("2"), posProp(props, "resistance", 1000, 1e-9));
                    break;
                case "A_SHUNT": {
                    const pins = getAnalogPins(kind, component);
                    const a = pins[0] ? p(pins[0].id) : p("1");
                    const b = pins[1] ? p(pins[1].id) : p("2");
                    mna.stampResistance(a, b, posProp(props, "resistance", posProp(props, "shuntResistance", 0.01, 1e-9), 1e-9));
                    break;
                }
                case "A_NTC":
                    mna.stampResistance(p("1"), p("2"), evalNtcResistance(component));
                    break;
                case "A_PTC":
                    mna.stampResistance(p("1"), p("2"), evalPtcResistance(component));
                    break;
                case "A_LDR":
                    mna.stampResistance(p("1"), p("2"), evalLdrResistance(component));
                    break;
                case "A_FUSE":
                    mna.stampResistance(p("1"), p("2"), component.state.blown === true
                        ? Math.max(1e6, posProp(props, "openResistance", 1e12, 1e6))
                        : posProp(props, "seriesResistance", 0.05, 1e-9));
                    break;
                case "A_LAMP": {
                    const nomV = Math.max(0.1, Math.abs(safeFinite(props.nominalVoltage, 12)));
                    const nomP = Math.max(0.001, Math.abs(safeFinite(props.nominalPower, 10)));
                    mna.stampResistance(p("1"), p("2"), (nomV * nomV) / nomP);
                    break;
                }
                case "A_HEATER":
                    mna.stampResistance(p("1"), p("2"), evalHeaterResistance(component));
                    break;
                case "A_SPEAKER":
                    mna.stampResistance(p("+"), p("-"), posProp(props, "impedance", 8, 0.01));
                    break;
                case "A_BUZZER":
                    mna.stampResistance(p("+"), p("-"), posProp(props, "resistance", 30, 0.01));
                    break;
                case "A_DC_MOTOR":
                case "A_DC_FAN":
                    mna.stampResistance(p("+"), p("-"), posProp(props, "windingResistance", kind === "A_DC_FAN" ? 18 : 6, 0.001));
                    break;
                case "A_POTENTIOMETER": {
                    const total = posProp(props, "resistance", 10000, 1e-6);
                    const pos = clamp(safeFinite(props.position, 0.5), 0, 1);
                    mna.stampResistance(p("1"), p("W"), Math.max(1e-3, total * pos));
                    mna.stampResistance(p("W"), p("2"), Math.max(1e-3, total * (1 - pos)));
                    break;
                }
                case "A_RESISTOR_ARRAY4": {
                    const r = posProp(props, "resistance", 10000, 1e-9);
                    for (const idx of [1, 2, 3, 4]) {
                        mna.stampResistance(p(`${idx}A`), p(`${idx}B`), r);
                    }
                    break;
                }
                // --- Capacitors ---
                case "A_CAPACITOR":
                case "A_ELECTROLYTIC_CAPACITOR":
                case "A_VARIABLE_CAPACITOR": {
                    const fallbackC = kind === "A_ELECTROLYTIC_CAPACITOR" ? 100e-6 : kind === "A_VARIABLE_CAPACITOR" ? 100e-12 : 1e-6;
                    const cap = posProp(props, "capacitance", fallbackC, 1e-15);
                    const esr = Math.max(0, safeFinite(props.esr ?? props.seriesResistance, 0));
                    const a = p(kind === "A_ELECTROLYTIC_CAPACITOR" ? "+" : "1");
                    const b = p(kind === "A_ELECTROLYTIC_CAPACITOR" ? "-" : "2");
                    if (esr > 1e-9) {
                        mna.stampImpedance(a, b, esr, -1 / (omega * cap));
                        mna.stampAdmittance(a, b, 1e-12, 0);
                    }
                    else {
                        mna.stampAdmittance(a, b, 1e-12, omega * cap);
                    }
                    break;
                }
                case "A_VARACTOR": {
                    const vDc = dcV(component, "A") - dcV(component, "K");
                    const cap = evalVaractorCapacitance(component, vDc);
                    const rLeak = Math.max(1e6, posProp(props, "leakageResistance", 1e10, 1e6));
                    mna.stampAdmittance(p("A"), p("K"), 1 / rLeak, omega * cap);
                    break;
                }
                case "A_PIEZO": {
                    const cap = posProp(props, "capacitance", 20e-9, 1e-15);
                    const rLeak = Math.max(1e3, posProp(props, "leakageResistance", 100e6, 1e3));
                    mna.stampAdmittance(p("+"), p("-"), 1 / rLeak, omega * cap);
                    break;
                }
                // --- Inductors & Resonators ---
                case "A_INDUCTOR":
                case "A_VARIABLE_INDUCTOR": {
                    const ind = posProp(props, "inductance", 1e-3, 1e-12);
                    const rSer = Math.max(1e-6, safeFinite(props.seriesResistance, 1e-3));
                    mna.stampImpedance(p("1"), p("2"), rSer, omega * ind);
                    break;
                }
                case "A_FERRITE_BEAD": {
                    const ind = posProp(props, "inductance", 1e-6, 1e-12);
                    const rSer = Math.max(1e-6, posProp(props, "seriesResistance", 0.2, 1e-6));
                    mna.stampImpedance(p("1"), p("2"), rSer, omega * ind);
                    break;
                }
                case "A_SOLENOID": {
                    const r = posProp(props, "resistance", 24, 1e-6);
                    const ind = posProp(props, "inductance", 0.05, 1e-12);
                    mna.stampImpedance(p("+"), p("-"), r, omega * ind);
                    break;
                }
                case "A_CRYSTAL": {
                    const rs = posProp(props, "seriesResistance", 30, 1e-6);
                    const lm = posProp(props, "motionalInductance", 0.01, 1e-12);
                    const cm = posProp(props, "motionalCapacitance", 20e-12, 1e-15);
                    const cp = posProp(props, "parallelCapacitance", 5e-12, 1e-15);
                    const xMotional = omega * lm - 1 / (omega * cm);
                    mna.stampImpedance(p("1"), p("2"), rs, xMotional);
                    mna.stampAdmittance(p("1"), p("2"), 1e-12, omega * cp);
                    break;
                }
                // --- Switches, Relays & Instruments ---
                case "A_SWITCH":
                case "A_REED_SWITCH":
                case "A_TILT_SWITCH":
                    mna.stampResistance(p("1"), p("2"), component.state.closed === true
                        ? posProp(props, "closedResistance", 0.01, 1e-6)
                        : Math.max(1e3, posProp(props, "openResistance", 1e12, 1e3)));
                    break;
                case "A_PUSH_BUTTON":
                    mna.stampResistance(p("1"), p("2"), component.state.pressed === true
                        ? posProp(props, "closedResistance", 0.01, 1e-6)
                        : Math.max(1e3, posProp(props, "openResistance", 1e12, 1e3)));
                    break;
                case "A_SPDT_SWITCH": {
                    const pos = Number(component.state.position ?? 0) === 1 ? 1 : 0;
                    const rClosed = posProp(props, "closedResistance", 0.02, 1e-6);
                    const rOpen = Math.max(1e3, posProp(props, "openResistance", 1e12, 1e3));
                    mna.stampResistance(p("COM"), p("A"), pos === 0 ? rClosed : rOpen);
                    mna.stampResistance(p("COM"), p("B"), pos === 1 ? rClosed : rOpen);
                    break;
                }
                case "A_DPST_SWITCH": {
                    const r = component.state.closed === true
                        ? posProp(props, "closedResistance", 0.02, 1e-6)
                        : Math.max(1e3, posProp(props, "openResistance", 1e12, 1e3));
                    mna.stampResistance(p("1A"), p("1B"), r);
                    mna.stampResistance(p("2A"), p("2B"), r);
                    break;
                }
                case "A_DPDT_SWITCH": {
                    const pos = Number(component.state.position ?? 0) === 1 ? 1 : 0;
                    const rClosed = posProp(props, "closedResistance", 0.02, 1e-6);
                    const rOpen = Math.max(1e3, posProp(props, "openResistance", 1e12, 1e3));
                    for (const pole of [1, 2]) {
                        mna.stampResistance(p(`COM${pole}`), p(`A${pole}`), pos === 0 ? rClosed : rOpen);
                        mna.stampResistance(p(`COM${pole}`), p(`B${pole}`), pos === 1 ? rClosed : rOpen);
                    }
                    break;
                }
                case "A_ROTARY_SWITCH_1P4T": {
                    const pos = clamp(Math.round(safeFinite(component.state.position, 0)), 0, 3);
                    const rClosed = posProp(props, "closedResistance", 0.03, 1e-6);
                    const rOpen = Math.max(1e3, posProp(props, "openResistance", 1e12, 1e3));
                    for (let i = 1; i <= 4; i += 1) {
                        mna.stampResistance(p("COM"), p(`T${i}`), i - 1 === pos ? rClosed : rOpen);
                    }
                    break;
                }
                case "A_ANALOG_SWITCH":
                    mna.stampResistance(p("A"), p("B"), component.state.closed === true
                        ? posProp(props, "onResistance", 25, 1e-6)
                        : Math.max(1e6, posProp(props, "offResistance", 1e9, 1e6)));
                    mna.stampResistance(p("CTRL"), p("GND"), 1e12);
                    break;
                case "A_RELAY":
                case "A_RELAY_SPDT": {
                    mna.stampResistance(p("COIL1"), p("COIL2"), posProp(props, "coilResistance", 400, 1e-6));
                    const energized = component.state.energized === true;
                    const rClosed = posProp(props, "contactResistance", 0.05, 1e-6);
                    const rOpen = Math.max(1e6, posProp(props, "openResistance", 1e12, 1e6));
                    mna.stampResistance(p("COM"), p("NO"), energized ? rClosed : rOpen);
                    if (kind === "A_RELAY_SPDT") {
                        mna.stampResistance(p("COM"), p("NC"), energized ? rOpen : rClosed);
                    }
                    break;
                }
                case "A_AMMETER":
                case "A_CURRENT_PROBE": {
                    const rInt = Math.max(1e-6, posProp(props, "internalResistance", 1e-3, 1e-9));
                    mna.stampVoltageSource(p("+"), p("-"), branchIndex.get(component.id), 0, 0, rInt);
                    break;
                }
                case "A_VOLTMETER":
                case "A_FREQUENCY_METER":
                    mna.stampResistance(p("+"), p("-"), Math.max(1e3, posProp(props, "inputResistance", 10000000, 1e3)));
                    break;
                case "A_MULTIMETER": {
                    const mode = String(props.mode ?? "VDC").toUpperCase();
                    if (mode === "IDC" || mode === "IAC") {
                        const rShunt = Math.max(1e-6, posProp(props, "shuntResistance", 0.01, 1e-9));
                        mna.stampVoltageSource(p("+"), p("-"), branchIndex.get(component.id), 0, 0, rShunt);
                    }
                    else {
                        mna.stampResistance(p("+"), p("-"), Math.max(1e3, posProp(props, "inputResistance", 10000000, 1e3)));
                    }
                    break;
                }
                case "A_WATTMETER": {
                    const rV = Math.max(1e3, posProp(props, "voltageResistance", 10000000, 1e3));
                    const rI = Math.max(1e-6, posProp(props, "currentResistance", 0.001, 1e-9));
                    mna.stampResistance(p("V+"), p("V-"), rV);
                    mna.stampVoltageSource(p("I+"), p("I-"), branchIndex.get(`${component.id}:I`), 0, 0, rI);
                    break;
                }
                case "A_OSCILLOSCOPE_2CH": {
                    const rIn = Math.max(1e3, posProp(props, "inputResistance", 10000000, 1e3));
                    mna.stampResistance(p("A+"), p("A-"), rIn);
                    mna.stampResistance(p("B+"), p("B-"), rIn);
                    mna.stampResistance(p("EXT+"), p("EXT-"), rIn);
                    break;
                }
                case "A_BODE_PLOTTER": {
                    const rIn = Math.max(1e3, posProp(props, "inputResistance", 10000000, 1e3));
                    mna.stampResistance(p("IN+"), pinConnected(component, "IN-") ? p("IN-") : -1, rIn);
                    mna.stampResistance(p("OUT+"), pinConnected(component, "OUT-") ? p("OUT-") : -1, rIn);
                    break;
                }
                case "A_VOLTAGE_PROBE":
                    mna.stampResistance(p("1"), -1, Math.max(1e6, posProp(props, "inputResistance", 100000000, 1e6)));
                    break;
                case "A_ADUC_ADC_IN":
                    mna.stampResistance(p("AIN"), pinConnected(component, "GND") ? p("GND") : -1, Math.max(1e3, posProp(props, "inputResistance", 10000000, 1e3)));
                    break;
                case "A_CURRENT_SENSOR":
                    mna.stampResistance(p("IP+"), p("IP-"), posProp(props, "pathResistance", 0.001, 1e-6));
                    mna.stampResistance(p("VCC"), p("GND"), 5000);
                    mna.stampResistance(p("OUT"), p("GND"), posProp(props, "outputResistance", 100, 1));
                    break;
                // --- Active Linear & Controlled Blocks ---
                case "A_OP_AMP": {
                    const a0 = props.openLoopGain !== undefined
                        ? posProp(props, "openLoopGain", 1e5, 1)
                        : posProp(props, "gain", 1e5, 1);
                    const gbw = posProp(props, "gbwHz", 1e6, 10);
                    const fp = Math.max(1e-3, gbw / a0);
                    const ratio = freqHz / fp;
                    const denom = 1 + ratio * ratio;
                    const gainRe = a0 / denom;
                    const gainIm = (-a0 * ratio) / denom;
                    const rIn = posProp(props, "inputResistance", 10000000, 1e3);
                    const rOut = props.outputResistance !== undefined
                        ? Math.max(0, safeFinite(props.outputResistance, 75))
                        : 75;
                    mna.stampResistance(p("IN+"), p("IN-"), rIn);
                    mna.stampControlledVoltage(p("OUT"), -1, p("IN+"), p("IN-"), branchIndex.get(component.id), gainRe, gainIm, rOut, false);
                    break;
                }
                case "A_INSTRUMENTATION_AMP": {
                    const rg = safeFinite(props.gainResistor ?? props.rg, 0);
                    const gainDc = props.gain !== undefined
                        ? Math.max(0.01, Math.abs(safeFinite(props.gain, 10)))
                        : rg > 0
                            ? 1 + 50000 / rg
                            : 10;
                    const gbw = posProp(props, "gbwHz", 1e6, 10);
                    const fp = Math.max(1e-3, gbw / Math.max(1, gainDc));
                    const ratio = freqHz / fp;
                    const denom = 1 + ratio * ratio;
                    const gainRe = gainDc / denom;
                    const gainIm = (-gainDc * ratio) / denom;
                    const rIn = posProp(props, "inputResistance", 1e9, 1e3);
                    const rOut = Math.max(0, safeFinite(props.outputResistance, 50));
                    const refNode = pinConnected(component, "REF") ? p("REF") : -1;
                    mna.stampResistance(p("IN+"), p("IN-"), rIn);
                    mna.stampControlledVoltage(p("OUT"), refNode, p("IN+"), p("IN-"), branchIndex.get(component.id), gainRe, gainIm, rOut, false);
                    break;
                }
                case "A_VCVS": {
                    const rIn = Math.max(1, posProp(props, "inputResistance", 1e9, 1));
                    const gain = safeFinite(props.gain, 2);
                    mna.stampResistance(p("IN+"), p("IN-"), rIn);
                    mna.stampControlledVoltage(p("OUT+"), p("OUT-"), p("IN+"), p("IN-"), branchIndex.get(component.id), gain, 0, 0, true);
                    break;
                }
                case "A_VCCS": {
                    const rIn = Math.max(1, posProp(props, "inputResistance", 1e9, 1));
                    const gm = safeFinite(props.transconductance ?? props.gm, 0.01);
                    mna.stampResistance(p("IN+"), p("IN-"), rIn);
                    mna.stampResistance(p("OUT+"), p("OUT-"), 1e12);
                    mna.stampVccs(p("OUT+"), p("OUT-"), p("IN+"), p("IN-"), gm, 0);
                    break;
                }
                case "A_TRANSFORMER": {
                    const ratio = posProp(props, "turnsRatio", 1, 1e-6);
                    mna.stampTransformer(p("P1"), p("P2"), p("S1"), p("S2"), ratio, branchIndex.get(`${component.id}:P`), branchIndex.get(`${component.id}:S`));
                    const lm = safeFinite(props.magnetizingInductance ?? props.lm, 0);
                    if (lm > 0) {
                        const rm = Math.max(1e-3, safeFinite(props.windingResistance, 0.1));
                        mna.stampImpedance(p("P1"), p("P2"), rm, omega * lm);
                    }
                    break;
                }
                // --- Linearized Semiconductors around DC Operating Point ---
                case "A_DIODE":
                case "A_LED":
                case "A_SCHOTTKY_DIODE":
                case "A_IR_LED":
                case "A_LASER_DIODE": {
                    const vDc = dcV(component, "A") - dcV(component, "K");
                    const vfDefault = kind === "A_SCHOTTKY_DIODE"
                        ? 0.3
                        : kind === "A_LED"
                            ? 2.0
                            : kind === "A_IR_LED"
                                ? 1.25
                                : kind === "A_LASER_DIODE"
                                    ? 1.9
                                    : 0.7;
                    const ronDefault = kind === "A_SCHOTTKY_DIODE" ? 0.5 : kind === "A_LED" ? 10 : 1;
                    const nDefault = kind === "A_SCHOTTKY_DIODE" ? 1.2 : kind === "A_LED" ? 2.0 : 1.8;
                    const iRefDefault = kind === "A_LED" ? 0.01 : 0.001;
                    const gd = shockleySmallSignalConductance(vDc, safeFinite(props.forwardVoltage, vfDefault), posProp(props, "onResistance", ronDefault, 1e-6), posProp(props, "offResistance", 1e9, 1e6), safeFinite(props.idealityFactor, nDefault), posProp(props, "referenceCurrent", iRefDefault, 1e-12), safeFinite(props.temperatureC, 25));
                    const cj = Math.max(0, safeFinite(props.junctionCapacitance, 0));
                    mna.stampAdmittance(p("A"), p("K"), gd, omega * cj);
                    break;
                }
                case "A_ZENER_DIODE": {
                    const vDc = dcV(component, "A") - dcV(component, "K");
                    const vf = Math.max(0.01, Math.abs(safeFinite(props.forwardVoltage, 0.7)));
                    const vz = Math.max(0.01, Math.abs(safeFinite(props.zenerVoltage, 5.1)));
                    const rOn = posProp(props, "onResistance", 5, 1e-6);
                    const gd = vDc > vf || vDc < -vz ? 1 / rOn : 1e-9;
                    const cj = Math.max(0, safeFinite(props.junctionCapacitance, 0));
                    mna.stampAdmittance(p("A"), p("K"), gd, omega * cj);
                    break;
                }
                case "A_BRIDGE_RECTIFIER": {
                    const vf = Math.max(0.01, Math.abs(safeFinite(props.forwardVoltage, 0.7)));
                    const rOn = posProp(props, "onResistance", 1, 1e-6);
                    const pairs = [
                        ["AC1", "+"],
                        ["AC2", "+"],
                        ["-", "AC1"],
                        ["-", "AC2"],
                    ];
                    for (const [aPin, kPin] of pairs) {
                        const vd = dcV(component, aPin) - dcV(component, kPin);
                        mna.stampAdmittance(p(aPin), p(kPin), vd > vf ? 1 / rOn : 1e-9, 0);
                    }
                    break;
                }
                case "A_PHOTODIODE":
                    mna.stampResistance(p("A"), p("K"), Math.max(1e6, posProp(props, "reverseResistance", 1e9, 1e6)));
                    break;
                case "A_NPN":
                case "A_DARLINGTON_NPN":
                case "A_PNP":
                case "A_DARLINGTON_PNP": {
                    const isPnp = kind === "A_PNP" || kind === "A_DARLINGTON_PNP";
                    const isDarlington = kind === "A_DARLINGTON_NPN" || kind === "A_DARLINGTON_PNP";
                    const sign = isPnp ? -1 : 1;
                    const vbe = sign * (dcV(component, "B") - dcV(component, "E"));
                    const vce = sign * (dcV(component, "C") - dcV(component, "E"));
                    const vbc = sign * (dcV(component, "B") - dcV(component, "C"));
                    const beta = Math.max(1, safeFinite(props.beta, isDarlington ? 1000 : 100));
                    const vf = safeFinite(props.baseEmitterVoltage, isDarlington ? 1.2 : 0.65);
                    const rb = Math.max(0.1, safeFinite(props.baseResistance, 25));
                    const ideality = safeFinite(props.idealityFactor, 1.2);
                    const tempC = safeFinite(props.temperatureC, 25);
                    const gbe = shockleySmallSignalConductance(vbe, vf, rb, 1e9, ideality, 0.001 / beta, tempC);
                    const gbc = shockleySmallSignalConductance(vbc, vf, rb, 1e9, ideality, 0.001 / beta, tempC);
                    const dvbe = Math.max(1e-5, Math.abs(vbe) * 1e-5);
                    const dvce = Math.max(1e-5, Math.abs(vce) * 1e-5);
                    const gm = (bjtCollectorCurrent(vce, vbe + dvbe, component) - bjtCollectorCurrent(vce, vbe - dvbe, component)) / (2 * dvbe);
                    const go = Math.max(1e-12, (bjtCollectorCurrent(vce + dvce, vbe, component) - bjtCollectorCurrent(vce - dvce, vbe, component)) / (2 * dvce));
                    const cPi = Math.max(0, safeFinite(props.baseEmitterCapacitance, 0));
                    const cMu = Math.max(0, safeFinite(props.baseCollectorCapacitance, 0));
                    mna.stampAdmittance(p("B"), p("E"), gbe, omega * cPi);
                    mna.stampAdmittance(p("B"), p("C"), gbc, omega * cMu);
                    mna.stampAdmittance(p("C"), p("E"), go, 0);
                    mna.stampVccs(p("C"), p("E"), p("B"), p("E"), gm, 0);
                    break;
                }
                case "A_NMOS":
                case "A_PMOS": {
                    const pChan = kind === "A_PMOS";
                    const vgs = dcV(component, "G") - dcV(component, "S");
                    const vds = dcV(component, "D") - dcV(component, "S");
                    const dv = 1e-4;
                    const gm = (mosfetCurrentModel(vds, vgs + dv, component, pChan) - mosfetCurrentModel(vds, vgs - dv, component, pChan)) / (2 * dv);
                    const gds = Math.max(1e-9, (mosfetCurrentModel(vds + dv, vgs, component, pChan) - mosfetCurrentModel(vds - dv, vgs, component, pChan)) / (2 * dv));
                    mna.stampAdmittance(p("D"), p("S"), gds, 0);
                    mna.stampVccs(p("D"), p("S"), p("G"), p("S"), gm, 0);
                    mna.stampResistance(p("G"), p("S"), Math.max(1e9, posProp(props, "gateLeakageResistance", 1e12, 1e9)));
                    break;
                }
                case "A_IGBT_N": {
                    const vge = dcV(component, "G") - dcV(component, "E");
                    const vce = dcV(component, "C") - dcV(component, "E");
                    const dv = 1e-4;
                    const gm = (mosfetCurrentModel(vce, vge + dv, component, false) - mosfetCurrentModel(vce, vge - dv, component, false)) / (2 * dv);
                    const gce = Math.max(1e-9, (mosfetCurrentModel(vce + dv, vge, component, false) - mosfetCurrentModel(vce - dv, vge, component, false)) / (2 * dv));
                    mna.stampAdmittance(p("C"), p("E"), gce, 0);
                    mna.stampVccs(p("C"), p("E"), p("G"), p("E"), gm, 0);
                    mna.stampResistance(p("G"), p("E"), Math.max(1e9, posProp(props, "gateLeakageResistance", 1e12, 1e9)));
                    break;
                }
                case "A_NJFET":
                case "A_PJFET": {
                    const pChan = kind === "A_PJFET";
                    const vgs = dcV(component, "G") - dcV(component, "S");
                    const vds = dcV(component, "D") - dcV(component, "S");
                    const dv = 1e-4;
                    const gm = (jfetCurrentModel(vds, vgs + dv, component, pChan) - jfetCurrentModel(vds, vgs - dv, component, pChan)) / (2 * dv);
                    const gds = Math.max(1e-9, (jfetCurrentModel(vds + dv, vgs, component, pChan) - jfetCurrentModel(vds - dv, vgs, component, pChan)) / (2 * dv));
                    mna.stampAdmittance(p("D"), p("S"), gds, 0);
                    mna.stampVccs(p("D"), p("S"), p("G"), p("S"), gm, 0);
                    const gatePin = pChan ? "S" : "G";
                    const otherPin = pChan ? "G" : "S";
                    const gGate = shockleySmallSignalConductance(dcV(component, gatePin) - dcV(component, otherPin), 0.65, 50, 1e9, 1.5, 1e-4, 25);
                    mna.stampAdmittance(p("G"), p("S"), gGate, 0);
                    break;
                }
                // --- Other Mixed-Signal / Power / Protection Blocks (Small-Signal Linearized) ---
                case "A_COMPARATOR":
                    mna.stampResistance(p("IN+"), p("IN-"), 1e12);
                    mna.stampResistance(p("OUT"), -1, posProp(props, "outputResistance", 10, 0.1));
                    break;
                case "A_SCHMITT_TRIGGER": {
                    const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                    mna.stampResistance(p("IN"), gnd, 1e9);
                    mna.stampResistance(p("OUT"), gnd, posProp(props, "outputResistance", 50, 0.1));
                    break;
                }
                case "A_VREG_FIXED":
                    mna.stampResistance(p("OUT"), p("GND"), posProp(props, "outputResistance", 0.08, 1e-3));
                    mna.stampResistance(p("IN"), p("GND"), 1e4);
                    break;
                case "A_LM317":
                    mna.stampResistance(p("OUT"), p("ADJ"), posProp(props, "outputResistance", 0.08, 1e-3));
                    mna.stampResistance(p("IN"), p("ADJ"), 1e4);
                    break;
                case "A_DAC_8BIT": {
                    const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                    mna.stampResistance(p("VOUT"), gnd, posProp(props, "outputResistance", 50, 0.1));
                    break;
                }
                case "A_ADC_8BIT": {
                    const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                    mna.stampResistance(p("VIN"), gnd, posProp(props, "inputResistance", 10000000, 1e3));
                    break;
                }
                case "A_TIMER_555":
                    mna.stampResistance(p("OUT"), p("GND"), 50);
                    mna.stampResistance(p("TRIG"), p("GND"), 1e9);
                    mna.stampResistance(p("THRESH"), p("GND"), 1e9);
                    break;
                case "A_HALL_SENSOR":
                case "A_PRESSURE_SENSOR":
                    mna.stampResistance(p("VCC"), p("GND"), 5000);
                    mna.stampResistance(p("OUT"), p("GND"), posProp(props, "outputResistance", 50, 0.1));
                    break;
                case "A_BRIDGE_H": {
                    const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                    const rOut = posProp(props, "onResistance", 0.6, 0.01);
                    mna.stampResistance(p("OUT1"), gnd, rOut);
                    mna.stampResistance(p("OUT2"), gnd, rOut);
                    break;
                }
                case "A_VARISTOR":
                case "A_TVS_DIODE":
                case "A_DIAC":
                    mna.stampResistance(p("1"), p("2"), Math.max(1e6, posProp(props, "offResistance", 1e9, 1e6)));
                    break;
                case "A_SCR":
                    mna.stampResistance(p("A"), p("K"), component.state.latched === true
                        ? posProp(props, "onResistance", 0.2, 1e-4)
                        : Math.max(1e6, posProp(props, "offResistance", 1e9, 1e6)));
                    mna.stampResistance(p("G"), p("K"), 1e6);
                    break;
                case "A_TRIAC":
                    mna.stampResistance(p("MT2"), p("MT1"), component.state.latched === true
                        ? posProp(props, "onResistance", 0.2, 1e-4)
                        : Math.max(1e6, posProp(props, "offResistance", 1e9, 1e6)));
                    mna.stampResistance(p("G"), p("MT1"), 1e6);
                    break;
                case "A_PHOTOTRANSISTOR":
                case "A_PHOTO_DARLINGTON":
                    mna.stampResistance(p("C"), p("E"), Math.max(1e4, posProp(props, "outputResistance", 1e6, 1e4)));
                    break;
                case "A_OPTOCOUPLER": {
                    const vLed = dcV(component, "LED_A") - dcV(component, "LED_K");
                    const gLed = shockleySmallSignalConductance(vLed, safeFinite(props.ledForwardVoltage, 1.2), posProp(props, "ledOnResistance", 20, 1e-4), 1e9, 2, 0.005, 25);
                    const ctr = Math.max(0, safeFinite(props.currentTransferRatio, 1));
                    mna.stampAdmittance(p("LED_A"), p("LED_K"), gLed, 0);
                    mna.stampResistance(p("C"), p("E"), Math.max(1e4, posProp(props, "outputOffResistance", 1e9, 1e4)));
                    mna.stampVccs(p("C"), p("E"), p("LED_A"), p("LED_K"), gLed * ctr, 0);
                    break;
                }
                case "A_DUAL_COLOR_LED":
                case "A_RGB_LED": {
                    const rOn = posProp(props, "onResistance", 15, 1e-4);
                    const channels = [
                        ["R", safeFinite(props.redForwardVoltage, 1.9)],
                        ["G", safeFinite(props.greenForwardVoltage, 2.2)],
                    ];
                    if (kind === "A_RGB_LED")
                        channels.push(["B", safeFinite(props.blueForwardVoltage, 3.0)]);
                    for (const [ch, vf] of channels) {
                        const gd = shockleySmallSignalConductance(dcV(component, ch) - dcV(component, "K"), vf, rOn, 1e9, 2, 0.01, 25);
                        mna.stampAdmittance(p(ch), p("K"), gd, 0);
                    }
                    break;
                }
                default:
                    break;
            }
        }
        const solved = mna.solve();
        if (!solved) {
            singularCount += 1;
            continue;
        }
        const vNodeRe = (node) => (node < 0 ? 0 : mna.solRe[node]);
        const vNodeIm = (node) => (node < 0 ? 0 : mna.solIm[node]);
        const vInRe = vNodeRe(inPosNode) - vNodeRe(inNegNode);
        const vInIm = vNodeIm(inPosNode) - vNodeIm(inNegNode);
        const vOutRe = vNodeRe(outPosNode) - vNodeRe(outNegNode);
        const vOutIm = vNodeIm(outPosNode) - vNodeIm(outNegNode);
        const vInMag = Math.hypot(vInRe, vInIm);
        const vOutMag = Math.hypot(vOutRe, vOutIm);
        let hRe = 0;
        let hIm = 0;
        const inDen = vInRe * vInRe + vInIm * vInIm;
        if (inDen > 1e-24) {
            hRe = (vOutRe * vInRe + vOutIm * vInIm) / inDen;
            hIm = (vOutIm * vInRe - vOutRe * vInIm) / inDen;
        }
        const magLinear = Math.hypot(hRe, hIm);
        const magDb = 20 * Math.log10(Math.max(magLinear, 1e-12));
        let phaseDeg = (Math.atan2(hIm, hRe) * 180) / Math.PI;
        if (prevPhaseDeg !== null) {
            while (phaseDeg - prevPhaseDeg > 180)
                phaseDeg -= 360;
            while (phaseDeg - prevPhaseDeg < -180)
                phaseDeg += 360;
        }
        prevPhaseDeg = phaseDeg;
        points.push({
            frequencyHz: freqHz,
            magLinear,
            magDb,
            phaseDeg,
            vInMag,
            vOutMag,
        });
    }
    if (!points.length) {
        return fail("Матриця AC-аналізу вироджена на всіх частотах. Перевірте з’єднання джерела, GND та замкнутість контурів.", warnings);
    }
    if (singularCount > 0) {
        warnings.push(`Пропущено ${singularCount} частотних точок через виродженість матриці.`);
    }
    const summary = analyzeBodeResponse(points);
    return {
        ok: true,
        warnings: uniqueStrings(warnings),
        points,
        ...summary,
        sourceLabel,
        outputLabel,
    };
}
// ---------------------------------------------------------------------------
// 2. DC Parameter Sweep / I-V Curve Tracer & CSV Exporters
// ---------------------------------------------------------------------------
function inferUnitFromParameterKey(key) {
    const lower = key.toLowerCase();
    if (lower.includes("voltage") || lower.includes("rail") || lower.includes("vref") || lower.includes("offset") || lower.includes("amplitude"))
        return "В";
    if (lower.includes("current"))
        return "А";
    if (lower.includes("resistance") || lower.includes("impedance"))
        return "Ω";
    if (lower.includes("capacitance"))
        return "Ф";
    if (lower.includes("inductance"))
        return "Гн";
    if (lower.includes("frequency"))
        return "Гц";
    if (lower.includes("temperature"))
        return "°C";
    if (lower.includes("position") || lower.includes("illumination") || lower.includes("duty"))
        return "%";
    return "";
}
const PRIMARY_VOLTAGE_PAIRS = {
    A_DIODE: ["A", "K"], A_LED: ["A", "K"], A_IR_LED: ["A", "K"], A_LASER_DIODE: ["A", "K"],
    A_ZENER_DIODE: ["A", "K"], A_SCHOTTKY_DIODE: ["A", "K"], A_VARACTOR: ["A", "K"],
    A_PHOTODIODE: ["A", "K"], A_SCR: ["A", "K"],
    A_NPN: ["C", "E"], A_PNP: ["C", "E"], A_DARLINGTON_NPN: ["C", "E"], A_DARLINGTON_PNP: ["C", "E"],
    A_IGBT_N: ["C", "E"], A_PHOTOTRANSISTOR: ["C", "E"], A_PHOTO_DARLINGTON: ["C", "E"], A_OPTOCOUPLER: ["C", "E"],
    A_NMOS: ["D", "S"], A_PMOS: ["D", "S"], A_NJFET: ["D", "S"], A_PJFET: ["D", "S"],
    A_TRIAC: ["MT2", "MT1"],
    A_OP_AMP: ["OUT", null], A_COMPARATOR: ["OUT", null], A_INSTRUMENTATION_AMP: ["OUT", null],
    A_SCHMITT_TRIGGER: ["OUT", "GND"], A_VREG_FIXED: ["OUT", "GND"], A_TIMER_555: ["OUT", "GND"],
    A_HALL_SENSOR: ["OUT", "GND"], A_PRESSURE_SENSOR: ["OUT", "GND"], A_CURRENT_SENSOR: ["OUT", "GND"],
    A_LM317: ["OUT", "ADJ"], A_DAC_8BIT: ["VOUT", "GND"], A_ADC_8BIT: ["VIN", "GND"], A_ADUC_ADC_IN: ["AIN", "GND"],
    A_OSCILLOSCOPE_2CH: ["A+", "A-"], A_BODE_PLOTTER: ["OUT+", "OUT-"], A_VCVS: ["OUT+", "OUT-"], A_VCCS: ["OUT+", "OUT-"],
    A_WATTMETER: ["V+", "V-"], A_TRANSFORMER: ["S1", "S2"], A_FUNCTION_GEN: ["+", "COM"],
    A_POTENTIOMETER: ["W", "2"], A_VOLTAGE_PROBE: ["1", null], A_BRIDGE_H: ["OUT1", "OUT2"],
    A_RESISTOR_ARRAY4: ["1A", "1B"], A_ANALOG_SWITCH: ["A", "B"],
    A_RELAY: ["COIL1", "COIL2"], A_RELAY_SPDT: ["COIL1", "COIL2"],
    A_SPDT_SWITCH: ["COM", "A"], A_DPST_SWITCH: ["1A", "1B"], A_DPDT_SWITCH: ["COM1", "A1"],
    A_ROTARY_SWITCH_1P4T: ["COM", "T1"], A_DUAL_COLOR_LED: ["R", "K"], A_RGB_LED: ["R", "K"],
};
function getPrimaryVoltagePair(component) {
    const kind = String(component.kind);
    const mapped = PRIMARY_VOLTAGE_PAIRS[kind];
    if (mapped)
        return [mapped[0], mapped[1]];
    const pins = getAnalogPins(kind, component);
    const ids = new Set(pins.map((p) => p.id));
    if (ids.has("+") && ids.has("-"))
        return ["+", "-"];
    if (ids.has("1") && ids.has("2"))
        return ["1", "2"];
    return [pins[0]?.id ?? "1", pins[1]?.id ?? null];
}
export function listSweepableSources(circuit) {
    const items = [];
    for (const component of circuit.components) {
        const kind = String(component.kind);
        if (!isAnalogKind(kind) || kind === "A_GND")
            continue;
        const def = getAnalogDefinition(kind);
        const controls = def?.controls ?? [];
        const params = [];
        const seenKeys = new Set();
        for (const control of controls) {
            const currentValue = safeFinite(component.props[control.key], safeFinite(def?.defaultParameters[control.key], 0));
            let suggestedStart = 0;
            let suggestedStop = Math.max(5, Math.abs(currentValue) * 2);
            if (control.key === "position" || control.key === "illumination") {
                suggestedStart = 0;
                suggestedStop = 1;
            }
            else if (control.key === "dutyCycle") {
                suggestedStart = 0.05;
                suggestedStop = 0.95;
            }
            else if (control.key === "temperatureC") {
                suggestedStart = -20;
                suggestedStop = 100;
            }
            else if (control.key === "resistance") {
                suggestedStart = Math.max(control.min, currentValue > 0 ? currentValue * 0.1 : 100);
                suggestedStop = Math.min(control.max, currentValue > 0 ? currentValue * 5 : 10000);
            }
            else if (control.key === "current") {
                suggestedStart = 0;
                suggestedStop = Math.min(control.max, Math.max(0.02, Math.abs(currentValue) * 2));
            }
            else if (control.key === "voltage" || control.key === "offset") {
                suggestedStart = currentValue < 0 ? currentValue * 2 : 0;
                suggestedStop = currentValue > 0 ? Math.max(5, currentValue * 2) : 5;
            }
            else {
                suggestedStart = Math.max(control.min, currentValue > 0 ? currentValue * 0.2 : control.min);
                suggestedStop = Math.min(control.max, currentValue > 0 ? currentValue * 2 : Math.max(control.min + 1, 10));
            }
            params.push({
                key: control.key,
                label: control.label,
                unit: control.unit ?? inferUnitFromParameterKey(control.key),
                currentValue,
                suggestedStart,
                suggestedStop,
            });
            seenKeys.add(control.key);
        }
        // Include any additional numeric props not listed in controls.
        for (const [key, rawVal] of Object.entries(component.props)) {
            if (seenKeys.has(key) || typeof rawVal !== "number" || !Number.isFinite(rawVal))
                continue;
            params.push({
                key,
                label: key,
                unit: inferUnitFromParameterKey(key),
                currentValue: rawVal,
                suggestedStart: rawVal >= 0 ? 0 : rawVal * 2,
                suggestedStop: rawVal > 0 ? rawVal * 2 : 5,
            });
        }
        if (!params.length)
            continue;
        const priority = kind === "A_VDC" || kind === "A_BATTERY" || kind === "A_IDC"
            ? 0
            : ALL_VOLTAGE_SOURCES.has(kind) || kind === "A_SOLAR_CELL"
                ? 1
                : kind === "A_POTENTIOMETER" || kind === "A_RESISTOR" || kind === "A_NTC" || kind === "A_PTC" || kind === "A_LDR"
                    ? 2
                    : 3;
        items.push({
            priority,
            item: {
                componentId: component.id,
                label: componentDisplayLabel(component),
                kind,
                title: def?.title ?? kind,
                parameters: params,
            },
        });
    }
    return items
        .sort((a, b) => a.priority - b.priority || naturalCompare(a.item.label, b.item.label))
        .map((entry) => entry.item);
}
export function listMeasurableTargets(circuit) {
    const items = [];
    for (const component of circuit.components) {
        const kind = String(component.kind);
        if (!isAnalogKind(kind) || kind === "A_GND")
            continue;
        const def = getAnalogDefinition(kind);
        const pins = getAnalogPins(kind, component).map((p) => p.id);
        let defaultMetric = "voltage";
        let defaultPinId = pins[0];
        let priority = 2;
        if (kind === "A_VOLTAGE_PROBE") {
            defaultMetric = "pinVoltage";
            defaultPinId = "1";
            priority = 0;
        }
        else if (kind === "A_AMMETER" || kind === "A_CURRENT_PROBE") {
            defaultMetric = "current";
            priority = 0;
        }
        else if (kind === "A_WATTMETER") {
            defaultMetric = "power";
            priority = 0;
        }
        else if (kind === "A_VOLTMETER" || kind === "A_MULTIMETER" || kind === "A_OSCILLOSCOPE_2CH") {
            defaultMetric = "voltage";
            priority = 0;
        }
        else if (kind === "A_DIODE" ||
            kind === "A_LED" ||
            kind === "A_SCHOTTKY_DIODE" ||
            kind === "A_ZENER_DIODE" ||
            kind === "A_NPN" ||
            kind === "A_PNP" ||
            kind === "A_NMOS" ||
            kind === "A_PMOS" ||
            kind === "A_NJFET" ||
            kind === "A_PJFET") {
            defaultMetric = "current";
            priority = 1;
        }
        else if (kind === "A_OP_AMP" || kind === "A_INSTRUMENTATION_AMP") {
            defaultMetric = "pinVoltage";
            defaultPinId = "OUT";
            priority = 1;
        }
        items.push({
            priority,
            item: {
                componentId: component.id,
                label: componentDisplayLabel(component),
                kind,
                title: def?.title ?? kind,
                pins,
                defaultMetric,
                defaultPinId,
            },
        });
    }
    return items
        .sort((a, b) => a.priority - b.priority || naturalCompare(a.item.label, b.item.label))
        .map((entry) => entry.item);
}
export function runDcSweep(project, circuitId, options) {
    const emptyFail = (error) => ({
        ok: false,
        error,
        points: [],
        xLabel: "",
        xUnit: "",
        yLabel: "",
        yUnit: "",
        minX: 0,
        maxX: 0,
        minY: 0,
        maxY: 0,
    });
    if (!Number.isFinite(options.startValue) || !Number.isFinite(options.stopValue)) {
        return emptyFail("Початкове та кінцеве значення розгортки мають бути коректними числами.");
    }
    // Clone project to ensure the user's live schematic is NEVER mutated.
    const cloned = cloneProject(project);
    const circuit = cloned.circuits[circuitId];
    if (!circuit)
        return emptyFail(`Схему «${circuitId}» не знайдено.`);
    const source = circuit.components.find((c) => c.id === options.sourceComponentId);
    if (!source || !isAnalogKind(String(source.kind))) {
        return emptyFail("Джерело розгортки не знайдено в аналоговій схемі.");
    }
    const target = circuit.components.find((c) => c.id === options.targetComponentId);
    if (!target || !isAnalogKind(String(target.kind))) {
        return emptyFail("Цільовий компонент для вимірювання не знайдено в аналоговій схемі.");
    }
    const steps = clamp(Math.round(safeFinite(options.steps, 41)), 5, 201);
    const srcDef = getAnalogDefinition(String(source.kind));
    const control = srcDef?.controls?.find((c) => c.key === options.parameterKey);
    const xLabel = `${componentDisplayLabel(source)}.${control?.label ?? options.parameterKey}`;
    const xUnit = control?.unit ?? inferUnitFromParameterKey(options.parameterKey);
    const targetLabel = componentDisplayLabel(target);
    const targetPins = getAnalogPins(String(target.kind), target);
    const resolvedPin1 = options.targetPinId || targetPins[0]?.id || "1";
    const resolvedPin2 = options.secondPinId;
    let yLabel = "";
    let yUnit = "";
    switch (options.targetMetric) {
        case "voltage":
            yLabel = `V(${targetLabel})`;
            yUnit = "В";
            break;
        case "current":
            yLabel = `I(${targetLabel})`;
            yUnit = "А";
            break;
        case "power":
            yLabel = `P(${targetLabel})`;
            yUnit = "Вт";
            break;
        case "pinVoltage":
            yLabel = resolvedPin2
                ? `V(${targetLabel}:${resolvedPin1} − ${resolvedPin2})`
                : `V(${targetLabel}:${resolvedPin1})`;
            yUnit = "В";
            break;
    }
    const [primaryPinA, primaryPinB] = getPrimaryVoltagePair(target);
    const points = [];
    let firstError;
    for (let i = 0; i < steps; i += 1) {
        const frac = steps === 1 ? 0 : i / (steps - 1);
        const x = options.startValue + frac * (options.stopValue - options.startValue);
        source.props[options.parameterKey] = x;
        // Reset volatile latched/transient states so every DC point is clean and reproducible.
        for (const comp of circuit.components) {
            if (!isAnalogKind(String(comp.kind)))
                continue;
            if ("previousVoltage" in comp.state)
                comp.state.previousVoltage = safeFinite(comp.props.initialVoltage, 0);
            if ("previousCurrent" in comp.state)
                comp.state.previousCurrent = safeFinite(comp.props.initialCurrent, 0);
            if ("blown" in comp.state)
                comp.state.blown = false;
            if ("latched" in comp.state)
                comp.state.latched = false;
        }
        applyDcSteadyStateOverrides(circuit);
        const evalRes = evaluateAnalogCircuit(cloned, circuitId, {
            dtSeconds: 1,
            timeSeconds: 0,
            advanceState: false,
        });
        if (evalRes.errors.length > 0 && !firstError) {
            firstError = evalRes.errors[0];
        }
        let y = 0;
        switch (options.targetMetric) {
            case "voltage": {
                const va = evalRes.pinVoltages.get(pinKey(target.id, primaryPinA)) ?? 0;
                const vb = primaryPinB ? (evalRes.pinVoltages.get(pinKey(target.id, primaryPinB)) ?? 0) : 0;
                y = va - vb;
                break;
            }
            case "current":
                y = evalRes.componentCurrents.get(target.id) ?? 0;
                break;
            case "power":
                y = evalRes.componentPowers.get(target.id) ?? 0;
                break;
            case "pinVoltage": {
                const v1 = evalRes.pinVoltages.get(pinKey(target.id, resolvedPin1)) ?? 0;
                const v2 = resolvedPin2 ? (evalRes.pinVoltages.get(pinKey(target.id, resolvedPin2)) ?? 0) : 0;
                y = v1 - v2;
                break;
            }
        }
        points.push({
            x,
            y: Number.isFinite(y) ? y : 0,
            converged: evalRes.converged && evalRes.errors.length === 0,
        });
    }
    if (firstError && points.every((pt) => !pt.converged)) {
        return emptyFail(firstError);
    }
    let minX = points[0].x;
    let maxX = points[0].x;
    let minY = points[0].y;
    let maxY = points[0].y;
    for (const pt of points) {
        if (pt.x < minX)
            minX = pt.x;
        if (pt.x > maxX)
            maxX = pt.x;
        if (pt.y < minY)
            minY = pt.y;
        if (pt.y > maxY)
            maxY = pt.y;
    }
    return {
        ok: true,
        points,
        xLabel,
        xUnit,
        yLabel,
        yUnit,
        minX,
        maxX,
        minY,
        maxY,
    };
}
export function exportSweepCsv(result) {
    const xHeader = result.xUnit ? `${result.xLabel} (${result.xUnit})` : result.xLabel || "X";
    const yHeader = result.yUnit ? `${result.yLabel} (${result.yUnit})` : result.yLabel || "Y";
    const lines = [[xHeader, yHeader, "Converged"].map(escapeCsvCell).join(",")];
    for (const pt of result.points) {
        lines.push([pt.x, pt.y, pt.converged ? "true" : "false"].map(escapeCsvCell).join(","));
    }
    return lines.join("\n");
}
export function exportBodeCsv(result) {
    const lines = [
        ["Frequency (Hz)", "Magnitude (dB)", "Phase (deg)", "Gain (V/V)", "Vin (V)", "Vout (V)"]
            .map(escapeCsvCell)
            .join(","),
    ];
    for (const pt of result.points) {
        lines.push([pt.frequencyHz, pt.magDb, pt.phaseDeg, pt.magLinear, pt.vInMag, pt.vOutMag]
            .map(escapeCsvCell)
            .join(","));
    }
    return lines.join("\n");
}
// ---------------------------------------------------------------------------
// 3. DC Operating Point & Node Voltage Overlay
// ---------------------------------------------------------------------------
function anchorPinScore(component, pinId) {
    const kind = String(component.kind);
    if (kind === "A_VOLTAGE_PROBE")
        return 0;
    if (kind === "A_OP_AMP" || kind === "A_INSTRUMENTATION_AMP")
        return pinId === "OUT" ? 1 : 5;
    if (kind === "A_VOLTMETER" || kind === "A_MULTIMETER" || kind === "A_BODE_PLOTTER")
        return 2;
    if (kind === "A_POTENTIOMETER")
        return pinId === "W" ? 2 : 5;
    if (kind === "A_RESISTOR" || kind === "A_CAPACITOR" || kind === "A_INDUCTOR" || kind === "A_DIODE" || kind === "A_LED")
        return 3;
    if (ALL_VOLTAGE_SOURCES.has(kind))
        return 6;
    if (kind === "A_GND")
        return 10;
    return 4;
}
export function computeDcOperatingPoint(project, circuitId, digitalPinValues) {
    const cloned = cloneProject(project);
    const circuit = cloned.circuits[circuitId];
    if (!circuit) {
        return {
            ok: false,
            converged: false,
            errors: [`Схему «${circuitId}» не знайдено.`],
            warnings: [],
            nodes: [],
            totalPowerW: 0,
            pinVoltages: new Map(),
        };
    }
    applyDcSteadyStateOverrides(circuit);
    const evalRes = evaluateAnalogCircuit(cloned, circuitId, {
        dtSeconds: 1,
        timeSeconds: 0,
        advanceState: false,
        digitalPinValues,
    });
    const netlist = buildAnalogNetlist(circuit);
    const { componentById, uf, connectedPins, wireNetNamesByRoot, groundKeys } = netlist;
    const groundRoot = groundKeys.length > 0 ? uf.find(groundKeys[0]) : null;
    const pinsByRoot = new Map();
    const includeKeys = new Set(connectedPins);
    for (const gk of groundKeys)
        includeKeys.add(gk);
    for (const key of includeKeys) {
        const root = uf.find(key);
        let list = pinsByRoot.get(root);
        if (!list) {
            list = [];
            pinsByRoot.set(root, list);
        }
        list.push(key);
    }
    const pickAnchorPin = (keys) => {
        let bestKey = keys[0];
        let bestScore = Infinity;
        for (const key of keys) {
            const parsed = parsePinKey(key);
            const comp = parsed ? componentById.get(parsed.componentId) : undefined;
            const score = comp && parsed ? anchorPinScore(comp, parsed.pinId) : 99;
            if (score < bestScore || (score === bestScore && naturalCompare(key, bestKey) < 0)) {
                bestScore = score;
                bestKey = key;
            }
        }
        return bestKey;
    };
    // Sort roots deterministically (ground first, then by anchor pin label/coordinates).
    const sortedRoots = [...pinsByRoot.keys()].sort((ra, rb) => {
        if (ra === groundRoot)
            return -1;
        if (rb === groundRoot)
            return 1;
        return naturalCompare(pickAnchorPin(pinsByRoot.get(ra)), pickAnchorPin(pinsByRoot.get(rb)));
    });
    const nodes = [];
    let autoIndex = 1;
    for (const root of sortedRoots) {
        const keys = pinsByRoot.get(root).sort(naturalCompare);
        const isGround = groundRoot !== null && root === groundRoot;
        const anchorPinKey = pickAnchorPin(keys);
        let netName;
        if (isGround) {
            netName = "GND";
        }
        else {
            const named = wireNetNamesByRoot.get(root);
            netName = named || `N${String(autoIndex).padStart(3, "0")}`;
            if (!named)
                autoIndex += 1;
        }
        let voltage = 0;
        if (!isGround) {
            for (const key of keys) {
                const v = evalRes.pinVoltages.get(key);
                if (v !== undefined && Number.isFinite(v)) {
                    voltage = v;
                    break;
                }
            }
        }
        nodes.push({
            netId: isGround ? "0" : netName,
            netName,
            voltage,
            isGround,
            anchorPinKey,
            pinKeys: keys,
        });
    }
    let totalPowerW = 0;
    for (const power of evalRes.componentPowers.values()) {
        if (Number.isFinite(power) && power > 0) {
            totalPowerW += power;
        }
    }
    return {
        ok: evalRes.errors.length === 0,
        converged: evalRes.converged,
        errors: [...evalRes.errors],
        warnings: [...evalRes.warnings],
        nodes,
        totalPowerW,
        pinVoltages: new Map(evalRes.pinVoltages),
    };
}
// ---------------------------------------------------------------------------
// 4. Bill of Materials (BOM) & SPICE-Like Netlist Exporters
// ---------------------------------------------------------------------------
function extractBomValue(component) {
    const kind = String(component.kind);
    if (isAnalogKind(kind)) {
        const def = getAnalogDefinition(kind);
        if (def?.primaryParameter) {
            const control = def.controls?.find((c) => c.key === def.primaryParameter);
            const raw = component.props[def.primaryParameter];
            if (typeof raw === "number" && Number.isFinite(raw)) {
                return formatEngineering(raw, control?.unit ?? "");
            }
        }
        const primary = formatAnalogPrimaryValue(component);
        const model = typeof component.props.model === "string" ? component.props.model.trim() : "";
        return primary && primary !== model ? primary : "";
    }
    switch (kind) {
        case "CLOCK":
            return formatEngineering(safeFinite(component.props.frequencyHz, 1), "Гц");
        case "ADUC_IN":
        case "ADUC_OUT":
            return String(component.props.pin ?? "");
        case "AND":
        case "OR":
        case "NAND":
        case "NOR":
        case "XOR":
        case "XNOR":
            return `${safeFinite(component.props.inputCount, 2)}-in`;
        default:
            return "";
    }
}
export function buildBomRows(project, circuitId) {
    const circuit = project.circuits[circuitId];
    if (!circuit)
        return [];
    const libByKind = new Map(COMPONENT_LIBRARY.map((entry) => [String(entry.kind), entry]));
    const groups = new Map();
    for (const component of circuit.components) {
        const kind = String(component.kind);
        if (kind === "A_GND")
            continue;
        const analogDef = getAnalogDefinition(kind);
        const libEntry = libByKind.get(kind);
        const title = analogDef?.title ?? libEntry?.title ?? kind;
        const category = analogDef?.category ?? libEntry?.category ?? "Інше";
        const model = typeof component.props.model === "string" ? component.props.model.trim() : "";
        const value = extractBomValue(component);
        const ref = component.label?.trim() || component.id;
        const groupKey = `${kind}\u0000${value}\u0000${model}`;
        const existing = groups.get(groupKey);
        if (existing) {
            existing.references.push(ref);
            existing.quantity += 1;
        }
        else {
            groups.set(groupKey, {
                references: [ref],
                quantity: 1,
                kind,
                title,
                value,
                model,
                category,
            });
        }
    }
    const rows = [...groups.values()];
    for (const row of rows) {
        row.references.sort(naturalCompare);
    }
    rows.sort((a, b) => naturalCompare(a.category, b.category) || naturalCompare(a.references[0] ?? "", b.references[0] ?? ""));
    return rows;
}
export function exportBomCsv(project, circuitId) {
    const rows = buildBomRows(project, circuitId);
    const header = ["Reference", "Quantity", "Title", "Value", "Model", "Kind", "Category"]
        .map(escapeCsvCell)
        .join(",");
    const lines = [header];
    for (const row of rows) {
        lines.push([
            row.references.join(" "),
            row.quantity,
            row.title,
            row.value,
            row.model,
            row.kind,
            row.category,
        ]
            .map(escapeCsvCell)
            .join(","));
    }
    return lines.join("\n");
}
function sanitizeSpiceIdentifier(raw, fallbackPrefix) {
    const cleaned = raw.trim().replace(/\s+/g, "_").replace(/[^A-Za-z0-9_$-]/g, "");
    return cleaned || fallbackPrefix;
}
function ensureSpicePrefix(designator, prefix) {
    return designator.toUpperCase().startsWith(prefix.toUpperCase()) ? designator : `${prefix}${designator}`;
}
export function exportNetlistText(project, circuitId) {
    const circuit = project.circuits[circuitId];
    if (!circuit) {
        return `* Circuit "${circuitId}" not found\n.END`;
    }
    // Build unified Union-Find across all routed wires (analog + digital).
    const uf = new UnionFind();
    const connectedPins = new Set();
    const wireNameByPin = new Map();
    for (const comp of circuit.components) {
        for (const pin of getComponentPins(comp, project)) {
            uf.add(pinKey(comp.id, pin.id));
        }
    }
    for (const wire of circuit.wires) {
        if (wire.mode === "air")
            continue;
        if (isFreeWireEndpoint(wire.from) || isFreeWireEndpoint(wire.to))
            continue;
        const fromKey = pinKey(wire.from.componentId, wire.from.pinId);
        const toKey = pinKey(wire.to.componentId, wire.to.pinId);
        uf.union(fromKey, toKey);
        connectedPins.add(fromKey);
        connectedPins.add(toKey);
        const netName = wire.netName?.trim();
        if (netName) {
            wireNameByPin.set(fromKey, sanitizeSpiceIdentifier(netName, "NET"));
        }
    }
    const groundKeys = circuit.components
        .filter((c) => String(c.kind) === "A_GND")
        .map((c) => pinKey(c.id, "1"));
    for (let i = 1; i < groundKeys.length; i += 1) {
        uf.union(groundKeys[0], groundKeys[i]);
    }
    const groundRoot = groundKeys.length > 0 ? uf.find(groundKeys[0]) : null;
    const netNameByRoot = new Map();
    if (groundRoot)
        netNameByRoot.set(groundRoot, "0");
    for (const [k, name] of wireNameByPin.entries()) {
        const root = uf.find(k);
        if (!netNameByRoot.has(root))
            netNameByRoot.set(root, name);
    }
    let nextNetNumber = 1;
    const sortedConnected = [...connectedPins].sort(naturalCompare);
    for (const key of sortedConnected) {
        const root = uf.find(key);
        if (!netNameByRoot.has(root)) {
            netNameByRoot.set(root, `N${String(nextNetNumber).padStart(3, "0")}`);
            nextNetNumber += 1;
        }
    }
    const netOf = (comp, pId) => {
        const key = pinKey(comp.id, pId);
        if (groundRoot && uf.find(key) === groundRoot)
            return "0";
        if (!connectedPins.has(key))
            return "NC";
        return netNameByRoot.get(uf.find(key)) ?? "NC";
    };
    const sortedComponents = [...circuit.components].sort((a, b) => naturalCompare(componentDisplayLabel(a), componentDisplayLabel(b)));
    const lines = [
        `* ST841 SPICE-like Netlist`,
        `* Project: ${project.name || "Untitled"}`,
        `* Circuit: ${circuit.name || circuitId}`,
        `* Components: ${circuit.components.filter((c) => String(c.kind) !== "A_GND").length}, Nets: ${netNameByRoot.size}`,
        ``,
    ];
    const usedDesignators = new Set();
    const uniqueDesignator = (raw, prefix) => {
        const base = ensureSpicePrefix(sanitizeSpiceIdentifier(raw, prefix), prefix);
        if (!usedDesignators.has(base)) {
            usedDesignators.add(base);
            return base;
        }
        let suffix = 2;
        while (usedDesignators.has(`${base}_${suffix}`))
            suffix += 1;
        const candidate = `${base}_${suffix}`;
        usedDesignators.add(candidate);
        return candidate;
    };
    let bodePlotter;
    for (const comp of sortedComponents) {
        const kind = String(comp.kind);
        if (kind === "A_GND")
            continue;
        if (kind === "A_BODE_PLOTTER" && !bodePlotter)
            bodePlotter = comp;
        const props = comp.props;
        const rawLabel = componentDisplayLabel(comp);
        const model = typeof props.model === "string" && props.model.trim() ? sanitizeSpiceIdentifier(props.model, kind) : "";
        const n = (pId) => netOf(comp, pId);
        switch (kind) {
            case "A_RESISTOR":
                lines.push(`${uniqueDesignator(rawLabel, "R")} ${n("1")} ${n("2")} ${formatSpiceValue(posProp(props, "resistance", 1000))}`);
                break;
            case "A_NTC":
                lines.push(`${uniqueDesignator(rawLabel, "R")} ${n("1")} ${n("2")} ${formatSpiceValue(evalNtcResistance(comp))} ; NTC T=${safeFinite(props.temperatureC, 25)}C`);
                break;
            case "A_PTC":
                lines.push(`${uniqueDesignator(rawLabel, "R")} ${n("1")} ${n("2")} ${formatSpiceValue(evalPtcResistance(comp))} ; PTC T=${safeFinite(props.temperatureC, 25)}C`);
                break;
            case "A_LDR":
                lines.push(`${uniqueDesignator(rawLabel, "R")} ${n("1")} ${n("2")} ${formatSpiceValue(evalLdrResistance(comp))} ; LDR`);
                break;
            case "A_POTENTIOMETER": {
                const total = posProp(props, "resistance", 10000);
                const pos = clamp(safeFinite(props.position, 0.5), 0, 1);
                const des = uniqueDesignator(rawLabel, "X");
                lines.push(`${des} ${n("1")} ${n("W")} ${n("2")} POT R=${formatSpiceValue(total)} POS=${Number(pos.toFixed(3))}`);
                break;
            }
            case "A_CAPACITOR":
            case "A_VARIABLE_CAPACITOR":
                lines.push(`${uniqueDesignator(rawLabel, "C")} ${n("1")} ${n("2")} ${formatSpiceValue(posProp(props, "capacitance", 1e-6))}`);
                break;
            case "A_ELECTROLYTIC_CAPACITOR":
                lines.push(`${uniqueDesignator(rawLabel, "C")} ${n("+")} ${n("-")} ${formatSpiceValue(posProp(props, "capacitance", 100e-6))}`);
                break;
            case "A_INDUCTOR":
            case "A_VARIABLE_INDUCTOR":
                lines.push(`${uniqueDesignator(rawLabel, "L")} ${n("1")} ${n("2")} ${formatSpiceValue(posProp(props, "inductance", 1e-3))}`);
                break;
            case "A_VDC":
            case "A_BATTERY":
                lines.push(`${uniqueDesignator(rawLabel, "V")} ${n("+")} ${n("-")} DC ${formatSpiceValue(safeFinite(props.voltage, kind === "A_BATTERY" ? 9 : 5))}`);
                break;
            case "A_VAC": {
                const off = formatSpiceValue(safeFinite(props.offset, 0));
                const amp = formatSpiceValue(safeFinite(props.amplitude, 5));
                const freq = formatSpiceValue(safeFinite(props.frequency, 50));
                lines.push(`${uniqueDesignator(rawLabel, "V")} ${n("+")} ${n("-")} SIN(${off} ${amp} ${freq}) AC 1`);
                break;
            }
            case "A_FUNCTION_GEN": {
                const wave = String(props.waveform ?? "sine").toUpperCase();
                const freq = formatSpiceValue(safeFinite(props.frequency, 1000));
                const amp = formatSpiceValue(safeFinite(props.amplitude, 5));
                const rOut = formatSpiceValue(safeFinite(props.outputResistance, 50));
                lines.push(`${uniqueDesignator(rawLabel, "V")} ${n("+")} ${n("COM")} AC 1 ; XFG ${wave} FREQ=${freq} AMP=${amp} ROUT=${rOut} NEG=${n("-")}`);
                break;
            }
            case "A_PULSE_VOLTAGE_SOURCE":
            case "A_PWM_SOURCE": {
                const lo = formatSpiceValue(safeFinite(props.lowVoltage, 0));
                const hi = formatSpiceValue(safeFinite(props.highVoltage, 5));
                const freq = posProp(props, "frequency", kind === "A_PWM_SOURCE" ? 500 : 1000, 1e-6);
                const period = 1 / freq;
                const duty = clamp(safeFinite(props.dutyCycle, 0.5), 0.01, 0.99);
                lines.push(`${uniqueDesignator(rawLabel, "V")} ${n("+")} ${n("-")} PULSE(${lo} ${hi} 0 1n 1n ${formatSpiceValue(period * duty)} ${formatSpiceValue(period)}) AC 1`);
                break;
            }
            case "A_IDC":
                lines.push(`${uniqueDesignator(rawLabel, "I")} ${n("+")} ${n("-")} DC ${formatSpiceValue(safeFinite(props.current, 0.01))}`);
                break;
            case "A_DIODE":
            case "A_LED":
            case "A_SCHOTTKY_DIODE":
            case "A_ZENER_DIODE":
            case "A_IR_LED":
            case "A_LASER_DIODE":
                lines.push(`${uniqueDesignator(rawLabel, "D")} ${n("A")} ${n("K")} ${model || kind}`);
                break;
            case "A_NPN":
            case "A_PNP":
            case "A_DARLINGTON_NPN":
            case "A_DARLINGTON_PNP":
                lines.push(`${uniqueDesignator(rawLabel, "Q")} ${n("C")} ${n("B")} ${n("E")} ${model || kind}`);
                break;
            case "A_NMOS":
            case "A_PMOS":
                lines.push(`${uniqueDesignator(rawLabel, "M")} ${n("D")} ${n("G")} ${n("S")} ${n("S")} ${model || kind}`);
                break;
            case "A_NJFET":
            case "A_PJFET":
                lines.push(`${uniqueDesignator(rawLabel, "J")} ${n("D")} ${n("G")} ${n("S")} ${model || kind}`);
                break;
            case "A_VCVS":
                lines.push(`${uniqueDesignator(rawLabel, "E")} ${n("OUT+")} ${n("OUT-")} ${n("IN+")} ${n("IN-")} ${safeFinite(props.gain, 2)}`);
                break;
            case "A_VCCS":
                lines.push(`${uniqueDesignator(rawLabel, "G")} ${n("OUT+")} ${n("OUT-")} ${n("IN+")} ${n("IN-")} ${formatSpiceValue(safeFinite(props.transconductance, 0.01))}`);
                break;
            case "A_OP_AMP":
                lines.push(`${uniqueDesignator(rawLabel, "X")} ${n("IN+")} ${n("IN-")} ${n("V+")} ${n("V-")} ${n("OUT")} ${model || "OPAMP"} ; A0=${formatSpiceValue(safeFinite(props.openLoopGain ?? props.gain, 1e5))} GBW=${formatSpiceValue(safeFinite(props.gbwHz, 1e6))}`);
                break;
            case "A_INSTRUMENTATION_AMP":
                lines.push(`${uniqueDesignator(rawLabel, "X")} ${n("IN+")} ${n("IN-")} ${n("REF")} ${n("OUT")} ${model || "INA"} ; G=${safeFinite(props.gain, 10)}`);
                break;
            case "A_TRANSFORMER":
                lines.push(`${uniqueDesignator(rawLabel, "X")} ${n("P1")} ${n("P2")} ${n("S1")} ${n("S2")} XFMR ; N=${safeFinite(props.turnsRatio, 1)}`);
                break;
            default: {
                const pins = getComponentPins(comp, project);
                const pinList = pins.map((pin) => n(pin.id)).join(" ");
                const valNote = extractBomValue(comp);
                const comment = valNote ? ` ; ${valNote}` : "";
                lines.push(`${uniqueDesignator(rawLabel, "X")} ${pinList} ${model || kind}${comment}`);
                break;
            }
        }
    }
    const acPpd = bodePlotter ? Math.round(safeFinite(bodePlotter.props.pointsPerDecade, 25)) : 25;
    const acStart = bodePlotter ? formatSpiceValue(posProp(bodePlotter.props, "startFreqHz", 1, 1e-3)) : "1";
    const acStop = bodePlotter ? formatSpiceValue(posProp(bodePlotter.props, "stopFreqHz", 1000000, 1)) : "1MEG";
    lines.push("");
    lines.push(".OP");
    lines.push(`.AC DEC ${acPpd} ${acStart} ${acStop}`);
    lines.push(".END");
    return lines.join("\n");
}
