import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WASI, File, OpenFile, PreopenDirectory } from "@bjorn3/browser_wasi_shim";
import { compileAsm } from "../web/ui/asmCompiler.js";
import { transpileCToAsm } from "../web/ui/cTranspiler.js";

const module = await WebAssembly.compile(readFileSync(new URL("../public/emu8051.wasm", import.meta.url)));
let count = 0;
const literal = value => `${Object.is(value, -0) ? "-0.0" : Number.isInteger(value) && !String(value).includes("e") ? value + ".0" : value}f`;
async function run(body, expected, name) {
  const translated = transpileCToAsm(`void main(void) { ${body} while (1) {} }`);
  assert.deepEqual(translated.diagnostics.filter(x => x.level === "error"), [], `${name}: C errors`);
  const compiled = compileAsm(translated.asm);
  assert.deepEqual(compiled.diagnostics.filter(x => x.level === "error"), [], `${name}: ASM errors`);
  const wasi = new WASI([], [], [new OpenFile(new File([])), new OpenFile(new File([])), new OpenFile(new File([])), new PreopenDirectory("/", new Map())]);
  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport });
  wasi.initialize(instance);
  const emu = instance.exports;
  const cpu = emu.emu_create(65536, 65536);
  try {
    emu.emu_reset(cpu, 1);
    for (const line of compiled.hex.trim().split(/\r?\n/)) {
      if (parseInt(line.slice(7, 9), 16) !== 0) continue;
      const length = parseInt(line.slice(1, 3), 16), address = parseInt(line.slice(3, 7), 16);
      for (let i = 0; i < length; i++) emu.emu_write_code(cpu, address + i, parseInt(line.slice(9 + i * 2, 11 + i * 2), 16));
    }
    emu.emu_reset(cpu, 0);
    for (let tick = 0; tick < 150000; tick++) emu.emu_tick(cpu);
    assert.equal(emu.emu_get_sfr(cpu, 0x80) & 255, expected, name);
    count++;
  } finally { emu.emu_destroy(cpu); }
}

for (const [a, b, result] of [[6, 2, 3], [1, 2, 0.5], [3, 2, 1.5], [2, 3, 0.6666666269302368], [-6, 2, -3], [6, -2, -3], [-6, -2, 3], [0, 2, 0], [0.125, 4, 0.03125]]) {
  await run(`float a = ${literal(a)}; float b = ${literal(b)}; float result = a / b; if (result == ${literal(result)}) P0 = 0x5A; else P0 = 0xA5;`, 0x5a, `${a} / ${b}`);
}
await run(`float a = 9.0f; float b = 2.0f; a /= b; if (a == 4.5f) P0 = 0x5A; else P0 = 0xA5;`, 0x5a, "float /=");
for (const [a, b] of [[1, 2], [2, 1], [2, 2], [-2, -2], [-1, -2], [-2, -1], [-1, 2], [0, 1], [1, 0], [0, -1], [-1, 0], [0, 0], [-0, 0], [0.125, 0.25]]) {
  const body = `float a = ${literal(a)}; float b = ${literal(b)}; unsigned char flags = 0; if (a < b) flags |= 1; if (a > b) flags |= 2; if (a <= b) flags |= 4; if (a >= b) flags |= 8; P0 = flags;`;
  await run(body, (a < b ? 1 : 0) | (a > b ? 2 : 0) | (a <= b ? 4 : 0) | (a >= b ? 8 : 0), `compare ${a}, ${b}`);
}
for (const [a, b, bits] of [[1, 0, "0x7F800000"], [-1, 0, "0xFF800000"], [0, 0, "0x7FC00000"], [1e30, 1e-20, "0x7F800000"], [-1e-30, 1e20, "0x80000000"]]) {
  const condition = [0, 1, 2, 3].map(i => `bytes[${i}] == ${(Number(bits) >>> (i * 8)) & 255}`).join(" && ");
  await run(`float a = ${literal(a)}; float b = ${literal(b)}; float result = a / b; unsigned char *bytes = &result; if (${condition}) P0 = 0x5A; else P0 = 0xA5;`, 0x5a, `special ${a} / ${b}`);
}
console.log(`C51 float runtime: ${count} programs passed on emu8051.wasm`);
