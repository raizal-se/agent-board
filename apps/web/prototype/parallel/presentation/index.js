// UX-08 · Presentation — Notification Centre integrated UX prototype
// ES module with zero external dependencies, scoped to .ux-presentation

const AUDIENCES = [
  {
    id: 'stakeholder',
    label: 'Stakeholder',
    summary: 'Motivation, live walkthrough, milestones, expected vs observed outcomes, and decisions needed.',
  },
  {
    id: 'product',
    label: 'Product',
    summary: 'Customer problems, illustrated journey comparisons, design decisions, and verification status.',
  },
  {
    id: 'engineering',
    label: 'Engineering',
    summary: 'Architecture, Decision 04 access checks, dependencies, PRs, deployments, and technical risks.',
  },
]

const SCOPES = [
  { id: 'release-v180', label: 'Release v1.8.0 (vs v1.7.0)' },
  { id: 'product', label: 'Notification Centre product' },
  { id: 'journeys', label: 'Approval & Preferences journeys' },
  { id: 'planning', label: 'Planning & Decision 04' },
]

const PURPOSES = [
  { id: 'release-demo', label: 'Release demonstration' },
  { id: 'progress', label: 'Progress update' },
  { id: 'tech-walkthrough', label: 'Technical walkthrough' },
  { id: 'planning-proposal', label: 'Planning proposal' },
  { id: 'intro', label: 'Product introduction' },
  { id: 'retro', label: 'Retrospective' },
]

const REPLAY_SCENARIOS = {
  'v180-approval': {
    id: 'v180-approval',
    label: 'v1.8.0 Direct approval (3 steps)',
    route: ['features', 'approval'],
    steps: [
      { capture: 'inbox', title: '1. Open approval email', caption: 'Reviewer receives one email per assigned approval event (NC-41).' },
      { capture: 'mail', title: '2. Direct link to request', caption: 'PR #248 opens the matching request after checking access (NC-42). Button label change awaits review.' },
      { capture: 'review', title: '3. Approve request', caption: 'Reviewer lands directly on the request without hunting through the workspace.' },
    ],
  },
  'v170-approval': {
    id: 'v170-approval',
    label: 'v1.7.0 Baseline approval (4 steps)',
    route: ['features', 'approval'],
    steps: [
      { capture: 'inbox', title: '1. Open approval email', caption: 'Email alert arrives in the reviewer inbox.' },
      { capture: 'old', title: '2. Open workspace', caption: 'Baseline v1.7.0 routed reviewers to the generic workspace landing page.' },
      { capture: 'home', title: '3. Find request', caption: 'Reviewers had to locate the pending request manually.' },
      { capture: 'review', title: '4. Approve request', caption: 'Approval completed after an extra navigation hop.' },
    ],
  },
  'v180-prefs': {
    id: 'v180-prefs',
    label: 'v1.8.0 Preferences saved state (3 steps)',
    route: ['features', 'preferences'],
    steps: [
      { capture: 'settings', title: '1. Open notification settings', caption: 'User opens alert settings from the workspace.' },
      { capture: 'prefs', title: '2. Choose email alerts', caption: 'PR #245 suppresses opted-out email while keeping web alerts active.' },
      { capture: 'saved', title: '3. Confirm saved state', caption: 'PR #246 adds an explicit confirmation step in v1.8.0.' },
    ],
  },
  'access-denied': {
    id: 'access-denied',
    label: 'Alternate: Access & expiry states',
    route: ['plan', 'D04'],
    steps: [
      { capture: 'denied', title: '1. Access denied', caption: 'Decision 04 + NC-42: users without access see no private request details.' },
      { capture: 'disabled', title: '2. Expired link state', caption: 'NC-44: PR #251 logs failures only. Destination for expired links awaits human decision.' },
      { capture: 'off', title: '3. Email opted out', caption: 'Web alerts remain available when email notifications are disabled.' },
    ],
  },
}

const CAPTURE_OPTIONS = [
  { id: 'mail', label: 'Direct approval email (v1.8.0)' },
  { id: 'review', label: 'Approve request screen' },
  { id: 'old', label: 'Workspace link (v1.7.0)' },
  { id: 'home', label: 'Find request in workspace' },
  { id: 'inbox', label: 'Reviewer inbox' },
  { id: 'prefs', label: 'Notification preferences' },
  { id: 'saved', label: 'Preferences saved confirmation' },
  { id: 'denied', label: 'Access denied boundary' },
  { id: 'disabled', label: 'Expired link fallback' },
  { id: 'regression', label: 'Button label diff capture' },
]

const BRAND_SWATCHES = {
  primary: ['#185845', '#1d4d7a', '#5b3a82', '#8a3b2c', '#20221f'],
  secondary: ['#235dba', '#18734e', '#8e5507', '#7242ab', '#4c5750'],
}

function nowStamp() {
  const d = new Date()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `Dec 19, ${hh}:${mm}`
}

function fmtTimer(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function readLiveFacts(state, simDelta) {
  const scenario = state?.scenario || 'delivery'
  const agreed = simDelta?.agreed !== undefined ? simDelta.agreed : Boolean(state?.agreed)
  const expiry = simDelta?.expiry !== undefined ? simDelta.expiry : (state?.expiry || '')
  const labelReviewed = simDelta?.labelReviewed !== undefined ? simDelta.labelReviewed : Boolean(state?.labelReviewed)
  const baseline = state?.baseline || 'v1.7.0'
  const release = state?.release || 'v1.8.0'
  const tasks = Array.isArray(state?.tasks) ? state.tasks : []

  const expiryStatus = agreed
    ? `Confirmed: ${expiry || 'Return to reviewer inbox without exposing details'}`
    : expiry
      ? `Proposed (${expiry}) — awaiting engineering confirmation`
      : 'Unresolved — human decision needed before NC-44 ships'

  const nc44Status = agreed
    ? 'Unblocked — fallback destination agreed'
    : 'Blocked — PR #251 logs failures only; fallback destination unresolved'

  const labelStatus = labelReviewed
    ? 'Reviewed and accepted separately from the shorter route'
    : 'Needs separate review — PR #248 changed button label alongside destination'

  return {
    scenario,
    baseline,
    release,
    agreed,
    expiry,
    labelReviewed,
    expiryStatus,
    nc44Status,
    labelStatus,
    completionRate: 'Unknown (not yet measured)',
    taskCount: tasks.length || 6,
    shippedSummary: scenario === 'planning'
      ? 'Planning phase — Decision 04 agreed for access check; expiry destination open'
      : `${release} deployed Dec 18 (compared with ${baseline} on Dec 11)`,
  }
}

function allocateMinutes(slides, totalMinutes) {
  const visible = slides.filter((s) => !s.hidden)
  if (!visible.length) return slides
  const weights = visible.map((s) => {
    if (s.layout === 'cover' || s.layout === 'closing') return 1
    if (s.layout === 'walkthrough' || s.layout === 'comparison' || s.layout === 'diagram') return 2.5
    return 1.8
  })
  const sumW = weights.reduce((a, b) => a + b, 0)
  const raw = weights.map((w) => Math.max(0.5, Math.round(((w / sumW) * totalMinutes) * 2) / 2))
  let currentSum = raw.reduce((a, b) => a + b, 0)
  let guard = 0
  while (Math.abs(currentSum - totalMinutes) >= 0.5 && guard < 40) {
    const idx = visible.length > 2 ? 1 + (guard % (visible.length - 2)) : 0
    if (currentSum < totalMinutes) {
      raw[idx] = Math.round((raw[idx] + 0.5) * 2) / 2
      currentSum = Math.round((currentSum + 0.5) * 2) / 2
    } else if (raw[idx] > 0.5) {
      raw[idx] = Math.round((raw[idx] - 0.5) * 2) / 2
      currentSum = Math.round((currentSum - 0.5) * 2) / 2
    }
    guard++
  }
  let vi = 0
  return slides.map((s) => (s.hidden ? { ...s, minutes: 0 } : { ...s, minutes: raw[vi++] }))
}

function buildAudienceSlides(audience, scope, purpose, duration, facts) {
  const scopeLabel = SCOPES.find((s) => s.id === scope)?.label || 'Release v1.8.0'
  const purposeLabel = PURPOSES.find((p) => p.id === purpose)?.label || 'Release demonstration'

  const base = []

  if (audience === 'stakeholder') {
    base.push(
      {
        id: 's1',
        layout: 'cover',
        kicker: `Stakeholder briefing · ${purposeLabel}`,
        title: `Notification Centre ${facts.release}: faster approvals, clear boundaries`,
        subtitle: `How direct approval links and preference confirmations shipped on Dec 18, what remains unknown, and the one decision needed next.`,
        bullets: [
          facts.shippedSummary,
          'Shorter approval path shipped intentionally; completion rate remains unmeasured',
          `Open decision: ${facts.expiryStatus}`,
        ],
        capture: 'mail',
        factKeys: ['shippedSummary', 'expiryStatus'],
        evidence: [
          { label: `Release ${facts.release}`, page: 'evolution', id: facts.release },
          { label: 'Product story', page: 'story', id: facts.release },
        ],
        notes: 'Open with the reviewer pain point: people lost the request after landing in the workspace. Emphasize we are not claiming a completion-rate lift yet.',
      },
      {
        id: 's2',
        layout: 'walkthrough',
        kicker: 'Live product walkthrough',
        title: 'Reviewers now reach the request in 3 steps instead of 4',
        subtitle: 'Replay the captured v1.8.0 approval flow, compare with v1.7.0, or inspect the saved-preferences flow without leaving the slide.',
        bullets: [
          'Direct link from email opens the matching request after checking access (NC-42 / PR #248).',
          'Opted-out reviewers keep web alerts and now see an explicit saved confirmation (NC-43 / PR #246).',
        ],
        capture: 'mail',
        factKeys: ['labelStatus'],
        evidence: [
          { label: 'Approval journey', page: 'features', id: 'approval' },
          { label: 'Preferences journey', page: 'features', id: 'preferences' },
        ],
        notes: 'Step through inbox -> mail -> review. If asked about the old flow, switch the scenario dropdown right here to v1.7.0 Baseline.',
      },
      {
        id: 's3',
        layout: 'metrics',
        kicker: 'Expected vs observed outcomes',
        title: 'Keep forecasts separate from measured results',
        subtitle: 'Delivery evidence confirms the shorter journey shipped; reviewer completion rate has not been measured yet.',
        bullets: [
          'Forecast: removing the workspace hop should reduce abandoned approvals.',
          `Observed: Completion rate is ${facts.completionRate}. NC-45 tracking is still in progress.`,
          `Button label change: ${facts.labelStatus}.`,
        ],
        capture: 'review',
        factKeys: ['completionRate', 'labelStatus'],
        evidence: [
          { label: 'NC-45 Tracking', page: 'tasks', id: 'NC-45' },
          { label: 'Label review', page: 'features', id: 'label' },
        ],
        notes: 'Do not invent an adoption percentage if pressed. Point directly to NC-45 (Mira, PR #253) as the instrumentation follow-up.',
      },
      {
        id: 's4',
        layout: 'timeline',
        kicker: 'Milestones & delivery facts',
        title: 'Two releases shipped; expired-link handling stays gated',
        subtitle: 'Same delivery ledger shared across Engineering, Product, and Stakeholder decks.',
        bullets: [
          `${facts.baseline} (Dec 11): workspace email link + opted-out email suppression (PR #245).`,
          `${facts.release} (Dec 18): direct approval link (PR #248) + preference saved state (PR #246).`,
          `Dec 19: PR #251 logs expired-link failures only. ${facts.nc44Status}.`,
        ],
        capture: 'saved',
        factKeys: ['shippedSummary', 'nc44Status'],
        evidence: [
          { label: `Evolution ${facts.release}`, page: 'evolution', id: facts.release },
          { label: 'NC-44 Expired links', page: 'tasks', id: 'NC-44' },
        ],
        notes: 'Clarify why merged PR #251 does not close NC-44: logging failures is not a user-facing fallback destination.',
      },
      {
        id: 's5',
        layout: 'decisions',
        kicker: 'Decisions needed & risks',
        title: 'One product decision unblocks expired-link handling',
        subtitle: 'Independent work continued safely while NC-44 waited for a confirmed destination.',
        bullets: [
          `Expired-link destination: ${facts.expiryStatus}.`,
          `Button label change in PR #248: ${facts.labelStatus}.`,
          'Privacy risk mitigated: Decision 04 keeps access checks mandatory so expired links never leak request details.',
        ],
        capture: 'disabled',
        factKeys: ['expiryStatus', 'nc44Status', 'labelStatus'],
        evidence: [
          { label: 'Decision 04', page: 'plan', id: 'D04' },
          { label: 'Expiry question', page: 'plan', id: 'expiry' },
        ],
        notes: 'Ask stakeholders whether they prefer a generic expiry message or routing back to the reviewer inbox.',
      },
      {
        id: 's6',
        layout: 'closing',
        kicker: 'Next steps',
        title: 'Confirm expiry fallback and measure approval completion',
        subtitle: `${scopeLabel} · Grounded in live Notification Centre records.`,
        bullets: [
          '1. Confirm the expired-link destination to unblock NC-44.',
          '2. Complete separate review of the PR #248 button label change.',
          '3. Finish NC-45 instrumentation before reporting completion-rate outcomes.',
        ],
        capture: 'review',
        factKeys: ['expiryStatus', 'labelStatus'],
        evidence: [
          { label: 'Open Plan map', page: 'plan', id: 'expiry' },
          { label: 'Open Task map', page: 'tasks', id: 'NC-44' },
        ],
        notes: 'Wrap up and offer to jump into Feature map or Plan map for live Q&A.',
      },
    )
  } else if (audience === 'product') {
    base.push(
      {
        id: 's1',
        layout: 'cover',
        kicker: `Product review · ${purposeLabel}`,
        title: `Approval & preference journeys in ${facts.release}`,
        subtitle: 'Comparing customer experience before and after direct links, separating intended improvements from items needing review.',
        bullets: [
          'Customer problem: reviewers lost track of requests after landing in the workspace.',
          `Delivered in ${facts.release}: 3-step approval journey + preference saved confirmation.`,
          `Open product questions: ${facts.expiryStatus}`,
        ],
        capture: 'mail',
        factKeys: ['shippedSummary', 'expiryStatus'],
        evidence: [
          { label: 'Brief · Expiry', page: 'brief', id: 'expiry' },
          { label: 'Story v1.8.0', page: 'story', id: facts.release },
        ],
        notes: 'Frame around reviewer clarity and separating intentional UX improvements from accidental copy changes.',
      },
      {
        id: 's2',
        layout: 'comparison',
        kicker: 'Illustrated journey comparison',
        title: `${facts.baseline} vs ${facts.release}: shorter route vs button label`,
        subtitle: 'The removed workspace hop was intended by Decision 04. The button label change shipped in the same PR and is tracked separately.',
        bullets: [
          `Intended change: 4 steps (${facts.baseline}) reduced to 3 steps (${facts.release}).`,
          `Separate review item: ${facts.labelStatus}.`,
          'Approved v1.7.0 baseline remains preserved until review finishes.',
        ],
        capture: 'regression',
        factKeys: ['labelStatus'],
        evidence: [
          { label: 'Compare approval', page: 'features', id: 'approval' },
          { label: 'Inspect label diff', page: 'features', id: 'label' },
        ],
        notes: 'Toggle Focus Diff to highlight the button copy change without rolling back the direct-link route.',
      },
      {
        id: 's3',
        layout: 'walkthrough',
        kicker: 'Interactive capture replay',
        title: 'Inspect approval, preferences, and edge-case journeys',
        subtitle: 'Walk through real captured screens across both happy paths and access-denied / opted-out states.',
        bullets: [
          'Approval path skips the workspace while preserving access checks (NC-42).',
          'Preferences path adds a confirmation screen (PR #246) while keeping web alerts active (NC-43).',
        ],
        capture: 'saved',
        factKeys: ['shippedSummary'],
        evidence: [
          { label: 'Feature map · Approval', page: 'features', id: 'approval' },
          { label: 'Feature map · Preferences', page: 'features', id: 'preferences' },
        ],
        notes: 'Switch to Preferences saved state to show Sam’s PR #246 confirmation screen.',
      },
      {
        id: 's4',
        layout: 'diagram',
        kicker: 'Design decisions & acceptance criteria',
        title: 'Decision 04 isolates the expired-link fallback from shipped work',
        subtitle: 'Expand the Decision 04 branch below to inspect fallback options and how NC-44 depends on them.',
        bullets: [
          'Confirmed: signed-in reviewers land on the matching request; unauthorized users see no private details.',
          `Open fallback: ${facts.expiryStatus}.`,
          'NC-43 preferences proceeded independently without waiting on expiry resolution.',
        ],
        capture: 'denied',
        factKeys: ['expiryStatus', 'nc44Status'],
        evidence: [
          { label: 'Plan · Decision 04', page: 'plan', id: 'D04' },
          { label: 'Brief · Expiry', page: 'brief', id: 'expiry' },
        ],
        notes: 'Click Expand branch on Decision 04 if reviewers ask why NC-43 was not blocked.',
      },
      {
        id: 's5',
        layout: 'metrics',
        kicker: 'Verification & outcome honesty',
        title: 'Verified in E2E captures; completion rate still unknown',
        subtitle: 'Captured journeys prove functional behavior, not yet business conversion.',
        bullets: [
          'E2E verified: direct approval route and preference saved state.',
          `Completion rate: ${facts.completionRate} (awaiting NC-45).`,
          `NC-44 status: ${facts.nc44Status}.`,
        ],
        capture: 'review',
        factKeys: ['completionRate', 'nc44Status'],
        evidence: [
          { label: 'NC-42 Access check', page: 'tasks', id: 'NC-42' },
          { label: 'NC-45 Tracking', page: 'tasks', id: 'NC-45' },
        ],
        notes: 'Keep product stakeholders aligned that E2E pass != measured completion lift.',
      },
      {
        id: 's6',
        layout: 'closing',
        kicker: 'Product sign-off items',
        title: 'Resolve two open review items without blocking live users',
        subtitle: `${scopeLabel} · All evidence linked back to Feature map and Brief.`,
        bullets: [
          `1. Decide expired-link destination (${facts.expiryStatus}).`,
          `2. Complete label review (${facts.labelStatus}).`,
        ],
        capture: 'mail',
        factKeys: ['expiryStatus', 'labelStatus'],
        evidence: [
          { label: 'Inspect label', page: 'features', id: 'label' },
          { label: 'Resolve expiry', page: 'plan', id: 'expiry' },
        ],
        notes: 'Close by asking Product owners to record the fallback choice in Plan map.',
      },
    )
  } else {
    // Engineering
    base.push(
      {
        id: 's1',
        layout: 'cover',
        kicker: `Engineering walkthrough · ${purposeLabel}`,
        title: `Notification Centre ${facts.release}: architecture, PRs & boundaries`,
        subtitle: 'Decision 04 access enforcement, PR-to-release traceability, E2E capture diffs, and why PR #251 does not close NC-44.',
        bullets: [
          facts.shippedSummary,
          'PR #248 (NC-42) and PR #246 (NC-43) live in v1.8.0; PR #251 merged Dec 19 (logging only).',
          `Completion rate: ${facts.completionRate}.`,
        ],
        capture: 'denied',
        factKeys: ['shippedSummary', 'nc44Status'],
        evidence: [
          { label: 'PR #248', page: 'evolution', id: 'PR-248' },
          { label: 'NC-42', page: 'tasks', id: 'NC-42' },
        ],
        notes: 'Focus on traceability from Decision 04 -> tasks -> merged PRs -> production releases.',
      },
      {
        id: 's2',
        layout: 'diagram',
        kicker: 'Architecture & dependency graph',
        title: 'Access-checked routing and isolated expiry dependency',
        subtitle: 'Zoom into the dependency map or expand Decision 04 to verify why NC-43 shipped while NC-44 remains blocked.',
        bullets: [
          'NC-42 (Rafi, PR #248) enforces access check before rendering request details.',
          `NC-44 (Rafi, PR #251): ${facts.nc44Status}.`,
          'NC-46 (Sam) tracks explicit access-boundary test coverage.',
        ],
        capture: 'denied',
        factKeys: ['nc44Status', 'expiryStatus'],
        evidence: [
          { label: 'Decision 04', page: 'plan', id: 'D04' },
          { label: 'NC-44 Task', page: 'tasks', id: 'NC-44' },
        ],
        notes: 'Zoom to 135% if showing on a projector. Emphasize that redirecting after expiry without an access check could leak metadata.',
      },
      {
        id: 's3',
        layout: 'timeline',
        kicker: 'PR & deployment ledger',
        title: `Trace every PR from ${facts.baseline} through ${facts.release}`,
        subtitle: 'Exact merge and deployment dates from the Notification Centre release ledger.',
        bullets: [
          'PR #241 (Mira / NC-41): one email per reviewer event.',
          `PR #245 (Sam / NC-43): suppress opted-out email — deployed Dec 11 (${facts.baseline}).`,
          `PR #246 (Sam / NC-43) + PR #248 (Rafi / NC-42) — deployed Dec 18 (${facts.release}).`,
          'PR #251 (Rafi / NC-44): expired-link failure logging — merged Dec 19, undeployed, fallback open.',
        ],
        capture: 'mail',
        factKeys: ['shippedSummary', 'nc44Status'],
        evidence: [
          { label: `Evolution ${facts.release}`, page: 'evolution', id: facts.release },
          { label: 'PR #248 diff', page: 'evolution', id: 'PR-248' },
        ],
        notes: 'Call out that PR #248 touched both the destination route and the button label in one commit.',
      },
      {
        id: 's4',
        layout: 'comparison',
        kicker: 'E2E test coverage & capture diff',
        title: 'Approval E2E diff: route change vs button label coupling',
        subtitle: 'Automated E2E captures flagged two diffs in PR #248 so reviewers can accept the route while holding the copy change.',
        bullets: [
          'Step count dropped 4 -> 3 (`old` and `home` removed from approval flow).',
          `Label diff status: ${facts.labelStatus}.`,
          'Preferences E2E confirms saved state without breaking web alert delivery.',
        ],
        capture: 'regression',
        factKeys: ['labelStatus'],
        evidence: [
          { label: 'Label comparison', page: 'features', id: 'label' },
          { label: 'Approval journey', page: 'features', id: 'approval' },
        ],
        notes: 'Show how the baseline v1.7.0 remains untouched until the label change is explicitly reviewed.',
      },
      {
        id: 's5',
        layout: 'walkthrough',
        kicker: 'Security & alternate-path verification',
        title: 'Replay access-denied, expired-link, and direct-approval captures',
        subtitle: 'Switch scenarios inline to verify boundary behavior without running the full product.',
        bullets: [
          'Access-denied capture confirms zero request metadata leaks to unauthorized sessions.',
          'Expired-link state awaits confirmed fallback destination before NC-44 implementation completes.',
        ],
        capture: 'denied',
        factKeys: ['nc44Status'],
        evidence: [
          { label: 'NC-46 Boundaries', page: 'tasks', id: 'NC-46' },
          { label: 'Approval E2E', page: 'features', id: 'approval' },
        ],
        notes: 'Default to Access & expiry states or v1.8.0 Direct approval depending on team questions.',
      },
      {
        id: 's6',
        layout: 'metrics',
        kicker: 'Technical risks & open engineering tasks',
        title: 'Instrumentation pending; completion rate remains unknown',
        subtitle: 'No fabricated telemetry — NC-45 and NC-46 define the remaining engineering work.',
        bullets: [
          `Completion rate: ${facts.completionRate} (NC-45 / PR #253 in progress).`,
          `NC-44: ${facts.nc44Status}.`,
          'NC-46: access-boundary regression suite queued for Sam.',
        ],
        capture: 'disabled',
        factKeys: ['completionRate', 'nc44Status'],
        evidence: [
          { label: 'NC-44', page: 'tasks', id: 'NC-44' },
          { label: 'NC-46', page: 'tasks', id: 'NC-46' },
        ],
        notes: 'Highlight that NC-46 can start in parallel while NC-44 waits on Product’s expiry decision.',
      },
    )
  }

  return allocateMinutes(
    base.map((s) => ({
      ...s,
      locked: false,
      hidden: false,
      manualEdit: false,
    })),
    duration,
  )
}

function createDeckSnapshot(versionNum, audience, scope, purpose, duration, facts) {
  return {
    id: `v${versionNum}`,
    label: `v${versionNum} · ${nowStamp()}`,
    createdAt: nowStamp(),
    audience,
    scope,
    purpose,
    duration,
    snapshotFacts: { ...facts },
    slides: buildAudienceSlides(audience, scope, purpose, duration, facts),
  }
}

function computeDrift(deck, liveFacts) {
  if (!deck) return []
  const changedKeys = Object.keys(liveFacts).filter(
    (k) => typeof liveFacts[k] !== 'object' && deck.snapshotFacts[k] !== liveFacts[k],
  )
  if (!changedKeys.length) return []

  const freshSlides = buildAudienceSlides(
    deck.audience,
    deck.scope,
    deck.purpose,
    deck.duration,
    liveFacts,
  )
  const freshById = new Map(freshSlides.map((s) => [s.id, s]))

  const drifted = []
  for (const slide of deck.slides) {
    const keys = (slide.factKeys || []).filter((k) => changedKeys.includes(k))
    if (!keys.length) continue
    const fresh = freshById.get(slide.id)
    if (!fresh) continue
    drifted.push({
      slideId: slide.id,
      slideTitle: slide.title,
      locked: Boolean(slide.locked),
      manualEdit: Boolean(slide.manualEdit),
      changedKeys: keys,
      beforeSummary: keys.map((k) => deck.snapshotFacts[k]).join(' · '),
      afterSummary: keys.map((k) => liveFacts[k]).join(' · '),
      freshSlide: fresh,
    })
  }
  return drifted
}

function buildPptxSequence(deck) {
  const out = []
  let num = 1
  for (const slide of deck.slides) {
    if (slide.hidden) continue
    if (slide.layout === 'walkthrough') {
      const scenario = REPLAY_SCENARIOS['v180-approval']
      scenario.steps.forEach((step, idx) => {
        out.push({
          num: num++,
          sourceId: slide.id,
          title: `${slide.title} (${idx + 1}/${scenario.steps.length}: ${step.title})`,
          kind: 'Sequential journey slide',
          badges: ['Editable text', 'Captured PNG', 'Unrolled from interactive replay'],
          capture: step.capture,
          layout: 'walkthrough',
        })
      })
    } else if (slide.layout === 'diagram') {
      out.push({
        num: num++,
        sourceId: slide.id,
        title: slide.title,
        kind: 'Native diagram slide',
        badges: ['Editable text', 'Supported PPTX shapes'],
        capture: null,
        layout: 'diagram',
      })
    } else if (slide.layout === 'comparison') {
      out.push({
        num: num++,
        sourceId: slide.id,
        title: slide.title,
        kind: 'Comparison layout',
        badges: ['Editable text', '2 Captured PNGs'],
        capture: 'regression',
        layout: 'comparison',
      })
    } else {
      out.push({
        num: num++,
        sourceId: slide.id,
        title: slide.title,
        kind: `${slide.layout.charAt(0).toUpperCase() + slide.layout.slice(1)} layout`,
        badges: slide.capture ? ['Editable text', 'Captured PNG'] : ['Editable text'],
        capture: slide.capture || null,
        layout: slide.layout,
      })
    }
  }
  return out
}

function answerBoardQuestion(question, facts) {
  const q = question.toLowerCase()
  if (q.includes('completion') || q.includes('metric') || q.includes('rate') || q.includes('lift')) {
    return {
      text: `Completion rate is ${facts.completionRate}. NC-45 (Mira, PR #253) is still in progress to instrument completed reviews. Do not cite a measured improvement yet.`,
      evidence: { label: 'Open NC-45', page: 'tasks', id: 'NC-45' },
    }
  }
  if (q.includes('251') || q.includes('nc-44') || q.includes('expir') || q.includes('block')) {
    return {
      text: `PR #251 (merged Dec 19) only logs expired-link failures and has no production deployment recorded. NC-44 status: ${facts.nc44Status}. Decision 04 keeps access checks mandatory so expired links never leak private details.`,
      evidence: { label: 'Inspect NC-44', page: 'tasks', id: 'NC-44' },
    }
  }
  if (q.includes('label') || q.includes('button') || q.includes('248')) {
    return {
      text: `PR #248 changed both the email destination and the button label together in ${facts.release}. Label status: ${facts.labelStatus}. The shorter approval route was intended by Decision 04.`,
      evidence: { label: 'Inspect label diff', page: 'features', id: 'label' },
    }
  }
  return {
    text: `From Notification Centre board evidence: ${facts.shippedSummary}. Direct approval (NC-42 / PR #248) and preference confirmation (NC-43 / PR #246) shipped; completion rate remains ${facts.completionRate}; expired-link fallback is ${facts.expiryStatus}.`,
    evidence: { label: `Release ${facts.release}`, page: 'evolution', id: facts.release },
  }
}

function renderBrandLogoSvg(logoType, primary) {
  if (logoType === 'beacon') {
    return `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="4" fill="${primary}"/><circle cx="10" cy="10" r="3.5" fill="#ffffff"/></svg>`
  }
  if (logoType === 'grid') {
    return `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="7" height="7" rx="1.5" fill="${primary}"/><rect x="11" y="2" width="7" height="7" rx="1.5" fill="${primary}" opacity="0.5"/><rect x="2" y="11" width="7" height="7" rx="1.5" fill="${primary}" opacity="0.5"/><rect x="11" y="11" width="7" height="7" rx="1.5" fill="${primary}"/></svg>`
  }
  return `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="17" rx="4" fill="${primary}"/><text x="10" y="13.5" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700" font-family="Inter,sans-serif">NC</text></svg>`
}

export function mount(root, ctx) {
  const esc = ctx.esc || ((s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'))
  const captureUrl = ctx.capture || ((name) => `../captures/${name}.png`)
  const icon = ctx.icon || (() => '')
  const toast = ctx.toast || (() => {})
  const preview = ctx.preview || ((page, id) => ctx.go(page, id))
  const setFullscreen = ctx.fullscreen || (() => {})

  const local = ctx.local
  if (!local._init) {
    const initialFacts = readLiveFacts(ctx.state, null)
    const initAudience = AUDIENCES.some((a) => a.id === ctx.id) ? ctx.id : 'stakeholder'
    const initScope = initialFacts.scenario === 'planning' ? 'planning' : 'release-v180'
    const initPurpose = initialFacts.scenario === 'planning' ? 'planning-proposal' : 'release-demo'
    const deck = createDeckSnapshot(1, initAudience, initScope, initPurpose, 10, initialFacts)
    Object.assign(local, {
      _init: true,
      audience: initAudience,
      scope: initScope,
      purpose: initPurpose,
      duration: 10,
      mode: ctx.id === 'present' ? 'present' : 'studio',
      overviewOpen: false,
      drawer: null,
      brand: {
        logo: 'monogram',
        primary: '#185845',
        secondary: '#235dba',
        font: 'editorial',
        theme: 'light',
        showCoverMeta: true,
        showClosingNext: true,
      },
      versions: [deck],
      activeVersionIndex: 0,
      selectedSlideId: deck.slides[0].id,
      replayScenario: 'v180-approval',
      replayStep: 0,
      compareMode: 'side-by-side',
      diagramZoom: 1,
      diagramExpanded: false,
      pointerOn: false,
      annotateOn: false,
      annotations: {},
      timerSec: 0,
      timerRunning: false,
      qaMessages: [],
      simSourceDelta: null,
      refreshSelections: {},
      preserveManualEdits: true,
      lastScenario: initialFacts.scenario,
    })
  } else if (AUDIENCES.some((a) => a.id === ctx.id) && local.audience !== ctx.id) {
    local.audience = ctx.id
  }

  let timerHandle = null
  let drawingStroke = null

  function getDeck() {
    return local.versions[local.activeVersionIndex] || local.versions[0]
  }

  function getVisibleSlides(deck = getDeck()) {
    return deck.slides.filter((s) => !s.hidden)
  }

  function getSelectedSlide(deck = getDeck()) {
    const found = deck.slides.find((s) => s.id === local.selectedSlideId)
    if (found && (local.mode === 'studio' || !found.hidden)) return found
    const vis = getVisibleSlides(deck)
    const fallback = vis[0] || deck.slides[0]
    if (fallback) local.selectedSlideId = fallback.id
    return fallback
  }

  function applyBrandAttrs() {
    root.dataset.theme = local.brand.theme
    root.dataset.font = local.brand.font
    root.style.setProperty('--p-primary', local.brand.primary)
    root.style.setProperty('--p-secondary', local.brand.secondary)
    root.classList.toggle('is-present', local.mode === 'present')
    root.classList.toggle('is-presenter', local.mode === 'presenter')
  }

  function syncTimer() {
    if (timerHandle) {
      clearInterval(timerHandle)
      timerHandle = null
    }
    if (local.timerRunning) {
      timerHandle = setInterval(() => {
        local.timerSec += 1
        const readout = root.querySelector('.pres-timer-readout')
        if (readout) readout.textContent = fmtTimer(local.timerSec)
        const pace = root.querySelector('.pres-pace-pill')
        if (pace) {
          const targetSec = local.duration * 60
          pace.textContent = local.timerSec > targetSec ? 'Over target pace' : `Target ${local.duration} min`
          pace.className = `pres-pill pres-pace-pill ${local.timerSec > targetSec ? 'warn' : 'ok'}`
        }
      }, 1000)
    }
  }

  ctx.signal?.addEventListener('abort', () => {
    if (timerHandle) clearInterval(timerHandle)
    setFullscreen(false)
  })

  function renderEvidenceChips(evidence, isAudienceView) {
    if (!evidence || !evidence.length) return ''
    return `<div class="pres-evidence-row">
      ${evidence
        .map(
          (ev) => `<button type="button" class="pres-ev-chip" data-action="${isAudienceView ? 'go-evidence' : 'preview-evidence'}" data-page="${esc(ev.page)}" data-id="${esc(ev.id)}">
            ${icon('link')}<span>${esc(ev.label)}</span>
          </button>`,
        )
        .join('')}
    </div>`
  }

  function renderSlideBody(slide, deck, isAudienceView) {
    const facts = deck.snapshotFacts
    const bulletsHtml = slide.bullets?.length
      ? `<ul class="pres-bullets">${slide.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
      : ''

    if (slide.layout === 'cover') {
      return `<div class="pres-cover-grid">
        <div>
          <div class="pres-slide-kicker">${esc(slide.kicker)}</div>
          <h2 class="pres-cover-title pres-stage-title">${esc(slide.title)}</h2>
          <p class="pres-slide-subtitle pres-stage-subtitle">${esc(slide.subtitle)}</p>
          ${
            local.brand.showCoverMeta
              ? `<div class="pres-cover-meta">
                  <span class="pres-pill info">${esc(AUDIENCES.find((a) => a.id === deck.audience)?.label || deck.audience)} audience</span>
                  <span class="pres-pill">${esc(deck.duration)} min</span>
                  <span class="pres-pill">Snapshot ${esc(deck.label)}</span>
                </div>`
              : ''
          }
        </div>
        <div class="pres-cover-card">
          <div class="eyebrow">Key facts in this snapshot</div>
          ${bulletsHtml}
          ${slide.capture ? `<div class="pres-capture-frame"><img src="${esc(captureUrl(slide.capture))}" alt="${esc(slide.title)}"></div>` : ''}
        </div>
      </div>`
    }

    if (slide.layout === 'comparison') {
      const focusDiff = local.compareMode === 'focus-diff'
      return `<div class="pres-compare-toolbar">
        <div class="pres-segmented" role="group" aria-label="Comparison view">
          <button type="button" class="pres-seg-btn ${!focusDiff ? 'active' : ''}" data-action="compare-mode" data-mode="side-by-side">Side-by-side</button>
          <button type="button" class="pres-seg-btn ${focusDiff ? 'active' : ''}" data-action="compare-mode" data-mode="focus-diff">Highlight differences</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="features" data-id="approval">Open approval journey</button>
          <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="features" data-id="label">Inspect label diff</button>
        </div>
      </div>
      <div class="pres-compare-grid">
        <div class="pres-compare-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${esc(facts.baseline)} · Baseline (4 steps)</strong>
            <span class="pres-pill">Preserved</span>
          </div>
          <div class="pres-capture-frame">
            <img src="${esc(captureUrl(focusDiff ? 'old' : 'home'))}" alt="v1.7.0 baseline screen">
          </div>
          <p class="muted" style="font-size:12px;">Email opened the workspace landing screen; reviewers then searched for the request before approving.</p>
        </div>
        <div class="pres-compare-card highlight">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${esc(facts.release)} · Direct link (3 steps)</strong>
            <span class="pres-pill ${facts.labelReviewed ? 'ok' : 'warn'}">${facts.labelReviewed ? 'Label reviewed' : 'Label needs review'}</span>
          </div>
          <div class="pres-capture-frame">
            <img src="${esc(captureUrl(focusDiff ? 'regression' : 'mail'))}" alt="v1.8.0 direct link screen">
          </div>
          <p class="muted" style="font-size:12px;">${focusDiff ? 'Diff focus: PR #248 changed both destination (intended) and button label (tracked separately).' : 'Email opens the matching request directly after access check (NC-42 / PR #248).'}</p>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'walkthrough') {
      const scenario = REPLAY_SCENARIOS[local.replayScenario] || REPLAY_SCENARIOS['v180-approval']
      const stepIdx = Math.min(local.replayStep, scenario.steps.length - 1)
      const step = scenario.steps[stepIdx]
      return `<div class="pres-replay-layout">
        <div class="pres-replay-stage">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
            <select class="pres-select" aria-label="Replay scenario" data-action="replay-scenario">
              ${Object.values(REPLAY_SCENARIOS)
                .map((sc) => `<option value="${esc(sc.id)}" ${sc.id === scenario.id ? 'selected' : ''}>${esc(sc.label)}</option>`)
                .join('')}
            </select>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn pres-btn-sm" data-action="replay-step" data-step="${Math.max(0, stepIdx - 1)}" ${stepIdx === 0 ? 'disabled' : ''}>Prev</button>
              <button type="button" class="btn pres-btn-sm" data-action="replay-step" data-step="${Math.min(scenario.steps.length - 1, stepIdx + 1)}" ${stepIdx === scenario.steps.length - 1 ? 'disabled' : ''}>Next</button>
            </div>
          </div>
          <img class="pres-replay-img" src="${esc(captureUrl(step.capture))}" alt="${esc(step.title)}">
          <div class="pres-step-strip">
            ${scenario.steps
              .map(
                (st, i) => `<button type="button" class="pres-step-btn ${i === stepIdx ? 'active' : ''}" data-action="replay-step" data-step="${i}">${esc(st.title)}</button>`,
              )
              .join('')}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="pres-cover-card">
            <div class="eyebrow">Step ${stepIdx + 1} of ${scenario.steps.length}</div>
            <strong>${esc(step.title)}</strong>
            <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(step.caption)}</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">
              <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="${esc(scenario.route[0])}" data-id="${esc(scenario.route[1])}">
                Open in Feature map
              </button>
            </div>
          </div>
          ${bulletsHtml}
        </div>
      </div>`
    }

    if (slide.layout === 'diagram') {
      const z = local.diagramZoom || 1
      return `<div class="pres-compare-toolbar">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="eyebrow">Interactive decision & dependency map</span>
          <button type="button" class="btn pres-btn-sm" data-action="diagram-zoom" data-zoom="1" ${z === 1 ? 'disabled' : ''}>100%</button>
          <button type="button" class="btn pres-btn-sm" data-action="diagram-zoom" data-zoom="1.25" ${z > 1 ? 'disabled' : ''}>Zoom 125%</button>
          <button type="button" class="btn pres-btn-sm" data-action="diagram-expand">${local.diagramExpanded ? 'Collapse Decision 04' : 'Expand Decision 04 branch'}</button>
        </div>
        <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="D04">Open Plan map</button>
      </div>
      <div class="pres-diagram-wrap">
        <div class="pres-diagram-canvas" style="transform:scale(${z});width:${z > 1 ? '88%' : '100%'};">
          <div class="pres-node confirmed">
            <span class="pres-pill ok">Confirmed</span>
            <div class="pres-node-title">Decision 04 · Access check</div>
            <div class="pres-node-desc">Open the matching request after verifying reviewer access. Never expose details to unauthorized sessions.</div>
            ${
              local.diagramExpanded
                ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--p-slide-line);font-size:11px;">
                    <strong>Fallback options under review:</strong><br>
                    1. Generic expiry notice<br>
                    2. Return to reviewer inbox
                  </div>`
                : ''
            }
          </div>
          <div class="pres-node confirmed">
            <span class="pres-pill ok">Shipped · ${esc(facts.release)}</span>
            <div class="pres-node-title">NC-42 & NC-43</div>
            <div class="pres-node-desc">PR #248 (direct link) and PR #245/#246 (preferences + saved state) shipped independently without waiting on expiry.</div>
          </div>
          <div class="pres-node ${facts.agreed ? 'confirmed' : 'blocked'}">
            <span class="pres-pill ${facts.agreed ? 'ok' : 'danger'}">${facts.agreed ? 'Unblocked' : 'Blocked'}</span>
            <div class="pres-node-title">NC-44 · Expired links</div>
            <div class="pres-node-desc">${esc(facts.nc44Status)}.</div>
          </div>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'metrics') {
      return `<div class="pres-metrics-grid">
        <div class="pres-metric-card">
          <span class="pres-pill info">Forecast · Expected</span>
          <div class="pres-metric-val">4 → 3 steps</div>
          <p class="muted" style="font-size:12px;">Removing the workspace hop is expected to reduce reviewer drop-off.</p>
        </div>
        <div class="pres-metric-card">
          <span class="pres-pill warn">Observed · Measured</span>
          <div class="pres-metric-val unknown">Unknown</div>
          <p class="muted" style="font-size:12px;">Reviewer completion rate has not been measured yet. NC-45 (PR #253) tracks instrumentation.</p>
        </div>
        <div class="pres-metric-card">
          <span class="pres-pill ${facts.agreed ? 'ok' : 'danger'}">Delivery ledger</span>
          <div class="pres-metric-val">${facts.agreed ? '0 blocked' : '1 blocked'}</div>
          <p class="muted" style="font-size:12px;">${esc(facts.nc44Status)}.</p>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'timeline') {
      return `<div class="pres-timeline">
        <div class="pres-tl-item">
          <span class="eyebrow">Dec 11 · ${esc(facts.baseline)}</span>
          <strong>Baseline + PR #245</strong>
          <p class="muted" style="font-size:12px;">Approval emails opened the workspace. Opted-out email suppression shipped.</p>
        </div>
        <div class="pres-tl-item secondary">
          <span class="eyebrow">Dec 17 · PR #246</span>
          <strong>Preference confirmation</strong>
          <p class="muted" style="font-size:12px;">Sam added explicit saved confirmation screen for NC-43.</p>
        </div>
        <div class="pres-tl-item">
          <span class="eyebrow">Dec 18 · ${esc(facts.release)}</span>
          <strong>Direct link live (PR #248)</strong>
          <p class="muted" style="font-size:12px;">Rafi shipped NC-42 direct link + button label change to production.</p>
        </div>
        <div class="pres-tl-item amber">
          <span class="eyebrow">Dec 19 · PR #251</span>
          <strong>Expired-link logging only</strong>
          <p class="muted" style="font-size:12px;">Merged, not deployed. ${esc(facts.nc44Status)}.</p>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'decisions') {
      return `<div class="pres-compare-grid">
        <div class="pres-compare-card ${facts.agreed ? 'highlight' : ''}">
          <span class="pres-pill ${facts.agreed ? 'ok' : 'danger'}">${facts.agreed ? 'Confirmed' : 'Decision needed'}</span>
          <strong>Where do expired approval links go?</strong>
          <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(facts.expiryStatus)}.</p>
          <div><button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="expiry">Open in Plan map</button></div>
        </div>
        <div class="pres-compare-card ${facts.labelReviewed ? 'highlight' : ''}">
          <span class="pres-pill ${facts.labelReviewed ? 'ok' : 'warn'}">${facts.labelReviewed ? 'Reviewed' : 'Review open'}</span>
          <strong>PR #248 button label change</strong>
          <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(facts.labelStatus)}.</p>
          <div><button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="features" data-id="label">Open in Feature map</button></div>
        </div>
      </div>
      ${bulletsHtml}`
    }

    // Closing or generic custom slide
    return `<div class="pres-cover-grid">
      <div>
        ${bulletsHtml}
      </div>
      ${
        slide.capture
          ? `<div class="pres-capture-frame"><img src="${esc(captureUrl(slide.capture))}" alt="${esc(slide.title)}"></div>`
          : `<div class="pres-cover-card"><div class="eyebrow">Snapshot</div><strong>${esc(deck.label)}</strong><p class="muted" style="font-size:12px;">Completion rate remains ${esc(facts.completionRate)}.</p></div>`
      }
    </div>`
  }

  function renderSlideStage(slide, deck, { isAudienceView = false, showInk = false } = {}) {
    const visible = getVisibleSlides(deck)
    const pos = visible.findIndex((s) => s.id === slide.id)
    const strokes = local.annotations[slide.id] || []
    const inkPaths = strokes
      .map((pts) => {
        if (pts.length < 2) return ''
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
        return `<path d="${d}" fill="none" stroke="#b43038" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
      })
      .join('')

    return `<div class="pres-slide" data-slide-stage="${esc(slide.id)}">
      <div class="pres-slide-accent-bar"></div>
      ${
        showInk
          ? `<svg class="pres-ink-layer ${local.annotateOn ? 'drawing' : ''}" viewBox="0 0 1000 560" preserveAspectRatio="none">${inkPaths}</svg>
             <div class="pres-laser-dot"></div>`
          : ''
      }
      <div class="pres-slide-header">
        <div>
          ${
            slide.layout !== 'cover'
              ? `<div class="pres-slide-kicker">${esc(slide.kicker)}</div>
                 <h2 class="pres-slide-title pres-stage-title">${esc(slide.title)}</h2>
                 <p class="pres-slide-subtitle pres-stage-subtitle">${esc(slide.subtitle)}</p>`
              : ''
          }
        </div>
        <div class="pres-brand-mark">
          ${renderBrandLogoSvg(local.brand.logo, local.brand.primary)}
          <span>Notification Centre</span>
        </div>
      </div>
      <div class="pres-slide-body">
        ${renderSlideBody(slide, deck, isAudienceView)}
      </div>
      <div class="pres-slide-footer">
        ${renderEvidenceChips(slide.evidence, isAudienceView)}
        <div style="display:flex;align-items:center;gap:10px;">
          <span>${esc(deck.label)}</span>
          <span>Slide ${pos >= 0 ? pos + 1 : '–'} / ${visible.length}</span>
        </div>
      </div>
    </div>`
  }

  function renderDrawer(deck, drift, liveFacts) {
    if (!local.drawer) return ''

    if (local.drawer === 'refresh') {
      return `<div class="pres-modal-backdrop" data-action="close-drawer-backdrop">
        <div class="pres-drawer" role="dialog" aria-label="Selective refresh">
          <div class="pres-drawer-head">
            <div>
              <div class="eyebrow">Deliberate refresh</div>
              <h2 style="font-size:18px;font-weight:700;">Review newer board evidence</h2>
            </div>
            <button type="button" class="btn pres-btn-icon" data-action="close-drawer" aria-label="Close">${icon('close') || '×'}</button>
          </div>
          <div class="pres-drawer-body">
            <div class="pres-card" style="padding:12px;">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                <span style="font-size:13px;">Active deck snapshot: <strong>${esc(deck.label)}</strong></span>
                <button type="button" class="btn pres-btn-sm" data-action="simulate-source-change">
                  ${local.simSourceDelta ? 'Reset simulated change' : 'Simulate source change'}
                </button>
              </div>
              <p class="muted" style="font-size:12px;">Source changes never overwrite an active presentation automatically. Refreshing creates a new immutable version while preserving ${esc(deck.id)}.</p>
            </div>

            ${
              !drift.length
                ? `<div class="pres-card">
                    <strong>All slides match current board evidence</strong>
                    <p class="muted" style="font-size:13px;">Use "Simulate source change" above (or confirm Decision 04 in Plan map / accept the label in Feature map) to test selective refresh without disturbing the live audience deck.</p>
                  </div>`
                : `<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:550;">
                    <input type="checkbox" data-action="toggle-preserve-edits" ${local.preserveManualEdits ? 'checked' : ''}>
                    Protect manual slide wording edits during refresh
                  </label>
                  ${drift
                    .map((d) => {
                      const checked = !d.locked && local.refreshSelections[d.slideId] !== false
                      return `<div class="pres-diff-item">
                        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                          <label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                            <input type="checkbox" data-action="toggle-refresh-slide" data-slide-id="${esc(d.slideId)}" ${checked ? 'checked' : ''} ${d.locked ? 'disabled' : ''}>
                            ${esc(d.slideTitle)}
                          </label>
                          <div style="display:flex;gap:5px;">
                            ${d.locked ? '<span class="pres-tag locked">Locked — protected</span>' : ''}
                            ${d.manualEdit ? '<span class="pres-tag edited">Manual edit</span>' : ''}
                          </div>
                        </div>
                        <div class="pres-diff-cols">
                          <div class="pres-diff-box">
                            <div class="eyebrow" style="margin-bottom:4px;">In ${esc(deck.id)}</div>
                            <div>${esc(d.beforeSummary)}</div>
                          </div>
                          <div class="pres-diff-box after">
                            <div class="eyebrow" style="margin-bottom:4px;">Live board</div>
                            <div>${esc(d.afterSummary)}</div>
                          </div>
                        </div>
                      </div>`
                    })
                    .join('')}`
            }
          </div>
          <div class="pres-drawer-foot">
            <button type="button" class="btn" data-action="close-drawer">Keep ${esc(deck.id)} as-is</button>
            ${
              drift.length
                ? `<button type="button" class="btn primary" data-action="apply-refresh">Refresh selected as v${local.versions.length + 1}</button>`
                : ''
            }
          </div>
        </div>
      </div>`
    }

    if (local.drawer === 'branding') {
      return `<div class="pres-modal-backdrop" data-action="close-drawer-backdrop">
        <div class="pres-drawer" role="dialog" aria-label="Project branding">
          <div class="pres-drawer-head">
            <div>
              <div class="eyebrow">Project-level branding</div>
              <h2 style="font-size:18px;font-weight:700;">Notification Centre theme</h2>
            </div>
            <button type="button" class="btn pres-btn-icon" data-action="close-drawer" aria-label="Close">${icon('close') || '×'}</button>
          </div>
          <div class="pres-drawer-body">
            <p class="muted" style="font-size:13px;">Applied consistently across native full-screen slides, diagrams, captures, and PowerPoint (.pptx) export. No custom template editor required.</p>

            <div class="pres-field">
              <span class="pres-field-label">Project logo mark</span>
              <div class="pres-segmented">
                ${['monogram', 'beacon', 'grid']
                  .map(
                    (l) => `<button type="button" class="pres-seg-btn ${local.brand.logo === l ? 'active' : ''}" data-action="brand-set" data-key="logo" data-val="${l}">${l.charAt(0).toUpperCase() + l.slice(1)}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Primary color</span>
              <div class="pres-swatch-row">
                ${BRAND_SWATCHES.primary
                  .map(
                    (hex) => `<button type="button" class="pres-swatch ${local.brand.primary === hex ? 'active' : ''}" style="background:${hex}" data-action="brand-set" data-key="primary" data-val="${hex}" aria-label="Primary ${hex}"></button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Secondary color</span>
              <div class="pres-swatch-row">
                ${BRAND_SWATCHES.secondary
                  .map(
                    (hex) => `<button type="button" class="pres-swatch ${local.brand.secondary === hex ? 'active' : ''}" style="background:${hex}" data-action="brand-set" data-key="secondary" data-val="${hex}" aria-label="Secondary ${hex}"></button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Slide theme</span>
              <div class="pres-segmented">
                <button type="button" class="pres-seg-btn ${local.brand.theme === 'light' ? 'active' : ''}" data-action="brand-set" data-key="theme" data-val="light">Light</button>
                <button type="button" class="pres-seg-btn ${local.brand.theme === 'dark' ? 'active' : ''}" data-action="brand-set" data-key="theme" data-val="dark">Dark</button>
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Typography pairing</span>
              <div class="pres-segmented">
                <button type="button" class="pres-seg-btn ${local.brand.font === 'editorial' ? 'active' : ''}" data-action="brand-set" data-key="font" data-val="editorial">Inter Editorial</button>
                <button type="button" class="pres-seg-btn ${local.brand.font === 'executive' ? 'active' : ''}" data-action="brand-set" data-key="font" data-val="executive">Georgia Executive</button>
                <button type="button" class="pres-seg-btn ${local.brand.font === 'technical' ? 'active' : ''}" data-action="brand-set" data-key="font" data-val="technical">Inter Technical</button>
              </div>
            </div>

            <label style="display:flex;align-items:center;gap:8px;font-size:13px;">
              <input type="checkbox" data-action="brand-toggle" data-key="showCoverMeta" ${local.brand.showCoverMeta ? 'checked' : ''}>
              Show audience, duration and snapshot metadata on cover slide
            </label>
          </div>
          <div class="pres-drawer-foot">
            <button type="button" class="btn primary" data-action="close-drawer">Done</button>
          </div>
        </div>
      </div>`
    }

    if (local.drawer === 'export') {
      const seq = buildPptxSequence(deck)
      const hiddenCount = deck.slides.filter((s) => s.hidden).length
      const notesCount = deck.slides.filter((s) => s.notes && s.notes.trim()).length
      return `<div class="pres-modal-backdrop" data-action="close-drawer-backdrop">
        <div class="pres-drawer" role="dialog" aria-label="PowerPoint export preview">
          <div class="pres-drawer-head">
            <div>
              <div class="eyebrow">PowerPoint export (.pptx only)</div>
              <h2 style="font-size:18px;font-weight:700;">Labeled export sequence preview</h2>
            </div>
            <button type="button" class="btn pres-btn-icon" data-action="close-drawer" aria-label="Close">${icon('close') || '×'}</button>
          </div>
          <div class="pres-drawer-body">
            <div class="pres-card" style="padding:12px;">
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <span class="pres-pill ok">PowerPoint (.pptx) only</span>
                <span class="pres-pill ok">0 private notes exported (${notesCount} excluded)</span>
                <span class="pres-pill ok">0 agent chats exported</span>
                ${hiddenCount ? `<span class="pres-pill">${hiddenCount} hidden slide(s) omitted</span>` : ''}
              </div>
              <p class="muted" style="font-size:12px;">Interactive journeys expand into sequential static slides with captured PNGs. Text and supported diagram shapes remain editable in PowerPoint. External share links, PDF, HTML, and image export are excluded by policy.</p>
            </div>

            <div class="pres-pptx-list">
              ${seq
                .map(
                  (item) => `<div class="pres-pptx-card">
                    <div class="pres-pptx-thumb" style="border-top:3px solid ${esc(local.brand.primary)};">
                      ${item.capture ? `<img src="${esc(captureUrl(item.capture))}" alt="">` : `<span>${esc(item.layout.toUpperCase())}</span>`}
                    </div>
                    <div style="display:flex;flex-direction:column;gap:4px;min-width:0;">
                      <div style="font-size:12px;font-weight:650;">Slide ${item.num} · ${esc(item.title)}</div>
                      <div style="display:flex;flex-wrap:wrap;gap:4px;">
                        ${item.badges.map((b) => `<span class="pres-tag">${esc(b)}</span>`).join('')}
                      </div>
                    </div>
                  </div>`,
                )
                .join('')}
            </div>
          </div>
          <div class="pres-drawer-foot">
            <button type="button" class="btn" data-action="close-drawer">Close</button>
            <button type="button" class="btn primary" data-action="confirm-pptx">Generate .pptx preview (${seq.length} slides)</button>
          </div>
        </div>
      </div>`
    }

    return ''
  }

  function renderStudio(deck, slide, drift, liveFacts) {
    const connected = Boolean(ctx.state?.connected)
    const isEmpty = liveFacts.scenario === 'empty'
    const totalMin = deck.slides.reduce((sum, s) => sum + (s.hidden ? 0 : s.minutes || 0), 0)

    return `
      <header class="pres-topbar">
        <div class="pres-title-group">
          <div class="eyebrow">Presentation · Notification Centre</div>
          <div class="pres-title-row">
            <h1 class="pres-h1">Audience decks</h1>
            <select class="pres-select" aria-label="Deck version history" data-action="select-version">
              ${local.versions
                .map((v, i) => `<option value="${i}" ${i === local.activeVersionIndex ? 'selected' : ''}>Snapshot ${esc(v.label)}</option>`)
                .join('')}
            </select>
            <button type="button" class="pres-pill ${drift.length ? 'warn' : 'ok'}" data-action="open-drawer" data-drawer="refresh">
              ${drift.length ? `${drift.length} slide${drift.length === 1 ? '' : 's'} have newer evidence` : 'Snapshot up to date'}
            </button>
          </div>
        </div>
        <div class="pres-actions">
          <button type="button" class="btn" data-action="open-drawer" data-drawer="branding">Branding</button>
          <button type="button" class="btn" data-action="open-drawer" data-drawer="export">Export .pptx</button>
          <button type="button" class="btn" data-action="enter-presenter">Dual-screen presenter</button>
          <button type="button" class="btn primary" data-action="enter-present">Present full screen</button>
        </div>
      </header>

      ${
        isEmpty
          ? `<div class="pres-banner empty-banner">
              <div class="pres-banner-text">
                <strong>Empty project state — sample Notification Centre preview loaded</strong>
                <span class="muted">No sources or brief have been published yet. You can still edit slides manually, or connect an agent and add materials in Workshop.</span>
              </div>
              <div class="pres-banner-actions">
                <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="workshop" data-id="">Open Workshop</button>
                <button type="button" class="btn pres-btn-sm primary" data-action="connect-agent">Connect agent</button>
              </div>
            </div>`
          : !connected
            ? `<div class="pres-banner">
                <div class="pres-banner-text">
                  <strong>Agent disconnected — existing deck remains fully usable</strong>
                  <span class="muted">You can edit slides, present full screen, and preview PowerPoint export offline. Connect an agent to propose new outlines or answer presenter Q&A.</span>
                </div>
                <div class="pres-banner-actions">
                  <button type="button" class="btn pres-btn-sm primary" data-action="connect-agent">Connect agent</button>
                </div>
              </div>`
            : ''
      }

      <section class="pres-config" aria-label="Deck configuration">
        <div class="pres-field">
          <span class="pres-field-label">Audience</span>
          <div class="pres-segmented" role="group" aria-label="Audience">
            ${AUDIENCES.map(
              (a) => `<button type="button" class="pres-seg-btn ${local.audience === a.id ? 'active' : ''}" data-action="set-audience" data-val="${a.id}">${esc(a.label)}</button>`,
            ).join('')}
          </div>
        </div>

        <div class="pres-field">
          <span class="pres-field-label">Scope</span>
          <select class="pres-select" aria-label="Scope" data-action="set-scope">
            ${SCOPES.map((s) => `<option value="${s.id}" ${local.scope === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </div>

        <div class="pres-field">
          <span class="pres-field-label">Purpose</span>
          <select class="pres-select" aria-label="Purpose" data-action="set-purpose">
            ${PURPOSES.map((p) => `<option value="${p.id}" ${local.purpose === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
          </select>
        </div>

        <div class="pres-field">
          <span class="pres-field-label">Duration</span>
          <div class="pres-duration-row">
            <div class="pres-segmented">
              ${[5, 10, 15]
                .map(
                  (m) => `<button type="button" class="pres-seg-btn ${local.duration === m ? 'active' : ''}" data-action="set-duration" data-val="${m}">${m}m</button>`,
                )
                .join('')}
            </div>
            <input type="number" min="3" max="45" class="pres-duration-input" aria-label="Custom duration minutes" value="${local.duration}" data-action="custom-duration">
            <span class="muted" style="font-size:12px;">min</span>
          </div>
        </div>

        <div class="pres-config-right">
          <button type="button" class="btn pres-btn-sm" data-action="simulate-source-change">
            ${local.simSourceDelta ? 'Reset source update' : 'Simulate source change'}
          </button>
          <button type="button" class="btn pres-btn-sm" data-action="propose-outline">Propose outline</button>
        </div>
      </section>

      <div class="pres-studio">
        <aside class="pres-outline" aria-label="Storyboard outline">
          <div class="pres-outline-head">
            <div>
              <div class="eyebrow">Storyboard outline</div>
              <div class="muted" style="font-size:12px;">${deck.slides.filter((s) => !s.hidden).length} visible · ${totalMin} min total</div>
            </div>
            <button type="button" class="btn pres-btn-sm" data-action="add-slide">${icon('plus')} Add</button>
          </div>
          <div class="pres-outline-list">
            ${deck.slides
              .map((s, idx) => {
                const isStale = drift.some((d) => d.slideId === s.id)
                const isSelected = s.id === slide.id
                return `<div class="pres-outline-item ${isSelected ? 'selected' : ''} ${s.hidden ? 'is-hidden' : ''}" data-action="select-slide" data-slide-id="${esc(s.id)}">
                  <div class="pres-outline-top">
                    <span class="pres-outline-num">${idx + 1}.</span>
                    <span class="pres-outline-title">${esc(s.title)}</span>
                    <span class="pres-outline-min">${s.hidden ? 'Hidden' : `${s.minutes}m`}</span>
                  </div>
                  <div class="pres-outline-meta">
                    <span class="pres-tag">${esc(s.layout)}</span>
                    ${s.locked ? '<span class="pres-tag locked">Locked</span>' : ''}
                    ${s.manualEdit ? '<span class="pres-tag edited">Edited</span>' : ''}
                    ${isStale ? '<span class="pres-tag stale">Newer evidence</span>' : ''}
                  </div>
                  ${
                    isSelected
                      ? `<div class="pres-outline-tools">
                          <button type="button" class="pres-mini-btn" data-action="move-slide" data-dir="-1" data-slide-id="${esc(s.id)}" ${idx === 0 ? 'disabled' : ''}>Up</button>
                          <button type="button" class="pres-mini-btn" data-action="move-slide" data-dir="1" data-slide-id="${esc(s.id)}" ${idx === deck.slides.length - 1 ? 'disabled' : ''}>Down</button>
                          <button type="button" class="pres-mini-btn" data-action="dup-slide" data-slide-id="${esc(s.id)}">Duplicate</button>
                          <button type="button" class="pres-mini-btn ${s.hidden ? 'active' : ''}" data-action="toggle-hide" data-slide-id="${esc(s.id)}">${s.hidden ? 'Show' : 'Hide'}</button>
                          <button type="button" class="pres-mini-btn ${s.locked ? 'active' : ''}" data-action="toggle-lock" data-slide-id="${esc(s.id)}">${s.locked ? 'Unlock' : 'Lock'}</button>
                          <button type="button" class="pres-mini-btn" data-action="remove-slide" data-slide-id="${esc(s.id)}" ${deck.slides.length <= 1 ? 'disabled' : ''}>Remove</button>
                        </div>`
                      : ''
                  }
                </div>`
              })
              .join('')}
          </div>
        </aside>

        <main class="pres-workspace">
          <div class="pres-stage-shell">
            <div class="pres-stage-bar">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span class="eyebrow">Audience slide preview</span>
                <span class="muted" style="font-size:12px;">${esc(AUDIENCES.find((a) => a.id === deck.audience)?.summary || '')}</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <button type="button" class="btn pres-btn-sm" data-action="ai-refine" data-kind="simplify">Simplify</button>
                <button type="button" class="btn pres-btn-sm" data-action="ai-refine" data-kind="expand">Expand</button>
                <button type="button" class="btn pres-btn-sm" data-action="ai-refine" data-kind="regen">Regenerate slide</button>
              </div>
            </div>
            ${renderSlideStage(slide, deck, { isAudienceView: false })}
          </div>

          <div class="pres-editor-grid">
            <section class="pres-card" aria-label="Edit slide content">
              <div class="pres-card-head">
                <div>
                  <div class="eyebrow">Slide content</div>
                  <strong style="font-size:14px;">Edit text & visual</strong>
                </div>
                <span class="pres-pill ${slide.manualEdit ? 'info' : ''}" data-edit-pill>${slide.manualEdit ? 'Manual edit protected' : 'Synced to snapshot'}</span>
              </div>
              <div class="pres-field">
                <label class="pres-field-label">Headline</label>
                <input type="text" class="pres-input" data-edit="title" value="${esc(slide.title)}">
              </div>
              <div class="pres-field">
                <label class="pres-field-label">Subtitle / takeaway</label>
                <input type="text" class="pres-input" data-edit="subtitle" value="${esc(slide.subtitle)}">
              </div>
              <div class="pres-field">
                <label class="pres-field-label">Replace capture visual</label>
                <select class="pres-select" data-action="replace-capture">
                  ${CAPTURE_OPTIONS.map((c) => `<option value="${c.id}" ${slide.capture === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
                </select>
              </div>
            </section>

            <section class="pres-card pres-private-card" aria-label="Private presenter notes">
              <div class="pres-card-head">
                <div>
                  <div class="eyebrow">Presenter notes</div>
                  <strong style="font-size:14px;">Private speaker cues</strong>
                </div>
                <span class="pres-pill ok">Private · Never projected</span>
              </div>
              <textarea class="pres-textarea" data-edit="notes" placeholder="Add private talking points, Q&A reminders, or timing cues...">${esc(slide.notes || '')}</textarea>
              <p class="muted" style="font-size:12px;">Notes appear only in your private Presenter window and are excluded from the audience display and PowerPoint (.pptx) export.</p>
            </section>
          </div>
        </main>
      </div>
      ${renderDrawer(deck, drift, liveFacts)}
    `
  }

  function renderPresent(deck, slide, drift) {
    const visible = getVisibleSlides(deck)
    const idx = Math.max(0, visible.findIndex((s) => s.id === slide.id))
    return `<div class="pres-present-wrap">
      ${
        local.overviewOpen
          ? `<div class="pres-overview-grid" aria-label="Slide overview">
              ${visible
                .map(
                  (s, i) => `<button type="button" class="pres-overview-tile ${s.id === slide.id ? 'active' : ''}" data-action="jump-slide" data-slide-id="${esc(s.id)}">
                    <span class="eyebrow">Slide ${i + 1} · ${s.minutes}m</span>
                    <strong style="font-size:13px;">${esc(s.title)}</strong>
                    <span style="font-size:11px;color:#a3aba2;">${esc(s.layout)}</span>
                  </button>`,
                )
                .join('')}
            </div>`
          : renderSlideStage(slide, deck, { isAudienceView: true, showInk: true })
      }
      <div class="pres-present-bar" role="toolbar" aria-label="Presentation controls">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="nav-slide" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>${icon('left')} Prev</button>
          <span style="font-size:13px;font-weight:600;">${idx + 1} / ${visible.length}</span>
          <button type="button" class="btn" data-action="nav-slide" data-dir="1" ${idx >= visible.length - 1 ? 'disabled' : ''}>Next ${icon('right')}</button>
          <button type="button" class="btn" data-action="toggle-overview">${local.overviewOpen ? 'Back to slide' : 'Overview (G)'}</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn ${local.pointerOn ? 'primary' : ''}" data-action="toggle-pointer">Pointer</button>
          <button type="button" class="btn ${local.annotateOn ? 'primary' : ''}" data-action="toggle-annotate">Annotate</button>
          ${
            (local.annotations[slide.id] || []).length
              ? `<button type="button" class="btn" data-action="clear-ink">Clear ink</button>`
              : ''
          }
          <button type="button" class="btn" data-action="enter-presenter">Presenter window (P)</button>
          <button type="button" class="btn" data-action="exit-present">Exit (Esc)</button>
        </div>
      </div>
    </div>`
  }

  function renderPresenterConsole(deck, slide, drift, liveFacts) {
    const visible = getVisibleSlides(deck)
    const idx = Math.max(0, visible.findIndex((s) => s.id === slide.id))
    const nextSlide = visible[idx + 1] || null
    const connected = Boolean(ctx.state?.connected)

    return `<div class="pres-dual-shell">
      <div class="pres-dual-top">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <strong>Dual-screen Presenter Console</strong>
          <span class="pres-pill ok">Snapshot ${esc(deck.label)} · Audience display locked stable</span>
          ${
            drift.length
              ? `<button type="button" class="pres-pill warn" data-action="open-drawer" data-drawer="refresh">${drift.length} newer board update${drift.length === 1 ? '' : 's'} (preview)</button>`
              : ''
          }
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="simulate-source-change">${local.simSourceDelta ? 'Reset source change' : 'Simulate source change'}</button>
          <button type="button" class="btn" data-action="enter-present">Single-screen audience view</button>
          <button type="button" class="btn primary" data-action="exit-present">Exit to studio</button>
        </div>
      </div>

      <div class="pres-dual-grid">
        <div class="pres-dual-pane">
          <div class="pres-pane-badge">
            <span class="pres-pill ok">Public · Audience Display</span>
            <span>Private notes & agent chat never appear here</span>
          </div>
          ${renderSlideStage(slide, deck, { isAudienceView: true, showInk: true })}
          <div class="pres-present-bar">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="btn" data-action="nav-slide" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>Prev</button>
              <span style="font-size:13px;font-weight:600;">Slide ${idx + 1} / ${visible.length}</span>
              <button type="button" class="btn" data-action="nav-slide" data-dir="1" ${idx >= visible.length - 1 ? 'disabled' : ''}>Next</button>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="btn ${local.pointerOn ? 'primary' : ''}" data-action="toggle-pointer">Pointer</button>
              <button type="button" class="btn ${local.annotateOn ? 'primary' : ''}" data-action="toggle-annotate">Annotate</button>
              ${(local.annotations[slide.id] || []).length ? `<button type="button" class="btn" data-action="clear-ink">Clear ink</button>` : ''}
            </div>
          </div>
        </div>

        <aside class="pres-dual-pane" aria-label="Private presenter tools">
          <div class="pres-pane-badge">
            <span class="pres-pill agent">Private · Presenter Window</span>
            <span>Visible only to presenter</span>
          </div>

          <div class="pres-private-box">
            <div class="pres-timer-row">
              <div>
                <div class="eyebrow" style="color:#a3aba2;">Elapsed time</div>
                <div class="pres-timer-readout">${fmtTimer(local.timerSec)}</div>
              </div>
              <span class="pres-pill pres-pace-pill ${local.timerSec > local.duration * 60 ? 'warn' : 'ok'}">Target ${local.duration} min</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn" data-action="timer-toggle">${local.timerRunning ? 'Pause' : 'Start'}</button>
                <button type="button" class="btn" data-action="timer-reset">Reset</button>
              </div>
            </div>
          </div>

          <div class="pres-private-box">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="eyebrow" style="color:#a3aba2;">Private speaker notes</span>
              <span style="font-size:11px;color:#7cd4b3;">Off audience screen</span>
            </div>
            <textarea class="pres-textarea" data-edit="notes" rows="4" placeholder="Private notes for this slide...">${esc(slide.notes || '')}</textarea>
          </div>

          <div class="pres-private-box">
            <div class="eyebrow" style="color:#a3aba2;">Up next</div>
            ${
              nextSlide
                ? `<div><strong style="font-size:13px;">${esc(nextSlide.title)}</strong><div style="font-size:12px;color:#a3aba2;margin-top:2px;">${esc(nextSlide.layout)} · ${nextSlide.minutes}m</div></div>`
                : `<div style="font-size:12px;color:#a3aba2;">Final slide in deck</div>`
            }
          </div>

          <div class="pres-private-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span class="eyebrow" style="color:#a3aba2;">Private Board Q&A Agent</span>
              <span style="font-size:11px;color:#d9c8ee;">Private · Presenter decides what to show</span>
            </div>
            ${
              !connected
                ? `<div style="font-size:12px;color:#d6b984;">Agent disconnected. Slides and notes remain usable offline. <button type="button" class="btn" style="margin-left:6px;" data-action="connect-agent">Connect</button></div>`
                : ''
            }
            <div class="pres-qa-log">
              ${
                local.qaMessages.length
                  ? local.qaMessages
                      .map(
                        (m) => `<div class="pres-qa-msg ${m.role}">
                          <div>${esc(m.text)}</div>
                          ${
                            m.evidence
                              ? `<div style="margin-top:6px;"><button type="button" class="btn" data-action="go-evidence" data-page="${esc(m.evidence.page)}" data-id="${esc(m.evidence.id)}">${esc(m.evidence.label)}</button></div>`
                              : ''
                          }
                        </div>`,
                      )
                      .join('')
                  : `<div style="font-size:12px;color:#a3aba2;">Ask about PR #251, completion rate, or button label review. Answers stay private.</div>`
              }
            </div>
            <form data-action="qa-submit" style="display:flex;gap:6px;">
              <input type="text" class="pres-input" name="q" placeholder="Ask board evidence privately..." autocomplete="off">
              <button type="submit" class="btn">Ask</button>
            </form>
          </div>
        </aside>
      </div>
      ${renderDrawer(deck, drift, liveFacts)}
    </div>`
  }

  function render() {
    applyBrandAttrs()
    const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
    const deck = getDeck()
    const slide = getSelectedSlide(deck)
    const drift = computeDrift(deck, liveFacts)

    if (local.mode === 'present') {
      setFullscreen(true)
      root.innerHTML = renderPresent(deck, slide, drift)
    } else if (local.mode === 'presenter') {
      setFullscreen(true)
      root.innerHTML = renderPresenterConsole(deck, slide, drift, liveFacts)
    } else {
      setFullscreen(false)
      root.innerHTML = renderStudio(deck, slide, drift, liveFacts)
    }
    syncTimer()
  }

  function rebuildDeckForConfig(announce) {
    const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
    const nextDeck = createDeckSnapshot(
      local.versions.length + 1,
      local.audience,
      local.scope,
      local.purpose,
      local.duration,
      liveFacts,
    )
    local.versions.push(nextDeck)
    local.activeVersionIndex = local.versions.length - 1
    local.selectedSlideId = nextDeck.slides[0].id
    if (announce) toast(announce)
    render()
  }

  function stepSlide(dir) {
    const deck = getDeck()
    const visible = getVisibleSlides(deck)
    const cur = visible.findIndex((s) => s.id === local.selectedSlideId)
    const nextIdx = Math.max(0, Math.min(visible.length - 1, (cur < 0 ? 0 : cur) + dir))
    if (visible[nextIdx] && visible[nextIdx].id !== local.selectedSlideId) {
      local.selectedSlideId = visible[nextIdx].id
      local.overviewOpen = false
      render()
    }
  }

  // Targeted DOM updates for text editing (no full re-render on keystrokes!)
  root.addEventListener(
    'input',
    (e) => {
      const target = e.target
      const editField = target.dataset?.edit
      if (!editField) return
      const deck = getDeck()
      const slide = getSelectedSlide(deck)
      if (!slide) return

      if (editField === 'notes') {
        slide.notes = target.value
        return
      }
      if (editField === 'title') {
        slide.title = target.value
        slide.manualEdit = true
        const stageTitle = root.querySelector('.pres-stage-title')
        if (stageTitle) stageTitle.textContent = slide.title
        const outlineTitle = root.querySelector(`.pres-outline-item[data-slide-id="${slide.id}"] .pres-outline-title`)
        if (outlineTitle) outlineTitle.textContent = slide.title
        const pill = root.querySelector('[data-edit-pill]')
        if (pill) {
          pill.textContent = 'Manual edit protected'
          pill.className = 'pres-pill info'
        }
        return
      }
      if (editField === 'subtitle') {
        slide.subtitle = target.value
        slide.manualEdit = true
        const stageSub = root.querySelector('.pres-stage-subtitle')
        if (stageSub) stageSub.textContent = slide.subtitle
        const pill = root.querySelector('[data-edit-pill]')
        if (pill) {
          pill.textContent = 'Manual edit protected'
          pill.className = 'pres-pill info'
        }
      }
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'change',
    (e) => {
      const target = e.target
      const action = target.dataset?.action
      if (!action) return

      if (action === 'select-version') {
        local.activeVersionIndex = Number(target.value) || 0
        const deck = getDeck()
        if (!deck.slides.some((s) => s.id === local.selectedSlideId)) {
          local.selectedSlideId = deck.slides[0]?.id || 's1'
        }
        render()
        return
      }
      if (action === 'set-scope') {
        local.scope = target.value
        rebuildDeckForConfig(`Updated scope: ${SCOPES.find((s) => s.id === local.scope)?.label}`)
        return
      }
      if (action === 'set-purpose') {
        local.purpose = target.value
        rebuildDeckForConfig(`Updated purpose: ${PURPOSES.find((p) => p.id === local.purpose)?.label}`)
        return
      }
      if (action === 'custom-duration') {
        const mins = Math.max(3, Math.min(45, Number(target.value) || 10))
        local.duration = mins
        const deck = getDeck()
        deck.duration = mins
        deck.slides = allocateMinutes(deck.slides, mins)
        render()
        return
      }
      if (action === 'replay-scenario') {
        local.replayScenario = target.value
        local.replayStep = 0
        render()
        return
      }
      if (action === 'replace-capture') {
        const slide = getSelectedSlide()
        if (slide) {
          slide.capture = target.value
          slide.manualEdit = true
          render()
        }
        return
      }
      if (action === 'toggle-preserve-edits') {
        local.preserveManualEdits = target.checked
        return
      }
      if (action === 'toggle-refresh-slide') {
        local.refreshSelections[target.dataset.slideId] = target.checked
        return
      }
      if (action === 'brand-toggle') {
        local.brand[target.dataset.key] = target.checked
        render()
      }
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'submit',
    (e) => {
      const form = e.target.closest('form[data-action="qa-submit"]')
      if (!form) return
      e.preventDefault()
      const input = form.querySelector('input[name="q"]')
      const q = (input?.value || '').trim()
      if (!q) return
      const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
      local.qaMessages.push({ role: 'user', text: q })
      const job = ctx.job ? ctx.job('Answer presenter question privately') : null
      if (!ctx.state?.connected) {
        local.qaMessages.push({
          role: 'agent',
          text: 'Agent is disconnected. Reconnect to query live board evidence; existing slides remain usable.',
        })
      } else {
        const ans = answerBoardQuestion(q, liveFacts)
        local.qaMessages.push({ role: 'agent', text: ans.text, evidence: ans.evidence })
        job?.finish?.()
      }
      render()
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('[data-action]')
      if (!el) return
      const action = el.dataset.action

      if (action === 'close-drawer-backdrop') {
        if (e.target === el) {
          local.drawer = null
          render()
        }
        return
      }
      if (action === 'close-drawer') {
        local.drawer = null
        render()
        return
      }
      if (action === 'open-drawer') {
        local.drawer = el.dataset.drawer
        render()
        return
      }
      if (action === 'set-audience') {
        if (local.audience !== el.dataset.val) {
          local.audience = el.dataset.val
          rebuildDeckForConfig(`Switched story to ${AUDIENCES.find((a) => a.id === local.audience)?.label} audience`)
        }
        return
      }
      if (action === 'set-duration') {
        const mins = Number(el.dataset.val) || 10
        local.duration = mins
        const deck = getDeck()
        deck.duration = mins
        deck.slides = allocateMinutes(deck.slides, mins)
        render()
        return
      }
      if (action === 'propose-outline') {
        const job = ctx.job ? ctx.job(`Propose ${local.audience} storyboard (${local.duration}m)`) : null
        if (!ctx.state?.connected) {
          toast('Agent disconnected — connect an agent to propose a fresh outline, or edit slides manually.')
          return
        }
        job?.finish?.()
        rebuildDeckForConfig(`Proposed ${local.audience} storyboard fitted to ${local.duration} min`)
        return
      }
      if (action === 'connect-agent') {
        ctx.connect?.()
        return
      }
      if (action === 'select-slide') {
        if (e.target.closest('.pres-outline-tools')) return
        local.selectedSlideId = el.dataset.slideId
        render()
        return
      }
      if (action === 'move-slide') {
        const deck = getDeck()
        const idx = deck.slides.findIndex((s) => s.id === el.dataset.slideId)
        const targetIdx = idx + Number(el.dataset.dir)
        if (idx >= 0 && targetIdx >= 0 && targetIdx < deck.slides.length) {
          const [item] = deck.slides.splice(idx, 1)
          deck.slides.splice(targetIdx, 0, item)
          render()
        }
        return
      }
      if (action === 'dup-slide') {
        const deck = getDeck()
        const idx = deck.slides.findIndex((s) => s.id === el.dataset.slideId)
        if (idx >= 0) {
          const copy = {
            ...deck.slides[idx],
            id: `s${Date.now().toString(36)}`,
            title: `${deck.slides[idx].title} (copy)`,
            bullets: [...(deck.slides[idx].bullets || [])],
            locked: false,
          }
          deck.slides.splice(idx + 1, 0, copy)
          deck.slides = allocateMinutes(deck.slides, deck.duration)
          local.selectedSlideId = copy.id
          render()
        }
        return
      }
      if (action === 'toggle-hide') {
        const deck = getDeck()
        const s = deck.slides.find((x) => x.id === el.dataset.slideId)
        if (s) {
          const visibleCount = deck.slides.filter((x) => !x.hidden).length
          if (!s.hidden && visibleCount <= 1) {
            toast('Keep at least one visible slide in the deck.')
            return
          }
          s.hidden = !s.hidden
          deck.slides = allocateMinutes(deck.slides, deck.duration)
          render()
        }
        return
      }
      if (action === 'toggle-lock') {
        const deck = getDeck()
        const s = deck.slides.find((x) => x.id === el.dataset.slideId)
        if (s) {
          s.locked = !s.locked
          toast(s.locked ? 'Slide locked against automatic refresh.' : 'Slide unlocked.')
          render()
        }
        return
      }
      if (action === 'remove-slide') {
        const deck = getDeck()
        if (deck.slides.length <= 1) return
        const idx = deck.slides.findIndex((s) => s.id === el.dataset.slideId)
        if (idx >= 0) {
          deck.slides.splice(idx, 1)
          deck.slides = allocateMinutes(deck.slides, deck.duration)
          local.selectedSlideId = deck.slides[Math.max(0, idx - 1)].id
          toast('Slide removed from storyboard.')
          render()
        }
        return
      }
      if (action === 'add-slide') {
        const deck = getDeck()
        const newSlide = {
          id: `s${Date.now().toString(36)}`,
          layout: 'closing',
          kicker: 'Custom slide',
          title: 'Additional discussion point',
          subtitle: 'Grounded in Notification Centre evidence.',
          bullets: ['Add key takeaway or supporting observation here.'],
          capture: 'mail',
          factKeys: [],
          evidence: [{ label: 'Release v1.8.0', page: 'evolution', id: deck.snapshotFacts.release }],
          notes: '',
          locked: false,
          hidden: false,
          manualEdit: true,
        }
        deck.slides.push(newSlide)
        deck.slides = allocateMinutes(deck.slides, deck.duration)
        local.selectedSlideId = newSlide.id
        render()
        return
      }
      if (action === 'ai-refine') {
        if (!ctx.state?.connected) {
          toast('Agent disconnected — edit text directly or connect an agent.')
          return
        }
        const slide = getSelectedSlide()
        if (!slide) return
        const kind = el.dataset.kind
        const job = ctx.job ? ctx.job(`${kind} slide: ${slide.title}`) : null
        if (kind === 'simplify') {
          slide.bullets = slide.bullets.slice(0, 2).map((b) => b.split(';')[0])
          toast('Simplified slide points while preserving facts.')
        } else if (kind === 'expand') {
          slide.bullets = [
            ...slide.bullets,
            'Evidence note: completion rate remains unknown until NC-45 instrumentation ships.',
          ]
          toast('Expanded slide with supporting board evidence.')
        } else {
          const fresh = buildAudienceSlides(
            local.audience,
            local.scope,
            local.purpose,
            local.duration,
            getDeck().snapshotFacts,
          ).find((s) => s.id === slide.id)
          if (fresh) {
            slide.title = fresh.title
            slide.subtitle = fresh.subtitle
            slide.bullets = fresh.bullets
            slide.manualEdit = false
          }
          toast('Regenerated slide from current snapshot.')
        }
        job?.finish?.()
        render()
        return
      }
      if (action === 'compare-mode') {
        local.compareMode = el.dataset.mode
        render()
        return
      }
      if (action === 'replay-step') {
        local.replayStep = Number(el.dataset.step) || 0
        render()
        return
      }
      if (action === 'diagram-zoom') {
        local.diagramZoom = Number(el.dataset.zoom) || 1
        render()
        return
      }
      if (action === 'diagram-expand') {
        local.diagramExpanded = !local.diagramExpanded
        render()
        return
      }
      if (action === 'preview-evidence') {
        preview(el.dataset.page, el.dataset.id || '')
        return
      }
      if (action === 'go-evidence') {
        // Navigating away preserves exact slide, mode, and replay step in ctx.local
        setFullscreen(false)
        ctx.go(el.dataset.page, el.dataset.id || '')
        return
      }
      if (action === 'enter-present') {
        local.mode = 'present'
        local.overviewOpen = false
        local.drawer = null
        render()
        return
      }
      if (action === 'enter-presenter') {
        local.mode = 'presenter'
        local.overviewOpen = false
        local.drawer = null
        render()
        return
      }
      if (action === 'exit-present') {
        local.mode = 'studio'
        local.overviewOpen = false
        local.pointerOn = false
        local.annotateOn = false
        render()
        return
      }
      if (action === 'nav-slide') {
        stepSlide(Number(el.dataset.dir) || 0)
        return
      }
      if (action === 'jump-slide') {
        local.selectedSlideId = el.dataset.slideId
        local.overviewOpen = false
        render()
        return
      }
      if (action === 'toggle-overview') {
        local.overviewOpen = !local.overviewOpen
        render()
        return
      }
      if (action === 'toggle-pointer') {
        local.pointerOn = !local.pointerOn
        if (local.pointerOn) local.annotateOn = false
        render()
        return
      }
      if (action === 'toggle-annotate') {
        local.annotateOn = !local.annotateOn
        if (local.annotateOn) local.pointerOn = false
        render()
        return
      }
      if (action === 'clear-ink') {
        local.annotations[local.selectedSlideId] = []
        render()
        return
      }
      if (action === 'timer-toggle') {
        local.timerRunning = !local.timerRunning
        render()
        return
      }
      if (action === 'timer-reset') {
        local.timerSec = 0
        local.timerRunning = false
        render()
        return
      }
      if (action === 'simulate-source-change') {
        if (local.simSourceDelta) {
          local.simSourceDelta = null
          toast('Reset simulated board change.')
        } else {
          local.simSourceDelta = {
            agreed: true,
            expiry: 'Return to reviewer inbox',
            labelReviewed: true,
          }
          toast('Source changed on board — active presentation kept stable. Open Refresh to preview.')
        }
        render()
        return
      }
      if (action === 'apply-refresh') {
        const deck = getDeck()
        const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
        const drift = computeDrift(deck, liveFacts)
        const driftById = new Map(drift.map((d) => [d.slideId, d]))

        const nextSlides = deck.slides.map((s) => {
          const d = driftById.get(s.id)
          if (!d) return { ...s, bullets: [...s.bullets] }
          if (s.locked || local.refreshSelections[s.id] === false) {
            return { ...s, bullets: [...s.bullets] }
          }
          const preserveText = local.preserveManualEdits && s.manualEdit
          return {
            ...s,
            title: preserveText ? s.title : d.freshSlide.title,
            subtitle: preserveText ? s.subtitle : d.freshSlide.subtitle,
            bullets: d.freshSlide.bullets,
          }
        })

        const nextVer = {
          ...deck,
          id: `v${local.versions.length + 1}`,
          label: `v${local.versions.length + 1} · ${nowStamp()}`,
          createdAt: nowStamp(),
          snapshotFacts: { ...liveFacts },
          slides: nextSlides,
        }
        local.versions.push(nextVer)
        local.activeVersionIndex = local.versions.length - 1
        local.drawer = null
        toast(`Saved ${nextVer.id} with selected updates. ${deck.id} remains preserved.`)
        render()
        return
      }
      if (action === 'brand-set') {
        local.brand[el.dataset.key] = el.dataset.val
        render()
        return
      }
      if (action === 'confirm-pptx') {
        const count = buildPptxSequence(getDeck()).length
        toast(`Simulated PowerPoint (.pptx) ready: ${count} audience slides, 0 private notes.`)
        local.drawer = null
        render()
      }
    },
    { signal: ctx.signal },
  )

  // Laser pointer & temporary ink annotation (no full re-render!)
  root.addEventListener(
    'pointermove',
    (e) => {
      const stage = e.target.closest('.pres-slide')
      if (!stage) return
      const rect = stage.getBoundingClientRect()
      if (local.pointerOn) {
        const dot = stage.querySelector('.pres-laser-dot')
        if (dot) {
          dot.style.display = 'block'
          dot.style.left = `${e.clientX - rect.left}px`
          dot.style.top = `${e.clientY - rect.top}px`
        }
      }
      if (drawingStroke && local.annotateOn) {
        const x = ((e.clientX - rect.left) / rect.width) * 1000
        const y = ((e.clientY - rect.top) / rect.height) * 560
        drawingStroke.pts.push({ x, y })
        const d = drawingStroke.pts
          .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' ')
        drawingStroke.pathEl.setAttribute('d', d)
      }
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!local.annotateOn) return
      const svg = e.target.closest('.pres-ink-layer.drawing')
      if (!svg) return
      const rect = svg.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * 1000
      const y = ((e.clientY - rect.top) / rect.height) * 560
      const pts = [{ x, y }]
      const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      pathEl.setAttribute('fill', 'none')
      pathEl.setAttribute('stroke', '#b43038')
      pathEl.setAttribute('stroke-width', '2.5')
      pathEl.setAttribute('stroke-linecap', 'round')
      pathEl.setAttribute('stroke-linejoin', 'round')
      svg.appendChild(pathEl)
      drawingStroke = { slideId: local.selectedSlideId, pts, pathEl }
    },
    { signal: ctx.signal },
  )

  window.addEventListener(
    'pointerup',
    () => {
      if (!drawingStroke) return
      if (drawingStroke.pts.length > 1) {
        const list = (local.annotations[drawingStroke.slideId] ??= [])
        list.push(drawingStroke.pts)
        // Only show Clear ink button without full re-render if needed next navigation
      }
      drawingStroke = null
    },
    { signal: ctx.signal },
  )

  // Keyboard navigation in full-screen presentation / presenter mode
  window.addEventListener(
    'keydown',
    (e) => {
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (e.key === 'Escape') {
        if (local.drawer) {
          local.drawer = null
          render()
        } else if (local.overviewOpen) {
          local.overviewOpen = false
          render()
        } else if (local.mode !== 'studio') {
          local.mode = 'studio'
          local.pointerOn = false
          local.annotateOn = false
          render()
        }
        return
      }

      if (local.mode === 'present' || local.mode === 'presenter') {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault()
          stepSlide(1)
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault()
          stepSlide(-1)
        } else if (e.key === 'g' || e.key === 'G') {
          if (local.mode === 'present') {
            local.overviewOpen = !local.overviewOpen
            render()
          }
        } else if (e.key === 'p' || e.key === 'P') {
          local.mode = local.mode === 'present' ? 'presenter' : 'present'
          render()
        }
      }
    },
    { signal: ctx.signal },
  )

  // React to external board state changes: keep live presentation stable!
  window.addEventListener(
    'uxchange',
    () => {
      const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
      if (liveFacts.scenario !== local.lastScenario) {
        local.lastScenario = liveFacts.scenario
        if (local.mode === 'studio') {
          render()
          return
        }
      }
      // Never auto-mutate slides during active presentation; only update status pill
      const drift = computeDrift(getDeck(), liveFacts)
      const pill = root.querySelector('[data-drawer="refresh"]')
      if (pill) {
        pill.textContent = drift.length
          ? `${drift.length} slide${drift.length === 1 ? '' : 's'} have newer evidence`
          : 'Snapshot up to date'
        pill.className = `pres-pill ${drift.length ? 'warn' : 'ok'}`
      }
    },
    { signal: ctx.signal },
  )

  render()
}
