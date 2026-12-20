// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JoinWait, RemovedScreen } from './JoinScreen';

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

describe('RemovedScreen', () => {
  it('shows a clear removed message with no board content', () => {
    const el = mount(<RemovedScreen />);
    const screen = el.querySelector('[data-testid="removed-screen"]');
    expect(screen).not.toBeNull();
    expect(screen?.textContent).toContain('You were removed from this board');
    expect(el.querySelector('[data-testid="epic-topbar"]')).toBeNull();
  });

  it('JoinWait renders RemovedScreen when join step is removed', () => {
    const el = mount(<JoinWait step={{ step: 'removed' }} />);
    expect(el.querySelector('[data-testid="removed-screen"]')).not.toBeNull();
    expect(el.textContent).toContain('You were removed from this board');
  });
});

describe('JoinWait while looking', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('after 10 s says why, shows the time waited and a Try again that rejoins', async () => {
    vi.useFakeTimers();
    const reconnect = vi.fn(async () => {});
    const el = mount(<JoinWait step={{ step: 'looking' }} onReconnect={reconnect} />);
    expect(el.querySelector('[data-testid="join-status"]')?.textContent).toBe('Looking for the people on this board…');
    act(() => void vi.advanceTimersByTime(9_000));
    expect(el.querySelector('[data-testid="join-stuck"]')).toBeNull();
    await act(async () => void (await vi.advanceTimersByTimeAsync(16_000)));
    const stuck = el.querySelector('[data-testid="join-stuck"]');
    expect(stuck?.textContent).toContain('Still connecting. Someone already on the board needs to be online.');
    expect(el.querySelector('[data-testid="join-waited"]')?.textContent).toBe('Waiting 0:25');
    // The automatic rejoin at 10 s.
    expect(reconnect).toHaveBeenCalledTimes(1);
    await act(async () => {
      (el.querySelector('[data-testid="join-try-again"]') as HTMLButtonElement).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(reconnect).toHaveBeenCalledTimes(2);
    // The status line e2e waits on is unchanged.
    expect(el.querySelector('[data-testid="join-status"]')?.textContent).toBe('Looking for the people on this board…');
  });

  it('shows no stuck note without a way to rejoin, or once someone answered', () => {
    vi.useFakeTimers();
    const el = mount(<JoinWait step={{ step: 'looking' }} />);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(el.querySelector('[data-testid="join-stuck"]')).toBeNull();
    cleanup?.();
    const reconnect = vi.fn();
    const el2 = mount(<JoinWait step={{ step: 'waiting', by: ['Raizal'] }} onReconnect={reconnect} />);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(el2.querySelector('[data-testid="join-stuck"]')).toBeNull();
    expect(reconnect).not.toHaveBeenCalled();
  });
});
