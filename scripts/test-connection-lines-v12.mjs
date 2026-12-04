import assert from 'node:assert/strict';
import fs from 'node:fs';

const editor = fs.readFileSync(new URL('../src/ui/logicEditor.ts', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

assert.equal(editor.includes('toolbarButton("⌖", "Вибір"'), false, 'Select toolbar button must be removed');
assert.equal(editor.includes('toolbarButton("⌁", "По повітрю"'), false, 'Airwire toolbar button must be removed');
assert.equal(editor.includes('toolbarButton("✕", "Видалити"'), false, 'Delete toolbar button must be removed');
assert.equal(editor.includes('toolbarButton("╱", "Дріт"'), false, 'Wire toolbar button must be removed');

assert.match(editor, /handlePinClick\(endpoint, event\.shiftKey \? "air" : "wire"\)/, 'Shift+click must start a logical connection');
assert.match(editor, /Створити логічне з’єднання \(connection line\)/, 'Pin context menu must expose logical connection creation');
assert.match(editor, /if \(mode === "wire"\) pruneSatisfiedAirwires\(\)/, 'Routed wires must prune satisfied connection lines');
assert.match(editor, /wire\.mode !== "air" \|\| !isAirwireSatisfied\(wire\)/, 'Satisfied connection lines must be removed');
assert.match(editor, /wire\.mode === "air"\) continue;/, 'Logical connection lines must not count as routed wire paths');

assert.match(css, /\.logicWireGroup\.air\s*\{\s*pointer-events:\s*none;/s, 'Connection lines must be non-interactive');
assert.match(css, /\.logicAirwire\s*\{[^}]*pointer-events:\s*none;/s, 'Connection-line stroke must be non-selectable');
assert.match(editor, /renderConnectionLabel\(from, to, name, true\)/, 'Connection lines must display their NET name at endpoints');

console.log('v12 toolbar and Altium-style connection-line contract: PASS (12 assertions)');
