import { addSticky, createBoardDoc, FRAME_GAP, framesMap, itemsMap, STICKY_H, STICKY_W, type FileItem, type Person } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { readBoard } from './useBoard';
import { cardGuess, FILES, views } from './derive';
import { frameAt, noteSpot, placeBoard } from './place';

const dewi: Person = { name: 'dewi', side: 'product' };
const file = (id: string, frame: string): FileItem => ({
  id,
  kind: 'file',
  path: `${id}.md`,
  frame,
  type: 'markdown',
  text: `# ${id}\n\nsome text`,
  hash: '',
  owner: 'dewi',
  gone: false,
  updatedAt: 0,
});

function board() {
  const doc = createBoardDoc();
  framesMap(doc).set('frame:b', { id: 'frame:b', name: 'b' });
  framesMap(doc).set('frame:a', { id: 'frame:a', name: 'a' });
  itemsMap(doc).set('x', file('x', 'frame:a'));
  itemsMap(doc).set('y', file('y', 'frame:a'));
  return doc;
}
const place = (doc: ReturnType<typeof board>, heightOf: (id: string) => number | undefined = () => undefined) => {
  const s = readBoard(doc);
  return placeBoard(views(s), s.layout, heightOf);
};

describe('placeBoard', () => {
  it('puts the frames side by side by name, the first at 0,0', () => {
    const [a, b] = place(board());
    expect(a!.view.frame.id).toBe('frame:a');
    expect([a!.x, a!.y]).toEqual([0, 0]);
    expect([b!.x, b!.y]).toEqual([a!.place.w + FRAME_GAP, 0]);
  });

  it('a card goes in the column of its frame, with a guessed height', () => {
    const [a] = place(board());
    const [col] = a!.place.columns;
    expect(col!.id).toBe(FILES);
    expect(col!.cards.has('x')).toBe(true);
    expect(col!.cards.has('y')).toBe(true);
    expect(col!.cards.get('x')!.h).toBe(cardGuess(file('x', 'frame:a')));
  });

  it('uses the heights the page measured', () => {
    const [measured] = place(board(), (id) => (id === 'x' ? 400 : undefined));
    const col = measured!.place.columns[0]!;
    expect(col.cards.get('x')!.h).toBe(400);
    expect(col.cards.get('y')!.y).toBe(col.cards.get('x')!.y + 400 + 24);
  });

  it('a frame grows to hold a note people put far in it', () => {
    const doc = board();
    const [before] = place(doc);
    addSticky(doc, { by: dewi, frame: 'frame:a', x: before!.place.w + 500, y: 10 });
    const [after] = place(doc);
    expect(after!.place.w).toBeGreaterThanOrEqual(before!.place.w + 500 + STICKY_W);
  });

  it('frameAt finds the frame under a point', () => {
    const placed = place(board());
    expect(frameAt(placed, { x: 10, y: 10 })?.view.frame.id).toBe('frame:a');
    expect(frameAt(placed, { x: placed[1]!.x + 10, y: 10 })?.view.frame.id).toBe('frame:b');
    expect(frameAt(placed, { x: -10, y: 10 })).toBeUndefined();
  });
});

describe('a new note', () => {
  it('goes on the free canvas in the middle of the view', () => {
    const placed = place(board());
    expect(noteSpot(placed, { x: -500, y: -500 })).toEqual({ frame: null, x: -500 - STICKY_W / 2, y: -500 - STICKY_H / 2 });
  });

  it('a note that would land in a frame goes just under it', () => {
    const placed = place(board());
    const a = placed[0]!;
    const spot = noteSpot(placed, { x: 300, y: 300 });
    expect(spot.frame).toBeNull();
    expect(spot.x).toBe(300 - STICKY_W / 2);
    expect(spot.y).toBeGreaterThanOrEqual(a.place.h);
  });

  it('a new note does not cover a note that is there: it goes to the right of it', () => {
    const first = noteSpot([], { x: 0, y: 0 });
    const box = { x: first.x, y: first.y, w: STICKY_W, h: STICKY_H };
    const second = noteSpot([], { x: 0, y: 0 }, [box]);
    expect(second.y).toBe(first.y);
    expect(second.x).toBeGreaterThanOrEqual(first.x + STICKY_W);
    const third = noteSpot([], { x: 0, y: 0 }, [box, { ...box, x: second.x }]);
    expect(third.x).toBeGreaterThanOrEqual(second.x + STICKY_W);
  });
});

