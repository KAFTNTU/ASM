/**
 * Built-in C51 string and formatted-output library (string.h / stdlib.h /
 * stdio.h subset) for the browser C51 backend.
 *
 * Every routine below is real MCS-51 assembly that runs on the target CPU (or
 * on emu8051). JavaScript only does what any C compiler does statically:
 * it parses the constant printf format, places string literals in code memory
 * and loads constant arguments as immediates. Runtime values are never
 * precomputed. A routine is appended to the program only when the program uses
 * the corresponding library function (dependencies are added transitively).
 *
 * Private calling convention. No fixed IRAM is used, so the string routines do
 * not conflict with compiler-allocated variables and may also be called from
 * interrupt handlers (the ISR prologue saves R0..R7, or switches bank):
 *
 *   ptr1    R3 = tag, R2 = high byte, R1 = low byte  (source / first string)
 *   ptr2    R7 = tag, R6 = high byte, R0 = low byte  (destination / 2nd string)
 *   tag     0 = data/idata RAM (@Ri), 1 = xdata (MOVX @DPTR), 2 = code (MOVC)
 *   number  R3:R2 = 16-bit value, R4 = radix
 *   result  A = low byte, B = high byte (the backend's 16-bit convention)
 *
 * The tag is always a compile-time constant derived from the static memory
 * space of the argument. That is why a write into code memory or const data is
 * rejected with a diagnostic before any code is generated.
 */

export type StdlibPointerSpace = "ram" | "xdata" | "code";

/** What the transpiler knows about an identifier used as a string argument. */
export type StdlibSymbol =
  | { type: "codeArray"; label: string; elementSize: number }
  | { type: "array"; space: "ram" | "xdata"; address: number; elementSize: number; isConst: boolean }
  | { type: "pointer"; space: string; elementSize: number; pointeeConst: boolean; isStruct: boolean }
  | { type: "scalar"; space: "ram" | "xdata"; address: number; size: number; isConst: boolean; isFloat: boolean };

/** Structural subset of the transpiler's FunctionInfo used for putchar(). */
export type StdlibFunctionLike = {
  name: string;
  interruptNumber?: number;
  params: Array<{ name: string; pointer: boolean; argAddr?: number; size?: number; category?: string; structName?: string }>;
};

/** Callbacks into the transpiler; keeps this module free of its internals. */
export interface StdlibHost {
  error(message: string): void;
  warning(message: string): void;
  label(prefix: string): string;
  /** Evaluate an integer expression: A = low byte, B = high byte. */
  emitWord(expr: string): string[];
  /** Evaluate an 8-bit expression into A. */
  emitByte(expr: string): string[];
  integerType(expr: string): { size: number; signed: boolean } | null;
  isFloat(expr: string): boolean;
  constValue(expr: string): number | null;
  lookup(name: string): StdlibSymbol | null;
  isUserFunction(name: string): boolean;
  /** Function-local IRAM temporary; returns the address of its first byte. */
  tempAddress(name: string, size: number): number;
  userFunction(name: string): StdlibFunctionLike | undefined;
}

export type C51StdlibState = {
  needed: Set<StdlibUnit>;
  strings: Map<string, string>;
  stringData: Array<{ label: string; bytes: number[] }>;
  includes: Set<string>;
  declared: Set<string>;
  warned: Set<string>;
  unsupportedUserDefinitions: Map<string, string>;
};

type LibrarySpec = { header: string; signature: string; returnSigned: boolean; minArgs: number; maxArgs: number };

const LIBRARY: Record<string, LibrarySpec> = {
  strlen: { header: "string.h", signature: "unsigned int strlen(const char *s)", returnSigned: false, minArgs: 1, maxArgs: 1 },
  strcpy: { header: "string.h", signature: "char *strcpy(char *dest, const char *src)", returnSigned: false, minArgs: 2, maxArgs: 2 },
  strcmp: { header: "string.h", signature: "int strcmp(const char *s1, const char *s2)", returnSigned: true, minArgs: 2, maxArgs: 2 },
  strcat: { header: "string.h", signature: "char *strcat(char *dest, const char *src)", returnSigned: false, minArgs: 2, maxArgs: 2 },
  atoi: { header: "stdlib.h", signature: "int atoi(const char *s)", returnSigned: true, minArgs: 1, maxArgs: 1 },
  itoa: { header: "stdlib.h", signature: "char *itoa(int value, char *buffer, int radix)", returnSigned: false, minArgs: 3, maxArgs: 3 },
  printf: { header: "stdio.h", signature: "int printf(const char *format, ...)", returnSigned: true, minArgs: 1, maxArgs: Number.POSITIVE_INFINITY },
};

/** Library functions that return their destination/buffer pointer. */
const POINTER_RESULT_ARG: Record<string, number> = { strcpy: 0, strcat: 0, itoa: 1 };

export const C51_STDLIB_SIGNATURES: ReadonlyArray<{ name: string; header: string; signature: string }> = Object.entries(LIBRARY).map(
  ([name, spec]) => ({ name, header: spec.header, signature: spec.signature }),
);

type StdlibUnit =
  | "ld1" | "ld2" | "st2" | "strlen" | "strcpy" | "strcat" | "strcmp" | "atoi"
  | "udiv" | "itoa" | "putc" | "prstr" | "prnum" | "prdec";

const UNIT_DEPENDENCIES: Record<StdlibUnit, StdlibUnit[]> = {
  ld1: [],
  ld2: [],
  st2: [],
  strlen: ["ld1"],
  strcpy: ["ld1", "st2"],
  strcat: ["strcpy", "ld2"],
  strcmp: ["ld1", "ld2"],
  atoi: ["ld1"],
  udiv: [],
  itoa: ["udiv", "st2"],
  putc: [],
  prstr: ["ld1", "putc"],
  prnum: ["udiv", "putc"],
  prdec: ["prnum", "putc"],
};

const UNIT_ORDER: StdlibUnit[] = ["strlen", "strcpy", "strcat", "strcmp", "atoi", "itoa", "prstr", "prdec", "prnum", "udiv", "putc", "ld1", "ld2", "st2"];

const TAG: Record<StdlibPointerSpace, number> = { ram: 0, xdata: 1, code: 2 };
const PTR1 = { tag: "r3", hi: "r2", lo: "r1" };
const PTR2 = { tag: "r7", hi: "r6", lo: "r0" };

// ---------------------------------------------------------------------------
// Runtime routines (MCS-51 assembly)

const ROUTINES: Record<Exclude<StdlibUnit, "putc">, string[]> = {
  ld1: [
    "; A = *ptr1++   (ptr1 = R3 tag, R2:R1 address; clobbers DPTR)",
    "__lib_ld1:",
    "cjne r3,#0x0,__lib_ld1_ext",
    "mov a,@r1",
    "inc r1",
    "ret",
    "__lib_ld1_ext:",
    "mov dpl,r1",
    "mov dph,r2",
    "cjne r3,#0x1,__lib_ld1_code",
    "movx a,@dptr",
    "sjmp __lib_ld1_next",
    "__lib_ld1_code:",
    "clr a",
    "movc a,@a+dptr",
    "__lib_ld1_next:",
    "inc dptr",
    "mov r1,dpl",
    "mov r2,dph",
    "ret",
  ],
  ld2: [
    "; A = *ptr2++   (ptr2 = R7 tag, R6:R0 address; clobbers DPTR)",
    "__lib_ld2:",
    "cjne r7,#0x0,__lib_ld2_ext",
    "mov a,@r0",
    "inc r0",
    "ret",
    "__lib_ld2_ext:",
    "mov dpl,r0",
    "mov dph,r6",
    "cjne r7,#0x1,__lib_ld2_code",
    "movx a,@dptr",
    "sjmp __lib_ld2_next",
    "__lib_ld2_code:",
    "clr a",
    "movc a,@a+dptr",
    "__lib_ld2_next:",
    "inc dptr",
    "mov r0,dpl",
    "mov r6,dph",
    "ret",
  ],
  st2: [
    "; *ptr2++ = A   (RAM or XDATA only; code/const destinations are rejected at compile time; A preserved)",
    "__lib_st2:",
    "cjne r7,#0x0,__lib_st2_ext",
    "mov @r0,a",
    "inc r0",
    "ret",
    "__lib_st2_ext:",
    "mov dpl,r0",
    "mov dph,r6",
    "movx @dptr,a",
    "inc dptr",
    "mov r0,dpl",
    "mov r6,dph",
    "ret",
  ],
  strlen: [
    "; unsigned int strlen(ptr1) -> B:A",
    "__lib_strlen:",
    "mov r4,#0x0",
    "mov r5,#0x0",
    "__lib_strlen_loop:",
    "lcall __lib_ld1",
    "jz __lib_strlen_done",
    "inc r4",
    "cjne r4,#0x0,__lib_strlen_loop",
    "inc r5",
    "sjmp __lib_strlen_loop",
    "__lib_strlen_done:",
    "mov a,r4",
    "mov b,r5",
    "ret",
  ],
  strcpy: [
    "; char *strcpy(ptr2 dest, ptr1 src) -> B:A = dest (terminator copied)",
    "__lib_strcpy:",
    "mov a,r0",
    "push acc",
    "mov a,r6",
    "push acc",
    "__lib_strcpy_loop:",
    "lcall __lib_ld1",
    "lcall __lib_st2",
    "jnz __lib_strcpy_loop",
    "pop b",
    "pop acc",
    "ret",
  ],
  strcat: [
    "; char *strcat(ptr2 dest, ptr1 src) -> B:A = dest",
    "__lib_strcat:",
    "mov a,r0",
    "push acc",
    "mov a,r6",
    "push acc",
    "__lib_strcat_seek:",
    "lcall __lib_ld2",
    "jnz __lib_strcat_seek",
    "; step back onto the old terminator: R6:R0 -= 1",
    "mov a,r0",
    "jnz __lib_strcat_back",
    "dec r6",
    "__lib_strcat_back:",
    "dec r0",
    "ljmp __lib_strcpy_loop",
  ],
  strcmp: [
    "; int strcmp(ptr1 s1, ptr2 s2) -> B:A = (unsigned char)c1 - (unsigned char)c2 at the first difference",
    "__lib_strcmp:",
    "lcall __lib_ld1",
    "mov r4,a",
    "lcall __lib_ld2",
    "xch a,r4",
    "clr c",
    "subb a,r4",
    "jnz __lib_strcmp_diff",
    "mov a,r4",
    "jnz __lib_strcmp",
    "mov b,#0x0",
    "ret",
    "__lib_strcmp_diff:",
    "; C = borrow of c1 - c2, so the high byte is 0x00 or 0xFF",
    "mov r4,a",
    "clr a",
    "subb a,#0x0",
    "mov b,a",
    "mov a,r4",
    "ret",
  ],
  atoi: [
    "; int atoi(ptr1) -> B:A   (leading isspace(), optional +/-, decimal digits; wraps at 16 bits)",
    "__lib_atoi:",
    "clr a",
    "mov r4,a",
    "mov r5,a",
    "mov r6,a",
    "__lib_atoi_space:",
    "lcall __lib_ld1",
    "mov r7,a",
    "cjne a,#0x20,__lib_atoi_ctl",
    "sjmp __lib_atoi_space",
    "__lib_atoi_ctl:",
    "; \\t \\n \\v \\f \\r = 0x09..0x0D",
    "clr c",
    "subb a,#0x9",
    "jc __lib_atoi_sign",
    "subb a,#0x5",
    "jc __lib_atoi_space",
    "__lib_atoi_sign:",
    "mov a,r7",
    "cjne a,#0x2d,__lib_atoi_plus",
    "mov r6,#0x1",
    "sjmp __lib_atoi_next",
    "__lib_atoi_plus:",
    "cjne a,#0x2b,__lib_atoi_digit",
    "__lib_atoi_next:",
    "lcall __lib_ld1",
    "mov r7,a",
    "__lib_atoi_digit:",
    "mov a,r7",
    "clr c",
    "subb a,#0x30",
    "jc __lib_atoi_done",
    "mov r7,a",
    "subb a,#0xa",
    "jnc __lib_atoi_done",
    "; R5:R4 = R5:R4 * 10 + digit",
    "mov a,r4",
    "mov b,#0xa",
    "mul ab",
    "mov r4,a",
    "mov a,b",
    "xch a,r5",
    "mov b,#0xa",
    "mul ab",
    "add a,r5",
    "mov r5,a",
    "mov a,r4",
    "add a,r7",
    "mov r4,a",
    "clr a",
    "addc a,r5",
    "mov r5,a",
    "sjmp __lib_atoi_next",
    "__lib_atoi_done:",
    "mov a,r6",
    "jz __lib_atoi_store",
    "clr c",
    "clr a",
    "subb a,r4",
    "mov r4,a",
    "clr a",
    "subb a,r5",
    "mov r5,a",
    "__lib_atoi_store:",
    "mov a,r4",
    "mov b,r5",
    "ret",
  ],
  udiv: [
    "; R3:R2 = R3:R2 / R4 (unsigned), A = remainder; B is the bit counter",
    "__lib_udiv16x8:",
    "clr a",
    "mov b,#0x10",
    "__lib_udiv16x8_loop:",
    "xch a,r2",
    "clr c",
    "rlc a",
    "xch a,r2",
    "xch a,r3",
    "rlc a",
    "xch a,r3",
    "rlc a",
    "jc __lib_udiv16x8_sub",
    "clr c",
    "subb a,r4",
    "jnc __lib_udiv16x8_set",
    "add a,r4",
    "sjmp __lib_udiv16x8_next",
    "__lib_udiv16x8_sub:",
    "clr c",
    "subb a,r4",
    "__lib_udiv16x8_set:",
    "inc r2",
    "__lib_udiv16x8_next:",
    "djnz b,__lib_udiv16x8_loop",
    "ret",
  ],
  itoa: [
    "; char *itoa(R3:R2 value, ptr2 buffer, R4 radix) -> B:A = buffer",
    "; radix outside 2..36 stores an empty string; '-' only for negative radix-10 values",
    "__lib_itoa:",
    "mov a,r0",
    "push acc",
    "mov a,r6",
    "push acc",
    "mov a,r4",
    "add a,#0xdb",
    "jc __lib_itoa_end",
    "mov a,r4",
    "clr c",
    "subb a,#0x2",
    "jc __lib_itoa_end",
    "cjne r4,#0xa,__lib_itoa_digits",
    "mov a,r3",
    "jnb acc.7,__lib_itoa_digits",
    "mov a,#0x2d",
    "lcall __lib_st2",
    "clr c",
    "clr a",
    "subb a,r2",
    "mov r2,a",
    "clr a",
    "subb a,r3",
    "mov r3,a",
    "__lib_itoa_digits:",
    "; digits are produced least-significant first and parked on the stack",
    "mov r5,#0x0",
    "__lib_itoa_div:",
    "lcall __lib_udiv16x8",
    "add a,#0xf6",
    "jnc __lib_itoa_dec",
    "add a,#0x61",
    "sjmp __lib_itoa_push",
    "__lib_itoa_dec:",
    "add a,#0x3a",
    "__lib_itoa_push:",
    "push acc",
    "inc r5",
    "mov a,r2",
    "orl a,r3",
    "jnz __lib_itoa_div",
    "__lib_itoa_out:",
    "pop acc",
    "lcall __lib_st2",
    "djnz r5,__lib_itoa_out",
    "__lib_itoa_end:",
    "clr a",
    "lcall __lib_st2",
    "pop b",
    "pop acc",
    "ret",
  ],
  prstr: [
    "; print the string at ptr1 through putchar() -> B:A = characters printed",
    "__lib_pr_str:",
    "mov r4,#0x0",
    "mov r5,#0x0",
    "__lib_pr_str_loop:",
    "lcall __lib_ld1",
    "jz __lib_pr_str_done",
    "lcall __lib_putc",
    "inc r4",
    "cjne r4,#0x0,__lib_pr_str_loop",
    "inc r5",
    "sjmp __lib_pr_str_loop",
    "__lib_pr_str_done:",
    "mov a,r4",
    "mov b,r5",
    "ret",
  ],
  prdec: [
    "; %d: print signed R3:R2 in decimal -> A = characters printed",
    "__lib_pr_dec:",
    "mov a,r3",
    "jb acc.7,__lib_pr_dec_negative",
    "ljmp __lib_pr_udec",
    "__lib_pr_dec_negative:",
    "mov a,#0x2d",
    "lcall __lib_putc",
    "clr c",
    "clr a",
    "subb a,r2",
    "mov r2,a",
    "clr a",
    "subb a,r3",
    "mov r3,a",
    "lcall __lib_pr_udec",
    "inc a",
    "ret",
  ],
  prnum: [
    "; %u / %x / %X: print unsigned R3:R2 -> A = characters printed",
    "__lib_pr_udec:",
    "mov r4,#0xa",
    "sjmp __lib_pr_lower",
    "__lib_pr_hex:",
    "mov r4,#0x10",
    "__lib_pr_lower:",
    "mov r5,#0x61",
    "sjmp __lib_pr_num",
    "__lib_pr_hex_upper:",
    "mov r4,#0x10",
    "mov r5,#0x41",
    "__lib_pr_num:",
    "mov r1,#0x0",
    "__lib_pr_num_div:",
    "lcall __lib_udiv16x8",
    "add a,#0xf6",
    "jnc __lib_pr_num_dec",
    "add a,r5",
    "sjmp __lib_pr_num_push",
    "__lib_pr_num_dec:",
    "add a,#0x3a",
    "__lib_pr_num_push:",
    "push acc",
    "inc r1",
    "mov a,r2",
    "orl a,r3",
    "jnz __lib_pr_num_div",
    "mov a,r1",
    "mov r4,a",
    "__lib_pr_num_out:",
    "pop acc",
    "lcall __lib_putc",
    "djnz r1,__lib_pr_num_out",
    "mov a,r4",
    "ret",
  ],
};

function putcRoutine(putchar?: StdlibFunctionLike): string[] {
  const param = putchar?.params[0];
  if (!putchar || param?.argAddr == null) return ["__lib_putc:", "ret"];
  const out = ["; output A through the user's putchar(); R1..R5 are preserved (bank independent)", "__lib_putc:", `mov ${hexAddr(param.argAddr)},a`];
  if ((param.size ?? 1) >= 2) out.push(`mov ${hexAddr(param.argAddr + 1)},#0x0`);
  for (const reg of ["r1", "r2", "r3", "r4", "r5"]) out.push(`mov a,${reg}`, "push acc");
  out.push(`lcall ${putchar.name}`);
  for (const reg of ["r5", "r4", "r3", "r2", "r1"]) out.push("pop acc", `mov ${reg},a`);
  out.push("ret");
  return out;
}

// ---------------------------------------------------------------------------
// Public API used by cTranspiler.ts

export function isStdlibFunction(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(LIBRARY, name.toLowerCase());
}

/** Return type of a whole library call expression such as `strlen(s)`. */
export function stdlibCallReturnType(expression: string): { size: 2; signed: boolean } | null {
  const call = parseWholeCall(stripParens(expression));
  const spec = call ? LIBRARY[call.name] : undefined;
  return spec ? { size: 2, signed: spec.returnSigned } : null;
}

/** `name(args)` where the parenthesis after the name closes at the very end. */
export function parseWholeCall(text: string): { name: string; args: string } | null {
  const trimmed = text.trim();
  const match = /^([A-Za-z_]\w*)\s*\(/.exec(trimmed);
  if (!match || !trimmed.endsWith(")")) return null;
  const open = match[0].length - 1;
  return findClosingParen(trimmed, open) === trimmed.length - 1 ? { name: match[1].toLowerCase(), args: trimmed.slice(open + 1, -1) } : null;
}

export function createStdlibState(uncommentedSource: string, preprocessedSource: string, userFunctions: Set<string>): C51StdlibState {
  const includes = new Set<string>();
  for (const match of uncommentedSource.matchAll(/^[ \t]*#[ \t]*include[ \t]*[<"]([^>"]+)[>"]/gm)) includes.add(match[1].trim().toLowerCase());
  const state: C51StdlibState = {
    needed: new Set(),
    strings: new Map(),
    stringData: [],
    includes,
    declared: new Set(),
    warned: new Set(),
    unsupportedUserDefinitions: new Map(),
  };
  // Functions returning pointers (e.g. `char *strcpy(...) {`) are not
  // recognised by the backend's function parser. Detect such same-named
  // definitions textually so the library never silently replaces them.
  const masked = maskLiterals(preprocessedSource);
  const typeBefore = /(?:\b(?:void|char|int|short|long|unsigned|signed|float|double|bit|bool|_Bool|u?int(?:8|16|32)_t|size_t|const|code|data|idata|xdata|pdata|far|static|extern)|\*)\s*$/;
  for (const name of Object.keys(LIBRARY)) {
    for (const match of masked.matchAll(new RegExp(`\\b${name}\\s*\\(`, "gi"))) {
      const start = match.index ?? 0;
      if (!typeBefore.test(masked.slice(Math.max(0, start - 48), start))) continue;
      const close = findClosingParen(masked, start + match[0].length - 1);
      if (close < 0) continue;
      const next = /\S/.exec(masked.slice(close + 1, close + 200))?.[0];
      if (next === ";" || next === ",") state.declared.add(name);
      if (next === "{" && !userFunctions.has(name)) {
        state.unsupportedUserDefinitions.set(
          name,
          `${name}() is defined in this program, but this definition (for example a pointer return type) is not supported by the C51 backend. ` +
            `The built-in library never replaces a user definition; rename or remove your ${name}() to use the built-in ${LIBRARY[name].signature}.`,
        );
      }
    }
  }
  return state;
}

/** Interns a string-literal expression in code memory and returns its label. */
export function internStdlibStringLiteral(state: C51StdlibState | undefined, text: string): string | null {
  if (!state) return null;
  const bytes = decodeCStringLiteralExpression(text);
  return bytes ? internBytes(state, bytes) : null;
}

/** printf() calls the user's putchar(); expose that edge to call-graph checks. */
export function stdlibImplicitCallees(body: string, functions: { has(name: string): boolean }): string[] {
  return !functions.has("printf") && functions.has("putchar") && /\bprintf\s*\(/i.test(body) ? ["putchar"] : [];
}

/**
 * Lowers one library call. The result (if any) is left in A (low) / B (high).
 * `wantResult` is false for expression statements, which lets printf skip its
 * character counter.
 */
export function emitStdlibCall(state: C51StdlibState, rawName: string, rawArgs: string, host: StdlibHost, wantResult: boolean): string[] {
  const name = rawName.toLowerCase();
  const spec = LIBRARY[name];
  const failed = ["clr a", "mov b,#0x0"];
  if (!spec) return failed;
  const unsupported = state.unsupportedUserDefinitions.get(name);
  if (unsupported) {
    host.error(unsupported);
    return failed;
  }
  const args = rawArgs.trim() ? splitArgs(rawArgs) : [];
  if (args.length < spec.minArgs || args.length > spec.maxArgs) {
    const count = Number.isFinite(spec.maxArgs) ? `${spec.minArgs} argument${spec.minArgs === 1 ? "" : "s"}` : `at least ${spec.minArgs} argument`;
    host.error(`${name}() expects ${count} but got ${args.length}: ${spec.signature}.`);
    return failed;
  }
  if (!state.includes.has(spec.header) && !state.declared.has(name) && !state.warned.has(name)) {
    state.warned.add(name);
    host.warning(`${name}() is used without #include <${spec.header}>; the built-in C51 library version (${spec.signature}) is used.`);
  }

  switch (name) {
    case "strlen":
    case "atoi": {
      const source = resolvePointer(state, args[0], host, { fn: name, arg: 1, write: false });
      if (!source) return failed;
      return [...marshal([{ type: "pointer", plan: source, regs: PTR1 }]), `lcall ${need(state, name)}`];
    }
    case "strcpy":
    case "strcat": {
      const dest = resolvePointer(state, args[0], host, { fn: name, arg: 1, write: true });
      const source = resolvePointer(state, args[1], host, { fn: name, arg: 2, write: false });
      if (!dest || !source) return failed;
      return [
        ...marshal([
          { type: "pointer", plan: dest, regs: PTR2 },
          { type: "pointer", plan: source, regs: PTR1 },
        ]),
        `lcall ${need(state, name)}`,
      ];
    }
    case "strcmp": {
      const left = resolvePointer(state, args[0], host, { fn: name, arg: 1, write: false });
      const right = resolvePointer(state, args[1], host, { fn: name, arg: 2, write: false });
      if (!left || !right) return failed;
      return [
        ...marshal([
          { type: "pointer", plan: left, regs: PTR1 },
          { type: "pointer", plan: right, regs: PTR2 },
        ]),
        `lcall ${need(state, "strcmp")}`,
      ];
    }
    case "itoa": {
      const value = integerValue(args[0], host, "itoa(): argument 1 (value)", 2);
      const buffer = resolvePointer(state, args[1], host, { fn: name, arg: 2, write: true });
      const radix = itoaRadix(args[2], host);
      if (!value || !buffer || !radix) return failed;
      return [
        ...marshal([
          { type: "word", value, regs: { lo: "r2", hi: "r3" } },
          { type: "pointer", plan: buffer, regs: PTR2 },
          { type: "byte", value: radix, reg: "r4" },
        ]),
        `lcall ${need(state, "itoa")}`,
      ];
    }
    case "printf":
      return emitPrintf(state, args, host, wantResult);
  }
  return failed;
}

/** Appends the routines used by the program plus the interned string literals. */
export function emitStdlibRoutines(state: C51StdlibState, putchar?: StdlibFunctionLike): string[] {
  if (!state.needed.size && !state.stringData.length) return [];
  const out = ["; ---- C51 string/printf library: only the routines this program uses ----"];
  for (const unit of UNIT_ORDER) {
    if (!state.needed.has(unit)) continue;
    out.push(...(unit === "putc" ? putcRoutine(putchar) : ROUTINES[unit]), "");
  }
  for (const { label, bytes } of state.stringData) {
    out.push(`${label}:`);
    for (let index = 0; index < bytes.length; index += 16) out.push(`db ${bytes.slice(index, index + 16).map(hex8).join(", ")}`);
  }
  out.push("");
  return out;
}

// ---------------------------------------------------------------------------
// printf

export type PrintfConversion = "d" | "u" | "x" | "X" | "c" | "s";
export type PrintfSegment = { kind: "text"; bytes: number[] } | { kind: "conv"; conv: PrintfConversion };

/** Parses a constant printf format (stops at the first NUL like C). */
export function parsePrintfFormat(bytes: number[]): { segments: PrintfSegment[] } | { error: string } {
  const segments: PrintfSegment[] = [];
  let text: number[] = [];
  const nul = bytes.indexOf(0);
  const end = nul >= 0 ? nul : bytes.length;
  for (let index = 0; index < end; index++) {
    const byte = bytes[index];
    if (byte !== 0x25) {
      text.push(byte);
      continue;
    }
    if (index + 1 >= end) return { error: "the format ends with a lone '%'; write %% to print a percent sign." };
    const conv = String.fromCharCode(bytes[++index]);
    if (conv === "%") {
      text.push(0x25);
      continue;
    }
    if ("duxXcs".includes(conv)) {
      if (text.length) segments.push({ kind: "text", bytes: text });
      text = [];
      segments.push({ kind: "conv", conv: conv as PrintfConversion });
      continue;
    }
    if (/[-+ #0-9.*]/.test(conv)) return { error: "flags, field width and precision (for example %5d, %-8s, %08x, %.2f) are not supported; use %d, %u, %x, %X, %c, %s or %%." };
    if (/[hlLqjzt]/.test(conv)) return { error: "length modifiers such as %ld or %hd are not supported; printf prints 16-bit int values only." };
    if (/[fFeEgGaA]/.test(conv)) return { error: `%${conv}: floating-point output is not supported by the C51 printf.` };
    return { error: `unsupported conversion %${conv}; supported conversions are %d, %u, %x, %X, %c, %s and %%.` };
  }
  if (text.length) segments.push({ kind: "text", bytes: text });
  return { segments };
}

type PrintfArgPlan =
  | { conv: "c"; value: ValuePlan }
  | { conv: "d" | "u" | "x" | "X"; value: ValuePlan }
  | { conv: "s"; pointer: PointerPlan };

const NUMBER_ENTRY: Record<"d" | "u" | "x" | "X", { label: string; unit: StdlibUnit }> = {
  d: { label: "__lib_pr_dec", unit: "prdec" },
  u: { label: "__lib_pr_udec", unit: "prnum" },
  x: { label: "__lib_pr_hex", unit: "prnum" },
  X: { label: "__lib_pr_hex_upper", unit: "prnum" },
};

function emitPrintf(state: C51StdlibState, args: string[], host: StdlibHost, wantResult: boolean): string[] {
  const failed = ["clr a", "mov b,#0x0"];
  const formatText = stripParens(args[0]);
  const formatBytes = decodeCStringLiteralExpression(formatText);
  if (!formatBytes) {
    host.error(`printf(): the format must be a constant string literal; got ${shorten(formatText)}.`);
    return failed;
  }
  const parsed = parsePrintfFormat(formatBytes);
  if ("error" in parsed) {
    host.error(`printf(): ${parsed.error}`);
    return failed;
  }
  const conversions = parsed.segments.filter((segment): segment is { kind: "conv"; conv: PrintfConversion } => segment.kind === "conv");
  const values = args.slice(1);
  if (values.length !== conversions.length) {
    host.error(`printf(): the format ${shorten(formatText)} has ${conversions.length} conversion(s), but ${values.length} argument(s) were passed.`);
    return failed;
  }
  const putcharProblem = validatePutchar(host.userFunction("putchar"));
  if (putcharProblem) {
    host.error(putcharProblem);
    return failed;
  }

  const plans: PrintfArgPlan[] = [];
  for (let index = 0; index < conversions.length; index++) {
    const conv = conversions[index].conv;
    const what = `printf(): argument ${index + 2} for %${conv}`;
    if (conv === "s") {
      const pointer = resolvePointer(state, values[index], host, { fn: "printf", arg: index + 2, write: false });
      if (!pointer) return failed;
      plans.push({ conv, pointer });
    } else {
      const value = integerValue(values[index], host, what, conv === "c" ? 1 : 2);
      if (!value) return failed;
      plans.push({ conv, value });
    }
  }

  const out: string[] = [];
  // C evaluates every argument before printf prints anything. Runtime values
  // are evaluated right-to-left and parked on the hardware stack, so they pop
  // off in format order and nested calls cannot clobber them.
  for (let index = plans.length - 1; index >= 0; index--) {
    const plan = plans[index];
    if (plan.conv === "s") {
      if (!plan.pointer.emit) continue;
      out.push(...plan.pointer.emit(), "push acc", "push b");
    } else if ("emit" in plan.value) {
      out.push(...plan.value.emit(), "push acc");
      if (plan.conv !== "c") out.push("push b");
    }
  }

  const counted = wantResult && plans.some((plan) => plan.conv !== "c");
  const counter = counted ? host.tempAddress("__printf_count", 2) : null;
  if (counter != null) out.push(`mov ${hexAddr(counter)},#0x0`, `mov ${hexAddr(counter + 1)},#0x0`);
  let constantCount = 0;
  let planIndex = 0;
  for (const segment of parsed.segments) {
    if (segment.kind === "text") {
      constantCount += segment.bytes.length;
      if (segment.bytes.length <= 3) {
        for (const byte of segment.bytes) out.push(`mov a,#${hex8(byte)}`, `lcall ${need(state, "putc")}`);
      } else {
        const label = internBytes(state, segment.bytes);
        out.push(`mov r3,#${hex8(TAG.code)}`, `mov r2,#high(${label})`, `mov r1,#low(${label})`, `lcall ${need(state, "prstr")}`);
      }
      continue;
    }
    const plan = plans[planIndex++];
    if (plan.conv === "c") {
      out.push("emit" in plan.value ? "pop acc" : `mov a,#${hex8(plan.value.immediate)}`, `lcall ${need(state, "putc")}`);
      constantCount += 1;
    } else if (plan.conv === "s") {
      if (plan.pointer.emit) out.push("pop acc", "mov r2,a", "pop acc", "mov r1,a");
      else if (plan.pointer.immediate) out.push(`mov r1,#${plan.pointer.immediate.low}`, `mov r2,#${plan.pointer.immediate.high}`);
      out.push(`mov r3,#${hex8(TAG[plan.pointer.space])}`, `lcall ${need(state, "prstr")}`);
      if (counter != null) out.push(`add a,${hexAddr(counter)}`, `mov ${hexAddr(counter)},a`, "mov a,b", `addc a,${hexAddr(counter + 1)}`, `mov ${hexAddr(counter + 1)},a`);
    } else {
      if ("emit" in plan.value) out.push("pop acc", "mov r3,a", "pop acc", "mov r2,a");
      else out.push(`mov r2,#${hex8(plan.value.immediate)}`, `mov r3,#${hex8(plan.value.immediate >> 8)}`);
      const entry = NUMBER_ENTRY[plan.conv];
      need(state, entry.unit);
      out.push(`lcall ${entry.label}`);
      if (counter != null) out.push(`add a,${hexAddr(counter)}`, `mov ${hexAddr(counter)},a`, "clr a", `addc a,${hexAddr(counter + 1)}`, `mov ${hexAddr(counter + 1)},a`);
    }
  }
  if (counter != null) {
    out.push(
      `mov a,${hexAddr(counter)}`,
      `add a,#${hex8(constantCount)}`,
      `mov ${hexAddr(counter)},a`,
      `mov a,${hexAddr(counter + 1)}`,
      `addc a,#${hex8(constantCount >> 8)}`,
      "mov b,a",
      `mov a,${hexAddr(counter)}`,
    );
  } else {
    out.push(`mov a,#${hex8(constantCount)}`, `mov b,#${hex8(constantCount >> 8)}`);
  }
  return out;
}

function validatePutchar(putchar: StdlibFunctionLike | undefined): string | null {
  if (!putchar) {
    return 'printf() needs a user-defined output function "int putchar(int ch)" (for example writing SBUF or an LCD), but none is defined in this program.';
  }
  if (putchar.interruptNumber != null) return "putchar() is an interrupt handler and cannot be used by printf().";
  const param = putchar.params[0];
  if (putchar.params.length !== 1 || !param) return "putchar() must take exactly one char/int parameter to be used by printf(): int putchar(int ch).";
  if (param.pointer || param.structName || param.category === "floating" || (param.size ?? 1) > 2) {
    return "putchar() must take a char or int parameter to be used by printf(): int putchar(int ch).";
  }
  if (param.argAddr == null) return "Internal error: putchar() parameter has no IRAM address.";
  return null;
}

// ---------------------------------------------------------------------------
// Argument resolution and register marshalling

type ValuePlan = { immediate: number } | { emit: () => string[] };
type PointerPlan = { space: StdlibPointerSpace; readOnly: boolean; immediate?: { low: string; high: string }; emit?: () => string[] };
type PointerRole = { fn: string; arg: number; write: boolean };
type ArgItem =
  | { type: "pointer"; plan: PointerPlan; regs: { tag: string; hi: string; lo: string } }
  | { type: "word"; value: ValuePlan; regs: { lo: string; hi: string } }
  | { type: "byte"; value: ValuePlan; reg: string };

function need(state: C51StdlibState, unit: StdlibUnit): string {
  const visit = (current: StdlibUnit): void => {
    if (state.needed.has(current)) return;
    state.needed.add(current);
    for (const dependency of UNIT_DEPENDENCIES[current]) visit(dependency);
  };
  visit(unit);
  const labels: Partial<Record<StdlibUnit, string>> = { prstr: "__lib_pr_str", prdec: "__lib_pr_dec", prnum: "__lib_pr_num", udiv: "__lib_udiv16x8" };
  return labels[unit] ?? `__lib_${unit}`;
}

function isRuntime(item: ArgItem): boolean {
  return item.type === "pointer" ? Boolean(item.plan.emit) : "emit" in item.value;
}

/**
 * Evaluates runtime arguments first (all but the last are parked on the stack
 * because evaluating a later argument may itself call a library routine), then
 * loads registers, immediates and constant pointer tags right before LCALL.
 */
function marshal(items: ArgItem[]): string[] {
  const out: string[] = [];
  const runtime = items.filter(isRuntime);
  runtime.forEach((item, index) => {
    if (item.type === "pointer") out.push(...item.plan.emit!());
    else if ("emit" in item.value) out.push(...item.value.emit());
    if (index < runtime.length - 1) out.push("push acc", ...(item.type === "byte" ? [] : ["push b"]));
  });
  runtime.forEach((item, position) => {
    const fromStack = position < runtime.length - 1;
    if (fromStack) return;
    if (item.type === "byte") out.push(`mov ${item.reg},a`);
    else out.push(`mov ${item.regs.lo},a`, `mov ${item.regs.hi},b`);
  });
  for (let index = runtime.length - 2; index >= 0; index--) {
    const item = runtime[index];
    if (item.type === "byte") out.push("pop acc", `mov ${item.reg},a`);
    else out.push("pop acc", `mov ${item.regs.hi},a`, "pop acc", `mov ${item.regs.lo},a`);
  }
  for (const item of items) {
    if (!isRuntime(item)) {
      if (item.type === "pointer" && item.plan.immediate) out.push(`mov ${item.regs.lo},#${item.plan.immediate.low}`, `mov ${item.regs.hi},#${item.plan.immediate.high}`);
      else if (item.type === "word" && "immediate" in item.value) out.push(`mov ${item.regs.lo},#${hex8(item.value.immediate)}`, `mov ${item.regs.hi},#${hex8(item.value.immediate >> 8)}`);
      else if (item.type === "byte" && "immediate" in item.value) out.push(`mov ${item.reg},#${hex8(item.value.immediate)}`);
    }
    if (item.type === "pointer") out.push(`mov ${item.regs.tag},#${hex8(TAG[item.plan.space])}`);
  }
  return out;
}

function resolvePointer(state: C51StdlibState, rawExpr: string, host: StdlibHost, role: PointerRole): PointerPlan | null {
  const text = stripParens(rawExpr);
  const plan = classifyPointer(state, text, host, role);
  if ("error" in plan) {
    host.error(plan.error);
    return null;
  }
  if (role.write && plan.space === "code") {
    host.error(`${role.fn}(): argument ${role.arg} (${shorten(text)}) is in code memory, which is read-only; the destination must be a writable data/idata or xdata char array or pointer.`);
    return null;
  }
  if (role.write && plan.readOnly) {
    host.error(`${role.fn}(): argument ${role.arg} (${shorten(text)}) refers to const data, but ${role.fn}() writes through it.`);
    return null;
  }
  return plan;
}

function classifyPointer(state: C51StdlibState, text: string, host: StdlibHost, role: PointerRole): PointerPlan | { error: string } {
  const where = `${role.fn}(): argument ${role.arg} (${shorten(text)})`;
  const literal = decodeCStringLiteralExpression(text);
  if (literal) {
    const label = internBytes(state, literal);
    return { space: "code", readOnly: true, immediate: { low: `low(${label})`, high: `high(${label})` } };
  }
  if (text.startsWith("'")) return { error: `${where} must be a char pointer, char array or string literal, not a character constant.` };

  const call = parseWholeCall(text);
  if (call) {
    const resultArg = POINTER_RESULT_ARG[call.name];
    if (resultArg == null || host.isUserFunction(call.name)) {
      return { error: `${where}: only the results of strcpy(), strcat() and itoa() can be used as string pointers here.` };
    }
    const innerArgs = splitArgs(call.args);
    if (innerArgs.length !== LIBRARY[call.name].minArgs) return { error: `${where}: ${call.name}() expects ${LIBRARY[call.name].minArgs} arguments.` };
    const inner = classifyPointer(state, stripParens(innerArgs[resultArg]), host, { fn: call.name, arg: resultArg + 1, write: true });
    if ("error" in inner) return inner;
    return { space: inner.space, readOnly: inner.readOnly, emit: () => emitStdlibCall(state, call.name, call.args, host, true) };
  }

  let base = "";
  let offset: string | null = null;
  let addressOf = false;
  let match: RegExpExecArray | null;
  if ((match = /^&\s*([A-Za-z_]\w*)\s*\[([\s\S]+)\]$/.exec(text))) [base, offset] = [match[1], match[2]];
  else if ((match = /^([A-Za-z_]\w*)\s*\+\s*([\s\S]+)$/.exec(text))) [base, offset] = [match[1], match[2]];
  else if ((match = /^&\s*([A-Za-z_]\w*)$/.exec(text))) [base, addressOf] = [match[1], true];
  else if ((match = /^([A-Za-z_]\w*)$/.exec(text))) base = match[1];
  else return { error: `${where}: unsupported string pointer expression; use a string literal, a char array, a char pointer, &array[i], array + i or pointer + i.` };

  const symbol = host.lookup(base.toLowerCase());
  if (!symbol) return { error: `${where}: '${base}' is not a known char array, char pointer or string.` };
  const constOffset = offset == null ? 0 : host.constValue(offset);
  const elementError = (size: number) => ({ error: `${where} must point to char data (1-byte elements), but '${base}' has ${size}-byte elements.` });

  switch (symbol.type) {
    case "codeArray": {
      if (symbol.elementSize !== 1) return elementError(symbol.elementSize);
      if (constOffset != null) {
        const target = constOffset ? `${symbol.label}+${constOffset & 0xffff}` : symbol.label;
        return { space: "code", readOnly: true, immediate: { low: `low(${target})`, high: `high(${target})` } };
      }
      return { space: "code", readOnly: true, emit: () => [...host.emitWord(offset!), `add a,#low(${symbol.label})`, "xch a,b", `addc a,#high(${symbol.label})`, "xch a,b"] };
    }
    case "array": {
      if (symbol.elementSize !== 1) return elementError(symbol.elementSize);
      if (constOffset != null) {
        const address = (symbol.address + constOffset) & 0xffff;
        return { space: symbol.space, readOnly: symbol.isConst, immediate: { low: hex8(address), high: hex8(address >> 8) } };
      }
      return {
        space: symbol.space,
        readOnly: symbol.isConst,
        emit: () => [...host.emitWord(offset!), `add a,#${hex8(symbol.address)}`, "xch a,b", `addc a,#${hex8(symbol.address >> 8)}`, "xch a,b"],
      };
    }
    case "pointer": {
      if (addressOf) return { error: `${where}: &pointer is a pointer to a pointer, not a string.` };
      if (symbol.space !== "ram" && symbol.space !== "xdata" && symbol.space !== "code") {
        return { error: `${where}: ${symbol.space} pointers are not supported by the C51 string library; use data/idata, xdata or code pointers.` };
      }
      if (symbol.isStruct || symbol.elementSize !== 1) return elementError(symbol.elementSize);
      const expression = offset == null ? base : `${base} + (${offset})`;
      return { space: symbol.space, readOnly: symbol.pointeeConst || symbol.space === "code", emit: () => host.emitWord(expression) };
    }
    case "scalar": {
      if (!addressOf || offset != null) return { error: `${where}: '${base}' is not a char array or pointer.` };
      if (symbol.isFloat || symbol.size !== 1) return elementError(symbol.size);
      return { space: symbol.space, readOnly: symbol.isConst, immediate: { low: hex8(symbol.address), high: hex8(symbol.address >> 8) } };
    }
  }
}

function integerValue(rawExpr: string, host: StdlibHost, what: string, maxSize: 1 | 2): ValuePlan | null {
  const text = stripParens(rawExpr);
  if (decodeCStringLiteralExpression(text)) {
    host.error(`${what} expects an integer, but got the string literal ${shorten(text)}.`);
    return null;
  }
  if (host.isFloat(text)) {
    host.error(`${what} expects an integer; float values are not supported here (there is no %f).`);
    return null;
  }
  if (/^[A-Za-z_]\w*$/.test(text)) {
    const symbol = host.lookup(text.toLowerCase());
    if (symbol && symbol.type !== "scalar") {
      host.error(`${what} expects an integer, but '${text}' is ${symbol.type === "pointer" ? "a pointer" : "an array"}.`);
      return null;
    }
  }
  const type = host.integerType(text);
  if (type && type.size > 2) {
    host.error(`${what} expects a 16-bit int; 32-bit long values are not supported (%ld is not implemented).`);
    return null;
  }
  const constant = host.constValue(text);
  if (constant != null) return { immediate: constant & 0xffff };
  return { emit: () => (maxSize === 1 ? host.emitByte(text) : host.emitWord(text)) };
}

function itoaRadix(rawExpr: string, host: StdlibHost): ValuePlan | null {
  const text = stripParens(rawExpr);
  const constant = host.constValue(text);
  if (constant != null) {
    if (constant < 2 || constant > 36) {
      host.error(`itoa(): radix must be in the range 2..36, but got ${constant}.`);
      return null;
    }
    return { immediate: constant };
  }
  const value = integerValue(text, host, "itoa(): argument 3 (radix)", 2);
  if (!value || !("emit" in value)) return value;
  // A radix whose high byte is non-zero is invalid: pass 0, the routine then
  // stores an empty string.
  return {
    emit: () => {
      const ok = host.label("itoa_radix_ok");
      return [...value.emit(), "xch a,b", `jz ${ok}`, "mov b,#0x0", `${ok}:`, "mov a,b"];
    },
  };
}

// ---------------------------------------------------------------------------
// Lexical helpers

/** Decodes one string literal or several adjacent literals ("ab" "cd"). */
export function decodeCStringLiteralExpression(text: string): number[] | null {
  const source = text.trim();
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  let index = 0;
  let literals = 0;
  while (index < source.length) {
    while (index < source.length && /\s/.test(source[index])) index++;
    if (index >= source.length) break;
    if (source[index] !== '"') return null;
    index++;
    let closed = false;
    while (index < source.length) {
      const ch = source[index];
      if (ch === '"') {
        index++;
        closed = true;
        break;
      }
      if (ch === "\n") return null;
      if (ch === "\\") {
        const next = source[index + 1];
        if (next == null) return null;
        if (next === "x") {
          const hex = /^[0-9a-fA-F]+/.exec(source.slice(index + 2))?.[0] ?? "";
          if (!hex) return null;
          bytes.push(Number.parseInt(hex, 16) & 0xff);
          index += 2 + hex.length;
          continue;
        }
        if (/[0-7]/.test(next)) {
          const octal = /^[0-7]{1,3}/.exec(source.slice(index + 1))![0];
          bytes.push(Number.parseInt(octal, 8) & 0xff);
          index += 1 + octal.length;
          continue;
        }
        const escapes: Record<string, number> = { n: 10, r: 13, t: 9, a: 7, b: 8, f: 12, v: 11, e: 27, "\\": 92, '"': 34, "'": 39, "?": 63 };
        bytes.push(escapes[next] ?? (next.charCodeAt(0) & 0xff));
        index += 2;
        continue;
      }
      const codePoint = source.codePointAt(index) ?? 0;
      if (codePoint < 0x80) bytes.push(codePoint);
      else bytes.push(...encoder.encode(String.fromCodePoint(codePoint)));
      index += codePoint > 0xffff ? 2 : 1;
    }
    if (!closed) return null;
    literals++;
  }
  return literals ? bytes : null;
}

function internBytes(state: C51StdlibState, bytes: number[]): string {
  const data = [...bytes, 0];
  const key = data.join(",");
  const existing = state.strings.get(key);
  if (existing) return existing;
  const label = `__lib_str_${state.stringData.length}`;
  state.strings.set(key, label);
  state.stringData.push({ label, bytes: data });
  return label;
}

function findClosingParen(text: string, open: number): number {
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let index = open; index < text.length; index++) {
    const ch = text[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")" && --depth === 0) return index;
  }
  return -1;
}

function splitArgs(text: string): string[] {
  const out: string[] = [];
  let current = "";
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (const ch of text) {
    if (quote) {
      current += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    if (ch === ")" || ch === "]" || ch === "}") depth--;
    if (ch === "," && depth === 0) {
      out.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current.trim());
  return out;
}

function stripParens(text: string): string {
  let out = text.trim();
  while (out.startsWith("(") && findClosingParen(out, 0) === out.length - 1) out = out.slice(1, -1).trim();
  return out;
}

function maskLiterals(source: string): string {
  return source.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (token) => token[0] + " ".repeat(Math.max(0, token.length - 2)) + token[0]);
}

function shorten(text: string): string {
  const flat = text.replace(/\s+/g, " ");
  return flat.length > 48 ? `${flat.slice(0, 45)}...` : flat;
}

function hex8(value: number): string {
  return `0x${(value & 0xff).toString(16)}`;
}

function hexAddr(value: number): string {
  return `0x${(value & 0xffff).toString(16)}`;
}
