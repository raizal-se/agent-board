const PHASES = [
  {
    index: 0,
    code: 'Phase 01',
    title: 'Delivery',
    description: 'Send reliable approval emails and respect user channel settings.',
    outcome: 'Reviewers receive one email per approval event and can opt out without losing web alerts.',
    tasks: [41, 43],
    criteria: [
      { id: 'p0-dedupe', label: 'Duplicate webhook replays emit zero extra emails', auto: true, check: (d) => d },
      { id: 'p0-prefs', label: 'Email opt-out leaves in-app notifications active', auto: true, check: (d) => d },
      { id: 'p0-signoff', label: 'Engineering owner confirms delivery monitoring', auto: false }
    ],
    superseded: []
  },
  {
    index: 1,
    code: 'Phase 02',
    title: 'Approval',
    description: 'Verify access before routing reviewers straight to the matching request.',
    outcome: 'Signed email links open the target request directly after an access check.',
    tasks: [42, 45],
    criteria: [
      { id: 'p1-direct', label: 'Signed email link opens target request after access check', auto: true, check: (d) => d },
      { id: 'p1-journey', label: 'Approval journey verified against v1.7.0 baseline', auto: true, check: (d) => d },
      { id: 'p1-opt', label: 'Optional analytics (NC-45) either completed or explicitly deferred', auto: false }
    ],
    superseded: [
      {
        id: 'NC-38',
        title: 'Bypass login check for signed email tokens',
        date: '14 Dec',
        by: 'Rafi',
        reason: 'Superseded by Decision 04: every signed link must verify active reviewer access before disclosing request details.'
      }
    ]
  },
  {
    index: 2,
    code: 'Phase 03',
    title: 'Recovery',
    description: 'Handle expired links and revoked access without leaking private request content.',
    outcome: 'Expired or revoked links route to an agreed safe destination with zero detail leakage.',
    tasks: [44, 46],
    criteria: [
      { id: 'p2-expiry', label: 'Expired-link destination confirmed in Plan map', auto: true, check: (_d, s) => s.agreed },
      { id: 'p2-e2e', label: 'Revoked-access E2E fixtures pass on staging', auto: true, check: () => false },
      { id: 'p2-signoff', label: 'Security & QA sign off on recovery paths', auto: false }
    ],
    superseded: [
      {
        id: 'NC-39',
        title: 'Redirect expired links to generic login screen',
        date: '16 Dec',
        by: 'Mira',
        reason: 'Superseded pending human decision on expired-link destination (Plan map · Expiry). Retained for audit trail.'
      }
    ]
  }
]

const SPECS = {
  41: {
    expertise: 'Backend',
    capability: 'Email',
    points: 3,
    optional: false,
    capture: 'mail',
    planId: 'D04',
    planLabel: 'Decision 04',
    featureId: 'approval',
    evolutionId: 'v1.8.0',
    summary: 'Deduplicate approval emails by event ID and recipient.',
    objective: 'Guarantee each reviewer receives at most one email per approval event, even when webhooks replay.',
    scope: 'Add idempotency key (event_id + recipient_id) in mailer worker; emit structured skip logs.',
    files: ['mailer/dedupe.ts', 'events/schema.ts'],
    interfaces: ['EventPayload v2'],
    criteria: [
      { id: 'c41-1', label: 'Idempotency key stored per event and recipient', auto: true, doneInDelivery: true },
      { id: 'c41-2', label: 'Replay test sends no duplicate email', auto: true, doneInDelivery: true },
      { id: 'c41-3', label: 'Skip metric visible in mailer dashboard', auto: false, doneInDelivery: true }
    ],
    dod: 'Merged to mailer, deployed to production, and replay check passes without duplicate sends.',
    outcomeNote: 'Observed delivery health tracked separately in Evolution.',
    codeRef: 'mailer/dedupe.ts · L42-L78 (deliverApprovalEmail)',
    whiteboardNote: 'Webhook retries arrive within 90s; Redis TTL of 24h covers all observed replay windows.'
  },
  42: {
    expertise: 'Frontend',
    capability: 'Routing',
    points: 3,
    optional: false,
    capture: 'review',
    planId: 'D04',
    planLabel: 'Decision 04',
    featureId: 'approval',
    evolutionId: 'PR-248',
    summary: 'Resolve the signed email link only after verifying active access.',
    objective: 'Send reviewers straight to the matching approval request without exposing request data before auth.',
    scope: 'Validate signed token in gateway, verify reviewer access, then render target request view directly.',
    files: ['web/routes/approval.ts', 'gateway/access.ts', 'events/schema.ts'],
    interfaces: ['EventPayload v2', 'AccessGuard'],
    criteria: [
      { id: 'c42-1', label: 'Signed link checks active access before loading request', auto: true, doneInDelivery: true },
      { id: 'c42-2', label: 'Valid reviewer opens matching request in one step', auto: true, doneInDelivery: true },
      { id: 'c42-3', label: 'Approval journey baseline compared in Feature map', auto: false, doneInDelivery: true }
    ],
    dod: 'Deployed to production (PR #248) and shorter approval journey verified in Feature map.',
    outcomeNote: 'Feature verification (button label review) is tracked separately in Feature map.',
    codeRef: 'web/routes/approval.ts · L18-L64 (resolveSignedLink)',
    whiteboardNote: 'Shorter route removes the intermediate inbox redirect. Label copy change is reviewed separately.'
  },
  43: {
    expertise: 'Backend',
    capability: 'Email',
    points: 3,
    optional: false,
    capture: 'saved',
    planId: 'D04',
    planLabel: 'Decision 04',
    featureId: 'preferences',
    evolutionId: 'v1.8.0',
    summary: 'Suppress email when opted out while keeping web alerts active.',
    objective: 'Respect per-channel notification preferences and confirm saved state immediately in settings.',
    scope: 'Gate outbound email dispatch on user preference flag; show inline confirmation on save.',
    files: ['mailer/prefs.ts', 'web/settings/notifications.ts', 'events/schema.ts'],
    interfaces: ['EventPayload v2'],
    criteria: [
      { id: 'c43-1', label: 'Opting out suppresses email delivery only', auto: true, doneInDelivery: true },
      { id: 'c43-2', label: 'In-app web alerts stay active when email is off', auto: true, doneInDelivery: true },
      { id: 'c43-3', label: 'Saved confirmation banner verified in settings', auto: true, doneInDelivery: true }
    ],
    dod: 'Both mailer suppression (PR #245) and web confirmation (PR #246) live in production.',
    outcomeNote: 'Preference adoption metrics remain independent of task completion.',
    codeRef: 'mailer/prefs.ts · L12-L39 (shouldSendEmail)',
    whiteboardNote: 'Independent of NC-42 routing once EventPayload v2 contract is agreed.'
  },
  44: {
    expertise: 'Frontend',
    capability: 'Routing',
    points: 5,
    optional: false,
    capture: 'denied',
    planId: 'expiry',
    planLabel: 'Expired links decision',
    featureId: 'approval',
    evolutionId: 'v1.8.0',
    summary: 'Route expired links safely without disclosing request details.',
    objective: 'Ensure expired approval links never reveal request titles or metadata and guide reviewers to the agreed fallback.',
    scope: 'Log expiry failures in gateway (done in PR #251) and implement fallback routing once destination is confirmed.',
    files: ['web/routes/approval.ts', 'gateway/expiry.ts'],
    interfaces: ['AccessGuard', 'ExpiryFallback'],
    criteria: [
      { id: 'c44-1', label: 'Expired token failures logged without request metadata (PR #251)', auto: true, doneInDelivery: true },
      { id: 'c44-2', label: 'Human agreement on expired-link destination in Plan map', auto: true, doneInDelivery: false },
      { id: 'c44-3', label: 'Fallback route implemented and verified with zero detail leak', auto: false, doneInDelivery: false }
    ],
    dod: 'Requires confirmed fallback destination, merged web fallback PR, and passing privacy check.',
    outcomeNote: 'PR #251 is merged in gateway for failure logging only — it does NOT finish NC-44 while fallback routing is unresolved.',
    codeRef: 'gateway/expiry.ts · L27-L55 (logExpiredToken)',
    whiteboardNote: 'PR #251 merged logging early so telemetry works, but the UI fallback route awaits Plan map agreement.'
  },
  45: {
    expertise: 'Data',
    capability: 'Analytics',
    points: 3,
    optional: true,
    capture: 'review',
    planId: 'D04',
    planLabel: 'Decision 04',
    featureId: 'approval',
    evolutionId: 'v1.8.0',
    summary: 'Count anonymous completions without logging request contents.',
    objective: 'Measure direct-link approval completions while keeping payloads strictly anonymous.',
    scope: 'Expose anonymous review IDs, capture completion events on staging, and validate payload schema.',
    files: ['events/analytics.ts', 'events/schema.ts'],
    interfaces: ['EventPayload v2'],
    criteria: [
      { id: 'c45-1', label: 'Anonymous review IDs exposed in production (PR #256)', auto: true, doneInDelivery: true },
      { id: 'c45-2', label: 'Completion events captured on staging (PR #253)', auto: true, doneInDelivery: true },
      { id: 'c45-3', label: 'Payload schema validation merged (PR #257 in review)', auto: false, doneInDelivery: false }
    ],
    dod: 'Schema validation PR #257 merged and verified on staging with zero PII fields.',
    outcomeNote: 'Completion rate remains unknown until production rollout completes. Optional for Phase 02 close.',
    codeRef: 'events/analytics.ts · L8-L41 (recordCompletion)',
    whiteboardNote: 'Spans three PRs across Production (#256), Staging (#253), and In review (#257).'
  },
  46: {
    expertise: 'QA',
    capability: 'Routing',
    points: 3,
    optional: false,
    capture: 'denied',
    planId: 'D04',
    planLabel: 'Decision 04',
    featureId: 'approval',
    evolutionId: 'PR-248',
    summary: 'Prepare revoked-access fixtures and verify staging access boundaries.',
    objective: 'Confirm revoked reviewers cannot view any request content when opening an older signed email link.',
    scope: 'Author fixture harness (ready once API agreed), then run E2E boundary suite against NC-42 staging build.',
    files: ['tests/e2e/access.spec.ts', 'web/routes/approval.ts', 'gateway/access.ts'],
    interfaces: ['AccessGuard'],
    criteria: [
      { id: 'c46-1', label: 'Revoked-access fixture generator prepared', auto: true, doneInDelivery: true },
      { id: 'c46-2', label: 'Staging E2E confirms zero request detail disclosure', auto: true, doneInDelivery: false },
      { id: 'c46-3', label: 'QA owner signs off on boundary regression suite', auto: false, doneInDelivery: false }
    ],
    dod: 'Fixture prep complete and staging E2E passes against PR #248 access guard.',
    outcomeNote: 'Staging E2E currently failing on revoked-access fixture against shared PR #248; inspect Delivery tab.',
    codeRef: 'tests/e2e/access.spec.ts · L61-L98 (revokedReviewerBoundary)',
    whiteboardNote: 'Fixture prep can run in parallel right after API agreement; E2E execution waits for NC-42 on staging.'
  }
}

const PRS = {
  241: {
    number: 241,
    title: 'Deduplicate approval emails',
    env: 'Production',
    tone: 'green',
    author: 'Mira',
    repo: 'notification-mailer',
    branch: 'mira/nc-41-dedupe-emails',
    description: 'Adds event+recipient idempotency keys before enqueuing outbound approval emails.',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: '97adc34',
    mergedAt: '10 Dec · 14:22',
    deployments: ['Staging · 10 Dec', 'Production · v1.8.0'],
    release: 'v1.8.0',
    tasks: [41],
    verification: { status: 'Passed', detail: 'Replay test confirmed 0 duplicate emails.', capture: 'mail', featureId: 'approval' }
  },
  245: {
    number: 245,
    title: 'Suppress opted-out email',
    env: 'Production',
    tone: 'green',
    author: 'Sam',
    repo: 'notification-mailer',
    branch: 'sam/nc-43-suppress-email',
    description: 'Skips email dispatch when channel preference is off while leaving web alerts untouched.',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: 'ff483aa',
    mergedAt: '11 Dec · 09:40',
    deployments: ['Staging · 11 Dec', 'Production · v1.8.0'],
    release: 'v1.8.0',
    tasks: [43],
    verification: { status: 'Passed', detail: 'Opted-out reviewer receives web alert only.', capture: 'saved', featureId: 'preferences' }
  },
  246: {
    number: 246,
    title: 'Confirm preference changes',
    env: 'Production',
    tone: 'green',
    author: 'Sam',
    repo: 'notification-web',
    branch: 'sam/nc-43-pref-banner',
    description: 'Displays saved confirmation banner after toggling email preferences.',
    review: 'Approved (1/1)',
    ci: 'Passed',
    commit: 'ae3673b',
    mergedAt: '17 Dec · 11:05',
    deployments: ['Staging · 17 Dec', 'Production · v1.8.0'],
    release: 'v1.8.0',
    tasks: [43],
    verification: { status: 'Passed', detail: 'Saved confirmation verified in Feature map.', capture: 'saved', featureId: 'preferences' }
  },
  248: {
    number: 248,
    title: 'Check access and open directly',
    env: 'Production',
    tone: 'green',
    author: 'Rafi',
    repo: 'notification-web',
    branch: 'rafi/nc-42-direct-approval',
    description: 'Validates signed approval tokens against active permissions and opens the matching request directly.',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: 'ea3c318',
    mergedAt: '18 Dec · 15:18',
    deployments: ['Staging · 18 Dec', 'Production · v1.8.0'],
    release: 'v1.8.0',
    tasks: [42, 46],
    verification: {
      status: 'Failed on NC-46 staging check',
      failed: true,
      detail: 'Direct approval path passed for valid reviewers (NC-42). Revoked-access E2E fixture (NC-46) failed: stale cached header briefly flashed before access-denied view.',
      capture: 'denied',
      featureId: 'approval'
    }
  },
  251: {
    number: 251,
    title: 'Log expired-link failures only',
    env: 'Merged',
    tone: 'amber',
    author: 'Rafi',
    repo: 'notification-gateway',
    branch: 'rafi/nc-44-expiry-logging',
    description: 'Records anonymized expired-token failures in gateway telemetry. Does NOT implement user-facing fallback routing.',
    review: 'Approved (1/1)',
    ci: 'Passed',
    commit: '10e7ba1',
    mergedAt: '18 Dec · 17:45',
    deployments: ['Not yet deployed · awaits NC-44 fallback'],
    release: '',
    tasks: [44],
    verification: { status: 'Partial', detail: 'Gateway logs verified; user-facing fallback remains blocked on Plan map expiry agreement.', capture: 'denied', featureId: 'approval' }
  },
  256: {
    number: 256,
    title: 'Expose anonymous review IDs',
    env: 'Production',
    tone: 'green',
    author: 'Mira',
    repo: 'notification-events',
    branch: 'mira/nc-45-anon-ids',
    description: 'Adds salted anonymous review identifiers to completion events.',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: '9c366ad',
    mergedAt: '11 Dec · 16:12',
    deployments: ['Staging · 11 Dec', 'Production · v1.8.0'],
    release: 'v1.8.0',
    tasks: [45],
    verification: { status: 'Passed', detail: 'Zero request metadata present in emitted IDs.', capture: 'review', featureId: 'approval' }
  },
  253: {
    number: 253,
    title: 'Capture anonymous completion events',
    env: 'Staging',
    tone: 'blue',
    author: 'Mira',
    repo: 'notification-events',
    branch: 'mira/nc-45-capture-events',
    description: 'Emits one completion event per finished approval flow on staging.',
    review: 'Approved (1/1)',
    ci: 'Passed',
    commit: 'b3c22ae',
    mergedAt: '19 Dec · 08:30',
    deployments: ['Staging · 19 Dec'],
    release: '',
    tasks: [45],
    verification: { status: 'In progress', detail: 'Staging soak test running; awaiting PR #257 schema guard.', capture: 'review', featureId: 'approval' }
  },
  257: {
    number: 257,
    title: 'Validate event payloads',
    env: 'In review',
    tone: 'purple',
    author: 'Mira',
    repo: 'notification-events',
    branch: 'mira/nc-45-validate-schema',
    description: 'Enforces strict JSON schema rejection for any non-anonymous field before ingestion.',
    review: 'Review requested (Sam)',
    ci: 'Passed',
    commit: 'pending',
    mergedAt: 'Not merged',
    deployments: ['Preview environment'],
    release: '',
    tasks: [45],
    verification: { status: 'Awaiting review', detail: 'Unit schema tests pass; awaiting reviewer sign-off.', capture: 'review', featureId: 'approval' }
  }
}

const TABS = ['Overview', 'Whiteboard', 'Execution', 'Delivery', 'History']
const FILTERS = ['All', 'Ready to start', 'In progress', 'Blocked', 'Review', 'Mine']
const STRATEGIES = [
  { id: 'Isolated worktrees', label: 'Isolated worktrees (Recommended)', note: 'Separate working copy and branch per task; prevents local file clobbering while keeping parallel speed.' },
  { id: 'Parallel branches', label: 'Parallel on separate branches', note: 'Independent branches; resolve shared-file merges during PR review.' },
  { id: 'Sequence tasks', label: 'Sequence overlapping tasks', note: 'Run the second task after the first merges its shared interface changes.' },
  { id: 'Add prerequisite', label: 'Add shared interface prerequisite', note: 'Extract shared contract changes first, then fan out in parallel.' }
]
const TONES = {
  'Ready to start': 'green',
  Done: 'green',
  Blocked: 'red',
  Review: 'amber',
  'In progress': 'blue',
  Deferred: 'muted'
}

export function mount(root, ctx) {
  const { state: s, local, signal, esc: e, icon } = ctx
  const l = local[s.scenario] ??= {
    selected: [],
    filter: 'All',
    fields: {},
    more: false,
    delivery: false,
    api: false,
    panel: null,
    taken: {},
    following: { 42: true, 44: true },
    runs: {},
    pendingDelegation: null,
    strategy: 'Isolated worktrees',
    positions: {},
    tabs: {},
    checks: {},
    deferred: {},
    phaseConfirmed: {},
    phaseCriteria: {},
    pins: {
      42: [{ id: 'pin-42-1', x: 64, y: 38, author: 'Rafi', text: 'Should expired tokens reuse the same guard helper as revoked access?', reply: 'Agent: Yes, share AccessGuard for token validation, but keep expiry fallback routing separate until Plan map confirms the destination.' }],
      44: [{ id: 'pin-44-1', x: 58, y: 42, author: 'Mira', text: 'Why is NC-44 still blocked if PR #251 already merged?', reply: 'Agent: PR #251 only logs expired-token failures in gateway. The user-facing fallback route still needs human agreement on the destination in Plan map.' }],
      46: [{ id: 'pin-46-1', x: 62, y: 46, author: 'Sam', text: 'Which build failed the revoked-access fixture?', reply: 'Agent: Staging E2E ran against shared PR #248 (ea3c318). A cached request header flashed before the access-denied screen rendered.' }]
    },
    notes: {
      42: [{ author: 'Rafi', time: '18 Dec', text: 'PR #248 is live in v1.8.0. Approval journey comparison is ready in Feature map.' }],
      44: [{ author: 'Rafi', time: '18 Dec', text: 'Merged PR #251 to log expiry failures early. Waiting on Plan map expiry decision before wiring the fallback screen.' }],
      45: [{ author: 'Mira', time: '19 Dec', text: 'PR #256 is in prod, #253 on staging, and #257 is up for schema review.' }],
      46: [{ author: 'Sam', time: '19 Dec', text: 'Revoked-access fixture failed on staging against PR #248. Linked denied capture for triage.' }]
    },
    history: [
      { task: 41, time: '10 Dec', actor: 'Mira', text: 'PR #241 merged and deployed to Production (v1.8.0).' },
      { task: 43, time: '17 Dec', actor: 'Sam', text: 'PR #245 and PR #246 verified for email opt-out and saved banner.' },
      { task: 42, time: '18 Dec', actor: 'Rafi', text: 'PR #248 deployed to Production; direct approval route live.' },
      { task: 44, time: '18 Dec', actor: 'Rafi', text: 'PR #251 merged (failure logging only). Fallback route stays blocked on Plan map.' },
      { task: 45, time: '19 Dec', actor: 'Mira', text: 'PR #253 deployed to Staging; PR #257 opened for payload validation.' },
      { task: 46, time: '19 Dec', actor: 'QA', text: 'Staging E2E failed on revoked-access fixture against shared PR #248.' }
    ],
    drafts: {},
    pinMode: false,
    transform: ''
  }

  const $ = (q) => root.querySelector(q)
  const $$ = (q) => Array.from(root.querySelectorAll(q))
  const ids = PHASES.flatMap((p) => p.tasks)
  const task = (n) => s.tasks.find((t) => t.id === 'NC-' + n) || { id: 'NC-' + n, title: 'Task NC-' + n, owner: 'Team', prs: [] }
  const phaseOf = (n) => PHASES.findIndex((p) => p.tasks.includes(n))
  const delivered = s.scenario === 'delivery'
  const api = () => delivered || !!l.api
  const owner = (n) => (l.taken[n] ? 'You' : task(n).owner)

  const prsFor = (n) => {
    if (!delivered) return []
    if (n === 45) return [256, 253, 257]
    if (n === 46) return [248]
    return task(n).prs
  }

  const status = (n) => {
    if (l.deferred[n]) return 'Deferred'
    if (delivered && n <= 43) return 'Done'
    const run = l.runs[n]
    if (run?.state === 'Accepted') return 'Done'
    if (n === 44 && !s.agreed) return 'Blocked'
    if (n === 45 && !delivered) return 'Blocked'
    if (!api() && n !== 41) return 'Blocked'
    if (run?.state === 'Proposed' || (delivered && n === 45)) return 'Review'
    if (run?.state === 'Working' || (!api() && n === 41)) return 'In progress'
    return 'Ready to start'
  }

  const condition = (n) => {
    if (l.deferred[n]) return 'Deferred to next release'
    if (n === 41) return api() ? 'Event API agreed' : 'Agree on Event API contract'
    if (n === 42) return api() ? (delivered ? 'Live in v1.8.0 · Access verified' : 'Event API agreed · Ready in Phase 02') : 'Waiting for Event API contract'
    if (n === 43) return api() ? (delivered ? 'Live in v1.8.0 · Independent' : 'Event API agreed · Independent') : 'Waiting for Event API contract'
    if (n === 44) {
      if (!s.agreed) return delivered ? 'Blocked on expiry decision (PR #251 logs only)' : 'Blocked on Plan map expiry decision'
      return api() ? 'Expiry decision agreed · Ready' : 'Waiting for Event API contract'
    }
    if (n === 45) return delivered ? 'Optional · PRs in Prod, Staging & Review' : 'Waiting for NC-42 in production'
    if (n === 46) return delivered ? 'Shared PR #248 · Staging E2E failed' : (api() ? 'Fixture prep ready · E2E waits for NC-42 staging' : 'Waiting for Event API contract')
    return ''
  }

  const tag = (st) => `<span class="tm-tag" style="--tone:var(--${TONES[st] || 'muted'})">${e(st)}</span>`
  const btn = (action, label, cls = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="${action}" ${extra}>${label}</button>`
  const goBtn = (page, id, label) => btn(`go:${page}:${id}`, `${e(label)} ↗`, 'quiet')
  const prSummary = (n) => {
    const list = prsFor(n)
    if (!list.length) return 'No linked PR yet'
    return list.map((k) => `#${k} ${PRS[k].env}`).join(' · ')
  }

  const checksFor = (n) => {
    return SPECS[n].criteria.map((c) => {
      let done = !!l.checks[c.id]
      if (c.id === 'c44-2') done = !!s.agreed
      else if (delivered && c.doneInDelivery && l.checks[c.id] === undefined) done = true
      return { ...c, done }
    })
  }

  const fieldsOf = (n) => [SPECS[n].expertise, owner(n), PHASES[phaseOf(n)].title, SPECS[n].capability]
  const matches = (n) => {
    const st = status(n)
    const filterOk =
      l.filter === 'All' ||
      l.filter === st ||
      (l.filter === 'Mine' && ['Rafi', 'You'].includes(owner(n)))
    const fieldsOk = fieldsOf(n).every((val, i) => !l.fields[i] || l.fields[i] === val)
    return filterOk && fieldsOk
  }

  const addHistory = (taskNum, actor, text) => {
    l.history.unshift({ task: taskNum, time: 'Just now', actor, text })
  }

  const edges = () => [
    { from: 41, to: 43, label: 'Event API', ok: api(), kind: 'auto' },
    { from: 41, to: 42, label: 'Event API', ok: api(), kind: 'auto' },
    { from: 42, to: 44, label: 'Expiry decision', ok: !!s.agreed, kind: 'human' },
    { from: 42, to: 45, label: 'NC-42 prod', ok: delivered, kind: 'auto' },
    { from: 42, to: 46, label: 'E2E: staging', ok: delivered, kind: 'auto', partial: !delivered && api() }
  ]

  const unlocksCount = (n) => edges().filter((ed) => ed.from === n).length

  const conflictsFor = (selectedIds) => {
    const fileMap = new Map()
    const ifaceMap = new Map()
    for (const n of selectedIds) {
      for (const f of SPECS[n].files) {
        if (!fileMap.has(f)) fileMap.set(f, [])
        fileMap.get(f).push(n)
      }
      for (const iface of SPECS[n].interfaces) {
        if (!ifaceMap.has(iface)) ifaceMap.set(iface, [])
        ifaceMap.get(iface).push(n)
      }
    }
    const overlaps = []
    for (const [file, list] of fileMap.entries()) {
      if (list.length > 1) {
        overlaps.push({
          kind: 'Shared file',
          target: file,
          tasks: list,
          note: file === 'events/schema.ts'
            ? 'File overlap alone does not establish a conflict: each task touches separate event fields.'
            : 'Both tasks modify routing or access-guard logic; isolate worktrees to avoid merge churn.'
        })
      }
    }
    for (const [iface, list] of ifaceMap.entries()) {
      if (list.length > 1) {
        overlaps.push({
          kind: 'Shared interface',
          target: iface,
          tasks: list,
          note: 'Keep contract signatures stable across parallel branches.'
        })
      }
    }
    if (!overlaps.length && selectedIds.length === 1) {
      const n = selectedIds[0]
      if (n === 44 || n === 46) {
        overlaps.push({
          kind: 'Active branch overlap',
          target: 'web/routes/approval.ts (PR #248)',
          tasks: [n],
          note: 'Touches the same route module recently updated in PR #248; rebase on latest main in an isolated worktree.'
        })
      }
    }
    return overlaps
  }

  const normalizedId = (ctx.id || '').toUpperCase()
  const current = ids.find((n) => 'NC-' + n === normalizedId)

  let canvas = null
  let wbCanvas = null
  let observer = null
  let board = null
  let drag = null

  const cleanupCanvas = () => {
    if (observer) { observer.disconnect(); observer = null }
    if (canvas) { canvas.destroy(); canvas = null }
  }
  const cleanupWbCanvas = () => {
    if (wbCanvas) { wbCanvas.destroy(); wbCanvas = null }
  }
  signal.addEventListener('abort', () => {
    if (board && canvas) l.transform = board.style.transform
    cleanupCanvas()
    cleanupWbCanvas()
  }, { once: true })

  // Empty scenario guard
  if (s.scenario === 'empty' && !s.published) {
    root.innerHTML = `
      <div class="tm-empty">
        <p class="eyebrow">Task map · Notification Centre</p>
        <h1>No tasks planned yet</h1>
        <p class="muted">Publish a brief and confirm the first Plan map branches to generate dependency-driven phases and safe parallel work.</p>
        <div class="tm-row">
          ${btn('go:workshop:', 'Collect sources in Workshop', 'primary')}
          ${s.briefVersion ? btn('go:brief:v1', 'Review Brief v' + s.briefVersion) : ''}
          ${btn('go:plan:', 'Inspect Plan map', 'quiet')}
        </div>
      </div>`
    wireEvents()
    return
  }

  // Individual Task Workspace
  if (current) {
    l.selected = [current]
    renderTaskWorkspace(current)
    wireEvents()
    return
  }

  // Main Task Map + Delivery View
  renderMapShell()
  wireEvents()

  function renderMapShell() {
    const readyCount = ids.filter((n) => status(n) === 'Ready to start').length
    root.innerHTML = `
      <div class="tm-shell">
        <header class="tm-head">
          <div class="tm-head-top">
            <div class="tm-head-title">
              <span class="eyebrow">Notification Centre · ${e(s.scenario)}</span>
              <h1>Task map</h1>
            </div>
            <div class="tm-row tm-head-actions">
              ${!delivered ? btn('api', api() ? icon('check') + ' Event API agreed' : 'Agree on API contract', api() ? '' : 'primary', api() ? 'disabled' : '') : ''}
              ${btn('panel:ready', `Parallel work${readyCount ? ` (${readyCount})` : ''}`, delivered ? 'primary' : '')}
              ${btn('panel:phase:0', 'Phase outcomes')}
              ${btn('view', l.delivery ? 'Map view' : 'Delivery view')}
            </div>
          </div>
          <div class="tm-filter-bar">
            <div class="tm-row tm-filters" role="group" aria-label="Status filters">
              ${FILTERS.map((f) => btn('filter:' + f, e(f), 'quiet tm-pill', `aria-pressed="${l.filter === f}"`)).join('')}
            </div>
            <div class="tm-row">
              ${btn('more', l.more ? 'Hide filters' : 'Filters +', 'quiet')}
            </div>
          </div>
          <div class="tm-fields tm-row" ${l.more ? '' : 'hidden'}>
            ${['Expertise', 'Assignee', 'Phase', 'Capability'].map((label, i) => `
              <label class="tm-select-wrap">
                <span class="eyebrow">${label}</span>
                <select aria-label="${label}" data-field="${i}">
                  <option value="">All ${label.toLowerCase()}</option>
                  ${[...new Set(ids.map((n) => fieldsOf(n)[i]))].map((v) => `<option value="${e(v)}" ${l.fields[i] === v ? 'selected' : ''}>${e(v)}</option>`).join('')}
                </select>
              </label>`).join('')}
            ${btn('reset', 'Clear filters', 'quiet')}
          </div>
        </header>

        <div class="tm-workspace">
          <div class="tm-viewport dots" ${l.delivery ? 'hidden' : ''}>
            <div class="tm-world">
              ${PHASES.map((p, i) => `
                <section class="tm-phase" data-phase="${i}" style="left:${i * 372 + 16}px">
                  <button type="button" class="tm-phase-head" data-node data-act="panel:phase:${i}">
                    <div class="tm-row tm-between">
                      <span class="eyebrow">${p.code}${l.phaseConfirmed[i] ? ' · Confirmed' : ''}</span>
                      <span class="tm-phase-cta">Outcomes ${icon('right')}</span>
                    </div>
                    <strong>${e(p.title)}</strong>
                    <span class="tm-phase-desc">${e(p.description)}</span>
                  </button>
                  ${p.tasks.map((n) => `<article class="tm-card" data-node data-task="${n}" tabindex="0"></article>`).join('')}
                </section>`).join('')}
              <svg class="tm-links" width="1120" height="620" aria-hidden="true"></svg>
            </div>
          </div>

          <div class="tm-delivery-view" ${l.delivery ? '' : 'hidden'}></div>
          <aside class="tm-panel" hidden aria-label="Workspace drawer"></aside>
        </div>

        <footer class="tm-selection" aria-live="polite"></footer>
      </div>`

    board = $('.tm-world')
    refreshMap()

    const viewport = $('.tm-viewport')
    if (viewport && viewport.clientWidth > 700) {
      canvas = ctx.canvas(viewport, board, { width: 1120, height: 620, fit: true })
      if (l.transform) board.style.transform = l.transform
      observer = new MutationObserver(adaptCards)
      observer.observe(board, { attributes: true, attributeFilter: ['style'] })
      adaptCards()
    }
    if (l.panel) openPanel(l.panel)
  }

  function adaptCards() {
    if (!board) return
    const scale = board.getBoundingClientRect().width / 1120
    board.classList.toggle('tm-small', scale < 0.78)
    board.classList.toggle('tm-large', scale > 1.12)
  }

  function cardMarkup(n) {
    const st = status(n)
    const spec = SPECS[n]
    const ch = checksFor(n)
    const doneChecks = ch.filter((c) => c.done).length
    const run = l.runs[n]
    const picked = l.selected.includes(n)
    const noteCount = l.notes[n]?.length || 0
    const prList = prsFor(n)
    return `
      <div class="tm-card-top">
        <div class="tm-row">
          <strong class="tm-id">NC-${n}</strong>
          ${tag(st)}
          ${spec.optional ? '<span class="tm-opt">Optional</span>' : ''}
        </div>
        ${btn('toggle:' + n, icon(picked ? 'check' : 'plus'), 'quiet tm-pick-btn', `aria-label="Select NC-${n}" aria-pressed="${picked}" title="Toggle selection"`)}
      </div>
      <button type="button" class="tm-card-title" data-act="select:${n}">${e(task(n).title)}</button>
      <div class="tm-card-cond ${st === 'Blocked' ? 'is-blocked' : ''}">${e(condition(n))}</div>
      <div class="tm-card-normal">
        <div class="tm-meta-row">
          <span>${e(owner(n))} · ${e(spec.expertise)}</span>
          ${run ? `<span class="tm-agent-pill">Agent: ${e(run.state)}</span>` : ''}
        </div>
        <div class="tm-pr-line">${e(prSummary(n))}</div>
      </div>
      <div class="tm-card-detail">
        <p>${e(spec.summary)}</p>
        <div class="tm-meta-row">
          <span>${spec.points} pts · ${doneChecks}/${ch.length} checks · ${noteCount} ${noteCount === 1 ? 'note' : 'notes'}</span>
        </div>
        ${prList.length ? `<div class="tm-pr-chips">${prList.map((k) => `<span class="tm-chip" style="--tone:var(--${PRS[k].tone})">#${k} ${e(PRS[k].env)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="tm-card-foot">
        <span class="muted">Double-click to open</span>
        ${btn('open:' + n, 'Open ↗', 'quiet tm-open-inline')}
      </div>`
  }

  function refreshMap() {
    if (!board) return
    for (const n of ids) {
      const el = $(`[data-task="${n}"]`)
      if (!el) continue
      el.innerHTML = cardMarkup(n)
      const defaultTop = n === PHASES[phaseOf(n)].tasks[0] ? 132 : 376
      el.style.top = (l.positions[n]?.y ?? defaultTop) + 'px'
      el.style.left = (l.positions[n]?.x ?? 16) + 'px'
    }
    const apiBtn = $('[data-act="api"]')
    if (apiBtn) {
      apiBtn.innerHTML = api() ? icon('check') + ' Event API agreed' : 'Agree on API contract'
      apiBtn.classList.toggle('primary', !api())
      apiBtn.disabled = api()
    }
    const readyBtn = $('[data-act="panel:ready"]')
    if (readyBtn) {
      const readyCount = ids.filter((n) => status(n) === 'Ready to start').length
      readyBtn.textContent = `Parallel work${readyCount ? ` (${readyCount})` : ''}`
    }
    PHASES.forEach((p, i) => {
      const head = $(`[data-phase="${i}"] .eyebrow`)
      if (head) head.textContent = `${p.code}${l.phaseConfirmed[i] ? ' · Confirmed' : ''}`
    })
    renderLinks()
    applyFiltersAndSelection()
  }

  function cardCenter(n) {
    const pIdx = phaseOf(n)
    const defaultTop = n === PHASES[pIdx].tasks[0] ? 132 : 376
    const x = pIdx * 372 + 16 + (l.positions[n]?.x ?? 16)
    const y = l.positions[n]?.y ?? defaultTop
    return { x, y, w: 308, h: 214 }
  }

  function renderLinks() {
    const svg = $('.tm-links')
    if (!svg) return
    svg.innerHTML = edges().map((ed) => {
      const a = cardCenter(ed.from)
      const b = cardCenter(ed.to)
      const samePhase = phaseOf(ed.from) === phaseOf(ed.to)
      const tone = ed.ok ? 'green' : ed.partial ? 'blue' : 'amber'
      let d, lx, ly
      if (samePhase) {
        const sx = a.x + a.w / 2
        const sy = a.y + a.h
        const ex = b.x + b.w / 2
        const ey = b.y
        const midY = (sy + ey) / 2
        d = `M${sx} ${sy} V${midY} H${ex} V${ey}`
        lx = (sx + ex) / 2
        ly = midY
      } else {
        const sx = a.x + a.w
        const sy = a.y + 84
        const ex = b.x
        const ey = b.y + 84
        const midX = (sx + ex) / 2
        d = `M${sx} ${sy} H${midX} V${ey} H${ex}`
        lx = midX
        ly = ey
      }
      const badge = `${ed.label} ${ed.ok ? '✓' : ed.partial ? '· prep' : '· wait'}`
      const bw = Math.max(96, badge.length * 6.8 + 18)
      return `
        <g data-edge="${ed.from} ${ed.to}" style="color:var(--${tone})">
          <path d="${d}" fill="none" stroke="currentColor" stroke-width="2" ${ed.ok ? '' : 'stroke-dasharray="5 4"'} />
          <rect x="${lx - bw / 2}" y="${ly - 12}" width="${bw}" height="24" rx="6" fill="#fff" stroke="currentColor" stroke-width="1.2" />
          <text x="${lx}" y="${ly + 4}" text-anchor="middle" fill="currentColor" font-size="11" font-weight="600">${e(badge)}</text>
        </g>`
    }).join('')
  }

  function applyFiltersAndSelection() {
    $$('[data-act^="filter:"]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.act === 'filter:' + l.filter))
    })
    const related = new Set(l.selected)
    $$('[data-edge]').forEach((el) => {
      const [a, b] = el.dataset.edge.split(' ').map(Number)
      const connected = l.selected.includes(a) || l.selected.includes(b)
      if (connected) { related.add(a); related.add(b) }
      el.style.opacity = l.selected.length && !connected ? '0.24' : '1'
    })
    for (const n of ids) {
      const el = $(`[data-task="${n}"]`)
      if (!el) continue
      const isMatch = matches(n)
      const isPicked = l.selected.includes(n)
      el.classList.toggle('tm-fade', !isMatch || (l.selected.length > 0 && !related.has(n)))
      el.classList.toggle('tm-picked', isPicked)
      const toggle = el.querySelector('[data-act^="toggle:"]')
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(isPicked))
        toggle.innerHTML = icon(isPicked ? 'check' : 'plus')
      }
    }
    const bar = $('.tm-selection')
    if (bar) {
      if (l.selected.length) {
        const first = l.selected[0]
        const canDelegate = l.selected.every((n) => ['Ready to start', 'In progress'].includes(status(n)))
        bar.innerHTML = `
          <div class="tm-row">
            <strong>${l.selected.map((n) => 'NC-' + n).join(', ')}</strong>
            <span class="muted">${l.selected.length === 1 ? e(condition(first)) : `${l.selected.length} tasks selected`}</span>
          </div>
          <div class="tm-row">
            ${l.selected.length === 1 ? btn('open:' + first, 'Open workspace', 'primary') + btn('panel:phase:' + phaseOf(first), 'Phase outcome') : ''}
            ${canDelegate ? btn('panel:delegate', l.selected.length > 1 ? `Review parallel delegation (${l.selected.length})` : 'Delegate to agent', l.selected.length > 1 ? 'primary' : '') : ''}
            ${btn('clear', 'Clear', 'quiet')}
          </div>`
      } else {
        const visible = ids.filter(matches).length
        bar.innerHTML = `<span class="muted">${visible} of ${ids.length} tasks match · Click a card to trace dependencies, Shift-click to multi-select, double-click to open</span>`
      }
    }
    if (l.delivery) renderDeliveryView()
  }

  function renderDeliveryView() {
    const container = $('.tm-delivery-view')
    if (!container) return
    const matching = ids.filter(matches)
    if (!matching.length) {
      container.innerHTML = `<div class="tm-empty-inline"><p>No tasks match the active filters.</p>${btn('reset', 'Clear filters')}</div>`
      return
    }
    container.innerHTML = PHASES.map((p) => {
      const phaseTasks = p.tasks.filter((n) => matching.includes(n))
      if (!phaseTasks.length) return ''
      return `
        <section class="tm-del-phase">
          <div class="tm-row tm-between">
            <div>
              <span class="eyebrow">${p.code}</span>
              <h2>${e(p.title)}</h2>
              <p class="muted">${e(p.outcome)}</p>
            </div>
            ${btn('panel:phase:' + p.index, l.phaseConfirmed[p.index] ? 'Outcome confirmed ✓' : 'Phase outcomes')}
          </div>
          <div class="tm-del-grid">
            ${phaseTasks.map((n) => `
              <article class="tm-del-card">
                <div class="tm-row tm-between">
                  <div class="tm-row">
                    <strong>NC-${n}</strong>
                    ${tag(status(n))}
                    <span class="muted">${e(owner(n))} · ${e(SPECS[n].expertise)}</span>
                  </div>
                  ${btn('open:' + n, 'Open workspace ↗', 'quiet')}
                </div>
                <h3>${e(task(n).title)}</h3>
                <p class="muted">${e(condition(n))}</p>
                ${n === 44 && !s.agreed ? `<div class="tm-callout warn"><strong>Why merged PR #251 does not finish NC-44:</strong> PR #251 logs expired-link failures in gateway only. Fallback routing remains blocked until the destination is agreed in Plan map. <div class="tm-row">${btn('preview:plan:expiry', icon('link') + ' Preview expiry')}${goBtn('plan', 'expiry', 'Open Plan map')}</div></div>` : ''}
                ${renderPrList(n, true)}
              </article>`).join('')}
          </div>
        </section>`
    }).join('')
  }

  function renderPrList(n, compact = false) {
    const list = prsFor(n)
    if (!list.length) {
      return `<p class="muted tm-no-pr">No pull requests linked yet in ${e(s.scenario)} state.</p>`
    }
    return `<div class="tm-pr-list">${list.map((k) => {
      const pr = PRS[k]
      const sharedWith = pr.tasks.filter((id) => id !== n)
      return `
        <div class="tm-pr-item ${pr.verification.failed && n === 46 ? 'is-failed' : ''}">
          <div class="tm-row tm-between">
            <div class="tm-row">
              <strong>PR #${pr.number} · ${e(pr.title)}</strong>
              <span class="tm-chip" style="--tone:var(--${pr.tone})">${e(pr.env)}</span>
              ${sharedWith.length ? `<span class="tm-shared-badge">Shared with ${sharedWith.map((x) => 'NC-' + x).join(', ')}</span>` : ''}
            </div>
            <span class="muted">${e(pr.repo)} · ${e(pr.author)}</span>
          </div>
          ${!compact ? `
            <p>${e(pr.description)}</p>
            <dl class="tm-pr-meta">
              <div><dt>Branch</dt><dd><code>${e(pr.branch)}</code></dd></div>
              <div><dt>Review</dt><dd>${e(pr.review)}</dd></div>
              <div><dt>CI</dt><dd>${e(pr.ci)}</dd></div>
              <div><dt>Merge</dt><dd><code>${e(pr.commit)}</code> · ${e(pr.mergedAt)}</dd></div>
              <div><dt>Deployments</dt><dd>${e(pr.deployments.join(' → '))}</dd></div>
              <div><dt>Verification</dt><dd>${e(pr.verification.status)}</dd></div>
            </dl>` : `<p class="muted">${e(pr.branch)} · ${e(pr.review)} · CI ${e(pr.ci)} · ${e(pr.verification.status)}</p>`}
          ${pr.verification.failed && n === 46 ? `
            <div class="tm-callout danger">
              <strong>Failed staging verification:</strong> ${e(pr.verification.detail)}
              <div class="tm-evidence-row">
                <img src="${ctx.capture(pr.verification.capture)}" alt="Access denied staging capture" class="tm-thumb" />
                <div class="tm-row">
                  ${goBtn('features', pr.verification.featureId, 'Inspect in Feature map')}
                  ${goBtn('evolution', 'PR-248', 'Trace PR #248 in Evolution')}
                  ${btn('open:42', 'Open shared task NC-42', 'quiet')}
                </div>
              </div>
            </div>` : `
            <div class="tm-row tm-pr-links">
              ${pr.release ? goBtn('evolution', pr.number === 248 ? 'PR-248' : pr.release, 'Release ' + pr.release) : ''}
              ${goBtn('features', pr.verification.featureId, 'Verify in Feature map')}
              ${sharedWith.map((x) => btn('open:' + x, `View NC-${x}`, 'quiet')).join('')}
            </div>`}
        </div>`
    }).join('')}</div>`
  }

  function openPanel(spec) {
    const panel = $('.tm-panel')
    if (!panel) return
    l.panel = spec
    panel.hidden = false
    if (spec === 'ready') {
      const ready = ids.filter((n) => status(n) === 'Ready to start')
      panel.innerHTML = `
        <div class="tm-panel-head">
          <div><span class="eyebrow">Recommendations</span><h2>Safe parallel work</h2></div>
          ${btn('close-panel', icon('close'), 'quiet', 'aria-label="Close panel"')}
        </div>
        <div class="tm-panel-body">
          <p class="muted">Tasks whose own prerequisites hold can start immediately, even across different phases.</p>
          ${!delivered && !api() ? `<div class="tm-callout"><strong>Unlock 3 parallel tasks:</strong> Agreeing on the Event API contract releases NC-42 (Approval), NC-43 (Delivery), and NC-46 fixture prep (Recovery) together.<div class="tm-row">${btn('api', 'Agree on API contract', 'primary')}</div></div>` : ''}
          ${ready.length ? `
            <div class="tm-row tm-between">
              <strong>${ready.length} ready now</strong>
              ${ready.length > 1 ? btn('select-ready', 'Select all ready for delegation', 'primary') : ''}
            </div>
            <div class="tm-rec-list">
              ${ready.map((n) => `
                <div class="tm-rec-card">
                  <div class="tm-row tm-between">
                    <strong>NC-${n} · ${e(task(n).title)}</strong>
                    <span class="eyebrow">${PHASES[phaseOf(n)].code}</span>
                  </div>
                  <p class="muted">${e(condition(n))} · Unlocks ${unlocksCount(n)} downstream ${unlocksCount(n) === 1 ? 'task' : 'tasks'}</p>
                  <div class="tm-row">
                    ${btn('locate:' + n, 'Locate on map', 'quiet')}
                    ${btn('take:' + n, l.taken[n] ? 'Assigned to you ✓' : 'Take task')}
                    ${btn('open:' + n, 'Open', 'quiet')}
                  </div>
                </div>`).join('')}
            </div>` : '<p class="muted">No tasks are currently in Ready to start. Check blocked prerequisites or active reviews.</p>'}
        </div>`
    } else if (spec === 'delegate') {
      const targets = l.selected.filter((n) => ['Ready to start', 'In progress'].includes(status(n)))
      if (!targets.length) { closePanel(); return }
      const overlaps = conflictsFor(targets)
      const draftNote = l.drafts.delegate || ''
      panel.innerHTML = `
        <div class="tm-panel-head">
          <div><span class="eyebrow">Conflict-aware delegation</span><h2>Review execution strategy</h2></div>
          ${btn('close-panel', icon('close'), 'quiet', 'aria-label="Close panel"')}
        </div>
        <div class="tm-panel-body">
          <p class="muted">Each task keeps its own owner, conversation, implementation evidence, and PR record.</p>
          <div class="tm-stack">
            <strong class="eyebrow">Included tasks (${targets.length})</strong>
            ${targets.map((n) => `<div class="tm-mini-row"><span><strong>NC-${n}</strong> · ${e(task(n).title)}</span><span class="muted">Owner: ${e(owner(n))}</span></div>`).join('')}
          </div>
          <div class="tm-stack">
            <strong class="eyebrow">Conflict assessment</strong>
            ${overlaps.length ? overlaps.map((ov) => `
              <div class="tm-callout warn">
                <strong>${e(ov.kind)}: <code>${e(ov.target)}</code></strong> (${ov.tasks.map((n) => 'NC-' + n).join(', ')})
                <p>${e(ov.note)}</p>
              </div>`).join('') : '<div class="tm-callout ok"><strong>No overlapping files or interfaces detected.</strong> Safe to run concurrently.</div>'}
          </div>
          <fieldset class="tm-strategy-group">
            <legend class="eyebrow">Execution strategy</legend>
            ${STRATEGIES.map((st) => `
              <label class="tm-radio">
                <input type="radio" name="tm-strategy" value="${e(st.id)}" ${l.strategy === st.id ? 'checked' : ''} />
                <span><strong>${e(st.label)}</strong><small class="muted">${e(st.note)}</small></span>
              </label>`).join('')}
          </fieldset>
          <label class="tm-field">
            <span class="eyebrow">Instructions for your agent</span>
            <textarea rows="3" data-draft="delegate" placeholder="Keep PRs scoped per task and preserve existing route guards…">${e(draftNote)}</textarea>
          </label>
          ${l.pendingDelegation ? `<div class="tm-callout danger"><strong>Agent disconnected:</strong> Your delegation request for ${l.pendingDelegation.tasks.map((n) => 'NC-' + n).join(', ')} is preserved. Connect an agent to resume or keep working manually.<div class="tm-row">${btn('connect-agent', 'Connect agent')}${btn('run-delegate', 'Retry delegation', 'primary')}</div></div>` : ''}
          <div class="tm-row">
            ${btn('run-delegate', `Start ${targets.length} separate ${targets.length === 1 ? 'assignment' : 'assignments'}`, 'primary')}
            ${btn('close-panel', 'Cancel', 'quiet')}
          </div>
        </div>`
    } else if (spec.startsWith('phase:')) {
      const idx = Number(spec.split(':')[1]) || 0
      const p = PHASES[idx]
      const confirmed = !!l.phaseConfirmed[idx]
      panel.innerHTML = `
        <div class="tm-panel-head">
          <div><span class="eyebrow">Phase outcomes</span><h2>${p.code} · ${e(p.title)}</h2></div>
          ${btn('close-panel', icon('close'), 'quiet', 'aria-label="Close panel"')}
        </div>
        <div class="tm-panel-body">
          <div class="tm-row tm-phase-switcher">
            ${PHASES.map((ph, i) => btn('panel:phase:' + i, `${ph.code} · ${ph.title}`, i === idx ? 'primary' : 'quiet')).join('')}
          </div>
          <p><strong>Expected outcome:</strong> ${e(p.outcome)}</p>
          <div class="tm-stack">
            <strong class="eyebrow">Exit criteria</strong>
            ${p.criteria.map((c) => {
              const autoMet = c.auto && c.check(delivered, s)
              const checked = autoMet || !!l.phaseCriteria[c.id]
              return `
                <label class="tm-check-row">
                  <input type="checkbox" data-phase-crit="${c.id}" ${checked ? 'checked' : ''} ${c.auto ? 'disabled' : ''} />
                  <span>${e(c.label)} <small class="muted">${c.auto ? (autoMet ? '· Auto-verified by evidence' : '· Waiting for trusted evidence') : '· Human confirmation'}</small></span>
                </label>`
            }).join('')}
          </div>
          <div class="tm-stack">
            <strong class="eyebrow">Tasks in ${p.code}</strong>
            ${p.tasks.map((n) => {
              const opt = SPECS[n].optional
              const isDef = !!l.deferred[n]
              return `
                <div class="tm-mini-row">
                  <div>
                    <strong>NC-${n}</strong> · ${e(task(n).title)} ${tag(status(n))}
                    ${opt ? '<span class="tm-opt">Optional</span>' : '<span class="muted">Required</span>'}
                  </div>
                  <div class="tm-row">
                    ${opt ? btn('defer:' + n, isDef ? 'Restore to phase' : 'Defer optional', 'quiet') : ''}
                    ${btn('open:' + n, 'Open', 'quiet')}
                  </div>
                </div>`
            }).join('')}
          </div>
          ${p.superseded.length ? `
            <div class="tm-stack">
              <strong class="eyebrow">Superseded tasks (preserved history)</strong>
              ${p.superseded.map((sup) => `
                <div class="tm-superseded">
                  <div class="tm-row tm-between"><strong>${e(sup.id)} · ${e(sup.title)}</strong><span class="muted">${e(sup.by)} · ${e(sup.date)}</span></div>
                  <p class="muted">${e(sup.reason)}</p>
                </div>`).join('')}
            </div>` : ''}
          <div class="tm-row">
            ${btn('confirm-phase:' + idx, confirmed ? icon('check') + ' Phase outcome confirmed' : 'Confirm phase outcome', confirmed ? '' : 'primary')}
          </div>
          ${confirmed ? '<p class="muted">Phase outcome confirmed. Unrelated tasks across other phases retain their readiness.</p>' : ''}
        </div>`
    }
  }

  function closePanel() {
    const panel = $('.tm-panel')
    if (panel) panel.hidden = true
    l.panel = null
  }

  // Individual Task Workspace
  function renderTaskWorkspace(n) {
    const spec = SPECS[n]
    const st = status(n)
    const p = PHASES[phaseOf(n)]
    const activeTab = l.tabs[n] || 'Overview'
    root.innerHTML = `
      <div class="tm-page">
        <div class="tm-page-top">
          ${btn('back-map', icon('back') + ' Task map', 'quiet')}
          <div class="tm-row">
            ${btn('preview:plan:' + spec.planId, icon('link') + ' Preview ' + spec.planLabel)}
            ${goBtn('plan', spec.planId, 'Open plan')}
            ${goBtn('features', spec.featureId, 'Verify journey')}
            ${goBtn('evolution', spec.evolutionId, 'Release history')}
          </div>
        </div>
        <header class="tm-page-head">
          <div class="tm-row">
            <strong class="tm-id">NC-${n}</strong>
            ${tag(st)}
            <span class="muted">${e(owner(n))} · ${p.code} (${e(p.title)}) · ${e(spec.expertise)} · ${spec.points} pts</span>
            ${spec.optional ? '<span class="tm-opt">Optional</span>' : ''}
          </div>
          <div class="tm-row tm-between">
            <h1>${e(task(n).title)}</h1>
            <div class="tm-row">
              ${btn('take:' + n, l.taken[n] ? 'Assigned to you ✓' : 'Take task')}
              ${btn('follow:' + n, l.following[n] ? 'Following ✓' : 'Follow', 'quiet')}
            </div>
          </div>
        </header>
        <nav class="tm-tabs" role="tablist" aria-label="Task sections">
          ${TABS.map((t) => btn('tab:' + t, t, 'quiet tm-tab', `role="tab" aria-selected="${activeTab === t}"`)).join('')}
        </nav>
        <div class="tm-page-grid">
          <main class="tm-main"></main>
          <aside class="tm-side"></aside>
        </div>
      </div>`
    renderTaskTab(n, activeTab)
    renderDiscussion(n)
  }

  function renderTaskTab(n, tab) {
    cleanupWbCanvas()
    l.tabs[n] = tab
    $$('.tm-tab').forEach((el) => el.setAttribute('aria-selected', String(el.dataset.act === 'tab:' + tab)))
    const main = $('.tm-main')
    if (!main) return
    const spec = SPECS[n]
    const ch = checksFor(n)
    const upstream = edges().filter((ed) => ed.to === n)
    const downstream = edges().filter((ed) => ed.from === n)

    if (tab === 'Overview') {
      main.innerHTML = `
        ${n === 44 && !s.agreed ? `
          <div class="tm-callout warn">
            <strong>Why merged PR #251 does not finish NC-44:</strong>
            PR #251 merged gateway failure logging only. The user-facing fallback destination is still unresolved in Plan map.
            <div class="tm-row">
              ${btn('preview:plan:expiry', icon('link') + ' Preview expiry decision')}
              ${goBtn('plan', 'expiry', 'Resolve in Plan map')}
            </div>
          </div>` : ''}
        <section class="tm-card-section">
          <span class="eyebrow">Task contract</span>
          <h2>Objective &amp; scope</h2>
          <p><strong>Objective:</strong> ${e(spec.objective)}</p>
          <p><strong>Scope:</strong> ${e(spec.scope)}</p>
          <p class="muted"><strong>Touched files:</strong> ${spec.files.map((f) => `<code>${e(f)}</code>`).join(', ')} · <strong>Interfaces:</strong> ${e(spec.interfaces.join(', '))}</p>
        </section>
        <section class="tm-card-section">
          <div class="tm-row tm-between">
            <div><span class="eyebrow">Definition of done</span><h2>Acceptance criteria (${ch.filter((c) => c.done).length}/${ch.length})</h2></div>
            <span class="muted">Task completion ≠ feature verification</span>
          </div>
          <p class="muted">${e(spec.dod)}</p>
          <div class="tm-stack">
            ${ch.map((c) => `
              <label class="tm-check-row">
                <input type="checkbox" data-task-crit="${c.id}" ${c.done ? 'checked' : ''} ${c.id === 'c44-2' ? 'disabled' : ''} />
                <span>${e(c.label)} <small class="muted">${c.auto ? '· Evidence-backed' : '· Human review'}</small></span>
              </label>`).join('')}
          </div>
          <p class="muted tm-note-line">${e(spec.outcomeNote)}</p>
        </section>
        <section class="tm-card-section">
          <span class="eyebrow">Dependencies &amp; lineage</span>
          <h2>Upstream &amp; downstream</h2>
          <div class="tm-dep-grid">
            <div>
              <strong>Prerequisites</strong>
              ${upstream.length ? upstream.map((ed) => `<div class="tm-mini-row">${btn('open:' + ed.from, `NC-${ed.from} · ${e(task(ed.from).title)}`, 'quiet')}<span class="tm-chip" style="--tone:var(--${ed.ok ? 'green' : 'amber'})">${e(ed.label)} ${ed.ok ? '✓' : 'wait'}</span></div>`).join('') : '<p class="muted">No upstream task prerequisites.</p>'}
            </div>
            <div>
              <strong>Unlocks</strong>
              ${downstream.length ? downstream.map((ed) => `<div class="tm-mini-row">${btn('open:' + ed.to, `NC-${ed.to} · ${e(task(ed.to).title)}`, 'quiet')}<span class="tm-chip" style="--tone:var(--${ed.ok ? 'green' : 'amber'})">${e(ed.label)}</span></div>`).join('') : '<p class="muted">No downstream tasks depend on this task.</p>'}
            </div>
          </div>
        </section>`
    } else if (tab === 'Whiteboard') {
      const pins = l.pins[n] || []
      main.innerHTML = `
        <section class="tm-card-section">
          <div class="tm-row tm-between">
            <div>
              <span class="eyebrow">Technical exploration</span>
              <h2>Task whiteboard</h2>
            </div>
            <div class="tm-row">
              ${btn('pin-mode', l.pinMode ? 'Click canvas to place pin…' : icon('plus') + ' Pin question', l.pinMode ? 'primary' : '')}
            </div>
          </div>
          <div class="tm-wb-viewport dots ${l.pinMode ? 'is-pinning' : ''}" data-wb="${n}">
            <div class="tm-wb-world">
              <div class="tm-wb-node" data-node style="left:24px;top:24px;width:270px">
                <span class="eyebrow">Code reference</span>
                <strong>${e(spec.codeRef)}</strong>
                <p class="muted">${e(spec.whiteboardNote)}</p>
              </div>
              <div class="tm-wb-node" data-node style="left:320px;top:24px;width:290px">
                <span class="eyebrow">Reference capture</span>
                <img src="${ctx.capture(spec.capture)}" alt="Task reference capture" class="tm-wb-img" />
                <p class="muted">Captured sample state · ${e(spec.capability)}</p>
              </div>
              ${pins.map((pin, idx) => `
                <button type="button" class="tm-pin" data-node data-act="focus-pin:${pin.id}" style="left:${pin.x}%;top:${pin.y}%" title="${e(pin.text)}">
                  <span>${idx + 1}</span>
                </button>`).join('')}
            </div>
          </div>
          <div class="tm-pin-form" ${l.pinMode ? '' : 'hidden'}>
            <label class="tm-field">
              <span class="eyebrow">New pinned question (click canvas or submit directly)</span>
              <input type="text" data-draft="pin-${n}" value="${e(l.drafts['pin-' + n] || '')}" placeholder="Ask about edge cases, route guards, or test fixtures…" />
            </label>
            <div class="tm-row">
              ${btn('add-pin:' + n, 'Pin & ask agent', 'primary')}
              ${btn('pin-mode', 'Cancel', 'quiet')}
            </div>
          </div>
          <div class="tm-stack">
            <strong class="eyebrow">Pinned questions (${pins.length})</strong>
            ${pins.map((pin, idx) => `
              <div class="tm-pin-card">
                <div class="tm-row tm-between">
                  <strong>#${idx + 1} · ${e(pin.author)}</strong>
                  ${!pin.reply ? btn('ask-pin:' + n + ':' + pin.id, 'Retry agent answer', 'quiet') : '<span class="tm-agent-pill">Agent replied</span>'}
                </div>
                <p>${e(pin.text)}</p>
                ${pin.reply ? `<div class="tm-agent-reply">${e(pin.reply)}</div>` : '<p class="muted">Awaiting agent connection to investigate.</p>'}
              </div>`).join('') || '<p class="muted">No pins on this whiteboard yet.</p>'}
          </div>
        </section>`
      const wbVp = $('.tm-wb-viewport')
      const wbWorld = $('.tm-wb-world')
      if (wbVp && wbWorld && wbVp.clientWidth > 540) {
        wbCanvas = ctx.canvas(wbVp, wbWorld, { width: 640, height: 320, fit: true })
      }
    } else if (tab === 'Execution') {
      const run = l.runs[n]
      main.innerHTML = `
        <section class="tm-card-section">
          <div class="tm-row tm-between">
            <div><span class="eyebrow">Ownership &amp; execution</span><h2>Accountable owner: ${e(owner(n))}</h2></div>
            ${btn('delegate-single:' + n, run ? 'Re-run agent assignment' : 'Delegate to agent', 'primary')}
          </div>
          ${run ? `
            <div class="tm-callout ${run.state === 'Failed' ? 'danger' : 'ok'}">
              <div class="tm-row tm-between">
                <strong>Agent assignment · ${e(run.state)}</strong>
                <span class="muted">Strategy: ${e(run.strategy)}</span>
              </div>
              <p>${e(run.summary)}</p>
              ${run.instructions ? `<p class="muted">Instructions: ${e(run.instructions)}</p>` : ''}
              <div class="tm-row">
                ${run.state === 'Proposed' ? btn('accept-run:' + n, 'Accept proposal', 'primary') + btn('revise-run:' + n, 'Request revision') : ''}
                ${run.state === 'Working' ? btn('complete-run:' + n, 'Simulate proposal ready') + btn('cancel-run:' + n, 'Cancel', 'quiet') : ''}
                ${run.state === 'Failed' ? btn('delegate-single:' + n, 'Retry', 'primary') : ''}
              </div>
            </div>` : '<p class="muted">No active agent assignment on this task. Delegate above or work manually — task evidence and PRs stay isolated to NC-' + n + '.</p>'}
          <div class="tm-stack">
            <strong class="eyebrow">Implementation plan</strong>
            <ol class="tm-plan-steps">
              <li>Verify prerequisite: ${e(condition(n))}</li>
              <li>Update scoped files: ${spec.files.map((f) => `<code>${e(f)}</code>`).join(', ')}</li>
              <li>Open scoped PR and attach verification evidence for ${e(spec.capability)}</li>
            </ol>
          </div>
        </section>`
    } else if (tab === 'Delivery') {
      main.innerHTML = `
        <section class="tm-card-section">
          <div class="tm-row tm-between">
            <div><span class="eyebrow">Pull requests &amp; environments</span><h2>Delivery record</h2></div>
            <div class="tm-row">
              ${goBtn('features', spec.featureId, 'Feature map')}
              ${goBtn('evolution', spec.evolutionId, 'Evolution')}
            </div>
          </div>
          ${n === 44 && !s.agreed ? `<div class="tm-callout warn"><strong>Partial delivery:</strong> PR #251 is merged in <code>notification-gateway</code> for failure logging, while fallback routing remains blocked until expiry destination is agreed.</div>` : ''}
          ${renderPrList(n, false)}
        </section>`
    } else if (tab === 'History') {
      const items = l.history.filter((h) => h.task === n || h.task === 0)
      main.innerHTML = `
        <section class="tm-card-section">
          <span class="eyebrow">Audit trail</span>
          <h2>Decisions, revisions &amp; activity</h2>
          <ul class="tm-history">
            ${items.map((h) => `<li><span class="muted">${e(h.time)}</span> <strong>${e(h.actor)}</strong> — ${e(h.text)}</li>`).join('') || '<li class="muted">No recorded events yet.</li>'}
          </ul>
        </section>`
    }
  }

  function renderDiscussion(n) {
    const side = $('.tm-side')
    if (!side) return
    const posts = l.notes[n] || []
    const draft = l.drafts['note-' + n] || ''
    side.innerHTML = `
      <div class="tm-side-box">
        <span class="eyebrow">Discussion · NC-${n}</span>
        <h3>Anchored notes (${posts.length})</h3>
        <div class="tm-posts">
          ${posts.map((p) => `<div class="tm-post"><div class="tm-row tm-between"><strong>${e(p.author)}</strong><span class="muted">${e(p.time)}</span></div><p>${e(p.text)}</p></div>`).join('') || '<p class="muted">No comments on this task yet.</p>'}
        </div>
        <form class="tm-note-form" data-note-form="${n}">
          <textarea rows="3" data-draft="note-${n}" placeholder="Add a note or question on NC-${n}…">${e(draft)}</textarea>
          <div class="tm-row">
            <button type="submit" class="btn primary">Post note</button>
          </div>
        </form>
      </div>`
  }

  function startDelegation(targets) {
    const instructions = l.drafts.delegate || ''
    if (!s.connected) {
      l.pendingDelegation = { tasks: [...targets], strategy: l.strategy, instructions }
      ctx.toast('Agent disconnected · Delegation request preserved')
      ctx.connect()
      if (l.panel === 'delegate') openPanel('delegate')
      return
    }
    l.pendingDelegation = null
    for (const n of targets) {
      const handle = ctx.job(`NC-${n} · ${task(n).title}`)
      if (!handle) {
        l.pendingDelegation = { tasks: [...targets], strategy: l.strategy, instructions }
        if (l.panel === 'delegate') openPanel('delegate')
        return
      }
      l.runs[n] = {
        state: 'Working',
        strategy: l.strategy,
        instructions,
        summary: `Working in ${l.strategy.toLowerCase()} on ${SPECS[n].files.join(', ')}.`,
        handle
      }
      addHistory(n, 'You', `Delegated NC-${n} to personal agent (${l.strategy}).`)
      const timer = setTimeout(() => {
        if (signal.aborted || !l.runs[n] || l.runs[n].state !== 'Working') return
        l.runs[n].state = 'Proposed'
        l.runs[n].summary = `Proposal ready for human review (${SPECS[n].files[0]} updated with scoped tests).`
        handle.finish()
        addHistory(n, 'Agent', `Proposed changes ready for review on NC-${n}.`)
        if (current === n && l.tabs[n] === 'Execution') renderTaskTab(n, 'Execution')
        else if (!current) refreshMap()
      }, 900)
      signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
    }
    l.drafts.delegate = ''
    ctx.toast(`Started ${targets.length} isolated ${targets.length === 1 ? 'assignment' : 'assignments'}`)
    if (!current) {
      closePanel()
      refreshMap()
    } else {
      renderTaskTab(current, 'Execution')
    }
  }

  function createPin(n, xPct, yPct) {
    const text = (l.drafts['pin-' + n] || '').trim() || 'Does this edge case need an additional staging fixture?'
    const pin = { id: 'pin-' + Date.now(), x: Math.max(8, Math.min(88, Math.round(xPct))), y: Math.max(12, Math.min(84, Math.round(yPct))), author: 'You', text, reply: '' }
    l.pins[n] = [...(l.pins[n] || []), pin]
    l.drafts['pin-' + n] = ''
    l.pinMode = false
    addHistory(n, 'You', `Pinned question on whiteboard: "${text}"`)
    investigatePin(n, pin)
    renderTaskTab(n, 'Whiteboard')
  }

  function investigatePin(n, pin) {
    const handle = ctx.job(`Investigate whiteboard pin on NC-${n}`)
    if (!handle) {
      ctx.toast('Pin saved · Connect agent to generate response')
      return
    }
    pin.reply = `Agent (${SPECS[n].expertise}): Checked ${SPECS[n].codeRef}. ${SPECS[n].whiteboardNote}`
    handle.finish()
    addHistory(n, 'Agent', `Answered whiteboard pin on NC-${n}.`)
    ctx.toast('Agent replied to whiteboard pin')
  }

  function wireEvents() {
    // External state updates (e.g., Plan map confirming expiry decision)
    window.addEventListener('uxchange', () => {
      if (current) {
        renderTaskWorkspace(current)
      } else if (board) {
        refreshMap()
        if (l.panel) openPanel(l.panel)
      }
    }, { signal })

    // Escape clears selection or closes side panel
    window.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (l.pinMode) {
        l.pinMode = false
        if (current) renderTaskTab(current, 'Whiteboard')
        ev.preventDefault()
      } else if (l.panel) {
        closePanel()
        ev.preventDefault()
      } else if (!current && l.selected.length) {
        l.selected = []
        applyFiltersAndSelection()
        ev.preventDefault()
      }
    }, { signal })

    // Card dragging on desktop canvas
    root.addEventListener('pointerdown', (ev) => {
      if (current || !canvas || ev.button !== 0) return
      const card = ev.target.closest('.tm-card')
      if (!card || ev.target.closest('button,a,input,select,textarea')) return
      const n = Number(card.dataset.task)
      const pIdx = phaseOf(n)
      const defaultTop = n === PHASES[pIdx].tasks[0] ? 132 : 376
      drag = {
        n,
        card,
        startX: ev.clientX,
        startY: ev.clientY,
        origX: l.positions[n]?.x ?? 16,
        origY: l.positions[n]?.y ?? defaultTop,
        moved: false
      }
      card.setPointerCapture(ev.pointerId)
    }, { signal })

    root.addEventListener('pointermove', (ev) => {
      if (!drag) return
      const sc = canvas ? canvas.scale : 1
      const dx = (ev.clientX - drag.startX) / sc
      const dy = (ev.clientY - drag.startY) / sc
      if (Math.hypot(dx, dy) > 4) drag.moved = true
      if (!drag.moved) return
      const nx = Math.max(8, Math.min(44, Math.round(drag.origX + dx)))
      const ny = Math.max(120, Math.min(440, Math.round(drag.origY + dy)))
      l.positions[drag.n] = { x: nx, y: ny }
      drag.card.style.left = nx + 'px'
      drag.card.style.top = ny + 'px'
      renderLinks()
    }, { signal })

    root.addEventListener('pointerup', () => {
      if (drag && drag.moved) {
        const suppressed = drag.n
        setTimeout(() => { if (drag?.n === suppressed) drag = null }, 0)
      }
      drag = null
    }, { signal })

    // Double-click card to open task workspace
    root.addEventListener('dblclick', (ev) => {
      const card = ev.target.closest('.tm-card')
      if (!card) return
      ctx.go('tasks', 'NC-' + card.dataset.task)
    }, { signal })

    // Click delegation
    root.addEventListener('click', (ev) => {
      // Whiteboard canvas click in pin mode
      if (current && l.pinMode) {
        const wb = ev.target.closest('.tm-wb-viewport')
        if (wb && !ev.target.closest('button,.ux-zoom')) {
          const r = wb.getBoundingClientRect()
          createPin(current, ((ev.clientX - r.left) / r.width) * 100, ((ev.clientY - r.top) / r.height) * 100)
          return
        }
      }

      const actEl = ev.target.closest('[data-act]')
      if (!actEl) {
        const card = ev.target.closest('.tm-card')
        if (card && !current) {
          const n = Number(card.dataset.task)
          if (ev.shiftKey) {
            l.selected = l.selected.includes(n) ? l.selected.filter((x) => x !== n) : [...l.selected, n]
          } else {
            l.selected = [n]
          }
          applyFiltersAndSelection()
        }
        return
      }

      const act = actEl.dataset.act
      if (act.startsWith('go:')) {
        const [, page, id = ''] = act.split(':')
        ctx.go(page, id)
      } else if (act.startsWith('preview:')) {
        const [, page, id = ''] = act.split(':')
        ctx.preview(page, id)
      } else if (act.startsWith('open:')) {
        ctx.go('tasks', 'NC-' + act.split(':')[1])
      } else if (act === 'back-map') {
        ctx.go('tasks', '')
      } else if (act.startsWith('select:')) {
        const n = Number(act.split(':')[1])
        if (ev.shiftKey) {
          l.selected = l.selected.includes(n) ? l.selected.filter((x) => x !== n) : [...l.selected, n]
        } else {
          l.selected = [n]
        }
        applyFiltersAndSelection()
      } else if (act.startsWith('toggle:')) {
        const n = Number(act.split(':')[1])
        l.selected = l.selected.includes(n) ? l.selected.filter((x) => x !== n) : [...l.selected, n]
        applyFiltersAndSelection()
      } else if (act === 'clear') {
        l.selected = []
        applyFiltersAndSelection()
      } else if (act.startsWith('filter:')) {
        l.filter = act.slice(7)
        applyFiltersAndSelection()
      } else if (act === 'more') {
        l.more = !l.more
        const f = $('.tm-fields')
        if (f) f.hidden = !l.more
        actEl.textContent = l.more ? 'Hide filters' : 'Filters +'
      } else if (act === 'reset') {
        l.filter = 'All'
        l.fields = {}
        $$('[data-field]').forEach((sel) => { sel.value = '' })
        applyFiltersAndSelection()
      } else if (act === 'view') {
        l.delivery = !l.delivery
        const vp = $('.tm-viewport')
        const dv = $('.tm-delivery-view')
        if (vp) vp.hidden = l.delivery
        if (dv) dv.hidden = !l.delivery
        actEl.textContent = l.delivery ? 'Map view' : 'Delivery view'
        applyFiltersAndSelection()
      } else if (act === 'api') {
        if (!api()) {
          l.api = true
          addHistory(0, 'You', 'Agreed on Event API contract — unlocked NC-42, NC-43, and NC-46 fixture prep.')
          ctx.toast('Event API agreed · 3 tasks ready across phases')
          refreshMap()
          if (l.panel) openPanel(l.panel)
        }
      } else if (act.startsWith('panel:')) {
        openPanel(act.slice(6))
      } else if (act === 'close-panel') {
        closePanel()
      } else if (act === 'select-ready') {
        l.selected = ids.filter((n) => status(n) === 'Ready to start')
        applyFiltersAndSelection()
        openPanel('delegate')
      } else if (act.startsWith('locate:')) {
        const n = Number(act.split(':')[1])
        l.selected = [n]
        if (l.delivery) {
          l.delivery = false
          $('.tm-viewport').hidden = false
          $('.tm-delivery-view').hidden = true
          $('[data-act="view"]').textContent = 'Delivery view'
        }
        applyFiltersAndSelection()
        if (canvas) {
          const c = cardCenter(n)
          canvas.focus(c.x + c.w / 2, c.y + c.h / 2)
        }
      } else if (act.startsWith('take:')) {
        const n = Number(act.split(':')[1])
        l.taken[n] = !l.taken[n]
        addHistory(n, 'You', l.taken[n] ? `Claimed ownership of NC-${n}.` : `Returned ownership of NC-${n} to ${task(n).owner}.`)
        ctx.toast(l.taken[n] ? `You own NC-${n}` : `Returned NC-${n} to ${task(n).owner}`)
        if (current) renderTaskWorkspace(current)
        else { refreshMap(); if (l.panel) openPanel(l.panel) }
      } else if (act.startsWith('follow:')) {
        const n = Number(act.split(':')[1])
        l.following[n] = !l.following[n]
        actEl.textContent = l.following[n] ? 'Following ✓' : 'Follow'
        ctx.toast(l.following[n] ? `Following NC-${n}` : `Unfollowed NC-${n}`)
      } else if (act.startsWith('defer:')) {
        const n = Number(act.split(':')[1])
        l.deferred[n] = !l.deferred[n]
        addHistory(n, 'You', l.deferred[n] ? `Deferred optional task NC-${n} to next release.` : `Restored NC-${n} to active phase.`)
        ctx.toast(l.deferred[n] ? `Deferred optional NC-${n}` : `Restored NC-${n}`)
        refreshMap()
        if (l.panel) openPanel(l.panel)
      } else if (act.startsWith('confirm-phase:')) {
        const idx = Number(act.split(':')[1])
        l.phaseConfirmed[idx] = !l.phaseConfirmed[idx]
        addHistory(0, 'You', `${l.phaseConfirmed[idx] ? 'Confirmed' : 'Reopened'} ${PHASES[idx].code} (${PHASES[idx].title}) outcome.`)
        ctx.toast(l.phaseConfirmed[idx] ? `${PHASES[idx].code} outcome confirmed` : `${PHASES[idx].code} reopened`)
        refreshMap()
        openPanel('phase:' + idx)
      } else if (act === 'connect-agent') {
        ctx.connect()
      } else if (act === 'run-delegate') {
        const targets = l.selected.filter((n) => ['Ready to start', 'In progress'].includes(status(n)))
        if (targets.length) startDelegation(targets)
      } else if (act.startsWith('delegate-single:')) {
        startDelegation([Number(act.split(':')[1])])
      } else if (act.startsWith('complete-run:')) {
        const n = Number(act.split(':')[1])
        if (l.runs[n]) {
          l.runs[n].state = 'Proposed'
          l.runs[n].summary = `Proposal ready for human review (${SPECS[n].files[0]}).`
          l.runs[n].handle?.finish()
          renderTaskTab(n, 'Execution')
        }
      } else if (act.startsWith('accept-run:')) {
        const n = Number(act.split(':')[1])
        if (l.runs[n]) {
          l.runs[n].state = 'Accepted'
          addHistory(n, 'You', `Accepted agent proposal on NC-${n}.`)
          ctx.toast(`Accepted proposal for NC-${n}`)
          renderTaskWorkspace(n)
        }
      } else if (act.startsWith('revise-run:')) {
        const n = Number(act.split(':')[1])
        if (l.runs[n]) {
          l.runs[n].state = 'Working'
          l.runs[n].summary = 'Revision requested — agent updating implementation.'
          addHistory(n, 'You', `Requested revision on NC-${n}.`)
          renderTaskTab(n, 'Execution')
        }
      } else if (act.startsWith('cancel-run:')) {
        const n = Number(act.split(':')[1])
        l.runs[n]?.handle?.fail()
        delete l.runs[n]
        addHistory(n, 'You', `Cancelled agent assignment on NC-${n}.`)
        renderTaskTab(n, 'Execution')
      } else if (act.startsWith('tab:')) {
        renderTaskTab(current, act.slice(4))
      } else if (act === 'pin-mode') {
        l.pinMode = !l.pinMode
        renderTaskTab(current, 'Whiteboard')
      } else if (act.startsWith('add-pin:')) {
        const n = Number(act.split(':')[1])
        createPin(n, 48 + ((l.pins[n]?.length || 0) * 9) % 36, 52)
      } else if (act.startsWith('ask-pin:')) {
        const [, nStr, pinId] = act.split(':')
        const n = Number(nStr)
        const pin = (l.pins[n] || []).find((p) => p.id === pinId)
        if (pin) {
          investigatePin(n, pin)
          renderTaskTab(n, 'Whiteboard')
        }
      }
    }, { signal })

    // Form & input state persistence
    root.addEventListener('change', (ev) => {
      if (ev.target.matches('[data-field]')) {
        l.fields[Number(ev.target.dataset.field)] = ev.target.value
        applyFiltersAndSelection()
      } else if (ev.target.name === 'tm-strategy') {
        l.strategy = ev.target.value
      } else if (ev.target.matches('[data-phase-crit]')) {
        l.phaseCriteria[ev.target.dataset.phaseCrit] = ev.target.checked
      } else if (ev.target.matches('[data-task-crit]')) {
        l.checks[ev.target.dataset.taskCrit] = ev.target.checked
        if (current) renderTaskTab(current, 'Overview')
      }
    }, { signal })

    root.addEventListener('input', (ev) => {
      if (ev.target.matches('[data-draft]')) {
        l.drafts[ev.target.dataset.draft] = ev.target.value
      }
    }, { signal })

    root.addEventListener('submit', (ev) => {
      const form = ev.target.closest('[data-note-form]')
      if (!form) return
      ev.preventDefault()
      const n = Number(form.dataset.noteForm)
      const text = (l.drafts['note-' + n] || '').trim()
      if (!text) return
      l.notes[n] = [...(l.notes[n] || []), { author: 'You', time: 'Just now', text }]
      l.drafts['note-' + n] = ''
      addHistory(n, 'You', `Commented on NC-${n}: "${text}"`)
      renderDiscussion(n)
    }, { signal })
  }
}
