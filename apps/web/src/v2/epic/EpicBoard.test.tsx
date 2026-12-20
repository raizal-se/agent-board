// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../../board/connection';

import { EMPTY_VIEW, type Session } from '../../peer/session';
import { EpicBoard } from './EpicBoard';
import { pageThumbStyle, taskCardDescription } from './TaskCard';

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
  it('matches the design: waiting chips, order numbers in the map legend, and "to their agent" in chat', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
    const chip = (task: string) =>
      el.querySelector(`[data-testid="task-card-${task}"] [data-testid="task-status-chip"]`)?.textContent;

    expect(chip(v2.DEMO_IDS.tasks.flow)).toBe('Approved');
    expect(chip(v2.DEMO_IDS.tasks.receipt)).toBe('Waiting on 2 tasks');
    expect(chip(v2.DEMO_IDS.tasks.refund)).toBe('Waiting on Receipt');
    // Card form UI has only Dewi's optional product approval: it still needs the one engineering approval.
    expect(chip(v2.DEMO_IDS.tasks.ui)).toBe('In review · 0 of 1');
    expect(
      el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"] [data-testid="task-approvals-needed"]`)?.textContent,
    ).toBe('Engineering to approve');

    // The task order lives in the legend (the brief dropped the design's "Longest path").
    const legend = el.querySelector('[data-testid="map-legend"]')!;
    expect(legend.querySelector('[data-testid="order-task-1"]')).not.toBeNull();
    expect(legend.textContent).not.toContain('Longest path');

    // One arrow per link; the suggested one is dashed.
    const arrows = el.querySelectorAll('[data-testid="task-map"] path[data-link]');
    expect(arrows).toHaveLength(6);
    expect(el.querySelectorAll('path[data-state="proposed"][stroke-dasharray]')).toHaveLength(1);

    // A page cover renders at its task-board box size (420 x 360) and scales to the preview width.
    const thumb = el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"] [data-testid="page-thumb"]`);
    expect(thumb?.getAttribute('data-scale')).toBe((180 / 420).toFixed(3));
    const frame = thumb?.querySelector('iframe') as HTMLIFrameElement | null;
    expect(frame?.style.width).toBe('420px');
    expect(frame?.style.height).toBe('360px');

    // Never guess pronouns.
    const chat = el.querySelector('[data-testid="epic-chat-messages"]')?.textContent ?? '';
    expect(chat).not.toMatch(/\b(her|his) agent\b/);
  });

  it('shows Card form UI with 1 open question, Refund with nobody working, Receipt waiting on 2 and 3, and no check/arrow glyphs', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);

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

    // Payments API shows Arif's agent working and real ellipsis on writing tag
    const apiCard = el.querySelector(`[data-testid="task-card-${v2.DEMO_IDS.tasks.api}"]`);
    expect(apiCard?.textContent).toContain("Arif's agent is working");
    expect(apiCard?.querySelector('[data-testid="writing-tag"]')?.textContent).toBe('writing…');

    // Presence without a peer session counts only the current viewer
    expect(el.querySelector('[data-testid="live-status"]')?.textContent).toBe('Live · 1 here');

    // Needs you for Arif shows "Answer 1 question in Card form UI" (from A3 needsYou), never "Approve Card form UI"
    const needsText = el.querySelector('[data-testid="needs-you-section"]')?.textContent ?? '';
    expect(needsText).toContain('Answer 1 question in Card form UI');
    expect(needsText).not.toContain('Approve Card form UI');

    // Global constraint: no ✓ or → anywhere in rendered UI text
    const text = el.textContent ?? '';
    expect(text).not.toContain('✓');
    expect(text).not.toContain('→');
  });

  it('keeps an unknown viewer read-only with the connecting tooltip on every write', () => {
    const doc = v2.demoEpic();
    const propId = v2.addMessage(doc, {
      id: 'm-epic-prop-ro',
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'Another split.',
      proposal: { tasks: [{ key: 'x', title: 'New task', goal: 'Goal' }], links: [] },
    });

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} />);
    const expectedWhy = 'Connecting… you can look around, but not change anything yet.';

    // Chat composer disabled
    const sendBtn = el.querySelector<HTMLButtonElement>('[data-testid="epic-chat-send"]')!;
    expect(sendBtn.disabled).toBe(true);
    expect(sendBtn.title).toBe(expectedWhy);

    // Proposal Use this disabled
    const useBtn = el.querySelector<HTMLButtonElement>(`[data-testid="proposal-card-${propId}"] [data-testid="use-proposal-button"]`)!;
    expect(useBtn.disabled).toBe(true);
    expect(useBtn.title).toBe(expectedWhy);

    // Proposed link Confirm and No disabled
    const linkBtns = el.querySelectorAll<HTMLButtonElement>('[data-testid="proposed-link-link-api-refund"] button');
    expect(linkBtns[0]!.disabled).toBe(true);
    expect(linkBtns[0]!.title).toBe(expectedWhy);
    expect(linkBtns[1]!.disabled).toBe(true);
    expect(linkBtns[1]!.title).toBe(expectedWhy);

    // Brief customer voice Edit disabled
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="open-brief-button"]')!.click();
    });
    const voiceEdit = el.querySelector<HTMLButtonElement>('[data-testid="edit-customer-voice"]')!;
    expect(voiceEdit.disabled).toBe(true);
    expect(voiceEdit.title).toBe(expectedWhy);
  });

  it('replaces older unused proposals and applies a revised 5-task split with 2 new titles without duplicating existing tasks (7 total, not 10)', () => {
    const doc = v2.demoEpic();
    // Intermediate unused proposal that will be superseded
    const olderId = v2.addMessage(doc, {
      id: 'm-epic-prop-older',
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'Intermediate split.',
      proposal: {
        tasks: [{ key: 'tmp', title: 'Temporary task', goal: 'Superseded.' }],
        links: [],
      },
    });
    // Newest revised 5-task split: 3 existing titles + 2 new titles
    const revisedId = v2.addMessage(doc, {
      id: 'm-epic-prop-revised',
      thread: 'epic',
      by: 'Dewi',
      byAgent: true,
      to: 'thread',
      text: 'Revised 5-task split.',
      proposal: {
        tasks: [
          { key: 'flow', title: 'Checkout flow', goal: 'Keep existing.' },
          { key: 'ui', title: 'Card form UI', goal: 'Keep existing.' },
          { key: 'api', title: 'Payments API', goal: 'Keep existing.' },
          { key: 'apple-pay', title: 'Apple Pay', goal: 'One-tap Apple Pay.' },
          { key: 'fraud', title: 'Fraud checks', goal: 'Block stolen cards.' },
        ],
        links: [
          { from: 'api', to: 'apple-pay' },
          { from: 'fraud', to: 'api' },
        ],
      },
    });

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} />);

    // Older unused proposal shows "Replaced by a newer split" and no Use this button
    const olderCard = el.querySelector(`[data-testid="proposal-card-${olderId}"]`)!;
    expect(olderCard.querySelector('[data-testid="proposal-replaced"]')?.textContent).toBe('Replaced by a newer split');
    expect(olderCard.querySelector('[data-testid="use-proposal-button"]')).toBeNull();

    // Newest revised proposal shows diff: 2 new, 2 no longer in split, 3 unchanged
    const revisedCard = el.querySelector(`[data-testid="proposal-card-${revisedId}"]`)!;
    expect(revisedCard.querySelector('[data-testid="proposal-diff-new"]')?.textContent).toContain('Apple Pay');
    expect(revisedCard.querySelector('[data-testid="proposal-diff-new"]')?.textContent).toContain('Fraud checks');
    expect(revisedCard.querySelector('[data-testid="proposal-diff-removed"]')?.textContent).toContain('Receipt');
    expect(revisedCard.querySelector('[data-testid="proposal-diff-removed"]')?.textContent).toContain('Refund in one tap');
    expect(revisedCard.querySelector('[data-testid="proposal-diff-unchanged"]')?.textContent).toContain('Unchanged (3)');

    // Clicking Use this adds only the 2 new tasks (7 total, not 10) and keeps Receipt & Refund
    act(() => {
      revisedCard.querySelector<HTMLButtonElement>('[data-testid="use-proposal-button"]')!.click();
    });

    const after = v2.readEpic(doc);
    expect(after.tasks).toHaveLength(7);
    expect(after.tasks.map((t) => t.title)).toContain('Apple Pay');
    expect(after.tasks.map((t) => t.title)).toContain('Fraud checks');
    expect(after.tasks.map((t) => t.title)).toContain('Receipt');
    expect(after.tasks.map((t) => t.title)).toContain('Refund in one tap');
    expect(revisedCard.querySelector('[data-testid="proposal-used-by"]')?.textContent).toContain('Used by Dewi');
  });

  it('disables Confirm on a proposed link that would create a loop with confirmed links', () => {
    const doc = v2.demoEpic();
    const loopLinkId = v2.addLink(doc, {
      id: 'link-loop',
      from: v2.DEMO_IDS.tasks.refund,
      to: v2.DEMO_IDS.tasks.flow,
      by: 'Arif',
      byAgent: true,
    });

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
    const box = el.querySelector(`[data-testid="proposed-link-${loopLinkId}"]`)!;
    const confirmBtn = box.querySelectorAll('button')[0]!;
    expect(confirmBtn.disabled).toBe(true);
    expect(confirmBtn.title).toContain('This would make a loop:');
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

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={SARI} />);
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

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} />);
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
    const elEng = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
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
    const elSales = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={SARI} />);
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
    const elSales = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={SARI} />);
    const salesBox = elSales.querySelector('[data-testid="proposed-link-link-api-refund"]')!;
    const salesConfirm = salesBox.querySelectorAll('button')[0]!;
    expect(salesConfirm.disabled).toBe(true);
    expect(salesConfirm.title).toContain('Only product or engineering');

    cleanup?.();
    cleanup = null;

    const elArif = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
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
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} onOpenTask={onOpenTask} />);

    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });
    expect(onOpenTask).toHaveBeenCalledWith(v2.DEMO_IDS.tasks.ui);

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="order-task-1"]')!.click();
    });
    expect(onOpenTask).toHaveBeenCalledWith(v2.DEMO_IDS.tasks.flow);
  });

  it('zooms only the map: − / % / + control, Ctrl + wheel over the map, ⌘ = / - / 0, and a card still opens', () => {
    const doc = v2.demoEpic();
    const onOpenTask = vi.fn();
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} onOpenTask={onOpenTask} />);
    const view = el.querySelector<HTMLElement>('[data-testid="task-map-view"]')!;
    const stage = view.querySelector<HTMLElement>('.ep-map-stage')!;
    const zoom = () => Number(view.dataset.zoom);
    const pct = () => el.querySelector('[data-testid="map-zoom-fit"]')!.textContent;

    expect(zoom()).toBe(1);
    expect(pct()).toBe('100%');

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="map-zoom-in"]')!.click());
    expect(zoom()).toBeCloseTo(1.2);
    expect(pct()).toBe('120%');
    expect(stage.style.transform).toContain('scale(1.2)');

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="map-zoom-fit"]')!.click());
    expect(zoom()).toBe(1);

    // Ctrl + wheel over the map zooms the map and stops the browser from zooming the page.
    const wheel = new WheelEvent('wheel', { deltaY: -50, ctrlKey: true, bubbles: true, cancelable: true });
    act(() => {
      view.dispatchEvent(wheel);
    });
    expect(wheel.defaultPrevented).toBe(true);
    expect(zoom()).toBeGreaterThan(1);

    // A plain wheel pans and leaves the zoom alone.
    const before = zoom();
    act(() => {
      view.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true }));
    });
    expect(zoom()).toBe(before);
    expect(stage.style.transform).toMatch(/translate\([-\d.]+px, -?[\d.]+px\)/);

    // Keys: ⌘ - zooms out, ⌘ 0 fits; typing in a text field is left alone.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', metaKey: true, cancelable: true }));
    });
    expect(zoom()).toBe(1);
    const minus = new KeyboardEvent('keydown', { key: '-', metaKey: true, cancelable: true });
    act(() => {
      window.dispatchEvent(minus);
    });
    expect(minus.defaultPrevented).toBe(true);
    expect(zoom()).toBeCloseTo(1 / 1.2);

    const field = el.querySelector<HTMLElement>('[data-testid="epic-chat"] input, input, textarea')!;
    act(() => {
      field.dispatchEvent(new KeyboardEvent('keydown', { key: '=', metaKey: true, bubbles: true, cancelable: true }));
    });
    expect(zoom()).toBeCloseTo(1 / 1.2);

    // The zoom never leaves 0.4..2.
    for (let i = 0; i < 12; i++) act(() => el.querySelector<HTMLButtonElement>('[data-testid="map-zoom-out"]')!.click());
    expect(zoom()).toBe(0.4);
    expect(el.querySelector<HTMLButtonElement>('[data-testid="map-zoom-out"]')!.disabled).toBe(true);

    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });
    expect(onOpenTask).toHaveBeenCalledWith(v2.DEMO_IDS.tasks.ui);
  });

  it('draws page previews again at the zoom once it stays still, so they stay sharp up to 400%', () => {
    vi.useFakeTimers();
    try {
      const doc = v2.demoEpic();
      const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} />);
      const view = el.querySelector<HTMLElement>('[data-testid="task-map-view"]')!;
      const stage = view.querySelector<HTMLElement>('.ep-map-stage')!;
      const thumb = () => el.querySelector<HTMLElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"] [data-testid="page-thumb"]`)!;
      const frame = () => thumb().querySelector('iframe')!;

      // At 100% the preview's content draws at the preview's size: no stretch.
      expect(thumb().dataset.renderScale).toBe('1');
      // (jsdom drops CSS zoom, so the zoom is checked on the style the card uses.)
      expect(pageThumbStyle(1)).toMatchObject({ width: 420, height: 360, zoom: 180 / 420, transform: undefined });
      expect(frame().style.transform).toBe('');

      // Zoom in to about 358%: nothing is redrawn while the zoom moves...
      for (let i = 0; i < 7; i++) act(() => el.querySelector<HTMLButtonElement>('[data-testid="map-zoom-in"]')!.click());
      expect(Number(view.dataset.zoom)).toBeGreaterThan(3.5);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(thumb().dataset.renderScale).toBe('1');

      // ...and once it is still, the preview draws at 4x and is scaled back to the same box.
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(thumb().dataset.renderScale).toBe('4');
      expect(pageThumbStyle(4)).toMatchObject({ zoom: (180 / 420) * 4, transform: 'scale(0.25)' });
      expect(frame().style.transform).toBe('scale(0.25)');
      expect(frame().style.width).toBe('420px');

      // The stage itself is never promoted to a fixed-resolution layer.
      expect(stage.style.willChange).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('Arrange writes state.layout in one Yjs transaction, fits the view, and Undo restores previous places', () => {
    const doc = v2.demoEpic();
    const { flow, ui, receipt, refund } = v2.DEMO_IDS.tasks;
    // Scatter one card manually before arranging; leave the rest unsaved.
    v2.setTaskPlace(doc, ui, 900, 500);
    const beforeLayout = v2.readEpic(doc).layout;
    expect(beforeLayout).toEqual({ [ui]: { x: 900, y: 500 } });

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} />);
    const arrangeBtn = el.querySelector<HTMLButtonElement>('[data-testid="map-arrange"]')!;
    expect(arrangeBtn).toBeTruthy();
    expect(arrangeBtn.disabled).toBe(false);
    expect(arrangeBtn.title).toBe('Arrange the map so the order reads left to right');

    // Zoom in first so we can check that Arrange resets zoom to fit.
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="map-zoom-in"]')!.click());
    const view = el.querySelector<HTMLElement>('[data-testid="task-map-view"]')!;
    expect(Number(view.dataset.zoom)).toBeCloseTo(1.2);

    let txCount = 0;
    const onTx = () => txCount++;
    doc.on('afterTransaction', onTx);
    act(() => arrangeBtn.click());
    doc.off('afterTransaction', onTx);

    expect(txCount).toBe(1);
    expect(Number(view.dataset.zoom)).toBe(1);

    const arrangedLayout = v2.readEpic(doc).layout;
    expect(Object.keys(arrangedLayout)).toHaveLength(5);
    expect(arrangedLayout[ui]!.x).toBeGreaterThan(arrangedLayout[flow]!.x);
    expect(arrangedLayout[receipt]!.x).toBeGreaterThan(arrangedLayout[ui]!.x);
    expect(arrangedLayout[refund]!.x).toBeGreaterThan(arrangedLayout[receipt]!.x);

    // Undo toast appears and restores the exact previous state.layout.
    const toast = el.querySelector('[data-testid="map-arrange-toast"]');
    expect(toast?.textContent).toContain('Arranged');
    const undoBtn = el.querySelector<HTMLButtonElement>('[data-testid="map-arrange-undo"]')!;
    act(() => undoBtn.click());

    expect(v2.readEpic(doc).layout).toEqual({ [ui]: { x: 900, y: 500 } });
    expect(el.querySelector('[data-testid="map-arrange-toast"]')).toBeNull();
  });

  it('disables Arrange for an unknown viewer with the connecting tooltip and allows sales to arrange', () => {
    const doc = v2.demoEpic();
    const elGuest = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} />);
    const guestBtn = elGuest.querySelector<HTMLButtonElement>('[data-testid="map-arrange"]')!;
    expect(guestBtn.disabled).toBe(true);
    expect(guestBtn.title).toBe('Connecting… you can look around, but not change anything yet.');

    cleanup?.();
    cleanup = null;

    const elSales = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={SARI} />);
    const salesBtn = elSales.querySelector<HTMLButtonElement>('[data-testid="map-arrange"]')!;
    expect(salesBtn.disabled).toBe(false);
  });

  it('shows a ? dot on crowded suggested links and opens its Confirm / No box on click', () => {
    const doc = v2.createEpicDoc({
      title: 'Crowded map',
      problem: 'Deliver files.',
      goal: 'Deliver files.',
      limits: 'None.',
      customerVoice: null,
    });
    const t1 = v2.addTask(doc, { id: 't1', title: 'Task 1', goal: 'Goal 1', by: 'Dewi', at: 1 });
    const t2 = v2.addTask(doc, { id: 't2', title: 'Task 2', goal: 'Goal 2', by: 'Dewi', at: 2 });
    const t3 = v2.addTask(doc, { id: 't3', title: 'Task 3', goal: 'Goal 3', by: 'Dewi', at: 3 });
    const t4 = v2.addTask(doc, { id: 't4', title: 'Task 4', goal: 'Goal 4', by: 'Dewi', at: 4 });
    // Pack four cards tightly around a short suggested link so no full box can fit without overlapping.
    v2.setTaskPlaces(doc, {
      [t1]: { x: 20, y: 20 },
      [t2]: { x: 260, y: 20 },
      [t3]: { x: 140, y: 260 },
      [t4]: { x: 140, y: 10 },
    });
    const linkId = v2.addLink(doc, { id: 's-tight', from: t1, to: t2, by: 'Dewi', byAgent: true, at: 1 });

    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
    const dot = el.querySelector<HTMLButtonElement>(`[data-testid="proposed-link-dot-${linkId}"]`);
    expect(dot).not.toBeNull();
    expect(el.querySelector(`[data-testid="proposed-link-${linkId}"]`)).toBeNull();

    act(() => dot!.click());
    const popover = el.querySelector(`[data-testid="proposed-link-${linkId}"]`);
    expect(popover).not.toBeNull();
    expect(popover?.textContent).toContain('Confirm');
  });

  it('shows a short description under each title: summary short, else the goal, else nothing', () => {
    const doc = v2.demoEpic();
    const state = v2.readEpic(doc);
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
    const desc = (task: string) =>
      el.querySelector(`[data-testid="task-card-${task}"] [data-testid="task-description"]`) as HTMLElement | null;

    const { flow, refund } = v2.DEMO_IDS.tasks;
    const flowShort = state.summaries[flow]!.short!;
    expect(desc(flow)?.textContent).toBe(flowShort);
    expect(desc(flow)?.title).toBe(flowShort);
    expect(desc(flow)?.dataset.source).toBe('short');

    const refundTask = state.tasks.find((t) => t.id === refund)!;
    expect(state.summaries[refund]?.short).toBeFalsy();
    expect(desc(refund)?.dataset.source).toBe('goal');
    expect(desc(refund)?.title).toBe(refundTask.goal.replace(/\s+/g, ' ').trim());

    // Nothing to show: no element, so no empty gap.
    const bare = { ...refundTask, goal: '  ' };
    expect(taskCardDescription({ ...state, summaries: {} }, bare).text).toBe('');
  });

  it('shows the whole short summary, and only the opening of a goal that is a list', () => {
    const doc = v2.demoEpic();
    const state = v2.readEpic(doc);
    const task = state.tasks[0]!;
    const long = 'Lets ops see every file sent to the partner, with retries and an alert when a send fails, so nobody has to check by hand each morning.';
    expect(long.length).toBeLessThanOrEqual(140);
    const withShort = { ...state, summaries: { ...state.summaries, [task.id]: { ...state.summaries[task.id]!, short: long } } };
    expect(taskCardDescription(withShort, task)).toMatchObject({ text: long, source: 'short' });

    const goal = 'Wire it up so an event can reach our code.\n- T0.1 Merge the event branch\n- T0.2 Merge the endpoint';
    const noShort = { ...state, summaries: {} };
    const d = taskCardDescription(noShort, { ...task, goal });
    expect(d.text).toBe('Wire it up so an event can reach our code.');
    expect(d.full).toBe(goal.replace(/\s+/g, ' '));

    const wordy = `${'word '.repeat(60)}end`;
    const w = taskCardDescription(noShort, { ...task, goal: wordy });
    expect(w.text.length).toBeLessThanOrEqual(140);
    expect(w.text.endsWith('…')).toBe(true);

    // A goal that starts with its list still shows something.
    expect(taskCardDescription(noShort, { ...task, goal: '- only a list item' }).text).toBe('- only a list item');
  });

  it('colours each arrow by its source task, saves a colour per task once, and never rewrites it', () => {
    const doc = v2.demoEpic();
    expect(v2.readEpic(doc).tasks.every((t) => !t.color)).toBe(true);

    let updates = 0;
    doc.on('update', () => updates++);
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);

    const state = v2.readEpic(doc);
    expect(state.tasks.every((t) => v2.isTaskColor(t.color))).toBe(true);
    // One transaction for all the tasks, and no further writes on re-render.
    expect(updates).toBe(1);

    const colorOf = new Map(state.tasks.map((t) => [t.id, t.color!]));
    const paths = [...el.querySelectorAll('[data-testid="task-map"] path[data-link]')];
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) {
      const color = colorOf.get(p.getAttribute('data-from')!)!;
      expect(p.getAttribute('stroke')).toBe(color);
      // The arrowhead has the same colour as its line.
      const markerId = p.getAttribute('marker-end')!.slice(5, -1);
      expect(el.querySelector(`marker[id="${markerId}"] path`)?.getAttribute('fill')).toBe(color);
    }
    // The same source task gives the same colour to all its arrows.
    const fromFlow = paths.filter((p) => p.getAttribute('data-from') === v2.DEMO_IDS.tasks.flow);
    expect(new Set(fromFlow.map((p) => p.getAttribute('stroke'))).size).toBe(1);

    // A second viewer of the synced doc reuses the saved colours.
    cleanup?.();
    cleanup = null;
    mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI} />);
    expect(updates).toBe(1);
  });

  it('does not write colours for an unknown (read-only) viewer; arrows use the fallback colour', () => {
    const doc = v2.demoEpic();
    let updates = 0;
    doc.on('update', () => updates++);
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} />);
    expect(updates).toBe(0);
    const p = el.querySelector('[data-testid="task-map"] path[data-link]')!;
    expect(p.getAttribute('stroke')).toBe(v2.fallbackTaskColor(p.getAttribute('data-from')!));
  });

  it('resizes a task card via the bottom-right handle in one Yjs write, without moving or opening it', () => {
    const pointer = (type: string, init: MouseEventInit & { pointerId?: number; pointerType?: string }) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
      Object.defineProperty(ev, 'pointerId', { value: init.pointerId ?? 1 });
      Object.defineProperty(ev, 'pointerType', { value: init.pointerType ?? 'mouse' });
      return ev;
    };

    const doc = v2.demoEpic();
    const { ui } = v2.DEMO_IDS.tasks;
    const onOpenTask = vi.fn();
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} onOpenTask={onOpenTask} />);

    const handle = el.querySelector(`[data-testid="task-resize-handle-${ui}"]`) as HTMLElement;
    expect(handle).not.toBeNull();
    expect(handle.getAttribute('tabindex')).toBe('0');

    // Touch on a card selects it so the resize handle becomes visible on touch screens.
    const card = el.querySelector(`[data-testid="task-card-${ui}"]`) as HTMLElement;
    act(() => {
      card.dispatchEvent(pointer('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 50 }));
      window.dispatchEvent(pointer('pointerup', { pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 50 }));
    });
    const slot = el.querySelector(`[data-map-task="${ui}"]`) as HTMLElement;
    expect(slot.dataset.selected).toBe('true');

    const beforePlace = v2.readEpic(doc).layout[ui];
    let txCount = 0;
    const onTx = () => txCount++;
    doc.on('afterTransaction', onTx);

    act(() => {
      handle.dispatchEvent(pointer('pointerdown', { pointerId: 7, button: 0, clientX: 200, clientY: 200 }));
    });
    act(() => {
      window.dispatchEvent(pointer('pointermove', { pointerId: 7, clientX: 260, clientY: 205 }));
      window.dispatchEvent(pointer('pointermove', { pointerId: 7, clientX: 340, clientY: 210 }));
    });
    // No Yjs writes while dragging; the slot width updates locally.
    expect(txCount).toBe(0);
    expect(parseFloat(slot.style.width)).toBeGreaterThan(200);

    act(() => {
      window.dispatchEvent(pointer('pointerup', { pointerId: 7, clientX: 340, clientY: 210 }));
    });
    doc.off('afterTransaction', onTx);

    // Exactly one Yjs transaction on release, saved in taskSizes, card did not move or open.
    expect(txCount).toBe(1);
    expect(v2.readEpic(doc).taskSizes[ui]).toBe(340);
    expect(v2.readEpic(doc).layout[ui]).toEqual(beforePlace);
    expect(onOpenTask).not.toHaveBeenCalled();

    // The page preview iframe updates its scale for the new card width (340 - 20 = 320).
    const thumb = el.querySelector(`[data-testid="task-card-${ui}"] [data-testid="page-thumb"]`) as HTMLElement;
    expect(thumb.getAttribute('data-preview-width')).toBe('320');
    expect(thumb.getAttribute('data-scale')).toBe((320 / 420).toFixed(3));
  });

  it('supports keyboard arrow-key resizing on the handle and clamps to 160..480', () => {
    const doc = v2.demoEpic();
    const { ui } = v2.DEMO_IDS.tasks;
    const onOpenTask = vi.fn();
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={SARI} onOpenTask={onOpenTask} />);
    const handle = el.querySelector(`[data-testid="task-resize-handle-${ui}"]`) as HTMLElement;
    expect(handle).not.toBeNull();

    // Any known member (including sales) can resize.
    act(() => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(v2.readEpic(doc).taskSizes[ui]).toBe(220);

    act(() => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }));
    });
    expect(v2.readEpic(doc).taskSizes[ui]).toBe(180);

    // Clamps at minimum 160.
    act(() => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }));
    });
    expect(v2.readEpic(doc).taskSizes[ui]).toBe(v2.TASK_CARD_MIN_W);

    // Enter on the handle does not open the task.
    act(() => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onOpenTask).not.toHaveBeenCalled();
  });

  it('resets card width on handle double-click and via the three-dot menu Reset size item (shown only when resized)', () => {
    const doc = v2.demoEpic();
    const { ui } = v2.DEMO_IDS.tasks;
    const uiNumber = v2.readEpic(doc).tasks.find((t) => t.id === ui)!.number;
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);

    // Menu has no "Reset size" when the card is at default width.
    const menuBtn = () => el.querySelector(`[data-testid="task-menu-${uiNumber}"]`) as HTMLButtonElement;
    act(() => {
      menuBtn().click();
    });
    expect(el.querySelector(`[data-testid="task-menu-reset-size-${uiNumber}"]`)).toBeNull();
    act(() => {
      menuBtn().click();
    });

    // Save a custom width: "Reset size" appears in the menu and clears it.
    act(() => {
      v2.setTaskSize(doc, ui, 360);
    });
    act(() => {
      menuBtn().click();
    });
    const resetItem = el.querySelector(`[data-testid="task-menu-reset-size-${uiNumber}"]`) as HTMLButtonElement;
    expect(resetItem).not.toBeNull();
    act(() => {
      resetItem.click();
    });
    expect(v2.readEpic(doc).taskSizes[ui]).toBeUndefined();

    // Double-clicking the handle also resets a saved width.
    act(() => {
      v2.setTaskSize(doc, ui, 300);
    });
    expect(v2.readEpic(doc).taskSizes[ui]).toBe(300);
    const handle = el.querySelector(`[data-testid="task-resize-handle-${ui}"]`) as HTMLElement;
    act(() => {
      handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    expect(v2.readEpic(doc).taskSizes[ui]).toBeUndefined();
  });

  it('keeps saved card sizes when Arrange runs, and scales the resize handle to ~20 px on screen across map zooms', () => {
    const doc = v2.demoEpic();
    const { flow, ui } = v2.DEMO_IDS.tasks;
    v2.setTaskSize(doc, flow, 360);
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);

    const arrangeBtn = el.querySelector('[data-testid="map-arrange"]') as HTMLButtonElement;
    act(() => {
      arrangeBtn.click();
    });
    // Arrange keeps the saved size and positions ui past flow's wider right edge.
    expect(v2.readEpic(doc).taskSizes[flow]).toBe(360);
    const afterLayout = v2.readEpic(doc).layout;
    expect(afterLayout[ui]!.x).toBeGreaterThanOrEqual(afterLayout[flow]!.x + 360 + 110);

    // Zooming in shrinks the handle's CSS size inversely so zoom * size stays ~20 px on screen.
    const zoomInBtn = el.querySelector('[data-testid="map-zoom-in"]') as HTMLButtonElement;
    act(() => {
      zoomInBtn.click();
      zoomInBtn.click();
    });
    const zoom = Number(el.querySelector('[data-testid="task-map-view"]')?.getAttribute('data-zoom'));
    const handle = el.querySelector(`[data-testid="task-resize-handle-${flow}"]`) as HTMLElement;
    const screenSize = parseFloat(handle.style.width) * zoom;
    expect(screenSize).toBeGreaterThanOrEqual(19);
    expect(screenSize).toBeLessThanOrEqual(21);
  });

  it('does not show a resize handle on deprecated cards or for read-only viewers', () => {
    const doc = v2.demoEpic();
    const { refund, ui } = v2.DEMO_IDS.tasks;
    v2.deprecateTask(doc, refund, { by: 'Dewi', reason: 'Replaced' });
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);

    // Show deprecated cards.
    const toggle = el.querySelector('[data-testid="show-deprecated"] input') as HTMLInputElement;
    act(() => {
      toggle.click();
    });
    expect(el.querySelector(`[data-testid="task-card-${refund}"]`)).not.toBeNull();
    expect(el.querySelector(`[data-testid="task-resize-handle-${refund}"]`)).toBeNull();
    // Live card still has its handle.
    expect(el.querySelector(`[data-testid="task-resize-handle-${ui}"]`)).not.toBeNull();

    // Read-only viewer gets no resize handles at all.
    cleanup?.();
    cleanup = null;
    const roEl = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} />);
    expect(roEl.querySelector(`[data-testid="task-resize-handle-${ui}"]`)).toBeNull();
  });

  it('pushes overlapping neighbours right in one transaction on resize and restores both width and places on Undo', () => {
    const pointer = (type: string, init: MouseEventInit & { pointerId?: number; pointerType?: string }) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
      Object.defineProperty(ev, 'pointerId', { value: init.pointerId ?? 1 });
      Object.defineProperty(ev, 'pointerType', { value: init.pointerType ?? 'mouse' });
      return ev;
    };

    const doc = v2.demoEpic();
    const { flow, ui, api } = v2.DEMO_IDS.tasks;
    // Place flow and ui close enough that widening flow to 480 overlaps ui.
    v2.setTaskPlaces(doc, {
      [flow]: { x: 24, y: 24 },
      [ui]: { x: 334, y: 24 },
      [api]: { x: 644, y: 24 },
    });
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} />);
    const handle = el.querySelector(`[data-testid="task-resize-handle-${flow}"]`) as HTMLElement;
    const flowSlot = el.querySelector(`[data-map-task="${flow}"]`) as HTMLElement;

    let txCount = 0;
    const onTx = () => txCount++;
    doc.on('afterTransaction', onTx);

    act(() => {
      handle.dispatchEvent(pointer('pointerdown', { pointerId: 11, button: 0, clientX: 200, clientY: 200 }));
    });
    // While dragging, the slot gets is-resizing (drawn above neighbours).
    expect(flowSlot.classList.contains('is-resizing')).toBe(true);

    act(() => {
      window.dispatchEvent(pointer('pointermove', { pointerId: 11, clientX: 480, clientY: 200 }));
    });
    expect(txCount).toBe(0);

    act(() => {
      window.dispatchEvent(pointer('pointerup', { pointerId: 11, clientX: 480, clientY: 200 }));
    });
    doc.off('afterTransaction', onTx);

    // Width + both pushed places (ui and chained api) saved in ONE Yjs transaction.
    expect(txCount).toBe(1);
    const after = v2.readEpic(doc);
    expect(after.taskSizes[flow]).toBe(480);
    expect(after.layout[ui]).toEqual({ x: 24 + 480 + 110, y: 24 });
    expect(after.layout[api]).toEqual({ x: 614 + 200 + 110, y: 24 });

    // "Resized · Undo" toast appears and puts back both width and places in one transaction.
    const toast = el.querySelector('[data-testid="map-resize-toast"]');
    expect(toast?.textContent).toContain('Resized');
    const undoBtn = el.querySelector('[data-testid="map-resize-undo"]') as HTMLButtonElement;
    expect(undoBtn).not.toBeNull();

    let undoTx = 0;
    const onUndoTx = () => undoTx++;
    doc.on('afterTransaction', onUndoTx);
    act(() => {
      undoBtn.click();
    });
    doc.off('afterTransaction', onUndoTx);

    expect(undoTx).toBe(1);
    const undone = v2.readEpic(doc);
    expect(undone.taskSizes[flow]).toBeUndefined();
    expect(undone.layout[ui]).toEqual({ x: 334, y: 24 });
    expect(undone.layout[api]).toEqual({ x: 644, y: 24 });
    expect(el.querySelector('[data-testid="map-resize-toast"]')).toBeNull();
  });
});

describe('For you', () => {
  // jsdom has dialog elements but no modal lifecycle.
  const prototype = HTMLDialogElement.prototype;
  beforeAll(() => {
    Object.assign(prototype, { showModal: vi.fn(), close: vi.fn() });
  });
  afterAll(() => {
    Reflect.deleteProperty(prototype, 'showModal');
    Reflect.deleteProperty(prototype, 'close');
  });

  it('counts every eligible group, exposes each question and keeps the preview short', () => {
    const doc = v2.demoEpic();
    const task = v2.DEMO_IDS.tasks.ui;
    const thread = v2.addThread(doc, {
      task, component: null, anchor: null, type: 'question', to: { side: 'engineering' },
      by: 'Dewi', text: 'Which browser?',
    });
    v2.addLink(doc, { from: v2.DEMO_IDS.tasks.refund, to: v2.DEMO_IDS.tasks.flow, by: 'Dewi', byAgent: true });
    v2.addLink(doc, { from: v2.DEMO_IDS.tasks.flow, to: v2.DEMO_IDS.tasks.refund, by: 'Dewi', byAgent: true });
    const onGoNeed = vi.fn();
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={ARIF} onGoNeed={onGoNeed} />);
    const count = () => Number(el.querySelector('[data-testid="for-you-count"]')?.textContent);
    const total = count();
    expect(total).toBeGreaterThan(3);
    expect(el.querySelectorAll('[data-testid="need-item"]')).toHaveLength(3);
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="for-you-button"]')!.click());
    const dialog = el.querySelector('dialog')!;
    expect(dialog.querySelectorAll('li')).toHaveLength(total);
    expect(dialog.querySelector('summary')?.textContent).toContain('2 questions');
    const buttons = Array.from(dialog.querySelectorAll('button'));
    expect(buttons.some(b => b.disabled && b.textContent === 'Confirm')).toBe(true);
    act(() => buttons.find(b => b.textContent === 'Reject')!.click());
    expect(count()).toBe(total - 1);
    act(() => buttons.find(b => b.textContent === 'Which browser?')!.click());
    expect(onGoNeed).toHaveBeenCalledWith(expect.objectContaining({ task, thread }));
    expect(el.querySelector('dialog')).toBeNull();
  });

  it('does not offer sales dependency or approval actions', () => {
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(v2.demoEpic())} me={SARI} />);
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="for-you-button"]')!.click());
    expect(el.querySelector('dialog')?.textContent).not.toMatch(/Suggested dependencies|Plan review|Task reviews/);
  });
});

it('collects sources before requesting a first brief and preserves the plan on agent revision', () => {
  const doc = v2.createEpicDoc({ title: 'Pilot', problem: '', goal: '', limits: '', customerVoice: null });
  const view = { ...EMPTY_VIEW, agent: 'listening', me: { name: 'Arif', side: 'engineering' } };
  const session = { view: () => view, onChange: () => () => {} } as unknown as Session;
  const el = mount(<EpicBoard conn={{ ...fakeConn(doc), session }} me={ARIF} />);
  expect(el.querySelector('[data-testid="story"]')).toBeTruthy();
  act(() => el.querySelector<HTMLButtonElement>('.story-next button')!.click());
  const request = el.querySelector<HTMLButtonElement>('.ws-next button')!;
  expect(request.disabled).toBe(true);
  function attach(name: string, byAgent: boolean) {
    act(() => {
      v2.addAttachment(doc, { name, target: 'epic', addedBy: 'Arif', byAgent, content: 'Test', encoding: 'utf8', size: 4 });
    });
  }
  attach('source.md', false);
  attach('research.md', true);
  act(() => request.click());
  const waiting = v2.readEpic(doc);
  expect(v2.agentQueue(waiting, 'Arif')[0]?.text).toContain('workshop-brief-v1.md');
  expect(request.disabled).toBe(true);
  attach('workshop-brief-v1.md', true);
  attach('workshop-brief-v2.md', true);
  expect(el.querySelectorAll('[data-testid="attachment-item"]')).toHaveLength(2);
  expect(el.querySelector('.ws-next')?.textContent).toContain('Brief v2');
  const result = v2.readEpic(doc);
  expect(v2.workshopBriefs(result)).toHaveLength(2);
  expect(result.epic).toEqual(waiting.epic);
  expect(result.tasks).toHaveLength(0);
  expect(result.approvals).toHaveLength(0);
});

it('offers connection before generating a brief when the viewer has no live agent', () => {
  const doc = v2.createEpicDoc({ title: 'Pilot', problem: '', goal: '', limits: '', customerVoice: null });
  v2.addAttachment(doc, { name: 'note.txt', target: 'epic', addedBy: 'Arif', byAgent: false, content: 'Test', encoding: 'utf8', size: 4 });
  const el = mount(<EpicBoard conn={fakeConn(doc)} me={ARIF} />);
  expect(el.querySelector('.story-next')?.textContent).toContain('Prepare the brief');
  act(() => el.querySelector<HTMLButtonElement>('.story-next button')!.click());
  const connect = el.querySelector<HTMLButtonElement>('.ws-next button')!;
  expect(connect.textContent).toBe('Connect your agent');
  act(() => connect.click());
  expect(el.querySelector('[data-testid="connect-agent"]')).toBeTruthy();
  expect(v2.agentQueue(v2.readEpic(doc), 'Arif')).toHaveLength(0);
});
