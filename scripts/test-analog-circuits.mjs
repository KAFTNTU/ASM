import assert from 'node:assert/strict';
import { createComponent, createEmptyLogicProject, validateProject } from '../web/ui/logicCircuit.js';
import { evaluateAnalogCircuit, isAnalogKind } from '../web/ui/analogCircuit.js';
import { runAcFrequencySweep } from '../web/ui/circuitAnalysis.js';

let assertions = 0;
const ok = (condition, message) => { assert.ok(condition, message); assertions += 1; };
const near = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`);
  assertions += 1;
};

function fixture() {
  const project = createEmptyLogicProject('Analog test');
  const circuit = project.circuits[project.rootCircuitId];
  const add = (kind) => {
    const component = createComponent(kind, 0, 0);
    circuit.components.push(component);
    return component;
  };
  const connect = (from, fromPin, to, toPin) => {
    circuit.wires.push({
      id: `w${circuit.wires.length}`,
      from: { componentId: from.id, pinId: fromPin },
      to: { componentId: to.id, pinId: toPin },
    });
  };
  return { project, circuit, add, connect };
}

// Analog library kinds are recognized and legacy validation accepts passive wires.
{
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const resistor = add('A_RESISTOR');
  connect(resistor, '2', ground, '1');
  ok(isAnalogKind(resistor.kind), 'resistor recognized as analog');
  assert.equal(validateProject(project).length, 0, 'passive analog wire validates');
  assertions += 1;
}

// 5 V source and 1 kΩ + 1 kΩ divider produce approximately 2.5 V and 2.5 mA.
{
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const source = add('A_VDC');
  const r1 = add('A_RESISTOR');
  const r2 = add('A_RESISTOR');
  source.props.voltage = 5;
  r1.props.resistance = 1000;
  r2.props.resistance = 1000;
  connect(source, '-', ground, '1');
  connect(source, '+', r1, '1');
  connect(r1, '2', r2, '1');
  connect(r2, '2', ground, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { dtSeconds: 0.01 });
  assert.deepEqual(result.errors, [], 'divider has no solver errors'); assertions += 1;
  ok(result.converged, 'divider converges');
  near(result.pinVoltages.get(`${r1.id}:2`) ?? NaN, 2.5, 1e-5, 'divider midpoint');
  near(result.componentCurrents.get(r1.id) ?? NaN, 0.0025, 1e-7, 'divider current');
}

// Small-signal BJT gain must match the local slope of the same DC operating point.
for (const [kind, sign] of [['A_NPN', 1], ['A_PNP', -1]]) {
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const supply = add('A_VDC');
  const input = add('A_VDC');
  const load = add('A_RESISTOR');
  const transistor = add(kind);
  Object.assign(transistor.props, { beta: 100, baseResistance: 100 });
  supply.props.voltage = sign * 8;
  load.props.resistance = 1000;
  connect(supply, '-', ground, '1');
  connect(input, '-', ground, '1');
  connect(transistor, 'E', ground, '1');
  connect(supply, '+', load, '1');
  connect(load, '2', transistor, 'C');
  connect(input, '+', transistor, 'B');
  const outputPinKey = `${transistor.id}:C`;
  for (const bias of [0.72, 0.80]) {
    const dv = 1e-5;
    const dc = (offset) => {
      input.props.voltage = sign * bias + offset;
      const result = evaluateAnalogCircuit(project, circuit.id);
      ok(result.converged, `${kind} DC converges at bias ${bias} V`);
      return result.pinVoltages.get(outputPinKey);
    };
    const gainDc = (dc(dv) - dc(-dv)) / (2 * dv);
    input.props.voltage = sign * bias;
    const ac = runAcFrequencySweep(project, circuit.id, {
      sourceComponentId: input.id, outputPinKey, startHz: 10, stopHz: 20, pointsPerDecade: 5,
    });
    ok(ac.ok, `${kind} AC sweep succeeds at bias ${bias} V`);
    near(ac.points[0].magLinear, Math.abs(gainDc), Math.abs(gainDc) * 0.01, `${kind} AC gain matches DC slope at ${bias} V`);
  }
}

// Interactive analog switch opens and closes a lamp/resistor branch.
{
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const source = add('A_VDC');
  const sw = add('A_SWITCH');
  const load = add('A_RESISTOR');
  source.props.voltage = 5;
  load.props.resistance = 1000;
  connect(source, '-', ground, '1');
  connect(source, '+', sw, '1');
  connect(sw, '2', load, '1');
  connect(load, '2', ground, '1');
  sw.state.closed = false;
  let result = evaluateAnalogCircuit(project, circuit.id);
  ok(Math.abs(result.componentCurrents.get(load.id) ?? 0) < 1e-8, 'open switch blocks current');
  sw.state.closed = true;
  result = evaluateAnalogCircuit(project, circuit.id);
  near(result.componentCurrents.get(load.id) ?? NaN, 0.005, 1e-5, 'closed switch conducts');
}

// Potentiometer midpoint behaves as two equal resistors.
{
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const source = add('A_VDC');
  const pot = add('A_POTENTIOMETER');
  source.props.voltage = 10;
  pot.props.resistance = 10000;
  pot.props.position = 0.5;
  connect(source, '-', ground, '1');
  connect(source, '+', pot, '1');
  connect(pot, '2', ground, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  near(result.pinVoltages.get(`${pot.id}:W`) ?? NaN, 5, 1e-5, 'potentiometer wiper midpoint');
}

// Comparator changes output between configured low and high levels.
{
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const ref = add('A_VDC');
  const input = add('A_VDC');
  const cmp = add('A_COMPARATOR');
  ref.props.voltage = 2;
  input.props.voltage = 3;
  cmp.props.highVoltage = 5;
  cmp.props.lowVoltage = 0;
  connect(ref, '-', ground, '1');
  connect(input, '-', ground, '1');
  connect(ref, '+', cmp, 'IN-');
  connect(input, '+', cmp, 'IN+');
  let result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  near(result.pinVoltages.get(`${cmp.id}:OUT`) ?? NaN, 5, 1e-4, 'comparator high');
  input.props.voltage = 1;
  result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  near(result.pinVoltages.get(`${cmp.id}:OUT`) ?? NaN, 0, 1e-4, 'comparator low');
}

// Missing ground is diagnosed instead of returning plausible-looking numbers.
{
  const { project, circuit, add } = fixture();
  add('A_VDC');
  const result = evaluateAnalogCircuit(project, circuit.id);
  ok(result.errors.some((message) => message.includes('GND')), 'missing ground diagnosed');
  ok(!result.converged, 'missing ground does not converge');
}

// v10: newly added semiconductor and optoelectronic kinds are registered.
{
  const kinds = ['A_SCHOTTKY_DIODE', 'A_PHOTODIODE', 'A_PHOTOTRANSISTOR', 'A_SCR', 'A_TRIAC', 'A_NJFET', 'A_PJFET', 'A_OPTOCOUPLER'];
  for (const kind of kinds) ok(isAnalogKind(kind), `${kind} recognized as analog`);
}

// Schottky diode conducts with a lower forward drop than a silicon diode.
{
  const { project, circuit, add, connect } = fixture();
  const ground = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  const diode = add('A_SCHOTTKY_DIODE');
  source.props.voltage = 1;
  resistor.props.resistance = 100;
  diode.props.forwardVoltage = 0.3;
  diode.props.onResistance = 0.5;
  connect(source, '-', ground, '1');
  connect(source, '+', resistor, '1');
  connect(resistor, '2', diode, 'A');
  connect(diode, 'K', ground, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  ok(result.converged, 'Schottky circuit converges');
  ok((result.componentCurrents.get(diode.id) ?? 0) > 0.006, 'Schottky diode conducts near expected current');
}

// Airwire mode is also honored by the analog net builder.
{
  const { project, circuit, add } = fixture();
  const ground = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  source.props.voltage = 5;
  resistor.props.resistance = 1000;
  const air = (from, fromPin, to, toPin, name) => circuit.wires.push({
    id: `air-${circuit.wires.length}`, mode: 'air', netName: name,
    from: { componentId: from.id, pinId: fromPin },
    to: { componentId: to.id, pinId: toPin },
  });
  air(source, '-', ground, '1', 'GND');
  air(source, '+', resistor, '1', 'VCC');
  air(resistor, '2', ground, '1', 'GND2');
  const result = evaluateAnalogCircuit(project, circuit.id);
  near(result.componentCurrents.get(resistor.id) ?? NaN, 0.005, 1e-6, 'analog airwire current');
}

console.log(`Analog-circuit tests: PASS (${assertions} assertions)`);
