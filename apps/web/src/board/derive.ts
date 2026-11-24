import {
  estimateCardH,
  STICKY_H,
  STICKY_W,
  type CanvasShape,
  type CommentItem,
  type Device,
  type FileEdge,
  type FileItem,
  type Frame,
  type FrameFlow,
  type HumanEdge,
  type Layout,
  type Question,
  type SessionSummary,
  type Side,
  type SliceFacts,
  type StickyItem,
  type ThreadItem,
} from '@agent-board/model';

/** The flow of one frame, as the model works it out from the doc (see useBoard.readBoard). */
export interface FlowData {
  flow: FrameFlow;
  summary: SessionSummary;
  /** "Copy as tickets": one markdown text for the agreed slices. */
  tickets: string;
}

export interface BoardState {
  frames: Frame[];
  /** File blocks. */
  items: FileItem[];
  /** Edges from links in files. */
  edges: FileEdge[];
  layout: ReadonlyMap<string, Layout>;
  /** Board name (the watched folder's name). */
  name?: string;
  /** The person running the CLI. */
  owner?: string;
  stickies?: StickyItem[];
  comments?: CommentItem[];
  /** Thread state by target id. */
  threads?: ReadonlyMap<string, ThreadItem>;
  /** Edges people drew. */
  humanEdges?: HumanEdge[];
  devices?: ReadonlyMap<string, Device>;
  /** Free drawing, by element id. */
  canvas?: ReadonlyMap<string, CanvasShape>;
  /** The planning flow of each frame, by frame id. */
  flows?: ReadonlyMap<string, FlowData>;
  /** 'peer' once two people are on the board: agreeing then needs both sides. */
  mode?: 'solo' | 'peer';
}

/** The comment pin of an item: how many comments, and whether its thread is resolved. */
export interface Pin {
  count: number;
  resolved: boolean;
}

/** The id of the Unsorted column, in the place of a slice id. */
export const UNSORTED = '~unsorted';

export type BlockData = {
  item: FileItem;
  missing: string[];
  pin: Pin;
  /** The agent's colour: one per owner. */
  agentColor: string;
  /** The column it is in: a slice id, or UNSORTED. */
  column: string;
  /** Its half: the side of the person whose CLI watches it. */
  side: Side;
};

export type StickyData = { sticky: StickyItem; pin: Pin };

/** A link drawn between two things on the board. */
export interface DrawnEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  kind: 'file' | 'human';
}

/** One column of a frame: a slice, or Unsorted (then `slice` is null). */
export interface ColumnView {
  /** A slice id, or UNSORTED. */
  id: string;
  frame: string;
  slice: SliceFacts | null;
  title: string;
  product: FileItem[];
  engineering: FileItem[];
  questions: Question[];
  /** Its place among the slices (Unsorted: the count of slices). */
  index: number;
}

export interface FrameView {
  frame: Frame;
  /** Visible file blocks in it. */
  count: number;
  flow: FrameFlow;
  summary: SessionSummary;
  tickets: string;
  /** The slices in order, then Unsorted. */
  columns: ColumnView[];
}

/** The parts of a frame the board draws as embeds besides the cards. */
export type PartData =
  | { kind: 'bar'; frame: FrameView }
  | { kind: 'brief'; frame: FrameView }
  | { kind: 'slice-proposal'; frame: FrameView }
  | { kind: 'slice-head'; frame: FrameView; column: ColumnView }
  | { kind: 'questions'; frame: FrameView; column: ColumnView };

export interface Views {
  frames: FrameView[];
  /** File blocks on the board, by item id (not gone, in a known frame, not a proposal file). */
  blocks: Map<string, BlockData>;
  stickies: Map<string, StickyData>;
  /** Edges with both ends on the board. */
  edges: DrawnEdge[];
  /** Blocks of deleted files, for the "hidden blocks" list. */
  hidden: FileItem[];
  /** The bar, brief, proposal, column heads and questions, by element id. */
  parts: Map<string, PartData>;
  mode: 'solo' | 'peer';
}

// Element ids of the parts. A frame id has no "~" in it.
export const barId = (frame: string) => `${frame}~bar`;
export const briefId = (frame: string) => `${frame}~brief`;
export const proposalId = (frame: string) => `${frame}~proposal`;
export const headId = (frame: string, column: string) => `${frame}~head:${column}`;
export const questionsId = (frame: string, column: string) => `${frame}~questions:${column}`;
export const columnId = (frame: string, column: string) => `${frame}~col:${column}`;
export const halfLabelId = (frame: string, column: string, side: Side) => `${frame}~half:${column}:${side}`;

const NO_PIN: Pin = { count: 0, resolved: false };
const AGENT_COLORS = ['#7C3AED', '#0891B2', '#DB2777', '#65A30D', '#C2410C', '#2563EB'];

/** A steady colour per owner, so each person's agent looks the same everywhere. */
export function agentColor(owner: string): string {
  let h = 0;
  for (const c of owner) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AGENT_COLORS[h % AGENT_COLORS.length]!;
}

/** A short name for any item, for labels and screen readers. */
export function nameOf(item: FileItem | StickyItem): string {
  if (item.kind === 'file') return item.path;
  return `note by ${item.author}`;
}

/** The size a note takes: its own if it was resized, else the default. */
export function stickySize(layout: Layout | undefined): { w: number; h: number } {
  return { w: layout?.w ?? STICKY_W, h: layout?.h ?? STICKY_H };
}

/** A card's height before it measured itself: a guess from its content. */
export const cardGuess = (item: Pick<FileItem, 'type' | 'text'>) => estimateCardH(item.type, item.text);

/**
 * The cards of a half in their order: the place a person gave them first (`Layout.order`), then
 * the others by path.
 */
export function inOrder(files: readonly FileItem[], layout: ReadonlyMap<string, Layout>): FileItem[] {
  const ord = (f: FileItem) => layout.get(f.id)?.order ?? Infinity;
  return [...files].sort((a, b) => ord(a) - ord(b) || a.path.localeCompare(b.path));
}

/** The status chip of a slice: "2 open questions", not "open questions". */
export function statusText(s: SliceFacts): string {
  if (s.status === 'open questions') return `${s.open} open ${s.open === 1 ? 'question' : 'questions'}`;
  return s.status;
}

/** "Delete slice 'Pay by card'? Its 3 cards move to Unsorted." */
export function deleteSliceText(title: string, cards: number): string {
  const what = cards === 1 ? 'Its 1 card moves' : `Its ${cards} cards move`;
  return `Delete slice '${title}'? ${what} to Unsorted.`;
}

/**
 * What the board shows, from the doc: per frame its session, brief and columns, the data each card
 * and note draws, and the edges whose two ends are on the board. Where things go is worked out
 * later (flowLayout.ts), with the heights the page measured.
 */
export function views(state: BoardState): Views {
  const stickies = state.stickies ?? [];
  const threads = state.threads ?? new Map<string, ThreadItem>();
  const flows = state.flows ?? new Map<string, FlowData>();
  const frameIds = new Set(state.frames.map((f) => f.id));

  const pins = new Map<string, Pin>();
  for (const c of state.comments ?? []) {
    const p = pins.get(c.target) ?? { count: 0, resolved: !!threads.get(c.target)?.resolved };
    p.count++;
    pins.set(c.target, p);
  }
  const pinOf = (id: string) => pins.get(id) ?? NO_PIN;

  const byId = new Map<string, FileItem | StickyItem>();
  for (const i of [...state.items, ...stickies]) byId.set(i.id, i);
  const missingOf = new Map<string, string[]>();
  for (const e of state.edges) {
    const target = e.to ? byId.get(e.to) : undefined;
    if (target && !(target.kind === 'file' && target.gone)) continue;
    const list = missingOf.get(e.from) ?? [];
    list.push(e.toPath);
    missingOf.set(e.from, list);
  }

  const blocks = new Map<string, BlockData>();
  const parts = new Map<string, PartData>();
  const frames: FrameView[] = [];
  for (const frame of [...state.frames].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))) {
    const data = flows.get(frame.id);
    if (!data) continue;
    const { flow, summary, tickets } = data;
    const columns: ColumnView[] = flow.slices.map((s, index) => ({
      id: s.slice.id,
      frame: frame.id,
      slice: s,
      title: s.slice.title,
      product: inOrder(s.product, state.layout),
      engineering: inOrder(s.engineering, state.layout),
      questions: s.questions,
      index,
    }));
    columns.push({
      id: UNSORTED,
      frame: frame.id,
      slice: null,
      title: 'Unsorted',
      product: inOrder(flow.unsorted.product, state.layout),
      engineering: inOrder(flow.unsorted.engineering, state.layout),
      questions: flow.unsorted.questions,
      index: flow.slices.length,
    });
    const count = columns.reduce((n, c) => n + c.product.length + c.engineering.length, 0);
    const fv: FrameView = { frame, count, flow, summary, tickets, columns };
    frames.push(fv);
    for (const c of columns) {
      for (const side of ['product', 'engineering'] as const) {
        for (const item of c[side]) {
          blocks.set(item.id, {
            item,
            missing: missingOf.get(item.id)?.sort() ?? [],
            pin: pinOf(item.id),
            agentColor: agentColor(item.owner),
            column: c.id,
            side,
          });
        }
      }
    }
    parts.set(barId(frame.id), { kind: 'bar', frame: fv });
    parts.set(briefId(frame.id), { kind: 'brief', frame: fv });
    if (flow.sliceProposal?.pending) parts.set(proposalId(frame.id), { kind: 'slice-proposal', frame: fv });
    for (const c of columns) {
      parts.set(headId(frame.id, c.id), { kind: 'slice-head', frame: fv, column: c });
      if (c.slice || c.questions.length > 0) parts.set(questionsId(frame.id, c.id), { kind: 'questions', frame: fv, column: c });
    }
  }

  // A note whose frame is gone stands on its own.
  const stickyData = new Map<string, StickyData>();
  for (const s of [...stickies].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))) {
    stickyData.set(s.id, { sticky: s.frame && !frameIds.has(s.frame) ? { ...s, frame: null } : s, pin: pinOf(s.id) });
  }

  const drawn = (id: string | null) => !!id && (blocks.has(id) || stickyData.has(id));
  const edges: DrawnEdge[] = [];
  for (const e of state.edges) if (drawn(e.from) && drawn(e.to)) edges.push({ id: e.id, from: e.from, to: e.to!, label: e.label, kind: 'file' });
  for (const e of state.humanEdges ?? []) if (drawn(e.from) && drawn(e.to)) edges.push({ id: e.id, from: e.from, to: e.to, label: e.label, kind: 'human' });

  const hidden = state.items.filter((i) => i.gone).sort((a, b) => a.path.localeCompare(b.path));
  return { frames, blocks, stickies: stickyData, edges, hidden, parts, mode: state.mode ?? 'solo' };
}
