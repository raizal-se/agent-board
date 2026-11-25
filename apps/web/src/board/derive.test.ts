import {
  addSlice,
  addSticky,
  boardMap,
  createBoardDoc,
  edgesMap,
  framesMap,
  itemsMap,
  layoutMap,
  setBrief,
  type CommentItem,
  type Device,
  type FileFlow,
  type FileItem,
  type HumanEdge,
  type Person,
  type Side,
} from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { readBoard } from './useBoard';
import {
  agentColor,
  barId,
  briefId,
  deleteSliceText,
  headId,
  inOrder,
  proposalId,
  questionsId,
  statusText,
  UNSORTED,
  views,
} from './derive';

const dewi: Person = { name: 'dewi', side: 'product' };
const arif: Person = { name: 'arif', side: 'engineering' };

function flow(over: Partial<FileFlow> = {}): FileFlow {
  return { slice: null, questions: [], answers: [], problems: [], ...over };
}
function file(id: string, path: string, frame: string, extra: Partial<FileItem> = {}): FileItem {
  return { id, kind: 'file', path, frame, type: 'markdown', text: `# ${path}`, hash: 'h1', owner: 'dewi', gone: false, updatedAt: 0, flow: flow(), ...extra };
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
  it('lists frames by name, each with its slices in order and Unsorted last', () => {
    const doc = board();
    addSlice(doc, 'frame:a', { title: 'Pay by card', by: dewi });
    addSlice(doc, 'frame:a', { title: 'Refund', by: dewi });
    const v = read(doc);
    expect(v.frames.map((f) => f.frame.id)).toEqual(['frame:a', 'frame:b']);
    expect(v.frames[0]!.columns.map((c) => [c.id, c.title, c.index])).toEqual([
      ['pay-by-card', 'Pay by card', 0],
      ['refund', 'Refund', 1],
      [UNSORTED, 'Unsorted', 2],
    ]);
    expect(v.frames[1]!.columns.map((c) => c.id)).toEqual([UNSORTED]);
  });

  it('a file goes to the column of its slice, in the half of its owner side; an unknown slice goes to Unsorted', () => {
    const doc = board();
    addSlice(doc, 'frame:a', { title: 'Pay by card', by: dewi });
    put(
      doc,
      file('p', 'a/form.md', 'frame:a', { flow: flow({ slice: 'pay-by-card' }) }),
      file('e', 'a/api.md', 'frame:a', { owner: 'arif', flow: flow({ slice: 'pay-by-card' }) }),
      file('u', 'a/later.md', 'frame:a', { flow: flow({ slice: 'no-such-slice' }) }),
      file('n', 'a/none.md', 'frame:a'),
    );
    const v = read(doc);
    const [pay, unsorted] = v.frames[0]!.columns;
    expect(pay!.product.map((f) => f.id)).toEqual(['p']);
    expect(pay!.engineering.map((f) => f.id)).toEqual(['e']);
    expect(unsorted!.product.map((f) => f.id)).toEqual(['u', 'n']);
    expect(v.frames[0]!.count).toBe(4);
    expect(v.blocks.get('e')).toMatchObject({ column: 'pay-by-card', side: 'engineering', agentColor: agentColor('arif') });
    expect(v.blocks.get('u')).toMatchObject({ column: UNSORTED, side: 'product' });
  });

  it('draws the bar, the brief, a head per column, and questions only for slices or columns with questions', () => {
    const doc = board();
    addSlice(doc, 'frame:a', { title: 'Pay by card', by: dewi });
    const v = read(doc);
    const kinds = [...v.parts.entries()].filter(([, p]) => p.frame.frame.id === 'frame:a').map(([id, p]) => [id, p.kind]);
    expect(kinds).toEqual([
      [barId('frame:a'), 'bar'],
      [briefId('frame:a'), 'brief'],
      [headId('frame:a', 'pay-by-card'), 'slice-head'],
      [questionsId('frame:a', 'pay-by-card'), 'questions'],
      [headId('frame:a', UNSORTED), 'slice-head'],
    ]);
    expect(v.parts.has(proposalId('frame:a'))).toBe(false);
  });

  it('a slices.md proposal is a part of its own, not a card', () => {
    const doc = board();
    const entries = [{ id: 'pay-by-card', title: 'Pay by card', goal: '' }];
    put(doc, file('s', 'a/slices.md', 'frame:a', { flow: flow({ slices: { entries, problems: [] } }) }));
    const v = read(doc);
    expect(v.parts.get(proposalId('frame:a'))?.kind).toBe('slice-proposal');
    expect(v.blocks.has('s')).toBe(false);
  });

  it('the bar says "Write the brief" until the brief is ready', () => {
    const doc = board();
    expect(read(doc).frames[0]!.summary).toMatchObject({ phase: 'brief', briefReady: false });
    setBrief(doc, 'frame:a', { problem: 'p', goal: 'g' }, { by: dewi });
    expect(read(doc).frames[0]!.flow.brief).toMatchObject({ problem: 'p', goal: 'g', ready: null });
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
  it('puts the cards a person placed first, by their order, then the rest by path', () => {
    const files = ['c.md', 'a.md', 'b.md', 'd.md'].map((p) => file(p, p, 'frame:a'));
    const doc = board();
    layoutMap(doc).set('d.md', { x: 0, y: 0, order: 0 });
    layoutMap(doc).set('c.md', { x: 0, y: 0, order: 1 });
    expect(inOrder(files, new Map(layoutMap(doc).entries())).map((f) => f.path)).toEqual(['d.md', 'c.md', 'a.md', 'b.md']);
  });
});

describe('texts', () => {
  it('the status chip counts open questions', () => {
    const facts = (status: string, open: number) => ({ status, open }) as Parameters<typeof statusText>[0];
    expect(statusText(facts('open questions', 1))).toBe('1 open question');
    expect(statusText(facts('open questions', 3))).toBe('3 open questions');
    expect(statusText(facts('ready to agree', 0))).toBe('ready to agree');
  });

  it('delete of a slice asks first and says where its cards go', () => {
    expect(deleteSliceText('Pay by card', 3)).toBe("Delete slice 'Pay by card'? Its 3 cards move to Unsorted.");
    expect(deleteSliceText('Pay by card', 1)).toBe("Delete slice 'Pay by card'? Its 1 card moves to Unsorted.");
    expect(deleteSliceText('Pay by card', 0)).toBe("Delete slice 'Pay by card'? Its 0 cards move to Unsorted.");
  });
});
