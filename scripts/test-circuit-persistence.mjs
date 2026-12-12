import assert from "node:assert/strict";
import { FREE_WIRE_COMPONENT_ID, createComponent, createEmptyLogicProject, getComponentPins } from "../web/ui/logicCircuit.js";
import {
  parseProjectJsonText,
  safeLoadProjectFromStorage,
  safeSaveProjectToStorage,
  sanitizeProjectForExport,
} from "../web/ui/circuitPersistence.js";

const project = createEmptyLogicProject("Persistence regression");
const root = project.circuits[project.rootCircuitId];
const source = createComponent("SWITCH", 40, 40);
const sink = createComponent("LED", 240, 40);
root.components.push(source, sink);
const sourcePin = getComponentPins(source, project).find((pin) => pin.direction === "output").id;
const sinkPin = getComponentPins(sink, project).find((pin) => pin.direction === "input").id;
const free = (pinId, freeX, freeY) => ({ componentId: FREE_WIRE_COMPONENT_ID, pinId, freeX, freeY });
root.wires.push(
  { id: "wired-to-free", from: { componentId: source.id, pinId: sourcePin }, to: free("free1", 140, 40) },
  { id: "free-to-wired", from: free("free2", 145, 45), to: { componentId: sink.id, pinId: sinkPin } },
  { id: "free-to-free", from: free("free3", -10, 40), to: free("free4", 50, 0), bendPoints: [{ x: -10, y: 0 }] },
);
const exportText = () => JSON.stringify(sanitizeProjectForExport(project));
const imported = parseProjectJsonText(exportText());
assert.deepEqual(imported.errors, []);
assert.deepEqual(imported.project.circuits[project.rootCircuitId].wires, root.wires);

const corrupt = JSON.parse(exportText());
corrupt.circuits[project.rootCircuitId].wires[0].to.freeX = null;
assert.equal(parseProjectJsonText(JSON.stringify(corrupt)).project, null, "invalid free-end geometry is rejected");

const renamed = JSON.parse(exportText());
renamed.circuits[project.rootCircuitId].id = "wrong-internal-id";
const normalized = parseProjectJsonText(JSON.stringify(renamed));
assert.equal(normalized.project.circuits[project.rootCircuitId].id, project.rootCircuitId);
assert.ok(normalized.warnings.some((warning) => warning.includes("wrong-internal-id")));

const nested = createEmptyLogicProject("Subcircuits");
const nestedRoot = nested.circuits[nested.rootCircuitId];
nested.circuits.child = { id: "child", name: "Child", components: [], wires: [] };
const chip = (id, subcircuitId) => ({ id, subcircuitId, kind: "CUSTOM", x: 0, y: 0, label: id, props: {}, state: {} });
nestedRoot.components.push(chip("a", "child"), chip("b", "child"));
assert.deepEqual(parseProjectJsonText(JSON.stringify(nested)).errors, [], "reused acyclic subcircuits are accepted");
nested.circuits.child.components.push(chip("cycle", nested.rootCircuitId));
assert.match(parseProjectJsonText(JSON.stringify(nested)).errors[0], /циклічне вкладення/);

const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const values = new Map();
const setStorage = (storage) => Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
try {
  setStorage({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  });
  assert.equal(safeSaveProjectToStorage("project", project).ok, true);
  const autosaved = safeLoadProjectFromStorage("project");
  assert.equal(autosaved.recovered, false, "valid detached wires must not trigger recovery");
  assert.deepEqual(autosaved.project.circuits[project.rootCircuitId].wires, root.wires);

  values.set("project", "{broken");
  assert.match(safeLoadProjectFromStorage("project").warning, /Резервну копію збережено/);
  assert.equal(values.get("project.backup"), "{broken");
  setStorage({
    getItem: (key) => values.get(key) ?? null,
    setItem: () => { throw new Error("Storage full"); },
  });
  const failedBackup = safeLoadProjectFromStorage("project");
  assert.equal(failedBackup.recovered, true);
  assert.match(failedBackup.warning, /Не вдалося зберегти резервну копію/);
  assert.equal(values.get("project"), "{broken");
} finally {
  if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
  else delete globalThis.localStorage;
}

console.log("Circuit persistence: detached wire JSON/autosave round-trips, circuit IDs, cycle rejection, and backup checks passed.");
