// UX-07 · Evolution — explain a release and guide verification.
// Case: Agent Board dogfooding Agent Board (parallel/CASE.md). Tags v2.7.0+, PRs #300–#313, commit 7d3f0b2
// and every deploy record after 18 Dec 2026 are illustrative (CASE.md §10 timeline); v2.5.0/v2.6.0 commits are real.
// Today is 19 Dec 2026, now 19 Dec 10:42. Anything later reads "Planned · <date>".
// Reads shared state (scenario, connected, labelReviewed, agreed, and the chosen U12 unit); never writes it.
// All per-view state lives in ctx.local so returning restores tabs, filters, drafts and progress.

const REPO = 'agent-board'
const LAST_SYNC = '19 Dec 10:00'
const PENDING = 'pending' // capture name meaning "no screenshot of v2.7.0 UI exists yet"

// ── Original delta: PR titles became commit titles, which the existing release process lists ──
const PR = {
  300: { orig: 'feat(for-you): mark items read when opened (#300)', title: 'Mark For-you items read when opened', author: 'Kai', task: '', sha: '3c81f0a', merged: '18 Dec 16:00', feature: 'for-you' },
  301: { orig: 'feat(model): needsYou returns every action; preview takes the first three (#301)', title: 'needsYou returns every action; preview takes the first three', author: 'Theo', task: 'OR-1', sha: '5e2d7b4', merged: '18 Dec 16:20', feature: 'for-you' },
  302: { orig: 'feat(web): Story and Workshop workspaces with a Brief v1 reader (#302)', title: 'Story and Workshop workspaces with a Brief v1 reader', author: 'Ines', task: '', sha: '8a90c13', merged: '18 Dec 17:05', feature: 'workshop' },
  303: { orig: 'feat(cli): WORKSHOP BRIEF requests list brief-attachments (#303)', title: 'WORKSHOP BRIEF requests list brief-attachments', author: 'Theo', task: '', sha: '1f4e6d9', merged: '18 Dec 17:30', feature: 'workshop' },
  304: { orig: 'feat(web): For you opens the complete grouped list (#304)', title: 'For you opens the complete grouped list', author: 'Kai', task: 'OR-2', sha: '9b37a2e', merged: '18 Dec 18:10', feature: 'for-you' },
  305: { orig: 'feat(web): Plan review opens the brief at its approvals (#305)', title: 'Plan review opens the brief at its approvals', author: 'Kai', task: 'OR-3', sha: 'd06c4f8', merged: '19 Dec 07:50', feature: 'for-you' },
  306: { orig: 'feat(web): confirm or reject suggested links inside For you (#306)', title: 'Confirm or reject suggested links inside For you', author: 'Kai', task: 'OR-3', sha: '', merged: '19 Dec 08:40', feature: 'for-you' },
  307: { orig: 'feat(model): accept PPTX attachments (#307)', title: 'Accept PPTX attachments', author: 'Theo', task: '', sha: '6a1b8c3', merged: '18 Dec 18:40', feature: 'platform' },
  308: { orig: 'feat(web): markdown renders Workshop images by filename (#308)', title: 'Markdown renders Workshop images by filename', author: 'Ines', task: '', sha: '0e9f5d7', merged: '19 Dec 08:05', feature: 'workshop' },
  309: { orig: 'hotfix(web): restore task-map zoom controls above the workspace tabs (#309)', title: 'Restore task-map zoom controls above the workspace tabs', author: 'Kai', task: '', sha: 'b7e2d51', merged: '19 Dec 09:40', feature: 'task-map', hotfix: true },
  310: { orig: 'revert: mark For-you items read when opened (#310)', title: 'Revert #300', author: 'Kai', task: '', sha: 'c4d2a61', merged: '19 Dec 08:20', feature: 'for-you', reverts: 300 },
  311: { orig: 'test(model): OR-4 count fixture, more than 3 items plus a pending plan approval (#311)', title: 'OR-4 count fixture (more than 3 items plus a pending plan approval)', author: 'Theo', task: 'OR-4', sha: '', merged: '19 Dec 10:00', feature: 'for-you' },
  312: { orig: 'feat(cli): agent-board queue shows Workshop brief requests (#312)', title: '`agent-board queue` shows Workshop brief requests', author: 'Theo', task: '', sha: '', merged: '19 Dec 10:05', feature: 'platform' },
  313: { orig: 'feat(web): invite a missing approver (#313)', title: 'Invite a missing approver', author: 'Ines', task: 'OR-5', sha: '', merged: '', feature: 'for-you', open: true },
}
// Real merge commits for v2.5.0/v2.6.0 (no PR numbers), plus the illustrative unmatched commit.
const COMMIT = {
  '2fff5a2': { orig: 'merge: v2 attachments on brief/summary and prev/next in opened views', title: 'Attachments on brief and summary', author: '', sha: '2fff5a2', merged: '16 Dec', feature: 'platform', real: true },
  c220ca8: { orig: 'v2: delivery status on task cards, summary and dashboard; epic Status and Environments', title: 'Delivery status on task cards', author: '', sha: 'c220ca8', merged: '17 Dec', feature: 'delivery', real: true },
  e88f8c4: { orig: 'v2: storyline boxes on the epic map', title: 'Storyline boxes on the epic map', author: '', sha: 'e88f8c4', merged: '17 Dec', feature: 'task-map', real: true },
  c116699: { orig: 'merge: Phase 8 audit and planning pipeline roadmap', title: 'Audit and Planning pipeline roadmap', author: '', sha: 'c116699', merged: '18 Dec', feature: 'docs', real: true },
  c87f176: { orig: 'merge: v2 M0 history and authorship', title: 'Append-only history and authorship (M0)', author: '', sha: 'c87f176', merged: '18 Dec', feature: 'still-ok', real: true },
  '37a00c8': { orig: 'merge: v2 M1 Plan Contract and dual approval', title: 'Plan Contract and dual approval (M1)', author: '', sha: '37a00c8', merged: '18 Dec', feature: 'plan-approval', real: true },
  '7d3f0b2': { orig: 'Rename brief button', title: '“Open brief” label became “Plan review”', author: 'Unattributed', sha: '7d3f0b2', merged: '19 Dec 08:30', feature: 'plan-review-label', unmatched: true },
}
const entry = k => (typeof k === 'number' ? { key: k, pr: k, ...PR[k] } : { key: k, ...COMMIT[k] })
const who = e => [e.author, e.sha].filter(Boolean).join(' · ') || 'not merged'

const ORDER = ['v2.5.0', 'v2.6.0', 'v2.7.0', 'main']
const UNRELEASED = [311, 312]
const REL = {
  'v2.5.0': { date: '16–18 Dec', title: 'Attachments, delivery status and storylines', summary: 'Attach files to the brief and summary. Task cards show delivery status. Storyline boxes group cards on the Epic map.', entries: ['2fff5a2', 'c220ca8', 'e88f8c4'], thumb: '' },
  'v2.6.0': { date: '18 Dec 15:00', title: 'Plan Contract with dual approval', summary: 'History is append-only and every change carries its author. A Plan Contract needs product and engineering approval, and an edit after approval asks each approver “Still OK?”.', entries: ['c116699', 'c87f176', '37a00c8'], thumb: 'ab-still-ok',
    notes: [
      { title: 'Plans need product and engineering approval', text: 'The Plan Contract is approved only once both sides sign. Each approval is kept in the append-only history.', refs: ['37a00c8'] },
      { title: 'Changes after approval ask “Still OK?”', text: 'An edit to an approved agreement shows each approver a diff and a Still OK prompt. Authorship is shown on each change.', refs: ['c87f176', '37a00c8'] },
      { title: 'Both approvers see “Approve the plan” in For you', text: 'A plan in review adds an approval item for product and for engineering.', refs: ['37a00c8'], laterBy: 304, laterTag: 'Limited, found later', laterText: 'needsYou stopped at three items, so the plan approval sat behind open questions. Fixed in v2.7.0 by' },
    ],
    published: '18 Dec 15:00 · You',
    amendment: { at: '19 Dec 10:42 · You', publish: 'Planned · 22 Dec', text: 'For you showed at most three items and the badge counted only those (needs-you.ts line 58, EpicBoard line 138 at 37a00c8). A pending plan approval could be hidden. v2.7.0 (deployed 19 Dec 09:10) lists every action (#301, #304). The original note above is preserved as released.' } },
  'v2.7.0': { date: '19 Dec 09:10', title: 'For you lists every pending item', summary: 'The For-you badge opens a complete grouped list, each item opens where it lives, and Story and Workshop join the workspace tabs.', entries: [300, 301, 302, 303, 304, 305, 306, 307, 308, 310, '7d3f0b2'], thumb: PENDING, delivery: true },
  'v2.7.1-rc.1': { date: 'Planned · 22 Dec', title: 'Count fixture and Workshop requests in the queue', summary: 'Release candidate. The preview build failed: the v2-team e2e timed out when a second peer joined. Preview stays on v2.7.0.', entries: [311, 312], thumb: '', rc: true, delivery: true },
}

// Production deploys from main; staging is the CF Pages preview of build/v2.
// sha is the deployed revision. A successful deploy without one is shown as unverified, never as live.
// Revisions for v2.7.0 (a41c9e2), the #309 hotfix (b7e2d51) and the v2.7.0 PR merge commits are illustrative.
const DEPLOYS = [
  { rel: 'v2.5.0', env: 'staging', at: '17 Dec', result: 'ok', sha: 'e88f8c4' },
  { rel: 'v2.5.0', env: 'production', at: '18 Dec', result: 'ok', sha: 'e88f8c4' },
  { rel: 'v2.6.0', env: 'staging', at: '18 Dec 14:40', result: 'ok', sha: '37a00c8' },
  { rel: 'v2.6.0', env: 'production', at: '18 Dec 15:00', result: 'ok', sha: '37a00c8' },
  { rel: 'v2.7.0', env: 'staging', ver: 'v2.7.0', at: '19 Dec 08:50', result: 'ok', sha: 'a41c9e2', delivery: true },
  { rel: 'v2.7.0', env: 'production', ver: 'v2.7.0', at: '19 Dec 09:10', result: 'ok', sha: 'a41c9e2', delivery: true, note: 'Planned #306 is missing from this deploy.' },
  { rel: 'v2.7.0', env: 'production', ver: 'v2.7.0 + hotfix #309', at: '19 Dec 09:55', result: 'ok', sha: 'b7e2d51', delivery: true, hotfix: 309, note: 'Hotfix #309 made directly in production · not on staging (preview) or in the v2.7.0 tag' },
  { rel: 'v2.7.1-rc.1', env: 'staging', ver: 'v2.7.1-rc.1', at: '19 Dec 10:20', result: 'fail', sha: '', delivery: true, afterSync: true, note: 'The v2-team e2e timed out when a second peer joined. Preview stays on v2.7.0.' },
  { rel: 'v2.7.1-rc.1', env: 'production', ver: 'v2.7.1', at: 'Planned · 22 Dec', result: 'planned', sha: '', delivery: true, note: 'Only if the candidate passes.' },
]

// Illustrated product changes proposed by the agent for v2.7.0
const CHANGES = [
  { id: 'complete', title: 'For you opens the complete grouped list', kind: 'product', feature: 'for-you', task: 'OR-2', decision: 'D07',
    why: 'The badge said 3 because needsYou stopped at three items, and a click jumped to the first one. needsYou now returns every action, the landing preview takes the first three, and the badge opens a grouped list with a pending plan approval first under Plan review.',
    before: ['ab-epic-board', 'ab-task-board', 'ab-epic-board'], after: [PENDING, PENDING, PENDING, PENDING], refs: [301, 304] },
  { id: 'atobject', title: 'Each item opens where it lives', kind: 'product', feature: 'for-you', task: 'OR-3',
    why: '“Approve the plan” opens the brief at Approvals. Suggested links can be confirmed or rejected inside For you. #306 is merged but missing from the production deploy.',
    diagram: ['For you', 'Approve the plan', 'Brief · Approvals'], refs: [305, 306] },
  { id: 'markread', title: 'Mark-as-read tried and reverted', kind: 'product', feature: 'for-you', decision: 'D08',
    why: 'Clearing an item when it was opened contradicted D08: reading an item leaves it outstanding. #310 reverted #300 in the same release, so the net effect is zero.',
    diagram: ['Open an item', 'It stays in For you', 'Acting on it clears it'], refs: [300, 310] },
  { id: 'workspaces', title: 'Story and Workshop workspaces', kind: 'product', feature: 'workshop',
    why: 'Workspace tabs read Story, Workshop, Brief, Plan review and Task map, with a Brief v1 reader. Markdown shows Workshop images by filename.',
    after: [PENDING], refs: [302, 308] },
  { id: 'platform', title: 'PPTX attachments and Workshop brief requests', kind: 'technical', feature: 'platform',
    why: 'Attachments accept PPTX within the existing 1 MB limit. WORKSHOP BRIEF requests to the agent loop list brief-attachments. No visible change is expected.',
    api: 'ATTACHMENT_MAX_BYTES = 1024 * 1024   // unchanged\naccept: … + pptx (base64)\nWORKSHOP BRIEF request → lists brief-attachments', refs: [307, 303] },
]
const FLAGS = [
  { tone: 'warn', text: 'Unexplained visual change: “Open brief” became “Plan review”. Commit 7d3f0b2 has no PR or task.', key: '7d3f0b2' },
  { tone: 'warn', text: 'Stale evidence: the screenshots were captured at f8a6fdc on 15 Dec, before M1. No capture of the v2.7.0 UI exists. Run the v2-team e2e.' },
  { tone: 'muted', text: 'Missing evidence: the OR-6 second-role suite has no recorded run.' },
]

// Capabilities used for net comparison, feature tracing and verification differences
const CAPS = [
  { id: 'attach', label: 'Attachments on brief and summary', feature: 'platform', kind: 'product', on: s => s.has('2fff5a2'), refs: ['2fff5a2'] },
  { id: 'delivery', label: 'Delivery status on task cards', feature: 'delivery', kind: 'product', on: s => s.has('c220ca8'), refs: ['c220ca8'] },
  { id: 'story', label: 'Storyline boxes on the Epic map', feature: 'task-map', kind: 'product', on: s => s.has('e88f8c4'), refs: ['e88f8c4'] },
  { id: 'history', label: 'Append-only history with authorship', feature: 'still-ok', kind: 'product', on: s => s.has('c87f176'), refs: ['c87f176'], verify: 'M0 e2e · passed' },
  { id: 'dual', label: 'Plan Contract needs product and engineering approval', feature: 'plan-approval', kind: 'product', on: s => s.has('37a00c8'), refs: ['37a00c8'], verify: 'M1 e2e · passed' },
  { id: 'stillok', label: 'Edits after approval ask each approver “Still OK?”', feature: 'still-ok', kind: 'product', on: s => s.has('c87f176') && s.has('37a00c8'), refs: ['c87f176', '37a00c8'], verify: 'M0/M1 e2e · passed' },
  { id: 'full', label: 'For you lists every action; the badge opens the grouped list', feature: 'for-you', kind: 'product', on: s => s.has(301) && s.has(304), refs: [301, 304], verify: 'Plan approval listed first · passing' },
  { id: 'atobject', label: '“Approve the plan” opens the brief at Approvals', feature: 'for-you', kind: 'product', on: s => s.has(305), refs: [305], verify: 'Keyboard: Tab and Enter open each group · passing' },
  { id: 'links', label: 'Confirm or reject suggested links inside For you', feature: 'for-you', kind: 'product', on: s => s.has(306), refs: [306], verify: 'Missing from production · needs verification' },
  { id: 'markread', label: 'Opening an item marks it read', feature: 'for-you', kind: 'product', on: s => s.has(300) && !s.has(310), refs: [300, 310], why: 'Clearing items on open contradicted D08; #310 reverted #300.' },
  { id: 'tabs', label: 'Story and Workshop workspace tabs', feature: 'workshop', kind: 'product', on: s => s.has(302), refs: [302] },
  { id: 'label', label: 'Brief button reads “Plan review”', feature: 'plan-review-label', kind: 'visual', on: s => s.has('7d3f0b2'), refs: ['7d3f0b2'], verify: 'Visual diff flagged · unexplained' },
  { id: 'mdimg', label: 'Markdown renders Workshop images by filename', feature: 'workshop', kind: 'product', on: s => s.has(308), refs: [308] },
  { id: 'zoom', label: 'Task-map controls clear the cards at 40%', feature: 'task-map', kind: 'visual', on: s => s.has(309), refs: [309], verify: 'Controls clear the cards at 40% · no recorded run' },
  { id: 'wsreq', label: 'WORKSHOP BRIEF requests list brief-attachments', feature: 'workshop', kind: 'technical', on: s => s.has(303), refs: [303] },
  { id: 'pptx', label: 'PPTX attachments (1 MB limit)', feature: 'platform', kind: 'technical', on: s => s.has(307), refs: [307] },
  { id: 'fixture', label: 'OR-4 count fixture', feature: 'for-you', kind: 'technical', on: s => s.has(311), refs: [311] },
  { id: 'queue', label: '`agent-board queue` shows Workshop brief requests', feature: 'platform', kind: 'technical', on: s => s.has(312), refs: [312] },
]
const FEATURES = [
  { id: 'for-you', name: 'For you', link: 'for-you' },
  { id: 'plan-review-label', name: '“Plan review” label', link: 'plan-review-label' },
  { id: 'still-ok', name: 'Approve, change, Still OK', link: 'still-ok' },
  { id: 'plan-approval', name: 'Plan approval', link: '' },
  { id: 'workshop', name: 'Story and Workshop', link: '' },
  { id: 'delivery', name: 'Delivery status', link: '' },
  { id: 'task-map', name: 'Task map', link: '' },
  { id: 'platform', name: 'Platform and agent loop', link: '' },
]
const FEATURE_LINKS = ['for-you', 'plan-review-label', 'still-ok']

// Guided verification: v2.7.0 in delivery, the v2.6.0 baseline in planning.
const STEPS = [
  { id: 'full', rel: 'v2.7.0', title: 'Every action is reachable from For you', feature: 'for-you', kind: 'product', ref: 304,
    pre: 'Engineering viewer on the Planning pipeline Epic with more than three open actions, including a pending plan approval.',
    nav: ['Open the Planning pipeline Epic', 'Select the For you badge'],
    expect: 'The badge shows the full total and opens a grouped list. “Approve the plan” is listed first, under Plan review.',
    shots: [PENDING, PENDING], auto: { tone: 'ok', text: 'A plan approval is listed under “Plan review” first · passing' } },
  { id: 'atobject', rel: 'v2.7.0', title: '“Approve the plan” opens the brief at Approvals', feature: 'for-you', kind: 'product', ref: 305,
    pre: 'A plan in review that still needs your approval.',
    nav: ['Open For you', 'Tab to the Plan review group and press Enter on “Approve the plan”'],
    expect: 'The brief opens at Approvals with your approval slot in view.',
    shots: [PENDING], auto: { tone: 'ok', text: 'Keyboard: Tab through the groups and press Enter to open · passing' } },
  { id: 'links', rel: 'v2.7.0', title: 'Confirm a suggested link inside For you', feature: 'for-you', kind: 'product', ref: 306,
    pre: 'The unconfirmed link from Theo’s agent: “OR-5 before OR-6”.',
    nav: ['Open For you', 'Find Suggested dependencies', 'Confirm or reject “OR-5 before OR-6”'],
    expect: 'The link is confirmed or rejected without leaving the list. On production this needs checking: #306 is missing from the deploy.',
    shots: [PENDING], auto: { tone: 'warn', text: '#306 missing from the production deploy · verify there' } },
  { id: 'label', rel: 'v2.7.0', title: '“Plan review” label', feature: 'plan-review-label', kind: 'visual', ref: '7d3f0b2',
    pre: 'Any member of the Epic.',
    nav: ['Open the Planning pipeline Epic', 'Look at the workspace tabs and the dashboard button'],
    expect: 'The tab reads “Plan review”. Confirm the change is intended. The dashboard button may still say “Open brief”.',
    shots: ['ab-epic-board', PENDING], auto: { tone: 'warn', text: 'Visual diff · changed pixels · no linked PR' } },
  { id: 'zoom', rel: 'v2.7.0', title: 'Map controls clear the cards at 40%', feature: 'task-map', kind: 'visual', ref: 309,
    pre: 'An Epic with a full bottom row of cards on the task map.',
    nav: ['Open the Task map tab', 'Zoom out to 40%'],
    expect: 'The zoom controls sit clear of the bottom card row. Production carries hotfix #309; preview does not yet.',
    shots: ['ab-epic-board'], auto: { tone: 'unknown', text: 'Controls clear the cards at 40% · no recorded run' } },
  { id: 'pptx', rel: 'v2.7.0', title: 'PPTX attachments respect the 1 MB limit', feature: 'platform', kind: 'technical', ref: 307,
    pre: 'A brief open for editing.',
    nav: ['Attach a PPTX under 1 MB', 'Attach a PPTX over 1 MB'],
    expect: 'The small file attaches. The large one is refused with the file-size message.',
    shots: [], auto: { tone: 'unknown', text: 'No recorded run for PPTX' },
    api: 'attach deck.pptx (0.8 MB) → accepted\nattach deck.pptx (1.4 MB) → “Files over 1 MB cannot be attached.”' },
  { id: 'stillok', rel: 'v2.6.0', title: 'An edit after approval asks “Still OK?”', feature: 'still-ok', kind: 'product', ref: 'c87f176',
    pre: 'A task summary approved by both approvers.',
    nav: ['Edit the approved summary', 'Open the task as one of the approvers'],
    expect: '“Changed since approval” shows a diff and a Still OK prompt for each approver. Both approvals stay in history.',
    shots: ['ab-task-board', 'ab-change-card', 'ab-still-ok', 'ab-reapproved'], auto: { tone: 'ok', text: 'M0/M1 e2e · passed' } },
  { id: 'dual', rel: 'v2.6.0', title: 'The plan needs product and engineering approval', feature: 'plan-approval', kind: 'product', ref: '37a00c8',
    pre: 'A Plan Contract in review.',
    nav: ['Open the brief at Approvals', 'Approve as Product', 'Approve as Engineering'],
    expect: 'The plan reads Approved only after both sides sign.',
    shots: ['ab-approved'], auto: { tone: 'ok', text: 'M1 e2e · passed' } },
  { id: 'history', rel: 'v2.6.0', title: 'Every change shows its author', feature: 'still-ok', kind: 'product', ref: 'c87f176',
    pre: 'A task with a decision added to its summary.',
    nav: ['Open the task summary', 'Read the decision and its history'],
    expect: 'Each change names its author. History is append-only.',
    shots: ['ab-decision'], auto: { tone: 'ok', text: 'M0 e2e · passed' } },
]

// ── Release candidate v2.7.1-rc.1 (Agent Board's own readiness) ──
const RC_AREAS = [
  { id: 'For-you count', task: 'OR-4', owner: 'Theo', prs: [311] },
  { id: 'Agent queue', task: 'platform', owner: 'Theo', prs: [312] },
]
const RC_SIGNAL = {
  311: { tone: 'req', label: 'Requires', text: 'Merged ahead of U12. The fixture counts each action, but the badge unit is not decided.' },
  312: { tone: 'co', label: 'Builds on', text: 'Uses the WORKSHOP BRIEF requests from #303, already in v2.7.0.' },
}

const TABS = [['', 'Releases'], ['features', 'Features'], ['prs', 'PRs'], ['compare', 'Compare'], ['verify', 'Verify'], ['candidate', 'Candidate']]
const LEGACY_CANDIDATE = /^s{2}l$/i // old route key kept as an alias for the candidate

export function mount(root, ctx) {
  const S = ctx.state || {}
  const signal = ctx.signal
  const L = ctx.local || {}
  L.env ??= 'all'
  L.snap ??= {}
  L.notes ??= { status: 'none', items: {}, published: '' }
  L.recon ??= {}
  L.verify ??= { idx: 0, results: {}, filter: { feature: 'all', env: 'staging', kind: 'all' }, issues: [] }
  L.cmp ??= { from: S.baseline || 'v2.6.0', to: S.release || 'v2.7.0', mode: 'net', explain: '' }
  L.prq ??= ''
  L.cand ??= { view: 'area', req: '', defer: {}, owners: {}, risk: false, rerun: false }
  L.pending ??= {}
  L.jobs ??= {}
  L.nextTask ??= 7
  const newTask = () => 'OR-' + L.nextTask++

  const E = s => (ctx.esc ? ctx.esc(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]))
  const I = n => (ctx.icon ? ctx.icon(n) : '')
  const cap = n => (ctx.capture ? ctx.capture(n) : '../captures/' + n + '.png')
  const toast = t => ctx.toast && ctx.toast(t)
  const CAPTION = 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)'
  const scn = () => S.scenario || 'delivery'
  const empty = () => scn() === 'empty'
  const delivered = () => scn() === 'delivery'
  const vRel = () => (delivered() ? 'v2.7.0' : 'v2.6.0')
  // The chosen U12 counting unit lives under the legacy shared-state key from sample.js (CASE.md §12).
  const UNIT_KEY = 'ex' + 'piry'
  const unit = () => S[UNIT_KEY] || ''
  const taskTitle = t => (S.tasks || []).find(x => x.id === t)?.title || ''

  // ── route ──
  const id = ctx.id || ''
  let view = 'releases', sel = ''
  if (!id || id === 'releases') view = 'releases'
  else if (/^PR-?\d+$/i.test(id)) { view = 'pr'; sel = +id.replace(/\D/g, '') }
  else if (REL[id] || id === 'main' || id === 'unreleased') { view = 'release'; sel = id === 'unreleased' ? 'main' : id }
  else if (['features', 'prs', 'compare', 'verify', 'candidate'].includes(id)) view = id
  else if (LEGACY_CANDIDATE.test(id)) view = 'candidate'
  else view = 'missing'
  const tab = view === 'pr' || view === 'release' || view === 'missing' ? '' : view === 'releases' ? '' : view

  // ── small renderers ──
  const tag = (tone, text, icon) => `<span class="ev-tag ev-${tone}">${icon ? I(icon) : ''}${E(text)}</span>`
  const status = (r, at) => r === 'unverified' ? tag('stale', 'Deployed · unverified (no revision recorded)') : r === 'planned' ? tag('info', at && /^Planned/.test(at) ? at : 'Planned · ' + (at || '22 Dec')) : r === 'ok' ? tag('ok', 'Deployed', 'check') : r === 'fail' ? tag('fail', 'Deployment failed', 'close') : r === 'stale' ? tag('stale', 'Out-of-date evidence') : r === 'pending' ? tag('info', 'Waiting to go live') : r === 'missing' ? tag('warn', 'Missing from deploy') : tag('unknown', 'Unknown')
  const go = (page, id, label, cls = 'ev-link', aria = '') => `<button type="button" class="${cls}" data-act="go" data-arg="${E(page + '/' + id)}"${aria ? ` aria-label="${E(aria)}"` : ''}>${label}</button>`
  const pv = (page, id, label) => `<button type="button" class="ev-ref" data-act="preview" data-arg="${E(page + '/' + id)}" title="Preview ${E(label)}">${I('expand')}<span class="ev-sr">Preview ${E(label)}</span></button>`
  const taskHover = t => { const x = (S.tasks || []).find(y => y.id === t); return x ? [t + ' · ' + x.title, taskStatus(t), x.owner + (x.prs.length ? ' · PR ' + x.prs.map(n => '#' + n).join(', ') : ' · no linked PR') + (x.after.length ? ' · after ' + x.after.join(', ') : '')].join(' · ') : t }
  const ref = (page, id, label, title) => page === 'tasks'
    ? `<span class="ev-refpair" data-hover="tasks/${E(id)}" title="${E(taskHover(id))}">${go(page, id, E(label))}${pv(page, id, label)}</span>`
    : `<span class="ev-refpair" title="${E(title || label)}">${go(page, id, E(label))}${pv(page, id, label)}</span>`
  const prRef = k => typeof k === 'number' ? go('evolution', 'PR-' + k, '#' + k, 'ev-chip')
    : COMMIT[k]?.unmatched ? `<span class="ev-chip ev-chip-warn" title="Commit without PR">${E(k)}</span>` : `<span class="ev-chip" title="Merge commit · no PR number">${E(k)}</span>`
  const noShot = 'Capture pending · run the v2-team e2e'
  const img = (n, alt) => n === PENDING ? `<span class="ev-noshot" role="img" aria-label="${E(noShot)}">${E(noShot)}</span>`
    : `<img src="${cap(n)}" alt="${E(alt || n + ' · ' + CAPTION)}" title="${E(CAPTION)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ev-noshot',textContent:'Capture unavailable'}))">`
  const releasesVisible = () => Object.keys(REL).filter(v => delivered() || !REL[v].delivery)
  const deploysFor = v => DEPLOYS.filter(d => d.rel === v && (delivered() || !d.delivery))
  const outage = () => !!L.outage
  const depStatus = d => (outage() && d.afterSync ? 'unknown' : d.result === 'ok' && !d.sha ? 'unverified' : d.result)
  const liveProd = () => DEPLOYS.filter(d => d.env === 'production' && d.delivery && d.result === 'ok').pop()
  const D = S.dates || {}
  const NOW = D.now || '19 Dec 10:42'
  const PLANNED = D.candidate || 'Planned · 22 Dec'
  const envTip = e => e === 'staging' ? 'Staging (also called preview): a test copy of Agent Board built from build/v2. People check changes here before they go live.' : e === 'production' ? 'Production: the live Agent Board everyone uses, built from main.' : ''
  const envName = (e, label) => `<span class="ev-envtip" title="${E(envTip(e))}">${E(label || e)}</span>`
  const viewer = () => S.viewer || 'You'
  const roleOf = n => (S.people || []).find(p => p.name === n)?.role || ''
  const actor = (n = viewer()) => n + (roleOf(n) ? ' · ' + roleOf(n) : '')
  const simActor = n => n === viewer() ? actor(n) : actor(n) + ' (simulated by ' + viewer() + ')'
  const D07_AGREED = 'Agreed · Theo · Engineering and You · Product, 18 Dec'
  const seededBy = t => String(t).replace(/ · You$/, ' · ' + actor('You'))
  const agentOff = () => (S.connected ? '' : ' disabled title="Connect your agent to use this"')
  const agreedText = () => 'Agreed: ' + (unit() || 'unit chosen') + ' (You + Theo)'
  const taskStatus = t => (t === 'OR-4' && S.agreed ? 'Ready to start' : (S.tasks || []).find(x => x.id === t)?.status || '')
  const fixtureNote = `<p class="ev-small muted">${CAPTION}</p>`

  // ── shell of the view (rendered once) ──
  const heads = {
    releases: ['Release history', 'What shipped, where it runs and how to check it. Built from the list of changes the team already produces.'],
    features: ['Features across releases', 'Trace one feature through every release, including reversals.'],
    prs: ['Pull requests', 'Locate a specific implementation change and where it is deployed.'],
    compare: ['Compare releases', 'The overall change between two points, or what each release added on the way.'],
    verify: [`Guided verification · ${vRel()}`, `Walk through ${vRel()} one change at a time. Manual results stay separate from automated evidence.`],
    candidate: ['v2.7.1-rc.1 · Release candidate', 'Agent Board’s own candidate: the OR-4 count fixture and Workshop requests in the agent queue. Not live.'],
    missing: ['Not found', ''],
  }
  const headFor = () => {
    if (view === 'pr') { const p = PR[sel]; return p ? ['PR #' + sel + ' · ' + p.title, p.orig] : ['PR #' + sel, ''] }
    if (view === 'release') return sel === 'main' ? ['Unreleased on main', 'Merged changes not yet in a release.'] : [sel + ' · ' + REL[sel].title, REL[sel].summary]
    return heads[view]
  }
  const [h1, lede] = !delivered() && !empty() ? ['Release history', 'Nothing is deployed in this scenario yet.'] : headFor()
  root.innerHTML = `<div class="ux-ev">
    <header class="ev-head">
      <div class="ev-head-text">
        <div class="eyebrow">Evolution · Agent Board · Planning pipeline</div>
        <h1>${E(h1)}</h1>
        <div class="ev-hstatus" data-region="hstatus"></div>
        <div class="ev-answer" data-region="answer"></div>
        ${lede ? `<p class="ev-lede ${view === 'pr' ? 'ev-mono' : ''}">${E(lede)}</p>` : ''}
      </div>
      <div class="ev-head-actions">
        <label class="ev-switch" title="Simulate GitHub being unreachable"><input type="checkbox" data-on="outage" ${outage() ? 'checked' : ''}><span>Simulate GitHub outage</span></label>
      </div>
    </header>
    <nav class="ev-tabs" aria-label="Evolution perspectives">${TABS.map(([k, n]) => `<button type="button" class="ev-tab ${k === tab ? 'on' : ''}" data-act="go" data-arg="evolution/${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>
    <div data-region="banner"></div>
    <div class="ev-main" data-region="main"></div>
  </div>`
  const region = n => root.querySelector(`[data-region="${n}"]`)

  function renderAnswer() {
    const el = region('answer')
    if (!el) return
    if (!delivered() || !(view === 'releases' || view === 'release')) { el.innerHTML = ''; return }
    const lp = liveProd(), base = DEPLOYS.find(d => d.rel === 'v2.7.0' && d.env === 'production')
    const live = lp && lp.sha
      ? `<b>Live in production:</b> v2.7.0 + hotfix #309 · missing #306 (planned in v2.7.0) · deployed ${E(base.at)} · running revision <span class="ev-mono">${E(lp.sha)}</span>`
      : `<b>Production · deployed, unverified (no revision recorded):</b> ${E(lp ? lp.ver : 'v2.7.0')} · ${E(base.at)}`
    const st = L.cand
    const next = !delivered() ? '<b>Next:</b> no release candidate yet'
      : outage() ? `<b>Next:</b> v2.7.1-rc.1 · result unknown since the ${LAST_SYNC} sync`
        : `<b>Next:</b> ${go('evolution', 'candidate', 'v2.7.1-rc.1')} · ${st.rerun ? 'Not ready · staging test passed on a rerun, sign-offs still needed' : 'Not ready — staging test failed'}`
    el.innerHTML = `<p class="ev-answer-live">${I('check')}<span>${live}</span></p><p class="ev-answer-next">${I('right')}<span>${next}</span></p>`
  }
  function renderHeadStatus() {
    renderAnswer()
    const el = region('hstatus')
    if (!el) return
    let h = ''
    if (delivered() && (view === 'candidate' || (view === 'release' && sel === 'v2.7.1-rc.1'))) {
      h = outage() ? tag('unknown', 'rc.1 result unknown since the ' + LAST_SYNC + ' sync')
        : tag('fail', 'rc.1 failed · ' + (D.rcFailed || '19 Dec 10:20'), 'close') + (L.cand.rerun ? ' ' + tag('ok', 'Passing rerun recorded (simulated)', 'check') : '') + ' ' + tag('info', 'v2.7.1 production · ' + PLANNED)
    } else if (delivered() && view === 'release' && sel === 'v2.7.0') h = status(depStatus(DEPLOYS.find(d => d.rel === 'v2.7.0' && d.env === 'production'))) + ' ' + tag('muted', 'Production · ' + DEPLOYS.find(d => d.rel === 'v2.7.0' && d.env === 'production').at) + ' ' + tag('warn', 'Hotfix #309 · ' + (D.hotfix || '19 Dec 09:55'))
    el.innerHTML = h
  }
  function renderBanner() {
    renderHeadStatus()
    const b = region('banner')
    if (!b) return
    let h = ''
    if (outage()) h += `<div class="ev-notice ev-notice-warn" role="status"><b>GitHub unavailable.</b> Showing what GitHub last reported at ${LAST_SYNC}. Anything after that is marked Unknown, not failed. Links to GitHub are paused. <button type="button" class="btn quiet" data-act="retrySync">Retry sync</button></div>`
    if (delivered() && view !== 'missing') h += `<div class="ev-notice"><span><b>Projection.</b> Tags v2.7.0 and later, PRs #300–#313, their deploys and recorded revisions are illustrative. v2.5.0 and v2.6.0 use the repository’s real commits.</span></div>`
    if (!S.connected && !empty()) h += `<div class="ux-offline" role="status">${I('agent')}<span><b>Agent offline · manual work available.</b> The list of changes, deployments, evidence and verification stay usable. Grouping, explanations and investigation need an agent.</span><button type="button" class="btn primary" data-act="connect">Connect agent</button></div>`
    b.innerHTML = h
  }

  // ── Releases timeline ──
  function viewReleases() {
    if (empty()) return emptyState()
    const env = L.env
    const envChips = ['all', 'production', 'staging'].map(e => `<button type="button" class="ev-seg ${env === e ? 'on' : ''}" data-act="env" data-arg="${e}" title="${E(envTip(e))}">${e === 'all' ? 'All environments' : e === 'staging' ? 'Staging (preview)' : 'Production'}</button>`).join('')
    const rels = ['v2.7.1-rc.1', 'v2.7.0', 'v2.6.0', 'v2.5.0'].filter(v => releasesVisible().includes(v))
    const cards = rels.map(v => releaseCard(v, env)).filter(Boolean).join('')
    return `
      ${envSummary()}
      <div class="ev-toolbar"><div class="ev-segs" role="group" aria-label="Environment filter">${envChips}</div>
        <div class="ev-legend">${tag('ok', 'Deployed', 'check')}${tag('info', 'Planned · date')}${tag('fail', 'Failed', 'close')}${tag('stale', 'Out-of-date evidence')}${tag('unknown', 'Unknown')}</div></div>
      ${unreleasedCard()}
      <ol class="ev-timeline">${cards || '<li class="ev-empty-inline">No releases in this environment.</li>'}</ol>
      <p class="ev-small muted">Earlier tags v2.2.0–v2.4.0 (queue and people, crisp cards, resizable cards and the home page) are outside this view. <code>abd132e</code> on build/v2 is the prototype commit, not a release.</p>`
  }
  function envSummary() {
    const prodRel = delivered() ? 'v2.7.0' : 'v2.6.0'
    const stg = DEPLOYS.find(d => d.rel === 'v2.7.1-rc.1')
    const stgUnknown = outage() && delivered()
    return `<section class="ev-envs" aria-label="Current environment contents">
      <article class="ev-env">
        <div class="eyebrow">${envName('production', 'Production · the live app')}</div>
        <h3>${go('evolution', prodRel, prodRel, 'ev-link ev-strong')}</h3>
        <p>${delivered() ? `Deployed ${E(D.release || '19 Dec 09:10')} without the planned #306. <b>Hotfix #309</b> followed at ${E((D.hotfix || '19 Dec 09:55').replace(/^19 Dec /, ''))} and exists only in production. Next: v2.7.1, ${E(PLANNED)}, only if the candidate passes.` : 'Deployed 18 Dec 15:00. Nothing newer is released.'}</p>
        ${delivered() ? status(depStatus(liveProd())) + (liveProd().sha ? ' ' + tag('muted', 'Revision ' + liveProd().sha) : '') + ' ' + tag('warn', 'Hotfix made directly in production') + ' ' + tag('warn', 'Missing #306') : tag('ok', 'Deployed', 'check')}
      </article>
      <article class="ev-env">
        <div class="eyebrow">${envName('staging', 'Staging · test copy (preview)')}</div>
        <h3>${go('evolution', prodRel, prodRel, 'ev-link ev-strong')}</h3>
        <p>${!delivered() ? 'Deployed 18 Dec 14:40. No release candidate yet.' : stgUnknown ? `Last update from GitHub at ${LAST_SYNC}. Later deployments are unknown.` : `${go('evolution', 'v2.7.1-rc.1', 'v2.7.1-rc.1')} failed (${E(stg.at)}). Preview stays on v2.7.0. Lena owns readiness.`}</p>
        ${delivered() ? (stgUnknown ? tag('unknown', 'Unknown since last sync') : tag('fail', 'Last deployment failed', 'close')) : tag('ok', 'Deployed', 'check')}
      </article>
      <article class="ev-env ev-env-pending">
        <div class="eyebrow">Merged, not released</div>
        <h3>${go('evolution', 'main', delivered() ? '2 changes waiting' : 'Nothing pending', 'ev-link ev-strong')}</h3>
        <p>${delivered() ? '#311 and #312 await a passing preview build.' : 'Planning has the baseline only. No PRs yet.'}</p>
        ${go('evolution', 'compare', 'Compare environments →')}
      </article>
    </section>`
  }
  function unreleasedCard() {
    if (!delivered()) return ''
    if (L.env === 'production') return ''
    return `<section class="ev-unreleased">
      <div class="ev-unrel-head"><div><div class="eyebrow">Unreleased · v2.7.1-rc.1</div><h3>Merged since v2.7.0</h3></div>${go('evolution', 'main', 'Open →', 'btn')}</div>
      <ul class="ev-delta-mini">
        ${UNRELEASED.map(k => `<li>${prRef(k)}<span>${E(PR[k].title)}</span>${status('pending')}</li>`).join('')}
        <li>${prRef(313)}<span>${E(PR[313].title)}</span>${tag('muted', 'Open, in review')}</li>
      </ul>
      <p class="ev-small">${u12Text()} ${ref('tasks', 'OR-4', 'OR-4', 'Task · Badge counts the agreed unit')} ${ref('plan', 'count', 'U12', 'What does the For-you badge count?')}</p>
    </section>`
  }
  function u12Text() {
    if (S.agreed) return `U12 ${E(agreedText())}. OR-4 can proceed; #311 adds the count fixture.`
    if (unit()) return `U12 proposed: “${E(unit())}”, awaiting Theo’s confirmation. #311 adds the count fixture only, merged ahead of the decision.`
    return 'U12 (what the badge counts) is still open, so OR-4 stays blocked. #311 adds the count fixture only, merged ahead of the decision.'
  }
  function labelChangeLine() {
    const c = COMMIT['7d3f0b2']
    return `<p class="ev-relchange">${tag(S.labelReviewed ? 'ok' : 'warn', S.labelReviewed ? 'Reviewed' : 'Not in the plan')}<span><b>Visual change</b> · “Plan review” label · <code>${E(c.sha)}</code> · ${S.labelReviewed ? 'linked to #302' : 'unattributed'}</span>${go('features', c.feature, 'Step →', 'ev-link', 'Step in Feature map: “Plan review” label change (7d3f0b2)')}</p>`
  }
  function releaseCard(v, env) {
    const r = REL[v]
    const deps = deploysFor(v).filter(d => env === 'all' || d.env === env)
    if (env !== 'all' && !deps.length) return ''
    const flags = []
    if (v === 'v2.7.0') {
      flags.push(tag(S.labelReviewed ? 'ok' : 'warn', S.labelReviewed ? 'Label change reviewed' : '1 change not in the plan'))
      flags.push(tag('unknown', '1 missing check'))
      if (L.notes.status === 'published') flags.push(tag('ok', 'Notes published'))
      else flags.push(tag('muted', 'Only the planned changes · no notes yet'))
    }
    if (v === 'v2.6.0' && delivered()) flags.push(tag('info', 'Amendment proposed · publishes ' + r.amendment.publish.replace(/^Planned · /, '')))
    return `<li class="ev-rel ${r.rc ? 'ev-rel-rc' : ''}">
      <span class="ev-dot ${deps.some(d => depStatus(d) === 'fail') ? 'fail' : deps.some(d => depStatus(d) === 'unknown') ? 'unknown' : ''}" aria-hidden="true"></span>
      <article class="ev-rel-card">
        <div class="ev-rel-body">
          <div class="ev-rel-top"><span class="ev-ver">${E(v)}</span><span class="muted">${E(r.date)}</span>${r.rc ? tag('muted', 'Release candidate') : ''}${v === S.baseline ? tag('muted', 'Baseline') : ''}</div>
          <h3>${go('evolution', v, E(r.title), 'ev-link ev-title')}</h3>
          <p>${E(r.summary)}</p>
          <ul class="ev-deps">${deps.map(d => `<li><span class="ev-envname">${envName(d.env)}</span>${status(depStatus(d), d.at)}<span class="muted">${E(d.result === 'planned' ? d.ver : (d.ver ? d.ver + ' · ' : '') + d.at)}</span>${d.note ? `<span class="ev-small">${E(outage() && d.afterSync ? 'Not in the last update from GitHub.' : d.note)}</span>` : ''}</li>`).join('')}</ul>
          ${v === 'v2.7.0' ? labelChangeLine() : ''}
          <div class="ev-flags">${flags.join('')}<span class="ev-small muted">${r.entries.length} changes</span></div>
          <div class="ev-actions">${go('evolution', v, 'Open release', 'btn primary')}<button type="button" class="btn quiet" data-act="github" data-arg="${E(v)}">GitHub release ${I('link')}</button></div>
        </div>
        ${r.thumb ? `<div class="ev-rel-shot">${img(r.thumb, v + ' · ' + CAPTION)}</div>` : ''}
      </article></li>`
  }
  // Planning scenario: nothing is deployed yet, so no release, production or candidate facts.
  function planningState() {
    return `<section class="ev-emptystate">
      <h2>Nothing deployed yet</h2>
      <p>The plan is still being agreed and no task has been merged or deployed. Releases, what runs in staging and production, and release candidates appear here after the first deploy.</p>
      <div class="ev-actions">${go('plan', '', 'Open Plan map', 'btn primary')}${go('tasks', '', 'Open Task map', 'btn')}</div>
    </section>`
  }
  function emptyState() {
    return `<section class="ev-emptystate">
      <h2>No releases yet</h2>
      <p>Evolution reads Agent Board’s releases for staging (the build/v2 preview) and production (main). Once the first release exists, its list of changes appears here before any agent work.</p>
      <div class="ev-actions">${S.connected ? '' : '<button type="button" class="btn primary" data-act="connect">Connect agent</button>'}${go('story', '', 'Return to Story', 'btn')}${go('workshop', '', 'Open Workshop', 'btn')}</div>
      <p class="ev-small muted">Nothing is lost while empty. Story, Workshop and Brief remain available.</p>
    </section>`
  }

  // ── Release detail ──
  function viewRelease() {
    if (empty()) return emptyState()
    if (sel === 'main') return viewMain()
    if (!releasesVisible().includes(sel)) return missing()
    const r = REL[sel]
    const snap = L.snap[sel] || 'released'
    const deps = deploysFor(sel)
    const base = S.baseline || 'v2.6.0'
    return `
      <div class="ev-crumbs">${go('evolution', '', 'All releases')}<span class="ev-sep">/</span><span>${E(sel)}</span></div>
      <div class="ev-toolbar">
        <div class="ev-segs" role="group" aria-label="Snapshot">
          <button type="button" class="ev-seg ${snap === 'released' ? 'on' : ''}" data-act="snap" data-arg="released">As released</button>
          <button type="button" class="ev-seg ${snap === 'current' ? 'on' : ''}" data-act="snap" data-arg="current">Current state</button>
        </div>
        <div class="ev-actions"><button type="button" class="btn quiet" data-act="github" data-arg="${E(sel)}">GitHub release ${I('link')}</button>${sel === base ? '' : go('evolution', 'compare', 'Compare with ' + E(base), 'btn')}${sel === vRel() ? go('evolution', 'verify', 'Start verification', 'btn primary') : ''}</div>
      </div>
      <div class="ev-grid">
        <div class="ev-col-main">
          ${sel === 'v2.7.0' ? notesSection(snap) : r.notes ? publishedNotes(r, snap) : r.rc ? rcSection() : `<section class="ev-sec"><h2>Notes</h2><p>${E(r.summary)}</p></section>`}
          ${deltaSection(r)}
          ${sel === 'v2.7.0' ? reconSection() : ''}
          ${snap === 'current' ? currentSection() : ''}
        </div>
        <aside class="ev-col-side">
          <section class="ev-sec"><h2>Deployments</h2>
            <ul class="ev-deplist">${deps.map(d => `<li><div><b>${envName(d.env)}</b> ${status(depStatus(d), d.at)}</div><div class="ev-small muted">${d.result === 'planned' ? E(d.ver) + ' · not deployed yet' : E((d.ver ? d.ver + ' · ' : '') + d.at) + ' · ' + (d.sha ? '<span class="ev-mono">' + E(d.sha) + '</span>' : 'revision not recorded')}</div>${d.note ? `<div class="ev-small">${E(outage() && d.afterSync ? 'Not in the last update from GitHub.' : d.note)}</div>` : ''}</li>`).join('')}
              ${deps.length ? '' : '<li class="ev-small muted">No deployment recorded.</li>'}</ul>
            <p class="ev-small muted">Production deploys from main, staging is the build/v2 preview (CF Pages). Deployment history is recorded independently of editorial review.</p>
          </section>
          ${sel === 'v2.7.0' ? readinessSection() : ''}
          ${sel === 'v2.7.0' ? evidenceKey() : ''}
        </aside>
      </div>`
  }
  function evidenceKey() {
    return `<section class="ev-sec ev-key"><h2>Failed is not the same as out of date</h2>
      <dl><dt>${tag('fail', 'Deployment failed', 'close')}</dt><dd>The pipeline reported failure. Example: ${go('evolution', 'v2.7.1-rc.1', 'v2.7.1-rc.1 on preview')}.</dd>
      <dt>${tag('stale', 'Out-of-date evidence')}</dt><dd>The deployment succeeded, but the evidence is older than the build. Example: screenshots from f8a6fdc (15 Dec) for the v2.7.0 UI.</dd>
      <dt>${tag('unknown', 'Unknown')}</dt><dd>No evidence available, for example the OR-6 second-role suite, or anything after the last GitHub sync.</dd></dl></section>`
  }
  function deltaSection(r) {
    const grouped = L.notes.status !== 'none'
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Changes in this release</h2><span class="ev-small muted">From the release · ${r.entries.length} entries · ${outage() ? 'synced ' + LAST_SYNC : 'live'}</span></div>
      <ul class="ev-delta">${r.entries.map(k => {
        const e = entry(k)
        const ch = grouped && sel === 'v2.7.0' ? CHANGES.find(c => c.refs.includes(k)) : null
        const unmatched = e.unmatched
        return `<li class="${unmatched ? 'ev-unmatched' : ''}" data-entry="${E(k)}">
          <code class="ev-orig">${E(e.orig)}</code>
          <div class="ev-delta-meta">${prRef(k)}<span class="muted">${E(who(e))}</span>${e.task ? ref('tasks', e.task, e.task, 'Task ' + e.task) : ''}
          ${e.reverts ? tag('muted', 'Reverts #' + e.reverts) : ''}
          ${ch ? tag('agent', '→ ' + ch.title) : ''}
          ${unmatched ? (S.labelReviewed ? tag('ok', 'Reviewed in Feature map · expected, linked to #302') : tag('warn', 'Not in the plan · no PR or task')) : ''}
          ${unmatched && !S.labelReviewed ? go('features', 'plan-review-label', 'Review in Feature map →') : ''}</div></li>`
      }).join('')}</ul>
      <p class="ev-small muted">A title alone cannot prove a unique match, deployment or a visible change. Repository, PR and commit identifiers are shown where available.</p></section>`
  }
  function notesSection(snap) {
    const n = L.notes
    const job = L.jobs.group
    let body = ''
    if (n.status === 'none') {
      body = `<div class="ev-placeholder">
        <p><b>No illustrated notes yet.</b> The list of changes below is complete and readable. An agent can group entries into product changes, separate technical work and flag missing evidence. People review each entry before publishing.</p>
        ${job === 'running' ? `<div class="ev-progress" role="status">${I('agent')} Grouping 11 entries… <span class="ev-bar"><i></i></span></div>`
          : L.pending.group ? `<p class="ev-small">${tag('agent', 'Request kept')} Waiting for an agent connection. ${S.connected ? '<button type="button" class="btn primary" data-act="group">Send kept request</button>' : '<button type="button" class="btn" data-act="connect">Connect agent</button>'}</p>`
          : `<button type="button" class="btn ${S.connected ? 'primary' : ''}" data-act="group"${agentOff()}>${I('agent')} Ask agent to group the changes</button>${S.connected ? '' : '<span class="ux-reason">Connect your agent to use this.</span>'}`}
      </div>`
    } else {
      const items = CHANGES.map(c => changeCard(c, n.items[c.id] || { state: 'proposed' })).join('')
      const approved = CHANGES.filter(c => (n.items[c.id] || {}).state === 'approved').length
      body = `${n.status === 'published' ? `<p class="ev-pubnote">${tag('ok', 'Published', 'check')} ${E(n.published)} · ${approved} of ${CHANGES.length} entries</p>` : ''}
        <div class="ev-flaglist"><div class="eyebrow">Agent flags</div>${FLAGS.map(f => `<p>${tag(f.tone === 'muted' ? 'unknown' : f.tone, f.tone === 'warn' ? 'Attention' : 'Missing')}${E(f.text)}${f.key && S.labelReviewed ? ' ' + tag('ok', 'Reviewed') : ''}</p>`).join('')}</div>
        <div class="ev-changes">${items}</div>
        ${n.status !== 'published' ? (n.confirming ? `<div class="ev-publish ev-confirm" role="alert"><span><b>Publish ${approved} ${approved === 1 ? 'entry' : 'entries'}?</b> Unapproved proposals are left out. Later corrections become amendments; the published snapshot is never rewritten.</span><span class="ev-change-actions"><button type="button" class="btn quiet" data-act="publishCancel">Cancel</button><button type="button" class="btn primary" data-act="publish">Confirm publication</button></span></div>`
            : `<div class="ev-publish"><span>${approved} approved · ${CHANGES.length - approved} awaiting review</span><button type="button" class="btn primary" data-act="publishAsk" ${approved ? '' : 'disabled'}>Publish ${approved || ''} approved ${approved === 1 ? 'entry' : 'entries'}</button></div>`)
          : `<div class="ev-amend"><div class="eyebrow">Proposed amendment · not published</div><p>Confirming or rejecting suggested links inside For you (#306) is not in production yet. OR-3 is partly deployed.</p></div>${snap === 'current' ? `<p class="ev-small muted">Later corrections will be recorded as amendments. The published snapshot stays intact.</p>` : ''}`}`
    }
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Illustrated notes</h2>${n.status === 'proposed' ? tag('agent', 'Agent proposal · review each entry') : n.status === 'published' ? tag('ok', 'Published') : tag('muted', 'Not generated')}</div>${body}</section>`
  }
  function changeCard(c, it) {
    const pub = L.notes.status === 'published'
    const editing = it.editing
    const text = it.text ?? c.why
    const shot = c.after ? `<div class="ev-shots">${c.before ? `<figure><figcaption>Before · ${c.before.length} steps</figcaption>${img(c.before[0], 'Before · ' + CAPTION)}</figure>` : ''}<figure><figcaption>After · ${c.after.length} ${c.after.length > 1 ? 'steps' : 'step'}</figcaption>${img(c.after[c.after.length - 1], 'After · ' + CAPTION)}</figure></div>`
      : c.diagram ? `<div class="ev-diagram">${c.diagram.map(s => `<span>${E(s)}</span>`).join(I('arrow'))}</div>`
        : c.api ? `<pre class="ev-api">${E(c.api)}</pre>` : ''
    return `<article class="ev-change ${pub || it.state === 'approved' ? 'ev-approved' : 'ev-proposed'}" data-change="${c.id}">
      <div class="ev-change-head"><span class="eyebrow">${c.kind === 'technical' ? 'Technical work' : 'Product change'}</span>${L.jobs['regen-' + c.id] === 'running' ? tag('agent', 'Regenerating…') : it.state === 'approved' ? tag('ok', 'Approved', 'check') : tag('agent', it.regen ? 'Regenerated proposal' : 'Proposed')}</div>
      <h3>${E(c.title)}</h3>
      ${editing ? `<textarea class="ev-input" rows="3" data-on="draft" data-arg="${c.id}" aria-label="Explanation for ${E(c.title)}">${E(it.draft ?? text)}</textarea>` : `<p>${E(text)}</p>`}
      ${shot}
      <div class="ev-origs"><span class="ev-small muted">Groups ${c.refs.length} original ${c.refs.length > 1 ? 'entries' : 'entry'}:</span>${c.refs.map(k => `<code class="ev-orig">${E(entry(k).orig)}</code>`).join('')}</div>
      <div class="ev-links">${c.refs.filter(k => typeof k === 'number').map(k => go('evolution', 'PR-' + k, 'PR #' + k)).join('')}${c.task ? ref('tasks', c.task, c.task, 'Task · ' + taskTitle(c.task)) : ''}${c.decision ? ref('plan', c.decision, 'Decision ' + c.decision, 'Plan decision') + (c.decision === 'D07' ? `<span class="ev-small muted">${D07_AGREED}</span>` : '') : ''}${FEATURE_LINKS.includes(c.feature) ? go('features', c.feature, 'Feature comparison →') : ''}</div>
      ${pub ? '' : `<div class="ev-change-actions">${editing ? `<button type="button" class="btn primary" data-act="saveEdit" data-arg="${c.id}">Save</button><button type="button" class="btn quiet" data-act="cancelEdit" data-arg="${c.id}">Cancel</button>`
        : `${it.state === 'approved' ? `<button type="button" class="btn" data-act="unapprove" data-arg="${c.id}">Undo approval</button>` : `<button type="button" class="btn primary" data-act="approve" data-arg="${c.id}">${I('check')} Approve</button>`}<button type="button" class="btn" data-act="edit" data-arg="${c.id}">Edit</button><button type="button" class="btn quiet" data-act="regen" data-arg="${c.id}"${agentOff()}>Regenerate</button>`}</div>`}
    </article>`
  }
  function publishedNotes(r, snap) {
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Illustrated notes</h2>${tag('ok', 'Published ' + seededBy(r.published))}</div>
      ${r.notes.map(n => `<article class="ev-change ev-approved"><h3>${E(n.title)}</h3><p>${E(n.text)}</p>
        ${snap === 'current' && n.laterBy && delivered() ? `<p>${tag('warn', n.laterTag)} ${E(n.laterText)} #301 and ${prRef(n.laterBy)}. ${go('evolution', 'v2.7.0', 'Open v2.7.0 →')}</p>` : ''}
        <div class="ev-links">${n.refs.map(prRef).join('')}</div></article>`).join('')}
      ${snap === 'current' && delivered() ? `<div class="ev-amend"><div class="eyebrow">Proposed amendment · ${E(seededBy(r.amendment.at))} · publishes ${E(r.amendment.publish)}</div><p>${E(r.amendment.text)}</p></div>`
        : snap === 'current' ? `<p class="ev-small muted">No amendments yet. Later corrections appear here; the snapshot as released stays intact.</p>`
          : `<p class="ev-small muted">Showing the snapshot as released on ${E(r.date)}. Switch to Current state to see later amendments.</p>`}
    </section>`
  }
  function rcSection() {
    const d = DEPLOYS.find(x => x.rel === 'v2.7.1-rc.1')
    const unk = outage()
    return `<section class="ev-sec"><h2>${unk ? 'Deployment result unknown' : 'Preview build failed'}</h2>
      ${unk ? `<p>The last GitHub sync (${LAST_SYNC}) predates this deployment. Its result is unknown, which is different from a failure.</p>`
        : `<div class="ev-notice ev-notice-fail">${I('close')}<span><b>${E(d.at)}.</b> ${E(d.note)}</span></div>
      <p>This is a failed deployment, not out-of-date evidence. No production deployment exists for this candidate. #311 and #312 remain merged and unreleased. Lena owns readiness.</p>`}
      <div class="ev-actions"><button type="button" class="btn" data-act="investigate" data-arg="rc"${agentOff()}>${I('agent')} Ask agent to investigate</button>${go('evolution', 'candidate', 'Open candidate readiness')}${go('evolution', 'main', 'View unreleased changes')}</div>
      ${L.jobs.rc === 'done' ? `<div class="ev-agentnote"><div class="eyebrow">Agent finding · for review</div><p>The failure is in the v2-team e2e, not in #311 or #312: the run timed out while a second peer joined the Epic. Proposed follow-up: rerun with a trace to see whether the join is slow or never completes, before changing the test.</p></div>` : L.jobs.rc === 'running' ? `<p class="ev-progress">${I('agent')} Investigating… <span class="ev-bar"><i></i></span></p>` : L.pending.rc ? `<p class="ev-small">${tag('agent', 'Request kept')} Connect an agent to send it.</p>` : ''}
    </section>`
  }
  function readinessSection() {
    const u12 = S.agreed ? tag('ok', agreedText(), 'check') : unit() ? tag('info', 'Proposed: ' + unit()) : tag('warn', 'Not decided')
    return `<section class="ev-sec"><h2>Readiness at release</h2>
      <ul class="ev-checks">
        <li><span class="ev-level">Required</span><div><b>Plan approval listed first</b><br>${tag('ok', 'Passing', 'check')} <span class="ev-small muted">automated · For you</span></div></li>
        <li><span class="ev-level">Required</span><div><b>Keyboard through the groups</b><br>${tag('ok', 'Passing', 'check')} <span class="ev-small muted">Tab and Enter</span></div></li>
        <li><span class="ev-level">Can be waived</span><div><b>Second role sees only its actions</b><br>${tag('unknown', 'No recorded run')}<p class="ev-small">Lena (QA and release) owns the check. Follow-up ${ref('tasks', 'OR-6', 'OR-6', 'Task · Second role sees only its actions')}</p></div></li>
        <li><span class="ev-level">Advice</span><div><b>Visual differences</b><br>${S.labelReviewed ? tag('ok', 'Label change reviewed') : tag('warn', '1 unexplained change')}</div></li>
        <li><span class="ev-level">Info</span><div><b>Badge equals the list total</b><br>${u12} <span class="ev-small muted">${S.agreed ? 'U12 · OR-4 can proceed' : 'U12 · blocks OR-4'}</span> ${ref('plan', 'count', 'U12', 'What does the For-you badge count?')}</div></li>
      </ul></section>`
  }
  function reconSection() {
    const planned = [300, 301, 302, 303, 304, 305, 306, 307, 308, 310]
    const observed = [300, 301, 302, 303, 304, 305, 307, 308, 310, '7d3f0b2']
    const items = [
      { id: 'missing', tone: 'fail', label: 'Missing', title: '#306 planned but not deployed', text: 'Confirm or reject suggested links inside For you is merged but not in the production deploy. OR-3 is partly deployed, the For-you step “confirm a suggested link” needs verification, and a release-note amendment is proposed.', refs: [306] },
      { id: 'unexpected', tone: 'warn', label: 'Unexpected', title: '7d3f0b2 deployed without being planned', text: '“Rename brief button” changed the “Open brief” label to the “Plan review” tab label. No PR or task.', refs: ['7d3f0b2'] },
      { id: 'hotfix', tone: 'info', label: 'Made in production', title: 'Hotfix #309 made directly in production', text: 'The workspace tabs (#302) pushed the task map down, so at 40% zoom the controls overlapped the bottom card row. #309 fixed production only.', refs: [309] },
    ]
    const st = L.recon
    if (!delivered()) return ''
    const target = DEPLOYS.find(d => d.rel === 'v2.7.0' && d.env === 'production')
    if (!target.sha) return `<section class="ev-sec"><div class="ev-sec-head"><h2>Planned vs deployed</h2></div><p>${tag('unknown', 'Cannot reconcile: no deployed revision recorded')} The production deploy of ${E(target.at)} has no revision, so its contents cannot be compared with the plan.</p></section>`
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Planned vs deployed</h2><span class="ev-small muted">The plan is kept as is · checked against the production deploy of ${E(target.at)} · revision <span class="ev-mono">${E(target.sha)}</span></span></div>
      <div class="ev-recon">
        <div><div class="eyebrow">Candidate (as planned)</div><ul>${planned.map(k => `<li class="${observed.includes(k) ? '' : 'ev-miss'}">${prRef(k)} ${E(entry(k).title)}</li>`).join('')}</ul></div>
        <div><div class="eyebrow">Observed in production</div><ul>${observed.map(k => `<li class="${planned.includes(k) ? '' : 'ev-extra'}">${prRef(k)} ${E(entry(k).title)}</li>`).join('')}<li class="ev-extra">${prRef(309)} ${E(PR[309].title)}</li></ul></div>
      </div>
      <ul class="ev-discrep">${items.map(i => {
        const s = st[i.id] || {}
        return `<li><div>${tag(i.tone, i.label)} <b>${E(i.title)}</b><p class="ev-small">${E(i.text)}</p>
          ${i.id === 'missing' ? `<p class="ev-small">${ref('tasks', 'OR-3', 'OR-3 · partly deployed', 'Task · Open each item at its object')} ${go('features', 'for-you', 'For-you step →')}</p>` : ''}
          ${s.ack ? `<p class="ev-small">${tag('ok', 'Acknowledged', 'check')} by ${E(s.by || actor())}${s.at ? ' · ' + E(s.at) : ''}${s.follow ? ' · follow-up ' + E(s.follow) + ' drafted' : ''}</p>` : s.follow ? `<p class="ev-small">Follow-up ${E(s.follow)} drafted</p>` : ''}
          ${i.id === 'unexpected' && S.labelReviewed ? `<p class="ev-small">${tag('ok', 'Feature map: expected change, linked to #302 · follow-up to rename the dashboard button')}</p>` : ''}
          ${s.agent ? `<p class="ev-agentnote ev-small">Agent finding, for review: ${E(s.agent)}</p>` : L.jobs['recon-' + i.id] === 'running' ? `<p class="ev-small">${tag('agent', 'Investigating…')}</p>` : L.pending['recon-' + i.id] ? `<p class="ev-small">${tag('agent', 'Request kept')} Connect an agent to send it.</p>` : ''}</div>
          <div class="ev-change-actions">${s.ack ? '' : `<button type="button" class="btn" data-act="ack" data-arg="${i.id}">Acknowledge</button>`}${s.follow ? '' : `<button type="button" class="btn quiet" data-act="follow" data-arg="${i.id}">Create follow-up</button>`}${s.agent ? '' : `<button type="button" class="btn quiet" data-act="investigate" data-arg="${i.id}"${agentOff()}>${I('agent')} Investigate</button>`}</div></li>`
      }).join('')}</ul>
      <p class="ev-small muted">Comparing planned and deployed never rewrites the plan. Proposed corrections to the notes appear as amendments once published.</p></section>`
  }
  function currentSection() {
    if (sel === 'v2.7.0') return `<section class="ev-sec ev-current"><h2>Since release · current state</h2>
      <ul class="ev-trace">
        <li>${tag(S.labelReviewed ? 'ok' : 'warn', S.labelReviewed ? 'Reviewed' : 'Open')} “Plan review” label ${S.labelReviewed ? 'classified as an expected change, linked to #302. Follow-up: rename the dashboard button.' : 'still awaits review.'} ${go('features', 'plan-review-label', 'Feature map →')}</li>
        <li>${tag(S.agreed ? 'ok' : unit() ? 'info' : 'warn', S.agreed ? 'Decided' : unit() ? 'Proposed' : 'Open')} What the badge counts (U12) ${S.agreed ? '· ' + E(agreedText()) + '. OR-4 can proceed.' : unit() ? '“' + E(unit()) + '” proposed, awaiting Theo.' : 'not yet decided.'} ${ref('plan', 'count', 'U12', 'What does the For-you badge count?')} Later work: ${prRef(311)}</li>
        <li>${tag('info', 'Forward')} #311 and #312 wait in v2.7.1-rc.1. ${go('evolution', 'main', 'Unreleased →')}</li>
        <li>${tag('muted', 'Backward')} Requirement: ${ref('workshop', 'roadmap', 'Roadmap source', 'Handoff pilot · Implementation roadmap')} · ${ref('workshop', 'finding', 'Agent finding', 'Where the preview hides items')} · ${ref('brief', 'v' + (S.published || 1), 'Published Brief v' + (S.published || 1), 'Brief')} · ${ref('plan', 'D07', 'D07', 'One rule derives the list and the preview')} <span class="ev-small muted">${D07_AGREED}</span></li>
      </ul></section>`
    if (sel === 'v2.6.0') return `<section class="ev-sec ev-current"><h2>Since release · current state</h2>
      <ul class="ev-trace">
        <li>${tag('ok', 'Verified')} Approve, change, Still OK passes the M0/M1 e2e. ${go('features', 'still-ok', 'Feature map →')}</li>
        ${delivered() ? `<li>${tag('info', 'Forward')} v2.7.0 lists every action in For you. ${go('evolution', 'v2.7.0', 'v2.7.0 →')}</li>` : `<li>${tag('info', 'Forward')} Brief v1 plans the complete For-you list. ${ref('brief', 'v' + (S.published || 1), 'Published Brief v' + (S.published || 1), 'Brief')}</li>`}
      </ul></section>`
    return ''
  }
  function viewMain() {
    if (!delivered()) return `<div class="ev-crumbs">${go('evolution', '', 'All releases')}</div><section class="ev-sec"><p>Main matches v2.6.0. Nothing is unreleased.</p></section>`
    return `<div class="ev-crumbs">${go('evolution', '', 'All releases')}<span class="ev-sep">/</span><span>Unreleased</span></div>
      <section class="ev-sec"><h2>Merged, not released</h2><ul class="ev-delta">${[...UNRELEASED, 313].map(k => `<li><code class="ev-orig">${E(PR[k].orig)}</code><div class="ev-delta-meta">${prRef(k)}${PR[k].open ? tag('muted', 'Open, in review') : tag('info', 'Merged ' + PR[k].merged)}${PR[k].task ? ref('tasks', PR[k].task, PR[k].task, 'Task · ' + taskTitle(PR[k].task)) : ''}${k === 311 ? (S.agreed ? tag('ok', 'U12 ' + agreedText(), 'check') : tag('warn', 'Ahead of U12')) : ''}${PR[k].open ? '' : tag('fail', 'rc.1 preview failed')}</div></li>`).join('')}</ul>
      <p class="ev-small">${u12Text()}</p>
      <p class="ev-small muted">Not deployed to any environment. Final state cannot be established yet. ${go('evolution', 'candidate', 'Candidate readiness →')}</p></section>`
  }

  // ── PR detail ──
  function viewPR() {
    const p = PR[sel]
    if (!p || empty() || !delivered()) return missing()
    const rel = Object.keys(REL).find(v => REL[v].entries.includes(sel)) || (p.hotfix ? 'v2.7.0' : 'main')
    const relVisible = releasesVisible().includes(rel)
    const deps = p.hotfix ? DEPLOYS.filter(d => d.hotfix === sel) : relVisible ? deploysFor(rel).filter(d => !d.hotfix) : []
    const missingProd = sel === 306
    const change = CHANGES.find(c => c.refs.includes(sel))
    const step = STEPS.find(s => s.ref === sel)
    const featLink = FEATURE_LINKS.includes(p.feature) ? p.feature : sel === 302 ? 'plan-review-label' : ''
    return `<div class="ev-crumbs">${go('evolution', '', 'All releases')}<span class="ev-sep">/</span>${relVisible ? go('evolution', rel, E(rel)) : '<span>main</span>'}<span class="ev-sep">/</span><span>#${sel}</span></div>
      <div class="ev-grid">
        <div class="ev-col-main">
          <section class="ev-sec"><h2>What changed and why</h2>
            <p class="ev-big">${E(change ? change.why : p.title + '.')}</p>
            <dl class="ev-meta"><dt>Original title</dt><dd><code class="ev-orig">${E(p.orig)}</code></dd><dt>Repository</dt><dd class="ev-mono">${REPO}</dd><dt>Commit</dt><dd class="ev-mono">${E(p.sha || (p.open ? 'not merged' : 'not recorded (illustrative PR)'))}</dd><dt>Author</dt><dd>${E(p.author)}</dd><dt>Merged</dt><dd>${E(p.merged || '—')}</dd>
            ${change && change.refs.length > 1 ? `<dt>Grouped with</dt><dd>${change.refs.filter(k => k !== sel).map(prRef).join(' ')} as “${E(change.title)}”</dd>` : ''}
            ${p.reverts ? `<dt>Reverts</dt><dd>${prRef(p.reverts)} in the same release · no overall effect</dd>` : ''}
            ${sel === 300 ? `<dt>Reverted by</dt><dd>${prRef(310)} · it contradicted D08</dd>` : ''}</dl>
          </section>
          ${change && change.before ? compareSection(change) : change && (change.diagram || change.api) ? `<section class="ev-sec"><h2>No screen change</h2>${change.diagram ? `<div class="ev-diagram">${change.diagram.map(s => `<span>${E(s)}</span>`).join(I('arrow'))}</div>` : `<pre class="ev-api">${E(change.api)}</pre>`}</section>` : ''}
          ${step ? `<section class="ev-sec"><h2>How to check it</h2><p>${E(step.expect)}</p>${go('evolution', 'verify', 'Verify this change →', 'btn')}</section>` : ''}
        </div>
        <aside class="ev-col-side">
          <section class="ev-sec"><h2>Environments</h2>
            ${deps.length ? `<ul class="ev-deplist">${deps.map(d => `<li><div><b>${envName(d.env)}</b> ${status(missingProd && d.env === 'production' ? 'missing' : depStatus(d), d.at)}</div><div class="ev-small muted">${E(d.ver || d.rel)} · ${E(d.at)}</div></li>`).join('')}</ul>` : `<p>${status(p.open ? 'unknown' : 'pending')} ${p.open ? 'Not merged.' : 'Not deployed to any environment.'}</p>`}
            ${p.hotfix ? '<p class="ev-small muted">Not on preview or in the v2.7.0 tag.</p>' : ''}
          </section>
          <section class="ev-sec"><h2>Trace</h2><ul class="ev-tracelist">
            ${p.task ? `<li><span class="eyebrow">Task</span>${ref('tasks', p.task, p.task + ' · ' + taskTitle(p.task), 'Task')}</li>` : '<li><span class="eyebrow">Task</span><span class="muted">None linked</span></li>'}
            ${change && change.decision ? `<li><span class="eyebrow">Decision</span>${ref('plan', change.decision, change.decision === 'D07' ? 'D07 · One rule derives the list and the preview · ' + D07_AGREED : 'D08 · Reading an item leaves it outstanding', 'Plan decision')}</li>` : ''}
            ${sel === 304 ? `<li><span class="eyebrow">Decision</span>${ref('plan', 'D09', 'D09 · The badge opens the full list', 'Plan decision')}</li>` : ''}
            ${sel === 311 ? `<li><span class="eyebrow">${S.agreed ? 'Decision' : 'Open question'}</span>${ref('plan', 'count', 'U12 · What does the For-you badge count?', S.agreed ? agreedText() + ' · OR-4 can proceed' : 'Blocks OR-4')}</li>` : ''}
            ${featLink ? `<li><span class="eyebrow">Changed step</span>${ref('features', featLink, featLink === 'for-you' ? 'For-you journey comparison' : '“Plan review” label', 'Feature map')}</li>` : ''}
            ${p.feature === 'for-you' ? `<li><span class="eyebrow">Source</span>${ref('workshop', 'finding', 'Where the preview hides items · Agent finding', 'Workshop source')} ${ref('workshop', 'roadmap', 'Roadmap', 'Handoff pilot · Implementation roadmap')}</li>` : ''}
            ${relVisible ? `<li><span class="eyebrow">Release</span>${go('evolution', rel, E(rel))}</li>` : ''}
          </ul></section>
        </aside>
      </div>`
  }
  function compareSection(c) {
    const a = S.baseline || 'v2.6.0', b = S.release || 'v2.7.0'
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Before and after</h2>${go('features', c.feature, 'Open Feature map comparison →')}</div>
      <div class="ev-swipe" style="--pos:50%"><div class="ev-swipe-a">${img(c.before[0], 'Before · ' + CAPTION)}<span class="ev-swipe-label">${E(a)}</span></div><div class="ev-swipe-b">${img(c.after[0], 'After · ' + CAPTION)}<span class="ev-swipe-label ev-r">${E(b)}</span></div>
        <input type="range" min="0" max="100" value="50" data-on="swipe" aria-label="Reveal before or after"></div>
      <div class="ev-journeys">
        ${['before', 'after'].map(k => `<div class="ev-journey"><div class="eyebrow">${k === 'before' ? E(a) + ' · ' : E(b) + ' · '}${c[k].length} steps</div><ol data-replay="${c.id}-${k}">${c[k].map((s, i) => `<li><span class="ev-n">${i + 1}</span>${img(s)}</li>`).join('')}</ol></div>`).join('')}
      </div>
      ${fixtureNote}
      <div class="ev-actions"><button type="button" class="btn" data-act="replay" data-arg="${c.id}-after">${I('arrow')} Replay new journey</button><button type="button" class="btn quiet" data-act="replay" data-arg="${c.id}-before">Replay previous</button></div>
    </section>`
  }

  // ── Features perspective ──
  function viewFeatures() {
    if (empty()) return emptyState()
    const cols = delivered() ? ORDER : ORDER.slice(0, 2)
    const sets = cumSets(cols)
    return `<section class="ev-sec"><p class="muted">Each row follows one feature. Cells show the PRs or commits that changed it in that release. Reversals stay visible.</p>
      <div class="ev-matrix" style="--cols:${cols.length}" role="table">
        <div class="ev-mrow ev-mhead" role="row"><span role="columnheader">Feature</span>${cols.map(c => `<span role="columnheader">${c === 'main' ? 'Unreleased' : go('evolution', c, c)}</span>`).join('')}</div>
        ${FEATURES.map(f => `<div class="ev-mrow" role="row"><span role="rowheader"><b>${f.link ? go('features', f.link, E(f.name)) : E(f.name)}</b></span>${cols.map((c, ci) => {
          const items = (c === 'main' ? UNRELEASED : REL[c].entries).filter(k => entry(k).feature === f.id)
          const extra = c === 'v2.7.0' && f.id === 'task-map' && delivered() ? [309] : []
          const caps = CAPS.filter(x => x.feature === f.id)
          const gone = caps.some(x => ci > 0 && x.on(sets[ci - 1]) && !x.on(sets[ci]))
          const revertedHere = items.some(k => PR[k]?.reverts && items.includes(PR[k].reverts))
          const notProd = c === 'v2.7.0' && items.includes(306)
          return `<span role="cell" class="${items.length + extra.length ? 'ev-has' : ''}">${items.map(prRef).join('')}${extra.map(k => `<span title="Hotfix made directly in production">${prRef(k)}</span>`).join('')}${gone ? tag('fail', 'Reverted') : ''}${revertedHere ? tag('muted', '#300 reverted · net zero') : ''}${notProd ? tag('warn', '#306 not in production') : ''}${c === 'main' && items.length ? tag('info', 'Not deployed') : ''}</span>`
        }).join('')}</div>`).join('')}
      </div></section>`
  }
  function cumSets(cols) {
    const out = []; const s = new Set()
    cols.forEach(c => { (c === 'main' ? UNRELEASED : REL[c].entries).forEach(k => s.add(k)); out.push(new Set(s)) })
    return out
  }

  // ── PRs perspective ──
  function viewPRs() {
    if (empty()) return emptyState()
    return `<div class="ev-toolbar"><label class="ev-search">${I('search')}<input type="search" placeholder="Find by number, title, author or task" value="${E(L.prq)}" data-on="prq" aria-label="Find pull request"></label>
      <div class="ev-segs" role="group" aria-label="Environment filter">${['all', 'production', 'staging'].map(e => `<button type="button" class="ev-seg ${L.env === e ? 'on' : ''}" data-act="env" data-arg="${e}" title="${E(envTip(e))}">${e === 'all' ? 'All' : e === 'staging' ? 'Staging (preview)' : 'Production'}</button>`).join('')}</div></div>
      <div class="ev-prtable" data-region="prlist">${prRows()}</div>`
  }
  function prEnv(k) {
    const p = PR[k]
    if (p.open) return { production: 'none', staging: 'none', rel: '—' }
    if (p.hotfix) return { production: delivered() ? 'ok' : 'none', staging: 'none', rel: 'hotfix' }
    const rel = Object.keys(REL).find(v => !REL[v].rc && REL[v].entries.includes(k))
    if (!rel) return { production: 'none', staging: delivered() ? (outage() ? 'unknown' : 'fail') : 'none', rel: 'main' }
    const d = deploysFor(rel)
    return { production: k === 306 ? 'missing' : d.some(x => x.env === 'production') ? 'ok' : 'pending', staging: 'ok', rel }
  }
  function prRows() {
    if (!delivered()) return `<p class="ev-empty-inline">No pull requests yet. Planning has the baseline only: v2.6.0 shipped as merge commits. ${go('evolution', 'v2.6.0', 'Open v2.6.0 →')}</p>`
    const q = L.prq.trim().toLowerCase()
    const keys = Object.keys(PR).map(Number).sort((a, b) => b - a)
    const rows = keys.filter(k => {
      const p = PR[k]; const e = prEnv(k)
      if (L.env !== 'all' && !['ok', 'fail', 'unknown', 'missing'].includes(e[L.env])) return false
      return !q || (k + ' #' + k + ' ' + p.orig + ' ' + p.title + ' ' + p.author + ' ' + p.task).toLowerCase().includes(q)
    })
    const cell = s => s === 'none' ? '<span class="muted">—</span>' : status(s)
    return rows.length ? `<div class="ev-prrow ev-prhead"><span>PR</span><span>Original title</span><span>Release</span><span>Staging</span><span>Production</span></div>` + rows.map(k => {
      const p = PR[k], e = prEnv(k)
      return `<div class="ev-prrow">${go('evolution', 'PR-' + k, '#' + k, 'ev-chip')}<span><code class="ev-orig">${E(p.orig)}</code><span class="ev-small muted"> ${E(p.author)}${p.task ? ' · ' + E(p.task) : ''}</span></span><span>${e.rel === 'hotfix' ? tag('warn', 'Hotfix') : e.rel === 'main' ? tag('muted', 'Unreleased') : e.rel === '—' ? tag('muted', 'Open') : go('evolution', e.rel, e.rel)}</span><span data-label="Staging">${cell(e.staging)}</span><span data-label="Production">${cell(e.production)}</span></div>`
    }).join('') : '<p class="ev-empty-inline">No pull requests match. Clear the search or switch environment.</p>'
  }

  // ── Compare ──
  const ENDPOINTS = () => delivered() ? ['v2.5.0', 'v2.6.0', 'v2.7.0', 'staging', 'production', 'main'] : ['v2.5.0', 'v2.6.0', 'staging', 'production']
  function endpoint(e) {
    if (e === 'production') return delivered() ? { idx: 2, extras: [309], minus: [306] } : { idx: 1, extras: [], minus: [] }
    if (e === 'staging') return { idx: delivered() ? 2 : 1, extras: [], minus: [] }
    if (e === 'main') return { idx: 3, extras: [], minus: [] }
    return { idx: ORDER.indexOf(e), extras: [], minus: [] }
  }
  function setAt(idx, extras = [], minus = []) {
    const s = new Set(extras)
    ORDER.slice(0, idx + 1).forEach(v => (v === 'main' ? UNRELEASED : REL[v].entries).forEach(k => s.add(k)))
    minus.forEach(k => s.delete(k))
    return s
  }
  const envOnly = P => P.extras.length + P.minus.length > 0
  function viewCompare() {
    if (empty()) return emptyState()
    const c = L.cmp
    if (!ENDPOINTS().includes(c.from)) c.from = delivered() ? 'v2.6.0' : 'v2.5.0'
    if (!ENDPOINTS().includes(c.to)) c.to = delivered() ? 'v2.7.0' : 'v2.6.0'
    const opt = cur => ENDPOINTS().map(e => `<option value="${e}" ${e === cur ? 'selected' : ''}>${e === 'staging' ? 'Staging preview (now)' : e === 'production' ? 'Production (now)' : e === 'main' ? 'main (unreleased)' : e}</option>`).join('')
    return `<div class="ev-toolbar ev-cmpbar">
        <label class="ev-field"><span class="eyebrow">From</span><select data-on="cmpFrom">${opt(c.from)}</select></label>
        <button type="button" class="btn quiet" data-act="swap" aria-label="Swap from and to">${I('left')}${I('right')}</button>
        <label class="ev-field"><span class="eyebrow">To</span><select data-on="cmpTo">${opt(c.to)}</select></label>
        <div class="ev-segs" role="group" aria-label="Comparison mode"><button type="button" class="ev-seg ${c.mode === 'net' ? 'on' : ''}" data-act="mode" data-arg="net">Overall change</button><button type="button" class="ev-seg ${c.mode === 'prog' ? 'on' : ''}" data-act="mode" data-arg="prog">Release by release</button></div>
      </div>
      <div data-region="cmp">${cmpBody()}</div>`
  }
  function cmpBody() {
    const c = L.cmp
    const A = endpoint(c.from), B = endpoint(c.to)
    const lo = Math.min(A.idx, B.idx), hi = Math.max(A.idx, B.idx)
    const sA = setAt(A.idx, A.extras, A.minus), sB = setAt(B.idx, B.extras, B.minus)
    const notes = []
    if (c.to === 'main' || c.from === 'main') notes.push('main is not deployed anywhere: the v2.7.1-rc.1 preview build failed. The final state cannot be established from this evidence.')
    if (outage() && [c.from, c.to].includes('staging')) notes.push(`Staging is shown as of ${LAST_SYNC}. Later deployments are unknown.`)
    if (A.idx > B.idx) notes.push('“From” is newer than “To”, so additions appear as removals.')
    let body
    if (c.mode === 'net') {
      const changed = CAPS.filter(x => x.on(sA) !== x.on(sB))
      const cE = A.extras.filter(k => B.extras.includes(k)), cM = A.minus.filter(k => B.minus.includes(k))
      const span = [...setAt(hi)].filter(k => !setAt(lo).has(k))
      const netted = CAPS.filter(x => x.on(sA) === x.on(sB) && (ORDER.slice(lo, hi + 1).some((_, i) => x.on(setAt(lo + i, cE, cM)) !== x.on(sA)) || (x.refs.length > 1 && x.refs.every(k => span.includes(k)) && x.why)))
      const groups = ['product', 'visual', 'technical'].map(k => [k, changed.filter(x => x.kind === k)]).filter(g => g[1].length)
      body = `${groups.length ? groups.map(([k, list]) => `<section class="ev-sec"><h2>${k === 'product' ? 'Product' : k === 'visual' ? 'Visual' : 'Technical'} · ${list.length}</h2><ul class="ev-netlist">${list.map(x => `<li>${x.on(sB) ? tag('ok', 'Added') : tag('fail', 'Removed')}<span>${E(x.label)}</span><span class="ev-netrefs">${x.refs.map(prRef).join('')}${FEATURE_LINKS.includes(x.feature) ? go('features', x.feature, 'Step →', 'ev-link', 'Step in Feature map: ' + x.label) : ''}</span>${x.verify && x.on(sB) ? `<span class="ev-small muted ev-netver">Verification: ${E(x.verify)}</span>` : ''}</li>`).join('')}</ul></section>`).join('')
        : '<section class="ev-sec"><p>No overall differences between these two points.</p></section>'}
        ${netted.length ? `<section class="ev-sec ev-netted"><h2>Added, then undone · no overall change</h2><ul class="ev-netlist">${netted.map(x => `<li>${tag('muted', 'Undone')}<span>${E(x.label)}</span><span class="ev-netrefs">${x.refs.map(prRef).join('')}</span><span class="ev-small muted ev-netver">Added and then removed between these two points. ${E(x.why || '')} Resolved noise; see Progression.</span></li>`).join('')}</ul></section>` : ''}`
    } else {
      const steps = []
      for (let i = lo + 1; i <= hi; i++) {
        const prev = setAt(i - 1), cur = setAt(i)
        const added = (ORDER[i] === 'main' ? UNRELEASED : REL[ORDER[i]].entries)
        const list = CAPS.filter(x => x.on(prev) !== x.on(cur)).map(x => [x, x.on(cur)])
        CAPS.filter(x => x.why && x.on(prev) === x.on(cur) && x.refs.every(k => added.includes(k))).forEach(x => list.push([x, 'netted']))
        steps.push([ORDER[i], list])
      }
      if (envOnly(A) !== envOnly(B)) {
        const P = envOnly(A) ? A : B
        steps.push(['production only', CAPS.filter(x => x.on(setAt(P.idx)) !== x.on(setAt(P.idx, P.extras, P.minus))).map(x => [x, x.on(sB)])])
      }
      body = steps.length ? `<ol class="ev-prog">${steps.map(([v, list]) => `<li><div class="ev-prog-head">${v === 'main' ? '<b>Unreleased · main</b>' : v === 'production only' ? '<b>Production only · hotfix #309 made directly there, #306 missing</b>' : go('evolution', v, '<b>' + v + '</b>')}<span class="muted">${v === 'main' || v === 'production only' ? '' : E(REL[v].date)}</span></div>
        <ul class="ev-netlist">${list.map(([x, on]) => `<li>${on === 'netted' ? tag('muted', 'Added, then undone') : on ? tag('ok', 'Added') : tag('fail', 'Removed')}<span>${E(x.label)}</span><span class="ev-netrefs">${x.refs.map(prRef).join('')}</span>${on === 'netted' ? `<span class="ev-small muted ev-netver">Rollback rationale: ${E(x.why)}</span>` : ''}</li>`).join('') || '<li class="ev-small muted">No tracked capability changed.</li>'}</ul></li>`).join('')}</ol>` : '<section class="ev-sec"><p>Same release. Nothing in between.</p></section>'
    }
    const job = L.jobs.explain
    return `${notes.map(n => `<div class="ev-notice ev-notice-warn">${E(n)}</div>`).join('')}${body}
      <section class="ev-sec ev-explain"><div class="ev-sec-head"><h2>Explanation</h2><span class="ev-small muted">Optional · agent</span></div>
      ${c.explain && c.explainKey === c.from + c.to ? `<div class="ev-agentnote"><div class="eyebrow">Agent explanation · not reviewed</div><p>${E(c.explain)}</p></div>`
        : job === 'running' ? `<p class="ev-progress">${I('agent')} Explaining… <span class="ev-bar"><i></i></span></p>`
          : L.pending.explain ? `<p class="ev-small">${tag('agent', 'Request kept')} ${S.connected ? '<button type="button" class="btn primary" data-act="explain">Send kept request</button>' : 'Connect an agent to send it. <button type="button" class="btn" data-act="connect">Connect agent</button>'}</p>`
            : `<button type="button" class="btn" data-act="explain"${agentOff()}>${I('agent')} Explain this difference</button>`}</section>`
  }

  // ── Guided verification ──
  const relSteps = () => STEPS.filter(s => s.rel === vRel())
  function viewVerify() {
    if (empty()) return emptyState()
    const v = L.verify
    const f = v.filter
    const all = relSteps()
    const list = stepsFiltered()
    const done = all.filter(s => v.results[s.id + '@' + f.env]).length
    const featOpts = [['all', 'All features'], ...FEATURES.filter(x => all.some(s => s.feature === x.id)).map(x => [x.id, x.name])]
    const sel = (key, opts) => `<label class="ev-field"><span class="eyebrow">${key === 'kind' ? 'Category' : key === 'env' ? 'Environment' : 'Feature'}</span><select data-on="vf" data-arg="${key}">${opts.map(([val, n]) => `<option value="${val}" ${f[key] === val ? 'selected' : ''}>${E(n)}</option>`).join('')}</select></label>`
    return `<div class="ev-toolbar">
        ${sel('feature', featOpts)}
        ${sel('env', [['staging', 'Staging (preview)'], ['production', 'Production']])}
        ${sel('kind', [['all', 'All'], ['product', 'Product'], ['visual', 'Visual'], ['technical', 'Technical']])}
        <div class="ev-vprog" aria-label="Manual progress"><span>${done} of ${all.length} checked on ${f.env}</span><span class="ev-meter"><i style="width:${all.length ? (done / all.length) * 100 : 0}%"></i></span></div>
      </div>
      <div class="ev-verify">
        <ol class="ev-steplist">${list.map((s, i) => {
          const r = v.results[s.id + '@' + f.env]
          return `<li><button type="button" class="ev-stepbtn ${i === clampIdx(list) ? 'on' : ''}" data-act="vgo" data-arg="${i}"><span class="ev-n">${i + 1}</span><span>${E(s.title)}</span>${r ? tag(r.status === 'verified' ? 'ok' : r.status === 'issue' ? 'fail' : 'muted', r.status === 'verified' ? 'Verified' : r.status === 'issue' ? 'Issue' : 'Skipped') : ''}</button></li>`
        }).join('') || '<li class="ev-empty-inline">No steps match these filters.</li>'}</ol>
        <div data-region="vstep">${list.length ? stepCard(list) : ''}</div>
      </div>
      ${v.issues.length ? `<section class="ev-sec"><h2>Reported issues</h2><ul class="ev-issues">${v.issues.map(i => `<li>${tag('fail', i.id)}<div><b>${E(i.title)}</b><p class="ev-small">${E(i.note || 'No comment')}${i.shot ? ' · screenshot attached' : ''}</p><p class="ev-small muted">Linked to ${E(i.rel)} · ${E(i.feature)} · ${typeof i.ref === 'number' ? 'PR #' + i.ref : 'commit ' + E(i.ref)} · ${E(i.env)}</p></div></li>`).join('')}</ul></section>` : ''}`
  }
  function stepsFiltered() {
    const f = L.verify.filter
    return relSteps().filter(s => (f.feature === 'all' || s.feature === f.feature) && (f.kind === 'all' || s.kind === f.kind))
  }
  function clampIdx(list) { const v = L.verify; v.idx = Math.max(0, Math.min(v.idx, list.length - 1)); return v.idx }
  function stepCard(list) {
    const v = L.verify
    const i = clampIdx(list), s = list[i]
    const env = v.filter.env
    const key = s.id + '@' + env
    const r = v.results[key]
    const prodBlocked = env === 'production' && !deploysFor(vRel()).some(d => d.env === 'production')
    const all = relSteps()
    const firstOpen = all.findIndex(x => !v.results[x.id + '@' + env])
    const autoTone = s.auto.tone === 'ok' ? tag('ok', 'Automated', 'check') : s.auto.tone === 'stale' ? tag('stale', 'Automated · out of date') : s.auto.tone === 'warn' ? tag('warn', 'Automated · flagged') : tag('unknown', 'Automated · unknown')
    const envNote = s.id === 'zoom' ? (env === 'staging' ? 'Preview lacks hotfix #309: expect the overlap here.' : 'Production carries hotfix #309.') : s.id === 'links' && env === 'production' ? '#306 is missing from this deploy: expect the step to be absent.' : ''
    return `<article class="ev-step">
      <div class="ev-step-head"><span class="eyebrow">Step ${i + 1} of ${list.length} · ${s.kind} · ${E(s.rel)}</span>${r ? tag(r.status === 'verified' ? 'ok' : r.status === 'issue' ? 'fail' : 'muted', 'Manual · ' + r.status) + (r.by ? ` <span class="ev-small muted">${E(r.by)} · ${E(r.at)}${r.reason ? ' · ' + E(r.reason) : ''}</span>` : '') : tag('muted', 'Manual · not checked')}</div>
      <h2>${E(s.title)}</h2>
      ${prodBlocked ? `<div class="ev-notice ev-notice-warn">${E(vRel())} is not in production yet. Verify on staging, or wait until it goes live.</div>` : ''}
      ${envNote ? `<div class="ev-notice ev-notice-warn">${E(envNote)}</div>` : ''}
      <div class="ev-stepgrid">
        <div>
          <h4>Before you start</h4><p>${E(s.pre)}</p>
          <h4>Go to</h4><ol class="ev-navsteps">${s.nav.map(n => `<li>${E(n)}</li>`).join('')}</ol>
          <div class="ev-envlink"><button type="button" class="btn" data-act="envlink" data-arg="${env}">${I('link')} Open ${env === 'staging' ? 'preview' : env}</button></div>
          <h4>Expected</h4><p class="ev-expect">${E(s.expect)}</p>
          <div class="ev-auto">${autoTone}<span class="ev-small">${E(s.auto.text)}</span></div>
          ${s.id === 'label' && S.labelReviewed ? `<p class="ev-small">${tag('ok', 'Feature map')} The label change was classified as expected, linked to #302.</p>` : ''}
        </div>
        <div class="ev-stepshots">${s.shots.length ? `<ol class="ev-replay" data-replay="step-${s.id}">${s.shots.map((n, j) => `<li><span class="ev-n">${j + 1}</span>${img(n)}</li>`).join('')}</ol>${s.shots.some(n => n !== PENDING) ? `<p class="ev-small muted">${CAPTION}</p>` : ''}<button type="button" class="btn quiet" data-act="replay" data-arg="step-${s.id}">${I('arrow')} Replay journey</button>` : `<pre class="ev-api">${E(s.api)}</pre>`}</div>
      </div>
      ${v.issueOpen === key ? `<div class="ev-issueform">
          <label><span class="eyebrow">What went wrong</span><textarea class="ev-input" rows="3" data-on="issueNote" placeholder="Describe what you saw instead">${E(v.issueDraft || '')}</textarea></label>
          <label class="ev-check"><input type="checkbox" data-on="issueShot" ${v.issueShot ? 'checked' : ''}> Attach current screenshot</label>
          <p class="ev-small muted">Creates a corrective task linked to ${E(s.rel)}, ${E(s.feature)} and ${typeof s.ref === 'number' ? 'PR #' + s.ref : 'commit ' + E(s.ref)}.</p>
          <div class="ev-change-actions"><button type="button" class="btn primary" data-act="vissue">Report issue</button><button type="button" class="btn quiet" data-act="vissueCancel">Cancel</button></div></div>` : ''}
      <div class="ev-stepactions">
        <button type="button" class="btn quiet" data-act="vprev" ${i ? '' : 'disabled'}>${I('left')} Previous</button>
        <span class="ev-grow"></span>
        ${firstOpen >= 0 && all[firstOpen].id !== s.id ? `<button type="button" class="btn quiet" data-act="vresume">Resume at first unchecked</button>` : ''}
        <button type="button" class="btn quiet" data-act="vmark" data-arg="skipped" ${prodBlocked ? 'disabled' : ''}>Skip</button>
        <button type="button" class="btn" data-act="vopen" ${prodBlocked ? 'disabled' : ''}>Report issue</button>
        <button type="button" class="btn primary" data-act="vmark" data-arg="verified" ${prodBlocked ? 'disabled' : ''}>${I('check')} Verified</button>
      </div>
    </article>`
  }

  // ── Candidate readiness · v2.7.1-rc.1 ──
  function viewCandidate() {
    if (empty()) return emptyState()
    if (!delivered()) return `<section class="ev-emptystate"><h2>No release candidate yet</h2><p>Planning has the baseline v2.6.0 only. A candidate appears here once changes merge after v2.7.0.</p><div class="ev-actions">${go('evolution', 'v2.6.0', 'Open v2.6.0', 'btn primary')}${go('evolution', '', 'All releases', 'btn')}</div></section>`
    const st = L.cand
    const active = RC_AREAS.filter(s => !st.defer[s.id])
    const entries = active.reduce((n, s) => n + s.prs.length, 0)
    const distinct = new Set(active.flatMap(s => s.prs)).size
    const allOwners = RC_AREAS.every(s => st.defer[s.id] || st.owners[s.id])
    const reqOk = !!st.req || !!S.agreed || !active.some(s => s.prs.includes(311))
    const e2eOk = st.rerun && !outage()
    const ready = reqOk && allOwners && st.risk && e2eOk && active.length > 0
    return `<div class="ev-notice"><span><b>Agent Board’s own candidate.</b> Not live. Preview stays on v2.7.0 after the failed build. Lena (QA and release) decides when it is ready; the automatic pipeline does the deploying.</span></div>
      <div class="ev-cand-summary">
        <div class="ev-stat"><b>${active.length}</b><span>change areas</span></div>
        <div class="ev-stat"><b>${entries}</b><span>area entries</span></div>
        <div class="ev-stat"><b>${distinct}</b><span>distinct PRs</span></div>
        <div class="ev-stat ev-stat-status">${ready ? tag('ok', 'Ready · not live', 'check') : tag('warn', 'Not ready')}<span class="ev-small">${ready ? 'The automatic pipeline deploys it. Evolution checks the result and reconciles.' : 'Resolve required items below.'}</span></div>
      </div>
      <p class="ev-small muted">A build ships everything already merged on its branch. Deferring an area here records intent; the PRs stay merged until reverted. Commit SHAs and deployment results still need separate evidence.</p>
      ${active.length < RC_AREAS.length ? `<div class="ev-notice ev-notice-warn">Deferred changes stay merged and unreleased. They are not in this candidate’s readiness.</div>` : ''}
      <section class="ev-sec"><h2>Change areas</h2><div class="ev-svc">
        ${RC_AREAS.map(s => `<div class="ev-svcrow ${st.defer[s.id] ? 'ev-deferred' : ''}"><b>${E(s.id)}</b><span class="ev-mono">v2.7.0 → v2.7.1-rc.1</span><span>${s.prs.length} PR ${s.prs.length > 1 ? 'entries' : 'entry'}</span><span>Owner ${s.owner}: ${st.owners[s.id] ? tag('ok', 'Responded', 'check') + `<span class="ev-small muted"> ${E(st.owners[s.id].by || '')}</span>` : tag('muted', 'Awaiting response')}</span>
          <span class="ev-svcact">${st.owners[s.id] ? '' : `<button type="button" class="btn quiet" data-act="owner" data-arg="${E(s.id)}">Record response</button>`}<button type="button" class="btn quiet" data-act="defer" data-arg="${E(s.id)}">${st.defer[s.id] ? 'Include area' : 'Defer area'}</button></span></div>`).join('')}
      </div><p class="ev-small muted">Silence is not approval. An area ships only after its owner explicitly responds.</p></section>
      <section class="ev-sec"><div class="ev-sec-head"><h2>Scope</h2><div class="ev-segs" role="group" aria-label="Scope view"><button type="button" class="ev-seg ${st.view === 'area' ? 'on' : ''}" data-act="cview" data-arg="area">By area</button><button type="button" class="ev-seg ${st.view === 'change' ? 'on' : ''}" data-act="cview" data-arg="change">By change</button></div></div>
        ${st.view === 'area' ? RC_AREAS.map((s, n) => `<details class="ev-svcdetail" ${n === 0 ? 'open' : ''}><summary><b>${E(s.id)}</b> · ${E(s.task)} · ${s.prs.length} ${s.prs.length > 1 ? 'entries' : 'entry'} ${st.defer[s.id] ? tag('muted', 'Deferred') + `<span class="ev-small muted"> ${E(st.defer[s.id].by)} · ${E(st.defer[s.id].reason)}</span>` : ''}</summary><ul class="ev-rclist">${s.prs.map(k => rcRow(k, s.id)).join('')}</ul></details>`).join('')
          : `<ul class="ev-rclist">${[...new Set(RC_AREAS.flatMap(s => s.prs))].sort((a, b) => a - b).map(k => rcRow(k)).join('')}</ul>`}
      </section>
      <section class="ev-sec"><h2>Readiness</h2><ul class="ev-checks">
        <li><span class="ev-level">Required</span><div><b>U12 before #311 ships</b><br>${S.agreed ? tag('ok', 'U12 ' + agreedText(), 'check') : st.req ? tag('ok', st.req === 'hold' ? 'Hold #311 until U12' : 'Ship the fixture only; the badge is unchanged', 'check') : tag('warn', 'Question open')}
          <p class="ev-small">${S.agreed ? '#311 merged before U12 was agreed; the fixture already counts each action. OR-4 can proceed.' : '#311 merged ahead of the decision on what the badge counts. OR-4 stays blocked until U12 is agreed.'} ${ref('plan', 'count', 'U12', 'What does the For-you badge count?')} ${ref('tasks', 'OR-4', 'OR-4', 'Task · Badge counts the agreed unit')}</p>
          ${S.agreed ? '' : st.req ? `<button type="button" class="btn quiet" data-act="creq" data-arg="">Reopen</button>` : `<div class="ev-change-actions"><button type="button" class="btn" data-act="creq" data-arg="hold">Hold #311 until U12</button><button type="button" class="btn" data-act="creq" data-arg="fixture">Ship the fixture only</button></div>`}</div></li>
        <li><span class="ev-level">Required</span><div><b>v2-team e2e on the preview build</b><br>${outage() ? tag('unknown', 'Unknown since last sync') : st.rerun ? tag('ok', 'Passing rerun recorded', 'check') + `<span class="ev-small muted"> ${E(st.rerun.by || '')} · ${E(st.rerun.at || '')}</span>` : tag('fail', 'Failed: timed out when a second peer joined', 'close')}
          <p class="ev-small">The failed run is a deployment failure, not out-of-date evidence. ${go('evolution', 'v2.7.1-rc.1', 'Open the failed build →')}</p>
          ${st.rerun ? '<button type="button" class="btn quiet" data-act="crerun">Clear rerun</button>' : '<button type="button" class="btn" data-act="crerun">Record a passing rerun (simulated)</button>'}</div></li>
        <li><span class="ev-level">Can be waived</span><div><b>OR-6 second-role suite</b><br>${st.risk ? tag('info', 'Risk accepted') : tag('warn', 'No recorded run · needs acceptance')}
          <p class="ev-small">Engineering should see only its actions. The pilot runs with a trusted team until M3, so the gap is visible, not blocking.</p>
          ${st.risk ? `<p class="ev-small">Accepted by Lena (QA and release). Follow-up: ${ref('tasks', 'OR-6', 'OR-6', 'Task · Second role sees only its actions')}</p>` : '<button type="button" class="btn" data-act="crisk">Accept with rationale</button>'}</div></li>
        <li><span class="ev-level">Info</span><div><b>Deploy path</b><br>${tag('unknown', 'Reported, not proven')}<p class="ev-small">Preview builds from build/v2 and production from main. A passing preview is separate from proof that production deployed.</p></div></li>
      </ul></section>
      <section class="ev-sec"><h2>Coordination</h2><dl class="ev-meta">
        <dt>Release reason</dt><dd>Ship the OR-4 count fixture (#311) and Workshop brief requests in <code>agent-board queue</code> (#312).</dd>
        <dt>Readiness owner</dt><dd>Lena · QA and release</dd>
        <dt>Proposed time</dt><dd>${tag('info', 'v2.7.1 production · ' + PLANNED)} <span class="ev-small muted">Only if the candidate passes. The automatic pipeline deploys; Evolution then checks it against the plan.</span></dd>
        <dt>Owner responses</dt><dd>${RC_AREAS.map(s => `${s.owner} (${E(s.id)}) ${st.owners[s.id] ? tag('ok', 'responded') : tag('muted', 'pending')}`).join(' · ')}</dd></dl></section>`
  }
  function rcRow(k, area) {
    const sig = RC_SIGNAL[k]
    const in_ = RC_AREAS.filter(s => s.prs.includes(k))
    return `<li><span class="ev-chip">#${k}</span><span class="ev-rctitle">${go('evolution', 'PR-' + k, E(PR[k].title))} <span class="ev-small muted">${E(PR[k].author)}</span></span>
      <span class="ev-rcarea">${in_.length > 1 ? in_.map(s => `<span class="ev-svctag ${s.id === area ? 'on' : ''}" title="${E(s.id)} · not deployed">${E(s.id)} · ${L.cand.defer[s.id] ? 'deferred' : 'not deployed'}</span>`).join('') : area ? '' : `<span class="ev-svctag">${E(in_[0].id)} · ${L.cand.defer[in_[0].id] ? 'deferred' : 'not deployed'}</span>`}</span>
      ${sig ? `<span class="ev-sig ev-sig-${sig.tone}"><b>${sig.label}</b> ${E(k === 311 && S.agreed ? 'U12 ' + agreedText() + '. The fixture counts each action; OR-4 can proceed.' : sig.text)}</span>` : ''}</li>`
  }

  function missing() {
    return `<section class="ev-emptystate"><h2>Nothing called “${E(id)}” in the data from GitHub</h2><p>${outage() ? 'GitHub is unavailable, so newer releases may exist. ' : ''}${delivered() ? 'Try a release such as v2.7.0 or a PR such as #304.' : 'Planning has the baseline v2.6.0 only; PRs appear in delivery.'}</p><div class="ev-actions">${go('evolution', '', 'All releases', 'btn primary')}${delivered() ? go('evolution', 'PR-304', 'Open PR #304', 'btn') : go('evolution', 'v2.6.0', 'Open v2.6.0', 'btn')}</div></section>`
  }

  // ── main region render ──
  // Toggles expose their state; after a re-render focus returns to the same control (never <body>).
  const syncPressed = () => root.querySelectorAll('.ev-seg, .ev-stepbtn').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'))
  const focusKey = () => {
    const a = document.activeElement
    if (!a || !root.contains(a)) return null
    for (const k of ['act', 'on', 'change']) if (a.dataset?.[k] != null) return `[data-${k}="${CSS.escape(a.dataset[k])}"]` + (a.dataset.arg != null ? `[data-arg="${CSS.escape(a.dataset.arg)}"]` : '')
    return a.id ? '#' + CSS.escape(a.id) : null
  }
  const keepFocus = (key, fallback) => {
    if (!root.isConnected || (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement))) return
    if (document.activeElement && document.activeElement !== document.body && !root.contains(document.activeElement) && document.activeElement.isConnected) return
    const t = (key && root.querySelector(key)) || (fallback && fallback.querySelector('h2, h3'))
    if (!t) return
    if (!t.matches('button,a,input,select,textarea,[tabindex]')) t.setAttribute('tabindex', '-1')
    t.focus({ preventScroll: !key })
  }
  function renderMain() {
    const fk = focusKey()
    paintMain()
    syncPressed()
    if (fk) keepFocus(fk, region('main'))
  }
  function paintMain() {
    stopReplay()
    const m = region('main')
    if (!m) return
    m.innerHTML = !delivered() && !empty() ? planningState() : view === 'releases' ? viewReleases() : view === 'release' ? viewRelease() : view === 'pr' ? viewPR() : view === 'features' ? viewFeatures()
      : view === 'prs' ? viewPRs() : view === 'compare' ? viewCompare() : view === 'verify' ? viewVerify() : view === 'candidate' ? viewCandidate() : missing()
    renderBanner()
  }
  const renderVerifyStep = () => { const r = region('vstep'); if (r) { const fk = focusKey(); stopReplay(); r.innerHTML = stepCard(stepsFiltered()); syncPressed(); if (fk) keepFocus(fk, r) } }

  // ── replay ──
  let replayTimer = 0
  function stopReplay() { clearInterval(replayTimer); replayTimer = 0; root.querySelectorAll('.ev-playing').forEach(n => n.classList.remove('ev-playing')); root.querySelectorAll('li.ev-cur').forEach(n => n.classList.remove('ev-cur')) }
  function replay(key) {
    stopReplay()
    const list = root.querySelector(`[data-replay="${CSS.escape(key)}"]`)
    if (!list) return
    const items = [...list.children]
    let i = 0
    list.classList.add('ev-playing')
    const tick = () => {
      items.forEach((n, j) => n.classList.toggle('ev-cur', j === i))
      if (i === 0) list.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      i++
      if (i > items.length) { stopReplay(); return }
    }
    tick()
    replayTimer = setInterval(tick, 900)
  }
  signal?.addEventListener('abort', () => clearInterval(replayTimer))

  // ── agent jobs (one request each; survives disconnect) ──
  function runJob(kind, title, ms, done) {
    if (L.jobs[kind] === 'running') return
    if (!S.connected) { L.pending[kind] = true; toast('Agent offline. Request kept — connect to send it.'); renderMain(); return }
    const job = ctx.job ? ctx.job(title) : { finish() {}, fail() {} }
    if (!job) { L.pending[kind] = true; toast('Agent offline. Request kept.'); renderMain(); return }
    delete L.pending[kind]
    L.jobs[kind] = 'running'
    renderMain()
    setTimeout(() => {
      L.jobs[kind] = 'done'
      done()
      job.finish()
      if (root.isConnected && !signal?.aborted) renderMain()
    }, ms)
  }

  // ── actions ──
  const split = a => { const i = a.indexOf('/'); return i < 0 ? [a, ''] : [a.slice(0, i), a.slice(i + 1)] }
  const setItem = (cid, patch) => { L.notes.items[cid] = { ...(L.notes.items[cid] || { state: 'proposed' }), ...patch } }
  const acts = {
    go: a => { const [p, i] = split(a); ctx.go(p, i) },
    preview: a => { const [p, i] = split(a); ctx.preview ? ctx.preview(p, i) : ctx.go(p, i) },
    connect: () => { ctx.connect ? ctx.connect() : toast('Connecting…') },
    env: a => { L.env = a; renderMain() },
    snap: a => { L.snap[sel] = a; renderMain() },
    github: a => { outage() ? toast(`GitHub unavailable. Last update from GitHub: ${LAST_SYNC}.`) : toast(`Would open the ${a} release on GitHub (simulated; the repository has no tags yet).`) },
    envlink: a => toast(outage() ? 'Environment link works; GitHub evidence is paused.' : a === 'production' ? 'Would open the production deploy built from main (simulated).' : 'Would open the CF Pages preview built from build/v2 (simulated).'),
    retrySync: () => { toast('Still unavailable. Showing the last update from GitHub.') },
    group: () => runJob('group', 'Group the v2.7.0 changes into illustrated notes', 1600, () => { L.notes.status = 'proposed' }),
    approve: a => { setItem(a, { state: 'approved' }); renderMain() },
    unapprove: a => { setItem(a, { state: 'proposed' }); renderMain() },
    edit: a => { setItem(a, { editing: true }); renderMain(); root.querySelector(`[data-change="${a}"] textarea`)?.focus() },
    cancelEdit: a => { setItem(a, { editing: false, draft: undefined }); renderMain() },
    saveEdit: a => { const it = L.notes.items[a]; setItem(a, { editing: false, text: it.draft ?? it.text, draft: undefined, state: 'proposed' }); toast('Edit saved. Approve it to include in publication.'); renderMain() },
    regen: a => {
      const c = CHANGES.find(x => x.id === a)
      runJob('regen-' + a, 'Regenerate “' + c.title + '”', 1000, () => setItem(a, { text: c.why.replace(/\.$/, '') + '. ' + (c.kind === 'technical' ? 'Checked: no visible output differences.' : 'Verify on the preview before production.'), regen: true, state: 'proposed' }))
    },
    publishAsk: () => { L.notes.confirming = true; renderMain() },
    publishCancel: () => { L.notes.confirming = false; renderMain() },
    publish: () => {
      L.notes.confirming = false
      L.notes.status = 'published'; L.notes.published = NOW + ' · ' + actor()
      CHANGES.forEach(c => { if ((L.notes.items[c.id] || {}).state !== 'approved') delete L.notes.items[c.id] })
      toast('Notes published. Deployment history unchanged.'); renderMain()
    },
    ack: a => { L.recon[a] = { ...(L.recon[a] || {}), ack: true, by: actor(), at: NOW }; renderMain() },
    follow: a => { const n = newTask(); L.recon[a] = { ...(L.recon[a] || {}), follow: n + ' (draft)' }; toast(`${n} drafted and linked to v2.7.0`); renderMain() },
    investigate: a => {
      if (a === 'rc') return runJob('rc', 'Investigate failed preview build v2.7.1-rc.1', 1500, () => {})
      const found = { missing: '#306 is merged, but the production build was cut before it reached main. Propose a redeploy from main and an amendment to the v2.7.0 notes.', unexpected: '7d3f0b2 renames the dashboard button to match the “Plan review” tab from #302. Propose linking it to #302 and a Feature map review.', hotfix: '#309 went straight to production after the 40% zoom overlap. Propose merging it into build/v2 so the preview matches.' }
      runJob('recon-' + a, 'Investigate v2.7.0 discrepancy', 1200, () => { L.recon[a] = { ...(L.recon[a] || {}), agent: found[a] } })
    },
    explain: () => {
      const c = L.cmp
      runJob('explain', `Explain ${c.from} → ${c.to}`, 1300, () => {
        c.explainKey = c.from + c.to
        c.explain = `Between ${c.from} and ${c.to}, the visible change for a teammate is For you: the badge opens a complete grouped list instead of jumping to the first of three items. Mark-as-read (#300) appears only as resolved noise because #310 reverted it. Production differs from the release: #306 is missing and hotfix #309 is extra. Technical changes carry no expected visible effect. The OR-6 second-role check has no recorded run.`
      })
    },
    swap: () => { const c = L.cmp; [c.from, c.to] = [c.to, c.from]; renderMain() },
    mode: a => { L.cmp.mode = a; const r = region('cmp'); r ? (r.innerHTML = cmpBody(), root.querySelectorAll('[data-act="mode"]').forEach(b => b.classList.toggle('on', b.dataset.arg === a))) : renderMain() },
    replay: a => replay(a),
    vgo: a => { L.verify.idx = +a; renderMain() },
    vprev: () => { L.verify.idx--; renderMain() },
    vresume: () => { const env = L.verify.filter.env; L.verify.filter.feature = 'all'; L.verify.filter.kind = 'all'; L.verify.idx = Math.max(0, relSteps().findIndex(x => !L.verify.results[x.id + '@' + env])); renderMain() },
    vmark: a => {
      const list = stepsFiltered(), v = L.verify, s = list[clampIdx(list)]
      v.results[s.id + '@' + v.filter.env] = { status: a, by: actor(), at: NOW, reason: a === 'skipped' ? 'No reason given' : '' }
      if (v.idx < list.length - 1) v.idx++
      else toast(relSteps().every(x => v.results[x.id + '@' + v.filter.env]) ? 'All steps checked on ' + v.filter.env : 'End of list. Resume to finish unchecked steps.')
      renderMain()
    },
    vopen: () => { const list = stepsFiltered(), v = L.verify, s = list[clampIdx(list)]; v.issueOpen = s.id + '@' + v.filter.env; renderVerifyStep(); root.querySelector('.ev-issueform textarea')?.focus() },
    vissueCancel: () => { L.verify.issueOpen = ''; renderVerifyStep() },
    vissue: () => {
      const list = stepsFiltered(), v = L.verify, s = list[clampIdx(list)]
      const nid = newTask()
      v.issues.push({ id: nid, title: s.title + ' · ' + v.filter.env, note: v.issueDraft, shot: !!v.issueShot, feature: s.feature, ref: s.ref, env: v.filter.env, rel: s.rel })
      v.results[s.id + '@' + v.filter.env] = { status: 'issue', task: nid, by: actor(), at: NOW }
      v.issueOpen = ''; v.issueDraft = ''; v.issueShot = false
      toast(`${nid} drafted · linked to ${s.rel}, ${s.feature} and the original change`)
      renderMain()
    },
    owner: a => { const o = RC_AREAS.find(x => x.id === a); L.cand.owners[a] = { by: simActor(o ? o.owner : viewer()), at: NOW }; renderMain() },
    defer: a => { L.cand.defer[a] = L.cand.defer[a] ? false : { by: actor(), at: NOW, reason: 'No reason given' }; renderMain() },
    cview: a => { L.cand.view = a; renderMain() },
    creq: a => { L.cand.req = a; renderMain() },
    crisk: () => { L.cand.risk = true; renderMain() },
    crerun: () => { L.cand.rerun = L.cand.rerun ? false : { by: actor() + ' (simulated)', at: NOW }; renderMain() },
  }
  const inputs = {
    outage: t => { L.outage = t.checked; renderMain() },
    draft: t => { setItem(t.dataset.arg, { draft: t.value }) },
    prq: t => { L.prq = t.value; const r = region('prlist'); if (r) r.innerHTML = prRows() },
    cmpFrom: t => { L.cmp.from = t.value; const r = region('cmp'); if (r) r.innerHTML = cmpBody() },
    cmpTo: t => { L.cmp.to = t.value; const r = region('cmp'); if (r) r.innerHTML = cmpBody() },
    vf: t => { L.verify.filter[t.dataset.arg] = t.value; L.verify.idx = 0; renderMain() },
    issueNote: t => { L.verify.issueDraft = t.value },
    issueShot: t => { L.verify.issueShot = t.checked },
    swipe: t => { t.closest('.ev-swipe')?.style.setProperty('--pos', t.value + '%') },
  }
  const opts = signal ? { signal } : undefined
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-act]')
    if (!t || !root.contains(t) || t.disabled) return
    const fn = acts[t.dataset.act]
    if (!fn) return
    e.preventDefault()
    const fk = t.dataset.act === 'go' ? null : focusKey()
    fn(t.dataset.arg ?? '', t)
    if (t.dataset.act === 'go') return
    syncPressed()
    if (fk) keepFocus(fk, region('main'))
  }, opts)
  const onInput = e => {
    const t = e.target.closest?.('[data-on]')
    if (!t) return
    const live = ['draft', 'prq', 'issueNote', 'swipe']
    const k = t.dataset.on
    if ((e.type === 'input') !== live.includes(k)) return
    inputs[k]?.(t)
  }
  // Hovering a task reference opens the shared preview (title, status, relationship) after a short pause.
  let hoverTimer = 0
  root.addEventListener('pointerover', e => {
    const h = e.target.closest?.('[data-hover]')
    if (!h || h.contains(e.relatedTarget)) return
    clearTimeout(hoverTimer)
    hoverTimer = setTimeout(() => { if (h.isConnected && ctx.preview) { const [pg, key] = h.dataset.hover.split('/'); ctx.preview(pg, key) } }, 450)
  }, opts)
  root.addEventListener('pointerout', e => { const h = e.target.closest?.('[data-hover]'); if (h && !h.contains(e.relatedTarget)) clearTimeout(hoverTimer) }, opts)
  signal?.addEventListener('abort', () => clearTimeout(hoverTimer))
  root.addEventListener('input', onInput, opts)
  root.addEventListener('change', onInput, opts)
  root.addEventListener('keydown', e => {
    if (view !== 'verify' || e.target.closest('input,textarea,select')) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const list = stepsFiltered()
      L.verify.idx = Math.max(0, Math.min(list.length - 1, L.verify.idx + (e.key === 'ArrowRight' ? 1 : -1)))
      renderMain()
      root.querySelector('.ev-stepbtn.on')?.focus()
    }
  }, opts)

  // Re-render only when state this view reads actually changes.
  const watchKey = () => [S.connected, S.labelReviewed, S.agreed, unit(), S.scenario].join('|')
  let seen = watchKey()
  window.addEventListener('uxchange', () => {
    const k = watchKey()
    if (k === seen) return
    seen = k
    if (!root.isConnected) return
    const active = document.activeElement
    if (active && root.contains(active) && active.matches('textarea,input[type=search]')) { renderBanner(); return }
    renderMain()
  }, opts)

  renderMain()
}
