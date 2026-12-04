import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync(new URL("../src/ui/logicEditor.ts", import.meta.url), "utf8");
const required = [
  'code === "KeyZ" && !editingText',
  'event.shiftKey ? redo() : undo()',
  'code === "KeyY" && !editingText',
  'code === "KeyX" && !editingText',
  'cutSelection()',
  'code === "KeyV" && !editingText',
  'pasteSelection()',
  'Ctrl+Z',
  'Ctrl+X',
  'Ctrl+V',
];
for (const token of required) assert.ok(source.includes(token), `Missing shortcut contract: ${token}`);
assert.ok(source.includes('window.addEventListener("keydown", onKeyDown, true)'), "Shortcuts must be layout-independent and captured at window level");
console.log(`Shortcut v13/v22 contract PASS: ${required.length + 1} checks`);
