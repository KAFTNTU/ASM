// Rotation geometry for the schematic editor.
//
// Components can be rotated in 90-degree steps. Pin positions, bounding boxes
// and the outward lead direction all have to follow, otherwise wires attach to
// the wrong side of a symbol and marquee selection misses rotated parts.

import assert from "node:assert/strict";
import fs from "node:fs";
import {
  createComponent,
  createEmptyLogicProject,
  evaluateCircuit,
  getComponentBounds,
  getComponentPins,
  getPinPosition,
} from "../web/ui/logicCircuit.js";
import { pinExitDirectionFromBounds } from "../web/ui/circuitGeometry.js";
import { parseAndMigrateProject } from "../web/ui/circuitPersistence.js";

let assertions = 0;
const eq = (actual, expected, message) => { assert.deepEqual(actual, expected, message); assertions += 1; };
const ok = (condition, message) => { assert.ok(condition, message); assertions += 1; };
const near = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${message} (got ${actual}, expected ~${expected})`);
  assertions += 1;
};

// --- Persistence accepts the four legal quarter turns ----------------------
{
  const saved = createEmptyLogicProject();
  const circuit = saved.circuits[saved.rootCircuitId];
  for (const rotation of [undefined, 0, 90, 180, 270, -90, 45, 360]) {
    const gate = createComponent("AND", 100, 100);
    gate.rotation = rotation;
    circuit.components.push(gate);
  }
  const loaded = parseAndMigrateProject(saved);
  eq(loaded.errors, [], "invalid legacy rotations can be recovered");
  eq(loaded.project.circuits[saved.rootCircuitId].components.map((gate) => gate.rotation ?? 0),
    [0, 0, 90, 180, 270, 0, 0, 0], "valid rotations persist and invalid rotations reset");
  eq(loaded.warnings.length, 3, "invalid stored rotations are reported");
}

const project = createEmptyLogicProject();

// --- Bounding box swaps axes on the quarter turns ---------------------------
{
  const gate = createComponent("AND", 100, 100);
  const base = getComponentBounds(gate, project);
  ok(base.width !== base.height, "AND gate body is not square, so the swap is observable");

  gate.rotation = 0;
  eq(getComponentBounds(gate, project), base, "0 degrees keeps the base bounds");
  gate.rotation = 180;
  eq(getComponentBounds(gate, project), base, "180 degrees keeps the base bounds");
  for (const rotation of [90, 270]) {
    gate.rotation = rotation;
    eq(getComponentBounds(gate, project), {
      x: base.x + (base.width - base.height) / 2,
      y: base.y + (base.height - base.width) / 2,
      width: base.height,
      height: base.width,
    }, `${rotation} degrees swaps the axes without moving the center`);
  }
}

// --- Pins stay inside the bounding box at every rotation --------------------
for (const kind of ["AND", "OR", "NOT", "TRISTATE", "DFF", "MUX4", "SEVEN_SEG"]) {
  for (const rotation of [0, 90, 180, 270]) {
    const component = createComponent(kind, 200, 140);
    component.rotation = rotation;
    const bounds = getComponentBounds(component, project);
    for (const pin of getComponentPins(component, project)) {
      const point = getPinPosition(component, pin.id, project);
      const insideX = point.x >= bounds.x - 0.01 && point.x <= bounds.x + bounds.width + 0.01;
      const insideY = point.y >= bounds.y - 0.01 && point.y <= bounds.y + bounds.height + 0.01;
      ok(insideX && insideY, `${kind} @${rotation}: pin ${pin.id} stays within the bounding box`);
    }
  }
}

// --- Pins remain distinct after rotation (no collapsing onto one point) -----
for (const rotation of [0, 90, 180, 270]) {
  const gate = createComponent("AND", 0, 0);
  gate.rotation = rotation;
  const points = getComponentPins(gate, project)
    .map((pin) => { const p = getPinPosition(gate, pin.id, project); return `${p.x.toFixed(2)}:${p.y.toFixed(2)}`; });
  eq(new Set(points).size, points.length, `AND @${rotation}: every pin has a distinct position`);
}

// --- Outward lead direction follows the rotation ----------------------------
{
  const gate = createComponent("AND", 0, 0);
  const inputId = getComponentPins(gate, project).find((pin) => pin.direction === "input").id;
  const outputId = getComponentPins(gate, project).find((pin) => pin.direction === "output").id;
  const direction = (pinId) => pinExitDirectionFromBounds(
    getPinPosition(gate, pinId, project), getComponentBounds(gate, project));

  const expected = {
    0: { input: { dx: -1, dy: 0 }, output: { dx: 1, dy: 0 } },
    90: { input: { dx: 0, dy: -1 }, output: { dx: 0, dy: 1 } },
    180: { input: { dx: 1, dy: 0 }, output: { dx: -1, dy: 0 } },
    270: { input: { dx: 0, dy: 1 }, output: { dx: 0, dy: -1 } },
  };
  for (const rotation of [0, 90, 180, 270]) {
    gate.rotation = rotation;
    eq(direction(inputId), expected[rotation].input, `input lead points outward @${rotation}`);
    eq(direction(outputId), expected[rotation].output, `output lead points outward @${rotation}`);
  }
  // Inputs and outputs must always face opposite ways.
  for (const rotation of [0, 90, 180, 270]) {
    gate.rotation = rotation;
    const a = direction(inputId);
    const b = direction(outputId);
    eq({ dx: a.dx + b.dx, dy: a.dy + b.dy }, { dx: 0, dy: 0 }, `input and output leads are opposed @${rotation}`);
  }
}

// --- Four quarter turns return a component to its starting geometry ---------
{
  const gate = createComponent("OR", 60, 60);
  const before = getComponentPins(gate, project).map((pin) => getPinPosition(gate, pin.id, project));
  for (let turn = 0; turn < 4; turn += 1) gate.rotation = ((gate.rotation ?? 0) + 90) % 360;
  const after = getComponentPins(gate, project).map((pin) => getPinPosition(gate, pin.id, project));
  eq(after, before, "rotating a full turn restores the original pin positions");
}

// --- Rotation is purely visual: it must not change simulation results -------
{
  const rotated = createEmptyLogicProject();
  const circuit = rotated.circuits[rotated.rootCircuitId];
  const a = createComponent("SWITCH", 0, 0);
  const b = createComponent("SWITCH", 0, 100);
  const gate = createComponent("AND", 200, 40);
  const led = createComponent("LED", 400, 40);
  a.state.value = 1;
  b.state.value = 1;
  gate.rotation = 90;
  led.rotation = 180;
  circuit.components.push(a, b, gate, led);

  const inputs = getComponentPins(gate, rotated).filter((pin) => pin.direction === "input");
  const output = getComponentPins(gate, rotated).find((pin) => pin.direction === "output");
  circuit.wires.push(
    { id: "w1", from: { componentId: a.id, pinId: "out" }, to: { componentId: gate.id, pinId: inputs[0].id } },
    { id: "w2", from: { componentId: b.id, pinId: "out" }, to: { componentId: gate.id, pinId: inputs[1].id } },
    { id: "w3", from: { componentId: gate.id, pinId: output.id }, to: { componentId: led.id, pinId: "in" } },
  );

  eq(evaluateCircuit(rotated, rotated.rootCircuitId).pinValues.get(`${led.id}:in`), 1,
    "1 AND 1 lights the LED even when the gate is rotated");
  b.state.value = 0;
  eq(evaluateCircuit(rotated, rotated.rootCircuitId).pinValues.get(`${led.id}:in`), 0,
    "1 AND 0 stays low when the gate is rotated");
}


// --- Seven-segment artwork ---------------------------------------------------
// The digit must be built from segments of a single uniform thickness,
// otherwise numerals look lopsided. Parse the paths straight out of the
// editor source so the test tracks the real artwork.
{
  const source = fs.readFileSync(new URL("../src/ui/logicEditor.ts", import.meta.url), "utf8");
  const block = source.slice(source.indexOf("const segments: Record<string, string>"));
  const paths = {};
  for (const match of block.slice(0, block.indexOf("};")).matchAll(/([a-g]):\s*"([^"]+)"/g)) {
    paths[match[1]] = match[2];
  }
  eq(Object.keys(paths).sort().join(""), "abcdefg", "all seven segments are defined");

  const bounds = (d) => {
    const xs = [];
    const ys = [];
    let x = 0;
    let y = 0;
    for (const token of d.match(/[MLHV][^MLHVZ]*/g) ?? []) {
      const numbers = (token.slice(1).match(/-?[\d.]+/g) ?? []).map(Number);
      if (token[0] === "M" || token[0] === "L") { [x, y] = numbers; xs.push(x); ys.push(y); }
      else if (token[0] === "H") { [x] = numbers; xs.push(x); }
      else if (token[0] === "V") { [y] = numbers; ys.push(y); }
    }
    return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys),
      left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };

  const horizontal = ["a", "d", "g"].map((key) => bounds(paths[key]));
  const vertical = ["b", "c", "e", "f"].map((key) => bounds(paths[key]));
  const thickness = horizontal[0].height;
  for (const box of horizontal) eq(box.height, thickness, "every horizontal segment has the same thickness");
  for (const box of vertical) eq(box.width, thickness, "vertical segments are as thick as horizontal ones");

  // Symmetry: the two vertical columns must mirror about the digit centre.
  const [b, c, e, f] = vertical;
  eq(b.left, c.left, "the two right-hand segments share a column");
  eq(e.left, f.left, "the two left-hand segments share a column");
  const centre = (horizontal[0].left + horizontal[0].right) / 2;
  near((b.left + b.right) / 2 - centre, centre - (f.left + f.right) / 2, 0.01,
    "left and right columns are symmetric about the digit centre");

  // Segment g must sit exactly midway between a and d.
  const [a, d, g] = horizontal;
  near((g.top + g.bottom) / 2, ((a.top + a.bottom) / 2 + (d.top + d.bottom) / 2) / 2, 0.01,
    "the middle bar is centred between the top and bottom bars");

  // Everything has to stay inside the inset body of the current symbol.
  const body = getComponentBounds(createComponent("SEVEN_SEG", 0, 0), project);
  for (const [name, path] of Object.entries(paths)) {
    const box = bounds(path);
    ok(box.left >= 8 && box.right <= body.width - 8 && box.top >= 4 && box.bottom <= body.height - 4,
      `segment ${name} stays inside the component body`);
  }
}

console.log(`Logic geometry/rotation tests: PASS (${assertions} assertions)`);
