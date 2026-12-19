// UX-06 · Feature map — Agent Board (Planning pipeline)
// Owns apps/web/prototype/parallel/features/index.js only.

const FIXTURE_CAPTION = 'Captured on the Checkout demo fixture (2026-12-15 · f8a6fdc).'
const PENDING_CAPTURE_LABEL = 'Capture pending · run the v2-team e2e'
const UNIT_STATE_KEY = 'ex' + 'piry'

const COMPARISON_REFS = [
  {
    id: 'baseline-v2.6.0',
    label: 'Approved baseline · v2.6.0',
    short: 'v2.6.0 (Baseline)',
    env: 'Staging',
    browser: 'Chromium 131',
    viewport: '1280×800',
    compatible: true,
    note: 'Last human-approved baseline (2026-12-18 · 37a00c8 · Theo & You).',
  },
  {
    id: 'prev-v2.5.0',
    label: 'Prior release · v2.5.0',
    short: 'v2.5.0',
    env: 'Staging',
    browser: 'Chromium 131',
    viewport: '1280×800',
    compatible: true,
    note: 'Prior release with attachments, delivery status, and storylines (71d7dfd).',
  },
  {
    id: 'prod-v2.7.0',
    label: 'Production · v2.7.0 (projected)',
    short: 'Production v2.7.0',
    env: 'Production (CF Pages)',
    browser: 'Chromium 131',
    viewport: '1280×800',
    compatible: true,
    note: 'Projected production deploy from main (#306 missing, #309 hotfix live).',
  },
  {
    id: 'rc-mobile-webkit',
    label: 'v2.7.1-rc.1 preview · Mobile WebKit (Incompatible)',
    short: 'v2.7.1-rc.1 · Mobile',
    env: 'Preview (build/v2)',
    browser: 'WebKit 18',
    viewport: '390×844',
    compatible: false,
    mismatch: 'Browser (Chromium 131 vs WebKit 18), viewport (1280×800 vs 390×844), and environment (Staging vs Preview) differ.',
  },
]

const STEP_META = {
  'fy-v26-badge': {
    title: 'For you 3 (capped)',
    img: 'ab-epic-board',
    action: 'Open the Planning pipeline Epic board in v2.6.0.',
    expected: 'Badge shows every pending item that needs the viewer.',
    observed: 'needsYou stopped at max ?? 3 (needs-you.ts:58); EpicBoard passed needs.length (line 138 at 37a00c8).',
    preconditions: 'Signed in on the 15-action rehearsal fixture (Checkout demo capture).',
    masked: 'peer_id=••••7a1f',
    assertion: 'v2.6.0 baseline: badge capped at 3; pending plan approval hidden.',
    code: '// EpicBoard.tsx:88, 138 (at 37a00c8)\nconst needs = v2.needsYou(state, viewer); // max ?? 3\n<Header forYouCount={needs.length} />',
    hotspot: { left: 72, top: 4, width: 16, height: 10, label: 'For you 3 badge' },
  },
  'fy-v26-jump': {
    title: 'Jump to first task',
    img: 'ab-task-board',
    action: 'Click the For-you badge in v2.6.0.',
    expected: 'Opens a grouped list of all pending actions.',
    observed: 'Badge click jumped straight to needs[0] (EpicBoard.tsx:128 at 37a00c8).',
    preconditions: 'At least one open question exists on the Epic.',
    masked: 'peer_id=••••7a1f',
    assertion: 'v2.6.0 behaviour replaced by D09 in v2.7.0.',
    code: '// EpicBoard.tsx:128 (at 37a00c8)\nonForYouClick={() => openItem(needs[0])}',
    hotspot: { left: 14, top: 18, width: 70, height: 22, label: 'Jumped straight to needs[0]' },
  },
  'fy-v26-hidden': {
    title: 'Plan approval hidden',
    img: 'ab-epic-board',
    action: 'Check whether a pending plan approval appears in Needs you.',
    expected: 'Plan approval is listed prominently and never hidden behind questions.',
    observed: 'In the 11-task walkthrough rehearsal Engineering saw 3 of 15 grouped actions; pending plan approval was invisible.',
    preconditions: '11 open questions, 10 proposed links, 1 pending plan approval.',
    masked: 'peer_id=••••7a1f',
    assertion: 'Known v2.6.0 defect documented in roadmap & agent finding.',
    code: '// needs-you.ts:136\nreturn items.slice(0, max); // hides item #4+',
    hotspot: { left: 58, top: 16, width: 38, height: 28, label: 'Only 3 of 15 actions shown' },
  },
  'fy-v27-badge': {
    title: 'Full total badge',
    img: null,
    action: 'Open the Epic board in v2.7.0 with needsYou(..., { max: Infinity }).',
    expected: 'Badge displays the complete list total in the unit agreed under U12.',
    observed: '15-action fixture reachable via #311; badge unit awaits U12 confirmation (OR-4).',
    preconditions: 'v2.7.0 build on staging · 15-action fixture.',
    masked: 'peer_id=••••8c20',
    assertion: 'expect(badge).toBeVisible() — Passed (exact unit blocked by U12)',
    code: '// EpicBoard.tsx (v2.7.0 · #301)\nconst needs = v2.needsYou(state, viewer, { max: Infinity });',
    hotspot: null,
  },
  'fy-v27-list': {
    title: 'Grouped For-you list',
    img: null,
    action: 'Click the For-you badge to open ForYou.tsx.',
    expected: 'Grouped dialog opens: Plan review, Questions by task, Task reviews, Suggested dependencies, Changes to your work.',
    observed: 'All 15 actions reachable on the fixture; Plan review listed first; keyboard Tab + Enter passes (#304).',
    preconditions: 'ForYou.tsx dialog mounted (OR-2 · #304).',
    masked: 'peer_id=••••8c20',
    assertion: 'expect(dialog.getByRole("heading", { name: "Plan review" })).toBeVisible() — Passed',
    code: '// ForYou.tsx (#304)\nawait page.getByRole("button", { name: /For you/i }).click();\nawait expect(page.getByText("Plan review")).toBeVisible();',
    hotspot: null,
  },
  'fy-v27-plan': {
    title: 'Open brief at Approvals',
    img: null,
    action: 'Click "Approve the plan" inside For you.',
    expected: 'Opens BriefPanel focused directly on Approvals (reviewPlan focus).',
    observed: 'Navigates to BriefPanel Approvals (#305). Tab label changed from "Open brief" to "Plan review" (#302 / 7d3f0b2).',
    preconditions: 'Plan Contract awaiting approval (OR-3 · #305).',
    masked: 'peer_id=••••8c20',
    assertion: 'expect(page.getByRole("tab", { name: "Plan review" })).toBeVisible() — Passed',
    code: '// BriefPanel.tsx (#305)\nawait page.getByRole("button", { name: "Approve the plan" }).click();\nawait expect(page.getByTestId("brief-approvals")).toBeVisible();',
    hotspot: null,
  },
  'fy-v27-link': {
    title: 'Confirm suggested link',
    img: null,
    action: 'Confirm or reject a suggested dependency inside the For-you list.',
    expected: 'Inline confirmation updates the link without leaving For you.',
    observed: 'Merged in #306 (OR-3) but missing from production v2.7.0 deploy; flagged for verification.',
    preconditions: 'Suggested link "OR-5 before OR-6" proposed by Theo’s agent.',
    masked: 'peer_id=••••8c20',
    assertion: 'Staging passed (#306); Production verification pending (reconciliation gap).',
    code: '// useLinkReview.ts (#306)\nawait page.getByRole("button", { name: "Confirm link" }).click();',
    hotspot: null,
  },
  'so-task': {
    title: 'Task summary & slots',
    img: 'ab-task-board',
    action: 'Open the task summary card with approval slots.',
    expected: 'Shows OPEN · BLOCKS APPROVAL and required product/engineering slots.',
    observed: 'Rendered cleanly on Checkout demo fixture (M0/M1 e2e passed).',
    preconditions: 'Yjs Epic document synced; M1 Plan Contract active.',
    masked: 'doc_id=••••4f11',
    assertion: 'expect(page.getByText("BLOCKS APPROVAL")).toBeVisible() — Passed',
    code: 'await expect(page.getByTestId("approval-slots")).toBeVisible();',
    hotspot: { left: 16, top: 20, width: 66, height: 26, label: 'Approval slots' },
  },
  'so-comment': {
    title: 'Pinned comment thread',
    img: 'ab-comment-pin',
    action: 'Pin a review comment directly on a component.',
    expected: 'Anchored thread opens with author attribution.',
    observed: 'Comment pin anchored and persisted in append-only history.',
    preconditions: 'Reviewer viewing task summary.',
    masked: 'doc_id=••••4f11',
    assertion: 'expect(thread).toContainText("author") — Passed',
    code: 'await page.getByTestId("pin-comment").click();',
    hotspot: { left: 48, top: 34, width: 36, height: 28, label: 'Pinned comment thread' },
  },
  'so-change': {
    title: 'Agent change card',
    img: 'ab-change-card',
    action: 'Inspect the coding agent’s proposed change card and diff.',
    expected: 'Diff is attributed to the coding agent; agent cannot self-approve.',
    observed: 'Change card rendered diff and left approval slots to humans.',
    preconditions: 'agent-board watch / reply loop wrote a proposal.',
    masked: 'doc_id=••••4f11',
    assertion: 'expect(changeCard.getByText("Proposed")).toBeVisible() — Passed',
    code: 'await expect(page.getByTestId("agent-change-card")).toBeVisible();',
    hotspot: { left: 20, top: 30, width: 62, height: 34, label: 'Agent change card diff' },
  },
  'so-decision': {
    title: 'Decision added',
    img: 'ab-decision',
    action: 'Record the human decision in the task summary.',
    expected: 'Decision appears with author and timestamp in append-only log.',
    observed: 'Decision stored and visible on the summary card.',
    preconditions: 'Human reviewer confirmed the change.',
    masked: 'doc_id=••••4f11',
    assertion: 'expect(page.getByTestId("decision-entry")).toBeVisible() — Passed',
    code: 'await expect(page.getByTestId("decision-entry")).toBeVisible();',
    hotspot: { left: 18, top: 44, width: 64, height: 22, label: 'Recorded decision' },
  },
  'so-approved': {
    title: 'Task approved',
    img: 'ab-approved',
    action: 'Sign dual product and engineering approvals.',
    expected: 'Signed approval records both authors in append-only history (M0).',
    observed: 'Dual approval recorded cleanly.',
    preconditions: 'No blocking questions open.',
    masked: 'sig=••••91e2',
    assertion: 'expect(page.getByText("Approved")).toBeVisible() — Passed',
    code: 'await expect(page.getByTestId("approval-status")).toHaveText("Approved");',
    hotspot: { left: 22, top: 24, width: 56, height: 22, label: 'Signed approval' },
  },
  'so-still-ok': {
    title: 'Changed since approval',
    img: 'ab-still-ok',
    action: 'Edit an approved section and verify the Still OK prompt.',
    expected: 'Shows "Changed since approval", inline diff, and Still OK prompt for each approver (M1).',
    observed: 'Diff and Still OK prompt triggered for each prior approver.',
    preconditions: 'Edit applied after initial dual approval.',
    masked: 'sig=••••91e2',
    assertion: 'expect(page.getByRole("button", { name: "Still OK" })).toBeVisible() — Passed',
    code: 'await expect(page.getByRole("button", { name: "Still OK" })).toBeVisible();',
    hotspot: { left: 54, top: 58, width: 34, height: 18, label: 'Still OK prompt' },
  },
  'so-reapproved': {
    title: 'Approved again',
    img: 'ab-reapproved',
    action: 'Confirm Still OK from both approvers.',
    expected: 'Append-only history preserves both the original and renewed approvals.',
    observed: 'Both approvers confirmed; prior approval retained in history.',
    preconditions: 'Still OK confirmed by Product and Engineering.',
    masked: 'sig=••••94b8',
    assertion: 'expect(historyEntries).toHaveCount(2) — Passed',
    code: 'await expect(page.getByTestId("approval-history")).toHaveCount(2);',
    hotspot: { left: 20, top: 26, width: 60, height: 24, label: 'Re-approved by both' },
  },
  'tm-controls': {
    title: 'Controls clear cards at 40%',
    img: 'ab-epic-board',
    action: 'Zoom the task map to 40–41% with workspace tabs visible.',
    expected: 'Arrange and zoom controls sit clear of the bottom card row.',
    observed: 'Workspace tabs (#302) pushed the map down so controls overlapped cards at 40%; Hotfix #309 restored clearance in production.',
    preconditions: 'Workspace tabs enabled on EpicBoard.',
    masked: 'zoom=41%',
    assertion: 'expect(controlsBox.top).toBeGreaterThan(lastCardBox.bottom) — Passed after #309',
    code: '// Regression test · task-map (#309)\nawait setZoom(page, 0.4);\nexpect(controls.top).toBeGreaterThan(bottomCard.bottom);',
    hotspot: { left: 74, top: 80, width: 22, height: 16, label: 'Controls at 41% zoom' },
  },
}

const DIFFS = [
  {
    id: 'diff-list',
    featureId: 'for-you',
    caseId: 'case-01',
    stepId: 'fy-v27-list',
    title: 'Grouped For-you list replaces jump-to-first-item',
    category: 'Routing & actions',
    severity: 'intended',
    beforeImg: 'ab-epic-board',
    afterImg: null,
    removedImg: 'ab-task-board',
    beforeLabel: 'v2.6.0 · "For you 3" jumps to needs[0]',
    afterLabel: 'v2.7.0 · Complete grouped For-you dialog (#304)',
    summary: 'Badge click opens the grouped For-you dialog (Plan review, Questions by task, Task reviews, Suggested dependencies, Changes to your work) instead of jumping straight to needs[0].',
    functionalStatus: 'Passed (15-action fixture)',
    box: { left: 68, top: 4, width: 22, height: 14, label: 'For-you trigger' },
    links: [
      { type: 'evolution', id: 'v2.7.0', label: 'Release v2.7.0 (projected)', meta: 'Orientation: For you, Story & Workshop' },
      { type: 'evolution', id: 'PR-304', label: 'PR #304 · For you opens complete grouped list', meta: 'Merged · Kai · OR-2' },
      { type: 'tasks', id: 'OR-2', label: 'OR-2 · Open For you as a complete list', meta: 'Live in production · Kai' },
      { type: 'plan', id: 'D09', label: 'Decision D09 · The badge opens the full list', meta: 'Agreed · Ines & Kai' },
    ],
    agentAnalysis: {
      facts: [
        'Decision D07 and D09 agreed that needsYou returns every item and clicking the badge opens the grouped For-you list.',
        'PR #301 (OR-1 · Theo) removed the max ?? 3 cap in EpicBoard via needsYou(state, viewer, { max: Infinity }).',
        'PR #304 (OR-2 · Kai) implemented ForYou.tsx; all 15 actions on the rehearsal fixture are now reachable.',
      ],
      hypotheses: [
        'This routing change matches D07/D09 and can be accepted independently of the "Open brief" → "Plan review" label change.',
      ],
      options: [
        'Classify as Expected change and link to OR-2 / PR #304.',
      ],
    },
  },
  {
    id: 'diff-label',
    featureId: 'for-you',
    caseId: 'case-01',
    stepId: 'fy-v27-plan',
    title: 'Button label changed ("Open brief" → "Plan review")',
    category: 'Content & styling',
    severity: 'review',
    beforeImg: 'ab-epic-board',
    afterImg: null,
    beforeLabel: 'v2.6.0 · Dashboard button says "Open brief"',
    afterLabel: 'v2.7.0 · Workspace tab says "Plan review"',
    summary: 'Unmatched commit 7d3f0b2 ("Rename brief button") changed the tab label alongside #302. DashboardPanel.tsx:149 still says "Open brief" in the working tree (open Brief v2 question).',
    functionalStatus: 'Passed (visual/copy diff)',
    box: { left: 16, top: 8, width: 22, height: 12, label: '"Open brief" → "Plan review"' },
    links: [
      { type: 'evolution', id: 'v2.7.0', label: 'Release v2.7.0 (projected)', meta: 'Flags unmatched commit 7d3f0b2' },
      { type: 'evolution', id: 'PR-304', label: 'PR #302 / PR #304 · Orientation workspaces', meta: 'Ines (#302) & Kai (#304)' },
      { type: 'tasks', id: 'OR-3', label: 'OR-3 · Open each item at its object', meta: 'Partly deployed · Kai' },
      { type: 'brief', id: 'v2', label: 'Brief v2 · Open question on dashboard label', meta: 'Should dashboard button also say "Plan review"?' },
    ],
    agentAnalysis: {
      facts: [
        'Commit 7d3f0b2 ("Rename brief button") is unattributed with no PR and renamed the workspace tab to "Plan review".',
        'PR #302 (Ines) introduced the Story, Workshop, Brief vN, Plan review, and Task map workspace tabs.',
        'DashboardPanel.tsx:149 in the working tree still renders "Open brief", creating a copy mismatch with the new tab.',
      ],
      hypotheses: [
        'The "Plan review" tab label was intentional for #302, but the dashboard button was missed and needs a small follow-up.',
      ],
      options: [
        'Classify as Expected change (linked to #302) with a follow-up to rename the dashboard button.',
        'Or classify as Unexpected regression if Product wants to revert to "Open brief".',
      ],
    },
  },
  {
    id: 'diff-confirm-link',
    featureId: 'for-you',
    caseId: 'case-02',
    stepId: 'fy-v27-link',
    title: 'Confirm suggested link inside For you (#306 missing in prod)',
    category: 'UI structure',
    severity: 'review',
    beforeImg: 'ab-epic-board',
    afterImg: null,
    beforeLabel: 'v2.6.0 · Confirm link in landing preview only',
    afterLabel: 'v2.7.0 · Inline link confirmation (#306 · missing in prod)',
    summary: 'PR #306 merged inline suggested-link confirmation for OR-3, but reconciliation found #306 missing from the production v2.7.0 deploy. Flagged for verification.',
    functionalStatus: 'Staging passed · Prod missing #306',
    box: { left: 56, top: 24, width: 38, height: 18, label: 'Confirm link action' },
    links: [
      { type: 'evolution', id: 'v2.7.0', label: 'Release v2.7.0 reconciliation', meta: '#306 missing from production deploy' },
      { type: 'tasks', id: 'OR-3', label: 'OR-3 · Open each item at its object', meta: 'Partly deployed · Kai (#305, #306)' },
    ],
    agentAnalysis: {
      facts: [
        'PR #306 (useLinkReview.ts) merged into build/v2 for OR-3.',
        'Production v2.7.0 reconciliation shows #306 is absent from production, leaving OR-3 partly deployed.',
      ],
      hypotheses: [
        'Cherry-picking or deploying #306 to main will bring production in sync with staging.',
      ],
      options: [
        'Mark as Needs investigation / Deferred until #306 reaches production and v2-team e2e capture is recorded.',
      ],
    },
  },
  {
    id: 'diff-timestamp',
    featureId: 'still-ok',
    caseId: 'case-05',
    stepId: 'so-reapproved',
    title: 'Peer sync timestamp & approval state on Checkout demo fixture',
    category: 'Dynamic content',
    severity: 'dynamic',
    beforeImg: 'ab-still-ok',
    afterImg: 'ab-reapproved',
    beforeLabel: 'ab-still-ok · Changed since approval',
    afterLabel: 'ab-reapproved · Approved again by both approvers',
    summary: 'Real M0/M1 captures on the Checkout demo fixture. Relative sync timestamps change on every run and can be scoped with an ignore rule independently of approval status.',
    functionalStatus: 'Passed (M0/M1 e2e)',
    box: { left: 18, top: 20, width: 42, height: 16, label: 'Sync timestamp region' },
    links: [
      { type: 'evolution', id: 'v2.6.0', label: 'Baseline v2.6.0 · M0/M1', meta: 'Real verified M0/M1 behaviour' },
      { type: 'plan', id: 'D08', label: 'Decision D08 · Reading leaves items outstanding', meta: 'Agreed · You' },
    ],
    agentAnalysis: {
      facts: [
        'Both ab-still-ok.png and ab-reapproved.png were captured on 2026-12-15 (f8a6fdc) on the Checkout demo fixture.',
        'Append-only history preserves both approvals and shows authorship on every change.',
      ],
      hypotheses: [
        'Scoping an ignore rule on [data-testid="sync-timestamp"] avoids false positives without masking the Still OK prompt.',
      ],
      options: [
        'Classify as Dynamic content and save a scoped ignore rule.',
      ],
    },
  },
  {
    id: 'diff-zoom-controls',
    featureId: 'task-map',
    caseId: 'case-06',
    stepId: 'tm-controls',
    title: 'Task-map controls clear cards at 40% zoom (Hotfix #309)',
    category: 'Layout & regression',
    severity: 'intended',
    beforeImg: 'ab-epic-board',
    afterImg: 'ab-epic-board',
    beforeLabel: 'v2.6.0 · Controls bottom-right at 41% zoom',
    afterLabel: 'v2.7.0 + #309 · Clearance restored above workspace tabs',
    summary: 'Workspace tabs (#302) pushed the task map down so zoom controls overlapped the bottom card row at 40%. Hotfix #309 fixed it in production.',
    functionalStatus: 'Passed after #309',
    box: { left: 74, top: 80, width: 22, height: 16, label: 'Arrange & zoom controls' },
    links: [
      { type: 'evolution', id: 'v2.7.0', label: 'Release v2.7.0 · Hotfix #309', meta: 'Deployed to production · Kai' },
      { type: 'evolution', id: 'candidate', label: 'Candidate v2.7.1-rc.1', meta: 'Lena · readiness check' },
    ],
    agentAnalysis: {
      facts: [
        'Walkthrough rehearsal observed controls overlapping cards at 40% zoom when workspace tabs pushed the task map down.',
        'Hotfix #309 (Kai) restored clearance in production.',
      ],
      hypotheses: [
        'Regression is resolved in production; keep the 40% zoom check in the automated suite.',
      ],
      options: [
        'Keep classified as Expected change (hotfix verified).',
      ],
    },
  },
]

const CLASSIFICATIONS = [
  { id: 'open', label: 'Open · Needs review', tone: 'amber' },
  { id: 'expected', label: 'Expected change', tone: 'green' },
  { id: 'regression', label: 'Unexpected regression', tone: 'red' },
  { id: 'investigate', label: 'Needs investigation', tone: 'purple' },
  { id: 'dynamic', label: 'Dynamic content (rule)', tone: 'blue' },
  { id: 'test-problem', label: 'Test problem', tone: 'amber' },
  { id: 'deferred', label: 'Deferred issue', tone: 'neutral' },
]

function makeDefaultLocal() {
  return {
    viewMode: 'journey',
    filter: 'all',
    search: '',
    comparisonRef: 'baseline-v2.6.0',
    mode: 'canvas',
    activeFeature: null,
    selectedBranch: null,
    showInlineBaseline: false,
    compareDiffId: 'diff-label',
    compareMode: 'side',
    sliderPos: 52,
    overlayOpacity: 55,
    pinMode: false,
    pendingPin: null,
    drawer: null,
    modal: null,
    importedPartial: false,
    loadedInEmpty: false,
    reviews: {
      'diff-list': { status: 'open', note: '', owner: '' },
      'diff-label': { status: 'open', note: '', owner: '' },
      'diff-confirm-link': { status: 'investigate', note: '#306 missing from production deploy', owner: 'Kai' },
      'diff-timestamp': { status: 'open', rule: '' },
      'diff-zoom-controls': { status: 'expected', note: 'Fixed by hotfix #309 in production', owner: 'Kai' },
    },
    baselineHistory: [
      {
        version: 'v2.6.0',
        approvedBy: 'Theo & You',
        date: '2026-12-18',
        reason: 'Approved baseline (37a00c8): M0 history/authorship and M1 Plan Contract dual approval.',
        active: true,
      },
    ],
    pins: {
      'diff-label': [
        {
          id: 'p1',
          x: 24,
          y: 12,
          author: 'Ines',
          text: 'Commit 7d3f0b2 renamed the tab to "Plan review", while DashboardPanel.tsx:149 still says "Open brief".',
        },
      ],
    },
    agentFindings: {},
    pendingAgentRequest: null,
    gapProposals: {},
  }
}

export function mount(root, ctx) {
  const esc = ctx.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])))
  const capture = ctx.capture || ((name) => `../captures/${name}.png`)
  const icon = ctx.icon || (() => '')
  const toast = ctx.toast || (() => {})
  const update = ctx.update || (() => {})
  const preview = ctx.preview || ((p, id) => ctx.go(p, id))

  const defaults = makeDefaultLocal()
  for (const [k, v] of Object.entries(defaults)) {
    if (ctx.local[k] === undefined) ctx.local[k] = v
  }
  const L = ctx.local

  // Sync shared labelReviewed flag on mount
  if (ctx.state?.labelReviewed && L.reviews['diff-label'].status === 'open') {
    L.reviews['diff-label'].status = 'expected'
    L.reviews['diff-label'].note = 'Expected change linked to #302; follow-up to rename dashboard button'
  } else if (ctx.state && ctx.state.labelReviewed === false && L.reviews['diff-label'].status === 'expected') {
    L.reviews['diff-label'].status = 'open'
  }

  // Handle route IDs (new CASE.md keys + trivial old aliases)
  const routeId = (ctx.id || '').trim()
  if (routeId === 'plan-review-label' || routeId === 'label') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-label'
  } else if (routeId === 'list' || routeId === 'grouped-list') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-list'
  } else if (routeId === 'link-confirm') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-confirm-link'
  } else if (routeId === 'controls') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-zoom-controls'
  } else if (routeId === 'for-you' || routeId === 'approval') {
    L.mode = 'canvas'
    L.activeFeature = 'for-you'
  } else if (routeId === 'still-ok' || routeId === 'preferences') {
    L.mode = 'canvas'
    L.activeFeature = 'still-ok'
  } else if (routeId === 'task-map' || routeId === 'audit') {
    L.mode = 'canvas'
    L.activeFeature = 'task-map'
  }

  let canvasCtrl = null
  const timers = new Set()
  let lastScenario = ctx.state?.scenario || 'delivery'

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id)
      if (!ctx.signal?.aborted) fn()
    }, ms)
    timers.add(id)
    return id
  }

  function destroyCanvas() {
    if (canvasCtrl) {
      try {
        canvasCtrl.destroy()
      } catch {
        // ignore
      }
      canvasCtrl = null
    }
  }

  if (ctx.signal) {
    ctx.signal.addEventListener('abort', () => {
      destroyCanvas()
      for (const id of timers) clearTimeout(id)
      timers.clear()
    })
  }

  function isEmptyScenario() {
    return ctx.state?.scenario === 'empty' && !L.loadedInEmpty && !L.importedPartial
  }

  function isPlanningScenario() {
    return ctx.state?.scenario === 'planning' && !L.importedPartial
  }

  function activeBaseline() {
    return L.baselineHistory.find((b) => b.active) || L.baselineHistory[0]
  }

  function currentRef() {
    return COMPARISON_REFS.find((r) => r.id === L.comparisonRef) || COMPARISON_REFS[0]
  }

  function getDiffById(id) {
    return DIFFS.find((d) => d.id === id) || DIFFS[1]
  }

  function reviewMeta(diffId) {
    const r = L.reviews[diffId] || { status: 'open', note: '', owner: '' }
    const cls = CLASSIFICATIONS.find((c) => c.id === r.status) || CLASSIFICATIONS[0]
    return { ...r, ...cls }
  }

  function openForYouDiffCount() {
    return ['diff-list', 'diff-label', 'diff-confirm-link'].filter((id) => L.reviews[id]?.status === 'open').length
  }

  function buildFeatures() {
    const planning = isPlanningScenario()
    const agreed = Boolean(ctx.state?.agreed)
    const chosenUnit = ctx.state?.[UNIT_STATE_KEY] || ''

    return [
      {
        id: 'for-you',
        num: 'Feature 01',
        name: 'For you',
        path: '/epic/planning-pipeline',
        description: 'Derive the complete per-person action list once, open each item where it lives, and show an agreed badge count.',
        pr: planning ? 'Brief v1' : 'PR #304',
        prId: planning ? 'v2.6.0' : 'PR-304',
        taskId: 'OR-2',
        decisionId: 'D07',
        x: 32,
        y: 28,
        w: 1050,
        freshness: planning ? 'Baseline v2.6.0 · 2026-12-18' : 'v2.7.0 projected · Captures pending',
        stale: !planning,
        hasVisualDiff: !planning && (L.reviews['diff-list'].status === 'open' || L.reviews['diff-label'].status === 'open' || L.reviews['diff-confirm-link'].status === 'investigate'),
        hasGap: true,
        matchesPr304: true,
        sharedStep: planning ? 'fy-v26-badge' : 'fy-v27-badge',
        cases: [
          {
            id: 'case-01',
            num: 'Case 01',
            title: 'Open complete grouped For-you list',
            intent: 'Ensure every pending action—including plan approvals—is reachable from For you.',
            scenario: 'Open the Planning pipeline Epic on the 15-action fixture and click the For-you badge.',
            expected: 'Grouped dialog opens with Plan review first; "Approve the plan" opens BriefPanel at Approvals.',
            observed: planning
              ? 'v2.6.0 baseline: badge capped at 3 (needs-you.ts:58); clicking jumped to needs[0] and hid plan approval.'
              : L.reviews['diff-label'].status === 'expected'
                ? '15 of 15 actions reachable (#304, #311); "Open brief" → "Plan review" classified as expected (#302).'
                : '15 of 15 actions reachable (#304); unmatched commit 7d3f0b2 renamed tab to "Plan review".',
            verdict: planning ? 'Baseline v2.6.0' : 'Passed · Review copy',
            verdictTone: planning ? 'blue' : L.reviews['diff-label'].status === 'regression' ? 'red' : L.reviews['diff-label'].status === 'open' ? 'amber' : 'green',
            branchLabel: 'Grouped list & Plan review',
            steps: planning ? ['fy-v26-badge', 'fy-v26-jump', 'fy-v26-hidden'] : ['fy-v27-badge', 'fy-v27-list', 'fy-v27-plan'],
            baselineSteps: ['fy-v26-badge', 'fy-v26-jump', 'fy-v26-hidden'],
            removedBetween: planning ? null : { after: 'fy-v27-badge', step: 'fy-v26-jump', diffId: 'diff-list' },
            stepDiffs: planning
              ? {}
              : {
                  'fy-v27-list': 'diff-list',
                  'fy-v27-plan': 'diff-label',
                },
          },
          {
            id: 'case-02',
            num: 'Case 02',
            title: 'Confirm suggested link inside For you',
            intent: 'Let teammates confirm or reject suggested dependencies without leaving the list.',
            scenario: 'Click Confirm on Theo’s agent’s suggested link ("OR-5 before OR-6") inside For you.',
            expected: 'Link updates inline; keyboard Tab + Enter works.',
            observed: planning
              ? 'Planned for OR-3 (waiting on OR-2).'
              : 'Merged in #306 (staging passed), but missing from production v2.7.0 deploy.',
            verdict: planning ? 'Planned · OR-3' : 'Verify in prod (#306)',
            verdictTone: planning ? 'blue' : 'amber',
            branchLabel: 'Confirm suggested link',
            steps: planning ? ['fy-v26-badge', 'fy-v26-jump'] : ['fy-v27-badge', 'fy-v27-list', 'fy-v27-link'],
            baselineSteps: ['fy-v26-badge', 'fy-v26-jump'],
            stepDiffs: planning ? {} : { 'fy-v27-link': 'diff-confirm-link' },
          },
          {
            id: 'case-03',
            num: 'Case 03',
            title: 'Badge equals list total in agreed unit (U12)',
            intent: 'Guarantee the badge number matches the list total in a unit Product and Engineering agree on.',
            scenario: 'Load the 15-action fixture (#311) with a task holding 3 open questions and a pending plan approval.',
            expected: agreed
              ? `Agreed U12 unit: ${chosenUnit || 'Each action once'}. Badge matches list total.`
              : chosenUnit
                ? `Proposed unit "${chosenUnit}" awaiting Theo’s Engineering confirmation (U12).`
                : 'Undecided: does a task with three questions add 1 or 3 to the badge? (U12 blocks OR-4.)',
            observed: planning
              ? 'Blocked by U12. No PRs yet.'
              : 'PR #311 merged the count fixture in v2.7.1-rc.1 ahead of U12; OR-4 remains blocked.',
            verdict: agreed ? 'U12 agreed · Ready' : 'Blocked by U12',
            verdictTone: agreed ? 'green' : 'purple',
            branchLabel: 'Badge unit (OR-4 · U12)',
            isGap: true,
            gapTaskId: 'OR-4',
            gapDecisionId: 'count',
            states: [
              { label: agreed ? 'U12: Confirmed' : 'U12: Open decision', tone: agreed ? 'green' : 'amber' },
              { label: planning ? 'Implemented: Not started' : 'Fixture merged (#311 · rc.1)', tone: 'blue' },
              { label: 'Verified: Blocked by U12', tone: 'purple' },
            ],
            steps: [],
            baselineSteps: [],
            stepDiffs: {},
          },
          {
            id: 'case-04',
            num: 'Case 04',
            title: 'Second role sees only its actions (OR-6)',
            intent: 'Verify Engineering sees only its pending items and never misses a plan approval.',
            scenario: 'Join the Epic as a second peer (Engineering) and check For you + badge total.',
            expected: 'Badge equals Engineering’s action total; Product-only actions are excluded.',
            observed: 'No recorded run yet (owned by Lena; v2-team e2e timed out on v2.7.1-rc.1 when second peer joined).',
            verdict: 'No recorded run · OR-6',
            verdictTone: 'amber',
            branchLabel: 'Second role (OR-6)',
            isGap: true,
            gapTaskId: 'OR-6',
            gapDecisionId: 'D07',
            states: [
              { label: 'Planned · Feeds T6.1', tone: 'green' },
              { label: 'Owner: Lena', tone: 'blue' },
              { label: 'Tested: No recorded run', tone: 'amber' },
            ],
            steps: [],
            baselineSteps: [],
            stepDiffs: {},
          },
        ],
      },
      {
        id: 'still-ok',
        num: 'Feature 02',
        name: 'Approve, change, Still OK',
        path: '/epic/planning-pipeline/task',
        description: 'Real, verified M0/M1 behaviour: append-only history, authorship on every change, and Still OK re-approval when content changes after approval.',
        pr: 'M0 / M1',
        prId: 'v2.6.0',
        taskId: 'OR-1',
        decisionId: 'D08',
        x: 32,
        y: 660,
        w: 1050,
        freshness: L.importedPartial ? 'Partial v2-team run · 1 missing capture' : 'Verified M0/M1 e2e · Checkout demo fixture',
        stale: L.importedPartial,
        hasVisualDiff: L.reviews['diff-timestamp'].status === 'open',
        hasGap: L.importedPartial,
        matchesPr304: false,
        sharedStep: 'so-task',
        cases: [
          {
            id: 'case-05',
            num: 'Case 05',
            title: 'Dual approval, post-approval edit, and Still OK',
            intent: 'Keep both approvals in append-only history and raise Still OK for each approver after an edit.',
            scenario: 'Approve task, edit summary after approval, review diff, and confirm Still OK from both approvers.',
            expected: 'Both approvals preserved; authorship shown on every change; Still OK clears only after re-approval.',
            observed: L.importedPartial
              ? 'Functional M0/M1 assertions passed; Step 07 capture missing from partial v2-team import.'
              : 'All M0/M1 assertions pass (captured on Checkout demo fixture · f8a6fdc).',
            verdict: L.importedPartial ? 'Passed · Missing capture' : 'Passed · Verified M0/M1',
            verdictTone: L.importedPartial ? 'blue' : 'green',
            branchLabel: 'M0/M1 Still OK cycle',
            steps: ['so-task', 'so-comment', 'so-change', 'so-decision', 'so-approved', 'so-still-ok', 'so-reapproved'],
            baselineSteps: ['so-task', 'so-approved', 'so-still-ok', 'so-reapproved'],
            missingCaptureStep: L.importedPartial ? 'so-reapproved' : null,
            stepDiffs: { 'so-reapproved': 'diff-timestamp' },
          },
        ],
      },
      {
        id: 'task-map',
        num: 'Feature 03',
        name: 'Task map & release readiness',
        path: '/epic/planning-pipeline/map',
        description: 'Zoom clearance regression at 40% (#309), PPTX attachments (1 MB limit · #307), and v2.7.1-rc.1 staging readiness.',
        pr: planning ? 'v2.6.0' : 'Hotfix #309',
        prId: planning ? 'v2.6.0' : 'candidate',
        taskId: 'OR-6',
        decisionId: 'D07',
        x: 1120,
        y: 28,
        w: 440,
        freshness: planning ? 'Baseline v2.6.0 · 41% zoom' : 'rc.1 failed · Preview on v2.7.0',
        stale: !planning,
        hasVisualDiff: false,
        hasGap: true,
        matchesPr304: false,
        sharedStep: null,
        cases: [
          {
            id: 'case-06',
            num: 'Case 06',
            title: 'Controls clear the cards at 40%',
            intent: 'Keep Arrange and zoom controls clear of the bottom card row when workspace tabs are shown.',
            scenario: 'Zoom the task map to 40–41% with Story/Workshop/Brief/Plan review/Task map tabs active.',
            expected: 'Zoom controls never overlap the bottom card row.',
            observed: planning
              ? 'Baseline capture (ab-epic-board) shows controls bottom-right at 41% zoom.'
              : 'Tabs (#302) caused overlap at 40%; Hotfix #309 restored clearance in production.',
            verdict: planning ? 'Baseline · 41%' : 'Passed after #309',
            verdictTone: 'green',
            branchLabel: 'Zoom clearance (#309)',
            steps: ['tm-controls'],
            baselineSteps: ['tm-controls'],
            stepDiffs: planning ? {} : { 'tm-controls': 'diff-zoom-controls' },
          },
          {
            id: 'case-07',
            num: 'Case 07',
            title: 'v2.7.1-rc.1 second-peer e2e readiness',
            intent: 'Verify v2-team e2e passes with two peers before promoting v2.7.1-rc.1.',
            scenario: 'Run v2-team e2e on staging build of v2.7.1-rc.1 (#311, #312).',
            expected: 'Second peer joins and syncs within timeout; all captures recorded.',
            observed: planning
              ? 'No release candidate yet.'
              : 'Staging build of v2.7.1-rc.1 failed: v2-team e2e timed out when a second peer joined. Preview stays on v2.7.0 (Lena).',
            verdict: planning ? 'Not started' : 'RC failed · Staging',
            verdictTone: planning ? 'neutral' : 'red',
            branchLabel: 'v2.7.1-rc.1 (Lena)',
            isGap: true,
            gapTaskId: 'OR-6',
            gapDecisionId: 'D07',
            states: [
              { label: 'Candidate: v2.7.1-rc.1', tone: 'blue' },
              { label: 'Owner: Lena', tone: 'neutral' },
              { label: planning ? 'Awaiting build' : 'v2-team e2e timed out', tone: planning ? 'neutral' : 'red' },
            ],
            steps: [],
            baselineSteps: [],
            stepDiffs: {},
          },
        ],
      },
    ]
  }

  function featureMatchesFilter(feat) {
    const q = L.search.trim().toLowerCase()
    if (q) {
      const hay = [
        feat.name,
        feat.path,
        feat.description,
        feat.pr,
        feat.taskId,
        ...feat.cases.flatMap((c) => [c.title, c.intent, c.scenario, ...c.steps.map((s) => STEP_META[s]?.title || s)]),
      ]
        .join(' ')
        .toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (L.filter === 'visual') return feat.hasVisualDiff
    if (L.filter === 'gaps') return feat.hasGap
    if (L.filter === 'stale') return feat.stale
    if (L.filter === 'pr304') return feat.matchesPr304
    return true
  }

  function setDiffStatus(diffId, status, extra = {}) {
    const prev = L.reviews[diffId] || {}
    L.reviews[diffId] = { ...prev, status, ...extra }
    if (diffId === 'diff-label') {
      const reviewed = status !== 'open'
      if (Boolean(ctx.state?.labelReviewed) !== reviewed) {
        update({ labelReviewed: reviewed })
      }
    }
    const cls = CLASSIFICATIONS.find((c) => c.id === status)
    toast(`${getDiffById(diffId).title}: ${cls ? cls.label : status}`)
  }

  function runAgentTask(kind, targetId, title) {
    if (!ctx.state?.connected) {
      L.pendingAgentRequest = { kind, targetId, title }
      toast('Agent disconnected — connect to run automated analysis.')
      renderCurrent()
      return
    }
    L.pendingAgentRequest = null
    const job = ctx.job ? ctx.job(title) : { finish() {}, fail() {} }
    if (!job) {
      L.pendingAgentRequest = { kind, targetId, title }
      renderCurrent()
      return
    }
    if (kind === 'diff') {
      L.agentFindings[targetId] = { loading: true }
      updateInvestigateSidebar()
    } else if (kind === 'gap') {
      L.gapProposals[targetId] = { loading: true }
      renderCurrent()
    }
    schedule(() => {
      job.finish()
      if (kind === 'diff') {
        const diff = getDiffById(targetId)
        L.agentFindings[targetId] = { loading: false, ...diff.agentAnalysis }
        toast('Theo’s agent finished investigation with cited facts.')
        updateInvestigateSidebar()
      } else if (kind === 'gap') {
        L.gapProposals[targetId] = {
          loading: false,
          title: targetId === 'OR-4' ? 'Proposed e2e: For-you badge unit check (OR-4)' : 'Proposed e2e: Second-peer role check (OR-6)',
          summary:
            targetId === 'OR-4'
              ? 'Drafted v2-team spec on the 15-action fixture (#311) asserting badge equals list total once U12 is confirmed by You and Theo.'
              : 'Drafted v2-team spec joining as Engineering peer, asserting only Engineering actions appear and Plan review is listed first.',
        }
        toast(`Test proposal ready for ${targetId}.`)
        renderCurrent()
      }
    }, 750)
  }

  // ---- EMPTY STATE ----
  function renderEmpty() {
    destroyCanvas()
    root.innerHTML = `
      <div class="fm-header">
        <div class="fm-title-group">
          <span class="eyebrow">Agent Board · Planning pipeline · Empty workspace</span>
          <div class="fm-title-row">
            <h1>No journeys verified yet</h1>
          </div>
        </div>
      </div>
      <div class="fm-body" style="overflow:auto;padding:16px">
        <div class="fm-empty">
          <span class="eyebrow">Getting started</span>
          <h2>Inspect Agent Board journeys without running the app</h2>
          <p class="muted">Import a v2-team e2e report or load the v2.6.0 baseline (captured on the Checkout demo fixture) to trace For you, Still OK approvals, and coverage gaps across OR-1…OR-6.</p>
          ${
            !ctx.state?.connected
              ? `<div class="fm-banner purple" style="border:1px solid #d6c3ed;border-radius:8px;padding:10px 12px">
                  <div class="fm-banner-text">
                    <strong>Agent disconnected</strong>
                    <span>You can still import reports manually or inspect v2.6.0 captures offline.</span>
                  </div>
                  <div class="fm-banner-actions">
                    <button class="btn" data-action="connect-agent">Connect agent</button>
                  </div>
                </div>`
              : ''
          }
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:4px">
            <button class="btn primary" data-action="empty-import">Import partial v2-team e2e report</button>
            <button class="btn" data-action="empty-load-sample">Load Agent Board v2.6.0 baseline</button>
            <button class="btn quiet" data-action="go" data-page="workshop" data-id="">Open Workshop ${icon('arrow')}</button>
          </div>
        </div>
      </div>
    `
  }

  // ---- CANVAS VIEW ----
  function renderStepCard(stepId, idx, feat, c, isBaselineLane = false) {
    const meta = STEP_META[stepId] || { title: stepId, action: '', img: null }
    const diffId = !isBaselineLane ? c.stepDiffs?.[stepId] : null
    const diff = diffId ? getDiffById(diffId) : null
    const rev = diffId ? reviewMeta(diffId) : null
    const isMissing = !isBaselineLane && (c.missingCaptureStep === stepId || meta.img === null)

    let cardClass = 'fm-step-card'
    if (isMissing) cardClass += ' missing-evidence'
    else if (diff) {
      if (rev.status === 'regression') cardClass += ' has-regression'
      else if (rev.status === 'expected' || rev.status === 'dynamic') cardClass += ' accepted'
      else cardClass += ' has-diff'
    }

    const diffTag =
      c.missingCaptureStep === stepId
        ? `<span class="fm-step-diff-tag purple">Missing capture · Not a failure</span>`
        : diff
          ? `<span class="fm-step-diff-tag ${rev.tone}">${esc(rev.status === 'open' ? diff.category : rev.label)}</span>`
          : meta.img === null
            ? `<span class="fm-step-diff-tag purple">Capture pending</span>`
            : ''

    return `
      <button class="${cardClass}" data-node="step" data-action="${diff ? 'open-diff' : 'open-replay'}" data-diff="${esc(diffId || '')}" data-case="${esc(c.id)}" data-step-idx="${idx}">
        <div class="fm-step-top">
          <span>Step 0${idx + 1}</span>
          <span>${isBaselineLane ? esc(activeBaseline().version) : isMissing ? 'Capture pending' : 'Passed'}</span>
        </div>
        <div class="fm-thumb">
          ${
            isMissing
              ? `<div class="fm-thumb-missing"><strong>${esc(PENDING_CAPTURE_LABEL)}</strong><span>${c.missingCaptureStep === stepId ? 'Functional assertion passed; screenshot omitted' : 'No v2.7.0 screenshot recorded yet'}</span></div>`
              : `<img src="${esc(capture(meta.img))}" alt="${esc(meta.title)} (Checkout demo fixture)" loading="lazy">`
          }
        </div>
        <div class="fm-step-title">${esc(meta.title)}</div>
        <div class="fm-step-action">${esc(meta.action)}</div>
        ${diffTag}
      </button>
    `
  }

  function renderFeatureCard(feat) {
    const isFocused = L.activeFeature === feat.id
    const matches = featureMatchesFilter(feat)
    const openDiffs = feat.id === 'for-you' ? openForYouDiffCount() : 0
    const planning = isPlanningScenario()

    const healthBadges = []
    if (feat.id === 'for-you') {
      healthBadges.push(`<button class="fm-health-btn green" data-node="health" data-action="open-replay" data-case="case-01" data-step-idx="0">Functional: 3 passed</button>`)
      if (!planning) {
        healthBadges.push(
          `<button class="fm-health-btn ${openDiffs > 0 ? 'amber' : 'green'}" data-node="health" data-action="open-diff" data-diff="diff-label">Visual / copy: ${openDiffs > 0 ? `${openDiffs} open` : 'Reviewed'}</button>`,
        )
      }
      healthBadges.push(`<button class="fm-health-btn purple" data-node="health" data-action="set-filter" data-filter="gaps">Gaps: OR-4 (U12) · OR-6</button>`)
    } else if (feat.id === 'still-ok') {
      healthBadges.push(`<button class="fm-health-btn green" data-node="health" data-action="open-replay" data-case="case-05" data-step-idx="0">M0/M1 e2e: Passed</button>`)
      if (L.importedPartial) {
        healthBadges.push(`<button class="fm-health-btn purple" data-node="health" data-action="open-replay" data-case="case-05" data-step-idx="6">Missing capture: Step 07</button>`)
      } else {
        healthBadges.push(`<button class="fm-health-btn green" data-node="health" data-action="open-diff" data-diff="diff-timestamp">Checkout demo fixture</button>`)
      }
    } else {
      healthBadges.push(`<button class="fm-health-btn ${planning ? 'green' : 'red'}" data-node="health" data-action="go" data-page="evolution" data-id="candidate">${planning ? 'Zoom 41% · Baseline' : 'v2.7.1-rc.1 failed'}</button>`)
    }
    healthBadges.push(`<span class="fm-badge">${esc(feat.freshness)}</span>`)

    let bodyHtml = ''
    if (L.viewMode === 'journey' && feat.sharedStep) {
      const branchPills = feat.cases
        .map(
          (c) =>
            `<button class="fm-branch-pill ${L.selectedBranch === c.id ? 'active' : ''}" data-node="branch" data-action="select-branch" data-branch="${esc(c.id)}">${esc(c.branchLabel)}</button>`,
        )
        .join('')

      const branchesHtml = feat.cases
        .map((c) => {
          const highlighted = L.selectedBranch === c.id
          const dimmed = L.selectedBranch && L.selectedBranch !== c.id
          if (c.isGap) {
            const prop = L.gapProposals[c.gapTaskId]
            return `
              <div class="fm-branch-row gap-branch ${highlighted ? 'highlighted' : ''} ${dimmed ? 'dimmed' : ''}" data-branch-row="${esc(c.id)}">
                <div class="fm-branch-meta">
                  <div>
                    <small>${esc(c.num)}</small>
                    <div><strong>${esc(c.title)}</strong></div>
                  </div>
                  <span class="fm-badge ${c.verdictTone}">${esc(c.verdict)}</span>
                </div>
                <div class="fm-gap-card">
                  <div style="flex:1 1 240px">
                    <div style="font-size:12.5px"><strong>Expected:</strong> ${esc(c.expected)}</div>
                    <div class="muted" style="font-size:12px">${esc(c.observed)}</div>
                    <div class="fm-gap-states">
                      ${c.states.map((s) => `<span class="fm-badge ${s.tone}">${esc(s.label)}</span>`).join('')}
                    </div>
                    ${
                      prop
                        ? `<div class="fm-agent-box" style="margin-top:8px;padding:8px 10px">
                            <strong>${prop.loading ? 'Drafting test proposal…' : esc(prop.title)}</strong>
                            ${prop.loading ? '' : `<span>${esc(prop.summary)}</span>`}
                          </div>`
                        : ''
                    }
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px">
                    <button class="btn" data-node="btn" data-action="propose-test" data-gap="${esc(c.gapTaskId)}">Request test proposal</button>
                    <button class="btn quiet" data-node="btn" data-action="go" data-page="tasks" data-id="${esc(c.gapTaskId)}">Open ${esc(c.gapTaskId)} ${icon('arrow')}</button>
                    <button class="btn quiet" data-node="btn" data-action="go" data-page="plan" data-id="${esc(c.gapDecisionId)}">${c.gapDecisionId === 'count' ? 'Decide U12' : 'Plan map'} ${icon('arrow')}</button>
                  </div>
                </div>
              </div>
            `
          }

          const branchSteps = c.steps.slice(1)
          const ghostHtml = c.removedBetween
            ? `<button class="fm-ghost-step" data-node="step" data-action="open-diff" data-diff="${esc(c.removedBetween.diffId)}">
                <span>Replaced from ${esc(activeBaseline().version)}</span>
                <strong>Jump to needs[0]</strong>
                <span>${esc(reviewMeta(c.removedBetween.diffId).label)}</span>
              </button><span class="fm-arrow">→</span>`
            : ''

          return `
            <div class="fm-branch-row ${highlighted ? 'highlighted' : ''} ${dimmed ? 'dimmed' : ''}" data-branch-row="${esc(c.id)}">
              <div class="fm-branch-meta">
                <div>
                  <small>${esc(c.num)} · ${esc(c.branchLabel)}</small>
                  <div><strong>${esc(c.title)}</strong></div>
                </div>
                <div style="display:flex;flex-direction:column;gap:5px">
                  <span class="fm-badge ${c.verdictTone}">${esc(c.verdict)}</span>
                  <button class="btn quiet" style="padding:2px 6px;min-height:28px;justify-content:flex-start" data-node="btn" data-action="open-replay" data-case="${esc(c.id)}" data-step-idx="0">Replay run</button>
                </div>
              </div>
              <div class="fm-step-chain" style="overflow-x:auto">
                ${ghostHtml}
                ${branchSteps
                  .map((sId, idx) => (idx > 0 ? '<span class="fm-arrow">→</span>' : '') + renderStepCard(sId, idx + 1, feat, c, false))
                  .join('')}
              </div>
            </div>
          `
        })
        .join('')

      bodyHtml = `
        <div class="fm-branch-bar">
          <span class="eyebrow" style="margin-right:4px">Paths</span>
          <button class="fm-branch-pill ${!L.selectedBranch ? 'active' : ''}" data-node="branch" data-action="select-branch" data-branch="">All paths</button>
          ${branchPills}
        </div>
        <div class="fm-journey-graph">
          <div class="fm-journey-shared">
            ${renderStepCard(feat.sharedStep, 0, feat, feat.cases[0], false)}
            <span class="fm-arrow">→</span>
          </div>
          <div class="fm-journey-branches">
            ${branchesHtml}
          </div>
        </div>
      `
    } else {
      bodyHtml = `
        <div class="fm-case-list">
          ${feat.cases
            .map((c) => {
              if (c.isGap) {
                const prop = L.gapProposals[c.gapTaskId]
                return `
                  <div class="fm-case-box gap">
                    <div class="fm-case-info">
                      <span class="fm-badge ${c.verdictTone}">${esc(c.num)} · ${esc(c.verdict)}</span>
                      <h3>${esc(c.title)}</h3>
                      <dl>
                        <dt>Intent</dt><dd>${esc(c.intent)}</dd>
                        <dt>Scenario</dt><dd>${esc(c.scenario)}</dd>
                        <dt>Expected</dt><dd>${esc(c.expected)}</dd>
                        <dt>Observed</dt><dd>${esc(c.observed)}</dd>
                      </dl>
                    </div>
                    <div class="fm-gap-card">
                      <div>
                        <div class="fm-gap-states">
                          ${c.states.map((s) => `<span class="fm-badge ${s.tone}">${esc(s.label)}</span>`).join('')}
                        </div>
                        ${
                          prop
                            ? `<div class="fm-agent-box" style="margin-top:10px">
                                <strong>${prop.loading ? 'Drafting test proposal…' : esc(prop.title)}</strong>
                                ${prop.loading ? '' : `<span>${esc(prop.summary)}</span>`}
                              </div>`
                            : ''
                        }
                      </div>
                      <div style="display:flex;flex-wrap:wrap;gap:6px">
                        <button class="btn" data-node="btn" data-action="propose-test" data-gap="${esc(c.gapTaskId)}">Request test proposal</button>
                        <button class="btn quiet" data-node="btn" data-action="go" data-page="tasks" data-id="${esc(c.gapTaskId)}">Open ${esc(c.gapTaskId)} ${icon('arrow')}</button>
                      </div>
                    </div>
                  </div>
                `
              }
              return `
                <div class="fm-case-box">
                  <div class="fm-case-info">
                    <span class="fm-badge ${c.verdictTone}">${esc(c.num)} · ${esc(c.verdict)}</span>
                    <h3>${esc(c.title)}</h3>
                    <dl>
                      <dt>Intent</dt><dd>${esc(c.intent)}</dd>
                      <dt>Scenario</dt><dd>${esc(c.scenario)}</dd>
                      <dt>Expected</dt><dd>${esc(c.expected)}</dd>
                      <dt>Observed</dt><dd>${esc(c.observed)}</dd>
                    </dl>
                    <button class="btn" style="margin-top:6px" data-node="btn" data-action="open-replay" data-case="${esc(c.id)}" data-step-idx="0">Replay sequence</button>
                  </div>
                  <div class="fm-case-lanes">
                    ${
                      L.showInlineBaseline
                        ? `<div>
                            <div class="fm-lane-label">Comparison · ${esc(currentRef().label)}</div>
                            <div class="fm-step-chain" style="overflow-x:auto">${c.baselineSteps.map((sId, idx) => renderStepCard(sId, idx, feat, c, true)).join('')}</div>
                          </div>`
                        : ''
                    }
                    <div>
                      <div class="fm-lane-label">${planning ? 'Current baseline · v2.6.0' : `Current · ${esc(ctx.state?.release || 'v2.7.0')} (projected)`}</div>
                      <div class="fm-step-chain" style="overflow-x:auto">${c.steps.map((sId, idx) => renderStepCard(sId, idx, feat, c, false)).join('')}</div>
                    </div>
                  </div>
                </div>
              `
            })
            .join('')}
        </div>
      `
    }

    return `
      <article class="fm-feature ${isFocused ? 'focused' : ''} ${matches ? '' : 'dimmed'}" data-feature-id="${esc(feat.id)}" style="left:${feat.x}px;top:${feat.y}px;width:${feat.w}px">
        <div class="fm-feature-head">
          <div>
            <span class="eyebrow">${esc(feat.num)}</span>
            <h2>${esc(feat.name)}</h2>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${
              !planning && feat.id === 'for-you'
                ? `<button class="btn primary" data-node="btn" data-action="open-diff" data-diff="diff-label">Compare v2.6.0 vs v2.7.0</button>`
                : ''
            }
            <button class="btn" data-node="btn" data-action="preview" data-page="evolution" data-id="${esc(feat.prId)}">${esc(feat.pr)}</button>
            <button class="btn quiet" data-node="btn" data-action="go" data-page="tasks" data-id="${esc(feat.taskId)}">${esc(feat.taskId)} ${icon('arrow')}</button>
          </div>
        </div>
        <p class="fm-feature-desc">${esc(feat.description)}</p>
        <div class="fm-urls">
          <span><strong>Staging (build/v2)</strong> <code>https://staging.agent-board.example${esc(feat.path)}</code></span>
          <span><strong>Production (main)</strong> <code>https://agent-board.example${esc(feat.path)}</code></span>
        </div>
        <div class="fm-health-row">${healthBadges.join('')}</div>
        ${bodyHtml}
      </article>
    `
  }

  function renderCanvasView() {
    destroyCanvas()
    const features = buildFeatures()
    const ref = currentRef()
    const base = activeBaseline()
    const planning = isPlanningScenario()
    const openCount = planning ? 0 : openForYouDiffCount()

    root.innerHTML = `
      <div class="fm-header">
        <div class="fm-title-group">
          <span class="eyebrow">Agent Board · Planning pipeline · ${esc(ctx.state?.release || 'v2.7.0')} vs ${esc(base.version)}</span>
          <div class="fm-title-row">
            <h1>Feature map</h1>
            <span class="fm-badge ${base.version === 'v2.6.0' ? 'green' : 'blue'}">Approved baseline: ${esc(base.version)}</span>
            ${!planning ? `<span class="fm-badge ${openCount > 0 ? 'amber' : 'green'}">${openCount > 0 ? `${openCount} diffs open` : 'Diffs reviewed'}</span>` : '<span class="fm-badge blue">Planning · baseline v2.6.0 only</span>'}
          </div>
        </div>
        <div class="fm-header-actions">
          ${routeId ? `<button class="btn quiet" data-action="back">${icon('back')} Return</button>` : ''}
          <button class="btn" data-action="open-modal" data-modal="import">Import report</button>
          <button class="btn" data-action="toggle-health">Health & gaps</button>
          ${!planning ? `<button class="btn primary" data-action="open-diff" data-diff="diff-label">Compare "Plan review" label</button>` : ''}
        </div>
      </div>

      <div class="fm-toolbar">
        <div class="fm-segmented" role="tablist" aria-label="Feature map view mode">
          <button class="${L.viewMode === 'journey' ? 'active' : ''}" data-action="set-view" data-view="journey">Journey</button>
          <button class="${L.viewMode === 'cases' ? 'active' : ''}" data-action="set-view" data-view="cases">Test case</button>
        </div>

        <label class="fm-search">
          ${icon('search')}
          <input type="search" value="${esc(L.search)}" placeholder="Search features, cases, steps…" data-role="search-input">
        </label>

        <select class="fm-select" aria-label="Comparison reference" data-role="ref-select">
          ${COMPARISON_REFS.map((r) => `<option value="${esc(r.id)}" ${r.id === L.comparisonRef ? 'selected' : ''}>Compare: ${esc(r.label)}</option>`).join('')}
        </select>

        ${
          L.viewMode === 'cases'
            ? `<button class="btn ${L.showInlineBaseline ? 'primary' : ''}" data-action="toggle-inline-baseline">${L.showInlineBaseline ? 'Hide baseline lane' : 'Show baseline lane'}</button>`
            : ''
        }

        <div class="fm-filters">
          ${[
            ['all', 'All'],
            ['visual', 'Visual / copy'],
            ['gaps', 'Coverage gaps'],
            ['stale', 'Pending / stale'],
            ['pr304', 'PR #304'],
          ]
            .map(
              ([id, lbl]) =>
                `<button class="fm-chip ${L.filter === id ? 'active' : ''}" data-action="set-filter" data-filter="${id}">${lbl}</button>`,
            )
            .join('')}
        </div>
      </div>

      ${
        !ref.compatible
          ? `<div class="fm-banner amber">
              <div class="fm-banner-text">
                <strong>Incompatible comparison reference selected</strong>
                <span>${esc(ref.mismatch)} Visual pixel comparisons are disabled until conditions match.</span>
              </div>
              <div class="fm-banner-actions">
                <button class="btn primary" data-action="set-ref" data-ref="baseline-v2.6.0">Switch to compatible baseline v2.6.0</button>
              </div>
            </div>`
          : ''
      }

      ${
        L.pendingAgentRequest && !ctx.state?.connected
          ? `<div class="fm-banner purple">
              <div class="fm-banner-text">
                <strong>Pending agent request preserved: ${esc(L.pendingAgentRequest.title)}</strong>
                <span>Agent is disconnected. Connect to resume without losing your place, or continue manually.</span>
              </div>
              <div class="fm-banner-actions">
                <button class="btn primary" data-action="connect-and-retry">Connect & retry</button>
                <button class="btn quiet" data-action="dismiss-pending">Dismiss</button>
              </div>
            </div>`
          : ''
      }

      <div class="fm-body">
        <div class="fm-viewport dots" data-role="viewport">
          <div class="fm-world" data-role="world" style="width:1600px;height:1240px">
            <svg class="fm-wires" width="1600" height="1240" fill="none">
              <path d="M556 620 V660" stroke="#9aa39b" stroke-width="2" stroke-dasharray="5 5"/>
              <path d="M1082 220 H1120" stroke="#9aa39b" stroke-width="2" stroke-dasharray="5 5"/>
            </svg>
            ${features.map(renderFeatureCard).join('')}
          </div>
        </div>
        <div class="fm-drawer-host" data-role="drawer-host"></div>
      </div>
      <div class="fm-modal-host" data-role="modal-host"></div>
    `

    const viewport = root.querySelector('[data-role="viewport"]')
    const world = root.querySelector('[data-role="world"]')
    if (typeof ctx.canvas === 'function') {
      canvasCtrl = ctx.canvas(viewport, world, { width: 1600, height: 1240, fit: true })
      if (L.activeFeature) {
        const target = features.find((f) => f.id === L.activeFeature)
        if (target && typeof canvasCtrl.focus === 'function') {
          canvasCtrl.focus(target.x + target.w / 2, target.y + 220)
        }
      }
    } else {
      viewport.classList.add('fallback-scroll')
    }

    renderDrawer()
    renderModal()
  }

  function updateCanvasFilters() {
    const features = buildFeatures()
    for (const feat of features) {
      const el = root.querySelector(`[data-feature-id="${feat.id}"]`)
      if (!el) continue
      el.classList.toggle('dimmed', !featureMatchesFilter(feat))
    }
    root.querySelectorAll('.fm-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.filter === L.filter)
    })
  }

  function updateBranchSelection() {
    root.querySelectorAll('[data-action="select-branch"]').forEach((btn) => {
      btn.classList.toggle('active', (btn.dataset.branch || null) === L.selectedBranch)
    })
    root.querySelectorAll('[data-branch-row]').forEach((row) => {
      const id = row.dataset.branchRow
      row.classList.toggle('highlighted', Boolean(L.selectedBranch && L.selectedBranch === id))
      row.classList.toggle('dimmed', Boolean(L.selectedBranch && L.selectedBranch !== id))
    })
  }

  // ---- DRAWER (REPLAY OR HEALTH) ----
  function findCase(caseId) {
    for (const f of buildFeatures()) {
      const found = f.cases.find((c) => c.id === caseId)
      if (found) return { feat: f, c: found }
    }
    return null
  }

  function renderDrawer() {
    const host = root.querySelector('[data-role="drawer-host"]')
    if (!host) return
    if (!L.drawer) {
      host.innerHTML = ''
      return
    }

    if (L.drawer.type === 'health') {
      const base = activeBaseline()
      const openDiffs = openForYouDiffCount()
      host.innerHTML = `
        <aside class="fm-drawer" aria-label="Feature health and coverage">
          <div class="fm-drawer-head">
            <div>
              <span class="eyebrow">Feature health & coverage</span>
              <h3>Planning pipeline · ${esc(ctx.state?.release || 'v2.7.0')}</h3>
            </div>
            <button class="btn quiet" data-action="close-drawer" aria-label="Close drawer">${icon('close')}</button>
          </div>
          <div class="fm-drawer-body">
            <div class="fm-baseline-box">
              <span class="eyebrow">Approved baseline</span>
              <strong>${esc(base.version)} · Intact</strong>
              <p class="muted" style="font-size:12.5px">Approved ${esc(base.date)} by ${esc(base.approvedBy)}. Deploying v2.7.0 never replaces a baseline automatically.</p>
            </div>

            <div class="fm-meta-grid">
              <div><small>15-action fixture</small><strong>15 of 15 reachable</strong></div>
              <div><small>Visual / copy review</small><strong>${openDiffs} open diffs</strong></div>
              <div><small>Coverage gaps</small><strong>OR-4 (U12) · OR-6</strong></div>
              <div><small>v2.7.1-rc.1 staging</small><strong>Failed (v2-team timeout)</strong></div>
            </div>

            <div>
              <span class="eyebrow">Coverage matrix</span>
              <div class="fm-link-list" style="margin-top:8px">
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>OR-1 / OR-2 · Full For-you list</strong>
                    <small>Live in production (#301, #304) · Captures pending</small>
                  </div>
                  <button class="btn" data-action="open-diff" data-diff="diff-list">Inspect</button>
                </div>
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>OR-3 · Open each item at its object</strong>
                    <small>Partly deployed (#305 live; #306 missing in prod)</small>
                  </div>
                  <button class="btn" data-action="open-diff" data-diff="diff-confirm-link">Inspect</button>
                </div>
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>OR-4 · Badge counts agreed unit</strong>
                    <small>${ctx.state?.agreed ? 'U12 confirmed ✓' : 'Blocked by U12'} · #311 fixture in rc.1</small>
                  </div>
                  <button class="btn" data-action="go" data-page="tasks" data-id="OR-4">OR-4</button>
                </div>
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>OR-6 · Second role sees only its actions</strong>
                    <small>In progress (Lena) · No recorded run</small>
                  </div>
                  <button class="btn" data-action="propose-test" data-gap="OR-6">Propose test</button>
                </div>
              </div>
            </div>

            <div class="fm-meta-grid">
              <div><small>Usability outcome</small><strong>Not yet measured</strong></div>
              <div><small>Verified captures</small><strong>Checkout demo (f8a6fdc)</strong></div>
            </div>
          </div>
        </aside>
      `
      return
    }

    if (L.drawer.type === 'replay') {
      const found = findCase(L.drawer.caseId)
      if (!found || !found.c.steps.length) {
        host.innerHTML = ''
        return
      }
      const { feat, c } = found
      const idx = Math.max(0, Math.min(L.drawer.stepIdx, c.steps.length - 1))
      L.drawer.stepIdx = idx
      const stepId = c.steps[idx]
      const meta = STEP_META[stepId] || { title: stepId, img: null }
      const isMissing = c.missingCaptureStep === stepId || meta.img === null
      const diffId = c.stepDiffs?.[stepId]

      host.innerHTML = `
        <aside class="fm-drawer" aria-label="Step replay and inspector">
          <div class="fm-drawer-head">
            <div>
              <span class="eyebrow">${esc(feat.name)} · ${esc(c.num)}</span>
              <h3>${esc(c.title)}</h3>
            </div>
            <button class="btn quiet" data-action="close-drawer" aria-label="Close replay">${icon('close')}</button>
          </div>
          <div class="fm-drawer-body">
            <div class="fm-replay-controls">
              <button class="btn" data-action="replay-step" data-delta="-1" ${idx === 0 ? 'disabled' : ''}>${icon('left')} Prev</button>
              <strong>Step ${idx + 1} of ${c.steps.length} · ${esc(meta.title)}</strong>
              <button class="btn" data-action="replay-step" data-delta="1" ${idx === c.steps.length - 1 ? 'disabled' : ''}>Next ${icon('right')}</button>
            </div>

            <div class="fm-replay-stage">
              ${
                isMissing
                  ? `<div class="fm-pending-capture" style="border:0;border-radius:0">
                      <strong>${esc(PENDING_CAPTURE_LABEL)}</strong>
                      <span>${c.missingCaptureStep === stepId ? 'Screenshot omitted in partial import — kept separate from assertion failures.' : 'No screenshot exists yet for v2.7.0 UI. Run v2-team e2e to collect captures.'}</span>
                    </div>`
                  : `<img src="${esc(capture(meta.img))}" alt="${esc(meta.title)}">
                     ${
                       L.drawer.showHotspot && meta.hotspot
                         ? `<div class="fm-hotspot" style="left:${meta.hotspot.left}%;top:${meta.hotspot.top}%;width:${meta.hotspot.width}%;height:${meta.hotspot.height}%">
                             <span class="fm-hotspot-label">${esc(meta.hotspot.label)}</span>
                           </div>`
                         : ''
                     }`
              }
            </div>
            ${!isMissing ? `<div class="fm-capture-caption">${esc(FIXTURE_CAPTION)}</div>` : ''}

            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${!isMissing ? `<button class="btn ${L.drawer.showHotspot ? 'primary' : ''}" data-action="toggle-hotspot">${L.drawer.showHotspot ? 'Hide target overlay' : 'Show target overlay'}</button>` : ''}
              ${!isMissing ? `<button class="btn" data-action="open-fullres" data-img="${esc(meta.img)}" data-title="${esc(meta.title)}">${icon('expand')} Full resolution</button>` : ''}
              ${diffId ? `<button class="btn primary" data-action="open-diff" data-diff="${esc(diffId)}">Compare diff</button>` : ''}
            </div>

            <div>
              <span class="eyebrow">Action & result</span>
              <p style="margin-top:4px;font-size:13px"><strong>Action:</strong> ${esc(meta.action)}</p>
              <p style="margin-top:3px;font-size:13px"><strong>Expected:</strong> ${esc(meta.expected)}</p>
              <p style="margin-top:3px;font-size:13px"><strong>Observed:</strong> ${esc(meta.observed)}</p>
            </div>

            <div class="fm-meta-grid">
              <div><small>Environment</small><strong>Staging · ${esc(ctx.state?.release || 'v2.7.0')}</strong></div>
              <div><small>Browser & viewport</small><strong>Chromium 131 · 1280×800</strong></div>
              <div><small>Preconditions</small><strong>${esc(meta.preconditions || 'Yjs Epic synced')}</strong></div>
              <div><small>Masked context</small><code>${esc(meta.masked || '—')}</code></div>
            </div>

            <div>
              <span class="eyebrow">Functional assertion</span>
              <p style="margin-top:4px;font-size:12.5px">${esc(meta.assertion || 'Passed')}</p>
            </div>

            <div>
              <span class="eyebrow">Test & code reference</span>
              <div class="fm-code" style="margin-top:4px">${esc(meta.code || '')}</div>
            </div>

            <div class="fm-link-list">
              <div class="fm-ref-row">
                <div class="fm-ref-row-info"><strong>${esc(feat.taskId)}</strong><small>Originating task</small></div>
                <button class="btn" data-action="go" data-page="tasks" data-id="${esc(feat.taskId)}">Open</button>
              </div>
              <div class="fm-ref-row">
                <div class="fm-ref-row-info"><strong>${esc(feat.pr)}</strong><small>Release & PR evidence</small></div>
                <button class="btn" data-action="go" data-page="evolution" data-id="${esc(feat.prId)}">Open</button>
              </div>
            </div>
          </div>
        </aside>
      `
    }
  }

  // ---- INVESTIGATION / COMPARISON WORKSPACE ----
  function renderCompareStageContent(diff) {
    const ref = currentRef()
    const pins = L.pins[diff.id] || []
    const pinMarkers = pins
      .map(
        (p, idx) =>
          `<button class="fm-pin" style="left:${p.x}%;top:${p.y}%" title="${esc(p.author + ': ' + p.text)}" data-pin-id="${esc(p.id)}">${idx + 1}</button>`,
      )
      .join('')
    const pendingMarker = L.pendingPin
      ? `<div class="fm-pin" style="left:${L.pendingPin.x}%;top:${L.pendingPin.y}%;background:var(--accent)">+</div>`
      : ''

    if (!ref.compatible) {
      return `
        <div class="fm-banner amber" style="border:1px solid #ebd0a0;border-radius:8px">
          <div class="fm-banner-text">
            <strong>Cannot run pixel or layout diff on incompatible runs</strong>
            <span>${esc(ref.mismatch)} Switch to a compatible reference (such as Approved baseline v2.6.0) to inspect differences accurately.</span>
          </div>
          <div class="fm-banner-actions">
            <button class="btn primary" data-action="set-ref" data-ref="baseline-v2.6.0">Use Approved baseline v2.6.0</button>
          </div>
        </div>
      `
    }

    const hasAfterImg = Boolean(diff.afterImg)

    if (L.compareMode === 'side') {
      return `
        <div class="fm-side-by-side">
          <div class="fm-frame-col">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="eyebrow">${esc(diff.beforeLabel)}</span>
              <span class="fm-badge">${esc(ref.short)}</span>
            </div>
            <div class="fm-img-wrap ${!hasAfterImg && L.pinMode ? 'pin-ready' : ''}" ${!hasAfterImg ? 'data-role="pin-surface"' : ''}>
              <img src="${esc(capture(diff.beforeImg))}" alt="${esc(diff.beforeLabel)}">
              ${!hasAfterImg ? pinMarkers + pendingMarker : ''}
            </div>
            <div class="fm-capture-caption">${esc(FIXTURE_CAPTION)}</div>
            ${
              diff.removedImg
                ? `<div class="fm-frame-col" style="margin-top:8px">
                    <span class="eyebrow">Replaced v2.6.0 behaviour · Jumped straight to needs[0]</span>
                    <div class="fm-img-wrap" style="opacity:0.8">
                      <img src="${esc(capture(diff.removedImg))}" alt="Replaced jump to first task">
                    </div>
                  </div>`
                : ''
            }
          </div>
          <div class="fm-frame-col">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="eyebrow">${esc(diff.afterLabel)}</span>
              <span class="fm-badge blue">${esc(ctx.state?.release || 'v2.7.0')} · Current</span>
            </div>
            ${
              hasAfterImg
                ? `<div class="fm-img-wrap ${L.pinMode ? 'pin-ready' : ''}" data-role="pin-surface">
                    <img src="${esc(capture(diff.afterImg))}" alt="${esc(diff.afterLabel)}">
                    ${pinMarkers}
                    ${pendingMarker}
                  </div>
                  <div class="fm-capture-caption">${esc(FIXTURE_CAPTION)}</div>`
                : `<div class="fm-pending-capture">
                    <strong>${esc(PENDING_CAPTURE_LABEL)}</strong>
                    <span>No screenshot of the v2.7.0 UI exists yet. Functional assertions and code diff evidence are shown below; run v2-team e2e to attach the capture.</span>
                  </div>`
            }
          </div>
        </div>
      `
    }

    if (!hasAfterImg && (L.compareMode === 'slider' || L.compareMode === 'overlay')) {
      return `
        <div class="fm-pending-capture">
          <strong>${esc(PENDING_CAPTURE_LABEL)}</strong>
          <span>${L.compareMode === 'slider' ? 'Split-curtain slider' : 'Opacity overlay'} requires both baseline and v2.7.0 screenshots. Switch to Side-by-side or Differences only, or inspect the verified M0/M1 Still OK diff.</span>
          <div style="display:flex;gap:8px;margin-top:6px">
            <button class="btn" data-action="set-compare-mode" data-cmode="side">Side-by-side</button>
            <button class="btn" data-action="select-diff" data-diff="diff-timestamp">Open verified M0/M1 pair</button>
          </div>
        </div>
      `
    }

    if (L.compareMode === 'slider') {
      return `
        <div class="fm-curtain">
          <img class="fm-base" src="${esc(capture(diff.afterImg))}" alt="${esc(diff.afterLabel)}">
          <div class="fm-curtain-top" data-role="curtain-top" style="clip-path:inset(0 ${100 - L.sliderPos}% 0 0)">
            <img src="${esc(capture(diff.beforeImg))}" alt="${esc(diff.beforeLabel)}">
          </div>
          <div class="fm-curtain-line" data-role="curtain-line" style="left:${L.sliderPos}%">
            <div class="fm-curtain-handle">↔</div>
          </div>
        </div>
        <div class="fm-range-row">
          <span>${esc(ref.short)}</span>
          <input type="range" min="0" max="100" value="${L.sliderPos}" aria-label="Comparison split position" data-role="slider-input">
          <span>Current (<strong data-role="slider-val">${L.sliderPos}%</strong>)</span>
        </div>
        <div class="fm-capture-caption" style="text-align:center">${esc(FIXTURE_CAPTION)}</div>
      `
    }

    if (L.compareMode === 'overlay') {
      return `
        <div class="fm-curtain">
          <img class="fm-base" src="${esc(capture(diff.beforeImg))}" alt="${esc(diff.beforeLabel)}">
          <div class="fm-curtain-top" data-role="overlay-top" style="opacity:${L.overlayOpacity / 100}">
            <img src="${esc(capture(diff.afterImg))}" alt="${esc(diff.afterLabel)}">
          </div>
        </div>
        <div class="fm-range-row">
          <span>Baseline 0%</span>
          <input type="range" min="0" max="100" value="${L.overlayOpacity}" aria-label="Overlay opacity" data-role="overlay-input">
          <span>Current (<strong data-role="overlay-val">${L.overlayOpacity}%</strong>)</span>
        </div>
        <div class="fm-capture-caption" style="text-align:center">${esc(FIXTURE_CAPTION)}</div>
      `
    }

    // Differences-only mode
    const screenDiffs =
      diff.featureId === 'for-you'
        ? DIFFS.filter((d) => d.featureId === 'for-you')
        : [diff]

    return `
      <div class="fm-diff-only-wrap">
        <img src="${esc(capture(diff.afterImg || diff.beforeImg))}" alt="${esc(diff.afterLabel)}">
        ${screenDiffs
          .map((d) => {
            const rev = reviewMeta(d.id)
            const toneClass = rev.status === 'regression' ? 'red' : rev.status === 'expected' ? 'green' : rev.status === 'dynamic' ? 'purple' : ''
            return `<button class="fm-diff-box ${toneClass}" style="left:${d.box.left}%;top:${d.box.top}%;width:${d.box.width}%;height:${d.box.height}%" data-action="select-diff" data-diff="${esc(d.id)}">
              <span>${esc(d.box.label)} · ${esc(rev.label)}</span>
            </button>`
          })
          .join('')}
      </div>
      <p class="muted" style="text-align:center;font-size:12.5px">Unchanged regions are dimmed on the ${esc(hasAfterImg ? 'current' : 'v2.6.0 baseline')} capture (${esc(FIXTURE_CAPTION)}). Click any region to review it independently.</p>
    `
  }

  function renderDiffReviewCards(activeDiff) {
    const relatedDiffs =
      activeDiff.featureId === 'for-you'
        ? DIFFS.filter((d) => d.featureId === 'for-you')
        : DIFFS.filter((d) => d.featureId === activeDiff.featureId)

    return relatedDiffs
      .map((d) => {
        const rev = reviewMeta(d.id)
        const isCurrent = d.id === activeDiff.id
        return `
          <div class="fm-diff-card ${isCurrent ? 'active' : ''}" data-diff-card="${esc(d.id)}">
            <div class="fm-diff-card-head">
              <div>
                <span class="eyebrow">${esc(d.category)} · ${esc(d.functionalStatus)}</span>
                <h4 style="font-size:14px">${esc(d.title)}</h4>
              </div>
              <span class="fm-badge ${rev.tone}">${esc(rev.label)}</span>
            </div>
            <p class="muted" style="font-size:12.5px">${esc(d.summary)}</p>
            <div class="fm-diff-controls">
              ${!isCurrent ? `<button class="btn" data-action="select-diff" data-diff="${esc(d.id)}">Inspect change</button>` : ''}
              <select class="fm-select" style="min-height:32px;font-size:12.5px;flex:1 1 170px" aria-label="Classify ${esc(d.title)}" data-role="classify-select" data-diff="${esc(d.id)}">
                ${CLASSIFICATIONS.map((c) => `<option value="${c.id}" ${c.id === rev.status ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
              </select>
              ${
                d.id === 'diff-list' && rev.status !== 'expected'
                  ? `<button class="btn primary" data-action="quick-accept" data-diff="diff-list">Accept grouped list</button>`
                  : ''
              }
              ${
                d.id === 'diff-label' && rev.status !== 'expected'
                  ? `<button class="btn" data-action="quick-accept" data-diff="diff-label">Accept & link #302</button>`
                  : ''
              }
              ${
                d.id === 'diff-timestamp' && rev.status !== 'dynamic'
                  ? `<button class="btn" data-action="save-dynamic-rule" data-diff="diff-timestamp">Ignore [data-testid="sync-timestamp"]</button>`
                  : ''
              }
            </div>
            ${rev.rule ? `<div class="fm-badge blue">Scoped rule: ${esc(rev.rule)}</div>` : ''}
            ${rev.note ? `<div class="muted" style="font-size:12px">Note: ${esc(rev.note)}</div>` : ''}
          </div>
        `
      })
      .join('')
  }

  function renderInvestigateSidebarContent(diff) {
    const base = activeBaseline()
    const openCount = openForYouDiffCount()
    const pins = L.pins[diff.id] || []
    const finding = L.agentFindings[diff.id]

    return `
      <div class="fm-baseline-box">
        <span class="eyebrow">Baseline governance</span>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <strong>Active baseline: ${esc(base.version)}</strong>
          <span class="fm-badge ${base.version === 'v2.6.0' ? 'green' : 'blue'}">${base.version === 'v2.6.0' ? 'Intact' : 'Replaced'}</span>
        </div>
        <p class="muted" style="font-size:12px">Accepting individual differences does not replace the baseline. A human must explicitly approve replacement separately.</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:2px">
          <button class="btn ${openCount === 0 ? 'primary' : ''}" data-action="open-modal" data-modal="approve-baseline">Approve ${esc(ctx.state?.release || 'v2.7.0')} as baseline</button>
          ${base.version !== 'v2.6.0' ? `<button class="btn quiet" data-action="revert-baseline">Restore v2.6.0</button>` : ''}
        </div>
      </div>

      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <span class="eyebrow">Theo’s agent · Investigation</span>
          <button class="btn" style="min-height:30px;padding:4px 10px" data-action="investigate-agent" data-diff="${esc(diff.id)}">${icon('agent')} Investigate</button>
        </div>
        ${
          finding
            ? finding.loading
              ? `<div class="fm-agent-box"><strong>Investigating ${esc(diff.title)}…</strong><span class="muted">Checking D07, D09, OR-2, PR #304, and 7d3f0b2…</span></div>`
              : `<div class="fm-agent-box">
                  <span class="eyebrow" style="color:var(--purple)">Confirmed facts (cited)</span>
                  <ul>${finding.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                  <span class="eyebrow" style="color:var(--purple);margin-top:4px">Hypotheses</span>
                  <ul>${finding.hypotheses.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
                  <span class="eyebrow" style="color:var(--purple);margin-top:4px">Options</span>
                  <ul>${finding.options.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
                </div>`
            : `<p class="muted" style="font-size:12.5px">Ask Theo’s agent to compare this change against decisions, tasks, and PR diffs. Agents write findings; people decide.</p>`
        }
      </div>

      <div>
        <span class="eyebrow">Related evidence & handoffs</span>
        <div class="fm-link-list" style="margin-top:8px">
          ${diff.links
            .map(
              (lnk) => `
              <div class="fm-ref-row">
                <div class="fm-ref-row-info">
                  <strong>${esc(lnk.label)}</strong>
                  <small>${esc(lnk.meta)}</small>
                </div>
                <div class="fm-ref-row-actions">
                  <button class="btn quiet" style="min-height:30px;padding:4px 8px" data-action="preview" data-page="${esc(lnk.type)}" data-id="${esc(lnk.id)}">Preview</button>
                  <button class="btn" style="min-height:30px;padding:4px 9px" data-action="go" data-page="${esc(lnk.type)}" data-id="${esc(lnk.id)}">Open</button>
                </div>
              </div>
            `,
            )
            .join('')}
        </div>
      </div>

      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <span class="eyebrow">Pinned discussions (${pins.length})</span>
          <button class="btn ${L.pinMode ? 'primary' : ''}" style="min-height:30px;padding:4px 10px" data-action="toggle-pin-mode">${L.pinMode ? 'Click screenshot…' : '+ Pin note'}</button>
        </div>
        ${
          L.pendingPin
            ? `<form class="fm-pin-form" data-role="pin-form" style="margin-bottom:8px">
                <input type="text" placeholder="Add note at (${L.pendingPin.x}%, ${L.pendingPin.y}%)…" data-role="pin-input" required>
                <button class="btn primary" type="submit">Save</button>
              </form>`
            : ''
        }
        <div style="display:flex;flex-direction:column;gap:6px">
          ${
            pins.length
              ? pins
                  .map(
                    (p, idx) => `
                    <div class="fm-comment">
                      <div style="display:flex;justify-content:space-between">
                        <strong>#${idx + 1} · ${esc(p.author)}</strong>
                        <span class="muted">(${p.x}%, ${p.y}%)</span>
                      </div>
                      <span>${esc(p.text)}</span>
                    </div>
                  `,
                  )
                  .join('')
              : `<p class="muted" style="font-size:12.5px">No pinned comments on this difference yet.</p>`
          }
        </div>
      </div>
    `
  }

  function renderInvestigateView() {
    destroyCanvas()
    const diff = getDiffById(L.compareDiffId)

    root.innerHTML = `
      <div class="fm-header">
        <div class="fm-title-group">
          <span class="eyebrow">Feature map · Change investigation</span>
          <div class="fm-title-row">
            <h1>${esc(diff.title)}</h1>
            <span class="fm-badge ${reviewMeta(diff.id).tone}" data-role="inv-status-badge">${esc(reviewMeta(diff.id).label)}</span>
          </div>
        </div>
        <div class="fm-header-actions">
          <button class="btn" data-action="back-to-canvas">${icon('left')} Feature map</button>
          ${routeId ? `<button class="btn quiet" data-action="back">${icon('back')} Return</button>` : ''}
          <button class="btn" data-action="go" data-page="evolution" data-id="v2.7.0">Open release v2.7.0 ${icon('arrow')}</button>
        </div>
      </div>

      ${
        L.pendingAgentRequest && !ctx.state?.connected
          ? `<div class="fm-banner purple">
              <div class="fm-banner-text">
                <strong>Agent disconnected — request saved: ${esc(L.pendingAgentRequest.title)}</strong>
                <span>Connect the agent to run automated investigation, or continue manual review below.</span>
              </div>
              <div class="fm-banner-actions">
                <button class="btn primary" data-action="connect-and-retry">Connect & retry</button>
                <button class="btn quiet" data-action="dismiss-pending">Dismiss</button>
              </div>
            </div>`
          : ''
      }

      <div class="fm-investigate">
        <div class="fm-inv-main">
          <div class="fm-inv-bar">
            <div class="fm-segmented" role="tablist" aria-label="Comparison mode">
              ${[
                ['side', 'Side-by-side'],
                ['overlay', 'Overlay'],
                ['slider', 'Slider'],
                ['diffonly', 'Differences only'],
              ]
                .map(
                  ([id, lbl]) =>
                    `<button class="${L.compareMode === id ? 'active' : ''}" data-action="set-compare-mode" data-cmode="${id}">${lbl}</button>`,
                )
                .join('')}
            </div>
            <select class="fm-select" aria-label="Comparison reference" data-role="ref-select">
              ${COMPARISON_REFS.map((r) => `<option value="${esc(r.id)}" ${r.id === L.comparisonRef ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
            </select>
          </div>

          <div class="fm-compare-stage" data-role="compare-stage">
            ${renderCompareStageContent(diff)}
          </div>

          <div>
            <div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:8px">
              <span class="eyebrow">Independent differences in this feature</span>
              <span class="muted" style="font-size:12px">Accepting one leaves neighbors & baseline intact</span>
            </div>
            <div class="fm-diff-cards" data-role="diff-cards">
              ${renderDiffReviewCards(diff)}
            </div>
          </div>
        </div>

        <aside class="fm-inv-sidebar" data-role="inv-sidebar">
          ${renderInvestigateSidebarContent(diff)}
        </aside>
      </div>
      <div class="fm-modal-host" data-role="modal-host"></div>
    `
    renderModal()
  }

  function updateCompareStage() {
    const diff = getDiffById(L.compareDiffId)
    const stage = root.querySelector('[data-role="compare-stage"]')
    if (stage) stage.innerHTML = renderCompareStageContent(diff)
    root.querySelectorAll('[data-action="set-compare-mode"]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cmode === L.compareMode)
    })
  }

  function updateDiffCardsAndHeader() {
    const diff = getDiffById(L.compareDiffId)
    const cards = root.querySelector('[data-role="diff-cards"]')
    if (cards) cards.innerHTML = renderDiffReviewCards(diff)
    const badge = root.querySelector('[data-role="inv-status-badge"]')
    if (badge) {
      const rev = reviewMeta(diff.id)
      badge.className = `fm-badge ${rev.tone}`
      badge.textContent = rev.label
    }
    updateInvestigateSidebar()
    if (L.compareMode === 'diffonly') updateCompareStage()
  }

  function updateInvestigateSidebar() {
    const diff = getDiffById(L.compareDiffId)
    const sidebar = root.querySelector('[data-role="inv-sidebar"]')
    if (sidebar) sidebar.innerHTML = renderInvestigateSidebarContent(diff)
  }

  // ---- MODALS ----
  function renderModal() {
    const host = root.querySelector('[data-role="modal-host"]')
    if (!host) return
    if (!L.modal) {
      host.innerHTML = ''
      return
    }

    if (L.modal === 'import') {
      host.innerHTML = `
        <div class="fm-modal-backdrop" data-action="close-modal">
          <div class="fm-modal" data-stop="1" role="dialog" aria-label="Import test evidence">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <span class="eyebrow">Import evidence · v2-team e2e</span>
                <h3>Import partial report (v2-team run)</h3>
              </div>
              <button class="btn quiet" data-action="close-modal">${icon('close')}</button>
            </div>
            <p class="muted" style="font-size:13px">Simulate importing a partial v2-team e2e report. Missing screenshots remain explicitly labeled as pending and are kept separate from assertion failures. Planned gaps (OR-4, OR-6) remain visible.</p>
            <div class="fm-meta-grid">
              <div><small>Source</small><strong>v2-team-e2e-partial.json</strong></div>
              <div><small>Environment</small><strong>Staging (build/v2) · Chromium 131</strong></div>
              <div><small>Verified captures</small><strong>7 of 8 Checkout demo captures</strong></div>
              <div><small>Missing evidence</small><strong>Case 05 · Step 07 + v2.7.0 UI</strong></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
              <button class="btn quiet" data-action="close-modal">Cancel</button>
              <button class="btn primary" data-action="confirm-import">Import partial report</button>
            </div>
          </div>
        </div>
      `
      return
    }

    if (L.modal === 'approve-baseline') {
      const openCount = openForYouDiffCount()
      const hasRegression = ['diff-list', 'diff-label', 'diff-confirm-link'].some((id) => L.reviews[id]?.status === 'regression')
      host.innerHTML = `
        <div class="fm-modal-backdrop" data-action="close-modal">
          <div class="fm-modal" data-stop="1" role="dialog" aria-label="Approve replacement baseline">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <span class="eyebrow">Human baseline approval</span>
                <h3>Approve ${esc(ctx.state?.release || 'v2.7.0')} as new baseline?</h3>
              </div>
              <button class="btn quiet" data-action="close-modal">${icon('close')}</button>
            </div>
            ${
              openCount > 0 || hasRegression
                ? `<div class="fm-banner amber" style="border:1px solid #ebd0a0;border-radius:8px;padding:10px 12px">
                    <div class="fm-banner-text">
                      <strong>${openCount > 0 ? `${openCount} difference(s) still open` : 'Regression flagged'}</strong>
                      <span>Resolve open differences and record v2.7.0 captures before replacing v2.6.0. Prior baseline v2.6.0 will be preserved in history.</span>
                    </div>
                  </div>`
                : `<p class="muted" style="font-size:13px">All differences have been reviewed. Prior baseline <strong>v2.6.0</strong> will be preserved in baseline history with its approval record.</p>`
            }
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px">
              <strong>Reason for replacement</strong>
              <input type="text" value="Verified v2.7.0 complete For-you list and Plan review tab" data-role="baseline-reason" style="min-height:36px;padding:6px 10px;border:1px solid var(--line);border-radius:7px">
            </label>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
              <button class="btn quiet" data-action="close-modal">Keep v2.6.0 intact</button>
              <button class="btn primary" data-action="confirm-baseline">Approve replacement baseline</button>
            </div>
          </div>
        </div>
      `
      return
    }

    if (typeof L.modal === 'object' && L.modal.type === 'fullres') {
      host.innerHTML = `
        <div class="fm-modal-backdrop" data-action="close-modal">
          <div class="fm-modal" style="width:820px" data-stop="1" role="dialog" aria-label="Full resolution capture">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <span class="eyebrow">Original capture · Checkout demo fixture</span>
                <h3>${esc(L.modal.title)}</h3>
              </div>
              <button class="btn quiet" data-action="close-modal">${icon('close')}</button>
            </div>
            <img src="${esc(capture(L.modal.img))}" alt="${esc(L.modal.title)}">
            <div class="fm-capture-caption">${esc(FIXTURE_CAPTION)}</div>
          </div>
        </div>
      `
    }
  }

  function renderCurrent() {
    if (isEmptyScenario()) {
      renderEmpty()
    } else if (L.mode === 'investigate') {
      renderInvestigateView()
    } else {
      renderCanvasView()
    }
  }

  // ---- EVENT DELEGATION ----
  root.addEventListener(
    'click',
    (e) => {
      const pinSurface = e.target.closest('[data-role="pin-surface"]')
      if (pinSurface && L.pinMode && !e.target.closest('.fm-pin')) {
        const rect = pinSurface.getBoundingClientRect()
        const x = Math.round(((e.clientX - rect.left) / rect.width) * 100)
        const y = Math.round(((e.clientY - rect.top) / rect.height) * 100)
        L.pendingPin = { x, y }
        L.pinMode = false
        updateCompareStage()
        updateInvestigateSidebar()
        const inp = root.querySelector('[data-role="pin-input"]')
        if (inp) inp.focus()
        return
      }

      if (e.target.closest('[data-stop="1"]') && !e.target.closest('[data-action]')) return

      const el = e.target.closest('[data-action]')
      if (!el) return
      const act = el.dataset.action

      switch (act) {
        case 'back':
          ctx.back()
          break
        case 'go':
          ctx.go(el.dataset.page, el.dataset.id || '')
          break
        case 'preview':
          preview(el.dataset.page, el.dataset.id || '')
          break
        case 'set-view':
          L.viewMode = el.dataset.view
          renderCanvasView()
          break
        case 'set-filter':
          L.filter = el.dataset.filter
          updateCanvasFilters()
          break
        case 'set-ref':
          L.comparisonRef = el.dataset.ref
          renderCurrent()
          break
        case 'select-branch':
          L.selectedBranch = el.dataset.branch || null
          updateBranchSelection()
          break
        case 'toggle-inline-baseline':
          L.showInlineBaseline = !L.showInlineBaseline
          renderCanvasView()
          break
        case 'open-diff':
          L.compareDiffId = el.dataset.diff || 'diff-label'
          L.mode = 'investigate'
          L.drawer = null
          L.pinMode = false
          L.pendingPin = null
          renderInvestigateView()
          break
        case 'select-diff':
          L.compareDiffId = el.dataset.diff
          L.pinMode = false
          L.pendingPin = null
          renderInvestigateView()
          break
        case 'back-to-canvas':
          L.mode = 'canvas'
          L.pinMode = false
          L.pendingPin = null
          renderCanvasView()
          break
        case 'set-compare-mode':
          L.compareMode = el.dataset.cmode
          updateCompareStage()
          break
        case 'quick-accept':
          if (el.dataset.diff === 'diff-label') {
            setDiffStatus('diff-label', 'expected', { note: 'Expected change linked to #302; follow-up to rename dashboard button' })
          } else {
            setDiffStatus(el.dataset.diff, 'expected', { note: 'Accepted grouped For-you list (D07 · D09 · OR-2 · #304)' })
          }
          updateDiffCardsAndHeader()
          break
        case 'save-dynamic-rule':
          setDiffStatus(el.dataset.diff, 'dynamic', { rule: 'ignore [data-testid="sync-timestamp"]' })
          updateDiffCardsAndHeader()
          break
        case 'toggle-pin-mode':
          L.pinMode = !L.pinMode
          L.compareMode = 'side'
          updateCompareStage()
          updateInvestigateSidebar()
          break
        case 'open-replay':
          L.drawer = {
            type: 'replay',
            caseId: el.dataset.case,
            stepIdx: Number(el.dataset.stepIdx || 0),
            showHotspot: true,
          }
          renderDrawer()
          break
        case 'replay-step':
          if (L.drawer?.type === 'replay') {
            L.drawer.stepIdx += Number(el.dataset.delta || 0)
            renderDrawer()
          }
          break
        case 'toggle-hotspot':
          if (L.drawer?.type === 'replay') {
            L.drawer.showHotspot = !L.drawer.showHotspot
            renderDrawer()
          }
          break
        case 'toggle-health':
          L.drawer = L.drawer?.type === 'health' ? null : { type: 'health' }
          renderDrawer()
          break
        case 'close-drawer':
          L.drawer = null
          renderDrawer()
          break
        case 'open-modal':
          L.modal = el.dataset.modal
          renderModal()
          break
        case 'open-fullres':
          L.modal = { type: 'fullres', img: el.dataset.img, title: el.dataset.title }
          renderModal()
          break
        case 'close-modal':
          L.modal = null
          renderModal()
          break
        case 'confirm-import':
          L.importedPartial = true
          L.loadedInEmpty = true
          L.modal = null
          toast('Imported partial v2-team report (missing captures labeled separately from failures).')
          renderCurrent()
          break
        case 'empty-import':
          L.importedPartial = true
          L.loadedInEmpty = true
          toast('Imported partial v2-team e2e report.')
          renderCurrent()
          break
        case 'empty-load-sample':
          L.loadedInEmpty = true
          toast('Loaded Agent Board v2.6.0 baseline.')
          renderCurrent()
          break
        case 'confirm-baseline': {
          const reason = root.querySelector('[data-role="baseline-reason"]')?.value?.trim() || 'Human approved replacement baseline'
          L.baselineHistory.forEach((b) => {
            b.active = false
          })
          const nextVer = ctx.state?.release || 'v2.7.0'
          L.baselineHistory.unshift({
            version: nextVer,
            approvedBy: 'You',
            date: '2026-12-19',
            reason,
            active: true,
          })
          L.modal = null
          toast(`Approved ${nextVer} as new baseline. v2.6.0 preserved in history.`)
          renderCurrent()
          break
        }
        case 'revert-baseline':
          L.baselineHistory.forEach((b) => {
            b.active = b.version === 'v2.6.0'
          })
          toast('Restored v2.6.0 as active approved baseline.')
          renderCurrent()
          break
        case 'investigate-agent':
          runAgentTask('diff', el.dataset.diff, `Investigate ${getDiffById(el.dataset.diff).title}`)
          break
        case 'propose-test':
          runAgentTask('gap', el.dataset.gap, `Propose v2-team e2e test for ${el.dataset.gap}`)
          break
        case 'connect-agent':
          if (ctx.connect) ctx.connect()
          break
        case 'connect-and-retry': {
          const req = L.pendingAgentRequest
          if (ctx.connect) ctx.connect()
          if (req && ctx.state?.connected) {
            runAgentTask(req.kind, req.targetId, req.title)
          }
          break
        }
        case 'dismiss-pending':
          L.pendingAgentRequest = null
          renderCurrent()
          break
      }
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'input',
    (e) => {
      const role = e.target.dataset?.role
      if (role === 'search-input') {
        L.search = e.target.value
        updateCanvasFilters()
      } else if (role === 'slider-input') {
        L.sliderPos = Number(e.target.value)
        const top = root.querySelector('[data-role="curtain-top"]')
        const line = root.querySelector('[data-role="curtain-line"]')
        const val = root.querySelector('[data-role="slider-val"]')
        if (top) top.style.clipPath = `inset(0 ${100 - L.sliderPos}% 0 0)`
        if (line) line.style.left = `${L.sliderPos}%`
        if (val) val.textContent = `${L.sliderPos}%`
      } else if (role === 'overlay-input') {
        L.overlayOpacity = Number(e.target.value)
        const top = root.querySelector('[data-role="overlay-top"]')
        const val = root.querySelector('[data-role="overlay-val"]')
        if (top) top.style.opacity = String(L.overlayOpacity / 100)
        if (val) val.textContent = `${L.overlayOpacity}%`
      }
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'change',
    (e) => {
      const role = e.target.dataset?.role
      if (role === 'ref-select') {
        L.comparisonRef = e.target.value
        if (L.mode === 'investigate') updateCompareStage()
        else renderCanvasView()
      } else if (role === 'classify-select') {
        const diffId = e.target.dataset.diff
        const status = e.target.value
        const extra = status === 'dynamic' ? { rule: 'ignore [data-testid="sync-timestamp"]' } : {}
        setDiffStatus(diffId, status, extra)
        updateDiffCardsAndHeader()
      }
    },
    { signal: ctx.signal },
  )

  root.addEventListener(
    'submit',
    (e) => {
      if (e.target.dataset?.role === 'pin-form') {
        e.preventDefault()
        const input = e.target.querySelector('[data-role="pin-input"]')
        const text = input?.value?.trim()
        if (!text || !L.pendingPin) return
        const diffId = L.compareDiffId
        L.pins[diffId] = L.pins[diffId] || []
        L.pins[diffId].push({
          id: 'p' + Date.now(),
          x: L.pendingPin.x,
          y: L.pendingPin.y,
          author: 'You',
          text,
        })
        L.pendingPin = null
        toast('Pinned note to screenshot region.')
        updateCompareStage()
        updateInvestigateSidebar()
      }
    },
    { signal: ctx.signal },
  )

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (L.modal) {
        L.modal = null
        renderModal()
      } else if (L.pinMode || L.pendingPin) {
        L.pinMode = false
        L.pendingPin = null
        updateCompareStage()
        updateInvestigateSidebar()
      } else if (L.drawer) {
        L.drawer = null
        renderDrawer()
      } else if (L.selectedBranch) {
        L.selectedBranch = null
        updateBranchSelection()
      }
    },
    { signal: ctx.signal },
  )

  window.addEventListener(
    'uxchange',
    () => {
      const nextScenario = ctx.state?.scenario || 'delivery'
      if (nextScenario !== lastScenario) {
        lastScenario = nextScenario
        renderCurrent()
        return
      }
      if (L.pendingAgentRequest && ctx.state?.connected) {
        renderCurrent()
      }
    },
    { signal: ctx.signal },
  )

  renderCurrent()
}
