import { describe, expect, it } from 'vitest';
import { frameNameForPath } from './items';
import { CARD_MAX_H, CARD_MIN_H, estimateCardH } from './layout';

describe('frames', () => {
  it('a first-level folder is the frame, root files use the root name', () => {
    expect(frameNameForPath('checkout/api.md', 'payments')).toBe('checkout');
    expect(frameNameForPath('checkout/deep/x.md', 'payments')).toBe('checkout');
    expect(frameNameForPath('readme.md', 'payments')).toBe('payments');
  });
});

describe('a card height before it is measured', () => {
  it('follows the text, from a small card up to the cap; html gets a tall page', () => {
    expect(estimateCardH('markdown', '')).toBe(CARD_MIN_H);
    const long = Array.from({ length: 30 }, (_, i) => `line ${i} with some words in it`).join('\n');
    const short = estimateCardH('markdown', '# Title\nA line.');
    expect(estimateCardH('markdown', long)).toBeGreaterThan(short);
    expect(estimateCardH('markdown', long.repeat(20))).toBe(CARD_MAX_H);
    expect(estimateCardH('html', '<p>x</p>')).toBeGreaterThanOrEqual(600);
  });
});
