import assert from 'node:assert/strict';
import {
  ANALOG_COMPONENTS,
  R_PRESETS,
  C_PRESETS,
  L_PRESETS,
  getAnalogDefinition,
  isAnalogKind,
  evaluateAnalogCircuit,
} from '../web/ui/analogCircuit.js';
import { createComponent, createEmptyLogicProject } from '../web/ui/logicCircuit.js';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks += 1; };
const near = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`);
  checks += 1;
};

ok(R_PRESETS.length >= 100, 'resistor library has about 100+ E12 values');
ok(C_PRESETS.length >= 100, 'capacitor library has about 100+ E12 values');
ok(L_PRESETS.length >= 100, 'inductor library has about 100+ E12 values');
ok(R_PRESETS.includes(4700), '4.7 kOhm exists');
ok(C_PRESETS.includes(100e-9), '100 nF exists');
ok(L_PRESETS.includes(22e-6), '22 uH exists');
ok(C_PRESETS.some((value) => value === 1e-12), '1 pF exists');
ok(C_PRESETS.some((value) => value === 1e-3), '1 mF exists');
ok(L_PRESETS.some((value) => Math.abs(value - 100e-9) < 1e-18), '100 nH exists');
ok(L_PRESETS.some((value) => value === 1), '1 H exists');

for (const kind of ['A_NTC', 'A_PTC', 'A_LDR', 'A_VARISTOR', 'A_FUSE', 'A_VARIABLE_CAPACITOR', 'A_VARIABLE_INDUCTOR', 'A_SOLAR_CELL']) {
  ok(isAnalogKind(kind), `${kind} registered`);
}
for (const kind of ['A_NPN', 'A_PNP', 'A_NMOS', 'A_PMOS', 'A_NJFET', 'A_PJFET']) {
  ok((getAnalogDefinition(kind)?.models?.length ?? 0) >= 4, `${kind} has model profiles`);
}

const nmosModels = getAnalogDefinition('A_NMOS')?.models ?? [];
const irlz44n = nmosModels.find((model) => model.id === 'IRLZ44N');
ok(Boolean(irlz44n), 'IRLZ44N profile exists');
ok(Number(irlz44n?.parameters.onResistance) < 0.1, 'IRLZ44N profile changes on-resistance');
ok(String(irlz44n?.parameters.package) === 'TO-220', 'IRLZ44N profile includes package');
const npnModels = getAnalogDefinition('A_NPN')?.models ?? [];
ok(npnModels.some((model) => model.id === '2N3904'), '2N3904 profile exists');
ok(npnModels.some((model) => model.id === 'TIP120' && Number(model.parameters.baseEmitterVoltage) > 1), 'TIP120 Darlington profile differs from a small-signal BJT');

function createCircuit(name) {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  const add = (kind) => { const component = createComponent(kind, 0, 0); circuit.components.push(component); return component; };
  const connect = (a, ap, b, bp) => circuit.wires.push({
    id: `w${circuit.wires.length}`,
    from: { componentId: a.id, pinId: ap },
    to: { componentId: b.id, pinId: bp },
  });
  return { project, circuit, add, connect };
}

{
  const { project, circuit, add, connect } = createCircuit('v15 NTC');
  const g = add('A_GND');
  const v = add('A_VDC');
  const ntc = add('A_NTC');
  v.props.voltage = 5;
  ntc.props.resistance = 1000;
  ntc.props.temperatureC = 25;
  connect(v, '-', g, '1');
  connect(v, '+', ntc, '1');
  connect(ntc, '2', g, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  ok(result.converged, 'NTC test circuit converges');
  near(result.componentCurrents.get(ntc.id) ?? 0, 0.005, 1e-5, 'NTC nominal current is correct');
}

{
  const { project, circuit, add, connect } = createCircuit('v15 LDR');
  const g = add('A_GND');
  const v = add('A_VDC');
  const ldr = add('A_LDR');
  v.props.voltage = 5;
  ldr.props.darkResistance = 1_000_000;
  ldr.props.lightResistance = 500;
  ldr.props.illumination = 0;
  connect(v, '-', g, '1');
  connect(v, '+', ldr, '1');
  connect(ldr, '2', g, '1');
  const dark = evaluateAnalogCircuit(project, circuit.id).componentCurrents.get(ldr.id) ?? 0;
  ldr.props.illumination = 1;
  const light = evaluateAnalogCircuit(project, circuit.id).componentCurrents.get(ldr.id) ?? 0;
  ok(light > dark * 1000, 'LDR current increases strongly with illumination');
}

{
  const { project, circuit, add, connect } = createCircuit('v15 fuse');
  const g = add('A_GND');
  const v = add('A_VDC');
  const fuse = add('A_FUSE');
  const load = add('A_RESISTOR');
  v.props.voltage = 5;
  fuse.props.ratedCurrent = 1;
  fuse.props.seriesResistance = 0.05;
  load.props.resistance = 1;
  connect(v, '-', g, '1');
  connect(v, '+', fuse, '1');
  connect(fuse, '2', load, '1');
  connect(load, '2', g, '1');
  const first = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok((first.componentCurrents.get(fuse.id) ?? 0) > 1, 'fuse sees overcurrent before blowing');
  ok(fuse.state.blown === true, 'fuse latches blown state');
  const second = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok(Math.abs(second.componentCurrents.get(fuse.id) ?? 0) < 1e-6, 'blown fuse blocks current on next solve');
}

{
  const { project, circuit, add, connect } = createCircuit('v15 solar');
  const g = add('A_GND');
  const solar = add('A_SOLAR_CELL');
  const load = add('A_RESISTOR');
  solar.props.illumination = 1;
  solar.props.shortCircuitCurrent = 0.1;
  solar.props.openCircuitVoltage = 0.6;
  solar.props.shuntResistance = 1e9;
  load.props.resistance = 6;
  connect(solar, '-', g, '1');
  connect(solar, '+', load, '1');
  connect(load, '2', g, '1');
  const result = evaluateAnalogCircuit(project, circuit.id);
  ok(result.converged, 'solar-cell test circuit converges');
  const loadVoltage = result.pinVoltages.get(`${load.id}:1`) ?? 0;
  near(loadVoltage, 0.3, 0.01, 'solar cell honors Isc/Voc simplified model with matched load');
}

ok(ANALOG_COMPONENTS.length >= 44, 'expanded analog library');
console.log(`Component library v15 PASS: ${checks} checks`);
