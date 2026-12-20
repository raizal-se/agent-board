import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JoinRetry, retryDelay, STUCK_AFTER_MS, waitedText } from './joinRetry';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('retryDelay', () => {
  it('doubles from 10 s and stops at 60 s', () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelay)).toEqual([10_000, 20_000, 40_000, 60_000, 60_000, 60_000]);
  });
});

describe('waitedText', () => {
  it('shows minutes and seconds', () => {
    expect(waitedText(0)).toBe('0:00');
    expect(waitedText(25_400)).toBe('0:25');
    expect(waitedText(65_000)).toBe('1:05');
    expect(waitedText(720_000)).toBe('12:00');
    expect(waitedText(-5)).toBe('0:00');
  });
});

describe('JoinRetry', () => {
  it('is stuck after 10 s and counts the time waited', () => {
    const r = new JoinRetry({ reconnect: () => {} });
    vi.advanceTimersByTime(STUCK_AFTER_MS - 1);
    expect(r.stuck()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(r.stuck()).toBe(true);
    vi.advanceTimersByTime(15_000);
    expect(waitedText(r.waited())).toBe('0:25');
    r.stop();
  });

  it('ticks every second while it runs', () => {
    const onTick = vi.fn();
    const r = new JoinRetry({ reconnect: () => {}, onTick });
    vi.advanceTimersByTime(3_000);
    expect(onTick).toHaveBeenCalledTimes(3);
    r.stop();
    vi.advanceTimersByTime(3_000);
    expect(onTick).toHaveBeenCalledTimes(3);
  });

  it('rejoins on its own at 10 s, 30 s, 70 s, then every 60 s', async () => {
    const reconnect = vi.fn(async () => {});
    const r = new JoinRetry({ reconnect });
    const at: number[] = [];
    reconnect.mockImplementation(async () => void at.push(r.waited()));
    await vi.advanceTimersByTimeAsync(200_000);
    expect(at).toEqual([10_000, 30_000, 70_000, 130_000, 190_000]);
    r.stop();
  });

  it('Try again rejoins now and starts the backoff over', async () => {
    const at: number[] = [];
    const r: JoinRetry = new JoinRetry({ reconnect: async () => void at.push(r.waited()) });
    await vi.advanceTimersByTimeAsync(35_000); // auto at 10 s and 30 s; next would be 70 s
    r.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(at).toEqual([10_000, 30_000, 35_000, 45_000]);
    r.stop();
  });

  it('a slow rejoin is not started twice; the next try waits for it', async () => {
    let finish: () => void = () => {};
    const reconnect = vi.fn(() => new Promise<void>((res) => (finish = res)));
    const r = new JoinRetry({ reconnect });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(reconnect).toHaveBeenCalledTimes(1);
    r.retryNow();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(reconnect).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(reconnect).toHaveBeenCalledTimes(2);
    r.stop();
  });

  it('a failed rejoin keeps the schedule', async () => {
    const reconnect = vi.fn(async () => {
      throw new Error('relay down');
    });
    const r = new JoinRetry({ reconnect });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(reconnect).toHaveBeenCalledTimes(2);
    r.stop();
  });

  it('does nothing after stop', async () => {
    const reconnect = vi.fn();
    const r = new JoinRetry({ reconnect });
    r.stop();
    r.retryNow();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(reconnect).not.toHaveBeenCalled();
  });
});
