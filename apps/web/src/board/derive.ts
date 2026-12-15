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
  type HumanEdge,
  type Layout,
  type Side,
  type StickyItem,
  type ThreadItem,
} from '@agent-board/model';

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
  /** 'peer' once two people are on the board. */
  mode?: 'solo' | 'peer';
}

/** The comment pin of an item: how many comments, and whether its thread is resolved. */
export interface Pin {
  count: number;
  resolved: boolean;
}

/** The id of the one column of cards in a frame. */
export const FILES = '~files';

export type BlockData = {
  item: FileItem;
  missing: string[];
  pin: Pin;
  /** The agent's colour: one per owner. */
  agentColor: string;
  /** The column it is in (FILES). */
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

/** The column of cards in a frame: the product half and the engineering half. */
export interface ColumnView {
  id: string;
  frame: string;
  product: FileItem[];
  engineering: FileItem[];
}

export interface FrameView {
  frame: Frame;
  /** Visible file blocks in it. */
  count: number;
  columns: ColumnView[];
}

export interface Views {
  frames: FrameView[];
  /** File blocks on the board, by item id (not gone, in a known frame, not a proposal file). */
  blocks: Map<string, BlockData>;
  stickies: Map<string, StickyData>;
  /** Edges with both ends on the board. */
  edges: DrawnEdge[];
  /** Blocks of deleted files, for the "hidden blocks" list. */
  hidden: FileItem[];
  mode: 'solo' | 'peer';
}

// Element ids of the frame's own shapes. A frame id has no "~" in it.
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

/** The cards of a half in their order: by path. */
export function inOrder(files: readonly FileItem[]): FileItem[] {
  return [...files].sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * What the board shows, from the doc: per frame its column of cards, the data each card and note
 * draws, and the edges whose two ends are on the board. Where things go is worked out later
 * (frameLayout.ts), with the heights the page measured.
 */
export function views(state: BoardState): Views {
  const stickies = state.stickies ?? [];
  const threads = state.threads ?? new Map<string, ThreadItem>();
  const devices = state.devices ?? new Map<string, Device>();
  // The half a card goes in: the side of the person whose CLI watches it.
  const sideOf = (f: FileItem): Side => (devices.get(f.owner)?.side === 'engineering' ? 'engineering' : 'product');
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
  const frames: FrameView[] = [];
  for (const frame of [...state.frames].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))) {
    const files = state.items.filter((f) => f.frame === frame.id && !f.gone);
    const column: ColumnView = {
      id: FILES,
      frame: frame.id,
      product: inOrder(files.filter((f) => sideOf(f) === 'product')),
      engineering: inOrder(files.filter((f) => sideOf(f) === 'engineering')),
    };
    frames.push({ frame, count: files.length, columns: [column] });
    for (const side of ['product', 'engineering'] as const) {
      for (const item of column[side]) {
        blocks.set(item.id, {
          item,
          missing: missingOf.get(item.id)?.sort() ?? [],
          pin: pinOf(item.id),
          agentColor: agentColor(item.owner),
          column: column.id,
          side,
        });
      }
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
  return { frames, blocks, stickies: stickyData, edges, hidden, mode: state.mode ?? 'solo' };
}
