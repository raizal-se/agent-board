import type * as Y from 'yjs';
import { fileItems, type FileItem, type FlowBrief } from './items';
import type { Person } from './native';

/**
 * The brief (design 16.2 step 1): one per feature frame, the problem, the goal and the limits.
 * People write it, in the page or by importing an agent's `brief.md` with "Use this". A person marks
 * it ready: the only gate a person sets. It lives in the `briefs` map, keyed by frame id. Any
 * approved member may change it, like a story.
 */

export interface Brief {
  frame: string;
  title: string;
  problem: string;
  goal: string;
  limits: string;
  /** Who marked it ready and when, or null while it is not ready. */
  ready: { by: string; at: number } | null;
  /** The last person who changed it. */
  by: string;
  updatedAt: number;
  /** The `brief.md` file block and its content (by hash) it was last imported from. */
  source?: { item: string; hash: string };
}

export type BriefFields = Pick<Brief, 'title' | 'problem' | 'goal' | 'limits'>;

const FIELDS = ['title', 'problem', 'goal', 'limits'] as const;

export function briefsMap(doc: Y.Doc): Y.Map<Brief> {
  return doc.getMap<Brief>('briefs');
}

export function briefOf(doc: Y.Doc, frame: string): Brief | null {
  return briefsMap(doc).get(frame) ?? null;
}

/** A person writes or changes the brief. Fields left out stay as they are. Ready stays as it is. */
export function setBrief(doc: Y.Doc, frame: string, fields: Partial<BriefFields>, opts: { by: Person; now?: number }): Brief {
  const prev = briefOf(doc, frame);
  const next: Brief = {
    frame,
    title: '',
    problem: '',
    goal: '',
    limits: '',
    ready: null,
    ...prev,
    ...Object.fromEntries(FIELDS.filter((k) => fields[k] !== undefined).map((k) => [k, fields[k]!.trim()])),
    by: opts.by.name,
    updatedAt: opts.now ?? Date.now(),
  };
  briefsMap(doc).set(frame, next);
  return next;
}

/** A person marks the brief ready (or not ready). False when the frame has no brief. */
export function setBriefReady(doc: Y.Doc, frame: string, ready: boolean, opts: { by: Person; now?: number }): boolean {
  const prev = briefOf(doc, frame);
  if (!prev) return false;
  const at = opts.now ?? Date.now();
  briefsMap(doc).set(frame, { ...prev, ready: ready ? { by: opts.by.name, at } : null });
  return true;
}

export interface BriefProposalView {
  /** The `brief.md` file block. */
  item: string;
  path: string;
  owner: string;
  proposal: FlowBrief;
  /** The proposal says something else than the brief in the doc (or there is no brief yet). */
  differs: boolean;
}

/** The newest `brief.md` proposal in a frame (a file that parsed as a brief), or null. */
export function briefProposalFile(doc: Y.Doc, frame: string): FileItem | null {
  const files = fileItems(doc).filter((f) => f.frame === frame && !f.gone && f.flow?.brief);
  return files.sort((a, b) => b.updatedAt - a.updatedAt || a.path.localeCompare(b.path))[0] ?? null;
}

export function briefProposal(doc: Y.Doc, frame: string): BriefProposalView | null {
  const f = briefProposalFile(doc, frame);
  if (!f?.flow?.brief) return null;
  const brief = briefOf(doc, frame);
  const p = f.flow.brief;
  return { item: f.id, path: f.path, owner: f.owner, proposal: p, differs: !brief || FIELDS.some((k) => brief[k] !== p[k].trim()) };
}

/** "Use this" on the `brief.md` proposal: its fields become the brief. Ready stays as it is. */
export function useBriefProposal(doc: Y.Doc, frame: string, opts: { by: Person; now?: number }): boolean {
  const f = briefProposalFile(doc, frame);
  if (!f?.flow?.brief) return false;
  doc.transact(() => {
    const b = setBrief(doc, frame, f.flow!.brief!, opts);
    briefsMap(doc).set(frame, { ...b, source: { item: f.id, hash: f.hash } });
  });
  return true;
}
