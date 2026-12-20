// v4-opus · views.js
// Pure renderers: (state, ui) → HTML string. No DOM access, no stored layout, no cached values.
// The map, the Story, the step rail and the Agree list are four readings of the same record.

import * as R from './record.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LENSES = [
  { id: 'gather', n: 1, label: 'Gather', q: 'What do we already have?' },
  { id: 'understand', n: 2, label: 'Understand', q: 'What kind of project is this?' },
  { id: 'shape', n: 3, label: 'Shape', q: 'Which path do we take?' },
  { id: 'agree', n: 4, label: 'Agree', q: 'What isn’t clear yet?' },
];
const KIND = { fact: 'Today', who: 'For whom', why: 'Why now', kind: 'What kind', goal: 'Then', assumption: 'Assumption', part: 'Part', scope: 'Scope', decision: 'Decision', criterion: 'Done when', question: 'Unclear' };
const SETTLED = { decided: 'Decided', assumed: 'Assumed', deferred: 'Deferred' };
const ICON = {
  doc: '<path d="M4 1.5h5l3 3v10H4z M9 1.5v3h3" />',
  screen: '<rect x="1.5" y="3" width="13" height="8.5" rx="1"/><path d="M5.5 14h5"/>',
  code: '<path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"/>',
  note: '<path d="M2 3h12v8H6l-3 2.5V11H2z"/>',
  decision: '<path d="M8 14V8M8 8 3.5 3M8 8l4.5-5"/>',
};
const icon = (k) => `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true">${ICON[k] || ICON.doc}</svg>`;
const name = (p) => (p === 'You' ? 'You' : esc(p));
const stChip = (s, it) => {
  const k = R.status(s, it);
  const label = R.STATUS[k]?.label || SETTLED[k] || (k === 'retired' ? 'Retired' : k);
  return `<span class="st st-${k}" title="${esc(R.STATUS[k]?.hint || '')}">${label}</span>`;
};
const dots = (seen, total, label) => `<span class="dots" role="img" aria-label="${esc(label)}">${Array.from({ length: total }, (_, i) => `<i class="${i < seen ? 'on' : ''}"></i>`).join('')}</span>`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const canSettle = (s, q, viewer) => R.isPerson(viewer) && (viewer === q.owner || viewer === R.EPIC.owner) && !R.person(viewer)?.newcomer;

// ------------------------------------------------------------------ shell
export function shell(s, ui) {
  const p = R.plan(s);
  return `
  <header class="top">
    <div class="brand"><span class="logo" aria-hidden="true"></span>Agent Board</div>
    <div class="epic"><b>${esc(R.EPIC.title)}</b><span>${esc(R.EPIC.increment)}</span></div>
    <div class="pill pill-${p.state}" role="status">${esc(R.planLine(s))}</div>
    <label class="viewer">Viewing as
      <select data-action="viewer" aria-label="Viewing as">${R.PEOPLE.map((x) => `<option value="${x.id}"${x.id === ui.viewer ? ' selected' : ''}${x.newcomer && !s.joined.some((j) => j.by === x.id) ? ' disabled' : ''}>${esc(x.id)} · ${esc(x.role)}</option>`).join('')}</select>
    </label>
  </header>
  ${timeline(s, ui)}
  ${rail(s, ui)}
  <main id="main" class="work">
    <div class="mapwrap">${mapView(s, ui)}${legend()}</div>
    <aside class="panel" aria-label="${esc(LENSES.find((l) => l.id === ui.lens).label)}">${ui.sel ? sheet(s, ui) : ''}${panel(s, ui)}</aside>
  </main>
  ${ui.demo ? demoBar(ui) : ''}`;
}

function timeline(s, ui) {
  const extra = ui.extra || 0;
  return `<nav class="timeline" aria-label="Replay the record">
    <span class="tl-k">Replay the record</span>
    <ol>${R.SCENES.map((sc) => `<li><button type="button" data-action="scene" data-id="${sc.id}" aria-current="${ui.scene === sc.id && !ui.demo && !extra ? 'step' : 'false'}"><b>${esc(sc.label)}</b><small>${esc(sc.at)}</small></button></li>`).join('')}
    ${s.now.startsWith('19') ? `<li><span class="tl-now"><b>Now</b><small>${esc(s.now)}</small></span></li>` : ''}</ol>
    ${extra ? `<span class="tl-extra">+ ${plural(extra, 'change')} you made <button type="button" class="link" data-action="scene" data-id="${ui.scene}">Reset</button></span>` : ''}
    <span class="tl-demos">Demo:
      ${Object.entries(R.DEMOS).map(([id, d]) => `<button type="button" class="btn ghost" data-action="demo" data-id="${id}" aria-pressed="${ui.demo?.id === id}">▶ ${esc(d.label)}</button>`).join('')}
    </span>
  </nav>`;
}

export function railLine(s, id) {
  const p = R.plan(s);
  if (id === 'gather') {
    const n = s.sources.length;
    const un = s.sources.filter((x) => !x.checked).length;
    const notes = s.notes.filter((x) => !x.became).length;
    if (!n) return notes ? `${plural(notes, 'note')} in Scratch · nothing shared yet` : 'Nothing yet';
    return `${plural(n, 'source')}${un ? ` · ${un} not checked` : ' · all checked'}`;
  }
  if (id === 'understand') {
    const st = R.items(s).filter((i) => ['fact', 'who', 'why', 'assumption'].includes(i.kind) && !i.retired).map((i) => R.status(s, i));
    if (!R.live(s, 'goal').length) return st.length ? `${plural(st.filter((x) => x === 'known').length, 'fact')} · no “Then” yet` : 'No story yet';
    return `${st.filter((x) => x === 'known').length} known · ${st.filter((x) => x === 'assumed').length} assumed · ${st.filter((x) => x === 'proposed').length} proposed`;
  }
  if (id === 'shape') {
    if (!R.parts(s).length) return 'No path yet';
    return `${plural(R.parts(s).length, 'part')} · ${plural(R.live(s, 'decision').length, 'decision')} · ${R.live(s, 'scope').filter((x) => !x.in).length} out`;
  }
  if (p.state === 'drafting') return R.unclear(s).length ? `${plural(R.unclear(s).length, 'unclear thing')}` : 'Nothing to agree yet';
  return R.planLine(s);
}
function rail(s, ui) {
  return `<nav class="rail" aria-label="Steps (lenses on the same record)">${LENSES.map((l) => `
    <button type="button" class="step${ui.lens === l.id ? ' on' : ''}" data-action="lens" data-id="${l.id}" aria-pressed="${ui.lens === l.id}">
      <span class="step-n">${l.n}</span><span class="step-t"><b>${l.label}</b><small>${esc(l.q)}</small></span><span class="step-s">${esc(railLine(s, l.id))}</span>
    </button>`).join('<span class="rail-arrow" aria-hidden="true">→</span>')}</nav>`;
}

function legend() {
  return `<p class="legend" aria-label="How to read the map">
    <span><i class="lg lg-known"></i>Known</span><span><i class="lg lg-assumed"></i>Assumed</span><span><i class="lg lg-proposed"></i>Proposed</span><span><i class="lg lg-decided"></i>Decided</span><span><i class="lg lg-unclear"></i>Unclear (fog)</span>
    <span class="legend-note">Drawn from the record. It stores no layout: columns come from what each item is.</span></p>`;
}

function demoBar(ui) {
  const d = R.DEMOS[ui.demo.id];
  const st = d.steps[ui.demo.step];
  const last = ui.demo.step === d.steps.length - 1;
  return `<div class="demobar" role="region" aria-label="Demo">
    <span class="demo-k">${esc(d.label)} · step ${ui.demo.step + 1} of ${d.steps.length}</span>
    <p aria-live="polite">${esc(st.caption)}</p>
    ${last ? '' : `<button type="button" class="btn primary" data-action="demo-next">Next step</button>`}
    <button type="button" class="btn" data-action="demo-end">${last ? 'Done' : 'End demo'}</button>
  </div>`;
}

// ------------------------------------------------------------------ the map
/** Items related to the selection, so the map can light up what belongs together. */
export function related(s, sel) {
  if (!sel) return new Set();
  const out = new Set([sel]);
  if (sel.startsWith('src:')) {
    const sid = sel.slice(4);
    for (const i of s.items) if (i.sources?.includes(sid)) out.add(i.id);
    return out;
  }
  const it = R.byId(s.items, sel);
  if (!it) return out;
  for (const sid of it.sources || []) out.add(`src:${sid}`);
  if (it.part) out.add(it.part);
  if (it.on) out.add(it.on);
  for (const c of it.criteria || []) out.add(c);
  if (it.from) out.add(it.from);
  if (it.kind === 'part') for (const x of s.items) if (x.part === it.id) out.add(x.id);
  for (const q of R.items(s, 'question')) if (q.on === sel || q.criteria?.includes(sel)) out.add(q.id);
  for (const d of R.items(s, 'decision')) if (d.from === sel) out.add(d.id);
  return out;
}

function card(s, it, ui, rel, opts = {}) {
  const k = R.status(s, it);
  const srcN = (it.sources || []).length;
  const srcBadge = ui.lens === 'gather' && ['fact', 'who', 'why', 'assumption', 'goal', 'kind'].includes(it.kind)
    ? `<span class="srcn${srcN ? '' : ' none'}">${srcN ? plural(srcN, 'source') : 'no source'}</span>` : '';
  return `<button type="button" class="card k-${it.kind} s-${k}${rel.has(it.id) ? ' rel' : ''}${ui.sel === it.id ? ' sel' : ''}${opts.cls ? ` ${opts.cls}` : ''}" data-action="select" data-id="${esc(it.id)}" data-ref="${esc(it.id)}" aria-label="${esc(`${KIND[it.kind]} ${it.id}, ${R.STATUS[k]?.label || SETTLED[k] || k}: ${opts.label || it.text}`)}">
    <span class="card-h"><span class="cid">${esc(it.id)}</span>${stChip(s, it)}${srcBadge}</span>
    <span class="card-t">${esc(opts.label || it.text)}</span>${opts.extra || ''}</button>`;
}

function caseLine(s, c, ui, rel) {
  const st = R.caseState(s, c);
  const txt = { clear: `Holds · ${st.label}`, differs: 'Answers differ', waiting: `Waiting on ${st.missing.map((a) => R.AREAS[a].label).join(', ')}`, untried: 'Not applied yet' }[st.state];
  return `<button type="button" class="crit c-${st.state}${rel.has(c.id) ? ' rel' : ''}${ui.sel === c.id ? ' sel' : ''}" data-action="select" data-id="${c.id}" data-ref="${c.id}" aria-label="${esc(`Done when ${c.id}: ${c.text}. Case: ${txt}`)}">
    <span class="crit-mark" aria-hidden="true"></span><span><b>${c.id}</b> ${esc(c.text)}<small>${esc(txt)}</small></span></button>`;
}

function fork(s, d, ui, rel) {
  return `<button type="button" class="fork${d.cost === 'high' ? ' hard' : ''}${rel.has(d.id) ? ' rel' : ''}${ui.sel === d.id ? ' sel' : ''}" data-action="select" data-id="${d.id}" data-ref="${d.id}" aria-label="${esc(`Decision ${d.id}: ${d.text}. ${d.rejected.length} rejected. ${d.cost === 'high' ? 'Hard to undo.' : ''}`)}">
    <svg class="fork-g" viewBox="0 0 22 30" aria-hidden="true"><path d="M3 29V15C3 9 19 9 19 3"/><path class="rej" d="M3 15C3 10 3 6 3 1"/></svg>
    <span><b>${d.id}</b> ${esc(d.text)}<small>${plural(d.rejected.length, 'option')} rejected${d.cost === 'high' ? ' · hard to undo' : ''}${d.from ? ` · from ${d.from}` : ''}</small></span></button>`;
}

function fogCard(s, q, ui, rel) {
  const big = ui.lens === 'agree';
  const st = R.status(s, q);
  if (st === 'assumed') {
    return `<button type="button" class="card k-assumption s-assumed small${rel.has(q.id) ? ' rel' : ''}${ui.sel === q.id ? ' sel' : ''}" data-action="select" data-id="${q.id}" data-ref="${q.id}" aria-label="${esc(`${q.id} settled as an assumption: ${q.settled.text}`)}"><span class="card-h"><span class="cid">${q.id}</span><span class="st st-assumed">Assumed</span></span><span class="card-t">${esc(q.settled.text)}</span></button>`;
  }
  return `<button type="button" class="fog${q.blocks ? ' blocks' : ' side'}${big ? ' big' : ''}${rel.has(q.id) ? ' rel' : ''}${ui.sel === q.id ? ' sel' : ''}" data-action="select" data-id="${q.id}" data-ref="${q.id}" aria-label="${esc(`Unclear ${q.id}, ${q.blocks ? 'blocks the next commitment' : 'beside the path, does not block'}: ${q.text}. ${q.owner} settles it.`)}">
    <span class="card-h"><span class="cid">${q.id}</span><span class="st st-unclear">${q.blocks ? 'Blocks' : 'Beside the path'}</span></span>
    <span class="card-t">${esc(q.text)}</span>${big ? `<small class="fog-who">${name(q.owner)} settles · raised by ${esc(q.raisedBy)}</small>` : ''}</button>`;
}

export function mapView(s, ui) {
  const rel = related(s, ui.sel);
  const ps = R.parts(s);
  const cols = ['now', ...(ps.length ? ps.map((p) => p.id) : ['_empty']), 'then'];
  const qs = R.items(s, 'question');
  const fogAt = (col) => qs.filter((q) => R.column(s, q) === col && (!q.settled || q.settled.how === 'assumed'));
  const blockingAt = (col) => qs.filter((q) => !q.settled && q.blocks && R.column(s, q) === col);
  const one = (kind) => R.live(s, kind)[0];
  const K = one('kind');
  const W = one('who');
  const Y = one('why');
  const G = one('goal');

  const frame = `<div class="band band-frame" data-zone="frame">
    <div class="frame-cell"><span class="frame-k">What kind</span>${K ? card(s, K, ui, rel, { extra: K.size ? `<small class="card-s">${esc(K.size)}</small>` : '' }) : '<span class="ghost">Not described yet</span>'}</div>
    <div class="frame-cell"><span class="frame-k">For whom</span>${W ? card(s, W, ui, rel) : '<span class="ghost">Not described yet</span>'}</div>
    <div class="frame-cell"><span class="frame-k">Why now</span>${Y ? card(s, Y, ui, rel, { extra: Y.data ? `<span class="card-viz">${dots(Y.data.seen, Y.data.total, `${Y.data.seen} of ${Y.data.total} actions seen`)}<small>${Y.data.seen} of ${Y.data.total} seen</small></span>` : '' }) : '<span class="ghost">Not described yet</span>'}</div>
  </div>`;

  const head = cols.map((c) => {
    if (c === 'now') return '<div class="colh h-now" data-zone="now">Today</div>';
    if (c === 'then') return '<div class="colh h-then" data-zone="then">Then</div>';
    if (c === '_empty') return '<div class="colh h-part empty" data-zone="path"><span class="ghost">No path yet · shaped in step 3</span></div>';
    const p = R.byId(s.items, c);
    return `<div class="colh h-part" data-zone="path"><button type="button" class="ph${rel.has(c) ? ' rel' : ''}${ui.sel === c ? ' sel' : ''}" data-action="select" data-id="${c}" data-ref="${c}"><span class="cid">${c}</span> ${esc(p.text)}</button></div>`;
  }).join('');

  const line = cols.map((c, i) => {
    const b = blockingAt(c);
    const segState = c === 'now' ? 'start' : c === 'then' ? 'end' : c === '_empty' ? 'empty' : b.length ? 'blocked' : 'clear';
    return `<div class="seg seg-${segState}" data-zone="${c === 'now' || c === 'then' ? c : 'path'}" aria-hidden="true"><span class="rail-line"></span><span class="station"></span>${b.map((q) => `<span class="cloud" title="${esc(q.id)}">?</span>`).join('')}${i === cols.length - 1 ? '<span class="arrowhead"></span>' : ''}</div>`;
  }).join('');

  const nowZone = `<div class="zone z-now" data-zone="now">
    ${R.items(s).filter((i) => i.kind === 'fact').map((i) => card(s, i, ui, rel, { cls: i.retired ? 'retired' : '' })).join('') || '<span class="ghost">Nothing gathered yet</span>'}
    ${R.items(s, 'assumption').length ? `<span class="zone-k">We assume</span>${R.items(s, 'assumption').map((a) => card(s, a, ui, rel, { cls: a.retired ? 'retired' : '', extra: a.retired ? `<small class="card-s">Retired · ${esc(a.retired.why)}</small>` : a.checkWhen ? `<small class="card-s">${name(a.owner)} owns it</small>` : '' })).join('')}` : ''}
  </div>`;
  const partZones = !ps.length ? '<div class="zone z-part empty" data-zone="path"></div>' : ps.map((p) => {
    const inc = R.live(s, 'scope').filter((x) => x.in && x.part === p.id);
    const ds = R.live(s, 'decision').filter((d) => d.part === p.id);
    const cs = R.live(s, 'criterion').filter((c) => c.part === p.id);
    return `<div class="zone z-part" data-zone="path">
      ${inc.length ? `<div class="incl">${inc.map((x) => `<button type="button" class="chip${rel.has(x.id) ? ' rel' : ''}" data-action="select" data-id="${x.id}" data-ref="${x.id}">${esc(x.text)}</button>`).join('')}</div>` : ''}
      ${ds.map((d) => fork(s, d, ui, rel)).join('')}
      ${cs.length ? `<span class="zone-k">Done when</span>${cs.map((c) => caseLine(s, c, ui, rel)).join('')}` : ''}
    </div>`;
  }).join('');
  const thenZone = `<div class="zone z-then" data-zone="then">
    ${G ? card(s, G, ui, rel, { extra: G.data ? `<span class="card-viz">${dots(G.data.seen, G.data.total, `All ${G.data.total} actions reachable`)}<small>${G.data.seen} of ${G.data.total} reachable</small></span>` : '' }) : '<span class="ghost">Not described yet</span>'}
  </div>`;
  const fogRow = cols.map((c) => `<div class="fogcell" data-zone="fog">${fogAt(c).map((q) => fogCard(s, q, ui, rel)).join('')}</div>`).join('');

  const outs = R.live(s, 'scope').filter((x) => !x.in);
  const later = qs.filter((q) => q.settled?.how === 'deferred');
  const outBand = `<div class="band band-out" data-zone="out">
    <span class="frame-k">Not this time</span>${outs.length ? outs.map((x) => `<button type="button" class="chip out${rel.has(x.id) ? ' rel' : ''}" data-action="select" data-id="${x.id}" data-ref="${x.id}">${esc(x.text)}</button>`).join('') : '<span class="ghost">Nothing ruled out yet</span>'}
    ${later.length ? `<span class="frame-k later-k">Later</span>${later.map((q) => `<button type="button" class="chip later${rel.has(q.id) ? ' rel' : ''}" data-action="select" data-id="${q.id}" data-ref="${q.id}" title="${esc(q.settled.text)}">${q.id} · ${esc(q.text)}</button>`).join('')}` : ''}
  </div>`;

  const lanes = groupBy(s.sources, (x) => x.by);
  const shelf = `<div class="band band-shelf" data-zone="shelf"><span class="frame-k">Sources</span>
    ${lanes.length ? lanes.map(([by, xs]) => `<div class="lane"><span class="lane-k">${esc(by)}</span>${xs.map((x) => `<button type="button" class="src${x.checked ? ' ok' : ''}${rel.has(`src:${x.id}`) ? ' rel' : ''}${ui.sel === `src:${x.id}` ? ' sel' : ''}" data-action="select" data-id="src:${x.id}" data-ref="src:${x.id}" aria-label="${esc(`Source: ${x.title}. ${x.checked ? `Checked by ${x.checked.by}` : 'Not checked'}`)}">${icon(x.kind)}<span>${esc(x.title)}</span><small>${x.checked ? `✓ ${esc(x.checked.by)}` : 'not checked'}</small></button>`).join('')}</div>`).join('') : '<span class="ghost">Nothing gathered yet</span>'}
  </div>`;

  return `<section class="map lens-${ui.lens}" aria-label="Map of the plan from Today to Then, drawn from the record" style="--cols:${cols.length}">
    ${frame}
    <div class="grid">${head}${line}${nowZone}${partZones}${thenZone}${fogRow}</div>
    ${outBand}${shelf}
  </section>`;
}
function groupBy(xs, f) {
  const m = new Map();
  for (const x of xs) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return [...m.entries()];
}

// ------------------------------------------------------------------ panels
function panel(s, ui) {
  const l = LENSES.find((x) => x.id === ui.lens);
  const body = { gather: gatherPanel, understand: understandPanel, shape: shapePanel, agree: agreePanel }[ui.lens](s, ui);
  return `<div class="pane"><h2 tabindex="-1" class="pane-h"><span class="step-n">${l.n}</span>${l.label} <small>${esc(l.q)}</small></h2>${body}</div>`;
}

const ref = (s, id, text) => `<span class="sent" tabindex="0" data-ref="${esc(id)}" data-action="select" data-id="${esc(id)}">${esc(text)}</span>`;
const sentence = (s, it) => `${ref(s, it.id, it.text)} ${stChip(s, it)}`;

// ---- 1 Gather
function gatherPanel(s, ui) {
  const lanes = groupBy(s.sources, (x) => x.by);
  const search = s.searches.length
    ? s.searches.map((x) => `<div class="searched"><p><b>${esc(x.by)}</b> searched existing knowledge for “${esc(x.query)}” · ${esc(x.at)}</p>
        <ul>${x.hits.map((h) => { const so = R.byId(s.sources, h); return `<li>${icon(so.kind)} ${esc(so.title)} <small>${so.org ? 'org knowledge · referenced, not copied' : esc(so.origin)}</small></li>`; }).join('')}
        ${x.skipped.map((k) => `<li class="skipped">${esc(k.title)} <small>skipped: ${esc(k.why)}</small></li>`).join('')}</ul></div>`).join('')
    : `<p class="muted">Before anyone writes, the agent looks for what already exists: docs, earlier Epics, decisions, code.</p><button type="button" class="btn primary" data-action="search">Search existing knowledge</button>`;
  const notes = s.notes.map((n) => `<li class="note"><span class="note-by">${esc(n.by)}</span><span class="note-t">${esc(n.text)}</span>
      ${n.became ? `<button type="button" class="link" data-action="select" data-id="${R.byId(s.sources, n.became) ? `src:${n.became}` : n.became}">→ became ${esc(n.became)}</button>` : `<span class="turn">Turn into ${[['fact', 'Today fact'], ['goal', 'Then'], ['question', 'Question'], ['out', 'Not this time']].map(([k, l]) => `<button type="button" class="btn tiny" data-action="turn" data-id="${n.id}" data-opt="${k}">${l}</button>`).join('')}</span>`}</li>`).join('');
  return `<p class="lede">Bring what exists instead of writing a document. Drop a link, a screen or a note; the agent pulls out statements and you react with one click.</p>
    <section class="sec"><h3>Searched first</h3>${search}</section>
    <section class="sec"><h3>What each person brought</h3>
      ${lanes.length ? lanes.map(([by, xs]) => `<div class="glane"><h4>${esc(by)} <small>${plural(xs.length, 'source')}</small></h4>${xs.map((x) => gatherSource(s, x, ui)).join('')}</div>`).join('') : '<p class="ghost">Nothing shared yet. Each person’s view is still in their head or in Scratch.</p>'}
      <form class="addsrc" data-form="source"><label>Add a source <input name="title" placeholder="Paste a link, a file name or a chat excerpt" required></label>
        <select name="kind" aria-label="Kind"><option value="doc">Doc</option><option value="screen">Screen</option><option value="code">Code</option><option value="note">Chat</option></select><button class="btn">Add</button></form>
    </section>
    <section class="sec scratch"><h3>Scratch <small>thinking space · not the plan until you turn a note into something</small></h3>
      <ul class="notes">${notes || '<li class="ghost">Empty</li>'}</ul>
      <form class="addnote" data-form="note"><input name="text" aria-label="New note" placeholder="Jot a thought…" required><button class="btn">Add note</button></form>
    </section>`;
}
function gatherSource(s, x, ui) {
  const stmts = s.items.filter((i) => i.sources?.includes(x.id));
  const canCheck = R.isPerson(ui.viewer) && !x.checked;
  return `<article class="gsrc${ui.sel === `src:${x.id}` ? ' sel' : ''}" data-ref="src:${x.id}">
    <header>${icon(x.kind)}<button type="button" class="link strong" data-action="select" data-id="src:${x.id}">${esc(x.title)}</button></header>
    <p class="origin">${esc(x.origin)} · ${x.found === 'search' ? 'found by search' : `brought by ${esc(x.by)}`}${x.illustrative ? ' · illustrative' : ''}</p>
    <p class="checkline">${x.checked ? `<span class="ok">✓ Checked by ${esc(x.checked.by)} · ${esc(x.checked.at)}</span>` : `<span class="warn">Not checked</span> <button type="button" class="btn tiny" data-action="check" data-id="${x.id}"${canCheck ? '' : ' disabled title="Only a person can check a source"'}>I checked it</button>`}</p>
    ${stmts.length ? `<ul class="stmts">${stmts.map((i) => `<li data-ref="${i.id}"><span class="sent" tabindex="0" data-action="select" data-id="${i.id}" data-ref="${i.id}">${esc(i.text)}</span> ${stChip(s, i)}
      <span class="react"><button type="button" class="btn tiny" data-action="react" data-id="${i.id}" data-opt="true" title="It is true: mark the source checked"${x.checked ? ' disabled' : ''}>True</button><button type="button" class="btn tiny" data-action="react" data-id="${i.id}" data-opt="unsure" title="Not sure: it becomes an unclear item">Not sure</button></span></li>`).join('')}</ul>` : ''}
  </article>`;
}

// ---- 2 Understand
function understandPanel(s, ui) {
  const me = R.person(ui.viewer);
  const G = R.live(s, 'goal')[0];
  const facts = R.items(s, 'fact').filter((i) => !i.retired);
  const sec = (k, body) => `<div class="story-sec"><h4>${k}</h4><p>${body}</p></div>`;
  const ghost = (t) => `<span class="ghost">${t}</span>`;
  const one = (kind) => R.live(s, kind)[0];
  const ps = R.parts(s);
  const assumptions = R.items(s, 'assumption');
  const settledAssumed = R.settled(s).filter((q) => q.settled.how === 'assumed' && R.byId(s.items, q.on)?.kind !== 'assumption');
  const kinds = R.items(s).filter((i) => ['fact', 'who', 'why', 'assumption'].includes(i.kind) && !i.retired).map((i) => R.status(s, i));
  const cnt = (k) => kinds.filter((x) => x === k).length;
  const tot = kinds.length || 1;
  const p = R.plan(s);
  const open = R.unclear(s);
  const lastV = s.agreed.at(-1);
  const prevChanges = s.agreed.length > 1 ? R.changesSince(s, s.agreed.at(-2).version).filter((e) => e.seq <= lastV.seq) : [];
  const pendingChanges = lastV && p.state !== 'agreed' ? R.changesSince(s, lastV.version) : [];
  const story = `<article class="story" aria-label="The Story">
    ${me?.newcomer ? `<p class="welcome">Welcome, ${esc(me.id)}. This is the one place to learn what this project is and why. Read it once (about a minute), then try it on a case below.</p>` : ''}
    ${sec('What kind of project', one('kind') ? `${sentence(s, one('kind'))} <span class="muted">${esc(one('kind').size || '')}</span>` : ghost('Not described yet'))}
    ${sec('Today', facts.length ? facts.map((f) => sentence(s, f)).join(' ') : ghost('Nothing gathered yet'))}
    ${sec('For whom', one('who') ? sentence(s, one('who')) : ghost('Not described yet'))}
    ${sec('Why now', one('why') ? `${sentence(s, one('why'))}` : ghost('Not described yet'))}
    ${sec('Where we want to be', G ? sentence(s, G) : ghost('Not described yet'))}
    ${sec('How we get there', ps.length ? ps.map((pt) => `${ref(s, pt.id, `${pt.id} ${pt.text}`)}${R.live(s, 'decision').filter((d) => d.part === pt.id).length ? ` <span class="muted">(${R.live(s, 'decision').filter((d) => d.part === pt.id).map((d) => ref(s, d.id, d.text.charAt(0).toLowerCase() + d.text.slice(1))).join('; ')})</span>` : ''}.`).join(' ') : ghost('No path yet'))}
    ${R.live(s, 'scope').some((x) => !x.in) ? sec('Not this time', R.live(s, 'scope').filter((x) => !x.in).map((x) => ref(s, x.id, x.text)).join(' · ')) : ''}
    <div class="story-sec"><h4>Known and assumed</h4>
      <div class="kbar" role="img" aria-label="${cnt('known')} known, ${cnt('assumed')} assumed, ${cnt('proposed')} proposed"><i class="b-known" style="flex:${cnt('known') / tot}"></i><i class="b-assumed" style="flex:${cnt('assumed') / tot}"></i><i class="b-proposed" style="flex:${cnt('proposed') / tot}"></i></div>
      <p>${cnt('known')} known · ${cnt('assumed')} assumed · ${cnt('proposed')} proposed. ${assumptions.length || settledAssumed.length ? `We assume: ${[...assumptions.map((a) => `${ref(s, a.id, a.text)}${a.retired ? ' <span class="muted">(retired)</span>' : ` <span class="muted">(${name(a.owner)})</span>`}`), ...settledAssumed.map((q) => `${ref(s, q.id, q.settled.text)} <span class="muted">(${name(q.settled.by)})</span>`)].join(' ')}` : ''}</p></div>
    ${open.length ? sec('Still unclear', open.map((q) => `${ref(s, q.id, q.text)} <span class="st st-unclear">${q.blocks ? 'Blocks' : 'Beside the path'}</span>`).join(' ')) : ''}
    ${pendingChanges.length ? sec(`Changed since v${lastV.version} <span class="st st-unclear">not agreed yet</span>`, changeLines(s, pendingChanges)) : ''}
    ${prevChanges.length ? sec(`What changed in v${lastV.version}`, `${changeLines(s, prevChanges)} <button type="button" class="link" data-action="scene" data-id="agreed">See v${lastV.version - 1} as it was</button>`) : ''}
    ${lastV ? `<p class="story-foot">Agreed v${lastV.version} · ${esc(lastV.at)} · ${areaText(lastV.areas)}</p>` : ''}
  </article>`;
  return `${story}${R.live(s, 'criterion').length ? checkBox(s, ui) : ''}`;
}
const areaText = (a) => Object.entries(a).map(([k, v]) => `${R.AREAS[k].label} ${v.clear}/${v.total}`).join(' · ') + ' cases applied';
function changeLines(s, evs) {
  return evs.map((e) => {
    if (e.type === 'source') return `${esc(e.by)} brought “${esc(e.source.title)}”.`;
    if (e.type === 'raise') return `${esc(e.by)} raised ${esc(e.q.id)}: ${esc(e.q.text)}`;
    if (e.type === 'settle') { const q = R.byId(s.items, e.q); return `${name(e.by)} ${e.how} ${esc(e.q)}${e.decision ? ` → ${esc(e.decision.id)} ${esc(e.decision.text)}` : e.text ? `: ${esc(e.text)}` : ''}${e.retire?.length ? ` (retired ${e.retire.map((r) => esc(r.id)).join(', ')})` : ''}${q && !q.blocks ? ' <span class="muted">(beside the path)</span>' : ''}.`; }
    if (e.type === 'agree') return `${name(e.by)} marked it agreed.`;
    if (e.type === 'edit') return `${name(e.by)} edited ${esc(e.id)}.`;
    if (e.type === 'scope') return `${name(e.by)} moved ${esc(e.id)} ${e.in ? 'in' : 'out'}.`;
    return '';
  }).filter(Boolean).map((t) => `<span class="chg">${t}</span>`).join(' ');
}

/** Apply the plan to a case: blind until you answer, then everyone's answers and the plan's answer show. */
export function caseWidget(s, c, ui) {
  const st = R.caseState(s, c);
  const mine = R.myTry(s, c, ui.viewer);
  const isP = R.isPerson(ui.viewer);
  const others = st.valid.filter((t) => t.by !== ui.viewer);
  const d = R.live(s, 'decision').find((x) => x.from && R.byId(s.items, x.from)?.criteria?.includes(c.id));
  let out = `<div class="case" data-ref="${c.id}"><p class="case-q"><b>${c.id}</b> ${esc(c.case.q)}</p>`;
  if (!mine) {
    out += `<div class="opts" role="group" aria-label="Your answer">${c.case.options.map((o) => `<button type="button" class="btn opt" data-action="try" data-id="${c.id}" data-opt="${o.id}"${isP ? '' : ' disabled title="Only people apply cases"'}>${esc(o.label)}</button>`).join('')}</div>
      <p class="muted small">${others.length ? `${plural(others.length, 'person has', 'people have')} answered. You see their answers after yours.` : 'Nobody has answered since this last changed.'}</p>`;
  } else {
    const ok = st.answer ? mine.choice === st.answer : null;
    out += `<p class="case-res ${ok === false ? 'off' : ok ? 'on' : ''}">You answered <b>${esc(c.case.options.find((o) => o.id === mine.choice)?.label)}</b>${mine.viaDecision ? ` (by deciding ${esc(mine.viaDecision)})` : ''}. ${ok === true ? 'That is what the plan says.' : ok === false ? `The plan says <b>${esc(st.label)}</b>${d ? ` (${esc(d.id)}: ${esc(d.text)}; ${esc(d.why)})` : ''}.` : st.state === 'differs' ? 'Answers differ, so this is now unclear.' : ''}</p>
      <p class="small">${st.valid.map((t) => `${name(t.by)}: ${esc(c.case.options.find((o) => o.id === t.choice)?.label)}`).join(' · ')}</p>
      ${ok === false ? `<p class="small">Still think it is unclear? <button type="button" class="link" data-action="select" data-id="${c.id}">Raise it on ${c.id}</button></p>` : ''}`;
  }
  return `${out}</div>`;
}
function checkBox(s, ui) {
  const cs = R.live(s, 'criterion');
  const pick = ui.pick && R.byId(s.items, ui.pick) ? R.byId(s.items, ui.pick) : cs.find((c) => !R.myTry(s, c, ui.viewer)) || cs[0];
  const ex = s.explains.filter((x) => x.by === ui.viewer || ui.viewer === R.EPIC.owner);
  const sectionsHit = (t) => {
    const need = [['goal', 'Then'], ['why', 'Why now'], ...R.parts(s).map((p) => [p.id, `${p.id} ${p.text}`])];
    return need.map(([k, l]) => ({ l, hit: t.touches.some((id) => id === k || R.byId(s.items, id)?.kind === k) }));
  };
  return `<section class="sec check" id="check"><h3>Check you’ve got it <small>by applying it, not by signing it</small></h3>
    <div class="case-pick" role="group" aria-label="Pick a case">${cs.map((c) => `<button type="button" class="btn tiny${c.id === pick.id ? ' on' : ''}" data-action="pick" data-id="${c.id}" aria-pressed="${c.id === pick.id}">${c.id}${R.myTry(s, c, ui.viewer) ? ' ✓' : ''}</button>`).join('')}</div>
    ${caseWidget(s, pick, ui)}
    <form class="explain" data-form="explain"><label>Explain it back in one sentence <textarea name="text" rows="2" required placeholder="In your words: what are we doing, and why?"></textarea></label><button class="btn">Show what it covers</button></form>
    ${ex.map((x) => `<div class="expl"><p>“${esc(x.text)}” <small>${esc(x.by)} · ${esc(x.at)}</small></p><p class="small">${sectionsHit(x).map((h) => `<span class="hit ${h.hit ? 'y' : 'n'}">${h.hit ? '✓' : '○'} ${esc(h.l)}</span>`).join(' ')}</p></div>`).join('')}
    <p class="muted small">Prototype: a keyword match stands in for the agent that maps a sentence to the record.</p>
  </section>`;
}

// ---- 3 Shape
function shapePanel(s, ui) {
  const ps = R.parts(s);
  if (!ps.length) {
    return `<p class="lede">The path from Today to Then: parts, the forks we take and the ones we don’t, what is out, and how we will know it worked.</p>
      <p class="ghost">No path yet. Once the Story says where we are and where we want to be, the agent drafts parts from it.</p>
      ${R.live(s, 'goal').length ? '<button type="button" class="btn primary" data-action="draft-path">Ask the agent to draft the path</button>' : '<p class="muted small">Needs a “Then” first (step 2).</p>'}`;
  }
  const ds = R.live(s, 'decision');
  const hard = ds.filter((d) => d.cost === 'high');
  const thin = hard.filter((d) => !d.rejected.length || !d.why);
  const outs = R.live(s, 'scope').filter((x) => !x.in);
  return `<p class="lede">Depth follows the cost of being wrong. Easy-to-undo choices need one line; hard-to-undo ones also say what was rejected and why.</p>
    <p class="depth">${hard.length ? `${plural(hard.length, 'decision')} hard to undo (${hard.map((d) => d.id).join(', ')})${thin.length ? `: ${thin.map((d) => d.id).join(', ')} still needs rejected options and a reason` : ', each with rejected options and a reason'}.` : 'Every decision is easy to undo, so one line each is enough.'}</p>
    ${ps.map((p) => {
      const inc = R.live(s, 'scope').filter((x) => x.in && x.part === p.id);
      const pd = ds.filter((d) => d.part === p.id);
      const cs = R.live(s, 'criterion').filter((c) => c.part === p.id);
      const fog = R.unclear(s).filter((q) => R.column(s, q) === p.id);
      return `<section class="sec part" data-ref="${p.id}"><h3><span class="cid">${p.id}</span> ${esc(p.text)} ${fog.length ? `<span class="st st-unclear">${plural(fog.length, 'unclear')}</span>` : ''}</h3>
        <p class="incl">${inc.map((x) => `<span class="chip">${esc(x.text)} <button type="button" class="x" data-action="scope-out" data-id="${x.id}" aria-label="Move “${esc(x.text)}” to Not this time">↓ out</button></span>`).join('')}</p>
        ${pd.map((d) => `<div class="dec" data-ref="${d.id}"><p><b>${d.id}</b> ${esc(d.text)}. <span class="muted">${esc(d.why || '')}</span> <small>${d.deciders.map(name).join(', ')}</small></p>
          ${d.rejected.length ? `<ul class="rej">${d.rejected.map((r) => `<li><s>${esc(r.text)}</s> <span class="muted">${esc(r.why)}</span></li>`).join('')}</ul>` : ''}
          <p class="cost" role="group" aria-label="Cost of being wrong">If wrong: <button type="button" class="btn tiny${d.cost !== 'high' ? ' on' : ''}" data-action="cost" data-id="${d.id}" data-opt="low" aria-pressed="${d.cost !== 'high'}">Easy to undo</button><button type="button" class="btn tiny${d.cost === 'high' ? ' on' : ''}" data-action="cost" data-id="${d.id}" data-opt="high" aria-pressed="${d.cost === 'high'}">Hard to undo</button>${d.costWhy ? ` <span class="muted small">${esc(d.costWhy)}</span>` : ''}</p></div>`).join('')}
        ${cs.map((c) => `<p class="critline" data-ref="${c.id}"><b>${c.id}</b> ${esc(c.text)} <span class="muted small">Case: ${esc(c.case.q)}</span></p>`).join('')}
      </section>`;
    }).join('')}
    <section class="sec"><h3>Not this time</h3>
      <p class="incl">${outs.map((x) => `<span class="chip out">${esc(x.text)}${x.sources?.length ? ` <small>from ${esc(R.byId(s.sources, x.sources[0])?.title || '')}</small>` : ''} ${x.part ? `<button type="button" class="x" data-action="scope-in" data-id="${x.id}" aria-label="Move “${esc(x.text)}” back in">↑ in</button>` : ''}</span>`).join('')}</p>
      <form class="addnote" data-form="out"><input name="text" aria-label="Add to Not this time" placeholder="Something we are not doing this time…" required><button class="btn">Add</button></form>
    </section>
    <p class="muted small">Tasks come after agreement and live in Linear. This board does not track them.</p>`;
}

// ---- 4 Agree
function agreePanel(s, ui) {
  const p = R.plan(s);
  const open = R.unclear(s).sort((a, b) => Number(b.blocks) - Number(a.blocks));
  const done = R.settled(s);
  const isOwner = ui.viewer === R.EPIC.owner;
  let head;
  if (p.state === 'drafting') head = `<p class="big">Nothing to agree yet.</p><p class="muted">Agree collects clarity on a path. There is no path yet (step 3).</p>`;
  else if (p.state === 'agreed') head = `<p class="big ok">Agreed v${p.version}.</p><p class="muted">${esc(p.last.at)} · nothing that matters for the next commitment is unclear · ${areaText(p.last.areas)}.</p>`;
  else if (p.state === 'ready') head = `<p class="big ok">Clear. Nothing blocks the next commitment.</p><p class="muted">${p.last ? `Only ${esc(p.changedParts.join(', '))} changed since v${p.version}, and it has been re-applied.` : 'Every area applied its cases and the answers hold.'}</p>
      <button type="button" class="btn primary" data-action="agree"${isOwner ? '' : ` disabled title="${esc(R.EPIC.owner)} (Epic owner) marks the snapshot"`}>Mark v${p.nextVersion} agreed</button>${isOwner ? '' : `<p class="muted small">${esc(R.EPIC.owner)} (Epic owner) marks the snapshot; the agreement itself is the cleared fog and the applied cases.</p>`}`;
  else head = `<p class="big">${p.blockers.length ? `${plural(p.blockers.length, 'unclear thing blocks', 'unclear things block')} the next commitment` : 'Nothing blocks, but cases are still to apply'}${p.last ? ` <span class="muted">(v${p.version} was agreed; only ${esc(p.changedParts.join(', '))} needs a re-check)</span>` : ''}.</p>
      <p class="muted">Agreed means nothing that matters for the next commitment is unclear. It is not a pile of signatures.</p>`;
  return `<div class="agree-head">${head}</div>
    <section class="sec"><h3>Unclear <small>${open.length ? `${open.filter((q) => q.blocks).length} block · ${open.filter((q) => !q.blocks).length} beside the path` : 'none'}</small></h3>
      ${open.map((q) => unclearCard(s, q, ui)).join('') || '<p class="ghost">No fog. Raise anything that is not clear from any item on the map.</p>'}</section>
    ${R.live(s, 'criterion').length ? areaSection(s, ui) : ''}
    ${done.length ? `<section class="sec"><h3>Settled <small>${done.length}</small></h3><ul class="settled">${done.map((q) => `<li data-ref="${q.id}"><button type="button" class="link" data-action="select" data-id="${q.id}">${q.id}</button> ${esc(q.text)} <span class="st st-${q.settled.how}">${SETTLED[q.settled.how]}</span> <span class="muted small">${q.settled.how === 'decided' ? `${esc(q.options.find((o) => o.id === q.settled.option)?.label || '')}${R.items(s, 'decision').find((d) => d.from === q.id) ? ` → ${R.items(s, 'decision').find((d) => d.from === q.id).id}` : ''}` : esc(q.settled.text)} · ${name(q.settled.by)}, ${esc(q.settled.at)}</span></li>`).join('')}</ul></section>` : ''}
    <p class="muted small">Next commitment after agreement: tasks, in Linear.</p>`;
}

const ORIGIN = {
  mismatch: 'Surfaced because people applied the same case and answered differently.',
  nosource: 'Surfaced because nothing in the sources supports it.',
  contradiction: 'Surfaced because a new fact contradicts something we assumed.',
  newcomer: 'Surfaced by a newcomer’s case the plan does not answer.',
  unsure: 'Someone was not sure about a gathered statement.',
  disputed: 'Someone said a gathered statement is not true.',
  asked: 'Asked directly.',
};
function unclearCard(s, q, ui) {
  const can = canSettle(s, q, ui.viewer);
  const dis = can ? '' : ` disabled title="${esc(q.owner)} settles this${q.owner !== R.EPIC.owner ? ` (or ${R.EPIC.owner})` : ''}"`;
  const on = R.byId(s.items, q.on);
  const where = R.column(s, q);
  const openExit = ui.exit?.q === q.id ? ui.exit.how : null;
  const rec = q.recommended;
  return `<article class="uc${q.blocks ? ' blocks' : ''}${ui.sel === q.id ? ' sel' : ''}" data-ref="${q.id}">
    <header><button type="button" class="link strong" data-action="select" data-id="${q.id}">${q.id}</button>
      <span class="st st-unclear">${q.blocks ? 'Blocks' : 'Beside the path'}</span>
      <span class="where">on ${where === 'now' ? 'Today' : where === 'then' ? 'Then' : esc(where)}${on ? ` · ${esc(on.id)}` : ''}</span></header>
    <p class="uc-t">${esc(q.text)}</p>
    <p class="small muted">${esc(ORIGIN[q.origin] || '')} ${esc(q.why || '')}</p>
    <p class="small"><b>${name(q.owner)}</b> settles · raised by ${esc(q.raisedBy)}, ${esc(q.at)}</p>
    ${rec ? `<p class="small rec">${esc(rec.by)} recommends <b>${esc(q.options.find((o) => o.id === rec.option)?.label)}</b>: ${esc(rec.why)} <span class="muted">(agents recommend; people decide)</span></p>` : ''}
    <div class="exits" role="group" aria-label="Settle ${q.id}">
      ${q.options.length ? `<span class="exit-k">Decide</span>${q.options.map((o) => `<button type="button" class="btn${rec?.option === o.id ? ' primary' : ''}" data-action="decide" data-id="${q.id}" data-opt="${o.id}"${dis}>${esc(o.label)}</button>`).join('')}` : `<button type="button" class="btn" data-action="exit" data-id="${q.id}" data-opt="decided"${dis} aria-expanded="${openExit === 'decided'}">Decide…</button>`}
      <button type="button" class="btn" data-action="exit" data-id="${q.id}" data-opt="assumed"${dis} aria-expanded="${openExit === 'assumed'}">Assume…</button>
      <button type="button" class="btn" data-action="exit" data-id="${q.id}" data-opt="deferred"${dis} aria-expanded="${openExit === 'deferred'}">Defer…</button>
      <button type="button" class="btn ghost" data-action="block" data-id="${q.id}"${dis}>${q.blocks ? 'Doesn’t block' : 'Blocks'}</button>
    </div>
    ${openExit ? `<form class="exitform" data-form="settle" data-id="${q.id}" data-opt="${openExit}"><label>${{ decided: 'Decision, in one line', assumed: `Working assumption (owned by ${esc(ui.viewer)})`, deferred: 'Revisit when…' }[openExit]} <input name="text" required value="${esc(openExit === 'deferred' ? 'After the handoff pilot.' : '')}"></label><button class="btn primary">${SETTLED[openExit]}</button></form>` : ''}
    ${can ? '' : `<p class="small muted">${esc(q.owner)} settles this. You can add context in chat.</p>`}
  </article>`;
}

function areaSection(s, ui) {
  const cs = R.live(s, 'criterion');
  const me = R.person(ui.viewer);
  const mine = me ? cs.filter((c) => c.areas.includes(me.area) && !R.myTry(s, c, ui.viewer)) : [];
  return `<section class="sec"><h3>Each area applies the plan <small>one try per case is enough per area</small></h3>
    <table class="areas"><thead><tr><th scope="col">Case</th>${Object.entries(R.AREAS).map(([, a]) => `<th scope="col">${esc(a.label)}</th>`).join('')}</tr></thead><tbody>
    ${cs.map((c) => { const st = R.caseState(s, c); return `<tr data-ref="${c.id}"><th scope="row"><button type="button" class="link" data-action="select" data-id="${c.id}">${c.id}</button></th>${Object.keys(R.AREAS).map((a) => {
      if (!c.areas.includes(a)) return '<td class="na">·</td>';
      const by = st.valid.filter((t) => R.person(t.by)?.area === a && !R.person(t.by)?.newcomer);
      const cov = st.covered.includes(a);
      return `<td class="${cov ? 'y' : st.state === 'differs' && by.length ? 'd' : 'n'}">${cov ? `✓ ${by.filter((t) => t.choice === st.answer).map((t) => name(t.by)).join(', ')}` : st.state === 'differs' && by.length ? '≠ differs' : by.length ? '≠ re-apply' : '— not yet'}</td>`;
    }).join('')}</tr>`; }).join('')}
    </tbody></table>
    ${mine.length ? `<div class="mine"><p><b>Your cases (${esc(R.AREAS[me.area].label)})</b>: ${plural(mine.length, 'to apply')}.</p>${mine.map((c) => caseWidget(s, c, ui)).join('')}</div>` : me && !me.newcomer ? '<p class="small muted">You have applied every case in your area.</p>' : ''}
  </section>`;
}

// ------------------------------------------------------------------ item sheet (one identity, every view)
function sheet(s, ui) {
  if (ui.sel.startsWith('src:')) {
    const x = R.byId(s.sources, ui.sel.slice(4));
    if (!x) return '';
    const stmts = s.items.filter((i) => i.sources?.includes(x.id));
    return `<div class="sheet" role="region" aria-label="Selected source"><header><span class="kind">${icon(x.kind)} Source</span><button type="button" class="btn ghost tiny" data-action="close" aria-label="Close">✕</button></header>
      <h3>${esc(x.title)}</h3><p class="origin">${esc(x.origin)} · ${x.found === 'search' ? `found by ${esc(x.by)}’s search` : `brought by ${esc(x.by)}`} · ${esc(x.at)}</p>
      ${x.image ? `<figure><img src="${esc(x.image)}" alt="${esc(x.title)}"><figcaption>Agent Board screen · demo data · captured 15 Dec (f8a6fdc)</figcaption></figure>` : ''}
      <blockquote>${esc(x.excerpt)}</blockquote>
      <p>${x.checked ? `<span class="ok">✓ Checked by ${esc(x.checked.by)} · ${esc(x.checked.at)}</span>` : '<span class="warn">Not checked yet</span>'}</p>
      ${stmts.length ? `<p class="small">Supports ${stmts.map((i) => `<button type="button" class="link" data-action="select" data-id="${i.id}">${i.id}</button>`).join(', ')}</p>` : ''}</div>`;
  }
  const it = R.byId(s.items, ui.sel);
  if (!it) return '';
  const hist = R.historyOf(s, it.id);
  const owner = it.kind === 'question' ? it.owner : it.owner || (it.deciders || []).join(', ') || (R.isPerson(it.by) ? it.by : it.acceptedBy || R.ownerOf(it.by));
  const cs = it.kind === 'criterion' ? R.caseState(s, it) : null;
  return `<div class="sheet" role="region" aria-label="Selected item"><header><span class="kind">${esc(KIND[it.kind])} · ${esc(it.id)}</span>${stChip(s, it)}<button type="button" class="btn ghost tiny" data-action="close" aria-label="Close">✕</button></header>
    <h3>${esc(it.text)}</h3>
    ${it.retired ? `<p class="warn">Retired by ${esc(it.retired.by)} · ${esc(it.retired.why)}</p>` : ''}
    ${it.why && it.kind !== 'question' ? `<p>${esc(it.why)}</p>` : ''}
    ${it.rejected?.length ? `<p class="small">Rejected: ${it.rejected.map((r) => `<s>${esc(r.text)}</s> (${esc(r.why)})`).join('; ')}</p>` : ''}
    ${it.sources?.length ? `<p class="small">From ${it.sources.map((sid) => { const x = R.byId(s.sources, sid); return x ? `<button type="button" class="link" data-action="select" data-id="src:${sid}">${esc(x.title)}</button> ${x.checked ? '✓' : '(not checked)'}` : ''; }).join(', ')}</p>` : it.kind === 'assumption' || it.kind === 'fact' ? '<p class="small warn">No source.</p>' : ''}
    <p class="small muted">${owner ? `Owner: ${esc(owner)} · ` : ''}${it.kind === 'question' ? `raised by ${esc(it.raisedBy)}` : `added by ${esc(it.by)}`} · ${esc(it.at)}${it.checkWhen ? ` · ${esc(it.checkWhen)}` : ''}</p>
    ${cs ? caseWidget(s, it, ui) : ''}
    ${it.kind === 'question' && !it.settled ? unclearCard(s, it, ui) : ''}
    ${it.kind === 'question' && it.settled ? `<p><span class="st st-${it.settled.how}">${SETTLED[it.settled.how]}</span> ${esc(it.settled.text || it.options.find((o) => o.id === it.settled.option)?.label || '')} · ${name(it.settled.by)}, ${esc(it.settled.at)}</p>` : ''}
    ${it.kind !== 'question' && R.isPerson(ui.viewer) ? `<form class="raise" data-form="raise" data-id="${it.id}"><label>Not clear? <input name="text" required placeholder="What is unclear about ${esc(it.id)}?"></label><label class="cb"><input type="checkbox" name="blocks"> Blocks the next commitment</label><button class="btn">Raise</button></form>` : ''}
    <details class="hist"><summary>History (${hist.length})</summary><ol>${hist.map((e) => `<li><small>${esc(e.at)}</small> ${esc(e.by)} · ${esc(e.type)}</li>`).join('')}</ol></details>
  </div>`;
}
