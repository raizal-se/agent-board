import { describe, expect, it } from 'vitest';
import { syncFileEdges } from './edges';
import { exportBoard } from './export';
import { boardMap, createBoardDoc, ensureBoardId, type Device } from './index';
import { framesMap, itemsMap, type FileItem } from './items';
import { layoutMap } from './layout';
import { addComment, addHumanEdge, addSticky, setThreadResolved, type CommentItem, type Person } from './native';

const dewi: Person = { name: 'Dewi', side: 'product' };

function hasKey(v: unknown, keys: string[]): boolean {
  if (Array.isArray(v)) return v.some((x) => hasKey(x, keys));
  if (v && typeof v === 'object') return Object.entries(v).some(([k, x]) => keys.includes(k) || hasKey(x, keys));
  return false;
}

describe('exportBoard', () => {
  it('holds frames, items with their side, edges and thread entries, and no position', () => {
    const doc = createBoardDoc();
    ensureBoardId(doc);
    boardMap<string>(doc, 'meta').set('name', 'payments');
    boardMap<Device>(doc, 'devices').set('Arif', { id: 'Arif', name: 'Arif', side: 'engineering' });
    framesMap(doc).set('frame:checkout', { id: 'frame:checkout', name: 'checkout' });
    layoutMap(doc).set('frame:checkout', { x: 10, y: 20 });
    const api: FileItem = { id: 'f_api', kind: 'file', path: 'checkout/api.md', frame: 'frame:checkout', type: 'markdown', text: 'v1', hash: 'h1', owner: 'Arif', gone: false, updatedAt: 0 };
    const flow: FileItem = { ...api, id: 'f_flow', path: 'checkout/flow.md', text: 'flow', hash: 'hf', owner: 'Dewi' };
    itemsMap(doc).set(api.id, api);
    itemsMap(doc).set(flow.id, flow);
    layoutMap(doc).set(api.id, { x: 1, y: 2, order: 0 });
    syncFileEdges(doc, flow.id, [{ to: 'checkout/api.md', label: 'calls' }], () => api.id);
    const sticky = addSticky(doc, { by: dewi, frame: null, x: 5, y: 5, text: 'idempotency?' });
    addHumanEdge(doc, { from: sticky, to: api.id, label: 'about', by: dewi });
    addComment(doc, { target: api.id, by: dewi, text: 'timeout 30s?', now: 0 });
    setThreadResolved(doc, { target: api.id, by: dewi, resolved: true, now: 0 });
    // An agree from an old board stays in the thread.
    const old: CommentItem = { id: 'c_old', kind: 'comment', target: api.id, author: 'Dewi', text: 'ship it', at: 1000, verdict: 'agree' };
    itemsMap(doc).set(old.id, old);

    const out = exportBoard(doc);
    expect(hasKey(out, ['x', 'y', 'w', 'h', 'layout', 'order'])).toBe(false);
    expect(out.board.name).toBe('payments');
    expect(out.frames).toEqual([{ id: 'frame:checkout', name: 'checkout' }]);

    expect(out.items.find((i) => i.id === api.id)).toEqual(
      expect.objectContaining({ kind: 'file', path: 'checkout/api.md', side: 'engineering', slice: null, author: "Arif's agent", author_kind: 'agent', owner: 'Arif', content: 'v1' }),
    );
    expect(out.items.find((i) => i.id === flow.id)).toMatchObject({ side: 'product' });
    expect(out.items.find((i) => i.id === sticky)).toMatchObject({ kind: 'sticky', author: 'Dewi', author_kind: 'human', content: 'idempotency?', side: null, frame: null });

    expect(out.edges.map((e) => [e.source, e.label])).toEqual(expect.arrayContaining([['file', 'calls'], ['human', 'about']]));
    const apiThread = out.comments.find((t) => t.target === api.id)!;
    expect(apiThread.resolved).toBe(true);
    expect(apiThread.comments).toEqual([
      expect.objectContaining({ author: 'Dewi', verdict: null, text: 'timeout 30s?', entry: 'timeout 30s?', at: '1970-01-01T00:00:00.000Z' }),
      expect.objectContaining({ author: 'Dewi', verdict: 'agree', text: 'ship it', entry: '✓ Dewi agreed: ship it' }),
    ]);
    // Plain JSON: it survives a round trip.
    expect(JSON.parse(JSON.stringify(out))).toEqual(out);
  });
});
