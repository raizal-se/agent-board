import {
  addSlice,
  addSticky,
  BLOCK_W,
  boardMap,
  canvasMap,
  createBoardDoc,
  edgesMap,
  FRAME_GAP,
  frameSlices,
  framesMap,
  isHumanEdge,
  itemsMap,
  layoutMap,
  type Device,
  type FileItem,
  type Layout,
  type Person,
  type Side,
} from '@agent-board/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import { barId, briefId, columnId, halfLabelId, headId, proposalId, questionsId, UNSORTED, views } from '../board/derive';
import { Heights } from '../board/heights';
import { placeBoard, type PlacedFrame } from '../board/place';
import { readBoard } from '../board/useBoard';
import { base, kindOf, roughMeasure, type El } from './elements';
import type { GestureState } from './scene';
import { BoardSync, type SceneApi } from './sync';
import { CANVAS_ORIGIN } from './writeBack';

const ana: Person = { name: 'ana', side: 'product' };
const ben: Person = { name: 'ben', side: 'engineering' };

function file(id: string, path: string, frame: string, slice: string | null, extra: Partial<FileItem> = {}): FileItem {
  return {
    id,
    kind: 'file',
    path,
    frame,
    type: 'markdown',
    text: `# ${path}`,
    hash: 'h1',
    owner: 'ana',
    gone: false,
    updatedAt: 0,
    flow: { slice, questions: [], answers: [], problems: [] },
    ...extra,
  };
}

/**
 * A board with frames a and b. Frame a has the slice "Pay": cards x and y (Ana, product) and w
 * (Ben, engineering) are in it, u names a slice that does not exist (so it is in Unsorted). Card z
 * is in b. A file link x -> y. The board places everything in a frame.
 */
function board(): Y.Doc {
  const doc = createBoardDoc();
  doc.transact(() => {
    boardMap<string>(doc, 'meta').set('owner', 'ana');
    for (const p of [ana, ben]) boardMap<Device>(doc, 'devices').set(p.name, { id: p.name, name: p.name, side: p.side as Side });
    framesMap(doc).set('frame:a', { id: 'frame:a', name: 'a' });
    framesMap(doc).set('frame:b', { id: 'frame:b', name: 'b' });
    addSlice(doc, 'frame:a', { title: 'Pay', by: ana, now: 1 });
    const items = itemsMap(doc);
    items.set('x', file('x', 'a/x.md', 'frame:a', 'pay'));
    items.set('y', file('y', 'a/y.md', 'frame:a', 'pay'));
    items.set('w', file('w', 'a/w.md', 'frame:a', 'pay', { owner: 'ben' }));
    items.set('u', file('u', 'a/u.md', 'frame:a', 'nope'));
    items.set('z', file('z', 'b/z.md', 'frame:b', null, { type: 'html' }));
    edgesMap(doc).set('fe:x->a/y.md#', { id: 'fe:x->a/y.md#', source: 'file', from: 'x', toPath: 'a/y.md', to: 'y', label: 'uses' });
  });
  return doc;
}

/** Excalidraw's imperative API, as far as the bridge uses it. */
class FakeCanvas implements SceneApi {
  scene: El[] = [];
  app: GestureState = { selectedElementIds: {} };
  getSceneElementsIncludingDeleted = () => this.scene;
  getAppState = () => this.app;
  updateScene = (els: El[]) => {
    this.scene = els;
  };
  get(id: string): El {
    const el = this.scene.find((e) => e.id === id);
    if (!el) throw new Error(`no element ${id}`);
    return el;
  }
  has(id: string): boolean {
    return this.scene.some((e) => e.id === id && !e.isDeleted);
  }
  /** The user changes an element, as Excalidraw does: a new object with a higher version. */
  edit(id: string, patch: Partial<El>): El {
    const old = this.get(id);
    const next = { ...old, ...patch, version: old.version + 1, versionNonce: old.versionNonce + 1 };
    this.scene = this.scene.map((e) => (e.id === id ? next : e));
    return next;
  }
  add(el: El): void {
    this.scene = [...this.scene, el];
  }
}

let doc: Y.Doc;
let canvas: FakeCanvas;
let heights: Heights;
let sync: BoardSync;

beforeEach(() => {
  vi.useFakeTimers();
  doc = board();
  canvas = new FakeCanvas();
  heights = new Heights();
  sync = new BoardSync(doc, canvas, { measure: roughMeasure, heights });
  sync.start();
});
afterEach(() => {
  sync.stop();
  vi.useRealTimers();
});

const layoutOf = (id: string): Layout | undefined => layoutMap(doc).get(id);
/** Where the board places things now, with the heights this page measured. */
function placed(): PlacedFrame[] {
  const s = readBoard(doc);
  return placeBoard(views(s), s.layout, (id) => heights.get(id));
}
/** The box the board gives a card, on the canvas. */
function cardAt(id: string): { x: number; y: number; width: number; height: number } {
  for (const f of placed()) {
    for (const c of f.place.columns) {
      const b = c.cards.get(id);
      if (b) return { x: f.x + b.x, y: f.y + b.y, width: b.w, height: b.h };
    }
  }
  throw new Error(`no card ${id}`);
}

describe('doc to elements', () => {
  it('draws the frames side by side, each with its columns, and the file link bound to both cards', () => {
    const a = canvas.get('frame:a');
    expect(a).toMatchObject({ type: 'frame', x: 0, y: 0, name: 'a', locked: true, roughness: 0 });
    expect(canvas.get('frame:b')).toMatchObject({ x: a.width + FRAME_GAP, y: 0 });
    expect(canvas.get(columnId('frame:a', 'pay'))).toMatchObject({ type: 'rectangle', locked: true, frameId: 'frame:a' });
    expect(canvas.get(columnId('frame:a', UNSORTED))).toMatchObject({ type: 'rectangle', locked: true, frameId: 'frame:a' });
    expect(canvas.get(halfLabelId('frame:a', 'pay', 'product'))).toMatchObject({ type: 'text', originalText: 'PRODUCT · 2', locked: true });
    expect(canvas.get(halfLabelId('frame:a', 'pay', 'engineering'))).toMatchObject({ type: 'text', originalText: 'ENGINEERING · 1' });
    expect(canvas.get(halfLabelId('frame:a', UNSORTED, 'engineering'))).toMatchObject({ originalText: 'ENGINEERING' });

    const x = canvas.get('x');
    expect(x).toMatchObject({ type: 'embeddable', ...cardAt('x'), width: BLOCK_W, link: 'agent-board:x', frameId: 'frame:a' });
    expect(x.customData).toMatchObject({ ab: 'file', id: 'x', path: 'a/x.md', owner: 'ana', frame: 'frame:a', column: 'pay', side: 'product' });
    expect(canvas.get('z')).toMatchObject({ ...cardAt('z'), frameId: 'frame:b' });
    expect(canvas.get('z').x).toBeGreaterThan(a.width);

    const arrow = canvas.get('fe:x->a/y.md#');
    expect(arrow).toMatchObject({ type: 'arrow', locked: true, strokeStyle: 'dotted', startBinding: { elementId: 'x' }, endBinding: { elementId: 'y' } });
    expect(x.boundElements).toEqual([{ id: 'fe:x->a/y.md#', type: 'arrow' }]);
    expect(canvas.get('fe:x->a/y.md#~label')).toMatchObject({ type: 'text', originalText: 'uses', containerId: 'fe:x->a/y.md#' });
  });

  it('a card is in the column of its slice, in the half of its side; a card of an unknown slice is in Unsorted', () => {
    const pay = canvas.get(columnId('frame:a', 'pay'));
    const unsorted = canvas.get(columnId('frame:a', UNSORTED));
    const inside = (id: string, col: El) => {
      const c = canvas.get(id);
      return c.x >= col.x && c.x + c.width <= col.x + col.width && c.y >= col.y && c.y + c.height <= col.y + col.height;
    };
    expect(inside('x', pay)).toBe(true);
    expect(inside('y', pay)).toBe(true);
    expect(inside('w', pay)).toBe(true);
    expect(inside('u', unsorted)).toBe(true);
    expect(unsorted.x).toBeGreaterThan(pay.x + pay.width);
    // Product above engineering; x before y (by path).
    expect(canvas.get('y').y).toBeGreaterThan(canvas.get('x').y + canvas.get('x').height);
    expect(canvas.get('w').y).toBeGreaterThan(canvas.get('y').y + canvas.get('y').height);
    expect(canvas.get('w').y).toBeGreaterThan(canvas.get(halfLabelId('frame:a', 'pay', 'engineering')).y);
  });

  it('the bar, the brief, the heads and the questions are parts of the frame; only the head of a slice can be dragged', () => {
    const bar = canvas.get(barId('frame:a'));
    const brief = canvas.get(briefId('frame:a'));
    expect(bar).toMatchObject({ type: 'embeddable', locked: true, frameId: 'frame:a', link: `agent-board:${barId('frame:a')}`, customData: { ab: 'bar', phase: 'brief' } });
    expect(brief).toMatchObject({ type: 'embeddable', locked: true, customData: { ab: 'brief', ready: false } });
    expect(brief.y).toBeGreaterThan(bar.y + bar.height);
    const head = canvas.get(headId('frame:a', 'pay'));
    expect(head).toMatchObject({ locked: false, customData: { ab: 'slice-head', column: 'pay', status: 'ready to agree', index: 0 } });
    expect(head.y).toBeGreaterThan(brief.y + brief.height);
    expect(canvas.get(headId('frame:a', UNSORTED))).toMatchObject({ locked: true, customData: { status: 'unsorted', index: 1 } });
    expect(canvas.get(questionsId('frame:a', 'pay'))).toMatchObject({ locked: true, customData: { ab: 'questions', column: 'pay' } });
    expect(canvas.has(questionsId('frame:a', UNSORTED))).toBe(false);
    expect(canvas.has(proposalId('frame:a'))).toBe(false);
  });

  it('a slices.md proposal shows beside the brief, not as a card', () => {
    const entries = [{ id: 'refund', title: 'Refund', goal: '' }];
    itemsMap(doc).set('s', file('s', 'a/slices.md', 'frame:a', null, { flow: { slice: null, questions: [], answers: [], problems: [], slices: { entries, problems: [] } } }));
    vi.runAllTimers();
    const p = canvas.get(proposalId('frame:a'));
    const brief = canvas.get(briefId('frame:a'));
    expect(p).toMatchObject({ type: 'embeddable', customData: { ab: 'slice-proposal' }, y: brief.y });
    expect(p.x).toBeGreaterThan(brief.x + brief.width);
    expect(canvas.has('s')).toBe(false);
  });

  it('the rows line up: a card that measures taller moves the halves under it in every column', () => {
    const eng = () => canvas.get(halfLabelId('frame:a', 'pay', 'engineering')).y;
    const engU = () => canvas.get(halfLabelId('frame:a', UNSORTED, 'engineering')).y;
    expect(eng()).toBe(engU());
    const before = eng();
    heights.set('y', 1200);
    vi.runAllTimers();
    expect(canvas.get('y').height).toBe(1200);
    expect(eng()).toBeGreaterThan(before + 800);
    expect(engU()).toBe(eng());
  });

  it('puts each frame just above its children', () => {
    const ids = canvas.scene.map((e) => e.id);
    expect(ids.indexOf('frame:a')).toBeGreaterThan(ids.indexOf('x'));
    expect(ids.indexOf('frame:a')).toBeLessThan(ids.indexOf('z'));
  });

  it('updates only the elements that changed', () => {
    const before = new Map(canvas.scene.map((e) => [e.id, e]));
    const id = addSticky(doc, { by: ana, frame: null, x: -800, y: 0, text: 'hi' });
    vi.runAllTimers();
    const changed = canvas.scene.filter((e) => before.get(e.id) !== e).map((e) => e.id).sort();
    expect(changed).toEqual([id, `${id}~text`]);
  });

  it("a file link's label stays at the middle of its arrow when a card grows to its content", () => {
    const label = 'fe:x->a/y.md#~label';
    // The canvas measures the label with the real font: wider than the rough measure.
    canvas.edit(label, { width: 88, height: 20 });
    vi.runAllTimers();
    heights.set('y', 1200);
    vi.runAllTimers();
    const arrow = canvas.get('fe:x->a/y.md#');
    const pts = arrow.points as [number, number][];
    const end = pts[pts.length - 1]!;
    const mid = { x: arrow.x + end[0] / 2, y: arrow.y + end[1] / 2 };
    const t = canvas.get(label);
    expect(t.width).toBe(88);
    expect(t.x + t.width / 2).toBeCloseTo(mid.x);
    expect(t.y + t.height / 2).toBeCloseTo(mid.y);
  });
});

describe('a scene replaced under the bridge', () => {
  it('pushes nothing while Excalidraw loads its initial scene, then draws the doc once it has', () => {
    const fresh = new FakeCanvas();
    fresh.app = { selectedElementIds: {}, isLoading: true };
    const s = new BoardSync(board(), fresh, { measure: roughMeasure });
    s.start();
    vi.runAllTimers();
    expect(fresh.scene).toEqual([]);
    // initializeScene: the (empty) initial scene goes on, isLoading turns false, then onChange.
    fresh.app = { selectedElementIds: {} };
    s.changed();
    vi.runAllTimers();
    expect(fresh.get('x')).toMatchObject({ type: 'embeddable', ...cardAt('x') });
    s.stop();
  });

  it('draws the doc again when the canvas loses its elements (Excalidraw loading initialData after the first push)', () => {
    const drawn = canvas.scene.filter((e) => !e.isDeleted).map((e) => e.id).sort();
    expect(drawn.length).toBeGreaterThan(0);
    // Excalidraw's initializeScene: the whole scene replaced by an empty one, then its onChange.
    canvas.scene = [];
    sync.changed();
    vi.runAllTimers();
    expect(canvas.scene.filter((e) => !e.isDeleted).map((e) => e.id).sort()).toEqual(drawn);
    // Nothing of the restore went back to the doc as a change.
    expect(layoutOf('x')).toBeUndefined();
  });

  it('a user delete is not a lost scene: the element stays, marked deleted', () => {
    canvas.edit('fe:x->a/y.md#~label', { isDeleted: true });
    expect(sync.lost()).toBe(false);
    canvas.scene = canvas.scene.filter((e) => e.id !== 'x');
    expect(sync.lost()).toBe(true);
  });
});

describe('elements to doc', () => {
  it('a card moved up or down in its half takes its new place there, and the board lines it up again', () => {
    const x = cardAt('x');
    canvas.edit('y', { y: x.y - 40 });
    sync.flush();
    expect(layoutOf('y')?.order).toBe(0);
    expect(layoutOf('x')?.order).toBe(1);
    vi.runAllTimers();
    expect(canvas.get('y')).toMatchObject({ x: x.x, y: x.y });
    expect(canvas.get('x').y).toBeGreaterThan(canvas.get('y').y);
  });

  it('a card cannot leave its column: dropped in another column, it goes back', () => {
    const home = cardAt('x');
    const unsorted = canvas.get(columnId('frame:a', UNSORTED));
    canvas.edit('x', { x: unsorted.x + 16, y: unsorted.y + 400 });
    sync.changed();
    vi.runAllTimers();
    expect(itemsMap(doc).get('x')).toMatchObject({ flow: { slice: 'pay' } });
    expect(canvas.get('x')).toMatchObject({ x: home.x });
    expect(canvas.get('x').customData).toMatchObject({ column: 'pay' });
  });

  it('a resize of a card is not kept: the board gives it the width of its column', () => {
    canvas.edit('x', { width: 300 });
    sync.changed();
    vi.runAllTimers();
    expect(canvas.get('x').width).toBe(BLOCK_W);
  });

  it('a slice head dragged over another column moves the slice there', () => {
    addSlice(doc, 'frame:a', { title: 'Refund', by: ana, now: 2 });
    vi.runAllTimers();
    const refund = canvas.get(columnId('frame:a', 'refund'));
    const head = canvas.get(headId('frame:a', 'pay'));
    canvas.edit(headId('frame:a', 'pay'), { x: refund.x + 16 });
    sync.changed();
    vi.runAllTimers();
    expect(frameSlices(doc, 'frame:a').map((s) => s.id)).toEqual(['refund', 'pay']);
    expect(canvas.get(headId('frame:a', 'pay')).x).toBe(refund.x + 16);
    expect(canvas.get(headId('frame:a', 'refund')).x).toBe(head.x);
    expect(canvas.get('x').x).toBe(refund.x + 16);
  });

  it('a slice head dropped near its own place moves nothing', () => {
    const head = canvas.get(headId('frame:a', 'pay'));
    let updates = 0;
    doc.on('update', () => updates++);
    canvas.edit(headId('frame:a', 'pay'), { x: head.x + 60, y: head.y + 300 });
    sync.changed();
    vi.runAllTimers();
    expect(updates).toBe(0);
    expect(canvas.get(headId('frame:a', 'pay'))).toMatchObject({ x: head.x, y: head.y });
  });

  it('a drawn arrow between two blocks becomes a link, with its label', () => {
    const arrow = base('arr1', 'arrow', undefined, {
      x: 380,
      y: 200,
      width: 20,
      height: 0,
      points: [[0, 0], [20, 0]],
      startBinding: { elementId: 'x', focus: 0, gap: 4 },
      endBinding: { elementId: 'z', focus: 0, gap: 4 },
      boundElements: [{ id: 'lbl1', type: 'text' }],
    });
    canvas.add(arrow);
    canvas.add(base('lbl1', 'text', undefined, { text: 'needs', originalText: 'needs', containerId: 'arr1' }));
    sync.flush();
    const e = edgesMap(doc).get('arr1');
    expect(isHumanEdge(e) && e).toMatchObject({ from: 'x', to: 'z', label: 'needs', author: 'ana' });
    expect(canvasMap(doc).has('arr1')).toBe(false);
    vi.runAllTimers();
    expect(kindOf(canvas.get('arr1'))).toBe('link');
    expect(kindOf(canvas.get('lbl1'))).toBe('link-label');

    canvas.edit('lbl1', { text: 'calls', originalText: 'calls' });
    sync.flush();
    expect(edgesMap(doc).get('arr1')?.label).toBe('calls');

    canvas.edit('arr1', { isDeleted: true });
    sync.flush();
    expect(edgesMap(doc).has('arr1')).toBe(false);
  });

  it('keeps a note: its text, its frame and its removal', () => {
    const id = addSticky(doc, { by: ana, frame: 'frame:a', x: 800, y: 100, text: 'hi' });
    vi.runAllTimers();
    expect(canvas.get(id)).toMatchObject({ type: 'rectangle', x: 800, y: 100, frameId: 'frame:a' });
    expect(canvas.get(id).customData).toMatchObject({ ab: 'sticky', author: 'ana' });

    canvas.edit(`${id}~text`, { originalText: 'hello there', text: 'hello there' });
    sync.flush();
    expect(itemsMap(doc).get(id)).toMatchObject({ text: 'hello there', author: 'ana' });

    // Dragged out of every frame, onto the free canvas.
    canvas.edit(id, { x: -500, y: 50, frameId: null });
    sync.flush();
    expect(itemsMap(doc).get(id)).toMatchObject({ frame: null });
    expect(layoutOf(id)).toMatchObject({ x: -500, y: 50 });

    canvas.edit(id, { isDeleted: true });
    sync.flush();
    expect(itemsMap(doc).has(id)).toBe(false);
  });

  it('keeps free drawing in the doc, and removes it when it is deleted elsewhere', () => {
    canvas.add(base('free1', 'ellipse', undefined, { x: -400, y: 10, width: 50, height: 50 }));
    sync.flush();
    expect(canvasMap(doc).get('free1')).toMatchObject({ type: 'ellipse', width: 50 });
    vi.runAllTimers();
    canvasMap(doc).delete('free1');
    vi.runAllTimers();
    expect(canvas.get('free1').isDeleted).toBe(true);
  });

  it('shows free drawing from another device', () => {
    canvasMap(doc).set('free2', { ...base('free2', 'rectangle', undefined, { x: 5, y: 5, width: 10, height: 10 }) });
    vi.runAllTimers();
    expect(canvas.get('free2')).toMatchObject({ type: 'rectangle', x: 5 });
  });
});

describe('no echo', () => {
  it('the doc state pushed to the canvas writes nothing back', () => {
    let updates = 0;
    doc.on('update', () => updates++);
    expect(sync.flush()).toBe(0);
    layoutMap(doc).set('y', { x: 0, y: 0, order: 0 });
    updates = 0;
    vi.runAllTimers();
    expect(canvas.get('y').y).toBeLessThan(canvas.get('x').y);
    expect(sync.flush()).toBe(0);
    expect(updates).toBe(0);
  });

  it('a user move goes to the doc once and settles', () => {
    let updates = 0;
    doc.on('update', () => updates++);
    canvas.edit('y', { y: cardAt('x').y - 40 });
    sync.changed();
    vi.runAllTimers();
    expect(layoutOf('y')).toMatchObject({ order: 0 });
    const after = updates;
    const pushes = sync.pushes;
    vi.runAllTimers();
    sync.flush();
    vi.runAllTimers();
    expect(updates).toBe(after);
    expect(sync.pushes).toBe(pushes);
  });

  it('writes from the canvas carry the canvas origin', () => {
    const origins: unknown[] = [];
    doc.on('update', (_u: Uint8Array, origin: unknown) => origins.push(origin));
    canvas.edit('y', { y: cardAt('x').y - 40 });
    sync.flush();
    expect(origins).toEqual([CANVAS_ORIGIN]);
  });
});

describe('locked file items', () => {
  it('a deleted file block or file link comes back, and the doc keeps them', () => {
    canvas.edit('x', { isDeleted: true });
    canvas.edit('fe:x->a/y.md#', { isDeleted: true });
    sync.flush();
    expect(itemsMap(doc).has('x')).toBe(true);
    expect(edgesMap(doc).has('fe:x->a/y.md#')).toBe(true);
    sync.run();
    expect(canvas.get('x').isDeleted).toBe(false);
    expect(canvas.get('fe:x->a/y.md#').isDeleted).toBe(false);
  });

  it('a block deleted with the Delete key comes back on its own, with no doc change to trigger it', () => {
    // The canvas has settled: Excalidraw has checked the embeds (see the embed link test below).
    sync.changed();
    vi.runAllTimers();
    canvas.edit('x', { isDeleted: true });
    canvas.edit('fe:x->a/y.md#', { isDeleted: true });
    let docUpdates = 0;
    doc.on('update', () => docUpdates++);
    sync.changed();
    vi.runAllTimers();
    expect(docUpdates).toBe(0);
    expect(canvas.get('x').isDeleted).toBe(false);
    expect(canvas.get('fe:x->a/y.md#').isDeleted).toBe(false);
    // Settled: nothing more is pushed.
    const pushes = sync.pushes;
    sync.changed();
    vi.runAllTimers();
    expect(sync.pushes).toBe(pushes);
  });

  it('a copy of a block (Ctrl+D, paste) moves nothing, is not kept, and leaves the canvas', () => {
    const x = canvas.get('x');
    canvas.add({ ...x, id: 'copy-of-x', x: x.x, y: x.y - 300, version: 1, versionNonce: 1 });
    const label = canvas.get('fe:x->a/y.md#~label');
    canvas.add({ ...label, id: 'copy-of-label', containerId: 'copy-of-x', version: 1, versionNonce: 1 });
    sync.flush();
    expect([...layoutMap(doc).keys()]).toEqual([]);
    expect(itemsMap(doc).has('copy-of-x')).toBe(false);
    expect([...canvasMap(doc).keys()]).toEqual([]);
    sync.run();
    expect(canvas.scene.some((e) => e.id.startsWith('copy-of-') && !e.isDeleted)).toBe(false);
    expect(canvas.get('x')).toMatchObject({ x: x.x, y: x.y });
  });

  it('a changed block link is put back', () => {
    canvas.edit('x', { link: 'https://example.com' });
    sync.run();
    expect(canvas.get('x').link).toBe('agent-board:x');
  });

  it('a block keeps its embed link until Excalidraw has checked it, then drops it (no link icon)', () => {
    // First push: the link is there for Excalidraw to check.
    expect(canvas.get('x').link).toBe('agent-board:x');
    // onChange (after Excalidraw checked the embeds): the next merge drops the link, and keeps it dropped.
    sync.changed();
    vi.advanceTimersByTime(20);
    expect(canvas.get('x').link).toBeNull();
    expect(canvas.get('z').link).toBeNull();
    expect(canvas.get(barId('frame:a')).link).toBeNull();
    canvas.edit('x', { link: 'https://example.com' });
    sync.run();
    expect(canvas.get('x').link).toBeNull();

    // A block that arrives later gets its link first, like the first ones.
    itemsMap(doc).set('v', file('v', 'a/v.md', 'frame:a', 'pay'));
    vi.runAllTimers();
    expect(canvas.get('v').link).toBe('agent-board:v');
    expect(canvas.get('x').link).toBeNull();
  });

  it('a file link and its label are locked', () => {
    expect(canvas.get('fe:x->a/y.md#').locked).toBe(true);
    expect(canvas.get('fe:x->a/y.md#~label').locked).toBe(true);
  });

  it('a deleted part (bar, brief, head) comes back', () => {
    canvas.edit(briefId('frame:a'), { isDeleted: true });
    canvas.edit(headId('frame:a', 'pay'), { isDeleted: true });
    sync.changed();
    vi.runAllTimers();
    expect(canvas.get(briefId('frame:a')).isDeleted).toBe(false);
    expect(canvas.get(headId('frame:a', 'pay')).isDeleted).toBe(false);
    expect(frameSlices(doc, 'frame:a').map((s) => s.id)).toEqual(['pay']);
  });
});

describe('a drag during a file update', () => {
  it('leaves the dragged card where the user has it, and moves the rest', () => {
    sync.pointer(true);
    canvas.app = { selectedElementIds: { x: true }, selectedElementsAreBeingDragged: true };
    const y = cardAt('y');
    const dragged = canvas.edit('x', { y: y.y + y.height + 10 });

    // The file is saved and a new card lands in the slice.
    doc.transact(() => {
      itemsMap(doc).set('x', file('x', 'a/x.md', 'frame:a', 'pay', { text: '# new', hash: 'h2' }));
      itemsMap(doc).set('v', file('v', 'a/zz.md', 'frame:a', 'pay'));
    });
    vi.runAllTimers();
    expect(canvas.get('x')).toBe(dragged);
    expect(canvas.get('v')).toMatchObject(cardAt('v'));
    // Nothing went to the doc while the pointer is down.
    expect(layoutOf('x')).toBeUndefined();

    canvas.app = { selectedElementIds: { x: true } };
    sync.pointer(false);
    vi.runAllTimers();
    // Dropped under y and over v: x is now second.
    expect(['x', 'y', 'v'].map((id) => layoutOf(id)?.order)).toEqual([1, 0, 2]);
    expect(canvas.get('x')).toMatchObject(cardAt('x'));
    expect(canvas.get('x').y).toBeGreaterThan(canvas.get('y').y);
  });

  it('keeps text being typed', () => {
    const id = addSticky(doc, { by: ana, frame: null, x: 0, y: -400, text: 'a' });
    vi.runAllTimers();
    canvas.app = { selectedElementIds: {}, editingTextElement: { id: `${id}~text`, containerId: id } };
    const typing = canvas.edit(`${id}~text`, { originalText: 'abc', text: 'abc' });
    layoutMap(doc).set(id, { x: 50, y: -400, w: 200, h: 160 });
    vi.runAllTimers();
    expect(canvas.get(`${id}~text`)).toBe(typing);
    expect(itemsMap(doc).get(id)).toMatchObject({ text: 'a' });
  });
});

