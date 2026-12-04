import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ANALOG_COMPONENTS,
  evaluateAnalogCircuit,
  getAnalogDefinition,
  isAnalogKind,
} from '../web/ui/analogCircuit.js';
import {
  COMPONENT_LIBRARY,
  createComponent,
  createEmptyLogicProject,
} from '../web/ui/logicCircuit.js';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks += 1; };
const near = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`);
  checks += 1;
};

function fixture(name = 'v16') {
  const project = createEmptyLogicProject(name);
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

const newKinds = [
  'A_RESISTOR_ARRAY4', 'A_SPDT_SWITCH', 'A_RELAY_SPDT', 'A_VREG_FIXED', 'A_LM317', 'A_TIMER_555',
  'A_ANALOG_SWITCH', 'A_THERMOCOUPLE', 'A_HALL_SENSOR', 'A_MICROPHONE', 'A_PIEZO', 'A_RGB_LED',
];
for (const kind of newKinds) ok(isAnalogKind(kind), `${kind} registered`);
ok(ANALOG_COMPONENTS.length >= 56, 'analog library expanded to at least 56 kinds');
for (const category of ['Стабілізатори', 'Датчики', 'Індикатори']) {
  ok(COMPONENT_LIBRARY.some((item) => item.category === category), `${category} group exists`);
}
for (const kind of ['DECODED_7SEG', 'LED_BAR10', 'RGB_LED_DIGITAL']) {
  ok(COMPONENT_LIBRARY.some((item) => item.kind === kind), `${kind} indicator exists`);
}

// Shockley-like diode result is continuous and agrees with the series-resistor current.
{
  const currents = [];
  for (const voltage of [0.45, 0.55, 0.65, 0.75]) {
    const { project, circuit, add, connect } = fixture('diode curve');
    const gnd = add('A_GND');
    const source = add('A_VDC');
    const resistor = add('A_RESISTOR');
    const diode = add('A_DIODE');
    source.props.voltage = voltage;
    resistor.props.resistance = 100;
    connect(source, '-', gnd, '1');
    connect(source, '+', resistor, '1');
    connect(resistor, '2', diode, 'A');
    connect(diode, 'K', gnd, '1');
    const result = evaluateAnalogCircuit(project, circuit.id);
    ok(result.converged, `diode circuit converges at ${voltage} V`);
    const diodeCurrent = result.componentCurrents.get(diode.id) ?? NaN;
    const resistorCurrent = result.componentCurrents.get(resistor.id) ?? NaN;
    near(diodeCurrent, resistorCurrent, 15e-6, 'diode current agrees with branch current');
    currents.push(diodeCurrent);
  }
  ok(currents.every((value, index) => index === 0 || value > currents[index - 1] * 1.2), 'diode current rises smoothly and nonlinearly');
}

// BJT with base and collector resistors reaches a plausible active operating point.
{
  const { project, circuit, add, connect } = fixture('BJT');
  const gnd = add('A_GND');
  const supply = add('A_VDC');
  const baseSupply = add('A_VDC');
  const collectorLoad = add('A_RESISTOR');
  const baseLoad = add('A_RESISTOR');
  const transistor = add('A_NPN');
  supply.props.voltage = 5;
  baseSupply.props.voltage = 1;
  collectorLoad.props.resistance = 1000;
  baseLoad.props.resistance = 10_000;
  connect(supply, '-', gnd, '1');
  connect(baseSupply, '-', gnd, '1');
  connect(supply, '+', collectorLoad, '1');
  connect(collectorLoad, '2', transistor, 'C');
  connect(baseSupply, '+', baseLoad, '1');
  connect(baseLoad, '2', transistor, 'B');
  connect(transistor, 'E', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  ok(result.converged, 'BJT bias circuit converges');
  const collectorCurrent = result.componentCurrents.get(transistor.id) ?? 0;
  const vbe = (result.pinVoltages.get(`${transistor.id}:B`) ?? 0) - (result.pinVoltages.get(`${transistor.id}:E`) ?? 0);
  ok(collectorCurrent > 0.001 && collectorCurrent < 0.006, 'BJT collector current is load-limited and plausible');
  ok(vbe > 0.55 && vbe < 0.8, 'BJT VBE is in a plausible forward range');
}

// MOSFET gate transfer is smooth and the solver remains stable around threshold.
{
  const currents = [];
  for (const gateVoltage of [1, 2, 2.5, 3, 5]) {
    const { project, circuit, add, connect } = fixture('MOS transfer');
    const gnd = add('A_GND');
    const supply = add('A_VDC');
    const gate = add('A_VDC');
    const load = add('A_RESISTOR');
    const mosfet = add('A_NMOS');
    supply.props.voltage = 5;
    gate.props.voltage = gateVoltage;
    load.props.resistance = 100;
    connect(supply, '-', gnd, '1');
    connect(gate, '-', gnd, '1');
    connect(supply, '+', load, '1');
    connect(load, '2', mosfet, 'D');
    connect(gate, '+', mosfet, 'G');
    connect(mosfet, 'S', gnd, '1');
    const result = evaluateAnalogCircuit(project, circuit.id);
    ok(result.converged, `MOS circuit converges at VGS=${gateVoltage}`);
    currents.push(result.componentCurrents.get(mosfet.id) ?? 0);
  }
  ok(currents[0] < 1e-6 && currents[1] < 1e-6, 'MOSFET stays off below threshold');
  ok(currents[2] > 0.005 && currents[3] > currents[2], 'MOSFET current rises smoothly above threshold');
  ok(currents[4] > 0.045 && currents[4] < 0.051, 'MOSFET current is limited by the external 100 ohm load');
}

// Fixed regulator obeys nominal voltage, dropout and a soft current limit between simulation steps.
{
  const { project, circuit, add, connect } = fixture('regulator');
  const gnd = add('A_GND');
  const supply = add('A_VDC');
  const regulator = add('A_VREG_FIXED');
  const load = add('A_RESISTOR');
  supply.props.voltage = 12;
  regulator.props.outputVoltage = 5;
  regulator.props.currentLimit = 1;
  load.props.resistance = 100;
  connect(supply, '-', gnd, '1');
  connect(supply, '+', regulator, 'IN');
  connect(regulator, 'GND', gnd, '1');
  connect(regulator, 'OUT', load, '1');
  connect(load, '2', gnd, '1');
  let result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  near(result.pinVoltages.get(`${regulator.id}:OUT`) ?? NaN, 5, 1e-5, '7805 output voltage');
  near(Math.abs(result.componentCurrents.get(regulator.id) ?? NaN), 0.05, 1e-4, 'regulator output current equals load current');
  supply.props.voltage = 6;
  result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  near(result.pinVoltages.get(`${regulator.id}:OUT`) ?? NaN, 4, 1e-4, 'regulator enters dropout at low input');
  supply.props.voltage = 12;
  load.props.resistance = 1;
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(Math.abs(result.componentCurrents.get(regulator.id) ?? 0) <= 1.05, 'soft regulator current limit reduces overloaded output');
}

// 555 internal latch responds to trigger/threshold and RESET is weakly pulled high when left open.
{
  const { project, circuit, add, connect } = fixture('555');
  const gnd = add('A_GND');
  const supply = add('A_VDC');
  const trigger = add('A_VDC');
  const threshold = add('A_VDC');
  const timer = add('A_TIMER_555');
  const load = add('A_RESISTOR');
  supply.props.voltage = 5;
  trigger.props.voltage = 0;
  threshold.props.voltage = 0;
  load.props.resistance = 1000;
  connect(supply, '-', gnd, '1');
  connect(trigger, '-', gnd, '1');
  connect(threshold, '-', gnd, '1');
  connect(supply, '+', timer, 'VCC');
  connect(timer, 'GND', gnd, '1');
  connect(trigger, '+', timer, 'TRIG');
  connect(threshold, '+', timer, 'THRESH');
  connect(timer, 'OUT', load, '1');
  connect(load, '2', gnd, '1');
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  let result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(timer.state.outputHigh === true, '555 trigger sets latch');
  ok((result.pinVoltages.get(`${timer.id}:OUT`) ?? 0) > 3, '555 high output is near the positive rail');
  trigger.props.voltage = 5;
  threshold.props.voltage = 4;
  evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(timer.state.outputHigh === false, '555 threshold resets latch');
  ok((result.pinVoltages.get(`${timer.id}:OUT`) ?? 5) < 0.5, '555 low output is near ground');
}

// Motor develops back EMF, so current falls as speed rises.
{
  const { project, circuit, add, connect } = fixture('motor');
  const gnd = add('A_GND');
  const supply = add('A_VDC');
  const motor = add('A_DC_MOTOR');
  supply.props.voltage = 12;
  connect(supply, '-', gnd, '1');
  connect(supply, '+', motor, '+');
  connect(motor, '-', gnd, '1');
  const startup = evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.01 });
  for (let index = 0; index < 150; index += 1) evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.01 });
  const running = evaluateAnalogCircuit(project, circuit.id, { advanceState: true, dtSeconds: 0.01 });
  ok(Math.abs(running.componentCurrents.get(motor.id) ?? 0) < Math.abs(startup.componentCurrents.get(motor.id) ?? 0) * 0.2, 'motor back EMF reduces running current');
  ok(Number(motor.state.speedRpm ?? 0) > 1000, 'motor accelerates to a nonzero speed');
}

// Sensor and safety diagnostics.
{
  const { project, circuit, add, connect } = fixture('diagnostics');
  const gnd = add('A_GND');
  const source = add('A_VDC');
  const resistor = add('A_RESISTOR');
  source.props.voltage = 12;
  resistor.props.resistance = 10;
  resistor.props.powerRating = 0.25;
  connect(source, '-', gnd, '1');
  connect(source, '+', resistor, '1');
  connect(resistor, '2', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  ok(result.warnings.some((warning) => warning.includes('потуж')), 'resistor power overload is diagnosed');
}
{
  const { project, circuit, add, connect } = fixture('thermocouple');
  const gnd = add('A_GND');
  const sensor = add('A_THERMOCOUPLE');
  sensor.props.hotTemperatureC = 125;
  sensor.props.coldTemperatureC = 25;
  sensor.props.seebeckCoefficient = 41e-6;
  connect(sensor, '-', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  near(result.pinVoltages.get(`${sensor.id}:+`) ?? NaN, 0.0041, 2e-5, 'thermocouple Seebeck voltage');
}

const editorSource = fs.readFileSync(new URL('../src/ui/logicEditor.ts', import.meta.url), 'utf8');
for (const text of ['Стабілізатори', 'Датчики', 'Індикатори', 'Варіант / колір', 'renderLedBar10', 'renderDigitalRgbLed']) {
  ok(editorSource.includes(text), `editor UI includes ${text}`);
}
ok(editorSource.includes('спільний катод') && editorSource.includes('спільний анод'), '7-segment common-cathode and common-anode variants exist');
ok((getAnalogDefinition('A_DC_MOTOR')?.controls?.length ?? 0) >= 7, 'motor exposes mechanical parameters');
ok((getAnalogDefinition('A_PHOTOTRANSISTOR')?.controls?.length ?? 0) >= 4, 'phototransistor exposes dark and photo currents');

console.log(`Realistic mixed library v16 PASS: ${checks} checks`);
