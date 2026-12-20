// node apps/web/prototype/v4-opus/check.mjs
// 1. Pure renders: every scene × lens × viewer, every demo step, every selectable item. No throw, no dangling ids.
// 2. The real app.js in jsdom: click through scenes, lenses, demos and the main actions; no errors.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as R from './record.js';
import * as V from './views.js';

let fails = 0;
const fail = (m) => { fails += 1; console.error('FAIL', m); };
const LENSES = ['gather', 'understand', 'shape', 'agree'];

function audit(s, html, where) {
  for (const m of html.matchAll(/data-(?:ref|id)="([^"]+)"/g)) {
    const id = m[1];
    if (['gather', 'understand', 'shape', 'agree', 'newcomer', 'change'].includes(id) || R.SCENES.some((x) => x.id === id)) continue;
    const ok = id.startsWith('src:') ? R.byId(s.sources, id.slice(4)) : R.byId(s.items, id) || R.byId(s.notes, id) || R.byId(s.sources, id);
    if (!ok) fail(`${where}: dangling id ${id}`);
  }
  if (/undefined|NaN|\[object Object\]/.test(html)) fail(`${where}: ${html.match(/.{40}(undefined|NaN|\[object Object\]).{20}/s)?.[0]}`);
  const fogs = (html.match(/class="fog /g) || []).length;
  const expected = R.unclear(s).length;
  if (fogs !== expected) fail(`${where}: ${fogs} fog cards on the map, ${expected} unclear in the record`);
}
function render(s, ui, where) {
  try { const h = V.shell(s, ui); audit(s, h, where); return h; } catch (e) { fail(`${where}: ${e.stack}`); return ''; }
}

let n = 0;
for (const sc of R.SCENES) {
  const s = R.replay(R.sceneEvents(sc.id));
  for (const lens of LENSES) for (const p of R.PEOPLE.filter((x) => !x.newcomer)) {
    render(s, { lens, viewer: p.id, sel: null, scene: sc.id, demo: null }, `${sc.id}/${lens}/${p.id}`); n += 1;
  }
  for (const it of [...s.items.map((i) => i.id), ...s.sources.map((x) => `src:${x.id}`)]) {
    render(s, { lens: 'agree', viewer: 'You', sel: it, scene: sc.id, demo: null }, `${sc.id}/sel ${it}`); n += 1;
  }
}
for (const [id, d] of Object.entries(R.DEMOS)) {
  const log = R.sceneEvents(d.from);
  d.steps.forEach((st, i) => {
    log.push(...st.events);
    const s = R.replay(log);
    render(s, { ...st.ui, sel: null, scene: d.from, demo: { id, step: i } }, `demo ${id} #${i + 1}`); n += 1;
  });
}
console.log(`pure renders: ${n}`);

// ---------------------------------------------------------------- the real app in jsdom
const require = createRequire(new URL('../../package.json', import.meta.url));
const { JSDOM } = require('jsdom');
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'http://127.0.0.1:4763/v4-opus/', pretendToBeVisual: true });
const { window } = dom;
const errors = [];
window.addEventListener('error', (e) => errors.push(e.message));
Object.assign(globalThis, { window, document: window.document, FormData: window.FormData, HTMLElement: window.HTMLElement });
globalThis.CSS = { escape: (x) => String(x).replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`) };
window.HTMLElement.prototype.scrollIntoView = () => {};
await import('./app.js');
const $ = (sel) => window.document.querySelector(sel);
const click = (sel) => {
  const el = $(sel);
  if (!el) { fail(`app: nothing matches ${sel}`); return; }
  if (el.disabled) { fail(`app: ${sel} is disabled`); return; }
  el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
};
const submit = (formSel, fields) => {
  const f = $(formSel);
  if (!f) { fail(`app: no form ${formSel}`); return; }
  for (const [k, v] of Object.entries(fields)) { const i = f.querySelector(`[name="${k}"]`); if (i.type === 'checkbox') i.checked = !!v; else i.value = v; }
  f.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
};
const pill = () => $('.pill').textContent.trim();
const expect = (cond, m) => { if (!cond) fail(`app: ${m} (pill: ${pill()})`); };

expect(pill().includes('2 unclear things block'), 'starts on Shaped');
// Gather from the Idea scene: search, add source, note → turn
click('[data-action="scene"][data-id="idea"]');
click('[data-action="lens"][data-id="gather"]');
click('[data-action="search"]');
expect($('.searched'), 'search result shows');
submit('form[data-form="source"]', { title: 'Support ticket #88', kind: 'note' });
submit('form[data-form="note"]', { text: 'Maybe the badge should pulse' });
click('[data-action="turn"][data-opt="question"]');
click('[data-action="turn"][data-opt="fact"]');
click('[data-action="check"]');
// Shape from Understood: draft the path
click('[data-action="scene"][data-id="understood"]');
click('[data-action="lens"][data-id="shape"]');
click('[data-action="draft-path"]');
expect(window.document.querySelectorAll('.ph').length === 3, 'three parts drafted');
click('[data-action="scope-out"]');
// Agree from Shaped: settle everything the way the seed does, through the UI
click('[data-action="scene"][data-id="shaped"]');
click('[data-action="lens"][data-id="shape"]');
click('[data-action="cost"][data-id="D09"][data-opt="high"]');
click('[data-action="lens"][data-id="agree"]');
click('[data-action="decide"][data-id="U12"][data-opt="3"]');
expect($('.areas'), 'area table renders');
click('[data-action="viewer"]');
const sel = $('select[data-action="viewer"]'); sel.value = 'Theo'; sel.dispatchEvent(new window.Event('change', { bubbles: true }));
click('[data-action="try"][data-id="C3.1"][data-opt="3"]');
click('[data-action="exit"][data-id="U13"][data-opt="assumed"]');
submit('form[data-form="settle"]', { text: 'Older boards load unchanged; Theo checks it on a saved board.' });
sel.value = 'You'; $('select[data-action="viewer"]').value = 'You'; $('select[data-action="viewer"]').dispatchEvent(new window.Event('change', { bubbles: true }));
click('[data-action="exit"][data-id="U10"][data-opt="deferred"]');
submit('form[data-form="settle"]', { text: 'After the handoff pilot.' });
click('[data-action="lens"][data-id="understand"]');
click('[data-action="pick"][data-id="C1.2"]');
click('[data-action="try"][data-id="C1.2"][data-opt="top"]');
click('[data-action="lens"][data-id="agree"]');
expect(pill().startsWith('Clear'), 'ready after settling through the UI');
click('[data-action="agree"]');
expect(pill().startsWith('Agreed v1'), 'agreed v1 through the UI');
// Raise from the item sheet, then explain-back
click('[data-action="select"][data-id="D08"]');
submit('form[data-form="raise"]', { text: 'Does keyboard focus return to the list?', blocks: true });
expect(pill().includes('1 unclear thing blocks'), 'a raised blocking question reopens the plan');
click('[data-action="lens"][data-id="understand"]');
submit('form[data-form="explain"]', { text: 'Every item that needs a teammate is reachable, and the badge counts each action once.' });
expect($('.expl'), 'explain-back result shows');
// Both demos to the end
for (const d of Object.keys(R.DEMOS)) {
  click(`[data-action="demo"][data-id="${d}"]`);
  while ($('[data-action="demo-next"]')) click('[data-action="demo-next"]');
  expect($('.demobar'), `demo ${d} shows its bar`);
  click('[data-action="demo-end"]');
}
expect(pill().startsWith('Agreed v2'), 'change demo ends at Agreed v2');
// Escape closes the sheet
click('[data-action="select"][data-id="G1"]');
window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
expect(!$('.sheet'), 'Escape closes the sheet');
for (const e of errors) fail(`window error: ${e}`);

console.log(fails ? `${fails} failure(s)` : 'all checks passed');
process.exit(fails ? 1 : 0);
