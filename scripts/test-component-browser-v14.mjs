import fs from 'node:fs';
import assert from 'node:assert/strict';

const editor = fs.readFileSync(new URL('../src/ui/logicEditor.ts', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

const checks = [
  ['Multisim-style browser exists', editor.includes('function openComponentBrowser')],
  ['old category popup removed', !editor.includes('function openComponentCategoryMenu')],
  ['toolbar category buttons are icon-only', editor.includes('toolbarButton("", "", `Відкрити групу компонентів')],
  ['Place menu exists', editor.includes('menuButton("Розміщення")')],
  ['Ctrl+W opens component browser', editor.includes('code === "KeyW"') && editor.includes('openComponentBrowser();')],
  ['database/group/family/search controls exist', ((['База даних', 'Група', 'Сімейство', 'Пошук'].every((value) => editor.includes(value))) || (['Database:', 'Група', 'Family:', 'Пошук'].every((value) => editor.includes(value))))],
  ['in-use selector exists', editor.includes('logicInUseSelect')],
  ['preset values flow into placement', editor.includes('pendingPlacementProps') && editor.includes('Object.assign(component.props, pendingPlacementProps)')],
  ['definition-driven analog previews exist', editor.includes('const analog = getAnalogDefinition(kind)') && !editor.includes('["A_NPN", "A_PNP", "A_PHOTOTRANSISTOR"].includes(kind)')],
  ['browser styling exists', css.includes('.logicComponentBrowserCenter') && css.includes('.logicComponentBrowserPreview')],
];

for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log(`Component browser v14 contract PASS: ${checks.length} checks`);
