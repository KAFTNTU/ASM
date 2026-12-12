import assert from "node:assert/strict";

let now = 0;
let nextId = 0;
const frames = new Map();
const timers = new Map();
const nodes = [];
function fakeElement() {
  const node = {
    innerHTML: "",
    classList: { toggle() {} },
    append() {}, appendChild() {}, addEventListener() {}, removeEventListener() {},
    querySelectorAll() { return []; },
    remove() {},
  };
  nodes.push(node);
  return node;
}

globalThis.performance = { now: () => now };
globalThis.document = { createElement: fakeElement };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = {
  setInterval: (fn) => { timers.set(++nextId, fn); return nextId; },
  clearInterval: (id) => timers.delete(id),
  addEventListener() {},
  removeEventListener() {},
};
globalThis.requestAnimationFrame = (fn) => { frames.set(++nextId, fn); return nextId; };
globalThis.cancelAnimationFrame = (id) => frames.delete(id);

const { createPerfPanel, perfMeasure } = await import("../web/ui/perfMonitor.js");
const panel = createPerfPanel(fakeElement(), () => ({ components: 0, wires: 0 }));
assert.equal(frames.size + timers.size, 0, "closed editor must not sample frames");
panel.setEditorOpen(true);
assert.equal(frames.size, 1);
assert.equal(timers.size, 1);
perfMeasure("outer", () => {
  now = 20;
  perfMeasure("inner", () => { now = 30; });
  now = 40;
});
now = 1000;
[...timers.values()][0]();
assert.ok(nodes.some((node) => node.innerHTML.includes("4.0% (40 мс/с)")),
  "nested 10 ms is included in the outer 40 ms, not added twice");
panel.toggle();
assert.equal(frames.size + timers.size, 0, "hidden profiler must stop sampling");
panel.toggle();
panel.setEditorOpen(false);
assert.equal(frames.size + timers.size, 0, "closing editor must stop sampling");
panel.setEditorOpen(true);
panel.destroy();
assert.equal(frames.size + timers.size, 0, "destroy must stop sampling");
console.log("Editor profiler: nested timing and sampling lifecycle PASS");
