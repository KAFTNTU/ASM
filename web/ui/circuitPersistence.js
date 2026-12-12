import { getAnalogDefaults, isAnalogKind } from "./analogCircuit.js";
import { COMPONENT_LIBRARY, createComponent, createEmptyLogicProject, getComponentPins, isFreeWireEndpoint, } from "./logicCircuit.js";
export const CIRCUIT_SCHEMA_VERSION = 2;
const SCHEMA_VERSION_VALUE = CIRCUIT_SCHEMA_VERSION;
const ADUC_ADC_KIND = "A_ADUC_ADC_IN";
const VALID_SHEET_FORMATS = new Set(["A4", "A3", "A2", "A1", "A0"]);
const VOLATILE_STATE_KEYS = new Set([
    "lastToggleMs",
    "previousVoltage",
    "previousCurrent",
    "lastCurrent",
    "displayValue",
    "displayUnit",
    "displayText",
    "overload",
    "rmsAccum",
    "sampleCount",
    "lastMode",
    "instantVoltage",
    "powerW",
    "avgPowerW",
    "voltageV",
    "currentA",
    "powerFactor",
    "vRmsAccum",
    "iRmsAccum",
    "lastIn",
    "lastOut",
    "gainDb",
    "high",
    "code",
    "outputVoltage",
    "measuredVoltage",
    "adcCode",
    "outOfRange",
    "vrefVoltage",
    "mode",
    "outputCurrent",
    "lastByte",
    "lastTrig",
    "lastA",
    "lastB",
    "lastExt",
    "frequencyHz",
    "lastCrossingTime",
    "previousInput",
    "armed",
    "brightness",
    "redBrightness",
    "greenBrightness",
    "blueBrightness",
    "speedRpm",
    "torqueNm",
    "forceNewton",
    "overloaded",
    "lastOutputCurrent",
    "currentLimited",
    "effectiveCapacitance",
    "photoCurrent",
    "emitting",
    "overTemperature",
]);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const STATIC_KNOWN_KINDS = new Set([
    ...COMPONENT_LIBRARY.map((item) => item.kind),
    "PORT_IN",
    "PORT_OUT",
    "CUSTOM",
    ADUC_ADC_KIND,
]);
function isPlainObject(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isKnownComponentKind(kind) {
    if (typeof kind !== "string" || !kind)
        return false;
    return STATIC_KNOWN_KINDS.has(kind) || isAnalogKind(kind);
}
function defaultComponentSnapshot(kind) {
    if (kind === ADUC_ADC_KIND) {
        const analogDefaults = getAnalogDefaults(kind);
        if (analogDefaults)
            return analogDefaults;
        return {
            label: "AIN0",
            props: { channel: 0, vrefMode: "auto", inputResistance: 10000000 },
            state: {},
        };
    }
    const template = createComponent(kind, 0, 0);
    return {
        label: template.label,
        props: { ...template.props },
        state: { ...template.state },
    };
}
function resolveComponentPins(component, project) {
    const pins = getComponentPins(component, project);
    if (pins.length > 0)
        return pins;
    if (component.kind === ADUC_ADC_KIND) {
        return [
            { id: "AIN", label: "AIN", direction: "passive", domain: "analog", x: 0, y: 30 },
            { id: "GND", label: "GND", direction: "passive", domain: "power", x: 50, y: 60 },
        ];
    }
    return [];
}
function isValidRotation(value) {
    return value === 0 || value === 90 || value === 180 || value === 270;
}
function createFreshEmptyProject(name = "Нова логічна схема") {
    const empty = createEmptyLogicProject(name);
    return {
        ...empty,
        version: SCHEMA_VERSION_VALUE,
    };
}
function makeUniqueWireId(usedIds, basePrefix = "wire") {
    let index = 1;
    while (usedIds.has(`${basePrefix}_${index}`))
        index += 1;
    const id = `${basePrefix}_${index}`;
    usedIds.add(id);
    return id;
}
function hasSubcircuitCycle(circuits) {
    const incoming = new Map(Object.keys(circuits).map((id) => [id, 0]));
    for (const circuit of Object.values(circuits)) {
        for (const component of circuit.components) {
            const target = component.kind === "CUSTOM" ? component.subcircuitId : undefined;
            if (target !== undefined && incoming.has(target)) {
                incoming.set(target, incoming.get(target) + 1);
            }
        }
    }
    const ready = [...incoming].filter(([, count]) => count === 0).map(([id]) => id);
    for (let i = 0; i < ready.length; i += 1) {
        for (const component of circuits[ready[i]].components) {
            const target = component.kind === "CUSTOM" ? component.subcircuitId : undefined;
            if (target !== undefined && incoming.has(target)) {
                const remaining = incoming.get(target) - 1;
                incoming.set(target, remaining);
                if (remaining === 0)
                    ready.push(target);
            }
        }
    }
    return ready.length !== incoming.size;
}
export function parseProjectJsonText(jsonText) {
    if (typeof jsonText !== "string" || !jsonText.trim()) {
        return {
            project: null,
            migrated: false,
            warnings: [],
            errors: ["Файл проєкту порожній"],
        };
    }
    let parsed;
    try {
        parsed = JSON.parse(jsonText);
    }
    catch {
        return {
            project: null,
            migrated: false,
            warnings: [],
            errors: ["Пошкоджений JSON-файл схеми: не вдалося розібрати структуру"],
        };
    }
    return parseAndMigrateProject(parsed);
}
export function parseAndMigrateProject(raw) {
    const warnings = [];
    const errors = [];
    if (!isPlainObject(raw)) {
        return {
            project: null,
            migrated: false,
            warnings,
            errors: ["Некоректний формат проєкту: очікується JSON-об’єкт"],
        };
    }
    let migrated = false;
    const rawVersion = raw.version;
    if (rawVersion === undefined || rawVersion === null) {
        migrated = true;
        warnings.push("У файлі відсутня версія формату — виконано автоматичну міграцію до версії 2");
    }
    else if (rawVersion === 1) {
        migrated = true;
    }
    else if (rawVersion === CIRCUIT_SCHEMA_VERSION) {
        migrated = false;
    }
    else {
        return {
            project: null,
            migrated: false,
            warnings,
            errors: [
                `Непідтримувана версія формату проєкту (${String(rawVersion)}). Підтримуються версії 1 та ${CIRCUIT_SCHEMA_VERSION}.`,
            ],
        };
    }
    const rawCircuits = raw.circuits;
    if (!isPlainObject(rawCircuits)) {
        return {
            project: null,
            migrated,
            warnings,
            errors: ["У проєкті відсутній словник схем (circuits)"],
        };
    }
    const rootCircuitId = raw.rootCircuitId;
    if (typeof rootCircuitId !== "string" ||
        !rootCircuitId.trim() ||
        FORBIDDEN_KEYS.has(rootCircuitId) ||
        !Object.prototype.hasOwnProperty.call(rawCircuits, rootCircuitId)) {
        return {
            project: null,
            migrated,
            warnings,
            errors: ["Головну схему (rootCircuitId) не знайдено у проєкті"],
        };
    }
    let projectName = "Імпортована схема";
    if (typeof raw.name === "string" && raw.name.trim()) {
        projectName = raw.name.trim();
    }
    else {
        warnings.push("Назву проєкту не вказано — використано назву за замовчуванням");
    }
    const normalizedCircuits = {};
    const rawWiresByCircuit = new Map();
    const circuitKeys = Object.keys(rawCircuits).filter((key) => !FORBIDDEN_KEYS.has(key));
    // Pass 1: normalize circuits and components so subcircuit pins can be resolved in Pass 2.
    for (const circuitKey of circuitKeys) {
        const rawCircuit = rawCircuits[circuitKey];
        if (!isPlainObject(rawCircuit)) {
            errors.push(`Схема «${circuitKey}» має некоректну структуру`);
            continue;
        }
        // Navigation and custom-chip references use the dictionary key.
        const circuitId = circuitKey;
        if (typeof rawCircuit.id !== "string" || !rawCircuit.id.trim()) {
            warnings.push(`Схемі «${circuitKey}» відновлено відсутній ідентифікатор`);
        }
        else if (rawCircuit.id !== circuitKey) {
            warnings.push(`Ідентифікатор схеми «${rawCircuit.id}» узгоджено з ключем «${circuitKey}»`);
        }
        const circuitName = typeof rawCircuit.name === "string" && rawCircuit.name.trim()
            ? rawCircuit.name.trim()
            : circuitId;
        if (typeof rawCircuit.name !== "string" || !rawCircuit.name.trim()) {
            warnings.push(`Схемі «${circuitKey}» призначено назву за замовчуванням`);
        }
        if (!Array.isArray(rawCircuit.components)) {
            errors.push(`${circuitName}: відсутній або пошкоджений список елементів (components)`);
            continue;
        }
        if (!Array.isArray(rawCircuit.wires)) {
            errors.push(`${circuitName}: відсутній або пошкоджений список проводів (wires)`);
            continue;
        }
        const components = [];
        const seenComponentIds = new Set();
        for (let compIndex = 0; compIndex < rawCircuit.components.length; compIndex += 1) {
            const rawComp = rawCircuit.components[compIndex];
            if (!isPlainObject(rawComp)) {
                errors.push(`${circuitName}: елемент #${compIndex + 1} має некоректний формат`);
                continue;
            }
            if (typeof rawComp.id !== "string" || !rawComp.id.trim()) {
                errors.push(`${circuitName}: елемент #${compIndex + 1} не має коректного ідентифікатора`);
                continue;
            }
            const compId = rawComp.id.trim();
            if (seenComponentIds.has(compId)) {
                errors.push(`${circuitName}: знайдено дублікати ідентифікаторів елементів («${compId}»)`);
                continue;
            }
            seenComponentIds.add(compId);
            if (!isKnownComponentKind(rawComp.kind)) {
                errors.push(`${circuitName}: невідомий тип елемента «${String(rawComp.kind)}» (${compId})`);
                continue;
            }
            const kind = rawComp.kind;
            if (typeof rawComp.x !== "number" ||
                !Number.isFinite(rawComp.x) ||
                typeof rawComp.y !== "number" ||
                !Number.isFinite(rawComp.y)) {
                errors.push(`${circuitName}: елемент ${compId} має некоректні координати`);
                continue;
            }
            const defaults = defaultComponentSnapshot(kind);
            let label = defaults.label;
            if (typeof rawComp.label === "string") {
                label = rawComp.label;
            }
            else {
                warnings.push(`${circuitName}: елементу ${compId} відновлено підпис за замовчуванням`);
            }
            let rotation;
            if (rawComp.rotation !== undefined && rawComp.rotation !== null) {
                if (isValidRotation(rawComp.rotation)) {
                    rotation = rawComp.rotation;
                }
                else {
                    rotation = 0;
                    warnings.push(`${circuitName}: елемент ${label} мав некоректний поворот (${String(rawComp.rotation)}), скинуто на 0°`);
                }
            }
            const props = { ...defaults.props };
            if (rawComp.props === undefined || rawComp.props === null) {
                if (Object.keys(defaults.props).length > 0) {
                    warnings.push(`${circuitName}: для елемента ${label} відновлено параметри за замовчуванням`);
                }
            }
            else if (!isPlainObject(rawComp.props)) {
                warnings.push(`${circuitName}: некоректний об’єкт параметрів у ${label} — відновлено за замовчуванням`);
            }
            else {
                for (const [key, value] of Object.entries(rawComp.props)) {
                    if (FORBIDDEN_KEYS.has(key))
                        continue;
                    const defaultVal = defaults.props[key];
                    if (typeof value === "number") {
                        if (Number.isFinite(value)) {
                            props[key] = value;
                        }
                        else {
                            if (defaultVal !== undefined)
                                props[key] = defaultVal;
                            else
                                delete props[key];
                            warnings.push(`${circuitName}: параметр «${key}» елемента ${label} мав некоректне числове значення — відновлено за замовчуванням`);
                        }
                    }
                    else if (typeof value === "string" || typeof value === "boolean") {
                        if (typeof defaultVal === "number" && typeof value === "string") {
                            const numeric = Number(value);
                            if (Number.isFinite(numeric)) {
                                props[key] = numeric;
                            }
                            else {
                                props[key] = defaultVal;
                                warnings.push(`${circuitName}: параметр «${key}» елемента ${label} мав некоректне значення — відновлено за замовчуванням`);
                            }
                        }
                        else {
                            props[key] = value;
                        }
                    }
                    else if (value !== undefined) {
                        if (defaultVal !== undefined)
                            props[key] = defaultVal;
                        warnings.push(`${circuitName}: параметр «${key}» елемента ${label} мав некоректний тип — відновлено за замовчуванням`);
                    }
                }
            }
            const state = { ...defaults.state };
            if (rawComp.state === undefined || rawComp.state === null) {
                // Legacy files may omit state; defaults already applied.
            }
            else if (!isPlainObject(rawComp.state)) {
                warnings.push(`${circuitName}: некоректний стан елемента ${label} — скинуто до початкового`);
            }
            else {
                for (const [key, value] of Object.entries(rawComp.state)) {
                    if (FORBIDDEN_KEYS.has(key))
                        continue;
                    if (typeof value === "number") {
                        if (Number.isFinite(value))
                            state[key] = value;
                        else
                            warnings.push(`${circuitName}: очищено нескінченний стан «${key}» у ${label}`);
                    }
                    else if (typeof value === "string" || typeof value === "boolean") {
                        state[key] = value;
                    }
                }
            }
            // Always clear stale session-specific CLOCK timestamp so loaded clocks never freeze.
            if (kind === "CLOCK") {
                delete state.lastToggleMs;
            }
            let subcircuitId;
            if (kind === "CUSTOM") {
                if (typeof rawComp.subcircuitId !== "string" ||
                    !rawComp.subcircuitId.trim() ||
                    FORBIDDEN_KEYS.has(rawComp.subcircuitId) ||
                    !Object.prototype.hasOwnProperty.call(rawCircuits, rawComp.subcircuitId)) {
                    errors.push(`${circuitName}: мікросхема ${label} посилається на відсутню внутрішню схему`);
                    continue;
                }
                subcircuitId = rawComp.subcircuitId;
            }
            else if (typeof rawComp.subcircuitId === "string" && rawComp.subcircuitId.trim()) {
                subcircuitId = rawComp.subcircuitId.trim();
            }
            const normalizedComponent = {
                id: compId,
                kind,
                x: rawComp.x,
                y: rawComp.y,
                label,
                ...(rotation !== undefined ? { rotation } : {}),
                props,
                state,
                ...(subcircuitId !== undefined ? { subcircuitId } : {}),
            };
            components.push(normalizedComponent);
        }
        const notes = Array.isArray(rawCircuit.notes)
            ? rawCircuit.notes
                .filter((n) => isPlainObject(n) &&
                typeof n.id === "string" &&
                typeof n.x === "number" &&
                Number.isFinite(n.x) &&
                typeof n.y === "number" &&
                Number.isFinite(n.y) &&
                typeof n.text === "string")
                .map((n) => ({
                id: n.id,
                x: n.x,
                y: n.y,
                text: n.text,
                ...(typeof n.color === "string" && n.color.trim() ? { color: n.color.trim() } : {}),
            }))
            : undefined;
        let sheetFormat;
        if (rawCircuit.sheetFormat !== undefined && rawCircuit.sheetFormat !== null) {
            if (typeof rawCircuit.sheetFormat === "string" &&
                VALID_SHEET_FORMATS.has(rawCircuit.sheetFormat)) {
                sheetFormat = rawCircuit.sheetFormat;
            }
            else {
                warnings.push(`${circuitName}: некоректний формат аркуша (${String(rawCircuit.sheetFormat)}) — скинуто`);
            }
        }
        let symbolScale;
        if (rawCircuit.symbolScale !== undefined && rawCircuit.symbolScale !== null) {
            if (typeof rawCircuit.symbolScale === "number" && Number.isFinite(rawCircuit.symbolScale)) {
                symbolScale = Math.max(0.4, Math.min(2.0, rawCircuit.symbolScale));
            }
            else {
                warnings.push(`${circuitName}: некоректний масштаб елементів (${String(rawCircuit.symbolScale)}) — скинуто`);
            }
        }
        normalizedCircuits[circuitKey] = {
            id: circuitId,
            name: circuitName,
            components,
            wires: [],
            ...(notes && notes.length ? { notes } : {}),
            ...(sheetFormat !== undefined ? { sheetFormat } : {}),
            ...(symbolScale !== undefined ? { symbolScale } : {}),
        };
        rawWiresByCircuit.set(circuitKey, rawCircuit.wires);
    }
    const assembledProject = {
        version: SCHEMA_VERSION_VALUE,
        name: projectName,
        rootCircuitId,
        circuits: normalizedCircuits,
    };
    // Pass 2: validate and normalize wires using resolved pins.
    for (const [circuitKey, rawWires] of rawWiresByCircuit) {
        const circuit = normalizedCircuits[circuitKey];
        if (!circuit)
            continue;
        const componentsById = new Map(circuit.components.map((component) => [component.id, component]));
        const usedWireIds = new Set();
        for (let wireIndex = 0; wireIndex < rawWires.length; wireIndex += 1) {
            const rawWire = rawWires[wireIndex];
            if (!isPlainObject(rawWire)) {
                errors.push(`${circuit.name}: провід #${wireIndex + 1} має некоректний формат`);
                continue;
            }
            let wireId;
            if (typeof rawWire.id === "string" && rawWire.id.trim()) {
                const candidateId = rawWire.id.trim();
                if (usedWireIds.has(candidateId)) {
                    wireId = makeUniqueWireId(usedWireIds, candidateId);
                    warnings.push(`${circuit.name}: дублікат ідентифікатора проводу «${candidateId}» замінено на «${wireId}»`);
                }
                else {
                    wireId = candidateId;
                    usedWireIds.add(wireId);
                }
            }
            else {
                wireId = makeUniqueWireId(usedWireIds, "wire");
                warnings.push(`${circuit.name}: проводу без ідентифікатора призначено «${wireId}»`);
            }
            const rawFrom = rawWire.from;
            const rawTo = rawWire.to;
            if (!isPlainObject(rawFrom) ||
                !isPlainObject(rawTo) ||
                typeof rawFrom.componentId !== "string" ||
                !rawFrom.componentId.trim() ||
                typeof rawFrom.pinId !== "string" ||
                !rawFrom.pinId.trim() ||
                typeof rawTo.componentId !== "string" ||
                !rawTo.componentId.trim() ||
                typeof rawTo.pinId !== "string" ||
                !rawTo.pinId.trim()) {
                errors.push(`${circuit.name}: провід ${wireId} має некоректні кінці з’єднання`);
                continue;
            }
            const fromEndpoint = rawFrom;
            const toEndpoint = rawTo;
            const fromFree = isFreeWireEndpoint(fromEndpoint);
            const toFree = isFreeWireEndpoint(toEndpoint);
            const fromComp = fromFree ? undefined : componentsById.get(fromEndpoint.componentId);
            const toComp = toFree ? undefined : componentsById.get(toEndpoint.componentId);
            if ((!fromFree && !fromComp) || (!toFree && !toComp)) {
                errors.push(`${circuit.name}: провід ${wireId} посилається на відсутній елемент`);
                continue;
            }
            const sourcePin = fromComp && resolveComponentPins(fromComp, assembledProject).find((pin) => pin.id === rawFrom.pinId);
            const destPin = toComp && resolveComponentPins(toComp, assembledProject).find((pin) => pin.id === rawTo.pinId);
            if (!fromFree && !sourcePin) {
                errors.push(`${circuit.name}: провід ${wireId} має невідомий контакт ${rawFrom.pinId}`);
            }
            if (!toFree && !destPin) {
                errors.push(`${circuit.name}: провід ${wireId} має невідомий контакт ${rawTo.pinId}`);
            }
            if (sourcePin && destPin && fromComp && toComp) {
                const sourceDomain = sourcePin.domain ?? "digital";
                const destDomain = destPin.domain ?? "digital";
                const sourceAnalogPassive = sourcePin.direction === "passive" && sourceDomain !== "digital";
                const destAnalogPassive = destPin.direction === "passive" && destDomain !== "digital";
                const sourceDigitalOutput = sourcePin.direction === "output" && sourceDomain === "digital";
                const destDigitalInput = destPin.direction === "input" && destDomain === "digital";
                const compatible = (sourceAnalogPassive && destAnalogPassive) ||
                    (sourceDigitalOutput && destDigitalInput) ||
                    (sourceDigitalOutput && destAnalogPassive) ||
                    (sourceAnalogPassive && destDigitalInput);
                if (!compatible) {
                    errors.push(`${circuit.name}: провід ${wireId} з’єднує несумісні контакти (${fromComp.label}:${sourcePin.id} → ${toComp.label}:${destPin.id})`);
                }
            }
            let mode;
            if (rawWire.mode !== undefined && rawWire.mode !== null) {
                if (rawWire.mode === "wire" || rawWire.mode === "air") {
                    mode = rawWire.mode;
                }
                else {
                    errors.push(`${circuit.name}: провід ${wireId} має невідомий режим`);
                }
            }
            let netName;
            if (rawWire.netName !== undefined && rawWire.netName !== null) {
                if (typeof rawWire.netName === "string") {
                    netName = rawWire.netName;
                }
                else {
                    errors.push(`${circuit.name}: провід ${wireId} має некоректну назву мережі`);
                }
            }
            let color;
            if (rawWire.color !== undefined && rawWire.color !== null) {
                if (typeof rawWire.color === "string" && rawWire.color.trim()) {
                    color = rawWire.color.trim();
                }
                else {
                    warnings.push(`${circuit.name}: провід ${wireId} мав некоректний колір — скинуто`);
                }
            }
            let bendPoints;
            if (rawWire.bendPoints !== undefined && rawWire.bendPoints !== null) {
                if (!Array.isArray(rawWire.bendPoints)) {
                    errors.push(`${circuit.name}: провід ${wireId} має некоректні точки згину`);
                }
                else {
                    const validPoints = [];
                    let invalidCoord = false;
                    for (const point of rawWire.bendPoints) {
                        if (!isPlainObject(point) ||
                            typeof point.x !== "number" ||
                            !Number.isFinite(point.x) ||
                            typeof point.y !== "number" ||
                            !Number.isFinite(point.y)) {
                            invalidCoord = true;
                            break;
                        }
                        validPoints.push({ x: point.x, y: point.y });
                    }
                    if (invalidCoord) {
                        errors.push(`${circuit.name}: провід ${wireId} має некоректну координату точки згину`);
                    }
                    else {
                        bendPoints = validPoints;
                    }
                }
            }
            const normalizedWire = {
                id: wireId,
                from: {
                    componentId: fromEndpoint.componentId,
                    pinId: fromEndpoint.pinId,
                    ...(fromFree ? { freeX: fromEndpoint.freeX, freeY: fromEndpoint.freeY } : {}),
                },
                to: {
                    componentId: toEndpoint.componentId,
                    pinId: toEndpoint.pinId,
                    ...(toFree ? { freeX: toEndpoint.freeX, freeY: toEndpoint.freeY } : {}),
                },
                ...(color !== undefined ? { color } : {}),
                ...(mode !== undefined ? { mode } : {}),
                ...(netName !== undefined ? { netName } : {}),
                ...(bendPoints !== undefined ? { bendPoints } : {}),
            };
            circuit.wires.push(normalizedWire);
        }
    }
    if (errors.length === 0 && hasSubcircuitCycle(normalizedCircuits)) {
        errors.push("У проєкті виявлено циклічне вкладення мікросхем");
    }
    if (errors.length > 0 || !normalizedCircuits[rootCircuitId]) {
        return {
            project: null,
            migrated,
            warnings,
            errors: errors.length > 0 ? errors : ["Головну схему не вдалося відновити"],
        };
    }
    return {
        project: assembledProject,
        migrated,
        warnings,
        errors: [],
    };
}
export function sanitizeProjectForExport(project) {
    const cloned = JSON.parse(JSON.stringify(project));
    cloned.version = SCHEMA_VERSION_VALUE;
    for (const circuit of Object.values(cloned.circuits)) {
        if (circuit.sheetFormat !== undefined) {
            if (!VALID_SHEET_FORMATS.has(circuit.sheetFormat)) {
                delete circuit.sheetFormat;
            }
        }
        if (circuit.symbolScale !== undefined) {
            if (typeof circuit.symbolScale === "number" && Number.isFinite(circuit.symbolScale)) {
                circuit.symbolScale = Math.max(0.4, Math.min(2.0, circuit.symbolScale));
            }
            else {
                delete circuit.symbolScale;
            }
        }
        for (const component of circuit.components) {
            if (!isPlainObject(component.state)) {
                component.state = {};
                continue;
            }
            for (const key of Object.keys(component.state)) {
                if (VOLATILE_STATE_KEYS.has(key)) {
                    delete component.state[key];
                }
            }
        }
    }
    return cloned;
}
function getStorageSafe() {
    try {
        if (typeof globalThis === "undefined" || !("localStorage" in globalThis)) {
            return { storage: null, accessDenied: false };
        }
        const storage = globalThis.localStorage;
        if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
            return { storage: null, accessDenied: false };
        }
        return { storage, accessDenied: false };
    }
    catch {
        return { storage: null, accessDenied: true };
    }
}
export function safeLoadProjectFromStorage(storageKey) {
    const { storage, accessDenied } = getStorageSafe();
    if (accessDenied) {
        return {
            project: createFreshEmptyProject(),
            recovered: true,
            warning: "Локальне сховище браузера недоступне — відкрито порожню схему",
        };
    }
    if (!storage) {
        return {
            project: createFreshEmptyProject(),
            recovered: false,
            warning: null,
        };
    }
    let raw;
    try {
        raw = storage.getItem(storageKey);
    }
    catch {
        return {
            project: createFreshEmptyProject(),
            recovered: true,
            warning: "Не вдалося прочитати схему з локального сховища — відкрито порожню схему",
        };
    }
    if (raw === null || !raw.trim()) {
        return {
            project: createFreshEmptyProject(),
            recovered: false,
            warning: null,
        };
    }
    const parsed = parseProjectJsonText(raw);
    if (parsed.project) {
        return {
            project: parsed.project,
            recovered: false,
            warning: parsed.warnings.length > 0 ? parsed.warnings.join("; ") : null,
        };
    }
    const backupKey = `${storageKey}.backup`;
    let backupSaved = false;
    try {
        storage.setItem(backupKey, raw);
        backupSaved = true;
    }
    catch {
        // Best-effort backup; ignore storage quota/security errors.
    }
    return {
        project: createFreshEmptyProject(),
        recovered: true,
        warning: `Збережену схему пошкоджено (${parsed.errors[0] ?? "некоректний формат"}). ` +
            (backupSaved ? `Резервну копію збережено у «${backupKey}».` : "Не вдалося зберегти резервну копію.") +
            " Відкрито порожню схему.",
    };
}
export function safeSaveProjectToStorage(storageKey, project) {
    const { storage, accessDenied } = getStorageSafe();
    if (accessDenied || !storage) {
        return { ok: false, error: "Локальне сховище браузера недоступне" };
    }
    try {
        const sanitized = sanitizeProjectForExport(project);
        storage.setItem(storageKey, JSON.stringify(sanitized));
        return { ok: true, error: null };
    }
    catch (error) {
        const isQuota = (typeof DOMException !== "undefined" &&
            error instanceof DOMException &&
            (error.name === "QuotaExceededError" || error.code === 22)) ||
            (isPlainObject(error) && error.name === "QuotaExceededError");
        if (isQuota) {
            return {
                ok: false,
                error: "Недостатньо місця в локальному сховищі браузера. Збережіть схему у JSON-файл.",
            };
        }
        return {
            ok: false,
            error: `Не вдалося зберегти схему у браузері: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}
// ============================================================================
// Educational circuit examples
// ============================================================================
function makeExampleComponent(id, kind, x, y, label, props = {}, state = {}) {
    const defaults = defaultComponentSnapshot(kind);
    const component = {
        id,
        kind,
        x,
        y,
        label,
        props: { ...defaults.props, ...props },
        state: { ...defaults.state, ...state },
    };
    if (kind === "CLOCK") {
        delete component.state.lastToggleMs;
    }
    return component;
}
function makeExampleWire(id, fromComponentId, fromPinId, toComponentId, toPinId, bendPoints) {
    return {
        id,
        from: { componentId: fromComponentId, pinId: fromPinId },
        to: { componentId: toComponentId, pinId: toPinId },
        ...(bendPoints !== undefined ? { bendPoints } : {}),
    };
}
function buildExampleProject(projectName, circuitId, circuitName, components, wires) {
    return {
        version: SCHEMA_VERSION_VALUE,
        name: projectName,
        rootCircuitId: circuitId,
        circuits: {
            [circuitId]: {
                id: circuitId,
                name: circuitName,
                components,
                wires,
            },
        },
    };
}
function buildLedResistorExample() {
    const components = [
        makeExampleComponent("ex_led_vdc", "A_VDC", 100, 200, "V1", { voltage: 5 }),
        makeExampleComponent("ex_led_amm", "A_AMMETER", 200, 120, "A1", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_led_r1", "A_RESISTOR", 340, 130, "R1", { resistance: 220 }),
        makeExampleComponent("ex_led_d1", "A_LED", 480, 130, "LED1", { forwardVoltage: 2, onResistance: 10, color: "red" }),
        makeExampleComponent("ex_led_vm", "A_VOLTMETER", 470, 220, "V_LED", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_led_gnd", "A_GND", 110, 320, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_led_w1", "ex_led_vdc", "+", "ex_led_amm", "+", [{ x: 130, y: 150 }]),
        makeExampleWire("ex_led_w2", "ex_led_amm", "-", "ex_led_r1", "1", []),
        makeExampleWire("ex_led_w3", "ex_led_r1", "2", "ex_led_d1", "A", []),
        makeExampleWire("ex_led_w4", "ex_led_d1", "K", "ex_led_gnd", "1", [
            { x: 580, y: 150 },
            { x: 580, y: 300 },
            { x: 130, y: 300 },
        ]),
        makeExampleWire("ex_led_w5", "ex_led_vdc", "-", "ex_led_gnd", "1", []),
        makeExampleWire("ex_led_w6", "ex_led_d1", "A", "ex_led_vm", "+", [
            { x: 440, y: 150 },
            { x: 440, y: 250 },
        ]),
        makeExampleWire("ex_led_w7", "ex_led_d1", "K", "ex_led_vm", "-", [
            { x: 580, y: 150 },
            { x: 580, y: 250 },
        ]),
    ];
    return buildExampleProject("Світлодіод із резистором", "circuit_led_resistor", "Світлодіод із резистором", components, wires);
}
function buildVoltageDividerExample() {
    const components = [
        makeExampleComponent("ex_div_vdc", "A_VDC", 100, 200, "V1", { voltage: 5 }),
        makeExampleComponent("ex_div_amm", "A_AMMETER", 200, 120, "A1", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_div_r1", "A_RESISTOR", 340, 130, "R1", { resistance: 1000 }),
        makeExampleComponent("ex_div_r2", "A_RESISTOR", 480, 130, "R2", { resistance: 1000 }),
        makeExampleComponent("ex_div_vm", "A_VOLTMETER", 470, 220, "V_OUT", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_div_gnd", "A_GND", 110, 320, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_div_w1", "ex_div_vdc", "+", "ex_div_amm", "+", [{ x: 130, y: 150 }]),
        makeExampleWire("ex_div_w2", "ex_div_amm", "-", "ex_div_r1", "1", []),
        makeExampleWire("ex_div_w3", "ex_div_r1", "2", "ex_div_r2", "1", []),
        makeExampleWire("ex_div_w4", "ex_div_r2", "2", "ex_div_gnd", "1", [
            { x: 580, y: 150 },
            { x: 580, y: 300 },
            { x: 130, y: 300 },
        ]),
        makeExampleWire("ex_div_w5", "ex_div_vdc", "-", "ex_div_gnd", "1", []),
        makeExampleWire("ex_div_w6", "ex_div_r2", "1", "ex_div_vm", "+", [
            { x: 440, y: 150 },
            { x: 440, y: 250 },
        ]),
        makeExampleWire("ex_div_w7", "ex_div_r2", "2", "ex_div_vm", "-", [
            { x: 580, y: 150 },
            { x: 580, y: 250 },
        ]),
    ];
    return buildExampleProject("Подільник напруги з двох резисторів", "circuit_voltage_divider", "Подільник напруги", components, wires);
}
function buildPotAdcExample() {
    const adcKind = ADUC_ADC_KIND;
    const components = [
        makeExampleComponent("ex_adc_vdc", "A_VDC", 80, 160, "Vref 2.5V", { voltage: 2.5 }),
        makeExampleComponent("ex_adc_pot", "A_POTENTIOMETER", 260, 160, "RV1", {
            resistance: 10000,
            position: 0.5,
        }),
        makeExampleComponent("ex_adc_vm", "A_VOLTMETER", 460, 120, "V_AIN0", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_adc_in", adcKind, 460, 240, "AIN0", {
            channel: 0,
            vrefMode: "auto",
            inputResistance: 10000000,
        }),
        makeExampleComponent("ex_adc_gnd", "A_GND", 90, 360, "GND"),
    ];
    // Potentiometer: R(1, W) = R * position, R(W, 2) = R * (1 - position).
    // Pin 2 -> +2.5 V, Pin 1 -> GND so wiper voltage rises 0..2.5 V as position goes 0..1.
    const wires = [
        makeExampleWire("ex_adc_w1", "ex_adc_vdc", "+", "ex_adc_pot", "2", [
            { x: 110, y: 100 },
            { x: 360, y: 100 },
            { x: 360, y: 180 },
        ]),
        makeExampleWire("ex_adc_w2", "ex_adc_pot", "1", "ex_adc_gnd", "1", [
            { x: 220, y: 180 },
            { x: 220, y: 340 },
            { x: 110, y: 340 },
        ]),
        makeExampleWire("ex_adc_w3", "ex_adc_vdc", "-", "ex_adc_gnd", "1", []),
        makeExampleWire("ex_adc_w4", "ex_adc_pot", "W", "ex_adc_vm", "+", [
            { x: 290, y: 270 },
            { x: 420, y: 270 },
            { x: 420, y: 150 },
        ]),
        makeExampleWire("ex_adc_w5", "ex_adc_pot", "W", "ex_adc_in", "AIN", [
            { x: 290, y: 270 },
        ]),
        makeExampleWire("ex_adc_w6", "ex_adc_vm", "-", "ex_adc_gnd", "1", [
            { x: 600, y: 150 },
            { x: 600, y: 340 },
            { x: 110, y: 340 },
        ]),
        makeExampleWire("ex_adc_w7", "ex_adc_in", "GND", "ex_adc_gnd", "1", [
            { x: 510, y: 340 },
            { x: 110, y: 340 },
        ]),
    ];
    return buildExampleProject("Потенціометр і віртуальний ADC (ADuC841)", "circuit_pot_adc", "Потенціометр і ADC ADuC841", components, wires);
}
function buildButtonDigitalInExample() {
    const components = [
        makeExampleComponent("ex_btn_btn", "BUTTON", 120, 100, "Кнопка", {}, { value: 0 }),
        makeExampleComponent("ex_btn_in1", "ADUC_IN", 320, 100, "P3.2", { pin: "P3.2" }),
        makeExampleComponent("ex_btn_sw", "SWITCH", 120, 200, "Режим", {}, { value: 0 }),
        makeExampleComponent("ex_btn_in2", "ADUC_IN", 320, 200, "P3.3", { pin: "P3.3" }),
        makeExampleComponent("ex_btn_out", "ADUC_OUT", 120, 320, "P1.0", { pin: "P1.0" }),
        makeExampleComponent("ex_btn_led", "LED", 340, 290, "LED P1.0", { color: "green" }),
        makeExampleComponent("ex_btn_probe", "PROBE", 340, 370, "P1.0"),
    ];
    const wires = [
        makeExampleWire("ex_btn_w1", "ex_btn_btn", "out", "ex_btn_in1", "in", []),
        makeExampleWire("ex_btn_w2", "ex_btn_sw", "out", "ex_btn_in2", "in", []),
        makeExampleWire("ex_btn_w3", "ex_btn_out", "out", "ex_btn_led", "in", [
            { x: 280, y: 350 },
            { x: 280, y: 310 },
        ]),
        makeExampleWire("ex_btn_w4", "ex_btn_out", "out", "ex_btn_probe", "in", [
            { x: 280, y: 350 },
            { x: 280, y: 390 },
        ]),
    ];
    return buildExampleProject("Кнопка та цифровий вхід ADuC841", "circuit_button_digital_in", "Цифрові входи/виходи ADuC841", components, wires);
}
function buildLogicGateDemoExample() {
    const components = [
        makeExampleComponent("ex_gate_a", "SWITCH", 100, 120, "A", {}, { value: 0 }),
        makeExampleComponent("ex_gate_b", "SWITCH", 100, 260, "B", {}, { value: 0 }),
        makeExampleComponent("ex_gate_and", "AND", 300, 120, "AND", { inputCount: 2 }),
        makeExampleComponent("ex_gate_xor", "XOR", 300, 260, "XOR", { inputCount: 2 }),
        makeExampleComponent("ex_gate_led_and", "LED", 500, 100, "A·B", { color: "green" }),
        makeExampleComponent("ex_gate_probe_and", "PROBE", 500, 160, "AND"),
        makeExampleComponent("ex_gate_led_xor", "LED", 500, 240, "A⊕B", { color: "yellow" }),
        makeExampleComponent("ex_gate_probe_xor", "PROBE", 500, 300, "XOR"),
    ];
    const wires = [
        makeExampleWire("ex_gate_w1", "ex_gate_a", "out", "ex_gate_and", "in0", [
            { x: 230, y: 150 },
            { x: 230, y: 140 },
        ]),
        makeExampleWire("ex_gate_w2", "ex_gate_a", "out", "ex_gate_xor", "in0", [
            { x: 230, y: 150 },
            { x: 230, y: 280 },
        ]),
        makeExampleWire("ex_gate_w3", "ex_gate_b", "out", "ex_gate_and", "in1", [
            { x: 260, y: 290 },
            { x: 260, y: 160 },
        ]),
        makeExampleWire("ex_gate_w4", "ex_gate_b", "out", "ex_gate_xor", "in1", [
            { x: 260, y: 290 },
            { x: 260, y: 300 },
        ]),
        makeExampleWire("ex_gate_w5", "ex_gate_and", "out", "ex_gate_led_and", "in", [
            { x: 440, y: 150 },
            { x: 440, y: 120 },
        ]),
        makeExampleWire("ex_gate_w6", "ex_gate_and", "out", "ex_gate_probe_and", "in", [
            { x: 440, y: 150 },
            { x: 440, y: 180 },
        ]),
        makeExampleWire("ex_gate_w7", "ex_gate_xor", "out", "ex_gate_led_xor", "in", [
            { x: 440, y: 290 },
            { x: 440, y: 260 },
        ]),
        makeExampleWire("ex_gate_w8", "ex_gate_xor", "out", "ex_gate_probe_xor", "in", [
            { x: 440, y: 290 },
            { x: 440, y: 320 },
        ]),
    ];
    return buildExampleProject("Логічні елементи (AND та XOR) з індикаторами", "circuit_logic_gate_demo", "Логічні елементи AND та XOR", components, wires);
}
function buildRcTransientExample() {
    const components = [
        makeExampleComponent("ex_rc_vdc", "A_VDC", 80, 240, "V1", { voltage: 5 }),
        makeExampleComponent("ex_rc_sw", "A_SWITCH", 180, 180, "S1", {}, { closed: true }),
        makeExampleComponent("ex_rc_r1", "A_RESISTOR", 320, 190, "R1", { resistance: 10000 }),
        makeExampleComponent("ex_rc_c1", "A_CAPACITOR", 460, 190, "C1", {
            capacitance: 100e-6,
            initialVoltage: 0,
        }),
        makeExampleComponent("ex_rc_vm", "A_VOLTMETER", 450, 280, "V_C", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_rc_scope", "A_OSCILLOSCOPE_2CH", 580, 20, "XSC1", {
            voltsPerDivA: 2,
            voltsPerDivB: 2,
            timePerDiv: 0.5,
        }),
        makeExampleComponent("ex_rc_gnd", "A_GND", 90, 380, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_rc_w1", "ex_rc_vdc", "+", "ex_rc_sw", "1", [{ x: 110, y: 210 }]),
        makeExampleWire("ex_rc_w2", "ex_rc_sw", "2", "ex_rc_r1", "1", []),
        makeExampleWire("ex_rc_w3", "ex_rc_r1", "2", "ex_rc_c1", "1", []),
        makeExampleWire("ex_rc_w4", "ex_rc_c1", "2", "ex_rc_gnd", "1", [
            { x: 560, y: 210 },
            { x: 560, y: 360 },
            { x: 110, y: 360 },
        ]),
        makeExampleWire("ex_rc_w5", "ex_rc_vdc", "-", "ex_rc_gnd", "1", []),
        makeExampleWire("ex_rc_w6", "ex_rc_c1", "1", "ex_rc_vm", "+", [
            { x: 420, y: 210 },
            { x: 420, y: 310 },
        ]),
        makeExampleWire("ex_rc_w7", "ex_rc_c1", "2", "ex_rc_vm", "-", [
            { x: 560, y: 210 },
            { x: 560, y: 310 },
        ]),
        makeExampleWire("ex_rc_w8", "ex_rc_scope", "A+", "ex_rc_c1", "1", [
            { x: 620, y: 170 },
            { x: 420, y: 170 },
            { x: 420, y: 210 },
        ]),
        makeExampleWire("ex_rc_w9", "ex_rc_scope", "A-", "ex_rc_gnd", "1", [
            { x: 640, y: 360 },
            { x: 110, y: 360 },
        ]),
        makeExampleWire("ex_rc_w10", "ex_rc_scope", "B+", "ex_rc_sw", "2", [
            { x: 680, y: 160 },
            { x: 290, y: 160 },
            { x: 290, y: 210 },
        ]),
        makeExampleWire("ex_rc_w11", "ex_rc_scope", "B-", "ex_rc_gnd", "1", [
            { x: 700, y: 360 },
            { x: 110, y: 360 },
        ]),
    ];
    return buildExampleProject("RC-коло (перехідний процес)", "circuit_rc_transient", "Перехідний процес у RC-колі", components, wires);
}
function buildRcLowpassBodeExample() {
    const components = [
        makeExampleComponent("ex_bode_xfg", "A_FUNCTION_GEN", 60, 200, "XFG1", {
            waveform: "sine",
            frequency: 1000,
            amplitude: 5,
            offset: 0,
            dutyCycle: 0.5,
            phaseDeg: 0,
            outputResistance: 0.001,
        }),
        makeExampleComponent("ex_bode_r1", "A_RESISTOR", 260, 200, "R1", { resistance: 1000 }),
        makeExampleComponent("ex_bode_c1", "A_CAPACITOR", 400, 200, "C1", {
            capacitance: 100e-9,
            initialVoltage: 0,
        }),
        makeExampleComponent("ex_bode_prv", "A_VOLTAGE_PROBE", 400, 280, "PRV1"),
        makeExampleComponent("ex_bode_xbp", "A_BODE_PLOTTER", 280, 40, "XBP1", {
            startFreqHz: 10,
            stopFreqHz: 100000,
            pointsPerDecade: 20,
        }),
        makeExampleComponent("ex_bode_scope", "A_OSCILLOSCOPE_2CH", 540, 40, "XSC1", {
            voltsPerDivA: 2,
            voltsPerDivB: 2,
            timePerDiv: 0.0005,
        }),
        makeExampleComponent("ex_bode_gnd", "A_GND", 180, 380, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_bode_w1", "ex_bode_xfg", "+", "ex_bode_r1", "1", []),
        makeExampleWire("ex_bode_w2", "ex_bode_xfg", "COM", "ex_bode_gnd", "1", [{ x: 200, y: 240 }]),
        makeExampleWire("ex_bode_w3", "ex_bode_r1", "2", "ex_bode_c1", "1", []),
        makeExampleWire("ex_bode_w4", "ex_bode_c1", "2", "ex_bode_gnd", "1", [
            { x: 500, y: 220 },
            { x: 500, y: 360 },
            { x: 200, y: 360 },
        ]),
        makeExampleWire("ex_bode_w5", "ex_bode_r1", "2", "ex_bode_prv", "1", [
            { x: 360, y: 220 },
            { x: 360, y: 300 },
        ]),
        makeExampleWire("ex_bode_w6", "ex_bode_xbp", "IN+", "ex_bode_r1", "1", [
            { x: 230, y: 60 },
            { x: 230, y: 220 },
        ]),
        makeExampleWire("ex_bode_w7", "ex_bode_xbp", "IN-", "ex_bode_gnd", "1", [
            { x: 40, y: 100 },
            { x: 40, y: 360 },
            { x: 200, y: 360 },
        ]),
        makeExampleWire("ex_bode_w8", "ex_bode_xbp", "OUT+", "ex_bode_c1", "1", [
            { x: 430, y: 60 },
            { x: 430, y: 160 },
            { x: 360, y: 160 },
            { x: 360, y: 220 },
        ]),
        makeExampleWire("ex_bode_w9", "ex_bode_xbp", "OUT-", "ex_bode_c1", "2", [
            { x: 500, y: 100 },
            { x: 500, y: 220 },
        ]),
        makeExampleWire("ex_bode_w10", "ex_bode_scope", "A+", "ex_bode_r1", "1", [
            { x: 580, y: 180 },
            { x: 230, y: 180 },
            { x: 230, y: 220 },
        ]),
        makeExampleWire("ex_bode_w11", "ex_bode_scope", "A-", "ex_bode_gnd", "1", [
            { x: 600, y: 360 },
            { x: 200, y: 360 },
        ]),
        makeExampleWire("ex_bode_w12", "ex_bode_scope", "B+", "ex_bode_c1", "1", [
            { x: 640, y: 190 },
            { x: 360, y: 190 },
            { x: 360, y: 220 },
        ]),
        makeExampleWire("ex_bode_w13", "ex_bode_scope", "B-", "ex_bode_gnd", "1", [
            { x: 660, y: 360 },
            { x: 200, y: 360 },
        ]),
    ];
    return buildExampleProject("RC-фільтр нижніх частот і АЧХ (Bode Plotter)", "circuit_rc_lowpass_bode", "RC-фільтр нижніх частот і АЧХ", components, wires);
}
function buildOpampNoninvertingExample() {
    const components = [
        makeExampleComponent("ex_op_vin", "A_VDC", 80, 140, "VIN", { voltage: 1 }),
        makeExampleComponent("ex_op_u1", "A_OP_AMP", 280, 100, "U1", {
            gain: 100000,
            positiveRail: 12,
            negativeRail: -12,
            outputResistance: 10,
        }),
        makeExampleComponent("ex_op_rg", "A_RESISTOR", 160, 220, "Rg", { resistance: 10000 }),
        makeExampleComponent("ex_op_rf", "A_RESISTOR", 300, 220, "Rf", { resistance: 20000 }),
        makeExampleComponent("ex_op_rl", "A_RESISTOR", 440, 220, "RL", { resistance: 10000 }),
        makeExampleComponent("ex_op_prv", "A_VOLTAGE_PROBE", 440, 60, "PRV1"),
        makeExampleComponent("ex_op_vm", "A_VOLTMETER", 440, 130, "V_OUT", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_op_gnd", "A_GND", 90, 340, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_op_w1", "ex_op_vin", "+", "ex_op_u1", "IN+", [{ x: 110, y: 120 }]),
        makeExampleWire("ex_op_w2", "ex_op_vin", "-", "ex_op_gnd", "1", []),
        makeExampleWire("ex_op_w3", "ex_op_u1", "IN-", "ex_op_rf", "1", [
            { x: 250, y: 140 },
            { x: 250, y: 240 },
        ]),
        makeExampleWire("ex_op_w4", "ex_op_rg", "2", "ex_op_rf", "1", []),
        makeExampleWire("ex_op_w5", "ex_op_rg", "1", "ex_op_gnd", "1", [
            { x: 140, y: 240 },
            { x: 140, y: 320 },
            { x: 110, y: 320 },
        ]),
        makeExampleWire("ex_op_w6", "ex_op_u1", "OUT", "ex_op_rf", "2", [
            { x: 400, y: 130 },
            { x: 400, y: 240 },
        ]),
        makeExampleWire("ex_op_w7", "ex_op_rf", "2", "ex_op_rl", "1", []),
        makeExampleWire("ex_op_w8", "ex_op_rl", "2", "ex_op_gnd", "1", [
            { x: 560, y: 240 },
            { x: 560, y: 320 },
            { x: 110, y: 320 },
        ]),
        makeExampleWire("ex_op_w9", "ex_op_u1", "OUT", "ex_op_prv", "1", [
            { x: 400, y: 130 },
            { x: 400, y: 80 },
        ]),
        makeExampleWire("ex_op_w10", "ex_op_u1", "OUT", "ex_op_vm", "+", [
            { x: 400, y: 130 },
            { x: 400, y: 160 },
        ]),
        makeExampleWire("ex_op_w11", "ex_op_vm", "-", "ex_op_gnd", "1", [
            { x: 560, y: 160 },
            { x: 560, y: 320 },
            { x: 110, y: 320 },
        ]),
    ];
    return buildExampleProject("Неінвертуючий підсилювач на ОП (×3)", "circuit_opamp_noninverting", "Неінвертуючий підсилювач ×3", components, wires);
}
function buildNpnBjtSwitchExample() {
    const components = [
        makeExampleComponent("ex_bjt_vcc", "A_VDC", 80, 200, "VCC", { voltage: 5 }),
        makeExampleComponent("ex_bjt_sw", "A_SWITCH", 180, 200, "S1", {}, { closed: true }),
        makeExampleComponent("ex_bjt_rb", "A_RESISTOR", 300, 210, "RB", { resistance: 4700 }),
        makeExampleComponent("ex_bjt_rbe", "A_RESISTOR", 300, 280, "RBE", { resistance: 47000 }),
        makeExampleComponent("ex_bjt_rc", "A_RESISTOR", 200, 40, "RC", { resistance: 220 }),
        makeExampleComponent("ex_bjt_led", "A_LED", 300, 40, "LED1", {
            forwardVoltage: 2,
            onResistance: 10,
            color: "green",
        }),
        makeExampleComponent("ex_bjt_pri", "A_CURRENT_PROBE", 400, 40, "PRI1"),
        makeExampleComponent("ex_bjt_q1", "A_NPN", 440, 200, "Q1", {
            model: "PN2222A",
            beta: 180,
            baseEmitterVoltage: 0.67,
            onResistance: 2,
            offResistance: 1e9,
            maxVoltage: 40,
            maxCurrent: 0.5,
            package: "TO-92",
        }),
        makeExampleComponent("ex_bjt_xmm", "A_MULTIMETER", 580, 190, "XMM1", {
            mode: "VDC",
            terminalLayout: "horizontal",
        }),
        makeExampleComponent("ex_bjt_gnd", "A_GND", 90, 360, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_bjt_w1", "ex_bjt_vcc", "+", "ex_bjt_rc", "1", [{ x: 110, y: 60 }]),
        makeExampleWire("ex_bjt_w2", "ex_bjt_vcc", "+", "ex_bjt_sw", "1", [
            { x: 110, y: 170 },
            { x: 150, y: 170 },
            { x: 150, y: 230 },
        ]),
        makeExampleWire("ex_bjt_w3", "ex_bjt_vcc", "-", "ex_bjt_gnd", "1", []),
        makeExampleWire("ex_bjt_w4", "ex_bjt_sw", "2", "ex_bjt_rb", "1", []),
        makeExampleWire("ex_bjt_w5", "ex_bjt_rb", "2", "ex_bjt_q1", "B", []),
        makeExampleWire("ex_bjt_w5b", "ex_bjt_rbe", "2", "ex_bjt_q1", "B", [
            { x: 400, y: 300 },
            { x: 400, y: 230 },
        ]),
        makeExampleWire("ex_bjt_w5c", "ex_bjt_rbe", "1", "ex_bjt_gnd", "1", [
            { x: 270, y: 300 },
            { x: 270, y: 340 },
            { x: 110, y: 340 },
        ]),
        makeExampleWire("ex_bjt_w6", "ex_bjt_rc", "2", "ex_bjt_led", "A", []),
        makeExampleWire("ex_bjt_w7", "ex_bjt_led", "K", "ex_bjt_pri", "+", []),
        makeExampleWire("ex_bjt_w8", "ex_bjt_pri", "-", "ex_bjt_q1", "C", [{ x: 500, y: 60 }]),
        makeExampleWire("ex_bjt_w9", "ex_bjt_q1", "E", "ex_bjt_gnd", "1", [
            { x: 500, y: 340 },
            { x: 110, y: 340 },
        ]),
        makeExampleWire("ex_bjt_w10", "ex_bjt_q1", "C", "ex_bjt_xmm", "+", [
            { x: 500, y: 170 },
            { x: 550, y: 170 },
            { x: 550, y: 230 },
        ]),
        makeExampleWire("ex_bjt_w11", "ex_bjt_xmm", "-", "ex_bjt_q1", "E", [
            { x: 730, y: 230 },
            { x: 730, y: 340 },
            { x: 500, y: 340 },
        ]),
    ];
    return buildExampleProject("Транзисторний ключ NPN (2N2222A)", "circuit_npn_bjt_switch", "Транзисторний ключ NPN", components, wires);
}
function buildBridgeRectifierExample() {
    const components = [
        makeExampleComponent("ex_br_vac", "A_VAC", 80, 200, "VAC1", {
            amplitude: 12,
            frequency: 50,
            offset: 0,
            phaseDeg: 0,
        }),
        makeExampleComponent("ex_br_rect", "A_BRIDGE_RECTIFIER", 220, 190, "BR1", {
            forwardVoltage: 0.7,
            onResistance: 1,
        }),
        makeExampleComponent("ex_br_c1", "A_ELECTROLYTIC_CAPACITOR", 400, 180, "C1", {
            capacitance: 470e-6,
            maxVoltage: 25,
            initialVoltage: 0,
        }),
        makeExampleComponent("ex_br_rl", "A_RESISTOR", 400, 240, "RL", {
            resistance: 1000,
            powerRating: 0.5,
        }),
        makeExampleComponent("ex_br_vm", "A_VOLTMETER", 390, 310, "V_DC", { terminalLayout: "horizontal" }),
        makeExampleComponent("ex_br_scope", "A_OSCILLOSCOPE_2CH", 540, 20, "XSC1", {
            voltsPerDivA: 5,
            voltsPerDivB: 5,
            timePerDiv: 0.005,
        }),
        makeExampleComponent("ex_br_gnd", "A_GND", 240, 420, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_br_w1", "ex_br_vac", "+", "ex_br_rect", "AC1", [
            { x: 110, y: 170 },
            { x: 190, y: 170 },
            { x: 190, y: 230 },
        ]),
        makeExampleWire("ex_br_w2", "ex_br_vac", "-", "ex_br_rect", "AC2", [
            { x: 110, y: 310 },
            { x: 330, y: 310 },
            { x: 330, y: 230 },
        ]),
        makeExampleWire("ex_br_w3", "ex_br_rect", "-", "ex_br_gnd", "1", []),
        makeExampleWire("ex_br_w4", "ex_br_rect", "+", "ex_br_c1", "+", [
            { x: 260, y: 160 },
            { x: 370, y: 160 },
            { x: 370, y: 200 },
        ]),
        makeExampleWire("ex_br_w5", "ex_br_c1", "+", "ex_br_rl", "1", [
            { x: 370, y: 200 },
            { x: 370, y: 260 },
        ]),
        makeExampleWire("ex_br_w6", "ex_br_rl", "1", "ex_br_vm", "+", [
            { x: 370, y: 260 },
            { x: 370, y: 340 },
        ]),
        makeExampleWire("ex_br_w7", "ex_br_c1", "-", "ex_br_gnd", "1", [
            { x: 510, y: 200 },
            { x: 510, y: 400 },
            { x: 260, y: 400 },
        ]),
        makeExampleWire("ex_br_w8", "ex_br_rl", "2", "ex_br_gnd", "1", [
            { x: 510, y: 260 },
            { x: 510, y: 400 },
            { x: 260, y: 400 },
        ]),
        makeExampleWire("ex_br_w9", "ex_br_vm", "-", "ex_br_gnd", "1", [
            { x: 510, y: 340 },
            { x: 510, y: 400 },
            { x: 260, y: 400 },
        ]),
        makeExampleWire("ex_br_w10", "ex_br_scope", "A+", "ex_br_c1", "+", [
            { x: 580, y: 160 },
            { x: 370, y: 160 },
            { x: 370, y: 200 },
        ]),
        makeExampleWire("ex_br_w11", "ex_br_scope", "A-", "ex_br_gnd", "1", [
            { x: 600, y: 400 },
            { x: 260, y: 400 },
        ]),
        makeExampleWire("ex_br_w12", "ex_br_scope", "B+", "ex_br_vac", "+", [
            { x: 640, y: 150 },
            { x: 110, y: 150 },
        ]),
        makeExampleWire("ex_br_w13", "ex_br_scope", "B-", "ex_br_vac", "-", [
            { x: 660, y: 480 },
            { x: 60, y: 480 },
            { x: 60, y: 310 },
            { x: 110, y: 310 },
        ]),
    ];
    return buildExampleProject("Двопівперіодний випрямляч із фільтром", "circuit_bridge_rectifier", "Двопівперіодний випрямляч із фільтром", components, wires);
}
function buildShiftRegAnalyzerExample() {
    const components = [
        makeExampleComponent("ex_sr_data", "SWITCH", 60, 100, "DATA", {}, { value: 1 }),
        makeExampleComponent("ex_sr_clk", "CLOCK", 60, 160, "CLK", { frequencyHz: 4 }, { value: 0 }),
        makeExampleComponent("ex_sr_rst", "BUTTON", 60, 210, "RST", {}, { value: 0 }),
        makeExampleComponent("ex_sr_u1", "SHIFT_REG8", 240, 80, "U1", { model: "74HC595" }, { value: 0, prevClock: 0 }),
        makeExampleComponent("ex_sr_xla", "LOGIC_ANALYZER_8CH", 560, 80, "XLA1", {
            sampleRateHz: 1000,
            triggerChannel: 0,
            triggerEdge: "rising",
        }),
        makeExampleComponent("ex_sr_bar", "LED_BAR10", 560, 320, "BAR1", {
            model: "GREEN",
            color: "#32d35a",
            activeLow: false,
        }),
    ];
    const wires = [
        makeExampleWire("ex_sr_w_ser", "ex_sr_data", "out", "ex_sr_u1", "ser", [
            { x: 190, y: 130 },
            { x: 190, y: 160 },
        ]),
        makeExampleWire("ex_sr_w_clk", "ex_sr_clk", "out", "ex_sr_u1", "clk", []),
        makeExampleWire("ex_sr_w_rst", "ex_sr_rst", "out", "ex_sr_u1", "reset", [
            { x: 190, y: 240 },
            { x: 190, y: 200 },
        ]),
        makeExampleWire("ex_sr_w_trig", "ex_sr_clk", "out", "ex_sr_xla", "trig", [
            { x: 180, y: 180 },
            { x: 180, y: 300 },
            { x: 520, y: 300 },
            { x: 520, y: 260 },
        ]),
    ];
    for (let bit = 0; bit < 8; bit += 1) {
        const laneX = 400 + bit * 10;
        const qY = 100 + bit * 20;
        const bY = 330 + bit * 10;
        wires.push(makeExampleWire(`ex_sr_w_d${bit}`, "ex_sr_u1", `q${bit}`, "ex_sr_xla", `d${bit}`, []), makeExampleWire(`ex_sr_w_b${bit}`, "ex_sr_u1", `q${bit}`, "ex_sr_bar", `b${bit}`, [
            { x: laneX, y: qY },
            { x: laneX, y: bY },
        ]));
    }
    return buildExampleProject("Зсувний регістр 74HC595 і логічний аналізатор", "circuit_shift_reg_analyzer", "Зсувний регістр 74HC595 і XLA1", components, wires);
}
function buildHbridgePwmMotorExample() {
    const components = [
        makeExampleComponent("ex_hb_vcc", "A_VDC", 180, 40, "VCC", { voltage: 12 }),
        makeExampleComponent("ex_hb_fwd", "SWITCH", 60, 150, "DIR_FWD", {}, { value: 1 }),
        makeExampleComponent("ex_hb_rev", "SWITCH", 60, 220, "DIR_REV", {}, { value: 0 }),
        makeExampleComponent("ex_hb_pwm", "A_PWM_SOURCE", 80, 300, "PWM1", {
            frequency: 500,
            dutyCycle: 0.75,
            highVoltage: 5,
            lowVoltage: 0,
        }),
        makeExampleComponent("ex_hb_drv", "A_BRIDGE_H", 280, 180, "DRV1", {
            onResistance: 0.6,
            offResistance: 10000000,
            vDrop: 0.7,
            logicThreshold: 2.0,
            maxCurrent: 2.0,
        }),
        makeExampleComponent("ex_hb_xwm", "A_WATTMETER", 480, 190, "XWM1"),
        makeExampleComponent("ex_hb_motor", "A_DC_MOTOR", 680, 210, "M1", {
            nominalVoltage: 12,
            windingResistance: 6,
            noLoadSpeedRpm: 6000,
            torqueConstant: 0.018,
            rotorInertia: 0.00001,
            viscousFriction: 0.000002,
            loadTorque: 0,
        }),
        makeExampleComponent("ex_hb_gnd", "A_GND", 320, 400, "GND"),
    ];
    const wires = [
        makeExampleWire("ex_hb_w1", "ex_hb_fwd", "out", "ex_hb_drv", "IN1", [
            { x: 220, y: 180 },
            { x: 220, y: 200 },
        ]),
        makeExampleWire("ex_hb_w2", "ex_hb_rev", "out", "ex_hb_drv", "IN2", [
            { x: 220, y: 250 },
            { x: 220, y: 230 },
        ]),
        makeExampleWire("ex_hb_w3", "ex_hb_pwm", "+", "ex_hb_drv", "EN", [
            { x: 110, y: 280 },
            { x: 240, y: 280 },
            { x: 240, y: 260 },
        ]),
        makeExampleWire("ex_hb_w4", "ex_hb_pwm", "-", "ex_hb_gnd", "1", [
            { x: 110, y: 380 },
            { x: 340, y: 380 },
        ]),
        makeExampleWire("ex_hb_w5", "ex_hb_vcc", "+", "ex_hb_drv", "VCC", [
            { x: 210, y: 20 },
            { x: 340, y: 20 },
        ]),
        makeExampleWire("ex_hb_w6", "ex_hb_vcc", "-", "ex_hb_gnd", "1", [
            { x: 210, y: 380 },
            { x: 340, y: 380 },
        ]),
        makeExampleWire("ex_hb_w7", "ex_hb_drv", "GND", "ex_hb_gnd", "1", []),
        makeExampleWire("ex_hb_w8", "ex_hb_drv", "OUT1", "ex_hb_xwm", "V+", []),
        makeExampleWire("ex_hb_w9", "ex_hb_drv", "OUT1", "ex_hb_xwm", "I+", [
            { x: 440, y: 210 },
            { x: 440, y: 160 },
            { x: 630, y: 160 },
            { x: 630, y: 210 },
        ]),
        makeExampleWire("ex_hb_w10", "ex_hb_xwm", "I-", "ex_hb_motor", "+", [
            { x: 640, y: 250 },
            { x: 640, y: 240 },
        ]),
        makeExampleWire("ex_hb_w11", "ex_hb_drv", "OUT2", "ex_hb_xwm", "V-", []),
        makeExampleWire("ex_hb_w12", "ex_hb_motor", "-", "ex_hb_drv", "OUT2", [
            { x: 800, y: 240 },
            { x: 800, y: 320 },
            { x: 440, y: 320 },
            { x: 440, y: 250 },
        ]),
    ];
    return buildExampleProject("ШІМ-привід двигуна через H-міст (L298N)", "circuit_hbridge_pwm_motor", "ШІМ-привід двигуна (H-міст)", components, wires);
}
export const CIRCUIT_EXAMPLES = [
    {
        id: "led-resistor",
        title: "Світлодіод із резистором",
        category: "Аналогові основи",
        summary: "Джерело 5 В, струмообмежувальний резистор 220 Ω, червоний LED, амперметр у колі та вольтметр на LED.",
        expectedBehavior: "Струм ~13 мА, напруга на світлодіоді ~2,1 В, світлодіод світиться.",
        build: buildLedResistorExample,
    },
    {
        id: "voltage-divider",
        title: "Подільник напруги з двох резисторів",
        category: "Аналогові основи",
        summary: "Джерело 5 В і два послідовні резистори R1 = 1 кΩ, R2 = 1 кΩ з вольтметром на R2 та амперметром у колі.",
        expectedBehavior: "Напруга на середній точці ~2,50 В, струм ~2,50 мА.",
        build: buildVoltageDividerExample,
    },
    {
        id: "pot-adc",
        title: "Потенціометр і віртуальний ADC (ADuC841)",
        category: "ADuC841 / Змішані",
        summary: "Джерело 2,5 В (опора Vref ADuC841), потенціометр 10 кΩ, вольтметр і аналоговий вхід AIN0 мікроконтролера.",
        expectedBehavior: "У середньому положенні ~1,25 В (код ADC ≈ 2048 = 0x800); зміна повзунка плавно змінює напругу 0…2,5 В і значення ADCDATAH/ADCDATAL у віртуальному стенді.",
        build: buildPotAdcExample,
    },
    {
        id: "button-digital-in",
        title: "Кнопка та цифровий вхід ADuC841",
        category: "ADuC841 / Цифрові",
        summary: "Кнопка на P3.2, перемикач режиму на P3.3 та індикація виходу P1.0 через LED і логічний пробник.",
        expectedBehavior: "Натискання кнопки передає 1 на віртуальний контакт P3.2 (коли прошивка тримає P3.2 у режимі входу), а стан P1.0 відображається на LED і пробнику.",
        build: buildButtonDigitalInExample,
    },
    {
        id: "logic-gate-demo",
        title: "Логічні елементи (AND та XOR) з індикаторами",
        category: "Цифрова логіка",
        summary: "Два перемикачі A та B, підключені до елементів AND та XOR з LED-індикаторами й пробниками на виходах.",
        expectedBehavior: "Можна перевіряти всі 4 комбінації 00, 01, 10, 11 вручну або кнопкою «Таблиця істинності».",
        build: buildLogicGateDemoExample,
    },
    {
        id: "rc-transient",
        title: "RC-коло (перехідний процес)",
        category: "Аналогові / Динаміка",
        summary: "Джерело 5 В, вимикач, резистор 10 кΩ, конденсатор 100 мкФ, вольтметр і двоканальний осцилограф.",
        expectedBehavior: "Стала часу τ = R·C = 1,0 с; напруга на конденсаторі експоненційно зростає до 5 В (за 1 с ≈ 3,16 В) і спадає при розмиканні/розряді.",
        build: buildRcTransientExample,
    },
    {
        id: "rc-lowpass-bode",
        title: "RC-фільтр нижніх частот і АЧХ (Bode Plotter)",
        category: "Лабораторні прилади / Аналіз",
        summary: "Функціональний генератор XFG1 (1 кГц, 5 В), RC-ланка (R1 = 1 кΩ, C1 = 100 нФ), графопобудовник АЧХ/ФЧХ XBP1, осцилограф XSC1 та щуп напруги PRV1.",
        expectedBehavior: "Частота зрізу f_c = 1 / (2π·R·C) ≈ 1,59 кГц (−3,01 дБ, фаза −45°); на високих частотах амплітуда спадає зі крутизною −20 дБ/декаду.",
        build: buildRcLowpassBodeExample,
    },
    {
        id: "opamp-noninverting",
        title: "Неінвертуючий підсилювач на ОП (×3)",
        category: "Аналогові / ОП",
        summary: "Джерело VIN = 1 В на неінвертуючому вході ОП U1 (±12 В), зворотний зв’язок Rf = 20 кΩ і Rg = 10 кΩ, навантаження RL = 10 кΩ, вольтметр V_OUT та щуп PRV1.",
        expectedBehavior: "Коефіцієнт підсилення K = 1 + Rf / Rg = 3 (+9,54 дБ); вихідна напруга становить 3,00 В без інверсії фази.",
        build: buildOpampNoninvertingExample,
    },
    {
        id: "npn-bjt-switch",
        title: "Транзисторний ключ NPN (2N2222A)",
        category: "Транзистори",
        summary: "Джерело 5 В, ключ керування S1, базовий резистор RB = 4,7 кΩ, NPN-транзистор Q1 (β = 180), колекторне коло LED1 + RC = 220 Ω, мультиметр XMM1 і щуп струму PRI1.",
        expectedBehavior: "При замкненому S1 транзистор насичується (V_CE(sat) < 0,3 В), струм колектора ~12 мА запалює LED1; при розімкненому S1 ключ закритий.",
        build: buildNpnBjtSwitchExample,
    },
    {
        id: "bridge-rectifier",
        title: "Двопівперіодний випрямляч із фільтром",
        category: "Силова електроніка",
        summary: "Джерело змінної напруги VAC1 (12 В, 50 Гц), діодний міст BR1, електролітичний конденсатор C1 = 470 мкФ, навантаження RL = 1 кΩ, вольтметр V_DC та осцилограф XSC1.",
        expectedBehavior: "Діодний міст випрямляє обидва півперіоди 50 Гц (пульсації 100 Гц), а конденсатор 470 мкФ утримує постійну напругу на навантаженні ~10,3 В із малими пульсаціями.",
        build: buildBridgeRectifierExample,
    },
    {
        id: "shift-reg-analyzer",
        title: "Зсувний регістр 74HC595 і логічний аналізатор",
        category: "Цифрова логіка / Прилади",
        summary: "Перемикач послідовних даних DATA, генератор CLK (4 Гц), кнопка скидання RST, 8-бітний зсувний регістр U1 (74HC595), логічний аналізатор XLA1 і шкала BAR1.",
        expectedBehavior: "За кожним переднім фронтом CLK біт із DATA зсувається від Q0 до Q7, відображаючись на шкалі BAR1 та 8 каналах аналізатора XLA1; RST скидає регістр у 0.",
        build: buildShiftRegAnalyzerExample,
    },
    {
        id: "hbridge-pwm-motor",
        title: "ШІМ-привід двигуна через H-міст (L298N)",
        category: "Електромеханіка / Змішані",
        summary: "Джерело 12 В, драйвер H-моста DRV1, перемикачі напрямку DIR_FWD та DIR_REV, ШІМ-генератор PWM1 (500 Гц, 75%) на EN, ватметр XWM1 і двигун постійного струму M1.",
        expectedBehavior: "При DIR_FWD = 1 та DIR_REV = 0 двигун розганяється вперед із ШІМ-регулюванням швидкості та вимірюванням потужності на XWM1; перемикання DIR_REV = 1 реверсує обертання.",
        build: buildHbridgePwmMotorExample,
    },
];
