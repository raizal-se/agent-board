// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import type { OnlinePeer, PeerState } from '@agent-board/sync/peer';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import { EMPTY_VIEW, type Session, type SessionView } from '../../peer/session';
import { requestSnippet } from './AgentQueueBadge';
import { TopBar } from './TopBar';

vi.mock('../task/TaskCanvas', () => ({
  TaskCanvas: () => <div data-testid="mock-task-canvas" />,
}));

import { TaskBoard } from '../task/TaskBoard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LONG =
  'Make the card number field group digits in fours and keep the caret where it was while typing quickly';

/** The demo epic plus two more requests for Arif's agent: one in Card form UI thread 1, one in epic chat. */
function queueDoc() {
  const doc = v2.demoEpic();
  const base = Date.now();
  v2.setClaim(doc, v2.DEMO_IDS.thread1, { person: 'Arif', device: 'd-arif', at: base });
  const inThread = v2.addMessage(doc, { thread: v2.DEMO_IDS.thread1, by: 'Arif', byAgent: false, to: 'agent', text: LONG, at: base + 1_000 });
  const inEpic = v2.addMessage(doc, { thread: 'epic', by: 'Arif', byAgent: false, to: 'agent', text: 'Split the refund task', at: base + 2_000 });
  const queue = v2.agentQueue(v2.readEpic(doc), 'Arif');
  return { doc, queue, inThread, inEpic };
}

function peerState(over: Partial<PeerState> = {}): PeerState {
  return {
    me: { name: 'Dewi', side: 'product', kind: 'browser', pk: 'pk-dewi', fingerprint: 'f' },
    member: true,
    join: { step: 'in' },
    online: [],
    members: [],
    requests: [],
    closed: [],
    blocked: [],
    linked: true,
    tickets: [],
    invitedBy: null,
    ...over,
  };
}

function arifCli(over: Partial<OnlinePeer> = {}): OnlinePeer {
  return { id: 'p-arif', pk: 'pk-arif', name: 'Arif', side: 'engineering', kind: 'cli', via: null, cursor: null, agent: 'working', ...over };
}

function fakeSession(view: Partial<SessionView>): Session {
  const v: SessionView = { ...EMPTY_VIEW, ...view };
  return {
    view: () => v,
    onChange: () => () => {},
    approve: vi.fn(),
    deny: vi.fn(),
    revoke: vi.fn(),
    removePerson: vi.fn(),
    makeTicket: vi.fn(async () => ''),
    cancelTicket: vi.fn(),
    share: vi.fn(),
    setCursor: vi.fn(),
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

function epicBar(doc: Y.Doc, session: Session, onOpenAgentRequest?: (item: v2.AgentQueueItem) => void) {
  return mount(
    <TopBar
      epicTitle="Checkout"
      status="online"
      onlinePeople={[]}
      forYouCount={0}
      onForYou={() => {}}
      session={session}
      state={v2.readEpic(doc)}
      onOpenAgentRequest={onOpenAgentRequest}
    />,
  );
}

const badgeOf = (el: HTMLElement, name: string) => el.querySelector<HTMLButtonElement>(`[data-testid="agent-badge"][data-name="${name}"]`)!;
const rowsOf = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>('[data-testid="agent-queue-row"]')];

describe('agent badge queue', () => {
  it("counts the agent's open requests and lists them oldest first across tasks and epic chat", () => {
    const { doc, queue } = queueDoc();
    expect(queue).toHaveLength(3);
    const [first, second, third] = queue as [v2.AgentQueueItem, v2.AgentQueueItem, v2.AgentQueueItem];
    // Arif's own hub tab: the CLI reports the first request taken with a note.
    const session = fakeSession({
      me: { name: 'Arif', side: 'engineering' },
      agent: 'working',
      agentTaken: [first.id],
      agentWorking: { [first.id]: { at: Date.now() - 3 * 60_000, note: 'wiring the API' } },
    });
    const el = epicBar(doc, session);

    const badge = badgeOf(el, 'Arif');
    expect(badge.tagName).toBe('BUTTON');
    expect(badge.getAttribute('aria-expanded')).toBe('false');
    expect(badge.querySelector('[data-testid="agent-queue-count"]')?.textContent).toBe('2 queued · 1 working');

    act(() => badge.click());
    expect(badge.getAttribute('aria-expanded')).toBe('true');
    const pop = el.querySelector('[data-testid="agent-queue-pop"]')!;
    expect(pop.getAttribute('role')).toBe('dialog');

    const rows = rowsOf(el);
    expect(rows.map((r) => r.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
    expect(rows.map((r) => r.dataset.position)).toEqual(['1', '2', '3']);
    expect(rows.map((r) => r.dataset.threadId)).toEqual([first.thread, second.thread, third.thread]);
    expect(rows.map((r) => r.dataset.state)).toEqual(['working', 'queued', 'queued']);
    expect(second.thread).toBe(v2.DEMO_IDS.thread1);
    expect(third.thread).toBe('epic');

    expect(rows[0]!.textContent).toContain('3 · Payments API');
    expect(rows[0]!.textContent).toContain('Working · wiring the API');
    expect(rows[1]!.textContent).toContain('2 · Card form UI');
    expect(rows[1]!.textContent).toContain('thread #1');
    expect(rows[1]!.textContent).toContain(requestSnippet(LONG));
    expect(rows[1]!.textContent).not.toContain(LONG);
    expect(rows[1]!.textContent).toContain('Queued');
    expect(rows[1]!.textContent).toContain('just now');
    expect(rows[2]!.textContent).toContain('Epic chat');
    expect(rows[2]!.textContent).not.toContain('thread #');
    expect(rows[2]!.textContent).toContain('Split the refund task');
  });

  it('a row click goes to that request and closes the popover', () => {
    const { doc, queue } = queueDoc();
    const onOpen = vi.fn();
    const el = epicBar(doc, fakeSession({ me: { name: 'Arif', side: 'engineering' }, agent: 'listening' }), onOpen);
    act(() => badgeOf(el, 'Arif').click());
    act(() => rowsOf(el)[1]!.click());
    expect(onOpen).toHaveBeenCalledWith(queue[1]);
    expect(el.querySelector('[data-testid="agent-queue-pop"]')).toBeNull();
  });

  it('shows "Nothing waiting" and no count when the agent has no open requests', () => {
    const doc = v2.demoEpic();
    const el = epicBar(doc, fakeSession({ me: { name: 'Dewi', side: 'product' }, agent: 'listening' }));
    const badge = badgeOf(el, 'Dewi');
    expect(badge.querySelector('[data-testid="agent-queue-count"]')).toBeNull();
    act(() => badge.click());
    expect(el.querySelector('[data-testid="agent-queue-empty"]')?.textContent).toBe('Nothing waiting');
    expect(rowsOf(el)).toHaveLength(0);
  });

  it('Escape and a click outside close the popover', () => {
    const { doc } = queueDoc();
    const el = epicBar(doc, fakeSession({ me: { name: 'Arif', side: 'engineering' }, agent: 'listening' }));
    const badge = badgeOf(el, 'Arif');

    act(() => badge.click());
    expect(el.querySelector('[data-testid="agent-queue-pop"]')).not.toBeNull();
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(el.querySelector('[data-testid="agent-queue-pop"]')).toBeNull();
    expect(badge.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(badge);

    act(() => badge.click());
    // A click inside keeps it open; a click outside closes it.
    act(() => el.querySelector('[data-testid="agent-queue-pop"]')!.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(el.querySelector('[data-testid="agent-queue-pop"]')).not.toBeNull();
    act(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(el.querySelector('[data-testid="agent-queue-pop"]')).toBeNull();
  });

  it("another person's browser sees Working from that agent's presence", () => {
    const { doc, queue } = queueDoc();
    const taken = queue[1]!;
    // Dewi's browser joined the board: Arif's CLI peer shares what it took in presence.
    const session = fakeSession({
      mode: 'peer',
      me: { name: 'Dewi', side: 'product' },
      peer: peerState({
        online: [arifCli({ agentTaken: [taken.id], agentWorking: { [taken.id]: { at: Date.now(), note: 'grouping digits' } } })],
      }),
    });
    const el = epicBar(doc, session);
    const badge = badgeOf(el, 'Arif');
    expect(badge.querySelector('[data-testid="agent-queue-count"]')?.textContent).toBe('2 queued · 1 working');
    act(() => badge.click());
    const rows = rowsOf(el);
    expect(rows.map((r) => r.dataset.state)).toEqual(['queued', 'working', 'queued']);
    expect(rows[1]!.textContent).toContain('Working · grouping digits');
  });

  it('an older peer without taken ids still shows the queue as Queued', () => {
    const { doc } = queueDoc();
    const session = fakeSession({ mode: 'peer', me: { name: 'Dewi', side: 'product' }, peer: peerState({ online: [arifCli()] }) });
    const el = epicBar(doc, session);
    expect(badgeOf(el, 'Arif').querySelector('[data-testid="agent-queue-count"]')?.textContent).toBe('3 queued');
  });

  it('the task top bar badge has the count and its rows open the thread on this task, or go to another task or the epic', () => {
    const { doc, queue } = queueDoc();
    const onOpenThread = vi.fn();
    const onSelectTask = vi.fn();
    const onBackToEpic = vi.fn();
    const session = fakeSession({ me: { name: 'Arif', side: 'engineering' }, agent: 'listening' });
    const el = mount(
      <TaskBoard
        doc={doc}
        taskId={v2.DEMO_IDS.tasks.ui}
        me={{ person: 'Dewi', side: 'product', hasAgent: true }}
        session={session}
        onOpenThread={onOpenThread}
        onSelectTask={onSelectTask}
        onBackToEpic={onBackToEpic}
      />,
    );
    const badge = el.querySelector<HTMLButtonElement>('.v2-task-topbar [data-testid="agent-badge"][data-name="Arif"]')!;
    expect(badge.textContent).toContain('Arif · listening');
    expect(badge.querySelector('[data-testid="agent-queue-count"]')?.textContent).toBe('3 queued');

    const clickRow = (i: number) => {
      act(() => badge.click());
      act(() => rowsOf(el)[i]!.click());
    };
    clickRow(1);
    expect(onOpenThread).toHaveBeenCalledWith(v2.DEMO_IDS.thread1);
    clickRow(0);
    expect(onSelectTask).toHaveBeenCalledWith(queue[0]!.task);
    clickRow(2);
    expect(onBackToEpic).toHaveBeenCalledTimes(1);
  });
});

describe('requestSnippet', () => {
  it('keeps short text and cuts long text to about 60 characters on one line', () => {
    expect(requestSnippet('  Split\nthe brief  ')).toBe('Split the brief');
    const s = requestSnippet(LONG);
    expect(s.length).toBeLessThanOrEqual(60);
    expect(s.endsWith('…')).toBe(true);
  });
});
