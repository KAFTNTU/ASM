import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { WASI, File, OpenFile, PreopenDirectory } from "@bjorn3/browser_wasi_shim";
import { parseByteInput } from "../web/ui/memoryTable.js";

const examples = [
  ["0x80", 0x80],
  ["80h", 0x80],
  ["#128", 0x80],
  ["128", 0x80],
  ["0b10000000", 0x80],
  ["10000000b", 0x80],
  ["ff", 0xff],
  ["0", 0],
];
for (const [input, expected] of examples) assert.equal(parseByteInput(input), expected, input);
for (const input of ["", "#0x80", "0x100", "256", "-1", "0b102", "12hzz"]) {
  assert.equal(parseByteInput(input), null, input);
}

const wasmPath = fileURLToPath(new URL("../public/emu8051.wasm", import.meta.url));
const wasi = new WASI([], [], [
  new OpenFile(new File([])),
  new OpenFile(new File([])),
  new OpenFile(new File([])),
  new PreopenDirectory("/", new Map()),
]);
const module = await WebAssembly.compile(readFileSync(wasmPath));
const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport });
wasi.initialize(instance);
const emu = instance.exports;
const cpuPtr = emu.emu_create(64 * 1024, 64 * 1024);
assert.ok(cpuPtr, "emulator allocation");
try {
  const memory = new Uint8Array(emu.memory.buffer);
  for (const addr of [0x00, 0x07, 0x20, 0x2f, 0x30, 0x7f]) {
    memory[cpuPtr + 14 + addr] = (addr ^ 0xa5) & 0xff;
    assert.equal(emu.emu_read_iram(cpuPtr, addr), (addr ^ 0xa5) & 0xff, `IRAM 0x${addr.toString(16)}`);
  }
  emu.emu_set_sfr(cpuPtr, 0x81, 0x2f);
  assert.equal(emu.emu_get_sfr(cpuPtr, 0x81), 0x2f, "SP should be directly editable");
  emu.emu_reset(cpuPtr, 1);
  const upperStackProgram = [
    0x75, 0x81, 0x7e, // MOV SP,#7Eh
    0x75, 0x80, 0xa5, // MOV P0,#A5h
    0x74, 0x11, 0xc0, 0xe0, // PUSH 11h to 7Fh
    0x74, 0x22, 0xc0, 0xe0, // PUSH 22h to upper IRAM 80h
    0x74, 0x33, 0xc0, 0xe0, // PUSH 33h to upper IRAM 81h
    0xd0, 0x32, 0xd0, 0x31, 0xd0, 0x30, // POP to RAM
    0x78, 0x90, 0x76, 0x5a, 0xe6, 0xf5, 0x33, // indirect upper RAM roundtrip
    0x80, 0xfe,
  ];
  upperStackProgram.forEach((value, address) => emu.emu_write_code(cpuPtr, address, value));
  emu.emu_reset(cpuPtr, 0);
  for (let tick = 0; tick < 200; tick++) emu.emu_tick(cpuPtr);
  assert.equal(emu.emu_get_sfr(cpuPtr, 0x80), 0xa5, "upper stack must not overwrite P0");
  assert.equal(emu.emu_get_sfr(cpuPtr, 0x81), 0x7e, "upper stack must not overwrite SP");
  for (const [address, value] of [[0x30, 0x11], [0x31, 0x22], [0x32, 0x33], [0x33, 0x5a], [0x80, 0x22], [0x81, 0x33], [0x90, 0x5a]]) {
    assert.equal(emu.emu_read_iram(cpuPtr, address), value, `upper stack/indirect RAM at ${address.toString(16)}`);
  }
  emu.emu_reset(cpuPtr, 1);
  assert.equal(emu.emu_read_iram(cpuPtr, 0x80), 0, "reset clears upper IRAM");
} finally {
  emu.emu_destroy(cpuPtr);
}

console.log(`Memory input, WASM layout and upper stack tests passed (${examples.length + 7 + 8 + 10} assertions)`);
