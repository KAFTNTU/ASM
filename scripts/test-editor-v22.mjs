import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ANALOG_COMPONENTS, evaluateAnalogCircuit, isAnalogKind } from '../web/ui/analogCircuit.js';
import { createComponent, createEmptyLogicProject, getComponentPins } from '../web/ui/logicCircuit.js';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks += 1; };
const near = (actual, expected, tolerance, message) => { assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`); checks += 1; };
const definition = (kind) => ANALOG_COMPONENTS.find((item) => item.kind === kind);

const editor = fs.readFileSync(new URL('../src/ui/logicEditor.ts', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

// Visual and interaction regressions reported from the v19 screenshots.
for (const kind of ['A_NPN','A_PNP','A_NMOS','A_PMOS','A_NJFET','A_PJFET','A_PHOTOTRANSISTOR','A_PHOTO_DARLINGTON','A_DARLINGTON_NPN','A_DARLINGTON_PNP','A_IGBT_N']) {
  const item = definition(kind);
  ok(item, `${kind} definition exists`);
  ok(item.paths.length >= 4, `${kind} has a real symbol path set`);
  ok(!item.paths.some((path) => /A34 34|a34 34|A30 30/.test(path)), `${kind} does not use the broken figure-eight circle arcs`);
  ok(getComponentPins(createComponent(kind, 0, 0)).length >= 2, `${kind} exposes electrical pins`);
}
ok(!editor.includes('analogPinLead('), 'duplicate automatic analog terminal leads removed');
ok(editor.includes('const analog = getAnalogDefinition(kind)'), 'browser preview reuses the actual component definition');
ok(!editor.includes('definition.models.flatMap'), 'component list does not expand model values into fake component rows');
ok(editor.includes('matchingItems.map((item)'), 'component list contains only actual components');
ok(editor.includes('code === "KeyZ"') && editor.includes('code === "KeyC"') && editor.includes('code === "KeyV"') && editor.includes('code === "KeyX"') && editor.includes('code === "KeyR"'), 'shortcuts use physical key codes and work with Ukrainian layout');
ok(editor.includes('window.addEventListener("keydown", onKeyDown, true)'), 'shortcuts are captured at editor window level');
ok(editor.includes('event.button === 1 || (event.button === 0 && spacePressed)'), 'canvas pans only with middle button or Space+drag');
ok(/updateWirePreview\(\);\s*if \(!wireFramePending\)\s*\{[\s\S]*?requestAnimationFrame/.test(editor), 'wire preview updates immediately while status refresh is coalesced into an animation frame');
ok(/updatePlacementPreviewDom\(\);\s*return;/.test(editor), 'placement preview moves without a full-canvas redraw');
ok(editor.includes('svg.classList.toggle("placementMode", isComponentTool(tool))'), 'placement mode has an explicit cursor/state class');
ok(css.includes('.logicComponentBrowserCenter') && css.includes('.logicComponentBrowserPreview'), 'component browser has dedicated compact layout and preview');

const newKinds = ['A_PULSE_VOLTAGE_SOURCE','A_FERRITE_BEAD','A_DPST_SWITCH','A_DPDT_SWITCH','A_ROTARY_SWITCH_1P4T','A_DUAL_COLOR_LED','A_PRESSURE_SENSOR','A_CURRENT_SENSOR'];
for (const kind of newKinds) ok(isAnalogKind(kind), `${kind} added to an existing category`);

function fixture(name) {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  const add = (kind) => { const component = createComponent(kind, 0, 0); circuit.components.push(component); return component; };
  const connect = (from, fromPin, to, toPin) => circuit.wires.push({ id: `w${circuit.wires.length}`, from: { componentId: from.id, pinId: fromPin }, to: { componentId: to.id, pinId: toPin } });
  return { project, circuit, add, connect };
}

// Pulse source switches between configured levels without needing a duplicate component type.
{
  const { project, circuit, add, connect } = fixture('pulse');
  const gnd = add('A_GND');
  const source = add('A_PULSE_VOLTAGE_SOURCE');
  const load = add('A_RESISTOR');
  source.props.lowVoltage = 0; source.props.highVoltage = 5; source.props.frequency = 1000; source.props.dutyCycle = 0.5;
  load.props.resistance = 1000;
  connect(source, '-', gnd, '1'); connect(source, '+', load, '1'); connect(load, '2', gnd, '1');
  let result = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.00025, advanceState: true });
  near(result.pinVoltages.get(`${source.id}:+`) ?? 0, 5, 0.02, 'pulse source high phase');
  result = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.00075, advanceState: true });
  near(result.pinVoltages.get(`${source.id}:+`) ?? 0, 0, 0.02, 'pulse source low phase');
}

// DPST closes two independent current paths together.
{
  const { project, circuit, add, connect } = fixture('dpst');
  const gnd = add('A_GND'); const source = add('A_VDC'); const sw = add('A_DPST_SWITCH'); const r1 = add('A_RESISTOR'); const r2 = add('A_RESISTOR');
  source.props.voltage = 5; r1.props.resistance = 1000; r2.props.resistance = 2000; sw.state.closed = true;
  connect(source, '-', gnd, '1'); connect(source, '+', sw, '1A'); connect(source, '+', sw, '2A'); connect(sw, '1B', r1, '1'); connect(sw, '2B', r2, '1'); connect(r1, '2', gnd, '1'); connect(r2, '2', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  ok((result.componentCurrents.get(r1.id) ?? 0) > 0.004, 'DPST first pole conducts');
  ok((result.componentCurrents.get(r2.id) ?? 0) > 0.002, 'DPST second pole conducts');
}

// Pressure sensor produces a ratiometric output.
{
  const { project, circuit, add, connect } = fixture('pressure');
  const gnd = add('A_GND'); const supply = add('A_VDC'); const sensor = add('A_PRESSURE_SENSOR'); const load = add('A_RESISTOR');
  supply.props.voltage = 5; sensor.props.pressureKPa = 100; sensor.props.maximumKPa = 200; load.props.resistance = 100000;
  connect(supply, '-', gnd, '1'); connect(supply, '+', sensor, 'VCC'); connect(sensor, 'GND', gnd, '1'); connect(sensor, 'OUT', load, '1'); connect(load, '2', gnd, '1');
  const result = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
  const out = result.pinVoltages.get(`${sensor.id}:OUT`) ?? 0;
  ok(out > 2.3 && out < 2.7, 'pressure sensor midpoint is approximately half supply');
}

console.log(`v22 editor repair and expansion checks passed: ${checks}`);
