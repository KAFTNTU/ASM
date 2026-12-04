import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateAnalogCircuit, isAnalogKind } from '../web/ui/analogCircuit.js';
import { COMPONENT_LIBRARY, createComponent, createEmptyLogicProject, getComponentPins } from '../web/ui/logicCircuit.js';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks += 1; };
const near = (actual, expected, tolerance, message) => { assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`); checks += 1; };

function fixture(name = 'v17 instruments') {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  const add = (kind) => { const component = createComponent(kind, 0, 0); circuit.components.push(component); return component; };
  const connect = (from, fromPin, to, toPin) => circuit.wires.push({ id: `w${circuit.wires.length}`, from: { componentId: from.id, pinId: fromPin }, to: { componentId: to.id, pinId: toPin } });
  return { project, circuit, add, connect };
}

for (const kind of ['A_VOLTMETER', 'A_AMMETER', 'A_FREQUENCY_METER', 'A_OSCILLOSCOPE_2CH']) ok(isAnalogKind(kind), `${kind} registered`);
ok(COMPONENT_LIBRARY.filter((item) => item.category === 'Вимірювальні прилади').length === 4, 'four instrument components in library');

// Voltmeter is a high-impedance parallel load and shows the differential voltage.
{
  const { project, circuit, add, connect } = fixture('voltmeter');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const meter = add('A_VOLTMETER');
  source.props.voltage = 5;
  connect(source, '-', gnd, '1');
  connect(source, '+', meter, '+');
  connect(meter, '-', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  near(result.pinVoltages.get(`${meter.id}:+`) ?? NaN, 5, 1e-8, 'voltmeter reads source voltage');
  near(Number(meter.state.displayValue), 5, 1e-8, 'voltmeter display state');
  near(result.componentCurrents.get(meter.id) ?? NaN, 0.5e-6, 1e-10, '10 Mohm voltmeter input current');
}

// Ammeter behaves as a tiny series shunt.
{
  const { project, circuit, add, connect } = fixture('ammeter');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  const meter = add('A_AMMETER');
  source.props.voltage = 5;
  resistor.props.resistance = 1000;
  connect(source, '-', gnd, '1');
  connect(source, '+', meter, '+');
  connect(meter, '-', resistor, '1');
  connect(resistor, '2', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  near(result.componentCurrents.get(meter.id) ?? NaN, 0.005, 2e-8, 'ammeter series current');
  near(Number(meter.state.displayValue), 0.005, 2e-8, 'ammeter display state');
}

// Frequency meter measures two rising crossings 0.2 s apart.
{
  const { project, circuit, add, connect } = fixture('frequency meter');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const meter = add('A_FREQUENCY_METER');
  meter.props.thresholdVoltage = 2.5;
  meter.props.hysteresis = 0.1;
  connect(source, '-', gnd, '1');
  connect(source, '+', meter, '+');
  connect(meter, '-', gnd, '1');
  for (const [time, voltage] of [[0, 0], [0.1, 5], [0.2, 0], [0.3, 5]]) {
    source.props.voltage = voltage;
    evaluateAnalogCircuit(project, circuit.id, { advanceState: true, timeSeconds: time, dtSeconds: 0.1 });
  }
  near(Number(meter.state.frequencyHz), 5, 1e-8, 'frequency meter rising-edge result');
}

// One oscilloscope accepts independent A and B channels; Ext is optional.
{
  const { project, circuit, add, connect } = fixture('scope');
  const gnd = add('A_GND');
  const sourceA = add('A_VDC');
  const sourceB = add('A_VDC');
  const scope = add('A_OSCILLOSCOPE_2CH');
  sourceA.props.voltage = 2;
  sourceB.props.voltage = -3;
  connect(sourceA, '-', gnd, '1');
  connect(sourceB, '-', gnd, '1');
  connect(sourceA, '+', scope, 'A+');
  connect(scope, 'A-', gnd, '1');
  connect(sourceB, '+', scope, 'B+');
  connect(scope, 'B-', gnd, '1');
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true, timeSeconds: 0.1 });
  near(Number(scope.state.lastA), 2, 1e-8, 'scope channel A differential voltage');
  near(Number(scope.state.lastB), -3, 1e-8, 'scope channel B differential voltage');
  near(Number(scope.state.lastExt), 0, 1e-8, 'unconnected Ext trigger remains optional');
}

// Meter terminals can be laid out horizontally, vertically or diagonally without changing electrical pin ids.
{
  const meter = createComponent('A_VOLTMETER', 0, 0);
  meter.props.terminalLayout = 'vertical';
  let pins = getComponentPins(meter);
  ok(pins.find((pin) => pin.id === '+')?.x === 40 && pins.find((pin) => pin.id === '+')?.y === 0, 'vertical positive terminal');
  ok(pins.find((pin) => pin.id === '-')?.x === 40 && pins.find((pin) => pin.id === '-')?.y === 60, 'vertical negative terminal');
  meter.props.terminalLayout = 'diagonal';
  pins = getComponentPins(meter);
  ok(pins.find((pin) => pin.id === '+')?.x === 10 && pins.find((pin) => pin.id === '+')?.y === 10, 'diagonal positive terminal');
  ok(pins.find((pin) => pin.id === '-')?.x === 70 && pins.find((pin) => pin.id === '-')?.y === 50, 'diagonal negative terminal');
}

const editorSource = fs.readFileSync(new URL('../src/ui/logicEditor.ts', import.meta.url), 'utf8');
const styleSource = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
for (const token of ['logicInstrumentRail', 'A_VOLTMETER', 'A_AMMETER', 'A_FREQUENCY_METER', 'A_OSCILLOSCOPE_2CH', 'openOscilloscopeDialog', 'mode === "XY"']) ok(editorSource.includes(token), `editor contract: ${token}`);
for (const token of ['logicInstrumentRailButton', 'logicScopeDialogPlot', 'logicScopeDialogXY']) ok(styleSource.includes(token), `style contract: ${token}`);

console.log(`v17 instrument checks passed: ${checks}`);
