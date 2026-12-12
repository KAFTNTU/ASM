import { analogReferencePrefix, circuitNeedsContinuousAnalogStep, evaluateAnalogCircuit, formatAnalogPrimaryValue, formatEngineering, getAnalogDefinition, isAnalogKind, } from "./analogCircuit.js";
import { resolveStatefulAnalogSymbol } from "./statefulSymbolGeometry.js";
import { createPerfPanel, perfMeasure } from "./perfMonitor.js";
import { alignManualBendsToPins, assignDistinctNetWireColors, buildOrthogonalPathWithHops, captureNetWireMembership, computeWireNetIds, defaultWireBendPoints, detectWireCrossingsAndJunctions, findNearestWireSegmentHit, isAutoDefaultBendPoints, orthogonalPathFromPoints, orthogonalRoutePoints, parseEngineeringValue, pinExitDirectionFromBounds, routeCornerHandles, routeLiveWirePreview, routeWireWithPinDirections, simplifyOrthogonalPolyline, snapToGrid, stabilizeCircuitNetWireColors, STANDARD_GRID_UNITS, } from "./circuitGeometry.js";
import { formatGridStepOption, formatThemeLabel, getBilingualSearchTerms, getEditorLang, setEditorLang, toggleEditorLang, tr, translateCategoryName, translateComponentDescription, translateComponentTitle, translateFamilyLabel, translateGroupLabel, } from "./editorI18n.js";
import { buildBomRows, computeDcOperatingPoint, exportNetlistText, runAcFrequencySweep, runDcSweep, } from "./circuitAnalysis.js";
import { CIRCUIT_EXAMPLES, parseProjectJsonText, safeLoadProjectFromStorage, safeSaveProjectToStorage, sanitizeProjectForExport, } from "./circuitPersistence.js";
import { getCatalogModelsForKind, getDigitalIcCatalog, } from "./componentModelCatalog.js";
import { createFloatingWindowManager, openBodePlotterPanel, openDcSweepPanel, openFloatingPropertiesWindow, openFunctionGeneratorPanel, openLogicAnalyzerPanel, openMultimeterPanel, openNetlistBomPanel, openWattmeterPanel, } from "./floatingWindows.js";
import { SHEET_FORMATS, createSpreadsheetDock, exportSchematicAsPng, exportSchematicAsSvg, extractCircuitNets, printSchematicSheet, renderMultisimSheetFrameSvg, runElectricalRulesCheck, } from "./multisimWorkspacePanels.js";
import { COMPONENT_LIBRARY, EDITABLE_BUILTIN_KINDS, FREE_WIRE_COMPONENT_ID, cloneProject, createBoardLogicAdapter, createComponent, createCustomChip, createEmptyLogicProject, createStableId, evaluateCircuit, expandBuiltinComponent, getCircuitSymbolScale, getComponentBaseSize, getComponentBounds, getComponentPins, getComponentSize, getPinLocalPosition, getPinPosition, hasActiveClocks, hasMcuConnections, isFreeWireEndpoint, logicValueLabel, resetLogicProjectInstanceStates, stepLogicProject, } from "./logicCircuit.js";
const SVG_NS = "http://www.w3.org/2000/svg";
const STORAGE_KEY = "st841.logic-editor.project.v1";
const THEME_STORAGE_KEY = "st841.logic-editor.theme.ms";
const GRID_STEP_STORAGE_KEY = "st841.logic-editor.grid-step-std";
const SHEET_FORMAT_ORDER = ["A4", "A3", "A2", "A1", "A0"];
const SHEET_FALLBACK_MM = {
    A4: { widthMm: 297, heightMm: 210, widthUnits: 1170, heightUnits: 830 },
    A3: { widthMm: 420, heightMm: 297, widthUnits: 1650, heightUnits: 1170 },
    A2: { widthMm: 594, heightMm: 420, widthUnits: 2340, heightUnits: 1650 },
    A1: { widthMm: 841, heightMm: 594, widthUnits: 3310, heightUnits: 2340 },
    A0: { widthMm: 1189, heightMm: 841, widthUnits: 4680, heightUnits: 3310 },
};
const PIN_OPTIONS = Array.from({ length: 4 }, (_, port) => Array.from({ length: 8 }, (_, bit) => `P${port}.${bit}`)).flat();
const TOGGLE_ON_CLICK_KINDS = new Set([
    "SWITCH",
    "A_SWITCH",
    "A_SPDT_SWITCH",
    "A_DPST_SWITCH",
    "A_DPDT_SWITCH",
    "A_ROTARY_SWITCH_1P4T",
]);
const BENCH_INSTRUMENT_KINDS = new Set([
    "A_FUNCTION_GEN",
    "A_MULTIMETER",
    "A_WATTMETER",
    "A_BODE_PLOTTER",
    "LOGIC_ANALYZER_8CH",
    "A_OSCILLOSCOPE_2CH",
]);
const PASSIVE_TWO_PIN_KINDS = new Set([
    "A_RESISTOR",
    "A_CAPACITOR",
    "A_ELECTROLYTIC_CAPACITOR",
    "A_INDUCTOR",
    "A_FUSE",
    "A_SWITCH",
    "A_PUSH_BUTTON",
    "A_NTC",
    "A_PTC",
    "A_LDR",
    "A_VARISTOR",
    "A_TVS_DIODE",
    "A_CRYSTAL",
    "A_FERRITE_BEAD",
    "A_DIAC",
    "A_LAMP",
    "A_HEATER",
]);
const SUPPRESS_PIN_LABEL_KINDS = new Set([
    "A_OSCILLOSCOPE_2CH",
    "A_ADUC_ADC_IN",
    "A_FUNCTION_GEN",
    "A_MULTIMETER",
    "A_WATTMETER",
    "A_BODE_PLOTTER",
    "A_VOLTAGE_PROBE",
    "A_CURRENT_PROBE",
    "A_ELECTROLYTIC_CAPACITOR",
    "A_GND",
    "LED_BAR10",
]);
const analogInkBoundsCache = new Map();
const XLA_LED_COLORS = [
    "#f87171",
    "#fb923c",
    "#facc15",
    "#4ade80",
    "#2dd4bf",
    "#38bdf8",
    "#818cf8",
    "#e879f9",
];
const INDICATOR_COLORS = [
    { id: "RED", titleUk: "Червоний", titleEn: "Red", color: "#ff3434" },
    { id: "GREEN", titleUk: "Зелений", titleEn: "Green", color: "#32d35a" },
    { id: "BLUE", titleUk: "Синій", titleEn: "Blue", color: "#2f7dff" },
    { id: "YELLOW", titleUk: "Жовтий", titleEn: "Yellow", color: "#ffd23f" },
    { id: "AMBER", titleUk: "Бурштиновий", titleEn: "Amber", color: "#ff9f1a" },
    { id: "WHITE", titleUk: "Білий", titleEn: "White", color: "#f3f7ff" },
];
function componentBrowserVariants(kind) {
    if (kind === "LED") {
        return INDICATOR_COLORS.map((entry) => {
            const colorTitle = tr(entry.titleUk, entry.titleEn);
            return {
                id: entry.id,
                title: colorTitle,
                description: tr(`Логічний LED: ${entry.titleUk.toLowerCase()}`, `Logic LED: ${entry.titleEn.toLowerCase()}`),
                props: { model: entry.id, color: entry.color },
            };
        });
    }
    if (kind === "SEVEN_SEG") {
        return INDICATOR_COLORS.flatMap((entry) => {
            const colorTitle = tr(entry.titleUk, entry.titleEn);
            return [
                {
                    id: `${entry.id}_CC`,
                    title: tr(`${colorTitle}, спільний катод`, `${colorTitle}, common cathode`),
                    description: tr("Сегмент світиться при логічній 1", "Segment lights on logic 1"),
                    props: { model: `${entry.id}_CC`, color: entry.color, activeLow: false, common: "cathode" },
                },
                {
                    id: `${entry.id}_CA`,
                    title: tr(`${colorTitle}, спільний анод`, `${colorTitle}, common anode`),
                    description: tr("Сегмент світиться при логічному 0", "Segment lights on logic 0"),
                    props: { model: `${entry.id}_CA`, color: entry.color, activeLow: true, common: "anode" },
                },
            ];
        });
    }
    if (kind === "DECODED_7SEG" || kind === "HEX_DISPLAY") {
        return INDICATOR_COLORS.map((entry) => ({
            id: entry.id,
            title: tr(entry.titleUk, entry.titleEn),
            description: tr("Вбудоване декодування 4-бітного HEX-коду", "Built-in 4-bit HEX decoder"),
            props: { model: entry.id, color: entry.color },
        }));
    }
    if (kind === "LED_BAR10") {
        return [
            { id: "GREEN", title: tr("10× зелений", "10× Green"), description: tr("Десять зелених сегментів", "Ten green segments"), props: { model: "GREEN", color: "#32d35a", activeLow: false } },
            { id: "RED", title: tr("10× червоний", "10× Red"), description: tr("Десять червоних сегментів", "Ten red segments"), props: { model: "RED", color: "#ff3434", activeLow: false } },
            { id: "YELLOW", title: tr("10× жовтий", "10× Yellow"), description: tr("Десять жовтих сегментів", "Ten yellow segments"), props: { model: "YELLOW", color: "#ffd23f", activeLow: false } },
            { id: "MULTI", title: tr("Шкала зелений–жовтий–червоний", "Green–Yellow–Red level bar"), description: tr("Типова індикаторна шкала рівня", "Standard level bargraph"), props: { model: "MULTI", color: "multi", activeLow: false } },
        ];
    }
    return [];
}
export function createLogicEditor(options) {
    const adapter = createBoardLogicAdapter(options.board);
    if (options.getAdcReferenceVoltage) {
        const getAdcVref = options.getAdcReferenceVoltage;
        adapter.getAdcVref = (mode) => getAdcVref(mode);
    }
    const readOnlyAdapter = {
        readPin: (pin) => adapter.readPin(pin),
        drivePin: () => undefined,
        releaseAll: () => undefined,
        syncDigitalDrives: () => [],
    };
    const initialStorage = safeLoadProjectFromStorage(STORAGE_KEY);
    let project = initialStorage.project;
    let storageWarning = initialStorage.warning;
    let recoveryWarningShown = false;
    let dirty = false;
    let theme = loadInitialTheme();
    let gridStep = loadInitialGridStep();
    const snap = (value) => (gridStep <= 1 ? Math.round(value) : snapToGrid(value, gridStep));
    const snapToStandard10 = (value) => snapToGrid(value, Math.max(10, gridStep));
    const effectiveWireGrid = () => Math.max(5, gridStep);
    const formatWorldMm = (worldCoord) => {
        const snappedCoord = gridStep <= 1 ? worldCoord : snap(worldCoord);
        const mm = Number(((snappedCoord / 10) * 2.54).toFixed(2));
        return Object.is(mm, -0) ? "0" : String(mm);
    };
    let activeBrowserRefreshLang = null;
    let currentCircuitId = project.rootCircuitId;
    let selectedId = null;
    let selectedWireId = null;
    let selectedIds = new Set();
    let selectedWireIds = new Set();
    let tool = "select";
    let pendingCustomCircuitId = null;
    let pendingWire = null;
    let pendingBends = [];
    /** pendingBends snapshots taken before each manual-routing click (one Backspace = one click). */
    let pendingBendUndo = [];
    let wireCursor = null;
    let running = true;
    let open = false;
    let destroyed = false;
    let rafId = null;
    const clockLastToggleMs = new Map();
    let lastClockTime = performance.now();
    let lastEvalTimestamp = performance.now();
    let lastAnalogStepSeconds = 0.01;
    let simulationTimeSeconds = 0;
    let evaluation = evaluateCircuit(project, currentCircuitId, adapter);
    let dragState = null;
    let bendDragState = null;
    let wireDragState = null;
    let marqueeState = null;
    let marqueeRect = null;
    let hoveredPin = null;
    let dragFramePending = false;
    let wireFramePending = false;
    let spacePressed = false;
    let preDragProject = null;
    let panState = null;
    let viewport = { x: 0, y: 0, width: 1400, height: 900 };
    let history = [];
    let future = [];
    let saveTimer = null;
    let statusFlashTimer = null;
    let libraryFilter = "";
    let wireColorPopover = null;
    let wirePreviewPath = null;
    let freeEndpointSeq = 1;
    let wireStructureVersion = 0;
    let viewportFramePending = false;
    let navIdleTimer = null;
    let wheelZoomActiveUntil = 0;
    let lastEvalDurationMs = 0;
    let hoverFramePending = false;
    let pendingHoverEvent = null;
    let ercBadgeCache = null;
    const dynQueryCache = new WeakMap();
    const autoAssignedBends = new WeakSet();
    let netColorCache = null;
    let svgDomCache = null;
    let wireStaticConflictCache = null;
    let routingBaseCache = null;
    const DYNAMIC_COMPONENT_KINDS = new Set([
        "LED",
        "PROBE",
        "PORT_OUT",
        "SEVEN_SEG",
        "DECODED_7SEG",
        "HEX_DISPLAY",
        "LED_BAR10",
        "RGB_LED_DIGITAL",
        "SWITCH",
        "BUTTON",
        "DIP4",
        "CLOCK",
        "A_ADUC_ADC_IN",
        "A_VOLTMETER",
        "A_AMMETER",
        "A_FREQUENCY_METER",
        "A_MULTIMETER",
        "A_FUNCTION_GEN",
        "A_WATTMETER",
        "A_VOLTAGE_PROBE",
        "A_CURRENT_PROBE",
        "LOGIC_ANALYZER_8CH",
        "A_OSCILLOSCOPE_2CH",
        "A_RGB_LED",
        "A_DUAL_COLOR_LED",
        "A_OPTOCOUPLER",
        "A_LED",
        "A_IR_LED",
        "A_LASER_DIODE",
        "A_LAMP",
    ]);
    let componentIndexCache = null;
    function findComponentFast(id) {
        const arr = currentCircuit().components;
        if (!componentIndexCache || componentIndexCache.arr !== arr || componentIndexCache.len !== arr.length) {
            componentIndexCache = { arr, len: arr.length, map: new Map(arr.map((c) => [c.id, c])) };
        }
        const hit = componentIndexCache.map.get(id);
        if (hit && hit.id === id)
            return hit;
        componentIndexCache = { arr, len: arr.length, map: new Map(arr.map((c) => [c.id, c])) };
        return componentIndexCache.map.get(id);
    }
    const autoRouteCache = new Map();
    let floatingPaste = null;
    let lastFreePreviewPoints = null;
    let snapApproachBends = null;
    let clipboard = null;
    let pasteOffset = 0;
    let showAirwires = true;
    let pendingWireMode = "wire";
    let pendingPlacementProps = null;
    let pendingPlacementRotation = 0;
    let lastComponentTap = null;
    let diagOpen = false;
    let inspectorOpen = false;
    let inspectorPinnedByToolbar = false;
    let inspectorUserDismissed = false;
    let activeExample = null;
    let compactDetails = true;
    let showDcNodeVoltages = false;
    let showGrid = true;
    let showSheetFrame = false;
    let highlightedNetId = null;
    let selectedNoteId = null;
    let noteDragState = null;
    let pendingTextNote = null;
    let simStoppedAtZero = false;
    let simSpeedMultiplier = 1;
    let integrationMethod = "backward-euler";
    const scopeSamples = new Map();
    const logicAnalyzerSamples = new Map();
    let activeScopeDialog = null;
    const activeScopeDialogs = new Map();
    const modal = div("logicEditorModal hidden");
    modal.dataset.editorTheme = theme;
    modal.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    const shell = div("logicEditorShell msDesktopLayout");
    modal.appendChild(shell);
    const winMgr = createFloatingWindowManager(shell);
    const projectNameInput = document.createElement("input");
    projectNameInput.type = "text";
    projectNameInput.className = "logicProjectNameInput";
    projectNameInput.value = project.name;
    projectNameInput.title = tr("Назва проєкту схеми", "Schematic project name");
    projectNameInput.setAttribute("aria-label", "Назва проєкту схеми");
    const dirtyBadge = document.createElement("span");
    dirtyBadge.className = "logicDirtyBadge hidden";
    dirtyBadge.title = tr("Є незбережені у JSON зміни", "Unsaved JSON changes");
    const windowActions = div("logicWindowActions");
    const langToggleButton = textButton(getEditorLang() === "en" ? "🌐 EN" : "🌐 UA", "logicThemeToggle msLangToggleBtn");
    langToggleButton.title = "Перемкнути мову інтерфейсу та елементів (Українська / English)";
    langToggleButton.setAttribute("aria-label", "Перемкнути мову інтерфейсу та елементів (Українська / English)");
    const themeToggleButton = textButton(themeLabel(theme), "logicThemeToggle");
    themeToggleButton.title = tr("Перемкнути тему (Світла / Кремова / Темна)", "Switch editor theme (Light / Warm / Dark)");
    themeToggleButton.setAttribute("aria-label", "Перемкнути тему редактора");
    const closeButton = textButton("✕", "logicWindowClose");
    closeButton.title = tr("Закрити редактор", "Close editor");
    windowActions.append(projectNameInput, dirtyBadge, langToggleButton, themeToggleButton, closeButton);
    const menuBar = div("logicMenuBar");
    const fileButton = menuButton("Файл");
    const editButton = menuButton("Правка");
    const viewButton = menuButton("Вигляд");
    const placeButton = menuButton("Розміщення");
    const simMenuButton = menuButton("Симуляція");
    const analysisButton = menuButton("Аналіз");
    const toolsMenuButton = menuButton("Інструменти");
    const examplesButton = menuButton("Приклади");
    const windowMenuButton = menuButton("Вікно");
    const helpButton = menuButton("Довідка");
    const menuBarSpacer = div("logicMenuBarSpacer");
    menuBar.append(fileButton, editButton, viewButton, placeButton, simMenuButton, analysisButton, toolsMenuButton, examplesButton, windowMenuButton, helpButton, menuBarSpacer, windowActions);
    // Unified Engineering Main Toolbar (Placement + Standard Grid/Sheet/Scale/Print + Simulation Pod + View/Tools)
    const makeGrip = () => {
        const g = document.createElement("span");
        g.className = "msToolbarGrip";
        g.textContent = "⋮⋮";
        return g;
    };
    const makeDivider = () => div("logicToolbarDivider");
    const makeStdBtn = (icon, tooltip, extraClass = "") => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `msToolBtn${extraClass ? ` ${extraClass}` : ""}`;
        b.title = tooltip;
        b.setAttribute("aria-label", tooltip);
        b.textContent = icon;
        return b;
    };
    const undoToolButton = toolbarButton("↶", "Скасувати", "Скасувати останню дію (Ctrl+Z)", false, undefined, true);
    undoToolButton.classList.add("msToolBtn");
    const redoToolButton = toolbarButton("↷", "Повторити", "Повторити скасовану дію (Ctrl+Shift+Z)", false, undefined, true);
    redoToolButton.classList.add("msToolBtn");
    const fitButton = toolbarButton("⌂", "Умістити", "Показати всю схему", false, undefined, true);
    fitButton.classList.add("msToolBtn");
    const sheetFrameBtn = makeStdBtn("⊞", "Показати або приховати креслярську рамку та кутовий штамп", "msToolbarCollapseMd");
    sheetFrameBtn.classList.toggle("active", showSheetFrame);
    sheetFrameBtn.setAttribute("aria-pressed", String(showSheetFrame));
    const nodeVoltBtn = makeStdBtn("V", "Показати напруги вузлів на схемі (DC OP)", "msToolbarCollapseMd");
    nodeVoltBtn.classList.toggle("active", showDcNodeVoltages);
    nodeVoltBtn.setAttribute("aria-pressed", String(showDcNodeVoltages));
    // Interactive Simulation Pod (Run / Pause / Stop / Step / Speed / LCD / 0-I Rocker Switch)
    const simPod = div("msSimPod");
    const runButton = toolbarButton("⏸", "Симуляція", "Запустити або призупинити симуляцію (F5)", false, undefined, true);
    runButton.classList.add("active", "logicSimRunBtn", "msSimRunBtn", "running");
    const stopSimButton = document.createElement("button");
    stopSimButton.type = "button";
    stopSimButton.className = "msSimStopBtn";
    stopSimButton.title = "Зупинити симуляцію та скинути t = 0";
    stopSimButton.setAttribute("aria-label", "Зупинити симуляцію");
    stopSimButton.textContent = "■";
    const stepButton = toolbarButton("⏭", "Крок", "Один крок симуляції (5 мс)", false, undefined, true);
    stepButton.classList.add("msSimStepBtn");
    const simSpeedSelect = document.createElement("select");
    simSpeedSelect.className = "logicSimSpeedSelect";
    simSpeedSelect.title = "Швидкість симуляції та метод інтегрування";
    simSpeedSelect.setAttribute("aria-label", "Швидкість симуляції");
    for (const [val, labelText] of [
        ["0.1", "0.1×"],
        ["1", "1×"],
        ["5", "5×"],
        ["1-trap", "1× Trap (LC)"],
    ]) {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = labelText;
        if (val === "1")
            opt.selected = true;
        simSpeedSelect.appendChild(opt);
    }
    const simLcd = div("msSimLcd");
    const simLcdMode = document.createElement("span");
    simLcdMode.className = "msSimLcdMode";
    simLcdMode.textContent = "TRAN";
    const simLcdTime = document.createElement("span");
    simLcdTime.className = "msSimLcdTime";
    simLcdTime.textContent = "0.000 s";
    const simPulseLed = document.createElement("span");
    simPulseLed.className = "msSimPulseLed";
    simPulseLed.innerHTML = "<span></span><span></span><span></span><span></span>";
    simLcd.append(simLcdMode, simLcdTime, simPulseLed);
    const rockerSwitch = document.createElement("button");
    rockerSwitch.type = "button";
    rockerSwitch.className = "msRockerSwitch on";
    rockerSwitch.setAttribute("role", "switch");
    rockerSwitch.setAttribute("aria-checked", "true");
    rockerSwitch.setAttribute("aria-label", "Головний тумблер симуляції 0 / I");
    rockerSwitch.title = "Головний тумблер живлення симуляції (0 / I)";
    rockerSwitch.innerHTML = "<span>0</span><span>I</span>";
    simPod.append(runButton, stopSimButton, stepButton, simSpeedSelect, simLcd, rockerSwitch);
    const mainToolbar = div("logicMainToolbar");
    mainToolbar.setAttribute("role", "toolbar");
    mainToolbar.setAttribute("aria-label", "Головна панель редактора");
    const leadGrip = makeGrip();
    leadGrip.classList.add("msToolbarCollapseSm");
    mainToolbar.appendChild(leadGrip);
    const quickPlacePartBtn = makeStdBtn("⊞ Компонент…", "Вибрати компонент із бази даних (Ctrl+W)", "withLabel");
    quickPlacePartBtn.addEventListener("click", () => openComponentBrowser());
    mainToolbar.appendChild(quickPlacePartBtn);
    const divAfterPlacePart = makeDivider();
    divAfterPlacePart.classList.add("msToolbarCollapseSm");
    mainToolbar.appendChild(divAfterPlacePart);
    const toolbarCategories = [
        { category: "Sources", label: "Sources", previewKind: "A_VDC" },
        { category: "Basic", label: "Basic", previewKind: "A_RESISTOR" },
        { category: "Diodes", label: "Diodes", previewKind: "A_DIODE" },
        { category: "Transistors", label: "Trans.", previewKind: "A_NPN" },
        { category: "Analog", label: "Analog", previewKind: "A_OP_AMP" },
        { category: "CMOS", label: "Digital", previewKind: "NAND" },
    ];
    const categoryToolbarButtons = [];
    for (const item of toolbarCategories) {
        const button = toolbarButton("", "", `Відкрити групу компонентів «${item.category}»`, false, item.previewKind, true);
        button.classList.add("logicCategoryToolbarButton", "msToolbarCollapseSm");
        button.dataset.category = item.category;
        button.setAttribute("aria-label", item.category);
        button.addEventListener("click", (event) => {
            event.stopPropagation();
            openComponentBrowser(item.category);
        });
        categoryToolbarButtons.push({ category: item.category, button });
        mainToolbar.appendChild(button);
    }
    const inUseSelect = document.createElement("select");
    inUseSelect.className = "logicInUseSelect hidden";
    const placeGndQuickBtn = makeStdBtn("⏚", "Розмістити землю (GND)");
    const gridStepWrap = document.createElement("span");
    gridStepWrap.className = "msGridStepWrap msToolbarCollapseSm";
    gridStepWrap.title = "Стандартний крок інженерної сітки (2.54 мм = 0.1″)";
    const gridStepCaption = document.createElement("span");
    gridStepCaption.textContent = "Сітка:";
    const gridStepSelect = document.createElement("select");
    gridStepSelect.className = "msToolbarSelect msGridStepSelect";
    gridStepSelect.setAttribute("aria-label", "Крок сітки");
    const rebuildGridStepOptions = () => {
        gridStepSelect.innerHTML = "";
        for (const stepVal of [5, 10, 20, 40, 1]) {
            const opt = document.createElement("option");
            opt.value = String(stepVal);
            opt.textContent = formatGridStepOption(stepVal);
            if (stepVal === gridStep)
                opt.selected = true;
            gridStepSelect.appendChild(opt);
        }
    };
    rebuildGridStepOptions();
    gridStepWrap.append(gridStepCaption, gridStepSelect);
    const sheetFormatWrap = document.createElement("span");
    sheetFormatWrap.className = "msGridStepWrap msSheetFormatWrap";
    sheetFormatWrap.title = "Формат креслярського аркуша (ISO A4–A0)";
    const sheetFormatCaption = document.createElement("span");
    sheetFormatCaption.textContent = "Аркуш:";
    const sheetFormatSelect = document.createElement("select");
    sheetFormatSelect.className = "msToolbarSelect msSheetFormatSelect";
    sheetFormatSelect.setAttribute("aria-label", "Формат аркуша");
    const rebuildSheetFormatOptions = () => {
        const activeFmt = project.circuits[currentCircuitId]?.sheetFormat ?? "A3";
        sheetFormatSelect.innerHTML = "";
        for (const fmt of SHEET_FORMAT_ORDER) {
            const spec = SHEET_FORMATS?.[fmt] ?? SHEET_FALLBACK_MM[fmt];
            const opt = document.createElement("option");
            opt.value = fmt;
            opt.textContent = `${fmt} (${spec.widthMm}×${spec.heightMm})`;
            if (fmt === activeFmt)
                opt.selected = true;
            sheetFormatSelect.appendChild(opt);
        }
    };
    rebuildSheetFormatOptions();
    sheetFormatWrap.style.display = "none";
    sheetFormatWrap.append(sheetFormatCaption, sheetFormatSelect);
    const scaleWrap = document.createElement("span");
    scaleWrap.className = "msGridStepWrap msScaleWrap";
    scaleWrap.title = "Розмір умовних позначень елементів на схемі";
    const scaleCaption = document.createElement("span");
    scaleCaption.textContent = "Розмір символів:";
    const scaleSelect = document.createElement("select");
    scaleSelect.className = "msToolbarSelect msScaleSelect";
    scaleSelect.setAttribute("aria-label", "Розмір символів");
    for (const [scaleVal, scaleText] of [
        ["0.5", "50%"],
        ["0.75", "75%"],
        ["1", "100%"],
        ["1.25", "125%"],
    ]) {
        const opt = document.createElement("option");
        opt.value = scaleVal;
        opt.textContent = scaleText;
        if (Number(scaleVal) === getCircuitSymbolScale(project, currentCircuitId))
            opt.selected = true;
        scaleSelect.appendChild(opt);
    }
    scaleWrap.append(scaleCaption, scaleSelect);
    const printBtn = makeStdBtn("🖨 Друк", "Друк схеми або збереження у PDF за вибраним форматом аркуша (Ctrl+P)", "withLabel msPrintBtn msToolbarCollapseMd");
    const toolbarSpacer = div("logicToolbarSpacer");
    const inspectorToolButton = toolbarButton("⚙", "Властивості", "Показати або приховати панель властивостей", false, undefined, true);
    const truthButton = toolbarButton("▦", "Таблиця", "Побудувати таблицю істинності", false, undefined, true);
    truthButton.classList.add("msToolbarCollapseMd");
    const verifyButton = toolbarButton("✓", "Перевірити", "Перевірити схему за заданими тестовими векторами", false, undefined, true);
    verifyButton.classList.add("msToolbarCollapseMd");
    const chipButton = toolbarButton("▣", "Мікросхема", "Створити вкладену мікросхему", false, undefined, true);
    chipButton.classList.add("msToolbarCollapseMd");
    const fullscreenButton = toolbarButton("⛶", "На весь екран", "Увімкнути або вимкнути повноекранний режим", false, undefined, true);
    const moreToolsBtn = makeStdBtn("⋯", "Додаткові дії панелі", "msToolbarMoreBtn");
    moreToolsBtn.setAttribute("aria-haspopup", "menu");
    moreToolsBtn.setAttribute("aria-expanded", "false");
    mainToolbar.append(placeGndQuickBtn, makeDivider(), undoToolButton, redoToolButton, fitButton, makeDivider(), gridStepWrap, sheetFormatWrap, scaleWrap, printBtn, toolbarSpacer, simPod, makeDivider(), nodeVoltBtn, sheetFrameBtn, inspectorToolButton, truthButton, verifyButton, chipButton, fullscreenButton, moreToolsBtn);
    const breadcrumb = div("logicBreadcrumb");
    const body = div("logicEditorBody msWorkspaceBody");
    const canvasArea = div("logicCanvasArea");
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.classList.add("logicCanvas");
    svg.classList.toggle("compactDetails", compactDetails);
    svg.setAttribute("tabindex", "0");
    canvasArea.appendChild(svg);
    const emptyHint = div("logicEmptyHint hidden");
    emptyHint.innerHTML = "";
    emptyHint.style.display = "none";
    canvasArea.appendChild(emptyHint);
    const instrumentRail = div("logicInstrumentRail");
    const instrumentKinds = [
        { kind: "A_MULTIMETER", title: "Цифровий мультиметр (XMM)" },
        { kind: "A_FUNCTION_GEN", title: "Функціональний генератор (XFG)" },
        { kind: "A_WATTMETER", title: "Ватметр (XWM)" },
        { kind: "A_OSCILLOSCOPE_2CH", title: "Осцилограф 2 канали (XSC)" },
        { kind: "A_BODE_PLOTTER", title: "Графопобудовник Боде (XBP)" },
        { kind: "LOGIC_ANALYZER_8CH", title: "Логічний аналізатор 8 кан. (XLA)" },
        { kind: "A_FREQUENCY_METER", title: "Частотомір", dividerBefore: true },
        { kind: "A_VOLTMETER", title: "Вольтметр" },
        { kind: "A_AMMETER", title: "Амперметр" },
        { kind: "A_VOLTAGE_PROBE", title: "Вимірювальний щуп напруги (PRV)", dividerBefore: true },
        { kind: "A_CURRENT_PROBE", title: "Вимірювальний щуп струму (PRI)" },
    ];
    const instrumentRailButtons = [];
    for (const item of instrumentKinds) {
        if (item.dividerBefore) {
            const divider = div("logicInstrumentRailDivider");
            instrumentRail.appendChild(divider);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "logicInstrumentRailButton";
        button.dataset.instrumentKind = item.kind;
        const translatedTitle = translateComponentTitle(item.kind, item.title);
        button.title = translatedTitle;
        button.setAttribute("aria-label", translatedTitle);
        button.innerHTML = componentPreviewSvg(item.kind);
        button.addEventListener("click", () => {
            if (tool === item.kind) {
                setTool("select");
                return;
            }
            pendingPlacementProps = null;
            setTool(item.kind);
            const liveTitle = translateComponentTitle(item.kind, item.title);
            flashStatus(tr(`${liveTitle}: клацніть на робочому полі`, `${liveTitle}: click on the schematic sheet`));
        });
        instrumentRailButtons.push({ kind: item.kind, fallbackUk: item.title, button });
        instrumentRail.appendChild(button);
    }
    // Heads-up display: zoom controls and live cursor coordinates in mm.
    const canvasHud = div("logicCanvasHud");
    const hudZoomOut = textButton("−", "logicHudButton");
    hudZoomOut.title = "Зменшити";
    const hudZoomValue = document.createElement("span");
    hudZoomValue.className = "logicHudZoom";
    const hudZoomIn = textButton("+", "logicHudButton");
    hudZoomIn.title = "Збільшити";
    const hudFit = textButton("⌂", "logicHudButton");
    hudFit.title = "Умістити схему";
    const hudCoords = document.createElement("span");
    hudCoords.className = "logicHudCoords";
    hudCoords.textContent = `X: 0 ${tr("мм", "mm")}  Y: 0 ${tr("мм", "mm")}`;
    const hudProbe = document.createElement("span");
    hudProbe.className = "logicHudProbe hidden";
    canvasHud.append(hudZoomOut, hudZoomValue, hudZoomIn, hudFit, hudCoords, hudProbe);
    canvasHud.addEventListener("pointerdown", (event) => event.stopPropagation());
    canvasHud.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    const exampleBanner = div("logicExampleBanner hidden");
    exampleBanner.addEventListener("pointerdown", (event) => event.stopPropagation());
    exampleBanner.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    canvasArea.appendChild(exampleBanner);
    const perfPanel = createPerfPanel(canvasArea, () => ({
        components: currentCircuit().components.length,
        wires: currentCircuit().wires.length,
    }));
    const inspectorDrawer = div("logicInspectorDrawer hidden");
    inspectorDrawer.addEventListener("pointerdown", (event) => event.stopPropagation());
    inspectorDrawer.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    const inspectorHeader = div("logicInspectorHeader");
    const inspectorTitle = document.createElement("h3");
    inspectorTitle.className = "logicInspectorTitle";
    inspectorTitle.textContent = "Властивості";
    const inspectorClose = textButton("✕", "logicExampleBannerClose");
    inspectorClose.title = "Сховати інспектор";
    inspectorHeader.append(inspectorTitle, inspectorClose);
    const inspectorBody = div("logicInspectorBody");
    inspectorDrawer.append(inspectorHeader, inspectorBody);
    canvasArea.appendChild(inspectorDrawer);
    const quickSliderBar = div("logicQuickSliderBar hidden");
    quickSliderBar.addEventListener("pointerdown", (event) => event.stopPropagation());
    quickSliderBar.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    canvasArea.appendChild(quickSliderBar);
    const sidebar = div("logicSidebar");
    const sidebarTabs = div("logicSidebarTabs");
    const libraryTab = textButton("У схемі", "logicSidebarTab active");
    const propertiesTab = textButton("Властивості", "logicSidebarTab");
    sidebarTabs.append(libraryTab, propertiesTab);
    const libraryPanel = div("logicLibraryPanel");
    const propertiesPanel = div("logicPropertiesPanel hidden");
    sidebar.append(sidebarTabs, libraryPanel, propertiesPanel);
    const applyLayerToggle = (layer, value) => {
        if (layer === "showGrid")
            showGrid = value;
        else if (layer === "showSheetFrame") {
            showSheetFrame = value;
            sheetFrameBtn.classList.toggle("active", showSheetFrame);
            sheetFrameBtn.setAttribute("aria-pressed", String(showSheetFrame));
        }
        else if (layer === "showNodeVoltages") {
            showDcNodeVoltages = value;
            nodeVoltBtn.classList.toggle("active", showDcNodeVoltages);
            nodeVoltBtn.setAttribute("aria-pressed", String(showDcNodeVoltages));
        }
        else if (layer === "showPinNumbers") {
            compactDetails = !value;
            svg.classList.toggle("compactDetails", compactDetails);
            return;
        }
        else if (layer === "showAirwires") {
            showAirwires = value;
        }
        renderCanvas();
    };
    const setGridStep = (nextStep) => {
        gridStep = nextStep;
        gridStepSelect.value = String(gridStep);
        try {
            localStorage.setItem(GRID_STEP_STORAGE_KEY, String(gridStep));
        }
        catch {
            // Ignore storage errors in restricted environments.
        }
        renderCanvas();
        flashStatus(`${tr("Крок сітки", "Grid step")}: ${formatGridStepOption(gridStep)}`);
    };
    function fitSheetInViewport(fmt) {
        const activeFmt = fmt ?? currentCircuit().sheetFormat ?? "A3";
        const spec = SHEET_FORMATS?.[activeFmt] ?? SHEET_FALLBACK_MM[activeFmt];
        let sx = 0;
        let sy = 0;
        let sw = spec.widthUnits;
        let sh = spec.heightUnits;
        const sheetEl = svg.querySelector("g.msSheetFrameLayer");
        if (sheetEl) {
            const attrX = Number(sheetEl.getAttribute("data-sheet-x"));
            const attrY = Number(sheetEl.getAttribute("data-sheet-y"));
            const attrW = Number(sheetEl.getAttribute("data-sheet-width"));
            const attrH = Number(sheetEl.getAttribute("data-sheet-height"));
            if (Number.isFinite(attrX) && Number.isFinite(attrY) && attrW > 0 && attrH > 0) {
                sx = attrX;
                sy = attrY;
                sw = attrW;
                sh = attrH;
            }
        }
        const padX = Math.max(40, sw * 0.04);
        const padY = Math.max(40, sh * 0.04);
        const totalW = sw + padX * 2;
        const totalH = sh + padY * 2;
        const aspect = Math.max(1, svg.clientWidth || 1400) / Math.max(1, svg.clientHeight || 900);
        const targetWidth = clamp(Math.max(totalW, totalH * aspect), 420, 16000);
        const targetHeight = targetWidth / aspect;
        viewport = {
            x: sx - padX - (targetWidth - totalW) / 2,
            y: sy - padY - (targetHeight - totalH) / 2,
            width: targetWidth,
            height: targetHeight,
        };
        applyViewportTransform();
    }
    const setSheetFormat = (fmt) => {
        snapshot();
        currentCircuit().sheetFormat = fmt;
        showSheetFrame = false;
        sheetFrameBtn.classList.toggle("active", false);
        sheetFormatSelect.value = fmt;
        persistProject();
        renderCanvas();
        fitSheetInViewport(fmt);
        const spec = SHEET_FORMATS?.[fmt] ?? SHEET_FALLBACK_MM[fmt];
        flashStatus(tr(`Формат аркуша: ${fmt} (${spec.widthMm}×${spec.heightMm} мм)`, `Sheet format: ${fmt} (${spec.widthMm}×${spec.heightMm} mm)`));
    };
    const setCircuitSymbolScale = (nextScale) => {
        const allowed = nextScale === 0.5 || nextScale === 0.75 || nextScale === 1 || nextScale === 1.25 ? nextScale : 1;
        const circuit = currentCircuit();
        if (getCircuitSymbolScale(project, currentCircuitId) === allowed) {
            scaleSelect.value = String(allowed);
            return;
        }
        snapshot();
        const autoWires = [];
        for (const wire of circuit.wires) {
            if (wire.mode === "air")
                continue;
            const fromComp = circuit.components.find((c) => c.id === wire.from.componentId);
            const toComp = circuit.components.find((c) => c.id === wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            if (!wire.bendPoints?.length || checkWireIsAutoDefault(wire, fromComp, toComp)) {
                autoWires.push(wire);
            }
        }
        circuit.symbolScale = allowed;
        for (const wire of autoWires) {
            const fromComp = circuit.components.find((c) => c.id === wire.from.componentId);
            const toComp = circuit.components.find((c) => c.id === wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            wire.bendPoints = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
        }
        scaleSelect.value = String(allowed);
        persistProject();
        renderAll();
        flashStatus(tr(`Масштаб елементів: ${Math.round(allowed * 100)}%`, `Symbol scale: ${Math.round(allowed * 100)}%`));
    };
    const triggerPrintSchematic = () => {
        const fmt = currentCircuit().sheetFormat ?? "A3";
        printSchematicSheet(svg, fmt, project.name, getEditorLang());
    };
    const focusComponentOnSheet = (componentId, openProps = false) => {
        const comp = findComponentFast(componentId);
        if (!comp)
            return;
        selectComponent(comp.id, false);
        const bounds = getComponentBounds(comp, project);
        const cx = bounds.x + bounds.width / 2;
        const cy = bounds.y + bounds.height / 2;
        if (cx < viewport.x + viewport.width * 0.12 ||
            cx > viewport.x + viewport.width * 0.88 ||
            cy < viewport.y + viewport.height * 0.12 ||
            cy > viewport.y + viewport.height * 0.88) {
            viewport.x = cx - viewport.width / 2;
            viewport.y = cy - viewport.height / 2;
            applyViewportTransform();
        }
        syncSelectionDom();
        renderProperties();
        renderQuickSliderBar();
        updateStatus();
        if (openProps) {
            if (!openBenchInstrumentForComponent(comp)) {
                openComponentPropertiesDialog(comp);
            }
        }
    };
    const setHighlightedNet = (netId) => {
        highlightedNetId = highlightedNetId === netId ? null : netId;
        renderCanvas();
        spreadsheetDock.refresh();
        updateStatus();
    };
    // 2-Column Workspace Body: [Center Sheet | Right Instruments Rail]
    body.append(canvasArea, instrumentRail);
    // Collapsible Bottom Spreadsheet View (hidden 0px until opened by user)
    const spreadsheetDock = createSpreadsheetDock({
        getProject: () => project,
        getCurrentCircuitId: () => currentCircuitId,
        getEvaluation: () => evaluation,
        getHighlightedNetId: () => highlightedNetId,
        onSelectComponent: focusComponentOnSheet,
        onHighlightNet: setHighlightedNet,
        onRenameNet: (net) => openRenameNetDialog(net),
        onEditComponentLabel: (componentId, newLabel) => {
            const comp = findComponentFast(componentId);
            const trimmed = newLabel.trim();
            if (!comp || !trimmed || trimmed === comp.label)
                return;
            snapshot();
            comp.label = trimmed;
            persistProject();
            refreshComponentsInPlace([comp], false);
        },
        onEditComponentPrimaryValue: (componentId, rawValue) => {
            const comp = findComponentFast(componentId);
            if (!comp)
                return false;
            const def = getAnalogDefinition(comp.kind);
            if (def?.primaryParameter) {
                const ctrl = def.controls?.find((item) => item.key === def.primaryParameter);
                const parsed = parseEngineeringValue(rawValue, {
                    min: ctrl?.min,
                    max: ctrl?.max,
                    unit: ctrl?.unit,
                    allowZero: (ctrl?.min ?? 1) <= 0,
                    allowNegative: (ctrl?.min ?? 1) < 0,
                });
                if (parsed.value !== null && !parsed.error) {
                    snapshot();
                    comp.props[def.primaryParameter] = parsed.value;
                    resetAnalogHistory(comp);
                    persistProject();
                    refreshComponentsInPlace([comp], false);
                    return true;
                }
            }
            if (def?.models?.length) {
                const hit = mergedModelsForKind(comp.kind).find((m) => m.id.toLowerCase() === rawValue.trim().toLowerCase() || m.title.toLowerCase() === rawValue.trim().toLowerCase());
                if (hit) {
                    snapshot();
                    Object.assign(comp.props, hit.parameters, { model: hit.id });
                    resetAnalogHistory(comp);
                    persistProject();
                    refreshComponentsInPlace([comp], false);
                    return true;
                }
            }
            return false;
        },
        onExpandedChange: (expanded) => {
            spreadsheetDock.element.classList.toggle("hidden", !expanded);
            statusSpreadsheetBtn.classList.toggle("active", expanded);
            statusSpreadsheetBtn.textContent = expanded ? tr("Лог ▼", "Log ▼") : tr("Лог ▲", "Log ▲");
        },
    });
    spreadsheetDock.element.classList.add("hidden");
    // 5-Cell Sunken Engineering Status Bar
    const statusBar = div("logicStatusBar");
    const statusCellMain = div("msStatusCell grow");
    const statusLed = document.createElement("span");
    statusLed.className = "msStatusLed running";
    const statusLeft = div("logicStatusLeft");
    statusCellMain.append(statusLed, statusLeft);
    const statusCellSim = div("msStatusCell mono");
    statusCellSim.textContent = "TRAN: 0.000 s · Euler";
    const statusCellCursor = div("msStatusCell mono");
    statusCellCursor.textContent = `X: 0 ${tr("мм", "mm")}, Y: 0 ${tr("мм", "mm")}`;
    const statusCellErc = div("msStatusCell clickable");
    const diagButton = textButton("✓ ERC 0", "logicDiagButton");
    diagButton.title = tr("Перевірка правил ERC / панель діагностики", "ERC rules check / diagnostics panel");
    const statusSpreadsheetBtn = textButton(tr("Лог ▲", "Log ▲"), "logicDiagButton");
    statusSpreadsheetBtn.title = tr("Відкрити або згорнути журнал ERC / вузлів / елементів", "Toggle ERC / nets / parts log dock");
    statusCellErc.append(diagButton, statusSpreadsheetBtn);
    const statusCellCounts = div("msStatusCell mono");
    const statusRight = div("logicStatusRight");
    statusCellCounts.appendChild(statusRight);
    const diagPanel = div("logicDiagPanel hidden");
    diagPanel.addEventListener("pointerdown", (event) => event.stopPropagation());
    diagPanel.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    statusBar.append(statusCellMain, statusCellSim, statusCellCursor, statusCellErc, statusCellCounts, diagPanel);
    shell.append(menuBar, mainToolbar, breadcrumb, body, spreadsheetDock.element, statusBar);
    const importInput = document.createElement("input");
    importInput.type = "file";
    importInput.accept = ".json,.logic.json";
    importInput.className = "hiddenFileInput";
    shell.appendChild(importInput);
    const dropdown = div("logicDropdown hidden");
    shell.appendChild(dropdown);
    const dialogLayer = div("logicDialogLayer hidden");
    dialogLayer.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
    shell.appendChild(dialogLayer);
    const colorPopover = div("logicWireColorPopover hidden");
    colorPopover.addEventListener("click", (event) => event.stopPropagation());
    colorPopover.addEventListener("pointerdown", (event) => event.stopPropagation());
    shell.appendChild(colorPopover);
    function syncLanguageUi() {
        const lang = getEditorLang();
        langToggleButton.textContent = lang === "en" ? "🌐 EN" : "🌐 UA";
        langToggleButton.title = "Перемкнути мову інтерфейсу та елементів (Українська / English)";
        projectNameInput.title = tr("Назва проєкту схеми", "Schematic project name", lang);
        dirtyBadge.title = tr("Є незбережені у JSON зміни", "Unsaved JSON changes", lang);
        themeToggleButton.textContent = themeLabel(theme);
        themeToggleButton.title = tr("Перемкнути тему (Світла / Кремова / Темна)", "Switch editor theme (Light / Warm / Dark)", lang);
        closeButton.title = tr("Закрити редактор", "Close editor", lang);
        fileButton.textContent = tr("Файл", "File", lang);
        editButton.textContent = tr("Правка", "Edit", lang);
        viewButton.textContent = tr("Вигляд", "View", lang);
        placeButton.textContent = tr("Розміщення", "Place", lang);
        simMenuButton.textContent = tr("Симуляція", "Simulate", lang);
        analysisButton.textContent = tr("Аналіз", "Analysis", lang);
        toolsMenuButton.textContent = tr("Інструменти", "Tools", lang);
        examplesButton.textContent = tr("Приклади", "Examples", lang);
        windowMenuButton.textContent = tr("Вікно", "Window", lang);
        helpButton.textContent = tr("Довідка", "Help", lang);
        quickPlacePartBtn.textContent = tr("⊞ Компонент…", "⊞ Component…", lang);
        quickPlacePartBtn.title = tr("Вибрати компонент із бази даних (Ctrl+W)", "Select component from database (Ctrl+W)", lang);
        for (const entry of categoryToolbarButtons) {
            const grpLabel = translateGroupLabel(entry.category, lang);
            const tip = tr(`Відкрити групу компонентів «${grpLabel}»`, `Open component group "${grpLabel}"`, lang);
            entry.button.title = tip;
            entry.button.setAttribute("aria-label", grpLabel);
        }
        placeGndQuickBtn.title = tr("Розмістити землю (GND)", "Place Ground (GND)", lang);
        undoToolButton.title = tr("Скасувати останню дію (Ctrl+Z)", "Undo last action (Ctrl+Z)", lang);
        redoToolButton.title = tr("Повторити скасовану дію (Ctrl+Shift+Z)", "Redo undone action (Ctrl+Shift+Z)", lang);
        fitButton.title = tr("Умістити всю схему у вікні", "Fit circuit in viewport", lang);
        gridStepCaption.textContent = tr("Сітка:", "Grid:", lang);
        gridStepWrap.title = tr("Стандартний крок інженерної сітки (2.54 мм = 0.1″)", "Standard engineering grid step (2.54 mm = 0.1″)", lang);
        rebuildGridStepOptions();
        sheetFormatCaption.textContent = tr("Аркуш:", "Sheet:", lang);
        sheetFormatWrap.title = tr("Формат креслярського аркуша (ISO A4–A0)", "Schematic sheet format (ISO A4–A0)", lang);
        rebuildSheetFormatOptions();
        mainToolbar.setAttribute("aria-label", tr("Головна панель редактора", "Main schematic toolbar", lang));
        scaleCaption.textContent = tr("Розмір символів:", "Symbol size:", lang);
        scaleSelect.setAttribute("aria-label", tr("Розмір символів", "Symbol size", lang));
        scaleWrap.title = tr("Розмір умовних позначень елементів на схемі", "Component symbol size on schematic", lang);
        printBtn.textContent = tr("🖨 Друк", "🖨 Print", lang);
        printBtn.title = tr("Друк схеми або збереження у PDF за вибраним форматом аркуша (Ctrl+P)", "Print schematic or save as PDF for selected sheet format (Ctrl+P)", lang);
        moreToolsBtn.title = tr("Додаткові дії панелі", "More toolbar actions", lang);
        moreToolsBtn.setAttribute("aria-label", tr("Додаткові дії панелі", "More toolbar actions", lang));
        runButton.title = tr("Запустити або призупинити симуляцію (F5)", "Run or pause simulation (F5)", lang);
        stopSimButton.title = tr("Зупинити симуляцію та скинути t = 0", "Stop simulation and reset t = 0", lang);
        stepButton.title = tr("Один крок симуляції (5 мс)", "Single simulation step (5 ms)", lang);
        simSpeedSelect.title = tr("Швидкість симуляції та метод інтегрування", "Simulation speed and integration method", lang);
        rockerSwitch.title = tr("Головний тумблер живлення симуляції (0 / I)", "Main simulation power switch (0 / I)", lang);
        nodeVoltBtn.title = tr("Показати напруги вузлів на схемі (DC OP)", "Show node voltages on schematic (DC OP)", lang);
        sheetFrameBtn.title = tr("Показати або приховати креслярську рамку та кутовий штамп", "Show or hide drafting sheet frame and title block", lang);
        inspectorToolButton.title = tr("Показати або приховати панель властивостей", "Show or hide properties inspector", lang);
        truthButton.title = tr("Побудувати таблицю істинності", "Build truth table", lang);
        verifyButton.title = tr("Перевірити схему за заданими тестовими векторами", "Verify circuit against test vectors", lang);
        chipButton.title = tr("Створити вкладену мікросхему", "Create nested subcircuit IC", lang);
        fullscreenButton.title = tr("Увімкнути або вимкнути повноекранний режим", "Toggle fullscreen mode", lang);
        for (const inst of instrumentRailButtons) {
            const instTitle = translateComponentTitle(inst.kind, inst.fallbackUk, lang);
            inst.button.title = instTitle;
            inst.button.setAttribute("aria-label", instTitle);
        }
        hudZoomOut.title = tr("Зменшити зум полотна", "Zoom out canvas", lang);
        hudZoomIn.title = tr("Збільшити зум полотна", "Zoom in canvas", lang);
        hudFit.title = tr("Умістити схему", "Fit schematic", lang);
        statusCellCounts.title = tr("Кількість елементів, дротів і зум полотна", "Component count, wire count, and canvas zoom", lang);
        inspectorClose.title = tr("Сховати інспектор", "Hide inspector", lang);
        libraryTab.textContent = tr("У схемі", "In circuit", lang);
        propertiesTab.textContent = tr("Властивості", "Properties", lang);
        const mmUnit = tr("мм", "mm", lang);
        const curX = wireCursor ? formatWorldMm(wireCursor.x) : "0";
        const curY = wireCursor ? formatWorldMm(wireCursor.y) : "0";
        hudCoords.textContent = `X: ${curX} ${mmUnit}  Y: ${curY} ${mmUnit}`;
        statusCellCursor.textContent = `X: ${curX} ${mmUnit}, Y: ${curY} ${mmUnit}${highlightedNetId ? " · Net" : ""}`;
        diagButton.title = tr("Перевірка правил ERC / панель діагностики", "ERC rules check / diagnostics panel", lang);
        statusSpreadsheetBtn.textContent = spreadsheetDock.isExpanded() ? tr("Лог ▼", "Log ▼", lang) : tr("Лог ▲", "Log ▲", lang);
        statusSpreadsheetBtn.title = tr("Відкрити або згорнути журнал ERC / вузлів / елементів", "Toggle ERC / nets / parts log dock", lang);
        activeBrowserRefreshLang?.();
        renderAll();
    }
    buildLibraryPanel();
    setTool("select");
    syncLanguageUi();
    const commitProjectName = () => {
        const nextName = projectNameInput.value.trim() || tr("Нова логічна схема", "New Schematic");
        projectNameInput.value = nextName;
        if (nextName === project.name)
            return;
        snapshot();
        project.name = nextName;
        persistProject();
        syncHeaderState();
    };
    projectNameInput.addEventListener("change", commitProjectName);
    projectNameInput.addEventListener("blur", commitProjectName);
    projectNameInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            projectNameInput.blur();
        }
    });
    langToggleButton.addEventListener("click", () => {
        const nextLang = toggleEditorLang();
        syncLanguageUi();
        flashStatus(nextLang === "en" ? "Language: English (EN)" : "Мова інтерфейсу: Українська (UA)");
    });
    themeToggleButton.addEventListener("click", toggleTheme);
    inspectorClose.addEventListener("click", () => {
        inspectorOpen = false;
        inspectorPinnedByToolbar = false;
        inspectorUserDismissed = true;
        syncInspectorVisibility();
    });
    inspectorToolButton.addEventListener("click", toggleInspector);
    diagButton.addEventListener("click", (event) => {
        event.stopPropagation();
        diagOpen = !diagOpen;
        diagPanel.classList.toggle("hidden", !diagOpen);
        if (diagOpen)
            renderDiagnosticsPanel();
    });
    statusSpreadsheetBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        const next = !spreadsheetDock.isExpanded();
        spreadsheetDock.setExpanded(next);
    });
    const runErcAndShowDock = () => {
        const issues = spreadsheetDock.runErcNow();
        spreadsheetDock.openTab("erc");
        spreadsheetDock.setExpanded(true);
        const errCount = issues.filter((i) => i.severity === "error").length;
        const warnCount = issues.filter((i) => i.severity === "warning").length;
        flashStatus(errCount === 0 && warnCount === 0
            ? tr("ERC: порушень не виявлено", "ERC: 0 violations found")
            : tr(`ERC: ${errCount} помилок, ${warnCount} попереджень`, `ERC: ${errCount} errors, ${warnCount} warnings`));
        renderDiagnosticsPanel();
    };
    closeButton.addEventListener("click", closeEditor);
    modal.addEventListener("pointerdown", (event) => {
        if (event.target === modal)
            closeDropdown();
    });
    fileButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [tr("Нова схема", "New Schematic"), newProject],
        [tr("Приклади схем…", "Example Circuits..."), openExamplesDialog],
        ["---", () => undefined],
        [tr("Відкрити JSON…   Ctrl+O", "Open JSON...   Ctrl+O"), () => importInput.click()],
        [tr("Зберегти JSON   Ctrl+S", "Save JSON   Ctrl+S"), exportProject],
        [tr("Зберегти у браузері", "Save in Browser"), () => persistProject(true)],
        ["---", () => undefined],
        [tr("Друк схеми / PDF…   Ctrl+P", "Print Schematic / PDF...   Ctrl+P"), triggerPrintSchematic],
        [tr("Експорт схеми у SVG", "Export Schematic as SVG"), () => {
                exportSchematicAsSvg(svg, safeFileName(project.name));
                flashStatus(tr("Схему експортовано у векторний SVG", "Schematic exported as vector SVG"));
            }],
        [tr("Експорт схеми у PNG (2×)", "Export Schematic as PNG (2×)"), () => {
                void exportSchematicAsPng(svg, safeFileName(project.name), theme === "dark" ? "#0f151d" : "#ffffff")
                    .then(() => flashStatus(tr("Схему експортовано у PNG", "Schematic exported as PNG")))
                    .catch((err) => flashStatus(err instanceof Error ? err.message : tr("Помилка експорту PNG", "PNG export failed")));
            }],
        [tr("Штамп і властивості аркуша…", "Title Block & Sheet Properties..."), openSheetTitleDialog],
    ]));
    editButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [tr("Скасувати   Ctrl+Z", "Undo   Ctrl+Z"), undo],
        [tr("Повторити   Ctrl+Shift+Z", "Redo   Ctrl+Shift+Z"), redo],
        ["---", () => undefined],
        [tr("Копіювати   Ctrl+C", "Copy   Ctrl+C"), copySelection],
        [tr("Вирізати   Ctrl+X", "Cut   Ctrl+X"), cutSelection],
        [tr("Вставити   Ctrl+V", "Paste   Ctrl+V"), pasteSelection],
        [tr("Дублювати   Ctrl+D", "Duplicate   Ctrl+D"), duplicateSelection],
        [tr("Виділити все   Ctrl+A", "Select All   Ctrl+A"), selectAll],
        [tr("Видалити вибране   Delete", "Delete Selected   Delete"), deleteSelection],
        ["---", () => undefined],
        [tr("Повернути на 90°   Ctrl+R", "Rotate 90° CW   Ctrl+R"), rotateSelectionClockwise],
        [tr("Повернути на −90°   Ctrl+Shift+R", "Rotate 90° CCW   Ctrl+Shift+R"), rotateSelectionCounterClockwise],
    ]));
    viewButton.addEventListener("click", (event) => {
        const curLang = getEditorLang();
        const curFmt = currentCircuit().sheetFormat ?? "A3";
        const curScale = getCircuitSymbolScale(project, currentCircuitId);
        openMenu(event.currentTarget, [
            [`${theme === "light" ? "✓ " : ""}${tr("Тема", "Theme")}: ${formatThemeLabel("light")}`, () => setTheme("light")],
            [`${theme === "paper" ? "✓ " : ""}${tr("Тема", "Theme")}: ${formatThemeLabel("paper")}`, () => setTheme("paper")],
            [`${theme === "dark" ? "✓ " : ""}${tr("Тема", "Theme")}: ${formatThemeLabel("dark")}`, () => setTheme("dark")],
            ["---", () => undefined],
            [`${curLang === "uk" ? "✓ " : ""}Мова: Українська (UA)`, () => { setEditorLang("uk"); syncLanguageUi(); }],
            [`${curLang === "en" ? "✓ " : ""}Language: English (EN)`, () => { setEditorLang("en"); syncLanguageUi(); }],
            ["---", () => undefined],
            [`${spreadsheetDock.isExpanded() ? "✓ " : ""}${tr("Журнал ERC / Вузли / Елементи", "ERC / Nets / Parts Log")}`, () => {
                    spreadsheetDock.setExpanded(!spreadsheetDock.isExpanded());
                }],
            [`${inspectorOpen ? "✓ " : ""}${tr("Панель властивостей (Інспектор)", "Properties Inspector")}`, toggleInspector],
            ["---", () => undefined],
            [`${showGrid ? "✓ " : ""}${tr("Сітка робочого поля", "Workspace Grid")}`, () => applyLayerToggle("showGrid", !showGrid)],
            ...[5, 10, 20, 40, 1].map((st) => [
                `${gridStep === st ? "✓ " : ""}${tr("Крок сітки", "Grid step")}: ${formatGridStepOption(st)}`,
                () => setGridStep(st),
            ]),
            ["---", () => undefined],
            [`${showSheetFrame ? "✓ " : ""}${tr("Креслярська рамка і кутовий штамп", "Drafting Sheet Frame & Title Block")}`, () => applyLayerToggle("showSheetFrame", !showSheetFrame)],
            ...SHEET_FORMAT_ORDER.map((fmt) => [
                `${curFmt === fmt ? "✓ " : ""}${tr("Формат аркуша", "Sheet format")}: ${fmt}`,
                () => setSheetFormat(fmt),
            ]),
            ...[0.5, 0.75, 1, 1.25].map((sc) => [
                `${curScale === sc ? "✓ " : ""}${tr("Розмір символів", "Symbol size")}: ${Math.round(sc * 100)}%`,
                () => setCircuitSymbolScale(sc),
            ]),
            ["---", () => undefined],
            [`${showDcNodeVoltages ? "✓ " : ""}${tr("Напруги вузлів на схемі (DC OP)", "Node Voltages on Sheet (DC OP)")}`, () => applyLayerToggle("showNodeVoltages", !showDcNodeVoltages)],
            [`${!compactDetails ? "✓ " : ""}${tr("Показувати номери виводів пасивних елементів", "Show Passive Pin Numbers")}`, () => {
                    compactDetails = !compactDetails;
                    svg.classList.toggle("compactDetails", compactDetails);
                }],
            [`${showAirwires ? "✓ " : ""}${tr("Показувати connection lines", "Show Connection Lines")}`, () => applyLayerToggle("showAirwires", !showAirwires)],
            ["---", () => undefined],
            [tr("Умістити схему", "Fit Circuit"), fitCircuit],
            [tr("Умістити аркуш", "Fit Sheet"), () => fitSheetInViewport()],
            [tr("Зум полотна 100%", "Canvas Zoom 100%"), () => {
                    const aspect = Math.max(1, svg.clientHeight) / Math.max(1, svg.clientWidth);
                    viewport = { x: 0, y: 0, width: 1400, height: 1400 * aspect };
                    applyViewportTransform();
                }],
            [tr("Скинути підсвічування вузла", "Clear Net Highlight"), () => setHighlightedNet(null)],
            [document.fullscreenElement ? tr("Вийти з повноекранного режиму", "Exit Fullscreen") : tr("На весь екран", "Fullscreen"), toggleFullscreen],
        ]);
    });
    placeButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [tr("Компонент…   Ctrl+W", "Component...   Ctrl+W"), () => openComponentBrowser()],
        [tr("Земля (GND)", "Ground (GND)"), () => { pendingPlacementProps = null; setTool("A_GND"); flashStatus(tr("Земля (GND): клацніть на робочому полі", "Ground (GND): click on schematic sheet")); }],
        [tr("Мітка вузла (Net Name)…", "Net Name Label..."), promptWireNetNameAction],
        [tr("Текстова примітка на схемі…", "Text Note on Sheet..."), openAddTextNoteDialog],
        [tr("Нова вкладена підсхема (IC)…", "New Subcircuit (IC)..."), createChipDialog],
        ["---", () => undefined],
        ...toolbarCategories.map((item) => [`${translateGroupLabel(item.category)}…`, () => openComponentBrowser(item.category)]),
    ]));
    simMenuButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [running ? tr("✓ Працює — Призупинити   F5", "✓ Running — Pause   F5") : tr("Запустити симуляцію   F5", "Run Simulation   F5"), () => setRunning(!running)],
        [tr("Зупинити і скинути (t = 0)", "Stop & Reset (t = 0)"), stopSimulationAndReset],
        [tr("Один крок (dt = 5 мс)", "Single Step (dt = 5 ms)"), () => stepSingleSimulation()],
        ["---", () => undefined],
        [`${simSpeedMultiplier === 0.1 ? "✓ " : ""}${tr("Швидкість: 0.1× (уповільнено)", "Speed: 0.1× (Slow)")}`, () => {
                simSpeedMultiplier = 0.1;
                syncSimSpeedSelect();
                flashStatus(tr("Швидкість симуляції: 0.1×", "Simulation speed: 0.1×"));
            }],
        [`${simSpeedMultiplier === 1 ? "✓ " : ""}${tr("Швидкість: 1× (реальний час)", "Speed: 1× (Real-time)")}`, () => {
                simSpeedMultiplier = 1;
                syncSimSpeedSelect();
                flashStatus(tr("Швидкість симуляції: 1×", "Simulation speed: 1×"));
            }],
        [`${simSpeedMultiplier === 5 ? "✓ " : ""}${tr("Швидкість: 5× (прискорено)", "Speed: 5× (Fast)")}`, () => {
                simSpeedMultiplier = 5;
                syncSimSpeedSelect();
                flashStatus(tr("Швидкість симуляції: 5×", "Simulation speed: 5×"));
            }],
        ["---", () => undefined],
        [`${integrationMethod === "backward-euler" ? "✓ " : ""}${tr("Метод: Backward Euler (стійкий)", "Method: Backward Euler (Stable)")}`, () => {
                integrationMethod = "backward-euler";
                syncSimSpeedSelect();
                syncSimPodUi();
                if (showSheetFrame)
                    renderCanvas();
                updateStatus();
            }],
        [`${integrationMethod === "trapezoidal" ? "✓ " : ""}${tr("Метод: Trapezoidal (LC-резонанс)", "Method: Trapezoidal (LC Resonance)")}`, () => {
                integrationMethod = "trapezoidal";
                syncSimSpeedSelect();
                syncSimPodUi();
                if (showSheetFrame)
                    renderCanvas();
                updateStatus();
            }],
        ["---", () => undefined],
        [tr("Перевірка електричних правил (ERC)…", "Electrical Rules Check (ERC)..."), runErcAndShowDock],
    ]));
    analysisButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [`${showDcNodeVoltages ? "✓ " : ""}${tr("Робоча точка DC — напруги вузлів на схемі", "DC Operating Point — Node Voltages")}`, () => applyLayerToggle("showNodeVoltages", !showDcNodeVoltages)],
        [tr("АЧХ / ФЧХ (AC Frequency Sweep — Боде)…", "AC Frequency Sweep (Bode Plot)..."), () => openBodePlotterWindow(null)],
        [tr("DC Sweep / ВАХ (Кривограф)…", "DC Sweep / I-V Curve..."), () => openDcSweepWindow()],
        ["---", () => undefined],
        [tr("Netlist (SPICE) та Специфікація (BOM)…", "SPICE Netlist & Bill of Materials (BOM)..."), () => openNetlistBomWindow()],
        [tr("Таблиця вузлів (Nets)…", "Nets Table..."), () => {
                spreadsheetDock.openTab("nets");
                spreadsheetDock.setExpanded(true);
            }],
        [tr("Таблиця елементів (Parts)…", "Parts Table..."), () => {
                spreadsheetDock.openTab("parts");
                spreadsheetDock.setExpanded(true);
            }],
        [tr("Перевірка правил ERC…", "Run ERC Check..."), runErcAndShowDock],
    ]));
    toolsMenuButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [translateComponentTitle("A_MULTIMETER", "Цифровий мультиметр (XMM)"), () => placeOrOpenInstrument("A_MULTIMETER")],
        [translateComponentTitle("A_FUNCTION_GEN", "Функціональний генератор (XFG)"), () => placeOrOpenInstrument("A_FUNCTION_GEN")],
        [translateComponentTitle("A_WATTMETER", "Ватметр (XWM)"), () => placeOrOpenInstrument("A_WATTMETER")],
        [translateComponentTitle("A_OSCILLOSCOPE_2CH", "Осцилограф 2 канали (XSC)"), () => placeOrOpenInstrument("A_OSCILLOSCOPE_2CH")],
        [translateComponentTitle("A_BODE_PLOTTER", "Побудовник Боде (XBP)"), () => placeOrOpenInstrument("A_BODE_PLOTTER")],
        [translateComponentTitle("LOGIC_ANALYZER_8CH", "Логічний аналізатор 8 кан. (XLA)"), () => placeOrOpenInstrument("LOGIC_ANALYZER_8CH")],
        ["---", () => undefined],
        [translateComponentTitle("A_VOLTAGE_PROBE", "Вимірювальний щуп напруги (PRV)"), () => { pendingPlacementProps = null; setTool("A_VOLTAGE_PROBE"); flashStatus(tr("Щуп напруги: клацніть на контакті або дроті", "Voltage probe: click on a pin or wire")); }],
        [translateComponentTitle("A_CURRENT_PROBE", "Вимірювальний щуп струму (PRI)"), () => { pendingPlacementProps = null; setTool("A_CURRENT_PROBE"); flashStatus(tr("Щуп струму: клацніть на робочому полі", "Current probe: click on schematic sheet")); }],
        ["---", () => undefined],
        [tr("Таблиця істинності…", "Truth Table..."), showTruthTable],
        [tr("Перевірка тестовими векторами…", "Test Vector Verifier..."), showVectorVerifier],
        [tr("Перевірка правил ERC…", "Electrical Rules Check (ERC)..."), runErcAndShowDock],
    ]));
    examplesButton.addEventListener("click", () => {
        closeDropdown();
        openExamplesDialog();
    });
    windowMenuButton.addEventListener("click", (event) => openMenu(event.currentTarget, [
        [tr("Розташувати вікна приладів каскадом", "Cascade Instrument Windows"), () => {
                winMgr.cascadeWindows();
                flashStatus(tr("Вікна приладів розташовано каскадом", "Instrument windows cascaded"));
            }],
        [tr("Розташувати вікна приладів плиткою", "Tile Instrument Windows"), () => {
                winMgr.tileWindows();
                flashStatus(tr("Вікна приладів розташовано плиткою поруч", "Instrument windows tiled"));
            }],
        [tr("Закрити всі плаваючі вікна", "Close All Floating Windows"), () => {
                winMgr.closeAll();
                flashStatus(tr("Усі плаваючі вікна закрито", "All floating windows closed"));
            }],
        ["---", () => undefined],
        [`${spreadsheetDock.isExpanded() ? "✓ " : ""}${tr("Нижня панель журналу та таблиць", "Bottom Log & Tables Dock")}`, () => {
                spreadsheetDock.setExpanded(!spreadsheetDock.isExpanded());
            }],
        [tr("Умістити схему у вікні", "Fit Schematic in Window"), fitCircuit],
    ]));
    helpButton.addEventListener("click", () => showInfoDialog(tr("Довідка схемотехнічного редактора ST841", "ST841 Schematic Simulator Help"), tr("• База компонентів: Розміщення → Компонент (Ctrl+W) або кнопки груп на панелі інструментів.\n• Інженерна сітка: стандарт 2.54 мм (0.1″); аркуші форматів A4, A3, A2, A1, A0 із регулюванням масштабу символів (50%–125%) та друком у PDF (Ctrl+P).\n• Прилади на правій панелі: Мультиметр (XMM), Генератор (XFG), Ватметр (XWM), Осцилограф (XSC), Боде (XBP), Логічний аналізатор (XLA), Щупи напруги/струму (PRV/PRI).\n• Симуляція: верхній пульт (▶ Run / ⏸ Pause / ■ Stop / ⏭ Step, екран TRAN та головний тумблер 0/I).\n• Прокладка дротів: клік по виводу починає дріт, клік на полі додає кут, правий клік по дроту задає Мітку вузла (VCC, VOUT) або підсвічує вузол.\n• Гарячі клавіші: Ctrl+W — база елементів, Ctrl+P — друк/PDF, F5 — пуск/пауза, Ctrl+R — поворот 90°, Ctrl+Z / Ctrl+Y — скасувати/повторити, Ctrl+C/X/V — буфер обміну.", "• Component Database: Place → Component (Ctrl+W) or category toolbar buttons.\n• Standard Grid & Sheets: 2.54 mm (0.1″) pitch; ISO A4, A3, A2, A1, A0 sheets with symbol scale (50%–125%) and PDF/Print export (Ctrl+P).\n• Right Instrument Rail: Multimeter (XMM), Function Generator (XFG), Wattmeter (XWM), 2-Ch Oscilloscope (XSC), Bode Plotter (XBP), 8-Ch Logic Analyzer (XLA), Voltage/Current Probes (PRV/PRI).\n• Simulation Pod: ▶ Run / ⏸ Pause / ■ Stop / ⏭ Step, TRAN readout, and 0/I power switch.\n• Wiring: click a pin to start routing, click empty space to add a bend, right-click a wire to set Net Name (VCC, VOUT) or highlight a net.\n• Shortcuts: Ctrl+W — component browser, Ctrl+P — print/PDF, F5 — run/pause, Ctrl+R — rotate 90°, Ctrl+Z / Ctrl+Y — undo/redo, Ctrl+C/X/V — clipboard.")));
    // Toolbar button listeners
    sheetFrameBtn.addEventListener("click", () => applyLayerToggle("showSheetFrame", !showSheetFrame));
    nodeVoltBtn.addEventListener("click", () => applyLayerToggle("showNodeVoltages", !showDcNodeVoltages));
    gridStepSelect.addEventListener("change", () => {
        const raw = Number(gridStepSelect.value);
        const allowed = raw === 1 || raw === 5 || raw === 10 || raw === 20 || raw === 40 ? raw : 10;
        setGridStep(allowed);
    });
    sheetFormatSelect.addEventListener("change", () => {
        const raw = sheetFormatSelect.value;
        const allowed = SHEET_FORMAT_ORDER.includes(raw) ? raw : "A3";
        setSheetFormat(allowed);
    });
    scaleSelect.addEventListener("change", () => {
        const raw = Number(scaleSelect.value);
        setCircuitSymbolScale(raw);
    });
    printBtn.addEventListener("click", triggerPrintSchematic);
    moreToolsBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        if (!dropdown.classList.contains("hidden") && moreToolsBtn.getAttribute("aria-expanded") === "true") {
            closeDropdown();
            return;
        }
        const items = [
            [tr("🖨 Друк схеми / PDF…   Ctrl+P", "🖨 Print Schematic / PDF...   Ctrl+P"), triggerPrintSchematic],
            [
                `${showSheetFrame ? "✓ " : ""}${tr("⊞ Креслярська рамка", "⊞ Drafting Sheet Frame")}`,
                () => applyLayerToggle("showSheetFrame", !showSheetFrame),
            ],
            [
                `${showDcNodeVoltages ? "✓ " : ""}${tr("V Напруги вузлів на схемі (DC OP)", "V Node Voltages on Sheet (DC OP)")}`,
                () => applyLayerToggle("showNodeVoltages", !showDcNodeVoltages),
            ],
            ["---", () => undefined],
            [tr("▦ Таблиця істинності…", "▦ Truth Table..."), showTruthTable],
            [tr("☑ Перевірити за векторами…", "☑ Test Vector Verifier..."), showVectorVerifier],
            [tr("▣ Створити підсхему (IC)…", "▣ Create Subcircuit (IC)..."), createChipDialog],
        ];
        if (window.innerWidth <= 1240) {
            items.push(["---", () => undefined]);
            for (const st of [5, 10, 20, 40, 1]) {
                items.push([
                    `${gridStep === st ? "✓ " : ""}${tr("Сітка", "Grid")}: ${formatGridStepOption(st)}`,
                    () => setGridStep(st),
                ]);
            }
            items.push(["---", () => undefined]);
            for (const cat of toolbarCategories) {
                items.push([`${translateGroupLabel(cat.category)}…`, () => openComponentBrowser(cat.category)]);
            }
        }
        openMenu(moreToolsBtn, items);
        moreToolsBtn.setAttribute("aria-expanded", "true");
        moreToolsBtn.classList.add("active");
    });
    placeGndQuickBtn.addEventListener("click", () => {
        pendingPlacementProps = null;
        setTool("A_GND");
        flashStatus(tr("Земля (GND): клацніть на робочому полі", "Ground (GND): click on schematic sheet"));
    });
    libraryTab.addEventListener("click", () => setSidebarTab("library"));
    propertiesTab.addEventListener("click", () => setSidebarTab("properties"));
    runButton.addEventListener("click", () => setRunning(!running));
    rockerSwitch.addEventListener("click", () => setRunning(!running));
    stopSimButton.addEventListener("click", stopSimulationAndReset);
    stepButton.addEventListener("click", () => stepSingleSimulation());
    simSpeedSelect.addEventListener("change", () => {
        const val = simSpeedSelect.value;
        if (val === "0.1") {
            simSpeedMultiplier = 0.1;
            integrationMethod = "backward-euler";
        }
        else if (val === "5") {
            simSpeedMultiplier = 5;
            integrationMethod = "backward-euler";
        }
        else if (val === "1-trap") {
            simSpeedMultiplier = 1;
            integrationMethod = "trapezoidal";
        }
        else {
            simSpeedMultiplier = 1;
            integrationMethod = "backward-euler";
        }
        flashStatus(`Симуляція: ${simSpeedSelect.options[simSpeedSelect.selectedIndex]?.text ?? val}`);
    });
    truthButton.addEventListener("click", showTruthTable);
    verifyButton.addEventListener("click", showVectorVerifier);
    chipButton.addEventListener("click", createChipDialog);
    fitButton.addEventListener("click", fitCircuit);
    fullscreenButton.addEventListener("click", toggleFullscreen);
    undoToolButton.addEventListener("click", undo);
    redoToolButton.addEventListener("click", redo);
    hudZoomIn.addEventListener("click", () => zoomViewport(0.88));
    hudZoomOut.addEventListener("click", () => zoomViewport(1.14));
    hudFit.addEventListener("click", fitCircuit);
    const onFullscreenChange = () => fullscreenButton.classList.toggle("active", document.fullscreenElement === shell);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    importInput.addEventListener("change", async () => {
        const file = importInput.files?.[0];
        if (!file)
            return;
        try {
            const parsed = parseProjectJsonText(await file.text());
            if (!parsed.project || parsed.errors.length) {
                showInfoDialog("Не вдалося відкрити", parsed.errors.join("\n") || "Некоректний файл проєкту.");
                return;
            }
            const loaded = parsed.project;
            const applyImport = () => {
                snapshot();
                resetAllVolatileStates();
                project = loaded;
                currentCircuitId = project.rootCircuitId;
                activeExample = null;
                renderExampleBanner();
                clearSelection();
                dirty = false;
                syncHeaderState();
                persistProject(true);
                fitCircuit();
                renderAll();
                if (parsed.migrated || parsed.warnings.length) {
                    const notes = [
                        parsed.migrated ? "Схему мігровано до версії 2." : "",
                        ...parsed.warnings,
                    ].filter(Boolean).join(" ");
                    flashStatus(notes);
                }
                else {
                    flashStatus(`Відкрито «${project.name}»`);
                }
            };
            confirmReplaceIfDirty("Відкрити схему", "Поточна схема має незбережені зміни. Замінити її імпортованим файлом?", applyImport);
        }
        catch (error) {
            showInfoDialog("Не вдалося відкрити", error instanceof Error ? error.message : String(error));
        }
        finally {
            importInput.value = "";
        }
    });
    svg.addEventListener("pointerdown", onCanvasPointerDown);
    svg.tabIndex = 0;
    svg.addEventListener("pointermove", onCanvasPointerMove);
    svg.addEventListener("pointerleave", () => {
        if (!pendingWire && !dragState) {
            clearHoveredPin();
            syncTouchIndicatorDots([]);
        }
    });
    svg.addEventListener("pointerup", onCanvasPointerUp);
    svg.addEventListener("pointercancel", onCanvasPointerUp);
    svg.addEventListener("wheel", onCanvasWheel, { passive: false });
    svg.addEventListener("dblclick", onCanvasDoubleClick);
    // Keep the viewBox aspect ratio in sync with the element size so that
    // screenToWorld stays accurate after the window is resized.
    const canvasResizeObserver = new ResizeObserver(() => {
        if (!open)
            return;
        const width = Math.max(1, svg.clientWidth);
        const height = Math.max(1, svg.clientHeight);
        const scaledHeight = viewport.width * (height / width);
        if (Math.abs(scaledHeight - viewport.height) > 0.5) {
            viewport.height = scaledHeight;
            applyViewportTransform();
        }
    });
    canvasResizeObserver.observe(svg);
    svg.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        if (isComponentTool(tool) || pendingCustomCircuitId) {
            pendingCustomCircuitId = null;
            pendingPlacementProps = null;
            setTool("select");
            return;
        }
        const target = event.target;
        const pinNode = target.closest("[data-pin]");
        if (!pinNode) {
            const noteNode = target.closest("[data-note-id]");
            if (noteNode?.dataset.noteId) {
                const noteId = noteNode.dataset.noteId;
                clearSelection();
                selectedNoteId = noteId;
                syncSelectionDom();
                openNoteContextMenu(noteId, event.clientX, event.clientY);
                return;
            }
            const wireNode = target.closest("[data-wire-id]");
            if (wireNode?.dataset.wireId) {
                const wire = currentCircuit().wires.find((w) => w.id === wireNode.dataset.wireId);
                if (wire && wire.mode !== "air") {
                    selectWire(wire.id, false);
                    syncSelectionDom();
                    renderProperties();
                    updateStatus();
                    openWireContextMenu(wire, event.clientX, event.clientY);
                    return;
                }
            }
            const componentNode = target.closest("[data-component-id]");
            const component = componentNode
                ? findComponentFast(String(componentNode.dataset.componentId))
                : undefined;
            if (component) {
                if (!selectedIds.has(component.id)) {
                    selectComponent(component.id, false);
                    syncSelectionDom();
                    renderProperties();
                    updateStatus();
                }
                openComponentContextMenu(component, event.clientX, event.clientY);
                return;
            }
            if (pendingWire) {
                cancelPendingConnection();
                updateStatus();
            }
            return;
        }
        openPinContextMenu({
            componentId: String(pinNode.dataset.componentId),
            pinId: String(pinNode.dataset.pin),
        }, event.clientX, event.clientY);
    });
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    const onBeforeUnload = () => flushPendingSave();
    window.addEventListener("beforeunload", onBeforeUnload);
    const onDocumentClick = (event) => {
        if (wireColorPopover && !wireColorPopover.contains(event.target))
            closeWireColorPopover();
        if (diagOpen && !statusBar.contains(event.target)) {
            diagOpen = false;
            diagPanel.classList.add("hidden");
        }
        if (!dropdown.contains(event.target) &&
            event.target !== fileButton &&
            event.target !== editButton &&
            event.target !== placeButton &&
            event.target !== simMenuButton &&
            event.target !== analysisButton &&
            event.target !== toolsMenuButton &&
            event.target !== examplesButton &&
            event.target !== windowMenuButton &&
            event.target !== viewButton &&
            !moreToolsBtn.contains(event.target)) {
            closeDropdown();
        }
    };
    document.addEventListener("click", onDocumentClick);
    const unsubscribeBoardReset = options.board.onReset(() => {
        if (destroyed)
            return;
        resetAllVolatileStates();
        lastEvalTimestamp = performance.now();
        lastClockTime = lastEvalTimestamp;
        if (running) {
            syncNow();
        }
        else if (open) {
            evaluation = evaluateCurrent();
            updateCanvasDynamicDom();
            updateStatus();
        }
    });
    function syncSimSpeedSelect() {
        if (integrationMethod === "trapezoidal" && simSpeedMultiplier === 1) {
            simSpeedSelect.value = "1-trap";
        }
        else if (simSpeedMultiplier === 0.1) {
            simSpeedSelect.value = "0.1";
        }
        else if (simSpeedMultiplier === 5) {
            simSpeedSelect.value = "5";
        }
        else {
            simSpeedSelect.value = "1";
        }
    }
    function syncSimPodUi() {
        runButton.classList.toggle("active", running);
        runButton.classList.toggle("running", running);
        runButton.classList.toggle("paused", !running && !simStoppedAtZero);
        runButton.querySelector(".logicToolIcon").textContent = running ? "⏸" : "▶";
        stopSimButton.classList.toggle("active", !running && simStoppedAtZero);
        rockerSwitch.classList.toggle("on", running);
        rockerSwitch.setAttribute("aria-checked", running ? "true" : "false");
        simLcd.classList.toggle("paused", !running && !simStoppedAtZero);
        simLcd.classList.toggle("stopped", !running && simStoppedAtZero);
        simPulseLed.classList.toggle("paused", !running && !simStoppedAtZero);
        simPulseLed.classList.toggle("stopped", !running && simStoppedAtZero);
        simLcdMode.textContent = integrationMethod === "trapezoidal" ? "TRAP" : "TRAN";
        simLcdTime.textContent = `${simulationTimeSeconds.toFixed(3)} s`;
    }
    function stopSimulationAndReset() {
        running = false;
        simStoppedAtZero = true;
        adapter.releaseAll();
        resetAllVolatileStates();
        evaluation = evaluateCurrent();
        syncSimPodUi();
        shell.querySelectorAll(".logicScopeFullRun").forEach((btnEl) => {
            btnEl.textContent = "Run";
        });
        if (open) {
            updateCanvasDynamicDom();
            updateActiveScopeDialog();
            updateInspectorLiveReadouts();
            spreadsheetDock.updateLive();
            winMgr.updateAll();
        }
        updateStatus();
        flashStatus("Симуляцію зупинено · t = 0.000 s");
    }
    function stepSingleSimulation() {
        simStoppedAtZero = false;
        const dt = 0.005 * simSpeedMultiplier;
        lastAnalogStepSeconds = dt;
        simulationTimeSeconds += dt;
        lastClockTime += dt * 1000;
        advanceClocks(lastClockTime);
        if (currentCircuitId !== project.rootCircuitId) {
            evaluateCircuitMixed(project.rootCircuitId, true, true);
        }
        evaluation = evaluateCircuitMixed(currentCircuitId, currentCircuitId === project.rootCircuitId, true);
        syncSimPodUi();
        updateCanvasDynamicDom();
        updateActiveScopeDialog();
        updateInspectorLiveReadouts();
        spreadsheetDock.updateLive();
        winMgr.updateAll();
        updateStatus();
    }
    function setRunning(next) {
        running = next;
        if (running)
            simStoppedAtZero = false;
        if (!running) {
            adapter.releaseAll();
        }
        else {
            lastEvalTimestamp = performance.now();
            lastClockTime = lastEvalTimestamp;
        }
        syncSimPodUi();
        shell.querySelectorAll(".logicScopeFullRun").forEach((btnEl) => {
            btnEl.textContent = running ? "Stop" : "Run";
        });
        if (running) {
            evaluation = evaluateCurrent();
            if (open) {
                updateCanvasDynamicDom();
                updateInspectorLiveReadouts();
                updateActiveScopeDialog();
                spreadsheetDock.updateLive();
                winMgr.updateAll();
            }
        }
        else if (open) {
            spreadsheetDock.updateLive();
            winMgr.updateAll();
        }
        updateStatus();
    }
    function setTheme(nextTheme) {
        theme = nextTheme;
        modal.dataset.editorTheme = theme;
        themeToggleButton.textContent = themeLabel(theme);
        try {
            localStorage.setItem(THEME_STORAGE_KEY, theme);
        }
        catch {
            // Ignore storage errors in restricted environments.
        }
        if (open)
            renderCanvas();
    }
    function toggleTheme() {
        const order = ["light", "paper", "dark"];
        const next = order[(order.indexOf(theme) + 1) % order.length];
        setTheme(next);
        flashStatus(`${tr("Тема інтерфейсу", "Interface theme")}: ${themeLabel(theme)}`);
    }
    function toggleInspector() {
        inspectorOpen = !inspectorOpen;
        inspectorPinnedByToolbar = inspectorOpen;
        inspectorUserDismissed = !inspectorOpen;
        syncInspectorVisibility();
        if (inspectorOpen)
            renderInspector();
    }
    function syncInspectorVisibility() {
        inspectorDrawer.classList.toggle("hidden", !inspectorOpen);
        inspectorToolButton.classList.toggle("active", inspectorOpen);
    }
    function syncHeaderState() {
        if (document.activeElement !== projectNameInput) {
            projectNameInput.value = project.name;
        }
        dirtyBadge.textContent = dirty ? "*" : "";
        dirtyBadge.classList.toggle("hidden", !dirty);
    }
    function markDirty() {
        dirty = true;
        syncHeaderState();
    }
    function updateToolbarState() {
        undoToolButton.disabled = history.length === 0;
        redoToolButton.disabled = future.length === 0;
    }
    function resetAllVolatileStates() {
        clockLastToggleMs.clear();
        scopeSamples.clear();
        logicAnalyzerSamples.clear();
        simulationTimeSeconds = 0;
        for (const circuit of Object.values(project.circuits)) {
            for (const component of circuit.components) {
                if (isAnalogKind(component.kind)) {
                    resetAnalogHistory(component);
                    delete component.state.displayValue;
                    delete component.state.displayText;
                    delete component.state.overload;
                    delete component.state.rmsAccum;
                    delete component.state.sampleCount;
                    delete component.state.powerW;
                    delete component.state.avgPowerW;
                    delete component.state.voltageV;
                    delete component.state.currentA;
                    delete component.state.powerFactor;
                    delete component.state.vRmsAccum;
                    delete component.state.iRmsAccum;
                    delete component.state.instantVoltage;
                    delete component.state.lastIn;
                    delete component.state.lastOut;
                    delete component.state.gainDb;
                    delete component.state.code;
                    delete component.state.outputVoltage;
                    delete component.state.outputCurrent;
                    delete component.state.lastA;
                    delete component.state.lastB;
                    delete component.state.lastExt;
                    delete component.state.frequencyHz;
                    delete component.state.lastCrossingTime;
                    delete component.state.previousInput;
                    delete component.state.armed;
                    delete component.state.measuredVoltage;
                    delete component.state.adcCode;
                    delete component.state.outOfRange;
                    delete component.state.vrefVoltage;
                    delete component.state.effectiveCapacitance;
                    delete component.state.photoCurrent;
                    delete component.state.emitting;
                    delete component.state.overTemperature;
                }
                else if (component.kind === "CLOCK") {
                    delete component.state.lastToggleMs;
                    component.state.value = 0;
                }
                else if (component.kind === "DFF" || component.kind === "JK_FF" || component.kind === "T_FF") {
                    component.state.q = 0;
                    component.state.prevClock = 0;
                }
                else if (component.kind === "SR_LATCH") {
                    component.state.q = 0;
                    component.state.invalid = false;
                }
                else if (component.kind === "SHIFT_REG8") {
                    component.state.value = 0;
                    component.state.prevClock = 0;
                }
                else if (component.kind === "COUNTER4") {
                    component.state.count = 0;
                    component.state.prevClock = 0;
                }
                else if (component.kind === "LOGIC_ANALYZER_8CH") {
                    component.state.lastByte = 0;
                    component.state.lastTrig = 0;
                }
            }
        }
        resetLogicProjectInstanceStates(project);
    }
    function syncNow() {
        if (destroyed)
            return;
        if (!running) {
            adapter.releaseAll();
            return;
        }
        if (currentCircuitId === project.rootCircuitId) {
            evaluation = evaluateCurrent();
        }
        else {
            evaluateCircuitMixed(project.rootCircuitId, true);
            if (open)
                evaluation = evaluateCurrent();
        }
        if (open && !isInteractiveDragActive()) {
            syncSimPodUi();
            updateCanvasDynamicDom();
            updateActiveScopeDialog();
            updateStatus();
            updateInspectorLiveReadouts();
            spreadsheetDock.updateLive();
            winMgr.updateAll();
        }
    }
    function openEditor() {
        if (destroyed)
            return;
        open = true;
        document.documentElement.classList.add("logicEditorScrollLock");
        modal.classList.remove("hidden");
        perfPanel.setEditorOpen(true);
        lastEvalTimestamp = performance.now();
        lastClockTime = lastEvalTimestamp;
        renderAll();
        if (storageWarning && !recoveryWarningShown) {
            recoveryWarningShown = true;
            flashStatus(storageWarning);
        }
        svg.focus();
    }
    function closeEditor() {
        open = false;
        perfPanel.setEditorOpen(false);
        document.documentElement.classList.remove("logicEditorScrollLock");
        modal.classList.add("hidden");
        pendingWire = null;
        pendingWireMode = "wire";
        pendingBends = [];
        pendingBendUndo = [];
        bendDragState = null;
        wireDragState = null;
        marqueeState = null;
        diagOpen = false;
        diagPanel.classList.add("hidden");
        clearHoveredPin();
        closeWireColorPopover();
        if (document.fullscreenElement === shell)
            void document.exitFullscreen();
        flushPendingSave();
    }
    function destroy() {
        if (destroyed)
            return;
        destroyed = true;
        open = false;
        running = false;
        document.documentElement.classList.remove("logicEditorScrollLock");
        flushPendingSave();
        if (statusFlashTimer != null) {
            window.clearTimeout(statusFlashTimer);
            statusFlashTimer = null;
        }
        if (navIdleTimer != null) {
            window.clearTimeout(navIdleTimer);
            navIdleTimer = null;
        }
        if (rafId != null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
        }
        canvasResizeObserver.disconnect();
        unsubscribeBoardReset();
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("keyup", onKeyUp, true);
        window.removeEventListener("beforeunload", onBeforeUnload);
        document.removeEventListener("click", onDocumentClick);
        document.removeEventListener("fullscreenchange", onFullscreenChange);
        perfPanel.destroy();
        winMgr.destroy();
        adapter.releaseAll();
        modal.remove();
    }
    function buildLibraryPanel() {
        perfMeasure("buildLibraryPanel", buildLibraryPanelImpl);
    }
    function buildLibraryPanelImpl() {
        libraryPanel.innerHTML = "";
        const openBrowserButton = document.createElement("button");
        openBrowserButton.type = "button";
        openBrowserButton.className = "logicOpenComponentBrowser";
        openBrowserButton.textContent = tr("Вибрати компонент…", "Select Component...");
        openBrowserButton.addEventListener("click", () => openComponentBrowser());
        libraryPanel.appendChild(openBrowserButton);
        const searchWrap = div("logicLibrarySearch");
        const search = document.createElement("input");
        search.type = "search";
        search.placeholder = tr("Пошук у схемі…", "Search in circuit...");
        search.value = libraryFilter;
        search.addEventListener("input", () => {
            libraryFilter = search.value.trim().toLowerCase();
            buildLibraryPanel();
            const next = libraryPanel.querySelector(".logicLibrarySearch input");
            next?.focus();
            if (next)
                next.setSelectionRange(next.value.length, next.value.length);
        });
        searchWrap.appendChild(search);
        libraryPanel.appendChild(searchWrap);
        const heading = div("logicLibraryHeading");
        heading.textContent = tr("Компоненти у поточній схемі", "Components in current sheet");
        libraryPanel.appendChild(heading);
        const list = div("logicInUseList");
        const components = currentCircuit().components.filter((component) => {
            const definition = COMPONENT_LIBRARY.find((item) => item.kind === component.kind);
            const localTitle = translateComponentTitle(component.kind, definition?.title ?? component.kind);
            const text = `${component.label} ${localTitle} ${definition?.title ?? ""} ${component.kind} ${getBilingualSearchTerms(component.kind)}`.toLowerCase();
            return !libraryFilter || text.includes(libraryFilter);
        });
        if (!components.length) {
            const empty = div("logicInUseEmpty");
            empty.textContent = currentCircuit().components.length
                ? tr("Нічого не знайдено", "No matches found")
                : tr("У схемі ще немає компонентів", "No components placed yet");
            list.appendChild(empty);
        }
        for (const component of components) {
            const definition = COMPONENT_LIBRARY.find((item) => item.kind === component.kind);
            const dispTitle = translateComponentTitle(component.kind, definition?.title ?? component.kind);
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.compId = component.id;
            button.className = `logicInUseItem${selectedIds.has(component.id) ? " active" : ""}`;
            button.innerHTML = `<span class="logicLibrarySymbol">${componentPreviewSvg(component.kind)}</span><span><strong>${escapeHtml(component.label)}</strong><small>${escapeHtml(dispTitle)}</small></span>`;
            button.addEventListener("click", () => {
                selectComponent(component.id, false);
                syncSelectionDom();
                renderProperties();
                updateStatus();
            });
            list.appendChild(button);
        }
        libraryPanel.appendChild(list);
    }
    function setSidebarTab(name) {
        void name;
    }
    function setTool(next) {
        tool = next;
        pendingCustomCircuitId = null;
        pendingPlacementRotation = 0;
        pendingWire = null;
        pendingWireMode = "wire";
        pendingBends = [];
        pendingBendUndo = [];
        wirePreviewPath = null;
        clearHoveredPin();
        syncTouchIndicatorDots([]);
        svg.querySelectorAll(".logicPlacementPreview").forEach((node) => node.remove());
        svg.classList.toggle("wireMode", tool === "wire");
        svg.classList.toggle("placementMode", isComponentTool(tool));
        instrumentRail.querySelectorAll("button[data-instrument-kind]").forEach((node) => {
            node.classList.toggle("active", node.dataset.instrumentKind === String(tool));
        });
        if (open && isComponentTool(tool) && wireCursor) {
            updatePlacementPreviewDom();
        }
        updateStatus();
    }
    function currentCircuit() {
        return project.circuits[currentCircuitId];
    }
    function refreshComponentsInPlace(components, rebuildWires = false) {
        const circuit = currentCircuit();
        evaluation = evaluateCurrent();
        const connectedPinKeys = new Set();
        for (const w of circuit.wires) {
            if (w.mode === "air")
                continue;
            if (!isFreeWireEndpoint(w.from))
                connectedPinKeys.add(`${w.from.componentId}:${w.from.pinId}`);
            if (!isFreeWireEndpoint(w.to))
                connectedPinKeys.add(`${w.to.componentId}:${w.to.pinId}`);
        }
        let highlightedPinKeys;
        if (highlightedNetId) {
            const nets = extractCircuitNets(project, currentCircuitId, evaluation);
            const activeNet = nets.find((n) => n.netId === highlightedNetId);
            if (activeNet)
                highlightedPinKeys = new Set(activeNet.pinKeys);
        }
        const dom = getSvgDomCache();
        for (const comp of components) {
            const oldGroup = dom.compGroupsById.get(comp.id) ?? svg.querySelector(`.logicComponent[data-component-id="${CSS.escape(comp.id)}"]`);
            if (oldGroup && oldGroup.parentNode) {
                const freshGroup = renderComponent(comp, connectedPinKeys, highlightedPinKeys);
                oldGroup.replaceWith(freshGroup);
            }
            const inUseTitle = libraryPanel.querySelector(`.logicInUseItem[data-comp-id="${CSS.escape(comp.id)}"] strong`);
            if (inUseTitle && inUseTitle.textContent !== comp.label) {
                inUseTitle.textContent = comp.label;
            }
        }
        if (rebuildWires) {
            refreshWireLayerDom();
        }
        else {
            wireStructureVersion += 1;
        }
        syncSelectionDom();
        updateCanvasDynamicDom();
        renderProperties();
        renderQuickSliderBar();
        updateInspectorLiveReadouts();
        updateActiveScopeDialog();
        spreadsheetDock.updateLive();
        winMgr.updateAll();
        updateStatus();
    }
    function applyLiveActuationUpdate() {
        evaluation = evaluateCurrent();
        syncSelectionDom();
        updateCanvasDynamicDom();
        renderProperties();
        renderQuickSliderBar();
        updateInspectorLiveReadouts();
        updateActiveScopeDialog();
        spreadsheetDock.updateLive();
        winMgr.updateAll();
        updateStatus();
    }
    function toggleSwitchComponent(component) {
        snapshot();
        if (component.kind === "SWITCH") {
            component.state.value = component.state.value === 1 ? 0 : 1;
        }
        else if (component.kind === "A_SWITCH" || component.kind === "A_DPST_SWITCH") {
            component.state.closed = component.state.closed !== true;
        }
        else if (component.kind === "A_SPDT_SWITCH" || component.kind === "A_DPDT_SWITCH") {
            component.state.position = Number(component.state.position ?? 0) === 0 ? 1 : 0;
        }
        else if (component.kind === "A_ROTARY_SWITCH_1P4T") {
            component.state.position = (Number(component.state.position ?? 0) + 1) % 4;
        }
        selectComponent(component.id, false);
        persistProject();
        applyLiveActuationUpdate();
    }
    function onCanvasPointerDown(event) {
        closeDropdown();
        const target = event.target;
        const bendNode = target.closest("[data-wire-bend-index]");
        const dipBitNode = target.closest("[data-dip-bit]");
        const momentaryNode = target.closest("[data-momentary-press]");
        const toggleNode = target.closest("[data-logic-toggle]");
        const variableTextNode = target.closest("[data-variable-editor]");
        const pinNode = target.closest("[data-pin]");
        const componentNode = target.closest("[data-component-id]");
        const wireFlagNode = target.closest("[data-wire-net-flag]");
        const noteNode = target.closest("[data-note-id]");
        const wireNode = target.closest("[data-wire-id]");
        const world = screenToWorld(event.clientX, event.clientY);
        if (event.button === 2 && pinNode) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        svg.focus({ preventScroll: true });
        if (floatingPaste) {
            if (event.button === 0)
                finalizeFloatingPaste();
            else if (event.button === 2)
                cancelFloatingPaste();
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if ((event.button === 1 || (event.button === 0 && spacePressed)) && !isComponentTool(tool) && !pendingWire) {
            panState = { x: viewport.x, y: viewport.y, startX: event.clientX, startY: event.clientY };
            svg.classList.add("isNavigating");
            svg.setPointerCapture(event.pointerId);
            event.preventDefault();
            return;
        }
        if (event.button === 0 && pendingTextNote !== null) {
            const noteText = pendingTextNote;
            pendingTextNote = null;
            snapshot();
            const circuit = currentCircuit();
            if (!Array.isArray(circuit.notes))
                circuit.notes = [];
            const usedNoteIds = new Set(circuit.notes.map((n) => n.id));
            const newNote = {
                id: createStableId("note", usedNoteIds),
                x: snap(world.x),
                y: snap(world.y),
                text: noteText,
            };
            circuit.notes.push(newNote);
            selectedNoteId = newNote.id;
            persistProject();
            renderAll();
            flashStatus("Текстову примітку розміщено на схемі");
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        // Placement mode takes absolute priority over elements underneath on left click.
        if (event.button === 0 && pendingCustomCircuitId) {
            const definition = project.circuits[pendingCustomCircuitId];
            if (definition) {
                snapshot();
                const usedIds = new Set(currentCircuit().components.map((item) => item.id));
                const component = createComponent("CUSTOM", snapToStandard10(world.x), snapToStandard10(world.y), usedIds);
                component.label = definition.name;
                component.subcircuitId = definition.id;
                if (pendingPlacementRotation !== 0)
                    component.rotation = pendingPlacementRotation;
                currentCircuit().components.push(component);
                selectComponent(component.id, false);
                pendingCustomCircuitId = null;
                pendingPlacementRotation = 0;
                persistProject();
                renderAll();
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            pendingCustomCircuitId = null;
        }
        if (event.button === 0 && isComponentTool(tool)) {
            snapshot();
            const pos = computePlacementPosition(tool, world, pendingPlacementRotation);
            const usedIds = new Set(currentCircuit().components.map((item) => item.id));
            const component = createComponent(tool, pos.x, pos.y, usedIds);
            if (pendingPlacementRotation !== 0)
                component.rotation = pendingPlacementRotation;
            if (pendingPlacementProps)
                Object.assign(component.props, pendingPlacementProps);
            assignUniqueReference(component);
            currentCircuit().components.push(component);
            const reattachedFree = reattachFreeWireEndpoints([component.id]);
            const connectedCoincident = autoConnectCoincidentPins([component.id]);
            if (!reattachedFree && !connectedCoincident) {
                tryConnectPlacedComponentToWire(component);
            }
            selectComponent(component.id, false);
            if (!event.shiftKey)
                setTool("select");
            persistProject();
            renderAll();
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (variableTextNode) {
            const component = findComponentFast(String(variableTextNode.dataset.componentId));
            if (component)
                selectComponent(component.id, false);
            syncSelectionDom();
            renderProperties();
            updateStatus();
            if (component)
                openVariableAnalogDialog(component);
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        // Direct bend handle drag (no Shift required, still works with Shift held).
        if (bendNode?.dataset.wireId != null && bendNode.dataset.wireBendIndex != null) {
            const wire = currentCircuit().wires.find((item) => item.id === bendNode.dataset.wireId);
            const bendIndex = Number(bendNode.dataset.wireBendIndex);
            if (!wire || !Number.isInteger(bendIndex))
                return;
            selectWire(wire.id, false);
            const circuit = currentCircuit();
            const from = resolveWireEndpointPosition(circuit, wire.from);
            const to = resolveWireEndpointPosition(circuit, wire.to);
            if (!from || !to)
                return;
            const route = wireRoute(wire, from, to);
            wire.bendPoints = route.handles.map((point) => ({ x: point.x, y: point.y }));
            if (!wire.bendPoints[bendIndex])
                return;
            preDragProject = cloneProject(project);
            bendDragState = { wireId: wire.id, bendIndex };
            svg.setPointerCapture(event.pointerId);
            event.preventDefault();
            event.stopPropagation();
            syncSelectionDom();
            updateWireDom(wire);
            return;
        }
        const canActuateControl = event.button === 0 &&
            !pendingWire &&
            tool !== "wire" &&
            !hoveredPin &&
            !pinNode &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !event.shiftKey;
        if (canActuateControl && momentaryNode) {
            const componentId = String(momentaryNode.dataset.componentId);
            const component = currentCircuit().components.find((item) => item.id === componentId);
            if (component?.kind === "BUTTON" || component?.kind === "A_PUSH_BUTTON") {
                if (component.kind === "BUTTON")
                    component.state.value = 1;
                else
                    component.state.pressed = true;
                selectComponent(component.id, false);
                applyLiveActuationUpdate();
                const release = () => {
                    if (component.kind === "BUTTON")
                        component.state.value = 0;
                    else
                        component.state.pressed = false;
                    applyLiveActuationUpdate();
                    window.removeEventListener("pointerup", release);
                    window.removeEventListener("pointercancel", release);
                };
                window.addEventListener("pointerup", release);
                window.addEventListener("pointercancel", release);
            }
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (canActuateControl && toggleNode) {
            const componentId = String(toggleNode.dataset.componentId);
            const component = currentCircuit().components.find((item) => item.id === componentId);
            if (component && TOGGLE_ON_CLICK_KINDS.has(component.kind)) {
                toggleSwitchComponent(component);
            }
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (canActuateControl && dipBitNode) {
            const componentId = String(dipBitNode.dataset.componentId);
            const bit = Number(dipBitNode.dataset.dipBit);
            const component = currentCircuit().components.find((item) => item.id === componentId && item.kind === "DIP4");
            if (component && bit >= 0 && bit < 4) {
                snapshot();
                component.state.value = (Number(component.state.value ?? 0) ^ (1 << bit)) & 0x0f;
                selectComponent(component.id, false);
                persistProject();
                applyLiveActuationUpdate();
            }
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (wireFlagNode?.dataset.wireNetFlag && event.button === 0) {
            const flagWireId = wireFlagNode.dataset.wireNetFlag;
            const nets = extractCircuitNets(project, currentCircuitId, evaluation);
            const hitNet = nets.find((n) => n.wireIds.includes(flagWireId));
            if (hitNet)
                setHighlightedNet(hitNet.netId);
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (noteNode?.dataset.noteId && event.button === 0 && !pendingWire) {
            const noteId = noteNode.dataset.noteId;
            const note = (currentCircuit().notes ?? []).find((n) => n.id === noteId);
            if (note) {
                clearSelection();
                selectedNoteId = note.id;
                preDragProject = cloneProject(project);
                noteDragState = { noteId: note.id, start: world, origin: { x: note.x, y: note.y } };
                svg.setPointerCapture(event.pointerId);
                syncSelectionDom();
                event.preventDefault();
                event.stopPropagation();
                return;
            }
        }
        if (pinNode) {
            const endpoint = {
                componentId: String(pinNode.dataset.componentId),
                pinId: String(pinNode.dataset.pin),
            };
            handlePinClick(endpoint, event.shiftKey ? "air" : "wire");
            if (pendingWire) {
                wireCursor = world;
                updateHoveredPinFromPoint(event.clientX, event.clientY);
                updateWirePreview();
            }
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!pendingWire && event.button === 0 && (tool === "select" || tool === "wire") && hoveredPin && !(tool === "select" && wireNode)) {
            handlePinClick(hoveredPin, event.shiftKey ? "air" : "wire");
            if (pendingWire) {
                wireCursor = world;
                updateHoveredPinFromPoint(event.clientX, event.clientY);
                updateWirePreview();
            }
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (pendingWire && event.button === 0 && hoveredPin) {
            const hoveredComp = currentCircuit().components.find((c) => c.id === hoveredPin.componentId);
            if (hoveredComp && isValidWireTarget(hoveredComp, hoveredPin.pinId)) {
                handlePinClick(hoveredPin, pendingWireMode);
                event.preventDefault();
                event.stopPropagation();
                return;
            }
        }
        if (pendingWire && pendingWireMode === "wire" && event.button === 0) {
            if (tryCompletePendingWireOnExistingWire(world, wireNode?.dataset.wireId ?? null)) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
        }
        if (wireNode) {
            if (pendingWire) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            const wireId = String(wireNode.dataset.wireId);
            const wire = currentCircuit().wires.find((item) => item.id === wireId);
            if (!wire)
                return;
            selectWire(wireId, event.shiftKey);
            ensureWireBendPoints(wire);
            preDragProject = cloneProject(project);
            wireDragState = { wireId, start: world, origins: (wire.bendPoints ?? []).map((point) => ({ ...point })) };
            const circuit = currentCircuit();
            const dragFromPos = resolveWireEndpointPosition(circuit, wire.from);
            const dragToPos = resolveWireEndpointPosition(circuit, wire.to);
            if (dragFromPos && dragToPos && wire.mode !== "air") {
                const routePoints = orthogonalRoutePoints(dragFromPos, wireDragState.origins, dragToPos);
                let bestDist = Infinity;
                for (let i = 1; i < routePoints.length; i += 1) {
                    const a = routePoints[i - 1];
                    const b = routePoints[i];
                    const px = clamp(world.x, Math.min(a.x, b.x), Math.max(a.x, b.x));
                    const py = clamp(world.y, Math.min(a.y, b.y), Math.max(a.y, b.y));
                    const d = Math.hypot(world.x - px, world.y - py);
                    if (d < bestDist) {
                        bestDist = d;
                        wireDragState.segmentIndex = i - 1;
                    }
                }
                if (wireDragState.segmentIndex !== undefined)
                    wireDragState.routePoints = routePoints;
            }
            svg.setPointerCapture(event.pointerId);
            syncSelectionDom();
            updateWireDom(wire);
            renderProperties();
            updateStatus();
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (componentNode) {
            if (pendingWire) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            const componentId = String(componentNode.dataset.componentId);
            const component = currentCircuit().components.find((item) => item.id === componentId);
            if (!component)
                return;
            const isInteractiveSwitch = Boolean(momentaryNode || toggleNode || dipBitNode) ||
                TOGGLE_ON_CLICK_KINDS.has(component.kind) ||
                component.kind === "A_PUSH_BUTTON" ||
                component.kind === "BUTTON" ||
                component.kind === "DIP4";
            if (!isInteractiveSwitch) {
                const now = performance.now();
                const repeatedTap = lastComponentTap?.id === componentId && now - lastComponentTap.at < 420;
                lastComponentTap = { id: componentId, at: now };
                if (event.detail >= 2 || repeatedTap) {
                    event.preventDefault();
                    event.stopPropagation();
                    openComponentDoubleAction(component, event);
                    return;
                }
            }
            if (tool === "wire")
                return;
            if (event.shiftKey) {
                selectComponent(componentId, true);
                syncSelectionDom();
                renderProperties();
                updateStatus();
                return;
            }
            if (!selectedIds.has(componentId))
                selectComponent(componentId, false);
            if (tool === "select") {
                preDragProject = cloneProject(project);
                const origins = new Map();
                for (const id of selectedIds) {
                    const selected = findComponentFast(id);
                    if (selected)
                        origins.set(id, { x: selected.x, y: selected.y });
                }
                const wireOrigins = [];
                const dragCircuit = currentCircuit();
                for (const wire of dragCircuit.wires) {
                    if (wire.mode === "air")
                        continue;
                    const fromInGroup = origins.has(wire.from.componentId);
                    const toInGroup = origins.has(wire.to.componentId);
                    if (!fromInGroup && !toInGroup)
                        continue;
                    const origFromPos = resolveWireEndpointPosition(dragCircuit, wire.from);
                    const origToPos = resolveWireEndpointPosition(dragCircuit, wire.to);
                    if (!origFromPos || !origToPos)
                        continue;
                    const fromComp = findComponentFast(wire.from.componentId);
                    const toComp = findComponentFast(wire.to.componentId);
                    const wasAutoDefault = Boolean(!fromInGroup || !toInGroup) && Boolean(fromComp && toComp && checkWireIsAutoDefault(wire, fromComp, toComp));
                    const currentBends = Array.isArray(wire.bendPoints) && wire.bendPoints.length
                        ? wire.bendPoints.map((point) => ({ x: point.x, y: point.y }))
                        : fromComp && toComp
                            ? routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id)
                            : defaultWireBendPoints(origFromPos, origToPos, effectiveWireGrid());
                    wireOrigins.push({ wireId: wire.id, bendPoints: currentBends, wasAutoDefault, origFromPos, origToPos });
                }
                dragState = {
                    start: world,
                    startClient: { x: event.clientX, y: event.clientY },
                    moved: false,
                    detachOnMove: Boolean(event.ctrlKey || event.metaKey || event.altKey),
                    detached: false,
                    toggleOnClickId: !event.ctrlKey &&
                        !event.metaKey &&
                        !event.altKey &&
                        TOGGLE_ON_CLICK_KINDS.has(component.kind) &&
                        selectedIds.size === 1
                        ? component.id
                        : null,
                    origins,
                    wireOrigins,
                    wiresById: new Map(dragCircuit.wires.map((w) => [w.id, w])),
                    lastSnappedDx: 0,
                    lastSnappedDy: 0,
                    pendingDx: 0,
                    pendingDy: 0,
                };
                svg.setPointerCapture(event.pointerId);
            }
            syncSelectionDom();
            renderProperties();
            updateStatus();
            return;
        }
        // Manual routing: a click on empty sheet space adds a corner to the pending wire.
        if (pendingWire && event.button === 0) {
            if (pendingWireMode === "wire") {
                const src = currentCircuit().components.find((c) => c.id === pendingWire.componentId);
                if (src) {
                    const fromPos = getPinPosition(src, pendingWire.pinId, project);
                    const srcDir = getPinExitDirection(src, pendingWire.pinId);
                    const routeCtx = buildRoutingContext(undefined, new Set([`${src.id}:${pendingWire.pinId}`]));
                    const previewPts = routeLiveWirePreview(fromPos, pendingBends, world, effectiveWireGrid(), null, srcDir, null, routeCtx);
                    if (previewPts.length >= 2) {
                        const nextBends = previewPts.slice(1).map((pt) => ({ x: pt.x, y: pt.y }));
                        if (JSON.stringify(nextBends) !== JSON.stringify(pendingBends))
                            pendingBendUndo.push(pendingBends);
                        pendingBends = nextBends;
                    }
                }
            }
            wireCursor = world;
            updateWirePreview();
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (tool === "select" && event.button === 0) {
            const hadSelection = selectedIds.size > 0 || selectedWireIds.size > 0 || selectedNoteId !== null;
            if (!event.shiftKey && hadSelection) {
                clearSelection();
            }
            marqueeState = { start: world, current: world, additive: event.shiftKey };
            svg.setPointerCapture(event.pointerId);
            if (!event.shiftKey && hadSelection) {
                syncSelectionDom();
                renderProperties();
                updateStatus();
            }
            updateMarqueeRect();
            return;
        }
        clearSelection();
        syncSelectionDom();
        renderProperties();
        updateStatus();
    }
    function onCanvasPointerMove(event) {
        perfMeasure("onCanvasPointerMove", () => onCanvasPointerMoveImpl(event));
    }
    function onCanvasPointerMoveImpl(event) {
        const world = screenToWorld(event.clientX, event.clientY);
        wireCursor = world;
        const mmUnit = tr("мм", "mm");
        const mmX = formatWorldMm(world.x);
        const mmY = formatWorldMm(world.y);
        const coordStr = `X: ${mmX} ${mmUnit}, Y: ${mmY} ${mmUnit}`;
        hudCoords.textContent = `X: ${mmX} ${mmUnit}  Y: ${mmY} ${mmUnit}`;
        statusCellCursor.textContent = highlightedNetId ? `${coordStr} · Net` : coordStr;
        if (floatingPaste) {
            moveFloatingPaste(world);
            return;
        }
        if (noteDragState) {
            const note = (currentCircuit().notes ?? []).find((n) => n.id === noteDragState.noteId);
            if (!note)
                return;
            note.x = snap(noteDragState.origin.x + (world.x - noteDragState.start.x));
            note.y = snap(noteDragState.origin.y + (world.y - noteDragState.start.y));
            const g = svg.querySelector(`.msCanvasTextNote[data-note-id="${CSS.escape(note.id)}"]`);
            if (g)
                g.setAttribute("transform", `translate(${note.x} ${note.y})`);
            return;
        }
        if (bendDragState) {
            const wire = currentCircuit().wires.find((item) => item.id === bendDragState.wireId);
            const point = wire?.bendPoints?.[bendDragState.bendIndex];
            if (!wire || !point)
                return;
            if (!bendDragState.hiddenAux) {
                bendDragState.hiddenAux = hideWireNetAuxDuringDrag(wire);
            }
            point.x = snap(world.x);
            point.y = snap(world.y);
            updateWireDom(wire);
            return;
        }
        if (wireDragState) {
            const wire = currentCircuit().wires.find((item) => item.id === wireDragState.wireId);
            if (!wire)
                return;
            if (!wireDragState.hiddenAux) {
                wireDragState.hiddenAux = hideWireNetAuxDuringDrag(wire);
            }
            const dx = world.x - wireDragState.start.x;
            const dy = world.y - wireDragState.start.y;
            const sdx = snap(dx);
            const sdy = snap(dy);
            const pts = wireDragState.routePoints;
            const seg = wireDragState.segmentIndex;
            if (pts && seg !== undefined && pts.length >= 2) {
                // Drag only the grabbed segment perpendicular to itself; pins stay fixed and
                // stub corners are inserted at pin ends so the wire stays orthogonal.
                const a = pts[seg];
                const b = pts[seg + 1];
                const horizontal = Math.abs(a.y - b.y) <= Math.abs(a.x - b.x);
                const shift = (p) => (horizontal ? { x: p.x, y: snap(p.y + sdy) } : { x: snap(p.x + sdx), y: p.y });
                const next = [
                    ...pts.slice(0, seg + 1),
                    shift(a),
                    shift(b),
                    ...pts.slice(seg + 1),
                ];
                if (seg > 0)
                    next.splice(seg, 1);
                if (seg + 2 < pts.length)
                    next.splice(next.length - (pts.length - seg - 1), 1);
                const simplified = simplifyOrthogonalPolyline(next);
                const corners = routeCornerHandles(simplified);
                const first = simplified[0];
                const last = simplified[simplified.length - 1];
                // Empty bendPoints means "auto-route" elsewhere, so keep a collinear midpoint for straight wires.
                wire.bendPoints = corners.length ? corners : [{ x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 }];
            }
            else {
                wire.bendPoints = wireDragState.origins.map((point) => ({ x: snap(point.x + sdx), y: snap(point.y + sdy) }));
            }
            updateWireDom(wire);
            return;
        }
        if (marqueeState) {
            marqueeState.current = world;
            updateMarqueeRect();
            return;
        }
        if (pendingWire && !dragState && !panState) {
            updateHoveredPinFromPoint(event.clientX, event.clientY);
            updateWirePreview();
            if (!wireFramePending) {
                // Coalesce status-bar refreshes to one per animation frame while routing.
                wireFramePending = true;
                window.requestAnimationFrame(() => {
                    wireFramePending = false;
                    if (pendingWire)
                        updateStatus();
                });
            }
            return;
        }
        if (isComponentTool(tool) && !dragState && !panState) {
            // Moving the placement ghost must not redraw the whole canvas.
            updatePlacementPreviewDom();
            return;
        }
        if (panState) {
            const scaleX = viewport.width / Math.max(1, svg.clientWidth);
            const scaleY = viewport.height / Math.max(1, svg.clientHeight);
            viewport.x = panState.x - (event.clientX - panState.startX) * scaleX;
            viewport.y = panState.y - (event.clientY - panState.startY) * scaleY;
            markCanvasNavigating();
            scheduleViewportTransform();
            return;
        }
        if (!dragState) {
            pendingHoverEvent = { clientX: event.clientX, clientY: event.clientY, target: event.target };
            if (!hoverFramePending) {
                hoverFramePending = true;
                window.requestAnimationFrame(() => {
                    hoverFramePending = false;
                    const ev = pendingHoverEvent;
                    if (!ev || dragState || panState)
                        return;
                    updateHoveredPinFromPoint(ev.clientX, ev.clientY, ev.target);
                    updateLiveHoverProbe(ev.target);
                });
            }
            return;
        }
        if (!dragState.moved) {
            if (Math.hypot(event.clientX - dragState.startClient.x, event.clientY - dragState.startClient.y) <= 4)
                return;
            dragState.moved = true;
            if (!dragState.detached && (dragState.detachOnMove || event.ctrlKey || event.metaKey || event.altKey)) {
                dragState.detachOnMove = true;
                detachDraggedComponentsFromWires(dragState);
            }
        }
        if (!dragState.detached && (event.ctrlKey || event.metaKey || event.altKey)) {
            dragState.detachOnMove = true;
            detachDraggedComponentsFromWires(dragState);
        }
        const dx = world.x - dragState.start.x;
        const dy = world.y - dragState.start.y;
        const compStep = gridStep <= 1 ? STANDARD_GRID_UNITS : gridStep;
        const snapComp = (v) => snapToGrid(v, compStep);
        const firstEntry = dragState.origins.values().next().value;
        const snappedDx = firstEntry ? snapComp(firstEntry.x + dx) - firstEntry.x : snapComp(dx);
        const snappedDy = firstEntry ? snapComp(firstEntry.y + dy) - firstEntry.y : snapComp(dy);
        if (snappedDx === dragState.pendingDx && snappedDy === dragState.pendingDy)
            return;
        dragState.pendingDx = snappedDx;
        dragState.pendingDy = snappedDy;
        if (!dragFramePending) {
            dragFramePending = true;
            window.requestAnimationFrame(() => {
                dragFramePending = false;
                if (!dragState)
                    return;
                const sdx = dragState.pendingDx;
                const sdy = dragState.pendingDy;
                if (sdx === dragState.lastSnappedDx && sdy === dragState.lastSnappedDy)
                    return;
                dragState.lastSnappedDx = sdx;
                dragState.lastSnappedDy = sdy;
                for (const [id, origin] of dragState.origins) {
                    const component = findComponentFast(id);
                    if (!component)
                        continue;
                    component.x = origin.x + sdx;
                    component.y = origin.y + sdy;
                }
                for (const wo of dragState.wireOrigins) {
                    const wire = dragState.wiresById.get(wo.wireId);
                    if (!wire)
                        continue;
                    const fromMoved = dragState.origins.has(wire.from.componentId);
                    const toMoved = dragState.origins.has(wire.to.componentId);
                    applyDraggedWireOrigin(wo, wire, fromMoved, toMoved, sdx, sdy, true);
                }
                const suppressTouch = Boolean(dragState.detachOnMove) || currentCircuit().wires.length > 60;
                updateDraggedComponentsDom(dragState.origins.keys(), suppressTouch);
                if (!dragState.dragAuxNodes) {
                    dragState.dragAuxNodes = collectComponentDragAuxNodes(dragState);
                }
                for (const { node, base } of dragState.dragAuxNodes.rigid) {
                    node.setAttribute("transform", base ? `translate(${sdx} ${sdy}) ${base}` : `translate(${sdx} ${sdy})`);
                }
            });
        }
    }
    function hideWireNetAuxDuringDrag(wire) {
        const netId = getCachedNetColors(currentCircuit()).netIds.get(wire.id) ?? wire.id;
        const hidden = [];
        svg.querySelectorAll(".logicJunctionDot, .msWireNetFlag").forEach((el) => {
            if (el.dataset.netId === netId || el.dataset.wireNetFlag === wire.id) {
                el.style.display = "none";
                hidden.push(el);
            }
        });
        return hidden;
    }
    function collectComponentDragAuxNodes(state) {
        const circuit = currentCircuit();
        const wireNetIds = getCachedNetColors(circuit).netIds;
        const touchedNets = new Set();
        const deformingNets = new Set();
        for (const w of circuit.wires) {
            if (w.mode === "air")
                continue;
            const fromMoved = state.origins.has(w.from.componentId);
            const toMoved = state.origins.has(w.to.componentId);
            const netId = wireNetIds.get(w.id) ?? w.id;
            if (fromMoved || toMoved)
                touchedNets.add(netId);
            if (!(fromMoved && toMoved))
                deformingNets.add(netId);
        }
        const rigid = [];
        const hidden = [];
        svg.querySelectorAll(".logicJunctionDot").forEach((dot) => {
            const netId = dot.dataset.netId ?? "";
            if (!touchedNets.has(netId))
                return;
            if (deformingNets.has(netId)) {
                dot.style.display = "none";
                hidden.push(dot);
            }
            else {
                rigid.push({ node: dot, base: dot.getAttribute("transform") ?? "" });
            }
        });
        svg.querySelectorAll(".msWireNetFlag").forEach((flag) => {
            const wid = flag.dataset.wireNetFlag ?? "";
            const w = state.wiresById.get(wid);
            if (!w)
                return;
            const fromMoved = state.origins.has(w.from.componentId);
            const toMoved = state.origins.has(w.to.componentId);
            if (!fromMoved && !toMoved)
                return;
            if (fromMoved && toMoved) {
                rigid.push({ node: flag, base: flag.getAttribute("transform") ?? "" });
            }
            else {
                flag.style.display = "none";
                hidden.push(flag);
            }
        });
        return { rigid, hidden };
    }
    function onCanvasPointerUp(event) {
        if (noteDragState) {
            const note = (currentCircuit().notes ?? []).find((n) => n.id === noteDragState.noteId);
            const movedNote = note && (note.x !== noteDragState.origin.x || note.y !== noteDragState.origin.y);
            if (movedNote && preDragProject) {
                history.push(preDragProject);
                if (history.length > 50)
                    history.shift();
                future = [];
                markDirty();
                updateToolbarState();
                persistProject();
            }
            noteDragState = null;
            preDragProject = null;
        }
        if (bendDragState) {
            const prevHiddenAux = bendDragState.hiddenAux;
            const wire = currentCircuit().wires.find((item) => item.id === bendDragState.wireId);
            const point = wire?.bendPoints?.[bendDragState.bendIndex];
            if (point) {
                point.x = snap(point.x);
                point.y = snap(point.y);
            }
            const changed = preDragProject !== null &&
                structuralGeometrySignature(preDragProject, currentCircuitId) !== structuralGeometrySignature(project, currentCircuitId);
            commitDragHistory();
            bendDragState = null;
            if (changed) {
                persistProject();
                refreshWireLayerDom();
                updateCanvasDynamicDom();
            }
            else if (prevHiddenAux) {
                for (const el of prevHiddenAux)
                    el.style.removeProperty("display");
            }
        }
        if (wireDragState) {
            const prevHiddenAux = wireDragState.hiddenAux;
            const wire = currentCircuit().wires.find((item) => item.id === wireDragState.wireId);
            if (wire?.bendPoints && !wireDragState.routePoints) {
                wire.bendPoints = wire.bendPoints.map((point) => ({ x: snap(point.x), y: snap(point.y) }));
            }
            const changed = preDragProject !== null &&
                structuralGeometrySignature(preDragProject, currentCircuitId) !== structuralGeometrySignature(project, currentCircuitId);
            commitDragHistory();
            wireDragState = null;
            if (changed) {
                persistProject();
                refreshWireLayerDom();
                updateCanvasDynamicDom();
            }
            else if (prevHiddenAux) {
                for (const el of prevHiddenAux)
                    el.style.removeProperty("display");
            }
        }
        if (marqueeState) {
            const movedMarquee = Math.hypot(marqueeState.current.x - marqueeState.start.x, marqueeState.current.y - marqueeState.start.y) > 2;
            if (movedMarquee) {
                const beforeSel = `${[...selectedIds].join(",")}|${[...selectedWireIds].join(",")}`;
                finishMarqueeSelection();
                const afterSel = `${[...selectedIds].join(",")}|${[...selectedWireIds].join(",")}`;
                marqueeRect?.remove();
                marqueeState = null;
                marqueeRect = null;
                if (beforeSel !== afterSel) {
                    // Selection changed: update selection classes/boxes + inspector only.
                    syncSelectionDom();
                    renderProperties();
                }
                updateStatus();
            }
            else {
                marqueeRect?.remove();
                marqueeState = null;
                marqueeRect = null;
                updateStatus();
            }
        }
        if (dragState) {
            const finishedDrag = dragState;
            dragState = null;
            dragFramePending = false;
            if (!finishedDrag.moved && finishedDrag.toggleOnClickId) {
                const targetSwitch = currentCircuit().components.find((item) => item.id === finishedDrag.toggleOnClickId);
                preDragProject = null;
                if (targetSwitch && TOGGLE_ON_CLICK_KINDS.has(targetSwitch.kind)) {
                    toggleSwitchComponent(targetSwitch);
                }
            }
            else if (finishedDrag.moved) {
                const compStep = gridStep <= 1 ? STANDARD_GRID_UNITS : gridStep;
                const snapComp = (v) => snapToGrid(v, compStep);
                let snappedDx = 0;
                let snappedDy = 0;
                let hasDelta = false;
                const firstOrigin = finishedDrag.origins.entries().next().value;
                if (firstOrigin) {
                    const firstComp = findComponentFast(firstOrigin[0]);
                    if (firstComp) {
                        const dxWorld = screenToWorld(event.clientX, event.clientY).x - finishedDrag.start.x;
                        const dyWorld = screenToWorld(event.clientX, event.clientY).y - finishedDrag.start.y;
                        snappedDx = snapComp(firstOrigin[1].x + dxWorld) - firstOrigin[1].x;
                        snappedDy = snapComp(firstOrigin[1].y + dyWorld) - firstOrigin[1].y;
                        hasDelta = true;
                    }
                }
                for (const [id, origin] of finishedDrag.origins) {
                    const component = findComponentFast(id);
                    if (!component)
                        continue;
                    component.x = hasDelta ? origin.x + snappedDx : snapComp(component.x);
                    component.y = hasDelta ? origin.y + snappedDy : snapComp(component.y);
                }
                wireStructureVersion += 1;
                for (const wo of finishedDrag.wireOrigins) {
                    const wire = finishedDrag.wiresById.get(wo.wireId);
                    if (!wire)
                        continue;
                    const fromMoved = finishedDrag.origins.has(wire.from.componentId);
                    const toMoved = finishedDrag.origins.has(wire.to.componentId);
                    applyDraggedWireOrigin(wo, wire, fromMoved, toMoved, snappedDx, snappedDy, false);
                }
                const skipAutoSnap = Boolean(finishedDrag.detachOnMove || event.ctrlKey || event.metaKey || event.altKey);
                let snappedAnyWire = false;
                if (!skipAutoSnap) {
                    if (reattachFreeWireEndpoints(finishedDrag.origins.keys()))
                        snappedAnyWire = true;
                    if (autoConnectCoincidentPins(finishedDrag.origins.keys()))
                        snappedAnyWire = true;
                    if (finishedDrag.origins.size <= 3) {
                        for (const movedId of finishedDrag.origins.keys()) {
                            const movedComp = findComponentFast(movedId);
                            if (movedComp && tryConnectPlacedComponentToWire(movedComp)) {
                                snappedAnyWire = true;
                            }
                        }
                    }
                }
                commitDragHistory();
                persistProject();
                evaluation = evaluateCurrent();
                if (snappedAnyWire) {
                    renderCanvas();
                }
                else {
                    updateDraggedComponentsDom(finishedDrag.origins.keys(), true);
                    refreshWireLayerDom();
                    updateCanvasDynamicDom();
                }
                renderProperties();
                updateStatus();
                spreadsheetDock.updateLive();
                winMgr.updateAll();
            }
        }
        const endedPan = panState !== null;
        preDragProject = null;
        panState = null;
        if (endedPan) {
            applyViewportTransform();
            if (performance.now() >= wheelZoomActiveUntil) {
                svg.classList.remove("isNavigating");
            }
        }
        clearHoveredPin();
        syncTouchIndicatorDots([]);
        if (svg.hasPointerCapture(event.pointerId))
            svg.releasePointerCapture(event.pointerId);
    }
    function getPinExitDirection(component, pinId) {
        return pinExitDirectionFromBounds(getPinPosition(component, pinId, project), getComponentBounds(component, project));
    }
    function buildRoutingContext(excludeWireId, sameNetPinKeys) {
        return perfMeasure("buildRoutingContext", () => buildRoutingContextImpl(excludeWireId, sameNetPinKeys));
    }
    function buildRoutingContextImpl(excludeWireId, sameNetPinKeys) {
        const circuit = currentCircuit();
        const grid = effectiveWireGrid();
        let base = routingBaseCache;
        if (dragState || !base || base.version !== wireStructureVersion || base.circuitId !== currentCircuitId || base.grid !== grid) {
            const obstacles = [];
            for (const comp of circuit.components) {
                const b = getComponentBounds(comp, project);
                const insetX = Math.min(8, Math.max(4, b.width * 0.14));
                const insetY = Math.min(6, Math.max(4, b.height * 0.14));
                const w = Math.max(6, b.width - insetX * 2);
                const h = Math.max(6, b.height - insetY * 2);
                obstacles.push({
                    id: comp.id,
                    x: b.x + (b.width - w) / 2,
                    y: b.y + (b.height - h) / 2,
                    width: w,
                    height: h,
                });
            }
            const wireNetIds = getCachedNetColors(circuit).netIds;
            const routedWires = [];
            for (const w of circuit.wires) {
                if (w.mode === "air")
                    continue;
                const fPos = resolveWireEndpointPosition(circuit, w.from);
                const tPos = resolveWireEndpointPosition(circuit, w.to);
                if (!fPos || !tPos)
                    continue;
                const handles = Array.isArray(w.bendPoints) && w.bendPoints.length
                    ? w.bendPoints.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
                    : defaultWireBendPoints(fPos, tPos, grid);
                routedWires.push({
                    id: w.id,
                    netId: wireNetIds.get(w.id) ?? w.id,
                    fromKey: `${w.from.componentId}:${w.from.pinId}`,
                    toKey: `${w.to.componentId}:${w.to.pinId}`,
                    points: orthogonalRoutePoints(fPos, handles, tPos),
                });
            }
            base = { version: wireStructureVersion, circuitId: currentCircuitId, grid, obstacles, wireNetIds, routedWires };
            if (!dragState)
                routingBaseCache = base;
        }
        const sameNetIds = new Set();
        if (sameNetPinKeys && sameNetPinKeys.size > 0) {
            for (const rw of base.routedWires) {
                if (sameNetPinKeys.has(rw.fromKey) || sameNetPinKeys.has(rw.toKey)) {
                    sameNetIds.add(rw.netId);
                }
            }
        }
        const existingWires = [];
        for (const rw of base.routedWires) {
            if (rw.id === excludeWireId)
                continue;
            existingWires.push({
                points: rw.points,
                sameNet: sameNetIds.has(rw.netId),
            });
        }
        return { obstacles: base.obstacles, existingWires };
    }
    function routeWireComponentEndpoints(fromComp, fromPinId, toComp, toPinId, excludeWireId) {
        // Auto-routing is expensive (obstacle-aware search over every wire), so memoize by geometry.
        const a = getPinPosition(fromComp, fromPinId, project);
        const b = getPinPosition(toComp, toPinId, project);
        const key = `${currentCircuitId}|${excludeWireId ?? ""}|${a.x},${a.y}|${b.x},${b.y}|${fromComp.rotation ?? 0},${toComp.rotation ?? 0}|${effectiveWireGrid()}`;
        const cached = autoRouteCache.get(key);
        if (cached) {
            const cloned = cached.map((p) => ({ x: p.x, y: p.y }));
            autoAssignedBends.add(cloned);
            return cloned;
        }
        const result = perfMeasure("routeWireComponentEndpoints (автотрасування)", () => routeWireComponentEndpointsImpl(fromComp, fromPinId, toComp, toPinId, excludeWireId));
        if (autoRouteCache.size > 5000)
            autoRouteCache.clear();
        autoRouteCache.set(key, result.map((p) => ({ x: p.x, y: p.y })));
        autoAssignedBends.add(result);
        return result;
    }
    function routeWireComponentEndpointsImpl(fromComp, fromPinId, toComp, toPinId, excludeWireId) {
        const from = getPinPosition(fromComp, fromPinId, project);
        const to = getPinPosition(toComp, toPinId, project);
        const fromDir = getPinExitDirection(fromComp, fromPinId);
        const toDir = getPinExitDirection(toComp, toPinId);
        const ctx = buildRoutingContext(excludeWireId, new Set([`${fromComp.id}:${fromPinId}`, `${toComp.id}:${toPinId}`]));
        return routeWireWithPinDirections(from, to, fromDir, toDir, effectiveWireGrid(), ctx);
    }
    function checkWireIsAutoDefault(wire, fromComp, toComp) {
        if (!wire.bendPoints || wire.bendPoints.length === 0)
            return true;
        if (autoAssignedBends.has(wire.bendPoints))
            return true;
        const from = getPinPosition(fromComp, wire.from.pinId, project);
        const to = getPinPosition(toComp, wire.to.pinId, project);
        const fromDir = getPinExitDirection(fromComp, wire.from.pinId);
        const toDir = getPinExitDirection(toComp, wire.to.pinId);
        if (isAutoDefaultBendPoints(wire.bendPoints, from, to, effectiveWireGrid(), fromDir, toDir)) {
            autoAssignedBends.add(wire.bendPoints);
            return true;
        }
        const expected = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
        if (expected.length === wire.bendPoints.length) {
            let match = true;
            for (let i = 0; i < expected.length; i += 1) {
                if (Math.abs(expected[i].x - wire.bendPoints[i].x) > 1.5 || Math.abs(expected[i].y - wire.bendPoints[i].y) > 1.5) {
                    match = false;
                    break;
                }
            }
            if (match) {
                autoAssignedBends.add(wire.bendPoints);
                return true;
            }
        }
        return false;
    }
    function resolveRoutedWireStrokeColor(wire, wireNetIds, netColors) {
        if (wireHasConflict(wire))
            return "#d74242";
        const netId = wireNetIds.get(wire.id) ?? wire.id;
        const netColor = netColors.get(netId) ?? netColors.get(wire.id);
        if (netColor)
            return netColor;
        return normalizeWireColor(wire.color);
    }
    function applyNetWireColor(targetWire, nextColor) {
        const circuit = currentCircuit();
        const wireNetIds = computeWireNetIds(circuit);
        const targetNetId = wireNetIds.get(targetWire.id);
        for (const w of circuit.wires) {
            if (w.mode === "air")
                continue;
            if (w.id === targetWire.id || (targetNetId && wireNetIds.get(w.id) === targetNetId)) {
                w.color = nextColor;
            }
        }
    }
    function findPendingWireJunctionCandidate(worldPoint, explicitWireId = null) {
        if (!pendingWire || pendingWireMode !== "wire")
            return null;
        const circuit = currentCircuit();
        const sourceComponent = circuit.components.find((item) => item.id === pendingWire.componentId);
        const sourcePin = sourceComponent
            ? getComponentPins(sourceComponent, project).find((item) => item.id === pendingWire.pinId)
            : undefined;
        if (!sourceComponent || !sourcePin)
            return null;
        const sourcePos = getPinPosition(sourceComponent, pendingWire.pinId, project);
        const wireNetIds = computeWireNetIds(circuit);
        const routedGeometries = [];
        for (const w of circuit.wires) {
            if (w.mode === "air")
                continue;
            const fPos = resolveWireEndpointPosition(circuit, w.from);
            const tPos = resolveWireEndpointPosition(circuit, w.to);
            if (!fPos || !tPos)
                continue;
            const fc = circuit.components.find((c) => c.id === w.from.componentId);
            const tc = circuit.components.find((c) => c.id === w.to.componentId);
            const handles = Array.isArray(w.bendPoints) && w.bendPoints.length
                ? w.bendPoints.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
                : fc && tc
                    ? routeWireComponentEndpoints(fc, w.from.pinId, tc, w.to.pinId, w.id)
                    : defaultWireBendPoints(fPos, tPos, effectiveWireGrid());
            const pts = orthogonalRoutePoints(fPos, handles, tPos);
            routedGeometries.push({
                id: w.id,
                netId: wireNetIds.get(w.id) ?? w.id,
                points: pts,
                wire: w,
            });
        }
        if (!routedGeometries.length)
            return null;
        let hit = findNearestWireSegmentHit(worldPoint, routedGeometries, 12, effectiveWireGrid());
        if (!hit && explicitWireId) {
            const explicitList = routedGeometries.filter((g) => g.id === explicitWireId);
            hit = findNearestWireSegmentHit(worldPoint, explicitList, 24, effectiveWireGrid());
        }
        if (!hit)
            return null;
        const targetGeom = routedGeometries.find((g) => g.id === hit.wireId);
        if (!targetGeom || targetGeom.points.length < 2)
            return null;
        let bestSegIdx = 1;
        let bestDist = Infinity;
        let snappedHit = { x: hit.point.x, y: hit.point.y };
        for (let i = 1; i < targetGeom.points.length; i += 1) {
            const a = targetGeom.points[i - 1];
            const b = targetGeom.points[i];
            const px = clamp(hit.point.x, Math.min(a.x, b.x), Math.max(a.x, b.x));
            const py = clamp(hit.point.y, Math.min(a.y, b.y), Math.max(a.y, b.y));
            const d = Math.hypot(hit.point.x - px, hit.point.y - py);
            if (d < bestDist) {
                bestDist = d;
                bestSegIdx = i;
                snappedHit = { x: px, y: py };
            }
        }
        if (Math.hypot(snappedHit.x - sourcePos.x, snappedHit.y - sourcePos.y) < 6)
            return null;
        const polylineLen = (pts) => {
            let sum = 0;
            for (let i = 1; i < pts.length; i += 1) {
                sum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
            }
            return sum;
        };
        const candidates = [];
        for (const [ep, toStart] of [
            [targetGeom.wire.from, true],
            [targetGeom.wire.to, false],
        ]) {
            if (sameEndpoint(pendingWire, ep))
                continue;
            const candComp = circuit.components.find((c) => c.id === ep.componentId);
            const candPin = candComp ? getComponentPins(candComp, project).find((p) => p.id === ep.pinId) : undefined;
            if (!candComp || !candPin)
                continue;
            const compat = resolveWireConnection(sourcePin, candPin);
            if (!compat.ok)
                continue;
            const tailPoints = toStart
                ? [snappedHit, ...targetGeom.points.slice(0, bestSegIdx).reverse()]
                : [snappedHit, ...targetGeom.points.slice(bestSegIdx)];
            const isDriverBonus = candPin.direction === "output" && (candPin.domain ?? "digital") === "digital" ? -1e6 : 0;
            candidates.push({
                endpoint: ep,
                compat,
                tailPoints,
                score: isDriverBonus + polylineLen(tailPoints),
            });
        }
        if (!candidates.length)
            return null;
        candidates.sort((a, b) => a.score - b.score);
        const chosen = candidates[0];
        return {
            hit,
            snappedHit,
            targetEndpoint: chosen.endpoint,
            compat: chosen.compat,
            tailPoints: chosen.tailPoints,
        };
    }
    function tryCompletePendingWireOnExistingWire(worldPoint, explicitWireId) {
        const candidate = findPendingWireJunctionCandidate(worldPoint, explicitWireId);
        if (!candidate || !pendingWire)
            return false;
        const circuit = currentCircuit();
        const sourceComp = circuit.components.find((c) => c.id === pendingWire.componentId);
        if (!sourceComp)
            return false;
        const sourcePos = getPinPosition(sourceComp, pendingWire.pinId, project);
        const sourceDir = getPinExitDirection(sourceComp, pendingWire.pinId);
        let headPoints;
        if (pendingBends.length > 0) {
            const manual = alignManualBendsToPins(sourcePos, pendingBends, candidate.snappedHit, effectiveWireGrid());
            headPoints = orthogonalRoutePoints(sourcePos, manual, candidate.snappedHit);
        }
        else {
            const approachDir = candidate.hit.orientation === "h"
                ? { dx: 0, dy: sourcePos.y >= candidate.snappedHit.y ? 1 : -1 }
                : { dx: sourcePos.x >= candidate.snappedHit.x ? 1 : -1, dy: 0 };
            const juncCtx = buildRoutingContext(candidate.hit.wireId, new Set([
                `${sourceComp.id}:${pendingWire.pinId}`,
                `${candidate.targetEndpoint.componentId}:${candidate.targetEndpoint.pinId}`,
            ]));
            const autoHead = routeWireWithPinDirections(sourcePos, candidate.snappedHit, sourceDir, approachDir, effectiveWireGrid(), juncCtx);
            headPoints = orthogonalRoutePoints(sourcePos, autoHead, candidate.snappedHit);
        }
        const fullFromSourceToTarget = simplifyOrthogonalPolyline([...headPoints, ...candidate.tailPoints.slice(1)]);
        const fromEndpoint = candidate.compat.swapped ? { ...candidate.targetEndpoint } : { ...pendingWire };
        const toEndpoint = candidate.compat.swapped ? { ...pendingWire } : { ...candidate.targetEndpoint };
        const analogConnection = candidate.compat.kind === "analog";
        const duplicate = circuit.wires.some((w) => (w.mode ?? "wire") === "wire" && endpointsMatch(w, fromEndpoint, toEndpoint, analogConnection));
        if (!duplicate) {
            snapshot();
            stabilizeCircuitNetWireColors(circuit);
            circuit.wires = circuit.wires.filter((w) => !(w.mode === "air" && endpointsMatch(w, fromEndpoint, toEndpoint, true)));
            const orientedPoints = simplifyOrthogonalPolyline(candidate.compat.swapped
                ? [...fullFromSourceToTarget].reverse()
                : fullFromSourceToTarget);
            const corners = routeCornerHandles(orientedPoints);
            const bends = corners.length > 0
                ? corners
                : orientedPoints.length >= 2
                    ? [{
                            x: (orientedPoints[0].x + orientedPoints[orientedPoints.length - 1].x) / 2,
                            y: (orientedPoints[0].y + orientedPoints[orientedPoints.length - 1].y) / 2,
                        }]
                    : [];
            const usedWireIds = new Set(circuit.wires.map((item) => item.id));
            circuit.wires.push({
                id: createStableId("wire", usedWireIds),
                from: fromEndpoint,
                to: { ...toEndpoint },
                mode: "wire",
                bendPoints: bends,
            });
            stabilizeCircuitNetWireColors(circuit);
            pruneSatisfiedAirwires();
            persistProject();
        }
        cancelPendingConnection();
        svg.querySelectorAll(`.logicPin[data-component-id="${fromEndpoint.componentId}"][data-pin="${fromEndpoint.pinId}"], .logicPin[data-component-id="${toEndpoint.componentId}"][data-pin="${toEndpoint.pinId}"]`).forEach((c) => {
            c.classList.add("connected");
            c.classList.remove("unconnected");
        });
        evaluation = evaluateCurrent();
        refreshWireLayerDom();
        syncSelectionDom();
        updateCanvasDynamicDom();
        renderProperties();
        spreadsheetDock.refresh();
        winMgr.updateAll();
        updateStatus();
        flashStatus("Проведено Т-з’єднання до вузла");
        return true;
    }
    function buildPendingWirePreviewState(source, cursor) {
        const from = getPinPosition(source, pendingWire.pinId, project);
        let snappedPinPos = null;
        let targetPinDir = null;
        const hoveredComponent = hoveredPin ? currentCircuit().components.find((c) => c.id === hoveredPin.componentId) : undefined;
        if (hoveredPin && hoveredComponent && isValidWireTarget(hoveredComponent, hoveredPin.pinId)) {
            snappedPinPos = getPinPosition(hoveredComponent, hoveredPin.pinId, project);
            targetPinDir = getPinExitDirection(hoveredComponent, hoveredPin.pinId);
        }
        else if (pendingWireMode === "wire") {
            const junc = findPendingWireJunctionCandidate(cursor);
            if (junc) {
                snappedPinPos = junc.snappedHit;
                targetPinDir = junc.hit.orientation === "h"
                    ? { dx: 0, dy: from.y >= snappedPinPos.y ? 1 : -1 }
                    : { dx: from.x >= snappedPinPos.x ? 1 : -1, dy: 0 };
            }
        }
        if (pendingWireMode === "air") {
            const airTarget = snappedPinPos ?? { x: snap(cursor.x), y: snap(cursor.y) };
            return { d: straightPath(from, airTarget), touchPoint: snappedPinPos };
        }
        const sourceDir = getPinExitDirection(source, pendingWire.pinId);
        const pinKeys = new Set([`${source.id}:${pendingWire.pinId}`]);
        if (hoveredPin && hoveredComponent) {
            pinKeys.add(`${hoveredPin.componentId}:${hoveredPin.pinId}`);
        }
        const previewCtx = buildRoutingContext(undefined, pinKeys);
        // Keep the approach the user was drawing: when snapping onto a target with no manual
        // bends, reuse the corners of the last free preview instead of re-routing from scratch.
        let approachBends = null;
        if (snappedPinPos && pendingBends.length === 0 && lastFreePreviewPoints && lastFreePreviewPoints.length >= 3) {
            const tail = lastFreePreviewPoints[lastFreePreviewPoints.length - 1];
            if (Math.hypot(tail.x - snappedPinPos.x, tail.y - snappedPinPos.y) <= Math.max(30, effectiveWireGrid() * 3)) {
                const corners = routeCornerHandles(lastFreePreviewPoints);
                if (corners.length > 0)
                    approachBends = corners;
            }
        }
        const previewPoints = routeLiveWirePreview(from, approachBends ?? pendingBends, cursor, effectiveWireGrid(), snappedPinPos, sourceDir, targetPinDir, previewCtx);
        if (snappedPinPos) {
            snapApproachBends = approachBends;
        }
        else {
            snapApproachBends = null;
            lastFreePreviewPoints = previewPoints;
        }
        return {
            d: orthogonalPathFromPoints(previewPoints),
            touchPoint: snappedPinPos,
        };
    }
    function buildPendingWirePreviewPath(source, cursor) {
        return buildPendingWirePreviewState(source, cursor).d;
    }
    function syncTouchIndicatorDots(points) {
        let layer = svg.querySelector(".logicTouchIndicatorLayer");
        if (!points.length) {
            if (layer)
                layer.innerHTML = "";
            return;
        }
        if (!layer) {
            layer = svgElement("g", { class: "logicTouchIndicatorLayer", "pointer-events": "none" });
            svg.appendChild(layer);
        }
        const unique = [];
        for (const pt of points) {
            if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y))
                continue;
            if (unique.some((u) => Math.hypot(u.x - pt.x, u.y - pt.y) <= 1.5))
                continue;
            unique.push({ x: pt.x, y: pt.y });
        }
        layer.innerHTML = "";
        const symScale = getCircuitSymbolScale(project, currentCircuitId);
        const dotScale = symScale < 1 ? Math.max(0.78, symScale) : 1;
        for (const pt of unique) {
            layer.appendChild(svgElement("circle", {
                cx: Number(pt.x.toFixed(2)),
                cy: Number(pt.y.toFixed(2)),
                r: Number((3.4 * dotScale).toFixed(2)),
                class: "logicWireTouchDot",
            }));
        }
    }
    function computeComponentTouchPoints(candidates, ignoreIds) {
        return perfMeasure("computeComponentTouchPoints", () => computeComponentTouchPointsImpl(candidates, ignoreIds));
    }
    function computeComponentTouchPointsImpl(candidates, ignoreIds) {
        const circuit = currentCircuit();
        const touchPoints = [];
        const wireNetIds = computeWireNetIds(circuit);
        const routedGeometries = [];
        for (const w of circuit.wires) {
            if (w.mode === "air")
                continue;
            if (ignoreIds.has(w.from.componentId) || ignoreIds.has(w.to.componentId))
                continue;
            const fPos = resolveWireEndpointPosition(circuit, w.from);
            const tPos = resolveWireEndpointPosition(circuit, w.to);
            if (!fPos || !tPos)
                continue;
            const fc = circuit.components.find((c) => c.id === w.from.componentId);
            const tc = circuit.components.find((c) => c.id === w.to.componentId);
            const handles = Array.isArray(w.bendPoints) && w.bendPoints.length
                ? w.bendPoints.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
                : fc && tc
                    ? routeWireComponentEndpoints(fc, w.from.pinId, tc, w.to.pinId, w.id)
                    : defaultWireBendPoints(fPos, tPos, effectiveWireGrid());
            routedGeometries.push({
                id: w.id,
                netId: wireNetIds.get(w.id) ?? w.id,
                points: orthogonalRoutePoints(fPos, handles, tPos),
                wire: w,
            });
        }
        for (const compA of candidates) {
            const pinsA = getComponentPins(compA, project);
            const touchedNetsForComp = new Set();
            for (const pinA of pinsA) {
                const posA = getPinPosition(compA, pinA.id, project);
                let matchedPin = false;
                for (const w of circuit.wires) {
                    if (w.mode === "air")
                        continue;
                    for (const [ep, otherEp] of [
                        [w.from, w.to],
                        [w.to, w.from],
                    ]) {
                        if (!isFreeWireEndpoint(ep))
                            continue;
                        if (Math.hypot((ep.freeX ?? 0) - posA.x, (ep.freeY ?? 0) - posA.y) > 6)
                            continue;
                        if (otherEp.componentId === compA.id)
                            continue;
                        if (!isFreeWireEndpoint(otherEp)) {
                            const otherComp = circuit.components.find((c) => c.id === otherEp.componentId);
                            const otherPin = otherComp
                                ? getComponentPins(otherComp, project).find((p) => p.id === otherEp.pinId)
                                : undefined;
                            if (!otherPin || !resolveWireConnection(pinA, otherPin).ok)
                                continue;
                        }
                        touchPoints.push({ x: Number(ep.freeX), y: Number(ep.freeY) });
                        matchedPin = true;
                    }
                }
                for (const compB of circuit.components) {
                    if (ignoreIds.has(compB.id) || compB.id === compA.id)
                        continue;
                    const pinsB = getComponentPins(compB, project);
                    for (const pinB of pinsB) {
                        const posB = getPinPosition(compB, pinB.id, project);
                        if (Math.hypot(posA.x - posB.x, posA.y - posB.y) > 2.5)
                            continue;
                        if (!resolveWireConnection(pinA, pinB).ok)
                            continue;
                        touchPoints.push({ x: posB.x, y: posB.y });
                        matchedPin = true;
                    }
                }
                if (matchedPin || !routedGeometries.length)
                    continue;
                const hit = findNearestWireSegmentHit(posA, routedGeometries, 3, Math.min(STANDARD_GRID_UNITS, effectiveWireGrid()));
                if (!hit || touchedNetsForComp.has(hit.netId))
                    continue;
                const targetGeom = routedGeometries.find((g) => g.id === hit.wireId);
                if (!targetGeom || targetGeom.points.length < 2)
                    continue;
                let bestDist = Infinity;
                let snappedHit = { x: posA.x, y: posA.y };
                for (let i = 1; i < targetGeom.points.length; i += 1) {
                    const a = targetGeom.points[i - 1];
                    const b = targetGeom.points[i];
                    const px = clamp(posA.x, Math.min(a.x, b.x), Math.max(a.x, b.x));
                    const py = clamp(posA.y, Math.min(a.y, b.y), Math.max(a.y, b.y));
                    const d = Math.hypot(posA.x - px, posA.y - py);
                    if (d < bestDist) {
                        bestDist = d;
                        snappedHit = { x: px, y: py };
                    }
                }
                if (bestDist > 2.5)
                    continue;
                const compatibleWithWire = [targetGeom.wire.from, targetGeom.wire.to].some((ep) => {
                    const candComp = circuit.components.find((c) => c.id === ep.componentId);
                    const candPin = candComp ? getComponentPins(candComp, project).find((p) => p.id === ep.pinId) : undefined;
                    return Boolean(candPin && resolveWireConnection(pinA, candPin).ok);
                });
                if (compatibleWithWire) {
                    touchedNetsForComp.add(hit.netId);
                    touchPoints.push(snappedHit);
                }
            }
        }
        return touchPoints;
    }
    function updateWirePreview() {
        if (!pendingWire || !wireCursor || !wirePreviewPath)
            return;
        const source = currentCircuit().components.find((item) => item.id === pendingWire.componentId);
        if (!source)
            return;
        const state = buildPendingWirePreviewState(source, wireCursor);
        wirePreviewPath.setAttribute("d", state.d);
        syncTouchIndicatorDots(state.touchPoint ? [state.touchPoint] : []);
    }
    function applyDraggedWireOrigin(wo, wire, fromMoved, toMoved, snappedDx, snappedDy, liveDragPreview = false) {
        // Translate internal wires during dragging for speed. On drop, auto
        // routes must reconsider stationary obstacles in their new location.
        if (fromMoved && toMoved && (liveDragPreview || !wo.wasAutoDefault)) {
            const shifted = wo.bendPoints.map((point) => ({
                x: point.x + snappedDx,
                y: point.y + snappedDy,
            }));
            if (wo.wasAutoDefault)
                autoAssignedBends.add(shifted);
            wire.bendPoints = shifted;
            return;
        }
        if (wo.wasAutoDefault) {
            const fromComp = findComponentFast(wire.from.componentId);
            const toComp = findComponentFast(wire.to.componentId);
            if (fromComp && toComp) {
                const circuit = currentCircuit();
                const useFastLiveRoute = liveDragPreview && (circuit.components.length > 24 ||
                    circuit.wires.length > 32 ||
                    (dragState?.wireOrigins.length ?? 0) > 3);
                if (useFastLiveRoute) {
                    const fromPos = getPinPosition(fromComp, wire.from.pinId, project);
                    const toPos = getPinPosition(toComp, wire.to.pinId, project);
                    const fromDir = getPinExitDirection(fromComp, wire.from.pinId);
                    const toDir = getPinExitDirection(toComp, wire.to.pinId);
                    const quickBends = routeWireWithPinDirections(fromPos, toPos, fromDir, toDir, effectiveWireGrid());
                    autoAssignedBends.add(quickBends);
                    wire.bendPoints = quickBends;
                }
                else {
                    wire.bendPoints = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
                }
            }
            return;
        }
        const nextBends = wo.bendPoints.map((point) => ({ x: point.x, y: point.y }));
        if (fromMoved && nextBends.length > 0) {
            const b0 = nextBends[0];
            const nextPt = nextBends.length >= 2 ? nextBends[1] : wo.origToPos;
            if (Math.abs(b0.x - wo.origFromPos.x) <= 1.5 && Math.abs(b0.y - nextPt.y) <= 1.5) {
                b0.x = wo.bendPoints[0].x + snappedDx;
            }
            else if (Math.abs(b0.y - wo.origFromPos.y) <= 1.5 && Math.abs(b0.x - nextPt.x) <= 1.5) {
                b0.y = wo.bendPoints[0].y + snappedDy;
            }
        }
        if (toMoved && nextBends.length > 0) {
            const lastIdx = nextBends.length - 1;
            const bL = nextBends[lastIdx];
            const prevPt = lastIdx >= 1 ? nextBends[lastIdx - 1] : wo.origFromPos;
            if (Math.abs(bL.x - wo.origToPos.x) <= 1.5 && Math.abs(bL.y - prevPt.y) <= 1.5) {
                bL.x = wo.bendPoints[lastIdx].x + snappedDx;
            }
            else if (Math.abs(bL.y - wo.origToPos.y) <= 1.5 && Math.abs(bL.x - prevPt.x) <= 1.5) {
                bL.y = wo.bendPoints[lastIdx].y + snappedDy;
            }
        }
        wire.bendPoints = nextBends;
    }
    function formatStatusRightText(circuit) {
        const routedCount = circuit.wires.filter((wire) => wire.mode !== "air").length;
        const connectionCount = circuit.wires.filter((wire) => wire.mode === "air" && !isAirwireSatisfied(wire)).length;
        const zoomPct = Math.round((1400 / viewport.width) * 100);
        return `${circuit.components.length} ${tr("ел.", "pts")} · ${routedCount} ${tr("др.", "wires")}${connectionCount ? ` · ${connectionCount} net` : ""} · ${tr("Зум полотна", "Canvas zoom")}: ${zoomPct}%`;
    }
    function syncGridLod() {
        if (!showGrid)
            return;
        const patStep = gridStep <= 1 ? 10 : gridStep;
        const pxPerMinor = (patStep / Math.max(1, viewport.width)) * Math.max(1, svg.clientWidth || 1200);
        const bgRect = svg.querySelector(":scope > .logicCanvasBackground");
        if (bgRect) {
            const wantMinorDots = pxPerMinor >= 5.5;
            if (wantMinorDots) {
                if (bgRect.getAttribute("fill") !== "url(#logicGridSmall)") {
                    bgRect.setAttribute("fill", "url(#logicGridSmall)");
                    bgRect.classList.remove("logicGridBg");
                }
            }
            else if (bgRect.hasAttribute("fill")) {
                bgRect.removeAttribute("fill");
                bgRect.classList.add("logicGridBg");
            }
        }
        const majorRect = svg.querySelector(":scope > .logicGridMajorLayer");
        if (majorRect) {
            const hideMajor = pxPerMinor * 5 < 6.5;
            const wantDisplay = hideMajor ? "none" : "";
            if (majorRect.style.display !== wantDisplay) {
                majorRect.style.display = wantDisplay;
            }
        }
    }
    function markCanvasNavigating() {
        svg.classList.add("isNavigating");
        wheelZoomActiveUntil = performance.now() + 140;
        if (navIdleTimer != null)
            window.clearTimeout(navIdleTimer);
        navIdleTimer = window.setTimeout(() => {
            navIdleTimer = null;
            if (!panState) {
                svg.classList.remove("isNavigating");
            }
        }, 150);
    }
    function applyViewportTransform() {
        svg.setAttribute("viewBox", `${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`);
        syncGridLod();
        const zoomPct = Math.round((1400 / viewport.width) * 100);
        hudZoomValue.textContent = `${zoomPct}%`;
        const circuit = currentCircuit();
        if (circuit) {
            statusRight.textContent = formatStatusRightText(circuit);
        }
    }
    function scheduleViewportTransform() {
        if (viewportFramePending)
            return;
        viewportFramePending = true;
        window.requestAnimationFrame(() => {
            viewportFramePending = false;
            applyViewportTransform();
        });
    }
    function onCanvasWheel(event) {
        event.preventDefault();
        event.stopPropagation();
        markCanvasNavigating();
        const rect = svg.getBoundingClientRect();
        const scaleX = viewport.width / Math.max(1, rect.width);
        const scaleY = viewport.height / Math.max(1, rect.height);
        // Trackpad horizontal/diagonal pan or Shift+wheel pan.
        if ((!event.ctrlKey && Math.abs(event.deltaX) > 0.5 && Math.abs(event.deltaX) >= Math.abs(event.deltaY) * 0.5) ||
            (event.shiftKey && !event.ctrlKey)) {
            const dx = event.shiftKey && Math.abs(event.deltaX) < 0.5 ? event.deltaY : event.deltaX;
            const dy = event.shiftKey && Math.abs(event.deltaX) < 0.5 ? 0 : event.deltaY;
            viewport.x += dx * scaleX;
            viewport.y += dy * scaleY;
            scheduleViewportTransform();
            return;
        }
        // Smooth zoom anchored on the cursor with zero DOM rebuild.
        const worldBefore = screenToWorld(event.clientX, event.clientY);
        const factor = Math.exp(clamp(event.deltaY, -120, 120) * 0.0022);
        const nextWidth = clamp(viewport.width * factor, 90, 16000);
        const nextHeight = nextWidth * (viewport.height / viewport.width);
        const rx = (event.clientX - rect.left) / Math.max(1, rect.width);
        const ry = (event.clientY - rect.top) / Math.max(1, rect.height);
        viewport.width = nextWidth;
        viewport.height = nextHeight;
        viewport.x = worldBefore.x - rx * nextWidth;
        viewport.y = worldBefore.y - ry * nextHeight;
        scheduleViewportTransform();
    }
    function onCanvasDoubleClick(event) {
        const target = event.target;
        const noteNode = target.closest("[data-note-id]");
        if (noteNode?.dataset.noteId) {
            event.preventDefault();
            event.stopPropagation();
            const note = (currentCircuit().notes ?? []).find((n) => n.id === noteNode.dataset.noteId);
            if (note)
                openEditTextNoteDialog(note);
            return;
        }
        const wireFlagNode = target.closest("[data-wire-net-flag]");
        if (wireFlagNode?.dataset.wireNetFlag) {
            event.preventDefault();
            event.stopPropagation();
            const wire = currentCircuit().wires.find((w) => w.id === wireFlagNode.dataset.wireNetFlag);
            if (wire)
                openWireNetNameDialog(wire);
            return;
        }
        const wireNode = target.closest("[data-wire-id]");
        if (wireNode) {
            event.preventDefault();
            event.stopPropagation();
            selectWire(String(wireNode.dataset.wireId), false);
            const wire = currentCircuit().wires.find((item) => item.id === selectedWireId);
            if (wire)
                openWireColorMenu(wire, event.clientX, event.clientY);
            syncSelectionDom();
            renderProperties();
            updateStatus();
            return;
        }
        if (target.closest("[data-momentary-press], [data-logic-toggle], [data-dip-bit]"))
            return;
        const componentNode = target.closest("[data-component-id]");
        if (!componentNode)
            return;
        const component = currentCircuit().components.find((item) => item.id === componentNode.dataset.componentId);
        if (!component)
            return;
        if (TOGGLE_ON_CLICK_KINDS.has(component.kind) ||
            component.kind === "A_PUSH_BUTTON" ||
            component.kind === "BUTTON" ||
            component.kind === "DIP4") {
            return;
        }
        openComponentDoubleAction(component, event);
    }
    function openComponentDoubleAction(component, event) {
        if (component && openBenchInstrumentForComponent(component)) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (component?.kind === "A_OSCILLOSCOPE_2CH") {
            event.preventDefault();
            event.stopPropagation();
            openFullOscilloscopeDialog(component);
        }
        else if (component && isVariableAnalogComponent(component.kind)) {
            event.preventDefault();
            event.stopPropagation();
            openVariableAnalogDialog(component);
        }
        else if (component?.kind === "CUSTOM" && component.subcircuitId) {
            event.preventDefault();
            event.stopPropagation();
            enterCircuit(component.subcircuitId);
        }
        else if (component && EDITABLE_BUILTIN_KINDS.has(component.kind)) {
            event.preventDefault();
            event.stopPropagation();
            snapshot();
            const circuitId = expandBuiltinComponent(project, currentCircuitId, component.id);
            if (circuitId) {
                persistProject();
                renderAll();
                enterCircuit(circuitId);
            }
        }
        else if (component) {
            event.preventDefault();
            event.stopPropagation();
            openComponentPropertiesDialog(component);
        }
    }
    function openWireColorMenu(wire, clientX, clientY) {
        closeWireColorPopover();
        wireColorPopover = colorPopover;
        colorPopover.innerHTML = "";
        colorPopover.classList.remove("hidden");
        colorPopover.style.left = `${Math.min(clientX, window.innerWidth - 230)}px`;
        colorPopover.style.top = `${Math.min(clientY, window.innerHeight - 118)}px`;
        const title = div("logicWireColorTitle");
        title.textContent = "Колір дроту";
        const circuitForColor = currentCircuit();
        const colorWireNets = computeWireNetIds(circuitForColor);
        const colorNetPalette = assignDistinctNetWireColors(circuitForColor, colorWireNets, theme === "dark");
        const initialWireStroke = resolveRoutedWireStrokeColor(wire, colorWireNets, colorNetPalette) ?? "#1f2832";
        const input = document.createElement("input");
        input.type = "color";
        input.value = normalizeWireColor(wire.color) ?? (normalizeWireColor(initialWireStroke) ?? "#1f2832");
        input.title = "Виберіть колір вузла. Вікно не закривається під час перетягування маркера.";
        const presets = div("logicWireColorPresets");
        ["#1f2832", "#2c7fd4", "#2f9e5b", "#d74242", "#8a55c5", "#d17a22"].forEach((color) => {
            const preset = textButton("", "logicWireColorPreset");
            preset.style.background = color;
            preset.title = color;
            preset.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                beginColorEdit();
                input.value = color;
                applyNetWireColor(wire, color);
                netColorCache = null;
                persistProject();
                updateCanvasDynamicDom();
            });
            presets.appendChild(preset);
        });
        const actions = div("logicWireColorActions");
        const reset = textButton("Авто", "logicSecondaryButton");
        const done = textButton("Готово", "logicPrimaryButton");
        actions.append(reset, done);
        colorPopover.append(title, input, presets, actions);
        let colorEditStarted = false;
        const beginColorEdit = () => {
            if (colorEditStarted)
                return;
            colorEditStarted = true;
            snapshot();
        };
        input.addEventListener("input", () => {
            beginColorEdit();
            applyNetWireColor(wire, input.value);
            netColorCache = null;
            persistProject();
            updateCanvasDynamicDom();
        });
        reset.addEventListener("click", (event) => {
            event.stopPropagation();
            beginColorEdit();
            applyNetWireColor(wire, undefined);
            stabilizeCircuitNetWireColors(currentCircuit());
            netColorCache = null;
            persistProject();
            closeWireColorPopover();
            updateCanvasDynamicDom();
            renderProperties();
        });
        done.addEventListener("click", (event) => {
            event.stopPropagation();
            closeWireColorPopover();
            netColorCache = null;
            updateCanvasDynamicDom();
            renderProperties();
            updateStatus();
        });
        window.setTimeout(() => input.focus(), 0);
    }
    function openVariableAnalogDialog(component) {
        const definition = getAnalogDefinition(component.kind);
        if (!definition?.primaryParameter)
            return;
        const control = definition.controls?.find((item) => item.key === definition.primaryParameter);
        const unit = cleanEngineeringLabel(control?.unit ?? "");
        const wrap = div("logicVariableDialog");
        const nominalRow = div("logicVariableRow");
        const nominalLabel = document.createElement("label");
        nominalLabel.textContent = `${variableParameterLabel(component.kind)}:`;
        const nominalInput = document.createElement("input");
        nominalInput.value = engineeringInputValue(Number(component.props[definition.primaryParameter] ?? definition.defaultParameters[definition.primaryParameter] ?? 0));
        const unitLabel = document.createElement("span");
        unitLabel.textContent = unit;
        nominalRow.append(nominalLabel, nominalInput, unitLabel);
        const nominalError = div("logicFieldError hidden");
        const keyRow = div("logicVariableRow");
        const keyLabel = document.createElement("label");
        keyLabel.textContent = "Key:";
        const keyInput = document.createElement("input");
        keyInput.value = String(component.props.key ?? component.props.hotkey ?? "A");
        keyRow.append(keyLabel, keyInput, document.createElement("span"));
        const incrementRow = div("logicVariableRow");
        const incrementLabel = document.createElement("label");
        incrementLabel.textContent = "Increment:";
        const incrementInput = document.createElement("input");
        incrementInput.type = "number";
        incrementInput.min = "0";
        incrementInput.max = "100";
        incrementInput.step = "1";
        incrementInput.value = String(Number(component.props.tolerancePercent ?? component.props.tolerance ?? 20));
        const percentLabel = document.createElement("span");
        percentLabel.textContent = "%";
        incrementRow.append(incrementLabel, incrementInput, percentLabel);
        wrap.append(nominalRow, nominalError, keyRow, incrementRow);
        const apply = () => {
            const parsed = parseEngineeringValue(nominalInput.value, {
                min: control?.min ?? 1e-15,
                max: control?.max,
                unit: control?.unit,
                allowZero: false,
                allowNegative: false,
            });
            if (parsed.value === null || parsed.error) {
                nominalInput.classList.add("invalid");
                nominalError.textContent = parsed.error ?? "Некоректне значення";
                nominalError.classList.remove("hidden");
                return;
            }
            nominalInput.classList.remove("invalid");
            nominalError.classList.add("hidden");
            snapshot();
            component.props[definition.primaryParameter] = parsed.value;
            component.props.key = (keyInput.value.trim() || "A").slice(0, 1).toUpperCase();
            component.props.tolerancePercent = Math.max(0, Math.min(100, Number(incrementInput.value) || 0));
            resetAnalogHistory(component);
            persistProject();
            closeDialog();
            refreshComponentsInPlace([component], false);
        };
        nominalInput.addEventListener("input", () => {
            nominalInput.classList.remove("invalid");
            nominalError.classList.add("hidden");
        });
        nominalInput.addEventListener("keydown", (event) => { if (event.key === "Enter")
            apply(); });
        keyInput.addEventListener("keydown", (event) => { if (event.key === "Enter")
            apply(); });
        incrementInput.addEventListener("keydown", (event) => { if (event.key === "Enter")
            apply(); });
        showCustomDialog(component.label, wrap, "OK", apply, true, false);
        nominalInput.focus();
        nominalInput.select();
    }
    function closeWireColorPopover() {
        colorPopover.classList.add("hidden");
        colorPopover.innerHTML = "";
        wireColorPopover = null;
    }
    function resolveWireConnection(aPin, bPin) {
        const aDomain = aPin.domain ?? "digital";
        const bDomain = bPin.domain ?? "digital";
        const aAnalog = aPin.direction === "passive" && aDomain !== "digital";
        const bAnalog = bPin.direction === "passive" && bDomain !== "digital";
        const aDigitalOutput = aPin.direction === "output" && aDomain === "digital";
        const bDigitalOutput = bPin.direction === "output" && bDomain === "digital";
        const aDigitalInput = aPin.direction === "input" && aDomain === "digital";
        const bDigitalInput = bPin.direction === "input" && bDomain === "digital";
        if (aAnalog && bAnalog)
            return { ok: true, swapped: false, kind: "analog" };
        if (aDigitalOutput && bDigitalInput)
            return { ok: true, swapped: false, kind: "digital" };
        if (aDigitalInput && bDigitalOutput)
            return { ok: true, swapped: true, kind: "digital" };
        if (aDigitalOutput && bAnalog)
            return { ok: true, swapped: false, kind: "digital-to-analog" };
        if (aAnalog && bDigitalOutput)
            return { ok: true, swapped: true, kind: "digital-to-analog" };
        if (aAnalog && bDigitalInput)
            return { ok: true, swapped: false, kind: "analog-to-digital" };
        if (aDigitalInput && bAnalog)
            return { ok: true, swapped: true, kind: "analog-to-digital" };
        return {
            ok: false,
            reason: "Несумісні контакти: з’єднуйте вихід із входом, аналоговий з аналоговим або змішаний перехід",
        };
    }
    function handlePinClick(endpoint, requestedMode = "wire") {
        const component = currentCircuit().components.find((item) => item.id === endpoint.componentId);
        if (!component)
            return;
        const pin = getComponentPins(component, project).find((item) => item.id === endpoint.pinId);
        if (!pin)
            return;
        if (!pendingWire) {
            startConnection(endpoint, requestedMode);
            return;
        }
        const sourceComponent = currentCircuit().components.find((item) => item.id === pendingWire.componentId);
        const sourcePin = sourceComponent ? getComponentPins(sourceComponent, project).find((item) => item.id === pendingWire.pinId) : undefined;
        if (!sourceComponent || !sourcePin) {
            cancelPendingConnection();
            return;
        }
        if (sameEndpoint(pendingWire, endpoint)) {
            cancelPendingConnection();
            flashStatus("Побудову з’єднання скасовано");
            return;
        }
        // A route may be started from any pin; the stored wire is always oriented
        // from the driving pin to the driven pin (matching logicCircuit.ts rules).
        const compat = resolveWireConnection(sourcePin, pin);
        if (!compat.ok) {
            flashStatus(compat.reason);
            return;
        }
        const fromEndpoint = compat.swapped ? { ...endpoint } : { ...pendingWire };
        const toEndpoint = compat.swapped ? { ...pendingWire } : { ...endpoint };
        const analogConnection = compat.kind === "analog";
        const mode = pendingWireMode;
        const duplicate = currentCircuit().wires.some((wire) => (wire.mode ?? "wire") === mode && endpointsMatch(wire, fromEndpoint, toEndpoint, analogConnection));
        if (mode === "air" && routedEndpointsConnected(fromEndpoint, toEndpoint)) {
            cancelPendingConnection();
            flashStatus("Ці контакти вже з’єднані прокладеним дротом");
            return;
        }
        if (!duplicate) {
            snapshot();
            const fromComponent = currentCircuit().components.find((item) => item.id === fromEndpoint.componentId);
            const toComponent = currentCircuit().components.find((item) => item.id === toEndpoint.componentId);
            if (mode === "wire") {
                currentCircuit().wires = currentCircuit().wires.filter((wire) => !(wire.mode === "air" && endpointsMatch(wire, fromEndpoint, toEndpoint, true)));
            }
            let resolvedBendPoints;
            if (mode === "wire" && pendingBends.length === 0 && snapApproachBends && snapApproachBends.length > 0) {
                pendingBends = snapApproachBends.map((p) => ({ x: p.x, y: p.y }));
            }
            if (mode === "wire") {
                if (pendingBends.length > 0) {
                    const drawFromPos = getPinPosition(sourceComponent, pendingWire.pinId, project);
                    const drawToPos = getPinPosition(component, endpoint.pinId, project);
                    const adjustedBends = alignManualBendsToPins(drawFromPos, pendingBends, drawToPos, effectiveWireGrid());
                    const drawnPoly = orthogonalRoutePoints(drawFromPos, adjustedBends, drawToPos);
                    const orientedPoly = compat.swapped ? [...drawnPoly].reverse() : drawnPoly;
                    const corners = routeCornerHandles(orientedPoly);
                    if (corners.length > 0) {
                        resolvedBendPoints = corners;
                    }
                    else {
                        const fromPos = getPinPosition(fromComponent, fromEndpoint.pinId, project);
                        const toPos = getPinPosition(toComponent, toEndpoint.pinId, project);
                        resolvedBendPoints = [{ x: (fromPos.x + toPos.x) / 2, y: (fromPos.y + toPos.y) / 2 }];
                    }
                }
                else {
                    resolvedBendPoints = routeWireComponentEndpoints(fromComponent, fromEndpoint.pinId, toComponent, toEndpoint.pinId);
                }
            }
            if (mode === "wire") {
                stabilizeCircuitNetWireColors(currentCircuit());
            }
            const usedWireIds = new Set(currentCircuit().wires.map((item) => item.id));
            currentCircuit().wires.push({
                id: createStableId("wire", usedWireIds),
                from: fromEndpoint,
                to: { ...toEndpoint },
                mode,
                netName: mode === "air" ? nextNetName() : undefined,
                bendPoints: resolvedBendPoints,
            });
            if (mode === "wire")
                pruneSatisfiedAirwires();
            if (mode === "wire")
                stabilizeCircuitNetWireColors(currentCircuit());
            persistProject();
            if (mode === "wire") {
                svg.querySelectorAll(`.logicPin[data-component-id="${fromEndpoint.componentId}"][data-pin="${fromEndpoint.pinId}"], .logicPin[data-component-id="${toEndpoint.componentId}"][data-pin="${toEndpoint.pinId}"]`).forEach((c) => {
                    c.classList.add("connected");
                    c.classList.remove("unconnected");
                });
            }
        }
        cancelPendingConnection();
        evaluation = evaluateCurrent();
        refreshWireLayerDom();
        syncSelectionDom();
        updateCanvasDynamicDom();
        renderProperties();
        spreadsheetDock.refresh();
        winMgr.updateAll();
        updateStatus();
    }
    function startConnection(endpoint, mode) {
        const component = findComponentFast(endpoint.componentId);
        const pin = component ? getComponentPins(component, project).find((item) => item.id === endpoint.pinId) : undefined;
        if (!component || !pin)
            return;
        clearSelection();
        pendingWire = { ...endpoint };
        pendingWireMode = mode;
        pendingBends = [];
        pendingBendUndo = [];
        lastFreePreviewPoints = null;
        snapApproachBends = null;
        tool = "wire";
        svg.classList.add("wireMode");
        wireCursor = getPinPosition(component, endpoint.pinId, project);
        flashStatus(mode === "air"
            ? tr("Connection line: виберіть другий сумісний контакт (Esc — скасувати)", "Connection line: select second compatible pin (Esc — cancel)")
            : tr("Дріт: клік по контакту завершує, клік по порожньому полю додає згин (Esc — скасувати)", "Wire: click a pin to connect, click empty sheet to add bend (Esc — cancel)"));
        syncSelectionDom();
        const symScale = getCircuitSymbolScale(project, currentCircuitId);
        const pinScale = symScale < 1 ? Math.max(0.75, symScale) : 1;
        const activeCircle = svg.querySelector(`.logicPin[data-component-id="${endpoint.componentId}"][data-pin="${endpoint.pinId}"]`);
        if (activeCircle) {
            activeCircle.setAttribute("r", String(Number((3.4 * pinScale).toFixed(2))));
        }
        wirePreviewPath?.remove();
        const wireLayer = svg.querySelector(".logicWireLayer");
        if (wireLayer && wireCursor) {
            const previewState = buildPendingWirePreviewState(component, wireCursor);
            const preview = svgElement("path", { d: previewState.d, class: `logicWirePreview${pendingWireMode === "air" ? " air" : ""}` });
            wirePreviewPath = preview;
            wireLayer.appendChild(preview);
            if (previewState.touchPoint)
                syncTouchIndicatorDots([previewState.touchPoint]);
        }
        else {
            renderCanvas();
        }
        updateStatus();
    }
    function cancelPendingConnection() {
        if (pendingWire) {
            const prevCircle = svg.querySelector(`.logicPin[data-component-id="${pendingWire.componentId}"][data-pin="${pendingWire.pinId}"]`);
            if (prevCircle && !prevCircle.classList.contains("net-highlighted")) {
                prevCircle.setAttribute("r", "0");
            }
        }
        wirePreviewPath?.remove();
        pendingWire = null;
        pendingWireMode = "wire";
        pendingBends = [];
        pendingBendUndo = [];
        wirePreviewPath = null;
        wireCursor = null;
        clearHoveredPin();
        syncTouchIndicatorDots([]);
        tool = "select";
        svg.classList.remove("wireMode");
    }
    function updateInUseSelect() {
        const previous = inUseSelect.value;
        inUseSelect.innerHTML = "";
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "-- У схемі --";
        inUseSelect.appendChild(placeholder);
        for (const component of currentCircuit().components) {
            const option = document.createElement("option");
            option.value = component.id;
            option.textContent = component.label;
            inUseSelect.appendChild(option);
        }
        if (selectedId && currentCircuit().components.some((item) => item.id === selectedId))
            inUseSelect.value = selectedId;
        else if (previous && currentCircuit().components.some((item) => item.id === previous))
            inUseSelect.value = previous;
    }
    function renderAll() {
        perfMeasure("renderAll (все)", renderAllImpl);
    }
    function renderAllImpl() {
        evaluation = evaluateCurrent();
        const curFmt = currentCircuit().sheetFormat ?? "A3";
        if (sheetFormatSelect.value !== curFmt)
            sheetFormatSelect.value = curFmt;
        const curScale = String(getCircuitSymbolScale(project, currentCircuitId));
        if (scaleSelect.value !== curScale)
            scaleSelect.value = curScale;
        syncSimPodUi();
        renderBreadcrumb();
        renderCanvas();
        renderProperties();
        renderQuickSliderBar();
        updateInUseSelect();
        updateToolbarState();
        syncHeaderState();
        updateStatus();
        buildLibraryPanel();
        spreadsheetDock.refresh();
        winMgr.updateAll();
    }
    function renderBreadcrumb() {
        breadcrumb.innerHTML = "";
        const path = circuitPath(currentCircuitId);
        breadcrumb.classList.toggle("hidden", path.length <= 1);
        path.forEach((circuit, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = circuit.name;
            button.className = index === path.length - 1 ? "active" : "";
            button.addEventListener("click", () => enterCircuit(circuit.id));
            breadcrumb.appendChild(button);
            if (index < path.length - 1) {
                const sep = document.createElement("span");
                sep.textContent = "›";
                breadcrumb.appendChild(sep);
            }
        });
    }
    function populateWireLayer(wireLayer, highlightedWireIdsOverride, hasActiveHighlightOverride) {
        return perfMeasure("populateWireLayer (дроти)", () => populateWireLayerImpl(wireLayer, highlightedWireIdsOverride, hasActiveHighlightOverride));
    }
    function populateWireLayerImpl(wireLayer, highlightedWireIdsOverride, hasActiveHighlightOverride) {
        const circuit = currentCircuit();
        let highlightedWireIds = highlightedWireIdsOverride;
        let hasActiveHighlight = hasActiveHighlightOverride;
        if (!highlightedWireIds) {
            if (highlightedNetId) {
                const nets = extractCircuitNets(project, currentCircuitId, evaluation);
                const activeNet = nets.find((n) => n.netId === highlightedNetId);
                highlightedWireIds = new Set(activeNet?.wireIds ?? []);
                hasActiveHighlight = Boolean(activeNet);
            }
            else {
                highlightedWireIds = new Set();
                hasActiveHighlight = false;
            }
        }
        const connectedPinKeys = new Set();
        const wireNetIds = computeWireNetIds(circuit);
        const netColors = assignDistinctNetWireColors(circuit, wireNetIds, theme === "dark");
        const routedWires = circuit.wires.filter((item) => item.mode !== "air");
        const routedWireGeometry = [];
        const routedWirePoints = new Map();
        for (const wire of routedWires) {
            if (!isFreeWireEndpoint(wire.from))
                connectedPinKeys.add(`${wire.from.componentId}:${wire.from.pinId}`);
            if (!isFreeWireEndpoint(wire.to))
                connectedPinKeys.add(`${wire.to.componentId}:${wire.to.pinId}`);
            const from = resolveWireEndpointPosition(circuit, wire.from);
            const to = resolveWireEndpointPosition(circuit, wire.to);
            if (!from || !to)
                continue;
            const fromComponent = findComponentFast(wire.from.componentId);
            const toComponent = findComponentFast(wire.to.componentId);
            const handles = Array.isArray(wire.bendPoints) && wire.bendPoints.length
                ? wire.bendPoints.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
                : fromComponent && toComponent
                    ? routeWireComponentEndpoints(fromComponent, wire.from.pinId, toComponent, wire.to.pinId, wire.id)
                    : defaultWireBendPoints(from, to, effectiveWireGrid());
            if (!wire.bendPoints?.length && handles.length) {
                // Freeze the auto-route once so later renders never re-run the expensive router.
                const frozen = handles.map((p) => ({ x: p.x, y: p.y }));
                autoAssignedBends.add(frozen);
                wire.bendPoints = frozen;
            }
            const points = orthogonalRoutePoints(from, handles, to);
            routedWirePoints.set(wire.id, points);
            routedWireGeometry.push({
                id: wire.id,
                netId: wireNetIds.get(wire.id) ?? wire.id,
                points,
            });
        }
        const { crossingsByWire, junctions } = detectWireCrossingsAndJunctions(routedWireGeometry);
        const floatingWireIdSet = floatingPaste ? new Set(floatingPaste.wireIds) : null;
        const floatingNetIds = floatingWireIdSet ? new Set() : null;
        if (floatingWireIdSet && floatingNetIds) {
            for (const rw of routedWireGeometry) {
                if (floatingWireIdSet.has(rw.id))
                    floatingNetIds.add(rw.netId);
            }
        }
        for (const wire of circuit.wires.filter((item) => item.mode === "air"))
            wireLayer.appendChild(renderWire(wire));
        for (const wire of routedWires) {
            const pts = routedWirePoints.get(wire.id);
            const strokeColor = resolveRoutedWireStrokeColor(wire, wireNetIds, netColors);
            const wg = renderWire(wire, crossingsByWire.get(wire.id) ?? [], pts, strokeColor);
            if (highlightedWireIds.has(wire.id))
                wg.classList.add("net-highlighted");
            wireLayer.appendChild(wg);
            if (wire.netName && wire.netName.trim() && pts && pts.length >= 2) {
                const flagSvg = renderWireNetFlagSvg(wire, pts, highlightedWireIds.has(wire.id));
                if (floatingWireIdSet?.has(wire.id))
                    flagSvg.setAttribute("data-floating-paste", "1");
                wireLayer.appendChild(flagSvg);
            }
        }
        for (const dot of junctions) {
            const isHighlightedJunction = Boolean(hasActiveHighlight && routedWireGeometry.some((rw) => rw.netId === dot.netId && highlightedWireIds.has(rw.id)));
            const junctionNetColor = netColors.get(dot.netId);
            const dotEl = svgElement("circle", {
                cx: dot.x,
                cy: dot.y,
                r: 3.4,
                class: `logicJunctionDot${isHighlightedJunction ? " net-highlighted" : ""}`,
                "data-net-id": dot.netId,
            });
            if (floatingNetIds?.has(dot.netId)) {
                dotEl.setAttribute("data-floating-paste", "1");
            }
            if (!isHighlightedJunction && junctionNetColor) {
                dotEl.setAttribute("style", `fill: ${junctionNetColor}`);
            }
            wireLayer.appendChild(dotEl);
        }
        let initialTouchPoints = [];
        if (pendingWire && wireCursor) {
            const source = circuit.components.find((item) => item.id === pendingWire.componentId);
            if (source) {
                const previewState = buildPendingWirePreviewState(source, wireCursor);
                const preview = svgElement("path", { d: previewState.d, class: `logicWirePreview${pendingWireMode === "air" ? " air" : ""}` });
                wirePreviewPath = preview;
                wireLayer.appendChild(preview);
                if (previewState.touchPoint)
                    initialTouchPoints = [previewState.touchPoint];
            }
        }
        else {
            wirePreviewPath = null;
        }
        return { connectedPinKeys, initialTouchPoints };
    }
    function refreshWireLayerDom() {
        perfMeasure("refreshWireLayerDom", refreshWireLayerDomImpl);
    }
    function refreshWireLayerDomImpl() {
        const existing = svg.querySelector(".logicWireLayer");
        if (!existing) {
            renderCanvas();
            return;
        }
        wireStructureVersion += 1;
        existing.innerHTML = "";
        populateWireLayer(existing);
    }
    function applyUprightText(node, component, x, y) {
        const rot = component.rotation ?? 0;
        if (rot !== 0) {
            node.setAttribute("transform", `rotate(${-rot} ${x} ${y})`);
        }
        return node;
    }
    function renderCanvas() {
        perfMeasure("renderCanvas (повний рендер)", renderCanvasImpl);
    }
    function renderCanvasImpl() {
        wireStructureVersion += 1;
        const circuit = currentCircuit();
        const isLargeCircuit = circuit.components.length >= 60;
        svg.classList.toggle("largeCircuit", isLargeCircuit);
        svg.setAttribute("viewBox", `${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`);
        svg.innerHTML = "";
        const patStep = gridStep <= 1 ? 10 : gridStep;
        const majorStep = patStep * 5;
        const dotRadius = patStep <= 5 ? "0.5" : patStep <= 10 ? "0.65" : "0.8";
        const majorRadius = patStep <= 5 ? "0.95" : patStep <= 10 ? "1.15" : "1.35";
        const defs = svgElement("defs");
        defs.innerHTML = `${showGrid ? `
      <pattern id="logicGridSmall" width="${patStep}" height="${patStep}" patternUnits="userSpaceOnUse"><rect width="${patStep}" height="${patStep}" class="logicGridBg"/><circle cx="0" cy="0" r="${dotRadius}" class="logicGridDot"/><circle cx="${patStep}" cy="0" r="${dotRadius}" class="logicGridDot"/><circle cx="0" cy="${patStep}" r="${dotRadius}" class="logicGridDot"/><circle cx="${patStep}" cy="${patStep}" r="${dotRadius}" class="logicGridDot"/></pattern>
      <pattern id="logicGridMajor" width="${majorStep}" height="${majorStep}" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="${majorRadius}" class="logicGridDot logicGridMajorDot"/><circle cx="${majorStep}" cy="0" r="${majorRadius}" class="logicGridDot logicGridMajorDot"/><circle cx="0" cy="${majorStep}" r="${majorRadius}" class="logicGridDot logicGridMajorDot"/><circle cx="${majorStep}" cy="${majorStep}" r="${majorRadius}" class="logicGridDot logicGridMajorDot"/></pattern>` : ""}
      ${isLargeCircuit ? "" : `<filter id="logicShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".18"/></filter>`}
    `;
        svg.appendChild(defs);
        const background = svgElement("rect", {
            x: -50000,
            y: -50000,
            width: 100000,
            height: 100000,
            ...(showGrid ? { fill: "url(#logicGridSmall)" } : {}),
            class: showGrid ? "logicCanvasBackground" : "logicCanvasBackground logicGridBg",
        });
        svg.appendChild(background);
        if (showGrid) {
            svg.appendChild(svgElement("rect", {
                x: -50000,
                y: -50000,
                width: 100000,
                height: 100000,
                fill: "url(#logicGridMajor)",
                class: "logicGridMajorLayer",
                "pointer-events": "none",
            }));
            syncGridLod();
        }
        const circuitNets = extractCircuitNets(project, currentCircuitId, evaluation);
        const activeHighlightNet = highlightedNetId ? circuitNets.find((n) => n.netId === highlightedNetId) : undefined;
        const highlightedWireIds = new Set(activeHighlightNet?.wireIds ?? []);
        const highlightedPinKeys = new Set(activeHighlightNet?.pinKeys ?? []);
        if (showSheetFrame) {
            let contentBounds = null;
            if (circuit.components.length > 0 || (circuit.notes && circuit.notes.length > 0)) {
                let minX = Infinity;
                let minY = Infinity;
                let maxX = -Infinity;
                let maxY = -Infinity;
                for (const comp of circuit.components) {
                    const b = getComponentBounds(comp, project);
                    minX = Math.min(minX, b.x);
                    minY = Math.min(minY, b.y);
                    maxX = Math.max(maxX, b.x + b.width);
                    maxY = Math.max(maxY, b.y + b.height);
                }
                for (const note of circuit.notes ?? []) {
                    minX = Math.min(minX, note.x);
                    minY = Math.min(minY, note.y);
                    maxX = Math.max(maxX, note.x + 160);
                    maxY = Math.max(maxY, note.y + 36);
                }
                if (Number.isFinite(minX)) {
                    contentBounds = { minX, minY, maxX, maxY };
                }
            }
            const allCircuitIds = Object.keys(project.circuits);
            const sheetIdx = Math.max(1, allCircuitIds.indexOf(currentCircuitId) + 1);
            const activeSheetFormat = circuit.sheetFormat ?? "A3";
            const sheetSpec = SHEET_FORMATS?.[activeSheetFormat] ?? SHEET_FALLBACK_MM[activeSheetFormat];
            const sheetFrameOpts = {
                projectName: project.name,
                circuitName: circuit.name,
                sheetFormat: activeSheetFormat,
                lang: getEditorLang(),
                minWidth: sheetSpec.widthUnits,
                minHeight: sheetSpec.heightUnits,
                sheetIndex: sheetIdx,
                sheetTotal: Math.max(1, allCircuitIds.length),
                componentCount: circuit.components.length,
                netCount: circuitNets.length,
                integrationLabel: integrationMethod === "trapezoidal" ? "TRAP (LC)" : "B.EULER",
                contentBounds,
                onEditTitle: openSheetTitleDialog,
            };
            svg.appendChild(renderMultisimSheetFrameSvg(sheetFrameOpts));
        }
        const wireLayer = svgElement("g", { class: "logicWireLayer" });
        let { connectedPinKeys, initialTouchPoints } = populateWireLayer(wireLayer, highlightedWireIds, Boolean(activeHighlightNet));
        svg.appendChild(wireLayer);
        const componentLayer = svgElement("g", { class: "logicComponentLayer" });
        for (const component of circuit.components) {
            componentLayer.appendChild(renderComponent(component, connectedPinKeys, highlightedPinKeys));
        }
        if (isComponentTool(tool) && wireCursor) {
            const previewPos = computePlacementPosition(tool, wireCursor, pendingPlacementRotation);
            const previewComponent = createComponent(tool, previewPos.x, previewPos.y);
            previewComponent.id = "__placement_preview";
            previewComponent.rotation = pendingPlacementRotation;
            const libTitle = COMPONENT_LIBRARY.find((item) => item.kind === tool)?.title ?? previewComponent.label;
            previewComponent.label = translateComponentTitle(tool, libTitle);
            if (pendingPlacementProps)
                Object.assign(previewComponent.props, pendingPlacementProps);
            const previewNode = renderComponent(previewComponent, connectedPinKeys);
            previewNode.classList.add("logicPlacementPreview");
            previewNode.dataset.previewKind = String(tool);
            previewNode.dataset.previewRotation = String(pendingPlacementRotation);
            previewNode.dataset.previewProps = pendingPlacementProps ? JSON.stringify(pendingPlacementProps) : "";
            previewNode.style.pointerEvents = "none";
            componentLayer.appendChild(previewNode);
            initialTouchPoints = computeComponentTouchPoints([previewComponent], new Set(["__placement_preview"]));
        }
        svg.appendChild(componentLayer);
        if (circuit.notes && circuit.notes.length > 0) {
            const notesLayer = svgElement("g", { class: "msNotesLayer" });
            for (const note of circuit.notes) {
                notesLayer.appendChild(renderTextNoteSvg(note));
            }
            svg.appendChild(notesLayer);
        }
        const touchLayer = svgElement("g", { class: "logicTouchIndicatorLayer", "pointer-events": "none" });
        svg.appendChild(touchLayer);
        if (initialTouchPoints.length > 0) {
            syncTouchIndicatorDots(initialTouchPoints);
        }
        if (marqueeState) {
            const bounds = normalizedRect(marqueeState.start, marqueeState.current);
            marqueeRect = svgElement("rect", { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, class: "logicMarquee" });
            svg.appendChild(marqueeRect);
        }
        else {
            marqueeRect = null;
        }
        if (showDcNodeVoltages) {
            const dcOp = computeDcOperatingPoint(project, currentCircuitId, evaluation.pinValues);
            const nodeLayer = svgElement("g", { class: "logicNodeVoltageLayer" });
            for (const node of dcOp.nodes) {
                if (node.isGround)
                    continue;
                const sep = node.anchorPinKey.indexOf(":");
                if (sep <= 0)
                    continue;
                const compId = node.anchorPinKey.slice(0, sep);
                const pinId = node.anchorPinKey.slice(sep + 1);
                const anchorComp = circuit.components.find((c) => c.id === compId);
                if (!anchorComp)
                    continue;
                const pos = getPinPosition(anchorComp, pinId, project);
                const v = evaluation.analogPinVoltages?.get(node.anchorPinKey) ?? node.voltage;
                const textStr = formatSignedVoltageTag(v);
                const w = Math.max(46, textStr.length * 6.2 + 10);
                const tag = svgElement("g", {
                    class: "logicNodeVoltageTag",
                    "data-node-anchor": node.anchorPinKey,
                    transform: `translate(${pos.x} ${pos.y - 16})`,
                });
                tag.appendChild(svgElement("rect", {
                    x: (-w / 2).toFixed(1),
                    y: -9,
                    width: w.toFixed(1),
                    height: 16,
                    rx: 3,
                    ry: 3,
                }));
                const label = svgElement("text", { x: 0, y: 2.5, "text-anchor": "middle" });
                label.textContent = textStr;
                tag.appendChild(label);
                nodeLayer.appendChild(tag);
            }
            svg.appendChild(nodeLayer);
        }
        svg.classList.toggle("compactDetails", compactDetails);
        emptyHint.classList.add("hidden");
        hudZoomValue.textContent = `${Math.round((1400 / viewport.width) * 100)}%`;
    }
    function renderWire(wire, crossings = [], precomputedPoints, resolvedStrokeColor) {
        const circuit = currentCircuit();
        const isAir = wire.mode === "air";
        const selected = !isAir && selectedWireIds.has(wire.id);
        const group = svgElement("g", {
            class: `logicWireGroup${isAir ? " air" : ""}${selected ? " selected" : ""}`,
            "data-wire-id": wire.id,
        });
        const from = resolveWireEndpointPosition(circuit, wire.from);
        const to = resolveWireEndpointPosition(circuit, wire.to);
        if (!from || !to)
            return group;
        if (isAir) {
            if (!showAirwires || isAirwireSatisfied(wire))
                group.setAttribute("display", "none");
            const path = svgElement("path", { d: straightPath(from, to), class: "logicAirwire" });
            group.appendChild(path);
            const name = wire.netName || "NET";
            group.appendChild(renderConnectionLabel(from, to, name, true));
            group.appendChild(renderConnectionLabel(to, from, name, false));
            return group;
        }
        const route = precomputedPoints
            ? {
                path: crossings.length ? buildOrthogonalPathWithHops(precomputedPoints, crossings, 5) : orthogonalPathFromPoints(precomputedPoints),
                handles: routeCornerHandles(precomputedPoints),
            }
            : wireRoute(wire, from, to, crossings);
        const conflict = wireHasConflict(wire);
        const hit = svgElement("path", { d: route.path, class: "logicWireHit", "data-wire-id": wire.id });
        const path = svgElement("path", { d: route.path, class: `logicWire${conflict ? " conflict" : ""}`, "data-wire-id": wire.id });
        const stroke = conflict ? "#d74242" : (resolvedStrokeColor ?? normalizeWireColor(wire.color) ?? null);
        if (stroke)
            path.setAttribute("style", `stroke: ${stroke}`);
        group.append(hit, path);
        if (selected) {
            route.handles.forEach((point, index) => {
                group.appendChild(svgElement("rect", {
                    x: point.x - 2.5,
                    y: point.y - 2.5,
                    width: 5,
                    height: 5,
                    rx: 0.75,
                    class: "logicWireBendHandle",
                    "data-wire-id": wire.id,
                    "data-wire-bend-index": index,
                }));
            });
        }
        return group;
    }
    function renderConnectionLabel(point, other, name, first) {
        const dx = other.x - point.x;
        const dy = other.y - point.y;
        const horizontal = Math.abs(dx) >= Math.abs(dy);
        const x = point.x + (horizontal ? (dx >= 0 ? 10 : -10) : (first ? 8 : -8));
        const y = point.y + (horizontal ? -7 : (dy >= 0 ? 14 : -10));
        const label = svgElement("text", {
            x,
            y,
            class: "logicAirwireLabel",
            "text-anchor": horizontal ? (dx >= 0 ? "start" : "end") : "middle",
        });
        label.textContent = name;
        return label;
    }
    function renderComponent(component, connectedPinKeys, highlightedPinKeys) {
        const baseSize = getComponentBaseSize(component, project);
        const size = getComponentSize(component, project);
        const symScale = getCircuitSymbolScale(project, currentCircuitId);
        const outOfRangeClass = component.kind === "A_ADUC_ADC_IN" && component.state.outOfRange === true ? " logicAducAdcOutOfRange" : "";
        const group = svgElement("g", {
            class: `logicComponent kind-${component.kind.toLowerCase()}${selectedIds.has(component.id) ? " selected" : ""}${outOfRangeClass}`,
            transform: `translate(${component.x} ${component.y}) rotate(${component.rotation ?? 0} ${size.width / 2} ${size.height / 2})`,
            "data-component-id": component.id,
        });
        const hitbox = componentHitboxBounds(component, size);
        group.appendChild(svgElement("rect", {
            x: hitbox.x,
            y: hitbox.y,
            width: hitbox.width,
            height: hitbox.height,
            rx: 6,
            fill: "transparent",
            stroke: "none",
            opacity: "0",
            "pointer-events": "all",
            class: "logicComponentHitbox",
            "data-component-id": component.id,
        }));
        if (selectedIds.has(component.id)) {
            const selPad = 4 * symScale;
            group.appendChild(svgElement("rect", {
                x: hitbox.x - selPad,
                y: hitbox.y - selPad,
                width: hitbox.width + selPad * 2,
                height: hitbox.height + selPad * 2,
                class: "logicSelectionBox",
                "pointer-events": "none",
            }));
        }
        const bodyGroup = symScale === 1
            ? group
            : svgElement("g", { class: "logicSymbolScaleWrap", transform: `scale(${symScale})` });
        if (isAnalogKind(component.kind))
            renderAnalogBody(bodyGroup, component, baseSize);
        else if (component.kind === "LOGIC_ANALYZER_8CH")
            renderLogicAnalyzerBody(bodyGroup, component, baseSize);
        else if (component.kind === "SEVEN_SEG" || component.kind === "DECODED_7SEG")
            renderSevenSegment(bodyGroup, component, baseSize);
        else if (component.kind === "HEX_DISPLAY")
            renderHexDisplay(bodyGroup, component, baseSize);
        else if (component.kind === "LED_BAR10")
            renderLedBar10(bodyGroup, component, baseSize);
        else if (component.kind === "RGB_LED_DIGITAL")
            renderDigitalRgbLed(bodyGroup, component, baseSize);
        else if (["AND", "OR", "NAND", "NOR", "XOR", "XNOR", "NOT", "BUFFER", "TRISTATE"].includes(component.kind))
            renderGateBody(bodyGroup, component, baseSize);
        else
            renderBlockBody(bodyGroup, component, baseSize);
        if (bodyGroup !== group)
            group.appendChild(bodyGroup);
        const pins = getComponentPins(component, project);
        const passiveTwoPin = PASSIVE_TWO_PIN_KINDS.has(component.kind);
        const isGateKind = ["AND", "OR", "NAND", "NOR", "XOR", "XNOR", "NOT", "BUFFER", "TRISTATE"].includes(component.kind);
        const pinScale = symScale < 1 ? Math.max(0.75, symScale) : 1;
        for (const pin of pins) {
            const local = getPinLocalPosition(component, pin.id, project);
            const x = local.x;
            const y = local.y;
            const value = pin.direction === "passive" ? "Z" : (evaluation.pinValues.get(`${component.id}:${pin.id}`) ?? "Z");
            const analogPin = isAnalogKind(component.kind);
            const activePin = pendingWire?.componentId === component.id && pendingWire.pinId === pin.id;
            const hoverPin = hoveredPin?.componentId === component.id && hoveredPin.pinId === pin.id;
            const isConnected = connectedPinKeys ? connectedPinKeys.has(`${component.id}:${pin.id}`) : false;
            const isNetHighlighted = highlightedPinKeys ? highlightedPinKeys.has(`${component.id}:${pin.id}`) : false;
            const pinClasses = ["logicPinGroup", pin.direction];
            if (analogPin)
                pinClasses.push("analog");
            if (passiveTwoPin && !pinClasses.includes("passive"))
                pinClasses.push("passive");
            const pinGroup = svgElement("g", {
                class: pinClasses.join(" "),
                "data-pin": pin.id,
                "data-component-id": component.id,
            });
            pinGroup.appendChild(svgElement("circle", {
                cx: x,
                cy: y,
                r: Math.max(4, 4.5 * pinScale),
                fill: "transparent",
                stroke: "none",
                opacity: "0",
                "pointer-events": "all",
                class: "logicPinClickTarget",
                "data-pin": pin.id,
                "data-component-id": component.id,
            }));
            if (!analogPin && !isGateKind) {
                pinGroup.appendChild(svgElement("line", {
                    x1: x,
                    y1: y,
                    x2: x <= 2 ? 8 * symScale : size.width - 8 * symScale,
                    y2: y,
                    class: "logicPinLeg",
                    "pointer-events": "none",
                }));
            }
            const isScopeTerminal = component.kind === "A_OSCILLOSCOPE_2CH";
            if (isScopeTerminal) {
                const rightTerminal = x >= size.width - 2;
                const leadX = rightTerminal ? size.width - 8 * symScale : x;
                const leadY = rightTerminal ? y : size.height - 8 * symScale;
                pinGroup.appendChild(svgElement("line", {
                    x1: leadX,
                    y1: leadY,
                    x2: x,
                    y2: y,
                    class: "logicInstrumentTerminalLead",
                    "pointer-events": "none",
                }));
            }
            const showPinDot = activePin || hoverPin || isNetHighlighted;
            const circle = svgElement("circle", {
                cx: x,
                cy: y,
                r: showPinDot ? Number((3.4 * pinScale).toFixed(2)) : 0,
                class: `logicPin value-${value}${isConnected ? " connected" : " unconnected"}${isNetHighlighted ? " net-highlighted" : ""}${hoverPin ? (isValidWireTarget(component, pin.id) ? " wire-target" : " wire-target-invalid") : ""}`,
                "data-pin": pin.id,
                "data-component-id": component.id,
            });
            const lblOffX = (analogPin ? 10 : 12) * symScale;
            const lblOffY = (analogPin ? 5 : 8) * symScale;
            const label = svgElement("text", {
                x: analogPin
                    ? x + (x <= size.width / 2 ? lblOffX : -lblOffX)
                    : pin.direction === "input"
                        ? x + lblOffX
                        : pin.direction === "output"
                            ? x - lblOffX
                            : x + (x <= size.width / 2 ? lblOffX : -lblOffX),
                y: y - lblOffY,
                "text-anchor": analogPin ? (x <= size.width / 2 ? "start" : "end") : pin.direction === "input" ? "start" : pin.direction === "output" ? "end" : (x <= size.width / 2 ? "start" : "end"),
                class: "logicPinLabel",
                "data-pin": pin.id,
                "data-component-id": component.id,
            });
            if (symScale !== 1) {
                label.setAttribute("style", `font-size:${Math.max(6.5, 9 * symScale).toFixed(1)}px`);
            }
            label.textContent = SUPPRESS_PIN_LABEL_KINDS.has(component.kind) ? "" : pin.label;
            pinGroup.appendChild(circle);
            pinGroup.appendChild(label);
            group.appendChild(pinGroup);
        }
        return group;
    }
    function renderAducAdcBody(group, component, size) {
        const outOfRange = component.state.outOfRange === true;
        const channel = Math.max(0, Math.min(7, Math.round(Number(component.props.channel ?? 0))));
        const code = Math.max(0, Math.min(4095, Math.round(Number(component.state.adcCode ?? 0))));
        const hex = code.toString(16).toUpperCase().padStart(3, "0");
        const voltage = Number(component.state.measuredVoltage ?? 0);
        group.appendChild(svgElement("path", { d: "M0 30 H14 M50 52 V60", class: "logicAnalogSymbol" }));
        group.appendChild(svgElement("rect", {
            x: 14,
            y: 6,
            width: size.width - 20,
            height: size.height - 14,
            rx: 7,
            class: `logicAducAdcBody${outOfRange ? " logicAducAdcOutOfRange" : ""}`,
            "data-dyn": "aduc-adc-body",
            filter: "url(#logicShadow)",
        }));
        const codeText = applyUprightText(svgElement("text", {
            x: 54,
            y: 26,
            "text-anchor": "middle",
            class: "logicAducAdcCode",
            "data-dyn": "aduc-adc-code",
        }), component, 54, 26);
        codeText.textContent = `AIN${channel} 0x${hex}`;
        const voltText = applyUprightText(svgElement("text", {
            x: 54,
            y: 43,
            "text-anchor": "middle",
            class: "logicAducAdcVoltage",
            "data-dyn": "aduc-adc-voltage",
        }), component, 54, 43);
        voltText.textContent = `${compactInstrumentValue(voltage, "V")}${outOfRange ? " !" : ""}`;
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", {
            x: caption.x,
            y: caption.y,
            "text-anchor": caption.anchor,
            class: "logicComponentLabel",
        }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.append(codeText, voltText, label);
    }
    function renderWireNetFlagSvg(wire, points, highlighted) {
        let bestMid = { x: points[0].x, y: points[0].y };
        let bestLen = -1;
        for (let i = 1; i < points.length; i += 1) {
            const a = points[i - 1];
            const b = points[i];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y);
            if (segLen > bestLen) {
                bestLen = segLen;
                bestMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            }
        }
        const name = (wire.netName ?? "").trim();
        const boxW = Math.max(36, name.length * 6.4 + 14);
        const g = svgElement("g", {
            class: `msWireNetFlag${highlighted ? " net-highlighted" : ""}`,
            "data-wire-net-flag": wire.id,
            transform: `translate(${bestMid.x.toFixed(1)} ${bestMid.y.toFixed(1)})`,
        });
        g.appendChild(svgElement("line", { x1: 0, y1: 0, x2: 0, y2: -8 }));
        g.appendChild(svgElement("circle", { cx: 0, cy: 0, r: 2.3 }));
        g.appendChild(svgElement("polygon", {
            points: `${(-boxW / 2).toFixed(1)},-8 ${(-boxW / 2).toFixed(1)},-23 ${(boxW / 2 - 5).toFixed(1)},-23 ${(boxW / 2 + 2).toFixed(1)},-15.5 ${(boxW / 2 - 5).toFixed(1)},-8`,
        }));
        const txt = svgElement("text", { x: -1, y: -12.5, "text-anchor": "middle" });
        txt.textContent = name;
        g.appendChild(txt);
        return g;
    }
    function renderTextNoteSvg(note) {
        const lines = note.text.split(/\r?\n/);
        const maxChars = Math.max(8, ...lines.map((l) => l.length));
        const width = Math.max(84, maxChars * 6.8 + 18);
        const height = Math.max(26, lines.length * 15 + 12);
        const g = svgElement("g", {
            class: `msCanvasTextNote${selectedNoteId === note.id ? " selected" : ""}`,
            "data-note-id": note.id,
            transform: `translate(${note.x} ${note.y})`,
        });
        g.appendChild(svgElement("rect", { x: 0, y: 0, width, height, rx: 3, ry: 3 }));
        const textEl = svgElement("text", { x: 8, y: 16 });
        if (note.color)
            textEl.setAttribute("style", `fill:${note.color}`);
        lines.forEach((lineStr, idx) => {
            const tspan = svgElement("tspan", { x: 8, dy: idx === 0 ? 0 : 15 });
            tspan.textContent = lineStr || " ";
            textEl.appendChild(tspan);
        });
        g.appendChild(textEl);
        return g;
    }
    function renderProbeInlineBody(group, component, size) {
        const isVoltage = component.kind === "A_VOLTAGE_PROBE";
        const callout = svgElement("g", {
            class: `msProbeCallout${selectedIds.has(component.id) ? " selected" : ""}`,
        });
        if (isVoltage) {
            callout.appendChild(svgElement("circle", { cx: 0, cy: 20, r: 2.8, class: "msProbeTip" }));
            callout.appendChild(svgElement("polyline", { points: "0,20 10,20 14,16", class: "msProbeLeader" }));
            callout.appendChild(svgElement("rect", {
                x: 12,
                y: 2,
                width: Math.max(66, size.width - 14),
                height: 36,
                rx: 3,
                class: "msProbeBox logicProbeInlineBody voltage",
            }));
            const hdr = applyUprightText(svgElement("text", {
                x: 17,
                y: 13.5,
                "text-anchor": "start",
                class: "msProbeHeader",
            }), component, 17, 13.5);
            hdr.textContent = `${component.label} · V`;
            callout.appendChild(hdr);
            callout.appendChild(svgElement("line", { x1: 15, y1: 17.5, x2: Math.max(75, size.width - 5), y2: 17.5, class: "msProbeDivider" }));
            const v = Number(component.state.displayValue ?? evaluation.analogPinVoltages?.get(`${component.id}:1`) ?? 0);
            const valText = applyUprightText(svgElement("text", {
                x: 17,
                y: 31,
                "text-anchor": "start",
                class: "logicProbeInlineValue",
                "data-dyn": "probe-v",
            }), component, 17, 31);
            valText.textContent = `V = ${formatSignedVoltageTag(v)}`;
            callout.appendChild(valText);
        }
        else {
            group.appendChild(svgElement("path", { d: "M0 20 H80 M35 16 L45 20 L35 24", class: "logicAnalogSymbol" }));
            callout.appendChild(svgElement("polyline", { points: "40,20 45,7", class: "msProbeLeader" }));
            callout.appendChild(svgElement("rect", {
                x: 6,
                y: -28,
                width: 74,
                height: 35,
                rx: 3,
                class: "msProbeBox logicProbeInlineBody current",
            }));
            const hdr = applyUprightText(svgElement("text", {
                x: 11,
                y: -16.5,
                "text-anchor": "start",
                class: "msProbeHeader",
            }), component, 11, -16.5);
            hdr.textContent = `${component.label} · I`;
            callout.appendChild(hdr);
            callout.appendChild(svgElement("line", { x1: 9, y1: -12.5, x2: 77, y2: -12.5, class: "msProbeDivider" }));
            const cur = Number(component.state.displayValue ?? evaluation.analogComponentCurrents?.get(component.id) ?? 0);
            const valText = applyUprightText(svgElement("text", {
                x: 11,
                y: 0.5,
                "text-anchor": "start",
                class: "logicProbeInlineValue",
                "data-dyn": "probe-i",
            }), component, 11, 0.5);
            valText.textContent = `I = ${compactInstrumentValue(cur, "A")}`;
            callout.appendChild(valText);
        }
        group.appendChild(callout);
    }
    function renderAnalogBody(group, component, size) {
        const definition = getAnalogDefinition(component.kind);
        if (!definition)
            return;
        if (["A_VOLTMETER", "A_AMMETER", "A_FREQUENCY_METER", "A_OSCILLOSCOPE_2CH", "A_MULTIMETER", "A_FUNCTION_GEN", "A_WATTMETER", "A_BODE_PLOTTER"].includes(component.kind)) {
            renderInstrumentBody(group, component, size);
            return;
        }
        if (component.kind === "A_VOLTAGE_PROBE" || component.kind === "A_CURRENT_PROBE") {
            renderProbeInlineBody(group, component, size);
            return;
        }
        if (component.kind === "A_ADUC_ADC_IN") {
            renderAducAdcBody(group, component, size);
            return;
        }
        const symbolGroup = svgElement("g", { class: "logicAnalogSymbolGroup" });
        const switchSpec = resolveStatefulAnalogSymbol(component.kind, component.props, component.state, simulationTimeSeconds);
        for (const d of definition.paths) {
            if (switchSpec?.skipPaths.has(d))
                continue;
            symbolGroup.appendChild(svgElement("path", { d, class: "logicAnalogSymbol" }));
        }
        if (switchSpec?.prefixPath) {
            symbolGroup.appendChild(svgElement("path", { d: switchSpec.prefixPath, class: "logicAnalogSymbol" }));
        }
        if (switchSpec) {
            symbolGroup.appendChild(svgElement("path", {
                d: switchSpec.bladePath,
                class: `logicAnalogSymbol${switchSpec.brokenState ? " blown" : ""}`,
                "data-dyn": "analog-active",
            }));
            symbolGroup.appendChild(svgElement("path", {
                d: switchSpec.linkagePath ?? "",
                class: "logicAnalogSymbol logicAnalogLinkage",
                "data-dyn": "analog-linkage",
            }));
        }
        if (component.kind === "A_RGB_LED") {
            const red = Math.max(0, Math.min(1, Number(component.state.redBrightness ?? 0)));
            const green = Math.max(0, Math.min(1, Number(component.state.greenBrightness ?? 0)));
            const blue = Math.max(0, Math.min(1, Number(component.state.blueBrightness ?? 0)));
            const sum = red + green + blue;
            const rgb = `rgb(${Math.round(red * 255)},${Math.round(green * 255)},${Math.round(blue * 255)})`;
            group.appendChild(svgElement("circle", {
                cx: size.width / 2,
                cy: size.height / 2,
                r: 30,
                class: "logicAnalogRgbGlow",
                "data-dyn": "analog-glow",
                style: `--logic-indicator-color:${rgb}`,
                opacity: sum > 0.01 ? Math.min(0.75, 0.15 + sum / 4) : 0,
            }));
        }
        if (component.kind === "A_DUAL_COLOR_LED") {
            const red = Math.max(0, Math.min(1, Number(component.state.redBrightness ?? 0)));
            const green = Math.max(0, Math.min(1, Number(component.state.greenBrightness ?? 0)));
            const sum = red + green;
            const rgb = `rgb(${Math.round(red * 255)},${Math.round(green * 255)},0)`;
            group.appendChild(svgElement("circle", {
                cx: 34,
                cy: 30,
                r: 20,
                class: "logicAnalogRgbGlow",
                "data-dyn": "analog-dual-glow",
                style: `--logic-indicator-color:${rgb}`,
                opacity: sum > 0.01 ? Math.min(0.75, 0.15 + sum / 3) : 0,
            }));
        }
        if (component.kind === "A_OPTOCOUPLER") {
            group.appendChild(svgElement("circle", {
                cx: 26,
                cy: 30,
                r: 14,
                class: "logicAnalogGlow",
                "data-dyn": "analog-opto-glow",
                opacity: component.state.active === true ? 0.45 : 0,
            }));
        }
        if (["A_LED", "A_IR_LED", "A_LASER_DIODE"].includes(component.kind)) {
            const brightness = Math.max(0, Math.min(1, Number(component.state.brightness ?? 0)));
            const glowClass = component.kind === "A_IR_LED" ? "logicAnalogIrGlow" : component.kind === "A_LASER_DIODE" ? "logicAnalogLaserGlow" : "logicAnalogGlow";
            const glowAttrs = {
                cx: size.width / 2,
                cy: size.height / 2,
                r: component.kind === "A_LASER_DIODE" ? 28 : component.kind === "A_LED" ? 18 : 24,
                class: glowClass,
                "data-dyn": "analog-glow",
                opacity: brightness > 0.01 ? 0.15 + brightness * 0.55 : 0,
            };
            if (component.kind === "A_LED") {
                glowAttrs.style = `--logic-indicator-color:${normalizeIndicatorColor(component.props.color, "#ff3a2f")}`;
            }
            group.appendChild(svgElement("circle", glowAttrs));
        }
        if (component.kind === "A_LAMP") {
            const brightness = Math.max(0, Math.min(1, Number(component.state.brightness ?? 0)));
            group.appendChild(svgElement("circle", {
                cx: size.width / 2,
                cy: size.height / 2,
                r: 28,
                class: "logicAnalogLampGlow",
                "data-dyn": "analog-glow",
                opacity: brightness > 0.01 ? 0.12 + brightness * 0.5 : 0,
            }));
        }
        group.appendChild(symbolGroup);
        if (switchSpec?.actuatorBox) {
            const box = switchSpec.actuatorBox;
            const hitAttrs = {
                x: box.x,
                y: box.y,
                width: box.width,
                height: box.height,
                rx: 4,
                fill: "transparent",
                style: "cursor:pointer",
                "data-component-id": component.id,
            };
            if (box.mode === "momentary") {
                hitAttrs["data-momentary-press"] = "1";
            }
            else {
                hitAttrs["data-logic-toggle"] = "1";
            }
            group.appendChild(svgElement("rect", hitAttrs));
        }
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
        const primary = cleanEngineeringLabel(formatAnalogPrimaryValue(component));
        if (primary && isVariableAnalogComponent(component.kind)) {
            const tolerance = Number(component.props.tolerancePercent ?? component.props.tolerance ?? 20);
            const key = String(component.props.key ?? component.props.hotkey ?? "A").trim() || "A";
            const textX = size.width + 5;
            const value = applyUprightText(svgElement("text", { x: textX, y: 22, "text-anchor": "start", class: "logicAnalogMutableValue", "data-dyn": "analog-mutable-primary" }), component, textX, 22);
            value.textContent = primary;
            const tol = applyUprightText(svgElement("text", { x: textX, y: 42, "text-anchor": "start", class: "logicAnalogMutableValue logicAnalogMutableTolerance" }), component, textX, 42);
            tol.textContent = `${Number.isFinite(tolerance) ? tolerance : 20} %`;
            const keyLabel = applyUprightText(svgElement("text", { x: textX, y: 60, "text-anchor": "start", class: "logicAnalogMutableKey" }), component, textX, 60);
            keyLabel.textContent = `Key=${key}`;
            const valueHit = svgElement("rect", {
                x: textX - 3, y: 6, width: 72, height: 20, rx: 2,
                class: "logicVariableTextHitbox", "data-variable-editor": "value", "data-component-id": component.id,
            });
            const toleranceHit = svgElement("rect", {
                x: textX - 3, y: 26, width: 72, height: 20, rx: 2,
                class: "logicVariableTextHitbox", "data-variable-editor": "tolerance", "data-component-id": component.id,
            });
            const keyHit = svgElement("rect", {
                x: textX - 3, y: 44, width: 72, height: 20, rx: 2,
                class: "logicVariableTextHitbox", "data-variable-editor": "key", "data-component-id": component.id,
            });
            group.append(valueHit, toleranceHit, keyHit, value, tol, keyLabel);
        }
        else if (primary) {
            const valueCaption = componentCaptionPosition(component, size, true);
            const value = applyUprightText(svgElement("text", { x: valueCaption.x, y: valueCaption.y, "text-anchor": valueCaption.anchor, class: "logicAnalogValue" }), component, valueCaption.x, valueCaption.y);
            value.textContent = primary;
            group.appendChild(value);
        }
    }
    function isVariableAnalogComponent(kind) {
        return kind === "A_VARIABLE_CAPACITOR" || kind === "A_VARIABLE_INDUCTOR" || kind === "A_POTENTIOMETER";
    }
    function getAnalogSymbolInkBounds(kind, fallbackSize) {
        const cached = analogInkBoundsCache.get(kind);
        if (cached)
            return cached;
        const def = getAnalogDefinition(kind);
        if (!def) {
            return { minX: 0, maxX: fallbackSize.width, minY: 0, maxY: fallbackSize.height };
        }
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        const addPt = (x, y) => {
            if (!Number.isFinite(x) || !Number.isFinite(y))
                return;
            if (x < minX)
                minX = x;
            if (x > maxX)
                maxX = x;
            if (y < minY)
                minY = y;
            if (y > maxY)
                maxY = y;
        };
        for (const d of def.paths) {
            const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)/g) ?? [];
            let cx = 0;
            let cy = 0;
            let cmd = "";
            for (let i = 0; i < tokens.length;) {
                const t = tokens[i];
                if (/^[a-zA-Z]$/.test(t)) {
                    cmd = t;
                    i += 1;
                    if (cmd === "Z" || cmd === "z")
                        continue;
                }
                if (cmd === "M" || cmd === "L" || cmd === "T") {
                    cx = Number(tokens[i++]);
                    cy = Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "m" || cmd === "l" || cmd === "t") {
                    cx += Number(tokens[i++]);
                    cy += Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "H") {
                    cx = Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "h") {
                    cx += Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "V") {
                    cy = Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "v") {
                    cy += Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "Q" || cmd === "S") {
                    addPt(Number(tokens[i++]), Number(tokens[i++]));
                    cx = Number(tokens[i++]);
                    cy = Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "C") {
                    addPt(Number(tokens[i++]), Number(tokens[i++]));
                    addPt(Number(tokens[i++]), Number(tokens[i++]));
                    cx = Number(tokens[i++]);
                    cy = Number(tokens[i++]);
                    addPt(cx, cy);
                }
                else if (cmd === "A") {
                    const rx = Math.abs(Number(tokens[i++]));
                    const ry = Math.abs(Number(tokens[i++]));
                    i += 2; // x-axis-rotation, large-arc-flag
                    const sweep = Number(tokens[i++]);
                    const nx = Number(tokens[i++]);
                    const ny = Number(tokens[i++]);
                    if (Math.abs(cx - nx) <= 1) {
                        addPt(cx - rx, Math.min(cy, ny));
                        addPt(cx + rx, Math.max(cy, ny));
                    }
                    else if (Math.abs(cy - ny) <= 1) {
                        const goesUp = nx >= cx ? sweep === 1 : sweep === 0;
                        addPt(Math.min(cx, nx), goesUp ? cy - ry : cy + ry);
                    }
                    else {
                        addPt(Math.min(cx, nx) - rx * 0.5, Math.min(cy, ny) - ry * 0.5);
                        addPt(Math.max(cx, nx) + rx * 0.5, Math.max(cy, ny) + ry * 0.5);
                    }
                    cx = nx;
                    cy = ny;
                    addPt(cx, cy);
                }
                else {
                    i += 1;
                }
            }
        }
        if ([
            "A_VOLTMETER",
            "A_AMMETER",
            "A_FREQUENCY_METER",
            "A_OSCILLOSCOPE_2CH",
            "A_MULTIMETER",
            "A_FUNCTION_GEN",
            "A_WATTMETER",
            "A_BODE_PLOTTER",
        ].includes(kind)) {
            minY = Math.min(minY, 7);
            maxY = Math.max(maxY, def.height - 7);
        }
        else if (kind === "A_ADUC_ADC_IN") {
            minY = Math.min(minY, 5);
            maxY = Math.max(maxY, def.height - 7);
        }
        else if (Number.isFinite(maxY)) {
            maxY = Math.max(maxY, def.height / 2 + 6);
        }
        const computed = Number.isFinite(minX)
            ? {
                minX: clamp(minX, 0, def.width),
                maxX: clamp(maxX, 0, def.width),
                minY: clamp(minY, 0, def.height),
                maxY: clamp(maxY, 0, def.height),
            }
            : { minX: 0, maxX: def.width, minY: 0, maxY: def.height };
        analogInkBoundsCache.set(kind, computed);
        return computed;
    }
    // Horizontal symbols have their terminals on the left and right, so their
    // captions belong snug above/below the actual symbol ink. Vertical symbols
    // (sources, BJTs, MOSFETs, GND) keep captions snug on the right of the ink.
    function componentCaptionPosition(component, size, value = false) {
        if (component.kind === "A_GND") {
            return { x: 35, y: value ? 31 : 21, anchor: "start" };
        }
        const pins = getComponentPins(component, project);
        const symScale = Math.max(0.25, getCircuitSymbolScale(project, currentCircuitId));
        let hasTopPin = false;
        let hasBottomPin = false;
        let hasSidePin = false;
        for (const pin of pins) {
            const local = getPinLocalPosition(component, pin.id, project);
            const bx = local.x / symScale;
            const by = local.y / symScale;
            if (by <= 2)
                hasTopPin = true;
            if (by >= size.height - 2)
                hasBottomPin = true;
            if (bx <= 2 || bx >= size.width - 2)
                hasSidePin = true;
        }
        if (isAnalogKind(component.kind)) {
            const ink = getAnalogSymbolInkBounds(component.kind, size);
            if ((hasTopPin && hasBottomPin) || !hasSidePin) {
                const rightX = Math.min(size.width + 5, ink.maxX + 5);
                return {
                    x: rightX,
                    y: value ? size.height / 2 + 9 : size.height / 2 - 3,
                    anchor: "start",
                };
            }
            return {
                x: size.width / 2,
                y: value ? ink.maxY + 11 : ink.minY - 4,
                anchor: "middle",
            };
        }
        const isGate = ["AND", "OR", "NAND", "NOR", "XOR", "XNOR", "NOT", "BUFFER", "TRISTATE"].includes(component.kind);
        if (hasSidePin) {
            const topGapY = isGate ? 4 : 0;
            return { x: size.width / 2, y: value ? size.height + 9 : topGapY, anchor: "middle" };
        }
        return { x: size.width + 5, y: value ? size.height / 2 + 9 : size.height / 2 - 3, anchor: "start" };
    }
    function componentHitboxBounds(component, size) {
        const baseSize = getComponentBaseSize(component, project);
        const symScale = Math.max(0.25, getCircuitSymbolScale(project, currentCircuitId));
        const scaleBox = (bx, by, bw, bh) => ({
            x: bx * symScale,
            y: by * symScale,
            width: Math.max(8, bw * symScale),
            height: Math.max(8, bh * symScale),
        });
        if (component.kind === "A_GND") {
            return scaleBox(8, 12, 24, 16);
        }
        if (component.kind === "A_VOLTAGE_PROBE") {
            return scaleBox(12, 2, Math.max(66, baseSize.width - 14), 36);
        }
        if (component.kind === "A_CURRENT_PROBE") {
            return scaleBox(6, -28, 74, 48);
        }
        if (isVariableAnalogComponent(component.kind)) {
            return scaleBox(11, 8, Math.max(22, baseSize.width - 22), Math.max(18, baseSize.height - 10));
        }
        if ([
            "A_VOLTMETER",
            "A_AMMETER",
            "A_FREQUENCY_METER",
            "A_OSCILLOSCOPE_2CH",
            "A_MULTIMETER",
            "A_FUNCTION_GEN",
            "A_WATTMETER",
            "A_BODE_PLOTTER",
        ].includes(component.kind)) {
            return scaleBox(8, 8, Math.max(20, baseSize.width - 16), Math.max(20, baseSize.height - 16));
        }
        if (component.kind === "A_ADUC_ADC_IN") {
            return scaleBox(14, 6, Math.max(20, baseSize.width - 20), Math.max(20, baseSize.height - 14));
        }
        const pins = getComponentPins(component, project);
        let leftPin = false;
        let rightPin = false;
        let topPin = false;
        let bottomPin = false;
        for (const pin of pins) {
            const local = getPinLocalPosition(component, pin.id, project);
            const px = local.x / symScale;
            const py = local.y / symScale;
            if (px <= 2)
                leftPin = true;
            if (px >= baseSize.width - 2)
                rightPin = true;
            if (py <= 2)
                topPin = true;
            if (py >= baseSize.height - 2)
                bottomPin = true;
        }
        if (isAnalogKind(component.kind)) {
            const ink = getAnalogSymbolInkBounds(component.kind, baseSize);
            const leadInsetX = Math.min(10, baseSize.width * 0.18);
            const leadInsetY = Math.min(10, baseSize.height * 0.18);
            let x1 = leftPin ? Math.max(ink.minX, leadInsetX) : ink.minX;
            let x2 = rightPin ? Math.min(ink.maxX, baseSize.width - leadInsetX) : ink.maxX;
            let y1 = topPin ? Math.max(ink.minY, leadInsetY) : ink.minY;
            let y2 = bottomPin ? Math.min(ink.maxY, baseSize.height - leadInsetY) : ink.maxY;
            if (x2 - x1 < 16) {
                const midX = (x1 + x2) / 2;
                x1 = clamp(midX - 8, 0, baseSize.width);
                x2 = clamp(midX + 8, 0, baseSize.width);
            }
            if (y2 - y1 < 16) {
                const midY = (y1 + y2) / 2;
                y1 = clamp(midY - 8, 0, baseSize.height);
                y2 = clamp(midY + 8, 0, baseSize.height);
            }
            return scaleBox(x1, y1, x2 - x1, y2 - y1);
        }
        const isGate = ["AND", "OR", "NAND", "NOR", "XOR", "XNOR", "NOT", "BUFFER", "TRISTATE"].includes(component.kind);
        if (isGate) {
            return scaleBox(8, 8, Math.max(20, baseSize.width - 16), Math.max(20, baseSize.height - 16));
        }
        void size;
        return scaleBox(8, 4, Math.max(20, baseSize.width - 16), Math.max(20, baseSize.height - 8));
    }
    function cleanEngineeringLabel(value) {
        return value
            .replace(/Вµ/g, "u")
            .replace(/Р¤/g, "F")
            .replace(/Ф/g, "F")
            .replace(/Р“РЅ/g, "H")
            .replace(/Гн/g, "H")
            .replace(/Р’С‚/g, "W")
            .replace(/Вт/g, "W")
            .replace(/Р’/g, "V")
            .replace(/В/g, "V")
            .replace(/Рђ/g, "A")
            .replace(/А/g, "A")
            .replace(/РЎРј/g, "S")
            .replace(/См/g, "S")
            .replace(/О©/g, "Ω");
    }
    function variableParameterLabel(kind) {
        if (kind === "A_VARIABLE_CAPACITOR")
            return "Capacitance (C)";
        if (kind === "A_VARIABLE_INDUCTOR")
            return "Inductance (L)";
        if (kind === "A_POTENTIOMETER")
            return "Resistance (R)";
        return "Value";
    }
    function engineeringInputValue(value) {
        return cleanEngineeringLabel(formatEngineering(value, "")).replace(/\.0([munpkMGT]?)/, "$1");
    }
    function parseEngineeringInput(input, fallbackUnit = "") {
        const text = input.trim().replace(",", ".").replace(/\s+/g, "");
        const match = text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))([fpnumkKMGT]?)(?:[a-zA-ZΩ]*)?$/);
        if (!match)
            return Number.NaN;
        const value = Number(match[1]);
        const suffix = match[2] || "";
        const multipliers = {
            f: 1e-15,
            p: 1e-12,
            n: 1e-9,
            u: 1e-6,
            m: 1e-3,
            k: 1e3,
            K: 1e3,
            M: 1e6,
            G: 1e9,
            T: 1e12,
            "": 1,
        };
        void fallbackUnit;
        return value * (multipliers[suffix] ?? 1);
    }
    function formatSignedVoltageTag(v) {
        if (!Number.isFinite(v))
            return "— V";
        const abs = Math.abs(v);
        const sign = v > 1e-6 ? "+" : v < -1e-6 ? "−" : "";
        if (abs < 1e-6)
            return "0.00 V";
        if (abs >= 1000 || abs < 0.01) {
            return `${sign}${cleanEngineeringLabel(formatEngineering(abs, "V"))}`;
        }
        const decimals = abs >= 100 ? 1 : 2;
        return `${sign}${abs.toFixed(decimals)} V`;
    }
    function formatXmmModeBadge(component) {
        const primary = formatAnalogPrimaryValue(component);
        return primary || "VDC";
    }
    function formatXmmCanvasText(component) {
        if (component.state.overload === true)
            return "OL";
        const mode = formatXmmModeBadge(component);
        const val = Number(component.state.displayValue ?? 0);
        if (!Number.isFinite(val))
            return "OL";
        const unit = mode === "OHM" ? "Ω" : mode === "DB" ? "dB" : (mode === "IDC" || mode === "IAC") ? "A" : "V";
        return compactInstrumentValue(val, unit);
    }
    function formatXfgCanvasSummary(component) {
        const rawWave = String(component.props.waveform ?? "sine").toLowerCase();
        const waveTag = rawWave === "triangle" ? "TRI" : rawWave === "square" ? "SQR" : rawWave === "sawtooth" ? "SAW" : "SIN";
        const freq = cleanEngineeringLabel(formatEngineering(Number(component.props.frequency ?? 1000), "Hz"));
        const amp = cleanEngineeringLabel(formatEngineering(Number(component.props.amplitude ?? 5), "V"));
        return `${waveTag} ${freq} · ${amp}`;
    }
    function buildXfgMiniWavePath(component) {
        const rawWave = String(component.props.waveform ?? "sine").toLowerCase();
        if (rawWave === "square")
            return "M16 29 V21 H28 V29 H40 V21 H52 V29 H64 V21 H76";
        if (rawWave === "triangle")
            return "M16 28 L24 20 L39 30 L54 20 L69 30 L78 24";
        if (rawWave === "sawtooth")
            return "M16 29 L36 20 V29 L56 20 V29 L76 20 V29";
        return "M16 25 Q23 17 30 25 T44 25 T58 25 T72 25";
    }
    function formatXlaBusHex(component) {
        let byte = 0;
        for (let i = 0; i < 8; i += 1) {
            const val = evaluation.pinValues.get(`${component.id}:d${i}`) ?? "Z";
            if (val !== 0 && val !== 1)
                return "0x??";
            if (val === 1)
                byte |= (1 << i);
        }
        return `0x${byte.toString(16).toUpperCase().padStart(2, "0")}`;
    }
    function renderInstrumentBody(group, component, size) {
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        if (component.kind === "A_MULTIMETER") {
            const layout = String(component.props.terminalLayout ?? "horizontal");
            if (layout === "vertical") {
                group.appendChild(svgElement("path", { d: `M${size.width / 2} 0 V8 M${size.width / 2} ${size.height - 8} V${size.height}`, class: "logicAnalogSymbol" }));
            }
            else if (layout === "diagonal") {
                group.appendChild(svgElement("path", { d: `M10 10 L16 14 M${size.width - 16} ${size.height - 14} L${size.width - 10} ${size.height - 10}`, class: "logicAnalogSymbol" }));
            }
            else {
                group.appendChild(svgElement("path", { d: `M0 ${size.height / 2} H10 M${size.width - 10} ${size.height / 2} H${size.width}`, class: "logicAnalogSymbol" }));
            }
            group.appendChild(svgElement("rect", { x: 10, y: 8, width: size.width - 20, height: size.height - 16, rx: 7, class: "logicInstrumentBody logicInstrumentXmmBody" }));
            group.appendChild(svgElement("rect", { x: 18, y: 16, width: size.width - 36, height: 32, rx: 3, class: "logicInstrumentScreen" }));
            const disp = applyUprightText(svgElement("text", { x: size.width / 2, y: 37, "text-anchor": "middle", class: "logicInstrumentDisplay", style: "font-size:13.5px", "data-dyn": "xmm-display" }), component, size.width / 2, 37);
            disp.textContent = formatXmmCanvasText(component);
            const modeBadge = applyUprightText(svgElement("text", { x: size.width / 2, y: 64, "text-anchor": "middle", class: "logicInstrumentHint", "data-dyn": "xmm-mode" }), component, size.width / 2, 64);
            modeBadge.textContent = `XMM · ${formatXmmModeBadge(component)}`;
            const plus = svgElement("text", { x: 22, y: 64, "text-anchor": "middle", class: "logicScopePinPolarity" });
            plus.textContent = "+";
            const minus = svgElement("text", { x: size.width - 22, y: 64, "text-anchor": "middle", class: "logicScopePinPolarity" });
            minus.textContent = "−";
            group.append(label, disp, modeBadge, plus, minus);
            return;
        }
        if (component.kind === "A_FUNCTION_GEN") {
            group.appendChild(svgElement("path", { d: "M106 20 H120 M106 40 H120 M106 60 H120", class: "logicAnalogSymbol" }));
            group.appendChild(svgElement("rect", { x: 6, y: 8, width: 100, height: size.height - 16, rx: 7, class: "logicInstrumentBody logicInstrumentXfgBody" }));
            group.appendChild(svgElement("rect", { x: 12, y: 14, width: 72, height: 34, rx: 3, class: "logicInstrumentScreen" }));
            group.appendChild(svgElement("path", { d: buildXfgMiniWavePath(component), class: "logicScopeTraceA", "data-dyn": "xfg-wave" }));
            const disp = applyUprightText(svgElement("text", { x: 48, y: 44, "text-anchor": "middle", class: "logicInstrumentHint", style: "fill:#8ff8b4;font-size:7.8px", "data-dyn": "xfg-display" }), component, 48, 44);
            disp.textContent = formatXfgCanvasSummary(component);
            const badge = applyUprightText(svgElement("text", { x: 48, y: 64, "text-anchor": "middle", class: "logicInstrumentHint" }), component, 48, 64);
            badge.textContent = "XFG";
            const pPlus = svgElement("text", { x: 95, y: 23, "text-anchor": "middle", class: "logicScopePinCaption" });
            pPlus.textContent = "+";
            const pCom = svgElement("text", { x: 95, y: 43, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            pCom.textContent = "COM";
            const pMinus = svgElement("text", { x: 95, y: 63, "text-anchor": "middle", class: "logicScopePinCaption" });
            pMinus.textContent = "−";
            group.append(label, disp, badge, pPlus, pCom, pMinus);
            return;
        }
        if (component.kind === "A_WATTMETER") {
            group.appendChild(svgElement("path", { d: "M0 20 H12 M0 60 H12 M108 20 H120 M108 60 H120", class: "logicAnalogSymbol" }));
            group.appendChild(svgElement("rect", { x: 12, y: 8, width: size.width - 24, height: size.height - 16, rx: 7, class: "logicInstrumentBody logicInstrumentXwmBody" }));
            group.appendChild(svgElement("rect", { x: 26, y: 14, width: 68, height: 38, rx: 3, class: "logicInstrumentScreen" }));
            const pText = applyUprightText(svgElement("text", { x: 60, y: 31, "text-anchor": "middle", class: "logicInstrumentDisplay", style: "font-size:11.5px", "data-dyn": "xwm-power" }), component, 60, 31);
            pText.textContent = compactInstrumentValue(Number(component.state.powerW ?? 0), "W");
            const pfText = applyUprightText(svgElement("text", { x: 60, y: 46, "text-anchor": "middle", class: "logicInstrumentHint", style: "fill:#8ff8b4;font-size:8px", "data-dyn": "xwm-pf" }), component, 60, 46);
            pfText.textContent = `PF ${Number(component.state.powerFactor ?? 1).toFixed(2)}`;
            const badge = applyUprightText(svgElement("text", { x: 60, y: 66, "text-anchor": "middle", class: "logicInstrumentHint" }), component, 60, 66);
            badge.textContent = "XWM";
            const vp = svgElement("text", { x: 19, y: 23, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            vp.textContent = "V+";
            const vm = svgElement("text", { x: 19, y: 63, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            vm.textContent = "V−";
            const ip = svgElement("text", { x: 101, y: 23, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            ip.textContent = "I+";
            const im = svgElement("text", { x: 101, y: 63, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            im.textContent = "I−";
            group.append(label, pText, pfText, badge, vp, vm, ip, im);
            return;
        }
        if (component.kind === "A_BODE_PLOTTER") {
            group.appendChild(svgElement("path", { d: "M0 20 H12 M0 60 H12 M108 20 H120 M108 60 H120", class: "logicAnalogSymbol" }));
            group.appendChild(svgElement("rect", { x: 12, y: 8, width: size.width - 24, height: size.height - 16, rx: 7, class: "logicInstrumentBody logicInstrumentXbpBody" }));
            group.appendChild(svgElement("rect", { x: 28, y: 14, width: 64, height: 42, rx: 3, class: "logicScopeMiniScreen" }));
            group.appendChild(svgElement("line", { x1: 44, y1: 14, x2: 44, y2: 56, class: "logicScopeMiniGrid" }));
            group.appendChild(svgElement("line", { x1: 60, y1: 14, x2: 60, y2: 56, class: "logicScopeMiniGrid" }));
            group.appendChild(svgElement("line", { x1: 76, y1: 14, x2: 76, y2: 56, class: "logicScopeMiniGrid" }));
            group.appendChild(svgElement("line", { x1: 28, y1: 35, x2: 92, y2: 35, class: "logicScopeMiniGrid" }));
            group.appendChild(svgElement("path", { d: "M32 23 H56 Q68 23 76 34 L88 50", class: "logicScopeTraceA" }));
            group.appendChild(svgElement("path", { d: "M32 27 Q60 29 72 40 T88 48", class: "logicScopeTraceB", style: "stroke-dasharray:3 2;stroke-width:1.2" }));
            const badge = applyUprightText(svgElement("text", { x: 60, y: 67, "text-anchor": "middle", class: "logicInstrumentHint" }), component, 60, 67);
            badge.textContent = "BODE · XBP";
            const inCap = svgElement("text", { x: 20, y: 23, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            inCap.textContent = "IN";
            const inMinus = svgElement("text", { x: 20, y: 63, "text-anchor": "middle", class: "logicScopePinPolarity" });
            inMinus.textContent = "−";
            const outCap = svgElement("text", { x: 100, y: 23, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7px" });
            outCap.textContent = "OUT";
            const outMinus = svgElement("text", { x: 100, y: 63, "text-anchor": "middle", class: "logicScopePinPolarity" });
            outMinus.textContent = "−";
            group.append(label, badge, inCap, inMinus, outCap, outMinus);
            return;
        }
        if (component.kind === "A_VOLTMETER" || component.kind === "A_AMMETER" || component.kind === "A_FREQUENCY_METER") {
            const layout = String(component.props.terminalLayout ?? "horizontal");
            if (layout === "vertical") {
                group.appendChild(svgElement("path", { d: `M${size.width / 2} 0 V8 M${size.width / 2} ${size.height - 8} V${size.height}`, class: "logicAnalogSymbol" }));
            }
            else if (layout === "diagonal") {
                group.appendChild(svgElement("path", { d: `M10 10 L14 14 M${size.width - 14} ${size.height - 14} L${size.width - 10} ${size.height - 10}`, class: "logicAnalogSymbol" }));
            }
            else {
                group.appendChild(svgElement("path", { d: `M0 ${size.height / 2} H8 M${size.width - 8} ${size.height / 2} H${size.width}`, class: "logicAnalogSymbol" }));
            }
        }
        const body = svgElement("rect", { x: 8, y: 8, width: size.width - 16, height: size.height - 16, rx: 7, class: "logicInstrumentBody" });
        group.appendChild(body);
        if (component.kind === "A_OSCILLOSCOPE_2CH") {
            group.appendChild(label);
            const screen = svgElement("rect", { x: 16, y: 16, width: 100, height: 68, rx: 3, class: "logicScopeMiniScreen" });
            group.appendChild(screen);
            for (let index = 1; index < 5; index += 1)
                group.appendChild(svgElement("line", { x1: 16 + index * 20, y1: 16, x2: 16 + index * 20, y2: 84, class: "logicScopeMiniGrid" }));
            for (let index = 1; index < 4; index += 1)
                group.appendChild(svgElement("line", { x1: 16, y1: 16 + index * 17, x2: 116, y2: 16 + index * 17, class: "logicScopeMiniGrid" }));
            const paths = buildMiniScopePaths(component);
            group.appendChild(svgElement("path", { d: paths.a, class: "logicScopeTraceA", "data-dyn": "scope-trace-a" }));
            group.appendChild(svgElement("path", { d: paths.b, class: "logicScopeTraceB", "data-dyn": "scope-trace-b" }));
            const oscCaption = applyUprightText(svgElement("text", { x: 134, y: 29, "text-anchor": "middle", class: "logicInstrumentUnit", style: "font-size:10px" }), component, 134, 29);
            oscCaption.textContent = "OSC";
            const hint = svgElement("text", { x: 134, y: 42, "text-anchor": "middle", class: "logicInstrumentHint" });
            hint.textContent = "2 CH";
            const channelA = svgElement("text", { x: 50, y: 97, "text-anchor": "middle", class: "logicScopePinCaption" });
            channelA.textContent = "A";
            const channelB = svgElement("text", { x: 110, y: 97, "text-anchor": "middle", class: "logicScopePinCaption" });
            channelB.textContent = "B";
            const ext = svgElement("text", { x: 134, y: 54, "text-anchor": "middle", class: "logicScopePinCaption", style: "font-size:7.5px" });
            ext.textContent = "Ext";
            const aPolarity = svgElement("text", { x: 50, y: 108, "text-anchor": "middle", class: "logicScopePinPolarity" });
            aPolarity.textContent = "+   −";
            const bPolarity = svgElement("text", { x: 110, y: 108, "text-anchor": "middle", class: "logicScopePinPolarity" });
            bPolarity.textContent = "+   −";
            const extPolarity = svgElement("text", { x: 144, y: 63, "text-anchor": "middle", class: "logicScopePinPolarity" });
            extPolarity.textContent = "+";
            const extMinus = svgElement("text", { x: 144, y: 83, "text-anchor": "middle", class: "logicScopePinPolarity" });
            extMinus.textContent = "−";
            group.append(oscCaption, hint, channelA, channelB, ext, aPolarity, bPolarity, extPolarity, extMinus);
            return;
        }
        const screen = svgElement("rect", { x: 14, y: 13, width: size.width - 28, height: 24, rx: 3, class: "logicInstrumentScreen" });
        group.appendChild(screen);
        let value = 0;
        let unit = "";
        if (component.kind === "A_VOLTMETER") {
            value = Number(component.state.displayValue ?? 0);
            unit = "V";
        }
        if (component.kind === "A_AMMETER") {
            value = Number(component.state.displayValue ?? 0);
            unit = "A";
        }
        if (component.kind === "A_FREQUENCY_METER") {
            value = Number(component.state.frequencyHz ?? 0);
            unit = "Hz";
        }
        const cx = size.width / 2;
        const valueText = applyUprightText(svgElement("text", { x: cx, y: 29, "text-anchor": "middle", class: "logicInstrumentDisplay", style: "font-size:10.5px", "data-dyn": "meter-display" }), component, cx, 29);
        valueText.textContent = compactInstrumentValue(value, unit);
        const unitText = applyUprightText(svgElement("text", { x: cx, y: 48, "text-anchor": "middle", class: "logicInstrumentUnit", style: "font-size:10px" }), component, cx, 48);
        unitText.textContent = unit;
        group.append(valueText, unitText, label);
    }
    function renderLogicAnalyzerBody(group, component, size) {
        group.appendChild(svgElement("rect", {
            x: 8,
            y: 4,
            width: size.width - 16,
            height: size.height - 8,
            rx: 8,
            class: "logicInstrumentBody logicInstrumentXlaBody",
        }));
        group.appendChild(svgElement("rect", {
            x: 34,
            y: 10,
            width: size.width - 46,
            height: size.height - 20,
            rx: 4,
            class: "logicScopeMiniScreen",
        }));
        const spacing = size.height / 10;
        for (let ch = 0; ch < 8; ch += 1) {
            const cy = spacing * (ch + 1);
            const val = evaluation.pinValues.get(`${component.id}:d${ch}`) ?? "Z";
            const active = val === 1;
            const conflict = val === "X";
            const fill = conflict ? "#ef4444" : active ? XLA_LED_COLORS[ch] : "#243547";
            group.appendChild(svgElement("circle", {
                cx: 43,
                cy: cy.toFixed(1),
                r: 3.4,
                fill,
                stroke: active ? "#e2e8f0" : "#475569",
                "stroke-width": 0.8,
                "data-dyn-la-ch": String(ch),
            }));
            const traceY = active ? cy - 3 : cy + 3;
            group.appendChild(svgElement("path", {
                d: `M52 ${(cy + 3).toFixed(1)} H70 V${traceY.toFixed(1)} H104`,
                fill: "none",
                stroke: active ? XLA_LED_COLORS[ch] : "#2b4257",
                "stroke-width": 1.3,
            }));
        }
        group.appendChild(svgElement("line", {
            x1: 34,
            y1: 172,
            x2: size.width - 12,
            y2: 172,
            class: "logicScopeMiniGrid",
        }));
        const title = applyUprightText(svgElement("text", {
            x: 38,
            y: 185,
            "text-anchor": "start",
            class: "logicInstrumentHint",
            style: "fill:#94a3b8;font-size:7.5px",
        }), component, 38, 185);
        title.textContent = "XLA 8CH";
        const bus = applyUprightText(svgElement("text", {
            x: size.width - 14,
            y: 186,
            "text-anchor": "end",
            class: "logicInstrumentDisplay",
            style: "font-size:10px",
            "data-dyn": "xla-bus",
        }), component, size.width - 14, 186);
        bus.textContent = formatXlaBusHex(component);
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", {
            x: caption.x,
            y: caption.y,
            "text-anchor": caption.anchor,
            class: "logicComponentLabel",
        }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.append(title, bus, label);
    }
    function buildMiniScopePaths(component) {
        const samples = scopeSamples.get(component.id) ?? [];
        const visible = samples.slice(-100);
        if (visible.length <= 1)
            return { a: "", b: "" };
        const scaleA = Math.max(0.001, Number(component.props.voltsPerDivA ?? 1)) * 4;
        const scaleB = Math.max(0.001, Number(component.props.voltsPerDivB ?? 1)) * 4;
        const pathFor = (key, scale) => visible.map((sample, index) => {
            const x = 16 + (index / (visible.length - 1)) * 100;
            const y = 50 - Math.max(-1, Math.min(1, sample[key] / scale)) * 30;
            return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join(" ");
        return {
            a: component.props.channelAEnabled !== false ? pathFor("a", scaleA) : "",
            b: component.props.channelBEnabled !== false ? pathFor("b", scaleB) : "",
        };
    }
    function renderGateBody(group, component, size) {
        const bubble = component.kind === "NAND" || component.kind === "NOR" || component.kind === "XNOR" || component.kind === "NOT";
        const isTriangle = component.kind === "NOT" || component.kind === "BUFFER" || component.kind === "TRISTATE";
        const margin = 8;
        const left = margin;
        const right = size.width - margin - (bubble ? 12 : 0);
        const top = margin;
        const bottom = size.height - margin;
        const midY = size.height / 2;
        const width = right - left;
        const height = bottom - top;
        const ansiPath = () => {
            if (component.kind === "AND" || component.kind === "NAND") {
                const stem = left + width * 0.46;
                return `M ${left} ${top} H ${stem} A ${height / 2} ${height / 2} 0 0 1 ${stem} ${bottom} H ${left} Z`;
            }
            if (component.kind === "OR" || component.kind === "NOR" || component.kind === "XOR" || component.kind === "XNOR") {
                const lip = left + width * 0.1;
                const nose = right;
                const waist = left + width * 0.26;
                return `M ${lip} ${top} C ${left + width * 0.36} ${top} ${left + width * 0.66} ${top + height * 0.08} ${nose} ${midY} C ${left + width * 0.66} ${bottom - height * 0.08} ${left + width * 0.36} ${bottom} ${lip} ${bottom} C ${waist} ${bottom - height * 0.28} ${waist} ${top + height * 0.28} ${lip} ${top} Z`;
            }
            return `M ${left} ${top} L ${right} ${midY} L ${left} ${bottom} Z`;
        };
        if (component.kind === "XOR" || component.kind === "XNOR") {
            const arcLeft = left - 8;
            const arcMid = left + width * 0.08;
            group.appendChild(svgElement("path", {
                d: `M ${arcLeft} ${top} C ${arcMid} ${top + height * 0.28} ${arcMid} ${bottom - height * 0.28} ${arcLeft} ${bottom}`,
                class: "logicGateAccent",
            }));
        }
        const gateScale = getCircuitSymbolScale(project, currentCircuitId);
        for (const pin of getComponentPins(component, project)) {
            const point = getPinLocalPosition(component, pin.id, project);
            const x = point.x / gateScale;
            const y = point.y / gateScale;
            if (pin.direction === "input") {
                group.appendChild(svgElement("line", { x1: x, y1: y, x2: left + 10, y2: y, class: "logicPinLeg" }));
            }
            else {
                group.appendChild(svgElement("line", { x1: right + (bubble ? 12 : 0), y1: y, x2: x, y2: y, class: "logicPinLeg" }));
            }
        }
        if (isTriangle) {
            const body = svgElement("path", { d: ansiPath(), class: "logicGateBody", filter: "url(#logicShadow)" });
            group.appendChild(body);
            if (bubble)
                group.appendChild(svgElement("circle", { cx: right + 6, cy: midY, r: 6, class: "logicInversionBubble" }));
        }
        else {
            const body = svgElement("path", { d: ansiPath(), class: "logicGateBody", filter: "url(#logicShadow)" });
            group.appendChild(body);
            if (bubble)
                group.appendChild(svgElement("circle", { cx: right + 6, cy: midY, r: 6, class: "logicInversionBubble" }));
        }
        if (component.kind === "TRISTATE") {
            const enable = svgElement("text", { x: left + 12, y: bottom - 8, "text-anchor": "start", class: "logicGateSymbol subtle" });
            enable.textContent = "EN";
            group.appendChild(enable);
        }
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
    }
    function renderBlockBody(group, component, size) {
        const body = svgElement("rect", { x: 8, y: 4, width: size.width - 16, height: size.height - 8, rx: 8, class: "logicBlockBody", filter: "url(#logicShadow)" });
        group.appendChild(body);
        const value = displayComponentValue(component);
        if (component.kind === "DIP4") {
            const bits = Number(component.state.value ?? 0) & 0x0f;
            for (let bit = 0; bit < 4; bit += 1) {
                const x = 14 + bit * 24;
                const active = ((bits >>> bit) & 1) === 1;
                const bitGroup = svgElement("g", { "data-dip-bit": bit, "data-component-id": component.id, class: "logicDipBit" });
                bitGroup.appendChild(svgElement("rect", { x, y: 24, width: 20, height: 48, rx: 4, class: "logicDipWell", "data-dip-bit": bit, "data-component-id": component.id }));
                bitGroup.appendChild(svgElement("rect", { x: x + 3, y: active ? 28 : 50, width: 14, height: 18, rx: 3, class: `logicDipToggle${active ? " active" : ""}`, "data-dip-bit": bit, "data-dyn-dip-slider": bit, "data-component-id": component.id }));
                const label = svgElement("text", { x: x + 10, y: 91, "text-anchor": "middle", class: "logicDipLabel", "data-dip-bit": bit, "data-component-id": component.id });
                label.textContent = String(bit);
                bitGroup.appendChild(label);
                group.appendChild(bitGroup);
            }
        }
        else if (component.kind === "LED") {
            const led = svgElement("circle", { cx: size.width / 2, cy: size.height / 2, r: 14, class: `logicLed value-${value}`, "data-dyn": "led", style: `--logic-indicator-color:${String(component.props.color ?? "#32d35a")}` });
            group.appendChild(led);
        }
        else if (component.kind === "SWITCH") {
            const active = component.state.value === 1;
            group.appendChild(svgElement("rect", { x: 20, y: 21, width: size.width - 40, height: 18, rx: 9, class: `logicSwitchTrack${active ? " active" : ""}`, style: "cursor:pointer", "data-dyn": "dig-switch-track", "data-logic-toggle": "1", "data-component-id": component.id }));
            group.appendChild(svgElement("circle", { cx: active ? size.width - 29 : 29, cy: 30, r: 10, class: "logicSwitchKnob", style: "cursor:pointer", "data-dyn": "dig-switch-knob", "data-logic-toggle": "1", "data-component-id": component.id }));
        }
        else if (component.kind === "BUTTON") {
            const active = component.state.value === 1;
            group.appendChild(svgElement("rect", { x: 20, y: 21, width: size.width - 40, height: 18, rx: 9, class: `logicSwitchTrack${active ? " active" : ""}`, style: "cursor:pointer", "data-dyn": "dig-switch-track", "data-momentary-press": "1", "data-component-id": component.id }));
            group.appendChild(svgElement("circle", { cx: active ? size.width - 29 : 29, cy: 30, r: 10, class: "logicSwitchKnob", style: "cursor:pointer", "data-dyn": "dig-switch-knob", "data-momentary-press": "1", "data-component-id": component.id }));
            group.appendChild(svgElement("rect", { x: 12, y: 8, width: size.width - 24, height: size.height - 16, rx: 6, fill: "transparent", style: "cursor:pointer", "data-momentary-press": "1", "data-component-id": component.id }));
        }
        else if (component.kind === "PROBE" || component.kind === "PORT_OUT") {
            const text = applyUprightText(svgElement("text", { x: size.width / 2, y: size.height / 2 + 9, "text-anchor": "middle", class: `logicProbeValue value-${value}`, "data-dyn": "probe" }), component, size.width / 2, size.height / 2 + 9);
            text.textContent = logicValueLabel(value);
            group.appendChild(text);
        }
        else {
            renderBlockGlyph(group, component, size);
        }
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
        if (component.kind === "ADUC_IN" || component.kind === "ADUC_OUT") {
            const pin = applyUprightText(svgElement("text", { x: size.width / 2, y: size.height - 12, "text-anchor": "middle", class: "logicPinName" }), component, size.width / 2, size.height - 12);
            pin.textContent = String(component.props.pin ?? "P1.0");
            group.appendChild(pin);
        }
    }
    function renderBlockGlyph(group, component, size) {
        const centerX = size.width / 2;
        const centerY = size.height / 2;
        if (component.kind === "MUX4") {
            group.appendChild(svgElement("path", { d: `M ${centerX - 25} ${centerY - 25} L ${centerX + 23} ${centerY - 16} V ${centerY + 16} L ${centerX - 25} ${centerY + 25} Z`, class: "logicInnerSymbol" }));
            const text = svgElement("text", { x: centerX, y: centerY + 4, "text-anchor": "middle", class: "logicInnerText" });
            text.textContent = "4:1";
            group.appendChild(text);
            return;
        }
        if (component.kind === "DECODER2TO4") {
            group.appendChild(svgElement("rect", { x: centerX - 25, y: centerY - 24, width: 50, height: 48, rx: 3, class: "logicInnerSymbol" }));
            for (let index = 0; index < 4; index += 1)
                group.appendChild(svgElement("line", { x1: centerX + 7, y1: centerY - 15 + index * 10, x2: centerX + 20, y2: centerY - 15 + index * 10, class: "logicInnerLine" }));
            const text = svgElement("text", { x: centerX - 7, y: centerY + 4, "text-anchor": "middle", class: "logicInnerText" });
            text.textContent = "2→4";
            group.appendChild(text);
            return;
        }
        if (component.kind === "FULL_ADDER") {
            group.appendChild(svgElement("circle", { cx: centerX, cy: centerY, r: 24, class: "logicInnerSymbol" }));
            const text = svgElement("text", { x: centerX, y: centerY + 9, "text-anchor": "middle", class: "logicInnerText large" });
            text.textContent = "Σ";
            group.appendChild(text);
            return;
        }
        if (component.kind === "DFF") {
            group.appendChild(svgElement("rect", { x: centerX - 24, y: centerY - 24, width: 48, height: 48, rx: 3, class: "logicInnerSymbol" }));
            group.appendChild(svgElement("path", { d: `M ${centerX - 24} ${centerY + 8} l 8 6 l -8 6`, class: "logicInnerLine" }));
            const text = svgElement("text", { x: centerX, y: centerY + 7, "text-anchor": "middle", class: "logicInnerText large" });
            text.textContent = "D";
            group.appendChild(text);
            return;
        }
        if (component.kind === "COUNTER4") {
            group.appendChild(svgElement("rect", { x: centerX - 29, y: centerY - 22, width: 58, height: 44, rx: 4, class: "logicInnerSymbol" }));
            const text = svgElement("text", { x: centerX, y: centerY - 2, "text-anchor": "middle", class: "logicInnerText" });
            text.textContent = "CTR";
            const bits = svgElement("text", { x: centerX, y: centerY + 13, "text-anchor": "middle", class: "logicInnerText small" });
            bits.textContent = "Q3…Q0";
            group.append(text, bits);
            return;
        }
        if (component.kind === "SR_LATCH" || component.kind === "JK_FF" || component.kind === "T_FF") {
            group.appendChild(svgElement("rect", { x: centerX - 25, y: centerY - 24, width: 50, height: 48, rx: 3, class: "logicInnerSymbol" }));
            if (component.kind !== "SR_LATCH") {
                group.appendChild(svgElement("path", { d: `M ${centerX - 25} ${centerY - 6} l 7 6 l -7 6`, class: "logicInnerLine" }));
            }
            const text = svgElement("text", { x: centerX + 2, y: centerY + 6, "text-anchor": "middle", class: "logicInnerText" });
            text.textContent = component.kind === "SR_LATCH" ? "SR" : component.kind === "JK_FF" ? "JK" : "T";
            group.appendChild(text);
            return;
        }
        if (component.kind === "SHIFT_REG8" || component.kind === "COMPARATOR_4BIT" || component.kind === "ADDER_4BIT" || component.kind === "BCD_TO_7SEG") {
            group.appendChild(svgElement("rect", { x: centerX - 30, y: centerY - 26, width: 60, height: 52, rx: 4, class: "logicInnerSymbol" }));
            const topTxt = svgElement("text", { x: centerX, y: centerY - 3, "text-anchor": "middle", class: "logicInnerText" });
            const subTxt = svgElement("text", { x: centerX, y: centerY + 13, "text-anchor": "middle", class: "logicInnerText small" });
            if (component.kind === "SHIFT_REG8") {
                topTxt.textContent = "SRG8";
                subTxt.textContent = String(component.props.model ?? "74HC595");
            }
            else if (component.kind === "COMPARATOR_4BIT") {
                topTxt.textContent = "COMP";
                subTxt.textContent = "A ≷ B";
            }
            else if (component.kind === "ADDER_4BIT") {
                topTxt.textContent = "Σ 4b";
                subTxt.textContent = String(component.props.model ?? "74HC283");
            }
            else {
                topTxt.textContent = "BCD→7";
                subTxt.textContent = String(component.props.model ?? "CD4511");
            }
            group.append(topTxt, subTxt);
            return;
        }
        if (component.kind === "CLOCK") {
            const high = component.state.value === 1;
            group.appendChild(svgElement("path", { d: `M ${centerX - 31} ${centerY + 10} H ${centerX - 18} V ${centerY - 10} H ${centerX} V ${centerY + 10} H ${centerX + 18} V ${centerY - 10} H ${centerX + 31}`, class: `logicClockWave${high ? " high" : ""}`, "data-dyn": "clock-wave" }));
            return;
        }
        if (component.kind === "CUSTOM") {
            group.appendChild(svgElement("rect", { x: centerX - 27, y: centerY - 21, width: 54, height: 42, rx: 3, class: "logicInnerSymbol" }));
            for (const offset of [-12, 0, 12]) {
                group.appendChild(svgElement("line", { x1: centerX - 34, y1: centerY + offset, x2: centerX - 27, y2: centerY + offset, class: "logicInnerLine" }));
                group.appendChild(svgElement("line", { x1: centerX + 27, y1: centerY + offset, x2: centerX + 34, y2: centerY + offset, class: "logicInnerLine" }));
            }
            const text = svgElement("text", { x: centerX, y: centerY + 5, "text-anchor": "middle", class: "logicInnerText" });
            text.textContent = "IC";
            group.appendChild(text);
            return;
        }
        const icon = svgElement("text", { x: centerX, y: centerY + 8, "text-anchor": "middle", class: "logicBlockSymbol" });
        icon.textContent = symbolForKind(component.kind);
        group.appendChild(icon);
    }
    function sevenSegActiveMap(component) {
        const segmentCode = {
            0x0: "abcdef", 0x1: "bc", 0x2: "abdeg", 0x3: "abcdg",
            0x4: "bcfg", 0x5: "acdfg", 0x6: "acdefg", 0x7: "abc",
            0x8: "abcdefg", 0x9: "abcdfg", 0xa: "abcefg", 0xb: "cdefg",
            0xc: "adef", 0xd: "bcdeg", 0xe: "adefg", 0xf: "aefg",
        };
        let decodedSegments = "";
        if (component.kind === "DECODED_7SEG") {
            const bits = [0, 1, 2, 3].map((index) => evaluation.pinValues.get(`${component.id}:b${index}`) ?? "Z");
            if (bits.every((value) => value === 0 || value === 1)) {
                const value = bits.reduce((sum, bit, index) => sum | (Number(bit) << index), 0);
                decodedSegments = segmentCode[value] ?? "";
            }
        }
        const activeLow = component.props.activeLow === true;
        const result = {};
        for (const pin of ["a", "b", "c", "d", "e", "f", "g"]) {
            if (component.kind === "DECODED_7SEG") {
                result[pin] = decodedSegments.includes(pin);
            }
            else {
                const value = evaluation.pinValues.get(`${component.id}:${pin}`) ?? "Z";
                result[pin] = activeLow ? value === 0 : value === 1;
            }
        }
        return result;
    }
    function renderSevenSegment(group, component, size) {
        group.appendChild(svgElement("rect", { x: 8, y: 4, width: size.width - 16, height: size.height - 8, rx: 10, class: "logicSevenBody", filter: "url(#logicShadow)" }));
        const color = normalizeIndicatorColor(component.props.color, "#ff3434");
        const activeMap = sevenSegActiveMap(component);
        const segments = {
            a: "M 37 15 H 81 L 88 22 L 81 29 H 37 L 30 22 Z",
            b: "M 84 32 V 74 L 91 81 L 98 74 V 32 L 91 25 Z",
            c: "M 84 94 V 136 L 91 143 L 98 136 V 94 L 91 87 Z",
            d: "M 37 139 H 81 L 88 146 L 81 153 H 37 L 30 146 Z",
            e: "M 20 94 V 136 L 27 143 L 34 136 V 94 L 27 87 Z",
            f: "M 20 32 V 74 L 27 81 L 34 74 V 32 L 27 25 Z",
            g: "M 37 77 H 81 L 88 84 L 81 91 H 37 L 30 84 Z",
        };
        for (const [name, d] of Object.entries(segments)) {
            group.appendChild(svgElement("path", { d, class: `logicSegment${activeMap[name] ? " active" : ""}`, "data-dyn-seg": name, style: `--logic-indicator-color:${color}` }));
        }
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
    }
    function renderHexDisplay(group, component, size) {
        group.appendChild(svgElement("rect", { x: 8, y: 4, width: size.width - 16, height: size.height - 8, rx: 10, class: "logicHexBody", filter: "url(#logicShadow)" }));
        const bits = [0, 1, 2, 3].map((index) => evaluation.pinValues.get(`${component.id}:b${index}`) ?? "Z");
        const valid = bits.every((value) => value === 0 || value === 1);
        const value = valid ? bits.reduce((sum, bit, index) => sum | (Number(bit) << index), 0) : null;
        const color = normalizeIndicatorColor(component.props.color, "#ff3434");
        const text = applyUprightText(svgElement("text", { x: size.width / 2, y: size.height / 2 + 18, "text-anchor": "middle", class: `logicHexValue${valid ? "" : " invalid"}`, "data-dyn": "hex", style: `fill:${valid ? color : "#aab2bc"};filter:drop-shadow(0 0 5px ${color})` }), component, size.width / 2, size.height / 2 + 18);
        text.textContent = value == null ? "?" : value.toString(16).toUpperCase();
        group.appendChild(text);
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
    }
    function renderLedBar10(group, component, size) {
        group.appendChild(svgElement("rect", { x: 8, y: 4, width: size.width - 16, height: size.height - 8, rx: 8, class: "logicLedBarBody", filter: "url(#logicShadow)" }));
        const activeLow = component.props.activeLow === true;
        const model = String(component.props.model ?? "GREEN");
        const baseColor = normalizeIndicatorColor(component.props.color, "#32d35a");
        for (let index = 0; index < 10; index += 1) {
            const input = evaluation.pinValues.get(`${component.id}:b${index}`) ?? "Z";
            const active = activeLow ? input === 0 : input === 1;
            const color = model === "MULTI" ? (index < 6 ? "#32d35a" : index < 8 ? "#ffd23f" : "#ff3434") : baseColor;
            group.appendChild(svgElement("rect", {
                x: 12 + index * 11.8, y: 26, width: 8, height: 68, rx: 2,
                class: `logicLedBarSegment${active ? " active" : ""}`,
                "data-dyn-bar": index,
                style: `--logic-indicator-color:${color}`,
            }));
        }
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
    }
    function renderDigitalRgbLed(group, component, size) {
        group.appendChild(svgElement("rect", { x: 8, y: 4, width: size.width - 16, height: size.height - 8, rx: 8, class: "logicBlockBody", filter: "url(#logicShadow)" }));
        const channels = ["r", "g", "b"].map((pin) => (evaluation.pinValues.get(`${component.id}:${pin}`) ?? "Z") === 1 ? 1 : 0);
        const color = channels.some(Boolean) ? `rgb(${channels[0] * 255},${channels[1] * 255},${channels[2] * 255})` : "#646d77";
        group.appendChild(svgElement("circle", { cx: size.width / 2, cy: size.height / 2, r: 24, class: `logicRgbLed${channels.some(Boolean) ? " active" : ""}`, "data-dyn": "rgb-digital", style: `--logic-indicator-color:${color}` }));
        const caption = componentCaptionPosition(component, size);
        const label = applyUprightText(svgElement("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor, class: "logicComponentLabel" }), component, caption.x, caption.y);
        label.textContent = component.label;
        group.appendChild(label);
    }
    function getInteractiveSliderSpec(kind) {
        switch (kind) {
            case "A_POTENTIOMETER":
                return { key: "position", label: "Положення повзунка", min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%`, quickBar: true };
            case "A_LDR":
                return { key: "illumination", label: "Освітленість", min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%`, quickBar: true };
            case "A_NTC":
            case "A_PTC":
                return { key: "temperatureC", label: "Температура", min: -40, max: 150, step: 1, format: (v) => `${Math.round(v)} °C`, quickBar: true };
            case "A_PHOTODIODE":
            case "A_PHOTOTRANSISTOR":
            case "A_PHOTO_DARLINGTON":
                return { key: "illumination", label: "Освітленість", min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%`, quickBar: false };
            case "A_SOLAR_CELL":
                return { key: "illumination", label: "Освітленість", min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%`, quickBar: true };
            case "A_VDC":
                return { key: "voltage", label: "Напруга", min: -24, max: 24, step: 0.1, format: (v) => `${v.toFixed(1)} В`, quickBar: true };
            case "A_PWM_SOURCE":
                return { key: "dutyCycle", label: "Заповнення PWM", min: 0.01, max: 0.99, step: 0.01, format: (v) => `${Math.round(v * 100)}%`, quickBar: true };
            default:
                return null;
        }
    }
    function createEngineeringField(label, value, options, presets, onCommit) {
        const wrap = div(`logicPropertyField${presets?.length ? " logicPresetField" : ""}`);
        const labelEl = document.createElement("label");
        labelEl.textContent = `${label}${options.unit ? `, ${options.unit}` : ""}`;
        const input = document.createElement("input");
        input.type = "text";
        input.className = "logicFieldInput";
        input.value = formatEngineering(value, options.unit ?? "");
        const errorEl = div("logicFieldError hidden");
        const validate = () => {
            const parsed = parseEngineeringValue(input.value, options);
            if (parsed.value === null || parsed.error) {
                input.classList.add("invalid");
                errorEl.textContent = parsed.error ?? "Некоректне числове значення";
                errorEl.classList.remove("hidden");
                return null;
            }
            input.classList.remove("invalid");
            errorEl.textContent = "";
            errorEl.classList.add("hidden");
            return parsed.value;
        };
        input.addEventListener("input", () => {
            input.classList.remove("invalid");
            errorEl.classList.add("hidden");
        });
        input.addEventListener("change", () => {
            const next = validate();
            if (next !== null) {
                input.value = formatEngineering(next, options.unit ?? "");
                onCommit(next);
            }
        });
        input.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                const next = validate();
                if (next !== null) {
                    input.value = formatEngineering(next, options.unit ?? "");
                    onCommit(next);
                }
            }
        });
        if (presets?.length) {
            const row = div("logicPresetRow");
            const select = document.createElement("select");
            const custom = document.createElement("option");
            custom.value = "";
            custom.textContent = "Номінал…";
            select.appendChild(custom);
            for (const preset of presets) {
                const option = document.createElement("option");
                option.value = String(preset);
                option.textContent = formatEngineering(preset, options.unit ?? "");
                if (Math.abs(preset - value) <= Math.max(1e-15, Math.abs(value) * 1e-9))
                    option.selected = true;
                select.appendChild(option);
            }
            select.addEventListener("change", () => {
                if (!select.value)
                    return;
                const next = Number(select.value);
                if (!Number.isFinite(next))
                    return;
                input.classList.remove("invalid");
                errorEl.classList.add("hidden");
                input.value = formatEngineering(next, options.unit ?? "");
                onCommit(next);
            });
            row.append(input, select);
            wrap.append(labelEl, row, errorEl);
        }
        else {
            wrap.append(labelEl, input, errorEl);
        }
        return { wrap, input, validate };
    }
    function buildLiveReadoutChips(component) {
        const chips = [];
        if (component.kind === "A_ADUC_ADC_IN") {
            const voltage = Number(component.state.measuredVoltage ?? 0);
            const code = Math.max(0, Math.min(4095, Math.round(Number(component.state.adcCode ?? 0))));
            const vref = Number(component.state.vrefVoltage ?? adapter.getAdcVref?.("auto") ?? 2.5);
            const outOfRange = component.state.outOfRange === true;
            chips.push({ key: "adc-v", text: `U = ${compactInstrumentValue(voltage, "V")}`, danger: outOfRange });
            chips.push({ key: "adc-code", text: `ADC = 0x${code.toString(16).toUpperCase().padStart(3, "0")} (${code}/4095)`, danger: outOfRange });
            chips.push({ key: "adc-vref", text: `Vref = ${vref.toFixed(2)} В` });
            if (outOfRange)
                chips.push({ key: "adc-oor", text: "ПОЗА МЕЖАМИ", danger: true });
            return chips;
        }
        if (component.kind === "ADUC_IN" || component.kind === "ADUC_OUT") {
            const pinName = String(component.props.pin ?? (component.kind === "ADUC_IN" ? "P3.2" : "P1.0"));
            const circuitVal = component.kind === "ADUC_IN"
                ? (evaluation.pinValues.get(`${component.id}:in`) ?? "Z")
                : (evaluation.pinValues.get(`${component.id}:out`) ?? "Z");
            const boardVal = adapter.readPin(pinName);
            chips.push({ key: "aduc-pin", text: `${pinName}` });
            chips.push({ key: "aduc-circuit", text: `Схема: ${circuitVal}` });
            chips.push({ key: "aduc-board", text: `Стенд: ${boardVal}` });
            const match = /^P([0-3])\.([0-7])$/i.exec(pinName.trim());
            if (match) {
                const contention = options.board.getPortContention(`P${match[1]}`, Number(match[2]));
                if (contention) {
                    chips.push({ key: "aduc-conflict", text: `Конфлікт: МК=${contention.mcuLatch}, зовн.=${contention.externalDrive}`, danger: true });
                }
            }
            return chips;
        }
        if (isAnalogKind(component.kind)) {
            const pins = getComponentPins(component, project);
            if (pins.length >= 2) {
                const first = evaluation.analogPinVoltages?.get(`${component.id}:${pins[0].id}`) ?? 0;
                const second = evaluation.analogPinVoltages?.get(`${component.id}:${pins[1].id}`) ?? 0;
                chips.push({ key: "u", text: `U = ${formatEngineering(first - second, "В")}` });
            }
            const current = evaluation.analogComponentCurrents?.get(component.id);
            const power = evaluation.analogComponentPowers?.get(component.id);
            if (current != null)
                chips.push({ key: "i", text: `I = ${formatEngineering(current, "А")}` });
            if (power != null)
                chips.push({ key: "p", text: `P = ${formatEngineering(power, "Вт")}` });
            if (component.kind === "A_VOLTMETER")
                chips.push({ key: "m", text: `Показ: ${compactInstrumentValue(Number(component.state.displayValue ?? 0), "V")}` });
            if (component.kind === "A_AMMETER")
                chips.push({ key: "m", text: `Показ: ${compactInstrumentValue(Number(component.state.displayValue ?? 0), "A")}` });
            if (component.kind === "A_FREQUENCY_METER")
                chips.push({ key: "m", text: `f = ${compactInstrumentValue(Number(component.state.frequencyHz ?? 0), "Hz")}` });
            if (component.kind === "A_OSCILLOSCOPE_2CH") {
                chips.push({ key: "sa", text: `A: ${compactInstrumentValue(Number(component.state.lastA ?? 0), "V")}` });
                chips.push({ key: "sb", text: `B: ${compactInstrumentValue(Number(component.state.lastB ?? 0), "V")}` });
            }
            if (component.kind === "A_DC_MOTOR" || component.kind === "A_DC_FAN") {
                chips.push({ key: "rpm", text: `${Math.round(Number(component.state.speedRpm ?? 0))} об/хв` });
            }
            if (component.kind === "A_HEATER") {
                chips.push({ key: "temp", text: `${Number(component.state.temperatureC ?? 25).toFixed(1)} °C` });
            }
            if (component.kind === "A_FUSE") {
                chips.push({ key: "fuse", text: component.state.blown === true ? "ПЕРЕГОРІВ" : "Справний", danger: component.state.blown === true });
            }
            if (component.kind === "A_RELAY_SPDT") {
                chips.push({ key: "rel", text: component.state.energized === true ? "COM → NO" : "COM → NC" });
            }
            if (component.kind === "A_TIMER_555") {
                chips.push({ key: "t555", text: `OUT: ${component.state.outputHigh === true ? "HIGH" : "LOW"}` });
            }
            if (component.kind === "A_MULTIMETER") {
                chips.push({ key: "xmm", text: `${formatXmmModeBadge(component)}: ${formatXmmCanvasText(component)}`, danger: component.state.overload === true });
            }
            if (component.kind === "A_FUNCTION_GEN") {
                chips.push({ key: "xfg", text: `Vout = ${compactInstrumentValue(Number(component.state.instantVoltage ?? 0), "V")}` });
            }
            if (component.kind === "A_WATTMETER") {
                chips.push({ key: "xwm-p", text: `P = ${compactInstrumentValue(Number(component.state.powerW ?? 0), "W")}` });
                chips.push({ key: "xwm-pf", text: `PF = ${Number(component.state.powerFactor ?? 1).toFixed(2)}` });
            }
            if (component.kind === "A_VOLTAGE_PROBE") {
                chips.push({ key: "prv", text: `V = ${formatSignedVoltageTag(Number(component.state.displayValue ?? 0))}` });
            }
            if (component.kind === "A_CURRENT_PROBE") {
                chips.push({ key: "pri", text: `I = ${compactInstrumentValue(Number(component.state.displayValue ?? 0), "A")}` });
            }
            if (component.kind === "A_DAC_8BIT") {
                chips.push({ key: "dac", text: `Code = ${Math.round(Number(component.state.code ?? 0))}/255` });
            }
            if (component.kind === "A_ADC_8BIT") {
                chips.push({ key: "fadc", text: `Code = 0x${Math.round(Number(component.state.code ?? 0)).toString(16).toUpperCase().padStart(2, "0")}` });
            }
            if (component.kind === "A_BRIDGE_H") {
                chips.push({ key: "hbr", text: `Режим: ${String(component.state.mode ?? "COAST")}` });
            }
            return chips;
        }
        if (component.kind === "LOGIC_ANALYZER_8CH") {
            chips.push({ key: "xla-bus", text: `BUS = ${formatXlaBusHex(component)}` });
            return chips;
        }
        const pins = getComponentPins(component, project);
        const outPins = pins.filter((pin) => pin.direction === "output");
        const displayPins = outPins.length ? outPins : pins.slice(0, 4);
        for (const pin of displayPins.slice(0, 4)) {
            const val = evaluation.pinValues.get(`${component.id}:${pin.id}`) ?? "Z";
            chips.push({ key: `pin-${pin.id}`, text: `${pin.label || pin.id} = ${val}`, danger: val === "X" });
        }
        return chips;
    }
    function updateInspectorLiveReadouts() {
        if (!inspectorOpen || !selectedId)
            return;
        const readoutsWrap = inspectorBody.querySelector("[data-inspector-readouts]");
        if (!readoutsWrap)
            return;
        const component = currentCircuit().components.find((item) => item.id === selectedId);
        if (!component)
            return;
        const chips = buildLiveReadoutChips(component);
        readoutsWrap.innerHTML = "";
        for (const chip of chips) {
            const el = document.createElement("span");
            el.className = "logicReadoutChip";
            if (chip.danger)
                el.style.color = "var(--le-danger)";
            el.textContent = chip.text;
            readoutsWrap.appendChild(el);
        }
    }
    function renderQuickSliderBar() {
        quickSliderBar.innerHTML = "";
        if (selectedIds.size !== 1 || !selectedId) {
            quickSliderBar.classList.add("hidden");
            return;
        }
        const component = currentCircuit().components.find((item) => item.id === selectedId);
        if (!component) {
            quickSliderBar.classList.add("hidden");
            return;
        }
        const spec = getInteractiveSliderSpec(component.kind);
        if (!spec || !spec.quickBar) {
            quickSliderBar.classList.add("hidden");
            return;
        }
        const titleEl = document.createElement("strong");
        titleEl.textContent = `${component.label}:`;
        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = String(spec.min);
        slider.max = String(spec.max);
        slider.step = String(spec.step);
        const currentVal = clamp(Number(component.props[spec.key] ?? spec.min), spec.min, spec.max);
        slider.value = String(currentVal);
        const readout = document.createElement("code");
        readout.textContent = spec.format(currentVal);
        let dragSnapshotted = false;
        const beginDrag = () => {
            if (dragSnapshotted)
                return;
            dragSnapshotted = true;
            snapshot();
        };
        slider.addEventListener("pointerdown", beginDrag);
        slider.addEventListener("input", () => {
            beginDrag();
            const next = clamp(Number(slider.value), spec.min, spec.max);
            component.props[spec.key] = next;
            readout.textContent = spec.format(next);
            const inspectorSlider = inspectorBody.querySelector(`input[data-live-slider="${spec.key}"]`);
            const inspectorVal = inspectorBody.querySelector(`[data-live-slider-val="${spec.key}"]`);
            const inspectorEng = inspectorBody.querySelector(`input[data-eng-key="${spec.key}"]`);
            if (inspectorSlider)
                inspectorSlider.value = String(next);
            if (inspectorVal)
                inspectorVal.textContent = spec.format(next);
            if (inspectorEng)
                inspectorEng.value = formatEngineering(next, inspectorEng.dataset.engUnit ?? "");
            evaluation = evaluateCurrent();
            updateCanvasDynamicDom();
            updateActiveScopeDialog();
            updateStatus();
            updateInspectorLiveReadouts();
            winMgr.updateAll();
        });
        slider.addEventListener("change", () => {
            dragSnapshotted = false;
            persistProject();
            if (component.kind === "A_VDC" || component.kind === "A_POTENTIOMETER") {
                refreshComponentsInPlace([component], false);
            }
        });
        quickSliderBar.append(titleEl, slider, readout);
        quickSliderBar.classList.remove("hidden");
    }
    function updateLiveHoverProbe(target) {
        if (!target || !open) {
            hudProbe.classList.add("hidden");
            return;
        }
        const pinNode = target.closest("[data-pin]");
        if (pinNode?.dataset.componentId && pinNode.dataset.pin) {
            const compId = String(pinNode.dataset.componentId);
            const pinId = String(pinNode.dataset.pin);
            const comp = currentCircuit().components.find((item) => item.id === compId);
            const key = `${compId}:${pinId}`;
            const analogV = evaluation.analogPinVoltages?.get(key);
            const digitalV = evaluation.pinValues.get(key);
            if (analogV != null && Number.isFinite(analogV)) {
                hudProbe.textContent = `${comp?.label ?? compId}.${pinId}: ${compactInstrumentValue(analogV, "V")}`;
                hudProbe.classList.remove("hidden");
                return;
            }
            if (digitalV !== undefined) {
                hudProbe.textContent = `${comp?.label ?? compId}.${pinId}: ${logicValueLabel(digitalV)}`;
                hudProbe.classList.remove("hidden");
                return;
            }
        }
        const wireNode = target.closest("[data-wire-id]");
        if (wireNode?.dataset.wireId) {
            const wire = currentCircuit().wires.find((item) => item.id === wireNode.dataset.wireId);
            if (wire) {
                const fromKey = `${wire.from.componentId}:${wire.from.pinId}`;
                const toKey = `${wire.to.componentId}:${wire.to.pinId}`;
                const analogV = evaluation.analogPinVoltages?.get(fromKey) ?? evaluation.analogPinVoltages?.get(toKey);
                if (analogV != null && Number.isFinite(analogV)) {
                    hudProbe.textContent = `U = ${compactInstrumentValue(analogV, "V")}`;
                    hudProbe.classList.remove("hidden");
                    return;
                }
                const digitalV = evaluation.pinValues.get(fromKey) ?? evaluation.pinValues.get(toKey);
                if (digitalV !== undefined) {
                    hudProbe.textContent = `Logic = ${logicValueLabel(digitalV)}`;
                    hudProbe.classList.remove("hidden");
                    return;
                }
            }
        }
        hudProbe.classList.add("hidden");
    }
    function renderProperties() {
        perfMeasure("renderProperties (інспектор)", renderInspector);
    }
    function renderInspector() {
        const component = selectedId ? currentCircuit().components.find((item) => item.id === selectedId) : null;
        const wire = selectedWireId ? currentCircuit().wires.find((item) => item.id === selectedWireId && item.mode !== "air") : null;
        if (!component && !wire && !inspectorPinnedByToolbar) {
            inspectorOpen = false;
        }
        syncInspectorVisibility();
        inspectorBody.innerHTML = "";
        propertiesPanel.innerHTML = "";
        if (!component && !wire) {
            inspectorTitle.textContent = tr("Властивості", "Properties");
            const empty = div("logicPropertiesEmpty");
            empty.textContent = tr("Нічого не вибрано", "Nothing selected");
            inspectorBody.appendChild(empty);
            return;
        }
        if (wire) {
            inspectorTitle.textContent = tr("Дріт", "Wire");
            const sec = div("logicInspectorSection");
            const inspWireNets = computeWireNetIds(currentCircuit());
            const inspNetColors = assignDistinctNetWireColors(currentCircuit(), inspWireNets, theme === "dark");
            const curStroke = resolveRoutedWireStrokeColor(wire, inspWireNets, inspNetColors) ?? "#1f2832";
            sec.append(propertyColor(tr("Колір", "Color"), normalizeWireColor(wire.color) ?? (normalizeWireColor(curStroke) ?? "#1f2832"), (value) => {
                snapshot();
                applyNetWireColor(wire, value);
                netColorCache = null;
                persistProject();
                updateCanvasDynamicDom();
            }));
            const fromComp = currentCircuit().components.find((c) => c.id === wire.from.componentId);
            const toComp = currentCircuit().components.find((c) => c.id === wire.to.componentId);
            sec.append(propertyReadOnly(tr("Від", "From"), `${fromComp?.label ?? wire.from.componentId}.${wire.from.pinId}`));
            sec.append(propertyReadOnly(tr("До", "To"), `${toComp?.label ?? wire.to.componentId}.${wire.to.pinId}`));
            const remove = textButton(tr("Видалити дріт", "Delete Wire"), "logicDangerButton");
            remove.addEventListener("click", deleteSelection);
            sec.appendChild(remove);
            inspectorBody.appendChild(sec);
            return;
        }
        if (!component)
            return;
        const fallbackCompTitle = getAnalogDefinition(component.kind)?.title ?? COMPONENT_LIBRARY.find((e) => e.kind === component.kind)?.title ?? component.kind;
        inspectorTitle.textContent = `${component.label} — ${translateComponentTitle(component.kind, fallbackCompTitle)}`;
        // Section 1: Live readouts
        const chips = buildLiveReadoutChips(component);
        if (chips.length) {
            const liveSection = div("logicInspectorSection");
            const readoutsWrap = div("logicInspectorReadouts");
            readoutsWrap.dataset.inspectorReadouts = "1";
            for (const chip of chips) {
                const el = document.createElement("span");
                el.className = "logicReadoutChip";
                if (chip.danger)
                    el.style.color = "var(--le-danger)";
                el.textContent = chip.text;
                readoutsWrap.appendChild(el);
            }
            liveSection.appendChild(readoutsWrap);
            inspectorBody.appendChild(liveSection);
        }
        // Section 2: General (Name, Variant, Rotation)
        const generalSection = div("logicInspectorSection");
        generalSection.append(propertyInput(tr("Назва", "Label"), component.label, (value) => {
            snapshot();
            component.label = value.trim() || component.kind;
            persistProject();
            refreshComponentsInPlace([component], false);
        }));
        const indicatorVariants = componentBrowserVariants(component.kind);
        if (indicatorVariants.length) {
            const selectedVariant = indicatorVariants.find((variant) => variant.id === component.props.model) ?? indicatorVariants[0];
            generalSection.append(propertySelect(tr("Варіант / колір", "Variant / Color"), selectedVariant.title, indicatorVariants.map((variant) => variant.title), (value) => {
                const variant = indicatorVariants.find((entry) => entry.title === value);
                if (!variant)
                    return;
                snapshot();
                Object.assign(component.props, variant.props);
                persistProject();
                refreshComponentsInPlace([component], false);
            }));
        }
        generalSection.append(propertyReadOnly(tr("Поворот", "Rotation"), `${component.rotation ?? 0}°`));
        const rotateButton = textButton(tr("Повернути на 90° (Ctrl+R)", "Rotate 90° (Ctrl+R)"), "logicSecondaryButton");
        rotateButton.addEventListener("click", rotateSelectionClockwise);
        generalSection.appendChild(rotateButton);
        inspectorBody.appendChild(generalSection);
        // Section 3: Interactive live slider (if applicable)
        const sliderSpec = getInteractiveSliderSpec(component.kind);
        if (sliderSpec) {
            const sliderSection = div("logicInspectorSection");
            const field = div("logicRangeField");
            const lbl = document.createElement("label");
            lbl.textContent = sliderSpec.label;
            const row = div("logicRangeRow");
            const range = document.createElement("input");
            range.type = "range";
            range.min = String(sliderSpec.min);
            range.max = String(sliderSpec.max);
            range.step = String(sliderSpec.step);
            const curVal = clamp(Number(component.props[sliderSpec.key] ?? sliderSpec.min), sliderSpec.min, sliderSpec.max);
            range.value = String(curVal);
            range.dataset.liveSlider = sliderSpec.key;
            const valTag = document.createElement("code");
            valTag.dataset.liveSliderVal = sliderSpec.key;
            valTag.textContent = sliderSpec.format(curVal);
            let sliderSnapshotted = false;
            const startSliderDrag = () => {
                if (sliderSnapshotted)
                    return;
                sliderSnapshotted = true;
                snapshot();
            };
            range.addEventListener("pointerdown", startSliderDrag);
            range.addEventListener("input", () => {
                startSliderDrag();
                const next = clamp(Number(range.value), sliderSpec.min, sliderSpec.max);
                component.props[sliderSpec.key] = next;
                valTag.textContent = sliderSpec.format(next);
                const quickRange = quickSliderBar.querySelector("input[type='range']");
                const quickCode = quickSliderBar.querySelector("code");
                const inspectorEng = inspectorBody.querySelector(`input[data-eng-key="${sliderSpec.key}"]`);
                if (quickRange)
                    quickRange.value = String(next);
                if (quickCode)
                    quickCode.textContent = sliderSpec.format(next);
                if (inspectorEng)
                    inspectorEng.value = formatEngineering(next, inspectorEng.dataset.engUnit ?? "");
                evaluation = evaluateCurrent();
                updateCanvasDynamicDom();
                updateActiveScopeDialog();
                updateStatus();
                updateInspectorLiveReadouts();
            });
            range.addEventListener("change", () => {
                sliderSnapshotted = false;
                persistProject();
                if (component.kind === "A_VDC" || component.kind === "A_POTENTIOMETER") {
                    refreshComponentsInPlace([component], false);
                }
            });
            row.append(range, valTag);
            field.append(lbl, row);
            sliderSection.appendChild(field);
            inspectorBody.appendChild(sliderSection);
        }
        // Section 4: Domain-specific parameters
        const paramsSection = div("logicInspectorSection");
        if (component.kind === "A_ADUC_ADC_IN") {
            const ainLabels = Array.from({ length: 8 }, (_, ch) => `AIN${ch}`);
            const curCh = Math.max(0, Math.min(7, Math.round(Number(component.props.channel ?? 0))));
            paramsSection.append(propertySelect("Канал АЦП", ainLabels[curCh], ainLabels, (label) => {
                const idx = ainLabels.indexOf(label);
                if (idx < 0)
                    return;
                snapshot();
                component.props.channel = idx;
                persistProject();
                refreshComponentsInPlace([component], false);
            }));
            const vrefLabels = ["auto (ADCCON1.6)", "2.5V", "5.0V"];
            const vrefValues = ["auto", "2.5V", "5.0V"];
            const curVref = String(component.props.vrefMode ?? "auto");
            const curVrefIdx = Math.max(0, vrefValues.indexOf(curVref));
            paramsSection.append(propertySelect("Опорна напруга Vref", vrefLabels[curVrefIdx], vrefLabels, (label) => {
                const idx = Math.max(0, vrefLabels.indexOf(label));
                snapshot();
                component.props.vrefMode = vrefValues[idx];
                persistProject();
                refreshComponentsInPlace([component], false);
            }));
            const rField = createEngineeringField("Вхідний опір", Number(component.props.inputResistance ?? 10000000), { min: 1000, max: 1e12, unit: "Ω", allowNegative: false, allowZero: false }, [100000, 1000000, 10000000], (next) => {
                snapshot();
                component.props.inputResistance = next;
                persistProject();
                refreshComponentsInPlace([component], false);
            });
            paramsSection.appendChild(rField.wrap);
        }
        else if (isAnalogKind(component.kind)) {
            const definition = getAnalogDefinition(component.kind);
            if (definition.models?.length) {
                const modelOptions = definition.models.map((model) => model.title);
                const selectedModel = definition.models.find((model) => model.id === component.props.model) ?? definition.models[0];
                paramsSection.append(propertySelect(tr("Модель", "Model"), selectedModel.title, modelOptions, (value) => {
                    const model = definition.models?.find((entry) => entry.title === value);
                    if (!model)
                        return;
                    snapshot();
                    Object.assign(component.props, model.parameters, { model: model.id });
                    resetAnalogHistory(component);
                    persistProject();
                    refreshComponentsInPlace([component], false);
                }));
            }
            for (const control of definition.controls ?? []) {
                const allowNeg = control.min < 0;
                const allowZero = control.min <= 0 && control.max >= 0;
                const eng = createEngineeringField(control.label, Number(component.props[control.key] ?? definition.defaultParameters[control.key] ?? 0), { min: control.min, max: control.max, unit: control.unit, allowNegative: allowNeg, allowZero }, control.presets, (next) => {
                    snapshot();
                    component.props[control.key] = next;
                    resetAnalogHistory(component);
                    persistProject();
                    refreshComponentsInPlace([component], false);
                });
                eng.input.dataset.engKey = control.key;
                eng.input.dataset.engUnit = control.unit ?? "";
                paramsSection.appendChild(eng.wrap);
            }
            if (["A_SWITCH", "A_DPST_SWITCH"].includes(component.kind)) {
                const toggle = textButton(component.state.closed === true ? "Розімкнути" : "Замкнути", "logicPrimaryButton");
                toggle.addEventListener("click", () => toggleSwitchComponent(component));
                paramsSection.appendChild(toggle);
            }
            if (component.kind === "A_PUSH_BUTTON") {
                paramsSection.append(propertyReadOnly("Стан", component.state.pressed === true ? "Натиснута" : "Відпущена"));
            }
            if (component.kind === "A_SPDT_SWITCH" || component.kind === "A_DPDT_SWITCH") {
                const toggle = textButton(Number(component.state.position ?? 0) === 0 ? "Перемкнути на B" : "Перемкнути на A", "logicPrimaryButton");
                toggle.addEventListener("click", () => toggleSwitchComponent(component));
                paramsSection.appendChild(toggle);
            }
            if (component.kind === "A_ROTARY_SWITCH_1P4T") {
                const pos = Math.max(0, Math.min(3, Math.round(Number(component.state.position ?? 0))));
                const toggle = textButton(`Позиція T${pos + 1} → далі`, "logicPrimaryButton");
                toggle.addEventListener("click", () => toggleSwitchComponent(component));
                paramsSection.appendChild(toggle);
            }
            if (component.kind === "A_FUSE" && component.state.blown === true) {
                const resetFuse = textButton("Замінити запобіжник", "logicPrimaryButton");
                resetFuse.addEventListener("click", () => {
                    snapshot();
                    component.state.blown = false;
                    persistProject();
                    refreshComponentsInPlace([component], false);
                });
                paramsSection.appendChild(resetFuse);
            }
            if (["A_VOLTMETER", "A_AMMETER", "A_FREQUENCY_METER"].includes(component.kind)) {
                const labels = ["Горизонтально", "Вертикально", "Діагонально"];
                const values = ["horizontal", "vertical", "diagonal"];
                const current = String(component.props.terminalLayout ?? "horizontal");
                paramsSection.append(propertySelect("Розташування контактів", labels[values.indexOf(current)] ?? labels[0], labels, (label) => {
                    snapshot();
                    component.props.terminalLayout = values[Math.max(0, labels.indexOf(label))];
                    persistProject();
                    refreshComponentsInPlace([component], true);
                }));
            }
            if (component.kind === "A_OSCILLOSCOPE_2CH") {
                paramsSection.append(propertySelect("Режим", String(component.props.mode ?? "YT"), ["YT", "XY"], (value) => { snapshot(); component.props.mode = value; persistProject(); refreshComponentsInPlace([component], false); }));
                paramsSection.append(propertySelect("Тригер", String(component.props.triggerSource ?? "A"), ["A", "B", "EXT"], (value) => { snapshot(); component.props.triggerSource = value; persistProject(); refreshComponentsInPlace([component], false); }));
                const openScope = textButton("Відкрити осцилограф", "logicPrimaryButton");
                openScope.addEventListener("click", () => openFullOscilloscopeDialog(component));
                paramsSection.appendChild(openScope);
            }
            else if (BENCH_INSTRUMENT_KINDS.has(component.kind)) {
                const openInst = textButton("Панель приладу…", "logicPrimaryButton");
                openInst.addEventListener("click", () => openBenchInstrumentForComponent(component));
                paramsSection.appendChild(openInst);
            }
        }
        else if (component.kind === "LOGIC_ANALYZER_8CH") {
            const openInst = textButton("Панель приладу…", "logicPrimaryButton");
            openInst.addEventListener("click", () => openBenchInstrumentForComponent(component));
            paramsSection.appendChild(openInst);
        }
        if (["AND", "OR", "NAND", "NOR", "XOR", "XNOR"].includes(component.kind)) {
            paramsSection.append(propertyNumber("Кількість входів", Number(component.props.inputCount ?? 2), 2, 8, (value) => {
                snapshot();
                component.props.inputCount = Math.round(value);
                removeInvalidWires(component);
                persistProject();
                refreshComponentsInPlace([component], true);
            }));
        }
        if (component.kind === "CLOCK") {
            paramsSection.append(propertyNumber("Частота, Гц", Number(component.props.frequencyHz ?? 1), 0.1, 100, (value) => {
                snapshot();
                component.props.frequencyHz = value;
                persistProject();
                refreshComponentsInPlace([component], false);
            }, 0.1));
        }
        if (component.kind === "DIP4") {
            paramsSection.append(propertyNumber("Значення 0…15", Number(component.state.value ?? 0), 0, 15, (value) => {
                snapshot();
                component.state.value = Math.round(value) & 0x0f;
                persistProject();
                applyLiveActuationUpdate();
            }));
        }
        if (component.kind === "ADUC_IN" || component.kind === "ADUC_OUT") {
            paramsSection.append(propertySelect("Контакт ADuC841", String(component.props.pin ?? (component.kind === "ADUC_IN" ? "P3.2" : "P1.0")), PIN_OPTIONS, (value) => {
                snapshot();
                component.props.pin = value;
                persistProject();
                refreshComponentsInPlace([component], false);
            }));
        }
        if (EDITABLE_BUILTIN_KINDS.has(component.kind)) {
            const expand = textButton("Розкрити внутрішню схему", "logicPrimaryButton");
            expand.addEventListener("click", () => {
                snapshot();
                const circuitId = expandBuiltinComponent(project, currentCircuitId, component.id);
                if (!circuitId)
                    return;
                persistProject();
                renderAll();
                enterCircuit(circuitId);
            });
            paramsSection.appendChild(expand);
        }
        if (component.kind === "CUSTOM" && component.subcircuitId) {
            const enter = textButton("Відкрити мікросхему", "logicPrimaryButton");
            enter.addEventListener("click", () => enterCircuit(component.subcircuitId));
            paramsSection.appendChild(enter);
        }
        if (paramsSection.childElementCount > 0)
            inspectorBody.appendChild(paramsSection);
        // Section 5: Actions
        const actionsSection = div("logicInspectorSection");
        const mmUnit = tr("мм", "mm");
        actionsSection.append(propertyReadOnly("X / Y", `${formatWorldMm(component.x)} / ${formatWorldMm(component.y)} ${mmUnit}`));
        const actions = div("logicPropertyActions");
        const duplicate = textButton(tr("Дублювати", "Duplicate"), "logicSecondaryButton");
        const remove = textButton(tr("Видалити", "Delete"), "logicDangerButton");
        duplicate.addEventListener("click", duplicateSelection);
        remove.addEventListener("click", deleteSelection);
        actions.append(duplicate, remove);
        actionsSection.appendChild(actions);
        inspectorBody.appendChild(actionsSection);
    }
    function hasAnalogToDigitalWire(circuit) {
        if (!circuit)
            return false;
        const byId = new Map(circuit.components.map((item) => [item.id, item]));
        for (const wire of circuit.wires) {
            const fromComp = byId.get(wire.from.componentId);
            const toComp = byId.get(wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            if (isAnalogKind(fromComp.kind) && !isAnalogKind(toComp.kind)) {
                const toPin = getComponentPins(toComp, project).find((pin) => pin.id === wire.to.pinId);
                if (toPin?.direction === "input")
                    return true;
            }
            if (!isAnalogKind(fromComp.kind) && isAnalogKind(toComp.kind)) {
                const fromPin = getComponentPins(fromComp, project).find((pin) => pin.id === wire.from.pinId);
                if (fromPin?.direction === "input")
                    return true;
            }
        }
        return false;
    }
    function pushAdcChannelsToAdapter(analog) {
        const activeChannels = analog.adcChannelVoltages;
        if (!activeChannels || activeChannels.size === 0) {
            adapter.releaseAdcChannels?.();
            return;
        }
        for (let ch = 0; ch <= 7; ch += 1) {
            const reading = activeChannels.get(ch);
            if (reading) {
                adapter.setAdcVoltage?.(ch, reading.voltage, reading.vrefMode);
            }
            else {
                adapter.setAdcVoltage?.(ch, null);
            }
        }
    }
    function evaluateCircuitMixed(circuitId, isRoot, forceStep = false) {
        return perfMeasure("evaluateCircuitMixed (симуляція)", () => evaluateCircuitMixedImpl(circuitId, isRoot, forceStep));
    }
    function evaluateCircuitMixedImpl(circuitId, isRoot, forceStep = false) {
        const circuit = project.circuits[circuitId];
        const hasA2D = hasAnalogToDigitalWire(circuit);
        const shouldStep = running || forceStep;
        const liveAdapter = isRoot && shouldStep ? adapter : undefined;
        const digital1 = hasA2D
            ? evaluateCircuit(project, circuitId, isRoot ? readOnlyAdapter : undefined)
            : (shouldStep
                ? stepLogicProject(project, circuitId, liveAdapter)
                : evaluateCircuit(project, circuitId, isRoot ? readOnlyAdapter : undefined));
        const analog = evaluateAnalogCircuit(project, circuitId, {
            timeSeconds: simulationTimeSeconds,
            dtSeconds: lastAnalogStepSeconds,
            advanceState: shouldStep,
            integrationMethod,
            digitalPinValues: digital1.pinValues,
            adcVrefAuto: adapter.getAdcVref?.("auto") ?? 2.5,
        });
        if (isRoot && shouldStep) {
            pushAdcChannelsToAdapter(analog);
        }
        else if (isRoot && !running) {
            adapter.releaseAll();
        }
        const finalDigital = hasA2D
            ? (shouldStep
                ? stepLogicProject(project, circuitId, liveAdapter, analog.pinVoltages)
                : evaluateCircuit(project, circuitId, isRoot ? readOnlyAdapter : undefined, {}, 0, [], analog.pinVoltages))
            : digital1;
        finalDigital.analogPinVoltages = analog.pinVoltages;
        finalDigital.analogComponentCurrents = analog.componentCurrents;
        finalDigital.analogComponentPowers = analog.componentPowers;
        finalDigital.analogErrors = analog.errors;
        finalDigital.analogConverged = analog.converged;
        finalDigital.warnings.push(...analog.warnings);
        if (circuitId === currentCircuitId)
            recordInstrumentSamples(finalDigital);
        return finalDigital;
    }
    function evaluateCurrent() {
        return evaluateCircuitMixed(currentCircuitId, currentCircuitId === project.rootCircuitId);
    }
    function displayComponentValue(component) {
        if (component.kind === "LED" || component.kind === "PROBE" || component.kind === "PORT_OUT" || component.kind === "ADUC_IN") {
            return evaluation.pinValues.get(`${component.id}:in`) ?? "Z";
        }
        if (component.kind === "SWITCH" || component.kind === "BUTTON" || component.kind === "CLOCK") {
            return component.state.value === 1 ? 1 : 0;
        }
        return "Z";
    }
    function isInteractiveDragActive() {
        return Boolean(dragState ||
            wireDragState ||
            bendDragState ||
            marqueeState ||
            panState ||
            performance.now() < wheelZoomActiveUntil);
    }
    function advanceClocks(now) {
        let clocksChanged = false;
        const speed = Math.max(0.05, simSpeedMultiplier);
        for (const circuit of Object.values(project.circuits)) {
            for (const component of circuit.components) {
                if (component.kind !== "CLOCK")
                    continue;
                const frequency = clamp(Number(component.props.frequencyHz ?? 1), 0.1, 100);
                const halfPeriod = 500 / (frequency * speed);
                let last = clockLastToggleMs.get(component.id);
                if (last === undefined) {
                    clockLastToggleMs.set(component.id, now);
                    last = now;
                }
                if (now - last >= halfPeriod) {
                    component.state.value = component.state.value === 1 ? 0 : 1;
                    clockLastToggleMs.set(component.id, now);
                    clocksChanged = true;
                }
            }
        }
        return clocksChanged;
    }
    function dynQ(group, selector) {
        let cache = dynQueryCache.get(group);
        if (!cache) {
            cache = new Map();
            dynQueryCache.set(group, cache);
        }
        if (cache.has(selector)) {
            const hit = cache.get(selector) ?? null;
            if (!hit || hit.isConnected)
                return hit;
        }
        const found = group.querySelector(selector);
        cache.set(selector, found);
        return found;
    }
    function setDynText(el, text) {
        if (el.textContent !== text)
            el.textContent = text;
    }
    function setDynAttr(el, name, value) {
        if (el.getAttribute(name) !== value)
            el.setAttribute(name, value);
    }
    function setValueClass(el, val) {
        const cls = `value-${val}`;
        if (el.classList.contains(cls))
            return;
        el.classList.remove("value-0", "value-1", "value-X", "value-Z");
        el.classList.add(cls);
    }
    function getCachedNetColors(circuit) {
        const dark = theme === "dark";
        if (!netColorCache ||
            netColorCache.wires !== circuit.wires ||
            netColorCache.len !== circuit.wires.length ||
            netColorCache.version !== wireStructureVersion ||
            netColorCache.dark !== dark) {
            const netIds = computeWireNetIds(circuit);
            netColorCache = {
                wires: circuit.wires,
                len: circuit.wires.length,
                version: wireStructureVersion,
                dark,
                netIds,
                colors: assignDistinctNetWireColors(circuit, netIds, dark),
            };
        }
        return netColorCache;
    }
    function componentHasDynamicDom(comp) {
        if (DYNAMIC_COMPONENT_KINDS.has(comp.kind))
            return true;
        if (!isAnalogKind(comp.kind))
            return false;
        if (isVariableAnalogComponent(comp.kind))
            return true;
        return resolveStatefulAnalogSymbol(comp.kind, comp.props, comp.state, 0) !== null;
    }
    function getSvgDomCache() {
        if (svgDomCache && svgDomCache.version === wireStructureVersion) {
            return svgDomCache;
        }
        const compGroupsById = new Map();
        const dynComponents = [];
        svg.querySelectorAll(".logicComponent").forEach((group) => {
            const compId = group.dataset.componentId;
            if (!compId || compId === "__placement_preview")
                return;
            compGroupsById.set(compId, group);
            const comp = findComponentFast(compId);
            if (comp && componentHasDynamicDom(comp)) {
                dynComponents.push({ compId, group });
            }
        });
        const wireGroupsById = new Map();
        const routedWires = [];
        svg.querySelectorAll(".logicWireGroup").forEach((group) => {
            const wireId = group.dataset.wireId;
            if (!wireId)
                return;
            wireGroupsById.set(wireId, group);
            if (!group.classList.contains("air")) {
                const visible = dynQ(group, ".logicWire");
                if (visible)
                    routedWires.push({ wireId, visible });
            }
        });
        const digitalPins = Array.from(svg.querySelectorAll(".logicPinGroup:not(.analog) .logicPin"));
        const junctionDots = Array.from(svg.querySelectorAll(".logicJunctionDot"));
        const nodeVoltageTags = Array.from(svg.querySelectorAll(".logicNodeVoltageTag"));
        svgDomCache = {
            version: wireStructureVersion,
            compGroupsById,
            wireGroupsById,
            digitalPins,
            routedWires,
            junctionDots,
            dynComponents,
            nodeVoltageTags,
        };
        return svgDomCache;
    }
    function syncSelectionDom() {
        const dom = getSvgDomCache();
        const circuit = currentCircuit();
        const symScale = getCircuitSymbolScale(project, currentCircuitId);
        for (const [compId, group] of dom.compGroupsById) {
            const isSel = selectedIds.has(compId);
            if (group.classList.contains("selected") !== isSel) {
                group.classList.toggle("selected", isSel);
            }
            const existingBox = group.querySelector(":scope > .logicSelectionBox");
            if (isSel && !existingBox) {
                const comp = findComponentFast(compId);
                if (comp) {
                    const size = getComponentSize(comp, project);
                    const hitbox = componentHitboxBounds(comp, size);
                    const selPad = 4 * symScale;
                    const box = svgElement("rect", {
                        x: hitbox.x - selPad,
                        y: hitbox.y - selPad,
                        width: hitbox.width + selPad * 2,
                        height: hitbox.height + selPad * 2,
                        class: "logicSelectionBox",
                        "pointer-events": "none",
                    });
                    const hbEl = group.querySelector(":scope > .logicComponentHitbox");
                    if (hbEl && hbEl.nextSibling)
                        group.insertBefore(box, hbEl.nextSibling);
                    else
                        group.appendChild(box);
                }
            }
            else if (!isSel && existingBox) {
                existingBox.remove();
            }
        }
        const wiresById = new Map(circuit.wires.map((w) => [w.id, w]));
        for (const [wireId, group] of dom.wireGroupsById) {
            if (group.classList.contains("air"))
                continue;
            const isSel = selectedWireIds.has(wireId);
            if (group.classList.contains("selected") !== isSel) {
                group.classList.toggle("selected", isSel);
            }
            const handles = group.querySelectorAll(".logicWireBendHandle");
            if (isSel && handles.length === 0) {
                const wire = wiresById.get(wireId);
                if (wire) {
                    const from = resolveWireEndpointPosition(circuit, wire.from);
                    const to = resolveWireEndpointPosition(circuit, wire.to);
                    if (from && to) {
                        const route = wireRoute(wire, from, to);
                        route.handles.forEach((point, index) => {
                            group.appendChild(svgElement("rect", {
                                x: point.x - 2.5,
                                y: point.y - 2.5,
                                width: 5,
                                height: 5,
                                rx: 0.75,
                                class: "logicWireBendHandle",
                                "data-wire-id": wire.id,
                                "data-wire-bend-index": index,
                            }));
                        });
                    }
                }
            }
            else if (!isSel && handles.length > 0) {
                handles.forEach((h) => h.remove());
            }
        }
        svg.querySelectorAll(".msCanvasTextNote[data-note-id]").forEach((g) => {
            g.classList.toggle("selected", g.dataset.noteId === selectedNoteId);
        });
        libraryPanel.querySelectorAll(".logicInUseItem[data-comp-id]").forEach((btn) => {
            btn.classList.toggle("active", selectedIds.has(btn.dataset.compId ?? ""));
        });
        updateToolbarState();
        updateInUseSelect();
        spreadsheetDock.updateLive();
    }
    function updateCanvasDynamicDom() {
        perfMeasure("updateCanvasDynamicDom", updateCanvasDynamicDomImpl);
    }
    function updateCanvasDynamicDomImpl() {
        const circuit = currentCircuit();
        const dom = getSvgDomCache();
        // Update digital pin level classes in-place
        for (const circle of dom.digitalPins) {
            const compId = circle.dataset.componentId;
            const pinId = circle.dataset.pin;
            if (!compId || !pinId)
                continue;
            const val = evaluation.pinValues.get(`${compId}:${pinId}`) ?? "Z";
            setValueClass(circle, val);
        }
        // Update routed wire conflict states in-place while preserving distinct net colors
        const wiresById = new Map(circuit.wires.map((wire) => [wire.id, wire]));
        const { netIds: dynWireNetIds, colors: dynNetColors } = getCachedNetColors(circuit);
        for (const { wireId, visible } of dom.routedWires) {
            const wire = wiresById.get(wireId);
            if (!wire)
                continue;
            const conflict = wireHasConflict(wire);
            if (visible.classList.contains("conflict") !== conflict)
                visible.classList.toggle("conflict", conflict);
            const netId = dynWireNetIds.get(wire.id) ?? wire.id;
            const stroke = conflict
                ? "#d74242"
                : (dynNetColors.get(netId) ?? dynNetColors.get(wire.id) ?? normalizeWireColor(wire.color) ?? "");
            if (visible.dataset.dynStroke !== stroke) {
                visible.dataset.dynStroke = stroke;
                if (stroke)
                    visible.style.stroke = stroke;
                else
                    visible.style.removeProperty("stroke");
            }
        }
        for (const dot of dom.junctionDots) {
            if (dot.classList.contains("net-highlighted"))
                continue;
            const netId = dot.dataset.netId ?? "";
            const fill = netId ? (dynNetColors.get(netId) ?? "") : "";
            if (dot.dataset.dynFill !== fill) {
                dot.dataset.dynFill = fill;
                if (fill)
                    dot.style.fill = fill;
                else
                    dot.style.removeProperty("fill");
            }
        }
        // Update dynamic component indicators, meters, scopes, glows, and ADuC ADC readouts in-place
        for (const { compId, group } of dom.dynComponents) {
            const component = findComponentFast(compId);
            if (!component)
                continue;
            if (component.kind === "LED") {
                const led = dynQ(group, '[data-dyn="led"]');
                if (led) {
                    const val = displayComponentValue(component);
                    setValueClass(led, val);
                }
            }
            else if (component.kind === "PROBE" || component.kind === "PORT_OUT") {
                const probe = dynQ(group, '[data-dyn="probe"]');
                if (probe) {
                    const val = displayComponentValue(component);
                    setDynText(probe, logicValueLabel(val));
                    setValueClass(probe, val);
                }
            }
            else if (component.kind === "SEVEN_SEG" || component.kind === "DECODED_7SEG") {
                const activeMap = sevenSegActiveMap(component);
                group.querySelectorAll("[data-dyn-seg]").forEach((seg) => {
                    const name = seg.dataset.dynSeg;
                    if (name)
                        seg.classList.toggle("active", Boolean(activeMap[name]));
                });
            }
            else if (component.kind === "HEX_DISPLAY") {
                const hexEl = dynQ(group, '[data-dyn="hex"]');
                if (hexEl) {
                    const bits = [0, 1, 2, 3].map((index) => evaluation.pinValues.get(`${component.id}:b${index}`) ?? "Z");
                    const valid = bits.every((value) => value === 0 || value === 1);
                    const value = valid ? bits.reduce((sum, bit, index) => sum | (Number(bit) << index), 0) : null;
                    const color = normalizeIndicatorColor(component.props.color, "#ff3434");
                    setDynText(hexEl, value == null ? "?" : value.toString(16).toUpperCase());
                    hexEl.classList.toggle("invalid", !valid);
                    setDynAttr(hexEl, "style", `fill:${valid ? color : "#aab2bc"};filter:drop-shadow(0 0 5px ${color})`);
                }
            }
            else if (component.kind === "LED_BAR10") {
                const activeLow = component.props.activeLow === true;
                group.querySelectorAll("[data-dyn-bar]").forEach((bar) => {
                    const index = Number(bar.dataset.dynBar);
                    const input = evaluation.pinValues.get(`${component.id}:b${index}`) ?? "Z";
                    bar.classList.toggle("active", activeLow ? input === 0 : input === 1);
                });
            }
            else if (component.kind === "RGB_LED_DIGITAL") {
                const rgbEl = dynQ(group, '[data-dyn="rgb-digital"]');
                if (rgbEl) {
                    const channels = ["r", "g", "b"].map((pin) => (evaluation.pinValues.get(`${component.id}:${pin}`) ?? "Z") === 1 ? 1 : 0);
                    const on = channels.some(Boolean);
                    const color = on ? `rgb(${channels[0] * 255},${channels[1] * 255},${channels[2] * 255})` : "#646d77";
                    rgbEl.classList.toggle("active", on);
                    setDynAttr(rgbEl, "style", `--logic-indicator-color:${color}`);
                }
            }
            else if (component.kind === "SWITCH" || component.kind === "BUTTON") {
                const active = component.state.value === 1;
                const size = getComponentBaseSize(component, project);
                const track = dynQ(group, '[data-dyn="dig-switch-track"]');
                if (track)
                    track.classList.toggle("active", active);
                const knob = dynQ(group, '[data-dyn="dig-switch-knob"]');
                if (knob)
                    setDynAttr(knob, "cx", active ? String(size.width - 29) : "29");
            }
            else if (component.kind === "DIP4") {
                const bits = Number(component.state.value ?? 0) & 0x0f;
                group.querySelectorAll("[data-dyn-dip-slider]").forEach((slider) => {
                    const bit = Number(slider.dataset.dynDipSlider);
                    if (!Number.isInteger(bit) || bit < 0 || bit >= 4)
                        return;
                    const bitActive = ((bits >>> bit) & 1) === 1;
                    setDynAttr(slider, "y", bitActive ? "28" : "50");
                    slider.classList.toggle("active", bitActive);
                });
            }
            else if (component.kind === "CLOCK") {
                const wave = dynQ(group, '[data-dyn="clock-wave"]');
                if (wave)
                    wave.classList.toggle("high", component.state.value === 1);
            }
            else if (component.kind === "A_ADUC_ADC_IN") {
                const outOfRange = component.state.outOfRange === true;
                const channel = Math.max(0, Math.min(7, Math.round(Number(component.props.channel ?? 0))));
                const code = Math.max(0, Math.min(4095, Math.round(Number(component.state.adcCode ?? 0))));
                const hex = code.toString(16).toUpperCase().padStart(3, "0");
                const voltage = Number(component.state.measuredVoltage ?? 0);
                group.classList.toggle("logicAducAdcOutOfRange", outOfRange);
                const bodyRect = dynQ(group, '[data-dyn="aduc-adc-body"]');
                if (bodyRect)
                    bodyRect.classList.toggle("logicAducAdcOutOfRange", outOfRange);
                const codeEl = dynQ(group, '[data-dyn="aduc-adc-code"]');
                if (codeEl)
                    setDynText(codeEl, `AIN${channel} 0x${hex}`);
                const voltEl = dynQ(group, '[data-dyn="aduc-adc-voltage"]');
                if (voltEl)
                    setDynText(voltEl, `${compactInstrumentValue(voltage, "V")}${outOfRange ? " !" : ""}`);
            }
            else if (component.kind === "A_VOLTMETER" || component.kind === "A_AMMETER" || component.kind === "A_FREQUENCY_METER") {
                const display = dynQ(group, '[data-dyn="meter-display"]');
                if (display) {
                    const value = component.kind === "A_FREQUENCY_METER"
                        ? Number(component.state.frequencyHz ?? 0)
                        : Number(component.state.displayValue ?? 0);
                    const unit = component.kind === "A_VOLTMETER" ? "V" : component.kind === "A_AMMETER" ? "A" : "Hz";
                    setDynText(display, compactInstrumentValue(value, unit));
                }
            }
            else if (component.kind === "A_MULTIMETER") {
                const display = dynQ(group, '[data-dyn="xmm-display"]');
                if (display)
                    setDynText(display, formatXmmCanvasText(component));
                const modeEl = dynQ(group, '[data-dyn="xmm-mode"]');
                if (modeEl)
                    setDynText(modeEl, `XMM · ${formatXmmModeBadge(component)}`);
            }
            else if (component.kind === "A_FUNCTION_GEN") {
                const display = dynQ(group, '[data-dyn="xfg-display"]');
                if (display)
                    setDynText(display, formatXfgCanvasSummary(component));
                const wave = dynQ(group, '[data-dyn="xfg-wave"]');
                if (wave)
                    setDynAttr(wave, "d", buildXfgMiniWavePath(component));
            }
            else if (component.kind === "A_WATTMETER") {
                const pEl = dynQ(group, '[data-dyn="xwm-power"]');
                if (pEl)
                    setDynText(pEl, compactInstrumentValue(Number(component.state.powerW ?? 0), "W"));
                const pfEl = dynQ(group, '[data-dyn="xwm-pf"]');
                if (pfEl)
                    setDynText(pfEl, `PF ${Number(component.state.powerFactor ?? 1).toFixed(2)}`);
            }
            else if (component.kind === "A_VOLTAGE_PROBE") {
                const pv = dynQ(group, '[data-dyn="probe-v"]');
                if (pv) {
                    const v = Number(component.state.displayValue ?? evaluation.analogPinVoltages?.get(`${component.id}:1`) ?? 0);
                    setDynText(pv, `V = ${formatSignedVoltageTag(v)}`);
                }
            }
            else if (component.kind === "A_CURRENT_PROBE") {
                const pi = dynQ(group, '[data-dyn="probe-i"]');
                if (pi) {
                    const cur = Number(component.state.displayValue ?? evaluation.analogComponentCurrents?.get(component.id) ?? 0);
                    setDynText(pi, `I = ${compactInstrumentValue(cur, "A")}`);
                }
            }
            else if (component.kind === "LOGIC_ANALYZER_8CH") {
                const busEl = dynQ(group, '[data-dyn="xla-bus"]');
                if (busEl)
                    setDynText(busEl, formatXlaBusHex(component));
                group.querySelectorAll("[data-dyn-la-ch]").forEach((dot) => {
                    const ch = Number(dot.dataset.dynLaCh);
                    if (!Number.isInteger(ch) || ch < 0 || ch > 7)
                        return;
                    const val = evaluation.pinValues.get(`${component.id}:d${ch}`) ?? "Z";
                    const active = val === 1;
                    const conflict = val === "X";
                    setDynAttr(dot, "fill", conflict ? "#ef4444" : active ? XLA_LED_COLORS[ch] : "#243547");
                    setDynAttr(dot, "stroke", active ? "#e2e8f0" : "#475569");
                });
            }
            else if (component.kind === "A_OSCILLOSCOPE_2CH") {
                const paths = buildMiniScopePaths(component);
                const traceA = dynQ(group, '[data-dyn="scope-trace-a"]');
                const traceB = dynQ(group, '[data-dyn="scope-trace-b"]');
                if (traceA)
                    setDynAttr(traceA, "d", paths.a);
                if (traceB)
                    setDynAttr(traceB, "d", paths.b);
            }
            else if (isAnalogKind(component.kind)) {
                if (component.kind === "A_RGB_LED") {
                    const glow = dynQ(group, '[data-dyn="analog-glow"]');
                    if (glow) {
                        const red = Math.max(0, Math.min(1, Number(component.state.redBrightness ?? 0)));
                        const green = Math.max(0, Math.min(1, Number(component.state.greenBrightness ?? 0)));
                        const blue = Math.max(0, Math.min(1, Number(component.state.blueBrightness ?? 0)));
                        const sum = red + green + blue;
                        setDynAttr(glow, "style", `--logic-indicator-color:rgb(${Math.round(red * 255)},${Math.round(green * 255)},${Math.round(blue * 255)})`);
                        setDynAttr(glow, "opacity", String(sum > 0.01 ? Math.min(0.75, 0.15 + sum / 4) : 0));
                    }
                }
                if (component.kind === "A_DUAL_COLOR_LED") {
                    const glow = dynQ(group, '[data-dyn="analog-dual-glow"]');
                    if (glow) {
                        const red = Math.max(0, Math.min(1, Number(component.state.redBrightness ?? 0)));
                        const green = Math.max(0, Math.min(1, Number(component.state.greenBrightness ?? 0)));
                        const sum = red + green;
                        setDynAttr(glow, "style", `--logic-indicator-color:rgb(${Math.round(red * 255)},${Math.round(green * 255)},0)`);
                        setDynAttr(glow, "opacity", String(sum > 0.01 ? Math.min(0.75, 0.15 + sum / 3) : 0));
                    }
                }
                if (component.kind === "A_OPTOCOUPLER") {
                    const glow = dynQ(group, '[data-dyn="analog-opto-glow"]');
                    if (glow) {
                        setDynAttr(glow, "opacity", String(component.state.active === true ? 0.45 : 0));
                    }
                }
                if (["A_LED", "A_IR_LED", "A_LASER_DIODE", "A_LAMP"].includes(component.kind)) {
                    const glow = dynQ(group, '[data-dyn="analog-glow"]');
                    if (glow) {
                        const brightness = Math.max(0, Math.min(1, Number(component.state.brightness ?? 0)));
                        const base = component.kind === "A_LAMP" ? 0.12 : 0.15;
                        const mult = component.kind === "A_LAMP" ? 0.5 : 0.55;
                        if (component.kind === "A_LED") {
                            setDynAttr(glow, "style", `--logic-indicator-color:${normalizeIndicatorColor(component.props.color, "#ff3a2f")}`);
                        }
                        setDynAttr(glow, "opacity", String(brightness > 0.01 ? base + brightness * mult : 0));
                    }
                }
                const dynSwitchSpec = resolveStatefulAnalogSymbol(component.kind, component.props, component.state, simulationTimeSeconds);
                if (dynSwitchSpec) {
                    const activePath = dynQ(group, '[data-dyn="analog-active"]');
                    if (activePath) {
                        if (activePath.getAttribute("d") !== dynSwitchSpec.bladePath) {
                            setDynAttr(activePath, "d", dynSwitchSpec.bladePath);
                        }
                        activePath.classList.toggle("blown", Boolean(dynSwitchSpec.brokenState));
                    }
                    const linkagePath = dynQ(group, '[data-dyn="analog-linkage"]');
                    if (linkagePath) {
                        const nextLinkage = dynSwitchSpec.linkagePath ?? "";
                        if (linkagePath.getAttribute("d") !== nextLinkage) {
                            setDynAttr(linkagePath, "d", nextLinkage);
                        }
                    }
                }
                if (isVariableAnalogComponent(component.kind)) {
                    const mutVal = dynQ(group, '[data-dyn="analog-mutable-primary"]');
                    if (mutVal) {
                        const nextPrimary = cleanEngineeringLabel(formatAnalogPrimaryValue(component));
                        if (nextPrimary && mutVal.textContent !== nextPrimary)
                            setDynText(mutVal, nextPrimary);
                    }
                }
            }
        }
        if (showDcNodeVoltages) {
            for (const tag of dom.nodeVoltageTags) {
                const anchor = tag.dataset.nodeAnchor;
                if (!anchor)
                    continue;
                const v = evaluation.analogPinVoltages?.get(anchor);
                if (v === undefined || !Number.isFinite(v))
                    continue;
                const textEl = dynQ(tag, "text");
                const rectEl = dynQ(tag, "rect");
                const nextText = formatSignedVoltageTag(v);
                if (textEl && textEl.textContent !== nextText) {
                    setDynText(textEl, nextText);
                    if (rectEl) {
                        const w = Math.max(46, nextText.length * 6.2 + 10);
                        setDynAttr(rectEl, "x", (-w / 2).toFixed(1));
                        setDynAttr(rectEl, "width", w.toFixed(1));
                    }
                }
            }
        }
    }
    function tick(now) {
        if (destroyed)
            return;
        if (running) {
            if (!open) {
                const hasMcu = hasMcuConnections(project);
                const hasClocks = hasActiveClocks(project);
                if (!document.hidden && (hasMcu || hasClocks) && now - lastEvalTimestamp >= 50) {
                    const clocksChanged = hasClocks ? advanceClocks(now) : false;
                    if ((hasMcu || clocksChanged) && project.circuits[project.rootCircuitId]) {
                        const rawDt = (now - lastEvalTimestamp) / 1000;
                        const stepDt = clamp(rawDt * simSpeedMultiplier, 1e-4, 0.05);
                        lastAnalogStepSeconds = stepDt;
                        simulationTimeSeconds += stepDt;
                        lastEvalTimestamp = now;
                        lastClockTime = now;
                        evaluateCircuitMixed(project.rootCircuitId, true);
                    }
                    else {
                        lastEvalTimestamp = now;
                    }
                }
            }
            else if (!isInteractiveDragActive()) {
                const clocksChanged = advanceClocks(now);
                const circuit = currentCircuit();
                const hasLogicAnalyzer = circuit.components.some((c) => c.kind === "LOGIC_ANALYZER_8CH");
                const needsAnalog = circuitNeedsContinuousAnalogStep(circuit) || hasMcuConnections(project) || hasLogicAnalyzer;
                const minInterval = clamp(Math.max(50, lastEvalDurationMs * 2.5), 50, 180);
                if (clocksChanged || (needsAnalog && now - lastEvalTimestamp >= minInterval)) {
                    const rawDt = (now - lastEvalTimestamp) / 1000;
                    const stepDt = clamp(rawDt * simSpeedMultiplier, 1e-4, 0.05);
                    lastAnalogStepSeconds = stepDt;
                    simulationTimeSeconds += stepDt;
                    lastEvalTimestamp = now;
                    lastClockTime = now;
                    const evalT0 = performance.now();
                    evaluation = evaluateCurrent();
                    syncSimPodUi();
                    updateCanvasDynamicDom();
                    updateActiveScopeDialog();
                    updateStatus();
                    updateInspectorLiveReadouts();
                    spreadsheetDock.updateLive();
                    winMgr.updateAll();
                    lastEvalDurationMs = performance.now() - evalT0;
                }
            }
        }
        rafId = window.requestAnimationFrame(tick);
    }
    rafId = window.requestAnimationFrame(tick);
    function recordInstrumentSamples(result) {
        const voltages = result.analogPinVoltages;
        for (const component of currentCircuit().components) {
            if (component.kind === "A_OSCILLOSCOPE_2CH" && voltages) {
                const read = (positive, negative) => (voltages.get(`${component.id}:${positive}`) ?? 0) - (voltages.get(`${component.id}:${negative}`) ?? 0);
                const samples = scopeSamples.get(component.id) ?? [];
                const last = samples[samples.length - 1];
                if (!last || simulationTimeSeconds - last.t >= 0.005) {
                    samples.push({ t: simulationTimeSeconds, a: read("A+", "A-"), b: read("B+", "B-"), ext: read("EXT+", "EXT-") });
                    if (samples.length > 2000)
                        samples.splice(0, samples.length - 2000);
                    scopeSamples.set(component.id, samples);
                }
            }
            else if (component.kind === "LOGIC_ANALYZER_8CH") {
                const channels = [];
                let byte = 0;
                let allBinary = true;
                for (let i = 0; i < 8; i += 1) {
                    const val = result.pinValues.get(`${component.id}:d${i}`) ?? "Z";
                    channels.push(val);
                    if (val === 1)
                        byte |= (1 << i);
                    else if (val !== 0)
                        allBinary = false;
                }
                const trigVal = result.pinValues.get(`${component.id}:trig`) ?? "Z";
                component.state.lastByte = allBinary ? byte : -1;
                component.state.lastTrig = trigVal === 1 ? 1 : 0;
                const samples = logicAnalyzerSamples.get(component.id) ?? [];
                const last = samples[samples.length - 1];
                const signalChanged = !last
                    || last.clk !== trigVal
                    || channels.some((v, idx) => last.channels[idx] !== v);
                const timeAdvanced = !last || simulationTimeSeconds > last.t + 1e-6;
                if (signalChanged || timeAdvanced) {
                    const sampleT = last && simulationTimeSeconds <= last.t
                        ? last.t + 0.001
                        : simulationTimeSeconds;
                    samples.push({ t: sampleT, channels, clk: trigVal });
                    if (samples.length > 600)
                        samples.splice(0, samples.length - 600);
                    logicAnalyzerSamples.set(component.id, samples);
                }
            }
        }
    }
    // Full bench oscilloscope.  Unlike the small drawing on the schematic this
    // window is the instrument front panel; values still come from A+/A-, B+/B-
    // and Ext+/Ext- pins of this exact component.
    function openFullOscilloscopeDialog(component) {
        const winId = `inst:xsc:${component.id}`;
        const existingWin = winMgr.getWindow(winId);
        if (existingWin) {
            existingWin.setMinimized(false);
            existingWin.focus();
            existingWin.update();
            return;
        }
        const wrap = div("logicScopeFullDialog");
        const run = textButton(running ? "Stop" : "Run", "logicScopeFullButton logicScopeFullRun");
        const plot = document.createElementNS(SVG_NS, "svg");
        plot.classList.add("logicScopeDialogPlot", "logicScopeFullPlot");
        plot.setAttribute("viewBox", "0 0 828 256");
        plot.setAttribute("preserveAspectRatio", "none");
        const readoutA = document.createElement("code");
        const readoutB = document.createElement("code");
        const readoutExt = document.createElement("code");
        const info = div("logicScopeFullInfo");
        const cursors = div("logicScopeFullCursors");
        const scopeEntry = { componentId: component.id, plot, readoutA, readoutB, readoutExt };
        const mutate = (callback) => {
            snapshot();
            callback();
            persistProject();
            updateScopeDialogEntry(scopeEntry);
        };
        const adjustCursor = (key, delta) => {
            const fallback = key === "cursorT1" ? 0.15 : 0.65;
            component.props[key] = Number(clamp(Number(component.props[key] ?? fallback) + delta, 0.05, 0.95).toFixed(2));
            persistProject();
            updateScopeDialogEntry(scopeEntry);
        };
        ["T1", "T2", "T2-T1"].forEach((label) => {
            const row = div("logicScopeFullCursorRow");
            const name = document.createElement("span");
            name.textContent = label;
            const back = textButton("◀", "logicScopeMiniButton");
            const forward = textButton("▶", "logicScopeMiniButton");
            if (label === "T1") {
                back.addEventListener("click", () => adjustCursor("cursorT1", -0.05));
                forward.addEventListener("click", () => adjustCursor("cursorT1", 0.05));
            }
            else if (label === "T2") {
                back.addEventListener("click", () => adjustCursor("cursorT2", -0.05));
                forward.addEventListener("click", () => adjustCursor("cursorT2", 0.05));
            }
            else {
                back.addEventListener("click", () => { adjustCursor("cursorT1", -0.05); adjustCursor("cursorT2", -0.05); });
                forward.addEventListener("click", () => { adjustCursor("cursorT1", 0.05); adjustCursor("cursorT2", 0.05); });
            }
            row.append(name, back, forward);
            cursors.appendChild(row);
        });
        const table = document.createElement("table");
        table.className = "logicScopeFullTable";
        table.innerHTML = "<thead><tr><th></th><th>Time</th><th>Channel A</th><th>Channel B</th></tr></thead><tbody><tr><td>T1</td><td data-scope-t1-time>—</td><td data-scope-t1-a>—</td><td data-scope-t1-b>—</td></tr><tr><td>T2</td><td data-scope-t2-time>—</td><td data-scope-t2-a>—</td><td data-scope-t2-b>—</td></tr><tr><td>T2-T1</td><td data-scope-delta-time>—</td><td data-scope-delta-a>—</td><td data-scope-delta-b>—</td></tr></tbody>";
        const tools = div("logicScopeFullTools");
        const reverse = textButton("Reverse", "logicScopeFullButton");
        const save = textButton("Save", "logicScopeFullButton");
        const ext = textButton("Ext. trigger", "logicScopeFullButton");
        const toolsTop = div("logicScopeFullToolsTopRow");
        toolsTop.append(run, save);
        tools.append(toolsTop, reverse, ext);
        info.append(cursors, table, tools);
        const controls = div("logicScopeFullControls");
        const spinner = (value, down, up) => {
            const root = div("logicScopeSpinner");
            const display = document.createElement("span");
            display.textContent = value();
            const arrows = div("logicScopeSpinnerArrows");
            const increase = textButton("▲", "logicScopeArrow");
            const decrease = textButton("▼", "logicScopeArrow");
            increase.addEventListener("click", () => { up(); display.textContent = value(); });
            decrease.addEventListener("click", () => { down(); display.textContent = value(); });
            arrows.append(increase, decrease);
            root.append(display, arrows);
            return root;
        };
        const line = (label, field) => { const row = div("logicScopeControlLine"); const name = document.createElement("span"); name.textContent = label; row.append(name, field); return row; };
        const group = (name, ...lines) => { const root = div("logicScopeControlGroup"); const title = document.createElement("b"); title.textContent = name; root.append(title, ...lines); return root; };
        const timeOptions = [0.001, 0.005, 0.01, 0.1, 0.5, 1, 10];
        const voltOptions = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
        const cycle = (key, values, delta) => () => mutate(() => {
            const current = Number(component.props[key] ?? values[0]);
            const index = values.reduce((best, item, i) => Math.abs(item - current) < Math.abs(values[best] - current) ? i : best, 0);
            component.props[key] = values[Math.max(0, Math.min(values.length - 1, index + delta))];
        });
        const timeSpinner = spinner(() => `${Number(component.props.timePerDiv ?? .01) < 1 ? Number(component.props.timePerDiv ?? .01) * 1000 + " ms/Div" : Number(component.props.timePerDiv ?? .01) + " s/Div"}`, cycle("timePerDiv", timeOptions, -1), cycle("timePerDiv", timeOptions, 1));
        const xSpinner = spinner(() => String(Number(component.props.scopeXPos ?? 0)), () => mutate(() => { component.props.scopeXPos = Math.max(-40, Number(component.props.scopeXPos ?? 0) - 1); }), () => mutate(() => { component.props.scopeXPos = Math.min(40, Number(component.props.scopeXPos ?? 0) + 1); }));
        const aSpinner = spinner(() => `${Number(component.props.voltsPerDivA ?? 1)} V/Div`, cycle("voltsPerDivA", voltOptions, -1), cycle("voltsPerDivA", voltOptions, 1));
        const bSpinner = spinner(() => `${Number(component.props.voltsPerDivB ?? 1)} V/Div`, cycle("voltsPerDivB", voltOptions, -1), cycle("voltsPerDivB", voltOptions, 1));
        const ySpinner = spinner(() => String(Number(component.props.scopeYPos ?? 0)), () => mutate(() => { component.props.scopeYPos = Math.max(-40, Number(component.props.scopeYPos ?? 0) - 1); }), () => mutate(() => { component.props.scopeYPos = Math.min(40, Number(component.props.scopeYPos ?? 0) + 1); }));
        const triggerSpinner = spinner(() => String(Number(component.props.triggerLevel ?? 0)), () => mutate(() => { component.props.triggerLevel = Math.max(-50, Number(component.props.triggerLevel ?? 0) - .5); }), () => mutate(() => { component.props.triggerLevel = Math.min(50, Number(component.props.triggerLevel ?? 0) + .5); }));
        const yt = textButton("Y/T", "logicScopeFullButton");
        const add = textButton("X/Y", "logicScopeFullButton");
        const ac = textButton("AC", "logicScopeFullButton");
        const ground = textButton("0", "logicScopeFullButton");
        const dc = textButton("DC", "logicScopeFullButton");
        const chBToggle = textButton(component.props.channelBEnabled === false ? "CH B: Off" : "CH B: On", "logicScopeFullButton");
        const rise = textButton("↗", "logicScopeFullButton");
        const fall = textButton("↘", "logicScopeFullButton");
        const triggerA = textButton("A", "logicScopeFullButton");
        const triggerExt = textButton("Ext", "logicScopeFullButton");
        const single = textButton("Single", "logicScopeFullButton");
        const normal = textButton("Normal", "logicScopeFullButton");
        const auto = textButton("Auto", "logicScopeFullButton");
        const none = textButton("None", "logicScopeFullButton");
        const rowButtons = (...buttons) => { const row = div("logicScopeButtonRow"); row.append(...buttons); return row; };
        controls.append(group("Timebase", line("Scale:", timeSpinner), line("X pos.(Div):", xSpinner), rowButtons(yt, add)), group("Channel A / B", line("A Scale:", aSpinner), line("B Scale:", bSpinner), line("Y pos.(Div):", ySpinner), rowButtons(ac, ground, dc, chBToggle)), group("Trigger", line("Edge:", rowButtons(rise, fall, triggerA, triggerExt)), line("Level:", triggerSpinner), rowButtons(single, normal, auto, none)));
        const modeRow = div("logicScopeFullModeRow");
        modeRow.append(readoutA, readoutB, readoutExt);
        controls.appendChild(modeRow);
        wrap.append(plot, info, controls);
        const plotResizeObserver = typeof ResizeObserver !== "undefined"
            ? new ResizeObserver(() => updateScopeDialogEntry(scopeEntry))
            : null;
        plotResizeObserver?.observe(plot);
        activeScopeDialog = scopeEntry;
        activeScopeDialogs.set(component.id, scopeEntry);
        winMgr.openWindow({
            id: winId,
            badge: "XSC",
            title: `${component.label} — Осцилограф (2 кан.)`,
            content: wrap,
            width: 840,
            height: 590,
            minWidth: 640,
            minHeight: 480,
            resizable: true,
            className: "leBenchInstWin leScopeWin",
            onUpdate: () => updateScopeDialogEntry(scopeEntry),
            onClose: () => {
                plotResizeObserver?.disconnect();
                activeScopeDialogs.delete(component.id);
                if (activeScopeDialog?.componentId === component.id)
                    activeScopeDialog = null;
            },
        });
        run.addEventListener("click", () => { setRunning(!running); });
        yt.addEventListener("click", () => mutate(() => { component.props.mode = "YT"; }));
        add.addEventListener("click", () => mutate(() => { component.props.mode = "XY"; }));
        chBToggle.addEventListener("click", () => mutate(() => {
            component.props.channelBEnabled = component.props.channelBEnabled === false;
            chBToggle.textContent = component.props.channelBEnabled === false ? "CH B: Off" : "CH B: On";
        }));
        [ac, ground, dc].forEach((button, index) => button.addEventListener("click", () => mutate(() => { component.props.coupling = ["AC", "GND", "DC"][index]; })));
        [rise, fall].forEach((button, index) => button.addEventListener("click", () => mutate(() => { component.props.triggerEdge = index === 0 ? "rising" : "falling"; })));
        triggerA.addEventListener("click", () => mutate(() => { component.props.triggerSource = "A"; }));
        triggerExt.addEventListener("click", () => mutate(() => { component.props.triggerSource = "EXT"; }));
        [single, normal, auto, none].forEach((button, index) => button.addEventListener("click", () => mutate(() => { component.props.triggerMode = ["single", "normal", "auto", "none"][index]; })));
        ext.addEventListener("click", () => mutate(() => { component.props.triggerSource = "EXT"; }));
        reverse.addEventListener("click", () => {
            component.props.reverseScope = component.props.reverseScope !== true;
            plot.classList.toggle("reverseBg", component.props.reverseScope === true);
            updateScopeDialogEntry(scopeEntry);
        });
        save.addEventListener("click", () => {
            const blob = new Blob([new XMLSerializer().serializeToString(plot)], { type: "image/svg+xml" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `${component.label || "oscilloscope"}.svg`;
            link.click();
            URL.revokeObjectURL(url);
        });
        updateScopeDialogEntry(scopeEntry);
    }
    function openOscilloscopeDialog(component) {
        const wrap = div("logicScopeDialog");
        const toolbar = div("logicScopeDialogToolbar");
        const mode = document.createElement("select");
        [["YT", "Y/T — два канали"], ["XY", "X/Y — фігури Лісажу"]].forEach(([value, label]) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = label;
            option.selected = String(component.props.mode ?? "YT") === value;
            mode.appendChild(option);
        });
        const trigger = document.createElement("select");
        ["A", "B", "EXT"].forEach((value) => { const option = document.createElement("option"); option.value = value; option.textContent = `Тригер: ${value}`; option.selected = String(component.props.triggerSource ?? "A") === value; trigger.appendChild(option); });
        const clear = textButton("Очистити", "logicSecondaryButton");
        toolbar.append(mode, trigger, clear);
        const plot = document.createElementNS(SVG_NS, "svg");
        plot.classList.add("logicScopeDialogPlot");
        plot.setAttribute("viewBox", "0 0 900 420");
        plot.setAttribute("preserveAspectRatio", "none");
        const readouts = div("logicScopeReadouts");
        const readoutA = document.createElement("code");
        const readoutB = document.createElement("code");
        const readoutExt = document.createElement("code");
        readouts.append(readoutA, readoutB, readoutExt);
        const note = div("logicPropertyNote");
        note.textContent = "Канал A і B незалежні. Канал B можна не підключати. У режимі X/Y канал A керує віссю X, канал B — віссю Y.";
        wrap.append(toolbar, plot, readouts, note);
        mode.addEventListener("change", () => { snapshot(); component.props.mode = mode.value; persistProject(); updateActiveScopeDialog(); });
        trigger.addEventListener("change", () => { snapshot(); component.props.triggerSource = trigger.value; persistProject(); });
        clear.addEventListener("click", () => { scopeSamples.set(component.id, []); updateActiveScopeDialog(); });
        showCustomDialog(`${component.label} — двоканальний осцилограф`, wrap, "Закрити", closeDialog, false, true);
        activeScopeDialog = { componentId: component.id, plot, readoutA, readoutB, readoutExt };
        updateActiveScopeDialog();
    }
    function updateActiveScopeDialog() {
        const visited = new Set();
        if (activeScopeDialog) {
            visited.add(activeScopeDialog);
            updateScopeDialogEntry(activeScopeDialog);
        }
        for (const entry of activeScopeDialogs.values()) {
            if (!visited.has(entry))
                updateScopeDialogEntry(entry);
        }
    }
    function updateScopeDialogEntry(active) {
        if (!active || !document.body.contains(active.plot))
            return;
        const component = currentCircuit().components.find((item) => item.id === active.componentId && item.kind === "A_OSCILLOSCOPE_2CH");
        if (!component)
            return;
        const samples = scopeSamples.get(component.id) ?? [];
        const plot = active.plot;
        const W = Math.max(400, Math.round(plot.clientWidth || 828));
        const H = Math.max(160, Math.round(plot.clientHeight || 256));
        const divX = W / 10;
        const divY = H / 8;
        const midX = W / 2;
        const midY = H / 2;
        plot.setAttribute("viewBox", `0 0 ${W} ${H}`);
        plot.setAttribute("preserveAspectRatio", "none");
        plot.classList.toggle("reverseBg", component.props.reverseScope === true);
        plot.innerHTML = "";
        plot.appendChild(svgElement("rect", { x: 0, y: 0, width: W, height: H, class: "logicScopeDialogBackground" }));
        for (let i = 1; i < 10; i += 1)
            plot.appendChild(svgElement("line", { x1: i * divX, y1: 0, x2: i * divX, y2: H, class: "logicScopeDialogGrid" }));
        for (let i = 1; i < 8; i += 1)
            plot.appendChild(svgElement("line", { x1: 0, y1: i * divY, x2: W, y2: i * divY, class: "logicScopeDialogGrid" }));
        plot.appendChild(svgElement("line", { x1: midX, y1: 0, x2: midX, y2: H, class: "logicScopeDialogAxis" }));
        plot.appendChild(svgElement("line", { x1: 0, y1: midY, x2: W, y2: midY, class: "logicScopeDialogAxis" }));
        const mode = String(component.props.mode ?? "YT");
        const scaleA = Math.max(0.001, Number(component.props.voltsPerDivA ?? 1));
        const scaleB = Math.max(0.001, Number(component.props.voltsPerDivB ?? 1));
        const timeSpan = Math.max(0.001, Number(component.props.timePerDiv ?? 0.1) * 10);
        const xOffset = Number(component.props.scopeXPos ?? 0) * divX;
        const yOffset = Number(component.props.scopeYPos ?? 0) * divY;
        const latest = samples[samples.length - 1]?.t ?? simulationTimeSeconds;
        const winStart = samples.length > 0 && samples[0].t >= 0 && latest < timeSpan ? 0 : latest - timeSpan;
        const visible = samples.filter((sample) => sample.t >= latest - timeSpan);
        const cursorT1 = clamp(Number(component.props.cursorT1 ?? 0.15), 0.05, 0.95);
        const cursorT2 = clamp(Number(component.props.cursorT2 ?? 0.65), 0.05, 0.95);
        const ampSpanY = midY * 0.92;
        const ampSpanX = midX * 0.95;
        if (mode === "XY") {
            const path = visible.map((sample, index) => {
                const x = midX + xOffset + Math.max(-1, Math.min(1, sample.a / (scaleA * 5))) * ampSpanX;
                const polarity = component.props.reverseScope === true ? -1 : 1;
                const y = midY + yOffset - polarity * Math.max(-1, Math.min(1, sample.b / (scaleB * 4))) * ampSpanY;
                return `${index ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
            }).join(" ");
            if (path)
                plot.appendChild(svgElement("path", { d: path, class: "logicScopeDialogXY" }));
        }
        else {
            const trace = (key, scale, css) => {
                if (visible.length === 1) {
                    const polarity = component.props.reverseScope === true ? -1 : 1;
                    const y = midY + yOffset - polarity * Math.max(-1, Math.min(1, visible[0][key] / (scale * 4))) * ampSpanY;
                    plot.appendChild(svgElement("path", { d: `M0 ${y.toFixed(2)} L${W} ${y.toFixed(2)}`, class: css }));
                    return;
                }
                const path = visible.map((sample, index) => {
                    const x = ((sample.t - winStart) / timeSpan) * W + xOffset;
                    const polarity = component.props.reverseScope === true ? -1 : 1;
                    const y = midY + yOffset - polarity * Math.max(-1, Math.min(1, sample[key] / (scale * 4))) * ampSpanY;
                    return `${index ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
                }).join(" ");
                if (path)
                    plot.appendChild(svgElement("path", { d: path, class: css }));
            };
            if (component.props.channelAEnabled !== false)
                trace("a", scaleA, "logicScopeDialogTraceA");
            if (component.props.channelBEnabled !== false)
                trace("b", scaleB, "logicScopeDialogTraceB");
            // Render interactive T1 / T2 vertical cursor lines
            const drawCursor = (ratio, name, stroke) => {
                const cx = ratio * W;
                plot.appendChild(svgElement("line", {
                    x1: cx,
                    y1: 0,
                    x2: cx,
                    y2: H,
                    stroke,
                    "stroke-width": 1.25,
                    "stroke-dasharray": "6 4",
                    opacity: 0.85,
                }));
                const label = svgElement("text", { x: Math.min(W - 22, cx + 5), y: 15, fill: stroke, "font-size": 11, "font-weight": 700 });
                label.textContent = name;
                plot.appendChild(label);
            };
            drawCursor(cursorT1, "T1", "#ff8c42");
            drawCursor(cursorT2, "T2", "#52d1ff");
        }
        active.readoutA.textContent = `A: ${compactInstrumentValue(Number(component.state.lastA ?? 0), "V")}`;
        active.readoutB.textContent = `B: ${compactInstrumentValue(Number(component.state.lastB ?? 0), "V")}`;
        active.readoutExt.textContent = `Ext: ${compactInstrumentValue(Number(component.state.lastExt ?? 0), "V")}`;
        const full = plot.closest(".logicScopeFullDialog");
        if (full) {
            const sampleAt = (ratio) => visible[Math.min(visible.length - 1, Math.max(0, Math.round((visible.length - 1) * ratio)))] ?? null;
            const first = sampleAt(cursorT1);
            const second = sampleAt(cursorT2);
            const put = (selector, value) => { const cell = full.querySelector(selector); if (cell)
                cell.textContent = value; };
            const time = (sample) => sample ? `${((sample.t - latest) * 1000).toFixed(3)} ms` : "—";
            const voltage = (sample, key) => sample ? compactInstrumentValue(sample[key], "V") : "—";
            put("[data-scope-t1-time]", time(first));
            put("[data-scope-t2-time]", time(second));
            put("[data-scope-t1-a]", voltage(first, "a"));
            put("[data-scope-t1-b]", voltage(first, "b"));
            put("[data-scope-t2-a]", voltage(second, "a"));
            put("[data-scope-t2-b]", voltage(second, "b"));
            put("[data-scope-delta-time]", first && second ? `${((second.t - first.t) * 1000).toFixed(3)} ms` : "—");
            put("[data-scope-delta-a]", first && second ? compactInstrumentValue(second.a - first.a, "V") : "—");
            put("[data-scope-delta-b]", first && second ? compactInstrumentValue(second.b - first.b, "V") : "—");
        }
    }
    function showTruthTable() {
        const circuit = currentCircuit();
        const inputs = circuit.components.filter((item) => item.kind === "SWITCH");
        const outputs = circuit.components.filter((item) => item.kind === "LED" || item.kind === "PROBE" || item.kind === "PORT_OUT");
        if (!inputs.length || !outputs.length) {
            showInfoDialog("Таблиця істинності", "Додайте хоча б один «Логічний перемикач» і один LED або логічний пробник.");
            return;
        }
        if (inputs.length > 10) {
            showInfoDialog("Таблиця істинності", "Автоматична таблиця обмежена 10 входами (1024 комбінації).");
            return;
        }
        const saved = inputs.map((item) => item.state.value);
        const rows = [];
        const combinations = 1 << inputs.length;
        for (let combination = 0; combination < combinations; combination += 1) {
            inputs.forEach((input, index) => { input.state.value = (combination >>> (inputs.length - index - 1)) & 1; });
            const result = evaluateCircuit(project, currentCircuitId);
            const inputCells = inputs.map((input) => String(input.state.value));
            const outputCells = outputs.map((output) => String(result.pinValues.get(`${output.id}:in`) ?? "Z"));
            rows.push([...inputCells, ...outputCells]);
        }
        inputs.forEach((input, index) => { input.state.value = saved[index]; });
        evaluation = evaluateCurrent();
        const header = [...inputs.map((item) => item.label), ...outputs.map((item) => item.label)];
        showTableDialog("Таблиця істинності", header, rows);
        renderCanvas();
    }
    function showVectorVerifier() {
        const circuit = currentCircuit();
        const inputs = circuit.components.filter((item) => item.kind === "SWITCH");
        const outputs = circuit.components.filter((item) => item.kind === "LED" || item.kind === "PROBE" || item.kind === "PORT_OUT");
        if (!inputs.length || !outputs.length) {
            showInfoDialog("Перевірка схеми", "Додайте логічні перемикачі як входи та LED, пробники або OUT-порти як виходи.");
            return;
        }
        const form = div("logicPromptForm");
        const hint = div("logicPropertyNote");
        hint.textContent = `Порядок входів: ${inputs.map((item) => item.label).join(", ")}. Виходи: ${outputs.map((item) => item.label).join(", ")}. Один рядок: ${"0".repeat(inputs.length)} -> ${"-".repeat(outputs.length)}. Символ - означає «довільне значення».`;
        const vectors = textareaControl("Тестові вектори", "");
        vectors.input.placeholder = `${"0".repeat(inputs.length)} -> ${"0".repeat(outputs.length)}\n${"1".repeat(inputs.length)} -> ${"1".repeat(outputs.length)}`;
        form.append(hint, vectors.wrap);
        showCustomDialog("Перевірити за тестовими векторами", form, "Перевірити", () => {
            const parsed = [];
            const diagnostics = [];
            vectors.input.value.split(/\r?\n/).forEach((raw, index) => {
                const line = raw.replace(/#.*/, "").trim();
                if (!line)
                    return;
                const match = /^([01]+)\s*(?:->|=>|:)\s*([01xXzZ*?-]+)$/.exec(line);
                if (!match) {
                    diagnostics.push(`Рядок ${index + 1}: очікується формат 010 -> 1-`);
                    return;
                }
                if (match[1].length !== inputs.length)
                    diagnostics.push(`Рядок ${index + 1}: потрібно ${inputs.length} вхідних бітів`);
                if (match[2].length !== outputs.length)
                    diagnostics.push(`Рядок ${index + 1}: потрібно ${outputs.length} вихідних символів`);
                if (match[1].length === inputs.length && match[2].length === outputs.length)
                    parsed.push({ input: match[1], expected: match[2].toUpperCase(), line: index + 1 });
            });
            if (!parsed.length || diagnostics.length) {
                showInfoDialog("Помилка тестових векторів", diagnostics.length ? diagnostics.join("\n") : "Не введено жодного тестового вектора.");
                return;
            }
            const saved = inputs.map((item) => item.state.value);
            const rows = [];
            let passed = 0;
            for (const vector of parsed) {
                inputs.forEach((input, index) => { input.state.value = Number(vector.input[index]); });
                const result = evaluateCircuit(project, currentCircuitId);
                const actual = outputs.map((output) => String(result.pinValues.get(`${output.id}:in`) ?? "Z")).join("");
                const ok = [...vector.expected].every((expected, index) => expected === "-" || expected === "*" || expected === "?" || expected === actual[index]);
                if (ok)
                    passed += 1;
                rows.push([String(vector.line), vector.input, vector.expected, actual, ok ? "PASS" : "FAIL"]);
            }
            inputs.forEach((input, index) => { input.state.value = saved[index]; });
            evaluation = evaluateCurrent();
            closeDialog();
            showTableDialog(`Перевірка: ${passed}/${parsed.length} пройдено`, ["Рядок", "Входи", "Очікується", "Отримано", "Результат"], rows);
            renderCanvas();
        }, true, true);
    }
    function createChipDialog() {
        const form = div("logicPromptForm");
        const name = inputControl("Назва", "Моя мікросхема");
        const inputs = inputControl("Кількість входів", "2", "number");
        const outputs = inputControl("Кількість виходів", "1", "number");
        form.append(name.wrap, inputs.wrap, outputs.wrap);
        showCustomDialog("Створити вкладену мікросхему", form, "Створити", () => {
            const inputCount = Math.round(clamp(Number(inputs.input.value), 1, 16));
            const outputCount = Math.round(clamp(Number(outputs.input.value), 1, 16));
            const chipName = name.input.value.trim() || "Моя мікросхема";
            snapshot();
            const component = createCustomChip(project, currentCircuitId, chipName, inputCount, outputCount, 260, 180);
            selectComponent(component.id, false);
            persistProject();
            closeDialog();
            buildLibraryPanel();
            renderAll();
            enterCircuit(component.subcircuitId);
        });
    }
    function enterCircuit(circuitId) {
        if (!project.circuits[circuitId])
            return;
        cancelPendingConnection();
        currentCircuitId = circuitId;
        clearSelection();
        viewport = { x: 0, y: 0, width: 1400, height: 900 };
        renderAll();
    }
    function circuitPath(circuitId) {
        if (circuitId === project.rootCircuitId)
            return [project.circuits[project.rootCircuitId]];
        const parentPath = findCircuitPath(project.rootCircuitId, circuitId, new Set());
        return parentPath ?? [project.circuits[project.rootCircuitId], project.circuits[circuitId]].filter(Boolean);
    }
    function findCircuitPath(fromId, targetId, visited) {
        if (visited.has(fromId))
            return null;
        visited.add(fromId);
        const circuit = project.circuits[fromId];
        if (!circuit)
            return null;
        if (fromId === targetId)
            return [circuit];
        for (const component of circuit.components.filter((item) => item.kind === "CUSTOM" && item.subcircuitId)) {
            const nested = findCircuitPath(component.subcircuitId, targetId, visited);
            if (nested)
                return [circuit, ...nested];
        }
        return null;
    }
    function hasUnsavedContent() {
        return dirty && (currentCircuit().components.length > 0 || Object.keys(project.circuits).length > 1);
    }
    function confirmReplaceIfDirty(dialogTitle, message, onProceed) {
        if (hasUnsavedContent()) {
            showConfirmDialog(dialogTitle, message, () => {
                closeDialog();
                onProceed();
            });
        }
        else {
            onProceed();
        }
    }
    function renderExampleBanner() {
        // Keep the schematic sheet clean without floating tutorial banners.
        exampleBanner.innerHTML = "";
        exampleBanner.classList.add("hidden");
    }
    function loadExample(example) {
        const apply = () => {
            snapshot();
            resetAllVolatileStates();
            project = example.build();
            currentCircuitId = project.rootCircuitId;
            activeExample = example;
            clearSelection();
            dirty = false;
            syncHeaderState();
            persistProject(true);
            closeDialog();
            renderExampleBanner();
            renderAll();
            fitCircuit();
            flashStatus(`Завантажено приклад: ${example.title}`);
        };
        confirmReplaceIfDirty("Завантажити приклад", "Поточна схема має незбережені зміни. Замінити її обраним навчальним прикладом?", apply);
    }
    function openExamplesDialog() {
        closeDropdown();
        const grid = div("logicExamplesGrid");
        for (const example of CIRCUIT_EXAMPLES) {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "logicExampleCard";
            const cat = document.createElement("span");
            cat.className = "logicExampleCategory";
            cat.textContent = example.category;
            const heading = div("logicExampleTitle");
            heading.textContent = example.title;
            const summary = div("logicExampleSummary");
            summary.textContent = example.summary;
            const expected = div("logicExampleExpected");
            expected.textContent = example.expectedBehavior;
            card.append(cat, heading, summary, expected);
            card.addEventListener("click", () => loadExample(example));
            grid.appendChild(card);
        }
        showCustomDialog("Приклади схем", grid, "Закрити", closeDialog, false, true);
    }
    function newProject() {
        const doCreate = () => {
            snapshot();
            adapter.releaseAll();
            resetAllVolatileStates();
            project = createEmptyLogicProject();
            currentCircuitId = project.rootCircuitId;
            activeExample = null;
            renderExampleBanner();
            clearSelection();
            dirty = false;
            syncHeaderState();
            persistProject(true);
            closeDialog();
            renderAll();
            fitCircuit();
            flashStatus("Створено нову схему (Ctrl+Z поверне попередню)");
        };
        if (currentCircuit().components.length > 0 || Object.keys(project.circuits).length > 1) {
            showConfirmDialog("Нова схема", "Очистити поточну схему та створити нову?", doCreate);
        }
        else {
            doCreate();
        }
    }
    function exportProject() {
        const sanitized = sanitizeProjectForExport(project);
        const blob = new Blob([JSON.stringify(sanitized, null, 2)], { type: "application/json;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${safeFileName(project.name)}.logic.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 500);
        dirty = false;
        syncHeaderState();
        flashStatus("JSON схеми завантажено");
    }
    function fitCircuit() {
        const components = currentCircuit().components;
        if (!components.length) {
            if (showSheetFrame) {
                renderCanvas();
                fitSheetInViewport();
                return;
            }
            viewport = { x: 0, y: 0, width: 1400, height: 900 };
        }
        else {
            const bounds = components.map((item) => getComponentBounds(item, project));
            const minX = Math.min(...bounds.map((item) => item.x)) - 160;
            const minY = Math.min(...bounds.map((item) => item.y)) - 120;
            const maxX = Math.max(...bounds.map((item) => item.x + item.width)) + 160;
            const maxY = Math.max(...bounds.map((item) => item.y + item.height)) + 120;
            const width = Math.max(600, maxX - minX);
            const height = Math.max(380, maxY - minY);
            const aspect = Math.max(1, svg.clientWidth) / Math.max(1, svg.clientHeight);
            const targetWidth = Math.max(width, height * aspect);
            const targetHeight = targetWidth / aspect;
            viewport = { x: minX - (targetWidth - width) / 2, y: minY - (targetHeight - height) / 2, width: targetWidth, height: targetHeight };
        }
        applyViewportTransform();
    }
    // Anchor-stable zoom used by the HUD buttons; the wheel zoom anchors on the
    // cursor instead.
    function zoomViewport(factor) {
        const nextWidth = clamp(viewport.width * factor, 90, 16000);
        const scale = nextWidth / viewport.width;
        const centerX = viewport.x + viewport.width / 2;
        const centerY = viewport.y + viewport.height / 2;
        viewport.width = nextWidth;
        viewport.height *= scale;
        viewport.x = centerX - viewport.width / 2;
        viewport.y = centerY - viewport.height / 2;
        applyViewportTransform();
    }
    function deleteSelection() {
        if (!selectedIds.size && !selectedWireIds.size && !selectedNoteId)
            return;
        snapshot();
        if (selectedNoteId) {
            const circuit = currentCircuit();
            if (Array.isArray(circuit.notes)) {
                circuit.notes = circuit.notes.filter((n) => n.id !== selectedNoteId);
            }
            selectedNoteId = null;
        }
        const prevMembership = captureNetWireMembership(currentCircuit());
        const componentIds = new Set(selectedIds);
        currentCircuit().components = currentCircuit().components.filter((item) => !componentIds.has(item.id));
        currentCircuit().wires = currentCircuit().wires.filter((wire) => !selectedWireIds.has(wire.id) &&
            !componentIds.has(wire.from.componentId) &&
            !componentIds.has(wire.to.componentId));
        stabilizeCircuitNetWireColors(currentCircuit(), prevMembership);
        clearSelection();
        persistProject();
        renderAll();
    }
    function duplicateSelection() {
        if (!copySelection())
            return;
        pasteSelection();
    }
    function rotateSelectionCounterClockwise() {
        if (!selectedIds.size)
            return;
        snapshot();
        const circuit = currentCircuit();
        const autoDefaultWires = [];
        for (const wire of circuit.wires) {
            if (wire.mode === "air")
                continue;
            if (!selectedIds.has(wire.from.componentId) && !selectedIds.has(wire.to.componentId))
                continue;
            const fromComp = circuit.components.find((item) => item.id === wire.from.componentId);
            const toComp = circuit.components.find((item) => item.id === wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            if (checkWireIsAutoDefault(wire, fromComp, toComp)) {
                autoDefaultWires.push(wire);
            }
        }
        const rotatedComps = [];
        for (const component of circuit.components) {
            if (!selectedIds.has(component.id))
                continue;
            const current = component.rotation ?? 0;
            component.rotation = ((current + 270) % 360);
            rotatedComps.push(component);
        }
        wireStructureVersion += 1;
        for (const wire of autoDefaultWires) {
            const fromComp = findComponentFast(wire.from.componentId);
            const toComp = findComponentFast(wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            wire.bendPoints = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
        }
        persistProject();
        refreshComponentsInPlace(rotatedComps, true);
    }
    function rotateSelectionClockwise() {
        if (!selectedIds.size) {
            flashStatus("Спочатку виберіть один або кілька елементів");
            return;
        }
        snapshot();
        const circuit = currentCircuit();
        const autoDefaultWires = [];
        for (const wire of circuit.wires) {
            if (wire.mode === "air")
                continue;
            if (!selectedIds.has(wire.from.componentId) && !selectedIds.has(wire.to.componentId))
                continue;
            const fromComp = findComponentFast(wire.from.componentId);
            const toComp = findComponentFast(wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            if (checkWireIsAutoDefault(wire, fromComp, toComp)) {
                autoDefaultWires.push(wire);
            }
        }
        const rotatedComps = [];
        for (const component of circuit.components) {
            if (!selectedIds.has(component.id))
                continue;
            const current = component.rotation ?? 0;
            component.rotation = ((current + 90) % 360);
            rotatedComps.push(component);
        }
        wireStructureVersion += 1;
        for (const wire of autoDefaultWires) {
            const fromComp = findComponentFast(wire.from.componentId);
            const toComp = findComponentFast(wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            wire.bendPoints = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
        }
        persistProject();
        refreshComponentsInPlace(rotatedComps, true);
        flashStatus(`Повернуто на 90°: ${selectedIds.size} елементів`);
    }
    function nudgeSelection(ndx, ndy) {
        if (!selectedIds.size)
            return;
        snapshot();
        const circuit = currentCircuit();
        const autoDefaultWires = [];
        const bothMovedWires = [];
        for (const wire of circuit.wires) {
            if (wire.mode === "air")
                continue;
            const fromMoved = selectedIds.has(wire.from.componentId);
            const toMoved = selectedIds.has(wire.to.componentId);
            if (!fromMoved && !toMoved)
                continue;
            if (fromMoved && toMoved) {
                bothMovedWires.push(wire);
            }
            else {
                const fromComp = findComponentFast(wire.from.componentId);
                const toComp = findComponentFast(wire.to.componentId);
                if (fromComp && toComp && checkWireIsAutoDefault(wire, fromComp, toComp)) {
                    autoDefaultWires.push(wire);
                }
            }
        }
        for (const component of circuit.components) {
            if (!selectedIds.has(component.id))
                continue;
            component.x = snap(component.x + ndx);
            component.y = snap(component.y + ndy);
        }
        wireStructureVersion += 1;
        for (const wire of bothMovedWires) {
            if (Array.isArray(wire.bendPoints) && wire.bendPoints.length) {
                const wasAuto = autoAssignedBends.has(wire.bendPoints);
                const shifted = wire.bendPoints.map((pt) => ({ x: snap(pt.x + ndx), y: snap(pt.y + ndy) }));
                if (wasAuto)
                    autoAssignedBends.add(shifted);
                wire.bendPoints = shifted;
            }
        }
        for (const wire of autoDefaultWires) {
            const fromComp = findComponentFast(wire.from.componentId);
            const toComp = findComponentFast(wire.to.componentId);
            if (!fromComp || !toComp)
                continue;
            wire.bendPoints = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
        }
        persistProject();
        updateDraggedComponentsDom(selectedIds.values(), true);
        refreshWireLayerDom();
        evaluation = evaluateCurrent();
        updateCanvasDynamicDom();
        renderProperties();
        updateStatus();
    }
    function copySelection() {
        const circuit = currentCircuit();
        const componentIds = new Set(selectedIds);
        if (!componentIds.size && selectedWireIds.size) {
            for (const wire of circuit.wires) {
                if (!selectedWireIds.has(wire.id))
                    continue;
                componentIds.add(wire.from.componentId);
                componentIds.add(wire.to.componentId);
            }
        }
        if (!componentIds.size)
            return false;
        const components = circuit.components.filter((item) => componentIds.has(item.id)).map((item) => structuredClone(item));
        const wires = circuit.wires
            .filter((wire) => componentIds.has(wire.from.componentId) && componentIds.has(wire.to.componentId))
            .map((wire) => structuredClone(wire));
        clipboard = { components, wires };
        pasteOffset = 0;
        flashStatus(`Скопійовано: ${components.length} елементів, ${wires.length} дротів`);
        return true;
    }
    function cutSelection() {
        if (!copySelection())
            return;
        deleteSelection();
    }
    function pasteSelection() {
        if (!clipboard?.components.length)
            return;
        if (floatingPaste)
            finalizeFloatingPaste();
        snapshot();
        const circuit = currentCircuit();
        const boxes = clipboard.components.map((c) => getComponentBounds(c, project));
        const minX = Math.min(...boxes.map((b) => b.x));
        const minY = Math.min(...boxes.map((b) => b.y));
        const maxX = Math.max(...boxes.map((b) => b.x + b.width));
        const maxY = Math.max(...boxes.map((b) => b.y + b.height));
        const anchor = wireCursor ?? { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height / 2 };
        const compStep = gridStep <= 1 ? STANDARD_GRID_UNITS : gridStep;
        const offX = snapToGrid(anchor.x - (minX + maxX) / 2, compStep);
        const offY = snapToGrid(anchor.y - (minY + maxY) / 2, compStep);
        const usedCompIds = new Set(circuit.components.map((item) => item.id));
        const usedWireIds = new Set(circuit.wires.map((item) => item.id));
        const idMap = new Map();
        const copies = [];
        for (const source of clipboard.components) {
            const copy = structuredClone(source);
            copy.id = createStableId(source.kind.toLowerCase(), usedCompIds);
            usedCompIds.add(copy.id);
            copy.x = source.x + offX;
            copy.y = source.y + offY;
            assignUniqueReference(copy);
            circuit.components.push(copy);
            idMap.set(source.id, copy.id);
            copies.push(copy);
        }
        const wireCopies = clipboard.wires.flatMap((source) => {
            const fromId = idMap.get(source.from.componentId);
            const toId = idMap.get(source.to.componentId);
            if (!fromId || !toId)
                return [];
            const copy = structuredClone(source);
            copy.id = createStableId("wire", usedWireIds);
            usedWireIds.add(copy.id);
            copy.from.componentId = fromId;
            copy.to.componentId = toId;
            if (!copy.netName || !copy.netName.trim()) {
                copy.color = undefined;
            }
            if (copy.bendPoints)
                copy.bendPoints = copy.bendPoints.map((point) => ({ x: point.x + offX, y: point.y + offY }));
            return [copy];
        });
        stabilizeCircuitNetWireColors(circuit);
        circuit.wires.push(...wireCopies);
        stabilizeCircuitNetWireColors(circuit);
        selectedIds = new Set(copies.map((item) => item.id));
        selectedWireIds = new Set(wireCopies.map((item) => item.id));
        syncPrimarySelection();
        floatingPaste = {
            componentIds: copies.map((c) => c.id),
            wireIds: wireCopies.map((w) => w.id),
            anchor: { x: anchor.x, y: anchor.y },
            appliedDx: 0,
            appliedDy: 0,
        };
        renderAll();
        flashStatus(tr("Клацніть, щоб поставити вставлене (Esc — скасувати)", "Click to place pasted items (Esc — cancel)"));
    }
    function moveFloatingPaste(world) {
        if (!floatingPaste)
            return;
        const compStep = gridStep <= 1 ? STANDARD_GRID_UNITS : gridStep;
        const dx = snapToGrid(world.x - floatingPaste.anchor.x, compStep);
        const dy = snapToGrid(world.y - floatingPaste.anchor.y, compStep);
        if (dx === floatingPaste.appliedDx && dy === floatingPaste.appliedDy)
            return;
        floatingPaste.appliedDx = dx;
        floatingPaste.appliedDy = dy;
        // Cheap preview: only shift the pasted SVG nodes; the model is updated once on placement.
        if (!floatingPaste.nodes) {
            const compIds = new Set(floatingPaste.componentIds);
            const wireIds = new Set(floatingPaste.wireIds);
            const seen = new Set();
            const nodes = [];
            const pushNode = (node) => {
                if (seen.has(node))
                    return;
                seen.add(node);
                nodes.push(node);
            };
            svg.querySelectorAll(".logicComponent[data-component-id]").forEach((node) => {
                if (compIds.has(node.dataset.componentId ?? ""))
                    pushNode(node);
            });
            svg.querySelectorAll(".logicWireGroup[data-wire-id]").forEach((node) => {
                if (wireIds.has(node.dataset.wireId ?? ""))
                    pushNode(node);
            });
            svg.querySelectorAll("[data-floating-paste]").forEach(pushNode);
            floatingPaste.nodes = nodes.map((node) => ({ node, base: node.getAttribute("transform") ?? "" }));
        }
        for (const { node, base } of floatingPaste.nodes) {
            node.setAttribute("transform", base ? `translate(${dx} ${dy}) ${base}` : `translate(${dx} ${dy})`);
        }
    }
    function finalizeFloatingPaste() {
        if (!floatingPaste)
            return;
        const { appliedDx: dx, appliedDy: dy } = floatingPaste;
        const ids = new Set(floatingPaste.componentIds);
        const wireIds = new Set(floatingPaste.wireIds);
        floatingPaste = null;
        const circuit = currentCircuit();
        const pastedComps = [];
        for (const comp of circuit.components) {
            if (!ids.has(comp.id))
                continue;
            comp.x += dx;
            comp.y += dy;
            pastedComps.push(comp);
        }
        for (const wire of circuit.wires) {
            if (!wireIds.has(wire.id))
                continue;
            if (wire.bendPoints) {
                wire.bendPoints = wire.bendPoints.map((p) => ({ x: p.x + dx, y: p.y + dy }));
            }
        }
        const snappedStructure = reattachFreeWireEndpoints(ids) || autoConnectCoincidentPins(ids);
        clearSelection();
        persistProject();
        evaluation = evaluateCurrent();
        if (snappedStructure) {
            renderAll();
            return;
        }
        const dom = getSvgDomCache();
        for (const comp of pastedComps) {
            const group = dom.compGroupsById.get(comp.id);
            if (group) {
                const size = getComponentSize(comp, project);
                group.setAttribute("transform", `translate(${comp.x} ${comp.y}) rotate(${comp.rotation ?? 0} ${size.width / 2} ${size.height / 2})`);
            }
        }
        refreshWireLayerDom();
        syncSelectionDom();
        updateCanvasDynamicDom();
        renderProperties();
        updateStatus();
    }
    function cancelFloatingPaste() {
        if (!floatingPaste)
            return;
        const ids = new Set(floatingPaste.componentIds);
        const wireIds = new Set(floatingPaste.wireIds);
        floatingPaste = null;
        const circuit = currentCircuit();
        circuit.components = circuit.components.filter((c) => !ids.has(c.id));
        circuit.wires = circuit.wires.filter((w) => !wireIds.has(w.id));
        history.pop();
        clearSelection();
        updateToolbarState();
        renderAll();
    }
    function removeComponent(componentId) {
        const circuit = currentCircuit();
        const prevMembership = captureNetWireMembership(circuit);
        circuit.components = circuit.components.filter((item) => item.id !== componentId);
        circuit.wires = circuit.wires.filter((wire) => wire.from.componentId !== componentId && wire.to.componentId !== componentId);
        stabilizeCircuitNetWireColors(circuit, prevMembership);
    }
    function removeInvalidWires(component) {
        const valid = new Set(getComponentPins(component, project).map((pin) => pin.id));
        const prevMembership = captureNetWireMembership(currentCircuit());
        currentCircuit().wires = currentCircuit().wires.filter((wire) => (wire.from.componentId !== component.id || valid.has(wire.from.pinId)) &&
            (wire.to.componentId !== component.id || valid.has(wire.to.pinId)));
        stabilizeCircuitNetWireColors(currentCircuit(), prevMembership);
    }
    function clearSelection() {
        selectedIds.clear();
        selectedWireIds.clear();
        selectedId = null;
        selectedWireId = null;
        selectedNoteId = null;
        pendingWire = null;
    }
    function selectComponent(componentId, additive) {
        if (!additive) {
            selectedIds.clear();
            selectedWireIds.clear();
            selectedIds.add(componentId);
        }
        else if (selectedIds.has(componentId)) {
            selectedIds.delete(componentId);
        }
        else {
            selectedIds.add(componentId);
        }
        syncPrimarySelection(componentId, null);
    }
    function selectWire(wireId, additive) {
        const wire = currentCircuit().wires.find((item) => item.id === wireId);
        if (!wire || wire.mode === "air")
            return;
        if (!additive) {
            selectedIds.clear();
            selectedWireIds.clear();
            selectedWireIds.add(wireId);
        }
        else if (selectedWireIds.has(wireId)) {
            selectedWireIds.delete(wireId);
        }
        else {
            selectedWireIds.add(wireId);
        }
        syncPrimarySelection(null, wireId);
    }
    function selectAll() {
        selectedIds = new Set(currentCircuit().components.map((item) => item.id));
        selectedWireIds = new Set(currentCircuit().wires.filter((item) => item.mode !== "air").map((item) => item.id));
        syncPrimarySelection();
        syncSelectionDom();
        renderProperties();
        updateStatus();
    }
    function syncPrimarySelection(preferredComponent = null, preferredWire = null) {
        selectedId = preferredComponent && selectedIds.has(preferredComponent) ? preferredComponent : selectedIds.values().next().value ?? null;
        selectedWireId = preferredWire && selectedWireIds.has(preferredWire) ? preferredWire : selectedWireIds.values().next().value ?? null;
        if (selectedId)
            selectedWireId = null;
    }
    function snapshot() {
        history.push(cloneProject(project));
        if (history.length > 50)
            history.shift();
        future = [];
        markDirty();
        updateToolbarState();
    }
    function undo() {
        const previous = history.pop();
        if (!previous)
            return;
        closeWireColorPopover();
        future.push(cloneProject(project));
        project = previous;
        currentCircuitId = project.circuits[currentCircuitId] ? currentCircuitId : project.rootCircuitId;
        clearSelection();
        markDirty();
        persistProject();
        renderAll();
    }
    function redo() {
        const next = future.pop();
        if (!next)
            return;
        closeWireColorPopover();
        history.push(cloneProject(project));
        project = next;
        currentCircuitId = project.circuits[currentCircuitId] ? currentCircuitId : project.rootCircuitId;
        clearSelection();
        markDirty();
        persistProject();
        renderAll();
    }
    function addComponentAtNextClick(component) {
        pendingCustomCircuitId = component.subcircuitId ?? null;
        tool = "select";
        pendingWire = null;
        flashStatus(`Клацніть на полі, щоб розмістити ${component.label}`);
        renderCanvas();
    }
    function flushPendingSave() {
        if (saveTimer != null) {
            window.clearTimeout(saveTimer);
            saveTimer = null;
        }
        const result = safeSaveProjectToStorage(STORAGE_KEY, project);
        if (!result.ok && result.error) {
            storageWarning = result.error;
        }
    }
    function persistProject(immediate = false) {
        if (saveTimer != null)
            window.clearTimeout(saveTimer);
        const save = () => {
            const result = safeSaveProjectToStorage(STORAGE_KEY, project);
            saveTimer = null;
            if (!result.ok && result.error) {
                storageWarning = result.error;
                flashStatus(result.error);
                renderDiagnosticsPanel();
            }
            else {
                if (!initialStorage.recovered)
                    storageWarning = null;
                if (immediate)
                    flashStatus("Схему збережено у браузері");
            }
        };
        if (immediate)
            save();
        else
            saveTimer = window.setTimeout(save, 120);
    }
    function formatPinKeyReadable(pinKey) {
        const [compId, pinId] = pinKey.split(":");
        const comp = currentCircuit().components.find((item) => item.id === compId);
        return `${comp?.label ?? compId}.${pinId ?? "?"}`;
    }
    function renderDiagnosticsPanel() {
        const conflictsCount = evaluation.conflicts.size;
        const warningsCount = evaluation.warnings.length;
        const analogErrorsCount = evaluation.analogErrors?.length ?? 0;
        if (!diagOpen &&
            ercBadgeCache &&
            ercBadgeCache.version === wireStructureVersion &&
            ercBadgeCache.circuitId === currentCircuitId &&
            ercBadgeCache.conflicts === conflictsCount &&
            ercBadgeCache.warnings === warningsCount &&
            ercBadgeCache.analogErrors === analogErrorsCount &&
            ercBadgeCache.storageWarning === storageWarning) {
            return;
        }
        const ercIssues = runElectricalRulesCheck(project, currentCircuitId, evaluation);
        const errors = ercIssues.filter((i) => i.severity === "error").map((i) => `[${i.code}] ${i.message}`);
        const warnings = ercIssues.filter((i) => i.severity === "warning").map((i) => `[${i.code}] ${i.message}`);
        if (storageWarning)
            warnings.push(storageWarning);
        ercBadgeCache = {
            version: wireStructureVersion,
            circuitId: currentCircuitId,
            conflicts: conflictsCount,
            warnings: warningsCount,
            analogErrors: analogErrorsCount,
            storageWarning,
            errCount: errors.length,
            warnCount: warnings.length,
        };
        diagButton.classList.remove("error", "hasErrors", "warning", "hasWarnings");
        if (errors.length > 0) {
            diagButton.classList.add("error", "hasErrors");
            diagButton.textContent = `✕ ERC ${errors.length}${warnings.length ? ` · ⚠ ${warnings.length}` : ""}`;
        }
        else if (warnings.length > 0) {
            diagButton.classList.add("warning", "hasWarnings");
            diagButton.textContent = `⚠ ERC ${warnings.length}`;
        }
        else {
            diagButton.textContent = "✓ ERC 0";
        }
        if (!diagOpen)
            return;
        diagPanel.innerHTML = "";
        const list = document.createElement("ul");
        list.className = "logicDiagList";
        if (!errors.length && !warnings.length) {
            const item = document.createElement("li");
            item.className = "logicDiagItem info";
            item.textContent = "Перевірка ERC: порушень і попереджень не виявлено.";
            list.appendChild(item);
        }
        else {
            for (const err of errors) {
                const item = document.createElement("li");
                item.className = "logicDiagItem error";
                item.textContent = err;
                list.appendChild(item);
            }
            for (const warn of warnings) {
                const item = document.createElement("li");
                item.className = "logicDiagItem warning";
                item.textContent = warn;
                list.appendChild(item);
            }
        }
        diagPanel.appendChild(list);
    }
    function updateStatus() {
        const circuit = currentCircuit();
        const hasErr = evaluation.conflicts.size > 0 || (evaluation.analogErrors?.length ?? 0) > 0;
        const issues = [];
        if (evaluation.conflicts.size)
            issues.push(tr(`${evaluation.conflicts.size} конфліктів`, `${evaluation.conflicts.size} conflicts`));
        if (evaluation.warnings.length)
            issues.push(tr(`${evaluation.warnings.length} попереджень`, `${evaluation.warnings.length} warnings`));
        if (evaluation.analogErrors?.length)
            issues.push(tr(`${evaluation.analogErrors.length} помилок аналогової схеми`, `${evaluation.analogErrors.length} analog errors`));
        statusLed.className = `msStatusLed ${hasErr ? "error" : running ? "running" : "paused"}`;
        if (statusFlashTimer == null) {
            const stateText = running
                ? tr("Симуляція активна", "Simulating")
                : simStoppedAtZero
                    ? tr("Зупинено", "Stopped")
                    : tr("Пауза", "Paused");
            statusLeft.textContent = `${stateText} · ${toolLabel(tool)}${issues.length ? ` · ${issues.join(" · ")}` : ""}`;
        }
        statusLeft.classList.toggle("hasIssues", issues.length > 0);
        statusCellSim.textContent = `${integrationMethod === "trapezoidal" ? "TRAP" : "TRAN"}: ${simulationTimeSeconds.toFixed(3)} s · ${simSpeedMultiplier}×`;
        statusRight.textContent = formatStatusRightText(circuit);
        renderDiagnosticsPanel();
    }
    function flashStatus(message) {
        statusLeft.textContent = message;
        if (statusFlashTimer != null)
            window.clearTimeout(statusFlashTimer);
        statusFlashTimer = window.setTimeout(() => {
            statusFlashTimer = null;
            updateStatus();
        }, 2200);
    }
    function onKeyDown(event) {
        if (!open)
            return;
        if (event.code === "Space" && !event.repeat) {
            const target = event.target;
            if (!target.matches("input, textarea, select, [contenteditable='true']")) {
                spacePressed = true;
                svg.classList.add("panReady");
                event.preventDefault();
            }
        }
        if (dialogLayer.classList.contains("hidden") === false) {
            if (event.key === "Escape") {
                event.preventDefault();
                closeDialog();
            }
            return;
        }
        const target = event.target;
        const editingText = target.matches("input, textarea, select, [contenteditable='true']");
        const modifier = event.ctrlKey || event.metaKey;
        const code = event.code;
        if (modifier && code === "KeyC" && !editingText) {
            event.preventDefault();
            copySelection();
        }
        else if (event.key === "F9") {
            event.preventDefault();
            perfPanel.toggle();
        }
        else if (modifier && code === "KeyV" && !editingText) {
            event.preventDefault();
            if (!event.repeat && !floatingPaste)
                pasteSelection();
        }
        else if (modifier && code === "KeyX" && !editingText) {
            event.preventDefault();
            cutSelection();
        }
        else if (modifier && code === "KeyA" && !editingText) {
            event.preventDefault();
            selectAll();
        }
        else if (modifier && code === "KeyW" && !editingText) {
            event.preventDefault();
            openComponentBrowser();
        }
        else if (modifier && code === "KeyZ" && !editingText) {
            event.preventDefault();
            event.shiftKey ? redo() : undo();
        }
        else if (modifier && code === "KeyY" && !editingText) {
            event.preventDefault();
            redo();
        }
        else if (event.key === "F5" && !editingText) {
            event.preventDefault();
            setRunning(!running);
        }
        else if (modifier && code === "KeyR" && !editingText) {
            event.preventDefault();
            if (isComponentTool(tool) || pendingCustomCircuitId) {
                const delta = event.shiftKey ? 270 : 90;
                pendingPlacementRotation = ((pendingPlacementRotation + delta) % 360);
                updatePlacementPreviewDom();
            }
            else if (event.shiftKey) {
                rotateSelectionCounterClockwise();
            }
            else {
                rotateSelectionClockwise();
            }
        }
        else if (modifier && code === "KeyS") {
            event.preventDefault();
            exportProject();
        }
        else if (modifier && code === "KeyP") {
            event.preventDefault();
            triggerPrintSchematic();
        }
        else if (modifier && code === "KeyO") {
            event.preventDefault();
            importInput.click();
        }
        else if (modifier && code === "KeyD" && !editingText) {
            event.preventDefault();
            duplicateSelection();
        }
        else if (pendingWire && event.key === "Backspace" && !editingText) {
            event.preventDefault();
            if (pendingBends.length > 0) {
                const prevBends = pendingBendUndo.pop();
                if (prevBends)
                    pendingBends = prevBends;
                else
                    pendingBends.pop();
                updateWirePreview();
                flashStatus(`Скасовано останній кут дроту (залишилось: ${pendingBends.length})`);
            }
            else {
                cancelPendingConnection();
                updateStatus();
                flashStatus("Побудову з’єднання скасовано");
            }
        }
        else if ((event.key === "Delete" || event.key === "Backspace") && !editingText) {
            event.preventDefault();
            deleteSelection();
        }
        else if (!editingText &&
            !modifier &&
            !event.altKey &&
            selectedIds.size > 0 &&
            (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown")) {
            event.preventDefault();
            const step = (event.shiftKey ? 5 : 1) * Math.max(1, gridStep);
            const ndx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
            const ndy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
            nudgeSelection(ndx, ndy);
        }
        else if (event.key === "Escape" && floatingPaste) {
            event.preventDefault();
            cancelFloatingPaste();
        }
        else if (event.key === "Escape") {
            if (!pendingWire &&
                !isComponentTool(tool) &&
                !pendingCustomCircuitId &&
                dropdown.classList.contains("hidden") &&
                dialogLayer.classList.contains("hidden") &&
                winMgr.hasOpenWindows()) {
                event.preventDefault();
                winMgr.closeTopWindow();
                return;
            }
            event.preventDefault();
            const hadNetHighlight = highlightedNetId !== null;
            highlightedNetId = null;
            closeDropdown();
            closeWireColorPopover();
            wirePreviewPath?.remove();
            cancelPendingConnection();
            pendingCustomCircuitId = null;
            pendingPlacementProps = null;
            pendingPlacementRotation = 0;
            pendingTextNote = null;
            const hadActiveDrag = Boolean(dragState?.moved || bendDragState || wireDragState || noteDragState);
            dragState = null;
            dragFramePending = false;
            bendDragState = null;
            wireDragState = null;
            noteDragState = null;
            if (hadActiveDrag && preDragProject) {
                project = preDragProject;
                currentCircuitId = project.circuits[currentCircuitId] ? currentCircuitId : project.rootCircuitId;
                evaluation = evaluateCurrent();
            }
            preDragProject = null;
            if (marqueeState) {
                marqueeRect?.remove();
                marqueeState = null;
                marqueeRect = null;
            }
            if (diagOpen) {
                diagOpen = false;
                diagPanel.classList.add("hidden");
            }
            clearSelection();
            clearHoveredPin();
            setTool("select");
            if (hadNetHighlight || hadActiveDrag) {
                renderCanvas();
            }
            else {
                syncSelectionDom();
            }
            renderProperties();
            updateStatus();
        }
        else if (!modifier && !event.altKey && !editingText && event.key.length === 1) {
            const pressedKey = event.key.toUpperCase();
            const matching = currentCircuit().components.filter((component) => isVariableAnalogComponent(component.kind) && String(component.props.key ?? "A").trim().toUpperCase() === pressedKey);
            if (matching.length) {
                event.preventDefault();
                snapshot();
                const dir = event.shiftKey ? -1 : 1;
                const summary = [];
                for (const component of matching) {
                    if (component.kind === "A_POTENTIOMETER") {
                        const rawInc = Number(component.props.tolerancePercent ?? component.props.tolerance);
                        const step = Number.isFinite(rawInc) && rawInc > 0 && rawInc <= 50 ? rawInc / 100 : 0.05;
                        const next = clamp(Number((Number(component.props.position ?? 0.5) + dir * step).toFixed(4)), 0, 1);
                        component.props.position = next;
                        summary.push(`${component.label}: ${Math.round(next * 100)}%`);
                    }
                    else {
                        const def = getAnalogDefinition(component.kind);
                        const primaryKey = def?.primaryParameter;
                        if (def && primaryKey) {
                            const ctrl = def.controls?.find((item) => item.key === primaryKey);
                            const pct = clamp(Number(component.props.tolerancePercent ?? component.props.tolerance ?? 10), 1, 90) / 100;
                            const currentVal = Number(component.props[primaryKey] ?? def.defaultParameters[primaryKey] ?? 1);
                            const nextVal = clamp(currentVal * (1 + dir * pct), ctrl?.min ?? 1e-15, ctrl?.max ?? 1e12);
                            component.props[primaryKey] = Number(nextVal.toPrecision(6));
                            resetAnalogHistory(component);
                            summary.push(`${component.label}: ${formatEngineering(nextVal, ctrl?.unit ?? "")}`);
                        }
                    }
                }
                persistProject();
                applyLiveActuationUpdate();
                if (summary.length)
                    flashStatus(summary.join(" • "));
            }
        }
    }
    function onKeyUp(event) {
        if (event.code === "Space") {
            spacePressed = false;
            svg.classList.remove("panReady");
        }
    }
    function computePlacementPosition(kind, world, rotation) {
        const size = getComponentSize({ kind }, project);
        if (kind === "A_GND") {
            const tempGnd = {
                id: "__gnd_anchor_tmp",
                kind: "A_GND",
                label: "GND",
                x: 0,
                y: 0,
                rotation,
                props: {},
                state: {},
            };
            const pinOffset = getPinPosition(tempGnd, "1", project);
            const gndPinDef = getComponentPins(tempGnd, project)[0];
            if (gndPinDef) {
                let bestPinPos = null;
                let bestDist = 12;
                const circuit = currentCircuit();
                for (const comp of circuit.components) {
                    for (const p of getComponentPins(comp, project)) {
                        if (!resolveWireConnection(gndPinDef, p).ok)
                            continue;
                        const pos = getPinPosition(comp, p.id, project);
                        const dist = Math.hypot(world.x - pos.x, world.y - pos.y);
                        if (dist <= bestDist) {
                            bestDist = dist;
                            bestPinPos = pos;
                        }
                    }
                }
                if (bestPinPos) {
                    return {
                        x: bestPinPos.x - pinOffset.x,
                        y: bestPinPos.y - pinOffset.y,
                    };
                }
                const wireNetIds = computeWireNetIds(circuit);
                const routedGeometries = [];
                for (const w of circuit.wires) {
                    if (w.mode === "air")
                        continue;
                    const fc = circuit.components.find((c) => c.id === w.from.componentId);
                    const tc = circuit.components.find((c) => c.id === w.to.componentId);
                    if (!fc || !tc)
                        continue;
                    const fPos = getPinPosition(fc, w.from.pinId, project);
                    const tPos = getPinPosition(tc, w.to.pinId, project);
                    const handles = Array.isArray(w.bendPoints) && w.bendPoints.length
                        ? w.bendPoints.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
                        : routeWireComponentEndpoints(fc, w.from.pinId, tc, w.to.pinId, w.id);
                    routedGeometries.push({
                        id: w.id,
                        netId: wireNetIds.get(w.id) ?? w.id,
                        points: orthogonalRoutePoints(fPos, handles, tPos),
                    });
                }
                if (routedGeometries.length > 0) {
                    const hit = findNearestWireSegmentHit(world, routedGeometries, 10, Math.min(STANDARD_GRID_UNITS, effectiveWireGrid()));
                    if (hit) {
                        return {
                            x: hit.point.x - pinOffset.x,
                            y: hit.point.y - pinOffset.y,
                        };
                    }
                }
            }
            return {
                x: snapToStandard10(world.x - pinOffset.x),
                y: snapToStandard10(world.y - pinOffset.y),
            };
        }
        return {
            x: snapToStandard10(world.x - size.width / 2),
            y: snapToStandard10(world.y - size.height / 2),
        };
    }
    function autoConnectCoincidentPins(movedComponentIds) {
        const circuit = currentCircuit();
        let connectedAny = false;
        for (const compId of movedComponentIds) {
            const compA = circuit.components.find((c) => c.id === compId);
            if (!compA)
                continue;
            const pinsA = getComponentPins(compA, project);
            for (const pinA of pinsA) {
                const posA = getPinPosition(compA, pinA.id, project);
                for (const compB of circuit.components) {
                    if (compB.id === compA.id)
                        continue;
                    if (compB.kind !== "CUSTOM" &&
                        (posA.x < compB.x - 80 || posA.x > compB.x + 280 || posA.y < compB.y - 80 || posA.y > compB.y + 280)) {
                        continue;
                    }
                    const pinsB = getComponentPins(compB, project);
                    for (const pinB of pinsB) {
                        const posB = getPinPosition(compB, pinB.id, project);
                        if (Math.hypot(posA.x - posB.x, posA.y - posB.y) > 1.5)
                            continue;
                        const compat = resolveWireConnection(pinA, pinB);
                        if (!compat.ok)
                            continue;
                        const epA = { componentId: compA.id, pinId: pinA.id };
                        const epB = { componentId: compB.id, pinId: pinB.id };
                        const fromEndpoint = compat.swapped ? epB : epA;
                        const toEndpoint = compat.swapped ? epA : epB;
                        const analogConnection = compat.kind === "analog";
                        const exists = circuit.wires.some((w) => (w.mode ?? "wire") !== "air" && endpointsMatch(w, fromEndpoint, toEndpoint, analogConnection));
                        if (exists || routedEndpointsConnected(fromEndpoint, toEndpoint))
                            continue;
                        circuit.wires = circuit.wires.filter((w) => !(w.mode === "air" && endpointsMatch(w, fromEndpoint, toEndpoint, true)));
                        if (!connectedAny) {
                            stabilizeCircuitNetWireColors(circuit);
                        }
                        const usedWireIds = new Set(circuit.wires.map((item) => item.id));
                        circuit.wires.push({
                            id: createStableId("wire", usedWireIds),
                            from: fromEndpoint,
                            to: { ...toEndpoint },
                            mode: "wire",
                            bendPoints: [],
                        });
                        connectedAny = true;
                    }
                }
            }
        }
        if (connectedAny) {
            stabilizeCircuitNetWireColors(circuit);
            pruneSatisfiedAirwires();
        }
        return connectedAny;
    }
    function tryConnectPlacedComponentToWire(component) {
        const circuit = currentCircuit();
        const pinsA = getComponentPins(component, project);
        if (!pinsA.length)
            return false;
        const wireNetIds = computeWireNetIds(circuit);
        const routedGeometries = [];
        for (const w of circuit.wires) {
            if (w.mode === "air")
                continue;
            if (w.from.componentId === component.id || w.to.componentId === component.id)
                continue;
            const fPos = resolveWireEndpointPosition(circuit, w.from);
            const tPos = resolveWireEndpointPosition(circuit, w.to);
            if (!fPos || !tPos)
                continue;
            const fc = circuit.components.find((c) => c.id === w.from.componentId);
            const tc = circuit.components.find((c) => c.id === w.to.componentId);
            const handles = Array.isArray(w.bendPoints) && w.bendPoints.length
                ? w.bendPoints.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
                : fc && tc
                    ? routeWireComponentEndpoints(fc, w.from.pinId, tc, w.to.pinId, w.id)
                    : defaultWireBendPoints(fPos, tPos, effectiveWireGrid());
            routedGeometries.push({
                id: w.id,
                netId: wireNetIds.get(w.id) ?? w.id,
                points: orthogonalRoutePoints(fPos, handles, tPos),
                wire: w,
            });
        }
        if (!routedGeometries.length)
            return false;
        let connectedAny = false;
        const connectedNetsForComponent = new Set();
        for (const pinA of pinsA) {
            const posA = getPinPosition(component, pinA.id, project);
            const hit = findNearestWireSegmentHit(posA, routedGeometries, 3, Math.min(STANDARD_GRID_UNITS, effectiveWireGrid()));
            if (!hit || connectedNetsForComponent.has(hit.netId))
                continue;
            const targetGeom = routedGeometries.find((g) => g.id === hit.wireId);
            if (!targetGeom || targetGeom.points.length < 2)
                continue;
            let bestSegIdx = 1;
            let bestDist = Infinity;
            let snappedHit = { x: posA.x, y: posA.y };
            for (let i = 1; i < targetGeom.points.length; i += 1) {
                const a = targetGeom.points[i - 1];
                const b = targetGeom.points[i];
                const px = clamp(posA.x, Math.min(a.x, b.x), Math.max(a.x, b.x));
                const py = clamp(posA.y, Math.min(a.y, b.y), Math.max(a.y, b.y));
                const d = Math.hypot(posA.x - px, posA.y - py);
                if (d < bestDist) {
                    bestDist = d;
                    bestSegIdx = i;
                    snappedHit = { x: px, y: py };
                }
            }
            if (bestDist > 2.5)
                continue;
            for (const [ep, toStart] of [
                [targetGeom.wire.from, true],
                [targetGeom.wire.to, false],
            ]) {
                const candComp = circuit.components.find((c) => c.id === ep.componentId);
                const candPin = candComp ? getComponentPins(candComp, project).find((p) => p.id === ep.pinId) : undefined;
                if (!candComp || !candPin)
                    continue;
                const compat = resolveWireConnection(pinA, candPin);
                if (!compat.ok)
                    continue;
                const epSelf = { componentId: component.id, pinId: pinA.id };
                const fromEndpoint = compat.swapped ? { ...ep } : epSelf;
                const toEndpoint = compat.swapped ? epSelf : { ...ep };
                if (routedEndpointsConnected(fromEndpoint, toEndpoint))
                    break;
                const tailPoints = toStart
                    ? [posA, snappedHit, ...targetGeom.points.slice(0, bestSegIdx).reverse()]
                    : [posA, snappedHit, ...targetGeom.points.slice(bestSegIdx)];
                const orientedPoints = simplifyOrthogonalPolyline(compat.swapped ? [...tailPoints].reverse() : tailPoints);
                const corners = routeCornerHandles(orientedPoints);
                const bends = corners.length > 0
                    ? corners
                    : orientedPoints.length >= 2
                        ? [{
                                x: (orientedPoints[0].x + orientedPoints[orientedPoints.length - 1].x) / 2,
                                y: (orientedPoints[0].y + orientedPoints[orientedPoints.length - 1].y) / 2,
                            }]
                        : [];
                if (!connectedAny) {
                    stabilizeCircuitNetWireColors(circuit);
                }
                const usedWireIds = new Set(circuit.wires.map((item) => item.id));
                circuit.wires.push({
                    id: createStableId("wire", usedWireIds),
                    from: fromEndpoint,
                    to: toEndpoint,
                    mode: "wire",
                    bendPoints: bends,
                });
                connectedNetsForComponent.add(hit.netId);
                connectedAny = true;
                break;
            }
        }
        if (connectedAny) {
            stabilizeCircuitNetWireColors(circuit);
            pruneSatisfiedAirwires();
        }
        return connectedAny;
    }
    function updatePlacementPreviewDom() {
        if (!wireCursor || !isComponentTool(tool))
            return;
        const expectedProps = pendingPlacementProps ? JSON.stringify(pendingPlacementProps) : "";
        let preview = svg.querySelector(".logicPlacementPreview");
        const previewPos = computePlacementPosition(tool, wireCursor, pendingPlacementRotation);
        const previewComponent = createComponent(tool, previewPos.x, previewPos.y);
        previewComponent.id = "__placement_preview";
        previewComponent.rotation = pendingPlacementRotation;
        const libTitle = COMPONENT_LIBRARY.find((item) => item.kind === tool)?.title ?? previewComponent.label;
        previewComponent.label = translateComponentTitle(tool, libTitle);
        if (pendingPlacementProps)
            Object.assign(previewComponent.props, pendingPlacementProps);
        if (!preview ||
            preview.dataset.previewKind !== String(tool) ||
            preview.dataset.previewRotation !== String(pendingPlacementRotation) ||
            (preview.dataset.previewProps ?? "") !== expectedProps) {
            svg.querySelectorAll(".logicPlacementPreview").forEach((node) => node.remove());
            const componentLayer = svg.querySelector(".logicComponentLayer");
            if (!componentLayer) {
                renderCanvas();
                return;
            }
            preview = renderComponent(previewComponent);
            preview.classList.add("logicPlacementPreview");
            preview.dataset.previewKind = String(tool);
            preview.dataset.previewRotation = String(pendingPlacementRotation);
            preview.dataset.previewProps = expectedProps;
            preview.style.pointerEvents = "none";
            componentLayer.appendChild(preview);
            syncTouchIndicatorDots(computeComponentTouchPoints([previewComponent], new Set(["__placement_preview"])));
            return;
        }
        const size = getComponentSize({ kind: tool }, project);
        preview.setAttribute("transform", `translate(${previewPos.x} ${previewPos.y}) rotate(${pendingPlacementRotation} ${size.width / 2} ${size.height / 2})`);
        syncTouchIndicatorDots(computeComponentTouchPoints([previewComponent], new Set(["__placement_preview"])));
    }
    function screenToWorld(clientX, clientY) {
        const rect = svg.getBoundingClientRect();
        return {
            x: viewport.x + ((clientX - rect.left) / Math.max(1, rect.width)) * viewport.width,
            y: viewport.y + ((clientY - rect.top) / Math.max(1, rect.height)) * viewport.height,
        };
    }
    function toggleFullscreen() {
        if (document.fullscreenElement === shell) {
            void document.exitFullscreen();
            return;
        }
        if (document.fullscreenElement) {
            void document.exitFullscreen().then(() => shell.requestFullscreen()).catch(() => undefined);
            return;
        }
        void shell.requestFullscreen().catch(() => {
            flashStatus("Браузер не дозволив повноекранний режим");
        });
    }
    function structuralGeometrySignature(p, circuitId) {
        const c = p.circuits[circuitId];
        if (!c)
            return "";
        return JSON.stringify({
            components: c.components.map((item) => [item.id, item.x, item.y, item.rotation ?? 0]),
            wires: c.wires.map((wire) => [wire.id, wire.bendPoints ?? null]),
        });
    }
    function commitDragHistory() {
        if (!preDragProject)
            return;
        if (structuralGeometrySignature(preDragProject, currentCircuitId) === structuralGeometrySignature(project, currentCircuitId)) {
            return;
        }
        history.push(preDragProject);
        if (history.length > 50)
            history.shift();
        future = [];
        markDirty();
        updateToolbarState();
    }
    function ensureWireBendPoints(wire) {
        if (wire.mode === "air")
            return (wire.bendPoints = []);
        if (Array.isArray(wire.bendPoints) && wire.bendPoints.length)
            return wire.bendPoints;
        const source = currentCircuit().components.find((item) => item.id === wire.from.componentId);
        const destination = currentCircuit().components.find((item) => item.id === wire.to.componentId);
        if (!source || !destination)
            return (wire.bendPoints = []);
        wire.bendPoints = routeWireComponentEndpoints(source, wire.from.pinId, destination, wire.to.pinId, wire.id);
        return wire.bendPoints;
    }
    function nextNetName() {
        const used = new Set(currentCircuit().wires.map((wire) => String(wire.netName ?? "").toUpperCase()).filter(Boolean));
        let index = 1;
        while (used.has(`NET${index}`))
            index += 1;
        return `NET${index}`;
    }
    function straightPath(from, to) {
        return `M${from.x} ${from.y} L${to.x} ${to.y}`;
    }
    function resolveWireEndpointPosition(circuit, ep) {
        if (isFreeWireEndpoint(ep))
            return { x: Number(ep.freeX), y: Number(ep.freeY) };
        const comp = circuit === currentCircuit()
            ? findComponentFast(ep.componentId)
            : circuit.components.find((item) => item.id === ep.componentId);
        if (!comp)
            return null;
        return getPinPosition(comp, ep.pinId, project);
    }
    function createFreeWireEndpoint(wireId, side, pos) {
        return {
            componentId: FREE_WIRE_COMPONENT_ID,
            pinId: `free_${wireId}_${side}_${freeEndpointSeq++}`,
            freeX: pos.x,
            freeY: pos.y,
        };
    }
    function detachDraggedComponentsFromWires(state) {
        if (state.detached)
            return;
        state.detached = true;
        const circuit = currentCircuit();
        const detachedWireIds = new Set();
        for (const wire of circuit.wires) {
            if (wire.mode === "air")
                continue;
            const fromMoved = state.origins.has(wire.from.componentId);
            const toMoved = state.origins.has(wire.to.componentId);
            if (fromMoved === toMoved)
                continue;
            const wo = state.wireOrigins.find((item) => item.wireId === wire.id);
            const origFromPos = wo ? wo.origFromPos : resolveWireEndpointPosition(circuit, wire.from);
            const origToPos = wo ? wo.origToPos : resolveWireEndpointPosition(circuit, wire.to);
            if (!origFromPos || !origToPos)
                continue;
            const handles = wo ? wo.bendPoints : (wire.bendPoints ?? []);
            const pts = orthogonalRoutePoints(origFromPos, handles, origToPos);
            const corners = routeCornerHandles(pts);
            wire.bendPoints = corners.length
                ? corners
                : [{ x: (origFromPos.x + origToPos.x) / 2, y: (origFromPos.y + origToPos.y) / 2 }];
            if (fromMoved) {
                wire.from = createFreeWireEndpoint(wire.id, "from", origFromPos);
            }
            else {
                wire.to = createFreeWireEndpoint(wire.id, "to", origToPos);
            }
            detachedWireIds.add(wire.id);
        }
        if (detachedWireIds.size > 0) {
            wireStructureVersion += 1;
            state.wireOrigins = state.wireOrigins.filter((item) => !detachedWireIds.has(item.wireId));
            state.dragAuxNodes = undefined;
            evaluation = evaluateCurrent();
            refreshWireLayerDom();
            updateCanvasDynamicDom();
            spreadsheetDock.updateLive();
            winMgr.updateAll();
            flashStatus(tr("Елемент від’єднано від дротів (Ctrl+ЛКМ)", "Component detached from wires (Ctrl+Drag)"));
        }
    }
    function reattachFreeWireEndpoints(componentIds) {
        const circuit = currentCircuit();
        let reattached = false;
        for (const compId of componentIds) {
            const comp = circuit.components.find((item) => item.id === compId);
            if (!comp)
                continue;
            const pinsA = getComponentPins(comp, project);
            for (const pinA of pinsA) {
                const posA = getPinPosition(comp, pinA.id, project);
                for (const wire of circuit.wires) {
                    if (wire.mode === "air")
                        continue;
                    for (const side of ["from", "to"]) {
                        const ep = wire[side];
                        const otherSide = side === "from" ? "to" : "from";
                        const otherEp = wire[otherSide];
                        if (!isFreeWireEndpoint(ep))
                            continue;
                        if (Math.hypot((ep.freeX ?? 0) - posA.x, (ep.freeY ?? 0) - posA.y) > 6)
                            continue;
                        if (otherEp.componentId === comp.id)
                            continue;
                        if (!isFreeWireEndpoint(otherEp)) {
                            const otherComp = circuit.components.find((c) => c.id === otherEp.componentId);
                            const otherPin = otherComp
                                ? getComponentPins(otherComp, project).find((p) => p.id === otherEp.pinId)
                                : undefined;
                            if (!otherPin || !resolveWireConnection(pinA, otherPin).ok)
                                continue;
                        }
                        wire[side] = { componentId: comp.id, pinId: pinA.id };
                        if (!isFreeWireEndpoint(wire.from) && !isFreeWireEndpoint(wire.to)) {
                            const fc = circuit.components.find((c) => c.id === wire.from.componentId);
                            const tc = circuit.components.find((c) => c.id === wire.to.componentId);
                            const fp = fc ? getComponentPins(fc, project).find((p) => p.id === wire.from.pinId) : undefined;
                            const tp = tc ? getComponentPins(tc, project).find((p) => p.id === wire.to.pinId) : undefined;
                            if (fp && tp) {
                                const compat = resolveWireConnection(fp, tp);
                                if (compat.ok && compat.swapped) {
                                    const prevFrom = wire.from;
                                    wire.from = wire.to;
                                    wire.to = prevFrom;
                                    if (Array.isArray(wire.bendPoints) && wire.bendPoints.length) {
                                        wire.bendPoints = [...wire.bendPoints].reverse();
                                    }
                                }
                            }
                        }
                        reattached = true;
                    }
                }
            }
        }
        if (reattached) {
            wireStructureVersion += 1;
            stabilizeCircuitNetWireColors(circuit);
            pruneSatisfiedAirwires();
        }
        return reattached;
    }
    function wireRoute(wire, from, to, crossings = []) {
        if (wire.mode === "air")
            return { path: straightPath(from, to), handles: [] };
        let fallbackHandles;
        if (Array.isArray(wire.bendPoints) && wire.bendPoints.length) {
            fallbackHandles = wire.bendPoints.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
        }
        else {
            const fromComp = currentCircuit().components.find((item) => item.id === wire.from.componentId);
            const toComp = currentCircuit().components.find((item) => item.id === wire.to.componentId);
            fallbackHandles = fromComp && toComp
                ? routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id)
                : defaultWireBendPoints(from, to, effectiveWireGrid());
        }
        const routePoints = orthogonalRoutePoints(from, fallbackHandles, to);
        const path = crossings.length
            ? buildOrthogonalPathWithHops(routePoints, crossings, 5)
            : orthogonalPathFromPoints(routePoints);
        return { path, handles: routeCornerHandles(routePoints) };
    }
    function wireHasConflict(wire) {
        if (isFreeWireEndpoint(wire.from) || isFreeWireEndpoint(wire.to))
            return false;
        if (!wireStaticConflictCache || wireStaticConflictCache.version !== wireStructureVersion) {
            wireStaticConflictCache = { version: wireStructureVersion, map: new Map() };
        }
        let entry = wireStaticConflictCache.map.get(wire.id);
        if (!entry) {
            const source = findComponentFast(wire.from.componentId);
            const destination = findComponentFast(wire.to.componentId);
            if (!source || !destination || sameEndpoint(wire.from, wire.to)) {
                entry = { hard: true, checkToKey: null };
            }
            else {
                const sourcePin = getComponentPins(source, project).find((pin) => pin.id === wire.from.pinId);
                const destinationPin = getComponentPins(destination, project).find((pin) => pin.id === wire.to.pinId);
                if (!sourcePin || !destinationPin) {
                    entry = { hard: true, checkToKey: null };
                }
                else {
                    const compat = resolveWireConnection(sourcePin, destinationPin);
                    if (!compat.ok || compat.swapped) {
                        entry = { hard: true, checkToKey: null };
                    }
                    else if (compat.kind === "digital" || compat.kind === "analog-to-digital") {
                        entry = { hard: false, checkToKey: `${wire.to.componentId}:${wire.to.pinId}` };
                    }
                    else {
                        entry = { hard: false, checkToKey: null };
                    }
                }
            }
            wireStaticConflictCache.map.set(wire.id, entry);
        }
        if (entry.hard)
            return true;
        return entry.checkToKey !== null && evaluation.conflicts.has(entry.checkToKey);
    }
    function isValidWireTarget(component, pinId) {
        const pin = getComponentPins(component, project).find((item) => item.id === pinId);
        if (!pin)
            return false;
        if (!pendingWire)
            return true;
        if (sameEndpoint(pendingWire, { componentId: component.id, pinId }))
            return false;
        const source = currentCircuit().components.find((item) => item.id === pendingWire.componentId);
        const sourcePin = source ? getComponentPins(source, project).find((item) => item.id === pendingWire.pinId) : undefined;
        if (!sourcePin)
            return false;
        return resolveWireConnection(sourcePin, pin).ok;
    }
    function updateWireDom(wire) {
        const group = getSvgDomCache().wireGroupsById.get(wire.id);
        if (!group)
            return;
        const circuit = currentCircuit();
        const from = resolveWireEndpointPosition(circuit, wire.from);
        const to = resolveWireEndpointPosition(circuit, wire.to);
        if (!from || !to)
            return;
        const route = wireRoute(wire, from, to);
        group.querySelectorAll(".logicWire, .logicWireHit").forEach((path) => path.setAttribute("d", route.path));
        if (wire.mode === "air") {
            if (!showAirwires || isAirwireSatisfied(wire))
                group.setAttribute("display", "none");
            else
                group.removeAttribute("display");
            const path = group.querySelector(".logicAirwire");
            if (path)
                path.setAttribute("d", straightPath(from, to));
            const labels = group.querySelectorAll(".logicAirwireLabel");
            const replacements = [renderConnectionLabel(from, to, wire.netName || "NET", true), renderConnectionLabel(to, from, wire.netName || "NET", false)];
            labels.forEach((label, index) => {
                const replacement = replacements[index];
                if (!replacement)
                    return;
                for (const attr of ["x", "y", "text-anchor"])
                    label.setAttribute(attr, replacement.getAttribute(attr) || "");
                label.textContent = replacement.textContent;
            });
        }
        const visible = dynQ(group, ".logicWire");
        if (visible) {
            const conflict = wireHasConflict(wire);
            if (visible.classList.contains("conflict") !== conflict)
                visible.classList.toggle("conflict", conflict);
            const { netIds: wireNetIds, colors: netColors } = getCachedNetColors(circuit);
            const stroke = resolveRoutedWireStrokeColor(wire, wireNetIds, netColors) ?? "";
            if (visible.dataset.dynStroke !== stroke) {
                visible.dataset.dynStroke = stroke;
                if (stroke)
                    visible.style.stroke = stroke;
                else
                    visible.style.removeProperty("stroke");
            }
        }
        if (selectedWireIds.has(wire.id)) {
            const handles = group.querySelectorAll(".logicWireBendHandle");
            if (handles.length === route.handles.length) {
                handles.forEach((handle, index) => {
                    const point = route.handles[index];
                    handle.setAttribute("x", String(point.x - 2.5));
                    handle.setAttribute("y", String(point.y - 2.5));
                });
            }
            else {
                handles.forEach((h) => h.remove());
                route.handles.forEach((point, index) => {
                    group.appendChild(svgElement("rect", {
                        x: point.x - 2.5,
                        y: point.y - 2.5,
                        width: 5,
                        height: 5,
                        rx: 0.75,
                        class: "logicWireBendHandle",
                        "data-wire-id": wire.id,
                        "data-wire-bend-index": index,
                    }));
                });
            }
        }
    }
    function updateDraggedComponentsDom(ids, suppressTouchDots = false) {
        perfMeasure("updateDraggedComponentsDom (перетягування)", () => updateDraggedComponentsDomImpl(ids, suppressTouchDots));
    }
    function updateDraggedComponentsDomImpl(ids, suppressTouchDots = false) {
        const moved = new Set(ids);
        const movedComps = [];
        const dom = getSvgDomCache();
        for (const id of moved) {
            const component = findComponentFast(id);
            const group = dom.compGroupsById.get(id);
            if (component)
                movedComps.push(component);
            if (component && group) {
                const size = getComponentSize(component, project);
                group.setAttribute("transform", `translate(${component.x} ${component.y}) rotate(${component.rotation ?? 0} ${size.width / 2} ${size.height / 2})`);
            }
        }
        syncTouchIndicatorDots(!suppressTouchDots && moved.size <= 8 && movedComps.length ? computeComponentTouchPoints(movedComps, moved) : []);
        const circuit = currentCircuit();
        if (dragState) {
            for (const wo of dragState.wireOrigins) {
                const wire = dragState.wiresById.get(wo.wireId);
                if (wire)
                    updateWireDom(wire);
            }
        }
        else {
            for (const wire of circuit.wires) {
                if (moved.has(wire.from.componentId) || moved.has(wire.to.componentId)) {
                    updateWireDom(wire);
                }
            }
        }
        if (showDcNodeVoltages) {
            svg.querySelectorAll(".logicNodeVoltageTag").forEach((tag) => {
                const anchor = tag.dataset.nodeAnchor;
                if (!anchor)
                    return;
                const sep = anchor.indexOf(":");
                if (sep < 0)
                    return;
                const compId = anchor.slice(0, sep);
                const pinId = anchor.slice(sep + 1);
                if (!moved.has(compId))
                    return;
                const comp = currentCircuit().components.find((item) => item.id === compId);
                if (!comp)
                    return;
                const pos = getPinPosition(comp, pinId, project);
                tag.setAttribute("transform", `translate(${pos.x} ${pos.y - 16})`);
            });
        }
    }
    function updateHoveredPinFromPoint(clientX, clientY, eventTarget) {
        const directPin = eventTarget?.closest("[data-pin]") ?? null;
        const node = directPin ?? document.elementFromPoint(clientX, clientY)?.closest("[data-pin]");
        let next = node?.dataset.componentId && node.dataset.pin
            ? { componentId: String(node.dataset.componentId), pinId: String(node.dataset.pin) }
            : null;
        if (!next && wireCursor && (pendingWire || tool === "select" || tool === "wire")) {
            const world = screenToWorld(clientX, clientY);
            const snapRadius = pendingWire ? 16 : tool === "wire" ? 8 : 4.5;
            let bestDistSq = snapRadius * snapRadius;
            for (const component of currentCircuit().components) {
                if (component.kind !== "CUSTOM" &&
                    (world.x < component.x - 80 || world.x > component.x + 280 || world.y < component.y - 80 || world.y > component.y + 280)) {
                    continue;
                }
                const pins = getComponentPins(component, project);
                for (const pin of pins) {
                    if (pendingWire && sameEndpoint(pendingWire, { componentId: component.id, pinId: pin.id }))
                        continue;
                    if (pendingWire && !isValidWireTarget(component, pin.id))
                        continue;
                    const pos = getPinPosition(component, pin.id, project);
                    const dx = pos.x - world.x;
                    const dy = pos.y - world.y;
                    const dSq = dx * dx + dy * dy;
                    if (dSq <= bestDistSq) {
                        bestDistSq = dSq;
                        next = { componentId: component.id, pinId: pin.id };
                    }
                }
            }
        }
        if (next?.componentId === hoveredPin?.componentId && next?.pinId === hoveredPin?.pinId)
            return;
        clearHoveredPin();
        if (!next) {
            if (!pendingWire && !isComponentTool(tool) && !dragState) {
                syncTouchIndicatorDots([]);
            }
            return;
        }
        hoveredPin = next;
        const component = currentCircuit().components.find((item) => item.id === next.componentId);
        const pinCircle = Array.from(svg.querySelectorAll(".logicPin")).find((circle) => circle.dataset.componentId === next.componentId && circle.dataset.pin === next.pinId) ?? null;
        if (component && pinCircle) {
            const valid = isValidWireTarget(component, next.pinId);
            pinCircle.classList.add(valid ? "wire-target" : "wire-target-invalid");
            if (!valid) {
                const symScale = getCircuitSymbolScale(project, currentCircuitId);
                const pinScale = symScale < 1 ? Math.max(0.75, symScale) : 1;
                pinCircle.setAttribute("r", String(Number((3.4 * pinScale).toFixed(2))));
            }
        }
        if (component && !pendingWire && !isComponentTool(tool) && !dragState) {
            syncTouchIndicatorDots([getPinPosition(component, next.pinId, project)]);
        }
    }
    function clearHoveredPin() {
        hoveredPin = null;
        svg.querySelectorAll(".logicPin.wire-target, .logicPin.wire-target-invalid").forEach((node) => {
            node.classList.remove("wire-target", "wire-target-invalid");
            const isActive = Boolean(pendingWire &&
                node.dataset.componentId === pendingWire.componentId &&
                node.dataset.pin === pendingWire.pinId);
            if (!isActive && !node.classList.contains("net-highlighted")) {
                node.setAttribute("r", "0");
            }
        });
    }
    function updateMarqueeRect() {
        if (!marqueeState)
            return;
        if (!marqueeRect || !marqueeRect.isConnected) {
            marqueeRect = svgElement("rect", { class: "logicMarquee" });
            svg.appendChild(marqueeRect);
        }
        const bounds = normalizedRect(marqueeState.start, marqueeState.current);
        marqueeRect.setAttribute("x", String(bounds.x));
        marqueeRect.setAttribute("y", String(bounds.y));
        marqueeRect.setAttribute("width", String(bounds.width));
        marqueeRect.setAttribute("height", String(bounds.height));
    }
    function getComponentWorldBodyBounds(component) {
        const size = getComponentSize(component, project);
        const hb = componentHitboxBounds(component, size);
        const rot = ((component.rotation ?? 0) % 360 + 360) % 360;
        const cx = size.width / 2;
        const cy = size.height / 2;
        const corners = [
            { x: hb.x, y: hb.y },
            { x: hb.x + hb.width, y: hb.y },
            { x: hb.x + hb.width, y: hb.y + hb.height },
            { x: hb.x, y: hb.y + hb.height },
        ].map((pt) => {
            const dx = pt.x - cx;
            const dy = pt.y - cy;
            if (rot === 90)
                return { x: component.x + cx - dy, y: component.y + cy + dx };
            if (rot === 180)
                return { x: component.x + cx - dx, y: component.y + cy - dy };
            if (rot === 270)
                return { x: component.x + cx + dy, y: component.y + cy - dx };
            return { x: component.x + pt.x, y: component.y + pt.y };
        });
        const minX = Math.min(...corners.map((c) => c.x));
        const maxX = Math.max(...corners.map((c) => c.x));
        const minY = Math.min(...corners.map((c) => c.y));
        const maxY = Math.max(...corners.map((c) => c.y));
        return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }
    function finishMarqueeSelection() {
        if (!marqueeState)
            return;
        const bounds = normalizedRect(marqueeState.start, marqueeState.current);
        const circuit = currentCircuit();
        for (const component of circuit.components) {
            const bodyBounds = getComponentWorldBodyBounds(component);
            if (rectanglesIntersect(bounds, bodyBounds)) {
                selectedIds.add(component.id);
            }
        }
        for (const wire of circuit.wires) {
            if (wire.mode === "air")
                continue;
            const fPos = resolveWireEndpointPosition(circuit, wire.from);
            const tPos = resolveWireEndpointPosition(circuit, wire.to);
            if (!fPos || !tPos)
                continue;
            const fc = circuit.components.find((c) => c.id === wire.from.componentId);
            const tc = circuit.components.find((c) => c.id === wire.to.componentId);
            const handles = Array.isArray(wire.bendPoints) && wire.bendPoints.length
                ? wire.bendPoints.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
                : fc && tc
                    ? routeWireComponentEndpoints(fc, wire.from.pinId, tc, wire.to.pinId, wire.id)
                    : defaultWireBendPoints(fPos, tPos, effectiveWireGrid());
            const pts = orthogonalRoutePoints(fPos, handles, tPos);
            for (let i = 1; i < pts.length; i += 1) {
                const a = pts[i - 1];
                const b = pts[i];
                const isHoriz = Math.abs(a.y - b.y) <= 1;
                const isVert = Math.abs(a.x - b.x) <= 1;
                const hits = isHoriz
                    ? a.y >= bounds.y && a.y <= bounds.y + bounds.height && Math.max(Math.min(a.x, b.x), bounds.x) <= Math.min(Math.max(a.x, b.x), bounds.x + bounds.width)
                    : isVert
                        ? a.x >= bounds.x && a.x <= bounds.x + bounds.width && Math.max(Math.min(a.y, b.y), bounds.y) <= Math.min(Math.max(a.y, b.y), bounds.y + bounds.height)
                        : false;
                if (hits) {
                    selectedWireIds.add(wire.id);
                    break;
                }
            }
        }
        syncPrimarySelection();
    }
    function openPinContextMenu(endpoint, clientX, clientY) {
        const component = currentCircuit().components.find((item) => item.id === endpoint.componentId);
        const pin = component ? getComponentPins(component, project).find((item) => item.id === endpoint.pinId) : undefined;
        if (!component || !pin)
            return;
        dropdown.innerHTML = "";
        dropdown.classList.remove("logicComponentCategoryMenu", "logicPinContextMenu");
        dropdown.classList.add("logicPinContextMenu");
        const heading = div("logicPinContextHeading");
        heading.textContent = `${component.label}.${pin.label || pin.id}`;
        dropdown.appendChild(heading);
        const addAction = (label, handler) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.addEventListener("click", () => { closeDropdown(); handler(); });
            dropdown.appendChild(button);
        };
        addAction(tr("Почати звичайний дріт", "Start routed wire"), () => startConnection(endpoint, "wire"));
        addAction(tr("Створити логічне з’єднання (connection line)", "Create logical connection (connection line)"), () => startConnection(endpoint, "air"));
        const links = currentCircuit().wires.filter((wire) => wire.mode === "air" && (sameEndpoint(wire.from, endpoint) || sameEndpoint(wire.to, endpoint)));
        for (const link of links) {
            const other = sameEndpoint(link.from, endpoint) ? link.to : link.from;
            const otherComponent = currentCircuit().components.find((item) => item.id === other.componentId);
            addAction(`${tr("Видалити", "Remove")} ${link.netName || "NET"} → ${otherComponent?.label ?? other.componentId}.${other.pinId}`, () => {
                snapshot();
                const prevMembership = captureNetWireMembership(currentCircuit());
                currentCircuit().wires = currentCircuit().wires.filter((wire) => wire.id !== link.id);
                stabilizeCircuitNetWireColors(currentCircuit(), prevMembership);
                persistProject();
                renderAll();
            });
        }
        dropdown.style.left = `${Math.max(8, Math.min(clientX, window.innerWidth - 320))}px`;
        dropdown.style.top = `${Math.max(8, Math.min(clientY, window.innerHeight - 180))}px`;
        dropdown.classList.remove("hidden");
    }
    function sameEndpoint(a, b) {
        return a.componentId === b.componentId && a.pinId === b.pinId;
    }
    // Right-click context menu for placed components.
    function openComponentContextMenu(component, clientX, clientY) {
        dropdown.innerHTML = "";
        dropdown.classList.remove("logicComponentCategoryMenu");
        dropdown.classList.add("logicPinContextMenu");
        const heading = div("logicPinContextHeading");
        heading.textContent = component.label;
        dropdown.appendChild(heading);
        const addAction = (label, handler) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.addEventListener("click", () => { closeDropdown(); handler(); });
            dropdown.appendChild(button);
        };
        if (TOGGLE_ON_CLICK_KINDS.has(component.kind)) {
            addAction(tr("Перемкнути", "Toggle"), () => toggleSwitchComponent(component));
        }
        addAction(tr("Повернути на 90°   Ctrl+R", "Rotate 90° CW   Ctrl+R"), rotateSelectionClockwise);
        addAction(tr("Повернути на −90°   Ctrl+Shift+R", "Rotate 90° CCW   Ctrl+Shift+R"), rotateSelectionCounterClockwise);
        addAction(tr("Копіювати   Ctrl+C", "Copy   Ctrl+C"), copySelection);
        addAction(tr("Дублювати   Ctrl+D", "Duplicate   Ctrl+D"), duplicateSelection);
        if (component.kind === "CUSTOM" && component.subcircuitId) {
            addAction(tr("Відкрити мікросхему", "Open Subcircuit"), () => enterCircuit(component.subcircuitId));
        }
        if (EDITABLE_BUILTIN_KINDS.has(component.kind)) {
            addAction(tr("Розкрити внутрішню схему", "Expand Internal Schematic"), () => {
                snapshot();
                const circuitId = expandBuiltinComponent(project, currentCircuitId, component.id);
                if (!circuitId)
                    return;
                persistProject();
                renderAll();
                enterCircuit(circuitId);
            });
        }
        if (BENCH_INSTRUMENT_KINDS.has(component.kind)) {
            addAction(tr("Панель приладу…", "Instrument Panel..."), () => {
                openBenchInstrumentForComponent(component);
            });
        }
        addAction(tr("Властивості…", "Properties..."), () => openComponentPropertiesDialog(component));
        addAction(tr("Видалити   Delete", "Delete   Delete"), deleteSelection);
        dropdown.style.left = `${Math.max(8, Math.min(clientX, window.innerWidth - 320))}px`;
        dropdown.style.top = `${Math.max(8, Math.min(clientY, window.innerHeight - 260))}px`;
        dropdown.classList.remove("hidden");
    }
    function mergedModelsForKind(kind) {
        const cat = getCatalogModelsForKind(kind);
        const defModels = getAnalogDefinition(kind)?.models ?? [];
        if (!cat.length)
            return [...defModels];
        if (!defModels.length)
            return [...cat];
        const seen = new Set(cat.map((m) => m.id));
        return [...cat, ...defModels.filter((m) => !seen.has(m.id))];
    }
    function resolveComponentPinNetLabel(comp, pinId) {
        const key = `${comp.id}:${pinId}`;
        const nets = extractCircuitNets(project, currentCircuitId, evaluation);
        const hit = nets.find((n) => n.pinKeys.includes(key));
        return hit ? hit.displayName : "—";
    }
    function placeOrOpenInstrument(kind) {
        const existing = currentCircuit().components.find((c) => c.kind === kind);
        if (existing) {
            focusComponentOnSheet(existing.id, true);
            return;
        }
        pendingPlacementProps = null;
        setTool(kind);
        const fallbackTitle = COMPONENT_LIBRARY.find((e) => e.kind === kind)?.title ?? kind;
        const titleText = translateComponentTitle(kind, fallbackTitle);
        flashStatus(tr(`${titleText}: клацніть на робочому полі для розміщення`, `${titleText}: click on schematic sheet to place`));
    }
    function openWireContextMenu(wire, clientX, clientY) {
        dropdown.innerHTML = "";
        dropdown.classList.remove("logicComponentCategoryMenu");
        dropdown.classList.add("logicPinContextMenu");
        const heading = div("logicPinContextHeading");
        heading.textContent = wire.netName ? `${tr("Дріт", "Wire")} · ${wire.netName}` : tr("Провідник (Net)", "Conductor (Net)");
        dropdown.appendChild(heading);
        const addAction = (label, handler) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.addEventListener("click", () => {
                closeDropdown();
                handler();
            });
            dropdown.appendChild(button);
        };
        addAction(tr("Мітка вузла (Net Name)…", "Net Name Label..."), () => openWireNetNameDialog(wire));
        addAction(tr("Підсвітити вузол на схемі", "Highlight Net on Sheet"), () => {
            const nets = extractCircuitNets(project, currentCircuitId, evaluation);
            const hit = nets.find((n) => n.wireIds.includes(wire.id));
            if (hit)
                setHighlightedNet(hit.netId);
        });
        addAction(tr("Колір дроту…", "Wire Color..."), () => openWireColorMenu(wire, clientX, clientY));
        if (wire.netName) {
            addAction(tr("Очистити мітку вузла", "Clear Net Label"), () => {
                snapshot();
                delete wire.netName;
                persistProject();
                renderAll();
            });
        }
        addAction(tr("Видалити дріт   Delete", "Delete Wire   Delete"), deleteSelection);
        dropdown.style.left = `${Math.max(8, Math.min(clientX, window.innerWidth - 280))}px`;
        dropdown.style.top = `${Math.max(8, Math.min(clientY, window.innerHeight - 220))}px`;
        dropdown.classList.remove("hidden");
    }
    function openWireNetNameDialog(wire) {
        const field = inputControl("Назва вузла (наприклад VCC, VIN, VOUT, CLK):", wire.netName ?? "");
        field.input.placeholder = "VOUT";
        const apply = () => {
            const val = field.input.value.trim();
            snapshot();
            if (val)
                wire.netName = val;
            else
                delete wire.netName;
            persistProject();
            closeDialog();
            renderAll();
            flashStatus(val ? `Призначено мітку вузла «${val}»` : "Мітку вузла очищено");
        };
        field.input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                apply();
            }
        });
        showCustomDialog("Мітка вузла (Net Name)", field.wrap, "OK", apply, true);
        window.setTimeout(() => {
            field.input.focus();
            field.input.select();
        }, 0);
    }
    function promptWireNetNameAction() {
        const selectedWire = selectedWireId
            ? currentCircuit().wires.find((w) => w.id === selectedWireId && w.mode !== "air")
            : undefined;
        if (selectedWire) {
            openWireNetNameDialog(selectedWire);
            return;
        }
        flashStatus("Виберіть дріт або клацніть правою кнопкою по провіднику → «Мітка вузла (Net Name)…»");
    }
    function openRenameNetDialog(net) {
        if (net.isGround) {
            flashStatus("Опорний вузол GND має фіксовану назву 0 / GND");
            return;
        }
        const field = inputControl(`Нова назва для вузла «${net.displayName}»:`, net.customName ?? "");
        field.input.placeholder = "VOUT";
        const apply = () => {
            const val = field.input.value.trim();
            const circuit = currentCircuit();
            const targetSet = new Set(net.wireIds);
            snapshot();
            let assigned = false;
            for (const w of circuit.wires) {
                if (!targetSet.has(w.id))
                    continue;
                if (val && !assigned) {
                    w.netName = val;
                    assigned = true;
                }
                else {
                    delete w.netName;
                }
            }
            persistProject();
            closeDialog();
            renderAll();
            flashStatus(val ? `Вузол перейменовано на «${val}»` : "Користувацьку назву вузла скинуто");
        };
        field.input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                apply();
            }
        });
        showCustomDialog("Перейменувати вузол (Net)", field.wrap, "OK", apply, true);
        window.setTimeout(() => {
            field.input.focus();
            field.input.select();
        }, 0);
    }
    function openAddTextNoteDialog() {
        const field = textareaControl("Текст інженерної примітки на аркуші:", "Примітка: f_0 = 1.59 кГц");
        field.input.rows = 3;
        const apply = () => {
            const val = field.input.value.trim();
            if (!val) {
                closeDialog();
                return;
            }
            pendingTextNote = val;
            closeDialog();
            flashStatus("Клацніть на робочому полі, щоб розмістити текстову примітку");
        };
        showCustomDialog("Текстова примітка на схемі", field.wrap, "Розмістити", apply, true);
        window.setTimeout(() => {
            field.input.focus();
            field.input.select();
        }, 0);
    }
    function openEditTextNoteDialog(note) {
        const field = textareaControl("Редагувати текст примітки:", note.text);
        field.input.rows = 4;
        const apply = () => {
            const val = field.input.value.trim();
            snapshot();
            if (!val) {
                currentCircuit().notes = (currentCircuit().notes ?? []).filter((n) => n.id !== note.id);
                selectedNoteId = null;
            }
            else {
                note.text = val;
            }
            persistProject();
            closeDialog();
            renderAll();
        };
        showCustomDialog("Редагування примітки", field.wrap, "Зберегти", apply, true);
        window.setTimeout(() => field.input.focus(), 0);
    }
    function openNoteContextMenu(noteId, clientX, clientY) {
        const note = (currentCircuit().notes ?? []).find((n) => n.id === noteId);
        if (!note)
            return;
        dropdown.innerHTML = "";
        dropdown.classList.remove("logicComponentCategoryMenu");
        dropdown.classList.add("logicPinContextMenu");
        const heading = div("logicPinContextHeading");
        heading.textContent = "Текстова примітка";
        dropdown.appendChild(heading);
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.textContent = "Редагувати текст…";
        editBtn.addEventListener("click", () => {
            closeDropdown();
            openEditTextNoteDialog(note);
        });
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = "Видалити примітку";
        delBtn.addEventListener("click", () => {
            closeDropdown();
            selectedNoteId = note.id;
            deleteSelection();
        });
        dropdown.append(editBtn, delBtn);
        dropdown.style.left = `${Math.max(8, Math.min(clientX, window.innerWidth - 240))}px`;
        dropdown.style.top = `${Math.max(8, Math.min(clientY, window.innerHeight - 160))}px`;
        dropdown.classList.remove("hidden");
    }
    function openSheetTitleDialog() {
        const circuit = currentCircuit();
        const wrap = div("logicPromptGroup");
        const projField = inputControl("Назва проєкту (Кутовий штамп):", project.name);
        const sheetField = inputControl("Назва поточного аркуша:", circuit.name);
        wrap.append(projField.wrap, sheetField.wrap);
        const apply = () => {
            const nextProj = projField.input.value.trim() || project.name;
            const nextSheet = sheetField.input.value.trim() || circuit.name;
            snapshot();
            project.name = nextProj;
            circuit.name = nextSheet;
            persistProject();
            closeDialog();
            renderAll();
            flashStatus("Кутовий штамп аркуша оновлено");
        };
        showCustomDialog("Кутовий штамп креслення (Title Block)", wrap, "Зберегти", apply, true);
        window.setTimeout(() => projField.input.focus(), 0);
    }
    // Draggable, multi-window tabbed properties inspector supporting all analog & digital components.
    function openComponentPropertiesDialog(component) {
        openFloatingPropertiesWindow(winMgr, component, {
            multiWindow: true,
            project,
            getComponent: (id) => currentCircuit().components.find((c) => c.id === id),
            getEvaluation: () => evaluation,
            getModels: (kind) => mergedModelsForKind(kind),
            variants: componentBrowserVariants(component.kind),
            getAdcVref: () => adapter.getAdcVref?.("auto") ?? 2.5,
            readBoardPin: (pin) => adapter.readPin(pin),
            onMutate: (needSnap, structural) => {
                if (needSnap)
                    snapshot();
                const live = findComponentFast(component.id) ?? component;
                if (structural)
                    removeInvalidWires(live);
                if (isAnalogKind(live.kind))
                    resetAnalogHistory(live);
                persistProject();
                refreshComponentsInPlace([live], structural);
            },
            onRotate: (comp, rotation) => {
                snapshot();
                const circuit = currentCircuit();
                const live = findComponentFast(comp.id) ?? comp;
                const autoDefaultWires = [];
                for (const wire of circuit.wires) {
                    if (wire.mode === "air")
                        continue;
                    if (wire.from.componentId !== live.id && wire.to.componentId !== live.id)
                        continue;
                    const fromComp = findComponentFast(wire.from.componentId);
                    const toComp = findComponentFast(wire.to.componentId);
                    if (!fromComp || !toComp)
                        continue;
                    if (checkWireIsAutoDefault(wire, fromComp, toComp)) {
                        autoDefaultWires.push(wire);
                    }
                }
                live.rotation = rotation;
                wireStructureVersion += 1;
                for (const wire of autoDefaultWires) {
                    const fromComp = findComponentFast(wire.from.componentId);
                    const toComp = findComponentFast(wire.to.componentId);
                    if (!fromComp || !toComp)
                        continue;
                    wire.bendPoints = routeWireComponentEndpoints(fromComp, wire.from.pinId, toComp, wire.to.pinId, wire.id);
                }
                persistProject();
                refreshComponentsInPlace([live], true);
            },
            onDuplicate: () => {
                selectComponent(component.id, false);
                duplicateSelection();
            },
            onDelete: () => {
                selectComponent(component.id, false);
                deleteSelection();
            },
            onOpenInstrument: (comp) => {
                openBenchInstrumentForComponent(comp);
            },
            onExpandBuiltin: (comp) => {
                snapshot();
                const circuitId = expandBuiltinComponent(project, currentCircuitId, comp.id);
                if (!circuitId)
                    return;
                persistProject();
                renderAll();
                enterCircuit(circuitId);
            },
            onEnterSubcircuit: (comp) => {
                if (comp.subcircuitId)
                    enterCircuit(comp.subcircuitId);
            },
            onToggleSwitch: (comp) => toggleSwitchComponent(comp),
        });
    }
    function normalizeMultimeterProps(comp) {
        const raw = String(comp.props.mode ?? "V");
        if (raw === "VDC") {
            comp.props.mode = "V";
            comp.props.coupling = "DC";
        }
        else if (raw === "VAC") {
            comp.props.mode = "V";
            comp.props.coupling = "AC";
        }
        else if (raw === "IDC") {
            comp.props.mode = "A";
            comp.props.coupling = "DC";
        }
        else if (raw === "IAC") {
            comp.props.mode = "A";
            comp.props.coupling = "AC";
        }
        else if (raw === "OHM") {
            comp.props.mode = "Ohm";
        }
        else if (raw === "DB") {
            comp.props.mode = "dB";
        }
    }
    function readMultimeterForPanel(comp) {
        if (comp.state.overload === true)
            return { value: null, overload: true };
        const val = Number(comp.state.displayValue ?? 0);
        if (!Number.isFinite(val))
            return { value: null, overload: true };
        const m = String(comp.props.mode ?? "V");
        if (m === "Ohm" || m === "OHM")
            return { value: val, unit: "Ω" };
        if (m === "dB" || m === "DB")
            return { value: val, unit: "dBu" };
        if (m === "A" || m === "IDC" || m === "IAC")
            return { value: val, unit: "A" };
        return { value: val, unit: "V" };
    }
    function openBenchInstrumentForComponent(component) {
        const getComponent = (id) => currentCircuit().components.find((c) => c.id === id);
        const onMutate = (needSnap, structural) => {
            if (needSnap)
                snapshot();
            const live = getComponent(component.id) ?? component;
            if (structural)
                removeInvalidWires(live);
            if (isAnalogKind(live.kind))
                resetAnalogHistory(live);
            persistProject();
            refreshComponentsInPlace([live], structural);
        };
        if (component.kind === "A_FUNCTION_GEN") {
            openFunctionGeneratorPanel(winMgr, component, {
                getComponent,
                getInstantaneousVoltage: (c) => Number(c.state.instantVoltage ?? c.state.outputVoltage ?? 0),
                getTerminalNet: (pinId) => resolveComponentPinNetLabel(getComponent(component.id) ?? component, pinId),
                onMutate,
            });
            return true;
        }
        if (component.kind === "A_MULTIMETER") {
            normalizeMultimeterProps(component);
            openMultimeterPanel(winMgr, component, {
                getComponent,
                getReading: readMultimeterForPanel,
                getTerminalNet: (pinId) => resolveComponentPinNetLabel(getComponent(component.id) ?? component, pinId),
                onMutate,
            });
            return true;
        }
        if (component.kind === "A_WATTMETER") {
            openWattmeterPanel(winMgr, component, {
                getComponent,
                getReading: (c) => ({
                    activePowerW: Number(c.state.powerW ?? c.state.activePower ?? 0),
                    powerFactor: Number(c.state.powerFactor ?? 1),
                    voltageV: Number(c.state.voltageV ?? c.state.voltage ?? 0),
                    currentA: Number(c.state.currentA ?? c.state.current ?? 0),
                }),
                getTerminalNet: (pinId) => resolveComponentPinNetLabel(getComponent(component.id) ?? component, pinId),
            });
            return true;
        }
        if (component.kind === "A_BODE_PLOTTER") {
            openBodePlotterWindow(component);
            return true;
        }
        if (component.kind === "LOGIC_ANALYZER_8CH") {
            const validTrig = ["None", "CLK", "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"];
            if (!validTrig.includes(String(component.props.triggerChannel ?? ""))) {
                component.props.triggerChannel = "None";
            }
            openLogicAnalyzerPanel(winMgr, component, {
                getComponent,
                getSamples: (c) => logicAnalyzerSamples.get(c.id) ?? [],
                clearSamples: (c) => {
                    logicAnalyzerSamples.set(c.id, []);
                },
                isRunning: () => running,
                onToggleRun: () => setRunning(!running),
                getTerminalNet: (pinId) => resolveComponentPinNetLabel(getComponent(component.id) ?? component, pinId),
                onMutate,
            });
            return true;
        }
        if (component.kind === "A_OSCILLOSCOPE_2CH") {
            openFullOscilloscopeDialog(component);
            return true;
        }
        return false;
    }
    function bridgeAcSweep(opts) {
        const res = runAcFrequencySweep(project, currentCircuitId, {
            startHz: opts.fStartHz,
            stopHz: opts.fStopHz,
            pointsPerDecade: opts.pointsPerDecade,
            bodePlotterId: opts.componentId,
        });
        return {
            points: res.points.map((pt) => ({
                freqHz: pt.frequencyHz,
                magDb: pt.magDb,
                phaseDeg: pt.phaseDeg,
                gainLinear: pt.magLinear,
            })),
            cutoff3dBHz: res.cutoff3dBHz,
            peakMagDb: res.peakMagDb ?? 0,
            error: res.ok ? undefined : (res.error ?? "Не вдалося розрахувати АЧХ"),
        };
    }
    function openBodePlotterWindow(comp) {
        if (comp) {
            if (comp.props.fStartHz === undefined && comp.props.startFreqHz !== undefined) {
                comp.props.fStartHz = comp.props.startFreqHz;
            }
            if (comp.props.fStopHz === undefined && comp.props.stopFreqHz !== undefined) {
                comp.props.fStopHz = comp.props.stopFreqHz;
            }
        }
        openBodePlotterPanel(winMgr, comp, {
            runAcSweep: (opts) => bridgeAcSweep(opts),
            getTerminalNet: comp
                ? (pinId) => resolveComponentPinNetLabel(currentCircuit().components.find((c) => c.id === comp.id) ?? comp, pinId)
                : undefined,
            onMutate: (needSnap) => {
                if (needSnap)
                    snapshot();
                if (comp) {
                    if (comp.props.fStartHz !== undefined)
                        comp.props.startFreqHz = comp.props.fStartHz;
                    if (comp.props.fStopHz !== undefined)
                        comp.props.stopFreqHz = comp.props.fStopHz;
                    persistProject();
                    refreshComponentsInPlace([comp], false);
                }
                else {
                    persistProject();
                }
            },
        });
    }
    function openDcSweepWindow() {
        openDcSweepPanel(winMgr, {
            getCircuit: () => currentCircuit(),
            runDcSweep: (spec) => {
                let res;
                if (spec.probeKind === "voltage" && spec.probeTargetId.includes(":")) {
                    const sep = spec.probeTargetId.indexOf(":");
                    const compId = spec.probeTargetId.slice(0, sep);
                    const pinId = spec.probeTargetId.slice(sep + 1);
                    res = runDcSweep(project, currentCircuitId, {
                        sourceComponentId: spec.sourceComponentId,
                        parameterKey: spec.parameterKey,
                        startValue: spec.startValue,
                        stopValue: spec.stopValue,
                        steps: spec.steps,
                        targetComponentId: compId,
                        targetMetric: "pinVoltage",
                        targetPinId: pinId,
                    });
                }
                else {
                    res = runDcSweep(project, currentCircuitId, {
                        sourceComponentId: spec.sourceComponentId,
                        parameterKey: spec.parameterKey,
                        startValue: spec.startValue,
                        stopValue: spec.stopValue,
                        steps: spec.steps,
                        targetComponentId: spec.probeTargetId,
                        targetMetric: spec.probeKind,
                    });
                }
                return {
                    points: res.points.map((pt) => ({ x: pt.x, y: pt.y })),
                    xLabel: res.xLabel,
                    xUnit: res.xUnit,
                    yLabel: res.yLabel,
                    yUnit: res.yUnit,
                    error: res.ok ? undefined : (res.error ?? "Не вдалося виконати DC Sweep"),
                };
            },
        });
    }
    function openNetlistBomWindow() {
        openNetlistBomPanel(winMgr, {
            getCircuit: () => currentCircuit(),
            getProject: () => project,
            generateNetlist: () => exportNetlistText(project, currentCircuitId),
            generateBom: () => buildBomRows(project, currentCircuitId).map((r) => ({
                designators: r.references,
                count: r.quantity,
                kind: r.kind,
                title: translateComponentTitle(r.kind, r.title),
                value: r.value || "—",
                model: r.model || "—",
            })),
        });
    }
    function endpointsMatch(wire, a, b, allowReverse) {
        const direct = sameEndpoint(wire.from, a) && sameEndpoint(wire.to, b);
        const reverse = allowReverse && sameEndpoint(wire.from, b) && sameEndpoint(wire.to, a);
        return direct || reverse;
    }
    function routedEndpointsConnected(from, to) {
        const start = `${from.componentId}:${from.pinId}`;
        const target = `${to.componentId}:${to.pinId}`;
        if (start === target)
            return true;
        const adjacency = new Map();
        const link = (a, b) => {
            const set = adjacency.get(a) ?? new Set();
            set.add(b);
            adjacency.set(a, set);
        };
        for (const wire of currentCircuit().wires) {
            if (wire.mode === "air")
                continue;
            const a = `${wire.from.componentId}:${wire.from.pinId}`;
            const b = `${wire.to.componentId}:${wire.to.pinId}`;
            link(a, b);
            link(b, a);
        }
        const queue = [start];
        const visited = new Set(queue);
        while (queue.length) {
            const current = queue.shift();
            for (const next of adjacency.get(current) ?? []) {
                if (next === target)
                    return true;
                if (visited.has(next))
                    continue;
                visited.add(next);
                queue.push(next);
            }
        }
        return false;
    }
    function isAirwireSatisfied(wire) {
        return wire.mode === "air" && routedEndpointsConnected(wire.from, wire.to);
    }
    function pruneSatisfiedAirwires() {
        currentCircuit().wires = currentCircuit().wires.filter((wire) => wire.mode !== "air" || !isAirwireSatisfied(wire));
    }
    function schematicAnsiPreviewSvg(kind, props = {}) {
        const crossAt = (x, y, r = 3.2) => `<path class="msPinCross" style="stroke:#dc2626;stroke-width:1.25;fill:none" d="M${(x - r).toFixed(1)} ${(y - r).toFixed(1)} L${(x + r).toFixed(1)} ${(y + r).toFixed(1)} M${(x - r).toFixed(1)} ${(y + r).toFixed(1)} L${(x + r).toFixed(1)} ${(y - r).toFixed(1)}"/>`;
        const specialKinds = new Set([
            "A_VOLTMETER",
            "A_AMMETER",
            "A_FREQUENCY_METER",
            "A_OSCILLOSCOPE_2CH",
            "A_MULTIMETER",
            "A_FUNCTION_GEN",
            "A_WATTMETER",
            "A_BODE_PLOTTER",
            "A_VOLTAGE_PROBE",
            "A_CURRENT_PROBE",
            "A_ADUC_ADC_IN",
        ]);
        const analog = getAnalogDefinition(kind);
        if (analog && !specialKinds.has(kind)) {
            const temp = createComponent(kind, 0, 0);
            Object.assign(temp.props, props);
            const pins = getComponentPins(temp);
            const pad = 16;
            const spec = resolveStatefulAnalogSymbol(kind, temp.props, {}, 0);
            const pathParts = [];
            for (const d of analog.paths) {
                if (spec?.skipPaths.has(d))
                    continue;
                pathParts.push(`<path d="${escapeHtml(d)}"/>`);
            }
            if (spec?.prefixPath) {
                pathParts.push(`<path d="${escapeHtml(spec.prefixPath)}"/>`);
            }
            if (spec?.bladePath) {
                pathParts.push(`<path d="${escapeHtml(spec.bladePath)}"/>`);
            }
            if (spec?.linkagePath) {
                pathParts.push(`<path d="${escapeHtml(spec.linkagePath)}" class="logicAnalogLinkage" stroke-dasharray="3 2.5"/>`);
            }
            const paths = pathParts.join("");
            const crosses = pins
                .map((pin) => {
                const pt = getPinLocalPosition(temp, pin.id);
                return crossAt(pt.x, pt.y, 3.3);
            })
                .join("");
            return `<svg viewBox="${-pad} ${-pad} ${analog.width + pad * 2} ${analog.height + pad * 2}" focusable="false" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><g>${paths}</g><g class="msPinCrossLayer">${crosses}</g></svg>`;
        }
        const baseSvg = componentPreviewSvg(kind, props);
        if (["AND", "NAND", "OR", "NOR", "XOR", "XNOR"].includes(kind)) {
            return baseSvg.replace("</svg>", `${crossAt(2, 8, 2.2)}${crossAt(2, 18, 2.2)}${crossAt(35, 13, 2.2)}</svg>`);
        }
        if (["NOT", "BUFFER", "TRISTATE"].includes(kind)) {
            return baseSvg.replace("</svg>", `${crossAt(2, 13, 2.2)}${crossAt(36, 13, 2.2)}</svg>`);
        }
        return baseSvg;
    }
    function openComponentBrowser(initialGroup) {
        closeDropdown();
        const ALL_GROUPS = "<All groups>";
        const ALL_BROWSER_GROUPS = [
            "Sources",
            "Basic",
            "Diodes",
            "Transistors",
            "Analog",
            "TTL",
            "CMOS",
            "Misc Digital",
            "Mixed",
            "Indicators",
            "Power",
            "Misc",
            "ElectroMechanical",
        ];
        let selectedGroup = initialGroup && ALL_BROWSER_GROUPS.includes(initialGroup) ? initialGroup : "Basic";
        let selectedFamily = "Усі";
        let selectedKind = null;
        let selectedEntryIndex = 0;
        let searchText = "";
        let placementProps = {};
        const browser = div("logicComponentBrowser multisimPicker");
        // Column 1: Database / Group / Family
        const filters = div("logicComponentBrowserFilters");
        const dbField = labeledSelect(tr("База даних:", "Database:"), ["Master Database", "Corporate Database", "User Database"], "Master Database", "База даних");
        const dbLabelSpan = dbField.wrap.querySelector("span");
        const syncDbOptionsText = () => {
            if (dbLabelSpan)
                dbLabelSpan.textContent = tr("База даних:", "Database:");
            const mapDbText = {
                "Master Database": ["Основна база (Master)", "Master Database"],
                "Corporate Database": ["Корпоративна база", "Corporate Database"],
                "User Database": ["Користувацька база", "User Database"],
            };
            for (const opt of Array.from(dbField.select.options)) {
                const pair = mapDbText[opt.value];
                if (pair)
                    opt.textContent = tr(pair[0], pair[1]);
            }
        };
        syncDbOptionsText();
        const groupField = labeledSelect(tr("Група:", "Group:"), [ALL_GROUPS, ...ALL_BROWSER_GROUPS], selectedGroup, "Група");
        const groupLabelSpan = groupField.wrap.querySelector("span");
        const syncGroupOptionsText = () => {
            if (groupLabelSpan)
                groupLabelSpan.textContent = tr("Група:", "Group:");
            for (const opt of Array.from(groupField.select.options)) {
                opt.textContent = opt.value === ALL_GROUPS
                    ? tr("Усі групи", "All groups")
                    : translateGroupLabel(opt.value);
            }
        };
        syncGroupOptionsText();
        const familyWrap = div("logicComponentBrowserFamilyWrap");
        const familyCaption = document.createElement("span");
        familyCaption.textContent = tr("Сімейство:", "Family:");
        const familyList = div("logicComponentBrowserFamilyList");
        familyList.setAttribute("role", "listbox");
        familyList.setAttribute("aria-label", "Сімейство");
        familyWrap.append(familyCaption, familyList);
        filters.append(dbField.wrap, groupField.wrap, familyWrap);
        // Column 2: Component input + unit tag + filter reset + scrollable component list
        const center = div("logicComponentBrowserCenter");
        const listWrap = div("logicComponentBrowserListWrap");
        const componentSearch = div("logicComponentBrowserComponentSearch");
        const componentSearchLabel = document.createElement("span");
        componentSearchLabel.textContent = tr("Компонент:", "Component:");
        const inputBar = div("msComponentInputBar");
        const searchInput = document.createElement("input");
        searchInput.type = "search";
        searchInput.setAttribute("aria-label", "Пошук");
        const defaultSearchPlaceholder = () => tr("Пошук компонента або номіналу…", "Search component or value...");
        searchInput.placeholder = defaultSearchPlaceholder();
        const unitTag = document.createElement("span");
        unitTag.className = "msComponentUnitTag";
        unitTag.textContent = "";
        const filterResetBtn = document.createElement("button");
        filterResetBtn.type = "button";
        filterResetBtn.className = "msComponentFilterBtn";
        filterResetBtn.title = tr("Скинути фільтр / пошук", "Reset filter / search");
        filterResetBtn.textContent = "⏷";
        inputBar.append(searchInput, unitTag, filterResetBtn);
        componentSearch.append(componentSearchLabel, inputBar);
        const list = div("logicComponentBrowserList");
        list.setAttribute("role", "listbox");
        listWrap.append(componentSearch, list);
        // Column 3: Symbol + Value/Variant + Component type + Tolerance + Model/ID
        const details = div("logicComponentBrowserDetails");
        const symbolCaption = div("msSymbolCaption");
        symbolCaption.textContent = tr("Умовне позначення (ДСТУ / IEEE)", "Symbol (IEEE / ANSI)");
        symbolCaption.style.flexShrink = "0";
        const preview = div("logicComponentBrowserPreview");
        preview.style.flexShrink = "0";
        const valueWrap = div("logicComponentBrowserValue hidden");
        valueWrap.style.flexShrink = "0";
        const typeFieldWrap = document.createElement("label");
        typeFieldWrap.className = "logicComponentBrowserValueField";
        typeFieldWrap.style.flexShrink = "0";
        const typeFieldCaption = document.createElement("span");
        typeFieldCaption.textContent = tr("Тип компонента:", "Component type:");
        const typeSelect = document.createElement("select");
        typeSelect.title = tr("Варіант / колір або підтип компонента", "Variant / color or component subtype");
        typeFieldWrap.append(typeFieldCaption, typeSelect);
        const tolFieldWrap = document.createElement("label");
        tolFieldWrap.className = "logicComponentBrowserValueField";
        tolFieldWrap.style.flexShrink = "0";
        const tolFieldCaption = document.createElement("span");
        tolFieldCaption.textContent = tr("Допуск (%):", "Tolerance (%):");
        const tolSelect = document.createElement("select");
        for (const tolVal of ["0", "1", "5", "10", "20"]) {
            const opt = document.createElement("option");
            opt.value = tolVal;
            opt.textContent = tolVal;
            tolSelect.appendChild(opt);
        }
        tolFieldWrap.append(tolFieldCaption, tolSelect);
        const modelBoxWrap = div("logicComponentBrowserValueField");
        modelBoxWrap.style.flex = "1 1 auto";
        modelBoxWrap.style.minHeight = "64px";
        const modelBoxCaption = document.createElement("span");
        modelBoxCaption.textContent = tr("Модель / виробник:", "Model / ID:");
        const modelListBox = div("msPickerListBox");
        modelListBox.setAttribute("role", "listbox");
        modelBoxWrap.append(modelBoxCaption, modelListBox);
        details.append(symbolCaption, preview, valueWrap, typeFieldWrap, tolFieldWrap, modelBoxWrap);
        // Non-destructive sub-dialog helper so Detail report / View model / Help keep picker open
        const showPickerOverlayInfo = (subTitle, message) => {
            dialogLayer.querySelectorAll(".msPickerSubOverlay").forEach((n) => n.remove());
            const sub = div("logicDialogCard msPickerSubOverlay");
            sub.style.position = "fixed";
            sub.style.zIndex = "40";
            sub.style.width = "min(440px, calc(100vw - 32px))";
            sub.style.maxHeight = "min(420px, calc(100dvh - 32px))";
            sub.style.left = "50%";
            sub.style.top = "50%";
            sub.style.transform = "translate(-50%, -50%)";
            const subHead = div("logicDialogHead");
            const h = document.createElement("h2");
            h.textContent = subTitle;
            const closeX = textButton("✕", "logicDialogClose");
            closeX.addEventListener("click", () => sub.remove());
            subHead.append(h, closeX);
            const subBody = div("logicDialogBody");
            const pre = document.createElement("pre");
            pre.style.margin = "0";
            pre.style.whiteSpace = "pre-wrap";
            pre.style.fontFamily = 'ui-monospace, "Cascadia Code", Consolas, monospace';
            pre.style.fontSize = "11.5px";
            pre.style.lineHeight = "1.45";
            pre.textContent = message;
            subBody.appendChild(pre);
            const subFoot = div("logicDialogFooter");
            subFoot.style.display = "flex";
            const okSub = textButton(tr("Закрити", "Close"), "logicPrimaryButton");
            okSub.addEventListener("click", () => sub.remove());
            subFoot.appendChild(okSub);
            sub.append(subHead, subBody, subFoot);
            dialogLayer.appendChild(sub);
        };
        // Column 4: Vertical Action Stack (Place, Close, Search..., Detail report, View model, Help)
        const actions = div("logicComponentBrowserActions");
        const okButton = textButton(tr("Розмістити", "Place"), "logicPrimaryButton");
        const closeBrowserButton = textButton(tr("Закрити", "Close"), "logicSecondaryButton");
        const searchButton = textButton(tr("Пошук…", "Search..."), "logicSecondaryButton");
        const detailButton = textButton(tr("Детально", "Detail report"), "logicSecondaryButton");
        const modelButton = textButton(tr("Модель", "View model"), "logicSecondaryButton");
        const helpBrowserButton = textButton(tr("Довідка", "Help"), "logicSecondaryButton msHelpBtnGap");
        okButton.addEventListener("click", () => placeSelected());
        closeBrowserButton.addEventListener("click", closeDialog);
        searchButton.addEventListener("click", () => {
            selectedGroup = ALL_GROUPS;
            groupField.select.value = ALL_GROUPS;
            selectedFamily = "Усі";
            refreshFamilies();
            renderList();
            searchInput.focus();
            searchInput.select();
        });
        detailButton.addEventListener("click", () => {
            const item = COMPONENT_LIBRARY.find((entry) => entry.kind === selectedKind);
            if (!item || !selectedKind) {
                showPickerOverlayInfo(tr("Детально", "Detail report"), tr("Спочатку виберіть компонент у списку.", "Please select a component first."));
                return;
            }
            const dispTitle = translateComponentTitle(item.kind, item.title);
            const dispDesc = translateComponentDescription(item.kind, item.description);
            const pins = getComponentPins(createComponent(selectedKind, 0, 0))
                .map((p) => `${p.id} (${p.label || p.id}, ${p.direction})`)
                .join(", ");
            const propsSummary = Object.entries(placementProps)
                .map(([k, v]) => `  ${k}: ${String(v)}`)
                .join("\n");
            showPickerOverlayInfo(`${tr("Детально", "Detail report")} — ${dispTitle}`, `${tr("Назва", "Name")}: ${dispTitle}\n${tr("Група", "Group")}: ${translateGroupLabel(groupForItem(item))} (${translateCategoryName(item.category)})\n${tr("Сімейство", "Family")}: ${translateFamilyLabel(familyForItem(item))}\n${tr("Виводи", "Pins")}: ${pins}\n${tr("Опис", "Description")}: ${dispDesc || "—"}${propsSummary ? `\n\n${tr("Параметри", "Parameters")}:\n${propsSummary}` : ""}`);
        });
        modelButton.addEventListener("click", () => {
            if (!selectedKind) {
                showPickerOverlayInfo(tr("Модель", "View model"), tr("Спочатку виберіть компонент.", "Please select a component first."));
                return;
            }
            const models = mergedModelsForKind(selectedKind);
            const activeId = String(placementProps.model ?? "");
            const activeModel = models.find((m) => m.id === activeId) ?? models[0];
            if (activeModel) {
                const paramLines = Object.entries(activeModel.parameters)
                    .map(([k, v]) => `  + ${k} = ${String(v)}`)
                    .join("\n");
                showPickerOverlayInfo(`SPICE Model — ${activeModel.id}`, `* Manufacturer: ${activeModel.manufacturer ?? "Standard"}\n* ${activeModel.description ?? ""}\n.MODEL ${activeModel.id} (\n${paramLines}\n)`);
            }
            else {
                const def = getAnalogDefinition(selectedKind);
                const defaults = def
                    ? Object.entries({ ...def.defaultParameters, ...placementProps })
                        .map(([k, v]) => `  + ${k} = ${String(v)}`)
                        .join("\n")
                    : `  TYPE = DIGITAL_${selectedKind}`;
                showPickerOverlayInfo(`Virtual Model — ${selectedKind}`, `* Database: ${dbField.select.value}\n* Model ID: STD / VIRTUAL_${String(selectedKind).replace(/^A_/, "")}\n.SUBCKT VIRTUAL_${String(selectedKind).replace(/^A_/, "")}\n${defaults}\n.ENDS`);
            }
        });
        helpBrowserButton.addEventListener("click", () => showPickerOverlayInfo(tr("Довідка — Вибір компонента", "Help — Select a Component"), tr("• База / Група / Сімейство: виберіть групу та сімейство елементів.\n• Компонент: виберіть стандартний номінал (10kΩ, 100nF, 2.0n) або реальну модель (1N4148, 2N2222A, LM358, 74HC00), або введіть запит українською чи англійською мовою.\n• Праворуч відображається умовне позначення з червоними маркерами виводів (×), поле номіналу/варіанта, тип компонента, допуск (%) і SPICE-модель.\n• Подвійний клік по рядку або кнопка «Розмістити» (Enter) переходить у режим розміщення компонента на схемі.", "• Database / Group / Family: choose a component group and family.\n• Component: select a standard value (10kΩ, 100nF, 2.0n) or real model (1N4148, 2N2222A, LM358, 74HC00), or type a search query in English or Ukrainian.\n• The right pane shows the schematic symbol with pin markers (×), value/variant editor, component type, tolerance (%), and SPICE model.\n• Double-click a row or press Place (Enter) to enter component placement mode on the sheet.")));
        actions.append(okButton, closeBrowserButton, searchButton, detailButton, modelButton, helpBrowserButton);
        center.append(filters, listWrap, details, actions);
        const browserStatus = div("logicComponentBrowserStatus");
        browser.append(center, browserStatus);
        const familyForItem = (item) => {
            if (item.kind === "LOGIC_ANALYZER_8CH" || item.category === "Лабораторні прилади" || BENCH_INSTRUMENT_KINDS.has(item.kind))
                return "LAB_INSTRUMENTS";
            if (item.category.startsWith("Цифрові:"))
                return item.category.replace("Цифрові:", "").trim().toUpperCase().replace(/\s+/g, "_");
            const kind = item.kind;
            if (kind === "A_DAC_8BIT" || kind === "A_ADC_8BIT")
                return "DATA_CONVERTERS";
            if (item.category === "ADuC841")
                return "ADuC841";
            if (item.category === "Вимірювальні прилади")
                return "INSTRUMENTS";
            if (["A_RESISTOR", "A_NTC", "A_PTC", "A_LDR", "A_VARISTOR", "A_FUSE"].includes(kind))
                return "RESISTOR";
            if (kind === "A_RESISTOR_ARRAY4")
                return "RPACK";
            if (kind === "A_POTENTIOMETER")
                return "POTENTIOMETER";
            if (kind === "A_CAPACITOR" || kind === "A_FERRITE_BEAD" || kind === "A_CRYSTAL")
                return "CAPACITOR";
            if (kind === "A_ELECTROLYTIC_CAPACITOR")
                return "CAP_ELECTROLIT";
            if (kind === "A_VARIABLE_CAPACITOR")
                return "VARIABLE_CAPACITOR";
            if (kind === "A_INDUCTOR")
                return "INDUCTOR";
            if (kind === "A_VARIABLE_INDUCTOR")
                return "VARIABLE_INDUCTOR";
            if (kind === "A_TRANSFORMER")
                return "TRANSFORMER";
            if (["A_SWITCH", "A_PUSH_BUTTON", "A_SPDT_SWITCH", "A_DPST_SWITCH", "A_DPDT_SWITCH", "A_ROTARY_SWITCH_1P4T"].includes(kind))
                return "SWITCH";
            if (["A_GND", "A_VDC", "A_VAC", "A_IDC", "A_BATTERY", "A_SOLAR_CELL", "A_PULSE_VOLTAGE_SOURCE", "A_PWM_SOURCE"].includes(kind))
                return "POWER_SOURCES";
            if (kind === "A_VCVS" || kind === "A_VCCS")
                return "CONTROLLED_SOURCES";
            if (kind === "A_INSTRUMENTATION_AMP")
                return "INST_AMP";
            if (kind === "A_SCHMITT_TRIGGER")
                return "SCHMITT_TRIGGER";
            if (kind === "A_BRIDGE_H")
                return "MOTOR";
            if (item.category === "Діоди")
                return kind === "A_LED" || kind === "A_IR_LED" || kind === "A_LASER_DIODE" ? "LED" : kind === "A_ZENER_DIODE" || kind === "A_TVS_DIODE" || kind === "A_VARACTOR" ? "ZENER" : kind === "A_BRIDGE_RECTIFIER" ? "FWB" : kind === "A_SCHOTTKY_DIODE" ? "SCHOTTKY_DIODE" : "DIODE";
            if (item.category === "Транзистори")
                return kind.includes("JFET") ? "JFET_N" : kind.includes("MOS") ? "MOS_ENH_N" : kind.includes("DARLINGTON") ? "DARLINGTON_NPN" : kind.includes("PNP") ? "BJT_PNP" : "BJT_NPN";
            if (item.category === "Силова електроніка")
                return kind === "A_SCR" ? "SCR" : kind === "A_TRIAC" ? "TRIAC" : kind === "A_DIAC" ? "DIAC" : "POWER_SEMICONDUCTOR";
            if (item.category === "Оптоелектроніка")
                return kind === "A_PHOTODIODE" ? "PHOTODIODE" : "OPTOELECTRONICS";
            if (item.category === "Аналогові")
                return kind === "A_TIMER_555" ? "TIMER" : kind === "A_ANALOG_SWITCH" ? "ANALOG_SWITCH" : kind.includes("COMPARATOR") ? "COMPARATOR" : "OPAMP";
            if (item.category === "Стабілізатори")
                return kind === "A_LM317" ? "VARIABLE_REGULATOR" : "VOLTAGE_REGULATOR";
            if (item.category === "Датчики")
                return ["A_THERMOCOUPLE"].includes(kind) ? "TEMPERATURE" : ["A_HALL_SENSOR"].includes(kind) ? "MAGNETIC" : ["A_MICROPHONE", "A_PIEZO"].includes(kind) ? "SOUND_VIBRATION" : kind === "A_PRESSURE_SENSOR" ? "PRESSURE" : kind === "A_CURRENT_SENSOR" ? "CURRENT" : "SENSORS";
            if (item.category === "Індикатори")
                return kind === "LED_BAR10" ? "LED_BAR" : kind === "RGB_LED_DIGITAL" || kind === "A_RGB_LED" ? "RGB" : kind === "A_DUAL_COLOR_LED" ? "DUAL_LED" : kind.includes("7SEG") || kind === "SEVEN_SEG" || kind === "HEX_DISPLAY" ? "SEVEN_SEGMENT" : "LED";
            if (item.category === "Електромеханіка")
                return ["A_RELAY", "A_RELAY_SPDT"].includes(kind) ? "RELAY" : kind === "A_DC_MOTOR" || kind === "A_DC_FAN" ? "MOTOR" : "LOADS";
            return item.category;
        };
        const groupForItem = (item) => {
            const kind = item.kind;
            if (["A_GND", "A_VDC", "A_VAC", "A_IDC", "A_BATTERY", "A_SOLAR_CELL", "A_PULSE_VOLTAGE_SOURCE", "A_PWM_SOURCE", "A_VCVS", "A_VCCS"].includes(kind))
                return "Sources";
            if (["A_RESISTOR", "A_POTENTIOMETER", "A_NTC", "A_PTC", "A_LDR", "A_VARISTOR", "A_FUSE", "A_RESISTOR_ARRAY4", "A_CAPACITOR", "A_ELECTROLYTIC_CAPACITOR", "A_VARIABLE_CAPACITOR", "A_INDUCTOR", "A_VARIABLE_INDUCTOR", "A_FERRITE_BEAD", "A_TRANSFORMER", "A_SWITCH", "A_PUSH_BUTTON", "A_SPDT_SWITCH", "A_DPST_SWITCH", "A_DPDT_SWITCH", "A_ROTARY_SWITCH_1P4T", "A_CRYSTAL"].includes(kind))
                return "Basic";
            if (item.category === "Діоди" || item.category === "Оптоелектроніка")
                return "Diodes";
            if (item.category === "Транзистори")
                return "Transistors";
            if (item.category === "Аналогові" || kind === "A_INSTRUMENTATION_AMP" || kind === "A_SCHMITT_TRIGGER")
                return "Analog";
            if (kind === "LOGIC_ANALYZER_8CH" || item.category === "Лабораторні прилади" || BENCH_INSTRUMENT_KINDS.has(kind))
                return "Indicators";
            if (item.category.startsWith("Цифрові:") && ["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR", "BUFFER", "TRISTATE"].includes(kind))
                return "TTL";
            if (item.category.startsWith("Цифрові:") && ["SWITCH", "BUTTON", "CLOCK", "CONST0", "CONST1", "DIP4", "DFF", "SR_LATCH", "JK_FF", "T_FF", "SHIFT_REG8", "COUNTER4", "MUX4", "DECODER2TO4", "FULL_ADDER", "COMPARATOR_4BIT", "ADDER_4BIT", "BCD_TO_7SEG"].includes(kind))
                return "Misc Digital";
            if (item.category === "ADuC841" || kind === "A_ADUC_ADC_IN" || kind === "A_DAC_8BIT" || kind === "A_ADC_8BIT")
                return "Mixed";
            if (item.category === "Індикатори" || item.category === "Вимірювальні прилади")
                return "Indicators";
            if (kind === "A_BRIDGE_H")
                return "ElectroMechanical";
            if (item.category === "Силова електроніка" || item.category === "Стабілізатори")
                return "Power";
            if (item.category === "Датчики")
                return "Misc";
            if (item.category === "Електромеханіка")
                return "ElectroMechanical";
            return "Misc";
        };
        const matchesGroup = (item, group) => {
            if (group === ALL_GROUPS)
                return true;
            if (group === "Basic" && (item.kind === "A_RELAY" || item.kind === "A_RELAY_SPDT"))
                return true;
            const itemGroup = groupForItem(item);
            if (group === "CMOS")
                return itemGroup === "TTL";
            return itemGroup === group;
        };
        const BASIC_FAMILY_ORDER = [
            "BASIC_VIRTUAL",
            "RPACK",
            "SWITCH",
            "TRANSFORMER",
            "RELAY",
            "RESISTOR",
            "CAPACITOR",
            "INDUCTOR",
            "CAP_ELECTROLIT",
            "VARIABLE_RESISTOR",
            "VARIABLE_CAPACITOR",
            "VARIABLE_INDUCTOR",
            "POTENTIOMETER",
        ];
        const PASSIVE_SERIES_BY_FAMILY = {
            INDUCTOR: {
                kind: "A_INDUCTOR",
                paramKey: "inductance",
                values: [
                    [1e-9, "1n"], [1.0e-9, "1.0n"], [1.2e-9, "1.2n"], [1.5e-9, "1.5n"], [1.8e-9, "1.8n"],
                    [2.0e-9, "2.0n"], [2.2e-9, "2.2n"], [2.7e-9, "2.7n"], [3.3e-9, "3.3n"], [4.7e-9, "4.7n"],
                    [6.8e-9, "6.8n"], [10e-9, "10n"], [22e-9, "22n"], [47e-9, "47n"], [100e-9, "100n"],
                    [220e-9, "220n"], [470e-9, "470n"], [1e-6, "1µ"], [2.2e-6, "2.2µ"], [4.7e-6, "4.7µ"],
                    [10e-6, "10µ"], [22e-6, "22µ"], [47e-6, "47µ"], [100e-6, "100µ"], [220e-6, "220µ"],
                    [470e-6, "470µ"], [1e-3, "1m"], [2.2e-3, "2.2m"], [4.7e-3, "4.7m"], [10e-3, "10m"],
                    [22e-3, "22m"], [47e-3, "47m"], [100e-3, "100m"], [220e-3, "220m"], [470e-3, "470m"], [1, "1H"],
                ],
            },
            RESISTOR: {
                kind: "A_RESISTOR",
                paramKey: "resistance",
                values: [
                    [1, "1Ω"], [2.2, "2.2Ω"], [4.7, "4.7Ω"], [10, "10Ω"], [22, "22Ω"], [33, "33Ω"],
                    [47, "47Ω"], [68, "68Ω"], [100, "100Ω"], [150, "150Ω"], [220, "220Ω"], [330, "330Ω"],
                    [470, "470Ω"], [680, "680Ω"], [1e3, "1kΩ"], [1.5e3, "1.5kΩ"], [2.2e3, "2.2kΩ"],
                    [3.3e3, "3.3kΩ"], [4.7e3, "4.7kΩ"], [6.8e3, "6.8kΩ"], [10e3, "10kΩ"], [15e3, "15kΩ"],
                    [22e3, "22kΩ"], [33e3, "33kΩ"], [47e3, "47kΩ"], [68e3, "68kΩ"], [100e3, "100kΩ"],
                    [220e3, "220kΩ"], [470e3, "470kΩ"], [1e6, "1MΩ"], [2.2e6, "2.2MΩ"], [4.7e6, "4.7MΩ"], [10e6, "10MΩ"],
                ],
            },
            CAPACITOR: {
                kind: "A_CAPACITOR",
                paramKey: "capacitance",
                values: [
                    [1e-12, "1pF"], [2.2e-12, "2.2pF"], [4.7e-12, "4.7pF"], [10e-12, "10pF"], [22e-12, "22pF"],
                    [47e-12, "47pF"], [100e-12, "100pF"], [220e-12, "220pF"], [470e-12, "470pF"],
                    [1e-9, "1nF"], [2.2e-9, "2.2nF"], [4.7e-9, "4.7nF"], [10e-9, "10nF"], [22e-9, "22nF"],
                    [47e-9, "47nF"], [100e-9, "100nF"], [220e-9, "220nF"], [470e-9, "470nF"],
                    [1e-6, "1µF"], [2.2e-6, "2.2µF"], [4.7e-6, "4.7µF"], [10e-6, "10µF"],
                ],
            },
            CAP_ELECTROLIT: {
                kind: "A_ELECTROLYTIC_CAPACITOR",
                paramKey: "capacitance",
                values: [
                    [0.47e-6, "470nF"], [1e-6, "1µF"], [2.2e-6, "2.2µF"], [4.7e-6, "4.7µF"], [10e-6, "10µF"],
                    [22e-6, "22µF"], [47e-6, "47µF"], [100e-6, "100µF"], [220e-6, "220µF"], [470e-6, "470µF"],
                    [1000e-6, "1000µF"], [2200e-6, "2200µF"], [4700e-6, "4700µF"],
                ],
            },
            POTENTIOMETER: {
                kind: "A_POTENTIOMETER",
                paramKey: "resistance",
                values: [
                    [100, "100Ω"], [220, "220Ω"], [470, "470Ω"], [1e3, "1kΩ"], [2.2e3, "2.2kΩ"],
                    [4.7e3, "4.7kΩ"], [10e3, "10kΩ"], [22e3, "22kΩ"], [47e3, "47kΩ"], [100e3, "100kΩ"],
                    [220e3, "220kΩ"], [470e3, "470kΩ"], [1e6, "1MΩ"],
                ],
            },
            VARIABLE_RESISTOR: {
                kind: "A_POTENTIOMETER",
                paramKey: "resistance",
                values: [
                    [100, "100Ω"], [470, "470Ω"], [1e3, "1kΩ"], [4.7e3, "4.7kΩ"],
                    [10e3, "10kΩ"], [47e3, "47kΩ"], [100e3, "100kΩ"], [1e6, "1MΩ"],
                ],
            },
            VARIABLE_CAPACITOR: {
                kind: "A_VARIABLE_CAPACITOR",
                paramKey: "capacitance",
                values: [
                    [10e-12, "10pF"], [22e-12, "22pF"], [47e-12, "47pF"], [100e-12, "100pF"],
                    [220e-12, "220pF"], [470e-12, "470pF"], [1e-9, "1nF"],
                ],
            },
            VARIABLE_INDUCTOR: {
                kind: "A_VARIABLE_INDUCTOR",
                paramKey: "inductance",
                values: [
                    [1e-6, "1µH"], [10e-6, "10µH"], [100e-6, "100µH"], [1e-3, "1mH"], [10e-3, "10mH"], [100e-3, "100mH"],
                ],
            },
            RPACK: {
                kind: "A_RESISTOR_ARRAY4",
                paramKey: "resistance",
                values: [
                    [100, "100Ω"], [220, "220Ω"], [330, "330Ω"], [470, "470Ω"],
                    [1e3, "1kΩ"], [2.2e3, "2.2kΩ"], [4.7e3, "4.7kΩ"], [10e3, "10kΩ"], [47e3, "47kΩ"], [100e3, "100kΩ"],
                ],
            },
        };
        const VIRTUAL_FAMILY_PARTS = {
            BASIC_VIRTUAL: [
                { kind: "A_RESISTOR", label: "RESISTOR_VIRTUAL" },
                { kind: "A_CAPACITOR", label: "CAPACITOR_VIRTUAL" },
                { kind: "A_INDUCTOR", label: "INDUCTOR_VIRTUAL" },
                { kind: "A_ELECTROLYTIC_CAPACITOR", label: "POLARIZED_CAP_VIRTUAL" },
                { kind: "A_POTENTIOMETER", label: "POTENTIOMETER_VIRTUAL" },
                { kind: "A_VARIABLE_CAPACITOR", label: "VARIABLE_CAP_VIRTUAL" },
                { kind: "A_VARIABLE_INDUCTOR", label: "VARIABLE_IND_VIRTUAL" },
                { kind: "A_SWITCH", label: "SWITCH_VIRTUAL" },
                { kind: "A_TRANSFORMER", label: "TRANSFORMER_VIRTUAL" },
            ],
            SOURCES_VIRTUAL: [
                { kind: "A_GND", label: "GROUND" },
                { kind: "A_VDC", label: "DC_POWER" },
                { kind: "A_VAC", label: "AC_VOLTAGE_SOURCE" },
                { kind: "A_IDC", label: "DC_CURRENT_SOURCE" },
                { kind: "A_BATTERY", label: "BATTERY" },
                { kind: "A_PULSE_VOLTAGE_SOURCE", label: "PULSE_VOLTAGE" },
                { kind: "A_PWM_SOURCE", label: "PWM_SOURCE" },
                { kind: "A_VCVS", label: "VOLTAGE_CONTROLLED_VOLTAGE_SOURCE" },
                { kind: "A_VCCS", label: "VOLTAGE_CONTROLLED_CURRENT_SOURCE" },
            ],
            ANALOG_VIRTUAL: [
                { kind: "A_OP_AMP", label: "OPAMP_3T_VIRTUAL" },
                { kind: "A_COMPARATOR", label: "COMPARATOR_VIRTUAL" },
                { kind: "A_INSTRUMENTATION_AMP", label: "INST_AMP_VIRTUAL" },
                { kind: "A_SCHMITT_TRIGGER", label: "SCHMITT_TRIGGER_VIRTUAL" },
                { kind: "A_TIMER_555", label: "TIMER_555_VIRTUAL" },
                { kind: "A_ANALOG_SWITCH", label: "ANALOG_SWITCH_VIRTUAL" },
            ],
        };
        const resolveUnitSymbol = (kind) => {
            if (kind === "CLOCK")
                return "Hz";
            const def = getAnalogDefinition(kind);
            if (!def?.primaryParameter)
                return "";
            const ctrl = def.controls?.find((c) => c.key === def.primaryParameter);
            return cleanEngineeringLabel(ctrl?.unit ?? "");
        };
        const refreshFamilies = () => {
            const familySet = new Set(COMPONENT_LIBRARY.filter((item) => matchesGroup(item, selectedGroup)).map(familyForItem));
            if (selectedGroup === "Basic" || selectedGroup === ALL_GROUPS) {
                familySet.add("BASIC_VIRTUAL");
                familySet.add("VARIABLE_RESISTOR");
            }
            if (selectedGroup === "Sources" || selectedGroup === ALL_GROUPS) {
                familySet.add("SOURCES_VIRTUAL");
            }
            if (selectedGroup === "Analog" || selectedGroup === ALL_GROUPS) {
                familySet.add("ANALOG_VIRTUAL");
            }
            if (selectedGroup === "TTL" || selectedGroup === ALL_GROUPS) {
                familySet.add("74HC");
                familySet.add("74LS");
            }
            if (selectedGroup === "CMOS" || selectedGroup === ALL_GROUPS) {
                familySet.add("CD4000");
                familySet.add("74HC");
            }
            const families = Array.from(familySet).sort((a, b) => {
                if (selectedGroup === "Basic") {
                    const ia = BASIC_FAMILY_ORDER.indexOf(a);
                    const ib = BASIC_FAMILY_ORDER.indexOf(b);
                    if (ia !== -1 && ib !== -1)
                        return ia - ib;
                    if (ia !== -1)
                        return -1;
                    if (ib !== -1)
                        return 1;
                }
                const aVirt = a.endsWith("_VIRTUAL") ? 0 : 1;
                const bVirt = b.endsWith("_VIRTUAL") ? 0 : 1;
                if (aVirt !== bVirt)
                    return aVirt - bVirt;
                return a.localeCompare(b);
            });
            if (!["Усі", ...families].includes(selectedFamily))
                selectedFamily = "Усі";
            familyList.innerHTML = "";
            const familyRows = ["Усі", ...families];
            for (const family of familyRows) {
                const row = document.createElement("button");
                row.type = "button";
                row.className = `logicComponentBrowserFamilyRow${family === selectedFamily ? " selected" : ""}`;
                const dispFamily = family === "Усі"
                    ? tr("Усі сімейства", "All families")
                    : translateFamilyLabel(family);
                if (family === "Усі") {
                    row.innerHTML = `<span class="logicComponentBrowserFamilyIcon badge-all">All</span><span>${escapeHtml(dispFamily)}</span>`;
                }
                else if (family.endsWith("_VIRTUAL")) {
                    row.innerHTML = `<span class="logicComponentBrowserFamilyIcon badge-virtual">V</span><span>${escapeHtml(dispFamily)}</span>`;
                }
                else {
                    const sample = family === "VARIABLE_RESISTOR"
                        ? COMPONENT_LIBRARY.find((item) => item.kind === "A_POTENTIOMETER")
                        : (COMPONENT_LIBRARY.find((item) => matchesGroup(item, selectedGroup) && familyForItem(item) === family)
                            ?? (["74HC", "74LS", "CD4000"].includes(family) ? COMPONENT_LIBRARY.find((item) => item.kind === "NAND") : undefined));
                    row.innerHTML = `<span class="logicComponentBrowserFamilyIcon">${sample ? componentPreviewSvg(sample.kind) : ""}</span><span>${escapeHtml(dispFamily)}</span>`;
                }
                row.addEventListener("click", () => {
                    selectedFamily = family;
                    refreshFamilies();
                    renderList();
                });
                familyList.appendChild(row);
            }
        };
        const allModelsOnlyKind = (k) => mergedModelsForKind(k).length > 0 && !["A_VREG_FIXED"].includes(k);
        const renderDetailsControls = (item, refreshPreview, presetProps = {}) => {
            const kind = item.kind;
            valueWrap.innerHTML = "";
            placementProps = { ...presetProps };
            // 1. Compact nominal / variant / digital input count editor (right under symbol preview)
            const variants = componentBrowserVariants(kind);
            const definition = getAnalogDefinition(kind);
            if (!definition) {
                if (["AND", "OR", "NAND", "NOR", "XOR", "XNOR"].includes(kind)) {
                    const inLabel = document.createElement("label");
                    inLabel.className = "logicComponentBrowserValueField";
                    const inCaption = document.createElement("span");
                    inCaption.textContent = tr("Кількість входів:", "Input count:");
                    const inSelect = document.createElement("select");
                    for (const cnt of [2, 3, 4, 5, 6, 7, 8]) {
                        const opt = document.createElement("option");
                        opt.value = String(cnt);
                        opt.textContent = `${cnt} ${tr(cnt <= 4 ? "входи" : "входів", "inputs")}`;
                        inSelect.appendChild(opt);
                    }
                    inSelect.value = String(presetProps.inputCount ?? 2);
                    inSelect.addEventListener("change", () => {
                        placementProps = { ...placementProps, inputCount: Number(inSelect.value) };
                        refreshPreview();
                    });
                    inLabel.append(inCaption, inSelect);
                    valueWrap.appendChild(inLabel);
                }
                else if (kind === "CLOCK") {
                    const clkLabel = document.createElement("label");
                    clkLabel.className = "logicComponentBrowserValueField";
                    const clkCaption = document.createElement("span");
                    clkCaption.textContent = tr("Частота (Гц):", "Frequency (Hz):");
                    const clkSelect = document.createElement("select");
                    for (const hz of [0.5, 1, 2, 5, 10, 20, 50, 100]) {
                        const opt = document.createElement("option");
                        opt.value = String(hz);
                        opt.textContent = `${hz} Hz`;
                        clkSelect.appendChild(opt);
                    }
                    clkSelect.value = String(presetProps.frequencyHz ?? 1);
                    clkSelect.addEventListener("change", () => {
                        placementProps = { ...placementProps, frequencyHz: Number(clkSelect.value) };
                        refreshPreview();
                    });
                    clkLabel.append(clkCaption, clkSelect);
                    valueWrap.appendChild(clkLabel);
                }
            }
            else {
                const primaryKey = definition.primaryParameter;
                const primaryControl = primaryKey
                    ? definition.controls?.find((entry) => entry.key === primaryKey) ?? definition.controls?.[0]
                    : definition.controls?.[0];
                const paramKey = primaryKey ?? primaryControl?.key;
                if (paramKey && primaryControl && !allModelsOnlyKind(kind)) {
                    const unit = primaryControl.unit ?? "";
                    const defaultNum = Number(presetProps[paramKey] ?? definition.defaultParameters[paramKey] ?? primaryControl.min);
                    const isPercentFrac = unit === "%" && primaryControl.max <= 1;
                    const nomLabel = document.createElement("label");
                    nomLabel.className = "logicComponentBrowserValueField";
                    const nomCaption = document.createElement("span");
                    const cleanUnit = cleanEngineeringLabel(unit);
                    nomCaption.textContent = tr(`Номінал (${primaryControl.label}):`, `Value${cleanUnit ? ` (${cleanUnit})` : ""}:`);
                    const nomInput = document.createElement("input");
                    nomInput.type = "text";
                    nomInput.value = cleanEngineeringLabel(formatEngineering(defaultNum, unit));
                    nomInput.addEventListener("input", () => {
                        let raw = nomInput.value.trim();
                        if (isPercentFrac && /^[+-]?\d+(?:[.,]\d+)?$/.test(raw)) {
                            const n = Number(raw.replace(",", "."));
                            if (Number.isFinite(n) && n > 1 && n <= 100)
                                raw = `${raw}%`;
                        }
                        const parsed = parseEngineeringValue(raw, {
                            min: primaryControl.min,
                            max: primaryControl.max,
                            allowZero: primaryControl.min <= 0 && primaryControl.max >= 0,
                            allowNegative: primaryControl.min < 0,
                            unit,
                        });
                        if (parsed.value !== null && !parsed.error) {
                            placementProps = { ...placementProps, [paramKey]: parsed.value };
                            nomInput.classList.remove("invalid");
                            refreshPreview();
                        }
                        else {
                            nomInput.classList.add("invalid");
                        }
                    });
                    nomLabel.append(nomCaption, nomInput);
                    valueWrap.appendChild(nomLabel);
                }
            }
            valueWrap.classList.toggle("hidden", valueWrap.childElementCount === 0);
            // 2. Component type / indicator variant selector
            typeSelect.innerHTML = "";
            if (variants.length) {
                typeFieldCaption.textContent = tr("Тип компонента (Варіант / колір):", "Component type (Variant / color):");
                for (const variant of variants) {
                    const option = document.createElement("option");
                    option.value = variant.id;
                    option.textContent = variant.title;
                    option.title = variant.description;
                    typeSelect.appendChild(option);
                }
                const wantedVar = String(presetProps.model ?? variants[0].id);
                typeSelect.value = variants.some((v) => v.id === wantedVar) ? wantedVar : variants[0].id;
                const chosenVar = variants.find((v) => v.id === typeSelect.value) ?? variants[0];
                placementProps = { ...placementProps, ...chosenVar.props };
                typeSelect.onchange = () => {
                    const v = variants.find((entry) => entry.id === typeSelect.value) ?? variants[0];
                    placementProps = { ...placementProps, ...v.props };
                    refreshPreview();
                };
            }
            else {
                typeFieldCaption.textContent = tr("Тип компонента:", "Component type:");
                const stdOpt = document.createElement("option");
                stdOpt.value = "<standard>";
                stdOpt.textContent = translateCategoryName(item.category);
                typeSelect.appendChild(stdOpt);
                typeSelect.value = "<standard>";
                typeSelect.onchange = null;
            }
            // 3. Tolerance (%)
            tolFieldCaption.textContent = tr("Допуск (%):", "Tolerance (%):");
            const initTol = String(presetProps.tolerancePercent ?? 0);
            tolSelect.value = ["0", "1", "5", "10", "20"].includes(initTol) ? initTol : "0";
            if (Number(tolSelect.value) > 0) {
                placementProps.tolerancePercent = Number(tolSelect.value);
            }
            tolSelect.onchange = () => {
                const tolNum = Number(tolSelect.value) || 0;
                if (tolNum > 0)
                    placementProps = { ...placementProps, tolerancePercent: tolNum };
                else
                    delete placementProps.tolerancePercent;
            };
            // 4. Model / manufacturer ID listbox
            modelBoxCaption.textContent = tr("Модель / виробник:", "Model / ID:");
            modelListBox.innerHTML = "";
            const allModels = mergedModelsForKind(kind);
            if (allModels.length > 0) {
                const wantedModel = String(presetProps.model ?? definition?.defaultParameters.model ?? allModels[0].id);
                let activeModelId = allModels.some((m) => m.id === wantedModel) ? wantedModel : allModels[0].id;
                const initModel = allModels.find((m) => m.id === activeModelId) ?? allModels[0];
                if (initModel) {
                    placementProps = { ...placementProps, ...initModel.parameters, model: initModel.id };
                }
                for (const model of allModels) {
                    const mfr = model.manufacturer ? model.manufacturer.split("/")[0].trim() : "STD";
                    const mRow = document.createElement("button");
                    mRow.type = "button";
                    mRow.className = `msPickerListRow${model.id === activeModelId ? " selected" : ""}`;
                    mRow.textContent = `${mfr} / ${model.id}`;
                    mRow.title = [model.manufacturer, model.description].filter(Boolean).join(" — ");
                    mRow.addEventListener("click", () => {
                        activeModelId = model.id;
                        modelListBox.querySelectorAll(".msPickerListRow.selected").forEach((n) => n.classList.remove("selected"));
                        mRow.classList.add("selected");
                        placementProps = { ...placementProps, ...model.parameters, model: model.id };
                        refreshPreview();
                    });
                    modelListBox.appendChild(mRow);
                }
            }
            else {
                const virtSuffix = kind === "A_INDUCTOR"
                    ? "INDUCTANCE"
                    : kind === "A_CAPACITOR"
                        ? "CAPACITANCE"
                        : kind === "A_RESISTOR"
                            ? "RESISTANCE"
                            : String(kind).replace(/^A_/, "");
                const virtText = presetProps.model
                    ? `TI / ${String(presetProps.model)}`
                    : tr("Віртуальна ідеальна модель", "Ideal virtual model");
                const vRow = document.createElement("button");
                vRow.type = "button";
                vRow.className = "msPickerListRow selected";
                vRow.dataset.modelId = presetProps.model ? String(presetProps.model) : `VIRTUAL_${virtSuffix}`;
                vRow.textContent = virtText;
                modelListBox.appendChild(vRow);
            }
            refreshPreview();
        };
        const selectItem = (item, row, props = {}, labelText = translateComponentTitle(item.kind, item.title)) => {
            selectedKind = item.kind;
            list.querySelectorAll(".logicComponentBrowserRow.selected").forEach((node) => node.classList.remove("selected"));
            row?.classList.add("selected");
            unitTag.textContent = resolveUnitSymbol(item.kind);
            if (!searchText.trim()) {
                searchInput.placeholder = labelText;
            }
            const refreshPreview = () => {
                preview.innerHTML = schematicAnsiPreviewSvg(item.kind, placementProps);
            };
            renderDetailsControls(item, refreshPreview, props);
        };
        const placeSelected = () => {
            if (!selectedKind) {
                flashStatus(tr("Спочатку виберіть компонент", "Please select a component first"));
                return;
            }
            pendingPlacementProps = { ...placementProps };
            setTool(selectedKind);
            closeDialog();
            const item = COMPONENT_LIBRARY.find((entry) => entry.kind === selectedKind);
            const dispName = translateComponentTitle(selectedKind, item?.title ?? selectedKind);
            flashStatus(tr(`Вибрано: ${dispName}. Клацніть на полі для розміщення.`, `Selected: ${dispName}. Click on the sheet to place.`));
        };
        let currentEntries = [];
        const renderList = () => {
            list.innerHTML = "";
            const normalized = searchText.trim().toLowerCase();
            const matchingItems = COMPONENT_LIBRARY.filter((item) => {
                if (!normalized) {
                    if (selectedFamily.endsWith("_VIRTUAL")) {
                        return (VIRTUAL_FAMILY_PARTS[selectedFamily] ?? []).some((vp) => vp.kind === item.kind);
                    }
                    if (selectedFamily === "VARIABLE_RESISTOR") {
                        return item.kind === "A_POTENTIOMETER";
                    }
                    if (!matchesGroup(item, selectedGroup))
                        return false;
                    if (selectedFamily !== "Усі" && familyForItem(item) !== selectedFamily)
                        return false;
                    return true;
                }
                const allModels = mergedModelsForKind(item.kind);
                const modelText = allModels.map((m) => `${m.id} ${m.title} ${m.manufacturer ?? ""} ${m.description ?? ""}`).join(" ");
                const titleUk = translateComponentTitle(item.kind, item.title, "uk");
                const titleEn = translateComponentTitle(item.kind, item.title, "en");
                const descUk = translateComponentDescription(item.kind, item.description, "uk");
                const descEn = translateComponentDescription(item.kind, item.description, "en");
                const famKey = familyForItem(item);
                const famUk = translateFamilyLabel(famKey, "uk");
                const famEn = translateFamilyLabel(famKey, "en");
                const virtTokens = Object.values(VIRTUAL_FAMILY_PARTS)
                    .flat()
                    .filter((vp) => vp.kind === item.kind)
                    .map((vp) => vp.label)
                    .join(" ");
                const haystack = `${titleUk} ${titleEn} ${descUk} ${descEn} ${getBilingualSearchTerms(item.kind)} ${item.title} ${item.description} ${item.kind} ${item.category} ${famKey} ${famUk} ${famEn} ${virtTokens} ${groupForItem(item)} ${modelText}`.toLowerCase();
                return haystack.includes(normalized);
            });
            const baseEntries = matchingItems.map((item) => ({
                item,
                label: translateComponentTitle(item.kind, item.title),
                description: translateComponentDescription(item.kind, item.description),
                props: {},
            }));
            const entries = [];
            if (!normalized && selectedFamily in VIRTUAL_FAMILY_PARTS) {
                for (const vp of VIRTUAL_FAMILY_PARTS[selectedFamily]) {
                    const found = baseEntries.find((b) => b.item.kind === vp.kind);
                    if (found) {
                        entries.push({
                            item: found.item,
                            label: translateComponentTitle(found.item.kind, found.item.title),
                            description: found.description,
                            props: {},
                        });
                    }
                }
            }
            else if (!normalized && selectedFamily in PASSIVE_SERIES_BY_FAMILY) {
                const series = PASSIVE_SERIES_BY_FAMILY[selectedFamily];
                const primaryItem = COMPONENT_LIBRARY.find((entry) => entry.kind === series.kind);
                if (primaryItem) {
                    const primaryDesc = translateComponentDescription(primaryItem.kind, primaryItem.description);
                    for (const [val, text] of series.values) {
                        entries.push({ item: primaryItem, label: text, description: primaryDesc, props: { [series.paramKey]: val } });
                    }
                }
                for (const base of baseEntries) {
                    if (base.item.kind !== series.kind) {
                        entries.push(base);
                    }
                }
            }
            else {
                for (const base of baseEntries) {
                    const item = base.item;
                    const allModels = mergedModelsForKind(item.kind);
                    entries.push(base);
                    if (allModels.length) {
                        for (const model of allModels) {
                            if (model.id.startsWith("GENERIC_"))
                                continue;
                            if (normalized) {
                                const mHaystack = `${model.id} ${model.title} ${model.manufacturer ?? ""} ${model.description ?? ""}`.toLowerCase();
                                const compSearchStr = `${base.label} ${item.title} ${item.kind} ${getBilingualSearchTerms(item.kind)}`.toLowerCase();
                                if (!mHaystack.includes(normalized) && !compSearchStr.includes(normalized)) {
                                    continue;
                                }
                            }
                            entries.push({
                                item,
                                label: model.title,
                                description: model.description ?? base.description,
                                props: { ...model.parameters, model: model.id },
                            });
                        }
                    }
                }
                // Also match standard passive nominal values when searching (e.g. "2.0n", "4.7k", "100nF")
                if (normalized) {
                    for (const series of Object.values(PASSIVE_SERIES_BY_FAMILY)) {
                        const pItem = COMPONENT_LIBRARY.find((entry) => entry.kind === series.kind);
                        if (!pItem)
                            continue;
                        const pTitle = translateComponentTitle(pItem.kind, pItem.title);
                        const pDesc = translateComponentDescription(pItem.kind, pItem.description);
                        for (const [val, text] of series.values) {
                            if (text.toLowerCase().includes(normalized)) {
                                entries.push({ item: pItem, label: `${pTitle} — ${text}`, description: pDesc, props: { [series.paramKey]: val } });
                            }
                        }
                    }
                }
            }
            // Surface 74HC / 74LS / CD4000 digital ICs in TTL, CMOS, family filter, and global search
            const includeDigitalCatalog = Boolean(normalized)
                || selectedGroup === ALL_GROUPS
                || selectedGroup === "TTL"
                || selectedGroup === "CMOS"
                || ["74HC", "74LS", "CD4000"].includes(selectedFamily);
            if (includeDigitalCatalog) {
                for (const ic of getDigitalIcCatalog()) {
                    const libItem = COMPONENT_LIBRARY.find((entry) => entry.kind === ic.baseKind);
                    if (!libItem)
                        continue;
                    if (normalized) {
                        const icHay = `${ic.partNumber} ${ic.title} ${ic.family} ${ic.description} ${getBilingualSearchTerms(ic.baseKind)}`.toLowerCase();
                        if (!icHay.includes(normalized))
                            continue;
                    }
                    else {
                        if (selectedGroup === "TTL" && ic.family !== "74LS" && ic.family !== "74HC")
                            continue;
                        if (selectedGroup === "CMOS" && ic.family !== "CD4000" && ic.family !== "74HC")
                            continue;
                        if (selectedGroup !== ALL_GROUPS && selectedGroup !== "TTL" && selectedGroup !== "CMOS")
                            continue;
                        if (selectedFamily !== "Усі" && selectedFamily !== ic.family)
                            continue;
                    }
                    entries.push({
                        item: libItem,
                        label: tr(`${ic.partNumber} — ${ic.description}`, ic.title),
                        description: tr(ic.description, `${ic.title} (${ic.package})`),
                        props: { ...ic.props, model: ic.partNumber },
                    });
                }
            }
            currentEntries = entries;
            selectedEntryIndex = 0;
            entries.forEach((entry, idx) => {
                const row = document.createElement("button");
                row.type = "button";
                row.className = "logicComponentBrowserRow";
                row.title = entry.description || entry.label;
                row.innerHTML = `<span><strong>${escapeHtml(entry.label)}</strong></span>`;
                row.addEventListener("click", () => {
                    selectedEntryIndex = idx;
                    selectItem(entry.item, row, entry.props, entry.label);
                });
                row.addEventListener("dblclick", () => {
                    selectedEntryIndex = idx;
                    selectItem(entry.item, row, entry.props, entry.label);
                    placeSelected();
                });
                list.appendChild(row);
            });
            if (entries.length) {
                selectItem(entries[0].item, list.firstElementChild, entries[0].props, entries[0].label);
            }
            else {
                selectedKind = null;
                unitTag.textContent = "";
                preview.innerHTML = "";
                modelListBox.innerHTML = "";
                valueWrap.innerHTML = "";
                valueWrap.classList.add("hidden");
            }
            browserStatus.innerHTML = `<span>${tr("Елементів", "Components")}: ${entries.length}</span><span>${tr("Пошук", "Searching")}: ${escapeHtml(normalized ? searchText : "—")}</span><span>${tr("Фільтр", "Filter")}: ${normalized ? tr("увімк.", "on") : tr("вимк.", "off")}</span>`;
        };
        dbField.select.addEventListener("change", () => {
            renderList();
        });
        groupField.select.addEventListener("change", () => {
            selectedGroup = groupField.select.value;
            selectedFamily = "Усі";
            refreshFamilies();
            renderList();
        });
        filterResetBtn.addEventListener("click", () => {
            searchInput.value = "";
            searchText = "";
            searchInput.placeholder = defaultSearchPlaceholder();
            selectedFamily = "Усі";
            refreshFamilies();
            renderList();
            searchInput.focus();
        });
        searchInput.addEventListener("input", () => {
            searchText = searchInput.value;
            if (!searchText.trim())
                searchInput.placeholder = defaultSearchPlaceholder();
            renderList();
        });
        searchInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                placeSelected();
            }
            else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && currentEntries.length > 0) {
                event.preventDefault();
                const delta = event.key === "ArrowDown" ? 1 : -1;
                selectedEntryIndex = clamp(selectedEntryIndex + delta, 0, currentEntries.length - 1);
                const rows = list.querySelectorAll(".logicComponentBrowserRow");
                const targetRow = rows[selectedEntryIndex];
                const entry = currentEntries[selectedEntryIndex];
                if (entry && targetRow) {
                    selectItem(entry.item, targetRow, entry.props, entry.label);
                    targetRow.scrollIntoView({ block: "nearest" });
                }
            }
        });
        const refreshBrowserLanguage = () => {
            const dlgHeading = dialogLayer.querySelector(".logicDialogHead h2");
            if (dlgHeading)
                dlgHeading.textContent = tr("Вибір компонента", "Select a Component");
            const footerPrimary = dialogLayer.querySelector(".logicDialogFooter .logicPrimaryButton");
            if (footerPrimary)
                footerPrimary.textContent = tr("Розмістити", "Place");
            syncDbOptionsText();
            syncGroupOptionsText();
            familyCaption.textContent = tr("Сімейство:", "Family:");
            componentSearchLabel.textContent = tr("Компонент:", "Component:");
            filterResetBtn.title = tr("Скинути фільтр / пошук", "Reset filter / search");
            symbolCaption.textContent = tr("Умовне позначення (ДСТУ / IEEE)", "Symbol (IEEE / ANSI)");
            typeSelect.title = tr("Варіант / колір або підтип компонента", "Variant / color or component subtype");
            okButton.textContent = tr("Розмістити", "Place");
            closeBrowserButton.textContent = tr("Закрити", "Close");
            searchButton.textContent = tr("Пошук…", "Search...");
            detailButton.textContent = tr("Детально", "Detail report");
            modelButton.textContent = tr("Модель", "View model");
            helpBrowserButton.textContent = tr("Довідка", "Help");
            if (!searchText.trim())
                searchInput.placeholder = defaultSearchPlaceholder();
            refreshFamilies();
            renderList();
        };
        refreshFamilies();
        renderList();
        showCustomDialog(tr("Вибір компонента", "Select a Component"), browser, tr("Розмістити", "Place"), placeSelected, false, true);
        activeBrowserRefreshLang = refreshBrowserLanguage;
        window.setTimeout(() => searchInput.focus(), 0);
    }
    function labeledSelect(labelText, values, selected, ariaLabel) {
        const wrap = document.createElement("label");
        wrap.className = "logicComponentBrowserField";
        const label = document.createElement("span");
        label.textContent = labelText;
        const select = document.createElement("select");
        if (ariaLabel)
            select.setAttribute("aria-label", ariaLabel);
        for (const value of values) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        }
        select.value = selected;
        wrap.append(label, select);
        return { wrap, select };
    }
    function assignUniqueReference(component) {
        const analogPrefix = analogReferencePrefix(component.kind);
        const digitalPrefixes = {
            SWITCH: "SW", BUTTON: "SW", CLOCK: "CLK", CONST0: "VSS", CONST1: "VDD", DIP4: "DIP",
            AND: "U", OR: "U", NOT: "U", NAND: "U", NOR: "U", XOR: "U", XNOR: "U", BUFFER: "U", TRISTATE: "U",
            MUX4: "U", DECODER2TO4: "U", FULL_ADDER: "U", DFF: "U", COUNTER4: "U",
            SR_LATCH: "U", JK_FF: "U", T_FF: "U", SHIFT_REG8: "U",
            COMPARATOR_4BIT: "U", ADDER_4BIT: "U", BCD_TO_7SEG: "U",
            LOGIC_ANALYZER_8CH: "XLA",
            LED: "LED", PROBE: "TP", SEVEN_SEG: "DISP", DECODED_7SEG: "DISP", HEX_DISPLAY: "DISP",
            LED_BAR10: "BAR", RGB_LED_DIGITAL: "LED",
            ADUC_OUT: "J", ADUC_IN: "J",
        };
        const prefix = analogPrefix ?? digitalPrefixes[component.kind] ?? "U";
        if (!prefix || prefix === "GND" || prefix === "VSS" || prefix === "VDD")
            return;
        const used = new Set(currentCircuit().components.map((item) => item.label.toUpperCase()));
        let index = 1;
        while (used.has(`${prefix}${index}`.toUpperCase()))
            index += 1;
        component.label = `${prefix}${index}`;
    }
    function resetAnalogHistory(component) {
        delete component.state.previousVoltage;
        delete component.state.previousCurrent;
        delete component.state.lastCurrent;
        delete component.state.brightness;
        delete component.state.level;
        delete component.state.speedRpm;
        delete component.state.torqueNm;
        delete component.state.previousForce;
        delete component.state.redBrightness;
        delete component.state.greenBrightness;
        delete component.state.blueBrightness;
        delete component.state.lastOutputCurrent;
        delete component.state.currentLimited;
        delete component.state.overloaded;
        delete component.state.overload;
        delete component.state.instantVoltage;
        delete component.state.powerW;
        delete component.state.powerFactor;
    }
    function openMenu(anchor, items) {
        dropdown.innerHTML = "";
        dropdown.classList.remove("logicComponentCategoryMenu", "logicPinContextMenu");
        for (const [rawLabel, handler] of items) {
            if (rawLabel === "---") {
                dropdown.appendChild(div("msMenuSeparator"));
                continue;
            }
            const button = document.createElement("button");
            button.type = "button";
            button.className = "msMenuRow";
            let working = rawLabel;
            let checked = false;
            if (working.startsWith("✓ ")) {
                checked = true;
                working = working.slice(2);
            }
            const parts = working.split(/\s{3,}/);
            const mainText = parts[0] ?? working;
            const shortcutText = parts.length > 1 ? parts.slice(1).join(" ") : "";
            const gutter = document.createElement("span");
            gutter.className = "msMenuCheck";
            gutter.textContent = checked ? "✓" : "";
            const labelSpan = document.createElement("span");
            labelSpan.className = "msMenuLabel";
            labelSpan.textContent = mainText;
            button.append(gutter, labelSpan);
            if (shortcutText) {
                const accel = document.createElement("span");
                accel.className = "msMenuShortcut";
                accel.textContent = shortcutText;
                button.appendChild(accel);
            }
            button.addEventListener("click", () => {
                closeDropdown();
                handler();
            });
            dropdown.appendChild(button);
        }
        dropdown.classList.remove("hidden");
        const rect = anchor.getBoundingClientRect();
        const menuW = Math.max(230, dropdown.offsetWidth || 260);
        const menuH = dropdown.offsetHeight || 220;
        const preferredLeft = rect.left + menuW > window.innerWidth - 6 ? rect.right - menuW : rect.left;
        dropdown.style.left = `${Math.max(6, Math.min(preferredLeft, window.innerWidth - menuW - 6))}px`;
        const preferredTop = rect.bottom + 2 + menuH <= window.innerHeight - 6
            ? rect.bottom + 2
            : Math.max(6, rect.top - menuH - 2);
        dropdown.style.top = `${preferredTop}px`;
    }
    function closeDropdown() {
        dropdown.classList.add("hidden");
        dropdown.classList.remove("logicComponentCategoryMenu", "logicPinContextMenu");
        moreToolsBtn.setAttribute("aria-expanded", "false");
        moreToolsBtn.classList.remove("active");
        document.querySelectorAll(".logicCategoryToolbarButton.menu-open").forEach((button) => {
            button.classList.remove("menu-open");
        });
    }
    function showInfoDialog(dialogTitle, message) {
        const content = div("logicDialogMessage");
        content.textContent = message;
        showCustomDialog(dialogTitle, content, tr("Закрити", "Close"), closeDialog, false);
    }
    function showConfirmDialog(dialogTitle, message, onConfirm) {
        const content = div("logicDialogMessage");
        content.textContent = message;
        showCustomDialog(dialogTitle, content, tr("Підтвердити", "Confirm"), onConfirm, true);
    }
    function showTableDialog(dialogTitle, headers, rows) {
        const wrap = div("logicTruthWrap");
        const table = document.createElement("table");
        table.className = "logicTruthTable";
        const thead = document.createElement("thead");
        const trh = document.createElement("tr");
        headers.forEach((header) => { const th = document.createElement("th"); th.textContent = header; trh.appendChild(th); });
        thead.appendChild(trh);
        const tbody = document.createElement("tbody");
        rows.forEach((row) => {
            const trEl = document.createElement("tr");
            row.forEach((cell) => { const td = document.createElement("td"); td.textContent = cell; trEl.appendChild(td); });
            tbody.appendChild(trEl);
        });
        table.append(thead, tbody);
        wrap.appendChild(table);
        showCustomDialog(dialogTitle, wrap, tr("Закрити", "Close"), closeDialog, false, true);
    }
    function showCustomDialog(dialogTitle, content, primaryLabel, onPrimary, showCancel = true, wide = false) {
        activeBrowserRefreshLang = null;
        dialogLayer.innerHTML = "";
        const card = div(`logicDialogCard${wide ? " wide" : ""}`);
        const head = div("logicDialogHead");
        const heading = document.createElement("h2");
        heading.textContent = dialogTitle;
        const x = textButton("✕", "logicDialogClose");
        x.addEventListener("click", closeDialog);
        head.append(heading, x);
        const body = div("logicDialogBody");
        body.appendChild(content);
        const footer = div("logicDialogFooter");
        if (showCancel) {
            const cancel = textButton(tr("Скасувати", "Cancel"), "logicSecondaryButton");
            cancel.addEventListener("click", closeDialog);
            footer.appendChild(cancel);
        }
        const primary = textButton(primaryLabel, "logicPrimaryButton");
        primary.addEventListener("click", onPrimary);
        footer.appendChild(primary);
        card.append(head, body, footer);
        dialogLayer.appendChild(card);
        if (content.classList.contains("multisimPicker") || content.classList.contains("logicScopeFullDialog")) {
            head.classList.add("logicDialogDragHandle");
            head.addEventListener("pointerdown", (event) => {
                if (event.target.closest("button"))
                    return;
                const rect = card.getBoundingClientRect();
                const offsetX = event.clientX - rect.left;
                const offsetY = event.clientY - rect.top;
                card.classList.add("logicDialogDragging");
                card.style.position = "fixed";
                card.style.left = `${rect.left}px`;
                card.style.top = `${rect.top}px`;
                const move = (moveEvent) => {
                    const maxLeft = Math.max(0, window.innerWidth - card.offsetWidth);
                    const maxTop = Math.max(0, window.innerHeight - card.offsetHeight);
                    card.style.left = `${Math.round(clamp(moveEvent.clientX - offsetX, 0, maxLeft))}px`;
                    card.style.top = `${Math.round(clamp(moveEvent.clientY - offsetY, 0, maxTop))}px`;
                };
                const end = () => {
                    card.classList.remove("logicDialogDragging");
                    window.removeEventListener("pointermove", move);
                    window.removeEventListener("pointerup", end);
                };
                window.addEventListener("pointermove", move);
                window.addEventListener("pointerup", end, { once: true });
            });
        }
        dialogLayer.classList.remove("hidden");
    }
    function closeDialog() {
        activeScopeDialog = null;
        activeBrowserRefreshLang = null;
        dialogLayer.classList.add("hidden");
        dialogLayer.innerHTML = "";
    }
    return { element: modal, open: openEditor, close: closeEditor, syncNow, destroy };
}
function themeLabel(t) {
    return formatThemeLabel(t);
}
function loadInitialTheme() {
    try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === "paper" || saved === "dark" || saved === "light")
            return saved;
        return "light";
    }
    catch {
        return "light";
    }
}
function loadInitialGridStep() {
    try {
        const raw = Number(localStorage.getItem(GRID_STEP_STORAGE_KEY));
        if (raw === 1 || raw === 5 || raw === 10 || raw === 20 || raw === 40)
            return raw;
        return 10;
    }
    catch {
        return 10;
    }
}
function symbolForKind(kind) {
    const symbols = {
        SWITCH: "SW", BUTTON: "BTN", CLOCK: "CLK", CONST0: "0", CONST1: "1", DIP4: "DIP",
        PORT_IN: "IN", PORT_OUT: "OUT", LED: "LED", PROBE: "0/1", SEVEN_SEG: "8.", HEX_DISPLAY: "0x",
        AND: "&", OR: "≥1", NOT: "1", NAND: "&○", NOR: "≥1○", XOR: "=1", XNOR: "=○",
        BUFFER: "▷", TRISTATE: "▷Z", MUX4: "MUX", DECODER2TO4: "DEC", FULL_ADDER: "Σ", DFF: "D", COUNTER4: "CTR",
        SR_LATCH: "SR", JK_FF: "JK", T_FF: "T", SHIFT_REG8: "SRG8",
        COMPARATOR_4BIT: "COMP", ADDER_4BIT: "Σ4", BCD_TO_7SEG: "BCD", LOGIC_ANALYZER_8CH: "XLA",
        ADUC_OUT: "MCU→", ADUC_IN: "→MCU", CUSTOM: "▣",
    };
    return symbols[kind] ?? getAnalogDefinition(kind)?.referencePrefix ?? kind;
}
function toolLabel(tool) {
    if (tool === "select")
        return tr("Вибір", "Select");
    if (tool === "wire")
        return tr("З’єднання", "Wire");
    const fallback = COMPONENT_LIBRARY.find((item) => item.kind === tool)?.title ?? tool;
    return translateComponentTitle(tool, fallback);
}
function isComponentTool(tool) {
    return tool !== "select" && tool !== "wire";
}
function toolbarButton(icon, label, title, compact = false, previewKind, iconOnly = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `logicToolbarButton${compact ? " compact" : ""}${iconOnly ? " iconOnly" : ""}`;
    button.title = title;
    const iconNode = document.createElement("span");
    iconNode.className = `logicToolIcon${previewKind ? " logicToolPreview" : ""}`;
    if (previewKind)
        iconNode.innerHTML = componentPreviewSvg(previewKind);
    else
        iconNode.textContent = icon;
    const labelNode = document.createElement("span");
    labelNode.className = "logicToolLabel";
    labelNode.textContent = label;
    button.append(iconNode, labelNode);
    return button;
}
function menuButton(label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "logicMenuButton";
    button.textContent = label;
    return button;
}
function textButton(label, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    return button;
}
function propertyTitle(text) {
    const node = div("logicPropertyTitle");
    node.textContent = text;
    return node;
}
function propertyReadOnly(label, value) {
    const row = div("logicPropertyRow");
    const name = document.createElement("span");
    name.textContent = label;
    const val = document.createElement("code");
    val.textContent = value;
    row.append(name, val);
    return row;
}
function propertyInput(label, value, onChange) {
    const wrap = div("logicPropertyField");
    const name = document.createElement("label");
    name.textContent = label;
    const input = document.createElement("input");
    input.value = value;
    input.addEventListener("change", () => onChange(input.value));
    wrap.append(name, input);
    return wrap;
}
function propertyColor(label, value, onChange) {
    const wrap = div("logicPropertyField logicPropertyColor");
    const name = document.createElement("label");
    name.textContent = label;
    const input = document.createElement("input");
    input.type = "color";
    input.value = normalizeWireColor(value) ?? "#1f2832";
    input.addEventListener("input", () => onChange(input.value));
    wrap.append(name, input);
    return wrap;
}
function propertyNumber(label, value, min, max, onChange, step = 1) {
    const wrap = div("logicPropertyField");
    const name = document.createElement("label");
    name.textContent = label;
    const input = document.createElement("input");
    input.type = "number";
    input.value = String(value);
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.addEventListener("change", () => onChange(clamp(Number(input.value), min, max)));
    wrap.append(name, input);
    return wrap;
}
function propertyPresetNumber(control, value, onChange) {
    const wrap = div("logicPropertyField logicPresetField");
    const name = document.createElement("label");
    name.textContent = `${control.label}${control.unit ? `, ${control.unit}` : ""}`;
    const row = div("logicPresetRow");
    const input = document.createElement("input");
    input.type = "number";
    input.value = String(value);
    input.min = String(control.min);
    input.max = String(control.max);
    input.step = String(control.step);
    input.addEventListener("change", () => onChange(clamp(Number(input.value), control.min, control.max)));
    const select = document.createElement("select");
    const custom = document.createElement("option");
    custom.value = "";
    custom.textContent = "Номінал…";
    select.appendChild(custom);
    for (const preset of control.presets ?? []) {
        const option = document.createElement("option");
        option.value = String(preset);
        option.textContent = formatEngineering(preset, control.unit ?? "");
        if (Math.abs(preset - value) <= Math.max(1e-15, Math.abs(value) * 1e-9))
            option.selected = true;
        select.appendChild(option);
    }
    select.addEventListener("change", () => {
        if (!select.value)
            return;
        const next = clamp(Number(select.value), control.min, control.max);
        input.value = String(next);
        onChange(next);
    });
    row.append(input, select);
    wrap.append(name, row);
    return wrap;
}
function propertySelect(label, value, options, onChange) {
    const wrap = div("logicPropertyField");
    const name = document.createElement("label");
    name.textContent = label;
    const select = document.createElement("select");
    options.forEach((optionValue) => {
        const option = document.createElement("option");
        option.value = optionValue;
        option.textContent = optionValue;
        option.selected = optionValue === value;
        select.appendChild(option);
    });
    select.addEventListener("change", () => onChange(select.value));
    wrap.append(name, select);
    return wrap;
}
function normalizeWireColor(value) {
    if (typeof value !== "string")
        return null;
    const trimmed = value.trim();
    return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed : null;
}
function textareaControl(label, value) {
    const wrap = div("logicPromptField");
    const name = document.createElement("label");
    name.textContent = label;
    const input = document.createElement("textarea");
    input.value = value;
    input.rows = 10;
    wrap.append(name, input);
    return { wrap, input };
}
function inputControl(label, value, type = "text") {
    const wrap = div("logicPromptField");
    const name = document.createElement("label");
    name.textContent = label;
    const input = document.createElement("input");
    input.type = type;
    input.value = value;
    wrap.append(name, input);
    return { wrap, input };
}
function div(className) {
    const node = document.createElement("div");
    node.className = className;
    return node;
}
function svgElement(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs))
        node.setAttribute(name, String(value));
    return node;
}
function orthogonalPathThrough(from, handles, to) {
    return orthogonalPathFromPoints(orthogonalRoutePoints(from, handles, to));
}
function normalizedRect(start, end) {
    return {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
    };
}
function rectanglesIntersect(left, right) {
    return left.x <= right.x + right.width && left.x + left.width >= right.x && left.y <= right.y + right.height && left.y + left.height >= right.y;
}
function componentPreviewSvg(kind, props = {}) {
    const color = normalizeIndicatorColor(props.color, "#ff3434");
    if (kind === "A_VOLTMETER" || kind === "A_AMMETER" || kind === "A_FREQUENCY_METER") {
        const label = kind === "A_VOLTMETER" ? "V" : kind === "A_AMMETER" ? "A" : "Hz";
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="4" y="5" width="34" height="24" rx="3"/><rect x="8" y="9" width="22" height="10" class="instrument-preview-screen"/><text x="19" y="17" class="instrument-preview-digits">0.00</text><text x="33" y="24" class="instrument-preview-label">${label}</text><path d="M0 17h4M38 17h4"/></svg>`;
    }
    if (kind === "A_OSCILLOSCOPE_2CH")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="3" y="4" width="36" height="26" rx="3"/><rect x="7" y="8" width="24" height="15" class="instrument-preview-screen"/><path d="M7 16c4-9 8-9 12 0s8 9 12 0" class="instrument-preview-wave"/><circle cx="34" cy="11" r="1.5"/><circle cx="34" cy="17" r="1.5"/><circle cx="34" cy="23" r="1.5"/></svg>`;
    if (kind === "A_MULTIMETER")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="4" y="4" width="34" height="26" rx="3"/><rect x="8" y="8" width="26" height="10" class="instrument-preview-screen"/><text x="21" y="16" class="instrument-preview-digits">0.00V</text><text x="21" y="26" class="instrument-preview-label">XMM</text><path d="M0 17h4M38 17h4"/></svg>`;
    if (kind === "A_FUNCTION_GEN")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="4" y="4" width="34" height="26" rx="3"/><rect x="8" y="8" width="26" height="11" class="instrument-preview-screen"/><path d="M10 14c3-5 6-5 9 0s6 5 9 0" class="instrument-preview-wave"/><text x="21" y="26" class="instrument-preview-label">XFG</text><path d="M38 12h4M38 22h4"/></svg>`;
    if (kind === "A_WATTMETER")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="4" y="4" width="34" height="26" rx="3"/><rect x="8" y="8" width="26" height="10" class="instrument-preview-screen"/><text x="21" y="16" class="instrument-preview-digits">0.0W</text><text x="21" y="26" class="instrument-preview-label">XWM</text><path d="M0 11h4M0 23h4M38 11h4M38 23h4"/></svg>`;
    if (kind === "A_BODE_PLOTTER")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="3" y="4" width="36" height="26" rx="3"/><rect x="7" y="8" width="28" height="15" class="instrument-preview-screen"/><path d="M8 12h12l13 9" class="instrument-preview-wave"/><text x="21" y="28" class="instrument-preview-label">BODE</text></svg>`;
    if (kind === "A_VOLTAGE_PROBE")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><path d="M7 29l9-9"/><rect x="13" y="5" width="25" height="15" rx="7"/><text x="25.5" y="15.5" style="font-size:8px;font-weight:800">+V</text><circle cx="7" cy="29" r="2"/></svg>`;
    if (kind === "A_CURRENT_PROBE")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><path d="M2 23h38M15 20l6 3-6 3"/><rect x="8" y="4" width="26" height="13" rx="6"/><text x="21" y="13.5" style="font-size:8px;font-weight:800">I→</text></svg>`;
    if (kind === "LOGIC_ANALYZER_8CH")
        return `<svg viewBox="0 0 42 34" focusable="false" aria-hidden="true"><rect x="4" y="3" width="34" height="28" rx="3"/><rect x="8" y="7" width="26" height="18" class="instrument-preview-screen"/><path d="M9 11h6v4h6v-4h6v4h5M9 20h4v-3h8v3h6v-3h5" class="instrument-preview-wave"/></svg>`;
    if (kind === "A_ADUC_ADC_IN")
        return `<svg viewBox="0 0 42 30" focusable="false" aria-hidden="true"><path d="M0 15h7M21 25v5"/><rect x="7" y="4" width="31" height="21" rx="3"/><text x="22.5" y="18" style="font-size:8px;font-weight:800">ADC</text></svg>`;
    const analog = getAnalogDefinition(kind);
    if (analog) {
        const previewProps = { ...analog.defaultParameters, ...(props ?? {}) };
        const spec = resolveStatefulAnalogSymbol(kind, previewProps, {}, 0);
        const pathParts = [];
        for (const d of analog.paths) {
            if (spec?.skipPaths.has(d))
                continue;
            pathParts.push(`<path d="${escapeHtml(d)}"/>`);
        }
        if (spec?.prefixPath) {
            pathParts.push(`<path d="${escapeHtml(spec.prefixPath)}"/>`);
        }
        if (spec?.bladePath) {
            pathParts.push(`<path d="${escapeHtml(spec.bladePath)}"/>`);
        }
        if (spec?.linkagePath) {
            pathParts.push(`<path d="${escapeHtml(spec.linkagePath)}" class="logicAnalogLinkage" stroke-dasharray="3 2.5"/>`);
        }
        return `<svg viewBox="0 0 ${analog.width} ${analog.height}" focusable="false" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><g>${pathParts.join("")}</g></svg>`;
    }
    const common = `viewBox="0 0 42 26" focusable="false" aria-hidden="true"`;
    const bubble = `<circle cx="36" cy="13" r="2.5"/>`;
    if (kind === "AND" || kind === "NAND") {
        return `<svg ${common}><path d="M7 4h10a9 9 0 010 18H7z"/>${kind === "NAND" ? bubble : ""}<path d="M2 8h5M2 18h5M29 13h5"/></svg>`;
    }
    if (["OR", "NOR", "XOR", "XNOR"].includes(kind)) {
        const extra = kind === "XOR" || kind === "XNOR" ? `<path d="M5 4c5 5 5 13 0 18"/>` : "";
        const invert = kind === "NOR" || kind === "XNOR" ? bubble : "";
        return `<svg ${common}><path d="M8 4c9 0 16 2 23 9-7 7-14 9-23 9 5-6 5-12 0-18z"/>${extra}${invert}<path d="M2 8h7M2 18h7M31 13h4"/></svg>`;
    }
    if (kind === "NOT" || kind === "BUFFER" || kind === "TRISTATE") {
        return `<svg ${common}><path d="M8 4l23 9L8 22z"/>${kind === "NOT" ? bubble : ""}<path d="M2 13h6M31 13h5"/></svg>`;
    }
    if (kind === "LED")
        return `<svg ${common}><circle cx="21" cy="13" r="8" style="fill:${color};stroke:#4b5560"/><path d="M2 13h11M29 13h11"/></svg>`;
    if (kind === "SEVEN_SEG" || kind === "DECODED_7SEG") {
        return `<svg ${common}><rect x="12" y="2" width="18" height="22" rx="2" style="fill:#20242a"/><text x="21" y="20" style="fill:${color};font-size:18px;filter:drop-shadow(0 0 3px ${color})">8</text></svg>`;
    }
    if (kind === "HEX_DISPLAY")
        return `<svg ${common}><rect x="10" y="2" width="22" height="22" rx="3" style="fill:#20242a"/><text x="21" y="19" style="fill:${color};font-size:15px">F</text></svg>`;
    if (kind === "LED_BAR10") {
        const bars = Array.from({ length: 10 }, (_, index) => `<rect x="${6 + index * 3.1}" y="6" width="2" height="14" style="fill:${props.model === "MULTI" ? (index < 6 ? "#32d35a" : index < 8 ? "#ffd23f" : "#ff3434") : color};stroke:none"/>`).join("");
        return `<svg ${common}><rect x="3" y="3" width="36" height="20" rx="2"/>${bars}</svg>`;
    }
    if (kind === "RGB_LED_DIGITAL")
        return `<svg ${common}><circle cx="18" cy="12" r="7" style="fill:#ff3434;stroke:none;opacity:.75"/><circle cx="24" cy="12" r="7" style="fill:#32d35a;stroke:none;opacity:.75"/><circle cx="21" cy="16" r="7" style="fill:#2f7dff;stroke:none;opacity:.75"/><circle cx="21" cy="13" r="10" style="fill:none;stroke:#4b5560"/></svg>`;
    const label = { MUX4: "MUX", DECODER2TO4: "DEC", FULL_ADDER: "Σ", DFF: "D", COUNTER4: "CTR", DIP4: "DIP" }[kind] ?? symbolForKind(kind);
    return `<svg ${common}><rect x="6" y="3" width="30" height="20" rx="2"/><text x="21" y="16.5" style="font-size:${label.length >= 4 ? 7.5 : 9.5}px;font-weight:700;text-anchor:middle">${escapeHtml(label)}</text><path d="M1 8h5M1 18h5M36 13h5"/></svg>`;
}
function compactInstrumentValue(value, unit) {
    if (!Number.isFinite(value))
        return `— ${unit}`;
    const abs = Math.abs(value);
    if (unit === "Hz")
        return formatEngineering(value, "Hz");
    if (abs >= 1000 || (abs > 0 && abs < 0.01))
        return formatEngineering(value, unit);
    return `${Number(value.toFixed(abs >= 100 ? 1 : abs >= 10 ? 2 : 3))} ${unit}`;
}
function normalizeIndicatorColor(value, fallback) {
    const color = String(value ?? fallback).trim();
    return /^(#[0-9a-f]{3,8}|rgb\([^)]{1,40}\)|[a-z]{3,20})$/i.test(color) ? color : fallback;
}
function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}
function safeFileName(value) {
    return (value || "logic-circuit").replace(/[\\/:*?"<>|]+/g, "_").trim() || "logic-circuit";
}
function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
}
