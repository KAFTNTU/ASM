const SKIP_EMPTY = new Set();
const SKIP_SWITCH = new Set([
    "M24 27 L55 12",
    "M25 28 L55 12",
]);
const SKIP_PUSH_BUTTON = new Set([
    "M22 24 H58",
    "M40 24 V8",
    "M20 26 H60",
    "M40 26 V10",
    "M33 10 H47",
]);
const SKIP_SPDT = new Set([
    "M29 38 L70 22",
    "M31 39 L69 21",
]);
const SKIP_DPST = new Set([
    "M30 18 L88 5",
    "M30 58 L88 45",
    "M24 24 L84 10",
    "M24 58 L84 44",
    "M54 12 V46",
    "M49 29 H59",
]);
const SKIP_DPDT = new Set([
    "M31 29 L109 11",
    "M31 79 L109 65",
    "M28 30 L106 14",
    "M28 76 L106 60",
    "M68 22 V68",
    "M63 45 H73",
]);
const SKIP_ROTARY_1P4T = new Set([
    "M34 58.5 L102 21",
    "M34 58 L98 16",
    "M72 58 A28 28 0 0 1 92 78",
]);
const SKIP_RELAY = new Set([
    "M88 60 L66 36",
    "M52 14 V86",
]);
const SKIP_RELAY_SPDT = new Set([
    "M104 66 L79 32",
    "M105 63 V31",
    "M56 14 V106",
]);
const SKIP_ANALOG_SWITCH = new Set([
    "M29 38 L70 22",
]);
const SKIP_REED = new Set([
    "M0 20 H20 L38 14",
]);
const SKIP_TILT = new Set([
    "M18 20 L38 13",
]);
const SKIP_FUSE = new Set([
    "M14 20 C22 10, 38 30, 46 20",
]);
const SKIP_POTENTIOMETER = new Set([
    "M30 40 V28",
    "M26 33 L30 27 L34 33",
]);
const SKIP_SOLENOID = new Set([
    "M22 9 H62",
    "M55 5 L62 9 L55 13",
    "M22 12 H54",
]);
const SKIP_DC_FAN = new Set([
    "M40 27 C32 14 48 14 40 27",
    "M43 30 C56 22 56 38 43 30",
    "M40 33 C48 46 32 46 40 33",
    "M37 30 C24 38 24 22 37 30",
]);
const FAN_BASE_PETALS = [
    [0, -3, -8, -16, 8, -16],
    [3, 0, 16, -8, 16, 8],
    [0, 3, 8, 16, -8, 16],
    [-3, 0, -16, 8, -16, -8],
];
function fmt1(value) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
function computeVisualRotorAngle(speedRpm, simTimeSeconds) {
    const rawRpm = Number(speedRpm ?? 0);
    const rpm = Number.isFinite(rawRpm) ? rawRpm : 0;
    if (Math.abs(rpm) <= 0.1)
        return 0;
    const safeTime = Number.isFinite(simTimeSeconds) ? Math.max(0, simTimeSeconds) : 0;
    const rawRps = rpm / 60;
    // Cap visual revolution rate so blades spin smoothly without high-RPM strobing.
    const visualRps = Math.sign(rawRps) * Math.min(Math.abs(rawRps), 2.3);
    const activeOffset = Math.abs(rpm) > 1 && safeTime === 0 ? Math.sign(rpm) * 0.35 : 0;
    return (activeOffset + visualRps * safeTime * Math.PI * 2) % (Math.PI * 2);
}
function buildFanBladePath(theta) {
    const cx = 40;
    const cy = 30;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const rot = (dx, dy) => `${fmt1(cx + dx * cos - dy * sin)} ${fmt1(cy + dx * sin + dy * cos)}`;
    const parts = [];
    for (const [sx, sy, c1x, c1y, c2x, c2y] of FAN_BASE_PETALS) {
        const start = rot(sx, sy);
        const cp1 = rot(c1x, c1y);
        const cp2 = rot(c2x, c2y);
        parts.push(`M${start} C${cp1} ${cp2} ${start}`);
    }
    return parts.join(" ");
}
function buildMotorRotationLinkage(rpm, theta) {
    const cx = 40;
    const cy = 30;
    const r = 15.5;
    const dir = rpm >= 0 ? 1 : -1;
    const a0 = theta - dir * 0.8;
    const a1 = theta + dir * 0.8;
    const sx = cx + r * Math.cos(a0);
    const sy = cy + r * Math.sin(a0);
    const ex = cx + r * Math.cos(a1);
    const ey = cy + r * Math.sin(a1);
    // Tangent unit vector at endpoint (ex, ey) in direction of rotation
    const tx = -dir * Math.sin(a1);
    const ty = dir * Math.cos(a1);
    const nx = -ty;
    const ny = tx;
    const w1x = ex - tx * 4.2 + nx * 2.2;
    const w1y = ey - ty * 4.2 + ny * 2.2;
    const w2x = ex - tx * 4.2 - nx * 2.2;
    const w2y = ey - ty * 4.2 - ny * 2.2;
    const sweep = dir > 0 ? 1 : 0;
    return `M${fmt1(sx)} ${fmt1(sy)} A${r} ${r} 0 0 ${sweep} ${fmt1(ex)} ${fmt1(ey)} M${fmt1(w1x)} ${fmt1(w1y)} L${fmt1(ex)} ${fmt1(ey)} L${fmt1(w2x)} ${fmt1(w2y)}`;
}
export function resolveStatefulAnalogSymbol(kind, props, state, simTimeSeconds = 0) {
    switch (kind) {
        case "A_SWITCH":
            return {
                skipPaths: SKIP_SWITCH,
                bladePath: state.closed === true ? "M26 30 H54" : "M25 28 L55 12",
                actuatorBox: { x: 16, y: 6, width: 48, height: 30, mode: "toggle" },
            };
        case "A_PUSH_BUTTON":
            return {
                skipPaths: SKIP_PUSH_BUTTON,
                bladePath: state.pressed === true
                    ? "M20 37 H60 M40 37 V21 M33 21 H47"
                    : "M20 26 H60 M40 26 V10 M33 10 H47",
                actuatorBox: { x: 16, y: 4, width: 48, height: 44, mode: "momentary" },
            };
        case "A_SPDT_SWITCH": {
            const rawPos = Number(state.position ?? 0);
            const upper = (Number.isFinite(rawPos) ? Math.round(rawPos) : 0) === 0;
            return {
                skipPaths: SKIP_SPDT,
                bladePath: upper ? "M31 39 L69 21" : "M31 41 L69 59",
                actuatorBox: { x: 20, y: 12, width: 60, height: 56, mode: "toggle" },
            };
        }
        case "A_DPST_SWITCH": {
            const closed = state.closed === true;
            return {
                skipPaths: SKIP_DPST,
                bladePath: closed ? "M31 20 H89 M31 60 H89" : "M30 18 L88 5 M30 58 L88 45",
                linkagePath: closed ? "M60 20 V60" : "M59 11.5 V51.5",
                actuatorBox: { x: 20, y: 2, width: 80, height: 68, mode: "toggle" },
            };
        }
        case "A_DPDT_SWITCH": {
            const rawPos = Number(state.position ?? 0);
            const upper = (Number.isFinite(rawPos) ? Math.round(rawPos) : 0) === 0;
            return {
                skipPaths: SKIP_DPDT,
                bladePath: upper
                    ? "M31 29 L109 11 M31 79 L109 65"
                    : "M31 31 L109 49 M31 81 L109 91.5",
                linkagePath: upper ? "M70 20 V72" : "M70 40 V86.2",
                actuatorBox: { x: 22, y: 4, width: 96, height: 92, mode: "toggle" },
            };
        }
        case "A_ROTARY_SWITCH_1P4T": {
            const rawPos = Number(state.position ?? 0);
            const pos = Math.max(0, Math.min(3, Number.isFinite(rawPos) ? Math.round(rawPos) : 0));
            const targetY = [20, 40, 70, 100][pos];
            const dx = 102 - 34;
            const dy = targetY - 60;
            const len = Math.hypot(dx, dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const ax1 = 102 - ux * 5.3 - uy * 2.8;
            const ay1 = targetY - uy * 5.3 + ux * 2.8;
            const ax2 = 102 - ux * 5.3 + uy * 2.8;
            const ay2 = targetY - uy * 5.3 - ux * 2.8;
            return {
                skipPaths: SKIP_ROTARY_1P4T,
                bladePath: `M34 60 L102 ${targetY} M${ax1.toFixed(1)} ${ay1.toFixed(1)} L102 ${targetY} L${ax2.toFixed(1)} ${ay2.toFixed(1)}`,
                linkagePath: "M68 36 A36 36 0 0 1 68 84",
                actuatorBox: { x: 24, y: 12, width: 90, height: 96, mode: "toggle" },
            };
        }
        case "A_RELAY": {
            const energized = state.energized === true;
            return {
                skipPaths: SKIP_RELAY,
                bladePath: energized ? "M89 57 V33" : "M88 58 L68 36",
                linkagePath: energized ? "M42 48 H88" : "M42 48 H77",
            };
        }
        case "A_RELAY_SPDT": {
            const energized = state.energized === true;
            return {
                skipPaths: SKIP_RELAY_SPDT,
                bladePath: energized ? "M105 69 V101" : "M105 63 V31",
                linkagePath: energized ? "M44 68 L104 85" : "M44 52 L104 47",
            };
        }
        case "A_ANALOG_SWITCH": {
            const closed = state.closed === true;
            return {
                skipPaths: SKIP_ANALOG_SWITCH,
                bladePath: closed ? "M31 40 H69" : "M30 38 L69 22",
                linkagePath: closed ? "M50 20 V40" : "M50 20 V30",
            };
        }
        case "A_REED_SWITCH":
            return {
                skipPaths: SKIP_REED,
                prefixPath: "M0 20 H20",
                bladePath: state.closed === true ? "M20 20 H38" : "M20 20 L38 14",
            };
        case "A_TILT_SWITCH":
            return {
                skipPaths: SKIP_TILT,
                bladePath: state.closed === true ? "M18 20 H42" : "M18 20 L38 13",
            };
        case "A_FUSE": {
            const blown = state.blown === true;
            return {
                skipPaths: SKIP_FUSE,
                bladePath: blown
                    ? "M14 20 C19 13, 22 15, 24 18 M36 22 C38 25, 41 27, 46 20"
                    : "M14 20 C22 10, 38 30, 46 20",
                brokenState: blown,
            };
        }
        case "A_POTENTIOMETER": {
            const rawPos = props.position !== undefined && props.position !== null && props.position !== ""
                ? Number(props.position)
                : 0.5;
            const pos = Math.max(0, Math.min(1, Number.isFinite(rawPos) ? rawPos : 0.5));
            const wx = Math.round((15 + pos * 30) * 10) / 10;
            return {
                skipPaths: SKIP_POTENTIOMETER,
                bladePath: Math.abs(wx - 30) < 0.2
                    ? "M30 40 V28 M26.5 33 L30 27 L33.5 33"
                    : `M30 40 V36 H${wx} V28 M${(wx - 3.5).toFixed(1)} 33 L${wx} 27 L${(wx + 3.5).toFixed(1)} 33`,
            };
        }
        case "A_SOLENOID": {
            const prevI = Number(state.previousCurrent ?? 0);
            const forceN = Number(state.forceNewton ?? 0);
            const active = (Number.isFinite(prevI) && Math.abs(prevI) > 0.02) ||
                (Number.isFinite(forceN) && forceN > 0.01);
            return {
                skipPaths: SKIP_SOLENOID,
                bladePath: active
                    ? "M28 9 H66 M59 5 L66 9 L59 13 M28 12 H58"
                    : "M20 9 H58 M51 5 L58 9 L51 13 M20 12 H50",
            };
        }
        case "A_BUZZER":
            return {
                skipPaths: SKIP_EMPTY,
                bladePath: "",
                linkagePath: state.active === true ? "M20 11 Q30 5 40 11 M15 6 Q30 -1 45 6" : "",
            };
        case "A_DC_FAN": {
            const theta = computeVisualRotorAngle(state.speedRpm, simTimeSeconds);
            return {
                skipPaths: SKIP_DC_FAN,
                bladePath: buildFanBladePath(theta),
            };
        }
        case "A_DC_MOTOR": {
            const rawRpm = Number(state.speedRpm ?? 0);
            const rpm = Number.isFinite(rawRpm) ? rawRpm : 0;
            const spinning = Math.abs(rpm) > 1;
            return {
                skipPaths: SKIP_EMPTY,
                bladePath: "",
                linkagePath: spinning
                    ? buildMotorRotationLinkage(rpm, computeVisualRotorAngle(rpm, simTimeSeconds))
                    : "",
            };
        }
        default:
            return null;
    }
}
