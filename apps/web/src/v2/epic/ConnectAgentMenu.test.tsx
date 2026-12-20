// @vitest-environment jsdom
import { SALES_NO_AGENT, v2 } from '@agent-board/model';
import type { PeerState } from '@agent-board/sync/peer';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_VIEW, type Session, type SessionView } from '../../peer/session';
import { ConnectAgentMenu } from './ConnectAgentMenu';
import { TopBar } from './TopBar';

vi.mock('../task/TaskCanvas', () => ({
  TaskCanvas: () => <div data-testid="mock-task-canvas" />,
}));

import { TaskBoard } from '../task/TaskBoard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LINK = 'https://agent-board-9nb.pages.dev/#b=board1&s=secret&r=root';

function peerState(over: Partial<PeerState> = {}): PeerState {
  return {
    me: { name: 'Raizal', side: 'engineering', kind: 'browser', pk: 'pk-me', fingerprint: 'f' },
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

function fakeSession(start: Partial<SessionView>) {
  let view: SessionView = { ...EMPTY_VIEW, me: { name: 'Raizal', side: 'engineering' }, ...start };
  const listeners = new Set<() => void>();
  const session: Session = {
    view: () => view,
    onChange: (h) => {
      listeners.add(h);
      return () => listeners.delete(h);
    },
    approve: vi.fn(),
    deny: vi.fn(),
    revoke: vi.fn(),
    removePerson: vi.fn(),
    makeTicket: vi.fn(async () => LINK),
    cancelTicket: vi.fn(),
    share: vi.fn(),
    setCursor: vi.fn(),
  };
  const set = (next: Partial<SessionView>) => {
    view = { ...view, ...next };
    act(() => listeners.forEach((l) => l()));
  };
  return { session, set };
}

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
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

const q = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const click = async (node: Element | null) => {
  expect(node).not.toBeNull();
  await act(async () => (node as HTMLElement).click());
};

describe('ConnectAgentMenu', () => {
  it('opens the prompt dialog for a shared peer board with join link, warning, and working Copy', async () => {
    vi.useFakeTimers();
    try {
      const { session } = fakeSession({
        mode: 'peer',
        shared: true,
        link: LINK,
        boardName: 'Checkout',
        peer: peerState(),
      });
      const el = mount(<ConnectAgentMenu session={session} epicTitle="Checkout" />);

      expect(q(el, 'connect-agent')).toBeNull();
      // No agent connected -> subtle hint dot is visible
      expect(q(el, 'connect-agent-hint')).not.toBeNull();

      await click(q(el, 'connect-agent-button'));
      const dialog = q(el, 'connect-agent');
      expect(dialog).not.toBeNull();
      expect(dialog?.dataset.mode).toBe('peer');

      const promptEl = q(el, 'agent-prompt') as HTMLTextAreaElement;
      expect(promptEl.readOnly).toBe(true);
      expect(promptEl.value).toContain(`join '${LINK}'`);
      expect(promptEl.value).toContain('Checkout');

      expect(q(el, 'prompt-warning')?.textContent).toBe(
        'Anyone with this prompt can ask to join. Send it only to your own agent.',
      );

      const copyBtn = q(el, 'copy')!;
      expect(copyBtn.textContent).toBe('Copy prompt');
      await click(copyBtn);
      expect(writeText).toHaveBeenCalledWith(promptEl.value);
      expect(copyBtn.textContent).toBe('Copied');
      act(() => void vi.advanceTimersByTime(2100));
      expect(copyBtn.textContent).toBe('Copy prompt');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the local board prompt with the hub cli command, wait <folder>, no join, and no invite warning', async () => {
    const localCli = 'node /Users/raizal/projects/agent-board/apps/cli/bin/agent-board.mjs';
    const { session } = fakeSession({
      mode: 'hub',
      folder: '/Users/raizal/checkout',
      cli: localCli,
      boardName: 'Checkout',
    });
    const el = mount(<ConnectAgentMenu session={session} epicTitle="Checkout" />);

    await click(q(el, 'connect-agent-button'));
    const dialog = q(el, 'connect-agent');
    expect(dialog?.dataset.mode).toBe('local');

    const promptEl = q(el, 'agent-prompt') as HTMLTextAreaElement;
    expect(promptEl.value).toContain(`${localCli} wait /Users/raizal/checkout`);
    expect(promptEl.value).toContain(`${localCli} reply /Users/raizal/checkout --thread`);
    expect(promptEl.value).not.toContain(v2.AGENT_BOARD_CLI);
    expect(promptEl.value).toContain('agent-board watch');
    expect(promptEl.value).not.toContain("join '");
    expect(q(el, 'prompt-warning')).toBeNull();
  });

  it('falls back to AGENT_BOARD_CLI and <folder> on a local board when the server did not send cli or folder', async () => {
    const { session } = fakeSession({
      mode: 'hub',
      folder: null,
      cli: null,
      boardName: 'Checkout',
    });
    const el = mount(<ConnectAgentMenu session={session} epicTitle="Checkout" />);

    await click(q(el, 'connect-agent-button'));
    const promptEl = q(el, 'agent-prompt') as HTMLTextAreaElement;
    expect(promptEl.value).toContain(`${v2.AGENT_BOARD_CLI} wait <folder>`);
    expect(promptEl.value).toContain(`${v2.AGENT_BOARD_CLI} reply <folder> --thread`);
  });

  it('disables the button for sales with the SALES_NO_AGENT tooltip', async () => {
    const { session } = fakeSession({
      mode: 'peer',
      me: { name: 'Sari', side: 'sales' },
      shared: true,
      link: LINK,
    });
    const el = mount(<ConnectAgentMenu session={session} epicTitle="Checkout" />);

    const btn = q(el, 'connect-agent-button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.title).toBe(SALES_NO_AGENT);
    expect(q(el, 'connect-agent-hint')).toBeNull();

    await click(btn);
    expect(q(el, 'connect-agent')).toBeNull();
  });

  it('closes on Escape and click outside', async () => {
    const { session } = fakeSession({ mode: 'hub', folder: '/tmp/epic' });
    const el = mount(<ConnectAgentMenu session={session} epicTitle="Checkout" />);

    await click(q(el, 'connect-agent-button'));
    expect(q(el, 'connect-agent')).not.toBeNull();
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(q(el, 'connect-agent')).toBeNull();

    await click(q(el, 'connect-agent-button'));
    expect(q(el, 'connect-agent')).not.toBeNull();
    act(() => void document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(q(el, 'connect-agent')).toBeNull();
  });
});

describe('v2 top bars: Connect your agent and agent status badges', () => {
  it('Epic TopBar shows agent listening/working badges next to online avatars and hides the dot when an agent is connected', () => {
    const { session } = fakeSession({
      mode: 'hub',
      me: { name: 'Dewi', side: 'product' },
      agent: 'listening',
      peer: peerState({
        me: { name: 'Dewi', side: 'product', kind: 'cli', pk: 'pk-dewi', fingerprint: 'f1' },
        online: [
          { id: 'p2', pk: 'pk-arif', name: 'Arif', side: 'engineering', kind: 'cli', via: null, cursor: null, agent: 'working' },
        ],
      }),
    });
    const el = mount(
      <TopBar
        epicTitle="Checkout"
        status="online"
        onlinePeople={[
          { name: 'Dewi', side: 'product' },
          { name: 'Arif', side: 'engineering' },
        ]}
        forYouCount={0}
        onForYou={() => {}}
        session={session}
      />,
    );

    const badges = [...el.querySelectorAll<HTMLElement>('[data-testid="agent-badge"]')];
    expect(badges).toHaveLength(2);
    expect(badges.map((b) => [b.dataset.name, b.dataset.state, b.textContent])).toEqual([
      ['Dewi', 'listening', 'listening'],
      ['Arif', 'working', 'working'],
    ]);
    // At least one agent is connected -> no subtle dot on the button
    expect(q(el, 'connect-agent-hint')).toBeNull();
    expect(q(el, 'connect-agent-button')).not.toBeNull();
  });

  it('TaskBoard top bar renders Connect your agent and agent status badges', async () => {
    const doc = v2.demoEpic();
    const { session } = fakeSession({
      mode: 'hub',
      me: { name: 'Arif', side: 'engineering' },
      folder: '/tmp/checkout',
      agent: 'listening',
    });
    const el = mount(
      <TaskBoard
        doc={doc}
        taskId={v2.DEMO_IDS.tasks.ui}
        me={{ person: 'Arif', side: 'engineering', hasAgent: true }}
        onlinePeople={['Arif']}
        session={session}
      />,
    );

    const badge = q(el, 'agent-badge');
    expect(badge?.dataset.name).toBe('Arif');
    expect(badge?.dataset.state).toBe('listening');
    expect(badge?.textContent).toContain('listening');

    await click(q(el, 'connect-agent-button'));
    expect((q(el, 'agent-prompt') as HTMLTextAreaElement).value).toContain('wait /tmp/checkout');
  });
});

describe('Epic header: the viewer agent status on the Connect button', () => {
  it.each([
    ['listening', 'Agent listening', false, true],
    ['working', 'Agent working', false, true],
    ['offline', 'Connect your agent', true, false],
  ] as const)('%s shows "%s"', (status, label, hint, dot) => {
    const { session } = fakeSession({ mode: 'peer', shared: true, link: LINK, peer: peerState() });
    const el = mount(<ConnectAgentMenu session={session} status={status} />);
    const btn = q(el, 'connect-agent-button')!;
    expect(btn.textContent).toBe(label);
    expect(btn.dataset.agentStatus).toBe(status);
    expect(q(el, 'connect-agent-hint') !== null).toBe(hint);
    expect(q(el, 'agent-status-dot') !== null).toBe(dot);
    // Never the banned "Connected" status word.
    expect(btn.textContent).not.toMatch(/\bConnected\b/);
  });
});
