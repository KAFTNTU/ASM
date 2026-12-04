import { formatAnalogPrimaryValue, formatEngineering, getAnalogDefinition, isAnalogKind, } from "./analogCircuit.js";
import { buildBomRows, computeDcOperatingPoint } from "./circuitAnalysis.js";
import { computeWireNetIds, parseEngineeringValue } from "./circuitGeometry.js";
import { getEditorLang, tr } from "./editorI18n.js";
import { COMPONENT_LIBRARY, getComponentBounds, getComponentPins, getPinPosition, logicValueLabel, } from "./logicCircuit.js";
export const SHEET_FORMATS = {
    A4: { id: "A4", widthMm: 297, heightMm: 210, widthUnits: 1180, heightUnits: 840, cols: 6, rows: 4 },
    A3: { id: "A3", widthMm: 420, heightMm: 297, widthUnits: 1660, heightUnits: 1180, cols: 8, rows: 6 },
    A2: { id: "A2", widthMm: 594, heightMm: 420, widthUnits: 2340, heightUnits: 1660, cols: 12, rows: 8 },
    A1: { id: "A1", widthMm: 841, heightMm: 594, widthUnits: 3320, heightUnits: 2340, cols: 16, rows: 12 },
    A0: { id: "A0", widthMm: 1189, heightMm: 841, widthUnits: 4680, heightUnits: 3320, cols: 20, rows: 14 },
};
// ============================================================================
// Constants & Shared Helpers
// ============================================================================
const SVG_NS = "http://www.w3.org/2000/svg";
const SHEET_MARGIN_INSET = 22;
const TITLE_BLOCK_WIDTH = 304;
const TITLE_BLOCK_HEIGHT = 86;
const LIBRARY_BY_KIND = new Map(COMPONENT_LIBRARY.map((entry) => [
    String(entry.kind),
    { category: entry.category, title: entry.title, description: entry.description },
]));
class NetUnionFind {
    constructor() {
        this.parent = new Map();
        this.rank = new Map();
    }
    add(key) {
        if (!this.parent.has(key)) {
            this.parent.set(key, key);
            this.rank.set(key, 0);
        }
    }
    find(key) {
        const current = this.parent.get(key);
        if (current === undefined) {
            this.parent.set(key, key);
            this.rank.set(key, 0);
            return key;
        }
        if (current === key)
            return key;
        const root = this.find(current);
        this.parent.set(key, root);
        return root;
    }
    union(a, b) {
        const rootA = this.find(a);
        const rootB = this.find(b);
        if (rootA === rootB)
            return;
        const rankA = this.rank.get(rootA) ?? 0;
        const rankB = this.rank.get(rootB) ?? 0;
        if (rankA < rankB) {
            this.parent.set(rootA, rootB);
        }
        else if (rankA > rankB) {
            this.parent.set(rootB, rootA);
        }
        else {
            this.parent.set(rootB, rootA);
            this.rank.set(rootA, rankA + 1);
        }
    }
}
function makePinKey(componentId, pinId) {
    return `${componentId}:${pinId}`;
}
function splitPinKey(key) {
    const colonIdx = key.indexOf(":");
    if (colonIdx <= 0 || colonIdx >= key.length - 1)
        return null;
    return {
        componentId: key.slice(0, colonIdx),
        pinId: key.slice(colonIdx + 1),
    };
}
function naturalSort(a, b) {
    return a.localeCompare(b, "uk", { numeric: true, sensitivity: "base" });
}
function escapeXml(raw) {
    return raw
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function escapeCsvField(value) {
    const str = value === undefined || value === null ? "" : String(value);
    if (/[",\r\n;]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}
function truncateText(text, maxChars) {
    const trimmed = text.trim();
    if (trimmed.length <= maxChars)
        return trimmed;
    return `${trimmed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}
function getComponentDisplayLabel(component) {
    const trimmed = component.label?.trim();
    return trimmed || component.id;
}
function getComponentTitle(component, project) {
    const kindStr = String(component.kind);
    if (component.kind === "CUSTOM" && component.subcircuitId && project?.circuits[component.subcircuitId]) {
        const subName = project.circuits[component.subcircuitId].name;
        return tr(`Підсхема: ${subName}`, `Subcircuit: ${subName}`);
    }
    const analogDef = getAnalogDefinition(kindStr);
    if (analogDef)
        return analogDef.title;
    const libItem = LIBRARY_BY_KIND.get(kindStr);
    return libItem?.title ?? kindStr;
}
function formatComponentPrimaryDisplay(component, project) {
    const kindStr = String(component.kind);
    if (isAnalogKind(kindStr)) {
        const primary = formatAnalogPrimaryValue(component);
        if (primary)
            return primary;
        if (typeof component.props.model === "string" && component.props.model.trim()) {
            return component.props.model.trim();
        }
        return "";
    }
    if (component.kind === "CUSTOM" && component.subcircuitId) {
        return project?.circuits[component.subcircuitId]?.name ?? component.subcircuitId;
    }
    if (component.kind === "CLOCK") {
        const hz = Number(component.props.frequencyHz ?? 1);
        const unit = tr("Гц", "Hz");
        return Number.isFinite(hz) ? formatEngineering(hz, unit) : `1${unit}`;
    }
    if (component.kind === "ADUC_IN" || component.kind === "ADUC_OUT") {
        return String(component.props.pin ?? "P1.0");
    }
    if (component.kind === "AND" ||
        component.kind === "OR" ||
        component.kind === "NAND" ||
        component.kind === "NOR" ||
        component.kind === "XOR" ||
        component.kind === "XNOR") {
        const inputs = Number(component.props.inputCount ?? 2);
        const count = Number.isFinite(inputs) ? inputs : 2;
        return tr(`${count} вх.`, `${count} in`);
    }
    if (typeof component.props.model === "string" && component.props.model.trim()) {
        return component.props.model.trim();
    }
    return "";
}
function isComponentPrimaryEditable(component) {
    const kindStr = String(component.kind);
    if (isAnalogKind(kindStr)) {
        if (kindStr === "A_GND")
            return false;
        const def = getAnalogDefinition(kindStr);
        if (!def)
            return false;
        if (def.primaryParameter)
            return true;
        if (def.models && def.models.length > 0)
            return true;
        if (kindStr === "A_FUNCTION_GEN" || kindStr === "A_ADUC_ADC_IN" || kindStr === "A_MULTIMETER") {
            return true;
        }
        return false;
    }
    return (component.kind === "CLOCK" ||
        component.kind === "ADUC_IN" ||
        component.kind === "ADUC_OUT");
}
function computeComponentSpanVoltage(component, pins, evaluation) {
    const voltages = evaluation?.analogPinVoltages;
    if (!voltages || pins.length === 0)
        return undefined;
    const collected = [];
    for (const pin of pins) {
        const v = voltages.get(makePinKey(component.id, pin.id));
        if (v !== undefined && Number.isFinite(v)) {
            collected.push(v);
        }
    }
    if (collected.length === 0)
        return undefined;
    if (collected.length === 1)
        return collected[0];
    if (collected.length === 2)
        return collected[0] - collected[1];
    let minV = collected[0];
    let maxV = collected[0];
    for (const v of collected) {
        if (v < minV)
            minV = v;
        if (v > maxV)
            maxV = v;
    }
    return maxV - minV;
}
function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
        for (const [key, val] of Object.entries(attrs)) {
            el.setAttribute(key, String(val));
        }
    }
    return el;
}
// ============================================================================
// Zero-Specificity (:where) Fallback Workspace Styles
// ============================================================================
const FALLBACK_STYLE_ID = "ms-workspace-panels-base-styles";
function ensureWorkspacePanelStyles() {
    if (typeof document === "undefined" || !document.head)
        return;
    if (document.getElementById(FALLBACK_STYLE_ID))
        return;
    const styleEl = document.createElement("style");
    styleEl.id = FALLBACK_STYLE_ID;
    styleEl.textContent = `
:where(.msDesignToolbox) {
  display: flex;
  flex-direction: column;
  width: 248px;
  min-width: 248px;
  max-width: 300px;
  height: 100%;
  background: var(--ms-panel-bg, #f4f6f9);
  color: var(--ms-panel-fg, #1e293b);
  border-right: 1px solid var(--ms-panel-border, #cbd5e1);
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: 12px;
  user-select: none;
  box-sizing: border-box;
  overflow: hidden;
}
:where(.msDesignToolbox.collapsed) {
  width: 24px !important;
  min-width: 24px !important;
  max-width: 24px !important;
}
:where(.msDesignToolbox.collapsed .msToolboxExpandedWrap) {
  display: none !important;
}
:where(.msDesignToolbox:not(.collapsed) .msToolboxRail) {
  display: none !important;
}
:where(.msToolboxRail) {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 24px;
  height: 100%;
  padding: 4px 0;
  gap: 6px;
  background: var(--ms-rail-bg, #e2e8f0);
  box-sizing: border-box;
}
:where(.msToolboxRailBtn) {
  width: 20px;
  min-height: 26px;
  padding: 2px 0;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: inherit;
  font-size: 11px;
  line-height: 1.1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
:where(.msToolboxRailBtn:hover),
:where(.msToolboxRailBtn.active) {
  background: var(--ms-tab-active-bg, #ffffff);
  border-color: var(--ms-panel-border, #94a3b8);
}
:where(.msToolboxExpandedWrap) {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
}
:where(.msToolboxHeader) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px;
  background: var(--ms-header-bg, #dbe4f0);
  border-bottom: 1px solid var(--ms-panel-border, #cbd5e1);
  font-weight: 600;
  font-size: 12px;
}
:where(.msToolboxCollapseBtn) {
  width: 22px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--ms-panel-border, #94a3b8);
  border-radius: 3px;
  background: var(--ms-btn-bg, #f8fafc);
  color: inherit;
  cursor: pointer;
  font-weight: 700;
  line-height: 1;
}
:where(.msToolboxTabs) {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  background: var(--ms-tabs-bg, #e8eef5);
  border-bottom: 1px solid var(--ms-panel-border, #cbd5e1);
}
:where(.msToolboxTabBtn) {
  padding: 5px 4px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
:where(.msToolboxTabBtn.active) {
  background: var(--ms-panel-bg, #ffffff);
  border-bottom-color: #2563eb;
  color: #1d4ed8;
}
:where(.msToolboxSearchRow) {
  padding: 6px 6px 4px 6px;
  border-bottom: 1px solid var(--ms-panel-border, #e2e8f0);
}
:where(.msToolboxSearch) {
  width: 100%;
  box-sizing: border-box;
  padding: 4px 7px;
  border: 1px solid var(--ms-panel-border, #cbd5e1);
  border-radius: 3px;
  background: var(--ms-input-bg, #ffffff);
  color: inherit;
  font-size: 11.5px;
}
:where(.msToolboxBody) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px;
}
:where(.msTreeSectionTitle) {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #475569;
  margin: 8px 2px 4px 2px;
}
:where(.msTreeItem) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 3px;
  border: 1px solid transparent;
  cursor: pointer;
  margin-bottom: 2px;
}
:where(.msTreeItem:hover) {
  background: rgba(37, 99, 235, 0.08);
}
:where(.msTreeItem.active) {
  background: rgba(37, 99, 235, 0.14);
  border-color: rgba(37, 99, 235, 0.4);
  font-weight: 600;
}
:where(.msLayerRow) {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 4px;
  font-size: 11.5px;
  cursor: pointer;
}
:where(.msLivePill) {
  font-family: Consolas, "JetBrains Mono", monospace;
  font-size: 10.5px;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(15, 23, 42, 0.07);
  white-space: nowrap;
}
:where(.msStatsCard) {
  margin-top: 8px;
  padding: 6px;
  border: 1px solid var(--ms-panel-border, #cbd5e1);
  border-radius: 4px;
  background: var(--ms-card-bg, #ffffff);
}
:where(.msSpreadsheetDock) {
  display: flex;
  flex-direction: column;
  width: 100%;
  background: var(--ms-panel-bg, #f8fafc);
  color: var(--ms-panel-fg, #1e293b);
  border-top: 1px solid var(--ms-panel-border, #94a3b8);
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: 12px;
  box-sizing: border-box;
}
:where(.msSpreadsheetDock.collapsed) {
  display: none !important;
  height: 0 !important;
  min-height: 0 !important;
  border: 0 !important;
  overflow: hidden !important;
}
:where(.msSpreadsheetDock.collapsed .msSpreadsheetBody),
:where(.msSpreadsheetDock.collapsed .msSpreadsheetSplitter) {
  display: none !important;
}
:where(.msSpreadsheetSplitter) {
  height: 3px;
  cursor: ns-resize;
  background: var(--le-border-subtle, #cbd5e1);
}
:where(.msSpreadsheetHeader) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 3px 8px;
  background: var(--ms-header-bg, #dbe4f0);
  border-bottom: 1px solid var(--ms-panel-border, #cbd5e1);
  flex-wrap: wrap;
}
:where(.msSpreadsheetLeftGroup),
:where(.msSpreadsheetRightGroup),
:where(.msSpreadsheetTabs) {
  display: flex;
  align-items: center;
  gap: 4px;
}
:where(.msSpreadsheetTitle) {
  font-weight: 700;
  font-size: 11.5px;
  margin-right: 4px;
}
:where(.msSpreadsheetTabBtn),
:where(.msSpreadsheetBtn),
:where(.msSpreadsheetToggleBtn) {
  padding: 3px 8px;
  border: 1px solid var(--ms-panel-border, #94a3b8);
  border-radius: 3px;
  background: var(--ms-btn-bg, #ffffff);
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
:where(.msSpreadsheetTabBtn.active) {
  background: #1e3a5f;
  color: #ffffff;
  border-color: #1e3a5f;
}
:where(.msSpreadsheetBody) {
  height: 104px;
  overflow: auto;
  background: var(--ms-table-bg, #ffffff);
}
:where(.msDenseTable) {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
}
:where(.msDenseTable th) {
  position: sticky;
  top: 0;
  z-index: 1;
  text-align: left;
  padding: 4px 7px;
  background: var(--ms-th-bg, #e2e8f0);
  border-bottom: 1px solid var(--ms-panel-border, #cbd5e1);
  border-right: 1px solid var(--ms-panel-border, #cbd5e1);
  font-weight: 700;
  white-space: nowrap;
}
:where(.msDenseTable td) {
  padding: 3px 7px;
  border-bottom: 1px solid var(--ms-row-border, #e2e8f0);
  border-right: 1px solid var(--ms-row-border, #f1f5f9);
  vertical-align: middle;
  white-space: nowrap;
}
:where(.msDenseTable tr:hover td) {
  background: rgba(37, 99, 235, 0.06);
}
:where(.msDenseTable tr.highlighted td) {
  background: rgba(234, 179, 8, 0.16);
}
:where(.msCellInput) {
  width: 100%;
  min-width: 64px;
  box-sizing: border-box;
  padding: 2px 5px;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  font-size: 11.5px;
}
:where(.msCellInput:hover) {
  border-color: #cbd5e1;
  background: rgba(255, 255, 255, 0.8);
}
:where(.msCellInput:focus) {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
}
:where(.msCellInput.msCellInvalid) {
  border-color: #dc2626 !important;
  background: #fef2f2 !important;
}
`;
    document.head.insertBefore(styleEl, document.head.firstChild);
}
// ============================================================================
// 1. Electrical Rules Check (runElectricalRulesCheck)
// ============================================================================
export function runElectricalRulesCheck(project, circuitId, evaluation) {
    const issues = [];
    const circuit = project?.circuits?.[circuitId];
    if (!circuit) {
        return [
            {
                severity: "error",
                code: "ERC-01",
                message: tr(`Схему з ідентифікатором «${circuitId}» не знайдено у проєкті.`, `Circuit with ID "${circuitId}" was not found in the project.`),
            },
        ];
    }
    const componentById = new Map();
    const pinsByCompId = new Map();
    const wireCountByCompId = new Map();
    const connectedPinKeys = new Set();
    for (const comp of circuit.components) {
        componentById.set(comp.id, comp);
        pinsByCompId.set(comp.id, getComponentPins(comp, project));
        wireCountByCompId.set(comp.id, 0);
    }
    const uf = new NetUnionFind();
    const groundComponents = circuit.components.filter((comp) => comp.kind === "A_GND");
    const hasNonGroundAnalog = circuit.components.some((comp) => isAnalogKind(String(comp.kind)) && comp.kind !== "A_GND");
    let firstGroundPinKey = null;
    for (const gndComp of groundComponents) {
        const gndPins = pinsByCompId.get(gndComp.id) ?? [];
        for (const pin of gndPins) {
            const gk = makePinKey(gndComp.id, pin.id);
            uf.add(gk);
            if (firstGroundPinKey === null) {
                firstGroundPinKey = gk;
            }
            else {
                uf.union(firstGroundPinKey, gk);
            }
        }
    }
    const firstPinByNetName = new Map();
    for (const wire of circuit.wires) {
        const fromKey = makePinKey(wire.from.componentId, wire.from.pinId);
        const toKey = makePinKey(wire.to.componentId, wire.to.pinId);
        connectedPinKeys.add(fromKey);
        connectedPinKeys.add(toKey);
        wireCountByCompId.set(wire.from.componentId, (wireCountByCompId.get(wire.from.componentId) ?? 0) + 1);
        if (wire.to.componentId !== wire.from.componentId) {
            wireCountByCompId.set(wire.to.componentId, (wireCountByCompId.get(wire.to.componentId) ?? 0) + 1);
        }
        uf.union(fromKey, toKey);
        const customNet = wire.netName?.trim();
        if (customNet) {
            const existingAnchor = firstPinByNetName.get(customNet);
            if (existingAnchor) {
                uf.union(existingAnchor, fromKey);
            }
            else {
                firstPinByNetName.set(customNet, fromKey);
            }
            if ((customNet.toUpperCase() === "GND" || customNet === "0") && firstGroundPinKey) {
                uf.union(firstGroundPinKey, fromKey);
            }
        }
    }
    // ERC-01: Missing A_GND when analog components exist (or all A_GND symbols are unwired)
    if (hasNonGroundAnalog) {
        if (groundComponents.length === 0) {
            issues.push({
                severity: "error",
                code: "ERC-01",
                message: tr("Відсутній опорний вузол землі (A_GND): додайте елемент «Земля (GND)» для аналогового моделювання.", "Missing reference ground node (A_GND): place a Ground (GND) symbol for analog simulation."),
            });
        }
        else {
            const anyWiredGround = groundComponents.some((gnd) => (wireCountByCompId.get(gnd.id) ?? 0) > 0);
            if (!anyWiredGround && circuit.wires.length > 0) {
                const gndLabel = getComponentDisplayLabel(groundComponents[0]);
                issues.push({
                    severity: "error",
                    code: "ERC-01",
                    componentId: groundComponents[0].id,
                    message: tr(`Елемент землі «${gndLabel}» не приєднаний до жодного аналогового вузла.`, `Ground symbol "${gndLabel}" is not connected to any analog node.`),
                });
            }
        }
    }
    // ERC-02: Unconnected digital input pins & ERC-03: Completely unconnected components
    for (const comp of circuit.components) {
        const compLabel = getComponentDisplayLabel(comp);
        const compTitle = getComponentTitle(comp, project);
        const attachedWires = wireCountByCompId.get(comp.id) ?? 0;
        if (attachedWires === 0) {
            issues.push({
                severity: "warning",
                code: "ERC-03",
                componentId: comp.id,
                message: tr(`Елемент «${compLabel}» (${compTitle}) не має жодного приєднаного провідника.`, `Component "${compLabel}" (${compTitle}) has no connected wires.`),
            });
        }
        const pins = pinsByCompId.get(comp.id) ?? [];
        for (const pin of pins) {
            const isDigitalDomain = pin.domain === undefined || pin.domain === "digital";
            if (pin.direction === "input" && isDigitalDomain) {
                const pk = makePinKey(comp.id, pin.id);
                if (!connectedPinKeys.has(pk)) {
                    const pinLabel = pin.label?.trim() || pin.id;
                    issues.push({
                        severity: "warning",
                        code: "ERC-02",
                        componentId: comp.id,
                        pinId: pin.id,
                        message: tr(`Непідключений цифровий вхід: елемент «${compLabel}», вивід «${pinLabel}».`, `Unconnected digital input: component "${compLabel}", pin "${pinLabel}".`),
                    });
                }
            }
        }
    }
    // ERC-04: Multiple digital outputs shorted together on the same net / evaluation conflicts
    const outputsByNetRoot = new Map();
    for (const pk of connectedPinKeys) {
        const parsed = splitPinKey(pk);
        if (!parsed)
            continue;
        const comp = componentById.get(parsed.componentId);
        if (!comp)
            continue;
        const pin = (pinsByCompId.get(comp.id) ?? []).find((item) => item.id === parsed.pinId);
        if (!pin)
            continue;
        const isDigitalOut = pin.direction === "output" && (pin.domain === undefined || pin.domain === "digital");
        if (!isDigitalOut)
            continue;
        const root = uf.find(pk);
        let list = outputsByNetRoot.get(root);
        if (!list) {
            list = [];
            outputsByNetRoot.set(root, list);
        }
        list.push({ component: comp, pin, pinKey: pk });
    }
    const reportedConflictRoots = new Set();
    for (const [root, drivers] of outputsByNetRoot.entries()) {
        const pushPullDrivers = drivers.filter((d) => d.component.kind !== "TRISTATE");
        if (pushPullDrivers.length >= 2) {
            reportedConflictRoots.add(root);
            const driverNames = pushPullDrivers
                .map((d) => `${getComponentDisplayLabel(d.component)}.${d.pin.label || d.pin.id}`)
                .join(", ");
            const primary = pushPullDrivers[0];
            issues.push({
                severity: "error",
                code: "ERC-04",
                componentId: primary.component.id,
                pinId: primary.pin.id,
                message: tr(`Коротке замикання цифрових виходів в одному вузлі: ${driverNames}.`, `Shorted digital outputs on the same net: ${driverNames}.`),
            });
        }
    }
    if (evaluation?.conflicts && evaluation.conflicts.size > 0) {
        for (const conflictKey of evaluation.conflicts) {
            const root = connectedPinKeys.has(conflictKey) ? uf.find(conflictKey) : conflictKey;
            if (reportedConflictRoots.has(root))
                continue;
            reportedConflictRoots.add(root);
            const parsed = splitPinKey(conflictKey);
            const comp = parsed ? componentById.get(parsed.componentId) : undefined;
            const pin = comp && parsed
                ? (pinsByCompId.get(comp.id) ?? []).find((item) => item.id === parsed.pinId)
                : undefined;
            const targetDesc = comp
                ? tr(`елемент «${getComponentDisplayLabel(comp)}»${pin ? `, вивід «${pin.label || pin.id}»` : ""}`, `component "${getComponentDisplayLabel(comp)}"${pin ? `, pin "${pin.label || pin.id}"` : ""}`)
                : tr(`вузол «${conflictKey}»`, `net "${conflictKey}"`);
            issues.push({
                severity: "error",
                code: "ERC-04",
                componentId: comp?.id,
                pinId: pin?.id,
                message: tr(`Конфлікт логічних рівнів (0 та 1 одночасно): ${targetDesc}.`, `Logic level contention (0 and 1 driven simultaneously): ${targetDesc}.`),
            });
        }
    }
    // ERC-05: Analog errors & non-convergence
    const findMentionedComponentId = (msg) => {
        for (const comp of circuit.components) {
            const lbl = comp.label?.trim();
            if (lbl && lbl.length >= 2 && msg.includes(lbl)) {
                return comp.id;
            }
        }
        return undefined;
    };
    if (evaluation?.analogErrors && evaluation.analogErrors.length > 0) {
        for (const errText of evaluation.analogErrors) {
            if (!errText)
                continue;
            issues.push({
                severity: "error",
                code: "ERC-05",
                componentId: findMentionedComponentId(errText),
                message: errText,
            });
        }
    }
    else if (evaluation?.analogConverged === false) {
        issues.push({
            severity: "error",
            code: "ERC-05",
            message: tr("Аналоговий розрахунок не досяг збіжності робочої точки (DC/Transient).", "Analog solver did not converge on an operating point (DC/Transient)."),
        });
    }
    // ERC-06: Evaluation warnings (analog + digital warnings)
    if (evaluation?.warnings && evaluation.warnings.length > 0) {
        for (const warnText of evaluation.warnings) {
            if (!warnText)
                continue;
            issues.push({
                severity: "warning",
                code: "ERC-06",
                componentId: findMentionedComponentId(warnText),
                message: warnText,
            });
        }
    }
    // ERC-07: Duplicate component reference designators
    const byNormalizedRef = new Map();
    for (const comp of circuit.components) {
        const rawRef = comp.label?.trim();
        if (!rawRef)
            continue;
        if (comp.kind === "A_GND" && rawRef.toUpperCase() === "GND")
            continue;
        if ((comp.kind === "PORT_IN" || comp.kind === "PORT_OUT") &&
            (rawRef.toUpperCase() === "IN" || rawRef.toUpperCase() === "OUT")) {
            continue;
        }
        const key = rawRef.toUpperCase();
        let group = byNormalizedRef.get(key);
        if (!group) {
            group = [];
            byNormalizedRef.set(key, group);
        }
        group.push(comp);
    }
    for (const group of byNormalizedRef.values()) {
        if (group.length > 1) {
            const designator = group[0].label.trim();
            const duplicateComp = group[1];
            issues.push({
                severity: "warning",
                code: "ERC-07",
                componentId: duplicateComp.id,
                message: tr(`Дублювання позиційного позначення «${designator}» (${group.length} елементи на одному аркуші).`, `Duplicate reference designator "${designator}" (${group.length} parts on the same sheet).`),
            });
        }
    }
    if (issues.length === 0) {
        issues.push({
            severity: "info",
            code: "ERC-00",
            message: tr("Перевірку ERC пройдено успішно: порушень не виявлено", "ERC check passed: no violations found"),
        });
    }
    return issues;
}
// ============================================================================
// 2. Net Summary Extractor (extractCircuitNets)
// ============================================================================
export function extractCircuitNets(project, circuitId, evaluation) {
    const circuit = project?.circuits?.[circuitId];
    if (!circuit)
        return [];
    const componentById = new Map();
    const pinsByCompId = new Map();
    for (const comp of circuit.components) {
        componentById.set(comp.id, comp);
        pinsByCompId.set(comp.id, getComponentPins(comp, project));
    }
    // Touch geometry wire-net helper for deterministic net baseline ordering
    const baselineWireNets = computeWireNetIds(circuit);
    const uf = new NetUnionFind();
    const allNetPinKeys = new Set();
    const groundPinKeys = [];
    for (const comp of circuit.components) {
        if (comp.kind !== "A_GND")
            continue;
        const pins = pinsByCompId.get(comp.id) ?? [];
        for (const pin of pins) {
            const gk = makePinKey(comp.id, pin.id);
            groundPinKeys.push(gk);
            uf.add(gk);
            allNetPinKeys.add(gk);
        }
    }
    for (let i = 1; i < groundPinKeys.length; i += 1) {
        uf.union(groundPinKeys[0], groundPinKeys[i]);
    }
    const firstKeyByCustomName = new Map();
    for (const wire of circuit.wires) {
        const fromKey = makePinKey(wire.from.componentId, wire.from.pinId);
        const toKey = makePinKey(wire.to.componentId, wire.to.pinId);
        allNetPinKeys.add(fromKey);
        allNetPinKeys.add(toKey);
        uf.union(fromKey, toKey);
        const trimmedName = wire.netName?.trim();
        if (trimmedName) {
            const prevAnchor = firstKeyByCustomName.get(trimmedName);
            if (prevAnchor) {
                uf.union(prevAnchor, fromKey);
            }
            else {
                firstKeyByCustomName.set(trimmedName, fromKey);
            }
            if ((trimmedName === "0" || trimmedName.toUpperCase() === "GND") &&
                groundPinKeys.length > 0) {
                uf.union(groundPinKeys[0], fromKey);
            }
        }
    }
    if (allNetPinKeys.size === 0)
        return [];
    const groundRoot = groundPinKeys.length > 0 ? uf.find(groundPinKeys[0]) : null;
    const buckets = new Map();
    const ensureBucket = (root) => {
        let bucket = buckets.get(root);
        if (!bucket) {
            bucket = {
                root,
                pinKeys: new Set(),
                wireIds: [],
                customNames: [],
                firstBaselineOrder: Number.MAX_SAFE_INTEGER,
            };
            buckets.set(root, bucket);
        }
        return bucket;
    };
    for (const pk of allNetPinKeys) {
        const root = uf.find(pk);
        ensureBucket(root).pinKeys.add(pk);
    }
    circuit.wires.forEach((wire, index) => {
        const fromKey = makePinKey(wire.from.componentId, wire.from.pinId);
        const root = uf.find(fromKey);
        const bucket = ensureBucket(root);
        bucket.wireIds.push(wire.id);
        if (index < bucket.firstBaselineOrder) {
            bucket.firstBaselineOrder = index;
        }
        const baseNet = baselineWireNets.get(wire.id);
        if (baseNet && bucket.firstBaselineOrder === Number.MAX_SAFE_INTEGER) {
            bucket.firstBaselineOrder = index;
        }
        const trimmedName = wire.netName?.trim();
        if (trimmedName && !bucket.customNames.includes(trimmedName)) {
            bucket.customNames.push(trimmedName);
        }
    });
    const sortedBuckets = [...buckets.values()].sort((a, b) => {
        const aIsGnd = (groundRoot !== null && a.root === groundRoot) ||
            a.customNames.some((n) => n === "0" || n.toUpperCase() === "GND");
        const bIsGnd = (groundRoot !== null && b.root === groundRoot) ||
            b.customNames.some((n) => n === "0" || n.toUpperCase() === "GND");
        if (aIsGnd !== bIsGnd)
            return aIsGnd ? -1 : 1;
        if (a.firstBaselineOrder !== b.firstBaselineOrder) {
            return a.firstBaselineOrder - b.firstBaselineOrder;
        }
        const firstA = [...a.pinKeys].sort(naturalSort)[0] ?? "";
        const firstB = [...b.pinKeys].sort(naturalSort)[0] ?? "";
        return naturalSort(firstA, firstB);
    });
    const summaries = [];
    let autoNetCounter = 1;
    for (const bucket of sortedBuckets) {
        const pinKeys = [...bucket.pinKeys].sort(naturalSort);
        const customName = bucket.customNames[0];
        const isGround = (groundRoot !== null && bucket.root === groundRoot) ||
            (customName !== undefined &&
                (customName === "0" || customName.toUpperCase() === "GND"));
        let netId;
        let displayName;
        if (isGround) {
            netId = "0";
            displayName = customName && customName !== "0" && customName.toUpperCase() !== "GND"
                ? `${customName} (GND)`
                : "GND";
        }
        else if (customName) {
            netId = customName;
            displayName = customName;
        }
        else {
            const generated = `N${String(autoNetCounter).padStart(3, "0")}`;
            autoNetCounter += 1;
            netId = generated;
            displayName = generated;
        }
        let hasAnalog = isGround;
        let hasDigital = false;
        for (const pk of pinKeys) {
            const parsed = splitPinKey(pk);
            if (!parsed)
                continue;
            const comp = componentById.get(parsed.componentId);
            if (!comp)
                continue;
            const pin = (pinsByCompId.get(comp.id) ?? []).find((item) => item.id === parsed.pinId);
            if (isAnalogKind(String(comp.kind)) || pin?.domain === "analog" || pin?.domain === "power") {
                hasAnalog = true;
            }
            else {
                hasDigital = true;
            }
        }
        const domain = hasAnalog && hasDigital ? "mixed" : hasAnalog ? "analog" : "digital";
        let voltage = isGround ? 0 : undefined;
        if (!isGround && evaluation?.analogPinVoltages) {
            for (const pk of pinKeys) {
                const v = evaluation.analogPinVoltages.get(pk);
                if (v !== undefined && Number.isFinite(v)) {
                    voltage = v;
                    break;
                }
            }
        }
        let logicValue;
        if (evaluation?.pinValues && (domain === "digital" || domain === "mixed")) {
            let resolvedLogic;
            let hasConflict = false;
            for (const pk of pinKeys) {
                if (evaluation.conflicts?.has(pk)) {
                    hasConflict = true;
                }
                const lv = evaluation.pinValues.get(pk);
                if (lv !== undefined) {
                    if (resolvedLogic === undefined || resolvedLogic === "Z") {
                        resolvedLogic = lv;
                    }
                    else if ((lv === 0 || lv === 1) && resolvedLogic === "X") {
                        resolvedLogic = lv;
                    }
                }
            }
            if (hasConflict) {
                logicValue = "X";
            }
            else if (resolvedLogic !== undefined) {
                logicValue = logicValueLabel(resolvedLogic);
            }
        }
        summaries.push({
            netId,
            displayName,
            customName,
            isGround,
            domain,
            voltage,
            logicValue,
            pinKeys,
            wireIds: bucket.wireIds,
        });
    }
    return summaries;
}
// ============================================================================
// 3. ISO 216 Coordinate Sheet Frame (A4–A0) & Title Block SVG
// ============================================================================
const SHEET_ZONE_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export function renderMultisimSheetFrameSvg(options) {
    const formatId = options.sheetFormat && SHEET_FORMATS[options.sheetFormat] ? options.sheetFormat : "A3";
    const spec = SHEET_FORMATS[formatId];
    const lang = options.lang ?? getEditorLang();
    const x0 = 0;
    const y0 = 0;
    const width = spec.widthUnits;
    const height = spec.heightUnits;
    const innerX = x0 + SHEET_MARGIN_INSET;
    const innerY = y0 + SHEET_MARGIN_INSET;
    const innerW = width - SHEET_MARGIN_INSET * 2;
    const innerH = height - SHEET_MARGIN_INSET * 2;
    const rootGroup = createSvgEl("g", {
        class: "msSheetFrameLayer",
        "data-sheet-format": spec.id,
        "data-sheet-x": x0,
        "data-sheet-y": y0,
        "data-sheet-width": width,
        "data-sheet-height": height,
    });
    const borderGroup = createSvgEl("g", {
        class: "msSheetBorderGroup",
        "pointer-events": "none",
    });
    // Margin collar path (even-odd ring so inner drawing canvas remains 100% transparent over grid)
    const collarPath = [
        `M ${x0} ${y0} H ${x0 + width} V ${y0 + height} H ${x0} Z`,
        `M ${innerX} ${innerY} V ${innerY + innerH} H ${innerX + innerW} V ${innerY} Z`,
    ].join(" ");
    borderGroup.appendChild(createSvgEl("path", {
        d: collarPath,
        "fill-rule": "evenodd",
        fill: "rgba(30, 58, 95, 0.045)",
    }));
    // Outer sheet frame
    borderGroup.appendChild(createSvgEl("rect", {
        x: x0,
        y: y0,
        width,
        height,
        fill: "none",
        stroke: "#475569",
        "stroke-width": 1.6,
    }));
    // Inner drawing margin (22px inset)
    borderGroup.appendChild(createSvgEl("rect", {
        x: innerX,
        y: innerY,
        width: innerW,
        height: innerH,
        fill: "none",
        stroke: "#475569",
        "stroke-width": 1.1,
    }));
    // Center registration marks at top, bottom, left, right midpoints
    const midX = x0 + width / 2;
    const midY = y0 + height / 2;
    const centerMarks = [
        { x1: midX, y1: y0 + 3, x2: midX, y2: innerY + 5 },
        { x1: midX, y1: y0 + height - 3, x2: midX, y2: innerY + innerH - 5 },
        { x1: x0 + 3, y1: midY, x2: innerX + 5, y2: midY },
        { x1: x0 + width - 3, y1: midY, x2: innerX + innerW - 5, y2: midY },
    ];
    for (const mark of centerMarks) {
        borderGroup.appendChild(createSvgEl("line", {
            x1: mark.x1,
            y1: mark.y1,
            x2: mark.x2,
            y2: mark.y2,
            stroke: "#334155",
            "stroke-width": 1.3,
        }));
    }
    // Horizontal zone columns 1..spec.cols along top & bottom margins
    const colCount = spec.cols;
    const colSpan = innerW / colCount;
    for (let c = 0; c < colCount; c += 1) {
        const colStart = innerX + c * colSpan;
        const colCenter = colStart + colSpan / 2;
        if (c > 0) {
            borderGroup.appendChild(createSvgEl("line", {
                x1: colStart,
                y1: y0,
                x2: colStart,
                y2: innerY,
                stroke: "#64748b",
                "stroke-width": 0.85,
            }));
            borderGroup.appendChild(createSvgEl("line", {
                x1: colStart,
                y1: innerY + innerH,
                x2: colStart,
                y2: y0 + height,
                stroke: "#64748b",
                "stroke-width": 0.85,
            }));
        }
        const topLabel = createSvgEl("text", {
            x: colCenter,
            y: y0 + SHEET_MARGIN_INSET / 2 + 3.5,
            "text-anchor": "middle",
            fill: "#475569",
            "font-family": '"Segoe UI", Consolas, sans-serif',
            "font-size": 10.5,
            "font-weight": 600,
        });
        topLabel.textContent = String(c + 1);
        borderGroup.appendChild(topLabel);
        const bottomLabel = createSvgEl("text", {
            x: colCenter,
            y: innerY + innerH + SHEET_MARGIN_INSET / 2 + 3.5,
            "text-anchor": "middle",
            fill: "#475569",
            "font-family": '"Segoe UI", Consolas, sans-serif',
            "font-size": 10.5,
            "font-weight": 600,
        });
        bottomLabel.textContent = String(c + 1);
        borderGroup.appendChild(bottomLabel);
    }
    // Vertical zone rows A..Z along left & right margins
    const rowCount = spec.rows;
    const rowSpan = innerH / rowCount;
    for (let r = 0; r < rowCount; r += 1) {
        const rowStart = innerY + r * rowSpan;
        const rowCenter = rowStart + rowSpan / 2;
        const rowChar = SHEET_ZONE_LETTERS[r] ?? String(r + 1);
        if (r > 0) {
            borderGroup.appendChild(createSvgEl("line", {
                x1: x0,
                y1: rowStart,
                x2: innerX,
                y2: rowStart,
                stroke: "#64748b",
                "stroke-width": 0.85,
            }));
            borderGroup.appendChild(createSvgEl("line", {
                x1: innerX + innerW,
                y1: rowStart,
                x2: x0 + width,
                y2: rowStart,
                stroke: "#64748b",
                "stroke-width": 0.85,
            }));
        }
        const leftLabel = createSvgEl("text", {
            x: x0 + SHEET_MARGIN_INSET / 2,
            y: rowCenter + 3.5,
            "text-anchor": "middle",
            fill: "#475569",
            "font-family": '"Segoe UI", Consolas, sans-serif',
            "font-size": 10.5,
            "font-weight": 600,
        });
        leftLabel.textContent = rowChar;
        borderGroup.appendChild(leftLabel);
        const rightLabel = createSvgEl("text", {
            x: innerX + innerW + SHEET_MARGIN_INSET / 2,
            y: rowCenter + 3.5,
            "text-anchor": "middle",
            fill: "#475569",
            "font-family": '"Segoe UI", Consolas, sans-serif',
            "font-size": 10.5,
            "font-weight": 600,
        });
        rightLabel.textContent = rowChar;
        borderGroup.appendChild(rightLabel);
    }
    rootGroup.appendChild(borderGroup);
    // Bottom-right Engineering Title Block (304 x 86 px)
    const tbX = innerX + innerW - TITLE_BLOCK_WIDTH;
    const tbY = innerY + innerH - TITLE_BLOCK_HEIGHT;
    const titleBlockGroup = createSvgEl("g", {
        class: "msTitleBlock",
        style: "pointer-events: all; cursor: pointer;",
    });
    const tooltip = createSvgEl("title");
    tooltip.textContent = options.onEditTitle
        ? tr("Натисніть для редагування назви проєкту та аркуша", "Click to edit project and sheet title", lang)
        : `${options.projectName} — ${options.circuitName}`;
    titleBlockGroup.appendChild(tooltip);
    if (options.onEditTitle) {
        const handler = options.onEditTitle;
        titleBlockGroup.addEventListener("click", (ev) => {
            ev.stopPropagation();
            handler();
        });
    }
    // Title block base card
    titleBlockGroup.appendChild(createSvgEl("rect", {
        x: tbX,
        y: tbY,
        width: TITLE_BLOCK_WIDTH,
        height: TITLE_BLOCK_HEIGHT,
        fill: "#f8fafc",
        stroke: "#334155",
        "stroke-width": 1.3,
    }));
    // Row 1: Top banner (height 18)
    const bannerHeight = 18;
    titleBlockGroup.appendChild(createSvgEl("rect", {
        x: tbX,
        y: tbY,
        width: TITLE_BLOCK_WIDTH,
        height: bannerHeight,
        fill: "#1e3a5f",
        stroke: "#334155",
        "stroke-width": 1,
    }));
    const bannerText = createSvgEl("text", {
        x: tbX + 8,
        y: tbY + 12.5,
        fill: "#f8fafc",
        "font-family": '"Segoe UI", Consolas, sans-serif',
        "font-size": 9.5,
        "font-weight": 700,
        "letter-spacing": "0.05em",
    });
    bannerText.textContent = tr("СХЕМОТЕХНІЧНИЙ РЕДАКТОР ST841", "ST841 SCHEMATIC EDITOR", lang);
    titleBlockGroup.appendChild(bannerText);
    if (options.onEditTitle) {
        const editGlyph = createSvgEl("text", {
            x: tbX + TITLE_BLOCK_WIDTH - 8,
            y: tbY + 12.5,
            "text-anchor": "end",
            fill: "#bae6fd",
            "font-family": '"Segoe UI", sans-serif',
            "font-size": 10,
            "font-weight": 700,
        });
        editGlyph.textContent = "✎";
        titleBlockGroup.appendChild(editGlyph);
    }
    // Row 2: Main Title cell (y + 18 .. y + 52, height 34)
    const titleRowBottom = tbY + 52;
    titleBlockGroup.appendChild(createSvgEl("line", {
        x1: tbX,
        y1: titleRowBottom,
        x2: tbX + TITLE_BLOCK_WIDTH,
        y2: titleRowBottom,
        stroke: "#475569",
        "stroke-width": 1,
    }));
    const projText = createSvgEl("text", {
        x: tbX + 8,
        y: tbY + 32,
        fill: "#0f172a",
        "font-family": '"Segoe UI", sans-serif',
        "font-size": 11.5,
        "font-weight": 700,
    });
    projText.textContent = truncateText(options.projectName || tr("Новий проєкт", "New Project", lang), 36);
    titleBlockGroup.appendChild(projText);
    const circuitText = createSvgEl("text", {
        x: tbX + 8,
        y: tbY + 46,
        fill: "#334155",
        "font-family": '"Segoe UI", sans-serif',
        "font-size": 10,
        "font-weight": 500,
    });
    const defaultSheetTitle = tr("Головна схема", "Main Sheet", lang);
    circuitText.textContent = tr(`Аркуш схеми: ${truncateText(options.circuitName || defaultSheetTitle, 32)}`, `Sheet: ${truncateText(options.circuitName || defaultSheetTitle, 36)}`, lang);
    titleBlockGroup.appendChild(circuitText);
    // Row 3 & Row 4 grid lines (height 17 + 17 = 34)
    const metaMidY = tbY + 69;
    const colSplitX = tbX + 182;
    titleBlockGroup.appendChild(createSvgEl("line", {
        x1: tbX,
        y1: metaMidY,
        x2: tbX + TITLE_BLOCK_WIDTH,
        y2: metaMidY,
        stroke: "#64748b",
        "stroke-width": 0.9,
    }));
    titleBlockGroup.appendChild(createSvgEl("line", {
        x1: colSplitX,
        y1: titleRowBottom,
        x2: colSplitX,
        y2: tbY + TITLE_BLOCK_HEIGHT,
        stroke: "#64748b",
        "stroke-width": 0.9,
    }));
    const sheetIndex = Math.max(1, options.sheetIndex ?? 1);
    const sheetTotal = Math.max(sheetIndex, options.sheetTotal ?? 1);
    const integrationLabel = truncateText(options.integrationLabel?.trim() || "Trapezoidal", 14);
    const metaCells = [
        {
            x: tbX + 7,
            y: tbY + 63.5,
            text: tr(`Елементів: ${options.componentCount} | Вузлів: ${options.netCount}`, `Parts: ${options.componentCount} | Nets: ${options.netCount}`, lang),
        },
        {
            x: colSplitX + 7,
            y: tbY + 63.5,
            text: tr(`Метод: ${integrationLabel}`, `Method: ${integrationLabel}`, lang),
        },
        {
            x: tbX + 7,
            y: tbY + 80.5,
            text: tr(`Формат ${spec.id} (${spec.widthMm}×${spec.heightMm} мм)`, `Size ${spec.id} (${spec.widthMm}×${spec.heightMm} mm)`, lang),
        },
        {
            x: colSplitX + 7,
            y: tbY + 80.5,
            text: tr(`Аркуш ${sheetIndex}/${sheetTotal}`, `Sheet ${sheetIndex}/${sheetTotal}`, lang),
        },
    ];
    for (const cell of metaCells) {
        const txt = createSvgEl("text", {
            x: cell.x,
            y: cell.y,
            fill: "#1e293b",
            "font-family": 'Consolas, "Segoe UI", monospace',
            "font-size": 9.1,
            "font-weight": 600,
        });
        txt.textContent = cell.text;
        titleBlockGroup.appendChild(txt);
    }
    rootGroup.appendChild(titleBlockGroup);
    return rootGroup;
}
// ============================================================================
// Internal Formatting & Circuit Geometry Summary Helpers
// ============================================================================
function formatNetLiveReadout(net) {
    const parts = [];
    const vUnit = tr("В", "V");
    if (net.voltage !== undefined && Number.isFinite(net.voltage)) {
        parts.push(formatEngineering(net.voltage, vUnit));
    }
    if (net.logicValue !== undefined && (net.domain === "digital" || net.domain === "mixed")) {
        parts.push(`L:${net.logicValue}`);
    }
    if (parts.length === 0) {
        return net.isGround ? `0${vUnit}` : "—";
    }
    return parts.join(" · ");
}
function formatDomainBadge(domain) {
    if (domain === "analog")
        return tr("Аналог", "Analog");
    if (domain === "digital")
        return tr("Цифра", "Digital");
    return tr("Зміш.", "Mixed");
}
function formatPartLiveReadout(component, pins, evaluation) {
    if (!evaluation)
        return "";
    const current = evaluation.analogComponentCurrents?.get(component.id);
    const power = evaluation.analogComponentPowers?.get(component.id);
    if (current !== undefined && Number.isFinite(current) && Math.abs(current) >= 1e-12) {
        return formatEngineering(current, tr("А", "A"));
    }
    if (power !== undefined && Number.isFinite(power) && Math.abs(power) >= 1e-12) {
        return formatEngineering(power, tr("Вт", "W"));
    }
    if (!isAnalogKind(String(component.kind)) && pins.length > 0) {
        const outPin = pins.find((p) => p.direction === "output") ?? pins[0];
        const lv = evaluation.pinValues.get(makePinKey(component.id, outPin.id));
        if (lv !== undefined) {
            return `=${logicValueLabel(lv)}`;
        }
    }
    return "";
}
function computeCircuitSpanSummary(project, circuit) {
    if (circuit.components.length === 0)
        return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const comp of circuit.components) {
        const box = getComponentBounds(comp, project);
        if (box.x < minX)
            minX = box.x;
        if (box.y < minY)
            minY = box.y;
        if (box.x + box.width > maxX)
            maxX = box.x + box.width;
        if (box.y + box.height > maxY)
            maxY = box.y + box.height;
        for (const pin of getComponentPins(comp, project)) {
            const pt = getPinPosition(comp, pin.id, project);
            if (pt.x < minX)
                minX = pt.x;
            if (pt.y < minY)
                minY = pt.y;
            if (pt.x > maxX)
                maxX = pt.x;
            if (pt.y > maxY)
                maxY = pt.y;
        }
    }
    for (const wire of circuit.wires) {
        if (!wire.bendPoints)
            continue;
        for (const bp of wire.bendPoints) {
            if (bp.x < minX)
                minX = bp.x;
            if (bp.y < minY)
                minY = bp.y;
            if (bp.x > maxX)
                maxX = bp.x;
            if (bp.y > maxY)
                maxY = bp.y;
        }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY))
        return null;
    return { minX, minY, maxX, maxY };
}
function formatReadablePinList(pinKeys, circuit, project) {
    const byId = new Map(circuit.components.map((c) => [c.id, c]));
    const labels = [];
    for (const pk of pinKeys) {
        const parsed = splitPinKey(pk);
        if (!parsed)
            continue;
        const comp = byId.get(parsed.componentId);
        if (!comp) {
            labels.push(pk);
            continue;
        }
        const pin = getComponentPins(comp, project).find((p) => p.id === parsed.pinId);
        const compName = getComponentDisplayLabel(comp);
        const pinName = pin?.label?.trim() || parsed.pinId;
        labels.push(`${compName}.${pinName}`);
    }
    return labels.join(", ");
}
function triggerBlobDownload(blob, fileName) {
    if (typeof document === "undefined")
        return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
// ============================================================================
// 5. Collapsible Left Design Toolbox (createDesignToolbox)
// ============================================================================
export function createDesignToolbox(callbacks) {
    ensureWorkspacePanelStyles();
    let collapsed = false;
    let activeTab = "hierarchy";
    let netSearchQuery = "";
    let partSearchQuery = "";
    const netLiveBadgeById = new Map();
    const netRowById = new Map();
    const partLiveBadgeById = new Map();
    const partRowById = new Map();
    let cachedPinsByCompId = new Map();
    const root = document.createElement("aside");
    root.className = "msDesignToolbox";
    root.setAttribute("aria-label", tr("Дерево проєкту", "Project Explorer"));
    // 24px Vertical Collapsed Rail
    const rail = document.createElement("div");
    rail.className = "msToolboxRail";
    const expandBtn = document.createElement("button");
    expandBtn.type = "button";
    expandBtn.className = "msToolboxRailBtn msToolboxExpandBtn";
    expandBtn.title = tr("Розгорнути дерево проєкту", "Expand project explorer");
    expandBtn.textContent = "»";
    expandBtn.addEventListener("click", () => {
        setCollapsed(false);
    });
    rail.appendChild(expandBtn);
    const railTabDefs = [
        { tab: "hierarchy", icon: "▣", ukTitle: "Ієрархія та шари", enTitle: "Hierarchy & Layers" },
        { tab: "nets", icon: "⌁", ukTitle: "Вузли схеми (Nets)", enTitle: "Circuit Nets" },
        { tab: "parts", icon: "⊞", ukTitle: "Елементи схеми (Parts)", enTitle: "Circuit Parts" },
    ];
    const railTabBtns = new Map();
    for (const item of railTabDefs) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "msToolboxRailBtn";
        btn.title = tr(item.ukTitle, item.enTitle);
        btn.textContent = item.icon;
        btn.addEventListener("click", () => {
            activeTab = item.tab;
            setCollapsed(false);
            refresh();
        });
        railTabBtns.set(item.tab, btn);
        rail.appendChild(btn);
    }
    root.appendChild(rail);
    // Expanded Container
    const expandedWrap = document.createElement("div");
    expandedWrap.className = "msToolboxExpandedWrap";
    const header = document.createElement("div");
    header.className = "msToolboxHeader";
    const titleSpan = document.createElement("span");
    titleSpan.className = "msToolboxTitle";
    titleSpan.textContent = tr("Дерево проєкту", "Project Explorer");
    header.appendChild(titleSpan);
    const collapseBtn = document.createElement("button");
    collapseBtn.type = "button";
    collapseBtn.className = "msToolboxCollapseBtn";
    collapseBtn.title = tr("Згорнути дерево проєкту", "Collapse project explorer");
    collapseBtn.textContent = "«";
    collapseBtn.addEventListener("click", () => {
        setCollapsed(true);
    });
    header.appendChild(collapseBtn);
    expandedWrap.appendChild(header);
    // 3 Tabs Bar
    const tabsBar = document.createElement("div");
    tabsBar.className = "msToolboxTabs";
    tabsBar.setAttribute("role", "tablist");
    const tabDefs = [
        { tab: "hierarchy", uk: "Ієрархія", en: "Hierarchy" },
        { tab: "nets", uk: "Вузли", en: "Nets" },
        { tab: "parts", uk: "Елементи", en: "Parts" },
    ];
    const tabButtons = new Map();
    for (const def of tabDefs) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "msToolboxTabBtn";
        btn.setAttribute("role", "tab");
        btn.textContent = tr(def.uk, def.en);
        btn.addEventListener("click", () => {
            setActiveTab(def.tab);
        });
        tabButtons.set(def.tab, btn);
        tabsBar.appendChild(btn);
    }
    expandedWrap.appendChild(tabsBar);
    // Quick Search Bar (shown for Вузли & Елементи)
    const searchRow = document.createElement("div");
    searchRow.className = "msToolboxSearchRow";
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "msToolboxSearch";
    searchInput.addEventListener("input", () => {
        if (activeTab === "nets") {
            netSearchQuery = searchInput.value;
            renderBodyOnly();
        }
        else if (activeTab === "parts") {
            partSearchQuery = searchInput.value;
            renderBodyOnly();
        }
    });
    searchRow.appendChild(searchInput);
    expandedWrap.appendChild(searchRow);
    const body = document.createElement("div");
    body.className = "msToolboxBody";
    expandedWrap.appendChild(body);
    root.appendChild(expandedWrap);
    function syncHeaderAndTabChrome() {
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        const circuit = project?.circuits?.[circuitId];
        const partCount = circuit?.components?.length ?? 0;
        root.setAttribute("aria-label", tr("Дерево проєкту", "Project Explorer"));
        titleSpan.textContent = tr("Дерево проєкту", "Project Explorer");
        expandBtn.title = tr("Розгорнути дерево проєкту", "Expand project explorer");
        collapseBtn.title = tr("Згорнути дерево проєкту", "Collapse project explorer");
        for (const [tabKey, btn] of tabButtons.entries()) {
            const isAct = tabKey === activeTab;
            btn.classList.toggle("active", isAct);
            btn.setAttribute("aria-selected", isAct ? "true" : "false");
            if (tabKey === "parts") {
                btn.textContent = `${tr("Елементи", "Parts")} (${partCount})`;
            }
            else if (tabKey === "hierarchy") {
                btn.textContent = tr("Ієрархія", "Hierarchy");
            }
            else {
                btn.textContent = tr("Вузли", "Nets");
            }
        }
        for (const item of railTabDefs) {
            const railBtn = railTabBtns.get(item.tab);
            if (railBtn) {
                railBtn.title = tr(item.ukTitle, item.enTitle);
                railBtn.classList.toggle("active", item.tab === activeTab);
            }
        }
        if (activeTab === "hierarchy") {
            searchRow.style.display = "none";
        }
        else {
            searchRow.style.display = "";
            const desiredVal = activeTab === "nets" ? netSearchQuery : partSearchQuery;
            searchInput.placeholder =
                activeTab === "nets"
                    ? tr("Пошук вузла (GND, N001…)", "Search net (GND, N001…)")
                    : tr("Пошук елемента (R1, 10k…)", "Search part (R1, 10k…)");
            if (document.activeElement !== searchInput && searchInput.value !== desiredVal) {
                searchInput.value = desiredVal;
            }
        }
    }
    function renderHierarchyTab(project, currentCircuitId) {
        const projHeader = document.createElement("div");
        projHeader.className = "msTreeSectionTitle";
        projHeader.textContent = tr(`Проєкт: ${project.name || "Без назви"}`, `Project: ${project.name || "Untitled"}`);
        body.appendChild(projHeader);
        // Count subcircuit usage across all sheets
        const usageCount = new Map();
        for (const c of Object.values(project.circuits)) {
            for (const comp of c.components) {
                if (comp.kind === "CUSTOM" && comp.subcircuitId) {
                    usageCount.set(comp.subcircuitId, (usageCount.get(comp.subcircuitId) ?? 0) + 1);
                }
            }
        }
        const circuitsList = Object.values(project.circuits).sort((a, b) => {
            if (a.id === project.rootCircuitId)
                return -1;
            if (b.id === project.rootCircuitId)
                return 1;
            return naturalSort(a.name, b.name);
        });
        for (const circuit of circuitsList) {
            const isRoot = circuit.id === project.rootCircuitId;
            const isActive = circuit.id === currentCircuitId;
            const row = document.createElement("div");
            row.className = `msTreeItem${isActive ? " active" : ""}`;
            if (!isRoot) {
                row.style.paddingLeft = "16px";
            }
            const leftSpan = document.createElement("span");
            leftSpan.style.overflow = "hidden";
            leftSpan.style.textOverflow = "ellipsis";
            leftSpan.style.whiteSpace = "nowrap";
            leftSpan.textContent = `${isRoot ? "▣" : "↳"} ${circuit.name}`;
            row.appendChild(leftSpan);
            const metaBadge = document.createElement("span");
            metaBadge.className = "msLivePill";
            const used = usageCount.get(circuit.id) ?? 0;
            const countUnit = tr("ел.", "pts");
            metaBadge.textContent = isRoot
                ? `${circuit.components.length} ${countUnit}`
                : `${circuit.components.length} ${countUnit}${used > 0 ? ` ×${used}` : ""}`;
            row.appendChild(metaBadge);
            row.addEventListener("click", () => {
                callbacks.onSelectCircuit(circuit.id);
            });
            body.appendChild(row);
        }
        const createSubBtn = document.createElement("button");
        createSubBtn.type = "button";
        createSubBtn.className = "msSpreadsheetBtn";
        createSubBtn.style.width = "100%";
        createSubBtn.style.marginTop = "6px";
        createSubBtn.textContent = tr("+ Створити підсхему", "+ Create Subcircuit");
        createSubBtn.addEventListener("click", () => {
            callbacks.onCreateSubcircuit();
        });
        body.appendChild(createSubBtn);
        // Layer Visibility Controls
        const layersTitle = document.createElement("div");
        layersTitle.className = "msTreeSectionTitle";
        layersTitle.style.marginTop = "14px";
        layersTitle.textContent = tr("Видимість шарів аркуша", "Sheet Layer Visibility");
        body.appendChild(layersTitle);
        const layers = callbacks.getLayers();
        const layerItems = [
            { key: "showGrid", label: tr("Сітка робочого поля", "Workspace Grid") },
            { key: "showSheetFrame", label: tr("Кресленнєва рамка та штамп", "Sheet Border & Title Block") },
            { key: "showNodeVoltages", label: tr("Напруги вузлів на схемі", "Node Voltages on Sheet") },
            { key: "showPinNumbers", label: tr("Номери виводів компонентів", "Component Pin Numbers") },
            { key: "showAirwires", label: tr("Повітряні лінії (Airwires)", "Connection Lines (Airwires)") },
        ];
        for (const item of layerItems) {
            const lbl = document.createElement("label");
            lbl.className = "msLayerRow";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = Boolean(layers[item.key]);
            checkbox.addEventListener("change", () => {
                callbacks.onToggleLayer(item.key, checkbox.checked);
            });
            const txt = document.createElement("span");
            txt.textContent = item.label;
            lbl.appendChild(checkbox);
            lbl.appendChild(txt);
            body.appendChild(lbl);
        }
        // Active Sheet Statistics Card
        const activeCircuit = project.circuits[currentCircuitId];
        if (activeCircuit) {
            const bomGroups = buildBomRows(project, currentCircuitId);
            const span = computeCircuitSpanSummary(project, activeCircuit);
            const statsTitle = document.createElement("div");
            statsTitle.className = "msTreeSectionTitle";
            statsTitle.style.marginTop = "14px";
            statsTitle.textContent = tr("Зведення активного аркуша", "Active Sheet Summary");
            body.appendChild(statsTitle);
            const statsBox = document.createElement("div");
            statsBox.className = "msStatsCard";
            statsBox.style.fontSize = "11px";
            statsBox.style.lineHeight = "1.5";
            const sizeStr = span
                ? `${Math.round(span.maxX - span.minX)} × ${Math.round(span.maxY - span.minY)} px`
                : tr("Порожній аркуш", "Empty sheet");
            statsBox.textContent = tr(`Елементів: ${activeCircuit.components.length} · Провідників: ${activeCircuit.wires.length} · Позицій BOM: ${bomGroups.length} · Область: ${sizeStr}`, `Parts: ${activeCircuit.components.length} · Wires: ${activeCircuit.wires.length} · BOM items: ${bomGroups.length} · Span: ${sizeStr}`);
            body.appendChild(statsBox);
        }
    }
    function renderNetsTab(project, currentCircuitId, evaluation) {
        const nets = extractCircuitNets(project, currentCircuitId, evaluation);
        const netsTabBtn = tabButtons.get("nets");
        if (netsTabBtn) {
            netsTabBtn.textContent = `${tr("Вузли", "Nets")} (${nets.length})`;
        }
        const query = netSearchQuery.trim().toLowerCase();
        const highlightedNetId = callbacks.getHighlightedNetId();
        const circuit = project.circuits[currentCircuitId];
        const filtered = query
            ? nets.filter((net) => {
                if (net.displayName.toLowerCase().includes(query))
                    return true;
                if (net.netId.toLowerCase().includes(query))
                    return true;
                if (net.customName && net.customName.toLowerCase().includes(query))
                    return true;
                if (circuit) {
                    const pinStr = formatReadablePinList(net.pinKeys, circuit, project).toLowerCase();
                    if (pinStr.includes(query))
                        return true;
                }
                return false;
            })
            : nets;
        if (filtered.length === 0) {
            const empty = document.createElement("div");
            empty.style.padding = "12px 6px";
            empty.style.color = "#64748b";
            empty.textContent =
                nets.length === 0
                    ? tr("У схемі ще немає з’єднаних вузлів.", "No connected nets in this sheet yet.")
                    : tr("Жоден вузол не відповідає фільтру пошуку.", "No nets match the search filter.");
            body.appendChild(empty);
            return;
        }
        for (const net of filtered) {
            const isHighlighted = highlightedNetId !== null && highlightedNetId === net.netId;
            const row = document.createElement("div");
            row.className = `msTreeItem${isHighlighted ? " active" : ""}`;
            netRowById.set(net.netId, row);
            const leftWrap = document.createElement("div");
            leftWrap.style.display = "flex";
            leftWrap.style.alignItems = "center";
            leftWrap.style.gap = "5px";
            leftWrap.style.minWidth = "0";
            leftWrap.style.overflow = "hidden";
            const iconSpan = document.createElement("span");
            iconSpan.textContent = net.isGround ? "⏚" : "⌁";
            leftWrap.appendChild(iconSpan);
            const nameSpan = document.createElement("span");
            nameSpan.style.fontWeight = "600";
            nameSpan.style.overflow = "hidden";
            nameSpan.style.textOverflow = "ellipsis";
            nameSpan.textContent = net.displayName;
            leftWrap.appendChild(nameSpan);
            const countSpan = document.createElement("span");
            countSpan.style.fontSize = "10px";
            countSpan.style.opacity = "0.7";
            countSpan.textContent = `(${net.pinKeys.length} ${tr("вив.", "pins")} · ${formatDomainBadge(net.domain)})`;
            leftWrap.appendChild(countSpan);
            row.appendChild(leftWrap);
            const rightWrap = document.createElement("div");
            rightWrap.style.display = "flex";
            rightWrap.style.alignItems = "center";
            rightWrap.style.gap = "4px";
            const liveBadge = document.createElement("span");
            liveBadge.className = "msLivePill msNetLiveBadge";
            liveBadge.dataset.netId = net.netId;
            liveBadge.textContent = formatNetLiveReadout(net);
            netLiveBadgeById.set(net.netId, liveBadge);
            rightWrap.appendChild(liveBadge);
            const renameBtn = document.createElement("button");
            renameBtn.type = "button";
            renameBtn.className = "msToolboxCollapseBtn";
            renameBtn.style.width = "19px";
            renameBtn.style.height = "18px";
            renameBtn.style.fontSize = "10px";
            renameBtn.title = tr("Перейменувати вузол", "Rename net");
            renameBtn.textContent = "✎";
            renameBtn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                callbacks.onRenameNet(net);
            });
            rightWrap.appendChild(renameBtn);
            row.appendChild(rightWrap);
            row.addEventListener("click", () => {
                const currentHi = callbacks.getHighlightedNetId();
                callbacks.onHighlightNet(currentHi === net.netId ? null : net.netId);
            });
            row.addEventListener("dblclick", (ev) => {
                ev.stopPropagation();
                callbacks.onRenameNet(net);
            });
            body.appendChild(row);
        }
    }
    function renderPartsTab(project, currentCircuitId, evaluation) {
        const circuit = project.circuits[currentCircuitId];
        if (!circuit || circuit.components.length === 0) {
            const empty = document.createElement("div");
            empty.style.padding = "12px 6px";
            empty.style.color = "#64748b";
            empty.textContent = tr("На цьому аркуші ще немає розміщених елементів.", "No components placed on this sheet yet.");
            body.appendChild(empty);
            return;
        }
        const selectedIds = callbacks.getSelectedComponentIds();
        const query = partSearchQuery.trim().toLowerCase();
        const sortedComponents = [...circuit.components].sort((a, b) => naturalSort(getComponentDisplayLabel(a), getComponentDisplayLabel(b)));
        const filtered = query
            ? sortedComponents.filter((comp) => {
                const ref = getComponentDisplayLabel(comp).toLowerCase();
                const title = getComponentTitle(comp, project).toLowerCase();
                const val = formatComponentPrimaryDisplay(comp, project).toLowerCase();
                return (ref.includes(query) ||
                    title.includes(query) ||
                    val.includes(query) ||
                    String(comp.kind).toLowerCase().includes(query));
            })
            : sortedComponents;
        if (filtered.length === 0) {
            const empty = document.createElement("div");
            empty.style.padding = "12px 6px";
            empty.style.color = "#64748b";
            empty.textContent = tr("Жоден елемент не відповідає запиту пошуку.", "No components match the search query.");
            body.appendChild(empty);
            return;
        }
        for (const comp of filtered) {
            const isSelected = selectedIds.has(comp.id);
            const pins = getComponentPins(comp, project);
            cachedPinsByCompId.set(comp.id, pins);
            const row = document.createElement("div");
            row.className = `msTreeItem${isSelected ? " active" : ""}`;
            partRowById.set(comp.id, row);
            const leftCol = document.createElement("div");
            leftCol.style.display = "flex";
            leftCol.style.flexDirection = "column";
            leftCol.style.minWidth = "0";
            leftCol.style.overflow = "hidden";
            const topLine = document.createElement("div");
            topLine.style.display = "flex";
            topLine.style.alignItems = "center";
            topLine.style.gap = "5px";
            const refSpan = document.createElement("span");
            refSpan.style.fontWeight = "700";
            refSpan.textContent = getComponentDisplayLabel(comp);
            topLine.appendChild(refSpan);
            const valStr = formatComponentPrimaryDisplay(comp, project);
            if (valStr) {
                const valSpan = document.createElement("span");
                valSpan.style.color = "#1d4ed8";
                valSpan.style.fontWeight = "600";
                valSpan.textContent = valStr;
                topLine.appendChild(valSpan);
            }
            leftCol.appendChild(topLine);
            const subLine = document.createElement("div");
            subLine.style.fontSize = "10.5px";
            subLine.style.opacity = "0.75";
            subLine.style.overflow = "hidden";
            subLine.style.textOverflow = "ellipsis";
            subLine.textContent = getComponentTitle(comp, project);
            leftCol.appendChild(subLine);
            row.appendChild(leftCol);
            const liveBadge = document.createElement("span");
            liveBadge.className = "msLivePill msPartLiveBadge";
            liveBadge.dataset.compId = comp.id;
            const liveText = formatPartLiveReadout(comp, pins, evaluation);
            liveBadge.textContent = liveText;
            liveBadge.style.display = liveText ? "" : "none";
            partLiveBadgeById.set(comp.id, liveBadge);
            row.appendChild(liveBadge);
            row.addEventListener("click", () => {
                callbacks.onSelectComponent(comp.id, false);
            });
            row.addEventListener("dblclick", (ev) => {
                ev.stopPropagation();
                callbacks.onSelectComponent(comp.id, true);
            });
            body.appendChild(row);
        }
    }
    function renderBodyOnly() {
        netLiveBadgeById.clear();
        netRowById.clear();
        partLiveBadgeById.clear();
        partRowById.clear();
        cachedPinsByCompId = new Map();
        body.replaceChildren();
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        if (!project || !project.circuits[circuitId])
            return;
        const evaluation = callbacks.getEvaluation();
        if (activeTab === "hierarchy") {
            renderHierarchyTab(project, circuitId);
        }
        else if (activeTab === "nets") {
            renderNetsTab(project, circuitId, evaluation);
        }
        else {
            renderPartsTab(project, circuitId, evaluation);
        }
    }
    function setCollapsed(nextCollapsed) {
        const normalized = Boolean(nextCollapsed);
        if (collapsed === normalized)
            return;
        collapsed = normalized;
        root.classList.toggle("collapsed", collapsed);
        callbacks.onCollapsedChange?.(collapsed);
        if (!collapsed) {
            refresh();
        }
    }
    function setActiveTab(tab) {
        activeTab = tab;
        if (collapsed) {
            setCollapsed(false);
            return;
        }
        refresh();
    }
    function refresh() {
        syncHeaderAndTabChrome();
        if (collapsed)
            return;
        renderBodyOnly();
    }
    function updateLive() {
        if (collapsed)
            return;
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        const circuit = project?.circuits?.[circuitId];
        if (!project || !circuit)
            return;
        const evaluation = callbacks.getEvaluation();
        if (activeTab === "nets" && netLiveBadgeById.size > 0) {
            const highlightedNetId = callbacks.getHighlightedNetId();
            const nets = extractCircuitNets(project, circuitId, evaluation);
            for (const net of nets) {
                const badge = netLiveBadgeById.get(net.netId);
                if (badge) {
                    const nextText = formatNetLiveReadout(net);
                    if (badge.textContent !== nextText) {
                        badge.textContent = nextText;
                    }
                }
                const row = netRowById.get(net.netId);
                if (row) {
                    row.classList.toggle("active", highlightedNetId !== null && highlightedNetId === net.netId);
                }
            }
        }
        else if (activeTab === "parts" && partLiveBadgeById.size > 0) {
            const selectedIds = callbacks.getSelectedComponentIds();
            for (const comp of circuit.components) {
                const badge = partLiveBadgeById.get(comp.id);
                if (badge) {
                    const pins = cachedPinsByCompId.get(comp.id) ?? getComponentPins(comp, project);
                    const nextText = formatPartLiveReadout(comp, pins, evaluation);
                    if (badge.textContent !== nextText) {
                        badge.textContent = nextText;
                    }
                    const nextDisp = nextText ? "" : "none";
                    if (badge.style.display !== nextDisp) {
                        badge.style.display = nextDisp;
                    }
                }
                const row = partRowById.get(comp.id);
                if (row) {
                    row.classList.toggle("active", selectedIds.has(comp.id));
                }
            }
        }
    }
    refresh();
    return {
        element: root,
        isCollapsed: () => collapsed,
        setCollapsed,
        setActiveTab,
        refresh,
        updateLive,
    };
}
export function createSpreadsheetDock(callbacks) {
    ensureWorkspacePanelStyles();
    let expanded = false;
    let activeTab = "erc";
    let bodyHeightPx = 104;
    let filterQuery = "";
    let lastErcIssues = [];
    const journalEntries = [];
    // Live cell references for 60fps in-place updates
    const liveNetCellsById = new Map();
    const livePartCellsById = new Map();
    const root = document.createElement("section");
    root.className = "msSpreadsheetDock collapsed";
    root.setAttribute("aria-label", tr("Панель діагностики та таблиць схеми", "Schematic Diagnostics & Tables"));
    // Top Resize Splitter Handle
    const splitter = document.createElement("div");
    splitter.className = "msSpreadsheetSplitter";
    splitter.title = tr("Потягніть для зміни висоти панелі логу / ERC", "Drag to resize Log / ERC panel");
    let dragStartY = 0;
    let dragStartHeight = bodyHeightPx;
    let draggingSplitter = false;
    splitter.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        draggingSplitter = true;
        dragStartY = ev.clientY;
        dragStartHeight = bodyHeightPx;
        splitter.setPointerCapture(ev.pointerId);
    });
    splitter.addEventListener("pointermove", (ev) => {
        if (!draggingSplitter)
            return;
        const dy = dragStartY - ev.clientY;
        bodyHeightPx = Math.max(68, Math.min(320, Math.round(dragStartHeight + dy)));
        bodyEl.style.height = `${bodyHeightPx}px`;
    });
    const endSplitterDrag = (ev) => {
        if (!draggingSplitter)
            return;
        draggingSplitter = false;
        if (splitter.hasPointerCapture(ev.pointerId)) {
            splitter.releasePointerCapture(ev.pointerId);
        }
    };
    splitter.addEventListener("pointerup", endSplitterDrag);
    splitter.addEventListener("pointercancel", endSplitterDrag);
    root.appendChild(splitter);
    // Header Strip
    const headerStrip = document.createElement("div");
    headerStrip.className = "msSpreadsheetHeader";
    const leftGroup = document.createElement("div");
    leftGroup.className = "msSpreadsheetLeftGroup";
    const titleLabel = document.createElement("span");
    titleLabel.className = "msSpreadsheetTitle";
    titleLabel.textContent = tr("Лог / ERC", "Log / ERC");
    leftGroup.appendChild(titleLabel);
    const tabsWrap = document.createElement("div");
    tabsWrap.className = "msSpreadsheetTabs";
    tabsWrap.setAttribute("role", "tablist");
    const dockTabs = [
        { key: "erc", uk: "Лог / ERC", en: "Log / ERC" },
        { key: "nets", uk: "Вузли", en: "Nets" },
        { key: "parts", uk: "Елементи", en: "Parts" },
    ];
    const tabBtnMap = new Map();
    for (const t of dockTabs) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "msSpreadsheetTabBtn";
        btn.setAttribute("role", "tab");
        btn.textContent = tr(t.uk, t.en);
        btn.addEventListener("click", () => {
            openTab(t.key);
        });
        tabBtnMap.set(t.key, btn);
        tabsWrap.appendChild(btn);
    }
    leftGroup.appendChild(tabsWrap);
    headerStrip.appendChild(leftGroup);
    const rightGroup = document.createElement("div");
    rightGroup.className = "msSpreadsheetRightGroup";
    const filterInput = document.createElement("input");
    filterInput.type = "search";
    filterInput.className = "msToolboxSearch msSpreadsheetFilter";
    filterInput.style.width = "155px";
    filterInput.placeholder = tr("Фільтр рядків…", "Filter rows…");
    filterInput.addEventListener("input", () => {
        filterQuery = filterInput.value;
        if (expanded) {
            renderDockBody();
        }
    });
    rightGroup.appendChild(filterInput);
    const runErcBtn = document.createElement("button");
    runErcBtn.type = "button";
    runErcBtn.className = "msSpreadsheetBtn msBtnRunErc";
    runErcBtn.textContent = tr("Запустити ERC", "Run ERC");
    runErcBtn.addEventListener("click", () => {
        runErcNow();
    });
    rightGroup.appendChild(runErcBtn);
    const exportCsvBtn = document.createElement("button");
    exportCsvBtn.type = "button";
    exportCsvBtn.className = "msSpreadsheetBtn msBtnExportCsv";
    exportCsvBtn.textContent = tr("Експорт CSV", "Export CSV");
    exportCsvBtn.addEventListener("click", () => {
        exportCurrentTabCsv();
    });
    rightGroup.appendChild(exportCsvBtn);
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "msSpreadsheetToggleBtn";
    toggleBtn.title = tr("Сховати панель логу та помилок", "Hide Log / ERC panel");
    toggleBtn.setAttribute("aria-label", toggleBtn.title);
    toggleBtn.textContent = "✕";
    toggleBtn.addEventListener("click", () => {
        setExpanded(false);
    });
    rightGroup.appendChild(toggleBtn);
    headerStrip.appendChild(rightGroup);
    root.appendChild(headerStrip);
    // Body Container
    const bodyEl = document.createElement("div");
    bodyEl.className = "msSpreadsheetBody";
    bodyEl.style.height = `${bodyHeightPx}px`;
    root.appendChild(bodyEl);
    function formatNowTime() {
        const d = new Date();
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        const ss = String(d.getSeconds()).padStart(2, "0");
        return `${hh}:${mm}:${ss}`;
    }
    function syncDockChrome() {
        root.classList.toggle("collapsed", !expanded);
        root.setAttribute("aria-label", tr("Панель діагностики та таблиць схеми", "Schematic Diagnostics & Tables"));
        splitter.title = tr("Потягніть для зміни висоти панелі логу / ERC", "Drag to resize Log / ERC panel");
        titleLabel.textContent = tr("Лог / ERC", "Log / ERC");
        filterInput.placeholder = tr("Фільтр рядків…", "Filter rows…");
        runErcBtn.textContent = tr("Запустити ERC", "Run ERC");
        exportCsvBtn.textContent = tr("Експорт CSV", "Export CSV");
        toggleBtn.title = tr("Сховати панель логу та помилок", "Hide Log / ERC panel");
        toggleBtn.setAttribute("aria-label", toggleBtn.title);
        toggleBtn.textContent = "✕";
        filterInput.style.display = expanded ? "" : "none";
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        const circuit = project?.circuits?.[circuitId];
        const partCount = circuit?.components?.length ?? 0;
        const warnErrCount = lastErcIssues.filter((i) => i.severity !== "info").length;
        for (const [key, btn] of tabBtnMap.entries()) {
            const isAct = key === activeTab;
            btn.classList.toggle("active", isAct);
            btn.setAttribute("aria-selected", isAct ? "true" : "false");
            if (key === "erc") {
                const ercLabel = tr("Лог / ERC", "Log / ERC");
                btn.textContent = warnErrCount > 0 ? `${ercLabel} (${warnErrCount})` : ercLabel;
            }
            else if (key === "parts") {
                btn.textContent = `${tr("Елементи", "Parts")} (${partCount})`;
            }
            else {
                btn.textContent = tr("Вузли", "Nets");
            }
        }
    }
    function renderErcAndJournalTable(project, circuitId) {
        const evaluation = callbacks.getEvaluation();
        if (project?.circuits?.[circuitId]) {
            lastErcIssues = runElectricalRulesCheck(project, circuitId, evaluation);
        }
        const circuit = project?.circuits?.[circuitId];
        const compById = new Map((circuit?.components ?? []).map((c) => [c.id, c]));
        const query = filterQuery.trim().toLowerCase();
        const table = document.createElement("table");
        table.className = "msDenseTable";
        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        for (const col of [
            tr("Рівень", "Severity"),
            tr("Код / Час", "Code / Time"),
            tr("Елемент / Вивід", "Part / Pin"),
            tr("Повідомлення діагностики", "Diagnostic Message"),
        ]) {
            const th = document.createElement("th");
            th.textContent = col;
            headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        for (const issue of lastErcIssues) {
            const comp = issue.componentId ? compById.get(issue.componentId) : undefined;
            const compRef = comp ? getComponentDisplayLabel(comp) : issue.componentId ?? "—";
            const targetStr = issue.pinId ? `${compRef}.${issue.pinId}` : compRef;
            if (query) {
                const hay = `${issue.code} ${targetStr} ${issue.message}`.toLowerCase();
                if (!hay.includes(query))
                    continue;
            }
            const trRow = document.createElement("tr");
            if (issue.componentId) {
                trRow.style.cursor = "pointer";
                const targetCompId = issue.componentId;
                trRow.addEventListener("click", () => {
                    callbacks.onSelectComponent(targetCompId, false);
                });
            }
            const sevTd = document.createElement("td");
            sevTd.style.fontWeight = "700";
            if (issue.severity === "error") {
                sevTd.style.color = "#dc2626";
                sevTd.textContent = tr("⛔ Помилка", "⛔ Error");
            }
            else if (issue.severity === "warning") {
                sevTd.style.color = "#d97706";
                sevTd.textContent = tr("⚠ Попередження", "⚠ Warning");
            }
            else {
                sevTd.style.color = "#16a34a";
                sevTd.textContent = tr("ℹ Інфо", "ℹ Info");
            }
            trRow.appendChild(sevTd);
            const codeTd = document.createElement("td");
            codeTd.style.fontFamily = "Consolas, monospace";
            codeTd.textContent = issue.code;
            trRow.appendChild(codeTd);
            const refTd = document.createElement("td");
            refTd.style.fontWeight = "600";
            refTd.textContent = targetStr;
            trRow.appendChild(refTd);
            const msgTd = document.createElement("td");
            msgTd.style.whiteSpace = "normal";
            msgTd.textContent = issue.message;
            trRow.appendChild(msgTd);
            tbody.appendChild(trRow);
        }
        // Append session journal messages newest-first
        for (let idx = journalEntries.length - 1; idx >= 0; idx -= 1) {
            const entry = journalEntries[idx];
            if (query && !entry.text.toLowerCase().includes(query))
                continue;
            const trRow = document.createElement("tr");
            const sevTd = document.createElement("td");
            const logWord = tr("Журнал", "Log");
            sevTd.textContent =
                entry.level === "error"
                    ? `⛔ ${logWord}`
                    : entry.level === "warning"
                        ? `⚠ ${logWord}`
                        : `ℹ ${logWord}`;
            trRow.appendChild(sevTd);
            const timeTd = document.createElement("td");
            timeTd.style.fontFamily = "Consolas, monospace";
            timeTd.textContent = entry.timestamp;
            trRow.appendChild(timeTd);
            const srcTd = document.createElement("td");
            srcTd.textContent = tr("Система", "System");
            trRow.appendChild(srcTd);
            const msgTd = document.createElement("td");
            msgTd.style.whiteSpace = "normal";
            msgTd.textContent = entry.text;
            trRow.appendChild(msgTd);
            tbody.appendChild(trRow);
        }
        table.appendChild(tbody);
        bodyEl.appendChild(table);
    }
    function renderNetsTable(project, circuitId, evaluation) {
        const circuit = project.circuits[circuitId];
        if (!circuit)
            return;
        let nets = extractCircuitNets(project, circuitId, evaluation);
        // Fallback to DC operating point voltages if live evaluation hasn't populated voltages yet
        const hasAnyVoltage = nets.some((n) => !n.isGround && n.voltage !== undefined);
        if (!hasAnyVoltage && circuit.components.some((c) => isAnalogKind(String(c.kind)))) {
            const dcOp = computeDcOperatingPoint(project, circuitId, evaluation?.pinValues);
            if (dcOp.ok) {
                nets = nets.map((net) => {
                    if (net.isGround || net.voltage !== undefined)
                        return net;
                    for (const pk of net.pinKeys) {
                        const v = dcOp.pinVoltages.get(pk);
                        if (v !== undefined && Number.isFinite(v)) {
                            return { ...net, voltage: v };
                        }
                    }
                    return net;
                });
            }
        }
        const netsBtn = tabBtnMap.get("nets");
        if (netsBtn) {
            netsBtn.textContent = `${tr("Вузли", "Nets")} (${nets.length})`;
        }
        const highlightedNetId = callbacks.getHighlightedNetId();
        const query = filterQuery.trim().toLowerCase();
        const table = document.createElement("table");
        table.className = "msDenseTable";
        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        for (const col of [
            tr("Вузол", "Net"),
            tr("Назва мережі", "Custom Name"),
            tr("Домен", "Domain"),
            tr("Напруга U", "Voltage U"),
            tr("Лог. стан", "Logic State"),
            tr("Провідників", "Wires"),
            tr("Підключені виводи", "Connected Pins"),
        ]) {
            const th = document.createElement("th");
            th.textContent = col;
            headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        const vUnit = tr("В", "V");
        for (const net of nets) {
            const pinsReadable = formatReadablePinList(net.pinKeys, circuit, project);
            if (query) {
                const hay = `${net.displayName} ${net.customName ?? ""} ${pinsReadable}`.toLowerCase();
                if (!hay.includes(query))
                    continue;
            }
            const trRow = document.createElement("tr");
            if (highlightedNetId !== null && highlightedNetId === net.netId) {
                trRow.classList.add("highlighted");
            }
            trRow.style.cursor = "pointer";
            trRow.addEventListener("click", () => {
                const cur = callbacks.getHighlightedNetId();
                callbacks.onHighlightNet(cur === net.netId ? null : net.netId);
            });
            const idTd = document.createElement("td");
            idTd.style.fontWeight = "700";
            idTd.textContent = net.displayName;
            trRow.appendChild(idTd);
            const customTd = document.createElement("td");
            const renameBtn = document.createElement("button");
            renameBtn.type = "button";
            renameBtn.className = "msSpreadsheetBtn";
            renameBtn.style.padding = "1px 6px";
            renameBtn.textContent = net.customName ? `${net.customName} ✎` : tr("Задати ✎", "Set ✎");
            renameBtn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                callbacks.onRenameNet(net);
            });
            customTd.appendChild(renameBtn);
            trRow.appendChild(customTd);
            const domTd = document.createElement("td");
            domTd.textContent = formatDomainBadge(net.domain);
            trRow.appendChild(domTd);
            const voltageTd = document.createElement("td");
            voltageTd.style.fontFamily = "Consolas, monospace";
            voltageTd.textContent =
                net.voltage !== undefined && Number.isFinite(net.voltage)
                    ? formatEngineering(net.voltage, vUnit)
                    : "—";
            trRow.appendChild(voltageTd);
            const logicTd = document.createElement("td");
            logicTd.style.fontFamily = "Consolas, monospace";
            logicTd.textContent = net.logicValue ?? "—";
            trRow.appendChild(logicTd);
            const wiresTd = document.createElement("td");
            wiresTd.textContent = String(net.wireIds.length);
            trRow.appendChild(wiresTd);
            const pinsTd = document.createElement("td");
            pinsTd.style.whiteSpace = "normal";
            pinsTd.textContent = pinsReadable || "—";
            trRow.appendChild(pinsTd);
            liveNetCellsById.set(net.netId, { rowEl: trRow, voltageTd, logicTd });
            tbody.appendChild(trRow);
        }
        table.appendChild(tbody);
        bodyEl.appendChild(table);
    }
    function renderPartsTable(project, circuitId, evaluation) {
        const circuit = project.circuits[circuitId];
        if (!circuit)
            return;
        const query = filterQuery.trim().toLowerCase();
        const sorted = [...circuit.components].sort((a, b) => naturalSort(getComponentDisplayLabel(a), getComponentDisplayLabel(b)));
        const table = document.createElement("table");
        table.className = "msDenseTable";
        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        for (const col of [
            tr("Поз.", "Ref"),
            tr("Тип", "Type"),
            tr("Номінал / Модель", "Value / Model"),
            tr("Поворот", "Rotation"),
            "U",
            "I",
            "P",
        ]) {
            const th = document.createElement("th");
            th.textContent = col;
            headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        const vUnit = tr("В", "V");
        const aUnit = tr("А", "A");
        const wUnit = tr("Вт", "W");
        for (const comp of sorted) {
            const refStr = getComponentDisplayLabel(comp);
            const typeStr = getComponentTitle(comp, project);
            const primaryStr = formatComponentPrimaryDisplay(comp, project);
            if (query) {
                const hay = `${refStr} ${typeStr} ${primaryStr} ${comp.kind}`.toLowerCase();
                if (!hay.includes(query))
                    continue;
            }
            const pins = getComponentPins(comp, project);
            const trRow = document.createElement("tr");
            trRow.addEventListener("click", (ev) => {
                if (ev.target?.tagName === "INPUT")
                    return;
                callbacks.onSelectComponent(comp.id, false);
            });
            trRow.addEventListener("dblclick", (ev) => {
                if (ev.target?.tagName === "INPUT")
                    return;
                callbacks.onSelectComponent(comp.id, true);
            });
            // Column 1: Поз. / Ref (inline editable <input class="msCellInput">)
            const refTd = document.createElement("td");
            const refInput = document.createElement("input");
            refInput.type = "text";
            refInput.className = "msCellInput";
            refInput.style.width = "74px";
            refInput.style.fontWeight = "700";
            refInput.value = refStr;
            const commitRefEdit = () => {
                const nextRef = refInput.value.trim();
                if (!nextRef) {
                    refInput.value = getComponentDisplayLabel(comp);
                    return;
                }
                if (nextRef !== comp.label) {
                    callbacks.onEditComponentLabel(comp.id, nextRef);
                }
            };
            refInput.addEventListener("keydown", (ev) => {
                if (ev.key === "Enter") {
                    ev.preventDefault();
                    refInput.blur();
                }
                else if (ev.key === "Escape") {
                    ev.preventDefault();
                    refInput.value = getComponentDisplayLabel(comp);
                    refInput.blur();
                }
            });
            refInput.addEventListener("blur", commitRefEdit);
            refTd.appendChild(refInput);
            trRow.appendChild(refTd);
            // Column 2: Тип / Type
            const typeTd = document.createElement("td");
            typeTd.textContent = typeStr;
            trRow.appendChild(typeTd);
            // Column 3: Номінал / Модель (inline editable <input class="msCellInput">)
            const valTd = document.createElement("td");
            if (isComponentPrimaryEditable(comp)) {
                const valInput = document.createElement("input");
                valInput.type = "text";
                valInput.className = "msCellInput";
                valInput.style.width = "108px";
                valInput.value = primaryStr;
                valInput.placeholder = tr("Задати…", "Set…");
                const analogDef = isAnalogKind(String(comp.kind))
                    ? getAnalogDefinition(String(comp.kind))
                    : undefined;
                const primaryCtrl = analogDef?.primaryParameter
                    ? analogDef.controls?.find((c) => c.key === analogDef.primaryParameter)
                    : undefined;
                const commitPrimaryEdit = () => {
                    const raw = valInput.value.trim();
                    const currentFormatted = formatComponentPrimaryDisplay(comp, project);
                    if (!raw || raw === currentFormatted) {
                        valInput.classList.remove("msCellInvalid");
                        valInput.value = currentFormatted;
                        return;
                    }
                    // Pre-validate numeric engineering values when primary parameter is purely numeric without catalog model match
                    if (primaryCtrl && (!analogDef?.models || analogDef.models.length === 0)) {
                        const parsed = parseEngineeringValue(raw, {
                            unit: primaryCtrl.unit,
                            min: primaryCtrl.min,
                            max: primaryCtrl.max,
                            allowNegative: primaryCtrl.min < 0,
                            allowZero: primaryCtrl.min <= 0,
                        });
                        if (parsed.error && parsed.value === null) {
                            valInput.title = parsed.error;
                        }
                        else {
                            valInput.title = "";
                        }
                    }
                    const accepted = callbacks.onEditComponentPrimaryValue(comp.id, raw);
                    if (!accepted) {
                        valInput.classList.add("msCellInvalid");
                        window.setTimeout(() => {
                            valInput.classList.remove("msCellInvalid");
                            valInput.value = formatComponentPrimaryDisplay(comp, project);
                        }, 900);
                    }
                    else {
                        valInput.classList.remove("msCellInvalid");
                        valInput.title = "";
                        valInput.value = formatComponentPrimaryDisplay(comp, project);
                    }
                };
                valInput.addEventListener("keydown", (ev) => {
                    if (ev.key === "Enter") {
                        ev.preventDefault();
                        valInput.blur();
                    }
                    else if (ev.key === "Escape") {
                        ev.preventDefault();
                        valInput.classList.remove("msCellInvalid");
                        valInput.value = formatComponentPrimaryDisplay(comp, project);
                        valInput.blur();
                    }
                });
                valInput.addEventListener("blur", commitPrimaryEdit);
                valTd.appendChild(valInput);
            }
            else {
                valTd.textContent = primaryStr || "—";
            }
            trRow.appendChild(valTd);
            // Column 4: Поворот / Rotation
            const rotTd = document.createElement("td");
            rotTd.textContent = `${comp.rotation ?? 0}°`;
            trRow.appendChild(rotTd);
            // Columns 5, 6, 7: Live U, I, P
            const uVal = computeComponentSpanVoltage(comp, pins, evaluation);
            const iVal = evaluation?.analogComponentCurrents?.get(comp.id);
            const pVal = evaluation?.analogComponentPowers?.get(comp.id);
            const uTd = document.createElement("td");
            uTd.style.fontFamily = "Consolas, monospace";
            uTd.textContent =
                uVal !== undefined && Number.isFinite(uVal) ? formatEngineering(uVal, vUnit) : "—";
            trRow.appendChild(uTd);
            const iTd = document.createElement("td");
            iTd.style.fontFamily = "Consolas, monospace";
            iTd.textContent =
                iVal !== undefined && Number.isFinite(iVal) ? formatEngineering(iVal, aUnit) : "—";
            trRow.appendChild(iTd);
            const pTd = document.createElement("td");
            pTd.style.fontFamily = "Consolas, monospace";
            pTd.textContent =
                pVal !== undefined && Number.isFinite(pVal) ? formatEngineering(pVal, wUnit) : "—";
            trRow.appendChild(pTd);
            livePartCellsById.set(comp.id, { rowEl: trRow, pins, uTd, iTd, pTd });
            tbody.appendChild(trRow);
        }
        table.appendChild(tbody);
        bodyEl.appendChild(table);
    }
    function renderDockBody() {
        liveNetCellsById.clear();
        livePartCellsById.clear();
        bodyEl.replaceChildren();
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        if (!project || !project.circuits[circuitId])
            return;
        const evaluation = callbacks.getEvaluation();
        if (activeTab === "erc") {
            renderErcAndJournalTable(project, circuitId);
        }
        else if (activeTab === "nets") {
            renderNetsTable(project, circuitId, evaluation);
        }
        else {
            renderPartsTable(project, circuitId, evaluation);
        }
    }
    function exportCurrentTabCsv() {
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        const circuit = project?.circuits?.[circuitId];
        if (!project || !circuit)
            return;
        const evaluation = callbacks.getEvaluation();
        const lines = [];
        let suffix = activeTab;
        if (activeTab === "erc") {
            const issues = lastErcIssues.length > 0
                ? lastErcIssues
                : runElectricalRulesCheck(project, circuitId, evaluation);
            lines.push(["Severity", "Code", "ComponentId", "PinId", "Message"].map(escapeCsvField).join(","));
            for (const item of issues) {
                lines.push([item.severity, item.code, item.componentId ?? "", item.pinId ?? "", item.message]
                    .map(escapeCsvField)
                    .join(","));
            }
            suffix = "erc";
        }
        else if (activeTab === "nets") {
            const nets = extractCircuitNets(project, circuitId, evaluation);
            lines.push(["Net", "CustomName", "Domain", "Voltage_V", "LogicState", "Wires", "Pins"]
                .map(escapeCsvField)
                .join(","));
            for (const net of nets) {
                lines.push([
                    net.displayName,
                    net.customName ?? "",
                    net.domain,
                    net.voltage !== undefined ? net.voltage.toPrecision(6) : "",
                    net.logicValue ?? "",
                    net.wireIds.length,
                    formatReadablePinList(net.pinKeys, circuit, project),
                ]
                    .map(escapeCsvField)
                    .join(","));
            }
            suffix = "nets";
        }
        else {
            lines.push(["RefDes", "Type", "Value_Model", "Rotation_Deg", "U_V", "I_A", "P_W"]
                .map(escapeCsvField)
                .join(","));
            for (const comp of circuit.components) {
                const pins = getComponentPins(comp, project);
                const uVal = computeComponentSpanVoltage(comp, pins, evaluation);
                const iVal = evaluation?.analogComponentCurrents?.get(comp.id);
                const pVal = evaluation?.analogComponentPowers?.get(comp.id);
                lines.push([
                    getComponentDisplayLabel(comp),
                    getComponentTitle(comp, project),
                    formatComponentPrimaryDisplay(comp, project),
                    comp.rotation ?? 0,
                    uVal !== undefined && Number.isFinite(uVal) ? uVal.toPrecision(6) : "",
                    iVal !== undefined && Number.isFinite(iVal) ? iVal.toPrecision(6) : "",
                    pVal !== undefined && Number.isFinite(pVal) ? pVal.toPrecision(6) : "",
                ]
                    .map(escapeCsvField)
                    .join(","));
            }
            suffix = "parts";
        }
        const safeProj = (project.name || "circuit").replace(/[^\w\u0400-\u04FF-]+/g, "_");
        const csvContent = `\uFEFF${lines.join("\r\n")}\r\n`;
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        triggerBlobDownload(blob, `${safeProj}_${suffix}.csv`);
    }
    function setExpanded(nextExpanded) {
        const norm = Boolean(nextExpanded);
        if (expanded === norm)
            return;
        expanded = norm;
        syncDockChrome();
        if (expanded) {
            renderDockBody();
        }
        callbacks.onExpandedChange?.(expanded);
    }
    function openTab(tab) {
        activeTab = tab;
        if (!expanded) {
            expanded = true;
            syncDockChrome();
            renderDockBody();
            callbacks.onExpandedChange?.(true);
            return;
        }
        syncDockChrome();
        renderDockBody();
    }
    function runErcNow() {
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        const evaluation = callbacks.getEvaluation();
        lastErcIssues = runElectricalRulesCheck(project, circuitId, evaluation);
        const errCount = lastErcIssues.filter((i) => i.severity === "error").length;
        const warnCount = lastErcIssues.filter((i) => i.severity === "warning").length;
        journalEntries.push({
            timestamp: formatNowTime(),
            level: errCount > 0 ? "error" : warnCount > 0 ? "warning" : "info",
            text: tr(`Перевірку ERC виконано: помилок — ${errCount}, попереджень — ${warnCount}.`, `ERC completed: ${errCount} error(s), ${warnCount} warning(s).`),
        });
        if (journalEntries.length > 200) {
            journalEntries.shift();
        }
        activeTab = "erc";
        if (!expanded) {
            expanded = true;
            callbacks.onExpandedChange?.(true);
        }
        syncDockChrome();
        renderDockBody();
        return lastErcIssues;
    }
    function logMessage(text, level = "info") {
        if (!text)
            return;
        journalEntries.push({
            timestamp: formatNowTime(),
            level,
            text,
        });
        if (journalEntries.length > 200) {
            journalEntries.shift();
        }
        if (expanded && activeTab === "erc") {
            renderDockBody();
        }
    }
    function refresh() {
        // Do not clobber active inline editing cell while user is typing
        const activeEl = typeof document !== "undefined" ? document.activeElement : null;
        if (activeEl && bodyEl.contains(activeEl) && activeEl.classList.contains("msCellInput")) {
            updateLive();
            return;
        }
        syncDockChrome();
        if (expanded) {
            renderDockBody();
        }
    }
    function updateLive() {
        if (!expanded)
            return;
        const project = callbacks.getProject();
        const circuitId = callbacks.getCurrentCircuitId();
        const circuit = project?.circuits?.[circuitId];
        if (!project || !circuit)
            return;
        const evaluation = callbacks.getEvaluation();
        if (activeTab === "nets" && liveNetCellsById.size > 0) {
            const highlightedNetId = callbacks.getHighlightedNetId();
            const nets = extractCircuitNets(project, circuitId, evaluation);
            const vUnit = tr("В", "V");
            for (const net of nets) {
                const refs = liveNetCellsById.get(net.netId);
                if (!refs)
                    continue;
                const vStr = net.voltage !== undefined && Number.isFinite(net.voltage)
                    ? formatEngineering(net.voltage, vUnit)
                    : "—";
                const lStr = net.logicValue ?? "—";
                if (refs.voltageTd.textContent !== vStr)
                    refs.voltageTd.textContent = vStr;
                if (refs.logicTd.textContent !== lStr)
                    refs.logicTd.textContent = lStr;
                refs.rowEl.classList.toggle("highlighted", highlightedNetId !== null && highlightedNetId === net.netId);
            }
        }
        else if (activeTab === "parts" && livePartCellsById.size > 0) {
            const vUnit = tr("В", "V");
            const aUnit = tr("А", "A");
            const wUnit = tr("Вт", "W");
            for (const comp of circuit.components) {
                const refs = livePartCellsById.get(comp.id);
                if (!refs)
                    continue;
                const uVal = computeComponentSpanVoltage(comp, refs.pins, evaluation);
                const iVal = evaluation?.analogComponentCurrents?.get(comp.id);
                const pVal = evaluation?.analogComponentPowers?.get(comp.id);
                const uStr = uVal !== undefined && Number.isFinite(uVal) ? formatEngineering(uVal, vUnit) : "—";
                const iStr = iVal !== undefined && Number.isFinite(iVal) ? formatEngineering(iVal, aUnit) : "—";
                const pStr = pVal !== undefined && Number.isFinite(pVal) ? formatEngineering(pVal, wUnit) : "—";
                if (refs.uTd.textContent !== uStr)
                    refs.uTd.textContent = uStr;
                if (refs.iTd.textContent !== iStr)
                    refs.iTd.textContent = iStr;
                if (refs.pTd.textContent !== pStr)
                    refs.pTd.textContent = pStr;
            }
        }
    }
    syncDockChrome();
    return {
        element: root,
        isExpanded: () => expanded,
        setExpanded,
        openTab,
        runErcNow,
        logMessage,
        refresh,
        updateLive,
    };
}
// ============================================================================
// 7. Schematic SVG & PNG Exporters (exportSchematicAsSvg, exportSchematicAsPng)
// ============================================================================
const INLINED_SVG_STYLE_PROPS = [
    "fill",
    "fill-opacity",
    "fill-rule",
    "stroke",
    "stroke-width",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-opacity",
    "opacity",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "letter-spacing",
    "text-anchor",
    "dominant-baseline",
    "visibility",
];
function isOversizedGridBackdropRect(el) {
    if (el.tagName.toLowerCase() !== "rect")
        return false;
    const wAttr = el.getAttribute("width") ?? "";
    const hAttr = el.getAttribute("height") ?? "";
    if (wAttr.endsWith("%") || hAttr.endsWith("%"))
        return true;
    const wNum = Number(wAttr);
    const hNum = Number(hAttr);
    if (Number.isFinite(wNum) && Number.isFinite(hNum) && (wNum >= 8000 || hNum >= 8000)) {
        return true;
    }
    const fill = el.getAttribute("fill") ?? "";
    if (fill.startsWith("url(#") && (wNum >= 3000 || hNum >= 3000)) {
        return true;
    }
    return false;
}
function inlineComputedSvgStyles(origRoot, cloneRoot) {
    if (typeof window === "undefined")
        return;
    const origQueue = [origRoot];
    const cloneQueue = [cloneRoot];
    while (origQueue.length > 0 && cloneQueue.length > 0) {
        const origEl = origQueue.pop();
        const cloneEl = cloneQueue.pop();
        const computed = window.getComputedStyle(origEl);
        if (computed.display === "none") {
            cloneEl.setAttribute("display", "none");
            continue;
        }
        const tag = origEl.tagName.toLowerCase();
        if (tag !== "defs" && tag !== "pattern" && tag !== "clippath" && tag !== "title") {
            const stylePairs = [];
            for (const prop of INLINED_SVG_STYLE_PROPS) {
                const val = computed.getPropertyValue(prop);
                if (val && val !== "initial" && val !== "inherit") {
                    stylePairs.push(`${prop}:${val}`);
                }
            }
            if (stylePairs.length > 0) {
                const existingStyle = cloneEl.getAttribute("style");
                cloneEl.setAttribute("style", existingStyle ? `${stylePairs.join(";")};${existingStyle}` : stylePairs.join(";"));
            }
        }
        const origChildren = origEl.children;
        const cloneChildren = cloneEl.children;
        const count = Math.min(origChildren.length, cloneChildren.length);
        for (let i = count - 1; i >= 0; i -= 1) {
            origQueue.push(origChildren[i]);
            cloneQueue.push(cloneChildren[i]);
        }
    }
}
function detectPanZoomWorldGroup(origSvg, cloneSvg) {
    const sheetInOrig = origSvg.querySelector("g.msSheetFrameLayer");
    if (sheetInOrig && sheetInOrig.parentNode instanceof SVGGElement) {
        const parentOrig = sheetInOrig.parentNode;
        if (parentOrig.parentNode === origSvg && parentOrig.hasAttribute("transform")) {
            const idx = Array.from(origSvg.children).indexOf(parentOrig);
            const matchingClone = cloneSvg.children[idx];
            if (matchingClone instanceof SVGGElement) {
                return { origWorld: parentOrig, cloneWorld: matchingClone };
            }
        }
    }
    for (let i = 0; i < origSvg.children.length; i += 1) {
        const child = origSvg.children[i];
        const cloneChild = cloneSvg.children[i];
        if (child instanceof SVGGElement &&
            cloneChild instanceof SVGGElement &&
            !child.classList.contains("msSheetFrameLayer") &&
            child.hasAttribute("transform") &&
            child.children.length > 0) {
            return { origWorld: child, cloneWorld: cloneChild };
        }
    }
    return null;
}
function computeTightExportBounds(origSvg, worldGroup) {
    const pad = 18;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const expandRect = (x, y, w, h) => {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
            return;
        }
        if (w <= 0 && h <= 0)
            return;
        if (x < minX)
            minX = x;
        if (y < minY)
            minY = y;
        if (x + w > maxX)
            maxX = x + w;
        if (y + h > maxY)
            maxY = y + h;
    };
    // 1. Check explicit ISO Sheet Frame attributes if visible
    const sheetEl = origSvg.querySelector("g.msSheetFrameLayer");
    if (sheetEl) {
        const cs = typeof window !== "undefined" ? window.getComputedStyle(sheetEl) : null;
        if (!cs || (cs.display !== "none" && cs.visibility !== "hidden")) {
            const sx = Number(sheetEl.getAttribute("data-sheet-x"));
            const sy = Number(sheetEl.getAttribute("data-sheet-y"));
            const sw = Number(sheetEl.getAttribute("data-sheet-width"));
            const sh = Number(sheetEl.getAttribute("data-sheet-height"));
            if (Number.isFinite(sx) && Number.isFinite(sy) && sw > 0 && sh > 0) {
                expandRect(sx, sy, sw, sh);
            }
        }
    }
    // 2. Measure child graphics in world coordinate space (skipping huge infinite grid backdrops)
    const container = worldGroup ?? origSvg;
    const baseCtm = container instanceof SVGGraphicsElement && typeof container.getCTM === "function"
        ? container.getCTM()
        : null;
    const invBase = baseCtm ? baseCtm.inverse() : null;
    for (const child of Array.from(container.children)) {
        if (!(child instanceof SVGGraphicsElement))
            continue;
        if (isOversizedGridBackdropRect(child))
            continue;
        if (child.getAttribute("data-export-ignore") === "true")
            continue;
        const cs = typeof window !== "undefined" ? window.getComputedStyle(child) : null;
        if (cs && (cs.display === "none" || cs.visibility === "hidden"))
            continue;
        try {
            const bbox = child.getBBox();
            if (bbox.width <= 0 && bbox.height <= 0)
                continue;
            if (bbox.width >= 9000 || bbox.height >= 9000)
                continue;
            const childCtm = typeof child.getCTM === "function" ? child.getCTM() : null;
            if (invBase && childCtm) {
                const rel = invBase.multiply(childCtm);
                const corners = [
                    new DOMPoint(bbox.x, bbox.y).matrixTransform(rel),
                    new DOMPoint(bbox.x + bbox.width, bbox.y).matrixTransform(rel),
                    new DOMPoint(bbox.x, bbox.y + bbox.height).matrixTransform(rel),
                    new DOMPoint(bbox.x + bbox.width, bbox.y + bbox.height).matrixTransform(rel),
                ];
                for (const pt of corners) {
                    expandRect(pt.x, pt.y, 0.1, 0.1);
                }
            }
            else {
                expandRect(bbox.x, bbox.y, bbox.width, bbox.height);
            }
        }
        catch {
            // Ignore detached or non-renderable SVG child nodes
        }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY) || maxX <= minX || maxY <= minY) {
        const vb = origSvg.viewBox?.baseVal;
        if (vb && vb.width > 0 && vb.height > 0) {
            return { x: vb.x, y: vb.y, width: vb.width, height: vb.height };
        }
        const rect = origSvg.getBoundingClientRect();
        return {
            x: 0,
            y: 0,
            width: Math.max(800, Math.round(rect.width || 1400)),
            height: Math.max(600, Math.round(rect.height || 900)),
        };
    }
    return {
        x: Math.floor(minX - pad),
        y: Math.floor(minY - pad),
        width: Math.ceil(maxX - minX + pad * 2),
        height: Math.ceil(maxY - minY + pad * 2),
    };
}
function prepareStandaloneSchematicSvg(svgEl, backgroundColor = "#ffffff", printSpec) {
    const clonedSvg = svgEl.cloneNode(true);
    inlineComputedSvgStyles(svgEl, clonedSvg);
    const panZoomPair = detectPanZoomWorldGroup(svgEl, clonedSvg);
    if (panZoomPair) {
        panZoomPair.cloneWorld.removeAttribute("transform");
    }
    // Remove transient interactive selection marquees, wire/placement previews, or export-ignored overlays
    for (const el of Array.from(clonedSvg.querySelectorAll("[data-export-ignore='true'], .selectionBox, .marqueeRect, .logicSelectionRect, .placementPreview, .logicPlacementPreview, .wirePreview, .logicWirePreview"))) {
        el.remove();
    }
    let bounds;
    if (printSpec) {
        // Start with exact ISO sheet box (0, 0, widthUnits, heightUnits) and expand only if elements sit outside
        const rawBounds = computeTightExportBounds(svgEl, panZoomPair?.origWorld ?? null);
        let minX = 0;
        let minY = 0;
        let maxX = printSpec.widthUnits;
        let maxY = printSpec.heightUnits;
        if (Number.isFinite(rawBounds.x) && Number.isFinite(rawBounds.width) && rawBounds.width > 0) {
            if (rawBounds.x < -20)
                minX = rawBounds.x;
            if (rawBounds.x + rawBounds.width > printSpec.widthUnits + 20) {
                maxX = rawBounds.x + rawBounds.width;
            }
        }
        if (Number.isFinite(rawBounds.y) && Number.isFinite(rawBounds.height) && rawBounds.height > 0) {
            if (rawBounds.y < -20)
                minY = rawBounds.y;
            if (rawBounds.y + rawBounds.height > printSpec.heightUnits + 20) {
                maxY = rawBounds.y + rawBounds.height;
            }
        }
        bounds = {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY,
        };
    }
    else {
        bounds = computeTightExportBounds(svgEl, panZoomPair?.origWorld ?? null);
    }
    for (const rectEl of Array.from(clonedSvg.querySelectorAll("rect"))) {
        if (isOversizedGridBackdropRect(rectEl)) {
            if (printSpec) {
                // Keep printed engineering paper crisp white without screen grid dots
                rectEl.remove();
            }
            else {
                rectEl.setAttribute("x", String(bounds.x));
                rectEl.setAttribute("y", String(bounds.y));
                rectEl.setAttribute("width", String(bounds.width));
                rectEl.setAttribute("height", String(bounds.height));
            }
        }
    }
    clonedSvg.setAttribute("xmlns", SVG_NS);
    clonedSvg.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
    clonedSvg.setAttribute("viewBox", `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`);
    if (printSpec) {
        clonedSvg.setAttribute("width", "100%");
        clonedSvg.setAttribute("height", "100%");
        clonedSvg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    }
    else {
        clonedSvg.setAttribute("width", String(bounds.width));
        clonedSvg.setAttribute("height", String(bounds.height));
    }
    clonedSvg.style.background = backgroundColor;
    if (backgroundColor && backgroundColor !== "transparent") {
        const bgRect = createSvgEl("rect", {
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
            fill: backgroundColor,
        });
        const firstNonDefs = Array.from(clonedSvg.children).find((ch) => ch.tagName.toLowerCase() !== "defs");
        if (firstNonDefs) {
            clonedSvg.insertBefore(bgRect, firstNonDefs);
        }
        else {
            clonedSvg.appendChild(bgRect);
        }
    }
    const serialized = new XMLSerializer().serializeToString(clonedSvg);
    const svgString = printSpec ? serialized : `<?xml version="1.0" encoding="UTF-8"?>\n${serialized}`;
    return {
        svgString,
        width: bounds.width,
        height: bounds.height,
    };
}
function normalizeExportFileName(rawName, ext) {
    const base = (rawName?.trim() || "st841_schematic").replace(/\.(svg|png)$/i, "");
    const clean = base.replace(/[<>:"/\\|?*\x00-\x1F]+/g, "_").trim() || "st841_schematic";
    return `${clean}.${ext}`;
}
export function exportSchematicAsSvg(svgEl, fileName) {
    if (!svgEl)
        return;
    const { svgString } = prepareStandaloneSchematicSvg(svgEl, "#ffffff");
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    triggerBlobDownload(blob, normalizeExportFileName(fileName, "svg"));
}
export function printSchematicSheet(svgEl, sheetFormat = "A3", projectTitle = "Schematic", lang = "uk") {
    if (!svgEl || typeof document === "undefined" || typeof window === "undefined")
        return;
    const formatId = SHEET_FORMATS[sheetFormat] ? sheetFormat : "A3";
    const spec = SHEET_FORMATS[formatId];
    const { svgString } = prepareStandaloneSchematicSvg(svgEl, "#ffffff", spec);
    const safeTitle = projectTitle.trim() || tr("Принципова схема ST841", "ST841 Schematic", lang);
    const docTitle = `${safeTitle} — ${spec.id} (${spec.widthMm}×${spec.heightMm} mm)`;
    const existingFrame = document.getElementById("st841-print-sheet-iframe");
    if (existingFrame) {
        existingFrame.remove();
    }
    const iframe = document.createElement("iframe");
    iframe.id = "st841-print-sheet-iframe";
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText =
        "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;z-index:-1;";
    document.body.appendChild(iframe);
    const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(docTitle)}</title>
  <style>
    @page {
      size: ${spec.widthMm}mm ${spec.heightMm}mm;
      margin: 5mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #ffffff !important;
      overflow: hidden;
    }
    .st841-print-sheet {
      width: 100vw;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #ffffff !important;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .st841-print-sheet svg {
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
      display: block;
      background: #ffffff !important;
    }
  </style>
</head>
<body>
  <div class="st841-print-sheet">${svgString}</div>
</body>
</html>`;
    let cleaned = false;
    let fallbackTimer = 0;
    const cleanup = () => {
        if (cleaned)
            return;
        cleaned = true;
        if (fallbackTimer) {
            window.clearTimeout(fallbackTimer);
        }
        iframe.remove();
    };
    let printed = false;
    const triggerPrint = () => {
        if (printed)
            return;
        const win = iframe.contentWindow;
        if (!win) {
            cleanup();
            return;
        }
        printed = true;
        win.addEventListener("afterprint", cleanup, { once: true });
        fallbackTimer = window.setTimeout(cleanup, 60000);
        window.setTimeout(() => {
            try {
                win.focus();
                win.print();
            }
            catch {
                cleanup();
            }
        }, 60);
    };
    iframe.addEventListener("load", triggerPrint, { once: true });
    const frameDoc = iframe.contentDocument;
    if (frameDoc) {
        frameDoc.open();
        frameDoc.write(html);
        frameDoc.close();
        // Fallback in case synchronous document.write already fired load
        window.setTimeout(triggerPrint, 120);
    }
    else {
        iframe.srcdoc = html;
    }
}
export async function exportSchematicAsPng(svgEl, fileName, backgroundColor = "#ffffff") {
    if (!svgEl || typeof document === "undefined")
        return;
    const { svgString, width, height } = prepareStandaloneSchematicSvg(svgEl, backgroundColor);
    const maxSidePx = 7680;
    const desiredScale = 2;
    const scale = Math.min(desiredScale, maxSidePx / Math.max(1, width), maxSidePx / Math.max(1, height));
    const canvasW = Math.max(1, Math.round(width * scale));
    const canvasH = Math.max(1, Math.round(height * scale));
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
    const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(tr("Не вдалося раструвати SVG схеми у PNG.", "Failed to rasterize schematic SVG to PNG.")));
        image.src = dataUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    if (!ctx)
        return;
    if (backgroundColor && backgroundColor !== "transparent") {
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, canvasW, canvasH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvasW, canvasH);
    const pngBlob = await new Promise((resolve) => {
        canvas.toBlob((b) => resolve(b), "image/png");
    });
    if (!pngBlob)
        return;
    triggerBlobDownload(pngBlob, normalizeExportFileName(fileName, "png"));
}
