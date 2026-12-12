import assert from 'node:assert/strict';
import {
  detectWireCrossingsAndJunctions,
  orthogonalRoutePoints,
  routeWireWithPinDirections,
} from '../web/ui/circuitGeometry.js';
import {
  cloneProject,
  createComponent,
  createEmptyLogicProject,
  evaluateCircuit,
  validateProject,
} from '../web/ui/logicCircuit.js';

let assertions = 0;
const ok = (condition, message) => { assert.ok(condition, message); assertions += 1; };
const eq = (actual, expected, message) => { assert.equal(actual, expected, message); assertions += 1; };

const project = createEmptyLogicProject();
const circuit = project.circuits[project.rootCircuitId];
const source = createComponent('SWITCH', 40, 40);
const target = createComponent('LED', 260, 40);
source.state.value = 1;
circuit.components.push(source, target);

const legacyWire = {
  id: 'legacy-wire',
  from: { componentId: source.id, pinId: 'out' },
  to: { componentId: target.id, pinId: 'in' },
};
circuit.wires.push(legacyWire);

eq(validateProject(project).length, 0, 'legacy wire without routing metadata remains valid');
ok(!('bendPoints' in legacyWire), 'legacy wire may omit bend points');

legacyWire.color = '#123456';
legacyWire.bendPoints = [{ x: 140, y: 80 }, { x: 200, y: 80 }];
const saved = cloneProject(project);
const savedWire = saved.circuits[saved.rootCircuitId].wires[0];
eq(savedWire.color, '#123456', 'wire colour survives JSON cloning');
eq(savedWire.bendPoints.length, 2, 'wire bend points survive JSON cloning');
eq(evaluateCircuit(saved, saved.rootCircuitId).pinValues.get(`${target.id}:in`), 1, 'routing metadata does not change circuit evaluation');

savedWire.bendPoints = [{ x: Number.NaN, y: 80 }];
ok(validateProject(saved).some((error) => error.includes('координату точки згину') || error.includes('координати маршруту')), 'invalid bend-point coordinates are rejected');

{
  const from = { x: 0, y: 0 };
  const to = { x: 200, y: 0 };
  const obstacle = { x: 80, y: -25, width: 40, height: 50 };
  const bends = routeWireWithPinDirections(from, to, null, null, 10, { obstacles: [obstacle] });
  const points = orthogonalRoutePoints(from, bends, to);
  ok(points.length > 2, 'obstacle routing still works with no pin exit hints');
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const crossesBody = a.y === b.y
      ? a.y > obstacle.y && a.y < obstacle.y + obstacle.height &&
        Math.min(a.x, b.x) < obstacle.x + obstacle.width && Math.max(a.x, b.x) > obstacle.x
      : a.x > obstacle.x && a.x < obstacle.x + obstacle.width &&
        Math.min(a.y, b.y) < obstacle.y + obstacle.height && Math.max(a.y, b.y) > obstacle.y;
    ok(!crossesBody, 'wire avoids the obstacle on every segment');
  }
}

{
  // A long import can place endpoints far apart. Crossing detection must
  // inspect the occupied buckets rather than stepping across empty space.
  const x = 1e9;
  const from = { x: -x, y: 0 };
  const to = { x, y: 0 };
  const existing = [{ x: 0, y: -40 }, { x: 0, y: 40 }];
  const result = detectWireCrossingsAndJunctions([
    { id: 'wide', netId: 'wide-net', points: [from, to] },
    { id: 'cross', netId: 'cross-net', points: existing },
  ]);
  assert.deepEqual(result.crossingsByWire.get('wide'), [{ x: 0, y: 0 }]);
  assertions += 1;
  eq(result.junctions.length, 0, 'a crossing across a sparse span is not a connection');
  const bends = routeWireWithPinDirections(from, to, null, null, 10, {
    existingWires: [{ points: existing }],
  });
  const points = orthogonalRoutePoints(from, bends, to);
  assert.deepEqual([points[0], points.at(-1)], [from, to]);
  assertions += 1;
}

console.log(`Logic-wire routing tests: PASS (${assertions} assertions)`);
