// v4-opus · app.js
// The only DOM code. Every action appends an event to the log, the state is replayed, and the page re-renders.

import * as R from './record.js';
import * as V from './views.js';

const LENS_OF_SCENE = { idea: 'gather', gathered: 'gather', understood: 'understand', shaped: 'understand', agreed: 'agree' };
const ui = { lens: 'understand', viewer: 'You', sel: null, scene: 'shaped', demo: null, exit: null, pick: null, extra: 0 };
let base = R.sceneEvents(ui.scene);
let log = [...base];
let s = R.replay(log);

const app = document.getElementById('app');
const live = document.getElementById('live');
const say = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };

function dispatch(...events) {
  for (const e of events) log.push({ at: s.now, by: ui.viewer, ...e });
  s = R.replay(log);
  ui.extra = ui.demo ? 0 : log.length - base.length;
  render();
}

function render() {
  const a = document.activeElement;
  const key = a && a.dataset && a.dataset.action ? `${a.dataset.action}|${a.dataset.id || ''}|${a.dataset.opt || ''}` : null;
  const scrollPane = app.querySelector('.panel')?.scrollTop || 0;
  app.innerHTML = V.shell(s, ui);
  app.querySelector('.panel').scrollTop = scrollPane;
  if (key) {
    const [act, id, opt] = key.split('|');
    const el = [...app.querySelectorAll(`[data-action="${act}"]`)].find((x) => (x.dataset.id || '') === id && (x.dataset.opt || '') === opt && !x.disabled);
    (el || app.querySelector('.pane-h'))?.focus({ preventScroll: true });
  }
  if (ui.sel) app.querySelector('.sheet')?.scrollIntoView({ block: 'nearest' });
}

function setScene(id) {
  ui.scene = id;
  ui.demo = null;
  ui.sel = null;
  ui.exit = null;
  ui.pick = null;
  ui.lens = LENS_OF_SCENE[id];
  if (R.person(ui.viewer)?.newcomer) ui.viewer = 'You';
  base = R.sceneEvents(id);
  log = [...base];
  s = R.replay(log);
  ui.extra = 0;
  render();
  say(`Replayed the record to ${R.SCENES.find((x) => x.id === id).label}`);
}

function startDemo(id) {
  const d = R.DEMOS[id];
  base = R.sceneEvents(d.from);
  log = [...base];
  ui.scene = d.from;
  ui.demo = { id, step: -1 };
  ui.sel = null;
  ui.exit = null;
  demoStep();
}
function demoStep() {
  const d = R.DEMOS[ui.demo.id];
  ui.demo.step += 1;
  const st = d.steps[ui.demo.step];
  log.push(...st.events);
  s = R.replay(log);
  Object.assign(ui, { viewer: st.ui.viewer, lens: st.ui.lens, sel: null, pick: st.ui.focus === 'try' ? 'C3.1' : ui.pick });
  render();
  if (st.ui.focus) app.querySelector(st.ui.focus === 'try' ? '#check' : '.explain')?.scrollIntoView({ block: 'center' });
  say(st.caption);
}

function seedOf(type, from, to) {
  const all = R.seedEvents();
  const i = all.findIndex((e) => e.type === 'scene' && e.scene === from);
  const j = all.findIndex((e) => e.type === 'scene' && e.scene === to);
  return all.slice(i + 1, j).filter((e) => type.includes(e.type));
}

const nextD = () => `D${String(Math.max(0, ...R.items(s, 'decision').map((d) => Number(d.id.slice(1)))) + 1).padStart(2, '0')}`;

const ACT = {
  lens: (el) => { ui.lens = el.dataset.id; ui.exit = null; render(); app.querySelector('.pane-h')?.focus({ preventScroll: true }); },
  select: (el) => { ui.sel = ui.sel === el.dataset.id ? null : el.dataset.id; ui.exit = null; render(); },
  close: () => { ui.sel = null; render(); },
  scene: (el) => setScene(el.dataset.id),
  demo: (el) => startDemo(el.dataset.id),
  'demo-next': () => demoStep(),
  'demo-end': () => { ui.demo = null; ui.extra = log.length - base.length; render(); },
  search: () => dispatch(...seedOf(['search'], 'idea', 'gathered').map((e) => ({ ...e, at: s.now }))),
  'draft-path': () => dispatch(...seedOf(['draft'], 'understood', 'shaped').map((e) => ({ ...e, at: s.now }))),
  check: (el) => dispatch({ type: 'check', source: el.dataset.id }),
  react: (el) => dispatch({ type: 'react', id: el.dataset.id, verdict: el.dataset.opt }),
  try: (el) => dispatch({ type: 'try', c: el.dataset.id, choice: el.dataset.opt }),
  pick: (el) => { ui.pick = el.dataset.id; render(); },
  cost: (el) => dispatch({ type: 'cost', id: el.dataset.id, cost: el.dataset.opt }),
  'scope-out': (el) => dispatch({ type: 'scope', id: el.dataset.id, in: false }),
  'scope-in': (el) => dispatch({ type: 'scope', id: el.dataset.id, in: true }),
  decide: (el) => {
    const q = R.byId(s.items, el.dataset.id);
    const o = q.options.find((x) => x.id === el.dataset.opt);
    const rest = q.options.filter((x) => x.id !== o.id);
    const id = nextD();
    ui.exit = null;
    dispatch({ type: 'settle', q: q.id, how: 'decided', option: o.id, decision: { id, part: q.part, text: `${q.text.replace(/\?$/, '')}: ${o.label}`.slice(0, 90), why: q.recommended?.option === o.id ? q.recommended.why : `${ui.viewer} chose it.`, rejected: rest.map((r) => ({ text: r.label, why: `${ui.viewer} chose ${o.label}` })), cost: 'low' } });
  },
  exit: (el) => { ui.exit = ui.exit?.q === el.dataset.id && ui.exit.how === el.dataset.opt ? null : { q: el.dataset.id, how: el.dataset.opt }; render(); app.querySelector('.exitform input')?.focus(); },
  block: (el) => { const q = R.byId(s.items, el.dataset.id); dispatch({ type: 'block', q: q.id, blocks: !q.blocks }); },
  agree: () => dispatch({ type: 'agree' }),
  turn: (el) => {
    const n = R.byId(s.notes, el.dataset.id);
    const k = el.dataset.opt;
    const id = { fact: `N${10 + s.items.length}`, goal: `G${1 + R.items(s, 'goal').length}`, question: null, out: `O${10 + s.items.length}` }[k];
    if (k === 'question') return dispatch({ type: 'raise', q: { on: null, blocks: false, owner: R.EPIC.owner, origin: 'asked', fromNote: n.id, text: n.text, options: [] } });
    const item = k === 'out' ? { id, kind: 'scope', in: false, text: n.text } : { id, kind: k, text: n.text, sources: [] };
    dispatch({ type: 'turn', note: n.id, item });
  },
  viewer: () => {},
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled || el.tagName === 'SELECT') return;
  const f = ACT[el.dataset.action];
  if (f) { e.preventDefault(); f(el); }
});
app.addEventListener('keydown', (e) => {
  const el = e.target.closest('.sent[data-action]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.select(el); }
});
app.addEventListener('change', (e) => {
  if (e.target.dataset.action === 'viewer') { ui.viewer = e.target.value; ui.exit = null; render(); say(`Viewing as ${ui.viewer}`); }
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const data = Object.fromEntries(new FormData(f).entries());
  const text = String(data.text || data.title || '').trim();
  if (!text) return;
  const kind = f.dataset.form;
  if (kind === 'note') dispatch({ type: 'note', id: `n${s.notes.length + 1}`, text });
  if (kind === 'source') dispatch({ type: 'source', source: { id: `x${s.sources.length + 1}`, kind: data.kind, title: text, origin: `Added by ${ui.viewer}`, excerpt: text } });
  if (kind === 'explain') dispatch({ type: 'explain', text });
  if (kind === 'out') dispatch({ type: 'item', item: { id: `O${10 + s.items.length}`, kind: 'scope', in: false, text } });
  if (kind === 'raise') {
    const on = R.byId(s.items, f.dataset.id);
    dispatch({ type: 'raise', q: { on: on.id, part: R.column(s, on) === 'now' || R.column(s, on) === 'then' ? null : R.column(s, on), blocks: !!data.blocks, owner: R.ownerOf(on.owner || on.deciders?.[0] || on.acceptedBy || on.by), origin: 'asked', text, options: [] } });
  }
  if (kind === 'settle') {
    ui.exit = null;
    const q = R.byId(s.items, f.dataset.id);
    const decision = f.dataset.opt === 'decided' ? { id: nextD(), part: q.part, text, why: `${ui.viewer} decided it.`, rejected: [], cost: 'low' } : undefined;
    dispatch({ type: 'settle', q: q.id, how: f.dataset.opt, text, decision });
  }
});

// Hover or focus a sentence, row or card: everything with the same identity lights up, on the map and in the panel.
function hl(id, on) { if (id) for (const x of app.querySelectorAll(`[data-ref="${CSS.escape(id)}"]`)) x.classList.toggle('hl', on); }
app.addEventListener('mouseover', (e) => { const el = e.target.closest('[data-ref]'); if (el) hl(el.dataset.ref, true); });
app.addEventListener('mouseout', (e) => { const el = e.target.closest('[data-ref]'); if (el) hl(el.dataset.ref, false); });
app.addEventListener('focusin', (e) => { const el = e.target.closest('[data-ref]'); if (el) hl(el.dataset.ref, true); });
app.addEventListener('focusout', (e) => { const el = e.target.closest('[data-ref]'); if (el) hl(el.dataset.ref, false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.sel) { ui.sel = null; render(); } });

render();
