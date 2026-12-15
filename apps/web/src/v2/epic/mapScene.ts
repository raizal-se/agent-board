import type { v2 } from '@agent-board/model';
import {
  arrangeTaskMap,
  MAP_COL_GAP,
  MAP_COL_SPACE,
  MAP_ORIGIN_X,
  MAP_ORIGIN_Y,
  MAP_ROW_SPACE,
  type EdgeWaypoint,
  type MapLayoutResult,
  type Point,
} from './mapLayout';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

export { arrangeTaskMap, MAP_COL_GAP, MAP_COL_SPACE, MAP_ORIGIN_X, MAP_ORIGIN_Y, MAP_ROW_SPACE };
export type { EdgeWaypoint, MapLayoutResult, Point };

/** Width and estimated height of an inline suggested-link Confirm / No box. */
export const SUGGESTION_W = 188;
export const SUGGESTION_H = 74;
/** Diameter of the compact "?" dot shown on a dashed edge when a full box does not fit. */
export const SUGGESTION_DOT = 24;
/** Minimum empty space kept between a suggestion box and any card or other suggestion box. */
const SUGGESTION_CLEARANCE = 8;

export interface MapArrow {
  id: string;
  state: v2.Link['state'];
  /** SVG path leaving the right side of the source card and entering the left side of the target. */
  d: string;
  /** Sampled points along the path from start to end (used to anchor suggestion boxes / dots). */
  points: Point[];
}

export interface MapSuggestion {
  link: v2.Link;
  /** 'box' when the Confirm / No box fits in empty space; 'dot' when space is tight. */
  mode: 'box' | 'dot';
  x: number;
  y: number;
  width: number;
  height: number;
  /** Point on the dashed edge that this suggestion belongs to. */
  anchorX: number;
  anchorY: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectsOverlap(a: Rect, b: Rect, pad = 0): boolean {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

function sampleCubic(p0: Point, p1: Point, p2: Point, p3: Point, steps: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0.x +
      3 * mt * mt * t * p1.x +
      3 * mt * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      mt * mt * mt * p0.y +
      3 * mt * mt * t * p1.y +
      3 * mt * t * t * p2.y +
      t * t * t * p3.y;
    pts.push({ x, y });
  }
  return pts;
}

function sampleLine(p0: Point, p1: Point, steps: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t });
  }
  return pts;
}

/**
 * Where each task card sits. Tasks without a saved place (`state.layout`) use the layered
 * Sugiyama layout; a place a person saved by moving a card or clicking Arrange always wins.
 */
export function layoutTaskMap(
  state: v2.EpicState,
  heights: Record<string, number> = {},
  arranged?: MapLayoutResult,
): Record<string, Point> {
  const base = arranged ?? arrangeTaskMap(state, heights);
  const places: Record<string, Point> = {};
  for (const t of state.tasks) {
    const saved = state.layout[t.id];
    places[t.id] = saved ? { x: saved.x, y: saved.y } : (base.places[t.id] ?? { x: MAP_ORIGIN_X, y: MAP_ORIGIN_Y });
  }
  return places;
}

/** Spreads the ends of several arrows along one side of a card, staying inside the card height. */
function spread(index: number, count: number, cardHeight: number): number {
  if (count <= 1) return 0;
  const maxSpan = Math.max(0, cardHeight - 36);
  const step = Math.min(18, maxSpan / (count - 1));
  return (index - (count - 1) / 2) * step;
}

/** True when a horizontal segment across a column stays clear of all card rectangles. */
function segmentClearOfCards(x1: number, x2: number, y: number, cardRects: Rect[]): boolean {
  const seg: Rect = { x: Math.min(x1, x2), y: y - 4, w: Math.abs(x2 - x1), h: 8 };
  return !cardRects.some((r) => rectsOverlap(seg, r, 2));
}

/**
 * The arrows between cards. Every confirmed link looks the same (no longest-path line: brief
 * section 14, decision 10); a suggested link is dashed. Multi-column edges route through the
 * row gaps computed by the layered layout so arrows do not pass behind cards.
 */
export function buildMapArrows(
  state: v2.EpicState,
  places: Record<string, Point>,
  heights: Record<string, number> = {},
  layout?: MapLayoutResult,
): MapArrow[] {
  const h = (id: string) => heights[id] ?? TASK_CARD_H;
  const links = state.links.filter((l) => l.from !== l.to && places[l.from] && places[l.to]);

  const cardRects: Rect[] = Object.entries(places).map(([id, p]) => ({
    x: p.x,
    y: p.y,
    w: TASK_CARD_W,
    h: h(id),
  }));

  const activeWaypoints = new Map<string, EdgeWaypoint[]>();
  if (layout) {
    for (const l of links) {
      const wps = layout.waypoints[l.id];
      if (!wps || wps.length === 0) continue;
      const a = places[l.from]!;
      const b = places[l.to]!;
      const la = layout.places[l.from];
      const lb = layout.places[l.to];
      if (!la || !lb) continue;
      // Only use the layout's dummy waypoints if endpoints haven't been dragged away from their columns
      // and the horizontal channels are clear of any manually dragged cards.
      if (Math.abs(a.x - la.x) > 24 || Math.abs(b.x - lb.x) > 24) continue;
      const allClear = wps.every((wp) =>
        segmentClearOfCards(wp.colX - 10, wp.colX + TASK_CARD_W + 10, wp.y, cardRects),
      );
      if (allClear) activeWaypoints.set(l.id, wps);
    }
  }

  const outgoing = new Map<string, v2.Link[]>();
  const incoming = new Map<string, v2.Link[]>();
  for (const l of links) {
    outgoing.set(l.from, [...(outgoing.get(l.from) ?? []), l]);
    incoming.set(l.to, [...(incoming.get(l.to) ?? []), l]);
  }

  const firstTargetY = (l: v2.Link) => {
    const wps = activeWaypoints.get(l.id);
    if (wps && wps.length > 0) return wps[0]!.y;
    return places[l.to]!.y + h(l.to) / 2;
  };
  const lastSourceY = (l: v2.Link) => {
    const wps = activeWaypoints.get(l.id);
    if (wps && wps.length > 0) return wps[wps.length - 1]!.y;
    return places[l.from]!.y + h(l.from) / 2;
  };

  // Order each side's ports top to bottom by the first/last target y so ports do not cross.
  for (const list of outgoing.values()) list.sort((a, b) => firstTargetY(a) - firstTargetY(b));
  for (const list of incoming.values()) list.sort((a, b) => lastSourceY(a) - lastSourceY(b));

  return links.map((link) => {
    const a = places[link.from]!;
    const b = places[link.to]!;
    const ha = h(link.from);
    const hb = h(link.to);
    const sameColumn = Math.abs(a.x - b.x) < TASK_CARD_W / 2;

    if (sameColumn) {
      const x = a.x + TASK_CARD_W / 2;
      const down = b.y > a.y;
      const y1 = down ? a.y + ha : a.y;
      const y2 = down ? b.y - 2 : b.y + hb + 2;
      const p0 = { x, y: y1 };
      const p1 = { x: b.x + TASK_CARD_W / 2, y: y2 };
      return {
        id: link.id,
        state: link.state,
        d: `M${p0.x} ${p0.y} L ${p1.x} ${p1.y}`,
        points: sampleLine(p0, p1, 8),
      };
    }

    const outs = outgoing.get(link.from)!;
    const ins = incoming.get(link.to)!;
    const y1 = Math.round(a.y + ha / 2 + spread(outs.indexOf(link), outs.length, ha));
    const y2 = Math.round(b.y + hb / 2 + spread(ins.indexOf(link), ins.length, hb));
    const rightward = b.x >= a.x + TASK_CARD_W;

    if (!rightward) {
      // Reversed / cycle-broken edge (or manually dragged left): leave right side of `a`,
      // loop cleanly below the lower card, and enter the left side of `b`.
      const x1 = a.x + TASK_CARD_W;
      const x2 = b.x - 2;
      const loopY = Math.max(a.y + ha, b.y + hb) + 28;
      const p0 = { x: x1, y: y1 };
      const p1 = { x: x1 + 36, y: y1 };
      const p2 = { x: x1 + 36, y: loopY };
      const midA = { x: x1, y: loopY };
      const midB = { x: x2, y: loopY };
      const p3 = { x: x2 - 36, y: loopY };
      const p4 = { x: x2 - 36, y: y2 };
      const p5 = { x: x2, y: y2 };
      const d = `M${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${midA.x} ${midA.y} L ${midB.x} ${midB.y} C ${p3.x} ${p3.y}, ${p4.x} ${p4.y}, ${p5.x} ${p5.y}`;
      const points = [
        ...sampleCubic(p0, p1, p2, midA, 4),
        ...sampleLine(midA, midB, 6).slice(1),
        ...sampleCubic(midB, p3, p4, p5, 4).slice(1),
      ];
      return { id: link.id, state: link.state, d, points };
    }

    const x1 = a.x + TASK_CARD_W;
    const x2 = b.x - 2;
    const wps = activeWaypoints.get(link.id);

    if (wps && wps.length > 0) {
      const parts: string[] = [`M${x1} ${y1}`];
      const points: Point[] = [];
      let prev: Point = { x: x1, y: y1 };

      for (const wp of wps) {
        const entry: Point = { x: wp.colX - 14, y: wp.y };
        const exit: Point = { x: wp.colX + TASK_CARD_W + 14, y: wp.y };
        const bend = Math.max(16, (entry.x - prev.x) * 0.45);
        const c1 = { x: prev.x + bend, y: prev.y };
        const c2 = { x: entry.x - bend, y: entry.y };
        parts.push(`C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${entry.x} ${entry.y}`);
        parts.push(`L ${exit.x} ${exit.y}`);
        const segPts = sampleCubic(prev, c1, c2, entry, 4);
        points.push(...(points.length === 0 ? segPts : segPts.slice(1)));
        points.push(...sampleLine(entry, exit, 4).slice(1));
        prev = exit;
      }

      const end: Point = { x: x2, y: y2 };
      const bend = Math.max(16, (end.x - prev.x) * 0.45);
      const c1 = { x: prev.x + bend, y: prev.y };
      const c2 = { x: end.x - bend, y: end.y };
      parts.push(`C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`);
      points.push(...sampleCubic(prev, c1, c2, end, 4).slice(1));

      return { id: link.id, state: link.state, d: parts.join(' '), points };
    }

    const bend = Math.max(20, Math.abs(x2 - x1) / 2.5);
    const p0 = { x: x1, y: y1 };
    const c1 = { x: x1 + bend, y: y1 };
    const c2 = { x: x2 - bend, y: y2 };
    const p3 = { x: x2, y: y2 };
    return {
      id: link.id,
      state: link.state,
      d: `M${x1} ${y1} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${x2} ${y2}`,
      points: sampleCubic(p0, c1, c2, p3, 10),
    };
  });
}

function pointAtFraction(points: Point[], t: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0]!;
  const idx = Math.max(0, Math.min(points.length - 1, Math.round(t * (points.length - 1))));
  return points[idx]!;
}

/**
 * Places each suggested-link Confirm / No box in empty space on or near its own dashed edge,
 * never overlapping a card or another box. When there is no room without overlapping, places a
 * compact "?" dot on the dashed edge that opens the box on click.
 */
export function placeSuggestions(
  state: v2.EpicState,
  places: Record<string, Point>,
  heights: Record<string, number> = {},
  arrows?: MapArrow[],
): MapSuggestion[] {
  const proposed = state.links.filter((l) => l.state === 'proposed' && places[l.from] && places[l.to]);
  if (proposed.length === 0) return [];

  const arrowList = arrows ?? buildMapArrows(state, places, heights);
  const arrowById = new Map(arrowList.map((a) => [a.id, a]));

  const cardRects: Rect[] = Object.entries(places).map(([id, p]) => ({
    x: p.x,
    y: p.y,
    w: TASK_CARD_W,
    h: heights[id] ?? TASK_CARD_H,
  }));
  const placedBoxes: Rect[] = [];
  const placedDots: Rect[] = [];

  const boxFits = (r: Rect) =>
    r.x >= 4 &&
    r.y >= 4 &&
    !cardRects.some((c) => rectsOverlap(r, c, SUGGESTION_CLEARANCE)) &&
    !placedBoxes.some((b) => rectsOverlap(r, b, SUGGESTION_CLEARANCE)) &&
    !placedDots.some((d) => rectsOverlap(r, d, 4));

  const dotFits = (r: Rect) =>
    r.x >= 2 &&
    r.y >= 2 &&
    !cardRects.some((c) => rectsOverlap(r, c, 2)) &&
    !placedBoxes.some((b) => rectsOverlap(r, b, 4)) &&
    !placedDots.some((d) => rectsOverlap(r, d, 4));

  const out: MapSuggestion[] = [];
  const boxFractions = [0.5, 0.4, 0.6, 0.3, 0.7];
  const dotFractions = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];

  for (const link of proposed) {
    const arrow = arrowById.get(link.id);
    const from = places[link.from]!;
    const to = places[link.to]!;
    const fallbackPts: Point[] = [
      {
        x: (from.x + TASK_CARD_W + to.x) / 2,
        y: (from.y + (heights[link.from] ?? TASK_CARD_H) / 2 + to.y + (heights[link.to] ?? TASK_CARD_H) / 2) / 2,
      },
    ];
    const pts = arrow && arrow.points.length > 0 ? arrow.points : fallbackPts;
    const mid = pointAtFraction(pts, 0.5);

    const candidates: { rect: Rect; dist: number }[] = [];
    for (const f of boxFractions) {
      const p = pointAtFraction(pts, f);
      const offsets: Point[] = [
        { x: p.x - SUGGESTION_W / 2, y: p.y - SUGGESTION_H / 2 },
        { x: p.x - SUGGESTION_W / 2, y: p.y + 10 },
        { x: p.x - SUGGESTION_W / 2, y: p.y - SUGGESTION_H - 10 },
        { x: p.x - SUGGESTION_W / 2 + 28, y: p.y + 10 },
        { x: p.x - SUGGESTION_W / 2 - 28, y: p.y + 10 },
        { x: p.x - SUGGESTION_W / 2 + 28, y: p.y - SUGGESTION_H - 10 },
        { x: p.x - SUGGESTION_W / 2 - 28, y: p.y - SUGGESTION_H - 10 },
        { x: p.x - SUGGESTION_W / 2, y: p.y + 32 },
        { x: p.x - SUGGESTION_W / 2, y: p.y - SUGGESTION_H - 32 },
      ];
      for (const o of offsets) {
        const rect: Rect = { x: Math.round(o.x), y: Math.round(o.y), w: SUGGESTION_W, h: SUGGESTION_H };
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        candidates.push({ rect, dist: Math.hypot(cx - mid.x, cy - mid.y) });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);

    const chosen = candidates.find((c) => boxFits(c.rect));
    if (chosen) {
      placedBoxes.push(chosen.rect);
      out.push({
        link,
        mode: 'box',
        x: chosen.rect.x,
        y: chosen.rect.y,
        width: SUGGESTION_W,
        height: SUGGESTION_H,
        anchorX: Math.round(mid.x),
        anchorY: Math.round(mid.y),
      });
      continue;
    }

    // No room for a full box: place a compact "?" dot on the dashed edge.
    let dotRect: Rect | null = null;
    let dotAnchor = mid;
    for (const f of dotFractions) {
      const p = pointAtFraction(pts, f);
      const r: Rect = {
        x: Math.round(p.x - SUGGESTION_DOT / 2),
        y: Math.round(p.y - SUGGESTION_DOT / 2),
        w: SUGGESTION_DOT,
        h: SUGGESTION_DOT,
      };
      if (dotFits(r)) {
        dotRect = r;
        dotAnchor = p;
        break;
      }
    }
    if (!dotRect) {
      // Last-resort small vertical nudge around the midpoint so dots never stack directly on each other.
      for (let step = 1; step <= 12; step++) {
        for (const dir of [1, -1]) {
          const r: Rect = {
            x: Math.round(mid.x - SUGGESTION_DOT / 2),
            y: Math.round(mid.y - SUGGESTION_DOT / 2 + dir * step * (SUGGESTION_DOT + 4)),
            w: SUGGESTION_DOT,
            h: SUGGESTION_DOT,
          };
          if (dotFits(r)) {
            dotRect = r;
            break;
          }
        }
        if (dotRect) break;
      }
    }
    const finalDot: Rect = dotRect ?? {
      x: Math.max(2, Math.round(mid.x - SUGGESTION_DOT / 2)),
      y: Math.max(2, Math.round(mid.y - SUGGESTION_DOT / 2)),
      w: SUGGESTION_DOT,
      h: SUGGESTION_DOT,
    };
    placedDots.push(finalDot);
    out.push({
      link,
      mode: 'dot',
      x: finalDot.x,
      y: finalDot.y,
      width: SUGGESTION_DOT,
      height: SUGGESTION_DOT,
      anchorX: Math.round(dotAnchor.x),
      anchorY: Math.round(dotAnchor.y),
    });
  }

  return out;
}

/** The size the map's content needs, for fitting it into the panel. */
export function mapExtent(
  places: Record<string, Point>,
  suggestions: MapSuggestion[],
  heights: Record<string, number> = {},
  arrows: MapArrow[] = [],
): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const [id, p] of Object.entries(places)) {
    width = Math.max(width, p.x + TASK_CARD_W);
    height = Math.max(height, p.y + (heights[id] ?? TASK_CARD_H));
  }
  for (const s of suggestions) {
    width = Math.max(width, s.x + s.width);
    height = Math.max(height, s.y + s.height);
  }
  for (const a of arrows) {
    for (const p of a.points) {
      width = Math.max(width, p.x + 8);
      height = Math.max(height, p.y + 8);
    }
  }
  return { width: Math.ceil(width + MAP_ORIGIN_X), height: Math.ceil(height + MAP_ORIGIN_Y) };
}
