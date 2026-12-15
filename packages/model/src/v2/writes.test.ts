import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { shortHash } from '../hash';
import { V2_MAPS, createEpicDoc, readEpic, schemaOf } from './maps';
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
  renameComponent,
  setClaim,
  setCover,
  setCustomerVoice,
  setLease,
  setSummary,
  setThreadState,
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
    expect(readEpic(doc).summaries[task]).toMatchObject({ version: 2, goal: 'g2' });
    approve(doc, { task, side: 'product', person: 'Dewi', at: 9 });
    const head = readEpic(doc).components[0]!.head;
    expect(readEpic(doc).approvals).toEqual([{ task, side: 'product', person: 'Dewi', at: 9, summaryVersion: 2, heads: { [c]: head } }]);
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
