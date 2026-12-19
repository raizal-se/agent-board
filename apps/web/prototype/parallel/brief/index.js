// UX-03 · Brief — annotated document inside Workshop.
// Owns only this folder. All handlers are delegated on root or bound with ctx.signal.

const PEOPLE = { Mira: 'Product', Rafi: 'Engineering', Sam: 'QA', Lee: 'Design', Ana: 'Security' }
const ME = 'Mira'
const TITLES = ['Executive summary', 'Problem and motivation', 'Intended outcome', 'User experience and illustrated flows', 'Scope and exclusions', 'Success criteria', 'Assumptions and uncertainties', 'Open questions and contradictions', 'Source references']
const QUOTES = {
  p1: ['prd', 'Send one email to each reviewer.'],
  p2: ['prd', 'Open the matching request after checking access.'],
  p3: ['prd', 'Respect email preferences and keep web alerts.'],
  m1: ['mockup', 'The email links directly to the request.'],
  m2: ['mockup', 'What happens when a link expires?'],
}
const SUMMARY = 'Reviewers get one email for each approval request and open the matching request directly, after an access check. Web alerts stay as they are.'
const OPEN_SENTENCE = ' One product decision is still open: what a reviewer sees when the email link has expired.'
const TEXT_V1 = [
  SUMMARY,
  'Today the email lands reviewers on the workspace home. They search for the request they were asked to review, so approvals wait longer than they should and some requests are missed entirely.',
  'A reviewer goes from email to the right request in one step. People without access never see private request details.',
  'The email carries a direct link to the request. The app checks access before showing anything. Reviewers with access land on the request; others see the standard denial screen.',
  'In scope: approval request emails, direct links, the access check and per-reviewer email preferences. Out of scope: daily digests, mobile push and any change to existing web alerts.',
  'Each reviewer receives exactly one email per request. The link opens the matching request in one step.',
  'Reviewer email addresses are already registered. Email preference settings already exist and only need a new category.',
  'Items below stay visible until the team resolves them. Publishing records them; it does not resolve them.',
  'This draft was generated from the Workshop snapshot taken on 19 December at 10:42. Each section links the passages it relies on.',
]
const TEXT_DRAFT = TEXT_V1.slice()
TEXT_DRAFT[0] = SUMMARY + OPEN_SENTENCE
TEXT_DRAFT[2] = 'A reviewer goes from email to the right request in one step. People without access never see private request details, whether the link is fresh or expired.'
TEXT_DRAFT[3] = TEXT_V1[3] + ' The destination for an expired link is not decided yet.'
TEXT_DRAFT[5] = TEXT_V1[5] + ' Reviewers without access see no request details. Expired links reveal no request details.'
TEXT_DRAFT[6] = 'Reviewer email addresses are already registered. Links stay valid for seven days; Security has not confirmed this. Email preference settings already exist and only need a new category.'
const SRC_V1 = [['p1', 'p2'], ['p2'], ['p2'], ['m1', 'p2'], ['p3'], ['p1', 'p2'], ['p3'], [], ['p1', 'p2', 'p3', 'm1']]
const SRC_DRAFT = SRC_V1.map(a => a.slice())
SRC_DRAFT[0].push('m2'); SRC_DRAFT[3].push('m2'); SRC_DRAFT[5].push('m2'); SRC_DRAFT[7].push('p2', 'm2'); SRC_DRAFT[8].push('m2')
const REVIEWERS = [[['Mira', 1, 1], ['Rafi', 1, 1]], [['Mira', 1, 1]], [['Mira', 1, 1], ['Lee', 0, 1]], [['Rafi', 1, 1], ['Lee', 1, 1]], [['Mira', 1, 1], ['Rafi', 1, 1]], [['Sam', 1, 0], ['Rafi', 1, 1]], [['Rafi', 1, 1], ['Ana', 0, 0]], [['Mira', 1, 1], ['Rafi', 1, 0]], [['Sam', 1, 1]]]
const SUGGEST = { s4: 'Ana', s6: 'Ana', s7: 'Ana', s3: 'Sam', s1: 'Lee' }
const FLOW_V1 = [
  { id: 'n1', title: 'Review requested email', cap: 'mail', edge: '', state: 'ok', src: 'm1' },
  { id: 'n2', title: 'Access check', cap: '', edge: '', state: 'ok', src: 'p2' },
  { id: 'n3', title: 'Request opens', cap: 'review', edge: 'Has access', state: 'ok', src: 'p2' },
  { id: 'n4', title: 'Access denied', cap: 'denied', edge: 'No access', state: 'ok', src: 'p2' },
]
const EXPIRED_NODE = { id: 'n5', title: 'Link expired', cap: '', edge: 'Link expired', state: 'open', src: 'm2', note: 'Destination undecided · Q1' }
const ITEMS = [
  { id: 'Q1', kind: 'question', title: 'What should a reviewer see when an email link has expired?', detail: 'Product wants reviewers to continue quickly. Engineering needs a route that reveals no expired request details. NC-44 depends on the answer.', by: 'Agent, from the prototype', src: ['m2'], owner: 'Mira', resolved: false },
  { id: 'C1', kind: 'contradiction', title: 'The PRD opens the matching request after checking access; the prototype assumes the request is still active.', detail: 'Both can be true only if expiry is handled before the access check.', by: 'Agent, comparing PRD and prototype', src: ['p2', 'm2'], resolved: false },
]
const CANNED = {
  s1: { from: OPEN_SENTENCE.trim(), to: OPEN_SENTENCE.trim() + ' Planning can proceed on everything else.', note: 'The summary matches sections 3 to 8. Naming what can proceed helps planning.' },
  s2: { note: 'Supported by the PRD. No source measures how long requests wait today, so avoid quoting a number.' },
  s3: { note: 'The outcome is supported by the PRD and the prototype. No contradiction found.' },
  s4: { from: 'The destination for an expired link is not decided yet.', to: 'If the link has expired, show a generic notice that reveals no request details and offer a way back to the inbox. Product still has to confirm this.', node: 'Generic expiry notice', note: 'The prototype asks about expiry but shows no screen. A generic notice keeps the access rule intact.' },
  s5: { note: 'Scope matches the PRD. Expired-link handling is implied by the direct link and is in scope.' },
  s6: { from: 'Expired links reveal no request details.', to: 'Expired links reveal no request details and record a failure event for support.', note: 'NC-44 and PR #251 log expired-link failures; the criterion does not mention it yet.' },
  s7: { from: 'Links stay valid for seven days; Security has not confirmed this.', to: 'Links stay valid for seven days. Ana (Security) should confirm this before NC-44 starts.', note: 'The seven-day lifetime appears in no source. Treat it as an assumption owned by Security.' },
  s8: { note: 'Q1 and C1 share a root cause: expiry is checked nowhere in the PRD. Resolving Q1 likely resolves C1.' },
  s9: { note: 'Every section cites at least one passage. The prototype is the only source for expiry.' },
}
const NODE_NOTES = {
  n1: 'Supported by the prototype: “The email links directly to the request.”',
  n2: 'Supported by the PRD: “Open the matching request after checking access.” The order of the expiry and access checks is not specified.',
  n3: 'The prototype assumes the request is still active. See contradiction C1.',
  n4: 'Reuses the existing denial screen. No source asks for a change.',
}
const EXTRA = [
  ['Business rules', 'A link expires after its validity period or when the request is withdrawn. An expired link never reveals request details.'],
  ['Data model', 'Each email link stores the request, the reviewer and an expiry time. No request content is embedded in the link.'],
  ['Migration strategy', 'Existing web alerts continue unchanged. Email preferences gain one new category, defaulting to on.'],
]
const STATUS = { reviewed: ['Reviewed', 'ok'], pending: ['Review pending', 'wait'], reopened: ['Review reopened', 'warn'] }

const clone = o => JSON.parse(JSON.stringify(o))
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
let seq = 0
const uid = p => p + Date.now().toString(36) + (seq++)

function buildSections(kind) {
  const blank = kind === 'blank', v1 = kind === 'v1', fresh = kind === 'fresh'
  return TITLES.map((title, i) => ({
    id: 's' + (i + 1), n: i + 1, title,
    text: blank ? '' : (v1 ? TEXT_V1 : TEXT_DRAFT)[i],
    sources: blank ? [] : (v1 ? SRC_V1 : SRC_DRAFT)[i].slice(),
    reviewers: blank ? [] : REVIEWERS[i].map(([who, req, done]) => ({ who, required: !!req, status: (fresh || !done) ? 'pending' : 'reviewed' })),
    discussion: [], proposals: [], notes: [], edited: '',
  }))
}
function buildDoc(kind) {
  const doc = { sections: buildSections(kind), flow: clone(FLOW_V1), items: [], history: [] }
  if (kind === 'blank') { doc.flow = []; return doc }
  if (kind !== 'v1') {
    doc.flow.push(clone(EXPIRED_NODE))
    doc.items = clone(ITEMS)
    doc.sections[3].discussion.push({ who: 'Lee', text: 'The denial screen already exists. Could expired links reuse it?', quote: '', at: '10:48' })
    doc.sections[7].discussion.push({ who: 'Rafi', text: 'NC-44 cannot finish until we know where expired links go.', quote: '', at: '10:51' })
    doc.history.push({ sec: 's1', who: 'Agent', what: 'Generated the working draft from the Workshop snapshot', at: '10:42' })
  }
  return doc
}

export function mount(root, ctx) {
  const S = ctx.state, L = ctx.local, signal = ctx.signal
  const esc = t => ctx.esc ? ctx.esc(String(t ?? '')) : String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const icon = n => ctx.icon ? ctx.icon(n) : ''
  const cap = n => ctx.capture ? ctx.capture(n) : '../captures/' + n + '.png'
  const toast = t => ctx.toast?.(t)
  const timers = []
  signal.addEventListener('abort', () => timers.forEach(clearTimeout), { once: true })

  // Local session state, reset when the scenario changes.
  const key = S.scenario + ':' + (S.briefVersion > 0 ? 'b' : 'e')
  if (L.key !== key) {
    for (const k of Object.keys(L)) delete L[k]
    Object.assign(L, {
      key, draft: S.briefVersion > 0 ? buildDoc(S.published > 0 ? 'draft' : 'fresh') : null,
      versions: {}, mode: 'draft', view: 0, sel: { sec: 's1' }, navCollapsed: false, changedOnly: false,
      ai: {}, pending: [], jobs: {}, dialog: null, ack: false, plan: 'none', editing: null, dirty: {}, compose: null,
      saved: '', route: null, sheet: false,
    })
  }
  const pub = () => S.published || 0
  const versionDoc = n => L.versions[n] || (n >= 1 ? (L.versions[n] = { ...buildDoc('v1'), publishedAt: '18 Dec', outstanding: [] }) : null)
  const sec = id => L.draft?.sections.find(s => s.id === id)
  const person = w => `<span class="bf-av" title="${esc(w)} · ${esc(PEOPLE[w] || 'Agent')}">${esc(w[0])}</span>`
  const statusOf = s => {
    const req = s.reviewers.filter(r => r.required)
    if (!s.reviewers.length) return 'pending'
    if (req.some(r => r.status === 'reopened')) return 'reopened'
    if (req.length ? req.some(r => r.status !== 'reviewed') : !s.reviewers.some(r => r.status === 'reviewed')) return 'pending'
    return 'reviewed'
  }
  const itemOpen = it => !(it.resolved || (it.id === 'Q1' && S.agreed))
  const runningFor = id => Object.values(L.jobs).some(j => j.args?.sec === id)

  // Route handling: only re-focus when the route changes, so returning keeps scroll and selection.
  const routeKey = ctx.id
  if (L.route !== routeKey) {
    L.route = routeKey
    const m = /^v(\d+)$/i.exec(ctx.id)
    if (m && +m[1] <= pub()) { L.mode = 'version'; L.view = +m[1] }
    else if (ctx.id) L.mode = 'draft'
    if (ctx.id === 'expiry') { L.sel = { sec: 's8', item: 'Q1' }; L.focus = 's8' }
  }

  // ---------- Skeleton (rendered once) ----------
  root.innerHTML = `<div class="bf${L.navCollapsed ? ' nav-min' : ''}">
    <header class="bf-head"></header>
    <div class="bf-grid"><nav class="bf-nav" aria-label="Brief chapters"></nav><main class="bf-doc"></main><aside class="bf-side" aria-label="Section details"></aside></div>
    <div class="bf-float" role="toolbar" aria-label="Selection actions" hidden></div>
    <div class="bf-modal" hidden></div></div>`
  const $ = s => root.querySelector(s)
  const el = { wrap: $('.bf'), head: $('.bf-head'), nav: $('.bf-nav'), doc: $('.bf-doc'), side: $('.bf-side'), float: $('.bf-float'), modal: $('.bf-modal') }

  if (!L.draft) { renderEmpty(); return }

  // ---------- Header ----------
  function counts() {
    const ss = L.draft.sections
    return { reviewed: ss.filter(s => statusOf(s) === 'reviewed').length, total: ss.length, open: ss.filter(s => statusOf(s) !== 'reviewed') }
  }
  function renderHead() {
    const c = counts(), n = pub()
    const pct = Math.round(c.reviewed / c.total * 100)
    const tabs = [`<button role="tab" aria-selected="${L.mode === 'draft'}" data-act="mode" data-mode="draft">Working draft</button>`]
    for (let v = 1; v <= n; v++) tabs.push(`<button role="tab" aria-selected="${L.mode === 'version' && L.view === v}" data-act="mode" data-mode="version" data-v="${v}">v${v}</button>`)
    tabs.push(`<button role="tab" aria-selected="${L.mode === 'compare'}" data-act="mode" data-mode="compare"${n ? '' : ' disabled title="Nothing published yet"'}>Compare</button>`)
    el.head.innerHTML = `<div class="bf-title">
        <div class="eyebrow">Workshop · Brief</div>
        <h1>Approval notifications from email</h1>
        <p class="muted">Working draft for <b>v${n + 1}</b>${n ? ` · based on published v${n}` : ' · not published yet'} · from the Workshop snapshot of 19 Dec, 10:42 (${S.sources?.length || 2} sources) <span class="bf-saved">${L.saved ? 'Saved ' + esc(L.saved) : 'All changes saved'}</span></p>
      </div>
      <div class="bf-head-side">
        <span class="bf-conn"></span>
        <button class="btn primary" data-act="publish-open">${icon('check')}Publish v${n + 1}</button>
      </div>
      <div class="bf-bar">
        <div class="bf-tabs" role="tablist" aria-label="Versions">${tabs.join('')}</div>
        <div class="bf-progress" title="Reviewing acknowledges understanding; it does not approve execution">
          <span><b>${c.reviewed}</b> of ${c.total} sections reviewed</span>
          <span class="bf-meter" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></span>
        </div>
        <button class="btn" data-act="next-open"${c.open.length ? '' : ' disabled'}>${icon('down')}Next unresolved${c.open.length ? ` · ${c.open.length}` : ''}</button>
      </div>`
    renderConn()
  }
  function renderConn() {
    const box = el.head.querySelector('.bf-conn')
    if (!box) return
    const running = Object.keys(L.jobs).length, waiting = L.pending.length
    box.innerHTML = (S.connected
      ? `<span class="bf-pill ok">${icon('agent')}Agent connected${running ? ` · ${running} working` : ''}</span>`
      : `<span class="bf-pill off">${icon('agent')}No agent · manual work available</span><button class="btn quiet" data-act="connect">Connect</button>`)
      + (waiting ? `<span class="bf-pill wait">${waiting} request${waiting > 1 ? 's' : ''} waiting</span>${S.connected ? '<button class="btn" data-act="resume">Resume</button>' : ''}` : '')
  }

  // ---------- Chapter navigation ----------
  function renderNav() {
    const doc = L.mode === 'version' ? versionDoc(L.view) : L.draft
    el.nav.innerHTML = `<div class="bf-nav-head"><span class="eyebrow">Chapters</span><button class="btn quiet bf-icon" data-act="nav-toggle" aria-label="${L.navCollapsed ? 'Expand' : 'Collapse'} chapters" aria-expanded="${!L.navCollapsed}">${icon(L.navCollapsed ? 'right' : 'left')}</button></div>
      <ol>${doc.sections.map(s => {
        const st = L.mode === 'version' ? 'reviewed' : statusOf(s)
        return `<li><button data-act="jump" data-sec="${s.id}" class="st-${st}${s.id === L.sel.sec ? ' on' : ''}" title="${esc(s.title)} · ${STATUS[st][0]}"><span class="bf-dot" aria-hidden="true"></span><span class="bf-n">${s.n}</span><span class="bf-l">${esc(s.title)}</span><span class="sr">${STATUS[st][0]}</span></button></li>`
      }).join('')}</ol>
      ${L.mode === 'draft' ? `<div class="bf-nav-add"><button class="btn quiet" data-act="add-menu">${icon('plus')}<span class="bf-l">Add section</span></button>${L.addMenu ? `<div class="bf-menu">${EXTRA.filter(([t]) => !L.draft.sections.some(s => s.title === t)).map(([t]) => `<button data-act="add-section" data-t="${esc(t)}">${esc(t)}</button>`).join('') || '<span class="muted">All suggested sections added</span>'}</div>` : ''}</div>` : ''}
      <div class="bf-legend"><span class="st-reviewed"><i class="bf-dot"></i>Reviewed</span><span class="st-pending"><i class="bf-dot"></i>Pending</span><span class="st-reopened"><i class="bf-dot"></i>Reopened</span></div>`
  }

  // ---------- Document ----------
  function renderDoc() {
    if (L.mode === 'compare' && pub()) return renderCompare()
    if (L.mode === 'version' && L.view) return renderVersion()
    L.mode = 'draft'
    el.doc.innerHTML = L.draft.sections.map(s => sectionHTML(s, false)).join('')
  }
  function renderVersion() {
    const v = versionDoc(L.view)
    const out = v.outstanding || []
    el.doc.innerHTML = `<div class="bf-banner info">${icon('brief')}<div><b>Published v${L.view} · immutable</b><span>Published ${esc(v.publishedAt)}. Sources and the Workshop snapshot are preserved with this version.${out.length ? ` ${out.length} outstanding item${out.length > 1 ? 's were' : ' was'} acknowledged and carried into planning.` : ''}</span></div><button class="btn" data-act="mode" data-mode="draft">Open working draft</button>${L.view === pub() ? '<button class="btn" data-act="mode" data-mode="compare">Compare with draft</button>' : ''}</div>
      ${out.length ? `<div class="bf-carried"><span class="eyebrow">Outstanding at publication</span><ul>${out.map(o => `<li class="k-${o.kind}">${esc(o.text)}</li>`).join('')}</ul></div>` : ''}
      ${v.sections.map(s => sectionHTML(s, true, v)).join('')}`
  }

  function sectionHTML(s, ro, doc = L.draft) {
    const st = ro ? null : statusOf(s)
    const sel = !ro && L.sel.sec === s.id
    const reopened = !ro && s.reviewers.filter(r => r.status === 'reopened')
    const editing = !ro && L.editing === s.id
    const isMine = !ro && s.reviewers.find(r => r.who === ME && r.status !== 'reviewed')
    let body = editing
      ? `<div class="bf-edit"><textarea data-in="edit" data-sec="${s.id}" rows="5" aria-label="Edit ${esc(s.title)}">${esc(s.text)}</textarea><div class="bf-edit-bar"><span class="muted">Editing directly as ${ME} · saved continuously</span><button class="btn primary" data-act="edit-done" data-sec="${s.id}">Done</button></div></div>`
      : `<p class="bf-text" data-sec="${s.id}">${s.text ? esc(s.text) : '<span class="muted">Not written yet. Edit directly or ask an agent to draft it.</span>'}</p>`
    if (s.id === 's4' && doc.flow.length) body += flowHTML(doc, ro)
    if (s.id === 's8') body += itemsHTML(doc, ro)
    if (s.id === 's9') body += refsHTML(doc)
    const srcs = s.sources.length ? `<div class="bf-srcs"><span class="eyebrow">Sources</span>${s.sources.map(q => srcChip(q, s.id)).join('')}</div>` : ''
    const props = ro ? '' : s.proposals.filter(p => p.status === 'open').map(p => proposalHTML(s, p)).join('')
    const compose = !ro && L.compose?.sec === s.id ? composeHTML(s) : ''
    const working = !ro && runningFor(s.id) ? `<div class="bf-working">${icon('agent')}Agent is investigating this section…</div>` : ''
    return `<article class="bf-sec${sel ? ' sel' : ''}${ro ? ' ro' : ''}" data-sec="${s.id}" ${ro ? '' : 'tabindex="-1"'}>
      <header class="bf-sec-head">
        <span class="bf-num">${String(s.n).padStart(2, '0')}</span>
        <h2>${esc(s.title)}${s.extra ? ' <span class="bf-tag">Added section</span>' : ''}</h2>
        ${st ? `<span class="bf-chip ${STATUS[st][1]}">${STATUS[st][0]}</span><button class="bf-revs" data-act="reviewers" data-sec="${s.id}" aria-label="Reviewers for ${esc(s.title)}">${s.reviewers.map(r => `<span class="bf-av r-${r.status}${r.required ? '' : ' opt'}" title="${esc(r.who)} · ${esc(PEOPLE[r.who])} · ${r.required ? 'required' : 'optional'} · ${r.status}">${esc(r.who[0])}</span>`).join('') || '<span class="muted">Assign</span>'}</button>` : ''}
      </header>
      ${reopened && reopened.length ? `<div class="bf-banner warn">${icon('back')}<div><b>Review reopened for ${reopened.map(r => esc(r.who)).join(', ')}</b><span>${esc(s.edited || 'Content changed')}. Reviews of other sections are unchanged.</span></div></div>` : ''}
      ${body}${srcs}${working}${props}${compose}
      ${ro ? '' : `<footer class="bf-acts">
        ${isMine ? `<button class="btn primary" data-act="review-me" data-sec="${s.id}">${icon('check')}Mark reviewed</button>` : `<span class="bf-reviewed-note muted">${st === 'reviewed' ? icon('check') + 'Reviewed' : ''}</span>`}
        <button class="btn" data-act="edit" data-sec="${s.id}">Edit</button>
        <button class="btn" data-act="compose" data-kind="suggest" data-sec="${s.id}">Suggest</button>
        <button class="btn" data-act="compose" data-kind="discuss" data-sec="${s.id}">Discuss${s.discussion.length ? ` · ${s.discussion.length}` : ''}</button>
        <button class="btn" data-act="ask" data-sec="${s.id}">${icon('agent')}Ask agent</button>
        <button class="btn quiet" data-act="details" data-sec="${s.id}">Details</button>
        ${s.edited ? `<span class="bf-attr muted">${esc(s.edited)}</span>` : ''}
      </footer>`}
    </article>`
  }
  function srcChip(q, secId) {
    const [src, text] = QUOTES[q] || ['', q]
    const t = S.sources?.find(x => x.id === src)?.title || (src === 'prd' ? 'PRD' : 'Prototype')
    return `<button class="bf-src" data-act="source" data-src="${src}" data-sec="${secId || ''}" title="${esc(t)}"><b>${src === 'prd' ? 'PRD' : 'Prototype'}</b> “${esc(text)}”</button>`
  }
  function flowHTML(doc, ro) {
    const node = n => {
      const sel = !ro && L.sel.node === n.id
      const inner = n.cap
        ? `<img src="${cap(n.cap)}" alt="${esc(n.title)} screenshot" loading="lazy">`
        : n.id === 'n2' ? `<span class="bf-diamond" aria-hidden="true">?</span>` : `<span class="bf-blank" aria-hidden="true">${n.state === 'open' ? '?' : icon('brief')}</span>`
      const tag = n.state === 'open' ? '<span class="bf-chip warn">Undecided</span>' : n.state === 'proposed' ? '<span class="bf-chip prop">Proposed</span>' : ''
      return `<button class="bf-node s-${n.state}${sel ? ' sel' : ''}" data-act="${ro ? 'noop' : 'node'}" data-node="${n.id}" aria-pressed="${sel}">
        ${n.edge ? `<span class="bf-edge">${esc(n.edge)}</span>` : ''}<span class="bf-shot">${inner}</span><span class="bf-node-t">${esc(n.title)}</span>${n.note ? `<span class="bf-node-n">${esc(n.note)}</span>` : ''}${tag}</button>`
    }
    const head = doc.flow.filter(n => !n.edge), branches = doc.flow.filter(n => n.edge)
    return `<figure class="bf-flow" aria-label="Illustrated flow">
      <div class="bf-flow-row">${head.map(node).join('<span class="bf-arrow" aria-hidden="true"></span>')}<span class="bf-arrow" aria-hidden="true"></span><div class="bf-branches">${branches.map(node).join('')}</div></div>
      <figcaption class="muted">${ro ? 'Flow at publication.' : 'Select a step to inspect its source, mark a screenshot region or challenge it.'}</figcaption></figure>`
  }
  function itemsHTML(doc, ro) {
    if (!doc.items.length) return '<p class="muted bf-none">No open questions or contradictions were recorded.</p>'
    return `<div class="bf-items">${doc.items.map(it => {
      const open = ro ? !it.resolved : itemOpen(it)
      const agreed = it.id === 'Q1' && S.agreed && S.expiry
      return `<div class="bf-item k-${it.kind}${open ? '' : ' done'}${!ro && L.sel.item === it.id ? ' sel' : ''}" data-item="${it.id}">
        <div class="bf-item-h"><span class="bf-chip ${open ? (it.kind === 'question' ? 'warn' : 'bad') : 'ok'}">${it.id} · ${it.kind === 'question' ? 'Open question' : 'Contradiction'}${open ? '' : ' · resolved'}</span>${it.id === 'Q1' ? '<span class="bf-pin">Pinned</span>' : ''}<span class="muted">${esc(it.by)}</span></div>
        <h3>${esc(it.title)}</h3><p>${esc(it.detail)}</p>
        ${agreed ? `<p class="bf-agreed">${icon('check')}Agreed in Plan map: ${esc(S.expiry)}</p>` : ''}
        <div class="bf-item-src">${it.src.map(q => srcChip(q, 's8')).join('')}</div>
        ${ro ? '' : `<div class="bf-item-acts">
          ${it.id === 'Q1' ? `<button class="btn${open ? ' primary' : ''}" data-act="to-plan">${icon('plan')}${pub() ? 'Open branch in Plan map' : 'Propose Plan map branch'}</button>` : ''}
          <button class="btn" data-act="compose" data-kind="discuss" data-sec="s8" data-quote="${esc(it.id + ': ' + it.title)}">Discuss</button>
          ${it.kind === 'contradiction' ? `<button class="btn quiet" data-act="resolve" data-item="${it.id}">${open ? 'Mark resolved' : 'Reopen'}</button>` : ''}
          ${open && it.id === 'Q1' ? '<span class="muted">Carried into planning when published</span>' : ''}</div>`}
      </div>`
    }).join('')}</div>`
  }
  function refsHTML(doc) {
    const used = {}
    doc.sections.forEach(s => s.sources.forEach(q => (used[q] ??= []).push(s.n)))
    return `<table class="bf-refs"><thead><tr><th>Passage</th><th>Used in</th></tr></thead><tbody>${Object.keys(QUOTES).filter(q => used[q]).map(q => `<tr><td>${srcChip(q, 's9')}</td><td>§ ${used[q].join(', ')}</td></tr>`).join('')}</tbody></table>`
  }
  function proposalHTML(s, p) {
    const modifying = L.modify === p.id
    return `<div class="bf-prop" data-prop="${p.id}"><div class="bf-prop-h">${icon('agent')}<b>Proposed revision</b><span class="muted">${esc(p.by)} · ${esc(p.at)}</span></div>
      ${p.from ? `<p class="bf-diff"><del>${esc(p.from)}</del></p>` : ''}
      ${modifying ? `<textarea data-in="modify" data-sec="${s.id}" data-prop="${p.id}" rows="3" aria-label="Modify proposal">${esc(p.to)}</textarea>` : `<p class="bf-diff"><ins>${esc(p.to)}</ins></p>`}
      ${p.why ? `<p class="muted bf-why">${esc(p.why)}</p>` : ''}
      <div class="bf-prop-acts">${modifying
        ? `<button class="btn primary" data-act="prop-accept" data-sec="${s.id}" data-prop="${p.id}">Accept modified</button><button class="btn quiet" data-act="prop-modify" data-sec="${s.id}" data-prop="">Cancel</button>`
        : `<button class="btn primary" data-act="prop-accept" data-sec="${s.id}" data-prop="${p.id}">Accept</button><button class="btn" data-act="prop-modify" data-sec="${s.id}" data-prop="${p.id}">Modify</button><button class="btn quiet" data-act="prop-dismiss" data-sec="${s.id}" data-prop="${p.id}">Dismiss</button>`}</div></div>`
  }
  function composeHTML(s) {
    const c = L.compose
    const suggest = c.kind === 'suggest'
    return `<div class="bf-compose">${c.quote ? `<blockquote>${esc(c.quote)}</blockquote>` : ''}
      <textarea data-in="compose" rows="3" aria-label="${suggest ? 'Suggested text' : 'Comment'}" placeholder="${suggest ? 'Write the replacement text. Reviewers decide what enters the draft.' : 'Add to the discussion on this section…'}">${esc(c.text || '')}</textarea>
      <div class="bf-edit-bar"><span class="muted">${suggest ? 'Suggestion' : 'Comment'} as ${ME} · anyone can ${suggest ? 'suggest' : 'comment'} regardless of assignment</span><button class="btn quiet" data-act="compose-cancel">Cancel</button><button class="btn primary" data-act="compose-send">${suggest ? 'Suggest change' : 'Comment'}</button></div></div>`
  }

  // ---------- Compare ----------
  function wordDiff(a, b) {
    const A = a.split(/(\s+)/), B = b.split(/(\s+)/), n = A.length, m = B.length
    const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = A[i] === B[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1])
    let i = 0, j = 0, out = ''
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { out += esc(A[i]); i++; j++ }
      else if (j < m && (i >= n || d[i][j + 1] >= d[i + 1][j])) { out += `<ins>${esc(B[j])}</ins>`; j++ }
      else { out += `<del>${esc(A[i])}</del>`; i++ }
    }
    return out.replace(/<\/ins><ins>/g, '').replace(/<\/del><del>/g, '')
  }
  function renderCompare() {
    const n = pub(), base = versionDoc(n), cur = L.draft
    const rows = [], stats = { changed: 0, added: 0, removed: 0, src: 0, nodes: 0, items: 0 }
    const ids = [...new Set([...base.sections.map(s => s.title), ...cur.sections.map(s => s.title)])]
    for (const title of ids) {
      const a = base.sections.find(s => s.title === title), b = cur.sections.find(s => s.title === title)
      const parts = []
      let kind = 'same'
      if (!a) { kind = 'added'; stats.added++ } else if (!b) { kind = 'removed'; stats.removed++ }
      const at = a?.text || '', bt = b?.text || ''
      if (at !== bt) parts.push(`<p class="bf-cmp-text">${wordDiff(at, bt)}</p>`)
      const as = a?.sources || [], bs = b?.sources || []
      const addS = bs.filter(q => !as.includes(q)), remS = as.filter(q => !bs.includes(q))
      if (addS.length || remS.length) { stats.src += addS.length + remS.length; parts.push(`<div class="bf-cmp-list"><span class="eyebrow">Source references</span>${addS.map(q => `<span class="plus">+ ${esc(QUOTES[q][1])}</span>`).join('')}${remS.map(q => `<span class="minus">− ${esc(QUOTES[q][1])}</span>`).join('')}</div>`) }
      if (title === TITLES[3]) {
        const fa = base.flow, fb = cur.flow, lines = []
        fb.forEach(x => { const y = fa.find(z => z.id === x.id); if (!y) lines.push(`<span class="plus">+ Step “${esc(x.title)}”${x.edge ? ` on “${esc(x.edge)}”` : ''}</span>`); else if (y.title !== x.title || y.state !== x.state) lines.push(`<span class="chg">~ “${esc(y.title)}” → “${esc(x.title)}” (${esc(x.state === 'open' ? 'undecided' : x.state)})</span>`) })
        fa.forEach(y => { if (!fb.find(x => x.id === y.id)) lines.push(`<span class="minus">− Step “${esc(y.title)}”</span>`) })
        if (lines.length) { stats.nodes += lines.length; parts.push(`<div class="bf-cmp-list"><span class="eyebrow">Diagram</span>${lines.join('')}<div class="bf-cmp-flow"><div><span class="muted">v${n}</span>${base.flow.map(x => `<span class="bf-mini">${esc(x.title)}</span>`).join('')}</div><div><span class="muted">Draft</span>${cur.flow.map(x => `<span class="bf-mini${fa.find(z => z.id === x.id) ? '' : ' new'}">${esc(x.title)}</span>`).join('')}</div></div></div>`) }
      }
      if (title === TITLES[7]) {
        const lines = cur.items.filter(x => !base.items.find(y => y.id === x.id)).map(x => `<span class="plus">+ ${x.id} ${esc(x.title)}</span>`)
          .concat(base.items.filter(y => !cur.items.find(x => x.id === y.id)).map(y => `<span class="minus">− ${y.id} ${esc(y.title)}</span>`))
        if (lines.length) { stats.items += lines.length; parts.push(`<div class="bf-cmp-list"><span class="eyebrow">Questions and contradictions</span>${lines.join('')}</div>`) }
      }
      if (kind === 'same' && parts.length) { kind = 'changed'; stats.changed++ }
      if (L.changedOnly && kind === 'same') continue
      rows.push(`<article class="bf-sec bf-cmp k-${kind}"><header class="bf-sec-head"><span class="bf-num">${String((b || a).n).padStart(2, '0')}</span><h2>${esc(title)}</h2><span class="bf-chip ${kind === 'same' ? '' : kind === 'removed' ? 'bad' : 'prop'}">${{ same: 'Unchanged', changed: 'Changed', added: 'Added', removed: 'Removed' }[kind]}</span></header>${parts.join('') || `<p class="muted">${esc(bt)}</p>`}</article>`)
    }
    const ai = L.ai, running = Object.values(L.jobs).some(j => j.kind === 'explain' || j.kind === 'effects')
    el.doc.innerHTML = `<div class="bf-cmp-head">
        <div><span class="eyebrow">Published v${n} → working draft</span><h2>${stats.changed + stats.added + stats.removed} sections differ</h2>
        <p class="muted">${stats.changed} changed · ${stats.added} added · ${stats.removed} removed · ${stats.src} source references · ${stats.nodes} diagram steps · ${stats.items} questions. Compared on this device; no agent needed.</p></div>
        <label class="bf-toggle"><input type="checkbox" data-act="changed-only"${L.changedOnly ? ' checked' : ''}> Changed sections only</label>
      </div>
      <div class="bf-ai">
        <div class="bf-ai-h">${icon('agent')}<b>Agent explanation</b>${S.connected ? '' : '<span class="muted">Connect an agent to explain changes and investigate effects. The comparison above works without one.</span>'}</div>
        <div class="bf-ai-acts"><button class="btn" data-act="explain"${ai.explain ? ' disabled' : ''}>Explain what changed and why</button><button class="btn" data-act="effects"${ai.effects ? ' disabled' : ''}>Investigate effects on plan, tasks and features</button>${S.connected ? '' : '<button class="btn quiet" data-act="connect">Connect agent</button>'}${running ? '<span class="bf-working">Working…</span>' : ''}</div>
        ${ai.explain ? `<p class="bf-ai-text">The draft adds the expired-link case across five sections. It came from the prototype’s question “What happens when a link expires?”, which v${n} did not cite. Success criteria and assumptions now name the risk; the flow gains an undecided branch. Scope is unchanged.</p>` : ''}
        ${ai.effects ? `<ul class="bf-findings">${[
          ['plan', 'D04', 'Decision 04 · expired-link fallback', 'The new branch needs a decision before dependent work can finish.'],
          ['tasks', 'NC-44', 'NC-44 · Handle expired links', 'Its criteria do not yet mention a destination. Merged PR #251 logs failures only.'],
          ['features', 'approval', 'Approval journey', 'Verification has no expired-link step. Add one before release.'],
        ].map(([p, id, t, d]) => `<li><span class="bf-chip prop">Finding for review</span><div><b>${esc(t)}</b><span>${esc(d)}</span></div><button class="btn quiet" data-act="preview" data-page="${p}" data-id="${id}">${icon('expand')}Preview</button></li>`).join('')}</ul><p class="muted">Potential effects are findings for review, not changes. Nothing in the plan was modified.</p>` : ''}
      </div>${rows.join('') || '<p class="muted">No differences.</p>'}`
  }

  // ---------- Side panel ----------
  function renderSide() {
    if (L.mode !== 'draft') {
      el.side.innerHTML = L.mode === 'compare'
        ? `<div class="bf-side-in"><span class="eyebrow">Comparison</span><h3>Published v${pub()} and the working draft</h3><p class="muted">Text, diagrams, questions and source references are compared locally. Published versions stay immutable.</p><button class="btn" data-act="mode" data-mode="draft">Back to working draft</button></div>`
        : `<div class="bf-side-in"><span class="eyebrow">Published version</span><h3>v${L.view} is read-only</h3><p class="muted">Edits go into the working draft until the next publication.</p></div>`
      return
    }
    const s = sec(L.sel.sec) || L.draft.sections[0]
    const node = L.sel.node && L.draft.flow.find(n => n.id === L.sel.node)
    let html = `<button class="btn quiet bf-icon bf-sheet-close" data-act="sheet-close" aria-label="Close details">${icon('close')}</button>`
    if (node) {
      const r = L.sel.region
      html += `<span class="eyebrow">§4 · Flow step</span><h3>${esc(node.title)}</h3>
        ${node.cap ? `<div class="bf-region" data-act="region" title="Click to mark a region"><img src="${cap(node.cap)}" alt="${esc(node.title)} screenshot">${r ? `<span class="bf-mark" style="left:${r.x}%;top:${r.y}%"></span>` : ''}</div><p class="muted bf-small">${r ? 'Region marked. Discuss it or ask an agent about it.' : 'Click the screenshot to mark a region.'}</p>` : ''}
        <div class="bf-block"><span class="eyebrow">Source</span>${srcChip(node.src, 's4')}<p class="bf-small">${esc(NODE_NOTES[node.id] || 'Raised by the agent from the prototype. No screen exists yet.')}</p></div>
        <div class="bf-row"><button class="btn" data-act="challenge" data-node="${node.id}">${icon('agent')}Challenge</button><button class="btn" data-act="compose" data-kind="discuss" data-sec="s4" data-quote="${esc((r ? 'Region on ' : 'Step ') + '“' + node.title + '”')}">Discuss</button><button class="btn quiet" data-act="node-clear">Section details</button></div>`
      html += notesHTML(s)
    } else {
      const st = statusOf(s)
      const sug = SUGGEST[s.id]
      html += `<span class="eyebrow">§${s.n} · ${STATUS[st][0]}</span><h3>${esc(s.title)}</h3>
        <div class="bf-block"><div class="bf-block-h"><span class="eyebrow">Reviewers</span></div>
        <ul class="bf-rev-list">${s.reviewers.map(r => `<li>${person(r.who)}<span><b>${esc(r.who)}</b> <span class="muted">${esc(PEOPLE[r.who])}</span><br><span class="bf-st r-${r.status}">${{ reviewed: 'Reviewed', pending: 'Pending', reopened: 'Reopened by an edit' }[r.status]}</span></span>
          <button class="bf-req${r.required ? ' on' : ''}" data-act="rev-req" data-sec="${s.id}" data-who="${r.who}" aria-pressed="${r.required}" title="Toggle required">${r.required ? 'Required' : 'Optional'}</button>
          ${r.status !== 'reviewed' ? (r.who === ME ? `<button class="btn quiet" data-act="review-me" data-sec="${s.id}">Review</button>` : `<button class="btn quiet" data-act="review-sim" data-sec="${s.id}" data-who="${r.who}" title="Prototype only: simulate this reviewer">Simulate</button>`) : ''}
          <button class="btn quiet bf-icon" data-act="rev-remove" data-sec="${s.id}" data-who="${r.who}" aria-label="Remove ${esc(r.who)}">${icon('close')}</button></li>`).join('') || '<li class="muted">No reviewers yet.</li>'}</ul>
        ${sug && !s.reviewers.some(r => r.who === sug) ? `<div class="bf-suggest">${icon('agent')}<span>Agent suggests <b>${sug}</b> (${PEOPLE[sug]}) for this section.</span><button class="btn" data-act="rev-add" data-sec="${s.id}" data-who="${sug}">Add</button></div>` : ''}
        <label class="bf-more">Request more expertise <select data-in="rev-add" data-sec="${s.id}"><option value="">Choose a person…</option>${Object.keys(PEOPLE).filter(p => !s.reviewers.some(r => r.who === p)).map(p => `<option value="${p}">${p} · ${PEOPLE[p]}</option>`).join('')}</select></label>
        <p class="muted bf-small">Everyone can read, comment and suggest changes regardless of assignment.</p></div>
        <div class="bf-block"><span class="eyebrow">Sources</span>${s.sources.map(q => srcChip(q, s.id)).join('') || '<p class="muted">No source passages linked.</p>'}<p class="muted bf-small">Workshop snapshot · 19 Dec, 10:42 · preserved with every published version.</p></div>
        <div class="bf-block"><span class="eyebrow">Discussion</span>${s.discussion.map(d => `<div class="bf-msg">${person(d.who)}<div><b>${esc(d.who)}</b> <span class="muted">${esc(d.at)}</span>${d.quote ? `<blockquote>${esc(d.quote)}</blockquote>` : ''}<p>${esc(d.text)}</p></div></div>`).join('') || '<p class="muted">No discussion yet.</p>'}
        <button class="btn" data-act="compose" data-kind="discuss" data-sec="${s.id}">Add comment</button></div>`
      html += notesHTML(s)
    }
    const hist = L.draft.history.filter(h => h.sec === s.id).slice(-5).reverse()
    html += `<div class="bf-block"><span class="eyebrow">History</span>${hist.map(h => `<p class="bf-hist"><b>${esc(h.who)}</b> ${esc(h.what)} <span class="muted">${esc(h.at)}</span></p>`).join('') || '<p class="muted">No edits since generation.</p>'}</div>`
    el.side.innerHTML = `<div class="bf-side-in">${html}</div>`
    el.wrap.classList.toggle('sheet', !!L.sheet)
  }
  function notesHTML(s) {
    return s.notes.length ? `<div class="bf-block"><span class="eyebrow">Agent findings</span>${s.notes.slice(-3).reverse().map(n => `<p class="bf-note">${icon('agent')}<span>${esc(n.text)} <span class="muted">${esc(n.at)}</span></span></p>`).join('')}</div>` : ''
  }

  // ---------- Modal: publish ----------
  function outstanding() {
    const out = []
    L.draft.sections.forEach(s => s.reviewers.forEach(r => { if (r.required && r.status !== 'reviewed') out.push({ kind: 'review', sec: s.id, text: `${s.title}: ${r.who} (${PEOPLE[r.who]}) review ${r.status === 'reopened' ? 'reopened' : 'pending'}` }) }))
    L.draft.items.forEach(it => { if (itemOpen(it)) out.push({ kind: it.kind, sec: 's8', text: `${it.id}: ${it.title}` }) })
    return out
  }
  function renderModal() {
    if (!L.dialog) { el.modal.hidden = true; el.modal.innerHTML = ''; return }
    el.modal.hidden = false
    const n = pub()
    if (L.dialog === 'publish') {
      const ss = L.draft.sections, out = outstanding()
      const optional = []
      ss.forEach(s => s.reviewers.forEach(r => { if (!r.required && r.status !== 'reviewed') optional.push(`${s.title}: ${r.who}`) }))
      const srcs = new Set(ss.flatMap(s => s.sources)).size, visuals = L.draft.flow.filter(x => x.cap).length
      const written = ss.filter(s => s.text.trim()).length
      const group = (k, label) => { const g = out.filter(o => o.kind === k); return `<div class="bf-pub-g"><div class="bf-pub-gh"><b>${label}</b><span class="bf-chip ${g.length ? (k === 'contradiction' ? 'bad' : 'warn') : 'ok'}">${g.length || 'None'}</span></div>${g.map(o => `<div class="bf-pub-i"><span>${esc(o.text)}</span><button class="btn quiet" data-act="inspect" data-sec="${o.sec}">Inspect</button></div>`).join('')}</div>` }
      el.modal.innerHTML = `<div class="bf-dialog" role="dialog" aria-modal="true" aria-label="Publish Brief v${n + 1}">
        <header><div><span class="eyebrow">Publish</span><h2>Publish Brief v${n + 1}</h2><p class="muted">Publishing records the team’s current understanding as an immutable version. It does not approve execution or change the Plan map.</p></div><button class="btn quiet bf-icon" data-act="modal-close" aria-label="Close">${icon('close')}</button></header>
        <div class="bf-pub-stats"><div><b>${written}/${ss.length}</b><span>sections written</span></div><div><b>${srcs}</b><span>source passages</span></div><div><b>${visuals}</b><span>screenshots</span></div><div><b>${ss.filter(s => statusOf(s) === 'reviewed').length}/${ss.length}</b><span>sections reviewed</span></div></div>
        ${group('review', 'Required reviews outstanding')}${group('question', 'Unresolved questions')}${group('contradiction', 'Contradictions')}
        ${optional.length ? `<p class="muted bf-small">Optional reviews pending: ${optional.map(esc).join('; ')}. These do not block.</p>` : ''}
        ${out.length ? `<label class="bf-ack"><input type="checkbox" data-act="ack"${L.ack ? ' checked' : ''}><span>I acknowledge ${out.length} outstanding item${out.length > 1 ? 's' : ''}. ${out.length > 1 ? 'They' : 'It'} will be preserved with v${n + 1} and carried into planning.</span></label>` : '<p class="bf-ok">' + icon('check') + 'No outstanding items.</p>'}
        <footer><button class="btn" data-act="modal-close">Keep editing</button><button class="btn primary" data-act="publish"${out.length && !L.ack ? ' disabled' : ''}>Publish v${n + 1}</button></footer></div>`
    } else {
      const v = versionDoc(n), out = v?.outstanding || []
      el.modal.innerHTML = `<div class="bf-dialog" role="dialog" aria-modal="true" aria-label="Brief v${n} published">
        <header><div><span class="eyebrow">Published · ${esc(v?.publishedAt || '')}</span><h2>Brief v${n} is published</h2><p class="muted">Edits now accumulate in the v${n + 1} working draft. Review status, sources and the Workshop snapshot are preserved with v${n}.</p></div><button class="btn quiet bf-icon" data-act="modal-close" aria-label="Close">${icon('close')}</button></header>
        ${out.length ? `<div class="bf-carried"><span class="eyebrow">Carried into planning</span><ul>${out.map(o => `<li class="k-${o.kind}">${esc(o.text)}</li>`).join('')}</ul></div>` : ''}
        <h3>Move into the Plan map</h3>
        <div class="bf-plan-opts">
          <div class="bf-plan-opt"><b>Start manually</b><p class="muted">Open an empty map and add outcomes and decisions yourself.</p><button class="btn" data-act="plan-manual">Start manually</button></div>
          <div class="bf-plan-opt"><b>Generate Plan map</b><p class="muted">An agent proposes outcomes, requirements, decisions and open questions, each linked to its Brief section.</p>
            ${L.plan === 'ready' ? '' : L.plan === 'running' ? `<span class="bf-working">${icon('agent')}Generating proposal…</span>` : `<button class="btn primary" data-act="plan-generate">${icon('agent')}Generate</button>${S.connected ? '' : '<p class="muted bf-small">No agent connected. Your request will wait until you connect.</p>'}`}</div>
        </div>
        ${L.plan === 'ready' ? `<div class="bf-proposal"><span class="bf-chip prop">Proposed · not applied</span><h3>Branch: Expired-link fallback (Decision 04)</h3>
          <p>From §8 Q1 and §4. Blocks NC-44 only. Unrelated branches and manual layout stay in place.</p>
          <div class="bf-evidence"><span class="eyebrow">Evidence attached</span>${srcChip('m2', 's8')}${srcChip('p2', 's8')}<span class="bf-src static"><b>Brief</b> §8 Q1 · §4 flow step “Link expired”</span></div>
          <button class="btn primary" data-act="plan-open">${icon('plan')}Open proposed branch in Plan map</button></div>` : ''}
        <p class="muted bf-small">Publishing alone never changes the map or approves work.</p></div>`
    }
    requestAnimationFrame(() => el.modal.querySelector('.bf-dialog button:not([disabled]), .bf-dialog input')?.focus())
  }

  // ---------- Partial refresh helpers ----------
  function refreshSection(id) {
    const a = el.doc.querySelector(`.bf-sec[data-sec="${id}"]`), s = sec(id)
    if (a && s && L.mode === 'draft') a.outerHTML = sectionHTML(s, false)
  }
  function refreshAll() { renderHead(); renderNav(); renderDoc(); renderSide() }
  function select(id, extra = {}) {
    const prev = L.sel.sec
    L.sel = { sec: id, ...extra }
    el.doc.querySelectorAll('.bf-sec.sel').forEach(x => x.classList.remove('sel'))
    el.doc.querySelector(`.bf-sec[data-sec="${id}"]`)?.classList.add('sel')
    el.nav.querySelectorAll('[data-act="jump"]').forEach(b => b.classList.toggle('on', b.dataset.sec === id))
    if (prev !== id || extra.node !== undefined) renderSide()
  }
  function scrollTo(id, smooth = true) {
    const a = el.doc.querySelector(`.bf-sec[data-sec="${id}"]`)
    if (!a) return
    const top = a.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 16
    root.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    a.focus({ preventScroll: true })
  }
  function history(secId, what) { L.draft.history.push({ sec: secId, who: ME, what, at: now() }) }
  function reopen(s, why) {
    const names = []
    s.reviewers.forEach(r => { if (r.status === 'reviewed') { r.status = 'reopened'; names.push(r.who) } })
    s.edited = why + ' at ' + now()
    L.saved = now()
    if (names.length) toast(`Review reopened for ${names.join(', ')} on “${s.title}”. Other sections keep their reviews.`)
    return names
  }

  // ---------- Agents ----------
  function agent(kind, args, title) {
    if (!S.connected) {
      if (!L.pending.some(p => p.kind === kind && JSON.stringify(p.args) === JSON.stringify(args))) L.pending.push({ kind, args, title })
      toast('No agent connected. Request kept; resume it after connecting.')
      renderConn()
      return false
    }
    const h = ctx.job ? ctx.job(title) : null
    if (ctx.job && !h) { L.pending.push({ kind, args, title }); toast('Connection lost. Request kept for retry.'); renderConn(); return false }
    const id = uid('j')
    L.jobs[id] = { kind, args, title, until: Date.now() + 1400 + Math.round(Math.random() * 900), h }
    schedule(id)
    renderConn()
    return true
  }
  function schedule(id) {
    const j = L.jobs[id]
    timers.push(setTimeout(() => finish(id), Math.max(0, j.until - Date.now())))
  }
  function finish(id) {
    const j = L.jobs[id]
    if (!j) return
    delete L.jobs[id]
    j.h?.finish?.()
    const { kind, args } = j
    if (kind === 'ask' || kind === 'challenge') {
      const s = sec(args.sec), c = CANNED[args.sec] || { note: 'No issues found in the linked sources.' }
      if (!s) return
      if (kind === 'challenge' && args.node !== 'n5') {
        s.notes.push({ text: NODE_NOTES[args.node] + ' No revision proposed.', at: now() })
      } else {
        s.notes.push({ text: c.note + (args.quote ? ` (about “${args.quote.slice(0, 60)}”)` : ''), at: now() })
        if (c.to && !s.proposals.some(p => p.status === 'open' && p.to === c.to)) s.proposals.push({ id: uid('p'), from: s.text.includes(c.from) ? c.from : '', to: c.to, node: c.node, by: 'Agent · requested by ' + ME, at: now(), why: 'Grounded in ' + (QUOTES[s.sources.at(-1)]?.[0] === 'mockup' ? 'the prototype' : 'the PRD') + '.', status: 'open' })
      }
      if (L.mode === 'draft') { refreshSection(s.id); if (L.sel.sec === s.id) renderSide() }
      toast(`Agent finished “${s.title}”. ${c.to && kind === 'ask' || args.node === 'n5' ? 'Review the proposed revision.' : 'See findings.'}`)
    } else if (kind === 'explain' || kind === 'effects') {
      L.ai[kind] = true
      if (L.mode === 'compare') renderDoc()
    } else if (kind === 'plan') {
      L.plan = 'ready'
      renderModal()
      toast('Plan map proposal ready for review.')
    }
    renderConn()
  }

  // ---------- Empty state ----------
  function renderEmpty() {
    el.head.innerHTML = `<div class="bf-title"><div class="eyebrow">Workshop · Brief</div><h1>No Brief yet</h1><p class="muted">The Brief is where the team checks the agent’s interpretation before planning.</p></div>`
    el.nav.remove(); el.side.remove()
    el.doc.innerHTML = `<div class="bf-empty">
      <div class="bf-empty-art" aria-hidden="true">${TITLES.map((t, i) => `<span style="--w:${60 + ((i * 37) % 35)}%"><i>${i + 1}</i></span>`).join('')}</div>
      <div><h2>Collect sources first</h2><p>Workshop turns the sources you choose into a first draft with nine sections: summary, problem, outcome, illustrated flows, scope, success criteria, assumptions, open questions and source references.</p>
      <div class="bf-row"><button class="btn primary" data-act="go-workshop">${icon('workshop')}Open Workshop</button><button class="btn" data-act="go-story">${icon('story')}Back to Story</button></div>
      <p class="muted bf-small">${S.connected ? 'An agent is connected and can draft once sources exist.' : 'No agent connected. You can still collect sources manually.'}</p></div></div>`
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]')
      if (b?.dataset.act === 'go-workshop') ctx.go('workshop')
      if (b?.dataset.act === 'go-story') ctx.go('story')
    }, { signal })
  }

  // ---------- Events ----------
  function onClick(e) {
    const b = e.target.closest('[data-act]')
    if (!b || !root.contains(b)) {
      // Click on a section body selects it.
      const art = e.target.closest('.bf-sec[data-sec]:not(.ro):not(.bf-cmp)')
      if (art && L.mode === 'draft' && !e.target.closest('textarea,input,select')) { if (window.getSelection()?.isCollapsed !== false) select(art.dataset.sec) }
      if (e.target === el.modal) { L.dialog = null; renderModal() }
      return
    }
    const a = b.dataset.act, id = b.dataset.sec, s = id && sec(id)
    switch (a) {
      case 'mode': {
        L.mode = b.dataset.mode; if (b.dataset.v) L.view = +b.dataset.v
        L.editing = null; refreshAll(); root.scrollTo({ top: 0 }); break
      }
      case 'jump': if (L.mode === 'draft') select(id); scrollTo(id); break
      case 'nav-toggle': L.navCollapsed = !L.navCollapsed; el.wrap.classList.toggle('nav-min', L.navCollapsed); renderNav(); break
      case 'next-open': {
        const open = counts().open
        if (!open.length) break
        if (L.mode !== 'draft') { L.mode = 'draft'; refreshAll() }
        const i = open.findIndex(x => x.n > (sec(L.sel.sec)?.n || 0))
        const t = open[i < 0 ? 0 : i]
        select(t.id); scrollTo(t.id); break
      }
      case 'add-menu': L.addMenu = !L.addMenu; renderNav(); break
      case 'add-section': {
        const ex = EXTRA.find(x => x[0] === b.dataset.t)
        const ss = L.draft.sections, ns = { id: uid('x'), n: 0, title: ex[0], text: ex[1], sources: ['m2'], reviewers: [{ who: 'Rafi', required: true, status: 'pending' }], discussion: [], proposals: [], notes: [], edited: 'Added by ' + ME + ' at ' + now(), extra: true }
        ss.splice(ss.length - 2, 0, ns); ss.forEach((x, i) => { x.n = i + 1 })
        history(ns.id, 'Added the section'); L.addMenu = false; L.saved = now()
        renderHead(); renderNav(); renderDoc(); select(ns.id); scrollTo(ns.id); toast(`Added “${ex[0]}” to the working draft.`); break
      }
      case 'review-me': case 'review-sim': {
        const who = a === 'review-me' ? ME : b.dataset.who
        const r = s.reviewers.find(x => x.who === who); if (!r) break
        r.status = 'reviewed'; L.draft.history.push({ sec: id, who, what: 'Reviewed the section', at: now() })
        refreshSection(id); renderHead(); renderNav(); renderSide(); toast(`${who} reviewed “${s.title}”.`); break
      }
      case 'reviewers': case 'details': select(id); L.sheet = true; renderSide(); el.side.querySelector('h3')?.focus?.(); break
      case 'sheet-close': L.sheet = false; el.wrap.classList.remove('sheet'); break
      case 'rev-req': { const r = s.reviewers.find(x => x.who === b.dataset.who); r.required = !r.required; refreshSection(id); renderHead(); renderNav(); renderSide(); break }
      case 'rev-remove': s.reviewers = s.reviewers.filter(x => x.who !== b.dataset.who); refreshSection(id); renderHead(); renderNav(); renderSide(); break
      case 'rev-add': addReviewer(s, b.dataset.who); break
      case 'edit': L.editing = id; L.compose = null; refreshSection(id); select(id); el.doc.querySelector(`textarea[data-in="edit"][data-sec="${id}"]`)?.focus(); break
      case 'edit-done': L.editing = null; delete L.dirty[id]; refreshSection(id); renderSide(); break
      case 'compose': {
        L.compose = { sec: id, kind: b.dataset.kind, quote: b.dataset.quote || '', text: '' }
        L.editing = null; refreshSection(id); select(id)
        el.doc.querySelector('.bf-compose textarea')?.focus(); break
      }
      case 'compose-cancel': { const c = L.compose; L.compose = null; if (c) refreshSection(c.sec); break }
      case 'compose-send': {
        const c = L.compose, cs = c && sec(c.sec), text = (c?.text || '').trim()
        if (!cs || !text) { toast('Write something first.'); break }
        if (c.kind === 'suggest') { cs.proposals.push({ id: uid('p'), from: c.quote && cs.text.includes(c.quote) ? c.quote : '', to: text, by: ME + ' (suggestion)', at: now(), status: 'open' }); history(cs.id, 'Suggested a change') }
        else { cs.discussion.push({ who: ME, text, quote: c.quote, at: now() }) }
        L.compose = null; refreshSection(cs.id); renderSide(); toast(c.kind === 'suggest' ? 'Suggestion added for review.' : 'Comment added.'); break
      }
      case 'ask': select(id); if (agent('ask', { sec: id, quote: b.dataset.quote || '' }, `Investigate “${s.title}”`)) refreshSection(id); break
      case 'node': {
        select('s4', { node: b.dataset.node, region: null })
        el.doc.querySelectorAll('.bf-node').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b) })
        L.sheet = true; el.wrap.classList.add('sheet'); break
      }
      case 'node-clear': L.sel = { sec: 's4' }; el.doc.querySelectorAll('.bf-node.sel').forEach(x => x.classList.remove('sel')); renderSide(); break
      case 'region': {
        const img = b.querySelector('img'), r = img.getBoundingClientRect()
        L.sel.region = { x: Math.round((e.clientX - r.left) / r.width * 100), y: Math.round((e.clientY - r.top) / r.height * 100) }
        renderSide(); break
      }
      case 'challenge': {
        const n = L.draft.flow.find(x => x.id === b.dataset.node)
        if (agent('challenge', { sec: 's4', node: n.id }, `Challenge flow step “${n.title}”`)) { refreshSection('s4'); toast('Agent is checking this step against its sources.') }
        break
      }
      case 'prop-modify': L.modify = b.dataset.prop || null; refreshSection(id); break
      case 'prop-accept': {
        const p = s.proposals.find(x => x.id === b.dataset.prop); if (!p) break
        const ta = el.doc.querySelector(`textarea[data-in="modify"][data-prop="${p.id}"]`); if (ta) p.to = ta.value
        s.text = p.from && s.text.includes(p.from) ? s.text.replace(p.from, p.to) : (s.text ? s.text + ' ' : '') + p.to
        if (p.node) { const n5 = L.draft.flow.find(x => x.id === 'n5'); if (n5) Object.assign(n5, { title: p.node, state: 'proposed', note: 'Awaiting Product decision · Q1' }) }
        p.status = 'accepted'; L.modify = null
        history(id, `Accepted ${ta ? 'a modified ' : ''}proposal from ${p.by.split(' ')[0]}`)
        reopen(s, `${ME} accepted a proposal`)
        refreshSection(id); renderHead(); renderNav(); renderSide(); break
      }
      case 'prop-dismiss': { const p = s.proposals.find(x => x.id === b.dataset.prop); p.status = 'dismissed'; history(id, 'Dismissed a proposal'); refreshSection(id); renderSide(); toast('Proposal dismissed. It stays in the history.'); break }
      case 'source': {
        const src = b.dataset.src
        if (ctx.preview) ctx.preview('workshop', src)
        else ctx.go('workshop', src)
        break
      }
      case 'resolve': {
        const it = L.draft.items.find(x => x.id === b.dataset.item); it.resolved = !it.resolved
        history('s8', `${it.resolved ? 'Resolved' : 'Reopened'} ${it.id}`); refreshSection('s8'); renderSide(); break
      }
      case 'to-plan':
        toast(pub() ? 'Opening the expired-link branch with Q1 evidence.' : 'Proposed branch opened in Plan map. Publishing will carry Q1 into planning.')
        ctx.go('plan', 'expiry'); break
      case 'connect': ctx.connect?.(); break
      case 'resume': {
        const list = L.pending.splice(0)
        list.forEach(p => agent(p.kind, p.args, p.title))
        if (L.mode === 'draft') list.forEach(p => p.args?.sec && refreshSection(p.args.sec)); else renderDoc()
        renderModal(); break
      }
      case 'changed-only': L.changedOnly = b.checked; renderDoc(); break
      case 'explain': case 'effects':
        if (agent(a, {}, a === 'explain' ? 'Explain Brief changes' : 'Investigate effects of Brief changes')) renderDoc(); break
      case 'preview': ctx.preview ? ctx.preview(b.dataset.page, b.dataset.id) : ctx.go(b.dataset.page, b.dataset.id); break
      case 'publish-open': L.dialog = 'publish'; L.ack = false; L.editing = null; renderModal(); break
      case 'modal-close': L.dialog = null; renderModal(); break
      case 'ack': L.ack = b.checked; el.modal.querySelector('[data-act="publish"]').disabled = !L.ack; break
      case 'inspect': L.dialog = null; renderModal(); if (L.mode !== 'draft') { L.mode = 'draft'; refreshAll() } select(id); scrollTo(id); break
      case 'publish': {
        const out = outstanding()
        if (out.length && !L.ack) break
        const n = pub() + 1
        L.versions[n] = { ...clone(L.draft), publishedAt: new Date().toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + now(), outstanding: out }
        L.draft.history.push({ sec: 's1', who: ME, what: `Published v${n}${out.length ? ` with ${out.length} acknowledged item${out.length > 1 ? 's' : ''}` : ''}`, at: now() })
        L.dialog = 'published'; L.plan = 'none'
        ctx.update?.({ published: n })
        refreshAll(); renderModal(); toast(`Brief v${n} published.`); break
      }
      case 'plan-manual': L.dialog = null; ctx.go('plan', ''); break
      case 'plan-generate': if (agent('plan', {}, 'Generate Plan map from Brief v' + pub())) { L.plan = 'running'; renderModal() } else renderModal(); break
      case 'plan-open': L.dialog = null; ctx.go('plan', 'expiry'); break
      case 'go-workshop': ctx.go('workshop'); break
    }
  }
  function addReviewer(s, who) {
    if (!who || s.reviewers.some(r => r.who === who)) return
    s.reviewers.push({ who, required: false, status: 'pending' })
    history(s.id, `Requested a review from ${who}`)
    refreshSection(s.id); renderSide(); toast(`${who} (${PEOPLE[who]}) asked to review “${s.title}” as optional.`)
  }
  function onInput(e) {
    const t = e.target, k = t.dataset?.in
    if (k === 'edit') {
      const s = sec(t.dataset.sec); if (!s) return
      s.text = t.value; L.saved = now()
      if (!L.dirty[s.id]) {
        L.dirty[s.id] = true
        history(s.id, 'Edited the text directly')
        const names = reopen(s, `${ME} edited this section`)
        // Patch only the header, nav and progress; keep the textarea and caret intact.
        const art = t.closest('.bf-sec'), chip = art.querySelector('.bf-chip')
        const st = statusOf(s); chip.className = 'bf-chip ' + STATUS[st][1]; chip.textContent = STATUS[st][0]
        art.querySelectorAll('.bf-revs .bf-av').forEach((av, i) => { av.className = `bf-av r-${s.reviewers[i].status}${s.reviewers[i].required ? '' : ' opt'}` })
        if (names.length) art.querySelector('.bf-sec-head').insertAdjacentHTML('afterend', `<div class="bf-banner warn">${icon('back')}<div><b>Review reopened for ${names.map(esc).join(', ')}</b><span>${esc(s.edited)}. Reviews of other sections are unchanged.</span></div></div>`)
        renderHead(); renderNav(); renderSide()
      } else {
        const sv = el.head.querySelector('.bf-saved'); if (sv) sv.textContent = 'Saved ' + L.saved
      }
    } else if (k === 'compose' && L.compose) L.compose.text = t.value
  }
  function onChange(e) {
    const t = e.target
    if (t.dataset?.in === 'rev-add') addReviewer(sec(t.dataset.sec), t.value)
  }

  // Floating toolbar for text selections.
  function onSelect() {
    const selObj = window.getSelection()
    if (!selObj || selObj.isCollapsed || !selObj.rangeCount) return hideFloat()
    const range = selObj.getRangeAt(0)
    const p = (range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement)?.closest('.bf-text[data-sec]')
    if (!p || !root.contains(p) || L.mode !== 'draft') return hideFloat()
    const quote = selObj.toString().trim().slice(0, 400)
    if (!quote) return hideFloat()
    const r = range.getBoundingClientRect(), rr = root.getBoundingClientRect()
    const id = p.dataset.sec
    L.floatSel = { sec: id, quote }
    el.float.innerHTML = `<span class="muted">“${esc(quote.length > 28 ? quote.slice(0, 28) + '…' : quote)}”</span>
      <button data-fl="edit">Edit</button><button data-fl="suggest">Suggest</button><button data-fl="discuss">Discuss</button><button data-fl="ask">${icon('agent')}Ask agent</button><button data-fl="sources">Sources</button>`
    el.float.hidden = false
    const w = el.float.offsetWidth
    el.float.style.left = Math.max(8, Math.min(rr.width - w - 8, r.left - rr.left + r.width / 2 - w / 2)) + 'px'
    el.float.style.top = (r.top - rr.top + root.scrollTop - 46) + 'px'
  }
  function hideFloat() { if (!el.float.hidden) { el.float.hidden = true; el.float.innerHTML = '' } }
  function onFloat(e) {
    const b = e.target.closest('[data-fl]'); if (!b) return
    e.stopPropagation()
    const { sec: id, quote } = L.floatSel || {}; const s = sec(id); if (!s) return
    hideFloat(); window.getSelection()?.removeAllRanges()
    const act = b.dataset.fl
    if (act === 'edit') { L.editing = id; refreshSection(id); select(id); const ta = el.doc.querySelector(`textarea[data-in="edit"][data-sec="${id}"]`); if (ta) { ta.focus(); const i = ta.value.indexOf(quote); if (i >= 0) ta.setSelectionRange(i, i + quote.length) } }
    else if (act === 'suggest' || act === 'discuss') { L.compose = { sec: id, kind: act, quote, text: act === 'suggest' ? quote : '' }; L.editing = null; refreshSection(id); select(id); el.doc.querySelector('.bf-compose textarea')?.focus() }
    else if (act === 'ask') { select(id); if (agent('ask', { sec: id, quote }, `Investigate selection in “${s.title}”`)) refreshSection(id) }
    else if (act === 'sources') { select(id); L.sheet = true; renderSide(); el.wrap.classList.add('sheet'); el.side.querySelector('.bf-src')?.focus() }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (L.dialog) { L.dialog = null; renderModal(); e.stopPropagation(); return }
      if (!el.float.hidden) { hideFloat(); return }
      if (L.compose) { const c = L.compose; L.compose = null; refreshSection(c.sec); return }
      if (L.editing) { const id = L.editing; L.editing = null; refreshSection(id); return }
      if (L.sheet) { L.sheet = false; el.wrap.classList.remove('sheet'); return }
      if (L.sel.node) { L.sel = { sec: L.sel.sec }; el.doc.querySelectorAll('.bf-node.sel').forEach(x => x.classList.remove('sel')); renderSide() }
    }
    if (e.key === 'Tab' && L.dialog) {
      const f = [...el.modal.querySelectorAll('button:not([disabled]),input')]
      if (!f.length) return
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus() }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus() }
    }
  }

  // Scroll spy: only toggles a class on the nav, no re-render.
  let spy = 0
  function onScroll() {
    if (spy) return
    spy = requestAnimationFrame(() => {
      spy = 0
      if (L.mode === 'compare') return
      const top = root.getBoundingClientRect().top + 120
      let cur = null
      for (const a of el.doc.querySelectorAll('.bf-sec[data-sec]')) { if (a.getBoundingClientRect().top <= top) cur = a.dataset.sec; else break }
      if (cur) el.nav.querySelectorAll('[data-act="jump"]').forEach(b => b.classList.toggle('here', b.dataset.sec === cur))
    })
  }
  signal.addEventListener('abort', () => spy && cancelAnimationFrame(spy), { once: true })

  root.addEventListener('click', onClick, { signal })
  root.addEventListener('input', onInput, { signal })
  root.addEventListener('change', onChange, { signal })
  root.addEventListener('keydown', onKey, { signal })
  root.addEventListener('scroll', onScroll, { signal, passive: true })
  root.addEventListener('mouseup', () => setTimeout(onSelect, 0), { signal })
  root.addEventListener('keyup', e => { if (e.shiftKey) onSelect() }, { signal })
  root.addEventListener('mousedown', e => { if (!el.float.contains(e.target)) hideFloat() }, { signal })
  el.float.addEventListener('click', onFloat, { signal })
  // Missing screenshots never hide the narrative.
  root.addEventListener('error', e => {
    const img = e.target
    if (img?.tagName === 'IMG') img.replaceWith(Object.assign(document.createElement('span'), { className: 'bf-missing', textContent: 'Screenshot unavailable' }))
  }, { signal, capture: true })
  // External updates (connection, agreement) patch only what depends on them.
  window.addEventListener('uxchange', () => { renderConn(); if (L.mode === 'draft' && S.agreed && L.editing !== 's8') refreshSection('s8') }, { signal })

  // ---------- Initial render ----------
  refreshAll()
  renderModal()
  for (const id of Object.keys(L.jobs)) schedule(id)
  if (L.focus) {
    const f = L.focus; L.focus = null
    requestAnimationFrame(() => { scrollTo(f, false); el.doc.querySelector(`.bf-item[data-item="${L.sel.item}"]`)?.classList.add('flash') })
  }
}
