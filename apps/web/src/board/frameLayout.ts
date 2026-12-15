import { BLOCK_W, FRAME_GAP } from '@agent-board/model';

/**
 * The geometry of a frame. The board lays out the cards in a frame; people do not place them:
 * one column of cards, the product half on top and the engineering half under it, each with its
 * label. Pure: the heights come in (measured or estimated), boxes come out, relative to the frame.
 */

export const PAD = 40;
/** Space between cards. */
export const GAP = 24;
export const COL_PAD = 16;
export const COL_GAP = 24;
export const COL_W = BLOCK_W + 2 * COL_PAD;
/** The label over a half ("PRODUCT"). */
export const HALF_LABEL_H = 36;
/** A half with no cards keeps this much room, so people see where the cards go. */
export const EMPTY_HALF_H = 96;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ColumnInput {
  id: string;
  product: { id: string; h: number }[];
  engineering: { id: string; h: number }[];
}

export interface FrameInput {
  columns: ColumnInput[];
  /** People's notes in the frame (relative to it): the frame grows to hold them. */
  extras?: Box[];
}

export interface ColumnPlace {
  id: string;
  /** The whole column, for its tint. */
  box: Box;
  productLabel: Box;
  engineeringLabel: Box;
  /** Product and engineering cards, by item id. */
  cards: Map<string, Box>;
}

export interface FramePlace {
  w: number;
  h: number;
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

/** The boxes of one frame, relative to its top left corner. The halves line up across the columns. */
export function layoutFrame(input: FrameInput): FramePlace {
  const cols = input.columns;
  const innerW = Math.max(COL_W, cols.length * COL_W + Math.max(0, cols.length - 1) * COL_GAP);
  const colsY = PAD;
  const productRow = Math.max(HALF_LABEL_H + EMPTY_HALF_H, ...cols.map((c) => halfH(c.product)));
  const engRow = Math.max(HALF_LABEL_H + EMPTY_HALF_H, ...cols.map((c) => halfH(c.engineering)));
  const productY = colsY + COL_PAD;
  const engY = productY + productRow + GAP;
  const colH = engY + engRow + COL_PAD - colsY;

  const columns: ColumnPlace[] = cols.map((c, i) => {
    const x = PAD + i * (COL_W + COL_GAP);
    const inner = x + COL_PAD;
    const cards = new Map<string, Box>();
    stack(c.product, inner, productY + HALF_LABEL_H, cards);
    stack(c.engineering, inner, engY + HALF_LABEL_H, cards);
    return {
      id: c.id,
      box: { x, y: colsY, w: COL_W, h: colH },
      productLabel: { x: inner, y: productY, w: BLOCK_W, h: HALF_LABEL_H },
      engineeringLabel: { x: inner, y: engY, w: BLOCK_W, h: HALF_LABEL_H },
      cards,
    };
  });

  let w = innerW + 2 * PAD;
  let h = colsY + colH + PAD;
  for (const e of input.extras ?? []) {
    w = Math.max(w, Math.ceil(e.x + e.w + PAD));
    h = Math.max(h, Math.ceil(e.y + e.h + PAD));
  }
  return { w, h, columns };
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
