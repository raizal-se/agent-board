import { describe, expect, it } from 'vitest';
import { devicePk, newDeviceKey, newNonce } from './device';
import { joinCode } from './join-code';

describe('joinCode', () => {
  it('returns 3 digits 000–999 and both sides compute the same code', () => {
    const guestPk = devicePk(newDeviceKey());
    const memberPk = devicePk(newDeviceKey());
    const nonce = newNonce();
    const guestSide = joinCode(guestPk, memberPk, nonce);
    const memberSide = joinCode(guestPk, memberPk, nonce);
    expect(guestSide).toMatch(/^\d{3}$/);
    expect(guestSide).toBe(memberSide);
  });

  it('pads codes below 100 with leading zeros', () => {
    const memberPk = devicePk(newDeviceKey());
    const nonce = newNonce();
    let sawLeadingZero = false;
    for (let i = 0; i < 200; i++) {
      const code = joinCode(`guest-${i}`, memberPk, nonce);
      expect(code).toMatch(/^\d{3}$/);
      if (code.startsWith('0')) {
        sawLeadingZero = true;
        break;
      }
    }
    expect(sawLeadingZero).toBe(true);
  });

  it('gives a different code for a different guest key in at least 99% of 10k random pairs', () => {
    const memberPk = devicePk(newDeviceKey());
    const nonce = newNonce();
    const total = 10_000;
    let different = 0;
    for (let i = 0; i < total; i++) {
      const a = joinCode(`guest-a-${i}`, memberPk, nonce);
      const b = joinCode(`guest-b-${i}`, memberPk, nonce);
      if (a !== b) different++;
    }
    expect(different / total).toBeGreaterThanOrEqual(0.99);
  });

  it('depends on memberPk and nonce as well as guestPk', () => {
    const guestPk = devicePk(newDeviceKey());
    const memberA = devicePk(newDeviceKey());
    const memberB = devicePk(newDeviceKey());
    let diffMember = 0;
    let diffNonce = 0;
    for (let i = 0; i < 100; i++) {
      if (joinCode(guestPk, memberA, `n-${i}`) !== joinCode(guestPk, memberB, `n-${i}`)) diffMember++;
      if (joinCode(guestPk, memberA, `a-${i}`) !== joinCode(guestPk, memberA, `b-${i}`)) diffNonce++;
    }
    expect(diffMember).toBeGreaterThan(90);
    expect(diffNonce).toBeGreaterThan(90);
  });
});
