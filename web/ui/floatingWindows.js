import { formatEngineering, getAnalogDefinition, isAnalogKind, } from "./analogCircuit.js";
import { parseEngineeringValue } from "./circuitGeometry.js";
import { tr } from "./editorI18n.js";
import { COMPONENT_LIBRARY, EDITABLE_BUILTIN_KINDS, getComponentPins, } from "./logicCircuit.js";
// ============================================================================
// Constants & Shared Helpers
// ============================================================================
const SVG_NS = "http://www.w3.org/2000/svg";
const Z_BASE = 1215;
const Z_MAX = 1239;
const WINDOW_MARGIN = 4;
const STYLE_ELEMENT_ID = "le-floating-windows-styles";
const ADUC_DIGITAL_PINS = (() => {
    const list = [];
    for (let port = 0; port <= 3; port += 1) {
        for (let bit = 0; bit <= 7; bit += 1) {
            list.push(`P${port}.${bit}`);
        }
    }
    return list;
})();
const LA_CHANNEL_COLORS = [
    "#f87171", // D0
    "#fb923c", // D1
    "#facc15", // D2
    "#4ade80", // D3
    "#2dd4bf", // D4
    "#38bdf8", // D5
    "#818cf8", // D6
    "#e879f9", // D7
];
const MODEL_SPEC_KEYS = [
    { key: "forwardVoltage", label: "Vf", unit: "V" },
    { key: "zenerVoltage", label: "Vz", unit: "V" },
    { key: "beta", label: "β", unit: "" },
    { key: "baseEmitterVoltage", label: "Vbe", unit: "V" },
    { key: "thresholdVoltage", label: "Vth", unit: "V" },
    { key: "cutoffVoltage", label: "Vp", unit: "V" },
    { key: "onResistance", label: "RDS(on)", unit: "Ω" },
    { key: "gbwHz", label: "GBW", unit: "Hz" },
    { key: "gainBandwidthHz", label: "GBW", unit: "Hz" },
    { key: "slewRateVPerUs", label: "SR", unit: "V/µs" },
    { key: "outputVoltage", label: "Vout", unit: "V" },
    { key: "maxVoltage", label: "Vmax", unit: "V" },
    { key: "reverseVoltage", label: "Vr", unit: "V" },
    { key: "maxInputVoltage", label: "Vin max", unit: "V" },
    { key: "maxCurrent", label: "Imax", unit: "A" },
    { key: "currentLimit", label: "Ilim", unit: "A" },
    { key: "maxPower", label: "Pmax", unit: "W" },
    { key: "powerRating", label: "P", unit: "W" },
];
function clamp(value, min, max) {
    if (!Number.isFinite(value))
        return min;
    return Math.max(min, Math.min(max, value));
}
function finite(value, fallback) {
    if (value === null || value === undefined || value === "")
        return fallback;
    const num = typeof value === "number" ? value : Number(value);
    return Number.isFinite(num) ? num : fallback;
}
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className)
        node.className = className;
    if (text !== undefined)
        node.textContent = text;
    return node;
}
function div(className, text) {
    return el("div", className, text);
}
function btn(text, className, title) {
    const button = el("button", className, text);
    button.type = "button";
    if (title)
        button.title = title;
    return button;
}
function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
        for (const [k, v] of Object.entries(attrs)) {
            node.setAttribute(k, String(v));
        }
    }
    if (text !== undefined)
        node.textContent = text;
    return node;
}
function formatCompact(value, unit, precision = 3) {
    if (!Number.isFinite(value))
        return "OL";
    const abs = Math.abs(value);
    if (abs === 0)
        return `0.${"0".repeat(Math.max(0, precision - 1))}${unit ? ` ${unit}` : ""}`;
    if (abs >= 1e12)
        return `${(value / 1e12).toPrecision(precision)} T${unit}`;
    if (abs >= 1e9)
        return `${(value / 1e9).toPrecision(precision)} G${unit}`;
    if (abs >= 1e6)
        return `${(value / 1e6).toPrecision(precision)} M${unit}`;
    if (abs >= 1e3)
        return `${(value / 1e3).toPrecision(precision)} k${unit}`;
    if (abs >= 1)
        return `${value.toPrecision(precision)}${unit ? ` ${unit}` : ""}`;
    if (abs >= 1e-3)
        return `${(value * 1e3).toPrecision(precision)} m${unit}`;
    if (abs >= 1e-6)
        return `${(value * 1e6).toPrecision(precision)} µ${unit}`;
    if (abs >= 1e-9)
        return `${(value * 1e9).toPrecision(precision)} n${unit}`;
    if (abs >= 1e-12)
        return `${(value * 1e12).toPrecision(precision)} p${unit}`;
    return `${value.toExponential(2)}${unit ? ` ${unit}` : ""}`;
}
function formatEngSpaced(value, unit) {
    if (!Number.isFinite(value))
        return `—${unit ? ` ${unit}` : ""}`;
    if (value === 0)
        return `0${unit ? ` ${unit}` : ""}`;
    const abs = Math.abs(value);
    const scales = [
        [1e12, "T"],
        [1e9, "G"],
        [1e6, "M"],
        [1e3, "k"],
        [1, ""],
        [1e-3, "m"],
        [1e-6, "µ"],
        [1e-9, "n"],
        [1e-12, "p"],
        [1e-15, "f"],
    ];
    const [scale, prefix] = scales.find(([t]) => abs >= t) ?? [1e-15, "f"];
    const scaled = value / scale;
    const decimals = Math.abs(scaled) >= 100 ? 1 : Math.abs(scaled) >= 10 ? 2 : 3;
    const formatted = Number(scaled.toFixed(decimals)).toString();
    return `${formatted} ${prefix}${unit}`.trim();
}
function formatFreqShort(hz) {
    if (!Number.isFinite(hz) || hz <= 0)
        return "—";
    if (hz >= 1e6)
        return `${Number((hz / 1e6).toPrecision(3))} MHz`;
    if (hz >= 1e3)
        return `${Number((hz / 1e3).toPrecision(3))} kHz`;
    if (hz >= 1)
        return `${Number(hz.toPrecision(3))} Hz`;
    return `${Number((hz * 1e3).toPrecision(3))} mHz`;
}
function formatTimeMs(seconds) {
    if (!Number.isFinite(seconds))
        return "—";
    const abs = Math.abs(seconds);
    if (abs === 0)
        return "0.00 ms";
    if (abs >= 1)
        return `${seconds.toFixed(3)} s`;
    if (abs >= 1e-3)
        return `${(seconds * 1e3).toFixed(2)} ms`;
    if (abs >= 1e-6)
        return `${(seconds * 1e6).toFixed(2)} µs`;
    return `${(seconds * 1e9).toFixed(1)} ns`;
}
function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function serializeStandaloneSvg(svgNode, width, height) {
    const clone = svgNode.cloneNode(true);
    clone.setAttribute("xmlns", SVG_NS);
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
}
export function createTerminalStrip(terminals) {
    const strip = div("leTerminalStrip");
    strip.appendChild(el("span", "leTerminalCaption", tr("Клеми", "Terminals")));
    const updaters = [];
    for (const term of terminals) {
        const jack = div("leTerminalJack");
        jack.dataset.pin = term.pin;
        const ring = el("span", "leTerminalRing");
        ring.style.setProperty("--jack-color", term.color);
        ring.style.borderColor = term.color;
        ring.appendChild(el("span", "leTerminalCore"));
        const labelEl = el("span", "leTerminalLabel", term.label);
        const netEl = el("code", "leTerminalNet", "—");
        jack.append(ring, labelEl, netEl);
        strip.appendChild(jack);
        let lastNet = "—";
        let lastConnected = false;
        const syncJack = () => {
            const raw = term.getNet ? term.getNet() : "";
            const cleaned = typeof raw === "string" ? raw.trim() : "";
            const nextText = cleaned || "—";
            const isConnected = Boolean(cleaned && cleaned !== "—" && cleaned !== "NC");
            if (nextText !== lastNet) {
                lastNet = nextText;
                netEl.textContent = nextText;
            }
            if (isConnected !== lastConnected) {
                lastConnected = isConnected;
                netEl.classList.toggle("connected", isConnected);
            }
        };
        syncJack();
        updaters.push(syncJack);
    }
    return {
        el: strip,
        update() {
            for (const fn of updaters)
                fn();
        },
    };
}
async function copyToClipboard(text) {
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            await navigator.clipboard.writeText(text);
            return true;
        }
    }
    catch {
        // Fall back to execCommand below
    }
    try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.focus();
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        return ok;
    }
    catch {
        return false;
    }
}
function csvEscape(cell) {
    if (/[",\r\n]/.test(cell)) {
        return `"${cell.replace(/"/g, '""')}"`;
    }
    return cell;
}
function safeSetPointerCapture(target, pointerId) {
    try {
        target.setPointerCapture(pointerId);
    }
    catch {
        // Ignore in synthetic events or detached elements
    }
}
function safeReleasePointerCapture(target, pointerId) {
    try {
        if (target.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId);
        }
    }
    catch {
        // Ignore
    }
}
function formatModelSpecs(model) {
    const specs = [];
    const seen = new Set();
    for (const spec of MODEL_SPEC_KEYS) {
        if (seen.has(spec.label))
            continue;
        const raw = model.parameters[spec.key];
        if (typeof raw !== "number" || !Number.isFinite(raw))
            continue;
        seen.add(spec.label);
        const valStr = spec.unit
            ? formatEngSpaced(raw, spec.unit)
            : String(Number(raw.toPrecision(4)));
        specs.push(`${spec.label}=${valStr}`);
        if (specs.length >= 6)
            break;
    }
    return specs;
}
// ============================================================================
// Layered Default Styles (Overridable cleanly by src/style.css)
// ============================================================================
function ensureFloatingWindowStyles() {
    if (typeof document === "undefined" || !document.head)
        return;
    if (document.getElementById(STYLE_ELEMENT_ID))
        return;
    const style = document.createElement("style");
    style.id = STYLE_ELEMENT_ID;
    style.textContent = `
@layer le-float-defaults {
  .leFloatWindow,
  .leFloatWin {
    position: absolute;
    display: flex;
    flex-direction: column;
    background: var(--le-surface-card, #f7f8fa);
    color: var(--le-text, #1f2832);
    border: 1px solid var(--le-border, #aeb6c1);
    border-radius: 6px;
    box-shadow: var(--le-shadow, 0 12px 32px rgba(0, 0, 0, 0.28));
    overflow: hidden;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    font-size: 12px;
    line-height: 1.35;
    box-sizing: border-box;
    overscroll-behavior: contain;
    user-select: none;
  }
  .leFloatWindow *, .leFloatWindow *::before, .leFloatWindow *::after {
    box-sizing: border-box;
  }
  .leFloatWindow.focused {
    border-color: var(--le-accent, #2c7fd4);
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.34), 0 0 0 1px color-mix(in srgb, var(--le-accent, #2c7fd4) 35%, transparent);
  }
  .leFloatWindow.dragging {
    opacity: 0.96;
    cursor: grabbing;
  }
  .leFloatWindow.maximized {
    border-radius: 4px;
  }
  .leFloatWindow.maximized .leFloatHead {
    cursor: default;
  }
  .leFloatWindow.maximized .leFloatResizeGrip {
    display: none;
  }
  .leFloatWindow.minimized {
    height: auto !important;
    min-height: 0 !important;
  }
  .leFloatWindow.minimized .leFloatBody,
  .leFloatWindow.minimized .leFloatResizeGrip {
    display: none;
  }
  .leFloatHead {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    min-height: 28px;
    padding: 0 6px 0 8px;
    background: var(--le-picker-head-bg, #333c47);
    color: var(--le-picker-head-text, #f5f7fa);
    border-bottom: 1px solid var(--le-border, #4b5563);
    cursor: grab;
    touch-action: none;
    flex: 0 0 auto;
  }
  .leFloatWindow.dragging .leFloatHead {
    cursor: grabbing;
  }
  .leFloatBadge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 24px;
    height: 17px;
    padding: 0 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--le-accent, #3b82f6) 80%, #000);
    color: #fff;
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.03em;
    flex: 0 0 auto;
  }
  .leFloatTitle {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11.5px;
    font-weight: 700;
  }
  .leFloatHeadActions,
  .leFloatActions {
    display: flex;
    align-items: center;
    gap: 2px;
    flex: 0 0 auto;
  }
  .leFloatHeadBtn,
  .leFloatBtn {
    width: 20px;
    height: 20px;
    padding: 0;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: inherit;
    font-size: 12px;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
    opacity: 0.85;
  }
  .leFloatBtn.maximize {
    font-size: 11px;
  }
  .leFloatHeadBtn:hover,
  .leFloatBtn:hover {
    background: rgba(255, 255, 255, 0.16);
    opacity: 1;
  }
  .leFloatHeadBtn.close:hover,
  .leFloatBtn.close:hover {
    background: #d94a4a;
    color: #ffffff;
  }
  .leFloatBody {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .leFloatResizeGrip {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 14px;
    height: 14px;
    cursor: nwse-resize;
    touch-action: none;
    z-index: 4;
    background:
      linear-gradient(135deg, transparent 50%, var(--le-text-muted, #8895a5) 50%, var(--le-text-muted, #8895a5) 58%, transparent 58%),
      linear-gradient(135deg, transparent 72%, var(--le-text-muted, #8895a5) 72%, var(--le-text-muted, #8895a5) 80%, transparent 80%);
    opacity: 0.65;
  }
  .leFloatResizeGrip:hover {
    opacity: 1;
  }

  /* Tabbed Component Properties */
  .lePropRoot {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    flex: 1 1 auto;
  }
  .lePropTabs {
    display: flex;
    gap: 2px;
    border-bottom: 1px solid var(--le-border, #aeb6c1);
    padding-bottom: 0;
    flex: 0 0 auto;
  }
  .lePropTab {
    flex: 1 1 auto;
    padding: 5px 8px;
    border: 1px solid transparent;
    border-bottom: 0;
    border-radius: 4px 4px 0 0;
    background: var(--le-surface-2, #e9ecf0);
    color: var(--le-text-muted, #55616e);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    margin-bottom: -1px;
    white-space: nowrap;
  }
  .lePropTab:hover {
    background: var(--le-surface-hover, #dce5f2);
    color: var(--le-text, #1f2832);
  }
  .lePropTab.active {
    background: var(--le-surface-card, #f7f8fa);
    color: var(--le-accent, #2c7fd4);
    border-color: var(--le-border, #aeb6c1);
    border-bottom-color: var(--le-surface-card, #f7f8fa);
    font-weight: 700;
  }
  .lePropPanel {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-height: 0;
    flex: 1 1 auto;
  }
  .lePropPanel.hidden {
    display: none;
  }
  .lePropField {
    display: grid;
    gap: 3px;
  }
  .lePropField label {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--le-text-muted, #586573);
  }
  .lePropField input[type="text"],
  .lePropField input[type="number"],
  .lePropField select {
    width: 100%;
    height: 26px;
    padding: 2px 7px;
    border: 1px solid var(--le-input-border, #aeb6c1);
    border-radius: 4px;
    background: var(--le-input-bg, #ffffff);
    color: var(--le-text, #1f2832);
    font-size: 11.5px;
    user-select: text;
  }
  .lePropField input:focus,
  .lePropField select:focus {
    outline: none;
    border-color: var(--le-accent, #2c7fd4);
  }
  .lePropField input.invalid {
    border-color: var(--le-danger, #d74242);
    background: var(--le-danger-bg, #fff0f0);
  }
  .lePropPresetRow {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 94px;
    gap: 4px;
  }
  .lePropGrid2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .lePropGrid3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .lePropGrid4 {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
  }
  .lePropSliderRow {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
  }
  .lePropSliderRow input[type="range"] {
    width: 100%;
    margin: 0;
    accent-color: var(--le-accent, #2c7fd4);
  }
  .lePropSliderRow code {
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 11px;
    min-width: 48px;
    text-align: right;
  }
  .lePropDivider {
    height: 1px;
    background: var(--le-border-subtle, #d5dae0);
    margin: 2px 0;
  }

  /* Model Selector Tab */
  .leModelSearchRow {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .leModelSearchRow input {
    flex: 1 1 auto;
    height: 26px;
    padding: 2px 7px;
    border: 1px solid var(--le-input-border, #aeb6c1);
    border-radius: 4px;
    background: var(--le-input-bg, #fff);
    color: var(--le-text, #1f2832);
    font-size: 11.5px;
    user-select: text;
  }
  .leModelCount {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 10.5px;
    color: var(--le-text-muted, #607080);
    white-space: nowrap;
  }
  .leModelList {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 260px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    padding-right: 2px;
  }
  .leModelItem {
    display: grid;
    gap: 3px;
    width: 100%;
    padding: 6px 8px;
    border: 1px solid var(--le-border-subtle, #cfd5dc);
    border-radius: 5px;
    background: var(--le-surface, #ffffff);
    color: var(--le-text, #1f2832);
    text-align: left;
    cursor: pointer;
  }
  .leModelItem:hover {
    border-color: var(--le-accent, #2c7fd4);
    background: var(--le-surface-hover, #e8f1fb);
  }
  .leModelItem.active {
    border-color: var(--le-accent, #2c7fd4);
    background: var(--le-accent-soft, rgba(44, 127, 212, 0.14));
  }
  .leModelTop {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .leModelTop strong {
    font-size: 11.5px;
    font-weight: 700;
  }
  .leModelMeta {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 10px;
    color: var(--le-text-muted, #5c6a78);
  }
  .leModelPkg {
    padding: 1px 5px;
    border-radius: 3px;
    background: var(--le-surface-2, #e5e9ef);
    font-family: ui-monospace, Consolas, monospace;
    font-weight: 700;
    color: var(--le-text, #273443);
  }
  .leModelSpecs {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .leModelSpecChip {
    padding: 1px 4px;
    border-radius: 3px;
    background: var(--le-surface-2, #eef1f5);
    font-family: ui-monospace, Consolas, monospace;
    font-size: 10px;
    color: var(--le-text, #25313e);
  }

  /* Live Readout Table */
  .leLiveList {
    display: grid;
    gap: 4px;
  }
  .leLiveRow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 7px;
    border: 1px solid var(--le-border-subtle, #d5dbe3);
    border-radius: 4px;
    background: var(--le-surface, #ffffff);
  }
  .leLiveRow span {
    font-size: 11px;
    color: var(--le-text-muted, #596775);
  }
  .leLiveRow code {
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 11.5px;
    font-weight: 700;
    color: var(--le-text, #1f2832);
  }
  .leLiveRow.danger {
    border-color: var(--le-danger-border, #e59898);
    background: var(--le-danger-bg, #fff0f0);
  }
  .leLiveRow.danger code {
    color: var(--le-danger, #c62828);
  }
  .leLiveRow.accent code {
    color: var(--le-accent, #2c7fd4);
  }

  /* Bench Instruments Common */
  .leBenchPanel {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-height: 0;
    flex: 1 1 auto;
  }
  .leBenchBtn {
    height: 26px;
    padding: 0 8px;
    border: 1px solid var(--le-border, #aeb6c1);
    border-radius: 4px;
    background: var(--le-surface, #eef1f4);
    color: var(--le-text, #1f2832);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .leBenchBtn:hover:not(:disabled) {
    background: var(--le-surface-hover, #dce8f8);
    border-color: var(--le-accent, #2c7fd4);
  }
  .leBenchBtn:disabled {
    opacity: 0.42;
    cursor: default;
  }
  .leBenchBtn.active {
    background: var(--le-accent, #2c7fd4);
    border-color: var(--le-accent-strong, #2368b0);
    color: #ffffff;
  }
  .leBenchBtn.primary {
    background: var(--le-accent, #2c7fd4);
    border-color: var(--le-accent-strong, #2368b0);
    color: #ffffff;
  }
  .leBenchBtn.danger {
    background: var(--le-danger-bg, #fff0f0);
    border-color: var(--le-danger-border, #d89b9b);
    color: var(--le-danger, #c53030);
  }
  .leBenchBtn.tiny {
    height: 21px;
    padding: 0 5px;
    font-size: 10px;
  }
  .leBenchToolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }
  .leBenchBtnGroup {
    display: inline-flex;
    gap: 2px;
  }
  .leQuickChips {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 2px;
  }

  /* 7-Segment Dark-Green LCD */
  .leLcdScreen {
    position: relative;
    padding: 10px 12px;
    border-radius: 5px;
    background: var(--le-instrument-screen, #091811);
    border: 2px solid var(--le-instrument-screen-stroke, #3c5447);
    box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.72);
    color: var(--le-instrument-digits, #47f589);
    font-family: ui-monospace, "Cascadia Code", "Consolas", monospace;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .leLcdScreen.overload {
    color: #ff6b6b;
    border-color: #7c3838;
  }
  .leLcdTopMeta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    opacity: 0.85;
  }
  .leLcdMain {
    font-size: 28px;
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: 0.04em;
    text-align: right;
    text-shadow: 0 0 10px currentColor;
    white-space: nowrap;
  }
  .leLcdMain.dual {
    font-size: 21px;
  }
  .leLcdDualGrid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .leLcdDualCell {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .leLcdDualCell small {
    font-size: 9.5px;
    letter-spacing: 0.05em;
    opacity: 0.78;
  }
  .leLcdSubRow {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px;
    padding-top: 5px;
    border-top: 1px solid rgba(71, 245, 137, 0.22);
    font-size: 11px;
    opacity: 0.92;
  }
  .leLcdChip {
    padding: 2px 6px;
    border-radius: 3px;
    background: rgba(71, 245, 137, 0.12);
    font-size: 11px;
    font-weight: 700;
  }

  /* Dark SVG Plots (Waveform, Bode, DC Sweep, Logic Analyzer) & Print Reverse Mode */
  .lePlotWrap {
    position: relative;
    border: 1px solid #2d3b4c;
    border-radius: 5px;
    background: #0b1118;
    overflow: hidden;
    flex: 1 1 auto;
    min-height: 180px;
  }
  .lePlotWrap.reverseBg {
    background: #ffffff;
    border-color: #94a3b8;
  }
  .lePlotSvg {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 180px;
    touch-action: none;
    cursor: crosshair;
  }
  .lePlotWrap.reverseBg .lePlotSvg,
  .lePlotSvg.reverseBg {
    background: #ffffff;
  }

  /* BNC / Banana Terminal Connection Strip */
  .leTerminalStrip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    padding: 5px 8px;
    border: 1px solid var(--le-border-subtle, #cfd5dc);
    border-radius: 5px;
    background: var(--le-surface-2, #eaeef3);
    flex: 0 0 auto;
  }
  .leTerminalCaption {
    font-size: 9.5px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--le-text-muted, #5c6a78);
    margin-right: 2px;
  }
  .leTerminalJack {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 6px 2px 4px;
    border-radius: 999px;
    background: var(--le-surface-card, #ffffff);
    border: 1px solid var(--le-border-subtle, #cbd2da);
    font-size: 10.5px;
  }
  .leTerminalRing {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 2.5px solid var(--jack-color, #1f2937);
    background: radial-gradient(circle, #0b1118 35%, #cbd5e1 42%, #f8fafc 75%);
    display: inline-grid;
    place-items: center;
    flex: 0 0 auto;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.14);
  }
  .leTerminalCore {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #090d14;
  }
  .leTerminalLabel {
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 10.5px;
    font-weight: 800;
    color: var(--le-text, #1f2832);
  }
  .leTerminalNet {
    padding: 0 4px;
    border-radius: 3px;
    background: var(--le-surface-2, #edf0f4);
    color: var(--le-text-muted, #64748b);
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 9.5px;
    font-weight: 700;
  }
  .leTerminalNet.connected {
    background: color-mix(in srgb, var(--le-accent, #2c7fd4) 16%, transparent);
    color: var(--le-accent, #2c7fd4);
  }

  .leWavePreviewSvg {
    display: block;
    width: 100%;
    height: 82px;
    border-radius: 5px;
    background: #081210;
    border: 1px solid #2c473d;
  }
  .lePlotReadouts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 4px 7px;
    border: 1px solid var(--le-border-subtle, #cfd5dc);
    border-radius: 4px;
    background: var(--le-surface-2, #eef1f4);
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 11px;
  }
  .lePlotBadge {
    padding: 2px 6px;
    border-radius: 3px;
    background: var(--le-surface-card, #ffffff);
    border: 1px solid var(--le-border-subtle, #cfd5dc);
    font-family: ui-monospace, Consolas, monospace;
    font-size: 10.5px;
    font-weight: 700;
  }
  .lePlotBadge.cutoff {
    color: var(--le-accent, #2c7fd4);
    border-color: var(--le-accent-border, #7fb1e6);
  }
  .lePlotControls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
    gap: 5px;
  }

  /* Netlist & BOM */
  .leCodeBox {
    width: 100%;
    flex: 1 1 auto;
    min-height: 220px;
    padding: 8px;
    border: 1px solid var(--le-input-border, #aeb6c1);
    border-radius: 4px;
    background: var(--le-input-bg, #ffffff);
    color: var(--le-text, #1f2832);
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-size: 11px;
    line-height: 1.45;
    resize: none;
    user-select: text;
    white-space: pre;
    overflow: auto;
  }
  .leBomWrap {
    flex: 1 1 auto;
    min-height: 180px;
    overflow: auto;
    border: 1px solid var(--le-border, #aeb6c1);
    border-radius: 4px;
    background: var(--le-surface, #ffffff);
  }
  .leBomTable {
    width: 100%;
    border-collapse: collapse;
    font-size: 11px;
  }
  .leBomTable th,
  .leBomTable td {
    padding: 4px 7px;
    border-bottom: 1px solid var(--le-border-subtle, #d5dae0);
    text-align: left;
  }
  .leBomTable th {
    position: sticky;
    top: 0;
    background: var(--le-surface-2, #e9edf2);
    font-weight: 700;
    z-index: 1;
  }
  .leBomTable td.num, .leBomTable th.num {
    text-align: right;
    font-family: ui-monospace, Consolas, monospace;
  }
  .leBomTable td.mono {
    font-family: ui-monospace, Consolas, monospace;
  }
}
`;
    document.head.appendChild(style);
}
export function createFloatingWindowManager(hostContainer) {
    ensureFloatingWindowStyles();
    const windows = new Map();
    let nextZ = Z_BASE;
    let cascadeIndex = 0;
    let destroyed = false;
    const getHostBounds = () => {
        const w = hostContainer.clientWidth || window.innerWidth || 1024;
        const h = hostContainer.clientHeight || window.innerHeight || 720;
        return { width: Math.max(240, w), height: Math.max(200, h) };
    };
    const updateFocusedStyles = () => {
        let topEntry = null;
        for (const entry of windows.values()) {
            if (!topEntry || entry.zIndex > topEntry.zIndex) {
                topEntry = entry;
            }
        }
        for (const entry of windows.values()) {
            entry.el.classList.toggle("focused", entry === topEntry);
        }
    };
    const compactZIndices = () => {
        const sorted = Array.from(windows.values()).sort((a, b) => a.zIndex - b.zIndex);
        let z = Z_BASE;
        for (const entry of sorted) {
            entry.zIndex = Math.min(Z_MAX, z);
            entry.el.style.zIndex = String(entry.zIndex);
            z += 1;
        }
        nextZ = Math.min(Z_MAX, z);
    };
    const bringToFront = (entry) => {
        if (entry.closed)
            return;
        if (nextZ > Z_MAX) {
            compactZIndices();
        }
        if (nextZ > Z_MAX) {
            // More simultaneous windows than Z_MAX - Z_BASE; push this one to Z_MAX
            for (const other of windows.values()) {
                if (other !== entry && other.zIndex >= Z_MAX) {
                    other.zIndex = Z_MAX - 1;
                    other.el.style.zIndex = String(other.zIndex);
                }
            }
            entry.zIndex = Z_MAX;
        }
        else {
            entry.zIndex = nextZ;
            nextZ += 1;
        }
        entry.el.style.zIndex = String(entry.zIndex);
        updateFocusedStyles();
        entry.onFocus?.();
    };
    const clampEntryToBounds = (entry) => {
        const host = getHostBounds();
        if (entry.maximized && !entry.minimized) {
            entry.left = WINDOW_MARGIN;
            entry.top = WINDOW_MARGIN;
            entry.width = Math.max(entry.minWidth, host.width - WINDOW_MARGIN * 2);
            entry.height = Math.max(entry.minHeight, host.height - WINDOW_MARGIN * 2);
            entry.el.style.left = `${Math.round(entry.left)}px`;
            entry.el.style.top = `${Math.round(entry.top)}px`;
            entry.el.style.width = `${Math.round(entry.width)}px`;
            entry.el.style.height = `${Math.round(entry.height)}px`;
            entry.el.style.maxHeight = "";
            return;
        }
        const measuredWidth = entry.el.offsetWidth || entry.width;
        const measuredHeight = entry.minimized ? 28 : (entry.el.offsetHeight || entry.height || 260);
        const maxW = Math.max(entry.minWidth, Math.min(entry.maxWidth, host.width - WINDOW_MARGIN * 2));
        const maxH = Math.max(entry.minHeight, Math.min(entry.maxHeight, host.height - WINDOW_MARGIN * 2));
        if (entry.width > maxW) {
            entry.width = maxW;
            entry.el.style.width = `${Math.round(entry.width)}px`;
        }
        if (!entry.minimized && entry.height !== null && entry.height > maxH) {
            entry.height = maxH;
            entry.el.style.height = `${Math.round(entry.height)}px`;
        }
        const effW = Math.min(measuredWidth, host.width - WINDOW_MARGIN * 2);
        const effH = Math.min(measuredHeight, host.height - WINDOW_MARGIN * 2);
        const maxLeft = Math.max(WINDOW_MARGIN, host.width - effW - WINDOW_MARGIN);
        const maxTop = Math.max(WINDOW_MARGIN, host.height - effH - WINDOW_MARGIN);
        entry.left = clamp(entry.left, WINDOW_MARGIN, maxLeft);
        entry.top = clamp(entry.top, WINDOW_MARGIN, maxTop);
        entry.el.style.left = `${Math.round(entry.left)}px`;
        entry.el.style.top = `${Math.round(entry.top)}px`;
    };
    const closeEntry = (entry) => {
        if (entry.closed)
            return false;
        entry.closed = true;
        windows.delete(entry.id);
        entry.el.remove();
        updateFocusedStyles();
        try {
            entry.onClose?.();
        }
        catch {
            // Protect caller from teardown errors
        }
        return true;
    };
    const openWindow = (spec) => {
        if (destroyed) {
            throw new Error("FloatingWindowManager has been destroyed");
        }
        const existing = windows.get(spec.id);
        if (existing && !existing.closed) {
            existing.handle.setMinimized(false);
            existing.handle.setTitle(spec.title, spec.badge ?? spec.icon);
            if (spec.content && spec.content !== existing.body.firstElementChild) {
                existing.handle.setContent(spec.content);
            }
            if (spec.onUpdate !== undefined)
                existing.onUpdate = spec.onUpdate;
            if (spec.onClose !== undefined)
                existing.onClose = spec.onClose;
            if (spec.onFocus !== undefined)
                existing.onFocus = spec.onFocus;
            if (spec.left !== undefined && spec.top !== undefined) {
                existing.handle.setPosition(spec.left, spec.top);
            }
            bringToFront(existing);
            clampEntryToBounds(existing);
            return existing.handle;
        }
        const host = getHostBounds();
        const minWidth = Math.max(200, spec.minWidth ?? 240);
        const minHeight = Math.max(120, spec.minHeight ?? 150);
        const maxWidth = spec.maxWidth ?? Infinity;
        const maxHeight = spec.maxHeight ?? Infinity;
        const width = clamp(spec.width ?? 340, minWidth, Math.min(maxWidth, host.width - WINDOW_MARGIN * 2));
        const height = spec.height !== undefined
            ? clamp(spec.height, minHeight, Math.min(maxHeight, host.height - WINDOW_MARGIN * 2))
            : null;
        const isResizable = spec.resizable === true;
        const cascadeStep = cascadeIndex % 6;
        cascadeIndex += 1;
        const defaultLeft = Math.max(WINDOW_MARGIN + 12, host.width - width - 20 - cascadeStep * 28);
        const defaultTop = 64 + cascadeStep * 28;
        const initialLeft = spec.left ?? defaultLeft;
        const initialTop = spec.top ?? defaultTop;
        const winEl = div();
        winEl.className = spec.className ? `leFloatWin leFloatWindow ${spec.className}` : "leFloatWin leFloatWindow";
        winEl.dataset.floatId = spec.id;
        winEl.style.width = `${Math.round(width)}px`;
        if (height !== null) {
            winEl.style.height = `${Math.round(height)}px`;
        }
        else {
            winEl.style.maxHeight = `${Math.round(Math.max(220, host.height - 96))}px`;
        }
        const head = div("leFloatHead");
        const badgeText = spec.badge ?? spec.icon ?? "";
        const badgeEl = el("span", "leFloatBadge", badgeText);
        if (!badgeText)
            badgeEl.style.display = "none";
        const titleEl = el("span", "leFloatTitle", spec.title);
        const actions = div("leFloatHeadActions leFloatActions");
        const minBtn = btn("—", "leFloatHeadBtn leFloatBtn minimize", tr("Згорнути / Розгорнути", "Minimize / Restore"));
        if (spec.minimizable === false)
            minBtn.style.display = "none";
        const maxBtn = isResizable
            ? btn("□", "leFloatHeadBtn leFloatBtn maximize", tr("Розгорнути на весь екран", "Maximize"))
            : null;
        const closeBtn = btn("✕", "leFloatHeadBtn leFloatBtn close", tr("Закрити", "Close"));
        if (maxBtn) {
            actions.append(minBtn, maxBtn, closeBtn);
        }
        else {
            actions.append(minBtn, closeBtn);
        }
        head.append(badgeEl, titleEl, actions);
        const body = div("leFloatBody");
        body.appendChild(spec.content);
        const grip = isResizable ? div("leFloatResizeGrip") : null;
        if (grip) {
            grip.title = tr("Змінити розмір", "Resize");
        }
        winEl.append(head, body);
        if (grip)
            winEl.appendChild(grip);
        const entry = {
            id: spec.id,
            el: winEl,
            head,
            badgeEl,
            titleEl,
            minBtn,
            maxBtn,
            body,
            grip,
            zIndex: Z_BASE,
            left: initialLeft,
            top: initialTop,
            width,
            height,
            minWidth,
            minHeight,
            maxWidth,
            maxHeight,
            resizable: isResizable,
            minimized: false,
            maximized: false,
            restoreBounds: null,
            closed: false,
            onUpdate: spec.onUpdate,
            onClose: spec.onClose,
            onFocus: spec.onFocus,
            handle: null,
        };
        const handle = {
            get id() {
                return entry.id;
            },
            get element() {
                return entry.el;
            },
            get body() {
                return entry.body;
            },
            focus() {
                bringToFront(entry);
            },
            close() {
                closeEntry(entry);
            },
            isMinimized() {
                return entry.minimized;
            },
            setMinimized(minimized) {
                if (minimized && entry.maximized) {
                    handle.setMaximized(false);
                }
                entry.minimized = minimized;
                entry.el.classList.toggle("minimized", minimized);
                entry.minBtn.textContent = minimized ? "▢" : "—";
                clampEntryToBounds(entry);
            },
            isMaximized() {
                return entry.maximized;
            },
            setMaximized(maximized) {
                if (!entry.resizable && maximized)
                    return;
                if (maximized === entry.maximized) {
                    if (maximized)
                        clampEntryToBounds(entry);
                    return;
                }
                if (maximized) {
                    if (entry.minimized) {
                        entry.minimized = false;
                        entry.el.classList.remove("minimized");
                        entry.minBtn.textContent = "—";
                    }
                    entry.restoreBounds = {
                        left: entry.left,
                        top: entry.top,
                        width: entry.width,
                        height: entry.height,
                    };
                    entry.maximized = true;
                    entry.el.classList.add("maximized");
                    if (entry.maxBtn) {
                        entry.maxBtn.textContent = "❐";
                        entry.maxBtn.title = tr("Відновити розмір", "Restore");
                    }
                    bringToFront(entry);
                    clampEntryToBounds(entry);
                    handle.update();
                }
                else {
                    entry.maximized = false;
                    entry.el.classList.remove("maximized");
                    if (entry.maxBtn) {
                        entry.maxBtn.textContent = "□";
                        entry.maxBtn.title = tr("Розгорнути на весь екран", "Maximize");
                    }
                    if (entry.restoreBounds) {
                        entry.left = entry.restoreBounds.left;
                        entry.top = entry.restoreBounds.top;
                        entry.width = entry.restoreBounds.width;
                        entry.height = entry.restoreBounds.height;
                        entry.restoreBounds = null;
                    }
                    entry.el.style.width = `${Math.round(entry.width)}px`;
                    if (entry.height !== null) {
                        entry.el.style.height = `${Math.round(entry.height)}px`;
                        entry.el.style.maxHeight = "";
                    }
                    else {
                        entry.el.style.height = "";
                        const curHost = getHostBounds();
                        entry.el.style.maxHeight = `${Math.round(Math.max(220, curHost.height - 96))}px`;
                    }
                    clampEntryToBounds(entry);
                    handle.update();
                }
            },
            setTitle(title, badge) {
                entry.titleEl.textContent = title;
                if (badge !== undefined) {
                    entry.badgeEl.textContent = badge;
                    entry.badgeEl.style.display = badge ? "" : "none";
                }
            },
            setPosition(left, top) {
                if (entry.maximized) {
                    handle.setMaximized(false);
                }
                entry.left = left;
                entry.top = top;
                clampEntryToBounds(entry);
            },
            setSize(nextWidth, nextHeight) {
                if (entry.maximized) {
                    entry.maximized = false;
                    entry.el.classList.remove("maximized");
                    entry.restoreBounds = null;
                    if (entry.maxBtn) {
                        entry.maxBtn.textContent = "□";
                        entry.maxBtn.title = tr("Розгорнути на весь екран", "Maximize");
                    }
                }
                const curHost = getHostBounds();
                const effMaxW = Math.min(entry.maxWidth, curHost.width - WINDOW_MARGIN * 2);
                const effMaxH = Math.min(entry.maxHeight, curHost.height - WINDOW_MARGIN * 2);
                entry.width = clamp(nextWidth, entry.minWidth, Math.max(entry.minWidth, effMaxW));
                entry.el.style.width = `${Math.round(entry.width)}px`;
                if (nextHeight !== undefined) {
                    entry.height = clamp(nextHeight, entry.minHeight, Math.max(entry.minHeight, effMaxH));
                    entry.el.style.height = `${Math.round(entry.height)}px`;
                    entry.el.style.maxHeight = "";
                }
                clampEntryToBounds(entry);
            },
            setContent(content) {
                entry.body.replaceChildren(content);
            },
            setOnUpdate(callback) {
                entry.onUpdate = callback;
            },
            update() {
                if (entry.closed)
                    return;
                try {
                    entry.onUpdate?.();
                }
                catch {
                    // Keep tick loop resilient
                }
            },
        };
        entry.handle = handle;
        // Event isolation so floating windows never pan/zoom canvas or leak scroll
        winEl.addEventListener("pointerdown", (event) => {
            bringToFront(entry);
            event.stopPropagation();
        });
        winEl.addEventListener("mousedown", (event) => {
            event.stopPropagation();
        });
        winEl.addEventListener("wheel", (event) => {
            event.stopPropagation();
        }, { passive: true });
        winEl.addEventListener("contextmenu", (event) => {
            event.stopPropagation();
        });
        winEl.addEventListener("dblclick", (event) => {
            event.stopPropagation();
        });
        winEl.addEventListener("keydown", (event) => {
            if (event.key === "Escape")
                return;
            const target = event.target;
            if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
                event.stopPropagation();
            }
        });
        // Titlebar controls
        minBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
        maxBtn?.addEventListener("pointerdown", (e) => e.stopPropagation());
        closeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
        minBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            handle.setMinimized(!entry.minimized);
        });
        maxBtn?.addEventListener("click", (e) => {
            e.stopPropagation();
            handle.setMaximized(!entry.maximized);
        });
        closeBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            handle.close();
        });
        head.addEventListener("dblclick", (e) => {
            if (e.target?.closest("button"))
                return;
            if (entry.resizable) {
                handle.setMaximized(!entry.maximized);
            }
            else if (spec.minimizable !== false) {
                handle.setMinimized(!entry.minimized);
            }
        });
        // Titlebar pointer-capture dragging
        let dragState = null;
        head.addEventListener("pointerdown", (event) => {
            if (event.button !== 0 || entry.maximized)
                return;
            if (event.target?.closest("button"))
                return;
            bringToFront(entry);
            event.preventDefault();
            event.stopPropagation();
            dragState = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                originLeft: entry.left,
                originTop: entry.top,
            };
            winEl.classList.add("dragging");
            safeSetPointerCapture(head, event.pointerId);
        });
        head.addEventListener("pointermove", (event) => {
            if (!dragState || event.pointerId !== dragState.pointerId)
                return;
            entry.left = dragState.originLeft + (event.clientX - dragState.startX);
            entry.top = dragState.originTop + (event.clientY - dragState.startY);
            clampEntryToBounds(entry);
        });
        const endDrag = (event) => {
            if (!dragState || event.pointerId !== dragState.pointerId)
                return;
            safeReleasePointerCapture(head, event.pointerId);
            dragState = null;
            winEl.classList.remove("dragging");
        };
        head.addEventListener("pointerup", endDrag);
        head.addEventListener("pointercancel", endDrag);
        // Bottom-right resize grip
        if (grip) {
            let resizeState = null;
            grip.addEventListener("pointerdown", (event) => {
                if (event.button !== 0)
                    return;
                bringToFront(entry);
                event.preventDefault();
                event.stopPropagation();
                resizeState = {
                    pointerId: event.pointerId,
                    startX: event.clientX,
                    startY: event.clientY,
                    originW: winEl.offsetWidth || entry.width,
                    originH: winEl.offsetHeight || entry.height || 300,
                };
                safeSetPointerCapture(grip, event.pointerId);
            });
            grip.addEventListener("pointermove", (event) => {
                if (!resizeState || event.pointerId !== resizeState.pointerId)
                    return;
                const currentHost = getHostBounds();
                const maxRightW = Math.max(entry.minWidth, currentHost.width - entry.left - WINDOW_MARGIN);
                const maxBottomH = Math.max(entry.minHeight, currentHost.height - entry.top - WINDOW_MARGIN);
                entry.width = clamp(resizeState.originW + (event.clientX - resizeState.startX), entry.minWidth, Math.min(entry.maxWidth, maxRightW));
                entry.height = clamp(resizeState.originH + (event.clientY - resizeState.startY), entry.minHeight, Math.min(entry.maxHeight, maxBottomH));
                winEl.style.width = `${Math.round(entry.width)}px`;
                winEl.style.height = `${Math.round(entry.height)}px`;
                winEl.style.maxHeight = "";
            });
            const endResize = (event) => {
                if (!resizeState || event.pointerId !== resizeState.pointerId)
                    return;
                safeReleasePointerCapture(grip, event.pointerId);
                resizeState = null;
                entry.onUpdate?.();
            };
            grip.addEventListener("pointerup", endResize);
            grip.addEventListener("pointercancel", endResize);
        }
        windows.set(entry.id, entry);
        hostContainer.appendChild(winEl);
        bringToFront(entry);
        clampEntryToBounds(entry);
        return handle;
    };
    const clampAllToBounds = () => {
        for (const entry of windows.values()) {
            clampEntryToBounds(entry);
        }
    };
    const cascadeWindows = () => {
        const openEntries = Array.from(windows.values())
            .filter((e) => !e.closed && !e.minimized)
            .sort((a, b) => a.zIndex - b.zIndex);
        if (!openEntries.length)
            return;
        const baseLeft = WINDOW_MARGIN + 16;
        const baseTop = WINDOW_MARGIN + 16;
        openEntries.forEach((entry, i) => {
            if (entry.maximized) {
                entry.handle.setMaximized(false);
            }
            entry.left = baseLeft + 28 * i;
            entry.top = baseTop + 30 * i;
            clampEntryToBounds(entry);
            bringToFront(entry);
        });
    };
    const tileWindows = () => {
        const openEntries = Array.from(windows.values())
            .filter((e) => !e.closed && !e.minimized)
            .sort((a, b) => a.zIndex - b.zIndex);
        const n = openEntries.length;
        if (!n)
            return;
        const host = getHostBounds();
        const gap = 6;
        const pad = WINDOW_MARGIN;
        const cols = n === 1
            ? 1
            : n === 2
                ? 2
                : n === 3
                    ? (host.width >= 760 ? 3 : 2)
                    : n === 4
                        ? 2
                        : Math.ceil(Math.sqrt(n));
        const rows = Math.ceil(n / cols);
        const totalW = Math.max(240, host.width - pad * 2);
        const totalH = Math.max(200, host.height - pad * 2);
        const cellW = Math.max(160, Math.floor((totalW - gap * (cols - 1)) / cols));
        const cellH = Math.max(110, Math.floor((totalH - gap * (rows - 1)) / rows));
        openEntries.forEach((entry, idx) => {
            if (entry.maximized) {
                entry.maximized = false;
                entry.el.classList.remove("maximized");
                entry.restoreBounds = null;
                if (entry.maxBtn) {
                    entry.maxBtn.textContent = "□";
                    entry.maxBtn.title = tr("Розгорнути на весь екран", "Maximize");
                }
            }
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            entry.left = pad + col * (cellW + gap);
            entry.top = pad + row * (cellH + gap);
            const nextW = entry.resizable
                ? clamp(cellW, Math.min(entry.minWidth, cellW), Math.min(entry.maxWidth, cellW))
                : Math.min(entry.width, cellW);
            entry.width = nextW;
            entry.el.style.width = `${Math.round(nextW)}px`;
            if (entry.resizable) {
                const nextH = clamp(cellH, Math.min(entry.minHeight, cellH), Math.min(entry.maxHeight, cellH));
                entry.height = nextH;
                entry.el.style.height = `${Math.round(nextH)}px`;
                entry.el.style.maxHeight = "";
            }
            else {
                entry.el.style.maxHeight = `${Math.round(cellH)}px`;
            }
            entry.el.style.left = `${Math.round(entry.left)}px`;
            entry.el.style.top = `${Math.round(entry.top)}px`;
            entry.handle.update();
        });
    };
    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
            clampAllToBounds();
        });
        resizeObserver.observe(hostContainer);
    }
    const onWindowResize = () => clampAllToBounds();
    window.addEventListener("resize", onWindowResize);
    return {
        openWindow,
        getWindow(id) {
            return windows.get(id)?.handle;
        },
        listWindows() {
            return Array.from(windows.values())
                .sort((a, b) => a.zIndex - b.zIndex)
                .map((e) => e.handle);
        },
        closeWindow(id) {
            const entry = windows.get(id);
            return entry ? closeEntry(entry) : false;
        },
        closeTopWindow() {
            let topEntry = null;
            for (const entry of windows.values()) {
                if (!topEntry || entry.zIndex > topEntry.zIndex) {
                    topEntry = entry;
                }
            }
            return topEntry ? closeEntry(topEntry) : false;
        },
        hasOpenWindows() {
            return windows.size > 0;
        },
        closeAll() {
            for (const entry of Array.from(windows.values())) {
                closeEntry(entry);
            }
        },
        updateAll() {
            for (const entry of windows.values()) {
                if (!entry.minimized) {
                    entry.handle.update();
                }
            }
        },
        clampAllToBounds,
        cascadeWindows,
        tileWindows,
        destroy() {
            destroyed = true;
            for (const entry of Array.from(windows.values())) {
                closeEntry(entry);
            }
            resizeObserver?.disconnect();
            resizeObserver = null;
            window.removeEventListener("resize", onWindowResize);
        },
    };
}
function createEngField(label, initialValue, options, onCommit) {
    const wrap = div("lePropField");
    const labelEl = el("label", undefined, `${label}${options.unit ? `, ${options.unit}` : ""}`);
    const input = el("input");
    input.type = "text";
    input.value = formatEngineering(initialValue, options.unit ?? "");
    const errorEl = div("logicFieldError hidden");
    let select = null;
    const syncSelect = (val) => {
        if (!select || !options.presets?.length)
            return;
        let matched = "";
        for (const preset of options.presets) {
            if (Math.abs(preset - val) <= Math.max(1e-15, Math.abs(val) * 1e-9)) {
                matched = String(preset);
                break;
            }
        }
        select.value = matched;
    };
    const validate = () => {
        const rawText = input.value.trim();
        // If field expects fraction percentage (0..1) and user enters plain 1..99 without %, convert cleanly
        let textToParse = rawText;
        if (options.percentFraction && /^[+-]?\d+(?:[.,]\d+)?$/.test(rawText)) {
            const num = Number(rawText.replace(",", "."));
            if (Number.isFinite(num) && num > 1 && num <= 100) {
                textToParse = `${rawText}%`;
            }
        }
        const parsed = parseEngineeringValue(textToParse, {
            min: options.min,
            max: options.max,
            unit: options.unit,
            allowZero: options.allowZero,
            allowNegative: options.allowNegative,
        });
        if (parsed.value === null || parsed.error) {
            input.classList.add("invalid");
            errorEl.textContent = parsed.error ?? tr("Некоректне значення", "Invalid value");
            errorEl.classList.remove("hidden");
            return null;
        }
        input.classList.remove("invalid");
        errorEl.textContent = "";
        errorEl.classList.add("hidden");
        return parsed.value;
    };
    const commit = () => {
        const next = validate();
        if (next === null)
            return;
        input.value = formatEngineering(next, options.unit ?? "");
        syncSelect(next);
        onCommit(next);
    };
    input.addEventListener("input", () => {
        input.classList.remove("invalid");
        errorEl.classList.add("hidden");
    });
    input.addEventListener("change", commit);
    input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            commit();
        }
    });
    if (options.presets?.length) {
        const row = div("lePropPresetRow");
        select = el("select");
        const placeholder = el("option", undefined, tr("Номінал…", "Preset…"));
        placeholder.value = "";
        select.appendChild(placeholder);
        for (const preset of options.presets) {
            const opt = el("option", undefined, formatEngineering(preset, options.unit ?? ""));
            opt.value = String(preset);
            select.appendChild(opt);
        }
        syncSelect(initialValue);
        select.addEventListener("change", () => {
            if (!select?.value)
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
    return {
        wrap,
        input,
        select,
        setValue(next) {
            input.classList.remove("invalid");
            errorEl.classList.add("hidden");
            input.value = formatEngineering(next, options.unit ?? "");
            syncSelect(next);
        },
        validate,
    };
}
function getPropertySliderSpec(kind) {
    switch (kind) {
        case "A_POTENTIOMETER":
            return { key: "position", label: tr("Повзунок", "Wiper"), min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%` };
        case "A_VDC":
            return { key: "voltage", label: tr("Напруга DC", "DC Voltage"), min: -24, max: 24, step: 0.1, format: (v) => `${v.toFixed(1)} ${tr("В", "V")}` };
        case "A_LDR":
        case "A_SOLAR_CELL":
        case "A_PHOTODIODE":
        case "A_PHOTOTRANSISTOR":
        case "A_PHOTO_DARLINGTON":
            return { key: "illumination", label: tr("Освітленість", "Illumination"), min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%` };
        case "A_NTC":
        case "A_PTC":
            return { key: "temperatureC", label: tr("Температура", "Temperature"), min: -40, max: 150, step: 1, format: (v) => `${Math.round(v)} °C` };
        case "A_PULSE_VOLTAGE_SOURCE":
        case "A_FUNCTION_GEN":
            return { key: "dutyCycle", label: tr("Заповнення PWM", "PWM Duty"), min: 0.01, max: 0.99, step: 0.01, format: (v) => `${Math.round(v * 100)}%` };
        default:
            return null;
    }
}
function defaultLiveReadouts(component, callbacks) {
    const items = [];
    const kind = component.kind;
    const evaluation = callbacks.getEvaluation?.();
    if (kind === "A_ADUC_ADC_IN") {
        const voltage = finite(component.state.measuredVoltage, 0);
        const code = clamp(Math.round(finite(component.state.adcCode, 0)), 0, 4095);
        const vref = finite(component.state.vrefVoltage, callbacks.getAdcVref?.() ?? 2.5);
        const outOfRange = component.state.outOfRange === true;
        items.push({ label: "Канал", value: `AIN${clamp(Math.round(finite(component.props.channel, 0)), 0, 7)}` });
        items.push({ label: "Напруга U", value: formatCompact(voltage, "V"), danger: outOfRange, accent: !outOfRange });
        items.push({ label: "Код АЦП (HEX)", value: `0x${code.toString(16).toUpperCase().padStart(3, "0")}`, danger: outOfRange });
        items.push({ label: "Код АЦП (DEC)", value: `${code} / 4095`, danger: outOfRange });
        items.push({ label: "Vref", value: `${vref.toFixed(2)} V` });
        if (outOfRange)
            items.push({ label: "Статус", value: "ПОЗА МЕЖАМИ", danger: true });
        return items;
    }
    if (kind === "ADUC_IN" || kind === "ADUC_OUT") {
        const pinName = String(component.props.pin ?? (kind === "ADUC_IN" ? "P3.2" : "P1.0"));
        const cVal = evaluation?.pinValues.get(`${component.id}:${kind === "ADUC_IN" ? "in" : "out"}`) ?? "Z";
        const bVal = callbacks.readBoardPin?.(pinName);
        items.push({ label: "Контакт МК", value: pinName, accent: true });
        items.push({ label: "Рівень у схемі", value: String(cVal), danger: cVal === "X" });
        if (bVal !== undefined) {
            items.push({ label: "Рівень на стенді", value: String(bVal), danger: bVal === "X" });
        }
        return items;
    }
    if (isAnalogKind(kind) || kind.startsWith("A_")) {
        const pins = getComponentPins(component, callbacks.project);
        if (evaluation?.analogPinVoltages && pins.length >= 2) {
            const v0 = evaluation.analogPinVoltages.get(`${component.id}:${pins[0].id}`);
            const v1 = evaluation.analogPinVoltages.get(`${component.id}:${pins[1].id}`);
            if (v0 !== undefined && v1 !== undefined) {
                items.push({ label: `Напруга (${pins[0].label}−${pins[1].label})`, value: formatCompact(v0 - v1, "V"), accent: true });
            }
        }
        const current = evaluation?.analogComponentCurrents?.get(component.id);
        if (current !== undefined && Number.isFinite(current)) {
            items.push({ label: "Струм I", value: formatCompact(current, "A") });
        }
        const power = evaluation?.analogComponentPowers?.get(component.id);
        if (power !== undefined && Number.isFinite(power)) {
            items.push({ label: "Потужність P", value: formatCompact(power, "W") });
        }
        if (kind === "A_VOLTMETER") {
            items.push({ label: "Показ", value: formatCompact(finite(component.state.displayValue, 0), "V"), accent: true });
        }
        else if (kind === "A_AMMETER") {
            items.push({ label: "Показ", value: formatCompact(finite(component.state.displayValue, 0), "A"), accent: true });
        }
        else if (kind === "A_FREQUENCY_METER") {
            items.push({ label: "Частота", value: formatFreqShort(finite(component.state.frequencyHz, 0)), accent: true });
        }
        else if (kind === "A_MULTIMETER") {
            const mode = String(component.props.mode ?? "V");
            const unit = mode === "A" ? "A" : mode === "Ohm" ? "Ω" : mode === "dB" ? "dB" : "V";
            const val = finite(component.state.displayValue, Number.NaN);
            items.push({ label: `XMM (${mode})`, value: Number.isFinite(val) ? formatCompact(val, unit) : "OL", accent: true });
        }
        else if (kind === "A_WATTMETER") {
            items.push({ label: "Активна P", value: formatCompact(finite(component.state.activePower, 0), "W"), accent: true });
            items.push({ label: "PF (cos φ)", value: finite(component.state.powerFactor, 1).toFixed(3) });
        }
        else if (kind === "A_FUNCTION_GEN") {
            items.push({ label: "Вихід V_out", value: formatCompact(finite(component.state.outputVoltage ?? component.state.lastVoltage, 0), "V"), accent: true });
        }
        else if (kind === "A_OSCILLOSCOPE_2CH") {
            items.push({ label: "Канал A", value: formatCompact(finite(component.state.lastA, 0), "V") });
            items.push({ label: "Канал B", value: formatCompact(finite(component.state.lastB, 0), "V") });
        }
        else if (kind === "A_DC_MOTOR" || kind === "A_DC_FAN") {
            items.push({ label: "Оберти", value: `${Math.round(finite(component.state.speedRpm, 0))} об/хв`, accent: true });
            items.push({ label: "Момент", value: formatCompact(finite(component.state.torqueNm, 0), "Н·м") });
        }
        else if (kind === "A_HEATER") {
            items.push({
                label: "Температура",
                value: `${finite(component.state.temperatureC, 25).toFixed(1)} °C`,
                danger: component.state.overTemperature === true,
            });
        }
        else if (kind === "A_FUSE") {
            const blown = component.state.blown === true;
            items.push({ label: "Стан", value: blown ? "ПЕРЕГОРІВ" : "Справний", danger: blown });
        }
        else if (kind === "A_RELAY" || kind === "A_RELAY_SPDT") {
            items.push({ label: "Контакти", value: component.state.energized === true ? "Замкнено (NO)" : "Спокій (NC)" });
        }
        else if (kind === "A_TIMER_555") {
            items.push({ label: "OUT (3)", value: component.state.outputHigh === true ? "HIGH" : "LOW", accent: true });
        }
        if (evaluation?.analogPinVoltages && pins.length > 0 && pins.length <= 8) {
            for (const pin of pins) {
                const v = evaluation.analogPinVoltages.get(`${component.id}:${pin.id}`);
                if (v !== undefined && Number.isFinite(v)) {
                    items.push({ label: `Вузол ${pin.label || pin.id}`, value: formatCompact(v, "V") });
                }
            }
        }
        return items;
    }
    // Digital component readouts
    const pins = getComponentPins(component, callbacks.project);
    for (const pin of pins.slice(0, 10)) {
        const val = evaluation?.pinValues.get(`${component.id}:${pin.id}`) ?? "Z";
        items.push({
            label: `${pin.direction === "output" ? "OUT" : "IN"} ${pin.label || pin.id}`,
            value: String(val),
            danger: val === "X",
            accent: val === 1,
        });
    }
    if (kind === "COUNTER4") {
        const c = clamp(Math.round(finite(component.state.count, 0)), 0, 15);
        items.push({ label: "Лічильник", value: `0x${c.toString(16).toUpperCase()} (${c})`, accent: true });
    }
    return items;
}
export function openFloatingPropertiesWindow(winMgr, component, callbacks) {
    const kind = component.kind;
    const analogDef = getAnalogDefinition(kind);
    const libEntry = COMPONENT_LIBRARY.find((item) => item.kind === component.kind);
    const componentTitle = analogDef?.title ?? libEntry?.title ?? kind;
    const models = callbacks.models
        ?? callbacks.getModels?.(kind)
        ?? analogDef?.models
        ?? [];
    const variants = callbacks.variants ?? [];
    const hasModelsTab = models.length > 0 || variants.length > 0;
    const controls = callbacks.controls ?? analogDef?.controls ?? [];
    const getActiveComponent = () => callbacks.getComponent?.(component.id) ?? component;
    const root = div("lePropRoot");
    const tabsBar = div("lePropTabs");
    const panelParams = div("lePropPanel");
    const panelModel = div("lePropPanel hidden");
    const panelDisplay = div("lePropPanel hidden");
    const panelLive = div("lePropPanel hidden");
    const tabDefs = [
        { id: "params", label: tr("Параметри", "Parameters"), panel: panelParams, visible: true },
        { id: "model", label: `${tr("Модель", "Model")} (${models.length + variants.length})`, panel: panelModel, visible: hasModelsTab },
        { id: "display", label: tr("Вигляд", "Display"), panel: panelDisplay, visible: true },
        { id: "live", label: tr("Виміри", "Live"), panel: panelLive, visible: true },
    ];
    const tabButtons = new Map();
    let activeTab = callbacks.initialTab && (callbacks.initialTab !== "model" || hasModelsTab)
        ? callbacks.initialTab
        : "params";
    const setActiveTab = (tab) => {
        const resolved = tab === "model" && !hasModelsTab ? "params" : tab;
        activeTab = resolved;
        for (const def of tabDefs) {
            if (!def.visible)
                continue;
            tabButtons.get(def.id)?.classList.toggle("active", def.id === resolved);
            def.panel.classList.toggle("hidden", def.id !== resolved);
        }
        if (resolved === "live")
            updateLive();
    };
    for (const def of tabDefs) {
        if (!def.visible)
            continue;
        const tBtn = btn(def.label, `lePropTab${def.id === activeTab ? " active" : ""}`);
        tBtn.addEventListener("click", () => setActiveTab(def.id));
        tabButtons.set(def.id, tBtn);
        tabsBar.appendChild(tBtn);
    }
    // ---- TAB 1: Параметри (Value) ----
    const engFields = new Map();
    let sliderInput = null;
    let sliderReadout = null;
    const liveParamSyncers = [];
    // Label input
    const labelField = div("lePropField");
    const labelCaption = el("label", undefined, tr("Позначення", "Designator"));
    const labelInput = el("input");
    labelInput.type = "text";
    labelInput.value = component.label;
    const commitLabel = () => {
        const comp = getActiveComponent();
        const next = labelInput.value.trim() || comp.kind;
        if (next === comp.label)
            return;
        comp.label = next;
        winHandle.setTitle(`${tr("Властивості", "Properties")}: ${comp.label} — ${componentTitle}`);
        callbacks.onMutate(true, false);
    };
    labelInput.addEventListener("change", commitLabel);
    labelInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            commitLabel();
        }
    });
    labelField.append(labelCaption, labelInput);
    panelParams.appendChild(labelField);
    // Live interactive slider (for potentiometer, VDC, LDR, NTC, PTC, PWM duty, etc.)
    const sliderSpec = getPropertySliderSpec(kind);
    if (sliderSpec) {
        const sliderWrap = div("lePropField");
        const sLabel = el("label", undefined, sliderSpec.label);
        const sRow = div("lePropSliderRow");
        const range = el("input");
        range.type = "range";
        range.min = String(sliderSpec.min);
        range.max = String(sliderSpec.max);
        range.step = String(sliderSpec.step);
        const curVal = clamp(finite(component.props[sliderSpec.key], sliderSpec.min), sliderSpec.min, sliderSpec.max);
        range.value = String(curVal);
        const sCode = el("code", undefined, sliderSpec.format(curVal));
        sliderInput = range;
        sliderReadout = sCode;
        let snapshotted = false;
        range.addEventListener("pointerdown", () => {
            if (!snapshotted) {
                snapshotted = true;
                callbacks.onMutate(true, false);
            }
        });
        range.addEventListener("input", () => {
            const comp = getActiveComponent();
            const next = clamp(Number(range.value), sliderSpec.min, sliderSpec.max);
            comp.props[sliderSpec.key] = next;
            sCode.textContent = sliderSpec.format(next);
            engFields.get(sliderSpec.key)?.setValue(next);
            const needSnap = !snapshotted;
            snapshotted = true;
            callbacks.onMutate(needSnap, false);
            updateLive();
        });
        range.addEventListener("change", () => {
            snapshotted = false;
            callbacks.onMutate(false, false);
        });
        sRow.append(range, sCode);
        sliderWrap.append(sLabel, sRow);
        panelParams.appendChild(sliderWrap);
    }
    // ADuC841 ADC Input channel / Vref / input resistance
    if (kind === "A_ADUC_ADC_IN") {
        const grid = div("lePropGrid2");
        const chField = div("lePropField");
        chField.appendChild(el("label", undefined, "Канал АЦП"));
        const chSelect = el("select");
        for (let ch = 0; ch < 8; ch += 1) {
            const opt = el("option", undefined, `AIN${ch}`);
            opt.value = String(ch);
            chSelect.appendChild(opt);
        }
        chSelect.value = String(clamp(Math.round(finite(component.props.channel, 0)), 0, 7));
        chSelect.addEventListener("change", () => {
            const comp = getActiveComponent();
            comp.props.channel = Number(chSelect.value);
            callbacks.onMutate(true, false);
            updateLive();
        });
        chField.appendChild(chSelect);
        const vrefField = div("lePropField");
        vrefField.appendChild(el("label", undefined, "Опорна Vref"));
        const vrefSelect = el("select");
        const vrefOpts = [
            ["auto", "auto (ADCCON1)"],
            ["2.5V", "2.5 V"],
            ["5.0V", "5.0 V"],
        ];
        for (const [val, txt] of vrefOpts) {
            const opt = el("option", undefined, txt);
            opt.value = val;
            vrefSelect.appendChild(opt);
        }
        vrefSelect.value = String(component.props.vrefMode ?? "auto");
        vrefSelect.addEventListener("change", () => {
            const comp = getActiveComponent();
            comp.props.vrefMode = vrefSelect.value;
            callbacks.onMutate(true, false);
            updateLive();
        });
        vrefField.appendChild(vrefSelect);
        grid.append(chField, vrefField);
        panelParams.appendChild(grid);
        const rIn = createEngField("Вхідний опір", finite(component.props.inputResistance, 10000000), { min: 1000, max: 1e12, unit: "Ω", allowNegative: false, allowZero: false, presets: [100000, 1000000, 10000000] }, (next) => {
            getActiveComponent().props.inputResistance = next;
            callbacks.onMutate(true, false);
        });
        engFields.set("inputResistance", rIn);
        panelParams.appendChild(rIn.wrap);
    }
    else if (controls.length > 0) {
        // Analog / provided controls
        for (const control of controls) {
            const val = finite(component.props[control.key], finite(analogDef?.defaultParameters[control.key], control.min));
            const isPercent = control.unit === "%" && control.max <= 1;
            const field = createEngField(control.label, val, {
                min: control.min,
                max: control.max,
                unit: control.unit,
                allowNegative: control.min < 0,
                allowZero: control.min <= 0 && control.max >= 0,
                presets: control.presets,
                percentFraction: isPercent,
            }, (next) => {
                const comp = getActiveComponent();
                comp.props[control.key] = next;
                if (sliderSpec && sliderSpec.key === control.key && sliderInput && sliderReadout) {
                    const clamped = clamp(next, sliderSpec.min, sliderSpec.max);
                    sliderInput.value = String(clamped);
                    sliderReadout.textContent = sliderSpec.format(clamped);
                }
                callbacks.onMutate(true, false);
                updateLive();
            });
            engFields.set(control.key, field);
            panelParams.appendChild(field.wrap);
        }
    }
    // ADUC_IN / ADUC_OUT pin selector
    if (kind === "ADUC_IN" || kind === "ADUC_OUT") {
        const pinField = div("lePropField");
        pinField.appendChild(el("label", undefined, "Контакт ADuC841"));
        const pinSelect = el("select");
        for (const p of ADUC_DIGITAL_PINS) {
            const opt = el("option", undefined, p);
            opt.value = p;
            pinSelect.appendChild(opt);
        }
        pinSelect.value = String(component.props.pin ?? (kind === "ADUC_IN" ? "P3.2" : "P1.0"));
        pinSelect.addEventListener("change", () => {
            getActiveComponent().props.pin = pinSelect.value;
            callbacks.onMutate(true, true);
            updateLive();
        });
        pinField.appendChild(pinSelect);
        panelParams.appendChild(pinField);
    }
    // Digital gate input count
    if (["AND", "OR", "NAND", "NOR", "XOR", "XNOR"].includes(kind)) {
        const countField = div("lePropField");
        countField.appendChild(el("label", undefined, tr("Кількість входів (2–8)", "Input Count (2–8)")));
        const row = div("lePropGrid4");
        const countBtns = [];
        const curCount = clamp(Math.round(finite(component.props.inputCount, 2)), 2, 8);
        for (const n of [2, 3, 4, 5, 6, 7, 8]) {
            const b = btn(String(n), `leBenchBtn tiny${n === curCount ? " active" : ""}`);
            b.addEventListener("click", () => {
                getActiveComponent().props.inputCount = n;
                countBtns.forEach((item, idx) => item.classList.toggle("active", idx + 2 === n));
                callbacks.onMutate(true, true);
            });
            countBtns.push(b);
            row.appendChild(b);
        }
        countField.appendChild(row);
        panelParams.appendChild(countField);
    }
    // CLOCK frequency
    if (kind === "CLOCK") {
        const clkField = createEngField(tr("Частота", "Frequency"), finite(component.props.frequencyHz, 1), { min: 0.1, max: 100, unit: tr("Гц", "Hz"), allowNegative: false, allowZero: false, presets: [0.5, 1, 2, 5, 10, 25, 50] }, (next) => {
            getActiveComponent().props.frequencyHz = next;
            callbacks.onMutate(true, false);
        });
        engFields.set("frequencyHz", clkField);
        panelParams.appendChild(clkField.wrap);
    }
    // Digital SWITCH toggle
    if (kind === "SWITCH") {
        const swBtn = btn(component.state.value === 1 ? "Рівень: 1 (HIGH) → 0" : "Рівень: 0 (LOW) → 1", "leBenchBtn primary");
        const syncSw = (comp) => {
            const nextText = comp.state.value === 1 ? "Рівень: 1 (HIGH) → 0" : "Рівень: 0 (LOW) → 1";
            if (swBtn.textContent !== nextText)
                swBtn.textContent = nextText;
        };
        swBtn.addEventListener("click", () => {
            const comp = getActiveComponent();
            if (callbacks.onToggleSwitch) {
                callbacks.onToggleSwitch(comp);
            }
            else {
                comp.state.value = comp.state.value === 1 ? 0 : 1;
                callbacks.onMutate(true, false);
            }
            syncSw(comp);
            updateLive();
        });
        liveParamSyncers.push(syncSw);
        panelParams.appendChild(swBtn);
    }
    // DIP4 bit toggles
    if (kind === "DIP4") {
        const dipWrap = div("lePropField");
        dipWrap.appendChild(el("label", undefined, "Біти DIP (Q0–Q3)"));
        const dipRow = div("lePropGrid4");
        const dipBtns = [];
        const syncDip = (comp = getActiveComponent()) => {
            const val = Math.round(finite(comp.state.value, 0)) & 0x0f;
            dipBtns.forEach((b, bit) => {
                const on = ((val >>> bit) & 1) === 1;
                b.classList.toggle("active", on);
                const labelText = `Q${bit}=${on ? 1 : 0}`;
                if (b.textContent !== labelText)
                    b.textContent = labelText;
            });
        };
        for (let bit = 0; bit < 4; bit += 1) {
            const b = btn(`Q${bit}`, "leBenchBtn");
            b.addEventListener("click", () => {
                const comp = getActiveComponent();
                const cur = Math.round(finite(comp.state.value, 0)) & 0x0f;
                comp.state.value = cur ^ (1 << bit);
                syncDip(comp);
                callbacks.onMutate(true, false);
                updateLive();
            });
            dipBtns.push(b);
            dipRow.appendChild(b);
        }
        syncDip(component);
        liveParamSyncers.push(syncDip);
        dipWrap.appendChild(dipRow);
        panelParams.appendChild(dipWrap);
    }
    // Analog switches
    if (kind === "A_SWITCH" || kind === "A_DPST_SWITCH") {
        const swBtn = btn(component.state.closed === true ? "Стан: Замкнуто → Розімкнути" : "Стан: Розімкнуто → Замкнути", "leBenchBtn primary");
        const syncSw = (comp) => {
            const nextText = comp.state.closed === true ? "Стан: Замкнуто → Розімкнути" : "Стан: Розімкнуто → Замкнути";
            if (swBtn.textContent !== nextText)
                swBtn.textContent = nextText;
        };
        swBtn.addEventListener("click", () => {
            const comp = getActiveComponent();
            if (callbacks.onToggleSwitch) {
                callbacks.onToggleSwitch(comp);
            }
            else {
                comp.state.closed = comp.state.closed !== true;
                callbacks.onMutate(true, false);
            }
            syncSw(comp);
            updateLive();
        });
        liveParamSyncers.push(syncSw);
        panelParams.appendChild(swBtn);
    }
    if (kind === "A_SPDT_SWITCH" || kind === "A_DPDT_SWITCH") {
        const swBtn = btn(finite(component.state.position, 0) === 0 ? "Позиція A → Перемкнути на B" : "Позиція B → Перемкнути на A", "leBenchBtn primary");
        const syncSw = (comp) => {
            const nextText = finite(comp.state.position, 0) === 0 ? "Позиція A → Перемкнути на B" : "Позиція B → Перемкнути на A";
            if (swBtn.textContent !== nextText)
                swBtn.textContent = nextText;
        };
        swBtn.addEventListener("click", () => {
            const comp = getActiveComponent();
            if (callbacks.onToggleSwitch) {
                callbacks.onToggleSwitch(comp);
            }
            else {
                comp.state.position = finite(comp.state.position, 0) === 0 ? 1 : 0;
                callbacks.onMutate(true, false);
            }
            syncSw(comp);
            updateLive();
        });
        liveParamSyncers.push(syncSw);
        panelParams.appendChild(swBtn);
    }
    if (kind === "A_ROTARY_SWITCH_1P4T") {
        const rotField = div("lePropField");
        rotField.appendChild(el("label", undefined, "Позиція перемикача"));
        const rotRow = div("lePropGrid4");
        const rotBtns = [];
        const syncRot = (comp) => {
            const curPos = clamp(Math.round(finite(comp.state.position, 0)), 0, 3);
            rotBtns.forEach((item, idx) => item.classList.toggle("active", idx === curPos));
        };
        const curPos = clamp(Math.round(finite(component.state.position, 0)), 0, 3);
        for (let pos = 0; pos < 4; pos += 1) {
            const b = btn(`T${pos + 1}`, `leBenchBtn${pos === curPos ? " active" : ""}`);
            b.addEventListener("click", () => {
                const comp = getActiveComponent();
                comp.state.position = pos;
                syncRot(comp);
                callbacks.onMutate(true, false);
                updateLive();
            });
            rotBtns.push(b);
            rotRow.appendChild(b);
        }
        liveParamSyncers.push(syncRot);
        rotField.appendChild(rotRow);
        panelParams.appendChild(rotField);
    }
    // Fuse reset
    if (kind === "A_FUSE") {
        const fuseBtn = btn(component.state.blown === true ? "Замінити запобіжник (ПЕРЕГОРІВ)" : "Скинути стан запобіжника", `leBenchBtn${component.state.blown === true ? " danger" : ""}`);
        const syncFuse = (comp) => {
            const blown = comp.state.blown === true;
            const nextText = blown ? "Замінити запобіжник (ПЕРЕГОРІВ)" : "Скинути стан запобіжника";
            if (fuseBtn.textContent !== nextText)
                fuseBtn.textContent = nextText;
            fuseBtn.classList.toggle("danger", blown);
        };
        fuseBtn.addEventListener("click", () => {
            const comp = getActiveComponent();
            comp.state.blown = false;
            syncFuse(comp);
            callbacks.onMutate(true, false);
            updateLive();
        });
        liveParamSyncers.push(syncFuse);
        panelParams.appendChild(fuseBtn);
    }
    // Indicator color / active-low options
    if (["LED", "SEVEN_SEG", "DECODED_7SEG", "HEX_DISPLAY", "LED_BAR10"].includes(kind)) {
        const colorRow = div("lePropGrid2");
        const colField = div("lePropField");
        colField.appendChild(el("label", undefined, "Колір індикатора"));
        const colSelect = el("select");
        const colors = [
            ["#ff3434", "Червоний"],
            ["#32d35a", "Зелений"],
            ["#ffd23f", "Жовтий"],
            ["#38bdf8", "Синій"],
            ["#f8fafc", "Білий"],
        ];
        for (const [hex, name] of colors) {
            const o = el("option", undefined, name);
            o.value = hex;
            colSelect.appendChild(o);
        }
        const defaultColor = kind === "LED" || kind === "LED_BAR10" ? "#32d35a" : "#ff3434";
        const currentColor = String(component.props.color ?? defaultColor);
        if (!colors.some(([h]) => h.toLowerCase() === currentColor.toLowerCase())) {
            const custom = el("option", undefined, currentColor);
            custom.value = currentColor;
            colSelect.appendChild(custom);
        }
        colSelect.value = currentColor;
        colSelect.addEventListener("change", () => {
            getActiveComponent().props.color = colSelect.value;
            callbacks.onMutate(true, true);
        });
        colField.appendChild(colSelect);
        colorRow.appendChild(colField);
        if (kind === "SEVEN_SEG" || kind === "LED_BAR10") {
            const polField = div("lePropField");
            polField.appendChild(el("label", undefined, "Полярність"));
            const polSelect = el("select");
            const optHigh = el("option", undefined, "Active-High (ОК)");
            optHigh.value = "0";
            const optLow = el("option", undefined, "Active-Low (ОА)");
            optLow.value = "1";
            polSelect.append(optHigh, optLow);
            polSelect.value = component.props.activeLow === true ? "1" : "0";
            polSelect.addEventListener("change", () => {
                getActiveComponent().props.activeLow = polSelect.value === "1";
                callbacks.onMutate(true, false);
            });
            polField.appendChild(polSelect);
            colorRow.appendChild(polField);
        }
        panelParams.appendChild(colorRow);
    }
    // Multimeter quick mode / coupling in Properties
    if (kind === "A_MULTIMETER") {
        const mmGrid = div("lePropGrid2");
        const modeField = div("lePropField");
        modeField.appendChild(el("label", undefined, "Режим XMM"));
        const modeSel = el("select");
        for (const [v, lbl] of [["V", "Напруга (V)"], ["A", "Струм (A)"], ["Ohm", "Опір (Ω)"], ["dB", "Рівень (dB)"]]) {
            const o = el("option", undefined, lbl);
            o.value = v;
            modeSel.appendChild(o);
        }
        modeSel.value = normalizeMmMode(component.props.mode);
        modeSel.addEventListener("change", () => {
            getActiveComponent().props.mode = modeSel.value;
            callbacks.onMutate(true, false);
            updateLive();
        });
        modeField.appendChild(modeSel);
        const coupField = div("lePropField");
        coupField.appendChild(el("label", undefined, "Зв’язок"));
        const coupSel = el("select");
        for (const c of ["DC", "AC"]) {
            const o = el("option", undefined, c);
            o.value = c;
            coupSel.appendChild(o);
        }
        coupSel.value = normalizeMmCoupling(component.props.coupling);
        coupSel.addEventListener("change", () => {
            getActiveComponent().props.coupling = coupSel.value;
            callbacks.onMutate(true, false);
            updateLive();
        });
        coupField.appendChild(coupSel);
        mmGrid.append(modeField, coupField);
        panelParams.appendChild(mmGrid);
    }
    // Meter terminal layout
    if (kind === "A_VOLTMETER" || kind === "A_AMMETER" || kind === "A_FREQUENCY_METER") {
        const layoutField = div("lePropField");
        layoutField.appendChild(el("label", undefined, "Контакти"));
        const layoutRow = div("lePropGrid3");
        const layoutOpts = [
            ["horizontal", "Гориз."],
            ["vertical", "Верт."],
            ["diagonal", "Діаг."],
        ];
        const curLayout = String(component.props.terminalLayout ?? "horizontal");
        const layoutBtns = [];
        for (const [val, txt] of layoutOpts) {
            const b = btn(txt, `leBenchBtn tiny${val === curLayout ? " active" : ""}`);
            b.addEventListener("click", () => {
                getActiveComponent().props.terminalLayout = val;
                layoutBtns.forEach((item, idx) => item.classList.toggle("active", layoutOpts[idx][0] === val));
                callbacks.onMutate(true, true);
            });
            layoutBtns.push(b);
            layoutRow.appendChild(b);
        }
        layoutField.appendChild(layoutRow);
        panelParams.appendChild(layoutField);
    }
    // Oscilloscope quick mode / trigger
    if (kind === "A_OSCILLOSCOPE_2CH") {
        const grid = div("lePropGrid2");
        const modeField = div("lePropField");
        modeField.appendChild(el("label", undefined, "Режим"));
        const modeSel = el("select");
        for (const m of ["YT", "XY"]) {
            const o = el("option", undefined, m);
            o.value = m;
            modeSel.appendChild(o);
        }
        modeSel.value = String(component.props.mode ?? "YT");
        modeSel.addEventListener("change", () => {
            getActiveComponent().props.mode = modeSel.value;
            callbacks.onMutate(true, false);
        });
        modeField.appendChild(modeSel);
        const trigField = div("lePropField");
        trigField.appendChild(el("label", undefined, "Тригер"));
        const trigSel = el("select");
        for (const t of ["A", "B", "EXT"]) {
            const o = el("option", undefined, t);
            o.value = t;
            trigSel.appendChild(o);
        }
        trigSel.value = String(component.props.triggerSource ?? "A");
        trigSel.addEventListener("change", () => {
            getActiveComponent().props.triggerSource = trigSel.value;
            callbacks.onMutate(true, false);
        });
        trigField.appendChild(trigSel);
        grid.append(modeField, trigField);
        panelParams.appendChild(grid);
    }
    // Open bench instrument panel button if applicable
    const isBenchInstrument = [
        "A_OSCILLOSCOPE_2CH",
        "A_FUNCTION_GEN",
        "A_MULTIMETER",
        "A_WATTMETER",
        "A_BODE_PLOTTER",
        "LOGIC_ANALYZER_8CH",
    ].includes(kind);
    if (isBenchInstrument && callbacks.onOpenInstrument) {
        const openBtn = btn(tr("Відкрити панель приладу", "Open Instrument Panel"), "leBenchBtn primary");
        openBtn.addEventListener("click", () => callbacks.onOpenInstrument?.(getActiveComponent()));
        panelParams.appendChild(openBtn);
    }
    // Subcircuit / Builtin actions
    if (EDITABLE_BUILTIN_KINDS.has(component.kind) && callbacks.onExpandBuiltin) {
        const expandBtn = btn(tr("Розкрити внутрішню схему", "Expand Internal Circuit"), "leBenchBtn primary");
        expandBtn.addEventListener("click", () => callbacks.onExpandBuiltin?.(getActiveComponent()));
        panelParams.appendChild(expandBtn);
    }
    if (kind === "CUSTOM" && component.subcircuitId && callbacks.onEnterSubcircuit) {
        const enterBtn = btn(tr("Відкрити мікросхему", "Open Subcircuit"), "leBenchBtn primary");
        enterBtn.addEventListener("click", () => callbacks.onEnterSubcircuit?.(getActiveComponent()));
        panelParams.appendChild(enterBtn);
    }
    // ---- TAB 2: Модель (Model) ----
    if (hasModelsTab) {
        const searchRow = div("leModelSearchRow");
        const searchInput = el("input");
        searchInput.type = "text";
        searchInput.placeholder = tr("Пошук моделі або виробника…", "Search model or manufacturer…");
        const countBadge = el("span", "leModelCount");
        searchRow.append(searchInput, countBadge);
        const modelList = div("leModelList");
        const totalModels = models.length + variants.length;
        const renderModelsList = () => {
            const q = searchInput.value.trim().toLowerCase();
            const comp = getActiveComponent();
            const currentModelId = String(comp.props.model ?? "");
            modelList.replaceChildren();
            let shown = 0;
            for (const model of models) {
                const mfg = model.manufacturer ?? "";
                const haystack = `${model.id} ${model.title} ${mfg} ${model.description ?? ""}`.toLowerCase();
                if (q && !haystack.includes(q))
                    continue;
                shown += 1;
                const item = el("button", `leModelItem${currentModelId === model.id ? " active" : ""}`);
                item.type = "button";
                const top = div("leModelTop");
                top.appendChild(el("strong", undefined, model.title));
                const meta = div("leModelMeta");
                if (mfg)
                    meta.appendChild(el("span", undefined, mfg));
                top.appendChild(meta);
                item.appendChild(top);
                const specs = formatModelSpecs(model);
                if (specs.length) {
                    const specWrap = div("leModelSpecs");
                    for (const spec of specs) {
                        specWrap.appendChild(el("span", "leModelSpecChip", spec));
                    }
                    item.appendChild(specWrap);
                }
                item.addEventListener("click", () => {
                    const target = getActiveComponent();
                    Object.assign(target.props, model.parameters, { model: model.id });
                    // Sync all engineering inputs & slider in Tab 1
                    for (const [key, field] of engFields.entries()) {
                        const nextVal = target.props[key];
                        if (typeof nextVal === "number" && Number.isFinite(nextVal)) {
                            field.setValue(nextVal);
                        }
                    }
                    if (sliderSpec && sliderInput && sliderReadout) {
                        const sVal = target.props[sliderSpec.key];
                        if (typeof sVal === "number" && Number.isFinite(sVal)) {
                            const clamped = clamp(sVal, sliderSpec.min, sliderSpec.max);
                            sliderInput.value = String(clamped);
                            sliderReadout.textContent = sliderSpec.format(clamped);
                        }
                    }
                    if (callbacks.onApplyModel) {
                        callbacks.onApplyModel(target, model);
                    }
                    else {
                        callbacks.onMutate(true, true);
                    }
                    renderModelsList();
                    updateLive();
                });
                modelList.appendChild(item);
            }
            for (const variant of variants) {
                const haystack = `${variant.id} ${variant.title} ${variant.manufacturer ?? ""}`.toLowerCase();
                if (q && !haystack.includes(q))
                    continue;
                shown += 1;
                const item = el("button", `leModelItem${currentModelId === variant.id ? " active" : ""}`);
                item.type = "button";
                const top = div("leModelTop");
                top.appendChild(el("strong", undefined, variant.title));
                const meta = div("leModelMeta");
                if (variant.manufacturer)
                    meta.appendChild(el("span", undefined, variant.manufacturer));
                top.appendChild(meta);
                item.appendChild(top);
                item.addEventListener("click", () => {
                    const target = getActiveComponent();
                    Object.assign(target.props, variant.props, { model: variant.id });
                    callbacks.onMutate(true, true);
                    renderModelsList();
                    updateLive();
                });
                modelList.appendChild(item);
            }
            countBadge.textContent = `${shown}/${totalModels}`;
            if (shown === 0) {
                modelList.appendChild(div("logicPropertiesEmpty", tr("Моделей не знайдено", "No models found")));
            }
        };
        searchInput.addEventListener("input", renderModelsList);
        renderModelsList();
        panelModel.append(searchRow, modelList);
    }
    // ---- TAB 3: Вигляд (Display) ----
    const rotField = div("lePropField");
    rotField.appendChild(el("label", undefined, tr("Орієнтація", "Orientation")));
    const rotAngles = [0, 90, 180, 270];
    const rotRow = div("lePropGrid4");
    const rotBtns = new Map();
    const applyRotation = (next) => {
        const comp = getActiveComponent();
        if (callbacks.onRotate) {
            callbacks.onRotate(comp, next);
        }
        else {
            comp.rotation = next;
            callbacks.onMutate(true, true);
        }
        for (const [deg, b] of rotBtns.entries()) {
            b.classList.toggle("active", deg === next);
        }
    };
    const curRot = (component.rotation ?? 0);
    for (const deg of rotAngles) {
        const b = btn(`${deg}°`, `leBenchBtn${deg === curRot ? " active" : ""}`);
        b.addEventListener("click", () => applyRotation(deg));
        rotBtns.set(deg, b);
        rotRow.appendChild(b);
    }
    const rotStepRow = div("lePropGrid2");
    const rotCcw = btn("↺ −90°", "leBenchBtn");
    const rotCw = btn("↻ +90°", "leBenchBtn");
    rotCcw.addEventListener("click", () => {
        const cur = getActiveComponent().rotation ?? 0;
        applyRotation((((cur - 90) % 360) + 360) % 360);
    });
    rotCw.addEventListener("click", () => {
        const cur = getActiveComponent().rotation ?? 0;
        applyRotation(((cur + 90) % 360));
    });
    rotStepRow.append(rotCcw, rotCw);
    rotField.append(rotRow, rotStepRow);
    const coordRow = div("lePropGrid2");
    const xField = div("lePropField");
    xField.appendChild(el("label", undefined, tr("Координата X", "X Coordinate")));
    const xInput = el("input");
    xInput.type = "number";
    xInput.step = "10";
    xInput.value = String(Math.round(component.x));
    xInput.addEventListener("change", () => {
        const val = Number(xInput.value);
        if (!Number.isFinite(val))
            return;
        getActiveComponent().x = Math.round(val);
        callbacks.onMutate(true, true);
    });
    xField.appendChild(xInput);
    const yField = div("lePropField");
    yField.appendChild(el("label", undefined, tr("Координата Y", "Y Coordinate")));
    const yInput = el("input");
    yInput.type = "number";
    yInput.step = "10";
    yInput.value = String(Math.round(component.y));
    yInput.addEventListener("change", () => {
        const val = Number(yInput.value);
        if (!Number.isFinite(val))
            return;
        getActiveComponent().y = Math.round(val);
        callbacks.onMutate(true, true);
    });
    yField.appendChild(yInput);
    coordRow.append(xField, yField);
    const dispActions = div("lePropGrid2");
    const dupBtn = btn(tr("Дублювати", "Duplicate"), "leBenchBtn");
    dupBtn.disabled = !callbacks.onDuplicate;
    dupBtn.addEventListener("click", () => callbacks.onDuplicate?.(getActiveComponent()));
    const delBtn = btn(tr("Видалити", "Delete"), "leBenchBtn danger");
    delBtn.disabled = !callbacks.onDelete;
    delBtn.addEventListener("click", () => {
        const comp = getActiveComponent();
        callbacks.onDelete?.(comp);
        winHandle.close();
    });
    dispActions.append(dupBtn, delBtn);
    panelDisplay.append(rotField, coordRow, div("lePropDivider"), dispActions);
    // ---- TAB 4: Виміри (Live, zero DOM churn) ----
    const liveList = div("leLiveList");
    const liveRowCache = new Map();
    let liveOrderSignature = "";
    panelLive.appendChild(liveList);
    const updateLive = () => {
        const comp = callbacks.getComponent ? callbacks.getComponent(component.id) : component;
        if (!comp)
            return;
        // Keep Display coordinates, label & live switch/fuse controls synced with canvas
        if (document.activeElement !== labelInput && labelInput.value !== comp.label) {
            labelInput.value = comp.label;
        }
        if (document.activeElement !== xInput)
            xInput.value = String(Math.round(comp.x));
        if (document.activeElement !== yInput)
            yInput.value = String(Math.round(comp.y));
        const rot = comp.rotation ?? 0;
        for (const [deg, b] of rotBtns.entries()) {
            b.classList.toggle("active", deg === rot);
        }
        for (const sync of liveParamSyncers) {
            sync(comp);
        }
        const items = callbacks.getLiveReadouts
            ? callbacks.getLiveReadouts(comp)
            : defaultLiveReadouts(comp, callbacks);
        const sig = items.map((it) => it.label).join("|");
        if (sig !== liveOrderSignature) {
            liveOrderSignature = sig;
            liveRowCache.clear();
            liveList.replaceChildren();
            if (!items.length) {
                liveList.appendChild(div("logicPropertiesEmpty", tr("Немає вимірів", "No measurements")));
                return;
            }
            for (const item of items) {
                const row = div("leLiveRow");
                const nameEl = el("span", undefined, item.label);
                const valueEl = el("code", undefined, item.value);
                row.classList.toggle("danger", Boolean(item.danger));
                row.classList.toggle("accent", Boolean(item.accent));
                row.append(nameEl, valueEl);
                liveList.appendChild(row);
                liveRowCache.set(item.label, { row, valueEl });
            }
            return;
        }
        for (const item of items) {
            const cached = liveRowCache.get(item.label);
            if (!cached)
                continue;
            if (cached.valueEl.textContent !== item.value) {
                cached.valueEl.textContent = item.value;
            }
            cached.row.classList.toggle("danger", Boolean(item.danger));
            cached.row.classList.toggle("accent", Boolean(item.accent));
        }
    };
    root.append(tabsBar, panelParams, panelModel, panelDisplay, panelLive);
    setActiveTab(activeTab);
    const winId = callbacks.windowId ?? (callbacks.multiWindow ? `props:${component.id}` : "props:active");
    const winHandle = winMgr.openWindow({
        id: winId,
        badge: analogDef?.referencePrefix ?? "⚙",
        title: `${tr("Властивості", "Properties")}: ${component.label} — ${componentTitle}`,
        content: root,
        width: 320,
        minWidth: 270,
        resizable: true,
        onUpdate: updateLive,
        onClose: callbacks.onClose,
    });
    updateLive();
    return {
        window: winHandle,
        componentId: component.id,
        updateLive,
        setActiveTab,
    };
}
const activePanelHandles = new WeakMap();
function reuseExistingPanel(winMgr, winId, nextTitle) {
    const existing = winMgr.getWindow(winId);
    if (!existing)
        return null;
    if (nextTitle) {
        existing.setTitle(nextTitle);
    }
    existing.setMinimized(false);
    existing.focus();
    existing.update();
    const cached = activePanelHandles.get(existing);
    if (cached)
        return cached;
    return {
        window: existing,
        refresh: () => existing.update(),
        close: () => existing.close(),
    };
}
function readDutyFraction(props) {
    const raw = finite(props.dutyCycle, 0.5);
    return raw > 1 ? clamp(raw / 100, 0.01, 0.99) : clamp(raw, 0.01, 0.99);
}
function evaluateNormalizedWave(waveform, phase, duty) {
    const p = ((phase % 1) + 1) % 1;
    switch (waveform) {
        case "sine":
            return Math.sin(2 * Math.PI * p);
        case "square":
            return p < duty ? 1 : -1;
        case "triangle": {
            const rise = clamp(duty, 0.05, 0.95);
            if (p < rise)
                return -1 + (2 * p) / rise;
            return 1 - (2 * (p - rise)) / (1 - rise);
        }
        case "sawtooth":
            return -1 + 2 * p;
    }
}
export function openFunctionGeneratorPanel(winMgr, component, callbacks) {
    const winId = `inst:xfg:${component.id}`;
    const winTitle = `${component.label || "XFG1"} — ${tr("Функціональний генератор", "Function Generator")}`;
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    const getComp = () => callbacks.getComponent?.(component.id) ?? component;
    const panel = div("leBenchPanel");
    // Top bar: Waveform buttons + live voltage badge
    const topRow = div("leBenchToolbar");
    const waveGroup = div("leBenchBtnGroup");
    const waveforms = [
        { id: "sine", label: tr("∿ Синус", "∿ Sine") },
        { id: "triangle", label: tr("△ Трикутник", "△ Triangle") },
        { id: "square", label: tr("⊓ Меандр", "⊓ Square") },
        { id: "sawtooth", label: tr("⩘ Пилка", "⩘ Sawtooth") },
    ];
    const waveBtns = new Map();
    const getWaveform = () => {
        const raw = String(getComp().props.waveform ?? "sine");
        if (raw === "triangle" || raw === "square" || raw === "sawtooth")
            return raw;
        return "sine";
    };
    for (const wf of waveforms) {
        const b = btn(wf.label, `leBenchBtn tiny${wf.id === getWaveform() ? " active" : ""}`);
        b.addEventListener("click", () => {
            getComp().props.waveform = wf.id;
            for (const [id, button] of waveBtns.entries()) {
                button.classList.toggle("active", id === wf.id);
            }
            redrawPreview();
            callbacks.onMutate(true, false);
        });
        waveBtns.set(wf.id, b);
        waveGroup.appendChild(b);
    }
    const liveVoltBadge = el("span", "lePlotBadge cutoff", "Vout: 0.00 V");
    liveVoltBadge.style.marginLeft = "auto";
    topRow.append(waveGroup, liveVoltBadge);
    // Live SVG waveform preview
    const previewSvg = svgEl("svg", { class: "leWavePreviewSvg", viewBox: "0 0 320 84", preserveAspectRatio: "none" });
    const previewBg = svgEl("rect", { x: 0, y: 0, width: 320, height: 84, fill: "#07130e" });
    const previewGrid = svgEl("g", { stroke: "#183328", "stroke-width": 1 });
    for (let i = 1; i < 8; i += 1) {
        previewGrid.appendChild(svgEl("line", { x1: i * 40, y1: 0, x2: i * 40, y2: 84 }));
    }
    for (let i = 1; i < 4; i += 1) {
        previewGrid.appendChild(svgEl("line", { x1: 0, y1: i * 21, x2: 320, y2: i * 21 }));
    }
    const previewZero = svgEl("line", { x1: 0, y1: 42, x2: 320, y2: 42, stroke: "#285845", "stroke-dasharray": "4 3", "stroke-width": 1 });
    const previewPath = svgEl("path", { fill: "none", stroke: "#47f589", "stroke-width": 2, "stroke-linejoin": "round" });
    const previewTopLbl = svgEl("text", { x: 6, y: 12, fill: "#7ee8a9", "font-size": 9, "font-family": "ui-monospace, Consolas, monospace" });
    const previewBotLbl = svgEl("text", { x: 6, y: 79, fill: "#7ee8a9", "font-size": 9, "font-family": "ui-monospace, Consolas, monospace" });
    const previewInfoLbl = svgEl("text", { x: 314, y: 12, "text-anchor": "end", fill: "#7ee8a9", "font-size": 9, "font-family": "ui-monospace, Consolas, monospace" });
    previewSvg.append(previewBg, previewGrid, previewZero, previewPath, previewTopLbl, previewBotLbl, previewInfoLbl);
    const redrawPreview = () => {
        const comp = getComp();
        const wf = getWaveform();
        const amp = clamp(finite(comp.props.amplitude, 5), 0, 50);
        const offset = clamp(finite(comp.props.offset, 0), -50, 50);
        const freq = clamp(finite(comp.props.frequency, 1000), 1, 1000000);
        const duty = readDutyFraction(comp.props);
        const phaseShift = finite(comp.props.phaseDeg, 0) / 360;
        const maxPeak = Math.max(0.5, Math.abs(offset) + amp);
        // Plot relative to symmetric scale [-maxPeak, +maxPeak] so DC offset visibly shifts trace
        const toY = (v) => 42 - (v / maxPeak) * 30;
        previewZero.setAttribute("y1", toY(0).toFixed(1));
        previewZero.setAttribute("y2", toY(0).toFixed(1));
        const steps = 240;
        const cmds = [];
        for (let i = 0; i <= steps; i += 1) {
            const x = 4 + (i / steps) * 312;
            const cycles = 2 * (i / steps) + phaseShift;
            const sample = offset + amp * evaluateNormalizedWave(wf, cycles, duty);
            const y = clamp(toY(sample), 6, 78);
            cmds.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
        }
        previewPath.setAttribute("d", cmds.join(" "));
        previewTopLbl.textContent = `+${formatEngSpaced(maxPeak, "V")}`;
        previewBotLbl.textContent = `-${formatEngSpaced(maxPeak, "V")}`;
        previewInfoLbl.textContent = `${formatFreqShort(freq)} · D=${Math.round(duty * 100)}%`;
    };
    // Engineering fields + quick range buttons
    const grid = div("lePropGrid2");
    const freqField = createEngField(tr("Частота", "Frequency"), clamp(finite(component.props.frequency, 1000), 1, 1000000), { min: 1, max: 1000000, unit: tr("Гц", "Hz"), allowNegative: false, allowZero: false }, (next) => {
        getComp().props.frequency = next;
        redrawPreview();
        callbacks.onMutate(true, false);
    });
    const freqQuick = div("leQuickChips");
    for (const [hz, lbl] of [
        [1, "1 Hz"],
        [100, "100 Hz"],
        [1000, "1 kHz"],
        [10000, "10 kHz"],
        [100000, "100 kHz"],
        [1000000, "1 MHz"],
    ]) {
        const q = btn(lbl, "leBenchBtn tiny");
        q.addEventListener("click", () => {
            getComp().props.frequency = hz;
            freqField.setValue(hz);
            redrawPreview();
            callbacks.onMutate(true, false);
        });
        freqQuick.appendChild(q);
    }
    freqField.wrap.appendChild(freqQuick);
    const ampField = createEngField(tr("Амплітуда", "Amplitude"), clamp(finite(component.props.amplitude, 5), 0, 50), { min: 0, max: 50, unit: tr("В", "V"), allowNegative: false, allowZero: true }, (next) => {
        getComp().props.amplitude = next;
        redrawPreview();
        callbacks.onMutate(true, false);
    });
    const ampQuick = div("leQuickChips");
    for (const v of [1, 2.5, 5, 10, 12]) {
        const q = btn(`${v} V`, "leBenchBtn tiny");
        q.addEventListener("click", () => {
            getComp().props.amplitude = v;
            ampField.setValue(v);
            redrawPreview();
            callbacks.onMutate(true, false);
        });
        ampQuick.appendChild(q);
    }
    ampField.wrap.appendChild(ampQuick);
    const offsetField = createEngField(tr("Зміщення DC", "DC Offset"), clamp(finite(component.props.offset, 0), -50, 50), { min: -50, max: 50, unit: tr("В", "V"), allowNegative: true, allowZero: true }, (next) => {
        getComp().props.offset = next;
        redrawPreview();
        callbacks.onMutate(true, false);
    });
    const offsetQuick = div("leQuickChips");
    for (const v of [-5, 0, 2.5, 5]) {
        const q = btn(`${v > 0 ? `+${v}` : v} V`, "leBenchBtn tiny");
        q.addEventListener("click", () => {
            getComp().props.offset = v;
            offsetField.setValue(v);
            redrawPreview();
            callbacks.onMutate(true, false);
        });
        offsetQuick.appendChild(q);
    }
    offsetField.wrap.appendChild(offsetQuick);
    const dutyField = createEngField(tr("Заповнення", "Duty Cycle"), readDutyFraction(component.props), { min: 0.01, max: 0.99, unit: "%", allowNegative: false, allowZero: false, percentFraction: true }, (next) => {
        getComp().props.dutyCycle = next;
        dutySlider.value = String(Math.round(next * 100));
        redrawPreview();
        callbacks.onMutate(true, false);
    });
    const dutySlider = el("input");
    dutySlider.type = "range";
    dutySlider.min = "1";
    dutySlider.max = "99";
    dutySlider.step = "1";
    dutySlider.value = String(Math.round(readDutyFraction(component.props) * 100));
    dutySlider.style.width = "100%";
    dutySlider.style.margin = "2px 0 0";
    let dutySnapped = false;
    dutySlider.addEventListener("pointerdown", () => {
        if (!dutySnapped) {
            dutySnapped = true;
            callbacks.onMutate(true, false);
        }
    });
    dutySlider.addEventListener("input", () => {
        const frac = clamp(Number(dutySlider.value) / 100, 0.01, 0.99);
        getComp().props.dutyCycle = frac;
        dutyField.setValue(frac);
        redrawPreview();
        const needSnap = !dutySnapped;
        dutySnapped = true;
        callbacks.onMutate(needSnap, false);
    });
    dutySlider.addEventListener("change", () => {
        dutySnapped = false;
    });
    dutyField.wrap.appendChild(dutySlider);
    const phaseField = createEngField(tr("Фаза", "Phase"), clamp(finite(component.props.phaseDeg, 0), -180, 180), { min: -180, max: 180, unit: "°", allowNegative: true, allowZero: true }, (next) => {
        getComp().props.phaseDeg = next;
        redrawPreview();
        callbacks.onMutate(true, false);
    });
    const rOutField = createEngField(tr("R_вих", "R_out"), clamp(finite(component.props.outputResistance, 50), 0, 10000), { min: 0, max: 10000, unit: "Ω", allowNegative: false, allowZero: true, presets: [0, 50, 75, 600, 1000] }, (next) => {
        getComp().props.outputResistance = next;
        callbacks.onMutate(true, false);
    });
    const terminalStrip = createTerminalStrip([
        { pin: "+", label: "+", color: "#d92626", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("+") : undefined },
        { pin: "COM", label: "COM", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("COM") : undefined },
        { pin: "-", label: "−", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("-") : undefined },
    ]);
    grid.append(freqField.wrap, ampField.wrap, offsetField.wrap, dutyField.wrap, phaseField.wrap, rOutField.wrap);
    panel.append(topRow, previewSvg, grid, terminalStrip.el);
    redrawPreview();
    let lastLiveVoltText = "";
    const refresh = () => {
        terminalStrip.update();
        const comp = callbacks.getComponent ? callbacks.getComponent(component.id) : component;
        if (!comp)
            return;
        const v = callbacks.getInstantaneousVoltage
            ? callbacks.getInstantaneousVoltage(comp)
            : finite(comp.state.outputVoltage ?? comp.state.lastVoltage ?? comp.state.displayValue, 0);
        const text = v !== null && v !== undefined && Number.isFinite(v)
            ? `Vout: ${v >= 0 ? "+" : ""}${formatCompact(v, "V")}`
            : "Vout: —";
        if (text !== lastLiveVoltText) {
            lastLiveVoltText = text;
            liveVoltBadge.textContent = text;
        }
    };
    const win = winMgr.openWindow({
        id: winId,
        badge: "XFG",
        title: winTitle,
        content: panel,
        width: 390,
        minWidth: 340,
        resizable: false,
        onUpdate: refresh,
        onClose: callbacks.onClose,
    });
    refresh();
    const handle = { window: win, refresh, close: () => win.close() };
    activePanelHandles.set(win, handle);
    return handle;
}
function normalizeMmMode(raw) {
    const s = String(raw ?? "V");
    if (s === "A" || s === "Ohm" || s === "Ω" || s === "dB")
        return s === "Ω" ? "Ohm" : s;
    return "V";
}
function normalizeMmCoupling(raw) {
    return String(raw ?? "DC").toUpperCase() === "AC" ? "AC" : "DC";
}
function formatMultimeterDisplay(mode, coupling, reading) {
    if (reading.overload || reading.value === null || !Number.isFinite(reading.value)) {
        return { mainText: "OL", isOverload: true };
    }
    const v = reading.value;
    if (mode === "dB") {
        const unit = reading.unit ?? "dBu";
        const sign = v >= 0 ? "+" : "";
        return { mainText: `${sign}${v.toFixed(1)} ${unit}`, isOverload: false };
    }
    if (mode === "Ohm") {
        if (v < 0 || v > 1e9)
            return { mainText: "OL", isOverload: true };
        return { mainText: formatCompact(v, reading.unit ?? "Ω", 3), isOverload: false };
    }
    const unit = reading.unit ?? (mode === "A" ? "A" : "V");
    return { mainText: `${formatCompact(v, unit, 4)} ${coupling}`, isOverload: false };
}
export function openMultimeterPanel(winMgr, component, callbacks) {
    const winId = `inst:xmm:${component.id}`;
    const winTitle = `${component.label || "XMM1"} — ${tr("Мультиметр", "Multimeter")}`;
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    const getComp = () => callbacks.getComponent?.(component.id) ?? component;
    const panel = div("leBenchPanel");
    // Dark-green 7-segment style LCD
    const lcdScreen = div("leLcdScreen leInstLcd");
    const lcdTop = div("leLcdTopMeta");
    const lcdModeEl = el("span", undefined, "MODE: V");
    const lcdCouplingEl = el("span", undefined, "DC · AUTO");
    lcdTop.append(lcdModeEl, lcdCouplingEl);
    const lcdMainEl = div("leLcdMain", "0.000 V DC");
    const lcdSubEl = div("leLcdSubRow");
    const lcdSubText = el("span", undefined, "Rвх = 10 MΩ");
    const lcdTermText = el("span", undefined, "+ / −");
    lcdSubEl.append(lcdSubText, lcdTermText);
    lcdScreen.append(lcdTop, lcdMainEl, lcdSubEl);
    // Mode buttons: A, V, Ω, dB
    const modeRow = div("lePropGrid4");
    const modeDefs = [
        { id: "A", label: "A" },
        { id: "V", label: "V" },
        { id: "Ohm", label: "Ω" },
        { id: "dB", label: "dB" },
    ];
    const modeBtns = new Map();
    for (const m of modeDefs) {
        const b = btn(m.label, "leBenchBtn");
        b.addEventListener("click", () => {
            getComp().props.mode = m.id;
            syncControls();
            callbacks.onMutate(true, false);
            refresh();
        });
        modeBtns.set(m.id, b);
        modeRow.appendChild(b);
    }
    // Coupling buttons: DC / AC
    const couplingRow = div("lePropGrid2");
    const dcBtn = btn("⎓ DC", "leBenchBtn");
    const acBtn = btn("∿ AC", "leBenchBtn");
    dcBtn.addEventListener("click", () => {
        getComp().props.coupling = "DC";
        syncControls();
        callbacks.onMutate(true, false);
        refresh();
    });
    acBtn.addEventListener("click", () => {
        getComp().props.coupling = "AC";
        syncControls();
        callbacks.onMutate(true, false);
        refresh();
    });
    couplingRow.append(dcBtn, acBtn);
    // Settings toggle + collapsible body
    const settingsToggle = btn(tr("⚙ Налаштування…", "⚙ Settings…"), "leBenchBtn tiny");
    const settingsWrap = div("lePropPanel hidden");
    let settingsOpen = false;
    settingsToggle.addEventListener("click", () => {
        settingsOpen = !settingsOpen;
        settingsWrap.classList.toggle("hidden", !settingsOpen);
        settingsToggle.classList.toggle("active", settingsOpen);
    });
    const rInField = createEngField(tr("R_вх (Вольтметр)", "R_in (Voltmeter)"), finite(component.props.inputResistance, 10000000), { min: 1000, max: 1e12, unit: "Ω", allowNegative: false, allowZero: false, presets: [1e6, 10e6, 100e6, 1e9] }, (next) => {
        getComp().props.inputResistance = next;
        callbacks.onMutate(true, false);
        refresh();
    });
    const rShuntField = createEngField(tr("R_шунта (Амперметр)", "R_shunt (Ammeter)"), finite(component.props.shuntResistance ?? component.props.internalResistance, 0.001), { min: 1e-6, max: 1000, unit: "Ω", allowNegative: false, allowZero: false, presets: [1e-6, 1e-3, 0.01, 0.1, 1] }, (next) => {
        const comp = getComp();
        comp.props.shuntResistance = next;
        comp.props.internalResistance = next;
        callbacks.onMutate(true, false);
        refresh();
    });
    const iTestField = createEngField(tr("I_тест (Омметр)", "I_test (Ohmmeter)"), finite(component.props.testCurrent, 0.001), { min: 1e-6, max: 0.1, unit: tr("А", "A"), allowNegative: false, allowZero: false, presets: [10e-6, 100e-6, 1e-3, 10e-3] }, (next) => {
        getComp().props.testCurrent = next;
        callbacks.onMutate(true, false);
        refresh();
    });
    settingsWrap.append(rInField.wrap, rShuntField.wrap, iTestField.wrap);
    const terminalStrip = createTerminalStrip([
        { pin: "+", label: "+", color: "#d92626", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("+") : undefined },
        { pin: "-", label: "−", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("-") : undefined },
    ]);
    panel.append(lcdScreen, modeRow, couplingRow, terminalStrip.el, settingsToggle, settingsWrap);
    const syncControls = () => {
        const comp = getComp();
        const mode = normalizeMmMode(comp.props.mode);
        const coupling = normalizeMmCoupling(comp.props.coupling);
        for (const [id, b] of modeBtns.entries()) {
            b.classList.toggle("active", id === mode);
        }
        const couplingDisabled = mode === "Ohm";
        dcBtn.disabled = couplingDisabled;
        acBtn.disabled = couplingDisabled;
        dcBtn.classList.toggle("active", !couplingDisabled && coupling === "DC");
        acBtn.classList.toggle("active", !couplingDisabled && coupling === "AC");
    };
    let lastMain = "";
    let lastMode = "";
    let lastCoupling = "";
    let lastSub = "";
    let lastOverload = null;
    let lastCtrlKey = "";
    const computeFallbackReading = (comp, mode) => {
        if (comp.state.overload === true)
            return { value: null, overload: true };
        if (mode === "Ohm") {
            const r = comp.state.resistance ?? comp.state.displayValue;
            const num = finite(r, Number.NaN);
            return Number.isFinite(num) ? { value: num, unit: "Ω" } : { value: null, overload: true };
        }
        if (mode === "A") {
            const i = finite(comp.state.current ?? comp.state.displayValue, 0);
            return { value: i, unit: "A" };
        }
        if (mode === "dB") {
            if (typeof comp.state.dbValue === "number" && Number.isFinite(comp.state.dbValue)) {
                return { value: comp.state.dbValue, unit: "dBu" };
            }
            const v = Math.abs(finite(comp.state.voltage ?? comp.state.displayValue, 0));
            const vRef = Math.max(1e-6, finite(comp.props.dbRefVoltage, 0.7746));
            if (v <= 1e-12)
                return { value: null, overload: true };
            return { value: 20 * Math.log10(v / vRef), unit: "dBu" };
        }
        const v = finite(comp.state.voltage ?? comp.state.displayValue, 0);
        return { value: v, unit: "V" };
    };
    const refresh = () => {
        terminalStrip.update();
        const comp = callbacks.getComponent ? callbacks.getComponent(component.id) : component;
        if (!comp)
            return;
        const mode = normalizeMmMode(comp.props.mode);
        const coupling = normalizeMmCoupling(comp.props.coupling);
        const reading = callbacks.getReading ? callbacks.getReading(comp) : computeFallbackReading(comp, mode);
        const { mainText, isOverload } = formatMultimeterDisplay(mode, coupling, reading);
        const modeLabel = mode === "Ohm" ? tr("MODE: Ω (Опір)", "MODE: Ω (Resistance)") : `MODE: ${mode}`;
        const coupLabel = mode === "Ohm" ? "OHM · AUTO" : `${coupling} · AUTO`;
        const subText = reading.secondaryText
            ?? (mode === "V" || mode === "dB"
                ? `Rвх = ${formatEngSpaced(finite(comp.props.inputResistance, 10e6), "Ω")}`
                : mode === "A"
                    ? `Rш = ${formatEngSpaced(finite(comp.props.shuntResistance ?? comp.props.internalResistance, 1e-3), "Ω")}`
                    : `Iтест = ${formatEngSpaced(finite(comp.props.testCurrent, 1e-3), "A")}`);
        if (mainText !== lastMain) {
            lastMain = mainText;
            lcdMainEl.textContent = mainText;
        }
        if (modeLabel !== lastMode) {
            lastMode = modeLabel;
            lcdModeEl.textContent = modeLabel;
        }
        if (coupLabel !== lastCoupling) {
            lastCoupling = coupLabel;
            lcdCouplingEl.textContent = coupLabel;
        }
        if (subText !== lastSub) {
            lastSub = subText;
            lcdSubText.textContent = subText;
        }
        if (isOverload !== lastOverload) {
            lastOverload = isOverload;
            lcdScreen.classList.toggle("overload", isOverload);
        }
        const ctrlKey = `${mode}:${coupling}`;
        if (ctrlKey !== lastCtrlKey) {
            lastCtrlKey = ctrlKey;
            syncControls();
        }
    };
    syncControls();
    const win = winMgr.openWindow({
        id: winId,
        badge: "XMM",
        title: winTitle,
        content: panel,
        width: 286,
        minWidth: 256,
        resizable: false,
        onUpdate: refresh,
        onClose: callbacks.onClose,
    });
    refresh();
    const handle = { window: win, refresh, close: () => win.close() };
    activePanelHandles.set(win, handle);
    return handle;
}
export function openWattmeterPanel(winMgr, component, callbacks) {
    const winId = `inst:xwm:${component.id}`;
    const winTitle = `${component.label || "XWM1"} — ${tr("Ватметр", "Wattmeter")}`;
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    const panel = div("leBenchPanel");
    const lcd = div("leLcdScreen leInstLcd");
    const dualGrid = div("leLcdDualGrid");
    const powerCell = div("leLcdDualCell");
    powerCell.appendChild(el("small", undefined, tr("АКТИВНА ПОТУЖНІСТЬ (P)", "ACTIVE POWER (P)")));
    const powerEl = div("leLcdMain dual", "0.000 W");
    powerCell.appendChild(powerEl);
    const pfCell = div("leLcdDualCell");
    pfCell.appendChild(el("small", undefined, tr("КОЕФ. ПОТУЖНОСТІ (PF)", "POWER FACTOR (PF)")));
    const pfEl = div("leLcdMain dual", "1.000");
    pfCell.appendChild(pfEl);
    dualGrid.append(powerCell, pfCell);
    const chipsRow = div("leLcdSubRow");
    const chipU = el("span", "leLcdChip", "U = 0.00 V");
    const chipI = el("span", "leLcdChip", "I = 0.00 A");
    const chipS = el("span", "leLcdChip", "S = 0.00 VA");
    chipsRow.append(chipU, chipI, chipS);
    const terminalStrip = createTerminalStrip([
        { pin: "V+", label: "V+", color: "#d92626", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("V+") : undefined },
        { pin: "V-", label: "V−", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("V-") : undefined },
        { pin: "I+", label: "I+", color: "#2563eb", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("I+") : undefined },
        { pin: "I-", label: "I−", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("I-") : undefined },
    ]);
    lcd.append(dualGrid, chipsRow);
    panel.append(lcd, terminalStrip.el);
    let lastP = "";
    let lastPf = "";
    let lastU = "";
    let lastI = "";
    let lastS = "";
    const refresh = () => {
        terminalStrip.update();
        const comp = callbacks.getComponent ? callbacks.getComponent(component.id) : component;
        if (!comp)
            return;
        const reading = callbacks.getReading
            ? callbacks.getReading(comp)
            : {
                activePowerW: finite(comp.state.activePower ?? comp.state.power, 0),
                powerFactor: clamp(finite(comp.state.powerFactor, 1), -1, 1),
                voltageV: finite(comp.state.voltage, 0),
                currentA: finite(comp.state.current, 0),
                apparentPowerVA: typeof comp.state.apparentPower === "number" ? comp.state.apparentPower : undefined,
            };
        const pText = formatCompact(reading.activePowerW, "W", 4);
        const pfText = Number.isFinite(reading.powerFactor) ? reading.powerFactor.toFixed(3) : "—";
        const uText = `U = ${formatCompact(reading.voltageV, "V", 3)}`;
        const iText = `I = ${formatCompact(reading.currentA, "A", 3)}`;
        const sVal = reading.apparentPowerVA ?? Math.abs(reading.voltageV * reading.currentA);
        const sText = `S = ${formatCompact(sVal, "VA", 3)}`;
        if (pText !== lastP) {
            lastP = pText;
            powerEl.textContent = pText;
        }
        if (pfText !== lastPf) {
            lastPf = pfText;
            pfEl.textContent = pfText;
        }
        if (uText !== lastU) {
            lastU = uText;
            chipU.textContent = uText;
        }
        if (iText !== lastI) {
            lastI = iText;
            chipI.textContent = iText;
        }
        if (sText !== lastS) {
            lastS = sText;
            chipS.textContent = sText;
        }
    };
    const win = winMgr.openWindow({
        id: winId,
        badge: "XWM",
        title: winTitle,
        content: panel,
        width: 336,
        minWidth: 290,
        resizable: false,
        onUpdate: refresh,
        onClose: callbacks.onClose,
    });
    refresh();
    const handle = { window: win, refresh, close: () => win.close() };
    activePanelHandles.set(win, handle);
    return handle;
}
export function openBodePlotterPanel(winMgr, component, callbacks) {
    const winId = component ? `inst:xbp:${component.id}` : "analysis:bode";
    const winTitle = `${component?.label || "XBP1"} — ${tr("Боде-плотер (АЧХ/ФЧХ)", "Bode Plotter")}`;
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    let viewMode = (() => {
        const raw = String(component?.props.viewMode ?? "both");
        return raw === "mag" || raw === "phase" ? raw : "both";
    })();
    let fStartHz = clamp(finite(component?.props.fStartHz, 1), 1e-3, 1e8);
    let fStopHz = clamp(finite(component?.props.fStopHz, 1000000), 1e-2, 1e9);
    if (fStopHz <= fStartHz)
        fStopHz = fStartHz * 1000;
    let pointsPerDecade = clamp(Math.round(finite(component?.props.pointsPerDecade, 25)), 5, 200);
    let dbMin = clamp(finite(component?.props.dbMin, -60), -180, 100);
    let dbMax = clamp(finite(component?.props.dbMax, 20), -160, 140);
    if (dbMax <= dbMin + 5)
        dbMax = dbMin + 40;
    let lastResult = { points: [], cutoff3dBHz: null, peakMagDb: 0 };
    let cursorIndex = -1;
    let reverseBg = component?.props.reverseBg === true;
    const panel = div("leBenchPanel");
    // Top toolbar
    const toolbar = div("leBenchToolbar");
    const modeGroup = div("leBenchBtnGroup");
    const modeDefs = [
        { id: "mag", label: tr("АЧХ (dB)", "Mag (dB)") },
        { id: "phase", label: tr("ФЧХ (°)", "Phase (°)") },
        { id: "both", label: tr("Обидва", "Both") },
    ];
    const modeBtns = new Map();
    for (const m of modeDefs) {
        const b = btn(m.label, `leBenchBtn tiny${m.id === viewMode ? " active" : ""}`);
        b.addEventListener("click", () => {
            viewMode = m.id;
            if (component) {
                component.props.viewMode = m.id;
                callbacks.onMutate?.(false, false);
            }
            for (const [id, button] of modeBtns.entries()) {
                button.classList.toggle("active", id === viewMode);
            }
            renderPlot();
        });
        modeBtns.set(m.id, b);
        modeGroup.appendChild(b);
    }
    const cutoffBadge = el("span", "lePlotBadge cutoff", "f₋₃dB: —");
    const peakBadge = el("span", "lePlotBadge", `${tr("Пік", "Peak")}: —`);
    const calcBtn = btn(tr("Розрахувати", "Calculate"), "leBenchBtn tiny primary");
    const reverseBtn = btn(reverseBg ? tr("Фон: Білий", "BG: White") : tr("Фон: Екран", "BG: Screen"), `leBenchBtn tiny${reverseBg ? " active" : ""}`, tr("Інвертувати фон графіка (Екран / Білий для друку)", "Toggle plot background (Screen / White for print)"));
    const exportBtn = btn(tr("Експорт SVG", "Export SVG"), "leBenchBtn tiny");
    const exportCsvBtn = btn(tr("Експорт CSV", "Export CSV"), "leBenchBtn tiny");
    calcBtn.style.marginLeft = "auto";
    toolbar.append(modeGroup, cutoffBadge, peakBadge, calcBtn, reverseBtn, exportBtn, exportCsvBtn);
    // Dark SVG plot
    const PLOT_W = 600;
    const PLOT_H = 264;
    const PAD_L = 52;
    const PAD_R = 48;
    const PAD_T = 18;
    const PAD_B = 34;
    const INNER_W = PLOT_W - PAD_L - PAD_R;
    const INNER_H = PLOT_H - PAD_T - PAD_B;
    const plotWrap = div(`lePlotWrap${reverseBg ? " reverseBg" : ""}`);
    const plotSvg = svgEl("svg", {
        class: `lePlotSvg${reverseBg ? " reverseBg" : ""}`,
        viewBox: `0 0 ${PLOT_W} ${PLOT_H}`,
        preserveAspectRatio: "none",
    });
    plotWrap.appendChild(plotSvg);
    // Persistent cursor overlay elements inside SVG
    const bgLayer = svgEl("g");
    const curveLayer = svgEl("g");
    const cursorLayer = svgEl("g", { style: "pointer-events:none" });
    const cursorLine = svgEl("line", {
        x1: PAD_L,
        y1: PAD_T,
        x2: PAD_L,
        y2: PAD_T + INNER_H,
        stroke: "#e2e8f0",
        "stroke-width": 1.1,
        "stroke-dasharray": "4 3",
        display: "none",
    });
    const cursorMagDot = svgEl("circle", { r: 4, fill: "#3ee88a", stroke: "#0b1118", "stroke-width": 1.5, display: "none" });
    const cursorPhaseDot = svgEl("circle", { r: 4, fill: "#f5b841", stroke: "#0b1118", "stroke-width": 1.5, display: "none" });
    cursorLayer.append(cursorLine, cursorMagDot, cursorPhaseDot);
    plotSvg.append(bgLayer, curveLayer, cursorLayer);
    // Cursor readout bar
    const readoutsBar = div("lePlotReadouts");
    const rFreq = el("span", undefined, "f = —");
    const rMag = el("span", undefined, "АЧХ = —");
    const rPhase = el("span", undefined, "ФЧХ = —");
    const rGain = el("span", undefined, "|H| = —");
    rMag.style.color = "#10b981";
    rPhase.style.color = "#d97706";
    readoutsBar.append(rFreq, rMag, rPhase, rGain);
    // Parameter row
    const controlsGrid = div("lePlotControls");
    const fStartField = createEngField(tr("F_поч", "F_start"), fStartHz, { min: 1e-3, max: 1e8, unit: tr("Гц", "Hz"), allowNegative: false, allowZero: false }, (next) => {
        fStartHz = next;
        if (fStopHz <= fStartHz) {
            fStopHz = Math.min(1e9, fStartHz * 100);
            fStopField.setValue(fStopHz);
        }
        if (component) {
            component.props.fStartHz = fStartHz;
            callbacks.onMutate?.(true, false);
        }
        runSweep();
    });
    const fStopField = createEngField(tr("F_кін", "F_stop"), fStopHz, { min: 1e-2, max: 1e9, unit: tr("Гц", "Hz"), allowNegative: false, allowZero: false }, (next) => {
        fStopHz = next;
        if (fStopHz <= fStartHz) {
            fStartHz = Math.max(1e-3, fStopHz / 100);
            fStartField.setValue(fStartHz);
        }
        if (component) {
            component.props.fStopHz = fStopHz;
            callbacks.onMutate?.(true, false);
        }
        runSweep();
    });
    const ppdField = div("lePropField");
    ppdField.appendChild(el("label", undefined, tr("Точок/дек", "Pts/dec")));
    const ppdInput = el("input");
    ppdInput.type = "number";
    ppdInput.min = "5";
    ppdInput.max = "200";
    ppdInput.step = "5";
    ppdInput.value = String(pointsPerDecade);
    ppdInput.addEventListener("change", () => {
        pointsPerDecade = clamp(Math.round(Number(ppdInput.value) || 25), 5, 200);
        ppdInput.value = String(pointsPerDecade);
        if (component) {
            component.props.pointsPerDecade = pointsPerDecade;
            callbacks.onMutate?.(true, false);
        }
        runSweep();
    });
    ppdField.appendChild(ppdInput);
    const dbMinField = div("lePropField");
    dbMinField.appendChild(el("label", undefined, "dB min"));
    const dbMinInput = el("input");
    dbMinInput.type = "number";
    dbMinInput.step = "10";
    dbMinInput.value = String(dbMin);
    dbMinInput.addEventListener("change", () => {
        const val = Number(dbMinInput.value);
        if (!Number.isFinite(val))
            return;
        dbMin = clamp(val, -180, dbMax - 10);
        dbMinInput.value = String(dbMin);
        if (component)
            component.props.dbMin = dbMin;
        renderPlot();
    });
    dbMinField.appendChild(dbMinInput);
    const dbMaxField = div("lePropField");
    dbMaxField.appendChild(el("label", undefined, "dB max"));
    const dbMaxInput = el("input");
    dbMaxInput.type = "number";
    dbMaxInput.step = "10";
    dbMaxInput.value = String(dbMax);
    dbMaxInput.addEventListener("change", () => {
        const val = Number(dbMaxInput.value);
        if (!Number.isFinite(val))
            return;
        dbMax = clamp(val, dbMin + 10, 140);
        dbMaxInput.value = String(dbMax);
        if (component)
            component.props.dbMax = dbMax;
        renderPlot();
    });
    dbMaxField.appendChild(dbMaxInput);
    const terminalStrip = createTerminalStrip([
        { pin: "IN+", label: "IN+", color: "#d92626", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("IN+") : undefined },
        { pin: "IN-", label: "IN−", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("IN-") : undefined },
        { pin: "OUT+", label: "OUT+", color: "#2563eb", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("OUT+") : undefined },
        { pin: "OUT-", label: "OUT−", color: "#1f2937", getNet: callbacks.getTerminalNet ? () => callbacks.getTerminalNet("OUT-") : undefined },
    ]);
    controlsGrid.append(fStartField.wrap, fStopField.wrap, ppdField, dbMinField, dbMaxField);
    panel.append(toolbar, plotWrap, readoutsBar, controlsGrid, terminalStrip.el);
    const mapFreqX = (freq) => {
        const logMin = Math.log10(Math.max(1e-6, fStartHz));
        const logMax = Math.log10(Math.max(fStartHz * 1.01, fStopHz));
        const ratio = (Math.log10(Math.max(1e-6, freq)) - logMin) / Math.max(1e-9, logMax - logMin);
        return PAD_L + clamp(ratio, 0, 1) * INNER_W;
    };
    const mapDbY = (db) => {
        const safeDb = Number.isFinite(db) ? clamp(db, dbMin, dbMax) : dbMin;
        const ratio = (safeDb - dbMin) / Math.max(1, dbMax - dbMin);
        return PAD_T + (1 - ratio) * INNER_H;
    };
    const mapPhaseY = (deg) => {
        const safeDeg = Number.isFinite(deg) ? clamp(deg, -180, 180) : 0;
        const ratio = (safeDeg + 180) / 360;
        return PAD_T + (1 - ratio) * INNER_H;
    };
    const updateCursorOverlay = () => {
        const pts = lastResult.points;
        if (!pts.length || cursorIndex < 0 || cursorIndex >= pts.length) {
            cursorLine.setAttribute("display", "none");
            cursorMagDot.setAttribute("display", "none");
            cursorPhaseDot.setAttribute("display", "none");
            rFreq.textContent = "f = —";
            rMag.textContent = "АЧХ = —";
            rPhase.textContent = "ФЧХ = —";
            rGain.textContent = "|H| = —";
            return;
        }
        const pt = pts[cursorIndex];
        const cx = mapFreqX(pt.freqHz);
        cursorLine.setAttribute("display", "");
        cursorLine.setAttribute("x1", cx.toFixed(1));
        cursorLine.setAttribute("x2", cx.toFixed(1));
        if (viewMode === "mag" || viewMode === "both") {
            cursorMagDot.setAttribute("display", "");
            cursorMagDot.setAttribute("cx", cx.toFixed(1));
            cursorMagDot.setAttribute("cy", mapDbY(pt.magDb).toFixed(1));
        }
        else {
            cursorMagDot.setAttribute("display", "none");
        }
        if (viewMode === "phase" || viewMode === "both") {
            cursorPhaseDot.setAttribute("display", "");
            cursorPhaseDot.setAttribute("cx", cx.toFixed(1));
            cursorPhaseDot.setAttribute("cy", mapPhaseY(pt.phaseDeg).toFixed(1));
        }
        else {
            cursorPhaseDot.setAttribute("display", "none");
        }
        rFreq.textContent = `f = ${formatFreqShort(pt.freqHz)}`;
        rMag.textContent = `АЧХ = ${Number.isFinite(pt.magDb) ? `${pt.magDb.toFixed(2)} dB` : "-∞ dB"}`;
        rPhase.textContent = `ФЧХ = ${Number.isFinite(pt.phaseDeg) ? `${pt.phaseDeg.toFixed(1)}°` : "—"}`;
        rGain.textContent = `|H| = ${Number.isFinite(pt.gainLinear) ? pt.gainLinear.toPrecision(4) : "—"}`;
    };
    const renderPlot = () => {
        bgLayer.replaceChildren();
        curveLayer.replaceChildren();
        const outerBg = reverseBg ? "#ffffff" : "#0a1017";
        const innerBg = reverseBg ? "#ffffff" : "#0d1620";
        const borderCol = reverseBg ? "#64748b" : "#29394a";
        const majorGridCol = reverseBg ? "#cbd5e1" : "#233547";
        const minorGridCol = reverseBg ? "#eef2f6" : "#14202d";
        const hGridCol = reverseBg ? "#cbd5e1" : "#1c2c3d";
        const axisLabelCol = reverseBg ? "#334155" : "#8da2b8";
        const magCol = reverseBg ? "#047857" : "#3ee88a";
        const magTextCol = reverseBg ? "#047857" : "#5ee89c";
        const phaseCol = reverseBg ? "#b45309" : "#f5b841";
        const refZeroCol = reverseBg ? "#64748b" : "#2d5244";
        const cutoffCol = reverseBg ? "#0369a1" : "#38bdf8";
        cursorLine.setAttribute("stroke", reverseBg ? "#1e293b" : "#e2e8f0");
        cursorMagDot.setAttribute("fill", magCol);
        cursorMagDot.setAttribute("stroke", outerBg);
        cursorPhaseDot.setAttribute("fill", phaseCol);
        cursorPhaseDot.setAttribute("stroke", outerBg);
        bgLayer.appendChild(svgEl("rect", { x: 0, y: 0, width: PLOT_W, height: PLOT_H, fill: outerBg }));
        bgLayer.appendChild(svgEl("rect", { x: PAD_L, y: PAD_T, width: INNER_W, height: INNER_H, fill: innerBg, stroke: borderCol, "stroke-width": 1 }));
        // Logarithmic decade grid lines (major + minor 2..9)
        const minExp = Math.floor(Math.log10(Math.max(1e-6, fStartHz)));
        const maxExp = Math.ceil(Math.log10(Math.max(fStartHz * 10, fStopHz)));
        for (let exp = minExp; exp <= maxExp; exp += 1) {
            const decFreq = 10 ** exp;
            if (decFreq >= fStartHz * 0.999 && decFreq <= fStopHz * 1.001) {
                const x = mapFreqX(decFreq);
                bgLayer.appendChild(svgEl("line", { x1: x, y1: PAD_T, x2: x, y2: PAD_T + INNER_H, stroke: majorGridCol, "stroke-width": 1 }));
                bgLayer.appendChild(svgEl("text", {
                    x,
                    y: PLOT_H - 12,
                    "text-anchor": "middle",
                    fill: axisLabelCol,
                    "font-size": 9.5,
                    "font-family": "ui-monospace, Consolas, monospace",
                }, formatFreqShort(decFreq)));
            }
            for (let m = 2; m <= 9; m += 1) {
                const subFreq = m * decFreq;
                if (subFreq > fStartHz && subFreq < fStopHz) {
                    const x = mapFreqX(subFreq);
                    bgLayer.appendChild(svgEl("line", { x1: x, y1: PAD_T, x2: x, y2: PAD_T + INNER_H, stroke: minorGridCol, "stroke-width": 0.8 }));
                }
            }
        }
        // Horizontal grid lines (Magnitude dB on left, Phase ° on right)
        const hDivs = 4;
        for (let i = 0; i <= hDivs; i += 1) {
            const frac = i / hDivs;
            const y = PAD_T + frac * INNER_H;
            bgLayer.appendChild(svgEl("line", { x1: PAD_L, y1: y, x2: PAD_L + INNER_W, y2: y, stroke: hGridCol, "stroke-width": 1 }));
            if (viewMode === "mag" || viewMode === "both") {
                const dbVal = dbMax - frac * (dbMax - dbMin);
                bgLayer.appendChild(svgEl("text", {
                    x: PAD_L - 6,
                    y: y + 3,
                    "text-anchor": "end",
                    fill: magTextCol,
                    "font-size": 9.5,
                    "font-family": "ui-monospace, Consolas, monospace",
                }, `${Math.round(dbVal)} dB`));
            }
            if (viewMode === "phase" || viewMode === "both") {
                const degVal = 180 - frac * 360;
                bgLayer.appendChild(svgEl("text", {
                    x: PAD_L + INNER_W + 6,
                    y: y + 3,
                    "text-anchor": "start",
                    fill: phaseCol,
                    "font-size": 9.5,
                    "font-family": "ui-monospace, Consolas, monospace",
                }, `${Math.round(degVal)}°`));
            }
        }
        // 0 dB reference line
        if ((viewMode === "mag" || viewMode === "both") && dbMin < 0 && dbMax > 0) {
            const y0 = mapDbY(0);
            bgLayer.appendChild(svgEl("line", {
                x1: PAD_L,
                y1: y0,
                x2: PAD_L + INNER_W,
                y2: y0,
                stroke: refZeroCol,
                "stroke-dasharray": "5 3",
                "stroke-width": 1,
            }));
        }
        if (lastResult.error) {
            curveLayer.appendChild(svgEl("text", {
                x: PAD_L + INNER_W / 2,
                y: PAD_T + INNER_H / 2,
                "text-anchor": "middle",
                fill: reverseBg ? "#dc2626" : "#f87171",
                "font-size": 12,
                "font-weight": 600,
            }, lastResult.error));
            updateCursorOverlay();
            return;
        }
        const pts = lastResult.points;
        if (!pts.length) {
            curveLayer.appendChild(svgEl("text", {
                x: PAD_L + INNER_W / 2,
                y: PAD_T + INNER_H / 2,
                "text-anchor": "middle",
                fill: axisLabelCol,
                "font-size": 12,
            }, tr("Натисніть «Розрахувати» для побудови АЧХ/ФЧХ", "Click \"Calculate\" to plot Bode response")));
            updateCursorOverlay();
            return;
        }
        // -3 dB cutoff marker
        if (lastResult.cutoff3dBHz !== null && Number.isFinite(lastResult.cutoff3dBHz)) {
            const fcX = mapFreqX(lastResult.cutoff3dBHz);
            curveLayer.appendChild(svgEl("line", {
                x1: fcX,
                y1: PAD_T,
                x2: fcX,
                y2: PAD_T + INNER_H,
                stroke: cutoffCol,
                "stroke-dasharray": "4 3",
                "stroke-width": 1.2,
            }));
            curveLayer.appendChild(svgEl("text", {
                x: clamp(fcX + 4, PAD_L + 4, PAD_L + INNER_W - 72),
                y: PAD_T + 13,
                fill: cutoffCol,
                "font-size": 10,
                "font-weight": 700,
                "font-family": "ui-monospace, Consolas, monospace",
            }, `f-3dB ${formatFreqShort(lastResult.cutoff3dBHz)}`));
        }
        // Magnitude curve
        if (viewMode === "mag" || viewMode === "both") {
            const d = pts
                .map((pt, i) => `${i === 0 ? "M" : "L"}${mapFreqX(pt.freqHz).toFixed(2)} ${mapDbY(pt.magDb).toFixed(2)}`)
                .join(" ");
            curveLayer.appendChild(svgEl("path", { d, fill: "none", stroke: magCol, "stroke-width": 2, "stroke-linejoin": "round" }));
        }
        // Phase curve
        if (viewMode === "phase" || viewMode === "both") {
            const d = pts
                .map((pt, i) => `${i === 0 ? "M" : "L"}${mapFreqX(pt.freqHz).toFixed(2)} ${mapPhaseY(pt.phaseDeg).toFixed(2)}`)
                .join(" ");
            curveLayer.appendChild(svgEl("path", {
                d,
                fill: "none",
                stroke: phaseCol,
                "stroke-width": 1.75,
                "stroke-dasharray": viewMode === "both" ? "5 3" : "none",
                "stroke-linejoin": "round",
            }));
        }
        updateCursorOverlay();
    };
    const pickCursorFromPointer = (clientX) => {
        const pts = lastResult.points;
        if (!pts.length)
            return;
        const rect = plotSvg.getBoundingClientRect();
        if (rect.width <= 0)
            return;
        const svgX = ((clientX - rect.left) / rect.width) * PLOT_W;
        const frac = clamp((svgX - PAD_L) / INNER_W, 0, 1);
        const logMin = Math.log10(Math.max(1e-6, fStartHz));
        const logMax = Math.log10(Math.max(fStartHz * 1.01, fStopHz));
        const targetFreq = 10 ** (logMin + frac * (logMax - logMin));
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < pts.length; i += 1) {
            const dist = Math.abs(Math.log10(Math.max(1e-6, pts[i].freqHz)) - Math.log10(targetFreq));
            if (dist < bestDist) {
                bestDist = dist;
                bestIdx = i;
            }
        }
        cursorIndex = bestIdx;
        updateCursorOverlay();
    };
    let draggingCursor = false;
    plotSvg.addEventListener("pointerdown", (e) => {
        if (e.button !== 0)
            return;
        draggingCursor = true;
        safeSetPointerCapture(plotSvg, e.pointerId);
        pickCursorFromPointer(e.clientX);
    });
    plotSvg.addEventListener("pointermove", (e) => {
        if (!draggingCursor)
            return;
        pickCursorFromPointer(e.clientX);
    });
    const stopCursorDrag = (e) => {
        if (!draggingCursor)
            return;
        draggingCursor = false;
        safeReleasePointerCapture(plotSvg, e.pointerId);
    };
    plotSvg.addEventListener("pointerup", stopCursorDrag);
    plotSvg.addEventListener("pointercancel", stopCursorDrag);
    const runSweep = () => {
        terminalStrip.update();
        lastResult = callbacks.runAcSweep({
            fStartHz,
            fStopHz,
            pointsPerDecade,
            componentId: component?.id,
        });
        cutoffBadge.textContent = lastResult.cutoff3dBHz !== null && Number.isFinite(lastResult.cutoff3dBHz)
            ? `f₋₃dB: ${formatFreqShort(lastResult.cutoff3dBHz)}`
            : "f₋₃dB: —";
        peakBadge.textContent = lastResult.points.length && Number.isFinite(lastResult.peakMagDb)
            ? `${tr("Пік", "Peak")}: ${lastResult.peakMagDb.toFixed(1)} dB`
            : `${tr("Пік", "Peak")}: —`;
        cursorIndex = lastResult.points.length ? Math.floor(lastResult.points.length / 2) : -1;
        renderPlot();
    };
    reverseBtn.addEventListener("click", () => {
        reverseBg = !reverseBg;
        if (component) {
            component.props.reverseBg = reverseBg;
            callbacks.onMutate?.(false, false);
        }
        plotWrap.classList.toggle("reverseBg", reverseBg);
        plotSvg.classList.toggle("reverseBg", reverseBg);
        reverseBtn.classList.toggle("active", reverseBg);
        reverseBtn.textContent = reverseBg ? tr("Фон: Білий", "BG: White") : tr("Фон: Екран", "BG: Screen");
        renderPlot();
    });
    calcBtn.addEventListener("click", () => {
        const vStart = fStartField.validate();
        const vStop = fStopField.validate();
        if (vStart === null || vStop === null)
            return;
        fStartHz = vStart;
        fStopHz = vStop <= vStart ? Math.min(1e9, vStart * 100) : vStop;
        fStartField.setValue(fStartHz);
        fStopField.setValue(fStopHz);
        pointsPerDecade = clamp(Math.round(Number(ppdInput.value) || 25), 5, 200);
        ppdInput.value = String(pointsPerDecade);
        if (component) {
            component.props.fStartHz = fStartHz;
            component.props.fStopHz = fStopHz;
            component.props.pointsPerDecade = pointsPerDecade;
        }
        runSweep();
    });
    exportBtn.addEventListener("click", () => {
        const serialized = serializeStandaloneSvg(plotSvg, PLOT_W, PLOT_H);
        downloadBlob(serialized, "bode-plot.svg", "image/svg+xml;charset=utf-8");
    });
    exportCsvBtn.addEventListener("click", () => {
        if (!lastResult.points.length)
            return;
        const header = ["Frequency (Hz)", "Magnitude (dB)", "Phase (deg)", "Gain |H|"].map(csvEscape).join(",");
        const lines = [
            header,
            ...lastResult.points.map((pt) => `${pt.freqHz},${pt.magDb},${pt.phaseDeg},${pt.gainLinear}`),
        ];
        downloadBlob(`\uFEFF${lines.join("\r\n")}`, "bode-plot.csv", "text/csv;charset=utf-8");
    });
    const win = winMgr.openWindow({
        id: winId,
        badge: "XBP",
        title: winTitle,
        content: panel,
        width: 600,
        height: 478,
        minWidth: 440,
        minHeight: 380,
        resizable: true,
        onUpdate: () => {
            // Bode sweep is on-demand so tick loop never stalls the UI; only terminal net badges refresh
            terminalStrip.update();
        },
        onClose: callbacks.onClose,
    });
    runSweep();
    const handle = {
        window: win,
        refresh: () => {
            terminalStrip.update();
        },
        close: () => win.close(),
    };
    activePanelHandles.set(win, handle);
    return handle;
}
const SWEEPABLE_DEFAULTS = {
    A_VDC: [{ key: "voltage", label: "Напруга", unit: "В", defaultStart: 0, defaultStop: 10 }],
    A_BATTERY: [{ key: "voltage", label: "Напруга", unit: "В", defaultStart: 0, defaultStop: 12 }],
    A_IDC: [{ key: "current", label: "Струм", unit: "А", defaultStart: 0, defaultStop: 0.05 }],
    A_RESISTOR: [{ key: "resistance", label: "Опір", unit: "Ω", defaultStart: 100, defaultStop: 10000 }],
    A_POTENTIOMETER: [
        { key: "position", label: "Положення", unit: "%", defaultStart: 0, defaultStop: 1 },
        { key: "resistance", label: "Повний опір", unit: "Ω", defaultStart: 1000, defaultStop: 100000 },
    ],
    A_NTC: [{ key: "temperatureC", label: "Температура", unit: "°C", defaultStart: -20, defaultStop: 120 }],
    A_PTC: [{ key: "temperatureC", label: "Температура", unit: "°C", defaultStart: -20, defaultStop: 120 }],
    A_LDR: [{ key: "illumination", label: "Освітленість", unit: "%", defaultStart: 0, defaultStop: 1 }],
    A_SOLAR_CELL: [{ key: "illumination", label: "Освітленість", unit: "%", defaultStart: 0, defaultStop: 1 }],
};
function discoverSweepSources(circuit) {
    if (!circuit)
        return [];
    const out = [];
    for (const comp of circuit.components) {
        const params = SWEEPABLE_DEFAULTS[comp.kind];
        if (!params)
            continue;
        out.push({
            componentId: comp.id,
            label: `${comp.label} (${getAnalogDefinition(comp.kind)?.title ?? comp.kind})`,
            kind: comp.kind,
            parameters: params,
        });
    }
    return out;
}
function discoverSweepProbes(circuit) {
    if (!circuit)
        return [];
    const out = [];
    for (const comp of circuit.components) {
        if (!isAnalogKind(comp.kind) || comp.kind === "A_GND")
            continue;
        const pins = getComponentPins(comp);
        for (const pin of pins) {
            out.push({
                id: `${comp.id}:${pin.id}`,
                label: `U(${comp.label}.${pin.label || pin.id})`,
                kind: "voltage",
                unit: "V",
                componentId: comp.id,
                pinId: pin.id,
            });
        }
        out.push({
            id: comp.id,
            label: `I(${comp.label})`,
            kind: "current",
            unit: "A",
            componentId: comp.id,
        });
        out.push({
            id: comp.id,
            label: `P(${comp.label})`,
            kind: "power",
            unit: "W",
            componentId: comp.id,
        });
    }
    return out;
}
export function openDcSweepPanel(winMgr, callbacks) {
    const winId = "analysis:dcsweep";
    const winTitle = tr("DC Sweep / ВАХ", "DC Sweep");
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    const panel = div("leBenchPanel");
    let sources = [];
    let probes = [];
    let lastResult = { points: [], xLabel: "X", xUnit: "V", yLabel: "Y", yUnit: "A" };
    let hoverIdx = -1;
    let reverseBg = false;
    // Row 1: Source & Parameter
    const row1 = div("lePropGrid2");
    const srcField = div("lePropField");
    srcField.appendChild(el("label", undefined, tr("Елемент розгортки", "Sweep Source")));
    const srcSelect = el("select");
    srcField.appendChild(srcSelect);
    const paramField = div("lePropField");
    paramField.appendChild(el("label", undefined, tr("Параметр", "Parameter")));
    const paramSelect = el("select");
    paramField.appendChild(paramSelect);
    row1.append(srcField, paramField);
    // Row 2: Start, Stop, Steps
    const row2 = div("lePropGrid3");
    const startField = div("lePropField");
    startField.appendChild(el("label", undefined, tr("Початок (Start)", "Start")));
    const startInput = el("input");
    startInput.type = "text";
    startInput.value = "0";
    const startErr = div("logicFieldError hidden");
    startField.append(startInput, startErr);
    const stopField = div("lePropField");
    stopField.appendChild(el("label", undefined, tr("Кінець (Stop)", "Stop")));
    const stopInput = el("input");
    stopInput.type = "text";
    stopInput.value = "10";
    const stopErr = div("logicFieldError hidden");
    stopField.append(stopInput, stopErr);
    const stepsField = div("lePropField");
    stepsField.appendChild(el("label", undefined, tr("Кроків (10–200)", "Steps (10–200)")));
    const stepsInput = el("input");
    stepsInput.type = "number";
    stepsInput.min = "10";
    stepsInput.max = "200";
    stepsInput.value = "50";
    stepsField.appendChild(stepsInput);
    row2.append(startField, stopField, stepsField);
    // Row 3: Probe kind, Probe target, Actions
    const row3 = div("leBenchToolbar");
    const probeKindSelect = el("select");
    probeKindSelect.style.height = "26px";
    probeKindSelect.style.borderRadius = "4px";
    probeKindSelect.style.border = "1px solid var(--le-input-border, #aeb6c1)";
    probeKindSelect.style.background = "var(--le-input-bg, #fff)";
    probeKindSelect.style.color = "var(--le-text, #1f2832)";
    probeKindSelect.style.fontSize = "11px";
    probeKindSelect.style.padding = "0 6px";
    for (const [val, txt] of [
        ["voltage", tr("Напруга вузла", "Node Voltage")],
        ["current", tr("Струм елемента", "Branch Current")],
        ["power", tr("Потужність", "Power")],
    ]) {
        const o = el("option", undefined, txt);
        o.value = val;
        probeKindSelect.appendChild(o);
    }
    const probeTargetSelect = el("select");
    probeTargetSelect.style.flex = "1 1 130px";
    probeTargetSelect.style.height = "26px";
    probeTargetSelect.style.borderRadius = "4px";
    probeTargetSelect.style.border = "1px solid var(--le-input-border, #aeb6c1)";
    probeTargetSelect.style.background = "var(--le-input-bg, #fff)";
    probeTargetSelect.style.color = "var(--le-text, #1f2832)";
    probeTargetSelect.style.fontSize = "11px";
    probeTargetSelect.style.padding = "0 6px";
    const refreshBtn = btn("↻", "leBenchBtn", tr("Оновити список компонентів схеми", "Refresh circuit components"));
    refreshBtn.addEventListener("click", () => refreshDropdowns());
    const runBtn = btn(tr("Побудувати", "Plot"), "leBenchBtn primary");
    const reverseBtn = btn(tr("Фон: Екран", "BG: Screen"), "leBenchBtn tiny", tr("Інвертувати фон графіка (Екран / Білий для друку)", "Toggle plot background (Screen / White for print)"));
    const svgBtn = btn(tr("Експорт SVG", "Export SVG"), "leBenchBtn tiny");
    const csvBtn = btn(tr("Експорт CSV", "Export CSV"), "leBenchBtn tiny");
    row3.append(probeKindSelect, probeTargetSelect, refreshBtn, runBtn, reverseBtn, svgBtn, csvBtn);
    // Dark SVG X-Y plot
    const PLOT_W = 600;
    const PLOT_H = 256;
    const PAD_L = 58;
    const PAD_R = 18;
    const PAD_T = 18;
    const PAD_B = 34;
    const INNER_W = PLOT_W - PAD_L - PAD_R;
    const INNER_H = PLOT_H - PAD_T - PAD_B;
    const plotWrap = div("lePlotWrap");
    const plotSvg = svgEl("svg", {
        class: "lePlotSvg",
        viewBox: `0 0 ${PLOT_W} ${PLOT_H}`,
        preserveAspectRatio: "none",
    });
    const bgLayer = svgEl("g");
    const curveLayer = svgEl("g");
    const crossLayer = svgEl("g", { style: "pointer-events:none" });
    const crossV = svgEl("line", { y1: PAD_T, y2: PAD_T + INNER_H, stroke: "#cbd5e1", "stroke-width": 1, "stroke-dasharray": "4 3", display: "none" });
    const crossH = svgEl("line", { x1: PAD_L, x2: PAD_L + INNER_W, stroke: "#cbd5e1", "stroke-width": 1, "stroke-dasharray": "4 3", display: "none" });
    const crossDot = svgEl("circle", { r: 4.5, fill: "#38bdf8", stroke: "#0b1118", "stroke-width": 1.5, display: "none" });
    crossLayer.append(crossV, crossH, crossDot);
    plotSvg.append(bgLayer, curveLayer, crossLayer);
    plotWrap.appendChild(plotSvg);
    const readoutBar = div("lePlotReadouts");
    const rX = el("span", undefined, "X = —");
    const rY = el("span", undefined, "Y = —");
    const rSlope = el("span", undefined, "dY/dX = —");
    rX.style.color = "#38bdf8";
    rY.style.color = "#4ade80";
    readoutBar.append(rX, rY, rSlope);
    panel.append(row1, row2, row3, plotWrap, readoutBar);
    let xMin = 0;
    let xMax = 10;
    let yMin = 0;
    let yMax = 1;
    const mapX = (x) => PAD_L + ((x - xMin) / Math.max(1e-15, xMax - xMin)) * INNER_W;
    const mapY = (y) => PAD_T + (1 - (y - yMin) / Math.max(1e-15, yMax - yMin)) * INNER_H;
    const syncParameters = () => {
        const src = sources.find((s) => s.componentId === srcSelect.value);
        const prevParam = paramSelect.value;
        paramSelect.replaceChildren();
        if (!src)
            return;
        for (const p of src.parameters) {
            const o = el("option", undefined, `${p.label}${p.unit ? ` (${p.unit})` : ""}`);
            o.value = p.key;
            paramSelect.appendChild(o);
        }
        if (src.parameters.some((p) => p.key === prevParam)) {
            paramSelect.value = prevParam;
        }
        else if (src.parameters.length > 0) {
            paramSelect.value = src.parameters[0].key;
            const def = src.parameters[0];
            startInput.value = formatEngineering(def.defaultStart, def.unit);
            stopInput.value = formatEngineering(def.defaultStop, def.unit);
        }
    };
    const syncProbeTargets = () => {
        const kind = probeKindSelect.value;
        const filtered = probes.filter((p) => p.kind === kind);
        const prev = probeTargetSelect.value;
        probeTargetSelect.replaceChildren();
        for (const p of filtered) {
            const o = el("option", undefined, p.label);
            o.value = p.id;
            probeTargetSelect.appendChild(o);
        }
        if (filtered.some((p) => p.id === prev)) {
            probeTargetSelect.value = prev;
        }
    };
    const refreshDropdowns = () => {
        const prevSrc = srcSelect.value;
        sources = callbacks.getSources ? callbacks.getSources() : discoverSweepSources(callbacks.getCircuit?.());
        probes = callbacks.getProbes ? callbacks.getProbes() : discoverSweepProbes(callbacks.getCircuit?.());
        srcSelect.replaceChildren();
        if (!sources.length) {
            const o = el("option", undefined, tr("— Немає джерел / елементів —", "— No sweepable sources —"));
            o.value = "";
            srcSelect.appendChild(o);
        }
        else {
            for (const s of sources) {
                const o = el("option", undefined, s.label);
                o.value = s.componentId;
                srcSelect.appendChild(o);
            }
            if (sources.some((s) => s.componentId === prevSrc)) {
                srcSelect.value = prevSrc;
            }
        }
        syncParameters();
        syncProbeTargets();
    };
    srcSelect.addEventListener("change", syncParameters);
    paramSelect.addEventListener("change", () => {
        const src = sources.find((s) => s.componentId === srcSelect.value);
        const p = src?.parameters.find((item) => item.key === paramSelect.value);
        if (p) {
            startInput.value = formatEngineering(p.defaultStart, p.unit);
            stopInput.value = formatEngineering(p.defaultStop, p.unit);
        }
    });
    probeKindSelect.addEventListener("change", syncProbeTargets);
    const updateCrosshair = () => {
        const pts = lastResult.points;
        if (!pts.length || hoverIdx < 0 || hoverIdx >= pts.length) {
            crossV.setAttribute("display", "none");
            crossH.setAttribute("display", "none");
            crossDot.setAttribute("display", "none");
            rX.textContent = "X = —";
            rY.textContent = "Y = —";
            rSlope.textContent = "ΔY/ΔX = —";
            return;
        }
        const pt = pts[hoverIdx];
        const cx = mapX(pt.x);
        const cy = mapY(pt.y);
        crossV.setAttribute("display", "");
        crossV.setAttribute("x1", cx.toFixed(1));
        crossV.setAttribute("x2", cx.toFixed(1));
        crossH.setAttribute("display", "");
        crossH.setAttribute("y1", cy.toFixed(1));
        crossH.setAttribute("y2", cy.toFixed(1));
        crossDot.setAttribute("display", "");
        crossDot.setAttribute("cx", cx.toFixed(1));
        crossDot.setAttribute("cy", cy.toFixed(1));
        rX.textContent = `${lastResult.xLabel} = ${formatCompact(pt.x, lastResult.xUnit, 4)}`;
        rY.textContent = `${lastResult.yLabel} = ${formatCompact(pt.y, lastResult.yUnit, 4)}`;
        if (pts.length >= 2) {
            const i0 = Math.max(0, hoverIdx - 1);
            const i1 = Math.min(pts.length - 1, hoverIdx + 1);
            const dx = pts[i1].x - pts[i0].x;
            const dy = pts[i1].y - pts[i0].y;
            rSlope.textContent = Math.abs(dx) > 1e-15 ? `ΔY/ΔX = ${formatCompact(dy / dx, "", 3)}` : "ΔY/ΔX = ∞";
        }
        else {
            rSlope.textContent = "ΔY/ΔX = —";
        }
    };
    const renderPlot = () => {
        bgLayer.replaceChildren();
        curveLayer.replaceChildren();
        const outerBg = reverseBg ? "#ffffff" : "#0a1017";
        const innerBg = reverseBg ? "#ffffff" : "#0d1620";
        const borderCol = reverseBg ? "#64748b" : "#29394a";
        const gridCol = reverseBg ? "#cbd5e1" : "#1b2b3b";
        const zeroCol = reverseBg ? "#475569" : "#3b526b";
        const labelCol = reverseBg ? "#334155" : "#8da2b8";
        const traceCol = reverseBg ? "#1d4ed8" : "#38bdf8";
        const dotCol = reverseBg ? "#2563eb" : "#7dd3fc";
        const crossCol = reverseBg ? "#334155" : "#cbd5e1";
        crossV.setAttribute("stroke", crossCol);
        crossH.setAttribute("stroke", crossCol);
        crossDot.setAttribute("fill", traceCol);
        crossDot.setAttribute("stroke", outerBg);
        bgLayer.appendChild(svgEl("rect", { x: 0, y: 0, width: PLOT_W, height: PLOT_H, fill: outerBg }));
        bgLayer.appendChild(svgEl("rect", { x: PAD_L, y: PAD_T, width: INNER_W, height: INNER_H, fill: innerBg, stroke: borderCol, "stroke-width": 1 }));
        if (lastResult.error) {
            curveLayer.appendChild(svgEl("text", {
                x: PAD_L + INNER_W / 2,
                y: PAD_T + INNER_H / 2,
                "text-anchor": "middle",
                fill: reverseBg ? "#dc2626" : "#f87171",
                "font-size": 12,
                "font-weight": 600,
            }, lastResult.error));
            updateCrosshair();
            return;
        }
        const pts = lastResult.points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
        if (!pts.length) {
            curveLayer.appendChild(svgEl("text", {
                x: PAD_L + INNER_W / 2,
                y: PAD_T + INNER_H / 2,
                "text-anchor": "middle",
                fill: labelCol,
                "font-size": 12,
            }, tr("Виберіть елемент і натисніть «Побудувати»", "Select a source and click \"Plot\"")));
            updateCrosshair();
            return;
        }
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const p of pts) {
            if (p.x < minX)
                minX = p.x;
            if (p.x > maxX)
                maxX = p.x;
            if (p.y < minY)
                minY = p.y;
            if (p.y > maxY)
                maxY = p.y;
        }
        if (Math.abs(maxX - minX) < 1e-12) {
            minX -= 1;
            maxX += 1;
        }
        if (Math.abs(maxY - minY) < 1e-12) {
            const pad = Math.max(0.5, Math.abs(minY) * 0.2);
            minY -= pad;
            maxY += pad;
        }
        else {
            const padY = (maxY - minY) * 0.08;
            minY -= padY;
            maxY += padY;
        }
        xMin = minX;
        xMax = maxX;
        yMin = minY;
        yMax = maxY;
        // Grid & ticks
        for (let i = 0; i <= 5; i += 1) {
            const f = i / 5;
            const gx = PAD_L + f * INNER_W;
            const valX = xMin + f * (xMax - xMin);
            bgLayer.appendChild(svgEl("line", { x1: gx, y1: PAD_T, x2: gx, y2: PAD_T + INNER_H, stroke: gridCol, "stroke-width": 1 }));
            bgLayer.appendChild(svgEl("text", {
                x: gx,
                y: PLOT_H - 12,
                "text-anchor": "middle",
                fill: labelCol,
                "font-size": 9.5,
                "font-family": "ui-monospace, Consolas, monospace",
            }, formatEngSpaced(valX, lastResult.xUnit)));
        }
        for (let i = 0; i <= 4; i += 1) {
            const f = i / 4;
            const gy = PAD_T + f * INNER_H;
            const valY = yMax - f * (yMax - yMin);
            bgLayer.appendChild(svgEl("line", { x1: PAD_L, y1: gy, x2: PAD_L + INNER_W, y2: gy, stroke: gridCol, "stroke-width": 1 }));
            bgLayer.appendChild(svgEl("text", {
                x: PAD_L - 6,
                y: gy + 3,
                "text-anchor": "end",
                fill: labelCol,
                "font-size": 9.5,
                "font-family": "ui-monospace, Consolas, monospace",
            }, formatEngSpaced(valY, lastResult.yUnit)));
        }
        // Highlight X=0 and Y=0 axes if inside plot bounds
        if (xMin < 0 && xMax > 0) {
            const zx = mapX(0);
            bgLayer.appendChild(svgEl("line", { x1: zx, y1: PAD_T, x2: zx, y2: PAD_T + INNER_H, stroke: zeroCol, "stroke-width": 1.2 }));
        }
        if (yMin < 0 && yMax > 0) {
            const zy = mapY(0);
            bgLayer.appendChild(svgEl("line", { x1: PAD_L, y1: zy, x2: PAD_L + INNER_W, y2: zy, stroke: zeroCol, "stroke-width": 1.2 }));
        }
        // Curve polyline
        const d = pts
            .map((p, idx) => `${idx === 0 ? "M" : "L"}${mapX(p.x).toFixed(2)} ${mapY(p.y).toFixed(2)}`)
            .join(" ");
        curveLayer.appendChild(svgEl("path", { d, fill: "none", stroke: traceCol, "stroke-width": 2.1, "stroke-linejoin": "round" }));
        if (pts.length <= 45) {
            for (const p of pts) {
                curveLayer.appendChild(svgEl("circle", { cx: mapX(p.x).toFixed(1), cy: mapY(p.y).toFixed(1), r: 2.2, fill: dotCol }));
            }
        }
        updateCrosshair();
    };
    const trackPointer = (clientX) => {
        const pts = lastResult.points;
        if (!pts.length)
            return;
        const rect = plotSvg.getBoundingClientRect();
        if (rect.width <= 0)
            return;
        const svgX = ((clientX - rect.left) / rect.width) * PLOT_W;
        const frac = clamp((svgX - PAD_L) / INNER_W, 0, 1);
        const targetX = xMin + frac * (xMax - xMin);
        let best = 0;
        let bestDist = Infinity;
        for (let i = 0; i < pts.length; i += 1) {
            const d = Math.abs(pts[i].x - targetX);
            if (d < bestDist) {
                bestDist = d;
                best = i;
            }
        }
        hoverIdx = best;
        updateCrosshair();
    };
    plotSvg.addEventListener("pointermove", (e) => trackPointer(e.clientX));
    plotSvg.addEventListener("pointerdown", (e) => {
        if (e.button === 0)
            trackPointer(e.clientX);
    });
    const executeSweep = () => {
        const src = sources.find((s) => s.componentId === srcSelect.value);
        const param = src?.parameters.find((p) => p.key === paramSelect.value);
        if (!src || !param) {
            lastResult = { points: [], xLabel: "X", xUnit: "", yLabel: "Y", yUnit: "", error: tr("Оберіть елемент розгортки", "Select a sweep source") };
            renderPlot();
            return;
        }
        const isPct = param.unit === "%";
        const parseOpt = { unit: param.unit, max: isPct ? 1 : undefined };
        const normalizePctInput = (raw) => {
            const t = raw.trim();
            if (isPct && /^[+-]?\d+(?:[.,]\d+)?$/.test(t)) {
                const n = Number(t.replace(",", "."));
                if (Number.isFinite(n) && n > 1 && n <= 100)
                    return `${t}%`;
            }
            return t;
        };
        const parsedStart = parseEngineeringValue(normalizePctInput(startInput.value), parseOpt);
        const parsedStop = parseEngineeringValue(normalizePctInput(stopInput.value), parseOpt);
        const startOk = parsedStart.value !== null && !parsedStart.error;
        const stopOk = parsedStop.value !== null && !parsedStop.error;
        startInput.classList.toggle("invalid", !startOk);
        startErr.textContent = startOk ? "" : (parsedStart.error ?? tr("Некоректне значення", "Invalid value"));
        startErr.classList.toggle("hidden", startOk);
        stopInput.classList.toggle("invalid", !stopOk);
        stopErr.textContent = stopOk ? "" : (parsedStop.error ?? tr("Некоректне значення", "Invalid value"));
        stopErr.classList.toggle("hidden", stopOk);
        if (!startOk || !stopOk)
            return;
        const steps = clamp(Math.round(Number(stepsInput.value) || 50), 10, 200);
        stepsInput.value = String(steps);
        const probeKind = probeKindSelect.value;
        const probeTargetId = probeTargetSelect.value;
        if (!probeTargetId) {
            lastResult = { points: [], xLabel: param.label, xUnit: param.unit, yLabel: "Y", yUnit: "", error: tr("Оберіть об’єкт вимірювання", "Select a probe target") };
            renderPlot();
            return;
        }
        lastResult = callbacks.runDcSweep({
            sourceComponentId: src.componentId,
            parameterKey: param.key,
            startValue: parsedStart.value,
            stopValue: parsedStop.value,
            steps,
            probeKind,
            probeTargetId,
        });
        hoverIdx = lastResult.points.length ? Math.floor(lastResult.points.length / 2) : -1;
        renderPlot();
    };
    runBtn.addEventListener("click", executeSweep);
    reverseBtn.addEventListener("click", () => {
        reverseBg = !reverseBg;
        plotWrap.classList.toggle("reverseBg", reverseBg);
        plotSvg.classList.toggle("reverseBg", reverseBg);
        reverseBtn.classList.toggle("active", reverseBg);
        reverseBtn.textContent = reverseBg ? tr("Фон: Білий", "BG: White") : tr("Фон: Екран", "BG: Screen");
        renderPlot();
    });
    svgBtn.addEventListener("click", () => {
        const serialized = serializeStandaloneSvg(plotSvg, PLOT_W, PLOT_H);
        downloadBlob(serialized, "dc-sweep.svg", "image/svg+xml;charset=utf-8");
    });
    csvBtn.addEventListener("click", () => {
        if (!lastResult.points.length)
            return;
        const header = `${csvEscape(`${lastResult.xLabel} (${lastResult.xUnit})`)},${csvEscape(`${lastResult.yLabel} (${lastResult.yUnit})`)}`;
        const lines = [header, ...lastResult.points.map((p) => `${p.x},${p.y}`)];
        downloadBlob(`\uFEFF${lines.join("\r\n")}`, "dc-sweep.csv", "text/csv;charset=utf-8");
    });
    refreshDropdowns();
    renderPlot();
    const win = winMgr.openWindow({
        id: winId,
        badge: "DC",
        title: winTitle,
        content: panel,
        width: 580,
        height: 470,
        minWidth: 440,
        minHeight: 380,
        resizable: true,
        onFocus: refreshDropdowns,
        onClose: callbacks.onClose,
    });
    const handle = {
        window: win,
        refresh: () => {
            // Keep user's current plot; dropdowns refresh on reopen or manual rebuild
        },
        close: () => win.close(),
    };
    activePanelHandles.set(win, handle);
    return handle;
}
export function openLogicAnalyzerPanel(winMgr, component, callbacks) {
    const winId = `inst:xla:${component.id}`;
    const winTitle = `${component.label || "XLA1"} — ${tr("Логічний аналізатор", "Logic Analyzer")}`;
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    const getComp = () => callbacks.getComponent?.(component.id) ?? component;
    const zoomOptions = [0.5, 1, 2, 4];
    let timeZoom = (() => {
        const raw = finite(component.props.timeZoom, 1);
        return zoomOptions.includes(raw) ? raw : 1;
    })();
    let triggerChannel = String(component.props.triggerChannel ?? "None");
    let triggerEdge = String(component.props.triggerEdge ?? "rising") === "falling" ? "falling" : "rising";
    let cursorT1 = clamp(finite(component.props.cursorT1, 0.2), 0.02, 0.98);
    let cursorT2 = clamp(finite(component.props.cursorT2, 0.72), 0.02, 0.98);
    let reverseBg = component.props.reverseBg === true;
    const panel = div("leBenchPanel");
    // Top toolbar
    const toolbar = div("leBenchToolbar");
    const runBtn = btn(callbacks.isRunning?.() ? "⏸ Stop" : "▶ Run", "leBenchBtn tiny primary");
    runBtn.addEventListener("click", () => {
        callbacks.onToggleRun?.();
        syncRunBtn();
    });
    const clearBtn = btn(tr("Очистити", "Clear"), "leBenchBtn tiny");
    clearBtn.addEventListener("click", () => {
        callbacks.clearSamples?.(getComp());
        lastRenderSignature = "";
        refresh();
    });
    const zoomGroup = div("leBenchBtnGroup");
    const zoomBtns = new Map();
    for (const z of zoomOptions) {
        const b = btn(`${z}×`, `leBenchBtn tiny${z === timeZoom ? " active" : ""}`);
        b.addEventListener("click", () => {
            timeZoom = z;
            getComp().props.timeZoom = z;
            for (const [val, button] of zoomBtns.entries()) {
                button.classList.toggle("active", val === z);
            }
            callbacks.onMutate?.(false, false);
            lastRenderSignature = "";
            refresh();
        });
        zoomBtns.set(z, b);
        zoomGroup.appendChild(b);
    }
    const trigChanSel = el("select");
    trigChanSel.style.height = "21px";
    trigChanSel.style.fontSize = "10.5px";
    trigChanSel.style.borderRadius = "3px";
    trigChanSel.style.border = "1px solid var(--le-input-border, #aeb6c1)";
    trigChanSel.style.background = "var(--le-input-bg, #fff)";
    trigChanSel.style.color = "var(--le-text, #1f2832)";
    for (const ch of ["None", "CLK", "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"]) {
        const o = el("option", undefined, `Trig: ${ch}`);
        o.value = ch;
        trigChanSel.appendChild(o);
    }
    trigChanSel.value = triggerChannel;
    trigChanSel.addEventListener("change", () => {
        triggerChannel = trigChanSel.value;
        getComp().props.triggerChannel = triggerChannel;
        callbacks.onMutate?.(false, false);
        lastRenderSignature = "";
        refresh();
    });
    const trigEdgeBtn = btn(triggerEdge === "rising" ? tr("↗ Фронт", "↗ Rising") : tr("↘ Спад", "↘ Falling"), "leBenchBtn tiny");
    trigEdgeBtn.addEventListener("click", () => {
        triggerEdge = triggerEdge === "rising" ? "falling" : "rising";
        trigEdgeBtn.textContent = triggerEdge === "rising" ? tr("↗ Фронт", "↗ Rising") : tr("↘ Спад", "↘ Falling");
        getComp().props.triggerEdge = triggerEdge;
        callbacks.onMutate?.(false, false);
        lastRenderSignature = "";
        refresh();
    });
    const trigStatus = el("span", "lePlotBadge", "Auto");
    const reverseBtn = btn(reverseBg ? tr("Фон: Білий", "BG: White") : tr("Фон: Екран", "BG: Screen"), `leBenchBtn tiny${reverseBg ? " active" : ""}`, tr("Інвертувати фон графіка (Екран / Білий для друку)", "Toggle plot background (Screen / White for print)"));
    const exportSvgBtn = btn(tr("Експорт SVG", "Export SVG"), "leBenchBtn tiny");
    const exportCsvBtn = btn(tr("Експорт CSV", "Export CSV"), "leBenchBtn tiny");
    trigStatus.style.marginLeft = "auto";
    toolbar.append(runBtn, clearBtn, zoomGroup, trigChanSel, trigEdgeBtn, trigStatus, reverseBtn, exportSvgBtn, exportCsvBtn);
    // Dark/Print SVG timing diagram (persistent DOM nodes -> 0 DOM churn at 20 Hz!)
    const SVG_W = 640;
    const SVG_H = 296;
    const LABEL_W = 54;
    const RIGHT_PAD = 30;
    const PLOT_W = SVG_W - LABEL_W - RIGHT_PAD;
    const TOP_BAR = 18;
    const LANE_H = (SVG_H - TOP_BAR - 8) / 9; // 9 lanes: CLK + D0..D7
    const plotWrap = div(`lePlotWrap${reverseBg ? " reverseBg" : ""}`);
    plotWrap.title = tr("Перетягуйте курсори T1/T2 на діаграмі (Shift+клік — T2)", "Drag T1/T2 cursors on the diagram (Shift+click for T2)");
    const svg = svgEl("svg", {
        class: `lePlotSvg${reverseBg ? " reverseBg" : ""}`,
        viewBox: `0 0 ${SVG_W} ${SVG_H}`,
        preserveAspectRatio: "none",
    });
    // Static background & grid
    const mainBgRect = svgEl("rect", { x: 0, y: 0, width: SVG_W, height: SVG_H, fill: "#080e14" });
    const labelBgRect = svgEl("rect", { x: 0, y: 0, width: LABEL_W, height: SVG_H, fill: "#0e1722" });
    svg.append(mainBgRect, labelBgRect);
    const vGridLines = [];
    for (let i = 0; i <= 10; i += 1) {
        const gx = LABEL_W + (i / 10) * PLOT_W;
        const major = i % 5 === 0;
        const line = svgEl("line", {
            x1: gx,
            y1: TOP_BAR,
            x2: gx,
            y2: SVG_H - 6,
            stroke: major ? "#243547" : "#15212e",
            "stroke-width": 1,
        });
        vGridLines.push({ line, major });
        svg.appendChild(line);
    }
    const printChannelColors = [
        "#0f172a", // CLK
        "#dc2626", // D0
        "#ea580c", // D1
        "#ca8a04", // D2
        "#16a34a", // D3
        "#0d9488", // D4
        "#0284c7", // D5
        "#4f46e5", // D6
        "#a21caf", // D7
    ];
    const laneMeta = [
        { name: "CLK", color: "#e2e8f0", printColor: printChannelColors[0] },
        ...LA_CHANNEL_COLORS.map((color, idx) => ({ name: `D${idx}`, color, printColor: printChannelColors[idx + 1] })),
    ];
    const laneDoms = [];
    const oddBands = [];
    const hDividers = [];
    for (let lane = 0; lane < 9; lane += 1) {
        const yTop = TOP_BAR + lane * LANE_H;
        const yBot = yTop + LANE_H;
        const meta = laneMeta[lane];
        if (lane % 2 === 1) {
            const band = svgEl("rect", { x: LABEL_W, y: yTop, width: PLOT_W, height: LANE_H, fill: "rgba(255,255,255,0.018)" });
            oddBands.push(band);
            svg.appendChild(band);
        }
        const divLine = svgEl("line", { x1: 0, y1: yBot, x2: SVG_W, y2: yBot, stroke: "#182432", "stroke-width": 1 });
        hDividers.push(divLine);
        svg.appendChild(divLine);
        const nameLabel = svgEl("text", {
            x: 10,
            y: yTop + LANE_H * 0.65,
            fill: meta.color,
            "font-size": 11,
            "font-weight": 800,
            "font-family": "ui-monospace, Consolas, monospace",
        }, meta.name);
        svg.appendChild(nameLabel);
        const tracePath = svgEl("path", { fill: "none", stroke: meta.color, "stroke-width": 1.85, "stroke-linejoin": "miter" });
        const xPath = svgEl("path", { fill: "none", stroke: "#ef4444", "stroke-width": 3, opacity: 0.75 });
        const zPath = svgEl("path", { fill: "none", stroke: "#94a3b8", "stroke-width": 1.3, "stroke-dasharray": "4 3" });
        const valLabel = svgEl("text", {
            x: SVG_W - 14,
            y: yTop + LANE_H * 0.65,
            "text-anchor": "middle",
            fill: meta.color,
            "font-size": 10.5,
            "font-weight": 700,
            "font-family": "ui-monospace, Consolas, monospace",
        }, "Z");
        svg.append(tracePath, xPath, zPath, valLabel);
        laneDoms.push({ nameLabel, tracePath, xPath, zPath, valLabel });
    }
    // Trigger marker & T1/T2 vertical cursors
    const trigLine = svgEl("line", { y1: TOP_BAR, y2: SVG_H - 6, stroke: "#eab308", "stroke-width": 1.2, "stroke-dasharray": "3 3", display: "none" });
    const trigText = svgEl("text", { y: 12, fill: "#eab308", "font-size": 9.5, "font-weight": 700, "font-family": "ui-monospace, Consolas, monospace", display: "none" }, "TRIG");
    const t1Line = svgEl("line", { y1: TOP_BAR, y2: SVG_H - 6, stroke: "#ff8c42", "stroke-width": 1.4, "stroke-dasharray": "5 3" });
    const t1Tag = svgEl("text", { y: 12, fill: "#ff8c42", "font-size": 10, "font-weight": 800, "font-family": "ui-monospace, Consolas, monospace" }, "T1");
    const t2Line = svgEl("line", { y1: TOP_BAR, y2: SVG_H - 6, stroke: "#38bdf8", "stroke-width": 1.4, "stroke-dasharray": "5 3" });
    const t2Tag = svgEl("text", { y: 12, fill: "#38bdf8", "font-size": 10, "font-weight": 800, "font-family": "ui-monospace, Consolas, monospace" }, "T2");
    const emptyText = svgEl("text", {
        x: LABEL_W + PLOT_W / 2,
        y: TOP_BAR + (SVG_H - TOP_BAR) / 2,
        "text-anchor": "middle",
        fill: "#64748b",
        "font-size": 12,
    }, tr("Очікування цифрових сигналів…", "Waiting for digital signals…"));
    svg.append(trigLine, trigText, t1Line, t1Tag, t2Line, t2Tag, emptyText);
    plotWrap.appendChild(svg);
    // Bottom readout bar + precision cursor nudges
    const readouts = div("lePlotReadouts");
    const nudgeCursor = (which, delta) => {
        const comp = getComp();
        if (which === "t1") {
            cursorT1 = clamp(Number((cursorT1 + delta).toFixed(3)), 0.02, 0.98);
            comp.props.cursorT1 = cursorT1;
        }
        else {
            cursorT2 = clamp(Number((cursorT2 + delta).toFixed(3)), 0.02, 0.98);
            comp.props.cursorT2 = cursorT2;
        }
        updateCursorVisuals();
        callbacks.onMutate?.(false, false);
    };
    const t1Prev = btn("◀", "leBenchBtn tiny", "Зсунути T1 ліворуч");
    const t1Next = btn("▶", "leBenchBtn tiny", "Зсунути T1 праворуч");
    t1Prev.addEventListener("click", () => nudgeCursor("t1", -0.025));
    t1Next.addEventListener("click", () => nudgeCursor("t1", 0.025));
    const t2Prev = btn("◀", "leBenchBtn tiny", "Зсунути T2 ліворуч");
    const t2Next = btn("▶", "leBenchBtn tiny", "Зсунути T2 праворуч");
    t2Prev.addEventListener("click", () => nudgeCursor("t2", -0.025));
    t2Next.addEventListener("click", () => nudgeCursor("t2", 0.025));
    const rT1 = el("span", undefined, "T1 = —");
    const rT2 = el("span", undefined, "T2 = —");
    const rDt = el("span", undefined, "Δt = —");
    const rFreq = el("span", undefined, "1/Δt = —");
    const rBus = el("span", undefined, "BUS@T1: — · @T2: —");
    rT1.style.color = "#ea580c";
    rT2.style.color = "#0284c7";
    rBus.style.marginLeft = "auto";
    readouts.append(t1Prev, rT1, t1Next, t2Prev, rT2, t2Next, rDt, rFreq, rBus);
    const resolveLaNet = (pinId) => {
        if (!callbacks.getTerminalNet)
            return "";
        return callbacks.getTerminalNet(pinId) || callbacks.getTerminalNet(pinId.toUpperCase()) || "";
    };
    const terminalStrip = createTerminalStrip([
        ...LA_CHANNEL_COLORS.map((color, idx) => ({
            pin: `d${idx}`,
            label: `D${idx}`,
            color,
            getNet: callbacks.getTerminalNet ? () => resolveLaNet(`d${idx}`) : undefined,
        })),
        {
            pin: "trig",
            label: "TRIG",
            color: "#d97706",
            getNet: callbacks.getTerminalNet ? () => resolveLaNet("trig") : undefined,
        },
    ]);
    const applyLaTheme = () => {
        mainBgRect.setAttribute("fill", reverseBg ? "#ffffff" : "#080e14");
        labelBgRect.setAttribute("fill", reverseBg ? "#f1f5f9" : "#0e1722");
        for (const item of vGridLines) {
            item.line.setAttribute("stroke", reverseBg ? (item.major ? "#cbd5e1" : "#e2e8f0") : (item.major ? "#243547" : "#15212e"));
        }
        for (const band of oddBands) {
            band.setAttribute("fill", reverseBg ? "rgba(15,23,42,0.03)" : "rgba(255,255,255,0.018)");
        }
        for (const divLine of hDividers) {
            divLine.setAttribute("stroke", reverseBg ? "#cbd5e1" : "#182432");
        }
        for (let lane = 0; lane < 9; lane += 1) {
            const col = reverseBg ? laneMeta[lane].printColor : laneMeta[lane].color;
            laneDoms[lane].nameLabel.setAttribute("fill", col);
            laneDoms[lane].tracePath.setAttribute("stroke", col);
            laneDoms[lane].valLabel.setAttribute("fill", col);
            laneDoms[lane].zPath.setAttribute("stroke", reverseBg ? "#64748b" : "#94a3b8");
        }
        trigLine.setAttribute("stroke", reverseBg ? "#b45309" : "#eab308");
        trigText.setAttribute("fill", reverseBg ? "#b45309" : "#eab308");
        t1Line.setAttribute("stroke", reverseBg ? "#c2410c" : "#ff8c42");
        t1Tag.setAttribute("fill", reverseBg ? "#c2410c" : "#ff8c42");
        t2Line.setAttribute("stroke", reverseBg ? "#0369a1" : "#38bdf8");
        t2Tag.setAttribute("fill", reverseBg ? "#0369a1" : "#38bdf8");
        emptyText.setAttribute("fill", reverseBg ? "#475569" : "#64748b");
    };
    applyLaTheme();
    reverseBtn.addEventListener("click", () => {
        reverseBg = !reverseBg;
        getComp().props.reverseBg = reverseBg;
        callbacks.onMutate?.(false, false);
        plotWrap.classList.toggle("reverseBg", reverseBg);
        svg.classList.toggle("reverseBg", reverseBg);
        reverseBtn.classList.toggle("active", reverseBg);
        reverseBtn.textContent = reverseBg ? tr("Фон: Білий", "BG: White") : tr("Фон: Екран", "BG: Screen");
        applyLaTheme();
    });
    exportSvgBtn.addEventListener("click", () => {
        const serialized = serializeStandaloneSvg(svg, SVG_W, SVG_H);
        downloadBlob(serialized, "logic-analyzer.svg", "image/svg+xml;charset=utf-8");
    });
    exportCsvBtn.addEventListener("click", () => {
        const samples = callbacks.getSamples(getComp());
        if (!samples.length)
            return;
        const header = ["Time (s)", "CLK", "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "BUS_HEX"].map(csvEscape).join(",");
        const lines = [
            header,
            ...samples.map((s) => {
                const chCells = Array.from({ length: 8 }, (_, idx) => String(s.channels[idx] ?? "Z"));
                return [String(s.t), String(s.clk ?? "Z"), ...chCells, formatBusHex(s)].map(csvEscape).join(",");
            }),
        ];
        downloadBlob(`\uFEFF${lines.join("\r\n")}`, "logic-analyzer.csv", "text/csv;charset=utf-8");
    });
    panel.append(toolbar, plotWrap, readouts, terminalStrip.el);
    const readLaneVal = (sample, lane) => {
        if (lane === 0)
            return sample.clk ?? "Z";
        return sample.channels[lane - 1] ?? "Z";
    };
    const formatBusHex = (sample) => {
        if (!sample)
            return "—";
        let byte = 0;
        for (let i = 0; i < 8; i += 1) {
            const bit = sample.channels[i];
            if (bit !== 0 && bit !== 1)
                return "0x??";
            if (bit === 1)
                byte |= (1 << i);
        }
        return `0x${byte.toString(16).toUpperCase().padStart(2, "0")}`;
    };
    let visibleSamples = [];
    let lastRenderSignature = "";
    let lastRunningState;
    const syncRunBtn = () => {
        const running = callbacks.isRunning?.();
        if (running === lastRunningState)
            return;
        lastRunningState = running;
        if (running === undefined) {
            runBtn.style.display = "none";
            return;
        }
        runBtn.style.display = "";
        runBtn.textContent = running ? "⏸ Stop" : "▶ Run";
        runBtn.classList.toggle("danger", running);
        runBtn.classList.toggle("primary", !running);
    };
    const updateCursorVisuals = () => {
        const x1 = LABEL_W + cursorT1 * PLOT_W;
        const x2 = LABEL_W + cursorT2 * PLOT_W;
        t1Line.setAttribute("x1", x1.toFixed(1));
        t1Line.setAttribute("x2", x1.toFixed(1));
        t1Tag.setAttribute("x", clamp(x1 + 3, LABEL_W + 2, SVG_W - RIGHT_PAD - 18).toFixed(1));
        t2Line.setAttribute("x1", x2.toFixed(1));
        t2Line.setAttribute("x2", x2.toFixed(1));
        t2Tag.setAttribute("x", clamp(x2 + 3, LABEL_W + 2, SVG_W - RIGHT_PAD - 18).toFixed(1));
        const n = visibleSamples.length;
        if (n < 1) {
            rT1.textContent = "T1 = —";
            rT2.textContent = "T2 = —";
            rDt.textContent = "Δt = —";
            rFreq.textContent = "1/Δt = —";
            rBus.textContent = "BUS@T1: — · @T2: —";
            return;
        }
        const s1 = visibleSamples[Math.min(n - 1, Math.max(0, Math.round((n - 1) * cursorT1)))];
        const s2 = visibleSamples[Math.min(n - 1, Math.max(0, Math.round((n - 1) * cursorT2)))];
        const t0 = visibleSamples[0].t;
        const dt = s2.t - s1.t;
        rT1.textContent = `T1 = ${formatTimeMs(s1.t - t0)}`;
        rT2.textContent = `T2 = ${formatTimeMs(s2.t - t0)}`;
        rDt.textContent = `Δt = ${formatTimeMs(dt)}`;
        rFreq.textContent = Math.abs(dt) > 1e-9 ? `1/Δt = ${formatFreqShort(1 / Math.abs(dt))}` : "1/Δt = —";
        rBus.textContent = `BUS@T1: ${formatBusHex(s1)} · @T2: ${formatBusHex(s2)}`;
    };
    // Interactive draggable T1/T2 cursors
    let activeCursorDrag = null;
    const ratioFromClientX = (clientX) => {
        const rect = svg.getBoundingClientRect();
        if (rect.width <= 0)
            return 0.5;
        const svgX = ((clientX - rect.left) / rect.width) * SVG_W;
        return clamp((svgX - LABEL_W) / PLOT_W, 0.02, 0.98);
    };
    svg.addEventListener("pointerdown", (e) => {
        if (e.button !== 0)
            return;
        const ratio = ratioFromClientX(e.clientX);
        if (e.shiftKey) {
            activeCursorDrag = "t2";
        }
        else {
            activeCursorDrag = Math.abs(ratio - cursorT1) <= Math.abs(ratio - cursorT2) ? "t1" : "t2";
        }
        safeSetPointerCapture(svg, e.pointerId);
        if (activeCursorDrag === "t1")
            cursorT1 = ratio;
        else
            cursorT2 = ratio;
        updateCursorVisuals();
    });
    svg.addEventListener("pointermove", (e) => {
        if (!activeCursorDrag)
            return;
        const ratio = ratioFromClientX(e.clientX);
        if (activeCursorDrag === "t1")
            cursorT1 = ratio;
        else
            cursorT2 = ratio;
        updateCursorVisuals();
    });
    const endCursorDrag = (e) => {
        if (!activeCursorDrag)
            return;
        const comp = getComp();
        comp.props.cursorT1 = Number(cursorT1.toFixed(3));
        comp.props.cursorT2 = Number(cursorT2.toFixed(3));
        activeCursorDrag = null;
        safeReleasePointerCapture(svg, e.pointerId);
        callbacks.onMutate?.(false, false);
    };
    svg.addEventListener("pointerup", endCursorDrag);
    svg.addEventListener("pointercancel", endCursorDrag);
    const refresh = () => {
        syncRunBtn();
        terminalStrip.update();
        const comp = callbacks.getComponent ? callbacks.getComponent(component.id) : component;
        if (!comp)
            return;
        const allSamples = callbacks.getSamples(comp);
        const total = allSamples.length;
        const lastTime = total > 0 ? allSamples[total - 1].t : -1;
        const sig = `${total}:${lastTime.toFixed(6)}:${timeZoom}:${triggerChannel}:${triggerEdge}`;
        if (sig === lastRenderSignature)
            return;
        lastRenderSignature = sig;
        if (total === 0) {
            visibleSamples = [];
            emptyText.setAttribute("display", "");
            trigLine.setAttribute("display", "none");
            trigText.setAttribute("display", "none");
            trigStatus.textContent = tr("Очікування", "Waiting");
            for (const lane of laneDoms) {
                lane.tracePath.setAttribute("d", "");
                lane.xPath.setAttribute("d", "");
                lane.zPath.setAttribute("d", "");
                lane.valLabel.textContent = "Z";
            }
            updateCursorVisuals();
            return;
        }
        emptyText.setAttribute("display", "none");
        const windowCount = clamp(Math.round(120 / timeZoom), 16, 400);
        // Find trigger edge if selected
        let startIdx = Math.max(0, total - windowCount);
        let trigIdxInVisible = -1;
        if (triggerChannel !== "None" && total >= 2) {
            const trigLane = triggerChannel === "CLK" ? 0 : (Number(triggerChannel.slice(1)) + 1);
            let foundEdge = -1;
            for (let i = total - 1; i >= 1; i -= 1) {
                const prev = readLaneVal(allSamples[i - 1], trigLane);
                const curr = readLaneVal(allSamples[i], trigLane);
                if (triggerEdge === "rising" && prev === 0 && curr === 1) {
                    foundEdge = i;
                    break;
                }
                if (triggerEdge === "falling" && prev === 1 && curr === 0) {
                    foundEdge = i;
                    break;
                }
            }
            if (foundEdge >= 0) {
                const preTrigger = Math.floor(windowCount * 0.25);
                startIdx = Math.max(0, Math.min(total - windowCount, foundEdge - preTrigger));
                trigIdxInVisible = foundEdge - startIdx;
                trigStatus.textContent = `Trig ${triggerChannel} ${triggerEdge === "rising" ? "↗" : "↘"}`;
            }
            else {
                trigStatus.textContent = tr("Auto (очік. триг.)", "Auto (wait trig)");
            }
        }
        else {
            trigStatus.textContent = "Free Run";
        }
        const slice = allSamples.slice(startIdx, startIdx + windowCount);
        visibleSamples = slice;
        const count = slice.length;
        const xOf = (idx) => LABEL_W + (count <= 1 ? 0 : (idx / (count - 1)) * PLOT_W);
        if (trigIdxInVisible >= 0 && trigIdxInVisible < count) {
            const tx = xOf(trigIdxInVisible);
            trigLine.setAttribute("display", "");
            trigLine.setAttribute("x1", tx.toFixed(1));
            trigLine.setAttribute("x2", tx.toFixed(1));
            trigText.setAttribute("display", "");
            trigText.setAttribute("x", clamp(tx + 3, LABEL_W + 2, SVG_W - RIGHT_PAD - 28).toFixed(1));
        }
        else {
            trigLine.setAttribute("display", "none");
            trigText.setAttribute("display", "none");
        }
        for (let lane = 0; lane < 9; lane += 1) {
            const yTop = TOP_BAR + lane * LANE_H;
            const yHigh = yTop + 5;
            const yLow = yTop + LANE_H - 5;
            const yMid = (yHigh + yLow) / 2;
            const normalSegs = [];
            const xSegs = [];
            const zSegs = [];
            let prevVal = null;
            let prevY = yLow;
            for (let i = 0; i < count; i += 1) {
                const val = readLaneVal(slice[i], lane);
                const x0 = xOf(i);
                const x1 = i < count - 1 ? xOf(i + 1) : LABEL_W + PLOT_W;
                if (val === 0 || val === 1) {
                    const y = val === 1 ? yHigh : yLow;
                    if (prevVal === 0 || prevVal === 1) {
                        if (y !== prevY) {
                            normalSegs.push(`V${y.toFixed(1)}`);
                        }
                        normalSegs.push(`H${x1.toFixed(1)}`);
                    }
                    else {
                        normalSegs.push(`M${x0.toFixed(1)} ${y.toFixed(1)} H${x1.toFixed(1)}`);
                    }
                    prevY = y;
                }
                else if (val === "X") {
                    xSegs.push(`M${x0.toFixed(1)} ${yHigh.toFixed(1)} H${x1.toFixed(1)} M${x0.toFixed(1)} ${yLow.toFixed(1)} H${x1.toFixed(1)}`);
                }
                else {
                    zSegs.push(`M${x0.toFixed(1)} ${yMid.toFixed(1)} H${x1.toFixed(1)}`);
                }
                prevVal = val;
            }
            const dom = laneDoms[lane];
            dom.tracePath.setAttribute("d", normalSegs.join(" "));
            dom.xPath.setAttribute("d", xSegs.join(" "));
            dom.zPath.setAttribute("d", zSegs.join(" "));
            dom.valLabel.textContent = String(readLaneVal(slice[count - 1], lane));
        }
        updateCursorVisuals();
    };
    const win = winMgr.openWindow({
        id: winId,
        badge: "XLA",
        title: winTitle,
        content: panel,
        width: 640,
        height: 454,
        minWidth: 480,
        minHeight: 356,
        resizable: true,
        onUpdate: refresh,
        onClose: callbacks.onClose,
    });
    refresh();
    const handle = { window: win, refresh, close: () => win.close() };
    activePanelHandles.set(win, handle);
    return handle;
}
function buildEducationalNetlist(circuit, project) {
    if (!circuit || !circuit.components.length) {
        return `* ${circuit?.name ?? tr("Схема", "Schematic")} — ${tr("порожня схема", "empty schematic")}\n.end`;
    }
    // Union-Find for pin connectivity (including airwires & shared airwire netNames)
    const parent = new Map();
    const find = (k) => {
        const p = parent.get(k);
        if (!p || p === k) {
            parent.set(k, k);
            return k;
        }
        const root = find(p);
        parent.set(k, root);
        return root;
    };
    const union = (a, b) => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb)
            parent.set(rb, ra);
    };
    const airNetFirstPin = new Map();
    for (const wire of circuit.wires) {
        const kFrom = `${wire.from.componentId}:${wire.from.pinId}`;
        const kTo = `${wire.to.componentId}:${wire.to.pinId}`;
        union(kFrom, kTo);
        if (wire.mode === "air" && wire.netName) {
            const existing = airNetFirstPin.get(wire.netName);
            if (existing)
                union(existing, kFrom);
            else
                airNetFirstPin.set(wire.netName, kFrom);
        }
    }
    // Identify GND roots -> node "0"
    const gndRoots = new Set();
    for (const comp of circuit.components) {
        if (comp.kind === "A_GND") {
            for (const pin of getComponentPins(comp, project)) {
                gndRoots.add(find(`${comp.id}:${pin.id}`));
            }
        }
    }
    const rootToNode = new Map();
    let nodeCounter = 1;
    const nodeNameFor = (compId, pinId) => {
        const root = find(`${compId}:${pinId}`);
        if (gndRoots.has(root))
            return "0";
        let name = rootToNode.get(root);
        if (!name) {
            name = `N${String(nodeCounter).padStart(3, "0")}`;
            nodeCounter += 1;
            rootToNode.set(root, name);
        }
        return name;
    };
    const lines = [
        `* ======================================================`,
        `* ${tr("SPICE-подібний Netlist", "SPICE Netlist")}: ${circuit.name}`,
        `* ${tr("Компонентів", "Components")}: ${circuit.components.length}, ${tr("З’єднань", "Wires")}: ${circuit.wires.length}`,
        `* ======================================================`,
    ];
    for (const comp of circuit.components) {
        if (comp.kind === "A_GND")
            continue;
        const pins = getComponentPins(comp, project);
        const nodes = pins.map((pin) => nodeNameFor(comp.id, pin.id));
        const safeLabel = (comp.label || comp.kind).replace(/\s+/g, "_");
        const def = getAnalogDefinition(comp.kind);
        let valueStr = "";
        if (typeof comp.props.model === "string" && comp.props.model) {
            valueStr = comp.props.model;
        }
        else if (def?.primaryParameter && comp.props[def.primaryParameter] !== undefined) {
            const ctrl = def.controls?.find((c) => c.key === def.primaryParameter);
            const raw = Number(comp.props[def.primaryParameter]);
            valueStr = Number.isFinite(raw) ? formatEngineering(raw, ctrl?.unit ?? "") : String(comp.props[def.primaryParameter]);
        }
        else {
            valueStr = comp.kind;
        }
        if (comp.kind === "A_VDC" || comp.kind === "A_BATTERY") {
            lines.push(`${safeLabel} ${nodes.join(" ")} DC ${valueStr}`);
        }
        else if (comp.kind === "A_VAC") {
            const amp = formatEngineering(finite(comp.props.amplitude, 5), "V");
            const freq = formatEngineering(finite(comp.props.frequency, 50), "Hz");
            const off = formatEngineering(finite(comp.props.offset, 0), "V");
            lines.push(`${safeLabel} ${nodes.join(" ")} SIN(${off} ${amp} ${freq})`);
        }
        else if (String(comp.kind) === "A_FUNCTION_GEN") {
            const wf = String(comp.props.waveform ?? "sine").toUpperCase();
            const amp = formatEngineering(finite(comp.props.amplitude, 5), "V");
            const freq = formatEngineering(finite(comp.props.frequency, 1000), "Hz");
            lines.push(`${safeLabel} ${nodes.join(" ")} ${wf}(amp=${amp} f=${freq})`);
        }
        else {
            lines.push(`${safeLabel} ${nodes.join(" ")} ${valueStr}`);
        }
    }
    lines.push("");
    lines.push(`* ${tr("Директиви аналізу", "Analysis directives")}`);
    lines.push(".op");
    lines.push(".end");
    return lines.join("\n");
}
function buildEducationalBom(circuit) {
    if (!circuit || !circuit.components.length)
        return [];
    const grouped = new Map();
    for (const comp of circuit.components) {
        if (comp.kind === "A_GND")
            continue;
        const def = getAnalogDefinition(comp.kind);
        const lib = COMPONENT_LIBRARY.find((entry) => entry.kind === comp.kind);
        const title = def?.title ?? lib?.title ?? comp.kind;
        const model = typeof comp.props.model === "string" ? comp.props.model : "";
        let value = "";
        if (def?.primaryParameter && comp.props[def.primaryParameter] !== undefined) {
            const ctrl = def.controls?.find((c) => c.key === def.primaryParameter);
            const raw = Number(comp.props[def.primaryParameter]);
            value = Number.isFinite(raw) ? formatEngineering(raw, ctrl?.unit ?? "") : String(comp.props[def.primaryParameter]);
        }
        else if (comp.kind === "CLOCK") {
            value = formatEngineering(finite(comp.props.frequencyHz, 1), tr("Гц", "Hz"));
        }
        else if (comp.kind === "ADUC_IN" || comp.kind === "ADUC_OUT") {
            value = String(comp.props.pin ?? "");
        }
        else if (comp.kind === "A_ADUC_ADC_IN") {
            value = `AIN${Math.round(finite(comp.props.channel, 0))}`;
        }
        const key = `${comp.kind}||${value}||${model}`;
        const existing = grouped.get(key);
        if (existing) {
            existing.designators.push(comp.label || comp.kind);
            existing.count += 1;
        }
        else {
            grouped.set(key, {
                designators: [comp.label || comp.kind],
                count: 1,
                kind: comp.kind,
                title,
                value: value || "—",
                model: model || "—",
            });
        }
    }
    return Array.from(grouped.values()).sort((a, b) => a.designators[0].localeCompare(b.designators[0], undefined, { numeric: true }));
}
export function openNetlistBomPanel(winMgr, callbacks) {
    const winId = "analysis:netlist-bom";
    const winTitle = tr("Netlist та Специфікація (BOM)", "SPICE Netlist & BOM");
    const reused = reuseExistingPanel(winMgr, winId, winTitle);
    if (reused)
        return reused;
    const root = div("lePropRoot");
    const tabs = div("lePropTabs");
    const tabNetlist = btn("Netlist (SPICE)", "lePropTab active");
    const tabBom = btn(tr("Специфікація (BOM)", "Bill of Materials (BOM)"), "lePropTab");
    tabs.append(tabNetlist, tabBom);
    // Netlist tab
    const netlistPanel = div("lePropPanel");
    const netToolbar = div("leBenchToolbar");
    const copyNetBtn = btn(tr("Копіювати", "Copy"), "leBenchBtn tiny primary");
    const refreshNetBtn = btn(tr("Оновити", "Refresh"), "leBenchBtn tiny");
    const copyStatus = el("span", "leModelCount", "");
    copyStatus.style.marginLeft = "auto";
    netToolbar.append(copyNetBtn, refreshNetBtn, copyStatus);
    const codeBox = el("textarea", "leCodeBox");
    codeBox.readOnly = true;
    codeBox.spellcheck = false;
    netlistPanel.append(netToolbar, codeBox);
    // BOM tab
    const bomPanel = div("lePropPanel hidden");
    const bomToolbar = div("leBenchToolbar");
    const exportBomBtn = btn(tr("Експорт CSV", "Export CSV"), "leBenchBtn tiny primary");
    const refreshBomBtn = btn(tr("Оновити", "Refresh"), "leBenchBtn tiny");
    const bomSummary = el("span", "leModelCount", "");
    bomSummary.style.marginLeft = "auto";
    bomToolbar.append(exportBomBtn, refreshBomBtn, bomSummary);
    const bomWrap = div("leBomWrap");
    const bomTable = el("table", "leBomTable");
    const bomHead = el("thead");
    const headRow = el("tr");
    for (const [txt, cls] of [
        [tr("Позначення", "RefDes"), ""],
        [tr("К-сть", "Qty"), "num"],
        [tr("Компонент", "Component"), ""],
        [tr("Номінал", "Value"), ""],
        [tr("Модель", "Model"), ""],
    ]) {
        headRow.appendChild(el("th", cls, txt));
    }
    bomHead.appendChild(headRow);
    const bomBody = el("tbody");
    bomTable.append(bomHead, bomBody);
    bomWrap.appendChild(bomTable);
    bomPanel.append(bomToolbar, bomWrap);
    let currentBom = [];
    const setTab = (which) => {
        tabNetlist.classList.toggle("active", which === "netlist");
        tabBom.classList.toggle("active", which === "bom");
        netlistPanel.classList.toggle("hidden", which !== "netlist");
        bomPanel.classList.toggle("hidden", which !== "bom");
    };
    tabNetlist.addEventListener("click", () => setTab("netlist"));
    tabBom.addEventListener("click", () => setTab("bom"));
    const rebuild = () => {
        const circuit = callbacks.getCircuit?.();
        const project = callbacks.getProject?.();
        const netlistText = callbacks.generateNetlist
            ? callbacks.generateNetlist()
            : buildEducationalNetlist(circuit, project);
        codeBox.value = netlistText;
        currentBom = callbacks.generateBom
            ? callbacks.generateBom()
            : buildEducationalBom(circuit);
        bomBody.replaceChildren();
        let totalParts = 0;
        for (const row of currentBom) {
            totalParts += row.count;
            const trRow = el("tr");
            trRow.appendChild(el("td", "mono", row.designators.join(", ")));
            trRow.appendChild(el("td", "num", String(row.count)));
            trRow.appendChild(el("td", undefined, row.title));
            trRow.appendChild(el("td", "mono", row.value));
            trRow.appendChild(el("td", "mono", row.model));
            bomBody.appendChild(trRow);
        }
        if (!currentBom.length) {
            const trRow = el("tr");
            const td = el("td", undefined, tr("Схема не містить компонентів", "No components in schematic"));
            td.colSpan = 5;
            td.style.textAlign = "center";
            td.style.opacity = "0.7";
            trRow.appendChild(td);
            bomBody.appendChild(trRow);
        }
        bomSummary.textContent = tr(`Позицій: ${currentBom.length} · Всього: ${totalParts}`, `Items: ${currentBom.length} · Total: ${totalParts}`);
    };
    copyNetBtn.addEventListener("click", () => {
        void copyToClipboard(codeBox.value).then((ok) => {
            copyStatus.textContent = ok
                ? tr("✓ Скопійовано", "✓ Copied")
                : tr("Помилка копіювання", "Copy failed");
            window.setTimeout(() => {
                copyStatus.textContent = "";
            }, 1800);
        });
    });
    refreshNetBtn.addEventListener("click", rebuild);
    refreshBomBtn.addEventListener("click", rebuild);
    exportBomBtn.addEventListener("click", () => {
        const header = [
            tr("Позначення", "RefDes"),
            tr("Кількість", "Quantity"),
            tr("Компонент", "Component"),
            tr("Номінал", "Value"),
            tr("Модель", "Model"),
        ].map(csvEscape).join(",");
        const rows = currentBom.map((r) => [
            r.designators.join(" "),
            String(r.count),
            r.title,
            r.value,
            r.model,
        ].map(csvEscape).join(","));
        downloadBlob(`\uFEFF${[header, ...rows].join("\r\n")}`, "bom.csv", "text/csv;charset=utf-8");
    });
    root.append(tabs, netlistPanel, bomPanel);
    rebuild();
    const win = winMgr.openWindow({
        id: winId,
        badge: "BOM",
        title: winTitle,
        content: root,
        width: 560,
        height: 410,
        minWidth: 420,
        minHeight: 300,
        resizable: true,
        onClose: callbacks.onClose,
    });
    const handle = {
        window: win,
        refresh: rebuild,
        close: () => win.close(),
    };
    activePanelHandles.set(win, handle);
    return handle;
}
