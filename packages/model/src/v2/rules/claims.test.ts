import { describe, expect, it } from 'vitest';
import type { Claim } from '../types';
import { lostClaimMessage, resolveClaim } from './claims';

describe('resolveClaim', () => {
  it('picks the earlier timestamp regardless of argument order', () => {
    const nia: Claim = { person: 'Nia', device: 'dev-z', at: 1000 };
    const arif: Claim = { person: 'Arif', device: 'dev-a', at: 1005 };
    expect(resolveClaim(nia, arif)).toBe(nia);
    expect(resolveClaim(arif, nia)).toBe(nia);
    expect(resolveClaim(nia, arif)).toBe(resolveClaim(arif, nia));
  });

  it('breaks a same-millisecond tie by lower device id, symmetrically', () => {
    const a: Claim = { person: 'Nia', device: 'dev-01', at: 2000 };
    const b: Claim = { person: 'Arif', device: 'dev-02', at: 2000 };
    expect(resolveClaim(a, b)).toBe(a);
    expect(resolveClaim(b, a)).toBe(a);
    expect(resolveClaim(a, b)).toBe(resolveClaim(b, a));
  });

  it('produces the lost-claim message naming the winner', () => {
    const nia: Claim = { person: 'Nia', device: 'dev-01', at: 2000 };
    expect(lostClaimMessage(nia)).toBe('Nia picked this up first');
  });
});
