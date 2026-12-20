// UX-03 · Brief — annotated document inside Workshop. Case: Agent Board dogfooding itself (see ../CASE.md).
// Owns only this folder. All handlers are delegated on root or bound with ctx.signal.

const PEOPLE = { You: 'Product lead', Theo: 'Engineering', Kai: 'Engineering', Ines: 'Product design', Lena: 'QA and release' }
const TITLES = ['Executive summary', 'Problem and motivation', 'Intended outcome', 'User experience and illustrated flows', 'Scope and exclusions', 'Success criteria', 'Assumptions and uncertainties', 'Open questions and contradictions', 'Source references']
// Passages from the three Workshop sources (CASE.md §4). Finding passages keep code fact / recommendation / unverified apart.
const QUOTES = {
  r1: ['roadmap', 'An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention.'],
  r2: ['roadmap', 'Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state.'],
  b1: ['board', 'The badge reads For you 3 and Needs you lists three rows.'],
  b2: ['board', 'Nothing on screen says whether more items, such as a plan approval, are waiting.'],
  f1: ['finding', 'Code fact: needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8).'],
  f2: ['finding', 'Recommendation: derive the full list once and count each action.'],
  f3: ['finding', 'Unverified: what Product means by “one action”.'],
}
const SRC_LABEL = { r1: 'Roadmap', r2: 'Roadmap', b1: 'Screenshot', b2: 'Screenshot', f1: 'Finding · code fact', f2: 'Finding · recommendation', f3: 'Finding · unverified' }
const SUMMARY = 'People who open the Planning pipeline Epic miss work that needs them, because For you shows at most three items and the badge counts only those. This increment makes For you a complete, grouped list, opens each item where it lives, and makes the badge count a unit we agree on.'
const TEXT_V1 = [
  SUMMARY,
  'needsYou caps its result at three, and the badge shows that capped length. Clicking the badge jumps to the first item. In the walkthrough rehearsal Engineering saw 3 of 15 grouped actions, and a pending plan approval was never shown.',
  'A teammate who opens the Epic finds and acts on every item that needs them without help.',
  'The badge opens For you as a grouped list: Plan review, Questions by task, Task reviews, Suggested dependencies and Changes to your work. Each row opens its object; “Approve the plan” opens the brief at Approvals. Suggested links can be confirmed or rejected inside the list, and a missing approver can be invited from it. The landing preview still shows the first three.',
  'In scope: the full list, open-at-object, the agreed badge unit, inviting a missing approver and second-role verification. Out of scope: notifications outside the board, such as push; read and unread state (see D08); role-based permissions, which wait for M3 / U1; and blocking-only filtering, which depends on M2 T2.1.',
  'On the 15-action fixture, every action is reachable from For you. The badge equals the list total in the agreed unit. A plan approval is never hidden behind questions. Keyboard and phone work.',
  'Older boards load unchanged. Approval permissions are unchanged. The pilot runs with a trusted team until M3 (U7; U1 is still open). One derivation in needs-you.ts serves both the list and the preview.',
  'Items below stay visible until the team resolves them. Publishing records them; it does not resolve them.',
  'Generated from the Workshop snapshot of three sources: the handoff pilot roadmap, the Epic board screenshot and the agent finding. Each section links the passages it relies on.',
]
// Brief v2 working draft (delivery): differences marked (v2) in CASE.md §5.
const TEXT_V2 = TEXT_V1.slice()
TEXT_V2[5] = TEXT_V1[5] + ' The badge matches the list total for 2 roles (product and engineering).'
TEXT_V2[8] = TEXT_V1[8] + ' Regression note: workspace tabs pushed the task map down, so at 40% zoom the controls overlapped the bottom card row. Hotfix #309 targets it; no recorded check yet (the 40% zoom check has no recorded run).'
const SRC_V1 = [['b1', 'f1'], ['f1', 'b2'], ['r1'], ['r1', 'b1'], ['r2'], ['r2'], ['f2'], ['f3', 'r2'], ['r1', 'b1', 'f1']]
const SRC_V2 = SRC_V1.map(a => a.slice())
SRC_V2[5].push('f2'); SRC_V2[8].push('b2')
const REVIEWERS = [[['You', 1, 1], ['Theo', 1, 1]], [['You', 1, 1], ['Theo', 1, 1]], [['You', 1, 1], ['Ines', 0, 1]], [['Ines', 1, 1], ['Kai', 1, 1]], [['You', 1, 1], ['Theo', 1, 1]], [['Lena', 1, 0], ['Theo', 1, 1]], [['Theo', 1, 1], ['Lena', 0, 0]], [['You', 1, 1], ['Theo', 1, 0]], [['Lena', 1, 1]]]
const SUGGEST = { s1: 'Ines', s3: 'Lena', s4: 'Lena', s6: 'Kai', s7: 'Kai' }
const PENDING = 'pending'
const FLOW_V1 = [
  { id: 'n1', title: 'Today: badge stops at For you 3', cap: 'ab-epic-board', edge: '', state: 'ok', src: 'b1' },
  { id: 'n2', title: 'Badge opens the grouped For-you list', cap: PENDING, edge: '', state: 'ok', src: 'f2' },
  { id: 'n3', title: '“Approve the plan” opens the brief at Approvals', cap: PENDING, edge: 'Plan review', state: 'ok', src: 'r1' },
  { id: 'n4', title: 'Confirm or reject a link in the list', cap: PENDING, edge: 'Suggested dependencies', state: 'ok', src: 'r2' },
  { id: 'n5', title: 'Badge counts …', cap: '', edge: 'Badge total', state: 'open', src: 'f3', note: 'Unit undecided · U12' },
]
const ITEMS_V1 = [
  { id: 'U12', kind: 'question', title: 'What does the For-you badge count?', detail: 'Options: each action once (recommended; a task with three open questions adds 3), each row once (matches the current grouping; adds 1), or blocking actions only, which depends on M2 T2.1. You decide; Theo confirms. It blocks OR-4.', by: 'Theo, in a mention: “Does a task with three questions add one or three to your badge?”', src: ['f3', 'r2'], resolved: false },
  { id: 'CT1', kind: 'contradiction', title: 'The grouped list shows rows, while the success criterion says actions.', detail: 'If the unit is not decided, the badge and the list disagree. Deciding U12 resolves this.', by: 'Agent, comparing the finding and the roadmap', src: ['f2', 'r2'], resolved: false },
]
const ITEM_LABEL = { id: 'Q2', kind: 'question', title: 'Should the dashboard button also say “Plan review”?', detail: 'The v2.7.0 workspace tab says “Plan review”, while DashboardPanel.tsx:149 still says “Open brief”.', by: 'Added in the v2 draft', src: ['b1'], resolved: false }
const CANNED = {
  s1: { from: 'makes the badge count a unit we agree on.', to: 'makes the badge count a unit we agree on (U12). Work that does not depend on the unit can proceed.', note: 'The summary matches sections 3 to 8. Naming what can proceed helps planning.' },
  s2: { note: 'Code facts verified in the finding: needs-you.ts:58 sets max ?? 3 and EpicBoard.tsx:138 passes needs.length at 37a00c8.' },
  s3: { note: 'The outcome matches the Epic direction. No contradiction found.' },
  s4: { from: 'The landing preview still shows the first three.', to: 'The landing preview still shows the first three. The badge counts each action once, as recommended for U12; Product still has to decide.', node: 'Badge counts each action once', note: 'The finding recommends counting each action; what Product means by “one action” is still unverified.' },
  s5: { note: 'Scope matches the roadmap. Read and unread state stays out, consistent with D08.' },
  s6: { from: 'The badge equals the list total in the agreed unit.', to: 'The badge equals the list total in the agreed unit (U12), checked on the 15-action fixture.', note: 'This criterion cannot pass until U12 is decided.' },
  s7: { from: 'The pilot runs with a trusted team until M3 (U7; U1 is still open).', to: 'The pilot runs with a trusted team until M3 (U7; U1 is still open; docs/audit/authorization.md recommends option (a)).', note: 'The trusted-team assumption is recorded as U7; U1 is open.' },
  s8: { note: 'U12 and the rows-versus-actions contradiction share one cause. Deciding U12 resolves both.' },
  s9: { note: 'Every section cites at least one passage. Only the agent finding carries verified code facts with line references.' },
}
const NODE_NOTES = {
  n1: 'From the Epic board screenshot: “The badge reads For you 3 and Needs you lists three rows.”',
  n2: 'Supported by the agent finding: “derive the full list once and count each action.” No Agent Board capture of the new list exists yet.',
  n3: 'From the roadmap: an engineer “cannot tell whether a plan approval also needs attention.” Plan review is listed first.',
  n4: 'Suggested links are confirmed or rejected inside the list. No Agent Board capture yet.',
}
const EXTRA = [
  ['Business rules', 'An item stays in For you until it is acted on; opening it does not clear it (D08). The badge opens the full list (D09).'],
  ['Data model', 'needsYou derives every item from the Epic document; the landing preview takes its first three (D07, agreed by Theo · Engineering and You · Product, 18 Dec). No second query is added.'],
  ['Migration strategy', 'Older boards load unchanged. Approval permissions are unchanged.'],
]
// Screenshots in the flow are Agent Board screens with demo data (shared caption rule).
const CAPTION = 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)'
// Empty scenario: the first Brief holds only the new idea and the material imported in Workshop.
// No ids or people from the Delivery case (U12, OR-*, D0x, M3, Theo's mentions) until the team creates them.
const TEXT_EARLY = {
  4: 'In scope: the full list, opening each item where it lives, an agreed badge unit and checking a second role. Out of scope: alerts outside the board and read or unread state.',
  6: 'Older boards load unchanged. Approval permissions are unchanged. One derivation serves both the list and the preview.',
}
const ITEMS_EARLY = [
  { id: 'Q1', kind: 'question', title: 'What does the For-you badge count?', detail: 'Options: each action once (recommended; a task with three open questions adds 3), each row once (matches the current grouping; adds 1), or blocking actions only. Product decides; engineering confirms. Work that depends on the badge count waits on this.', by: 'Agent, from the open-question note in Workshop', src: ['f3', 'r2'], resolved: false },
  { id: 'C1', kind: 'contradiction', title: 'The grouped list shows rows, while the success criterion says actions.', detail: 'If the unit is not decided, the badge and the list disagree. Deciding Q1 resolves this.', by: 'Agent, comparing the finding and the roadmap', src: ['f2', 'r2'], resolved: false },
]
const CANNED_EARLY = {
  s1: { from: 'makes the badge count a unit we agree on.', to: 'makes the badge count a unit we agree on (Q1). Work that does not depend on the unit can proceed.', note: 'The summary matches sections 3 to 8. Naming what can proceed helps planning.' },
  s4: { from: 'The landing preview still shows the first three.', to: 'The landing preview still shows the first three. The badge counts each action once, as recommended for Q1; Product still has to decide.', node: 'Badge counts each action once', note: 'The finding recommends counting each action; what Product means by “one action” is unverified.' },
  s5: { note: 'Scope matches the roadmap. Read and unread state stays out.' },
  s6: { from: 'The badge equals the list total in the agreed unit.', to: 'The badge equals the list total in the agreed unit (Q1), checked on the 15-action fixture.', note: 'This criterion cannot pass until Q1 is decided.' },
  s7: { note: 'The assumptions match the imported material. No contradiction found.' },
  s8: { note: 'Q1 and the rows-versus-actions contradiction share one cause. Deciding Q1 resolves both.' },
}
const EXTRA_EARLY = [
  ['Business rules', 'An item stays in For you until it is acted on; opening it does not clear it. The badge opens the full list.'],
  ['Data model', 'One derivation of the Epic document feeds the list; the landing preview takes its first three. No second query is added.'],
  ['Migration strategy', 'Older boards load unchanged. Approval permissions are unchanged.'],
]
// Section anchors for links from other views: #brief/draft/<anchor>, #brief/v1/<anchor> (s1–s9 also work).
const ANCHORS = { summary: 's1', problem: 's2', outcome: 's3', flows: 's4', flow: 's4', ux: 's4', scope: 's5', criteria: 's6', 'success-criteria': 's6', requirements: 's6', assumptions: 's7', questions: 's8', 'open-questions': 's8', sources: 's9', references: 's9' }
const STATUS = { reviewed: ['Reviewed', 'ok'], pending: ['Review pending', 'wait'], reopened: ['Review reopened', 'warn'] }

const clone = o => JSON.parse(JSON.stringify(o))
const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`
let seq = 0
const uid = p => p + Date.now().toString(36) + (seq++)

// kind: 'blank' | 'fresh' (Workshop just generated v1) | 'planning' (v1 published) | 'delivery' (v2 working draft) | 'v1' (published snapshot)
function buildSections(kind) {
  const blank = kind === 'blank', v2 = kind === 'delivery', fresh = kind === 'fresh'
  return TITLES.map((title, i) => ({
    id: 's' + (i + 1), n: i + 1, title,
    text: blank ? '' : (v2 ? TEXT_V2 : TEXT_V1)[i],
    sources: blank ? [] : (v2 ? SRC_V2 : SRC_V1)[i].slice(),
    reviewers: blank ? [] : REVIEWERS[i].map(([who, req, done]) => ({ who, required: !!req, status: (fresh || !done) ? 'pending' : 'reviewed' })),
    discussion: [], proposals: [], notes: [], edited: '',
  }))
}
function buildDoc(kind, idea = '') {
  if (kind === 'early') {
    const doc = buildDoc('fresh')
    doc.sections.forEach((s, i) => { if (TEXT_EARLY[i]) s.text = TEXT_EARLY[i]; s.reviewers = [{ who: 'You', required: true, status: 'pending' }]; s.discussion = [] })
    if (idea.trim()) doc.sections[0].text = `Idea: ${idea.trim().replace(/([^.!?])$/, '$1.')} ${doc.sections[0].text}`
    doc.items = clone(ITEMS_EARLY)
    doc.flow.forEach(n => { if (n.note) n.note = n.note.replace('U12', 'Q1') })
    doc.history = [{ sec: 's1', who: 'Your agent', what: 'Generated working draft v1 from the Workshop snapshot', at: '' }]
    return doc
  }
  const doc = { sections: buildSections(kind), flow: clone(FLOW_V1), items: clone(ITEMS_V1), history: [] }
  if (kind === 'blank') { doc.flow = []; doc.items = []; return doc }
  if (kind === 'delivery') {
    doc.items.push(clone(ITEM_LABEL))
    // v2 changed §9 (the #309 regression note), so Lena's earlier §9 review is reopened.
    const s9 = doc.sections[8], r = s9.reviewers.find(x => x.who === 'Lena')
    if (r) r.status = 'reopened'
    s9.edited = 'v2 added the #309 regression note'
  }
  if (kind === 'v1') {
    // Published v1 carried three open items: U12, CT1 and Lena's required §6 review. Every other required review was done.
    doc.sections.forEach(x => x.reviewers.forEach(r => { if (r.required && !(x.id === 's6' && r.who === 'Lena')) r.status = 'reviewed' }))
  }
  if (kind !== 'v1') {
    doc.sections[3].discussion.push({ who: 'Ines', text: 'The landing preview keeps three rows. Should it say how many more are waiting?', quote: '', at: '10:48' })
    doc.sections[7].discussion.push({ who: 'Theo', text: 'Does a task with three questions add one or three to your badge? OR-4 waits on this.', quote: '', at: '10:51' })
    doc.history.push({ sec: 's1', who: 'Theo’s agent', what: kind === 'fresh' ? 'Generated the working draft from the Workshop snapshot' : 'Started the working draft from published v1', at: '10:42' })
    if (kind === 'delivery') doc.history.push({ sec: 's9', who: 'Theo’s agent', what: 'Added the #309 regression note in v2; Lena’s review of this section reopened', at: '10:42' })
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
  const D = S.dates || {}
  const EARLY = S.scenario === 'empty'
  // Snapshot time comes from Workshop (state.briefV<n>At, e.g. '19 Dec 10:47' or '10:47'); CASE.md times otherwise.
  const day = String(D.today || '').replace(/^\w+ (\d+ \w+).*$/, '$1')
  const fmtAt = t => /^\d\d:\d\d$/.test(t) && day ? day + ' ' + t : String(t)
  const atOf = v => { const t = S['briefV' + v + 'At']; return t ? fmtAt(t) : '' }
  // Workshop sets briefV1At for v1 and briefDraftAt for the latest generated draft.
  const snapAt = () => atOf(S.briefVersion || 0) || (S.briefVersion >= 2 && S.briefDraftAt ? fmtAt(S.briefDraftAt) : '') || atOf(1) || (S.briefVersion >= 2 ? D.briefDraft : '') || D.now || '19 Dec 10:42'
  const stamp = () => (D.now || '19 Dec 10:42').replace(/\d\d:\d\d$/, '') + now()
  const pub = () => S.published || 0
  const bv = () => S.briefVersion || 0
  // Number the working draft will get when published (rule 2: never hard-coded).
  const draftNo = () => Math.max(bv(), pub() + 1)
  const isNewDraft = () => bv() > pub()
  // The person the app is used as (shell sets state.viewer; 'You' until it does).
  const viewer = () => S.viewer || 'You'
  // Sources the draft was generated from: Workshop's selection (state.briefSources) when present, else every Workshop source.
  const srcCount = () => { const b = S.briefSources; return Array.isArray(b) ? b.length : typeof b === 'number' ? b : (S.sources?.length || 3) }
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  const srcWords = () => { const n = srcCount(); return (WORDS[n] || String(n)) + (n === 1 ? ' source' : ' sources') }
  const key = 'ab:' + S.scenario + ':' + (S.briefVersion > 0 ? 'b' : 'e')
  if (L.key !== key) {
    for (const k of Object.keys(L)) delete L[k]
    const kind = EARLY ? 'early' : S.published > 0 ? (S.briefVersion >= 2 ? 'delivery' : 'planning') : 'fresh'
    Object.assign(L, {
      key, draft: S.briefVersion > 0 ? buildDoc(kind, S.idea || '') : null, bv: kind === 'delivery' ? 2 : 1,
      versions: {}, drafts: {}, pubs: S.published > 0 ? Array.from({ length: S.published }, (_, i) => i + 1) : [], mode: 'draft', view: 0, viewKind: 'pub', cmpBase: null, sel: { sec: 's1' }, navCollapsed: false, changedOnly: true,
      ai: {}, pending: [], jobs: {}, dialog: null, ack: false, plan: 'none', editing: null, dirty: {}, compose: null,
      saved: '', route: null, sheet: false,
    })
  }
  const versionDoc = n => {
    if (L.versions[n] || n < 1) return L.versions[n] || null
    // Seeded snapshot: keeps each section's review state and the items still open when it was published.
    const d = buildDoc(EARLY ? 'early' : 'v1', S.idea || '')
    d.items.forEach(it => { it.openAtPublish = !it.resolved })
    return (L.versions[n] = { ...d, publishedAt: EARLY ? (atOf(n) || snapAt()) : (D.briefPublished || '18 Dec 11:40'), outstanding: outstandingOf(d, it => !it.resolved) })
  }
  if (L.draft && EARLY) L.draft.history.forEach(h => { if (!h.at) h.at = snapAt().replace(/^.* (\d\d:\d\d)$/, '$1') })
  const viewDoc = (k, n) => k === 'draft' ? L.drafts[n] : versionDoc(n)
  const unitText = () => { const u = String(S.expiry || ''); return u ? u[0].toLowerCase() + u.slice(1) : '' }
  const agreedNow = () => !!(S.agreed && S.expiry)
  // Workshop generation bumps state.briefVersion without navigating. Catch up here: keep the previous
  // draft as a read-only, comparable version and regenerate the working draft from the snapshot.
  function syncVersion() {
    if (!L.draft) return false
    let changed = false
    while (L.bv < bv()) {
      if (L.bv > pub()) L.drafts[L.bv] = { ...clone(L.draft), savedAt: stamp() }
      L.bv++
      const d = clone(L.draft)
      // Review progress belongs to one draft: a regenerated draft starts at 0 reviewed.
      d.sections.forEach(s => { s.proposals = s.proposals.filter(p => p.status === 'open'); s.edited = ''; s.reviewers.forEach(r => { r.status = 'pending' }) })
      const s9 = d.sections.find(s => s.id === 's9')
      if (s9) s9.text = s9.text.replace(/snapshot of [a-z0-9]+ sources?:?/, `snapshot of ${srcWords()}${srcCount() === 3 ? ':' : '.'}`).replace(/^(Generated from the Workshop snapshot of [^.:]+\.) .*?(Each section)/, '$1 $2')
      if (agreedNow() && !EARLY) {
        const s6 = d.sections.find(s => s.id === 's6'), from = 'in the agreed unit.'
        if (s6?.text.includes(from)) {
          s6.text = s6.text.replace(from, `counted as ${unitText()} (U12 decision in Plan map).`)
          s6.edited = 'Changed by the U12 decision in Plan map'
          d.history.push({ sec: 's6', who: 'U12 decision in Plan map', what: `Set the unit in this section to ${unitText()}`, at: now() })
        }
      }
      d.history.push({ sec: 's1', who: EARLY ? 'Your agent' : 'Theo’s agent', what: `Generated working draft v${L.bv} from ${srcWords()} in the Workshop snapshot; reviews start again for this draft`, at: now() })
      L.draft = d
      L.cmpBase = null
      changed = true
    }
    if (L.bv > bv()) L.bv = bv()
    return changed
  }
  syncVersion()
  // Published version numbers (a regenerated draft may skip a number, e.g. v1 then v3).
  const pubs = () => { const l = (L.pubs || []).filter(v => v <= pub()); if (pub() && !l.includes(pub())) l.push(pub()); return l.sort((a, b) => b - a) }
  // Every read-only version, newest first: earlier drafts and published versions.
  const allVersions = () => Object.keys(L.drafts).map(Number).filter(v => !pubs().includes(v)).map(n => ({ k: 'draft', n })).concat(pubs().map(n => ({ k: 'pub', n }))).sort((a, b) => b.n - a.n)
  const sec = id => L.draft?.sections.find(s => s.id === id)
  const person = w => `<span class="bf-av" title="${esc(w)} · ${esc(PEOPLE[w] || 'Agent')}">${esc(w[0])}</span>`
  const statusOf = s => {
    const req = s.reviewers.filter(r => r.required)
    if (!s.reviewers.length) return 'pending'
    if (req.some(r => r.status === 'reopened')) return 'reopened'
    if (req.length ? req.some(r => r.status !== 'reviewed') : !s.reviewers.some(r => r.status === 'reviewed')) return 'pending'
    return 'reviewed'
  }
  // U12 closes when the unit is agreed; CT1 only closes when a person confirms it (agreement makes it likely, not resolved).
  const itemOpen = it => !(it.resolved || (it.id === 'U12' && agreedNow()))
  // Actor rule: every record names the person and their role.
  const actor = (w = viewer()) => `${w} · ${PEOPLE[w] || 'Agent'}`
  const runningFor = id => Object.values(L.jobs).some(j => j.args?.sec === id)

  // Route handling: only re-focus when the route changes, so returning keeps scroll and selection.
  const routeKey = ctx.id
  // Anchor → section id: a known alias, s1–s9, or a slugged title such as "success-criteria".
  function sectionFor(a) {
    const k = a.toLowerCase(), slug = t => t.toLowerCase().replace(/[^a-z]+/g, '-')
    if (ANCHORS[k]) return ANCHORS[k]
    if (/^s\d+$/.test(k)) return k
    const i = TITLES.findIndex(t => slug(t) === k)
    return i >= 0 ? 's' + (i + 1) : ''
  }
  if (L.route !== routeKey) {
    L.route = routeKey
    const [rk, anchor] = String(ctx.id || '').split('/')
    const m = /^v(\d+)$/i.exec(rk)
    if (m && pubs().includes(+m[1])) { L.mode = 'version'; L.view = +m[1]; L.viewKind = 'pub' }
    else if (m && L.drafts[+m[1]]) { L.mode = 'version'; L.view = +m[1]; L.viewKind = 'draft' }
    else if (/^compare/i.test(rk) && pubs().length) { L.mode = 'compare'; L.cmpBase = { k: 'pub', n: pubs()[0] } } // Workshop's "what changed" hint
    else if (rk) L.mode = 'draft'
    if (rk === 'count') { L.sel = { sec: 's8', item: EARLY ? 'Q1' : 'U12' }; L.focus = 's8' }
    const target = anchor ? sectionFor(anchor) : ''
    if (target && L.mode !== 'compare') { if (L.mode === 'draft') L.sel = { sec: target }; L.focus = target; L.flashSec = true }
  }

  const pendingHTML = () => '<span class="bf-pending">No Agent Board capture yet</span>'

  // ---------- Skeleton (rendered once) ----------
  root.innerHTML = `<div class="bf${L.navCollapsed ? ' nav-min' : ''}">
    <header class="bf-head"></header>
    <div class="bf-grid"><nav class="bf-nav" aria-label="Brief chapters"></nav><article class="bf-doc" aria-label="Brief"></article><aside class="bf-side" aria-label="Section details"></aside></div>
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
    const c = counts(), n = pub(), dn = draftNo()
    const pct = Math.round(c.reviewed / c.total * 100)
    const reading = L.mode !== 'draft'
    const tab = (on, attrs, label) => `<button role="tab" aria-selected="${on}" ${attrs}>${label}</button>`
    const tabs = [tab(L.mode === 'draft', 'data-act="mode" data-mode="draft"', isNewDraft() ? `Working draft · v${bv()}` : 'Working draft')]
    allVersions().forEach(({ k, n: v }) => tabs.push(tab(L.mode === 'version' && L.viewKind === k && L.view === v, `data-act="mode" data-mode="version" data-k="${k}" data-v="${v}"`, `v${v} · ${k === 'draft' ? 'earlier draft' : 'published'}`)))
    const canCmp = cmpBases().length
    const cmpBtn = `<button class="btn bf-cmp-btn${L.mode === 'compare' ? ' on' : ''}" data-act="mode" data-mode="compare"${canCmp ? '' : ' disabled title="Nothing to compare yet: no published version or earlier draft"'} aria-pressed="${L.mode === 'compare'}">Compare versions</button>${canCmp ? '' : '<span class="ux-reason">Nothing to compare until a version is published</span>'}`
    const out = outstanding(), reviews = out.filter(o => o.kind === 'review').length, items = out.length - reviews
    const reason = out.length ? [reviews ? plural(reviews, 'required review') + ' pending' : '', items ? plural(items, 'open item') : ''].filter(Boolean).join(' · ') : ''
    const status = isNewDraft() ? `Working draft (v${bv()})${n ? ` · Published v${n}` : ' · not published yet'}` : `Published v${n} · edits go into the next draft (v${dn})`
    el.head.innerHTML = `<div class="bf-title">
        <div class="eyebrow">Planning pipeline · Workshop · Brief</div>
        <h1>${esc(EARLY ? (String(S.idea || '').trim().split('\n')[0].trim() || 'New idea') : (S.epic?.increment || 'For you: find and act on every pending item'))}</h1>
        <p class="muted">${status} · generated from ${plural(srcCount(), 'Workshop source')} (snapshot ${esc(snapAt())}) <span class="bf-saved">${L.saved ? 'Saved ' + esc(L.saved) : 'All changes saved'}</span></p>
      </div>
      <div class="bf-head-side">
        <span class="bf-conn"></span>
        <span class="bf-pub-wrap"><button class="btn${out.length ? '' : ' primary'}" data-act="publish-open"${reason ? ` title="${esc(reason)}. You can still publish by acknowledging them."` : ''}>${icon('check')}Publish v${dn}…</button>${reason ? `<span class="bf-pub-why ux-reason">${esc(reason)}</span>` : ''}</span>
      </div>
      <div class="bf-bar">
        <div class="bf-tabs" role="tablist" aria-label="Versions">${tabs.join('')}</div>${cmpBtn}
        ${reading ? '' : `<div class="bf-progress" title="Reviewing acknowledges understanding; it does not approve execution">
          <span><b>${c.reviewed}</b> of ${plural(c.total, 'section')} reviewed${isNewDraft() ? ` in v${bv()}` : ''}</span>
          <span class="bf-meter" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></span>
        </div>
        <button class="btn" data-act="next-open"${c.open.length ? '' : ' disabled title="Every section is reviewed"'}>${icon('down')}Next unresolved${c.open.length ? ` · ${c.open.length}` : ''}</button>`}
      </div>`
    renderConn()
  }
  function renderConn() {
    const box = el.head.querySelector('.bf-conn')
    if (!box) return
    const running = Object.keys(L.jobs).length, waiting = L.pending.length
    box.innerHTML = (S.connected
      ? `<span class="bf-pill ok">${icon('agent')}Agent connected${running ? ` · ${running} working` : ''}</span>`
      : `<span class="ux-offline bf-off">${icon('agent')}<span>Agent offline · manual work available</span><button class="btn primary" data-act="connect">Connect agent</button></span>`)
      + (waiting ? `<span class="bf-pill wait">${plural(waiting, 'request')} waiting</span>${S.connected ? '<button class="btn" data-act="resume">Resume</button>' : ''}` : '')
  }
  // Bases the working draft can be compared with, newest first. The default is the latest published version.
  function cmpBases() { return allVersions() }
  const latestPub = () => cmpBases().find(x => x.k === 'pub')
  // Agent-only controls (rule 4): disabled offline with a reason; manual controls stay enabled.
  const OFF_TITLE = 'Connect your agent to use this'
  const agentAttr = () => S.connected ? '' : ` disabled title="${OFF_TITLE}"`

  // ---------- Chapter navigation ----------
  function renderNav() {
    const doc = (L.mode === 'version' && viewDoc(L.viewKind, L.view)) || L.draft
    el.nav.innerHTML = `<div class="bf-nav-head"><span class="eyebrow">Chapters</span><button class="btn quiet bf-icon" data-act="nav-toggle" aria-label="${L.navCollapsed ? 'Expand' : 'Collapse'} chapters" aria-expanded="${!L.navCollapsed}">${icon(L.navCollapsed ? 'right' : 'left')}</button></div>
      <ol>${doc.sections.map(s => {
        const st = statusOf(s)
        return `<li><button data-act="jump" data-sec="${s.id}" class="st-${st}${s.id === L.sel.sec ? ' on' : ''}" title="${esc(s.title)} · ${STATUS[st][0]}"><span class="bf-dot" aria-hidden="true"></span><span class="bf-n">${s.n}</span><span class="bf-l">${esc(s.title)}</span><span class="sr">${STATUS[st][0]}</span></button></li>`
      }).join('')}</ol>
      ${L.mode === 'draft' ? `<div class="bf-nav-add"><button class="btn quiet" data-act="add-menu">${icon('plus')}<span class="bf-l">Add section</span></button>${L.addMenu ? `<div class="bf-menu">${(EARLY ? EXTRA_EARLY : EXTRA).filter(([t]) => !L.draft.sections.some(s => s.title === t)).map(([t]) => `<button data-act="add-section" data-t="${esc(t)}">${esc(t)}</button>`).join('') || '<span class="muted">All suggested sections added</span>'}</div>` : ''}</div>` : ''}
      <div class="bf-legend"><span class="st-reviewed"><i class="bf-dot"></i>Reviewed</span><span class="st-pending"><i class="bf-dot"></i>Pending</span><span class="st-reopened"><i class="bf-dot"></i>Reopened</span></div>`
  }

  // ---------- Document ----------
  function renderDoc() {
    if (L.mode === 'compare' && cmpBases().length) return renderCompare()
    if (L.mode === 'version' && viewDoc(L.viewKind, L.view)) return renderVersion()
    L.mode = 'draft'
    el.doc.innerHTML = L.draft.sections.map(s => sectionHTML(s, false)).join('')
  }
  function renderVersion() {
    const v = viewDoc(L.viewKind, L.view), isDraft = L.viewKind === 'draft'
    const out = v.outstanding || []
    const head = isDraft
      ? `<b>Earlier draft v${L.view} · read-only</b><span>Kept when Workshop generated v${bv()} (${esc(v.savedAt)}). It was never published; compare it with the working draft to see what the regeneration changed.</span>`
      : `<b>Published v${L.view} · immutable</b><span>Published ${esc(v.publishedAt)}. Sources and the Workshop snapshot are preserved with this version.${out.length ? ` ${plural(out.length, 'outstanding item')} ${out.length > 1 ? 'were' : 'was'} acknowledged and carried into planning.` : ''}</span>`
    el.doc.innerHTML = `<div class="bf-banner info">${icon('brief')}<div>${head}</div><button class="btn" data-act="mode" data-mode="draft">Open working draft</button><button class="btn" data-act="mode" data-mode="compare" data-k="${L.viewKind}" data-v="${L.view}">Compare with working draft</button></div>
      ${out.length ? `<div class="bf-carried"><span class="eyebrow">Outstanding at publication</span><ul>${out.map(o => `<li class="k-${o.kind}">${esc(o.text)}</li>`).join('')}</ul></div>` : ''}
      ${v.sections.map(s => sectionHTML(s, true, v)).join('')}`
  }

  function sectionHTML(s, ro, doc = L.draft) {
    const st = statusOf(s)
    const sel = !ro && L.sel.sec === s.id
    const reopened = !ro && s.reviewers.filter(r => r.status === 'reopened')
    const editing = !ro && L.editing === s.id
    const isMine = !ro && s.reviewers.find(r => r.who === viewer() && r.status !== 'reviewed')
    let body = editing
      ? `<div class="bf-edit"><textarea data-in="edit" data-sec="${s.id}" rows="5" aria-label="Edit ${esc(s.title)}">${esc(s.text)}</textarea><div class="bf-edit-bar"><span class="muted">Editing directly as ${viewer()} · saved continuously</span><button class="btn primary" data-act="edit-done" data-sec="${s.id}">Done</button></div></div>`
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
        ${(() => { const avs = s.reviewers.map(r => `<span class="bf-av r-${r.status}${r.required ? '' : ' opt'}" title="${esc(r.who)} · ${esc(PEOPLE[r.who])} · ${r.required ? 'required' : 'optional'} · ${r.status}">${esc(r.who[0])}</span>`).join('')
          return `<span class="bf-chip ${STATUS[st][1]}">${ro ? (L.viewKind === 'pub' ? 'At publication: ' : 'In this draft: ') : ''}${STATUS[st][0]}</span>${ro ? `<span class="bf-revs ro" aria-label="Reviewers of ${esc(s.title)} in this version: ${esc(s.reviewers.map(r => `${r.who} ${r.status}`).join(', ') || 'none')}">${avs}</span>` : `<button class="bf-revs" data-act="reviewers" data-sec="${s.id}" aria-label="Reviewers for ${esc(s.title)}">${avs || '<span class="muted">Assign</span>'}</button>`}` })()}
      </header>
      ${reopened && reopened.length ? `<div class="bf-banner warn">${icon('back')}<div><b>Review reopened for ${reopened.map(r => esc(r.who)).join(', ')}</b><span>${esc(s.edited || 'Content changed')}. Reviews of other sections are unchanged.</span></div></div>` : ''}
      ${body}${srcs}${working}${props}${compose}
      ${ro ? '' : `<footer class="bf-acts">
        ${isMine ? `<button class="btn primary" data-act="review-me" data-sec="${s.id}">${icon('check')}Mark reviewed</button>` : `<span class="bf-reviewed-note muted">${st === 'reviewed' ? icon('check') + 'Reviewed' : ''}</span>`}
        <button class="btn" data-act="edit" data-sec="${s.id}">Edit</button>
        <button class="btn" data-act="compose" data-kind="suggest" data-sec="${s.id}">Suggest</button>
        <button class="btn" data-act="compose" data-kind="discuss" data-sec="${s.id}">Discuss${s.discussion.length ? ` · ${s.discussion.length}` : ''}</button>
        <button class="btn" data-act="ask" data-sec="${s.id}"${agentAttr()}>${icon('agent')}Ask agent</button>
        <button class="btn quiet" data-act="details" data-sec="${s.id}">Details</button>
        ${s.edited ? `<span class="bf-attr muted">${esc(s.edited)}</span>` : ''}
      </footer>`}
    </article>`
  }
  function srcChip(q, secId) {
    const [src, text] = QUOTES[q] || ['', q]
    const t = S.sources?.find(x => x.id === src)?.title || src
    return `<button class="bf-src" data-act="source" data-src="${src}" data-sec="${secId || ''}" title="${esc(t)}"><b>${SRC_LABEL[q] || 'Source'}</b> “${esc(text)}”</button>`
  }
  // U12 agreement (rule 1) overrides the undecided flow step everywhere it is shown.
  const effNode = n => n.id === 'n5' && agreedNow() ? { ...n, title: `Badge counts ${unitText()}`, state: 'agreed', note: `Agreed: ${unitText()} (You + Theo)` } : n
  function flowHTML(doc, ro) {
    const node = n0 => {
      const n = effNode(n0)
      const sel = !ro && L.sel.node === n.id
      const inner = n.cap === PENDING ? pendingHTML()
        : n.cap ? `<img src="${cap(n.cap)}" alt="${esc(n.title)} screenshot" loading="lazy">`
        : `<span class="bf-blank" aria-hidden="true">${n.state === 'open' ? '?' : icon('brief')}</span>`
      const tag = n.state === 'open' ? '<span class="bf-chip warn">Undecided</span>' : n.state === 'proposed' ? '<span class="bf-chip prop">Proposed</span>' : n.state === 'agreed' ? '<span class="bf-chip ok">Agreed</span>' : ''
      return `<button class="bf-node s-${n.state}${sel ? ' sel' : ''}" data-act="${ro ? 'noop' : 'node'}" data-node="${n.id}" aria-pressed="${sel}">
        ${n.edge ? `<span class="bf-edge">${esc(n.edge)}</span>` : ''}<span class="bf-shot">${inner}</span><span class="bf-node-t">${esc(n.title)}</span>${n.note ? `<span class="bf-node-n">${esc(n.note)}</span>` : ''}${tag}</button>`
    }
    const head = doc.flow.filter(n => !n.edge), branches = doc.flow.filter(n => n.edge)
    return `<figure class="bf-flow" aria-label="Illustrated flow">
      <div class="bf-flow-row">${head.map(node).join('<span class="bf-arrow" aria-hidden="true"></span>')}<span class="bf-arrow" aria-hidden="true"></span><div class="bf-branches">${branches.map(node).join('')}</div></div>
      <figcaption class="muted">${ro ? 'Flow at publication.' : 'Select a step to inspect its source, mark a screenshot region or challenge it.'} Screenshots: ${CAPTION}. Steps without an Agent Board capture say so.${agreedNow() ? ` <span class="bf-agreed-inline">${icon('check')}U12 agreed: ${esc(unitText())} (You + Theo). <button class="bf-link" data-act="to-plan">Open the decision in Plan map →</button></span>` : ''}</figcaption></figure>`
  }
  function itemsHTML(doc, ro) {
    if (!doc.items.length) return '<p class="muted bf-none">No open questions or contradictions were recorded.</p>'
    return `<div class="bf-items">${doc.items.map(it => {
      // A published version shows what was open at publication, not today's state.
      const open = ro ? (it.openAtPublish ?? !it.resolved) : itemOpen(it)
      const agreed = ro ? (it.id === 'U12' && !open) : agreedNow()
      const unit = ro ? (it.resolvedBy ? `<p class="bf-agreed">${icon('check')}Resolved by ${esc(it.resolvedBy)} at ${esc(it.resolvedAt)}</p>` : '')
        : it.resolvedBy && !open ? `<p class="bf-agreed">${icon('check')}Resolved by ${esc(it.resolvedBy)} at ${esc(it.resolvedAt)}</p>`
        : it.id === 'U12' && S.expiry
        ? (S.agreed ? `<p class="bf-agreed">${icon('check')}Agreed: ${esc(unitText())} (You + Theo) <button class="bf-link" data-act="to-plan">Open the decision in Plan map →</button></p>` : `<p class="bf-proposed">Proposed in Plan map: ${esc(S.expiry)} · awaiting Theo’s confirmation</p>`)
        : it.id === 'CT1' && agreed && open ? `<p class="bf-likely">Likely resolved by U12 · confirm: the badge and the list should both count ${esc(unitText())}. Check, then resolve it.</p>`
        : it.id === 'Q2' && S.labelReviewed ? `<p class="bf-agreed">${icon('check')}Label change classified as expected (#302). Follow-up: rename the dashboard button.</p>` : ''
      return `<div class="bf-item k-${it.kind}${open ? '' : ' done'}${!ro && L.sel.item === it.id ? ' sel' : ''}" data-item="${it.id}">
        <div class="bf-item-h"><span class="bf-chip ${open ? (it.kind === 'question' ? 'warn' : 'bad') : 'ok'}">${it.id} · ${it.kind === 'question' ? 'Open question' : 'Contradiction'}${open ? '' : ' · resolved'}</span>${it.id === 'U12' ? (agreed ? '<span class="bf-pin ok">OR-4 can start</span>' : '<span class="bf-pin">Pinned · blocks OR-4</span>') : ''}<span class="muted">${esc(it.by)}</span></div>
        <h3>${esc(it.title)}</h3><p>${esc(agreed && it.id === 'U12' ? it.detail.replace('It blocks OR-4.', 'It no longer blocks OR-4.') : it.detail)}</p>
        ${unit}
        <div class="bf-item-src">${it.src.map(q => srcChip(q, 's8')).join('')}</div>
        ${ro ? '' : `<div class="bf-item-acts">
          ${it.id === 'U12' ? `${pub() ? `<button class="btn" data-act="to-plan">${icon('plan')}Open U12 in Plan map</button>` : `<button class="btn" data-act="to-plan" disabled title="Available after publishing">${icon('plan')}Propose Plan map branch</button><span class="ux-reason">Available after publishing</span>`}<button class="btn quiet" data-act="preview" data-page="tasks" data-id="OR-4">${icon('right')}OR-4</button>` : ''}
          ${it.id === 'Q2' ? `<button class="btn" data-act="preview" data-page="features" data-id="plan-review-label">${icon('right')}Inspect label change</button>` : ''}
          <button class="btn" data-act="compose" data-kind="discuss" data-sec="s8" data-quote="${esc(it.id + ': ' + it.title)}">Discuss</button>
          ${it.kind === 'contradiction' ? `<button class="btn${it.id === 'CT1' && agreed && open ? '' : ' quiet'}" data-act="resolve" data-item="${it.id}">${open ? (it.id === 'CT1' && agreed ? 'Confirm resolved' : 'Mark resolved') : 'Reopen'}</button>` : ''}
          ${open && it.id === 'U12' ? '<span class="muted">Carried into planning when published</span>' : ''}</div>`}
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
      <div class="bf-edit-bar"><span class="muted">${suggest ? 'Suggestion' : 'Comment'} as ${viewer()} · anyone can ${suggest ? 'suggest' : 'comment'} regardless of assignment</span><button class="btn quiet" data-act="compose-cancel">Cancel</button><button class="btn primary" data-act="compose-send">${suggest ? 'Suggest change' : 'Comment'}</button></div></div>`
  }

  // ---------- Compare ----------
  // Longest-common-subsequence diff over tokens: [['=', x] | ['-', x] | ['+', x]].
  function lcsOps(A, B) {
    const n = A.length, m = B.length, d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = A[i] === B[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1])
    const ops = []
    let i = 0, j = 0
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { ops.push(['=', A[i]]); i++; j++ }
      else if (j < m && (i >= n || d[i][j + 1] >= d[i + 1][j])) ops.push(['+', B[j++]])
      else ops.push(['-', A[i++]])
    }
    return ops
  }
  // Word-level diff of one sentence; `changed` counts changed words so callers can fall back to whole sentences.
  function wordDiff(a, b) {
    const ops = lcsOps(a.split(/(\s+)/), b.split(/(\s+)/))
    const changed = ops.filter(([o, t]) => o !== '=' && t.trim()).length
    const html = ops.map(([o, t]) => o === '=' ? esc(t) : o === '+' ? `<ins>${esc(t)}</ins>` : `<del>${esc(t)}</del>`).join('').replace(/<\/ins><ins>/g, '').replace(/<\/del><del>/g, '')
    return { html, changed, words: Math.max(a.split(/\s+/).length, b.split(/\s+/).length) }
  }
  const sentences = t => (t.match(/[^.!?]+(?:[.!?]+(?=\s|$)["”’)]*|$)/g) || [t]).map(x => x.trim()).filter(Boolean)
  // Sentence-level diff: removed sentences struck through on their own line, added ones highlighted on their own line.
  // A sentence that changes by only a few words keeps an inline word diff.
  function textDiff(a, b) {
    const ops = lcsOps(sentences(a), sentences(b)), out = []
    let same = [], dels = [], adds = []
    const flushSame = () => { if (same.length) out.push(`<p class="bf-sd same">${esc(same.join(' '))}</p>`); same = [] }
    const flushRun = () => {
      const k = Math.min(dels.length, adds.length)
      for (let i = 0; i < Math.max(dels.length, adds.length); i++) {
        const w = i < k ? wordDiff(dels[i], adds[i]) : null
        if (w && w.changed <= 6 && w.changed <= w.words * 0.35) out.push(`<p class="bf-sd chg"><span class="bf-sd-k">Changed</span>${w.html}</p>`)
        else {
          if (i < dels.length) out.push(`<p class="bf-sd del"><span class="bf-sd-k">Removed</span><del>${esc(dels[i])}</del></p>`)
          if (i < adds.length) out.push(`<p class="bf-sd add"><span class="bf-sd-k">Added</span><ins>${esc(adds[i])}</ins></p>`)
        }
      }
      dels = []; adds = []
    }
    for (const [o, t] of ops) {
      if (o === '=') { flushRun(); same.push(t) } else { flushSame(); (o === '-' ? dels : adds).push(t) }
    }
    flushRun(); flushSame()
    return out.join('')
  }
  function renderCompare() {
    const bases = cmpBases()
    if (!L.cmpBase || !bases.some(x => x.k === L.cmpBase.k && x.n === L.cmpBase.n)) L.cmpBase = latestPub() || bases[0]
    const { k: bk, n } = L.cmpBase, base = viewDoc(bk, n), cur = L.draft
    const baseLabel = bk === 'draft' ? `Earlier draft v${n}` : `Published v${n}`
    const rows = [], stats = { changed: 0, added: 0, removed: 0, src: 0, nodes: 0, items: 0 }
    const ids = [...new Set([...base.sections.map(s => s.title), ...cur.sections.map(s => s.title)])]
    for (const title of ids) {
      const a = base.sections.find(s => s.title === title), b = cur.sections.find(s => s.title === title)
      const parts = []
      let kind = 'same'
      if (!a) { kind = 'added'; stats.added++ } else if (!b) { kind = 'removed'; stats.removed++ }
      const at = a?.text || '', bt = b?.text || ''
      if (at !== bt) parts.push(`<div class="bf-cmp-text">${textDiff(at, bt)}</div>`)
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
    const diff = stats.changed + stats.added + stats.removed
    const curLabel = isNewDraft() ? `working draft v${bv()}` : 'working draft', lp = latestPub()
    el.doc.innerHTML = `<div class="bf-cmp-head">
        <div><label class="bf-cmp-base"><span>Compare ${esc(curLabel.replace('working draft v', 'working draft (v').replace(/(\d+)$/, '$1)'))} with:</span><select data-in="cmp-base" aria-label="Compare the working draft with">${bases.map(x => `<option value="${x.k}:${x.n}"${x.k === bk && x.n === n ? ' selected' : ''}>${x.k === 'draft' ? `Earlier draft v${x.n}` : `Published v${x.n}`}</option>`).join('')}</select></label>
        <h2>${diff ? `${plural(diff, 'section')} ${diff === 1 ? 'differs' : 'differ'}` : `No differences: ${esc(baseLabel)} and the ${esc(curLabel)} are identical`}</h2>
        ${!diff && lp && (lp.k !== bk || lp.n !== n) ? `<p><button class="btn primary" data-act="mode" data-mode="compare" data-k="pub" data-v="${lp.n}">Compare with Published v${lp.n}</button></p>` : ''}
        <p class="muted">${stats.changed} changed · ${stats.added} added · ${stats.removed} removed · ${plural(stats.src, 'source reference')} · ${plural(stats.nodes, 'diagram step')} · ${plural(stats.items, 'question')}. Compared on this device; no agent needed.</p></div>
        <label class="bf-toggle"><input type="checkbox" data-act="changed-only"${L.changedOnly ? ' checked' : ''}> Changed sections only</label>
      </div>
      <div class="bf-ai">
        <div class="bf-ai-h">${icon('agent')}<b>Agent explanation</b>${S.connected ? '' : '<span class="muted">Connect your agent to explain changes and investigate effects. The comparison works without one.</span>'}</div>
        <div class="bf-ai-acts"><button class="btn" data-act="explain"${ai.explain ? ' disabled title="Already explained"' : agentAttr()}>Explain what changed and why</button><button class="btn" data-act="effects"${ai.effects ? ' disabled title="Already investigated"' : agentAttr()}>Investigate effects on plan, tasks and features</button>${S.connected ? '' : '<button class="btn primary" data-act="connect">Connect agent</button>'}${running ? '<span class="bf-working">Working…</span>' : ''}</div>
        ${ai.explain && EARLY ? `<p class="bf-ai-text">${diff ? `Workshop regenerated the draft from ${esc(srcWords())}. The changed wording is shown below; scope is unchanged since ${esc(baseLabel)}.` : `Nothing changed since ${esc(baseLabel)}.`} Q1 is still open.</p>` : ''}
        ${ai.explain && !EARLY ? `<p class="bf-ai-text">${bk === 'draft' ? (diff ? `Workshop regenerated the draft from the same snapshot. ${agreedNow() ? `§6 now names the agreed unit (${esc(unitText())}); its reviews reopened.` : 'Only regenerated wording changed.'}` : `Regenerating changed nothing since earlier draft v${n}.`) : diff ? `The draft adds a second-role criterion, the question whether the dashboard button should also say “Plan review”, and a regression note: workspace tabs pushed the task map down until hotfix #309. The criterion follows OR-6; the question follows the “Open brief” to “Plan review” label change. Scope is unchanged since v${n}. ${agreedNow() ? `U12 is agreed: ${esc(unitText())} (You + Theo).` : 'U12 is still open.'}` : `Nothing changed since v${n}. ${agreedNow() ? `U12 is agreed: ${esc(unitText())} (You + Theo).` : 'U12 is still open.'}`}</p>` : ''}
        ${ai.effects ? `<ul class="bf-findings">${(EARLY ? [
          ['', '', 'Q1 · What does the For-you badge count?', 'The success criteria need the agreed unit. Planning carries Q1 as an open question until Product decides.'],
        ] : [
          ['plan', 'count', 'U12 · What does the For-you badge count?', agreedNow() ? `The two-role criterion uses the agreed unit (${unitText()}) for each role. OR-4 can start.` : 'The two-role criterion needs the agreed unit for each role. It still blocks OR-4.'],
          ['tasks', 'OR-6', 'OR-6 · Second role sees only its actions', 'The new criterion matches its check, which has no recorded run yet.'],
          ['features', 'plan-review-label', '“Plan review” label', 'The dashboard button question links to this visual change.'],
        ]).map(([p, id, t, d]) => `<li><span class="bf-chip prop">Finding for review</span><div><b>${esc(t)}</b><span>${esc(d)}</span></div>${p ? `<button class="btn quiet" data-act="preview" data-page="${p}" data-id="${id}">${icon('right')}Preview</button>` : ''}</li>`).join('')}</ul><p class="muted">Potential effects are findings for review, not changes. Nothing in the plan was modified.</p>` : ''}
      </div>${rows.join('') || '<p class="muted">No differences.</p>'}`
  }

  // ---------- Side panel ----------
  function renderSide() {
    if (L.mode !== 'draft') {
      el.side.innerHTML = L.mode === 'compare'
        ? `<div class="bf-side-in"><span class="eyebrow">Comparison</span><h3>${L.cmpBase?.k === 'draft' ? `Earlier draft v${L.cmpBase.n}` : `Published v${L.cmpBase?.n || pub()}`} and the working draft</h3><p class="muted">Text, diagrams, questions and source references are compared locally. Published versions stay immutable.</p><button class="btn" data-act="mode" data-mode="draft">Open working draft</button></div>`
        : `<div class="bf-side-in"><span class="eyebrow">${L.viewKind === 'draft' ? 'Earlier draft' : 'Published version'}</span><h3>v${L.view} is read-only</h3><p class="muted">Edits go into the working draft until the next publication.</p></div>`
      return
    }
    const s = sec(L.sel.sec) || L.draft.sections[0]
    const node = L.sel.node && L.draft.flow.find(n => n.id === L.sel.node) && effNode(L.draft.flow.find(n => n.id === L.sel.node))
    let html = `<button class="btn quiet bf-icon bf-sheet-close" data-act="sheet-close" aria-label="Close details">${icon('close')}</button>`
    if (node) {
      const r = L.sel.region
      html += `<span class="eyebrow">§4 · Flow step</span><h3>${esc(node.title)}</h3>
        ${node.cap === PENDING ? `<div class="bf-region-pending">${pendingHTML()}</div>` : node.cap ? `<div class="bf-region" data-act="region" title="Click to mark a region"><img src="${cap(node.cap)}" alt="${esc(node.title)} screenshot">${r ? `<span class="bf-mark" style="left:${r.x}%;top:${r.y}%"></span>` : ''}</div><p class="muted bf-small">${r ? 'Region marked. Discuss it or ask an agent about it.' : 'Click the screenshot to mark a region.'} ${CAPTION}.</p>` : ''}
        <div class="bf-block"><span class="eyebrow">Source</span>${srcChip(node.src, 's4')}<p class="bf-small">${esc(node.state === 'agreed' ? `Agreed: ${unitText()} (You + Theo) in U12.` : NODE_NOTES[node.id] || 'Raised from the agent finding. No Agent Board capture yet.')}</p>${node.state === 'agreed' ? '<button class="bf-link" data-act="to-plan">Open the decision in Plan map →</button>' : ''}</div>
        <div class="bf-row"><button class="btn" data-act="challenge" data-node="${node.id}"${agentAttr()}>${icon('agent')}Challenge</button><button class="btn" data-act="compose" data-kind="discuss" data-sec="s4" data-quote="${esc((r ? 'Region on ' : 'Step ') + '“' + node.title + '”')}">Discuss</button><button class="btn quiet" data-act="node-clear">Section details</button></div>`
      html += notesHTML(s)
    } else {
      const st = statusOf(s)
      const sug = SUGGEST[s.id]
      html += `<span class="eyebrow">§${s.n} · ${STATUS[st][0]}</span><h3>${esc(s.title)}</h3>
        <div class="bf-block"><div class="bf-block-h"><span class="eyebrow">Reviewers</span></div>
        <ul class="bf-rev-list">${s.reviewers.map(r => `<li>${person(r.who)}<span class="bf-rev-who"><b>${esc(r.who)}</b><span class="muted">${esc(PEOPLE[r.who])}</span><span class="bf-st r-${r.status}">${{ reviewed: 'Reviewed', pending: 'Pending', reopened: 'Reopened by an edit' }[r.status]}</span></span>
          <button class="bf-req${r.required ? ' on' : ''}" data-act="rev-req" data-sec="${s.id}" data-who="${r.who}" aria-pressed="${r.required}" title="Toggle required">${r.required ? 'Required' : 'Optional'}</button>
          ${r.status !== 'reviewed' && r.who === viewer() ? `<button class="btn quiet" data-act="review-me" data-sec="${s.id}">Review</button>` : ''}
          <button class="btn quiet bf-icon" data-act="rev-remove" data-sec="${s.id}" data-who="${r.who}" aria-label="Remove ${esc(r.who)}">${icon('close')}</button></li>`).join('') || '<li class="muted">No reviewers yet.</li>'}</ul>
        ${sug && !s.reviewers.some(r => r.who === sug) ? `<div class="bf-suggest">${icon('agent')}<span>Agent suggests <b>${sug}</b> (${PEOPLE[sug]}) for this section.</span><button class="btn" data-act="rev-add" data-sec="${s.id}" data-who="${sug}">Add</button></div>` : ''}
        <label class="bf-more">Request more expertise <select data-in="rev-add" data-sec="${s.id}"><option value="">Choose a person…</option>${Object.keys(PEOPLE).filter(p => !s.reviewers.some(r => r.who === p)).map(p => `<option value="${p}">${p} · ${PEOPLE[p]}</option>`).join('')}</select></label>
        <p class="muted bf-small">Everyone can read, comment and suggest changes regardless of assignment.</p></div>
        ${protoHTML(s)}
        <div class="bf-block"><span class="eyebrow">Sources</span>${s.sources.map(q => srcChip(q, s.id)).join('') || '<p class="muted">No source passages linked.</p>'}<p class="muted bf-small">Workshop snapshot · ${esc(snapAt())} · preserved with every published version.</p></div>
        <div class="bf-block"><span class="eyebrow">Discussion</span>${s.discussion.map(d => `<div class="bf-msg">${person(d.who)}<div><b>${esc(d.who)}</b> <span class="muted">${esc(d.at)}</span>${d.quote ? `<blockquote>${esc(d.quote)}</blockquote>` : ''}<p>${esc(d.text)}</p></div></div>`).join('') || '<p class="muted">No discussion yet.</p>'}
        <button class="btn" data-act="compose" data-kind="discuss" data-sec="${s.id}">Add comment</button></div>`
      html += notesHTML(s)
    }
    const hist = L.draft.history.filter(h => h.sec === s.id).slice(-5).reverse()
    html += `<div class="bf-block"><span class="eyebrow">History</span>${hist.map(h => `<p class="bf-hist"><b>${esc(h.who)}</b> ${esc(h.what)} <span class="muted">${esc(h.at)}</span></p>`).join('') || '<p class="muted">No edits since generation.</p>'}</div>`
    el.side.innerHTML = `<div class="bf-side-in">${html}</div>`
    el.wrap.classList.toggle('sheet', !!L.sheet)
  }
  // Prototype-only controls live in a muted disclosure, away from product actions.
  function protoHTML(s) {
    const others = s.reviewers.filter(r => r.who !== viewer() && r.status !== 'reviewed')
    if (!others.length) return ''
    return `<details class="bf-proto"><summary>Prototype</summary><p class="muted bf-small">Simulate a teammate’s review to see how status changes.</p>${others.map(r => `<button class="btn quiet" data-act="review-sim" data-sec="${s.id}" data-who="${r.who}">Simulate review by ${esc(r.who)}</button>`).join('')}</details>`
  }
  function notesHTML(s) {
    return s.notes.length ? `<div class="bf-block"><span class="eyebrow">Agent findings</span>${s.notes.slice(-3).reverse().map(n => `<p class="bf-note">${icon('agent')}<span>${esc(n.text)} <span class="muted">${esc(n.at)}</span></span></p>`).join('')}</div>` : ''
  }

  // ---------- Modal: publish ----------
  function outstandingOf(doc, isOpen) {
    const out = []
    doc.sections.forEach(s => s.reviewers.forEach(r => { if (r.required && r.status !== 'reviewed') out.push({ kind: 'review', sec: s.id, text: `${s.title}: ${r.who} (${PEOPLE[r.who]}) review ${r.status === 'reopened' ? 'reopened' : 'pending'}` }) }))
    doc.items.forEach(it => { if (isOpen(it)) out.push({ kind: it.kind, sec: 's8', text: `${it.id}: ${it.title}` }) })
    return out
  }
  function outstanding() { return outstandingOf(L.draft, itemOpen) }
  // Shared fact for the shell's For you: {Name: [section numbers still to review]} (pending or reopened, required or optional).
  function reviewsMap() {
    const m = {}
    Object.keys(PEOPLE).forEach(p => { m[p] = [] })
    L.draft?.sections.forEach(s => s.reviewers.forEach(r => { if (r.status !== 'reviewed') (m[r.who] ||= []).push(s.n) }))
    return m
  }
  let lastReviews = null
  function writeReviews() {
    const m = reviewsMap(), j = JSON.stringify(m)
    if (j === lastReviews && JSON.stringify(S.briefReviews || null) === j) return
    lastReviews = j
    if (JSON.stringify(S.briefReviews || null) !== j) ctx.update?.({ briefReviews: m })
  }
  function renderModal() {
    if (!L.dialog) { el.modal.hidden = true; el.modal.innerHTML = ''; return }
    el.modal.hidden = false
    const n = pub(), dn = draftNo()
    if (L.dialog === 'publish') {
      const ss = L.draft.sections, out = outstanding()
      const optional = []
      ss.forEach(s => s.reviewers.forEach(r => { if (!r.required && r.status !== 'reviewed') optional.push(`${s.title}: ${r.who}`) }))
      const srcs = new Set(ss.flatMap(s => s.sources)).size, visuals = L.draft.flow.filter(x => x.cap).length
      const written = ss.filter(s => s.text.trim()).length
      const group = (k, label) => { const g = out.filter(o => o.kind === k); return `<div class="bf-pub-g"><div class="bf-pub-gh"><b>${label}</b><span class="bf-chip ${g.length ? (k === 'contradiction' ? 'bad' : 'warn') : 'ok'}">${g.length || 'None'}</span></div>${g.map(o => `<div class="bf-pub-i"><span>${esc(o.text)}</span><button class="btn quiet" data-act="inspect" data-sec="${o.sec}">Inspect</button></div>`).join('')}</div>` }
      el.modal.innerHTML = `<div class="bf-dialog" role="dialog" aria-modal="true" aria-label="Publish Brief v${dn}">
        <header><div><span class="eyebrow">Publish</span><h2>Publish Brief v${dn}</h2><p class="muted">Publishing records the team’s current understanding as an immutable version. It does not approve execution or change the Plan map.</p></div><button class="btn quiet bf-icon" data-act="modal-close" aria-label="Close">${icon('close')}</button></header>
        <div class="bf-pub-stats"><div><b>${written}/${ss.length}</b><span>sections written</span></div><div><b>${srcs}</b><span>source passages</span></div><div><b>${visuals}</b><span>screenshots</span></div><div><b>${ss.filter(s => statusOf(s) === 'reviewed').length}/${ss.length}</b><span>sections reviewed</span></div></div>
        ${group('review', 'Required reviews outstanding')}${group('question', 'Unresolved questions')}${group('contradiction', 'Contradictions')}
        ${(L.draft.revChanges || []).length ? `<div class="bf-pub-g"><div class="bf-pub-gh"><b>Reviewer changes in this draft</b><span class="bf-chip warn">${L.draft.revChanges.length}</span></div>${L.draft.revChanges.map(c => `<div class="bf-pub-i"><span>${esc(c.text)} <span class="muted">· ${esc(c.who)}, ${esc(c.at)}</span></span><button class="btn quiet" data-act="inspect" data-sec="${c.sec}">Inspect</button></div>`).join('')}</div>` : ''}
        ${optional.length ? `<p class="muted bf-small">Optional reviews pending: ${optional.map(esc).join('; ')}. These do not block.</p>` : ''}
        ${out.length ? `<label class="bf-ack"><input type="checkbox" data-act="ack"${L.ack ? ' checked' : ''}><span>I acknowledge ${out.length} outstanding item${out.length > 1 ? 's' : ''}. ${out.length > 1 ? 'They' : 'It'} will be preserved with v${dn} and carried into planning.</span></label>` : '<p class="bf-ok">' + icon('check') + 'No outstanding items.</p>'}
        <footer>${out.length ? `<span class="ux-reason bf-pub-reason"${L.ack ? ' hidden' : ''}>Acknowledge the outstanding items to publish.</span>` : ''}<button class="btn" data-act="modal-close">Keep editing</button><button class="btn primary" data-act="publish"${out.length && !L.ack ? ' disabled title="Acknowledge the outstanding items first"' : ''}>Publish v${dn}</button></footer></div>`
    } else {
      const v = versionDoc(n), out = v?.outstanding || []
      el.modal.innerHTML = `<div class="bf-dialog" role="dialog" aria-modal="true" aria-label="Brief v${n} published">
        <header><div><span class="eyebrow">Published · ${esc(v?.publishedAt || '')}</span><h2>Brief v${n} is published</h2><p class="muted">Edits now accumulate in the next working draft (v${n + 1}). Review status, sources and the Workshop snapshot are preserved with v${n}.</p></div><button class="btn quiet bf-icon" data-act="modal-close" aria-label="Close">${icon('close')}</button></header>
        ${out.length ? `<div class="bf-carried"><span class="eyebrow">Carried into planning</span><ul>${out.map(o => `<li class="k-${o.kind}">${esc(o.text)}</li>`).join('')}</ul></div>` : ''}
        <h3>Move into the Plan map</h3>
        <div class="bf-plan-opts">
          <div class="bf-plan-opt"><b>Start manually</b><p class="muted">Open an empty map and add outcomes and decisions yourself.</p><button class="btn" data-act="plan-manual">Start manually</button></div>
          <div class="bf-plan-opt"><b>Generate Plan map</b><p class="muted">An agent proposes outcomes, requirements, decisions and open questions, each linked to its Brief section.</p>
            ${L.plan === 'ready' ? '' : L.plan === 'running' ? `<span class="bf-working">${icon('agent')}Generating proposal…</span>` : S.connected ? `<button class="btn primary" data-act="plan-generate">${icon('agent')}Generate</button>` : `<div class="bf-row"><button class="btn" data-act="plan-generate"${agentAttr()}>${icon('agent')}Generate</button><button class="btn primary" data-act="connect">Connect agent</button></div><p class="ux-reason">Connect your agent to use this. Starting manually works without one.</p>`}</div>
        </div>
        ${L.plan === 'ready' ? `<div class="bf-proposal"><span class="bf-chip prop">Proposed · not applied</span><h3>Branch: Trust the number · ${EARLY ? 'Q1' : 'U12'}</h3>
          <p>${EARLY ? 'From §8 Q1, §6 and §4. Q1 stays open in planning; work that does not depend on the badge unit can start.' : `From §8 U12, §6 and §4. ${agreedNow() ? `U12 is agreed: ${esc(unitText())} (You + Theo), so OR-4 can start.` : 'Blocks OR-4 only; OR-1, OR-2, OR-3 and OR-5 stay available.'}`} Unrelated branches and manual layout stay in place.</p>
          <div class="bf-evidence"><span class="eyebrow">Evidence attached</span>${srcChip('f3', 's8')}${srcChip('r2', 's8')}<span class="bf-src static"><b>Brief</b> §8 ${EARLY ? 'Q1' : 'U12'} · §4 flow step “Badge total”</span></div>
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
  // Height covered by sticky bars: the header on wide screens, the chapter strip on phones.
  const stickyH = e => window.getComputedStyle(e).position === 'sticky' ? e.offsetHeight : 0
  const headH = () => stickyH(el.head) + (window.getComputedStyle(el.head).position === 'sticky' ? 0 : stickyH(el.nav))
  function scrollTo(id, smooth = true) {
    spyLock = Date.now() + 700
    const a = el.doc.querySelector(`.bf-sec[data-sec="${id}"]`)
    if (!a) return
    const top = a.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 16 - headH()
    root.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    a.focus({ preventScroll: true })
  }
  function history(secId, what) { L.draft.history.push({ sec: secId, who: actor(), what, at: now() }) }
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
      const s = sec(args.sec)
      let c = (EARLY ? CANNED_EARLY[args.sec] : null) || CANNED[args.sec] || { note: 'No issues found in the linked sources.' }
      if (agreedNow() && (args.sec === 's4' || args.sec === 's6')) c = args.sec === 's4'
        ? { ...c, to: `The landing preview still shows the first three. The badge counts ${unitText()}, as agreed in U12 (You + Theo).`, node: '', note: `Matches U12, agreed: ${unitText()} (You + Theo).` }
        : { ...c, note: `This criterion can now be checked: U12 is agreed (${unitText()}).` }
      if (!s) return
      if (kind === 'challenge' && args.node !== 'n5') {
        s.notes.push({ text: NODE_NOTES[args.node] + ' No revision proposed.', at: now() })
      } else {
        s.notes.push({ text: c.note + (args.quote ? ` (about “${args.quote.slice(0, 60)}”)` : ''), at: now() })
        if (c.to && !s.proposals.some(p => p.status === 'open' && p.to === c.to)) s.proposals.push({ id: uid('p'), from: s.text.includes(c.from) ? c.from : '', to: c.to, node: c.node, by: 'Agent · requested by ' + viewer(), at: now(), why: 'Grounded in ' + ({ roadmap: 'the roadmap', board: 'the Epic board screenshot', finding: 'the agent finding' }[QUOTES[s.sources.at(-1)]?.[0]] || 'the sources') + '.', status: 'open' })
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
    el.head.innerHTML = `<div class="bf-title"><div class="eyebrow">Planning pipeline · Workshop · Brief</div><h1>No Brief yet</h1><p class="muted">Start the Planning pipeline Epic from an idea or your own sources.</p></div>`
    el.nav.remove(); el.side.remove()
    el.doc.innerHTML = `<div class="bf-empty">
      <div class="bf-empty-art" aria-hidden="true">${TITLES.map((t, i) => `<span style="--w:${60 + ((i * 37) % 35)}%"><i>${i + 1}</i></span>`).join('')}</div>
      <div><h2>Collect sources first</h2><p>Workshop turns the sources you choose, such as the handoff pilot roadmap or an Epic board screenshot, into a first draft with nine sections: summary, problem, outcome, illustrated flows, scope, success criteria, assumptions, open questions and source references.</p>
      <div class="bf-row"><button class="btn primary" data-act="go-workshop">${icon('workshop')}Open Workshop</button></div>
      <p class="muted bf-small">${S.connected ? 'Agent connected. It can draft once sources exist.' : 'Agent offline · manual work available. You can still collect sources.'}</p></div></div>`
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
        L.mode = b.dataset.mode
        if (L.mode === 'version') { L.view = +b.dataset.v; L.viewKind = b.dataset.k || 'pub' }
        else if (L.mode === 'compare' && b.dataset.v) L.cmpBase = { k: b.dataset.k || 'pub', n: +b.dataset.v }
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
        const ex = (EARLY ? EXTRA_EARLY : EXTRA).find(x => x[0] === b.dataset.t)
        const ss = L.draft.sections, ns = { id: uid('x'), n: 0, title: ex[0], text: ex[1], sources: ['f2'], reviewers: [{ who: EARLY ? viewer() : 'Theo', required: true, status: 'pending' }], discussion: [], proposals: [], notes: [], edited: 'Added by ' + actor() + ' at ' + now(), extra: true }
        ss.splice(ss.length - 2, 0, ns); ss.forEach((x, i) => { x.n = i + 1 })
        history(ns.id, 'Added the section'); L.addMenu = false; L.saved = now()
        renderHead(); renderNav(); renderDoc(); select(ns.id); scrollTo(ns.id); toast(`Added “${ex[0]}” to the working draft.`); break
      }
      case 'review-me': case 'review-sim': {
        const who = a === 'review-me' ? viewer() : b.dataset.who
        const r = s.reviewers.find(x => x.who === who); if (!r) break
        r.status = 'reviewed'; L.draft.history.push({ sec: id, who: a === 'review-me' ? actor() : `${actor(who)} (simulated by ${viewer()})`, what: 'Reviewed the section', at: now() })
        refreshSection(id); renderHead(); renderNav(); renderSide(); toast(`${who} reviewed “${s.title}”.`); break
      }
      case 'reviewers': case 'details': select(id); L.sheet = true; renderSide(); el.side.querySelector('h3')?.focus?.(); break
      case 'sheet-close': L.sheet = false; el.wrap.classList.remove('sheet'); break
      case 'rev-req': {
        const r = s.reviewers.find(x => x.who === b.dataset.who); if (!r) break
        r.required = !r.required
        revChange(s, r.required ? `Made the review by ${actor(r.who)} required` : `Made the review by ${actor(r.who)} optional (was required) · No reason given`)
        refreshSection(id); renderHead(); renderNav(); renderSide(); break
      }
      case 'rev-remove': {
        const r = s.reviewers.find(x => x.who === b.dataset.who); if (!r) break
        s.reviewers = s.reviewers.filter(x => x !== r)
        revChange(s, `Removed ${actor(r.who)} as ${r.required ? 'a required' : 'an optional'} reviewer${r.status === 'reviewed' ? ' (had reviewed)' : ''} · No reason given`)
        refreshSection(id); renderHead(); renderNav(); renderSide(); break
      }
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
        if (c.kind === 'suggest') { cs.proposals.push({ id: uid('p'), from: c.quote && cs.text.includes(c.quote) ? c.quote : '', to: text, by: viewer() + ' (suggestion)', at: now(), status: 'open' }); history(cs.id, 'Suggested a change') }
        else { cs.discussion.push({ who: viewer(), text, quote: c.quote, at: now() }) }
        L.compose = null; refreshSection(cs.id); renderSide(); toast(c.kind === 'suggest' ? 'Suggestion added for review.' : 'Comment added.'); break
      }
      case 'ask': if (!S.connected) break; select(id); if (agent('ask', { sec: id, quote: b.dataset.quote || '' }, `Investigate “${s.title}”`)) refreshSection(id); break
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
        if (!S.connected) break
        const n = L.draft.flow.find(x => x.id === b.dataset.node)
        if (agent('challenge', { sec: 's4', node: n.id }, `Challenge flow step “${n.title}”`)) { refreshSection('s4'); toast('Agent is checking this step against its sources.') }
        break
      }
      case 'prop-modify': L.modify = b.dataset.prop || null; refreshSection(id); break
      case 'prop-accept': {
        const p = s.proposals.find(x => x.id === b.dataset.prop); if (!p) break
        const ta = el.doc.querySelector(`textarea[data-in="modify"][data-prop="${p.id}"]`); if (ta) p.to = ta.value
        s.text = p.from && s.text.includes(p.from) ? s.text.replace(p.from, p.to) : (s.text ? s.text + ' ' : '') + p.to
        if (p.node) { const n5 = L.draft.flow.find(x => x.id === 'n5'); if (n5) Object.assign(n5, { title: p.node, state: 'proposed', note: `Awaiting your decision · ${EARLY ? 'Q1' : 'U12'}` }) }
        p.status = 'accepted'; L.modify = null
        history(id, `Accepted ${ta ? 'a modified ' : ''}proposal from ${p.by.split(' ')[0]}`)
        reopen(s, `${actor()} accepted a proposal`)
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
        if (it.resolved) { it.resolvedBy = actor(); it.resolvedAt = now() } else { delete it.resolvedBy; delete it.resolvedAt }
        history('s8', `${it.resolved ? 'Resolved' : 'Reopened'} ${it.id}${it.resolved && it.id === 'CT1' && agreedNow() ? ' after checking it against U12' : ''}`); refreshSection('s8'); renderHead(); renderSide(); break
      }
      case 'to-plan':
        if (!pub()) break
        toast('Opening U12 in Plan map with its Brief evidence.')
        ctx.go('plan', 'count'); break
      case 'connect': ctx.connect?.(); break
      case 'resume': {
        const list = L.pending.splice(0)
        list.forEach(p => agent(p.kind, p.args, p.title))
        if (L.mode === 'draft') list.forEach(p => p.args?.sec && refreshSection(p.args.sec)); else renderDoc()
        renderModal(); break
      }
      case 'changed-only': L.changedOnly = b.checked; renderDoc(); break
      case 'explain': case 'effects':
        if (!S.connected) break
        if (agent(a, {}, a === 'explain' ? 'Explain Brief changes' : 'Investigate effects of Brief changes')) renderDoc(); break
      case 'preview': ctx.preview ? ctx.preview(b.dataset.page, b.dataset.id) : ctx.go(b.dataset.page, b.dataset.id); break
      case 'publish-open': L.dialog = 'publish'; L.ack = false; L.editing = null; renderModal(); break
      case 'modal-close': L.dialog = null; renderModal(); break
      case 'ack': {
        L.ack = b.checked
        const pb = el.modal.querySelector('[data-act="publish"]'); pb.disabled = !L.ack; if (L.ack) pb.removeAttribute('title'); else pb.title = 'Acknowledge the outstanding items first'
        const why = el.modal.querySelector('.bf-pub-reason'); if (why) why.hidden = L.ack
        break
      }
      case 'inspect': L.dialog = null; renderModal(); if (L.mode !== 'draft') { L.mode = 'draft'; refreshAll() } select(id); scrollTo(id); break
      case 'publish': {
        const out = outstanding()
        if (out.length && !L.ack) break
        const n = draftNo()
        const snap = clone(L.draft); snap.items.forEach(it => { it.openAtPublish = itemOpen(it) })
        L.versions[n] = { ...snap, publishedAt: stamp(), outstanding: out }
        L.draft.revChanges = []
        delete L.drafts[n]
        L.pubs = [...pubs(), n]; L.bv = n; L.cmpBase = null
        L.draft.history.push({ sec: 's1', who: actor(), what: `Published v${n}${out.length ? ` with ${out.length} acknowledged item${out.length > 1 ? 's' : ''}` : ''}`, at: now() })
        L.dialog = 'published'; L.plan = 'none'
        lastReviews = JSON.stringify(reviewsMap())
        ctx.update?.({ published: n, briefVersion: n, briefReviews: reviewsMap() })
        refreshAll(); renderModal(); toast(`Brief v${n} published.`); break
      }
      case 'plan-manual': L.dialog = null; ctx.go('plan', ''); break
      case 'plan-generate': if (!S.connected) break; if (agent('plan', {}, 'Generate Plan map from Brief v' + pub())) { L.plan = 'running'; renderModal() } else renderModal(); break
      case 'plan-open': L.dialog = null; ctx.go('plan', 'count'); break
      case 'go-workshop': ctx.go('workshop'); break
    }
  }
  // Reviewer changes are recorded in history and listed in the publish dialog until the next publication.
  function revChange(s, what) {
    history(s.id, what)
    ;(L.draft.revChanges ||= []).push({ sec: s.id, text: `${s.title}: ${what}`, who: actor(), at: now() })
    L.saved = now()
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
        const names = reopen(s, `${actor()} edited this section`)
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
    if (t.dataset?.in === 'cmp-base') { const [k, n] = t.value.split(':'); L.cmpBase = { k, n: +n }; L.ai = {}; renderDoc(); renderSide() }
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
      <button data-fl="edit">Edit</button><button data-fl="suggest">Suggest</button><button data-fl="discuss">Discuss</button><button data-fl="ask"${agentAttr()}>${icon('agent')}Ask agent</button><button data-fl="sources">Sources</button>`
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
    else if (act === 'ask') { if (!S.connected) return; select(id); if (agent('ask', { sec: id, quote }, `Investigate selection in “${s.title}”`)) refreshSection(id) }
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
  let spy = 0, spyLock = 0
  function onScroll() {
    if (spy || Date.now() < spyLock || L.mode !== 'draft' || L.editing || L.compose) return
    spy = requestAnimationFrame(() => {
      spy = 0
      if (L.mode === 'compare') return
      const top = root.getBoundingClientRect().top + headH() + 140
      let cur = null
      for (const a of el.doc.querySelectorAll('.bf-sec[data-sec]')) { if (a.getBoundingClientRect().top <= top) cur = a.dataset.sec; else break }
      if (cur && cur !== L.sel.sec) select(cur)
    })
  }
  signal.addEventListener('abort', () => spy && cancelAnimationFrame(spy), { once: true })

  root.addEventListener('click', onClick, { signal })
  // Focus rule: an action that re-renders puts focus back on the same control, or on the opened panel's heading.
  const FOCUS_KEYS = ['act', 'mode', 'k', 'v', 'sec', 'who', 'item', 'prop', 'node', 'kind', 'page', 'id', 't', 'fl']
  root.addEventListener('click', e => {
    const b = e.target.closest?.('[data-act],[data-fl]')
    if (!b) return
    const key = FOCUS_KEYS.filter(k => b.dataset[k] != null).map(k => `[data-${k}="${String(b.dataset[k]).replace(/["\\]/g, '\\$&')}"]`).join('')
    requestAnimationFrame(() => {
      const a = document.activeElement
      if (a && a !== document.body && a.isConnected) return
      const t = root.querySelector(key + ':not([disabled])') || el.modal.querySelector('.bf-dialog h2') || (el.wrap.classList.contains('sheet') && el.side.querySelector('h3,h2')) || el.doc.querySelector('.bf-sec.sel h2, .bf-cmp-head h2')
      if (!t) return
      if (!t.matches('button,a,input,select,textarea,[tabindex]')) t.tabIndex = -1
      t.focus({ preventScroll: true })
    })
  }, { signal })
  root.addEventListener('input', onInput, { signal })
  root.addEventListener('change', onChange, { signal })
  // Any review or reviewer change (review, simulate, required/optional, remove, add, edits that reopen) updates briefReviews.
  for (const t of ['click', 'input', 'change']) root.addEventListener(t, () => writeReviews(), { signal })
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
  // Connection and agreement change which controls are enabled, so those (rare) changes refresh once.
  let seen = { c: !!S.connected, a: agreedNow(), u: S.expiry, w: viewer(), n: srcCount() }
  window.addEventListener('uxchange', e => {
    const keys = Object.keys(e.detail || {})
    if (keys.length && keys.every(k => k === 'briefReviews')) return
    const next = { c: !!S.connected, a: agreedNow(), u: S.expiry, w: viewer(), n: srcCount() }
    const regen = syncVersion()
    if (regen || next.c !== seen.c || next.a !== seen.a || next.u !== seen.u || next.w !== seen.w || next.n !== seen.n) { seen = next; if (!L.editing && !L.compose) { refreshAll(); renderModal() } else renderHead() }
    else renderHead()
    writeReviews()
  }, { signal })

  // Sticky header height feeds the side panel's sticky offset.
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => el.wrap.style.setProperty('--headh', window.getComputedStyle(el.head).position === 'sticky' ? el.head.offsetHeight + 'px' : '0px'))
    ro.observe(el.head)
    signal.addEventListener('abort', () => ro.disconnect(), { once: true })
  }

  // ---------- Initial render ----------
  refreshAll()
  renderModal()
  writeReviews()
  for (const id of Object.keys(L.jobs)) schedule(id)
  if (L.focus) {
    const f = L.focus; L.focus = null
    const sec = L.flashSec; L.flashSec = false
    requestAnimationFrame(() => {
      scrollTo(f, false)
      if (sec) el.doc.querySelector(`.bf-sec[data-sec="${f}"]`)?.classList.add('flash')
      else el.doc.querySelector(`.bf-item[data-item="${L.sel.item}"]`)?.classList.add('flash')
    })
  }
}
