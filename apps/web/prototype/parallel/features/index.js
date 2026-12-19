// UX-06 · Feature map — interactive UX prototype
// Owns apps/web/prototype/parallel/features/index.js only.

const COMPARISON_REFS = [
  {
    id: 'baseline-v1.7.0',
    label: 'Approved baseline · v1.7.0',
    short: 'v1.7.0 (Baseline)',
    env: 'Staging',
    browser: 'Chromium 131',
    viewport: '1280×800',
    compatible: true,
    note: 'Last human-approved baseline (Dec 11 · Mira).',
  },
  {
    id: 'prev-412',
    label: 'Previous run · #412 (v1.8.0-rc1)',
    short: 'Run #412',
    env: 'Staging',
    browser: 'Chromium 131',
    viewport: '1280×800',
    compatible: true,
    note: 'Prior CI execution on the same browser and viewport.',
  },
  {
    id: 'prod-v1.8.0',
    label: 'Current production · v1.8.0',
    short: 'Production v1.8.0',
    env: 'Production',
    browser: 'Chromium 131',
    viewport: '1280×800',
    compatible: true,
    note: 'Live production verification run (Dec 18).',
  },
  {
    id: 'pr248-mobile',
    label: 'PR #248 preview · Mobile WebKit (Incompatible)',
    short: 'PR #248 · Mobile',
    env: 'Preview',
    browser: 'WebKit 18',
    viewport: '390×844',
    compatible: false,
    mismatch: 'Browser (Chromium 131 vs WebKit 18), viewport (1280×800 vs 390×844), and environment (Staging vs Preview) differ.',
  },
]

const STEP_META = {
  inbox: {
    title: 'Open inbox',
    action: 'Open the approval email for Travel budget #402.',
    expected: 'Approval email renders with reviewer action.',
    observed: 'Email opened in 180ms; sender and subject matched.',
    preconditions: 'Signed in as assigned reviewer (alex@orbit.example).',
    masked: 'session_id=••••91c4',
    assertion: 'expect(page.getByText("Travel budget")).toBeVisible() — Passed',
    code: 'await page.goto("/inbox");\nawait page.getByRole("button", { name: /Travel budget/i }).click();',
    hotspot: { left: 16, top: 34, width: 66, height: 22, label: 'Click approval email' },
  },
  old: {
    title: 'Open workspace',
    action: 'Choose Open workspace from the v1.7.0 email.',
    expected: 'Opens the workspace home list.',
    observed: 'Navigated to /workspace.',
    preconditions: 'v1.7.0 email template active.',
    masked: 'reviewer_token=••••3a10',
    assertion: 'expect(page).toHaveURL(/workspace/) — Passed',
    code: 'await page.getByRole("link", { name: "Open workspace" }).click();',
    hotspot: { left: 26, top: 64, width: 42, height: 16, label: 'Open workspace' },
  },
  home: {
    title: 'Find request',
    action: 'Locate Travel budget #402 inside the workspace list.',
    expected: 'Pending request appears at top of queue.',
    observed: 'Step removed in v1.8.0 direct link flow.',
    preconditions: 'Workspace queue loaded.',
    masked: 'org_id=••••0042',
    assertion: 'Removed in v1.8.0 (direct link skips workspace).',
    code: 'await page.getByRole("link", { name: /Travel budget #402/ }).click();',
    hotspot: { left: 18, top: 44, width: 62, height: 18, label: 'Select request' },
  },
  mail: {
    title: 'Review request',
    action: 'Select Review request in the v1.8.0 email.',
    expected: 'Checks access and navigates directly to /approvals/402.',
    observed: 'Direct navigation succeeded in 1 hop (workspace skipped).',
    preconditions: 'v1.8.0 email template · valid signed reviewer token.',
    masked: 'reviewer_token=••••8f2a',
    assertion: 'expect(page).toHaveURL(/approvals\\/402/) — Passed',
    code: 'await page.getByRole("link", { name: "Review request" }).click();\nawait expect(page).toHaveURL("/approvals/402");',
    hotspot: { left: 24, top: 62, width: 44, height: 16, label: 'Review request (direct)' },
  },
  review: {
    title: 'Approve request',
    action: 'Check the amount and Approve request button label.',
    expected: 'Primary action reads "Approve request" with amount visible.',
    observed: 'v1.7.0 baseline shows "Approve request".',
    preconditions: 'Reviewer authorized for request #402.',
    masked: 'approval_nonce=••••77b1',
    assertion: 'expect(btn).toHaveText("Approve request") — Passed (v1.7.0)',
    code: 'await expect(page.getByTestId("approve-btn")).toHaveText("Approve request");',
    hotspot: { left: 56, top: 70, width: 32, height: 16, label: 'Approve request' },
  },
  regression: {
    title: 'Approve request',
    action: 'Check the approval button label and request summary.',
    expected: 'Primary action reads "Approve request".',
    observed: 'Functional click passed, but label shortened to "Approve".',
    preconditions: 'Reviewer authorized for request #402 · v1.8.0.',
    masked: 'approval_nonce=••••92e8',
    assertion: 'expect(page.locator("[data-action=approve]")).toBeVisible() — Passed (visual/content diff)',
    code: '// Note: assertion checked selector, not label text\nawait expect(page.locator("[data-action=approve]")).toBeVisible();',
    hotspot: { left: 60, top: 70, width: 26, height: 16, label: 'Label changed: "Approve"' },
  },
  denied: {
    title: 'Access denied',
    action: 'Verify no amount, requester, or private details appear.',
    expected: 'Generic access-denied screen with zero private fields.',
    observed: 'Access denied rendered; private fields absent.',
    preconditions: 'Signed in as different reviewer (sam@orbit.example).',
    masked: 'reviewer_token=••••1c09',
    assertion: 'expect(page.getByText("$4,200")).toHaveCount(0) — Passed',
    code: 'await expect(page.getByRole("heading", { name: /Access denied/i })).toBeVisible();\nawait expect(page.getByText("4,200")).toHaveCount(0);',
    hotspot: { left: 20, top: 38, width: 60, height: 24, label: 'Private details hidden' },
  },
  settings: {
    title: 'Open settings',
    action: 'Open Manage notifications from account settings.',
    expected: 'Notification preferences panel opens.',
    observed: 'Preferences panel loaded with current toggles.',
    preconditions: 'Signed in as reviewer.',
    masked: 'user_id=••••5120',
    assertion: 'expect(page.getByRole("heading", { name: /Notifications/i })).toBeVisible() — Passed',
    code: 'await page.goto("/settings/notifications");',
    hotspot: { left: 16, top: 28, width: 54, height: 18, label: 'Manage notifications' },
  },
  prefs: {
    title: 'Choose alerts',
    action: 'Enable approval email alerts and click Save.',
    expected: 'Toggle updates and submits preference change.',
    observed: 'PUT /api/preferences returned 200.',
    preconditions: 'Approval emails initially off.',
    masked: 'csrf_token=••••44fa',
    assertion: 'expect(toggle).toBeChecked() — Passed',
    code: 'await page.getByLabel("Approval emails").check();\nawait page.getByRole("button", { name: "Save" }).click();',
    hotspot: { left: 22, top: 52, width: 52, height: 18, label: 'Enable & Save' },
  },
  saved: {
    title: 'Confirm save',
    action: 'Verify confirmation banner says email alerts are on.',
    expected: 'Saved confirmation appears after submit.',
    observed: 'Confirmation step added in v1.8.0 (PR #246).',
    preconditions: 'Save request succeeded.',
    masked: 'csrf_token=••••44fa',
    assertion: 'expect(page.getByText(/Email alerts are on/i)).toBeVisible() — Passed',
    code: 'await expect(page.getByRole("status")).toContainText("Email alerts are on");',
    hotspot: { left: 20, top: 38, width: 60, height: 22, label: 'Confirmation added' },
  },
  off: {
    title: 'Email preferences',
    action: 'Disable approval emails and save.',
    expected: 'Email toggle off; web alerts toggle remains enabled.',
    observed: 'PUT /api/preferences returned 200.',
    preconditions: 'Approval emails initially on.',
    masked: 'csrf_token=••••44fa',
    assertion: 'expect(webAlerts).toBeChecked() — Passed',
    code: 'await page.getByLabel("Approval emails").uncheck();\nawait page.getByRole("button", { name: "Save" }).click();',
    hotspot: { left: 22, top: 52, width: 52, height: 18, label: 'Disable & Save' },
  },
  disabled: {
    title: 'Opt-out confirmed',
    action: 'Confirm web alerts remain available after opting out.',
    expected: 'Confirmation explains email is off and web alerts stay active.',
    observed: 'Opt-out confirmation added in v1.8.0 (PR #246).',
    preconditions: 'Opt-out saved.',
    masked: 'csrf_token=••••44fa',
    assertion: 'expect(page.getByText(/web alerts remain/i)).toBeVisible() — Passed',
    code: 'await expect(page.getByRole("status")).toContainText("web alerts remain");',
    hotspot: { left: 20, top: 38, width: 60, height: 22, label: 'Web alerts intact' },
  },
}

const DIFFS = [
  {
    id: 'diff-route',
    featureId: 'approval',
    caseId: 'case-01',
    stepId: 'mail',
    title: 'Shorter direct route (workspace step removed)',
    category: 'Routing & actions',
    severity: 'intended',
    beforeImg: 'old',
    afterImg: 'mail',
    removedImg: 'home',
    beforeLabel: 'v1.7.0 · Open workspace → Find request',
    afterLabel: 'v1.8.0 · Review request (direct link)',
    summary: 'Email link skips the Workspace list and opens the matching approval request directly after checking access.',
    functionalStatus: 'Passed',
    box: { left: 22, top: 58, width: 48, height: 20, label: 'Direct link CTA' },
    links: [
      { type: 'evolution', id: 'v1.8.0', label: 'Release v1.8.0', meta: 'Deployed Dec 18 · Production' },
      { type: 'evolution', id: 'PR-248', label: 'PR #248 · Change email destination', meta: 'Merged Dec 18 · Rafi' },
      { type: 'tasks', id: 'NC-42', label: 'NC-42 · Open a request from email', meta: 'Done · Rafi' },
      { type: 'plan', id: 'D04', label: 'Decision 04 · Link straight to request', meta: 'Agreed · Product & Engineering' },
    ],
    agentAnalysis: {
      facts: [
        'Decision 04 explicitly agreed to open the matching request directly after an access check.',
        'PR #248 (NC-42) updated the email destination URL and removed the intermediate workspace hop.',
        'Case 02 (Reject another reviewer) still passes and hides private fields.',
      ],
      hypotheses: [
        'The shorter route matches the planned intent and can be accepted independently of the Step 03 label change.',
      ],
      options: [
        'Classify as Expected change and link to NC-42 / PR #248.',
      ],
    },
  },
  {
    id: 'diff-label',
    featureId: 'approval',
    caseId: 'case-01',
    stepId: 'regression',
    title: 'Button label shortened ("Approve request" → "Approve")',
    category: 'Content & styling',
    severity: 'review',
    beforeImg: 'review',
    afterImg: 'regression',
    beforeLabel: 'v1.7.0 · "Approve request"',
    afterLabel: 'v1.8.0 · "Approve"',
    summary: 'Functional test passed because it queried [data-action="approve"], but visual and content checks detected an unreviewed label change on the primary button.',
    functionalStatus: 'Passed (visual diff)',
    box: { left: 58, top: 68, width: 29, height: 18, label: 'Button copy changed' },
    links: [
      { type: 'evolution', id: 'v1.8.0', label: 'Release v1.8.0', meta: 'Deployed Dec 18 · Production' },
      { type: 'evolution', id: 'PR-248', label: 'PR #248 · Change email destination', meta: 'Merged Dec 18 · touched button label' },
      { type: 'tasks', id: 'NC-42', label: 'NC-42 · Open a request from email', meta: 'Done · Rafi' },
      { type: 'plan', id: 'D04', label: 'Decision 04 · Link straight to request', meta: 'Did not specify button copy change' },
    ],
    agentAnalysis: {
      facts: [
        'PR #248 modified both the email link target and the primary approval button text in ApprovalActions.tsx.',
        'Decision 04 and NC-42 acceptance criteria specify direct navigation and access checks, not a button copy change.',
        'The Playwright functional assertion checked selector visibility ([data-action="approve"]) rather than exact label text.',
      ],
      hypotheses: [
        'The shorter label may have been introduced to fit narrow viewports, or committed accidentally alongside the route refactor.',
      ],
      options: [
        'If unintended: classify as Unexpected regression and open a corrective follow-up task.',
        'If intentional: classify as Expected change and update the Playwright text assertion.',
      ],
    },
  },
  {
    id: 'diff-timestamp',
    featureId: 'approval',
    caseId: 'case-01',
    stepId: 'regression',
    title: 'Relative timestamp changed ("Updated 2m ago" → "Updated just now")',
    category: 'Dynamic content',
    severity: 'dynamic',
    beforeImg: 'review',
    afterImg: 'regression',
    beforeLabel: 'v1.7.0 · "Updated 2m ago"',
    afterLabel: 'v1.8.0 · "Updated just now"',
    summary: 'Appears on the same Step 03 screenshot as the button label diff. Review independently by adding a scoped comparison ignore rule.',
    functionalStatus: 'Passed',
    box: { left: 16, top: 24, width: 34, height: 12, label: 'Dynamic timestamp' },
    links: [
      { type: 'evolution', id: 'v1.8.0', label: 'Release v1.8.0', meta: 'Staging run #418' },
      { type: 'tasks', id: 'NC-42', label: 'NC-42 · Open a request from email', meta: 'Test fixture clock not frozen' },
    ],
    agentAnalysis: {
      facts: [
        'The timestamp element [data-testid="updated-at"] renders relative wall-clock time during staging runs.',
        'No code changed in the timestamp formatter between v1.7.0 and v1.8.0.',
      ],
      hypotheses: [
        'Adding a scoped comparison rule for [data-testid="updated-at"] will eliminate repeat noise without masking button or amount regions.',
      ],
      options: [
        'Classify as Dynamic content and save a scoped ignore rule for [data-testid="updated-at"].',
      ],
    },
  },
  {
    id: 'diff-saved',
    featureId: 'preferences',
    caseId: 'case-04',
    stepId: 'saved',
    title: 'Confirmation step added after enabling emails',
    category: 'UI structure',
    severity: 'intended',
    beforeImg: 'prefs',
    afterImg: 'saved',
    beforeLabel: 'v1.7.0 · Preferences form only',
    afterLabel: 'v1.8.0 · Saved confirmation banner',
    summary: 'PR #246 added an explicit saved state confirming that approval email alerts are active.',
    functionalStatus: 'Passed',
    box: { left: 18, top: 36, width: 64, height: 24, label: 'Added confirmation' },
    links: [
      { type: 'evolution', id: 'v1.8.0', label: 'Release v1.8.0', meta: 'Deployed Dec 18 · Production' },
      { type: 'tasks', id: 'NC-43', label: 'NC-43 · Respect email preferences', meta: 'Done · Sam · PR #246' },
    ],
    agentAnalysis: {
      facts: [
        'NC-43 acceptance criteria require explicit confirmation after saving email preferences.',
        'PR #246 implemented the confirmation banner and deployed with v1.8.0.',
      ],
      hypotheses: [
        'Matches requirement; already accepted and linked to NC-43.',
      ],
      options: [
        'Keep accepted as Expected change.',
      ],
    },
  },
  {
    id: 'diff-disabled',
    featureId: 'preferences',
    caseId: 'case-05',
    stepId: 'disabled',
    title: 'Opt-out confirmation confirms web alerts stay active',
    category: 'UI structure',
    severity: 'intended',
    beforeImg: 'off',
    afterImg: 'disabled',
    beforeLabel: 'v1.7.0 · Opt-out form only',
    afterLabel: 'v1.8.0 · Opt-out confirmation',
    summary: 'PR #246 added a confirmation clarifying that web alerts remain available when approval emails are disabled.',
    functionalStatus: 'Passed',
    box: { left: 18, top: 36, width: 64, height: 24, label: 'Opt-out confirmation' },
    links: [
      { type: 'evolution', id: 'v1.8.0', label: 'Release v1.8.0', meta: 'Deployed Dec 18 · Production' },
      { type: 'tasks', id: 'NC-43', label: 'NC-43 · Respect email preferences', meta: 'Done · Sam · PR #246' },
    ],
    agentAnalysis: {
      facts: [
        'NC-43 requires suppressing opted-out email while keeping web alerts unchanged.',
        'PR #246 added this confirmation state.',
      ],
      hypotheses: [
        'Matches requirement; already accepted.',
      ],
      options: [
        'Keep accepted as Expected change.',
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
    comparisonRef: 'baseline-v1.7.0',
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
      'diff-route': { status: 'open', note: '', owner: '' },
      'diff-label': { status: 'open', note: '', owner: '' },
      'diff-timestamp': { status: 'open', rule: '' },
      'diff-saved': { status: 'expected', note: 'Linked to PR #246 · NC-43', owner: 'Sam' },
      'diff-disabled': { status: 'expected', note: 'Linked to PR #246 · NC-43', owner: 'Sam' },
    },
    baselineHistory: [
      {
        version: 'v1.7.0',
        approvedBy: 'Mira',
        date: 'Dec 11',
        reason: 'Initial approved baseline for Approval email & Email preferences.',
        active: true,
      },
    ],
    pins: {
      'diff-label': [
        {
          id: 'p1',
          x: 72,
          y: 77,
          author: 'Rafi',
          text: 'PR #248 shortened "Approve request" to "Approve" when updating the email destination.',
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

  // Initialize persistent-in-session local state
  const defaults = makeDefaultLocal()
  for (const [k, v] of Object.entries(defaults)) {
    if (ctx.local[k] === undefined) ctx.local[k] = v
  }
  const L = ctx.local

  // Sync shared labelReviewed flag on mount
  if (ctx.state?.labelReviewed && L.reviews['diff-label'].status === 'open') {
    L.reviews['diff-label'].status = 'expected'
    L.reviews['diff-label'].note = 'Reviewed and accepted'
  } else if (ctx.state && ctx.state.labelReviewed === false && L.reviews['diff-label'].status === 'expected') {
    L.reviews['diff-label'].status = 'open'
  }

  // Handle route IDs
  const routeId = (ctx.id || '').trim()
  if (routeId === 'label') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-label'
  } else if (routeId === 'mail' || routeId === 'home') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-route'
  } else if (routeId === 'saved') {
    L.mode = 'investigate'
    L.compareDiffId = 'diff-saved'
  } else if (routeId === 'approval') {
    L.mode = 'canvas'
    L.activeFeature = 'approval'
  } else if (routeId === 'preferences') {
    L.mode = 'canvas'
    L.activeFeature = 'preferences'
  } else if (routeId === 'audit') {
    L.mode = 'canvas'
    L.activeFeature = 'audit'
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

  // Helpers for dynamic data based on scenario + state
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

  function openApprovalDiffCount() {
    return ['diff-route', 'diff-label', 'diff-timestamp'].filter((id) => L.reviews[id]?.status === 'open').length
  }

  function buildFeatures() {
    const planning = isPlanningScenario()
    const agreed = Boolean(ctx.state?.agreed)
    const expiryText = ctx.state?.expiry || 'No fallback destination agreed yet'

    return [
      {
        id: 'approval',
        num: 'Feature 01',
        name: 'Approval email',
        path: '/approvals',
        description: 'Follow an emailed request directly to the approval screen and verify that only the assigned reviewer can open it.',
        pr: 'PR #248',
        prId: 'PR-248',
        taskId: 'NC-42',
        decisionId: 'D04',
        x: 32,
        y: 28,
        w: 1020,
        freshness: planning ? 'Baseline v1.7.0 · 7d ago' : 'Verified 2h ago · Staging',
        stale: false,
        hasVisualDiff: !planning && (L.reviews['diff-route'].status === 'open' || L.reviews['diff-label'].status === 'open' || L.reviews['diff-timestamp'].status === 'open'),
        hasGap: true,
        matchesPr248: true,
        sharedStep: 'inbox',
        cases: [
          {
            id: 'case-01',
            num: 'Case 01',
            title: 'Open a pending request',
            intent: 'Reduce the steps from email to approval decision.',
            scenario: 'Open a valid approval link while signed in as the assigned reviewer.',
            expected: 'Matching request opens directly with the original "Approve request" button.',
            observed: planning
              ? 'Planned for v1.8.0 — currently running v1.7.0 workspace flow.'
              : L.reviews['diff-label'].status === 'expected'
                ? 'Direct link verified; shorter button label reviewed and accepted.'
                : 'Functional test passed, but button label shortened to "Approve".',
            verdict: planning ? 'Baseline v1.7.0' : 'Passed · Visual review',
            verdictTone: planning ? 'blue' : L.reviews['diff-label'].status === 'regression' ? 'red' : L.reviews['diff-label'].status === 'open' ? 'amber' : 'green',
            branchLabel: 'Valid link',
            steps: planning ? ['inbox', 'old', 'home', 'review'] : ['inbox', 'mail', 'regression'],
            baselineSteps: ['inbox', 'old', 'home', 'review'],
            removedBetween: planning ? null : { after: 'inbox', step: 'home', diffId: 'diff-route' },
            stepDiffs: planning
              ? {}
              : {
                  mail: 'diff-route',
                  regression: 'diff-label',
                },
          },
          {
            id: 'case-02',
            num: 'Case 02',
            title: 'Reject another reviewer',
            intent: 'Protect private request amounts and requester details.',
            scenario: 'Follow a forwarded link while signed in as a different reviewer.',
            expected: 'Request details remain hidden and access is denied.',
            observed: 'Access denied rendered with zero private fields leaked.',
            verdict: 'Passed',
            verdictTone: 'green',
            branchLabel: 'Forwarded link',
            steps: planning ? ['inbox', 'old', 'denied'] : ['inbox', 'mail', 'denied'],
            baselineSteps: ['inbox', 'old', 'denied'],
            stepDiffs: {},
          },
          {
            id: 'case-03',
            num: 'Case 03',
            title: 'Handle expired approval link',
            intent: 'Guide reviewers safely when an emailed link has expired.',
            scenario: 'Open an expired link after the request window closes.',
            expected: agreed ? `Agreed fallback: ${expiryText}.` : 'Fallback destination unresolved (Decision 04 · NC-44).',
            observed: 'No automated test run yet. PR #251 logs failures only.',
            verdict: agreed ? 'Coverage gap · Ready for test' : 'Coverage gap · Blocked',
            verdictTone: 'purple',
            branchLabel: 'Expired link (NC-44)',
            isGap: true,
            gapTaskId: 'NC-44',
            gapDecisionId: 'expiry',
            states: [
              { label: agreed ? 'Planned · Agreed' : 'Planned · Open decision', tone: agreed ? 'green' : 'amber' },
              { label: 'Implemented: Logging only (PR #251)', tone: 'blue' },
              { label: 'Tested: None', tone: 'purple' },
              { label: 'Verified: Missing', tone: 'amber' },
            ],
            steps: [],
            baselineSteps: [],
            stepDiffs: {},
          },
        ],
      },
      {
        id: 'preferences',
        num: 'Feature 02',
        name: 'Email preferences',
        path: '/settings/notifications',
        description: 'Control approval emails independently of web alerts, with clear confirmation after saving.',
        pr: 'PR #246',
        prId: 'v1.8.0',
        taskId: 'NC-43',
        decisionId: 'D04',
        x: 32,
        y: 620,
        w: 1020,
        freshness: L.importedPartial ? 'Partial run #419 · 1 missing capture' : 'Verified 18h ago · Staging',
        stale: L.importedPartial,
        hasVisualDiff: !planning && (L.reviews['diff-saved'].status === 'open' || L.reviews['diff-disabled'].status === 'open'),
        hasGap: L.importedPartial,
        matchesPr248: false,
        sharedStep: 'settings',
        cases: [
          {
            id: 'case-04',
            num: 'Case 04',
            title: 'Enable approval emails',
            intent: 'Let reviewers opt in to email notifications.',
            scenario: 'Open account settings, enable approval emails, and save.',
            expected: 'Confirmation confirms email alerts are on.',
            observed: 'Confirmation banner rendered after save.',
            verdict: 'Passed',
            verdictTone: 'green',
            branchLabel: 'Enable emails',
            steps: planning ? ['settings', 'prefs'] : ['settings', 'prefs', 'saved'],
            baselineSteps: ['settings', 'prefs'],
            stepDiffs: planning ? {} : { saved: 'diff-saved' },
          },
          {
            id: 'case-05',
            num: 'Case 05',
            title: 'Opt out of email',
            intent: 'Stop approval emails without disrupting web alerts.',
            scenario: 'Disable approval emails and save preferences.',
            expected: 'Confirmation says web alerts remain available.',
            observed: L.importedPartial
              ? 'Functional assertion passed in run #419; Step 03 screenshot missing from partial report.'
              : 'Opt-out confirmation rendered; web alerts untouched.',
            verdict: L.importedPartial ? 'Passed · Missing capture' : 'Passed',
            verdictTone: L.importedPartial ? 'blue' : 'green',
            branchLabel: 'Opt out',
            steps: planning ? ['settings', 'off'] : ['settings', 'off', 'disabled'],
            baselineSteps: ['settings', 'off'],
            missingCaptureStep: L.importedPartial ? 'disabled' : null,
            stepDiffs: planning ? {} : { disabled: 'diff-disabled' },
          },
        ],
      },
      {
        id: 'audit',
        num: 'Feature 03',
        name: 'Access boundaries & completion',
        path: '/approvals/audit',
        description: 'Verify revoked reviewer tokens and anonymous completion tracking without inventing completion rates.',
        pr: 'NC-46',
        prId: 'v1.8.0',
        taskId: 'NC-46',
        decisionId: 'D04',
        x: 1100,
        y: 28,
        w: 440,
        freshness: 'Stale · Manual check 14d ago',
        stale: true,
        hasVisualDiff: false,
        hasGap: true,
        matchesPr248: false,
        sharedStep: null,
        cases: [
          {
            id: 'case-06',
            num: 'Case 06',
            title: 'Revoked reviewer access',
            intent: 'Ensure revoked tokens cannot reopen a previously viewed request.',
            scenario: 'Revoke reviewer role mid-session and reload /approvals/402.',
            expected: 'Session redirects to generic access denied without caching amount.',
            observed: 'No automated run recorded. Last manual check was 14 days ago on v1.6.2.',
            verdict: 'Stale · Unexecuted',
            verdictTone: 'amber',
            branchLabel: 'Revoked token (NC-46)',
            isGap: true,
            gapTaskId: 'NC-46',
            gapDecisionId: 'D04',
            states: [
              { label: 'Planned · Agreed', tone: 'green' },
              { label: 'Implemented: In review', tone: 'blue' },
              { label: 'Tested: No E2E run', tone: 'amber' },
              { label: 'Verified: Stale (14d)', tone: 'amber' },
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
    if (L.filter === 'pr248') return feat.matchesPr248
    return true
  }

  // Classify a diff and sync shared state if diff-label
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

  // Run simulated agent job (handles disconnected recovery cleanly)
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
        toast('Agent investigation finished with cited evidence.')
        updateInvestigateSidebar()
      } else if (kind === 'gap') {
        L.gapProposals[targetId] = {
          loading: false,
          title: targetId === 'NC-44' ? 'Proposed E2E: Expired approval link fallback' : 'Proposed E2E: Revoked reviewer session',
          summary:
            targetId === 'NC-44'
              ? 'Drafted Playwright spec asserting zero private fields on expired token and verifying the agreed fallback destination once Decision 04 is confirmed.'
              : 'Drafted Playwright spec revoking reviewer role mid-session and asserting redirect to /access-denied.',
        }
        toast(`Test proposal ready for ${targetId}.`)
        renderCurrent()
      }
    }, 750)
  }

  // ---- RENDERING: EMPTY STATE ----
  function renderEmpty() {
    destroyCanvas()
    root.innerHTML = `
      <div class="fm-header">
        <div class="fm-title-group">
          <span class="eyebrow">Feature map · Empty workspace</span>
          <div class="fm-title-row">
            <h1>No journeys verified yet</h1>
          </div>
        </div>
      </div>
      <div class="fm-body" style="overflow:auto;padding:16px">
        <div class="fm-empty">
          <span class="eyebrow">Getting started</span>
          <h2>Inspect product journeys without running the app</h2>
          <p class="muted">Import an end-to-end test report (Playwright, Cypress, or manual captures) to map screenshots, track coverage gaps, and compare releases against a human-approved baseline.</p>
          ${
            !ctx.state?.connected
              ? `<div class="fm-banner purple" style="border:1px solid #d6c3ed;border-radius:8px;padding:10px 12px">
                  <div class="fm-banner-text">
                    <strong>Agent disconnected</strong>
                    <span>You can still import reports manually or inspect baseline captures offline.</span>
                  </div>
                  <div class="fm-banner-actions">
                    <button class="btn" data-action="connect-agent">Connect agent</button>
                  </div>
                </div>`
              : ''
          }
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:4px">
            <button class="btn primary" data-action="empty-import">Import partial Playwright report</button>
            <button class="btn" data-action="empty-load-sample">Load Notification Centre baseline</button>
            <button class="btn quiet" data-action="go" data-page="workshop" data-id="">Open Workshop ${icon('arrow')}</button>
          </div>
        </div>
      </div>
    `
  }

  // ---- RENDERING: CANVAS VIEW ----
  function renderStepCard(stepId, idx, feat, c, isBaselineLane = false) {
    const meta = STEP_META[stepId] || { title: stepId, action: '' }
    const diffId = !isBaselineLane ? c.stepDiffs?.[stepId] : null
    const diff = diffId ? getDiffById(diffId) : null
    const rev = diffId ? reviewMeta(diffId) : null
    const isMissing = !isBaselineLane && c.missingCaptureStep === stepId

    let cardClass = 'fm-step-card'
    if (isMissing) cardClass += ' missing-evidence'
    else if (diff) {
      if (rev.status === 'regression') cardClass += ' has-regression'
      else if (rev.status === 'expected' || rev.status === 'dynamic') cardClass += ' accepted'
      else cardClass += ' has-diff'
    }

    const diffTag = isMissing
      ? `<span class="fm-step-diff-tag purple">Missing capture · Not a failure</span>`
      : diff
        ? `<span class="fm-step-diff-tag ${rev.tone}">${esc(rev.status === 'open' ? diff.category : rev.label)}</span>`
        : ''

    return `
      <button class="${cardClass}" data-node="step" data-action="${diff ? 'open-diff' : 'open-replay'}" data-diff="${esc(diffId || '')}" data-case="${esc(c.id)}" data-step-idx="${idx}">
        <div class="fm-step-top">
          <span>Step 0${idx + 1}</span>
          <span>${isBaselineLane ? esc(activeBaseline().version) : isMissing ? 'No capture' : 'Passed'}</span>
        </div>
        <div class="fm-thumb">
          ${
            isMissing
              ? `<div class="fm-thumb-missing"><strong>Screenshot missing</strong><span>Functional assertion passed in run #419</span></div>`
              : `<img src="${esc(capture(stepId))}" alt="${esc(meta.title)}" loading="lazy">`
          }
        </div>
        <div class="fm-step-title">${esc(meta.title)}</div>
        <div class="fm-step-action">${esc(c.id === 'case-02' && stepId === 'mail' ? 'Open forwarded link as another reviewer.' : meta.action)}</div>
        ${diffTag}
      </button>
    `
  }

  function renderFeatureCard(feat) {
    const isFocused = L.activeFeature === feat.id
    const matches = featureMatchesFilter(feat)
    const openDiffs = feat.id === 'approval' ? openApprovalDiffCount() : 0
    const planning = isPlanningScenario()

    const healthBadges = []
    if (feat.id === 'approval') {
      healthBadges.push(`<button class="fm-health-btn green" data-node="health" data-action="open-replay" data-case="case-01" data-step-idx="0">Functional: 2 passed</button>`)
      if (!planning) {
        healthBadges.push(
          `<button class="fm-health-btn ${openDiffs > 0 ? 'amber' : 'green'}" data-node="health" data-action="open-diff" data-diff="diff-label">Visual review: ${openDiffs > 0 ? `${openDiffs} open` : 'All reviewed'}</button>`,
        )
      }
      healthBadges.push(`<button class="fm-health-btn purple" data-node="health" data-action="set-filter" data-filter="gaps">Coverage gap: 1 untested</button>`)
    } else if (feat.id === 'preferences') {
      healthBadges.push(`<button class="fm-health-btn green" data-node="health" data-action="open-replay" data-case="case-04" data-step-idx="0">Functional: 2 passed</button>`)
      if (L.importedPartial) {
        healthBadges.push(`<button class="fm-health-btn purple" data-node="health" data-action="open-replay" data-case="case-05" data-step-idx="2">Missing evidence: 1 capture</button>`)
      } else if (!planning) {
        healthBadges.push(`<button class="fm-health-btn green" data-node="health" data-action="open-diff" data-diff="diff-saved">2 additions accepted</button>`)
      }
    } else {
      healthBadges.push(`<button class="fm-health-btn amber" data-node="health" data-action="set-filter" data-filter="stale">Unexecuted · Stale (14d)</button>`)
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
                  <span class="fm-badge purple">${esc(c.verdict)}</span>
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
                    <button class="btn quiet" data-node="btn" data-action="go" data-page="plan" data-id="${esc(c.gapDecisionId)}">Decision ${icon('arrow')}</button>
                  </div>
                </div>
              </div>
            `
          }

          const branchSteps = c.steps.slice(1)
          const ghostHtml = c.removedBetween
            ? `<button class="fm-ghost-step" data-node="step" data-action="open-diff" data-diff="${esc(c.removedBetween.diffId)}">
                <span>Removed from ${esc(activeBaseline().version)}</span>
                <strong>Find request (Workspace)</strong>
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
              <div class="fm-step-chain">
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
          <span class="eyebrow" style="margin-right:4px">Branches</span>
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
      // Test case view (or Feature 03 without shared step)
      bodyHtml = `
        <div class="fm-case-list">
          ${feat.cases
            .map((c) => {
              if (c.isGap) {
                const prop = L.gapProposals[c.gapTaskId]
                return `
                  <div class="fm-case-box gap">
                    <div class="fm-case-info">
                      <span class="fm-badge purple">${esc(c.num)} · ${esc(c.verdict)}</span>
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
                            <div class="fm-step-chain">${c.baselineSteps.map((sId, idx) => renderStepCard(sId, idx, feat, c, true)).join('')}</div>
                          </div>`
                        : ''
                    }
                    <div>
                      <div class="fm-lane-label">${planning ? 'Current baseline · v1.7.0' : `Current run · ${esc(ctx.state?.release || 'v1.8.0')}`}</div>
                      <div class="fm-step-chain">${c.steps.map((sId, idx) => renderStepCard(sId, idx, feat, c, false)).join('')}</div>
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
              !planning && feat.id === 'approval'
                ? `<button class="btn primary" data-node="btn" data-action="open-diff" data-diff="diff-label">Compare v1.7.0 vs v1.8.0</button>`
                : ''
            }
            <button class="btn" data-node="btn" data-action="preview" data-page="evolution" data-id="${esc(feat.prId)}">${esc(feat.pr)}</button>
            <button class="btn quiet" data-node="btn" data-action="go" data-page="tasks" data-id="${esc(feat.taskId)}">${esc(feat.taskId)} ${icon('arrow')}</button>
          </div>
        </div>
        <p class="fm-feature-desc">${esc(feat.description)}</p>
        <div class="fm-urls">
          <span><strong>Staging</strong> <code>https://staging.orbit.example${esc(feat.path)}</code></span>
          <span><strong>Production</strong> <code>https://orbit.example${esc(feat.path)}</code></span>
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
    const openCount = planning ? 0 : openApprovalDiffCount()

    root.innerHTML = `
      <div class="fm-header">
        <div class="fm-title-group">
          <span class="eyebrow">Notification Centre · ${esc(ctx.state?.release || 'v1.8.0')} vs ${esc(base.version)}</span>
          <div class="fm-title-row">
            <h1>Feature map</h1>
            <span class="fm-badge ${base.version === 'v1.7.0' ? 'green' : 'blue'}">Approved baseline: ${esc(base.version)}</span>
            ${!planning ? `<span class="fm-badge ${openCount > 0 ? 'amber' : 'green'}">${openCount > 0 ? `${openCount} visual diffs open` : 'Visual diffs reviewed'}</span>` : '<span class="fm-badge blue">Planning · awaiting v1.8.0 run</span>'}
          </div>
        </div>
        <div class="fm-header-actions">
          ${routeId ? `<button class="btn quiet" data-action="back">${icon('back')} Return</button>` : ''}
          <button class="btn" data-action="open-modal" data-modal="import">Import report</button>
          <button class="btn" data-action="toggle-health">Health & gaps</button>
          ${!planning ? `<button class="btn primary" data-action="open-diff" data-diff="diff-label">Compare label change</button>` : ''}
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
            ['visual', 'Visual changes'],
            ['gaps', 'Coverage gaps'],
            ['stale', 'Stale / missing'],
            ['pr248', 'PR #248'],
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
                <button class="btn primary" data-action="set-ref" data-ref="baseline-v1.7.0">Switch to compatible baseline v1.7.0</button>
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
          <div class="fm-world" data-role="world">
            <svg class="fm-wires" width="1580" height="1120" fill="none">
              <path d="M540 580 V620" stroke="#9aa39b" stroke-width="2" stroke-dasharray="5 5"/>
              <path d="M1052 210 H1100" stroke="#9aa39b" stroke-width="2" stroke-dasharray="5 5"/>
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
      canvasCtrl = ctx.canvas(viewport, world, { width: 1580, height: 1120, fit: true })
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

  // Targeted filter/search update (no canvas teardown!)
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

  // Targeted branch selection highlight (no canvas teardown!)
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
      const openDiffs = openApprovalDiffCount()
      host.innerHTML = `
        <aside class="fm-drawer" aria-label="Feature health and coverage">
          <div class="fm-drawer-head">
            <div>
              <span class="eyebrow">Feature health & coverage</span>
              <h3>Notification Centre · ${esc(ctx.state?.release || 'v1.8.0')}</h3>
            </div>
            <button class="btn quiet" data-action="close-drawer" aria-label="Close drawer">${icon('close')}</button>
          </div>
          <div class="fm-drawer-body">
            <div class="fm-baseline-box">
              <span class="eyebrow">Approved baseline</span>
              <strong>${esc(base.version)} · Intact</strong>
              <p class="muted" style="font-size:12.5px">Approved ${esc(base.date)} by ${esc(base.approvedBy)}. Deploying v1.8.0 never replaces a baseline automatically.</p>
            </div>

            <div class="fm-meta-grid">
              <div><small>Functional runs</small><strong>4 passed · 0 failed</strong></div>
              <div><small>Visual review</small><strong>${openDiffs} open diffs</strong></div>
              <div><small>Coverage gaps</small><strong>2 planned / untested</strong></div>
              <div><small>Verification freshness</small><strong>1 stale (14d)</strong></div>
            </div>

            <div>
              <span class="eyebrow">Coverage matrix</span>
              <div class="fm-link-list" style="margin-top:8px">
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>NC-42 · Direct approval link</strong>
                    <small>Planned ✓ · Implemented ✓ · Tested ✓ · Visual review ${openDiffs ? 'open' : 'done'}</small>
                  </div>
                  <button class="btn" data-action="open-diff" data-diff="diff-label">Inspect</button>
                </div>
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>NC-43 · Email preferences</strong>
                    <small>Planned ✓ · Implemented ✓ · Tested ✓ · ${L.importedPartial ? '1 capture missing' : 'Verified ✓'}</small>
                  </div>
                  <button class="btn" data-action="open-diff" data-diff="diff-saved">Inspect</button>
                </div>
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>NC-44 · Expired link fallback</strong>
                    <small>${ctx.state?.agreed ? 'Agreed ✓' : 'Decision open'} · PR #251 logs only · No E2E test</small>
                  </div>
                  <button class="btn" data-action="go" data-page="tasks" data-id="NC-44">NC-44</button>
                </div>
                <div class="fm-ref-row">
                  <div class="fm-ref-row-info">
                    <strong>NC-46 · Revoked access boundary</strong>
                    <small>Planned ✓ · Manual check 14d ago (Stale)</small>
                  </div>
                  <button class="btn" data-action="propose-test" data-gap="NC-46">Propose test</button>
                </div>
              </div>
            </div>

            <div class="fm-meta-grid">
              <div><small>Reviewer completion rate</small><strong>Unknown (not measured)</strong></div>
              <div><small>Last staging run</small><strong>Run #418 · 2h ago</strong></div>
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
      const meta = STEP_META[stepId] || { title: stepId }
      const isMissing = c.missingCaptureStep === stepId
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
                  ? `<div style="padding:36px 16px;text-align:center;color:var(--blue)">
                      <strong>Screenshot missing in partial import (Run #419)</strong>
                      <p class="muted" style="margin-top:6px;font-size:12.5px">A missing capture is recorded separately from a failed assertion. Re-run with screenshots enabled to verify visuals.</p>
                    </div>`
                  : `<img src="${esc(capture(stepId))}" alt="${esc(meta.title)}">
                     ${
                       L.drawer.showHotspot && meta.hotspot
                         ? `<div class="fm-hotspot" style="left:${meta.hotspot.left}%;top:${meta.hotspot.top}%;width:${meta.hotspot.width}%;height:${meta.hotspot.height}%">
                             <span class="fm-hotspot-label">${esc(meta.hotspot.label)}</span>
                           </div>`
                         : ''
                     }`
              }
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:6px">
              <button class="btn ${L.drawer.showHotspot ? 'primary' : ''}" data-action="toggle-hotspot">${L.drawer.showHotspot ? 'Hide target overlay' : 'Show target overlay'}</button>
              ${!isMissing ? `<button class="btn" data-action="open-fullres" data-img="${esc(stepId)}" data-title="${esc(meta.title)}">${icon('expand')} Full resolution</button>` : ''}
              ${diffId ? `<button class="btn primary" data-action="open-diff" data-diff="${esc(diffId)}">Compare diff</button>` : ''}
            </div>

            <div>
              <span class="eyebrow">Action & result</span>
              <p style="margin-top:4px;font-size:13px"><strong>Action:</strong> ${esc(meta.action)}</p>
              <p style="margin-top:3px;font-size:13px"><strong>Expected:</strong> ${esc(meta.expected)}</p>
              <p style="margin-top:3px;font-size:13px"><strong>Observed:</strong> ${esc(meta.observed)}</p>
            </div>

            <div class="fm-meta-grid">
              <div><small>Environment</small><strong>Staging · ${esc(ctx.state?.release || 'v1.8.0')}</strong></div>
              <div><small>Browser & viewport</small><strong>Chromium 131 · 1280×800</strong></div>
              <div><small>Preconditions</small><strong>${esc(meta.preconditions || 'Signed in')}</strong></div>
              <div><small>Masked input</small><code>${esc(meta.masked || '—')}</code></div>
            </div>

            <div>
              <span class="eyebrow">Functional assertion</span>
              <p style="margin-top:4px;font-size:12.5px">${esc(meta.assertion || 'Passed')}</p>
            </div>

            <div>
              <span class="eyebrow">Test code · approvals.spec.ts</span>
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

  // ---- RENDERING: FULL-WIDTH INVESTIGATION / COMPARISON WORKSPACE ----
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
            <span>${esc(ref.mismatch)} Switch to a compatible reference (such as Approved baseline v1.7.0) to inspect differences accurately.</span>
          </div>
          <div class="fm-banner-actions">
            <button class="btn primary" data-action="set-ref" data-ref="baseline-v1.7.0">Use Approved baseline v1.7.0</button>
          </div>
        </div>
      `
    }

    if (L.compareMode === 'side') {
      return `
        <div class="fm-side-by-side">
          <div class="fm-frame-col">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="eyebrow">${esc(diff.beforeLabel)}</span>
              <span class="fm-badge">${esc(ref.short)}</span>
            </div>
            <div class="fm-img-wrap">
              <img src="${esc(capture(diff.beforeImg))}" alt="${esc(diff.beforeLabel)}">
            </div>
            ${
              diff.removedImg
                ? `<div class="fm-frame-col" style="margin-top:8px">
                    <span class="eyebrow">Removed intermediate step in v1.7.0 · Find request</span>
                    <div class="fm-img-wrap" style="opacity:0.78">
                      <img src="${esc(capture(diff.removedImg))}" alt="Removed workspace step">
                    </div>
                  </div>`
                : ''
            }
          </div>
          <div class="fm-frame-col">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="eyebrow">${esc(diff.afterLabel)}</span>
              <span class="fm-badge blue">${esc(ctx.state?.release || 'v1.8.0')} · Current</span>
            </div>
            <div class="fm-img-wrap ${L.pinMode ? 'pin-ready' : ''}" data-role="pin-surface">
              <img src="${esc(capture(diff.afterImg))}" alt="${esc(diff.afterLabel)}">
              ${pinMarkers}
              ${pendingMarker}
            </div>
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
          <span>${esc(ctx.state?.release || 'v1.8.0')} (<strong data-role="slider-val">${L.sliderPos}%</strong>)</span>
        </div>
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
      `
    }

    // Differences-only mode (shows all diffs on the same screen for approval step 03!)
    const screenDiffs =
      diff.stepId === 'regression'
        ? DIFFS.filter((d) => d.stepId === 'regression')
        : [diff]

    return `
      <div class="fm-diff-only-wrap">
        <img src="${esc(capture(diff.afterImg))}" alt="${esc(diff.afterLabel)}">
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
      <p class="muted" style="text-align:center;font-size:12.5px">Unchanged pixels are dimmed. Click any highlighted region to review it independently.</p>
    `
  }

  function renderDiffReviewCards(activeDiff) {
    const relatedDiffs =
      activeDiff.featureId === 'approval'
        ? DIFFS.filter((d) => d.featureId === 'approval')
        : DIFFS.filter((d) => d.featureId === 'preferences')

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
              ${!isCurrent ? `<button class="btn" data-action="select-diff" data-diff="${esc(d.id)}">Inspect screenshot</button>` : ''}
              <select class="fm-select" style="min-height:32px;font-size:12.5px;flex:1 1 170px" aria-label="Classify ${esc(d.title)}" data-role="classify-select" data-diff="${esc(d.id)}">
                ${CLASSIFICATIONS.map((c) => `<option value="${c.id}" ${c.id === rev.status ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
              </select>
              ${
                d.id === 'diff-route' && rev.status !== 'expected'
                  ? `<button class="btn primary" data-action="quick-accept" data-diff="diff-route">Accept shorter route</button>`
                  : ''
              }
              ${
                d.id === 'diff-timestamp' && rev.status !== 'dynamic'
                  ? `<button class="btn" data-action="save-dynamic-rule" data-diff="diff-timestamp">Ignore [data-testid="updated-at"]</button>`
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
    const openCount = openApprovalDiffCount()
    const pins = L.pins[diff.id] || []
    const finding = L.agentFindings[diff.id]

    return `
      <div class="fm-baseline-box">
        <span class="eyebrow">Baseline governance</span>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <strong>Active baseline: ${esc(base.version)}</strong>
          <span class="fm-badge ${base.version === 'v1.7.0' ? 'green' : 'blue'}">${base.version === 'v1.7.0' ? 'Intact' : 'Replaced'}</span>
        </div>
        <p class="muted" style="font-size:12px">Accepting individual differences does not replace the baseline. A human must explicitly approve replacement separately.</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:2px">
          <button class="btn ${openCount === 0 ? 'primary' : ''}" data-action="open-modal" data-modal="approve-baseline">Approve ${esc(ctx.state?.release || 'v1.8.0')} as baseline</button>
          ${base.version !== 'v1.7.0' ? `<button class="btn quiet" data-action="revert-baseline">Restore v1.7.0</button>` : ''}
        </div>
      </div>

      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <span class="eyebrow">Agent investigation</span>
          <button class="btn" style="min-height:30px;padding:4px 10px" data-action="investigate-agent" data-diff="${esc(diff.id)}">${icon('agent')} Investigate</button>
        </div>
        ${
          finding
            ? finding.loading
              ? `<div class="fm-agent-box"><strong>Investigating ${esc(diff.title)}…</strong><span class="muted">Checking Decision 04, NC-42, and PR #248…</span></div>`
              : `<div class="fm-agent-box">
                  <span class="eyebrow" style="color:var(--purple)">Confirmed facts (cited)</span>
                  <ul>${finding.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                  <span class="eyebrow" style="color:var(--purple);margin-top:4px">Hypotheses</span>
                  <ul>${finding.hypotheses.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
                  <span class="eyebrow" style="color:var(--purple);margin-top:4px">Options</span>
                  <ul>${finding.options.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
                </div>`
            : `<p class="muted" style="font-size:12.5px">Ask an agent to compare this change against requirements, tasks, and PR diffs. Facts and hypotheses are kept separate.</p>`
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
    const ref = currentRef()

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
          <button class="btn" data-action="go" data-page="evolution" data-id="v1.8.0">Open release v1.8.0 ${icon('arrow')}</button>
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
              <span class="eyebrow">Independent differences in this journey</span>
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

  // Targeted updates inside Investigate view (no full re-render!)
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

  // ---- MODALS (IMPORT, BASELINE APPROVAL, FULL-RES) ----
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
                <span class="eyebrow">Import evidence · Playwright / CLI</span>
                <h3>Import partial report (Run #419)</h3>
              </div>
              <button class="btn quiet" data-action="close-modal">${icon('close')}</button>
            </div>
            <p class="muted" style="font-size:13px">Simulate importing a partial Playwright JSON report. Missing screenshots remain explicitly labeled and are never confused with failed assertions. Planned scenarios without tests remain visible.</p>
            <div class="fm-meta-grid">
              <div><small>Source</small><strong>playwright-run-419.json</strong></div>
              <div><small>Environment</small><strong>Staging · Chromium 131</strong></div>
              <div><small>Included captures</small><strong>11 of 12 screenshots</strong></div>
              <div><small>Missing evidence</small><strong>Case 05 · Step 03 capture</strong></div>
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
      const openCount = openApprovalDiffCount()
      const hasRegression = ['diff-route', 'diff-label', 'diff-timestamp'].some((id) => L.reviews[id]?.status === 'regression')
      host.innerHTML = `
        <div class="fm-modal-backdrop" data-action="close-modal">
          <div class="fm-modal" data-stop="1" role="dialog" aria-label="Approve replacement baseline">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <span class="eyebrow">Human baseline approval</span>
                <h3>Approve ${esc(ctx.state?.release || 'v1.8.0')} as new baseline?</h3>
              </div>
              <button class="btn quiet" data-action="close-modal">${icon('close')}</button>
            </div>
            ${
              openCount > 0 || hasRegression
                ? `<div class="fm-banner amber" style="border:1px solid #ebd0a0;border-radius:8px;padding:10px 12px">
                    <div class="fm-banner-text">
                      <strong>${openCount > 0 ? `${openCount} difference(s) still open` : 'Regression flagged'}</strong>
                      <span>We recommend resolving open differences before replacing v1.7.0. Prior baseline v1.7.0 will be preserved in history for rollback.</span>
                    </div>
                  </div>`
                : `<p class="muted" style="font-size:13px">All differences have been reviewed. Prior baseline <strong>v1.7.0</strong> will be preserved in baseline history with its approval timestamp.</p>`
            }
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px">
              <strong>Reason for replacement</strong>
              <input type="text" value="Verified v1.8.0 direct approval route and preferences confirmation" data-role="baseline-reason" style="min-height:36px;padding:6px 10px;border:1px solid var(--line);border-radius:7px">
            </label>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
              <button class="btn quiet" data-action="close-modal">Keep v1.7.0 intact</button>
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
                <span class="eyebrow">Original capture · 1280×800</span>
                <h3>${esc(L.modal.title)}</h3>
              </div>
              <button class="btn quiet" data-action="close-modal">${icon('close')}</button>
            </div>
            <img src="${esc(capture(L.modal.img))}" alt="${esc(L.modal.title)}">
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

  // ---- EVENT DELEGATION (scoped to root + { signal: ctx.signal }) ----
  root.addEventListener(
    'click',
    (e) => {
      // Pin placement on screenshot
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
          setDiffStatus(el.dataset.diff, 'expected', { note: 'Accepted shorter direct route (Decision 04 · NC-42)' })
          updateDiffCardsAndHeader()
          break
        case 'save-dynamic-rule':
          setDiffStatus(el.dataset.diff, 'dynamic', { rule: 'ignore [data-testid="updated-at"]' })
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
          toast('Imported partial Playwright report #419 (1 capture missing, 2 gaps visible).')
          renderCurrent()
          break
        case 'empty-import':
          L.importedPartial = true
          L.loadedInEmpty = true
          toast('Imported partial Playwright report #419.')
          renderCurrent()
          break
        case 'empty-load-sample':
          L.loadedInEmpty = true
          toast('Loaded Notification Centre baseline.')
          renderCurrent()
          break
        case 'confirm-baseline': {
          const reason = root.querySelector('[data-role="baseline-reason"]')?.value?.trim() || 'Human approved replacement baseline'
          L.baselineHistory.forEach((b) => {
            b.active = false
          })
          const nextVer = ctx.state?.release || 'v1.8.0'
          L.baselineHistory.unshift({
            version: nextVer,
            approvedBy: 'You',
            date: 'Dec 19',
            reason,
            active: true,
          })
          L.modal = null
          toast(`Approved ${nextVer} as new baseline. v1.7.0 preserved in history.`)
          renderCurrent()
          break
        }
        case 'revert-baseline':
          L.baselineHistory.forEach((b) => {
            b.active = b.version === 'v1.7.0'
          })
          toast('Restored v1.7.0 as active approved baseline.')
          renderCurrent()
          break
        case 'investigate-agent':
          runAgentTask('diff', el.dataset.diff, `Investigate ${getDiffById(el.dataset.diff).title}`)
          break
        case 'propose-test':
          runAgentTask('gap', el.dataset.gap, `Propose E2E test for ${el.dataset.gap}`)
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
        const extra = status === 'dynamic' ? { rule: 'ignore [data-testid="updated-at"]' } : {}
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

  // Keyboard Escape handling (scoped with signal)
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

  // External shared state sync (uxchange)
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
