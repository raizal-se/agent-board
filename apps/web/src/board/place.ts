import { STICKY_H, STICKY_W, type Layout } from '@agent-board/model';
import {
  barId,
  briefId,
  cardGuess,
  headId,
  proposalId,
  questionsId,
  stickySize,
  type FrameView,
  type Views,
} from './derive';
import { DEFAULT_H, layoutFrame, placeFrames, type Box, type FramePlace } from './flowLayout';

/** A frame with its place on the board (absolute) and the boxes in it (relative to it). */
export interface PlacedFrame {
  view: FrameView;
  x: number;
  y: number;
  place: FramePlace;
}

export type HeightOf = (id: string) => number | undefined;

/**
 * Where every frame and part goes: each frame laid out with the heights this page measured (a
 * guess for what has not measured itself yet), then the frames side by side in name order.
 */
export function placeBoard(v: Views, layout: ReadonlyMap<string, Layout>, heightOf: HeightOf): PlacedFrame[] {
  const laid = v.frames.map((fv) => {
    const fid = fv.frame.id;
    const extras: Box[] = [];
    for (const { sticky } of v.stickies.values()) {
      if (sticky.frame !== fid) continue;
      const l = layout.get(sticky.id);
      extras.push({ x: l?.x ?? 0, y: l?.y ?? 0, ...stickySize(l) });
    }
    const place = layoutFrame({
      barH: heightOf(barId(fid)) ?? DEFAULT_H.bar,
      briefH: heightOf(briefId(fid)) ?? DEFAULT_H.brief,
      proposalH: v.parts.has(proposalId(fid)) ? (heightOf(proposalId(fid)) ?? DEFAULT_H.proposal) : null,
      columns: fv.columns.map((c) => ({
        id: c.id,
        headH: heightOf(headId(fid, c.id)) ?? DEFAULT_H.head,
        product: c.product.map((f) => ({ id: f.id, h: heightOf(f.id) ?? cardGuess(f) })),
        engineering: c.engineering.map((f) => ({ id: f.id, h: heightOf(f.id) ?? cardGuess(f) })),
        questionsH: v.parts.has(questionsId(fid, c.id)) ? (heightOf(questionsId(fid, c.id)) ?? DEFAULT_H.questions) : 0,
      })),
      extras,
    });
    return { fv, place };
  });
  const at = placeFrames(laid.map((l) => ({ id: l.fv.frame.id, w: l.place.w })));
  return laid.map(({ fv, place }) => ({ view: fv, place, ...at.get(fv.frame.id)! }));
}

/** The frame a scene point is in. */
export function frameAt(frames: readonly PlacedFrame[], p: { x: number; y: number }): PlacedFrame | undefined {
  return frames.find((f) => p.x >= f.x && p.x <= f.x + f.place.w && p.y >= f.y && p.y <= f.y + f.place.h);
}

/** Room between a new note and a frame. */
const NOTE_MARGIN = 40;

/**
 * Where a new note goes for a view centred on `c`: there, on the free canvas. The board lays out
 * the inside of a frame, so a note that would land in one goes just under it instead.
 */
export function noteSpot(frames: readonly PlacedFrame[], c: { x: number; y: number }): { frame: null; x: number; y: number } {
  const at = { x: Math.round(c.x - STICKY_W / 2), y: Math.round(c.y - STICKY_H / 2) };
  const box = { ...at, w: STICKY_W, h: STICKY_H };
  const hit = frames.find((f) => box.x < f.x + f.place.w && box.x + box.w > f.x && box.y < f.y + f.place.h && box.y + box.h > f.y);
  if (!hit) return { frame: null, ...at };
  return { frame: null, x: at.x, y: hit.y + hit.place.h + NOTE_MARGIN };
}
