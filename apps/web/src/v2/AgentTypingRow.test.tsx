// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../board/connection';
import { EpicBoard } from './epic/EpicBoard';
import { EpicChatPanel } from './epic/EpicChatPanel';
import { TaskThreadComposer, ThreadPanel, type Viewer } from './thread';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  window.sessionStorage.clear();
  vi.useRealTimers();
});

function mount(node: React.ReactNode): { el: HTMLElement; rerender: (next: React.ReactNode) => void; unmount: () => void } {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root: Root = createRoot(el);
  act(() => root.render(node));
  let unmounted = false;
  const unmount = () => {
    if (unmounted) return;
    unmounted = true;
    act(() => root.unmount());
    el.remove();
  };
  cleanups.push(unmount);
  return {
    el,
    rerender: (next) => act(() => root.render(next)),
    unmount,
  };
}

function setInputValue(el: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function fakeConn(doc: Y.Doc): BoardConnection {
  return {
    doc,
    status: () => 'online',
    onStatus: () => () => {},
  };
}

const ARIF: Viewer = { person: 'Arif', side: 'engineering', hasAgent: true, device: v2.demoDevice('Arif') };
const DEWI_ACTOR: v2.Actor = { person: 'Dewi', side: 'product', hasAgent: true };

describe('ThreadPanel · agent-typing placeholder', () => {
  it('appears after "To: My agent", reflects sent/working/files/slow/offline states, and disappears on reply', () => {
    vi.useFakeTimers();
    const baseTime = new Date('2026-12-15T10:00:00Z').getTime();
    vi.setSystemTime(baseTime);

    const doc = v2.demoEpic();
    const threadId = v2.DEMO_IDS.thread1;
    // Thread 1 is claimed by Arif in demoEpic; move it back to claimed so Arif can ask their agent.
    v2.setThreadState(doc, threadId, 'claimed');

    const onConnectAgent = vi.fn();
    const { el, rerender } = mount(
      <ThreadPanel
        doc={doc}
        threadId={threadId}
        viewer={ARIF}
        agents={[{ name: 'Arif', state: 'listening' }]}
        onConnectAgent={onConnectAgent}
      />,
    );

    // Not shown while merely claimed
    expect(el.querySelector('[data-testid="agent-typing"]')).toBeNull();

    // Send a message "To: My agent"
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.click();
    });
    const input = el.querySelector<HTMLTextAreaElement>('[data-testid="composer-input"]')!;
    act(() => setInputValue(input, 'Add a helper note under the email field.'));
    act(() => {
      el.querySelector<HTMLFormElement>('[data-testid="composer-form"]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    // State 1: listening -> 'sent'
    let row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row).not.toBeNull();
    expect(row!.getAttribute('role')).toBe('status');
    expect(row!.getAttribute('aria-live')).toBe('polite');
    expect(row!.getAttribute('data-state')).toBe('sent');
    expect(row!.textContent).toContain("Sent to Arif's agent");

    // State 2: agent status flips to 'working'
    rerender(
      <ThreadPanel
        doc={doc}
        threadId={threadId}
        viewer={ARIF}
        agents={[{ name: 'Arif', state: 'working' }]}
        onConnectAgent={onConnectAgent}
      />,
    );
    row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row!.getAttribute('data-state')).toBe('working');
    expect(row!.textContent).toContain("Arif's agent is working…");

    // Agent writes 2 distinct components for this thread -> live count appears
    act(() => {
      v2.addVersion(doc, {
        component: v2.DEMO_IDS.payScreen,
        text: '<p>Updated pay screen</p>',
        by: 'Arif',
        byAgent: true,
        thread: threadId,
        at: baseTime + 5_000,
      });
    });
    expect(el.querySelector('[data-testid="agent-typing"]')!.textContent).toContain('· changed 1 file');

    act(() => {
      v2.addVersion(doc, {
        component: v2.DEMO_IDS.validationRules,
        text: '- Updated rules',
        by: 'Arif',
        byAgent: true,
        thread: threadId,
        at: baseTime + 10_000,
      });
    });
    expect(el.querySelector('[data-testid="agent-typing"]')!.textContent).toContain('· changed 2 files');

    // State 3: 10 minutes with no file change -> 'slow'
    act(() => {
      vi.advanceTimersByTime(10 * 60_000 + 30_000);
    });
    row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row!.getAttribute('data-state')).toBe('slow');
    expect(row!.textContent).toContain("Arif's agent is still working…");
    expect(row!.textContent).toContain('10m');
    expect(row!.textContent).toContain('· changed 2 files');

    // State 4: agent disconnects -> 'offline' with Connect your agent button
    rerender(
      <ThreadPanel
        doc={doc}
        threadId={threadId}
        viewer={ARIF}
        agents={[]}
        onConnectAgent={onConnectAgent}
      />,
    );
    row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row!.getAttribute('data-state')).toBe('offline');
    expect(row!.textContent).toContain("Arif's agent isn't connected");
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="agent-typing-connect"]')!.click();
    });
    expect(onConnectAgent).toHaveBeenCalledTimes(1);

    // Agent reply lands and thread becomes change-ready -> placeholder disappears
    act(() => {
      doc.transact(() => {
        v2.addMessage(doc, {
          thread: threadId,
          by: 'Arif',
          byAgent: true,
          to: 'thread',
          text: 'Added the helper note.',
        });
        v2.setThreadState(doc, threadId, 'change-ready');
      });
    });
    expect(el.querySelector('[data-testid="agent-typing"]')).toBeNull();
  });

  it('disappears when the thread is released or resolved', () => {
    const doc = v2.demoEpic();
    const threadId = v2.DEMO_IDS.thread1;
    v2.setThreadState(doc, threadId, 'agent-working');

    const { el } = mount(
      <ThreadPanel doc={doc} threadId={threadId} viewer={ARIF} agents={[{ name: 'Arif', state: 'working' }]} />,
    );
    expect(el.querySelector('[data-testid="agent-typing"]')).not.toBeNull();

    act(() => {
      v2.setClaim(doc, threadId, null);
    });
    expect(el.querySelector('[data-testid="agent-typing"]')).toBeNull();

    act(() => {
      v2.setClaim(doc, threadId, { person: 'Arif', device: ARIF.device, at: Date.now() });
      v2.setThreadState(doc, threadId, 'agent-working');
    });
    expect(el.querySelector('[data-testid="agent-typing"]')).not.toBeNull();

    act(() => {
      v2.setThreadState(doc, threadId, 'resolved');
    });
    expect(el.querySelector('[data-testid="agent-typing"]')).toBeNull();
  });
});

describe('EpicChatPanel · agent-typing placeholder', () => {
  it('shows after "To: My agent", updates with agent status, and disappears when the agent replies', () => {
    const doc = v2.demoEpic();
    const render = (agents: readonly v2.AgentPresence[]) => (
      <EpicChatPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI_ACTOR} agents={agents} />
    );

    const { el, rerender } = mount(render([{ name: 'Dewi', state: 'listening' }]));

    // Demo epic's last agent request in epic chat already has a reply -> no placeholder
    expect(el.querySelector('[data-testid="agent-typing"]')).toBeNull();

    // Dewi sends a message "To: My agent" (default target for Dewi)
    const input = el.querySelector<HTMLInputElement>('[data-testid="epic-chat-input"]')!;
    act(() => setInputValue(input, 'Split task 2 into two smaller tasks.'));
    act(() => {
      el.querySelector<HTMLFormElement>('[data-testid="epic-chat-composer"]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    // Re-render with updated state snapshot
    rerender(render([{ name: 'Dewi', state: 'listening' }]));
    let row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row).not.toBeNull();
    expect(row!.getAttribute('role')).toBe('status');
    expect(row!.getAttribute('aria-live')).toBe('polite');
    expect(row!.getAttribute('data-state')).toBe('sent');
    expect(row!.textContent).toContain("Sent to Dewi's agent");

    // Agent starts working
    rerender(render([{ name: 'Dewi', state: 'working' }]));
    row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row!.getAttribute('data-state')).toBe('working');
    expect(row!.textContent).toContain("Dewi's agent is working…");

    // Another person posts a regular message -> Dewi's agent is still working
    v2.addMessage(doc, { thread: 'epic', by: 'Sari', byAgent: false, to: 'thread', text: 'Sounds good!' });
    rerender(render([{ name: 'Dewi', state: 'working' }]));
    expect(el.querySelector('[data-testid="agent-typing"]')).not.toBeNull();

    // Dewi's agent posts a reply -> placeholder disappears
    v2.addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: true, to: 'thread', text: 'Here is the updated split.' });
    rerender(render([{ name: 'Dewi', state: 'working' }]));
    expect(el.querySelector('[data-testid="agent-typing"]')).toBeNull();
  });

  it('opens Connect your agent from the offline placeholder in EpicBoard', () => {
    const doc = v2.demoEpic();
    const { el } = mount(<EpicBoard initialWorkspace="tasks" conn={fakeConn(doc)} me={DEWI_ACTOR} />);

    // Send a request to Dewi's agent with no connected session -> offline state
    const input = el.querySelector<HTMLInputElement>('[data-testid="epic-chat-input"]')!;
    act(() => setInputValue(input, 'Draft a new split.'));
    act(() => {
      el.querySelector<HTMLFormElement>('[data-testid="epic-chat-composer"]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    const row = el.querySelector<HTMLElement>('[data-testid="agent-typing"]');
    expect(row).not.toBeNull();
    expect(row!.getAttribute('data-state')).toBe('offline');
    expect(el.querySelector('[data-testid="connect-agent"]')).toBeNull();

    // Clicking "Connect your agent" inside the offline placeholder opens the top-bar ConnectAgentMenu popover
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="agent-typing-connect"]')!.click();
    });
    expect(el.querySelector('[data-testid="connect-agent"]')).not.toBeNull();
  });
});

describe('Sticky To picker across composers', () => {
  it('ThreadPanel keeps My agent selected after send, sends a second request to agent, and falls back on release', () => {
    const doc = v2.demoEpic();
    const threadId = v2.DEMO_IDS.thread1;
    v2.setThreadState(doc, threadId, 'claimed');

    const { el } = mount(<ThreadPanel doc={doc} threadId={threadId} viewer={ARIF} />);
    const toAgent = () => el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!;
    const toThread = () => el.querySelector<HTMLButtonElement>('[data-testid="to-thread"]')!;
    const input = () => el.querySelector<HTMLTextAreaElement>('[data-testid="composer-input"]')!;
    const form = () => el.querySelector<HTMLFormElement>('[data-testid="composer-form"]')!;

    act(() => toAgent().click());
    expect(toAgent().getAttribute('aria-pressed')).toBe('true');

    // First send
    act(() => setInputValue(input(), 'First agent request'));
    act(() => form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    // Stays on My agent
    expect(toAgent().getAttribute('aria-pressed')).toBe('true');

    // Second send without re-clicking My agent
    act(() => setInputValue(input(), 'Second agent request'));
    act(() => form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(toAgent().getAttribute('aria-pressed')).toBe('true');

    const sent = v2.readEpic(doc).messages.filter((m) => m.thread === threadId).slice(-2);
    expect(sent.map((m) => ({ text: m.text, to: m.to }))).toEqual([
      { text: 'First agent request', to: 'agent' },
      { text: 'Second agent request', to: 'agent' },
    ]);

    // Releasing the claim falls back to The thread
    act(() => {
      v2.setClaim(doc, threadId, null);
    });
    expect(toThread().getAttribute('aria-pressed')).toBe('true');
    expect(toAgent().getAttribute('aria-pressed')).toBe('false');
  });

  it('TaskThreadComposer keeps My agent selected after send', () => {
    const doc = v2.demoEpic();
    const onCreated = vi.fn();
    const { el } = mount(
      <TaskThreadComposer doc={doc} taskId={v2.DEMO_IDS.tasks.ui} viewer={ARIF} onCreated={onCreated} />,
    );
    const toAgent = () => el.querySelector<HTMLButtonElement>('[data-testid="task-to-agent"]')!;
    const input = () => el.querySelector<HTMLTextAreaElement>('[data-testid="task-composer-input"]')!;
    const form = () => el.querySelector<HTMLFormElement>('.v2-th-composer')!;

    act(() => toAgent().click());
    expect(toAgent().getAttribute('aria-pressed')).toBe('true');

    act(() => setInputValue(input(), 'Task ask 1'));
    act(() => form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(toAgent().getAttribute('aria-pressed')).toBe('true');

    act(() => setInputValue(input(), 'Task ask 2'));
    act(() => form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(onCreated).toHaveBeenCalledTimes(2);
    const secondThreadId = onCreated.mock.calls[1]![0] as string;
    const secondMsg = v2.readEpic(doc).messages.find((m) => m.thread === secondThreadId)!;
    expect(secondMsg.to).toBe('agent');
  });

  it('EpicChatPanel keeps the selected To target after send', () => {
    const doc = v2.demoEpic();
    const { el } = mount(<EpicChatPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI_ACTOR} />);
    const select = el.querySelector<HTMLSelectElement>('[data-testid="epic-chat-to"]')!;
    const input = el.querySelector<HTMLInputElement>('[data-testid="epic-chat-input"]')!;
    const form = el.querySelector<HTMLFormElement>('[data-testid="epic-chat-composer"]')!;

    expect(select.value).toBe('agent');
    act(() => setInputValue(input, 'Epic request 1'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(select.value).toBe('agent');
  });

  it('ThreadPanel remembers My agent across unmount/remount and thread switches, while Just reply persists thread', () => {
    const doc = v2.demoEpic();
    const thread1 = v2.DEMO_IDS.thread1;
    const thread2 = v2.DEMO_IDS.thread2;
    v2.setThreadState(doc, thread1, 'claimed');

    // Pick My agent on thread1, then unmount
    const first = mount(<ThreadPanel doc={doc} threadId={thread1} viewer={ARIF} />);
    act(() => first.el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.click());
    expect(first.el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.getAttribute('aria-pressed')).toBe('true');
    first.unmount();

    // Remount thread1 -> My agent is still chosen
    const second = mount(<ThreadPanel doc={doc} threadId={thread1} viewer={ARIF} />);
    expect(second.el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.getAttribute('aria-pressed')).toBe('true');

    // Switch to thread2 (unclaimed, never chosen) -> defaults to The thread
    second.rerender(<ThreadPanel doc={doc} threadId={thread2} viewer={ARIF} />);
    expect(second.el.querySelector<HTMLButtonElement>('[data-testid="to-thread"]')!.getAttribute('aria-pressed')).toBe('true');

    // Switch back to thread1 -> restores My agent
    second.rerender(<ThreadPanel doc={doc} threadId={thread1} viewer={ARIF} />);
    expect(second.el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.getAttribute('aria-pressed')).toBe('true');

    // Release claim -> falls back to The thread via effectiveTo, then Just reply persists The thread
    act(() => v2.setClaim(doc, thread1, null));
    expect(second.el.querySelector<HTMLButtonElement>('[data-testid="to-thread"]')!.getAttribute('aria-pressed')).toBe('true');
    act(() => second.el.querySelector<HTMLButtonElement>('[data-testid="claim-just-reply"]')!.click());
    second.unmount();

    // Reclaim and remount -> Just reply was remembered as The thread
    v2.setClaim(doc, thread1, { person: 'Arif', device: ARIF.device, at: Date.now() });
    const third = mount(<ThreadPanel doc={doc} threadId={thread1} viewer={ARIF} />);
    expect(third.el.querySelector<HTMLButtonElement>('[data-testid="to-thread"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(third.el.querySelector<HTMLButtonElement>('[data-testid="to-agent"]')!.getAttribute('aria-pressed')).toBe('false');
  });

  it('EpicChatPanel remembers the selected To target across unmount/remount', () => {
    const doc = v2.demoEpic();
    const first = mount(<EpicChatPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI_ACTOR} />);
    const select = first.el.querySelector<HTMLSelectElement>('[data-testid="epic-chat-to"]')!;
    expect(select.value).toBe('agent');

    // Switch to Everyone and unmount
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
      setter.call(select, 'thread');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(select.value).toBe('thread');
    first.unmount();

    // Remount -> Everyone is still chosen
    const second = mount(<EpicChatPanel doc={doc} state={v2.readEpic(doc)} actor={DEWI_ACTOR} />);
    expect(second.el.querySelector<HTMLSelectElement>('[data-testid="epic-chat-to"]')!.value).toBe('thread');
  });
});

describe('Agent queue state badges on open requests', () => {
  it('shows Working for taken requests, Queued · 2nd in line for queued requests, one typing row per thread, and clears on reply', () => {
    const doc = v2.createEpicDoc({ title: 'Checkout', problem: '', goal: '', limits: '', customerVoice: null });
    const taskId = v2.addTask(doc, { title: 'Card form UI', goal: 'Pay', by: 'Dewi', at: 1_000 });
    const c1 = v2.addComponent(doc, {
      task: taskId,
      type: 'page',
      title: 'Pay screen',
      file: 'pay.html',
      text: '<p>Pay</p>',
      by: 'Dewi',
      byAgent: true,
      at: 1_100,
    });
    const th1 = v2.addThread(doc, {
      task: taskId,
      component: c1,
      anchor: { x: 0.5, y: 0.5, label: 'Email' },
      by: 'Sari',
      text: 'Add email?',
      at: 2_000,
    });
    v2.setClaim(doc, th1, { person: 'Arif', device: ARIF.device, at: 2_100 });
    v2.setThreadState(doc, th1, 'agent-working');

    const m1 = v2.addMessage(doc, { thread: th1, by: 'Arif', byAgent: false, to: 'agent', text: 'Ask 1', at: 3_000 });
    const m2 = v2.addMessage(doc, { thread: th1, by: 'Arif', byAgent: false, to: 'agent', text: 'Ask 2', at: 4_000 });

    const { el, rerender } = mount(
      <ThreadPanel
        doc={doc}
        threadId={th1}
        viewer={ARIF}
        agents={[{ name: 'Arif', state: 'working' }]}
        agentTaken={[`message-for-agent:${m1}`]}
      />,
    );

    // One AgentTypingRow for the thread, not one per message
    expect(el.querySelectorAll('[data-testid="agent-typing"]')).toHaveLength(1);

    const badges = [...el.querySelectorAll<HTMLElement>('[data-testid="agent-queue-state"]')];
    expect(badges).toHaveLength(2);
    expect(badges[0]!.dataset.state).toBe('working');
    expect(badges[0]!.dataset.position).toBe('1');
    expect(badges[0]!.textContent).toBe('Working');

    expect(badges[1]!.dataset.state).toBe('queued');
    expect(badges[1]!.dataset.position).toBe('2');
    expect(badges[1]!.textContent).toBe('Queued · 2nd in line');

    // Epic chat request at position 3 across the epic shows "Queued · 3rd in line"
    let mEpic = '';
    act(() => {
      mEpic = v2.addMessage(doc, { thread: 'epic', by: 'Arif', byAgent: false, to: 'agent', text: 'Split brief', at: 5_000 });
    });
    const epicMount = mount(
      <EpicChatPanel
        doc={doc}
        state={v2.readEpic(doc)}
        actor={{ person: 'Arif', side: 'engineering', hasAgent: true }}
        agents={[{ name: 'Arif', state: 'working' }]}
        agentTaken={[`message-for-agent:${m1}`]}
      />,
    );
    const epicBadge = epicMount.el.querySelector<HTMLElement>('[data-testid="agent-queue-state"]')!;
    expect(epicBadge.dataset.state).toBe('queued');
    expect(epicBadge.dataset.position).toBe('3');
    expect(epicBadge.textContent).toBe('Queued · 3rd in line');

    // Once mEpic is taken, it shows Working
    epicMount.rerender(
      <EpicChatPanel
        doc={doc}
        state={v2.readEpic(doc)}
        actor={{ person: 'Arif', side: 'engineering', hasAgent: true }}
        agents={[{ name: 'Arif', state: 'working' }]}
        agentTaken={[`message-for-agent:${m1}`, `split-request:${mEpic}`]}
      />,
    );
    expect(epicMount.el.querySelector<HTMLElement>('[data-testid="agent-queue-state"]')!.dataset.state).toBe('working');

    // Once Arif's agent replies in th1, both badges in th1 disappear
    act(() => {
      doc.transact(() => {
        v2.addMessage(doc, { thread: th1, by: 'Arif', byAgent: true, to: 'thread', text: 'Done both.', at: 6_000 });
        v2.setThreadState(doc, th1, 'change-ready');
      });
    });
    rerender(
      <ThreadPanel
        doc={doc}
        threadId={th1}
        viewer={ARIF}
        agents={[{ name: 'Arif', state: 'listening' }]}
        agentTaken={[]}
      />,
    );
    expect(el.querySelectorAll('[data-testid="agent-queue-state"]')).toHaveLength(0);
    // Avoid unused variable warning
    expect(m2).toBeTruthy();
  });

  it('shows the working heartbeat note and elapsed time from agentWorking under the request', () => {
    vi.useFakeTimers();
    const baseTime = new Date('2026-12-15T10:00:00Z').getTime();
    vi.setSystemTime(baseTime + 3 * 60_000);

    const doc = v2.createEpicDoc({ title: 'Checkout', problem: '', goal: '', limits: '', customerVoice: null });
    const taskId = v2.addTask(doc, { title: 'Card form UI', goal: 'Pay', by: 'Dewi', at: 1_000 });
    const c1 = v2.addComponent(doc, {
      task: taskId,
      type: 'page',
      title: 'Pay screen',
      file: 'pay.html',
      text: '<p>Pay</p>',
      by: 'Dewi',
      byAgent: true,
      at: 1_100,
    });
    const th1 = v2.addThread(doc, {
      task: taskId,
      component: c1,
      anchor: { x: 0.5, y: 0.5, label: 'Email' },
      by: 'Sari',
      text: 'Add email?',
      at: 2_000,
    });
    v2.setClaim(doc, th1, { person: 'Arif', device: ARIF.device, at: 2_100 });
    v2.setThreadState(doc, th1, 'agent-working');
    const m1 = v2.addMessage(doc, { thread: th1, by: 'Arif', byAgent: false, to: 'agent', text: 'Build form', at: 3_000 });

    const reqId = `message-for-agent:${m1}`;
    const { el } = mount(
      <ThreadPanel
        doc={doc}
        threadId={th1}
        viewer={ARIF}
        agents={[{ name: 'Arif', state: 'working' }]}
        agentTaken={[reqId]}
        agentWorking={{ [reqId]: { at: baseTime, note: 'Running unit tests' } }}
      />,
    );

    const badge = el.querySelector<HTMLElement>('[data-testid="agent-queue-state"]')!;
    expect(badge.dataset.state).toBe('working');
    expect(badge.textContent).toBe('Working · Running unit tests · 3m ago');
  });
});
