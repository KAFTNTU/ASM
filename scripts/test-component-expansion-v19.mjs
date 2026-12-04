import assert from 'node:assert/strict';
import { ANALOG_COMPONENTS, evaluateAnalogCircuit, isAnalogKind } from '../web/ui/analogCircuit.js';
import { createComponent, createEmptyLogicProject } from '../web/ui/logicCircuit.js';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks += 1; };
const near = (actual, expected, tolerance, message) => { assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`); checks += 1; };

function fixture(name) {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  const add = (kind) => { const component = createComponent(kind, 0, 0); circuit.components.push(component); return component; };
  const connect = (from, fromPin, to, toPin) => circuit.wires.push({ id: `w${circuit.wires.length}`, from: { componentId: from.id, pinId: fromPin }, to: { componentId: to.id, pinId: toPin } });
  return { project, circuit, add, connect };
}

const newKinds = ['A_CRYSTAL','A_TVS_DIODE','A_VARACTOR','A_PHOTO_DARLINGTON','A_REED_SWITCH','A_TILT_SWITCH','A_SOLENOID','A_DC_FAN','A_HEATER'];
for (const kind of newKinds) ok(isAnalogKind(kind), `${kind} registered`);
ok(ANALOG_COMPONENTS.length >= 75, 'analog library has at least 75 component kinds');
for (const category of ['Основні','Діоди','Оптоелектроніка','Датчики','Електромеханіка']) {
  ok(ANALOG_COMPONENTS.some((item) => item.category === category && newKinds.includes(item.kind)), `new component added to existing category ${category}`);
}

// Bidirectional TVS clamps positive and negative transients around its breakdown voltage.
for (const sourceVoltage of [30, -30]) {
  const { project, circuit, add, connect } = fixture('TVS');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  const tvs = add('A_TVS_DIODE');
  source.props.voltage = sourceVoltage;
  resistor.props.resistance = 100;
  tvs.props.breakdownVoltage = 15;
  connect(source, '-', gnd, '1');
  connect(source, '+', resistor, '1');
  connect(resistor, '2', tvs, '1');
  connect(tvs, '2', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(result.converged, `TVS circuit converges at ${sourceVoltage} V`);
  const tvsVoltage = result.pinVoltages.get(`${tvs.id}:1`) - result.pinVoltages.get(`${tvs.id}:2`);
  ok(Math.abs(tvsVoltage) > 14 && Math.abs(tvsVoltage) < 16, `TVS clamps ${sourceVoltage} V near 15 V`);
}

// Varactor capacitance falls as reverse bias increases.
{
  const { project, circuit, add, connect } = fixture('varactor');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const varactor = add('A_VARACTOR');
  source.props.voltage = 0;
  connect(source, '-', gnd, '1');
  connect(varactor, 'A', gnd, '1');
  connect(source, '+', varactor, 'K');
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.001 });
  const zeroBias = Number(varactor.state.effectiveCapacitance ?? 0);
  source.props.voltage = 9;
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.001 });
  const reverseBias = Number(varactor.state.effectiveCapacitance ?? 0);
  ok(zeroBias > 0, 'varactor reports effective capacitance');
  ok(reverseBias < zeroBias * 0.5, 'varactor capacitance decreases under reverse bias');
}

// Photo-Darlington produces a stronger light-controlled collector current.
{
  const { project, circuit, add, connect } = fixture('photo darlington');
  const gnd = add('A_GND');
  const supply = add('A_VDC');
  const load = add('A_RESISTOR');
  const sensor = add('A_PHOTO_DARLINGTON');
  supply.props.voltage = 5;
  load.props.resistance = 100;
  sensor.props.illumination = 0.5;
  connect(supply, '-', gnd, '1');
  connect(supply, '+', load, '1');
  connect(load, '2', sensor, 'C');
  connect(sensor, 'E', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok((result.componentCurrents.get(sensor.id) ?? 0) > 0.02, 'photo-Darlington conducts strongly under light');
  ok(sensor.state.active === true, 'photo-Darlington active state updates');
}

// Reed switch uses operate/release hysteresis.
{
  const { project, circuit, add, connect } = fixture('reed');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  const reed = add('A_REED_SWITCH');
  source.props.voltage = 5;
  resistor.props.resistance = 1000;
  connect(source, '-', gnd, '1'); connect(source, '+', resistor, '1'); connect(resistor, '2', reed, '1'); connect(reed, '2', gnd, '1');
  reed.props.magneticFieldMilliTesla = 10;
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  let result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(reed.state.closed === true, 'reed closes above operate field');
  ok((result.componentCurrents.get(reed.id) ?? 0) > 0.004, 'closed reed conducts load current');
  reed.props.magneticFieldMilliTesla = 0;
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(reed.state.closed === false, 'reed opens below release field');
  ok(Math.abs(result.componentCurrents.get(reed.id) ?? 0) < 1e-8, 'open reed blocks current');
}

// Tilt switch closes when the configured angle is exceeded.
{
  const { project, circuit, add, connect } = fixture('tilt');
  const gnd = add('A_GND'); const source = add('A_VDC'); const load = add('A_RESISTOR'); const tilt = add('A_TILT_SWITCH');
  source.props.voltage = 5; load.props.resistance = 1000; tilt.props.angleDeg = 45;
  connect(source, '-', gnd, '1'); connect(source, '+', load, '1'); connect(load, '2', tilt, '1'); connect(tilt, '2', gnd, '1');
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(tilt.state.closed === true, 'tilt switch closes at 45 degrees');
  ok((result.componentCurrents.get(tilt.id) ?? 0) > 0.004, 'tilt switch conducts when closed');
}

// Solenoid current ramps and generates force.
{
  const { project, circuit, add, connect } = fixture('solenoid');
  const gnd = add('A_GND'); const source = add('A_VDC'); const solenoid = add('A_SOLENOID');
  source.props.voltage = 12; solenoid.props.resistance = 24; solenoid.props.inductance = 0.05;
  connect(source, '-', gnd, '1'); connect(source, '+', solenoid, '+'); connect(solenoid, '-', gnd, '1');
  for (let i = 0; i < 250; i++) evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.001, timeSeconds: i * 0.001 });
  const current = Number(solenoid.state.previousCurrent ?? 0);
  ok(current > 0.45 && current < 0.55, 'solenoid approaches V/R steady current');
  ok(Number(solenoid.state.forceNewton ?? 0) > 0.8, 'solenoid develops force');
}

// Fan accelerates under voltage and heater temperature rises with power.
{
  const { project, circuit, add, connect } = fixture('fan heater');
  const gnd = add('A_GND'); const source = add('A_VDC'); const fan = add('A_DC_FAN'); const heater = add('A_HEATER');
  source.props.voltage = 12;
  connect(source, '-', gnd, '1'); connect(source, '+', fan, '+'); connect(fan, '-', gnd, '1');
  connect(source, '+', heater, '1'); connect(heater, '2', gnd, '1');
  for (let i = 0; i < 100; i++) evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.01, timeSeconds: i * 0.01 });
  ok(Number(fan.state.speedRpm ?? 0) > 100, 'DC fan accelerates');
  ok(Number(heater.state.temperatureC ?? 25) > 25.2, 'heater temperature rises');
}

// Crystal equivalent circuit remains numerically solvable.
{
  const { project, circuit, add, connect } = fixture('crystal');
  const gnd = add('A_GND'); const source = add('A_VAC'); const crystal = add('A_CRYSTAL');
  source.props.amplitude = 1; source.props.frequency = 1000;
  connect(source, '-', gnd, '1'); connect(source, '+', crystal, '1'); connect(crystal, '2', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 1e-5, timeSeconds: 0.00025 });
  ok(result.converged, 'crystal equivalent circuit converges');
}

console.log(`v19 component expansion checks passed: ${checks}`);
