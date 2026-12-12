const E24_BASE = [
    1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2,
    2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3,
    4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];
function preferredSeries(min, max) {
    const values = [];
    for (let exponent = -15; exponent <= 15; exponent += 1) {
        const scale = 10 ** exponent;
        for (const base of E24_BASE) {
            const value = base * scale;
            if (value >= min * (1 - 1e-12) && value <= max * (1 + 1e-12))
                values.push(Number(value.toPrecision(12)));
        }
    }
    return Array.from(new Set(values)).sort((a, b) => a - b);
}
/** Roughly one hundred practical E12 values per passive family. */
export const R_PRESETS = preferredSeries(0.1, 100000000);
export const C_PRESETS = preferredSeries(1e-12, 0.01);
export const ELECTROLYTIC_C_PRESETS = preferredSeries(100e-9, 0.1);
export const L_PRESETS = preferredSeries(100e-9, 100);
const V_PRESETS = [1.2, 1.5, 1.8, 2.5, 3, 3.3, 3.7, 5, 6, 9, 12, 15, 18, 24, 36, 48];
const NPN_MODELS = [
    { id: "GENERIC_NPN", title: "Generic NPN", description: "Навчальна універсальна модель", parameters: { beta: 100, baseEmitterVoltage: 0.65, onResistance: 5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, package: "GENERIC" } },
    { id: "2N3904", title: "2N3904", manufacturer: "onsemi / сумісні", package: "TO-92", description: "Малосигнальний універсальний NPN", parameters: { beta: 150, baseEmitterVoltage: 0.65, onResistance: 8, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, package: "TO-92" } },
    { id: "PN2222A", title: "PN2222A", manufacturer: "onsemi / сумісні", package: "TO-92", description: "Універсальний NPN для підсилення і ключів", parameters: { beta: 100, baseEmitterVoltage: 0.67, onResistance: 2, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.5, package: "TO-92" } },
    { id: "BC547B", title: "BC547B", package: "TO-92", description: "Популярний малосигнальний NPN", parameters: { beta: 250, baseEmitterVoltage: 0.65, onResistance: 8, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, package: "TO-92" } },
    { id: "BC548B", title: "BC548B", package: "TO-92", description: "Малосигнальний NPN загального призначення", parameters: { beta: 250, baseEmitterVoltage: 0.65, onResistance: 8, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, package: "TO-92" } },
    { id: "BC549C", title: "BC549C", package: "TO-92", description: "Малошумний NPN з високим підсиленням", parameters: { beta: 500, baseEmitterVoltage: 0.65, onResistance: 10, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, package: "TO-92" } },
    { id: "2N4401", title: "2N4401", package: "TO-92", description: "NPN для малопотужних ключів", parameters: { beta: 150, baseEmitterVoltage: 0.67, onResistance: 1.5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.6, package: "TO-92" } },
    { id: "S8050", title: "S8050", package: "TO-92", description: "Поширений NPN середньої потужності", parameters: { beta: 180, baseEmitterVoltage: 0.68, onResistance: 1.2, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.7, package: "TO-92" } },
    { id: "TIP120", title: "TIP120 (Darlington)", manufacturer: "onsemi / сумісні", package: "TO-220", description: "Силовий NPN Дарлінгтона", parameters: { beta: 1000, baseEmitterVoltage: 1.2, onResistance: 0.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 5, package: "TO-220" } },
];
const PNP_MODELS = [
    { id: "GENERIC_PNP", title: "Generic PNP", description: "Навчальна універсальна модель", parameters: { beta: 100, baseEmitterVoltage: 0.65, onResistance: 5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, package: "GENERIC" } },
    { id: "2N3906", title: "2N3906", package: "TO-92", description: "Комплементарний малосигнальний PNP", parameters: { beta: 150, baseEmitterVoltage: 0.65, onResistance: 8, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, package: "TO-92" } },
    { id: "PN2907A", title: "PN2907A", package: "TO-92", description: "Універсальний PNP для ключів", parameters: { beta: 100, baseEmitterVoltage: 0.67, onResistance: 2, offResistance: 1e9, maxVoltage: 60, maxCurrent: 0.6, package: "TO-92" } },
    { id: "BC557B", title: "BC557B", package: "TO-92", description: "Популярний малосигнальний PNP", parameters: { beta: 250, baseEmitterVoltage: 0.65, onResistance: 8, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, package: "TO-92" } },
    { id: "BC558B", title: "BC558B", package: "TO-92", description: "Малосигнальний PNP загального призначення", parameters: { beta: 250, baseEmitterVoltage: 0.65, onResistance: 8, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, package: "TO-92" } },
    { id: "BC559C", title: "BC559C", package: "TO-92", description: "Малошумний PNP з високим підсиленням", parameters: { beta: 500, baseEmitterVoltage: 0.65, onResistance: 10, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, package: "TO-92" } },
    { id: "2N4403", title: "2N4403", package: "TO-92", description: "PNP для малопотужних ключів", parameters: { beta: 150, baseEmitterVoltage: 0.67, onResistance: 1.5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.6, package: "TO-92" } },
    { id: "S8550", title: "S8550", package: "TO-92", description: "Поширений PNP середньої потужності", parameters: { beta: 180, baseEmitterVoltage: 0.68, onResistance: 1.2, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.7, package: "TO-92" } },
    { id: "TIP125", title: "TIP125 (Darlington)", package: "TO-220", description: "Силовий PNP Дарлінгтона", parameters: { beta: 1000, baseEmitterVoltage: 1.2, onResistance: 0.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 5, package: "TO-220" } },
];
const NMOS_MODELS = [
    { id: "GENERIC_NMOS", title: "Generic N-MOSFET", description: "Навчальна порогова модель", parameters: { thresholdVoltage: 2, onResistance: 0.1, offResistance: 1e9, maxVoltage: 30, maxCurrent: 1, package: "GENERIC" } },
    { id: "2N7000", title: "2N7000", manufacturer: "Vishay / сумісні", package: "TO-92", description: "Малосигнальний N-MOSFET", parameters: { thresholdVoltage: 2.1, onResistance: 2.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 0.2, package: "TO-92" } },
    { id: "BS170", title: "BS170", manufacturer: "Vishay / сумісні", package: "TO-92", description: "Малосигнальний N-MOSFET", parameters: { thresholdVoltage: 2.1, onResistance: 5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 0.5, package: "TO-92" } },
    { id: "BSS138", title: "BSS138", package: "SOT-23", description: "Логічний малосигнальний MOSFET", parameters: { thresholdVoltage: 1.3, onResistance: 3.5, offResistance: 1e9, maxVoltage: 50, maxCurrent: 0.22, package: "SOT-23" } },
    { id: "AO3400A", title: "AO3400A", package: "SOT-23", description: "Низьковольтний logic-level MOSFET", parameters: { thresholdVoltage: 1.4, onResistance: 0.05, offResistance: 1e9, maxVoltage: 30, maxCurrent: 5.7, package: "SOT-23" } },
    { id: "IRLZ44N", title: "IRLZ44N", manufacturer: "Infineon", package: "TO-220", description: "Силовий logic-level N-MOSFET", parameters: { thresholdVoltage: 1.5, onResistance: 0.022, offResistance: 1e9, maxVoltage: 55, maxCurrent: 47, package: "TO-220" } },
    { id: "IRFZ44N", title: "IRFZ44N", manufacturer: "Infineon", package: "TO-220", description: "Силовий N-MOSFET", parameters: { thresholdVoltage: 3, onResistance: 0.0175, offResistance: 1e9, maxVoltage: 55, maxCurrent: 49, package: "TO-220" } },
    { id: "IRF540N", title: "IRF540N", manufacturer: "Infineon", package: "TO-220", description: "100-вольтовий силовий N-MOSFET", parameters: { thresholdVoltage: 3, onResistance: 0.044, offResistance: 1e9, maxVoltage: 100, maxCurrent: 33, package: "TO-220" } },
    { id: "FQP30N06L", title: "FQP30N06L", package: "TO-220", description: "Logic-level силовий MOSFET", parameters: { thresholdVoltage: 2, onResistance: 0.035, offResistance: 1e9, maxVoltage: 60, maxCurrent: 32, package: "TO-220" } },
];
const PMOS_MODELS = [
    { id: "GENERIC_PMOS", title: "Generic P-MOSFET", description: "Навчальна порогова модель", parameters: { thresholdVoltage: -2, onResistance: 0.1, offResistance: 1e9, maxVoltage: -30, maxCurrent: -1, package: "GENERIC" } },
    { id: "BS250", title: "BS250", package: "TO-92", description: "Малосигнальний P-MOSFET", parameters: { thresholdVoltage: -2.1, onResistance: 14, offResistance: 1e9, maxVoltage: -45, maxCurrent: -0.18, package: "TO-92" } },
    { id: "BSS84", title: "BSS84", package: "SOT-23", description: "Малосигнальний P-MOSFET", parameters: { thresholdVoltage: -1.7, onResistance: 10, offResistance: 1e9, maxVoltage: -50, maxCurrent: -0.13, package: "SOT-23" } },
    { id: "AO3401A", title: "AO3401A", package: "SOT-23", description: "Низьковольтний P-MOSFET", parameters: { thresholdVoltage: -1.2, onResistance: 0.06, offResistance: 1e9, maxVoltage: -30, maxCurrent: -4, package: "SOT-23" } },
    { id: "SI2301", title: "SI2301", package: "SOT-23", description: "Компактний P-MOSFET", parameters: { thresholdVoltage: -1, onResistance: 0.1, offResistance: 1e9, maxVoltage: -20, maxCurrent: -2.8, package: "SOT-23" } },
    { id: "FQP27P06", title: "FQP27P06", package: "TO-220", description: "Силовий P-MOSFET 60 В", parameters: { thresholdVoltage: -2.5, onResistance: 0.07, offResistance: 1e9, maxVoltage: -60, maxCurrent: -27, package: "TO-220" } },
    { id: "IRF9540N", title: "IRF9540N", package: "TO-220", description: "Силовий P-MOSFET 100 В", parameters: { thresholdVoltage: -3, onResistance: 0.2, offResistance: 1e9, maxVoltage: -100, maxCurrent: -23, package: "TO-220" } },
    { id: "IRF4905", title: "IRF4905", package: "TO-220", description: "Низькоомний силовий P-MOSFET", parameters: { thresholdVoltage: -3, onResistance: 0.02, offResistance: 1e9, maxVoltage: -55, maxCurrent: -74, package: "TO-220" } },
];
const NJFET_MODELS = [
    { id: "GENERIC_NJFET", title: "Generic N-JFET", parameters: { cutoffVoltage: -3, onResistance: 100, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.01, package: "GENERIC" } },
    { id: "2N5457", title: "2N5457", manufacturer: "onsemi / сумісні", package: "TO-92", description: "N-JFET для аналогового перемикання", parameters: { cutoffVoltage: -3, onResistance: 200, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.005, package: "TO-92" } },
    { id: "J201", title: "J201", package: "TO-92", description: "Малострумовий N-JFET для аудіо", parameters: { cutoffVoltage: -1.5, onResistance: 500, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.001, package: "TO-92" } },
    { id: "J113", title: "J113", package: "TO-92", description: "N-JFET для аналогових ключів", parameters: { cutoffVoltage: -1.5, onResistance: 30, offResistance: 1e9, maxVoltage: 35, maxCurrent: 0.05, package: "TO-92" } },
    { id: "MPF102", title: "MPF102", package: "TO-92", description: "Універсальний RF/audio N-JFET", parameters: { cutoffVoltage: -4, onResistance: 200, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.02, package: "TO-92" } },
    { id: "BF245A", title: "BF245A", package: "TO-92", description: "Малошумний N-JFET", parameters: { cutoffVoltage: -2, onResistance: 250, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.006, package: "TO-92" } },
    { id: "2N5485", title: "2N5485", package: "TO-92", description: "RF N-JFET", parameters: { cutoffVoltage: -3, onResistance: 100, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.01, package: "TO-92" } },
];
const PJFET_MODELS = [
    { id: "GENERIC_PJFET", title: "Generic P-JFET", parameters: { cutoffVoltage: 3, onResistance: 100, offResistance: 1e9, maxVoltage: -25, maxCurrent: -0.01, package: "GENERIC" } },
    { id: "J177", title: "J177", package: "TO-92", description: "Універсальний P-JFET", parameters: { cutoffVoltage: 3, onResistance: 100, offResistance: 1e9, maxVoltage: -30, maxCurrent: -0.02, package: "TO-92" } },
    { id: "J176", title: "J176", package: "TO-92", description: "P-JFET середнього струму", parameters: { cutoffVoltage: 4, onResistance: 60, offResistance: 1e9, maxVoltage: -30, maxCurrent: -0.04, package: "TO-92" } },
    { id: "J175", title: "J175", package: "TO-92", description: "P-JFET для аналогових ключів", parameters: { cutoffVoltage: 5, onResistance: 30, offResistance: 1e9, maxVoltage: -30, maxCurrent: -0.05, package: "TO-92" } },
    { id: "MMBFJ177", title: "MMBFJ177", manufacturer: "onsemi", package: "SOT-23", description: "SMD P-JFET", parameters: { cutoffVoltage: 3, onResistance: 100, offResistance: 1e9, maxVoltage: -30, maxCurrent: -0.02, package: "SOT-23" } },
];
const VREG_MODELS = [
    { id: "LM7805", title: "LM7805 / 5 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 5 В", parameters: { outputVoltage: 5, dropoutVoltage: 2, outputResistance: 0.08, currentLimit: 1, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7806", title: "LM7806 / 6 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 6 В", parameters: { outputVoltage: 6, dropoutVoltage: 2, outputResistance: 0.08, currentLimit: 1, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7808", title: "LM7808 / 8 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 8 В", parameters: { outputVoltage: 8, dropoutVoltage: 2, outputResistance: 0.08, currentLimit: 1, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7809", title: "LM7809 / 9 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 9 В", parameters: { outputVoltage: 9, dropoutVoltage: 2, outputResistance: 0.08, currentLimit: 1, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7812", title: "LM7812 / 12 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 12 В", parameters: { outputVoltage: 12, dropoutVoltage: 2, outputResistance: 0.08, currentLimit: 1, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7815", title: "LM7815 / 15 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 15 В", parameters: { outputVoltage: 15, dropoutVoltage: 2, outputResistance: 0.1, currentLimit: 1, quiescentCurrent: 0.006, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7818", title: "LM7818 / 18 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 18 В", parameters: { outputVoltage: 18, dropoutVoltage: 2.2, outputResistance: 0.1, currentLimit: 1, quiescentCurrent: 0.006, maxInputVoltage: 35, package: "TO-220" } },
    { id: "LM7824", title: "LM7824 / 24 V", package: "TO-220", description: "Позитивний лінійний стабілізатор 24 В", parameters: { outputVoltage: 24, dropoutVoltage: 2.5, outputResistance: 0.12, currentLimit: 1, quiescentCurrent: 0.006, maxInputVoltage: 40, package: "TO-220" } },
    { id: "AMS1117-3.3", title: "AMS1117-3.3 / 3.3 V", package: "SOT-223", description: "Низькопадний стабілізатор 3.3 В", parameters: { outputVoltage: 3.3, dropoutVoltage: 1.1, outputResistance: 0.12, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "SOT-223" } },
    { id: "AMS1117-5.0", title: "AMS1117-5.0 / 5 V", package: "SOT-223", description: "Низькопадний стабілізатор 5 В", parameters: { outputVoltage: 5, dropoutVoltage: 1.1, outputResistance: 0.12, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "SOT-223" } },
];
export const ANALOG_COMPONENTS = [
    {
        kind: "A_GND", category: "Основні", title: "Земля (GND)", description: "Опорний вузол 0 В", referencePrefix: "GND",
        width: 40, height: 40, pins: [{ id: "1", label: "GND", x: 20, y: 0, domain: "power" }],
        paths: ["M20 0 V14", "M8 14 H32", "M13 20 H27", "M17 26 H23"], defaultParameters: {},
    },
    {
        kind: "A_VDC", category: "Джерела", title: "Джерело постійної напруги", description: "Ідеальне джерело DC", referencePrefix: "V",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: ["M30 0 V14", "M30 46 V60", "M30 14 A16 16 0 1 0 30 46 A16 16 0 1 0 30 14", "M26 23 H34", "M30 19 V27", "M26 38 H34"],
        defaultParameters: { voltage: 5 }, primaryParameter: "voltage",
        controls: [
            { key: "voltage", label: "Напруга", unit: "В", min: -1000, max: 1000, step: 0.1, presets: V_PRESETS },
        ],
    },
    {
        kind: "A_VAC", category: "Джерела", title: "Джерело змінної напруги", description: "Синусоїдальна напруга", referencePrefix: "V",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: ["M30 0 V14", "M30 46 V60", "M30 14 A16 16 0 1 0 30 46 A16 16 0 1 0 30 14", "M20 30 Q25 20 30 30 T40 30", "M20 9 H26", "M23 6 V12"],
        defaultParameters: { amplitude: 5, frequency: 50, offset: 0, phaseDeg: 0 }, primaryParameter: "amplitude",
        controls: [
            { key: "amplitude", label: "Амплітуда", unit: "В", min: 0, max: 1000, step: 0.1, presets: [1, 3.3, 5, 12, 24, 110, 220] },
            { key: "frequency", label: "Частота", unit: "Гц", min: 0.01, max: 1000000, step: 1, presets: [1, 10, 50, 60, 100, 1000, 10000] },
            { key: "offset", label: "Зміщення", unit: "В", min: -1000, max: 1000, step: 0.1 },
            { key: "phaseDeg", label: "Фаза", unit: "°", min: -360, max: 360, step: 1 },
        ],
    },
    {
        kind: "A_IDC", category: "Джерела", title: "Джерело постійного струму", description: "Ідеальне джерело DC-струму", referencePrefix: "I",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: ["M30 0 V14", "M30 46 V60", "M30 14 A16 16 0 1 0 30 46 A16 16 0 1 0 30 14", "M30 40 V20", "M25 26 L30 20 L35 26"],
        defaultParameters: { current: 0.01 }, primaryParameter: "current",
        controls: [{ key: "current", label: "Струм", unit: "А", min: -100, max: 100, step: 0.001, presets: [0.001, 0.005, 0.01, 0.02, 0.1, 1] }],
    },
    {
        kind: "A_BATTERY", category: "Джерела", title: "Батарея", description: "Ідеалізоване DC-джерело", referencePrefix: "BT",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: ["M30 0 V20", "M30 42 V60", "M14 20 H46", "M22 27 H38", "M14 35 H46", "M22 42 H38", "M15 11 H21", "M18 8 V14", "M15 50 H21"],
        defaultParameters: { voltage: 9 }, primaryParameter: "voltage",
        controls: [
            { key: "voltage", label: "Напруга", unit: "В", min: 0, max: 1000, step: 0.1, presets: V_PRESETS },
        ],
    },
    {
        kind: "A_SOLAR_CELL", category: "Джерела", title: "Сонячний елемент", description: "Фотострум залежить від освітленості", referencePrefix: "PV",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: ["M30 0 V26", "M30 34 V60", "M30 14 A16 16 0 1 0 30 46 A16 16 0 1 0 30 14", "M20 26 H40", "M24 34 H36", "M36 9 H42", "M39 6 V12", "M4 12 L13 21", "M9 21 H13 V17", "M10 6 L19 15", "M15 15 H19 V11"],
        defaultParameters: { illumination: 1, shortCircuitCurrent: 0.1, openCircuitVoltage: 0.6, shuntResistance: 1000 }, primaryParameter: "illumination",
        controls: [
            { key: "illumination", label: "Освітленість", unit: "%", min: 0, max: 1, step: 0.01, presets: [0, 0.1, 0.25, 0.5, 0.75, 1] },
            { key: "shortCircuitCurrent", label: "Струм КЗ при повному світлі", unit: "А", min: 0, max: 1000, step: 0.001, presets: [0.001, 0.01, 0.05, 0.1, 0.5, 1, 5] },
            { key: "openCircuitVoltage", label: "Напруга холостого ходу", unit: "В", min: 0.01, max: 1000, step: 0.01, presets: [0.5, 0.55, 0.6, 3, 5, 6, 12, 18] },
            { key: "shuntResistance", label: "Опір витоку в темряві", unit: "Ω", min: 0.1, max: 1e12, step: 1, presets: R_PRESETS },
        ],
    },
    {
        kind: "A_RESISTOR", category: "Основні", title: "Резистор", description: "Лінійний опір", referencePrefix: "R",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H12 L15 13 L21 27 L27 13 L33 27 L39 13 L45 27 L48 20 H60"],
        defaultParameters: { resistance: 1000, powerRating: 0.25 }, primaryParameter: "resistance",
        controls: [
            { key: "resistance", label: "Опір", unit: "Ω", min: 0.001, max: 1e12, step: 1, presets: R_PRESETS },
            { key: "powerRating", label: "Допустима потужність", unit: "Вт", min: 0.01, max: 1000, step: 0.05, presets: [0.125, 0.25, 0.5, 1, 2, 5, 10] },
        ],
    },
    {
        kind: "A_POTENTIOMETER", category: "Основні", title: "Потенціометр", description: "Три виводи та рухомий повзунок", referencePrefix: "RV",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }, { id: "W", label: "W", x: 30, y: 40 }],
        paths: ["M0 20 H12 L15 13 L21 27 L27 13 L33 27 L39 13 L45 27 L48 20 H60", "M30 40 V28", "M26 33 L30 27 L34 33"],
        defaultParameters: { resistance: 10000, position: 0.5 }, primaryParameter: "resistance",
        controls: [
            { key: "resistance", label: "Повний опір", unit: "Ω", min: 1, max: 1e9, step: 1, presets: [1000, 5000, 10000, 50000, 100000, 1000000] },
            { key: "position", label: "Положення", unit: "%", min: 0, max: 1, step: 0.01, presets: [0, 0.25, 0.5, 0.75, 1] },
        ],
    },
    {
        kind: "A_NTC", category: "Основні", title: "Термістор NTC", description: "Опір зменшується зі зростанням температури", referencePrefix: "RT",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H12 L15 13 L21 27 L27 13 L33 27 L39 13 L45 27 L48 20 H60", "M15 33 H22 L44 7", "M12 10 H18"],
        defaultParameters: { resistance: 10000, temperatureC: 25, referenceTemperatureC: 25, betaCoefficient: 3950 }, primaryParameter: "resistance",
        controls: [
            { key: "resistance", label: "Опір при 25 °C", unit: "Ω", min: 0.1, max: 1e9, step: 1, presets: R_PRESETS },
            { key: "temperatureC", label: "Температура", unit: "°C", min: -100, max: 300, step: 1, presets: [-20, 0, 20, 25, 40, 60, 80, 100] },
            { key: "betaCoefficient", label: "B-коефіцієнт", unit: "K", min: 100, max: 10000, step: 10, presets: [3000, 3435, 3950, 4200] },
        ],
    },
    {
        kind: "A_PTC", category: "Основні", title: "Термістор PTC", description: "Опір зростає зі збільшенням температури", referencePrefix: "RT",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H12 L15 13 L21 27 L27 13 L33 27 L39 13 L45 27 L48 20 H60", "M15 33 H22 L44 7", "M12 10 H18", "M15 7 V13"],
        defaultParameters: { resistance: 1000, temperatureC: 25, referenceTemperatureC: 25, temperatureCoefficient: 0.007 }, primaryParameter: "resistance",
        controls: [
            { key: "resistance", label: "Опір при 25 °C", unit: "Ω", min: 0.1, max: 1e9, step: 1, presets: R_PRESETS },
            { key: "temperatureC", label: "Температура", unit: "°C", min: -100, max: 300, step: 1, presets: [-20, 0, 20, 25, 40, 60, 80, 100] },
            { key: "temperatureCoefficient", label: "Темп. коефіцієнт", unit: "1/°C", min: 0, max: 1, step: 0.001, presets: [0.00385, 0.005, 0.007, 0.01] },
        ],
    },
    {
        kind: "A_LDR", category: "Основні", title: "Фоторезистор (LDR)", description: "Опір залежить від освітленості", referencePrefix: "RL",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H16 L19 14 L24 26 L30 14 L36 26 L41 14 L44 20 H60", "M15 20 A15 15 0 1 0 45 20 A15 15 0 1 0 15 20", "M5 5 L14 14", "M10 14 H14 V10", "M12 2 L21 11", "M17 11 H21 V7"],
        defaultParameters: { illumination: 0.5, darkResistance: 1000000, lightResistance: 500 }, primaryParameter: "illumination",
        controls: [
            { key: "illumination", label: "Освітленість", unit: "%", min: 0, max: 1, step: 0.01, presets: [0, 0.1, 0.25, 0.5, 0.75, 1] },
            { key: "darkResistance", label: "Опір у темряві", unit: "Ω", min: 1, max: 1e12, step: 1, presets: R_PRESETS },
            { key: "lightResistance", label: "Опір при світлі", unit: "Ω", min: 0.1, max: 1e9, step: 1, presets: R_PRESETS },
        ],
    },
    {
        kind: "A_VARISTOR", category: "Основні", title: "Варистор", description: "Нелінійний захисний резистор", referencePrefix: "RV",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H12 L15 13 L21 27 L27 13 L33 27 L39 13 L45 27 L48 20 H60", "M16 33 L42 7 H48"],
        defaultParameters: { clampVoltage: 18, onResistance: 10, offResistance: 1e9 }, primaryParameter: "clampVoltage",
        controls: [
            { key: "clampVoltage", label: "Напруга спрацювання", unit: "В", min: 0.1, max: 10000, step: 0.1, presets: [5.6, 7.5, 12, 14, 18, 22, 30, 47, 68, 100, 150, 275, 470] },
            { key: "onResistance", label: "Опір після спрацювання", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: [0.1, 1, 5, 10, 50, 100] },
        ],
    },
    {
        kind: "A_FUSE", category: "Основні", title: "Запобіжник", description: "Плавкий запобіжник із фіксацією аварії", referencePrefix: "F",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H14", "M46 20 H60", "M14 12 H46 V28 H14 Z", "M14 20 C22 10, 38 30, 46 20"],
        defaultParameters: { ratedCurrent: 1, seriesResistance: 0.05, openResistance: 1e12 }, defaultState: { blown: false }, primaryParameter: "ratedCurrent",
        controls: [
            { key: "ratedCurrent", label: "Номінальний струм", unit: "А", min: 0.001, max: 1000, step: 0.01, presets: [0.05, 0.1, 0.125, 0.2, 0.25, 0.315, 0.5, 0.63, 1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10, 15, 20] },
            { key: "seriesResistance", label: "Внутрішній опір", unit: "Ω", min: 0.0001, max: 1000, step: 0.001, presets: [0.001, 0.01, 0.05, 0.1, 0.5] },
        ],
    },
    {
        kind: "A_CAPACITOR", category: "Основні", title: "Конденсатор", description: "Неполярний конденсатор", referencePrefix: "C",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H26", "M34 20 H60", "M26 9 V31", "M34 9 V31"],
        defaultParameters: { capacitance: 1e-6, initialVoltage: 0 }, primaryParameter: "capacitance",
        controls: [
            { key: "capacitance", label: "Ємність", unit: "Ф", min: 1e-15, max: 100, step: 1e-9, presets: C_PRESETS },
            { key: "initialVoltage", label: "Початкова напруга", unit: "В", min: -1000, max: 1000, step: 0.1 },
        ],
    },
    {
        kind: "A_ELECTROLYTIC_CAPACITOR", category: "Основні", title: "Електролітичний конденсатор", description: "Полярний конденсатор", referencePrefix: "C",
        width: 60, height: 40, pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 60, y: 20 }],
        paths: ["M0 20 H26", "M34 20 H60", "M26 9 V31", "M38 9 Q30 20 38 31", "M15 11 H21", "M18 8 V14"],
        defaultParameters: { capacitance: 100e-6, maxVoltage: 16, initialVoltage: 0 }, primaryParameter: "capacitance",
        controls: [
            { key: "capacitance", label: "Ємність", unit: "Ф", min: 1e-9, max: 100, step: 1e-6, presets: ELECTROLYTIC_C_PRESETS },
            { key: "maxVoltage", label: "Макс. напруга", unit: "В", min: 1, max: 1000, step: 1, presets: [6.3, 10, 16, 25, 35, 50, 63] },
            { key: "initialVoltage", label: "Початкова напруга", unit: "В", min: -1000, max: 1000, step: 0.1 },
        ],
    },
    {
        kind: "A_VARIABLE_CAPACITOR", category: "Основні", title: "Змінний конденсатор", description: "Регульована неполярна ємність", referencePrefix: "CV",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H26", "M34 20 H60", "M26 9 V31", "M34 9 V31", "M16 33 L44 7", "M38 7 H44 V13"],
        defaultParameters: { capacitance: 100e-12, initialVoltage: 0 }, primaryParameter: "capacitance",
        controls: [
            { key: "capacitance", label: "Ємність", unit: "Ф", min: 1e-15, max: 100, step: 1e-12, presets: C_PRESETS },
            { key: "initialVoltage", label: "Початкова напруга", unit: "В", min: -1000, max: 1000, step: 0.1 },
        ],
    },
    {
        kind: "A_INDUCTOR", category: "Основні", title: "Котушка індуктивності", description: "Індуктивний елемент", referencePrefix: "L",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H10 A5 5 0 0 1 20 20 A5 5 0 0 1 30 20 A5 5 0 0 1 40 20 A5 5 0 0 1 50 20 H60"],
        defaultParameters: { inductance: 1e-3, initialCurrent: 0 }, primaryParameter: "inductance",
        controls: [
            { key: "inductance", label: "Індуктивність", unit: "Гн", min: 1e-9, max: 1e6, step: 1e-6, presets: L_PRESETS },
            { key: "initialCurrent", label: "Початковий струм", unit: "А", min: -1000, max: 1000, step: 0.001 },
        ],
    },
    {
        kind: "A_VARIABLE_INDUCTOR", category: "Основні", title: "Змінна котушка", description: "Регульована індуктивність", referencePrefix: "LV",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H10 A5 5 0 0 1 20 20 A5 5 0 0 1 30 20 A5 5 0 0 1 40 20 A5 5 0 0 1 50 20 H60", "M16 32 L44 6", "M38 6 H44 V12"],
        defaultParameters: { inductance: 1e-3, initialCurrent: 0 }, primaryParameter: "inductance",
        controls: [
            { key: "inductance", label: "Індуктивність", unit: "Гн", min: 1e-9, max: 1e6, step: 1e-6, presets: L_PRESETS },
            { key: "initialCurrent", label: "Початковий струм", unit: "А", min: -1000, max: 1000, step: 0.001 },
        ],
    },
    {
        kind: "A_TRANSFORMER", category: "Основні", title: "Трансформатор", description: "Спрощений ідеальний трансформатор", referencePrefix: "T",
        width: 80, height: 80, pins: [{ id: "P1", label: "P1", x: 0, y: 20 }, { id: "P2", label: "P2", x: 0, y: 60 }, { id: "S1", label: "S1", x: 80, y: 20 }, { id: "S2", label: "S2", x: 80, y: 60 }],
        paths: ["M0 20 H24", "M0 60 H24", "M24 20 A5 5 0 0 1 24 30 A5 5 0 0 1 24 40 A5 5 0 0 1 24 50 A5 5 0 0 1 24 60", "M37 18 V62", "M43 18 V62", "M56 20 A5 5 0 0 0 56 30 A5 5 0 0 0 56 40 A5 5 0 0 0 56 50 A5 5 0 0 0 56 60", "M56 20 H80", "M56 60 H80"],
        defaultParameters: { turnsRatio: 1 }, primaryParameter: "turnsRatio",
        controls: [{ key: "turnsRatio", label: "Np/Ns", unit: "", min: 0.001, max: 1000, step: 0.1, presets: [0.1, 0.5, 1, 2, 5, 10] }],
    },
    {
        kind: "A_CRYSTAL", category: "Основні", title: "Кварцовий резонатор", description: "Спрощена паралельна RLC-модель кварцу", referencePrefix: "Y",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H20", "M40 20 H60", "M20 9 V31", "M40 9 V31", "M25 7 H35 V33 H25 Z"],
        defaultParameters: { seriesResistance: 30, motionalInductance: 0.01, motionalCapacitance: 20e-12, parallelCapacitance: 5e-12 }, primaryParameter: "motionalCapacitance",
        controls: [
            { key: "seriesResistance", label: "Еквівалентний опір", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: [10, 20, 30, 50, 100, 500] },
            { key: "motionalInductance", label: "Еквівалентна індуктивність", unit: "Гн", min: 1e-9, max: 1e6, step: 1e-6, presets: [0.001, 0.0033, 0.01, 0.033, 0.1] },
            { key: "motionalCapacitance", label: "Рухома ємність", unit: "Ф", min: 1e-15, max: 1, step: 1e-12, presets: [5e-15, 10e-15, 20e-15, 50e-15, 0.1e-12, 1e-12, 20e-12] },
            { key: "parallelCapacitance", label: "Паралельна ємність", unit: "Ф", min: 1e-15, max: 1, step: 1e-12, presets: [1e-12, 2e-12, 5e-12, 10e-12, 20e-12] },
        ],
    },
    {
        kind: "A_DIODE", category: "Діоди", title: "Діод", description: "Кремнієвий випрямний діод", referencePrefix: "D",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M39 20 H60", "M21 10 L39 20 L21 30 Z", "M39 10 V30"],
        defaultParameters: { forwardVoltage: 0.7, onResistance: 1, offResistance: 1e9 }, primaryParameter: "forwardVoltage",
        controls: [
            { key: "forwardVoltage", label: "Пряме падіння", unit: "В", min: 0.05, max: 5, step: 0.01, presets: [0.2, 0.3, 0.6, 0.7, 1] },
            { key: "onResistance", label: "Опір відкритого", unit: "Ω", min: 0.001, max: 1e6, step: 0.1 },
        ],
    },
    {
        kind: "A_LED", category: "Діоди", title: "Світлодіод", description: "Аналоговий LED з падінням напруги", referencePrefix: "LED",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M37 20 H60", "M21 11 L37 20 L21 29 Z", "M37 11 V29", "M26 9 L34 2", "M30 2 H34 V6", "M34 11 L42 4", "M38 4 H42 V8"],
        defaultParameters: { forwardVoltage: 2, onResistance: 10, color: "red" }, primaryParameter: "forwardVoltage",
        controls: [
            { key: "forwardVoltage", label: "Пряме падіння", unit: "В", min: 0.5, max: 5, step: 0.05, presets: [1.8, 2, 2.2, 3, 3.2] },
            { key: "onResistance", label: "Динамічний опір", unit: "Ω", min: 0.01, max: 1e6, step: 0.1 },
        ],
    },
    {
        kind: "A_IR_LED", category: "Оптоелектроніка", title: "ІЧ-світлодіод", description: "Інфрачервоний світлодіод із типовим нижчим прямим падінням", referencePrefix: "LED",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M37 20 H60", "M21 11 L37 20 L21 29 Z", "M37 11 V29", "M25 9 L33 2", "M29 2 H33 V6", "M33 11 L41 4", "M37 4 H41 V8", "M44 6 Q47 3 50 6 T56 6"],
        defaultParameters: { forwardVoltage: 1.25, onResistance: 8, offResistance: 1e9, idealityFactor: 1.9, referenceCurrent: 0.02, maxCurrent: 0.05, reverseVoltage: 5, wavelengthNm: 940 }, primaryParameter: "forwardVoltage",
        controls: [
            { key: "forwardVoltage", label: "Пряме падіння", unit: "В", min: 0.5, max: 3, step: 0.01, presets: [1.1, 1.2, 1.25, 1.35, 1.5] },
            { key: "maxCurrent", label: "Рекомендований струм", unit: "А", min: 0.001, max: 5, step: 0.001, presets: [0.01, 0.02, 0.03, 0.05] },
            { key: "wavelengthNm", label: "Довжина хвилі", unit: "нм", min: 700, max: 2000, step: 1, presets: [850, 880, 940] },
        ],
    },
    {
        kind: "A_LASER_DIODE", category: "Оптоелектроніка", title: "Лазерний діод", description: "Спрощена модель лазерного діода з пороговим струмом", referencePrefix: "LD",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H20", "M36 20 H60", "M20 11 L36 20 L20 29 Z", "M36 11 V29", "M25 9 L33 2", "M29 2 H33 V6", "M33 11 L41 4", "M37 4 H41 V8", "M43 9 H55", "M51 6 L55 9 L51 12"],
        defaultParameters: { forwardVoltage: 1.9, onResistance: 4, offResistance: 1e9, idealityFactor: 1.8, referenceCurrent: 0.03, thresholdCurrent: 0.025, maxCurrent: 0.08, reverseVoltage: 2, wavelengthNm: 650 }, primaryParameter: "thresholdCurrent",
        controls: [
            { key: "forwardVoltage", label: "Пряме падіння", unit: "В", min: 0.5, max: 5, step: 0.01, presets: [1.7, 1.9, 2.1, 2.5] },
            { key: "thresholdCurrent", label: "Пороговий струм", unit: "А", min: 0.001, max: 5, step: 0.001, presets: [0.015, 0.02, 0.025, 0.03, 0.05] },
            { key: "maxCurrent", label: "Максимальний струм", unit: "А", min: 0.001, max: 10, step: 0.001, presets: [0.04, 0.06, 0.08, 0.1] },
            { key: "wavelengthNm", label: "Довжина хвилі", unit: "нм", min: 350, max: 2000, step: 1, presets: [405, 450, 520, 650, 780] },
        ],
    },
    {
        kind: "A_ZENER_DIODE", category: "Діоди", title: "Стабілітрон", description: "Діод зі зворотним пробоєм", referencePrefix: "DZ",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M39 20 H60", "M21 10 L39 20 L21 30 Z", "M34 33 L39 30 V10 L44 7"],
        defaultParameters: { zenerVoltage: 5.1, forwardVoltage: 0.7, onResistance: 5 }, primaryParameter: "zenerVoltage",
        controls: [
            { key: "zenerVoltage", label: "Напруга стабілізації", unit: "В", min: 0.5, max: 1000, step: 0.1, presets: [2.7, 3.3, 4.7, 5.1, 6.2, 9.1, 12, 15, 24] },
            { key: "forwardVoltage", label: "Пряме падіння", unit: "В", min: 0.05, max: 5, step: 0.01 },
        ],
    },
    {
        kind: "A_BRIDGE_RECTIFIER", category: "Діоди", title: "Діодний міст", description: "Чотири діоди у мостовій схемі", referencePrefix: "BR",
        width: 80, height: 80, pins: [{ id: "AC1", label: "~", x: 0, y: 40 }, { id: "-", label: "−", x: 40, y: 80 }, { id: "AC2", label: "~", x: 80, y: 40 }, { id: "+", label: "+", x: 40, y: 0 }],
        paths: ["M0 40 H16", "M64 40 H80", "M40 0 V16", "M40 64 V80", "M16 40 L40 16 L64 40 L40 64 Z", "M33 46 L40 32 L47 46 Z", "M33 32 H47"],
        defaultParameters: { forwardVoltage: 0.7, onResistance: 1 }, primaryParameter: "forwardVoltage",
        controls: [{ key: "forwardVoltage", label: "Падіння одного діода", unit: "В", min: 0.05, max: 5, step: 0.01, presets: [0.2, 0.3, 0.6, 0.7, 1] }],
    },
    {
        kind: "A_SCHOTTKY_DIODE", category: "Діоди", title: "Діод Шотткі", description: "Діод із малим прямим падінням", referencePrefix: "D",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M39 20 H60", "M21 10 L39 20 L21 30 Z", "M35 26 V30 H39 V10 H43 V14"],
        defaultParameters: { forwardVoltage: 0.3, onResistance: 0.5, offResistance: 1e9 }, primaryParameter: "forwardVoltage",
        controls: [
            { key: "forwardVoltage", label: "Пряме падіння", unit: "В", min: 0.05, max: 2, step: 0.01, presets: [0.15, 0.2, 0.3, 0.4, 0.5] },
            { key: "onResistance", label: "Опір у відкритому стані", unit: "Ω", min: 0.001, max: 1e6, step: 0.01 },
        ],
    },
    {
        kind: "A_TVS_DIODE", category: "Діоди", title: "TVS-діод двонапрямний", description: "Двонапрямний захист від імпульсних перенапруг", referencePrefix: "TVS",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H14", "M46 20 H60", "M14 11 L30 20 L14 29 Z", "M46 11 L30 20 L46 29 Z", "M26 32 L30 29 V11 L34 8"],
        defaultParameters: { breakdownVoltage: 15, onResistance: 0.8, offResistance: 1e10, maxPulsePower: 600 }, primaryParameter: "breakdownVoltage",
        controls: [
            { key: "breakdownVoltage", label: "Напруга пробою", unit: "В", min: 1, max: 10000, step: 0.1, presets: [5, 6.8, 12, 15, 18, 24, 33, 48, 58, 100, 400] },
            { key: "onResistance", label: "Динамічний опір", unit: "Ω", min: 0.001, max: 1e6, step: 0.01, presets: [0.05, 0.1, 0.5, 0.8, 1, 5] },
            { key: "maxPulsePower", label: "Імпульсна потужність", unit: "Вт", min: 0.1, max: 100000, step: 1, presets: [200, 400, 600, 1500, 3000, 5000] },
        ],
    },
    {
        kind: "A_VARACTOR", category: "Діоди", title: "Варикап", description: "Ємність переходу залежить від зворотної напруги", referencePrefix: "VD",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H18", "M39 20 H60", "M18 10 L34 20 L18 30 Z", "M34 10 V30", "M39 10 V30"],
        defaultParameters: { zeroBiasCapacitance: 100e-12, junctionVoltage: 1, gradingCoefficient: 0.5, leakageResistance: 1e10, initialVoltage: 0 }, primaryParameter: "zeroBiasCapacitance",
        controls: [
            { key: "zeroBiasCapacitance", label: "Ємність при 0 В", unit: "Ф", min: 1e-15, max: 1, step: 1e-12, presets: C_PRESETS },
            { key: "junctionVoltage", label: "Напруга переходу", unit: "В", min: 0.01, max: 100, step: 0.1, presets: [0.3, 0.5, 0.7, 1, 2, 5] },
            { key: "gradingCoefficient", label: "Коефіцієнт переходу", unit: "", min: 0.1, max: 1, step: 0.05, presets: [0.33, 0.5, 0.67] },
        ],
    },
    {
        kind: "A_PHOTODIODE", category: "Оптоелектроніка", title: "Фотодіод", description: "Світло створює фотострум", referencePrefix: "PD",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M39 20 H60", "M21 11 L39 20 L21 29 Z", "M39 11 V29", "M13 2 L21 10", "M17 10 H21 V6", "M22 2 L30 10", "M26 10 H30 V6"],
        defaultParameters: { illumination: 0.5, darkCurrent: 1e-9, photoCurrentAtFullLight: 0.001, reverseResistance: 1e9 }, primaryParameter: "illumination",
        controls: [
            { key: "illumination", label: "Освітленість", unit: "%", min: 0, max: 1, step: 0.01, presets: [0, 0.25, 0.5, 0.75, 1] },
            { key: "photoCurrentAtFullLight", label: "Фотострум при 100%", unit: "А", min: 0, max: 10, step: 0.00001, presets: [0.00001, 0.0001, 0.001, 0.01] },
        ],
    },
    {
        kind: "A_SCR", category: "Силова електроніка", title: "Тиристор (SCR)", description: "Керований однонапрямний силовий ключ", referencePrefix: "VS",
        width: 60, height: 40, pins: [{ id: "A", label: "A", x: 0, y: 20 }, { id: "K", label: "K", x: 60, y: 20 }, { id: "G", label: "G", x: 50, y: 40 }],
        paths: ["M0 20 H21", "M39 20 H60", "M21 10 L39 20 L21 30 Z", "M39 10 V30", "M39 24 L50 32 V40"],
        defaultParameters: { gateTriggerVoltage: 0.8, holdingCurrent: 0.005, onResistance: 0.2, offResistance: 1e9 }, defaultState: { latched: false }, primaryParameter: "gateTriggerVoltage",
        controls: [
            { key: "gateTriggerVoltage", label: "Поріг затвора", unit: "В", min: 0.05, max: 10, step: 0.05, presets: [0.6, 0.8, 1, 1.5] },
            { key: "holdingCurrent", label: "Струм утримання", unit: "А", min: 0, max: 100, step: 0.001, presets: [0.001, 0.005, 0.01, 0.05] },
            { key: "onResistance", label: "Опір у відкритому стані", unit: "Ω", min: 0.001, max: 1e6, step: 0.01 },
        ],
    },
    {
        kind: "A_TRIAC", category: "Силова електроніка", title: "Симістор (TRIAC)", description: "Двонапрямний керований AC-ключ", referencePrefix: "VS",
        width: 60, height: 60, pins: [{ id: "MT2", label: "MT2", x: 30, y: 0 }, { id: "MT1", label: "MT1", x: 30, y: 60 }, { id: "G", label: "G", x: 60, y: 40 }],
        paths: ["M30 0 V18", "M30 42 V60", "M16 18 H44", "M16 42 H44", "M17 18 L25 42 L33 18 Z", "M27 42 L35 18 L43 42 Z", "M40 42 L48 40 H60"],
        defaultParameters: { gateTriggerVoltage: 0.8, holdingCurrent: 0.005, onResistance: 0.2, offResistance: 1e9 }, defaultState: { latched: false }, primaryParameter: "gateTriggerVoltage",
        controls: [
            { key: "gateTriggerVoltage", label: "Поріг затвора", unit: "В", min: 0.05, max: 10, step: 0.05, presets: [0.6, 0.8, 1, 1.5] },
            { key: "holdingCurrent", label: "Струм утримання", unit: "А", min: 0, max: 100, step: 0.001, presets: [0.001, 0.005, 0.01, 0.05] },
            { key: "onResistance", label: "Опір у відкритому стані", unit: "Ω", min: 0.001, max: 1e6, step: 0.01 },
        ],
    },
    {
        kind: "A_DIAC", category: "Силова електроніка", title: "Діністор (DIAC)", description: "Двонапрямний пороговий елемент для запуску симісторів", referencePrefix: "VD",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H21", "M39 20 H60", "M21 8 V32", "M39 8 V32", "M21 9 L39 15 L21 21 Z", "M39 19 L21 25 L39 31 Z"],
        defaultParameters: { breakoverVoltage: 32, holdingCurrent: 0.002, onResistance: 5, offResistance: 1e9 }, defaultState: { latched: false }, primaryParameter: "breakoverVoltage",
        controls: [
            { key: "breakoverVoltage", label: "Напруга пробою", unit: "В", min: 1, max: 1000, step: 0.1, presets: [20, 28, 30, 32, 35, 40] },
            { key: "holdingCurrent", label: "Струм утримання", unit: "А", min: 0, max: 10, step: 0.001, presets: [0.001, 0.002, 0.005, 0.01] },
            { key: "onResistance", label: "Опір відкритого стану", unit: "Ω", min: 0.001, max: 1e6, step: 0.1, presets: [1, 2, 5, 10] },
        ],
    },
    {
        kind: "A_NPN", category: "Транзистори", title: "NPN транзистор", description: "Нелінійна навчальна BJT-модель із β, VBE, насиченням та ефектом Ерлі", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "B", label: "B", x: 0, y: 30 }, { id: "C", label: "C", x: 60, y: 0 }, { id: "E", label: "E", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H38", "M38 18 V42", "M38 24 L60 12 V0", "M38 36 L60 48 V60", "M51 39 L59 47 L48 45 Z"],
        defaultParameters: { model: "GENERIC_NPN", beta: 100, baseEmitterVoltage: 0.65, onResistance: 5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, package: "GENERIC" }, primaryParameter: "beta", models: NPN_MODELS,
        controls: [
            { key: "beta", label: "Коефіцієнт β", unit: "", min: 1, max: 1000, step: 1, presets: [20, 50, 100, 200, 400] },
            { key: "baseEmitterVoltage", label: "VBE", unit: "В", min: 0.1, max: 2, step: 0.01 },
            { key: "onResistance", label: "RCE відкритого", unit: "Ω", min: 0.001, max: 1e6, step: 0.1 },
        ],
    },
    {
        kind: "A_PNP", category: "Транзистори", title: "PNP транзистор", description: "Нелінійна навчальна BJT-модель із β, VBE, насиченням та ефектом Ерлі", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "B", label: "B", x: 0, y: 30 }, { id: "E", label: "E", x: 60, y: 0 }, { id: "C", label: "C", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H38", "M38 18 V42", "M38 24 L60 12 V0", "M38 36 L60 48 V60", "M48 15 L40 23 L51 21 Z"],
        defaultParameters: { model: "GENERIC_PNP", beta: 100, baseEmitterVoltage: 0.65, onResistance: 5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, package: "GENERIC" }, primaryParameter: "beta", models: PNP_MODELS,
        controls: [
            { key: "beta", label: "Коефіцієнт β", unit: "", min: 1, max: 1000, step: 1, presets: [20, 50, 100, 200, 400] },
            { key: "baseEmitterVoltage", label: "VBE", unit: "В", min: 0.1, max: 2, step: 0.01 },
            { key: "onResistance", label: "RCE відкритого", unit: "Ω", min: 0.001, max: 1e6, step: 0.1 },
        ],
    },
    {
        kind: "A_DARLINGTON_NPN", category: "Транзистори", title: "NPN Дарлінгтона", description: "Складений NPN-транзистор із великим коефіцієнтом підсилення", referencePrefix: "Q",
        width: 80, height: 80, pins: [{ id: "B", label: "B", x: 0, y: 40 }, { id: "C", label: "C", x: 60, y: 0 }, { id: "E", label: "E", x: 60, y: 80 }],
        paths: ["M24 40 A24 24 0 1 0 72 40 A24 24 0 1 0 24 40", "M0 40 H31", "M31 28 V52", "M31 35 L46 25 V16 H60", "M31 45 L44 53 H49", "M42 49 L46 53 L40 53 Z", "M49 34 V58", "M49 41 L60 32 V0", "M49 51 L60 60 V80", "M55 53 L60 60 L53 58 Z"],
        defaultParameters: { beta: 1000, baseEmitterVoltage: 1.2, baseResistance: 50, saturationVoltage: 0.8, earlyVoltage: 80, onResistance: 0.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 5, package: "TO-220" }, primaryParameter: "beta",
        controls: [
            { key: "beta", label: "Коефіцієнт β", unit: "", min: 10, max: 100000, step: 10, presets: [500, 1000, 2000, 5000, 10000] },
            { key: "baseEmitterVoltage", label: "VBE", unit: "В", min: 0.5, max: 3, step: 0.01, presets: [1.1, 1.2, 1.3, 1.4] },
            { key: "saturationVoltage", label: "VCE(sat)", unit: "В", min: 0.05, max: 5, step: 0.01, presets: [0.6, 0.8, 1, 1.5] },
        ],
    },
    {
        kind: "A_DARLINGTON_PNP", category: "Транзистори", title: "PNP Дарлінгтона", description: "Складений PNP-транзистор із великим коефіцієнтом підсилення", referencePrefix: "Q",
        width: 80, height: 80, pins: [{ id: "B", label: "B", x: 0, y: 40 }, { id: "E", label: "E", x: 60, y: 0 }, { id: "C", label: "C", x: 60, y: 80 }],
        paths: ["M24 40 A24 24 0 1 0 72 40 A24 24 0 1 0 24 40", "M0 40 H31", "M31 28 V52", "M31 35 L44 27 H49", "M39 27 L32 34 L41 32 Z", "M31 45 L46 55 V64 H60", "M49 22 V46", "M49 29 L60 20 V0", "M55 21 L50 28 L58 25 Z", "M49 39 L60 48 V80"],
        defaultParameters: { beta: 1000, baseEmitterVoltage: 1.2, baseResistance: 50, saturationVoltage: 0.8, earlyVoltage: 80, onResistance: 0.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 5, package: "TO-220" }, primaryParameter: "beta",
        controls: [
            { key: "beta", label: "Коефіцієнт β", unit: "", min: 10, max: 100000, step: 10, presets: [500, 1000, 2000, 5000, 10000] },
            { key: "baseEmitterVoltage", label: "VBE", unit: "В", min: 0.5, max: 3, step: 0.01, presets: [1.1, 1.2, 1.3, 1.4] },
            { key: "saturationVoltage", label: "VCE(sat)", unit: "В", min: 0.05, max: 5, step: 0.01, presets: [0.6, 0.8, 1, 1.5] },
        ],
    },
    {
        kind: "A_NMOS", category: "Транзистори", title: "N-канальний MOSFET", description: "Плавна навчальна MOSFET-модель із порогом, RDS(on) та body diode", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "G", label: "G", x: 0, y: 30 }, { id: "D", label: "D", x: 60, y: 0 }, { id: "S", label: "S", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H36", "M36 18 V42", "M42 16 V23", "M42 27 V33", "M42 37 V44", "M42 20 H60 V0", "M42 40 H60 V60", "M42 30 H60 V40", "M52 26 L43 30 L52 34 Z"],
        defaultParameters: { model: "GENERIC_NMOS", thresholdVoltage: 2, onResistance: 0.1, offResistance: 1e9, maxVoltage: 30, maxCurrent: 1, package: "GENERIC" }, primaryParameter: "thresholdVoltage", models: NMOS_MODELS,
        controls: [
            { key: "thresholdVoltage", label: "Порогова напруга", unit: "В", min: 0.1, max: 20, step: 0.1, presets: [1, 1.8, 2, 2.5, 4] },
            { key: "onResistance", label: "RDS(on)", unit: "Ω", min: 0.0001, max: 1e6, step: 0.01, presets: [0.01, 0.05, 0.1, 0.5, 1] },
        ],
    },
    {
        kind: "A_PMOS", category: "Транзистори", title: "P-канальний MOSFET", description: "Плавна навчальна MOSFET-модель із порогом, RDS(on) та body diode", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "G", label: "G", x: 0, y: 30 }, { id: "S", label: "S", x: 60, y: 0 }, { id: "D", label: "D", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H36", "M36 18 V42", "M42 16 V23", "M42 27 V33", "M42 37 V44", "M42 20 H60 V0", "M42 40 H60 V60", "M42 30 H60 V20", "M45 26 L54 30 L45 34 Z"],
        defaultParameters: { model: "GENERIC_PMOS", thresholdVoltage: -2, onResistance: 0.1, offResistance: 1e9, maxVoltage: -30, maxCurrent: -1, package: "GENERIC" }, primaryParameter: "thresholdVoltage", models: PMOS_MODELS,
        controls: [
            { key: "thresholdVoltage", label: "Порогова напруга", unit: "В", min: -20, max: -0.1, step: 0.1, presets: [-1, -1.8, -2, -2.5, -4] },
            { key: "onResistance", label: "RDS(on)", unit: "Ω", min: 0.0001, max: 1e6, step: 0.01, presets: [0.01, 0.05, 0.1, 0.5, 1] },
        ],
    },
    {
        kind: "A_IGBT_N", category: "Силова електроніка", title: "N-канальний IGBT", description: "Керований напругою силовий транзистор із ізольованим затвором", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "G", label: "G", x: 0, y: 30 }, { id: "C", label: "C", x: 60, y: 0 }, { id: "E", label: "E", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H36", "M36 18 V42", "M41 16 V44", "M41 24 L60 12 V0", "M41 36 L60 48 V60", "M51 39 L59 47 L49 45 Z"],
        defaultParameters: { thresholdVoltage: 4, gateDriveVoltage: 15, onResistance: 0.08, offResistance: 1e9, bodyDiodeForwardVoltage: 1.1, bodyDiodeResistance: 0.4, gateLeakageResistance: 1e12, maxVoltage: 600, maxCurrent: 30, package: "TO-247" }, primaryParameter: "thresholdVoltage",
        controls: [
            { key: "thresholdVoltage", label: "Порогова напруга", unit: "В", min: 0.5, max: 20, step: 0.1, presets: [2.5, 3, 4, 5, 6] },
            { key: "gateDriveVoltage", label: "Номінальна напруга затвора", unit: "В", min: 1, max: 30, step: 0.1, presets: [5, 10, 12, 15] },
            { key: "onResistance", label: "Еквівалентний опір відкритого стану", unit: "Ω", min: 0.001, max: 1000, step: 0.001, presets: [0.02, 0.05, 0.08, 0.1, 0.2] },
        ],
    },
    {
        kind: "A_NJFET", category: "Транзистори", title: "N-канальний JFET", description: "Польовий транзистор із керованим каналом", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "G", label: "G", x: 0, y: 30 }, { id: "D", label: "D", x: 60, y: 0 }, { id: "S", label: "S", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H42", "M42 16 V44", "M42 20 H60 V0", "M42 40 H60 V60", "M33 26 L42 30 L33 34 Z"],
        defaultParameters: { model: "GENERIC_NJFET", cutoffVoltage: -3, onResistance: 100, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.01, package: "GENERIC" }, primaryParameter: "cutoffVoltage", models: NJFET_MODELS,
        controls: [
            { key: "cutoffVoltage", label: "Напруга відсічення", unit: "В", min: -20, max: -0.05, step: 0.1, presets: [-1, -2, -3, -4, -6] },
            { key: "onResistance", label: "Опір відкритого каналу", unit: "Ω", min: 0.001, max: 1e9, step: 1, presets: [10, 50, 100, 500, 1000] },
        ],
    },
    {
        kind: "A_PJFET", category: "Транзистори", title: "P-канальний JFET", description: "P-канальний польовий транзистор", referencePrefix: "Q",
        width: 80, height: 60, pins: [{ id: "G", label: "G", x: 0, y: 30 }, { id: "D", label: "D", x: 60, y: 0 }, { id: "S", label: "S", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M0 30 H42", "M42 16 V44", "M42 20 H60 V0", "M42 40 H60 V60", "M40 26 L31 30 L40 34 Z"],
        defaultParameters: { model: "GENERIC_PJFET", cutoffVoltage: 3, onResistance: 100, offResistance: 1e9, maxVoltage: -25, maxCurrent: -0.01, package: "GENERIC" }, primaryParameter: "cutoffVoltage", models: PJFET_MODELS,
        controls: [
            { key: "cutoffVoltage", label: "Напруга відсічення", unit: "В", min: 0.05, max: 20, step: 0.1, presets: [1, 2, 3, 4, 6] },
            { key: "onResistance", label: "Опір відкритого каналу", unit: "Ω", min: 0.001, max: 1e9, step: 1, presets: [10, 50, 100, 500, 1000] },
        ],
    },
    {
        kind: "A_PHOTOTRANSISTOR", category: "Оптоелектроніка", title: "Фототранзистор", description: "Світлокерований NPN-транзистор", referencePrefix: "PT",
        width: 80, height: 60, pins: [{ id: "C", label: "C", x: 60, y: 0 }, { id: "E", label: "E", x: 60, y: 60 }],
        paths: ["M28 30 A20 20 0 1 0 68 30 A20 20 0 1 0 28 30", "M38 18 V42", "M38 24 L60 12 V0", "M38 36 L60 48 V60", "M51 39 L59 47 L48 45 Z", "M6 18 L20 26", "M15 26 H20 V21", "M6 30 L20 38", "M15 38 H20 V33"],
        defaultParameters: { illumination: 0.5, darkCurrent: 50e-9, photoCurrentAtFullLight: 0.006, outputResistance: 200000, maxVoltage: 30, maxCurrent: 0.02 }, primaryParameter: "illumination",
        controls: [
            { key: "illumination", label: "Освітленість", unit: "%", min: 0, max: 1, step: 0.01, presets: [0, 0.1, 0.25, 0.5, 0.75, 1] },
            { key: "darkCurrent", label: "Темновий струм", unit: "А", min: 0, max: 0.01, step: 1e-9, presets: [1e-9, 10e-9, 50e-9, 100e-9, 1e-6] },
            { key: "photoCurrentAtFullLight", label: "Фотострум при 100%", unit: "А", min: 0, max: 10, step: 0.0001, presets: [0.0001, 0.001, 0.003, 0.006, 0.01] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 1, max: 1e12, step: 100, presets: [10000, 100000, 200000, 1000000] },
        ],
    },
    {
        kind: "A_PHOTO_DARLINGTON", category: "Оптоелектроніка", title: "Фототранзистор Дарлінгтона", description: "Високочутливий світлокерований складений транзистор", referencePrefix: "PT",
        width: 80, height: 80, pins: [{ id: "C", label: "C", x: 60, y: 0 }, { id: "E", label: "E", x: 60, y: 80 }],
        paths: ["M24 40 A24 24 0 1 0 72 40 A24 24 0 1 0 24 40", "M33 28 V52", "M33 35 L46 25 V16 H60", "M33 45 L45 53 H49", "M49 34 V58", "M49 41 L60 32 V0", "M49 51 L60 60 V80", "M55 53 L60 60 L53 58 Z", "M4 26 L18 34", "M13 34 H18 V29", "M4 38 L18 46", "M13 46 H18 V41"],
        defaultParameters: { illumination: 0.5, darkCurrent: 1e-8, photoCurrentAtFullLight: 0.05, outputResistance: 2e6, lightThreshold: 0.02 }, primaryParameter: "illumination",
        controls: [
            { key: "illumination", label: "Освітленість", unit: "%", min: 0, max: 1, step: 0.01, presets: [0, 0.01, 0.05, 0.1, 0.25, 0.5, 1] },
            { key: "photoCurrentAtFullLight", label: "Струм при повному світлі", unit: "А", min: 1e-9, max: 10, step: 0.001, presets: [0.001, 0.005, 0.01, 0.05, 0.1] },
        ],
    },
    {
        kind: "A_OPTOCOUPLER", category: "Оптоелектроніка", title: "Оптрон (оптопара)", description: "LED оптично керує фототранзистором", referencePrefix: "OK",
        width: 80, height: 60, pins: [{ id: "LED_A", label: "A", x: 0, y: 10 }, { id: "LED_K", label: "K", x: 0, y: 50 }, { id: "C", label: "C", x: 80, y: 10 }, { id: "E", label: "E", x: 80, y: 50 }],
        paths: ["M12 4 H68 V56 H12 Z", "M0 10 H24 V22", "M0 50 H24 V36", "M17 22 H31 L24 36 Z", "M17 36 H31", "M34 24 L43 28", "M39 29 L43 28 L41 25", "M34 33 L43 37", "M39 38 L43 37 L41 34", "M49 18 V42", "M49 25 L60 17 V10 H80", "M49 35 L60 43 V50 H80", "M55 42 L60 43 L57 38 Z"],
        defaultParameters: { ledForwardVoltage: 1.2, ledOnResistance: 20, currentTransferRatio: 1, outputOnResistance: 100, outputOffResistance: 1e9 }, primaryParameter: "currentTransferRatio",
        controls: [
            { key: "ledForwardVoltage", label: "Падіння LED", unit: "В", min: 0.1, max: 5, step: 0.01, presets: [1, 1.2, 1.5, 2] },
            { key: "currentTransferRatio", label: "Коефіцієнт передачі", unit: "", min: 0, max: 20, step: 0.1, presets: [0.2, 0.5, 1, 2, 5] },
            { key: "outputOnResistance", label: "Опір виходу при світлі", unit: "Ω", min: 0.001, max: 1e9, step: 1 },
        ],
    },
    {
        kind: "A_OP_AMP", category: "Аналогові", title: "Операційний підсилювач", description: "Скінченне підсилення з обмеженням виходу", referencePrefix: "U",
        width: 80, height: 60, pins: [{ id: "IN+", label: "+", x: 0, y: 20 }, { id: "IN-", label: "−", x: 0, y: 40 }, { id: "OUT", label: "OUT", x: 80, y: 30 }, { id: "V+", label: "V+", x: 40, y: 0, domain: "power" }, { id: "V-", label: "V−", x: 40, y: 60, domain: "power" }],
        paths: ["M16 6 V54 L64 30 Z", "M0 20 H16", "M0 40 H16", "M64 30 H80", "M40 0 V18", "M40 60 V42", "M21 20 H29", "M25 16 V24", "M21 40 H29"],
        defaultParameters: { gain: 10000, positiveRail: 15, negativeRail: -15, outputResistance: 10 }, primaryParameter: "gain",
        controls: [
            { key: "gain", label: "Підсилення без ОС", unit: "", min: 1, max: 1e9, step: 100, presets: [100, 1000, 10000, 100000] },
            { key: "positiveRail", label: "Додатна шина", unit: "В", min: 0, max: 1000, step: 0.1, presets: [3.3, 5, 12, 15, 24] },
            { key: "negativeRail", label: "Від’ємна шина", unit: "В", min: -1000, max: 0, step: 0.1, presets: [-24, -15, -12, -5, 0] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0.001, max: 1e9, step: 0.1 },
        ],
    },
    {
        kind: "A_COMPARATOR", category: "Аналогові", title: "Компаратор", description: "Порівнює дві аналогові напруги", referencePrefix: "U",
        width: 80, height: 60, pins: [{ id: "IN+", label: "+", x: 0, y: 20 }, { id: "IN-", label: "−", x: 0, y: 40 }, { id: "OUT", label: "OUT", x: 80, y: 30 }],
        paths: ["M16 6 V54 L64 30 Z", "M0 20 H16", "M0 40 H16", "M64 30 H80", "M21 20 H29", "M25 16 V24", "M21 40 H29", "M36 35 H42 V25 H49"],
        defaultParameters: { highVoltage: 5, lowVoltage: 0, hysteresis: 0.01, outputResistance: 10 }, primaryParameter: "highVoltage",
        controls: [
            { key: "highVoltage", label: "Високий рівень", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [3.3, 5, 12, 15] },
            { key: "lowVoltage", label: "Низький рівень", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [-15, -12, 0] },
            { key: "hysteresis", label: "Гістерезис", unit: "В", min: 0, max: 100, step: 0.001 },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0.001, max: 1e9, step: 0.1 },
        ],
    },
    {
        kind: "A_SWITCH", category: "Основні", title: "Вимикач SPST", description: "Інтерактивне замикання кола", referencePrefix: "S",
        width: 80, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 30 }, { id: "2", label: "2", x: 80, y: 30 }],
        paths: ["M0 30 H20", "M60 30 H80", "M20 30 A3 3 0 1 1 26 30 A3 3 0 1 1 20 30", "M54 30 A3 3 0 1 1 60 30 A3 3 0 1 1 54 30", "M24 27 L55 12"],
        defaultParameters: { closedResistance: 0.001, openResistance: 1e12 }, defaultState: { closed: false },
        controls: [
            { key: "closedResistance", label: "Опір замкненого", unit: "Ω", min: 0.000001, max: 1e6, step: 0.001 },
            { key: "openResistance", label: "Опір розімкненого", unit: "Ω", min: 1e3, max: 1e15, step: 1e6 },
        ],
    },
    {
        kind: "A_PUSH_BUTTON", category: "Основні", title: "Кнопка NO", description: "Замкнена лише під час натискання", referencePrefix: "SB",
        width: 80, height: 60, pins: [{ id: "1", label: "1", x: 0, y: 40 }, { id: "2", label: "2", x: 80, y: 40 }],
        paths: ["M0 40 H20", "M60 40 H80", "M20 40 A3 3 0 1 1 26 40 A3 3 0 1 1 20 40", "M54 40 A3 3 0 1 1 60 40 A3 3 0 1 1 54 40", "M20 26 H60", "M40 26 V10", "M33 10 H47"],
        defaultParameters: { closedResistance: 0.001, openResistance: 1e12 }, defaultState: { pressed: false },
        controls: [
            { key: "closedResistance", label: "Опір натиснутої", unit: "Ω", min: 0.000001, max: 1e6, step: 0.001 },
            { key: "openResistance", label: "Опір відпущеної", unit: "Ω", min: 1e3, max: 1e15, step: 1e6 },
        ],
    },
    {
        kind: "A_RELAY", category: "Електромеханіка", title: "Реле NO", description: "Котушка керує нормально розімкненим контактом", referencePrefix: "K",
        width: 120, height: 100, pins: [{ id: "COIL1", label: "A1", x: 0, y: 30 }, { id: "COIL2", label: "A2", x: 0, y: 70 }, { id: "COM", label: "COM", x: 120, y: 60 }, { id: "NO", label: "NO", x: 120, y: 30 }],
        paths: ["M0 30 H24", "M0 70 H24", "M24 20 H42 V80 H24 Z", "M24 32 L42 44 M24 56 L42 68", "M120 60 H92", "M120 30 H92", "M86 60 A3 3 0 1 1 92 60 A3 3 0 1 1 86 60", "M86 30 A3 3 0 1 1 92 30 A3 3 0 1 1 86 30", "M88 60 L66 36", "M52 14 V86"],
        defaultParameters: { coilResistance: 400, operateVoltage: 5, releaseVoltage: 2, contactResistance: 0.05, openResistance: 1e12 }, defaultState: { energized: false }, primaryParameter: "coilResistance",
        controls: [
            { key: "coilResistance", label: "Опір котушки", unit: "Ω", min: 0.01, max: 1e9, step: 1, presets: [70, 125, 400, 720, 1000] },
            { key: "operateVoltage", label: "Напруга спрацювання", unit: "В", min: 0.01, max: 1000, step: 0.1, presets: [3, 5, 6, 9, 12, 24] },
            { key: "releaseVoltage", label: "Напруга відпускання", unit: "В", min: 0, max: 1000, step: 0.1 },
            { key: "contactResistance", label: "Опір контакту", unit: "Ω", min: 0.000001, max: 1e6, step: 0.01 },
        ],
    },
    {
        kind: "A_LAMP", category: "Електромеханіка", title: "Лампа", description: "Резистивне світлове навантаження", referencePrefix: "HL",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H17", "M43 20 H60", "M17 20 A13 13 0 1 0 43 20 A13 13 0 1 0 17 20", "M21 11 L39 29", "M21 29 L39 11"],
        defaultParameters: { nominalPower: 10, nominalVoltage: 12 }, primaryParameter: "nominalPower",
        controls: [
            { key: "nominalPower", label: "Номінальна потужність", unit: "Вт", min: 0.01, max: 100000, step: 0.1, presets: [0.5, 1, 3, 5, 10, 21, 40, 60, 100] },
            { key: "nominalVoltage", label: "Номінальна напруга", unit: "В", min: 0.1, max: 10000, step: 0.1, presets: [3, 5, 6, 12, 24, 110, 220] },
        ],
    },
    {
        kind: "A_BUZZER", category: "Електромеханіка", title: "Зумер", description: "Спрощене активне звукове навантаження", referencePrefix: "BZ",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 60 }, { id: "-", label: "−", x: 30, y: 0 }],
        paths: ["M30 60 V44", "M30 0 V16", "M16 44 H44", "M16 44 V30 A14 14 0 0 1 44 30 V44"],
        defaultParameters: { resistance: 30, nominalVoltage: 5, frequency: 2400 }, primaryParameter: "nominalVoltage",
        controls: [
            { key: "resistance", label: "Еквівалентний опір", unit: "Ω", min: 0.01, max: 1e9, step: 0.1, presets: [16, 30, 50, 100] },
            { key: "nominalVoltage", label: "Номінальна напруга", unit: "В", min: 0.1, max: 1000, step: 0.1, presets: [3.3, 5, 9, 12, 24] },
            { key: "frequency", label: "Частота звуку", unit: "Гц", min: 20, max: 40000, step: 10, presets: [400, 1000, 2400, 4000] },
        ],
    },
    {
        kind: "A_SPEAKER", category: "Електромеханіка", title: "Динамік", description: "Спрощене імпедансне навантаження", referencePrefix: "SP",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 0, y: 40 }],
        paths: ["M0 20 H18", "M0 40 H18", "M18 16 H28 V44 H18 Z", "M28 16 L48 6 V54 L28 44 Z", "M52 22 Q57 30 52 38"],
        defaultParameters: { impedance: 8, nominalPower: 1 }, primaryParameter: "impedance",
        controls: [
            { key: "impedance", label: "Імпеданс", unit: "Ω", min: 0.1, max: 1e6, step: 0.1, presets: [4, 8, 16, 32, 50] },
            { key: "nominalPower", label: "Номінальна потужність", unit: "Вт", min: 0.01, max: 100000, step: 0.1, presets: [0.25, 0.5, 1, 3, 5, 10, 50] },
        ],
    },
    {
        kind: "A_DC_MOTOR", category: "Електромеханіка", title: "Двигун постійного струму", description: "Динамічна модель обмотки, проти-ЕРС, моменту, інерції, тертя та навантаження", referencePrefix: "M",
        width: 80, height: 60, pins: [{ id: "+", label: "+", x: 0, y: 30 }, { id: "-", label: "−", x: 80, y: 30 }],
        paths: ["M0 30 H16", "M64 30 H80", "M16 22 H21 V38 H16 Z", "M59 22 H64 V38 H59 Z", "M21 30 A19 19 0 1 0 59 30 A19 19 0 1 0 21 30", "M32 36 V22 L40 30 L48 22 V36", "M33 41 H47"],
        defaultParameters: { nominalVoltage: 12, windingResistance: 6, noLoadSpeedRpm: 6000, torqueConstant: 0.018, rotorInertia: 0.00001, viscousFriction: 0.000002, loadTorque: 0 }, primaryParameter: "nominalVoltage",
        controls: [
            { key: "nominalVoltage", label: "Номінальна напруга", unit: "В", min: 0.1, max: 1000, step: 0.1, presets: [3, 5, 6, 9, 12, 24, 48] },
            { key: "windingResistance", label: "Опір обмотки", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: [1, 2, 4, 6, 12, 24] },
            { key: "noLoadSpeedRpm", label: "Швидкість без навантаження", unit: "об/хв", min: 1, max: 1000000, step: 100, presets: [1000, 3000, 6000, 12000, 24000] },
            { key: "torqueConstant", label: "Константа моменту/проти-ЕРС", unit: "Н·м/А", min: 0.000001, max: 100, step: 0.001, presets: [0.005, 0.01, 0.018, 0.03, 0.1] },
            { key: "rotorInertia", label: "Інерція ротора", unit: "кг·м²", min: 1e-10, max: 10, step: 1e-6, presets: [1e-6, 1e-5, 1e-4, 1e-3] },
            { key: "viscousFriction", label: "В’язке тертя", unit: "Н·м·с/рад", min: 0, max: 100, step: 1e-6, presets: [0, 1e-6, 2e-6, 1e-5, 1e-4] },
            { key: "loadTorque", label: "Момент навантаження", unit: "Н·м", min: 0, max: 1000, step: 0.001, presets: [0, 0.001, 0.005, 0.01, 0.05] },
        ],
    },
    {
        kind: "A_SOLENOID", category: "Електромеханіка", title: "Соленоїд", description: "RL-модель котушки з оцінкою сили втягування", referencePrefix: "YA",
        width: 80, height: 40, pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 80, y: 20 }],
        paths: ["M0 20 H16 A6 6 0 0 1 28 20 A6 6 0 0 1 40 20 A6 6 0 0 1 52 20 A6 6 0 0 1 64 20 H80", "M22 9 H62", "M55 5 L62 9 L55 13", "M22 12 H54"],
        defaultParameters: { resistance: 24, inductance: 0.05, forcePerAmpSquared: 4, maxCurrent: 2 }, defaultState: { previousCurrent: 0, forceNewton: 0 }, primaryParameter: "resistance",
        controls: [
            { key: "resistance", label: "Опір обмотки", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: R_PRESETS },
            { key: "inductance", label: "Індуктивність", unit: "Гн", min: 1e-9, max: 1e6, step: 1e-4, presets: L_PRESETS },
            { key: "forcePerAmpSquared", label: "Коефіцієнт сили", unit: "Н/А²", min: 0, max: 10000, step: 0.1, presets: [0.5, 1, 2, 4, 10, 20] },
        ],
    },
    {
        kind: "A_DC_FAN", category: "Електромеханіка", title: "Вентилятор постійного струму", description: "Модель двигуна з аеродинамічним навантаженням", referencePrefix: "M",
        width: 80, height: 60, pins: [{ id: "+", label: "+", x: 0, y: 30 }, { id: "-", label: "−", x: 80, y: 30 }],
        paths: ["M0 30 H18", "M62 30 H80", "M18 30 A22 22 0 1 0 62 30 A22 22 0 1 0 18 30", "M37 30 A3 3 0 1 0 43 30 A3 3 0 1 0 37 30", "M40 27 C32 14 48 14 40 27", "M43 30 C56 22 56 38 43 30", "M40 33 C48 46 32 46 40 33", "M37 30 C24 38 24 22 37 30"],
        defaultParameters: { nominalVoltage: 12, windingResistance: 18, noLoadSpeedRpm: 2400, torqueConstant: 0.01, rotorInertia: 0.00002, viscousFriction: 0.000002, fanLoadCoefficient: 1e-8 }, defaultState: { speedRpm: 0, torqueNm: 0 }, primaryParameter: "nominalVoltage",
        controls: [
            { key: "nominalVoltage", label: "Номінальна напруга", unit: "В", min: 0.1, max: 1000, step: 0.1, presets: [3.3, 5, 9, 12, 24, 48] },
            { key: "windingResistance", label: "Опір обмотки", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: R_PRESETS },
            { key: "noLoadSpeedRpm", label: "Швидкість без навантаження", unit: "об/хв", min: 1, max: 100000, step: 10, presets: [1200, 1800, 2400, 3000, 5000, 10000] },
        ],
    },
    {
        kind: "A_HEATER", category: "Електромеханіка", title: "Нагрівач", description: "Резистивний нагрівач із тепловою інерцією", referencePrefix: "EH",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H12", "M48 20 H60", "M12 13 H48 V27 H12 Z", "M21 13 V27", "M30 13 V27", "M39 13 V27", "M18 7 Q24 3 30 7 T42 7"],
        defaultParameters: { resistanceAt25C: 12, temperatureCoefficient: 0.004, ambientTemperatureC: 25, thermalResistanceCPerW: 8, thermalCapacityJPerC: 20, maxTemperatureC: 250 }, defaultState: { temperatureC: 25 }, primaryParameter: "resistanceAt25C",
        controls: [
            { key: "resistanceAt25C", label: "Опір при 25 °C", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: R_PRESETS },
            { key: "temperatureCoefficient", label: "Температурний коефіцієнт", unit: "1/°C", min: -0.1, max: 0.1, step: 0.0001, presets: [0, 0.00385, 0.004, 0.005] },
            { key: "thermalResistanceCPerW", label: "Тепловий опір", unit: "°C/Вт", min: 0.001, max: 10000, step: 0.1, presets: [1, 2, 5, 8, 10, 20] },
            { key: "thermalCapacityJPerC", label: "Теплова ємність", unit: "Дж/°C", min: 0.001, max: 1e9, step: 0.1, presets: [1, 5, 10, 20, 50, 100] },
        ],
    },
    {
        kind: "A_RESISTOR_ARRAY4", category: "Основні", title: "Резисторна збірка 4×", description: "Чотири незалежні резистори в одному корпусі", referencePrefix: "RN",
        width: 80, height: 100,
        pins: [
            { id: "1A", label: "1A", x: 0, y: 20 }, { id: "1B", label: "1B", x: 80, y: 20 },
            { id: "2A", label: "2A", x: 0, y: 40 }, { id: "2B", label: "2B", x: 80, y: 40 },
            { id: "3A", label: "3A", x: 0, y: 60 }, { id: "3B", label: "3B", x: 80, y: 60 },
            { id: "4A", label: "4A", x: 0, y: 80 }, { id: "4B", label: "4B", x: 80, y: 80 },
        ],
        paths: [
            "M0 20 H18 L22 15 L28 25 L34 15 L40 25 L46 15 L52 25 L56 20 H80",
            "M0 40 H18 L22 35 L28 45 L34 35 L40 45 L46 35 L52 45 L56 40 H80",
            "M0 60 H18 L22 55 L28 65 L34 55 L40 65 L46 55 L52 65 L56 60 H80",
            "M0 80 H18 L22 75 L28 85 L34 75 L40 85 L46 75 L52 85 L56 80 H80",
            "M10 8 H70 V92 H10 Z",
        ],
        defaultParameters: { resistance: 10000, powerRatingPerResistor: 0.125 }, primaryParameter: "resistance",
        controls: [
            { key: "resistance", label: "Опір кожного резистора", unit: "Ω", min: 0.1, max: 1e12, step: 1, presets: R_PRESETS },
            { key: "powerRatingPerResistor", label: "Потужність одного резистора", unit: "Вт", min: 0.01, max: 100, step: 0.025, presets: [0.063, 0.125, 0.25, 0.5, 1] },
        ],
    },
    {
        kind: "A_SPDT_SWITCH", category: "Основні", title: "Перемикач SPDT", description: "Один загальний контакт перемикається між A та B", referencePrefix: "S",
        width: 100, height: 80,
        pins: [{ id: "COM", label: "COM", x: 0, y: 40 }, { id: "A", label: "A", x: 100, y: 20 }, { id: "B", label: "B", x: 100, y: 60 }],
        paths: ["M0 40 H25", "M75 20 H100", "M75 60 H100", "M25 40 A3 3 0 1 1 31 40 A3 3 0 1 1 25 40", "M69 20 A3 3 0 1 1 75 20 A3 3 0 1 1 69 20", "M69 60 A3 3 0 1 1 75 60 A3 3 0 1 1 69 60", "M29 38 L70 22"],
        defaultParameters: { closedResistance: 0.02, openResistance: 1e12 }, defaultState: { position: 0 },
        controls: [
            { key: "closedResistance", label: "Опір контакту", unit: "Ω", min: 0.000001, max: 1e6, step: 0.001 },
            { key: "openResistance", label: "Опір розімкнення", unit: "Ω", min: 1e3, max: 1e15, step: 1e6 },
        ],
    },
    {
        kind: "A_RELAY_SPDT", category: "Електромеханіка", title: "Реле SPDT", description: "Котушка перемикає COM між NC та NO", referencePrefix: "K",
        width: 120, height: 120,
        pins: [
            { id: "COIL1", label: "A1", x: 0, y: 30 }, { id: "COIL2", label: "A2", x: 0, y: 90 },
            { id: "COM", label: "COM", x: 120, y: 70 }, { id: "NC", label: "NC", x: 120, y: 30 }, { id: "NO", label: "NO", x: 120, y: 100 },
        ],
        paths: ["M0 30 H24", "M0 90 H24", "M24 20 H44 V100 H24 Z", "M24 34 L44 47 M24 60 L44 73 M24 84 L44 97", "M120 70 L108 66", "M120 30 L108 28", "M120 100 L108 104", "M102 66 A3 3 0 1 1 108 66 A3 3 0 1 1 102 66", "M102 28 A3 3 0 1 1 108 28 A3 3 0 1 1 102 28", "M102 104 A3 3 0 1 1 108 104 A3 3 0 1 1 102 104", "M105 63 V31", "M56 14 V106"],
        defaultParameters: { coilResistance: 400, operateVoltage: 5, releaseVoltage: 2, contactResistance: 0.05, openResistance: 1e12 }, defaultState: { energized: false }, primaryParameter: "coilResistance",
        controls: [
            { key: "coilResistance", label: "Опір котушки", unit: "Ω", min: 0.01, max: 1e9, step: 1, presets: [70, 125, 400, 720, 1000] },
            { key: "operateVoltage", label: "Напруга спрацювання", unit: "В", min: 0.01, max: 1000, step: 0.1, presets: [3, 5, 6, 9, 12, 24] },
            { key: "releaseVoltage", label: "Напруга відпускання", unit: "В", min: 0, max: 1000, step: 0.1 },
            { key: "contactResistance", label: "Опір контакту", unit: "Ω", min: 0.000001, max: 1e6, step: 0.01 },
        ],
    },
    {
        kind: "A_VREG_FIXED", category: "Стабілізатори", title: "Фіксований стабілізатор", description: "Сімейство 78xx/AMS1117 з dropout та обмеженням струму", referencePrefix: "U",
        width: 80, height: 60,
        pins: [{ id: "IN", label: "IN", x: 0, y: 30, domain: "power" }, { id: "GND", label: "GND", x: 40, y: 60, domain: "power" }, { id: "OUT", label: "OUT", x: 80, y: 30, domain: "power" }],
        paths: ["M14 12 H66 V48 H14 Z", "M0 30 H14", "M66 30 H80", "M40 48 V60", "M24 36 H35 L40 24 H56", "M24 24 H32"],
        defaultParameters: { model: "LM7805", outputVoltage: 5, dropoutVoltage: 2, outputResistance: 0.08, currentLimit: 1, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" }, models: VREG_MODELS, primaryParameter: "outputVoltage",
        controls: [
            { key: "outputVoltage", label: "Вихідна напруга", unit: "В", min: 0, max: 1000, step: 0.1, presets: [3.3, 5, 6, 8, 9, 12, 15, 18, 24] },
            { key: "dropoutVoltage", label: "Мінімальний запас входу", unit: "В", min: 0, max: 20, step: 0.1, presets: [0.3, 0.8, 1.1, 2, 2.5] },
            { key: "currentLimit", label: "Обмеження струму", unit: "А", min: 0.001, max: 100, step: 0.01, presets: [0.1, 0.5, 0.8, 1, 1.5, 3] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0.0001, max: 1e6, step: 0.01 },
        ],
    },
    {
        kind: "A_LM317", category: "Стабілізатори", title: "Регульований стабілізатор LM317", description: "Підтримує приблизно 1.25 В між OUT та ADJ", referencePrefix: "U",
        width: 80, height: 60,
        pins: [{ id: "IN", label: "IN", x: 0, y: 30, domain: "power" }, { id: "ADJ", label: "ADJ", x: 40, y: 60 }, { id: "OUT", label: "OUT", x: 80, y: 30, domain: "power" }],
        paths: ["M14 12 H66 V48 H14 Z", "M0 30 H14", "M66 30 H80", "M40 48 V60", "M24 36 H35 L40 24 H56", "M31 39 L49 21", "M44 21 H49 V26"],
        defaultParameters: { referenceVoltage: 1.25, dropoutVoltage: 2.2, outputResistance: 0.1, currentLimit: 1.5, adjustCurrent: 0.00005, maxInputVoltage: 40 }, primaryParameter: "referenceVoltage",
        controls: [
            { key: "referenceVoltage", label: "Опорна напруга OUT−ADJ", unit: "В", min: 0.1, max: 10, step: 0.01, presets: [1.2, 1.25, 1.3] },
            { key: "dropoutVoltage", label: "Dropout", unit: "В", min: 0, max: 20, step: 0.1, presets: [1.5, 2, 2.2, 2.5] },
            { key: "currentLimit", label: "Обмеження струму", unit: "А", min: 0.001, max: 100, step: 0.01, presets: [0.5, 1, 1.5, 3] },
        ],
    },
    {
        kind: "A_TIMER_555", category: "Аналогові", title: "Таймер 555", description: "Поведінкова модель тригерів 1/3 і 2/3 VCC та розрядного ключа", referencePrefix: "U",
        width: 120, height: 120,
        pins: [
            { id: "GND", label: "1 GND", x: 40, y: 120, domain: "power" }, { id: "TRIG", label: "2 TRIG", x: 0, y: 40 },
            { id: "OUT", label: "3 OUT", x: 120, y: 40 }, { id: "RESET", label: "4 RESET", x: 0, y: 80 },
            { id: "CTRL", label: "5 CTRL", x: 80, y: 120 }, { id: "THRESH", label: "6 THR", x: 120, y: 80 },
            { id: "DISCH", label: "7 DIS", x: 80, y: 0 }, { id: "VCC", label: "8 VCC", x: 40, y: 0, domain: "power" },
        ],
        paths: ["M18 18 H102 V102 H18 Z", "M40 0 V18", "M80 0 V18", "M40 102 V120", "M80 102 V120", "M0 40 H18", "M0 80 H18", "M102 40 H120", "M102 80 H120", "M40 68 H48 V52 H60 V68 H68 V52 H80"],
        defaultParameters: { outputHighDrop: 1.2, outputLowVoltage: 0.15, outputResistance: 15, dischargeResistance: 15, resetThreshold: 0.7 }, defaultState: { outputHigh: false },
        controls: [
            { key: "outputHighDrop", label: "Втрати високого виходу", unit: "В", min: 0, max: 10, step: 0.05, presets: [0.2, 0.8, 1.2, 1.7] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0.001, max: 1e6, step: 0.1, presets: [10, 15, 25, 50] },
            { key: "dischargeResistance", label: "Опір DIS у стані LOW", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: [5, 10, 15, 30] },
        ],
    },
    {
        kind: "A_ANALOG_SWITCH", category: "Аналогові", title: "Аналоговий ключ", description: "Двонапрямний ключ, керований аналоговою напругою", referencePrefix: "SW",
        width: 100, height: 80,
        pins: [{ id: "A", label: "A", x: 0, y: 40 }, { id: "B", label: "B", x: 100, y: 40 }, { id: "CTRL", label: "CTRL", x: 50, y: 0 }, { id: "GND", label: "GND", x: 50, y: 80, domain: "power" }],
        paths: ["M0 40 H25", "M75 40 H100", "M25 40 A3 3 0 1 1 31 40 A3 3 0 1 1 25 40", "M69 40 A3 3 0 1 1 75 40 A3 3 0 1 1 69 40", "M29 38 L70 22", "M50 0 V20", "M50 62 V80", "M40 56 H60", "M44 62 H56", "M14 12 H86 V68 H14 Z"],
        defaultParameters: { thresholdVoltage: 2.5, hysteresis: 0.1, onResistance: 25, offResistance: 1e9 }, defaultState: { closed: false }, primaryParameter: "onResistance",
        controls: [
            { key: "thresholdVoltage", label: "Поріг керування", unit: "В", min: -100, max: 100, step: 0.1, presets: [1.2, 1.8, 2.5, 3.3, 5] },
            { key: "hysteresis", label: "Гістерезис", unit: "В", min: 0, max: 20, step: 0.01, presets: [0, 0.05, 0.1, 0.2] },
            { key: "onResistance", label: "Опір увімкнення", unit: "Ω", min: 0.001, max: 1e9, step: 0.1, presets: [0.5, 1, 5, 25, 100] },
        ],
    },
    {
        kind: "A_THERMOCOUPLE", category: "Датчики", title: "Термопара", description: "Напруга Зеєбека пропорційна різниці температур", referencePrefix: "TC",
        width: 60, height: 40,
        pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 60, y: 20 }],
        paths: ["M0 20 H16 L30 9", "M60 20 H44 L30 9", "M28 9 A2 2 0 1 0 32 9 A2 2 0 1 0 28 9", "M9 12 H15", "M12 9 V15", "M45 12 H51"],
        defaultParameters: { hotTemperatureC: 100, coldTemperatureC: 25, seebeckCoefficient: 0.000041, internalResistance: 10 }, primaryParameter: "hotTemperatureC",
        controls: [
            { key: "hotTemperatureC", label: "Температура гарячого спаю", unit: "°C", min: -200, max: 1800, step: 1, presets: [0, 25, 50, 100, 200, 500, 1000] },
            { key: "coldTemperatureC", label: "Температура холодного спаю", unit: "°C", min: -200, max: 500, step: 1, presets: [0, 20, 25, 50] },
            { key: "seebeckCoefficient", label: "Коефіцієнт Зеєбека", unit: "В/°C", min: 1e-7, max: 0.01, step: 0.000001, presets: [0.000041, 0.00005, 0.00006] },
        ],
    },
    {
        kind: "A_HALL_SENSOR", category: "Датчики", title: "Лінійний датчик Холла", description: "Вихід залежить від магнітного поля та живлення", referencePrefix: "BH",
        width: 80, height: 60,
        pins: [{ id: "VCC", label: "VCC", x: 30, y: 0, domain: "power" }, { id: "GND", label: "GND", x: 30, y: 60, domain: "power" }, { id: "OUT", label: "OUT", x: 80, y: 30 }],
        paths: ["M12 10 H64 V50 H12 Z", "M30 0 V10", "M30 50 V60", "M64 30 H80", "M24 20 V40", "M40 20 V40", "M24 30 H40", "M48 22 L58 30 L48 38 Z"],
        defaultParameters: { magneticFieldMilliTesla: 0, sensitivity: 0.005, zeroFieldRatio: 0.5, outputResistance: 50 }, primaryParameter: "magneticFieldMilliTesla",
        controls: [
            { key: "magneticFieldMilliTesla", label: "Магнітне поле", unit: "мТл", min: -1000, max: 1000, step: 0.1, presets: [-100, -50, -10, 0, 10, 50, 100] },
            { key: "sensitivity", label: "Чутливість", unit: "В/мТл", min: 0, max: 10, step: 0.0001, presets: [0.0013, 0.0025, 0.005, 0.01] },
            { key: "zeroFieldRatio", label: "Частка VCC при нульовому полі", unit: "%", min: 0, max: 1, step: 0.01, presets: [0.5] },
        ],
    },
    {
        kind: "A_MICROPHONE", category: "Датчики", title: "Мікрофон", description: "Синусоїдальне джерело, амплітуда якого залежить від звукового тиску", referencePrefix: "MIC",
        width: 60, height: 60,
        pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 0, y: 40 }],
        paths: ["M0 20 H22", "M0 40 H22", "M18 30 A14 14 0 1 0 46 30 A14 14 0 1 0 18 30", "M46 14 V46"],
        defaultParameters: { soundLevelDb: 80, frequency: 1000, sensitivityVoltsAt94Db: 0.01, internalResistance: 200 }, primaryParameter: "soundLevelDb",
        controls: [
            { key: "soundLevelDb", label: "Рівень звуку", unit: "дБ SPL", min: 0, max: 160, step: 1, presets: [30, 50, 60, 70, 80, 94, 110, 130] },
            { key: "frequency", label: "Частота", unit: "Гц", min: 1, max: 100000, step: 1, presets: [100, 440, 1000, 5000, 10000] },
            { key: "sensitivityVoltsAt94Db", label: "Чутливість при 94 дБ", unit: "В", min: 1e-6, max: 100, step: 0.001, presets: [0.001, 0.005, 0.01, 0.02, 0.05] },
        ],
    },
    {
        kind: "A_PIEZO", category: "Датчики", title: "П’єзоелемент", description: "Ємнісний перетворювач сили у заряд", referencePrefix: "PZ",
        width: 60, height: 40,
        pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 60, y: 20 }],
        paths: ["M0 20 H20", "M40 20 H60", "M20 8 V32", "M40 8 V32", "M25 10 H35 V30 H25 Z", "M30 2 V8", "M27 5 L30 8 L33 5"],
        defaultParameters: { capacitance: 20e-9, forceNewton: 0, chargeSensitivity: 20e-9, leakageResistance: 100e6 }, primaryParameter: "capacitance",
        controls: [
            { key: "capacitance", label: "Ємність", unit: "Ф", min: 1e-12, max: 1, step: 1e-9, presets: C_PRESETS },
            { key: "forceNewton", label: "Сила", unit: "Н", min: -10000, max: 10000, step: 0.1, presets: [-10, -1, 0, 1, 10, 100] },
            { key: "chargeSensitivity", label: "Чутливість заряду", unit: "Кл/Н", min: 0, max: 1, step: 1e-9, presets: [1e-9, 5e-9, 20e-9, 100e-9] },
        ],
    },
    {
        kind: "A_REED_SWITCH", category: "Датчики", title: "Геркон", description: "Магнітокерований контакт із гістерезисом", referencePrefix: "SK",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H20 L38 14", "M38 20 H60", "M16 10 H44 A10 10 0 0 1 44 30 H16 A10 10 0 0 1 16 10 Z"],
        defaultParameters: { magneticFieldMilliTesla: 0, operateFieldMilliTesla: 5, releaseFieldMilliTesla: 2, closedResistance: 0.05, openResistance: 1e12 }, defaultState: { closed: false }, primaryParameter: "magneticFieldMilliTesla",
        controls: [
            { key: "magneticFieldMilliTesla", label: "Магнітне поле", unit: "мТл", min: -1000, max: 1000, step: 0.1, presets: [0, 1, 2, 5, 10, 20, 50] },
            { key: "operateFieldMilliTesla", label: "Поле спрацювання", unit: "мТл", min: 0.01, max: 1000, step: 0.1, presets: [1, 2, 5, 10, 20] },
            { key: "releaseFieldMilliTesla", label: "Поле відпускання", unit: "мТл", min: 0, max: 1000, step: 0.1, presets: [0.5, 1, 2, 5] },
        ],
    },
    {
        kind: "A_TILT_SWITCH", category: "Датчики", title: "Датчик нахилу", description: "Контакт замикається після заданого кута нахилу", referencePrefix: "ST",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H18", "M42 20 H60", "M14 8 H46 V32 H14 Z", "M18 20 L38 13", "M27 25 A3 3 0 1 0 33 25 A3 3 0 1 0 27 25"],
        defaultParameters: { angleDeg: 0, closeAngleDeg: 30, hysteresisDeg: 5, closedResistance: 0.05, openResistance: 1e12 }, defaultState: { closed: false }, primaryParameter: "angleDeg",
        controls: [
            { key: "angleDeg", label: "Кут нахилу", unit: "°", min: -180, max: 180, step: 1, presets: [-90, -45, -30, 0, 30, 45, 90] },
            { key: "closeAngleDeg", label: "Кут спрацювання", unit: "°", min: 0, max: 180, step: 1, presets: [10, 20, 30, 45, 60, 90] },
            { key: "hysteresisDeg", label: "Гістерезис", unit: "°", min: 0, max: 90, step: 1, presets: [0, 2, 5, 10] },
        ],
    },
    {
        kind: "A_RGB_LED", category: "Індикатори", title: "RGB-світлодіод", description: "Три світлодіоди зі спільним катодом", referencePrefix: "LED",
        width: 80, height: 80,
        pins: [{ id: "R", label: "R", x: 0, y: 20 }, { id: "G", label: "G", x: 0, y: 40 }, { id: "B", label: "B", x: 0, y: 60 }, { id: "K", label: "K", x: 80, y: 40 }],
        paths: ["M10 8 H64 V72 H10 Z", "M0 20 H20", "M0 40 H20", "M0 60 H20", "M20 14 L34 20 L20 26 Z", "M34 14 V26", "M20 34 L34 40 L20 46 Z", "M34 34 V46", "M20 54 L34 60 L20 66 Z", "M34 54 V66", "M34 20 H52 V60 H34", "M34 40 H80", "M44 14 L51 7", "M48 7 H51 V10", "M51 16 L58 9", "M55 9 H58 V12"],
        defaultParameters: { redForwardVoltage: 1.9, greenForwardVoltage: 2.2, blueForwardVoltage: 3, onResistance: 15, maxCurrentPerChannel: 0.03 }, primaryParameter: "maxCurrentPerChannel",
        controls: [
            { key: "redForwardVoltage", label: "Падіння червоного", unit: "В", min: 0.1, max: 10, step: 0.01, presets: [1.7, 1.8, 1.9, 2] },
            { key: "greenForwardVoltage", label: "Падіння зеленого", unit: "В", min: 0.1, max: 10, step: 0.01, presets: [2, 2.1, 2.2, 3] },
            { key: "blueForwardVoltage", label: "Падіння синього", unit: "В", min: 0.1, max: 10, step: 0.01, presets: [2.7, 3, 3.2, 3.4] },
            { key: "maxCurrentPerChannel", label: "Максимальний струм каналу", unit: "А", min: 0.001, max: 10, step: 0.001, presets: [0.005, 0.01, 0.02, 0.03] },
        ],
    },
    {
        kind: "A_PULSE_VOLTAGE_SOURCE", category: "Джерела", title: "Імпульсне джерело напруги", description: "Прямокутний сигнал із регульованими рівнями, частотою, заповненням і затримкою", referencePrefix: "VP",
        width: 60, height: 60, pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: ["M30 0 V14", "M30 46 V60", "M30 14 A16 16 0 1 0 30 46 A16 16 0 1 0 30 14", "M19 35 H24 V24 H34 V35 H41", "M20 9 H26", "M23 6 V12"],
        defaultParameters: { lowVoltage: 0, highVoltage: 5, frequency: 1000, dutyCycle: 0.5, delaySeconds: 0 }, primaryParameter: "frequency",
        controls: [
            { key: "lowVoltage", label: "Низький рівень", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [0, -5, -3.3] },
            { key: "highVoltage", label: "Високий рівень", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [1.8, 3.3, 5, 12] },
            { key: "frequency", label: "Частота", unit: "Гц", min: 0.001, max: 1e9, step: 1, presets: [1, 10, 50, 100, 1000, 10000, 100000, 1e6] },
            { key: "dutyCycle", label: "Коефіцієнт заповнення", unit: "%", min: 0.001, max: 0.999, step: 0.01, presets: [0.1, 0.25, 0.5, 0.75, 0.9] },
        ],
    },
    {
        kind: "A_FERRITE_BEAD", category: "Основні", title: "Феритовий фільтр", description: "Послідовна R-L модель феритової намистини для придушення високочастотних завад", referencePrefix: "FB",
        width: 60, height: 40, pins: [{ id: "1", label: "1", x: 0, y: 20 }, { id: "2", label: "2", x: 60, y: 20 }],
        paths: ["M0 20 H10 A5 5 0 0 1 20 20 A5 5 0 0 1 30 20 A5 5 0 0 1 40 20 A5 5 0 0 1 50 20 H60", "M10 11 H50", "M10 7 H50"],
        defaultParameters: { inductance: 1e-6, seriesResistance: 0.2, currentRating: 1 }, primaryParameter: "inductance",
        controls: [
            { key: "inductance", label: "Еквівалентна індуктивність", unit: "Гн", min: 1e-9, max: 1, step: 1e-6, presets: [100e-9, 220e-9, 470e-9, 1e-6, 2.2e-6, 4.7e-6, 10e-6] },
            { key: "seriesResistance", label: "Послідовний опір", unit: "Ω", min: 0.001, max: 1000, step: 0.01, presets: [0.05, 0.1, 0.2, 0.5, 1] },
        ],
    },
    {
        kind: "A_DPST_SWITCH", category: "Електромеханіка", title: "Перемикач DPST", description: "Два синхронно керовані нормально розімкнені контакти", referencePrefix: "S",
        width: 120, height: 80, pins: [{ id: "1A", label: "1A", x: 0, y: 20 }, { id: "1B", label: "1B", x: 120, y: 20 }, { id: "2A", label: "2A", x: 0, y: 60 }, { id: "2B", label: "2B", x: 120, y: 60 }],
        paths: ["M0 20 H25", "M95 20 H120", "M25 20 A3 3 0 1 1 31 20 A3 3 0 1 1 25 20", "M89 20 A3 3 0 1 1 95 20 A3 3 0 1 1 89 20", "M0 60 H25", "M95 60 H120", "M25 60 A3 3 0 1 1 31 60 A3 3 0 1 1 25 60", "M89 60 A3 3 0 1 1 95 60 A3 3 0 1 1 89 60", "M30 18 L88 5", "M30 58 L88 45"],
        defaultParameters: { closedResistance: 0.02, openResistance: 1e12 }, defaultState: { closed: false }, primaryParameter: "closedResistance",
        controls: [{ key: "closedResistance", label: "Опір замкненого контакту", unit: "Ω", min: 1e-6, max: 100, step: 0.01, presets: [0.001, 0.01, 0.02, 0.05, 0.1] }],
    },
    {
        kind: "A_DPDT_SWITCH", category: "Електромеханіка", title: "Перемикач DPDT", description: "Два синхронні перекидні контакти", referencePrefix: "S",
        width: 140, height: 100, pins: [{ id: "COM1", label: "COM1", x: 0, y: 30 }, { id: "A1", label: "A1", x: 140, y: 10 }, { id: "B1", label: "B1", x: 140, y: 50 }, { id: "COM2", label: "COM2", x: 0, y: 80 }, { id: "A2", label: "A2", x: 140, y: 60 }, { id: "B2", label: "B2", x: 140, y: 90 }],
        paths: ["M0 30 H25", "M25 30 A3 3 0 1 1 31 30 A3 3 0 1 1 25 30", "M115 10 H140", "M109 10 A3 3 0 1 1 115 10 A3 3 0 1 1 109 10", "M115 50 H140", "M109 50 A3 3 0 1 1 115 50 A3 3 0 1 1 109 50", "M0 80 H25", "M25 80 A3 3 0 1 1 31 80 A3 3 0 1 1 25 80", "M115 64 L122 60 H140", "M109 64 A3 3 0 1 1 115 64 A3 3 0 1 1 109 64", "M115 92 L122 90 H140", "M109 92 A3 3 0 1 1 115 92 A3 3 0 1 1 109 92", "M31 29 L109 11", "M31 79 L109 65"],
        defaultParameters: { closedResistance: 0.02, openResistance: 1e12 }, defaultState: { position: 0 }, primaryParameter: "closedResistance",
        controls: [{ key: "closedResistance", label: "Опір замкненого контакту", unit: "Ω", min: 1e-6, max: 100, step: 0.01, presets: [0.001, 0.01, 0.02, 0.05, 0.1] }],
    },
    {
        kind: "A_ROTARY_SWITCH_1P4T", category: "Електромеханіка", title: "Поворотний перемикач 1P4T", description: "Один загальний контакт і чотири фіксовані положення", referencePrefix: "S",
        width: 140, height: 120, pins: [{ id: "COM", label: "COM", x: 0, y: 60 }, { id: "T1", label: "1", x: 140, y: 20 }, { id: "T2", label: "2", x: 140, y: 40 }, { id: "T3", label: "3", x: 140, y: 70 }, { id: "T4", label: "4", x: 140, y: 100 }],
        paths: ["M0 60 H28", "M28 60 A3 3 0 1 1 34 60 A3 3 0 1 1 28 60", "M108 20 H140", "M102 20 A3 3 0 1 1 108 20 A3 3 0 1 1 102 20", "M108 40 H140", "M102 40 A3 3 0 1 1 108 40 A3 3 0 1 1 102 40", "M108 70 H140", "M102 70 A3 3 0 1 1 108 70 A3 3 0 1 1 102 70", "M108 100 H140", "M102 100 A3 3 0 1 1 108 100 A3 3 0 1 1 102 100", "M34 58.5 L102 21"],
        defaultParameters: { closedResistance: 0.03, openResistance: 1e12 }, defaultState: { position: 0 }, primaryParameter: "closedResistance",
        controls: [{ key: "closedResistance", label: "Опір контакту", unit: "Ω", min: 1e-6, max: 100, step: 0.01, presets: [0.01, 0.03, 0.05, 0.1] }],
    },
    {
        kind: "A_DUAL_COLOR_LED", category: "Індикатори", title: "Двоколірний LED", description: "Червоний і зелений світлодіоди зі спільним катодом", referencePrefix: "LED",
        width: 80, height: 60, pins: [{ id: "R", label: "R", x: 0, y: 20 }, { id: "G", label: "G", x: 0, y: 40 }, { id: "K", label: "K", x: 80, y: 30 }],
        paths: ["M10 6 H62 V54 H10 Z", "M0 20 H20", "M0 40 H20", "M20 13 L36 20 L20 27 Z", "M36 13 V27", "M20 33 L36 40 L20 47 Z", "M36 33 V47", "M36 20 H50 V40 H36", "M50 30 H80", "M43 13 L50 6", "M47 6 H50 V9"],
        defaultParameters: { redForwardVoltage: 1.9, greenForwardVoltage: 2.2, onResistance: 15, maxCurrentPerChannel: 0.03 }, primaryParameter: "maxCurrentPerChannel",
        controls: [
            { key: "redForwardVoltage", label: "Падіння червоного", unit: "В", min: 0.1, max: 10, step: 0.01, presets: [1.7, 1.8, 1.9, 2] },
            { key: "greenForwardVoltage", label: "Падіння зеленого", unit: "В", min: 0.1, max: 10, step: 0.01, presets: [2, 2.1, 2.2, 2.4] },
            { key: "maxCurrentPerChannel", label: "Максимальний струм каналу", unit: "А", min: 0.001, max: 1, step: 0.001, presets: [0.005, 0.01, 0.02, 0.03] },
        ],
    },
    {
        kind: "A_PRESSURE_SENSOR", category: "Датчики", title: "Аналоговий датчик тиску", description: "Ратіометричний вихід 0.5…4.5 В залежно від тиску", referencePrefix: "BP",
        width: 80, height: 60, pins: [{ id: "VCC", label: "VCC", x: 30, y: 0, domain: "power" }, { id: "GND", label: "GND", x: 30, y: 60, domain: "power" }, { id: "OUT", label: "OUT", x: 80, y: 30 }],
        paths: ["M12 10 H64 V50 H12 Z", "M30 0 V10", "M30 50 V60", "M64 30 H80", "M26 30 A12 12 0 1 0 50 30 A12 12 0 1 0 26 30", "M38 30 L45 22"],
        defaultParameters: { pressureKPa: 100, minimumKPa: 0, maximumKPa: 200, lowOutputRatio: 0.1, highOutputRatio: 0.9, outputResistance: 50 }, primaryParameter: "pressureKPa",
        controls: [
            { key: "pressureKPa", label: "Тиск", unit: "кПа", min: -1000, max: 100000, step: 1, presets: [0, 50, 100, 200, 500, 1000] },
            { key: "maximumKPa", label: "Повний діапазон", unit: "кПа", min: 1, max: 100000, step: 1, presets: [100, 200, 500, 1000] },
        ],
    },
    {
        kind: "A_CURRENT_SENSOR", category: "Датчики", title: "Аналоговий датчик струму", description: "Шунтовий/Hall-подібний датчик із ратіометричним виходом", referencePrefix: "BI",
        width: 80, height: 60, pins: [{ id: "IP+", label: "IP+", x: 0, y: 20 }, { id: "IP-", label: "IP−", x: 80, y: 20 }, { id: "VCC", label: "VCC", x: 40, y: 0, domain: "power" }, { id: "GND", label: "GND", x: 40, y: 60, domain: "power" }, { id: "OUT", label: "OUT", x: 80, y: 40 }],
        paths: ["M14 10 H66 V50 H14 Z", "M0 20 H80", "M40 0 V10", "M40 50 V60", "M54 40 H80", "M35 16 L45 20 L35 24 Z", "M32 36 A6 6 0 1 0 44 36 A6 6 0 1 0 32 36", "M44 36 L54 40"],
        defaultParameters: { pathResistance: 0.001, sensitivityVoltsPerAmp: 0.185, zeroCurrentRatio: 0.5, outputResistance: 100 }, primaryParameter: "sensitivityVoltsPerAmp",
        controls: [
            { key: "pathResistance", label: "Опір силового шляху", unit: "Ω", min: 1e-6, max: 10, step: 0.001, presets: [0.0001, 0.001, 0.01, 0.1] },
            { key: "sensitivityVoltsPerAmp", label: "Чутливість", unit: "В/А", min: 0.001, max: 100, step: 0.001, presets: [0.066, 0.1, 0.185, 0.4] },
        ],
    },
    {
        kind: "A_VOLTMETER", category: "Вимірювальні прилади", title: "Цифровий вольтметр", description: "Вимірює різницю потенціалів; підключається паралельно", referencePrefix: "V",
        width: 80, height: 60, pins: [{ id: "+", label: "+", x: 0, y: 30 }, { id: "-", label: "−", x: 80, y: 30 }],
        paths: ["M0 30 H18", "M62 30 H80", "M18 30 A22 22 0 1 0 62 30 A22 22 0 1 0 18 30", "M33 21 L40 39 L47 21"], defaultParameters: { inputResistance: 10000000, range: 20, digits: 4, terminalLayout: "horizontal" }, defaultState: { displayValue: 0 }, primaryParameter: "inputResistance",
        controls: [
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1, max: 1e15, step: 1, presets: [1e6, 10e6, 100e6, 1e9] },
            { key: "range", label: "Діапазон", unit: "В", min: 0.001, max: 1e6, step: 0.1, presets: [0.2, 2, 20, 200, 1000] },
        ],
    },
    {
        kind: "A_AMMETER", category: "Вимірювальні прилади", title: "Цифровий амперметр", description: "Вимірює струм; вмикається послідовно", referencePrefix: "A",
        width: 80, height: 60, pins: [{ id: "+", label: "+", x: 0, y: 30 }, { id: "-", label: "−", x: 80, y: 30 }],
        paths: ["M0 30 H18", "M62 30 H80", "M18 30 A22 22 0 1 0 62 30 A22 22 0 1 0 18 30", "M33 39 L40 21 L47 39", "M35 33 H45"], defaultParameters: { internalResistance: 0.000001, range: 10, digits: 4, terminalLayout: "horizontal" }, defaultState: { displayValue: 0 }, primaryParameter: "internalResistance",
        controls: [
            { key: "internalResistance", label: "Внутрішній опір", unit: "Ω", min: 1e-9, max: 1000, step: 1e-6, presets: [1e-9, 1e-6, 1e-3, 0.01, 0.1] },
            { key: "range", label: "Діапазон", unit: "А", min: 1e-9, max: 1e6, step: 0.001, presets: [0.001, 0.01, 0.1, 1, 10, 100] },
        ],
    },
    {
        kind: "A_FREQUENCY_METER", category: "Вимірювальні прилади", title: "Частотомір", description: "Вимірює частоту за фронтами диференційного сигналу", referencePrefix: "FC",
        width: 80, height: 60, pins: [{ id: "+", label: "+", x: 0, y: 30 }, { id: "-", label: "−", x: 80, y: 30 }],
        paths: ["M0 30 H18", "M62 30 H80", "M18 30 A22 22 0 1 0 62 30 A22 22 0 1 0 18 30", "M28 22 V38 M28 30 H37 M37 22 V38", "M42 26 H51 L42 38 H51"], defaultParameters: { inputResistance: 10000000, thresholdVoltage: 2.5, hysteresis: 0.1, timeoutSeconds: 2, terminalLayout: "horizontal" }, defaultState: { frequencyHz: 0, previousInput: 0, armed: true }, primaryParameter: "thresholdVoltage",
        controls: [
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1, max: 1e15, step: 1, presets: [1e6, 10e6, 100e6, 1e9] },
            { key: "thresholdVoltage", label: "Поріг фронту", unit: "В", min: -1000, max: 1000, step: 0.01, presets: [0, 0.5, 1.2, 2.5, 5] },
            { key: "hysteresis", label: "Гістерезис", unit: "В", min: 0, max: 100, step: 0.01, presets: [0, 0.05, 0.1, 0.5, 1] },
        ],
    },
    {
        kind: "A_OSCILLOSCOPE_2CH", category: "Вимірювальні прилади", title: "Осцилограф 2 канали", description: "Один двоканальний осцилограф із режимами Y/T та X/Y для фігур Лісажу", referencePrefix: "XSC",
        width: 160, height: 120, pins: [
            { id: "A+", label: "A+", x: 40, y: 120 }, { id: "A-", label: "A−", x: 60, y: 120 },
            { id: "B+", label: "B+", x: 100, y: 120 }, { id: "B-", label: "B−", x: 120, y: 120 },
            { id: "EXT+", label: "Ext+", x: 160, y: 60 }, { id: "EXT-", label: "Ext−", x: 160, y: 80 }
        ],
        paths: ["M8 8 H152 V112 H8 Z", "M40 112 V120", "M60 112 V120", "M100 112 V120", "M120 112 V120", "M152 60 H160", "M152 80 H160", "M18 18 H120 V86 H18 Z", "M24 52 Q38 30 52 52 T80 52 T108 52"],
        defaultParameters: { inputResistance: 10000000, mode: "YT", voltsPerDivA: 1, voltsPerDivB: 1, timePerDiv: 0.1, triggerSource: "A", triggerLevel: 0, channelAEnabled: true, channelBEnabled: true },
        defaultState: { lastA: 0, lastB: 0, lastExt: 0 }, primaryParameter: "timePerDiv",
        controls: [
            { key: "inputResistance", label: "Вхідний опір каналів", unit: "Ω", min: 1, max: 1e15, step: 1, presets: [1e6, 10e6, 100e6, 1e9] },
            { key: "voltsPerDivA", label: "Канал A, В/поділку", unit: "В", min: 0.001, max: 1000, step: 0.1, presets: [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50] },
            { key: "voltsPerDivB", label: "Канал B, В/поділку", unit: "В", min: 0.001, max: 1000, step: 0.1, presets: [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50] },
            { key: "timePerDiv", label: "Час/поділку", unit: "с", min: 0.000001, max: 1000, step: 0.001, presets: [0.00001, 0.0001, 0.001, 0.01, 0.1, 0.5, 1] },
            { key: "triggerLevel", label: "Рівень тригера", unit: "В", min: -1000, max: 1000, step: 0.01, presets: [-5, -1, 0, 1, 2.5, 5] },
        ],
    },
    {
        kind: "A_ADUC_ADC_IN", category: "ADuC841", title: "Вхід ADC ADuC841 (AIN)", description: "Передає аналогову напругу на канал AIN0…AIN7 віртуального АЦП ADuC841", referencePrefix: "ADC",
        width: 100, height: 60,
        pins: [{ id: "AIN", label: "AIN", x: 0, y: 30, domain: "analog" }, { id: "GND", label: "GND", x: 50, y: 60, domain: "power" }],
        paths: ["M0 30 H16", "M16 8 H94 V52 H16 Z", "M50 52 V60", "M28 38 H38 V32 H48 V26 H58 V20 H68", "M74 22 V38 L84 30 Z"],
        defaultParameters: { channel: 0, vrefMode: "auto", inputResistance: 10000000 },
        defaultState: { measuredVoltage: 0, adcCode: 0, outOfRange: false, vrefVoltage: 2.5 },
        primaryParameter: "channel",
        controls: [
            { key: "channel", label: "Канал AIN (0…7)", unit: "", min: 0, max: 7, step: 1, presets: [0, 1, 2, 3, 4, 5, 6, 7] },
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1000, max: 1e12, step: 1000, presets: [100000, 1000000, 10000000] },
        ],
    },
    // --- Bench Laboratory Instruments ("Лабораторні прилади") ---
    {
        kind: "A_FUNCTION_GEN", category: "Лабораторні прилади", title: "Функціональний генератор (XFG)",
        description: "Генератор сигналів (синус, трикутник, меандр, пила) із виходами +, COM, −", referencePrefix: "XFG",
        width: 120, height: 80,
        pins: [
            { id: "+", label: "+", x: 120, y: 20 },
            { id: "COM", label: "COM", x: 120, y: 40 },
            { id: "-", label: "−", x: 120, y: 60 },
        ],
        paths: [
            "M8 8 H106 V72 H8 Z",
            "M106 20 H120",
            "M106 40 H120",
            "M106 60 H120",
            "M16 16 H78 V44 H16 Z",
            "M22 30 Q29 18 36 30 T50 30 T64 30",
            "M24 58 A5 5 0 1 0 34 58 A5 5 0 1 0 24 58",
            "M48 58 A5 5 0 1 0 58 58 A5 5 0 1 0 48 58",
            "M88 20 H98 M93 15 V25",
            "M87 40 H99 M90 44 H96",
            "M88 60 H98",
        ],
        defaultParameters: { waveform: "sine", frequency: 1000, amplitude: 5, offset: 0, dutyCycle: 0.5, phaseDeg: 0, outputResistance: 50 },
        defaultState: { instantVoltage: 0 },
        primaryParameter: "frequency",
        controls: [
            { key: "frequency", label: "Частота", unit: "Гц", min: 0.01, max: 10000000, step: 1, presets: [1, 10, 50, 100, 1000, 10000, 100000] },
            { key: "amplitude", label: "Амплітуда", unit: "В", min: 0, max: 1000, step: 0.1, presets: [0.1, 0.5, 1, 2, 5, 10, 12] },
            { key: "offset", label: "Зміщення DC", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [-5, 0, 2.5, 5] },
            { key: "dutyCycle", label: "Заповнення", unit: "%", min: 0.01, max: 0.99, step: 0.01, presets: [0.1, 0.25, 0.5, 0.75, 0.9] },
            { key: "phaseDeg", label: "Фаза", unit: "°", min: -360, max: 360, step: 1 },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0, max: 1e6, step: 1, presets: [0, 50, 600] },
        ],
    },
    {
        kind: "A_MULTIMETER", category: "Лабораторні прилади", title: "Цифровий мультиметр (XMM)",
        description: "Універсальний мультиметр: VDC, VAC, IDC, IAC, опір (OHM) та дБ (DB)", referencePrefix: "XMM",
        width: 120, height: 80,
        pins: [{ id: "+", label: "+", x: 0, y: 40 }, { id: "-", label: "−", x: 120, y: 40 }],
        paths: [
            "M12 8 H108 V72 H12 Z",
            "M0 40 H12",
            "M108 40 H120",
            "M22 16 H98 V38 H22 Z",
            "M50 56 A10 10 0 1 0 70 56 A10 10 0 1 0 50 56",
            "M60 56 L67 49",
            "M22 56 H32 M27 51 V61",
            "M88 56 H98",
        ],
        defaultParameters: { mode: "VDC", inputResistance: 10000000, shuntResistance: 0.01, testCurrent: 0.001, terminalLayout: "horizontal" },
        defaultState: { displayValue: 0, displayUnit: "В", overload: false, rmsAccum: 0, sampleCount: 0, lastMode: "VDC" },
        primaryParameter: "inputResistance",
        controls: [
            { key: "inputResistance", label: "Вхідний опір (V)", unit: "Ω", min: 1, max: 1e15, step: 1, presets: [1e6, 10e6, 100e6, 1e9] },
            { key: "shuntResistance", label: "Опір шунта (I)", unit: "Ω", min: 1e-6, max: 100, step: 0.001, presets: [0.001, 0.01, 0.1, 1] },
            { key: "testCurrent", label: "Тестовий струм (Ω)", unit: "А", min: 1e-6, max: 0.1, step: 0.0001, presets: [0.0001, 0.001, 0.01] },
        ],
    },
    {
        kind: "A_WATTMETER", category: "Лабораторні прилади", title: "Ватметр (XWM)",
        description: "Вимірює активну потужність (Вт) та коефіцієнт потужності (cos φ)", referencePrefix: "XWM",
        width: 120, height: 80,
        pins: [
            { id: "V+", label: "V+", x: 0, y: 20 },
            { id: "V-", label: "V−", x: 0, y: 60 },
            { id: "I+", label: "I+", x: 120, y: 20 },
            { id: "I-", label: "I−", x: 120, y: 60 },
        ],
        paths: [
            "M12 8 H108 V72 H12 Z",
            "M0 20 H12",
            "M0 60 H12",
            "M108 20 H120",
            "M108 60 H120",
            "M24 16 H96 V46 H24 Z",
            "M46 22 L52 40 L60 28 L68 40 L74 22",
            "M26 60 H44",
            "M76 60 H94",
        ],
        defaultParameters: { voltageResistance: 10000000, currentResistance: 0.001 },
        defaultState: { powerW: 0, voltageV: 0, currentA: 0, powerFactor: 1, avgPowerW: 0, vRmsAccum: 0, iRmsAccum: 0, sampleCount: 0 },
        controls: [
            { key: "voltageResistance", label: "Опір кола напруги", unit: "Ω", min: 1e3, max: 1e15, step: 1000, presets: [1e6, 10e6, 100e6] },
            { key: "currentResistance", label: "Опір струмового шунта", unit: "Ω", min: 1e-6, max: 100, step: 0.001, presets: [0.0001, 0.001, 0.01, 0.1] },
        ],
    },
    {
        kind: "A_BODE_PLOTTER", category: "Лабораторні прилади", title: "Графопобудовник АЧХ/ФЧХ (XBP)",
        description: "Аналізатор частотних характеристик (АЧХ у дБ та ФЧХ у градусах) для AC Sweep", referencePrefix: "XBP",
        width: 120, height: 80,
        pins: [
            { id: "IN+", label: "IN+", x: 0, y: 20 },
            { id: "IN-", label: "IN−", x: 0, y: 60 },
            { id: "OUT+", label: "OUT+", x: 120, y: 20 },
            { id: "OUT-", label: "OUT−", x: 120, y: 60 },
        ],
        paths: [
            "M12 8 H108 V72 H12 Z",
            "M0 20 H12",
            "M0 60 H12",
            "M108 20 H120",
            "M108 60 H120",
            "M24 16 H96 V56 H24 Z",
            "M28 50 H92",
            "M28 20 V50",
            "M30 26 H56 Q68 26 76 35 L90 48",
        ],
        defaultParameters: { inputResistance: 10000000, startFreqHz: 10, stopFreqHz: 1000000, pointsPerDecade: 20 },
        defaultState: { lastIn: 0, lastOut: 0, gainDb: 0 },
        controls: [
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1e3, max: 1e15, step: 1000, presets: [1e6, 10e6, 100e6] },
            { key: "startFreqHz", label: "Початкова частота", unit: "Гц", min: 0.01, max: 1e8, step: 1, presets: [1, 10, 100, 1000] },
            { key: "stopFreqHz", label: "Кінцева частота", unit: "Гц", min: 1, max: 1e9, step: 10, presets: [10000, 100000, 1000000, 10000000] },
            { key: "pointsPerDecade", label: "Точок на декаду", unit: "", min: 5, max: 200, step: 5, presets: [10, 20, 40, 50] },
        ],
    },
    {
        kind: "A_VOLTAGE_PROBE", category: "Лабораторні прилади", title: "Щуп напруги",
        description: "Компактний вузловий щуп напруги відносно GND (100 МОм)", referencePrefix: "PRV",
        width: 80, height: 40,
        pins: [{ id: "1", label: "V", x: 0, y: 20 }],
        paths: [
            "M0 20 H14",
            "M8 15 L14 20 L8 25",
            "M14 6 H74 V34 H14 Z",
        ],
        defaultParameters: { inputResistance: 100000000 },
        defaultState: { displayValue: 0 },
        controls: [
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1e6, max: 1e15, step: 1e6, presets: [10e6, 100e6, 1e9] },
        ],
    },
    {
        kind: "A_CURRENT_PROBE", category: "Лабораторні прилади", title: "Щуп струму",
        description: "Компактний послідовний щуп струму (1 мкОм)", referencePrefix: "PRI",
        width: 80, height: 40,
        pins: [{ id: "+", label: "+", x: 0, y: 20 }, { id: "-", label: "−", x: 80, y: 20 }],
        paths: [
            "M0 20 H20",
            "M60 20 H80",
            "M20 6 H60 V34 H20 Z",
            "M28 20 H52",
            "M44 15 L52 20 L44 25",
        ],
        defaultParameters: { internalResistance: 0.000001 },
        defaultState: { displayValue: 0 },
        controls: [
            { key: "internalResistance", label: "Внутрішній опір", unit: "Ω", min: 1e-9, max: 10, step: 1e-6, presets: [1e-9, 1e-6, 1e-3, 0.01] },
        ],
    },
    // --- Active, Mixed-Signal & Power Elements ---
    {
        kind: "A_PWM_SOURCE", category: "Джерела", title: "ШІМ-генератор (PWM)",
        description: "Джерело широтно-імпульсної модуляції з плавним керуванням заповненням", referencePrefix: "PWM",
        width: 60, height: 60,
        pins: [{ id: "+", label: "+", x: 30, y: 0, domain: "power" }, { id: "-", label: "−", x: 30, y: 60, domain: "power" }],
        paths: [
            "M30 0 V14",
            "M30 46 V60",
            "M30 14 A16 16 0 1 0 30 46 A16 16 0 1 0 30 14",
            "M18 35 H21 V24 H29 V35 H34 V24 H37 V35 H42",
            "M20 9 H26",
            "M23 6 V12",
        ],
        defaultParameters: { frequency: 500, dutyCycle: 0.5, highVoltage: 5, lowVoltage: 0 },
        defaultState: { instantVoltage: 0 },
        primaryParameter: "dutyCycle",
        controls: [
            { key: "dutyCycle", label: "Заповнення (PWM)", unit: "%", min: 0.01, max: 0.99, step: 0.01, presets: [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95] },
            { key: "frequency", label: "Частота", unit: "Гц", min: 0.1, max: 10000000, step: 1, presets: [50, 100, 500, 1000, 10000, 50000] },
            { key: "highVoltage", label: "Високий рівень", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [3.3, 5, 12, 24] },
            { key: "lowVoltage", label: "Низький рівень", unit: "В", min: -1000, max: 1000, step: 0.1, presets: [-12, -5, 0] },
        ],
    },
    {
        kind: "A_VCVS", category: "Аналогові", title: "Джерело напруги кероване напругою (VCVS)",
        description: "Лінійне залежне джерело V(OUT+ − OUT−) = A · V(IN+ − IN−)", referencePrefix: "E",
        width: 80, height: 60,
        pins: [
            { id: "IN+", label: "IN+", x: 0, y: 10 },
            { id: "IN-", label: "IN−", x: 0, y: 50 },
            { id: "OUT+", label: "OUT+", x: 80, y: 10 },
            { id: "OUT-", label: "OUT−", x: 80, y: 50 },
        ],
        paths: [
            "M0 10 H18",
            "M0 50 H18",
            "M11 18 H17 M14 15 V21",
            "M11 42 H17",
            "M24 30 H32",
            "M52 14 L68 30 L52 46 L36 30 Z",
            "M52 14 V10 H80",
            "M52 46 V50 H80",
            "M49 24 H55 M52 21 V27",
            "M49 37 H55",
        ],
        defaultParameters: { gain: 2, inputResistance: 1e9 },
        primaryParameter: "gain",
        controls: [
            { key: "gain", label: "Підсилення (V/V)", unit: "", min: -1e6, max: 1e6, step: 0.1, presets: [-10, -1, 0.5, 1, 2, 5, 10, 100] },
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1, max: 1e15, step: 1000, presets: [1e6, 10e6, 1e9, 1e12] },
        ],
    },
    {
        kind: "A_VCCS", category: "Аналогові", title: "Джерело струму кероване напругою (VCCS)",
        description: "Лінійне залежне джерело струму I(OUT+→OUT−) = gm · V(IN+ − IN−)", referencePrefix: "G",
        width: 80, height: 60,
        pins: [
            { id: "IN+", label: "IN+", x: 0, y: 10 },
            { id: "IN-", label: "IN−", x: 0, y: 50 },
            { id: "OUT+", label: "OUT+", x: 80, y: 10 },
            { id: "OUT-", label: "OUT−", x: 80, y: 50 },
        ],
        paths: [
            "M0 10 H18",
            "M0 50 H18",
            "M11 18 H17 M14 15 V21",
            "M11 42 H17",
            "M24 30 H32",
            "M52 14 L68 30 L52 46 L36 30 Z",
            "M52 14 V10 H80",
            "M52 46 V50 H80",
            "M52 20 V40",
            "M48 34 L52 40 L56 34",
        ],
        defaultParameters: { transconductance: 0.01, inputResistance: 1e9 },
        primaryParameter: "transconductance",
        controls: [
            { key: "transconductance", label: "Крутизна gm", unit: "См", min: -1000, max: 1000, step: 0.001, presets: [0.0001, 0.001, 0.005, 0.01, 0.05, 0.1, 1] },
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1, max: 1e15, step: 1000, presets: [1e6, 10e6, 1e9, 1e12] },
        ],
    },
    {
        kind: "A_INSTRUMENTATION_AMP", category: "Аналогові", title: "Інструментальний підсилювач (INA)",
        description: "Точний диференційний підсилювач V(OUT) = V(REF) + G · (V(IN+) − V(IN−))", referencePrefix: "INA",
        width: 80, height: 60,
        pins: [
            { id: "IN+", label: "+", x: 0, y: 20 },
            { id: "IN-", label: "−", x: 0, y: 40 },
            { id: "REF", label: "REF", x: 40, y: 60 },
            { id: "OUT", label: "OUT", x: 80, y: 30 },
        ],
        paths: [
            "M16 6 V54 L64 30 Z",
            "M0 20 H16",
            "M0 40 H16",
            "M64 30 H80",
            "M40 60 V42",
            "M21 20 H29 M25 16 V24",
            "M21 40 H29",
            "M35 26 H45",
            "M35 34 H45",
        ],
        defaultParameters: { gain: 10, supplyPos: 12, supplyNeg: -12, inputResistance: 1e9, outputResistance: 50 },
        primaryParameter: "gain",
        controls: [
            { key: "gain", label: "Підсилення G", unit: "", min: 0.1, max: 10000, step: 1, presets: [1, 2, 5, 10, 20, 50, 100, 500, 1000] },
            { key: "supplyPos", label: "Верхня шина (+V)", unit: "В", min: 0, max: 1000, step: 0.5, presets: [3.3, 5, 12, 15, 24] },
            { key: "supplyNeg", label: "Нижня шина (−V)", unit: "В", min: -1000, max: 0, step: 0.5, presets: [-24, -15, -12, -5, 0] },
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1e3, max: 1e15, step: 1000, presets: [1e6, 1e9, 1e12] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0, max: 1e6, step: 1, presets: [0, 10, 50, 100] },
        ],
    },
    {
        kind: "A_SCHMITT_TRIGGER", category: "Аналогові", title: "Тригер Шмітта (аналог→цифра)",
        description: "Гістерезисний формувач імпульсів із порогами V_TH+ та V_TH−", referencePrefix: "ST",
        width: 80, height: 60,
        pins: [
            { id: "IN", label: "IN", x: 0, y: 30 },
            { id: "OUT", label: "OUT", x: 80, y: 30 },
            { id: "GND", label: "GND", x: 40, y: 60, domain: "power" },
        ],
        paths: [
            "M16 6 V54 L64 30 Z",
            "M0 30 H16",
            "M64 30 H80",
            "M40 42 V60",
            "M24 36 H36 L40 24 H46",
            "M28 36 L32 24 H44",
        ],
        defaultParameters: { vHigh: 5, vLow: 0, upperThreshold: 3.0, lowerThreshold: 1.5, inverting: false, outputResistance: 50 },
        defaultState: { high: false },
        primaryParameter: "upperThreshold",
        controls: [
            { key: "upperThreshold", label: "Верхній поріг (V_T+)", unit: "В", min: -100, max: 100, step: 0.1, presets: [1.7, 2.5, 3.0, 3.3, 4.0] },
            { key: "lowerThreshold", label: "Нижній поріг (V_T−)", unit: "В", min: -100, max: 100, step: 0.1, presets: [0.8, 1.0, 1.5, 2.0] },
            { key: "vHigh", label: "Високий рівень", unit: "В", min: -100, max: 100, step: 0.1, presets: [3.3, 5, 12] },
            { key: "vLow", label: "Низький рівень", unit: "В", min: -100, max: 100, step: 0.1, presets: [-5, 0] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0.01, max: 1e6, step: 1, presets: [10, 50, 100] },
        ],
    },
    {
        kind: "A_DAC_8BIT", category: "ADuC841", title: "8-бітний ЦАП (DAC)",
        description: "Перетворює 8-бітний двійковий код D0…D7 у напругу VOUT = (code / 255) · Vref", referencePrefix: "DAC",
        width: 100, height: 180,
        pins: [
            { id: "D0", label: "D0", x: 0, y: 20 },
            { id: "D1", label: "D1", x: 0, y: 40 },
            { id: "D2", label: "D2", x: 0, y: 60 },
            { id: "D3", label: "D3", x: 0, y: 80 },
            { id: "D4", label: "D4", x: 0, y: 100 },
            { id: "D5", label: "D5", x: 0, y: 120 },
            { id: "D6", label: "D6", x: 0, y: 140 },
            { id: "D7", label: "D7", x: 0, y: 160 },
            { id: "VOUT", label: "VOUT", x: 100, y: 70 },
            { id: "GND", label: "GND", x: 100, y: 110, domain: "power" },
        ],
        paths: [
            "M16 10 H84 V170 H16 Z",
            "M0 20 H16", "M0 40 H16", "M0 60 H16", "M0 80 H16",
            "M0 100 H16", "M0 120 H16", "M0 140 H16", "M0 160 H16",
            "M84 70 H100", "M84 110 H100",
            "M28 118 H38 V104 H48 V90 H58 V76 H70",
            "M32 56 Q50 36 68 56",
        ],
        defaultParameters: { vref: 5.0, outputResistance: 50, inputThreshold: 2.5 },
        defaultState: { code: 0, outputVoltage: 0 },
        primaryParameter: "vref",
        controls: [
            { key: "vref", label: "Опорна напруга Vref", unit: "В", min: 0.1, max: 100, step: 0.1, presets: [2.5, 3.3, 4.096, 5.0, 10.0] },
            { key: "outputResistance", label: "Вихідний опір", unit: "Ω", min: 0.1, max: 1e6, step: 1, presets: [10, 50, 100, 1000] },
            { key: "inputThreshold", label: "Поріг логіки D0…D7", unit: "В", min: 0.1, max: 50, step: 0.1, presets: [1.5, 2.0, 2.5] },
        ],
    },
    {
        kind: "A_ADC_8BIT", category: "ADuC841", title: "8-бітний АЦП (Flash ADC)",
        description: "Квантує вхідну напругу VIN (0…Vref) у 8-бітний код на виходах D0…D7", referencePrefix: "FADC",
        width: 100, height: 180,
        pins: [
            { id: "VIN", label: "VIN", x: 0, y: 70 },
            { id: "GND", label: "GND", x: 0, y: 110, domain: "power" },
            { id: "D0", label: "D0", x: 100, y: 20 },
            { id: "D1", label: "D1", x: 100, y: 40 },
            { id: "D2", label: "D2", x: 100, y: 60 },
            { id: "D3", label: "D3", x: 100, y: 80 },
            { id: "D4", label: "D4", x: 100, y: 100 },
            { id: "D5", label: "D5", x: 100, y: 120 },
            { id: "D6", label: "D6", x: 100, y: 140 },
            { id: "D7", label: "D7", x: 100, y: 160 },
        ],
        paths: [
            "M16 10 H84 V170 H16 Z",
            "M0 70 H16", "M0 110 H16",
            "M84 20 H100", "M84 40 H100", "M84 60 H100", "M84 80 H100",
            "M84 100 H100", "M84 120 H100", "M84 140 H100", "M84 160 H100",
            "M30 56 Q48 36 66 56",
            "M30 118 H40 V104 H50 V90 H60 V76 H70",
        ],
        defaultParameters: { vref: 5.0, inputResistance: 10000000, outputHighVoltage: 5.0, outputLowVoltage: 0.0, outputResistance: 50 },
        defaultState: { code: 0, measuredVoltage: 0 },
        primaryParameter: "vref",
        controls: [
            { key: "vref", label: "Опорна напруга Vref", unit: "В", min: 0.1, max: 100, step: 0.1, presets: [2.5, 3.3, 4.096, 5.0, 10.0] },
            { key: "inputResistance", label: "Вхідний опір", unit: "Ω", min: 1000, max: 1e12, step: 1000, presets: [100000, 1000000, 10000000] },
            { key: "outputHighVoltage", label: "Високий рівень D0…D7", unit: "В", min: 0.5, max: 24, step: 0.1, presets: [3.3, 5.0] },
        ],
    },
    {
        kind: "A_BRIDGE_H", category: "Електромеханіка", title: "H-міст драйвер двигуна (L298N/L293D)",
        description: "Драйвер реверсу й гальмування двигуна постійного струму (FWD / REV / BRAKE / COAST)", referencePrefix: "DRV",
        width: 120, height: 100,
        pins: [
            { id: "IN1", label: "IN1", x: 0, y: 20 },
            { id: "IN2", label: "IN2", x: 0, y: 50 },
            { id: "EN", label: "EN", x: 0, y: 80 },
            { id: "VCC", label: "VCC", x: 60, y: 0, domain: "power" },
            { id: "GND", label: "GND", x: 60, y: 100, domain: "power" },
            { id: "OUT1", label: "OUT1", x: 120, y: 30 },
            { id: "OUT2", label: "OUT2", x: 120, y: 70 },
        ],
        paths: [
            "M18 12 H102 V88 H18 Z",
            "M0 20 H18", "M0 50 H18", "M0 80 H18",
            "M60 0 V12", "M60 88 V100",
            "M102 30 H120", "M102 70 H120",
            "M40 24 V76",
            "M80 24 V76",
            "M40 50 H52",
            "M68 50 H80",
            "M52 50 A8 8 0 1 0 68 50 A8 8 0 1 0 52 50",
        ],
        defaultParameters: { onResistance: 0.6, offResistance: 10000000, vDrop: 0.7, logicThreshold: 2.0, maxCurrent: 2.0 },
        defaultState: { mode: "COAST", outputCurrent: 0 },
        primaryParameter: "maxCurrent",
        controls: [
            { key: "onResistance", label: "Опір відкритого ключа", unit: "Ω", min: 0.01, max: 1000, step: 0.05, presets: [0.1, 0.3, 0.6, 1.0, 2.0] },
            { key: "vDrop", label: "Падіння на ключі", unit: "В", min: 0, max: 5, step: 0.1, presets: [0, 0.2, 0.7, 1.2, 1.4] },
            { key: "logicThreshold", label: "Поріг логіки IN/EN", unit: "В", min: 0.5, max: 15, step: 0.1, presets: [1.5, 2.0, 2.5, 3.3] },
            { key: "maxCurrent", label: "Максимальний струм", unit: "А", min: 0.1, max: 100, step: 0.1, presets: [0.6, 1.0, 2.0, 4.0, 10.0] },
        ],
    },
];
const ANALOG_BY_KIND = new Map(ANALOG_COMPONENTS.map((item) => [item.kind, item]));
export function getAnalogComponentModelKinds() {
    return ANALOG_COMPONENTS.filter((item) => (item.models?.length ?? 0) > 0).map((item) => item.kind);
}
export function registerCatalogModels(catalog) {
    for (const [kind, models] of Object.entries(catalog)) {
        const definition = ANALOG_BY_KIND.get(kind);
        if (!definition || !Array.isArray(models) || !models.length)
            continue;
        const existing = definition.models ?? [];
        const byId = new Map(existing.map((item) => [item.id, item]));
        for (const model of models) {
            if (!model || typeof model.id !== "string" || !model.id)
                continue;
            if (!byId.has(model.id)) {
                byId.set(model.id, { ...model, parameters: { ...model.parameters } });
            }
            else {
                const prev = byId.get(model.id);
                byId.set(model.id, {
                    ...prev,
                    manufacturer: prev.manufacturer ?? model.manufacturer,
                    package: prev.package ?? model.package,
                    description: prev.description ?? model.description,
                    parameters: { ...model.parameters, ...prev.parameters },
                });
            }
        }
        definition.models = [...byId.values()];
    }
}
export function isAnalogKind(kind) {
    return ANALOG_BY_KIND.has(kind);
}
export function getAnalogDefinition(kind) {
    return ANALOG_BY_KIND.get(kind);
}
export function getAnalogPins(kind, component) {
    const definition = getAnalogDefinition(kind);
    if (!definition)
        return [];
    const meter = kind === "A_VOLTMETER" || kind === "A_AMMETER" || kind === "A_FREQUENCY_METER" || kind === "A_MULTIMETER";
    const layout = meter ? String(component?.props.terminalLayout ?? "horizontal") : "horizontal";
    return definition.pins.map((pin) => {
        let x = pin.x;
        let y = pin.y;
        if (meter && pin.id === "+") {
            if (layout === "vertical") {
                x = definition.width / 2;
                y = 0;
            }
            if (layout === "diagonal") {
                x = 10;
                y = 10;
            }
        }
        if (meter && pin.id === "-") {
            if (layout === "vertical") {
                x = definition.width / 2;
                y = definition.height;
            }
            if (layout === "diagonal") {
                x = definition.width - 10;
                y = definition.height - 10;
            }
        }
        return { id: pin.id, label: pin.label, direction: "passive", domain: pin.domain ?? "analog", x, y };
    });
}
export function getAnalogDefaults(kind) {
    const definition = getAnalogDefinition(kind);
    if (!definition)
        return undefined;
    return {
        label: definition.referencePrefix,
        props: { ...definition.defaultParameters },
        state: { ...(definition.defaultState ?? {}) },
    };
}
export function analogReferencePrefix(kind) {
    return getAnalogDefinition(kind)?.referencePrefix ?? null;
}
export function formatEngineering(value, unit = "") {
    if (!Number.isFinite(value))
        return `—${unit}`;
    if (unit === "%") {
        const percent = value * 100;
        const absPercent = Math.abs(percent);
        const decimals = absPercent >= 100 ? 0 : absPercent >= 10 ? 1 : 2;
        return `${Number(percent.toFixed(decimals))}%`;
    }
    if (value === 0)
        return `0${unit}`;
    const abs = Math.abs(value);
    const prefixes = [
        [1e12, "T"], [1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"],
    ];
    const [scale, prefix] = prefixes.find(([threshold]) => abs >= threshold) ?? [1e-15, "f"];
    const scaled = value / scale;
    const decimals = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
    return `${Number(scaled.toFixed(decimals))}${prefix}${unit}`;
}
function resolveMultimeterMode(props) {
    const raw = String(props.mode ?? "VDC").trim().toUpperCase();
    const coupling = String(props.coupling ?? "DC").trim().toUpperCase() === "AC" ? "AC" : "DC";
    if (raw === "VDC" || raw === "VAC" || raw === "IDC" || raw === "IAC" || raw === "OHM" || raw === "DB")
        return raw;
    if (raw === "A" || raw === "I")
        return coupling === "AC" ? "IAC" : "IDC";
    if (raw === "OHMS" || raw === "Ω")
        return "OHM";
    if (raw === "DBU" || raw === "DBM")
        return "DB";
    return coupling === "AC" ? "VAC" : "VDC";
}
export function formatAnalogPrimaryValue(component) {
    if (component.kind === "A_ADUC_ADC_IN") {
        const channel = Number(component.props.channel ?? 0);
        return Number.isFinite(channel) ? `AIN${Math.round(channel)}` : "AIN?";
    }
    if (component.kind === "A_MULTIMETER") {
        return resolveMultimeterMode(component.props);
    }
    if (component.kind === "A_FUNCTION_GEN") {
        const wave = String(component.props.waveform ?? "sine").toUpperCase().slice(0, 3);
        const freq = formatEngineering(Number(component.props.frequency ?? 1000), "Гц");
        return `${wave} ${freq}`;
    }
    const definition = getAnalogDefinition(component.kind);
    if (definition?.models?.length && typeof component.props.model === "string")
        return String(component.props.model);
    if (!definition?.primaryParameter)
        return "";
    const control = definition.controls?.find((item) => item.key === definition.primaryParameter);
    const value = Number(component.props[definition.primaryParameter]);
    return formatEngineering(value, control?.unit ?? "");
}
const NONLINEAR_ANALOG_KINDS = new Set([
    "A_VARISTOR",
    "A_TVS_DIODE",
    "A_VARACTOR",
    "A_DIODE",
    "A_SCHOTTKY_DIODE",
    "A_LED",
    "A_IR_LED",
    "A_LASER_DIODE",
    "A_ZENER_DIODE",
    "A_BRIDGE_RECTIFIER",
    "A_DIAC",
    "A_SCR",
    "A_TRIAC",
    "A_NPN",
    "A_DARLINGTON_NPN",
    "A_PNP",
    "A_DARLINGTON_PNP",
    "A_NMOS",
    "A_PMOS",
    "A_IGBT_N",
    "A_NJFET",
    "A_PJFET",
    "A_PHOTOTRANSISTOR",
    "A_PHOTO_DARLINGTON",
    "A_OPTOCOUPLER",
    "A_OP_AMP",
    "A_COMPARATOR",
    "A_INSTRUMENTATION_AMP",
    "A_SCHMITT_TRIGGER",
    "A_DAC_8BIT",
    "A_ADC_8BIT",
    "A_BRIDGE_H",
    "A_VREG_FIXED",
    "A_LM317",
    "A_TIMER_555",
    "A_ANALOG_SWITCH",
    "A_HALL_SENSOR",
    "A_PRESSURE_SENSOR",
    "A_CURRENT_SENSOR",
    "A_DUAL_COLOR_LED",
    "A_RGB_LED",
    "A_RELAY",
    "A_RELAY_SPDT",
]);
function isNonlinearAnalogKind(kind) {
    return NONLINEAR_ANALOG_KINDS.has(kind);
}
const CONTINUOUS_ANALOG_KINDS = new Set([
    "A_VAC",
    "A_PULSE_VOLTAGE_SOURCE",
    "A_FUNCTION_GEN",
    "A_PWM_SOURCE",
    "A_MICROPHONE",
    "A_CAPACITOR",
    "A_ELECTROLYTIC_CAPACITOR",
    "A_VARIABLE_CAPACITOR",
    "A_VARACTOR",
    "A_INDUCTOR",
    "A_VARIABLE_INDUCTOR",
    "A_CRYSTAL",
    "A_FERRITE_BEAD",
    "A_DC_MOTOR",
    "A_DC_FAN",
    "A_SOLENOID",
    "A_HEATER",
    "A_PIEZO",
    "A_TIMER_555",
    "A_FREQUENCY_METER",
    "A_OSCILLOSCOPE_2CH",
    "A_MULTIMETER",
    "A_WATTMETER",
    "A_BODE_PLOTTER",
    "A_VOLTAGE_PROBE",
    "A_CURRENT_PROBE",
    "A_ADUC_ADC_IN",
]);
export function circuitNeedsContinuousAnalogStep(circuit) {
    return circuit.components.some((component) => CONTINUOUS_ANALOG_KINDS.has(component.kind));
}
function isDigitalOutputPin(component, pinId, project) {
    if (isAnalogKind(component.kind))
        return false;
    switch (component.kind) {
        case "SWITCH":
        case "BUTTON":
        case "CLOCK":
        case "CONST0":
        case "CONST1":
        case "PORT_IN":
        case "ADUC_OUT":
        case "AND":
        case "OR":
        case "NAND":
        case "NOR":
        case "XOR":
        case "XNOR":
        case "NOT":
        case "BUFFER":
        case "TRISTATE":
        case "MUX4":
            return pinId === "out";
        case "DIP4":
        case "COUNTER4":
            return pinId === "q0" || pinId === "q1" || pinId === "q2" || pinId === "q3";
        case "DECODER2TO4":
            return pinId === "y0" || pinId === "y1" || pinId === "y2" || pinId === "y3";
        case "FULL_ADDER":
            return pinId === "sum" || pinId === "cout";
        case "DFF":
        case "SR_LATCH":
        case "JK_FF":
        case "T_FF":
            return pinId === "q" || pinId === "nq";
        case "SHIFT_REG8":
            return /^q[0-7]$/.test(pinId) || pinId === "q7s";
        case "COMPARATOR_4BIT":
            return pinId === "gt" || pinId === "eq" || pinId === "lt";
        case "ADDER_4BIT":
            return pinId === "s0" || pinId === "s1" || pinId === "s2" || pinId === "s3" || pinId === "cout";
        case "BCD_TO_7SEG":
            return pinId === "a" || pinId === "b" || pinId === "c" || pinId === "d" || pinId === "e" || pinId === "f" || pinId === "g";
        case "CUSTOM": {
            const sub = component.subcircuitId ? project.circuits[component.subcircuitId] : undefined;
            if (!sub)
                return /^out\d+$/.test(pinId);
            const count = sub.components.filter((item) => item.kind === "PORT_OUT").length;
            const match = /^out(\d+)$/.exec(pinId);
            return Boolean(match && Number(match[1]) < count);
        }
        default:
            return false;
    }
}
class UnionFind {
    constructor() {
        this.parent = new Map();
    }
    add(value) { if (!this.parent.has(value))
        this.parent.set(value, value); }
    find(value) {
        this.add(value);
        const parent = this.parent.get(value);
        if (parent === value)
            return value;
        const root = this.find(parent);
        this.parent.set(value, root);
        return root;
    }
    union(a, b) {
        const ra = this.find(a);
        const rb = this.find(b);
        if (ra !== rb)
            this.parent.set(rb, ra);
    }
}
function acSourceVoltage(component, time) {
    const amplitude = Math.max(0, safeFinite(component.props.amplitude, 5));
    const frequency = Math.max(0, safeFinite(component.props.frequency, 50));
    const offset = safeFinite(component.props.offset, 0);
    const phase = safeFinite(component.props.phaseDeg, 0) * Math.PI / 180;
    return offset + amplitude * Math.sin(2 * Math.PI * frequency * time + phase);
}
function pulseSourceVoltage(component, time) {
    const frequency = posValue(component.props.frequency, 1000, 1e-9);
    const duty = clampFinite(safeFinite(component.props.dutyCycle, 0.5), 0.001, 0.999);
    const delay = Math.max(0, safeFinite(component.props.delaySeconds, 0));
    const lowV = safeFinite(component.props.lowVoltage, 0);
    const highV = safeFinite(component.props.highVoltage, 5);
    if (time < delay)
        return lowV;
    const localTime = Math.max(0, time - delay);
    const phase = (localTime * frequency) % 1;
    return phase < duty ? highV : lowV;
}
function pwmSourceVoltage(component, time) {
    const frequency = posValue(component.props.frequency, 500, 1e-9);
    const duty = clampFinite(safeFinite(component.props.dutyCycle, 0.5), 0.01, 0.99);
    const lowV = safeFinite(component.props.lowVoltage, 0);
    const highV = safeFinite(component.props.highVoltage, 5);
    const rawPhase = (time * frequency) % 1;
    const phase = rawPhase < 0 ? rawPhase + 1 : rawPhase;
    return phase < duty ? highV : lowV;
}
function functionGenVoltage(component, time) {
    const amplitude = Math.max(0, safeFinite(component.props.amplitude, 5));
    const frequency = Math.max(0, safeFinite(component.props.frequency, 1000));
    const offset = safeFinite(component.props.offset, 0);
    const duty = clampFinite(safeFinite(component.props.dutyCycle, 0.5), 0.01, 0.99);
    const phaseCycles = safeFinite(component.props.phaseDeg, 0) / 360;
    const rawPhase = (time * frequency + phaseCycles) % 1;
    const phase = rawPhase < 0 ? rawPhase + 1 : rawPhase;
    const waveform = String(component.props.waveform ?? "sine").toLowerCase();
    if (waveform === "square") {
        return offset + (phase < duty ? amplitude : -amplitude);
    }
    if (waveform === "triangle") {
        const unit = phase < duty
            ? -1 + 2 * (phase / duty)
            : 1 - 2 * ((phase - duty) / (1 - duty));
        return offset + amplitude * unit;
    }
    if (waveform === "sawtooth") {
        return offset + amplitude * (2 * phase - 1);
    }
    return offset + amplitude * Math.sin(2 * Math.PI * phase);
}
function evalSchmittHigh(component, vIn) {
    const low = Math.min(safeFinite(component.props.lowerThreshold, 1.5), safeFinite(component.props.upperThreshold, 3.0));
    const high = Math.max(safeFinite(component.props.lowerThreshold, 1.5), safeFinite(component.props.upperThreshold, 3.0));
    const inverting = component.props.inverting === true;
    const prevOutHigh = component.state.high === true;
    const prevInputAbove = inverting ? !prevOutHigh : prevOutHigh;
    let nextInputAbove = prevInputAbove;
    if (vIn >= high)
        nextInputAbove = true;
    else if (vIn <= low)
        nextInputAbove = false;
    return inverting ? !nextInputAbove : nextInputAbove;
}
function readHybridLogicBit(component, pinId, threshold, nodeOf, voltageOf, digitalBitByNode, gndVoltage) {
    const node = nodeOf(component, pinId);
    const direct = digitalBitByNode.get(node);
    if (direct === 0 || direct === 1)
        return direct;
    return (voltageOf(pinId) - gndVoltage) >= threshold ? 1 : 0;
}
function readDac8Code(component, nodeOf, voltageOf, digitalBitByNode, gndVoltage) {
    const threshold = safeFinite(component.props.inputThreshold, 2.5);
    let code = 0;
    for (let bit = 0; bit < 8; bit += 1) {
        if (readHybridLogicBit(component, `D${bit}`, threshold, nodeOf, voltageOf, digitalBitByNode, gndVoltage) === 1) {
            code |= (1 << bit);
        }
    }
    return code;
}
function readBridgeHState(component, nodeOf, voltageOf, digitalBitByNode, gndVoltage) {
    const threshold = safeFinite(component.props.logicThreshold, 2.0);
    const in1 = readHybridLogicBit(component, "IN1", threshold, nodeOf, voltageOf, digitalBitByNode, gndVoltage) === 1;
    const in2 = readHybridLogicBit(component, "IN2", threshold, nodeOf, voltageOf, digitalBitByNode, gndVoltage) === 1;
    const en = readHybridLogicBit(component, "EN", threshold, nodeOf, voltageOf, digitalBitByNode, gndVoltage) === 1;
    const mode = !en ? "COAST" : in1 && !in2 ? "FWD" : !in1 && in2 ? "REV" : "BRAKE";
    return { in1, in2, en, mode };
}
function idealVoltageSourceValue(component, time) {
    switch (component.kind) {
        case "A_VDC": return clampFinite(safeFinite(component.props.voltage, 5), -1e15, 1e15);
        case "A_BATTERY": return clampFinite(safeFinite(component.props.voltage, 9), -1e15, 1e15);
        case "A_VAC": return acSourceVoltage(component, time);
        case "A_PULSE_VOLTAGE_SOURCE": return pulseSourceVoltage(component, time);
        case "A_PWM_SOURCE": return pwmSourceVoltage(component, time);
        default: return 0;
    }
}
const STRICTLY_POSITIVE_PROPS = [
    "resistance",
    "capacitance",
    "inductance",
    "turnsRatio",
    "inputResistance",
    "internalResistance",
    "windingResistance",
    "coilResistance",
    "impedance",
    "resistanceAt25C",
    "seriesResistance",
    "pathResistance",
    "zeroBiasCapacitance",
    "motionalCapacitance",
    "motionalInductance",
    "parallelCapacitance",
];
const FINITE_ONLY_PROPS = [
    "voltage",
    "amplitude",
    "lowVoltage",
    "highVoltage",
    "offset",
    "phaseDeg",
    "current",
    "frequency",
    "position",
    "dutyCycle",
    "delaySeconds",
];
function validateAnalogParameters(analogComponents, warnings) {
    for (const component of analogComponents) {
        const label = component.label || component.kind;
        for (const key of STRICTLY_POSITIVE_PROPS) {
            if (!(key in component.props))
                continue;
            const raw = component.props[key];
            const numeric = raw === "" || raw === null || raw === undefined ? NaN : Number(raw);
            if (!Number.isFinite(numeric) || numeric <= 0) {
                warnings.push(`${label}: некоректне значення параметра «${key}» (${String(raw)}); застосовано безпечне значення.`);
            }
        }
        for (const key of FINITE_ONLY_PROPS) {
            if (!(key in component.props))
                continue;
            const raw = component.props[key];
            const numeric = raw === "" || raw === null || raw === undefined ? NaN : Number(raw);
            if (!Number.isFinite(numeric)) {
                warnings.push(`${label}: некоректне числове значення параметра «${key}» (${String(raw)}); застосовано безпечне значення.`);
                continue;
            }
            if (key === "frequency") {
                if ((component.kind === "A_PULSE_VOLTAGE_SOURCE" || component.kind === "A_PWM_SOURCE") && numeric <= 0) {
                    warnings.push(`${label}: частота імпульсного джерела має бути додатною (${String(raw)}); застосовано безпечне значення.`);
                }
                else if (numeric < 0) {
                    warnings.push(`${label}: від’ємна частота (${String(raw)}) неприпустима; застосовано безпечне значення.`);
                }
            }
            else if (key === "amplitude" && numeric < 0) {
                warnings.push(`${label}: від’ємна амплітуда (${String(raw)}) неприпустима; застосовано безпечне значення.`);
            }
            else if (key === "position" && (numeric < 0 || numeric > 1)) {
                warnings.push(`${label}: положення повзунка (${String(raw)}) поза діапазоном 0…1; значення обмежено.`);
            }
            else if (key === "dutyCycle" && (numeric <= 0 || numeric >= 1)) {
                warnings.push(`${label}: коефіцієнт заповнення (${String(raw)}) поза діапазоном (0…1); значення обмежено.`);
            }
        }
    }
}
function checkVoltageSourceConflicts(analogComponents, nodeOf, time, errors) {
    const directPairs = new Map();
    const potParent = new Map();
    const potOffset = new Map();
    const findPot = (x) => {
        if (!potParent.has(x)) {
            potParent.set(x, x);
            potOffset.set(x, 0);
            return { root: x, diff: 0 };
        }
        const parent = potParent.get(x);
        if (parent === x)
            return { root: x, diff: 0 };
        const result = findPot(parent);
        const diff = (potOffset.get(x) ?? 0) + result.diff;
        potParent.set(x, result.root);
        potOffset.set(x, diff);
        return { root: result.root, diff };
    };
    for (const component of analogComponents) {
        if (component.kind !== "A_VDC" &&
            component.kind !== "A_BATTERY" &&
            component.kind !== "A_VAC" &&
            component.kind !== "A_PULSE_VOLTAGE_SOURCE" &&
            component.kind !== "A_PWM_SOURCE") {
            continue;
        }
        const label = component.label || component.kind;
        const voltage = idealVoltageSourceValue(component, time);
        const nPlus = nodeOf(component, "+");
        const nMinus = nodeOf(component, "-");
        if (nPlus === nMinus) {
            const hasAcAmplitude = component.kind === "A_VAC" && Math.abs(safeFinite(component.props.amplitude, 5)) > 1e-6;
            const hasPulseSwing = (component.kind === "A_PULSE_VOLTAGE_SOURCE" || component.kind === "A_PWM_SOURCE") &&
                Math.abs(safeFinite(component.props.highVoltage, 5) - safeFinite(component.props.lowVoltage, 0)) > 1e-6;
            if (Math.abs(voltage) > 1e-6 || hasAcAmplitude || hasPulseSwing) {
                errors.push(`Коротке замикання джерела ${label}: контакти + та − з’єднані напряму.`);
            }
            continue;
        }
        const lo = Math.min(nPlus, nMinus);
        const hi = Math.max(nPlus, nMinus);
        const pairKey = `${lo}:${hi}`;
        const signedV = nPlus === hi ? voltage : -voltage;
        let parallelConflict = false;
        const existing = directPairs.get(pairKey);
        if (existing) {
            if (Math.abs(existing.signedV - signedV) > 1e-3) {
                errors.push(`Конфлікт джерел напруги ${existing.label} та ${label}, увімкнених паралельно з різними напругами.`);
                parallelConflict = true;
            }
        }
        else {
            directPairs.set(pairKey, { label, signedV });
        }
        const rootPlus = findPot(nPlus);
        const rootMinus = findPot(nMinus);
        if (rootPlus.root === rootMinus.root) {
            const expected = rootPlus.diff - rootMinus.diff;
            if (!parallelConflict && Math.abs(expected - voltage) > 1e-3) {
                errors.push(`Конфлікт ідеальних джерел напруги у замкненому контурі (${label}).`);
            }
        }
        else {
            potParent.set(rootPlus.root, rootMinus.root);
            potOffset.set(rootPlus.root, voltage - rootPlus.diff + rootMinus.diff);
        }
    }
}
function checkFloatingIslands(analogComponents, nodeOf, nodeOfKey, pinConnected, digitalDrivers, digitalPinValues, warnings) {
    const adj = new Map();
    const link = (a, b) => {
        if (a === b)
            return;
        let listA = adj.get(a);
        if (!listA) {
            listA = [];
            adj.set(a, listA);
        }
        listA.push(b);
        let listB = adj.get(b);
        if (!listB) {
            listB = [];
            adj.set(b, listB);
        }
        listB.push(a);
    };
    for (const driver of digitalDrivers) {
        const val = digitalPinValues?.get(driver.digitalKey) ?? "Z";
        if (val === 0 || val === 1) {
            link(nodeOfKey(driver.analogKey), -1);
        }
    }
    for (const component of analogComponents) {
        const p = (id) => nodeOf(component, id);
        switch (component.kind) {
            case "A_GND":
                break;
            case "A_VDC":
            case "A_VAC":
            case "A_BATTERY":
            case "A_PULSE_VOLTAGE_SOURCE":
            case "A_PWM_SOURCE":
            case "A_IDC":
            case "A_SOLAR_CELL":
            case "A_THERMOCOUPLE":
            case "A_MICROPHONE":
            case "A_PIEZO":
            case "A_BUZZER":
            case "A_SPEAKER":
            case "A_DC_MOTOR":
            case "A_SOLENOID":
            case "A_DC_FAN":
            case "A_ELECTROLYTIC_CAPACITOR":
            case "A_VOLTMETER":
            case "A_AMMETER":
            case "A_FREQUENCY_METER":
            case "A_MULTIMETER":
            case "A_CURRENT_PROBE":
                link(p("+"), p("-"));
                break;
            case "A_RESISTOR":
            case "A_NTC":
            case "A_PTC":
            case "A_LDR":
            case "A_VARISTOR":
            case "A_TVS_DIODE":
            case "A_CAPACITOR":
            case "A_VARIABLE_CAPACITOR":
            case "A_INDUCTOR":
            case "A_VARIABLE_INDUCTOR":
            case "A_CRYSTAL":
            case "A_FERRITE_BEAD":
            case "A_DIAC":
            case "A_LAMP":
            case "A_HEATER":
                link(p("1"), p("2"));
                break;
            case "A_FUSE":
                if (component.state.blown !== true)
                    link(p("1"), p("2"));
                break;
            case "A_SWITCH":
            case "A_REED_SWITCH":
            case "A_TILT_SWITCH":
                if (component.state.closed === true)
                    link(p("1"), p("2"));
                break;
            case "A_PUSH_BUTTON":
                if (component.state.pressed === true)
                    link(p("1"), p("2"));
                break;
            case "A_DIODE":
            case "A_LED":
            case "A_IR_LED":
            case "A_LASER_DIODE":
            case "A_ZENER_DIODE":
            case "A_SCHOTTKY_DIODE":
            case "A_VARACTOR":
            case "A_PHOTODIODE":
                link(p("A"), p("K"));
                break;
            case "A_PHOTOTRANSISTOR":
            case "A_PHOTO_DARLINGTON":
                link(p("C"), p("E"));
                break;
            case "A_POTENTIOMETER":
                link(p("1"), p("W"));
                link(p("W"), p("2"));
                break;
            case "A_RESISTOR_ARRAY4":
                for (const index of [1, 2, 3, 4])
                    link(p(`${index}A`), p(`${index}B`));
                break;
            case "A_SPDT_SWITCH": {
                const pos = Number(component.state.position ?? 0) === 1 ? "B" : "A";
                link(p("COM"), p(pos));
                break;
            }
            case "A_DPST_SWITCH":
                if (component.state.closed === true) {
                    link(p("1A"), p("1B"));
                    link(p("2A"), p("2B"));
                }
                break;
            case "A_DPDT_SWITCH": {
                const suffix = Number(component.state.position ?? 0) === 1 ? "B" : "A";
                link(p("COM1"), p(`${suffix}1`));
                link(p("COM2"), p(`${suffix}2`));
                break;
            }
            case "A_ROTARY_SWITCH_1P4T": {
                const pos = Math.max(0, Math.min(3, Math.round(Number(component.state.position ?? 0))));
                link(p("COM"), p(`T${pos + 1}`));
                break;
            }
            case "A_BRIDGE_RECTIFIER":
                link(p("AC1"), p("+"));
                link(p("AC2"), p("+"));
                link(p("-"), p("AC1"));
                link(p("-"), p("AC2"));
                break;
            case "A_SCR":
                link(p("A"), p("K"));
                link(p("G"), p("K"));
                break;
            case "A_TRIAC":
                link(p("MT2"), p("MT1"));
                link(p("G"), p("MT1"));
                break;
            case "A_NPN":
            case "A_PNP":
            case "A_DARLINGTON_NPN":
            case "A_DARLINGTON_PNP":
                link(p("B"), p("E"));
                link(p("B"), p("C"));
                link(p("C"), p("E"));
                break;
            case "A_NMOS":
            case "A_PMOS":
            case "A_NJFET":
            case "A_PJFET":
                link(p("D"), p("S"));
                link(p("G"), p("S"));
                break;
            case "A_IGBT_N":
                link(p("C"), p("E"));
                link(p("G"), p("E"));
                break;
            case "A_OPTOCOUPLER":
                link(p("LED_A"), p("LED_K"));
                link(p("C"), p("E"));
                break;
            case "A_TRANSFORMER":
                link(p("P1"), p("P2"));
                link(p("S1"), p("S2"));
                break;
            case "A_OP_AMP":
            case "A_COMPARATOR":
                link(p("IN+"), p("IN-"));
                link(p("OUT"), -1);
                break;
            case "A_VREG_FIXED":
                link(p("IN"), p("GND"));
                link(p("OUT"), p("GND"));
                break;
            case "A_LM317":
                link(p("IN"), p("ADJ"));
                link(p("OUT"), p("ADJ"));
                break;
            case "A_TIMER_555":
                link(p("VCC"), p("GND"));
                link(p("OUT"), p("GND"));
                link(p("DISCH"), p("GND"));
                link(p("TRIG"), p("GND"));
                link(p("THRESH"), p("GND"));
                link(p("CTRL"), p("GND"));
                link(p("RESET"), p("VCC"));
                break;
            case "A_ANALOG_SWITCH":
                link(p("CTRL"), p("GND"));
                if (component.state.closed === true)
                    link(p("A"), p("B"));
                break;
            case "A_HALL_SENSOR":
            case "A_PRESSURE_SENSOR":
                link(p("VCC"), p("GND"));
                link(p("OUT"), p("GND"));
                break;
            case "A_CURRENT_SENSOR":
                link(p("IP+"), p("IP-"));
                link(p("VCC"), p("GND"));
                link(p("OUT"), p("GND"));
                break;
            case "A_DUAL_COLOR_LED":
                link(p("R"), p("K"));
                link(p("G"), p("K"));
                break;
            case "A_RGB_LED":
                link(p("R"), p("K"));
                link(p("G"), p("K"));
                link(p("B"), p("K"));
                break;
            case "A_RELAY":
                link(p("COIL1"), p("COIL2"));
                if (component.state.energized === true)
                    link(p("COM"), p("NO"));
                break;
            case "A_RELAY_SPDT":
                link(p("COIL1"), p("COIL2"));
                link(p("COM"), component.state.energized === true ? p("NO") : p("NC"));
                break;
            case "A_OSCILLOSCOPE_2CH":
                link(p("A+"), p("A-"));
                link(p("B+"), p("B-"));
                link(p("EXT+"), p("EXT-"));
                break;
            case "A_ADUC_ADC_IN":
                link(p("AIN"), pinConnected(component, "GND") ? p("GND") : -1);
                break;
            case "A_FUNCTION_GEN":
                link(p("+"), p("COM"));
                link(p("COM"), p("-"));
                break;
            case "A_WATTMETER":
                link(p("V+"), p("V-"));
                link(p("I+"), p("I-"));
                break;
            case "A_BODE_PLOTTER":
            case "A_VCVS":
            case "A_VCCS":
                link(p("IN+"), p("IN-"));
                link(p("OUT+"), p("OUT-"));
                break;
            case "A_VOLTAGE_PROBE":
                link(p("1"), -1);
                break;
            case "A_INSTRUMENTATION_AMP":
                link(p("IN+"), p("IN-"));
                link(p("OUT"), -1);
                if (pinConnected(component, "REF"))
                    link(p("REF"), -1);
                break;
            case "A_SCHMITT_TRIGGER": {
                const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                link(p("IN"), gnd);
                link(p("OUT"), gnd);
                break;
            }
            case "A_DAC_8BIT": {
                const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                for (let bit = 0; bit < 8; bit += 1)
                    link(p(`D${bit}`), gnd);
                link(p("VOUT"), gnd);
                break;
            }
            case "A_ADC_8BIT": {
                const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                link(p("VIN"), gnd);
                for (let bit = 0; bit < 8; bit += 1)
                    link(p(`D${bit}`), gnd);
                break;
            }
            case "A_BRIDGE_H": {
                const gnd = pinConnected(component, "GND") ? p("GND") : -1;
                link(p("VCC"), gnd);
                link(p("IN1"), gnd);
                link(p("IN2"), gnd);
                link(p("EN"), gnd);
                link(p("OUT1"), gnd);
                link(p("OUT2"), gnd);
                break;
            }
        }
    }
    const reached = new Set([-1]);
    const queue = [-1];
    for (let head = 0; head < queue.length; head += 1) {
        const current = queue[head];
        const neighbors = adj.get(current);
        if (!neighbors)
            continue;
        for (const next of neighbors) {
            if (!reached.has(next)) {
                reached.add(next);
                queue.push(next);
            }
        }
    }
    const floatingLabels = [];
    for (const component of analogComponents) {
        if (component.kind === "A_GND")
            continue;
        const connectedComponentPins = getAnalogPins(component.kind, component).filter((pin) => pinConnected(component, pin.id));
        if (!connectedComponentPins.length)
            continue;
        const anyReached = connectedComponentPins.some((pin) => reached.has(nodeOf(component, pin.id)));
        if (!anyReached)
            floatingLabels.push(component.label || component.kind);
    }
    if (floatingLabels.length) {
        warnings.push(`Плаваючий вузол без зв’язку з GND: перевірте підключення землі для ${unique(floatingLabels).join(", ")}.`);
    }
}
function getComponentBranchNames(component) {
    switch (component.kind) {
        case "A_VDC":
        case "A_VAC":
        case "A_BATTERY":
        case "A_PULSE_VOLTAGE_SOURCE":
        case "A_PWM_SOURCE":
        case "A_OP_AMP":
        case "A_COMPARATOR":
        case "A_VCVS":
        case "A_INSTRUMENTATION_AMP":
        case "A_VREG_FIXED":
        case "A_LM317":
        case "A_TIMER_555":
        case "A_THERMOCOUPLE":
        case "A_HALL_SENSOR":
        case "A_PRESSURE_SENSOR":
        case "A_CURRENT_SENSOR":
        case "A_MICROPHONE":
        case "A_AMMETER":
        case "A_CURRENT_PROBE":
        case "A_WATTMETER":
            return [component.id];
        case "A_MULTIMETER": {
            const mode = resolveMultimeterMode(component.props);
            return mode === "IDC" || mode === "IAC" ? [component.id] : [];
        }
        case "A_FUNCTION_GEN":
            return [`${component.id}:P`, `${component.id}:N`];
        case "A_TRANSFORMER":
            return [`${component.id}:P`, `${component.id}:S`];
        default:
            return [];
    }
}
let solverMatrixBuf = new Float64Array(256);
let solverRhsBuf = new Float64Array(32);
let solverSolvedBuf = new Float64Array(32);
let solverSolABuf = new Float64Array(32);
let solverSolBBuf = new Float64Array(32);
let solverPivColsBuf = new Int32Array(32);
function ensureSolverScratch(dim) {
    const matLen = dim * dim;
    if (solverMatrixBuf.length < matLen) {
        solverMatrixBuf = new Float64Array(Math.max(matLen, solverMatrixBuf.length * 2));
    }
    if (solverRhsBuf.length < dim) {
        const nextCap = Math.max(dim, solverRhsBuf.length * 2);
        solverRhsBuf = new Float64Array(nextCap);
        solverSolvedBuf = new Float64Array(nextCap);
        solverSolABuf = new Float64Array(nextCap);
        solverSolBBuf = new Float64Array(nextCap);
    }
    return {
        matrix: solverMatrixBuf,
        rhs: solverRhsBuf,
        solved: solverSolvedBuf,
        solA: solverSolABuf,
        solB: solverSolBBuf,
    };
}
export function evaluateAnalogCircuit(project, circuitId, options = {}) {
    return evaluateAnalogCircuitInternal(project, circuitId, options, 0);
}
function evaluateAnalogCircuitInternal(project, circuitId, options, contactResolveDepth) {
    const circuit = project.circuits[circuitId];
    const empty = {
        pinVoltages: new Map(),
        nodeVoltages: new Map(),
        componentCurrents: new Map(),
        componentPowers: new Map(),
        adcChannelVoltages: new Map(),
        warnings: [],
        errors: [],
        converged: true,
    };
    if (!circuit)
        return { ...empty, errors: [`Схему ${circuitId} не знайдено`], converged: false };
    const analogComponents = circuit.components.filter((component) => isAnalogKind(component.kind));
    if (!analogComponents.length)
        return empty;
    const pinKey = (component, pinId) => `${component.id}:${pinId}`;
    const uf = new UnionFind();
    const analogPinKeys = new Set();
    for (const component of analogComponents) {
        for (const pin of getAnalogPins(component.kind, component)) {
            const key = pinKey(component, pin.id);
            uf.add(key);
            analogPinKeys.add(key);
        }
    }
    const componentById = new Map(circuit.components.map((component) => [component.id, component]));
    const connectedPins = new Set();
    const digitalDriverByKey = new Map();
    for (const wire of circuit.wires) {
        const fromComponent = componentById.get(wire.from.componentId);
        const toComponent = componentById.get(wire.to.componentId);
        if (!fromComponent || !toComponent)
            continue;
        const fromIsAnalog = isAnalogKind(fromComponent.kind);
        const toIsAnalog = isAnalogKind(toComponent.kind);
        if (fromIsAnalog && toIsAnalog) {
            const fromKey = pinKey(fromComponent, wire.from.pinId);
            const toKey = pinKey(toComponent, wire.to.pinId);
            if (!analogPinKeys.has(fromKey) || !analogPinKeys.has(toKey))
                continue;
            uf.union(fromKey, toKey);
            connectedPins.add(fromKey);
            connectedPins.add(toKey);
        }
        else if (fromIsAnalog !== toIsAnalog) {
            const analogComponent = fromIsAnalog ? fromComponent : toComponent;
            const analogPinId = fromIsAnalog ? wire.from.pinId : wire.to.pinId;
            const digitalComponent = fromIsAnalog ? toComponent : fromComponent;
            const digitalPinId = fromIsAnalog ? wire.to.pinId : wire.from.pinId;
            const analogKey = pinKey(analogComponent, analogPinId);
            if (!analogPinKeys.has(analogKey))
                continue;
            if (!isDigitalOutputPin(digitalComponent, digitalPinId, project))
                continue;
            const digitalKey = pinKey(digitalComponent, digitalPinId);
            connectedPins.add(analogKey);
            const existingDriver = digitalDriverByKey.get(digitalKey);
            if (existingDriver) {
                uf.union(existingDriver.analogKey, analogKey);
            }
            else {
                digitalDriverByKey.set(digitalKey, { digitalComponent, digitalKey, analogKey });
            }
        }
    }
    const digitalDrivers = [...digitalDriverByKey.values()];
    const groundKeys = analogComponents
        .filter((component) => component.kind === "A_GND")
        .map((component) => pinKey(component, "1"));
    if (!groundKeys.length) {
        const pinVoltages = new Map();
        for (const key of analogPinKeys)
            pinVoltages.set(key, 0);
        return { ...empty, pinVoltages, errors: ["Аналогова схема не має GND. Додайте опорний вузол 0 В."], converged: false };
    }
    for (let index = 1; index < groundKeys.length; index += 1)
        uf.union(groundKeys[0], groundKeys[index]);
    const groundRoot = uf.find(groundKeys[0]);
    const rootByKey = new Map();
    const rootDegree = new Map();
    for (const key of analogPinKeys) {
        const root = uf.find(key);
        rootByKey.set(key, root);
        if (root === groundRoot)
            continue;
        rootDegree.set(root, (rootDegree.get(root) ?? 0) + 1);
    }
    const orderedRoots = [...rootDegree.entries()].sort((a, b) => a[1] - b[1]);
    const rootToNode = new Map();
    for (let i = 0; i < orderedRoots.length; i += 1) {
        rootToNode.set(orderedRoots[i][0], i);
    }
    const resolvedNodeByKey = new Map();
    for (const [key, root] of rootByKey) {
        resolvedNodeByKey.set(key, root === groundRoot ? -1 : (rootToNode.get(root) ?? -1));
    }
    const compPinNodes = new WeakMap();
    const compPinConn = new WeakMap();
    for (const component of analogComponents) {
        const pNodes = Object.create(null);
        const pConn = Object.create(null);
        const pins = getAnalogPins(component.kind, component);
        for (let i = 0; i < pins.length; i += 1) {
            const pid = pins[i].id;
            const key = `${component.id}:${pid}`;
            pNodes[pid] = resolvedNodeByKey.get(key) ?? -1;
            pConn[pid] = connectedPins.has(key);
        }
        compPinNodes.set(component, pNodes);
        compPinConn.set(component, pConn);
    }
    const nodeOfKey = (key) => resolvedNodeByKey.get(key) ?? -1;
    const nodeOf = (component, pinId) => {
        const pNodes = compPinNodes.get(component);
        if (pNodes !== undefined) {
            const n = pNodes[pinId];
            return n === undefined ? -1 : n;
        }
        return resolvedNodeByKey.get(pinKey(component, pinId)) ?? -1;
    };
    const pinConnected = (component, pinId) => {
        const pConn = compPinConn.get(component);
        return pConn !== undefined ? pConn[pinId] === true : connectedPins.has(pinKey(component, pinId));
    };
    const branchIndex = new Map();
    const branchNamesByCompId = new Map();
    const addBranch = (name) => {
        if (!branchIndex.has(name))
            branchIndex.set(name, rootToNode.size + branchIndex.size);
    };
    for (const component of analogComponents) {
        const bNames = getComponentBranchNames(component);
        if (bNames.length) {
            branchNamesByCompId.set(component.id, bNames);
            for (const bName of bNames)
                addBranch(bName);
        }
    }
    const dimension = rootToNode.size + branchIndex.size;
    const time = Number.isFinite(options.timeSeconds) ? Number(options.timeSeconds) : 0;
    const dt = clampFinite(safeFinite(options.dtSeconds, 0.01), 1e-9, 1);
    const integrationMethod = options.integrationMethod === "trapezoidal" ? "trapezoidal" : "backward-euler";
    const warnings = [];
    const errors = [];
    const digitalBitByNode = new Map();
    for (const driver of digitalDrivers) {
        const val = options.digitalPinValues?.get(driver.digitalKey) ?? "Z";
        if (val !== 0 && val !== 1)
            continue;
        const node = nodeOfKey(driver.analogKey);
        if (node < 0)
            continue;
        const prev = digitalBitByNode.get(node);
        if (prev === undefined) {
            digitalBitByNode.set(node, val);
        }
        else if (prev !== val) {
            digitalBitByNode.set(node, "CONFLICT");
        }
    }
    validateAnalogParameters(analogComponents, warnings);
    checkVoltageSourceConflicts(analogComponents, nodeOf, time, errors);
    const logicHighVoltage = clampFinite(safeFinite(options.logicHighVoltage, 5), -1e6, 1e6);
    const logicLowVoltage = clampFinite(safeFinite(options.logicLowVoltage, 0), -1e6, 1e6);
    const logicOutputResistance = Math.max(1e-3, posValue(options.logicOutputResistance, 50, 1e-3));
    for (const driver of digitalDrivers) {
        const val = options.digitalPinValues?.get(driver.digitalKey) ?? "Z";
        if (val === "X") {
            const digitalLabel = driver.digitalComponent.label || driver.digitalComponent.kind;
            warnings.push(`${digitalLabel}: невизначений цифровий рівень "X" підключено до аналогового вузла.`);
        }
    }
    if (errors.length > 0) {
        const pinVoltages = new Map();
        const nodeVoltages = new Map();
        for (const [key, root] of rootByKey) {
            pinVoltages.set(key, 0);
            nodeVoltages.set(root, 0);
        }
        const componentCurrents = new Map();
        const componentPowers = new Map();
        for (const component of analogComponents) {
            componentCurrents.set(component.id, 0);
            componentPowers.set(component.id, 0);
        }
        return {
            pinVoltages,
            nodeVoltages,
            componentCurrents,
            componentPowers,
            adcChannelVoltages: new Map(),
            warnings: unique(warnings),
            errors: unique(errors),
            converged: false,
        };
    }
    for (const component of analogComponents) {
        if (component.kind === "A_REED_SWITCH") {
            component.state.closed = evalReedSwitchClosed(component);
        }
        else if (component.kind === "A_TILT_SWITCH") {
            component.state.closed = evalTiltSwitchClosed(component);
        }
    }
    const solution = new Float64Array(dimension);
    const diacLatched = new Set(analogComponents
        .filter((component) => component.kind === "A_DIAC" && component.state.latched === true)
        .map((component) => component.id));
    let converged = true;
    const nodeCount = rootToNode.size;
    const runIslandSolve = (islComponents, islDrivers, islNodeCount, islDimension, islNodeOf, islNodeOfKey, islBranchIndex, islDigitalBits, outSolution) => {
        if (islDimension === 0)
            return { ok: true, converged: true };
        const islHasNonlinear = islComponents.some((component) => isNonlinearAnalogKind(component.kind));
        const islMaxIterations = islHasNonlinear ? 80 : 1;
        const scratch = ensureSolverScratch(islDimension);
        const matrix = scratch.matrix;
        const rhs = scratch.rhs;
        const solved = scratch.solved;
        let curSol = scratch.solA;
        let nxtSol = scratch.solB;
        curSol.fill(0, 0, islDimension);
        nxtSol.fill(0, 0, islDimension);
        const matSize = islDimension * islDimension;
        let islConverged = false;
        const previousVoltage = (component, pinId) => {
            const node = islNodeOf(component, pinId);
            return node < 0 ? 0 : curSol[node];
        };
        for (let iteration = 0; iteration < islMaxIterations; iteration += 1) {
            matrix.fill(0, 0, matSize);
            rhs.fill(0, 0, islDimension);
            for (let node = 0; node < islNodeCount; node += 1)
                matrix[node * islDimension + node] += 1e-12;
            const context = {
                circuit,
                analogComponents: islComponents,
                pinKey,
                nodeOf: islNodeOf,
                pinConnected,
                previousVoltage,
                branchIndex: islBranchIndex,
                dimension: islDimension,
                matrix,
                rhs,
                dt,
                time,
                iteration,
                integrationMethod,
                digitalBitByNode: islDigitalBits,
                diacLatched,
                warnings,
            };
            for (let cIdx = 0; cIdx < islComponents.length; cIdx += 1) {
                stampComponent(context, islComponents[cIdx]);
            }
            for (let dIdx = 0; dIdx < islDrivers.length; dIdx += 1) {
                const driver = islDrivers[dIdx];
                const analogNode = islNodeOfKey(driver.analogKey);
                const val = options.digitalPinValues?.get(driver.digitalKey) ?? "Z";
                if (val === 1 || val === 0) {
                    const targetV = val === 1 ? logicHighVoltage : logicLowVoltage;
                    const gOut = 1 / logicOutputResistance;
                    stampConductance(context, analogNode, -1, gOut);
                    stampCurrent(context, -1, analogNode, targetV * gOut);
                }
                else {
                    stampConductance(context, analogNode, -1, 1e-9);
                }
            }
            const ok = solveLinearSystemFlat(matrix, rhs, islDimension, solved);
            if (!ok) {
                return { ok: false, converged: false };
            }
            if (!islHasNonlinear) {
                for (let i = 0; i < islDimension; i += 1) {
                    outSolution[i] = clampFinite(solved[i], -1e9, 1e9);
                }
                return { ok: true, converged: true };
            }
            const damping = iteration === 0 ? 1 : 0.7;
            let maxDelta = 0;
            for (let i = 0; i < islDimension; i += 1) {
                const prev = curSol[i];
                const next = clampFinite(prev + damping * (solved[i] - prev), -1e9, 1e9);
                nxtSol[i] = next;
                const delta = Math.abs(next - prev);
                if (delta > maxDelta)
                    maxDelta = delta;
            }
            const swap = curSol;
            curSol = nxtSol;
            nxtSol = swap;
            if (maxDelta < 1e-7) {
                islConverged = true;
                break;
            }
        }
        for (let i = 0; i < islDimension; i += 1) {
            outSolution[i] = curSol[i];
        }
        return { ok: true, converged: islConverged };
    };
    // Partition into independent non-ground MNA islands when the circuit is larger than trivial size.
    let solvedViaIslands = false;
    if (dimension > 16 && nodeCount > 1) {
        const ufParent = new Int32Array(nodeCount);
        for (let i = 0; i < nodeCount; i += 1)
            ufParent[i] = i;
        const findNodeRoot = (x) => {
            let r = x;
            while (ufParent[r] !== r)
                r = ufParent[r];
            let cur = x;
            while (cur !== r) {
                const nxt = ufParent[cur];
                ufParent[cur] = r;
                cur = nxt;
            }
            return r;
        };
        const compAnchorNode = new Int32Array(analogComponents.length);
        compAnchorNode.fill(-1);
        for (let idx = 0; idx < analogComponents.length; idx += 1) {
            const comp = analogComponents[idx];
            if (comp.kind === "A_GND")
                continue;
            const pins = getAnalogPins(comp.kind, comp);
            let first = -1;
            for (let pIdx = 0; pIdx < pins.length; pIdx += 1) {
                const n = nodeOf(comp, pins[pIdx].id);
                if (n < 0)
                    continue;
                if (first < 0) {
                    first = n;
                }
                else {
                    const ra = findNodeRoot(first);
                    const rb = findNodeRoot(n);
                    if (ra !== rb)
                        ufParent[rb] = ra;
                }
            }
            compAnchorNode[idx] = first;
        }
        const rootToIsland = new Int32Array(nodeCount);
        rootToIsland.fill(-1);
        let islandCount = 0;
        for (let n = 0; n < nodeCount; n += 1) {
            const r = findNodeRoot(n);
            if (rootToIsland[r] < 0)
                rootToIsland[r] = islandCount++;
        }
        let groundedBranchCompCount = 0;
        for (let idx = 0; idx < analogComponents.length; idx += 1) {
            if (compAnchorNode[idx] < 0 && branchNamesByCompId.has(analogComponents[idx].id)) {
                groundedBranchCompCount += 1;
            }
        }
        if (islandCount + groundedBranchCompCount > 1) {
            solvedViaIslands = true;
            const totalIslands = islandCount + groundedBranchCompCount;
            const islandNodes = Array.from({ length: totalIslands }, () => []);
            const islandComps = Array.from({ length: totalIslands }, () => []);
            const islandDrivers = Array.from({ length: totalIslands }, () => []);
            for (let n = 0; n < nodeCount; n += 1) {
                islandNodes[rootToIsland[findNodeRoot(n)]].push(n);
            }
            let extraIsl = islandCount;
            for (let idx = 0; idx < analogComponents.length; idx += 1) {
                const comp = analogComponents[idx];
                if (comp.kind === "A_GND")
                    continue;
                const anchor = compAnchorNode[idx];
                if (anchor >= 0) {
                    islandComps[rootToIsland[findNodeRoot(anchor)]].push(comp);
                }
                else if (branchNamesByCompId.has(comp.id)) {
                    islandComps[extraIsl++].push(comp);
                }
            }
            for (const driver of digitalDrivers) {
                const gNode = nodeOfKey(driver.analogKey);
                if (gNode >= 0) {
                    islandDrivers[rootToIsland[findNodeRoot(gNode)]].push(driver);
                }
            }
            const globalToLocalNode = new Int32Array(nodeCount);
            globalToLocalNode.fill(-1);
            const localNodeOfKey = (key) => {
                const gNode = resolvedNodeByKey.get(key) ?? -1;
                return gNode < 0 ? -1 : globalToLocalNode[gNode];
            };
            const localNodeOf = (component, pinId) => {
                const pNodes = compPinNodes.get(component);
                const gNode = pNodes !== undefined ? (pNodes[pinId] ?? -1) : (resolvedNodeByKey.get(pinKey(component, pinId)) ?? -1);
                return gNode < 0 ? -1 : globalToLocalNode[gNode];
            };
            let localOutBuf = new Float64Array(32);
            for (let isl = 0; isl < totalIslands; isl += 1) {
                const gNodes = islandNodes[isl];
                const comps = islandComps[isl];
                const drivers = islandDrivers[isl];
                if (gNodes.length === 0 && comps.length === 0)
                    continue;
                for (let k = 0; k < gNodes.length; k += 1) {
                    globalToLocalNode[gNodes[k]] = k;
                }
                const localBranchIndex = new Map();
                const globalBranches = [];
                for (let cIdx = 0; cIdx < comps.length; cIdx += 1) {
                    const bNames = branchNamesByCompId.get(comps[cIdx].id);
                    if (!bNames)
                        continue;
                    for (let bIdx = 0; bIdx < bNames.length; bIdx += 1) {
                        const bName = bNames[bIdx];
                        localBranchIndex.set(bName, gNodes.length + globalBranches.length);
                        globalBranches.push(branchIndex.get(bName));
                    }
                }
                const localDim = gNodes.length + globalBranches.length;
                if (localDim === 0)
                    continue;
                const localDigitalBits = new Map();
                if (digitalBitByNode.size > 0) {
                    for (let k = 0; k < gNodes.length; k += 1) {
                        const bit = digitalBitByNode.get(gNodes[k]);
                        if (bit !== undefined)
                            localDigitalBits.set(k, bit);
                    }
                }
                if (localOutBuf.length < localDim) {
                    localOutBuf = new Float64Array(Math.max(localDim, localOutBuf.length * 2));
                }
                const res = runIslandSolve(comps, drivers, gNodes.length, localDim, localNodeOf, localNodeOfKey, localBranchIndex, localDigitalBits, localOutBuf);
                if (!res.ok) {
                    errors.push("Аналогова система рівнянь вироджена або має конфлікт ідеальних джерел.");
                    converged = false;
                    break;
                }
                if (!res.converged)
                    converged = false;
                for (let k = 0; k < gNodes.length; k += 1) {
                    solution[gNodes[k]] = localOutBuf[k];
                }
                for (let k = 0; k < globalBranches.length; k += 1) {
                    solution[globalBranches[k]] = localOutBuf[gNodes.length + k];
                }
            }
        }
    }
    if (!solvedViaIslands && dimension > 0) {
        const res = runIslandSolve(analogComponents, digitalDrivers, nodeCount, dimension, nodeOf, nodeOfKey, branchIndex, digitalBitByNode, solution);
        if (!res.ok) {
            errors.push("Аналогова система рівнянь вироджена або має конфлікт ідеальних джерел.");
            converged = false;
        }
        else if (!res.converged) {
            converged = false;
        }
    }
    if (!converged && !errors.length)
        warnings.push("Нелінійна аналогова схема не повністю збіглася; показано останнє наближення.");
    let nonFiniteDetected = false;
    let extremeVoltageDetected = false;
    for (let i = 0; i < dimension; i += 1) {
        if (!Number.isFinite(solution[i])) {
            solution[i] = 0;
            nonFiniteDetected = true;
        }
        else if (i < rootToNode.size && Math.abs(solution[i]) >= 1e8) {
            extremeVoltageDetected = true;
        }
    }
    if (extremeVoltageDetected && !errors.length) {
        warnings.push("Виявлено розімкнене коло або джерело струму без шляху навантаження (напруга вузла досягла межі розрахунку).");
    }
    checkFloatingIslands(analogComponents, nodeOf, nodeOfKey, pinConnected, digitalDrivers, options.digitalPinValues, warnings);
    const pinVoltages = new Map();
    const nodeVoltages = new Map();
    for (const [key, root] of rootByKey) {
        const node = resolvedNodeByKey.get(key) ?? -1;
        const rawVoltage = node < 0 ? 0 : (solution[node] ?? 0);
        const voltage = Number.isFinite(rawVoltage) ? rawVoltage : 0;
        if (!Number.isFinite(rawVoltage))
            nonFiniteDetected = true;
        pinVoltages.set(key, voltage);
        nodeVoltages.set(root, voltage);
    }
    if (!errors.length && !nonFiniteDetected && !options.advanceState && contactResolveDepth < 3) {
        let contactStateChanged = false;
        for (const component of analogComponents) {
            if (component.kind === "A_RELAY" || component.kind === "A_RELAY_SPDT") {
                const nextEnergized = evalRelayEnergized(component, pinVoltages);
                if (Boolean(component.state.energized) !== nextEnergized)
                    contactStateChanged = true;
                component.state.energized = nextEnergized;
            }
            else if (component.kind === "A_ANALOG_SWITCH") {
                const nextClosed = evalAnalogSwitchClosed(component, pinVoltages);
                if (Boolean(component.state.closed) !== nextClosed)
                    contactStateChanged = true;
                component.state.closed = nextClosed;
            }
        }
        if (contactStateChanged) {
            return evaluateAnalogCircuitInternal(project, circuitId, options, contactResolveDepth + 1);
        }
    }
    const componentCurrents = new Map();
    const componentPowers = new Map();
    const adcChannelVoltages = new Map();
    const autoVref = Number.isFinite(options.adcVrefAuto) && Number(options.adcVrefAuto) > 0 ? Number(options.adcVrefAuto) : 2.5;
    const solveFailed = errors.length > 0 || nonFiniteDetected;
    for (const component of analogComponents) {
        const result = calculateComponentResult(component, pinVoltages, branchIndex, solution, time, dt, pinConnected, diacLatched, integrationMethod, nodeOf, digitalBitByNode);
        if (!Number.isFinite(result.current) || !Number.isFinite(result.power) || !Number.isFinite(result.voltage)) {
            nonFiniteDetected = true;
        }
        const safeCurrent = Number.isFinite(result.current) ? result.current : 0;
        const safePower = Number.isFinite(result.power) ? result.power : 0;
        const safeVoltage = Number.isFinite(result.voltage) ? result.voltage : 0;
        const safeResult = { voltage: safeVoltage, current: safeCurrent, power: safePower };
        componentCurrents.set(component.id, safeCurrent);
        componentPowers.set(component.id, safePower);
        if (!solveFailed) {
            const label = component.label || component.kind;
            if ((component.kind === "A_VDC" || component.kind === "A_BATTERY" || component.kind === "A_PULSE_VOLTAGE_SOURCE" || component.kind === "A_PWM_SOURCE") &&
                Math.abs(safeCurrent) > 100) {
                warnings.push(`Можливе коротке замикання на джерелі ${label}: струм ${formatEngineering(Math.abs(safeCurrent), "А")}.`);
            }
            if (component.kind === "A_ADUC_ADC_IN") {
                const rawChannel = Number(component.props.channel ?? 0);
                const validChannel = Number.isInteger(rawChannel) && rawChannel >= 0 && rawChannel <= 7;
                if (!validChannel) {
                    warnings.push(`${label}: канал ADC «${component.props.channel}» не підтримується (доступні AIN0…AIN7).`);
                }
                const rawVrefMode = String(component.props.vrefMode ?? "auto");
                const vrefMode = rawVrefMode === "5.0V" ? "5.0V" : rawVrefMode === "2.5V" ? "2.5V" : "auto";
                const vref = vrefMode === "5.0V" ? 5.0 : vrefMode === "2.5V" ? 2.5 : autoVref;
                const vAdc = safeVoltage;
                const code = Math.max(0, Math.min(4095, Math.round((vAdc / vref) * 4095)));
                if (vAdc < -0.05) {
                    warnings.push(`${label}: від’ємна напруга на вході ADC (${formatEngineering(vAdc, "В")}) обмежена до 0.`);
                }
                if (vAdc > vref + 0.05) {
                    warnings.push(`${label}: вхідна напруга ${formatEngineering(vAdc, "В")} перевищує опорну Vref (${formatEngineering(vref, "В")}); код АЦП насичено до 0xFFF.`);
                }
                if (vAdc > 5.3) {
                    warnings.push(`${label}: вхідна напруга ${formatEngineering(vAdc, "В")} перевищує допустимий діапазон 5 В віртуального ADuC841.`);
                }
                component.state.measuredVoltage = vAdc;
                component.state.adcCode = code;
                component.state.vrefVoltage = vref;
                component.state.outOfRange = vAdc < -0.05 || vAdc > vref + 0.05;
                if (validChannel) {
                    const prev = adcChannelVoltages.get(rawChannel);
                    if (prev && Math.abs(prev.voltage - vAdc) > 0.02) {
                        const prevComp = componentById.get(prev.componentId);
                        const prevLabel = prevComp?.label || prev.componentId;
                        warnings.push(`Конфлікт каналу ADC AIN${rawChannel}: ${prevLabel} (${formatEngineering(prev.voltage, "В")}) та ${label} (${formatEngineering(vAdc, "В")}) подають різні напруги.`);
                    }
                    adcChannelVoltages.set(rawChannel, { voltage: vAdc, vrefMode, componentId: component.id, code });
                }
            }
            const operatingWarnings = validateAnalogOperatingPoint(component, safeResult, pinVoltages);
            warnings.push(...operatingWarnings);
            component.state.overloaded = operatingWarnings.some((message) => message.includes("перевищ"));
            updateInstantaneousVisualStates(component, safeResult, pinVoltages, time, pinConnected, nodeOf, digitalBitByNode);
            if (options.advanceState) {
                updateAnalogState(component, safeResult, pinVoltages, dt, time, diacLatched, integrationMethod);
            }
        }
    }
    if (nonFiniteDetected) {
        errors.push("У розрахунку аналогової схеми виникло некоректне числове значення (NaN/Infinity).");
        converged = false;
    }
    return {
        pinVoltages,
        nodeVoltages,
        componentCurrents,
        componentPowers,
        adcChannelVoltages,
        warnings: unique(warnings),
        errors: unique(errors),
        converged,
    };
}
function ntcResistance(component) {
    const r0 = posValue(component.props.resistance, 10000, 1e-9);
    const t0 = clampFinite(safeFinite(component.props.referenceTemperatureC, 25) + 273.15, 1, 10000);
    const t = clampFinite(safeFinite(component.props.temperatureC, 25) + 273.15, 1, 10000);
    const beta = Math.max(0, safeFinite(component.props.betaCoefficient, 3950));
    return Math.max(1e-9, r0 * Math.exp(clampFinite(beta * (1 / t - 1 / t0), -40, 40)));
}
function ptcResistance(component) {
    const r0 = posValue(component.props.resistance, 1000, 1e-9);
    const delta = safeFinite(component.props.temperatureC, 25) - safeFinite(component.props.referenceTemperatureC, 25);
    const alpha = Math.max(0, safeFinite(component.props.temperatureCoefficient, 0.007));
    return Math.max(1e-9, r0 * Math.max(0.001, 1 + alpha * delta));
}
function ldrResistance(component) {
    const illumination = clampFinite(safeFinite(component.props.illumination, 0.5), 0, 1);
    const dark = posValue(component.props.darkResistance, 1000000, 1e-9);
    const light = posValue(component.props.lightResistance, 500, 1e-9);
    return Math.exp(Math.log(dark) * (1 - illumination) + Math.log(light) * illumination);
}
function solarGeneratedCurrent(component) {
    return clampFinite(safeFinite(component.props.illumination, 1), 0, 1)
        * Math.max(0, safeFinite(component.props.shortCircuitCurrent, 0.1));
}
function solarEffectiveShunt(component) {
    const generated = solarGeneratedCurrent(component);
    const darkShunt = posValue(component.props.shuntResistance, 1e9, 1e-6);
    if (generated <= 1e-12)
        return darkShunt;
    const openCircuitVoltage = posValue(component.props.openCircuitVoltage, 0.6, 1e-6);
    return Math.max(1e-6, Math.min(darkShunt, openCircuitVoltage / generated));
}
const BOLTZMANN_OVER_Q = 8.617333262145e-5;
function thermalVoltage(component) {
    const temperatureC = clampFinite(safeFinite(component.props.temperatureC, 25), -200, 1000);
    return BOLTZMANN_OVER_Q * (temperatureC + 273.15);
}
function limitedExp(value) {
    return Math.exp(clampFinite(value, -60, 40));
}
function solveShockleyWithSeriesR(vTotal, forwardHint, seriesResistance, offResistance, idealityFactor = 1.8, referenceCurrent = 0.001, temperatureC = 25) {
    const vt = BOLTZMANN_OVER_Q * (clampFinite(safeFinite(temperatureC, 25), -200, 1000) + 273.15);
    const n = Math.max(0.5, Math.abs(safeFinite(idealityFactor, 1.8)));
    const nvt = Math.max(1e-6, n * vt);
    const vf = Math.max(0.01, Math.abs(safeFinite(forwardHint, 0.7)));
    const iRef = Math.max(1e-12, Math.abs(safeFinite(referenceCurrent, 0.001)));
    const rs = Math.max(0, safeFinite(seriesResistance, 0));
    const gLeak = 1 / Math.max(1e6, posValue(offResistance, 1e9, 1e6));
    const vSafe = clampFinite(safeFinite(vTotal, 0), -1e9, 1e9);
    const expNegVf = Math.exp(clampFinite(-vf / nvt, -60, -1e-9));
    const scale = iRef / Math.max(1e-12, 1 - expNegVf);
    let vd = vSafe <= vf
        ? vSafe
        : Math.min(vSafe, vf + nvt * Math.log(1 + (vSafe - vf) / Math.max(1e-6, rs * iRef)));
    if (rs > 0) {
        for (let stepIdx = 0; stepIdx < 8; stepIdx += 1) {
            const u = clampFinite((vd - vf) / nvt, -60, 40);
            const expU = Math.exp(u);
            const id = scale * (expU - expNegVf);
            const gd = (scale * expU) / nvt;
            const residual = vd + rs * id - vSafe;
            if (Math.abs(residual) <= 1e-11 * Math.max(1, Math.abs(vSafe)))
                break;
            const deriv = 1 + rs * gd;
            const rawDelta = -residual / deriv;
            const delta = rawDelta > 0
                ? Math.min(rawDelta, Math.max(4 * nvt, (vSafe - vd) * 0.8))
                : Math.max(rawDelta, -Math.max(10 * nvt, Math.abs(vSafe - vd) + 4 * nvt));
            vd += delta;
        }
    }
    const uFinal = clampFinite((vd - vf) / nvt, -60, 40);
    const expFinal = Math.exp(uFinal);
    const idFinal = scale * (expFinal - expNegVf);
    const gdFinal = (scale * expFinal) / nvt;
    const gEff = gdFinal / (1 + gdFinal * rs);
    const current = clampFinite(idFinal + vSafe * gLeak, -1e9, 1e9);
    const conductance = clampFinite(gEff + gLeak, 1e-15, 1e12);
    return { current, conductance };
}
function getShockleyDiodeParams(component) {
    const temp = safeFinite(component.props.temperatureC, 25);
    switch (component.kind) {
        case "A_SCHOTTKY_DIODE":
            return {
                forwardVoltage: Math.max(0.01, Math.abs(safeFinite(component.props.forwardVoltage, 0.3))),
                onResistance: posValue(component.props.onResistance, 0.5, 1e-6),
                offResistance: posValue(component.props.offResistance, 1e9, 1e6),
                idealityFactor: Math.max(0.5, safeFinite(component.props.idealityFactor, 1.2)),
                referenceCurrent: posValue(component.props.referenceCurrent, 0.001, 1e-12),
                temperatureC: temp,
            };
        case "A_LED":
            return {
                forwardVoltage: Math.max(0.01, Math.abs(safeFinite(component.props.forwardVoltage, 2))),
                onResistance: posValue(component.props.onResistance, 10, 1e-6),
                offResistance: posValue(component.props.offResistance, 1e9, 1e6),
                idealityFactor: Math.max(0.5, safeFinite(component.props.idealityFactor, 2)),
                referenceCurrent: posValue(component.props.referenceCurrent, 0.01, 1e-12),
                temperatureC: temp,
            };
        case "A_IR_LED":
            return {
                forwardVoltage: Math.max(0.01, Math.abs(safeFinite(component.props.forwardVoltage, 1.25))),
                onResistance: posValue(component.props.onResistance, 8, 1e-6),
                offResistance: posValue(component.props.offResistance, 1e9, 1e6),
                idealityFactor: Math.max(0.5, safeFinite(component.props.idealityFactor, 1.9)),
                referenceCurrent: posValue(component.props.referenceCurrent, 0.02, 1e-12),
                temperatureC: temp,
            };
        case "A_LASER_DIODE":
            return {
                forwardVoltage: Math.max(0.01, Math.abs(safeFinite(component.props.forwardVoltage, 1.9))),
                onResistance: posValue(component.props.onResistance, 4, 1e-6),
                offResistance: posValue(component.props.offResistance, 1e9, 1e6),
                idealityFactor: Math.max(0.5, safeFinite(component.props.idealityFactor, 1.8)),
                referenceCurrent: posValue(component.props.referenceCurrent, 0.03, 1e-12),
                temperatureC: temp,
            };
        default:
            return {
                forwardVoltage: Math.max(0.01, Math.abs(safeFinite(component.props.forwardVoltage, 0.7))),
                onResistance: posValue(component.props.onResistance, 1, 1e-6),
                offResistance: posValue(component.props.offResistance, 1e9, 1e6),
                idealityFactor: Math.max(0.5, safeFinite(component.props.idealityFactor, 1.8)),
                referenceCurrent: posValue(component.props.referenceCurrent, 0.001, 1e-12),
                temperatureC: temp,
            };
    }
}
function addMatrix(context, row, col, value) {
    context.matrix[row * context.dimension + col] += value;
}
function stampVccs(context, outP, outN, ctrlP, ctrlN, gain) {
    const gm = clampFinite(gain, -1e12, 1e12);
    if (outP >= 0 && ctrlP >= 0)
        addMatrix(context, outP, ctrlP, gm);
    if (outP >= 0 && ctrlN >= 0)
        addMatrix(context, outP, ctrlN, -gm);
    if (outN >= 0 && ctrlP >= 0)
        addMatrix(context, outN, ctrlP, -gm);
    if (outN >= 0 && ctrlN >= 0)
        addMatrix(context, outN, ctrlN, gm);
}
function stampLinearizedCurrent(context, outP, outN, ctrlP, ctrlN, vOut, vCtrl, currentFn) {
    const stepOut = Math.max(1e-5, Math.abs(vOut) * 1e-5);
    const stepCtrl = Math.max(1e-5, Math.abs(vCtrl) * 1e-5);
    const i0 = clampFinite(currentFn(vOut, vCtrl), -1e9, 1e9);
    const gOut = clampFinite((currentFn(vOut + stepOut, vCtrl) - currentFn(vOut - stepOut, vCtrl)) / (2 * stepOut), -1e9, 1e9);
    const gCtrl = clampFinite((currentFn(vOut, vCtrl + stepCtrl) - currentFn(vOut, vCtrl - stepCtrl)) / (2 * stepCtrl), -1e9, 1e9);
    if (gOut >= 0)
        stampConductance(context, outP, outN, gOut);
    else {
        // Negative differential resistance is uncommon here and destabilizes a small educational solver.
        stampConductance(context, outP, outN, 1e-12);
    }
    stampVccs(context, outP, outN, ctrlP, ctrlN, gCtrl);
    stampCurrent(context, outP, outN, i0 - Math.max(0, gOut) * vOut - gCtrl * vCtrl);
}
function stampShockleyDiode(context, a, k, voltage, forwardHint, seriesResistance, offResistance, idealityFactor = 1.8, referenceCurrent = 0.001, temperatureC = 25) {
    const { current, conductance } = solveShockleyWithSeriesR(voltage, forwardHint, seriesResistance, offResistance, idealityFactor, referenceCurrent, temperatureC);
    stampConductance(context, a, k, conductance);
    stampCurrent(context, a, k, current - conductance * voltage);
}
export function bjtCollectorCurrent(vce, vbe, component) {
    const ideality = Math.max(0.8, safeFinite(component.props.idealityFactor, 1.2));
    const vt = thermalVoltage(component);
    const nvt = Math.max(1e-6, ideality * vt);
    let baseJunction;
    if (component.props.saturationCurrent !== undefined && component.props.saturationCurrent !== null && component.props.saturationCurrent !== "" && Number.isFinite(Number(component.props.saturationCurrent))) {
        const saturation = Math.max(1e-30, Number(component.props.saturationCurrent));
        baseJunction = saturation * (limitedExp(vbe / nvt) - 1);
    }
    else {
        // Ebers-Moll transport current = beta × (internal B-E junction current − internal B-C junction current),
        // using exactly the junction models stamped for the B-E and B-C diodes (base-resistance drop excluded).
        // Using the terminal VBE inflated the effective beta exponentially with base current, and the old
        // |VCE| saturation factor let forward current flow C→E for VCE < 0 (non-passive solutions).
        const num = (key, fallback) => clampFinite(safeFinite(component.props[key], fallback), -1e15, 1e15);
        const beta = Math.max(1, num("beta", 100));
        const junctionCurrent = (vj) => solveShockleyWithSeriesR(vj, num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25)).current
            - clampFinite(vj, -1e9, 1e9) * 1e-9;
        const transport = beta * (junctionCurrent(vbe) - junctionCurrent(vbe - vce));
        const earlyVoltageEm = Math.max(1, Math.abs(safeFinite(component.props.earlyVoltage, 80)));
        return transport * (1 + Math.max(0, vce) / earlyVoltageEm) + vce / Math.max(1e6, posValue(component.props.offResistance, 1e9, 1e6));
    }
    const earlyVoltage = Math.max(1, Math.abs(safeFinite(component.props.earlyVoltage, 80)));
    const forward = Math.max(0, baseJunction);
    // Transport current must vanish at VCE = 0 and reverse sign with VCE (never C→E when VCE < 0).
    // tanh keeps the saturation knee smooth; for VCE < 0 the factor continues linearly (C1 at VCE = 0),
    // i.e. a saturated transistor behaves as a small passive resistance, which keeps Newton stable.
    const satX = clampFinite(vce / Math.max(0.02, Math.abs(safeFinite(component.props.saturationVoltage, 0.2))), -1e6, 40);
    const saturationLimit = satX >= 0 ? Math.tanh(satX) : satX;
    return forward * saturationLimit * Math.max(0.2, 1 + Math.max(0, vce) / earlyVoltage) + vce / Math.max(1e6, posValue(component.props.offResistance, 1e9, 1e6));
}
function mosfetChannelConductance(vgs, component, pChannel = false) {
    const transformedVgs = pChannel ? -vgs : vgs;
    const threshold = Math.abs(safeFinite(component.props.thresholdVoltage, pChannel ? -2 : 2));
    const offResistance = Math.max(1e6, posValue(component.props.offResistance, 1e9, 1e6));
    const onResistance = Math.max(1e-5, posValue(component.props.onResistance, 0.1, 1e-5));
    const driveAtRating = Math.max(threshold + 0.25, Math.abs(safeFinite(component.props.gateDriveVoltage, threshold < 2 ? 4.5 : 10)));
    const normalized = clampFinite((transformedVgs - threshold) / Math.max(0.05, driveAtRating - threshold), 0, 1);
    const smooth = normalized * normalized * (3 - 2 * normalized);
    return 1 / offResistance + smooth / onResistance;
}
function mosfetCurrent(vds, vgs, component, pChannel = false) {
    return vds * mosfetEffectiveConductance(vds, vgs, component, pChannel);
}
// Secant (large-signal) channel conductance including channel-length modulation, so that the
// transient stamp and the reported current use the same I(VDS, VGS) law.
function mosfetEffectiveConductance(vds, vgs, component, pChannel = false) {
    const conductance = mosfetChannelConductance(vgs, component, pChannel);
    const lambda = Math.max(0, safeFinite(component.props.channelLengthModulation, 0.01));
    return conductance * (1 + lambda * Math.abs(vds));
}
function jfetChannelConductance(vgs, component, pChannel = false) {
    const transformedVgs = pChannel ? -vgs : vgs;
    const cutoff = Math.max(0.05, Math.abs(safeFinite(component.props.cutoffVoltage, pChannel ? 3 : -3)));
    const onResistance = Math.max(0.01, posValue(component.props.onResistance, 100, 0.01));
    const offResistance = Math.max(1e6, posValue(component.props.offResistance, 1e9, 1e6));
    const factor = clampFinite(1 + transformedVgs / cutoff, 0, 1.5);
    return 1 / offResistance + factor * factor / onResistance;
}
function jfetCurrent(vds, vgs, component, pChannel = false) {
    return vds * jfetEffectiveConductance(vds, vgs, component, pChannel);
}
function jfetEffectiveConductance(vds, vgs, component, pChannel = false) {
    const conductance = jfetChannelConductance(vgs, component, pChannel);
    const lambda = Math.max(0, safeFinite(component.props.channelLengthModulation, 0.01));
    return conductance * (1 + lambda * Math.abs(vds));
}
function thermocoupleVoltage(component) {
    return (safeFinite(component.props.hotTemperatureC, 100) - safeFinite(component.props.coldTemperatureC, 25))
        * safeFinite(component.props.seebeckCoefficient, 0.000041);
}
function microphoneVoltage(component, time) {
    const db = clampFinite(safeFinite(component.props.soundLevelDb, 80), 0, 200);
    const sensitivity = Math.max(0, safeFinite(component.props.sensitivityVoltsAt94Db, 0.01));
    const amplitude = sensitivity * 10 ** ((db - 94) / 20);
    const frequency = Math.max(0, safeFinite(component.props.frequency, 1000));
    return amplitude * Math.sin(2 * Math.PI * frequency * time);
}
function varactorCapacitance(component, voltage) {
    const c0 = posValue(component.props.zeroBiasCapacitance, 100e-12, 1e-15);
    const junction = Math.max(1e-6, Math.abs(safeFinite(component.props.junctionVoltage, 1)));
    const grading = clampFinite(safeFinite(component.props.gradingCoefficient, 0.5), 0.05, 2);
    const reverse = Math.max(0, -voltage);
    return c0 / Math.pow(1 + reverse / junction, grading);
}
function heaterResistance(component) {
    const base = posValue(component.props.resistanceAt25C, 12, 1e-9);
    const alpha = safeFinite(component.props.temperatureCoefficient, 0.004);
    const temperature = safeFinite(component.state.temperatureC, safeFinite(component.props.ambientTemperatureC, 25));
    return Math.max(1e-9, base * Math.max(0.01, 1 + alpha * (temperature - 25)));
}
function stampComponent(context, component) {
    const p = (id) => context.nodeOf(component, id);
    const v = (id) => context.previousVoltage(component, id);
    const num = (key, fallback) => clampFinite(safeFinite(component.props[key], fallback), -1e15, 1e15);
    const posNum = (key, fallback, minPositive = 1e-9) => posValue(component.props[key], fallback, minPositive);
    switch (component.kind) {
        case "A_GND": return;
        case "A_ADUC_ADC_IN": {
            const rIn = Math.max(1000, posNum("inputResistance", 10000000, 1000));
            const gndNode = context.pinConnected(component, "GND") ? p("GND") : -1;
            stampResistance(context, p("AIN"), gndNode, rIn);
            return;
        }
        case "A_VOLTMETER":
        case "A_FREQUENCY_METER": {
            stampResistance(context, p("+"), p("-"), Math.max(1, posNum("inputResistance", 10000000, 1)));
            return;
        }
        case "A_AMMETER":
        case "A_CURRENT_PROBE": {
            const a = p("+");
            const b = p("-");
            const rInt = Math.max(1e-9, posNum("internalResistance", 0.000001, 1e-9));
            const branch = context.branchIndex.get(component.id);
            if (a >= 0) {
                addMatrix(context, a, branch, 1);
                addMatrix(context, branch, a, 1);
            }
            if (b >= 0) {
                addMatrix(context, b, branch, -1);
                addMatrix(context, branch, b, -1);
            }
            addMatrix(context, branch, branch, -rInt);
            return;
        }
        case "A_VOLTAGE_PROBE": {
            stampResistance(context, p("1"), -1, Math.max(1e6, posNum("inputResistance", 100000000, 1e6)));
            return;
        }
        case "A_MULTIMETER": {
            const mode = resolveMultimeterMode(component.props);
            if (mode === "IDC" || mode === "IAC") {
                const a = p("+");
                const b = p("-");
                const rShunt = Math.max(1e-6, posNum("shuntResistance", 0.01, 1e-6));
                const branch = context.branchIndex.get(component.id);
                if (a >= 0) {
                    addMatrix(context, a, branch, 1);
                    addMatrix(context, branch, a, 1);
                }
                if (b >= 0) {
                    addMatrix(context, b, branch, -1);
                    addMatrix(context, branch, b, -1);
                }
                addMatrix(context, branch, branch, -rShunt);
            }
            else if (mode === "OHM") {
                const iTest = posNum("testCurrent", 0.001, 1e-6);
                const rNorton = 5 / iTest;
                stampResistance(context, p("+"), p("-"), rNorton);
                stampCurrent(context, p("-"), p("+"), iTest);
            }
            else {
                stampResistance(context, p("+"), p("-"), Math.max(1, posNum("inputResistance", 10000000, 1)));
            }
            return;
        }
        case "A_WATTMETER": {
            stampResistance(context, p("V+"), p("V-"), Math.max(1e3, posNum("voltageResistance", 10000000, 1e3)));
            const iPos = p("I+");
            const iNeg = p("I-");
            const rI = Math.max(1e-6, posNum("currentResistance", 0.001, 1e-6));
            const branch = context.branchIndex.get(component.id);
            if (iPos >= 0) {
                addMatrix(context, iPos, branch, 1);
                addMatrix(context, branch, iPos, 1);
            }
            if (iNeg >= 0) {
                addMatrix(context, iNeg, branch, -1);
                addMatrix(context, branch, iNeg, -1);
            }
            addMatrix(context, branch, branch, -rI);
            return;
        }
        case "A_BODE_PLOTTER": {
            const rIn = Math.max(1e3, posNum("inputResistance", 10000000, 1e3));
            stampResistance(context, p("IN+"), p("IN-"), rIn);
            stampResistance(context, p("OUT+"), p("OUT-"), rIn);
            return;
        }
        case "A_FUNCTION_GEN": {
            const vt = functionGenVoltage(component, context.time);
            const rawRout = safeFinite(component.props.outputResistance, 50);
            const rOut = rawRout > 1e-6 ? rawRout : 0;
            const pPos = p("+");
            const pCom = p("COM");
            const pNeg = p("-");
            const branchP = context.branchIndex.get(`${component.id}:P`);
            const branchN = context.branchIndex.get(`${component.id}:N`);
            if (pPos >= 0) {
                addMatrix(context, pPos, branchP, 1);
                addMatrix(context, branchP, pPos, 1);
            }
            if (pCom >= 0) {
                addMatrix(context, pCom, branchP, -1);
                addMatrix(context, branchP, pCom, -1);
            }
            if (rOut > 0)
                addMatrix(context, branchP, branchP, -rOut);
            context.rhs[branchP] += clampFinite(vt, -1e12, 1e12);
            if (pCom >= 0) {
                addMatrix(context, pCom, branchN, 1);
                addMatrix(context, branchN, pCom, 1);
            }
            if (pNeg >= 0) {
                addMatrix(context, pNeg, branchN, -1);
                addMatrix(context, branchN, pNeg, -1);
            }
            if (rOut > 0)
                addMatrix(context, branchN, branchN, -rOut);
            context.rhs[branchN] += clampFinite(vt, -1e12, 1e12);
            return;
        }
        case "A_VCVS": {
            const rIn = Math.max(1, posNum("inputResistance", 1e9, 1));
            stampResistance(context, p("IN+"), p("IN-"), rIn);
            const outP = p("OUT+");
            const outN = p("OUT-");
            const inP = p("IN+");
            const inN = p("IN-");
            const gain = num("gain", 2);
            const branch = context.branchIndex.get(component.id);
            if (outP >= 0) {
                addMatrix(context, outP, branch, 1);
                addMatrix(context, branch, outP, 1);
            }
            if (outN >= 0) {
                addMatrix(context, outN, branch, -1);
                addMatrix(context, branch, outN, -1);
            }
            if (inP >= 0)
                addMatrix(context, branch, inP, -gain);
            if (inN >= 0)
                addMatrix(context, branch, inN, gain);
            return;
        }
        case "A_VCCS": {
            const rIn = Math.max(1, posNum("inputResistance", 1e9, 1));
            stampResistance(context, p("IN+"), p("IN-"), rIn);
            stampResistance(context, p("OUT+"), p("OUT-"), 1e12);
            stampVccs(context, p("OUT+"), p("OUT-"), p("IN+"), p("IN-"), num("transconductance", 0.01));
            return;
        }
        case "A_INSTRUMENTATION_AMP": {
            const gain = Math.max(1e-6, Math.abs(num("gain", 10)));
            const supPos = num("supplyPos", 12);
            const supNeg = num("supplyNeg", -12);
            const railLow = Math.min(supNeg, supPos);
            const railHigh = Math.max(supNeg, supPos);
            const rIn = Math.max(1e3, posNum("inputResistance", 1e9, 1e3));
            const rawRout = safeFinite(component.props.outputResistance, 50);
            const rOut = rawRout > 1e-6 ? rawRout : 0;
            const out = p("OUT");
            const inP = p("IN+");
            const inN = p("IN-");
            const refConnected = context.pinConnected(component, "REF");
            const refNode = refConnected ? p("REF") : -1;
            const vRef = refConnected ? v("REF") : 0;
            const branch = context.branchIndex.get(component.id);
            const rawTarget = vRef + gain * (v("IN+") - v("IN-"));
            if (context.iteration === 0 || (railHigh > railLow + 1e-6 && rawTarget > railLow && rawTarget < railHigh)) {
                if (out >= 0) {
                    addMatrix(context, out, branch, 1);
                    addMatrix(context, branch, out, 1);
                }
                if (refNode >= 0)
                    addMatrix(context, branch, refNode, -1);
                if (inP >= 0)
                    addMatrix(context, branch, inP, -gain);
                if (inN >= 0)
                    addMatrix(context, branch, inN, gain);
                if (rOut > 0)
                    addMatrix(context, branch, branch, -rOut);
            }
            else {
                const clamped = railHigh <= railLow + 1e-6 ? (railLow + railHigh) / 2 : (rawTarget >= railHigh ? railHigh : railLow);
                if (out >= 0) {
                    addMatrix(context, out, branch, 1);
                    addMatrix(context, branch, out, 1);
                }
                if (rOut > 0)
                    addMatrix(context, branch, branch, -rOut);
                context.rhs[branch] += clamped;
            }
            stampResistance(context, inP, inN, rIn);
            stampResistance(context, inP, -1, rIn * 10);
            stampResistance(context, inN, -1, rIn * 10);
            if (refNode >= 0)
                stampResistance(context, refNode, -1, rIn);
            return;
        }
        case "A_SCHMITT_TRIGGER": {
            const gndConnected = context.pinConnected(component, "GND");
            const gndNode = gndConnected ? p("GND") : -1;
            const vGnd = gndConnected ? v("GND") : 0;
            stampResistance(context, p("IN"), gndNode, 1e9);
            const outHigh = context.iteration === 0
                ? component.state.high === true
                : evalSchmittHigh(component, v("IN") - vGnd);
            const target = outHigh ? num("vHigh", 5) : num("vLow", 0);
            const gOut = 1 / posNum("outputResistance", 50, 0.01);
            stampConductance(context, p("OUT"), gndNode, gOut);
            stampCurrent(context, gndNode, p("OUT"), target * gOut);
            return;
        }
        case "A_DAC_8BIT": {
            const gndConnected = context.pinConnected(component, "GND");
            const gndNode = gndConnected ? p("GND") : -1;
            const vGnd = gndConnected ? v("GND") : 0;
            for (let bit = 0; bit < 8; bit += 1) {
                stampResistance(context, p(`D${bit}`), gndNode, 10000000);
            }
            const code = readDac8Code(component, context.nodeOf, v, context.digitalBitByNode, vGnd);
            const vref = posNum("vref", 5.0, 1e-6);
            const target = (code / 255) * vref;
            const gOut = 1 / posNum("outputResistance", 50, 0.01);
            stampConductance(context, p("VOUT"), gndNode, gOut);
            stampCurrent(context, gndNode, p("VOUT"), target * gOut);
            return;
        }
        case "A_ADC_8BIT": {
            const gndConnected = context.pinConnected(component, "GND");
            const gndNode = gndConnected ? p("GND") : -1;
            const vGnd = gndConnected ? v("GND") : 0;
            const rIn = Math.max(1000, posNum("inputResistance", 10000000, 1000));
            stampResistance(context, p("VIN"), gndNode, rIn);
            const vIn = v("VIN") - vGnd;
            const vref = posNum("vref", 5.0, 1e-6);
            const code = Math.max(0, Math.min(255, Math.round((vIn / vref) * 255)));
            const vHigh = num("outputHighVoltage", 5.0);
            const vLow = num("outputLowVoltage", 0.0);
            const gOut = 1 / posNum("outputResistance", 50, 0.01);
            for (let bit = 0; bit < 8; bit += 1) {
                const bitHigh = ((code >>> bit) & 1) === 1;
                const targetV = bitHigh ? vHigh : vLow;
                const pinNode = p(`D${bit}`);
                stampConductance(context, pinNode, gndNode, gOut);
                stampCurrent(context, gndNode, pinNode, targetV * gOut);
            }
            return;
        }
        case "A_BRIDGE_H": {
            const gndConnected = context.pinConnected(component, "GND");
            const gndNode = gndConnected ? p("GND") : -1;
            const vGnd = gndConnected ? v("GND") : 0;
            const vccNode = p("VCC");
            const out1Node = p("OUT1");
            const out2Node = p("OUT2");
            stampResistance(context, vccNode, gndNode, 10000);
            stampResistance(context, p("IN1"), gndNode, 10000000);
            stampResistance(context, p("IN2"), gndNode, 10000000);
            stampResistance(context, p("EN"), gndNode, 10000000);
            const rOn = posNum("onResistance", 0.6, 1e-4);
            const rOff = Math.max(1e5, posNum("offResistance", 10000000, 1e5));
            const vDrop = Math.max(0, num("vDrop", 0.7));
            const vSupply = Math.max(0, v("VCC") - vGnd);
            const effDrop = vSupply > 0.05 ? Math.min(vDrop, vSupply * 0.4) : 0;
            const { in1, in2, en } = readBridgeHState(component, context.nodeOf, v, context.digitalBitByNode, vGnd);
            const stampHalfBridge = (outNode, high) => {
                if (!en) {
                    stampResistance(context, vccNode, outNode, rOff);
                    stampResistance(context, outNode, gndNode, rOff);
                    return;
                }
                const gOn = 1 / rOn;
                if (high) {
                    stampConductance(context, vccNode, outNode, gOn);
                    stampCurrent(context, vccNode, outNode, -gOn * effDrop);
                    stampResistance(context, outNode, gndNode, rOff);
                }
                else {
                    stampResistance(context, vccNode, outNode, rOff);
                    stampConductance(context, outNode, gndNode, gOn);
                    stampCurrent(context, gndNode, outNode, gOn * effDrop);
                }
            };
            stampHalfBridge(out1Node, in1);
            stampHalfBridge(out2Node, in2);
            return;
        }
        case "A_OSCILLOSCOPE_2CH": {
            const resistance = Math.max(1, posNum("inputResistance", 10000000, 1));
            stampResistance(context, p("A+"), p("A-"), resistance);
            stampResistance(context, p("B+"), p("B-"), resistance);
            stampResistance(context, p("EXT+"), p("EXT-"), resistance);
            return;
        }
        case "A_RESISTOR":
            stampResistance(context, p("1"), p("2"), posNum("resistance", 1000, 1e-9));
            return;
        case "A_NTC":
            stampResistance(context, p("1"), p("2"), ntcResistance(component));
            return;
        case "A_PTC":
            stampResistance(context, p("1"), p("2"), ptcResistance(component));
            return;
        case "A_LDR":
            stampResistance(context, p("1"), p("2"), ldrResistance(component));
            return;
        case "A_FUSE":
            stampResistance(context, p("1"), p("2"), component.state.blown === true ? Math.max(1e6, posNum("openResistance", 1e12, 1e6)) : posNum("seriesResistance", 0.05, 1e-9));
            return;
        case "A_VARISTOR": {
            const voltage = v("1") - v("2");
            const clamp = Math.max(0.01, Math.abs(num("clampVoltage", 18)));
            const onResistance = Math.max(1e-6, posNum("onResistance", 10, 1e-6));
            const offResistance = Math.max(1e6, posNum("offResistance", 1e9, 1e6));
            if (voltage > clamp) {
                const conductance = 1 / onResistance;
                stampConductance(context, p("1"), p("2"), conductance);
                stampCurrent(context, p("1"), p("2"), -conductance * clamp);
            }
            else if (voltage < -clamp) {
                const conductance = 1 / onResistance;
                stampConductance(context, p("1"), p("2"), conductance);
                stampCurrent(context, p("1"), p("2"), conductance * clamp);
            }
            else {
                stampResistance(context, p("1"), p("2"), offResistance);
            }
            return;
        }
        case "A_TVS_DIODE": {
            const voltage = v("1") - v("2");
            const breakdown = Math.max(0.01, Math.abs(num("breakdownVoltage", 15)));
            const resistance = Math.max(1e-6, posNum("onResistance", 0.8, 1e-6));
            if (voltage > breakdown) {
                const conductance = 1 / resistance;
                stampConductance(context, p("1"), p("2"), conductance);
                stampCurrent(context, p("1"), p("2"), -conductance * breakdown);
            }
            else if (voltage < -breakdown) {
                const conductance = 1 / resistance;
                stampConductance(context, p("1"), p("2"), conductance);
                stampCurrent(context, p("1"), p("2"), conductance * breakdown);
            }
            else {
                stampResistance(context, p("1"), p("2"), Math.max(1e6, posNum("offResistance", 1e10, 1e6)));
            }
            return;
        }
        case "A_POTENTIOMETER": {
            const total = posNum("resistance", 10000, 1e-6);
            const position = clampFinite(num("position", 0.5), 0, 1);
            stampResistance(context, p("1"), p("W"), Math.max(1e-6, total * Math.max(position, 1e-6)));
            stampResistance(context, p("W"), p("2"), Math.max(1e-6, total * Math.max(1 - position, 1e-6)));
            return;
        }
        case "A_CAPACITOR":
        case "A_ELECTROLYTIC_CAPACITOR":
        case "A_VARIABLE_CAPACITOR": {
            const fallbackCap = component.kind === "A_ELECTROLYTIC_CAPACITOR" ? 100e-6 : component.kind === "A_VARIABLE_CAPACITOR" ? 100e-12 : 1e-6;
            const capacitance = posNum("capacitance", fallbackCap, 1e-15);
            const previous = safeFinite(component.state.previousVoltage, num("initialVoltage", 0));
            const a = p(component.kind === "A_ELECTROLYTIC_CAPACITOR" ? "+" : "1");
            const b = p(component.kind === "A_ELECTROLYTIC_CAPACITOR" ? "-" : "2");
            if (context.integrationMethod === "trapezoidal") {
                const gEq = (2 * capacitance) / context.dt;
                const prevI = safeFinite(component.state.previousCurrent, 0);
                const iEq = gEq * previous + prevI;
                stampConductance(context, a, b, gEq);
                stampCurrent(context, a, b, -iEq);
            }
            else {
                const conductance = capacitance / context.dt;
                stampConductance(context, a, b, conductance);
                stampCurrent(context, a, b, -conductance * previous);
            }
            return;
        }
        case "A_VARACTOR": {
            const voltage = v("A") - v("K");
            const capacitance = varactorCapacitance(component, voltage);
            const conductance = capacitance / context.dt;
            const previous = safeFinite(component.state.previousVoltage, num("initialVoltage", 0));
            stampConductance(context, p("A"), p("K"), conductance + 1 / Math.max(1e6, posNum("leakageResistance", 1e10, 1e6)));
            stampCurrent(context, p("A"), p("K"), -conductance * previous);
            return;
        }
        case "A_CRYSTAL": {
            const a = p("1"), b = p("2");
            stampResistance(context, a, b, posNum("seriesResistance", 30, 1e-6));
            const capacitance = Math.max(1e-15, posNum("motionalCapacitance", 20e-12, 1e-15) + posNum("parallelCapacitance", 5e-12, 1e-15));
            const gc = capacitance / context.dt;
            const previousVoltage = safeFinite(component.state.previousVoltage, 0);
            stampConductance(context, a, b, gc);
            stampCurrent(context, a, b, -gc * previousVoltage);
            const inductance = posNum("motionalInductance", 0.01, 1e-12);
            const gl = context.dt / inductance;
            const previousCurrent = safeFinite(component.state.previousCurrent, 0);
            stampConductance(context, a, b, gl);
            stampCurrent(context, a, b, previousCurrent);
            return;
        }
        case "A_FERRITE_BEAD": {
            const inductance = posNum("inductance", 1e-6, 1e-12);
            const seriesResistance = posNum("seriesResistance", 0.2, 1e-6);
            const conductance = 1 / (seriesResistance + inductance / context.dt);
            const previousCurrent = safeFinite(component.state.previousCurrent, 0);
            stampConductance(context, p("1"), p("2"), conductance);
            stampCurrent(context, p("1"), p("2"), previousCurrent * inductance / context.dt * conductance);
            return;
        }
        case "A_INDUCTOR":
        case "A_VARIABLE_INDUCTOR": {
            const inductance = posNum("inductance", 1e-3, 1e-12);
            const previousCurrent = safeFinite(component.state.previousCurrent, num("initialCurrent", 0));
            if (context.integrationMethod === "trapezoidal") {
                const gEq = context.dt / (2 * inductance);
                const prevV = safeFinite(component.state.previousVoltage, 0);
                const iEq = previousCurrent + gEq * prevV;
                stampConductance(context, p("1"), p("2"), gEq);
                stampCurrent(context, p("1"), p("2"), iEq);
            }
            else {
                const conductance = context.dt / inductance;
                stampConductance(context, p("1"), p("2"), conductance);
                stampCurrent(context, p("1"), p("2"), previousCurrent);
            }
            return;
        }
        case "A_VDC": {
            stampVoltageSource(context, p("+"), p("-"), num("voltage", 5), context.branchIndex.get(component.id));
            return;
        }
        case "A_BATTERY": {
            stampVoltageSource(context, p("+"), p("-"), num("voltage", 9), context.branchIndex.get(component.id));
            return;
        }
        case "A_VAC": {
            stampVoltageSource(context, p("+"), p("-"), acSourceVoltage(component, context.time), context.branchIndex.get(component.id));
            return;
        }
        case "A_PULSE_VOLTAGE_SOURCE": {
            stampVoltageSource(context, p("+"), p("-"), pulseSourceVoltage(component, context.time), context.branchIndex.get(component.id));
            return;
        }
        case "A_PWM_SOURCE": {
            stampVoltageSource(context, p("+"), p("-"), pwmSourceVoltage(component, context.time), context.branchIndex.get(component.id));
            return;
        }
        case "A_IDC":
            stampCurrent(context, p("-"), p("+"), num("current", 0.01));
            return;
        case "A_SOLAR_CELL": {
            const current = solarGeneratedCurrent(component);
            const shunt = solarEffectiveShunt(component);
            stampResistance(context, p("+"), p("-"), shunt);
            stampCurrent(context, p("-"), p("+"), current);
            return;
        }
        case "A_SWITCH":
            stampResistance(context, p("1"), p("2"), component.state.closed ? posNum("closedResistance", 0.001, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            return;
        case "A_PUSH_BUTTON":
            stampResistance(context, p("1"), p("2"), component.state.pressed ? posNum("closedResistance", 0.001, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            return;
        case "A_REED_SWITCH":
        case "A_TILT_SWITCH":
            stampResistance(context, p("1"), p("2"), component.state.closed === true ? posNum("closedResistance", 0.05, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            return;
        case "A_SPDT_SWITCH": {
            const position = Number(component.state.position ?? 0) === 1 ? 1 : 0;
            const closed = posNum("closedResistance", 0.02, 1e-9);
            const open = Math.max(1e3, posNum("openResistance", 1e12, 1e3));
            stampResistance(context, p("COM"), p("A"), position === 0 ? closed : open);
            stampResistance(context, p("COM"), p("B"), position === 1 ? closed : open);
            return;
        }
        case "A_DPST_SWITCH": {
            const resistance = component.state.closed === true ? posNum("closedResistance", 0.02, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3));
            stampResistance(context, p("1A"), p("1B"), resistance);
            stampResistance(context, p("2A"), p("2B"), resistance);
            return;
        }
        case "A_DPDT_SWITCH": {
            const position = Number(component.state.position ?? 0) === 1 ? 1 : 0;
            const closed = posNum("closedResistance", 0.02, 1e-9);
            const open = Math.max(1e3, posNum("openResistance", 1e12, 1e3));
            for (const pole of [1, 2]) {
                stampResistance(context, p(`COM${pole}`), p(`A${pole}`), position === 0 ? closed : open);
                stampResistance(context, p(`COM${pole}`), p(`B${pole}`), position === 1 ? closed : open);
            }
            return;
        }
        case "A_ROTARY_SWITCH_1P4T": {
            const position = Math.max(0, Math.min(3, Math.round(safeFinite(component.state.position, 0))));
            const closed = posNum("closedResistance", 0.03, 1e-9);
            const open = Math.max(1e3, posNum("openResistance", 1e12, 1e3));
            for (let index = 1; index <= 4; index += 1)
                stampResistance(context, p("COM"), p(`T${index}`), index - 1 === position ? closed : open);
            return;
        }
        case "A_RESISTOR_ARRAY4": {
            const resistance = posNum("resistance", 10000, 1e-9);
            for (const index of [1, 2, 3, 4])
                stampResistance(context, p(`${index}A`), p(`${index}B`), resistance);
            return;
        }
        case "A_DIODE":
        case "A_SCHOTTKY_DIODE":
        case "A_LED":
        case "A_IR_LED":
        case "A_LASER_DIODE": {
            const dp = getShockleyDiodeParams(component);
            stampShockleyDiode(context, p("A"), p("K"), v("A") - v("K"), dp.forwardVoltage, dp.onResistance, dp.offResistance, dp.idealityFactor, dp.referenceCurrent, dp.temperatureC);
            return;
        }
        case "A_PHOTODIODE": {
            stampResistance(context, p("A"), p("K"), Math.max(1e6, posNum("reverseResistance", 1e9, 1e6)));
            const illumination = clampFinite(num("illumination", 0.5), 0, 1);
            const photoCurrent = Math.max(0, num("darkCurrent", 1e-9)) + illumination * Math.max(0, num("photoCurrentAtFullLight", 0.001));
            stampCurrent(context, p("K"), p("A"), photoCurrent);
            return;
        }
        case "A_ZENER_DIODE":
            stampZener(context, p("A"), p("K"), v("A") - v("K"), Math.max(0.01, Math.abs(num("forwardVoltage", 0.7))), Math.max(0.01, Math.abs(num("zenerVoltage", 5.1))), posNum("onResistance", 5, 1e-6));
            return;
        case "A_BRIDGE_RECTIFIER": {
            const vf = Math.max(0.01, Math.abs(num("forwardVoltage", 0.7)));
            const ron = posNum("onResistance", 1, 1e-6);
            stampDiode(context, p("AC1"), p("+"), v("AC1") - v("+"), vf, ron, 1e9);
            stampDiode(context, p("AC2"), p("+"), v("AC2") - v("+"), vf, ron, 1e9);
            stampDiode(context, p("-"), p("AC1"), v("-") - v("AC1"), vf, ron, 1e9);
            stampDiode(context, p("-"), p("AC2"), v("-") - v("AC2"), vf, ron, 1e9);
            return;
        }
        case "A_DIAC": {
            const voltage = v("1") - v("2");
            const triggered = Math.abs(voltage) >= Math.abs(num("breakoverVoltage", 32));
            if (triggered)
                context.diacLatched.add(component.id);
            const on = context.diacLatched.has(component.id);
            stampResistance(context, p("1"), p("2"), on ? posNum("onResistance", 5, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            return;
        }
        case "A_SCR": {
            const gateTriggered = v("G") - v("K") >= num("gateTriggerVoltage", 0.8) && v("A") > v("K");
            const on = component.state.latched === true || gateTriggered;
            stampResistance(context, p("A"), p("K"), on ? posNum("onResistance", 0.2, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            stampResistance(context, p("G"), p("K"), 1e6);
            return;
        }
        case "A_TRIAC": {
            const gateTriggered = Math.abs(v("G") - v("MT1")) >= num("gateTriggerVoltage", 0.8);
            const on = component.state.latched === true || gateTriggered;
            stampResistance(context, p("MT2"), p("MT1"), on ? posNum("onResistance", 0.2, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            stampResistance(context, p("G"), p("MT1"), 1e6);
            return;
        }
        case "A_NPN":
        case "A_DARLINGTON_NPN": {
            const vbe = v("B") - v("E");
            const vce = v("C") - v("E");
            const beta = Math.max(1, num("beta", 100));
            stampShockleyDiode(context, p("B"), p("E"), vbe, num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25));
            stampShockleyDiode(context, p("B"), p("C"), v("B") - v("C"), num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25));
            stampLinearizedCurrent(context, p("C"), p("E"), p("B"), p("E"), vce, vbe, (outputVoltage, controlVoltage) => bjtCollectorCurrent(outputVoltage, controlVoltage, component));
            return;
        }
        case "A_PNP":
        case "A_DARLINGTON_PNP": {
            const veb = v("E") - v("B");
            const vec = v("E") - v("C");
            const beta = Math.max(1, num("beta", 100));
            stampShockleyDiode(context, p("E"), p("B"), veb, num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25));
            stampShockleyDiode(context, p("C"), p("B"), v("C") - v("B"), num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25));
            stampLinearizedCurrent(context, p("E"), p("C"), p("E"), p("B"), vec, veb, (outputVoltage, controlVoltage) => bjtCollectorCurrent(outputVoltage, controlVoltage, component));
            return;
        }
        case "A_NMOS": {
            const vgs = v("G") - v("S");
            stampConductance(context, p("D"), p("S"), mosfetEffectiveConductance(v("D") - v("S"), vgs, component, false));
            stampShockleyDiode(context, p("S"), p("D"), v("S") - v("D"), num("bodyDiodeForwardVoltage", 0.75), posNum("bodyDiodeResistance", 0.5, 1e-6), 1e9, 1.8, 0.001, num("temperatureC", 25));
            stampResistance(context, p("G"), p("S"), Math.max(1e9, posNum("gateLeakageResistance", 1e12, 1e9)));
            return;
        }
        case "A_PMOS": {
            const vgs = v("G") - v("S");
            stampConductance(context, p("D"), p("S"), mosfetEffectiveConductance(v("D") - v("S"), vgs, component, true));
            stampShockleyDiode(context, p("D"), p("S"), v("D") - v("S"), num("bodyDiodeForwardVoltage", 0.75), posNum("bodyDiodeResistance", 0.5, 1e-6), 1e9, 1.8, 0.001, num("temperatureC", 25));
            stampResistance(context, p("G"), p("S"), Math.max(1e9, posNum("gateLeakageResistance", 1e12, 1e9)));
            return;
        }
        case "A_IGBT_N": {
            const vge = v("G") - v("E");
            stampConductance(context, p("C"), p("E"), mosfetChannelConductance(vge, component, false));
            stampShockleyDiode(context, p("E"), p("C"), v("E") - v("C"), num("bodyDiodeForwardVoltage", 1.1), posNum("bodyDiodeResistance", 0.4, 1e-6), 1e9, 1.8, 0.001, num("temperatureC", 25));
            stampResistance(context, p("G"), p("E"), Math.max(1e9, posNum("gateLeakageResistance", 1e12, 1e9)));
            return;
        }
        case "A_NJFET": {
            const vgs = v("G") - v("S");
            stampConductance(context, p("D"), p("S"), jfetEffectiveConductance(v("D") - v("S"), vgs, component, false));
            stampShockleyDiode(context, p("G"), p("S"), v("G") - v("S"), 0.65, 50, 1e9, 1.5, 0.0001, num("temperatureC", 25));
            return;
        }
        case "A_PJFET": {
            const vgs = v("G") - v("S");
            stampConductance(context, p("D"), p("S"), jfetEffectiveConductance(v("D") - v("S"), vgs, component, true));
            stampShockleyDiode(context, p("S"), p("G"), v("S") - v("G"), 0.65, 50, 1e9, 1.5, 0.0001, num("temperatureC", 25));
            return;
        }
        case "A_PHOTOTRANSISTOR": {
            const illumination = clampFinite(num("illumination", 0.5), 0, 1);
            const collectorCurrent = Math.max(0, num("darkCurrent", 1e-8)) + illumination * Math.max(0, num("photoCurrentAtFullLight", 0.01));
            stampResistance(context, p("C"), p("E"), Math.max(1e4, posNum("outputResistance", 1e6, 1e4)));
            const vce = v("C") - v("E");
            if (collectorCurrent > 0 && vce >= -1e-4) {
                stampConductance(context, p("C"), p("E"), collectorCurrent / (Math.max(0, vce) + 0.1));
            }
            return;
        }
        case "A_PHOTO_DARLINGTON": {
            const illumination = clampFinite(num("illumination", 0.5), 0, 1);
            const collectorCurrent = Math.max(0, num("darkCurrent", 1e-8)) + illumination * Math.max(0, num("photoCurrentAtFullLight", 0.05));
            stampResistance(context, p("C"), p("E"), Math.max(1e4, posNum("outputResistance", 2e6, 1e4)));
            const vce = v("C") - v("E");
            if (collectorCurrent > 0 && vce >= -1e-4) {
                stampConductance(context, p("C"), p("E"), collectorCurrent / (Math.max(0, vce) + 0.2));
            }
            return;
        }
        case "A_OPTOCOUPLER": {
            const ledVoltage = v("LED_A") - v("LED_K");
            const ledForward = Math.max(0.01, Math.abs(num("ledForwardVoltage", 1.2)));
            const ledResistance = posNum("ledOnResistance", 20, 1e-6);
            const temp = num("temperatureC", 25);
            stampShockleyDiode(context, p("LED_A"), p("LED_K"), ledVoltage, ledForward, ledResistance, 1e9, 2, 0.005, temp);
            const ledCurrent = Math.max(0, solveShockleyWithSeriesR(ledVoltage, ledForward, ledResistance, 1e9, 2, 0.005, temp).current);
            const transferred = ledCurrent * Math.max(0, num("currentTransferRatio", 1));
            stampResistance(context, p("C"), p("E"), Math.max(1e4, posNum("outputOffResistance", 1e9, 1e4)));
            const vce = v("C") - v("E");
            if (transferred > 0 && vce >= -1e-4) {
                stampConductance(context, p("C"), p("E"), transferred / (Math.max(0, vce) + 0.1));
            }
            return;
        }
        case "A_OP_AMP": {
            const gain = Math.max(1, Math.abs(num("gain", 10000)));
            const railPlus = context.pinConnected(component, "V+") ? v("V+") : num("positiveRail", 15);
            const railMinus = context.pinConnected(component, "V-") ? v("V-") : num("negativeRail", -15);
            const low = Math.min(railMinus, railPlus);
            const high = Math.max(railMinus, railPlus);
            const margin = Math.min(0.05, Math.max(0, (high - low) * 0.25));
            const railLow = low + margin;
            const railHigh = high - margin;
            const out = p("OUT");
            const inP = p("IN+");
            const inN = p("IN-");
            const branch = context.branchIndex.get(component.id);
            const rawTarget = gain * (v("IN+") - v("IN-"));
            if (context.iteration === 0 || (railHigh > railLow + 1e-6 && rawTarget > railLow && rawTarget < railHigh)) {
                if (out >= 0) {
                    addMatrix(context, out, branch, 1);
                    addMatrix(context, branch, out, 1);
                }
                if (inP >= 0)
                    addMatrix(context, branch, inP, -gain);
                if (inN >= 0)
                    addMatrix(context, branch, inN, gain);
            }
            else {
                const clamped = railHigh <= railLow + 1e-6 ? (low + high) / 2 : (rawTarget >= railHigh ? railHigh : railLow);
                stampVoltageSource(context, out, -1, clamped, branch);
            }
            stampResistance(context, inP, inN, 1e12);
            return;
        }
        case "A_COMPARATOR": {
            const hysteresis = Math.max(0, num("hysteresis", 0.01));
            const previousHigh = component.state.high === true;
            const diff = v("IN+") - v("IN-");
            const high = previousHigh ? diff >= -hysteresis / 2 : diff > hysteresis / 2;
            const target = high ? num("highVoltage", 5) : num("lowVoltage", 0);
            stampVoltageSource(context, p("OUT"), -1, target, context.branchIndex.get(component.id));
            stampResistance(context, p("IN+"), p("IN-"), 1e12);
            return;
        }
        case "A_VREG_FIXED": {
            const vin = v("IN") - v("GND");
            const dropout = Math.max(0, num("dropoutVoltage", 2));
            const requested = Math.max(0, num("outputVoltage", 5));
            const available = Math.max(0, vin - dropout);
            let target = Math.min(requested, available);
            const currentLimit = Math.max(0.001, posNum("currentLimit", 1, 0.001));
            const previousLoad = Math.abs(safeFinite(component.state.lastOutputCurrent, 0));
            if (previousLoad > currentLimit)
                target *= currentLimit / previousLoad;
            stampVoltageSource(context, p("OUT"), p("GND"), target, context.branchIndex.get(component.id));
            stampResistance(context, p("IN"), p("GND"), 1e6);
            const quiescent = Math.max(0, num("quiescentCurrent", 0.005));
            if (vin > 0) {
                const ramp = clampFinite(vin / Math.max(0.5, dropout), 0, 1);
                stampCurrent(context, p("IN"), p("GND"), quiescent * ramp);
            }
            return;
        }
        case "A_LM317": {
            const pIn = p("IN");
            const pOut = p("OUT");
            const pAdj = p("ADJ");
            const vIn = v("IN");
            const vAdj = v("ADJ");
            const dropout = Math.max(0, num("dropoutVoltage", 2.2));
            const reference = Math.max(0, num("referenceVoltage", 1.25));
            const currentLimit = Math.max(0.001, posNum("currentLimit", 1.5, 0.001));
            const previousLoad = Math.abs(safeFinite(component.state.lastOutputCurrent, 0));
            let target = reference;
            if (previousLoad > currentLimit)
                target *= currentLimit / previousLoad;
            const branch = context.branchIndex.get(component.id);
            stampResistance(context, pIn, pOut, 1e9);
            stampResistance(context, pOut, pAdj, 1e9);
            const headroom = vIn - vAdj;
            if (headroom <= dropout) {
                // Input below dropout threshold: pass transistor off (I_branch = 0).
                addMatrix(context, branch, branch, 1);
            }
            else if (vAdj + target <= vIn - dropout) {
                // Normal regulation: V(OUT) - V(ADJ) = target, current supplied from IN to OUT.
                if (pOut >= 0) {
                    addMatrix(context, pOut, branch, 1);
                    addMatrix(context, branch, pOut, 1);
                }
                if (pIn >= 0)
                    addMatrix(context, pIn, branch, -1);
                if (pAdj >= 0)
                    addMatrix(context, branch, pAdj, -1);
                context.rhs[branch] += clampFinite(target, -1e12, 1e12);
            }
            else {
                // Dropout tracking: V(OUT) = V(IN) - dropout, current supplied from IN to OUT.
                if (pOut >= 0) {
                    addMatrix(context, pOut, branch, 1);
                    addMatrix(context, branch, pOut, 1);
                }
                if (pIn >= 0) {
                    addMatrix(context, pIn, branch, -1);
                    addMatrix(context, branch, pIn, -1);
                }
                context.rhs[branch] += -dropout;
            }
            if (context.pinConnected(component, "ADJ") && headroom > 0.5) {
                stampCurrent(context, pIn, pAdj, Math.max(0, num("adjustCurrent", 0.00005)));
            }
            return;
        }
        case "A_TIMER_555": {
            const gnd = v("GND");
            const vcc = Math.max(0, v("VCC") - gnd);
            const resetLow = context.iteration > 0 && (v("RESET") - gnd) < num("resetThreshold", 0.7);
            const high = !resetLow && component.state.outputHigh === true;
            const highTarget = Math.max(0, vcc - Math.max(0, num("outputHighDrop", 1.2)));
            const lowTarget = Math.min(vcc, Math.max(0, num("outputLowVoltage", 0.15)));
            const target = high ? highTarget : lowTarget;
            const rOut = Math.max(0, safeFinite(component.props.outputResistance, 15));
            const branch = context.branchIndex.get(component.id);
            const pOut = p("OUT");
            const pGnd = p("GND");
            if (pOut >= 0) {
                addMatrix(context, pOut, branch, 1);
                addMatrix(context, branch, pOut, 1);
            }
            if (pGnd >= 0) {
                addMatrix(context, pGnd, branch, -1);
                addMatrix(context, branch, pGnd, -1);
            }
            if (rOut > 0)
                addMatrix(context, branch, branch, -rOut);
            context.rhs[branch] += clampFinite(target, -1e12, 1e12);
            stampResistance(context, p("DISCH"), pGnd, high ? 1e12 : Math.max(0.01, posNum("dischargeResistance", 15, 0.01)));
            stampResistance(context, p("TRIG"), pGnd, 1e12);
            stampResistance(context, p("THRESH"), pGnd, 1e12);
            // Internal 5k + 10k reference divider establishes 2/3 VCC on CTRL pin.
            stampResistance(context, p("VCC"), p("CTRL"), 5000);
            stampResistance(context, p("CTRL"), pGnd, 10000);
            stampResistance(context, p("RESET"), p("VCC"), 1e9);
            return;
        }
        case "A_ANALOG_SWITCH": {
            const control = v("CTRL") - v("GND");
            const threshold = num("thresholdVoltage", 2.5);
            const hysteresis = Math.max(0, num("hysteresis", 0.1));
            const wasClosed = component.state.closed === true;
            const closed = wasClosed ? control >= threshold - hysteresis / 2 : control > threshold + hysteresis / 2;
            stampResistance(context, p("A"), p("B"), closed ? posNum("onResistance", 25, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            stampResistance(context, p("CTRL"), p("GND"), 1e12);
            return;
        }
        case "A_THERMOCOUPLE": {
            stampVoltageSource(context, p("+"), p("-"), thermocoupleVoltage(component), context.branchIndex.get(component.id));
            return;
        }
        case "A_HALL_SENSOR": {
            const supply = Math.max(0, v("VCC") - v("GND"));
            const field = num("magneticFieldMilliTesla", 0);
            const target = supply <= 0.05 ? 0 : clampFinite(supply * num("zeroFieldRatio", 0.5) + field * num("sensitivity", 0.005), 0.02, Math.max(0.02, supply - 0.02));
            stampVoltageSource(context, p("OUT"), p("GND"), target, context.branchIndex.get(component.id));
            stampResistance(context, p("VCC"), p("GND"), Math.max(100, posNum("supplyResistance", 5000, 100)));
            return;
        }
        case "A_PRESSURE_SENSOR": {
            const supply = Math.max(0, v("VCC") - v("GND"));
            const minP = num("minimumKPa", 0);
            const maxP = Math.max(minP + 1e-9, num("maximumKPa", 200));
            const normalized = clampFinite((num("pressureKPa", 100) - minP) / (maxP - minP), 0, 1);
            const low = clampFinite(num("lowOutputRatio", 0.1), 0, 1);
            const high = clampFinite(num("highOutputRatio", 0.9), 0, 1);
            const target = supply * (low + (high - low) * normalized);
            stampVoltageSource(context, p("OUT"), p("GND"), target, context.branchIndex.get(component.id));
            stampResistance(context, p("VCC"), p("GND"), 10000);
            return;
        }
        case "A_CURRENT_SENSOR": {
            const pathResistance = posNum("pathResistance", 0.001, 1e-9);
            stampResistance(context, p("IP+"), p("IP-"), pathResistance);
            const supply = Math.max(0, v("VCC") - v("GND"));
            const current = (v("IP+") - v("IP-")) / pathResistance;
            const target = clampFinite(supply * num("zeroCurrentRatio", 0.5) + current * num("sensitivityVoltsPerAmp", 0.185), 0, supply);
            stampVoltageSource(context, p("OUT"), p("GND"), target, context.branchIndex.get(component.id));
            stampResistance(context, p("VCC"), p("GND"), 10000);
            return;
        }
        case "A_MICROPHONE": {
            stampVoltageSource(context, p("+"), p("-"), microphoneVoltage(component, context.time), context.branchIndex.get(component.id));
            return;
        }
        case "A_PIEZO": {
            const capacitance = posNum("capacitance", 20e-9, 1e-15);
            const conductance = capacitance / context.dt;
            const previousVoltage = safeFinite(component.state.previousVoltage, 0);
            stampConductance(context, p("+"), p("-"), conductance + 1 / Math.max(1e3, posNum("leakageResistance", 100e6, 1e3)));
            stampCurrent(context, p("+"), p("-"), -conductance * previousVoltage);
            const previousForce = safeFinite(component.state.previousForce, num("forceNewton", 0));
            const force = num("forceNewton", 0);
            const generatedCurrent = num("chargeSensitivity", 20e-9) * (force - previousForce) / context.dt;
            stampCurrent(context, p("-"), p("+"), generatedCurrent);
            return;
        }
        case "A_DUAL_COLOR_LED": {
            const ron = posNum("onResistance", 15, 1e-6);
            const temp = num("temperatureC", 25);
            stampShockleyDiode(context, p("R"), p("K"), v("R") - v("K"), Math.max(0.01, Math.abs(num("redForwardVoltage", 1.9))), ron, 1e9, 2, 0.01, temp);
            stampShockleyDiode(context, p("G"), p("K"), v("G") - v("K"), Math.max(0.01, Math.abs(num("greenForwardVoltage", 2.2))), ron, 1e9, 2, 0.01, temp);
            return;
        }
        case "A_RGB_LED": {
            const common = p("K");
            const ron = posNum("onResistance", 15, 1e-6);
            const temp = num("temperatureC", 25);
            stampShockleyDiode(context, p("R"), common, v("R") - v("K"), Math.max(0.01, Math.abs(num("redForwardVoltage", 1.9))), ron, 1e9, 2, 0.01, temp);
            stampShockleyDiode(context, p("G"), common, v("G") - v("K"), Math.max(0.01, Math.abs(num("greenForwardVoltage", 2.2))), ron, 1e9, 2, 0.01, temp);
            stampShockleyDiode(context, p("B"), common, v("B") - v("K"), Math.max(0.01, Math.abs(num("blueForwardVoltage", 3))), ron, 1e9, 2, 0.01, temp);
            return;
        }
        case "A_TRANSFORMER": {
            const ratio = posNum("turnsRatio", 1, 1e-6);
            const ip = context.branchIndex.get(`${component.id}:P`);
            const is = context.branchIndex.get(`${component.id}:S`);
            stampTransformer(context, p("P1"), p("P2"), p("S1"), p("S2"), ratio, ip, is);
            return;
        }
        case "A_RELAY": {
            const coilResistance = posNum("coilResistance", 400, 1e-6);
            stampResistance(context, p("COIL1"), p("COIL2"), coilResistance);
            const coilVoltage = Math.abs(v("COIL1") - v("COIL2"));
            const energized = component.state.energized === true
                ? coilVoltage >= num("releaseVoltage", 2)
                : coilVoltage >= num("operateVoltage", 5);
            stampResistance(context, p("COM"), p("NO"), energized ? posNum("contactResistance", 0.05, 1e-6) : Math.max(1e6, posNum("openResistance", 1e12, 1e6)));
            return;
        }
        case "A_RELAY_SPDT": {
            const coilResistance = posNum("coilResistance", 400, 1e-6);
            stampResistance(context, p("COIL1"), p("COIL2"), coilResistance);
            const coilVoltage = Math.abs(v("COIL1") - v("COIL2"));
            const energized = component.state.energized === true
                ? coilVoltage >= num("releaseVoltage", 2)
                : coilVoltage >= num("operateVoltage", 5);
            const closed = posNum("contactResistance", 0.05, 1e-6);
            const open = Math.max(1e6, posNum("openResistance", 1e12, 1e6));
            stampResistance(context, p("COM"), p("NO"), energized ? closed : open);
            stampResistance(context, p("COM"), p("NC"), energized ? open : closed);
            return;
        }
        case "A_LAMP": {
            const voltage = Math.max(0.1, Math.abs(num("nominalVoltage", 12)));
            const power = Math.max(0.001, Math.abs(num("nominalPower", 10)));
            stampResistance(context, p("1"), p("2"), voltage * voltage / power);
            return;
        }
        case "A_BUZZER":
            stampResistance(context, p("+"), p("-"), posNum("resistance", 30, 0.01));
            return;
        case "A_SPEAKER":
            stampResistance(context, p("+"), p("-"), posNum("impedance", 8, 0.01));
            return;
        case "A_DC_MOTOR": {
            const resistance = posNum("windingResistance", 6, 0.001);
            const speedRpm = safeFinite(component.state.speedRpm, 0);
            const nominalVoltage = Math.max(0.1, Math.abs(num("nominalVoltage", 12)));
            const noLoadSpeed = Math.max(1, Math.abs(num("noLoadSpeedRpm", 6000)));
            const backEmf = speedRpm / noLoadSpeed * nominalVoltage;
            stampResistance(context, p("+"), p("-"), resistance);
            stampCurrent(context, p("+"), p("-"), -backEmf / resistance);
            return;
        }
        case "A_SOLENOID": {
            const resistance = posNum("resistance", 24, 1e-6);
            const inductance = posNum("inductance", 0.05, 1e-12);
            const impedance = resistance + inductance / context.dt;
            const previousCurrent = safeFinite(component.state.previousCurrent, 0);
            stampConductance(context, p("+"), p("-"), 1 / impedance);
            stampCurrent(context, p("+"), p("-"), inductance / context.dt * previousCurrent / impedance);
            return;
        }
        case "A_DC_FAN": {
            const resistance = posNum("windingResistance", 18, 0.001);
            const speedRpm = safeFinite(component.state.speedRpm, 0);
            const nominalVoltage = Math.max(0.1, Math.abs(num("nominalVoltage", 12)));
            const noLoadSpeed = Math.max(1, Math.abs(num("noLoadSpeedRpm", 2400)));
            const backEmf = speedRpm / noLoadSpeed * nominalVoltage;
            stampResistance(context, p("+"), p("-"), resistance);
            stampCurrent(context, p("+"), p("-"), -backEmf / resistance);
            return;
        }
        case "A_HEATER":
            stampResistance(context, p("1"), p("2"), heaterResistance(component));
            return;
    }
}
function stampConductance(context, a, b, conductance) {
    const g = clampFinite(conductance, 0, 1e15);
    if (a >= 0)
        addMatrix(context, a, a, g);
    if (b >= 0)
        addMatrix(context, b, b, g);
    if (a >= 0 && b >= 0) {
        addMatrix(context, a, b, -g);
        addMatrix(context, b, a, -g);
    }
}
function stampResistance(context, a, b, resistance) {
    stampConductance(context, a, b, 1 / Math.max(1e-12, resistance));
}
function stampCurrent(context, a, b, current) {
    const safeCurrent = clampFinite(current, -1e12, 1e12);
    if (a >= 0)
        context.rhs[a] -= safeCurrent;
    if (b >= 0)
        context.rhs[b] += safeCurrent;
}
function stampVoltageSource(context, a, b, voltage, branch) {
    if (a >= 0) {
        addMatrix(context, a, branch, 1);
        addMatrix(context, branch, a, 1);
    }
    if (b >= 0) {
        addMatrix(context, b, branch, -1);
        addMatrix(context, branch, b, -1);
    }
    context.rhs[branch] += clampFinite(voltage, -1e12, 1e12);
}
function stampTransformer(context, p1, p2, s1, s2, ratio, ip, is) {
    // Small magnetizing leakage (1 GΩ) and winding resistance (1 µΩ) keep open or shorted secondaries non-singular.
    stampResistance(context, p1, p2, 1e9);
    if (p1 >= 0)
        addMatrix(context, p1, ip, 1);
    if (p2 >= 0)
        addMatrix(context, p2, ip, -1);
    if (s1 >= 0)
        addMatrix(context, s1, is, 1);
    if (s2 >= 0)
        addMatrix(context, s2, is, -1);
    if (p1 >= 0)
        addMatrix(context, ip, p1, 1);
    if (p2 >= 0)
        addMatrix(context, ip, p2, -1);
    if (s1 >= 0)
        addMatrix(context, ip, s1, -ratio);
    if (s2 >= 0)
        addMatrix(context, ip, s2, ratio);
    addMatrix(context, ip, ip, -1e-6);
    addMatrix(context, is, ip, ratio);
    addMatrix(context, is, is, 1);
}
function stampDiode(context, a, k, voltage, forwardVoltage, onResistance, offResistance) {
    if (voltage > forwardVoltage) {
        const g = 1 / Math.max(1e-6, onResistance);
        stampConductance(context, a, k, g);
        stampCurrent(context, a, k, -g * forwardVoltage);
    }
    else {
        stampResistance(context, a, k, Math.max(1e6, offResistance));
    }
}
function stampZener(context, a, k, voltage, forwardVoltage, zenerVoltage, onResistance) {
    const g = 1 / Math.max(1e-6, onResistance);
    if (voltage > forwardVoltage) {
        stampConductance(context, a, k, g);
        stampCurrent(context, a, k, -g * forwardVoltage);
    }
    else if (voltage < -Math.abs(zenerVoltage)) {
        stampConductance(context, a, k, g);
        stampCurrent(context, a, k, g * Math.abs(zenerVoltage));
    }
    else {
        stampResistance(context, a, k, 1e9);
    }
}
function solveLinearSystemFlat(matrix, rhs, n, out) {
    if (n === 0)
        return true;
    if (solverPivColsBuf.length < n) {
        solverPivColsBuf = new Int32Array(Math.max(n, solverPivColsBuf.length * 2));
    }
    const pivCols = solverPivColsBuf;
    for (let col = 0; col < n; col += 1) {
        let pivotRow = col;
        let maxAbs = Math.abs(matrix[col * n + col]);
        for (let row = col + 1; row < n; row += 1) {
            const candidate = Math.abs(matrix[row * n + col]);
            if (candidate > maxAbs) {
                maxAbs = candidate;
                pivotRow = row;
            }
        }
        if (maxAbs < 1e-18 || !Number.isFinite(maxAbs))
            return false;
        if (pivotRow !== col) {
            const colBase = col * n;
            const pivBase = pivotRow * n;
            for (let c = col; c < n; c += 1) {
                const tmp = matrix[colBase + c];
                matrix[colBase + c] = matrix[pivBase + c];
                matrix[pivBase + c] = tmp;
            }
            const tmpRhs = rhs[col];
            rhs[col] = rhs[pivotRow];
            rhs[pivotRow] = tmpRhs;
        }
        const colBase = col * n;
        const pivotVal = matrix[colBase + col];
        let nnz = 0;
        for (let c = col + 1; c < n; c += 1) {
            if (matrix[colBase + c] !== 0) {
                pivCols[nnz++] = c;
            }
        }
        const pivRhs = rhs[col];
        for (let row = col + 1; row < n; row += 1) {
            const rowBase = row * n;
            const cell = matrix[rowBase + col];
            if (cell === 0)
                continue;
            const factor = cell / pivotVal;
            if (Math.abs(factor) < 1e-24)
                continue;
            matrix[rowBase + col] = 0;
            for (let k = 0; k < nnz; k += 1) {
                const c = pivCols[k];
                matrix[rowBase + c] -= factor * matrix[colBase + c];
            }
            if (pivRhs !== 0)
                rhs[row] -= factor * pivRhs;
        }
    }
    for (let row = n - 1; row >= 0; row -= 1) {
        const rowBase = row * n;
        let sum = rhs[row];
        for (let c = row + 1; c < n; c += 1) {
            const mrc = matrix[rowBase + c];
            if (mrc !== 0)
                sum -= mrc * out[c];
        }
        const value = sum / matrix[rowBase + row];
        if (!Number.isFinite(value))
            return false;
        out[row] = value;
    }
    return true;
}
function calculateComponentResult(component, pinVoltages, branchIndex, solution, _time, dt, pinConnected, diacLatched, integrationMethod, nodeOf, digitalBitByNode) {
    const v = (id) => pinVoltages.get(`${component.id}:${id}`) ?? 0;
    const num = (key, fallback) => clampFinite(safeFinite(component.props[key], fallback), -1e15, 1e15);
    const posNum = (key, fallback, minPositive = 1e-9) => posValue(component.props[key], fallback, minPositive);
    let voltage = 0;
    let current = 0;
    let powerOverride = null;
    switch (component.kind) {
        case "A_ADUC_ADC_IN": {
            voltage = pinConnected(component, "GND") ? (v("AIN") - v("GND")) : v("AIN");
            current = voltage / Math.max(1000, posNum("inputResistance", 10000000, 1000));
            break;
        }
        case "A_VOLTMETER":
        case "A_FREQUENCY_METER":
            voltage = v("+") - v("-");
            current = voltage / Math.max(1, posNum("inputResistance", 10000000, 1));
            break;
        case "A_AMMETER":
        case "A_CURRENT_PROBE":
            voltage = v("+") - v("-");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_VOLTAGE_PROBE":
            voltage = v("1");
            current = voltage / Math.max(1e6, posNum("inputResistance", 100000000, 1e6));
            break;
        case "A_MULTIMETER": {
            const mode = resolveMultimeterMode(component.props);
            voltage = v("+") - v("-");
            if (mode === "IDC" || mode === "IAC") {
                current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            }
            else if (mode === "OHM") {
                const iTest = posNum("testCurrent", 0.001, 1e-6);
                const rNorton = 5 / iTest;
                current = iTest - voltage / rNorton;
            }
            else {
                current = voltage / Math.max(1, posNum("inputResistance", 10000000, 1));
            }
            break;
        }
        case "A_WATTMETER": {
            voltage = v("V+") - v("V-");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            powerOverride = voltage * current;
            break;
        }
        case "A_BODE_PLOTTER": {
            voltage = v("OUT+") - v("OUT-");
            current = voltage / Math.max(1e3, posNum("inputResistance", 10000000, 1e3));
            break;
        }
        case "A_FUNCTION_GEN": {
            const iP = solution[branchIndex.get(`${component.id}:P`) ?? -1] ?? 0;
            const iN = solution[branchIndex.get(`${component.id}:N`) ?? -1] ?? 0;
            const vP = v("+") - v("COM");
            const vN = v("COM") - v("-");
            voltage = !pinConnected(component, "COM") && pinConnected(component, "-") ? (v("+") - v("-")) : vP;
            current = Math.abs(iP) >= Math.abs(iN) ? iP : iN;
            powerOverride = vP * iP + vN * iN;
            break;
        }
        case "A_VCVS": {
            voltage = v("OUT+") - v("OUT-");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        }
        case "A_VCCS": {
            voltage = v("OUT+") - v("OUT-");
            current = num("transconductance", 0.01) * (v("IN+") - v("IN-")) + voltage / 1e12;
            break;
        }
        case "A_INSTRUMENTATION_AMP": {
            voltage = v("OUT");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        }
        case "A_SCHMITT_TRIGGER": {
            const gndV = pinConnected(component, "GND") ? v("GND") : 0;
            const outHigh = evalSchmittHigh(component, v("IN") - gndV);
            const target = outHigh ? num("vHigh", 5) : num("vLow", 0);
            voltage = v("OUT") - gndV;
            current = (target - voltage) / posNum("outputResistance", 50, 0.01);
            break;
        }
        case "A_DAC_8BIT": {
            const gndV = pinConnected(component, "GND") ? v("GND") : 0;
            const code = readDac8Code(component, nodeOf, v, digitalBitByNode, gndV);
            const target = (code / 255) * posNum("vref", 5.0, 1e-6);
            voltage = v("VOUT") - gndV;
            current = (target - voltage) / posNum("outputResistance", 50, 0.01);
            break;
        }
        case "A_ADC_8BIT": {
            const gndV = pinConnected(component, "GND") ? v("GND") : 0;
            voltage = v("VIN") - gndV;
            current = voltage / Math.max(1000, posNum("inputResistance", 10000000, 1000));
            break;
        }
        case "A_BRIDGE_H": {
            const gndV = pinConnected(component, "GND") ? v("GND") : 0;
            const rOn = posNum("onResistance", 0.6, 1e-4);
            const rOff = Math.max(1e5, posNum("offResistance", 10000000, 1e5));
            const vDrop = Math.max(0, num("vDrop", 0.7));
            const vSupply = Math.max(0, v("VCC") - gndV);
            const effDrop = vSupply > 0.05 ? Math.min(vDrop, vSupply * 0.4) : 0;
            const { in1, en } = readBridgeHState(component, nodeOf, v, digitalBitByNode, gndV);
            voltage = v("OUT1") - v("OUT2");
            if (!en) {
                current = (v("VCC") - v("OUT1")) / rOff - (v("OUT1") - gndV) / rOff;
            }
            else if (in1) {
                current = (v("VCC") - effDrop - v("OUT1")) / rOn - (v("OUT1") - gndV) / rOff;
            }
            else {
                current = (v("VCC") - v("OUT1")) / rOff - (v("OUT1") - gndV - effDrop) / rOn;
            }
            break;
        }
        case "A_OSCILLOSCOPE_2CH":
            voltage = v("A+") - v("A-");
            current = voltage / Math.max(1, posNum("inputResistance", 10000000, 1));
            break;
        case "A_RESISTOR":
            voltage = v("1") - v("2");
            current = voltage / posNum("resistance", 1000, 1e-9);
            break;
        case "A_NTC":
            voltage = v("1") - v("2");
            current = voltage / ntcResistance(component);
            break;
        case "A_PTC":
            voltage = v("1") - v("2");
            current = voltage / ptcResistance(component);
            break;
        case "A_LDR":
            voltage = v("1") - v("2");
            current = voltage / ldrResistance(component);
            break;
        case "A_VARISTOR": {
            voltage = v("1") - v("2");
            const clamp = Math.max(0.01, Math.abs(num("clampVoltage", 18)));
            const onResistance = Math.max(1e-6, posNum("onResistance", 10, 1e-6));
            const offResistance = Math.max(1e6, posNum("offResistance", 1e9, 1e6));
            current = voltage > clamp ? (voltage - clamp) / onResistance : voltage < -clamp ? (voltage + clamp) / onResistance : voltage / offResistance;
            break;
        }
        case "A_TVS_DIODE": {
            voltage = v("1") - v("2");
            const breakdown = Math.max(0.01, Math.abs(num("breakdownVoltage", 15)));
            const resistance = Math.max(1e-6, posNum("onResistance", 0.8, 1e-6));
            current = voltage > breakdown ? (voltage - breakdown) / resistance : voltage < -breakdown ? (voltage + breakdown) / resistance : voltage / Math.max(1e6, posNum("offResistance", 1e10, 1e6));
            break;
        }
        case "A_FUSE":
            voltage = v("1") - v("2");
            current = voltage / (component.state.blown === true ? Math.max(1e6, posNum("openResistance", 1e12, 1e6)) : posNum("seriesResistance", 0.05, 1e-9));
            break;
        case "A_POTENTIOMETER": {
            const total = posNum("resistance", 10000, 1e-6);
            const pos = clampFinite(num("position", 0.5), 0, 1);
            const rTop = Math.max(1e-6, total * Math.max(pos, 1e-6));
            const rBot = Math.max(1e-6, total * Math.max(1 - pos, 1e-6));
            const i1 = (v("1") - v("W")) / rTop;
            const i2 = (v("W") - v("2")) / rBot;
            voltage = v("1") - v("2");
            current = Math.abs(i1) >= Math.abs(i2) ? i1 : i2;
            powerOverride = i1 * i1 * rTop + i2 * i2 * rBot;
            break;
        }
        case "A_CAPACITOR":
        case "A_VARIABLE_CAPACITOR": {
            voltage = v("1") - v("2");
            const fallbackCap = component.kind === "A_VARIABLE_CAPACITOR" ? 100e-12 : 1e-6;
            const capacitance = posNum("capacitance", fallbackCap, 1e-15);
            const prevV = safeFinite(component.state.previousVoltage, num("initialVoltage", 0));
            if (integrationMethod === "trapezoidal") {
                const gEq = (2 * capacitance) / dt;
                const prevI = safeFinite(component.state.previousCurrent, 0);
                current = gEq * (voltage - prevV) - prevI;
            }
            else {
                current = capacitance * (voltage - prevV) / dt;
            }
            break;
        }
        case "A_ELECTROLYTIC_CAPACITOR": {
            voltage = v("+") - v("-");
            const capacitance = posNum("capacitance", 100e-6, 1e-15);
            const prevV = safeFinite(component.state.previousVoltage, num("initialVoltage", 0));
            if (integrationMethod === "trapezoidal") {
                const gEq = (2 * capacitance) / dt;
                const prevI = safeFinite(component.state.previousCurrent, 0);
                current = gEq * (voltage - prevV) - prevI;
            }
            else {
                current = capacitance * (voltage - prevV) / dt;
            }
            break;
        }
        case "A_VARACTOR": {
            voltage = v("A") - v("K");
            const prevV = safeFinite(component.state.previousVoltage, num("initialVoltage", 0));
            const capacitance = varactorCapacitance(component, voltage);
            current = capacitance * (voltage - prevV) / dt + voltage / Math.max(1e6, posNum("leakageResistance", 1e10, 1e6));
            break;
        }
        case "A_CRYSTAL": {
            voltage = v("1") - v("2");
            const prevV = safeFinite(component.state.previousVoltage, 0);
            const capacitance = Math.max(1e-15, posNum("motionalCapacitance", 20e-12, 1e-15) + posNum("parallelCapacitance", 5e-12, 1e-15));
            const prevI = safeFinite(component.state.previousCurrent, 0);
            const inductance = posNum("motionalInductance", 0.01, 1e-12);
            const nextIndCurrent = prevI + (dt / inductance) * voltage;
            current = voltage / posNum("seriesResistance", 30, 1e-6) + capacitance * (voltage - prevV) / dt + nextIndCurrent;
            break;
        }
        case "A_FERRITE_BEAD": {
            voltage = v("1") - v("2");
            const inductance = posNum("inductance", 1e-6, 1e-12);
            const seriesResistance = posNum("seriesResistance", 0.2, 1e-6);
            const previousCurrent = safeFinite(component.state.previousCurrent, 0);
            current = (voltage + (inductance / dt) * previousCurrent) / (seriesResistance + inductance / dt);
            break;
        }
        case "A_INDUCTOR":
        case "A_VARIABLE_INDUCTOR": {
            voltage = v("1") - v("2");
            const inductance = posNum("inductance", 1e-3, 1e-12);
            const previousCurrent = safeFinite(component.state.previousCurrent, num("initialCurrent", 0));
            if (integrationMethod === "trapezoidal") {
                const gEq = dt / (2 * inductance);
                const prevV = safeFinite(component.state.previousVoltage, 0);
                current = previousCurrent + gEq * (voltage + prevV);
            }
            else {
                current = previousCurrent + (dt / inductance) * voltage;
            }
            break;
        }
        case "A_VDC":
        case "A_VAC":
        case "A_BATTERY":
        case "A_PULSE_VOLTAGE_SOURCE":
        case "A_PWM_SOURCE":
            voltage = v("+") - v("-");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_IDC":
            voltage = v("+") - v("-");
            current = num("current", 0.01);
            break;
        case "A_SOLAR_CELL": {
            voltage = v("+") - v("-");
            const generated = solarGeneratedCurrent(component);
            current = voltage / solarEffectiveShunt(component) - generated;
            break;
        }
        case "A_DIODE":
        case "A_SCHOTTKY_DIODE":
        case "A_LED":
        case "A_IR_LED":
        case "A_LASER_DIODE":
        case "A_ZENER_DIODE":
            voltage = v("A") - v("K");
            current = diodeCurrent(component, voltage);
            break;
        case "A_PHOTODIODE": {
            voltage = v("A") - v("K");
            const light = clampFinite(num("illumination", 0.5), 0, 1);
            current = voltage / Math.max(1e6, posNum("reverseResistance", 1e9, 1e6)) - (Math.max(0, num("darkCurrent", 1e-9)) + light * Math.max(0, num("photoCurrentAtFullLight", 0.001)));
            break;
        }
        case "A_SWITCH":
            voltage = v("1") - v("2");
            current = voltage / (component.state.closed ? posNum("closedResistance", 0.001, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            break;
        case "A_PUSH_BUTTON":
            voltage = v("1") - v("2");
            current = voltage / (component.state.pressed ? posNum("closedResistance", 0.001, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            break;
        case "A_REED_SWITCH":
        case "A_TILT_SWITCH":
            voltage = v("1") - v("2");
            current = voltage / (component.state.closed === true ? posNum("closedResistance", 0.05, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            break;
        case "A_SPDT_SWITCH": {
            const selected = Number(component.state.position ?? 0) === 1 ? "B" : "A";
            voltage = v("COM") - v(selected);
            current = voltage / posNum("closedResistance", 0.02, 1e-9);
            break;
        }
        case "A_DPST_SWITCH": {
            voltage = v("1A") - v("1B");
            current = voltage / (component.state.closed === true ? posNum("closedResistance", 0.02, 1e-9) : Math.max(1e3, posNum("openResistance", 1e12, 1e3)));
            break;
        }
        case "A_DPDT_SWITCH": {
            const selected = Number(component.state.position ?? 0) === 1 ? "B1" : "A1";
            voltage = v("COM1") - v(selected);
            current = voltage / posNum("closedResistance", 0.02, 1e-9);
            break;
        }
        case "A_ROTARY_SWITCH_1P4T": {
            const selected = `T${Math.max(0, Math.min(3, Math.round(safeFinite(component.state.position, 0)))) + 1}`;
            voltage = v("COM") - v(selected);
            current = voltage / posNum("closedResistance", 0.03, 1e-9);
            break;
        }
        case "A_RESISTOR_ARRAY4": {
            const resistance = posNum("resistance", 10000, 1e-9);
            voltage = v("1A") - v("1B");
            current = voltage / resistance;
            powerOverride = [1, 2, 3, 4].reduce((sum, index) => {
                const channelVoltage = v(`${index}A`) - v(`${index}B`);
                return sum + channelVoltage * channelVoltage / resistance;
            }, 0);
            break;
        }
        case "A_NPN":
        case "A_DARLINGTON_NPN": {
            // Collector terminal current = transport current minus the B-C junction current stamped by the solver.
            voltage = v("C") - v("E");
            const beta = Math.max(1, num("beta", 100));
            const bcCurrent = solveShockleyWithSeriesR(v("B") - v("C"), num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25)).current;
            current = bjtCollectorCurrent(voltage, v("B") - v("E"), component) - bcCurrent;
            break;
        }
        case "A_PNP":
        case "A_DARLINGTON_PNP": {
            voltage = v("C") - v("E");
            const beta = Math.max(1, num("beta", 100));
            const cbCurrent = solveShockleyWithSeriesR(v("C") - v("B"), num("baseEmitterVoltage", 0.65), Math.max(0.1, num("baseResistance", 25)), 1e9, num("idealityFactor", 1.2), 0.001 / beta, num("temperatureC", 25)).current;
            current = -bjtCollectorCurrent(v("E") - v("C"), v("E") - v("B"), component) + cbCurrent;
            break;
        }
        case "A_NMOS":
            voltage = v("D") - v("S");
            current = mosfetCurrent(voltage, v("G") - v("S"), component, false)
                - solveShockleyWithSeriesR(-voltage, num("bodyDiodeForwardVoltage", 0.75), posNum("bodyDiodeResistance", 0.5, 1e-6), 1e9, 1.8, 0.001, num("temperatureC", 25)).current;
            break;
        case "A_IGBT_N":
            voltage = v("C") - v("E");
            current = voltage * mosfetChannelConductance(v("G") - v("E"), component, false)
                - solveShockleyWithSeriesR(-voltage, num("bodyDiodeForwardVoltage", 1.1), posNum("bodyDiodeResistance", 0.4, 1e-6), 1e9, 1.8, 0.001, num("temperatureC", 25)).current;
            break;
        case "A_PMOS":
            voltage = v("D") - v("S");
            current = mosfetCurrent(voltage, v("G") - v("S"), component, true)
                + solveShockleyWithSeriesR(voltage, num("bodyDiodeForwardVoltage", 0.75), posNum("bodyDiodeResistance", 0.5, 1e-6), 1e9, 1.8, 0.001, num("temperatureC", 25)).current;
            break;
        case "A_NJFET":
            voltage = v("D") - v("S");
            current = jfetCurrent(voltage, v("G") - v("S"), component, false);
            break;
        case "A_PJFET":
            voltage = v("D") - v("S");
            current = jfetCurrent(voltage, v("G") - v("S"), component, true);
            break;
        case "A_PHOTOTRANSISTOR":
        case "A_PHOTO_DARLINGTON": {
            voltage = v("C") - v("E");
            const illumination = clampFinite(num("illumination", 0.5), 0, 1);
            const fallbackCurrent = component.kind === "A_PHOTO_DARLINGTON" ? 0.05 : 0.01;
            const fallbackResistance = component.kind === "A_PHOTO_DARLINGTON" ? 2e6 : 1e6;
            const vKnee = component.kind === "A_PHOTO_DARLINGTON" ? 0.2 : 0.1;
            const iMax = Math.max(0, num("darkCurrent", 1e-8)) + illumination * Math.max(0, num("photoCurrentAtFullLight", fallbackCurrent));
            current = voltage / Math.max(1e4, posNum("outputResistance", fallbackResistance, 1e4)) + (voltage > 0 ? (iMax * voltage) / (voltage + vKnee) : 0);
            break;
        }
        case "A_DIAC":
            voltage = v("1") - v("2");
            current = voltage / (diacLatched.has(component.id) ? posNum("onResistance", 5, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            break;
        case "A_SCR":
            voltage = v("A") - v("K");
            current = voltage / (component.state.latched === true ? posNum("onResistance", 0.2, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            break;
        case "A_TRIAC":
            voltage = v("MT2") - v("MT1");
            current = voltage / (component.state.latched === true ? posNum("onResistance", 0.2, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            break;
        case "A_OPTOCOUPLER": {
            voltage = v("LED_A") - v("LED_K");
            current = solveShockleyWithSeriesR(voltage, Math.max(0.01, Math.abs(num("ledForwardVoltage", 1.2))), posNum("ledOnResistance", 20, 1e-6), 1e9, 2, 0.005, num("temperatureC", 25)).current;
            break;
        }
        case "A_OP_AMP":
        case "A_COMPARATOR":
            voltage = v("OUT");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_VREG_FIXED":
            voltage = v("OUT") - v("GND");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_LM317":
            voltage = v("OUT") - v("ADJ");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_TIMER_555":
            voltage = v("OUT") - v("GND");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_THERMOCOUPLE":
            voltage = v("+") - v("-");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_HALL_SENSOR":
            voltage = v("OUT") - v("GND");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_PRESSURE_SENSOR":
            voltage = v("OUT") - v("GND");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_CURRENT_SENSOR": {
            voltage = v("IP+") - v("IP-");
            current = voltage / posNum("pathResistance", 0.001, 1e-9);
            break;
        }
        case "A_MICROPHONE":
            voltage = v("+") - v("-");
            current = solution[branchIndex.get(component.id) ?? -1] ?? 0;
            break;
        case "A_TRANSFORMER":
            voltage = v("P1") - v("P2");
            current = solution[branchIndex.get(`${component.id}:P`) ?? -1] ?? 0;
            break;
        case "A_RELAY":
        case "A_RELAY_SPDT":
            voltage = v("COIL1") - v("COIL2");
            current = voltage / posNum("coilResistance", 400, 1e-6);
            break;
        case "A_LAMP": {
            voltage = v("1") - v("2");
            const resistance = Math.max(0.1, Math.abs(num("nominalVoltage", 12))) ** 2 / Math.max(0.001, Math.abs(num("nominalPower", 10)));
            current = voltage / resistance;
            break;
        }
        case "A_BUZZER":
            voltage = v("+") - v("-");
            current = voltage / posNum("resistance", 30, 0.01);
            break;
        case "A_SPEAKER":
            voltage = v("+") - v("-");
            current = voltage / posNum("impedance", 8, 0.01);
            break;
        case "A_DC_MOTOR":
        case "A_DC_FAN": {
            voltage = v("+") - v("-");
            const speedRpm = safeFinite(component.state.speedRpm, 0);
            const fallbackSpeed = component.kind === "A_DC_FAN" ? 2400 : 6000;
            const fallbackResistance = component.kind === "A_DC_FAN" ? 18 : 6;
            const backEmf = speedRpm / Math.max(1, Math.abs(num("noLoadSpeedRpm", fallbackSpeed))) * Math.max(0.1, Math.abs(num("nominalVoltage", 12)));
            current = (voltage - backEmf) / posNum("windingResistance", fallbackResistance, 0.001);
            break;
        }
        case "A_SOLENOID": {
            voltage = v("+") - v("-");
            const previous = safeFinite(component.state.previousCurrent, 0);
            const resistance = posNum("resistance", 24, 1e-6);
            const inductance = posNum("inductance", 0.05, 1e-12);
            current = (voltage + (inductance / dt) * previous) / (resistance + inductance / dt);
            break;
        }
        case "A_HEATER":
            voltage = v("1") - v("2");
            current = voltage / heaterResistance(component);
            break;
        case "A_ANALOG_SWITCH":
            voltage = v("A") - v("B");
            current = voltage / (component.state.closed === true ? posNum("onResistance", 25, 1e-6) : Math.max(1e6, posNum("offResistance", 1e9, 1e6)));
            break;
        case "A_PIEZO": {
            voltage = v("+") - v("-");
            const prevV = safeFinite(component.state.previousVoltage, 0);
            const capacitance = posNum("capacitance", 20e-9, 1e-15);
            const prevF = safeFinite(component.state.previousForce, num("forceNewton", 0));
            const generatedCurrent = num("chargeSensitivity", 20e-9) * (num("forceNewton", 0) - prevF) / dt;
            current = capacitance * (voltage - prevV) / dt + voltage / Math.max(1e3, posNum("leakageResistance", 100e6, 1e3)) - generatedCurrent;
            break;
        }
        case "A_DUAL_COLOR_LED": {
            const ron = posNum("onResistance", 15, 1e-6);
            const temp = num("temperatureC", 25);
            const redVoltage = v("R") - v("K");
            const greenVoltage = v("G") - v("K");
            const redCurrent = solveShockleyWithSeriesR(redVoltage, Math.max(0.01, Math.abs(num("redForwardVoltage", 1.9))), ron, 1e9, 2, 0.01, temp).current;
            const greenCurrent = solveShockleyWithSeriesR(greenVoltage, Math.max(0.01, Math.abs(num("greenForwardVoltage", 2.2))), ron, 1e9, 2, 0.01, temp).current;
            voltage = Math.max(redVoltage, greenVoltage);
            current = redCurrent + greenCurrent;
            powerOverride = redCurrent * redVoltage + greenCurrent * greenVoltage;
            break;
        }
        case "A_RGB_LED": {
            const ron = posNum("onResistance", 15, 1e-6);
            const temp = num("temperatureC", 25);
            const channels = [
                ["R", Math.max(0.01, Math.abs(num("redForwardVoltage", 1.9)))],
                ["G", Math.max(0.01, Math.abs(num("greenForwardVoltage", 2.2)))],
                ["B", Math.max(0.01, Math.abs(num("blueForwardVoltage", 3)))],
            ];
            const currents = channels.map(([pin, forward]) => solveShockleyWithSeriesR(v(pin) - v("K"), forward, ron, 1e9, 2, 0.01, temp).current);
            voltage = Math.max(...channels.map(([pin]) => v(pin) - v("K")));
            current = currents.reduce((sum, value) => sum + value, 0);
            powerOverride = currents.reduce((sum, value, index) => sum + value * (v(channels[index][0]) - v("K")), 0);
            break;
        }
        case "A_BRIDGE_RECTIFIER": {
            const vf = Math.max(0.01, Math.abs(num("forwardVoltage", 0.7)));
            const ron = posNum("onResistance", 1, 1e-6);
            const diodeBranch = (vd) => vd > vf ? (vd - vf) / ron : vd / 1e9;
            voltage = v("+") - v("-");
            current = diodeBranch(v("AC1") - v("+")) + diodeBranch(v("AC2") - v("+"));
            break;
        }
        case "A_GND":
            voltage = 0;
            current = 0;
            break;
    }
    return { voltage, current, power: powerOverride ?? voltage * current };
}
function validateAnalogOperatingPoint(component, result, pinVoltages) {
    const warnings = [];
    const label = component.label || component.kind;
    const absVoltage = Math.abs(result.voltage);
    const absCurrent = Math.abs(result.current);
    const absPower = Math.abs(result.power);
    const maxVoltage = Math.abs(safeFinite(component.props.maxVoltage ?? component.props.voltageRating, 0));
    const maxCurrent = Math.abs(safeFinite(component.props.maxCurrent ?? component.props.currentLimit, 0));
    const maxPower = Math.abs(safeFinite(component.props.maxPower ?? component.props.powerRating ?? component.props.nominalPower, 0));
    if (maxVoltage > 0 && absVoltage > maxVoltage * 1.001)
        warnings.push(`${label}: перевищено допустиму напругу (${formatEngineering(absVoltage, "В")} > ${formatEngineering(maxVoltage, "В")}).`);
    if (maxCurrent > 0 && absCurrent > maxCurrent * 1.001)
        warnings.push(`${label}: перевищено допустимий струм (${formatEngineering(absCurrent, "А")} > ${formatEngineering(maxCurrent, "А")}).`);
    if (maxPower > 0 && absPower > maxPower * 1.001 && !["A_LAMP", "A_SPEAKER"].includes(component.kind))
        warnings.push(`${label}: перевищено допустиму потужність (${formatEngineering(absPower, "Вт")} > ${formatEngineering(maxPower, "Вт")}).`);
    if (component.kind === "A_ELECTROLYTIC_CAPACITOR" && result.voltage < -0.1)
        warnings.push(`${label}: електролітичний конденсатор увімкнений у зворотній полярності.`);
    if (["A_LED", "A_IR_LED", "A_LASER_DIODE"].includes(component.kind)) {
        const limit = Math.max(0.001, safeFinite(component.props.maxCurrent, 0.03));
        if (result.current > limit)
            warnings.push(`${label}: струм LED ${formatEngineering(result.current, "А")} перевищує рекомендовані ${formatEngineering(limit, "А")}.`);
        if (result.voltage < -Math.abs(safeFinite(component.props.reverseVoltage, 5)))
            warnings.push(`${label}: перевищено зворотну напругу LED.`);
    }
    if (component.kind === "A_RGB_LED") {
        const k = pinVoltages.get(`${component.id}:K`) ?? 0;
        const limit = Math.max(0.001, safeFinite(component.props.maxCurrentPerChannel, 0.03));
        const resistance = posValue(component.props.onResistance, 15, 1e-6);
        const temp = safeFinite(component.props.temperatureC, 25);
        for (const [pin, forward] of [["R", safeFinite(component.props.redForwardVoltage, 1.9)], ["G", safeFinite(component.props.greenForwardVoltage, 2.2)], ["B", safeFinite(component.props.blueForwardVoltage, 3)]]) {
            const current = Math.max(0, solveShockleyWithSeriesR((pinVoltages.get(`${component.id}:${pin}`) ?? 0) - k, forward, resistance, 1e9, 2, 0.01, temp).current);
            if (current > limit)
                warnings.push(`${label}: канал ${pin} перевищує ${formatEngineering(limit, "А")}.`);
        }
    }
    if (component.kind === "A_VREG_FIXED") {
        const vin = (pinVoltages.get(`${component.id}:IN`) ?? 0) - (pinVoltages.get(`${component.id}:GND`) ?? 0);
        const required = safeFinite(component.props.outputVoltage, 5) + safeFinite(component.props.dropoutVoltage, 2);
        if (vin > 0 && vin < required)
            warnings.push(`${label}: недостатня вхідна напруга для стабілізації; вихід працює в dropout.`);
        const maxInput = Math.max(0, safeFinite(component.props.maxInputVoltage, 0));
        if (maxInput > 0 && vin > maxInput)
            warnings.push(`${label}: перевищено максимальну вхідну напругу ${formatEngineering(maxInput, "В")}.`);
    }
    if (component.kind === "A_LM317") {
        const vin = (pinVoltages.get(`${component.id}:IN`) ?? 0) - (pinVoltages.get(`${component.id}:ADJ`) ?? 0);
        if (vin < safeFinite(component.props.referenceVoltage, 1.25) + safeFinite(component.props.dropoutVoltage, 2.2))
            warnings.push(`${label}: LM317 працює в dropout.`);
    }
    if (component.kind === "A_DC_MOTOR" && absVoltage > Math.abs(safeFinite(component.props.nominalVoltage, 12)) * 1.25)
        warnings.push(`${label}: напруга двигуна суттєво вища за номінальну.`);
    return warnings;
}
function nonlinearDiodeCurrent(voltage, forwardVoltage, seriesResistance, offResistance, idealityFactor = 1.8, referenceCurrent = 0.001, temperatureC = 25) {
    return solveShockleyWithSeriesR(voltage, forwardVoltage, seriesResistance, offResistance, idealityFactor, referenceCurrent, temperatureC).current;
}
function diodeCurrent(component, voltage) {
    if (component.kind === "A_ZENER_DIODE") {
        const forward = Math.max(0.01, Math.abs(safeFinite(component.props.forwardVoltage, 0.7)));
        const zener = Math.max(0.01, Math.abs(safeFinite(component.props.zenerVoltage, 5.1)));
        const onResistance = posValue(component.props.onResistance, 5, 1e-6);
        if (voltage > forward)
            return (voltage - forward) / onResistance;
        if (voltage < -zener)
            return (voltage + zener) / onResistance;
        return voltage / 1e9;
    }
    const dp = getShockleyDiodeParams(component);
    return solveShockleyWithSeriesR(voltage, dp.forwardVoltage, dp.onResistance, dp.offResistance, dp.idealityFactor, dp.referenceCurrent, dp.temperatureC).current;
}
function evalReedSwitchClosed(component) {
    const field = Math.abs(safeFinite(component.props.magneticFieldMilliTesla, 0));
    const operate = Math.max(0, safeFinite(component.props.operateFieldMilliTesla, 5));
    const release = Math.max(0, Math.min(operate, safeFinite(component.props.releaseFieldMilliTesla, 2)));
    return component.state.closed === true ? field >= release : field >= operate;
}
function evalTiltSwitchClosed(component) {
    const angle = Math.abs(safeFinite(component.props.angleDeg, 0));
    const close = Math.max(0, safeFinite(component.props.closeAngleDeg, 30));
    const hysteresis = Math.max(0, safeFinite(component.props.hysteresisDeg, 5));
    return component.state.closed === true ? angle >= Math.max(0, close - hysteresis) : angle >= close;
}
function evalRelayEnergized(component, pinVoltages) {
    const coil = Math.abs((pinVoltages.get(`${component.id}:COIL1`) ?? 0) - (pinVoltages.get(`${component.id}:COIL2`) ?? 0));
    return component.state.energized === true
        ? coil >= safeFinite(component.props.releaseVoltage, 2)
        : coil >= safeFinite(component.props.operateVoltage, 5);
}
function evalAnalogSwitchClosed(component, pinVoltages) {
    const control = (pinVoltages.get(`${component.id}:CTRL`) ?? 0) - (pinVoltages.get(`${component.id}:GND`) ?? 0);
    const threshold = safeFinite(component.props.thresholdVoltage, 2.5);
    const hysteresis = Math.max(0, safeFinite(component.props.hysteresis, 0.1));
    return component.state.closed === true ? control >= threshold - hysteresis / 2 : control > threshold + hysteresis / 2;
}
function updateInstantaneousVisualStates(component, result, pinVoltages, time, pinConnected, nodeOf, digitalBitByNode) {
    const vPin = (id) => pinVoltages.get(`${component.id}:${id}`) ?? 0;
    switch (component.kind) {
        case "A_VOLTMETER":
        case "A_VOLTAGE_PROBE":
            component.state.displayValue = result.voltage;
            break;
        case "A_AMMETER":
        case "A_CURRENT_PROBE":
            component.state.displayValue = result.current;
            break;
        case "A_FUNCTION_GEN":
            component.state.instantVoltage = functionGenVoltage(component, time);
            break;
        case "A_PWM_SOURCE":
            component.state.instantVoltage = pwmSourceVoltage(component, time);
            break;
        case "A_MULTIMETER": {
            const mode = resolveMultimeterMode(component.props);
            const prevMode = String(component.state.lastMode ?? mode).toUpperCase();
            if (prevMode !== mode) {
                component.state.rmsAccum = 0;
                component.state.sampleCount = 0;
                component.state.lastMode = mode;
            }
            if (mode === "VDC") {
                component.state.displayValue = result.voltage;
                component.state.displayUnit = "В";
                component.state.overload = false;
                component.state.displayText = formatEngineering(result.voltage, "В");
            }
            else if (mode === "IDC") {
                component.state.displayValue = result.current;
                component.state.displayUnit = "А";
                component.state.overload = false;
                component.state.displayText = formatEngineering(result.current, "А");
            }
            else if (mode === "VAC" || mode === "IAC") {
                const unit = mode === "VAC" ? "В" : "А";
                component.state.displayUnit = unit;
                if (safeFinite(component.state.sampleCount, 0) <= 0) {
                    const absSample = Math.abs(mode === "VAC" ? result.voltage : result.current);
                    component.state.displayValue = absSample;
                    component.state.overload = false;
                    component.state.displayText = formatEngineering(absSample, unit);
                }
            }
            else if (mode === "DB") {
                const db = 20 * Math.log10(Math.max(1e-6, Math.abs(result.voltage) / 0.7746));
                component.state.displayValue = db;
                component.state.displayUnit = "дБ";
                component.state.overload = false;
                component.state.displayText = `${Number(db.toFixed(2))} дБ`;
            }
            else if (mode === "OHM") {
                const iTest = posValue(component.props.testCurrent, 0.001, 1e-6);
                const rNorton = 5 / iTest;
                const iExt = iTest - result.voltage / rNorton;
                if (iExt > 1e-12 && result.voltage >= -1e-6) {
                    const measuredR = Math.max(0, result.voltage / iExt);
                    if (measuredR <= 50000000) {
                        component.state.displayValue = measuredR;
                        component.state.overload = false;
                        component.state.displayText = formatEngineering(measuredR, "Ω");
                    }
                    else {
                        component.state.displayValue = 50000000;
                        component.state.overload = true;
                        component.state.displayText = "OL";
                    }
                }
                else {
                    component.state.displayValue = 50000000;
                    component.state.overload = true;
                    component.state.displayText = "OL";
                }
                component.state.displayUnit = "Ω";
            }
            break;
        }
        case "A_WATTMETER": {
            const pInst = result.voltage * result.current;
            component.state.voltageV = result.voltage;
            component.state.currentA = result.current;
            component.state.powerW = pInst;
            component.state.displayValue = pInst;
            if (safeFinite(component.state.sampleCount, 0) <= 0) {
                component.state.powerFactor = 1;
            }
            break;
        }
        case "A_BODE_PLOTTER": {
            const vIn = vPin("IN+") - vPin("IN-");
            const vOut = vPin("OUT+") - vPin("OUT-");
            component.state.lastIn = vIn;
            component.state.lastOut = vOut;
            const ratio = Math.abs(vIn) > 1e-9 ? Math.abs(vOut) / Math.abs(vIn) : 0;
            component.state.gainDb = ratio > 1e-12 ? clampFinite(20 * Math.log10(ratio), -200, 200) : -200;
            break;
        }
        case "A_SCHMITT_TRIGGER": {
            const gndV = pinConnected(component, "GND") ? vPin("GND") : 0;
            component.state.high = evalSchmittHigh(component, vPin("IN") - gndV);
            break;
        }
        case "A_DAC_8BIT": {
            const gndV = pinConnected(component, "GND") ? vPin("GND") : 0;
            component.state.code = readDac8Code(component, nodeOf, vPin, digitalBitByNode, gndV);
            component.state.outputVoltage = result.voltage;
            break;
        }
        case "A_ADC_8BIT": {
            const vref = posValue(component.props.vref, 5.0, 1e-6);
            component.state.measuredVoltage = result.voltage;
            component.state.code = Math.max(0, Math.min(255, Math.round((result.voltage / vref) * 255)));
            break;
        }
        case "A_BRIDGE_H": {
            const gndV = pinConnected(component, "GND") ? vPin("GND") : 0;
            const { mode } = readBridgeHState(component, nodeOf, vPin, digitalBitByNode, gndV);
            component.state.mode = mode;
            component.state.outputCurrent = result.current;
            break;
        }
        case "A_OSCILLOSCOPE_2CH": {
            component.state.lastA = (pinVoltages.get(`${component.id}:A+`) ?? 0) - (pinVoltages.get(`${component.id}:A-`) ?? 0);
            component.state.lastB = (pinVoltages.get(`${component.id}:B+`) ?? 0) - (pinVoltages.get(`${component.id}:B-`) ?? 0);
            component.state.lastExt = (pinVoltages.get(`${component.id}:EXT+`) ?? 0) - (pinVoltages.get(`${component.id}:EXT-`) ?? 0);
            break;
        }
        case "A_PHOTODIODE":
            component.state.photoCurrent = Math.abs(result.current);
            break;
        case "A_PHOTOTRANSISTOR":
        case "A_PHOTO_DARLINGTON":
            component.state.active = clampFinite(safeFinite(component.props.illumination, 0.5), 0, 1) >= clampFinite(safeFinite(component.props.lightThreshold, component.kind === "A_PHOTO_DARLINGTON" ? 0.02 : 0.1), 0, 1);
            break;
        case "A_OPTOCOUPLER":
            component.state.active = result.current > 0.00005;
            break;
        case "A_LED":
        case "A_IR_LED":
        case "A_LASER_DIODE": {
            const threshold = component.kind === "A_LASER_DIODE" ? Math.max(1e-6, safeFinite(component.props.thresholdCurrent, 0.025)) : 0.02;
            const forwardCurrent = Math.max(0, result.current);
            component.state.brightness = clampFinite(forwardCurrent / threshold, 0, 1.5);
            component.state.emitting = component.kind === "A_LASER_DIODE" ? forwardCurrent >= threshold : forwardCurrent > 1e-6;
            break;
        }
        case "A_LAMP":
            component.state.brightness = clampFinite(Math.abs(result.power) / Math.max(1e-6, Math.abs(safeFinite(component.props.nominalPower, 10))), 0, 1.5);
            break;
        case "A_BUZZER":
            component.state.active = Math.abs(result.voltage) >= Math.abs(safeFinite(component.props.nominalVoltage, 5)) * 0.5;
            break;
        case "A_SPEAKER":
            component.state.level = clampFinite(Math.sqrt(Math.abs(result.power) / Math.max(1e-6, Math.abs(safeFinite(component.props.nominalPower, 1)))), 0, 1);
            break;
        case "A_REED_SWITCH":
            component.state.closed = evalReedSwitchClosed(component);
            break;
        case "A_TILT_SWITCH":
            component.state.closed = evalTiltSwitchClosed(component);
            break;
        case "A_RELAY":
        case "A_RELAY_SPDT":
            component.state.energized = evalRelayEnergized(component, pinVoltages);
            break;
        case "A_ANALOG_SWITCH":
            component.state.closed = evalAnalogSwitchClosed(component, pinVoltages);
            break;
        case "A_DUAL_COLOR_LED": {
            const k = pinVoltages.get(`${component.id}:K`) ?? 0;
            const resistance = posValue(component.props.onResistance, 15, 1e-6);
            const temp = safeFinite(component.props.temperatureC, 25);
            const redCurrent = Math.max(0, solveShockleyWithSeriesR((pinVoltages.get(`${component.id}:R`) ?? 0) - k, Math.max(0.01, Math.abs(safeFinite(component.props.redForwardVoltage, 1.9))), resistance, 1e9, 2, 0.01, temp).current);
            const greenCurrent = Math.max(0, solveShockleyWithSeriesR((pinVoltages.get(`${component.id}:G`) ?? 0) - k, Math.max(0.01, Math.abs(safeFinite(component.props.greenForwardVoltage, 2.2))), resistance, 1e9, 2, 0.01, temp).current);
            component.state.redBrightness = clampFinite(redCurrent / 0.02, 0, 1);
            component.state.greenBrightness = clampFinite(greenCurrent / 0.02, 0, 1);
            break;
        }
        case "A_RGB_LED": {
            const k = pinVoltages.get(`${component.id}:K`) ?? 0;
            const resistance = posValue(component.props.onResistance, 15, 1e-6);
            const temp = safeFinite(component.props.temperatureC, 25);
            const channel = (pin, forward) => Math.max(0, solveShockleyWithSeriesR((pinVoltages.get(`${component.id}:${pin}`) ?? 0) - k, Math.max(0.01, Math.abs(forward)), resistance, 1e9, 2, 0.01, temp).current);
            component.state.redBrightness = clampFinite(channel("R", safeFinite(component.props.redForwardVoltage, 1.9)) / 0.02, 0, 1);
            component.state.greenBrightness = clampFinite(channel("G", safeFinite(component.props.greenForwardVoltage, 2.2)) / 0.02, 0, 1);
            component.state.blueBrightness = clampFinite(channel("B", safeFinite(component.props.blueForwardVoltage, 3)) / 0.02, 0, 1);
            break;
        }
    }
}
function updateAnalogState(component, result, pinVoltages, dt, time, diacLatched, _integrationMethod) {
    switch (component.kind) {
        case "A_MULTIMETER": {
            const mode = resolveMultimeterMode(component.props);
            if (mode === "VAC" || mode === "IAC") {
                const sample = mode === "VAC" ? result.voltage : result.current;
                const nextCount = safeFinite(component.state.sampleCount, 0) + 1;
                const alpha = Math.max(1 / Math.min(nextCount, 200), clampFinite(1 - Math.exp(-dt / 0.06), 0.005, 0.2));
                const prevAccum = nextCount <= 1 ? sample * sample : safeFinite(component.state.rmsAccum, 0);
                const nextAccum = prevAccum + alpha * (sample * sample - prevAccum);
                const rms = Math.sqrt(Math.max(0, nextAccum));
                const unit = mode === "VAC" ? "В" : "А";
                component.state.rmsAccum = nextAccum;
                component.state.sampleCount = nextCount;
                component.state.displayValue = rms;
                component.state.displayUnit = unit;
                component.state.overload = false;
                component.state.displayText = formatEngineering(rms, unit);
            }
            break;
        }
        case "A_WATTMETER": {
            const vInst = result.voltage;
            const iInst = result.current;
            const pInst = vInst * iInst;
            const nextCount = safeFinite(component.state.sampleCount, 0) + 1;
            const alpha = Math.max(1 / Math.min(nextCount, 200), clampFinite(1 - Math.exp(-dt / 0.06), 0.005, 0.2));
            const prevP = nextCount <= 1 ? pInst : safeFinite(component.state.avgPowerW, pInst);
            const prevV2 = nextCount <= 1 ? vInst * vInst : safeFinite(component.state.vRmsAccum, vInst * vInst);
            const prevI2 = nextCount <= 1 ? iInst * iInst : safeFinite(component.state.iRmsAccum, iInst * iInst);
            const avgPowerW = prevP + alpha * (pInst - prevP);
            const vRmsAccum = prevV2 + alpha * (vInst * vInst - prevV2);
            const iRmsAccum = prevI2 + alpha * (iInst * iInst - prevI2);
            const apparent = Math.sqrt(Math.max(0, vRmsAccum)) * Math.sqrt(Math.max(0, iRmsAccum));
            const powerFactor = apparent > 1e-12 ? clampFinite(avgPowerW / apparent, -1, 1) : 1;
            component.state.powerW = avgPowerW;
            component.state.displayValue = avgPowerW;
            component.state.avgPowerW = avgPowerW;
            component.state.voltageV = vInst;
            component.state.currentA = iInst;
            component.state.powerFactor = powerFactor;
            component.state.vRmsAccum = vRmsAccum;
            component.state.iRmsAccum = iRmsAccum;
            component.state.sampleCount = nextCount;
            break;
        }
        case "A_FREQUENCY_METER": {
            const threshold = safeFinite(component.props.thresholdVoltage, 2.5);
            const hysteresis = Math.max(0, safeFinite(component.props.hysteresis, 0.1));
            const high = threshold + hysteresis / 2;
            const low = threshold - hysteresis / 2;
            const input = result.voltage;
            const armed = component.state.armed !== false;
            if (armed && input >= high) {
                const previousCrossing = Number(component.state.lastCrossingTime ?? NaN);
                if (Number.isFinite(previousCrossing) && time > previousCrossing)
                    component.state.frequencyHz = 1 / Math.max(1e-9, time - previousCrossing);
                component.state.lastCrossingTime = time;
                component.state.armed = false;
            }
            else if (!armed && input <= low) {
                component.state.armed = true;
            }
            const last = Number(component.state.lastCrossingTime ?? NaN);
            if (Number.isFinite(last) && time - last > Math.max(0.1, safeFinite(component.props.timeoutSeconds, 2)))
                component.state.frequencyHz = 0;
            component.state.previousInput = input;
            break;
        }
        case "A_CAPACITOR":
        case "A_ELECTROLYTIC_CAPACITOR":
        case "A_VARIABLE_CAPACITOR": {
            component.state.previousVoltage = result.voltage;
            component.state.previousCurrent = result.current;
            component.state.lastCurrent = result.current;
            break;
        }
        case "A_VARACTOR": {
            const previous = safeFinite(component.state.previousVoltage, safeFinite(component.props.initialVoltage, 0));
            const capacitance = varactorCapacitance(component, result.voltage);
            component.state.previousVoltage = result.voltage;
            component.state.effectiveCapacitance = capacitance;
            component.state.lastCurrent = capacitance * (result.voltage - previous) / dt;
            break;
        }
        case "A_CRYSTAL": {
            const previousVoltage = safeFinite(component.state.previousVoltage, 0);
            const capacitance = Math.max(1e-15, posValue(component.props.motionalCapacitance, 20e-12, 1e-15) + posValue(component.props.parallelCapacitance, 5e-12, 1e-15));
            const previousCurrent = safeFinite(component.state.previousCurrent, 0);
            const inductance = posValue(component.props.motionalInductance, 0.01, 1e-12);
            const nextCurrent = previousCurrent + dt / inductance * result.voltage;
            component.state.previousVoltage = result.voltage;
            component.state.previousCurrent = nextCurrent;
            component.state.lastCurrent = result.voltage / posValue(component.props.seriesResistance, 30, 1e-6) + capacitance * (result.voltage - previousVoltage) / dt + nextCurrent;
            break;
        }
        case "A_INDUCTOR":
        case "A_VARIABLE_INDUCTOR": {
            component.state.previousCurrent = result.current;
            component.state.previousVoltage = result.voltage;
            break;
        }
        case "A_FERRITE_BEAD": {
            component.state.previousCurrent = result.current;
            break;
        }
        case "A_FUSE":
            component.state.blown = component.state.blown === true || Math.abs(result.current) > Math.max(0, safeFinite(component.props.ratedCurrent, 1));
            break;
        case "A_DIAC": {
            const voltage = (pinVoltages.get(`${component.id}:1`) ?? 0) - (pinVoltages.get(`${component.id}:2`) ?? 0);
            const breakover = Math.abs(safeFinite(component.props.breakoverVoltage, 32));
            const holding = Math.max(0, safeFinite(component.props.holdingCurrent, 0.002));
            const triggered = diacLatched.has(component.id) || Math.abs(voltage) >= breakover;
            component.state.latched = Math.abs(voltage) >= breakover || (triggered && Math.abs(result.current) >= holding);
            break;
        }
        case "A_SCR": {
            const gate = (pinVoltages.get(`${component.id}:G`) ?? 0) - (pinVoltages.get(`${component.id}:K`) ?? 0);
            const anode = (pinVoltages.get(`${component.id}:A`) ?? 0) - (pinVoltages.get(`${component.id}:K`) ?? 0);
            const triggered = gate >= safeFinite(component.props.gateTriggerVoltage, 0.8) && anode > 0;
            component.state.latched = triggered || (component.state.latched === true && Math.abs(result.current) >= Math.max(0, safeFinite(component.props.holdingCurrent, 0.005)));
            break;
        }
        case "A_TRIAC": {
            const gate = Math.abs((pinVoltages.get(`${component.id}:G`) ?? 0) - (pinVoltages.get(`${component.id}:MT1`) ?? 0));
            const triggered = gate >= safeFinite(component.props.gateTriggerVoltage, 0.8);
            component.state.latched = triggered || (component.state.latched === true && Math.abs(result.current) >= Math.max(0, safeFinite(component.props.holdingCurrent, 0.005)));
            break;
        }
        case "A_DC_MOTOR":
        case "A_DC_FAN": {
            const rpm = safeFinite(component.state.speedRpm, 0);
            const omega = rpm * 2 * Math.PI / 60;
            const nominalVoltage = Math.max(0.1, Math.abs(safeFinite(component.props.nominalVoltage, 12)));
            const noLoadRpm = Math.max(1, Math.abs(safeFinite(component.props.noLoadSpeedRpm, component.kind === "A_DC_FAN" ? 2400 : 6000)));
            const noLoadOmega = noLoadRpm * 2 * Math.PI / 60;
            const torqueConstant = Math.max(1e-6, safeFinite(component.props.torqueConstant, nominalVoltage / noLoadOmega));
            const inertia = Math.max(1e-9, safeFinite(component.props.rotorInertia, 0.00001));
            const friction = Math.max(0, safeFinite(component.props.viscousFriction, torqueConstant * Math.abs(result.current) / Math.max(1, noLoadOmega)));
            const loadTorque = Math.max(0, safeFinite(component.props.loadTorque, 0));
            const fanLoad = component.kind === "A_DC_FAN" ? Math.max(0, safeFinite(component.props.fanLoadCoefficient, 1e-8)) * omega * Math.abs(omega) : 0;
            const driveTorque = torqueConstant * result.current;
            const opposing = friction * omega + Math.sign(omega || driveTorque) * (loadTorque + fanLoad);
            const nextOmega = omega + dt * (driveTorque - opposing) / inertia;
            component.state.speedRpm = clampFinite(nextOmega * 60 / (2 * Math.PI), -noLoadRpm * 2, noLoadRpm * 2);
            component.state.torqueNm = driveTorque;
            break;
        }
        case "A_SOLENOID": {
            const previous = safeFinite(component.state.previousCurrent, 0);
            const resistance = posValue(component.props.resistance, 24, 1e-6);
            const inductance = posValue(component.props.inductance, 0.05, 1e-12);
            const next = (result.voltage + inductance / dt * previous) / (resistance + inductance / dt);
            component.state.previousCurrent = next;
            component.state.forceNewton = Math.max(0, safeFinite(component.props.forcePerAmpSquared, 4)) * next * next;
            break;
        }
        case "A_HEATER": {
            const ambient = safeFinite(component.props.ambientTemperatureC, 25);
            const thermalResistance = posValue(component.props.thermalResistanceCPerW, 8, 1e-6);
            const thermalCapacity = posValue(component.props.thermalCapacityJPerC, 20, 1e-6);
            const temperature = safeFinite(component.state.temperatureC, ambient);
            const coolingPower = (temperature - ambient) / thermalResistance;
            component.state.temperatureC = temperature + dt * (Math.abs(result.power) - coolingPower) / thermalCapacity;
            component.state.overTemperature = Number(component.state.temperatureC) > safeFinite(component.props.maxTemperatureC, 250);
            break;
        }
        case "A_TIMER_555": {
            const gnd = pinVoltages.get(`${component.id}:GND`) ?? 0;
            const vcc = Math.max(0, (pinVoltages.get(`${component.id}:VCC`) ?? 0) - gnd);
            const reset = (pinVoltages.get(`${component.id}:RESET`) ?? 0) - gnd;
            const trigger = (pinVoltages.get(`${component.id}:TRIG`) ?? 0) - gnd;
            const threshold = (pinVoltages.get(`${component.id}:THRESH`) ?? 0) - gnd;
            const control = (pinVoltages.get(`${component.id}:CTRL`) ?? 0) - gnd;
            const upper = vcc > 0.05 && control > 0.05 ? control : 2 * vcc / 3;
            const lower = upper / 2;
            let high = component.state.outputHigh === true;
            if (reset < safeFinite(component.props.resetThreshold, 0.7))
                high = false;
            else if (trigger < lower)
                high = true;
            else if (threshold > upper)
                high = false;
            component.state.outputHigh = high;
            break;
        }
        case "A_PIEZO": {
            const previousVoltage = safeFinite(component.state.previousVoltage, 0);
            const capacitance = posValue(component.props.capacitance, 20e-9, 1e-15);
            component.state.lastCurrent = capacitance * (result.voltage - previousVoltage) / dt;
            component.state.previousVoltage = result.voltage;
            component.state.previousForce = safeFinite(component.props.forceNewton, 0);
            break;
        }
        case "A_VREG_FIXED":
        case "A_LM317":
            component.state.lastOutputCurrent = Math.abs(result.current);
            component.state.currentLimited = Math.abs(result.current) >= Math.max(0.001, posValue(component.props.currentLimit, 1, 0.001));
            break;
        case "A_OP_AMP":
            component.state.lastOutputCurrent = Math.abs(result.current);
            break;
        case "A_COMPARATOR": {
            component.state.lastOutputCurrent = Math.abs(result.current);
            const hysteresis = Math.max(0, safeFinite(component.props.hysteresis, 0.01));
            const previousHigh = component.state.high === true;
            const diff = (pinVoltages.get(`${component.id}:IN+`) ?? 0) - (pinVoltages.get(`${component.id}:IN-`) ?? 0);
            component.state.high = previousHigh ? diff >= -hysteresis / 2 : diff > hysteresis / 2;
            break;
        }
    }
}
function safeFinite(value, fallback) {
    if (value === undefined || value === null || value === "")
        return fallback;
    const numeric = typeof value === "number" ? value : Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
}
function posValue(value, fallback, minPositive = 1e-9) {
    const numeric = safeFinite(value, fallback);
    const chosen = numeric > 0 ? numeric : fallback;
    return clampFinite(Math.max(minPositive, chosen), minPositive, 1e15);
}
function unique(values) { return [...new Set(values)]; }
function clampFinite(value, min, max) {
    if (!Number.isFinite(value))
        return min;
    return Math.max(min, Math.min(max, value));
}
