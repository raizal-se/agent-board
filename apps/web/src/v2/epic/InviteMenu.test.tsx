// @vitest-environment jsdom
import type { PeerState } from '@agent-board/sync/peer';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_VIEW, type Session, type SessionView } from '../../peer/session';
import { InviteMenu, inviteStep } from './InviteMenu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LINK = 'https://agent-board-9nb.pages.dev/#b=board1&s=secret&r=root';

function peerState(over: Partial<PeerState> = {}): PeerState {
  return {
    me: { name: 'Raizal', side: 'engineering', kind: 'cli', pk: 'pk-me', fingerprint: 'f' },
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

/** A session whose view the test sets; each call is recorded. */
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
    makeTicket: vi.fn(async (t) => `${LINK}&t=ticket-for-${t.name}`),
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
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('inviteStep', () => {
  it('a board that is not shared, on the host tab, offers to share', () => {
    expect(inviteStep({ ...EMPTY_VIEW, mode: 'hub', shared: false })).toBe('share');
  });
  it('a shared board with no link yet is starting', () => {
    expect(inviteStep({ ...EMPTY_VIEW, mode: 'hub', shared: true })).toBe('starting');
  });
  it('a guest that is not let in yet may not invite', () => {
    expect(inviteStep({ ...EMPTY_VIEW, mode: 'peer', shared: true, peer: peerState({ member: false }) })).toBe('wait');
    expect(inviteStep({ ...EMPTY_VIEW, mode: 'hub', shared: true, peer: peerState({ member: false }) })).toBe('wait');
  });
  it('a member with the link can invite', () => {
    expect(inviteStep({ ...EMPTY_VIEW, mode: 'hub', shared: true, link: LINK, peer: peerState() })).toBe('invite');
  });
});

describe('InviteMenu', () => {
  it('the host tab shares the board from the page, then shows the link', async () => {
    const { session, set } = fakeSession({ mode: 'hub', shared: false });
    const el = mount(<InviteMenu session={session} />);
    expect(q(el, 'invite-pop')).toBeNull();
    await click(q(el, 'invite-button'));
    expect(q(el, 'invite-pop')?.dataset.step).toBe('share');
    await click(q(el, 'share-board'));
    expect(session.share).toHaveBeenCalledTimes(1);
    expect((q(el, 'share-board') as HTMLButtonElement).disabled).toBe(true);
    set({ shared: true, link: LINK, peer: peerState() });
    expect(q(el, 'invite-pop')?.dataset.step).toBe('invite');
    expect((q(el, 'invite-link') as HTMLInputElement).value).toBe(LINK);
  });

  it('copies the board link and says Copied for a moment', async () => {
    vi.useFakeTimers();
    try {
      const { session } = fakeSession({ mode: 'hub', shared: true, link: LINK, peer: peerState() });
      const el = mount(<InviteMenu session={session} />);
      await click(q(el, 'invite-button'));
      const copy = q(el, 'invite-link')!.parentElement!.querySelector('[data-testid="copy"]');
      await click(copy);
      expect(writeText).toHaveBeenCalledWith(LINK);
      expect(copy?.textContent).toBe('Copied');
      act(() => void vi.advanceTimersByTime(2100));
      expect(copy?.textContent).toBe('Copy');
    } finally {
      vi.useRealTimers();
    }
  });

  it('makes a personal invite for a named person and side', async () => {
    const { session } = fakeSession({ mode: 'hub', shared: true, link: LINK, peer: peerState() });
    const el = mount(<InviteMenu session={session} />);
    await click(q(el, 'invite-button'));
    const make = q(el, 'ticket-make') as HTMLButtonElement;
    expect(make.disabled).toBe(true);
    type(q(el, 'ticket-name') as HTMLInputElement, 'Sari');
    const sales = [...el.querySelectorAll<HTMLInputElement>('input[name="ticket-side"]')].find((i) => i.value === 'sales')!;
    await click(sales);
    await click(make);
    expect(session.makeTicket).toHaveBeenCalledWith({ name: 'Sari', side: 'sales' });
    expect((q(el, 'ticket-link') as HTMLInputElement).value).toBe(`${LINK}&t=ticket-for-Sari`);
  });

  it('lists open personal invites, each with Cancel', async () => {
    const tickets = [{ tid: 'tk1', name: 'Arif', side: 'engineering' as const, usesLeft: 1, exp: Date.now() + 86_400_000, byName: 'Raizal' }];
    const { session } = fakeSession({ mode: 'hub', shared: true, link: LINK, peer: peerState({ tickets }) });
    const el = mount(<InviteMenu session={session} />);
    await click(q(el, 'invite-button'));
    const row = q(el, 'open-ticket');
    expect(row?.dataset.name).toBe('Arif');
    await click(row!.querySelector('button'));
    expect(session.cancelTicket).toHaveBeenCalledWith('tk1');
  });

  it('shows people waiting to join with their code, a count on Invite, and Let in / Not now', async () => {
    const requests = [
      { pk: 'pk-budi', rid: 'r1', name: 'Budi', side: 'product' as const, kind: 'browser' as const, at: 1, nameTaken: false, fingerprint: 'x', code: '417' },
    ];
    const { session } = fakeSession({ mode: 'hub', shared: true, link: LINK, peer: peerState({ requests }) });
    const el = mount(<InviteMenu session={session} />);
    expect(q(el, 'invite-waiting-count')?.textContent).toBe('1');
    await click(q(el, 'invite-button'));
    const req = q(el, 'join-request')!;
    expect(req.dataset.name).toBe('Budi');
    expect(q(el, 'join-code')?.textContent).toContain('417');
    const [letIn, notNow] = [...req.querySelectorAll('button')];
    expect(letIn?.textContent).toBe('Let in');
    expect(notNow?.textContent).toBe('Not now');
    await click(letIn!);
    expect(session.approve).toHaveBeenCalledWith('pk-budi');
    await click(notNow!);
    expect(session.deny).toHaveBeenCalledWith('pk-budi');
  });

  it('a guest that is not let in sees no link and cannot invite', async () => {
    const { session } = fakeSession({ mode: 'peer', shared: true, link: null, peer: peerState({ member: false }) });
    const el = mount(<InviteMenu session={session} />);
    await click(q(el, 'invite-button'));
    expect(q(el, 'invite-wait')).not.toBeNull();
    expect(q(el, 'invite-link')).toBeNull();
    expect(q(el, 'invite-person')).toBeNull();
    expect(q(el, 'share-board')).toBeNull();
  });

  it('closes on Escape and on a click outside', async () => {
    const { session } = fakeSession({ mode: 'hub', shared: true, link: LINK, peer: peerState() });
    const el = mount(<InviteMenu session={session} />);
    await click(q(el, 'invite-button'));
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(q(el, 'invite-pop')).toBeNull();
    await click(q(el, 'invite-button'));
    act(() => void document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(q(el, 'invite-pop')).toBeNull();
  });
});
