import type * as Y from 'yjs';
import { fileItems, type FileItem, type FlowSliceEntry } from './items';
import type { Person } from './native';

/**
 * Slices (design 16.2 step 2): one vertical piece of value in a feature frame, in order. Each has a
 * product half and an engineering half: the files of each side that name the slice.
 *
 * The product agent proposes them in `slices.md`; a person imports the proposal with "Use this".
 * From then on the doc owns them: people add, rename, reorder, merge and delete them. They live in
 * the `slices` map, keyed by `<frame>|<id>`. Any approved member may change them, like a story.
 *
 * The id never changes (a rename changes the title), so files keep their slice. A deleted slice
 * stays in the map, marked deleted: its files go to Unsorted. A merged slice is deleted with
 * `mergedInto`: its files follow to the other slice.
 */

export interface Slice {
  frame: string;
  /** A slug, unique in the frame. Files name it with `slice:`. */
  id: string;
  title: string;
  /** One line. */
  goal: string;
  /** The place in the frame: lower first. */
  order: number;
  deleted: boolean;
  /** For a merged slice: the slice its files follow to. */
  mergedInto?: string;
  by: string;
  createdAt: number;
  updatedAt: number;
}

export const sliceKey = (frame: string, id: string) => `${frame}|${id}`;

export function slicesMap(doc: Y.Doc): Y.Map<Slice> {
  return doc.getMap<Slice>('slices');
}

export function sliceIn(doc: Y.Doc, frame: string, id: string): Slice | undefined {
  return slicesMap(doc).get(sliceKey(frame, id));
}

const byOrder = (a: Slice, b: Slice) => a.order - b.order || a.id.localeCompare(b.id);

/** The slices of a frame, in order. Deleted and merged ones only with `all`. */
export function frameSlices(doc: Y.Doc, frame: string, opts: { all?: boolean } = {}): Slice[] {
  return [...slicesMap(doc).values()].filter((s) => s && s.frame === frame && (opts.all || !s.deleted)).sort(byOrder);
}

/**
 * The live slice a slice id stands for now: itself, or the slice it was merged into (and so on).
 * Null for an unknown or deleted slice, or no id: Unsorted.
 */
export function resolveSlice(slices: readonly Slice[], id: string | null | undefined): string | null {
  const byId = new Map(slices.map((s) => [s.id, s]));
  const seen = new Set<string>();
  let cur = id ? byId.get(id) : undefined;
  while (cur && !seen.has(cur.id)) {
    if (!cur.deleted) return cur.id;
    seen.add(cur.id);
    cur = cur.mergedInto ? byId.get(cur.mergedInto) : undefined;
  }
  return null;
}

/** A `brief.md` or `slices.md` proposal card. It is in no slice: the page shows it on its own. */
export function isProposalFile(item: Pick<FileItem, 'flow'>): boolean {
  return !!item.flow?.brief || !!item.flow?.slices;
}

/**
 * The slice a file block is in, given all the slices of its frame (with the deleted ones, see
 * `frameSlices(…, { all: true })`): the slice its file names, after merges. Null is Unsorted. A
 * proposal card is in no slice.
 */
export function sliceOf(item: Pick<FileItem, 'flow'>, slices: readonly Slice[]): string | null {
  if (isProposalFile(item)) return null;
  return resolveSlice(slices, item.flow?.slice ?? null);
}

/** A slug that no slice in the frame uses yet (deleted ones count, so old files do not land in it). */
function freeId(doc: Y.Doc, frame: string, base: string): string {
  const root = base || 'slice';
  let id = root;
  for (let n = 2; sliceIn(doc, frame, id); n++) id = `${root}-${n}`;
  return id;
}

function slug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function nextOrder(doc: Y.Doc, frame: string): number {
  return Math.max(0, ...frameSlices(doc, frame, { all: true }).map((s) => s.order)) + 1;
}

/**
 * A person adds a slice at the end. The id is the slug of the title, or `id` when given. Giving the
 * id of a deleted slice brings it back (its files come back with it). Returns the id.
 */
export function addSlice(doc: Y.Doc, frame: string, opts: { title: string; goal?: string; id?: string; by: Person; now?: number }): string {
  const now = opts.now ?? Date.now();
  const want = opts.id ? slug(opts.id) : '';
  const old = want ? sliceIn(doc, frame, want) : undefined;
  const id = old?.deleted ? want : freeId(doc, frame, want || slug(opts.title));
  slicesMap(doc).set(sliceKey(frame, id), {
    frame,
    id,
    title: opts.title.trim(),
    goal: (opts.goal ?? '').trim(),
    order: nextOrder(doc, frame),
    deleted: false,
    by: opts.by.name,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  });
  return id;
}

function update(doc: Y.Doc, frame: string, id: string, change: Partial<Slice>, opts: { by: Person; now?: number }): boolean {
  const s = sliceIn(doc, frame, id);
  if (!s) return false;
  const next: Slice = { ...s, ...change, by: opts.by.name, updatedAt: opts.now ?? Date.now() };
  slicesMap(doc).set(sliceKey(frame, id), next);
  return true;
}

export function renameSlice(doc: Y.Doc, frame: string, id: string, title: string, opts: { by: Person; now?: number }): boolean {
  const t = title.trim();
  return !!t && update(doc, frame, id, { title: t }, opts);
}

export function setSliceGoal(doc: Y.Doc, frame: string, id: string, goal: string, opts: { by: Person; now?: number }): boolean {
  return update(doc, frame, id, { goal: goal.trim() }, opts);
}

/** A person puts the slices in this order. Live slices left out keep their order, after these. */
export function reorderSlices(doc: Y.Doc, frame: string, ids: readonly string[], opts: { by: Person; now?: number }): void {
  const live = frameSlices(doc, frame);
  const listed = ids.filter((id) => live.some((s) => s.id === id));
  const rest = live.filter((s) => !listed.includes(s.id)).map((s) => s.id);
  doc.transact(() => {
    [...listed, ...rest].forEach((id, i) => {
      if (sliceIn(doc, frame, id)!.order !== i + 1) update(doc, frame, id, { order: i + 1 }, opts);
    });
  });
}

/** A person merges slice `from` into `into`: the files and questions of `from` follow to `into`. */
export function mergeSlices(doc: Y.Doc, frame: string, from: string, into: string, opts: { by: Person; now?: number }): boolean {
  const a = sliceIn(doc, frame, from);
  const b = sliceIn(doc, frame, into);
  if (!a || !b || a.deleted || b.deleted || from === into) return false;
  return update(doc, frame, from, { deleted: true, mergedInto: into }, opts);
}

/** A person deletes a slice: its files go to Unsorted. Files are never deleted. */
export function deleteSlice(doc: Y.Doc, frame: string, id: string, opts: { by: Person; now?: number }): boolean {
  const s = sliceIn(doc, frame, id);
  if (!s || s.deleted) return false;
  const next: Slice = { ...s, deleted: true, by: opts.by.name, updatedAt: opts.now ?? Date.now() };
  delete next.mergedInto;
  slicesMap(doc).set(sliceKey(frame, id), next);
  return true;
}

// --- the slices.md proposal ---

/** What a person did with a proposal, by frame: its content (by hash) and when. */
export interface SliceProposalMark {
  frame: string;
  item: string;
  hash: string;
  action: 'used' | 'dismissed';
  by: string;
  at: number;
}

export function sliceProposalsMap(doc: Y.Doc): Y.Map<SliceProposalMark> {
  return doc.getMap<SliceProposalMark>('sliceProposals');
}

export interface SliceDiff {
  /** In the proposal, not a live slice. */
  added: FlowSliceEntry[];
  /** Live slices the proposal leaves out. */
  removed: Slice[];
  /** Live slices whose title or goal the proposal says differently. */
  changed: { id: string; title?: { from: string; to: string }; goal?: { from: string; to: string } }[];
  /** The slices both have are in another order in the proposal. */
  reordered: boolean;
}

export function diffSlices(live: readonly Slice[], entries: readonly FlowSliceEntry[]): SliceDiff {
  const byId = new Map(live.map((s) => [s.id, s]));
  const ids = new Set(entries.map((e) => e.id));
  const changed: SliceDiff['changed'] = [];
  for (const e of entries) {
    const s = byId.get(e.id);
    if (!s) continue;
    const c: SliceDiff['changed'][number] = { id: e.id };
    if (s.title !== e.title) c.title = { from: s.title, to: e.title };
    if (s.goal !== e.goal) c.goal = { from: s.goal, to: e.goal };
    if (c.title || c.goal) changed.push(c);
  }
  const both = entries.filter((e) => byId.has(e.id)).map((e) => e.id);
  const liveOrder = live.filter((s) => ids.has(s.id)).map((s) => s.id);
  return {
    added: entries.filter((e) => !byId.has(e.id)),
    removed: live.filter((s) => !ids.has(s.id)),
    changed,
    reordered: both.join('\n') !== liveOrder.join('\n'),
  };
}

export const isEmptyDiff = (d: SliceDiff) => !d.added.length && !d.removed.length && !d.changed.length && !d.reordered;

export interface SliceProposalView {
  item: string;
  path: string;
  owner: string;
  entries: FlowSliceEntry[];
  problems: string[];
  diff: SliceDiff;
  /** The first proposal: the frame has no slices yet. */
  first: boolean;
  /** "New proposal: review changes": it differs from the slices, and no person used or dismissed this version. */
  pending: boolean;
}

/** The newest `slices.md` in a frame, or null. */
export function sliceProposalFile(doc: Y.Doc, frame: string): FileItem | null {
  const files = fileItems(doc).filter((f) => f.frame === frame && !f.gone && f.flow?.slices);
  return files.sort((a, b) => b.updatedAt - a.updatedAt || a.path.localeCompare(b.path))[0] ?? null;
}

export function sliceProposal(doc: Y.Doc, frame: string): SliceProposalView | null {
  const f = sliceProposalFile(doc, frame);
  if (!f?.flow?.slices) return null;
  const live = frameSlices(doc, frame);
  const diff = diffSlices(live, f.flow.slices.entries);
  const mark = sliceProposalsMap(doc).get(frame);
  const handled = !!mark && mark.item === f.id && mark.hash === f.hash;
  return {
    item: f.id,
    path: f.path,
    owner: f.owner,
    entries: f.flow.slices.entries,
    problems: f.flow.slices.problems,
    diff,
    first: frameSlices(doc, frame, { all: true }).length === 0,
    pending: !handled && !isEmptyDiff(diff),
  };
}

/**
 * "Use this" on the `slices.md` proposal. With no `only`, the slices become the proposal: added
 * slices come in, changed ones take the proposal's title and goal, removed ones are deleted (their
 * files go to Unsorted), and the order is the proposal's. With `only` (slice ids), only the changes
 * to those slices are made, and the order stays. A deleted slice the proposal names comes back.
 */
export function useSliceProposal(doc: Y.Doc, frame: string, opts: { by: Person; only?: readonly string[]; now?: number }): boolean {
  const view = sliceProposal(doc, frame);
  const f = sliceProposalFile(doc, frame);
  if (!view || !f) return false;
  const now = opts.now ?? Date.now();
  const take = (id: string) => !opts.only || opts.only.includes(id);
  doc.transact(() => {
    for (const e of view.diff.added) if (take(e.id)) addSlice(doc, frame, { id: e.id, title: e.title, goal: e.goal, by: opts.by, now });
    for (const c of view.diff.changed) {
      if (!take(c.id)) continue;
      update(doc, frame, c.id, { ...(c.title ? { title: c.title.to } : {}), ...(c.goal ? { goal: c.goal.to } : {}) }, { by: opts.by, now });
    }
    for (const s of view.diff.removed) if (take(s.id)) deleteSlice(doc, frame, s.id, { by: opts.by, now });
    if (!opts.only) reorderSlices(doc, frame, view.entries.map((e) => e.id), { by: opts.by, now });
    sliceProposalsMap(doc).set(frame, { frame, item: f.id, hash: f.hash, action: 'used', by: opts.by.name, at: now });
  });
  return true;
}

/** "Not now": this version of the proposal no longer shows as new. The next change shows again. */
export function dismissSliceProposal(doc: Y.Doc, frame: string, opts: { by: Person; now?: number }): boolean {
  const f = sliceProposalFile(doc, frame);
  if (!f) return false;
  sliceProposalsMap(doc).set(frame, { frame, item: f.id, hash: f.hash, action: 'dismissed', by: opts.by.name, at: opts.now ?? Date.now() });
  return true;
}
