// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { ChangeNotice, NeedThreadNotice, ThreadNoticeButton, ThreadPanel, type Viewer } from './index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function setInputValue(el: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

const ARIF: Viewer = { person: 'Arif', side: 'engineering', hasAgent: true, device: v2.demoDevice('Arif') };
const DEWI: Viewer = { person: 'Dewi', side: 'product', hasAgent: true, device: v2.demoDevice('Dewi') };
const SARI: Viewer = { person: 'Sari', side: 'sales', hasAgent: false, device: v2.demoDevice('Sari') };
const NIA: Viewer = { person: 'Nia', side: 'engineering', hasAgent: true, device: v2.demoDevice('Nia') };

describe('F2 · Pick up, Just reply, Release, and lost claim', () => {
  it('allows Pick up with my agent, Just reply, and Release on an unclaimed thread, and disables Pick up for sales', () => {
    const doc = v2.demoEpic();
    // th-ui-4 is unclaimed
    const salesEl = mount(<ThreadPanel doc={doc} threadId="th-ui-4" viewer={SARI} />);
    expect(salesEl.textContent).toContain('Nobody has it yet');
    const salesPickup = salesEl.querySelector<HTMLButtonElement>('[data-testid="claim-pickup"]')!;
    expect(salesPickup.getAttribute('aria-disabled')).toBe('true');
    expect(salesPickup.title).toBe('Sales picks up no threads. Reply here instead.');

    // Just reply focuses composer
    const justReply = salesEl.querySelector<HTMLButtonElement>('[data-testid="claim-just-reply"]')!;
    act(() => justReply.click());
    expect(document.activeElement).toBe(salesEl.querySelector('[data-testid="composer-input"]'));

    cleanup?.();

    // Arif picks up and then releases
    const arifEl = mount(<ThreadPanel doc={doc} threadId="th-ui-4" viewer={ARIF} />);
    const pickupBtn = arifEl.querySelector<HTMLButtonElement>('[data-testid="claim-pickup"]')!;
    act(() => pickupBtn.click());

    const afterPickup = v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4');
    expect(afterPickup?.claim?.person).toBe('Arif');
    expect(afterPickup?.state).toBe('claimed');
    expect(arifEl.textContent).toContain('Arif has this');

    const releaseBtn = arifEl.querySelector<HTMLButtonElement>('[data-testid="claim-release"]')!;
    act(() => releaseBtn.click());
    const afterRelease = v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4');
    expect(afterRelease?.claim).toBeNull();
    expect(afterRelease?.state).toBe('unclaimed');
  });

  it('shows "Nia picked this up first" when two people pick up offline and reconnect (Review Focus 1)', () => {
    const docA = v2.demoEpic();
    const docB = new Y.Doc();
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    // Arif opens unclaimed thread th-ui-4 on docA and clicks Pick up
    const el = mount(<ThreadPanel doc={docA} threadId="th-ui-4" viewer={ARIF} />);
    const pickupBtn = el.querySelector<HTMLButtonElement>('[data-testid="claim-pickup"]')!;
    act(() => pickupBtn.click());

    const arifClaim = v2.readEpic(docA).threads.find((t) => t.id === 'th-ui-4')!.claim!;
    // Nia picked it up earlier on docB while offline
    const niaClaim: v2.Claim = { person: 'Nia', device: NIA.device, at: arifClaim.at - 1000 };
    v2.setClaim(docB, 'th-ui-4', niaClaim);

    // Reconnect: apply remote update and resolve claim deterministically
    act(() => {
      Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));
      const winner = v2.resolveClaim(arifClaim, niaClaim);
      v2.setClaim(docA, 'th-ui-4', winner);
    });

    const banner = el.querySelector('[data-testid="lost-claim-banner"]')!;
    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain('Nia picked this up first');
    expect(v2.readEpic(docA).threads.find((t) => t.id === 'th-ui-4')?.claim?.person).toBe('Nia');
  });
});

describe('F2 · Change card Show change (diff) and Undo', () => {
  it('shows before/after diff on Show change and Undo writes an undoOf version equal to the previous text', () => {
    const doc = v2.demoEpic();
    const beforeState = v2.readEpic(doc);
    const payV2 = beforeState.versions['v-pay-2']!;
    const payV3 = beforeState.versions['v-pay-3']!;
    expect(payV2.text).not.toBe(payV3.text);

    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={DEWI} />);

    // Thread 1 has two change cards: m-ui-1-3 ([v-pay-2, v-rules-2]) and m-ui-1-6 ([v-pay-3]).
    const showBtns = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="change-show"]')];
    expect(showBtns.length).toBe(2);

    // Open diff on the latest change card (v-pay-3)
    act(() => showBtns[1]!.click());
    const diff = el.querySelector('[data-testid="change-diff"]')!;
    expect(diff).not.toBeNull();
    expect(diff.textContent).toContain('Pay screen');
    expect(diff.textContent).toContain('guests only');

    // Click Undo on the latest change card (v-pay-3)
    const undoBtns = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="change-undo"]')];
    act(() => undoBtns[1]!.click());

    const afterState = v2.readEpic(doc);
    const payComponent = afterState.components.find((c) => c.id === v2.DEMO_IDS.payScreen)!;
    const newHead = afterState.versions[payComponent.head]!;
    expect(newHead.undoOf).toBe('v-pay-3');
    expect(newHead.text).toBe(payV2.text);
    expect(newHead.by).toBe('Dewi');
    expect(newHead.thread).toBe(v2.DEMO_IDS.thread1);

    // Undo shows in the thread so the claimer sees it
    const threadMsgs = afterState.messages.filter((m) => m.thread === v2.DEMO_IDS.thread1);
    expect(threadMsgs.at(-1)?.text).toContain('Undid');
    expect(threadMsgs.at(-1)?.text).toContain('Pay screen');
    expect(afterState.threads.find((t) => t.id === v2.DEMO_IDS.thread1)?.state).toBe('claimed');
  });
});

describe('F2 · Sales Suggest answer and acceptance by product or engineering', () => {
  it('lets sales suggest an answer on a question thread, disables Accept for sales, and lets product accept it', () => {
    const doc = v2.demoEpic();
    // thread2 is an open question
    const salesEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread2} viewer={SARI} />);
    const input = salesEl.querySelector<HTMLTextAreaElement>('[data-testid="composer-input"]')!;
    const suggestBtn = salesEl.querySelector<HTMLButtonElement>('[data-testid="composer-suggest"]')!;
    expect(suggestBtn).not.toBeNull();

    act(() => setInputValue(input, 'Enterprise buyers prefer a popup so they stay on the cart.'));
    act(() => suggestBtn.click());

    const msgs = v2.readEpic(doc).messages.filter((m) => m.thread === v2.DEMO_IDS.thread2);
    const suggested = msgs.at(-1)!;
    expect(suggested.suggestion).toEqual({ accepted: null });
    expect(suggested.by).toBe('Sari');

    // Sales sees Accept answer disabled with tooltip
    const salesAccept = salesEl.querySelector<HTMLButtonElement>('[data-testid="suggestion-accept"]')!;
    expect(salesAccept.getAttribute('aria-disabled')).toBe('true');
    expect(salesAccept.title).toBe('Only product or engineering can accept a suggested answer. You joined as sales.');

    cleanup?.();

    // Dewi (product) accepts the suggested answer
    const dewiEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread2} viewer={DEWI} />);
    const acceptBtn = dewiEl.querySelector<HTMLButtonElement>('[data-testid="suggestion-accept"]')!;
    expect(acceptBtn.getAttribute('aria-disabled')).toBeNull();
    act(() => acceptBtn.click());

    const acceptedMsg = v2.readEpic(doc).messages.find((m) => m.id === suggested.id)!;
    expect(acceptedMsg.suggestion?.accepted?.by).toBe('Dewi');
    expect(dewiEl.textContent).toContain('Accepted by Dewi');
    expect(dewiEl.textContent).not.toMatch(/[✓→]/);
  });
});

describe('F2 · Needs-you notices open the thread', () => {
  it('ChangeNotice shows author notice with Show change, Undo, and Open thread; ThreadNoticeButton opens the thread', () => {
    const doc = v2.demoEpic();
    const onOpenThread = vi.fn();

    const el = mount(
      <div>
        <ChangeNotice doc={doc} versionId="v-pay-3" viewer={DEWI} onOpenThread={onOpenThread} />
        <ThreadNoticeButton threadId={v2.DEMO_IDS.thread2} label="Answer 1 question in Card form UI" onOpenThread={onOpenThread} />
      </div>,
    );

    expect(el.textContent).toContain("Changed by Arif's agent");
    expect(el.textContent).toContain('Pay screen');

    const openFromChange = el.querySelector<HTMLButtonElement>('[data-testid="notice-open-thread"]')!;
    act(() => openFromChange.click());
    expect(onOpenThread).toHaveBeenCalledWith(v2.DEMO_IDS.thread1);

    const goBtn = el.querySelector<HTMLButtonElement>('[data-testid="need-go"]')!;
    act(() => goBtn.click());
    expect(onOpenThread).toHaveBeenCalledWith(v2.DEMO_IDS.thread2);
  });

  it('wires v2.needsYou items directly via NeedThreadNotice to open the corresponding thread', () => {
    const doc = v2.demoEpic();
    const state = v2.readEpic(doc);
    const arifNeeds = v2.needsYou(state, { person: 'Arif', side: 'engineering' });
    const questionNeed = arifNeeds.find((n) => n.kind === 'answer')!;
    expect(questionNeed).toBeDefined();

    const dewiNeeds = v2.needsYou(state, { person: 'Dewi', side: 'product' }, { max: 10 });
    const changeNeed = dewiNeeds.find((n) => n.kind === 'changed-by')!;
    expect(changeNeed).toBeDefined();

    const onOpenThread = vi.fn();
    const el = mount(
      <div>
        <NeedThreadNotice doc={doc} item={questionNeed} viewer={ARIF} onOpenThread={onOpenThread} />
        <NeedThreadNotice doc={doc} item={changeNeed} viewer={DEWI} onOpenThread={onOpenThread} />
      </div>,
    );

    const goBtn = el.querySelector<HTMLButtonElement>('[data-testid="need-go"]')!;
    act(() => goBtn.click());
    expect(onOpenThread).toHaveBeenCalledWith(questionNeed.thread);

    const openBtn = el.querySelector<HTMLButtonElement>('[data-testid="notice-open-thread"]')!;
    act(() => openBtn.click());
    expect(onOpenThread).toHaveBeenCalledWith(v2.DEMO_IDS.thread1);
  });
});
