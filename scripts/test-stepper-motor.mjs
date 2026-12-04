import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WASI, File, OpenFile, PreopenDirectory } from "@bjorn3/browser_wasi_shim";
import { compileAsm } from "../web/ui/asmCompiler.js";
import { PwmMotor } from "../web/vm/devices/pwmMotor.js";
import { ST841_MAP } from "../web/vm/st841Map.js";

const source = await readFile(new URL("../public/sources/stepper_motor_28byj48.asm", import.meta.url), "utf8");
const compiled = compileAsm(source);
assert.equal(compiled.ok, true, JSON.stringify(compiled.diagnostics));
const tableBytes = (start, end) => [...source.slice(source.indexOf(`${start}:`), end ? source.indexOf(`${end}:`) : undefined).matchAll(/^\s*DB\s+(.+)$/gm)]
  .flatMap(([, values]) => values.split(",").map((value) => Number.parseInt(value.trim(), 16)));
const speedTable = tableBytes("SPEED_TABLE", "DWELL_TABLE");
const dwellTable = tableBytes("DWELL_TABLE", "LEVEL_CODES");
const levelCodes = tableBytes("LEVEL_CODES");
assert.equal(speedTable.length, 46, "Expected 23 pairs of speed parameters");
assert.equal(dwellTable.length, 23);
assert.equal(levelCodes.length, 23);
assert.deepEqual([...new Set(levelCodes)], [0xbf, 0xf9, 0xa4, 0xb0, 0x99, 0x92]);
const maxStage = Number.parseInt(source.match(/^MAX_STAGE\s+EQU\s+0([0-9A-F]+)h/im)?.[1] ?? "", 16);
assert.equal(maxStage, 22, "New level 5 should reach the former fine level 8");
const delays = Array.from({ length: speedTable.length / 2 }, (_, index) =>
  speedTable[index * 2] * speedTable[index * 2 + 1]);
assert.equal(delays[0], 1020);
assert.equal(delays[maxStage], 125, "New level 5 should use the confirmed speed");
for (let index = 1; index < delays.length; index++) {
  assert.ok(delays[index] < delays[index - 1], `Delay did not decrease at stage ${index}`);
  assert.ok(delays[index - 1] / delays[index] < 1.12, `Speed jump is too large at stage ${index}`);
}

const wasmPath = fileURLToPath(new URL("../public/emu8051.wasm", import.meta.url));
const wasi = new WASI([], [], [
  new OpenFile(new File([])), new OpenFile(new File([])), new OpenFile(new File([])),
  new PreopenDirectory("/", new Map()),
]);
const module = await WebAssembly.compile(await readFile(wasmPath));
const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport });
wasi.initialize(instance);
const emu = instance.exports;
const cpu = emu.emu_create(64 * 1024, 64 * 1024);
assert.ok(cpu);
try {
  emu.emu_reset(cpu, 1);
  for (const line of compiled.hex.trim().split(/\r?\n/)) {
    const length = Number.parseInt(line.slice(1, 3), 16);
    const address = Number.parseInt(line.slice(3, 7), 16);
    if (Number.parseInt(line.slice(7, 9), 16) !== 0) continue;
    for (let i = 0; i < length; i++) {
      emu.emu_write_code(cpu, address + i, Number.parseInt(line.slice(9 + i * 2, 11 + i * 2), 16));
    }
  }
  emu.emu_reset(cpu, 0);
  const motor = new PwmMotor();
  let previousP2 = 0;
  const phases = [];
  const phaseTicks = [];
  const displayWrites = [];
  for (let tick = 0; tick < 200_000_000; tick++) {
    if (!emu.emu_tick(cpu)) continue;
    const p2 = emu.emu_get_sfr(cpu, 0xa0) & 0xff;
    if (previousP2 === ST841_MAP.stepperMotorAddr && p2 === 0) {
      const pattern = emu.emu_get_sfr(cpu, 0x80) & 0xff;
      motor.write(pattern);
      phases.push(pattern);
      phaseTicks.push(tick);
    }
    if (ST841_MAP.sevenSegAddrs.includes(previousP2) && p2 === 0) {
      displayWrites.push({ address: previousP2, pattern: emu.emu_get_sfr(cpu, 0x80) & 0xff });
    }
    previousP2 = p2;
  }
  const telemetry = motor.getTelemetry();
  assert.deepEqual(phases.slice(0, 8), [0x05, 0x06, 0x0a, 0x09, 0x05, 0x06, 0x0a, 0x09]);
  assert.ok(phases.length > 3000, `Expected the motor to reach the final speed: ${phases.length} writes`);
  assert.ok(
    phaseTicks.at(-1) - phaseTicks.at(-9) < (phaseTicks[8] - phaseTicks[0]) / 5,
    "Expected final phase cadence to be much faster than startup cadence",
  );
  assert.equal(telemetry.sourceLabel, "Latch 0x09");
  assert.notEqual(telemetry.angleRad, 0);
  assert.deepEqual(displayWrites.slice(0, 3), [2, 3, 4].map((address) => ({ address, pattern: 0xff })));
  assert.deepEqual(
    [...new Set(displayWrites.filter(({ address }) => address === 1).map(({ pattern }) => pattern))],
    [0xbf, 0xf9, 0xa4, 0xb0, 0x99, 0x92],
  );
  console.log({ steps: phases.length, phase: telemetry.dividerLabel, angleRad: telemetry.angleRad, rpm: telemetry.targetRpm });
} finally {
  emu.emu_destroy(cpu);
}
