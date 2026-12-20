// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../../board/connection';

import { EpicBoard } from './EpicBoard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function fakeConn(doc: Y.Doc): BoardConnection {
  return { doc, status: () => 'online', onStatus: () => () => {} };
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

function typeInto(el: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

const PRODUCT: v2.Actor = { person: 'Product lead', side: 'product', hasAgent: true };
const SALES: v2.Actor = { person: 'Sales rep', side: 'sales', hasAgent: false };
const T = v2.DEMO_IDS.tasks;

const numberOf = (doc: Y.Doc, id: string) => v2.readEpic(doc).tasks.find((t) => t.id === id)!.number;
const card = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="task-card-${id}"]`);
const arrows = (el: HTMLElement) => el.querySelectorAll('[data-testid="task-map"] path[data-link]');

describe('Deprecated tasks on the epic map', () => {
  it('hides a deprecated task from the map, its arrows, the order and the progress count', () => {
    const doc = v2.demoEpic();
    const refundNumber = numberOf(doc, T.refund);
    v2.deprecateTask(doc, T.refund, { by: 'Product lead', reason: 'Split into smaller tasks', replacedBy: [T.receipt] });
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={PRODUCT} />);

    expect(card(el, T.refund)).toBeNull();
    expect(card(el, T.receipt)).not.toBeNull();
    // The demo has 6 arrows; 2 touch Refund.
    expect(arrows(el)).toHaveLength(4);
    expect(el.querySelector(`[data-testid="order-task-${refundNumber}"]`)).toBeNull();
    expect(el.querySelector('[data-testid="progress-label"]')?.textContent).toBe('1 of 4 tasks approved');
  });

  it('shows the toggle only when a task is deprecated; turning it on shows the greyed card, note and Restore', () => {
    const fresh = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(v2.demoEpic())} me={PRODUCT} />);
    expect(fresh.querySelector('[data-testid="show-deprecated"]')).toBeNull();
    cleanup?.();

    const doc = v2.demoEpic();
    const refundNumber = numberOf(doc, T.refund);
    const receiptNumber = numberOf(doc, T.receipt);
    v2.deprecateTask(doc, T.refund, { by: 'Product lead', reason: 'Split into smaller tasks', replacedBy: [T.receipt] });
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={PRODUCT} />);

    const toggle = el.querySelector('[data-testid="show-deprecated"]')!;
    expect(toggle.textContent).toContain('Show deprecated (1)');
    act(() => toggle.querySelector('input')!.click());

    expect(card(el, T.refund)).not.toBeNull();
    const slot = card(el, T.refund)!.closest('[data-deprecated]');
    expect(slot?.getAttribute('data-deprecated')).toBe('true');
    const note = el.querySelector(`[data-testid="deprecated-note-${refundNumber}"]`)!;
    expect(note.textContent).toContain('Deprecated');
    expect(note.textContent).toContain('Split into smaller tasks');
    expect(note.querySelector(`[data-testid="deprecated-replacement-${receiptNumber}"]`)).not.toBeNull();

    // All 6 arrows are back; the two touching Refund are dashed grey.
    expect(arrows(el)).toHaveLength(6);
    const greyed = el.querySelectorAll('[data-testid="task-map"] path[data-link][data-deprecated="true"]');
    expect(greyed).toHaveLength(2);
    greyed.forEach((p) => expect(p.getAttribute('stroke-dasharray')).toBeTruthy());
    // They stay light grey, not the source task's saved colour; the others keep the colour.
    greyed.forEach((p) => {
      expect(p.getAttribute('stroke')).toBe('#c4c3bd');
      expect(p.getAttribute('marker-end')).toBe('url(#ep-ahg)');
    });
    const coloured = el.querySelectorAll('[data-testid="task-map"] path[data-link]:not([data-deprecated])');
    expect(coloured).toHaveLength(4);
    coloured.forEach((p) => expect(p.getAttribute('stroke')).toBe(v2.taskColorOf(v2.readEpic(doc).tasks.find((t) => t.id === p.getAttribute('data-from'))!)));
    // The greyed card still shows its short description.
    expect(card(el, T.refund)!.querySelector('[data-testid="task-description"]')?.textContent).toBeTruthy();

    act(() => note.querySelector<HTMLButtonElement>('[data-testid="restore-task"]')!.click());
    expect(v2.isDeprecated(v2.readEpic(doc), T.refund)).toBe(false);
    expect(el.querySelector('[data-testid="show-deprecated"]')).toBeNull();
    expect(arrows(el)).toHaveLength(6);
  });

  it('deprecates from the card menu with a reason, a replacement and moved links', () => {
    const doc = v2.demoEpic();
    const receiptNumber = numberOf(doc, T.receipt);
    const refundNumber = numberOf(doc, T.refund);
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={PRODUCT} />);

    act(() => el.querySelector<HTMLButtonElement>(`[data-testid="task-menu-${receiptNumber}"]`)!.click());
    act(() => el.querySelector<HTMLButtonElement>(`[data-testid="task-menu-deprecate-${receiptNumber}"]`)!.click());
    const dialog = el.querySelector('[data-testid="deprecate-dialog"]')!;
    expect(dialog).not.toBeNull();
    // Move links only shows once a replacement is chosen.
    expect(dialog.querySelector('[data-testid="deprecate-move-links"]')).toBeNull();
    expect(dialog.querySelector(`[data-testid="deprecate-replacement-${receiptNumber}"]`)).toBeNull();

    act(() => typeInto(dialog.querySelector<HTMLTextAreaElement>('[data-testid="deprecate-reason"]')!, 'Split in three'));
    act(() => dialog.querySelector<HTMLInputElement>(`[data-testid="deprecate-replacement-${refundNumber}"]`)!.click());
    const move = dialog.querySelector<HTMLInputElement>('[data-testid="deprecate-move-links"]')!;
    expect(move.checked).toBe(true);

    act(() => dialog.querySelector<HTMLButtonElement>('[data-testid="deprecate-confirm"]')!.click());
    expect(el.querySelector('[data-testid="deprecate-dialog"]')).toBeNull();

    const s = v2.readEpic(doc);
    const receipt = s.tasks.find((t) => t.id === T.receipt)!;
    expect(receipt.deprecated).toMatchObject({ by: 'Product lead', reason: 'Split in three', replacedBy: [T.refund] });
    // Card form UI -> Receipt moves to Card form UI -> Refund, proposed for approval.
    const moved = s.links.find((l) => l.from === T.ui && l.to === T.refund);
    expect(moved?.state).toBe('proposed');
    expect(s.links.some((l) => l.from === T.receipt || l.to === T.receipt)).toBe(false);
    expect(card(el, T.receipt)).toBeNull();
  });

  it('disables the menu item for a side that may not deprecate', () => {
    const doc = v2.demoEpic();
    const receiptNumber = numberOf(doc, T.receipt);
    const el = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={SALES} />);
    act(() => el.querySelector<HTMLButtonElement>(`[data-testid="task-menu-${receiptNumber}"]`)!.click());
    const item = el.querySelector<HTMLButtonElement>(`[data-testid="task-menu-deprecate-${receiptNumber}"]`)!;
    expect(item.disabled).toBe(true);
    expect(item.title).toContain('Only product or engineering');
  });
});
