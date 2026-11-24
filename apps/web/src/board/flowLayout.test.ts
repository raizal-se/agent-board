import { BLOCK_W } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { BRIEF_W, COL_GAP, COL_PAD, COL_W, columnAt, dropOrder, EMPTY_HALF_H, GAP, HALF_LABEL_H, layoutFrame, moveTo, PAD, placeFrames, PROPOSAL_W, type ColumnInput } from './flowLayout';

const col = (id: string, product: number[] = [], engineering: number[] = [], questionsH = 0): ColumnInput => ({
  id,
  headH: 100,
  product: product.map((h, i) => ({ id: `${id}-p${i}`, h })),
  engineering: engineering.map((h, i) => ({ id: `${id}-e${i}`, h })),
  questionsH,
});

describe('layoutFrame', () => {
  it('stacks the bar, then the brief, then the columns, from top to bottom', () => {
    const f = layoutFrame({ barH: 60, briefH: 200, proposalH: null, columns: [col('a'), col('b')] });
    expect(f.bar).toEqual({ x: PAD, y: PAD, w: BRIEF_W, h: 60 });
    expect(f.brief).toEqual({ x: PAD, y: PAD + 60 + GAP, w: BRIEF_W, h: 200 });
    expect(f.proposal).toBeNull();
    const top = f.brief.y + 200 + GAP;
    expect(f.columns.map((c) => [c.id, c.box.x, c.box.y, c.box.w])).toEqual([
      ['a', PAD, top, COL_W],
      ['b', PAD + COL_W + COL_GAP, top, COL_W],
    ]);
  });

  it('a slices proposal sits beside the brief, and the columns go under the taller of the two', () => {
    const f = layoutFrame({ barH: 60, briefH: 200, proposalH: 500, columns: [col('a')] });
    expect(f.proposal).toEqual({ x: PAD + BRIEF_W + COL_GAP, y: f.brief.y, w: PROPOSAL_W, h: 500 });
    expect(f.columns[0]!.box.y).toBe(f.brief.y + 500 + GAP);
    expect(f.w).toBe(BRIEF_W + COL_GAP + PROPOSAL_W + 2 * PAD);
  });

  it('a column has its head, the product half, the engineering half and the questions, from top to bottom', () => {
    const f = layoutFrame({ barH: 60, briefH: 200, proposalH: null, columns: [col('a', [100, 50], [80], 120)] });
    const c = f.columns[0]!;
    const x = PAD + COL_PAD;
    expect(c.head).toEqual({ x, y: c.box.y + COL_PAD, w: BLOCK_W, h: 100 });
    expect(c.productLabel.y).toBe(c.head.y + 100 + GAP);
    expect(c.cards.get('a-p0')).toEqual({ x, y: c.productLabel.y + HALF_LABEL_H, w: BLOCK_W, h: 100 });
    expect(c.cards.get('a-p1')!.y).toBe(c.productLabel.y + HALF_LABEL_H + 100 + GAP);
    expect(c.engineeringLabel.y).toBeGreaterThan(c.cards.get('a-p1')!.y + 50);
    expect(c.cards.get('a-e0')!.y).toBe(c.engineeringLabel.y + HALF_LABEL_H);
    expect(c.questions!.y).toBeGreaterThan(c.cards.get('a-e0')!.y + 80);
    expect(c.box.y + c.box.h).toBe(c.questions!.y + 120 + COL_PAD);
  });

  it('the rows line up across the columns: each is as tall as its tallest column', () => {
    const f = layoutFrame({ barH: 60, briefH: 200, proposalH: null, columns: [col('a', [400]), col('b', [], [300], 90)] });
    const [a, b] = f.columns;
    expect(a!.productLabel.y).toBe(b!.productLabel.y);
    expect(a!.engineeringLabel.y).toBe(b!.engineeringLabel.y);
    expect(a!.engineeringLabel.y).toBe(a!.productLabel.y + HALF_LABEL_H + 400 + GAP);
    expect(a!.questions).toBeNull();
    expect(a!.box.h).toBe(b!.box.h);
  });

  it('an empty half keeps room for cards', () => {
    const f = layoutFrame({ barH: 60, briefH: 200, proposalH: null, columns: [col('a')] });
    const c = f.columns[0]!;
    expect(c.engineeringLabel.y - c.productLabel.y).toBe(HALF_LABEL_H + EMPTY_HALF_H + GAP);
  });

  it('the frame grows to hold the notes in it', () => {
    const f = layoutFrame({ barH: 60, briefH: 200, proposalH: null, columns: [col('a')], extras: [{ x: 3000, y: 2000, w: 200, h: 100 }] });
    expect(f.w).toBe(3000 + 200 + PAD);
    expect(f.h).toBe(2000 + 100 + PAD);
  });
});

describe('placeFrames', () => {
  it('puts frames left to right, a gap apart', () => {
    const at = placeFrames([{ id: 'a', w: 1000 }, { id: 'b', w: 500 }, { id: 'c', w: 10 }]);
    const gap = at.get('b')!.x - 1000;
    expect(gap).toBeGreaterThan(0);
    expect([...at.values()]).toEqual([{ x: 0, y: 0 }, { x: 1000 + gap, y: 0 }, { x: 1500 + 2 * gap, y: 0 }]);
  });
});

describe('columnAt', () => {
  const mid = (i: number) => PAD + i * (COL_W + COL_GAP) + COL_W / 2;
  it('finds the column nearest a point, and stays in range', () => {
    expect(columnAt(mid(0), 3)).toBe(0);
    expect(columnAt(mid(2), 3)).toBe(2);
    expect(columnAt(mid(1) + COL_W / 3, 3)).toBe(1);
    expect(columnAt(-5000, 3)).toBe(0);
    expect(columnAt(mid(9), 3)).toBe(2);
    expect(columnAt(100, 0)).toBe(0);
  });
});

describe('dropOrder and moveTo', () => {
  it('orders cards by the y of their centre', () => {
    expect(dropOrder([{ id: 'a', centerY: 300 }, { id: 'b', centerY: 100 }, { id: 'c', centerY: 200 }])).toEqual(['b', 'c', 'a']);
  });
  it('moves one id to an index', () => {
    expect(moveTo(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(moveTo(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveTo(['a', 'b', 'c'], 'b', 99)).toEqual(['a', 'c', 'b']);
  });
});
