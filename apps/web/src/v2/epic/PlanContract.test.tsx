// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../../board/connection';
import { BriefPanel } from './BriefPanel';
import { EpicBoard } from './EpicBoard';
import { ProposalCard } from './ProposalCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function fakeConn(doc: Y.Doc): BoardConnection {
  return {
    doc,
    status: () => 'online',
    onStatus: () => () => {},
  };
}

let cleanupFn: (() => void) | null = null;
afterEach(() => {
  cleanupFn?.();
  cleanupFn = null;
});

function mount(node: React.ReactNode): { el: HTMLElement; rerender: (next: React.ReactNode) => void } {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root: Root = createRoot(el);
  act(() => root.render(node));
  cleanupFn = () => {
    act(() => root.unmount());
    el.remove();
  };
  return {
    el,
    rerender: (next: React.ReactNode) => act(() => root.render(next)),
  };
}

function byTestId(root: ParentNode, id: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`Missing data-testid="${id}"`);
  return el;
}

function setFieldValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter?.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function click(el: Element) {
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

const DEWI: v2.Actor = { person: 'Dewi', side: 'product', hasAgent: true };
const ARIF: v2.Actor = { person: 'Arif', side: 'engineering', hasAgent: true };
const SARI: v2.Actor = { person: 'Sari', side: 'sales', hasAgent: false };

describe('M1 · Plan Contract, provenance, dual approval, and planning readiness UI', () => {
  it('shows empty Plan Contract sections and "Plan not agreed yet" on a pre-M1 board', () => {
    const doc = v2.demoEpic();
    const { el } = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} />);

    // Dashboard shows plan readiness separately from task approval count
    const dashPlan = byTestId(el, 'dashboard-plan-status');
    expect(dashPlan.getAttribute('data-plan-status')).toBe('drafting');
    expect(dashPlan.textContent).toContain('Plan: drafting');
    expect(byTestId(el, 'dashboard-plan-next').textContent).toContain('Plan not agreed yet');
    expect(byTestId(el, 'progress-label').textContent).toContain('1 of 5 tasks approved');

    // Top bar shows plan status chip; clicking opens the brief drawer
    const topChip = byTestId(el, 'topbar-plan-status');
    expect(topChip.textContent).toContain('Plan: drafting');
    click(topChip);

    expect(byTestId(el, 'brief-drawer')).toBeTruthy();
    expect(byTestId(el, 'plan-checklist-count').textContent).toContain('3 of 9 filled');
    expect(byTestId(el, 'brief-approach').textContent).toContain('No approach written yet.');
    expect(byTestId(el, 'brief-plan-status').textContent).toContain('Plan not agreed yet');
  });

  it('fills the plan, requires both product and engineering approval, resets on Approach edit with Still OK diff, and ignores Customer Voice edits', () => {
    const doc = v2.demoEpic();
    const { el, rerender } = mount(
      <BriefPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI} onClose={() => {}} />,
    );

    // Fill Plan Contract via Edit plan form
    click(byTestId(el, 'edit-plan-button'));
    setFieldValue(byTestId(el, 'plan-input-successCriteria') as HTMLTextAreaElement, '- [req] Checkout under 30s');
    setFieldValue(byTestId(el, 'plan-input-context') as HTMLTextAreaElement, '- [fact] Legacy flow has 3 redirects');
    setFieldValue(byTestId(el, 'plan-input-scopeIn') as HTMLTextAreaElement, '- Inline card form');
    setFieldValue(byTestId(el, 'plan-input-approach') as HTMLTextAreaElement, '- [inference] Inline card form on cart');
    setFieldValue(byTestId(el, 'plan-input-uncertainty') as HTMLTextAreaElement, '- 3-D Secure popup vs redirect');
    setFieldValue(byTestId(el, 'plan-input-commit-start') as HTMLInputElement, '2026-01-05');
    setFieldValue(byTestId(el, 'plan-input-commit-end') as HTMLInputElement, '2026-01-30');
    setFieldValue(byTestId(el, 'plan-input-commit-period') as HTMLInputElement, 'Sprint 4');
    setFieldValue(byTestId(el, 'plan-input-commit-responsible') as HTMLInputElement, 'Dewi & Arif');
    act(() => {
      byTestId(el, 'plan-edit-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI} onClose={() => {}} />);
    expect(byTestId(el, 'plan-checklist-count').textContent).toContain('9 of 9 filled');
    expect(byTestId(el, 'plan-approve-area').getAttribute('data-plan-status')).toBe('in-review');

    // Product approves -> still in-review
    click(byTestId(el, 'plan-plan-approve-product'));
    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={ARIF} onClose={() => {}} />);
    expect(byTestId(el, 'plan-approve-area').getAttribute('data-plan-status')).toBe('in-review');
    expect(byTestId(el, 'plan-approved-product').textContent).toContain('Dewi');

    // Engineering approves -> agreed
    click(byTestId(el, 'plan-plan-approve-engineering'));
    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={ARIF} onClose={() => {}} />);
    expect(byTestId(el, 'plan-approve-area').getAttribute('data-plan-status')).toBe('agreed');
    expect(byTestId(el, 'brief-plan-status').textContent).toContain('Plan: agreed');

    // Editing Customer Voice does NOT invalidate plan approvals
    v2.setCustomerVoice(doc, { text: 'Buyers want receipts.', by: 'Sari', at: Date.now() }, { by: 'Sari' });
    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={ARIF} onClose={() => {}} />);
    expect(byTestId(el, 'plan-approve-area').getAttribute('data-plan-status')).toBe('agreed');

    // Editing Approach resets both approvals and shows Still OK diff
    click(byTestId(el, 'edit-plan-button'));
    setFieldValue(byTestId(el, 'plan-input-approach') as HTMLTextAreaElement, '- [inference] Hosted iframe card form');
    act(() => {
      byTestId(el, 'plan-edit-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={ARIF} onClose={() => {}} />);
    expect(byTestId(el, 'plan-approve-area').getAttribute('data-plan-status')).toBe('in-review');
    const staleEng = byTestId(el, 'plan-stale-engineering');
    expect(staleEng.textContent).toContain('Changed since Arif approved');
    const diff = byTestId(staleEng, 'still-ok-plan-diff');
    expect(diff.getAttribute('data-plan-field')).toBe('approach');
    expect(diff.textContent).toContain('Plan · Approach');

    // Sales cannot approve either slot
    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={SARI} onClose={() => {}} />);
    expect((byTestId(el, 'plan-plan-still-ok-product') as HTMLButtonElement).disabled).toBe(true);
    expect((byTestId(el, 'plan-plan-still-ok-engineering') as HTMLButtonElement).disabled).toBe(true);
    expect(byTestId(el, 'plan-approve-reason-product').textContent).toContain('sales');
  });

  it('renders provenance chips, lets a person change kind, and opens a referenced attachment', () => {
    const doc = v2.demoEpic();
    v2.addAttachment(doc, {
      target: 'epic',
      name: 'spec.md',
      mime: 'text/markdown',
      size: 16,
      encoding: 'utf8',
      content: '# Spec\nDetails.',
      addedBy: 'Dewi',
      byAgent: false,
      addedAt: 100,
    });
    v2.setEpic(doc, {
      context: '- [inference] Legacy flow uses 3 redirects (source: spec.md)',
      by: 'Dewi',
      byAgent: true,
      at: 110,
    });

    const { el, rerender } = mount(
      <BriefPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI} onClose={() => {}} />,
    );

    const ctx = byTestId(el, 'brief-context');
    const chip = byTestId(ctx, 'provenance-chip');
    expect(chip.getAttribute('data-provenance-kind')).toBe('inference');
    expect(chip.textContent).toBe('inference');

    // Clicking the source attachment button opens AttachmentViewer
    const srcBtn = ctx.querySelector<HTMLButtonElement>('[data-action="open-provenance-source"]')!;
    expect(srcBtn.textContent).toBe('spec.md');
    click(srcBtn);
    expect(byTestId(document.body, 'attachment-viewer').textContent).toContain('Details.');

    // Person changes kind from inference -> fact
    const select = byTestId(ctx, 'provenance-kind-select') as HTMLSelectElement;
    setFieldValue(select, 'fact');
    rerender(<BriefPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI} onClose={() => {}} />);
    expect(v2.readEpic(doc).epic?.context).toBe('- [fact] Legacy flow uses 3 redirects (source: spec.md)');
    expect(byTestId(byTestId(el, 'brief-context'), 'provenance-chip').getAttribute('data-provenance-kind')).toBe(
      'fact',
    );
  });

  it('warns on ProposalCard before plan is agreed without blocking Use this, and hides warning once agreed', () => {
    const doc = v2.demoEpic();
    const msgId = v2.addMessage(doc, {
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'Split proposal',
      proposal: {
        tasks: [{ key: '1', title: 'New task', goal: 'Do thing' }],
        links: [],
      },
      at: Date.now(),
    });
    const state1 = v2.readEpic(doc);
    const msg = state1.messages.find((m) => m.id === msgId)!;

    const { el, rerender } = mount(
      <ProposalCard doc={doc} state={state1} message={msg} actor={DEWI} isNewest isRevision={false} />,
    );
    expect(byTestId(el, 'proposal-plan-warning').textContent).toContain('Plan not agreed yet');
    expect((byTestId(el, 'use-proposal-button') as HTMLButtonElement).disabled).toBe(false);

    // Agree the plan -> warning disappears
    v2.setEpic(doc, { approach: 'Direct', by: 'Dewi', byAgent: false, at: Date.now() });
    v2.approvePlan(doc, { side: 'product', person: 'Dewi' });
    v2.approvePlan(doc, { side: 'engineering', person: 'Arif' });
    rerender(
      <ProposalCard doc={doc} state={v2.readEpic(doc)} message={msg} actor={DEWI} isNewest isRevision={false} />,
    );
    expect(el.querySelector('[data-testid="proposal-plan-warning"]')).toBeNull();
  });
});
