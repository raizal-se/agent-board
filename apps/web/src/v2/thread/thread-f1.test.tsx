// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DraftThreadPanel, PinLayer, ThreadPanel, pinKindOf, type DraftPin, type Viewer } from './index';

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

describe('F1 · Pins, fractional positioning, and DraftThreadPanel', () => {
  it('renders numbered pins positioned by 0..1 fractions and optional draft pin without creating threads on background click', () => {
    const doc = v2.demoEpic();
    const onSelect = vi.fn();
    const draft: DraftPin = { taskId: v2.DEMO_IDS.tasks.ui, componentId: v2.DEMO_IDS.payScreen, x: 0.25, y: 0.75 };
    const threadCountBefore = v2.readEpic(doc).threads.length;

    const el = mount(
      <PinLayer
        doc={doc}
        taskId={v2.DEMO_IDS.tasks.ui}
        componentId={v2.DEMO_IDS.payScreen}
        selectedThreadId={v2.DEMO_IDS.thread1}
        draftPin={draft}
        onSelect={onSelect}
      />,
    );

    const pins = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="thread-pin"]')];
    expect(pins.length).toBe(2);
    const th1 = v2.readEpic(doc).threads.find((t) => t.id === v2.DEMO_IDS.thread1)!;
    expect(pins[0]!.style.left).toBe(`${th1.anchor!.x * 100}%`);
    expect(pins[0]!.style.top).toBe(`${th1.anchor!.y * 100}%`);
    expect(pins[0]!.dataset.kind).toBe('decision');
    expect(pins[0]!.querySelector('svg')).not.toBeNull();

    expect(pins[1]!.dataset.threadId).toBe(v2.DEMO_IDS.thread2);
    expect(pins[1]!.dataset.kind).toBe('question');
    expect(pins[1]!.querySelector('svg')).not.toBeNull();

    const draftPinEl = el.querySelector<HTMLElement>('[data-testid="draft-pin"]')!;
    expect(draftPinEl.style.left).toBe('25%');
    expect(draftPinEl.style.top).toBe('75%');

    expect(el.textContent).not.toMatch(/[✓→]/);

    // Clicking the layer background does not create a thread (Track E owns component clicks)
    const layer = el.querySelector<HTMLElement>('[data-testid="pin-layer"]')!;
    act(() => {
      layer.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(v2.readEpic(doc).threads.length).toBe(threadCountBefore);

    act(() => pins[1]!.click());
    expect(onSelect).toHaveBeenCalledWith(v2.DEMO_IDS.thread2);
  });

  it('DraftThreadPanel writes nothing until Send, discards on Escape or outside click, and writes thread+anchor+message in one transaction', () => {
    const doc = v2.demoEpic();
    const beforeCount = v2.readEpic(doc).threads.length;
    const draft: DraftPin = { taskId: v2.DEMO_IDS.tasks.ui, componentId: v2.DEMO_IDS.payScreen, x: 0.4, y: 0.6, label: 'Card input' };
    const onCreated = vi.fn();
    const onDiscard = vi.fn();

    const el = mount(<DraftThreadPanel doc={doc} draft={draft} viewer={DEWI} onCreated={onCreated} onDiscard={onDiscard} />);
    expect(v2.readEpic(doc).threads.length).toBe(beforeCount);

    // Escape discards without writing
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(v2.readEpic(doc).threads.length).toBe(beforeCount);

    // Clicking outside discards without writing
    act(() => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(onDiscard).toHaveBeenCalledTimes(2);
    expect(v2.readEpic(doc).threads.length).toBe(beforeCount);

    // Sending creates thread + anchor + first message in one transaction
    const input = el.querySelector<HTMLTextAreaElement>('[data-testid="draft-composer-input"]')!;
    const form = el.querySelector<HTMLFormElement>('[data-testid="draft-composer-form"]')!;
    act(() => setInputValue(input, 'Should we auto-format spaces?'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    expect(onCreated).toHaveBeenCalledTimes(1);
    const createdId = onCreated.mock.calls[0]![0] as string;
    const state = v2.readEpic(doc);
    const created = state.threads.find((t) => t.id === createdId)!;
    expect(created.anchor).toEqual({ x: 0.4, y: 0.6, label: 'Card input' });
    expect(state.messages.filter((m) => m.thread === createdId).map((m) => m.text)).toEqual(['Should we auto-format spaces?']);
  });
});

describe('F1 · ThreadPanel on demoEpic thread 1 (brief §7 sequence)', () => {
  it('shows header, all 6 messages in order, claim system line, Dewi to thread (not agent), and decision box', () => {
    const doc = v2.demoEpic();
    const onClose = vi.fn();
    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={DEWI} onClose={onClose} />);

    const header = el.querySelector('[data-testid="thread-header"]')!;
    expect(header.textContent).toContain('1');
    expect(header.textContent).toContain('Email field');
    expect(header.textContent).toContain('Pay screen');

    const closeBtn = el.querySelector<HTMLButtonElement>('[data-testid="thread-close"]')!;
    act(() => closeBtn.click());
    expect(onClose).toHaveBeenCalledTimes(1);

    const items = [...el.querySelectorAll<HTMLElement>('[data-testid="thread-message"], [data-testid="thread-system-line"]')];
    expect(items.length).toBe(7);

    expect(items[0]!.textContent).toContain('Sari');
    expect(items[0]!.textContent).toContain('can guests get the receipt by email?');
    expect(items[1]!.dataset.testid).toBe('thread-system-line');
    expect(items[1]!.textContent).toContain('Arif picked this up');
    expect(items[2]!.dataset.to).toBe('agent');
    expect(items[3]!.dataset.byAgent).toBe('true');
    expect(items[3]!.textContent).toContain('Pay screen');
    expect(items[3]!.textContent).toContain('Validation rules');
    expect(items[4]!.dataset.to).toBe('thread');
    expect(items[4]!.textContent).toContain('Dewi');
    expect(items[4]!.textContent).toContain('10:25');
    expect(items[4]!.textContent).not.toContain('to their agent');
    expect(items[5]!.dataset.to).toBe('agent');
    expect(items[6]!.dataset.byAgent).toBe('true');

    const decision = el.querySelector('[data-testid="decision-box"]')!;
    expect(decision.textContent).toContain("Guests give an email for the receipt. Logged-in buyers don't.");
    expect(decision.textContent).toContain('Dewi');
    expect(decision.textContent).toContain('10:27');
    expect(decision.textContent).toContain('Added to the task summary');

    const allText = el.textContent ?? '';
    expect(allText).not.toMatch(/[✓→]/);
    expect(allText.toLowerCase()).not.toMatch(/\b(sync|peer|snapshot|hash)\b/);
    expect(v2.readEpic(doc).seen['Dewi']?.[v2.DEMO_IDS.thread1]).toBeTypeOf('number');
  });
});

describe('F1 · Type picker, question For field, waiting line, and composer To picker', () => {
  it('switches thread type to question, sets question For field, and marks decision', () => {
    const doc = v2.demoEpic();
    const el = mount(<ThreadPanel doc={doc} threadId="th-ui-4" viewer={DEWI} />);

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="type-question"]')!.click());
    expect(v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4')?.type).toBe('question');

    const toSelect = el.querySelector<HTMLSelectElement>('[data-testid="question-to-select"]')!;
    act(() => {
      toSelect.value = 'person:Arif';
      toSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4')?.to).toEqual({ person: 'Arif' });

    act(() => {
      toSelect.value = 'side:engineering';
      toSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4')?.to).toEqual({ side: 'engineering' });

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="type-decision"]')!.click());
    act(() => setInputValue(el.querySelector<HTMLInputElement>('[data-testid="decision-input"]')!, 'Name the month in the expiry error.'));
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="decision-save"]')!.click());

    const updated = v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4');
    expect(updated?.type).toBe('decision');
    expect(updated?.decision?.text).toBe('Name the month in the expiry error.');
  });

  it('gates My agent, type picker, and question For picker with v2.can why tooltips', () => {
    const doc = v2.demoEpic();
    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={DEWI} />);
    const myAgentBtn = el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!;
    expect(myAgentBtn.getAttribute('aria-disabled')).toBe('true');
    expect(myAgentBtn.title).toBe('Arif has this thread. Reply here, and Arif asks their agent.');

    cleanup?.();
    // thread2 is a question; sales cannot change type or choose who answers
    const salesEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread2} viewer={SARI} />);
    const qBtn = salesEl.querySelector<HTMLButtonElement>('[data-testid="type-question"]')!;
    expect(qBtn.getAttribute('aria-disabled')).toBe('true');
    expect(qBtn.title).toBe('Only product or engineering can mark a question or decision. You joined as sales.');

    const forSelect = salesEl.querySelector<HTMLSelectElement>('[data-testid="question-to-select"]')!;
    expect(forSelect.getAttribute('aria-disabled')).toBe('true');
    expect(forSelect.title).toBe('Only product or engineering can choose who answers. You joined as sales.');
  });

  it('shows waiting pin and "Waiting its turn" line only for claimed, unresolved threads', () => {
    const doc = v2.demoEpic();
    // Lease Pay screen to another thread (th-ui-2)
    v2.setLease(doc, { component: v2.DEMO_IDS.payScreen, thread: v2.DEMO_IDS.thread2, person: 'Nia', at: Date.now(), device: v2.demoDevice('Nia') });
    // Create an unclaimed comment thread on Pay screen
    const unclaimedId = v2.addThread(doc, {
      task: v2.DEMO_IDS.tasks.ui,
      component: v2.DEMO_IDS.payScreen,
      anchor: { x: 0.5, y: 0.5, label: 'Total' },
      by: 'Dewi',
      text: 'Check total',
    });

    const state1 = v2.readEpic(doc);
    expect(pinKindOf(state1.threads.find((t) => t.id === unclaimedId)!, state1)).toBe('unclaimed');

    // Unclaimed thread should NOT show waiting line
    const unclaimedEl = mount(<ThreadPanel doc={doc} threadId={unclaimedId} viewer={DEWI} />);
    expect(unclaimedEl.querySelector('[data-testid="thread-waiting-line"]')).toBeNull();

    // Claim the thread -> now waiting pin and "Waiting its turn" line show
    act(() => {
      v2.setClaim(doc, unclaimedId, { person: 'Arif', device: ARIF.device, at: Date.now() });
    });
    const state2 = v2.readEpic(doc);
    expect(pinKindOf(state2.threads.find((t) => t.id === unclaimedId)!, state2)).toBe('waiting');
    const waitingLine = unclaimedEl.querySelector('[data-testid="thread-waiting-line"]')!;
    expect(waitingLine).not.toBeNull();
    expect(waitingLine.textContent).toContain('Waiting its turn');

    // Resolve the thread -> waiting line disappears and pin becomes resolved
    act(() => {
      v2.setThreadState(doc, unclaimedId, 'resolved');
    });
    const state3 = v2.readEpic(doc);
    expect(pinKindOf(state3.threads.find((t) => t.id === unclaimedId)!, state3)).toBe('resolved');
    expect(unclaimedEl.querySelector('[data-testid="thread-waiting-line"]')).toBeNull();
  });

  it('sends messages to the thread, to @person, and to My agent', () => {
    const doc = v2.demoEpic();
    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={ARIF} />);

    const input = el.querySelector<HTMLTextAreaElement>('[data-testid="composer-input"]')!;
    const form = el.querySelector<HTMLFormElement>('[data-testid="composer-form"]')!;

    act(() => setInputValue(input, 'Looks ready to me.'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(v2.readEpic(doc).messages.filter((m) => m.thread === v2.DEMO_IDS.thread1).at(-1)).toMatchObject({
      by: 'Arif',
      to: 'thread',
      text: 'Looks ready to me.',
    });

    const personSelect = el.querySelector<HTMLSelectElement>('[data-testid="to-person-select"]')!;
    act(() => {
      personSelect.value = 'Dewi';
      personSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => setInputValue(input, 'Can you check the spacing?'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(v2.readEpic(doc).messages.filter((m) => m.thread === v2.DEMO_IDS.thread1).at(-1)).toMatchObject({
      by: 'Arif',
      to: { person: 'Dewi' },
      text: 'Can you check the spacing?',
    });

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.click());
    act(() => setInputValue(input, 'Tighten the spacing.'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    const s = v2.readEpic(doc);
    expect(s.messages.filter((m) => m.thread === v2.DEMO_IDS.thread1).at(-1)).toMatchObject({
      by: 'Arif',
      to: 'agent',
      text: 'Tighten the spacing.',
    });
    expect(s.threads.find((t) => t.id === v2.DEMO_IDS.thread1)?.state).toBe('agent-working');
  });
});
