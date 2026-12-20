// v3 prototype · store.js
// The only state. Scenario data comes from parallel/CASE.md; rules are in rules.js.
// Views never cache derived values: they read `store.state` and `store.ui` on every render.

import * as R from './rules.js';

// ---------------------------------------------------------------- CASE data
const PEOPLE = [
  { id: 'You', name: 'You', side: 'Product', role: 'Product lead · Epic owner', engineer: false },
  { id: 'Theo', name: 'Theo', side: 'Engineering', role: 'Engineering', engineer: true },
  { id: 'Kai', name: 'Kai', side: 'Engineering', role: 'Engineering', engineer: true },
  { id: 'Ines', name: 'Ines', side: 'Design', role: 'Product design', engineer: false },
  { id: 'Lena', name: 'Lena', side: 'QA', role: 'QA and release', engineer: false },
];
export const VIEWERS = PEOPLE.map((p) => p.id);
const AGENT = "Theo's agent";
const SIGNERS = { product: 'You', engineering: 'Theo' };
const DIRECTION = 'A teammate who opens the Epic finds and acts on every item that needs them without help.';
const DIRECTION_EDITED = 'A teammate who opens the Epic finds and acts on every item that needs them, on desktop and phone.';
const WHY = { text: 'Engineering saw 3 of 15 actions (rehearsal 17 Dec)', sources: ['board', 'finding'] };
const SCOPE = {
  in: ['full list', 'open at object', 'badge unit', 'invite approver', 'second-role check'],
  out: ['email/push', 'read state', 'roles (M3)'],
};
const ASSUMPTIONS = ['Older boards load unchanged · trusted team until M3 (U1 open)'];

const PARTS = () => [
  { id: 'C1', title: 'See everything that needs you', short: 'See everything', version: 1, lines: ['C1.1', 'C1.2'], signed: { You: 1, Theo: 1 }, editedBy: null },
  { id: 'C2', title: 'Act on an item where it lives', short: 'Act where it lives', version: 1, lines: ['C2.1'], signed: { You: 1, Theo: 1 }, editedBy: null },
  { id: 'C3', title: 'Trust the number', short: 'Trust the number', version: 1, lines: ['C3.1'], signed: { You: 1, Theo: 1 }, editedBy: null },
];
const CRITERIA = () => [
  { id: 'C1.1', part: 'C1', version: 1, text: '15-action fixture → all 15 reachable', env: 'ci' },
  { id: 'C1.2', part: 'C1', version: 1, text: 'A plan approval is never hidden behind questions', env: 'staging' },
  { id: 'C2.1', part: 'C2', version: 1, text: 'Each item opens where it lives, by keyboard and on a phone', env: 'staging' },
  { id: 'C3.1', part: 'C3', version: 1, text: 'Badge equals list total in the agreed unit', env: 'ci', example: 'a task with 3 open questions adds ?' },
];
const DECISIONS = () => [
  { id: 'D07', part: 'C1', partVersion: 1, title: 'One rule derives the list and the preview', chosen: 'needsYou returns every item, and the landing preview shows its first three', rejected: ['A separate inbox query (the rules drift apart)', 'Raising the cap to 10 (it still hides items)'], by: 'Theo · Engineering, You · Product', at: '18 Dec 15:00' },
  { id: 'D08', part: 'C2', partVersion: 1, title: 'Reading an item leaves it outstanding', chosen: 'An item stays in For you until it is acted on', rejected: ['Clear an item when it is opened ("mark as read"): tried in #300, reverted by #310'], by: 'You · Product', at: '18 Dec 15:00' },
  { id: 'D09', part: 'C1', partVersion: 1, title: 'The badge opens the full list', chosen: 'The badge click opens the grouped For-you dialog', rejected: ['Jump to the first item (the v2.6.0 behaviour)'], by: 'Ines · Design, Kai · Engineering', at: '18 Dec 15:00' },
];
const U12 = () => ({
  id: 'U12', on: { id: 'C3', version: 1 }, line: 'C3.1',
  text: 'What does the For-you badge count?', short: 'badge unit',
  asked: 'Does a task with three questions add one or three to your badge?',
  example: 'a task with 3 open questions adds ? to the badge',
  options: [
    { id: 'action', label: 'Each action once', phone: 'Each action once', effect: 'adds 3', holds: 'each action once', apply: { line: 'C3.1', text: 'Badge equals list total, each action once', example: 'a task with 3 open questions adds 3' } },
    { id: 'row', label: 'Each row once', phone: 'Each row once', effect: 'adds 1', holds: 'each row once', apply: { line: 'C3.1', text: 'Badge equals list total, each row once', example: 'a task with 3 open questions adds 1' } },
    { id: 'blocking', label: 'Blocking actions only', phone: 'Blocking only', effect: 'requires classifying which actions block work', holds: 'blocking actions only', apply: { line: 'C3.1', text: 'Badge equals list total, blocking actions only', example: 'a task with 3 open questions adds those that block work' } },
  ],
  recommended: 'action', recommendedBy: { who: AGENT, source: 'finding' },
  addressee: 'You', raisedBy: 'Theo', blocks: ['OR-4'],
});
const SOURCES = () => [
  { id: 'roadmap', title: 'Handoff pilot · Implementation roadmap', type: 'Planning doc', by: 'You', path: 'docs/plan/implementation-roadmap.md', facts: 'An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state.', unverified: '' },
  { id: 'board', title: 'Epic board · For you 3', type: 'Screenshot (capture ab-epic-board)', by: 'Theo', path: 'docs/demo/v2-01-epic-board.png', facts: 'The badge reads For you 3 and Needs you lists three rows. Nothing on screen says whether more items, such as a plan approval, are waiting.', unverified: '', image: '../captures/ab-epic-board.png' },
  { id: 'finding', title: 'Where the preview hides items · Agent finding', type: 'Agent finding', by: AGENT, path: 'packages/model/src/v2/rules/needs-you.ts', facts: 'needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task.', recommendation: 'Derive the full list once and count each action.', unverified: 'What Product means by “one action”.' },
];
const TASK = (id, part, title, proposedOwner, after, serves, doneWhen, env) => ({
  id, part, title, proposedOwner, owner: null, after, serves, doneWhen: { text: doneWhen, env },
  usersAffected: false, contract: { version: 1, signed: {}, agreed: null }, note: '',
});
const TASKS = () => [
  TASK('OR-1', 'C1', 'Derive the full action list once', 'Theo', [], ['C1.1'], 'needsYou returns all 15 fixture actions', 'ci'),
  TASK('OR-2', 'C1', 'Open For you as a complete list', 'Kai', ['OR-1'], ['C1.1', 'C1.2'], 'For you lists all 15 fixture actions, grouped', 'staging'),
  TASK('OR-3', 'C2', 'Open each item at its object', 'Kai', ['OR-2'], ['C2.1'], 'Each fixture item opens at its object', 'staging'),
  TASK('OR-4', 'C3', 'Badge counts the agreed unit', 'Theo', ['OR-1'], ['C3.1'], 'count fixture passes in CI, agreed unit', 'ci'),
  TASK('OR-5', 'C2', 'Invite a missing approver from the list', 'Ines', ['OR-2'], ['C2.1'], 'An invite from the list reaches the missing approver', 'staging'),
  // OR-6 "after OR-5" is the agent's suggestion: it gates nothing until Theo includes it (Planning).
  { ...TASK('OR-6', 'C3', 'Second role sees only its actions', 'Lena', ['OR-3', 'OR-4'], ['C3.1'], 'A second role sees only its own actions', 'staging'), suggestedAfter: ['OR-5'] },
];
const take = (t, owner, signed) => { t.owner = owner; t.contract.signed = signed; t.contract.agreed = 1; };

const PRS = () => [
  ['#300', 'Mark For-you items read when opened', null, 'Kai', 'reverted', '18 Dec 16:20'],
  ['#301', 'needsYou returns every action; preview takes the first three', 'OR-1', 'Theo', 'merged', '18 Dec 16:40'],
  ['#302', 'Story and Workshop workspaces with a Brief v1 reader', null, 'Ines', 'merged', '18 Dec 17:30'],
  ['#303', 'WORKSHOP BRIEF requests list brief-attachments', null, 'Theo', 'merged', '18 Dec 18:00'],
  ['#304', 'For you opens the complete grouped list', 'OR-2', 'Kai', 'merged', '18 Dec 19:10'],
  ['#305', 'Plan review opens the brief at its approvals', 'OR-3', 'Kai', 'merged', '18 Dec 21:00'],
  ['#306', 'Confirm or reject suggested links inside For you', 'OR-3', 'Kai', 'merged', '18 Dec 22:15'],
  ['#307', 'Accept PPTX attachments', null, 'Theo', 'merged', '19 Dec 07:40'],
  ['#308', 'Markdown renders Workshop images by filename', null, 'Ines', 'merged', '19 Dec 08:00'],
  ['#309', 'Hotfix: restore task-map zoom controls above the workspace tabs', null, 'Kai', 'merged', '19 Dec 09:50'],
  ['#310', 'Revert #300', null, 'Kai', 'merged', '19 Dec 08:30'],
  ['#311', 'OR-4 count fixture (more than 3 items plus a pending plan approval)', 'OR-4', 'Theo', 'merged', '19 Dec 09:30'],
  ['#312', 'agent-board queue shows Workshop brief requests', null, 'Theo', 'merged', '19 Dec 09:35'],
  ['#313', 'Invite a missing approver', 'OR-5', 'Ines', 'open', '19 Dec 10:05'],
].map(([ref, title, task, owner, state, at]) => ({ id: `pr${ref.slice(1)}`, kind: 'pr', ref, title, task, owner, state, at }));

// ---------------------------------------------------------------- scenarios
function base() {
  return {
    scenario: '', now: '', online: true, viewer: 'You', lastSeen: {}, seq: 0,
    people: structuredClone(PEOPLE),
    epic: { title: 'Planning pipeline', why: null, scope: null, assumptions: [], owner: 'You', signers: { ...SIGNERS }, planRev: 0, agreedAt: null, direction: null },
    parts: [], criteria: [], decisions: [], questions: [], tasks: [], sources: [], evidence: [], riskNotes: [], history: [],
    chat: {}, release: null, baseline: 'v2.6.0',
  };
}
function fullPlan(s) {
  Object.assign(s.epic, { why: { ...WHY }, scope: structuredClone(SCOPE), assumptions: [...ASSUMPTIONS], planRev: 1, agreedAt: '18 Dec 11:40', direction: { id: 'direction', text: DIRECTION, version: 1, signed: { You: 1, Theo: 1 }, editedBy: null } });
  s.parts = PARTS();
  s.criteria = CRITERIA();
  s.decisions = DECISIONS();
  s.questions = [U12()];
  s.sources = SOURCES();
  snapshotAgreed(s); // agreed by You and Theo on 18 Dec
}
function hist(s, h) {
  s.seq += 1;
  const e = { seq: s.seq, at: h.at || s.now, ...h };
  s.history.push(e);
  snapshotAgreed(s); // every change ends here, so agreement snapshots are never missed
  return e;
}
/** "Last agreed" is saved only when every signer has signed the same version; until then the old snapshot stands. */
function snapshotAgreed(s) {
  for (const t of R.texts(s)) {
    if (R.textState(s, t) !== 'Agreed') continue;
    const text = t.id === 'direction' ? t.text : R.criteriaOf(s, t.id).map((c) => `${c.id} ${R.lineText(c)}`).join(' | ');
    if (t.agreed?.version !== t.version || t.agreed.text !== text) t.agreed = { version: t.version, text, at: s.now || s.epic.agreedAt || '' };
  }
}
const setSeen = (s, at, seq) => { for (const p of VIEWERS) s.lastSeen[p] = { at, seq }; };

const PLANNING_HISTORY = (s) => {
  hist(s, { at: '17 Dec 16:30', by: 'You', kind: 'note', target: 'plan', text: 'Rehearsal: Engineering saw 3 of 15 actions', audience: [] });
  hist(s, { at: '18 Dec 11:40', by: 'Theo', kind: 'agree', target: 'plan', text: 'Plan agreed by You and Theo (v1)', audience: [] });
  hist(s, { at: '18 Dec 15:00', by: 'Ines', kind: 'decision', target: 'C1', text: 'D07–D09 agreed', audience: [] });
  hist(s, { at: '18 Dec 15:30', by: 'Theo', kind: 'question', target: 'U12', text: 'Theo asked U12: “Does a task with three questions add one or three to your badge?”', why: 'It blocks OR-4', audience: ['You'] });
  hist(s, { at: '18 Dec 15:40', by: AGENT, kind: 'draft', target: 'OR-5', text: "Theo's agent drafted the terms of OR-4, OR-5 and OR-6, with OR-6 after OR-5 (suggested)", audience: ['Theo', 'Ines', 'Lena'] });
};

export const SCENARIOS = {
  empty: 'Empty',
  planning: 'Planning · 18 Dec 16:00',
  delivery: 'Delivery · 19 Dec 10:42',
  offline: 'Offline · Delivery, sync paused',
};

export function scenario(name = 'delivery') {
  const s = base();
  s.scenario = name;
  if (name === 'empty') {
    s.now = '18 Dec 09:00';
    hist(s, { at: '17 Dec 16:30', by: 'You', kind: 'note', target: 'plan', text: 'Rehearsal: Engineering saw 3 of 15 actions', audience: [] });
    setSeen(s, '17 Dec 16:30', s.seq);
    return s;
  }
  fullPlan(s);
  s.tasks = TASKS();
  const [or1, or2, or3, or4, or5, or6] = s.tasks;
  if (name === 'planning') {
    s.now = '18 Dec 16:00';
    take(or1, 'Theo', { Theo: 1 });
    take(or2, 'Kai', { Theo: 1, Kai: 1 });
    take(or3, 'Kai', { Theo: 1, Kai: 1 });
    PLANNING_HISTORY(s);
    setSeen(s, '18 Dec 15:00', 3);
    return s;
  }
  // delivery and offline
  s.now = '19 Dec 10:42';
  s.online = name !== 'offline';
  take(or1, 'Theo', { Theo: 1 });
  take(or2, 'Kai', { Theo: 1, Kai: 1 });
  take(or3, 'Kai', { Theo: 1, Kai: 1 });
  take(or5, 'Ines', { Theo: 1, Ines: 1 });
  or6.after = ['OR-3', 'OR-4', 'OR-5']; // Theo included the suggested "after OR-5" when he agreed (18 Dec 16:20)
  or6.suggestedAfter = [];
  take(or6, 'Lena', { Theo: 1, Lena: 1 });
  or6.note = 'prep underway, no PR yet';
  void or4;
  s.release = { ref: 'v2.7.1', at: '22 Dec', rc: 'v2.7.1-rc.1' };
  s.evidence = [
    ...PRS(),
    { id: 'run-ci', kind: 'run', ref: 'CI checks', env: 'ci', at: '19 Dec 08:20', result: 'pass', checks: [{ id: 'OR-1', version: 1 }, { id: 'C1.1', version: 1 }] },
    { id: 'dep-stg', kind: 'deploy', ref: 'v2.7.0', env: 'staging', at: '19 Dec 08:50', result: 'pass', includes: ['#301', '#302', '#303', '#304', '#305', '#306', '#307', '#308'] },
    { id: 'run-stg', kind: 'run', ref: 'staging checks', env: 'staging', at: '19 Dec 08:50', result: 'pass', checks: [{ id: 'OR-2', version: 1 }, { id: 'C1.2', version: 1 }] },
    { id: 'run-stg2', kind: 'run', ref: 'staging checks', env: 'staging', at: '19 Dec 08:55', result: 'pass', checks: [{ id: 'OR-3', version: 1 }] },
    { id: 'dep-prod', kind: 'deploy', ref: 'v2.7.0', env: 'production', at: '19 Dec 09:10', result: 'pass', includes: ['#301', '#302', '#303', '#304', '#305', '#307', '#308'], missing: ['#306'] },
    { id: 'c7d3f0b2', kind: 'commit', ref: '7d3f0b2', title: 'Rename brief button', what: 'label change', at: '19 Dec 09:40', task: null, pr: null, owner: null, detail: 'Changed the “Open brief” label to “Plan review” · no task or PR · unattributed' },
    { id: 'dep-hotfix', kind: 'deploy', ref: 'hotfix #309', env: 'production', at: '19 Dec 09:55', result: 'pass', includes: ['#309'], hotfix: true },
    { id: 'rc1', kind: 'deploy', ref: 'v2.7.1-rc.1', short: 'rc.1', env: 'staging', at: '19 Dec 10:20', result: 'fail', includes: ['#311', '#312'], owner: 'Lena', detail: 'The v2-team e2e timed out when a second peer joined. Preview stays on v2.7.0.' },
  ];
  PLANNING_HISTORY(s);
  hist(s, { at: '18 Dec 16:20', by: 'Theo', kind: 'agree', target: 'OR-5', text: 'Theo agreed the terms of OR-5 and OR-6, including the suggested “OR-6 after OR-5”', audience: [] });
  hist(s, { at: '18 Dec 16:40', by: 'Ines', kind: 'take', target: 'OR-5', text: 'Ines took OR-5; Lena took OR-6', audience: [] });
  const seenSeq = s.seq;
  hist(s, { at: '18 Dec 16:20', by: 'Kai', kind: 'pr', target: '#300', text: '#300 Mark For-you items read when opened', folded: true, audience: 'all' });
  hist(s, { at: '19 Dec 08:30', by: 'Kai', kind: 'pr', target: '#310', text: '#310 reverted #300 (it contradicted D08)', folded: true, audience: 'all' });
  hist(s, { at: '19 Dec 08:20', by: 'CI', kind: 'run', target: 'OR-1', text: 'OR-1 check passed on CI', audience: ['Theo'] });
  hist(s, { at: '19 Dec 08:50', by: 'CI', kind: 'deploy', target: 'v2.7.0', text: 'v2.7.0 on staging', quiet: true, audience: 'all' });
  hist(s, { at: '19 Dec 08:55', by: 'CI', kind: 'run', target: 'OR-3', text: 'OR-2 and OR-3 checks passed on staging', audience: ['Kai'] });
  hist(s, { at: '19 Dec 09:10', by: 'Lena', kind: 'deploy', target: 'v2.7.0', risk: 'missing-#306', text: '#306 missing from production', why: "people can't confirm suggested links there yet", audience: 'all' });
  hist(s, { at: '19 Dec 09:30', by: 'Theo', kind: 'pr', target: 'OR-4', text: '#311 merged ahead of U12 (the OR-4 count fixture)', audience: [] });
  hist(s, { at: '19 Dec 09:40', by: 'unknown', kind: 'commit', target: '7d3f0b2', text: '7d3f0b2 changed a label', audience: [] });
  hist(s, { at: '19 Dec 09:55', by: 'Kai', kind: 'deploy', target: 'hotfix #309', text: 'Hotfix #309 live', quiet: true, audience: 'all' });
  hist(s, { at: '19 Dec 10:20', by: 'CI', kind: 'deploy', target: 'v2.7.1-rc.1', risk: 'rc1', text: 'rc.1 failed staging', why: 'the v2-team e2e timed out', audience: 'all' });
  setSeen(s, '18 Dec 17:00', seenSeq);
  return s;
}

// ---------------------------------------------------------------- events (mutate s; append history)
const signedBy = (t, p) => t.signed[p] != null;
const audienceOfText = (s, by) => R.signers(s).filter((p) => p !== by);
function syncContractAgreed(s, t) {
  if (R.contractState(s, t) === 'Agreed') t.contract.agreed = t.contract.version;
}
const nextId = (list, prefix, from) => {
  const nums = list.map((x) => Number(String(x.id).replace(prefix, ''))).filter(Number.isFinite);
  return `${prefix}${String(Math.max(from, ...nums) + 1).padStart(2, '0')}`;
};
const nextTaskId = (s) => `OR-${Math.max(0, ...s.tasks.map((t) => Number(t.id.slice(3)))) + 1}`;
/** Same words, same meaning: whitespace never makes a new version. */
const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

/** Material change to a Part: new version, editor's signature moves along. */
function bumpPart(s, part, by) {
  part.version += 1;
  part.editedBy = by;
  if (R.isPerson(s, by)) part.signed[by] = part.version;
}

/** "Add a task for C2: …": only under an agreed Part that exists, with that Part's check as its done-when. */
function addTask(s, p, text) {
  const ids = s.parts.map((x) => x.id);
  const range = ids.length ? `${ids[0]}–${ids.at(-1)}` : 'none yet';
  const named = (/\bC\d+\b/i.exec(text) || [])[0]?.toUpperCase();
  if (!named) return `Which Part does it serve? Say “Add a task for ${ids[0] || 'C1'}: …”. The Parts are ${range}.`;
  const part = R.textOf(s, named);
  if (!part) return `There is no ${named}. The Parts are ${range}.`;
  if (R.partState(s, named) !== 'Agreed') return `${named} is ${R.partState(s, named) === 'Draft' ? 'a draft' : 'changed and waits for Still OK'}. Tasks come after both signers agree it.`;
  const c = R.criteriaOf(s, named).find((x) => R.criterionState(s, x).state !== 'Met') || R.criteriaOf(s, named)[0];
  if (!c) return `${named} has no criteria yet, so a task would have nothing to check.`;
  const title = text.replace(/^add\s+(a\s+task\s+)?((for|to|under)\s+)?(C\d+)?\s*[:,·-]?\s*/i, '').replace(/^\w/, (m) => m.toUpperCase()).slice(0, 70) || `Meet ${c.id}`;
  const id = nextTaskId(s);
  s.tasks.push({ ...TASK(id, named, title, null, [], [c.id], c.text, c.env), drafted: true });
  hist(s, { by: AGENT, kind: 'draft', target: id, text: `Theo's agent drafted ${id} “${title}” under ${named}`, why: `${p} asked for it in chat`, audience: [s.epic.owner, s.epic.signers.engineering].filter((x) => x !== p) });
  return `Drafted ${id} “${title}” under ${named}. Done when: ${c.text} (${R.ENV[c.env]}). Nobody is proposed to own it, so ${s.epic.owner} assigns it.`;
}

export const ev = {
  /** Scripted example: the agent drafts the case plan from the sample notes, which become its Sources. */
  agentDraftsPlan(s) {
    if (R.texts(s).length) return null;
    for (const src of SOURCES()) if (!R.byId(s.sources, src.id)) s.sources.push(src);
    const attached = s.sources.filter((x) => x.type === 'Attachment').map((x) => x.id);
    Object.assign(s.epic, { example: true, why: { text: WHY.text, sources: ['board', 'finding', ...attached] }, scope: structuredClone(SCOPE), assumptions: [...ASSUMPTIONS], planRev: 1, direction: { id: 'direction', text: DIRECTION, version: 1, signed: {}, editedBy: AGENT } });
    s.parts = PARTS().map((p) => ({ ...p, signed: {}, editedBy: AGENT }));
    s.criteria = CRITERIA();
    hist(s, { by: AGENT, kind: 'draft', target: 'plan', text: "Theo's agent drafted the plan from the sample notes: direction, scope and three Parts", why: 'You asked for a draft', audience: R.signers(s) });
    return 'plan';
  },

  addQuestionsForYou(s) {
    if (!s.tasks.length) return null;
    const qs = [
      ['Which second role does OR-6 check first?', 'second role', [['eng', 'Engineering'], ['design', 'Design']]],
      ['Does a request you dismissed still count for the second role?', 'dismissed requests', [['yes', 'Yes, until it is acted on'], ['no', 'No']]],
      ['Does the phone check cover both iOS and Android?', 'phone check', [['both', 'Both'], ['ios', 'iOS only']]],
    ];
    for (const [text, short, opts] of qs) {
      const id = nextId(s.questions, 'U', 11);
      s.questions.push({ id, on: { id: 'C3', version: R.textOf(s, 'C3').version }, text, short, options: opts.map(([oid, lbl]) => ({ id: oid, label: lbl, phone: lbl })), recommended: null, addressee: 'You', raisedBy: 'Lena', blocks: ['OR-6'], illustrative: true });
      hist(s, { by: 'Lena', kind: 'question', target: id, text: `Lena asked ${id}: “${text}”`, why: 'It blocks OR-6', audience: ['You'] });
    }
    return 'questions';
  },

  rcRerunPasses(s) {
    const rc = s.evidence.find((e) => e.id === 'rc1');
    if (!rc) return null;
    s.now = '19 Dec 10:58';
    s.evidence.push({ id: 'rc1-rerun', kind: 'deploy', ref: rc.ref, short: 'rc.1', env: 'staging', at: s.now, result: 'pass', includes: rc.includes });
    hist(s, { by: 'CI', kind: 'deploy', target: rc.ref, text: 'rc.1 re-run passed staging', why: 'the e2e passed with a second peer', audience: 'all' });
    return 'rc';
  },

  leaveAndReturn(s, p) {
    s.lastSeen[p] = { at: s.now, seq: s.seq };
    return 'seen';
  },

  editCriterion(s, by, id, text, wordingOnly) {
    const c = R.byId(s.criteria, id);
    if (!c || R.editRefusal(s, 'criterion', id, text)) return null;
    text = norm(text);
    const part = R.textOf(s, c.part);
    const before = R.lineText(c);
    if (text === norm(c.text)) return null;
    c.text = text;
    if (!wordingOnly) { c.version += 1; bumpPart(s, part, by); }
    hist(s, { by, kind: 'edit', target: part.id, part: part.id, line: c.id, version: part.version, before, after: R.lineText(c), wordingOnly: !!wordingOnly, text: `${by} edited ${c.id}${wordingOnly ? ' (wording only)' : ''}`, why: `${by} edited ${c.id}`, audience: audienceOfText(s, by) });
    return part.id;
  },

  editDirection(s, by, text = DIRECTION_EDITED, wordingOnly = false) {
    const d = s.epic.direction;
    if (!d || R.editRefusal(s, 'direction', 'direction', text)) return null;
    text = norm(text);
    if (text === norm(d.text)) return null;
    const before = d.text;
    d.text = text;
    if (!wordingOnly) { d.version += 1; d.editedBy = by; if (R.isPerson(s, by)) d.signed[by] = d.version; }
    hist(s, { by, kind: 'edit', target: 'direction', part: 'direction', line: 'direction', version: d.version, before, after: text, wordingOnly: !!wordingOnly, text: `Direction changed by ${by}${wordingOnly ? ' (wording only)' : ''}`, why: 'nothing is blocked', audience: audienceOfText(s, by) });
    return 'direction';
  },

  editContract(s, by, taskId, changes) {
    const t = R.taskOf(s, taskId);
    if (!t || (changes.doneWhen != null && R.editRefusal(s, 'contract', taskId, changes.doneWhen))) return null;
    const doneWhen = changes.doneWhen != null ? norm(changes.doneWhen) : t.doneWhen.text;
    const users = changes.usersAffected != null ? !!changes.usersAffected : t.usersAffected;
    if (doneWhen === norm(t.doneWhen.text) && users === t.usersAffected) return null; // identical terms keep every signature and result
    const before = R.contractTerms(t);
    t.doneWhen = { ...t.doneWhen, text: doneWhen };
    t.usersAffected = users;
    t.contract.version += 1;
    // the editor's own signature moves along when they sign these terms (Neon S2)
    if (R.isPerson(s, by) && (t.contract.signed[by] != null || (t.owner && R.contractSigners(s, t).includes(by)))) t.contract.signed[by] = t.contract.version;
    const audience = R.uniq([...R.contractSigners(s, t), t.proposedOwner].filter((p) => p && p !== by));
    hist(s, { by, kind: 'edit-contract', target: t.id, version: t.contract.version, before, after: R.contractTerms(t), text: `${by} changed the terms of ${t.id}`, why: changes.why || '', audience });
    return t.id;
  },

  /** Engineering includes or removes a suggested prerequisite inside contract review; History keeps the choice. */
  settleAfter(s, p, taskId, pred, include) {
    const t = R.taskOf(s, taskId);
    if (!t || p !== s.epic.signers.engineering || !(t.suggestedAfter || []).includes(pred)) return null;
    const before = R.contractTerms(t);
    t.suggestedAfter = t.suggestedAfter.filter((x) => x !== pred);
    if (include && !t.after.includes(pred)) t.after = [...t.after, pred];
    const anySigned = Object.values(t.contract.signed).some((v) => v != null);
    if (anySigned) {
      t.contract.version += 1;
      if (t.contract.signed[p] != null) t.contract.signed[p] = t.contract.version;
      syncContractAgreed(s, t);
    }
    hist(s, { by: p, kind: include ? 'edit-contract' : 'note', target: t.id, version: t.contract.version, before, after: R.contractTerms(t), text: `${p} ${include ? 'included' : 'removed'} the suggested “${t.id} after ${pred}”`, why: include ? `${pred} now comes before ${t.id}` : `${t.id} does not wait for ${pred}`, audience: R.uniq([...R.contractSigners(s, t), t.proposedOwner].filter((x) => x && x !== p)) });
    return t.id;
  },

  agreePlan(s, p) {
    for (const t of R.texts(s)) t.signed[p] = t.version;
    const agreed = R.planState(s) === 'Agreed';
    if (agreed) s.epic.agreedAt = s.now;
    hist(s, { by: p, kind: 'agree', target: 'plan', text: agreed ? `${p} agreed · the plan is agreed (v${s.epic.planRev})` : `${p} agreed the plan draft`, audience: audienceOfText(s, p) });
    return 'plan';
  },

  stillOk(s, p, target) {
    const t = R.textOf(s, target);
    if (t) {
      const settledBefore = s.questions.filter((q) => R.isSettled(s, q)).map((q) => q.id);
      t.signed[p] = t.version;
      const newly = s.questions.filter((q) => R.isSettled(s, q) && !settledBefore.includes(q.id));
      const lines = R.settledLines(s, newly);
      hist(s, { by: p, kind: 'stillok', target, version: t.version, text: `${p} gave Still OK on ${target === 'direction' ? 'the direction' : target} v${t.version}${newly.length ? ` · ${newly.map((q) => q.id).join(', ')} settled` : ''}`, why: lines.join(' · '), nextTarget: newly.flatMap((q) => q.blocks)[0], audience: R.uniq([...audienceOfText(s, p), ...newly.flatMap((q) => [q.raisedBy, q.addressee])]).filter((x) => x !== p) });
      return target;
    }
    const task = R.taskOf(s, target);
    task.contract.signed[p] = task.contract.version;
    syncContractAgreed(s, task);
    hist(s, { by: p, kind: 'stillok', target, version: task.contract.version, text: `${p} gave Still OK on the terms of ${target} v${task.contract.version}`, audience: R.contractSigners(s, task).filter((x) => x !== p) });
    return target;
  },

  /** A suggestion becomes a question for the Part's editor. One that drops a held choice must name the new unit,
   *  and accepting it changes the line's text and example together (R.suggestionPlan). */
  suggestChange(s, p, partId, { line, kind, text, unit }) {
    const part = R.textOf(s, partId);
    const plan = R.suggestionPlan(s, { line, kind, text, unit });
    if (!part || plan.refusal) return null;
    const isExample = kind === 'example';
    const said = plan.apply.text ?? plan.apply.addExample;
    const dup = s.questions.find((q) => !q.decision && q.cls !== 'doesnt' && q.raisedBy === p && q.on.id === partId && q.suggestion?.line === line && q.suggestion?.text === said);
    if (dup) return dup.id; // a retry counts once
    const editor = R.isPerson(s, part.editedBy) && part.editedBy !== p ? part.editedBy : s.epic.owner !== p ? s.epic.owner : s.epic.signers.engineering;
    const id = nextId(s.questions, 'U', 11);
    const u = plan.unit;
    const accept = u
      ? { id: 'accept', label: u.label, phone: u.label, effect: `e.g. ${plan.apply.example}`, holds: plan.holds, unit: u, apply: plan.apply }
      : { id: 'accept', label: isExample ? 'Add the example' : 'Use the new wording', phone: isExample ? 'Add it' : 'Use it', apply: plan.apply };
    s.questions.push({
      id, on: { id: partId, version: part.version }, line,
      text: isExample ? `Add the example “${said}” to ${line}?` : u ? `Reword ${line} to “${said}”? It replaces ${u.q}'s choice “${plan.replaces.holds}” with “${plan.holds}”, and the example becomes “${plan.apply.example}”.` : `Reword ${line} to “${said}”?`,
      short: isExample ? `example for ${line}` : u ? `unit of ${line}` : `wording of ${line}`,
      options: [accept, { id: 'keep', label: `Keep ${partId} as it is`, phone: 'Keep as is' }],
      recommended: null, addressee: editor, raisedBy: p, blocks: [partId], suggestion: { line, kind: u ? 'unit' : kind, text: said, unit: u?.option || null },
    });
    hist(s, { by: p, kind: 'suggest', target: id, text: `${p} suggested a change to ${partId}: ${isExample ? `add “${said}”` : `“${said}”`}${u ? ` (${u.q}: ${u.label})` : ''}`, why: `${p}'s Still OK on ${partId} waits for it`, audience: [editor] });
    return id;
  },

  /** Wording-only change made material: bumps the version, so signers give Still OK. */
  reopen(s, p, seq) {
    const h = s.history.find((x) => x.seq === seq);
    if (!h || !h.wordingOnly || h.reopened) return null;
    h.reopened = true;
    const t = R.textOf(s, h.part);
    const editor = h.by;
    if (h.line && h.line !== 'direction') R.byId(s.criteria, h.line).version += 1;
    t.version += 1;
    t.editedBy = editor;
    if (R.isPerson(s, editor) && t.signed[editor] != null) t.signed[editor] = t.version;
    hist(s, { by: p, kind: 'reopen', target: h.part, part: h.part, line: h.line, version: t.version, before: h.before, after: h.after, text: `${p} reopened the change to ${h.line === 'direction' ? 'the direction' : h.line}: it now needs Still OK`, why: `${p} reopened a wording-only change`, audience: R.signers(s).filter((x) => x !== p) });
    return h.part;
  },

  /** Direction changed → Reopen a part: signs the direction and reopens that Part for its other signers. */
  reopenPart(s, p, partId) {
    const d = s.epic.direction;
    d.signed[p] = d.version;
    const part = R.textOf(s, partId);
    bumpPart(s, part, p);
    hist(s, { by: p, kind: 'reopen', target: partId, part: partId, version: part.version, text: `${p} reopened ${partId} after the direction changed`, why: `Does ${partId} still serve the new direction?`, audience: R.signers(s).filter((x) => x !== p) });
    return partId;
  },

  /** §4 Decide: the decision is recorded in its Part, so the Part's text changes and gets a new version
   *  carrying the decider's signature. Other signers give Still OK before it settles. */
  decide(s, p, qid, optId) {
    const q = R.byId(s.questions, qid);
    const opt = R.optionOf(q, optId);
    if (!q || !opt || q.decision) return null;
    const part = R.textOf(s, q.on.id);
    let before = `${q.id} open: ${q.text}`, after = `${q.id} decided: ${opt.label}`, line = q.id;
    if (opt.apply) {
      const c = R.byId(s.criteria, opt.apply.line);
      line = c.id;
      before = R.lineText(c);
      if (opt.apply.text) c.text = opt.apply.text;
      if (opt.apply.example) c.example = opt.apply.example;
      if (opt.apply.addExample) c.example = c.example ? `${c.example} · ${opt.apply.addExample}` : opt.apply.addExample;
      after = R.lineText(c);
      if (after !== before) c.version += 1;
    }
    bumpPart(s, part, p); // the decider's signature on the new version holding the choice
    if (q.cls === 'doesnt') { delete q.cls; q.decidedAfterDefer = true; } // the owner returned to Decide
    // unitOf: the question whose options set this line's unit (U12, also when U13 replaces it), so later suggestions can name another
    const d = { id: nextId(s.decisions, 'D', 9), part: part.id, partVersion: part.version, line: opt.apply?.line || null, holds: opt.holds || null, unitOf: opt.unit?.q || (opt.holds ? q.id : null), title: opt.unit ? `${opt.unit.q}'s unit replaced by ${q.id}: ${opt.label}` : `${q.text.replace(/\?$/, '')}: ${opt.label}`, chosen: opt.label, rejected: q.options.filter((o) => o.id !== optId).map((o) => o.label), by: p, at: s.now, fromQuestion: q.id };
    if (d.line) {
      const now = R.byId(s.criteria, d.line).text.toLowerCase();
      for (const old of R.heldChoices(s, d.line)) if (!now.includes(old.holds.toLowerCase())) old.replacedBy = d.id;
    }
    s.decisions.push(d);
    q.decision = d.id;
    const audience = R.uniq([...R.signers(s), q.raisedBy, ...q.blocks.map((b) => R.taskOf(s, b)?.owner || R.taskOf(s, b)?.proposedOwner)].filter((x) => x && x !== p));
    hist(s, { by: p, kind: 'decide', target: part.id, part: part.id, question: q.id, line, version: part.version, before, after, text: `${part.id} ${part.title} · changed by ${p}`, why: `${p} decided ${q.id}: ${opt.label}`, audience });
    return part.id;
  },

  doesntBlock(s, p, qid, note, assumption) {
    const q = R.byId(s.questions, qid);
    note = norm(note);
    if (!q || q.decision || !note) return null; // a deferral always says why
    q.cls = 'doesnt';
    q.owner = p;
    q.note = note;
    q.assumption = assumption || '';
    hist(s, { by: p, kind: 'doesnt', target: qid, nextTarget: q.blocks[0], text: `${p} marked ${qid} Doesn't block${assumption ? ` · ${q.blocks.join(', ')} assumes “${assumption}”` : ''}`, why: note, audience: R.uniq([q.raisedBy, ...q.blocks.map((b) => R.taskOf(s, b)?.proposedOwner)]).filter((x) => x && x !== p) });
    return qid;
  },

  riskDoesntBlock(s, p, riskId, note) {
    const r = R.byId(R.risks(s), riskId);
    note = norm(note);
    if (!r || !note) return null;
    s.riskNotes.push({ risk: riskId, owner: p, note, at: s.now, title: r?.title || riskId });
    hist(s, { by: p, kind: 'doesnt', target: riskId, text: `${p} marked “${r?.title || riskId}” Doesn't block`, why: note, audience: [s.epic.owner].filter((x) => x !== p) });
    return riskId;
  },

  agreeContract(s, p, taskId) {
    const t = R.taskOf(s, taskId);
    t.contract.signed[p] = t.contract.version;
    syncContractAgreed(s, t);
    hist(s, { by: p, kind: 'agree', target: taskId, text: `${p} agreed the terms of ${taskId} v${t.contract.version}`, audience: [t.proposedOwner].filter((x) => x && x !== p) });
    return taskId;
  },

  take(s, p, taskId) {
    const t = R.taskOf(s, taskId);
    t.owner = p;
    t.contract.signed[p] = t.contract.version;
    syncContractAgreed(s, t);
    hist(s, { by: p, kind: 'take', target: taskId, text: `${p} took ${taskId}`, audience: R.requiredSigners(s, t).filter((x) => x !== p) });
    return taskId;
  },

  agreeTake(s, p, taskId) {
    const t = R.taskOf(s, taskId);
    t.contract.signed[p] = t.contract.version;
    t.owner = p;
    syncContractAgreed(s, t);
    hist(s, { by: p, kind: 'take', target: taskId, text: `${p} agreed and took ${taskId}`, audience: [s.epic.owner].filter((x) => x !== p) });
    return taskId;
  },

  assign(s, p, taskId, to) {
    const t = R.taskOf(s, taskId);
    t.proposedOwner = to;
    hist(s, { by: p, kind: 'assign', target: taskId, text: `${p} proposed ${to} as the owner of ${taskId}`, audience: [to, s.epic.signers.engineering].filter((x) => x !== p) });
    return taskId;
  },

  /** Scripted chat: files become Sources; "Add …" on an agreed Part drafts a task; Empty drafts the plan only when asked. */
  chat(s, p, about, text) {
    text = norm(text);
    if (!text) return null;
    const thread = (s.chat[about] ||= []);
    thread.push({ by: p, text, at: s.now });
    let reply;
    if (about === 'plan' && !R.texts(s).length) {
      if (/\bdraft\b/i.test(text)) {
        ev.agentDraftsPlan(s);
        reply = 'Scripted example: drafted the plan from the sample notes (direction, scope, three Parts) and linked them under Sources. Nothing is agreed until You and Theo agree.';
      } else reply = 'There is no plan yet. Ask me to draft one from the notes; attach files first and they become its Sources.';
    } else if (about === 'plan' && /^add\b/i.test(text)) {
      reply = addTask(s, p, text);
    } else {
      reply = R.chatReply(s, about, text, p);
    }
    thread.push({ by: AGENT, text: reply, at: s.now });
    return about;
  },

  attach(s, p, about, fileName) {
    const id = `file-${s.sources.length + 1}`;
    s.sources.push({ id, title: fileName, type: 'Attachment', by: p, path: fileName, facts: 'Not read yet.', unverified: 'Everything in it, until someone reads it.' });
    (s.chat[about] ||= []).push({ by: p, text: `Attached ${fileName}`, at: s.now }, { by: AGENT, text: `Added ${fileName} to Sources. I'll keep its facts, recommendation and unverified points apart.`, at: s.now });
    hist(s, { by: p, kind: 'source', target: id, text: `${p} added ${fileName} to Sources`, audience: [] });
    return about;
  },
};

// ---------------------------------------------------------------- scripted edits (demo menu)
export const SCRIPT_EDITS = {
  'C1.1': { wording: (t) => t.replace('all 15 reachable', 'all 15 are reachable'), material: (t) => t.replace(/15/g, '20') },
  'C1.2': { wording: (t) => t.replace('behind questions', 'behind open questions'), material: (t) => `${t} or task reviews` },
  'C2.1': { wording: (t) => t.replace('on a phone', 'on phones'), material: (t) => t.replace('opens where it lives', 'opens where it lives in one step') },
  'C3.1': { wording: (t) => (t.startsWith('The ') ? t : `The ${t[0].toLowerCase()}${t.slice(1)}`), material: (t) => `${t}, for 2 roles` },
};
export function scriptedText(s, id, mode) {
  const c = R.byId(s.criteria, id);
  const fn = SCRIPT_EDITS[id]?.[mode];
  const next = fn ? fn(c.text) : c.text;
  return next === c.text ? `${c.text}${mode === 'wording' ? '.' : ' (revised)'}` : next;
}
export const CONTRACT_EDITS = {
  'OR-2': { doneWhen: 'For you lists all 15 fixture actions, grouped, and the preview shows the first three', why: 'D07 needs the preview checked too' },
  'OR-5': { doneWhen: 'An invite from the list reaches the missing approver, who sees the request on first open', usersAffected: true, why: 'The invited person now sees something new' },
};

// ---------------------------------------------------------------- simulation (for "Next: …" previews)
/** Apply one ready action to a copy of the state, the way its person would. */
export function applyAction(s, a, opt) {
  switch (a.kind) {
    case 'decide': return ev.decide(s, a.person, a.target, opt);
    case 'stillok': return ev.stillOk(s, a.person, a.target);
    case 'agree-plan': return ev.agreePlan(s, a.person);
    case 'agree': return ev.agreeContract(s, a.person, a.target);
    case 'agree-take': return ev.agreeTake(s, a.person, a.target);
    case 'take': return ev.take(s, a.person, a.target);
    default: return null;
  }
}
/** "Theo gives Still OK on C3, then Theo can agree & take OR-4": up to two steps after an action. */
export function nextSteps(s, a, opt, steps = 2) {
  let cur = structuredClone(s);
  let act = a;
  const out = [];
  for (let i = 0; i < steps && act; i++) {
    const before = new Set(R.actions(cur).map((x) => x.id));
    if (applyAction(cur, act, i === 0 ? opt : undefined) == null) break;
    const fresh = R.actions(cur).filter((x) => !before.has(x.id) && x.kind !== 'risk');
    if (!fresh.length) break;
    out.push(R.sentence(cur, fresh));
    act = fresh.find((x) => ['stillok', 'agree-plan', 'agree', 'agree-take', 'take'].includes(x.kind));
  }
  return out;
}

// ---------------------------------------------------------------- UI store
const RECEIPT_VERB = {
  decide: 'Decided', stillok: 'Still OK given', 'agree-plan': 'Agreed', agree: 'Agreed', 'agree-take': 'Agreed & taken',
  take: 'Taken', assign: 'Assigned', doesnt: "Marked Doesn't block", risk: "Marked Doesn't block", suggest: 'Suggested', reopen: 'Reopened', reopenPart: 'Reopened',
};

export function createStore(init = {}) {
  let s = scenario(init.scenario || 'delivery');
  if (init.viewer && VIEWERS.includes(init.viewer)) s.viewer = init.viewer;
  const ui = {
    tab: init.tab || (s.scenario === 'empty' ? 'plan' : 'for-you'),
    sheet: init.sheet || null,
    sheetStack: [],
    banner: null,
    sel: null,
    expanded: undefined,
    receipts: [],
    choice: {},
    demoOpen: false,
    editing: null,
    suggest: null,
    reopenPick: false,
    progressOpen: {},
    planOpen: {},
    focusKey: null,
    announce: '',
    sinceOpen: false,
  };
  const subs = new Set();
  const notify = () => subs.forEach((f) => f());

  function load(name, viewer) {
    s = scenario(name);
    if (viewer) s.viewer = viewer;
    Object.assign(ui, { tab: name === 'empty' ? 'plan' : 'for-you', sheet: null, sheetStack: [], banner: null, sel: null, expanded: undefined, receipts: [], choice: {}, editing: null, suggest: null, reopenPick: false, progressOpen: {}, planOpen: {}, sinceOpen: false });
    ui.announce = `Scenario: ${SCENARIOS[name]}. For you ${R.count(s, s.viewer)}.`;
    notify();
  }

  /** Perform a §3 action as the viewer, then leave a receipt where the row was. */
  function perform(kind, args = {}) {
    const p = s.viewer;
    const beforeReady = new Set(R.actions(s).map((a) => a.id));
    const settledBefore = s.questions.filter((q) => R.isSettled(s, q)).map((q) => q.id);
    const list = R.needsYou(s, p);
    const idx = Math.max(0, list.findIndex((a) => a.id === args.actionId));
    let target = null;
    switch (kind) {
      case 'decide': target = ev.decide(s, p, args.q, args.option); break;
      case 'stillok': target = ev.stillOk(s, p, args.target); break;
      case 'agree-plan': target = ev.agreePlan(s, p); break;
      case 'agree': target = ev.agreeContract(s, p, args.target); break;
      case 'agree-take': target = ev.agreeTake(s, p, args.target); break;
      case 'take': target = ev.take(s, p, args.target); break;
      case 'assign': target = ev.assign(s, p, args.target, args.to); break;
      case 'doesnt': target = ev.doesntBlock(s, p, args.q, args.note, args.assumption); break;
      case 'risk': target = ev.riskDoesntBlock(s, p, args.target, args.note); break;
      case 'suggest': target = ev.suggestChange(s, p, args.part, args); break;
      case 'reopen': target = ev.reopen(s, p, args.seq); break;
      case 'reopenPart': target = ev.reopenPart(s, p, args.part); break;
      default: return;
    }
    if (target == null) return false;
    const acts = R.allActions(s);
    const fresh = acts.filter((a) => a.ready && !beforeReady.has(a.id));
    const q = R.byId(s.questions, args.q);
    const watch = R.uniq([target, args.target, args.q, args.part, ...(q ? q.blocks : [])].filter(Boolean));
    const sameTarget = acts.filter((a) => a.ready && watch.includes(a.target));
    const nextActs = fresh.length ? fresh : sameTarget;
    const settled = R.settledLines(s, s.questions.filter((x) => !settledBefore.includes(x.id) && R.isSettled(s, x)));
    // facts, fixed now; who acts next is derived each time the receipt is shown (R.receiptText)
    const done = [kind === 'assign' ? `Assigned ${args.target} to ${args.to}` : RECEIPT_VERB[kind], ...settled].filter(Boolean).join(' · ');
    const key = `receipt-${s.seq}`;
    const where = args.where || (ui.sheet ? 'sheet' : ui.tab);
    const r = { viewer: p, key, idx, seq: s.seq, done, nextIds: nextActs.map((a) => a.id), watch, at: s.now, target: args.target || args.q || args.part || target, kind, where };
    ui.receipts.push(r);
    const text = R.receiptText(s, r, p, acts);
    ui.sel = key;
    // acting outside For you shows the receipt where you are, and focus lands on it (Neon 4)
    ui.banner = where === 'for-you' ? null : key;
    ui.focusKey = key;
    ui.choice = {};
    ui.editing = null;
    ui.suggest = null;
    ui.reopenPick = false;
    ui.announce = `${text}. For you ${R.count(s, p)}.`;
    notify();
    return true;
  }

  function script(name, arg) {
    const p = s.viewer;
    let r = null;
    let msg = '';
    switch (name) {
      case 'agentDraftsPlan': r = ev.agentDraftsPlan(s); msg = "Theo's agent drafted the plan"; if (r) ui.tab = 'plan'; break;
      case 'addQuestionsForYou': r = ev.addQuestionsForYou(s); msg = 'Lena added 3 questions for You'; break;
      case 'rcRerunPasses': r = ev.rcRerunPasses(s); msg = 'rc.1 re-run passed staging'; break;
      case 'leaveAndReturn': r = ev.leaveAndReturn(s, p); msg = `${p} left and came back`; ui.receipts = ui.receipts.filter((x) => x.viewer !== p); break;
      case 'editCriterion': r = ev.editCriterion(s, p, arg.id, scriptedText(s, arg.id, arg.mode), arg.mode === 'wording'); msg = `${p} edited ${arg.id}${arg.mode === 'wording' ? ' (wording only)' : ''}`; break;
      case 'editDirection': r = ev.editDirection(s, p); msg = `${p} edited the direction`; break;
      case 'editContract': r = ev.editContract(s, AGENT, arg, CONTRACT_EDITS[arg]); msg = `Theo's agent changed the terms of ${arg}`; break;
      default: break;
    }
    if (r == null) return;
    ui.announce = `${msg}. For you ${R.count(s, p)}.`;
    notify();
  }

  return {
    get state() { return s; },
    get ui() { return ui; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    load,
    perform,
    script,
    setViewer(v) {
      if (!VIEWERS.includes(v)) return;
      s.viewer = v;
      ui.sel = null; ui.expanded = undefined; ui.choice = {}; ui.editing = null; ui.suggest = null; ui.reopenPick = false; ui.banner = null;
      ui.announce = `Viewing as ${v}. For you ${R.count(s, v)}.`;
      notify();
    },
    setUi(patch, quiet) { Object.assign(ui, patch); if (!quiet) notify(); },
    /** Save an edit. A refused edit stays open with its reason; identical text saves nothing. */
    edit(kind, id, text, wordingOnly) {
      const p = s.viewer;
      const refusal = R.editRefusal(s, kind, id, kind === 'contract' ? text.doneWhen : text);
      if (refusal) {
        ui.editing = { ...ui.editing, kind, id, text: kind === 'contract' ? text.doneWhen : text, usersAffected: text.usersAffected, wordingOnly, error: refusal };
        ui.focusKey = 'edit-text';
        ui.announce = refusal;
        notify();
        return false;
      }
      let r = null;
      if (kind === 'criterion') r = ev.editCriterion(s, p, id, text, wordingOnly);
      if (kind === 'direction') r = ev.editDirection(s, p, text, wordingOnly);
      if (kind === 'contract') r = ev.editContract(s, p, id, { doneWhen: text.doneWhen, usersAffected: text.usersAffected });
      ui.editing = null;
      ui.focusKey = `edit-${kind}-${id}`;
      ui.announce = r == null ? 'No change: the text is the same, so nothing was versioned' : `Saved${wordingOnly ? ' as wording only' : ''}. For you ${R.count(s, p)}.`;
      notify();
      return r != null;
    },
    /** Include or remove a suggested prerequisite (Engineering, inside contract review). */
    settleAfter(taskId, pred, include) {
      const r = ev.settleAfter(s, s.viewer, taskId, pred, include);
      if (r == null) return;
      ui.focusKey = `contract-${taskId}`;
      ui.announce = `${include ? 'Included' : 'Removed'} “${taskId} after ${pred}”. For you ${R.count(s, s.viewer)}.`;
      notify();
    },
    chat(about, text, where = '') { if (ev.chat(s, s.viewer, about, text) == null) return; ui.announce = 'Agent replied'; ui.focusKey = `chat-${where}${about}`; notify(); },
    attach(about, name, where = '') { ev.attach(s, s.viewer, about, name); ui.announce = `${name} added to Sources`; ui.focusKey = `chat-${where}${about}`; notify(); },
  };
}
