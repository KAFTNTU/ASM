import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANALOG_COMPONENTS,
  evaluateAnalogCircuit,
  getAnalogDefinition,
  getAnalogPins,
  isAnalogKind,
} from "../web/ui/analogCircuit.js";
import {
  COMPONENT_LIBRARY,
  createBoardLogicAdapter,
  createComponent,
  createCustomChip,
  createEmptyLogicProject,
  evaluateCircuit,
  getComponentBaseSize,
  getComponentBounds,
  getComponentPins,
  getPinPosition,
  isFreeWireEndpoint,
  stepLogicProject,
  validateProject,
} from "../web/ui/logicCircuit.js";
import {
  CATALOG_MODELS_BY_KIND,
  findCatalogModel,
  getCatalogModelsForKind,
  getCatalogStats,
  getDigitalIcCatalog,
  searchCatalogParts,
} from "../web/ui/componentModelCatalog.js";
import {
  buildBomRows,
  computeDcOperatingPoint,
  exportBodeCsv,
  exportBomCsv,
  exportNetlistText,
  exportSweepCsv,
  listMeasurableTargets,
  listSweepableSources,
  runAcFrequencySweep,
  runDcSweep,
} from "../web/ui/circuitAnalysis.js";
import {
  CIRCUIT_EXAMPLES,
  parseProjectJsonText,
  sanitizeProjectForExport,
} from "../web/ui/circuitPersistence.js";
import {
  assignDistinctNetWireColors,
  captureNetWireMembership,
  computeWireNetIds,
  findNearestWireSegmentHit,
  isAutoDefaultBendPoints,
  orthogonalRoutePoints,
  routeLiveWirePreview,
  routeWireWithPinDirections,
  snapToGrid,
  stabilizeCircuitNetWireColors,
} from "../web/ui/circuitGeometry.js";
import {
  formatGridStepOption,
  formatThemeLabel,
  setEditorLang,
  tr,
  translateComponentTitle,
} from "../web/ui/editorI18n.js";
import {
  SHEET_FORMATS,
  extractCircuitNets,
  printSchematicSheet,
  runElectricalRulesCheck,
} from "../web/ui/multisimWorkspacePanels.js";
import { resolveStatefulAnalogSymbol } from "../web/ui/statefulSymbolGeometry.js";
import { Board } from "../web/vm/board.js";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));

let assertions = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  assertions += 1;
}
function eq(actual, expected, message) {
  assert.equal(actual, expected, message);
  assertions += 1;
}
function near(actual, expected, tolerance, message) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `${message}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
  assertions += 1;
}

function evaluateMixedPass(project, circuitId, adapter, analogOpts = {}) {
  const dig1 = evaluateCircuit(project, circuitId, adapter);
  const ana = evaluateAnalogCircuit(project, circuitId, {
    ...analogOpts,
    digitalPinValues: dig1.pinValues,
  });
  const dig2 = evaluateCircuit(project, circuitId, adapter, {}, 0, [], ana.pinVoltages);
  return {
    pinValues: dig2.pinValues,
    conflicts: dig2.conflicts,
    warnings: [...dig2.warnings, ...ana.warnings],
    analogPinVoltages: ana.pinVoltages,
    analogComponentCurrents: ana.componentCurrents,
    analogComponentPowers: ana.componentPowers,
    analogErrors: ana.errors,
    analogConverged: ana.converged,
  };
}

function makeAnalogFixture(name = "v25 analog fixture") {
  const project = createEmptyLogicProject(name);
  const circuit = project.circuits[project.rootCircuitId];
  let idx = 0;
  const add = (kind, label, props = {}) => {
    const comp = createComponent(kind, 80 + (idx % 6) * 160, 80 + Math.floor(idx / 6) * 150);
    idx += 1;
    if (label) comp.label = label;
    Object.assign(comp.props, props);
    circuit.components.push(comp);
    return comp;
  };
  const wire = (from, fromPin, to, toPin) => {
    circuit.wires.push({
      id: `w_${circuit.wires.length}`,
      from: { componentId: from.id, pinId: fromPin },
      to: { componentId: to.id, pinId: toPin },
    });
  };
  return { project, circuit, add, wire };
}

function buildBiasedAnalogCircuitForKind(kind, customProps = {}) {
  const { project, circuit, add, wire } = makeAnalogFixture(`Audit ${kind}`);
  const gnd = add("A_GND", "GND");
  const dut = kind === "A_GND" ? gnd : add(kind, "DUT", customProps);

  const addVdc = (voltage, label = "VSRC") => {
    const src = add("A_VDC", label, { voltage });
    wire(src, "-", gnd, "1");
    return src;
  };
  const addLoadToGnd = (comp, pinId, resistance = 1000, label = "RL") => {
    const r = add("A_RESISTOR", label, { resistance });
    wire(comp, pinId, r, "1");
    wire(r, "2", gnd, "1");
    return r;
  };

  let evalOptions = { dtSeconds: 0.001, timeSeconds: 0.00025, advanceState: true };

  switch (kind) {
    case "A_GND": {
      const v = addVdc(5);
      addLoadToGnd(v, "+", 1000);
      break;
    }
    case "A_VDC":
    case "A_BATTERY":
    case "A_VAC":
    case "A_PULSE_VOLTAGE_SOURCE":
    case "A_PWM_SOURCE":
    case "A_IDC":
    case "A_SOLAR_CELL":
    case "A_THERMOCOUPLE":
    case "A_MICROPHONE":
    case "A_PIEZO": {
      wire(dut, "-", gnd, "1");
      addLoadToGnd(dut, "+", 1000);
      if (kind === "A_PIEZO") dut.props.forceNewton = 5;
      break;
    }
    case "A_FUNCTION_GEN": {
      wire(dut, "COM", gnd, "1");
      addLoadToGnd(dut, "+", 1000, "RLP");
      addLoadToGnd(dut, "-", 1000, "RLN");
      break;
    }
    case "A_RESISTOR":
    case "A_NTC":
    case "A_PTC":
    case "A_LDR":
    case "A_VARISTOR":
    case "A_TVS_DIODE":
    case "A_FUSE":
    case "A_CAPACITOR":
    case "A_VARIABLE_CAPACITOR":
    case "A_INDUCTOR":
    case "A_VARIABLE_INDUCTOR":
    case "A_CRYSTAL":
    case "A_FERRITE_BEAD":
    case "A_DIAC":
    case "A_LAMP":
    case "A_HEATER":
    case "A_SWITCH":
    case "A_REED_SWITCH":
    case "A_TILT_SWITCH":
    case "A_PUSH_BUTTON": {
      const v = addVdc(kind === "A_DIAC" ? 40 : 5);
      const rs = add("A_RESISTOR", "RS", { resistance: 100 });
      wire(v, "+", rs, "1");
      wire(rs, "2", dut, "1");
      wire(dut, "2", gnd, "1");
      if (kind === "A_SWITCH") dut.state.closed = true;
      if (kind === "A_REED_SWITCH") dut.props.magneticFieldMilliTesla = 20;
      if (kind === "A_TILT_SWITCH") dut.props.angleDeg = 45;
      if (kind === "A_PUSH_BUTTON") dut.state.pressed = true;
      break;
    }
    case "A_ELECTROLYTIC_CAPACITOR":
    case "A_BUZZER":
    case "A_SPEAKER":
    case "A_DC_MOTOR":
    case "A_SOLENOID":
    case "A_DC_FAN": {
      const v = addVdc(5);
      const rs = add("A_RESISTOR", "RS", { resistance: 10 });
      wire(v, "+", rs, "1");
      wire(rs, "2", dut, "+");
      wire(dut, "-", gnd, "1");
      break;
    }
    case "A_VOLTMETER":
    case "A_FREQUENCY_METER":
    case "A_MULTIMETER": {
      const v = addVdc(5);
      const r1 = add("A_RESISTOR", "R1", { resistance: 1000 });
      const r2 = add("A_RESISTOR", "R2", { resistance: 1000 });
      wire(v, "+", r1, "1");
      wire(r1, "2", r2, "1");
      wire(r2, "2", gnd, "1");
      wire(dut, "+", r1, "2");
      wire(dut, "-", gnd, "1");
      break;
    }
    case "A_AMMETER":
    case "A_CURRENT_PROBE": {
      const v = addVdc(5);
      wire(v, "+", dut, "+");
      addLoadToGnd(dut, "-", 1000);
      break;
    }
    case "A_VOLTAGE_PROBE": {
      const v = addVdc(5);
      const r1 = add("A_RESISTOR", "R1", { resistance: 1000 });
      const r2 = add("A_RESISTOR", "R2", { resistance: 1000 });
      wire(v, "+", r1, "1");
      wire(r1, "2", r2, "1");
      wire(r2, "2", gnd, "1");
      wire(dut, "1", r1, "2");
      break;
    }
    case "A_WATTMETER": {
      const v = addVdc(10);
      const rl = add("A_RESISTOR", "RL", { resistance: 100 });
      wire(v, "+", dut, "I+");
      wire(dut, "I-", rl, "1");
      wire(rl, "2", gnd, "1");
      wire(dut, "V+", rl, "1");
      wire(dut, "V-", gnd, "1");
      break;
    }
    case "A_BODE_PLOTTER": {
      const fg = add("A_FUNCTION_GEN", "XFG1", { frequency: 1000, amplitude: 5 });
      const r = add("A_RESISTOR", "R1", { resistance: 1000 });
      const c = add("A_CAPACITOR", "C1", { capacitance: 100e-9 });
      wire(fg, "COM", gnd, "1");
      wire(fg, "+", r, "1");
      wire(r, "2", c, "1");
      wire(c, "2", gnd, "1");
      wire(dut, "IN+", fg, "+");
      wire(dut, "IN-", gnd, "1");
      wire(dut, "OUT+", r, "2");
      wire(dut, "OUT-", gnd, "1");
      break;
    }
    case "A_OSCILLOSCOPE_2CH": {
      const v = addVdc(5);
      const r = add("A_RESISTOR", "R1", { resistance: 1000 });
      wire(v, "+", r, "1");
      wire(r, "2", gnd, "1");
      wire(dut, "A+", v, "+");
      wire(dut, "A-", gnd, "1");
      wire(dut, "B+", v, "+");
      wire(dut, "B-", gnd, "1");
      wire(dut, "EXT+", gnd, "1");
      wire(dut, "EXT-", gnd, "1");
      break;
    }
    case "A_ADUC_ADC_IN": {
      const v = addVdc(1.25);
      const r = add("A_RESISTOR", "R1", { resistance: 1000 });
      wire(v, "+", r, "1");
      wire(r, "2", gnd, "1");
      wire(dut, "AIN", v, "+");
      wire(dut, "GND", gnd, "1");
      break;
    }
    case "A_DIODE":
    case "A_LED":
    case "A_IR_LED":
    case "A_LASER_DIODE":
    case "A_SCHOTTKY_DIODE": {
      const v = addVdc(5);
      const rs = add("A_RESISTOR", "RS", { resistance: 330 });
      wire(v, "+", rs, "1");
      wire(rs, "2", dut, "A");
      wire(dut, "K", gnd, "1");
      break;
    }
    case "A_ZENER_DIODE":
    case "A_VARACTOR":
    case "A_PHOTODIODE": {
      const vz = Number(dut.props.zenerVoltage ?? 5.1);
      const v = addVdc(Math.max(12, vz * 1.6));
      const rs = add("A_RESISTOR", "RS", { resistance: 1000 });
      wire(v, "+", rs, "1");
      wire(rs, "2", dut, "K");
      wire(dut, "A", gnd, "1");
      if (kind === "A_PHOTODIODE") dut.props.illumination = 0.8;
      break;
    }
    case "A_POTENTIOMETER": {
      const v = addVdc(5);
      wire(v, "+", dut, "1");
      wire(dut, "2", gnd, "1");
      addLoadToGnd(dut, "W", 10_000);
      break;
    }
    case "A_RESISTOR_ARRAY4": {
      const v = addVdc(5);
      for (const idx of [1, 2, 3, 4]) {
        wire(v, "+", dut, `${idx}A`);
        wire(dut, `${idx}B`, gnd, "1");
      }
      break;
    }
    case "A_SPDT_SWITCH": {
      const v = addVdc(5);
      wire(v, "+", dut, "COM");
      addLoadToGnd(dut, "A", 1000, "RLA");
      addLoadToGnd(dut, "B", 1000, "RLB");
      break;
    }
    case "A_DPST_SWITCH": {
      dut.state.closed = true;
      const v = addVdc(5);
      wire(v, "+", dut, "1A");
      wire(v, "+", dut, "2A");
      addLoadToGnd(dut, "1B", 1000, "RL1");
      addLoadToGnd(dut, "2B", 1000, "RL2");
      break;
    }
    case "A_DPDT_SWITCH": {
      const v = addVdc(5);
      wire(v, "+", dut, "COM1");
      wire(v, "+", dut, "COM2");
      addLoadToGnd(dut, "A1", 1000, "RLA1");
      addLoadToGnd(dut, "B1", 1000, "RLB1");
      addLoadToGnd(dut, "A2", 1000, "RLA2");
      addLoadToGnd(dut, "B2", 1000, "RLB2");
      break;
    }
    case "A_ROTARY_SWITCH_1P4T": {
      const v = addVdc(5);
      wire(v, "+", dut, "COM");
      for (const idx of [1, 2, 3, 4]) {
        addLoadToGnd(dut, `T${idx}`, 1000, `RL${idx}`);
      }
      break;
    }
    case "A_BRIDGE_RECTIFIER": {
      const vac = add("A_VAC", "VAC1", { amplitude: 12, frequency: 50 });
      const rs = add("A_RESISTOR", "RS", { resistance: 2 });
      const rl = add("A_RESISTOR", "RL", { resistance: 1000 });
      wire(vac, "+", rs, "1");
      wire(rs, "2", dut, "AC1");
      wire(vac, "-", dut, "AC2");
      wire(dut, "-", gnd, "1");
      wire(dut, "+", rl, "1");
      wire(rl, "2", gnd, "1");
      evalOptions = { dtSeconds: 0.001, timeSeconds: 0.005, advanceState: true };
      break;
    }
    case "A_SCR": {
      const va = addVdc(12, "VA");
      const vg = addVdc(5, "VG");
      const rl = add("A_RESISTOR", "RL", { resistance: 220 });
      const rg = add("A_RESISTOR", "RG", { resistance: 1000 });
      wire(va, "+", rl, "1");
      wire(rl, "2", dut, "A");
      wire(dut, "K", gnd, "1");
      wire(vg, "+", rg, "1");
      wire(rg, "2", dut, "G");
      break;
    }
    case "A_TRIAC": {
      const va = addVdc(12, "VA");
      const vg = addVdc(5, "VG");
      const rl = add("A_RESISTOR", "RL", { resistance: 220 });
      const rg = add("A_RESISTOR", "RG", { resistance: 1000 });
      wire(va, "+", rl, "1");
      wire(rl, "2", dut, "MT2");
      wire(dut, "MT1", gnd, "1");
      wire(vg, "+", rg, "1");
      wire(rg, "2", dut, "G");
      break;
    }
    case "A_NPN":
    case "A_DARLINGTON_NPN": {
      const vcc = addVdc(12, "VCC");
      const vbb = addVdc(5, "VBB");
      const rc = add("A_RESISTOR", "RC", { resistance: 1000 });
      const rb = add("A_RESISTOR", "RB", { resistance: 22_000 });
      wire(vcc, "+", rc, "1");
      wire(rc, "2", dut, "C");
      wire(dut, "E", gnd, "1");
      wire(vbb, "+", rb, "1");
      wire(rb, "2", dut, "B");
      break;
    }
    case "A_PNP":
    case "A_DARLINGTON_PNP": {
      const vcc = addVdc(12, "VCC");
      const vbb = addVdc(5, "VBB");
      const rc = add("A_RESISTOR", "RC", { resistance: 1000 });
      const rb = add("A_RESISTOR", "RB", { resistance: 22_000 });
      wire(vcc, "+", dut, "E");
      wire(dut, "C", rc, "1");
      wire(rc, "2", gnd, "1");
      wire(vbb, "+", rb, "1");
      wire(rb, "2", dut, "B");
      break;
    }
    case "A_NMOS": {
      const vdd = addVdc(12, "VDD");
      const vgs = addVdc(8, "VGS");
      const rd = add("A_RESISTOR", "RD", { resistance: 470 });
      wire(vdd, "+", rd, "1");
      wire(rd, "2", dut, "D");
      wire(dut, "S", gnd, "1");
      wire(vgs, "+", dut, "G");
      break;
    }
    case "A_PMOS": {
      const vdd = addVdc(12, "VDD");
      const rd = add("A_RESISTOR", "RD", { resistance: 470 });
      wire(vdd, "+", dut, "S");
      wire(dut, "D", rd, "1");
      wire(rd, "2", gnd, "1");
      wire(dut, "G", gnd, "1");
      break;
    }
    case "A_IGBT_N": {
      const vcc = addVdc(24, "VCC");
      const vge = addVdc(10, "VGE");
      const rc = add("A_RESISTOR", "RC", { resistance: 100 });
      wire(vcc, "+", rc, "1");
      wire(rc, "2", dut, "C");
      wire(dut, "E", gnd, "1");
      wire(vge, "+", dut, "G");
      break;
    }
    case "A_NJFET": {
      const vdd = addVdc(12, "VDD");
      const rd = add("A_RESISTOR", "RD", { resistance: 1000 });
      wire(vdd, "+", rd, "1");
      wire(rd, "2", dut, "D");
      wire(dut, "S", gnd, "1");
      wire(dut, "G", gnd, "1");
      break;
    }
    case "A_PJFET": {
      const vdd = addVdc(12, "VDD");
      const rd = add("A_RESISTOR", "RD", { resistance: 1000 });
      wire(vdd, "+", dut, "S");
      wire(dut, "D", rd, "1");
      wire(rd, "2", gnd, "1");
      wire(vdd, "+", dut, "G");
      break;
    }
    case "A_PHOTOTRANSISTOR":
    case "A_PHOTO_DARLINGTON": {
      dut.props.illumination = 0.8;
      const vcc = addVdc(5, "VCC");
      const rc = add("A_RESISTOR", "RC", { resistance: 1000 });
      wire(vcc, "+", rc, "1");
      wire(rc, "2", dut, "C");
      wire(dut, "E", gnd, "1");
      break;
    }
    case "A_OPTOCOUPLER": {
      const vin = addVdc(5, "VIN");
      const vcc = addVdc(5, "VCC");
      const rled = add("A_RESISTOR", "RLED", { resistance: 330 });
      const rc = add("A_RESISTOR", "RC", { resistance: 1000 });
      wire(vin, "+", rled, "1");
      wire(rled, "2", dut, "LED_A");
      wire(dut, "LED_K", gnd, "1");
      wire(vcc, "+", rc, "1");
      wire(rc, "2", dut, "C");
      wire(dut, "E", gnd, "1");
      break;
    }
    case "A_TRANSFORMER": {
      const vac = add("A_VAC", "VAC1", { amplitude: 10, frequency: 50 });
      const rp = add("A_RESISTOR", "RP", { resistance: 2 });
      const rl = add("A_RESISTOR", "RL", { resistance: 1000 });
      wire(vac, "+", rp, "1");
      wire(rp, "2", dut, "P1");
      wire(dut, "P2", gnd, "1");
      wire(dut, "S1", rl, "1");
      wire(rl, "2", dut, "S2");
      wire(dut, "S2", gnd, "1");
      evalOptions = { dtSeconds: 0.001, timeSeconds: 0.005, advanceState: true };
      break;
    }
    case "A_OP_AMP": {
      const vp = addVdc(15, "VP");
      const vn = addVdc(-15, "VN");
      const vin = addVdc(1, "VIN");
      const r1 = add("A_RESISTOR", "R1", { resistance: 1000 });
      const r2 = add("A_RESISTOR", "R2", { resistance: 2000 });
      wire(vp, "+", dut, "V+");
      wire(vn, "+", dut, "V-");
      wire(vin, "+", dut, "IN+");
      wire(dut, "OUT", r2, "1");
      wire(r2, "2", dut, "IN-");
      wire(dut, "IN-", r1, "1");
      wire(r1, "2", gnd, "1");
      break;
    }
    case "A_COMPARATOR": {
      const vin = addVdc(3, "VIN");
      const vref = addVdc(2, "VREF");
      wire(vin, "+", dut, "IN+");
      wire(vref, "+", dut, "IN-");
      addLoadToGnd(dut, "OUT", 10_000);
      break;
    }
    case "A_INSTRUMENTATION_AMP": {
      const vp = addVdc(0.15, "VINP");
      const vn = addVdc(0.05, "VINN");
      wire(vp, "+", dut, "IN+");
      wire(vn, "+", dut, "IN-");
      wire(dut, "REF", gnd, "1");
      addLoadToGnd(dut, "OUT", 10_000);
      break;
    }
    case "A_SCHMITT_TRIGGER": {
      const vin = addVdc(3.5, "VIN");
      wire(vin, "+", dut, "IN");
      wire(dut, "GND", gnd, "1");
      addLoadToGnd(dut, "OUT", 10_000);
      break;
    }
    case "A_VCVS":
    case "A_VCCS": {
      const vin = addVdc(1.5, "VIN");
      wire(vin, "+", dut, "IN+");
      wire(dut, "IN-", gnd, "1");
      wire(dut, "OUT-", gnd, "1");
      addLoadToGnd(dut, "OUT+", 1000);
      break;
    }
    case "A_VREG_FIXED": {
      const vout = Number(dut.props.outputVoltage ?? 5);
      const drop = Number(dut.props.dropoutVoltage ?? 2);
      const vin = addVdc(Math.max(9, vout + drop + 3), "VIN");
      wire(vin, "+", dut, "IN");
      wire(dut, "GND", gnd, "1");
      addLoadToGnd(dut, "OUT", 220);
      break;
    }
    case "A_LM317": {
      const vin = addVdc(12, "VIN");
      const r1 = add("A_RESISTOR", "R1", { resistance: 240 });
      const r2 = add("A_RESISTOR", "R2", { resistance: 720 });
      wire(vin, "+", dut, "IN");
      wire(dut, "OUT", r1, "1");
      wire(r1, "2", dut, "ADJ");
      wire(dut, "ADJ", r2, "1");
      wire(r2, "2", gnd, "1");
      addLoadToGnd(dut, "OUT", 1000, "RL");
      break;
    }
    case "A_TIMER_555": {
      const vcc = addVdc(5, "VCC");
      const ra = add("A_RESISTOR", "RA", { resistance: 1000 });
      const rb = add("A_RESISTOR", "RB", { resistance: 2000 });
      const ct = add("A_CAPACITOR", "CT", { capacitance: 100e-9 });
      wire(vcc, "+", dut, "VCC");
      wire(vcc, "+", dut, "RESET");
      wire(dut, "GND", gnd, "1");
      wire(vcc, "+", ra, "1");
      wire(ra, "2", dut, "DISCH");
      wire(dut, "DISCH", rb, "1");
      wire(rb, "2", dut, "THRESH");
      wire(dut, "THRESH", dut, "TRIG");
      wire(dut, "THRESH", ct, "1");
      wire(ct, "2", gnd, "1");
      addLoadToGnd(dut, "OUT", 1000, "RL");
      break;
    }
    case "A_ANALOG_SWITCH": {
      const vctrl = addVdc(5, "VCTRL");
      const vsig = addVdc(3.3, "VSIG");
      wire(vctrl, "+", dut, "CTRL");
      wire(dut, "GND", gnd, "1");
      wire(vsig, "+", dut, "A");
      addLoadToGnd(dut, "B", 1000);
      break;
    }
    case "A_HALL_SENSOR":
    case "A_PRESSURE_SENSOR": {
      const vcc = addVdc(5, "VCC");
      wire(vcc, "+", dut, "VCC");
      wire(dut, "GND", gnd, "1");
      addLoadToGnd(dut, "OUT", 10_000);
      break;
    }
    case "A_CURRENT_SENSOR": {
      const vcc = addVdc(5, "VCC");
      const vpwr = addVdc(10, "VPWR");
      const rload = add("A_RESISTOR", "RLOAD", { resistance: 5 });
      wire(vcc, "+", dut, "VCC");
      wire(dut, "GND", gnd, "1");
      wire(vpwr, "+", dut, "IP+");
      wire(dut, "IP-", rload, "1");
      wire(rload, "2", gnd, "1");
      addLoadToGnd(dut, "OUT", 10_000, "ROUT");
      break;
    }
    case "A_DUAL_COLOR_LED": {
      const v = addVdc(5, "VCC");
      const rr = add("A_RESISTOR", "RR", { resistance: 220 });
      const rg = add("A_RESISTOR", "RG", { resistance: 220 });
      wire(v, "+", rr, "1");
      wire(rr, "2", dut, "R");
      wire(v, "+", rg, "1");
      wire(rg, "2", dut, "G");
      wire(dut, "K", gnd, "1");
      break;
    }
    case "A_RGB_LED": {
      const v = addVdc(5, "VCC");
      for (const ch of ["R", "G", "B"]) {
        const r = add("A_RESISTOR", `R_${ch}`, { resistance: 220 });
        wire(v, "+", r, "1");
        wire(r, "2", dut, ch);
      }
      wire(dut, "K", gnd, "1");
      break;
    }
    case "A_RELAY": {
      const vcoil = addVdc(9, "VCOIL");
      const vload = addVdc(5, "VLOAD");
      wire(vcoil, "+", dut, "COIL1");
      wire(dut, "COIL2", gnd, "1");
      wire(vload, "+", dut, "COM");
      addLoadToGnd(dut, "NO", 1000);
      break;
    }
    case "A_RELAY_SPDT": {
      const vcoil = addVdc(9, "VCOIL");
      const vload = addVdc(5, "VLOAD");
      wire(vcoil, "+", dut, "COIL1");
      wire(dut, "COIL2", gnd, "1");
      wire(vload, "+", dut, "COM");
      addLoadToGnd(dut, "NC", 1000, "RL_NC");
      addLoadToGnd(dut, "NO", 1000, "RL_NO");
      break;
    }
    case "A_DAC_8BIT": {
      const vhi = addVdc(5, "VHI");
      for (let bit = 0; bit < 8; bit += 1) {
        if (bit % 2 === 1) wire(vhi, "+", dut, `D${bit}`);
        else wire(dut, `D${bit}`, gnd, "1");
      }
      wire(dut, "GND", gnd, "1");
      addLoadToGnd(dut, "VOUT", 10_000);
      break;
    }
    case "A_ADC_8BIT": {
      const vin = addVdc(2.5, "VIN");
      wire(vin, "+", dut, "VIN");
      wire(dut, "GND", gnd, "1");
      for (let bit = 0; bit < 8; bit += 1) {
        addLoadToGnd(dut, `D${bit}`, 10_000, `RD${bit}`);
      }
      break;
    }
    case "A_BRIDGE_H": {
      const vcc = addVdc(12, "VCC");
      const vhi = addVdc(5, "VLOGIC");
      const rl = add("A_RESISTOR", "RMOT", { resistance: 24 });
      wire(vcc, "+", dut, "VCC");
      wire(dut, "GND", gnd, "1");
      wire(vhi, "+", dut, "IN1");
      wire(dut, "IN2", gnd, "1");
      wire(vhi, "+", dut, "EN");
      wire(dut, "OUT1", rl, "1");
      wire(rl, "2", dut, "OUT2");
      break;
    }
    default:
      assert.fail(`Unhandled analog kind in 100% audit harness: ${kind}`);
  }

  return { project, circuit, dut, evalOptions };
}

// ============================================================================
// SECTION 1: 100% Analog Component Model Audit (All 98 Analog Kinds)
// ============================================================================
{
  eq(ANALOG_COMPONENTS.length, 98, "exact 98 analog component definitions in ANALOG_COMPONENTS");
  const v17Meters = COMPONENT_LIBRARY.filter((item) => item.category === "Вимірювальні прилади");
  eq(v17Meters.length, 4, "preserve v17 'Вимірювальні прилади' exact length 4");

  const labInstruments = COMPONENT_LIBRARY.filter((item) => item.category === "Лабораторні прилади");
  eq(labInstruments.length, 7, "7 bench lab instruments (6 analog + LOGIC_ANALYZER_8CH)");

  for (const def of ANALOG_COMPONENTS) {
    const kind = def.kind;
    ok(isAnalogKind(kind), `${kind} is recognized as analog`);
    ok(getAnalogDefinition(kind) !== undefined, `${kind} has analog definition`);

    const { project, circuit, dut, evalOptions } = buildBiasedAnalogCircuitForKind(kind);
    const pins = getComponentPins(dut, project);
    ok(pins.length >= 1, `${kind} exposes at least 1 pin`);

    for (const rot of [0, 90, 180, 270]) {
      dut.rotation = rot;
      const bounds = getComponentBounds(dut, project);
      ok(bounds.width > 0 && bounds.height > 0, `${kind} bounds positive at ${rot}°`);
      for (const pin of pins) {
        const pos = getPinPosition(dut, pin.id, project);
        ok(Number.isFinite(pos.x) && Number.isFinite(pos.y), `${kind}:${pin.id} pin position finite at ${rot}°`);
      }
    }
    dut.rotation = 0;

    const structuralIssues = validateProject(project);
    eq(structuralIssues.length, 0, `${kind} test bench validates cleanly: ${structuralIssues.join("; ")}`);

    // Run 2 steps so stateful relays/switches/reactive components settle cleanly
    evaluateAnalogCircuit(project, circuit.id, evalOptions);
    const result = evaluateAnalogCircuit(project, circuit.id, {
      ...evalOptions,
      timeSeconds: (evalOptions.timeSeconds ?? 0.001) + (evalOptions.dtSeconds ?? 0.001),
    });

    eq(result.errors.length, 0, `${kind} evaluates with 0 solver errors (${result.errors.join("; ")})`);
    ok(result.converged, `${kind} MNA nonlinear solver converges`);

    for (const pin of pins) {
      const v = result.pinVoltages.get(`${dut.id}:${pin.id}`);
      ok(v !== undefined && Number.isFinite(v), `${kind}:${pin.id} voltage is finite (${v})`);
    }
    for (const [cid, cur] of result.componentCurrents.entries()) {
      ok(Number.isFinite(cur), `${kind} bench current on ${cid} is finite`);
    }
    for (const [cid, pwr] of result.componentPowers.entries()) {
      ok(Number.isFinite(pwr), `${kind} bench power on ${cid} is finite`);
    }
  }
}

// ============================================================================
// SECTION 2: 100% Digital Component Model Audit (All 40 Non-Analog Kinds)
// ============================================================================
{
  const digitalLibraryEntries = COMPONENT_LIBRARY.filter((item) => !isAnalogKind(item.kind));
  eq(digitalLibraryEntries.length, 37, "exact 37 digital entries in COMPONENT_LIBRARY");

  const allDigitalKinds = [
    ...digitalLibraryEntries.map((item) => item.kind),
    "PORT_IN",
    "PORT_OUT",
    "CUSTOM",
  ];
  eq(allDigitalKinds.length, 40, "40 total digital kinds including PORT_IN, PORT_OUT, CUSTOM");

  const board = new Board();
  const adapter = createBoardLogicAdapter(board);

  for (const kind of allDigitalKinds) {
    const project = createEmptyLogicProject(`Digital Audit ${kind}`);
    const rootId = project.rootCircuitId;
    const circuit = project.circuits[rootId];

    let comp;
    if (kind === "CUSTOM") {
      comp = createCustomChip(project, rootId, "SUB1", 2, 1, 160, 120);
      const sub = project.circuits[comp.subcircuitId];
      const andGate = createComponent("AND", 320, 140);
      sub.components.push(andGate);
      const pIns = sub.components.filter((c) => c.kind === "PORT_IN");
      const pOut = sub.components.find((c) => c.kind === "PORT_OUT");
      sub.wires.push(
        { id: "sw0", from: { componentId: pIns[0].id, pinId: "out" }, to: { componentId: andGate.id, pinId: "in0" } },
        { id: "sw1", from: { componentId: pIns[1].id, pinId: "out" }, to: { componentId: andGate.id, pinId: "in1" } },
        { id: "sw2", from: { componentId: andGate.id, pinId: "out" }, to: { componentId: pOut.id, pinId: "in" } },
      );
    } else {
      comp = createComponent(kind, 160, 120);
      circuit.components.push(comp);
    }

    const pins = getComponentPins(comp, project);
    ok(pins.length >= 1, `digital ${kind} exposes >= 1 pin`);

    for (const rot of [0, 90, 180, 270]) {
      comp.rotation = rot;
      for (const pin of pins) {
        const pos = getPinPosition(comp, pin.id, project);
        ok(Number.isFinite(pos.x) && Number.isFinite(pos.y), `digital ${kind}:${pin.id} finite at ${rot}°`);
      }
    }
    comp.rotation = 0;

    // Drive every input pin with a SWITCH = 1, and attach a PROBE to every output pin
    let drvIdx = 0;
    for (const pin of pins) {
      if (pin.direction === "input") {
        const sw = createComponent("SWITCH", 20, 40 + drvIdx * 36);
        sw.state.value = pin.id === "reset" || pin.id === "r" ? 0 : 1;
        circuit.components.push(sw);
        circuit.wires.push({
          id: `dw_in_${drvIdx}`,
          from: { componentId: sw.id, pinId: "out" },
          to: { componentId: comp.id, pinId: pin.id },
        });
        drvIdx += 1;
      } else if (pin.direction === "output") {
        const pr = createComponent("PROBE", 360, 40 + drvIdx * 36);
        circuit.components.push(pr);
        circuit.wires.push({
          id: `dw_out_${drvIdx}`,
          from: { componentId: comp.id, pinId: pin.id },
          to: { componentId: pr.id, pinId: "in" },
        });
        drvIdx += 1;
      }
    }

    const res = evaluateCircuit(project, rootId, adapter, { 0: 1 });
    eq(res.conflicts.size, 0, `digital ${kind} evaluates with 0 bus conflicts`);
    for (const pin of pins) {
      const val = res.pinValues.get(`${comp.id}:${pin.id}`);
      ok(val === 0 || val === 1 || val === "X" || val === "Z", `digital ${kind}:${pin.id} valid 4-state value (${val})`);
    }
  }
  adapter.releaseAll();
}

// ============================================================================
// SECTION 3: 100% Open Device Model Catalog Audit (All 224 Analog + 48 Digital)
// ============================================================================
{
  const stats = getCatalogStats();
  ok(stats.analogModelCount >= 220, `catalog has >= 220 analog models (got ${stats.analogModelCount})`);
  ok(stats.digitalIcCount >= 45, `catalog has >= 45 digital ICs (got ${stats.digitalIcCount})`);

  let auditedAnalogModels = 0;
  for (const [kind, models] of Object.entries(CATALOG_MODELS_BY_KIND)) {
    ok(models.length > 0, `catalog family ${kind} is non-empty`);
    const def = getAnalogDefinition(kind);
    ok(def && Array.isArray(def.models) && def.models.length >= models.length, `${kind} registered catalog models in analogCircuit`);

    for (const model of models) {
      ok(findCatalogModel(kind, model.id) !== undefined, `findCatalogModel(${kind}, ${model.id})`);
      const { project, circuit, dut, evalOptions } = buildBiasedAnalogCircuitForKind(kind, {
        ...model.parameters,
        model: model.id,
      });
      const res = evaluateAnalogCircuit(project, circuit.id, evalOptions);
      eq(res.errors.length, 0, `catalog model ${kind}/${model.id} has 0 solver errors`);
      ok(res.converged, `catalog model ${kind}/${model.id} converges`);
      for (const pin of getAnalogPins(kind, dut)) {
        const v = res.pinVoltages.get(`${dut.id}:${pin.id}`);
        ok(v !== undefined && Number.isFinite(v), `catalog ${kind}/${model.id} pin ${pin.id} finite`);
      }
      auditedAnalogModels += 1;
    }
  }
  eq(auditedAnalogModels, stats.analogModelCount, `audited 100% of all ${stats.analogModelCount} catalog analog models`);

  // Verify specific landmark semiconductor datasheet physics
  {
    // 1N5819 Schottky forward drop < 1N4148 Silicon forward drop at ~10 mA
    const runDiodeDrop = (kind, modelId) => {
      const m = findCatalogModel(kind, modelId);
      const { project, circuit, dut, evalOptions } = buildBiasedAnalogCircuitForKind(kind, { ...m.parameters, model: m.id });
      const res = evaluateAnalogCircuit(project, circuit.id, evalOptions);
      return (res.pinVoltages.get(`${dut.id}:A`) ?? 0) - (res.pinVoltages.get(`${dut.id}:K`) ?? 0);
    };
    const vfSilicon = runDiodeDrop("A_DIODE", "1N4148");
    const vfSchottky = runDiodeDrop("A_SCHOTTKY_DIODE", "1N5819");
    ok(vfSchottky > 0.15 && vfSchottky < vfSilicon - 0.12, `1N5819 Vf (${vfSchottky.toFixed(3)}V) < 1N4148 Vf (${vfSilicon.toFixed(3)}V)`);

    // 1N4733A 5.1V Zener clamps near ~5.1V under reverse bias
    const zenerModel = findCatalogModel("A_ZENER_DIODE", "1N4733A");
    const zBench = buildBiasedAnalogCircuitForKind("A_ZENER_DIODE", { ...zenerModel.parameters, model: "1N4733A" });
    const zRes = evaluateAnalogCircuit(zBench.project, zBench.circuit.id, zBench.evalOptions);
    const vzMeasured = zRes.pinVoltages.get(`${zBench.dut.id}:K`) ?? 0;
    near(vzMeasured, 5.1, 0.35, "1N4733A Zener breakdown regulation ~5.1 V");

    // AMS1117-3.3 regulates ~3.3V
    const ldoModel = findCatalogModel("A_VREG_FIXED", "AMS1117-3.3") ?? getCatalogModelsForKind("A_VREG_FIXED").find((m) => m.id.includes("3.3"));
    ok(Boolean(ldoModel), "3.3V LDO exists in catalog");
    const ldoBench = buildBiasedAnalogCircuitForKind("A_VREG_FIXED", { ...ldoModel.parameters, model: ldoModel.id });
    const ldoRes = evaluateAnalogCircuit(ldoBench.project, ldoBench.circuit.id, ldoBench.evalOptions);
    near(ldoRes.pinVoltages.get(`${ldoBench.dut.id}:OUT`) ?? 0, 3.3, 0.08, `${ldoModel.id} regulates 3.3 V`);
  }

  // Audit all 48 Digital IC catalog entries
  const digitalIcs = getDigitalIcCatalog();
  eq(digitalIcs.length, stats.digitalIcCount, "getDigitalIcCatalog matches stats count");
  for (const ic of digitalIcs) {
    const project = createEmptyLogicProject(`IC ${ic.partNumber}`);
    const circuit = project.circuits[project.rootCircuitId];
    const comp = createComponent(ic.baseKind, 100, 100);
    Object.assign(comp.props, ic.props);
    circuit.components.push(comp);
    const pins = getComponentPins(comp, project);
    ok(pins.length >= 2, `IC ${ic.partNumber} (${ic.baseKind}) has valid pins`);
    const evalRes = evaluateCircuit(project, circuit.id);
    eq(evalRes.conflicts.size, 0, `IC ${ic.partNumber} evaluates cleanly`);
  }

  // Verify catalog search queries
  ok(searchCatalogParts("2n2222").length >= 1, "searchCatalogParts finds 2N2222");
  ok(searchCatalogParts("74hc595").length >= 1, "searchCatalogParts finds 74HC595");
  ok(searchCatalogParts("lm358").length >= 1, "searchCatalogParts finds LM358");
  ok(searchCatalogParts("zener 5.1").length >= 1, "searchCatalogParts finds 5.1V Zener");
}

// ============================================================================
// SECTION 4: Deep Functional Physics Tests of New v25 Analog & Digital Elements
// ============================================================================
{
  // 4.1 Function Generator (A_FUNCTION_GEN): sine, square, triangle, sawtooth + complementary - output
  {
    const { project, circuit, add, wire } = makeAnalogFixture("XFG waveforms");
    const gnd = add("A_GND", "GND");
    const xfg = add("A_FUNCTION_GEN", "XFG1", { frequency: 1000, amplitude: 4, offset: 0, outputResistance: 0.001 });
    const rPos = add("A_RESISTOR", "RP", { resistance: 100_000 });
    const rNeg = add("A_RESISTOR", "RN", { resistance: 100_000 });
    wire(xfg, "COM", gnd, "1");
    wire(xfg, "+", rPos, "1");
    wire(rPos, "2", gnd, "1");
    wire(xfg, "-", rNeg, "1");
    wire(rNeg, "2", gnd, "1");

    xfg.props.waveform = "sine";
    let res = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.00025, dtSeconds: 0.00005 }); // 1/4 cycle = +peak
    near(res.pinVoltages.get(`${xfg.id}:+`) ?? 0, 4.0, 0.02, "XFG sine +peak at T/4");
    near(res.pinVoltages.get(`${xfg.id}:-`) ?? 0, -4.0, 0.02, "XFG sine inverted - output at T/4");

    xfg.props.waveform = "square";
    res = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.0001, dtSeconds: 0.00005 });
    near(res.pinVoltages.get(`${xfg.id}:+`) ?? 0, 4.0, 0.02, "XFG square high half");
    res = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.00075, dtSeconds: 0.00005 });
    near(res.pinVoltages.get(`${xfg.id}:+`) ?? 0, -4.0, 0.02, "XFG square low half");

    xfg.props.waveform = "triangle";
    res = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.0005, dtSeconds: 0.00005 });
    near(res.pinVoltages.get(`${xfg.id}:+`) ?? 0, 4.0, 0.05, "XFG triangle peak at T/2 (duty=0.5)");

    xfg.props.waveform = "sawtooth";
    res = evaluateAnalogCircuit(project, circuit.id, { timeSeconds: 0.00075, dtSeconds: 0.00005 });
    near(res.pinVoltages.get(`${xfg.id}:+`) ?? 0, 2.0, 0.05, "XFG sawtooth at 3T/4");
  }

  // 4.2 Multimeter (A_MULTIMETER): VDC, OHM, DB, and floatingWindows mode/coupling bridge ("A"+"DC", "V"+"AC")
  {
    // OHM mode on isolated 4.7 kΩ resistor
    const { project, circuit, add, wire } = makeAnalogFixture("XMM Ohm");
    const gnd = add("A_GND", "GND");
    const r = add("A_RESISTOR", "R1", { resistance: 4700 });
    const xmm = add("A_MULTIMETER", "XMM1", { mode: "Ohm", coupling: "DC", testCurrent: 0.001 });
    wire(xmm, "+", r, "1");
    wire(r, "2", gnd, "1");
    wire(xmm, "-", gnd, "1");
    const res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    eq(res.errors.length, 0, "XMM Ohm mode has 0 errors");
    near(Number(xmm.state.displayValue), 4700, 5, "XMM Ohm mode measures 4.7 kΩ via UI 'Ohm' mode string");

    // Current mode via UI props { mode: "A", coupling: "DC" }
    const f2 = makeAnalogFixture("XMM Amp");
    const g2 = f2.add("A_GND", "GND");
    const v2 = f2.add("A_VDC", "V1", { voltage: 5 });
    const m2 = f2.add("A_MULTIMETER", "XMM2", { mode: "A", coupling: "DC", shuntResistance: 0.01 });
    const rl2 = f2.add("A_RESISTOR", "RL", { resistance: 1000 });
    f2.wire(v2, "-", g2, "1");
    f2.wire(v2, "+", m2, "+");
    f2.wire(m2, "-", rl2, "1");
    f2.wire(rl2, "2", g2, "1");
    evaluateAnalogCircuit(f2.project, f2.circuit.id, { advanceState: true });
    near(Number(m2.state.displayValue), 0.005, 1e-4, "XMM IDC mode measures 5 mA via {mode:'A', coupling:'DC'}");
  }

  // 4.3 Wattmeter (A_WATTMETER): 10 V across 50 Ω -> P = 2.0 W, PF = 1.0
  {
    const { project, circuit, add, wire } = makeAnalogFixture("Wattmeter");
    const gnd = add("A_GND", "GND");
    const v = add("A_VDC", "V1", { voltage: 10 });
    const xwm = add("A_WATTMETER", "XWM1");
    const rl = add("A_RESISTOR", "RL", { resistance: 50 });
    wire(v, "-", gnd, "1");
    wire(v, "+", xwm, "I+");
    wire(xwm, "I-", rl, "1");
    wire(rl, "2", gnd, "1");
    wire(xwm, "V+", rl, "1");
    wire(xwm, "V-", gnd, "1");
    evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    near(Number(xwm.state.powerW), 2.0, 0.01, "Wattmeter measures 2.0 W on 10V / 50Ω");
    near(Number(xwm.state.powerFactor), 1.0, 0.01, "Wattmeter PF = 1.0 on resistive load");
  }

  // 4.4 VCVS, VCCS, Instrumentation Amp, Schmitt Trigger Hysteresis
  {
    // Instrumentation Amp: V(OUT) = V(REF) + G * (V(IN+) - V(IN-)) = 1.0 + 10*(0.30 - 0.10) = 3.0 V
    const { project, circuit, add, wire } = makeAnalogFixture("INA");
    const gnd = add("A_GND", "GND");
    const vp = add("A_VDC", "VP", { voltage: 0.3 });
    const vn = add("A_VDC", "VN", { voltage: 0.1 });
    const vref = add("A_VDC", "VREF", { voltage: 1.0 });
    const ina = add("A_INSTRUMENTATION_AMP", "INA1", { gain: 10, outputResistance: 0.01 });
    const rl = add("A_RESISTOR", "RL", { resistance: 100_000 });
    wire(vp, "-", gnd, "1");
    wire(vn, "-", gnd, "1");
    wire(vref, "-", gnd, "1");
    wire(vp, "+", ina, "IN+");
    wire(vn, "+", ina, "IN-");
    wire(vref, "+", ina, "REF");
    wire(ina, "OUT", rl, "1");
    wire(rl, "2", gnd, "1");
    const res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    near(res.pinVoltages.get(`${ina.id}:OUT`) ?? 0, 3.0, 0.02, "Instrumentation Amp Vout = Vref + G*(Vin+ - Vin-)");

    // Schmitt Trigger hysteresis memory between 1.5V and 3.0V
    const fs = makeAnalogFixture("Schmitt");
    const gs = fs.add("A_GND", "GND");
    const vs = fs.add("A_VDC", "VIN", { voltage: 1.0 });
    const st = fs.add("A_SCHMITT_TRIGGER", "ST1", { lowerThreshold: 1.5, upperThreshold: 3.0, vHigh: 5, vLow: 0, outputResistance: 1 });
    const rls = fs.add("A_RESISTOR", "RL", { resistance: 100_000 });
    fs.wire(vs, "-", gs, "1");
    fs.wire(vs, "+", st, "IN");
    fs.wire(st, "GND", gs, "1");
    fs.wire(st, "OUT", rls, "1");
    fs.wire(rls, "2", gs, "1");

    let sr = evaluateAnalogCircuit(fs.project, fs.circuit.id, { advanceState: true });
    near(sr.pinVoltages.get(`${st.id}:OUT`) ?? 0, 0, 0.02, "Schmitt low at 1.0 V");
    vs.props.voltage = 2.2; // inside hysteresis band -> stays LOW
    sr = evaluateAnalogCircuit(fs.project, fs.circuit.id, { advanceState: true });
    near(sr.pinVoltages.get(`${st.id}:OUT`) ?? 0, 0, 0.02, "Schmitt holds LOW at 2.2 V rising");
    vs.props.voltage = 3.4; // above upper threshold -> goes HIGH
    sr = evaluateAnalogCircuit(fs.project, fs.circuit.id, { advanceState: true });
    near(sr.pinVoltages.get(`${st.id}:OUT`) ?? 0, 5.0, 0.02, "Schmitt switches HIGH at 3.4 V");
    vs.props.voltage = 2.2; // inside hysteresis band -> holds HIGH
    sr = evaluateAnalogCircuit(fs.project, fs.circuit.id, { advanceState: true });
    near(sr.pinVoltages.get(`${st.id}:OUT`) ?? 0, 5.0, 0.02, "Schmitt holds HIGH at 2.2 V falling");
    vs.props.voltage = 1.1; // below lower threshold -> drops LOW
    sr = evaluateAnalogCircuit(fs.project, fs.circuit.id, { advanceState: true });
    near(sr.pinVoltages.get(`${st.id}:OUT`) ?? 0, 0, 0.02, "Schmitt switches LOW at 1.1 V");
  }

  // 4.5 Mixed 8-Bit DAC -> 8-Bit Flash ADC Loopback (codes 0, 64, 128, 192, 255)
  {
    const project = createEmptyLogicProject("DAC-ADC Loopback");
    const circuit = project.circuits[project.rootCircuitId];
    const gnd = createComponent("A_GND", 40, 260);
    const dac = createComponent("A_DAC_8BIT", 220, 60);
    dac.props.vref = 5.0;
    dac.props.outputResistance = 1;
    const adc = createComponent("A_ADC_8BIT", 420, 60);
    adc.props.vref = 5.0;
    circuit.components.push(gnd, dac, adc);

    const switches = [];
    const probes = [];
    for (let bit = 0; bit < 8; bit += 1) {
      const sw = createComponent("SWITCH", 40, 30 + bit * 28);
      const pr = createComponent("PROBE", 620, 30 + bit * 28);
      switches.push(sw);
      probes.push(pr);
      circuit.components.push(sw, pr);
      circuit.wires.push(
        { id: `w_d_${bit}`, from: { componentId: sw.id, pinId: "out" }, to: { componentId: dac.id, pinId: `D${bit}` } },
        { id: `w_q_${bit}`, from: { componentId: adc.id, pinId: `D${bit}` }, to: { componentId: pr.id, pinId: "in" } },
      );
    }
    circuit.wires.push(
      { id: "w_dac_gnd", from: { componentId: dac.id, pinId: "GND" }, to: { componentId: gnd.id, pinId: "1" } },
      { id: "w_adc_gnd", from: { componentId: adc.id, pinId: "GND" }, to: { componentId: gnd.id, pinId: "1" } },
      { id: "w_vout_vin", from: { componentId: dac.id, pinId: "VOUT" }, to: { componentId: adc.id, pinId: "VIN" } },
    );

    for (const code of [0, 64, 128, 192, 255]) {
      for (let bit = 0; bit < 8; bit += 1) {
        switches[bit].state.value = (code >>> bit) & 1;
      }
      const mRes = evaluateMixedPass(project, circuit.id, undefined, { advanceState: true, dtSeconds: 0.001 });
      const expectedV = (code / 255) * 5.0;
      near(mRes.analogPinVoltages?.get(`${dac.id}:VOUT`) ?? NaN, expectedV, 0.02, `DAC VOUT for code ${code}`);
      let recovered = 0;
      for (let bit = 0; bit < 8; bit += 1) {
        if (mRes.pinValues.get(`${probes[bit].id}:in`) === 1) recovered |= 1 << bit;
      }
      ok(Math.abs(recovered - code) <= 1, `ADC recovered code ${recovered} matches ${code} (±1 LSB)`);
    }
  }

  // 4.6 H-Bridge Motor Driver (A_BRIDGE_H): FWD, REV, BRAKE, COAST
  {
    const { project, circuit, add, wire } = makeAnalogFixture("H-Bridge");
    const gnd = add("A_GND", "GND");
    const vcc = add("A_VDC", "VCC", { voltage: 12 });
    const vin1 = add("A_VDC", "VIN1", { voltage: 5 });
    const vin2 = add("A_VDC", "VIN2", { voltage: 0 });
    const ven = add("A_VDC", "VEN", { voltage: 5 });
    const drv = add("A_BRIDGE_H", "DRV1", { vDrop: 0.5, onResistance: 0.5 });
    const load = add("A_RESISTOR", "RL", { resistance: 20 });
    for (const s of [vcc, vin1, vin2, ven]) wire(s, "-", gnd, "1");
    wire(vcc, "+", drv, "VCC");
    wire(drv, "GND", gnd, "1");
    wire(vin1, "+", drv, "IN1");
    wire(vin2, "+", drv, "IN2");
    wire(ven, "+", drv, "EN");
    wire(drv, "OUT1", load, "1");
    wire(load, "2", drv, "OUT2");

    // FWD: IN1=1, IN2=0, EN=1 -> V(OUT1) > V(OUT2)
    let res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    const vDiffFwd = (res.pinVoltages.get(`${drv.id}:OUT1`) ?? 0) - (res.pinVoltages.get(`${drv.id}:OUT2`) ?? 0);
    ok(vDiffFwd > 9.5, `H-Bridge FWD drives positive differential voltage (${vDiffFwd.toFixed(2)}V)`);

    // REV: IN1=0, IN2=1, EN=1 -> V(OUT1) < V(OUT2)
    vin1.props.voltage = 0;
    vin2.props.voltage = 5;
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    const vDiffRev = (res.pinVoltages.get(`${drv.id}:OUT1`) ?? 0) - (res.pinVoltages.get(`${drv.id}:OUT2`) ?? 0);
    ok(vDiffRev < -9.5, `H-Bridge REV drives negative differential voltage (${vDiffRev.toFixed(2)}V)`);

    // BRAKE: IN1=0, IN2=0, EN=1 -> both near 0V
    vin2.props.voltage = 0;
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    near((res.pinVoltages.get(`${drv.id}:OUT1`) ?? 0) - (res.pinVoltages.get(`${drv.id}:OUT2`) ?? 0), 0, 0.05, "H-Bridge BRAKE shorts differential to ~0V");

    // COAST: EN=0 -> near zero current
    ven.props.voltage = 0;
    vin1.props.voltage = 5;
    res = evaluateAnalogCircuit(project, circuit.id, { advanceState: true });
    ok(Math.abs(res.componentCurrents.get(load.id) ?? 0) < 1e-4, "H-Bridge COAST high-Z blocks load current");
  }

  // 4.7 New Digital ICs: SHIFT_REG8 (0xA5), JK_FF, T_FF, SR_LATCH, COMPARATOR_4BIT, ADDER_4BIT, BCD_TO_7SEG, LOGIC_ANALYZER_8CH
  {
    // SHIFT_REG8 + LOGIC_ANALYZER_8CH: clock in 0xA5 (10100101) MSB-first so Q0=1,Q1=0,Q2=1,Q3=0,Q4=0,Q5=1,Q6=0,Q7=1
    const project = createEmptyLogicProject("ShiftReg + XLA");
    const cid = project.rootCircuitId;
    const circuit = project.circuits[cid];
    const ser = createComponent("SWITCH", 20, 40);
    const clk = createComponent("SWITCH", 20, 100);
    const rst = createComponent("SWITCH", 20, 160);
    const sr = createComponent("SHIFT_REG8", 180, 40);
    const xla = createComponent("LOGIC_ANALYZER_8CH", 380, 40);
    circuit.components.push(ser, clk, rst, sr, xla);
    circuit.wires.push(
      { id: "sr_s", from: { componentId: ser.id, pinId: "out" }, to: { componentId: sr.id, pinId: "ser" } },
      { id: "sr_c", from: { componentId: clk.id, pinId: "out" }, to: { componentId: sr.id, pinId: "clk" } },
      { id: "sr_r", from: { componentId: rst.id, pinId: "out" }, to: { componentId: sr.id, pinId: "reset" } },
      { id: "xla_t", from: { componentId: clk.id, pinId: "out" }, to: { componentId: xla.id, pinId: "trig" } },
    );
    for (let i = 0; i < 8; i += 1) {
      circuit.wires.push({
        id: `xla_d${i}`,
        from: { componentId: sr.id, pinId: `q${i}` },
        to: { componentId: xla.id, pinId: `d${i}` },
      });
    }

    // Reset first
    rst.state.value = 1;
    clk.state.value = 0;
    stepLogicProject(project, cid);
    rst.state.value = 0;
    stepLogicProject(project, cid);

    const pattern = 0xa5;
    for (let step = 7; step >= 0; step -= 1) {
      ser.state.value = (pattern >>> step) & 1;
      clk.state.value = 0;
      stepLogicProject(project, cid);
      clk.state.value = 1;
      stepLogicProject(project, cid);
    }
    const finalEval = evaluateCircuit(project, cid);
    let readBack = 0;
    for (let i = 0; i < 8; i += 1) {
      if (finalEval.pinValues.get(`${sr.id}:q${i}`) === 1) readBack |= 1 << i;
    }
    eq(readBack, pattern, "SHIFT_REG8 shifts 8-bit serial byte 0xA5 accurately onto Q0..Q7");

    // ADDER_4BIT + COMPARATOR_4BIT: 9 + 7 + 1 = 17 (S = 1, Cout = 1), 9 > 7 -> gt=1, eq=0, lt=0
    const p2 = createEmptyLogicProject("Adder + Comparator");
    const c2 = p2.circuits[p2.rootCircuitId];
    const adder = createComponent("ADDER_4BIT", 200, 40);
    const cmp = createComponent("COMPARATOR_4BIT", 200, 320);
    const cin = createComponent("SWITCH", 20, 260);
    cin.state.value = 1;
    c2.components.push(adder, cmp, cin);
    c2.wires.push({ id: "w_cin", from: { componentId: cin.id, pinId: "out" }, to: { componentId: adder.id, pinId: "cin" } });
    const aVal = 9;
    const bVal = 7;
    for (let i = 0; i < 4; i += 1) {
      const sa = createComponent("SWITCH", 20, 20 + i * 28);
      const sb = createComponent("SWITCH", 20, 140 + i * 28);
      sa.state.value = (aVal >>> i) & 1;
      sb.state.value = (bVal >>> i) & 1;
      c2.components.push(sa, sb);
      c2.wires.push(
        { id: `wa_${i}`, from: { componentId: sa.id, pinId: "out" }, to: { componentId: adder.id, pinId: `a${i}` } },
        { id: `wb_${i}`, from: { componentId: sb.id, pinId: "out" }, to: { componentId: adder.id, pinId: `b${i}` } },
        { id: `ca_${i}`, from: { componentId: sa.id, pinId: "out" }, to: { componentId: cmp.id, pinId: `a${i}` } },
        { id: `cb_${i}`, from: { componentId: sb.id, pinId: "out" }, to: { componentId: cmp.id, pinId: `b${i}` } },
      );
    }
    const r2 = evaluateCircuit(p2, p2.rootCircuitId);
    const sum4 =
      (Number(r2.pinValues.get(`${adder.id}:s0`)) << 0) |
      (Number(r2.pinValues.get(`${adder.id}:s1`)) << 1) |
      (Number(r2.pinValues.get(`${adder.id}:s2`)) << 2) |
      (Number(r2.pinValues.get(`${adder.id}:s3`)) << 3) |
      (Number(r2.pinValues.get(`${adder.id}:cout`)) << 4);
    eq(sum4, 17, "ADDER_4BIT computes 9 + 7 + 1 = 17 (S=1, Co=1)");
    eq(r2.pinValues.get(`${cmp.id}:gt`), 1, "COMPARATOR_4BIT 9 > 7 -> gt = 1");
    eq(r2.pinValues.get(`${cmp.id}:eq`), 0, "COMPARATOR_4BIT 9 > 7 -> eq = 0");
    eq(r2.pinValues.get(`${cmp.id}:lt`), 0, "COMPARATOR_4BIT 9 > 7 -> lt = 0");

    // BCD_TO_7SEG: digit 8 lights all 7 segments a..g, digit 1 lights b & c only
    const p3 = createEmptyLogicProject("BCD7Seg");
    const c3 = p3.circuits[p3.rootCircuitId];
    const dec = createComponent("BCD_TO_7SEG", 180, 40);
    const ltSw = createComponent("CONST0", 20, 200);
    const blSw = createComponent("CONST0", 20, 240);
    const bSw = [0, 1, 2, 3].map((i) => createComponent("SWITCH", 20, 20 + i * 36));
    c3.components.push(dec, ltSw, blSw, ...bSw);
    bSw.forEach((sw, i) => {
      c3.wires.push({ id: `b_${i}`, from: { componentId: sw.id, pinId: "out" }, to: { componentId: dec.id, pinId: `b${i}` } });
    });
    c3.wires.push(
      { id: "lt_hi", from: { componentId: ltSw.id, pinId: "out" }, to: { componentId: dec.id, pinId: "lt" } },
      { id: "bl_hi", from: { componentId: blSw.id, pinId: "out" }, to: { componentId: dec.id, pinId: "bl" } },
    );
    const setBcd = (digit) => {
      bSw.forEach((sw, i) => { sw.state.value = (digit >>> i) & 1; });
      return evaluateCircuit(p3, p3.rootCircuitId);
    };
    const rDigit8 = setBcd(8);
    for (const seg of ["a", "b", "c", "d", "e", "f", "g"]) {
      eq(rDigit8.pinValues.get(`${dec.id}:${seg}`), 1, `BCD_TO_7SEG digit 8 lights segment ${seg}`);
    }
    const rDigit1 = setBcd(1);
    eq(rDigit1.pinValues.get(`${dec.id}:b`), 1, "BCD_TO_7SEG digit 1 lights b");
    eq(rDigit1.pinValues.get(`${dec.id}:c`), 1, "BCD_TO_7SEG digit 1 lights c");
    eq(rDigit1.pinValues.get(`${dec.id}:a`), 0, "BCD_TO_7SEG digit 1 turns off a");
  }
}

// ============================================================================
// SECTION 5: Trapezoidal LC Oscillation & Audited Legacy Model Fixes
// ============================================================================
{
  // 5.1 Trapezoidal vs Backward-Euler on Lossless Parallel LC Tank (L = 10 mH, C = 1 µF, V0 = 5 V, f0 ≈ 1591.55 Hz)
  const runLcTank = (integrationMethod) => {
    const { project, circuit, add, wire } = makeAnalogFixture(`LC ${integrationMethod}`);
    const gnd = add("A_GND", "GND");
    const c = add("A_CAPACITOR", "C1", { capacitance: 1e-6, initialVoltage: 5 });
    const l = add("A_INDUCTOR", "L1", { inductance: 10e-3, initialCurrent: 0 });
    c.state.previousVoltage = 5;
    l.state.previousCurrent = 0;
    wire(c, "1", l, "1");
    wire(c, "2", gnd, "1");
    wire(l, "2", gnd, "1");

    const dt = 5e-6; // ~125 steps per cycle
    let peakAfter4Cycles = 0;
    for (let step = 1; step <= 600; step += 1) {
      const res = evaluateAnalogCircuit(project, circuit.id, {
        dtSeconds: dt,
        timeSeconds: step * dt,
        advanceState: true,
        integrationMethod,
      });
      if (step >= 450) {
        peakAfter4Cycles = Math.max(peakAfter4Cycles, Math.abs(res.pinVoltages.get(`${c.id}:1`) ?? 0));
      }
    }
    return peakAfter4Cycles;
  };

  const trapPeak = runLcTank("trapezoidal");
  const eulerPeak = runLcTank("backward-euler");
  ok(trapPeak > 4.85, `Trapezoidal LC tank preserves oscillation amplitude (${trapPeak.toFixed(3)} V vs 5.0 V initial)`);
  ok(trapPeak > eulerPeak + 0.5, `Trapezoidal (${trapPeak.toFixed(2)}V) avoids Backward-Euler numerical damping (${eulerPeak.toFixed(2)}V)`);

  // 5.2 Audited LM317 Regulator: Vin=12V, R1=240Ω, R2=720Ω -> Vout = 1.25*(1 + 720/240) + 50µA*720 = 5.036 V
  {
    const { project, circuit, dut, evalOptions } = buildBiasedAnalogCircuitForKind("A_LM317");
    const res = evaluateAnalogCircuit(project, circuit.id, evalOptions);
    near(res.pinVoltages.get(`${dut.id}:OUT`) ?? 0, 5.036, 0.08, "LM317 regulates to ~5.036 V without ADJ KCL leak");
  }

  // 5.3 Audited 555 Timer: immediate RESET pin low forces OUT near outputLowVoltage
  {
    const { project, circuit, dut, evalOptions } = buildBiasedAnalogCircuitForKind("A_TIMER_555");
    dut.state.outputHigh = true;
    // Rewire RESET from VCC to GND
    const gnd = circuit.components.find((c) => c.kind === "A_GND");
    circuit.wires = circuit.wires.filter((w) => !(w.to.componentId === dut.id && w.to.pinId === "RESET"));
    circuit.wires.push({ id: "w_rst_low", from: { componentId: dut.id, pinId: "RESET" }, to: { componentId: gnd.id, pinId: "1" } });
    const res = evaluateAnalogCircuit(project, circuit.id, evalOptions);
    ok((res.pinVoltages.get(`${dut.id}:OUT`) ?? 5) < 0.5, "555 Timer immediate RESET forces OUT low");
  }
}

// ============================================================================
// SECTION 6: AC Small-Signal Bode Sweep, DC Sweep, DC OP, Netlist & BOM
// ============================================================================
{
  // 6.1 RC Low-Pass Filter Bode Sweep: R = 1 kΩ, C = 100 nF -> fc = 1 / (2*pi*1000*100e-9) = 1591.55 Hz
  {
    const { project, circuit, add, wire } = makeAnalogFixture("RC Bode");
    const gnd = add("A_GND", "GND");
    const xfg = add("A_FUNCTION_GEN", "XFG1", { frequency: 1000, amplitude: 1, outputResistance: 0.001 });
    const r = add("A_RESISTOR", "R1", { resistance: 1000 });
    const c = add("A_CAPACITOR", "C1", { capacitance: 100e-9 });
    const xbp = add("A_BODE_PLOTTER", "XBP1", { startFreqHz: 10, stopFreqHz: 100_000, pointsPerDecade: 40 });
    wire(xfg, "COM", gnd, "1");
    wire(xfg, "+", r, "1");
    wire(r, "2", c, "1");
    wire(c, "2", gnd, "1");
    wire(xbp, "IN+", xfg, "+");
    wire(xbp, "IN-", gnd, "1");
    wire(xbp, "OUT+", r, "2");
    wire(xbp, "OUT-", gnd, "1");

    const bode = runAcFrequencySweep(project, circuit.id, {
      bodePlotterId: xbp.id,
      startHz: 10,
      stopHz: 100_000,
      pointsPerDecade: 40,
    });
    ok(bode.ok, `RC LPF Bode sweep succeeds (${bode.error ?? ""})`);
    eq(bode.cutoffType, "lowpass", "RC LPF detected as lowpass");
    near(bode.dcGainDb ?? NaN, 0, 0.05, "RC LPF passband gain ~0 dB");
    near(bode.cutoff3dBHz ?? NaN, 1591.55, 25, "RC LPF -3 dB cutoff frequency ~1591.55 Hz");

    const bodeCsv = exportBodeCsv(bode);
    ok(bodeCsv.includes("Frequency (Hz)") && bodeCsv.split("\n").length > 50, "exportBodeCsv produces valid CSV table");
  }

  // 6.2 Non-inverting Op-Amp Gain x3 (+9.54 dB) Bode Sweep + GBW rolloff
  {
    const { project, circuit, dut } = buildBiasedAnalogCircuitForKind("A_OP_AMP", { gain: 100_000, gbwHz: 1_000_000 });
    const vin = circuit.components.find((c) => c.label === "VIN");
    const bode = runAcFrequencySweep(project, circuit.id, {
      sourceComponentId: vin.id,
      outputPinKey: `${dut.id}:OUT`,
      startHz: 10,
      stopHz: 10_000_000,
      pointsPerDecade: 25,
    });
    ok(bode.ok, "Op-Amp x3 Bode sweep succeeds");
    near(bode.points[0].magDb, 20 * Math.log10(3), 0.12, "Non-inverting Op-Amp low-freq AC gain = +9.54 dB (x3)");
  }

  // 6.3 DC Parameter Sweep (1N4148 Diode I-V Curve Tracer) + Non-mutation + DC OP + Netlist + BOM
  {
    const { project, circuit, add, wire } = makeAnalogFixture("Diode IV Sweep");
    const gnd = add("A_GND", "GND");
    const vs = add("A_VDC", "V1", { voltage: 3.3 });
    const r = add("A_RESISTOR", "R1", { resistance: 220 });
    const d = add("A_DIODE", "D1", { model: "1N4148" });
    wire(vs, "-", gnd, "1");
    wire(vs, "+", r, "1");
    wire(r, "2", d, "A");
    wire(d, "K", gnd, "1");

    ok(listSweepableSources(circuit).some((s) => s.componentId === vs.id), "listSweepableSources includes V1");
    ok(listMeasurableTargets(circuit).some((t) => t.componentId === d.id), "listMeasurableTargets includes D1");

    const sweep = runDcSweep(project, circuit.id, {
      sourceComponentId: vs.id,
      parameterKey: "voltage",
      startValue: 0,
      stopValue: 5,
      steps: 26,
      targetComponentId: d.id,
      targetMetric: "current",
    });
    ok(sweep.ok, "Diode DC sweep succeeds");
    eq(sweep.points.length, 26, "DC sweep returns 26 points");
    eq(vs.props.voltage, 3.3, "runDcSweep NEVER mutates live schematic V1.props.voltage");
    for (let i = 1; i < sweep.points.length; i += 1) {
      ok(sweep.points[i].y >= sweep.points[i - 1].y - 1e-9, "Diode forward I-V curve is monotonically non-decreasing");
    }
    ok(sweep.maxY > 0.015, "Diode conducts >15 mA at 5V through 220Ω");
    ok(exportSweepCsv(sweep).includes("Converged"), "exportSweepCsv includes header and rows");

    const dcOp = computeDcOperatingPoint(project, circuit.id);
    ok(dcOp.ok && dcOp.converged, "computeDcOperatingPoint converges");
    ok(dcOp.nodes.length >= 3, "computeDcOperatingPoint extracts GND + circuit nets");

    const bom = buildBomRows(project, circuit.id);
    eq(bom.length, 3, "buildBomRows groups V1, R1, D1 (excluding GND)");
    ok(exportBomCsv(project, circuit.id).includes("1N4148"), "exportBomCsv includes 1N4148 model");
    const netlist = exportNetlistText(project, circuit.id);
    ok(netlist.includes("1N4148") && netlist.includes(".OP") && netlist.includes(".END"), "exportNetlistText generates SPICE netlist");
  }
}

// ============================================================================
// SECTION 7: All 12 Curated Multisim CIRCUIT_EXAMPLES End-to-End Validation
// ============================================================================
{
  eq(CIRCUIT_EXAMPLES.length, 12, "CIRCUIT_EXAMPLES expanded to 12 curated Multisim examples");
  const seenIds = new Set();

  for (const ex of CIRCUIT_EXAMPLES) {
    ok(!seenIds.has(ex.id), `unique example id: ${ex.id}`);
    seenIds.add(ex.id);
    ok(ex.title.trim().length > 3 && ex.summary.trim().length > 10, `example ${ex.id} has Ukrainian title & summary`);

    const project = ex.build();
    ok(project !== null, `example ${ex.id} build() returns project`);
    eq(validateProject(project).length, 0, `example ${ex.id} passes validateProject`);

    // Round-trip JSON v2 serialization
    const json = JSON.stringify(sanitizeProjectForExport(project));
    const parsed = parseProjectJsonText(json);
    ok(parsed.project !== null && parsed.migrated === false && parsed.errors.length === 0, `example ${ex.id} round-trips cleanly as v2 JSON`);

    // Evaluate mixed-signal simulation for several steps
    const board = new Board();
    const adapter = createBoardLogicAdapter(board);
    for (let step = 0; step < 4; step += 1) {
      stepLogicProject(parsed.project, parsed.project.rootCircuitId, adapter);
      const evalRes = evaluateMixedPass(parsed.project, parsed.project.rootCircuitId, adapter, {
        dtSeconds: 0.002,
        timeSeconds: step * 0.002,
        advanceState: true,
      });
      eq(evalRes.conflicts.size, 0, `example ${ex.id} has 0 digital conflicts at step ${step}`);
      eq((evalRes.analogErrors ?? []).length, 0, `example ${ex.id} has 0 analog errors at step ${step}`);
      ok(evalRes.analogConverged !== false, `example ${ex.id} converges at step ${step}`);
    }
    adapter.releaseAll();

    // If example contains a Bode Plotter, verify AC sweep works out-of-the-box!
    const rootCircuit = parsed.project.circuits[parsed.project.rootCircuitId];
    const xbp = rootCircuit.components.find((c) => c.kind === "A_BODE_PLOTTER");
    if (xbp) {
      const ac = runAcFrequencySweep(parsed.project, rootCircuit.id, { bodePlotterId: xbp.id });
      ok(ac.ok && ac.points.length > 20, `example ${ex.id} Bode Plotter produces valid AC sweep curve`);
    }
  }
}

// ============================================================================
// SECTION 8: UI & CSS Source Contracts (floatingWindows.ts, logicEditor.ts, style.css)
// ============================================================================
{
  const fwSrc = readFileSync(resolve(rootDir, "src/ui/floatingWindows.ts"), "utf8");
  const editorSrc = readFileSync(resolve(rootDir, "src/ui/logicEditor.ts"), "utf8");
  const cssSrc = readFileSync(resolve(rootDir, "src/style.css"), "utf8");

  for (const fnName of [
    "createFloatingWindowManager",
    "openFloatingPropertiesWindow",
    "openFunctionGeneratorPanel",
    "openMultimeterPanel",
    "openWattmeterPanel",
    "openBodePlotterPanel",
    "openDcSweepPanel",
    "openLogicAnalyzerPanel",
    "openNetlistBomPanel",
  ]) {
    ok(fwSrc.includes(`export function ${fnName}`), `floatingWindows.ts exports ${fnName}`);
  }

  ok(editorSrc.includes("floatingWindows"), "logicEditor.ts integrates floatingWindows");
  ok(editorSrc.includes("circuitAnalysis"), "logicEditor.ts integrates circuitAnalysis");
  ok(editorSrc.includes("openOscilloscopeDialog") && editorSrc.includes('mode === "XY"'), "logicEditor.ts preserves v17 oscilloscope contracts");
  ok(!editorSrc.includes("analogPinLead("), "logicEditor.ts preserves v16 no-analogPinLead contract");

  for (const cls of [
    ".leFloatLayer",
    ".leFloatWin",
    ".leFloatHead",
    ".lePropTabs",
    ".leInstLcd",
    ".logicCanvas.compactDetails",
    ".logicNodeVoltageTag",
  ]) {
    ok(cssSrc.includes(cls), `style.css defines ${cls}`);
  }
}

// ============================================================================
// SECTION 9: NI Multisim v26 Workspace, ERC, Nets, PCB Footprints & Themes
// ============================================================================
{
  const wsSrc = readFileSync(resolve(rootDir, "src/ui/multisimWorkspacePanels.ts"), "utf8");
  const fwSrc = readFileSync(resolve(rootDir, "src/ui/floatingWindows.ts"), "utf8");
  const editorSrc = readFileSync(resolve(rootDir, "src/ui/logicEditor.ts"), "utf8");
  const cssSrc = readFileSync(resolve(rootDir, "src/style.css"), "utf8");

  // 9.1 Standard 0.1" (2.54 mm = 10 units) Pin Grid Audit across all 138 component kinds + symbolScale + ISO A0-A4 + Bilingual UA/EN
  const allKinds = [
    ...ANALOG_COMPONENTS.map((d) => d.kind),
    ...COMPONENT_LIBRARY.filter((c) => !isAnalogKind(c.kind)).map((c) => c.kind),
    "PORT_IN",
    "PORT_OUT",
    "CUSTOM",
  ];
  for (const kind of allKinds) {
    const gridProj = createEmptyLogicProject(`GridAudit_${kind}`);
    const rootId = gridProj.rootCircuitId;
    const comp = kind === "CUSTOM"
      ? createCustomChip(gridProj, rootId, "SUB1", 2, 1, 100, 100)
      : createComponent(kind, 100, 100);
    if (kind !== "CUSTOM") gridProj.circuits[rootId].components.push(comp);
    const baseSz = getComponentBaseSize(comp, gridProj);
    eq(baseSz.width % 20, 0, `${kind} base width (${baseSz.width}) is an exact multiple of 20 (2×0.1")`);
    eq(baseSz.height % 20, 0, `${kind} base height (${baseSz.height}) is an exact multiple of 20 (2×0.1")`);
    const pins = getComponentPins(comp, gridProj);
    for (const rot of [0, 90, 180, 270]) {
      comp.rotation = rot;
      for (const pin of pins) {
        const pos = getPinPosition(comp, pin.id, gridProj);
        eq(Math.abs(pos.x % 10), 0, `${kind}:${pin.id}@${rot}° pin.x (${pos.x}) sits on exact 0.1" (2.54mm) grid`);
        eq(Math.abs(pos.y % 10), 0, `${kind}:${pin.id}@${rot}° pin.y (${pos.y}) sits on exact 0.1" (2.54mm) grid`);
      }
    }
    // Bilingual UK & EN titles exist and contain zero "Multisim"
    const ukTitle = translateComponentTitle(kind, kind, "uk");
    const enTitle = translateComponentTitle(kind, kind, "en");
    ok(ukTitle.length >= 2 && enTitle.length >= 2, `${kind} has UK & EN translated titles`);
    ok(!/multisim/i.test(ukTitle) && !/multisim/i.test(enTitle), `${kind} titles have zero Multisim branding`);
  }

  // Verify symbolScale scales bounds & pin positions and round-trips through JSON alongside sheetFormat
  {
    const scaleProj = createEmptyLogicProject("Scale & Sheet A0-A4");
    const c = scaleProj.circuits[scaleProj.rootCircuitId];
    const r = createComponent("A_RESISTOR", 100, 100);
    c.components.push(r);
    const baseB = getComponentBounds(r, scaleProj);
    c.symbolScale = 0.5;
    c.sheetFormat = "A4";
    const halfB = getComponentBounds(r, scaleProj);
    near(halfB.width, baseB.width * 0.5, 1e-6, "symbolScale=0.5 halves component width");
    near(halfB.height, baseB.height * 0.5, 1e-6, "symbolScale=0.5 halves component height");
    const json = JSON.stringify(sanitizeProjectForExport(scaleProj));
    const parsed = parseProjectJsonText(json);
    eq(parsed.project.circuits[c.id].sheetFormat, "A4", "sheetFormat A4 round-trips in JSON");
    near(parsed.project.circuits[c.id].symbolScale, 0.5, 1e-6, "symbolScale 0.5 round-trips in JSON");
  }

  // Verify ISO A0-A4 sheet formats & standard 2.54 mm (0.1") grid formatting
  for (const fmt of ["A4", "A3", "A2", "A1", "A0"]) {
    ok(SHEET_FORMATS[fmt] && SHEET_FORMATS[fmt].widthUnits > SHEET_FORMATS[fmt].heightUnits, `SHEET_FORMATS.${fmt} landscape dimensions defined`);
  }
  ok(typeof printSchematicSheet === "function", "printSchematicSheet exported");
  ok(formatGridStepOption(10, "uk").includes("2.54") && formatGridStepOption(10, "en").includes("0.1"), "Standard 0.1 inch / 2.54 mm grid label formatted");
  ok(!/multisim/i.test(formatThemeLabel("light", "uk")) && !/multisim/i.test(formatThemeLabel("light", "en")), "Theme labels have zero Multisim branding");
  setEditorLang("uk");
  eq(tr("Привіт", "Hello"), "Привіт", "i18n tr() returns Ukrainian when lang=uk");
  setEditorLang("en");
  eq(tr("Привіт", "Hello"), "Hello", "i18n tr() returns English when lang=en");
  setEditorLang("uk");

  // 9.2 Electrical Rules Check (ERC) — Missing GND, Floating Input, Shorted Outputs & Clean Pass
  {
    const { project, circuit, add, wire } = makeAnalogFixture("ERC Missing GND");
    const v1 = add("A_VDC", "V1", { voltage: 5 });
    const r1 = add("A_RESISTOR", "R1", { resistance: 1000 });
    wire(v1, "+", r1, "1");
    wire(r1, "2", v1, "-");
    const issuesNoGnd = runElectricalRulesCheck(project, circuit.id);
    ok(issuesNoGnd.some((i) => i.code === "ERC-01" && i.severity === "error"), "ERC catches missing A_GND on analog circuit");

    const gnd = add("A_GND", "GND");
    wire(v1, "-", gnd, "1");
    const ev = evaluateAnalogCircuit(project, circuit.id, { advanceState: false });
    const issuesClean = runElectricalRulesCheck(project, circuit.id, {
      pinValues: new Map(),
      wireValues: new Map(),
      conflicts: new Set(),
      warnings: [],
      analogPinVoltages: ev.pinVoltages,
      analogComponentCurrents: ev.componentCurrents,
      analogComponentPowers: ev.componentPowers,
      analogErrors: ev.errors,
      analogConverged: ev.converged,
    });
    eq(issuesClean.filter((i) => i.severity === "error" || i.severity === "warning").length, 0, "Wired V1+R1+GND circuit has 0 ERC errors/warnings");
    ok(issuesClean.some((i) => i.code === "ERC-00"), "Clean circuit produces ERC-00 pass info");
  }

  {
    const project = createEmptyLogicProject("ERC Digital Checks");
    const circuit = project.circuits[project.rootCircuitId];
    const c0 = createComponent("CONST0", 40, 40);
    const c1 = createComponent("CONST1", 40, 120);
    const gate = createComponent("AND", 200, 80);
    const orphan = createComponent("NOT", 360, 200);
    circuit.components.push(c0, c1, gate, orphan);
    // Short c0.out and c1.out onto gate.in0, leave gate.in1 unconnected, leave orphan completely unwired
    circuit.wires.push(
      { id: "w1", from: { componentId: c0.id, pinId: "out" }, to: { componentId: gate.id, pinId: "in0" } },
      { id: "w2", from: { componentId: c1.id, pinId: "out" }, to: { componentId: gate.id, pinId: "in0" } },
    );
    const erc = runElectricalRulesCheck(project, circuit.id);
    ok(erc.some((i) => i.code === "ERC-04" && i.severity === "error"), "ERC catches shorted push-pull digital outputs");
    ok(erc.some((i) => i.code === "ERC-02" && i.severity === "warning"), "ERC catches floating digital input pin");
    ok(erc.some((i) => i.code === "ERC-03" && i.severity === "warning"), "ERC catches completely unconnected component");
  }

  // 9.3 Net Summary Extractor + Custom Net Merging + SchematicTextNote JSON Persistence
  {
    const { project, circuit, add, wire } = makeAnalogFixture("Nets & Notes");
    const gnd = add("A_GND", "GND");
    const v1 = add("A_VDC", "V1", { voltage: 5 });
    const r1 = add("A_RESISTOR", "R1", { resistance: 1000 });
    const r2 = add("A_RESISTOR", "R2", { resistance: 1000 });
    wire(v1, "-", gnd, "1");
    wire(v1, "+", r1, "1");
    const wMid = { id: "w_mid", from: { componentId: r1.id, pinId: "2" }, to: { componentId: r2.id, pinId: "1" }, netName: "VOUT" };
    circuit.wires.push(wMid);
    wire(r2, "2", gnd, "1");
    circuit.notes = [{ id: "note_1", x: 120, y: 80, text: "Дільник напруги 2.5 В" }];

    const ev = evaluateAnalogCircuit(project, circuit.id, { advanceState: false });
    const nets = extractCircuitNets(project, circuit.id, {
      pinValues: new Map(),
      wireValues: new Map(),
      conflicts: new Set(),
      warnings: [],
      analogPinVoltages: ev.pinVoltages,
    });
    ok(nets.some((n) => n.isGround && n.displayName === "GND"), "extractCircuitNets identifies GND net");
    const voutNet = nets.find((n) => n.displayName === "VOUT");
    ok(voutNet !== undefined, "extractCircuitNets preserves custom wire netName VOUT");
    near(voutNet?.voltage ?? NaN, 2.5, 0.02, "VOUT net reports live 2.5 V midpoint voltage");

    const exportedJson = JSON.stringify(sanitizeProjectForExport(project));
    const reloaded = parseProjectJsonText(exportedJson);
    ok(reloaded.project !== null && reloaded.errors.length === 0, "Project with notes & custom netName reloads cleanly");
    eq(reloaded.project.circuits[circuit.id].notes?.[0]?.text, "Дільник напруги 2.5 В", "SchematicTextNote round-trips through JSON");
  }

  // 9.4 Clean De-Branded UI, Zero Footprints, A0-A4 Sheets & Bilingual Switcher Contracts
  for (const token of [
    "export function createDesignToolbox",
    "export function createSpreadsheetDock",
    "export function renderMultisimSheetFrameSvg",
    "export function exportSchematicAsSvg",
    "export async function exportSchematicAsPng",
    "export function printSchematicSheet",
  ]) {
    ok(wsSrc.includes(token), `multisimWorkspacePanels.ts includes ${token}`);
  }
  ok(!wsSrc.includes("inferComponentPackage") && !wsSrc.includes("renderFootprintPreviewSvg"), "All PCB footprint helpers removed from multisimWorkspacePanels.ts");
  ok(!fwSrc.includes("renderFootprintSvg"), "All PCB footprint UI removed from floatingWindows.ts");
  ok(!editorSrc.includes("Footprint") && !editorSrc.includes("msFootprintPreviewWrap"), "All PCB footprint UI removed from logicEditor.ts");
  for (const token of ["cascadeWindows", "tileWindows", "createTerminalStrip", "reverseBg"]) {
    ok(fwSrc.includes(token), `floatingWindows.ts includes ${token}`);
  }
  for (const token of [
    "msDesktopLayout",
    "msSimPod",
    "msRockerSwitch",
    "msWorkspaceBody",
    "msProbeCallout",
    "msWireNetFlag",
    "msGridStepSelect",
  ]) {
    ok(editorSrc.includes(token) && cssSrc.includes(`.${token}`), `Desktop CAD token wired in TS & CSS: ${token}`);
  }
  ok(!editorSrc.includes("standardToolbar") && !editorSrc.includes("createDesignToolbox("), "Extra standardToolbar and left Design Toolbox removed from schematic workspace");
  ok(!editorSrc.includes("Multisim Classic") && !wsSrc.includes("MULTISIM SCHEMATIC CAPTURE"), "Removed Multisim branding from theme label and sheet title block");
  ok(editorSrc.includes("msLangToggleBtn") && editorSrc.includes("msSheetFormatSelect") && editorSrc.includes("msScaleSelect"), "Language toggle, A0-A4 sheet selector, and symbol scale selector wired in logicEditor.ts");
  ok(editorSrc.includes("previewKind") && editorSrc.includes("data-instrument-kind"), "Instrument rail switches active placement preview immediately");
  ok(cssSrc.includes('[data-editor-theme="paper"]') && cssSrc.includes("--ms-symbol-stroke: #000080") && cssSrc.includes("--ms-wire-stroke: #c4161c"), "CSS defines Classic Light & Drafting Vellum themes");
  ok(editorSrc.includes('inUseSelect.className = "logicInUseSelect hidden"'), "User preference preserved: inUseSelect stays hidden");

  // 9.5 Per-Net Distinct Wire Colors, Pin-Stub Routing, T-Junction Hit & Grid Step Snapping
  {
    const { circuit, add, wire } = makeAnalogFixture("Net Colors & Instruments");
    const gnd = add("A_GND", "GND");
    const v1 = add("A_VDC", "V1", { voltage: 5 });
    const r1 = add("A_RESISTOR", "R1", { resistance: 1000 });
    const r2 = add("A_RESISTOR", "R2", { resistance: 2200 });
    const xmm = add("A_MULTIMETER", "XMM1");
    const xsc = add("A_OSCILLOSCOPE_2CH", "XSC1");
    // Ground net: v1.-, r2.2, xmm.-, xsc.A- all on GND
    wire(v1, "-", gnd, "1");
    wire(r2, "2", gnd, "1");
    wire(xmm, "-", gnd, "1");
    wire(xsc, "A-", gnd, "1");
    // Net A: v1.+ -> r1.1 and xmm.+ -> r1.1 (same net -> MUST have same color!)
    wire(v1, "+", r1, "1");
    wire(xmm, "+", r1, "1");
    // Net B: r1.2 -> r2.1 and xsc.A+ -> r2.1 (different net -> MUST have different color from Net A & GND!)
    wire(r1, "2", r2, "1");
    wire(xsc, "A+", r2, "1");

    const netIds = computeWireNetIds(circuit);
    const colorsLight = assignDistinctNetWireColors(circuit, netIds, false);
    const wGnd = circuit.wires[0].id;
    const wNetA1 = circuit.wires[4].id;
    const wNetA2 = circuit.wires[5].id;
    const wNetB1 = circuit.wires[6].id;
    const wNetB2 = circuit.wires[7].id;

    const cGnd = colorsLight.get(netIds.get(wGnd));
    const cA1 = colorsLight.get(netIds.get(wNetA1));
    const cA2 = colorsLight.get(netIds.get(wNetA2));
    const cB1 = colorsLight.get(netIds.get(wNetB1));
    const cB2 = colorsLight.get(netIds.get(wNetB2));

    eq(cGnd, "#1f2937", "GND net receives dark slate color in light theme");
    eq(cA1, cA2, "All branches on Instrument 1 / Node A share one net color");
    eq(cB1, cB2, "All branches on Instrument 2 / Node B share one net color");
    ok(cA1 !== cB1 && cA1 !== cGnd && cB1 !== cGnd, "Different instrument/element nets receive distinct colors");

    // Photo 2 regression: vertical alignment between U1.Y (dx:+1) and R1.1 (dx:-1) directly below -> straight vertical line, NO loop!
    const verticalBends = routeWireWithPinDirections(
      { x: 200, y: 100 },
      { x: 200, y: 180 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      10,
    );
    const verticalPoly = orthogonalRoutePoints({ x: 200, y: 100 }, verticalBends, { x: 200, y: 180 });
    ok(verticalPoly.every((pt) => Math.abs(pt.x - 200) < 1e-6), "Collinear vertical pins route as pure straight line without side loop");

    // Photo 1 regression: live wire preview locks horizontal when cursor is within small vertical jitter
    const liveHoriz = routeLiveWirePreview({ x: 100, y: 200 }, [], { x: 263, y: 203 }, 10, null, { dx: 1, dy: 0 }, null);
    ok(liveHoriz.length >= 2 && liveHoriz.every((pt) => Math.abs(pt.y - 200) < 1e-6), "Live wire preview stays dead-straight horizontally without 2-4px vertical jump");

    // Pin-stub routing: right pin exiting +X to a pin located further left (-X) goes outward +X first!
    const bends = routeWireWithPinDirections(
      { x: 200, y: 100 },
      { x: 100, y: 180 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      20,
    );
    ok(Array.isArray(bends) && bends.length >= 2, "routeWireWithPinDirections returns non-empty bendPoints");
    const poly = orthogonalRoutePoints({ x: 200, y: 100 }, bends, { x: 100, y: 180 });
    ok(poly[1].x >= 220, "Pin-stub routing exits +X outward instead of cutting backward through component body");
    ok(isAutoDefaultBendPoints(bends, { x: 200, y: 100 }, { x: 100, y: 180 }, 20, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }), "isAutoDefaultBendPoints recognizes pin-direction auto route");

    // T-junction wire segment hit & grid step snapping
    const hit = findNearestWireSegmentHit(
      { x: 143, y: 104 },
      [{ id: "w_trunk", netId: "net_1", points: [{ x: 80, y: 100 }, { x: 220, y: 100 }] }],
      12,
      20,
    );
    ok(hit !== null && hit.wireId === "w_trunk", "findNearestWireSegmentHit detects nearby horizontal wire");
    eq(hit.point.x, 140, "T-junction hit snaps along wire to grid step 20");
    eq(hit.point.y, 100, "T-junction hit stays strictly on wire segment Y");
    eq(snapToGrid(33, 10), 30, "snapToGrid supports 10px step");
    eq(snapToGrid(33, 5), 35, "snapToGrid supports 5px step");
    eq(snapToGrid(33, 40), 40, "snapToGrid supports 40px step");

    // Stable per-node wire colors across additions, T-branches, theme switches, and deletions
    const { circuit: stabCircuit, add: sAdd, wire: sWire } = makeAnalogFixture("Stable Node Colors");
    const cR2 = sAdd("A_RESISTOR", "R2", { resistance: 100 });
    const cR3 = sAdd("A_RESISTOR", "R3", { resistance: 100 });
    const cV1 = sAdd("A_VDC", "V1", { voltage: 5 });
    const cR1 = sAdd("A_RESISTOR", "R1", { resistance: 100 });
    const cXsc = sAdd("A_OSCILLOSCOPE_2CH", "XSC1");
    // Draw Node 1 first (between R2 and R3)
    sWire(cR2, "1", cR3, "1");
    const wNode1 = stabCircuit.wires[0];
    stabilizeCircuitNetWireColors(stabCircuit);
    const initialNode1Color = wNode1.color;
    ok(Boolean(initialNode1Color), "Node 1 receives a persistent canonical color immediately");
    // Now draw Node 2 between earlier-ID components (V1 and R1) -> Node 1 MUST NOT change color!
    sWire(cV1, "+", cR1, "1");
    const wNode2 = stabCircuit.wires[1];
    stabilizeCircuitNetWireColors(stabCircuit);
    eq(wNode1.color, initialNode1Color, "Adding another wire elsewhere never shifts existing Node 1 color");
    ok(wNode2.color && wNode2.color !== wNode1.color, "New independent Node 2 gets a distinct color");
    // Add a T-branch to Node 1 -> inherits Node 1 color!
    sWire(cXsc, "A+", cR2, "1");
    const wBranch1 = stabCircuit.wires[2];
    stabilizeCircuitNetWireColors(stabCircuit);
    eq(wBranch1.color, initialNode1Color, "Branch added to Node 1 inherits exact Node 1 color");
    // Delete Node 2 -> Node 1 and its branch still keep their exact color!
    const prevMem = captureNetWireMembership(stabCircuit);
    stabCircuit.wires = stabCircuit.wires.filter((w) => w.id !== wNode2.id);
    stabilizeCircuitNetWireColors(stabCircuit, prevMem);
    eq(wNode1.color, initialNode1Color, "Deleting Node 2 never alters Node 1 color");
    eq(wBranch1.color, initialNode1Color, "Deleting Node 2 never alters Node 1 branch color");
  }

  // 9.6 Stateful Analog Symbol Geometry & Instantaneous Paused Visual State Updates
  {
    const assertSkippedStaticBlade = (kind, spec) => {
      const def = getAnalogDefinition(kind);
      ok(def && spec !== null, `${kind} resolves stateful symbol spec`);
      ok(def.paths.some((p) => spec.skipPaths.has(p)), `${kind} skipPaths suppresses static default blade path`);
    };

    const swOpen = resolveStatefulAnalogSymbol("A_SWITCH", {}, { closed: false });
    const swClosed = resolveStatefulAnalogSymbol("A_SWITCH", {}, { closed: true });
    assertSkippedStaticBlade("A_SWITCH", swOpen);
    ok(swOpen.bladePath && swClosed.bladePath && swOpen.bladePath !== swClosed.bladePath, "A_SWITCH open vs closed bladePaths are distinct");
    eq(swOpen.actuatorBox?.mode, "toggle", "A_SWITCH exposes toggle actuatorBox");

    const pbReleased = resolveStatefulAnalogSymbol("A_PUSH_BUTTON", {}, { pressed: false });
    const pbPressed = resolveStatefulAnalogSymbol("A_PUSH_BUTTON", {}, { pressed: true });
    assertSkippedStaticBlade("A_PUSH_BUTTON", pbReleased);
    ok(pbReleased.bladePath !== pbPressed.bladePath && pbPressed.bladePath.includes("M20 37 H60"), "A_PUSH_BUTTON plunger drops cleanly onto contacts when pressed");
    eq(pbReleased.actuatorBox?.mode, "momentary", "A_PUSH_BUTTON exposes momentary actuatorBox");

    const spdt0 = resolveStatefulAnalogSymbol("A_SPDT_SWITCH", {}, { position: 0 });
    const spdt1 = resolveStatefulAnalogSymbol("A_SPDT_SWITCH", {}, { position: 1 });
    assertSkippedStaticBlade("A_SPDT_SWITCH", spdt0);
    ok(spdt0.bladePath !== spdt1.bladePath, "A_SPDT_SWITCH positions 0 and 1 produce distinct blades");

    const dpstOpen = resolveStatefulAnalogSymbol("A_DPST_SWITCH", {}, { closed: false });
    const dpstClosed = resolveStatefulAnalogSymbol("A_DPST_SWITCH", {}, { closed: true });
    assertSkippedStaticBlade("A_DPST_SWITCH", dpstOpen);
    ok(dpstOpen.bladePath !== dpstClosed.bladePath && dpstOpen.linkagePath !== dpstClosed.linkagePath, "A_DPST_SWITCH moves both blades and dashed linkage");

    const dpdt0 = resolveStatefulAnalogSymbol("A_DPDT_SWITCH", {}, { position: 0 });
    const dpdt1 = resolveStatefulAnalogSymbol("A_DPDT_SWITCH", {}, { position: 1 });
    assertSkippedStaticBlade("A_DPDT_SWITCH", dpdt0);
    ok(dpdt0.bladePath !== dpdt1.bladePath && dpdt0.linkagePath !== dpdt1.linkagePath, "A_DPDT_SWITCH moves both blades and dashed linkage");

    const rotarySpecs = [0, 1, 2, 3].map((position) => resolveStatefulAnalogSymbol("A_ROTARY_SWITCH_1P4T", {}, { position }));
    assertSkippedStaticBlade("A_ROTARY_SWITCH_1P4T", rotarySpecs[0]);
    eq(new Set(rotarySpecs.map((s) => s.bladePath)).size, 4, "A_ROTARY_SWITCH_1P4T produces 4 distinct wiper paths");

    const relOff = resolveStatefulAnalogSymbol("A_RELAY", {}, { energized: false });
    const relOn = resolveStatefulAnalogSymbol("A_RELAY", {}, { energized: true });
    assertSkippedStaticBlade("A_RELAY", relOff);
    ok(relOff.bladePath !== relOn.bladePath && relOff.linkagePath !== relOn.linkagePath, "A_RELAY armature and coil coupling update when energized");

    const relSpdtOff = resolveStatefulAnalogSymbol("A_RELAY_SPDT", {}, { energized: false });
    const relSpdtOn = resolveStatefulAnalogSymbol("A_RELAY_SPDT", {}, { energized: true });
    assertSkippedStaticBlade("A_RELAY_SPDT", relSpdtOff);
    ok(relSpdtOff.bladePath !== relSpdtOn.bladePath && relSpdtOff.linkagePath !== relSpdtOn.linkagePath, "A_RELAY_SPDT switches cleanly from NC to NO");

    const aswOff = resolveStatefulAnalogSymbol("A_ANALOG_SWITCH", {}, { closed: false });
    const aswOn = resolveStatefulAnalogSymbol("A_ANALOG_SWITCH", {}, { closed: true });
    assertSkippedStaticBlade("A_ANALOG_SWITCH", aswOff);
    ok(aswOff.bladePath !== aswOn.bladePath && aswOff.linkagePath !== aswOn.linkagePath, "A_ANALOG_SWITCH blade and control link update");

    const fuseIntact = resolveStatefulAnalogSymbol("A_FUSE", {}, { blown: false });
    const fuseBlown = resolveStatefulAnalogSymbol("A_FUSE", {}, { blown: true });
    assertSkippedStaticBlade("A_FUSE", fuseIntact);
    ok(fuseIntact.bladePath !== fuseBlown.bladePath && fuseIntact.brokenState === false && fuseBlown.brokenState === true, "A_FUSE distinguishes intact vs blown element");

    const potPaths = [0, 0.5, 1].map((position) => {
      const s = resolveStatefulAnalogSymbol("A_POTENTIOMETER", { position }, {});
      assertSkippedStaticBlade("A_POTENTIOMETER", s);
      return s.bladePath;
    });
    eq(new Set(potPaths).size, 3, "A_POTENTIOMETER wiper shifts across positions 0, 0.5, 1");

    const solIdle = resolveStatefulAnalogSymbol("A_SOLENOID", {}, { previousCurrent: 0, forceNewton: 0 });
    const solActive = resolveStatefulAnalogSymbol("A_SOLENOID", {}, { previousCurrent: 0.25, forceNewton: 0.25 });
    assertSkippedStaticBlade("A_SOLENOID", solIdle);
    ok(solIdle.bladePath !== solActive.bladePath, "A_SOLENOID plunger shifts when energized");

    const fanStopped = resolveStatefulAnalogSymbol("A_DC_FAN", {}, { speedRpm: 0 }, 0);
    const fanSpinA = resolveStatefulAnalogSymbol("A_DC_FAN", {}, { speedRpm: 1800 }, 0.1);
    const fanSpinB = resolveStatefulAnalogSymbol("A_DC_FAN", {}, { speedRpm: 1800 }, 0.25);
    assertSkippedStaticBlade("A_DC_FAN", fanStopped);
    eq(new Set([fanStopped.bladePath, fanSpinA.bladePath, fanSpinB.bladePath]).size, 3, "A_DC_FAN rotates petals smoothly across simulation time");

    // Paused (advanceState: false) interactive switch -> relay -> LED visual state propagation
    const { project: pPaused, circuit: cPaused, add: pAdd, wire: pWire } = makeAnalogFixture("Paused Relay LED");
    const pGnd = pAdd("A_GND", "GND");
    const pVcoil = pAdd("A_VDC", "VCOIL", { voltage: 9 });
    const pVload = pAdd("A_VDC", "VLOAD", { voltage: 5 });
    const pSw = pAdd("A_SWITCH", "S1");
    const pRelay = pAdd("A_RELAY", "K1");
    const pR = pAdd("A_RESISTOR", "R1", { resistance: 220 });
    const pLed = pAdd("A_LED", "LED1");
    const pVm = pAdd("A_VOLTMETER", "VM1");

    pWire(pVcoil, "-", pGnd, "1");
    pWire(pVcoil, "+", pSw, "1");
    pWire(pSw, "2", pRelay, "COIL1");
    pWire(pRelay, "COIL2", pGnd, "1");
    pWire(pVload, "-", pGnd, "1");
    pWire(pVload, "+", pRelay, "COM");
    pWire(pRelay, "NO", pR, "1");
    pWire(pR, "2", pLed, "A");
    pWire(pLed, "K", pGnd, "1");
    pWire(pVm, "+", pLed, "A");
    pWire(pVm, "-", pGnd, "1");

    pSw.state.closed = false;
    evaluateAnalogCircuit(pPaused, cPaused.id, { advanceState: false });
    eq(pRelay.state.energized, false, "Relay starts de-energized when S1 is open (paused)");
    near(Number(pLed.state.brightness ?? 0), 0, 1e-6, "LED brightness is ~0 when relay is open (paused)");

    pSw.state.closed = true;
    const pausedClosedRes = evaluateAnalogCircuit(pPaused, cPaused.id, { advanceState: false });
    ok(pausedClosedRes.converged && pausedClosedRes.errors.length === 0, "Paused relay+LED solve converges cleanly");
    eq(pRelay.state.energized, true, "Toggling S1 with advanceState:false immediately energizes A_RELAY");
    ok(Number(pLed.state.brightness) > 0, "Toggling S1 with advanceState:false immediately lights downstream A_LED");
    ok(Number(pVm.state.displayValue) > 1.5, "Voltmeter displayValue updates immediately while paused");

    pSw.state.closed = false;
    evaluateAnalogCircuit(pPaused, cPaused.id, { advanceState: false });
    eq(pRelay.state.energized, false, "Opening S1 while paused immediately de-energizes A_RELAY");
    near(Number(pLed.state.brightness ?? 0), 0, 1e-6, "Opening S1 while paused immediately turns off downstream A_LED");
  }
}

{
  // Same-net overlap regression: RBE.2 (140, 260) pointing +X to target pin (260, 140) pointing -X
  // when existing same-net wires already cover (140, 140)->(260, 140) and (140, 140)->(140, 260)
  // must choose the clean 1-corner L-route via (260, 260) instead of overlapping (200, 140)->(260, 140).
  const lBends = routeWireWithPinDirections(
    { x: 140, y: 260 },
    { x: 260, y: 140 },
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    10,
    {
      obstacles: [],
      existingWires: [
        { points: [{ x: 140, y: 140 }, { x: 260, y: 140 }], sameNet: true },
        { points: [{ x: 140, y: 140 }, { x: 140, y: 260 }], sameNet: true },
      ],
    },
  );
  const lPoly = orthogonalRoutePoints({ x: 140, y: 260 }, lBends, { x: 260, y: 140 });
  eq(lPoly.length, 3, "Same-net overlap avoidance prefers clean 1-corner L-route over Z-route overlapping upper wire");
  eq(lPoly[1].x, 260, "L-route corner X aligns with target pin X=260");
  eq(lPoly[1].y, 260, "L-route corner Y stays at source pin Y=260");
}

{
  // Free wire endpoint (Ctrl+LMB component detachment): open circuit + schema validation
  eq(
    isFreeWireEndpoint({ componentId: "__free__", pinId: "free_w1_to_1", freeX: 200, freeY: 120 }),
    true,
    "isFreeWireEndpoint recognizes valid detached wire endpoint",
  );
  eq(
    isFreeWireEndpoint({ componentId: "r1", pinId: "1" }),
    false,
    "isFreeWireEndpoint rejects standard component pin endpoint",
  );
  const pDetach = createEmptyLogicProject("DetachTest");
  const cDetach = pDetach.circuits[pDetach.rootCircuitId];
  const vSrc = createComponent("A_VDC", 100, 100, new Set());
  const rDetached = createComponent("A_RESISTOR", 260, 100, new Set([vSrc.id]));
  const gndDet = createComponent("A_GND", 100, 220, new Set([vSrc.id, rDetached.id]));
  vSrc.props.voltage = 5;
  rDetached.props.resistance = 1000;
  cDetach.components.push(vSrc, rDetached, gndDet);
  cDetach.wires.push(
    { id: "w_det_top", from: { componentId: vSrc.id, pinId: "+" }, to: { componentId: "__free__", pinId: "free_w_det_top_to_1", freeX: 260, freeY: 120 }, bendPoints: [{ x: 200, y: 120 }] },
    { id: "w_det_gnd1", from: { componentId: vSrc.id, pinId: "-" }, to: { componentId: gndDet.id, pinId: "1" } },
    { id: "w_det_gnd2", from: { componentId: rDetached.id, pinId: "2" }, to: { componentId: gndDet.id, pinId: "1" } },
  );
  const detErrors = validateProject(pDetach);
  eq(detErrors.length, 0, `validateProject accepts detached free wire endpoints (errors=${detErrors.join("; ")})`);
  const detEval = evaluateAnalogCircuit(pDetach, cDetach.id, { advanceState: false });
  near(Number(rDetached.state.current ?? 0), 0, 1e-9, "Detached wire acts as open circuit (0 A through R)");
  ok(Boolean(detEval), "evaluateAnalogCircuit completes cleanly with detached wire endpoints");
}

console.log(`PASS test-multisim-v25: ${assertions} assertions verified (98 analog kinds, 40 digital kinds, 224+48 catalog models, Bode/DC Sweep/Trapezoidal LC, 12 examples, v27 Multisim Workspace/Wiring/NetColors/Picker)`);
