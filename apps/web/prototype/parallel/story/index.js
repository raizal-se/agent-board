const FALLBACK_ESC = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

// Shared sample.js state key for the chosen U12 For-you badge counting unit
const U12_STATE_KEY = 'exp' + 'iry'

const CAPTURE_CAPTION = 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)'

const STARTER_SOURCES = [
  {
    id: 'roadmap',
    type: 'Planning doc',
    by: 'You',
    path: 'docs/plan/implementation-roadmap.md',
    title: 'Handoff pilot · Implementation roadmap',
    text: 'An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state.',
  },
  {
    id: 'board',
    type: 'Screenshot',
    by: 'Theo',
    path: 'docs/demo/v2-01-epic-board.png',
    capture: 'ab-epic-board',
    title: 'Epic board · For you 3',
    text: 'The badge reads For you 3 and Needs you lists three rows. Nothing on screen says whether more items, such as a plan approval, are waiting.',
  },
  {
    id: 'finding',
    type: 'Agent finding',
    by: 'Theo’s agent',
    path: 'packages/model/src/v2/rules/needs-you.ts',
    title: 'Where the preview hides items · Agent finding',
    text: 'Code fact: needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task. Recommendation: derive the full list once and count each action. Unverified: what Product means by “one action”.',
  },
]

function createHelpers(ctx) {
  return {
    esc: typeof ctx.esc === 'function' ? ctx.esc : FALLBACK_ESC,
    capture: typeof ctx.capture === 'function' ? ctx.capture : (id) => `../captures/${id}.png`,
    icon: typeof ctx.icon === 'function' ? ctx.icon : () => '',
    go: typeof ctx.go === 'function' ? ctx.go : () => {},
    preview:
      typeof ctx.preview === 'function'
        ? ctx.preview
        : (p, id) => (typeof ctx.go === 'function' ? ctx.go(p, id) : undefined),
    update: typeof ctx.update === 'function' ? ctx.update : () => {},
    toast: typeof ctx.toast === 'function' ? ctx.toast : () => {},
    connect: typeof ctx.connect === 'function' ? ctx.connect : () => {},
    job: typeof ctx.job === 'function' ? ctx.job : () => null,
  }
}

function getDates(state) {
  const d = state?.dates || {}
  return {
    today: d.today || 'Sat 19 Dec 2026',
    now: d.now || '19 Dec 10:42',
    briefPublished: d.briefPublished || '18 Dec 11:40',
    briefDraft: d.briefDraft || '',
    baseline: d.baseline || '18 Dec',
    release: d.release || '19 Dec 09:10',
    hotfix: d.hotfix || '19 Dec 09:55',
    rcFailed: d.rcFailed || '19 Dec 10:20',
    candidate: d.candidate || 'Planned · 22 Dec',
  }
}

function getScope(id, scenario) {
  if (id === 'v2.6.0') return 'v2.6.0'
  if (id === 'v2.7.0' && scenario !== 'planning') return 'v2.7.0'
  return 'product'
}

function getChosenUnit(state) {
  return String(state?.[U12_STATE_KEY] || '')
}

function isU12Agreed(state) {
  return Boolean(state?.agreed && getChosenUnit(state))
}

function getAgreedLabel(state) {
  if (!isU12Agreed(state)) return 'U12 open'
  return `Agreed: ${getChosenUnit(state)} (You + Theo)`
}

function getActorLabel(state) {
  const name = String(state?.viewer || 'You')
  const people = Array.isArray(state?.people) ? state.people : []
  const role = people.find((p) => p && p.name === name)?.role || ''
  return role ? `${name} · ${role}` : name
}

function getBriefSummaryLabel(state) {
  const pub = Number(state.published || 0)
  const draft = Number(state.briefVersion || 0)
  if (!pub && !draft) return 'No brief yet'
  if (draft > pub && pub > 0) return `Published v${pub} · Working draft (v${draft})`
  if (pub > 0) return `Published v${pub}`
  return `Working draft (v${draft})`
}

function getBriefRouteId(state) {
  const v = Number(state.briefVersion || state.published || 1)
  return `v${v}`
}

function isBoardEmpty(state) {
  return (
    state.scenario === 'empty' &&
    !state.briefVersion &&
    (!Array.isArray(state.sources) || state.sources.length === 0) &&
    !String(state.idea || '').trim()
  )
}

function isConceptOnly(state) {
  return (
    state.scenario === 'empty' &&
    !state.briefVersion &&
    (Boolean(String(state.idea || '').trim()) || (Array.isArray(state.sources) && state.sources.length > 0))
  )
}

function isEmptyDraftStory(state) {
  return state.scenario === 'empty' && Number(state.briefVersion || 0) >= 1
}

function renderWordDiff(oldText, newText, esc) {
  const a = String(oldText || '').trim().split(/\s+/).filter(Boolean)
  const b = String(newText || '').trim().split(/\s+/).filter(Boolean)
  if (!a.length && !b.length) return '<span class="muted">No changes.</span>'
  const m = a.length
  const n = b.length
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const out = []
  let i = 0
  let j = 0
  let changed = false
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push(esc(a[i]))
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push(`<del class="story-diff-del">${esc(a[i])}</del>`)
      changed = true
      i++
    } else {
      out.push(`<ins class="story-diff-add">${esc(b[j])}</ins>`)
      changed = true
      j++
    }
  }
  while (i < m) {
    out.push(`<del class="story-diff-del">${esc(a[i++])}</del>`)
    changed = true
  }
  while (j < n) {
    out.push(`<ins class="story-diff-add">${esc(b[j++])}</ins>`)
    changed = true
  }
  if (!changed) return '<span class="muted">No wording differences from published text.</span>'
  return out.join(' ')
}

function ensureLocal(local, state) {
  if (typeof local.navCollapsed !== 'boolean') local.navCollapsed = false
  if (typeof local.simulateMissing !== 'boolean') local.simulateMissing = false
  if (typeof local.ideaDraft !== 'string') local.ideaDraft = state.idea || ''
  if (typeof local.ideaAgentNote !== 'string') local.ideaAgentNote = ''
  if (!local.accepted || typeof local.accepted !== 'object') local.accepted = {}
  if (!local.acceptedMeta || typeof local.acceptedMeta !== 'object') local.acceptedMeta = {}
  if (!local.proposals || typeof local.proposals !== 'object') {
    if (state.scenario === 'empty') {
      local.proposals = {}
      return
    }
    const d = getDates(state)
    local.proposals = {
      'product:progress': {
        author: 'Theo’s agent',
        sourceLabel: 'OR-4 & Evolution · v2.7.0',
        sourcePage: 'tasks',
        sourceId: 'OR-4',
        text:
          `v2.7.0 deployed ${d.release} with OR-1 (#301) and OR-2 (#304), making all 15 actions reachable on the fixture. Six tasks are tracked: 2 live, 1 partly deployed (OR-3 is missing #306 in production), 1 awaiting U12 (OR-4; #311 fixture merged ahead of the decision), 1 in review (OR-5, #313), and 1 in progress (OR-6, no recorded run). Hotfix #309 (${d.hotfix}) cleared the 40% zoom overlap. Usability has not yet been measured.`,
        open: false,
        comments: [
          {
            author: 'Lena · QA and release',
            text: 'Good call keeping OR-6 as no recorded run and usability unmeasured. Let us verify the #306 production gap wording before accepting.',
          },
        ],
      },
      'v2.7.0:progress': {
        author: 'Theo’s agent',
        sourceLabel: 'Evolution · v2.7.0',
        sourcePage: 'evolution',
        sourceId: 'v2.7.0',
        text:
          `v2.7.0 deployed to production ${d.release} with the complete grouped For-you list (#304) and Story/Workshop workspaces (#302), with #300 reverted by #310 to preserve D08. Follow-ups remain open: reconciling missing #306 in production (release-note amendment ${d.candidate}), reviewing the “Open brief” to “Plan review” label change (7d3f0b2), and resolving U12 for OR-4. Candidate v2.7.1-rc.1 failed its v2-team e2e check (${d.rcFailed}).`,
        open: false,
        comments: [],
      },
    }
  }
}

function buildVisualCatalog(state) {
  const planning = state.scenario === 'planning'
  const dates = getDates(state)
  return {
    forYou: {
      id: 'forYou',
      title: 'For you: complete grouped list',
      img: null,
      pendingText: 'Capture pending · run the v2-team e2e',
      pendingDetail: planning
        ? 'Planned grouped For-you dialog. Compare against the v2.6.0 baseline capture or inspect the board source in Workshop.'
        : 'No screenshot of the v2.7.0 For-you grouped dialog exists yet. Compare against the v2.6.0 baseline capture or inspect PR #304.',
      alt: 'Grouped For-you dialog (capture pending)',
      maturity: planning ? 'Prototype · Proposal' : 'Capture pending · v2.7.0',
      maturityTone: planning ? 'is-purple' : 'is-amber',
      isProposal: planning,
      caption: planning
        ? 'Planned grouped For-you dialog (Plan review, Questions by task, Task reviews, Suggested dependencies, Changes to your work) derived once from needsYou.'
        : 'Replaces the 3-item cap so all 15 actions on the fixture are reachable and a pending plan approval is never hidden behind questions (OR-1 #301, OR-2 #304).',
      compareImg: 'ab-epic-board',
      compareLabel: `Baseline · v2.6.0 (${dates.baseline} · For you 3 cap · ${CAPTURE_CAPTION})`,
      currentLabel: planning
        ? 'Planned · For you grouped list (Capture pending · run the v2-team e2e)'
        : 'v2.7.0 · Grouped For-you list (Capture pending · run the v2-team e2e)',
      sourcePage: planning ? 'workshop' : 'evolution',
      sourceId: planning ? 'board' : 'PR-304',
      sourceLabel: planning ? 'Board capture source' : 'PR #304',
      featurePage: 'features',
      featureId: 'for-you',
      featureLabel: 'Open Feature map',
    },
    stillOk: {
      id: 'stillOk',
      title: 'Approve, change, Still OK',
      img: 'ab-still-ok',
      alt: `Changed since approval diff with Still OK prompt (${CAPTURE_CAPTION})`,
      maturity: 'Verified · M0/M1',
      maturityTone: 'is-green',
      isProposal: false,
      caption: `Real M0/M1 behaviour: when an approved plan or task changes, each approver sees a diff and a Still OK prompt while append-only history keeps authorship. ${CAPTURE_CAPTION}.`,
      compareImg: 'ab-approved',
      compareLabel: `Task approved · M0/M1 (${CAPTURE_CAPTION})`,
      currentLabel: `Changed since approval · Still OK (${CAPTURE_CAPTION})`,
      sourcePage: 'workshop',
      sourceId: 'roadmap',
      sourceLabel: 'Roadmap source',
      featurePage: 'features',
      featureId: 'still-ok',
      featureLabel: 'Open Feature map',
    },
    labelDiff: {
      id: 'labelDiff',
      title: '“Open brief” → “Plan review” label change',
      img: null,
      pendingText: 'Capture pending · run the v2-team e2e',
      pendingDetail:
        'No screenshot of the v2.7.0 “Plan review” tab exists yet. Compare against v2.6.0 where DashboardPanel still says “Open brief”.',
      alt: 'v2.7.0 Plan review tab label (capture pending)',
      maturity: state.labelReviewed ? 'Reviewed · v2.7.0' : 'Needs review · 7d3f0b2',
      maturityTone: state.labelReviewed ? 'is-green' : 'is-amber',
      isProposal: false,
      caption: state.labelReviewed
        ? 'Classified as an expected change linked to #302, with a follow-up to rename the dashboard button.'
        : 'Unattributed commit 7d3f0b2 renamed the “Open brief” label to the “Plan review” tab alongside #302; DashboardPanel still says “Open brief”.',
      compareImg: 'ab-epic-board',
      compareLabel: `Baseline · v2.6.0 (“Open brief” button · ${CAPTURE_CAPTION})`,
      currentLabel: 'v2.7.0 · “Plan review” tab (Capture pending · run the v2-team e2e)',
      sourcePage: 'evolution',
      sourceId: 'v2.7.0',
      sourceLabel: 'Inspect v2.7.0',
      featurePage: 'features',
      featureId: 'plan-review-label',
      featureLabel: 'Compare in Feature map',
    },
    zoomHotfix: {
      id: 'zoomHotfix',
      title: `Task map controls clear cards at 40% (hotfix #309 · ${dates.hotfix})`,
      img: 'ab-epic-board',
      alt: 'Epic board task map at 41 percent zoom with Arrange and zoom controls bottom-right, captured 15 Dec (f8a6fdc), before #309',
      maturity: 'Hotfix #309 · no recorded check',
      maturityTone: 'is-amber',
      isProposal: false,
      caption: `Workspace tabs (#302) pushed the task map down so zoom controls overlapped the bottom card row at 40%. Hotfix #309 (${dates.hotfix}) has no recorded run yet. Agent Board screen · demo data · captured 15 Dec (f8a6fdc), before #309.`,
      compareImg: 'ab-task-board',
      compareLabel: `Task summary card · v2.6.0 (${CAPTURE_CAPTION})`,
      currentLabel: 'Task map at 41% with controls bottom-right · captured 15 Dec (f8a6fdc), before #309',
      sourcePage: 'evolution',
      sourceId: 'v2.7.0',
      sourceLabel: 'Inspect #309 in Evolution',
      featurePage: 'features',
      featureId: 'for-you',
      featureLabel: 'Open Feature map',
    },
    u12Proposal: {
      id: 'u12Proposal',
      title: 'U12: What does the For-you badge count? (OR-4)',
      img: null,
      pendingText: 'Capture pending · run the v2-team e2e',
      pendingDetail: isU12Agreed(state)
        ? `${getAgreedLabel(state)}. OR-4 is ready; capture pending until OR-4 ships and v2-team e2e runs.`
        : 'Planned behaviour only — OR-4 is blocked until You (Product) decide the counting unit and Theo (Engineering) confirms it.',
      alt: 'Proposed For-you badge count (capture pending)',
      maturity: isU12Agreed(state) ? getAgreedLabel(state) : 'U12 open',
      maturityTone: isU12Agreed(state) ? 'is-green' : 'is-purple',
      isProposal: !isU12Agreed(state),
      caption: isU12Agreed(state)
        ? `${getAgreedLabel(state)}. OR-4 is ready for delivery; the #311 count fixture is already merged in v2.7.1-rc.1 (${dates.candidate}).`
        : 'The grouped list shows rows while the success criterion says actions. Options: Each action once (recommended), Each row once, or Blocking actions only (waits on M2 T2.1).',
      compareImg: 'ab-epic-board',
      compareLabel: `Baseline · v2.6.0 (“For you 3” capped badge · ${CAPTURE_CAPTION})`,
      currentLabel: isU12Agreed(state)
        ? `${getAgreedLabel(state)} (Capture pending)`
        : 'Proposal · U12 open (Capture pending)',
      sourcePage: 'plan',
      sourceId: 'count',
      sourceLabel: isU12Agreed(state) ? 'View U12 in Plan map' : 'Decide U12 in Plan map',
      featurePage: 'tasks',
      featureId: 'OR-4',
      featureLabel: 'Open OR-4',
    },
    baselineBoard: {
      id: 'baselineBoard',
      title: 'Epic board with “For you 3” cap',
      img: 'ab-epic-board',
      alt: `v2.6.0 Epic board showing For you 3 badge, Needs you preview of 3 rows and Open brief button (${CAPTURE_CAPTION})`,
      maturity: `Baseline · v2.6.0 (${dates.baseline})`,
      maturityTone: '',
      isProposal: false,
      caption: `At 37a00c8, needsYou capped results at three (max ?? 3) and clicking the badge jumped to needs[0], hiding a fourth item such as a pending plan approval. ${CAPTURE_CAPTION}.`,
      compareImg: 'ab-task-board',
      compareLabel: `Jump target · first item’s task card (${CAPTURE_CAPTION})`,
      currentLabel: `Baseline · v2.6.0 Epic board (${CAPTURE_CAPTION})`,
      sourcePage: 'workshop',
      sourceId: 'board',
      sourceLabel: 'Inspect board source',
      featurePage: 'features',
      featureId: 'for-you',
      featureLabel: 'Compare in Feature map',
    },
    baselineStillOk: {
      id: 'baselineStillOk',
      title: 'M0/M1 dual approval and Still OK',
      img: 'ab-still-ok',
      alt: `Changed since approval diff and Still OK button (${CAPTURE_CAPTION})`,
      maturity: `Baseline · v2.6.0 (${dates.baseline})`,
      maturityTone: '',
      isProposal: false,
      caption: `Baseline v2.6.0 shipped M0 append-only history and M1 Plan Contract dual approval with Still OK change diffs. ${CAPTURE_CAPTION}.`,
      compareImg: 'ab-reapproved',
      compareLabel: `Re-approved by both approvers (${CAPTURE_CAPTION})`,
      currentLabel: `Changed since approval · Still OK (${CAPTURE_CAPTION})`,
      sourcePage: 'evolution',
      sourceId: 'v2.6.0',
      sourceLabel: 'Release history',
      featurePage: 'features',
      featureId: 'still-ok',
      featureLabel: 'Open Feature map',
    },
  }
}

function getDefaultPublishedText(scope, chapterId, state) {
  const planning = state.scenario === 'planning'
  const dates = getDates(state)
  const chosenUnit = getChosenUnit(state)
  const u12Status = isU12Agreed(state)
    ? `${getAgreedLabel(state)}. OR-4 is ready to proceed.`
    : chosenUnit
      ? `U12 has a proposed unit (“${chosenUnit}”); OR-4 stays blocked until Theo (Engineering) confirms it.`
      : 'U12 (what the For-you badge counts) is still open, keeping OR-4 blocked while independent work proceeds.'

  if (scope === 'product') {
    if (chapterId === 'overview') {
      return 'Agents now write most of the plan and much of the code, so people lose track of what was agreed, who agreed it, and whether what shipped matches what was planned. Agent Board keeps one shared, signed record from idea to release, and puts the decisions that only a person can make in front of the right person.'
    }
    if (chapterId === 'walkthrough') {
      return planning
        ? 'The Planning pipeline increment replaces the 3-item cap in needsYou with one complete grouped For-you list, building on the verified M0/M1 approval and Still OK flow.'
        : `In v2.7.0 (deployed ${dates.release}), For you opens as a complete grouped list derived once from needs-you.ts so a pending plan approval is never hidden behind questions, alongside the verified M0/M1 Still OK approval flow.`
    }
    if (chapterId === 'brief') {
      return `Workshop owns the Brief (${getBriefSummaryLabel(state)}) — the versioned planning document where requirements, assumptions, source evidence (roadmap, board, finding), and open questions are reviewed. Story summarizes the agreed direction and links directly to the Brief without duplicating approvals.`
    }
    if (chapterId === 'progress') {
      return planning
        ? `${getBriefSummaryLabel(state)} (${dates.briefPublished}) and D07 (agreed by Theo · Engineering and You · Product, 18 Dec) through D09 are agreed. ${u12Status} OR-1 is ready to start independently.`
        : `v2.7.0 deployed to production ${dates.release} with OR-1 (#301) and OR-2 (#304), making all 15 actions reachable on the fixture. OR-3 is partly deployed (#306 missing from production) and hotfix #309 (${dates.hotfix}, no recorded run) targets the 40% zoom overlap. ${u12Status} Usability has not yet been measured.`
    }
  }

  if (scope === 'v2.7.0') {
    if (chapterId === 'changes') {
      return 'In v2.6.0, needsYou stopped at three items and the For-you badge showed that capped count, so a fourth or fifth item such as a pending plan approval was invisible. Version v2.7.0 derives the full action list once (D07), opens the grouped For-you dialog from the badge (D09), and keeps items outstanding until acted on (D08; #300 was reverted by #310).'
    }
    if (chapterId === 'walkthrough') {
      return `No screenshots of the v2.7.0 UI exist yet, so new-state steps display “Capture pending · run the v2-team e2e”. Compare them against the v2.6.0 baseline captures (${CAPTURE_CAPTION}) and inspect the hotfix #309 clearance check below.`
    }
    if (chapterId === 'scope') {
      return `In scope for v2.7.0: complete For-you list (OR-1 #301, OR-2 #304), open-at-object (OR-3 #305 shipped, #306 missing from production), Story and Workshop workspaces (#302), PPTX attachments (#307), and zoom hotfix (#309). Status: ${u12Status} ${state.labelReviewed ? 'The “Open brief” to “Plan review” label change (7d3f0b2) has been reviewed.' : 'The “Open brief” to “Plan review” label change (7d3f0b2) still needs review.'} OR-6 has no recorded run and usability has not been measured.`
    }
    if (chapterId === 'progress') {
      return `v2.7.0 deployed to production ${dates.release}; production lacks planned #306 and includes hotfix #309 (${dates.hotfix}). Candidate v2.7.1-rc.1 (#311, #312; ${dates.candidate}) failed its v2-team e2e (${dates.rcFailed}) when a second peer joined, so preview stays on v2.7.0 while Lena owns readiness. ${u12Status}`
    }
  }

  if (scope === 'v2.6.0') {
    if (chapterId === 'baseline') {
      return `Version v2.6.0 (${dates.baseline}; commits c116699, c87f176, 37a00c8) shipped the audit, M0 append-only history and authorship, and M1 Plan Contract dual approval. At 37a00c8, EpicBoard called needsYou with its default cap of 3 and jumped to the first item on badge click.`
    }
    if (chapterId === 'screens') {
      return `${CAPTURE_CAPTION}. These baseline captures serve as the comparison reference for this increment.`
    }
    if (chapterId === 'progress') {
      return planning
        ? 'v2.6.0 is the current production baseline while the Planning pipeline orientation increment is in planning.'
        : `v2.6.0 is the baseline for the Planning pipeline orientation increment (superseded by v2.7.0 on ${dates.release}). Open Feature map to inspect what changed.`
    }
  }

  return ''
}

function getChaptersForScope(scope) {
  if (scope === 'v2.7.0') {
    return [
      { id: 'changes', label: 'What changes', eyebrow: 'Release narrative' },
      { id: 'walkthrough', label: 'Walkthrough', eyebrow: 'Visual evidence' },
      { id: 'scope', label: 'In scope & open', eyebrow: 'Release boundaries' },
      { id: 'progress', label: 'Progress', eyebrow: 'Shared updates' },
    ]
  }
  if (scope === 'v2.6.0') {
    return [
      { id: 'baseline', label: 'Baseline summary', eyebrow: 'v2.6.0 · 18 Dec' },
      { id: 'screens', label: 'Baseline screens', eyebrow: 'Approved reference' },
      { id: 'progress', label: 'Progress', eyebrow: 'Release status' },
    ]
  }
  return [
    { id: 'overview', label: 'Overview', eyebrow: 'Product introduction' },
    { id: 'walkthrough', label: 'How it works', eyebrow: 'Illustrated journeys' },
    { id: 'brief', label: 'Scope & Brief', eyebrow: 'Planning source' },
    { id: 'progress', label: 'Progress', eyebrow: 'Shared updates' },
  ]
}

export function mount(root, ctx) {
  const h = createHelpers(ctx)
  const signal = ctx.signal
  const state = ctx.state || {}
  const local = ctx.local || {}
  ensureLocal(local, state)

  let scope = getScope(ctx.id, state.scenario)
  let lightboxVisualId = null
  let lightboxCompare = false
  let lastLightboxTrigger = null
  let lastEmptyMode = isBoardEmpty(state)
  let lastConceptMode = isConceptOnly(state)
  let lastEmptyDraftMode = isEmptyDraftStory(state)
  let lastConnected = Boolean(state.connected)
  let scrollRaf = 0

  function focusTarget(selector) {
    const el = (selector ? root.querySelector(selector) : null) || root.querySelector('h1')
    if (el && typeof el.focus === 'function') el.focus()
  }

  function closeLightboxAndRestoreFocus() {
    const prevId = lightboxVisualId
    lightboxVisualId = null
    renderLightbox()
    if (lastLightboxTrigger && lastLightboxTrigger.isConnected && typeof lastLightboxTrigger.focus === 'function') {
      lastLightboxTrigger.focus()
    } else if (prevId) {
      focusTarget(`[data-action="enlarge-visual"][data-visual-id="${prevId}"]`)
    }
    lastLightboxTrigger = null
  }

  function propKey(chapterId) {
    return `${scope}:${chapterId}`
  }

  function getPublished(chapterId) {
    const k = propKey(chapterId)
    return typeof local.accepted[k] === 'string'
      ? local.accepted[k]
      : getDefaultPublishedText(scope, chapterId, state)
  }

  function renderVisualFrameHtml(vis) {
    if (!vis.img) {
      return `<div class="story-visual-missing">
        <span class="story-pill ${vis.isProposal ? 'is-purple' : 'is-amber'}">${h.esc(vis.pendingText || 'Capture pending · run the v2-team e2e')}</span>
        <strong>${h.esc(vis.title)}</strong>
        <p>${h.esc(vis.pendingDetail || 'No screenshot of the v2.7.0 UI exists yet. The narrative and source links remain intact.')}</p>
      </div>`
    }
    if (local.simulateMissing) {
      return `<div class="story-visual-missing">
        <span class="story-pill is-amber">Capture unavailable</span>
        <strong>${h.esc(vis.title)} (${h.esc(vis.img)}.png)</strong>
        <p>The screenshot could not be loaded. The narrative and source links remain intact. Run the v2-team e2e or inspect the linked source directly.</p>
      </div>`
    }
    return `<img src="${h.esc(h.capture(vis.img))}" alt="${h.esc(vis.alt)}" data-story-img="${h.esc(vis.id)}">`
  }

  function renderVisualCard(vis) {
    return `<article class="story-visual-card${vis.isProposal ? ' is-proposal' : ''}" data-visual-card="${h.esc(vis.id)}">
      <div class="story-visual-head">
        <span class="story-visual-title">${h.esc(vis.title)}</span>
        <span class="story-pill ${vis.maturityTone}">${h.esc(vis.maturity)}</span>
      </div>
      <div class="story-visual-frame" role="button" tabindex="0" aria-label="Enlarge ${h.esc(vis.title)}" data-action="enlarge-visual" data-visual-id="${h.esc(vis.id)}" data-visual-frame="${h.esc(vis.id)}">
        ${renderVisualFrameHtml(vis)}
      </div>
      <div class="story-visual-body">
        <p class="story-visual-caption">${h.esc(vis.caption)}</p>
        <div class="story-visual-actions">
          <button type="button" class="btn story-btn-sm" data-action="enlarge-visual" data-visual-id="${h.esc(vis.id)}">${h.icon('expand')} Enlarge</button>
          <button type="button" class="btn story-btn-sm" data-action="compare-visual" data-visual-id="${h.esc(vis.id)}">Compare</button>
          <button type="button" class="btn quiet story-btn-sm" data-action="preview" data-page="${h.esc(vis.sourcePage)}" data-id="${h.esc(vis.sourceId)}">${h.icon('link')} ${h.esc(vis.sourceLabel)}</button>
          <button type="button" class="btn quiet story-btn-sm" data-action="go" data-page="${h.esc(vis.featurePage)}" data-id="${h.esc(vis.featureId)}">${h.esc(vis.featureLabel)} ${h.icon('arrow')}</button>
        </div>
      </div>
    </article>`
  }

  function renderProposalPanel(chapterId) {
    const key = propKey(chapterId)
    const prop = local.proposals[key]
    if (!prop || !prop.open) return ''
    const published = getPublished(chapterId)
    const connected = Boolean(state.connected)
    const commentsHtml = (prop.comments || [])
      .map(
        (c) => `<div class="story-comment"><strong>${h.esc(c.author)}</strong>: ${h.esc(c.text)}</div>`
      )
      .join('')

    const sourceHtml = prop.sourceLabel
      ? prop.sourcePage
        ? `<button type="button" class="btn quiet story-btn-sm" data-action="preview" data-page="${h.esc(prop.sourcePage)}" data-id="${h.esc(prop.sourceId || '')}">${h.icon('link')} Source: ${h.esc(prop.sourceLabel)}</button>`
        : `<span class="story-pill">Source: ${h.esc(prop.sourceLabel)}</span>`
      : ''

    return `<div class="story-proposal-box" data-proposal-panel="${h.esc(chapterId)}">
      <div class="story-proposal-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="story-pill is-purple">${h.icon('agent')} Pending proposal · ${h.esc(prop.author)}</span>
            ${sourceHtml}
          </div>
          <div class="muted" style="font-size:12.5px;margin-top:4px;">Published text stays visible to all readers until you accept this replacement. Accepting changes only this section; Brief and Plan approvals stay untouched.</div>
        </div>
      </div>
      <div>
        <span class="eyebrow">What changed</span>
        <div class="story-diff-preview" data-proposal-diff="${h.esc(chapterId)}" style="margin-top:6px;">${renderWordDiff(published, prop.text, h.esc)}</div>
      </div>
      <div class="story-proposal-cols">
        <div class="story-proposal-pane">
          <span class="eyebrow">Published (visible to everyone)</span>
          <p>${h.esc(published)}</p>
        </div>
        <div class="story-proposal-pane is-proposed">
          <span class="eyebrow">Proposed replacement (editable)</span>
          <textarea class="story-textarea" aria-label="Edit proposed section text" data-proposal-input="${h.esc(chapterId)}">${h.esc(prop.text)}</textarea>
          <div class="story-visual-actions">
            <button type="button" class="btn primary story-btn-sm" data-action="accept-proposal" data-chapter="${h.esc(chapterId)}">${h.icon('check')} Accept for this section</button>
            <button type="button" class="btn story-btn-sm" data-action="regen-proposal" data-chapter="${h.esc(chapterId)}"${connected ? '' : ' disabled title="Connect your agent to use this"'}>${h.icon('agent')} Regenerate</button>
            <button type="button" class="btn quiet story-btn-sm" data-action="dismiss-proposal" data-chapter="${h.esc(chapterId)}">Keep published</button>
          </div>
          ${!connected ? '<span class="ux-reason">Agent offline · connect your agent to regenerate, or edit and accept manually.</span>' : ''}
          <div data-proposal-notice="${h.esc(chapterId)}"></div>
        </div>
      </div>
      <div class="story-comments">
        <span class="eyebrow">Section discussion</span>
        ${commentsHtml || '<span class="muted" style="font-size:12.5px;">No comments on this proposal yet.</span>'}
        <div class="story-comment-form">
          <input type="text" class="story-input" placeholder="Add a note for this section…" aria-label="Add section comment" data-comment-input="${h.esc(chapterId)}">
          <button type="button" class="btn story-btn-sm" data-action="add-comment" data-chapter="${h.esc(chapterId)}">Comment</button>
        </div>
      </div>
    </div>`
  }

  function renderSectionTools(chapterId) {
    const prop = local.proposals[propKey(chapterId)]
    const connected = Boolean(state.connected)
    if (prop) {
      return `<span class="story-pill is-purple">1 proposal pending</span>
        <button type="button" class="btn story-btn-sm" data-action="toggle-proposal" data-chapter="${h.esc(chapterId)}" aria-pressed="${Boolean(prop.open)}">${prop.open ? `${h.icon('close')} Close review` : 'Review proposal'}</button>`
    }
    return `<button type="button" class="btn quiet story-btn-sm" data-action="start-proposal" data-chapter="${h.esc(chapterId)}"${connected ? '' : ' disabled title="Connect your agent to use this"'}>${h.icon('agent')} Propose update</button>`
  }

  function renderAcceptedMeta(chapterId) {
    const meta = local.acceptedMeta?.[propKey(chapterId)]
    if (!meta) return ''
    return `<div class="story-accepted-meta">
      <div class="story-accepted-bar">
        <span>Accepted by <strong>${h.esc(meta.by)}</strong> · ${h.esc(meta.at)}</span>
        <button type="button" class="btn quiet story-btn-sm" data-action="toggle-previous" data-chapter="${h.esc(chapterId)}" aria-pressed="${Boolean(meta.showPrevious)}">${meta.showPrevious ? 'Hide previous' : 'Show previous'}</button>
      </div>
      ${
        meta.showPrevious
          ? `<div class="story-previous-box">
              <span class="eyebrow">Previous version</span>
              <p>${h.esc(meta.previous)}</p>
            </div>`
          : ''
      }
    </div>`
  }

  function renderProgressItems() {
    const planning = state.scenario === 'planning'
    const agreed = isU12Agreed(state)
    const labelReviewed = Boolean(state.labelReviewed)
    const chosenUnit = getChosenUnit(state)
    const dates = getDates(state)
    const unitLabel = chosenUnit ? `Proposed: ${chosenUnit}` : 'Counting unit undecided'

    const items = []

    if (!agreed) {
      items.push({
        next: true,
        pillClass: 'is-red',
        pillText: 'Next action · Blocked',
        title: 'Decide U12: What does the For-you badge count? (OR-4)',
        desc: planning
          ? `${getBriefSummaryLabel(state)} (${dates.briefPublished}) and D07–D09 are agreed, but U12 is open (${unitLabel}) and blocks OR-4. OR-1 can start independently.`
          : `PR #311 merged the count fixture into v2.7.1-rc.1 (${dates.candidate}) ahead of U12, but OR-4 stays blocked until You (Product) decide the unit and Theo (Engineering) confirms it (${unitLabel}).`,
        actions: [
          { label: 'Decide U12 in Plan map', page: 'plan', id: 'count', primary: true },
          { label: 'Inspect OR-4', page: 'tasks', id: 'OR-4' },
        ],
      })
    } else {
      items.push({
        next: true,
        pillClass: 'is-green',
        pillText: `Next action · ${getAgreedLabel(state)}`,
        title: 'OR-4 is ready for delivery',
        desc: `${getAgreedLabel(state)}. Theo can finalize the badge count rule and verify against the #311 fixture.`,
        actions: [
          { label: 'Open OR-4 in Task map', page: 'tasks', id: 'OR-4', primary: true },
          { label: 'View U12 in Plan map', page: 'plan', id: 'count' },
        ],
      })
    }

    if (!planning) {
      items.push({
        next: false,
        pillClass: labelReviewed ? 'is-green' : 'is-amber',
        pillText: labelReviewed ? 'Reviewed' : 'Needs review',
        title: 'Review “Open brief” → “Plan review” label change (7d3f0b2)',
        desc: labelReviewed
          ? 'Classified as an expected change linked to #302, with a follow-up to rename the dashboard button.'
          : 'Unattributed commit 7d3f0b2 changed “Open brief” to “Plan review” in tabs while DashboardPanel still says “Open brief”.',
        actions: [
          { label: 'Compare in Feature map', page: 'features', id: 'plan-review-label' },
          { label: 'Inspect v2.7.0', page: 'evolution', id: 'v2.7.0' },
        ],
      })

      items.push({
        next: false,
        pillClass: 'is-amber',
        pillText: `Deployed ${dates.release} · Partly deployed`,
        title: `Reconcile v2.7.0 production deploy & failing v2.7.1-rc.1 (${dates.candidate})`,
        desc: `OR-1 (#301) and OR-2 (#304) are live; OR-3 is missing #306 in production (release-note amendment ${dates.candidate}); hotfix #309 (${dates.hotfix}, no recorded run) targets the 40% zoom overlap; v2.7.1-rc.1 failed v2-team e2e (${dates.rcFailed}, Lena owns readiness). OR-6 has no recorded run and usability is not yet measured.`,
        actions: [
          { label: 'Open Evolution v2.7.0', page: 'evolution', id: 'v2.7.0' },
          { label: 'Check rc readiness', page: 'evolution', id: 'candidate' },
        ],
      })
    } else {
      items.push({
        next: false,
        pillClass: 'is-blue',
        pillText: 'Ready in parallel',
        title: 'OR-1 · Derive the full action list once (Theo · P1)',
        desc: 'Extends T1.3 under D07 and can start right away without waiting on U12.',
        actions: [
          { label: 'Open OR-1 in Task map', page: 'tasks', id: 'OR-1' },
          { label: 'Inspect D07', page: 'plan', id: 'D07' },
        ],
      })
    }

    return items
      .map(
        (it) => `<div class="story-progress-item${it.next ? ' is-next' : ''}">
        <div class="story-progress-copy">
          <div><span class="story-pill ${it.pillClass}">${h.esc(it.pillText)}</span></div>
          <strong>${h.esc(it.title)}</strong>
          <p>${h.esc(it.desc)}</p>
        </div>
        <div class="story-progress-actions">
          ${it.actions
            .map(
              (a) =>
                `<button type="button" class="btn${a.primary ? ' primary' : ''} story-btn-sm" data-action="go" data-page="${h.esc(a.page)}" data-id="${h.esc(a.id)}">${h.esc(a.label)}</button>`
            )
            .join('')}
        </div>
      </div>`
      )
      .join('')
  }

  function renderPrototypeDisclosure() {
    return `<details class="story-proto-disclosure">
      <summary>Prototype</summary>
      <div class="story-proto-body">
        <span class="ux-reason">Test missing-capture resilience without leaving Story.</span>
        <button type="button" class="btn story-btn-sm" data-action="toggle-missing" aria-pressed="${local.simulateMissing}">
          ${local.simulateMissing ? 'Restore captures' : 'Simulate missing capture'}
        </button>
      </div>
    </details>`
  }

  function renderEmptyView() {
    const connected = Boolean(state.connected)
    const hasIdea = Boolean(String(local.ideaDraft || '').trim())
    return `<div class="story-topbar">
      <div class="story-scope-group">
        <span class="story-scope-badge">Product Story · Empty board</span>
        <span class="story-pill">${connected ? 'Agent connected' : 'Agent offline · manual work available'}</span>
      </div>
      <div class="story-topbar-actions">
        <button type="button" class="btn story-btn-sm" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop</button>
      </div>
    </div>
    <div class="story-empty-wrap">
      ${
        !connected
          ? `<div class="ux-offline">
              ${h.icon('agent')}
              <span>Agent offline · manual work available. Connect your agent to discuss ideas or draft a brief.</span>
              <button type="button" class="btn primary story-btn-sm" data-action="connect-agent">Connect agent</button>
            </div>`
          : ''
      }
      <header class="story-hero">
        <div class="story-hero-meta">
          <span class="eyebrow">Agent Board · Planning pipeline</span>
          <span class="story-pill">No brief yet</span>
        </div>
        <h1 tabindex="-1">Start the Planning pipeline Epic</h1>
        <p class="story-lead">Start the Planning pipeline Epic from an idea or your own sources. Either path works on its own and leads into the same shared Brief, Plan Contract, and executable tasks.</p>
      </header>

      <div class="story-empty-grid">
        <section class="story-empty-card">
          <span class="eyebrow">Path 1 · Start from an idea</span>
          <h2>Describe your idea</h2>
          <p>Write a few sentences about who this helps and what should change. You can refine it with a connected agent or save it manually right away.</p>
          <textarea class="story-textarea" rows="4" placeholder="Example: Let every teammate who opens an Epic see and act on all pending items in one list…" aria-label="Describe your product idea" data-idea-input>${h.esc(local.ideaDraft)}</textarea>
          <div class="story-visual-actions">
            <button type="button" class="btn" data-action="save-idea" data-save-idea${hasIdea ? '' : ' disabled title="Enter an idea above to save"'}>${h.icon('check')} Save idea &amp; start Story</button>
            <button type="button" class="btn" data-action="discuss-idea"${connected ? '' : ' disabled title="Connect your agent to use this"'}>${h.icon('agent')} Discuss with agent</button>
          </div>
          ${!hasIdea ? '<span class="ux-reason" data-save-reason>Enter a short description above to enable saving.</span>' : '<span class="ux-reason" data-save-reason hidden></span>'}
          <div data-idea-feedback>
            ${local.ideaAgentNote ? `<div class="story-notice"><span>${h.esc(local.ideaAgentNote)}</span></div>` : ''}
          </div>
        </section>

        <section class="story-empty-card">
          <span class="eyebrow">Path 2 · Start from files</span>
          <h2>Bring existing materials</h2>
          <p>Already have a roadmap doc, screenshot, or notes? Jump straight into Workshop to collect sources and generate your first Brief without filling in the idea form.</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
            <button type="button" class="btn${connected ? ' primary' : ''}" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop to add materials</button>
            <button type="button" class="btn" data-action="load-starter-sources">${h.icon('plus')} Load sample Planning pipeline sources</button>
          </div>
          <p class="muted" style="font-size:12.5px;">Workshop owns source collection and Brief generation. Story updates automatically once your first Brief is drafted.</p>
        </section>
      </div>

      <section>
        <div class="eyebrow" style="margin-bottom:10px;">What happens next</div>
        <div class="story-steps-strip">
          <div class="story-step-item"><strong>1. Collect inputs</strong><span>Capture an idea on Story or arrange docs, captures, and notes in Workshop.</span></div>
          <div class="story-step-item"><strong>2. Generate Brief v1</strong><span>Review the synthesis, pin open questions, and publish inside Workshop.</span></div>
          <div class="story-step-item"><strong>3. Agree on the plan</strong><span>Confirm key decisions and dual approvals in Plan map so independent tasks start safely.</span></div>
          <div class="story-step-item"><strong>4. Deliver &amp; verify</strong><span>Track executable tasks, compare journeys in Feature map, and reconcile releases in Evolution.</span></div>
        </div>
      </section>
    </div>`
  }

  function renderConceptView() {
    const connected = Boolean(state.connected)
    const sources = Array.isArray(state.sources) ? state.sources : []
    const hasIdea = Boolean(String(state.idea || '').trim())
    const sourcesHtml = sources.length
      ? `<div class="story-pillars" style="margin-top:4px;">
          ${sources
            .map(
              (s) => `<div class="story-pillar">
                <span class="eyebrow">${h.esc(s.type || 'Source')}</span>
                <h3>${h.esc(s.title || s.id)}</h3>
                <p>${h.esc(s.text || '')}</p>
              </div>`
            )
            .join('')}
        </div>`
      : ''

    return `<div class="story-topbar">
      <div class="story-scope-group">
        <span class="story-scope-badge">Product Story · Concept</span>
        <span class="story-pill is-purple">No brief yet</span>
      </div>
      <div class="story-topbar-actions">
        <button type="button" class="btn${connected ? ' primary' : ''} story-btn-sm" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Continue in Workshop</button>
      </div>
    </div>
    <div class="story-empty-wrap">
      ${
        !connected
          ? `<div class="ux-offline">
              ${h.icon('agent')}
              <span>Agent offline · manual work available.</span>
              <button type="button" class="btn primary story-btn-sm" data-action="connect-agent">Connect agent</button>
            </div>`
          : ''
      }
      <header class="story-hero">
        <div class="story-hero-meta">
          <span class="eyebrow">Product Story · New Epic</span>
          <span class="story-pill is-purple">Concept · Unreviewed</span>
        </div>
        <h1 tabindex="-1">${hasIdea ? 'Starting idea captured' : 'Materials collected'}</h1>
        <p class="story-lead">${h.esc(hasIdea ? state.idea : `${sources.length} source${sources.length === 1 ? '' : 's'} added in Workshop. Generate Brief v1 to synthesize your plan.`)}</p>
        <div class="story-hero-actions">
          <button type="button" class="btn${connected ? ' primary' : ''}" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Add materials &amp; generate Brief v1</button>
          ${hasIdea ? '<button type="button" class="btn" data-action="edit-idea">Edit idea</button>' : ''}
        </div>
      </header>
      ${sourcesHtml}
      <div class="story-callout">
        <div class="story-callout-copy">
          <strong>Next step: turn this into Brief v1</strong>
          <p>Open Workshop to arrange supporting docs, captures, or notes and generate your first versioned Brief. Nothing has been planned or deployed yet.</p>
        </div>
        ${
          !sources.length
            ? `<button type="button" class="btn" data-action="load-starter-sources">${h.icon('plus')} Load sample sources in Workshop</button>`
            : `<button type="button" class="btn" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop</button>`
        }
      </div>
    </div>`
  }

  function renderEmptyDraftStoryView() {
    const connected = Boolean(state.connected)
    const draft = Number(state.briefVersion || 1)
    const pub = Number(state.published || 0)
    const briefRouteId = `v${draft}`
    const briefLabel = pub > 0 && draft > pub ? `Published v${pub} · Working draft (v${draft})` : pub > 0 ? `Published v${pub}` : `Working draft (v${draft})`
    const sources = Array.isArray(state.sources) ? state.sources : []
    const ideaText = String(state.idea || '').trim()

    return `<div class="story-topbar">
      <div class="story-scope-group">
        <span class="story-scope-badge">Product Story · New Epic</span>
        <span class="story-pill is-blue">${h.esc(briefLabel)}</span>
      </div>
      <div class="story-topbar-actions">
        <button type="button" class="btn story-btn-sm" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Brief ${h.esc(briefRouteId)}</button>
        <button type="button" class="btn story-btn-sm" data-action="go" data-page="plan" data-id="">${h.icon('plan')} Plan map</button>
      </div>
    </div>
    <div class="story-empty-wrap">
      ${
        !connected
          ? `<div class="ux-offline">
              ${h.icon('agent')}
              <span>Agent offline · manual work available.</span>
              <button type="button" class="btn primary story-btn-sm" data-action="connect-agent">Connect agent</button>
            </div>`
          : ''
      }
      <header class="story-hero">
        <div class="story-hero-meta">
          <span class="eyebrow">Product Story · New Epic</span>
          <span class="story-pill is-blue">${h.esc(briefLabel)}</span>
          <span class="story-pill">Nothing deployed yet</span>
        </div>
        <h1 tabindex="-1">Your product story</h1>
        <p class="story-lead">${h.esc(ideaText || `Drafted from ${sources.length} source${sources.length === 1 ? '' : 's'} collected in Workshop.`)}</p>
        <div class="story-hero-actions">
          ${
            pub === 0
              ? `<button type="button" class="btn${connected ? ' primary' : ''}" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Review / Publish Brief</button>
                 <button type="button" class="btn" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop</button>`
              : `<button type="button" class="btn${connected ? ' primary' : ''}" data-action="go" data-page="plan" data-id="">${h.icon('plan')} Plan it in Plan map</button>
                 <button type="button" class="btn" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Open Brief ${h.esc(briefRouteId)}</button>`
          }
        </div>
      </header>

      <section class="story-chapter">
        <div class="story-chapter-head">
          <div>
            <span class="eyebrow">Planning source</span>
            <h2 tabindex="-1">Brief ${h.esc(briefRouteId)}</h2>
          </div>
        </div>
        <div class="story-callout">
          <div class="story-callout-copy">
            <span class="eyebrow">Owned by Workshop</span>
            <strong>Brief ${h.esc(briefRouteId)} (${pub > 0 && draft <= pub ? 'published' : 'working draft'})</strong>
            <p>Review the synthesized problem, scope, and open questions in Brief ${h.esc(briefRouteId)} inside Workshop, then formalize your decisions in Plan map.</p>
          </div>
          <div class="story-progress-actions">
            <button type="button" class="btn primary story-btn-sm" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Open Brief ${h.esc(briefRouteId)}</button>
            <button type="button" class="btn story-btn-sm" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop</button>
          </div>
        </div>
      </section>

      ${
        sources.length
          ? `<section class="story-chapter">
              <div class="story-chapter-head">
                <div>
                  <span class="eyebrow">Collected inputs</span>
                  <h2 tabindex="-1">Sources (${sources.length})</h2>
                </div>
              </div>
              <div class="story-pillars">
                ${sources
                  .map(
                    (s) => `<div class="story-pillar">
                      <span class="eyebrow">${h.esc(s.type || 'Source')}</span>
                      <h3>${h.esc(s.title || s.id)}</h3>
                      <p>${h.esc(s.text || '')}</p>
                    </div>`
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }

      <section class="story-chapter">
        <div class="story-chapter-head">
          <div>
            <span class="eyebrow">Shared updates</span>
            <h2 tabindex="-1">Progress</h2>
          </div>
        </div>
        <div class="story-progress-list">
          <div class="story-progress-item is-next">
            <div class="story-progress-copy">
              <div><span class="story-pill is-blue">Next step</span></div>
              <strong>${pub === 0 ? 'Review / Publish Brief' : 'Plan it in Plan map'}</strong>
              <p>${
                pub === 0
                  ? `Brief ${h.esc(briefRouteId)} is a working draft and has not been published yet. Nothing is deployed — review and publish the Brief before formalizing decisions in Plan map.`
                  : `Brief ${h.esc(briefRouteId)} is published. Nothing is deployed yet — turn your brief into agreed decisions and tasks in Plan map.`
              }</p>
            </div>
            <div class="story-progress-actions">
              ${
                pub === 0
                  ? `<button type="button" class="btn primary story-btn-sm" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">Review / Publish Brief</button>
                     <button type="button" class="btn story-btn-sm" data-action="go" data-page="plan" data-id="">Open Plan map</button>`
                  : `<button type="button" class="btn primary story-btn-sm" data-action="go" data-page="plan" data-id="">Plan it in Plan map</button>
                     <button type="button" class="btn story-btn-sm" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">Open Brief ${h.esc(briefRouteId)}</button>`
              }
            </div>
          </div>
        </div>
      </section>
    </div>`
  }

  function renderNarrativeView() {
    const chapters = getChaptersForScope(scope)
    const visuals = buildVisualCatalog(state)
    const planning = state.scenario === 'planning'
    const connected = Boolean(state.connected)
    const dates = getDates(state)
    const briefRouteId = getBriefRouteId(state)
    const activeId = local.activeChapter?.[scope] || chapters[0].id

    const hero =
      scope === 'v2.7.0'
        ? {
            eyebrow: `Version Story · v2.7.0 · ${dates.release}`,
            pillClass: 'is-green',
            pillText: `Deployed · ${dates.release}`,
            title: 'For you: find and act on every pending item',
            lead: 'The For-you badge said “3” because needsYou stopped at three items, hiding a fourth or fifth item such as a pending plan approval. Version v2.7.0 opens For you as a complete grouped list alongside Story and Workshop.',
            primaryAction: { label: 'Open v2.7.0 in Evolution', page: 'evolution', id: 'v2.7.0', icon: 'evolution' },
            secondaryAction: { label: 'Compare For you in Feature map', page: 'features', id: 'for-you', icon: 'features' },
          }
        : scope === 'v2.6.0'
          ? {
              eyebrow: `Version Story · v2.6.0 · ${dates.baseline}`,
              pillClass: '',
              pillText: 'Baseline release',
              title: 'Audit, M0 history and M1 dual approval',
              lead: 'Baseline v2.6.0 shipped append-only history and authorship (M0) plus the Plan Contract with dual product and engineering approval (M1). The For-you badge remained capped at 3.',
              primaryAction: planning
                ? { label: 'Decide U12 in Plan map', page: 'plan', id: 'count', icon: 'plan' }
                : { label: 'Switch to v2.7.0', page: 'story', id: 'v2.7.0', icon: 'story' },
              secondaryAction: { label: 'Inspect baseline in Feature map', page: 'features', id: 'for-you', icon: 'features' },
            }
          : {
              eyebrow: 'Product Story · Agent Board',
              pillClass: planning ? 'is-blue' : 'is-green',
              pillText: planning ? `Planning · ${getBriefSummaryLabel(state)}` : `Deployed · v2.7.0 (${dates.release})`,
              title: 'Agents write, people decide',
              lead: 'Agent Board is a shared board where people and their coding agents turn an idea into an agreed plan, executable tasks and traceable delivery.',
              primaryAction: isU12Agreed(state)
                ? { label: 'Open OR-4 in Task map', page: 'tasks', id: 'OR-4', icon: 'tasks' }
                : { label: 'Decide U12 in Plan map', page: 'plan', id: 'count', icon: 'plan' },
              secondaryAction: planning
                ? { label: `Open Brief (${getBriefSummaryLabel(state)})`, page: 'brief', id: briefRouteId, icon: 'brief' }
                : { label: 'Read v2.7.0 Version Story', page: 'story', id: 'v2.7.0', icon: 'arrow' },
            }

    const chapterListItems = chapters
      .map((ch) => {
        const hasProp = Boolean(local.proposals[propKey(ch.id)])
        return `<li>
          <button type="button" class="story-chapter-btn${ch.id === activeId ? ' is-active' : ''}" data-action="jump-chapter" data-chapter="${h.esc(ch.id)}">
            <span>${h.esc(ch.label)}</span>
            ${hasProp ? '<span class="story-chapter-dot" title="Pending section proposal"></span>' : ''}
          </button>
        </li>`
      })
      .join('')

    const mobileChapterButtons = chapters
      .map(
        (ch) =>
          `<button type="button" class="story-chapter-btn${ch.id === activeId ? ' is-active' : ''}" data-action="jump-chapter" data-chapter="${h.esc(ch.id)}">${h.esc(ch.label)}</button>`
      )
      .join('')

    const chapterSections = chapters
      .map((ch) => {
        const published = getPublished(ch.id)
        let extra = ''

        if (scope === 'product' && ch.id === 'overview') {
          extra = `<div class="story-pillars">
            <div class="story-pillar">
              <span class="eyebrow">Who it helps</span>
              <h3>Product, Eng, Design &amp; QA</h3>
              <p>Product leads shape the brief and approve the plan; engineers approve feasibility and run agents; designers own UX; QA verifies delivery against agreement.</p>
            </div>
            <div class="story-pillar">
              <span class="eyebrow">How it works</span>
              <h3>Serverless P2P &amp; dual sign-off</h3>
              <p>Each Epic is one Yjs document with signed append-only history (M0), dual Plan Contract approvals with Still OK diffs (M1), and a local CLI watcher where agents write and never approve.</p>
            </div>
            <div class="story-pillar">
              <span class="eyebrow">Current Epic · Planning pipeline</span>
              <h3>For you: every pending item</h3>
              <p>A teammate who opens the Epic finds and acts on every item that needs them without help — never capped at 3.</p>
            </div>
          </div>`
        } else if (scope === 'product' && ch.id === 'walkthrough') {
          extra = `<div class="story-visual-grid">
            ${renderVisualCard(visuals.forYou)}
            ${renderVisualCard(visuals.stillOk)}
          </div>`
        } else if (scope === 'product' && ch.id === 'brief') {
          const pub = Number(state.published || 1)
          const draft = Number(state.briefVersion || pub)
          extra = `<div class="story-callout" data-brief-callout>
            <div class="story-callout-copy">
              <span class="eyebrow">Owned by Workshop</span>
              <strong>${h.esc(getBriefSummaryLabel(state))} · Planning pipeline — For you</strong>
              <p>${
                draft > pub
                  ? `Published v${pub} (${dates.briefPublished}) is active while Working draft (v${draft}${dates.briefDraft ? ` · ${dates.briefDraft}` : ''}) adds the two-role badge criterion and the #309 zoom regression note.`
                  : `Published v${pub} (${dates.briefPublished}) holds the nine core sections, source snapshots (roadmap, board, finding), and ${isU12Agreed(state) ? getAgreedLabel(state) : 'open question U12'}.`
              } Accepting edits on Story never alters Brief or Plan approvals.</p>
            </div>
            <div class="story-progress-actions">
              <button type="button" class="btn primary story-btn-sm" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Open Brief</button>
              <button type="button" class="btn story-btn-sm" data-action="go" data-page="workshop" data-id="roadmap">${h.icon('workshop')} View roadmap source</button>
              <button type="button" class="btn quiet story-btn-sm" data-action="preview" data-page="workshop" data-id="finding">Preview agent finding</button>
            </div>
          </div>`
        } else if (scope === 'v2.7.0' && ch.id === 'walkthrough') {
          const steps = [
            ['1. Full badge total', isU12Agreed(state) ? getAgreedLabel(state) : 'Agreed unit (U12)'],
            ['2. Grouped For-you list', 'PR #304 · 5 groups'],
            ['3. Open brief at Approvals', 'PR #305 · Plan review'],
          ]
          extra = `<div class="story-strip" aria-label="v2.7.0 For you journey steps">
            ${steps
              .map(
                ([lbl, sub]) => `<div class="story-strip-step">
                  <div class="story-visual-missing" style="min-height:112px;padding:12px;">
                    <span class="story-pill is-amber">Capture pending</span>
                    <strong style="font-size:12.5px;">Run the v2-team e2e</strong>
                    <p style="font-size:12px;">${h.esc(sub)}</p>
                  </div>
                  <div class="story-strip-label"><span>${h.esc(lbl)}</span><span class="muted">v2.7.0</span></div>
                </div>`
              )
              .join('')}
          </div>
          <div class="story-visual-grid">
            ${renderVisualCard(visuals.forYou)}
            ${renderVisualCard(visuals.labelDiff)}
          </div>
          <div class="story-visual-grid">
            ${renderVisualCard(visuals.zoomHotfix)}
            ${renderVisualCard(visuals.u12Proposal)}
          </div>`
        } else if (scope === 'v2.7.0' && ch.id === 'scope') {
          extra = `<div class="story-pillars">
            <div class="story-pillar">
              <span class="story-pill is-green" style="width:fit-content;">Live · OR-1 &amp; OR-2</span>
              <h3>Complete For-you list</h3>
              <p>PR #301 (needsYou returns every action) and PR #304 (grouped For-you dialog). All 15 actions reachable on the fixture.</p>
            </div>
            <div class="story-pillar">
              <span class="story-pill is-amber" style="width:fit-content;">Partly deployed · OR-3</span>
              <h3>Open at object &amp; links</h3>
              <p>PR #305 shipped (Plan review opens Brief at Approvals), while PR #306 (confirm suggested links inside For you) is missing from production.</p>
            </div>
            <div class="story-pillar">
              <span class="story-pill ${isU12Agreed(state) ? 'is-green' : 'is-purple'}" style="width:fit-content;">${isU12Agreed(state) ? 'U12 agreed · Verification open' : 'Open · U12 &amp; verification'}</span>
              <h3>${isU12Agreed(state) ? 'OR-4 ready; verification open' : 'Blocked &amp; unmeasured'}</h3>
              <p>${isU12Agreed(state) ? `${h.esc(getAgreedLabel(state))} (OR-4 ready).` : 'U12 blocks OR-4;'} OR-5 (#313) is in review; OR-6 has no recorded run; v2.7.1-rc.1 (${h.esc(dates.candidate)}) failed v2-team e2e (${h.esc(dates.rcFailed)}); usability is not yet measured.</p>
            </div>
          </div>`
        } else if (scope === 'v2.6.0' && ch.id === 'screens') {
          extra = `<div class="story-visual-grid">
            ${renderVisualCard(visuals.baselineBoard)}
            ${renderVisualCard(visuals.baselineStillOk)}
          </div>`
        }

        if (ch.id === 'progress') {
          extra = `<div class="story-progress-list" data-progress-list>${renderProgressItems()}</div>`
        }

        return `<section class="story-chapter" data-chapter-section="${h.esc(ch.id)}">
          <div class="story-chapter-head">
            <div>
              <span class="eyebrow">${h.esc(ch.eyebrow)}</span>
              <h2 tabindex="-1">${h.esc(ch.label)}</h2>
            </div>
            <div class="story-section-tools" data-section-tools="${h.esc(ch.id)}">
              ${renderSectionTools(ch.id)}
            </div>
          </div>
          <p class="story-prose" data-published-text="${h.esc(ch.id)}">${h.esc(published)}</p>
          <div data-accepted-meta="${h.esc(ch.id)}">${renderAcceptedMeta(ch.id)}</div>
          <div data-proposal-slot="${h.esc(ch.id)}">${renderProposalPanel(ch.id)}</div>
          ${extra}
        </section>`
      })
      .join('')

    return `<div class="story-topbar">
      <div class="story-scope-group">
        <div class="story-scope-tabs" role="tablist" aria-label="Story scope">
          <button type="button" class="story-scope-tab" role="tab" aria-selected="${scope === 'product'}" data-action="set-scope" data-scope="product">Product Story</button>
          ${
            !planning
              ? `<button type="button" class="story-scope-tab" role="tab" aria-selected="${scope === 'v2.7.0'}" data-action="set-scope" data-scope="v2.7.0">v2.7.0</button>`
              : ''
          }
          <button type="button" class="story-scope-tab" role="tab" aria-selected="${scope === 'v2.6.0'}" data-action="set-scope" data-scope="v2.6.0">v2.6.0</button>
        </div>
      </div>
      <div class="story-topbar-actions">
        <button type="button" class="btn story-btn-sm" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Brief</button>
        ${
          !planning
            ? `<button type="button" class="btn story-btn-sm" data-action="go" data-page="evolution" data-id="v2.7.0">${h.icon('evolution')} Open release history in Evolution</button>`
            : `<button type="button" class="btn story-btn-sm" data-action="go" data-page="evolution" data-id="v2.6.0">${h.icon('evolution')} Baseline v2.6.0 in Evolution</button>`
        }
      </div>
    </div>

    <div class="story-layout${local.navCollapsed ? ' nav-collapsed' : ''}" data-story-layout>
      <aside class="story-chapters" aria-label="Story chapters">
        <div class="story-chapters-head">
          <span class="eyebrow">Chapters</span>
          <button type="button" class="btn quiet story-collapse-btn" data-action="toggle-nav" aria-pressed="${local.navCollapsed}" aria-label="${local.navCollapsed ? 'Expand chapter navigation' : 'Collapse chapter navigation'}" title="${local.navCollapsed ? 'Expand chapters' : 'Collapse chapters'}">
            ${local.navCollapsed ? h.icon('right') || '›' : h.icon('left') || '‹'}
          </button>
        </div>
        <ul class="story-chapter-list">${chapterListItems}</ul>
        <div class="story-rail-meta">
          <span class="eyebrow">Related workspaces</span>
          <button type="button" class="story-rail-link" data-action="go" data-page="workshop" data-id="roadmap">${h.icon('workshop')} Workshop</button>
          <button type="button" class="story-rail-link" data-action="go" data-page="brief" data-id="${h.esc(briefRouteId)}">${h.icon('brief')} Brief (${h.esc(briefRouteId)})</button>
          <button type="button" class="story-rail-link" data-action="go" data-page="plan" data-id="D07">${h.icon('plan')} Plan map · D07</button>
          <button type="button" class="story-rail-link" data-action="go" data-page="tasks" data-id="OR-4">${h.icon('tasks')} Task map · OR-4</button>
          <button type="button" class="story-rail-link" data-action="go" data-page="features" data-id="for-you">${h.icon('features')} Feature map</button>
          ${
            !planning
              ? `<button type="button" class="story-rail-link" data-action="go" data-page="evolution" data-id="v2.7.0">${h.icon('evolution')} Evolution · v2.7.0</button>`
              : `<button type="button" class="story-rail-link" data-action="go" data-page="evolution" data-id="v2.6.0">${h.icon('evolution')} Evolution · v2.6.0</button>`
          }
          ${renderPrototypeDisclosure()}
        </div>
      </aside>

      <article class="story-article">
        <nav class="story-mobile-chapters" aria-label="Jump to chapter">${mobileChapterButtons}</nav>

        ${
          !connected
            ? `<div class="ux-offline">
                ${h.icon('agent')}
                <span>Agent offline · manual work available. Connect your agent to propose or regenerate section updates.</span>
                <button type="button" class="btn primary story-btn-sm" data-action="connect-agent">Connect agent</button>
              </div>`
            : ''
        }

        <header class="story-hero">
          <div class="story-hero-meta">
            <span class="eyebrow">${h.esc(hero.eyebrow)}</span>
            <span class="story-pill ${hero.pillClass}">${h.esc(hero.pillText)}</span>
          </div>
          <h1 tabindex="-1">${h.esc(hero.title)}</h1>
          <p class="story-lead">${h.esc(hero.lead)}</p>
          <div class="story-hero-actions">
            <button type="button" class="btn${connected ? ' primary' : ''}" data-action="go" data-page="${h.esc(hero.primaryAction.page)}" data-id="${h.esc(hero.primaryAction.id)}">${h.icon(hero.primaryAction.icon)} ${h.esc(hero.primaryAction.label)}</button>
            <button type="button" class="btn" data-action="go" data-page="${h.esc(hero.secondaryAction.page)}" data-id="${h.esc(hero.secondaryAction.id)}">${h.icon(hero.secondaryAction.icon)} ${h.esc(hero.secondaryAction.label)}</button>
          </div>
        </header>

        ${chapterSections}
      </article>
    </div>

    <div class="story-lightbox" hidden role="dialog" aria-modal="true" aria-label="Visual evidence preview" data-lightbox>
      <div class="story-lightbox-dialog" data-lightbox-body></div>
    </div>`
  }

  function renderLightbox() {
    const el = root.querySelector('[data-lightbox]')
    const body = root.querySelector('[data-lightbox-body]')
    if (!el || !body) return
    if (!lightboxVisualId) {
      el.hidden = true
      return
    }
    const vis = buildVisualCatalog(state)[lightboxVisualId]
    if (!vis) {
      el.hidden = true
      return
    }

    const compareHtml = lightboxCompare
      ? `<figure class="story-lightbox-pane">
          ${
            !vis.compareImg
              ? `<div class="story-visual-missing"><span class="story-pill is-amber">Capture pending · run the v2-team e2e</span><strong>Comparison capture pending</strong></div>`
              : local.simulateMissing
                ? `<div class="story-visual-missing"><span class="story-pill is-amber">Capture unavailable</span><strong>${h.esc(vis.compareImg)}.png</strong><p>Comparison capture unavailable.</p></div>`
                : `<img src="${h.esc(h.capture(vis.compareImg))}" alt="${h.esc(vis.compareLabel)}">`
          }
          <figcaption>${h.esc(vis.compareLabel)}</figcaption>
        </figure>`
      : ''

    const mainPaneHtml = !vis.img
      ? `<div class="story-visual-missing"><span class="story-pill ${vis.isProposal ? 'is-purple' : 'is-amber'}">${h.esc(vis.pendingText || 'Capture pending · run the v2-team e2e')}</span><strong>${h.esc(vis.title)}</strong><p>${h.esc(vis.pendingDetail || 'No screenshot of the v2.7.0 UI exists yet.')}</p></div>`
      : local.simulateMissing
        ? `<div class="story-visual-missing"><span class="story-pill is-amber">Capture unavailable</span><strong>${h.esc(vis.img)}.png</strong><p>Capture unavailable. Inspect the linked source or Feature map to collect fresh evidence.</p></div>`
        : `<img src="${h.esc(h.capture(vis.img))}" alt="${h.esc(vis.alt)}">`

    body.innerHTML = `<div class="story-lightbox-head">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <strong>${h.esc(vis.title)}</strong>
          <span class="story-pill ${vis.maturityTone}">${h.esc(vis.maturity)}</span>
        </div>
        <div class="story-visual-actions">
          <button type="button" class="btn story-btn-sm" data-action="toggle-lightbox-compare" aria-pressed="${lightboxCompare}">
            ${lightboxCompare ? 'Single view' : 'Compare earlier version'}
          </button>
          <button type="button" class="btn quiet story-btn-sm" data-action="close-lightbox">${h.icon('close')} Close</button>
        </div>
      </div>
      <div class="story-lightbox-body">
        <div class="story-lightbox-compare${lightboxCompare ? '' : ' is-single'}">
          ${compareHtml}
          <figure class="story-lightbox-pane">
            ${mainPaneHtml}
            <figcaption>${h.esc(vis.currentLabel)}</figcaption>
          </figure>
        </div>
        <p class="story-visual-caption">${h.esc(vis.caption)}</p>
        <div class="story-visual-actions">
          <button type="button" class="btn story-btn-sm" data-action="preview" data-page="${h.esc(vis.sourcePage)}" data-id="${h.esc(vis.sourceId)}">${h.icon('link')} Inspect ${h.esc(vis.sourceLabel)}</button>
          <button type="button" class="btn primary story-btn-sm" data-action="go" data-page="${h.esc(vis.featurePage)}" data-id="${h.esc(vis.featureId)}">${h.esc(vis.featureLabel)} ${h.icon('arrow')}</button>
        </div>
      </div>`
    el.hidden = false
  }

  function updateChapterHighlight(activeId) {
    if (!local.activeChapter) local.activeChapter = {}
    if (local.activeChapter[scope] === activeId) return
    local.activeChapter[scope] = activeId
    root.querySelectorAll('.story-chapter-btn[data-chapter]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.chapter === activeId)
    })
  }

  function syncActiveChapterFromScroll() {
    const sections = Array.from(root.querySelectorAll('[data-chapter-section]'))
    if (!sections.length) return
    const rootRect = typeof root.getBoundingClientRect === 'function' ? root.getBoundingClientRect() : { top: 0 }
    const atBottom =
      typeof root.scrollTop === 'number' &&
      typeof root.clientHeight === 'number' &&
      typeof root.scrollHeight === 'number' &&
      root.scrollHeight > root.clientHeight + 20 &&
      root.scrollTop + root.clientHeight >= root.scrollHeight - 24
    if (atBottom) {
      updateChapterHighlight(sections[sections.length - 1].dataset.chapterSection)
      return
    }
    const anchor = rootRect.top + 120
    let active = sections[0].dataset.chapterSection
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= anchor) {
        active = sec.dataset.chapterSection
      } else {
        break
      }
    }
    updateChapterHighlight(active)
  }

  function updateSectionInPlace(chapterId) {
    const tools = root.querySelector(`[data-section-tools="${chapterId}"]`)
    const slot = root.querySelector(`[data-proposal-slot="${chapterId}"]`)
    const prose = root.querySelector(`[data-published-text="${chapterId}"]`)
    const metaSlot = root.querySelector(`[data-accepted-meta="${chapterId}"]`)
    if (prose) prose.textContent = getPublished(chapterId)
    if (metaSlot) metaSlot.innerHTML = renderAcceptedMeta(chapterId)
    if (tools) tools.innerHTML = renderSectionTools(chapterId)
    if (slot) slot.innerHTML = renderProposalPanel(chapterId)

    const hasProp = Boolean(local.proposals[propKey(chapterId)])
    root.querySelectorAll(`.story-chapter-list .story-chapter-btn[data-chapter="${chapterId}"]`).forEach((btn) => {
      const dot = btn.querySelector('.story-chapter-dot')
      if (hasProp && !dot) {
        const span = document.createElement('span')
        span.className = 'story-chapter-dot'
        span.title = 'Pending section proposal'
        btn.appendChild(span)
      } else if (!hasProp && dot) {
        dot.remove()
      }
    })
  }

  function updateVisualFramesInPlace() {
    const visuals = buildVisualCatalog(state)
    root.querySelectorAll('[data-visual-frame]').forEach((frame) => {
      const vis = visuals[frame.dataset.visualFrame]
      if (vis) frame.innerHTML = renderVisualFrameHtml(vis)
    })
    root.querySelectorAll('[data-action="toggle-missing"]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(local.simulateMissing))
      btn.textContent = local.simulateMissing ? 'Restore captures' : 'Simulate missing capture'
    })
    if (lightboxVisualId) renderLightbox()
  }

  function renderFull() {
    scope = getScope(ctx.id, state.scenario)
    lastEmptyMode = isBoardEmpty(state)
    lastConceptMode = isConceptOnly(state)
    lastEmptyDraftMode = isEmptyDraftStory(state)
    lastConnected = Boolean(state.connected)
    if (lastEmptyMode) {
      root.innerHTML = renderEmptyView()
      return
    }
    if (lastConceptMode) {
      root.innerHTML = renderConceptView()
      return
    }
    if (lastEmptyDraftMode) {
      root.innerHTML = renderEmptyDraftStoryView()
      return
    }
    root.innerHTML = renderNarrativeView()
    syncActiveChapterFromScroll()
  }

  root.addEventListener(
    'scroll',
    () => {
      if (scrollRaf) return
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0
        syncActiveChapterFromScroll()
      })
    },
    { passive: true, signal }
  )

  root.addEventListener(
    'error',
    (e) => {
      const img = e.target
      if (!img || img.tagName !== 'IMG' || !img.dataset.storyImg) return
      const vis = buildVisualCatalog(state)[img.dataset.storyImg]
      const frame = img.closest('[data-visual-frame]')
      if (frame && vis) {
        frame.innerHTML = `<div class="story-visual-missing">
          <span class="story-pill is-amber">Capture unavailable</span>
          <strong>${h.esc(vis.title)}</strong>
          <p>The image could not be loaded. The narrative and source links remain intact.</p>
        </div>`
      }
    },
    { capture: true, signal }
  )

  root.addEventListener(
    'input',
    (e) => {
      const t = e.target
      if (!t) return
      if (t.matches('[data-idea-input]')) {
        local.ideaDraft = t.value
        const hasIdea = Boolean(t.value.trim())
        const saveBtn = root.querySelector('[data-save-idea]')
        if (saveBtn) {
          saveBtn.disabled = !hasIdea
          if (hasIdea) saveBtn.removeAttribute('title')
          else saveBtn.setAttribute('title', 'Enter an idea above to save')
        }
        const reason = root.querySelector('[data-save-reason]')
        if (reason) reason.hidden = hasIdea
      } else if (t.matches('[data-proposal-input]')) {
        const ch = t.dataset.proposalInput
        const prop = local.proposals[propKey(ch)]
        if (prop) {
          prop.text = t.value
          const diffEl = root.querySelector(`[data-proposal-diff="${ch}"]`)
          if (diffEl) diffEl.innerHTML = renderWordDiff(getPublished(ch), prop.text, h.esc)
        }
      }
    },
    { signal }
  )

  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const frame = e.target.closest?.('[data-action="enlarge-visual"]')
        if (frame && frame.tagName !== 'BUTTON') {
          e.preventDefault()
          lastLightboxTrigger = frame
          lightboxVisualId = frame.dataset.visualId
          lightboxCompare = false
          renderLightbox()
          focusTarget('[data-action="close-lightbox"]')
        }
      }
    },
    { signal }
  )

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && lightboxVisualId) {
        closeLightboxAndRestoreFocus()
      }
    },
    { signal }
  )

  root.addEventListener(
    'click',
    (e) => {
      if (e.target.matches('[data-lightbox]')) {
        closeLightboxAndRestoreFocus()
        return
      }
      const btn = e.target.closest('[data-action]')
      if (!btn || btn.disabled) return
      const action = btn.dataset.action

      if (action === 'go') {
        lightboxVisualId = null
        h.go(btn.dataset.page, btn.dataset.id || '')
        return
      }

      if (action === 'preview') {
        h.preview(btn.dataset.page, btn.dataset.id || '')
        return
      }

      if (action === 'set-scope') {
        const nextScope = btn.dataset.scope
        h.go('story', nextScope === 'product' ? '' : nextScope)
        return
      }

      if (action === 'toggle-nav') {
        local.navCollapsed = !local.navCollapsed
        const layout = root.querySelector('[data-story-layout]')
        if (layout) layout.classList.toggle('nav-collapsed', local.navCollapsed)
        btn.setAttribute('aria-pressed', String(local.navCollapsed))
        btn.setAttribute('aria-label', local.navCollapsed ? 'Expand chapter navigation' : 'Collapse chapter navigation')
        btn.innerHTML = local.navCollapsed ? h.icon('right') || '›' : h.icon('left') || '‹'
        return
      }

      if (action === 'jump-chapter') {
        const ch = btn.dataset.chapter
        const target = root.querySelector(`[data-chapter-section="${ch}"]`)
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' })
          updateChapterHighlight(ch)
        }
        return
      }

      if (action === 'enlarge-visual') {
        lastLightboxTrigger = btn
        lightboxVisualId = btn.dataset.visualId
        lightboxCompare = false
        renderLightbox()
        focusTarget('[data-action="close-lightbox"]')
        return
      }

      if (action === 'compare-visual') {
        lastLightboxTrigger = btn
        lightboxVisualId = btn.dataset.visualId
        lightboxCompare = true
        renderLightbox()
        focusTarget('[data-action="close-lightbox"]')
        return
      }

      if (action === 'toggle-lightbox-compare') {
        lightboxCompare = !lightboxCompare
        renderLightbox()
        focusTarget('[data-action="toggle-lightbox-compare"]')
        return
      }

      if (action === 'close-lightbox') {
        closeLightboxAndRestoreFocus()
        return
      }

      if (action === 'toggle-missing') {
        local.simulateMissing = !local.simulateMissing
        updateVisualFramesInPlace()
        return
      }

      if (action === 'toggle-proposal') {
        const ch = btn.dataset.chapter
        const prop = local.proposals[propKey(ch)]
        if (prop) {
          prop.open = !prop.open
          updateSectionInPlace(ch)
          focusTarget(`[data-action="toggle-proposal"][data-chapter="${ch}"]`)
        }
        return
      }

      if (action === 'toggle-previous') {
        const ch = btn.dataset.chapter
        const meta = local.acceptedMeta?.[propKey(ch)]
        if (meta) {
          meta.showPrevious = !meta.showPrevious
          updateSectionInPlace(ch)
          focusTarget(`[data-action="toggle-previous"][data-chapter="${ch}"]`)
        }
        return
      }

      if (action === 'start-proposal') {
        if (!state.connected) return
        const ch = btn.dataset.chapter
        const k = propKey(ch)
        local.proposals[k] = {
          author: getActorLabel(state),
          sourceLabel: 'Current section',
          sourcePage: 'story',
          sourceId: scope === 'product' ? '' : scope,
          text: getPublished(ch),
          open: true,
          comments: [],
        }
        updateSectionInPlace(ch)
        focusTarget(`[data-proposal-input="${ch}"]`)
        return
      }

      if (action === 'accept-proposal') {
        const ch = btn.dataset.chapter
        const k = propKey(ch)
        const prop = local.proposals[k]
        if (!prop) return
        const nextText = String(prop.text || '').trim()
        if (!nextText) {
          h.toast('Proposed text cannot be empty.')
          return
        }
        const prevText = getPublished(ch)
        const actor = getActorLabel(state)
        const at = getDates(state).now
        local.acceptedMeta[k] = { by: actor, at, previous: prevText, showPrevious: false }
        local.accepted[k] = nextText
        delete local.proposals[k]
        updateSectionInPlace(ch)
        focusTarget(`[data-chapter-section="${ch}"] h2`)
        h.toast(`Section updated by ${actor}. Other sections, Brief, and Plan approvals are unchanged.`)
        return
      }

      if (action === 'dismiss-proposal') {
        const ch = btn.dataset.chapter
        delete local.proposals[propKey(ch)]
        updateSectionInPlace(ch)
        focusTarget(`[data-chapter-section="${ch}"] h2`)
        h.toast('Kept published section.')
        return
      }

      if (action === 'regen-proposal') {
        if (!state.connected) return
        const ch = btn.dataset.chapter
        const k = propKey(ch)
        const prop = local.proposals[k]
        if (!prop) return
        const noticeEl = root.querySelector(`[data-proposal-notice="${ch}"]`)
        const task = h.job(`Draft Story update · ${ch}`)
        if (!task) return
        if (noticeEl) {
          noticeEl.innerHTML = `<span class="story-pill is-purple">Drafting alternative phrasing…</span>`
        }
        setTimeout(() => {
          if (signal?.aborted) return
          task.finish()
          prop.text = `${getPublished(ch)} (Refreshed from latest Planning pipeline delivery evidence; usability remains unmeasured.)`
          updateSectionInPlace(ch)
          h.toast('Proposal refreshed. Review before accepting.')
        }, 420)
        return
      }

      if (action === 'add-comment') {
        const ch = btn.dataset.chapter
        const input = root.querySelector(`[data-comment-input="${ch}"]`)
        const prop = local.proposals[propKey(ch)]
        if (!input || !prop) return
        const text = input.value.trim()
        if (!text) return
        prop.comments = prop.comments || []
        prop.comments.push({ author: getActorLabel(state), text })
        updateSectionInPlace(ch)
        focusTarget(`[data-comment-input="${ch}"]`)
        return
      }

      if (action === 'connect-agent') {
        h.connect()
        return
      }

      if (action === 'save-idea') {
        const text = String(local.ideaDraft || '').trim()
        if (!text) return
        h.update({ idea: text })
        h.toast('Idea saved as the starting point for Story.')
        renderFull()
        focusTarget('h1')
        return
      }

      if (action === 'discuss-idea') {
        if (!state.connected) return
        const fb = root.querySelector('[data-idea-feedback]')
        const task = h.job('Discuss starting idea')
        if (!task) return
        if (fb) fb.innerHTML = `<span class="story-pill is-purple">Agent reviewing your idea…</span>`
        setTimeout(() => {
          if (signal?.aborted) return
          task.finish()
          if (!local.ideaDraft.trim()) {
            local.ideaDraft =
              'Make For you show every pending item in one grouped list so a teammate who opens an Epic never misses a pending plan approval.'
            const inp = root.querySelector('[data-idea-input]')
            if (inp) {
              inp.value = local.ideaDraft
              const saveBtn = root.querySelector('[data-save-idea]')
              if (saveBtn) {
                saveBtn.disabled = false
                saveBtn.removeAttribute('title')
              }
              const reason = root.querySelector('[data-save-reason]')
              if (reason) reason.hidden = true
            }
          }
          local.ideaAgentNote =
            'Agent suggestion: Clarify what the badge should count, then bring your roadmap doc and board capture into Workshop to draft your first Brief.'
          if (fb) fb.innerHTML = `<div class="story-notice"><span>${h.esc(local.ideaAgentNote)}</span></div>`
        }, 420)
        return
      }

      if (action === 'edit-idea') {
        local.ideaDraft = state.idea || local.ideaDraft
        h.update({ idea: '' })
        renderFull()
        focusTarget('[data-idea-input]')
        return
      }

      if (action === 'load-starter-sources') {
        h.update({ sources: STARTER_SOURCES.map((s) => ({ ...s })) })
        h.toast('Planning pipeline sources added in Workshop.')
        h.go('workshop', 'roadmap')
      }
    },
    { signal }
  )

  window.addEventListener(
    'uxchange',
    () => {
      const nowEmpty = isBoardEmpty(state)
      const nowConcept = isConceptOnly(state)
      const nowEmptyDraft = isEmptyDraftStory(state)
      const nowConnected = Boolean(state.connected)
      if (
        nowEmpty !== lastEmptyMode ||
        nowConcept !== lastConceptMode ||
        nowEmptyDraft !== lastEmptyDraftMode ||
        nowConnected !== lastConnected
      ) {
        renderFull()
        return
      }
      const prevScroll = root.scrollTop
      renderFull()
      root.scrollTop = prevScroll
    },
    { signal }
  )

  if (signal) {
    signal.addEventListener(
      'abort',
      () => {
        if (scrollRaf) cancelAnimationFrame(scrollRaf)
      },
      { once: true }
    )
  }

  renderFull()
}
