import {
  addSticky,
  boardMap,
  createBoardDoc,
  edgesMap,
  framesMap,
  itemsMap,
  type CommentItem,
  type Device,
  type FileItem,
  type HumanEdge,
  type Person,
  type Side,
} from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { readBoard } from './useBoard';
import { agentColor, FILES, inOrder, views } from './derive';

const dewi: Person = { name: 'dewi', side: 'product' };
const arif: Person = { name: 'arif', side: 'engineering' };

function file(id: string, path: string, frame: string, extra: Partial<FileItem> = {}): FileItem {
  return { id, kind: 'file', path, frame, type: 'markdown', text: `# ${path}`, hash: 'h1', owner: 'dewi', gone: false, updatedAt: 0, ...extra };
}

/** Frames a and b; Dewi's CLI is product, Arif's is engineering. */
function board(): Y.Doc {
  const doc = createBoardDoc();
  framesMap(doc).set('frame:b', { id: 'frame:b', name: 'b' });
  framesMap(doc).set('frame:a', { id: 'frame:a', name: 'a' });
  for (const p of [dewi, arif]) boardMap<Device>(doc, 'devices').set(p.name, { id: p.name, name: p.name, side: p.side as Side });
  return doc;
}
const put = (doc: Y.Doc, ...files: FileItem[]) => files.forEach((f) => itemsMap(doc).set(f.id, f));
const read = (doc: Y.Doc) => views(readBoard(doc));

describe('views', () => {
  it('lists frames by name, each with one column of cards', () => {
    const v = read(board());
    expect(v.frames.map((f) => f.frame.id)).toEqual(['frame:a', 'frame:b']);
    expect(v.frames[0]!.columns.map((c) => c.id)).toEqual([FILES]);
  });

  it('a file goes to the half of its owner side, in path order', () => {
    const doc = board();
    put(doc, file('p', 'a/form.md', 'frame:a'), file('e', 'a/api.md', 'frame:a', { owner: 'arif' }), file('n', 'a/b.md', 'frame:a'), file('o', 'b/x.md', 'frame:b'));
    const v = read(doc);
    const [col] = v.frames[0]!.columns;
    expect(col!.product.map((f) => f.id)).toEqual(['n', 'p']);
    expect(col!.engineering.map((f) => f.id)).toEqual(['e']);
    expect(v.frames[0]!.count).toBe(3);
    expect(v.blocks.get('e')).toMatchObject({ column: FILES, side: 'engineering', agentColor: agentColor('arif') });
    expect(v.blocks.get('o')).toMatchObject({ side: 'product' });
  });

  it('hides gone blocks and lists them', () => {
    const doc = board();
    put(doc, file('x', 'a/x.md', 'frame:a', { gone: true }));
    const v = read(doc);
    expect(v.blocks.has('x')).toBe(false);
    expect(v.hidden.map((i) => i.path)).toEqual(['a/x.md']);
  });

  it('keeps an edge only when both ends are on the board, and notes missing targets', () => {
    const doc = board();
    put(doc, file('x', 'a/x.md', 'frame:a'), file('y', 'a/y.md', 'frame:a'), file('z', 'a/z.md', 'frame:a', { gone: true }));
    const e = (to: string | null, toPath: string, label = '') => ({ id: `fe:x->${toPath}#${label}`, source: 'file' as const, from: 'x', toPath, to, label });
    for (const x of [e('y', 'a/y.md', 'calls'), e(null, 'later.md'), e('z', 'a/z.md')]) edgesMap(doc).set(x.id, x);
    const human: HumanEdge = { id: 'e1', source: 'human', from: 'y', to: 'x', label: 'depends on', author: 'dewi', createdAt: 1 };
    edgesMap(doc).set('e1', human);
    edgesMap(doc).set('e2', { ...human, id: 'e2', to: 'nope' });
    const v = read(doc);
    expect(v.edges.map((x) => [x.id, x.kind])).toEqual([
      ['fe:x->a/y.md#calls', 'file'],
      ['e1', 'human'],
    ]);
    expect(v.blocks.get('x')!.missing).toEqual(['a/z.md', 'later.md']);
  });

  it('notes sit in their frame or on their own; a note whose frame is gone stands on its own', () => {
    const doc = board();
    const inA = addSticky(doc, { text: 'hi', frame: 'frame:a', by: dewi, x: 10, y: 10 });
    const out = addSticky(doc, { text: 'hi', frame: null, by: dewi, x: -500, y: -50 });
    const lost = addSticky(doc, { text: 'hi', frame: 'frame:gone', by: dewi, x: 0, y: 0 });
    const v = read(doc);
    expect(v.stickies.get(inA)!.sticky.frame).toBe('frame:a');
    expect(v.stickies.get(out)!.sticky.frame).toBeNull();
    expect(v.stickies.get(lost)!.sticky.frame).toBeNull();
  });

  it('pins count comments and show a resolved thread', () => {
    const doc = board();
    put(doc, file('x', 'a/x.md', 'frame:a'));
    const comment = (id: string, target: string): CommentItem => ({ id, kind: 'comment', target, author: 'dewi', text: 't', at: 1 });
    itemsMap(doc).set('c1', comment('c1', 'x'));
    itemsMap(doc).set('c2', comment('c2', 'x'));
    itemsMap(doc).set('thread:x', { id: 'thread:x', kind: 'thread', target: 'x', resolved: true });
    expect(read(doc).blocks.get('x')).toMatchObject({ pin: { count: 2, resolved: true } });
  });
});

describe('inOrder', () => {
  it('orders the cards by path', () => {
    const files = ['c.md', 'a.md', 'b.md'].map((p) => file(p, p, 'frame:a'));
    expect(inOrder(files).map((f) => f.path)).toEqual(['a.md', 'b.md', 'c.md']);
  });
});
