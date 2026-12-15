import { describe, expect, it } from 'vitest';
import { demoEpic, DEMO_IDS } from '../fixture';
import { createEpicDoc, readEpic } from '../maps';
import { addComponent, addLink, addTask, addThread, addVersion, approve, setSummary } from '../writes';
import { canApproveTask, taskStatus } from './status';

const brief = { title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null };

describe('taskStatus', () => {
  it('returns drafting when there is no summary', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'T1', goal: 'g', by: 'Dewi', at: 1 });
    const res = taskStatus(readEpic(doc), task);
    expect(res).toEqual({
      status: 'drafting',
      waitingOn: [],
      approvals: { product: null, engineering: null },
      next: 'Drafting',
    });
  });

  it('returns in-review and "Next: answer 1 question" when summary exists + 1 open question', () => {
    const s = readEpic(demoEpic());
    const res = taskStatus(s, DEMO_IDS.tasks.ui);
    expect(res.status).toBe('in-review');
    expect(res.waitingOn).toEqual([]);
    expect(res.approvals.product?.person).toBe('Dewi');
    expect(res.approvals.engineering).toBeNull();
    expect(res.next).toBe('Next: answer 1 question');
  });

  it('returns waitingOn [2, 3] and refuses approval when confirmed blockers are not approved', () => {
    const doc = demoEpic();
    // Give Receipt (task 4) a summary and resolve its open question so only blockers remain
    setSummary(doc, { task: DEMO_IDS.tasks.receipt, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi' });
    const s = readEpic(doc);
    // Receipt still has 1 open question in the fixture, but waitingOn is [2, 3]
    const receiptStatus = taskStatus(s, DEMO_IDS.tasks.receipt);
    expect(receiptStatus.waitingOn).toEqual([2, 3]);
    expect(receiptStatus.status).toBe('in-review');

    // Without open questions, next is "Approve after 2 and 3" and approval is refused
    const doc2 = createEpicDoc(brief);
    const t1 = addTask(doc2, { title: 'One', goal: '', by: 'Dewi', at: 1 });
    const t2 = addTask(doc2, { title: 'Two', goal: '', by: 'Dewi', at: 2 });
    const t3 = addTask(doc2, { title: 'Three', goal: '', by: 'Dewi', at: 3 });
    const t4 = addTask(doc2, { title: 'Four', goal: '', by: 'Dewi', at: 4 });
    addLink(doc2, { from: t2, to: t4, by: 'Dewi', byAgent: false, state: 'confirmed', at: 5 });
    addLink(doc2, { from: t3, to: t4, by: 'Dewi', byAgent: false, state: 'confirmed', at: 6 });
    // Proposed link from t1 -> t4 should NOT block approval
    addLink(doc2, { from: t1, to: t4, by: 'Arif', byAgent: true, state: 'proposed', at: 7 });
    setSummary(doc2, { task: t4, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 8 });

    const s2 = readEpic(doc2);
    expect(taskStatus(s2, t4)).toEqual({
      status: 'in-review',
      waitingOn: [2, 3],
      approvals: { product: null, engineering: null },
      next: 'Approve after 2 and 3',
    });
    expect(canApproveTask(s2, t4)).toEqual({ ok: false, why: 'Approve after 2 and 3' });
  });

  it('a product approval is optional: it shows but does not count, "In review · 0 of 1"', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'T1', goal: 'g', by: 'Dewi', at: 1 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 2 });
    approve(doc, { task, side: 'product', person: 'Dewi', at: 3 });
    const res = taskStatus(readEpic(doc), task);
    expect(res.status).toBe('in-review');
    expect(res.approvals.product?.person).toBe('Dewi');
    expect(res.next).toBe('In review · 0 of 1');
    expect(canApproveTask(readEpic(doc), task)).toEqual({ ok: true });
  });

  it('one engineering approval alone approves the task', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'T1', goal: 'g', by: 'Dewi', at: 1 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 2 });
    expect(taskStatus(readEpic(doc), task).next).toBe('In review · 0 of 1');
    approve(doc, { task, side: 'engineering', person: 'Arif', at: 3 });
    const res = taskStatus(readEpic(doc), task);
    expect(res.status).toBe('approved');
    expect(res.approvals).toMatchObject({ product: null, engineering: { person: 'Arif' } });
    expect(res.next).toBe('Approved');
  });

  it('an engineering approval does not approve a task with an open question', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'T1', goal: 'g', by: 'Dewi', at: 1 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 2 });
    approve(doc, { task, side: 'engineering', person: 'Arif', at: 3 });
    addThread(doc, { task, component: null, anchor: null, type: 'question', by: 'Dewi', at: 4 });
    expect(taskStatus(readEpic(doc), task).status).toBe('in-review');
  });

  it('moves from approved back to in-review after a typo version', () => {
    const doc = demoEpic();
    expect(taskStatus(readEpic(doc), DEMO_IDS.tasks.flow).status).toBe('approved');

    addVersion(doc, { component: 'c-flow-notes', text: '# Flow notes\n\n- One screen: the cart!\n', by: 'Dewi', byAgent: true });
    const after = taskStatus(readEpic(doc), DEMO_IDS.tasks.flow);
    expect(after.status).toBe('in-review');
    expect(after.approvals).toEqual({ product: null, engineering: null });
    expect(after.next).toBe('In review · 0 of 1');
  });

  it('does not approve if a blocker has not been approved even if both sides wrote approvals', () => {
    const doc = createEpicDoc(brief);
    const t1 = addTask(doc, { title: 'Blocker', goal: '', by: 'Dewi', at: 1 });
    const t2 = addTask(doc, { title: 'Blocked', goal: '', by: 'Dewi', at: 2 });
    addLink(doc, { from: t1, to: t2, by: 'Dewi', byAgent: false, state: 'confirmed', at: 3 });
    addComponent(doc, { task: t2, type: 'page', title: 'P', file: 'p.html', text: 'x', by: 'Dewi', byAgent: true, at: 4 });
    setSummary(doc, { task: t2, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 5 });
    approve(doc, { task: t2, side: 'product', person: 'Dewi', at: 6 });
    approve(doc, { task: t2, side: 'engineering', person: 'Arif', at: 7 });

    const res = taskStatus(readEpic(doc), t2);
    expect(res.status).toBe('in-review');
    expect(res.waitingOn).toEqual([1]);
    expect(res.next).toBe('Approve after 1');
  });

  it('pluralizes multiple open questions', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'T1', goal: '', by: 'Dewi', at: 1 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 2 });
    addThread(doc, { task, component: null, anchor: null, type: 'question', by: 'Dewi', at: 3 });
    addThread(doc, { task, component: null, anchor: null, type: 'question', by: 'Arif', at: 4 });
    expect(taskStatus(readEpic(doc), task).next).toBe('Next: answer 2 questions');
  });
});
