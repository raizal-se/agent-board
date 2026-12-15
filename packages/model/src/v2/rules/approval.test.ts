import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { demoEpic, DEMO_IDS } from '../fixture';
import { createEpicDoc, readEpic } from '../maps';
import { addComponent, addLink, addTask, addThread, addVersion, approve, setSummary } from '../writes';
import { approvalValid, staleApprovals, stillOkDiff } from './approval';
import { canApproveTask } from './status';

const brief = { title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null };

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

describe('approvalValid and stillOkDiff', () => {
  it('validates approvals on Checkout flow in the demo fixture', () => {
    const s = readEpic(demoEpic());
    const flowApprovals = s.approvals.filter((a) => a.task === DEMO_IDS.tasks.flow);
    expect(flowApprovals).toHaveLength(2);
    for (const a of flowApprovals) {
      expect(approvalValid(s, a)).toBe(true);
      expect(stillOkDiff(s, a)).toEqual([]);
    }
  });

  it('invalidates approvals on a typo version and returns the one change in stillOkDiff', () => {
    const doc = demoEpic();
    const c = 'c-flow-notes';
    const beforeText = readEpic(doc).versions['v-flow-notes-1']!.text;
    const afterText = beforeText.replace('One screen', 'One single screen');
    addVersion(doc, { component: c, text: afterText, by: 'Dewi', byAgent: true, at: 999999 });

    const s = readEpic(doc);
    const flowApprovals = s.approvals.filter((a) => a.task === DEMO_IDS.tasks.flow);
    expect(flowApprovals).toHaveLength(2);
    for (const a of flowApprovals) {
      expect(approvalValid(s, a)).toBe(false);
      expect(stillOkDiff(s, a)).toEqual([{ component: c, before: beforeText, after: afterText }]);
    }
    expect(staleApprovals(s, DEMO_IDS.tasks.flow)).toHaveLength(2);
  });

  it('invalidates approval when the summary changes', () => {
    const doc = demoEpic();
    setSummary(doc, {
      task: DEMO_IDS.tasks.flow,
      goal: 'Updated goal',
      decided: ['The buyer never leaves the cart screen'],
      open: [],
      doneWhen: ['Every step has a screen'],
      size: 'S',
      by: 'Dewi',
    });
    const s = readEpic(doc);
    for (const a of s.approvals.filter((x) => x.task === DEMO_IDS.tasks.flow)) {
      expect(approvalValid(s, a)).toBe(false);
    }
  });

  it('Review Focus 4: merged offline version invalidates approval and stillOkDiff shows the diff against approved heads', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Pay', goal: 'g', by: 'Dewi', at: 1 });
    const comp = addComponent(doc, { task, type: 'page', title: 'Pay screen', file: 'pay.html', text: '<p>Pay</p>', by: 'Dewi', byAgent: true, at: 2 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: ['works'], size: 'S', by: 'Dewi', at: 3 });
    approve(doc, { task, side: 'product', person: 'Dewi', at: 4 });
    approve(doc, { task, side: 'engineering', person: 'Arif', at: 5 });

    const online = copyOf(doc);
    const offline = copyOf(doc);

    // Offline person makes an edit hours later while disconnected
    addVersion(offline, { component: comp, text: '<p>Pay now</p>', by: 'Arif', byAgent: true, at: 100_000 });

    syncBoth(online, offline);

    for (const d of [online, offline]) {
      const s = readEpic(d);
      const approvals = s.approvals.filter((a) => a.task === task);
      expect(approvals).toHaveLength(2);
      for (const a of approvals) {
        expect(approvalValid(s, a)).toBe(false);
        expect(stillOkDiff(s, a)).toEqual([{ component: comp, before: '<p>Pay</p>', after: '<p>Pay now</p>' }]);
      }
    }
  });

  it('handles a new component added or a component deleted (gone) after approval', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Pay', goal: 'g', by: 'Dewi', at: 1 });
    const c1 = addComponent(doc, { task, type: 'markdown', title: 'Notes', file: 'notes.md', text: 'hello', by: 'Dewi', byAgent: true, at: 2 });
    setSummary(doc, { task, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 3 });
    const a = approve(doc, { task, side: 'product', person: 'Dewi', at: 4 });

    // Delete c1 (gone version) and add c2
    addVersion(doc, { component: c1, text: '', gone: true, by: 'Arif', byAgent: true, at: 5 });
    const c2 = addComponent(doc, { task, type: 'page', title: 'New', file: 'new.html', text: '<h1>Hi</h1>', by: 'Arif', byAgent: true, at: 6 });

    const s = readEpic(doc);
    expect(approvalValid(s, a)).toBe(false);
    expect(stillOkDiff(s, a)).toEqual([
      { component: c1, before: 'hello', after: '' },
      { component: c2, before: '', after: '<h1>Hi</h1>' },
    ]);
  });
});

describe('canApproveTask', () => {
  it('refuses when there is no summary, open questions, or unapproved blockers', () => {
    const doc = createEpicDoc(brief);
    const t1 = addTask(doc, { title: 'First', goal: 'g', by: 'Dewi', at: 1 });
    const t2 = addTask(doc, { title: 'Second', goal: 'g', by: 'Dewi', at: 2 });
    const t3 = addTask(doc, { title: 'Third', goal: 'g', by: 'Dewi', at: 3 });
    addLink(doc, { from: t1, to: t3, by: 'Dewi', byAgent: false, state: 'confirmed', at: 4 });
    addLink(doc, { from: t2, to: t3, by: 'Dewi', byAgent: false, state: 'confirmed', at: 5 });

    // No summary
    expect(canApproveTask(readEpic(doc), t3)).toEqual({ ok: false, why: 'Draft a summary before approving.' });

    // Summary exists, but blockers 1 and 2 are not approved
    setSummary(doc, { task: t3, goal: 'g', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 6 });
    expect(canApproveTask(readEpic(doc), t3)).toEqual({ ok: false, why: 'Approve after 1 and 2' });

    // Open question takes precedence as actionable next step
    addThread(doc, { task: t3, component: null, anchor: null, type: 'question', by: 'Dewi', text: 'Why?', at: 7 });
    expect(canApproveTask(readEpic(doc), t3)).toEqual({ ok: false, why: 'Next: answer 1 question' });
  });
});
