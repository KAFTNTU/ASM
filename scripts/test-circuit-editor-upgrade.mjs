import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { performance } from 'node:perf_hooks';

import {
  createBoardLogicAdapter,
  createComponent,
  createCustomChip,
  createEmptyLogicProject,
  createStableId,
  evaluateCircuit,
  getComponentBounds,
  getComponentPins,
  getComponentSize,
  getPinPosition,
  stepLogicProject,
  validateProject,
} from '../web/ui/logicCircuit.js';
import { evaluateAnalogCircuit } from '../web/ui/analogCircuit.js';
import {
  buildOrthogonalPathWithHops,
  computeWireNetIds,
  defaultWireBendPoints,
  detectWireCrossingsAndJunctions,
  isAutoDefaultBendPoints,
  orthogonalPathFromPoints,
  orthogonalRoutePoints,
  parseEngineeringValue,
  routeCornerHandles,
  snapToGrid,
} from '../web/ui/circuitGeometry.js';
import {
  CIRCUIT_EXAMPLES,
  CIRCUIT_SCHEMA_VERSION,
  parseAndMigrateProject,
  parseProjectJsonText,
  safeLoadProjectFromStorage,
  safeSaveProjectToStorage,
  sanitizeProjectForExport,
} from '../web/ui/circuitPersistence.js';
import { compileAsm } from '../web/ui/asmCompiler.js';
import { Board } from '../web/vm/board.js';

// Map browser-CDN WASI shim import inside web/vm/emu8051Wasm.js to the local npm package
// so we can exercise the exact production EmuBoardController + public/emu8051.wasm in Node.js.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim')) {
      return nextResolve('@bjorn3/browser_wasi_shim', context);
    }
    return nextResolve(specifier, context);
  },
});

const { EmuBoardController } = await import('../web/vm/emuBoardController.js');

// ============================================================================
// Minimal test harness with per-section accounting
// ============================================================================

let totalAssertions = 0;
let sectionAssertions = 0;
const sectionResults = [];

function ok(condition, message) {
  assert.ok(condition, message);
  totalAssertions += 1;
  sectionAssertions += 1;
}

function eq(actual, expected, message) {
  assert.equal(actual, expected, message);
  totalAssertions += 1;
  sectionAssertions += 1;
}

function deepEq(actual, expected, message) {
  assert.deepEqual(actual, expected, message);
  totalAssertions += 1;
  sectionAssertions += 1;
}

function near(actual, expected, tolerance, message) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `${message}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
  totalAssertions += 1;
  sectionAssertions += 1;
}

async function runSection(index, title, fn) {
  sectionAssertions = 0;
  const started = performance.now();
  await fn();
  const elapsedMs = performance.now() - started;
  sectionResults.push({ index, title, assertions: sectionAssertions, elapsedMs });
  console.log(`[PASS] Section ${index}: ${title} (${sectionAssertions} assertions, ${elapsedMs.toFixed(1)} ms)`);
}

function makeFixture(name = 'Test circuit') {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  const ids = new Set();
  const wireIds = new Set();

  const add = (kind, x = 0, y = 0, label) => {
    const comp = createComponent(kind, x, y, ids);
    ids.add(comp.id);
    if (label !== undefined) comp.label = label;
    circuit.components.push(comp);
    return comp;
  };

  const connect = (from, fromPin, to, toPin, extra = {}) => {
    const id = createStableId('w', wireIds);
    wireIds.add(id);
    const wire = {
      id,
      from: { componentId: from.id, pinId: fromPin },
      to: { componentId: to.id, pinId: toPin },
      ...extra,
    };
    circuit.wires.push(wire);
    return wire;
  };

  return { project, circuit, add, connect };
}

function digitalPin(result, component, pinId) {
  return result.pinValues.get(`${component.id}:${pinId}`);
}

function assertNoNonFiniteAnalogValues(result, contextLabel) {
  for (const [k, v] of result.pinVoltages.entries()) {
    ok(Number.isFinite(v), `${contextLabel}: pinVoltage ${k} must be finite (got ${v})`);
  }
  for (const [k, v] of result.nodeVoltages.entries()) {
    ok(Number.isFinite(v), `${contextLabel}: nodeVoltage ${k} must be finite (got ${v})`);
  }
  for (const [k, v] of result.componentCurrents.entries()) {
    ok(Number.isFinite(v), `${contextLabel}: componentCurrent ${k} must be finite (got ${v})`);
  }
  for (const [k, v] of result.componentPowers.entries()) {
    ok(Number.isFinite(v), `${contextLabel}: componentPower ${k} must be finite (got ${v})`);
  }
  for (const [ch, info] of result.adcChannelVoltages.entries()) {
    ok(Number.isFinite(info.voltage), `${contextLabel}: adcChannel ${ch} voltage must be finite (got ${info.voltage})`);
    ok(Number.isFinite(info.code), `${contextLabel}: adcChannel ${ch} code must be finite (got ${info.code})`);
  }
}

async function withLocalFileFetch(fn) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : String(input?.url ?? '');
    if (urlStr.startsWith('file://')) {
      const bytes = fs.readFileSync(new URL(urlStr));
      return {
        ok: true,
        status: 200,
        async arrayBuffer() {
          return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        },
      };
    }
    return originalFetch(input, init);
  };
  try {
    return await fn();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function compileFirmware(source, name) {
  const compiled = compileAsm(source);
  const errors = compiled.diagnostics.filter((item) => item.level === 'error');
  deepEq(errors, [], `${name} failed to assemble: ${errors.map((e) => `L${e.line}: ${e.message}`).join('; ')}`);
  return compiled.hex;
}

// ============================================================================
// Section 1: Component Lifecycle, Rotation & Stable IDs
// ============================================================================
await runSection(1, 'Component Lifecycle, Rotation & Stable IDs', () => {
  // 1a. createStableId uniqueness across 1000 calls and prefix sanitization.
  const generated = new Set();
  for (let i = 0; i < 1000; i += 1) {
    const id = createStableId('comp', generated);
    ok(id.startsWith('comp_'), `stable ID starts with prefix (${id})`);
    ok(!generated.has(id), `stable ID #${i} is unique`);
    generated.add(id);
  }
  eq(generated.size, 1000, '1000 unique stable IDs generated');

  const sanitizedPrefixId = createStableId('R/1 *bad');
  ok(sanitizedPrefixId.startsWith('R_1__bad_'), `unsafe prefix characters sanitized (${sanitizedPrefixId})`);

  // 1b. Collision avoidance loop against existingIds.
  let probeCalls = 0;
  const collidingSet = {
    has() {
      probeCalls += 1;
      return probeCalls <= 4;
    },
  };
  const nonColliding = createStableId('wire', collidingSet);
  eq(probeCalls, 5, 'createStableId retries until existingIds.has() returns false');
  ok(nonColliding.startsWith('wire_'), 'retried stable ID keeps prefix');

  // 1c. Component creation, movement, deletion lifecycle.
  const { project, circuit, add, connect } = makeFixture('Lifecycle');
  const sw = add('SWITCH', 100, 120, 'SW1');
  const gate = add('AND', 300, 140, 'U1');
  const led = add('LED', 520, 140, 'LED1');
  connect(sw, 'out', gate, 'in0');
  connect(gate, 'out', led, 'in');
  eq(validateProject(project).length, 0, 'created circuit validates cleanly');

  const beforeBounds = getComponentBounds(gate, project);
  const beforePinOut = getPinPosition(gate, 'out', project);
  gate.x += 60;
  gate.y -= 40;
  const afterBounds = getComponentBounds(gate, project);
  const afterPinOut = getPinPosition(gate, 'out', project);
  eq(afterBounds.x, beforeBounds.x + 60, 'moved component bounds x');
  eq(afterBounds.y, beforeBounds.y - 40, 'moved component bounds y');
  eq(afterPinOut.x, beforePinOut.x + 60, 'moved component pin x');
  eq(afterPinOut.y, beforePinOut.y - 40, 'moved component pin y');

  // Delete middle component and its incident wires.
  circuit.components = circuit.components.filter((c) => c.id !== gate.id);
  circuit.wires = circuit.wires.filter((w) => w.from.componentId !== gate.id && w.to.componentId !== gate.id);
  eq(circuit.components.length, 2, 'deleted component removed');
  eq(circuit.wires.length, 0, 'incident wires removed with component');
  eq(validateProject(project).length, 0, 'circuit remains valid after deletion');

  // 1d. 0° / 90° / 180° / 270° rotation pin coordinates & bounding boxes.
  for (const kind of ['A_RESISTOR', 'A_POTENTIOMETER', 'AND']) {
    const comp = createComponent(kind, 200, 300);
    const size = getComponentSize(comp, project);
    const cx = comp.x + size.width / 2;
    const cy = comp.y + size.height / 2;
    const pins = getComponentPins(comp, project);
    const basePositions = new Map(pins.map((p) => [p.id, getPinPosition(comp, p.id, project)]));

    for (const angle of [0, 90, 180, 270]) {
      comp.rotation = angle;
      const bounds = getComponentBounds(comp, project);
      const expectedW = angle === 0 || angle === 180 ? size.width : size.height;
      const expectedH = angle === 0 || angle === 180 ? size.height : size.width;
      eq(bounds.width, expectedW, `${kind}@${angle}° bounds width`);
      eq(bounds.height, expectedH, `${kind}@${angle}° bounds height`);
      near(bounds.x + bounds.width / 2, cx, 1e-9, `${kind}@${angle}° center x preserved`);
      near(bounds.y + bounds.height / 2, cy, 1e-9, `${kind}@${angle}° center y preserved`);

      for (const pin of pins) {
        const base = basePositions.get(pin.id);
        const dx = base.x - cx;
        const dy = base.y - cy;
        let expectedX = base.x;
        let expectedY = base.y;
        if (angle === 90) {
          expectedX = cx - dy;
          expectedY = cy + dx;
        } else if (angle === 180) {
          expectedX = cx - dx;
          expectedY = cy - dy;
        } else if (angle === 270) {
          expectedX = cx + dy;
          expectedY = cy - dx;
        }
        const actual = getPinPosition(comp, pin.id, project);
        near(actual.x, expectedX, 1e-9, `${kind}:${pin.id}@${angle}° x`);
        near(actual.y, expectedY, 1e-9, `${kind}:${pin.id}@${angle}° y`);
      }
    }

    // Full 360° cycle returns exact original coordinates.
    comp.rotation = 0;
    for (const pin of pins) {
      const base = basePositions.get(pin.id);
      const restored = getPinPosition(comp, pin.id, project);
      near(restored.x, base.x, 1e-9, `${kind}:${pin.id} restored x after full rotation`);
      near(restored.y, base.y, 1e-9, `${kind}:${pin.id} restored y after full rotation`);
    }
  }
});

// ============================================================================
// Section 2: Wire Geometry, Routing, Crossings (Hops) vs Junctions (Dots) & Multi-Select
// ============================================================================
await runSection(2, 'Wire Geometry, Routing, Crossings (Hops) vs Junctions (Dots) & Multi-Select', () => {
  // 2a. snapToGrid
  eq(snapToGrid(0), 0, 'snapToGrid(0)');
  eq(snapToGrid(11), 20, 'snapToGrid(11) -> 20');
  eq(snapToGrid(9), 0, 'snapToGrid(9) -> 0');
  eq(snapToGrid(-12), -20, 'snapToGrid(-12) -> -20');
  eq(snapToGrid(26, 10), 30, 'snapToGrid with custom grid 10');
  eq(snapToGrid(14, -5), 20, 'snapToGrid falls back to default 20 on invalid grid');

  // 2b. defaultWireBendPoints, orthogonalRoutePoints, orthogonalPathFromPoints, routeCornerHandles
  const hFrom = { x: 40, y: 100 };
  const hTo = { x: 240, y: 180 };
  const hDefault = defaultWireBendPoints(hFrom, hTo, 20);
  deepEq(hDefault, [{ x: 140, y: 100 }, { x: 140, y: 180 }], 'horizontal-dominant default bend points');

  const vFrom = { x: 100, y: 20 };
  const vTo = { x: 140, y: 220 };
  const vDefault = defaultWireBendPoints(vFrom, vTo, 20);
  deepEq(vDefault, [{ x: 100, y: 120 }, { x: 140, y: 120 }], 'vertical-dominant default bend points');

  const routed = orthogonalRoutePoints(hFrom, hDefault, hTo);
  eq(routed.length, 4, 'orthogonal route has 4 distinct vertices');
  for (let i = 1; i < routed.length; i += 1) {
    ok(
      routed[i].x === routed[i - 1].x || routed[i].y === routed[i - 1].y,
      `segment ${i} is strictly orthogonal`,
    );
  }
  const pathStr = orthogonalPathFromPoints(routed);
  eq(pathStr, 'M 40 100 H 140 V 180 H 240', 'orthogonalPathFromPoints uses H/V commands');
  eq(orthogonalPathFromPoints([]), '', 'empty points -> empty path');

  const corners = routeCornerHandles(routed);
  deepEq(corners, [{ x: 140, y: 100 }, { x: 140, y: 180 }], 'routeCornerHandles extracts turning corners');

  // 2c. isAutoDefaultBendPoints distinguishes auto-default vs user-customized waypoints
  ok(isAutoDefaultBendPoints(undefined, hFrom, hTo), 'undefined bendPoints treated as auto-default');
  ok(isAutoDefaultBendPoints([], hFrom, hTo), 'empty bendPoints treated as auto-default');
  ok(isAutoDefaultBendPoints(hDefault, hFrom, hTo), 'defaultWireBendPoints recognized as auto-default');
  ok(isAutoDefaultBendPoints(corners, hFrom, hTo), 'default corner handles recognized as auto-default');
  const customBend = [{ x: 180, y: 100 }, { x: 180, y: 180 }];
  ok(!isAutoDefaultBendPoints(customBend, hFrom, hTo), 'user-shifted bendPoints NOT treated as auto-default');
  ok(
    !isAutoDefaultBendPoints([{ x: 100, y: 100 }, { x: 100, y: 40 }, { x: 200, y: 40 }], hFrom, hTo),
    'multi-bend custom route NOT treated as auto-default',
  );

  // 2d. computeWireNetIds merges connected wires and separates independent nets
  {
    const { circuit, add, connect } = makeFixture('Nets');
    const a = add('SWITCH', 0, 0, 'A');
    const b = add('AND', 200, 0, 'G1');
    const c = add('OR', 200, 120, 'G2');
    const d = add('SWITCH', 0, 200, 'B');
    const e = add('LED', 200, 200, 'L1');
    const w1 = connect(a, 'out', b, 'in0');
    const w2 = connect(a, 'out', c, 'in0');
    const w3 = connect(d, 'out', e, 'in');
    const nets = computeWireNetIds(circuit);
    eq(nets.get(w1.id), nets.get(w2.id), 'fan-out wires from same pin share one netId');
    ok(nets.get(w1.id) !== nets.get(w3.id), 'independent wires receive distinct netIds');
  }

  // 2e. detectWireCrossingsAndJunctions: 4 canonical cases
  // Case 1: Two crossing wires on DIFFERENT nets -> bridge hop on horizontal wire, ZERO junction dot
  {
    const res = detectWireCrossingsAndJunctions([
      { id: 'wh', netId: 'net_1', points: [{ x: 0, y: 100 }, { x: 200, y: 100 }] },
      { id: 'wv', netId: 'net_2', points: [{ x: 100, y: 0 }, { x: 100, y: 200 }] },
    ]);
    eq(res.junctions.length, 0, 'different-net crossing has ZERO junction dots');
    eq(res.crossingsByWire.get('wh')?.length, 1, 'crossing recorded on horizontal wire');
    eq(res.crossingsByWire.get('wv'), undefined, 'vertical wire has no bridge hop');
    near(res.crossingsByWire.get('wh')[0].x, 100, 1e-6, 'crossing x');
    near(res.crossingsByWire.get('wh')[0].y, 100, 1e-6, 'crossing y');
  }

  // Case 2: Two wires on SAME net meeting in T-junction -> junction dot, ZERO bridge hop
  {
    const res = detectWireCrossingsAndJunctions([
      { id: 'trunk', netId: 'net_1', points: [{ x: 0, y: 100 }, { x: 200, y: 100 }] },
      { id: 'branch', netId: 'net_1', points: [{ x: 100, y: 100 }, { x: 100, y: 200 }] },
    ]);
    eq(res.crossingsByWire.size, 0, 'same-net T-junction has ZERO bridge hops');
    eq(res.junctions.length, 1, 'same-net T-junction produces 1 junction dot');
    near(res.junctions[0].x, 100, 1e-6, 'T-junction x');
    near(res.junctions[0].y, 100, 1e-6, 'T-junction y');
    eq(res.junctions[0].netId, 'net_1', 'T-junction carries netId');
  }

  // Case 3: >= 3 wire endpoints of SAME net meeting at one pin/point -> junction dot
  {
    const res = detectWireCrossingsAndJunctions([
      { id: 'w1', netId: 'net_1', points: [{ x: 100, y: 100 }, { x: 0, y: 100 }] },
      { id: 'w2', netId: 'net_1', points: [{ x: 100, y: 100 }, { x: 200, y: 100 }] },
      { id: 'w3', netId: 'net_1', points: [{ x: 100, y: 100 }, { x: 100, y: 200 }] },
    ]);
    eq(res.crossingsByWire.size, 0, '3-way endpoint star has ZERO bridge hops');
    eq(res.junctions.length, 1, '3+ endpoints on same net produce 1 junction dot');
    near(res.junctions[0].x, 100, 1e-6, '3-way junction x');
    near(res.junctions[0].y, 100, 1e-6, '3-way junction y');
  }

  // Case 4: Two crossing wires on SAME net -> junction dot, ZERO bridge hop
  {
    const res = detectWireCrossingsAndJunctions([
      { id: 'wh', netId: 'net_1', points: [{ x: 0, y: 100 }, { x: 200, y: 100 }] },
      { id: 'wv', netId: 'net_1', points: [{ x: 100, y: 0 }, { x: 100, y: 200 }] },
    ]);
    eq(res.crossingsByWire.size, 0, 'same-net crossing has ZERO bridge hops');
    eq(res.junctions.length, 1, 'same-net crossing produces 1 junction dot');
    near(res.junctions[0].x, 100, 1e-6, 'same-net crossing junction x');
    near(res.junctions[0].y, 100, 1e-6, 'same-net crossing junction y');
  }

  // 2f. buildOrthogonalPathWithHops
  {
    const pts = [{ x: 0, y: 100 }, { x: 200, y: 100 }];
    const withHop = buildOrthogonalPathWithHops(pts, [{ x: 100, y: 100 }], 5);
    eq(withHop, 'M 0 100 H 95 A 5 5 0 0 1 105 100 H 200', 'left-to-right bridge hop SVG arc A 5 5');

    const rtlPts = [{ x: 200, y: 100 }, { x: 0, y: 100 }];
    const rtlWithHop = buildOrthogonalPathWithHops(rtlPts, [{ x: 100, y: 100 }], 5);
    eq(rtlWithHop, 'M 200 100 H 105 A 5 5 0 0 0 95 100 H 0', 'right-to-left bridge hop uses sweep=0');

    const noHop = buildOrthogonalPathWithHops(
      [{ x: 0, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 200 }],
      [],
      5,
    );
    eq(noHop, 'M 0 100 H 100 V 200', 'no crossings produces clean H/V path without arc');
    ok(!noHop.includes('A '), 'no-crossing path contains no arc commands');
  }

  // 2g. Multi-select translation preserves internal custom bendPoints & re-computes auto wires cleanly
  {
    const { project, circuit, add, connect } = makeFixture('MultiSelect');
    const c1 = add('A_RESISTOR', 100, 100, 'R1');
    const c2 = add('A_RESISTOR', 300, 200, 'R2');
    const p1 = getPinPosition(c1, '2', project);
    const p2 = getPinPosition(c2, '1', project);
    const customBends = [{ x: p1.x + 40, y: p1.y }, { x: p1.x + 40, y: p2.y - 40 }, { x: p2.x - 20, y: p2.y - 40 }];
    const wire = connect(c1, '2', c2, '1', { bendPoints: customBends.map((pt) => ({ ...pt })) });
    ok(!isAutoDefaultBendPoints(wire.bendPoints, p1, p2), 'custom route identified before group move');

    // Simulate multi-select drag by (+40, +60) for both components and internal wire waypoints.
    const dx = 40;
    const dy = 60;
    const selectedIds = new Set([c1.id, c2.id]);
    for (const comp of circuit.components) {
      if (selectedIds.has(comp.id)) {
        comp.x += dx;
        comp.y += dy;
      }
    }
    for (const w of circuit.wires) {
      if (selectedIds.has(w.from.componentId) && selectedIds.has(w.to.componentId) && Array.isArray(w.bendPoints)) {
        w.bendPoints = w.bendPoints.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
      }
    }
    const np1 = getPinPosition(c1, '2', project);
    const np2 = getPinPosition(c2, '1', project);
    const movedRoute = orthogonalRoutePoints(np1, wire.bendPoints, np2);
    eq(movedRoute[0].x, p1.x + dx, 'multi-select moved route start x');
    eq(movedRoute[0].y, p1.y + dy, 'multi-select moved route start y');
    eq(movedRoute[movedRoute.length - 1].x, p2.x + dx, 'multi-select moved route end x');
    eq(movedRoute[movedRoute.length - 1].y, p2.y + dy, 'multi-select moved route end y');
    ok(!isAutoDefaultBendPoints(wire.bendPoints, np1, np2), 'custom route stays custom after group move');
  }
});

// ============================================================================
// Section 3: Engineering Value Parser & Parameter Validation
// ============================================================================
await runSection(3, 'Engineering Value Parser & Parameter Validation', () => {
  const validCases = [
    ['1000', undefined, 1000],
    ['4.7k', undefined, 4700],
    ['4,7к', undefined, 4700],
    ['4.7 kΩ', { unit: 'Ω' }, 4700],
    ['100u', undefined, 100e-6],
    ['100µF', { unit: 'Ф' }, 100e-6],
    ['100мкФ', { unit: 'Ф' }, 100e-6],
    ['22n', undefined, 22e-9],
    ['470p', undefined, 470e-12],
    ['1.5M', undefined, 1.5e6],
    ['5V', { unit: 'В' }, 5],
    ['3.3В', { unit: 'В' }, 3.3],
    ['50%', { unit: '%' }, 0.5],
    ['50%', { max: 1 }, 0.5],
    ['1e3', undefined, 1000],
    ['-5V', { allowNegative: true, unit: 'В' }, -5],
    ['−5V', { allowNegative: true, unit: 'В' }, -5],
    ['2.5мА', { unit: 'А' }, 0.0025],
  ];

  for (const [input, options, expected] of validCases) {
    const parsed = parseEngineeringValue(input, options);
    eq(parsed.error, null, `valid input "${input}" produces no error (got ${parsed.error})`);
    near(parsed.value, expected, Math.max(1e-15, Math.abs(expected) * 1e-9), `parseEngineeringValue("${input}")`);
  }

  const invalidCases = [
    ['', undefined, 'empty string'],
    ['   ', undefined, 'whitespace-only string'],
    ['abc', undefined, 'alphabetic garbage'],
    ['NaN', undefined, 'NaN literal'],
    ['Infinity', undefined, 'Infinity literal'],
    ['-10', { allowNegative: false, unit: 'Ω' }, 'negative when allowNegative=false'],
    ['0', { allowZero: false, unit: 'Ω' }, 'zero when allowZero=false'],
    ['0.5', { min: 1, max: 100, unit: 'Ω' }, 'below min bound'],
    ['250', { min: 1, max: 100, unit: 'Ω' }, 'above max bound'],
    ['10xyz', undefined, 'unknown unit/suffix'],
  ];

  for (const [input, options, desc] of invalidCases) {
    const parsed = parseEngineeringValue(input, options);
    eq(parsed.value, null, `invalid input (${desc}) returns value: null`);
    ok(
      typeof parsed.error === 'string' && parsed.error.trim().length > 0,
      `invalid input (${desc}) returns non-empty error message`,
    );
    ok(/[А-Яа-яІіЇїЄєҐґ]/.test(parsed.error), `invalid input (${desc}) returns Ukrainian error: "${parsed.error}"`);
  }
});

// ============================================================================
// Section 4: Schema Versioning, Legacy Migration, Corrupted JSON & Storage Recovery
// ============================================================================
await runSection(4, 'Schema Versioning, Legacy Migration, Corrupted JSON & Storage Recovery', () => {
  eq(CIRCUIT_SCHEMA_VERSION, 2, 'current schema version is 2');

  // 4a. Legacy v1 migration
  const v1Project = {
    version: 1,
    name: 'Legacy v1 test',
    rootCircuitId: 'main',
    circuits: {
      main: {
        id: 'main',
        name: 'Головна',
        components: [
          { id: 'sw1', kind: 'SWITCH', x: 80, y: 100, label: 'SW1', props: {}, state: { value: 1 } },
          { id: 'led1', kind: 'LED', x: 280, y: 100, label: 'LED1', props: { color: 'green' }, state: {} },
        ],
        wires: [
          { id: 'w1', from: { componentId: 'sw1', pinId: 'out' }, to: { componentId: 'led1', pinId: 'in' } },
        ],
      },
    },
  };
  eq(validateProject(v1Project).length, 0, 'legacy v1 project validates');
  const migratedRes = parseProjectJsonText(JSON.stringify(v1Project));
  deepEq(migratedRes.errors, [], 'v1 migration has 0 errors');
  eq(migratedRes.migrated, true, 'v1 project flagged as migrated');
  ok(migratedRes.project !== null, 'v1 migration produces a project');
  eq(migratedRes.project.version, 2, 'migrated project upgraded to version 2');
  eq(migratedRes.project.circuits.main.components.length, 2, 'migrated components preserved');
  eq(migratedRes.project.circuits.main.wires.length, 1, 'migrated wires preserved');

  // 4b. Native v2 JSON load
  const v2Res = parseProjectJsonText(JSON.stringify(migratedRes.project));
  deepEq(v2Res.errors, [], 'v2 load has 0 errors');
  eq(v2Res.migrated, false, 'v2 load has migrated: false');
  eq(v2Res.project.version, 2, 'v2 project stays version 2');

  // 4c. Corrupted JSON syntax, null, wrong types, unknown kind, duplicate IDs,
  //     missing rootCircuitId, missing CUSTOM subcircuit, circular CUSTOM nesting, non-finite bendPoints
  const badSyntax = parseProjectJsonText('{ "version": 2, broken');
  eq(badSyntax.project, null, 'corrupted JSON syntax returns null project');
  ok(badSyntax.errors.length > 0, 'corrupted JSON syntax returns clear error');

  const nullParsed = parseAndMigrateProject(null);
  eq(nullParsed.project, null, 'null input returns null project');
  ok(nullParsed.errors.length > 0, 'null input returns error in parseAndMigrateProject');
  ok(validateProject(null).length > 0, 'null input returns error in validateProject');

  const wrongTypes = { version: 99, name: 123, rootCircuitId: 'main', circuits: [] };
  ok(validateProject(wrongTypes).length > 0, 'wrong types rejected by validateProject');
  ok(parseAndMigrateProject(wrongTypes).errors.length > 0, 'wrong types rejected by parseAndMigrateProject');

  const unknownKindProj = {
    version: 2,
    name: 'Bad kind',
    rootCircuitId: 'main',
    circuits: {
      main: {
        id: 'main',
        name: 'Main',
        components: [{ id: 'c1', kind: 'ALIEN_GATE', x: 0, y: 0, label: 'X', props: {}, state: {} }],
        wires: [],
      },
    },
  };
  ok(validateProject(unknownKindProj).length > 0, 'unknown kind rejected by validateProject');
  ok(parseProjectJsonText(JSON.stringify(unknownKindProj)).errors.length > 0, 'unknown kind rejected by parseProjectJsonText');

  const dupIdProj = {
    version: 2,
    name: 'Dup IDs',
    rootCircuitId: 'main',
    circuits: {
      main: {
        id: 'main',
        name: 'Main',
        components: [
          { id: 'dup', kind: 'CONST0', x: 0, y: 0, label: 'A', props: {}, state: {} },
          { id: 'dup', kind: 'CONST1', x: 100, y: 0, label: 'B', props: {}, state: {} },
        ],
        wires: [],
      },
    },
  };
  ok(validateProject(dupIdProj).length > 0, 'duplicate component IDs rejected by validateProject');
  ok(parseProjectJsonText(JSON.stringify(dupIdProj)).errors.length > 0, 'duplicate component IDs rejected by parseProjectJsonText');

  const missingRootProj = {
    version: 2,
    name: 'No root',
    rootCircuitId: 'does_not_exist',
    circuits: { main: { id: 'main', name: 'Main', components: [], wires: [] } },
  };
  ok(validateProject(missingRootProj).length > 0, 'missing rootCircuitId rejected by validateProject');
  ok(parseProjectJsonText(JSON.stringify(missingRootProj)).errors.length > 0, 'missing rootCircuitId rejected by parseProjectJsonText');

  const missingSubProj = {
    version: 2,
    name: 'Missing sub',
    rootCircuitId: 'main',
    circuits: {
      main: {
        id: 'main',
        name: 'Main',
        components: [{ id: 'u1', kind: 'CUSTOM', subcircuitId: 'ghost_sub', x: 0, y: 0, label: 'U1', props: {}, state: {} }],
        wires: [],
      },
    },
  };
  ok(validateProject(missingSubProj).length > 0, 'missing CUSTOM subcircuit rejected by validateProject');
  ok(parseProjectJsonText(JSON.stringify(missingSubProj)).errors.length > 0, 'missing CUSTOM subcircuit rejected by parseProjectJsonText');

  const circularProj = {
    version: 2,
    name: 'Circular CUSTOM',
    rootCircuitId: 'cA',
    circuits: {
      cA: {
        id: 'cA',
        name: 'A',
        components: [{ id: 'uA', kind: 'CUSTOM', subcircuitId: 'cB', x: 0, y: 0, label: 'ChipB', props: {}, state: {} }],
        wires: [],
      },
      cB: {
        id: 'cB',
        name: 'B',
        components: [{ id: 'uB', kind: 'CUSTOM', subcircuitId: 'cA', x: 0, y: 0, label: 'ChipA', props: {}, state: {} }],
        wires: [],
      },
    },
  };
  ok(
    validateProject(circularProj).some((e) => e.includes('циклічн')),
    'circular CUSTOM nesting rejected by validateProject',
  );
  const circularParsed = parseProjectJsonText(JSON.stringify(circularProj));
  ok(
    circularParsed.errors.length > 0 ||
      (circularParsed.project !== null && validateProject(circularParsed.project).some((e) => e.includes('циклічн'))),
    'circular CUSTOM nesting never throws in parseProjectJsonText and is rejected by validation',
  );
  const circularEval = evaluateCircuit(circularProj, 'cA');
  ok(
    circularEval.warnings.some((w) => w.includes('Рекурсивне')),
    'circular CUSTOM evaluation terminates safely with recursion warning',
  );

  const nonFiniteBendProj = {
    version: 2,
    name: 'Bad bendPoints',
    rootCircuitId: 'main',
    circuits: {
      main: {
        id: 'main',
        name: 'Main',
        components: [
          { id: 'c1', kind: 'CONST1', x: 0, y: 0, label: '1', props: {}, state: {} },
          { id: 'l1', kind: 'LED', x: 200, y: 0, label: 'L', props: {}, state: {} },
        ],
        wires: [
          {
            id: 'w1',
            from: { componentId: 'c1', pinId: 'out' },
            to: { componentId: 'l1', pinId: 'in' },
            bendPoints: [{ x: Number.NaN, y: 50 }],
          },
        ],
      },
    },
  };
  ok(validateProject(nonFiniteBendProj).length > 0, 'NaN bendPoints rejected by validateProject');
  ok(parseAndMigrateProject(nonFiniteBendProj).errors.length > 0, 'NaN bendPoints rejected by parseAndMigrateProject');
  // In JSON text, NaN serializes to null, which must also be rejected cleanly.
  ok(parseProjectJsonText(JSON.stringify(nonFiniteBendProj)).errors.length > 0, 'null bendPoint coordinate rejected by parseProjectJsonText');

  // 4d. sanitizeProjectForExport strips volatile runtime keys while preserving switch/fuse states
  {
    const { project, add } = makeFixture('Sanitize');
    project.version = 1;
    const clk = add('CLOCK', 0, 0, 'CLK');
    clk.state.lastToggleMs = 987654321;
    const cap = add('A_CAPACITOR', 100, 0, 'C1');
    cap.state.previousVoltage = 3.16;
    cap.state.lastCurrent = 0.0002;
    const vm = add('A_VOLTMETER', 200, 0, 'VM1');
    vm.state.displayValue = 4.95;
    const aLed = add('A_LED', 300, 0, 'D1');
    aLed.state.brightness = 0.85;
    aLed.state.emitting = true;
    const sw = add('SWITCH', 0, 100, 'SW1');
    sw.state.value = 1;
    const aSw = add('A_SWITCH', 100, 100, 'S1');
    aSw.state.closed = true;
    const fuse = add('A_FUSE', 200, 100, 'F1');
    fuse.state.blown = true;

    const exported = sanitizeProjectForExport(project);
    eq(exported.version, 2, 'sanitizeProjectForExport sets version: 2');
    const byId = new Map(exported.circuits[exported.rootCircuitId].components.map((c) => [c.id, c]));
    eq('lastToggleMs' in byId.get(clk.id).state, false, 'strips CLOCK lastToggleMs');
    eq('previousVoltage' in byId.get(cap.id).state, false, 'strips capacitor previousVoltage');
    eq('lastCurrent' in byId.get(cap.id).state, false, 'strips capacitor lastCurrent');
    eq('displayValue' in byId.get(vm.id).state, false, 'strips voltmeter displayValue');
    eq('brightness' in byId.get(aLed.id).state, false, 'strips LED brightness');
    eq('emitting' in byId.get(aLed.id).state, false, 'strips LED emitting');
    eq(byId.get(sw.id).state.value, 1, 'preserves SWITCH.state.value');
    eq(byId.get(aSw.id).state.closed, true, 'preserves A_SWITCH.state.closed');
    eq(byId.get(fuse.id).state.blown, true, 'preserves A_FUSE.state.blown');
    eq(clk.state.lastToggleMs, 987654321, 'sanitizeProjectForExport does not mutate original project');
  }

  // 4e. safeLoadProjectFromStorage & safeSaveProjectToStorage with in-memory mock Storage
  {
    const hadOwnLocalStorage = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

    const store = new Map();
    const mockStorage = {
      getItem(key) { return store.has(key) ? store.get(key) : null; },
      setItem(key, value) { store.set(String(key), String(value)); },
      removeItem(key) { store.delete(key); },
      clear() { store.clear(); },
    };

    try {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        writable: true,
        value: mockStorage,
      });

      const key = 'st841.test.project';
      const corruptedRaw = '{ broken_json_payload :::';
      mockStorage.setItem(key, corruptedRaw);

      const loaded = safeLoadProjectFromStorage(key);
      eq(loaded.recovered, true, 'corrupted storage triggers recovery');
      ok(typeof loaded.warning === 'string' && loaded.warning.length > 0, 'recovery produces non-empty warning');
      eq(loaded.project.version, 2, 'recovered project has version 2');
      eq(mockStorage.getItem(`${key}.backup`), corruptedRaw, 'raw corrupted JSON backed up to `${key}.backup`');

      // Normal save + load round-trip
      const { project, add } = makeFixture('Stored');
      add('SWITCH', 40, 40, 'SW_SAVED');
      const saveOk = safeSaveProjectToStorage(key, project);
      eq(saveOk.ok, true, 'safeSaveProjectToStorage succeeds on healthy storage');
      eq(saveOk.error, null, 'safeSaveProjectToStorage error is null on success');

      const reloaded = safeLoadProjectFromStorage(key);
      eq(reloaded.recovered, false, 'valid stored project loads without recovery');
      eq(reloaded.project.circuits[reloaded.project.rootCircuitId].components.length, 1, 'reloaded component preserved');

      // QuotaExceededError mock
      const quotaStorage = {
        getItem() { return null; },
        setItem() {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        },
      };
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        writable: true,
        value: quotaStorage,
      });
      const quotaRes = safeSaveProjectToStorage(key, project);
      eq(quotaRes.ok, false, 'QuotaExceededError caught cleanly with ok: false');
      ok(typeof quotaRes.error === 'string' && quotaRes.error.length > 0, 'QuotaExceededError returns user-readable error');
    } finally {
      if (hadOwnLocalStorage && originalDescriptor) {
        Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
      } else {
        delete globalThis.localStorage;
      }
    }
  }
});

// ============================================================================
// Section 5: Digital Simulation & Edge Cases
// ============================================================================
await runSection(5, 'Digital Simulation & Edge Cases', () => {
  const evalUnary = (kind, val) => {
    const { project, circuit, add, connect } = makeFixture(kind);
    const gate = add(kind);
    if (val === 0 || val === 1) {
      const sw = add('SWITCH');
      sw.state.value = val;
      connect(sw, 'out', gate, 'in');
    } else if (val === 'X') {
      const z = add('CONST0');
      const o = add('CONST1');
      connect(z, 'out', gate, 'in');
      connect(o, 'out', gate, 'in');
    }
    return digitalPin(evaluateCircuit(project, circuit.id), gate, 'out');
  };

  // Full unary truth tables
  eq(evalUnary('NOT', 0), 1, 'NOT(0) = 1');
  eq(evalUnary('NOT', 1), 0, 'NOT(1) = 0');
  eq(evalUnary('NOT', 'X'), 'X', 'NOT(X) = X');
  eq(evalUnary('NOT', 'Z'), 'X', 'NOT(Z) = X');

  eq(evalUnary('BUFFER', 0), 0, 'BUFFER(0) = 0');
  eq(evalUnary('BUFFER', 1), 1, 'BUFFER(1) = 1');
  eq(evalUnary('BUFFER', 'X'), 'X', 'BUFFER(X) = X');
  eq(evalUnary('BUFFER', 'Z'), 'X', 'BUFFER(Z) = X');

  // Full 2-input truth tables for AND, OR, NAND, NOR, XOR, XNOR
  const binaryTruthTables = {
    AND: [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
    OR: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]],
    NAND: [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]],
    NOR: [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 0]],
    XOR: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]],
    XNOR: [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
  };

  for (const [kind, rows] of Object.entries(binaryTruthTables)) {
    for (const [a, b, expected] of rows) {
      const { project, circuit, add, connect } = makeFixture(`${kind}_${a}_${b}`);
      const swA = add('SWITCH');
      const swB = add('SWITCH');
      swA.state.value = a;
      swB.state.value = b;
      const gate = add(kind);
      connect(swA, 'out', gate, 'in0');
      connect(swB, 'out', gate, 'in1');
      eq(digitalPin(evaluateCircuit(project, circuit.id), gate, 'out'), expected, `${kind}(${a},${b}) = ${expected}`);
    }
  }

  // TRISTATE enabled & Hi-Z
  {
    const { project, circuit, add, connect } = makeFixture('TRISTATE');
    const data = add('SWITCH');
    const en = add('SWITCH');
    const tri = add('TRISTATE');
    connect(data, 'out', tri, 'in');
    connect(en, 'out', tri, 'en');

    en.state.value = 1;
    data.state.value = 0;
    eq(digitalPin(evaluateCircuit(project, circuit.id), tri, 'out'), 0, 'TRISTATE(en=1, in=0) = 0');
    data.state.value = 1;
    eq(digitalPin(evaluateCircuit(project, circuit.id), tri, 'out'), 1, 'TRISTATE(en=1, in=1) = 1');
    en.state.value = 0;
    eq(digitalPin(evaluateCircuit(project, circuit.id), tri, 'out'), 'Z', 'TRISTATE(en=0, in=1) = Z');
    data.state.value = 0;
    eq(digitalPin(evaluateCircuit(project, circuit.id), tri, 'out'), 'Z', 'TRISTATE(en=0, in=0) = Z');
  }

  // DFF rising edge latch & reset
  {
    const { project, circuit, add, connect } = makeFixture('DFF');
    const d = add('SWITCH');
    const clk = add('SWITCH');
    const rst = add('SWITCH');
    const ff = add('DFF');
    connect(d, 'out', ff, 'd');
    connect(clk, 'out', ff, 'clk');
    connect(rst, 'out', ff, 'reset');

    d.state.value = 1; clk.state.value = 0; rst.state.value = 0;
    let r = stepLogicProject(project, circuit.id);
    eq(digitalPin(r, ff, 'q'), 0, 'DFF initial q=0 before rising edge');
    clk.state.value = 1;
    r = stepLogicProject(project, circuit.id);
    eq(digitalPin(r, ff, 'q'), 1, 'DFF latches D=1 on rising edge');
    eq(digitalPin(r, ff, 'nq'), 0, 'DFF /Q=0 when Q=1');
    d.state.value = 0;
    r = stepLogicProject(project, circuit.id);
    eq(digitalPin(r, ff, 'q'), 1, 'DFF holds Q=1 while CLK stays high');
    clk.state.value = 0;
    r = stepLogicProject(project, circuit.id);
    eq(digitalPin(r, ff, 'q'), 1, 'DFF holds Q=1 on falling edge');
    clk.state.value = 1;
    r = stepLogicProject(project, circuit.id);
    eq(digitalPin(r, ff, 'q'), 0, 'DFF latches D=0 on next rising edge');
    // Latch 1 again then reset
    d.state.value = 1; clk.state.value = 0; stepLogicProject(project, circuit.id);
    clk.state.value = 1; stepLogicProject(project, circuit.id);
    rst.state.value = 1;
    r = stepLogicProject(project, circuit.id);
    eq(digitalPin(r, ff, 'q'), 0, 'DFF reset forces Q=0');
    eq(digitalPin(r, ff, 'nq'), 1, 'DFF reset forces /Q=1');
  }

  // COUNTER4 full counting + wraparound + reset
  {
    const { project, circuit, add, connect } = makeFixture('COUNTER4');
    const clk = add('SWITCH');
    const rst = add('SWITCH');
    const cnt = add('COUNTER4');
    connect(clk, 'out', cnt, 'clk');
    connect(rst, 'out', cnt, 'reset');
    const readCount = (res) =>
      [0, 1, 2, 3].reduce((acc, bit) => acc | (Number(digitalPin(res, cnt, `q${bit}`)) << bit), 0);

    for (let expected = 1; expected <= 16; expected += 1) {
      clk.state.value = 0; stepLogicProject(project, circuit.id);
      clk.state.value = 1;
      const res = stepLogicProject(project, circuit.id);
      eq(readCount(res), expected & 0x0f, `COUNTER4 count after ${expected} rising edges`);
    }
    // Increment to 3 then reset
    for (let i = 0; i < 3; i += 1) {
      clk.state.value = 0; stepLogicProject(project, circuit.id);
      clk.state.value = 1; stepLogicProject(project, circuit.id);
    }
    rst.state.value = 1;
    const afterReset = stepLogicProject(project, circuit.id);
    eq(readCount(afterReset), 0, 'COUNTER4 reset clears count to 0');
  }

  // 4-state logic + multi-pass relaxation leaves NO stale conflicts
  {
    const { project, circuit, add, connect } = makeFixture('FourState');
    // Place TRISTATE BEFORE its NOT-chain enable so pass 0 sees unsettled 'X' before settling to 'Z'.
    const probe = add('PROBE', 300, 0, 'BUS');
    const tri = add('TRISTATE', 200, 0, 'T1');
    const notEn = add('NOT', 100, 0, 'N_EN');
    const c1 = add('CONST1', 0, 0, 'ONE');
    const c0 = add('CONST0', 0, 80, 'ZERO');
    const andCtrl = add('AND', 200, 160, 'AND_Z');
    const orCtrl = add('OR', 200, 240, 'OR_Z');
    connect(c1, 'out', notEn, 'in');
    connect(notEn, 'out', tri, 'en');
    connect(c1, 'out', tri, 'in');
    connect(tri, 'out', probe, 'in');
    connect(c0, 'out', probe, 'in');
    connect(c0, 'out', andCtrl, 'in0'); // in1 floating (Z)
    connect(c1, 'out', orCtrl, 'in0');  // in1 floating (Z)

    const res = evaluateCircuit(project, circuit.id);
    eq(digitalPin(res, tri, 'out'), 'Z', 'TRISTATE relaxes to Z after multi-pass enable propagation');
    eq(digitalPin(res, probe, 'in'), 0, 'shared bus settles cleanly to 0 once TRISTATE enters Z');
    eq(res.conflicts.size, 0, 'no stale conflicts remain after relaxation converges');
    eq(digitalPin(res, andCtrl, 'out'), 0, '4-state AND(0, Z) = 0');
    eq(digitalPin(res, orCtrl, 'out'), 1, '4-state OR(1, Z) = 1');
  }

  // Sequential resolution of an active 0-vs-1 conflict via DFF -> TRISTATE leaves zero stale conflicts
  {
    const { project, circuit, add, connect } = makeFixture('SeqConflictClear');
    const d = add('SWITCH');
    const clk = add('SWITCH');
    const rst = add('CONST0');
    const ff = add('DFF');
    const c0 = add('CONST0');
    const c1 = add('CONST1');
    const tri = add('TRISTATE');
    const probe = add('PROBE');
    ff.state.q = 1;
    ff.state.prevClock = 0;
    connect(d, 'out', ff, 'd');
    connect(clk, 'out', ff, 'clk');
    connect(rst, 'out', ff, 'reset');
    connect(c1, 'out', tri, 'in');
    connect(ff, 'q', tri, 'en');
    connect(tri, 'out', probe, 'in');
    connect(c0, 'out', probe, 'in');

    // Before rising edge: ff.q=1 enables TRISTATE(1) against CONST0(0) -> conflict!
    d.state.value = 0;
    clk.state.value = 0;
    const before = stepLogicProject(project, circuit.id);
    eq(digitalPin(before, probe, 'in'), 'X', 'enabled opposite driver produces X before edge');
    ok(before.conflicts.has(`${probe.id}:in`), 'conflict reported while both drivers active');

    // Rising edge latches D=0 -> disables TRISTATE -> second pass inside stepLogicProject clears conflict!
    clk.state.value = 1;
    const after = stepLogicProject(project, circuit.id);
    eq(digitalPin(after, tri, 'out'), 'Z', 'TRISTATE disabled after DFF latches 0');
    eq(digitalPin(after, probe, 'in'), 0, 'bus settles to 0 after conflict resolves');
    eq(after.conflicts.size, 0, 'stepLogicProject clears transient first-pass conflict after state advance');
  }

  // Multi-driver conflict (0 vs 1) -> 'X' and populates evaluation.conflicts
  {
    const { project, circuit, add, connect } = makeFixture('Conflict');
    const c0 = add('CONST0');
    const c1 = add('CONST1');
    const probe = add('PROBE');
    connect(c0, 'out', probe, 'in');
    connect(c1, 'out', probe, 'in');
    const res = evaluateCircuit(project, circuit.id);
    eq(digitalPin(res, probe, 'in'), 'X', 'multi-driver 0 vs 1 conflict yields X');
    ok(res.conflicts.has(`${probe.id}:in`), 'evaluation.conflicts contains conflicted pin');
  }

  // Nested CUSTOM subcircuit with out-of-order PORT_IN array & no duplicate warnings
  {
    const { project, circuit, add, connect } = makeFixture('NestedCustom');
    const chip = createCustomChip(project, circuit.id, 'A_AND_NOT_B', 2, 1, 200, 100);
    const sub = project.circuits[chip.subcircuitId];
    const portIn0 = sub.components.find((c) => c.kind === 'PORT_IN' && c.props.portIndex === 0);
    const portIn1 = sub.components.find((c) => c.kind === 'PORT_IN' && c.props.portIndex === 1);
    const portOut0 = sub.components.find((c) => c.kind === 'PORT_OUT');
    // Deliberately reverse PORT_IN order in array to verify portIndex sorting (not array order).
    sub.components = [portIn1, portIn0, portOut0];
    const inv = createComponent('NOT', 300, 160);
    const andGate = createComponent('AND', 500, 120);
    sub.components.push(inv, andGate);
    sub.wires.push(
      { id: 'sw1', from: { componentId: portIn1.id, pinId: 'out' }, to: { componentId: inv.id, pinId: 'in' } },
      { id: 'sw2', from: { componentId: portIn0.id, pinId: 'out' }, to: { componentId: andGate.id, pinId: 'in0' } },
      { id: 'sw3', from: { componentId: inv.id, pinId: 'out' }, to: { componentId: andGate.id, pinId: 'in1' } },
      { id: 'sw4', from: { componentId: andGate.id, pinId: 'out' }, to: { componentId: portOut0.id, pinId: 'in' } },
    );

    const swA = add('SWITCH', 0, 80, 'A');
    const swB = add('SWITCH', 0, 160, 'B');
    const probe = add('PROBE', 420, 100, 'Y');
    connect(swA, 'out', chip, 'in0');
    connect(swB, 'out', chip, 'in1');
    connect(chip, 'out0', probe, 'in');

    for (const [a, b, expected] of [[0, 0, 0], [0, 1, 0], [1, 0, 1], [1, 1, 0]]) {
      swA.state.value = a;
      swB.state.value = b;
      const res = evaluateCircuit(project, circuit.id);
      eq(digitalPin(res, probe, 'in'), expected, `CUSTOM(A=${a}, B=${b}) -> A & !B = ${expected}`);
      eq(res.warnings.length, 0, `CUSTOM(A=${a}, B=${b}) emits no spurious warnings`);
    }

    // Two instances of a subcircuit with a warning must deduplicate warnings.
    const warnChip1 = createCustomChip(project, circuit.id, 'WARN_SUB', 1, 1, 200, 300);
    const warnSub = project.circuits[warnChip1.subcircuitId];
    const osc = createComponent('NOT', 300, 100, new Set(warnSub.components.map((c) => c.id)));
    warnSub.components.push(osc);
    warnSub.wires.push({ id: 'cyc', from: { componentId: osc.id, pinId: 'out' }, to: { componentId: osc.id, pinId: 'in' } });
    const warnChip2 = add('CUSTOM', 200, 420, 'WARN_SUB_2');
    warnChip2.subcircuitId = warnChip1.subcircuitId;
    const dupWarnRes = evaluateCircuit(project, circuit.id);
    eq(
      dupWarnRes.warnings.length,
      new Set(dupWarnRes.warnings).size,
      'nested subcircuit warnings are deduplicated',
    );
  }
});

// ============================================================================
// Section 6: Numerical Analog Physics Benchmarks & Edge Cases
// ============================================================================
await runSection(6, 'Numerical Analog Physics Benchmarks & Edge Cases', () => {
  // 6a. Ohm's Law: 5 V + 1 kΩ -> 5 mA, 5 V, 25 mW
  {
    const { project, circuit, add, connect } = makeFixture('OhmsLaw');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const r = add('A_RESISTOR');
    vdc.props.voltage = 5;
    r.props.resistance = 1000;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', r, '1');
    connect(r, '2', gnd, '1');
    const res = evaluateAnalogCircuit(project, circuit.id);
    ok(res.converged, 'Ohm law converges');
    deepEq(res.errors, [], 'Ohm law has 0 errors');
    near(res.componentCurrents.get(r.id), 0.005, 1e-6, 'Ohm law current = 5 mA');
    near(res.pinVoltages.get(`${r.id}:1`) - res.pinVoltages.get(`${r.id}:2`), 5.0, 1e-6, 'Ohm law voltage = 5.0 V');
    near(res.componentPowers.get(r.id), 0.025, 1e-6, 'Ohm law power = 25 mW');
  }

  // 6b. Voltage Divider: 5 V + 1 kΩ + 1 kΩ -> 2.500 V midpoint, 2.500 mA
  {
    const { project, circuit, add, connect } = makeFixture('Divider');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const r1 = add('A_RESISTOR');
    const r2 = add('A_RESISTOR');
    vdc.props.voltage = 5;
    r1.props.resistance = 1000;
    r2.props.resistance = 1000;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', r1, '1');
    connect(r1, '2', r2, '1');
    connect(r2, '2', gnd, '1');
    const res = evaluateAnalogCircuit(project, circuit.id);
    ok(res.converged, 'divider converges');
    near(res.pinVoltages.get(`${r1.id}:2`), 2.5, 1e-4, 'divider midpoint = 2.500 V');
    near(res.componentCurrents.get(r1.id), 0.0025, 1e-6, 'divider current = 2.500 mA');
    near(res.componentCurrents.get(r2.id), 0.0025, 1e-6, 'divider R2 current = 2.500 mA');
  }

  // 6c. LED + Resistor: Forward-biased & Reverse-biased
  {
    const { project, circuit, add, connect } = makeFixture('LEDForward');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const r = add('A_RESISTOR');
    const led = add('A_LED');
    vdc.props.voltage = 5;
    r.props.resistance = 220;
    led.props.forwardVoltage = 2.0;
    led.props.onResistance = 10;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', r, '1');
    connect(r, '2', led, 'A');
    connect(led, 'K', gnd, '1');
    const res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    ok(res.converged, 'forward LED circuit converges');
    deepEq(res.errors, [], 'forward LED circuit has 0 errors');
    const current = res.componentCurrents.get(led.id);
    ok(current >= 0.011 && current <= 0.015, `forward LED current ~11-15 mA (got ${(current * 1000).toFixed(2)} mA)`);
    ok(led.state.brightness > 0.4, `forward LED brightness > 0.4 (got ${led.state.brightness})`);
  }
  {
    const { project, circuit, add, connect } = makeFixture('LEDReverse');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const r = add('A_RESISTOR');
    const led = add('A_LED');
    vdc.props.voltage = 5;
    r.props.resistance = 220;
    led.props.forwardVoltage = 2.0;
    led.props.onResistance = 10;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', r, '1');
    connect(r, '2', led, 'K');
    connect(led, 'A', gnd, '1');
    const res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    ok(res.converged, 'reverse LED circuit converges');
    const current = res.componentCurrents.get(led.id);
    ok(Math.abs(current) < 1e-5, `reverse LED current ~0 A (got ${current})`);
    eq(led.state.brightness, 0, 'reverse LED brightness === 0');
  }

  // 6d. Potentiometer live sweep & rheostat power
  {
    const { project, circuit, add, connect } = makeFixture('PotSweep');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const pot = add('A_POTENTIOMETER');
    vdc.props.voltage = 5;
    pot.props.resistance = 10000;
    // Pin 2 = +5V, Pin 1 = GND so R(1,W)=R*pos gives V(W)=5*pos
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', pot, '2');
    connect(pot, '1', gnd, '1');

    for (const [pos, expectedV] of [[0, 0], [0.25, 1.25], [0.5, 2.5], [0.75, 3.75], [1.0, 5.0]]) {
      pot.props.position = pos;
      const res = evaluateAnalogCircuit(project, circuit.id);
      ok(res.converged, `pot sweep pos=${pos} converges`);
      near(res.pinVoltages.get(`${pot.id}:W`), expectedV, 0.02, `pot wiper at pos=${pos}`);
      ok(Math.abs(res.componentCurrents.get(pot.id)) > 0.0004, `pot non-zero current at pos=${pos}`);
      ok(res.componentPowers.get(pot.id) > 0.002, `pot non-zero power at pos=${pos}`);
    }
  }
  {
    // Rheostat connection (only pin 1 and wiper W connected, pin 2 floating)
    const { project, circuit, add, connect } = makeFixture('PotRheostat');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const pot = add('A_POTENTIOMETER');
    vdc.props.voltage = 5;
    pot.props.resistance = 10000;
    pot.props.position = 0.5;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', pot, '1');
    connect(pot, 'W', gnd, '1');
    const res = evaluateAnalogCircuit(project, circuit.id);
    ok(res.converged, 'rheostat pot converges');
    near(Math.abs(res.componentCurrents.get(pot.id)), 0.001, 1e-5, 'rheostat current = 1 mA');
    near(res.componentPowers.get(pot.id), 0.005, 1e-5, 'rheostat power = 5 mW');
  }

  // 6e. RC Transient (5 V, 10 kΩ, 100 µF, τ = 1.0 s)
  {
    const { project, circuit, add, connect } = makeFixture('RCTransient');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const r = add('A_RESISTOR');
    const c = add('A_CAPACITOR');
    vdc.props.voltage = 5;
    r.props.resistance = 10000;
    c.props.capacitance = 100e-6;
    c.props.initialVoltage = 0;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', r, '1');
    connect(r, '2', c, '1');
    connect(c, '2', gnd, '1');

    let prevV = -1;
    let step1Current = 0;
    for (let step = 1; step <= 100; step += 1) {
      const res = evaluateAnalogCircuit(project, circuit.id, {
        dtSeconds: 0.01,
        timeSeconds: step * 0.01,
        advanceState: true,
      });
      ok(res.converged, `RC step ${step} converges`);
      const vc = res.pinVoltages.get(`${c.id}:1`) - res.pinVoltages.get(`${c.id}:2`);
      if (step === 1) {
        step1Current = res.componentCurrents.get(c.id);
      } else {
        ok(vc > prevV, `RC voltage rises monotonically at step ${step} (${prevV.toFixed(4)} -> ${vc.toFixed(4)})`);
      }
      prevV = vc;
    }
    ok(step1Current > 0.0004, `RC step-1 charging current > 0.4 mA (got ${(step1Current * 1000).toFixed(3)} mA)`);
    const theoreticalAtTau = 5 * (1 - Math.exp(-1));
    near(prevV, theoreticalAtTau, 0.15, `RC V_C(1.0 s) ≈ ${theoreticalAtTau.toFixed(4)} V`);
  }

  // 6f. Op-Amp Unity-Gain Voltage Follower
  {
    const { project, circuit, add, connect } = makeFixture('OpAmpFollower');
    const gnd = add('A_GND');
    const vin = add('A_VDC');
    const op = add('A_OP_AMP');
    vin.props.voltage = 2.0;
    connect(vin, '-', gnd, '1');
    connect(vin, '+', op, 'IN+');
    connect(op, 'OUT', op, 'IN-');
    const res = evaluateAnalogCircuit(project, circuit.id);
    ok(res.converged, 'op-amp unity follower converges');
    deepEq(res.errors, [], 'op-amp unity follower has 0 errors');
    near(res.pinVoltages.get(`${op.id}:OUT`), 2.0, 0.02, 'op-amp unity follower V(OUT) ≈ 2.0 V');
  }

  // 6g. Comparator with Hysteresis
  {
    const { project, circuit, add, connect } = makeFixture('ComparatorHysteresis');
    const gnd = add('A_GND');
    const ref = add('A_VDC');
    const sig = add('A_VDC');
    const cmp = add('A_COMPARATOR');
    ref.props.voltage = 2.5;
    cmp.props.hysteresis = 0.5;
    cmp.props.highVoltage = 5;
    cmp.props.lowVoltage = 0;
    connect(ref, '-', gnd, '1');
    connect(sig, '-', gnd, '1');
    connect(ref, '+', cmp, 'IN-');
    connect(sig, '+', cmp, 'IN+');

    sig.props.voltage = 2.0;
    let res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    eq(cmp.state.high, false, 'comparator low at 2.0 V');
    near(res.pinVoltages.get(`${cmp.id}:OUT`), 0, 1e-4, 'comparator V(OUT)=0 V at 2.0 V');

    sig.props.voltage = 2.65; // diff = +0.15 < +0.25 hysteresis half-band -> remains low
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    eq(cmp.state.high, false, 'comparator holds low inside hysteresis band');

    sig.props.voltage = 2.9; // diff = +0.40 > +0.25 -> flips high
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    eq(cmp.state.high, true, 'comparator flips high above upper threshold');
    near(res.pinVoltages.get(`${cmp.id}:OUT`), 5, 1e-4, 'comparator V(OUT)=5 V after rising flip');

    sig.props.voltage = 2.35; // diff = -0.15 > -0.25 -> holds high
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    eq(cmp.state.high, true, 'comparator holds high inside hysteresis band');

    sig.props.voltage = 2.1; // diff = -0.40 < -0.25 -> flips low
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    eq(cmp.state.high, false, 'comparator flips low below lower threshold');
    near(res.pinVoltages.get(`${cmp.id}:OUT`), 0, 1e-4, 'comparator V(OUT)=0 V after falling flip');
  }

  // 6h. Open Circuit
  {
    const { project, circuit, add, connect } = makeFixture('OpenCircuit');
    const gnd = add('A_GND');
    const vdc = add('A_VDC');
    const sw = add('A_SWITCH');
    const r = add('A_RESISTOR');
    vdc.props.voltage = 5;
    sw.state.closed = false;
    r.props.resistance = 1000;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', sw, '1');
    connect(sw, '2', r, '1');
    connect(r, '2', gnd, '1');
    const res = evaluateAnalogCircuit(project, circuit.id);
    ok(res.converged, 'open circuit converges');
    near(res.pinVoltages.get(`${r.id}:1`), 0, 1e-4, 'open circuit load voltage ≈ 0 V');
    ok(Math.abs(res.componentCurrents.get(r.id)) < 1e-6, 'open circuit current ≈ 0 A');
  }

  // 6i. Diagnostics & NaN/Infinity Safety
  // Missing GND
  {
    const { project, circuit, add, connect } = makeFixture('MissingGND');
    const vdc = add('A_VDC');
    const r = add('A_RESISTOR');
    connect(vdc, '+', r, '1');
    connect(r, '2', vdc, '-');
    const res = evaluateAnalogCircuit(project, circuit.id);
    eq(res.converged, false, 'missing GND sets converged=false');
    ok(res.errors.some((e) => e.includes('GND')), 'missing GND mentions GND');
    assertNoNonFiniteAnalogValues(res, 'missing GND');
  }

  // Floating island (unattached GND + floating closed loop)
  {
    const { project, circuit, add, connect } = makeFixture('FloatingIsland');
    add('A_GND'); // unattached
    const vdc = add('A_VDC', 0, 0, 'V_FLOAT');
    const r = add('A_RESISTOR', 100, 0, 'R_FLOAT');
    connect(vdc, '+', r, '1');
    connect(r, '2', vdc, '-');
    const res = evaluateAnalogCircuit(project, circuit.id);
    ok(
      res.warnings.some((w) => w.includes('Плаваючий') || w.includes('GND')),
      `floating island warns about floating node/GND (got: ${res.warnings.join('; ')})`,
    );
    assertNoNonFiniteAnalogValues(res, 'floating island');
  }

  // Direct short circuit across A_VDC
  {
    const { project, circuit, add, connect } = makeFixture('ShortCircuit');
    const gnd = add('A_GND');
    const vdc = add('A_VDC', 0, 0, 'V_SHORT');
    vdc.props.voltage = 5;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', vdc, '-');
    const res = evaluateAnalogCircuit(project, circuit.id);
    eq(res.converged, false, 'direct short circuit sets converged=false');
    ok(
      res.errors.some((e) => e.toLowerCase().includes('коротке замикання')),
      `short circuit reports clear error (got: ${res.errors.join('; ')})`,
    );
    assertNoNonFiniteAnalogValues(res, 'short circuit');
  }

  // Conflicting parallel voltage sources
  {
    const { project, circuit, add, connect } = makeFixture('ParallelConflict');
    const gnd = add('A_GND');
    const v1 = add('A_VDC', 0, 0, 'V1');
    const v2 = add('A_VDC', 100, 0, 'V2');
    v1.props.voltage = 5;
    v2.props.voltage = 3;
    connect(v1, '-', gnd, '1');
    connect(v2, '-', gnd, '1');
    connect(v1, '+', v2, '+');
    const res = evaluateAnalogCircuit(project, circuit.id);
    eq(res.converged, false, 'conflicting parallel sources sets converged=false');
    ok(
      res.errors.some((e) => e.includes('Конфлікт')),
      `conflicting parallel sources reports clear error (got: ${res.errors.join('; ')})`,
    );
    assertNoNonFiniteAnalogValues(res, 'parallel voltage conflict');
  }

  // Invalid component parameters (NaN, negative, zero) -> warnings naming component + zero NaN/Infinity
  {
    const { project, circuit, add, connect } = makeFixture('InvalidParams');
    const gnd = add('A_GND');
    const vdc = add('A_VDC', 0, 0, 'V1');
    const rNan = add('A_RESISTOR', 100, 0, 'R_NAN');
    const rNeg = add('A_RESISTOR', 200, 0, 'R_NEG');
    const rZero = add('A_RESISTOR', 300, 0, 'R_ZERO');
    const cNan = add('A_CAPACITOR', 400, 0, 'C_NAN');
    rNan.props.resistance = Number.NaN;
    rNeg.props.resistance = -5;
    rZero.props.resistance = 0;
    cNan.props.capacitance = Number.NaN;
    connect(vdc, '-', gnd, '1');
    for (const comp of [rNan, rNeg, rZero, cNan]) {
      connect(vdc, '+', comp, '1');
      connect(comp, '2', gnd, '1');
    }
    const res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    for (const label of ['R_NAN', 'R_NEG', 'R_ZERO', 'C_NAN']) {
      ok(
        res.warnings.some((w) => w.includes(label)),
        `invalid parameter warning names ${label}`,
      );
    }
    assertNoNonFiniteAnalogValues(res, 'invalid parameters');
  }
});

// ============================================================================
// Section 7: Mixed-Signal Digital <-> Analog Bridging
// ============================================================================
await runSection(7, 'Mixed-Signal Digital <-> Analog Bridging', () => {
  // 7a. Digital SWITCH -> Analog 220 Ω resistor + A_LED + A_GND
  {
    const { project, circuit, add, connect } = makeFixture('DigitalToAnalog');
    const sw = add('SWITCH', 0, 0, 'SW1');
    const r = add('A_RESISTOR', 140, 0, 'R1');
    const led = add('A_LED', 280, 0, 'LED1');
    const gnd = add('A_GND', 400, 80, 'GND');
    r.props.resistance = 220;
    led.props.forwardVoltage = 2.0;
    led.props.onResistance = 10;
    connect(sw, 'out', r, '1');
    connect(r, '2', led, 'A');
    connect(led, 'K', gnd, '1');
    eq(validateProject(project).length, 0, 'digital->analog mixed-signal circuit validates');

    sw.state.value = 1;
    let dig = evaluateCircuit(project, circuit.id);
    let ana = evaluateAnalogCircuit(project, circuit.id, {
      digitalPinValues: dig.pinValues,
      advanceState: true,
    });
    ok(ana.converged, 'digital->analog (SW=1) converges');
    const onCurrent = ana.componentCurrents.get(led.id);
    ok(onCurrent > 0.008, `SW=1 drives LED > 8 mA (got ${(onCurrent * 1000).toFixed(2)} mA)`);
    ok(led.state.brightness > 0.3, `SW=1 LED brightness > 0.3 (got ${led.state.brightness})`);

    sw.state.value = 0;
    dig = evaluateCircuit(project, circuit.id);
    ana = evaluateAnalogCircuit(project, circuit.id, {
      digitalPinValues: dig.pinValues,
      advanceState: true,
    });
    ok(ana.converged, 'digital->analog (SW=0) converges');
    ok(Math.abs(ana.componentCurrents.get(led.id)) < 1e-5, 'SW=0 turns LED off (< 10 µA)');
    eq(led.state.brightness, 0, 'SW=0 LED brightness === 0');
  }

  // 7b. Analog Voltage Divider -> Digital PROBE (1 / 0 / X thresholds)
  {
    const { project, circuit, add, connect } = makeFixture('AnalogToDigital');
    const gnd = add('A_GND', 0, 120, 'GND');
    const vdc = add('A_VDC', 0, 0, 'V1');
    const pot = add('A_POTENTIOMETER', 140, 0, 'RV1');
    const probe = add('PROBE', 320, 0, 'OUT');
    vdc.props.voltage = 5;
    pot.props.resistance = 10000;
    connect(vdc, '-', gnd, '1');
    connect(vdc, '+', pot, '2');
    connect(pot, '1', gnd, '1');
    connect(pot, 'W', probe, 'in');
    eq(validateProject(project).length, 0, 'analog->digital mixed-signal circuit validates');

    for (const [pos, expectedV, expectedLogic] of [
      [0.8, 4.0, 1],
      [0.1, 0.5, 0],
      [0.44, 2.2, 'X'],
    ]) {
      pot.props.position = pos;
      const ana = evaluateAnalogCircuit(project, circuit.id);
      near(ana.pinVoltages.get(`${pot.id}:W`), expectedV, 0.02, `divider wiper voltage = ${expectedV} V`);
      const dig = evaluateCircuit(project, circuit.id, undefined, {}, 0, [], ana.pinVoltages);
      eq(digitalPin(dig, probe, 'in'), expectedLogic, `analog ${expectedV} V -> digital PROBE = ${expectedLogic}`);
    }
  }
});

// ============================================================================
// Section 8: Real Virtual ADuC841 / ST841 WASM Stand Integration
// ============================================================================
await runSection(8, 'Real Virtual ADuC841 / ST841 WASM Stand Integration', async () => {
  await withLocalFileFetch(async () => {
    const board = new Board();
    const cpu = new EmuBoardController(board);
    const adapter = createBoardLogicAdapter(board);

    try {
      await cpu.init();

      // 8a. MCU Output -> Schematic (ADUC_OUT): CLR P1.0 then SETB P1.0
      {
        const hex = compileFirmware(
          `
          ORG 0
            CLR P1.0
            NOP
            NOP
            NOP
            SETB P1.0
          halt: SJMP halt
          END
          `,
          'MCU output P1.0 firmware',
        );
        await cpu.loadHex(hex);
        const { project, circuit, add, connect } = makeFixture('AducOut');
        const outBlock = add('ADUC_OUT', 0, 0, 'P1.0');
        outBlock.props.pin = 'P1.0';
        const probe = add('PROBE', 200, 0, 'MON');
        connect(outBlock, 'out', probe, 'in');

        let sawLow = false;
        let sawHighAfterLow = false;
        for (let tick = 0; tick < 80; tick += 1) {
          cpu.step(1);
          const res = evaluateCircuit(project, circuit.id, adapter);
          const level = digitalPin(res, probe, 'in');
          if (level === 0) sawLow = true;
          if (sawLow && level === 1) {
            sawHighAfterLow = true;
            break;
          }
        }
        ok(sawLow, 'ADUC_OUT reads 0 after firmware executes CLR P1.0');
        ok(sawHighAfterLow, 'ADUC_OUT reads 1 after firmware executes SETB P1.0');
        adapter.releaseAll();
      }

      // 8b. Schematic -> MCU Input (ADUC_IN) + 8051 RMW Latch Safety
      {
        const hex = compileFirmware(
          `
          ORG 0
          loop:
            CLR P3.0
            MOV A, P3
            MOV 30H, A
            SJMP loop
          END
          `,
          'MCU P3 RMW latch safety firmware',
        );
        await cpu.loadHex(hex);
        const { project, circuit, add, connect } = makeFixture('AducInRmw');
        const sw = add('SWITCH', 0, 0, 'EXT_P3_2');
        const inBlock = add('ADUC_IN', 200, 0, 'P3.2');
        inBlock.props.pin = 'P3.2';
        connect(sw, 'out', inBlock, 'in');

        // Drive P3.2 = 0 externally while firmware executes CLR P3.0 (RMW on P3) & MOV A, P3.
        sw.state.value = 0;
        evaluateCircuit(project, circuit.id, adapter);
        cpu.step(120);
        eq(board.readBit('P3', 2), 0, 'board reads P3.2 = 0 while ADUC_IN drives low');
        eq((cpu.readIram(0x30) >>> 2) & 1, 0, 'WASM firmware MOV A, P3 observes P3.2 = 0');
        eq(cpu.readIram(0x30) & 1, 0, 'WASM firmware CLR P3.0 cleared P3.0');

        // Release P3.2 back to 1: latch MUST NOT have been corrupted by CLR P3.0!
        sw.state.value = 1;
        evaluateCircuit(project, circuit.id, adapter);
        cpu.step(120);
        eq(board.readBit('P3', 2), 1, 'P3.2 returns to 1 after external release (latch uncorrupted)');
        eq((cpu.readIram(0x30) >>> 2) & 1, 1, 'WASM firmware MOV A, P3 observes P3.2 = 1 after release');
        eq(cpu.readIram(0x30) & 1, 0, 'P3.0 remains cleared at 0');
        adapter.releaseAll();
      }

      // 8c. Contention & Multi-Driver Warnings + Unsupported Pin
      {
        // Two ADUC_IN driving P1.3 to 0 and 1 simultaneously -> conflict + warning + pin released
        const { project, circuit, add, connect } = makeFixture('AducMultiDriver');
        const c0 = add('CONST0');
        const c1 = add('CONST1');
        const in0 = add('ADUC_IN', 200, 0, 'DRV0');
        const in1 = add('ADUC_IN', 200, 80, 'DRV1');
        in0.props.pin = 'P1.3';
        in1.props.pin = 'P1.3';
        connect(c0, 'out', in0, 'in');
        connect(c1, 'out', in1, 'in');
        const res = evaluateCircuit(project, circuit.id, adapter);
        ok(res.conflicts.has(`${in0.id}:in`) && res.conflicts.has(`${in1.id}:in`), 'both conflicting ADUC_IN pins marked in conflicts');
        ok(res.warnings.some((w) => w.includes('P1.3')), 'multi-driver conflict warning mentions P1.3');
        eq(board.getExternalDigitalDrive('P1', 3), null, 'conflicted P1.3 external drive is released');
        adapter.releaseAll();
      }
      {
        // ADUC_IN driving 1 onto MCU latch 0 (CLR P1.4) -> quasi-bidirectional contention warning
        const hex = compileFirmware(
          `
          ORG 0
            CLR P1.4
          halt: SJMP halt
          END
          `,
          'CLR P1.4 contention firmware',
        );
        await cpu.loadHex(hex);
        cpu.step(40);
        eq((board.getPortRaw('P1') >>> 4) & 1, 0, 'firmware latched P1.4 = 0');

        const { project, circuit, add, connect } = makeFixture('AducContention');
        const c1 = add('CONST1');
        const inBlock = add('ADUC_IN', 200, 0, 'DRV_HIGH');
        inBlock.props.pin = 'P1.4';
        connect(c1, 'out', inBlock, 'in');
        const res = evaluateCircuit(project, circuit.id, adapter);
        ok(
          res.warnings.some((w) => w.includes('P1.4') && w.includes('Конфлікт')),
          `quasi-bidirectional contention warning reported for P1.4 (got: ${res.warnings.join('; ')})`,
        );
        eq(board.readBit('P1', 4), 0, 'MCU low latch wins over external high');
        adapter.releaseAll();
      }
      {
        // Unsupported pin P9.9 -> warning without crash
        const { project, circuit, add, connect } = makeFixture('UnsupportedPin');
        const c1 = add('CONST1');
        const badIn = add('ADUC_IN', 200, 0, 'BAD_IN');
        badIn.props.pin = 'P9.9';
        const badOut = add('ADUC_OUT', 0, 120, 'BAD_OUT');
        badOut.props.pin = 'P9.9';
        connect(c1, 'out', badIn, 'in');
        const res = evaluateCircuit(project, circuit.id, adapter);
        ok(res.warnings.some((w) => w.includes('P9.9')), 'unsupported pin P9.9 reports warning without crash');
        eq(digitalPin(res, badOut, 'out'), 'Z', 'unsupported ADUC_OUT returns Z');
        adapter.releaseAll();
      }

      // 8d. Virtual ADC (A_ADUC_ADC_IN) -> Real WASM Firmware (ADCDATAH / ADCDATAL)
      {
        const { project, circuit, add, connect } = makeFixture('AducAdcDivider');
        const gnd = add('A_GND');
        const vdc = add('A_VDC');
        const r1 = add('A_RESISTOR');
        const r2 = add('A_RESISTOR');
        const adcIn = add('A_ADUC_ADC_IN');
        vdc.props.voltage = 2.5;
        r1.props.resistance = 1000;
        r2.props.resistance = 1000;
        adcIn.props.channel = 0;
        adcIn.props.vrefMode = 'auto';
        connect(vdc, '-', gnd, '1');
        connect(vdc, '+', r1, '1');
        connect(r1, '2', r2, '1');
        connect(r2, '2', gnd, '1');
        connect(r1, '2', adcIn, 'AIN');
        connect(adcIn, 'GND', gnd, '1');

        // Subtest 1: Internal 2.5V Vref (ADCCON1 = 0x80) with 1.25 V on AIN0 -> ~2048
        const adcHex25 = compileFirmware(
          `
          ORG 0
            MOV ADCCON1, #80H
          sample:
            MOV ADCCON2, #00H
            SETB SCONV
          wait_adc:
            JNB ADCI, wait_adc
            MOV 40H, ADCDATAH
            MOV 41H, ADCDATAL
            CLR ADCI
            SJMP sample
          END
          `,
          'ADC 2.5V Vref firmware',
        );
        await cpu.loadHex(adcHex25);
        const ana25 = evaluateAnalogCircuit(project, circuit.id, {
          adcVrefAuto: cpu.getAdcReferenceVoltage('auto'),
          advanceState: true,
        });
        ok(ana25.converged, 'ADC divider (2.5V source) converges');
        const ch0_25 = ana25.adcChannelVoltages.get(0);
        ok(Boolean(ch0_25), 'analog result reports adcChannelVoltages for AIN0');
        near(ch0_25.voltage, 1.25, 0.01, 'schematic divider outputs 1.25 V into AIN0');
        adapter.setAdcVoltage(0, ch0_25.voltage, ch0_25.vrefMode);
        cpu.step(200);
        eq(cpu.getAdcReferenceVoltage('auto'), 2.5, 'ADCCON1=0x80 selects internal 2.5 V Vref');
        const hi25 = cpu.readIram(0x40);
        const lo25 = cpu.readIram(0x41);
        const code25 = ((hi25 & 0x0f) << 8) | lo25;
        eq((hi25 >>> 4) & 0x0f, 0, 'ADCDATAH upper nibble encodes channel 0');
        near(code25, 2048, 15, `firmware 12-bit ADC code at 1.25V/2.5V ≈ 2048 (got ${code25})`);

        // Subtest 2: External 5.0V Vref (ADCCON1 = 0xC0, bit 6 EXT_REF=1) with 2.50 V on AIN0 -> ~2048
        const adcHex50 = compileFirmware(
          `
          ORG 0
            MOV ADCCON1, #0C0H
          sample:
            MOV ADCCON2, #00H
            SETB SCONV
          wait_adc:
            JNB ADCI, wait_adc
            MOV 40H, ADCDATAH
            MOV 41H, ADCDATAL
            CLR ADCI
            SJMP sample
          END
          `,
          'ADC 5.0V EXT_REF firmware',
        );
        await cpu.loadHex(adcHex50);
        vdc.props.voltage = 5.0; // Divider midpoint = 2.50 V
        const ana50 = evaluateAnalogCircuit(project, circuit.id, {
          adcVrefAuto: 5.0,
          advanceState: true,
        });
        const ch0_50 = ana50.adcChannelVoltages.get(0);
        near(ch0_50.voltage, 2.5, 0.01, 'schematic divider outputs 2.50 V into AIN0');
        adapter.setAdcVoltage(0, ch0_50.voltage, ch0_50.vrefMode);
        cpu.step(200);
        eq(cpu.getAdcReferenceVoltage('auto'), 5.0, 'ADCCON1=0xC0 selects external 5.0 V Vref');
        const hi50 = cpu.readIram(0x40);
        const lo50 = cpu.readIram(0x41);
        const code50 = ((hi50 & 0x0f) << 8) | lo50;
        near(code50, 2048, 15, `firmware 12-bit ADC code at 2.50V/5.0V ≈ 2048 (got ${code50})`);

        // Subtest 3: board.reset() invokes board.onReset callback and clears/re-syncs external ADC cleanly
        let resetCallbackCount = 0;
        const unsubscribe = board.onReset(() => {
          resetCallbackCount += 1;
        });
        ok(board.getExternalAdcChannel(0) !== null, 'AIN0 external voltage present before reset');
        board.reset();
        eq(resetCallbackCount, 1, 'board.reset() invokes onReset listener');
        eq(board.getExternalAdcChannel(0), null, 'board.reset() clears external ADC channel 0');
        eq(board.getExternalAdcChannels().size, 0, 'board.reset() clears all external ADC channels');
        // Re-sync external ADC after reset and verify clean round-trip.
        adapter.setAdcVoltage(0, 1.25, 'auto');
        near(board.getExternalAdcChannel(0)?.voltage, 1.25, 1e-9, 're-synced external ADC channel restored after reset');
        unsubscribe();
        board.reset();
        eq(resetCallbackCount, 1, 'unsubscribed onReset listener is not called again');

        // Subtest 4: Unsupported ADC channel (channel = 9) emits warning without crashing
        adcIn.props.channel = 9;
        const badChRes = evaluateAnalogCircuit(project, circuit.id);
        ok(
          badChRes.warnings.some((w) => w.includes('9') && w.includes('ADC')),
          `unsupported ADC channel 9 emits warning (got: ${badChRes.warnings.join('; ')})`,
        );
        eq(badChRes.adcChannelVoltages.size, 0, 'unsupported ADC channel 9 is not added to adcChannelVoltages');
        adapter.setAdcVoltage(9, 1.25, 'auto');
        eq(board.getExternalAdcChannels().size, 0, 'adapter ignores unsupported ADC channel 9 without crashing');
      }
    } finally {
      cpu.emu?.destroy();
    }
  });
});

// ============================================================================
// Section 9: All 12 Built-In Curated Examples (CIRCUIT_EXAMPLES)
// ============================================================================
await runSection(9, 'All 12 Built-In Curated Examples (CIRCUIT_EXAMPLES)', () => {
  ok(CIRCUIT_EXAMPLES.length >= 12, 'at least 12 built-in educational examples registered');

  for (const example of CIRCUIT_EXAMPLES) {
    const project = example.build();
    deepEq(validateProject(project), [], `example "${example.id}" passes validateProject`);

    // Export -> JSON -> Re-import round-trip must produce 0 errors and 0 warnings.
    const exported = sanitizeProjectForExport(project);
    const parsed = parseProjectJsonText(JSON.stringify(exported));
    deepEq(parsed.errors, [], `example "${example.id}" JSON round-trip has 0 errors`);
    deepEq(parsed.warnings, [], `example "${example.id}" JSON round-trip has 0 warnings`);
    eq(parsed.migrated, false, `example "${example.id}" is native schema v2`);
    ok(parsed.project !== null, `example "${example.id}" round-trip returns project`);
    deepEq(validateProject(parsed.project), [], `example "${example.id}" re-imported project validates`);

    // Live simulation check tailored to each example's documented behavior.
    const live = parsed.project;
    const rootId = live.rootCircuitId;
    const root = live.circuits[rootId];
    const byId = new Map(root.components.map((c) => [c.id, c]));

    if (example.id === 'led-resistor') {
      const res = evaluateAnalogCircuit(live, rootId, { advanceState: true });
      ok(res.converged, 'led-resistor converges');
      deepEq(res.errors, [], 'led-resistor has 0 errors');
      const led = byId.get('ex_led_d1');
      const amm = byId.get('ex_led_amm');
      const vm = byId.get('ex_led_vm');
      const iLed = res.componentCurrents.get(led.id);
      ok(iLed >= 0.011 && iLed <= 0.015, `led-resistor current ~11-15 mA (got ${(iLed * 1000).toFixed(2)} mA)`);
      near(amm.state.displayValue, iLed, 1e-4, 'led-resistor ammeter matches LED current');
      ok(vm.state.displayValue >= 1.9 && vm.state.displayValue <= 2.4, `led-resistor V_LED ≈ 2.1 V (got ${vm.state.displayValue.toFixed(3)} V)`);
      ok(led.state.brightness > 0.4, 'led-resistor LED lights up');
    } else if (example.id === 'voltage-divider') {
      const res = evaluateAnalogCircuit(live, rootId, { advanceState: true });
      ok(res.converged, 'voltage-divider converges');
      deepEq(res.errors, [], 'voltage-divider has 0 errors');
      const vm = byId.get('ex_div_vm');
      const amm = byId.get('ex_div_amm');
      near(vm.state.displayValue, 2.5, 1e-3, 'voltage-divider V_OUT ≈ 2.50 V');
      near(amm.state.displayValue, 0.0025, 1e-5, 'voltage-divider I ≈ 2.50 mA');
    } else if (example.id === 'pot-adc') {
      const res = evaluateAnalogCircuit(live, rootId, { advanceState: true, adcVrefAuto: 2.5 });
      ok(res.converged, 'pot-adc converges');
      deepEq(res.errors, [], 'pot-adc has 0 errors');
      const vm = byId.get('ex_adc_vm');
      const adc = byId.get('ex_adc_in');
      near(vm.state.displayValue, 1.25, 0.02, 'pot-adc midpoint voltage ≈ 1.25 V');
      near(res.adcChannelVoltages.get(0)?.voltage, 1.25, 0.02, 'pot-adc AIN0 channel voltage ≈ 1.25 V');
      near(adc.state.adcCode, 2048, 20, 'pot-adc 12-bit code ≈ 2048');
    } else if (example.id === 'button-digital-in') {
      const board = new Board();
      board.reset();
      const adapter = createBoardLogicAdapter(board);
      const btn = byId.get('ex_btn_btn');
      const led = byId.get('ex_btn_led');
      const probe = byId.get('ex_btn_probe');

      board.writeBit('P1', 0, 0);
      btn.state.value = 0;
      let dig = evaluateCircuit(live, rootId, adapter);
      eq(board.readBit('P3', 2), 0, 'button-digital-in button=0 pulls P3.2 low');
      eq(digitalPin(dig, led, 'in'), 0, 'button-digital-in reflects P1.0=0 on LED');
      eq(digitalPin(dig, probe, 'in'), 0, 'button-digital-in reflects P1.0=0 on PROBE');

      board.writeBit('P1', 0, 1);
      btn.state.value = 1;
      dig = evaluateCircuit(live, rootId, adapter);
      eq(board.readBit('P3', 2), 1, 'button-digital-in button=1 drives P3.2 high');
      eq(digitalPin(dig, led, 'in'), 1, 'button-digital-in reflects P1.0=1 on LED');
      eq(digitalPin(dig, probe, 'in'), 1, 'button-digital-in reflects P1.0=1 on PROBE');
      adapter.releaseAll();
    } else if (example.id === 'logic-gate-demo') {
      const swA = byId.get('ex_gate_a');
      const swB = byId.get('ex_gate_b');
      const pAnd = byId.get('ex_gate_probe_and');
      const pXor = byId.get('ex_gate_probe_xor');
      for (const a of [0, 1]) {
        for (const b of [0, 1]) {
          swA.state.value = a;
          swB.state.value = b;
          const dig = evaluateCircuit(live, rootId);
          eq(digitalPin(dig, pAnd, 'in'), a & b, `logic-gate-demo AND(${a},${b})`);
          eq(digitalPin(dig, pXor, 'in'), a ^ b, `logic-gate-demo XOR(${a},${b})`);
        }
      }
    } else if (example.id === 'rc-transient') {
      const cap = byId.get('ex_rc_c1');
      const vm = byId.get('ex_rc_vm');
      let prevVc = -1;
      for (let step = 1; step <= 100; step += 1) {
        const res = evaluateAnalogCircuit(live, rootId, {
          dtSeconds: 0.01,
          timeSeconds: step * 0.01,
          advanceState: true,
        });
        ok(res.converged, `rc-transient example step ${step} converges`);
        const vc = res.pinVoltages.get(`${cap.id}:1`) - res.pinVoltages.get(`${cap.id}:2`);
        if (step > 1) ok(vc > prevVc, `rc-transient example rises monotonically at step ${step}`);
        prevVc = vc;
      }
      near(prevVc, 5 * (1 - Math.exp(-1)), 0.15, 'rc-transient example reaches ~3.16 V at t=1.0 s');
      near(vm.state.displayValue, prevVc, 0.05, 'rc-transient voltmeter tracks capacitor voltage');
    } else if (example.id === 'rc-lowpass-bode') {
      const xfg = byId.get('ex_bode_xfg');
      const cap = byId.get('ex_bode_c1');
      const prv = byId.get('ex_bode_prv');
      const xbp = byId.get('ex_bode_xbp');
      const fc = 1 / (2 * Math.PI * 1000 * 100e-9);
      xfg.props.frequency = fc;
      const dt = 1 / (fc * 80);
      let peakAtFc = 0;
      let lastRes = null;
      for (let step = 1; step <= 320; step += 1) {
        lastRes = evaluateAnalogCircuit(live, rootId, {
          dtSeconds: dt,
          timeSeconds: step * dt,
          integrationMethod: 'trapezoidal',
          advanceState: true,
        });
        if (step > 160) {
          const vOut = Math.abs(lastRes.pinVoltages.get(`${cap.id}:1`) - lastRes.pinVoltages.get(`${cap.id}:2`));
          if (vOut > peakAtFc) peakAtFc = vOut;
        }
      }
      ok(lastRes.converged, 'rc-lowpass-bode converges');
      deepEq(lastRes.errors, [], 'rc-lowpass-bode has 0 errors');
      near(peakAtFc, 5 * Math.SQRT1_2, 0.2, 'rc-lowpass-bode -3 dB cutoff at ~1.59 kHz yields ~3.54 V peak');
      near(prv.state.displayValue, lastRes.pinVoltages.get(`${cap.id}:1`), 1e-4, 'rc-lowpass-bode PRV1 tracks output voltage');
      ok(Number.isFinite(xbp.state.gainDb), 'rc-lowpass-bode XBP1 updates gainDb');
    } else if (example.id === 'opamp-noninverting') {
      const res = evaluateAnalogCircuit(live, rootId, { advanceState: true });
      ok(res.converged, 'opamp-noninverting converges');
      deepEq(res.errors, [], 'opamp-noninverting has 0 errors');
      deepEq(res.warnings, [], 'opamp-noninverting has 0 warnings');
      const u1 = byId.get('ex_op_u1');
      const vm = byId.get('ex_op_vm');
      const prv = byId.get('ex_op_prv');
      near(res.pinVoltages.get(`${u1.id}:OUT`), 3.0, 0.01, 'opamp-noninverting V(OUT) ≈ 3.00 V (×3)');
      near(res.pinVoltages.get(`${u1.id}:IN-`), 1.0, 0.01, 'opamp-noninverting virtual short V(IN-) ≈ 1.00 V');
      near(vm.state.displayValue, 3.0, 0.01, 'opamp-noninverting voltmeter reads 3.00 V');
      near(prv.state.displayValue, 3.0, 0.01, 'opamp-noninverting PRV1 reads 3.00 V');
    } else if (example.id === 'npn-bjt-switch') {
      const sw = byId.get('ex_bjt_sw');
      const q1 = byId.get('ex_bjt_q1');
      const led = byId.get('ex_bjt_led');
      const xmm = byId.get('ex_bjt_xmm');
      const pri = byId.get('ex_bjt_pri');

      const resOn = evaluateAnalogCircuit(live, rootId, { advanceState: true });
      ok(resOn.converged, 'npn-bjt-switch (ON) converges');
      deepEq(resOn.errors, [], 'npn-bjt-switch (ON) has 0 errors');
      const vceSat = resOn.pinVoltages.get(`${q1.id}:C`) - resOn.pinVoltages.get(`${q1.id}:E`);
      ok(vceSat >= 0 && vceSat < 0.35, `npn-bjt-switch saturates V_CE(sat) < 0.35 V (got ${vceSat.toFixed(3)} V)`);
      near(xmm.state.displayValue, vceSat, 1e-3, 'npn-bjt-switch XMM1 reads V_CE(sat)');
      ok(
        pri.state.displayValue >= 0.010 && pri.state.displayValue <= 0.016,
        `npn-bjt-switch collector current ~10-16 mA (got ${(pri.state.displayValue * 1000).toFixed(2)} mA)`,
      );
      ok(led.state.brightness > 0.4, 'npn-bjt-switch LED lights up when S1 closed');

      sw.state.closed = false;
      const resOff = evaluateAnalogCircuit(live, rootId, { advanceState: true });
      ok(resOff.converged, 'npn-bjt-switch (OFF) converges');
      ok(Math.abs(pri.state.displayValue) < 1e-5, 'npn-bjt-switch collector current ~0 A when S1 open');
      near(led.state.brightness, 0, 1e-3, 'npn-bjt-switch LED turns off when S1 open');
      ok(xmm.state.displayValue > 2.5, `npn-bjt-switch cutoff V_CE rises when S1 open (got ${xmm.state.displayValue.toFixed(2)} V)`);
    } else if (example.id === 'bridge-rectifier') {
      const cap = byId.get('ex_br_c1');
      const vm = byId.get('ex_br_vm');
      let minVdc = Infinity;
      let maxVdc = -Infinity;
      let lastVdc = 0;
      let lastRes = null;
      for (let step = 1; step <= 80; step += 1) {
        lastRes = evaluateAnalogCircuit(live, rootId, {
          dtSeconds: 0.0005,
          timeSeconds: step * 0.0005,
          advanceState: true,
        });
        ok(lastRes.converged, `bridge-rectifier step ${step} converges`);
        lastVdc = lastRes.pinVoltages.get(`${cap.id}:+`) - lastRes.pinVoltages.get(`${cap.id}:-`);
        if (step > 40) {
          if (lastVdc < minVdc) minVdc = lastVdc;
          if (lastVdc > maxVdc) maxVdc = lastVdc;
        }
      }
      deepEq(lastRes.errors, [], 'bridge-rectifier has 0 errors');
      ok(minVdc > 9.5 && maxVdc < 11.2, `bridge-rectifier smoothed DC ~10.3 V (min=${minVdc.toFixed(2)} V, max=${maxVdc.toFixed(2)} V)`);
      ok(maxVdc - minVdc < 0.6, `bridge-rectifier ripple < 0.6 Vpp (got ${(maxVdc - minVdc).toFixed(3)} V)`);
      near(vm.state.displayValue, lastVdc, 0.05, 'bridge-rectifier V_DC voltmeter tracks smoothed load voltage');
    } else if (example.id === 'shift-reg-analyzer') {
      const swData = byId.get('ex_sr_data');
      const clk = byId.get('ex_sr_clk');
      const rst = byId.get('ex_sr_rst');
      const u1 = byId.get('ex_sr_u1');
      const xla = byId.get('ex_sr_xla');
      const bar = byId.get('ex_sr_bar');

      const bitsMspFirst = [1, 0, 1, 1, 0, 1, 0, 1]; // shifts into 0b10110101 = 0xB5
      let dig = null;
      for (const bit of bitsMspFirst) {
        swData.state.value = bit;
        clk.state.value = 0;
        stepLogicProject(live, rootId);
        clk.state.value = 1;
        dig = stepLogicProject(live, rootId);
      }
      clk.state.value = 0;
      dig = stepLogicProject(live, rootId);
      eq(u1.state.value, 0xb5, 'shift-reg-analyzer 74HC595 shifts 0xB5 across Q0..Q7');
      eq(xla.state.lastByte, 0xb5, 'shift-reg-analyzer XLA1 captures 0xB5 on D0..D7');
      for (let bit = 0; bit < 8; bit += 1) {
        eq(digitalPin(dig, bar, `b${bit}`), (0xb5 >>> bit) & 1, `shift-reg-analyzer BAR1 bit ${bit}`);
      }

      rst.state.value = 1;
      dig = stepLogicProject(live, rootId);
      eq(u1.state.value, 0, 'shift-reg-analyzer RST clears register to 0');
    } else if (example.id === 'hbridge-pwm-motor') {
      const fwd = byId.get('ex_hb_fwd');
      const rev = byId.get('ex_hb_rev');
      const drv = byId.get('ex_hb_drv');
      const xwm = byId.get('ex_hb_xwm');
      const motor = byId.get('ex_hb_motor');

      // Forward PWM run (DIR_FWD=1, DIR_REV=0, 500 Hz, 75% duty)
      let dig = evaluateCircuit(live, rootId);
      let sawFwd = false;
      let sawCoast = false;
      for (let step = 1; step <= 40; step += 1) {
        const res = evaluateAnalogCircuit(live, rootId, {
          digitalPinValues: dig.pinValues,
          dtSeconds: 0.0002,
          timeSeconds: step * 0.0002,
          advanceState: true,
        });
        ok(res.converged, `hbridge-pwm-motor forward step ${step} converges`);
        deepEq(res.errors, [], `hbridge-pwm-motor forward step ${step} has 0 errors`);
        if (drv.state.mode === 'FWD') sawFwd = true;
        if (drv.state.mode === 'COAST') sawCoast = true;
      }
      ok(sawFwd, 'hbridge-pwm-motor enters FWD mode during PWM high window');
      ok(sawCoast, 'hbridge-pwm-motor enters COAST mode during PWM low window');
      ok(motor.state.speedRpm > 50, `hbridge-pwm-motor accelerates forward (got ${motor.state.speedRpm.toFixed(1)} rpm)`);
      ok(xwm.state.powerW > 2, `hbridge-pwm-motor XWM1 measures active motor power (got ${xwm.state.powerW.toFixed(2)} W)`);

      // Reverse PWM run (DIR_FWD=0, DIR_REV=1)
      fwd.state.value = 0;
      rev.state.value = 1;
      motor.state.speedRpm = 0;
      dig = evaluateCircuit(live, rootId);
      for (let step = 1; step <= 20; step += 1) {
        const res = evaluateAnalogCircuit(live, rootId, {
          digitalPinValues: dig.pinValues,
          dtSeconds: 0.0002,
          timeSeconds: step * 0.0002,
          advanceState: true,
        });
        ok(res.converged, `hbridge-pwm-motor reverse step ${step} converges`);
      }
      ok(motor.state.speedRpm < -50, `hbridge-pwm-motor reverses speed (got ${motor.state.speedRpm.toFixed(1)} rpm)`);
    } else {
      assert.fail(`Unhandled built-in example id: ${example.id}`);
    }

    // Post-simulation export -> re-import must strip volatile runtime state and remain warning-free.
    const postSimExported = sanitizeProjectForExport(live);
    const postSimParsed = parseProjectJsonText(JSON.stringify(postSimExported));
    deepEq(postSimParsed.errors, [], `example "${example.id}" post-sim JSON round-trip has 0 errors`);
    deepEq(postSimParsed.warnings, [], `example "${example.id}" post-sim JSON round-trip has 0 warnings`);
  }
});

// ============================================================================
// Section 10: Reproducible Performance Benchmark (Honest Measured Timing)
// ============================================================================
let benchmarkSummary = null;

await runSection(10, 'Reproducible Performance Benchmark (60-Component Circuits x 100 Solves)', () => {
  // 10a. 60-component nonlinear resistor/LED ladder (1 A_VDC + 1 A_GND + 14*(R_ser + R_lim + LED) + 8*(R_lim + LED) = 60)
  const nonlinearFixture = makeFixture('BenchNonlinear60');
  {
    const { circuit, add, connect } = nonlinearFixture;
    const gnd = add('A_GND', 0, 200, 'GND');
    const vdc = add('A_VDC', 0, 0, 'V1');
    vdc.props.voltage = 12;
    connect(vdc, '-', gnd, '1');

    let prevTap = { comp: vdc, pin: '+' };
    for (let stage = 0; stage < 14; stage += 1) {
      const rSer = add('A_RESISTOR', 100 + stage * 60, 0, `RS${stage + 1}`);
      rSer.props.resistance = 10;
      const rLim = add('A_RESISTOR', 100 + stage * 60, 80, `RL${stage + 1}`);
      rLim.props.resistance = 470;
      const led = add('A_LED', 100 + stage * 60, 160, `D${stage + 1}`);
      led.props.forwardVoltage = 2.0;
      led.props.onResistance = 10;

      connect(prevTap.comp, prevTap.pin, rSer, '1');
      connect(rSer, '2', rLim, '1');
      connect(rLim, '2', led, 'A');
      connect(led, 'K', gnd, '1');
      prevTap = { comp: rSer, pin: '2' };
    }
    for (let branch = 0; branch < 8; branch += 1) {
      const rLim = add('A_RESISTOR', 960 + branch * 60, 80, `RB${branch + 1}`);
      rLim.props.resistance = 560;
      const led = add('A_LED', 960 + branch * 60, 160, `DB${branch + 1}`);
      led.props.forwardVoltage = 2.0;
      led.props.onResistance = 10;
      connect(prevTap.comp, prevTap.pin, rLim, '1');
      connect(rLim, '2', led, 'A');
      connect(led, 'K', gnd, '1');
    }
    eq(circuit.components.length, 60, 'nonlinear benchmark circuit has exactly 60 components');
  }

  // Warmup 3 iterations for JIT stability, then time 100 solves honestly.
  for (let i = 0; i < 3; i += 1) {
    evaluateAnalogCircuit(nonlinearFixture.project, nonlinearFixture.circuit.id);
  }
  const nlStart = performance.now();
  let lastNlResult = null;
  for (let run = 0; run < 100; run += 1) {
    lastNlResult = evaluateAnalogCircuit(nonlinearFixture.project, nonlinearFixture.circuit.id);
    if (!lastNlResult.converged || lastNlResult.errors.length > 0) {
      assert.fail(`nonlinear benchmark run ${run} failed: ${lastNlResult.errors.join('; ')}`);
    }
  }
  const nonlinearTotalMs = performance.now() - nlStart;
  ok(lastNlResult.converged, 'nonlinear 60-component circuit converges across 100 runs');
  deepEq(lastNlResult.errors, [], 'nonlinear 60-component circuit has 0 errors');
  const headLed = nonlinearFixture.circuit.components.find((c) => c.label === 'D1');
  const tailLed = nonlinearFixture.circuit.components.find((c) => c.label === 'DB8');
  const headCurrent = lastNlResult.componentCurrents.get(headLed.id) ?? 0;
  const tailCurrent = lastNlResult.componentCurrents.get(tailLed.id) ?? 0;
  ok(
    headCurrent > 0.01,
    `head LED D1 actively conducts (> 10 mA, got ${(headCurrent * 1000).toFixed(2)} mA)`,
  );
  ok(
    tailCurrent > 0.002 && tailCurrent < headCurrent,
    `tail LED DB8 conducts with realistic ladder voltage drop (2 mA < ${(tailCurrent * 1000).toFixed(2)} mA < ${(headCurrent * 1000).toFixed(2)} mA)`,
  );
  assertNoNonFiniteAnalogValues(lastNlResult, 'nonlinear 60-component benchmark');
  ok(nonlinearTotalMs < 3000, `100 nonlinear 60-component solves within 3000 ms budget (measured ${nonlinearTotalMs.toFixed(2)} ms)`);

  // 10b. 60-component purely linear resistive ladder (1 A_VDC + 1 A_GND + 29*(R_ser + R_shunt) = 60)
  const linearFixture = makeFixture('BenchLinear60');
  {
    const { circuit, add, connect } = linearFixture;
    const gnd = add('A_GND', 0, 200, 'GND');
    const vdc = add('A_VDC', 0, 0, 'V1');
    vdc.props.voltage = 10;
    connect(vdc, '-', gnd, '1');

    let prevTap = { comp: vdc, pin: '+' };
    for (let stage = 0; stage < 29; stage += 1) {
      const rSer = add('A_RESISTOR', 80 + stage * 40, 0, `R_S${stage + 1}`);
      rSer.props.resistance = 1000;
      const rShunt = add('A_RESISTOR', 80 + stage * 40, 100, `R_P${stage + 1}`);
      rShunt.props.resistance = 2000;
      connect(prevTap.comp, prevTap.pin, rSer, '1');
      connect(rSer, '2', rShunt, '1');
      connect(rShunt, '2', gnd, '1');
      prevTap = { comp: rSer, pin: '2' };
    }
    eq(circuit.components.length, 60, 'linear benchmark circuit has exactly 60 components');
  }

  for (let i = 0; i < 3; i += 1) {
    evaluateAnalogCircuit(linearFixture.project, linearFixture.circuit.id);
  }
  const linStart = performance.now();
  let lastLinResult = null;
  for (let run = 0; run < 100; run += 1) {
    lastLinResult = evaluateAnalogCircuit(linearFixture.project, linearFixture.circuit.id);
    if (!lastLinResult.converged || lastLinResult.errors.length > 0) {
      assert.fail(`linear benchmark run ${run} failed: ${lastLinResult.errors.join('; ')}`);
    }
  }
  const linearTotalMs = performance.now() - linStart;
  ok(lastLinResult.converged, 'linear 60-component circuit converges across 100 runs');
  deepEq(lastLinResult.errors, [], 'linear 60-component circuit has 0 errors');
  assertNoNonFiniteAnalogValues(lastLinResult, 'linear 60-component benchmark');
  ok(linearTotalMs < 500, `100 linear 60-component solves within 500 ms budget (measured ${linearTotalMs.toFixed(2)} ms)`);

  benchmarkSummary = {
    nonlinearTotalMs,
    nonlinearAvgMs: nonlinearTotalMs / 100,
    linearTotalMs,
    linearAvgMs: linearTotalMs / 100,
  };
});

// ============================================================================
// Final Summary Output
// ============================================================================
console.log('');
console.log('=== Circuit Editor Upgrade Test Suite Summary ===');
for (const s of sectionResults) {
  console.log(`  ${String(s.index).padStart(2, ' ')}. ${s.title}: ${s.assertions} assertions (${s.elapsedMs.toFixed(1)} ms)`);
}
if (benchmarkSummary) {
  console.log('');
  console.log('=== Measured Analog Solver Benchmarks (60 components, 100 solves) ===');
  console.log(
    `  Nonlinear resistor/LED ladder : ${benchmarkSummary.nonlinearTotalMs.toFixed(2)} ms total (${benchmarkSummary.nonlinearAvgMs.toFixed(3)} ms/solve)`,
  );
  console.log(
    `  Linear resistive ladder       : ${benchmarkSummary.linearTotalMs.toFixed(2)} ms total (${benchmarkSummary.linearAvgMs.toFixed(3)} ms/solve)`,
  );
}
console.log('');
console.log(`Circuit editor upgrade suite: PASS (${totalAssertions} assertions across ${sectionResults.length} sections)`);
