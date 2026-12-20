const PHASES = [
  {
    index: 0,
    code: 'P1',
    title: 'One complete list',
    description: 'Derive the full action list once and open every pending item from the For-you badge.',
    outcome: 'Every action that needs the viewer is reachable from For you.',
    tasks: [1, 2],
    criteria: [
      { id: 'p1-derive', label: 'needsYou returns every pending action without a 3-item cap (#301)', auto: true, check: (d) => d },
      { id: 'p1-dialog', label: 'Badge click opens the complete grouped For-you dialog (#304)', auto: true, check: (d) => d },
      { id: 'p1-signoff', label: 'Theo confirms list and preview share one derivation (D07)', auto: false }
    ],
    superseded: [
      {
        id: 'D07-alt',
        title: 'Raise needsYou cap from 3 to 10',
        date: '18 Dec',
        by: 'Theo',
        reason: 'Rejected under D07: raising the cap to 10 still hides pending plan approvals on larger Epics.'
      }
    ]
  },
  {
    index: 1,
    code: 'P2',
    title: 'Act where it lives',
    description: 'Open each item at its object and invite a missing approver directly from the list.',
    outcome: 'Each item opens its object, and a missing approver can be invited.',
    tasks: [3, 5],
    criteria: [
      { id: 'p2-approvals', label: '"Approve the plan" opens BriefPanel at Approvals (#305)', auto: true, check: (d) => d },
      { id: 'p2-links', label: 'Confirm/reject suggested links inside For you deployed to production (#306 missing from prod)', auto: true, check: () => false },
      { id: 'p2-invite', label: 'Invite missing approver (OR-5, #313) either merged or explicitly deferred', auto: false }
    ],
    superseded: [
      {
        id: 'PR #300',
        title: 'Mark For-you items read when opened',
        date: '19 Dec',
        by: 'Kai',
        reason: 'Reverted by #310: contradicted D08. Reading an item must leave it outstanding until acted on.'
      }
    ]
  },
  {
    index: 2,
    code: 'P3',
    title: 'A number you can trust',
    description: 'Agree on the badge counting unit and verify that a second role sees only its own actions.',
    outcome: 'The badge shows the agreed unit for each role.',
    tasks: [4, 6],
    criteria: [
      { id: 'p3-u12', label: 'U12 ("What does the For-you badge count?") confirmed in Plan map', auto: true, check: (_d, s) => !!s.agreed },
      { id: 'p3-e2e', label: 'Second-role v2-team e2e recorded and passing (currently timed out on v2.7.1-rc.1)', auto: true, check: () => false },
      { id: 'p3-signoff', label: 'Lena confirms release readiness for v2.7.1-rc.1', auto: false }
    ],
    superseded: []
  }
]

const SPECS = {
  1: {
    expertise: 'Model',
    capability: 'C1 · See everything',
    points: 3,
    optional: false,
    ref: 'Extends T1.3',
    capture: 'ab-epic-board',
    captureNote: 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)',
    planId: 'D07',
    planLabel: 'Decision D07',
    featureId: 'for-you',
    evolutionId: 'v2.7.0',
    summary: 'Remove the default 3-item cap in needsYou so one rule derives both the full list and the 3-row landing preview.',
    objective: 'Ensure needsYou returns every pending action while keeping the landing preview capped at three rows.',
    scope: 'Update needs-you.ts (remove default 3-item ceiling for full queries) and keep EpicBoard preview slicing to 3.',
    files: ['packages/model/src/v2/rules/needs-you.ts', 'apps/web/src/v2/EpicBoard.tsx'],
    interfaces: ['needsYou(state, viewer, opts)'],
    criteria: [
      { id: 'c1-1', label: 'needsYou returns all pending actions when called with { max: Infinity }', auto: true, doneInDelivery: true },
      { id: 'c1-2', label: 'Landing preview still shows the first three rows from the same derivation', auto: true, doneInDelivery: true },
      { id: 'c1-3', label: 'Theo confirms list and preview share one derivation', auto: false, engOnly: true, doneInDelivery: true }
    ],
    dod: 'Merged (#301), live in production (v2.7.0), and verified on the 15-action fixture.',
    outcomeNote: 'Feature-level badge count agreement is tracked separately under U12 and OR-4.',
    codeRef: 'packages/model/src/v2/rules/needs-you.ts · L58, L136',
    whiteboardNote: 'Code fact: needs-you.ts:58 defaults max ?? 3 and slices at line 136. One derivation serves both dialog and preview (D07).'
  },
  2: {
    expertise: 'Frontend',
    capability: 'C1 · See everything',
    points: 3,
    optional: false,
    ref: 'Extends T1.3',
    capture: 'ab-epic-board',
    captureNote: 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)',
    pendingV27: true,
    planId: 'D09',
    planLabel: 'Decision D09',
    featureId: 'for-you',
    evolutionId: 'PR-304',
    summary: 'Open the complete grouped For-you dialog from the header badge instead of jumping to needs[0].',
    objective: 'Give every teammate a single grouped list (Plan review, Questions by task, Task reviews, Suggested dependencies, Changes to your work).',
    scope: 'Build ForYou.tsx grouped dialog, wire EpicBoard badge click to open it, and support keyboard and phone navigation.',
    files: ['apps/web/src/v2/ForYou.tsx', 'apps/web/src/v2/EpicBoard.tsx'],
    interfaces: ['needsYou(state, viewer, opts)', 'ForYouDialogProps'],
    criteria: [
      { id: 'c2-1', label: 'Badge click opens the grouped For-you dialog (D09)', auto: true, doneInDelivery: true },
      { id: 'c2-2', label: 'Plan review group appears ahead of task questions', auto: true, doneInDelivery: true },
      { id: 'c2-3', label: 'Keyboard Tab/Enter navigation works across all five groups', auto: false, doneInDelivery: true }
    ],
    dod: 'Merged (#304), live in production (v2.7.0), and all 15 fixture actions reachable.',
    outcomeNote: 'New v2.7.0 UI screenshot is still capture pending (run v2-team e2e).',
    codeRef: 'apps/web/src/v2/ForYou.tsx · grouped dialog',
    whiteboardNote: 'At 37a00c8, EpicBoard.tsx:128 jumped straight to needs[0]. #304 replaces that with the grouped ForYou dialog.'
  },
  3: {
    expertise: 'Frontend',
    capability: 'C2 · Act where it lives',
    points: 3,
    optional: false,
    ref: 'Extends T1.3 · T2.1',
    capture: 'ab-task-board',
    captureNote: 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)',
    planId: 'D08',
    planLabel: 'Decision D08',
    featureId: 'for-you',
    evolutionId: 'v2.7.0',
    summary: 'Open each For-you row at its target object (Brief Approvals, task card) and confirm/reject suggested links inline.',
    objective: 'Let reviewers act on every pending item without hunting across workspaces.',
    scope: 'Focus BriefPanel on Approvals (#305) and wire useLinkReview inline confirm/reject inside ForYou.tsx (#306).',
    files: ['apps/web/src/v2/BriefPanel.tsx', 'apps/web/src/v2/useLinkReview.ts', 'apps/web/src/v2/ForYou.tsx'],
    interfaces: ['ForYouDialogProps', 'LinkReviewAction'],
    criteria: [
      { id: 'c3-1', label: '"Approve the plan" opens BriefPanel directly at Approvals (#305 live)', auto: true, doneInDelivery: true },
      { id: 'c3-2', label: 'Confirm/reject suggested links inside For you deployed to production (#306 missing from prod)', auto: true, doneInDelivery: false },
      { id: 'c3-3', label: 'Reading an item leaves it in For you until acted on (D08)', auto: false, doneInDelivery: true }
    ],
    dod: 'Both #305 and #306 deployed to production and verified in Feature map.',
    outcomeNote: 'Reconciliation: #306 merged but is missing from the production v2.7.0 deploy, leaving OR-3 partly deployed.',
    codeRef: 'apps/web/src/v2/useLinkReview.ts · BriefPanel.tsx (reviewPlan)',
    whiteboardNote: 'Production v2.7.0 includes #305 and hotfix #309, but lacks #306. Confirm-link step is flagged for verification.'
  },
  4: {
    expertise: 'Model',
    capability: 'C3 · Trust the number',
    points: 5,
    optional: false,
    ref: 'New · needs U12',
    capture: '',
    captureNote: 'Capture pending · run the v2-team e2e (no v2.7.0 badge screenshot exists yet).',
    pendingV27: true,
    planId: 'count',
    planLabel: 'U12 · Badge unit',
    featureId: 'for-you',
    evolutionId: 'v2.7.0',
    summary: 'Make the For-you badge count match the agreed unit from U12 across Product and Engineering.',
    objective: 'Ensure the header badge number agrees with the For-you list total using one confirmed counting unit.',
    scope: 'Land 15-action count fixture (#311, merged in v2.7.1-rc.1) and implement the agreed counting rule once U12 is confirmed.',
    files: ['packages/model/src/v2/rules/needs-you.ts', 'apps/web/src/v2/EpicBoard.tsx'],
    interfaces: ['needsYou(state, viewer, opts)'],
    criteria: [
      { id: 'c4-1', label: '15-action count fixture with pending plan approval merged (#311 in v2.7.1-rc.1)', auto: true, doneInDelivery: true },
      { id: 'c4-2', label: 'U12 counting unit decided by Product (You) and confirmed by Engineering (Theo)', auto: true, doneInDelivery: false },
      { id: 'c4-3', label: 'Badge total matches list total for both Product and Engineering roles', auto: false, doneInDelivery: false }
    ],
    dod: 'Requires U12 confirmation in Plan map, badge rule implementation, and passing 2-role count check.',
    outcomeNote: 'PR #311 merged the count fixture ahead of U12 so it is in v2.7.1-rc.1, but OR-4 stays blocked until U12 is agreed.',
    codeRef: 'packages/model/src/v2/rules/needs-you.ts · badge count rule',
    whiteboardNote: 'Theo asked: "Does a task with three questions add one or three to your badge?" Recommended option: Each action once.'
  },
  5: {
    expertise: 'Design',
    capability: 'C2 · Act where it lives',
    points: 3,
    optional: true,
    ref: 'Extends T1.3',
    capture: 'ab-still-ok',
    captureNote: 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)',
    planId: 'C2',
    planLabel: 'Capability C2',
    featureId: 'still-ok',
    evolutionId: 'v2.7.0',
    summary: 'Allow inviting a missing approver directly from the For-you list when a dual-approval slot is unfilled.',
    objective: 'Remove the dead end when a Plan Contract or task needs an approver who has not joined the board yet.',
    scope: 'Add inline invite action in ForYou.tsx and link to peer invite flow (#313 open in review).',
    files: ['apps/web/src/v2/ForYou.tsx', 'apps/web/src/v2/BriefPanel.tsx'],
    interfaces: ['ForYouDialogProps'],
    criteria: [
      { id: 'c5-1', label: 'Task contract reviewed with Product and Engineering', auto: true, doneInDelivery: true },
      { id: 'c5-2', label: 'Inline invite control implemented (#313 in review)', auto: false, doneInDelivery: false },
      { id: 'c5-3', label: 'Keyboard and mobile 390px flows checked', auto: false, doneInDelivery: false }
    ],
    dod: 'PR #313 reviewed, merged, and verified without blocking P1 or P2 core actions.',
    outcomeNote: 'Theo’s agent suggested linking OR-5 before OR-6 so second-role checks cover the invite flow (unconfirmed).',
    codeRef: 'apps/web/src/v2/ForYou.tsx · Invite approver slot',
    whiteboardNote: 'In planning, OR-5 is "In review" for its task contract. In delivery, PR #313 is open for review.'
  },
  6: {
    expertise: 'QA',
    capability: 'C3 · Trust the number',
    points: 3,
    optional: false,
    ref: 'Feeds T6.1',
    capture: '',
    captureNote: 'Capture pending · run the v2-team e2e (second-role suite has no recorded run yet).',
    pendingV27: true,
    planId: 'C3',
    planLabel: 'Capability C3',
    featureId: 'for-you',
    evolutionId: 'v2.7.0',
    summary: 'Verify that a second peer role (Engineering) sees only its own pending actions and matching badge count.',
    objective: 'Confirm two-peer Yjs sync and per-role For-you filtering work end-to-end before shipping v2.7.1.',
    scope: 'Run v2-team e2e with Product and Engineering peers; triage the second-peer timeout on v2.7.1-rc.1.',
    files: ['tests/e2e/v2-team.spec.ts', 'apps/web/src/v2/ForYou.tsx'],
    interfaces: ['needsYou(state, viewer, opts)'],
    criteria: [
      { id: 'c6-1', label: '15-action fixture loaded with two peers (Product + Engineering)', auto: true, doneInDelivery: true },
      { id: 'c6-2', label: 'v2-team e2e passes when second peer joins (timed out on v2.7.1-rc.1)', auto: true, doneInDelivery: false },
      { id: 'c6-3', label: 'Lena signs off on second-role badge accuracy and release readiness', auto: false, doneInDelivery: false }
    ],
    dod: 'v2-team e2e passes reliably for two roles and new v2.7.0 captures are recorded.',
    outcomeNote: 'No recorded second-role run yet; staging build of v2.7.1-rc.1 failed when a second peer joined.',
    codeRef: 'tests/e2e/v2-team.spec.ts · two-peer join check',
    whiteboardNote: 'Preview stays on v2.7.0 while Lena investigates the v2-team e2e timeout on v2.7.1-rc.1.'
  }
}

const PRS = {
  301: {
    number: 301,
    title: 'needsYou returns every action; preview takes the first three',
    env: 'Production · v2.7.0',
    tone: 'green',
    author: 'Theo',
    repo: 'agent-board',
    branch: 'theo/or-1-full-needs-you',
    description: 'Removes the default 3-item ceiling for full For-you queries while keeping the 3-row landing preview on the same derivation (D07).',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: '301a9f2',
    mergedAt: '19 Dec 08:15',
    deployments: ['Preview (build/v2)', 'Production (main · v2.7.0 · 19 Dec 09:10)'],
    release: 'v2.7.0',
    tasks: [1],
    verification: { status: 'Passed', detail: '15-action fixture returns all 15 items; landing preview stays at 3.', capture: 'ab-epic-board', featureId: 'for-you' }
  },
  304: {
    number: 304,
    title: 'For you opens the complete grouped list',
    env: 'Production · v2.7.0',
    tone: 'green',
    author: 'Kai',
    repo: 'agent-board',
    branch: 'kai/or-2-for-you-dialog',
    description: 'Replaces jump-to-first-item on badge click with the grouped ForYou dialog (Plan review, Questions by task, Task reviews, Suggested dependencies, Changes to your work).',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: '304c8b1',
    mergedAt: '19 Dec 08:40',
    deployments: ['Preview (build/v2)', 'Production (main · v2.7.0 · 19 Dec 09:10)'],
    release: 'v2.7.0',
    tasks: [2],
    verification: { status: 'Capture pending', detail: 'All 15 actions reachable and keyboard Tab/Enter passing. New v2.7.0 screenshot pending v2-team e2e.', capture: '', featureId: 'for-you' }
  },
  305: {
    number: 305,
    title: 'Plan review opens the brief at its approvals',
    env: 'Production · v2.7.0',
    tone: 'green',
    author: 'Kai',
    repo: 'agent-board',
    branch: 'kai/or-3-brief-approvals-focus',
    description: 'Adds reviewPlan focus in BriefPanel so clicking "Approve the plan" inside For you lands directly on the Approvals section.',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: '305e1d4',
    mergedAt: '19 Dec 08:50',
    deployments: ['Preview (build/v2)', 'Production (main · v2.7.0 · 19 Dec 09:10)'],
    release: 'v2.7.0',
    tasks: [3],
    verification: { status: 'Passed', detail: 'Plan review row opens BriefPanel at Approvals.', capture: 'ab-task-board', featureId: 'for-you' }
  },
  306: {
    number: 306,
    title: 'Confirm or reject suggested links inside For you',
    env: 'Missing from prod',
    tone: 'red',
    author: 'Kai',
    repo: 'agent-board',
    branch: 'kai/or-3-inline-link-review',
    description: 'Wires useLinkReview inside ForYou.tsx so reviewers can confirm or reject agent-proposed dependency links without leaving the list.',
    review: 'Approved (2/2)',
    ci: 'Passed',
    commit: '306b4e9',
    mergedAt: '19 Dec 09:05',
    deployments: ['Merged to build/v2 · Missing from production v2.7.0 (Planned · 22 Dec)'],
    release: '',
    tasks: [3],
    verification: {
      status: 'Needs verification in production',
      failed: true,
      detail: 'Reconciliation mismatch: #306 merged on build/v2 but was omitted from the production v2.7.0 deploy (while hotfix #309 shipped). OR-3 remains partly deployed.',
      capture: '',
      featureId: 'for-you'
    }
  },
  311: {
    number: 311,
    title: 'OR-4 count fixture (more than 3 items plus a pending plan approval)',
    env: 'In v2.7.1-rc.1',
    tone: 'amber',
    author: 'Theo',
    repo: 'agent-board',
    branch: 'theo/or-4-count-fixture',
    description: 'Adds the 15-action fixture with a pending plan approval ahead of the U12 counting-unit decision. Does NOT change the badge counting rule yet.',
    review: 'Approved (1/1)',
    ci: 'Passed (rc staging e2e timed out)',
    commit: '311f7c0',
    mergedAt: '19 Dec 10:05',
    deployments: ['Candidate v2.7.1-rc.1 (Planned · 22 Dec) · Staging e2e failed 19 Dec 10:20'],
    release: 'v2.7.1-rc.1',
    tasks: [4, 6],
    verification: {
      status: 'Partial · Blocked by U12',
      failed: true,
      detail: 'Fixture merged in v2.7.1-rc.1, but badge count rule waits on U12 and staging v2-team e2e timed out when a second peer joined (OR-6).',
      capture: '',
      featureId: 'for-you'
    }
  },
  313: {
    number: 313,
    title: 'Invite a missing approver',
    env: 'Open · in review',
    tone: 'purple',
    author: 'Ines',
    repo: 'agent-board',
    branch: 'ines/or-5-invite-approver',
    description: 'Adds an inline invite action in ForYou.tsx when a required Product or Engineering approval slot has no assigned peer.',
    review: 'Review requested (Theo, Kai)',
    ci: 'Passed',
    commit: 'open PR',
    mergedAt: 'Not merged',
    deployments: ['Preview only'],
    release: '',
    tasks: [5],
    verification: { status: 'Awaiting review', detail: 'UI and keyboard checks pass in preview; awaiting code review.', capture: 'ab-still-ok', featureId: 'still-ok' }
  }
}

const TABS = ['Overview', 'Whiteboard', 'Execution', 'Delivery', 'History']
const FILTERS = ['All', 'Ready to start', 'In progress', 'Blocked', 'Review', 'Done', 'Mine']
const STRATEGIES = [
  { id: 'Isolated worktrees', label: 'Isolated worktrees (Recommended)', note: 'Separate working copy and branch per task; prevents local file clobbering while keeping parallel speed.' },
  { id: 'Parallel branches', label: 'Parallel on separate branches', note: 'Independent branches; resolve shared-file merges during PR review.' },
  { id: 'Sequence tasks', label: 'Sequence overlapping tasks', note: 'Run the second task after the first merges its shared interface changes.' },
  { id: 'Add prerequisite', label: 'Add shared interface prerequisite', note: 'Extract shared needs-you.ts contract changes first, then fan out in parallel.' }
]
const TONES = {
  'Ready to start': 'green',
  'Live in production': 'green',
  Done: 'green',
  'Partly deployed': 'amber',
  'Blocked by U12': 'red',
  'Waiting on OR-1': 'amber',
  'Waiting on OR-2': 'amber',
  'Waiting on OR-4': 'amber',
  'Waiting on OR-3 and OR-4': 'amber',
  Blocked: 'red',
  'In review': 'purple',
  Review: 'purple',
  'In progress': 'blue',
  'In progress · prep only, final check waits on OR-3/OR-4': 'blue',
  Deferred: 'muted',
  'Not proposed': 'muted'
}

export function mount(root, ctx) {
  const { state: s, local, signal, esc: e, icon } = ctx
  const delivered = s.scenario === 'delivery'
  const l = local[s.scenario] ??= {
    selected: [],
    filter: 'All',
    fields: {},
    more: false,
    delivery: false,
    panel: null,
    taken: {},
    following: { 2: true, 4: true },
    runs: {},
    pendingDelegation: null,
    strategy: 'Isolated worktrees',
    positions: {},
    tabs: {},
    checks: {},
    deferred: {},
    phaseConfirmed: {},
    phaseCriteria: {},
    pins: delivered ? {
      2: [{ id: 'pin-2-1', x: 64, y: 38, author: 'Kai · Engineering', text: 'Does clicking the badge still preserve keyboard focus when returning from a task?', reply: 'Theo’s agent: Yes — ForYou.tsx restores focus to the badge button on Escape and opens the target object on Enter.' }],
      3: [{ id: 'pin-3-1', x: 56, y: 44, author: 'Kai · Engineering', text: 'Why is OR-3 marked Partly deployed if #305 and #306 are both merged?', reply: 'Theo’s agent: #305 shipped in production v2.7.0, but #306 (inline link confirm/reject) is missing from the production deploy.' }],
      4: [{ id: 'pin-4-1', x: 58, y: 42, author: 'Theo · Engineering', text: 'Does a task with three questions add one or three to your badge?', reply: 'Theo’s agent: Open under U12. Theo’s agent recommends "Each action once"; Product has not decided. PR #311 only merged the 15-action fixture.' }],
      6: [{ id: 'pin-6-1', x: 62, y: 46, author: 'Lena · QA and release', text: 'Why did v2.7.1-rc.1 fail on staging?', reply: 'Theo’s agent: The v2-team e2e timed out when a second peer joined. Preview stays on v2.7.0 while OR-6 investigates.' }]
    } : {
      4: [{ id: 'pin-4-1', x: 58, y: 42, author: 'Theo · Engineering', text: 'Does a task with three questions add one or three to your badge?', reply: 'Theo’s agent: Open under U12. Theo’s agent recommends "Each action once"; Product has not decided.' }]
    },
    notes: delivered ? {
      2: [{ author: 'Kai · Engineering', time: '19 Dec', text: 'PR #304 is live in v2.7.0. All 15 actions on the fixture are reachable from For you.' }],
      3: [{ author: 'Kai · Engineering', time: '19 Dec', text: '#305 is live in v2.7.0; #306 merged on build/v2 but is missing from production deploy.' }],
      4: [{ author: 'Theo · Engineering', time: '19 Dec', text: 'Merged #311 (15-action count fixture) into v2.7.1-rc.1. Still waiting on U12 agreement before wiring the badge unit.' }],
      5: [{ author: 'Ines · Product design', time: '19 Dec', text: 'PR #313 is open in review. Theo’s agent suggested linking OR-5 before OR-6.' }],
      6: [{ author: 'Lena · QA and release', time: '19 Dec', text: 'No recorded second-role run yet; v2-team e2e timed out on v2.7.1-rc.1 when a second peer joined.' }]
    } : {
      1: [{ author: 'Theo · Engineering', time: '18 Dec', text: 'D07 agreed (Theo · Engineering + You · Product). Ready to start OR-1 once committed.' }],
      4: [{ author: 'Theo · Engineering', time: '18 Dec', text: 'Waiting on U12 decision before wiring the badge counting unit.' }]
    },
    history: delivered ? [
      { task: 0, time: '18 Dec', actor: 'Theo · Engineering + You · Product', text: 'Agreed Decision D07: one rule derives the list and the preview.' },
      { task: 1, time: '19 Dec', actor: 'Theo · Engineering', text: 'PR #301 merged into v2.7.0 — needsYou returns every action; preview takes the first three.' },
      { task: 2, time: '19 Dec', actor: 'Kai · Engineering', text: 'PR #304 merged into v2.7.0 — For you opens the complete grouped list.' },
      { task: 3, time: '19 Dec', actor: 'Kai · Engineering', text: 'PR #305 shipped in v2.7.0; PR #306 merged but missing from production deploy (Partly deployed).' },
      { task: 3, time: '19 Dec', actor: 'Kai · Engineering', text: 'PR #300 ("mark read on open") reverted by #310 to preserve D08.' },
      { task: 4, time: '19 Dec', actor: 'Theo · Engineering', text: 'PR #311 (count fixture) merged into v2.7.1-rc.1 ahead of U12 decision.' },
      { task: 5, time: '19 Dec', actor: 'Ines · Product design', text: 'PR #313 opened in review for inviting a missing approver.' },
      { task: 6, time: '19 Dec', actor: 'Lena · QA and release', text: 'Staging v2.7.1-rc.1 failed: v2-team e2e timed out on second-peer join.' }
    ] : [
      { task: 0, time: '18 Dec', actor: 'Theo · Engineering + You · Product', text: 'Agreed Decision D07: one rule derives the list and the preview.' },
      { task: 0, time: '18 Dec', actor: 'Ines · Product design + Kai · Engineering', text: 'Agreed Decision D09: the badge opens the full list.' },
      { task: 0, time: '18 Dec', actor: 'You · Product lead', text: 'Agreed Decision D08: reading an item leaves it outstanding.' }
    ],
    drafts: {},
    pinMode: false,
    mobileFilters: false,
    wbTransform: {},
    selectedPin: {},
    transform: ''
  }

  const $ = (q) => root.querySelector(q)
  const $$ = (q) => Array.from(root.querySelectorAll(q))
  const ids = PHASES.flatMap((p) => p.tasks)
  const task = (n) => s.tasks.find((t) => t.id === 'OR-' + n) || { id: 'OR-' + n, title: 'Task OR-' + n, owner: 'Team', prs: [] }
  const phaseOf = (n) => PHASES.findIndex((p) => p.tasks.includes(n))
  const viewer = () => s.viewer || 'You'
  const roleOf = (name) => (s.people || []).find((p) => p.name === name)?.role || ({ You: 'Product lead', Theo: 'Engineering', Kai: 'Engineering', Ines: 'Product design', Lena: 'QA and release' }[name] || 'Team')
  const actorLabel = (name = viewer()) => `${name} · ${roleOf(name)}`
  const isEngineering = () => roleOf(viewer()) === 'Engineering'
  const owner = (n) => l.taken[n] || task(n).owner
  const isMine = (n) => owner(n) === viewer()
  const canActAsOwnerOrEng = (n) => isMine(n) || isEngineering()
  const planLink = () => s.planLink ?? { state: '' }
  const committedList = () => s.committed ?? (delivered ? ids : [])
  const isCommitted = (n) => delivered || committedList().includes(n)
  const takeControl = (n, inWorkspace = false) => {
    if (isMine(n)) {
      if (l.taken[n] === viewer()) return btn('take:' + n, 'Assigned to you ✓', '', 'title="Click to return to original owner"')
      return `<span class="tm-assigned-badge">Assigned to you</span>`
    }
    const st = status(n)
    if (!isEngineering() || inWorkspace || !depsMet(n) || st.startsWith('Blocked') || st.startsWith('Waiting')) {
      return btn('ask-owner:' + n, 'Ask ' + e(owner(n)), 'quiet')
    }
    return btn('take:' + n, 'Take task')
  }
  const activeFilterCount = () => (l.filter !== 'All' ? 1 : 0) + Object.values(l.fields).filter(Boolean).length
  const u12Unit = () => s.expiry || s.question?.recommended || 'Each action once'
  const u12AgreedText = () => `Agreed: ${u12Unit()} (You + Theo)`
  const specRef = (n) => (n === 4 && s.agreed ? `Uses U12: ${u12Unit()}` : SPECS[n].ref)
  const specDod = (n) => (n === 4 && s.agreed ? `Implement agreed badge unit (${u12Unit()}) and pass 2-role count check.` : SPECS[n].dod)
  const specOutcomeNote = (n) => {
    if (n === 4 && s.agreed) return delivered ? `${u12AgreedText()}. PR #311 count fixture is in v2.7.1-rc.1; ready to wire the badge counting rule.` : `${u12AgreedText()}. Ready to wire once OR-1 is done.`
    if (!delivered) return 'Planning stage: nothing deployed yet. Criteria are satisfied once PRs and verification evidence land.'
    return SPECS[n].outcomeNote
  }
  const specWhiteboardNote = (n) => (n === 4 && s.agreed ? `${u12AgreedText()}. Wire the confirmed unit on top of the 15-action fixture.` : SPECS[n].whiteboardNote)
  const allCriteriaMet = (n) => checksFor(n).every((c) => c.done)
  const isDone = (n) => delivered && allCriteriaMet(n)
  const depsMet = (n) => edges().filter((ed) => ed.to === n && !ed.suggested).every((ed) => ed.ok)
  const actionableTasks = () => ids.filter((n) => !l.deferred[n] && !isDone(n) && depsMet(n) && ['Ready to start', 'In progress', 'Partly deployed', 'In review'].includes(status(n)))
  const offlineTitle = 'Connect your agent to use this'
  const offlineBanner = () => !s.connected
    ? `<div class="ux-offline">${icon('agent')}<span><strong>Agent offline · manual work available</strong> — Connect your agent to delegate or ask for investigation.</span>${btn('connect-agent', 'Connect agent', 'primary')}</div>`
    : ''

  const prsFor = (n) => {
    if (!delivered) return []
    if (n === 6) return [311]
    return task(n).prs
  }

  const status = (n) => {
    if (l.deferred[n]) return 'Deferred'
    const run = l.runs[n]
    if (run?.state === 'Accepted' || run?.state === 'Proposed') return 'In review'
    if (run?.state === 'Working') return 'In progress'

    if (delivered) {
      if (isDone(n)) return 'Live in production'
      if (n === 3) return 'Partly deployed'
      if (n === 4) return s.agreed ? 'Ready to start' : 'Blocked by U12'
      if (n === 5) return 'In review'
      if (n === 6) return 'In progress · prep only, final check waits on OR-3/OR-4'
    } else {
      if (n === 1) return 'Ready to start'
      if (n === 2) return isDone(1) ? 'Ready to start' : 'Waiting on OR-1'
      if (n === 3) return isDone(2) ? 'Ready to start' : 'Waiting on OR-2'
      if (n === 4) return !s.agreed ? 'Blocked by U12' : (isDone(1) ? 'Ready to start' : 'Waiting on OR-1')
      if (n === 5) return 'In review'
      if (n === 6) return isDone(3) && isDone(4) && s.agreed ? 'Ready to start' : 'Waiting on OR-3 and OR-4'
    }
    return 'Ready to start'
  }

  const filterBucket = (st) => {
    if (st === 'Live in production' || st === 'Done') return 'Done'
    if (st === 'In review' || st === 'Review') return 'Review'
    if (st.startsWith('In progress') || st === 'Partly deployed') return 'In progress'
    if (st === 'Ready to start') return 'Ready to start'
    if (st.startsWith('Blocked') || st.startsWith('Waiting')) return 'Blocked'
    return st
  }

  const condition = (n) => {
    if (l.deferred[n]) return 'Deferred to next release'
    if (n === 1) return delivered ? 'Live in v2.7.0 (#301 · D07 agreed 18 Dec)' : 'D07 agreed (18 Dec · Theo + You) · Ready to start'
    if (n === 2) return delivered ? 'Live in v2.7.0 (#304 · 15/15 reachable)' : (isDone(1) ? 'OR-1 done · Ready in P1' : 'Waiting on OR-1')
    if (n === 3) return delivered ? 'Partly deployed (#305 live · #306 missing from prod)' : (isDone(2) ? 'OR-2 done · Ready in P2' : 'Waiting on OR-2')
    if (n === 4) {
      if (!s.agreed) return delivered ? 'Blocked by U12 (#311 fixture in rc only)' : 'Blocked by U12 (Plan map · badge unit)'
      return isDone(1) ? `${u12AgreedText()} · Ready to wire badge` : `${u12AgreedText()} · Waiting on OR-1`
    }
    if (n === 5) return delivered ? 'PR #313 open in review · Optional in P2' : 'Task contract in review (no PR yet)'
    if (n === 6) return delivered
      ? `Prep only — final check waits on OR-3 (#306 missing from prod) & OR-4 (${s.agreed ? 'not yet live' : 'blocked by U12'}) · v2-team e2e timed out on rc.1`
      : 'Waiting on OR-3 and OR-4'
    return ''
  }

  const tag = (st) => `<span class="tm-tag" style="--tone:var(--${TONES[st] || 'muted'})">${e(st)}</span>`
  const btn = (action, label, cls = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="${action}" ${extra}>${label}</button>`
  const goBtn = (page, id, label) => btn(`go:${page}:${id}`, e(label), 'quiet')
  const prSummary = (n) => {
    const list = prsFor(n)
    if (!list.length) return delivered ? 'No PR yet' : 'Planning · no PRs yet'
    return list.map((k) => `#${k} ${PRS[k].env}`).join(' · ')
  }

  const checksFor = (n) => {
    return SPECS[n].criteria.map((c) => {
      let done = !!l.checks[c.id]
      if (c.id === 'c4-2') done = !!s.agreed
      else if (delivered && c.doneInDelivery && l.checks[c.id] === undefined) done = true
      return { ...c, done }
    })
  }

  const fieldsOf = (n) => [SPECS[n].expertise, owner(n), PHASES[phaseOf(n)].title, SPECS[n].capability]
  const matches = (n) => {
    const bucket = filterBucket(status(n))
    const filterOk =
      l.filter === 'All' ||
      l.filter === bucket ||
      (l.filter === 'Mine' && isMine(n))
    const fieldsOk = fieldsOf(n).every((val, i) => !l.fields[i] || l.fields[i] === val)
    return filterOk && fieldsOk
  }

  const addHistory = (taskNum, actor, text) => {
    l.history.unshift({ task: taskNum, time: s.dates?.now || '19 Dec 10:42', actor, text })
  }

  const edges = () => {
    const or1Done = isDone(1)
    const or2Done = isDone(2)
    const or3Done = isDone(3)
    const or4Done = isDone(4)
    const pl = planLink().state
    const list = [
      { from: 1, to: 2, label: or1Done ? 'OR-1 done ✓' : 'OR-1 waiting', ok: or1Done, kind: 'auto' },
      {
        from: 1,
        to: 4,
        label: or1Done ? 'OR-1 done ✓' : 'OR-1 waiting',
        pills: [
          { text: or1Done ? '✓ OR-1 done' : 'OR-1 waiting', tone: or1Done ? 'green' : 'amber' },
          { text: s.agreed ? '✓ U12 agreed' : 'U12 waiting', tone: s.agreed ? 'green' : 'amber' }
        ],
        ok: or1Done && !!s.agreed,
        kind: 'human'
      },
      { from: 2, to: 3, label: or2Done ? 'OR-2 done ✓' : 'OR-2 waiting', ok: or2Done, kind: 'auto' },
      { from: 2, to: 5, label: or2Done ? 'OR-2 done ✓' : 'OR-2 waiting', ok: or2Done, kind: 'auto' },
      { from: 3, to: 6, label: or3Done ? 'OR-3 live ✓' : (delivered ? 'OR-3 partial' : 'OR-3 waiting'), ok: or3Done, kind: 'auto', partial: delivered && !or3Done },
      { from: 4, to: 6, label: or4Done ? 'OR-4 live ✓' : 'OR-4 waiting', ok: !!s.agreed && or4Done, kind: 'human' }
    ]
    if (pl !== 'rejected') {
      list.push({
        from: 5,
        to: 6,
        label: pl === 'confirmed' ? (isDone(5) ? 'OR-5 done ✓' : 'OR-5 waiting') : 'Suggested · invite ?',
        ok: pl === 'confirmed' && isDone(5),
        suggested: pl !== 'confirmed',
        kind: 'suggested'
      })
    }
    return list
  }

  const prerequisitesFor = (n) => {
    const taskStatusChip = (id) => {
      if (isDone(id)) return { text: `✓ OR-${id} done${delivered ? ' (live)' : ''}`, tone: 'green' }
      const st = status(id)
      if (st === 'Partly deployed') return { text: `OR-${id} partly deployed`, tone: 'amber' }
      if (st.startsWith('Blocked')) return { text: `OR-${id} blocked`, tone: 'red' }
      return { text: `OR-${id} ${st.toLowerCase()}`, tone: 'amber' }
    }
    const items = []
    for (const ed of edges().filter((edge) => edge.to === n)) {
      if (ed.suggested) {
        items.push({ act: 'open:' + ed.from, label: `OR-${ed.from} · ${task(ed.from).title}`, text: 'Suggested · invite flow', tone: 'purple' })
      } else {
        const chip = taskStatusChip(ed.from)
        items.push({ act: 'open:' + ed.from, label: `OR-${ed.from} · ${task(ed.from).title}`, ...chip })
      }
    }
    if (n === 1 || n === 2 || n === 4) {
      items.push({ act: 'go:plan:D07', label: 'Decision D07 · Single derivation', text: '✓ D07 agreed (18 Dec)', tone: 'green' })
    }
    if (n === 4 || n === 6) {
      items.push({ act: 'go:plan:count', label: 'U12 · For-you badge counting unit', text: s.agreed ? `✓ U12 agreed (${u12Unit()})` : 'U12 waiting on decision', tone: s.agreed ? 'green' : 'amber' })
    }
    return items
  }

  const unlocksCount = (n) => edges().filter((ed) => ed.from === n && !ed.suggested).length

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
          note: file.endsWith('needs-you.ts')
            ? 'File overlap alone does not establish a conflict: OR-1 removes the max cap while OR-4 changes the badge counting unit.'
            : 'Both tasks edit the same UI component; isolate worktrees to avoid merge churn.'
        })
      }
    }
    for (const [iface, list] of ifaceMap.entries()) {
      if (list.length > 1) {
        overlaps.push({
          kind: 'Shared interface',
          target: iface,
          tasks: list,
          note: 'Keep the needsYou / ForYouDialog signature stable across parallel branches.'
        })
      }
    }
    if (!overlaps.length && selectedIds.length === 1) {
      const n = selectedIds[0]
      if (n === 3 || n === 4 || n === 6) {
        overlaps.push({
          kind: 'Active branch overlap',
          target: 'apps/web/src/v2/ForYou.tsx (#304 / #313)',
          tasks: [n],
          note: 'Touches the same ForYou workspace module recently updated in #304; rebase on latest build/v2 in an isolated worktree.'
        })
      }
    }
    return overlaps
  }

  const normalizedId = (ctx.id || '').toUpperCase()
  const current = ids.find((n) => 'OR-' + n === normalizedId)

  let canvas = null
  let wbCanvas = null
  let wbObserver = null
  let wbWorldEl = null
  let observer = null
  let board = null
  let drag = null

  const cleanupCanvas = () => {
    if (observer) { observer.disconnect(); observer = null }
    if (canvas) { canvas.destroy(); canvas = null }
  }
  const cleanupWbCanvas = () => {
    if (current && wbWorldEl && wbWorldEl.style.transform) l.wbTransform[current] = wbWorldEl.style.transform
    if (wbObserver) { wbObserver.disconnect(); wbObserver = null }
    wbWorldEl = null
    if (wbCanvas) { wbCanvas.destroy(); wbCanvas = null }
  }
  signal.addEventListener('abort', () => {
    if (board && canvas) l.transform = board.style.transform
    cleanupCanvas()
    cleanupWbCanvas()
  }, { once: true })

  // Empty scenario guard: never show Delivery/Planning case items in empty scenario
  if (s.scenario === 'empty') {
    const hasPub = s.published > 0
    root.innerHTML = `
      <div class="tm-empty">
        <p class="eyebrow">Agent Board · New board</p>
        <h1>${hasPub ? 'No tasks proposed yet' : 'Tasks not proposed yet'}</h1>
        <p class="muted">${hasPub
          ? `Brief v${s.published} is published. Confirm your first Plan map branches to propose parallel tasks for your idea.`
          : 'Start from an idea or your own sources. Publish a brief and confirm the first Plan map branches to propose parallel tasks.'}</p>
        <div class="tm-row">
          ${btn('go:workshop:', 'Collect sources in Workshop', hasPub ? '' : 'primary')}
          ${s.briefVersion ? btn('go:brief:v' + s.briefVersion, 'Review Brief v' + s.briefVersion) : ''}
          ${btn('go:plan:', 'Open Plan map', hasPub ? 'primary' : 'quiet')}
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
    const actionableCount = actionableTasks().length
    const fCount = activeFilterCount()
    root.innerHTML = `
      <div class="tm-shell ${l.mobileFilters ? 'tm-filters-open' : ''}">
        <header class="tm-head">
          <div class="tm-head-top">
            <div class="tm-head-title">
              <span class="eyebrow">Agent Board · Planning pipeline · ${e(s.scenario)}</span>
              <h1>Task map</h1>
            </div>
            <div class="tm-row tm-head-actions">
              ${!delivered ? '<span class="tm-chip" style="--tone:var(--green)" title="Decision D07 agreed 18 Dec by Theo · Engineering and You · Product">✓ D07 agreed (18 Dec)</span>' : ''}
              ${btn('panel:ready', `Parallel work${actionableCount ? ` (${actionableCount})` : ''}`, delivered && s.connected ? 'primary' : '')}
              ${btn('panel:phase:0', 'Phase outcomes')}
              ${btn('view', l.delivery ? 'Map view' : 'Delivery view', '', `aria-pressed="${!!l.delivery}"`)}
              ${btn('mobile-filters', `Filters${fCount ? ` (${fCount})` : ''}`, 'tm-mobile-filter-toggle', `aria-pressed="${!!l.mobileFilters}"`)}
            </div>
          </div>
          ${offlineBanner()}
          <div class="tm-filter-bar">
            <div class="tm-row tm-filters" role="group" aria-label="Status filters">
              ${FILTERS.map((f) => btn('filter:' + f, e(f), 'quiet tm-pill', `aria-pressed="${l.filter === f}"`)).join('')}
            </div>
            <div class="tm-row">
              ${!planLink().state ? `<span class="tm-agent-pill">1 suggested link: OR-5 → OR-6</span>${isEngineering() ? btn('confirm-link', 'Confirm link', 'quiet') + btn('reject-link', 'Reject', 'quiet') : btn('ask-eng:link', 'Ask Theo (Engineering)', 'quiet')}` : ''}
              ${btn('more', l.more ? 'Hide filters' : 'Filters +', 'quiet', `aria-pressed="${!!l.more}"`)}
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
            <div class="tm-filter-empty" hidden aria-live="polite"></div>
            <div class="tm-world">
              ${PHASES.map((p, i) => `
                <section class="tm-phase" data-phase="${i}" style="left:${i * 454 + 16}px">
                  <button type="button" class="tm-phase-head" data-node data-act="panel:phase:${i}">
                    <div class="tm-row tm-between">
                      <span class="eyebrow">${p.code}${l.phaseConfirmed[i] ? ' · Confirmed' : ''}</span>
                      <span class="tm-phase-cta">Outcomes ${icon('right')}</span>
                    </div>
                    <strong>${e(p.title)}</strong>
                    <span class="tm-phase-desc">${e(p.description)}</span>
                  </button>
                  ${p.tasks.map((n) => `<article class="tm-card" role="region" aria-label="OR-${n}: ${e(task(n).title)}" data-node data-task="${n}" tabindex="0"></article>`).join('')}
                </section>`).join('')}
              <svg class="tm-links" width="1260" height="820" aria-hidden="true"></svg>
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
      canvas = ctx.canvas(viewport, board, { width: 1260, height: 820, fit: true })
      if (l.transform) {
        board.style.transform = l.transform
      } else if (canvas.scale < 0.8) {
        canvas.zoomBy(0.8 / canvas.scale)
      }
      observer = new MutationObserver(adaptCards)
      observer.observe(board, { attributes: true, attributeFilter: ['style'] })
      adaptCards()
    }
    if (l.panel) openPanel(l.panel)
  }

  function adaptCards() {
    if (!board) return
    const scale = board.getBoundingClientRect().width / 1260
    const wasSmall = board.classList.contains('tm-small')
    const wasLarge = board.classList.contains('tm-large')
    const isSmall = scale < 0.72
    const isLarge = scale > 1.12
    board.classList.toggle('tm-small', isSmall)
    board.classList.toggle('tm-large', isLarge)
    if (wasSmall !== isSmall || wasLarge !== isLarge) renderLinks()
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
          <strong class="tm-id">OR-${n}</strong>
          ${tag(st)}
          ${!isCommitted(n) ? '<span class="tm-proposed-chip">Proposed · not committed</span>' : ''}
          ${spec.optional ? '<span class="tm-opt">Optional</span>' : ''}
        </div>
        ${btn('toggle:' + n, icon(picked ? 'check' : 'plus'), 'quiet tm-pick-btn', `aria-label="Select OR-${n}" aria-pressed="${picked}" title="Toggle selection"`)}
      </div>
      <button type="button" class="tm-card-title" data-act="select:${n}">${e(task(n).title)}</button>
      <div class="tm-card-cond ${st.startsWith('Blocked') ? 'is-blocked' : ''}">${e(condition(n))}</div>
      <div class="tm-card-normal">
        <div class="tm-meta-row">
          <span>${e(owner(n))} · ${e(specRef(n))}</span>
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
        <span class="tm-hint">Double-click to open</span>
        ${btn('open:' + n, 'Open', 'quiet tm-open-inline')}
      </div>`
  }

  function refreshMap() {
    if (!board) return
    for (const n of ids) {
      const el = $(`[data-task="${n}"]`)
      if (!el) continue
      el.innerHTML = cardMarkup(n)
      el.setAttribute('aria-label', `OR-${n}: ${task(n).title}, ${status(n)}`)
      const defaultTop = n === PHASES[phaseOf(n)].tasks[0] ? 124 : 448
      el.style.top = (l.positions[n]?.y ?? defaultTop) + 'px'
      el.style.left = (l.positions[n]?.x ?? 14) + 'px'
    }
    const readyBtn = $('[data-act="panel:ready"]')
    if (readyBtn) {
      const actionableCount = actionableTasks().length
      readyBtn.textContent = `Parallel work${actionableCount ? ` (${actionableCount})` : ''}`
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
    const defaultTop = n === PHASES[pIdx].tasks[0] ? 124 : 448
    const el = $(`[data-task="${n}"]`)
    const phaseTop = 48
    const x = pIdx * 454 + 16 + (l.positions[n]?.x ?? 14)
    const y = phaseTop + (l.positions[n]?.y ?? defaultTop)
    const h = el && el.offsetHeight ? el.offsetHeight : (board?.classList.contains('tm-small') ? 116 : board?.classList.contains('tm-large') ? 268 : 210)
    return { x, y, w: 292, h }
  }

  function renderLinks() {
    const svg = $('.tm-links')
    if (!svg) return
    const usedByGutter = new Map()
    const placeInGutter = (key, rawY) => {
      const list = usedByGutter.get(key) || []
      let y = rawY
      while (list.some((prev) => Math.abs(prev - y) < 28)) y += 28
      list.push(y)
      usedByGutter.set(key, list)
      return y
    }

    svg.innerHTML = edges().map((ed) => {
      const a = cardCenter(ed.from)
      const b = cardCenter(ed.to)
      const pFrom = phaseOf(ed.from)
      const pTo = phaseOf(ed.to)
      const tone = ed.suggested ? 'purple' : ed.ok ? 'green' : ed.partial ? 'blue' : 'amber'
      const badge = ed.label
      const bw = Math.min(126, Math.max(84, Math.round(badge.length * 6.1 + 16)))
      let d, lx, ly

      if (pFrom === pTo) {
        const sx = a.x + a.w / 2
        const sy = a.y + a.h
        const ex = b.x + b.w / 2
        const ey = b.y
        const midY = (sy + ey) / 2
        d = `M${sx} ${sy} V${midY} H${ex} V${ey}`
        lx = (sx + ex) / 2
        ly = placeInGutter('v-' + pFrom, midY)
      } else if (Math.abs(pTo - pFrom) > 1) {
        // Route cross-phase skip edges through the clear top lane above the phase containers
        const sx = a.x + a.w
        const sy = a.y + 38
        const ex = b.x
        const ey = b.y + 38
        const gStart = pFrom * 454 + 362
        const gEnd = pTo * 454 - 10
        const laneY = placeInGutter('top', 22)
        d = `M${sx} ${sy} H${gStart} V${laneY} H${gEnd} V${ey} H${ex}`
        lx = (gStart + gEnd) / 2
        ly = laneY
      } else {
        // Route adjacent-phase edges cleanly through the 134px inter-phase gutter
        const gutterIdx = Math.min(pFrom, pTo)
        const gutterCenter = gutterIdx * 454 + 403
        const aRow = PHASES[pFrom].tasks.indexOf(ed.from)
        const bRow = PHASES[pTo].tasks.indexOf(ed.to)
        const sy = a.y + Math.round(a.h * (aRow === bRow ? 0.65 : aRow < bRow ? 0.55 : 0.35))
        const ey = b.y + Math.round(b.h * (aRow === bRow ? 0.65 : aRow < bRow ? 0.35 : 0.5))
        const sx = a.x + a.w
        const ex = b.x
        const trunkX = gutterCenter + (aRow === bRow ? 0 : (aRow < bRow ? -10 : 10))
        d = `M${sx} ${sy} H${trunkX} V${ey} H${ex}`
        lx = gutterCenter
        const targetY = aRow === bRow ? (sy + ey) / 2 : (aRow < bRow ? sy + (ey - sy) * 0.42 : ey + (sy - ey) * 0.35)
        ly = placeInGutter('g-' + gutterIdx, Math.round(targetY))
      }

      const pillSvg = ed.pills
        ? (() => {
            const widths = ed.pills.map((p) => Math.max(88, Math.round(p.text.length * 6.3 + 18)))
            const totalW = widths.reduce((sum, w) => sum + w, 0) + 8 * (widths.length - 1)
            let curX = lx - totalW / 2
            return ed.pills.map((p, idx) => {
              const w = widths[idx]
              const cx = curX + w / 2
              curX += w + 8
              return `<rect x="${cx - w / 2}" y="${ly - 11}" width="${w}" height="22" rx="6" fill="#fff" stroke="var(--${p.tone})" stroke-width="1.2" /><text x="${cx}" y="${ly + 3.5}" text-anchor="middle" fill="var(--${p.tone})" font-size="10.5" font-weight="600">${e(p.text)}</text>`
            }).join('')
          })()
        : `<rect x="${lx - bw / 2}" y="${ly - 11}" width="${bw}" height="22" rx="6" fill="#fff" stroke="currentColor" stroke-width="1.2" /><text x="${lx}" y="${ly + 3.5}" text-anchor="middle" fill="currentColor" font-size="10.5" font-weight="600">${e(badge)}</text>`

      return `
        <g data-edge="${ed.from} ${ed.to}" style="color:var(--${tone})">
          <path d="${d}" fill="none" stroke="currentColor" stroke-width="2" ${ed.suggested ? 'stroke-dasharray="5 4"' : ''} />
          ${pillSvg}
        </g>`
    }).join('')
  }

  function applyFiltersAndSelection() {
    $$('[data-act^="filter:"]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.act === 'filter:' + l.filter))
    })
    const matchingIds = ids.filter(matches)
    const emptyFilter = matchingIds.length === 0
    const filterNotice = $('.tm-filter-empty')
    if (filterNotice) {
      filterNotice.hidden = !emptyFilter
      if (emptyFilter) {
        const msg = l.filter === 'Blocked'
          ? 'Nothing blocked — all tasks have their prerequisites met.'
          : l.filter === 'Mine'
            ? `No tasks assigned to ${viewer()} yet — use Take task on any card or in Parallel work to claim one.`
            : `No tasks match “${l.filter}”.`
        filterNotice.innerHTML = `<span>${e(msg)}</span>${btn('reset', 'Show all', 'quiet')}`
      }
    }
    const related = new Set(l.selected)
    $$('[data-edge]').forEach((el) => {
      const [a, b] = el.dataset.edge.split(' ').map(Number)
      const connected = l.selected.includes(a) || l.selected.includes(b)
      if (connected) { related.add(a); related.add(b) }
      el.style.opacity = l.selected.length && !connected ? '0.45' : '1'
    })
    for (const n of ids) {
      const el = $(`[data-task="${n}"]`)
      if (!el) continue
      const isMatch = matches(n)
      const isPicked = l.selected.includes(n)
      const dimByFilter = !emptyFilter && !isMatch
      const dimBySelection = l.selected.length > 0 && !related.has(n)
      const hiddenByFilter = !isPicked && dimByFilter
      el.classList.toggle('tm-fade', hiddenByFilter || (!isPicked && dimBySelection))
      el.classList.toggle('tm-picked', isPicked)
      if (hiddenByFilter) {
        el.setAttribute('aria-hidden', 'true')
        el.tabIndex = -1
      } else {
        el.removeAttribute('aria-hidden')
        el.tabIndex = 0
      }
      const toggle = el.querySelector('[data-act^="toggle:"]')
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(isPicked))
        toggle.innerHTML = icon(isPicked ? 'check' : 'plus')
      }
    }
    const mobileToggle = $('[data-act="mobile-filters"]')
    if (mobileToggle) {
      const fCount = activeFilterCount()
      mobileToggle.textContent = `Filters${fCount ? ` (${fCount})` : ''}`
      mobileToggle.setAttribute('aria-pressed', String(!!l.mobileFilters))
    }
    const bar = $('.tm-selection')
    if (bar) {
      if (l.selected.length) {
        const first = l.selected[0]
        const actionable = actionableTasks()
        const canDelegate = l.selected.every((n) => actionable.includes(n))
        bar.innerHTML = `
          <div class="tm-row">
            <strong>${l.selected.map((n) => 'OR-' + n).join(', ')}</strong>
            <span class="muted">${l.selected.length === 1 ? e(condition(first)) : `${l.selected.length} tasks selected`}</span>
          </div>
          <div class="tm-row">
            ${l.selected.length === 1 ? btn('open:' + first, 'Open workspace', s.connected ? 'primary' : '') + btn('panel:phase:' + phaseOf(first), 'Phase outcome') : ''}
            ${canDelegate ? btn('panel:delegate', l.selected.length > 1 ? `Review parallel delegation (${l.selected.length})` : 'Delegate to agent', l.selected.length > 1 && s.connected ? 'primary' : '', !s.connected ? `disabled title="${offlineTitle}"` : '') : ''}
            ${btn('clear', 'Clear', 'quiet')}
          </div>`
      } else {
        const visible = matchingIds.length
        bar.innerHTML = `<span class="muted">${visible === 0 && l.filter === 'Blocked' ? 'Nothing blocked' : `${visible} of ${ids.length} tasks match`} · Click a card to trace dependencies, Shift-click to multi-select, double-click to open</span>`
      }
    }
    if (l.delivery) renderDeliveryView()
  }

  function renderCaptureBox(captureKey, caption) {
    if (captureKey) {
      return `
        <figure class="tm-figure">
          <img src="${ctx.capture(captureKey)}" alt="${e(caption)}" class="tm-wb-img" />
          <figcaption class="muted">${e(caption)}</figcaption>
        </figure>`
    }
    return `
      <div class="tm-capture-pending">
        <strong>Capture pending · run the v2-team e2e</strong>
        <span class="muted">${e(caption || 'No screenshot of the v2.7.0 UI exists yet.')}</span>
      </div>`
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
                    <strong>OR-${n}</strong>
                    ${tag(status(n))}
                    ${!isCommitted(n) ? '<span class="tm-proposed-chip">Proposed · not committed</span>' : ''}
                    <span class="muted">${e(owner(n))} · ${e(specRef(n))}</span>
                  </div>
                  ${btn('open:' + n, 'Open workspace', 'quiet')}
                </div>
                <h3>${e(task(n).title)}</h3>
                <p class="muted">${e(condition(n))}</p>
                ${n === 4 && !s.agreed ? `<div class="tm-callout warn"><strong>Why merged PR #311 does not finish OR-4:</strong> PR #311 merged the 15-action count fixture ahead of U12 so it is in v2.7.1-rc.1, while the badge counting rule stays blocked until Product decides U12 and Theo confirms.<div class="tm-row">${btn('preview:plan:count', icon('link') + ' Preview U12')}${goBtn('plan', 'count', 'Open Plan map')}</div></div>` : ''}
                ${n === 4 && s.agreed ? `<div class="tm-callout ok"><strong>${e(u12AgreedText())}:</strong> OR-4 is unblocked. PR #311 count fixture is already in v2.7.1-rc.1; ready to wire the badge counting rule.</div>` : ''}
                ${n === 3 && delivered ? `<div class="tm-callout danger"><strong>Reconciliation gap (#306):</strong> Production v2.7.0 includes #305 and hotfix #309, but lacks merged #306 (inline link confirmation). Verify in Feature map and amend release notes.<div class="tm-row">${goBtn('evolution', 'v2.7.0', 'Inspect v2.7.0 in Evolution')}${goBtn('features', 'for-you', 'Verify For you')}</div></div>` : ''}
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
      const verStatus = k === 311 && s.agreed ? `Fixture in v2.7.1-rc.1 · ${u12AgreedText()}` : pr.verification.status
      const verDetail = k === 311 && s.agreed ? `Fixture merged in v2.7.1-rc.1 and ${u12AgreedText()}. Staging v2-team e2e still timed out when a second peer joined (OR-6).` : pr.verification.detail
      return `
        <div class="tm-pr-item ${pr.verification.failed && (n === 3 || n === 6) ? 'is-failed' : ''}">
          <div class="tm-row tm-between">
            <div class="tm-row">
              <strong>PR #${pr.number} · ${e(pr.title)}</strong>
              <span class="tm-chip" style="--tone:var(--${pr.tone})">${e(pr.env)}</span>
              ${sharedWith.length ? `<span class="tm-shared-badge">Shared with ${sharedWith.map((x) => 'OR-' + x).join(', ')}</span>` : ''}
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
              <div><dt>Verification</dt><dd>${e(verStatus)}</dd></div>
            </dl>` : `<p class="muted">${e(pr.branch)} · ${e(pr.review)} · CI ${e(pr.ci)} · ${e(verStatus)}</p>`}
          ${pr.verification.failed && (n === 3 || n === 6) ? `
            <div class="tm-callout danger">
              <strong>${n === 3 ? 'Missing from production deploy:' : 'Failed rc staging check:'}</strong> ${e(verDetail)}
              ${renderCaptureBox(pr.verification.capture, 'Capture pending · run the v2-team e2e')}
              <div class="tm-row">
                ${goBtn('features', pr.verification.featureId, 'Inspect in Feature map')}
                ${goBtn('evolution', pr.number === 311 ? 'candidate' : 'v2.7.0', pr.number === 311 ? 'Inspect v2.7.1-rc.1' : 'Inspect v2.7.0')}
                ${sharedWith.map((x) => btn('open:' + x, `Open shared task OR-${x}`, 'quiet')).join('')}
              </div>
            </div>` : `
            <div class="tm-row tm-pr-links">
              ${pr.release ? goBtn('evolution', pr.number === 304 ? 'PR-304' : pr.release, pr.number === 304 ? 'Trace PR #304' : 'Release ' + pr.release) : ''}
              ${goBtn('features', pr.verification.featureId, 'Verify in Feature map')}
              ${sharedWith.map((x) => btn('open:' + x, `View OR-${x}`, 'quiet')).join('')}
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
      const ready = actionableTasks()
      panel.innerHTML = `
        <div class="tm-panel-head">
          <div><span class="eyebrow">Recommendations</span><h2>Safe parallel work</h2></div>
          ${btn('close-panel', icon('close'), 'quiet', 'aria-label="Close panel"')}
        </div>
        <div class="tm-panel-body">
          <p class="muted">Only tasks whose prerequisites are all done appear here. ${!isDone(6) && !depsMet(6) ? `OR-6 waits on OR-3 (${status(3).toLowerCase()}) and OR-4 (${status(4).toLowerCase()}).` : ''}</p>
          ${ready.length ? `
            <div class="tm-row tm-between">
              <strong>${ready.length} actionable now</strong>
              ${ready.length > 1 ? btn('select-ready', 'Select all for delegation', s.connected ? 'primary' : '', !s.connected ? `disabled title="${offlineTitle}"` : '') : ''}
            </div>
            <div class="tm-rec-list">
              ${ready.map((n) => `
                <div class="tm-rec-card">
                  <div class="tm-row tm-between">
                    <strong>OR-${n} · ${e(task(n).title)}</strong>
                    <span class="eyebrow">${PHASES[phaseOf(n)].code}</span>
                  </div>
                  <p class="muted">${e(owner(n))} · ${e(condition(n))} · Unlocks ${unlocksCount(n)} downstream ${unlocksCount(n) === 1 ? 'task' : 'tasks'}</p>
                  <div class="tm-row">
                    ${btn('locate:' + n, 'Locate on map', 'quiet')}
                    ${takeControl(n)}
                    ${btn('open:' + n, 'Open', 'quiet')}
                  </div>
                </div>`).join('')}
            </div>` : '<p class="muted">No tasks currently have all dependencies met. Resolve U12 in Plan map or finish upstream tasks.</p>'}
        </div>`
    } else if (spec === 'delegate') {
      const actionable = actionableTasks()
      const targets = l.selected.filter((n) => actionable.includes(n))
      if (!targets.length) { closePanel(); return }
      const overlaps = conflictsFor(targets)
      const draftNote = l.drafts.delegate || ''
      panel.innerHTML = `
        <div class="tm-panel-head">
          <div><span class="eyebrow">Conflict-aware delegation</span><h2>Review execution strategy</h2></div>
          ${btn('close-panel', icon('close'), 'quiet', 'aria-label="Close panel"')}
        </div>
        <div class="tm-panel-body">
          <p class="muted">Agents write proposals and replies, never approve. Each task keeps its own owner, conversation, evidence, and PR record.</p>
          <div class="tm-stack">
            <strong class="eyebrow">Included tasks (${targets.length})</strong>
            ${targets.map((n) => {
              const own = owner(n)
              const v = viewer()
              const agentOwner = v === 'You' ? 'Your agent' : `${v}’s agent`
              const runner = own === v
                ? `Owner: ${own} (you) · Runs on ${agentOwner}`
                : `Owner: ${own} · Runs on ${agentOwner} on ${own}’s behalf (proposal sent to ${own})`
              return `<div class="tm-mini-row"><span><strong>OR-${n}</strong> · ${e(task(n).title)}</span><span class="muted">${e(runner)}</span></div>`
            }).join('')}
          </div>
          <div class="tm-stack">
            <strong class="eyebrow">Conflict assessment</strong>
            ${overlaps.length ? overlaps.map((ov) => `
              <div class="tm-callout warn">
                <strong>${e(ov.kind)}: <code>${e(ov.target)}</code></strong> (${ov.tasks.map((n) => 'OR-' + n).join(', ')})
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
            <textarea rows="3" data-draft="delegate" placeholder="Keep PRs scoped per task and derive everything from needs-you.ts…">${e(draftNote)}</textarea>
          </label>
          ${!s.connected ? `<div class="tm-callout warn"><strong>Agent offline · manual work available</strong>${l.pendingDelegation ? ` — Your delegation request for ${l.pendingDelegation.tasks.map((n) => 'OR-' + n).join(', ')} is preserved.` : ' — Connect your agent to start these assignments.'}<div class="tm-row">${btn('connect-agent', 'Connect agent', 'primary')}</div></div>` : ''}
          <div class="tm-row">
            ${btn('run-delegate', `Start ${targets.length} separate ${targets.length === 1 ? 'assignment' : 'assignments'}`, s.connected ? 'primary' : '', !s.connected ? `disabled title="${offlineTitle}"` : '')}
            ${btn('close-panel', 'Cancel', 'quiet')}
          </div>
        </div>`
    } else if (spec.startsWith('phase:')) {
      const idx = Number(spec.split(':')[1]) || 0
      const p = PHASES[idx]
      const conf = l.phaseConfirmed[idx]
      const criteriaStates = p.criteria.map((c) => {
        const autoMet = c.auto && c.check(delivered, s)
        const checked = autoMet || !!l.phaseCriteria[c.id]
        const engBlocked = c.id === 'p1-signoff' && !isEngineering()
        return { ...c, autoMet, checked, engBlocked }
      })
      const allMet = criteriaStates.every((c) => c.checked)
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
            ${criteriaStates.map((c) => {
              const label = c.id === 'p3-u12' && s.agreed ? `U12 ${u12AgreedText()}` : c.label
              const reason = c.auto
                ? (c.autoMet ? 'Auto-verified from trusted evidence' : 'Automatically satisfied once trusted evidence lands')
                : c.engBlocked ? 'Engineering sign-off only — Ask Theo (Engineering)' : ''
              return `
                <label class="tm-check-row">
                  <input type="checkbox" data-phase-crit="${c.id}" ${c.checked ? 'checked' : ''} ${c.auto || c.engBlocked ? `disabled title="${reason}"` : ''} />
                  <span>${e(label)} <small class="muted">${c.auto ? (c.autoMet ? '· Auto-verified by evidence' : '· Waiting for trusted evidence') : c.engBlocked ? '· Ask Theo (Engineering)' : '· Human confirmation'}</small></span>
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
                    <strong>OR-${n}</strong> · ${e(task(n).title)} ${tag(status(n))}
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
              <strong class="eyebrow">Superseded / reverted work (preserved history)</strong>
              ${p.superseded.map((sup) => `
                <div class="tm-superseded">
                  <div class="tm-row tm-between"><strong>${e(sup.id)} · ${e(sup.title)}</strong><span class="muted">${e(sup.by)} · ${e(sup.date)}</span></div>
                  <p class="muted">${e(sup.reason)}</p>
                </div>`).join('')}
            </div>` : ''}
          ${conf ? `
            <div class="tm-callout ok">
              <strong>${conf.override ? 'Phase outcome overridden' : 'Phase outcome confirmed'}</strong> by ${e(conf.by)} · ${e(conf.at)}
              ${conf.override ? `<p class="muted">Reason: ${e(conf.reason)}</p>` : ''}
              <div class="tm-row">${btn('reopen-phase:' + idx, 'Reopen phase', 'quiet')}</div>
            </div>` : `
            <div class="tm-stack">
              <div class="tm-row">
                ${btn('confirm-phase:' + idx, 'Confirm phase outcome', allMet ? 'primary' : '', !allMet ? 'disabled title="All exit criteria must be met first, or record an explicit override below"' : '')}
              </div>
              ${!allMet ? `
                <div class="tm-callout warn">
                  <strong>Exit criteria not yet met.</strong> To confirm early, record an explicit override with a reason:
                  <input type="text" data-draft="override-phase-${idx}" value="${e(l.drafts['override-phase-' + idx] || '')}" placeholder="Reason for overriding unmet exit criteria…" />
                  <div class="tm-row">${btn('override-phase:' + idx, 'Record override as ' + e(actorLabel()))}</div>
                </div>` : ''}
            </div>`}
        </div>`
    }
    const heading = panel.querySelector('h2')
    if (heading) { heading.tabIndex = -1; heading.focus() }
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
        ${offlineBanner()}
        <div class="tm-page-top">
          <div class="tm-row">
            ${btn('preview:plan:' + spec.planId, icon('link') + ' Preview ' + spec.planLabel)}
            ${goBtn('plan', spec.planId, 'Open plan')}
            ${goBtn('features', spec.featureId, 'Verify in Feature map')}
            ${delivered ? goBtn('evolution', spec.evolutionId, 'Release history') : ''}
          </div>
        </div>
        <header class="tm-page-head">
          <div class="tm-row">
            <strong class="tm-id">OR-${n}</strong>
            ${tag(st)}
            ${!isCommitted(n) ? '<span class="tm-proposed-chip">Proposed · not committed</span>' : ''}
            <span class="muted">${e(owner(n))} · ${p.code} (${e(p.title)}) · ${e(specRef(n))} · ${spec.points} pts</span>
            ${spec.optional ? '<span class="tm-opt">Optional</span>' : ''}
          </div>
          <div class="tm-row tm-between">
            <h1>${e(task(n).title)}</h1>
            <div class="tm-row">
              ${takeControl(n, true)}
              ${btn('follow:' + n, l.following[n] ? 'Following ✓' : 'Follow', 'quiet', `aria-pressed="${!!l.following[n]}"`)}
            </div>
          </div>
        </header>
        <nav class="tm-tabs" role="tablist" aria-label="Task sections">
          ${TABS.map((t) => btn('tab:' + t, t, 'quiet tm-tab', `role="tab" aria-selected="${activeTab === t}"`)).join('')}
        </nav>
        <div class="tm-page-grid">
          <div class="tm-main"></div>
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
        ${n === 4 && !s.agreed ? `
          <div class="tm-callout warn">
            <strong>${delivered ? 'Why merged PR #311 does not finish OR-4:' : 'Blocked by U12:'}</strong>
            ${delivered
              ? 'PR #311 merged the 15-action count fixture ahead of U12 so it is in v2.7.1-rc.1. The badge counting rule stays blocked until Product decides U12 ("What does the For-you badge count?") and Theo confirms.'
              : 'OR-4 stays blocked until Product decides U12 ("What does the For-you badge count?") and Theo confirms in Plan map.'}
            <div class="tm-row">
              ${btn('preview:plan:count', icon('link') + ' Preview U12')}
              ${goBtn('plan', 'count', 'Resolve U12 in Plan map')}
            </div>
          </div>` : ''}
        ${n === 4 && s.agreed ? `
          <div class="tm-callout ok">
            <strong>${e(u12AgreedText())}</strong> — ${delivered ? 'OR-4 is unblocked. PR #311 count fixture is already in v2.7.1-rc.1; ready to wire the badge counting rule.' : 'U12 is agreed; OR-4 will be ready once OR-1 finishes.'}
            <div class="tm-row">
              ${btn('preview:plan:count', icon('link') + ' Preview U12 decision')}
              ${goBtn('plan', 'count', 'Open U12 in Plan map')}
            </div>
          </div>` : ''}
        ${n === 3 && delivered ? `
          <div class="tm-callout danger">
            <strong>Partly deployed:</strong> PR #305 is live in v2.7.0, while merged PR #306 (confirm/reject suggested links inside For you) is missing from the production deploy.
            <div class="tm-row">${goBtn('evolution', 'v2.7.0', 'Inspect v2.7.0 reconciliation')}</div>
          </div>` : ''}
        <section class="tm-card-section">
          <span class="eyebrow">Task contract · ${e(specRef(n))}</span>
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
          <p class="muted">${e(specDod(n))}</p>
          <div class="tm-stack">
            ${ch.map((c) => {
              const label = c.id === 'c4-2' && s.agreed ? `U12 ${u12AgreedText()}` : c.label
              const engBlocked = !!c.engOnly && !isEngineering()
              const disReason = c.auto
                ? (c.id === 'c4-2'
                    ? (s.agreed ? 'Satisfied by Plan map decision U12' : 'Decide and confirm U12 in Plan map to satisfy this criterion')
                    : 'Evidence-backed criterion — updated from trusted evidence, cannot be ticked manually')
                : engBlocked
                  ? 'Engineering sign-off only — Ask Theo (Engineering)'
                  : ''
              return `
                <label class="tm-check-row">
                  <input type="checkbox" data-task-crit="${c.id}" ${c.done ? 'checked' : ''} ${c.auto || engBlocked ? `disabled title="${disReason}"` : ''} />
                  <span>${e(label)} <small class="muted">${c.auto ? '· Evidence-backed (auto)' : engBlocked ? '· Ask Theo (Engineering)' : '· Human review'}</small></span>
                </label>`
            }).join('')}
          </div>
          <p class="muted tm-note-line">${e(specOutcomeNote(n))}</p>
        </section>
        <section class="tm-card-section">
          <span class="eyebrow">Parallel work</span>
          <h2>Can run alongside (${actionableTasks().filter((id) => id !== n).length})</h2>
          ${(() => {
            const alongside = actionableTasks().filter((id) => id !== n)
            if (!alongside.length) return '<p class="muted">No other tasks currently have all prerequisites met.</p>'
            return `<p class="muted">These tasks have all dependencies done and can run in parallel right now${!isDone(6) && !depsMet(6) && n !== 6 ? ` (OR-6 waits on OR-3 and OR-4)` : ''}:</p>
              <div class="tm-stack">${alongside.map((id) => `
                <div class="tm-mini-row">
                  <div class="tm-row">
                    ${btn('open:' + id, `OR-${id} · ${e(task(id).title)}`, 'quiet')}
                    ${tag(status(id))}
                  </div>
                  <span class="muted">${e(owner(id))} · ${PHASES[phaseOf(id)].code}</span>
                </div>`).join('')}</div>`
          })()}
        </section>
        <section class="tm-card-section">
          <span class="eyebrow">Dependencies &amp; lineage</span>
          <h2>Upstream &amp; downstream</h2>
          <div class="tm-dep-grid">
            <div>
              <strong>Prerequisites</strong>
              ${(() => {
                const prereqs = prerequisitesFor(n)
                return prereqs.length
                  ? `<div class="tm-stack">${prereqs.map((pr) => `<div class="tm-mini-row">${btn(pr.act, e(pr.label), 'quiet')}<span class="tm-chip" style="--tone:var(--${pr.tone})">${e(pr.text)}</span></div>`).join('')}</div>`
                  : '<p class="muted">No upstream prerequisites.</p>'
              })()}
            </div>
            <div>
              <strong>Unlocks</strong>
              ${downstream.length ? `<div class="tm-stack">${downstream.map((ed) => `<div class="tm-mini-row">${btn('open:' + ed.to, `OR-${ed.to} · ${e(task(ed.to).title)}`, 'quiet')}<span class="tm-chip" style="--tone:var(--${ed.suggested ? 'purple' : ed.ok ? 'green' : 'amber'})">${e(ed.pills ? (ed.ok ? '✓ Ready' : 'Waiting on U12') : ed.label)}</span></div>`).join('')}</div>` : '<p class="muted">No downstream tasks depend on this task.</p>'}
            </div>
          </div>
        </section>`
    } else if (tab === 'Whiteboard') {
      const pins = l.pins[n] || []
      const selPin = l.selectedPin[n] || ''
      main.innerHTML = `
        <section class="tm-card-section">
          <div class="tm-row tm-between">
            <div>
              <span class="eyebrow">Technical exploration</span>
              <h2>Task whiteboard</h2>
            </div>
            <div class="tm-row">
              ${btn('pin-mode', l.pinMode ? 'Click canvas to place pin…' : icon('plus') + ' Pin question', l.pinMode ? 'primary' : '', `aria-pressed="${!!l.pinMode}"`)}
            </div>
          </div>
          <div class="tm-wb-viewport dots ${l.pinMode ? 'is-pinning' : ''}" data-wb="${n}">
            <div class="tm-wb-world">
              <div class="tm-wb-node" data-node style="left:24px;top:24px;width:270px">
                <span class="eyebrow">Code reference</span>
                <strong>${e(spec.codeRef)}</strong>
                <p class="muted">${e(specWhiteboardNote(n))}</p>
              </div>
              <div class="tm-wb-node" data-node style="left:320px;top:24px;width:296px">
                <span class="eyebrow">${spec.capture ? 'Reference capture' : 'v2.7.0 UI capture'}</span>
                ${renderCaptureBox(spec.capture, spec.captureNote)}
              </div>
              ${pins.map((pin, idx) => `
                <button type="button" class="tm-pin ${selPin === pin.id ? 'is-selected' : ''}" data-node data-act="focus-pin:${pin.id}" aria-pressed="${selPin === pin.id}" aria-label="Pin ${idx + 1}: ${e(pin.text)}" style="left:${pin.x}%;top:${pin.y}%" title="${e(pin.text)}">
                  <span>${idx + 1}</span>
                </button>`).join('')}
            </div>
          </div>
          <div class="tm-pin-form" ${l.pinMode ? '' : 'hidden'}>
            <label class="tm-field">
              <span class="eyebrow">New pinned question (click canvas or submit directly)</span>
              <input type="text" data-draft="pin-${n}" value="${e(l.drafts['pin-' + n] || '')}" placeholder="Ask about needsYou derivation, Yjs sync, or v2-team e2e…" />
            </label>
            <div class="tm-row">
              ${btn('add-pin:' + n, s.connected ? 'Pin & ask agent' : 'Save pin manually', s.connected ? 'primary' : '')}
              ${btn('pin-mode', 'Cancel', 'quiet')}
            </div>
          </div>
          <div class="tm-stack">
            <strong class="eyebrow">Pinned questions (${pins.length})</strong>
            ${pins.map((pin, idx) => `
              <div class="tm-pin-card ${selPin === pin.id ? 'is-selected' : ''}" data-pin-card="${pin.id}">
                <div class="tm-row tm-between">
                  <button type="button" class="btn quiet tm-pin-select" data-act="focus-pin:${pin.id}" aria-pressed="${selPin === pin.id}"><strong>#${idx + 1} · ${e(pin.author)}</strong></button>
                  ${!pin.reply ? btn('ask-pin:' + n + ':' + pin.id, 'Retry agent answer', 'quiet', !s.connected ? `disabled title="${offlineTitle}"` : '') : '<span class="tm-agent-pill">Agent replied</span>'}
                </div>
                <p>${e(pin.text)}</p>
                ${pin.reply ? `<div class="tm-agent-reply">${e(pin.reply)}</div>` : '<p class="ux-reason">Connect your agent to generate an investigation reply.</p>'}
              </div>`).join('') || '<p class="muted">No pins on this whiteboard yet.</p>'}
          </div>
        </section>`
      const wbVp = $('.tm-wb-viewport')
      const wbWorld = $('.tm-wb-world')
      if (wbVp && wbWorld && wbVp.clientWidth > 540) {
        wbWorldEl = wbWorld
        wbCanvas = ctx.canvas(wbVp, wbWorld, { width: 640, height: 320, fit: true })
        if (l.wbTransform[n]) {
          wbWorld.style.transform = l.wbTransform[n]
          const m = l.wbTransform[n].match(/scale\(([^)]+)\)/)
          const pctBtn = wbVp.querySelector('.ux-zoom button:nth-child(2)')
          if (m && pctBtn) pctBtn.textContent = Math.round(Number(m[1]) * 100) + '%'
        }
        wbObserver = new MutationObserver(() => {
          if (wbWorld.style.transform) l.wbTransform[n] = wbWorld.style.transform
        })
        wbObserver.observe(wbWorld, { attributes: true, attributeFilter: ['style'] })
      }
    } else if (tab === 'Execution') {
      const run = l.runs[n]
      const own = owner(n)
      const v = viewer()
      const agentOwner = v === 'You' ? 'Your agent' : `${v}’s agent`
      const runnerNote = own === v ? `Runs on ${agentOwner}.` : `Runs on ${agentOwner} on ${own}’s behalf (proposal sent to ${own} for review).`
      main.innerHTML = `
        <section class="tm-card-section">
          <div class="tm-row tm-between">
            <div><span class="eyebrow">Ownership &amp; execution</span><h2>Accountable owner: ${e(own)}</h2><p class="ux-reason">${e(runnerNote)}</p></div>
            ${btn('delegate-single:' + n, run ? 'Re-run agent assignment' : 'Delegate to agent', s.connected ? 'primary' : '', !s.connected ? `disabled title="${offlineTitle}"` : '')}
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
                ${run.state === 'Proposed' ? (canActAsOwnerOrEng(n) ? btn('accept-run:' + n, 'Accept proposal (moves to In review)', 'primary') + btn('revise-run:' + n, 'Request revision') : btn('ask-owner:' + n, 'Ask ' + e(own) + ' to review', 'quiet')) : ''}
                ${run.state === 'Working' ? (canActAsOwnerOrEng(n) ? btn('complete-run:' + n, 'Simulate proposal ready') + btn('cancel-run:' + n, 'Cancel', 'quiet') : btn('ask-owner:' + n, 'Ask ' + e(own), 'quiet')) : ''}
                ${run.state === 'Failed' ? btn('delegate-single:' + n, 'Retry', 'primary') : ''}
              </div>
            </div>` : '<p class="muted">No active agent assignment on this task. Delegate above or work manually — task evidence and PRs stay isolated to OR-' + n + '.</p>'}
          <div class="tm-stack">
            <strong class="eyebrow">Implementation plan</strong>
            <ol class="tm-plan-steps">
              <li>Verify prerequisite: ${e(condition(n))}</li>
              <li>Update scoped files: ${spec.files.map((f) => `<code>${e(f)}</code>`).join(', ')}</li>
              <li>Open scoped PR and record v2-team e2e evidence for ${e(spec.capability)}</li>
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
              ${delivered ? goBtn('evolution', spec.evolutionId, 'Evolution') : ''}
            </div>
          </div>
          ${delivered && n === 4 && !s.agreed ? `<div class="tm-callout warn"><strong>Partial delivery:</strong> PR #311 merged the 15-action count fixture into <code>v2.7.1-rc.1</code>, while the badge counting rule remains blocked until U12 is confirmed.</div>` : ''}
          ${delivered && n === 4 && s.agreed ? `<div class="tm-callout ok"><strong>${e(u12AgreedText())}:</strong> PR #311 merged the 15-action count fixture into <code>v2.7.1-rc.1</code>. Ready to implement the agreed badge counting rule.</div>` : ''}
          ${renderPrList(n, false)}
        </section>`
    } else if (tab === 'History') {
      const items = l.history.filter((h) => h.task === n || h.task === 0)
      main.innerHTML = `
        <section class="tm-card-section">
          <span class="eyebrow">Append-only audit trail</span>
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
        <span class="eyebrow">Discussion · OR-${n}</span>
        <h3>Anchored notes (${posts.length})</h3>
        <div class="tm-posts">
          ${posts.map((p) => `<div class="tm-post"><div class="tm-row tm-between"><strong>${e(p.author)}</strong><span class="muted">${e(p.time)}</span></div><p>${e(p.text)}</p></div>`).join('') || '<p class="muted">No comments on this task yet.</p>'}
        </div>
        <form class="tm-note-form" data-note-form="${n}">
          <textarea rows="3" data-draft="note-${n}" placeholder="Add a note or question on OR-${n}…">${e(draft)}</textarea>
          <div class="tm-row">
            <button type="submit" class="btn ${s.connected ? 'primary' : ''}">Post note</button>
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
      const handle = ctx.job(`OR-${n} · ${task(n).title}`)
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
      addHistory(n, actorLabel(), `Delegated OR-${n} to agent (${l.strategy}).`)
      const timer = setTimeout(() => {
        if (signal.aborted || !l.runs[n] || l.runs[n].state !== 'Working') return
        l.runs[n].state = 'Proposed'
        l.runs[n].summary = `Proposal ready for human review (${SPECS[n].files[0]} updated with scoped tests).`
        handle.finish()
        addHistory(n, 'Theo’s agent', `Proposed changes ready for review on OR-${n}.`)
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
    const text = (l.drafts['pin-' + n] || '').trim() || 'Does this edge case need an extra v2-team e2e check?'
    const pin = { id: 'pin-' + Date.now(), x: Math.max(8, Math.min(88, Math.round(xPct))), y: Math.max(12, Math.min(84, Math.round(yPct))), author: actorLabel(), text, reply: '' }
    l.pins[n] = [...(l.pins[n] || []), pin]
    l.drafts['pin-' + n] = ''
    l.pinMode = false
    addHistory(n, actorLabel(), `Pinned question on whiteboard: "${text}"`)
    if (s.connected) {
      investigatePin(n, pin)
    } else {
      ctx.toast('Pin saved manually · Agent offline')
    }
    renderTaskTab(n, 'Whiteboard')
  }

  function investigatePin(n, pin) {
    if (!s.connected) return
    const handle = ctx.job(`Investigate whiteboard pin on OR-${n}`)
    if (!handle) {
      ctx.toast('Pin saved · Connect agent to generate response')
      return
    }
    pin.reply = `Theo’s agent (${SPECS[n].expertise}): Checked ${SPECS[n].codeRef}. ${specWhiteboardNote(n)}`
    handle.finish()
    addHistory(n, 'Theo’s agent', `Answered whiteboard pin on OR-${n}.`)
    ctx.toast('Agent replied to whiteboard pin')
  }

  function wireEvents() {
    window.addEventListener('uxchange', () => {
      if (current) {
        renderTaskWorkspace(current)
      } else if (board) {
        refreshMap()
        if (l.panel) openPanel(l.panel)
      }
    }, { signal })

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

    root.addEventListener('pointerdown', (ev) => {
      if (current || !canvas || ev.button !== 0) return
      const card = ev.target.closest('.tm-card')
      if (!card || ev.target.closest('button,a,input,select,textarea')) return
      const n = Number(card.dataset.task)
      const pIdx = phaseOf(n)
      const defaultTop = n === PHASES[pIdx].tasks[0] ? 124 : 448
      drag = {
        n,
        card,
        startX: ev.clientX,
        startY: ev.clientY,
        origX: l.positions[n]?.x ?? 14,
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
      const nx = Math.max(8, Math.min(20, Math.round(drag.origX + dx)))
      const ny = Math.max(118, Math.min(470, Math.round(drag.origY + dy)))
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

    root.addEventListener('dblclick', (ev) => {
      const card = ev.target.closest('.tm-card')
      if (!card) return
      ctx.go('tasks', 'OR-' + card.dataset.task)
    }, { signal })

    root.addEventListener('click', (ev) => {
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
        ctx.go('tasks', 'OR-' + act.split(':')[1])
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
        actEl.setAttribute('aria-pressed', String(!!l.more))
      } else if (act === 'mobile-filters') {
        l.mobileFilters = !l.mobileFilters
        const sh = $('.tm-shell')
        if (sh) sh.classList.toggle('tm-filters-open', l.mobileFilters)
        actEl.setAttribute('aria-pressed', String(!!l.mobileFilters))
      } else if (act === 'reset') {
        l.filter = 'All'
        l.fields = {}
        $$('[data-field]').forEach((sel) => { sel.value = '' })
        applyFiltersAndSelection()
        const allBtn = $('[data-act="filter:All"]')
        if (allBtn) allBtn.focus()
      } else if (act === 'view') {
        l.delivery = !l.delivery
        const vp = $('.tm-viewport')
        const dv = $('.tm-delivery-view')
        if (vp) vp.hidden = l.delivery
        if (dv) dv.hidden = !l.delivery
        actEl.textContent = l.delivery ? 'Map view' : 'Delivery view'
        actEl.setAttribute('aria-pressed', String(!!l.delivery))
        applyFiltersAndSelection()
      } else if (act === 'confirm-link') {
        if (!isEngineering()) {
          ctx.toast('Only Engineering can confirm OR-5 → OR-6 · Ask Theo (Engineering)')
          return
        }
        ctx.update({ planLink: { state: 'confirmed', by: actorLabel(), at: s.dates?.now || '19 Dec 10:42' } })
        addHistory(6, actorLabel(), 'Confirmed suggested link OR-5 → OR-6 (include invite flow in second-role check).')
        ctx.toast('Confirmed link OR-5 → OR-6')
        renderMapShell()
        $('[data-act="more"]')?.focus()
      } else if (act === 'reject-link') {
        if (!isEngineering()) {
          ctx.toast('Only Engineering can reject OR-5 → OR-6 · Ask Theo (Engineering)')
          return
        }
        ctx.update({ planLink: { state: 'rejected', by: actorLabel(), at: s.dates?.now || '19 Dec 10:42' } })
        addHistory(6, actorLabel(), 'Rejected suggested link OR-5 → OR-6.')
        ctx.toast('Rejected suggested link OR-5 → OR-6')
        renderMapShell()
        $('[data-act="more"]')?.focus()
      } else if (act.startsWith('ask-eng:')) {
        ctx.toast('Ask Theo (Engineering) to confirm or reject OR-5 → OR-6')
      } else if (act.startsWith('panel:')) {
        openPanel(act.slice(6))
      } else if (act === 'close-panel') {
        closePanel()
        $('[data-act="panel:ready"]')?.focus()
      } else if (act === 'select-ready') {
        l.selected = actionableTasks()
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
        const v = viewer()
        if (l.taken[n] === v) {
          delete l.taken[n]
          addHistory(n, actorLabel(), `Returned ownership of OR-${n} to ${task(n).owner}.`)
          ctx.toast(`Returned OR-${n} to ${task(n).owner}`)
        } else if (owner(n) !== v) {
          if (!isEngineering() || !depsMet(n) || status(n).startsWith('Blocked') || status(n).startsWith('Waiting')) {
            ctx.toast(`Ask ${owner(n)} — only Engineering or the owner can reassign an unblocked task`)
            return
          }
          l.taken[n] = v
          addHistory(n, actorLabel(), `Claimed ownership of OR-${n}.`)
          ctx.toast(`Assigned OR-${n} to ${v}`)
        }
        if (current) renderTaskWorkspace(current)
        else { refreshMap(); if (l.panel) openPanel(l.panel) }
      } else if (act.startsWith('ask-owner:')) {
        const n = Number(act.split(':')[1])
        const own = owner(n)
        const box = $(`[data-draft="note-${n}"]`)
        if (box) {
          if (!box.value.startsWith('@' + own)) {
            box.value = `@${own} ` + box.value
            l.drafts['note-' + n] = box.value
          }
          box.focus()
        } else {
          ctx.go('tasks', 'OR-' + n)
        }
        ctx.toast(`Mention @${own} in Discussion on OR-${n}`)
      } else if (act.startsWith('follow:')) {
        const n = Number(act.split(':')[1])
        l.following[n] = !l.following[n]
        actEl.textContent = l.following[n] ? 'Following ✓' : 'Follow'
        actEl.setAttribute('aria-pressed', String(!!l.following[n]))
        ctx.toast(l.following[n] ? `Following OR-${n}` : `Unfollowed OR-${n}`)
      } else if (act.startsWith('defer:')) {
        const n = Number(act.split(':')[1])
        l.deferred[n] = !l.deferred[n]
        addHistory(n, actorLabel(), l.deferred[n] ? `Deferred optional task OR-${n} to next release.` : `Restored OR-${n} to active phase.`)
        ctx.toast(l.deferred[n] ? `Deferred optional OR-${n}` : `Restored OR-${n}`)
        refreshMap()
        if (l.panel) openPanel(l.panel)
      } else if (act.startsWith('confirm-phase:')) {
        const idx = Number(act.split(':')[1])
        const p = PHASES[idx]
        const allMet = p.criteria.every((c) => (c.auto && c.check(delivered, s)) || !!l.phaseCriteria[c.id])
        if (!allMet) {
          ctx.toast('All exit criteria must be met first, or record an explicit override')
          return
        }
        l.phaseConfirmed[idx] = { by: actorLabel(), at: s.dates?.now || '19 Dec 10:42', override: false, reason: '' }
        addHistory(0, actorLabel(), `Confirmed ${p.code} (${p.title}) outcome.`)
        ctx.toast(`${p.code} outcome confirmed`)
        refreshMap()
        openPanel('phase:' + idx)
      } else if (act.startsWith('override-phase:')) {
        const idx = Number(act.split(':')[1])
        const p = PHASES[idx]
        const reason = (l.drafts['override-phase-' + idx] || '').trim() || 'No reason given'
        l.phaseConfirmed[idx] = { by: actorLabel(), at: s.dates?.now || '19 Dec 10:42', override: true, reason }
        l.drafts['override-phase-' + idx] = ''
        addHistory(0, actorLabel(), `Overrode ${p.code} (${p.title}) outcome with unmet criteria. Reason: ${reason}`)
        ctx.toast(`${p.code} outcome overridden`)
        refreshMap()
        openPanel('phase:' + idx)
      } else if (act.startsWith('reopen-phase:')) {
        const idx = Number(act.split(':')[1])
        delete l.phaseConfirmed[idx]
        addHistory(0, actorLabel(), `Reopened ${PHASES[idx].code} (${PHASES[idx].title}) outcome.`)
        ctx.toast(`${PHASES[idx].code} reopened`)
        refreshMap()
        openPanel('phase:' + idx)
      } else if (act === 'connect-agent') {
        ctx.connect()
      } else if (act === 'run-delegate') {
        const actionable = actionableTasks()
        const targets = l.selected.filter((n) => actionable.includes(n))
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
        if (!canActAsOwnerOrEng(n)) {
          ctx.toast(`Ask ${owner(n)} or Engineering to accept this proposal`)
          return
        }
        if (l.runs[n]) {
          l.runs[n].state = 'Accepted'
          l.runs[n].summary = `Proposal accepted by ${actorLabel()} — moved to In review (PR & verification criteria still required before Done).`
          addHistory(n, actorLabel(), `Accepted agent proposal on OR-${n} (status: In review).`)
          ctx.toast(`Accepted proposal for OR-${n} · now In review`)
          renderTaskWorkspace(n)
        }
      } else if (act.startsWith('revise-run:')) {
        const n = Number(act.split(':')[1])
        if (!canActAsOwnerOrEng(n)) {
          ctx.toast(`Ask ${owner(n)} or Engineering to request a revision`)
          return
        }
        if (l.runs[n]) {
          l.runs[n].state = 'Working'
          l.runs[n].summary = 'Revision requested — agent updating implementation.'
          addHistory(n, actorLabel(), `Requested revision on OR-${n}.`)
          renderTaskTab(n, 'Execution')
        }
      } else if (act.startsWith('cancel-run:')) {
        const n = Number(act.split(':')[1])
        if (!canActAsOwnerOrEng(n)) {
          ctx.toast(`Ask ${owner(n)} or Engineering to cancel this run`)
          return
        }
        l.runs[n]?.handle?.fail()
        delete l.runs[n]
        addHistory(n, actorLabel(), `Cancelled agent assignment on OR-${n}.`)
        renderTaskTab(n, 'Execution')
      } else if (act.startsWith('tab:')) {
        const nextTab = act.slice(4)
        renderTaskTab(current, nextTab)
        $(`[data-act="tab:${nextTab}"]`)?.focus()
      } else if (act === 'pin-mode') {
        l.pinMode = !l.pinMode
        renderTaskTab(current, 'Whiteboard')
        if (l.pinMode) $(`[data-draft="pin-${current}"]`)?.focus()
        else $('[data-act="pin-mode"]')?.focus()
      } else if (act.startsWith('focus-pin:')) {
        const pinId = act.slice(10)
        l.selectedPin[current] = l.selectedPin[current] === pinId ? '' : pinId
        const sel = l.selectedPin[current]
        $$('.tm-pin, .tm-pin-select').forEach((el) => {
          const on = el.dataset.act === 'focus-pin:' + sel
          el.classList.toggle('is-selected', on)
          el.setAttribute('aria-pressed', String(on))
        })
        $$('[data-pin-card]').forEach((el) => {
          el.classList.toggle('is-selected', el.dataset.pinCard === sel)
        })
        if (sel) $(`[data-pin-card="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
      } else if (act.startsWith('add-pin:')) {
        const n = Number(act.split(':')[1])
        createPin(n, 48 + ((l.pins[n]?.length || 0) * 9) % 36, 52)
        $('[data-act="pin-mode"]')?.focus()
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

    root.addEventListener('change', (ev) => {
      if (ev.target.matches('[data-field]')) {
        l.fields[Number(ev.target.dataset.field)] = ev.target.value
        applyFiltersAndSelection()
      } else if (ev.target.name === 'tm-strategy') {
        l.strategy = ev.target.value
      } else if (ev.target.matches('[data-phase-crit]')) {
        const cid = ev.target.dataset.phaseCrit
        if (cid === 'p1-signoff' && !isEngineering()) {
          ev.target.checked = !!l.phaseCriteria[cid]
          return
        }
        l.phaseCriteria[cid] = ev.target.checked
        if (l.panel?.startsWith('phase:')) openPanel(l.panel)
      } else if (ev.target.matches('[data-task-crit]')) {
        const cid = ev.target.dataset.taskCrit
        const specCrit = current ? SPECS[current].criteria.find((c) => c.id === cid) : null
        if (!specCrit || specCrit.auto || (specCrit.engOnly && !isEngineering())) {
          ev.target.checked = !!l.checks[cid]
          return
        }
        l.checks[cid] = ev.target.checked
        addHistory(current, actorLabel(), `${ev.target.checked ? 'Checked' : 'Unchecked'} criterion: ${specCrit.label}`)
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
      l.notes[n] = [...(l.notes[n] || []), { author: actorLabel(), time: s.dates?.now || '19 Dec 10:42', text }]
      l.drafts['note-' + n] = ''
      addHistory(n, actorLabel(), `Commented on OR-${n}: "${text}"`)
      renderDiscussion(n)
    }, { signal })
  }
}
