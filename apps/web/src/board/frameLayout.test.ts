import { BLOCK_W } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { COL_GAP, COL_PAD, COL_W, EMPTY_HALF_H, GAP, HALF_LABEL_H, layoutFrame, PAD, placeFrames, type ColumnInput } from './frameLayout';

const col = (id: string, product: number[] = [], engineering: number[] = []): ColumnInput => ({
  id,
  product: product.map((h, i) => ({ id: `${id}-p${i}`, h })),
  engineering: engineering.map((h, i) => ({ id: `${id}-e${i}`, h })),
});

describe('layoutFrame', () => {
  it('puts the columns side by side at the top of the frame', () => {
    const f = layoutFrame({ columns: [col('a'), col('b')] });
    expect(f.columns.map((c) => [c.id, c.box.x, c.box.y, c.box.w])).toEqual([
      ['a', PAD, PAD, COL_W],
      ['b', PAD + COL_W + COL_GAP, PAD, COL_W],
    ]);
    expect(f.w).toBe(2 * COL_W + COL_GAP + 2 * PAD);
  });

  it('a column has the product half, then the engineering half, from top to bottom', () => {
    const f = layoutFrame({ columns: [col('a', [100, 50], [120])] });
    const c = f.columns[0]!;
    const x = PAD + COL_PAD;
    expect(c.productLabel.y).toBe(c.box.y + COL_PAD);
    expect(c.cards.get('a-p0')).toEqual({ x, y: c.productLabel.y + HALF_LABEL_H, w: BLOCK_W, h: 100 });
    expect(c.cards.get('a-p1')!.y).toBe(c.productLabel.y + HALF_LABEL_H + 100 + GAP);
    expect(c.engineeringLabel.y).toBeGreaterThan(c.cards.get('a-p1')!.y + 50);
    expect(c.cards.get('a-e0')!.y).toBe(c.engineeringLabel.y + HALF_LABEL_H);
    expect(c.box.y + c.box.h).toBe(c.cards.get('a-e0')!.y + 120 + COL_PAD);
    expect(f.h).toBe(c.box.y + c.box.h + PAD);
  });

  it('the halves line up across the columns', () => {
    const f = layoutFrame({ columns: [col('a', [400]), col('b', [], [300])] });
    const [a, b] = f.columns;
    expect(a!.engineeringLabel.y).toBe(b!.engineeringLabel.y);
    expect(a!.engineeringLabel.y).toBe(a!.productLabel.y + HALF_LABEL_H + 400 + GAP);
    expect(a!.box.h).toBe(b!.box.h);
  });

  it('an empty half keeps room for cards', () => {
    const c = layoutFrame({ columns: [col('a')] }).columns[0]!;
    expect(c.engineeringLabel.y - c.productLabel.y).toBe(HALF_LABEL_H + EMPTY_HALF_H + GAP);
  });

  it('the frame grows to hold the notes in it', () => {
    const f = layoutFrame({ columns: [col('a')], extras: [{ x: 3000, y: 2000, w: 200, h: 100 }] });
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
