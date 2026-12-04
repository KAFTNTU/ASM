// Runtime verification of the built-in C51 string/printf library.
//
// Every case is compiled C51 -> ASM -> Intel HEX and executed on the real
// emu8051 core (public/emu8051.wasm). Results are read back from XRAM and
// compared byte-for-byte. printf output is captured by a user-defined
// putchar() that appends to an XDATA buffer, exactly as a UART/LCD putchar
// would be called on the board.

import assert from "node:assert/strict";
import fs from "node:fs";
import { WASI, File, OpenFile, PreopenDirectory } from "@bjorn3/browser_wasi_shim";
import { compileAsm } from "../web/ui/asmCompiler.js";
import { transpileCToAsm } from "../web/ui/cTranspiler.js";

const wasmModule = await WebAssembly.compile(fs.readFileSync(new URL("../public/emu8051.wasm", import.meta.url)));
const failures = [];
let checks = 0;

// out[] (putchar capture) is the first XDATA object -> 0x0000, res[] -> 0x00C8.
const OUT = 0x0000;
const RES = 0x00c8;
const PRELUDE = `
#include <string.h>
#include <stdlib.h>
#include <stdio.h>
xdata unsigned char out[200];
xdata unsigned char res[64];
unsigned char outPos;
int putchar(int ch) { out[outPos] = ch; outPos++; return ch; }
void put16(unsigned char i, int v) { res[i] = v; res[i + 1] = v >> 8; }
`;

function check(name, actual, expected) {
  checks++;
  const same = JSON.stringify(actual) === JSON.stringify(expected);
  if (!same) failures.push(`${name}\n    expected ${JSON.stringify(expected)}\n    actual   ${JSON.stringify(actual)}`);
}

function translate(source) {
  return transpileCToAsm(source);
}

async function run(name, body, { prelude = PRELUDE, maxTicks = 4_000_000 } = {}) {
  const source = `${prelude}\n${body}`;
  const translated = translate(source);
  const errors = translated.diagnostics.filter((item) => item.level === "error");
  assert.deepEqual(errors, [], `${name}: C errors\n${errors.map((item) => `${item.line ?? ""}: ${item.message}`).join("\n")}`);
  const compiled = compileAsm(translated.asm);
  const asmErrors = compiled.diagnostics.filter((item) => item.level === "error");
  assert.deepEqual(asmErrors, [], `${name}: ASM errors\n${asmErrors.map((item) => `${item.line ?? ""}: ${item.message}`).join("\n")}`);
  const wasi = new WASI([], [], [new OpenFile(new File([])), new OpenFile(new File([])), new OpenFile(new File([])), new PreopenDirectory("/", new Map())]);
  const instance = await WebAssembly.instantiate(wasmModule, { wasi_snapshot_preview1: wasi.wasiImport });
  wasi.initialize(instance);
  const emu = instance.exports;
  const cpu = emu.emu_create(64 * 1024, 64 * 1024);
  try {
    emu.emu_reset(cpu, 1);
    for (const { address, value } of parseIntelHex(compiled.hex)) emu.emu_write_code(cpu, address, value);
    emu.emu_reset(cpu, 0);
    let finished = false;
    let ticks = 0;
    for (; ticks < maxTicks; ticks++) {
      emu.emu_tick(cpu);
      if ((ticks & 63) === 0 && (emu.emu_get_sfr(cpu, 0x80) & 0xff) === 0xa5) {
        finished = true;
        break;
      }
    }
    assert.ok(finished, `${name}: program did not reach P0=0xA5 within ${maxTicks} ticks (PC=0x${(emu.emu_get_pc(cpu) & 0xffff).toString(16)})`);
    const xram = (address, length) => Array.from({ length }, (_, index) => emu.emu_read_xram(cpu, address + index) & 0xff);
    const word = (offset) => {
      const [low, high] = xram(RES + offset, 2);
      const value = (high << 8) | low;
      return value >= 0x8000 ? value - 0x10000 : value;
    };
    const cString = (address) => {
      const bytes = [];
      for (let index = 0; index < 512; index++) {
        const byte = emu.emu_read_xram(cpu, address + index) & 0xff;
        if (byte === 0) break;
        bytes.push(byte);
      }
      return String.fromCharCode(...bytes);
    };
    const outLength = emu.emu_read_iram(cpu, 0x30) & 0xff; // outPos is the first IRAM global
    return { asm: translated.asm, diagnostics: translated.diagnostics, xram, word, cString, output: String.fromCharCode(...xram(OUT, outLength)), ticks };
  } finally {
    emu.emu_destroy(cpu);
  }
}

function diagnose(name, body, expectedPattern, { prelude = PRELUDE, level = "error" } = {}) {
  const translated = translate(`${prelude}\n${body}`);
  const matching = translated.diagnostics.filter((item) => item.level === level && expectedPattern.test(item.message));
  checks++;
  if (!matching.length) {
    failures.push(`${name}: expected ${level} matching ${expectedPattern}\n    got: ${translated.diagnostics.map((item) => `[${item.level}] ${item.message}`).join("\n         ")}`);
  }
  if (level === "error" && translated.ok) failures.push(`${name}: compilation unexpectedly reported ok=true`);
  return translated;
}

const longText = "0123456789".repeat(30); // 300 characters: 16-bit strlen

// ---------------------------------------------------------------------------
// Stage 1: strlen / strcpy / strcat / strcmp across data, xdata and code.
{
  const result = await run("string functions", `
code char hello[] = "hello";
code char big[] = "${longText}";
char rbuf[12];
xdata char xbuf[24];
void main(void) {
  char *p;
  xdata char *xp;
  unsigned char i;
  unsigned int n;
  for (i = 0; i < 24; i++) xbuf[i] = 'X';
  for (i = 0; i < 12; i++) rbuf[i] = 'X';
  put16(0, strlen(""));
  put16(2, strlen("abc"));
  put16(4, strlen(hello));
  n = strlen(big);
  put16(6, n);
  if (strlen(big) == 300) res[8] = 1;
  if (strlen(big) > 255) res[9] = 1;
  strcpy(rbuf, hello);
  put16(10, strlen(rbuf));
  strcpy(xbuf, rbuf);
  strcat(xbuf, ", world");
  put16(12, strlen(xbuf));
  p = rbuf;
  strcpy(p + 1, "EY");
  xp = xbuf;
  put16(14, strcmp(xp, "hello, world"));
  put16(16, strcmp("abc", "abd"));
  put16(18, strcmp("abd", "abc"));
  put16(20, strcmp("", ""));
  put16(22, strcmp("", "a"));
  put16(24, strcmp("ab", "abc"));
  put16(26, strcmp("\\xff", "a"));
  put16(28, strcmp(hello, rbuf));
  if (strcmp("a", "b") < 0) res[30] = 1;
  if (strcmp("b", "a") > 0) res[31] = 1;
  if (strcmp(xbuf, "hello, world") == 0) res[32] = 1;
  if (!strcmp(rbuf, "hEY")) res[33] = 1;
  n = (unsigned int)strcpy(xbuf + 13, "");
  put16(34, n);
  n = (unsigned int)strcat(xbuf, "!");
  put16(36, n);
  n = strlen("v1.5");
  put16(38, n);
  for (i = 0; i < 8; i++) res[40 + i] = rbuf[i];
  P0 = 0xA5;
  while (1) { }
}`);
  const XBUF = RES + 64;
  check("strlen(\"\")", result.word(0), 0);
  check("strlen(\"abc\")", result.word(2), 3);
  check("strlen(code array)", result.word(4), 5);
  check("strlen(300-char code string)", result.word(6), 300);
  check("strlen(...) == 300 (16-bit comparison)", result.xram(RES + 8, 2), [1, 1]);
  check("strcpy code->data, strlen(data)", result.word(10), 5);
  check("strcpy data->xdata + strcat literal, strlen", result.word(12), 12);
  check("strcmp equal (xdata pointer vs literal)", result.word(14), 0);
  check("strcmp(\"abc\",\"abd\")", result.word(16), -1);
  check("strcmp(\"abd\",\"abc\")", result.word(18), 1);
  check("strcmp(\"\",\"\")", result.word(20), 0);
  check("strcmp(\"\",\"a\")", result.word(22), -0x61);
  check("strcmp(\"ab\",\"abc\") prefix", result.word(24), -0x63);
  check("strcmp unsigned chars (0xFF > 'a')", result.word(26), 0xff - 0x61);
  check("strcmp code vs data", result.word(28), "e".charCodeAt(0) - "E".charCodeAt(0));
  check("strcmp in conditions (<, >, ==, !)", result.xram(RES + 30, 4), [1, 1, 1, 1]);
  check("strcpy returns dest (xdata address)", result.word(34), XBUF + 13);
  check("strcat returns dest", result.word(36), XBUF);
  check("string contents never make an expression float", result.word(38), 4);
  check("data buffer after strcpy(p + 1, \"EY\") and strcpy(\"\") ", result.xram(RES + 40, 8), [..."hEY"].map((c) => c.charCodeAt(0)).concat([0, 0x6f, 0, 0x58, 0x58]));
  check("xdata buffer bytes after strcat(\"!\")", result.xram(XBUF, 15), [..."hello, world!"].map((c) => c.charCodeAt(0)).concat([0, 0x58]));
  check("only the used routines are emitted", ["__lib_strlen:", "__lib_strcpy:", "__lib_strcat:", "__lib_strcmp:", "__lib_putc:", "__lib_itoa:", "__lib_udiv16x8:"].map((label) => result.asm.includes(label)), [true, true, true, true, false, false, false]);
}

// ---------------------------------------------------------------------------
// Stage 1: atoi / itoa.
{
  const result = await run("atoi/itoa", `
xdata char t[128];
char nb[8];
void main(void) {
  unsigned char i;
  int v;
  int r;
  int bad;
  int big;
  char *q;
  unsigned int n;
  for (i = 0; i < 128; i++) t[i] = 'X';
  put16(0, atoi("  -123"));
  put16(2, atoi("+42"));
  put16(4, atoi("\\t\\n 7z"));
  put16(6, atoi(""));
  put16(8, atoi("-32768"));
  put16(10, atoi("32767"));
  put16(12, atoi("abc"));
  put16(14, atoi("- 5"));
  if (atoi("-1") < 0) res[16] = 1;
  itoa(0, t, 10);
  itoa(-32768, t + 8, 10);
  itoa(32767, t + 16, 10);
  itoa(-1, t + 24, 16);
  itoa(255, t + 32, 2);
  itoa(35, t + 44, 36);
  itoa(1295, t + 48, 36);
  itoa(-1, t + 52, 2);
  itoa(0x1234, t + 72, 16);
  itoa(-5, t + 80, 8);
  v = 0xBEEF;
  r = 16;
  itoa(v, t + 88, r);
  bad = 1;
  itoa(7, t + 96, bad);
  big = 266;
  itoa(7, t + 100, big);
  v = -7;
  q = nb;
  itoa(v, q, 10);
  n = (unsigned int)itoa(12345, t + 104, 10);
  put16(18, n);
  put16(20, atoi(itoa(-2024, t + 112, 10)));
  for (i = 0; i < 4; i++) res[24 + i] = nb[i];
  P0 = 0xA5;
  while (1) { }
}`);
  const T = RES + 64;
  check("atoi(\"  -123\")", result.word(0), -123);
  check("atoi(\"+42\")", result.word(2), 42);
  check("atoi(\"\\t\\n 7z\")", result.word(4), 7);
  check("atoi(\"\")", result.word(6), 0);
  check("atoi(\"-32768\")", result.word(8), -32768);
  check("atoi(\"32767\")", result.word(10), 32767);
  check("atoi(\"abc\")", result.word(12), 0);
  check("atoi(\"- 5\")", result.word(14), 0);
  check("atoi(...) < 0 (signed 16-bit comparison)", result.xram(RES + 16, 1), [1]);
  const str = (offset, length) => result.xram(T + offset, length);
  const bytes = (text, tail = "X") => [...text].map((c) => c.charCodeAt(0)).concat([0], tail ? [tail.charCodeAt(0)] : []);
  check("itoa(0, 10)", str(0, 3), bytes("0"));
  check("itoa(-32768, 10)", str(8, 8), bytes("-32768"));
  check("itoa(32767, 10)", str(16, 7), bytes("32767"));
  check("itoa(-1, 16) is unsigned for radix 16", str(24, 6), bytes("ffff"));
  check("itoa(255, 2)", str(32, 10), bytes("11111111"));
  check("itoa(35, 36)", str(44, 3), bytes("z"));
  check("itoa(1295, 36)", str(48, 4), bytes("zz"));
  check("itoa(-1, 2)", str(52, 18), bytes("1111111111111111"));
  check("itoa(0x1234, 16)", str(72, 6), bytes("1234"));
  check("itoa(-5, 8)", str(80, 8), bytes("177773"));
  check("itoa(0xBEEF, runtime radix 16)", str(88, 6), bytes("beef"));
  check("itoa(radix 1) stores an empty string", str(96, 2), bytes(""));
  check("itoa(radix 266) stores an empty string", str(100, 2), bytes(""));
  check("itoa returns the buffer", result.word(18), T + 104);
  check("itoa(12345) bytes", str(104, 7), bytes("12345"));
  check("atoi(itoa(-2024)) round trip", result.word(20), -2024);
  check("itoa into data buffer through a pointer", result.xram(RES + 24, 3), bytes("-7", ""));
}

// ---------------------------------------------------------------------------
// Stage 2: printf with every supported conversion.
{
  const result = await run("printf", `
code char cmsg[] = "code";
void say(code char *s) { printf("[%s]", s); }
unsigned int show(xdata char *s) { return printf("<%s:%u>", s, strlen(s)); }
char rmsg[6];
xdata char xmsg[6];
void main(void) {
  int x = -42;
  unsigned int u = 65535;
  unsigned int h = 0xBEEF;
  char c = 'Z';
  signed char sc = -5;
  unsigned char uc = 200;
  int n;
  char *rp;
  strcpy(rmsg, "ram");
  strcpy(xmsg, "xd");
  n = printf("Hi\\n");
  put16(0, n);
  n = printf("%d|%d|%d|%d|%d\\n", 0, 42, x, 32767, -32768);
  put16(2, n);
  printf("%u %u %x %X %x\\n", u, 0, h, h, 0);
  printf("%c%c%%%s|%s|%s|%s|%s\\n", c, 'a', "lit", cmsg, rmsg, xmsg, "");
  printf("%d %d %u %d\\n", sc, uc, uc, sc + 1000);
  rp = rmsg;
  n = printf("%s=%u", rp, strlen(rp));
  put16(4, n);
  if (printf("ab") == 2) res[6] = 1;
  n = printf("");
  put16(8, n);
  n = printf("%x%X", 0xABCD, 0xABCD);
  put16(10, n);
  say("lit");
  put16(12, show(xmsg));
  P0 = 0xA5;
  while (1) { }
}`);
  const expected = "Hi\n" + "0|42|-42|32767|-32768\n" + "65535 0 beef BEEF 0\n" + "Za%lit|code|ram|xd|\n" + "-5 200 200 995\n" + "ram=3" + "ab" + "abcdABCD" + "[lit]" + "<xd:2>";
  check("printf output bytes", result.output, expected);
  check("printf(\"Hi\\n\") returns 3", result.word(0), 3);
  check("printf(%d...) returns the character count", result.word(2), "0|42|-42|32767|-32768\n".length);
  check("printf(\"%s=%u\") count", result.word(4), 5);
  check("printf(...) == 2 in a condition", result.xram(RES + 6, 1), [1]);
  check("printf(\"\") returns 0", result.word(8), 0);
  check("printf(\"%x%X\") count", result.word(10), 8);
  check("printf inside a user function with an xdata char * parameter", result.word(12), "<xd:2>".length);
  check("printf constants are printed by the 8051 routines", [/lcall __lib_pr_dec/.test(result.asm), /lcall __lib_pr_hex_upper/.test(result.asm), /db 0x33, 0x32, 0x37, 0x36, 0x37/.test(result.asm)], [true, true, false]);
}

// User functions with library names are never intercepted.
{
  const result = await run("user strlen wins", `
int strlen(char *s) { return 99; }
void main(void) {
  char b[4];
  unsigned char ch = 7, ah = 9;
  b[0] = 0;
  put16(0, strlen(b));
  put16(2, ch + ah);
  P0 = 0xA5;
  while (1) { }
}`);
  check("user-defined strlen() is called instead of the library", result.word(0), 99);
  check("no library strlen emitted when the user defines it", result.asm.includes("__lib_strlen"), false);
  check("identifiers ch/ah are variables, not A51 hex literals 0Ch/0Ah", result.word(2), 16);
}

// Pointer forms, nested calls, widening and 16-bit truthiness.
{
  const result = await run("pointer forms", `
code char big[] = "${longText}";
code char digits[] = "0123456789";
char rb[10];
xdata char xb[16];
void main(void) {
  unsigned char i;
  int k;
  long wide;
  code char *cp = "literal";
  i = 3;
  put16(0, strlen(cp));
  put16(2, strlen(digits + i));
  put16(4, atoi(digits + 7));
  strcpy(rb, "abcdef");
  put16(6, strlen(&rb[i]));
  strcpy(&xb[i], "Q");
  xb[0] = 'a'; xb[1] = 'b'; xb[2] = 'c';
  if (strlen(big + 44)) res[8] = 1;
  wide = strlen(big);
  if (wide == 300) res[9] = 1;
  wide = atoi("-5");
  if (wide == -5) res[10] = 1;
  k = 0x7FFF;
  printf("%s|%s", itoa(k, rb, 16), cp + 3);
  P0 = 0xA5;
  while (1) { }
}`);
  check("strlen(local code char *p = \"literal\")", result.word(0), 7);
  check("strlen(code array + runtime offset)", result.word(2), 7);
  check("atoi(code array + constant offset)", result.word(4), 789);
  check("strlen(&data[i]) runtime index", result.word(6), 3);
  check("strcpy(&xdata[i]) runtime index", result.xram(RES + 64, 5), [0x61, 0x62, 0x63, 0x51, 0]);
  check("if (strlen(...)) is a 16-bit truth test (length 256)", result.xram(RES + 8, 1), [1]);
  check("strlen/atoi widened to long (unsigned / signed)", result.xram(RES + 9, 2), [1, 1]);
  check("printf(%s, itoa(...)) nested pointer result + code pointer offset", result.output, "7fff|eral");
}
{
  const shared = translate(`${PRELUDE}
char isrBuf[4];
void tick(void) interrupt 1 { strcpy(isrBuf, "t"); P1 = strlen(isrBuf); }
void main(void) { char b[4]; strcpy(b, "m"); P2 = strlen(b); while (1) { } }`);
  check("string routines may be called from main() and an ISR (no fixed IRAM)", shared.diagnostics.filter((item) => item.level === "error").map((item) => item.message), []);
}

// ---------------------------------------------------------------------------
// Diagnostics instead of wrong HEX.
diagnose("strcpy into a string literal", `void main(void) { char b[4]; strcpy("abc", b); }`, /code memory, which is read-only/);
diagnose("strcpy into a code array", `code char m[] = "x"; void main(void) { strcpy(m, "y"); }`, /code memory, which is read-only/);
diagnose("strcat into a const array", `const char k[] = "x"; void main(void) { strcat(k, "y"); }`, /const data/);
diagnose("itoa into a const pointer", `char b[8]; void main(void) { const char *cp; cp = b; itoa(1, cp, 10); }`, /const data/);
diagnose("strcpy into a code pointer", `code char m[] = "x"; void main(void) { code char *cp; cp = m; strcpy(cp, "y"); }`, /code memory/);
diagnose("int array as a string", `void main(void) { int a[4]; strlen(a); }`, /1-byte elements/);
diagnose("unsupported pointer expression", `void main(void) { char b[4]; strlen(b - 1); }`, /unsupported string pointer expression/);
diagnose("itoa constant radix 37", `void main(void) { char b[8]; itoa(1, b, 37); }`, /radix must be in the range 2\.\.36/);
diagnose("itoa constant radix 1", `void main(void) { char b[8]; itoa(1, b, 1); }`, /radix must be in the range 2\.\.36/);
diagnose("strlen argument count", `void main(void) { strlen(); }`, /expects 1 argument but got 0/);
diagnose("strcpy argument count", `void main(void) { char b[4]; strcpy(b); }`, /expects 2 arguments/);
diagnose("printf without putchar", `void main(void) { printf("x"); }`, /needs a user-defined output function "int putchar\(int ch\)"/, { prelude: "#include <stdio.h>\n" });
diagnose("printf %f", `void main(void) { printf("%f", 1); }`, /floating-point output is not supported/);
diagnose("printf width", `void main(void) { printf("%5d", 1); }`, /field width and precision/);
diagnose("printf %ld", `void main(void) { long v = 1; printf("%ld", v); }`, /length modifiers/);
diagnose("printf %i", `void main(void) { printf("%i", 1); }`, /unsupported conversion %i/);
diagnose("printf lone percent", `void main(void) { printf("50%"); }`, /lone '%'/);
diagnose("printf non-constant format", `char f[4]; void main(void) { printf(f); }`, /format must be a constant string literal/);
diagnose("printf missing argument", `void main(void) { printf("%d"); }`, /1 conversion\(s\), but 0 argument/);
diagnose("printf extra argument", `void main(void) { printf("x", 1); }`, /0 conversion\(s\), but 1 argument/);
diagnose("printf string for %d", `void main(void) { printf("%d", "s"); }`, /expects an integer, but got the string literal/);
diagnose("printf long for %d", `void main(void) { long v = 1; printf("%d", v); }`, /32-bit long values are not supported/);
diagnose("printf float for %u", `void main(void) { float f = 1.5; printf("%u", f); }`, /float values are not supported/);
diagnose("printf integer for %s", `void main(void) { printf("%s", 5); }`, /unsupported string pointer expression/);
diagnose("pointer-returning user strcpy is not replaced", `char *strcpy(char *d, const char *s) { return d; }
void main(void) { char b[4]; strcpy(b, "x"); }`, /never replaces a user definition/);
diagnose("printf from main and ISR shares putchar", `void tick(void) interrupt 1 { printf("i"); }
void main(void) { printf("m"); }`, /putchar\(\) is called from both main\(\) and an interrupt handler/);
diagnose("putchar calling printf is recursion", `int putchar(int ch) { printf("x"); return ch; }
void main(void) { printf("m"); }`, /Recursive function putchar\(\)/, { prelude: "#include <stdio.h>\n" });
diagnose("missing #include gives a warning", `void main(void) { char b[4]; b[0] = 0; P0 = strlen(b); }`, /without #include <string\.h>/, { prelude: "", level: "warning" });
{
  const plain = translate(`void main(void) { P0 = 1; while (1) { } }`);
  check("programs without library calls contain no library code", plain.asm.includes("__lib_"), false);
  const includeOnly = translate(`#include <string.h>\n#include <stdlib.h>\n#include <stdio.h>\nvoid main(void) { P0 = 1; }`);
  check("string.h/stdlib.h/stdio.h are built-in headers", includeOnly.diagnostics.filter((item) => item.level === "error"), []);
}

// The example from COMPILER_SUPPORT.md must compile as documented (UART
// putchar) and produce exactly the documented output.
{
  const doc = fs.readFileSync(new URL("../COMPILER_SUPPORT.md", import.meta.url), "utf8");
  const section = doc.slice(doc.indexOf("## Бібліотека рядків"));
  const example = /```c\n([\s\S]*?)```/.exec(section)?.[1] ?? "";
  check("documentation example found", example.includes("printf("), true);
  const uart = translate(example);
  check("documentation example (UART putchar) compiles", uart.diagnostics.filter((item) => item.level === "error").map((item) => item.message), []);
  const putcharStart = example.indexOf("int putchar(int ch)");
  const putcharEnd = example.indexOf("}", example.indexOf("return ch;")) + 1;
  const buffered = example.slice(0, putcharStart) + "xdata unsigned char out[200];\nxdata unsigned char res[64];\nunsigned char outPos;\nint putchar(int ch) { out[outPos] = ch; outPos++; return ch; }" + example.slice(putcharEnd).replace("while (1) { }", "P0 = 0xA5;\n    while (1) { }");
  const result = await run("documentation example", buffered, { prelude: "" });
  check("documentation example output", result.output, "ST841: -32768 len=13 hex=BEEF ok=Y 42%\r\n");
}

// Integration: the string runtime and the locally added float backend must
// coexist in one compiled program, including a float operation after printf.
{
  const result = await run("stdlib with local float backend", `
xdata char text[20];
void main(void) {
  float a = 6.0f;
  float b = 2.0f;
  float quotient = a / b;
  itoa(-32768, text, 10);
  if (quotient == 3.0f) printf("n=%s;q=ok;len=%u;hex=%x", text, strlen(text), 0xBEEF);
  else printf("float failed");
  quotient /= b;
  if (quotient == 1.5f) res[10] = 1;
  P0 = 0xA5;
  while (1) { }
}
`);
  check("combined float/string/printf output", result.output, "n=-32768;q=ok;len=6;hex=beef");
  check("float division after printf", result.xram(RES + 10, 1), [1]);
}

if (failures.length) {
  console.error(`C51 stdlib runtime tests: ${failures.length} of ${checks} checks FAILED\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`C51 stdlib runtime tests passed (${checks} checks in public/emu8051.wasm)`);

function parseIntelHex(text) {
  const result = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    assert.match(line, /^:(?:[0-9a-fA-F]{2})+$/, `Malformed Intel HEX record: ${line}`);
    const record = [];
    for (let offset = 1; offset < line.length; offset += 2) record.push(Number.parseInt(line.slice(offset, offset + 2), 16));
    assert.equal(record.reduce((sum, byte) => sum + byte, 0) & 0xff, 0, `Wrong Intel HEX checksum: ${line}`);
    if (record[3] === 1) break;
    if (record[3] !== 0) continue;
    const address = (record[1] << 8) | record[2];
    for (let index = 0; index < record[0]; index++) result.push({ address: address + index, value: record[4 + index] });
  }
  return result;
}
