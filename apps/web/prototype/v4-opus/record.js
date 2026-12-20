// v4-opus · record.js
// The one record. It is an append-only list of events; the state is a replay of that list, and every
// picture and sentence on screen is a pure function of the state. Nothing on screen has its own copy:
// the map stores no positions, the Story stores no sentences, the Agree list stores no queue.
// Scenario: Agent Board planning its own next Epic (parallel/CASE.md, v3/store.js). Items marked
// `illustrative` are invented for this prototype (Ari, the older-boards finding, the org search hits).

export const AGENTS = ["Theo's agent", "Kai's agent"];
export const PEOPLE = [
  { id: 'You', role: 'Product lead · Epic owner', area: 'product' },
  { id: 'Theo', role: 'Engineering', area: 'engineering' },
  { id: 'Kai', role: 'Engineering', area: 'engineering' },
  { id: 'Ines', role: 'Product design', area: 'product' },
  { id: 'Lena', role: 'QA and release', area: 'quality' },
  { id: 'Ari', role: 'Engineering · joins 19 Dec', area: 'engineering', newcomer: true, illustrative: true },
];
export const AREAS = {
  product: { label: 'Product', checks: 'what people get and why' },
  engineering: { label: 'Engineering', checks: 'how it works and what it costs' },
  quality: { label: 'Quality', checks: 'how we will know it worked' },
};
export const STATUS = {
  known: { label: 'Known', hint: 'Backed by a source a person checked' },
  assumed: { label: 'Assumed', hint: 'Taken as true without proof; a named person owns it' },
  proposed: { label: 'Proposed', hint: 'Drafted, but nobody has checked or chosen it yet' },
  decided: { label: 'Decided', hint: 'Chosen by a named person' },
  unclear: { label: 'Unclear', hint: 'Open: needs deciding, assuming or deferring' },
};
export const isPerson = (who) => PEOPLE.some((p) => p.id === who);
export const person = (id) => PEOPLE.find((p) => p.id === id);
export const EPIC = {
  title: 'Planning pipeline',
  increment: 'For you: find and act on every pending item',
  owner: 'You',
};

// ------------------------------------------------------------------ events of the scenario
const ev = (at, by, type, data = {}) => ({ at, by, type, ...data });
const SRC = {
  rehearsal: { kind: 'note', title: 'Rehearsal note · 17 Dec', origin: 'Chat · #planning, 17 Dec 16:20', excerpt: 'Walkthrough on an 11-task Epic: Engineering saw 3 of 15 grouped actions. At 40% zoom the map controls covered cards.' },
  roadmap: { kind: 'doc', title: 'Handoff pilot · Implementation roadmap', origin: 'docs/plan/implementation-roadmap.md', excerpt: 'An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state.' },
  product: { kind: 'doc', title: 'Who Agent Board is for', origin: 'apps/web/PRODUCT.md · Users', excerpt: 'A small, trusted team of 2 to 6 people… async across time zones; some have only minutes between other work.' },
  notif: { kind: 'decision', title: 'Notifications Epic · D02 “No email or push in v2”', origin: 'Org knowledge · Notifications Epic (Oct)', excerpt: 'Email and push stay out of v2; attention lives on the board.', org: true, illustrative: true },
  board: { kind: 'screen', title: 'Epic board · For you 3', origin: 'docs/demo/v2-01-epic-board.png', excerpt: 'The badge reads For you 3 and Needs you lists three rows. Nothing on screen says whether more items, such as a plan approval, are waiting.', image: '../captures/ab-epic-board.png' },
  finding: { kind: 'code', title: 'Where the preview hides items · Agent finding', origin: 'packages/model/src/v2/rules/needs-you.ts @37a00c8', excerpt: 'Code facts: needsYou returns at most three items (max ?? 3, line 58); EpicBoard passes needs.length as the badge count (line 138). Questions are grouped per task. Unverified: what Product means by “one action”.' },
  oldboards: { kind: 'code', title: 'Older boards keep a stored count · Agent finding', origin: 'packages/model/src/v2/board-cache.ts (illustrative)', excerpt: 'Boards saved before the update store a per-task count. On first open they show the old number until someone refreshes.', illustrative: true },
};
const src = (id, extra = {}) => ({ id, ...SRC[id], ...extra });

const FACTS = {
  N1: { kind: 'fact', text: 'The For-you badge reads 3, and Needs you lists three rows.', sources: ['board'], keys: ['badge', 'three'] },
  N2: { kind: 'fact', text: 'Nothing on screen says whether more items, such as a plan approval, are waiting.', sources: ['board', 'roadmap'], keys: ['hidden', 'approval', 'miss'] },
  N3: { kind: 'fact', text: 'needsYou stops at three items, and the badge counts that short list, so it can never pass 3.', sources: ['finding'], keys: ['three', 'cap', 'not just'] },
  N4: { kind: 'fact', text: 'Questions are grouped per task, so one row can hold several actions.', sources: ['finding'], keys: ['grouped', 'row'] },
  W1: { kind: 'who', text: 'Product people and engineers, 2 to 6 per board, who open an Epic between other work.', sources: ['product'], keys: ['teammate', 'team', 'people'] },
  Y1: { kind: 'why', text: 'In the 17 Dec rehearsal, Engineering saw 3 of 15 actions. The handoff pilot cannot start while people miss what needs them.', sources: ['rehearsal', 'roadmap'], data: { seen: 3, total: 15 }, keys: ['rehearsal', 'pilot', '15'] },
};

const PARTS = [
  { id: 'C1', kind: 'part', text: 'See everything that needs you', keys: ['every', 'all', 'everything', 'not just'] },
  { id: 'C2', kind: 'part', text: 'Act on an item where it lives', keys: ['opens', 'open it', 'where it lives'] },
  { id: 'C3', kind: 'part', text: 'Trust the number', keys: ['badge', 'count', 'number'] },
];
const SCOPE = [
  { id: 'S1', kind: 'scope', part: 'C1', in: true, text: 'The full list' },
  { id: 'S2', kind: 'scope', part: 'C2', in: true, text: 'Open at the object' },
  { id: 'S3', kind: 'scope', part: 'C2', in: true, text: 'Invite a missing approver' },
  { id: 'S4', kind: 'scope', part: 'C3', in: true, text: 'Badge unit' },
  { id: 'S5', kind: 'scope', part: 'C3', in: true, text: 'Second-role check' },
  { id: 'O1', kind: 'scope', in: false, text: 'Email or push', sources: ['notif'] },
  { id: 'O2', kind: 'scope', in: false, text: 'Read / unread state', why: 'D08' },
  { id: 'O3', kind: 'scope', in: false, text: 'Roles and permissions (M3)' },
];
const DECISIONS = [
  { id: 'D07', kind: 'decision', part: 'C1', text: 'One rule derives the list and the preview', why: 'needsYou returns every item; the landing preview shows its first three.', rejected: [{ text: 'A separate inbox query', why: 'the two rules drift apart' }, { text: 'Raise the cap to 10', why: 'it still hides items' }], cost: 'low', deciders: ['Theo', 'You'] },
  { id: 'D09', kind: 'decision', part: 'C1', text: 'The badge opens the full list', why: 'A badge that jumps to the first item hides the rest.', rejected: [{ text: 'Jump to the first item (v2.6.0)', why: 'the other items stay invisible' }], cost: 'low', deciders: ['Ines', 'Kai'] },
  { id: 'D08', kind: 'decision', part: 'C2', text: 'Reading an item leaves it outstanding', why: 'An item stays in For you until someone acts on it.', rejected: [{ text: 'Clear an item when it is opened (“mark as read”)', why: 'people open things to look, not to act' }], cost: 'high', costWhy: 'People learn the behaviour; changing it later breaks their habit.', deciders: ['You'] },
];
const CRITERIA = [
  { id: 'C1.1', kind: 'criterion', part: 'C1', text: 'With 15 actions waiting, all 15 are reachable from For you.', areas: ['product', 'engineering'],
    case: { q: '15 actions are waiting for you; one is a plan approval. How many can you reach from For you?', options: [{ id: '3', label: '3' }, { id: '15', label: 'All 15' }, { id: 'approval', label: 'Only the plan approval' }] } },
  { id: 'C1.2', kind: 'criterion', part: 'C1', text: 'A plan approval is never hidden behind questions.', areas: ['product', 'quality'],
    case: { q: 'You have 11 open questions and 1 plan approval. Where is the approval?', options: [{ id: 'after', label: 'After the questions' }, { id: 'top', label: 'In its own group, first' }, { id: 'full', label: 'Only in the full list' }] } },
  { id: 'C2.1', kind: 'criterion', part: 'C2', text: 'Each item opens where it lives, by keyboard.', areas: ['product', 'engineering'],
    case: { q: 'You press Enter on a question about OR-4 in For you. Where do you land?', options: [{ id: 'list', label: 'Still in the list' }, { id: 'object', label: 'On the question, inside OR-4' }, { id: 'board', label: 'Top of the board' }] } },
  { id: 'C3.1', kind: 'criterion', part: 'C3', text: 'The badge equals the list total, in the agreed unit.', areas: ['product', 'engineering'],
    case: { q: 'A task has 3 open questions for you. What does it add to your badge?', options: [{ id: '1', label: 'Adds 1' }, { id: '3', label: 'Adds 3' }] } },
];

export function seedEvents() {
  return [
    // --- Idea · 17 Dec: three people jot thoughts in Scratch. Nothing is shared yet.
    ev('17 Dec 16:30', 'You', 'note', { id: 'n1', text: 'Rehearsal today: Engineering saw 3 of 15 actions. People miss what needs them.' }),
    ev('17 Dec 16:34', 'Theo', 'note', { id: 'n2', text: 'Badge says 3. Three rows, three tasks or three actions?' }),
    ev('17 Dec 16:40', 'Ines', 'note', { id: 'n3', text: 'Should the preview say “+12 more”?' }),
    ev('17 Dec 16:40', 'You', 'scene', { scene: 'idea' }),
    // --- Gather · 17 Dec: search what exists first, then bring the rest.
    ev('17 Dec 17:00', "Theo's agent", 'search', { query: 'For you · needs you · badge count', hits: [src('roadmap'), src('product'), src('notif')], skipped: [{ title: 'Inbox spike (2025)', why: 'superseded by the v2 board' }] }),
    ev('17 Dec 17:05', 'You', 'source', { source: src('rehearsal'), fromNote: 'n1' }),
    ev('17 Dec 17:20', 'Theo', 'source', { source: src('board') }),
    ev('17 Dec 17:45', "Theo's agent", 'source', { source: src('finding') }),
    ev('17 Dec 17:50', "Theo's agent", 'extract', { items: Object.entries(FACTS).map(([id, f]) => ({ id, ...f })) }),
    ev('17 Dec 17:55', 'You', 'check', { source: 'board' }),
    ev('17 Dec 17:58', 'Theo', 'check', { source: 'finding' }),
    ev('17 Dec 18:00', 'Theo', 'check', { source: 'rehearsal' }),
    ev('17 Dec 18:00', 'Ines', 'check', { source: 'product' }),
    ev('17 Dec 18:00', 'You', 'scene', { scene: 'gathered' }),
    // --- Understand · 18 Dec morning: the agent drafts the Story; people choose and own it.
    ev('18 Dec 09:00', "Theo's agent", 'item', { item: { id: 'K1', kind: 'kind', text: 'A repair: For you already exists, but it hides items.', size: 'Small · one week', keys: ['repair', 'fix'] } }),
    ev('18 Dec 09:00', "Theo's agent", 'item', { item: { id: 'G1', kind: 'goal', text: 'A teammate who opens the Epic finds and acts on every item that needs them, without help.', data: { seen: 15, total: 15 }, keys: ['every', 'without help', 'all'] } }),
    ev('18 Dec 09:05', 'Theo', 'item', { item: { id: 'A1', kind: 'assumption', text: 'Older boards load unchanged.', owner: 'Theo' } }),
    ev('18 Dec 09:05', 'You', 'item', { item: { id: 'A2', kind: 'assumption', text: 'The team is trusted until roles arrive in M3.', owner: 'You' } }),
    ev('18 Dec 09:20', 'You', 'accept', { ids: ['K1', 'G1'] }),
    ev('18 Dec 09:25', 'You', 'check', { source: 'roadmap' }),
    ev('18 Dec 09:30', 'You', 'scene', { scene: 'understood' }),
    // --- Shape · 18 Dec: the path, its forks, what is out, and how we will know.
    ev('18 Dec 10:00', "Theo's agent", 'draft', { items: [...PARTS, ...SCOPE, ...CRITERIA] }),
    ev('18 Dec 10:10', 'Theo', 'decide', { items: DECISIONS }),
    ev('18 Dec 10:15', 'You', 'accept', { ids: [...PARTS, ...SCOPE, ...CRITERIA].map((x) => x.id) }),
    ev('18 Dec 10:16', 'You', 'check', { source: 'notif' }),
    ev('18 Dec 10:20', 'Theo', 'link-note', { note: 'n2', item: 'C3.1' }),
    ev('18 Dec 10:30', "Theo's agent", 'raise', { q: { id: 'U13', on: 'A1', part: 'C3', criteria: ['C3.1'], blocks: true, owner: 'Theo', origin: 'nosource', text: 'Nothing shows that older boards load unchanged. Check it, or keep it as an assumption?', why: 'C3.1 fails on any board that loads differently.' } }),
    ev('18 Dec 10:35', 'Ines', 'raise', { q: { id: 'U10', on: 'C1', part: 'C1', blocks: false, owner: 'You', origin: 'asked', fromNote: 'n3', text: 'Should the landing preview say how many items it hides (“+12 more”)?', why: 'Nicer, but the full list already shows everything.' } }),
    ev('18 Dec 10:40', 'You', 'try', { c: 'C1.1', choice: '15' }),
    ev('18 Dec 10:41', 'Theo', 'try', { c: 'C1.1', choice: '15' }),
    ev('18 Dec 10:42', 'You', 'try', { c: 'C3.1', choice: '3' }),
    ev('18 Dec 10:44', 'Theo', 'try', { c: 'C3.1', choice: '1' }), // the answers differ → the reducer surfaces U12
    ev('18 Dec 10:45', "Theo's agent", 'recommend', { q: 'U12', option: '3', why: 'Questions are grouped per task (finding). Counting rows would hide 2 of 3 actions.' }),
    ev('18 Dec 10:50', 'Ines', 'try', { c: 'C2.1', choice: 'object' }),
    ev('18 Dec 10:52', 'Kai', 'try', { c: 'C2.1', choice: 'object' }),
    ev('18 Dec 10:55', 'Lena', 'try', { c: 'C1.2', choice: 'top' }),
    ev('18 Dec 11:00', 'You', 'scene', { scene: 'shaped' }),
    // --- Agree · 18 Dec: settle what is unclear; each area applies the plan to its cases.
    ev('18 Dec 11:10', 'You', 'settle', { q: 'U12', how: 'decided', option: '3', decision: { id: 'D10', part: 'C3', text: 'The badge counts each action once', why: 'A task with 3 open questions adds 3.', rejected: [{ text: 'Each row once', why: 'a task with 3 questions would add 1 and hide 2 actions' }], cost: 'low' } }),
    ev('18 Dec 11:15', 'Theo', 'try', { c: 'C3.1', choice: '3' }),
    ev('18 Dec 11:20', 'Theo', 'settle', { q: 'U13', how: 'assumed', text: 'Keep it: older boards load unchanged. Theo checks it when OR-1 runs on a saved board.' }),
    ev('18 Dec 11:25', 'You', 'settle', { q: 'U10', how: 'deferred', text: 'Revisit after the handoff pilot.' }),
    ev('18 Dec 11:30', 'You', 'try', { c: 'C1.2', choice: 'top' }),
    ev('18 Dec 11:40', 'You', 'agree', {}),
    ev('18 Dec 11:40', 'You', 'scene', { scene: 'agreed' }),
  ];
}

export const SCENES = [
  { id: 'idea', label: 'Idea', at: '17 Dec 16:40' },
  { id: 'gathered', label: 'Gathered', at: '17 Dec 18:00' },
  { id: 'understood', label: 'Understood', at: '18 Dec 09:30' },
  { id: 'shaped', label: 'Shaped', at: '18 Dec 11:00' },
  { id: 'agreed', label: 'Agreed v1', at: '18 Dec 11:40' },
];
export function sceneEvents(id) {
  const all = seedEvents();
  const i = all.findIndex((e) => e.type === 'scene' && e.scene === id);
  return all.slice(0, i + 1);
}

// Scripted demos. Each step names what the viewer sees and the events it appends (none = just look).
export const DEMOS = {
  newcomer: {
    label: 'A newcomer joins',
    from: 'agreed',
    steps: [
      { caption: 'Ari joins on 19 Dec and lands on Understand: one Story, one picture. Hover a sentence to see where it sits on the map.', ui: { viewer: 'Ari', lens: 'understand' }, events: [ev('19 Dec 09:00', 'Ari', 'join', {})] },
      { caption: 'Ari applies the plan to a case instead of signing it. Answers are blind: Ari sees what others said only after answering.', ui: { viewer: 'Ari', lens: 'understand', focus: 'try' }, events: [ev('19 Dec 09:06', 'Ari', 'try', { c: 'C3.1', choice: '3' })] },
      { caption: 'Ari tries a case the plan does not cover. Nothing in the record answers it, so it becomes fog, beside the path: it does not block the agreed plan.', ui: { viewer: 'Ari', lens: 'agree' }, events: [ev('19 Dec 09:10', 'Ari', 'raise', { q: { id: 'U14', on: 'D08', part: 'C2', blocks: false, owner: 'You', origin: 'newcomer', text: 'If I dismiss an item, does it leave For you?', why: 'Closest in the plan is D08 (reading leaves it outstanding). Dismissing is not covered.' } })] },
      { caption: 'Ari explains it back in one sentence. The map lights up what the sentence covers and what it misses, so You can see what the Story taught.', ui: { viewer: 'Ari', lens: 'understand', focus: 'explain' }, events: [ev('19 Dec 09:12', 'Ari', 'explain', { text: 'For you has to show every action that needs you, not just three, and the badge counts each action once.' })] },
      { caption: 'You settles U14 with a working assumption and a named owner. The plan stays Agreed v1: nothing that matters for the next commitment changed.', ui: { viewer: 'You', lens: 'agree' }, events: [ev('19 Dec 09:30', 'You', 'settle', { q: 'U14', how: 'assumed', text: 'Dismissed items stay until someone acts on them. You re-checks when OR-6 starts.' })] },
    ],
  },
  change: {
    label: 'A change arrives',
    from: 'agreed',
    steps: [
      { caption: 'Kai’s agent finds that older boards keep a stored count. Kai checks it. A new known fact enters Today.', ui: { viewer: 'Theo', lens: 'gather' }, events: [ev('19 Dec 10:00', "Kai's agent", 'source', { source: src('oldboards') }), ev('19 Dec 10:02', 'Kai', 'check', { source: 'oldboards' }), ev('19 Dec 10:02', "Kai's agent", 'extract', { items: [{ id: 'N6', kind: 'fact', text: 'Boards saved before the update show the old count until someone refreshes.', sources: ['oldboards'], keys: ['older'] }] })] },
      { caption: 'The fact contradicts the assumption A1. Fog appears on C3 only. C1 and C2 stay agreed; the plan says what to re-check, not “start again”.', ui: { viewer: 'Theo', lens: 'agree' }, events: [ev('19 Dec 10:05', "Kai's agent", 'raise', { q: { id: 'U15', on: 'A1', part: 'C3', criteria: ['C3.1'], blocks: true, owner: 'Theo', origin: 'contradiction', text: 'N6 contradicts “Older boards load unchanged”. What do we do about the old count?', why: 'C3.1 fails on every older board until a refresh.', options: [{ id: 'recount', label: 'Recount on load' }, { id: 'keep', label: 'Accept the old count until refresh' }] } }), ev('19 Dec 10:06', "Kai's agent", 'recommend', { q: 'U15', option: 'recount', why: 'Cheap (one pass on load) and keeps C3.1 true everywhere.' })] },
      { caption: 'Theo decides. The fog turns into a fork on the path (D11), A1 is retired with a reason, and C3.1 is marked for re-checking because its meaning moved.', ui: { viewer: 'Theo', lens: 'agree' }, events: [ev('19 Dec 10:20', 'Theo', 'settle', { q: 'U15', how: 'decided', option: 'recount', retire: [{ id: 'A1', why: 'Contradicted by N6; replaced by D11' }], decision: { id: 'D11', part: 'C3', text: 'Recount the badge when an older board loads', why: 'Keeps C3.1 true on every board.', rejected: [{ text: 'Accept the old count until refresh', why: 'C3.1 would fail on older boards' }], cost: 'low' } })] },
      { caption: 'Only Product re-applies C3.1 (Theo applied it by deciding). Nobody re-reads C1 or C2.', ui: { viewer: 'You', lens: 'agree' }, events: [ev('19 Dec 10:30', 'You', 'try', { c: 'C3.1', choice: '3' })] },
      { caption: 'You marks v2 agreed. The Story gains a “What changed” line, and v1 stays readable in the timeline: history is kept, not rewritten.', ui: { viewer: 'You', lens: 'understand' }, events: [ev('19 Dec 10:32', 'You', 'agree', {})] },
    ],
  },
};

// ------------------------------------------------------------------ reducer
function empty() {
  return { seq: 0, now: '', sources: [], items: [], notes: [], tries: [], searches: [], explains: [], agreed: [], joined: [], log: [] };
}
export const byId = (list, id) => list.find((x) => x.id === id);
const nextQ = (s) => `U${Math.max(10, ...s.items.filter((i) => i.kind === 'question').map((i) => Number(i.id.slice(1)))) + 1}`;

function addItem(s, e, raw, extra = {}) {
  if (byId(s.items, raw.id)) return byId(s.items, raw.id);
  const it = { sources: [], keys: [], ...structuredClone(raw), by: raw.by || e.by, at: e.at, seq: s.seq, changed: s.seq, ...extra };
  s.items.push(it);
  return it;
}
function touch(s, id) { const it = byId(s.items, id); if (it) it.changed = s.seq; }

export function apply(s, e) {
  s.seq += 1;
  s.now = e.at || s.now;
  s.log.push({ ...e, seq: s.seq });
  switch (e.type) {
    case 'note': s.notes.push({ id: e.id || `n${s.notes.length + 1}`, by: e.by, text: e.text, at: e.at, became: null }); break;
    case 'search':
      s.searches.push({ by: e.by, query: e.query, at: e.at, hits: e.hits.map((h) => h.id), skipped: e.skipped || [] });
      for (const h of e.hits) if (!byId(s.sources, h.id)) s.sources.push({ ...h, by: e.by, at: e.at, found: 'search', checked: null });
      break;
    case 'source': {
      if (!byId(s.sources, e.source.id)) s.sources.push({ ...e.source, by: e.by, at: e.at, found: 'brought', checked: null });
      if (e.fromNote) { const n = byId(s.notes, e.fromNote); if (n) n.became = e.source.id; }
      break;
    }
    case 'check': { const x = byId(s.sources, e.source); if (x) x.checked = { by: e.by, at: e.at }; break; }
    case 'extract': for (const it of e.items) addItem(s, e, it); break;
    case 'item': addItem(s, e, e.item); break;
    case 'draft': for (const it of e.items) addItem(s, e, it); break;
    case 'decide': for (const it of e.items) addItem(s, e, { ...it, deciders: it.deciders || [e.by] }); break;
    case 'accept': for (const id of e.ids) { const it = byId(s.items, id); if (it) it.acceptedBy = e.by; } break;
    case 'edit': { const it = byId(s.items, e.id); if (it) { it.text = e.text; it.changed = s.seq; it.editedBy = e.by; } break; }
    case 'scope': { const it = byId(s.items, e.id); if (it) { it.in = e.in; it.part = e.in ? e.part || it.part : it.part; it.changed = s.seq; it.movedBy = e.by; it.why = e.why || it.why; } break; }
    case 'cost': { const it = byId(s.items, e.id); if (it) { it.cost = e.cost; it.costWhy = e.why || it.costWhy; } break; }
    case 'link-note': { const n = byId(s.notes, e.note); if (n) n.became = e.item; break; }
    case 'turn': { // a Scratch note becomes a record item
      const n = byId(s.notes, e.note);
      const it = addItem(s, e, e.item);
      if (n) n.became = it.id;
      break;
    }
    case 'react': { // one-click reaction to an extracted statement
      const it = byId(s.items, e.id);
      if (!it) break;
      if (e.verdict === 'true') { for (const sid of it.sources) { const x = byId(s.sources, sid); if (x && !x.checked) x.checked = { by: e.by, at: e.at }; } }
      else addItem(s, e, { id: nextQ(s), kind: 'question', on: it.id, part: partOf(s, it), blocks: false, owner: ownerOf(it.sources.length ? byId(s.sources, it.sources[0])?.by : EPIC.owner), origin: e.verdict === 'false' ? 'disputed' : 'unsure', text: e.text || `${e.by} is not sure: “${it.text}”`, why: 'Raised from Gather.' });
      break;
    }
    case 'raise': {
      const q = addItem(s, e, { kind: 'question', options: [], ...e.q, raisedBy: e.by, id: e.q.id || nextQ(s) });
      if (q.fromNote) { const n = byId(s.notes, q.fromNote); if (n) n.became = q.id; }
      break;
    }
    case 'try': {
      s.tries.push({ c: e.c, by: e.by, choice: e.choice, seq: s.seq, at: e.at });
      const c = byId(s.items, e.c);
      const st = caseState(s, c);
      if (!c.case.answer && st.distinct.length > 1 && !s.items.some((q) => q.kind === 'question' && q.origin === 'mismatch' && q.criteria?.includes(c.id) && !q.settled)) {
        const who = st.valid.map((t) => t.by);
        addItem(s, { ...e, by: "Theo's agent" }, {
          id: s.items.some((i) => i.id === 'U12') ? nextQ(s) : 'U12', kind: 'question', on: c.id, part: c.part, criteria: [c.id], blocks: true,
          owner: EPIC.owner, origin: 'mismatch', raisedBy: "Theo's agent", text: `${listNames(who)} answered “${c.case.q}” differently.`,
          why: `${c.id} cannot be checked until one answer holds.`, options: c.case.options.map((o) => ({ ...o })),
        });
      }
      break;
    }
    case 'recommend': { const q = byId(s.items, e.q); if (q) q.recommended = { option: e.option, by: e.by, why: e.why }; break; }
    case 'block': { const q = byId(s.items, e.q); if (q) { q.blocks = e.blocks; q.blockSetBy = { by: e.by, why: e.why }; } break; }
    case 'settle': {
      const q = byId(s.items, e.q);
      if (!q || q.settled) break;
      q.settled = { how: e.how, by: e.by, at: e.at, seq: s.seq, option: e.option || null, text: e.text || '' };
      if (e.how === 'decided') {
        for (const cid of q.criteria || []) {
          const c = byId(s.items, cid);
          if (!c) continue;
          const prior = caseState(s, c).answer;
          if (q.origin === 'mismatch') c.case.answer = e.option;
          touch(s, cid); // its meaning moved: earlier tries no longer count
          const choice = c.case.answer || prior; // deciding is applying: the decider's answer counts
          if (choice) s.tries.push({ c: cid, by: e.by, choice, seq: s.seq, at: e.at, viaDecision: q.id });
        }
        if (e.decision) addItem(s, e, { kind: 'decision', deciders: [e.by], from: q.id, ...e.decision });
        for (const r of e.retire || []) { const it = byId(s.items, r.id); if (it) { it.retired = { by: e.by, why: r.why, at: e.at }; it.changed = s.seq; } }
      }
      if (e.how === 'assumed' && q.on) { const on = byId(s.items, q.on); if (on?.kind === 'assumption') { on.owner = e.by; on.checkWhen = e.text; } }
      break;
    }
    case 'explain': s.explains.push({ by: e.by, text: e.text, at: e.at, touches: touches(s, e.text) }); break;
    case 'join': s.joined.push({ by: e.by, at: e.at }); break;
    case 'agree': {
      const v = s.agreed.length + 1;
      s.agreed.push({ version: v, by: e.by, at: e.at, seq: s.seq, areas: areaSummary(s), snapshot: Object.fromEntries(s.items.filter((i) => i.kind !== 'question').map((i) => [i.id, i.text])) });
      break;
    }
    default: break;
  }
  return s;
}
export function replay(events) { const s = empty(); for (const e of events) apply(s, e); return s; }
/** Agents never own anything: an agent's item is owned by the person it works for. */
export const ownerOf = (by) => (isPerson(by) ? by : String(by || '').replace(/['’]s agent$/, '') || EPIC.owner);
const listNames = (xs) => [...new Set(xs)].join(xs.length > 2 ? ', ' : ' and ');

// ------------------------------------------------------------------ derived (pure reads)
export const items = (s, kind) => s.items.filter((i) => (!kind || i.kind === kind));
export const live = (s, kind) => items(s, kind).filter((i) => !i.retired);
export const parts = (s) => live(s, 'part');
export const checked = (s, sid) => !!byId(s.sources, sid)?.checked;

export function partOf(s, it) {
  if (!it) return null;
  if (it.kind === 'part') return it.id;
  if (it.part) return it.part;
  return null;
}
/** Where an item sits on the map: 'now', a Part id, 'then', or 'out'. A pure function of its kind and part. */
export function column(s, it) {
  if (!it) return 'now';
  if (it.kind === 'scope') return it.in ? it.part : 'out';
  if (it.kind === 'question') {
    if (it.settled?.how === 'deferred') return 'later';
    if (it.part && byId(s.items, it.part)) return it.part;
    return column(s, byId(s.items, it.on));
  }
  if (['fact', 'who', 'why', 'assumption', 'kind'].includes(it.kind)) return 'now';
  if (it.kind === 'goal') return 'then';
  return it.part || 'then';
}

export function status(s, it) {
  if (it.kind === 'question') return it.settled ? it.settled.how : 'unclear';
  if (it.retired) return 'retired';
  if (it.kind === 'assumption') return 'assumed';
  if (['fact', 'who', 'why'].includes(it.kind)) return it.sources.some((id) => checked(s, id)) ? 'known' : 'proposed';
  if (it.kind === 'decision') return 'decided';
  return it.acceptedBy || isPerson(it.by) ? 'decided' : 'proposed';
}

export const unclear = (s) => items(s, 'question').filter((q) => !q.settled);
export const blockers = (s) => unclear(s).filter((q) => q.blocks);
export const settled = (s) => items(s, 'question').filter((q) => q.settled);

/** A case is the plan applied to one concrete situation. Tries count only after the criterion last changed. */
export function caseState(s, c) {
  const latest = new Map();
  for (const t of s.tries) if (t.c === c.id && t.seq >= c.changed) latest.set(t.by, t);
  const valid = [...latest.values()];
  const distinct = [...new Set(valid.map((t) => t.choice))];
  const answer = c.case.answer || (distinct.length === 1 ? distinct[0] : null);
  const decided = !!c.case.answer;
  const areaOf = (p) => person(p)?.area;
  const covered = c.areas.filter((a) => valid.some((t) => areaOf(t.by) === a && t.choice === answer && !person(t.by)?.newcomer));
  const missing = c.areas.filter((a) => !covered.includes(a));
  let state = 'untried';
  if (!c.case.answer && distinct.length > 1) state = 'differs';
  else if (answer && !missing.length) state = 'clear';
  else if (valid.length) state = 'waiting';
  return { valid, distinct, answer, decided, covered, missing, state, label: c.case.options.find((o) => o.id === answer)?.label };
}
export const myTry = (s, c, p) => caseState(s, c).valid.find((t) => t.by === p) || null;

export function areaSummary(s) {
  const out = {};
  for (const a of Object.keys(AREAS)) {
    const cs = live(s, 'criterion').filter((c) => c.areas.includes(a));
    out[a] = { total: cs.length, clear: cs.filter((c) => caseState(s, c).covered.includes(a)).length };
  }
  return out;
}

const MATERIAL = ['goal', 'part', 'criterion', 'decision', 'scope', 'assumption'];
/** The plan's one state. Agreed means: nothing that blocks is unclear and every area has applied its cases. */
export function plan(s) {
  const ps = parts(s);
  const cs = live(s, 'criterion');
  const blk = blockers(s);
  const open = unclear(s);
  const cases = cs.map((c) => ({ c, st: caseState(s, c) }));
  const pending = cases.filter((x) => x.st.state !== 'clear');
  const last = s.agreed.at(-1) || null;
  const changed = last ? items(s).filter((i) => MATERIAL.includes(i.kind) && (i.seq > last.seq || i.changed > last.seq)) : [];
  const changedParts = [...new Set([...changed.map((i) => column(s, i)), ...blk.map((q) => column(s, q))].filter((x) => ps.some((p) => p.id === x)))];
  const ready = ps.length > 0 && !blk.length && !pending.length;
  let state;
  if (!ps.length) state = 'drafting';
  else if (last && !changed.length && !blk.length) state = 'agreed';
  else if (ready) state = 'ready';
  else state = last ? 'changed' : 'open';
  const version = last ? last.version : 0;
  return { state, version, last, blockers: blk, open, cases, pending, changed, changedParts, ready, nextVersion: version + 1 };
}

export function planLine(s) {
  const p = plan(s);
  if (p.state === 'drafting') return 'No path yet';
  if (p.state === 'agreed') return `Agreed v${p.version} · ${p.last.at}`;
  if (p.state === 'ready') return p.last ? `Clear again · only ${p.changedParts.join(', ') || 'one part'} changed` : 'Clear · ready to agree';
  const b = p.blockers.length;
  const w = p.pending.length;
  const bits = [];
  if (b) bits.push(`${b} unclear ${b === 1 ? 'thing blocks' : 'things block'}`);
  if (w) bits.push(`${w} ${w === 1 ? 'case' : 'cases'} to apply`);
  return (p.last ? `v${p.version} agreed · re-check ${p.changedParts.join(', ')}: ` : '') + bits.join(' · ');
}

/** Which parts of the record a sentence touches (keyword match stands in for the agent). */
export function touches(s, text) {
  const t = ` ${String(text).toLowerCase()} `;
  return s.items.filter((i) => !i.retired && i.kind !== 'question' && (i.keys || []).some((k) => t.includes(k.toLowerCase()))).map((i) => i.id);
}

/** Events that touched an item, for its history. */
export function historyOf(s, id) {
  return s.log.filter((e) => {
    if (e.id === id || e.q === id || e.c === id || e.source === id || e.item === id) return true;
    if (e.q && typeof e.q === 'object' && (e.q.id === id || e.q.on === id)) return true;
    if (e.ids?.includes(id) || e.items?.some((x) => x.id === id) || e.item?.id === id) return true;
    if (e.decision?.id === id || e.retire?.some((r) => r.id === id)) return true;
    return false;
  });
}

/** What changed since the last agreement, phrased once, from the log. */
export function changesSince(s, v) {
  const a = s.agreed.find((x) => x.version === v);
  if (!a) return [];
  return s.log.filter((e) => e.seq > a.seq && ['source', 'raise', 'settle', 'agree', 'edit', 'scope'].includes(e.type));
}
