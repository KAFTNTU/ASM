const stats = new Map();
let enabled = false;
let depth = 0;
let measuredBusyMs = 0;
const LOG_LIMIT = 20000;
const SLOW_CALL_MS = 5;
const logEntries = [];
const sessionStart = performance.now();
const sessionStartDate = new Date();
function pushLog(kind, text) {
    logEntries.push({ t: performance.now(), kind, text });
    if (logEntries.length > LOG_LIMIT)
        logEntries.splice(0, logEntries.length - LOG_LIMIT);
}
export function perfLog(text) {
    if (enabled)
        pushLog("info", text);
}
export function perfMeasure(name, fn) {
    if (!enabled)
        return fn();
    const start = performance.now();
    const callDepth = depth++;
    try {
        return fn();
    }
    finally {
        depth--;
        const dt = performance.now() - start;
        // The parent already includes its children's time. Only the outermost
        // measurement contributes to the overall busy-time estimate.
        if (callDepth === 0)
            measuredBusyMs += dt;
        let s = stats.get(name);
        if (!s) {
            s = { calls: 0, total: 0, max: 0 };
            stats.set(name, s);
        }
        s.calls += 1;
        s.total += dt;
        if (dt > s.max)
            s.max = dt;
        if (dt >= SLOW_CALL_MS)
            pushLog("call", `${"  ".repeat(callDepth)}${name}: ${dt.toFixed(1)} мс`);
    }
}
function describeTarget(target) {
    const el = target;
    if (!el || !(el instanceof Element))
        return "";
    const node = el.closest("[data-component-id],[data-wire-id],[data-pin],button,[class]");
    if (!node)
        return el.tagName.toLowerCase();
    const parts = [];
    const comp = node.getAttribute("data-component-id");
    const wire = node.getAttribute("data-wire-id");
    const pin = node.getAttribute("data-pin");
    if (comp)
        parts.push(`елемент=${comp}`);
    if (pin)
        parts.push(`пін=${pin}`);
    if (wire)
        parts.push(`дріт=${wire}`);
    if (!parts.length) {
        const text = node.tagName === "BUTTON" ? (node.textContent ?? "").trim().slice(0, 30) : "";
        const cls = (node.getAttribute("class") ?? "").split(/\s+/)[0];
        parts.push(text ? `кнопка «${text}»` : cls || node.tagName.toLowerCase());
    }
    return parts.join(" ");
}
function formatLog(info) {
    const lines = [
        `ST841 редактор — лог продуктивності`,
        `Початок сесії: ${sessionStartDate.toLocaleString()}`,
        `Збережено: ${new Date().toLocaleString()}`,
        `Елементів: ${info.components}, дротів: ${info.wires}`,
        `Браузер: ${navigator.userAgent}`,
        `Формат: [час від старту, с] ТИП  опис   (call — повільний виклик ≥ ${SLOW_CALL_MS} мс, frame — кадр > 50 мс)`,
        "",
    ];
    for (const e of logEntries) {
        const ts = ((e.t - sessionStart) / 1000).toFixed(3).padStart(9, " ");
        lines.push(`[${ts}] ${e.kind.toUpperCase().padEnd(7, " ")} ${e.text}`);
    }
    return lines.join("\n");
}
export function createPerfPanel(host, getInfo) {
    const STORAGE_KEY = "st841.perfPanel";
    const panel = document.createElement("div");
    panel.className = "logicPerfPanel";
    const head = document.createElement("div");
    head.className = "logicPerfHead";
    head.innerHTML = `<span>⏱ Профайлер</span><small>F9 — сховати</small>`;
    const actions = document.createElement("div");
    actions.className = "logicPerfActions";
    const downloadBtn = document.createElement("button");
    downloadBtn.type = "button";
    downloadBtn.textContent = "⬇ Скачати лог";
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.textContent = "Очистити";
    const markBtn = document.createElement("button");
    markBtn.type = "button";
    markBtn.textContent = "📌 Позначка";
    markBtn.title = "Додати позначку в лог (або Ctrl+M)";
    const counter = document.createElement("span");
    counter.className = "logicPerfCounter";
    actions.append(downloadBtn, markBtn, clearBtn, counter);
    const body = document.createElement("div");
    panel.append(head, actions, body);
    host.appendChild(panel);
    let visible = localStorage.getItem(STORAGE_KEY) !== "0";
    let editorOpen = false;
    panel.classList.toggle("hidden", !visible);
    panel.addEventListener("pointerdown", (e) => e.stopPropagation());
    let markSeq = 1;
    const addMark = () => {
        pushLog("info", `📌 ПОЗНАЧКА #${markSeq++} (тут щось знайшов)`);
    };
    downloadBtn.addEventListener("click", () => {
        const text = formatLog(getInfo());
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        a.href = url;
        a.download = `st841-perf-log-${stamp}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
    clearBtn.addEventListener("click", () => {
        logEntries.length = 0;
        pushLog("info", "Лог очищено");
    });
    markBtn.addEventListener("click", addMark);
    // User actions (capture phase so they are logged before handlers run).
    const onPointerDown = (e) => {
        if (!enabled)
            return;
        const btn = e.button === 0 ? "ЛКМ" : e.button === 2 ? "ПКМ" : e.button === 1 ? "СКМ" : `кн.${e.button}`;
        const mods = [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt"].filter(Boolean).join("+");
        pushLog("action", `натиснуто ${mods ? mods + "+" : ""}${btn} → ${describeTarget(e.target)}`);
    };
    const onPointerUp = (e) => {
        if (enabled)
            pushLog("action", `відпущено мишу → ${describeTarget(e.target)}`);
    };
    const onKeyDown = (e) => {
        if (!enabled || e.repeat)
            return;
        if (["Control", "Shift", "Alt", "Meta"].includes(e.key))
            return;
        if ((e.ctrlKey || e.metaKey) && e.code === "KeyM") {
            e.preventDefault();
            addMark();
            return;
        }
        const mods = [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt"].filter(Boolean).join("+");
        pushLog("action", `клавіша ${mods ? mods + "+" : ""}${e.key}`);
    };
    const onWheel = () => {
        if (enabled)
            pushLog("action", "колесо (зум/прокрутка)");
    };
    host.addEventListener("pointerdown", onPointerDown, true);
    host.addEventListener("pointerup", onPointerUp, true);
    host.addEventListener("wheel", onWheel, { capture: true, passive: true });
    window.addEventListener("keydown", onKeyDown, true);
    pushLog("info", "Профайлер запущено");
    let frames = 0;
    let longFrames = 0;
    let worstFrame = 0;
    let lastFrame = performance.now();
    let rafId;
    let timer;
    const onFrame = (now) => {
        const dt = now - lastFrame;
        lastFrame = now;
        frames += 1;
        if (dt > 50) {
            longFrames += 1;
            if (enabled)
                pushLog("frame", `довгий кадр ${dt.toFixed(0)} мс`);
        }
        if (dt > worstFrame)
            worstFrame = dt;
        rafId = requestAnimationFrame(onFrame);
    };
    let windowStart = performance.now();
    const resetWindow = (now = performance.now()) => {
        stats.clear();
        measuredBusyMs = 0;
        frames = 0;
        longFrames = 0;
        worstFrame = 0;
        windowStart = now;
    };
    const render = () => {
        const now = performance.now();
        const sec = Math.max(0.001, (now - windowStart) / 1000);
        const fps = frames / sec;
        const info = getInfo();
        const domNodes = host.querySelectorAll("svg.logicCanvas *").length;
        const rows = [...stats.entries()]
            .map(([name, s]) => ({ name, ...s, perSec: s.total / sec }))
            .sort((a, b) => b.perSec - a.perSec);
        const totalBusy = measuredBusyMs / sec;
        if (rows.length && (totalBusy > 50 || longFrames > 0)) {
            pushLog("summary", `FPS ${fps.toFixed(0)}, довгих кадрів ${longFrames}, JS ${totalBusy.toFixed(0)} мс/с; топ: ${rows.slice(0, 3).map((r) => `${r.name}=${r.perSec.toFixed(0)}`).join(", ")}`);
        }
        const fpsClass = fps >= 50 ? "ok" : fps >= 25 ? "warn" : "bad";
        let html = `<div class="logicPerfSummary"><span class="${fpsClass}">FPS ${fps.toFixed(0)}</span> · кадр макс ${worstFrame.toFixed(0)} мс · довгих ${longFrames}</div>`;
        html += `<div class="logicPerfSummary">Елементів ${info.components} · дротів ${info.wires} · SVG вузлів ${domNodes}</div>`;
        html += `<div class="logicPerfSummary">Профільований JS: ${(totalBusy / 10).toFixed(1)}% (${totalBusy.toFixed(0)} мс/с)</div>`;
        html += `<table><thead><tr><th>Функція</th><th>мс/с</th><th>викл.</th><th>сер.</th><th>макс</th></tr></thead><tbody>`;
        for (const r of rows) {
            const share = totalBusy > 0 ? r.perSec / totalBusy : 0;
            const cls = r.max > 30 || r.perSec > 200 ? "bad" : r.max > 10 || r.perSec > 50 ? "warn" : "";
            html += `<tr class="${cls}"><td><span class="logicPerfBar" style="width:${(share * 100).toFixed(0)}%"></span>${r.name}</td>`
                + `<td>${r.perSec.toFixed(1)}</td><td>${r.calls}</td><td>${(r.total / Math.max(1, r.calls)).toFixed(2)}</td><td>${r.max.toFixed(1)}</td></tr>`;
        }
        if (!rows.length)
            html += `<tr><td colspan="5">Немає викликів за останню секунду</td></tr>`;
        html += `</tbody></table><div class="logicPerfHint">Рядки включають час вкладених викликів; у підсумку він рахується один раз. Ctrl+M — позначка в лозі.</div>`;
        body.innerHTML = html;
        counter.textContent = `${logEntries.length} записів`;
        resetWindow(now);
    };
    const syncSampling = () => {
        const active = visible && editorOpen;
        if (active === enabled)
            return;
        enabled = active;
        resetWindow();
        if (active) {
            lastFrame = windowStart;
            body.textContent = "Збираємо вимірювання…";
            rafId = requestAnimationFrame(onFrame);
            timer = window.setInterval(render, 1000);
        }
        else {
            if (rafId !== undefined)
                cancelAnimationFrame(rafId);
            if (timer !== undefined)
                window.clearInterval(timer);
            rafId = timer = undefined;
        }
    };
    return {
        toggle() {
            visible = !visible;
            panel.classList.toggle("hidden", !visible);
            localStorage.setItem(STORAGE_KEY, visible ? "1" : "0");
            syncSampling();
            pushLog("info", visible ? "Профайлер увімкнено" : "Профайлер вимкнено");
        },
        setEditorOpen(open) {
            editorOpen = open;
            syncSampling();
        },
        destroy() {
            editorOpen = false;
            syncSampling();
            host.removeEventListener("pointerdown", onPointerDown, true);
            host.removeEventListener("pointerup", onPointerUp, true);
            host.removeEventListener("wheel", onWheel, true);
            window.removeEventListener("keydown", onKeyDown, true);
            panel.remove();
        },
    };
}
