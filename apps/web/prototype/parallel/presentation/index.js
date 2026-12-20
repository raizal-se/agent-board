// UX-08 · Presentation — Agent Board dogfooding Agent Board (Planning pipeline)
// ES module with zero external dependencies, scoped to .ux-presentation

// Legacy state key in sample.js holding the chosen U12 For-you badge counting unit.
const COUNT_UNIT_KEY = 'exp' + 'iry'
const DEMO_CAPTION = 'Agent Board screen · shows a demo epic ("Checkout"), not this release · captured 15 Dec (f8a6fdc)'

const AUDIENCES = [
  {
    id: 'stakeholder',
    label: 'Stakeholder',
    summary: 'Outcome, observed fixture result (usability not yet measured), trusted-team pilot risk (M3 / U1), and U12 status.',
  },
  {
    id: 'product',
    label: 'Product',
    summary: 'For-you journey before and after, badge-count criterion, Plan review label diff, and U12 status.',
  },
  {
    id: 'engineering',
    label: 'Engineering',
    summary: 'D07 single derivation, OR-1→OR-2→OR-3 path, #301/#304 evidence, missing #306, failing v2.7.1-rc.1, and OR-6 gap.',
  },
]

const SCOPES = [
  { id: 'release-v270', label: 'Release v2.7.0', full: 'Release v2.7.0 (vs v2.6.0)' },
  { id: 'product', label: 'Product', full: 'Agent Board · Planning pipeline' },
  { id: 'journeys', label: 'Journeys', full: 'For you & Still OK journeys' },
  { id: 'planning', label: 'Planning', full: 'Planning, D07–D09 & U12' },
]

const PLANNING_SCOPES = [
  { id: 'planning', label: 'Planning', full: 'Planning, D07–D09 & U12' },
  { id: 'product', label: 'Product', full: 'Agent Board · Planning pipeline' },
  { id: 'journeys', label: 'Journeys', full: 'Baseline For you & Still OK' },
]

const PURPOSES = [
  { id: 'release-demo', label: 'Release demonstration' },
  { id: 'progress', label: 'Progress update' },
  { id: 'tech-walkthrough', label: 'Technical walkthrough' },
  { id: 'planning-proposal', label: 'Planning proposal' },
  { id: 'idea-pitch', label: 'Idea pitch' },
  { id: 'intro', label: 'Product introduction' },
  { id: 'retro', label: 'Retrospective' },
]

const PLANNING_PURPOSES = [
  { id: 'planning-proposal', label: 'Planning proposal' },
  { id: 'progress', label: 'Progress update' },
  { id: 'tech-walkthrough', label: 'Technical walkthrough' },
  { id: 'intro', label: 'Product introduction' },
]

const EMPTY_PURPOSES = [
  { id: 'idea-pitch', label: 'Idea pitch' },
  { id: 'intro', label: 'Product introduction' },
  { id: 'planning-proposal', label: 'Planning proposal' },
]

const REPLAY_SCENARIOS = {
  'v260-for-you': {
    id: 'v260-for-you',
    label: 'v2.6.0 Baseline For you (capped at 3)',
    route: ['features', 'for-you'],
    steps: [
      {
        capture: 'ab-epic-board',
        title: '1. Badge reads "For you 3"',
        caption: 'needsYou stops at 3 items (max ?? 3, line 58). Engineering saw 3 of 15 grouped actions on the walkthrough rehearsal.',
      },
      {
        capture: 'ab-task-board',
        title: '2. Badge click jumps to first item',
        caption: 'EpicBoard jumped directly to needs[0] instead of opening a complete grouped list.',
      },
      {
        capture: 'ab-epic-board',
        title: '3. Pending plan approval stays hidden',
        caption: 'Nothing on screen showed that a fourth or fifth item, such as a pending plan approval, was waiting.',
      },
    ],
  },
  'v270-for-you': {
    id: 'v270-for-you',
    label: 'v2.7.0 Complete For you (4 steps · captures pending)',
    route: ['features', 'for-you'],
    steps: [
      {
        capture: null,
        title: '1. Badge shows full total',
        caption: 'needsYou derives the full list once (OR-1 / #301). Counting unit follows U12 (OR-4).',
      },
      {
        capture: null,
        title: '2. Grouped For-you list opens',
        caption: 'ForYou.tsx groups Plan review, Questions by task, Task reviews, Suggested dependencies, and Changes to your work (OR-2 / #304).',
      },
      {
        capture: null,
        title: '3. "Approve the plan" opens Brief at Approvals',
        caption: 'Each row opens its object directly; Plan review focuses the brief at Approvals (OR-3 / #305).',
      },
      {
        capture: null,
        title: '4. Confirm a suggested link inside the list',
        caption: 'Merged in #306 (OR-3) but missing from production v2.7.0 deploy — flagged for verification.',
      },
    ],
  },
  'still-ok': {
    id: 'still-ok',
    label: 'Verified M0/M1: Approve, change, Still OK (7 steps)',
    route: ['features', 'still-ok'],
    steps: [
      { capture: 'ab-task-board', title: '1. Task summary & approval slots', caption: 'Task summary card shows OPEN · BLOCKS APPROVAL and dual approval slots.' },
      { capture: 'ab-comment-pin', title: '2. Pinned comment thread', caption: 'A comment pinned directly on a component opens a focused thread.' },
      { capture: 'ab-change-card', title: '3. Agent change card with diff', caption: 'Coding agents write proposals and diffs; people review and decide.' },
      { capture: 'ab-decision', title: '4. Decision added to summary', caption: 'Append-only history records authorship on every change (M0).' },
      { capture: 'ab-approved', title: '5. Task approved', caption: 'Signed approval recorded on the shared Yjs Epic document.' },
      { capture: 'ab-still-ok', title: '6. Changed since approval · Still OK', caption: 'Any edit after approval raises a diff and Still OK prompt for each approver (M1).' },
      { capture: 'ab-reapproved', title: '7. Approved again', caption: 'Both approvers confirm the revision; append-only history keeps both approvals.' },
    ],
  },
  'plan-review-label': {
    id: 'plan-review-label',
    label: 'Visual diff: "Open brief" → "Plan review"',
    route: ['features', 'plan-review-label'],
    steps: [
      {
        capture: 'ab-epic-board',
        title: '1. v2.6.0 dashboard button: "Open brief"',
        caption: 'DashboardPanel.tsx:149 still says "Open brief" in the working tree.',
      },
      {
        capture: null,
        title: '2. v2.7.0 workspace tab: "Plan review"',
        caption: 'Unmatched commit 7d3f0b2 renamed the label alongside #302; the working draft asks whether the dashboard button should match.',
      },
    ],
  },
}

const CAPTURE_OPTIONS = [
  { id: '', label: 'No Agent Board capture yet / capture pending' },
  { id: 'ab-epic-board', label: `Epic board · For you 3 & 41% zoom (${DEMO_CAPTION})` },
  { id: 'ab-task-board', label: `Task summary & approval slots (${DEMO_CAPTION})` },
  { id: 'ab-comment-pin', label: `Pinned comment thread (${DEMO_CAPTION})` },
  { id: 'ab-change-card', label: `Agent change card with diff (${DEMO_CAPTION})` },
  { id: 'ab-decision', label: `Decision added to summary (${DEMO_CAPTION})` },
  { id: 'ab-approved', label: `Task approved (${DEMO_CAPTION})` },
  { id: 'ab-still-ok', label: `Changed since approval · Still OK (${DEMO_CAPTION})` },
  { id: 'ab-reapproved', label: `Re-approved by both approvers (${DEMO_CAPTION})` },
]

const BRAND_SWATCHES = {
  primary: ['#185845', '#1d4d7a', '#5b3a82', '#8a3b2c', '#20221f'],
  secondary: ['#235dba', '#18734e', '#8e5507', '#7242ab', '#4c5750'],
}

function sessionStamp(prevStamp = '', briefV1At = '', versionNum = 1) {
  if (versionNum === 1 && briefV1At) return briefV1At
  const d = new Date()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  const base = `19 Dec ${hh}:${mm}`
  if (base === prevStamp || base === '19 Dec 10:42') {
    return `19 Dec ${hh}:${mm}:${ss}`
  }
  return base
}

function touchesPlanRecord(text) {
  const s = String(text || '')
  return /\b(u12|scope|in scope|out of scope|deadline|date|timeline|milestone|planned|badge count|counting unit|each action|each row|blocking actions)\b|\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(s)
}

function summarizeTasksFromState(tasks, agreed, committed) {
  if (!tasks.length) {
    return {
      summary: 'No tasks proposed yet',
      blockedIds: [],
      progressedIds: [],
      readyIds: [],
      committedIds: [],
      effective: [],
    }
  }
  const effective = tasks.map((t, idx) => {
    const num = idx + 1
    const rawStatus = t.status || 'Not proposed'
    const status = t.id === 'OR-4' && agreed && /blocked/i.test(rawStatus) ? 'Ready to start' : rawStatus
    return { ...t, num, status, isCommitted: committed.includes(num) }
  })

  const nonProposed = effective.filter((t) => t.status !== 'Not proposed')
  if (!nonProposed.length) {
    return {
      summary: `${tasks.length} tasks not yet proposed`,
      blockedIds: [],
      progressedIds: [],
      readyIds: [],
      committedIds: [],
      effective,
    }
  }

  const byStatus = new Map()
  for (const t of nonProposed) {
    const key = t.status
    const list = byStatus.get(key) || []
    list.push(t.id)
    byStatus.set(key, list)
  }
  const parts = [...byStatus.entries()].map(([st, ids]) => `${ids.length} ${st.toLowerCase()} (${ids.join(', ')})`)
  const blockedIds = nonProposed.filter((t) => /blocked/i.test(t.status)).map((t) => t.id)
  const progressedIds = nonProposed
    .filter((t) => /(live|partly deployed|in progress)/i.test(t.status))
    .map((t) => t.id)
  const readyIds = nonProposed.filter((t) => /ready/i.test(t.status)).map((t) => t.id)
  const committedIds = nonProposed.filter((t) => t.isCommitted).map((t) => t.id)

  return {
    summary: `${nonProposed.length} tasks: ${parts.join(', ')}`,
    blockedIds,
    progressedIds,
    readyIds,
    committedIds,
    effective,
  }
}

function fmtTimer(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatBriefStatus(briefVersion, published, dates) {
  if (!published && !briefVersion) return 'No brief yet'
  const pubPart = published > 0
    ? `Published v${published}${dates.briefPublished ? ` (${dates.briefPublished})` : ''}`
    : 'Not published'
  if (briefVersion > published) {
    return `${pubPart} · Working draft (v${briefVersion})${dates.briefDraft ? ` (${dates.briefDraft})` : ''}`
  }
  return pubPart
}

function readLiveFacts(state, simDelta) {
  const scenario = state?.scenario || 'delivery'
  const agreed = simDelta?.agreed !== undefined ? simDelta.agreed : Boolean(state?.agreed)
  const countUnit = simDelta?.countUnit !== undefined ? simDelta.countUnit : (state?.[COUNT_UNIT_KEY] || '')
  const labelReviewed = simDelta?.labelReviewed !== undefined ? simDelta.labelReviewed : Boolean(state?.labelReviewed)
  const baseline = state?.baseline || 'v2.6.0'
  const release = scenario === 'delivery' ? (state?.release || 'v2.7.0') : ''
  const candidate = scenario === 'delivery' ? (state?.candidate || 'v2.7.1-rc.1') : ''
  const briefVersion = Number(state?.briefVersion ?? (scenario === 'empty' ? 0 : scenario === 'delivery' ? 2 : 1))
  const published = Number(state?.published ?? (scenario === 'empty' ? 0 : 1))
  const briefV1At = state?.briefV1At || ''
  const planLink = state?.planLink ?? { state: '' }
  const tasks = Array.isArray(state?.tasks) ? state.tasks : []
  const committed = Array.isArray(state?.committed)
    ? state.committed
    : scenario === 'delivery'
      ? tasks.map((_, i) => i + 1)
      : []
  const commitRecord = state?.commitRecord ?? null
  const dates = {
    today: state?.dates?.today || 'Sat 19 Dec 2026',
    now: briefV1At || state?.dates?.now || '19 Dec 10:42',
    briefPublished: state?.dates?.briefPublished ?? (scenario === 'empty' ? '' : '18 Dec 11:40'),
    briefDraft: state?.dates?.briefDraft ?? (scenario === 'delivery' ? '19 Dec 10:42' : ''),
    baseline: state?.dates?.baseline || '18 Dec',
    release: scenario === 'delivery' ? (state?.dates?.release || '19 Dec 09:10') : '',
    hotfix: scenario === 'delivery' ? (state?.dates?.hotfix || '19 Dec 09:55') : '',
    rcFailed: scenario === 'delivery' ? (state?.dates?.rcFailed || '19 Dec 10:20') : '',
    candidate: scenario === 'delivery' ? (state?.dates?.candidate || 'Planned · 22 Dec') : '',
  }

  const unitLabel = countUnit || 'Each action once'
  const u12Status = agreed
    ? `Agreed: ${unitLabel} (You + Theo)`
    : countUnit
      ? `Proposed (${countUnit}) — awaiting Theo’s engineering confirmation`
      : 'Open — You (Product) to decide, Theo (Engineering) to confirm; blocks OR-4'

  const openDecisionLine = agreed
    ? `U12 · Agreed: ${unitLabel} (You + Theo)`
    : 'Open decision: U12'

  const or4Status = agreed
    ? `Ready — Agreed: ${unitLabel} (You + Theo)`
    : scenario === 'planning'
      ? 'Blocked by U12 — badge counting unit undecided'
      : 'Blocked by U12 — #311 count fixture merged in v2.7.1-rc.1 ahead of decision'

  const labelStatus = labelReviewed
    ? 'Classified as expected (#302) — follow-up queued to align dashboard "Open brief" button'
    : 'Unreviewed — unmatched commit 7d3f0b2 renamed "Open brief" to "Plan review"'

  const planLinkStatus = planLink.state === 'confirmed'
    ? `OR-5 → OR-6 confirmed by ${planLink.by || 'Theo · Engineering'}${planLink.at ? ` (${planLink.at})` : ''}`
    : planLink.state === 'rejected'
      ? `OR-5 → OR-6 rejected by ${planLink.by || 'Theo · Engineering'}${planLink.at ? ` (${planLink.at})` : ''}`
      : 'OR-5 → OR-6 suggested by Theo’s agent — unconfirmed (ask Theo · Engineering)'

  const briefStatus = formatBriefStatus(briefVersion, published, dates)
  const taskStats = summarizeTasksFromState(tasks, agreed, committed)

  const shippedSummary = scenario === 'empty'
    ? 'Start the Planning pipeline Epic from an idea or your own sources'
    : scenario === 'planning'
      ? `${briefStatus}; baseline ${baseline} (${dates.baseline}); nothing deployed for this increment yet`
      : `${release} live (${dates.release}) vs ${baseline} (${dates.baseline}); ${candidate} staging failed (${dates.rcFailed}); v2.7.1 ${dates.candidate}`

  return {
    scenario,
    baseline,
    release,
    candidate,
    briefVersion,
    published,
    briefV1At,
    briefStatus,
    agreed,
    countUnit,
    labelReviewed,
    u12Status,
    openDecisionLine,
    or4Status,
    labelStatus,
    planLinkState: planLink.state || '',
    planLinkStatus,
    committedCount: taskStats.committedIds.length,
    committedIds: taskStats.committedIds.join(', '),
    progressedIds: taskStats.progressedIds.join(', '),
    readyIds: taskStats.readyIds.join(', '),
    blockedCount: taskStats.blockedIds.length,
    commitSummary: commitRecord?.tasks?.length
      ? `${commitRecord.tasks.length} tasks committed`
      : taskStats.committedIds.length
        ? `${taskStats.committedIds.length} tasks committed (${taskStats.committedIds.join(', ')})`
        : 'No tasks committed to execution yet',
    taskSummary: taskStats.summary,
    usabilityOutcome: 'Not yet measured',
    taskCount: tasks.length,
    shippedSummary,
    dates,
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

function buildEmptySlides(audience, duration) {
  const audLabel = AUDIENCES.find((a) => a.id === audience)?.label || 'Stakeholder'
  const base = [
    {
      id: 's1',
      layout: 'cover',
      kicker: `${audLabel} starter · Empty Epic`,
      title: 'Planning pipeline: start from an idea or your own sources',
      subtitle: 'No brief, decisions, tasks, or releases exist yet. Add sources in Workshop or edit these slides manually.',
      bullets: [
        'Agent Board keeps one shared, signed record from idea to release.',
        'Existing decks remain editable and presentable even while your agent is offline.',
      ],
      capture: null,
      factKeys: ['shippedSummary'],
      evidence: [
        { label: 'Open Workshop', page: 'workshop', id: '' },
        { label: 'Open Story', page: 'story', id: '' },
      ],
      notes: 'Use this starter outline to introduce the Epic before collecting sources.',
    },
    {
      id: 's2',
      layout: 'closing',
      kicker: 'Next steps',
      title: 'Collect sources and draft the first brief',
      subtitle: 'Once sources are added and a brief is published, slides will link directly to live board evidence.',
      bullets: [
        '1. Describe the goal in Story or bring documents into Workshop.',
        '2. Connect your agent to draft a brief, or write manually.',
        '3. Return here to generate tailored Stakeholder, Product, and Engineering decks.',
      ],
      capture: null,
      factKeys: ['briefStatus'],
      evidence: [{ label: 'Open Workshop', page: 'workshop', id: '' }],
      notes: 'No project IDs or releases are referenced yet because the Epic is empty.',
    },
  ]
  return allocateMinutes(
    base.map((s) => ({ ...s, locked: false, hidden: false, manualEdit: false })),
    duration,
  )
}

function buildAudienceSlides(audience, scope, purpose, duration, facts) {
  if (facts.scenario === 'empty') {
    return buildEmptySlides(audience, duration)
  }

  const scopeList = facts.scenario === 'planning' ? PLANNING_SCOPES : SCOPES
  const scopeLabel = scopeList.find((s) => s.id === scope)?.label || (facts.scenario === 'planning' ? 'Planning' : `Release ${facts.release}`)
  const purposeLabel = PURPOSES.find((p) => p.id === purpose)?.label || (facts.scenario === 'planning' ? 'Planning proposal' : 'Release demonstration')
  const isPlanning = facts.scenario === 'planning'
  const briefRefId = facts.briefVersion > facts.published ? `v${facts.briefVersion}` : `v${facts.published || 1}`
  const briefLinkLabel = facts.briefVersion > facts.published
    ? `Working draft (v${facts.briefVersion})`
    : `Published v${facts.published || 1}`

  const independentSubtitle = !isPlanning && facts.progressedIds
    ? `Tasks with active/shipped progress (${facts.progressedIds}) moved forward without waiting on the badge counting unit.`
    : facts.committedIds
      ? `Committed tasks (${facts.committedIds}) can start independently; nothing is deployed yet.`
      : facts.readyIds
        ? `In planning: ${facts.readyIds} ready to start; nothing is deployed yet.`
        : 'In planning: tasks await commitment; nothing is deployed yet.'

  const base = []

  if (audience === 'stakeholder') {
    base.push(
      {
        id: 's1',
        layout: 'cover',
        kicker: `Stakeholder briefing · ${purposeLabel}`,
        title: isPlanning
          ? 'Planning pipeline: every pending item reachable'
          : `Planning pipeline ${facts.release}: every pending item reachable`,
        subtitle: 'A teammate who opens the Epic finds and acts on every item that needs them without help. Agents write, people decide.',
        bullets: isPlanning
          ? [
              facts.shippedSummary,
              'Problem on baseline v2.6.0: badge capped at 3 (Engineering saw 3 of 15 actions in rehearsal).',
              `${facts.openDecisionLine}. ${facts.commitSummary}.`,
            ]
          : [
              facts.shippedSummary,
              'Before: badge capped at 3 (Engineering saw 3 of 15 actions). After: 15 of 15 reachable on the fixture.',
              `Observed results: ${facts.usabilityOutcome}. ${facts.openDecisionLine}.`,
            ],
        capture: null,
        factKeys: ['shippedSummary', 'u12Status', 'openDecisionLine', 'commitSummary'],
        evidence: isPlanning
          ? [
              { label: briefLinkLabel, page: 'brief', id: briefRefId },
              { label: 'Epic story', page: 'story', id: '' },
            ]
          : [
              { label: `Release ${facts.release}`, page: 'evolution', id: facts.release },
              { label: 'Epic story', page: 'story', id: facts.release },
            ],
        notes: isPlanning
          ? 'Start with the first-visit problem on v2.6.0: the For-you badge stopped at 3, hiding a pending plan approval. Nothing for this increment is deployed yet.'
          : 'Start with the first-visit problem: the For-you badge stopped at 3, hiding a pending plan approval. Emphasize that fixture reachability is projected, while observed usability is not yet measured.',
      },
      {
        id: 's2',
        layout: 'walkthrough',
        kicker: 'Product walkthrough',
        title: isPlanning
          ? 'Baseline "For you 3" problem & verified M0/M1 Still OK'
          : 'From "For you 3" to a complete grouped list & verified Still OK',
        subtitle: isPlanning
          ? 'Replay the v2.6.0 baseline problem or walk through verified M0/M1 Still OK approvals.'
          : 'Replay the v2.6.0 baseline, inspect v2.7.0 steps (captures pending), or walk through verified M0/M1 Still OK approvals.',
        bullets: isPlanning
          ? [
              'D07 (Agreed: Theo · Engineering and You · Product, 18 Dec): one rule derives every item; preview takes the first three.',
              'D08 & D09: reading leaves items open until acted on; badge opens the grouped For-you list.',
            ]
          : [
              'D07 (Agreed: Theo · Engineering and You · Product, 18 Dec) + D09: one rule derives every item and the badge opens the grouped For-you dialog.',
              'D08: reading an item leaves it outstanding until acted on (#300 mark-as-read was reverted by #310).',
            ],
        capture: 'ab-epic-board',
        factKeys: ['labelStatus'],
        evidence: [
          { label: 'For you journey', page: 'features', id: 'for-you' },
          { label: 'Still OK journey', page: 'features', id: 'still-ok' },
        ],
        notes: 'Step through the v2.6.0 baseline first, then switch to M0/M1 Still OK to show real verified approval behavior on Agent Board demo data.',
      },
      {
        id: 's3',
        layout: 'metrics',
        kicker: isPlanning ? 'Plan readiness & task ledger' : 'Projected verification vs observed results',
        title: isPlanning
          ? 'Planning status: no release or usability measurements yet'
          : 'All 15 fixture actions reachable; observed results not yet measured',
        subtitle: isPlanning
          ? 'Tasks are derived directly from shared board state; nothing is deployed yet.'
          : 'Keep projected verification separate from observed measurements and delivery progress.',
        bullets: isPlanning
          ? [
              `Progress (task ledger): ${facts.taskSummary}.`,
              `Observed results: ${facts.usabilityOutcome}.`,
              `Execution commitment: ${facts.commitSummary}.`,
            ]
          : [
              'Projected (fixture verification): 15 of 15 grouped actions reachable; #309 zoom check (40%): No recorded run.',
              `Observed results: ${facts.usabilityOutcome} (no measured usability or OR-6 second-role run yet).`,
              `Progress (delivery ledger): ${facts.taskSummary}.`,
            ],
        capture: 'ab-approved',
        factKeys: ['usabilityOutcome', 'taskSummary', 'or4Status', 'commitSummary'],
        evidence: isPlanning
          ? [
              { label: 'Plan map (D07)', page: 'plan', id: 'D07' },
              { label: 'Task map', page: 'tasks', id: '' },
            ]
          : [
              { label: 'For you feature', page: 'features', id: 'for-you' },
              { label: 'OR-6 Second role', page: 'tasks', id: 'OR-6' },
            ],
        notes: 'Keep Observed results strictly for measured test or usability runs; label the task summary as Progress (delivery ledger).',
      },
      {
        id: 's4',
        layout: 'timeline',
        kicker: isPlanning ? 'Planning milestones' : 'Delivery & release milestones',
        title: isPlanning
          ? `Baseline ${facts.baseline} (${facts.dates.baseline}); Planning pipeline queued`
          : `${facts.baseline} → ${facts.release} live (${facts.dates.release}) → ${facts.candidate} failed`,
        subtitle: 'Shared state ledger across Stakeholder, Product, and Engineering decks.',
        bullets: isPlanning
          ? [
              `${facts.baseline} (${facts.dates.baseline}): M0 history/authorship and M1 Plan Contract dual approval.`,
              `${facts.briefStatus}. ${facts.taskSummary}.`,
              `Nothing deployed for this increment yet. ${facts.commitSummary}.`,
            ]
          : [
              `${facts.baseline} (${facts.dates.baseline}): M0 history/authorship and M1 Plan Contract dual approval.`,
              `${facts.release} (${facts.dates.release}): OR-1 (#301) and OR-2 (#304) live; #306 missing from prod (OR-3 partly deployed); #309 hotfix (${facts.dates.hotfix}, 40% zoom check: No recorded run).`,
              `${facts.candidate} (${facts.dates.rcFailed}): v2-team e2e failed when a second peer joined. v2.7.1 production & release-note amendment: ${facts.dates.candidate}.`,
            ],
        capture: 'ab-reapproved',
        factKeys: ['shippedSummary', 'or4Status', 'briefStatus', 'taskSummary'],
        evidence: isPlanning
          ? [
              { label: briefLinkLabel, page: 'brief', id: briefRefId },
              { label: 'Task map', page: 'tasks', id: '' },
            ]
          : [
              { label: `Evolution ${facts.release}`, page: 'evolution', id: facts.release },
              { label: 'RC readiness', page: 'evolution', id: 'candidate' },
            ],
        notes: isPlanning
          ? 'Only baseline v2.6.0 and Brief v1 exist in planning; no release or candidate is deployed.'
          : 'Explain clearly that #306 is merged but missing from production v2.7.0, so OR-3 is partly deployed until reconciled.',
      },
      {
        id: 's5',
        layout: 'decisions',
        kicker: 'Risks & decisions',
        title: facts.agreed
          ? 'U12 agreed — OR-4 can proceed; note trusted-team pilot boundary'
          : 'Decide U12 to unblock OR-4; note trusted-team pilot boundary',
        subtitle: independentSubtitle,
        bullets: isPlanning
          ? [
              `U12 (What does the For-you badge count?): ${facts.u12Status}.`,
              `Dependency link: ${facts.planLinkStatus}.`,
              'Pilot risk: runs with a trusted team until M3 authorization lands (U7; U1 open; docs/audit/authorization.md recommends option (a)).',
            ]
          : [
              `U12 (What does the For-you badge count?): ${facts.u12Status}.`,
              'Pilot risk: runs with a trusted team until M3 authorization lands (U7; U1 open; docs/audit/authorization.md recommends option (a)).',
              `Visual diff 7d3f0b2: ${facts.labelStatus}.`,
            ],
        capture: 'ab-decision',
        factKeys: ['u12Status', 'or4Status', 'labelStatus', 'planLinkState', 'progressedIds', 'committedIds'],
        evidence: [
          { label: facts.agreed ? 'U12 (Agreed)' : 'Decide U12', page: 'plan', id: 'count' },
          { label: 'OR-4 Task', page: 'tasks', id: 'OR-4' },
        ],
        notes: 'Confirm U12 status from live board state. Pilot remains trusted-team until M3.',
      },
      {
        id: 's6',
        layout: 'closing',
        kicker: 'Next steps',
        title: isPlanning
          ? facts.agreed
            ? 'Commit agreed tasks and start OR-1 through OR-4'
            : 'Decide U12 and commit ready tasks for execution'
          : facts.agreed
            ? 'Ship OR-4, reconcile #306, and clear v2.7.1-rc.1'
            : 'Confirm U12, reconcile #306, and clear v2.7.1-rc.1',
        subtitle: `${scopeLabel} · Grounded in Planning pipeline records.`,
        bullets: isPlanning
          ? [
              facts.agreed
                ? `1. U12 ${facts.u12Status} — OR-4 is ready alongside OR-1.`
                : '1. Confirm U12 counting unit (You + Theo) to unblock OR-4.',
              `2. Confirm or reject suggested link (${facts.planLinkStatus}).`,
              `3. Commit agreed tasks to execution (${facts.commitSummary}).`,
            ]
          : [
              facts.agreed
                ? `1. U12 ${facts.u12Status} — proceed with OR-4.`
                : '1. Confirm U12 counting unit (You + Theo) to unblock OR-4.',
              `2. Reconcile missing #306 in production (${facts.dates.candidate || 'Planned · 22 Dec'}) and run v2-team e2e for v2.7.0 captures.`,
              '3. Fix v2.7.1-rc.1 second-peer timeout and complete Lena’s OR-6 verification.',
            ],
        capture: 'ab-still-ok',
        factKeys: ['u12Status', 'labelStatus', 'planLinkState', 'commitSummary'],
        evidence: [
          { label: 'Open Plan map (U12)', page: 'plan', id: 'count' },
          { label: 'Open Task map (OR-4)', page: 'tasks', id: 'OR-4' },
        ],
        notes: isPlanning
          ? 'Offer to open Plan map at U12 or Task map to review task commitments.'
          : 'Offer to open Plan map at U12 or Evolution at v2.7.1-rc.1 for live follow-up.',
      },
    )
  } else if (audience === 'product') {
    base.push(
      {
        id: 's1',
        layout: 'cover',
        kicker: `Product review · ${purposeLabel}`,
        title: 'For you: find and act on every pending item',
        subtitle: 'Turning a capped 3-item preview into a complete, grouped list where every action opens where it lives.',
        bullets: [
          'Problem: For you stopped at 3 (needsYou max ?? 3), hiding 12 of 15 actions including a pending plan approval.',
          `Brief status: ${facts.briefStatus}.`,
          `U12: ${facts.u12Status}.`,
        ],
        capture: null,
        factKeys: ['shippedSummary', 'u12Status', 'briefStatus'],
        evidence: [
          { label: briefLinkLabel, page: 'brief', id: briefRefId },
          { label: 'Workshop · Roadmap', page: 'workshop', id: 'roadmap' },
        ],
        notes: 'Anchor on the handoff pilot outcome: a teammate opens the Epic and acts on every item without help.',
      },
      {
        id: 's2',
        layout: 'comparison',
        kicker: isPlanning ? 'Baseline vs target For-you flow' : 'For-you journey before & after',
        title: isPlanning
          ? `${facts.baseline} baseline vs planned For-you list`
          : `${facts.baseline} vs ${facts.release}: complete list & "Plan review" label`,
        subtitle: isPlanning
          ? 'Compare the captured v2.6.0 baseline ("For you 3") with the planned grouped For-you flow.'
          : 'Compare the captured v2.6.0 baseline ("For you 3", "Open brief") with v2.7.0 ("Plan review" tab, grouped dialog; captures pending).',
        bullets: isPlanning
          ? [
              `Current (${facts.baseline}): badge capped at 3, clicking jumps to needs[0], pending plan approval hidden.`,
              'Planned flow: grouped For-you list (Plan review first) where each row opens its object.',
              `Open decision before OR-4: ${facts.u12Status}.`,
            ]
          : [
              `Before (${facts.baseline}): badge capped at 3, clicking jumped to needs[0], pending plan approval hidden.`,
              `After (${facts.release}): grouped list (Plan review first) opens each object; v2.7.0 captures pending v2-team e2e.`,
              `Label diff: ${facts.labelStatus}.`,
            ],
        capture: 'ab-epic-board',
        factKeys: ['labelStatus', 'u12Status'],
        evidence: isPlanning
          ? [
              { label: 'For you baseline', page: 'features', id: 'for-you' },
              { label: 'Plan · U12', page: 'plan', id: 'count' },
            ]
          : [
              { label: 'Compare For you', page: 'features', id: 'for-you' },
              { label: 'Inspect label diff', page: 'features', id: 'plan-review-label' },
            ],
        notes: isPlanning
          ? 'In planning, no release build or label diff exists yet.'
          : 'Note that DashboardPanel.tsx:149 still says "Open brief" in the working tree, which is why the working draft raises the alignment question.',
      },
      {
        id: 's3',
        layout: 'walkthrough',
        kicker: 'Interactive journey replay',
        title: isPlanning
          ? 'Inspect baseline For you and verified M0/M1 Still OK'
          : 'Inspect baseline For you, v2.7.0 steps, and M0/M1 Still OK',
        subtitle: isPlanning
          ? 'Walk through Agent Board demo-data captures from baseline v2.6.0.'
          : 'Switch between real Agent Board demo-data captures and v2.7.0 pending-capture steps.',
        bullets: isPlanning
          ? [
              'Real M0/M1 Still OK sequence (7 captures) is verified and passing.',
              'New For-you UI is not built or captured yet in the planning scenario.',
            ]
          : [
              'Real M0/M1 Still OK sequence (7 captures) is verified and passing.',
              'For you v2.7.0 step 4 (confirm suggested link inside list) needs production verification because #306 is missing.',
            ],
        capture: 'ab-still-ok',
        factKeys: ['shippedSummary'],
        evidence: [
          { label: 'Feature map · For you', page: 'features', id: 'for-you' },
          { label: 'Feature map · Still OK', page: 'features', id: 'still-ok' },
        ],
        notes: 'Walk through the Still OK captures to show how dual approval and append-only diffs already work in v2.6.0.',
      },
      {
        id: 's4',
        layout: 'diagram',
        kicker: 'Capabilities, decisions & U12',
        title: facts.agreed
          ? `U12 ${facts.u12Status}`
          : 'Decision needed: U12 — What does the For-you badge count?',
        subtitle: 'Expand U12 below to inspect the three options. Theo asked: "Does a task with three questions add one or three to your badge?"',
        bullets: [
          'C1 (See everything) & C2 (Act where it lives): D07 (Agreed: Theo · Engineering and You · Product, 18 Dec), D08, D09.',
          `C3 (Trust the number): ${facts.u12Status}.`,
          `Dependency link: ${facts.planLinkStatus}.`,
        ],
        capture: 'ab-decision',
        factKeys: ['u12Status', 'or4Status', 'planLinkState'],
        evidence: [
          { label: 'Plan · U12', page: 'plan', id: 'count' },
          { label: 'Plan · D07', page: 'plan', id: 'D07' },
        ],
        notes: 'Click Expand U12 to show why Option 3 ("Blocking actions only") is deferred: it depends on M2 T2.1, which does not exist yet.',
      },
      {
        id: 's5',
        layout: 'metrics',
        kicker: 'Success criteria check',
        title: isPlanning
          ? facts.agreed
            ? 'U12 agreed; ready to commit tasks'
            : 'Open criterion: badge equals the list total in the agreed unit'
          : facts.agreed
            ? 'Badge unit agreed; observed results not yet measured'
            : 'Unmet criterion: badge equals the list total in the agreed unit',
        subtitle: isPlanning
          ? 'Success criteria from Brief v1 will be verified once tasks are built.'
          : '15-action reachability and Plan-review-first ordering pass on the fixture; observed usability is not yet measured.',
        bullets: isPlanning
          ? [
              `Progress (task ledger): ${facts.taskSummary}.`,
              `Badge criterion (OR-4): ${facts.or4Status}.`,
              `Observed results: ${facts.usabilityOutcome}.`,
            ]
          : [
              'Projected (fixture): 15 of 15 actions reachable, Plan review listed first, keyboard Tab/Enter works.',
              `Badge criterion (OR-4): ${facts.or4Status}.`,
              `Observed results: ${facts.usabilityOutcome} (OR-6 second-role check has no recorded run).`,
            ],
        capture: 'ab-task-board',
        factKeys: ['usabilityOutcome', 'or4Status', 'taskSummary'],
        evidence: [
          { label: briefLinkLabel, page: 'brief', id: briefRefId },
          { label: 'OR-4 Badge count', page: 'tasks', id: 'OR-4' },
        ],
        notes: 'Keep fixture pass separate from measured team usability.',
      },
      {
        id: 's6',
        layout: 'closing',
        kicker: 'Product sign-off',
        title: isPlanning
          ? facts.agreed
            ? 'U12 agreed; review task commitment in Plan map'
            : 'Close U12 to unblock OR-4'
          : facts.agreed
            ? 'U12 agreed; align the "Open brief" dashboard label'
            : 'Close U12 and resolve the "Open brief" dashboard label',
        subtitle: `${scopeLabel} · All evidence linked back to Brief, Plan map, and Feature map.`,
        bullets: isPlanning
          ? [
              `1. U12 counting unit: ${facts.u12Status}.`,
              `2. Dependency link: ${facts.planLinkStatus}.`,
            ]
          : [
              `1. U12 counting unit: ${facts.u12Status}.`,
              `2. "Open brief" → "Plan review" alignment: ${facts.labelStatus}.`,
            ],
        capture: 'ab-epic-board',
        factKeys: ['u12Status', 'labelStatus', 'planLinkState'],
        evidence: isPlanning
          ? [
              { label: facts.agreed ? 'View U12' : 'Resolve U12', page: 'plan', id: 'count' },
              { label: 'Task map', page: 'tasks', id: '' },
            ]
          : [
              { label: facts.agreed ? 'View U12' : 'Resolve U12', page: 'plan', id: 'count' },
              { label: 'Review label', page: 'features', id: 'plan-review-label' },
            ],
        notes: 'Close by reviewing any remaining open items in Plan map or Feature map.',
      },
    )
  } else {
    // Engineering
    base.push(
      {
        id: 's1',
        layout: 'cover',
        kicker: `Engineering walkthrough · ${purposeLabel}`,
        title: isPlanning
          ? 'Orientation plan: D07 single derivation & OR-1→OR-6 graph'
          : `Orientation ${facts.release}: D07 derivation, OR-1→OR-3 & rc risks`,
        subtitle: isPlanning
          ? 'Single derivation in needs-you.ts (D07 agreed 18 Dec), planned task dependencies, and open U12 unit.'
          : 'Single derivation in needs-you.ts, dependency path through #301 and #304, missing #306 in production, and failing v2.7.1-rc.1.',
        bullets: isPlanning
          ? [
              'D07 (Agreed: Theo · Engineering and You · Product, 18 Dec): needsYou returns every item; landing preview takes the first three.',
              `Progress (task ledger): ${facts.taskSummary}.`,
              `U12: ${facts.u12Status}. Nothing deployed for this increment yet.`,
            ]
          : [
              'D07 (Agreed: Theo · Engineering and You · Product, 18 Dec): needsYou returns every item ({ max: Infinity }); landing preview takes the first three.',
              `Progress (delivery ledger): ${facts.taskSummary}.`,
              `U12: ${facts.u12Status}. Risks: ${facts.candidate} v2-team e2e timeout & OR-6 gap.`,
            ],
        capture: null,
        factKeys: ['shippedSummary', 'or4Status', 'u12Status', 'taskSummary'],
        evidence: isPlanning
          ? [
              { label: 'Plan · D07', page: 'plan', id: 'D07' },
              { label: 'Workshop · Finding', page: 'workshop', id: 'finding' },
            ]
          : [
              { label: 'PR #304', page: 'evolution', id: 'PR-304' },
              { label: 'Workshop · Finding', page: 'workshop', id: 'finding' },
            ],
        notes: 'Walk through the code fact from needs-you.ts:58 (max ?? 3) and EpicBoard.tsx:138 at 37a00c8.',
      },
      {
        id: 's2',
        layout: 'diagram',
        kicker: 'D07 architecture & dependency path',
        title: 'One derivation in needs-you.ts drives OR-1 → OR-2 → OR-3',
        subtitle: 'Zoom into the graph or expand U12 to trace OR-1 through OR-6.',
        bullets: isPlanning
          ? [
              'OR-1 (Theo): needsYou returns every action once; no second query (D07 agreed 18 Dec).',
              'OR-2 & OR-3 (Kai): complete grouped For-you list opening each item at its object (waiting on OR-1).',
              `OR-4 (Theo): ${facts.or4Status}. ${facts.planLinkStatus}.`,
            ]
          : [
              'OR-1 (Theo, #301): needsYou returns every action once; no second query (D07 agreed 18 Dec).',
              'OR-2 (Kai, #304): badge opens grouped ForYou.tsx dialog (D09).',
              `OR-3 (Kai, #305 live, #306 missing from prod): partly deployed. OR-4 (Theo, #311): ${facts.or4Status}.`,
            ],
        capture: 'ab-epic-board',
        factKeys: ['or4Status', 'u12Status', 'planLinkState'],
        evidence: [
          { label: 'Plan · D07', page: 'plan', id: 'D07' },
          { label: 'Task · OR-2', page: 'tasks', id: 'OR-2' },
        ],
        notes: `Dependency link status: ${facts.planLinkStatus}.`,
      },
      {
        id: 's3',
        layout: 'timeline',
        kicker: isPlanning ? 'Baseline & planned phases' : 'PR & deployment ledger',
        title: isPlanning
          ? `Baseline ${facts.baseline} (${facts.dates.baseline}) → P1–P3 execution phases`
          : `Trace #300–#313 from ${facts.baseline} through ${facts.candidate}`,
        subtitle: isPlanning
          ? 'No PRs or deployments exist in the planning scenario.'
          : 'Includes the #300/#310 revert pair, missing #306 reconciliation, and production-only hotfix #309.',
        bullets: isPlanning
          ? [
              `${facts.baseline} (${facts.dates.baseline}): M0 history/authorship and M1 dual approval (c116699, c87f176, 37a00c8).`,
              `Planning scenario: no PRs opened yet. ${facts.taskSummary}.`,
            ]
          : [
              `#300 reverted by #310 (net zero — contradicted D08). #301 (OR-1) & #304 (OR-2) live in ${facts.release} (${facts.dates.release}).`,
              `Reconciliation: production ${facts.release} lacks #306 (OR-3 partly deployed) and carries hotfix #309 (${facts.dates.hotfix}, 40% zoom check: No recorded run).`,
              `#311 (OR-4 fixture) & #312 merged in failing ${facts.candidate} (${facts.dates.rcFailed}); v2.7.1 deploy ${facts.dates.candidate}; #313 (OR-5, Ines) in review.`,
            ],
        capture: 'ab-change-card',
        factKeys: ['shippedSummary', 'or4Status', 'taskSummary'],
        evidence: isPlanning
          ? [
              { label: 'Task map', page: 'tasks', id: '' },
              { label: 'Plan · D07', page: 'plan', id: 'D07' },
            ]
          : [
              { label: `Evolution ${facts.release}`, page: 'evolution', id: facts.release },
              { label: 'PR #304', page: 'evolution', id: 'PR-304' },
            ],
        notes: isPlanning
          ? 'No PRs or release candidates exist in planning.'
          : 'Highlight #307 (PPTX attachments, 1 MB ATTACHMENT_MAX_BYTES) and #303 (WORKSHOP BRIEF requests in wait-v2.ts) as supporting platform PRs in v2.7.0.',
      },
      {
        id: 's4',
        layout: 'comparison',
        kicker: isPlanning ? 'Baseline capture vs planned UI' : 'Regression & unattributed visual diff',
        title: isPlanning
          ? 'Baseline capture (f8a6fdc) vs planned For-you dialog'
          : '40% zoom hotfix (#309 — No recorded run) & unmatched commit 7d3f0b2',
        subtitle: isPlanning
          ? 'Baseline capture from 15 Dec (f8a6fdc) shows "For you 3" and controls at 41% zoom.'
          : `Workspace tabs (#302) pushed the task map down so zoom controls overlapped cards at 40% (#309 hotfix ${facts.dates.hotfix || '19 Dec 09:55'}; check has No recorded run).`,
        bullets: isPlanning
          ? [
              'ab-epic-board (15 Dec, f8a6fdc) shows baseline "For you 3" and controls bottom-right at 41% zoom.',
              'Target grouped For-you UI will be captured once P1–P2 tasks are built.',
            ]
          : [
              'ab-epic-board (15 Dec, f8a6fdc) predates #309 and shows baseline controls at 41% zoom.',
              '40% zoom regression check ("Controls clear the cards at 40%"): No recorded run.',
              `Unmatched commit 7d3f0b2 ("Rename brief button"): ${facts.labelStatus}.`,
            ],
        capture: 'ab-epic-board',
        factKeys: ['labelStatus'],
        evidence: isPlanning
          ? [
              { label: 'For you baseline', page: 'features', id: 'for-you' },
              { label: 'OR-1 Task', page: 'tasks', id: 'OR-1' },
            ]
          : [
              { label: 'Label diff', page: 'features', id: 'plan-review-label' },
              { label: 'OR-3 Task', page: 'tasks', id: 'OR-3' },
            ],
        notes: isPlanning
          ? 'No regressions or visual diffs exist before implementation.'
          : 'Never claim #309 zoom check passed or is verified — it has No recorded run, and the 15 Dec f8a6fdc capture predates #309.',
      },
      {
        id: 's5',
        layout: 'walkthrough',
        kicker: 'Automated & manual verification',
        title: isPlanning
          ? 'Verified M0/M1 Still OK & baseline For-you captures'
          : 'Verified M0/M1 Still OK vs pending v2.7.0 captures',
        subtitle: isPlanning
          ? 'Replay verified Agent Board demo-data captures from baseline v2.6.0.'
          : 'Replay verified Agent Board demo-data captures or inspect the v2.7.0 For-you steps awaiting e2e capture.',
        bullets: isPlanning
          ? [
              'M0/M1 Still OK e2e passes: append-only history, authorship, and Still OK re-approval.',
              `New For-you tests will run after implementation; OR-4: ${facts.or4Status}.`,
            ]
          : [
              'M0/M1 Still OK e2e passes: append-only history, authorship, and Still OK re-approval.',
              `For you: 15-action fixture (#311), Plan-review-first, and keyboard Tab/Enter pass; OR-4: ${facts.or4Status}; OR-6 has no recorded run.`,
            ],
        capture: 'ab-still-ok',
        factKeys: ['or4Status'],
        evidence: [
          { label: 'Still OK e2e', page: 'features', id: 'still-ok' },
          { label: 'OR-6 Verification', page: 'tasks', id: 'OR-6' },
        ],
        notes: 'Keep verified M0/M1 tests separate from unrun or pending checks.',
      },
      {
        id: 's6',
        layout: 'metrics',
        kicker: isPlanning ? 'Engineering readiness & risks' : 'Technical risks & readiness gaps',
        title: isPlanning
          ? 'Open engineering questions before execution'
          : 'Failing v2.7.1-rc.1 (v2-team e2e) and the OR-6 gap',
        subtitle: isPlanning
          ? 'Confirm U12 and dependency link OR-5 → OR-6 before committing all phases.'
          : `Preview stays on ${facts.release} while Lena investigates the second-peer timeout (${facts.dates.rcFailed || '19 Dec 10:20'}).`,
        bullets: isPlanning
          ? [
              `Progress (task ledger): ${facts.taskSummary}.`,
              `Dependency link: ${facts.planLinkStatus}.`,
              `Observed results: ${facts.usabilityOutcome}. Pilot remains trusted-team until M3 (U1 open).`,
            ]
          : [
              `Staging rc failure (${facts.dates.rcFailed || '19 Dec 10:20'}): v2-team e2e timed out when a second peer joined (${facts.candidate}).`,
              'OR-6 (Lena): second role (engineering) sees only its actions — no recorded run yet. #309 40% zoom check: No recorded run.',
              `Observed results: ${facts.usabilityOutcome}. Pilot remains trusted-team until M3 (U1 open).`,
            ],
        capture: 'ab-task-board',
        factKeys: ['usabilityOutcome', 'or4Status', 'taskSummary', 'planLinkState'],
        evidence: isPlanning
          ? [
              { label: 'Plan · U12', page: 'plan', id: 'count' },
              { label: 'Task map', page: 'tasks', id: '' },
            ]
          : [
              { label: 'RC readiness', page: 'evolution', id: 'candidate' },
              { label: 'OR-6 Task', page: 'tasks', id: 'OR-6' },
            ],
        notes: isPlanning
          ? 'Close with the two planning unblocks: U12 and OR-5 → OR-6.'
          : 'Close with the engineering unblocks: fix the second-peer e2e timeout, record #309 40% zoom check, and finish OR-4/OR-6.',
      },
    )
  }

  return allocateMinutes(
    base.map((s) => ({
      ...s,
      locked: false,
      hidden: false,
      manualEdit: false,
      touchesPlanRecord: false,
    })),
    duration,
  )
}

function createDeckSnapshot(versionNum, audience, scope, purpose, duration, facts, prevStamp = '') {
  const stamp = sessionStamp(prevStamp, facts.briefV1At, versionNum)
  return {
    id: `v${versionNum}`,
    label: `v${versionNum} · ${stamp}`,
    createdAt: stamp,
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

function refreshBadgeText(deck, drift, liveFacts) {
  if (!drift.length) return 'Snapshot up to date'
  if (!deck.snapshotFacts.agreed && liveFacts.agreed) {
    return 'Source changed · U12 agreed → Refresh'
  }
  return `Source changed · ${drift.length} slide${drift.length === 1 ? '' : 's'} → Refresh`
}

function buildPptxSequence(deck) {
  const out = []
  let num = 1
  for (const slide of deck.slides) {
    if (slide.hidden) continue
    if (slide.layout === 'walkthrough') {
      const scenario = REPLAY_SCENARIOS['v260-for-you']
      scenario.steps.forEach((step, idx) => {
        out.push({
          num: num++,
          sourceId: slide.id,
          title: `${slide.title} (${idx + 1}/${scenario.steps.length}: ${step.title})`,
          kind: 'Sequential journey slide',
          badges: [
            'Editable text',
            step.capture ? DEMO_CAPTION : 'Capture pending placeholder',
            'Unrolled from interactive replay',
          ],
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
        badges: ['Editable text', '1 Captured PNG + 1 Pending placeholder'],
        capture: 'ab-epic-board',
        layout: 'comparison',
      })
    } else {
      out.push({
        num: num++,
        sourceId: slide.id,
        title: slide.title,
        kind: `${slide.layout.charAt(0).toUpperCase() + slide.layout.slice(1)} layout`,
        badges: slide.capture ? ['Editable text', DEMO_CAPTION] : ['Editable text'],
        capture: slide.capture || null,
        layout: slide.layout,
      })
    }
  }
  return out
}

function answerBoardQuestion(question, facts) {
  const q = question.toLowerCase()
  if (facts.scenario === 'empty') {
    return {
      text: 'This Epic is empty. Add sources in Workshop or describe the goal in Story to populate board evidence.',
      evidence: { label: 'Open Workshop', page: 'workshop', id: '' },
    }
  }
  if (facts.scenario === 'planning') {
    if (q.includes('u12') || q.includes('or-4') || q.includes('count') || q.includes('block')) {
      return {
        text: `U12 ("What does the For-you badge count?"): ${facts.u12Status}. OR-4: ${facts.or4Status}.`,
        evidence: { label: 'Inspect U12', page: 'plan', id: 'count' },
      }
    }
    if (q.includes('link') || q.includes('or-5') || q.includes('or-6')) {
      return {
        text: `Suggested dependency: ${facts.planLinkStatus}. Only Engineering may confirm or reject it.`,
        evidence: { label: 'Open Plan map', page: 'plan', id: 'D07' },
      }
    }
    return {
      text: `Planning state: ${facts.shippedSummary}. ${facts.taskSummary}. Observed results: ${facts.usabilityOutcome}. U12: ${facts.u12Status}.`,
      evidence: { label: 'Open Plan map', page: 'plan', id: 'count' },
    }
  }
  if (q.includes('usab') || q.includes('metric') || q.includes('measur') || q.includes('lift') || q.includes('outcome')) {
    return {
      text: `Observed results: ${facts.usabilityOutcome}. All 15 actions are reachable on the fixture (projected verification), but team usability has not been measured yet and OR-6 second-role testing has no recorded run.`,
      evidence: { label: 'Open OR-6', page: 'tasks', id: 'OR-6' },
    }
  }
  if (q.includes('311') || q.includes('or-4') || q.includes('u12') || q.includes('count') || q.includes('block')) {
    return {
      text: `U12 ("What does the For-you badge count?"): ${facts.u12Status}. OR-4: ${facts.or4Status}.`,
      evidence: { label: 'Inspect U12', page: 'plan', id: 'count' },
    }
  }
  if (q.includes('306') || q.includes('or-3') || q.includes('reconcil') || q.includes('309') || q.includes('zoom')) {
    return {
      text: `Production ${facts.release} (${facts.dates.release}) lacks #306 (confirm suggested links inside For you) and contains hotfix #309 (${facts.dates.hotfix}; 40% zoom check has No recorded run, and the 15 Dec f8a6fdc capture predates #309). OR-3 is partly deployed; amendment ${facts.dates.candidate}.`,
      evidence: { label: `Release ${facts.release}`, page: 'evolution', id: facts.release },
    }
  }
  if (q.includes('rc') || q.includes('2.7.1') || q.includes('fail') || q.includes('e2e') || q.includes('lena')) {
    return {
      text: `Staging build of ${facts.candidate} failed (${facts.dates.rcFailed}) because v2-team e2e timed out when a second peer joined. Preview stays on ${facts.release}; v2.7.1 production is ${facts.dates.candidate}. Lena owns readiness.`,
      evidence: { label: 'RC readiness', page: 'evolution', id: 'candidate' },
    }
  }
  if (q.includes('label') || q.includes('brief') || q.includes('7d3f0b2') || q.includes('302')) {
    return {
      text: `Unmatched commit 7d3f0b2 renamed "Open brief" to the "Plan review" tab alongside #302. Status: ${facts.labelStatus}. DashboardPanel.tsx:149 still says "Open brief" in the working tree.`,
      evidence: { label: 'Inspect label diff', page: 'features', id: 'plan-review-label' },
    }
  }
  return {
    text: `From Planning pipeline records: ${facts.shippedSummary}. ${facts.taskSummary}. Observed results: ${facts.usabilityOutcome}; U12: ${facts.u12Status}.`,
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
  return `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="17" rx="4" fill="${primary}"/><text x="10" y="13.5" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700" font-family="Inter,sans-serif">AB</text></svg>`
}

export function mount(root, ctx) {
  const esc = ctx.esc || ((s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'))
  const captureUrl = ctx.capture || ((name) => `../captures/${name}.png`)
  const icon = ctx.icon || (() => '')
  const toast = ctx.toast || (() => {})
  const preview = ctx.preview || ((page, id) => ctx.go(page, id))
  const setFullscreen = ctx.fullscreen || (() => {})

  const local = ctx.local
  const initLive = readLiveFacts(ctx.state, local.simSourceDelta || null)

  if (!local._init || local.lastScenario !== initLive.scenario) {
    const initAudience = AUDIENCES.some((a) => a.id === ctx.id) ? ctx.id : (local.audience || 'stakeholder')
    const initScope = initLive.scenario === 'empty' ? 'product' : initLive.scenario === 'planning' ? 'planning' : 'release-v270'
    const initPurpose = initLive.scenario === 'empty' ? 'idea-pitch' : initLive.scenario === 'planning' ? 'planning-proposal' : 'release-demo'
    const deck = createDeckSnapshot(1, initAudience, initScope, initPurpose, local.duration || 10, initLive, '')
    Object.assign(local, {
      _init: true,
      audience: initAudience,
      scope: initScope,
      purpose: initPurpose,
      duration: local.duration || 10,
      mode: ctx.id === 'present' ? 'present' : 'studio',
      overviewOpen: false,
      drawer: null,
      openMenuSlideId: null,
      brand: local.brand || {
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
      replayScenario: 'v260-for-you',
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
      lastScenario: initLive.scenario,
    })
  } else {
    if (AUDIENCES.some((a) => a.id === ctx.id) && local.audience !== ctx.id) {
      local.audience = ctx.id
    }
    if (initLive.scenario === 'empty' && initLive.briefV1At && local.versions[0]) {
      const v0 = local.versions[0]
      if (v0.createdAt !== initLive.briefV1At) {
        v0.createdAt = initLive.briefV1At
        v0.label = `${v0.id} · ${initLive.briefV1At}`
      }
    }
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

  function renderCaptureOrPending(captureId, altText, pendingDetail = 'No Agent Board capture yet · run the v2-team e2e.') {
    if (!captureId) {
      return `<div class="pres-capture-pending" role="img" aria-label="Capture pending">
        <span class="pres-pill warn">Capture pending</span>
        <div class="pres-capture-pending-title">Capture pending · run the v2-team e2e</div>
        <div class="pres-capture-pending-sub">${esc(pendingDetail)}</div>
      </div>`
    }
    return `<div class="pres-capture-frame">
      <img src="${esc(captureUrl(captureId))}" alt="${esc(altText)}">
      <div class="pres-capture-caption">${DEMO_CAPTION}</div>
    </div>`
  }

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
          <div class="pres-cover-neutral">
            <span class="eyebrow">Screen evidence</span>
            <strong style="font-size:13px;">Every screen is Agent Board; older captures show a demo epic and are labelled.</strong>
            <span class="muted" style="font-size:12px;">${
              facts.scenario === 'empty'
                ? 'Add sources in Workshop or capture your product screens as work progresses.'
                : facts.scenario === 'planning'
                  ? 'Captures from 15 Dec (f8a6fdc) show a demo epic ("Checkout") on baseline v2.6.0.'
                  : 'Captures from 15 Dec (f8a6fdc) show a demo epic ("Checkout"); v2.7.0 UI steps await v2-team e2e capture.'
            }</span>
          </div>
        </div>
      </div>`
    }

    if (slide.layout === 'comparison') {
      const focusDiff = local.compareMode === 'focus-diff'
      const isPlanning = facts.scenario === 'planning'
      return `<div class="pres-compare-toolbar">
        <div class="pres-segmented" role="group" aria-label="Comparison view">
          <button type="button" class="pres-seg-btn ${!focusDiff ? 'active' : ''}" aria-pressed="${!focusDiff ? 'true' : 'false'}" data-action="compare-mode" data-mode="side-by-side">Side-by-side</button>
          <button type="button" class="pres-seg-btn ${focusDiff ? 'active' : ''}" aria-pressed="${focusDiff ? 'true' : 'false'}" data-action="compare-mode" data-mode="focus-diff">Highlight differences</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="features" data-id="for-you">Open For you</button>
          ${isPlanning ? '<button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="count">Open U12</button>' : '<button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="features" data-id="plan-review-label">Inspect label diff</button>'}
        </div>
      </div>
      <div class="pres-compare-grid">
        <div class="pres-compare-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${esc(facts.baseline)} · Baseline (capped at 3)</strong>
            <span class="pres-pill">Captured</span>
          </div>
          ${renderCaptureOrPending('ab-epic-board', 'v2.6.0 Epic board with For you 3 and Open brief')}
          <p class="muted" style="font-size:12px;">${focusDiff ? 'Diff focus: "For you 3" hid 12 of 15 items, dashboard button reads "Open brief", and zoom controls sit at 41% bottom-right.' : 'Badge read "For you 3" and clicking jumped to needs[0], hiding a pending plan approval.'}</p>
        </div>
        <div class="pres-compare-card highlight">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${isPlanning ? 'Planned · Complete For you' : `${esc(facts.release)} · Complete For you`}</strong>
            ${
              isPlanning
                ? `<span class="pres-pill ${facts.agreed ? 'ok' : 'warn'}">${facts.agreed ? 'U12 agreed' : 'In planning'}</span>`
                : `<span class="pres-pill ${facts.labelReviewed ? 'ok' : 'warn'}">${facts.labelReviewed ? 'Label classified' : 'Label needs review'}</span>`
            }
          </div>
          ${renderCaptureOrPending(
            null,
            isPlanning ? 'Planned For you grouped list' : 'v2.7.0 For you grouped list and Plan review tab',
            isPlanning
              ? 'Not built yet in planning. Grouped For-you list will be captured after P1–P2 tasks are implemented.'
              : focusDiff
                ? 'Diff focus: workspace tab renamed to "Plan review" (7d3f0b2 / #302); #309 40% zoom check has No recorded run.'
                : 'Grouped For-you list (OR-2 / #304) and Plan review tab await v2-team e2e capture.',
          )}
          <p class="muted" style="font-size:12px;">${esc(isPlanning ? facts.u12Status : facts.labelStatus)}.</p>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'walkthrough') {
      const availScenarios = facts.scenario === 'planning'
        ? [REPLAY_SCENARIOS['v260-for-you'], REPLAY_SCENARIOS['still-ok']]
        : Object.values(REPLAY_SCENARIOS)
      const scenario = availScenarios.find((sc) => sc.id === local.replayScenario) || availScenarios[0]
      const stepIdx = Math.min(local.replayStep, scenario.steps.length - 1)
      const step = scenario.steps[stepIdx]
      return `<div class="pres-replay-layout">
        <div class="pres-replay-stage">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
            <select class="pres-select" aria-label="Replay scenario" data-action="replay-scenario">
              ${availScenarios
                .map((sc) => `<option value="${esc(sc.id)}" ${sc.id === scenario.id ? 'selected' : ''}>${esc(sc.label)}</option>`)
                .join('')}
            </select>
            <div style="display:flex;gap:6px;align-items:center;">
              <button type="button" class="btn pres-btn-sm" data-action="replay-step" data-replay-nav="prev" data-step="${Math.max(0, stepIdx - 1)}" ${stepIdx === 0 ? 'aria-disabled="true" title="First step"' : ''}>Prev</button>
              <button type="button" class="btn pres-btn-sm" data-action="replay-step" data-replay-nav="next" data-step="${Math.min(scenario.steps.length - 1, stepIdx + 1)}" ${stepIdx === scenario.steps.length - 1 ? 'aria-disabled="true" title="Last step"' : ''}>Next</button>
              <span class="muted" aria-live="polite" style="font-size:11px;">${stepIdx === scenario.steps.length - 1 ? 'Last step' : stepIdx === 0 ? 'First step' : `Step ${stepIdx + 1}/${scenario.steps.length}`}</span>
            </div>
          </div>
          ${
            step.capture
              ? `<div class="pres-capture-frame">
                  <img class="pres-replay-img" src="${esc(captureUrl(step.capture))}" alt="${esc(step.title)}">
                  <div class="pres-capture-caption">${DEMO_CAPTION}</div>
                </div>`
              : renderCaptureOrPending(null, step.title, step.caption)
          }
          <div class="pres-step-strip">
            ${scenario.steps
              .map(
                (st, i) => `<button type="button" class="pres-step-btn ${i === stepIdx ? 'active' : ''}" aria-pressed="${i === stepIdx ? 'true' : 'false'}" data-action="replay-step" data-step="${i}">${esc(st.title)}</button>`,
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
          <button type="button" class="btn pres-btn-sm" aria-pressed="${z === 1 ? 'true' : 'false'}" data-action="diagram-zoom" data-zoom="1" ${z === 1 ? 'disabled title="Already at 100%"' : ''}>100%</button>
          <button type="button" class="btn pres-btn-sm" aria-pressed="${z > 1 ? 'true' : 'false'}" data-action="diagram-zoom" data-zoom="1.25" ${z > 1 ? 'disabled title="Already zoomed to 125%"' : ''}>Zoom 125%</button>
          <button type="button" class="btn pres-btn-sm" aria-pressed="${local.diagramExpanded ? 'true' : 'false'}" data-action="diagram-expand">${local.diagramExpanded ? 'Collapse U12 options' : 'Expand U12 branch'}</button>
        </div>
        <button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="D07">Open Plan map</button>
      </div>
      <div class="pres-diagram-wrap">
        <div class="pres-diagram-canvas" style="transform:scale(${z});width:${z > 1 ? '88%' : '100%'};">
          <div class="pres-node confirmed">
            <span class="pres-pill ok">Agreed · D07 (18 Dec)</span>
            <div class="pres-node-title">One rule in needs-you.ts</div>
            <div class="pres-node-desc">D07 agreed by Theo · Engineering and You · Product (18 Dec): needsYou returns every item; preview takes the first three. D08 & D09 confirmed.</div>
          </div>
          <div class="pres-node active">
            <span class="pres-pill info">OR-1 → OR-2 → OR-3</span>
            <div class="pres-node-title">Core list & object jump</div>
            <div class="pres-node-desc">${
              facts.scenario === 'planning'
                ? 'Planned P1–P2 tasks: OR-1 ready to start; OR-2 and OR-3 wait on OR-1; OR-5 task contract in review. Nothing deployed yet.'
                : `OR-1 (#301) and OR-2 (#304) live in ${esc(facts.release)}. OR-3 (#305 live, #306 missing from prod) is partly deployed. OR-5 (#313) in review.`
            }</div>
          </div>
          <div class="pres-node ${facts.agreed ? 'confirmed' : 'blocked'}">
            <span class="pres-pill ${facts.agreed ? 'ok' : 'danger'}">${facts.agreed ? 'Ready · U12 agreed' : 'Blocked by U12'}</span>
            <div class="pres-node-title">OR-4 & OR-6 · Trust the number</div>
            <div class="pres-node-desc">${esc(facts.or4Status)}. ${esc(facts.planLinkStatus)}.</div>
            ${
              local.diagramExpanded
                ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--p-slide-line);font-size:11px;">
                    <strong>U12 options (You decides, Theo confirms):</strong><br>
                    1. Each action once (recommended)<br>
                    2. Each row once (matches grouping)<br>
                    3. Blocking actions only (needs M2 T2.1)
                  </div>`
                : ''
            }
          </div>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'metrics') {
      if (facts.scenario === 'planning') {
        return `<div class="pres-metrics-grid">
          <div class="pres-metric-card">
            <span class="pres-pill info">Planned · Commitment</span>
            <div class="pres-metric-val">${facts.committedCount} / ${facts.taskCount}</div>
            <p class="muted" style="font-size:12px;">${esc(facts.commitSummary)}. Nothing is deployed yet.</p>
          </div>
          <div class="pres-metric-card">
            <span class="pres-pill warn">Observed results</span>
            <div class="pres-metric-val unknown">Not yet measured</div>
            <p class="muted" style="font-size:12px;">No release, test run, or usability measurement exists yet in planning.</p>
          </div>
          <div class="pres-metric-card">
            <span class="pres-pill ${facts.blockedCount === 0 ? 'ok' : 'danger'}">Progress (task ledger)</span>
            <div class="pres-metric-val">${facts.blockedCount} blocked</div>
            <p class="muted" style="font-size:12px;">${esc(facts.taskSummary)}.</p>
          </div>
        </div>
        ${bulletsHtml}`
      }
      return `<div class="pres-metrics-grid">
        <div class="pres-metric-card">
          <span class="pres-pill info">Projected · Fixture</span>
          <div class="pres-metric-val">15 / 15</div>
          <p class="muted" style="font-size:12px;">Projected verification on the 15-action fixture (up from 3 of 15 in ${esc(facts.baseline)}). #309 40% zoom check: No recorded run.</p>
        </div>
        <div class="pres-metric-card">
          <span class="pres-pill warn">Observed results</span>
          <div class="pres-metric-val unknown">Not yet measured</div>
          <p class="muted" style="font-size:12px;">No measured usability run or OR-6 second-role test run recorded yet.</p>
        </div>
        <div class="pres-metric-card">
          <span class="pres-pill ${facts.blockedCount === 0 ? 'ok' : 'danger'}">Progress (delivery ledger)</span>
          <div class="pres-metric-val">${facts.blockedCount} blocked</div>
          <p class="muted" style="font-size:12px;">${esc(facts.taskSummary)}.</p>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'timeline') {
      if (facts.scenario === 'planning') {
        return `<div class="pres-timeline">
          <div class="pres-tl-item">
            <span class="eyebrow">${esc(facts.dates.baseline)} · ${esc(facts.baseline)}</span>
            <strong>Baseline (M0 + M1)</strong>
            <p class="muted" style="font-size:12px;">History, authorship, and dual-approval Plan Contract (37a00c8). Badge capped at 3.</p>
          </div>
          <div class="pres-tl-item secondary">
            <span class="eyebrow">${esc(facts.dates.briefPublished || '18 Dec 11:40')} · Brief</span>
            <strong>${esc(facts.briefStatus)}</strong>
            <p class="muted" style="font-size:12px;">D07 agreed by Theo · Engineering and You · Product (18 Dec).</p>
          </div>
          <div class="pres-tl-item amber">
            <span class="eyebrow">Next · Planning gate</span>
            <strong>${facts.agreed ? 'U12 agreed · Commit tasks' : 'Decide U12 & commit tasks'}</strong>
            <p class="muted" style="font-size:12px;">Nothing is deployed yet. ${esc(facts.commitSummary)}.</p>
          </div>
        </div>
        ${bulletsHtml}`
      }
      return `<div class="pres-timeline">
        <div class="pres-tl-item">
          <span class="eyebrow">${esc(facts.dates.baseline)} · ${esc(facts.baseline)}</span>
          <strong>Baseline (M0 + M1)</strong>
          <p class="muted" style="font-size:12px;">History, authorship, and dual-approval Plan Contract (37a00c8). Badge capped at 3.</p>
        </div>
        <div class="pres-tl-item secondary">
          <span class="eyebrow">${esc(facts.dates.release || '19 Dec 09:10')} · ${esc(facts.release)}</span>
          <strong>Orientation live</strong>
          <p class="muted" style="font-size:12px;">#301 (OR-1), #304 (OR-2), #305 (OR-3) live. #300 reverted by #310 (D08). #309 hotfix (${esc(facts.dates.hotfix || '19 Dec 09:55')}; 40% zoom check: No recorded run).</p>
        </div>
        <div class="pres-tl-item amber">
          <span class="eyebrow">Reconciliation · #306</span>
          <strong>OR-3 partly deployed</strong>
          <p class="muted" style="font-size:12px;">#306 (confirm suggested links in list) is merged but missing from production ${esc(facts.release)}. Amendment ${esc(facts.dates.candidate || 'Planned · 22 Dec')}.</p>
        </div>
        <div class="pres-tl-item amber">
          <span class="eyebrow">${esc(facts.dates.rcFailed || '19 Dec 10:20')} · ${esc(facts.candidate)}</span>
          <strong>Staging rc failed</strong>
          <p class="muted" style="font-size:12px;">v2-team e2e timed out when a second peer joined. v2.7.1 production: ${esc(facts.dates.candidate || 'Planned · 22 Dec')}. Lena owns readiness.</p>
        </div>
      </div>
      ${bulletsHtml}`
    }

    if (slide.layout === 'decisions') {
      if (facts.scenario === 'planning') {
        return `<div class="pres-compare-grid">
          <div class="pres-compare-card ${facts.agreed ? 'highlight' : ''}">
            <span class="pres-pill ${facts.agreed ? 'ok' : 'danger'}">${facts.agreed ? 'Agreed · U12' : 'Decision needed · U12'}</span>
            <strong>What does the For-you badge count?</strong>
            <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(facts.u12Status)}.</p>
            <div><button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="count">Open U12 in Plan map</button></div>
          </div>
          <div class="pres-compare-card ${facts.planLinkState ? 'highlight' : ''}">
            <span class="pres-pill ${facts.planLinkState === 'confirmed' ? 'ok' : facts.planLinkState === 'rejected' ? 'warn' : 'agent'}">${facts.planLinkState === 'confirmed' ? 'Confirmed' : facts.planLinkState === 'rejected' ? 'Rejected' : 'Suggested link'}</span>
            <strong>Dependency: OR-5 → OR-6</strong>
            <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(facts.planLinkStatus)}.</p>
            <div><button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="D07">Open in Plan map</button></div>
          </div>
        </div>
        ${bulletsHtml}`
      }
      return `<div class="pres-compare-grid">
        <div class="pres-compare-card ${facts.agreed ? 'highlight' : ''}">
          <span class="pres-pill ${facts.agreed ? 'ok' : 'danger'}">${facts.agreed ? 'Agreed · U12' : 'Decision needed · U12'}</span>
          <strong>What does the For-you badge count?</strong>
          <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(facts.u12Status)}.</p>
          <div><button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="plan" data-id="count">Open U12 in Plan map</button></div>
        </div>
        <div class="pres-compare-card ${facts.labelReviewed ? 'highlight' : ''}">
          <span class="pres-pill ${facts.labelReviewed ? 'ok' : 'warn'}">${facts.labelReviewed ? 'Classified' : 'Review open · 7d3f0b2'}</span>
          <strong>"Open brief" → "Plan review" label</strong>
          <p style="font-size:13px;color:var(--p-slide-muted);line-height:1.45;">${esc(facts.labelStatus)}.</p>
          <div><button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="features" data-id="plan-review-label">Open in Feature map</button></div>
        </div>
      </div>
      ${bulletsHtml}`
    }

    // Closing or custom slide
    return `<div class="pres-cover-grid is-closing">
      <div>
        ${bulletsHtml}
      </div>
      ${renderCaptureOrPending(slide.capture, slide.title)}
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
          <span>Agent Board</span>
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

  function renderDrawer(deck, drift) {
    if (!local.drawer) return ''

    if (local.drawer === 'refresh') {
      return `<div class="pres-modal-backdrop" data-action="close-drawer-backdrop">
        <div class="pres-drawer" role="dialog" aria-label="Selective refresh">
          <div class="pres-drawer-head">
            <div>
              <div class="eyebrow">Deliberate refresh</div>
              <h2 tabindex="-1" style="font-size:18px;font-weight:700;">Review newer board evidence</h2>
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
                    <p class="muted" style="font-size:13px;">Use "Simulate source change" above (or agree U12 in Plan map / classify the Plan review label in Feature map) to test selective refresh without disturbing the live audience deck.</p>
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
                            <input type="checkbox" data-action="toggle-refresh-slide" data-slide-id="${esc(d.slideId)}" ${checked ? 'checked' : ''} ${d.locked ? 'disabled title="Slide is locked"' : ''}>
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
              <h2 tabindex="-1" style="font-size:18px;font-weight:700;">Agent Board theme</h2>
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
                    (l) => `<button type="button" class="pres-seg-btn ${local.brand.logo === l ? 'active' : ''}" aria-pressed="${local.brand.logo === l ? 'true' : 'false'}" data-action="brand-set" data-key="logo" data-val="${l}">${l.charAt(0).toUpperCase() + l.slice(1)}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Primary color</span>
              <div class="pres-swatch-row">
                ${BRAND_SWATCHES.primary
                  .map(
                    (hex) => `<button type="button" class="pres-swatch ${local.brand.primary === hex ? 'active' : ''}" aria-pressed="${local.brand.primary === hex ? 'true' : 'false'}" style="background:${hex}" data-action="brand-set" data-key="primary" data-val="${hex}" aria-label="Primary ${hex}"></button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Secondary color</span>
              <div class="pres-swatch-row">
                ${BRAND_SWATCHES.secondary
                  .map(
                    (hex) => `<button type="button" class="pres-swatch ${local.brand.secondary === hex ? 'active' : ''}" aria-pressed="${local.brand.secondary === hex ? 'true' : 'false'}" style="background:${hex}" data-action="brand-set" data-key="secondary" data-val="${hex}" aria-label="Secondary ${hex}"></button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Slide theme</span>
              <div class="pres-segmented">
                <button type="button" class="pres-seg-btn ${local.brand.theme === 'light' ? 'active' : ''}" aria-pressed="${local.brand.theme === 'light' ? 'true' : 'false'}" data-action="brand-set" data-key="theme" data-val="light">Light</button>
                <button type="button" class="pres-seg-btn ${local.brand.theme === 'dark' ? 'active' : ''}" aria-pressed="${local.brand.theme === 'dark' ? 'true' : 'false'}" data-action="brand-set" data-key="theme" data-val="dark">Dark</button>
              </div>
            </div>

            <div class="pres-field">
              <span class="pres-field-label">Typography pairing</span>
              <div class="pres-segmented">
                <button type="button" class="pres-seg-btn ${local.brand.font === 'editorial' ? 'active' : ''}" aria-pressed="${local.brand.font === 'editorial' ? 'true' : 'false'}" data-action="brand-set" data-key="font" data-val="editorial">Inter Editorial</button>
                <button type="button" class="pres-seg-btn ${local.brand.font === 'executive' ? 'active' : ''}" aria-pressed="${local.brand.font === 'executive' ? 'true' : 'false'}" data-action="brand-set" data-key="font" data-val="executive">Georgia Executive</button>
                <button type="button" class="pres-seg-btn ${local.brand.font === 'technical' ? 'active' : ''}" aria-pressed="${local.brand.font === 'technical' ? 'true' : 'false'}" data-action="brand-set" data-key="font" data-val="technical">Inter Technical</button>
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
              <h2 tabindex="-1" style="font-size:18px;font-weight:700;">Labeled export sequence preview</h2>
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
              <p class="muted" style="font-size:12px;">Interactive journeys expand into sequential static slides with captured PNGs (or capture-pending placeholders for v2.7.0). Text and supported diagram shapes remain editable in PowerPoint. External share links, PDF, HTML, and image export are excluded by policy.</p>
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
    const isPlanning = liveFacts.scenario === 'planning'
    const totalMin = deck.slides.reduce((sum, s) => sum + (s.hidden ? 0 : s.minutes || 0), 0)
    const offlineAttr = connected ? '' : 'disabled title="Connect your agent to use this"'
    const badgeLabel = refreshBadgeText(deck, drift, liveFacts)
    const scopeOptions = isEmpty
      ? [{ id: 'product', label: 'Product', full: 'Agent Board · Planning pipeline' }]
      : isPlanning
        ? PLANNING_SCOPES
        : SCOPES
    const purposeOptions = isEmpty
      ? EMPTY_PURPOSES
      : isPlanning
        ? PLANNING_PURPOSES
        : PURPOSES
    const showPlanPropose = Boolean(slide.manualEdit && slide.touchesPlanRecord)

    return `
      <header class="pres-topbar">
        <div class="pres-title-group">
          <div class="eyebrow">Presentation · Agent Board · Planning pipeline</div>
          <div class="pres-title-row">
            <h1 class="pres-h1">Audience decks</h1>
            <select class="pres-select" aria-label="Deck version history" data-action="select-version">
              ${local.versions
                .map((v, i) => `<option value="${i}" ${i === local.activeVersionIndex ? 'selected' : ''}>Snapshot ${esc(v.label)}</option>`)
                .join('')}
            </select>
            <button type="button" class="pres-pill ${drift.length ? 'warn' : 'ok'}" data-action="open-drawer" data-drawer="refresh">
              ${esc(badgeLabel)}
            </button>
          </div>
        </div>
        <div class="pres-actions">
          <button type="button" class="btn" data-action="open-drawer" data-drawer="branding">Branding</button>
          <button type="button" class="btn" data-action="open-drawer" data-drawer="export">Export .pptx</button>
          <button type="button" class="btn" data-action="enter-presenter">Dual-screen presenter</button>
          <button type="button" class="btn ${connected ? 'primary' : ''}" data-action="enter-present">Present full screen</button>
        </div>
      </header>

      ${
        !connected
          ? `<div class="ux-offline pres-banner">
              ${icon('agent')}
              <div class="pres-banner-text" style="flex:1;">
                <strong>Agent offline · manual work available</strong>
                <span class="ux-reason">${
                  isEmpty
                    ? 'Start the Planning pipeline Epic from an idea or your own sources. Edit slides manually or connect your agent.'
                    : 'Existing deck remains editable, presentable, and exportable offline. Connect your agent to propose outlines or refine slides.'
                }</span>
              </div>
              <div class="pres-banner-actions">
                ${isEmpty ? '<button type="button" class="btn pres-btn-sm" data-action="go-evidence" data-page="workshop" data-id="">Open Workshop</button>' : ''}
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
              (a) => `<button type="button" class="pres-seg-btn ${local.audience === a.id ? 'active' : ''}" aria-pressed="${local.audience === a.id ? 'true' : 'false'}" data-action="set-audience" data-val="${a.id}">${esc(a.label)}</button>`,
            ).join('')}
          </div>
        </div>

        <div class="pres-field">
          <span class="pres-field-label">Scope</span>
          <div class="pres-segmented" role="group" aria-label="Scope">
            ${scopeOptions
              .map(
                (s) => `<button type="button" class="pres-seg-btn ${local.scope === s.id ? 'active' : ''}" aria-pressed="${local.scope === s.id ? 'true' : 'false'}" data-action="set-scope" data-val="${s.id}" title="${esc(s.full || s.label)}">${esc(s.label)}</button>`,
              )
              .join('')}
          </div>
        </div>

        <div class="pres-field">
          <span class="pres-field-label">Purpose</span>
          <select class="pres-select" aria-label="Purpose" data-action="set-purpose">
            ${purposeOptions.map((p) => `<option value="${p.id}" ${local.purpose === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
          </select>
        </div>

        <div class="pres-field">
          <span class="pres-field-label">Duration</span>
          <div class="pres-duration-row">
            <div class="pres-segmented" role="group" aria-label="Duration">
              ${[5, 10, 15]
                .map(
                  (m) => `<button type="button" class="pres-seg-btn ${local.duration === m ? 'active' : ''}" aria-pressed="${local.duration === m ? 'true' : 'false'}" data-action="set-duration" data-val="${m}">${m}m</button>`,
                )
                .join('')}
            </div>
            <input type="number" min="3" max="45" class="pres-duration-input" aria-label="Custom duration minutes" value="${local.duration}" data-action="custom-duration">
            <span class="muted" style="font-size:12px;">min</span>
          </div>
        </div>

        <div class="pres-config-right">
          ${
            !isEmpty
              ? `<button type="button" class="btn pres-btn-sm" data-action="simulate-source-change">
                  ${local.simSourceDelta ? 'Reset source update' : 'Simulate source change'}
                </button>`
              : ''
          }
          <button type="button" class="btn pres-btn-sm" data-action="propose-outline" ${offlineAttr}>Propose outline</button>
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
                const menuOpen = local.openMenuSlideId === s.id
                return `<div class="pres-outline-item ${isSelected ? 'selected' : ''} ${s.hidden ? 'is-hidden' : ''} ${menuOpen ? 'menu-open' : ''}" data-action="select-slide" data-slide-id="${esc(s.id)}">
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
                  <div class="pres-outline-tools">
                    <button type="button" class="pres-mini-btn" data-action="move-slide" data-dir="-1" data-slide-id="${esc(s.id)}" ${idx === 0 ? 'disabled title="Already first slide"' : ''}>Up</button>
                    <button type="button" class="pres-mini-btn" data-action="move-slide" data-dir="1" data-slide-id="${esc(s.id)}" ${idx === deck.slides.length - 1 ? 'disabled title="Already last slide"' : ''}>Down</button>
                    <button type="button" class="pres-mini-btn ${s.hidden ? 'active' : ''}" aria-pressed="${s.hidden ? 'true' : 'false'}" data-action="toggle-hide" data-slide-id="${esc(s.id)}">${s.hidden ? 'Show' : 'Hide'}</button>
                    <div class="pres-overflow-wrap">
                      <button type="button" class="pres-mini-btn" data-action="toggle-slide-menu" data-slide-id="${esc(s.id)}" aria-haspopup="menu" aria-expanded="${menuOpen ? 'true' : 'false'}" aria-label="More slide actions">More</button>
                      ${
                        menuOpen
                          ? `<div class="pres-overflow-menu" role="menu">
                              <button type="button" class="pres-overflow-item" role="menuitem" data-action="dup-slide" data-slide-id="${esc(s.id)}">Duplicate</button>
                              <button type="button" class="pres-overflow-item" role="menuitem" data-action="toggle-lock" data-slide-id="${esc(s.id)}">${s.locked ? 'Unlock' : 'Lock'}</button>
                              <button type="button" class="pres-overflow-item danger" role="menuitem" data-action="remove-slide" data-slide-id="${esc(s.id)}" ${deck.slides.length <= 1 ? 'disabled title="Keep at least one slide"' : ''}>Remove</button>
                            </div>`
                          : ''
                      }
                    </div>
                  </div>
                </div>`
              })
              .join('')}
          </div>
        </aside>

        <div class="pres-workspace">
          <div class="pres-stage-shell">
            <div class="pres-stage-bar">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span class="eyebrow">Audience slide preview</span>
                <span class="muted" style="font-size:12px;">${esc(
                  isEmpty
                    ? 'Starter outline — add sources in Workshop to populate live evidence.'
                    : isPlanning
                      ? 'Planning outline — grounded in baseline v2.6.0, Brief v1, and shared board state.'
                      : (AUDIENCES.find((a) => a.id === deck.audience)?.summary || ''),
                )}</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <button type="button" class="btn pres-btn-sm" data-action="ai-refine" data-kind="simplify" ${offlineAttr}>Simplify</button>
                <button type="button" class="btn pres-btn-sm" data-action="ai-refine" data-kind="expand" ${offlineAttr}>Expand</button>
                <button type="button" class="btn pres-btn-sm" data-action="ai-refine" data-kind="regen" ${offlineAttr}>Regenerate slide</button>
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
              <p class="pres-edit-note">Editing slides never changes records.</p>
              <div class="pres-field">
                <label class="pres-field-label">Headline</label>
                <input type="text" class="pres-input" data-edit="title" value="${esc(slide.title)}">
              </div>
              <div class="pres-field">
                <label class="pres-field-label">Subtitle / takeaway</label>
                <input type="text" class="pres-input" data-edit="subtitle" value="${esc(slide.subtitle)}">
              </div>
              <div class="pres-plan-propose" data-plan-propose ${showPlanPropose ? '' : 'hidden'}>
                <span>${isEmpty ? 'This edit touches scope, a date, or an open question.' : 'This edit touches scope, a date, or U12.'}</span>
                <button type="button" class="btn pres-btn-sm" data-action="propose-in-plan">Propose change in Plan map</button>
              </div>
              <div class="pres-field">
                <label class="pres-field-label">Replace capture visual</label>
                <select class="pres-select" data-action="replace-capture" ${slide.layout === 'cover' ? 'disabled title="Cover uses a neutral layout until Agent Board captures exist"' : ''}>
                  ${CAPTURE_OPTIONS.map((c) => `<option value="${c.id}" ${(slide.capture || '') === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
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
        </div>
      </div>
      ${renderDrawer(deck, drift)}
    `
  }

  function renderPresent(deck, slide) {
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
          <button type="button" class="btn" data-action="nav-slide" data-dir="-1" ${idx === 0 ? 'disabled title="First slide"' : ''}>${icon('left')} Prev</button>
          <span style="font-size:13px;font-weight:600;">${idx + 1} / ${visible.length}</span>
          <button type="button" class="btn" data-action="nav-slide" data-dir="1" ${idx >= visible.length - 1 ? 'disabled title="Last slide"' : ''}>Next ${icon('right')}</button>
          <button type="button" class="btn" aria-pressed="${local.overviewOpen ? 'true' : 'false'}" data-action="toggle-overview">${local.overviewOpen ? 'Back to slide' : 'Overview (G)'}</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn ${local.pointerOn ? 'primary' : ''}" aria-pressed="${local.pointerOn ? 'true' : 'false'}" data-action="toggle-pointer">Pointer</button>
          <button type="button" class="btn ${local.annotateOn ? 'primary' : ''}" aria-pressed="${local.annotateOn ? 'true' : 'false'}" data-action="toggle-annotate">Annotate</button>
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
    const badgeLabel = refreshBadgeText(deck, drift, liveFacts)

    return `<div class="pres-dual-shell">
      <div class="pres-dual-top">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <strong>Dual-screen Presenter Console</strong>
          <span class="pres-pill ok">Snapshot ${esc(deck.label)} · Audience display locked stable</span>
          ${
            drift.length
              ? `<button type="button" class="pres-pill warn" data-action="open-drawer" data-drawer="refresh">${esc(badgeLabel)}</button>`
              : ''
          }
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="simulate-source-change">${local.simSourceDelta ? 'Reset source change' : 'Simulate source change'}</button>
          <button type="button" class="btn" data-action="enter-present">Single-screen audience view</button>
          <button type="button" class="btn primary" data-action="exit-present">Exit (Esc)</button>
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
              <button type="button" class="btn" data-action="nav-slide" data-dir="-1" ${idx === 0 ? 'disabled title="First slide"' : ''}>Prev</button>
              <span style="font-size:13px;font-weight:600;">Slide ${idx + 1} / ${visible.length}</span>
              <button type="button" class="btn" data-action="nav-slide" data-dir="1" ${idx >= visible.length - 1 ? 'disabled title="Last slide"' : ''}>Next</button>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="btn ${local.pointerOn ? 'primary' : ''}" aria-pressed="${local.pointerOn ? 'true' : 'false'}" data-action="toggle-pointer">Pointer</button>
              <button type="button" class="btn ${local.annotateOn ? 'primary' : ''}" aria-pressed="${local.annotateOn ? 'true' : 'false'}" data-action="toggle-annotate">Annotate</button>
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
                ? `<div style="font-size:12px;color:#d6b984;">Agent offline · manual work available. <button type="button" class="btn primary" style="margin-left:6px;" data-action="connect-agent">Connect agent</button></div>`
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
                  : `<div style="font-size:12px;color:#a3aba2;">${
                      liveFacts.scenario === 'empty'
                        ? 'Ask about this Epic privately. Answers stay private.'
                        : liveFacts.scenario === 'planning'
                          ? 'Ask about U12, D07, or the OR-5 → OR-6 dependency link. Answers stay private.'
                          : 'Ask about U12, #306, v2.7.1-rc.1, or usability measurements. Answers stay private.'
                    }</div>`
              }
            </div>
            <form data-action="qa-submit" style="display:flex;gap:6px;">
              <input type="text" class="pres-input" name="q" placeholder="Ask board evidence privately..." autocomplete="off" ${connected ? '' : 'disabled title="Connect your agent to use this"'}>
              <button type="submit" class="btn" ${connected ? '' : 'disabled title="Connect your agent to use this"'}>Ask</button>
            </form>
          </div>
        </aside>
      </div>
      ${renderDrawer(deck, drift)}
    </div>`
  }

  function focusTarget(selector, fallbackSelector = '') {
    const pick = (sel) => {
      if (!sel) return null
      const el = root.querySelector(sel)
      return el && !el.disabled ? el : null
    }
    const target = pick(selector) || pick(fallbackSelector)
    if (target && typeof target.focus === 'function') {
      target.focus()
    }
  }

  function render(focusSelector = '', fallbackSelector = '') {
    applyBrandAttrs()
    const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
    const deck = getDeck()
    const slide = getSelectedSlide(deck)
    const drift = computeDrift(deck, liveFacts)

    if (local.mode === 'present') {
      setFullscreen(true)
      root.innerHTML = renderPresent(deck, slide)
    } else if (local.mode === 'presenter') {
      setFullscreen(true)
      root.innerHTML = renderPresenterConsole(deck, slide, drift, liveFacts)
    } else {
      setFullscreen(false)
      root.innerHTML = renderStudio(deck, slide, drift, liveFacts)
    }
    syncTimer()
    if (focusSelector || fallbackSelector) {
      focusTarget(focusSelector, fallbackSelector)
    }
  }

  function rebuildDeckForConfig(announce, focusSelector = '') {
    const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
    const prevStamp = getDeck()?.createdAt || ''
    const nextDeck = createDeckSnapshot(
      local.versions.length + 1,
      local.audience,
      local.scope,
      local.purpose,
      local.duration,
      liveFacts,
      prevStamp,
    )
    local.versions.push(nextDeck)
    local.activeVersionIndex = local.versions.length - 1
    local.selectedSlideId = nextDeck.slides[0].id
    local.openMenuSlideId = null
    if (announce) toast(announce)
    render(focusSelector)
  }

  function stepSlide(dir, restoreNavFocus = false) {
    const deck = getDeck()
    const visible = getVisibleSlides(deck)
    const cur = visible.findIndex((s) => s.id === local.selectedSlideId)
    const nextIdx = Math.max(0, Math.min(visible.length - 1, (cur < 0 ? 0 : cur) + dir))
    const primarySel = restoreNavFocus ? `[data-action="nav-slide"][data-dir="${dir}"]` : ''
    const fallbackSel = restoreNavFocus ? `[data-action="nav-slide"][data-dir="${-dir}"]` : ''
    if (visible[nextIdx] && visible[nextIdx].id !== local.selectedSlideId) {
      local.selectedSlideId = visible[nextIdx].id
      local.overviewOpen = false
      render(primarySel, fallbackSel)
    } else if (restoreNavFocus) {
      focusTarget(primarySel, fallbackSel)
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
        slide.touchesPlanRecord = touchesPlanRecord(`${slide.title} ${slide.subtitle}`)
        const stageTitle = root.querySelector('.pres-stage-title')
        if (stageTitle) stageTitle.textContent = slide.title
        const outlineTitle = root.querySelector(`.pres-outline-item[data-slide-id="${slide.id}"] .pres-outline-title`)
        if (outlineTitle) outlineTitle.textContent = slide.title
        const pill = root.querySelector('[data-edit-pill]')
        if (pill) {
          pill.textContent = 'Manual edit protected'
          pill.className = 'pres-pill info'
        }
        const planHint = root.querySelector('[data-plan-propose]')
        if (planHint) planHint.hidden = !slide.touchesPlanRecord
        return
      }
      if (editField === 'subtitle') {
        slide.subtitle = target.value
        slide.manualEdit = true
        slide.touchesPlanRecord = touchesPlanRecord(`${slide.title} ${slide.subtitle}`)
        const stageSub = root.querySelector('.pres-stage-subtitle')
        if (stageSub) stageSub.textContent = slide.subtitle
        const pill = root.querySelector('[data-edit-pill]')
        if (pill) {
          pill.textContent = 'Manual edit protected'
          pill.className = 'pres-pill info'
        }
        const planHint = root.querySelector('[data-plan-propose]')
        if (planHint) planHint.hidden = !slide.touchesPlanRecord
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
        if (slide && slide.layout !== 'cover') {
          slide.capture = target.value || null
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
      if (!ctx.state?.connected) return
      const input = form.querySelector('input[name="q"]')
      const q = (input?.value || '').trim()
      if (!q) return
      const liveFacts = readLiveFacts(ctx.state, local.simSourceDelta)
      local.qaMessages.push({ role: 'user', text: q })
      const job = ctx.job ? ctx.job('Answer presenter question privately') : null
      const ans = answerBoardQuestion(q, liveFacts)
      local.qaMessages.push({ role: 'agent', text: ans.text, evidence: ans.evidence })
      job?.finish?.()
      render()
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('[data-action]')
      if (!el) {
        if (local.openMenuSlideId) {
          local.openMenuSlideId = null
          render()
        }
        return
      }
      const action = el.dataset.action

      if (action !== 'toggle-slide-menu' && !el.closest('.pres-overflow-menu') && local.openMenuSlideId) {
        local.openMenuSlideId = null
      }

      if (action === 'close-drawer-backdrop') {
        if (e.target === el) {
          const prev = local.drawer
          local.drawer = null
          render(prev ? `[data-action="open-drawer"][data-drawer="${prev}"]` : '')
        }
        return
      }
      if (action === 'close-drawer') {
        const prev = local.drawer
        local.drawer = null
        render(prev ? `[data-action="open-drawer"][data-drawer="${prev}"]` : '')
        return
      }
      if (action === 'open-drawer') {
        local.drawer = el.dataset.drawer
        render('.pres-drawer h2[tabindex="-1"]')
        return
      }
      if (action === 'set-audience') {
        const val = el.dataset.val
        const sel = `[data-action="set-audience"][data-val="${val}"]`
        if (local.audience !== val) {
          local.audience = val
          rebuildDeckForConfig(`Switched story to ${AUDIENCES.find((a) => a.id === local.audience)?.label} audience`, sel)
        } else {
          focusTarget(sel)
        }
        return
      }
      if (action === 'set-scope') {
        const val = el.dataset.val
        const sel = `[data-action="set-scope"][data-val="${val}"]`
        if (local.scope !== val) {
          local.scope = val
          rebuildDeckForConfig(`Updated scope: ${SCOPES.find((s) => s.id === local.scope)?.label}`, sel)
        } else {
          focusTarget(sel)
        }
        return
      }
      if (action === 'set-duration') {
        const mins = Number(el.dataset.val) || 10
        local.duration = mins
        const deck = getDeck()
        deck.duration = mins
        deck.slides = allocateMinutes(deck.slides, mins)
        render(`[data-action="set-duration"][data-val="${mins}"]`)
        return
      }
      if (action === 'propose-outline') {
        if (!ctx.state?.connected) return
        const job = ctx.job ? ctx.job(`Propose ${local.audience} storyboard (${local.duration}m)`) : null
        job?.finish?.()
        rebuildDeckForConfig(`Proposed ${local.audience} storyboard fitted to ${local.duration} min`)
        return
      }
      if (action === 'connect-agent') {
        ctx.connect?.()
        return
      }
      if (action === 'toggle-slide-menu') {
        e.stopPropagation()
        const sid = el.dataset.slideId
        local.openMenuSlideId = local.openMenuSlideId === sid ? null : sid
        render(
          local.openMenuSlideId
            ? `.pres-outline-item[data-slide-id="${sid}"] .pres-overflow-item`
            : `[data-action="toggle-slide-menu"][data-slide-id="${sid}"]`,
        )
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
        const sid = el.dataset.slideId
        const dir = Number(el.dataset.dir)
        const idx = deck.slides.findIndex((s) => s.id === sid)
        const targetIdx = idx + dir
        if (idx >= 0 && targetIdx >= 0 && targetIdx < deck.slides.length) {
          const [item] = deck.slides.splice(idx, 1)
          deck.slides.splice(targetIdx, 0, item)
          render(
            `[data-action="move-slide"][data-slide-id="${sid}"][data-dir="${dir}"]`,
            `[data-action="move-slide"][data-slide-id="${sid}"][data-dir="${-dir}"]`,
          )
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
          local.openMenuSlideId = null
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
          local.openMenuSlideId = null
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
          local.openMenuSlideId = null
          toast('Slide removed from storyboard.')
          render()
        }
        return
      }
      if (action === 'add-slide') {
        const deck = getDeck()
        const isEmpty = deck.snapshotFacts.scenario === 'empty'
        const isPlanning = deck.snapshotFacts.scenario === 'planning'
        const newSlide = {
          id: `s${Date.now().toString(36)}`,
          layout: 'closing',
          kicker: 'Custom slide',
          title: 'Additional discussion point',
          subtitle: 'Grounded in Planning pipeline evidence.',
          bullets: ['Add key takeaway or supporting observation here.'],
          capture: null,
          factKeys: [],
          evidence: isEmpty
            ? [{ label: 'Open Workshop', page: 'workshop', id: '' }]
            : isPlanning
              ? [{ label: 'Open Plan map', page: 'plan', id: '' }]
              : [{ label: `Release ${deck.snapshotFacts.release}`, page: 'evolution', id: deck.snapshotFacts.release }],
          notes: '',
          locked: false,
          hidden: false,
          manualEdit: true,
          touchesPlanRecord: false,
        }
        deck.slides.push(newSlide)
        deck.slides = allocateMinutes(deck.slides, deck.duration)
        local.selectedSlideId = newSlide.id
        render()
        return
      }
      if (action === 'ai-refine') {
        if (!ctx.state?.connected) return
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
            getDeck().snapshotFacts.scenario === 'empty'
              ? 'Add sources in Workshop before generating a full evidence deck.'
              : 'Evidence note: usability remains unknown (not yet measured) and OR-6 has no recorded run.',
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
        render(`[data-action="compare-mode"][data-mode="${local.compareMode}"]`)
        return
      }
      if (action === 'replay-step') {
        if (el.getAttribute('aria-disabled') === 'true') return
        local.replayStep = Number(el.dataset.step) || 0
        const nav = el.dataset.replayNav
        if (nav === 'next') {
          render('[data-replay-nav="next"]')
        } else if (nav === 'prev') {
          render('[data-replay-nav="prev"]')
        } else {
          render(`.pres-step-btn[data-step="${local.replayStep}"]`)
        }
        return
      }
      if (action === 'diagram-zoom') {
        local.diagramZoom = Number(el.dataset.zoom) || 1
        render(`[data-action="diagram-zoom"][data-zoom="${local.diagramZoom === 1 ? '1.25' : '1'}"]`)
        return
      }
      if (action === 'diagram-expand') {
        local.diagramExpanded = !local.diagramExpanded
        render('[data-action="diagram-expand"]')
        return
      }
      if (action === 'preview-evidence') {
        preview(el.dataset.page, el.dataset.id || '')
        return
      }
      if (action === 'propose-in-plan') {
        setFullscreen(false)
        ctx.go('plan', '')
        return
      }
      if (action === 'go-evidence') {
        setFullscreen(false)
        ctx.go(el.dataset.page, el.dataset.id || '')
        return
      }
      if (action === 'enter-present') {
        local.mode = 'present'
        local.overviewOpen = false
        local.drawer = null
        render('[data-action="nav-slide"][data-dir="1"]', '[data-action="exit-present"]')
        return
      }
      if (action === 'enter-presenter') {
        local.mode = 'presenter'
        local.overviewOpen = false
        local.drawer = null
        render('[data-action="nav-slide"][data-dir="1"]', '[data-action="exit-present"]')
        return
      }
      if (action === 'exit-present') {
        local.mode = 'studio'
        local.overviewOpen = false
        local.pointerOn = false
        local.annotateOn = false
        render('[data-action="enter-present"]')
        return
      }
      if (action === 'nav-slide') {
        stepSlide(Number(el.dataset.dir) || 0, true)
        return
      }
      if (action === 'jump-slide') {
        local.selectedSlideId = el.dataset.slideId
        local.overviewOpen = false
        render('[data-action="nav-slide"][data-dir="1"]', '[data-action="nav-slide"][data-dir="-1"]')
        return
      }
      if (action === 'toggle-overview') {
        local.overviewOpen = !local.overviewOpen
        render('[data-action="toggle-overview"]')
        return
      }
      if (action === 'toggle-pointer') {
        local.pointerOn = !local.pointerOn
        if (local.pointerOn) local.annotateOn = false
        render('[data-action="toggle-pointer"]')
        return
      }
      if (action === 'toggle-annotate') {
        local.annotateOn = !local.annotateOn
        if (local.annotateOn) local.pointerOn = false
        render('[data-action="toggle-annotate"]')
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
            countUnit: 'Each action once',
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

        const nextNum = local.versions.length + 1
        const stamp = sessionStamp(deck.createdAt, liveFacts.briefV1At, nextNum)
        const nextVer = {
          ...deck,
          id: `v${nextNum}`,
          label: `v${nextNum} · ${stamp}`,
          createdAt: stamp,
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
        render(`[data-action="brand-set"][data-key="${el.dataset.key}"][data-val="${el.dataset.val}"]`)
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
        if (local.openMenuSlideId) {
          const sid = local.openMenuSlideId
          local.openMenuSlideId = null
          render(`[data-action="toggle-slide-menu"][data-slide-id="${sid}"]`)
        } else if (local.drawer) {
          const prev = local.drawer
          local.drawer = null
          render(`[data-action="open-drawer"][data-drawer="${prev}"]`)
        } else if (local.overviewOpen) {
          local.overviewOpen = false
          render('[data-action="toggle-overview"]')
        } else if (local.mode !== 'studio') {
          local.mode = 'studio'
          local.pointerOn = false
          local.annotateOn = false
          render('[data-action="enter-present"]')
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
          rebuildDeckForConfig('')
          return
        }
      }
      // Never auto-mutate slides during active presentation; only update status pill
      const deck = getDeck()
      const drift = computeDrift(deck, liveFacts)
      const pill = root.querySelector('[data-drawer="refresh"]')
      if (pill) {
        pill.textContent = refreshBadgeText(deck, drift, liveFacts)
        pill.className = `pres-pill ${drift.length ? 'warn' : 'ok'}`
      }
    },
    { signal: ctx.signal },
  )

  render()
}
