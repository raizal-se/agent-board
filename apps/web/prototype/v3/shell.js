// v3 prototype · shell.js
// Boot, the frame (header, tabs, phone bottom bar, demo panel), rendering, and every event handler.
// Views are functions of (store.state, store.ui) that return HTML; this file re-renders on each change
// and puts focus back where it was (or where the store asks).
import * as R from './rules.js';
import { createStore, VIEWERS, SCENARIOS, SCRIPT_EDITS } from './store.js';
import { forYouView, contextAbout } from './for-you.js';
import { planView } from './plan.js';
import { progressView } from './progress.js';
import { sheetView, resolveSheet, dialogView } from './sheet.js';

// ---------------------------------------------------------------- HTML helpers (shared by every view)
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(v) {
  return String(v).replace(/[&<>"']/g, (c) => ESC[c]);
}
class Raw {
  constructor(h) { this.h = h; }
  toString() { return this.h; }
}
export function raw(h) {
  return new Raw(h);
}
function val(v) {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.h;
  if (Array.isArray(v)) return v.map(val).join('');
  return esc(v);
}
/** Tagged template: interpolations are escaped unless they come from html`` or raw(). */
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += val(vals[i]) + strings[i + 1];
  return new Raw(out);
}

// One stroke width, one grid (24), drawn here: no glyphs or emoji stand in for icons.
const ICONS = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  question: '<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.7-2.8 2.7"/><path d="M12 17h.01"/>',
  warn: '<path d="M10.3 4.2 2.6 17.6A2 2 0 0 0 4.3 20.6h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4"/><path d="M12 17h.01"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  ext: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  send: '<path d="M21 3 10.5 13.5"/><path d="m21 3-6.5 18-4-7.5L3 9.5Z"/>',
  clip: '<path d="m20.5 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><path d="m6.3 6.3 2.1 2.1M15.6 15.6l2.1 2.1M6.3 17.7l2.1-2.1M15.6 8.4l2.1-2.1"/>',
  pencil: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  offline: '<path d="m3 3 18 18"/><path d="M6.4 6.4A6.5 6.5 0 0 0 9 19h8.5c.5 0 1-.1 1.4-.2"/><path d="M21.4 16.6A4.5 4.5 0 0 0 17.5 10h-1.3A6.5 6.5 0 0 0 10 5.1"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  ring: '<circle cx="12" cy="12" r="9"/>',
  half: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/>',
  dot: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  chat: '<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2Z"/>',
  inbox: '<path d="M21 12h-5l-2 3h-4l-2-3H3"/><path d="M5.5 5.1 3 12v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6l-2.5-6.9A2 2 0 0 0 16.6 4H7.4a2 2 0 0 0-1.9 1.1Z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  bars: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
};
export function icon(name, cls = '') {
  return raw(`<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`);
}

// Chips always carry text; colour and icon only repeat it.
const CHIP = {
  Done: ['ok', 'check'], 'In progress': ['info', 'half'], Ready: ['accent', 'dot'], Waiting: ['muted', 'clock'],
  Agreed: ['ok', 'check'], Draft: ['muted', 'pencil'], Changed: ['warn', 'dot'],
  Blocks: ['warn', 'question'], "Doesn't block": ['muted', 'minus'], Decided: ['info', 'check'],
  Met: ['ok', 'check'], Missed: ['bad', 'warn'], 'Not measured': ['muted', 'question'],
  'At risk': ['bad', 'warn'], Unknown: ['info', 'question'], 'On track': ['ok', 'check'],
};
export function chip(state, text) {
  const [tone, ic] = CHIP[state] || ['muted', 'ring'];
  return html`<span class="chip chip-${tone}" data-chip="${state}">${icon(ic)}<span>${text || state}</span></span>`;
}
const LINE_ICON = { Done: 'check', Unknown: 'question', 'At risk': 'warn', 'On track': 'check' };
export const lineIcon = (k) => icon(LINE_ICON[k] || 'ring');

/** A link-styled button that opens an item in the sheet. */
export function open(id, text, extra = '') {
  return html`<button type="button" class="link ${extra}" data-act="open" data-id="${id}" data-key="open-${id}-${keyOf(text)}">${text}</button>`;
}
const keyOf = (t) => String(t instanceof Raw ? t.h : t).replace(/<[^>]+>/g, '').replace(/[^\w]+/g, '_').slice(0, 40);

/** An action button. Not ready → aria-disabled, still focusable, with its reason on hover and focus. */
export function actBtn({ label, act = 'perform', data = {}, ready = true, why = '', primary = false, key, test }) {
  const attrs = Object.entries(data).filter(([, v]) => v != null).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
  const k = key || `act-${act}-${Object.values(data).join('-')}`;
  const t = test ? ` data-test="${esc(test)}"` : '';
  const cls = `btn${primary ? ' primary' : ''}`;
  if (ready) return raw(`<button type="button" class="${cls}" data-act="${act}"${attrs}${t} data-key="${esc(k)}">${val(label)}</button>`);
  const wid = `why-${k.replace(/[^\w-]/g, '_')}`;
  return raw(`<span class="act-wrap"><button type="button" class="${cls}" aria-disabled="true" aria-describedby="${wid}" data-act="${act}"${attrs}${t} data-why="${esc(why)}" data-key="${esc(k)}">${val(label)}</button><span class="why" id="${wid}">${esc(why)}</span></span>`);
}

/** A receipt shown where the action happened (Plan, Progress, a sheet). For you shows it in the list instead. */
export function receiptBanner(ctx, where) {
  const { s, ui } = ctx;
  const r = ui.banner ? ui.receipts.find((x) => x.key === ui.banner && x.viewer === s.viewer && x.where === where) : null;
  if (!r) return '';
  return html`<div class="banner" tabindex="-1" data-key="${r.key}" data-test="receipt-banner">${icon('check', 'ok')}<p>${R.receiptText(s, r, s.viewer)}</p></div>`;
}

/** Sentence diff: the old and new sentence, changed words marked (and named for screen readers). */
export function diffView(before, after) {
  const d = R.wordDiff(before, after);
  const del = d.filter((x) => x.op !== '+').map((x) => (x.op === '-' ? html`<del>${x.text}</del>` : x.text));
  const ins = d.filter((x) => x.op !== '-').map((x) => (x.op === '+' ? html`<ins>${x.text}</ins>` : x.text));
  return html`<div class="diff" data-test="diff">
    <p class="diff-old">${icon('minus')}<span class="sr-only">Before: </span><span>${del}</span></p>
    <p class="diff-new">${icon('plus')}<span class="sr-only">After: </span><span>${ins}</span></p>
  </div>`;
}

// ---------------------------------------------------------------- the frame
const mq = matchMedia('(max-width: 640px)');
const TABS = [['for-you', 'For you', 'inbox'], ['plan', 'Plan', 'list'], ['progress', 'Progress', 'bars']];

function header(ctx) {
  const { s, phone } = ctx;
  const line = R.epicLine(s);
  const viewAs = html`<label class="viewas"><span class="${phone ? 'sr-only' : ''}">View as</span>
    <select id="viewas" data-key="viewas" aria-label="View as">${VIEWERS.map((v) => html`<option value="${v}" ${v === s.viewer ? 'selected' : ''}>${v}</option>`)}</select></label>`;
  const demo = html`<button type="button" class="btn ghost demo-btn" data-act="demo" aria-expanded="${ctx.ui.demoOpen ? 'true' : 'false'}" aria-controls="demo" data-key="demo-btn" data-test="demo">${icon('sliders')}<span class="${phone ? 'sr-only' : ''}">Demo</span></button>`;
  if (phone) {
    const w = line.worst;
    return html`<header class="top" ${ctx.inert}><div class="top-in">
      <h1 class="epic-title">${s.epic.title}</h1>
      <button type="button" class="worst worst-${w === 'At risk' ? 'bad' : w === 'Unknown' ? 'info' : 'ok'}" data-act="epic" data-line="worst" data-key="epic-worst" data-test="epic-worst" aria-label="${w} ${line.worstCount || ''}: open Progress">${lineIcon(w)}<span>${w === 'On track' ? 'On track' : line.worstCount}</span>${icon('chev')}</button>
      <div class="top-tools">${viewAs}${demo}</div>
    </div></header>`;
  }
  const eb = (key, ic, n, text, tone) => html`<button type="button" class="eb eb-${tone}${n ? '' : ' zero'}" data-act="epic" data-line="${key}" data-key="epic-${key}" data-test="epic-${key}">${icon(ic)}<span>${text}</span></button>`;
  return html`<header class="top" ${ctx.inert}><div class="top-in">
    <h1 class="epic-title">${s.epic.title}</h1>
    <div class="eline-btns" role="group" aria-label="Epic line">
      ${eb('done', 'check', line.done.count, `${line.done.short} done`, 'ok')}
      ${eb('unknown', 'question', line.unknown.count, `${line.unknown.count} unknown`, 'info')}
      ${line.risk.onTrack ? eb('risk', 'check', 1, 'On track', 'ok') : eb('risk', 'warn', line.risk.count, `${line.risk.count} at risk`, 'bad')}
    </div>
    <div class="top-tools">${viewAs}${demo}</div>
  </div></header>`;
}

function tabButtons(ctx) {
  const { s, ui, phone } = ctx;
  const n = R.count(s, s.viewer);
  return TABS.map(([id, label, ic]) => html`<button type="button" role="tab" id="tab-${id}" class="tab" aria-selected="${ui.tab === id ? 'true' : 'false'}" aria-controls="panel" data-act="tab" data-tab="${id}" data-rove data-key="tab-${id}" data-test="tab-${id}">
      ${phone ? icon(ic) : ''}<span class="tab-label">${label}</span>${id === 'for-you' ? html`<span class="badge${n ? '' : ' zero'}" data-test="badge" aria-label="${n} need you">${n}</span>` : ''}</button>`);
}
export function asOf(s, short = false) {
  return html`<span class="asof" data-test="asof">${s.online ? '' : html`${icon('offline')}<span>Offline · </span>`}as of ${short ? R.clock(s.now) : s.now}</span>`;
}

function tabBar(ctx) {
  return html`<nav class="tabbar" aria-label="Views" ${ctx.inert}><div class="tabbar-in">
    <div role="tablist" aria-label="Views" data-roving="tabs">${tabButtons(ctx)}</div>
    ${asOf(ctx.s)}
  </div></nav>`;
}

function bottomBar(ctx) {
  return html`<nav class="bottombar" aria-label="Views" ${ctx.inert}>
    <div role="tablist" aria-label="Views" data-roving="tabs">${tabButtons(ctx)}</div>
    <button type="button" class="tab ask" data-act="ask" data-key="ask" data-test="ask">${icon('chat')}<span class="tab-label">Ask</span></button>
  </nav>`;
}

function demoPanel(ctx) {
  const { s, ui } = ctx;
  const crit = ui.demoCrit && R.byId(s.criteria, ui.demoCrit) ? ui.demoCrit : s.criteria[0]?.id;
  const rc = R.risks(s).some((r) => r.id === 'rc1');
  const ev = (name, label, ready, why, data = {}) => actBtn({ label, act: 'script', data: { script: name, ...data }, ready, why, key: `script-${name}-${Object.values(data).join('-')}`, test: `script-${name}${data.mode ? '-' + data.mode : ''}${data.arg ? '-' + data.arg : ''}` });
  return html`<section id="demo" class="demo" aria-labelledby="demo-title" data-test="demo-panel">
    <div class="demo-head"><h2 id="demo-title">Demo</h2>
      <button type="button" class="icon-btn" data-act="demo" aria-label="Close demo" data-key="demo-close">${icon('close')}</button></div>
    <fieldset class="demo-group"><legend>Scenario</legend>
      <div class="demo-row">${Object.entries(SCENARIOS).map(([k, label]) => html`<button type="button" class="btn small" aria-pressed="${s.scenario === k ? 'true' : 'false'}" data-act="load" data-scenario="${k}" data-key="load-${k}" data-test="load-${k}">${label}</button>`)}</div>
    </fieldset>
    <fieldset class="demo-group"><legend>Scripted events · as ${s.viewer}</legend>
      <div class="demo-row">
        ${ev('agentDraftsPlan', 'Agent drafts plan', R.planState(s) === 'Empty', 'The plan already has a draft')}
        ${ev('addQuestionsForYou', 'Add 3 questions for You', s.tasks.length > 0, 'There are no tasks yet')}
        ${ev('editDirection', 'Edit direction', !!s.epic.direction, 'There is no direction yet')}
        ${ev('editContract', "Edit OR-2's contract", !!R.taskOf(s, 'OR-2'), 'There are no tasks yet', { arg: 'OR-2' })}
        ${ev('editContract', "Edit OR-5's contract", !!R.taskOf(s, 'OR-5'), 'There are no tasks yet', { arg: 'OR-5' })}
        ${ev('rcRerunPasses', 'rc.1 re-run passes', rc, 'rc.1 has not failed')}
        ${ev('leaveAndReturn', 'Leave and return', true, '')}
      </div>
      <div class="demo-row demo-edit">
        <label for="demo-crit">Edit a criterion</label>
        <select id="demo-crit" data-key="demo-crit" ${s.criteria.length ? '' : 'disabled'}>${s.criteria.map((c) => html`<option value="${c.id}" ${c.id === crit ? 'selected' : ''}>${c.id}</option>`)}</select>
        ${ev('editCriterion', 'Wording only', !!crit && !!SCRIPT_EDITS, 'There are no criteria yet', { mode: 'wording' })}
        ${ev('editCriterion', 'Material', !!crit, 'There are no criteria yet', { mode: 'material' })}
      </div>
    </fieldset>
    <p class="caption">Illustrative demo data. Scripted events act as the person in View as; contract edits come from Theo's agent. Nothing leaves this page.</p>
  </section>`;
}

function layout(ctx) {
  const { ui, phone } = ctx;
  const sheet = ui.sheet ? resolveSheet(ctx.s, ui.sheet) : null;
  ctx.inert = phone && sheet ? raw('inert') : '';
  const view = ui.tab === 'plan' ? planView(ctx) : ui.tab === 'progress' ? progressView(ctx) : forYouView(ctx);
  return html`
    ${header(ctx)}
    ${phone ? '' : tabBar(ctx)}
    <main id="main" class="main${sheet && !phone ? ' with-sheet' : ''}" ${ctx.inert}>
      <div role="tabpanel" id="panel" class="panel panel-${ui.tab}" aria-labelledby="tab-${ui.tab}" data-test="panel-${ui.tab}">${view}</div>
    </main>
    ${sheet ? sheetView(ctx, sheet) : ''}
    ${phone ? bottomBar(ctx) : ''}
    ${ui.demoOpen ? demoPanel(ctx) : ''}`;
}

// ---------------------------------------------------------------- render
const params = new URLSearchParams(location.search);
const scen = SCENARIOS[params.get('scenario')] ? params.get('scenario') : 'delivery';
const store = createStore({ scenario: scen, viewer: params.get('viewer') || 'You', tab: ['for-you', 'plan', 'progress'].includes(params.get('tab')) ? params.get('tab') : undefined });
const app = document.getElementById('app');
const live = document.getElementById('live');
let prevSheet = null;
window.__v3 = { store, R };

function announce(text) {
  if (!text) return;
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = text; });
}

function render() {
  const s = store.state;
  const ui = store.ui;
  const ctx = { store, s, ui, phone: mq.matches };
  const active = document.activeElement;
  const key = ui.focusKey || (active && app.contains(active) ? active.dataset.key : null);
  const explicit = !!ui.focusKey;
  const wasInSheet = !!(active && active.closest && active.closest('.sheet'));
  const hadFocus = !!(active && app.contains(active) && active !== app);
  const sel = active && /^(INPUT|TEXTAREA)$/.test(active.tagName) && active.type !== 'radio' && active.type !== 'checkbox' ? [active.selectionStart, active.selectionEnd] : null;
  const scrolls = {};
  app.querySelectorAll('[data-scroll]').forEach((el) => { scrolls[el.dataset.scroll] = el.scrollTop; });
  const winY = window.scrollY;

  app.innerHTML = layout(ctx).h;
  const sheetEl = app.querySelector('.sheet');
  if (sheetEl && ui.sheet !== prevSheet) sheetEl.classList.add('enter');
  prevSheet = ui.sheet || null;

  app.querySelectorAll('[data-scroll]').forEach((el) => { if (scrolls[el.dataset.scroll] != null) el.scrollTop = scrolls[el.dataset.scroll]; });
  if (!explicit) window.scrollTo(0, winY);
  // Roving lists: exactly one tab stop each (the current item, else the first).
  app.querySelectorAll('[data-roving]').forEach((list) => {
    const items = [...list.querySelectorAll('[data-rove]')];
    const cur = items.find((x) => x.matches('[aria-selected="true"],[aria-current="true"],[aria-expanded="true"]')) || items[0];
    items.forEach((x) => { x.tabIndex = x === cur ? 0 : -1; });
  });
  if (key) {
    // Same key can exist in the sheet and in the panel behind it: look where focus was first.
    const q = `[data-key="${CSS.escape(key)}"]`;
    const scopes = sheetEl && (wasInSheet || (explicit && ui.sheet)) ? [sheetEl, app] : [app.querySelector('#main'), app];
    const el = scopes.map((sc) => sc && sc.querySelector(q)).find(Boolean);
    if (el) {
      el.focus({ preventScroll: !explicit });
      if (explicit) el.scrollIntoView({ block: 'nearest' });
      if (sel && el.setSelectionRange) try { el.setSelectionRange(...sel); } catch { /* not a text input */ }
      if (el.matches('[data-rove]')) el.closest('[data-roving]').querySelectorAll('[data-rove]').forEach((x) => { x.tabIndex = x === el ? 0 : -1; });
    }
  }
  // Focus never falls to the page: the sheet title, else the panel's first heading.
  if ((key || hadFocus) && (!document.activeElement || document.activeElement === document.body)) {
    const h = sheetEl ? sheetEl.querySelector('[data-key="sheet-title"]') : app.querySelector('#panel h2, #panel h3');
    if (h) { if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  ui.focusKey = null;
  if (ui.announce) { announce(ui.announce); ui.announce = ''; }
  syncUrl();
  document.title = `${R.count(s, s.viewer) ? `(${R.count(s, s.viewer)}) ` : ''}${s.epic.title} · Agent Board`;
  const errs = R.devAssert(s);
  if (errs.length) console.error('[v3 dev assertion]', errs.join(' | '));
}

function syncUrl() {
  const s = store.state;
  const p = new URLSearchParams({ scenario: s.scenario, viewer: s.viewer, tab: store.ui.tab });
  const hash = store.ui.sheet ? `#${encodeURIComponent(store.ui.sheet)}` : '';
  history.replaceState(null, '', `${location.pathname}?${p}${hash}`);
}

// ---------------------------------------------------------------- actions
// Opening an item from inside a sheet stacks it; Back or Escape returns to the sheet before it.
function openSheet(id, from) {
  const ui = store.ui;
  const stack = ui.sheet && ui.sheet !== id && from !== 'ask' ? [...(ui.sheetStack || []), { id: ui.sheet, from: ui.sheetFrom, back: from }] : ui.sheet ? ui.sheetStack || [] : [];
  store.setUi({ sheet: id, sheetFrom: from || null, sheetStack: stack, banner: null, focusKey: 'sheet-title', suggest: null, editing: null, reopenPick: false });
}
function closeSheet() {
  const ui = store.ui;
  const stack = [...(ui.sheetStack || [])];
  const prev = stack.pop();
  while (prev && !resolveSheet(store.state, prev.id) && stack.length) Object.assign(prev, stack.pop());
  if (prev && resolveSheet(store.state, prev.id)) {
    store.setUi({ sheet: prev.id, sheetFrom: prev.from, sheetStack: stack, banner: null, focusKey: prev.back || 'sheet-title', suggest: null, editing: null, reopenPick: false });
    return;
  }
  store.setUi({ sheet: null, sheetFrom: null, sheetStack: [], banner: null, focusKey: ui.sheetFrom || null, suggest: null, editing: null, reopenPick: false });
}

function performFrom(el) {
  const d = el.dataset;
  const kind = d.kind;
  const ui = store.ui;
  const args = { actionId: d.actionId, target: d.target };
  if (kind === 'decide') { args.q = d.q; args.option = ui.choice[d.q]; }
  if (kind === 'reopen') args.seq = Number(d.seq);
  if (kind === 'reopenPart') args.part = ui.reopenChoice;
  if (kind === 'assign') args.to = ui.assignTo?.[d.target];
  args.where = whereOf(el);
  store.perform(kind, args);
}

/** The receipt shows where the button was: in the panel, or in the tab underneath it. */
function whereOf(el) { return el?.closest?.('[data-test="sheet"]') ? 'sheet' : store.ui.tab; }

let dialogFrom = null;
let dialogWhere = null;
function openDialog(kind, target, from) {
  dialogFrom = from;
  dialogWhere = from ? whereOf(app.querySelector(`[data-key="${CSS.escape(from)}"]`)) : null;
  const root = document.getElementById('dialogs');
  root.innerHTML = dialogView(store.state, kind, target).h;
  const dlg = root.querySelector('dialog');
  dlg.addEventListener('close', () => {
    const done = dlg.returnValue === 'done';
    root.innerHTML = '';
    if (!done && dialogFrom) app.querySelector(`[data-key="${CSS.escape(dialogFrom)}"]`)?.focus();
  });
  const noteEl = dlg.querySelector('[name="note"]');
  const err = dlg.querySelector('[data-test="doesnt-error"]');
  noteEl.addEventListener('input', () => { if (noteEl.value.trim()) { noteEl.removeAttribute('aria-invalid'); err.hidden = true; } });
  dlg.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const note = String(f.get('note') || '').trim();
    const assumption = String(f.get('assumption') || '');
    const problem = !note ? 'Write why it doesn’t block first. The note is what others read.' : kind === 'question' && !assumption ? 'Choose what it proceeds assuming first.' : '';
    if (problem) {
      if (!note) noteEl.setAttribute('aria-invalid', 'true');
      err.hidden = false;
      err.textContent = problem;
      (note ? dlg.querySelector('[name="assumption"]') : noteEl).focus();
      return;
    }
    dlg.returnValue = 'done';
    dlg.close('done');
    const where = dialogWhere || undefined;
    if (kind === 'question') store.perform('doesnt', { q: target, note, assumption, actionId: `decide:${target}`, where });
    else store.perform('risk', { target, note, actionId: `risk:${target}`, where });
  });
  dlg.querySelector('[data-dlg-cancel]').addEventListener('click', () => dlg.close('cancel'));
  dlg.showModal();
}

function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el || !app.contains(el)) return;
  const d = el.dataset;
  const ui = store.ui;
  if (el.getAttribute('aria-disabled') === 'true') {
    e.preventDefault();
    el.closest('.act-wrap')?.classList.add('show');
    announce(d.why);
    return;
  }
  const phone = mq.matches;
  switch (d.act) {
    case 'tab': store.setUi({ tab: d.tab, sheet: null, sheetFrom: null, sheetStack: [], banner: null, focusKey: `tab-${d.tab}`, suggest: null, editing: null }); break;
    case 'sel':
      if (phone) store.setUi({ expanded: (ui.expanded === undefined ? d.first === 'true' : ui.expanded === d.id) ? null : d.id, focusKey: d.key });
      else store.setUi({ sel: d.id, focusKey: d.key, suggest: null, reopenPick: false });
      break;
    case 'open': openSheet(d.id, d.key); break;
    case 'close-sheet': closeSheet(); break;
    case 'perform': performFrom(el); break;
    case 'doesnt': openDialog(d.kind || 'question', d.target, d.key); break;
    case 'suggest-open': store.setUi({ suggest: { part: d.part, line: d.line || R.criteriaOf(store.state, d.part)[0]?.id || 'direction', kind: 'example', text: '' }, focusKey: 'suggest-text' }); break;
    case 'cancel': store.setUi({ suggest: null, editing: null, reopenPick: false, focusKey: d.back || null }); break;
    case 'reopen-pick': store.setUi({ reopenPick: true, reopenChoice: null, focusKey: 'reopen-first' }); break;
    case 'edit': {
      const s = store.state;
      let text = '';
      if (d.kind === 'criterion') text = R.byId(s.criteria, d.id).text;
      if (d.kind === 'direction') text = s.epic.direction.text;
      if (d.kind === 'contract') text = R.taskOf(s, d.id).doneWhen.text;
      store.setUi({ editing: { kind: d.kind, id: d.id, text, wordingOnly: false, usersAffected: d.kind === 'contract' ? R.taskOf(s, d.id).usersAffected : false }, focusKey: 'edit-text' });
      break;
    }
    case 'demo': store.setUi({ demoOpen: !ui.demoOpen, focusKey: ui.demoOpen ? 'demo-btn' : 'load-' + store.state.scenario }); break;
    case 'load': store.load(d.scenario, store.state.viewer); store.setUi({ demoOpen: false, focusKey: 'demo-btn' }); break;
    case 'script': {
      const arg = d.script === 'editCriterion' ? { id: document.getElementById('demo-crit').value, mode: d.mode } : d.arg;
      store.setUi({ demoOpen: false, focusKey: 'demo-btn' }, true);
      store.script(d.script, arg);
      store.setUi({}); // re-render even when the script changed nothing
      break;
    }
    case 'toggle': {
      const bag = { ...(ui[d.bag] || {}) };
      bag[d.id] = d.open !== 'true';
      store.setUi({ [d.bag]: bag, focusKey: d.key });
      break;
    }
    case 'since': store.setUi({ sinceOpen: !ui.sinceOpen, focusKey: d.key }); break;
    case 'epic': {
      const line = R.epicLine(store.state);
      const worst = { 'At risk': 'risk', Unknown: 'unknown', 'On track': 'done' }[line.worst];
      const k = d.line === 'worst' ? worst : d.line;
      store.setUi({ tab: 'progress', sheet: null, sheetStack: [], banner: null, progressOpen: { [k]: true }, focusKey: `line-${k}` });
      break;
    }
    case 'ask': openSheet(`chat:${contextAbout({ store, s: store.state, ui, phone })}`, 'ask'); break;
    case 'chat-quick': store.chat(d.about, d.text, d.where || ''); break;
    case 'settle-after': store.settleAfter(d.target, d.pred, d.include === 'true'); break;
    case 'pick-next': store.setUi({ sel: d.id, focusKey: `row-${d.id}` }); break;
    default: break;
  }
}

function onChange(e) {
  const el = e.target;
  const ui = store.ui;
  if (el.id === 'viewas') { store.setViewer(el.value); store.setUi({ focusKey: 'viewas' }); return; }
  if (el.id === 'demo-crit') { store.setUi({ demoCrit: el.value }, true); return; }
  if (el.dataset.choice) { store.setUi({ choice: { ...ui.choice, [el.dataset.choice]: el.value }, focusKey: el.dataset.key }); return; }
  if (el.name === 'reopen-part') { store.setUi({ reopenChoice: el.value, focusKey: el.dataset.key }); return; }
  if (el.dataset.assign) { store.setUi({ assignTo: { ...(ui.assignTo || {}), [el.dataset.assign]: el.value }, focusKey: el.dataset.key }); return; }
  if (el.type === 'file' && el.files?.length) { store.attach(el.dataset.about, el.files[0].name, el.dataset.where || ''); return; }
  // the line and kind decide which field shows (text, or the new unit), so they re-render
  if (['suggest-line', 'suggest-kind', 'suggest-unit'].includes(el.name)) { store.setUi({ suggest: { ...ui.suggest, [el.name.slice(8)]: el.value, error: null }, focusKey: el.dataset.key }); return; }
  if (el.name === 'edit-wording') { store.setUi({ editing: { ...ui.editing, wordingOnly: el.checked } }, true); return; }
  if (el.name === 'edit-users') { store.setUi({ editing: { ...ui.editing, usersAffected: el.checked } }, true); }
}

function onInput(e) {
  const el = e.target;
  const ui = store.ui;
  if (el.dataset.draft) store.setUi({ drafts: { ...(ui.drafts || {}), [el.dataset.draft]: el.value } }, true);
  else if (el.name === 'suggest-text') store.setUi({ suggest: { ...ui.suggest, text: el.value } }, true);
  else if (el.name === 'edit-text') store.setUi({ editing: { ...ui.editing, text: el.value } }, true);
}

function onSubmit(e) {
  const f = e.target;
  if (!app.contains(f) || !f.dataset.form) return;
  e.preventDefault();
  const ui = store.ui;
  const s = store.state;
  switch (f.dataset.form) {
    case 'chat': {
      const about = f.dataset.about;
      const text = (ui.drafts?.[about] || '').trim();
      if (!text) { announce('Type a message first'); return; }
      store.setUi({ drafts: { ...ui.drafts, [about]: '' } }, true);
      store.chat(about, text, f.dataset.where || '');
      break;
    }
    case 'suggest': {
      const sg = ui.suggest;
      const line = R.byId(s.criteria, sg.line) || (sg.part === 'plan' ? s.criteria : R.criteriaOf(s, sg.part))[0];
      const units = R.unitChoices(s, line.id)[0];
      const kind = sg.kind === 'unit' && !units ? 'wording' : sg.kind;
      const unit = sg.unit || units?.options[0]?.id;
      const plan = R.suggestionPlan(s, { line: line.id, kind, text: sg.text, unit });
      if (plan.refusal) { store.setUi({ suggest: { ...sg, error: plan.refusal }, focusKey: kind === 'unit' ? 'suggest-unit' : 'suggest-text' }); announce(plan.refusal); return; }
      store.perform('suggest', { part: line.part, line: line.id, kind, text: (sg.text || '').trim(), unit, actionId: f.dataset.actionId, where: whereOf(f) });
      break;
    }
    case 'edit': {
      const ed = ui.editing;
      if (!ed) return;
      if (ed.kind === 'contract') store.edit('contract', ed.id, { doneWhen: ed.text.trim(), usersAffected: ed.usersAffected });
      else store.edit(ed.kind, ed.id, ed.text.trim(), ed.wordingOnly);
      break;
    }
    default: break;
  }
  void s;
}

function onKey(e) {
  if (e.key === 'Escape') {
    if (document.querySelector('dialog[open]')) return;
    const ui = store.ui;
    if (ui.editing || ui.suggest || ui.reopenPick) {
      e.preventDefault();
      const back = ui.editing ? `edit-${ui.editing.kind}-${ui.editing.id}` : ui.suggest ? `suggest-${ui.suggest.part}` : 'reopen-pick';
      store.setUi({ editing: null, suggest: null, reopenPick: false, focusKey: back });
      return;
    }
    if (ui.sheet) { e.preventDefault(); closeSheet(); return; }
    if (ui.demoOpen) { e.preventDefault(); store.setUi({ demoOpen: false, focusKey: 'demo-btn' }); }
    return;
  }
  const item = e.target.closest?.('[data-rove]');
  const list = item?.closest('[data-roving]');
  if (!list) return;
  const horiz = list.dataset.roving === 'tabs';
  const fwd = horiz ? 'ArrowRight' : 'ArrowDown';
  const back = horiz ? 'ArrowLeft' : 'ArrowUp';
  if (![fwd, back, 'Home', 'End'].includes(e.key)) return;
  const items = [...list.querySelectorAll('[data-rove]')];
  const i = items.indexOf(item);
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === fwd ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
  e.preventDefault();
  items.forEach((x) => { x.tabIndex = -1; });
  items[j].tabIndex = 0;
  items[j].focus();
  if (horiz) items[j].click(); // tabs activate as focus moves
}

app.addEventListener('click', onClick);
app.addEventListener('change', onChange);
app.addEventListener('input', onInput);
app.addEventListener('submit', onSubmit);
document.addEventListener('keydown', onKey);
// Touch and pointer users get the disabled reason too; it hides again on the next pointer down elsewhere.
document.addEventListener('pointerdown', (e) => { app.querySelectorAll('.act-wrap.show').forEach((w) => { if (!w.contains(e.target)) w.classList.remove('show'); }); });
window.addEventListener('hashchange', () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id && resolveSheet(store.state, id)) openSheet(id, null);
});
mq.addEventListener('change', render);

const first = decodeURIComponent(location.hash.slice(1));
if (first && resolveSheet(store.state, first)) store.setUi({ sheet: first }, true);
store.subscribe(render);
render();
