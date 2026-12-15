import { describe, expect, it } from 'vitest';
import { demoEpic, DEMO_IDS, demoTime } from '../fixture';
import { createEpicDoc, readEpic } from '../maps';
import { addComponent, addLink, addTask, addThread, addVersion, approve, markSeen, setClaim, setSummary, setThreadState, setThreadType } from '../writes';
import { taskStatus } from './status';
import { catchUp, needsYou, openQuestions } from './needs-you';

const brief = { title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null };

describe('openQuestions', () => {
  it('open counts per task card sum to the Open questions stat on the fixture', () => {
    const s = readEpic(demoEpic());
    const total = openQuestions(s);
    const sumPerTask = s.tasks.reduce((acc, t) => acc + openQuestions(s, t.id).length, 0);
    expect(total).toHaveLength(3);
    expect(sumPerTask).toBe(total.length);
  });
});

describe('needsYou', () => {
  it('gives Arif "Answer 1 question in Card form UI" and never "Approve Card form UI"', () => {
    const s = readEpic(demoEpic());
    const items = needsYou(s, { person: 'Arif', side: 'engineering' });
    expect(items[0]).toMatchObject({
      kind: 'answer',
      label: 'Answer 1 question in Card form UI',
      task: DEMO_IDS.tasks.ui,
      thread: DEMO_IDS.thread2,
    });
    expect(items.some((i) => i.kind === 'approve' && i.task === DEMO_IDS.tasks.ui)).toBe(false);
    expect(items.some((i) => i.label.includes('Approve Card form UI'))).toBe(false);
    expect(items.length).toBeLessThanOrEqual(3);
  });

  it('orders: questions to me/my side, approvals I can give now, proposed links, changed-by notices, capped at 3', () => {
    const doc = createEpicDoc(brief);
    const t1 = addTask(doc, { title: 'Task one', goal: '', by: 'Dewi', at: 1 });
    const t2 = addTask(doc, { title: 'Task two', goal: '', by: 'Dewi', at: 2 });
    const c1 = addComponent(doc, { task: t1, type: 'page', title: 'Pay screen', file: 'pay.html', text: 'v1', by: 'Dewi', byAgent: true, at: 3 });
    // Changed by Nia's agent
    addVersion(doc, { component: c1, text: 'v2', by: 'Nia', byAgent: true, at: 4 });
    // Proposed link
    addLink(doc, { from: t1, to: t2, by: 'Arif', byAgent: true, state: 'proposed', at: 5 });
    // Approvable task (t2 has summary, 0 open questions, no confirmed blockers)
    setSummary(doc, { task: t2, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 6 });
    // Question addressed to Dewi's side
    addThread(doc, { task: t1, component: c1, anchor: null, type: 'question', to: { side: 'product' }, by: 'Arif', text: 'Which currency?', at: 7 });

    // Question addressed to Arif's side
    addThread(doc, { task: t1, component: c1, anchor: null, type: 'question', to: { side: 'engineering' }, by: 'Dewi', text: 'Which API?', at: 8 });

    const s = readEpic(doc);
    const top3 = needsYou(s, { person: 'Arif', side: 'engineering' });
    expect(top3.map((i) => i.kind)).toEqual(['answer', 'approve', 'confirm-link']);
    expect(top3[1]!.label).toBe('Approve Task two');
    expect(top3[2]!.label).toBe('Confirm link: Task one before Task two');
  });

  it('asks only engineering people to approve; a product approval is optional and never asked for', () => {
    const doc = createEpicDoc(brief);
    const t = addTask(doc, { title: 'Task one', goal: '', by: 'Dewi', at: 1 });
    setSummary(doc, { task: t, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 2 });
    const kinds = (side: 'product' | 'engineering' | 'sales') => needsYou(readEpic(doc), { person: 'X', side }).map((i) => i.kind);
    expect(kinds('product')).not.toContain('approve');
    expect(kinds('sales')).not.toContain('approve');
    expect(kinds('engineering')).toEqual(['approve']);
    // A product approval does not take the ask away from engineering.
    approve(doc, { task: t, side: 'product', person: 'Dewi', at: 3 });
    expect(kinds('engineering')).toEqual(['approve']);
    approve(doc, { task: t, side: 'engineering', person: 'Arif', at: 4 });
    expect(kinds('engineering')).toEqual([]);
  });

  it('gives Dewi a changed-by notice when Nia\'s agent edits Dewi\'s agent\'s component', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form UI', goal: '', by: 'Dewi', at: 1 });
    const pay = addComponent(doc, { task, type: 'page', title: 'Pay screen', file: 'pay.html', text: 'v1', by: 'Dewi', byAgent: true, at: 2 });
    const v2 = addVersion(doc, { component: pay, text: 'v2', by: 'Nia', byAgent: true, thread: 'th-1', at: 10 })!;

    const s = readEpic(doc);
    const items = needsYou(s, { person: 'Dewi', side: 'product' });
    expect(items).toEqual([
      {
        kind: 'changed-by',
        label: "Changed by Nia's agent · Pay screen",
        task,
        component: pay,
        version: v2,
        thread: 'th-1',
      },
    ]);

    // Marking the version seen clears the notice
    markSeen(doc, 'Dewi', v2, 11);
    expect(needsYou(readEpic(doc), { person: 'Dewi', side: 'product' })).toEqual([]);
  });

  it('Decision 13: an unclaimed question produces no notice for anyone except via Needs you of its addressee', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form UI', goal: '', by: 'Dewi', at: 1 });
    addThread(doc, {
      task,
      component: null,
      anchor: null,
      type: 'question',
      to: { person: 'Arif' },
      by: 'Dewi',
      text: 'Popup or new page?',
      at: 50,
    });

    const s = readEpic(doc);
    // Addressee (Arif) gets it in Needs you
    expect(needsYou(s, { person: 'Arif', side: 'engineering' })).toMatchObject([
      { kind: 'answer', label: 'Answer 1 question in Card form UI' },
    ]);
    // Nobody else gets a notice in Needs you or catchUp.changes
    expect(needsYou(s, { person: 'Dewi', side: 'product' })).toEqual([]);
    expect(needsYou(s, { person: 'Nia', side: 'engineering' })).toEqual([]);
    expect(needsYou(s, { person: 'Sari', side: 'sales' })).toEqual([]);
    expect(catchUp(s, { person: 'Dewi', side: 'product' }, 0).changes).toEqual([]);
    expect(catchUp(s, { person: 'Nia', side: 'engineering' }, 0).changes).toEqual([]);
    expect(catchUp(s, { person: 'Arif', side: 'engineering' }, 0).changes).toEqual([]);
  });

  it('a task-level thread (no component) is a question like any other: asks, blocks approval, claims, resolves', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Receipt', goal: 'g', by: 'Dewi', at: 1 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 2 });
    const th = addThread(doc, { task, component: null, anchor: null, type: 'question', to: { side: 'engineering' }, by: 'Dewi', text: 'Email or SMS?', at: 3 });
    let s = readEpic(doc);
    expect(s.threads[0]).toMatchObject({ id: th, component: null, anchor: null, number: 1 });
    expect(needsYou(s, { person: 'Arif', side: 'engineering' })[0]).toMatchObject({ kind: 'answer', task, thread: th });
    expect(taskStatus(s, task).status).toBe('in-review');

    setClaim(doc, th, { person: 'Arif', device: 'd-arif', at: 4 });
    setThreadType(doc, th, 'decision', { text: 'Email only.', by: 'Arif', at: 5 });
    setThreadState(doc, th, 'resolved');
    s = readEpic(doc);
    expect(s.threads[0]!.claim?.person).toBe('Arif');
    expect(openQuestions(s, task)).toHaveLength(0);
    approve(doc, { task, side: 'engineering', person: 'Arif', at: 6 });
    expect(taskStatus(readEpic(doc), task).status).toBe('approved');
  });

  it('sales never gets approve or confirm-link items in Needs you', () => {
    const s = readEpic(demoEpic());
    const items = needsYou(s, { person: 'Sari', side: 'sales' });
    expect(items.some((i) => i.kind === 'approve' || i.kind === 'confirm-link')).toBe(false);
  });
});

describe('catchUp', () => {
  it('collects needs and per-task changes since a timestamp', () => {
    const s = readEpic(demoEpic());
    const res = catchUp(s, { person: 'Dewi', side: 'product' }, demoTime(10, 24));
    expect(res.needs.length).toBeLessThanOrEqual(3);
    // Task 2 (Card form UI) had Pay screen updated by Arif's agent (10:26), Dewi's decision (10:27), summary (10:28), approval (10:31)
    const task2 = res.changes.find((c) => c.task === 2);
    expect(task2).toBeDefined();
    expect(task2!.lines).toEqual(
      expect.arrayContaining([
        "Changed by Arif's agent · Pay screen",
        "Dewi decided: Guests give an email for the receipt. Logged-in buyers don't.",
        'Dewi updated the summary',
        'Dewi approved (product)',
      ]),
    );
    // Task 1 (Checkout flow) had all its changes before 10:00 -> not in changes
    expect(res.changes.find((c) => c.task === 1)).toBeUndefined();
  });
});
