import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { shortHash } from '../hash';
import { V2_MAPS, createEpicDoc, readEpic, schemaOf } from './maps';
import { approvalValid } from './rules/approval';
import {
  acceptSuggestion,
  addComponent,
  addLink,
  addMessage,
  addTask,
  addThread,
  addVersion,
  approve,
  clearApprovals,
  clearLease,
  confirmLink,
  markSeen,
  rejectLink,
  releaseClaimsOf,
  renameComponent,
  setClaim,
  setComponentBox,
  setCover,
  setCustomerVoice,
  setLease,
  setSummary,
  setTaskPlace,
  setTaskPlaces,
  setTaskSize,
  setTaskSizeAndPlaces,
  summaryHash,
  TASK_CARD_MAX_W,
  TASK_CARD_MIN_W,
  setThreadState,
  setThreadTo,
  setThreadType,
  useProposal,
} from './writes';

const brief = { title: 'Checkout', problem: 'Paying takes three pages.', goal: 'Pay on one screen.', limits: 'No new payment provider.', customerVoice: null };

function epicWithTask() {
  const doc = createEpicDoc(brief);
  const task = addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1 });
  return { doc, task };
}

/** Counts the Yjs transactions a write makes. */
function transactions(doc: Y.Doc, write: () => void): number {
  let n = 0;
  const on = () => n++;
  doc.on('afterTransaction', on);
  write();
  doc.off('afterTransaction', on);
  return n;
}

describe('createEpicDoc', () => {
  it('sets meta.schema to 2 and meta.id, and holds the brief', () => {
    const doc = createEpicDoc(brief, { id: 'epic-1' });
    expect(doc.getMap('meta').get('schema')).toBe(2);
    expect(schemaOf(doc)).toBe(2);
    const s = readEpic(doc);
    expect(s.meta).toEqual({ schema: 2, id: 'epic-1' });
    expect(s.epic).toEqual({ id: 'epic-1', ...brief });
    expect(Object.keys(s)).toEqual(expect.arrayContaining([...V2_MAPS]));
  });

  it('a v1 board has no schema', () => {
    expect(schemaOf(new Y.Doc())).toBeNull();
  });
});

describe('addVersion', () => {
  it('moves component.head and keeps prev', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'Pay screen', file: 'pay-screen.html', text: '<p>v1</p>', by: 'Dewi', byAgent: true, at: 2 });
    const v1 = readEpic(doc).components[0]!.head;
    expect(readEpic(doc).versions[v1]).toMatchObject({ component: c, text: '<p>v1</p>', prev: null, hash: shortHash('<p>v1</p>'), gone: false, by: 'Dewi', byAgent: true });

    const v2 = addVersion(doc, { component: c, text: '<p>v2</p>', by: 'Arif', byAgent: true, thread: 'th-1', at: 3 })!;
    const s = readEpic(doc);
    expect(s.components[0]!.head).toBe(v2);
    expect(s.components[0]!.author).toBe('Dewi');
    expect(s.versions[v2]).toMatchObject({ prev: v1, text: '<p>v2</p>', thread: 'th-1', by: 'Arif', undoOf: null });
    expect(s.versions[v1]!.text).toBe('<p>v1</p>');
  });

  it('a gone version and an undo are versions too', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'markdown', title: 'Rules', file: 'rules.md', text: 'a', by: 'Dewi', byAgent: true });
    const gone = addVersion(doc, { component: c, text: '', gone: true, by: 'Arif', byAgent: true })!;
    const back = addVersion(doc, { component: c, text: 'a', undoOf: gone, by: 'Dewi', byAgent: false })!;
    const s = readEpic(doc);
    expect(s.versions[gone]).toMatchObject({ gone: true, hash: shortHash('') });
    expect(s.versions[back]).toMatchObject({ prev: gone, undoOf: gone, gone: false, text: 'a' });
  });

  it('is one transaction, and does nothing for an unknown component', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'P', file: 'p.html', text: 'x', by: 'Dewi', byAgent: true });
    expect(transactions(doc, () => addVersion(doc, { component: c, text: 'y', by: 'Dewi', byAgent: true }))).toBe(1);
    expect(addVersion(doc, { component: 'nope', text: 'y', by: 'Dewi', byAgent: true })).toBeNull();
  });
});

describe('useProposal', () => {
  it('creates tasks numbered 1..n and links with state proposed, and sets usedBy', () => {
    const doc = createEpicDoc(brief);
    const m = addMessage(doc, {
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'I suggest 3 tasks.',
      proposal: {
        tasks: [
          { key: 'flow', title: 'Checkout flow', goal: 'g1' },
          { key: 'ui', title: 'Card form UI', goal: 'g2' },
          { key: 'api', title: 'Payments API', goal: 'g3' },
        ],
        links: [
          { from: 'flow', to: 'ui' },
          { from: 'flow', to: 'api' },
        ],
      },
      at: 5,
    });
    let ids: string[] = [];
    expect(transactions(doc, () => (ids = useProposal(doc, m, { by: 'Arif', at: 6 })))).toBe(1);
    const s = readEpic(doc);
    expect(s.tasks.map((t) => [t.number, t.title, t.goal])).toEqual([
      [1, 'Checkout flow', 'g1'],
      [2, 'Card form UI', 'g2'],
      [3, 'Payments API', 'g3'],
    ]);
    expect(s.tasks.map((t) => t.id)).toEqual(ids);
    expect(s.links).toHaveLength(2);
    for (const l of s.links) expect(l).toMatchObject({ state: 'proposed', by: 'Dewi', byAgent: true, confirmedBy: null });
    expect(s.links.map((l) => [l.from, l.to])).toEqual(
      expect.arrayContaining([
        [ids[0], ids[1]],
        [ids[0], ids[2]],
      ]),
    );
    expect(s.messages[0]!.proposal!.usedBy).toBe('Arif');
  });
});

describe('the other writes', () => {
  it('links: a person confirms a proposed link', () => {
    const { doc, task } = epicWithTask();
    const other = addTask(doc, { title: 'Receipt', goal: '', by: 'Dewi' });
    expect(readEpic(doc).tasks.map((t) => t.number)).toEqual([1, 2]);
    const l = addLink(doc, { from: task, to: other, by: 'Arif', byAgent: true, at: 4 });
    expect(readEpic(doc).links[0]).toMatchObject({ state: 'proposed', confirmedBy: null });
    confirmLink(doc, l, { by: 'Dewi' });
    expect(readEpic(doc).links[0]).toMatchObject({ state: 'confirmed', confirmedBy: 'Dewi' });
  });

  it('links: No removes a proposed link; a confirmed link stays', () => {
    const { doc, task } = epicWithTask();
    const other = addTask(doc, { title: 'Receipt', goal: '', by: 'Dewi' });
    const proposed = addLink(doc, { from: task, to: other, by: 'Arif', byAgent: true });
    const confirmed = addLink(doc, { from: other, to: task, by: 'Dewi', byAgent: false, state: 'confirmed' });
    expect(rejectLink(doc, proposed, { by: 'Dewi' })).toBe(true);
    expect(rejectLink(doc, confirmed, { by: 'Dewi' })).toBe(false);
    expect(rejectLink(doc, 'nope', { by: 'Dewi' })).toBe(false);
    expect(readEpic(doc).links.map((l) => l.id)).toEqual([confirmed]);
  });

  it('components: a rename changes the file (and the title if given); head and versions stay', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'Pay screen', file: 'pay.html', text: 'x', by: 'Dewi', byAgent: true });
    const before = readEpic(doc);
    expect(renameComponent(doc, c, { file: 'pay-screen.html', by: 'Arif' })).toBe(true);
    let s = readEpic(doc);
    expect(s.components[0]).toEqual({ ...before.components[0], file: 'pay-screen.html' });
    expect(s.versions).toEqual(before.versions);
    renameComponent(doc, c, { file: 'checkout.html', title: 'Checkout screen', by: 'Arif' });
    s = readEpic(doc);
    expect(s.components[0]).toMatchObject({ file: 'checkout.html', title: 'Checkout screen', head: before.components[0]!.head });
    expect(renameComponent(doc, 'nope', { file: 'a.html', by: 'Arif' })).toBe(false);
  });

  it('threads: numbered per task, type with a decision, state, claim', () => {
    const { doc, task } = epicWithTask();
    const t1 = addThread(doc, { task, component: null, anchor: null, by: 'Sari', text: 'Can guests get a receipt?', at: 10 });
    const t2 = addThread(doc, { task, component: null, anchor: null, type: 'question', to: { person: 'Arif' }, by: 'Dewi', at: 11 });
    let s = readEpic(doc);
    expect(s.threads.map((t) => [t.number, t.type, t.state, t.claim, t.decision])).toEqual([
      [1, 'comment', 'unclaimed', null, null],
      [2, 'question', 'unclaimed', null, null],
    ]);
    expect(s.messages).toMatchObject([{ thread: t1, by: 'Sari', to: 'thread', text: 'Can guests get a receipt?' }]);
    expect(s.threads[1]!.to).toEqual({ person: 'Arif' });

    setClaim(doc, t1, { person: 'Arif', device: 'd-arif', at: 12, sig: 's' });
    expect(readEpic(doc).threads[0]).toMatchObject({ state: 'claimed', claim: { person: 'Arif', device: 'd-arif', at: 12, sig: 's' } });
    setThreadState(doc, t1, 'agent-working');
    expect(readEpic(doc).threads[0]!.state).toBe('agent-working');
    setThreadType(doc, t1, 'decision', { text: 'Guests give an email.', by: 'Dewi', at: 13 });
    expect(readEpic(doc).threads[0]).toMatchObject({ type: 'decision', decision: { text: 'Guests give an email.', by: 'Dewi', at: 13 } });
    setThreadType(doc, t1, 'comment');
    expect(readEpic(doc).threads[0]).toMatchObject({ type: 'comment', decision: null });
    expect(setThreadTo(doc, t1, { side: 'engineering' })).toBe(true);
    expect(readEpic(doc).threads[0]!.to).toEqual({ side: 'engineering' });
    setThreadTo(doc, t1, null);
    expect(readEpic(doc).threads[0]!.to).toBeNull();
    expect(setThreadTo(doc, 'no-such-thread', { person: 'Arif' })).toBe(false);
    setClaim(doc, t1, null);
    s = readEpic(doc);
    expect(s.threads[0]).toMatchObject({ claim: null, state: 'unclaimed' });
    void t2;
  });

  it('messages: a suggested answer is accepted', () => {
    const { doc, task } = epicWithTask();
    const t = addThread(doc, { task, component: null, anchor: null, type: 'question', by: 'Dewi' });
    const m = addMessage(doc, { thread: t, by: 'Sari', byAgent: false, to: 'thread', text: 'Popup.', suggestion: true, at: 3 });
    expect(readEpic(doc).messages[0]!.suggestion).toEqual({ accepted: null });
    acceptSuggestion(doc, m, { by: 'Arif', at: 4, device: 'd', sig: 's' });
    expect(readEpic(doc).messages[0]!.suggestion).toEqual({ accepted: { by: 'Arif', at: 4, device: 'd', sig: 's' } });
  });

  it('summary versions count up; approve stores the current heads; clearApprovals empties both slots', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'P', file: 'p.html', text: 'x', by: 'Dewi', byAgent: true });
    const sum = { task, goal: 'g', decided: ['d'], open: [], doneWhen: ['w'], size: 'M' as const, by: 'Dewi' };
    setSummary(doc, sum);
    setSummary(doc, { ...sum, goal: 'g2' });
    expect(readEpic(doc).summaries[task]).toMatchObject({ version: 2, goal: 'g2', hash: summaryHash({ ...sum, goal: 'g2' }) });
    approve(doc, { task, side: 'product', person: 'Dewi', at: 9 });
    const head = readEpic(doc).components[0]!.head;
    const hash = readEpic(doc).summaries[task]!.hash;
    expect(readEpic(doc).approvals).toEqual([{ task, side: 'product', person: 'Dewi', at: 9, summaryVersion: 2, summaryHash: hash, heads: { [c]: head } }]);
    approve(doc, { task, side: 'engineering', person: 'Arif', at: 10 });
    expect(readEpic(doc).approvals).toHaveLength(2);
    clearApprovals(doc, task);
    expect(readEpic(doc).approvals).toEqual([]);
  });

  it('cover, lease, seen, customer voice', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'P', file: 'p.html', text: 'x', by: 'Dewi', byAgent: true });
    setCover(doc, task, c);
    expect(readEpic(doc).tasks[0]!.cover).toBe(c);
    setCover(doc, task, null);
    expect(readEpic(doc).tasks[0]!.cover).toBeNull();
    setLease(doc, { component: c, thread: 't', person: 'Arif', at: 1 });
    expect(readEpic(doc).leases[c]).toEqual({ component: c, thread: 't', person: 'Arif', at: 1 });
    clearLease(doc, c);
    expect(readEpic(doc).leases).toEqual({});
    markSeen(doc, 'Dewi', 'th-1', 5);
    markSeen(doc, 'Dewi', 'th-2', 6);
    expect(readEpic(doc).seen).toEqual({ Dewi: { 'th-1': 5, 'th-2': 6 } });
    setCustomerVoice(doc, { text: 'Guests want a receipt.', by: 'Sari', at: 7 });
    expect(readEpic(doc).epic!.customerVoice).toEqual({ text: 'Guests want a receipt.', by: 'Sari', at: 7 });
    setCustomerVoice(doc, null);
    expect(readEpic(doc).epic!.customerVoice).toBeNull();
  });
});

/** A copy of `doc` that is not connected: an offline laptop. */
function copyOf(doc: Y.Doc): Y.Doc {
  const c = new Y.Doc();
  Y.applyUpdate(c, Y.encodeStateAsUpdate(doc));
  return c;
}

/** Both copies send each other what they have: they are online again. */
function syncBoth(a: Y.Doc, b: Y.Doc) {
  const fromA = Y.encodeStateAsUpdate(a, Y.encodeStateVector(b));
  const fromB = Y.encodeStateAsUpdate(b, Y.encodeStateVector(a));
  Y.applyUpdate(b, fromA);
  Y.applyUpdate(a, fromB);
}

describe('two copies edit at once, offline, then meet', () => {
  it('a claim on one copy and a type change on the other both survive', () => {
    const { doc, task } = epicWithTask();
    const t = addThread(doc, { task, component: null, anchor: null, by: 'Sari', at: 1 });
    const a = copyOf(doc);
    const b = copyOf(doc);
    setClaim(a, t, { person: 'Arif', device: 'd-arif', at: 2 });
    setThreadType(b, t, 'question');
    syncBoth(a, b);
    for (const d of [a, b]) expect(readEpic(d).threads[0]).toMatchObject({ claim: { person: 'Arif' }, state: 'claimed', type: 'question' });
  });

  it('a new version on one copy and a rename on the other both survive', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'Pay', file: 'pay.html', text: 'v1', by: 'Dewi', byAgent: true });
    const a = copyOf(doc);
    const b = copyOf(doc);
    const v2 = addVersion(a, { component: c, text: 'v2', by: 'Arif', byAgent: true })!;
    renameComponent(b, c, { file: 'pay-screen.html', title: 'Pay screen', by: 'Dewi' });
    syncBoth(a, b);
    for (const d of [a, b]) expect(readEpic(d).components[0]).toMatchObject({ head: v2, file: 'pay-screen.html', title: 'Pay screen' });
  });

  it('two new versions of one component: both stay in versions, and both copies agree on the head', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'Pay', file: 'pay.html', text: 'v1', by: 'Dewi', byAgent: true });
    const v1 = readEpic(doc).components[0]!.head;
    const a = copyOf(doc);
    const b = copyOf(doc);
    const va = addVersion(a, { component: c, text: 'from a', by: 'Arif', byAgent: true })!;
    const vb = addVersion(b, { component: c, text: 'from b', by: 'Nia', byAgent: true })!;
    syncBoth(a, b);
    const [sa, sb] = [readEpic(a), readEpic(b)];
    for (const s of [sa, sb]) {
      expect(s.versions[va]).toMatchObject({ text: 'from a', prev: v1 });
      expect(s.versions[vb]).toMatchObject({ text: 'from b', prev: v1 });
      expect([va, vb]).toContain(s.components[0]!.head);
    }
    expect(sa.components[0]!.head).toBe(sb.components[0]!.head);
  });

  it('two new threads get numbers 3 and 4, the same on both copies (by time, then id)', () => {
    const { doc, task } = epicWithTask();
    addThread(doc, { task, component: null, anchor: null, by: 'Sari', at: 1 });
    addThread(doc, { task, component: null, anchor: null, by: 'Sari', at: 2 });
    const a = copyOf(doc);
    const b = copyOf(doc);
    const late = addThread(a, { task, component: null, anchor: null, by: 'Arif', at: 20 });
    const early = addThread(b, { task, component: null, anchor: null, by: 'Nia', at: 10 });
    syncBoth(a, b);
    for (const d of [a, b]) {
      const n = Object.fromEntries(readEpic(d).threads.map((t) => [t.id, t.number]));
      expect([n[early], n[late]]).toEqual([3, 4]);
    }
    expect(readEpic(a).threads).toEqual(readEpic(b).threads);
  });

  it('two proposals used at once number the tasks once, the same on both copies', () => {
    const doc = createEpicDoc(brief);
    const a = copyOf(doc);
    const b = copyOf(doc);
    const propose = (d: Y.Doc, key: string, at: number) =>
      useProposal(d, addMessage(d, { thread: 'epic', by: 'Dewi', byAgent: true, to: 'thread', text: '', proposal: { tasks: [{ key, title: key, goal: '' }, { key: `${key}2`, title: `${key}2`, goal: '' }], links: [] } }), { by: 'Dewi', at });
    propose(a, 'a', 10);
    propose(b, 'b', 5);
    syncBoth(a, b);
    for (const d of [a, b]) expect(readEpic(d).tasks.map((t) => [t.number, t.title])).toEqual([[1, 'b'], [2, 'b2'], [3, 'a'], [4, 'a2']]);
  });

  it('two summaries saved at once: the approval of the losing content does not match summary.hash', () => {
    const { doc, task } = epicWithTask();
    const a = copyOf(doc);
    const b = copyOf(doc);
    const base = { task, decided: [], open: [], doneWhen: [], size: null, by: 'Dewi' };
    setSummary(a, { ...base, goal: 'from a' });
    approve(a, { task, side: 'product', person: 'Dewi' });
    setSummary(b, { ...base, goal: 'from b' });
    approve(b, { task, side: 'engineering', person: 'Arif' });
    syncBoth(a, b);
    const s = readEpic(a);
    const summary = s.summaries[task]!;
    expect(summary.version).toBe(1);
    expect(summary.hash).toBe(readEpic(b).summaries[task]!.hash);
    const matching = s.approvals.filter((x) => x.summaryHash === summary.hash);
    expect(matching).toHaveLength(1);
    expect(matching[0]!.side).toBe(summary.goal === 'from a' ? 'product' : 'engineering');
  });
});

describe('snapshots and the caller\'s values are never shared with the document', () => {
  it('a write keeps copies of the arrays and objects it is given', () => {
    const { doc, task } = epicWithTask();
    const c = addComponent(doc, { task, type: 'page', title: 'P', file: 'p.html', text: 'x', by: 'Dewi', byAgent: true });
    const heads = { [c]: 'v-x' };
    approve(doc, { task, side: 'product', person: 'Dewi', heads });
    const change = ['v-1'];
    const to = { person: 'Arif' };
    const proposal = { tasks: [{ key: 'k', title: 'T', goal: 'g' }], links: [{ from: 'k', to: 'k' }] };
    addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: true, to, text: 'x', change, proposal });
    const anchor = { x: 1, y: 2, label: 'here' };
    addThread(doc, { task, component: c, anchor, by: 'Sari' });
    const decided = ['d'];
    setSummary(doc, { task, goal: 'g', decided, open: [], doneWhen: [], size: null, by: 'Dewi' });
    const before = JSON.stringify(readEpic(doc));
    heads[c] = 'changed';
    change.push('v-2');
    to.person = 'Nia';
    proposal.tasks[0]!.title = 'changed';
    proposal.links.pop();
    anchor.label = 'changed';
    decided.push('changed');
    expect(JSON.stringify(readEpic(doc))).toBe(before);
  });

  it('readEpic returns frozen values: a snapshot cannot change the document', () => {
    const { doc, task } = epicWithTask();
    addComponent(doc, { task, type: 'page', title: 'P', file: 'p.html', text: 'x', by: 'Dewi', byAgent: true });
    addThread(doc, { task, component: null, anchor: { x: 1, y: 1, label: 'a' }, by: 'Sari', text: 'hi' });
    setSummary(doc, { task, goal: 'g', decided: ['d'], open: [], doneWhen: [], size: null, by: 'Dewi' });
    const s = readEpic(doc);
    const before = JSON.stringify(s);
    expect(() => ((s.tasks[0] as { title: string }).title = 'x')).toThrow();
    expect(() => ((s.threads[0]!.anchor as { label: string }).label = 'x')).toThrow();
    expect(() => (s.summaries[task]!.decided as string[]).push('x')).toThrow();
    expect(() => ((Object.values(s.versions)[0] as { text: string }).text = 'x')).toThrow();
    expect(() => ((s.messages[0] as { text: string }).text = 'x')).toThrow();
    expect(JSON.stringify(readEpic(doc))).toBe(before);
  });

  it('setTaskPlaces updates and clears multiple places in one Yjs transaction', () => {
    const doc = createEpicDoc(brief);
    const t1 = addTask(doc, { title: 'One', goal: 'g', by: 'Dewi', at: 1 });
    const t2 = addTask(doc, { title: 'Two', goal: 'g', by: 'Dewi', at: 2 });

    expect(transactions(doc, () => setTaskPlaces(doc, { [t1]: { x: 10.4, y: 20.6 }, [t2]: { x: 300, y: 40 } }))).toBe(1);
    expect(readEpic(doc).layout).toEqual({
      [t1]: { x: 10, y: 21 },
      [t2]: { x: 300, y: 40 },
    });

    expect(transactions(doc, () => setTaskPlaces(doc, { [t1]: { x: 50, y: 60 }, [t2]: null }))).toBe(1);
    expect(readEpic(doc).layout).toEqual({ [t1]: { x: 50, y: 60 } });
  });

  it('setTaskSize sets, rounds, clamps, and clears task card width in one transaction without touching places', () => {
    const { doc, task } = epicWithTask();
    setTaskPlace(doc, task, 120, 80);

    expect(transactions(doc, () => setTaskSize(doc, task, 312.6))).toBe(1);
    expect(readEpic(doc).taskSizes).toEqual({ [task]: 313 });
    expect(readEpic(doc).layout).toEqual({ [task]: { x: 120, y: 80 } });

    // Clamps to TASK_CARD_MIN_W..TASK_CARD_MAX_W.
    setTaskSize(doc, task, 40);
    expect(readEpic(doc).taskSizes[task]).toBe(TASK_CARD_MIN_W);
    setTaskSize(doc, task, 999);
    expect(readEpic(doc).taskSizes[task]).toBe(TASK_CARD_MAX_W);

    // Moving or clearing places keeps the saved width.
    setTaskPlaces(doc, { [task]: null });
    expect(readEpic(doc).taskSizes).toEqual({ [task]: TASK_CARD_MAX_W });

    // Clearing removes the saved width.
    expect(transactions(doc, () => setTaskSize(doc, task, null))).toBe(1);
    expect(readEpic(doc).taskSizes).toEqual({});
  });

  it('setTaskSizeAndPlaces updates width and moved places in one Yjs transaction, and restores on undo', () => {
    const doc = createEpicDoc(brief);
    const t1 = addTask(doc, { title: 'One', goal: 'g', by: 'Product lead', at: 1 });
    const t2 = addTask(doc, { title: 'Two', goal: 'g', by: 'Product lead', at: 2 });

    expect(transactions(doc, () => setTaskSizeAndPlaces(doc, t1, 400, { [t2]: { x: 534, y: 24 } }))).toBe(1);
    expect(readEpic(doc).taskSizes).toEqual({ [t1]: 400 });
    expect(readEpic(doc).layout).toEqual({ [t2]: { x: 534, y: 24 } });

    expect(transactions(doc, () => setTaskSizeAndPlaces(doc, t1, null, { [t2]: null }))).toBe(1);
    expect(readEpic(doc).taskSizes).toEqual({});
    expect(readEpic(doc).layout).toEqual({});
  });

  it('older docs without a taskSizes map load unchanged with empty taskSizes', () => {
    const oldDoc = new Y.Doc();
    oldDoc.getMap('meta').set('schema', 2);
    oldDoc.getMap('meta').set('id', 'epic-old');
    oldDoc.getMap('epic').set('id', 'epic-old');
    oldDoc.getMap('epic').set('title', 'Legacy epic');
    addTask(oldDoc, { id: 't-old', title: 'Old task', goal: 'g', by: 'Product lead', at: 1 });
    setTaskPlace(oldDoc, 't-old', 40, 50);

    // Encode and reload into a fresh Y.Doc that never touched taskSizes.
    const reloaded = new Y.Doc();
    Y.applyUpdate(reloaded, Y.encodeStateAsUpdate(oldDoc));
    const state = readEpic(reloaded);
    expect(state.tasks.map((t) => t.id)).toEqual(['t-old']);
    expect(state.layout).toEqual({ 't-old': { x: 40, y: 50 } });
    expect(state.taskSizes).toEqual({});
  });

  it('setComponentBox rounds values in one transaction, supports auto height (no h), and null clears it', () => {
    const { doc, task } = epicWithTask();
    const comp = addComponent(doc, { task, type: 'markdown', title: 'Notes', file: 'notes.md', text: '# Hi', by: 'Dewi', byAgent: true });

    expect(transactions(doc, () => setComponentBox(doc, comp, { x: 10.4, y: 20.6, w: 320.2, h: 410.8 }))).toBe(1);
    expect(readEpic(doc).componentLayout).toEqual({
      [comp]: { x: 10, y: 21, w: 320, h: 411 },
    });

    // Omitting h keeps position and width while returning to auto height.
    expect(transactions(doc, () => setComponentBox(doc, comp, { x: 12.2, y: 24.9, w: 360.4 }))).toBe(1);
    expect(readEpic(doc).componentLayout).toEqual({
      [comp]: { x: 12, y: 25, w: 360 },
    });

    // Clearing removes the saved box.
    expect(transactions(doc, () => setComponentBox(doc, comp, null))).toBe(1);
    expect(readEpic(doc).componentLayout).toEqual({});
  });

  it('componentLayout is not part of the summary hash and does not reset approvals', () => {
    const { doc, task } = epicWithTask();
    const comp = addComponent(doc, { task, type: 'markdown', title: 'Notes', file: 'notes.md', text: '# Hi', by: 'Dewi', byAgent: true });
    setSummary(doc, { task, goal: 'Ship notes', decided: ['A'], open: [], doneWhen: ['Done'], size: 'S', by: 'Dewi' });
    const approval = approve(doc, { task, side: 'engineering', person: 'Arif' });

    const beforeHash = readEpic(doc).summaries[task]!.hash;
    expect(approvalValid(readEpic(doc), approval)).toBe(true);

    setComponentBox(doc, comp, { x: 420, y: 180, w: 500, h: 640 });

    const after = readEpic(doc);
    expect(after.summaries[task]!.hash).toBe(beforeHash);
    expect(approvalValid(after, approval)).toBe(true);
  });

  it('releaseClaimsOf releases every thread claimed by the removed person in one transaction, adds system lines, and clears leases', () => {
    const { doc, task } = epicWithTask();
    const comp = addComponent(doc, { task, type: 'page', title: 'Pay', file: 'pay.html', text: '<p/>', by: 'Dewi', byAgent: true });
    const tDewi1 = addThread(doc, { task, component: comp, anchor: null, by: 'Sari', text: 'Question 1', at: 10 });
    const tDewi2 = addThread(doc, { task, component: null, anchor: null, by: 'Dewi', text: 'Question 2', at: 11 });
    const tArif = addThread(doc, { task, component: comp, anchor: null, by: 'Arif', text: 'Arif thread', at: 12 });
    const tResolved = addThread(doc, { task, component: comp, anchor: null, by: 'Dewi', text: 'Old', at: 13 });

    setClaim(doc, tDewi1, { person: 'Dewi', device: 'd-dewi', at: 20 });
    setClaim(doc, tDewi2, { person: 'Dewi', device: 'd-dewi', at: 21 });
    setThreadState(doc, tDewi2, 'agent-working');
    setClaim(doc, tArif, { person: 'Arif', device: 'd-arif', at: 22 });
    setClaim(doc, tResolved, { person: 'Dewi', device: 'd-dewi', at: 23 });
    setThreadState(doc, tResolved, 'resolved');
    setLease(doc, { component: comp, thread: tDewi2, person: 'Dewi', at: 24 });

    let released: string[] = [];
    const txCount = transactions(doc, () => {
      released = releaseClaimsOf(doc, 'Dewi', { by: 'Raizal', at: 50 });
    });
    expect(txCount).toBe(1);
    expect(released.sort()).toEqual([tDewi1, tDewi2, tResolved].sort());

    const after = readEpic(doc);
    const byId = new Map(after.threads.map((t) => [t.id, t]));
    expect(byId.get(tDewi1)).toMatchObject({ claim: null, state: 'unclaimed' });
    expect(byId.get(tDewi2)).toMatchObject({ claim: null, state: 'unclaimed' });
    expect(byId.get(tResolved)).toMatchObject({ claim: null, state: 'resolved' });
    expect(byId.get(tArif)).toMatchObject({ claim: { person: 'Arif', device: 'd-arif', at: 22 }, state: 'claimed' });
    expect(after.leases).toEqual({});

    for (const id of [tDewi1, tDewi2, tResolved]) {
      const sys = after.messages.filter((m) => m.thread === id && m.system);
      expect(sys).toHaveLength(1);
      expect(sys[0]).toMatchObject({
        by: 'Raizal',
        byAgent: false,
        to: 'thread',
        text: 'Dewi was removed from the board; the thread is free',
        system: true,
        at: 50,
      });
    }
    expect(after.messages.filter((m) => m.thread === tArif && m.system)).toEqual([]);
  });
});
