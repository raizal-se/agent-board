// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { ChangeNotice, NeedThreadNotice, ThreadNoticeButton, ThreadPanel, undoVersions, type Viewer } from './index';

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

describe('F2 · Pick up, Just reply, Release, Resolve/Reopen, and lost claim', () => {
  it('allows Pick up, Just reply, Release, and gates Resolve/Reopen with v2.can', () => {
    const doc = v2.demoEpic();
    // th-ui-4 is unclaimed; sales cannot pick up or resolve
    const salesEl = mount(<ThreadPanel doc={doc} threadId="th-ui-4" viewer={SARI} />);
    expect(salesEl.textContent).toContain('Nobody has it yet');
    const salesPickup = salesEl.querySelector<HTMLButtonElement>('[data-testid="claim-pickup"]')!;
    expect(salesPickup.getAttribute('aria-disabled')).toBe('true');
    expect(salesPickup.title).toBe('Sales picks up no threads. Reply here instead.');

    const salesResolve = salesEl.querySelector<HTMLButtonElement>('[data-testid="thread-resolve"]')!;
    expect(salesResolve.getAttribute('aria-disabled')).toBe('true');
    expect(salesResolve.title).toBe('Only product or engineering can resolve a thread. You joined as sales.');

    // Just reply focuses composer
    act(() => salesEl.querySelector<HTMLButtonElement>('[data-testid="claim-just-reply"]')!.click());
    expect(document.activeElement).toBe(salesEl.querySelector('[data-testid="composer-input"]'));

    cleanup?.();

    // Sales cannot reopen a resolved thread (th-ui-3)
    const salesResolvedEl = mount(<ThreadPanel doc={doc} threadId="th-ui-3" viewer={SARI} />);
    const salesReopen = salesResolvedEl.querySelector<HTMLButtonElement>('[data-testid="thread-reopen"]')!;
    expect(salesReopen.getAttribute('aria-disabled')).toBe('true');
    expect(salesReopen.title).toBe('Only product or engineering can reopen a thread. You joined as sales.');

    cleanup?.();

    // Arif picks up, releases, resolves, and reopens
    const arifEl = mount(<ThreadPanel doc={doc} threadId="th-ui-4" viewer={ARIF} />);
    act(() => arifEl.querySelector<HTMLButtonElement>('[data-testid="claim-pickup"]')!.click());

    const afterPickup = v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4');
    expect(afterPickup?.claim?.person).toBe('Arif');
    expect(afterPickup?.state).toBe('claimed');
    expect(arifEl.textContent).toContain('Arif has this');

    act(() => arifEl.querySelector<HTMLButtonElement>('[data-testid="claim-release"]')!.click());
    expect(v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4')?.claim).toBeNull();

    act(() => arifEl.querySelector<HTMLButtonElement>('[data-testid="thread-resolve"]')!.click());
    expect(v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4')?.state).toBe('resolved');

    act(() => arifEl.querySelector<HTMLButtonElement>('[data-testid="thread-reopen"]')!.click());
    expect(v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4')?.state).toBe('unclaimed');
  });

  it('shows "Nia picked this up first" when two people pick up offline and reconnect (Review Focus 1)', () => {
    const docA = v2.demoEpic();
    const docB = new Y.Doc();
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    const el = mount(<ThreadPanel doc={docA} threadId="th-ui-4" viewer={ARIF} />);
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="claim-pickup"]')!.click());

    const arifClaim = v2.readEpic(docA).threads.find((t) => t.id === 'th-ui-4')!.claim!;
    const niaClaim: v2.Claim = { person: 'Nia', device: NIA.device, at: arifClaim.at - 1000 };
    v2.setClaim(docB, 'th-ui-4', niaClaim);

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
  it('shows before/after diff, gates older change card and sales with why tooltips, and Undo writes undoOf restoring prev', () => {
    const doc = v2.demoEpic();
    const beforeState = v2.readEpic(doc);
    const payV2 = beforeState.versions['v-pay-2']!;
    const payV3 = beforeState.versions['v-pay-3']!;
    expect(payV2.text).not.toBe(payV3.text);

    // Sales sees Undo disabled with v2.can('undo') why tooltip
    const salesEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={SARI} />);
    const salesUndos = [...salesEl.querySelectorAll<HTMLButtonElement>('[data-testid="change-undo"]')];
    expect(salesUndos[1]!.getAttribute('aria-disabled')).toBe('true');
    expect(salesUndos[1]!.title).toBe('Only product or engineering can undo a change. You joined as sales.');
    cleanup?.();

    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={DEWI} />);

    const showBtns = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="change-show"]')];
    expect(showBtns.length).toBe(2);

    // Earlier change card (v-pay-2) is superseded by v-pay-3: Undo must refuse without overwriting
    const undoBtns = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="change-undo"]')];
    expect(undoBtns[0]!.getAttribute('aria-disabled')).toBe('true');
    expect(undoBtns[0]!.title).toBe('Someone changed this after. Open the latest version first.');

    // Open diff on the latest change card (v-pay-3)
    act(() => showBtns[1]!.click());
    const diff = el.querySelector('[data-testid="change-diff"]')!;
    expect(diff.textContent).toContain('Pay screen');
    expect(diff.textContent).toContain('guests only');

    // Undo on the latest change card (v-pay-3)
    act(() => undoBtns[1]!.click());

    const afterState = v2.readEpic(doc);
    const payComponent = afterState.components.find((c) => c.id === v2.DEMO_IDS.payScreen)!;
    const newHead = afterState.versions[payComponent.head]!;
    expect(newHead.undoOf).toBe('v-pay-3');
    expect(newHead.text).toBe(payV2.text);
    expect(newHead.by).toBe('Dewi');
    expect(newHead.thread).toBe(v2.DEMO_IDS.thread1);

    const threadMsgs = afterState.messages.filter((m) => m.thread === v2.DEMO_IDS.thread1);
    expect(threadMsgs.at(-1)?.text).toContain('Undid');
    expect(threadMsgs.at(-1)?.text).toContain('Pay screen');
    expect(afterState.threads.find((t) => t.id === v2.DEMO_IDS.thread1)?.state).toBe('claimed');
  });

  it('undoes multiple versions of one component in a single change to the earliest prev in one version', () => {
    const doc = v2.demoEpic();
    const beforeText = v2.readEpic(doc).versions['v-pay-3']!.text;
    const v4 = v2.addVersion(doc, { component: v2.DEMO_IDS.payScreen, text: 'intermediate', by: 'Arif', byAgent: true, thread: v2.DEMO_IDS.thread1 })!;
    const v5 = v2.addVersion(doc, { component: v2.DEMO_IDS.payScreen, text: 'final', by: 'Arif', byAgent: true, thread: v2.DEMO_IDS.thread1 })!;

    const stateBefore = v2.readEpic(doc);
    const res = undoVersions(doc, stateBefore, { versionIds: [v4, v5], threadId: v2.DEMO_IDS.thread1, viewer: DEWI });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.createdIds.length).toBe(1);

    const stateAfter = v2.readEpic(doc);
    const head = stateAfter.versions[stateAfter.components.find((c) => c.id === v2.DEMO_IDS.payScreen)!.head]!;
    expect(head.text).toBe(beforeText);
    expect(head.undoOf).toBe(v5);
  });

  it('refuses undo when another person holds a lease on the component', () => {
    const doc = v2.demoEpic();
    v2.setLease(doc, { component: v2.DEMO_IDS.payScreen, thread: 'th-ui-4', person: 'Nia', at: Date.now(), device: NIA.device });
    const beforeHead = v2.readEpic(doc).components.find((c) => c.id === v2.DEMO_IDS.payScreen)!.head;

    const res = undoVersions(doc, v2.readEpic(doc), { versionIds: ['v-pay-3'], threadId: v2.DEMO_IDS.thread1, viewer: DEWI });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.why).toContain('Waiting its turn');
    expect(v2.readEpic(doc).components.find((c) => c.id === v2.DEMO_IDS.payScreen)!.head).toBe(beforeHead);
  });

  it('undoes a newly created component by writing a gone: true version', () => {
    const doc = v2.demoEpic();
    const newCompId = v2.addComponent(doc, {
      task: v2.DEMO_IDS.tasks.ui,
      type: 'markdown',
      title: 'Extra notes',
      file: 'extra-notes.md',
      text: '# Extra\n',
      by: 'Arif',
      byAgent: true,
      thread: v2.DEMO_IDS.thread1,
    });
    const firstVerId = v2.readEpic(doc).components.find((c) => c.id === newCompId)!.head;

    const res = undoVersions(doc, v2.readEpic(doc), { versionIds: [firstVerId], threadId: v2.DEMO_IDS.thread1, viewer: DEWI });
    expect(res.ok).toBe(true);

    const afterState = v2.readEpic(doc);
    const head = afterState.versions[afterState.components.find((c) => c.id === newCompId)!.head]!;
    expect(head.gone).toBe(true);
    expect(head.text).toBe('');
    expect(head.undoOf).toBe(firstVerId);
  });
});

describe('F2 · Sales Suggest answer and acceptance by product or engineering', () => {
  it('lets sales suggest an answer on a question thread, disables Accept for sales, and lets product accept it', () => {
    const doc = v2.demoEpic();
    const salesEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread2} viewer={SARI} />);
    const input = salesEl.querySelector<HTMLTextAreaElement>('[data-testid="composer-input"]')!;
    const suggestBtn = salesEl.querySelector<HTMLButtonElement>('[data-testid="composer-suggest"]')!;

    act(() => setInputValue(input, 'Enterprise buyers prefer a popup so they stay on the cart.'));
    act(() => suggestBtn.click());

    const suggested = v2.readEpic(doc).messages.filter((m) => m.thread === v2.DEMO_IDS.thread2).at(-1)!;
    expect(suggested.suggestion).toEqual({ accepted: null });
    expect(suggested.by).toBe('Sari');

    const salesAccept = salesEl.querySelector<HTMLButtonElement>('[data-testid="suggestion-accept"]')!;
    expect(salesAccept.getAttribute('aria-disabled')).toBe('true');
    expect(salesAccept.title).toBe('Only product or engineering can accept a suggested answer. You joined as sales.');

    cleanup?.();

    const dewiEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread2} viewer={DEWI} />);
    const acceptBtn = dewiEl.querySelector<HTMLButtonElement>('[data-testid="suggestion-accept"]')!;
    expect(acceptBtn.getAttribute('aria-disabled')).toBeNull();
    act(() => acceptBtn.click());

    expect(v2.readEpic(doc).messages.find((m) => m.id === suggested.id)!.suggestion?.accepted?.by).toBe('Dewi');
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

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="notice-open-thread"]')!.click());
    expect(onOpenThread).toHaveBeenCalledWith(v2.DEMO_IDS.thread1);

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="need-go"]')!.click());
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

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="need-go"]')!.click());
    expect(onOpenThread).toHaveBeenCalledWith(questionNeed.thread);

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="notice-open-thread"]')!.click());
    expect(onOpenThread).toHaveBeenCalledWith(v2.DEMO_IDS.thread1);
  });
});
