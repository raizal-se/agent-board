import { addSlice, addSticky, createBoardDoc, FRAME_GAP, framesMap, itemsMap, STICKY_H, STICKY_W, type FileItem, type Person } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { readBoard } from './useBoard';
import { barId, cardGuess, headId, UNSORTED, views } from './derive';
import { DEFAULT_H } from './flowLayout';
import { frameAt, noteSpot, placeBoard } from './place';

const dewi: Person = { name: 'dewi', side: 'product' };
const file = (id: string, frame: string, slice: string | null = null): FileItem => ({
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
  flow: { slice, questions: [], answers: [], problems: [] },
});

function board() {
  const doc = createBoardDoc();
  framesMap(doc).set('frame:b', { id: 'frame:b', name: 'b' });
  framesMap(doc).set('frame:a', { id: 'frame:a', name: 'a' });
  addSlice(doc, 'frame:a', { title: 'Pay', by: dewi });
  itemsMap(doc).set('x', file('x', 'frame:a', 'pay'));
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

  it('a card goes in the column of its slice; one with no slice in Unsorted', () => {
    const [a] = place(board());
    const [pay, unsorted] = a!.place.columns;
    expect(pay!.id).toBe('pay');
    expect(unsorted!.id).toBe(UNSORTED);
    expect(pay!.cards.has('x')).toBe(true);
    expect(unsorted!.cards.has('y')).toBe(true);
    expect(pay!.cards.get('x')!.h).toBe(cardGuess(file('x', 'frame:a')));
  });

  it('uses the heights the page measured, and a guess before that', () => {
    const doc = board();
    const [guess] = place(doc);
    expect(guess!.place.bar.h).toBe(DEFAULT_H.bar);
    const [measured] = place(doc, (id) => (id === barId('frame:a') ? 100 : id === headId('frame:a', 'pay') ? 300 : id === 'x' ? 400 : undefined));
    expect(measured!.place.bar.h).toBe(100);
    expect(measured!.place.columns[0]!.head.h).toBe(300);
    expect(measured!.place.columns[0]!.cards.get('x')!.h).toBe(400);
    // The rows line up: the product half of Unsorted starts where the one of Pay does.
    expect(measured!.place.columns[1]!.productLabel.y).toBe(measured!.place.columns[0]!.productLabel.y);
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

