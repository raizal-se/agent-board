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
/** Room between two notes. */
const NOTE_GAP = 16;

/**
 * Where a new note goes for a view centred on `c`: there, on the free canvas. The board lays out
 * the inside of a frame, so a note that would land in one goes just under it instead. A note never
 * covers a note that is there (`notes`: their boxes on the board): it goes to the right of it.
 */
export function noteSpot(
  frames: readonly PlacedFrame[],
  c: { x: number; y: number },
  notes: readonly Box[] = [],
): { frame: null; x: number; y: number } {
  const at = { x: Math.round(c.x - STICKY_W / 2), y: Math.round(c.y - STICKY_H / 2) };
  const over = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const frameBoxes = frames.map((f) => ({ x: f.x, y: f.y, w: f.place.w, h: f.place.h }));
  // Each step goes down past a frame or right past a note, so this ends; the limit is a guard.
  for (let i = 0; i < 200; i++) {
    const box = { ...at, w: STICKY_W, h: STICKY_H };
    const frame = frameBoxes.find((f) => over(box, f));
    if (frame) {
      at.y = frame.y + frame.h + NOTE_MARGIN;
      continue;
    }
    const pad = { x: box.x - NOTE_GAP, y: box.y - NOTE_GAP, w: box.w + 2 * NOTE_GAP, h: box.h + 2 * NOTE_GAP };
    const note = notes.find((n) => over(pad, n));
    if (!note) break;
    at.x = note.x + note.w + NOTE_GAP;
  }
  return { frame: null, ...at };
}
