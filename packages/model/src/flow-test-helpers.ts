import * as Y from 'yjs';
import { boardMap, createBoardDoc, type Device, type Side } from './index';
import { framesMap, itemsMap, type FileFlow, type FileItem, type FlowAnswer, type FlowQuestion } from './items';
import type { Person } from './native';
import { membersMap } from './people';

/** Test helpers for the planning flow. Not exported from the package. */

export const F = 'frame:checkout';
export const dewi: Person = { name: 'Dewi', side: 'product' };
export const mei: Person = { name: 'Mei', side: 'product' };
export const arif: Person = { name: 'Arif', side: 'engineering' };
export const budi: Person = { name: 'Budi', side: 'engineering' };
/** Sales: the customer voice. A browser only, no agent, so no device in `devices`. */
export const sari: Person = { name: 'Sari', side: 'sales' };

/** A board with a checkout frame; Dewi's CLI is product, Arif's is engineering. */
export function flowDoc(opts: { peer?: boolean } = {}): Y.Doc {
  const doc = createBoardDoc();
  framesMap(doc).set(F, { id: F, name: 'checkout' });
  for (const p of [dewi, mei, arif, budi]) boardMap<Device>(doc, 'devices').set(p.name, { id: p.name, name: p.name, side: p.side as Side });
  if (opts.peer) makePeer(doc);
  return doc;
}

/** Two people on the board's member list: peer mode. */
export function makePeer(doc: Y.Doc) {
  for (const [i, p] of [dewi, arif, mei, budi].entries()) membersMap(doc).set(`pk${i}`, { pk: `pk${i}`, name: p.name, side: p.side, kind: 'cli', by: null, at: i, sig: 'x' });
}

/** Sari (sales) joins the board's member list, in the browser. */
export function addSales(doc: Y.Doc) {
  membersMap(doc).set('pk-sari', { pk: 'pk-sari', name: sari.name, side: 'sales', kind: 'browser', by: 'pk0', at: 10, sig: 'x' });
}

export function flow(over: Partial<FileFlow> = {}): FileFlow {
  return { slice: null, questions: [], answers: [], problems: [], ...over };
}

let n = 0;
/** Put a file item on the board (or change it). Its hash follows its text and flow. */
export function putFile(
  doc: Y.Doc,
  path: string,
  owner: string,
  opts: { slice?: string | null; questions?: FlowQuestion[]; answers?: FlowAnswer[]; text?: string; gone?: boolean; flow?: FileFlow; now?: number } = {},
): FileItem {
  const items = itemsMap(doc);
  const prev = [...items.values()].find((i): i is FileItem => i?.kind === 'file' && i.path === path && i.owner === owner);
  const f = opts.flow ?? flow({ slice: opts.slice ?? null, questions: opts.questions ?? [], answers: opts.answers ?? [] });
  const text = opts.text ?? `${path} ${JSON.stringify(f)}`;
  const item: FileItem = {
    id: prev?.id ?? `f_${++n}`,
    kind: 'file',
    path,
    frame: F,
    type: path.endsWith('.html') ? 'html' : 'markdown',
    text,
    hash: `h:${text}`,
    owner,
    gone: opts.gone ?? false,
    updatedAt: opts.now ?? (prev ? prev.updatedAt + 1 : n),
    flow: f,
  };
  items.set(item.id, item);
  return item;
}

export const q = (id: string, to: Side, ask: string): FlowQuestion => ({ id, to, ask });

/** Two docs that sync every change both ways, as two peers on one board. */
export function syncedPair(): [Y.Doc, Y.Doc] {
  const a = flowDoc({ peer: true });
  const b = new Y.Doc();
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  a.on('update', (u: Uint8Array, origin: unknown) => origin !== 'b' && Y.applyUpdate(b, u, 'a'));
  b.on('update', (u: Uint8Array, origin: unknown) => origin !== 'a' && Y.applyUpdate(a, u, 'b'));
  return [a, b];
}
