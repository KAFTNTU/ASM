import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateAnalogCircuit, isAnalogKind } from '../web/ui/analogCircuit.js';
import { createComponent, createEmptyLogicProject, getComponentPins, getComponentSize, getPinPosition } from '../web/ui/logicCircuit.js';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks += 1; };
const near = (actual, expected, tolerance, message) => { assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`); checks += 1; };

for (const kind of ['A_DIAC', 'A_DARLINGTON_NPN', 'A_DARLINGTON_PNP', 'A_IGBT_N', 'A_IR_LED', 'A_LASER_DIODE']) {
  ok(isAnalogKind(kind), `${kind} registered`);
  ok(getComponentPins(createComponent(kind, 0, 0)).length >= 2, `${kind} exposes pins`);
}

// Rotation keeps the component center fixed and rotates every electrical pin by 90 degrees.
{
  const component = createComponent('A_RESISTOR', 100, 200);
  const size = getComponentSize(component);
  const before1 = getPinPosition(component, '1');
  const before2 = getPinPosition(component, '2');
  component.rotation = 90;
  const after1 = getPinPosition(component, '1');
  const after2 = getPinPosition(component, '2');
  const cx = component.x + size.width / 2;
  const cy = component.y + size.height / 2;
  near(after1.x, cx - (before1.y - cy), 1e-9, 'pin 1 rotated x');
  near(after1.y, cy + (before1.x - cx), 1e-9, 'pin 1 rotated y');
  near(after2.x, cx - (before2.y - cy), 1e-9, 'pin 2 rotated x');
  near(after2.y, cy + (before2.x - cx), 1e-9, 'pin 2 rotated y');
}

function fixture(name) {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  const add = (kind) => { const component = createComponent(kind, 0, 0); circuit.components.push(component); return component; };
  const connect = (from, fromPin, to, toPin) => circuit.wires.push({ id: `w${circuit.wires.length}`, from: { componentId: from.id, pinId: fromPin }, to: { componentId: to.id, pinId: toPin } });
  return { project, circuit, add, connect };
}

// DIAC enters conduction above its breakover voltage.
{
  const { project, circuit, add, connect } = fixture('diac');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  const diac = add('A_DIAC');
  source.props.voltage = 40;
  resistor.props.resistance = 1000;
  connect(source, '-', gnd, '1');
  connect(source, '+', resistor, '1');
  connect(resistor, '2', diac, '1');
  connect(diac, '2', gnd, '1');
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.001 });
  ok(diac.state.latched === true, 'DIAC latches above breakover');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.001 });
  ok(Math.abs(result.componentCurrents.get(diac.id) ?? 0) > 0.02, 'DIAC conducts after triggering');
}

// IGBT gate voltage controls collector current.
{
  const { project, circuit, add, connect } = fixture('igbt');
  const gnd = add('A_GND');
  const supply = add('A_VDC');
  const gate = add('A_VDC');
  const load = add('A_RESISTOR');
  const igbt = add('A_IGBT_N');
  supply.props.voltage = 12;
  gate.props.voltage = 0;
  load.props.resistance = 100;
  connect(supply, '-', gnd, '1');
  connect(gate, '-', gnd, '1');
  connect(supply, '+', load, '1');
  connect(load, '2', igbt, 'C');
  connect(igbt, 'E', gnd, '1');
  connect(gate, '+', igbt, 'G');
  let result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  const offCurrent = Math.abs(result.componentCurrents.get(igbt.id) ?? 0);
  gate.props.voltage = 15;
  result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  const onCurrent = Math.abs(result.componentCurrents.get(igbt.id) ?? 0);
  ok(offCurrent < 1e-5, 'IGBT is off at zero gate voltage');
  ok(onCurrent > 0.05, 'IGBT conducts with gate drive');
  ok(onCurrent > offCurrent * 1000, 'IGBT on/off ratio');
}

const editorSource = fs.readFileSync(new URL('../src/ui/logicEditor.ts', import.meta.url), 'utf8');
for (const token of ['code === "KeyR" && !editingText', 'rotateSelectionClockwise()', 'Повернути на 90°   Ctrl+R', 'component.rotation = ((current + 90) % 360)']) {
  ok(editorSource.includes(token), `rotation UI contract: ${token}`);
}

console.log(`v18 rotation/component checks passed: ${checks}`);
