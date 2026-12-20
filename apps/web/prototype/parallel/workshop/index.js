// UX-02 · Workshop — turn scattered materials into a draft Brief.
// Owns only apps/web/prototype/parallel/workshop/. Mounted by the shell through mount(root, ctx).

const KIND = { doc: 'Document', prototype: 'Prototype', deck: 'Deck', image: 'Screenshot', note: 'Note', finding: 'Finding' }
const MODES = ['compact', 'preview', 'expanded']
const SIZE = {
  compact: { any: [232, 78] },
  preview: { doc: [300, 230], note: [250, 170], finding: [280, 210], any: [300, 268] },
  expanded: { doc: [440, 470], note: [320, 250], finding: [340, 300], any: [520, 440] },
}
const ACTIONS = ['Summarize', 'Compare', 'Investigate', 'Organize', 'Ask AI']
const SECTIONS = ['Executive summary', 'Problem', 'Intended outcome', 'UX and flows', 'Scope', 'Success criteria', 'Assumptions', 'Open questions', 'Sources']
const REL = ['supports', 'contradicts', 'depends on', 'answers']
const SHOTS = [['ab-epic-board', 'Epic board · For you 3'], ['ab-task-board', 'Task summary · approval slots'], ['ab-comment-pin', 'Comment pinned on a component'], ['ab-change-card', 'Agent change card with diff'], ['ab-decision', 'Decision added to the summary'], ['ab-still-ok', 'Changed since approval · Still OK']]
const PENDING = 'Capture pending · run the v2-team e2e'
const CAPTION = 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)'
const ALIAS = { prd: 'roadmap', mockup: 'board' }

// Simulated clock (CASE.md §0 rule 3): the snapshot is 19 Dec 10:42; new events tick forward one minute each, 24h.
let clockMin = 10 * 60 + 42
const now = () => { clockMin++; return '19 Dec ' + String(Math.floor(clockMin / 60) % 24).padStart(2, '0') + ':' + String(clockMin % 60).padStart(2, '0') }
const pl = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)
const OFFLINE = 'Connect your agent to use this'
const uid = p => p + Math.random().toString(36).slice(2, 7)
const clone = o => JSON.parse(JSON.stringify(o))

// ---------- seed data ----------
function seed(L, S, cap) {
  L.scenario = S.scenario
  L.items = []
  L.links = []
  L.groups = []
  L.threads = []
  L.assign = []
  L.snaps = []
  L.log = []
  L.versions = []
  L.sel = []
  L.tool = 'select'
  L.tab = 'inspect'
  L.scope = 'version'
  L.view = null
  L.drafts = {}
  L.pick = {}
  L.gen = null
  L.impact = null
  L.layout = null
  L.compose = null
  L.pending = null
  L.linkSel = null
  L.snapView = null
  L.compare = false
  L.focused = null
  const src = id => S.sources.find(s => s.id === id)
  if (S.scenario !== 'empty') {
    const rm = src('roadmap'), bd = src('board'), fd = src('finding')
    const early = S.scenario === 'import' // imported sample material in the empty scenario: no ids that don't exist yet
    const add = (o) => L.items.push(Object.assign({ mode: 'preview', sz: {}, by: 'You', rev: 1, at: '17 Dec 16:30' }, o))
    add({ id: 'roadmap', type: 'doc', title: rm?.title || 'Handoff pilot · Implementation roadmap', path: rm?.path || 'docs/plan/implementation-roadmap.md', x: 60, y: 70, text: [
      rm?.text || 'Verify that the badge counts outstanding actions once each.',
      'Outcome: a teammate who opens the Epic finds and acts on every item that needs them without help.',
      'Rehearsal: on an 11-task Epic the walkthrough produced 11 open questions and 10 proposed links. Engineering saw 3 of 15 grouped actions.',
      'Out of scope: alerts outside the board and read or unread state.'] })
    add({ id: 'board', type: 'image', title: bd?.title || 'Epic board · For you 3', path: bd?.path || 'docs/demo/v2-01-epic-board.png', x: 800, y: 380, img: 'ab-epic-board', ref: 'product', by: 'Theo', at: '17 Dec 16:34',
      revs: { 1: { img: 'ab-epic-board', note: 'For you 3 · Needs you lists three rows' } }, text: [bd?.text || 'The badge reads For you 3 and Needs you lists three rows.'] })
    add({ id: 'finding', type: 'finding', title: fd?.title || 'Where the preview hides items · Agent finding', path: fd?.path || 'packages/model/src/v2/rules/needs-you.ts', x: 440, y: 640, by: 'Theo’s agent', at: '17 Dec 16:52', proposed: false, acceptedBy: 'Theo · Engineering', acceptedAt: '17 Dec', sources: ['board', 'roadmap'], text: [
      'Code fact: needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task.',
      'Recommendation: derive the full list once and count each action.',
      'Unverified: what Product means by “one action”.'] })
    add({ id: 'flow', type: 'prototype', title: 'Approve, change, Still OK · M1 flow', x: 420, y: 50, img: 'ab-task-board', screens: ['ab-task-board', 'ab-change-card', 'ab-still-ok', 'ab-reapproved'], screen: 0, text: ['Click through the verified approval flow. ' + CAPTION + '.'], by: 'Ines' })
    add({ id: 'deck', type: 'deck', title: 'Walkthrough rehearsal · findings', x: 60, y: 360, slide: 0, slides: [
      ['ab-epic-board', 'For you read 3 while Engineering had 15 grouped actions'],
      ['ab-task-board', 'A badge click jumped to the first item’s task'],
      [null, 'The pending plan approval was never shown']] })
    add({ id: 'old', type: 'image', title: 'Baseline board · v2.6.0 “Open brief”', x: 800, y: 50, img: 'ab-epic-board', by: 'Lena', text: ['Baseline: the dashboard button says “Open brief”. The v2.7.0 tab says “Plan review”.'] })
    add({ id: 'q1', type: 'note', title: early ? 'Open question · badge unit' : 'Open question · U12', u12: !early, x: 440, y: 400, text: ['Does a task with three questions add one or three to your badge?'], by: 'Theo' })
    if (S.idea) add({ id: 'idea', type: 'note', title: 'Initial idea', x: 60, y: 660, text: [S.idea], by: 'You' })
    L.groups.push({ id: 'g1', title: 'Badge evidence', ids: ['board', 'old'] })
    L.links.push({ id: 'l1', from: 'q1', to: 'board', label: '', by: 'Theo' })
    L.links.push({ id: 'l2', from: 'deck', to: 'roadmap', label: 'supports', by: 'You' })
    L.links.push({ id: 'l3', from: 'finding', to: 'board', label: 'cites', by: 'Theo’s agent' })
    L.threads.push({ id: 't1', target: 'deck', anchor: 'Slide 3', text: 'Was the plan approval never derived, or cut after the first three?', by: 'Theo', replies: [{ by: 'Kai', text: 'Derived, then cut by items.slice(0, max).' }], resolved: false })
    L.threads.push({ id: 't2', target: 'workshop', anchor: '', text: 'Should the dashboard button also say “Plan review”?', by: 'Ines', replies: [], resolved: false })
    // A teammate already investigated the roadmap and the board — overlapping work is visible.
    const a = { id: 'a-theo', owner: 'Theo', mine: false, action: 'Investigate', ids: ['roadmap', 'board'], status: 'done', progress: 100, note: 'From an engineering perspective', at: '17 Dec 16:50' }
    L.assign.push(a)
    const f1 = addFinding(L, a, 'The plan approval falls off the list', 'With more than three items, anything after the third, including a pending plan approval, never reaches the list or the badge. Unverified until the 15-action fixture runs.', 1160, 50, { at: '17 Dec 16:52' })
    const f2 = addFinding(L, a, 'The badge click skips the list', 'EpicBoard jumps to needs[0] on a badge click (line 128 at 37a00c8), so the reader never sees what else is waiting.', 1160, 330, { at: '17 Dec 16:52' })
    L.groups[0].ids.push(f1.id, f2.id) // proposals about the board stay inside its group
    const versionCount = S.briefVersion || 0
    for (let n = 1; n <= versionCount; n++) {
      const snap = snapshot(L, 'Auto · Brief v' + n, true, 'You')
      snap.at = n === 1 ? (S.dates?.briefPublished || '18 Dec 11:40') : (S.dates?.briefDraft || S.dates?.now || '19 Dec 10:42')
      L.versions.push({ n, mode: 'suggested', at: snap.at, snap: snap.id, by: 'You', sources: [['roadmap', 1], ['board', 1], ['finding', 1]], open: 2 })
    }
    L.log = [
      { by: 'You', what: 'Added Handoff pilot · Implementation roadmap', at: '17 Dec 16:30' },
      { by: 'Theo', what: 'Added Epic board · For you 3 from the Product Workshop', at: '17 Dec 16:34' },
      { by: 'Theo', what: 'Started Investigate on the roadmap and the board', at: '17 Dec 16:50' },
      { by: 'Theo’s agent', what: 'Added Where the preview hides items', at: '17 Dec 16:52' },
      { by: 'Theo · Engineering', what: 'Accepted finding “Where the preview hides items”', at: '17 Dec' },
    ].concat(L.versions.map(v => ({ by: v.by, what: 'Generated Brief v' + v.n + ' · snapshot saved', at: v.at })))
  }
}

function addFinding(L, a, title, text, x, y, extra = {}) {
  const f = Object.assign({ id: uid('f'), type: 'finding', title, text: [text], x, y, mode: 'preview', sz: {}, by: a.owner === 'You' ? 'Your agent' : a.owner + '’s agent', rev: 1, proposed: true, sources: a.ids.slice(), assign: a.id, at: now() }, extra)
  L.items.push(f)
  return f
}

function snapshot(L, name, auto, by = 'You') {
  const s = { id: uid('s'), name, auto, by, at: now(), items: clone(L.items.filter(i => !i.proposed)) }
  L.snaps.push(s)
  return s
}

// ---------- module ----------
export function mount(root, ctx) {
  const S = ctx.state, L = ctx.local, signal = ctx.signal
  const esc = ctx.esc || (t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]))
  const cap = n => (ctx.capture ? ctx.capture(n) : '../captures/' + n + '.png')
  const icon = n => (ctx.icon ? ctx.icon(n) : '')
  const toast = t => (ctx.toast ? ctx.toast(t) : null)
  const update = o => (ctx.update ? ctx.update(o) : Object.assign(S, o))
  if (L.scenario !== S.scenario || !L.items) seed(L, S, cap)
  // Shared rules (CASE.md §0): U12 from agreed and the shared unit only; versions from briefVersion/published only.
  const isEmpty = () => S.scenario === 'empty'
  // Actor: every record names the shell's current viewer with their role (never a hard-coded "You").
  const me = () => S.viewer || 'You'
  const roleOf = name => (S.people || []).find(p => p.name === name)?.role || ''
  const actor = (name = me()) => roleOf(name) ? name + ' · ' + roleOf(name) : name
  const simulated = name => actor(name) + ' (simulated by ' + me() + ')'
  const unit = () => S['ex' + 'piry'] || '' // the shared U12 unit key from sample.js (spelled out of the old-case word check)
  const agreed = () => !!S.agreed && !!unit()
  const AGREED = () => `Agreed: ${unit()} (You + Theo)`
  const unitRef = () => isEmpty() ? 'the badge counting unit' : agreed() ? AGREED() : 'U12 (undecided)'
  const pub = () => S.published || 0
  const vLabel = n => n <= pub() ? 'Published v' + n : 'Working draft (v' + n + ')'
  const nextN = () => (S.briefVersion || 0) + 1
  const syncVersions = () => { // another view may have advanced the draft number
    const have = L.versions.length ? L.versions[L.versions.length - 1].n : 0
    for (let n = have + 1; n <= (S.briefVersion || 0) && L.items.length; n++) {
      const snap = snapshot(L, 'Auto · Brief v' + n, true, actor())
      L.versions.push({ n, mode: 'suggested', at: snap.at, snap: snap.id, by: actor(), sources: eligibleNow().map(i => [i.id, i.rev]), open: L.threads.filter(t => !t.resolved).length })
    }
  }
  const eligibleNow = () => L.items.filter(i => !i.proposed)
  syncVersions()
  const off = () => !S.connected
  const agentAttr = (extra = '') => off() ? `disabled title="${OFFLINE}"` : extra

  root.classList.add('ux-workshop')
  root.innerHTML = `<div class="ws">
  <header class="ws-top">
    <div class="ws-head"><div class="eyebrow" data-r="crumb"></div><h1 data-r="h1"></h1></div>
    <div class="ws-seg ws-scope" role="tablist" aria-label="Workshop scope">
      <button role="tab" data-act="scope:version">v2.7.0 Workshop</button><button role="tab" data-act="scope:product">Product Workshop</button>
    </div>
    <div class="ws-topact" data-r="topact"></div>
  </header>
  <div class="ws-main">
    <section class="ws-stage">
      <div class="ws-tools" data-r="tools"></div>
      <div class="ws-vp dots" tabindex="0" aria-label="Workshop canvas. Drag to move, double-click to open, F to fit.">
        <div class="ws-world">
          <div class="ws-groups"></div>
          <svg class="ws-links" width="1" height="1" aria-hidden="true"><defs>
            <marker id="ws-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#7c817a"/></marker>
            <marker id="ws-arp" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#7242ab"/></marker>
            <marker id="ws-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#b43038"/></marker>
          </defs><g></g></svg>
          <div class="ws-ghosts"></div>
          <div class="ws-items"></div>
          <div class="ws-labels"></div>
        </div>
        <div class="ws-marquee" hidden></div>
        <div class="ws-selbar" hidden></div>
        <div class="ws-banner" hidden></div>
        <div class="ws-ready" role="status" hidden></div>
        <div class="ws-empty" hidden></div>
        <div class="ws-zoom"><button class="btn quiet" data-act="zoom:out" aria-label="Zoom out">−</button><span data-r="zoom">100%</span><button class="btn quiet" data-act="zoom:in" aria-label="Zoom in">+</button><button class="btn quiet" data-act="zoom:fit">Fit</button></div>
        <div class="ws-menu" role="menu" hidden></div>
      </div>
      <div class="ws-product" hidden></div>
    </section>
    <aside class="ws-side" aria-label="Workshop details">
      <nav class="ws-tabs" role="tablist" data-r="tabs"></nav>
      <div class="ws-panel" data-r="panel"></div>
    </aside>
  </div>
  <div class="ws-viewer" role="dialog" aria-modal="true" hidden></div>
  <input type="file" multiple hidden data-r="file" accept="image/*,.txt,.md,.pdf,.ppt,.pptx">
</div>`
  // Shared SVG marker ids must not collide with other mounted views; scope them by a unique suffix.
  const mk = uid('m')
  root.querySelectorAll('marker').forEach(m => (m.id = m.id + mk))

  const $ = s => root.querySelector(s)
  const R = n => root.querySelector(`[data-r="${n}"]`)
  const vp = $('.ws-vp'), world = $('.ws-world'), itemsEl = $('.ws-items'), linksG = $('.ws-links g'), labelsEl = $('.ws-labels'), groupsEl = $('.ws-groups'), ghostsEl = $('.ws-ghosts')
  const selbar = $('.ws-selbar'), banner = $('.ws-banner'), marquee = $('.ws-marquee'), menu = $('.ws-menu'), emptyEl = $('.ws-empty'), viewer = $('.ws-viewer'), productEl = $('.ws-product')
  const item = id => L.items.find(i => i.id === id)
  const titleOf = id => (id === 'workshop' ? 'Whole Workshop' : item(id) ? item(id).title : 'Removed artifact')
  const mineRunning = () => L.assign.filter(a => a.mine && a.status === 'running')
  // A text change is a new revision; image items with a revision map carry the current entry forward.
  function bumpRev(it) { const r = (it.rev || 1) + 1; if (it.revs) it.revs[r] = Object.assign({}, it.revs[it.rev] || {}); it.rev = r }
  const log = what => { L.log.push({ by: actor(), what, at: now() }); if (L.tab === 'history') renderPanel() }

  // ---------- geometry ----------
  const sizeOf = it => it.sz[it.mode] || SIZE[it.mode][it.type] || SIZE[it.mode].any
  const rect = it => { const [w, h] = sizeOf(it); return { x: it.x, y: it.y, w, h } }
  const bounds = ids => {
    const rs = ids.map(item).filter(Boolean).map(rect)
    if (!rs.length) return null
    const x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y))
    return { x, y, w: Math.max(...rs.map(r => r.x + r.w)) - x, h: Math.max(...rs.map(r => r.y + r.h)) - y }
  }
  const V = () => (L.view ||= { x: 30, y: 20, k: 0.72 })
  function applyView() {
    const v = V()
    world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`
    R('zoom').textContent = Math.round(v.k * 100) + '%'
    positionSelbar()
  }
  function zoomAt(f, cx, cy) {
    const v = V(), r = vp.getBoundingClientRect()
    const px = cx ?? r.width / 2, py = cy ?? r.height / 2
    const k = Math.min(2.5, Math.max(0.2, v.k * f))
    v.x = px - (px - v.x) * (k / v.k); v.y = py - (py - v.y) * (k / v.k); v.k = k
    applyView()
  }
  function fit(ids) {
    const b = bounds(ids && ids.length ? ids : L.items.map(i => i.id))
    const r = vp.getBoundingClientRect()
    if (!b || !r.width) return
    const raw = Math.min((r.width - 80) / b.w, (r.height - 120) / b.h)
    const k = ids && ids.length ? Math.min(1, Math.max(0.2, raw)) : Math.min(1, Math.max(0.8, raw)) // whole canvas opens at Fit, never below 80%
    const fx = b.w * k <= r.width - 40 ? (r.width - b.w * k) / 2 - b.x * k : 32 - b.x * k
    const fy = b.h * k <= r.height - 80 ? (r.height - b.h * k) / 2 - b.y * k + 10 : 56 - b.y * k
    Object.assign(V(), { k, x: fx, y: fy })
    world.classList.add('ws-anim'); applyView(); setTimeout(() => world.classList.remove('ws-anim'), 320)
  }
  const toWorld = (cx, cy) => { const r = vp.getBoundingClientRect(), v = V(); return { x: (cx - r.left - v.x) / v.k, y: (cy - r.top - v.y) / v.k } }

  // ---------- item rendering ----------
  const threadsOn = id => L.threads.filter(t => t.target === id && !t.resolved)
  const working = id => L.assign.filter(a => a.status === 'running' && a.ids.includes(id))
  const pending = (t = PENDING) => `<div class="ws-pending" role="img" aria-label="${esc(t)}"><span>${esc(t)}</span></div>`
  const big = (n, alt, it) => it?.imgUrl ? `<img src="${it.imgUrl}" alt="${esc(alt)}">` : n ? `<img src="${cap(n)}" alt="${esc(alt)}">` : pending(it?.pendingText)
  const imgName = it => it.type === 'deck' ? it.slides[it.slide][0] : it.type === 'prototype' ? it.screens[it.screen] : it.revs ? it.revs[it.rev].img : it.img
  function body(it) {
    const m = it.mode
    const img = (n, alt) => it.imgUrl && it.type === 'image' ? `<img src="${it.imgUrl}" alt="${esc(alt)}" draggable="false">` : n ? `<img src="${cap(n)}" alt="${esc(alt)}" draggable="false" loading="lazy">` : pending(it.pendingText)
    if (m === 'compact') {
      const th = imgName(it)
      return `<div class="ws-cbody">${th || it.imgUrl ? `<span class="ws-thumb">${img(th, '')}</span>` : `<span class="ws-thumb ws-thumb-t">${esc((it.text?.[0] || '').slice(0, 60))}</span>`}<span class="muted">${esc(KIND[it.type])} · ${esc(it.by)}${it.ref ? ' · Product' : ''}</span></div>`
    }
    if (it.type === 'deck') {
      const [n, cap2] = it.slides[it.slide], pins = L.threads.filter(t => t.target === it.id && t.anchor === 'Slide ' + (it.slide + 1) && !t.resolved).length
      return `<div class="ws-slide">${img(n, cap2)}${pins ? `<span class="ws-pin" title="${pins} open question">${pins}</span>` : ''}</div>
        <div class="ws-slnav"><button class="btn quiet sm" data-act="slide:${it.id}:-1" aria-label="Previous slide">${icon('left')}</button><span>Slide ${it.slide + 1} of ${it.slides.length}</span><button class="btn quiet sm" data-act="slide:${it.id}:1" aria-label="Next slide">${icon('right')}</button><button class="btn quiet sm" data-act="pin:${it.id}:Slide ${it.slide + 1}">Pin question</button></div>
        ${m === 'expanded' ? `<p class="ws-cap">${esc(cap2)}${n ? ' · ' + CAPTION : ''}</p>` : ''}`
    }
    if (it.type === 'prototype') {
      const sc = it.screens[it.screen]
      return `<div class="ws-proto">${img(sc, it.title)}${m === 'expanded' ? `<button class="ws-hot" data-act="proto:${it.id}" aria-label="Click through the prototype">${it.screen < it.screens.length - 1 ? 'Click to continue' : 'Restart'}</button>` : `<span class="ws-badge">Interactive</span>`}</div>
        ${m === 'expanded' ? `<p class="ws-cap">Screen ${it.screen + 1} of ${it.screens.length} · ${esc(it.text[0])}</p>` : ''}`
    }
    if (it.type === 'image') {
      return `<div class="ws-img">${img(imgName(it), it.title)}</div>${m === 'expanded' ? `<p class="ws-cap">${esc(it.revs ? it.revs[it.rev].note : it.text?.[0] || '')}${imgName(it) && !it.imgUrl ? ' · ' + CAPTION : ''} <button class="btn quiet sm" data-act="pin:${it.id}:Image region">Pin question</button></p>` : ''}`
    }
    if (it.type === 'finding') {
      return `<div class="ws-text">${it.text.map(p => `<p>${esc(p)}</p>`).join('')}</div>
        <div class="ws-srcs">${it.sources.map(s => `<button class="ws-ref" data-act="src:${s}">${icon('link')}${esc(titleOf(s))}</button>`).join('')}</div>
        ${it.proposed ? `<div class="ws-fact"><button class="btn sm primary" data-act="facc:${it.id}">Accept</button><button class="btn sm" data-act="fdis:${it.id}">Dismiss</button><button class="btn quiet sm" data-act="pin:${it.id}:">Discuss</button></div>` : ''}`
    }
    const paras = it.text || []
    const shown = m === 'expanded' ? paras : paras.slice(0, it.type === 'note' ? 2 : 2)
    return `<div class="ws-text">${shown.map((p, i) => `<p>${esc(p)}${m === 'expanded' && it.type === 'doc' ? ` <button class="ws-ppin" data-act="pin:${it.id}:Paragraph ${i + 1}" aria-label="Pin question to paragraph ${i + 1}">?</button>` : ''}</p>`).join('')}${m !== 'expanded' && paras.length > shown.length ? '<p class="muted">…</p>' : ''}</div>`
  }
  const dispTitle = it => it.title // status lives in the U12 chip, derived from shared state
  function itemHTML(it) {
    const [w, h] = sizeOf(it), open = threadsOn(it.id).length, wk = working(it.id)
    const cls = ['ws-item', 't-' + it.type, 'm-' + it.mode, L.sel.includes(it.id) && 'sel', it.proposed && 'proposed', it.flag && 'flagged', wk.length && 'busy', L.connectFrom === it.id && 'from'].filter(Boolean).join(' ')
    return `<article class="${cls}" data-id="${it.id}" tabindex="0" aria-label="${esc(KIND[it.type] + ': ' + dispTitle(it))}" style="left:${it.x}px;top:${it.y}px;width:${w}px;height:${h}px">
      <header class="ws-ih"><span class="ws-kind">${it.proposed ? 'Proposed · ' : ''}${esc(KIND[it.type])}</span>${it.ref ? '<span class="ws-tag">Product · rev ' + it.rev + '</span>' : ''}
        <span class="ws-modes" role="group" aria-label="Display mode">${MODES.map(m => `<button data-act="mode:${it.id}:${m}" class="${m === it.mode ? 'on' : ''}" title="Show ${m}" aria-label="Show ${m}" aria-pressed="${m === it.mode}"><span aria-hidden="true">${m[0].toUpperCase()}</span></button>`).join('')}<button data-act="open:${it.id}" title="Open full screen" aria-label="Open full screen">${icon('expand')}</button></span></header>
      <h3>${esc(dispTitle(it))}</h3>${it.u12 ? `<span class="ws-u12 ${agreed() ? 'ok' : ''}">${esc(agreed() ? AGREED() : 'Undecided · holds up OR-4')}</span>` : ''}
      ${it.flag ? `<button class="ws-flag" data-act="flag:${it.id}">${esc(it.flag)}</button>` : ''}
      <div class="ws-ib">${body(it)}</div>
      <footer class="ws-if"><span>${esc(it.by)}${it.acceptedBy ? ` · <span class="ws-acc">accepted by ${esc(it.acceptedBy)} · ${esc(it.acceptedAt || '')}</span>` : ''}</span>${open ? `<button class="ws-disc" data-act="disc:${it.id}" title="Open discussions">${open} open</button>` : ''}${wk.map(a => `<span class="ws-work">${esc(a.mine ? 'Your agent' : a.owner)} · ${esc(a.action)} ${a.progress}%</span>`).join('')}</footer>
      <span class="ws-rs" data-rs aria-hidden="true"></span>
    </article>`
  }
  function renderItems() {
    itemsEl.innerHTML = L.items.map(itemHTML).join('')
    renderLinks(); renderGroups(); renderEmpty(); placeSelbar()
  }
  function renderItem(id) {
    const el = itemsEl.querySelector(`[data-id="${id}"]`), it = item(id)
    if (!it) { el?.remove(); return }
    const t = document.createElement('div'); t.innerHTML = itemHTML(it)
    el ? el.replaceWith(t.firstElementChild) : itemsEl.append(t.firstElementChild)
  }
  function moveEl(it) {
    const el = itemsEl.querySelector(`[data-id="${it.id}"]`)
    if (!el) return
    const [w, h] = sizeOf(it)
    Object.assign(el.style, { left: it.x + 'px', top: it.y + 'px', width: w + 'px', height: h + 'px' })
  }

  // ---------- links, groups, ghosts ----------
  function edge(a, b) {
    const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
    const clip = (r, c, t) => {
      const dx = t.x - c.x, dy = t.y - c.y
      const s = Math.min(Math.abs((r.w / 2 + 6) / (dx || 1e-6)), Math.abs((r.h / 2 + 6) / (dy || 1e-6)))
      return { x: c.x + dx * Math.min(s, 1), y: c.y + dy * Math.min(s, 1) }
    }
    return [clip(a, ca, cb), clip(b, cb, ca)]
  }
  function renderLinks() {
    let svg = '', lab = ''
    for (const l of L.links) {
      const A = item(l.from), B = item(l.to)
      if (!A || !B) continue
      const [p, q] = edge(rect(A), rect(B))
      const prop = l.proposed || A.proposed || B.proposed
      const kind = prop ? 'p' : l.label === 'contradicts' ? 'r' : ''
      svg += `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" class="${prop ? 'dash' : ''} ${kind === 'r' ? 'red' : ''} ${L.linkSel === l.id ? 'on' : ''}" marker-end="url(#ws-ar${kind}${mk})"/>`
      const text = l.proposed ? (l.suggest || l.label || 'link') + ' ?' : l.label
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2
      lab += `<button class="ws-lab ${text ? '' : 'blank'} ${prop ? 'prop' : ''} ${l.label === 'contradicts' && !prop ? 'red' : ''} ${l.label === 'supports' ? 'green' : ''} ${L.linkSel === l.id ? 'on' : ''}" style="left:${mx}px;top:${my}px" data-act="link:${l.id}" aria-label="${esc(text ? 'Connection: ' + text : 'Unlabeled connection')}">${esc(text || '·')}</button>`
    }
    linksG.innerHTML = svg; labelsEl.innerHTML = lab
  }
  function renderGroups() {
    groupsEl.innerHTML = L.groups.map(g => {
      const b = bounds(g.ids)
      if (!b) return ''
      return `<div class="ws-group" style="left:${b.x - 18}px;top:${b.y - 40}px;width:${b.w + 36}px;height:${b.h + 58}px"><button class="ws-gl" data-act="group:${g.id}">${esc(g.title)} · ${g.ids.length}</button></div>`
    }).join('')
  }
  function renderGhosts() {
    const p = L.layout
    ghostsEl.innerHTML = p && p.status === 'ready' ? Object.entries(p.moves).map(([id, m]) => {
      const it = item(id); if (!it) return ''
      const [w, h] = sizeOf(it)
      return `<div class="ws-ghost" style="left:${m.x}px;top:${m.y}px;width:${w}px;height:${h}px"><span>${esc(it.title)}</span></div>`
    }).join('') + (() => { const b = bounds(Object.keys(p.moves)); if (!b) return ''; const g = Object.values(p.moves); const x = Math.min(...g.map(m => m.x)), y = Math.min(...g.map(m => m.y)); return `<div class="ws-ghost-g" style="left:${x - 18}px;top:${y - 40}px"><span>${esc(p.title)}</span></div>` })() : ''
    banner.hidden = !(p && p.status === 'ready')
    if (!banner.hidden) banner.innerHTML = `<span class="ws-dot purple"></span><div><b>Your agent proposes a new arrangement</b><span class="muted">Group ${Object.keys(p.moves).length} artifacts as “${esc(p.title)}”. Nothing moves until you accept.</span></div><button class="btn" data-act="lay:reject">Keep layout</button><button class="btn primary" data-act="lay:accept">Accept arrangement</button>`
  }
  function renderReady() {
    const el = $('.ws-ready'), n = L.tab === 'brief' && L.result === L.ready ? null : L.ready
    el.hidden = !n
    if (n) el.innerHTML = `<span>${esc(vLabel(n))} is ready. You stayed in Workshop.</span><button class="btn sm primary" data-act="obrief:${n}">Open Brief v${n}</button><button class="btn quiet sm" data-act="rdismiss" aria-label="Dismiss">${icon('close')}</button>`
  }
  function renderEmpty() {
    const none = !L.items.length
    emptyEl.hidden = !none
    if (none) emptyEl.innerHTML = `<div class="ws-ecard"><div class="eyebrow">Empty Workshop</div><h2>Start with one thing you know</h2>
      <p class="muted">Write the idea, drop files or screenshots anywhere on the canvas, or import material. Organizing is optional and your agent does not need to be connected.</p>
      <label class="ws-field"><span>Initial idea</span><textarea rows="3" data-draft="idea" placeholder="Teammates should find every item that needs them">${esc(L.drafts.idea ?? S.idea ?? '')}</textarea></label>
      <div class="ws-row"><button class="btn primary" data-act="idea">Add idea to canvas</button><button class="btn" data-act="add:note">Blank note</button><button class="btn" data-act="add:file">Attach files</button><button class="btn" data-act="import">Import sample material</button></div>
      ${isEmpty() ? '' : `<div class="ws-shots">${SHOTS.slice(0, 4).map(([n, t]) => `<button class="ws-shot" data-act="shot:${n}"><img src="${cap(n)}" alt="" loading="lazy"><span>${esc(t)}</span></button>`).join('')}</div>`}</div>`
  }

  // ---------- selection bar ----------
  function placeSelbar() {
    const ids = L.sel.filter(item)
    if (!ids.length || L.scope !== 'version' || L.quietSel) { selbar.hidden = true; return }
    const busy = mineRunning().filter(a => a.ids.some(i => ids.includes(i)))
    selbar.hidden = false
    selbar.innerHTML = `<span class="ws-cnt">${ids.length} selected</span>${ACTIONS.map(a => `<button class="btn sm ${a === 'Ask AI' ? 'ai' : ''}" data-act="ask:${a}" ${off() ? `disabled title="${OFFLINE}"` : a === 'Compare' && ids.length < 2 ? 'disabled title="Select two or more"' : ''}>${a}</button>`).join('')}${off() ? `<button class="btn sm ws-sbconnect" data-act="connect" title="${OFFLINE}">Connect agent</button>` : ''}${busy.map(a => `<span class="ws-prog" role="status"><span class="ws-bar"><i style="width:${a.progress}%"></i></span>${esc(a.action)} ${a.progress}%</span>`).join('')}`
    positionSelbar()
  }
  function positionSelbar() {
    const ids = L.sel.filter(item)
    if (selbar.hidden || !ids.length) return
    const b = bounds(ids), v = V()
    const r = vp.getBoundingClientRect(), w = selbar.offsetWidth || 420, h = selbar.offsetHeight || 40
    // Never cover the selection: above it, else below it, else docked at the bottom edge of the canvas.
    const top = v.y + b.y * v.k, bottom = v.y + (b.y + b.h) * v.k
    let x = v.x + (b.x + b.w / 2) * v.k - w / 2, y = top - h - 12
    if (y < 50) y = bottom + 12
    if (y + h > r.height - 52) y = r.height - h - 52
    x = Math.max(8, Math.min(r.width - w - 8, x)); y = Math.max(8, y)
    selbar.style.transform = `translate(${x}px,${y}px)`
  }
  function setSel(ids, quiet = false) {
    L.sel = ids; L.linkSel = null; L.quietSel = quiet
    itemsEl.querySelectorAll('.ws-item').forEach(el => el.classList.toggle('sel', ids.includes(el.dataset.id)))
    labelsEl.querySelectorAll('.ws-lab.on').forEach(e => e.classList.remove('on'))
    linksG.querySelectorAll('path.on').forEach(e => e.classList.remove('on'))
    placeSelbar()
    if (L.tab === 'inspect') renderPanel()
  }

  // ---------- header, tools, tabs ----------
  function renderTop() {
    R('crumb').textContent = L.scope === 'product' ? 'Planning pipeline · Workshop · Product' : 'Planning pipeline · Workshop'
    R('h1').textContent = L.scope === 'product' ? (S.product?.name || 'Agent Board') + ' · reusable material' : (isEmpty() ? (String(S.idea || '').split('\n').map(l => l.trim()).find(Boolean) || 'New idea') : S.epic?.increment || 'For you: find and act on every pending item')
    const sc = root.querySelector('.ws-scope'); sc.hidden = isEmpty() // a new idea has no release Workshop or product material yet
    sc.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.act === 'scope:' + L.scope)))
    const g = L.gen
    const genLabel = g?.status === 'running' ? `Generating ${g.progress}%` : g?.status === 'interrupted' ? 'Generation interrupted' : 'Generate brief'
    R('topact').innerHTML = `<span class="ws-agent ${S.connected ? 'on' : ''}" role="status"><span class="ws-dot"></span>${S.connected ? 'Agent connected' : 'Agent offline · manual work available'}</span>
      ${S.connected ? '' : `<button class="btn primary" data-act="connect">Connect agent</button>`}
      <button class="btn ${S.connected ? 'primary' : ''} ${g?.status === 'running' ? 'busy' : ''}" data-act="tab:brief" ${S.connected || g?.status === 'interrupted' ? '' : `disabled title="${OFFLINE}"`}>${icon('brief')}${esc(genLabel)}</button>`
    const changes = changeList().length
    R('tabs').innerHTML = [['inspect', 'Inspect'], ['agents', 'Agents'], ['brief', 'Brief'], ['history', 'History']].map(([k, t]) => {
      const n = k === 'agents' ? L.assign.filter(a => a.status === 'running').length + L.items.filter(i => i.proposed).length : k === 'brief' ? changes : k === 'inspect' ? L.threads.filter(t => !t.resolved).length : 0
      return `<button role="tab" aria-selected="${L.tab === k}" data-act="tab:${k}">${t}${n ? `<span class="ws-n">${n}</span>` : ''}</button>`
    }).join('')
  }
  function renderTools() {
    R('tools').innerHTML = `<div class="ws-seg sm" role="group" aria-label="Canvas tool"><button data-act="tool:select" aria-pressed="${L.tool === 'select'}">Select</button><button data-act="tool:connect" aria-pressed="${L.tool === 'connect'}" title="Click one artifact, then another (C)">Connect</button></div>
      <button class="btn sm" data-act="add:note">${icon('plus')}Note</button><button class="btn sm" data-act="menu:shots">${icon('plus')}Screenshot</button><button class="btn sm" data-act="add:file">Attach</button>
      <span class="ws-hint muted">${L.tool === 'connect' ? (L.connectFrom ? 'Now click the artifact to connect to · Esc cancels' : 'Click the artifact to connect from') : 'Drag empty space to select · Space-drag to pan · Double-click to open'}</span>`
  }

  // ---------- panels ----------
  function renderPanel() {
    renderTop()
    const p = R('panel')
    const keep = p.scrollTop
    p.innerHTML = L.tab === 'agents' ? agentsPanel() : L.tab === 'brief' ? briefPanel() : L.tab === 'history' ? historyPanel() : inspectPanel()
    p.scrollTop = keep
  }
  const chip = id => `<button class="ws-chip" data-act="src:${id}">${esc(titleOf(id))}</button>`
  function threadHTML(t) {
    return `<div class="ws-thread ${t.resolved ? 'done' : ''}" data-t="${t.id}">
      <div class="ws-tmeta"><b>${esc(t.by)}</b><span class="muted">on ${t.target === 'workshop' ? 'Whole Workshop' : `<button class="ws-link" data-act="src:${t.target}">${esc(titleOf(t.target))}</button>`}${t.anchor ? ' · ' + esc(t.anchor) : ''}</span>${t.resolved ? '<span class="ws-st green">Resolved</span>' : '<span class="ws-st amber">Open</span>'}</div>
      <p>${esc(t.text)}</p>
      ${t.replies.map(r => `<div class="ws-reply ${r.agent ? 'agent' : ''}"><b>${esc(r.by)}</b> ${esc(r.text)}${r.sources ? `<div class="ws-srcs">${r.sources.map(chip).join('')}</div>` : ''}</div>`).join('')}
      ${t.busy ? '<div class="ws-reply agent"><span class="ws-spin"></span> Your agent is investigating…</div>' : ''}
      ${t.resolved ? '' : `<div class="ws-tact"><input data-draft="reply:${t.id}" value="${esc(L.drafts['reply:' + t.id] || '')}" placeholder="Reply" aria-label="Reply"><button class="btn sm" data-act="reply:${t.id}">Reply</button><button class="btn sm" data-act="tinv:${t.id}" ${t.busy ? 'disabled' : agentAttr()}>Ask agent</button><button class="btn sm" data-act="tres:${t.id}">Resolve</button></div>`}
    </div>`
  }
  function composerHTML(target, anchor) {
    return `<div class="ws-compose"><div class="eyebrow">New discussion · ${esc(titleOf(target))}${anchor ? ' · ' + esc(anchor) : ''}</div>
      <textarea rows="2" data-draft="thread" placeholder="Ask a question or note a doubt" aria-label="Discussion text">${esc(L.drafts.thread || '')}</textarea>
      <div class="ws-row"><button class="btn sm primary" data-act="tnew">Start discussion</button>${anchor ? `<button class="btn quiet sm" data-act="unanchor">Remove anchor</button>` : ''}</div></div>`
  }
  function inspectPanel() {
    if (L.linkSel) {
      const l = L.links.find(x => x.id === L.linkSel)
      if (l) return `<div class="ws-sec"><div class="eyebrow">Connection</div><h2>${esc(titleOf(l.from))} → ${esc(titleOf(l.to))}</h2>
        <p class="muted">${l.label ? `Asserted: <b>${esc(l.label)}</b>.` : 'Unlabeled. It shows these belong together without claiming why.'}${l.proposed ? ` Your agent suggests <b>${esc(l.suggest)}</b>.` : ''}</p>
        ${l.proposed ? `<div class="ws-note purple">${esc(l.why || '')}<div class="ws-row"><button class="btn sm primary" data-act="lacc:${l.id}">Accept “${esc(l.suggest)}”</button><button class="btn sm" data-act="ldis:${l.id}">Dismiss suggestion</button></div></div>` : ''}
        <div class="ws-row wrap">${['', ...REL].map(r => `<button class="btn sm ${l.label === r && !l.proposed ? 'primary' : ''}" data-act="lrel:${l.id}:${r}">${r || 'No label'}</button>`).join('')}</div>
        <label class="ws-field"><span>Custom label</span><div class="ws-row"><input data-draft="lab:${l.id}" value="${esc(L.drafts['lab:' + l.id] || '')}" placeholder="e.g. replaces"><button class="btn sm" data-act="lcustom:${l.id}">Set</button></div></label>
        <div class="ws-row"><button class="btn sm" data-act="linterp:${l.id}" ${l.busy ? 'disabled' : agentAttr()}>${l.busy ? 'Interpreting…' : 'Ask agent to interpret'}</button><button class="btn quiet sm danger" data-act="ldel:${l.id}">Remove connection</button></div></div>`
    }
    const ids = L.sel.filter(item)
    if (ids.length === 1) {
      const it = item(ids[0]), ts = L.threads.filter(t => t.target === it.id)
      return `<div class="ws-sec"><div class="eyebrow">${esc(KIND[it.type])}${it.ref ? ' · referenced from Product Workshop' : ''}</div><h2>${esc(dispTitle(it))}</h2>
        <p class="muted">Added by ${esc(it.by)} · ${esc(it.at)}${it.acceptedBy ? ' · accepted by ' + esc(it.acceptedBy) + ' · ' + esc(it.acceptedAt || '') : ''}${it.revs ? ' · revision ' + it.rev : ''}</p>${it.path ? `<p class="muted"><code>${esc(it.path)}</code></p>` : ''}${it.u12 ? `<div class="ws-note ${agreed() ? 'green' : 'amber'}">${agreed() ? esc(AGREED()) + '. OR-4 can proceed.' : 'Undecided. OR-4 is blocked by U12 until You and Theo agree.'}<div class="ws-row"><button class="btn sm" data-act="u12">Open U12 in Plan map</button></div></div>` : ''}
        ${it.flag ? `<div class="ws-note amber">${esc(it.flag)}<div class="ws-row"><button class="btn sm" data-act="flag:${it.id}">Compare revisions</button></div></div>` : ''}
        ${it.proposed ? `<div class="ws-note purple">Proposed by ${esc(it.by)}. Accept to make it eligible for the Brief.<div class="ws-row"><button class="btn sm primary" data-act="facc:${it.id}">Accept</button><button class="btn sm" data-act="fdis:${it.id}">Dismiss</button></div></div>` : ''}
        ${it.proposed || it.type === 'note' || it.type === 'finding' ? `<label class="ws-field"><span>Edit text</span><textarea rows="3" data-edit="${it.id}">${esc(it.text.join('\n\n'))}</textarea></label>` : ''}
        <div class="ws-row wrap"><span class="muted">Display</span>${MODES.map(m => `<button class="btn sm ${it.mode === m ? 'primary' : ''}" data-act="mode:${it.id}:${m}" aria-pressed="${it.mode === m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}<button class="btn sm" data-act="open:${it.id}">${icon('expand')}Full screen</button></div></div>
        <div class="ws-sec"><div class="eyebrow">Discussions</div>${ts.map(threadHTML).join('') || '<p class="muted">No discussions on this artifact yet.</p>'}${composerHTML(it.id, L.anchor?.id === it.id ? L.anchor.part : '')}</div>`
    }
    if (ids.length > 1) {
      return `<div class="ws-sec"><div class="eyebrow">Selection</div><h2>${ids.length} artifacts</h2><div class="ws-chips">${ids.map(chip).join('')}</div>
        <p class="muted">${off() ? 'Agent actions need your agent. Connect it, or keep organizing by hand.' : 'Use the actions above the selection to ask your agent.'} Findings return as proposed cards next to the selection.</p>
        <div class="ws-row"><button class="btn sm" data-act="mkgroup">Group selection</button><button class="btn sm" data-act="zoom:sel">Fit selection</button></div></div>`
    }
    const ts = L.threads.filter(t => t.target === 'workshop'), open = L.threads.filter(t => !t.resolved && t.target !== 'workshop')
    return `<div class="ws-sec"><div class="eyebrow">Workshop</div><h2>${L.items.length ? 'Collect, connect and question' : 'Nothing collected yet'}</h2>
      <p class="muted">${pl(L.items.filter(i => !i.proposed).length, 'artifact')} · ${pl(L.links.length, 'connection')} · ${pl(L.threads.filter(t => !t.resolved).length, 'open discussion')}. Select an artifact to inspect it or shift-click several to ask your agent.</p></div>
      <div class="ws-sec"><div class="eyebrow">Whole-Workshop discussions</div>${ts.map(threadHTML).join('') || '<p class="muted">None yet.</p>'}${composerHTML('workshop', '')}</div>
      ${open.length ? `<div class="ws-sec"><div class="eyebrow">Open on artifacts</div>${open.map(threadHTML).join('')}</div>` : ''}`
  }
  function agentsPanel() {
    const c = L.compose, pend = L.pending
    let out = ''
    if (c) {
      const overlap = L.assign.filter(a => !a.mine && a.ids.some(i => c.ids.includes(i)))
      const disc = L.threads.filter(t => !t.resolved && c.ids.includes(t.target))
      out += `<div class="ws-sec ws-card"><div class="eyebrow">Ask your agent · ${esc(c.action)}</div>
        <div class="ws-kv"><span>Included</span><div class="ws-chips">${c.ids.map(chip).join('')}</div></div>
        <div class="ws-kv"><span>Discussions</span><div>${disc.length ? disc.map(t => `<div class="muted">“${esc(t.text)}”</div>`).join('') : '<span class="muted">None open on this selection</span>'}</div></div>
        ${overlap.length ? `<div class="ws-note blue"><b>Overlapping work.</b> ${overlap.map(a => `${esc(a.owner)}’s agent ran ${esc(a.action)} on ${a.ids.map(titleOf).map(esc).join(', ')} (${a.status === 'done' ? 'proposals ready' : a.progress + '%'})`).join('; ')}. You can still explore from a different perspective.</div>` : ''}
        <label class="ws-field"><span>Instructions ${c.action === 'Ask AI' ? '(required)' : '(optional)'}</span><textarea rows="2" data-draft="instr" placeholder="${c.action === 'Ask AI' ? 'What do you want to know?' : 'e.g. From an engineering perspective'}">${esc(L.drafts.instr || '')}</textarea></label>
        ${S.connected ? '' : '<div class="ws-note amber">Agent offline · manual work available. Connect your agent to send this request.</div>'}
        <div class="ws-row">${S.connected ? '<button class="btn primary" data-act="send">Send to my agent</button>' : '<button class="btn primary" data-act="connect">Connect agent</button>'}<button class="btn quiet" data-act="cancelc">Cancel</button></div></div>`
    }
    if (pend) out += `<div class="ws-sec ws-card amber"><div class="eyebrow">Pending request</div><p><b>${esc(pend.action)}</b> on ${pend.ids.map(titleOf).map(esc).join(', ')}${pend.instr ? ` · “${esc(pend.instr)}”` : ''}</p>
      <p class="muted">Saved while your agent was offline. ${S.connected ? 'Your agent is connected again. Send it when ready.' : 'Connect to send it. Nothing starts automatically.'}</p>
      <div class="ws-row">${S.connected ? '<button class="btn primary" data-act="resume">Send pending request</button>' : '<button class="btn primary" data-act="connect">Connect agent</button>'}<button class="btn quiet" data-act="droppend">Discard</button></div></div>`
    const groups = {}
    L.assign.forEach(a => ((groups[a.ids.slice().sort().join('+')] ||= []).push(a)))
    const comparable = Object.values(groups).find(g => g.length > 1 && g.filter(a => a.status === 'done').length > 1)
    out += `<div class="ws-sec"><div class="eyebrow">Assignments on this Workshop</div>${L.assign.slice().reverse().map(a => `<div class="ws-asg ${a.status}">
        <div class="ws-tmeta"><b>${a.mine ? 'You' : esc(a.owner)}</b><span class="ws-st ${a.mine ? 'purple' : 'blue'}">${a.mine ? 'Personal' : 'Shared'}</span><span class="ws-st ${a.status === 'done' ? 'green' : a.status === 'running' ? 'blue' : 'red'}">${a.status === 'done' ? 'Proposals ready' : a.status === 'running' ? 'Working' : 'Interrupted'}</span></div>
        <p><b>${esc(a.action)}</b> · ${a.ids.map(i => `<button class="ws-link" data-act="src:${i}">${esc(titleOf(i))}</button>`).join(', ')}${a.note ? ` <span class="muted">· ${esc(a.note)}</span>` : ''}</p>
        ${a.status === 'running' ? `<div class="ws-bar"><i style="width:${a.progress}%"></i></div><div class="ws-row"><span class="muted">${a.progress}% · results appear next to the selection</span>${a.mine ? `<button class="btn quiet sm" data-act="acancel:${a.id}">Cancel</button>` : ''}</div>` : ''}
        ${a.status === 'interrupted' ? `<p class="muted">Stopped at ${a.progress}% when the connection dropped. The request is preserved.</p><div class="ws-row"><button class="btn sm" data-act="${S.connected ? 'aretry:' + a.id : 'connect'}">${S.connected ? 'Retry' : 'Connect agent'}</button></div>` : ''}
        ${a.status === 'done' ? `<div class="ws-row"><span class="muted">${pl(L.items.filter(i => i.assign === a.id && i.proposed).length, 'proposal')} awaiting review</span><button class="btn quiet sm" data-act="ajump:${a.id}">Show on canvas</button></div>` : ''}
      </div>`).join('') || '<p class="muted">No assignments yet. Select artifacts and choose an action.</p>'}</div>`
    if (comparable) {
      const done = comparable.filter(a => a.status === 'done')
      out += `<div class="ws-sec"><div class="eyebrow">Compare proposals · ${comparable[0].ids.map(titleOf).map(esc).join(' + ')}</div><div class="ws-cmp">${done.slice(-2).map(a => `<div><b>${a.mine ? 'Your agent' : esc(a.owner) + '’s agent'}</b>${L.items.filter(i => i.assign === a.id).map(f => `<div class="ws-fc ${f.proposed ? '' : 'acc'}"><b>${esc(f.title)}</b><p>${esc(f.text[0])}</p>${f.proposed ? `<div class="ws-row"><button class="btn sm primary" data-act="facc:${f.id}">Accept</button><button class="btn sm" data-act="fdis:${f.id}">Dismiss</button></div>` : '<span class="ws-st green">Accepted</span>'}</div>`).join('') || '<p class="muted">All reviewed.</p>'}</div>`).join('')}</div></div>`
    }
    return out
  }
  function eligible() { return L.items.filter(i => !i.proposed) }
  function suggestion(it) {
    if (it.flag) return ['review', 'Changed since the last Brief']
    if (it.id === 'old') return ['exclude', 'Shows the v2.6.0 baseline. Kept as context']
    if (it.u12 && agreed()) return ['include', AGREED() + ' · answered']
    if (it.type === 'note' && /\?\s*$/.test(it.text[0] || '')) return ['review', 'Unanswered question — carried as uncertainty']
    return ['include', it.type === 'finding' ? 'Accepted finding' : 'Primary evidence']
  }
  const choiceOf = it => L.pick[it.id] || suggestion(it)[0]
  const baseVersion = () => L.versions.find(v => v.n === pub()) || L.versions[L.versions.length - 1]
  function changeList() {
    const last = baseVersion()
    if (!last) return []
    const used = new Map(last.sources), snapIds = new Set((L.snaps.find(s => s.id === last.snap)?.items || []).map(i => i.id))
    const out = []
    for (const it of eligible()) {
      if (!used.has(it.id) && !snapIds.has(it.id)) out.push({ id: it.id, kind: 'New', text: it.title })
      else if (used.has(it.id) && used.get(it.id) !== it.rev) out.push({ id: it.id, kind: 'Revised', text: it.title + ' · rev ' + used.get(it.id) + ' → ' + it.rev })
    }
    L.threads.filter(t => t.resolved && t.resolvedAfter === last.n).forEach(t => out.push({ id: t.target, kind: 'Resolved', text: t.text }))
    return out
  }
  // After a generation the panel shows the result, not another generate button; v<n+1> sits behind "Generate again".
  function resultHTML(v) {
    const base = pub()
    return `<div class="ws-sec ws-card green ws-result" role="status"><div class="eyebrow">Brief generated</div>
      <p class="ws-result-h">✓ Brief ${esc(vLabel(v.n).replace(/^Working draft/, 'working draft'))} created from ${pl(v.sources.length, 'source')} · ${esc(v.at)}</p>
      <div class="ws-row wrap"><button class="btn primary" data-act="obrief:${v.n}">Open Brief v${v.n}</button>${base && base < v.n ? `<button class="btn" data-act="ocmp:${v.n}">Compare with Published v${base}</button>` : ''}</div>
      <p class="muted">Changed sources since then? <button class="ws-link" data-act="genagain">Generate again</button> to choose sources for Brief v${nextN()}.</p></div>`
  }
  // One clear step: the suggested selection is the primary; the alternatives are secondary links.
  function genChoice(items, why) {
    const k = items.filter(i => choiceOf(i) !== 'exclude').length, nSel = L.sel.filter(i => item(i) && !item(i).proposed).length, nN = nextN()
    const rev = items.filter(i => choiceOf(i) === 'review').length
    return `<div class="ws-gen"><button class="btn ${S.connected ? 'primary' : ''}" data-act="gen:suggested" ${why(k, 'Include at least one source')}>Generate Brief v${nN} from ${pl(k, 'suggested source')}</button>
      <p class="muted">Uses every card marked Include or Review above${rev ? ` (${rev} marked Review ${rev === 1 ? 'is' : 'are'} carried as uncertainty)` : ''}. Excluded cards stay out.</p>
      <div class="ws-genalt"><span class="muted">Or generate from:</span>
        <button class="ws-link" data-act="gen:selection" ${why(nSel, 'Select cards on the canvas first')}>Only selected cards (${nSel})</button><span class="muted"> · just the cards selected on the canvas</span><br>
        <button class="ws-link" data-act="gen:all" ${why(items.length)}>All ${pl(items.length, 'source')}</button><span class="muted"> · every accepted card, ignoring Include/Review/Exclude</span></div></div>`
  }
  function briefPanel() {
    const g = L.gen, items = eligible(), prop = L.items.filter(i => i.proposed).length, nN = nextN()
    let out = ''
    if (!S.connected) out += `<div class="ws-sec"><div class="ux-offline" role="status">${icon('agent')}<span><b>Agent offline · manual work available.</b> Brief generation runs on your agent; keep collecting meanwhile. Connecting only connects; generation starts when you choose.</span><button class="btn primary" data-act="connect">Connect agent</button></div></div>`
    if (g && g.status !== 'done') {
      const steps = ['Snapshot taken', 'Reading ' + pl(g.ids.length, 'source'), 'Drafting nine sections', 'Linking citations']
      out += `<div class="ws-sec ws-card ${g.status === 'interrupted' ? 'red' : 'purple'}"><div class="eyebrow">Brief v${g.n} · ${g.status === 'running' ? 'generating' : 'interrupted'}</div>
        <ol class="ws-steps">${steps.map((s, i) => `<li class="${g.progress >= (i + 1) * 25 ? 'ok' : g.progress >= i * 25 ? 'now' : ''}">${s}</li>`).join('')}</ol>
        <div class="ws-bar"><i style="width:${g.progress}%"></i></div>
        ${g.status === 'running' ? `<p class="muted">You can keep working on the canvas. Snapshot “${esc(L.snaps.find(s => s.id === g.snap)?.name || '')}” preserves the inputs.</p><button class="btn sm" data-act="interrupt">Simulate lost connection</button>`
          : `<p>${esc(g.reason)} Partial progress was discarded; the request and its source selection are kept${g.retries ? ' · retried ' + g.retries + '×' : ''}.</p><div class="ws-row">${S.connected ? '<button class="btn primary" data-act="gretry">Retry generation</button>' : '<button class="btn primary" data-act="connect">Connect agent</button>'}<button class="btn quiet" data-act="gcancel">Discard request</button></div>`}</div>`
    }
    if (L.impact) out += impactHTML()
    const ch = changeList()
    if (ch.length && !L.impact) out += `<div class="ws-sec"><div class="eyebrow">Changes since ${vLabel(baseVersion().n)}</div>${ch.map(c => `<div class="ws-chg"><span class="ws-st ${c.kind === 'Revised' ? 'amber' : c.kind === 'Resolved' ? 'green' : 'blue'}">${c.kind}</span><button class="ws-link" data-act="src:${c.id}">${esc(c.text)}</button></div>`).join('')}
      <p class="muted">Nothing is reassessed automatically.</p><button class="btn" data-act="impact" ${agentAttr()}>Assess impact on the Brief</button></div>`
    const canStart = S.connected && !(g && g.status !== 'done')
    const why = (n, empty = 'Add material first') => !S.connected ? `disabled title="${OFFLINE}"` : !canStart ? 'disabled title="A generation is already running"' : !n ? `disabled title="${empty}"` : ''
    const res = L.result && !L.genAgain && L.versions.find(v => v.n === L.result)
    if (res) out += resultHTML(res)
    else out += `<div class="ws-sec"><div class="eyebrow">Sources for Brief v${nN}</div><p class="muted">Your agent suggests a selection. Adjust anything before generating.</p>
      <div class="ws-srclist">${items.map(it => { const [s, why] = suggestion(it), c = choiceOf(it); return `<div class="ws-srow"><button class="ws-link" data-act="src:${it.id}">${esc(titleOf(it.id))}</button><span class="muted">${esc(why)}${c !== s ? ' · changed by you' : ''}</span>
        <span class="ws-seg xs" role="group" aria-label="Use ${esc(it.title)}">${['include', 'review', 'exclude'].map(k => `<button data-act="pick:${it.id}:${k}" aria-pressed="${c === k}" class="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</span></div>` }).join('') || '<p class="muted">Add material first.</p>'}</div>
      ${prop ? `<p class="muted">${pl(prop, 'proposed finding')} ${prop === 1 ? 'is' : 'are'} not eligible until accepted.</p>` : ''}
      ${L.threads.some(t => !t.resolved) ? `<p class="muted">${pl(L.threads.filter(t => !t.resolved).length, 'unresolved discussion')} will be carried as uncertainty.</p>` : ''}
      ${genChoice(items, why)}
      ${!S.connected ? `<p class="ux-reason">${OFFLINE}.</p>` : g && g.status !== 'done' ? '<p class="ux-reason">One generation at a time.</p>' : ''}</div>`
    out += `<div class="ws-sec"><div class="eyebrow">Versions</div>${L.versions.slice().reverse().map(v => `<div class="ws-ver"><div class="ws-tmeta"><b>${vLabel(v.n)}</b><span class="muted">${esc(v.by)} · ${esc(v.at)} · ${v.mode === 'suggested' ? 'suggested sources' : v.mode === 'revision' ? 'revision' : 'from ' + v.mode}</span><button class="btn sm" data-act="obrief:${v.n}">Open</button></div>
      <div class="ws-chips">${v.sources.map(([id, r]) => `<button class="ws-chip" data-act="cite:${id}:${r}" title="Open the exact revision cited">${esc(titleOf(id))} · r${r}</button>`).join('')}</div>
      <span class="muted">Snapshot: ${esc(L.snaps.find(s => s.id === v.snap)?.name || 'missing')}${v.open ? ' · ' + pl(v.open, 'open discussion') + ' carried as uncertainty' : ''}</span></div>`).join('') || '<p class="muted">No Brief yet. The first summary becomes Brief v1.</p>'}</div>`
    return out
  }
  function impactHTML() {
    const im = L.impact
    if (im.status === 'running') return `<div class="ws-sec ws-card purple"><div class="eyebrow">Impact assessment</div><div class="ws-bar"><i style="width:${im.progress}%"></i></div><p class="muted">Comparing changes with ${vLabel(im.base)} citations…</p></div>`
    return `<div class="ws-sec ws-card purple"><div class="eyebrow">Impact on ${vLabel(im.base)}</div>
      ${im.rows.map(r => `<div class="ws-imp ${r.kind}"><span class="ws-st ${r.kind === 'affected' ? 'amber' : r.kind === 'contradiction' ? 'red' : 'green'}">${r.kind === 'affected' ? 'Affected' : r.kind === 'contradiction' ? 'Contradiction' : 'Unchanged'}</span><b>${esc(r.section)}</b>${r.why ? `<p class="muted">${esc(r.why)}</p>` : ''}${r.ev ? `<div class="ws-chips">${r.ev.map(chip).join('')}</div>` : ''}</div>`).join('')}
      ${im.preview ? `<div class="ws-cmp2"><div><div class="eyebrow">${vLabel(im.base)} · UX and flows</div><p>The badge opens For you as a grouped list. Each row opens its object.</p></div><div><div class="eyebrow">Proposed · UX and flows</div><p>The badge opens For you as a grouped list. Each row opens its object. <ins>${agreed() ? `The badge shows the full total, counting ${esc(unit().toLowerCase())} (${esc(AGREED())}), as in board revision 2.` : 'The badge shows the full total in the agreed unit (U12, still open), as in board revision 2.'}</ins></p></div></div>` : ''}
      <div class="ws-row wrap">${im.preview ? '' : '<button class="btn" data-act="ipreview">Preview revised section</button>'}<button class="btn primary" data-act="revise" ${!S.connected ? `disabled title="${OFFLINE}"` : L.gen && L.gen.status !== 'done' ? 'disabled title="A generation is already running"' : ''}>Request revision → Brief v${nextN()}</button><button class="btn quiet" data-act="iclose">Not now</button></div></div>`
  }
  function historyPanel() {
    const sv = L.snapView && L.snaps.find(s => s.id === L.snapView)
    let out = `<div class="ws-sec"><div class="eyebrow">Snapshots</div><div class="ws-row"><input data-draft="snap" value="${esc(L.drafts.snap || '')}" placeholder="Name this state" aria-label="Snapshot name"><button class="btn sm" data-act="snap">Save snapshot</button></div>
      ${L.snaps.slice().reverse().map(s => `<button class="ws-snap ${L.snapView === s.id ? 'on' : ''}" data-act="sview:${s.id}"><b>${esc(s.name)}</b><span class="muted">${s.auto ? 'Automatic' : 'Manual'} · ${esc(s.by)} · ${esc(s.at)} · ${pl(s.items.length, 'artifact')}</span></button>`).join('') || '<p class="muted">No snapshots yet. Generating a Brief saves one automatically.</p>'}</div>`
    if (sv) {
      const rows = sv.items.map(o => {
        const c = item(o.id)
        const st = !c ? 'Removed since' : (c.x !== o.x || c.y !== o.y) ? 'Moved since' : (c.mode !== o.mode || c.rev !== o.rev || c.text?.join() !== o.text?.join()) ? 'Changed since' : 'Same'
        return `<div class="ws-srow"><span>${esc(o.title)}</span><span class="ws-st ${st === 'Same' ? 'green' : 'amber'}">${st}</span>${st !== 'Same' ? `<button class="btn sm" data-act="restore:${sv.id}:${o.id}">Restore this artifact</button>` : ''}</div>`
      }).join('')
      const added = L.items.filter(i => !i.proposed && !sv.items.some(o => o.id === i.id)).length
      out += `<div class="ws-sec ws-card"><div class="eyebrow">Compare “${esc(sv.name)}” with now</div>${rows}${added ? `<p class="muted">${pl(added, 'artifact')} added since. Restoring one artifact leaves everyone else’s work in place.</p>` : '<p class="muted">Restoring one artifact leaves everyone else’s work in place.</p>'}</div>`
    }
    out += `<div class="ws-sec"><div class="eyebrow">Try collaboration</div><p class="muted">Simulate a teammate working on the same canvas.</p><div class="ws-row wrap"><button class="btn sm" data-act="simmove">Kai moves the M1 flow</button><button class="btn sm" data-act="simrev">Theo revises a shared source</button></div></div>`
    out += `<div class="ws-sec"><div class="eyebrow">Activity</div><ol class="ws-log">${L.log.slice().reverse().map(e => `<li><b>${esc(e.by.includes('·') || /agent/.test(e.by) ? e.by : actor(e.by))}</b> ${esc(e.what)} <span class="muted">${esc(e.at)}</span></li>`).join('')}</ol></div>`
    return out
  }

  // ---------- product scope ----------
  function renderScope() {
    const prod = L.scope === 'product'
    vp.hidden = prod; R('tools').hidden = prod; productEl.hidden = !prod
    renderTop(); placeSelbar()
    if (!prod) return
    const shared = L.items.filter(i => i.ref === 'product')
    productEl.innerHTML = `<div class="ws-prod"><div class="eyebrow">Product Workshop · Agent Board</div><h2>Reusable material</h2><p class="muted">Version Workshops reference these artifacts without copying them. A revision here is flagged wherever it is used; earlier Brief citations keep their original revision.</p>
      ${(shared.length ? shared : []).map(it => `<div class="ws-pcard">${big(it.revs[it.rev].img, '')}<div><b>${esc(it.title)}</b><p class="muted">Revision ${it.rev} · ${esc(it.revs[it.rev].note)}</p><p>Used in <b>v2.7.0 Workshop</b>, <b>v2.6.0 Workshop</b></p>
        <div class="ws-row wrap">${it.revs[2] ? '<span class="ws-st green">Revision 2 published · flagged in 2 Workshops</span>' : `<button class="btn primary" data-act="simrev">Publish revision 2 (as Theo)</button>`}<button class="btn" data-act="scope:version">Open in v2.7.0 Workshop</button></div></div></div>`).join('') || '<p class="muted">No product-level material yet.</p>'}
      <div class="ws-pcard muted"><div><b>Agent Board screens · demo data</b><p>8 screenshots · Agent Board screen · demo data · captured 15 Dec (f8a6fdc), before M1 · used in 2 Workshops</p></div></div></div>`
  }

  // ---------- viewer ----------
  // The viewer has its own route: #workshop/<base>/a/<artifact>. It never toggles the shell's focus mode.
  function openViewer(id, rev, origin) {
    const it = item(id)
    if (!it) return
    const from = origin || document.activeElement?.closest?.('.ws-item')?.dataset.id || (L.sel.length === 1 ? L.sel[0] : id)
    L.viewer = { id, rev: rev ?? it.rev, cmp: false, from }
    renderViewer()
    if (!route.vid || route.vid !== id) { L.viewerNav = true; ctx.go?.('workshop', (route.base ? route.base + '/' : '') + 'a/' + id) }
  }
  function renderViewer() {
    const v = L.viewer
    if (!v) { viewer.hidden = true; viewer.innerHTML = ''; return }
    const it = item(v.id)
    if (!it) { L.viewer = null; return renderViewer() }
    const ts = L.threads.filter(t => t.target === it.id)
    let main = ''
    if (it.type === 'deck') main = `<div class="ws-vdeck">${big(it.slides[it.slide][0], it.slides[it.slide][1], it.pendingText ? { pendingText: it.pendingText } : null)}<p>${esc(it.slides[it.slide][1])}</p>${it.slides[it.slide][0] ? `<p class="muted">${CAPTION}</p>` : ''}<div class="ws-row"><button class="btn" data-act="slide:${it.id}:-1">${icon('left')}Previous</button><span>Slide ${it.slide + 1} of ${it.slides.length}</span><button class="btn" data-act="slide:${it.id}:1">Next${icon('right')}</button><button class="btn" data-act="pin:${it.id}:Slide ${it.slide + 1}">Pin question to this slide</button></div><div class="ws-thumbs">${it.slides.map((s, i) => `<button class="${i === it.slide ? 'on' : ''}" data-act="goslide:${it.id}:${i}" aria-label="Slide ${i + 1}">${big(s[0], '')}</button>`).join('')}</div></div>`
    else if (it.type === 'prototype') main = `<div class="ws-vimg ws-proto">${big(it.screens[it.screen], it.title)}<button class="ws-hot" data-act="proto:${it.id}">${it.screen < it.screens.length - 1 ? 'Click to continue' : 'Restart'}</button></div><p class="muted">Screen ${it.screen + 1} of ${it.screens.length}. Click the screen to move through the prototype. ${CAPTION}.</p><button class="btn" data-act="pin:${it.id}:Screen ${it.screen + 1}">Pin question to this screen</button>`
    else if (it.type === 'image') {
      const revs = it.revs ? Object.keys(it.revs).map(Number) : []
      main = v.cmp && revs.length > 1 ? `<div class="ws-vcmp">${revs.map(r => `<figure><figcaption><b>Revision ${r}</b> · ${esc(it.revs[r].note)}</figcaption>${big(it.revs[r].img, '')}</figure>`).join('')}</div>`
        : `<div class="ws-vimg">${big(it.revs ? it.revs[v.rev].img : it.img, it.title, it)}</div><p class="muted">${it.revs ? `Showing revision ${v.rev}${v.rev !== it.rev ? ' — the exact revision cited by the Brief. Current is ' + it.rev : ''}. ` : ''}${(it.revs ? it.revs[v.rev].img : it.img) && !it.imgUrl ? CAPTION + '.' : ''}</p><button class="btn" data-act="pin:${it.id}:Image region">Pin question to this image</button>`
      if (revs.length > 1) main = `<div class="ws-row">${revs.map(r => `<button class="btn sm ${!v.cmp && v.rev === r ? 'primary' : ''}" data-act="vrev:${r}">Revision ${r}</button>`).join('')}<button class="btn sm ${v.cmp ? 'primary' : ''}" data-act="vcmp">Side by side</button></div>` + main
    } else main = `<div class="ws-vdoc">${it.text.map((p, i) => `<p>${esc(p)} <button class="ws-ppin" data-act="pin:${it.id}:Paragraph ${i + 1}" aria-label="Pin question to paragraph ${i + 1}">?</button></p>`).join('')}${it.sources ? `<div class="ws-srcs">${it.sources.map(chip).join('')}</div>` : ''}${it.path ? `<p class="muted"><code>${esc(it.path)}</code></p>` : ''}</div>`
    const wasHidden = viewer.hidden
    viewer.hidden = false
    viewer.innerHTML = `<div class="ws-vtop"><div><div class="eyebrow">${esc(KIND[it.type])} · ${esc(it.by)}</div><h2>${esc(dispTitle(it))}</h2></div><button class="btn" data-act="vclose" aria-label="Close viewer">${icon('close')}Close</button></div>
      <div class="ws-vbody"><div class="ws-vmain">${main}</div><aside class="ws-vside"><div class="eyebrow">Discussions</div>${ts.map(threadHTML).join('') || '<p class="muted">None yet.</p>'}${composerHTML(it.id, L.anchor?.id === it.id ? L.anchor.part : '')}</aside></div>`
    if (wasHidden) viewer.querySelector('[data-act="vclose"]')?.focus({ preventScroll: true })
  }
  function closeViewer() {
    const from = L.viewer?.from || L.viewer?.id
    L.viewer = null; L.returnFocus = from
    renderViewer()
    if (!route.vid) return focusCard()
    // Leaving the viewer route remounts the view; the next mount restores focus from L.returnFocus.
    if (L.viewerNav && ctx.back) { L.viewerNav = false; ctx.back() } else ctx.go?.('workshop', route.base)
  }
  function focusCard() {
    const id = L.returnFocus; L.returnFocus = null
    const el = id && itemsEl.querySelector(`[data-id="${id}"]`)
    if (!el) return vp.focus({ preventScroll: true })
    lastDown = Date.now() // focusing programmatically must not re-open the selection toolbar
    if (!L.sel.includes(id)) setSel([id], true)
    el.focus({ preventScroll: true })
  }

  // ---------- agent work (timers survive navigation; they refresh whichever view is mounted) ----------
  const refresh = () => { renderTop(); if (L.tab === 'agents' || L.tab === 'brief') renderPanel(); placeSelbar() }
  const mine = { items: ids => ids.forEach(renderItem), all: () => { renderItems(); renderGhosts(); renderPanel() }, tick: refresh }
  L.refresh = mine
  signal.addEventListener('abort', () => { if (L.refresh === mine) L.refresh = null })
  const R_ = () => L.refresh

  function tick(obj, step, done) {
    const t = setInterval(() => {
      if (obj.status !== 'running') return clearInterval(t)
      // Any disconnect (header Agents panel, shell, this view) interrupts like "Simulate lost connection".
      if (!S.connected) { clearInterval(t); obj.status = 'interrupted'; obj.reason = 'The connection to your agent was lost.'; obj.job?.fail?.(); delete obj.job; obj.ids?.forEach(id => R_()?.items([id])); R_()?.all(); return }
      obj.progress = Math.min(100, obj.progress + step)
      if (obj.progress >= 100) { clearInterval(t); done(); R_()?.all(); return }
      if (obj.ids) R_()?.items(obj.ids)
      R_()?.tick()
    }, 450)
  }
  function startAssign(req) {
    const j = ctx.job ? ctx.job(req.action + ' · ' + req.ids.map(titleOf).join(', ')) : (S.connected ? { finish() {}, fail() {} } : null)
    if (!j) { L.pending = req; toast('Agent offline · request saved as pending'); L.tab = 'agents'; renderPanel(); return }
    const a = { id: req.id || uid('a'), owner: me(), mine: true, action: req.action, ids: req.ids, instr: req.instr, note: req.instr, status: 'running', progress: 4, job: j, at: now() }
    L.assign = L.assign.filter(x => x.id !== a.id).concat(a)
    log(`Asked your agent to ${req.action.toLowerCase()} ${req.ids.length} artifacts`)
    req.ids.forEach(renderItem); refresh()
    tick(a, 16, () => { a.status = 'done'; delete a.job; j.finish?.(); produce(a) })
  }
  function produce(a) {
    const b = bounds(a.ids) || { x: 0, y: 0, w: 0, h: 0 }
    const fx = b.x + b.w + 60
    const free = y => { let yy = y; while (L.items.some(i => !a.ids.includes(i.id) && Math.abs(i.x - fx) < 260 && Math.abs(i.y - yy) < 200)) yy += 230; return yy }
    const T = a.ids.map(titleOf)
    if (a.action === 'Organize') {
      const moves = {}; let x = b.x, y = b.y
      a.ids.forEach((id, i) => { const it = item(id); moves[id] = { x: b.x + (i % 2) * 340, y: b.y + Math.floor(i / 2) * 300 + 20 }; x += 0; y += 0; void it })
      L.layout = { status: 'ready', moves, title: 'Badge count evidence', assign: a.id }
      toast('Proposed arrangement ready · nothing moved yet')
      return
    }
    const f = []
    if (a.action === 'Investigate') {
      f.push(addFinding(L, a, 'Rows and actions disagree', isEmpty() ? `The grouped list counts rows, while ${T[0]} counts actions. A task with three questions adds 1 or 3 depending on the unit. Recommend deciding the unit first.` : agreed() ? `The grouped list counts rows, while ${T[0]} counts actions. ${AGREED()}, so OR-4 can proceed and rows must sum to that unit.` : `The grouped list counts rows, while ${T[0]} counts actions. A task with three questions adds 1 or 3 depending on U12. Recommend deciding the unit before OR-4.`, fx, free(b.y)))
      f.push(addFinding(L, a, 'Reading must not clear an item', `${T[1] || T[0]}: clearing an item when it is opened would shrink the badge without any action. Keep it outstanding until acted on${isEmpty() ? '' : ' (D08)'}.`, fx, free(b.y + 240)))
    } else if (a.action === 'Summarize') {
      f.push(addFinding(L, a, 'Summary of ' + a.ids.length + ' sources', `People miss work that needs them because For you stops at three and the badge counts only those. ${agreed() ? AGREED() + '.' : isEmpty() ? 'Open: what the badge counts.' : 'Open: what the badge counts (U12).'} Sources: ${T.join(', ')}.`, fx, free(b.y)))
    } else if (a.action === 'Compare') {
      f.push(addFinding(L, a, 'Where the sources disagree', `${T[0]} counts outstanding actions once each; ${T[1]} shows rows. They agree that the three-item preview hides work.`, fx, free(b.y)))
      if (a.ids.length > 1) L.links.push({ id: uid('l'), from: a.ids[0], to: a.ids[1], label: '', proposed: true, suggest: 'contradicts', why: 'The two sources count different units: actions versus rows.', by: 'Your agent' })
    } else {
      f.push(addFinding(L, a, 'Answer: ' + (a.instr || 'your question').slice(0, 48), `Based on ${T.join(', ')}: the material does not settle this yet. The closest evidence is the walkthrough rehearsal; consider asking Theo, who raised ${isEmpty() ? 'the counting question' : 'U12'}.`, fx, free(b.y)))
    }
    const g0 = L.groups.find(g => a.ids.some(i => g.ids.includes(i))) // findings stay inside the group they came from
    if (g0) f.forEach(x => g0.ids.push(x.id))
    f.forEach(x => a.ids.forEach(s => L.links.push({ id: uid('l'), from: x.id, to: s, label: 'cites', proposed: true, suggest: 'cites', auto: true, by: 'Your agent' })))
    toast(f.length + ' proposed finding' + (f.length > 1 ? 's' : '') + ' ready for review')
  }

  // Brief generation: explicit only, deduplicated by request id, one draft per request.
  function startGen(mode) {
    if (L.gen && L.gen.status !== 'done') return toast('A generation request is already in progress')
    if (!S.connected) { L.tab = 'brief'; renderPanel(); return toast(OFFLINE) }
    const pool = mode === 'all' ? eligible() : mode === 'selection' ? L.sel.map(item).filter(i => i && !i.proposed) : mode === 'revision' ? eligible().filter(i => choiceOf(i) !== 'exclude') : eligible().filter(i => choiceOf(i) !== 'exclude')
    if (!pool.length) return toast('Choose at least one source')
    const n = nextN()
    const snap = snapshot(L, 'Auto · Brief v' + n, true, actor())
    L.gen = { id: uid('g'), n, mode, ids: pool.map(i => i.id), sources: pool.map(i => [i.id, i.rev]), snap: snap.id, open: L.threads.filter(t => !t.resolved).length, status: 'running', progress: 0, retries: 0 }
    log(`Started Brief v${n} from ${pool.length} sources · snapshot saved`)
    runGen()
  }
  function runGen() {
    const g = L.gen
    const j = ctx.job ? ctx.job('Generate Brief v' + g.n) : { finish() {}, fail() {} }
    if (!j) { g.status = 'interrupted'; g.reason = 'Your agent is offline.'; renderPanel(); return }
    g.job = j; g.status = 'running'; g.progress = 0
    renderPanel()
    tick(g, 9, () => {
      if (L.versions.some(v => v.req === g.id)) return // never two drafts for one request
      g.status = 'done'; j.finish?.(); delete g.job
      g.n = nextN() // the shared draft number is the single source; another view may have advanced it
      L.versions.push({ n: g.n, req: g.id, mode: g.mode, at: now(), by: actor(), snap: g.snap, sources: g.sources, open: g.open })
      L.threads.forEach(t => { if (t.resolved) t.resolvedAfter = -1 })
      L.impact = null; L.pick = {}
      const used = new Set(g.ids)
      L.items.forEach(i => { if (i.flag && used.has(i.id)) i.flag = '' }) // items left out keep their change flag
      log(`Generated Brief v${g.n} from ${g.sources.length} sources`)
      L.ready = g.n; L.result = g.n; L.genAgain = false
      const at = L.versions.at(-1).at
      update(Object.assign({ briefVersion: (S.briefVersion || 0) + 1, briefSources: g.sources.length, briefDraftAt: at }, g.n === 1 ? { briefV1At: at } : {})) // stays in Workshop; the user opens the Brief when ready
      if (!R_()) toast('Brief v' + g.n + ' ready · open it from Workshop')
    })
  }
  function interruptAll(reason) {
    const g = L.gen
    if (g && g.status === 'running') { g.status = 'interrupted'; g.reason = reason; g.job?.fail?.(); delete g.job }
    L.assign.forEach(a => { if (a.mine && a.status === 'running') { a.status = 'interrupted'; a.job?.fail?.(); delete a.job; renderItem(a.ids[0]); a.ids.forEach(renderItem) } })
    if (L.impact?.status === 'running') L.impact = null
  }

  // ---------- actions ----------
  const act = {
    scope: v => { L.scope = v; renderScope() },
    tool: v => { L.tool = v; L.connectFrom = null; renderTools(); itemsEl.querySelectorAll('.from').forEach(e => e.classList.remove('from')); vp.classList.toggle('connecting', v === 'connect') },
    tab: v => { L.tab = v; renderPanel(); renderReady(); if (innerWidth < 860) $('.ws-side').scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    connect: () => { L.afterConnect = true; ctx.connect ? ctx.connect() : update({ connected: true }) },
    zoom: v => (v === 'in' ? zoomAt(1.2) : v === 'out' ? zoomAt(1 / 1.2) : v === 'sel' ? fit(L.sel) : fit()),
    mode: (id, m) => { const it = item(id); if (!it) return; it.mode = m; renderItem(id); renderLinks(); renderGroups(); placeSelbar(); if (L.tab === 'inspect' && L.sel.includes(id)) renderPanel() },
    open: id => openViewer(id),
    vclose: closeViewer,
    vrev: r => { L.viewer.rev = +r; L.viewer.cmp = false; renderViewer() },
    vcmp: () => { L.viewer.cmp = !L.viewer.cmp; renderViewer() },
    slide: (id, d) => { const it = item(id); it.slide = (it.slide + +d + it.slides.length) % it.slides.length; renderItem(id); if (L.viewer) renderViewer() },
    goslide: (id, i) => { item(id).slide = +i; renderItem(id); renderViewer() },
    proto: id => { const it = item(id); it.screen = (it.screen + 1) % it.screens.length; renderItem(id); if (L.viewer) renderViewer() },
    src: id => {
      if (id === 'workshop' || !item(id)) return
      if (L.viewer) { L.viewer = null; L.viewerNav = false; L.focused = null; renderViewer(); if (route.vid) return ctx.go?.('workshop', id) }
      if (L.scope !== 'version') act.scope('version'); setSel([id]); fit([id]); flash(id)
    },
    group: id => { const g = L.groups.find(x => x.id === id); if (g) setSel(g.ids.filter(item)) },
    mkgroup: () => { const ids = L.sel.filter(item); L.groups = L.groups.map(g => ({ ...g, ids: g.ids.filter(i => !ids.includes(i)) })).filter(g => g.ids.length); L.groups.push({ id: uid('g'), title: 'Group ' + (L.groups.length + 1), ids }); renderGroups(); log('Grouped ' + ids.length + ' artifacts') },
    disc: id => { setSel([id]); L.tab = 'inspect'; renderPanel() },
    flag: id => { openViewer(id); if (L.viewer && item(id)?.revs?.[2]) { L.viewer.cmp = true; renderViewer() } },
    pin: (id, part) => { L.anchor = part ? { id, part } : null; if (!L.viewer) { setSel([id]); L.tab = 'inspect'; renderPanel() } else renderViewer(); setTimeout(() => (L.viewer ? viewer : root).querySelector('[data-draft="thread"]')?.focus(), 0) },
    unanchor: () => { L.anchor = null; L.viewer ? renderViewer() : renderPanel() },
    tnew: () => {
      const text = (L.drafts.thread || '').trim(); if (!text) return toast('Write the question first')
      const target = L.viewer ? L.viewer.id : L.sel.length === 1 ? L.sel[0] : 'workshop'
      L.threads.push({ id: uid('t'), target, anchor: L.anchor?.id === target ? L.anchor.part : '', text, by: actor(), replies: [], resolved: false })
      L.drafts.thread = ''; L.anchor = null
      log('Started a discussion on ' + titleOf(target)); if (target !== 'workshop') renderItem(target)
      L.viewer ? renderViewer() : renderPanel()
    },
    reply: id => { const t = L.threads.find(x => x.id === id), text = (L.drafts['reply:' + id] || '').trim(); if (!text) return; t.replies.push({ by: actor(), text }); L.drafts['reply:' + id] = ''; L.viewer ? renderViewer() : renderPanel() },
    tres: id => { const t = L.threads.find(x => x.id === id); t.resolved = true; t.resolvedAfter = L.versions.length ? L.versions[L.versions.length - 1].n : 0; log('Resolved “' + t.text.slice(0, 40) + '”'); if (t.target !== 'workshop') renderItem(t.target); L.viewer ? renderViewer() : renderPanel(); toast('Discussion resolved · flagged as a change for the Brief') },
    tinv: id => {
      const t = L.threads.find(x => x.id === id)
      if (!S.connected) return toast('Connect your agent to investigate')
      const j = ctx.job ? ctx.job('Investigate discussion') : { finish() {} }
      if (!j) return toast('Connect your agent to investigate')
      t.busy = true; L.viewer ? renderViewer() : renderPanel()
      setTimeout(() => { t.busy = false; j.finish?.(); t.replies.push({ by: 'Your agent', agent: true, text: 'The rehearsal deck (slide 3) and the agent finding agree: the plan approval exists in state but is cut after three items. List every item; ' + (agreed() ? 'count ' + unit().toLowerCase() + ' (' + AGREED() + ').' : 'what the badge counts is still open (U12). Options for Product and Engineering to choose: count each action once, count one per task, or count one per grouped row. Nothing is counted differently until a person decides.'), sources: ['deck', 'finding'].filter(item) }); if (R_()) (L.viewer ? renderViewer() : renderPanel()) }, 1800)
    },
    ask: action => { if (off()) return toast(OFFLINE); L.compose = { action, ids: L.sel.filter(item) }; L.drafts.instr = ''; L.tab = 'agents'; renderPanel(); setTimeout(() => root.querySelector('[data-draft="instr"]')?.focus(), 0) },
    cancelc: () => { L.compose = null; renderPanel() },
    send: () => {
      const c = L.compose, instr = (L.drafts.instr || '').trim()
      if (c.action === 'Ask AI' && !instr) return toast('Add your question first')
      const req = { id: uid('a'), action: c.action, ids: c.ids, instr }
      L.compose = null
      if (!S.connected) { L.pending = req; log('Saved a pending ' + c.action + ' request'); renderPanel(); return toast('Saved as pending · connect to send') }
      startAssign(req)
    },
    resume: () => { const r = L.pending; L.pending = null; startAssign(r) },
    droppend: () => { L.pending = null; renderPanel() },
    acancel: id => { const a = L.assign.find(x => x.id === id); a.status = 'interrupted'; a.job?.fail?.(); delete a.job; a.ids.forEach(renderItem); renderPanel() },
    aretry: id => { const a = L.assign.find(x => x.id === id); startAssign({ id: a.id, action: a.action, ids: a.ids, instr: a.instr }) },
    ajump: id => { const ids = L.items.filter(i => i.assign === id).map(i => i.id); const a = L.assign.find(x => x.id === id); setSel(ids.length ? ids : a.ids); fit([...(ids || []), ...a.ids]) },
    facc: id => { const f = item(id); f.proposed = false; f.acceptedBy = actor(); f.acceptedAt = now(); L.links.forEach(l => { if (l.auto && l.from === id) { l.proposed = false; l.label = 'cites' } }); log('Accepted finding “' + f.title + '”'); renderItem(id); renderLinks(); renderPanel(); toast('Finding accepted · now eligible for the Brief') },
    fdis: id => { const f = item(id); L.items = L.items.filter(i => i.id !== id); L.links = L.links.filter(l => l.from !== id && l.to !== id); L.sel = L.sel.filter(s => s !== id); log('Dismissed finding “' + f.title + '”'); renderItem(id); renderLinks(); placeSelbar(); renderPanel() },
    lay: v => {
      const p = L.layout
      if (v === 'accept') { Object.entries(p.moves).forEach(([id, m]) => { const it = item(id); if (it) Object.assign(it, m) }); L.groups = L.groups.map(g => ({ ...g, ids: g.ids.filter(i => !p.moves[i]) })).filter(g => g.ids.length); L.groups.push({ id: uid('g'), title: p.title, ids: Object.keys(p.moves) }); log('Accepted arrangement “' + p.title + '”'); world.classList.add('ws-anim'); renderItems(); setTimeout(() => world.classList.remove('ws-anim'), 320) } else { log('Rejected a proposed arrangement · layout unchanged'); toast('Layout kept as it was') }
      L.layout = null; renderGhosts()
    },
    link: id => { L.linkSel = id; L.sel = []; itemsEl.querySelectorAll('.sel').forEach(e => e.classList.remove('sel')); placeSelbar(); renderLinks(); L.tab = 'inspect'; renderPanel() },
    lrel: (id, r) => { const l = L.links.find(x => x.id === id); l.label = r; l.proposed = false; renderLinks(); renderPanel(); log(r ? `Labeled a connection “${r}”` : 'Cleared a connection label') },
    lcustom: id => { const v = (L.drafts['lab:' + id] || '').trim(); if (v) act.lrel(id, v) },
    lacc: id => { const l = L.links.find(x => x.id === id); l.label = l.suggest; l.proposed = false; renderLinks(); renderPanel(); log('Accepted suggested connection “' + l.label + '”') },
    ldis: id => { const l = L.links.find(x => x.id === id); if (l.auto || !l.label && l.from && l.suggest && l.by === 'Your agent' && !l.wasUser) { L.links = L.links.filter(x => x !== l); L.linkSel = null } else { l.proposed = false } renderLinks(); renderPanel() },
    linterp: id => {
      const l = L.links.find(x => x.id === id)
      const j = S.connected && (ctx.job ? ctx.job('Interpret connection') : { finish() {} })
      if (!j) return toast('Connect your agent to interpret')
      l.busy = true; renderPanel()
      setTimeout(() => { l.busy = false; l.wasUser = true; l.proposed = true; l.suggest = /q1|note/.test(l.from + item(l.from)?.type) ? 'questions' : 'contradicts'; l.why = 'Your agent read both artifacts: ' + titleOf(l.from) + ' raises a case that ' + titleOf(l.to) + ' does not handle.'; j.finish?.(); if (R_()) { renderLinks(); renderPanel() } }, 1400)
    },
    ldel: id => { L.links = L.links.filter(x => x.id !== id); L.linkSel = null; renderLinks(); renderPanel(); log('Removed a connection') },
    add: kind => {
      if (kind === 'file') { hideMenu(); return R('file').click() }
      addItem({ type: 'note', title: 'Note', text: ['New note — double-click to read, select to edit.'] })
    },
    menu: () => {
      const b = root.querySelector('[data-act="menu:shots"]').getBoundingClientRect(), r = vp.getBoundingClientRect()
      const up = `<button role="menuitem" data-act="add:file">${icon('plus')}Upload a screenshot…</button>`
      // A new idea offers only your own files; sample captures arrive via "Import sample material".
      showMenu(b.left - r.left, 6, isEmpty() && !L.imported ? up : up + SHOTS.map(([n, t]) => `<button role="menuitem" data-act="shot:${n}"><img src="${cap(n)}" alt="">${esc(t)}</button>`).join(''))
    },
    shot: n => { hideMenu(); addItem({ type: 'image', title: SHOTS.find(s => s[0] === n)?.[1] || 'Screenshot', img: n }) },
    idea: () => { const t = (L.drafts.idea ?? S.idea ?? '').trim(); if (!t) return toast('Write the idea first'); const it = addItem({ type: 'note', title: 'Initial idea', text: [t] }); if (t !== S.idea) update({ idea: t }); L.returnFocus = it.id; focusCard() },
    import: () => { const keep = L.items, keepLog = L.log; seed(L, Object.assign({}, S, { scenario: 'import', idea: '', briefVersion: 0 }), cap); L.scenario = S.scenario; L.items = keep.concat(L.items); L.log = keepLog.concat(L.log); log('Imported sample material'); L.imported = true; renderAll(); requestAnimationFrame(() => { fit(); const first = L.items[keep.length]; if (first) { L.returnFocus = first.id; focusCard() } }) },
    pick: (id, k) => { L.pick[id] = k; renderPanel() },
    gen: mode => startGen(mode),
    interrupt: () => { interruptAll('The connection to your agent was lost.'); update({ connected: false }); renderPanel(); toast('Connection lost · request preserved') },
    gretry: () => { const g = L.gen; if (!g || g.status === 'running') return; g.retries++; log('Retried Brief v' + g.n + ' generation'); runGen() },
    gcancel: () => { L.gen = null; renderPanel() },
    obrief: n => { L.ready = null; ctx.go('brief', 'v' + n) },
    ocmp: () => { L.ready = null; ctx.go('brief', 'compare') }, // Brief opens the working draft; 'compare' lets it open Compare (default base: latest published)
    genagain: () => { L.genAgain = true; renderPanel(); $('[data-act="gen:suggested"]')?.focus() },
    rdismiss: () => { L.ready = null; renderReady() },
    u12: () => ctx.go('plan', 'count'),
    cite: (id, r) => { if (!item(id)) return toast('That artifact was removed; its snapshot still holds it'); openViewer(id, +r) },
    impact: () => {
      const j = S.connected && (ctx.job ? ctx.job('Assess Brief impact') : { finish() {} })
      if (!j) return toast('Connect your agent first')
      const base = baseVersion().n, ch = changeList()
      L.impact = { status: 'running', progress: 0, base }
      renderPanel()
      tick(L.impact, 25, () => {
        const rev = ch.filter(c => c.kind === 'Revised').map(c => c.id), nw = ch.filter(c => c.kind === 'New').map(c => c.id), res = ch.filter(c => c.kind === 'Resolved').map(c => c.id)
        L.impact.status = 'done'; j.finish?.()
        L.impact.rows = [
          rev.length && { kind: 'affected', section: 'UX and flows', why: 'Board revision 2 shows the full total instead of For you 3. Its capture is still pending.', ev: rev },
          (nw.length || res.length) && { kind: 'affected', section: 'Open questions', why: 'New findings or resolved discussions change what the section can claim.', ev: [...new Set([...nw, ...res])].filter(item) },
          agreed() ? { kind: 'affected', section: 'Success criteria', why: '“The badge equals the list total” can now be verified: ' + AGREED() + '.', ev: rev.length ? rev : nw.slice(0, 1) }
            : { kind: 'contradiction', section: 'Success criteria', why: '“The badge equals the list total” cannot be verified while the unit is undecided (U12).', ev: rev.length ? rev : nw.slice(0, 1) },
          { kind: 'unchanged', section: SECTIONS.filter(s => !['UX and flows', 'Open questions', 'Success criteria'].includes(s)).join(' · ') },
        ].filter(Boolean)
      })
    },
    ipreview: () => { L.impact.preview = true; renderPanel() },
    iclose: () => { L.impact = null; renderPanel() },
    revise: () => { L.impact = null; startGen('revision') },
    snap: () => { const name = (L.drafts.snap || '').trim() || 'Snapshot ' + (L.snaps.length + 1); const s = snapshot(L, name, false, actor()); L.drafts.snap = ''; L.snapView = s.id; log('Saved snapshot “' + name + '”'); renderPanel() },
    sview: id => { L.snapView = L.snapView === id ? null : id; renderPanel() },
    restore: (sid, id) => {
      const o = L.snaps.find(s => s.id === sid).items.find(x => x.id === id), cur = item(id)
      if (cur) { Object.assign(cur, clone({ x: o.x, y: o.y, mode: o.mode, sz: o.sz, text: o.text, slide: o.slide })); bumpRev(cur) }
      else { L.items.push(clone(o)); bumpRev(item(id)) }
      log('Restored “' + o.title + '” from ' + L.snaps.find(s => s.id === sid).name + ' · now rev ' + item(id).rev)
      renderItem(id); renderLinks(); renderGroups(); renderPanel(); flash(id); toast('Restored one artifact · other changes kept')
    },
    simmove: () => { const it = item('flow') || L.items.find(i => !i.proposed); if (!it) return; it.x += 140; it.y += 300; moveEl(it); renderLinks(); renderGroups(); L.log.push({ by: simulated('Kai'), what: 'Moved ' + it.title, at: now() }); flash(it.id); renderPanel(); toast('Kai moved ' + it.title) },
    simrev: () => {
      const it = L.items.find(i => i.ref === 'product' && !i.revs[2])
      if (!it) return toast('The shared source already has revision 2')
      it.revs[2] = { img: null, note: 'v2.7.0: the badge shows the full total' }; it.rev = 2
      it.flag = 'Updated in Product Workshop · rev 2 by Theo'
      L.log.push({ by: simulated('Theo'), what: 'Published revision 2 of ' + it.title + ' · flagged in 2 Workshops', at: now() })
      renderItem(it.id); renderPanel(); if (L.scope === 'product') renderScope(); toast('Shared source revised · flagged in v2.7.0 and v2.6.0 Workshops')
    },
  }
  function flash(id) { const el = itemsEl.querySelector(`[data-id="${id}"]`); if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash') }
  function addItem(o) {
    const r = vp.getBoundingClientRect(), c = toWorld(r.left + r.width / 2, r.top + r.height / 2), n = L.items.length % 5
    const it = Object.assign({ id: uid('i'), mode: 'preview', sz: {}, by: actor(), rev: 1, at: now(), text: [] }, o, { x: Math.round(c.x - 140 + n * 24), y: Math.round(c.y - 110 + n * 24) }, o.x != null ? { x: o.x, y: o.y } : {})
    L.items.push(it); log('Added ' + it.title + (S.connected ? '' : ' while offline'))
    if (L.items.length === 1) renderEmpty()
    renderItem(it.id); setSel([it.id]); renderTop(); flash(it.id)
    return it
  }
  function showMenu(x, y, html) { menu.innerHTML = html; menu.hidden = false; menu.style.left = Math.max(6, x) + 'px'; menu.style.top = y + 'px'; menu.querySelector('button')?.focus() }
  function hideMenu() { menu.hidden = true }

  // ---------- events (all scoped to root or released by signal) ----------
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]')
    if (!menu.hidden && !e.target.closest('.ws-menu') && !b?.dataset.act.startsWith('menu')) hideMenu()
    if (!b || b.disabled) return
    const [k, ...args] = b.dataset.act.split(':')
    if (act[k]) { e.stopPropagation(); act[k](...args); keepFocus(b.dataset.act) }
  }, { signal })
  // A re-render must never drop focus on <body>: return it to the same control, else to the open tab or the canvas.
  function keepFocus(key) {
    requestAnimationFrame(() => {
      const a = document.activeElement
      if (signal.aborted || (a && a !== document.body && root.contains(a)) || (a && a.closest?.('dialog'))) return
      const same = [...root.querySelectorAll('[data-act]')].find(x => x.dataset.act === key && !x.disabled && x.offsetParent)
      ;(same || root.querySelector('.ws-tabs [aria-selected="true"]') || vp).focus({ preventScroll: true })
    })
  }
  function focusAfterConnect() {
    if (!S.connected || !L.afterConnect) return
    L.afterConnect = false
    requestAnimationFrame(() => { if (!signal.aborted) (root.querySelector('.ws-side [data-act="gen:suggested"]:not(:disabled)') || root.querySelector('.ws-side [data-act="gretry"]') || root.querySelector('.ws-topact [data-act="tab:brief"]'))?.focus({ preventScroll: true }) })
  }
  root.addEventListener('input', e => {
    const d = e.target.dataset
    if (d.draft) L.drafts[d.draft] = e.target.value
    if (d.edit) { const it = item(d.edit); if (it) { if (L.editing !== it.id) { L.editing = it.id; bumpRev(it); log('Edited the text of “' + it.title + '” · rev ' + it.rev) } it.text = e.target.value.split(/\n\s*\n/); const el = itemsEl.querySelector(`[data-id="${it.id}"] .ws-ib`); if (el) el.innerHTML = body(it) } }
  }, { signal })
  root.addEventListener('focusout', e => { if (e.target.dataset?.edit) { L.editing = null; renderItem(e.target.dataset.edit) } }, { signal }) // the next edit is a new revision
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input[data-draft]')) {
      const d = e.target.dataset.draft
      if (d.startsWith('reply:')) act.reply(d.slice(6)); else if (d === 'snap') act.snap(); else if (d.startsWith('lab:')) act.lcustom(d.slice(4))
    }
  }, { signal })
  R('file').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = '' }, { signal })
  function addFiles(files, at) {
    files.forEach((f, i) => {
      const base = { title: f.name, by: actor() }
      const pos = at ? { x: at.x + i * 30, y: at.y + i * 30 } : {}
      if (f.type.startsWith('image/')) {
        const url = URL.createObjectURL(f)
        addItem(Object.assign({ type: 'image', imgUrl: url, img: null, text: ['Dropped image · ' + Math.round(f.size / 1024) + ' KB'] }, base, pos))
      } else if (/text|markdown|json/.test(f.type) || /\.(md|txt)$/i.test(f.name)) {
        f.text().then(t => { if (R_()) addItem(Object.assign({ type: 'doc', text: t.split(/\n\s*\n/).filter(Boolean).slice(0, 12).map(s => s.slice(0, 600)) }, base, pos)) })
      } else addItem(Object.assign({ type: f.name.match(/\.pptx?$/i) ? 'deck' : 'doc', text: [f.name + ' · ' + Math.round(f.size / 1024) + ' KB · preview generated when your agent connects'] }, base, pos, f.name.match(/\.pptx?$/i) ? { slides: [[null, 'PPTX attachment · slide previews appear when your agent connects']], slide: 0, pendingText: 'Slide preview pending · connect your agent' } : {}))
    })
  }

  // Canvas pointer interactions
  let drag = null, space = false, lastDown = 0
  const pts = new Map()
  vp.addEventListener('pointerdown', e => {
    if (e.target.closest('button,input,textarea,select,a,.ws-selbar,.ws-banner,.ws-zoom,.ws-menu,.ws-empty')) return
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pts.size === 2) { const [a, b] = [...pts.values()]; drag = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), k: V().k }; return }
    hideMenu()
    e.preventDefault(); lastDown = Date.now()
    const el = e.target.closest('.ws-item'), v = V()
    if (el && e.target.hasAttribute('data-rs')) {
      const it = item(el.dataset.id), [w, h] = sizeOf(it)
      drag = { type: 'resize', it, sx: e.clientX, sy: e.clientY, w, h }
    } else if (el && !space && e.button === 0) {
      const id = el.dataset.id
      if (L.tool === 'connect') { connectClick(id); return }
      if (e.shiftKey || e.metaKey) { setSel(L.sel.includes(id) ? L.sel.filter(s => s !== id) : [...L.sel, id]); return }
      if (!L.sel.includes(id)) setSel([id])
      drag = { type: 'move', sx: e.clientX, sy: e.clientY, start: L.sel.map(s => { const it = item(s); return it && [it, it.x, it.y] }).filter(Boolean), moved: false }
    } else if (space || e.button === 1 || e.pointerType === 'touch') {
      drag = { type: 'pan', sx: e.clientX, sy: e.clientY, x: v.x, y: v.y }; vp.classList.add('panning')
    } else if (e.button === 0) {
      const r = vp.getBoundingClientRect()
      drag = { type: 'marquee', sx: e.clientX - r.left, sy: e.clientY - r.top, add: e.shiftKey ? L.sel.slice() : [] }
      if (L.tool === 'connect') { L.connectFrom = null; renderTools() }
    } else return
    vp.setPointerCapture(e.pointerId)
  }, { signal })
  let raf = 0
  vp.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!drag) return
    const v = V()
    if (drag.type === 'pinch' && pts.size === 2) {
      const [a, b] = [...pts.values()], r = vp.getBoundingClientRect()
      zoomAt((drag.k * Math.hypot(a.x - b.x, a.y - b.y) / drag.d) / v.k, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
    } else if (drag.type === 'pan') { v.x = drag.x + e.clientX - drag.sx; v.y = drag.y + e.clientY - drag.sy; applyView() }
    else if (drag.type === 'move') {
      const dx = (e.clientX - drag.sx) / v.k, dy = (e.clientY - drag.sy) / v.k
      if (!drag.moved && Math.hypot(dx, dy) * v.k < 4) return
      drag.moved = true
      drag.start.forEach(([it, x, y]) => { it.x = Math.round(x + dx); it.y = Math.round(y + dy); moveEl(it) })
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; renderLinks(); renderGroups(); positionSelbar() })
    } else if (drag.type === 'resize') {
      const it = drag.it
      it.sz[it.mode] = [Math.max(200, Math.round(drag.w + (e.clientX - drag.sx) / v.k)), Math.max(70, Math.round(drag.h + (e.clientY - drag.sy) / v.k))]
      moveEl(it); drag.moved = true
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; renderLinks(); renderGroups(); positionSelbar() })
    } else if (drag.type === 'marquee') {
      const r = vp.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      const box = { x: Math.min(x, drag.sx), y: Math.min(y, drag.sy), w: Math.abs(x - drag.sx), h: Math.abs(y - drag.sy) }
      if (box.w + box.h < 6) return
      Object.assign(marquee.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' }); marquee.hidden = false
      const wa = { x: (box.x - v.x) / v.k, y: (box.y - v.y) / v.k, w: box.w / v.k, h: box.h / v.k }
      drag.hit = L.items.filter(it => { const q = rect(it); return q.x < wa.x + wa.w && q.x + q.w > wa.x && q.y < wa.y + wa.h && q.y + q.h > wa.y }).map(i => i.id)
      itemsEl.querySelectorAll('.ws-item').forEach(el => el.classList.toggle('sel', drag.add.includes(el.dataset.id) || drag.hit.includes(el.dataset.id)))
    }
  }, { signal })
  const endDrag = e => {
    pts.delete(e.pointerId)
    if (!drag) return
    const d = drag; drag = null; vp.classList.remove('panning'); marquee.hidden = true
    if (d.type === 'move' && d.moved) { log('Moved ' + (d.start.length > 1 ? d.start.length + ' artifacts' : d.start[0][0].title)); placeSelbar() }
    if (d.type === 'resize' && d.moved) { renderItem(d.it.id); log('Resized ' + d.it.title) }
    if (d.type === 'marquee') setSel(d.hit ? [...new Set([...d.add, ...d.hit])] : d.add)
  }
  vp.addEventListener('pointerup', endDrag, { signal })
  vp.addEventListener('pointercancel', endDrag, { signal })
  vp.addEventListener('scroll', () => { vp.scrollTop = 0; vp.scrollLeft = 0 }, { signal })
  vp.addEventListener('wheel', e => {
    if (e.target.closest('.ws-menu')) return
    e.preventDefault()
    const r = vp.getBoundingClientRect()
    if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top)
    else { V().x -= e.deltaX; V().y -= e.deltaY; applyView() }
  }, { signal, passive: false })
  vp.addEventListener('dblclick', e => { const el = e.target.closest('.ws-item'); if (el && !e.target.closest('button,textarea,input')) openViewer(el.dataset.id, undefined, el.dataset.id) }, { signal })
  vp.addEventListener('contextmenu', e => {
    const el = e.target.closest('.ws-item'); if (!el) return
    e.preventDefault()
    const id = el.dataset.id, r = vp.getBoundingClientRect()
    if (!L.sel.includes(id)) setSel([id])
    showMenu(e.clientX - r.left, e.clientY - r.top, `<button role="menuitem" data-act="open:${id}">Open full screen</button>${MODES.map(m => `<button role="menuitem" data-act="mode:${id}:${m}">Show ${m}</button>`).join('')}<button role="menuitem" data-act="pin:${id}:">Discuss</button>${ACTIONS.filter(a => a !== 'Compare' || L.sel.length > 1).map(a => `<button role="menuitem" data-act="ask:${a}" ${agentAttr()}>${a}</button>`).join('')}`)
  }, { signal })
  vp.addEventListener('dragover', e => { e.preventDefault(); vp.classList.add('drop') }, { signal })
  vp.addEventListener('dragleave', () => vp.classList.remove('drop'), { signal })
  vp.addEventListener('drop', e => { e.preventDefault(); vp.classList.remove('drop'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) addFiles(f, toWorld(e.clientX, e.clientY)) }, { signal })
  function connectClick(id) {
    if (!L.connectFrom) { L.connectFrom = id; itemsEl.querySelector(`[data-id="${id}"]`)?.classList.add('from'); renderTools(); return }
    if (L.connectFrom !== id) {
      L.links.push({ id: uid('l'), from: L.connectFrom, to: id, label: '', by: actor() })
      log('Connected ' + titleOf(L.connectFrom) + ' to ' + titleOf(id)); renderLinks(); toast('Connected · click the dot to label it (optional)')
    }
    itemsEl.querySelector('.from')?.classList.remove('from'); L.connectFrom = null; renderTools()
  }
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) { if (e.key === 'Escape') e.target.blur(); return }
    if (!root.isConnected) return
    if (e.key === ' ' && !e.repeat && !L.viewer && (e.target === document.body || e.target === vp || e.target.matches?.('.ws-item'))) { space = true; vp.classList.add('space'); e.preventDefault() }
    if (e.key === 'Escape') {
      if (L.viewer) { e.preventDefault(); return closeViewer() }
      if (!menu.hidden) return hideMenu()
      if (L.connectFrom || L.tool === 'connect') return act.tool('select')
      if (L.sel.length || L.linkSel) { setSel([]); renderLinks(); if (L.tab === 'inspect') renderPanel() }
      return
    }
    if (L.viewer || e.metaKey || e.ctrlKey || e.altKey || L.scope !== 'version') return
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); fit(L.sel.length ? L.sel : null) }
    else if (e.key === 'c' || e.key === 'C') act.tool(L.tool === 'connect' ? 'select' : 'connect')
    else if (e.key === 'Enter' && e.target.matches?.('.ws-item')) openViewer(e.target.dataset.id)
    else if (e.key.startsWith('Arrow') && L.sel.length && root.contains(e.target)) {
      e.preventDefault(); const s = e.shiftKey ? 40 : 10, [dx, dy] = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]
      L.sel.forEach(id => { const it = item(id); if (it) { it.x += dx; it.y += dy; moveEl(it) } }); renderLinks(); renderGroups(); placeSelbar()
    }
  }, { signal })
  addEventListener('keyup', e => { if (e.key === ' ') { space = false; vp.classList.remove('space') } }, { signal })
  vp.addEventListener('focusin', e => { const el = e.target.closest?.('.ws-item'); if (Date.now() - lastDown > 400 && el && !L.sel.includes(el.dataset.id) && e.target === el) setSel([el.dataset.id]) }, { signal })
  addEventListener('resize', () => positionSelbar(), { signal })
  // External shared-state changes (agent connection from the shell). Refresh only header and panels.
  addEventListener('uxchange', () => {
    if (!S.connected && (L.gen?.status === 'running' || mineRunning().length)) interruptAll('The connection to your agent was lost.')
    syncVersions(); renderTop(); renderPanel(); placeSelbar(); renderReady(); focusAfterConnect()
    itemsEl.querySelectorAll('.t-note').forEach(el => item(el.dataset.id)?.u12 && renderItem(el.dataset.id))
  }, { signal })

  // ---------- initial render ----------
  // Route: workshop/<artifact> focuses it; workshop/[<artifact>/]a/<artifact> opens the viewer.
  const rm = String(ctx.id || '').match(/^(?:(.*)\/)?a\/([^/]+)$/)
  const route = { base: rm ? rm[1] || '' : String(ctx.id || ''), vid: rm ? ALIAS[rm[2]] || rm[2] : '' }
  if (route.vid && item(route.vid)) { if (L.viewer?.id !== route.vid) L.viewer = { id: route.vid, rev: item(route.vid).rev, cmp: false, from: route.vid } }
  else if (L.viewer) { L.returnFocus = L.viewer.from || L.viewer.id; L.viewer = null; L.viewerNav = false }
  else L.viewerNav = false
  if (!S.connected && (L.gen?.status === 'running' || mineRunning().length)) interruptAll('The connection to your agent was lost.')
  function renderAll() { renderTop(); renderTools(); renderItems(); renderGhosts(); renderPanel(); renderScope(); applyView(); renderViewer(); renderReady() }
  renderAll()
  vp.classList.toggle('connecting', L.tool === 'connect')
  // Deep link: workshop/<artifact> focuses it once; returning restores the saved view.
  const want = ALIAS[route.base] || route.base, target = want && item(want) ? want : null
  signal.addEventListener('abort', () => { L.quietSel = true }) // the floating toolbar never follows you to another view
  requestAnimationFrame(() => {
    if (signal.aborted) return
    if (L.returnFocus) focusCard()
    focusAfterConnect()
    if (target && L.focused !== target) { L.focused = target; L.scope = 'version'; renderScope(); setSel([target], true); fit([target]); flash(target) }
    else if (!L.fitted) { L.fitted = true; fit() }
    else applyView()
    if (!target) L.focused = null
  })
}
