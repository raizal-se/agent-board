import { BLOCK_W, FRAME_GAP } from '@agent-board/model';

/**
 * The geometry of a feature frame in the planning flow (design 16.3). The board lays out
 * everything in a frame; people do not place it:
 *
 *   the session bar, across the top
 *   the brief (and a slices proposal, when there is one), under the bar
 *   one column per slice, in slice order, and Unsorted last. Each column, from top to bottom:
 *   the head (status chip, title, ✓), the product half, the engineering half, the questions.
 *
 * The rows line up across the columns: each row is as tall as its tallest column, so the product
 * halves start at one height and the engineering halves at another. Pure: the heights come in
 * (measured or estimated), boxes come out, relative to the frame.
 */

export const PAD = 40;
/** Space between the parts of a frame (bar, brief row, columns) and between cards. */
export const GAP = 24;
export const COL_PAD = 16;
export const COL_GAP = 24;
export const COL_W = BLOCK_W + 2 * COL_PAD;
/** The label over a half ("PRODUCT"). */
export const HALF_LABEL_H = 36;
/** A half with no cards keeps this much room, so people see where the cards go. */
export const EMPTY_HALF_H = 96;
export const BRIEF_W = 2 * COL_W + COL_GAP;
export const PROPOSAL_W = 2 * COL_W + COL_GAP;
export const BAR_MIN_W = BRIEF_W;

/** Heights until the part has measured itself. */
export const DEFAULT_H = {
  bar: 72,
  brief: 240,
  proposal: 280,
  head: 150,
  questions: 96,
} as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ColumnInput {
  id: string;
  headH: number;
  product: { id: string; h: number }[];
  engineering: { id: string; h: number }[];
  /** 0: the column has no questions part. */
  questionsH: number;
}

export interface FrameInput {
  barH: number;
  briefH: number;
  /** Null: no slices proposal to show. */
  proposalH: number | null;
  columns: ColumnInput[];
  /** People's notes in the frame (relative to it): the frame grows to hold them. */
  extras?: Box[];
}

export interface ColumnPlace {
  id: string;
  /** The whole column, for its tint. */
  box: Box;
  head: Box;
  productLabel: Box;
  engineeringLabel: Box;
  /** Product and engineering cards, by item id. */
  cards: Map<string, Box>;
  questions: Box | null;
}

export interface FramePlace {
  w: number;
  h: number;
  bar: Box;
  brief: Box;
  proposal: Box | null;
  columns: ColumnPlace[];
}

function stack(items: readonly { id: string; h: number }[], x: number, y: number, into: Map<string, Box>): number {
  let at = y;
  for (const c of items) {
    into.set(c.id, { x, y: at, w: BLOCK_W, h: c.h });
    at += c.h + GAP;
  }
  return items.length ? at - GAP - y : 0;
}

const halfH = (items: readonly { h: number }[]) =>
  HALF_LABEL_H + Math.max(EMPTY_HALF_H, items.reduce((s, c) => s + c.h, 0) + GAP * Math.max(0, items.length - 1));

/** The boxes of one frame, relative to its top left corner. */
export function layoutFrame(input: FrameInput): FramePlace {
  const cols = input.columns;
  const colsW = cols.length * COL_W + Math.max(0, cols.length - 1) * COL_GAP;
  const briefRowW = BRIEF_W + (input.proposalH !== null ? COL_GAP + PROPOSAL_W : 0);
  const innerW = Math.max(BAR_MIN_W, colsW, briefRowW);

  const bar: Box = { x: PAD, y: PAD, w: innerW, h: input.barH };
  const briefY = bar.y + bar.h + GAP;
  const brief: Box = { x: PAD, y: briefY, w: BRIEF_W, h: input.briefH };
  const proposal: Box | null = input.proposalH !== null ? { x: PAD + BRIEF_W + COL_GAP, y: briefY, w: PROPOSAL_W, h: input.proposalH } : null;
  const colsY = briefY + Math.max(brief.h, proposal?.h ?? 0) + GAP;

  // One height per row, across all the columns.
  const headRow = Math.max(0, ...cols.map((c) => c.headH));
  const productRow = Math.max(HALF_LABEL_H + EMPTY_HALF_H, ...cols.map((c) => halfH(c.product)));
  const engRow = Math.max(HALF_LABEL_H + EMPTY_HALF_H, ...cols.map((c) => halfH(c.engineering)));
  const qRow = Math.max(0, ...cols.map((c) => c.questionsH));
  const productY = colsY + COL_PAD + headRow + GAP;
  const engY = productY + productRow + GAP;
  const qY = engY + engRow + GAP;
  const colH = qY - colsY + (qRow > 0 ? qRow + COL_PAD : COL_PAD - GAP);

  const columns: ColumnPlace[] = cols.map((c, i) => {
    const x = PAD + i * (COL_W + COL_GAP);
    const inner = x + COL_PAD;
    const cards = new Map<string, Box>();
    stack(c.product, inner, productY + HALF_LABEL_H, cards);
    stack(c.engineering, inner, engY + HALF_LABEL_H, cards);
    return {
      id: c.id,
      box: { x, y: colsY, w: COL_W, h: colH },
      head: { x: inner, y: colsY + COL_PAD, w: BLOCK_W, h: c.headH },
      productLabel: { x: inner, y: productY, w: BLOCK_W, h: HALF_LABEL_H },
      engineeringLabel: { x: inner, y: engY, w: BLOCK_W, h: HALF_LABEL_H },
      cards,
      questions: c.questionsH > 0 ? { x: inner, y: qY, w: BLOCK_W, h: c.questionsH } : null,
    };
  });

  let w = innerW + 2 * PAD;
  let h = colsY + colH + PAD;
  for (const e of input.extras ?? []) {
    w = Math.max(w, Math.ceil(e.x + e.w + PAD));
    h = Math.max(h, Math.ceil(e.y + e.h + PAD));
  }
  return { w, h, bar, brief, proposal, columns };
}

/** Frames side by side, left to right in the order given, `FRAME_GAP` apart. */
export function placeFrames(sizes: readonly { id: string; w: number }[]): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  let x = 0;
  for (const s of sizes) {
    out.set(s.id, { x, y: 0 });
    x += s.w + FRAME_GAP;
  }
  return out;
}

/**
 * The column a card dropped at `centerX` (frame-relative) is over: the index of the nearest column.
 * Used to reorder slices by a drag of the column head.
 */
export function columnAt(centerX: number, count: number): number {
  if (count <= 0) return 0;
  const i = Math.round((centerX - PAD - COL_W / 2) / (COL_W + COL_GAP));
  return Math.max(0, Math.min(count - 1, i));
}

/**
 * The new order of a half after a person dropped one card in it: the cards by the y of their
 * centre, the dropped card at its drop point, the others where they are drawn.
 */
export function dropOrder(cards: readonly { id: string; centerY: number }[]): string[] {
  return [...cards].sort((a, b) => a.centerY - b.centerY || a.id.localeCompare(b.id)).map((c) => c.id);
}

/** Moves `id` to index `to` in `ids`. */
export function moveTo<T>(ids: readonly T[], id: T, to: number): T[] {
  const rest = ids.filter((x) => x !== id);
  const i = Math.max(0, Math.min(rest.length, to));
  return [...rest.slice(0, i), id, ...rest.slice(i)];
}
