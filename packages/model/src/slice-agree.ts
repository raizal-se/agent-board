import type * as Y from 'yjs';
import { isAgreed, type AgreeMode } from './agreement';
import { ownerSideOf } from './area';
import { shortHash } from './hash';
import type { Side } from './index';
import { fileItems, type FileItem, type FileType } from './items';
import type { Accept, Person } from './native';
import { boardModeOf } from './people';
import { isOpen, questionsOf, questionWorld, type AnswerEntry, type Question, type QuestionFrom } from './questions';
import { halfOf, isSide } from './roles';
import { frameSlices, isProposalFile, sliceKey, sliceOf, type Slice } from './slices';

/**
 * Agreement per slice (design 16.5). A slice can be agreed when it has a product half and an
 * engineering half and no open questions. One product person and one engineering person each give a
 * ✓ (two people of one side count once). Then the board takes a snapshot of every file of the slice
 * and its answered questions.
 *
 * A ✓ is for one version of the slice: a hash of its files (by content) and its questions (with
 * their answers and follow-ups). When anything of an agreed slice changes, the version changes:
 * the slice shows "changed after agreement", it is open again, and both ✓ are cleared (they were for
 * the old version). The snapshot stays until the slice is agreed again.
 *
 * `sliceAccepts`: one entry per person per slice, key `<frame>|<slice>|<name>`.
 * `sliceAgreements`: the last snapshot, key `<frame>|<slice>`. Both are people's items.
 */

export interface SliceAccept {
  frame: string;
  slice: string;
  name: string;
  side: Side;
  /** The version of the slice the person agreed to. */
  version: string;
  at: number;
}

export interface SnapshotFile {
  item: string;
  path: string;
  side: Side;
  type: FileType;
  text: string;
  hash: string;
}

export interface SnapshotQuestion {
  id: string;
  to: Side;
  ask: string;
  from: QuestionFrom;
  /** The answers and follow-ups, oldest first. The last one is the answer. */
  history: Pick<AnswerEntry, 'kind' | 'text' | 'by' | 'side' | 'at' | 'suggested'>[];
}

export interface SliceAgreement {
  frame: string;
  slice: string;
  title: string;
  goal: string;
  version: string;
  at: number;
  accepts: Accept[];
  files: SnapshotFile[];
  questions: SnapshotQuestion[];
}

export function sliceAcceptsMap(doc: Y.Doc): Y.Map<SliceAccept> {
  return doc.getMap<SliceAccept>('sliceAccepts');
}

export function sliceAgreementsMap(doc: Y.Doc): Y.Map<SliceAgreement> {
  return doc.getMap<SliceAgreement>('sliceAgreements');
}

export const sliceAcceptKey = (frame: string, slice: string, name: string) => `${frame}|${slice}|${name}`;

export type SliceStatus = 'drafting' | 'open questions' | 'ready to agree' | 'agreed' | 'changed after agreement';

/** The version of a slice: its files by content, and its questions with their entries. */
export function sliceVersion(files: readonly Pick<FileItem, 'id' | 'hash'>[], questions: readonly Pick<Question, 'id' | 'history'>[]): string {
  const f = files.map((x) => `${x.id}:${x.hash}`).sort();
  const q = questions.map((x) => `${x.id}:${x.history.map((e) => e.id).join(',')}`).sort();
  return shortHash(JSON.stringify([f, q]));
}

/** Everything the board knows about one slice now. */
export interface SliceFacts {
  slice: Slice;
  /** The halves: the files of each side (the file owner's side) in the slice, by path. */
  product: FileItem[];
  engineering: FileItem[];
  /** All its questions: open, queued and answered. */
  questions: Question[];
  /** Open and queued questions: they block agreement. */
  open: number;
  openFor: Record<Side, number>;
  /** For each agent with questions waiting: how many more are queued ("2 more queued"). */
  queued: { owner: string; count: number }[];
  version: string;
  /** The ✓ for this version, one per person. */
  accepts: Accept[];
  /** The last snapshot, current or not. */
  agreement: SliceAgreement | null;
  status: SliceStatus;
  /** Why nobody can ✓ now, or null. */
  cannotAgree: string | null;
}

export interface FrameFacts {
  frame: string;
  mode: AgreeMode;
  slices: SliceFacts[];
  /** Files in no live slice (proposal cards left out), by side. */
  unsorted: { product: FileItem[]; engineering: FileItem[]; questions: Question[] };
  /** `brief.md` and `slices.md` cards. */
  proposals: FileItem[];
  /** Every question of the frame. */
  questions: Question[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function sliceStatus(f: Pick<SliceFacts, 'product' | 'engineering' | 'open' | 'version' | 'agreement'>): SliceStatus {
  if (f.agreement && f.agreement.version === f.version) return 'agreed';
  if (f.agreement) return 'changed after agreement';
  if (f.open > 0) return 'open questions';
  if (f.product.length > 0 && f.engineering.length > 0) return 'ready to agree';
  return 'drafting';
}

export function cannotAgreeReason(f: Pick<SliceFacts, 'product' | 'engineering' | 'open' | 'status'>): string | null {
  if (f.status === 'agreed') return 'Agreed already';
  if (f.product.length === 0) return 'No product half yet';
  if (f.engineering.length === 0) return 'No engineering half yet';
  if (f.open > 0) return plural(f.open, 'open question', 'open questions');
  return null;
}

/** The facts of every live slice of a frame, in slice order, and what is in no slice. */
export function frameFacts(doc: Y.Doc, frame: string, opts: { mode?: AgreeMode } = {}): FrameFacts {
  const mode = opts.mode ?? boardModeOf(doc);
  const all = frameSlices(doc, frame, { all: true });
  const live = all.filter((s) => !s.deleted);
  const files = fileItems(doc)
    .filter((f) => f.frame === frame && !f.gone)
    .sort((a, b) => a.path.localeCompare(b.path));
  const questions = questionsOf(questionWorld(doc, frame));
  const accepts = [...sliceAcceptsMap(doc).values()].filter((a) => a && a.frame === frame && isSide(a.side));
  const agreements = sliceAgreementsMap(doc);
  const sideOf = (f: FileItem) => ownerSideOf(doc, f.owner);

  const slices = live.map((slice): SliceFacts => {
    const mine = files.filter((f) => sliceOf(f, all) === slice.id);
    const qs = questions.filter((q) => q.sliceNow === slice.id);
    const openQs = qs.filter(isOpen);
    const queued = new Map<string, number>();
    for (const q of qs) if (q.state === 'queued' && q.from.kind === 'agent') queued.set(q.from.owner, (queued.get(q.from.owner) ?? 0) + 1);
    const version = sliceVersion(mine, qs);
    const base = {
      slice,
      product: mine.filter((f) => sideOf(f) === 'product'),
      engineering: mine.filter((f) => sideOf(f) === 'engineering'),
      questions: qs,
      open: openQs.length,
      openFor: { product: openQs.filter((q) => q.to === 'product').length, engineering: openQs.filter((q) => q.to === 'engineering').length },
      queued: [...queued].map(([owner, count]) => ({ owner, count })),
      version,
      accepts: accepts
        .filter((a) => a.slice === slice.id && a.version === version)
        .map((a) => ({ name: a.name, side: a.side, at: a.at }))
        .sort((a, b) => a.at - b.at || a.name.localeCompare(b.name)),
      agreement: agreements.get(sliceKey(frame, slice.id)) ?? null,
    };
    const status = sliceStatus(base);
    return { ...base, status, cannotAgree: cannotAgreeReason({ ...base, status }) };
  });

  const unsortedFiles = files.filter((f) => !isProposalFile(f) && sliceOf(f, all) === null);
  return {
    frame,
    mode,
    slices,
    unsorted: {
      product: unsortedFiles.filter((f) => sideOf(f) === 'product'),
      engineering: unsortedFiles.filter((f) => sideOf(f) === 'engineering'),
      questions: questions.filter((q) => q.sliceNow === null),
    },
    proposals: files.filter(isProposalFile),
    questions,
  };
}

export function sliceFacts(doc: Y.Doc, frame: string, slice: string, opts: { mode?: AgreeMode } = {}): SliceFacts | undefined {
  return frameFacts(doc, frame, opts).slices.find((s) => s.slice.id === slice);
}

/** The agreed slices of a frame, in slice order: the milestone (16.6). */
export function milestoneOf(facts: FrameFacts): SliceFacts[] {
  return facts.slices.filter((s) => s.status === 'agreed');
}

function snapshot(doc: Y.Doc, f: SliceFacts, accepts: Accept[], at: number): SliceAgreement {
  const file = (x: FileItem, side: Side): SnapshotFile => ({ item: x.id, path: x.path, side, type: x.type, text: x.text, hash: x.hash });
  return {
    frame: f.slice.frame,
    slice: f.slice.id,
    title: f.slice.title,
    goal: f.slice.goal,
    version: f.version,
    at,
    accepts,
    files: [...f.product.map((x) => file(x, 'product')), ...f.engineering.map((x) => file(x, 'engineering'))],
    questions: f.questions.map((q) => ({
      id: q.id,
      to: q.to,
      ask: q.ask,
      from: q.from,
      history: q.history.map((e) => ({ kind: e.kind, text: e.text, by: e.by, side: e.side, at: e.at, ...(e.suggested ? { suggested: e.suggested } : {}) })),
    })),
  };
}

/**
 * A person gives their ✓ to a slice as it is now. Once the ✓ are enough (one per side; one on a
 * solo board), the board takes the snapshot. False when the slice cannot be agreed now.
 */
export function agreeSlice(doc: Y.Doc, frame: string, slice: string, opts: { by: Person; mode?: AgreeMode; now?: number }): boolean {
  const mode = opts.mode ?? boardModeOf(doc);
  // Sales gives no ✓: only a product or an engineering person agrees (design 16.9).
  const side = halfOf(opts.by.side);
  if (!side) return false;
  const f = sliceFacts(doc, frame, slice, { mode });
  if (!f || f.cannotAgree) return false;
  const at = opts.now ?? Date.now();
  doc.transact(() => {
    sliceAcceptsMap(doc).set(sliceAcceptKey(frame, slice, opts.by.name), { frame, slice, name: opts.by.name, side, version: f.version, at });
    const accepts = mode === 'solo' ? [{ name: opts.by.name, side, at }] : [...f.accepts.filter((a) => a.name !== opts.by.name), { name: opts.by.name, side, at }];
    if (isAgreed(accepts, mode)) sliceAgreementsMap(doc).set(sliceKey(frame, slice), snapshot(doc, f, accepts, at));
  });
  return true;
}

/** A person takes back their ✓ before the slice is agreed. */
export function unagreeSlice(doc: Y.Doc, frame: string, slice: string, opts: { by: Person }): boolean {
  const f = sliceFacts(doc, frame, slice);
  const key = sliceAcceptKey(frame, slice, opts.by.name);
  if (!f || f.status === 'agreed' || !sliceAcceptsMap(doc).has(key)) return false;
  sliceAcceptsMap(doc).delete(key);
  return true;
}

/**
 * Peer mode: two people can ✓ at the same moment on two devices. Each device runs this after
 * changes: a slice with a ✓ of each side for its current version, that can be agreed and has no
 * current snapshot, is agreed here. Returns the `<frame>|<slice>` keys it agreed.
 */
export function settleSliceAgreements(doc: Y.Doc, now = Date.now()): string[] {
  if (boardModeOf(doc) !== 'peer') return [];
  const frames = new Set<string>();
  for (const a of sliceAcceptsMap(doc).values()) if (a) frames.add(a.frame);
  const done: string[] = [];
  doc.transact(() => {
    for (const frame of frames) {
      for (const f of frameFacts(doc, frame, { mode: 'peer' }).slices) {
        if (f.cannotAgree || !isAgreed(f.accepts, 'peer')) continue;
        sliceAgreementsMap(doc).set(sliceKey(frame, f.slice.id), snapshot(doc, f, f.accepts, Math.max(now, ...f.accepts.map((a) => a.at))));
        done.push(sliceKey(frame, f.slice.id));
      }
    }
  });
  return done;
}
