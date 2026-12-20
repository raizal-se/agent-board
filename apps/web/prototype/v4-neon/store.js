// v4-neon prototype · store.js
// The ONE shared record and all pure derivations.
// Every visual across Gather, Understand, Shape, and Agree is derived from this single state.

export const PEOPLE = [
  { id: 'You', name: 'You', area: 'Product', role: 'Product lead', stake: 'Make sure the 17 Dec rehearsal failure cannot repeat' },
  { id: 'Theo', name: 'Theo', area: 'Engineering', role: 'Engineering', stake: 'Keep one derivation rule without breaking older boards' },
  { id: 'Kai', name: 'Kai', area: 'Engineering', role: 'Engineering (joining)', stake: 'Understand why #300 was reverted and what is left to settle' },
  { id: 'Ines', name: 'Ines', area: 'Design', role: 'Product design', stake: 'Ensure grouped For-you items open cleanly without losing drafts' },
  { id: 'Lena', name: 'Lena', area: 'QA', role: 'QA and release', stake: 'Verify every criterion has a concrete fixture or staging check' },
];

export const AGENT_NAME = "Theo's agent";

export const DEPTH_LEVELS = {
  low: {
    id: 'low',
    label: 'Light',
    summary: 'Small reversible change. Requires Direction, Scope fence, and zero blocking gaps.',
    requiredAreas: ['Product', 'Engineering'],
  },
  medium: {
    id: 'medium',
    label: 'Standard',
    summary: 'Cross-surface UI and query rule for 2 to 6 teammates. Requires observable criteria, zero blocking gaps, and all four area checks.',
    requiredAreas: ['Product', 'Engineering', 'Design', 'QA'],
  },
  high: {
    id: 'high',
    label: 'Thorough',
    summary: 'High cost of being wrong (migrations or external rollout). Requires every source verified, explicit assumption triggers, and all area checks.',
    requiredAreas: ['Product', 'Engineering', 'Design', 'QA'],
  },
};

export const EXISTING_KNOWLEDGE = [
  {
    id: 'kb-300',
    title: 'Prior attempt: PR #300 and Revert #310',
    kind: 'Prior commit',
    origin: 'Existing repo',
    by: 'Kai (via repo search)',
    path: 'git log #300..#310',
    summary: 'PR #300 cleared For-you items when opened ("mark as read"). Reverted by #310 because opening an item to inspect it hid pending approvals.',
    keywords: ['read', 'mark', '300', '310', 'revert', 'clear', 'open', 'for you'],
    feeds: ['C2', 'D08'],
  },
  {
    id: 'kb-still-ok',
    title: 'Shipped capability: M0/M1 Still OK diff flow',
    kind: 'Existing capability',
    origin: 'Existing docs',
    by: 'Existing architecture',
    path: 'docs/plan/contracts-and-health-proposal.md',
    summary: 'v2.6.0 already ships append-only history and scoped Still OK re-confirmation when an agreed item changes. Reuse it rather than adding a new gate.',
    keywords: ['still ok', 'approval', 'diff', 'change', 'm0', 'm1', 'v2.6'],
    feeds: ['C1', 'C2'],
  },
  {
    id: 'kb-epic-card',
    title: 'Second badge call site: EpicCard.tsx',
    kind: 'Code fact',
    origin: 'Existing repo',
    by: AGENT_NAME,
    path: 'apps/web/src/v2/EpicCard.tsx:44',
    summary: 'Epic list cards also render a badge count from needsYou. Keeping one derivation rule fixes both the board header and the epic list.',
    keywords: ['badge', 'count', 'epiccard', 'needsyou', 'card', 'list'],
    feeds: ['C3', 'D07'],
  },
];

function baseSources() {
  return [
    {
      id: 'rehearsal',
      title: '17 Dec handoff rehearsal notes',
      kind: 'Observed reality',
      origin: 'Team session',
      by: 'You',
      at: '17 Dec 16:30',
      path: 'Rehearsal session · 17 Dec',
      facts: 'Engineering saw 3 of 15 pending actions on the board. A waiting plan approval sat at position #4 behind three task questions and went unnoticed.',
      verified: true,
      verifiedBy: 'You',
      unverifiedNote: '',
      feeds: ['story', 'C1'],
    },
    {
      id: 'board',
      title: 'Epic board screenshot: "For you 3"',
      kind: 'Screenshot',
      origin: 'Observed reality',
      by: 'Theo',
      at: '18 Dec 09:15',
      path: 'docs/demo/v2-01-epic-board.png',
      image: '../captures/ab-epic-board.png',
      imageCaption: 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)',
      callout: 'Badge reads "For you 3" with no cue that item #4 is a pending Plan approval.',
      facts: 'The badge reads For you 3 and Needs you lists three rows. Nothing on screen signals that a pending plan approval waits behind them.',
      verified: true,
      verifiedBy: 'Theo',
      unverifiedNote: '',
      feeds: ['story', 'C1', 'D09'],
    },
    {
      id: 'finding',
      title: 'Where the preview hides items',
      kind: 'Code fact',
      origin: 'Existing repo',
      by: AGENT_NAME,
      at: '18 Dec 09:40',
      path: 'packages/model/src/v2/rules/needs-you.ts',
      codeSnippet: 'export function needsYou(board, max = 3) {\n  // line 58: truncates before badge count\n  return items.slice(0, max ?? 3);\n}\n// EpicBoard.tsx:138 passes needs.length to badge',
      facts: 'needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task.',
      recommendation: 'Derive the full list once and count each action.',
      verified: false,
      verifiedBy: null,
      unverifiedNote: 'Needs Product confirmation on what counts as "one action" (see U12).',
      feeds: ['C1', 'C3', 'D07', 'U12'],
    },
    {
      id: 'roadmap',
      title: 'Handoff pilot roadmap excerpt',
      kind: 'Planning doc',
      origin: 'Existing docs',
      by: 'You',
      at: '18 Dec 10:05',
      path: 'docs/plan/implementation-roadmap.md',
      facts: 'An engineer opens the board, sees a short list of questions, and cannot tell whether a plan approval needs attention. Verify that the badge counts outstanding actions consistently regardless of grouping, preview caps, or read state.',
      verified: true,
      verifiedBy: 'You',
      unverifiedNote: '',
      feeds: ['C1', 'C2', 'C3', 'D08'],
    },
  ];
}

function baseScratchpad() {
  return [
    {
      id: 'sc-1',
      by: 'Ines',
      at: '18 Dec 10:15',
      text: 'If someone clicks a For-you item while halfway through editing a draft, jumping pages will wipe their edit. Should it open in a side sheet instead?',
      promotedTo: null,
    },
    {
      id: 'sc-2',
      by: 'You',
      at: '18 Dec 10:40',
      text: 'Should we send Slack or email alerts for overdue approvals? Probably too noisy for a 5-person team; better to keep the board badge honest and defer alerts.',
      promotedTo: null,
    },
  ];
}

function basePillars() {
  return [
    {
      id: 'C1',
      title: 'See everything that needs you',
      short: 'See everything',
      summary: 'Derive the complete action list once so preview limits never hide a pending plan approval.',
      version: 1,
      areas: ['Product', 'Engineering', 'QA'],
      sources: ['rehearsal', 'board', 'finding', 'roadmap'],
      lastChangedBy: null,
      lastChangedAt: null,
      diffBefore: null,
      diffAfter: null,
    },
    {
      id: 'C2',
      title: 'Act on an item where it lives',
      short: 'Act where it lives',
      summary: 'Open each pending item directly at its context and keep it visible until acted on.',
      version: 1,
      areas: ['Product', 'Design', 'Engineering'],
      sources: ['roadmap', 'board'],
      lastChangedBy: null,
      lastChangedAt: null,
      diffBefore: null,
      diffAfter: null,
    },
    {
      id: 'C3',
      title: 'Trust the number',
      short: 'Trust the number',
      summary: 'Match the For-you badge count to the full list using one agreed counting unit.',
      version: 1,
      areas: ['Product', 'Engineering', 'QA'],
      sources: ['roadmap', 'finding'],
      lastChangedBy: null,
      lastChangedAt: null,
      diffBefore: null,
      diffAfter: null,
    },
  ];
}

function baseCriteria() {
  return [
    {
      id: 'C1.1',
      pillar: 'C1',
      env: 'CI',
      text: '15-action fixture makes all 15 actions reachable',
      example: 'Fixture with 12 task questions and 3 approvals renders all 15 items in the full list',
      version: 1,
    },
    {
      id: 'C1.2',
      pillar: 'C1',
      env: 'Staging',
      text: 'A plan approval is never hidden behind task questions',
      example: 'Plan approvals render in their own top group above per-task question groups',
      version: 1,
    },
    {
      id: 'C2.1',
      pillar: 'C2',
      env: 'Staging',
      text: 'Each item opens where it lives, by keyboard and pointer',
      example: 'Selecting a question opens that exact question panel rather than the top of the board',
      version: 1,
    },
    {
      id: 'C3.1',
      pillar: 'C3',
      env: 'CI',
      text: 'Badge equals list total in the agreed counting unit',
      example: 'A task with 3 open questions plus 1 plan approval adds ? to the badge (settle U12)',
      linkedQuestion: 'U12',
      version: 1,
    },
  ];
}

function baseDecisions() {
  return [
    {
      id: 'D07',
      pillar: 'C1',
      title: 'One rule derives both the full list and the 3-row preview',
      chosen: 'needsYou returns every pending item; the landing preview simply renders the first three plus a "+N more" cue.',
      rejected: [
        { option: 'Separate inbox query', why: 'Two queries drift apart and produce conflicting counts.' },
        { option: 'Raise the cap from 3 to 10', why: 'Still silently hides item #11 during busy weeks.' },
      ],
      by: 'Theo (Eng), You (Product)',
      at: '18 Dec 15:00',
      sources: ['finding'],
    },
    {
      id: 'D08',
      pillar: 'C2',
      title: 'Reading an item leaves it outstanding until acted on',
      chosen: 'Items remain in For you until the person decides, confirms, or explicitly defers them.',
      rejected: [
        { option: 'Clear on open ("mark as read")', why: 'Tried in PR #300 and reverted by #310 after people peeked and lost track of approvals.' },
      ],
      by: 'You (Product)',
      at: '18 Dec 15:00',
      sources: ['roadmap'],
    },
    {
      id: 'D09',
      pillar: 'C1',
      title: 'Clicking the badge opens the complete grouped list',
      chosen: 'Badge click opens the grouped For-you panel showing Plan reviews, Questions, and Changes.',
      rejected: [
        { option: 'Jump directly to needs[0]', why: 'Current v2.6.0 behaviour; strands users on a single task while hiding approvals.' },
      ],
      by: 'Ines (Design), Kai (Eng)',
      at: '18 Dec 15:00',
      sources: ['board'],
    },
  ];
}

function baseQuestions() {
  return [
    {
      id: 'U12',
      pillar: 'C3',
      criterionId: 'C3.1',
      sourceId: 'finding',
      short: 'Badge counting unit',
      title: 'What does the For-you badge count?',
      prompt: 'Suppose a task has 3 open questions and a plan approval waits beside it. What number should appear on the For-you badge?',
      addressedTo: 'You',
      area: 'Product',
      raisedBy: 'Theo',
      at: '18 Dec 15:30',
      blocking: true,
      status: 'open', // open | decided | assumed | deferred
      simulator: 'badge',
      recommended: 'action',
      recommendedBy: AGENT_NAME,
      recommendedReason: 'Matches the roadmap wording ("count outstanding actions once each") and prevents a task with 3 questions from looking like 1 quick click.',
      options: [
        {
          id: 'action',
          label: 'Each action once',
          badgeTotal: 4,
          taskContrib: 3,
          effect: 'Badge shows 4 (3 questions + 1 approval)',
          criterionText: 'Badge equals list total, counting each action once',
          example: 'A task with 3 open questions plus 1 plan approval adds 4 to the badge',
        },
        {
          id: 'row',
          label: 'Each grouped row once',
          badgeTotal: 2,
          taskContrib: 1,
          effect: 'Badge shows 2 (1 task row + 1 approval)',
          criterionText: 'Badge equals list total, counting each grouped row once',
          example: 'A task with 3 open questions plus 1 plan approval adds 2 to the badge',
        },
        {
          id: 'blocking',
          label: 'Blocking actions only',
          badgeTotal: 1,
          taskContrib: 0,
          effect: 'Badge shows 1 (requires classifying every question as blocking or non-blocking)',
          criterionText: 'Badge equals blocking actions only',
          example: 'A task with 3 open questions plus 1 plan approval adds 1 (approval only)',
        },
      ],
      previewOption: 'action',
      chosenOption: null,
      resolvedBy: null,
      resolvedAt: null,
      assumptionOwner: null,
      assumptionText: null,
      revisitTrigger: null,
      deferReason: null,
    },
    {
      id: 'U14',
      pillar: 'C2',
      criterionId: 'C2.1',
      sourceId: 'board',
      short: 'Draft safety when opening',
      title: 'What happens if you open a For-you item while editing a draft?',
      prompt: 'Kai is halfway through editing a plan note and clicks an item in For you. How should "open where it lives" protect the unsaved draft?',
      addressedTo: 'Ines',
      area: 'Design',
      raisedBy: 'Kai',
      at: '18 Dec 15:45',
      blocking: true,
      status: 'open',
      simulator: 'draft',
      recommended: 'sheet',
      recommendedBy: AGENT_NAME,
      recommendedReason: 'Opening in a side sheet keeps the current draft mounted underneath and avoids modal warning fatigue.',
      options: [
        {
          id: 'sheet',
          label: 'Open in a side sheet, keep draft intact',
          effect: 'Draft stays open on the left; zero lost typing or context switch',
          criterionText: 'Each item opens in a non-destructive side sheet where it lives, by keyboard and pointer',
          example: 'Opening a question mid-edit keeps the unsaved draft visible and intact',
        },
        {
          id: 'guard',
          label: 'Navigate full page with an unsaved-changes prompt',
          effect: 'Full page jump after asking "Save or discard draft?"',
          criterionText: 'Each item navigates where it lives with an unsaved-draft guard',
          example: 'Clicking a question with unsaved text prompts before leaving the page',
        },
      ],
      previewOption: 'sheet',
      chosenOption: null,
      resolvedBy: null,
      resolvedAt: null,
      assumptionOwner: null,
      assumptionText: null,
      revisitTrigger: null,
      deferReason: null,
    },
  ];
}

function baseAreaChecks() {
  return {
    Product: {
      area: 'Product',
      owner: 'You',
      focusPillars: ['C1', 'C2', 'C3'],
      checkPrompt: 'Does this scope prevent the 17 Dec rehearsal failure (3 of 15 visible) without bloating the board?',
      checkedAt: '18 Dec 15:10',
      checkedBy: 'You',
      pillarVersions: { C1: 1, C2: 1, C3: 1 },
      note: 'Scope and C1/C2 match the rehearsal failure; settling U12 badge unit next.',
    },
    Engineering: {
      area: 'Engineering',
      owner: 'Theo',
      focusPillars: ['C1', 'C2', 'C3'],
      checkPrompt: 'Can one needsYou derivation feed both preview and full list without breaking older boards?',
      checkedAt: '18 Dec 15:20',
      checkedBy: 'Theo',
      pillarVersions: { C1: 1, C2: 1, C3: 1 },
      note: 'Verified needs-you.ts single rule (D07) and A1 compatibility; waiting on U12 unit for C3.',
    },
    Design: {
      area: 'Design',
      owner: 'Ines',
      focusPillars: ['C1', 'C2'],
      checkPrompt: 'Do grouped For-you items open cleanly by keyboard and pointer without interrupting active work?',
      checkedAt: '18 Dec 15:25',
      checkedBy: 'Ines',
      pillarVersions: { C1: 1, C2: 1 },
      note: 'Grouped dialog layout verified (D09); deciding U14 draft protection next.',
    },
    QA: {
      area: 'QA',
      owner: 'Lena',
      focusPillars: ['C1', 'C3'],
      checkPrompt: 'Is every success criterion observable in CI or staging with a concrete example?',
      checkedAt: '18 Dec 15:28',
      checkedBy: 'Lena',
      pillarVersions: { C1: 1, C3: 1 },
      note: '15-action fixture covers C1.1 and C1.2; C3.1 check waits on U12 example.',
    },
  };
}

function baseAssumptions() {
  return [
    {
      id: 'A1',
      text: 'Older v2.6.0 boards load unchanged with no data migration required.',
      owner: 'Theo',
      status: 'accepted',
      revisitTrigger: 'Verify against v2.6.0 board snapshot before staging deploy',
      pillar: 'C1',
    },
    {
      id: 'A2',
      text: 'Boards are shared among 2 to 6 trusted teammates until M3 role permissions.',
      owner: 'You',
      status: 'accepted',
      revisitTrigger: 'Revisit before onboarding external stakeholders in M3',
      pillar: 'C3',
    },
  ];
}

function baseScope() {
  return {
    in: [
      { id: 'sc-in-1', text: 'Complete grouped For-you list', pillar: 'C1' },
      { id: 'sc-in-2', text: 'Open each item where it lives', pillar: 'C2' },
      { id: 'sc-in-3', text: 'Agreed badge counting unit', pillar: 'C3' },
      { id: 'sc-in-4', text: 'Invite a missing approver from the list', pillar: 'C2' },
      { id: 'sc-in-5', text: 'Second-role visibility check', pillar: 'C3' },
    ],
    out: [
      { id: 'sc-out-1', text: 'Clear item on open ("mark as read")', why: 'Tried in #300 and reverted by #310; caused missed approvals (D08).' },
      { id: 'sc-out-2', text: 'Email and Slack push reminders', why: 'Creates alert noise for a 5-person team; honest badge count is lighter.' },
    ],
    later: [
      { id: 'sc-lat-1', text: 'Workspace permission roles (M3)', why: 'Not needed for 2 to 6 trusted teammates today.' },
    ],
  };
}

export function createScenario(name = 'planning') {
  const s = {
    scenario: name,
    now: '18 Dec 16:00',
    viewer: 'You',
    step: 'understand', // gather | understand | shape | agree
    selectedNodeId: null,
    demo: null, // null | { id: 'newcomer' | 'change', beat: 0 }
    inspector: null, // null | { kind, id }
    epic: {
      id: 'EP-04',
      title: 'Planning pipeline: For you orientation',
      productLine: 'Agent Board helps a small team and their coding agents turn scattered ideas into shared understanding and an agreed Plan Contract before tasks move to Linear.',
      direction: 'A teammate who opens the Epic finds and acts on every item that needs them without help.',
      currentReality: 'In v2.6.0, needsYou caps results at 3 items and clicking the badge jumps straight to item #1. During the 17 Dec rehearsal, Engineering saw only 3 of 15 pending actions, hiding a waiting plan approval at position #4.',
      desiredReality: 'One derivation rule feeds both the full grouped For-you list and a trustworthy badge number. Every pending approval, question, or change opens right where it lives and stays visible until acted on.',
      whyNow: 'The 17 Dec rehearsal broke handoff: a blocking plan approval sat invisibly behind three task questions.',
      depth: 'medium',
      baseline: 'v2.6.0',
    },
    sources: [],
    scratchpad: [],
    assumptions: [],
    scope: { in: [], out: [], later: [] },
    pillars: [],
    criteria: [],
    decisions: [],
    questions: [],
    areaChecks: {},
    explainCheck: {
      answered: false,
      choice: null,
      correct: false,
    },
    history: [],
    seq: 0,
  };

  if (name === 'empty') {
    s.step = 'gather';
    s.now = '18 Dec 09:00';
    s.epic.direction = '';
    s.epic.currentReality = '';
    s.epic.desiredReality = '';
    s.epic.whyNow = 'Rehearsal on 17 Dec: Engineering saw 3 of 15 actions.';
    s.sources = [baseSources()[0]];
    s.scratchpad = [
      {
        id: 'sc-empty-1',
        by: 'You',
        at: '18 Dec 09:05',
        text: 'We need to check why Engineering only saw 3 items during rehearsal. Ask agent to inspect needs-you.ts first.',
        promotedTo: null,
      },
    ];
    s.areaChecks = {
      Product: { area: 'Product', owner: 'You', focusPillars: [], checkPrompt: 'Confirm problem framing and scope boundaries.', checkedAt: null, checkedBy: null, pillarVersions: {}, note: '' },
      Engineering: { area: 'Engineering', owner: 'Theo', focusPillars: [], checkPrompt: 'Confirm technical feasibility against existing codebase.', checkedAt: null, checkedBy: null, pillarVersions: {}, note: '' },
      Design: { area: 'Design', owner: 'Ines', focusPillars: [], checkPrompt: 'Confirm user interaction flow.', checkedAt: null, checkedBy: null, pillarVersions: {}, note: '' },
      QA: { area: 'QA', owner: 'Lena', focusPillars: [], checkPrompt: 'Confirm observable test criteria.', checkedAt: null, checkedBy: null, pillarVersions: {}, note: '' },
    };
    pushHistory(s, 'You', 'note', 'Started Epic from 17 Dec rehearsal observation');
    return s;
  }

  s.sources = baseSources();
  s.scratchpad = baseScratchpad();
  s.assumptions = baseAssumptions();
  s.scope = baseScope();
  s.pillars = basePillars();
  s.criteria = baseCriteria();
  s.decisions = baseDecisions();
  s.questions = baseQuestions();
  s.areaChecks = baseAreaChecks();

  pushHistory(s, 'You', 'gather', 'Added 17 Dec rehearsal notes (3 of 15 actions visible)');
  pushHistory(s, AGENT_NAME, 'gather', 'Inspected needs-you.ts: found max ?? 3 cap at line 58');
  pushHistory(s, 'Theo & You', 'decision', 'Settled D07, D08, D09 for the Shape path');
  pushHistory(s, 'Theo', 'gap', 'Raised U12: What does the For-you badge count? (blocks C3)');
  pushHistory(s, 'Kai', 'gap', 'Raised U14: Draft safety when opening a For-you item (blocks C2)');

  if (name === 'clear') {
    s.step = 'agree';
    s.now = '18 Dec 16:40';
    // Settle U12 and U14 so reviewers can immediately see the "Clear to commit -> Linear" state
    resolveQuestion(s, 'U12', 'action', 'You');
    resolveQuestion(s, 'U14', 'sheet', 'Ines');
    const finding = s.sources.find((x) => x.id === 'finding');
    if (finding) {
      finding.verified = true;
      finding.verifiedBy = 'You';
      finding.unverifiedNote = '';
    }
    confirmAreaClarity(s, 'Product', 'You', 'All 15 actions visible, badge counts each action once (D10). Ready for Linear.');
    confirmAreaClarity(s, 'Engineering', 'Theo', 'Single needsYou rule confirmed for both preview and full list.');
    confirmAreaClarity(s, 'Design', 'Ines', 'Side sheet protects active drafts (D11). Ready.');
    confirmAreaClarity(s, 'QA', 'Lena', 'All 4 criteria have concrete CI or staging checks.');
  }

  return s;
}

function pushHistory(s, by, kind, text, detail = '') {
  s.seq += 1;
  s.history.unshift({
    seq: s.seq,
    at: s.now,
    by,
    kind,
    text,
    detail,
  });
}

// ---------------------------------------------------------------- Pure derivations (Single source of truth)

export function getViewerPerson(s) {
  return PEOPLE.find((p) => p.id === s.viewer) || PEOPLE[0];
}

export function getBadgePreviewModel(s) {
  const u12 = s.questions.find((q) => q.id === 'U12');
  const activeOptionId = u12
    ? (u12.status === 'decided' ? u12.chosenOption : u12.previewOption || u12.recommended)
    : 'action';
  const opt = u12?.options?.find((o) => o.id === activeOptionId) || null;
  const settled = !u12 || u12.status === 'decided' || u12.status === 'assumed' || u12.status === 'deferred';
  if (!u12) {
    return { countLabel: '?', unitLabel: 'Not shaped yet', settled: false, taskContrib: 0, approvalContrib: 1 };
  }
  if (u12.status === 'open') {
    return {
      countLabel: '?',
      previewNumber: opt ? opt.badgeTotal : 4,
      unitLabel: `Pending U12 (previewing: ${opt?.label || 'Each action once'})`,
      settled: false,
      taskContrib: opt ? opt.taskContrib : 3,
      approvalContrib: 1,
    };
  }
  if (u12.status === 'assumed') {
    return {
      countLabel: String(opt?.badgeTotal ?? 4),
      previewNumber: opt?.badgeTotal ?? 4,
      unitLabel: `Assumed by ${u12.assumptionOwner}: ${opt?.label || 'Each action once'}`,
      settled: true,
      assumed: true,
      taskContrib: opt?.taskContrib ?? 3,
      approvalContrib: 1,
    };
  }
  if (u12.status === 'deferred') {
    return {
      countLabel: 'Deferred',
      previewNumber: null,
      unitLabel: 'Deferred out of this Epic',
      settled: true,
      deferred: true,
      taskContrib: 0,
      approvalContrib: 0,
    };
  }
  return {
    countLabel: String(opt?.badgeTotal ?? 4),
    previewNumber: opt?.badgeTotal ?? 4,
    unitLabel: `Agreed: ${opt?.label || 'Each action once'}`,
    settled: true,
    taskContrib: opt?.taskContrib ?? 3,
    approvalContrib: 1,
  };
}

export function getEffectiveCriterion(s, crit) {
  if (!crit.linkedQuestion) return { text: crit.text, example: crit.example, pending: false };
  const q = s.questions.find((x) => x.id === crit.linkedQuestion);
  if (!q) return { text: crit.text, example: crit.example, pending: false };
  if (q.status === 'decided') {
    const opt = q.options.find((o) => o.id === q.chosenOption);
    return {
      text: opt?.criterionText || crit.text,
      example: opt?.example || crit.example,
      pending: false,
      via: `Settled via ${q.id}`,
    };
  }
  if (q.status === 'assumed') {
    const opt = q.options.find((o) => o.id === (q.chosenOption || q.previewOption || q.recommended));
    return {
      text: `${opt?.criterionText || crit.text} (assumed, owner: ${q.assumptionOwner})`,
      example: opt?.example || crit.example,
      pending: false,
      assumed: true,
      via: `Assumed via ${q.id}`,
    };
  }
  if (q.status === 'deferred') {
    return {
      text: `${crit.text} (deferred out of Epic)`,
      example: q.deferReason || 'Moved out of scope',
      pending: false,
      deferred: true,
      via: `Deferred via ${q.id}`,
    };
  }
  return { text: crit.text, example: crit.example, pending: true, via: `Waiting on ${q.id}` };
}

export function deriveAreaStatus(s, area) {
  const check = s.areaChecks[area];
  const depthCfg = DEPTH_LEVELS[s.epic.depth] || DEPTH_LEVELS.medium;
  const required = depthCfg.requiredAreas.includes(area);
  if (!check) {
    return { area, status: 'needs-check', label: 'Needs check', required, changedPillars: [], openGaps: [] };
  }

  const changedPillars = [];
  for (const pid of check.focusPillars) {
    const p = s.pillars.find((x) => x.id === pid);
    if (!p) continue;
    const checkedVer = check.pillarVersions?.[pid] ?? 0;
    if (check.checkedAt && p.version > checkedVer) {
      changedPillars.push(p);
    }
  }

  const openGaps = s.questions.filter(
    (q) => q.status === 'open' && q.blocking && (q.area === area || check.focusPillars.includes(q.pillar))
  );
  const directGaps = s.questions.filter((q) => q.status === 'open' && q.blocking && q.area === area);

  if (s.pillars.length === 0) {
    return { area, status: 'not-shaped', label: 'No path shaped yet', required, changedPillars: [], openGaps: [] };
  }
  if (changedPillars.length > 0) {
    return {
      area,
      status: 'changed',
      label: `Changed (${changedPillars.map((p) => `${p.id} v${p.version}`).join(', ')})`,
      required,
      changedPillars,
      openGaps,
      directGaps,
    };
  }
  if (directGaps.length > 0) {
    return {
      area,
      status: 'gap',
      label: `${directGaps.length} open ${directGaps.length === 1 ? 'gap' : 'gaps'} in ${area}`,
      required,
      changedPillars: [],
      openGaps,
      directGaps,
    };
  }
  if (!check.checkedAt) {
    return { area, status: 'needs-check', label: 'Not checked yet', required, changedPillars: [], openGaps, directGaps };
  }
  if (openGaps.length > 0) {
    return {
      area,
      status: 'waiting-other',
      label: `Area clear · waits on ${openGaps.map((g) => g.id).join(', ')}`,
      required,
      changedPillars: [],
      openGaps,
      directGaps,
    };
  }
  return { area, status: 'clear', label: 'Clear', required, changedPillars: [], openGaps: [], directGaps: [] };
}

export function deriveClarity(s) {
  const depthCfg = DEPTH_LEVELS[s.epic.depth] || DEPTH_LEVELS.medium;
  const openBlocking = s.questions.filter((q) => q.status === 'open' && q.blocking);
  const settledAssumptions = [
    ...s.assumptions.filter((a) => a.status === 'accepted'),
    ...s.questions.filter((q) => q.status === 'assumed'),
  ];
  const uncheckedSources = s.sources.filter((src) => !src.verified);
  const areaStatuses = Object.keys(s.areaChecks).map((area) => deriveAreaStatus(s, area));
  const requiredStatuses = areaStatuses.filter((a) => a.required);
  const changedAreas = requiredStatuses.filter((a) => a.status === 'changed');
  const uncheckedAreas = requiredStatuses.filter((a) => a.status === 'needs-check' || a.status === 'not-shaped');

  const highDepthUncheckedSources = s.epic.depth === 'high' ? uncheckedSources.length : 0;
  const hasShape = Boolean(s.epic.direction && s.pillars.length > 0);

  const blockers = [];
  if (!hasShape) blockers.push('Shape a direction and at least one pillar before agreeing');
  for (const q of openBlocking) blockers.push(`${q.id} (${q.short}) needs ${q.addressedTo} (${q.area})`);
  for (const a of changedAreas) blockers.push(`${a.area} needs to re-check ${a.changedPillars.map((p) => p.id).join(', ')}`);
  for (const a of uncheckedAreas) blockers.push(`${a.area} has not checked their area yet`);
  if (highDepthUncheckedSources > 0) blockers.push(`${highDepthUncheckedSources} source(s) still unchecked (required at Thorough depth)`);

  const readyForLinear = hasShape && blockers.length === 0;

  return {
    depthCfg,
    hasShape,
    openBlocking,
    settledAssumptions,
    uncheckedSources,
    areaStatuses,
    changedAreas,
    uncheckedAreas,
    blockers,
    readyForLinear,
    stepSignals: {
      gather: `${s.sources.length} sources${uncheckedSources.length ? ` · ${uncheckedSources.length} unchecked` : ' · all verified'}`,
      understand: s.epic.direction
        ? `${s.assumptions.length + openBlocking.length} ${s.assumptions.length + openBlocking.length === 1 ? 'assumption' : 'assumptions'}`
        : 'No story yet',
      shape: s.pillars.length
        ? `${s.pillars.length} pillars · ${s.decisions.length} decisions`
        : 'Draft needed',
      agree: readyForLinear
        ? 'Clear for Linear'
        : `${openBlocking.length + changedAreas.length} unclear`,
    },
  };
}

/**
 * Pure graph derivation for the Shape Path Map.
 * Never stores layout coordinates in state; always computed from the one record.
 */
export function derivePathGraph(s) {
  const nodes = [];
  const edges = [];

  for (const src of s.sources) {
    nodes.push({
      id: src.id,
      col: 0,
      kind: 'source',
      title: src.title,
      meta: `${src.kind} · ${src.by}`,
      state: src.verified ? 'clear' : 'unclear',
      badge: src.verified ? 'Verified' : 'Unchecked',
    });
  }

  for (const p of s.pillars) {
    const pGaps = s.questions.filter((q) => q.pillar === p.id && q.status === 'open' && q.blocking);
    const areaChanged = Object.values(s.areaChecks).some(
      (chk) => chk.focusPillars.includes(p.id) && chk.checkedAt && p.version > (chk.pillarVersions?.[p.id] ?? 0)
    );
    const state = areaChanged ? 'changed' : pGaps.length > 0 ? 'unclear' : 'clear';
    nodes.push({
      id: p.id,
      col: 1,
      kind: 'pillar',
      title: `${p.id} · ${p.short}`,
      meta: `v${p.version} · ${p.areas.join(', ')}`,
      state,
      badge: areaChanged ? `v${p.version} changed` : pGaps.length > 0 ? `${pGaps.length} gap` : 'Clear',
    });
    for (const srcId of p.sources) {
      if (s.sources.some((x) => x.id === srcId)) {
        edges.push({ from: srcId, to: p.id, dashed: false, tone: 'neutral' });
      }
    }
  }

  for (const d of s.decisions) {
    nodes.push({
      id: d.id,
      col: 2,
      kind: 'decision',
      title: `${d.id} · ${d.title}`,
      meta: d.by,
      state: 'clear',
      badge: 'Decided',
    });
    edges.push({ from: d.pillar, to: d.id, dashed: false, tone: 'clear' });
  }

  for (const q of s.questions) {
    const state = q.status === 'open' ? 'unclear' : q.status === 'assumed' ? 'assumed' : q.status === 'deferred' ? 'deferred' : 'clear';
    const badge = q.status === 'open' ? `Open · ${q.addressedTo}` : q.status === 'assumed' ? `Assumed · ${q.assumptionOwner}` : q.status === 'deferred' ? 'Deferred' : 'Decided';
    nodes.push({
      id: q.id,
      col: 2,
      kind: 'question',
      title: `${q.id} · ${q.short}`,
      meta: q.status === 'open' ? `Blocks ${q.pillar}` : `Settled (${q.status})`,
      state,
      badge,
    });
    edges.push({ from: q.pillar, to: q.id, dashed: q.status === 'open' || q.status === 'assumed', tone: state });
  }

  for (const c of s.criteria) {
    const eff = getEffectiveCriterion(s, c);
    const p = s.pillars.find((x) => x.id === c.pillar);
    const areaChanged = p && Object.values(s.areaChecks).some(
      (chk) => chk.focusPillars.includes(p.id) && chk.checkedAt && p.version > (chk.pillarVersions?.[p.id] ?? 0)
    );
    const state = eff.pending ? 'unclear' : areaChanged ? 'changed' : eff.assumed ? 'assumed' : 'clear';
    nodes.push({
      id: c.id,
      col: 3,
      kind: 'criterion',
      title: `${c.id} · ${eff.text}`,
      meta: `${c.env}${eff.via ? ` · ${eff.via}` : ''}`,
      state,
      badge: eff.pending ? 'Blocked' : areaChanged ? 'Re-check' : c.env,
    });
    // Connect from linked question or decisions of that pillar
    if (c.linkedQuestion && s.questions.some((q) => q.id === c.linkedQuestion)) {
      edges.push({ from: c.linkedQuestion, to: c.id, dashed: eff.pending, tone: state });
    } else {
      const relatedMid = [
        ...s.decisions.filter((d) => d.pillar === c.pillar).map((d) => d.id),
        ...s.questions.filter((q) => q.pillar === c.pillar && q.criterionId === c.id).map((q) => q.id),
      ];
      if (relatedMid.length) {
        for (const mid of relatedMid) {
          edges.push({ from: mid, to: c.id, dashed: false, tone: state });
        }
      } else {
        edges.push({ from: c.pillar, to: c.id, dashed: false, tone: state });
      }
    }
  }

  return { nodes, edges };
}

export function getConnectedIds(graph, focusId) {
  if (!focusId) return null;
  const connected = new Set([focusId]);
  // Walk both upstream and downstream so the full lineage lights up
  const walk = (start, dir) => {
    const queue = [start];
    const seen = new Set([start]);
    while (queue.length) {
      const cur = queue.shift();
      for (const e of graph.edges) {
        const next = dir === 'up' ? (e.to === cur ? e.from : null) : (e.from === cur ? e.to : null);
        if (next && !seen.has(next)) {
          seen.add(next);
          connected.add(next);
          queue.push(next);
        }
      }
    }
  };
  walk(focusId, 'up');
  walk(focusId, 'down');
  return connected;
}

export function deriveLinearContractText(s) {
  const clarity = deriveClarity(s);
  const lines = [
    `# Plan Contract: ${s.epic.title}`,
    `Status: ${clarity.readyForLinear ? 'Clear for Linear execution' : `Not yet clear (${clarity.blockers.length} item(s) open)`}`,
    `Planning depth: ${clarity.depthCfg.label}`,
    '',
    `## Direction`,
    s.epic.direction || '(Not drafted yet)',
    '',
    `## Why now`,
    s.epic.whyNow || '(Not documented)',
    '',
    `## Scope`,
    `In: ${s.scope.in.map((x) => x.text).join('; ') || 'None'}`,
    `Out: ${s.scope.out.map((x) => `${x.text} (${x.why})`).join('; ') || 'None'}`,
    '',
    `## Key decisions`,
    ...s.decisions.map((d) => `- ${d.id}: ${d.title} -> ${d.chosen} [by ${d.by}]`),
    '',
    `## Observable success criteria`,
    ...s.criteria.map((c) => {
      const eff = getEffectiveCriterion(s, c);
      return `- ${c.id} (${c.env}): ${eff.text} | Example: ${eff.example}`;
    }),
    '',
    `## Accepted assumptions`,
    ...clarity.settledAssumptions.map((a) =>
      a.assumptionText
        ? `- ${a.id}: ${a.assumptionText} (Owner: ${a.assumptionOwner}; revisit: ${a.revisitTrigger})`
        : `- ${a.id}: ${a.text} (Owner: ${a.owner}; revisit: ${a.revisitTrigger})`
    ),
    '',
    `## Area clarity checks`,
    ...clarity.areaStatuses.map((a) => {
      const chk = s.areaChecks[a.area];
      return `- ${a.area} (${chk?.owner || 'Unassigned'}): ${a.label}${chk?.note ? ` - "${chk.note}"` : ''}`;
    }),
  ];
  return lines.join('\n');
}

// ---------------------------------------------------------------- Mutations (One record, append-only history)

export function toggleSourceVerify(s, sourceId, by = s.viewer) {
  const src = s.sources.find((x) => x.id === sourceId);
  if (!src) return null;
  src.verified = !src.verified;
  src.verifiedBy = src.verified ? by : null;
  if (src.verified) src.unverifiedNote = '';
  pushHistory(s, by, 'gather', `${src.verified ? 'Verified' : 'Marked unchecked'} source "${src.title}"`);
  return src;
}

export function addScratchNote(s, text, by = s.viewer) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const note = {
    id: `sc-${Date.now().toString(36).slice(-4)}-${s.scratchpad.length + 1}`,
    by,
    at: s.now,
    text: clean,
    promotedTo: null,
  };
  s.scratchpad.unshift(note);
  return note;
}

export function promoteScratchNote(s, noteId, mode = 'source', by = s.viewer) {
  const note = s.scratchpad.find((n) => n.id === noteId);
  if (!note || note.promotedTo) return null;
  if (mode === 'gap') {
    const id = `U${15 + s.questions.length}`;
    const q = {
      id,
      pillar: s.pillars[0]?.id || 'C1',
      criterionId: s.criteria[0]?.id || null,
      sourceId: null,
      short: note.text.slice(0, 36) + (note.text.length > 36 ? '...' : ''),
      title: note.text,
      prompt: `Promoted from ${note.by}'s thinking note. Decide, assume with an owner, or defer.`,
      addressedTo: 'You',
      area: 'Product',
      raisedBy: by,
      at: s.now,
      blocking: true,
      status: 'open',
      simulator: null,
      recommended: 'opt-a',
      recommendedBy: AGENT_NAME,
      recommendedReason: 'Clarify before moving to Linear.',
      options: [
        { id: 'opt-a', label: 'Include in this Epic', effect: 'Adds to current scope and requires an observable check' },
        { id: 'opt-b', label: 'Keep out of scope for now', effect: 'Documents the boundary in the Scope Fence' },
      ],
      previewOption: 'opt-a',
      chosenOption: null,
    };
    s.questions.push(q);
    note.promotedTo = id;
    pushHistory(s, by, 'gap', `Promoted thinking note to open gap ${id}`);
    return q;
  }
  const srcId = `src-${s.sources.length + 1}`;
  const src = {
    id: srcId,
    title: note.text.slice(0, 52) + (note.text.length > 52 ? '...' : ''),
    kind: 'Teammate note',
    origin: 'Team ideas',
    by: note.by,
    at: s.now,
    path: 'Promoted from thinking scratchpad',
    facts: note.text,
    verified: false,
    verifiedBy: null,
    unverifiedNote: 'Promoted from scratchpad; verify with evidence or codebase check.',
    feeds: ['story'],
  };
  s.sources.push(src);
  note.promotedTo = srcId;
  pushHistory(s, by, 'gather', `Promoted ${note.by}'s scratchpad note into Gather sources`);
  return src;
}

export function pullExistingKnowledge(s, kbId, by = s.viewer) {
  const kb = EXISTING_KNOWLEDGE.find((x) => x.id === kbId);
  if (!kb) return null;
  if (s.sources.some((x) => x.id === kb.id)) return null;
  const src = {
    id: kb.id,
    title: kb.title,
    kind: kb.kind,
    origin: kb.origin,
    by: kb.by,
    at: s.now,
    path: kb.path,
    facts: kb.summary,
    verified: true,
    verifiedBy: by,
    unverifiedNote: '',
    feeds: [...kb.feeds],
  };
  s.sources.push(src);
  for (const fid of kb.feeds) {
    const p = s.pillars.find((x) => x.id === fid);
    if (p && !p.sources.includes(src.id)) p.sources.push(src.id);
  }
  pushHistory(s, by, 'gather', `Pulled existing knowledge "${kb.title}" into Gather`);
  return src;
}

export function draftFromGather(s, by = s.viewer) {
  if (s.pillars.length > 0) return false;
  const defaults = createScenario('planning');
  s.sources = defaults.sources;
  s.assumptions = defaults.assumptions;
  s.scope = defaults.scope;
  s.pillars = defaults.pillars;
  s.criteria = defaults.criteria;
  s.decisions = defaults.decisions;
  s.questions = defaults.questions;
  s.epic.direction = defaults.epic.direction;
  s.epic.currentReality = defaults.epic.currentReality;
  s.epic.desiredReality = defaults.epic.desiredReality;
  s.epic.whyNow = defaults.epic.whyNow;
  // Reset area checks to unchecked so humans must actually inspect them!
  for (const area of Object.keys(s.areaChecks)) {
    const defChk = defaults.areaChecks[area];
    s.areaChecks[area] = {
      ...defChk,
      checkedAt: null,
      checkedBy: null,
      pillarVersions: {},
      note: '',
    };
  }
  pushHistory(s, AGENT_NAME, 'draft', `Drafted Story, 3 pillars, and 2 open gaps from Gather sources (requested by ${by})`);
  return true;
}

export function promoteAssumptionToGap(s, assumptionId, by = s.viewer) {
  const idx = s.assumptions.findIndex((a) => a.id === assumptionId);
  if (idx === -1) return null;
  const a = s.assumptions[idx];
  s.assumptions.splice(idx, 1);
  const id = `U${15 + s.questions.length}`;
  const q = {
    id,
    pillar: a.pillar || 'C1',
    criterionId: null,
    sourceId: null,
    short: a.text.slice(0, 32) + (a.text.length > 32 ? '...' : ''),
    title: `Challenge assumption ${a.id}: ${a.text}`,
    prompt: `${by} flagged assumption ${a.id} as needing explicit clarity before committing to Linear.`,
    addressedTo: a.owner || 'Theo',
    area: a.owner === 'You' ? 'Product' : 'Engineering',
    raisedBy: by,
    at: s.now,
    blocking: true,
    status: 'open',
    simulator: null,
    recommended: 'keep',
    recommendedBy: AGENT_NAME,
    recommendedReason: 'Verify against a staging fixture or keep explicitly assumed with a trigger.',
    options: [
      { id: 'keep', label: 'Verified true, add explicit check', effect: 'Moves from assumption to verified decision' },
      { id: 'change', label: 'Change plan to avoid relying on this', effect: 'Adds migration/guard work to the Epic' },
    ],
    previewOption: 'keep',
    chosenOption: null,
  };
  s.questions.push(q);
  pushHistory(s, by, 'gap', `Turned assumption ${a.id} into open gap ${id}`);
  return q;
}

export function setDepth(s, depth, by = s.viewer) {
  if (!DEPTH_LEVELS[depth] || s.epic.depth === depth) return false;
  s.epic.depth = depth;
  pushHistory(s, by, 'shape', `Set planning depth to ${DEPTH_LEVELS[depth].label}`);
  return true;
}

export function moveScopeItem(s, itemId, fromBucket, toBucket, reason = '', by = s.viewer) {
  if (fromBucket === toBucket || !s.scope[fromBucket] || !s.scope[toBucket]) return false;
  const idx = s.scope[fromBucket].findIndex((x) => x.id === itemId);
  if (idx === -1) return false;
  const [item] = s.scope[fromBucket].splice(idx, 1);
  const moved = {
    id: item.id,
    text: item.text,
    pillar: item.pillar || 'C1',
    why: reason.trim() || item.why || `Moved to ${toBucket} by ${by}`,
  };
  s.scope[toBucket].push(moved);
  // Scope change is material on the linked pillar (or C1)
  const p = s.pillars.find((x) => x.id === moved.pillar) || s.pillars[0];
  if (p) {
    bumpPillarMaterialChange(s, p, `Scope "${moved.text}" in ${fromBucket}`, `Scope "${moved.text}" moved to ${toBucket}`, by);
  }
  return true;
}

export function bumpPillarMaterialChange(s, pillar, beforeText, afterText, by) {
  pillar.version += 1;
  pillar.lastChangedBy = by;
  pillar.lastChangedAt = s.now;
  pillar.diffBefore = beforeText;
  pillar.diffAfter = afterText;
  // The editor's own area moves along to the new version automatically (v3 N-S2)
  const editorPerson = PEOPLE.find((p) => p.id === by);
  if (editorPerson && s.areaChecks[editorPerson.area]) {
    const chk = s.areaChecks[editorPerson.area];
    if (chk.focusPillars.includes(pillar.id)) {
      chk.pillarVersions[pillar.id] = pillar.version;
      chk.checkedAt = s.now;
      chk.checkedBy = by;
    }
  }
  pushHistory(
    s,
    by,
    'change',
    `Material change on ${pillar.id} (now v${pillar.version}): affected areas need re-check`,
    `Before: ${beforeText} -> After: ${afterText}`
  );
}

export function editCriterionText(s, critId, newText, by = s.viewer) {
  const c = s.criteria.find((x) => x.id === critId);
  const clean = String(newText || '').trim();
  if (!c || !clean || clean === c.text) return false;
  const before = c.text;
  c.text = clean;
  c.version += 1;
  const p = s.pillars.find((x) => x.id === c.pillar);
  if (p) {
    bumpPillarMaterialChange(s, p, `${c.id}: ${before}`, `${c.id}: ${clean}`, by);
  }
  return true;
}

export function resolveQuestion(s, qId, optionId, by = s.viewer) {
  const q = s.questions.find((x) => x.id === qId);
  if (!q) return false;
  const opt = q.options.find((o) => o.id === optionId);
  if (!opt) return false;
  q.status = 'decided';
  q.chosenOption = optionId;
  q.previewOption = optionId;
  q.resolvedBy = by;
  q.resolvedAt = s.now;
  q.assumptionOwner = null;
  q.assumptionText = null;
  q.deferReason = null;

  // Record a first-class decision in Shape so decisions stay in one place
  const decId = `D${10 + s.decisions.length - 3}`;
  const existing = s.decisions.find((d) => d.fromQuestion === q.id);
  const rejected = q.options
    .filter((o) => o.id !== optionId)
    .map((o) => ({ option: o.label, why: `Not chosen when settling ${q.id} (${o.effect}).` }));

  if (existing) {
    existing.chosen = `${opt.label}: ${opt.effect}`;
    existing.rejected = rejected;
    existing.by = by;
    existing.at = s.now;
  } else {
    s.decisions.push({
      id: decId,
      fromQuestion: q.id,
      pillar: q.pillar,
      title: `${q.short}: ${opt.label}`,
      chosen: `${opt.label}: ${opt.effect}`,
      rejected,
      by: `${by} (${getViewerPerson({ viewer: by }).area})`,
      at: s.now,
      sources: q.sourceId ? [q.sourceId] : [],
    });
  }

  // If U12 was decided, mark agent finding source verified as well
  if (q.id === 'U12') {
    const finding = s.sources.find((x) => x.id === 'finding');
    if (finding) {
      finding.verified = true;
      finding.verifiedBy = by;
      finding.unverifiedNote = '';
    }
  }

  pushHistory(s, by, 'decision', `Settled ${q.id} (${q.short}) -> ${opt.label}`);
  return true;
}

export function assumeQuestion(s, qId, owner, assumptionText, revisitTrigger, by = s.viewer) {
  const q = s.questions.find((x) => x.id === qId);
  const cleanText = String(assumptionText || '').trim();
  const cleanOwner = String(owner || '').trim();
  if (!q || !cleanText || !cleanOwner) return false;
  q.status = 'assumed';
  q.assumptionOwner = cleanOwner;
  q.assumptionText = cleanText;
  q.revisitTrigger = String(revisitTrigger || '').trim() || 'Revisit during staging review';
  q.resolvedBy = by;
  q.resolvedAt = s.now;
  pushHistory(s, by, 'assumption', `Proceeding on ${q.id} with assumption (owner: ${cleanOwner}): ${cleanText}`);
  return true;
}

export function deferQuestion(s, qId, reason, by = s.viewer) {
  const q = s.questions.find((x) => x.id === qId);
  const cleanReason = String(reason || '').trim();
  if (!q || !cleanReason) return false;
  q.status = 'deferred';
  q.deferReason = cleanReason;
  q.resolvedBy = by;
  q.resolvedAt = s.now;
  s.scope.later.push({
    id: `sc-def-${q.id.toLowerCase()}`,
    text: `${q.short} (from ${q.id})`,
    why: cleanReason,
  });
  pushHistory(s, by, 'defer', `Deferred ${q.id} (${q.short}) out of Epic: ${cleanReason}`);
  return true;
}

export function reopenQuestion(s, qId, by = s.viewer) {
  const q = s.questions.find((x) => x.id === qId);
  if (!q) return false;
  q.status = 'open';
  q.chosenOption = null;
  q.assumptionOwner = null;
  q.assumptionText = null;
  q.deferReason = null;
  s.decisions = s.decisions.filter((d) => d.fromQuestion !== q.id);
  pushHistory(s, by, 'gap', `Reopened ${q.id} (${q.short}) for clarity`);
  return true;
}

export function raiseNewGap(s, { title, pillar, area, addressedTo, by = s.viewer }) {
  const clean = String(title || '').trim();
  if (!clean) return null;
  const id = `U${15 + s.questions.length}`;
  const q = {
    id,
    pillar: pillar || s.pillars[0]?.id || 'C1',
    criterionId: null,
    sourceId: null,
    short: clean.slice(0, 34) + (clean.length > 34 ? '...' : ''),
    title: clean,
    prompt: `Raised by ${by} during Agree clarity check. Settle before committing to Linear.`,
    addressedTo: addressedTo || 'You',
    area: area || 'Product',
    raisedBy: by,
    at: s.now,
    blocking: true,
    status: 'open',
    simulator: null,
    recommended: 'opt-1',
    recommendedBy: AGENT_NAME,
    recommendedReason: 'Clarify with a concrete example so implementation does not guess.',
    options: [
      { id: 'opt-1', label: 'Handle in this Epic', effect: 'Adds an explicit check to this pillar' },
      { id: 'opt-2', label: 'Exclude and document boundary', effect: 'Moves to Out of scope with rationale' },
    ],
    previewOption: 'opt-1',
    chosenOption: null,
  };
  s.questions.push(q);
  pushHistory(s, by, 'gap', `Raised new gap ${id} for ${q.area} (${q.addressedTo}): ${clean}`);
  return q;
}

export function confirmAreaClarity(s, area, by = s.viewer, note = '') {
  const chk = s.areaChecks[area];
  if (!chk) return false;
  chk.checkedAt = s.now;
  chk.checkedBy = by;
  for (const pid of chk.focusPillars) {
    const p = s.pillars.find((x) => x.id === pid);
    if (p) chk.pillarVersions[pid] = p.version;
  }
  if (note && note.trim()) chk.note = note.trim();
  pushHistory(s, by, 'clear', `${by} confirmed ${area} clarity${chk.note ? `: "${chk.note}"` : ''}`);
  return true;
}

/**
 * Scripted Demo 2: A material change arrives mid-planning.
 * You (Product) updates C2.1 to also require preserving an active draft and covering keyboard focus return,
 * bumping ONLY C2 from v1 -> v2. C1 and C3 stay untouched!
 */
export function triggerMaterialChangeDemo(s) {
  if (s.pillars.length === 0) draftFromGather(s, 'You');
  s.now = '18 Dec 16:25';
  const c2 = s.pillars.find((p) => p.id === 'C2');
  const c21 = s.criteria.find((c) => c.id === 'C2.1');
  if (!c2 || !c21) return false;
  if (c2.version >= 2) return true; // already triggered
  const before = c21.text;
  const after = 'Each item opens where it lives, by keyboard and pointer, and restores focus to the list on close';
  c21.text = after;
  c21.example = 'Opening a question from For you and pressing Escape returns keyboard focus to that exact row';
  c21.version += 1;
  bumpPillarMaterialChange(s, c2, before, after, 'You');
  return true;
}
