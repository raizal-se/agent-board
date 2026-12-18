// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { SummaryPanel } from './SummaryPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DEWI: v2.Actor = { person: 'Dewi', side: 'product', hasAgent: true };
const ARIF: v2.Actor = { person: 'Arif', side: 'engineering', hasAgent: true };
const SARI: v2.Actor = { person: 'Sari', side: 'sales', hasAgent: false };

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(node: React.ReactNode): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(node));
  cleanup = () => {
    act(() => root.unmount());
    el.remove();
  };
  return el;
}

describe('E2 · SummaryPanel and approvals', () => {
  it('renders summary sections and disables Approve with "Next: answer 1 question" on Card form UI', () => {
    const doc = v2.demoEpic();
    const el = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.ui} me={ARIF} />);

    // Summary sections (brief §6).
    expect(el.textContent).toContain('The buyer pays by card on the cart screen, without a new page.');
    expect(el.textContent).toContain('Guests give an email for the receipt');
    expect(el.textContent).toContain('Does 3-D Secure open in a popup or a new page?');
    expect(el.textContent).toContain('Pays on the cart screen');
    expect(el.textContent).toContain('M');

    // Two approval slots: Product and Engineering.
    const productSlot = el.querySelector('[data-approval-slot="product"]')!;
    const engSlot = el.querySelector('[data-approval-slot="engineering"]')!;
    expect(productSlot.textContent).toContain('Product');
    expect(productSlot.textContent).toContain('Dewi');
    expect(productSlot.getAttribute('data-slot-state')).toBe('approved');

    expect(engSlot.textContent).toContain('Engineering');
    const approveBtn = engSlot.querySelector('button[data-action="approve"]') as HTMLButtonElement;
    expect(approveBtn).not.toBeNull();
    expect(approveBtn.disabled).toBe(true);
    expect(engSlot.textContent).toContain('Next: answer 1 question');
    expect(approveBtn.title).toBe('Next: answer 1 question');

    // Engineering is the one required approval; product is optional.
    expect(engSlot.getAttribute('data-required')).toBe('true');
    expect(productSlot.getAttribute('data-required')).toBe('false');
    expect(el.querySelector('[data-testid="slot-need-engineering"]')?.textContent).toContain('required');
    expect(el.querySelector('[data-testid="slot-need-product"]')?.textContent).toContain('optional');

    // Brief §9: no Unicode checkmarks or arrows.
    expect(el.textContent).not.toMatch(/[✓→]/);
  });

  it('shows exact permission reasons from can() for sales and wrong-side approvers', () => {
    const doc = v2.demoEpic();
    const salesEl = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.ui} me={SARI} />);

    const engApprove = salesEl.querySelector('[data-approval-slot="engineering"] button[data-action="approve"]') as HTMLButtonElement;
    expect(engApprove.disabled).toBe(true);
    expect(engApprove.title).toBe('Only product or engineering can approve. You joined as sales.');

    const editBtn = salesEl.querySelector('button[data-action="edit-summary"]') as HTMLButtonElement;
    expect(editBtn.disabled).toBe(true);
    expect(editBtn.title).toBe('Only product or engineering can edit the summary. You joined as sales.');

    cleanup?.();
    cleanup = null;

    const prodEl = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.ui} me={DEWI} />);
    const engSlotBtn = prodEl.querySelector('[data-approval-slot="engineering"] button[data-action="approve"]') as HTMLButtonElement;
    expect(engSlotBtn.disabled).toBe(true);
    expect(engSlotBtn.title).toBe('Only engineering can fill the engineering approval slot. You joined as product.');
    const tipWrap = engSlotBtn.closest('.v2-disabled-tip') as HTMLElement;
    expect(tipWrap).not.toBeNull();
    expect(tipWrap.tabIndex).toBe(0);
    expect(tipWrap.getAttribute('data-tooltip')).toBe('Only engineering can fill the engineering approval slot. You joined as product.');
  });

  it('disables Approve with "Approve after 2 and 3" when confirmed blockers are not approved', () => {
    const doc = v2.demoEpic();
    // Resolve Receipt's open question and give it a summary so blockers are the only thing left.
    v2.setThreadState(doc, 'th-receipt-1', 'resolved');
    v2.setSummary(doc, {
      task: v2.DEMO_IDS.tasks.receipt,
      goal: 'Every buyer gets a receipt.',
      decided: [],
      open: [],
      doneWhen: ['Receipt sent'],
      size: 'S',
      by: 'Dewi',
    });

    const el = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.receipt} me={DEWI} />);
    const prodApprove = el.querySelector('[data-approval-slot="product"] button[data-action="approve"]') as HTMLButtonElement;
    expect(prodApprove.disabled).toBe(true);
    expect(prodApprove.title).toBe('Approve after 2 and 3');
    expect(el.textContent).toContain('Approve after 2 and 3');
  });

  it('shows before/after diff after an edit resets approval and Still OK re-approves with new heads (Review Focus 4)', () => {
    // Simulate two offline copies merging a typo fix after both approvals on Checkout flow.
    const doc = v2.demoEpic();
    const offline = new Y.Doc();
    Y.applyUpdate(offline, Y.encodeStateAsUpdate(doc));

    const newVersionId = v2.addVersion(offline, {
      component: 'c-flow-notes',
      text: '# Flow notes\n\n- One screen: the cart.\n- No saved cards in v1.\n',
      by: 'Arif',
      byAgent: true,
    })!;
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(offline));

    const el = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.flow} me={DEWI} />);

    // Both approvals were invalidated by the merged edit; Dewi sees the before/after diff and Still OK.
    const prodSlot = el.querySelector('[data-approval-slot="product"]')!;
    expect(prodSlot.getAttribute('data-slot-state')).toBe('stale');

    const diff = prodSlot.querySelector('[data-testid="still-ok-diff"]')!;
    expect(diff).not.toBeNull();
    expect(diff.textContent).toContain('Flow notes');
    expect(diff.textContent).toContain('No saved cards in this version.');
    expect(diff.textContent).toContain('No saved cards in v1.');

    const stillOkBtn = prodSlot.querySelector('button[data-action="still-ok"]') as HTMLButtonElement;
    expect(stillOkBtn).not.toBeNull();
    expect(stillOkBtn.disabled).toBe(false);

    // One-click Still OK re-approves and stores the new heads.
    act(() => stillOkBtn.click());

    const after = v2.readEpic(doc);
    const prodApproval = after.approvals.find((a) => a.task === v2.DEMO_IDS.tasks.flow && a.side === 'product')!;
    expect(prodApproval.heads['c-flow-notes']).toBe(newVersionId);
    expect(v2.approvalValid(after, prodApproval)).toBe(true);
    expect(prodSlot.getAttribute('data-slot-state')).toBe('approved');
  });

  it('lets product or engineering edit the summary by hand', () => {
    const doc = v2.demoEpic();
    const el = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.ui} me={DEWI} />);

    const editBtn = el.querySelector('button[data-action="edit-summary"]') as HTMLButtonElement;
    act(() => editBtn.click());

    const goalInput = el.querySelector('textarea[name="goal"]') as HTMLTextAreaElement;
    expect(goalInput).not.toBeNull();
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(goalInput, 'Updated card payment goal.');
      goalInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const form = el.querySelector('form[data-testid="summary-edit-form"]') as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const after = v2.readEpic(doc);
    expect(after.summaries[v2.DEMO_IDS.tasks.ui]?.goal).toBe('Updated card payment goal.');
  });

  it('shows the short summary first, as a one-line field with a counter, and saves it', () => {
    const doc = v2.demoEpic();
    const el = mount(<SummaryPanel doc={doc} taskId={v2.DEMO_IDS.tasks.ui} me={DEWI} />);

    // View: the short summary is the first section.
    const firstHeading = el.querySelector('.v2-summary-section h3')!;
    expect(firstHeading.textContent).toBe('Short summary');
    expect(el.querySelector('[data-testid="summary-short"]')?.textContent).toContain(
      v2.readEpic(doc).summaries[v2.DEMO_IDS.tasks.ui]!.short!,
    );

    act(() => (el.querySelector('button[data-action="edit-summary"]') as HTMLButtonElement).click());

    const form = el.querySelector('form[data-testid="summary-edit-form"]') as HTMLFormElement;
    const firstField = form.querySelector('input, textarea, select') as HTMLInputElement;
    expect(firstField.name).toBe('short');
    expect(firstField.tagName).toBe('INPUT');
    expect(firstField.maxLength).toBe(v2.SHORT_SUMMARY_MAX);

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(firstField, 'Pay by card on the cart screen.');
      firstField.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(el.querySelector('[data-testid="short-summary-count"]')?.textContent).toBe(`31/${v2.SHORT_SUMMARY_MAX}`);

    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(v2.readEpic(doc).summaries[v2.DEMO_IDS.tasks.ui]?.short).toBe('Pay by card on the cart screen.');
  });

  it('hides the short summary section when the summary has none (old summaries)', () => {
    const doc = new Y.Doc();
    v2.setSummary(doc, { task: 't-old', goal: 'An old goal.', decided: [], open: [], doneWhen: [], size: null, by: 'Dewi' });
    const el = mount(<SummaryPanel doc={doc} taskId="t-old" me={DEWI} />);
    expect(el.querySelector('[data-testid="summary-short"]')).toBeNull();
    expect(el.textContent).toContain('An old goal.');
    expect(el.querySelector('[data-testid="summary-byline"]')?.textContent).toContain('Summary by Dewi');
  });

  it('T0.2: shows "Draft by X\'s agent" for agent summaries and "Edited by X" after a web form edit', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    v2.setSummary(doc, {
      task: taskId,
      goal: 'Agent drafted goal.',
      decided: [],
      open: [],
      doneWhen: ['Done'],
      size: 'M',
      by: 'Dewi',
      byAgent: true,
    });
    const el = mount(<SummaryPanel doc={doc} taskId={taskId} me={ARIF} />);
    expect(el.querySelector('[data-testid="summary-byline"]')?.textContent).toContain("Draft by Dewi's agent");

    // Arif edits in the web form -> marked byAgent: false and header updates to "Edited by Arif".
    act(() => (el.querySelector('button[data-action="edit-summary"]') as HTMLButtonElement).click());
    const goalInput = el.querySelector('textarea[name="goal"]') as HTMLTextAreaElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(goalInput, 'Human edited goal.');
      goalInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const form = el.querySelector('form[data-testid="summary-edit-form"]') as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(v2.readEpic(doc).summaries[taskId]?.byAgent).toBe(false);
    expect(el.querySelector('[data-testid="summary-byline"]')?.textContent).toContain('Edited by Arif');
  });

  it('T0.1: Still OK shows a field-level summary diff when the summary changes after approval', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.flow;
    const before = v2.readEpic(doc).summaries[taskId]!;
    v2.setSummary(doc, {
      task: taskId,
      short: before.short,
      goal: 'One-screen checkout with Apple Pay.',
      decided: [...before.decided, 'Support Apple Pay'],
      open: before.open,
      doneWhen: before.doneWhen,
      size: 'M',
      by: 'Dewi',
      byAgent: true,
    });

    const el = mount(<SummaryPanel doc={doc} taskId={taskId} me={ARIF} />);
    const engSlot = el.querySelector('[data-approval-slot="engineering"]')!;
    expect(engSlot.getAttribute('data-slot-state')).toBe('stale');

    const summaryDiffs = [...engSlot.querySelectorAll('[data-testid="still-ok-summary-diff"]')];
    expect(summaryDiffs.map((d) => d.getAttribute('data-summary-field'))).toEqual(['goal', 'decided', 'size']);
    expect(engSlot.textContent).toContain('Summary · Goal');
    expect(engSlot.textContent).toContain('One-screen checkout with Apple Pay.');
    expect(engSlot.textContent).toContain('Summary · Decided');
    expect(engSlot.textContent).toContain('Support Apple Pay');
    expect(engSlot.textContent).toContain('Summary · Size');
    expect(engSlot.textContent).not.toContain('The summary changed.');
  });

  it('T0.1: Still OK falls back to "The summary changed." when an older board has no summary history', () => {
    const doc = v2.createEpicDoc({ title: 'Old', problem: 'p', goal: 'g', limits: 'l', customerVoice: null });
    const taskId = v2.addTask(doc, { title: 'Task 1', goal: 'g', by: 'Dewi', at: 1 });
    const oldHash = v2.summaryHash({ goal: 'Legacy goal', decided: [], open: [], doneWhen: [], size: 'S' });
    v2.summariesMap(doc).set(taskId, {
      task: taskId,
      goal: 'Legacy goal',
      decided: [],
      open: [],
      doneWhen: [],
      size: 'S',
      version: 1,
      hash: oldHash,
      by: 'Dewi',
      at: 2,
    });
    v2.approve(doc, { task: taskId, side: 'engineering', person: 'Arif', at: 3 });
    v2.setSummary(doc, {
      task: taskId,
      goal: 'Updated goal',
      decided: [],
      open: [],
      doneWhen: [],
      size: 'S',
      by: 'Dewi',
      byAgent: false,
      at: 4,
    });

    const el = mount(<SummaryPanel doc={doc} taskId={taskId} me={ARIF} />);
    const engSlot = el.querySelector('[data-approval-slot="engineering"]')!;
    expect(engSlot.getAttribute('data-slot-state')).toBe('stale');
    expect(engSlot.querySelectorAll('[data-testid="still-ok-summary-diff"]')).toHaveLength(0);
    expect(engSlot.textContent).toContain('The summary changed.');
  });
});
