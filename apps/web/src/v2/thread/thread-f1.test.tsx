// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PinLayer, ThreadPanel, type Viewer } from './index';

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

describe('F1 · Pins and PinLayer', () => {
  it('renders numbered pins for a component with state/type styling and SVG icons only', () => {
    const doc = v2.demoEpic();
    const onSelect = vi.fn();
    const el = mount(
      <PinLayer doc={doc} taskId={v2.DEMO_IDS.tasks.ui} componentId={v2.DEMO_IDS.payScreen} viewer={ARIF} selectedThreadId={v2.DEMO_IDS.thread1} onSelect={onSelect} />,
    );

    const pins = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="thread-pin"]')];
    expect(pins.length).toBe(2);
    expect(pins[0]!.dataset.threadId).toBe(v2.DEMO_IDS.thread1);
    expect(pins[0]!.dataset.kind).toBe('decision');
    expect(pins[0]!.textContent).toContain('1');
    expect(pins[0]!.querySelector('svg')).not.toBeNull();

    expect(pins[1]!.dataset.threadId).toBe(v2.DEMO_IDS.thread2);
    expect(pins[1]!.dataset.kind).toBe('question');
    expect(pins[1]!.textContent).toContain('2');
    expect(pins[1]!.querySelector('svg')).not.toBeNull();

    expect(el.textContent).not.toMatch(/[✓→]/);

    act(() => pins[1]!.click());
    expect(onSelect).toHaveBeenCalledWith(v2.DEMO_IDS.thread2);
  });

  it('creates a new pin and thread when clicking on the component surface', () => {
    const doc = v2.demoEpic();
    const onSelect = vi.fn();
    const el = mount(<PinLayer doc={doc} taskId={v2.DEMO_IDS.tasks.ui} componentId={v2.DEMO_IDS.payScreen} viewer={DEWI} onSelect={onSelect} />);

    const surface = el.querySelector<HTMLElement>('[data-testid="pin-surface"]')!;
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 50,
      right: 500,
      bottom: 450,
      width: 400,
      height: 400,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    });

    act(() => {
      surface.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 240, clientY: 170 }));
    });

    expect(onSelect).toHaveBeenCalledTimes(1);
    const createdId = onSelect.mock.calls[0]![0] as string;
    const thread = v2.readEpic(doc).threads.find((t) => t.id === createdId);
    expect(thread).toBeDefined();
    expect(thread?.component).toBe(v2.DEMO_IDS.payScreen);
    expect(thread?.by).toBe('Dewi');
    expect(thread?.anchor).toMatchObject({ x: 140, y: 120 });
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

    // 1. Sari asks
    expect(items[0]!.textContent).toContain('Sari');
    expect(items[0]!.textContent).toContain('can guests get the receipt by email?');
    // 2. System line: Arif picked this up
    expect(items[1]!.dataset.testid).toBe('thread-system-line');
    expect(items[1]!.textContent).toContain('Arif picked this up');
    // 3. Arif -> their agent
    expect(items[2]!.dataset.to).toBe('agent');
    expect(items[2]!.textContent).toContain('Arif');
    expect(items[2]!.textContent).toContain('Add an email field for guests');
    // 4. Arif's agent -> change card
    expect(items[3]!.dataset.byAgent).toBe('true');
    expect(items[3]!.textContent).toContain("Arif's agent");
    expect(items[3]!.textContent).toContain('Pay screen');
    expect(items[3]!.textContent).toContain('Validation rules');
    // 5. Dewi 10:25 -> to the thread, NOT to an agent
    expect(items[4]!.dataset.to).toBe('thread');
    expect(items[4]!.textContent).toContain('Dewi');
    expect(items[4]!.textContent).toContain('10:25');
    expect(items[4]!.textContent).toContain('Required only for guests, please.');
    expect(items[4]!.textContent).not.toContain('to their agent');
    // 6. Arif -> their agent
    expect(items[5]!.dataset.to).toBe('agent');
    expect(items[5]!.textContent).toContain('Make it required only for guests.');
    // 7. Arif's agent -> change card
    expect(items[6]!.dataset.byAgent).toBe('true');
    expect(items[6]!.textContent).toContain('Updated: required for guests only.');

    // Decision box
    const decision = el.querySelector('[data-testid="decision-box"]')!;
    expect(decision.textContent).toContain("Guests give an email for the receipt. Logged-in buyers don't.");
    expect(decision.textContent).toContain('Dewi');
    expect(decision.textContent).toContain('10:27');
    expect(decision.textContent).toContain('Added to the task summary');

    // Brief §9-10: no ✓, →, or jargon
    const allText = el.textContent ?? '';
    expect(allText).not.toMatch(/[✓→]/);
    expect(allText.toLowerCase()).not.toMatch(/\b(sync|peer|snapshot|hash)\b/);

    // Opening marks seen
    expect(v2.readEpic(doc).seen['Dewi']?.[v2.DEMO_IDS.thread1]).toBeTypeOf('number');
  });
});

describe('F1 · Type picker, question to field, and composer To picker', () => {
  it('switches thread type to question, sets question to field, and marks decision', () => {
    const doc = v2.demoEpic();
    const el = mount(<ThreadPanel doc={doc} threadId="th-ui-4" viewer={DEWI} />);

    const questionBtn = el.querySelector<HTMLButtonElement>('[data-testid="type-question"]')!;
    act(() => questionBtn.click());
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

    // Switch to decision
    const decisionBtn = el.querySelector<HTMLButtonElement>('[data-testid="type-decision"]')!;
    act(() => decisionBtn.click());
    const decisionInput = el.querySelector<HTMLInputElement>('[data-testid="decision-input"]')!;
    act(() => setInputValue(decisionInput, 'Name the month in the expiry error.'));
    const saveBtn = el.querySelector<HTMLButtonElement>('[data-testid="decision-save"]')!;
    act(() => saveBtn.click());

    const updated = v2.readEpic(doc).threads.find((t) => t.id === 'th-ui-4');
    expect(updated?.type).toBe('decision');
    expect(updated?.decision?.text).toBe('Name the month in the expiry error.');
    expect(updated?.decision?.by).toBe('Dewi');
  });

  it('keeps My agent visible and disabled with A1 why tooltip for non-claimers, and type picker disabled for sales', () => {
    const doc = v2.demoEpic();
    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={DEWI} />);
    const myAgentBtn = el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!;
    expect(myAgentBtn).not.toBeNull();
    expect(myAgentBtn.getAttribute('aria-disabled')).toBe('true');
    expect(myAgentBtn.title).toBe('Arif has this thread. Reply here, and Arif asks their agent.');

    cleanup?.();
    const salesEl = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={SARI} />);
    const qBtn = salesEl.querySelector<HTMLButtonElement>('[data-testid="type-question"]')!;
    expect(qBtn.getAttribute('aria-disabled')).toBe('true');
    expect(qBtn.title).toBe('Only product or engineering can mark a question or decision. You joined as sales.');
  });

  it('sends messages to the thread, to @person, and to My agent', () => {
    const doc = v2.demoEpic();
    const el = mount(<ThreadPanel doc={doc} threadId={v2.DEMO_IDS.thread1} viewer={ARIF} />);

    const input = el.querySelector<HTMLTextAreaElement>('[data-testid="composer-input"]')!;
    const form = el.querySelector<HTMLFormElement>('[data-testid="composer-form"]')!;

    // Send to thread
    act(() => setInputValue(input, 'Looks ready to me.'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(v2.readEpic(doc).messages.filter((m) => m.thread === v2.DEMO_IDS.thread1).at(-1)).toMatchObject({
      by: 'Arif',
      to: 'thread',
      text: 'Looks ready to me.',
    });

    // Send to @Dewi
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

    // Switch To -> My agent and send
    const myAgentBtn = el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!;
    act(() => myAgentBtn.click());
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
