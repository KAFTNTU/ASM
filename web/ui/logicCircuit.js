import { ANALOG_COMPONENTS, getAnalogDefaults, getAnalogDefinition, getAnalogPins, isAnalogKind, registerCatalogModels } from "./analogCircuit.js";
import { CATALOG_MODELS_BY_KIND } from "./componentModelCatalog.js";
registerCatalogModels(CATALOG_MODELS_BY_KIND);
export const FREE_WIRE_COMPONENT_ID = "__free__";
export function isFreeWireEndpoint(endpoint) {
    return Boolean(endpoint &&
        endpoint.componentId === FREE_WIRE_COMPONENT_ID &&
        Number.isFinite(endpoint.freeX) &&
        Number.isFinite(endpoint.freeY));
}
export const COMPONENT_LIBRARY = [
    ...ANALOG_COMPONENTS.map((item) => ({ category: item.category, kind: item.kind, title: item.title, description: item.description })),
    { category: "Цифрові: входи", kind: "SWITCH", title: "Логічний перемикач", description: "Інтерактивний рівень 0/1" },
    { category: "Цифрові: входи", kind: "BUTTON", title: "Кнопка", description: "Рівень 1, доки кнопку натиснуто" },
    { category: "Цифрові: входи", kind: "CLOCK", title: "Генератор імпульсів", description: "Періодичний тактовий сигнал" },
    { category: "Цифрові: входи", kind: "CONST0", title: "Константа 0", description: "Постійний логічний нуль" },
    { category: "Цифрові: входи", kind: "CONST1", title: "Константа 1", description: "Постійна логічна одиниця" },
    { category: "Цифрові: входи", kind: "DIP4", title: "DIP-перемикач 4 біти", description: "Чотири інтерактивні цифрові виходи" },
    { category: "Цифрові: логіка", kind: "AND", title: "AND / І", description: "Одиниця, коли всі входи дорівнюють 1" },
    { category: "Цифрові: логіка", kind: "OR", title: "OR / АБО", description: "Одиниця, коли хоча б один вхід дорівнює 1" },
    { category: "Цифрові: логіка", kind: "NOT", title: "NOT / НЕ", description: "Інверсія логічного рівня" },
    { category: "Цифрові: логіка", kind: "NAND", title: "NAND / І-НЕ", description: "Інверсія AND" },
    { category: "Цифрові: логіка", kind: "NOR", title: "NOR / АБО-НЕ", description: "Інверсія OR" },
    { category: "Цифрові: логіка", kind: "XOR", title: "XOR", description: "Нерівнозначність входів" },
    { category: "Цифрові: логіка", kind: "XNOR", title: "XNOR", description: "Рівнозначність входів" },
    { category: "Цифрові: логіка", kind: "BUFFER", title: "Буфер", description: "Повторює вхідний рівень" },
    { category: "Цифрові: логіка", kind: "TRISTATE", title: "Тристабільний буфер", description: "Видає A при EN=1, інакше стан Z" },
    { category: "Цифрові: блоки", kind: "MUX4", title: "Мультиплексор 4:1", description: "Вибирає один із чотирьох входів" },
    { category: "Цифрові: блоки", kind: "DECODER2TO4", title: "Дешифратор 2→4", description: "Перетворює 2-бітний код у 4 виходи" },
    { category: "Цифрові: блоки", kind: "FULL_ADDER", title: "Повний суматор", description: "A + B + Cin → Sum, Cout" },
    { category: "Цифрові: блоки", kind: "DFF", title: "D-тригер", description: "Запам’ятовує D за переднім фронтом CLK" },
    { category: "Цифрові: блоки", kind: "COUNTER4", title: "Лічильник 4 біти", description: "Рахує передні фронти CLK" },
    { category: "Цифрові: блоки", kind: "SR_LATCH", title: "RS-тригер (SR-засувка)", description: "Асинхронна засувка S/R із дозволом EN (CD4043)" },
    { category: "Цифрові: блоки", kind: "JK_FF", title: "JK-тригер (74HC73)", description: "Синхронний JK-тригер за переднім фронтом CLK та скиданням R" },
    { category: "Цифрові: блоки", kind: "T_FF", title: "T-тригер (дільник /2)", description: "Перемикає вихід Q за переднім фронтом CLK при T=1" },
    { category: "Цифрові: блоки", kind: "SHIFT_REG8", title: "Зсувний регістр 8 біт (74HC595)", description: "Послідовний вхід SER, такт CLK, скидання R, виходи Q0…Q7 і Q7'" },
    { category: "Цифрові: блоки", kind: "COMPARATOR_4BIT", title: "Компаратор 4 біти (74HC85)", description: "Порівнює 4-бітні числа A[3:0] і B[3:0] → A>B, A=B, A<B" },
    { category: "Цифрові: блоки", kind: "ADDER_4BIT", title: "4-бітний суматор (74HC283)", description: "Сума A[3:0] + B[3:0] + Cin → S[3:0] та перенос Co" },
    { category: "Цифрові: блоки", kind: "BCD_TO_7SEG", title: "Дешифратор BCD→7-SEG (CD4511)", description: "Перетворює 4-бітний BCD-код у сигнали сегментів A…G" },
    { category: "Лабораторні прилади", kind: "LOGIC_ANALYZER_8CH", title: "Логічний аналізатор 8 кан. (XLA)", description: "8-канальний цифровий аналізатор сигналів D0…D7 і тригер T" },
    { category: "Індикатори", kind: "LED", title: "LED", description: "Візуальний логічний вихід" },
    { category: "Індикатори", kind: "PROBE", title: "Логічний пробник", description: "Показує 0, 1, X або Z" },
    { category: "Індикатори", kind: "SEVEN_SEG", title: "Семисегментний індикатор", description: "Прямі входи сегментів A…G; кольори та common anode/cathode" },
    { category: "Індикатори", kind: "DECODED_7SEG", title: "Декодований 7-segment HEX", description: "Чотири біти автоматично показують 0…F" },
    { category: "Індикатори", kind: "HEX_DISPLAY", title: "HEX-індикатор", description: "Показує 4-бітне значення 0…F" },
    { category: "Індикатори", kind: "LED_BAR10", title: "LED-шкала 10 сегментів", description: "Десять незалежних логічних світлодіодів" },
    { category: "Індикатори", kind: "RGB_LED_DIGITAL", title: "Цифровий RGB LED", description: "Три цифрові входи R, G, B" },
    { category: "ADuC841", kind: "ADUC_OUT", title: "Вихід ADuC841", description: "Читає реальний контакт P0…P3" },
    { category: "ADuC841", kind: "ADUC_IN", title: "Вхід ADuC841", description: "Подає зовнішній рівень на контакт" },
];
const GATE_INPUT_KINDS = new Set(["AND", "OR", "NAND", "NOR", "XOR", "XNOR"]);
const KNOWN_COMPONENT_KINDS = new Set([
    ...COMPONENT_LIBRARY.map((item) => item.kind),
    "PORT_IN",
    "PORT_OUT",
    "CUSTOM",
]);
const MCU_COMPONENT_KINDS = new Set(["ADUC_IN", "ADUC_OUT", "A_ADUC_ADC_IN"]);
let stableIdCounter = 0;
export function createStableId(prefix, existingIds) {
    const safePrefix = (prefix || "id").replace(/[^a-zA-Z0-9_-]/g, "_");
    let candidate = "";
    do {
        stableIdCounter += 1;
        const counterPart = stableIdCounter.toString(36);
        const timePart = Date.now().toString(36);
        const randPart = Math.random().toString(36).slice(2, 8);
        candidate = `${safePrefix}_${timePart}_${counterPart}_${randPart}`;
    } while (existingIds?.has(candidate));
    return candidate;
}
export function isSupportedAducDigitalPin(pin) {
    return typeof pin === "string" && /^P([0-3])\.([0-7])$/i.test(pin.trim());
}
export function isSupportedAducAdcChannel(channel) {
    return typeof channel === "number" && Number.isInteger(channel) && channel >= 0 && channel <= 7;
}
export function hasMcuConnections(project) {
    if (!project || !project.circuits)
        return false;
    for (const circuit of Object.values(project.circuits)) {
        if (!circuit || !Array.isArray(circuit.components))
            continue;
        if (circuit.components.some((component) => component && MCU_COMPONENT_KINDS.has(String(component.kind)))) {
            return true;
        }
    }
    return false;
}
export function hasActiveClocks(project) {
    if (!project || !project.circuits)
        return false;
    for (const circuit of Object.values(project.circuits)) {
        if (!circuit || !Array.isArray(circuit.components))
            continue;
        if (circuit.components.some((component) => component && component.kind === "CLOCK")) {
            return true;
        }
    }
    return false;
}
export const EDITABLE_BUILTIN_KINDS = new Set(["MUX4", "DECODER2TO4", "FULL_ADDER"]);
export function createEmptyLogicProject(name = "Нова логічна схема") {
    const rootId = createStableId("circuit");
    return {
        version: 2,
        name,
        rootCircuitId: rootId,
        circuits: {
            [rootId]: { id: rootId, name: "Головна схема", components: [], wires: [] },
        },
    };
}
export function createComponent(kind, x, y, existingIds) {
    const defaults = defaultComponentData(kind);
    return {
        id: createStableId(kind.toLowerCase(), existingIds),
        kind,
        x,
        y,
        label: defaults.label,
        props: { ...defaults.props },
        state: { ...defaults.state },
    };
}
export function createCustomChip(project, parentCircuitId, name, inputCount, outputCount, x, y) {
    const circuitId = createStableId("chip", new Set(Object.keys(project.circuits)));
    const circuit = { id: circuitId, name, components: [], wires: [] };
    const nestedIds = new Set();
    for (let index = 0; index < inputCount; index += 1) {
        const port = createComponent("PORT_IN", 80, 100 + index * 80, nestedIds);
        nestedIds.add(port.id);
        port.label = String.fromCharCode(65 + index);
        port.props.portIndex = index;
        circuit.components.push(port);
    }
    for (let index = 0; index < outputCount; index += 1) {
        const port = createComponent("PORT_OUT", 820, 100 + index * 80, nestedIds);
        nestedIds.add(port.id);
        port.label = outputCount === 1 ? "Y" : `Y${index}`;
        port.props.portIndex = index;
        circuit.components.push(port);
    }
    project.circuits[circuitId] = circuit;
    const parentIds = new Set(project.circuits[parentCircuitId].components.map((item) => item.id));
    const component = createComponent("CUSTOM", x, y, parentIds);
    component.label = name;
    component.subcircuitId = circuitId;
    project.circuits[parentCircuitId].components.push(component);
    return component;
}
export function getComponentPins(component, project) {
    if (!component)
        return [];
    if (component.kind === "CUSTOM") {
        const circuit = component.subcircuitId ? project?.circuits?.[component.subcircuitId] : undefined;
        if (!circuit || !Array.isArray(circuit.components))
            return [];
        const inputs = circuit.components
            .filter((item) => Boolean(item) && item.kind === "PORT_IN")
            .sort(comparePortIndex)
            .map((item, index) => ({ id: `in${index}`, label: item.label || `I${index}`, direction: "input" }));
        const outputs = circuit.components
            .filter((item) => Boolean(item) && item.kind === "PORT_OUT")
            .sort(comparePortIndex)
            .map((item, index) => ({ id: `out${index}`, label: item.label || `O${index}`, direction: "output" }));
        return [...inputs, ...outputs];
    }
    if (isAnalogKind(component.kind)) {
        const safeComponent = isPlainObject(component.props) ? component : { ...component, props: {} };
        return getAnalogPins(component.kind, safeComponent);
    }
    if (GATE_INPUT_KINDS.has(component.kind)) {
        const count = clampInt(Number(component.props?.inputCount ?? 2), 2, 8);
        return [
            ...Array.from({ length: count }, (_, index) => ({ id: `in${index}`, label: String(index + 1), direction: "input" })),
            { id: "out", label: "Y", direction: "output" },
        ];
    }
    switch (component.kind) {
        case "SWITCH":
        case "BUTTON":
        case "CLOCK":
        case "CONST0":
        case "CONST1":
        case "PORT_IN":
        case "ADUC_OUT":
            return [{ id: "out", label: component.kind === "ADUC_OUT" ? String(component.props?.pin ?? "P1.0") : "Y", direction: "output" }];
        case "DIP4":
            return [0, 1, 2, 3].map((index) => ({ id: `q${index}`, label: `Q${index}`, direction: "output" }));
        case "PORT_OUT":
        case "LED":
        case "PROBE":
        case "ADUC_IN":
            return [{ id: "in", label: component.kind === "ADUC_IN" ? String(component.props?.pin ?? "P3.2") : "A", direction: "input" }];
        case "NOT":
        case "BUFFER":
            return [
                { id: "in", label: "A", direction: "input" },
                { id: "out", label: "Y", direction: "output" },
            ];
        case "MUX4":
            return [
                ...[0, 1, 2, 3].map((index) => ({ id: `d${index}`, label: `D${index}`, direction: "input" })),
                { id: "s0", label: "S0", direction: "input" },
                { id: "s1", label: "S1", direction: "input" },
                { id: "out", label: "Y", direction: "output" },
            ];
        case "DECODER2TO4":
            return [
                { id: "a0", label: "A0", direction: "input" },
                { id: "a1", label: "A1", direction: "input" },
                ...[0, 1, 2, 3].map((index) => ({ id: `y${index}`, label: `Y${index}`, direction: "output" })),
            ];
        case "FULL_ADDER":
            return [
                { id: "a", label: "A", direction: "input" },
                { id: "b", label: "B", direction: "input" },
                { id: "cin", label: "Cin", direction: "input" },
                { id: "sum", label: "S", direction: "output" },
                { id: "cout", label: "Co", direction: "output" },
            ];
        case "DFF":
            return [
                { id: "d", label: "D", direction: "input" },
                { id: "clk", label: "CLK", direction: "input" },
                { id: "reset", label: "R", direction: "input" },
                { id: "q", label: "Q", direction: "output" },
                { id: "nq", label: "/Q", direction: "output" },
            ];
        case "COUNTER4":
            return [
                { id: "clk", label: "CLK", direction: "input" },
                { id: "reset", label: "R", direction: "input" },
                ...[0, 1, 2, 3].map((index) => ({ id: `q${index}`, label: `Q${index}`, direction: "output" })),
            ];
        case "SR_LATCH":
            return [
                { id: "s", label: "S", direction: "input" },
                { id: "en", label: "EN", direction: "input" },
                { id: "r", label: "R", direction: "input" },
                { id: "q", label: "Q", direction: "output" },
                { id: "nq", label: "/Q", direction: "output" },
            ];
        case "JK_FF":
            return [
                { id: "j", label: "J", direction: "input" },
                { id: "clk", label: "CLK", direction: "input" },
                { id: "k", label: "K", direction: "input" },
                { id: "reset", label: "R", direction: "input" },
                { id: "q", label: "Q", direction: "output" },
                { id: "nq", label: "/Q", direction: "output" },
            ];
        case "T_FF":
            return [
                { id: "t", label: "T", direction: "input" },
                { id: "clk", label: "CLK", direction: "input" },
                { id: "reset", label: "R", direction: "input" },
                { id: "q", label: "Q", direction: "output" },
                { id: "nq", label: "/Q", direction: "output" },
            ];
        case "SHIFT_REG8":
            return [
                { id: "ser", label: "SER", direction: "input" },
                { id: "clk", label: "CLK", direction: "input" },
                { id: "reset", label: "R", direction: "input" },
                ...[0, 1, 2, 3, 4, 5, 6, 7].map((index) => ({ id: `q${index}`, label: `Q${index}`, direction: "output" })),
                { id: "q7s", label: "Q7'", direction: "output" },
            ];
        case "COMPARATOR_4BIT":
            return [
                ...[0, 1, 2, 3].map((index) => ({ id: `a${index}`, label: `A${index}`, direction: "input" })),
                ...[0, 1, 2, 3].map((index) => ({ id: `b${index}`, label: `B${index}`, direction: "input" })),
                { id: "gt", label: "A>B", direction: "output" },
                { id: "eq", label: "A=B", direction: "output" },
                { id: "lt", label: "A<B", direction: "output" },
            ];
        case "ADDER_4BIT":
            return [
                ...[0, 1, 2, 3].map((index) => ({ id: `a${index}`, label: `A${index}`, direction: "input" })),
                ...[0, 1, 2, 3].map((index) => ({ id: `b${index}`, label: `B${index}`, direction: "input" })),
                { id: "cin", label: "Cin", direction: "input" },
                ...[0, 1, 2, 3].map((index) => ({ id: `s${index}`, label: `S${index}`, direction: "output" })),
                { id: "cout", label: "Co", direction: "output" },
            ];
        case "BCD_TO_7SEG":
            return [
                ...[0, 1, 2, 3].map((index) => ({ id: `b${index}`, label: `B${index}`, direction: "input" })),
                { id: "lt", label: "LT", direction: "input" },
                { id: "bl", label: "BI", direction: "input" },
                ...["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, label: id.toUpperCase(), direction: "output" })),
            ];
        case "LOGIC_ANALYZER_8CH":
            return [
                ...[0, 1, 2, 3, 4, 5, 6, 7].map((index) => ({ id: `d${index}`, label: `D${index}`, direction: "input" })),
                { id: "trig", label: "T", direction: "input" },
            ];
        case "TRISTATE":
            return [
                { id: "in", label: "A", direction: "input" },
                { id: "en", label: "EN", direction: "input" },
                { id: "out", label: "Y", direction: "output" },
            ];
        case "SEVEN_SEG":
            return ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, label: id.toUpperCase(), direction: "input" }));
        case "DECODED_7SEG":
        case "HEX_DISPLAY":
            return [0, 1, 2, 3].map((index) => ({ id: `b${index}`, label: `B${index}`, direction: "input" }));
        case "LED_BAR10":
            return Array.from({ length: 10 }, (_, index) => ({ id: `b${index}`, label: `${index + 1}`, direction: "input" }));
        case "RGB_LED_DIGITAL":
            return ["r", "g", "b"].map((id) => ({ id, label: id.toUpperCase(), direction: "input" }));
        default:
            return [];
    }
}
function clampSymbolScale(value) {
    if (typeof value !== "number" || !Number.isFinite(value))
        return 1;
    return Math.max(0.4, Math.min(2, value));
}
export function getCircuitSymbolScale(project, circuitId) {
    if (!project || !project.circuits)
        return 1;
    const targetId = circuitId ?? project.rootCircuitId;
    const circuit = project.circuits[targetId];
    return clampSymbolScale(circuit?.symbolScale ?? 1);
}
function resolveComponentSymbolScale(component, project) {
    if (!project || !project.circuits)
        return 1;
    if (component?.id) {
        for (const circuit of Object.values(project.circuits)) {
            if (circuit?.components?.some((item) => item.id === component.id)) {
                return clampSymbolScale(circuit.symbolScale ?? 1);
            }
        }
    }
    return getCircuitSymbolScale(project, project.rootCircuitId);
}
export function getComponentBaseSize(component, project) {
    const analog = getAnalogDefinition(component.kind);
    if (analog)
        return { width: analog.width, height: analog.height };
    const pins = getComponentPins(component, project);
    const inputCount = pins.filter((pin) => pin.direction === "input").length;
    const outputCount = pins.filter((pin) => pin.direction === "output").length;
    if (component.kind === "SEVEN_SEG" || component.kind === "DECODED_7SEG")
        return { width: 120, height: 160 };
    if (component.kind === "HEX_DISPLAY")
        return { width: 100, height: 100 };
    if (component.kind === "LED_BAR10")
        return { width: 140, height: 120 };
    if (component.kind === "RGB_LED_DIGITAL")
        return { width: 80, height: 80 };
    if (component.kind === "DIP4")
        return { width: 120, height: 100 };
    if (component.kind === "SWITCH" || component.kind === "BUTTON")
        return { width: 80, height: 60 };
    if (component.kind === "CONST0" || component.kind === "CONST1" || component.kind === "LED" || component.kind === "PROBE")
        return { width: 60, height: 40 };
    if (component.kind === "CLOCK" || component.kind === "PORT_IN" || component.kind === "PORT_OUT")
        return { width: 80, height: 40 };
    if (component.kind === "ADUC_IN" || component.kind === "ADUC_OUT")
        return { width: 80, height: 60 };
    if (component.kind === "NOT" || component.kind === "BUFFER")
        return { width: 80, height: 40 };
    if (component.kind === "TRISTATE")
        return { width: 80, height: 60 };
    if (GATE_INPUT_KINDS.has(component.kind)) {
        return { width: 80, height: Math.max(60, (inputCount + 1) * 20) };
    }
    if (component.kind === "DFF" || component.kind === "SR_LATCH" || component.kind === "T_FF" || component.kind === "FULL_ADDER") {
        return { width: 100, height: 80 };
    }
    if (component.kind === "JK_FF" || component.kind === "DECODER2TO4" || component.kind === "COUNTER4") {
        return { width: 100, height: 100 };
    }
    if (component.kind === "MUX4")
        return { width: 100, height: 140 };
    if (component.kind === "BCD_TO_7SEG")
        return { width: 120, height: 160 };
    if (component.kind === "COMPARATOR_4BIT")
        return { width: 120, height: 180 };
    if (component.kind === "ADDER_4BIT" || component.kind === "SHIFT_REG8" || component.kind === "LOGIC_ANALYZER_8CH") {
        return { width: 120, height: 200 };
    }
    const maxSidePins = Math.max(1, inputCount, outputCount);
    return {
        width: component.kind === "CUSTOM" ? 120 : 100,
        height: Math.max(60, (maxSidePins + 1) * 20),
    };
}
export function getComponentSize(component, project) {
    const base = getComponentBaseSize(component, project);
    const scale = resolveComponentSymbolScale(component, project);
    if (scale === 1)
        return base;
    return {
        width: Number((base.width * scale).toFixed(6)),
        height: Number((base.height * scale).toFixed(6)),
    };
}
export function getPinLocalPosition(component, pinId, project) {
    const base = getComponentBaseSize(component, project);
    const scale = resolveComponentSymbolScale(component, project);
    const pins = getComponentPins(component, project);
    const pin = pins.find((item) => item.id === pinId);
    if (!pin)
        return { x: 0, y: 0 };
    let baseX;
    let baseY;
    if (Number.isFinite(pin.x) && Number.isFinite(pin.y)) {
        baseX = Number(pin.x);
        baseY = Number(pin.y);
    }
    else {
        const group = pins.filter((item) => item.direction === pin.direction);
        const index = Math.max(0, group.findIndex((item) => item.id === pinId));
        baseX = pin.direction === "input" ? 0 : base.width;
        if ((group.length - 1) * 20 <= base.height - 20) {
            baseY = base.height / 2 - (group.length - 1) * 10 + index * 20;
        }
        else {
            const startY = Math.max(10, Math.floor((base.height - (group.length - 1) * 10) / 20) * 10);
            baseY = startY + index * 10;
        }
    }
    if (scale === 1)
        return { x: baseX, y: baseY };
    return {
        x: Number((baseX * scale).toFixed(6)),
        y: Number((baseY * scale).toFixed(6)),
    };
}
function rotateLocalPoint(point, size, rotation) {
    if (rotation === 0)
        return point;
    const cx = size.width / 2;
    const cy = size.height / 2;
    const dx = point.x - cx;
    const dy = point.y - cy;
    if (rotation === 90)
        return { x: cx - dy, y: cy + dx };
    if (rotation === 180)
        return { x: cx - dx, y: cy - dy };
    return { x: cx + dy, y: cy - dx };
}
export function getPinPosition(component, pinId, project) {
    const size = getComponentSize(component, project);
    const local = getPinLocalPosition(component, pinId, project);
    const rotation = component.rotation ?? 0;
    const rotated = rotateLocalPoint(local, size, rotation);
    return { x: component.x + rotated.x, y: component.y + rotated.y };
}
export function getComponentBounds(component, project) {
    const size = getComponentSize(component, project);
    const rotation = component.rotation ?? 0;
    if (rotation === 0 || rotation === 180)
        return { x: component.x, y: component.y, width: size.width, height: size.height };
    const width = size.height;
    const height = size.width;
    return {
        x: component.x + (size.width - width) / 2,
        y: component.y + (size.height - height) / 2,
        width,
        height,
    };
}
function commitAducDrives(adapter, resolvedDrives, floatingOrConflictedPins, addWarning) {
    if (typeof adapter.syncDigitalDrives === "function") {
        const contentionWarnings = adapter.syncDigitalDrives(resolvedDrives);
        if (Array.isArray(contentionWarnings)) {
            for (const warning of contentionWarnings)
                addWarning(warning);
        }
    }
    else {
        for (const [pin, value] of resolvedDrives.entries()) {
            adapter.drivePin(pin, value);
        }
        for (const pin of floatingOrConflictedPins) {
            adapter.drivePin(pin, "Z");
        }
    }
}
function evaluateCircuitCore(project, circuitId, adapter, inputOverrides = {}, depth = 0, stack = [], externalPinVoltages) {
    const emptyOutput = (warning) => {
        const warnings = [warning];
        return {
            result: { pinValues: new Map(), conflicts: new Set(), warnings },
            resolvedDrives: new Map(),
            floatingOrConflictedPins: new Set(),
            addWarning: (msg) => {
                if (msg && !warnings.includes(msg))
                    warnings.push(msg);
            },
            validCircuit: false,
        };
    };
    const circuit = project.circuits[circuitId];
    if (!circuit)
        return emptyOutput(`Схему ${circuitId} не знайдено`);
    if (depth > 12 || stack.includes(circuitId)) {
        return emptyOutput("Рекурсивне вкладення мікросхем не підтримується");
    }
    const pinValues = new Map();
    const conflicts = new Set();
    const warnings = [];
    const warningSet = new Set();
    const addWarning = (message) => {
        if (!message || warningSet.has(message))
            return;
        warningSet.add(message);
        warnings.push(message);
    };
    if (hasCombinationalCycle(circuit)) {
        addWarning(`${circuit.name}: виявлено комбінаційний цикл або зворотний зв’язок без тригера`);
    }
    const key = (componentId, pinId) => `${componentId}:${pinId}`;
    const pinsByComponent = new Map();
    const getPins = (component) => {
        let pins = pinsByComponent.get(component.id);
        if (!pins) {
            pins = getComponentPins(component, project);
            pinsByComponent.set(component.id, pins);
        }
        return pins;
    };
    const portInPosition = new Map();
    circuit.components
        .filter((item) => item.kind === "PORT_IN")
        .sort(comparePortIndex)
        .forEach((item, index) => {
        portInPosition.set(item.id, index);
    });
    const sourceByInput = new Map();
    for (const wire of circuit.wires) {
        if (isFreeWireEndpoint(wire.from) || isFreeWireEndpoint(wire.to))
            continue;
        const destinationKey = key(wire.to.componentId, wire.to.pinId);
        const list = sourceByInput.get(destinationKey) ?? [];
        list.push(wire);
        sourceByInput.set(destinationKey, list);
    }
    const pinDirectionByKey = new Map();
    for (const component of circuit.components) {
        for (const pin of getPins(component)) {
            const pinKey = key(component.id, pin.id);
            pinDirectionByKey.set(pinKey, pin.direction);
            pinValues.set(pinKey, pin.direction === "output" ? "X" : "Z");
        }
    }
    const readWireSourceValue = (wire) => {
        const sourceKey = key(wire.from.componentId, wire.from.pinId);
        if (pinDirectionByKey.get(sourceKey) === "passive") {
            const voltage = externalPinVoltages?.get(sourceKey);
            if (voltage !== undefined && Number.isFinite(voltage)) {
                return voltage >= 3.0 ? 1 : voltage <= 1.5 ? 0 : "X";
            }
            return "Z";
        }
        return pinValues.get(sourceKey) ?? "Z";
    };
    const readInput = (component, pinId) => {
        const wires = sourceByInput.get(key(component.id, pinId)) ?? [];
        if (!wires.length)
            return "Z";
        const values = wires.map(readWireSourceValue);
        const driven = values.filter((value) => value !== "Z");
        if (!driven.length)
            return "Z";
        const hasZero = driven.includes(0);
        const hasOne = driven.includes(1);
        if (hasZero && hasOne) {
            conflicts.add(key(component.id, pinId));
            return "X";
        }
        if (driven.some((value) => value === "X"))
            return "X";
        return driven[0];
    };
    const writeOutput = (component, pinId, value) => {
        const outputKey = key(component.id, pinId);
        const previous = pinValues.get(outputKey);
        if (previous === value)
            return false;
        pinValues.set(outputKey, value);
        return true;
    };
    const lastNestedResults = new Map();
    const missingSubcircuits = [];
    const missingSubcircuitIds = new Set();
    const maxPasses = Math.max(8, circuit.components.length * 3);
    let stabilized = false;
    for (let pass = 0; pass < maxPasses; pass += 1) {
        conflicts.clear();
        let changed = false;
        for (const component of circuit.components) {
            const output = (pinId, value) => {
                changed = writeOutput(component, pinId, value) || changed;
            };
            const input = (pinId) => readInput(component, pinId);
            switch (component.kind) {
                case "SWITCH":
                case "BUTTON":
                    output("out", component.state.value === 1 ? 1 : 0);
                    break;
                case "CLOCK":
                    output("out", component.state.value === 1 ? 1 : 0);
                    break;
                case "DIP4": {
                    const value = Number(component.state.value ?? 0) & 0x0f;
                    for (let index = 0; index < 4; index += 1)
                        output(`q${index}`, ((value >>> index) & 1));
                    break;
                }
                case "CONST0":
                    output("out", 0);
                    break;
                case "CONST1":
                    output("out", 1);
                    break;
                case "PORT_IN": {
                    const pos = portInPosition.get(component.id) ?? 0;
                    output("out", inputOverrides[`in${pos}`] ?? "Z");
                    break;
                }
                case "ADUC_OUT": {
                    const rawPin = String(component.props.pin ?? "P1.0").trim();
                    const parsed = parsePortPin(rawPin);
                    output("out", parsed ? (adapter?.readPin(`${parsed.port}.${parsed.bit}`) ?? "Z") : "Z");
                    break;
                }
                case "NOT":
                    output("out", invert(input("in")));
                    break;
                case "BUFFER":
                    output("out", normalizeUnary(input("in")));
                    break;
                case "TRISTATE": {
                    const enable = input("en");
                    if (enable === 0)
                        output("out", "Z");
                    else if (enable === 1)
                        output("out", normalizeUnary(input("in")));
                    else
                        output("out", "X");
                    break;
                }
                case "AND":
                case "OR":
                case "NAND":
                case "NOR":
                case "XOR":
                case "XNOR": {
                    const values = getPins(component)
                        .filter((pin) => pin.direction === "input")
                        .map((pin) => input(pin.id));
                    output("out", evaluateGate(component.kind, values));
                    break;
                }
                case "MUX4": {
                    const s0 = input("s0");
                    const s1 = input("s1");
                    if (!isBinary(s0) || !isBinary(s1))
                        output("out", "X");
                    else
                        output("out", normalizeUnary(input(`d${s0 + s1 * 2}`)));
                    break;
                }
                case "DECODER2TO4": {
                    const a0 = input("a0");
                    const a1 = input("a1");
                    if (!isBinary(a0) || !isBinary(a1)) {
                        for (let index = 0; index < 4; index += 1)
                            output(`y${index}`, "X");
                    }
                    else {
                        const selected = a0 + a1 * 2;
                        for (let index = 0; index < 4; index += 1)
                            output(`y${index}`, index === selected ? 1 : 0);
                    }
                    break;
                }
                case "FULL_ADDER": {
                    const a = input("a");
                    const b = input("b");
                    const cin = input("cin");
                    if (!isBinary(a) || !isBinary(b) || !isBinary(cin)) {
                        output("sum", "X");
                        output("cout", "X");
                    }
                    else {
                        const total = a + b + cin;
                        output("sum", (total & 1));
                        output("cout", total >= 2 ? 1 : 0);
                    }
                    break;
                }
                case "DFF": {
                    const q = component.state.q === 1 ? 1 : 0;
                    output("q", q);
                    output("nq", q ? 0 : 1);
                    break;
                }
                case "COUNTER4": {
                    const count = Number(component.state.count ?? 0) & 0x0f;
                    for (let index = 0; index < 4; index += 1)
                        output(`q${index}`, ((count >>> index) & 1));
                    break;
                }
                case "SR_LATCH": {
                    if (component.state.invalid === true) {
                        output("q", 0);
                        output("nq", 0);
                    }
                    else {
                        const q = component.state.q === 1 ? 1 : 0;
                        output("q", q);
                        output("nq", q ? 0 : 1);
                    }
                    break;
                }
                case "JK_FF":
                case "T_FF": {
                    const q = component.state.q === 1 ? 1 : 0;
                    output("q", q);
                    output("nq", q ? 0 : 1);
                    break;
                }
                case "SHIFT_REG8": {
                    const reg = Number(component.state.value ?? 0) & 0xff;
                    for (let index = 0; index < 8; index += 1)
                        output(`q${index}`, ((reg >>> index) & 1));
                    output("q7s", ((reg >>> 7) & 1));
                    break;
                }
                case "COMPARATOR_4BIT": {
                    const aBits = [0, 1, 2, 3].map((index) => input(`a${index}`));
                    const bBits = [0, 1, 2, 3].map((index) => input(`b${index}`));
                    const allBits = [...aBits, ...bBits];
                    if (allBits.includes("X") || allBits.every((v) => v === "Z")) {
                        output("gt", "X");
                        output("eq", "X");
                        output("lt", "X");
                    }
                    else {
                        const aVal = aBits.reduce((acc, v, i) => acc | ((v === 1 ? 1 : 0) << i), 0);
                        const bVal = bBits.reduce((acc, v, i) => acc | ((v === 1 ? 1 : 0) << i), 0);
                        output("gt", aVal > bVal ? 1 : 0);
                        output("eq", aVal === bVal ? 1 : 0);
                        output("lt", aVal < bVal ? 1 : 0);
                    }
                    break;
                }
                case "ADDER_4BIT": {
                    const aBits = [0, 1, 2, 3].map((index) => input(`a${index}`));
                    const bBits = [0, 1, 2, 3].map((index) => input(`b${index}`));
                    const cin = input("cin");
                    const allBits = [...aBits, ...bBits, cin];
                    if (allBits.includes("X") || allBits.every((v) => v === "Z")) {
                        for (let index = 0; index < 4; index += 1)
                            output(`s${index}`, "X");
                        output("cout", "X");
                    }
                    else {
                        const aVal = aBits.reduce((acc, v, i) => acc | ((v === 1 ? 1 : 0) << i), 0);
                        const bVal = bBits.reduce((acc, v, i) => acc | ((v === 1 ? 1 : 0) << i), 0);
                        const sum = aVal + bVal + (cin === 1 ? 1 : 0);
                        for (let index = 0; index < 4; index += 1)
                            output(`s${index}`, ((sum >>> index) & 1));
                        output("cout", sum >= 16 ? 1 : 0);
                    }
                    break;
                }
                case "BCD_TO_7SEG": {
                    const bits = [0, 1, 2, 3].map((index) => input(`b${index}`));
                    const lt = input("lt");
                    const bl = input("bl");
                    const segIds = ["a", "b", "c", "d", "e", "f", "g"];
                    const activeLow = Boolean(component.props.activeLow);
                    const emitMask = (mask) => {
                        for (let index = 0; index < 7; index += 1) {
                            const on = ((mask >>> index) & 1) === 1;
                            output(segIds[index], (activeLow ? !on : on) ? 1 : 0);
                        }
                    };
                    if (bl === 1) {
                        emitMask(0);
                    }
                    else if (lt === 1) {
                        emitMask(0x7f);
                    }
                    else if (bits.includes("X") || bits.every((v) => v === "Z")) {
                        for (const segId of segIds)
                            output(segId, "X");
                    }
                    else {
                        const val = bits.reduce((acc, v, i) => acc | ((v === 1 ? 1 : 0) << i), 0);
                        const allowHex = Boolean(component.props.allowHex);
                        const mask = getBcd7SegMask(val, allowHex);
                        emitMask(mask);
                    }
                    break;
                }
                case "CUSTOM": {
                    if (!component.subcircuitId)
                        break;
                    const nestedCircuit = project.circuits[component.subcircuitId];
                    if (!nestedCircuit) {
                        if (!missingSubcircuitIds.has(component.id)) {
                            missingSubcircuitIds.add(component.id);
                            missingSubcircuits.push(component);
                        }
                        break;
                    }
                    const inputPins = getPins(component).filter((pin) => pin.direction === "input");
                    const overrides = {};
                    inputPins.forEach((pin, index) => { overrides[`in${index}`] = input(pin.id); });
                    const nested = withInstanceState(component, nestedCircuit, false, () => evaluateCircuitCore(project, component.subcircuitId, undefined, overrides, depth + 1, [...stack, circuitId]).result);
                    lastNestedResults.set(component.id, nested);
                    const outputPorts = nestedCircuit.components.filter((item) => item.kind === "PORT_OUT").sort(comparePortIndex);
                    outputPorts.forEach((port, index) => {
                        output(`out${index}`, nested.pinValues.get(`${port.id}:in`) ?? "Z");
                    });
                    break;
                }
                case "LED":
                case "PROBE":
                case "SEVEN_SEG":
                case "DECODED_7SEG":
                case "HEX_DISPLAY":
                case "LED_BAR10":
                case "RGB_LED_DIGITAL":
                case "LOGIC_ANALYZER_8CH":
                case "PORT_OUT":
                case "ADUC_IN":
                    break;
                default:
                    if (isAnalogKind(component.kind))
                        break;
            }
        }
        if (!changed) {
            stabilized = true;
            break;
        }
    }
    if (!stabilized && circuit.components.length) {
        addWarning(`${circuit.name}: комбінаційна схема не стабілізувалася; перевірте зворотний зв’язок`);
    }
    // Re-evaluate final input values and steady-state conflicts once after stabilization.
    conflicts.clear();
    for (const component of circuit.components) {
        for (const pin of getPins(component).filter((item) => item.direction === "input")) {
            pinValues.set(key(component.id, pin.id), readInput(component, pin.id));
        }
    }
    for (const missing of missingSubcircuits) {
        addWarning(`${circuit.name}: мікросхема ${missing.label} посилається на відсутню внутрішню схему`);
    }
    for (const nested of lastNestedResults.values()) {
        for (const warning of nested.warnings)
            addWarning(warning);
        for (const conflict of nested.conflicts)
            conflicts.add(conflict);
    }
    const resolvedDrives = new Map();
    const floatingOrConflictedPins = new Set();
    if (depth === 0) {
        const aducInByPin = new Map();
        for (const component of circuit.components) {
            if (component.kind === "ADUC_OUT") {
                const rawPin = String(component.props.pin ?? "P1.0").trim();
                if (!isSupportedAducDigitalPin(rawPin)) {
                    addWarning(`${component.label}: контакт ADuC841 «${rawPin}» не підтримується (доступні P0.0…P3.7)`);
                }
            }
            else if (component.kind === "ADUC_IN") {
                const rawPin = String(component.props.pin ?? "P3.2").trim();
                const parsed = parsePortPin(rawPin);
                if (!parsed) {
                    addWarning(`${component.label}: контакт ADuC841 «${rawPin}» не підтримується (доступні P0.0…P3.7)`);
                    continue;
                }
                const normalizedPin = `${parsed.port}.${parsed.bit}`;
                const value = pinValues.get(key(component.id, "in")) ?? "Z";
                const list = aducInByPin.get(normalizedPin) ?? [];
                list.push({ component, value });
                aducInByPin.set(normalizedPin, list);
            }
        }
        for (const [pin, entries] of aducInByPin.entries()) {
            const binaryEntries = entries.filter((entry) => isBinary(entry.value));
            const hasZero = binaryEntries.some((entry) => entry.value === 0);
            const hasOne = binaryEntries.some((entry) => entry.value === 1);
            if (hasZero && hasOne) {
                for (const entry of binaryEntries) {
                    conflicts.add(key(entry.component.id, "in"));
                }
                addWarning(`Конфлікт джерел на контакті ADuC841 ${pin}: одночасно подаються 0 і 1.`);
                floatingOrConflictedPins.add(pin);
            }
            else if (binaryEntries.length > 0) {
                resolvedDrives.set(pin, binaryEntries[0].value);
            }
            else {
                floatingOrConflictedPins.add(pin);
            }
        }
    }
    return {
        result: { pinValues, conflicts, warnings },
        resolvedDrives,
        floatingOrConflictedPins,
        addWarning,
        validCircuit: true,
    };
}
export function evaluateCircuit(project, circuitId, adapter, inputOverrides = {}, depth = 0, stack = [], externalPinVoltages) {
    const evaluated = evaluateCircuitCore(project, circuitId, adapter, inputOverrides, depth, stack, externalPinVoltages);
    if (depth === 0 && evaluated.validCircuit && adapter) {
        commitAducDrives(adapter, evaluated.resolvedDrives, evaluated.floatingOrConflictedPins, evaluated.addWarning);
    }
    return evaluated.result;
}
export function advanceSequentialState(project, circuitId, result) {
    const circuit = project.circuits[circuitId];
    if (!circuit)
        return false;
    let changed = false;
    const value = (component, pinId) => result.pinValues.get(`${component.id}:${pinId}`) ?? "Z";
    for (const component of circuit.components) {
        if (component.kind === "SR_LATCH") {
            const en = value(component, "en");
            if (en === 0)
                continue;
            const s = value(component, "s");
            const r = value(component, "r");
            const prevQ = component.state.q === 1 ? 1 : 0;
            const prevInvalid = component.state.invalid === true;
            if (s === 1 && r === 1) {
                component.state.invalid = true;
                component.state.q = 0;
                if (!prevInvalid || prevQ !== 0)
                    changed = true;
            }
            else if (s === 1) {
                component.state.invalid = false;
                component.state.q = 1;
                if (prevInvalid || prevQ !== 1)
                    changed = true;
            }
            else if (r === 1) {
                component.state.invalid = false;
                component.state.q = 0;
                if (prevInvalid || prevQ !== 0)
                    changed = true;
            }
            else if (prevInvalid) {
                component.state.invalid = false;
                changed = true;
            }
            continue;
        }
        if (component.kind === "LOGIC_ANALYZER_8CH") {
            let byteVal = 0;
            for (let bit = 0; bit < 8; bit += 1) {
                if (value(component, `d${bit}`) === 1)
                    byteVal |= 1 << bit;
            }
            component.state.lastByte = byteVal;
            component.state.lastTrig = value(component, "trig") === 1 ? 1 : 0;
            continue;
        }
        if (component.kind !== "DFF" &&
            component.kind !== "COUNTER4" &&
            component.kind !== "JK_FF" &&
            component.kind !== "T_FF" &&
            component.kind !== "SHIFT_REG8") {
            continue;
        }
        const clk = value(component, "clk");
        const reset = value(component, "reset");
        const previous = component.state.prevClock === 1 ? 1 : 0;
        const current = clk === 1 ? 1 : 0;
        if (reset === 1) {
            if (component.kind === "DFF" || component.kind === "JK_FF" || component.kind === "T_FF") {
                const prevQ = component.state.q === 1 ? 1 : 0;
                component.state.q = 0;
                if (prevQ !== 0)
                    changed = true;
            }
            else if (component.kind === "COUNTER4") {
                const prevCount = Number(component.state.count ?? 0) & 0x0f;
                component.state.count = 0;
                if (prevCount !== 0)
                    changed = true;
            }
            else if (component.kind === "SHIFT_REG8") {
                const prevVal = Number(component.state.value ?? 0) & 0xff;
                component.state.value = 0;
                if (prevVal !== 0)
                    changed = true;
            }
        }
        else if (previous === 0 && current === 1) {
            if (component.kind === "DFF") {
                const prevQ = component.state.q === 1 ? 1 : 0;
                const d = value(component, "d");
                const nextQ = d === 1 ? 1 : 0;
                component.state.q = nextQ;
                if (nextQ !== prevQ)
                    changed = true;
            }
            else if (component.kind === "JK_FF") {
                const prevQ = component.state.q === 1 ? 1 : 0;
                const j = value(component, "j") === 1 ? 1 : 0;
                const k = value(component, "k") === 1 ? 1 : 0;
                let nextQ = prevQ;
                if (j === 1 && k === 0)
                    nextQ = 1;
                else if (j === 0 && k === 1)
                    nextQ = 0;
                else if (j === 1 && k === 1)
                    nextQ = prevQ ? 0 : 1;
                component.state.q = nextQ;
                if (nextQ !== prevQ)
                    changed = true;
            }
            else if (component.kind === "T_FF") {
                const prevQ = component.state.q === 1 ? 1 : 0;
                const t = value(component, "t") === 1 ? 1 : 0;
                const nextQ = t === 1 ? (prevQ ? 0 : 1) : prevQ;
                component.state.q = nextQ;
                if (nextQ !== prevQ)
                    changed = true;
            }
            else if (component.kind === "COUNTER4") {
                const prevCount = Number(component.state.count ?? 0) & 0x0f;
                const nextCount = (prevCount + 1) & 0x0f;
                component.state.count = nextCount;
                if (nextCount !== prevCount)
                    changed = true;
            }
            else if (component.kind === "SHIFT_REG8") {
                const prevVal = Number(component.state.value ?? 0) & 0xff;
                const ser = value(component, "ser") === 1 ? 1 : 0;
                const nextVal = ((prevVal << 1) | ser) & 0xff;
                component.state.value = nextVal;
                if (nextVal !== prevVal)
                    changed = true;
            }
        }
        component.state.prevClock = current;
    }
    return changed;
}
export function stepLogicProject(project, circuitId, adapter, externalPinVoltages) {
    const first = evaluateCircuitCore(project, circuitId, adapter, {}, 0, [], externalPinVoltages);
    const changed = advanceSequentialTree(project, circuitId, first.result, new Set());
    if (changed) {
        const second = evaluateCircuitCore(project, circuitId, adapter, {}, 0, [], externalPinVoltages);
        if (second.validCircuit && adapter) {
            commitAducDrives(adapter, second.resolvedDrives, second.floatingOrConflictedPins, second.addWarning);
        }
        return second.result;
    }
    if (first.validCircuit && adapter) {
        commitAducDrives(adapter, first.resolvedDrives, first.floatingOrConflictedPins, first.addWarning);
    }
    return first.result;
}
function advanceSequentialTree(project, circuitId, result, visited, depth = 0, stack = []) {
    if (visited.has(circuitId) || depth > 12 || stack.includes(circuitId))
        return false;
    visited.add(circuitId);
    const circuit = project.circuits[circuitId];
    if (!circuit)
        return false;
    let changed = advanceSequentialState(project, circuitId, result);
    for (const component of circuit.components) {
        if (component.kind !== "CUSTOM" || !component.subcircuitId)
            continue;
        const subcircuitId = component.subcircuitId;
        const nestedCircuit = project.circuits[subcircuitId];
        if (!nestedCircuit)
            continue;
        const overrides = {};
        getComponentPins(component, project)
            .filter((pin) => pin.direction === "input")
            .forEach((pin, index) => {
            overrides[`in${index}`] = result.pinValues.get(`${component.id}:${pin.id}`) ?? "Z";
        });
        // Every CUSTOM instance owns its sequential state (see withInstanceState), so each
        // instance must be advanced, even when several instances share one subcircuit.
        const nestedChanged = withInstanceState(component, nestedCircuit, true, () => {
            const nestedResult = evaluateCircuitCore(project, subcircuitId, undefined, overrides, depth + 1, [...stack, circuitId]).result;
            return advanceSequentialTree(project, subcircuitId, nestedResult, new Set(), depth + 1, [...stack, circuitId]);
        });
        changed = nestedChanged || changed;
    }
    return changed;
}
const INSTANCE_STATE_KEY = "instanceState";
const INSTANCE_STATEFUL_KINDS = new Set([
    "DFF",
    "COUNTER4",
    "SR_LATCH",
    "JK_FF",
    "T_FF",
    "SHIFT_REG8",
    "LOGIC_ANALYZER_8CH",
    "CUSTOM",
]);
const subcircuitStateSync = new WeakMap();
export function resetLogicProjectInstanceStates(project) {
    for (const circuit of Object.values(project.circuits)) {
        subcircuitStateSync.delete(circuit);
        for (const component of circuit.components) {
            if (component.kind === "CUSTOM")
                delete component.state?.[INSTANCE_STATE_KEY];
        }
    }
}
function subcircuitStateSignature(stateful) {
    return JSON.stringify(stateful.map((item) => [item.id, item.state ?? {}]));
}
/**
 * Runs `run` with the sequential state of one CUSTOM instance swapped into the shared
 * subcircuit definition. With `persist`, the resulting state is saved on the instance and
 * mirrored into the definition; external edits of the mirrored definition state (e.g. a
 * simulation reset) invalidate all saved instance states of that subcircuit.
 */
function withInstanceState(instance, circuit, persist, run) {
    const stateful = circuit.components.filter((item) => item && INSTANCE_STATEFUL_KINDS.has(item.kind));
    if (!stateful.length)
        return run();
    const signature = subcircuitStateSignature(stateful);
    let sync = subcircuitStateSync.get(circuit);
    if (!sync || sync.signature !== signature) {
        sync = {
            signature,
            epoch: sync ? sync.epoch + 1 : 0,
            // The definition mirrors the last evaluation, but a fresh instance must
            // start from the definition's initial state, not that instance's result.
            initialStates: new Map(stateful.map((item) => [item.id, { ...item.state }])),
        };
        subcircuitStateSync.set(circuit, sync);
    }
    let saved = null;
    const raw = isPlainObject(instance.state) ? instance.state[INSTANCE_STATE_KEY] : undefined;
    if (typeof raw === "string") {
        try {
            const parsed = JSON.parse(raw);
            if (isPlainObject(parsed) && parsed.epoch === sync.epoch && isPlainObject(parsed.states))
                saved = parsed.states;
        }
        catch {
            saved = null;
        }
    }
    const originals = stateful.map((item) => item.state);
    for (const item of stateful) {
        const stored = saved?.[item.id];
        item.state = isPlainObject(stored)
            ? { ...stored }
            : { ...sync.initialStates.get(item.id) };
    }
    try {
        return run();
    }
    finally {
        if (persist) {
            const states = {};
            for (const item of stateful)
                states[item.id] = item.state;
            if (!isPlainObject(instance.state))
                instance.state = {};
            instance.state[INSTANCE_STATE_KEY] = JSON.stringify({ epoch: sync.epoch, states });
            sync.signature = subcircuitStateSignature(stateful);
        }
        else {
            stateful.forEach((item, index) => {
                item.state = originals[index];
            });
        }
    }
}
export function expandBuiltinComponent(project, parentCircuitId, componentId) {
    const parent = project.circuits[parentCircuitId];
    const component = parent?.components.find((item) => item.id === componentId);
    if (!parent || !component || !EDITABLE_BUILTIN_KINDS.has(component.kind))
        return null;
    const originalKind = component.kind;
    const originalPins = getComponentPins(component, project);
    const inputPins = originalPins.filter((pin) => pin.direction === "input");
    const outputPins = originalPins.filter((pin) => pin.direction === "output");
    const circuitId = createStableId(`expanded_${originalKind.toLowerCase()}`, new Set(Object.keys(project.circuits)));
    const nested = { id: circuitId, name: component.label || originalKind, components: [], wires: [] };
    const nestedComponentIds = new Set();
    const nestedWireIds = new Set();
    const portsIn = inputPins.map((pin, index) => {
        const port = createComponent("PORT_IN", 60, 90 + index * 90, nestedComponentIds);
        nestedComponentIds.add(port.id);
        port.label = pin.label;
        port.props.portIndex = index;
        nested.components.push(port);
        return port;
    });
    const portsOut = outputPins.map((pin, index) => {
        const port = createComponent("PORT_OUT", 880, 120 + index * 100, nestedComponentIds);
        nestedComponentIds.add(port.id);
        port.label = pin.label;
        port.props.portIndex = index;
        nested.components.push(port);
        return port;
    });
    const connect = (from, fromPin, to, toPin) => {
        const wireId = createStableId("wire", nestedWireIds);
        nestedWireIds.add(wireId);
        nested.wires.push({ id: wireId, from: { componentId: from.id, pinId: fromPin }, to: { componentId: to.id, pinId: toPin } });
    };
    const gate = (kind, x, y, label) => {
        const item = createComponent(kind, x, y, nestedComponentIds);
        nestedComponentIds.add(item.id);
        if (label)
            item.label = label;
        nested.components.push(item);
        return item;
    };
    if (originalKind === "FULL_ADDER") {
        const xor1 = gate("XOR", 300, 100, "A⊕B");
        const xor2 = gate("XOR", 560, 100, "SUM");
        const and1 = gate("AND", 300, 260, "A·B");
        const and2 = gate("AND", 560, 260, "Cin·(A⊕B)");
        const or1 = gate("OR", 740, 260, "COUT");
        connect(portsIn[0], "out", xor1, "in0");
        connect(portsIn[1], "out", xor1, "in1");
        connect(xor1, "out", xor2, "in0");
        connect(portsIn[2], "out", xor2, "in1");
        connect(xor2, "out", portsOut[0], "in");
        connect(portsIn[0], "out", and1, "in0");
        connect(portsIn[1], "out", and1, "in1");
        connect(xor1, "out", and2, "in0");
        connect(portsIn[2], "out", and2, "in1");
        connect(and1, "out", or1, "in0");
        connect(and2, "out", or1, "in1");
        connect(or1, "out", portsOut[1], "in");
    }
    else if (originalKind === "DECODER2TO4") {
        const notA0 = gate("NOT", 260, 100, "¬A0");
        const notA1 = gate("NOT", 260, 240, "¬A1");
        connect(portsIn[0], "out", notA0, "in");
        connect(portsIn[1], "out", notA1, "in");
        const combinations = [
            [notA0, notA1], [portsIn[0], notA1], [notA0, portsIn[1]], [portsIn[0], portsIn[1]],
        ];
        combinations.forEach(([a, b], index) => {
            const and = gate("AND", 560, 80 + index * 120, `Y${index}`);
            connect(a, "out", and, "in0");
            connect(b, "out", and, "in1");
            connect(and, "out", portsOut[index], "in");
        });
    }
    else if (originalKind === "MUX4") {
        const notS0 = gate("NOT", 240, 430, "¬S0");
        const notS1 = gate("NOT", 240, 540, "¬S1");
        connect(portsIn[4], "out", notS0, "in");
        connect(portsIn[5], "out", notS1, "in");
        const selectPairs = [
            [notS0, notS1], [portsIn[4], notS1], [notS0, portsIn[5]], [portsIn[4], portsIn[5]],
        ];
        const terms = selectPairs.map(([s0, s1], index) => {
            const and = gate("AND", 500, 80 + index * 135, `D${index}`);
            and.props.inputCount = 3;
            connect(portsIn[index], "out", and, "in0");
            connect(s0, "out", and, "in1");
            connect(s1, "out", and, "in2");
            return and;
        });
        const or = gate("OR", 730, 270, "Y");
        or.props.inputCount = 4;
        terms.forEach((term, index) => connect(term, "out", or, `in${index}`));
        connect(or, "out", portsOut[0], "in");
    }
    project.circuits[circuitId] = nested;
    const inputMap = new Map(inputPins.map((pin, index) => [pin.id, `in${index}`]));
    const outputMap = new Map(outputPins.map((pin, index) => [pin.id, `out${index}`]));
    for (const wire of parent.wires) {
        if (wire.to.componentId === component.id)
            wire.to.pinId = inputMap.get(wire.to.pinId) ?? wire.to.pinId;
        if (wire.from.componentId === component.id)
            wire.from.pinId = outputMap.get(wire.from.pinId) ?? wire.from.pinId;
    }
    component.kind = "CUSTOM";
    component.subcircuitId = circuitId;
    component.props = { expandedFrom: originalKind };
    component.state = {};
    return circuitId;
}
function formatPortContentionWarning(item) {
    if (typeof item === "string")
        return item;
    const pinLabel = item.pin ?? (item.port != null && item.bit != null ? `${item.port}.${item.bit}` : "?");
    const externalValue = item.externalDrive ?? item.externalValue ?? item.external ?? item.driven ?? 1;
    const latchValue = item.mcuLatch ?? item.latchValue ?? item.latch ?? 0;
    return `Конфлікт на контакті ADuC841 ${pinLabel}: зовнішня схема подає ${externalValue}, але контролер утримує ${latchValue} (квазідвонапрямний порт 8051).`;
}
export function createBoardLogicAdapter(board) {
    const bridged = board;
    const driven = new Set();
    const syncDigitalDrives = (drives) => {
        const normalized = [];
        const nextDriven = new Set();
        for (const [rawPin, value] of drives.entries()) {
            const parsed = parsePortPin(rawPin);
            if (!parsed || (value !== 0 && value !== 1))
                continue;
            const pin = `${parsed.port}.${parsed.bit}`;
            nextDriven.add(pin);
            normalized.push({ pin, port: parsed.port, bit: parsed.bit, value });
        }
        if (typeof bridged.setExternalDigitalDrives === "function") {
            const contentions = bridged.setExternalDigitalDrives(normalized.map(({ port, bit, value }) => ({ port, bit, value }))) ?? [];
            driven.clear();
            for (const pin of nextDriven)
                driven.add(pin);
            return Array.isArray(contentions) ? contentions.map(formatPortContentionWarning) : [];
        }
        for (const oldPin of driven) {
            if (nextDriven.has(oldPin))
                continue;
            const parsed = parsePortPin(oldPin);
            if (parsed)
                board.setExternalDigitalDrive(parsed.port, parsed.bit, null);
        }
        const warnings = [];
        for (const entry of normalized) {
            board.setExternalDigitalDrive(entry.port, entry.bit, entry.value);
            if (entry.value === 1 && typeof board.getPortRaw === "function") {
                const latchBit = (board.getPortRaw(entry.port) >>> entry.bit) & 1;
                if (latchBit === 0) {
                    warnings.push(formatPortContentionWarning({
                        port: entry.port,
                        bit: entry.bit,
                        pin: entry.pin,
                        externalValue: 1,
                        latchValue: 0,
                    }));
                }
            }
        }
        driven.clear();
        for (const pin of nextDriven)
            driven.add(pin);
        return warnings;
    };
    const releaseAdcChannels = () => {
        bridged.clearExternalAdcChannels?.();
    };
    return {
        readPin(pin) {
            const parsed = parsePortPin(pin);
            if (!parsed)
                return "Z";
            return board.readBit(parsed.port, parsed.bit);
        },
        drivePin(pin, value) {
            const parsed = parsePortPin(pin);
            if (!parsed)
                return;
            const normalizedPin = `${parsed.port}.${parsed.bit}`;
            if (value === 0 || value === 1) {
                board.setExternalDigitalDrive(parsed.port, parsed.bit, value);
                driven.add(normalizedPin);
            }
            else {
                board.setExternalDigitalDrive(parsed.port, parsed.bit, null);
                driven.delete(normalizedPin);
            }
        },
        syncDigitalDrives,
        setAdcVoltage(channel, voltage, vrefMode = "auto") {
            if (!isSupportedAducAdcChannel(channel))
                return;
            const sanitized = voltage === null ? null : Number.isFinite(voltage) ? voltage : null;
            bridged.setExternalAdcChannel?.(channel, sanitized, vrefMode);
        },
        releaseAdcChannels,
        getAdcVref(vrefMode = "auto") {
            if (vrefMode === "5.0V")
                return 5.0;
            if (vrefMode === "2.5V")
                return 2.5;
            return 2.5;
        },
        releaseAll() {
            syncDigitalDrives(new Map());
            releaseAdcChannels();
        },
    };
}
function isPlainObject(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isKnownComponentKind(kind) {
    return typeof kind === "string" && (KNOWN_COMPONENT_KINDS.has(kind) || isAnalogKind(kind));
}
export function validateProject(project) {
    const errors = [];
    if (!isPlainObject(project)) {
        return ["Некоректний формат проєкту логічної схеми"];
    }
    if (project.version !== 1 && project.version !== 2) {
        errors.push("Непідтримувана версія проєкту логічної схеми");
    }
    if (project.name != null && typeof project.name !== "string") {
        errors.push("Некоректна назва проєкту логічної схеми");
    }
    if (!isPlainObject(project.circuits)) {
        errors.push("У проєкті відсутній словник схем");
        return errors;
    }
    const circuitsRecord = project.circuits;
    const rootCircuitId = project.rootCircuitId;
    if (typeof rootCircuitId !== "string" || !rootCircuitId || !isPlainObject(circuitsRecord[rootCircuitId])) {
        errors.push("Головну схему не знайдено");
    }
    const validCircuits = {};
    for (const [circuitKey, rawCircuit] of Object.entries(circuitsRecord)) {
        if (!isPlainObject(rawCircuit))
            continue;
        if (Array.isArray(rawCircuit.components) && Array.isArray(rawCircuit.wires)) {
            validCircuits[circuitKey] = rawCircuit;
        }
    }
    const safeProject = {
        version: project.version === 1 ? 1 : 2,
        name: typeof project.name === "string" ? project.name : "",
        rootCircuitId: typeof rootCircuitId === "string" ? rootCircuitId : "",
        circuits: validCircuits,
    };
    for (const [circuitKey, rawCircuit] of Object.entries(circuitsRecord)) {
        if (!isPlainObject(rawCircuit)) {
            errors.push(`Схема ${circuitKey}: некоректна структура схеми`);
            continue;
        }
        const circuitName = typeof rawCircuit.name === "string" && rawCircuit.name.trim() ? rawCircuit.name : circuitKey;
        const hasComponentsArray = Array.isArray(rawCircuit.components);
        const hasWiresArray = Array.isArray(rawCircuit.wires);
        if (!hasComponentsArray) {
            errors.push(`${circuitName}: відсутній або некоректний список елементів`);
        }
        if (!hasWiresArray) {
            errors.push(`${circuitName}: відсутній або некоректний список проводів`);
        }
        const components = new Map();
        if (hasComponentsArray) {
            let hasDuplicateComponentIds = false;
            for (const rawComponent of rawCircuit.components) {
                if (!isPlainObject(rawComponent)) {
                    errors.push(`${circuitName}: знайдено некоректний елемент`);
                    continue;
                }
                const hasValidId = typeof rawComponent.id === "string" && rawComponent.id.trim().length > 0;
                const compLabel = typeof rawComponent.label === "string" && rawComponent.label.trim()
                    ? rawComponent.label
                    : hasValidId
                        ? rawComponent.id
                        : String(rawComponent.kind ?? "?");
                if (!hasValidId) {
                    errors.push(`${circuitName}: елемент ${compLabel} не має коректного ідентифікатора`);
                }
                else if (components.has(rawComponent.id)) {
                    hasDuplicateComponentIds = true;
                }
                else {
                    components.set(rawComponent.id, rawComponent);
                }
                if (!isKnownComponentKind(rawComponent.kind)) {
                    errors.push(`${circuitName}: елемент ${compLabel} має невідомий тип ${String(rawComponent.kind)}`);
                }
                if (typeof rawComponent.x !== "number" ||
                    !Number.isFinite(rawComponent.x) ||
                    typeof rawComponent.y !== "number" ||
                    !Number.isFinite(rawComponent.y)) {
                    errors.push(`${circuitName}: елемент ${compLabel} має некоректні координати`);
                }
                if (rawComponent.rotation !== undefined &&
                    rawComponent.rotation !== 0 &&
                    rawComponent.rotation !== 90 &&
                    rawComponent.rotation !== 180 &&
                    rawComponent.rotation !== 270) {
                    errors.push(`${circuitName}: елемент ${compLabel} має некоректний кут повороту`);
                }
                if (rawComponent.label != null && typeof rawComponent.label !== "string") {
                    errors.push(`${circuitName}: елемент ${compLabel} має некоректний підпис`);
                }
                if (!isPlainObject(rawComponent.props)) {
                    errors.push(`${circuitName}: елемент ${compLabel} має відсутні або некоректні властивості props`);
                }
                if (!isPlainObject(rawComponent.state)) {
                    errors.push(`${circuitName}: елемент ${compLabel} має відсутній або некоректний стан state`);
                }
                if (rawComponent.kind === "CUSTOM") {
                    const subId = rawComponent.subcircuitId;
                    if (typeof subId !== "string" || !subId || !isPlainObject(circuitsRecord[subId])) {
                        errors.push(`${circuitName}: мікросхема ${compLabel} посилається на відсутню внутрішню схему`);
                    }
                }
            }
            if (hasDuplicateComponentIds) {
                errors.push(`${circuitName}: знайдено дублікати ідентифікаторів елементів`);
            }
        }
        if (hasWiresArray) {
            const seenWireIds = new Set();
            let hasDuplicateWireIds = false;
            for (const rawWire of rawCircuit.wires) {
                if (!isPlainObject(rawWire)) {
                    errors.push(`${circuitName}: знайдено некоректний провід`);
                    continue;
                }
                const hasValidWireId = typeof rawWire.id === "string" && rawWire.id.trim().length > 0;
                const wireId = hasValidWireId ? rawWire.id : "(без id)";
                if (!hasValidWireId) {
                    errors.push(`${circuitName}: провід не має коректного ідентифікатора`);
                }
                else if (seenWireIds.has(wireId)) {
                    hasDuplicateWireIds = true;
                }
                else {
                    seenWireIds.add(wireId);
                }
                const rawFrom = rawWire.from;
                const rawTo = rawWire.to;
                const fromComponentId = isPlainObject(rawFrom) && typeof rawFrom.componentId === "string" ? rawFrom.componentId : null;
                const fromPinId = isPlainObject(rawFrom) && typeof rawFrom.pinId === "string" ? rawFrom.pinId : null;
                const toComponentId = isPlainObject(rawTo) && typeof rawTo.componentId === "string" ? rawTo.componentId : null;
                const toPinId = isPlainObject(rawTo) && typeof rawTo.pinId === "string" ? rawTo.pinId : null;
                const fromFree = isPlainObject(rawFrom) && isFreeWireEndpoint(rawFrom);
                const toFree = isPlainObject(rawTo) && isFreeWireEndpoint(rawTo);
                if (fromComponentId === null || fromPinId === null || toComponentId === null || toPinId === null) {
                    errors.push(`${circuitName}: провід ${wireId} має некоректні кінцеві точки`);
                }
                else if (hasComponentsArray) {
                    const source = fromFree ? undefined : components.get(fromComponentId);
                    const destination = toFree ? undefined : components.get(toComponentId);
                    if ((!fromFree && !source) || (!toFree && !destination)) {
                        errors.push(`${circuitName}: провід ${wireId} посилається на відсутній елемент`);
                    }
                    else {
                        const sourcePin = source ? getComponentPins(source, safeProject).find((pin) => pin.id === fromPinId) : undefined;
                        const destinationPin = destination ? getComponentPins(destination, safeProject).find((pin) => pin.id === toPinId) : undefined;
                        if (!fromFree && !sourcePin)
                            errors.push(`${circuitName}: провід ${wireId} має невідомий контакт ${fromPinId}`);
                        if (!toFree && !destinationPin)
                            errors.push(`${circuitName}: провід ${wireId} має невідомий контакт ${toPinId}`);
                        if (!fromFree && !toFree && sourcePin && destinationPin) {
                            const sourceDomain = sourcePin.domain ?? "digital";
                            const destinationDomain = destinationPin.domain ?? "digital";
                            const analogWire = sourcePin.direction === "passive" && destinationPin.direction === "passive";
                            const digitalToAnalog = sourcePin.direction === "output" &&
                                sourceDomain === "digital" &&
                                destinationPin.direction === "passive" &&
                                destinationDomain !== "digital";
                            const analogToDigital = sourcePin.direction === "passive" &&
                                sourceDomain !== "digital" &&
                                destinationPin.direction === "input" &&
                                destinationDomain === "digital";
                            if (!analogWire && !digitalToAnalog && !analogToDigital) {
                                if (sourcePin.direction !== "output")
                                    errors.push(`${circuitName}: провід ${wireId} починається не з виходу`);
                                if (destinationPin.direction !== "input")
                                    errors.push(`${circuitName}: провід ${wireId} закінчується не на вході`);
                            }
                            if (analogWire && (sourceDomain === "digital" || destinationDomain === "digital")) {
                                errors.push(`${circuitName}: провід ${wireId} змішує несумісні домени`);
                            }
                        }
                    }
                }
                if (rawWire.mode != null && rawWire.mode !== "wire" && rawWire.mode !== "air") {
                    errors.push(`${circuitName}: провід ${wireId} має невідомий режим`);
                }
                if (rawWire.netName != null && typeof rawWire.netName !== "string") {
                    errors.push(`${circuitName}: провід ${wireId} має некоректну назву мережі`);
                }
                if (rawWire.bendPoints != null) {
                    if (!Array.isArray(rawWire.bendPoints)) {
                        errors.push(`${circuitName}: провід ${wireId} має некоректні точки згину`);
                    }
                    else if (rawWire.bendPoints.some((point) => !isPlainObject(point) ||
                        typeof point.x !== "number" ||
                        !Number.isFinite(point.x) ||
                        typeof point.y !== "number" ||
                        !Number.isFinite(point.y))) {
                        errors.push(`${circuitName}: провід ${wireId} має некоректну координату точки згину`);
                    }
                }
            }
            if (hasDuplicateWireIds) {
                errors.push(`${circuitName}: знайдено дублікати ідентифікаторів проводів`);
            }
        }
    }
    // Detect circular subcircuit nesting across valid circuits.
    const subcircuitVisitState = new Map();
    const reportedSubcircuitCycles = new Set();
    const visitSubcircuit = (circuitId) => {
        subcircuitVisitState.set(circuitId, "visiting");
        const circuit = validCircuits[circuitId];
        if (circuit && Array.isArray(circuit.components)) {
            const circuitName = typeof circuit.name === "string" && circuit.name.trim() ? circuit.name : circuitId;
            for (const component of circuit.components) {
                if (!isPlainObject(component) || component.kind !== "CUSTOM")
                    continue;
                const subId = component.subcircuitId;
                if (typeof subId !== "string" || !validCircuits[subId])
                    continue;
                const state = subcircuitVisitState.get(subId);
                if (state === "visiting") {
                    const cycleKey = `${circuitId}->${subId}`;
                    if (!reportedSubcircuitCycles.has(cycleKey)) {
                        reportedSubcircuitCycles.add(cycleKey);
                        const label = typeof component.label === "string" && component.label.trim() ? component.label : subId;
                        errors.push(`${circuitName}: виявлено циклічне вкладення мікросхеми ${label}`);
                    }
                }
                else if (!state) {
                    visitSubcircuit(subId);
                }
            }
        }
        subcircuitVisitState.set(circuitId, "visited");
    };
    for (const circuitId of Object.keys(validCircuits)) {
        if (!subcircuitVisitState.has(circuitId))
            visitSubcircuit(circuitId);
    }
    return errors;
}
export function cloneProject(project) {
    return JSON.parse(JSON.stringify(project));
}
export function logicValueLabel(value) {
    return String(value);
}
function defaultComponentData(kind) {
    const analog = getAnalogDefaults(kind);
    if (analog)
        return analog;
    switch (kind) {
        case "SWITCH": return { label: "SW", props: {}, state: { value: 0 } };
        case "BUTTON": return { label: "BTN", props: {}, state: { value: 0 } };
        case "CLOCK": return { label: "CLK", props: { frequencyHz: 1 }, state: { value: 0, lastToggleMs: 0 } };
        case "CONST0": return { label: "0", props: {}, state: {} };
        case "CONST1": return { label: "1", props: {}, state: {} };
        case "DIP4": return { label: "DIP4", props: {}, state: { value: 0 } };
        case "PORT_IN": return { label: "A", props: { portIndex: 0 }, state: {} };
        case "PORT_OUT": return { label: "Y", props: { portIndex: 0 }, state: {} };
        case "LED": return { label: "LED", props: { color: "green" }, state: {} };
        case "PROBE": return { label: "OUT", props: {}, state: {} };
        case "SEVEN_SEG": return { label: "7-SEG", props: { model: "RED_CC", color: "#ff2a2a", activeLow: false, common: "cathode" }, state: {} };
        case "DECODED_7SEG": return { label: "HEX-7", props: { model: "RED", color: "#ff2a2a" }, state: {} };
        case "HEX_DISPLAY": return { label: "HEX", props: { color: "#ff2a2a" }, state: {} };
        case "LED_BAR10": return { label: "BAR10", props: { model: "GREEN", color: "#32d35a", activeLow: false }, state: {} };
        case "RGB_LED_DIGITAL": return { label: "RGB", props: {}, state: {} };
        case "ADUC_OUT": return { label: "ADuC OUT", props: { pin: "P1.0" }, state: {} };
        case "ADUC_IN": return { label: "ADuC IN", props: { pin: "P3.2" }, state: {} };
        case "AND": return { label: "AND", props: { inputCount: 2 }, state: {} };
        case "OR": return { label: "OR", props: { inputCount: 2 }, state: {} };
        case "NAND": return { label: "NAND", props: { inputCount: 2 }, state: {} };
        case "NOR": return { label: "NOR", props: { inputCount: 2 }, state: {} };
        case "XOR": return { label: "XOR", props: { inputCount: 2 }, state: {} };
        case "XNOR": return { label: "XNOR", props: { inputCount: 2 }, state: {} };
        case "NOT": return { label: "NOT", props: {}, state: {} };
        case "BUFFER": return { label: "BUF", props: {}, state: {} };
        case "TRISTATE": return { label: "3-STATE", props: {}, state: {} };
        case "MUX4": return { label: "MUX 4:1", props: {}, state: {} };
        case "DECODER2TO4": return { label: "DEC 2→4", props: {}, state: {} };
        case "FULL_ADDER": return { label: "FULL ADDER", props: {}, state: {} };
        case "DFF": return { label: "D FF", props: {}, state: { q: 0, prevClock: 0 } };
        case "COUNTER4": return { label: "COUNTER 4", props: {}, state: { count: 0, prevClock: 0 } };
        case "SR_LATCH": return { label: "SR FF", props: { model: "CD4043" }, state: { q: 0, invalid: false } };
        case "JK_FF": return { label: "JK FF", props: { model: "74HC73" }, state: { q: 0, prevClock: 0 } };
        case "T_FF": return { label: "T FF", props: { model: "CD4027" }, state: { q: 0, prevClock: 0 } };
        case "SHIFT_REG8": return { label: "74HC595", props: { model: "74HC595" }, state: { value: 0, prevClock: 0 } };
        case "COMPARATOR_4BIT": return { label: "74HC85", props: { model: "74HC85" }, state: {} };
        case "ADDER_4BIT": return { label: "74HC283", props: { model: "74HC283" }, state: {} };
        case "BCD_TO_7SEG": return { label: "CD4511", props: { model: "CD4511", activeLow: false, allowHex: false }, state: {} };
        case "LOGIC_ANALYZER_8CH": return { label: "XLA1", props: { sampleRateHz: 1000, triggerChannel: 0, triggerEdge: "rising" }, state: { lastByte: 0, lastTrig: 0 } };
        case "CUSTOM": return { label: "CHIP", props: {}, state: {} };
        default: return { label: String(kind), props: {}, state: {} };
    }
}
function evaluateGate(kind, values) {
    const unknown = values.some((value) => value === "X" || value === "Z");
    const binary = values.filter(isBinary);
    switch (kind) {
        case "AND":
            if (binary.includes(0))
                return 0;
            return unknown ? "X" : 1;
        case "NAND": {
            const result = evaluateGate("AND", values);
            return result === 0 ? 1 : result === 1 ? 0 : "X";
        }
        case "OR":
            if (binary.includes(1))
                return 1;
            return unknown ? "X" : 0;
        case "NOR": {
            const result = evaluateGate("OR", values);
            return result === 0 ? 1 : result === 1 ? 0 : "X";
        }
        case "XOR":
            if (unknown)
                return "X";
            return (binary.reduce((sum, value) => sum + value, 0) & 1);
        case "XNOR":
            if (unknown)
                return "X";
            return (binary.reduce((sum, value) => sum + value, 0) & 1) ? 0 : 1;
        default:
            return "X";
    }
}
function normalizeUnary(value) {
    return value === 0 || value === 1 ? value : "X";
}
function invert(value) {
    if (value === 0)
        return 1;
    if (value === 1)
        return 0;
    return "X";
}
function isBinary(value) {
    return value === 0 || value === 1;
}
const BCD_7SEG_PATTERNS = [
    0b0111111, // 0: a b c d e f
    0b0000110, // 1: b c
    0b1011011, // 2: a b d e g
    0b1001111, // 3: a b c d g
    0b1100110, // 4: b c f g
    0b1101101, // 5: a c d f g
    0b1111101, // 6: a c d e f g
    0b0000111, // 7: a b c
    0b1111111, // 8: a b c d e f g
    0b1101111, // 9: a b c d f g
    0b1110111, // A: a b c e f g
    0b1111100, // b: c d e f g
    0b0111001, // C: a d e f
    0b1011110, // d: b c d e g
    0b1111001, // E: a d e f g
    0b1110001, // F: a e f g
];
function getBcd7SegMask(value, allowHex) {
    const digit = value & 0x0f;
    if (digit > 9 && !allowHex)
        return 0;
    return BCD_7SEG_PATTERNS[digit] ?? 0;
}
const SEQUENTIAL_DIGITAL_KINDS = new Set([
    "DFF",
    "COUNTER4",
    "SR_LATCH",
    "JK_FF",
    "T_FF",
    "SHIFT_REG8",
]);
function hasCombinationalCycle(circuit) {
    const digitalComponents = circuit.components.filter((item) => !isAnalogKind(item.kind));
    const digitalIds = new Set(digitalComponents.map((item) => item.id));
    const sequential = new Set(digitalComponents.filter((item) => SEQUENTIAL_DIGITAL_KINDS.has(item.kind)).map((item) => item.id));
    const adjacency = new Map();
    for (const component of digitalComponents)
        adjacency.set(component.id, []);
    for (const wire of circuit.wires) {
        if (!digitalIds.has(wire.from.componentId) || !digitalIds.has(wire.to.componentId))
            continue;
        if (sequential.has(wire.to.componentId))
            continue;
        adjacency.get(wire.from.componentId)?.push(wire.to.componentId);
    }
    const visiting = new Set();
    const visited = new Set();
    const visit = (id) => {
        if (visiting.has(id))
            return true;
        if (visited.has(id))
            return false;
        visiting.add(id);
        for (const next of adjacency.get(id) ?? [])
            if (visit(next))
                return true;
        visiting.delete(id);
        visited.add(id);
        return false;
    };
    return [...adjacency.keys()].some(visit);
}
function comparePortIndex(a, b) {
    return Number(a?.props?.portIndex ?? 0) - Number(b?.props?.portIndex ?? 0);
}
function parsePortPin(value) {
    if (typeof value !== "string")
        return null;
    const match = /^P([0-3])\.([0-7])$/i.exec(value.trim());
    if (!match)
        return null;
    return { port: `P${match[1]}`, bit: Number(match[2]) };
}
function clampInt(value, min, max) {
    return Math.max(min, Math.min(max, Math.round(Number.isFinite(value) ? value : min)));
}
