// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../../board/connection';

vi.mock('@excalidraw/excalidraw', () => {
  return {
    CaptureUpdateAction: { NEVER: 'NEVER' },
    Excalidraw: ({
      excalidrawAPI,
      renderEmbeddable,
    }: {
      excalidrawAPI?: (api: unknown) => void;
      renderEmbeddable?: (el: unknown) => React.ReactNode;
    }) => {
      const [elements, setElements] = useState<Array<{ id: string; type: string; customData?: Record<string, unknown> }>>([]);
      useEffect(() => {
        excalidrawAPI?.({
          updateScene: ({ elements: next }: { elements?: typeof elements }) => {
            if (next) setElements(next);
          },
          getSceneElements: () => elements,
          onPointerDown: () => () => {},
          onPointerUp: () => () => {},
        });
      }, [excalidrawAPI]);
      return (
        <div data-testid="mock-excalidraw">
          {elements
            .filter((el) => el.type === 'embeddable')
            .map((el) => (
              <div key={el.id}>{renderEmbeddable?.(el)}</div>
            ))}
        </div>
      );
    },
  };
});

import { EpicBoard } from './EpicBoard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function fakeConn(doc: Y.Doc): BoardConnection {
  return {
    doc,
    status: () => 'online',
    onStatus: () => () => {},
  };
}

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

const DEWI: v2.Actor = { person: 'Dewi', side: 'product', hasAgent: true };
const ARIF: v2.Actor = { person: 'Arif', side: 'engineering', hasAgent: true };
const SARI: v2.Actor = { person: 'Sari', side: 'sales', hasAgent: false };

describe('EpicBoard (demoEpic)', () => {
  it('shows Card form UI with 1 open question, Refund with nobody working, Receipt waiting on 2 and 3, and no check/arrow glyphs', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicBoard conn={fakeConn(doc)} me={ARIF} />);

    // Progress & stats
    expect(el.querySelector('[data-testid="progress-label"]')?.textContent).toBe('1 of 5 tasks approved');
    expect(el.querySelector('[data-testid="stat-open-questions"]')?.textContent).toContain('3');

    // Card form UI card shows 1 open question
    const uiCard = el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`);
    expect(uiCard?.textContent).toContain('1 open question');

    // Refund card says "Nobody working on this yet"
    const refundCard = el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.refund}"]`);
    expect(refundCard?.textContent).toContain('Nobody working on this yet');

    // Receipt card says "Approve after 2 and 3"
    const receiptCard = el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.receipt}"]`);
    expect(receiptCard?.textContent).toContain('Approve after 2 and 3');

    // Payments API shows Arif's agent working
    const apiCard = el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.api}"]`);
    expect(apiCard?.textContent).toContain("Arif's agent is working");

    // Needs you for Arif shows "Answer 1 question in Card form UI" (from A3 needsYou), never "Approve Card form UI"
    const needsText = el.querySelector('[data-testid="needs-you-section"]')?.textContent ?? '';
    expect(needsText).toContain('Answer 1 question in Card form UI');
    expect(needsText).not.toContain('Approve Card form UI');

    // Global constraint: no ✓ or → anywhere in rendered UI text
    const text = el.textContent ?? '';
    expect(text).not.toContain('✓');
    expect(text).not.toContain('→');
  });

  it('sales sees Use this disabled with its reason on an unused proposal, and sees New proposal badge after an earlier used one', () => {
    const doc = v2.demoEpic();
    const msgId = v2.addMessage(doc, {
      id: 'm-epic-proposal-2',
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'Updated split with a loyalty step.',
      proposal: {
        tasks: [{ key: 'loyalty', title: 'Loyalty points', goal: 'Award points after payment.' }],
        links: [],
      },
    });

    const el = mount(<EpicBoard conn={fakeConn(doc)} me={SARI} />);
    const card = el.querySelector(`[data-testid="proposal-card-${msgId}"]`)!;
    expect(card).toBeTruthy();

    expect(card.querySelector('[data-testid="new-proposal-badge"]')?.textContent).toContain('New proposal · Review changes');

    const useBtn = card.querySelector<HTMLButtonElement>('[data-testid="use-proposal-button"]')!;
    expect(useBtn.disabled).toBe(true);
    expect(useBtn.title).toContain('Only product or engineering can use a proposal');
    expect(card.querySelector('[data-testid="use-proposal-reason"]')?.textContent).toContain('sales');
  });

  it('product can click Use this on a new proposal to add tasks', () => {
    const doc = v2.demoEpic();
    const msgId = v2.addMessage(doc, {
      id: 'm-epic-proposal-3',
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'One more task.',
      proposal: {
        tasks: [{ key: 'tax', title: 'VAT invoice', goal: 'Include VAT on receipt.' }],
        links: [],
      },
    });

    const el = mount(<EpicBoard conn={fakeConn(doc)} me={DEWI} />);
    const card = el.querySelector(`[data-testid="proposal-card-${msgId}"]`)!;
    const useBtn = card.querySelector<HTMLButtonElement>('[data-testid="use-proposal-button"]')!;
    expect(useBtn.disabled).toBe(false);

    act(() => {
      useBtn.click();
    });

    const after = v2.readEpic(doc);
    expect(after.tasks.some((t) => t.title === 'VAT invoice')).toBe(true);
    expect(card.querySelector('[data-testid="proposal-used-by"]')?.textContent).toContain('Used by Dewi');
  });

  it('opens the brief drawer: sales can edit customer voice, engineering sees Edit disabled with reason', () => {
    const doc = v2.demoEpic();

    // Engineering cannot edit customer voice
    const elEng = mount(<EpicBoard conn={fakeConn(doc)} me={ARIF} />);
    act(() => {
      elEng.querySelector<HTMLButtonElement>('[data-testid="open-brief-button"]')!.click();
    });
    expect(elEng.querySelector('[data-testid="brief-drawer"]')).toBeTruthy();
    expect(elEng.querySelector('[data-testid="customer-voice-text"]')?.textContent).toContain('Customers ask for a receipt by email');
    const engEdit = elEng.querySelector<HTMLButtonElement>('[data-testid="edit-customer-voice"]')!;
    expect(engEdit.disabled).toBe(true);
    expect(engEdit.title).toContain('Only sales or product');

    cleanup?.();
    cleanup = null;

    // Sales can edit customer voice
    const elSales = mount(<EpicBoard conn={fakeConn(doc)} me={SARI} />);
    act(() => {
      elSales.querySelector<HTMLButtonElement>('[data-testid="open-brief-button"]')!.click();
    });
    const salesEdit = elSales.querySelector<HTMLButtonElement>('[data-testid="edit-customer-voice"]')!;
    expect(salesEdit.disabled).toBe(false);
    act(() => {
      salesEdit.click();
    });
    const input = elSales.querySelector<HTMLTextAreaElement>('[data-testid="customer-voice-input"]')!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
      setter.call(input, 'Guest buyers want an instant PDF receipt.');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      elSales.querySelector<HTMLButtonElement>('[data-testid="save-customer-voice"]')!.click();
    });

    expect(v2.readEpic(doc).epic?.customerVoice?.text).toBe('Guest buyers want an instant PDF receipt.');
  });

  it('allows confirming a proposed link for engineering and disables it for sales', () => {
    const doc = v2.demoEpic();
    const elSales = mount(<EpicBoard conn={fakeConn(doc)} me={SARI} />);
    const salesBox = elSales.querySelector('[data-testid="proposed-link-link-api-refund"]')!;
    const salesConfirm = salesBox.querySelectorAll('button')[0]!;
    expect(salesConfirm.disabled).toBe(true);
    expect(salesConfirm.title).toContain('Only product or engineering');

    cleanup?.();
    cleanup = null;

    const elArif = mount(<EpicBoard conn={fakeConn(doc)} me={ARIF} />);
    const arifBox = elArif.querySelector('[data-testid="proposed-link-link-api-refund"]')!;
    const arifConfirm = arifBox.querySelectorAll('button')[0]!;
    expect(arifConfirm.disabled).toBe(false);
    act(() => {
      arifConfirm.click();
    });

    const link = v2.readEpic(doc).links.find((l) => l.id === 'link-api-refund');
    expect(link?.state).toBe('confirmed');
    expect(link?.confirmedBy).toBe('Arif');
  });

  it('calls onOpenTask when clicking a task card or order strip chip', () => {
    const doc = v2.demoEpic();
    const onOpenTask = vi.fn();
    const el = mount(<EpicBoard conn={fakeConn(doc)} me={DEWI} onOpenTask={onOpenTask} />);

    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });
    expect(onOpenTask).toHaveBeenCalledWith(v2.DEMO_IDS.tasks.ui);

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="order-task-1"]')!.click();
    });
    expect(onOpenTask).toHaveBeenCalledWith(v2.DEMO_IDS.tasks.flow);
  });
});
