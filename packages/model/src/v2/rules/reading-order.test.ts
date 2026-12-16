import { describe, expect, it } from 'vitest';
import { orderByReadingPosition, type PositionedBox } from './reading-order';

interface Item {
  id: string;
  box: PositionedBox;
}

const orderIds = (items: Item[]) => orderByReadingPosition(items, (i) => i.box).map((i) => i.id);

describe('orderByReadingPosition', () => {
  it('orders items top-to-bottom by row, then left-to-right within each row', () => {
    const items: Item[] = [
      { id: 'r2-right', box: { x: 400, y: 320, height: 200 } },
      { id: 'r1-right', box: { x: 400, y: 40, height: 200 } },
      { id: 'r2-left', box: { x: 40, y: 310, height: 200 } },
      { id: 'r1-left', box: { x: 40, y: 55, height: 200 } },
    ];
    expect(orderIds(items)).toEqual(['r1-left', 'r1-right', 'r2-left', 'r2-right']);
  });

  it('groups slightly staggered items with overlapping y into the same row', () => {
    const items: Item[] = [
      { id: 'c', box: { x: 600, y: 70, height: 180 } },
      { id: 'a', box: { x: 40, y: 40, height: 180 } },
      { id: 'b', box: { x: 320, y: 55, height: 180 } },
    ];
    expect(orderIds(items)).toEqual(['a', 'b', 'c']);
  });

  it('keeps tall left card in row 1 without pulling row 2 right cards into row 1', () => {
    const items: Item[] = [
      { id: 'lead-page', box: { x: 40, y: 40, height: 546 } },
      { id: 'top-mid', box: { x: 410, y: 40, height: 260 } },
      { id: 'top-right', box: { x: 700, y: 40, height: 260 } },
      { id: 'bottom-mid', box: { x: 410, y: 340, height: 220 } },
      { id: 'bottom-right', box: { x: 700, y: 340, height: 220 } },
    ];
    expect(orderIds(items)).toEqual(['lead-page', 'top-mid', 'top-right', 'bottom-mid', 'bottom-right']);
  });

  it('handles empty and single-item lists', () => {
    expect(orderIds([])).toEqual([]);
    expect(orderIds([{ id: 'only', box: { x: 0, y: 0, height: 100 } }])).toEqual(['only']);
  });
});
