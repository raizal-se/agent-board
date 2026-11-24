import { describe, expect, it, vi } from 'vitest';
import { Heights } from './heights';

describe('Heights', () => {
  it('keeps a measured height, rounded up, and tells the page', () => {
    const h = new Heights();
    const cb = vi.fn();
    h.subscribe(cb);
    h.set('x', 120.2);
    expect(h.get('x')).toBe(121);
    expect(h.version()).toBe(1);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('leaves small changes alone, so nothing twitches', () => {
    const h = new Heights();
    h.set('x', 100);
    h.set('x', 102);
    expect(h.get('x')).toBe(100);
    expect(h.version()).toBe(1);
    h.set('x', 110);
    expect(h.get('x')).toBe(110);
    expect(h.version()).toBe(2);
  });

  it('stops telling a page that unsubscribed', () => {
    const h = new Heights();
    const cb = vi.fn();
    const off = h.subscribe(cb);
    off();
    h.set('x', 50);
    expect(cb).not.toHaveBeenCalled();
  });
});
