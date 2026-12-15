// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../board/connection';
import { EpicBoard } from './epic/EpicBoard';
import { EpicChatPanel } from './epic/EpicChatPanel';
import { ThreadPanel, type Viewer } from './thread';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  vi.useRealTimers();
});

function mount(node: React.ReactNode): { el: HTMLElement; rerender: (next: React.ReactNode) => void } {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root: Root = createRoot(el);
  act(() => root.render(node));
  cleanup = () => {
    act(() => root.unmount());
    el.remove();
  };
  return {
    el,
    rerender: (next) => act(() => root.render(next)),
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
    const { el } = mount(<EpicBoard conn={fakeConn(doc)} me={DEWI_ACTOR} />);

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
