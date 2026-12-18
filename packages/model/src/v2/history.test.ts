import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  approvalHistory,
  approvalKey,
  createEpicDoc,
  epicHistory,
  historyMap,
  historyOf,
  readEpic,
  summariesMap,
  summaryHistory,
} from './maps';
import { approvalValid, stillOkSummaryDiff } from './rules/approval';
import { addTask, approve, setCustomerVoice, setEpic, setSummary, summaryHash } from './writes';

const brief = {
  title: 'Checkout',
  problem: 'Paying takes three pages.',
  goal: 'Pay on one screen.',
  limits: 'No new payment provider.',
  customerVoice: null,
};

function copyOf(doc: Y.Doc): Y.Doc {
  const c = new Y.Doc();
  Y.applyUpdate(c, Y.encodeStateAsUpdate(doc));
  return c;
}

function syncBoth(a: Y.Doc, b: Y.Doc) {
  const fromA = Y.encodeStateAsUpdate(a, Y.encodeStateVector(b));
  const fromB = Y.encodeStateAsUpdate(b, Y.encodeStateVector(a));
  Y.applyUpdate(b, fromA);
  Y.applyUpdate(a, fromB);
}

function transactions(doc: Y.Doc, write: () => void): number {
  let n = 0;
  const on = () => n++;
  doc.on('afterTransaction', on);
  write();
  doc.off('afterTransaction', on);
  return n;
}

describe('T0.1 · append-only agreement history', () => {
  it('keeps all earlier versions after 3 summary edits, prev-linked and in one transaction each', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form', goal: 'Collect card', by: 'Dewi', at: 1 });

    expect(
      transactions(doc, () => {
        setSummary(doc, {
          task,
          short: 'Short v1',
          goal: 'Goal v1',
          decided: ['D1'],
          open: ['O1'],
          doneWhen: ['W1'],
          size: 'S',
          delivery: 'Status: planned',
          by: 'Dewi',
          byAgent: true,
          at: 10,
          historyId: 'h-s1',
        });
      }),
    ).toBe(1);

    setSummary(doc, {
      task,
      short: 'Short v2',
      goal: 'Goal v2',
      decided: ['D1', 'D2'],
      open: [],
      doneWhen: ['W1'],
      size: 'M',
      delivery: 'Status: in progress',
      by: 'Arif',
      byAgent: false,
      at: 20,
      historyId: 'h-s2',
    });

    setSummary(doc, {
      task,
      short: 'Short v3',
      goal: 'Goal v3',
      decided: ['D1', 'D2'],
      open: [],
      doneWhen: ['W1', 'W2'],
      size: 'M',
      delivery: 'Status: in progress\nPR: #12 open',
      by: 'Dewi',
      byAgent: true,
      at: 30,
      historyId: 'h-s3',
    });

    setSummary(doc, {
      task,
      short: 'Short v4',
      goal: 'Goal v4',
      decided: ['D1', 'D2', 'D3'],
      open: [],
      doneWhen: ['W1', 'W2'],
      size: 'L',
      delivery: 'Status: shipped',
      by: 'Arif',
      byAgent: false,
      at: 40,
      historyId: 'h-s4',
    });

    const state = readEpic(doc);
    const entries = summaryHistory(state, task);
    expect(entries).toHaveLength(4);
    expect(entries.map((e) => e.id)).toEqual(['h-s1', 'h-s2', 'h-s3', 'h-s4']);
    expect(entries.map((e) => e.prev)).toEqual([null, 'h-s1', 'h-s2', 'h-s3']);
    expect(entries.map((e) => e.summary.goal)).toEqual(['Goal v1', 'Goal v2', 'Goal v3', 'Goal v4']);
    expect(entries.map((e) => e.summary.delivery)).toEqual([
      'Status: planned',
      'Status: in progress',
      'Status: in progress\nPR: #12 open',
      'Status: shipped',
    ]);
    expect(entries.map((e) => e.byAgent)).toEqual([true, false, true, false]);
    expect(historyOf(state, 'summary', task)).toEqual(entries);
  });

  it('records epic brief fields (including status, environments, storylines, customerVoice) in prev-linked history', () => {
    const doc = createEpicDoc(brief);

    expect(
      transactions(doc, () => {
        setEpic(doc, {
          problem: 'Updated problem.',
          status: 'On track for M1.',
          environments: '| App | Staging |\n| --- | --- |\n| Web | live |',
          storylines: '- **A · Core**: Main path',
          by: 'Dewi',
          byAgent: true,
          at: 100,
          historyId: 'h-e1',
        });
      }),
    ).toBe(1);

    expect(
      transactions(doc, () => {
        setCustomerVoice(
          doc,
          { text: 'Customers want email receipts.', by: 'Sari', at: 200 },
          { historyId: 'h-e2' },
        );
      }),
    ).toBe(1);

    setCustomerVoice(doc, null, { by: 'Sari', byAgent: false, at: 300, historyId: 'h-e3' });

    const state = readEpic(doc);
    const entries = epicHistory(state);
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.prev)).toEqual([null, 'h-e1', 'h-e2']);
    expect(entries[0]).toMatchObject({
      by: 'Dewi',
      byAgent: true,
      epic: {
        problem: 'Updated problem.',
        status: 'On track for M1.',
        environments: '| App | Staging |\n| --- | --- |\n| Web | live |',
        storylines: '- **A · Core**: Main path',
        customerVoice: null,
      },
    });
    expect(entries[1]).toMatchObject({
      by: 'Sari',
      byAgent: false,
      epic: {
        customerVoice: { text: 'Customers want email receipts.', by: 'Sari', at: 200 },
      },
    });
    expect(entries[2]!.epic.customerVoice).toBeNull();
  });

  it('records approval history per (task, side), prev-linked and in one transaction', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form', goal: 'Collect card', by: 'Dewi', at: 1 });
    setSummary(doc, { task, goal: 'v1', decided: [], open: [], doneWhen: ['Done'], size: 'S', by: 'Dewi', at: 2 });

    expect(
      transactions(doc, () => {
        approve(doc, { task, side: 'engineering', person: 'Arif', at: 10, historyId: 'h-a1' });
      }),
    ).toBe(1);

    setSummary(doc, { task, goal: 'v2', decided: [], open: [], doneWhen: ['Done'], size: 'S', by: 'Dewi', at: 20 });
    approve(doc, { task, side: 'engineering', person: 'Nia', at: 30, historyId: 'h-a2' });
    approve(doc, { task, side: 'product', person: 'Dewi', at: 35, historyId: 'h-a3' });

    const state = readEpic(doc);
    const engHistory = approvalHistory(state, task, 'engineering');
    expect(engHistory).toHaveLength(2);
    expect(engHistory.map((e) => e.prev)).toEqual([null, 'h-a1']);
    expect(engHistory[0]!.target).toBe(approvalKey(task, 'engineering'));
    expect(engHistory[0]!.approval.person).toBe('Arif');
    expect(engHistory[1]!.approval.person).toBe('Nia');
    expect(engHistory[0]!.approval.summaryVersion).toBe(1);
    expect(engHistory[1]!.approval.summaryVersion).toBe(2);

    const prodHistory = approvalHistory(state, task, 'product');
    expect(prodHistory).toHaveLength(1);
    expect(prodHistory[0]!.prev).toBeNull();
  });

  it('keeps both entries on concurrent edits from two peers', () => {
    const base = createEpicDoc(brief);
    const task = addTask(base, { title: 'Card form', goal: 'Collect card', by: 'Dewi', at: 1 });
    setSummary(base, { task, goal: 'Base goal', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 10, historyId: 'h-base' });

    const peerA = copyOf(base);
    const peerB = copyOf(base);

    setSummary(peerA, { task, goal: 'Peer A goal', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', byAgent: true, at: 20, historyId: 'h-a' });
    setSummary(peerB, { task, goal: 'Peer B goal', decided: [], open: [], doneWhen: [], size: 'M', by: 'Arif', byAgent: false, at: 21, historyId: 'h-b' });

    syncBoth(peerA, peerB);

    for (const doc of [peerA, peerB]) {
      const entries = summaryHistory(readEpic(doc), task);
      expect(entries.map((e) => e.id)).toEqual(['h-base', 'h-a', 'h-b']);
      expect(entries[1]!.prev).toBe('h-base');
      expect(entries[2]!.prev).toBe('h-base');
    }
  });

  it('loads older docs with no history map and summaries without byAgent', () => {
    const doc = new Y.Doc();
    doc.transact(() => {
      doc.getMap('meta').set('schema', 2);
      doc.getMap('meta').set('id', 'old-epic');
      const e = doc.getMap('epic');
      e.set('id', 'old-epic');
      e.set('title', 'Legacy');
      e.set('problem', 'Old problem');
      e.set('goal', 'Old goal');
      e.set('limits', 'Old limits');
      e.set('customerVoice', null);
      summariesMap(doc).set('t1', {
        task: 't1',
        goal: 'Legacy summary',
        decided: [],
        open: [],
        doneWhen: [],
        size: 'S',
        version: 1,
        hash: summaryHash({ goal: 'Legacy summary', decided: [], open: [], doneWhen: [], size: 'S' }),
        by: 'Dewi',
        at: 1,
      });
    });

    const state = readEpic(doc);
    expect(state.history).toEqual([]);
    expect(state.summaries['t1']?.byAgent).toBeUndefined();
    expect(historyMap(doc).size).toBe(0);
  });
});

describe('T0.1 · stillOkSummaryDiff', () => {
  it('returns field-level diffs between the approved summary and the current summary', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form', goal: 'Collect card', by: 'Dewi', at: 1 });
    setSummary(doc, {
      task,
      short: 'Pay by card on cart screen.',
      goal: 'Buyer pays on cart screen.',
      decided: ['Guest email required'],
      open: [],
      doneWhen: ['Card form submits'],
      size: 'S',
      by: 'Dewi',
      byAgent: true,
      at: 10,
    });
    const a = approve(doc, { task, side: 'engineering', person: 'Arif', at: 20 });

    // Delivery-only update does not invalidate approval or produce a summary diff.
    setSummary(doc, {
      task,
      short: 'Pay by card on cart screen.',
      goal: 'Buyer pays on cart screen.',
      decided: ['Guest email required'],
      open: [],
      doneWhen: ['Card form submits'],
      size: 'S',
      delivery: 'Status: in progress',
      by: 'Dewi',
      byAgent: true,
      at: 25,
    });
    let state = readEpic(doc);
    expect(approvalValid(state, a)).toBe(true);
    expect(stillOkSummaryDiff(state, a)).toEqual([]);

    // Content change invalidates approval and yields a field-level diff.
    setSummary(doc, {
      task,
      short: 'Pay by card on cart screen.',
      goal: 'Buyer pays by card or Apple Pay on cart screen.',
      decided: ['Guest email required', 'Apple Pay supported'],
      open: [],
      doneWhen: ['Card form submits'],
      size: 'M',
      by: 'Arif',
      byAgent: false,
      at: 30,
    });
    state = readEpic(doc);
    expect(approvalValid(state, a)).toBe(false);
    expect(stillOkSummaryDiff(state, a)).toEqual([
      {
        field: 'goal',
        label: 'Goal',
        before: 'Buyer pays on cart screen.',
        after: 'Buyer pays by card or Apple Pay on cart screen.',
      },
      {
        field: 'decided',
        label: 'Decided',
        before: 'Guest email required',
        after: 'Guest email required\nApple Pay supported',
      },
      {
        field: 'size',
        label: 'Size',
        before: 'S',
        after: 'M',
      },
    ]);
  });

  it('returns null when the approved summary hash is absent from history (older board)', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form', goal: 'Collect card', by: 'Dewi', at: 1 });
    const oldHash = summaryHash({ goal: 'Old goal', decided: [], open: [], doneWhen: [], size: 'S' });
    // Simulate an older board: summary + approval exist without a matching history entry.
    summariesMap(doc).set(task, {
      task,
      goal: 'Old goal',
      decided: [],
      open: [],
      doneWhen: [],
      size: 'S',
      version: 1,
      hash: oldHash,
      by: 'Dewi',
      at: 10,
    });
    const a = approve(doc, { task, side: 'engineering', person: 'Arif', at: 20 });

    setSummary(doc, {
      task,
      goal: 'New goal',
      decided: [],
      open: [],
      doneWhen: [],
      size: 'S',
      by: 'Dewi',
      byAgent: false,
      at: 30,
    });

    const state = readEpic(doc);
    expect(approvalValid(state, a)).toBe(false);
    expect(stillOkSummaryDiff(state, a)).toBeNull();
  });
});
