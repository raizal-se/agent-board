import { v2 } from '@agent-board/model';
import {
  arrangeTaskMap,
  groupBoxes,
  makeRoomForResizedCard,
  MAP_COL_GAP,
  MAP_COL_SPACE,
  MAP_ORIGIN_X,
  MAP_ORIGIN_Y,
  MAP_ROW_SPACE,
  MAP_SUGG_COL_SPACE,
  taskCardWidth,
  type EdgeWaypoint,
  type GroupBox,
  type MakeRoomOptions,
  type MapLayoutResult,
  type Point,
} from './mapLayout';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

export {
  arrangeTaskMap,
  groupBoxes,
  makeRoomForResizedCard,
  MAP_COL_GAP,
  MAP_COL_SPACE,
  MAP_ORIGIN_X,
  MAP_ORIGIN_Y,
  MAP_ROW_SPACE,
  MAP_SUGG_COL_SPACE,
  taskCardWidth,
};
export type { EdgeWaypoint, GroupBox, MakeRoomOptions, MapLayoutResult, Point };

/** Width and estimated height of an inline suggested-link Confirm / No box (sized for 3-line titles). */
export const SUGGESTION_W = 176;
export const SUGGESTION_H = 86;
/** Diameter of the compact "?" dot shown on a dashed edge when a full box does not fit. */
export const SUGGESTION_DOT = 24;
/** Minimum empty space kept between a suggestion box and any card or other suggestion box. */
const SUGGESTION_CLEARANCE = 8;
/** Minimum empty space kept between a suggestion box and any arrow line that is not its own. */
const ARROW_CLEARANCE = 8;
/** Horizontal spacing between adjacent vertical tracks in a column gutter. */
const GUTTER_LANE_STEP = 14;

export interface MapArrow {
  id: string;
  state: v2.Link['state'];
  /** The source task (the one that must be done first). */
  from: string;
  /** Line, arrowhead and suggestion colour: the source task's colour (`v2.taskColorOf`). */
  color: string;
  /** SVG path leaving the right side of the source card and entering the left side of the target. */
  d: string;
  /** Polyline vertices / sampled points along the path from start to end. */
  points: Point[];
  /** First horizontal segment in the gutter leaving the source card, if the edge routes through a gutter. */
  firstHoriz?: { x1: number; x2: number; y: number };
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

export interface Rect {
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

/** Liang-Barsky segment vs axis-aligned rectangle intersection test. */
export function segmentIntersectsRect(p0: Point, p1: Point, rect: Rect, pad = 0): boolean {
  const minX = rect.x - pad;
  const maxX = rect.x + rect.w + pad;
  const minY = rect.y - pad;
  const maxY = rect.y + rect.h + pad;

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  let t0 = 0;
  let t1 = 1;

  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (
    clip(-dx, p0.x - minX) &&
    clip(dx, maxX - p0.x) &&
    clip(-dy, p0.y - minY) &&
    clip(dy, maxY - p0.y)
  ) {
    return t0 <= t1;
  }
  return false;
}

/** True when any segment of `points` intersects `rect` (expanded by `pad`). */
export function polylineIntersectsRect(points: Point[], rect: Rect, pad = 0): boolean {
  if (points.length === 0) return false;
  if (points.length === 1) {
    const p = points[0]!;
    return (
      p.x >= rect.x - pad &&
      p.x <= rect.x + rect.w + pad &&
      p.y >= rect.y - pad &&
      p.y <= rect.y + rect.h + pad
    );
  }
  for (let i = 0; i < points.length - 1; i++) {
    if (segmentIntersectsRect(points[i]!, points[i + 1]!, rect, pad)) return true;
  }
  return false;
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
  widths: Record<string, number> = {},
): Record<string, Point> {
  const base = arranged ?? arrangeTaskMap(state, heights, widths);
  const places: Record<string, Point> = {};
  for (const t of state.tasks) {
    const saved = state.layout[t.id];
    places[t.id] = saved ? { x: saved.x, y: saved.y } : (base.places[t.id] ?? { x: MAP_ORIGIN_X, y: MAP_ORIGIN_Y });
  }
  return places;
}

/** Spreads ports evenly down one side of a card, staying inside the card height. */
function spread(index: number, count: number, cardHeight: number): number {
  if (count <= 1) return 0;
  const maxSpan = Math.max(0, cardHeight - 56);
  const step = Math.min(44, maxSpan / (count - 1));
  return (index - (count - 1) / 2) * step;
}

/** True when a horizontal segment across a column stays clear of all card rectangles. */
function segmentClearOfCards(x1: number, x2: number, y: number, cardRects: Rect[]): boolean {
  const seg: Rect = { x: Math.min(x1, x2), y: y - 4, w: Math.abs(x2 - x1), h: 8 };
  return !cardRects.some((r) => rectsOverlap(seg, r, 2));
}

interface GutterHop {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Assigns a dedicated vertical track x to every non-horizontal hop in each gutter so lanes
 * never overlap or cross. Downward hops are ordered right-to-left by ascending y1; upward
 * hops are ordered right-to-left by descending y1. Tracks sit on the right side of wide
 * gutters so the left side remains an unobstructed horizontal zone for suggestion boxes.
 */
function assignGutterLanes(hops: GutterHop[]): Map<string, number> {
  const byGutter = new Map<string, GutterHop[]>();
  for (const hop of hops) {
    if (Math.abs(hop.y2 - hop.y1) <= 2) continue;
    // Group by the target column's left edge so wider source cards in the same column still share
    // one gutter and lanes stay strictly right of the widest source card.
    const gKey = `${Math.round(hop.x2 / 16)}`;
    let list = byGutter.get(gKey);
    if (!list) {
      list = [];
      byGutter.set(gKey, list);
    }
    list.push(hop);
  }

  const lanes = new Map<string, number>();
  for (const group of byGutter.values()) {
    const x1 = Math.max(...group.map((h) => h.x1));
    const x2 = Math.min(...group.map((h) => h.x2));
    const width = x2 - x1;

    const down = group.filter((h) => h.y2 > h.y1).sort((a, b) => a.y1 - b.y1 || a.y2 - b.y2);
    const up = group.filter((h) => h.y2 < h.y1).sort((a, b) => b.y1 - a.y1 || b.y2 - a.y2);
    const ordered = [...down, ...up];

    const rightMargin = Math.min(16, Math.max(8, width * 0.15));
    const xRight = x2 - rightMargin;
    const leftReserve = width >= SUGGESTION_W + 34 ? SUGGESTION_W + 20 : Math.min(18, width * 0.2);
    const availableBand = Math.max(0, xRight - (x1 + leftReserve));
    const step = ordered.length > 1 ? Math.min(GUTTER_LANE_STEP, availableBand / (ordered.length - 1)) : 0;

    ordered.forEach((hop, idx) => {
      lanes.set(hop.key, Math.round(xRight - idx * step));
    });
  }
  return lanes;
}

/** Builds an orthogonal rounded-corner SVG fragment and polyline points for one gutter hop. */
function buildOrthogonalHop(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  laneX: number | undefined,
  includeMove: boolean,
): { svg: string; points: Point[]; horizEndX: number } {
  const prefix = includeMove ? `M${x1} ${y1} ` : '';
  if (laneX === undefined || Math.abs(y2 - y1) <= 2 || x2 - x1 < 12) {
    return {
      svg: `${prefix}L ${x2} ${y2}`,
      points: sampleLine({ x: x1, y: y1 }, { x: x2, y: y2 }, 6),
      horizEndX: x2,
    };
  }
  const dy = y2 - y1;
  const dir = dy > 0 ? 1 : -1;
  const r = Math.min(10, Math.abs(dy) / 2, Math.max(0, laneX - x1 - 2), Math.max(0, x2 - laneX - 2));
  const svg =
    r >= 2
      ? `${prefix}L ${laneX - r} ${y1} Q ${laneX} ${y1}, ${laneX} ${y1 + dir * r} L ${laneX} ${y2 - dir * r} Q ${laneX} ${y2}, ${laneX + r} ${y2} L ${x2} ${y2}`
      : `${prefix}L ${laneX} ${y1} L ${laneX} ${y2} L ${x2} ${y2}`;
  const points: Point[] = [
    ...sampleLine({ x: x1, y: y1 }, { x: laneX, y: y1 }, 4),
    ...sampleLine({ x: laneX, y: y1 }, { x: laneX, y: y2 }, 4).slice(1),
    ...sampleLine({ x: laneX, y: y2 }, { x: x2, y: y2 }, 2).slice(1),
  ];
  return { svg, points, horizEndX: laneX };
}

/**
 * The arrows between cards. Every confirmed link looks the same (no longest-path line: brief
 * section 14, decision 10); a suggested link is dashed. Rightward edges route orthogonally with
 * dedicated gutter lanes so fan-ins never tangle, and multi-column edges pass through row gaps.
 */
export function buildMapArrows(
  state: v2.EpicState,
  places: Record<string, Point>,
  heights: Record<string, number> = {},
  layout?: MapLayoutResult,
  widths: Record<string, number> = {},
): MapArrow[] {
  const h = (id: string) => heights[id] ?? TASK_CARD_H;
  const w = (id: string) => taskCardWidth(state, id, widths);
  const links = state.links.filter((l) => l.from !== l.to && places[l.from] && places[l.to]);

  const cardRects: Rect[] = Object.entries(places).map(([id, p]) => ({
    x: p.x,
    y: p.y,
    w: w(id),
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
      if (Math.abs(a.x - la.x) > 24 || Math.abs(b.x - lb.x) > 24) continue;
      const allClear = wps.every((wp) =>
        segmentClearOfCards(wp.colX - 10, wp.colX + wp.colW + 10, wp.y, cardRects),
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

  // Order each side's ports top to bottom by source/target y so ports do not cross.
  for (const list of outgoing.values()) list.sort((a, b) => firstTargetY(a) - firstTargetY(b));
  for (const list of incoming.values()) list.sort((a, b) => lastSourceY(a) - lastSourceY(b));

  // Pre-collect all rightward gutter hops across every link so every edge gets its own track.
  const gutterHops: GutterHop[] = [];
  const portY = new Map<string, { y1: number; y2: number }>();

  for (const link of links) {
    const a = places[link.from]!;
    const b = places[link.to]!;
    const wa = w(link.from);
    const wb = w(link.to);
    const ha = h(link.from);
    const hb = h(link.to);
    const sameColumn = Math.abs(a.x - b.x) < Math.min(wa, wb) / 2;
    if (sameColumn) continue;

    const outs = outgoing.get(link.from)!;
    const ins = incoming.get(link.to)!;
    const y1 = Math.round(a.y + ha / 2 + spread(outs.indexOf(link), outs.length, ha));
    const y2 = Math.round(b.y + hb / 2 + spread(ins.indexOf(link), ins.length, hb));
    portY.set(link.id, { y1, y2 });

    if (b.x < a.x + wa) continue;

    const x1 = a.x + wa;
    const x2 = b.x - 2;
    const wps = activeWaypoints.get(link.id);
    if (wps && wps.length > 0) {
      let px = x1;
      let py = y1;
      wps.forEach((wp, idx) => {
        gutterHops.push({ key: `${link.id}:wp:${idx}`, x1: px, y1: py, x2: wp.colX, y2: wp.y });
        px = wp.colX + wp.colW;
        py = wp.y;
      });
      gutterHops.push({ key: `${link.id}:end`, x1: px, y1: py, x2, y2 });
    } else {
      gutterHops.push({ key: `${link.id}:direct`, x1, y1, x2, y2 });
    }
  }

  const lanes = assignGutterLanes(gutterHops);
  const taskById = new Map(state.tasks.map((t) => [t.id, t]));
  const colorOf = (id: string) => {
    const t = taskById.get(id);
    return t ? v2.taskColorOf(t) : v2.fallbackTaskColor(id);
  };

  return links.map((link): MapArrow => ({ ...route(link), from: link.from, color: colorOf(link.from) }));

  function route(link: v2.Link): Omit<MapArrow, 'from' | 'color'> {
    const a = places[link.from]!;
    const b = places[link.to]!;
    const wa = w(link.from);
    const wb = w(link.to);
    const ha = h(link.from);
    const hb = h(link.to);
    const sameColumn = Math.abs(a.x - b.x) < Math.min(wa, wb) / 2;

    if (sameColumn) {
      const x = a.x + wa / 2;
      const down = b.y > a.y;
      const y1 = down ? a.y + ha : a.y;
      const y2 = down ? b.y - 2 : b.y + hb + 2;
      const p0 = { x, y: y1 };
      const p1 = { x: b.x + wb / 2, y: y2 };
      return {
        id: link.id,
        state: link.state,
        d: `M${p0.x} ${p0.y} L ${p1.x} ${p1.y}`,
        points: sampleLine(p0, p1, 8),
      };
    }

    const { y1, y2 } = portY.get(link.id)!;
    const rightward = b.x >= a.x + wa;

    if (!rightward) {
      // Reversed / cycle-broken edge: leave right side of `a`, loop below the lower card, enter left of `b`.
      const x1 = a.x + wa;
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

    const x1 = a.x + wa;
    const x2 = b.x - 2;
    const wps = activeWaypoints.get(link.id);

    if (wps && wps.length > 0) {
      const parts: string[] = [];
      const points: Point[] = [];
      let px = x1;
      let py = y1;
      let firstHoriz: { x1: number; x2: number; y: number } | undefined;

      wps.forEach((wp, idx) => {
        const hop = buildOrthogonalHop(px, py, wp.colX, wp.y, lanes.get(`${link.id}:wp:${idx}`), idx === 0);
        if (idx === 0) firstHoriz = { x1, x2: hop.horizEndX, y: y1 };
        parts.push(hop.svg);
        points.push(...(points.length === 0 ? hop.points : hop.points.slice(1)));

        const exitX = wp.colX + wp.colW;
        parts.push(`L ${exitX} ${wp.y}`);
        points.push(...sampleLine({ x: wp.colX, y: wp.y }, { x: exitX, y: wp.y }, 4).slice(1));
        px = exitX;
        py = wp.y;
      });

      const endHop = buildOrthogonalHop(px, py, x2, y2, lanes.get(`${link.id}:end`), false);
      parts.push(endHop.svg);
      points.push(...endHop.points.slice(1));

      return { id: link.id, state: link.state, d: parts.join(' '), points, firstHoriz };
    }

    const hop = buildOrthogonalHop(x1, y1, x2, y2, lanes.get(`${link.id}:direct`), true);
    return {
      id: link.id,
      state: link.state,
      d: hop.svg,
      points: hop.points,
      firstHoriz: { x1, x2: hop.horizEndX, y: y1 },
    };
  }
}

function pointAtFraction(points: Point[], t: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0]!;
  const idx = Math.max(0, Math.min(points.length - 1, Math.round(t * (points.length - 1))));
  return points[idx]!;
}

/**
 * Places each suggested-link Confirm / No box in empty space on or next to its own dashed edge,
 * never overlapping a card, another suggestion box, or any arrow line that isn't its own. When
 * there is no room without overlapping, places a compact "?" dot on the dashed edge instead.
 */
export function placeSuggestions(
  state: v2.EpicState,
  places: Record<string, Point>,
  heights: Record<string, number> = {},
  arrows?: MapArrow[],
  widths: Record<string, number> = {},
): MapSuggestion[] {
  const proposed = state.links.filter((l) => l.state === 'proposed' && places[l.from] && places[l.to]);
  if (proposed.length === 0) return [];

  const w = (id: string) => taskCardWidth(state, id, widths);
  const arrowList = arrows ?? buildMapArrows(state, places, heights, undefined, widths);
  const arrowById = new Map(arrowList.map((a) => [a.id, a]));

  const cardRects: Rect[] = Object.entries(places).map(([id, p]) => ({
    x: p.x,
    y: p.y,
    w: w(id),
    h: heights[id] ?? TASK_CARD_H,
  }));
  const placedBoxes: Rect[] = [];
  const placedDots: Rect[] = [];

  const boxFits = (r: Rect, ownLinkId: string) =>
    r.x >= 4 &&
    r.y >= 4 &&
    !cardRects.some((c) => rectsOverlap(r, c, SUGGESTION_CLEARANCE)) &&
    !placedBoxes.some((b) => rectsOverlap(r, b, SUGGESTION_CLEARANCE)) &&
    !placedDots.some((d) => rectsOverlap(r, d, 4)) &&
    !arrowList.some((a) => a.id !== ownLinkId && polylineIntersectsRect(a.points, r, ARROW_CLEARANCE));

  const dotFits = (r: Rect, ownLinkId: string, checkOtherArrows: boolean) =>
    r.x >= 2 &&
    r.y >= 2 &&
    !cardRects.some((c) => rectsOverlap(r, c, 2)) &&
    !placedBoxes.some((b) => rectsOverlap(r, b, 4)) &&
    !placedDots.some((d) => rectsOverlap(r, d, 4)) &&
    (!checkOtherArrows || !arrowList.some((a) => a.id !== ownLinkId && polylineIntersectsRect(a.points, r, 2)));

  const out: MapSuggestion[] = [];
  const boxFractions = [0.35, 0.5, 0.25, 0.65, 0.75];
  const dotFractions = [0.3, 0.5, 0.4, 0.6, 0.2, 0.7, 0.8];

  for (const link of proposed) {
    const arrow = arrowById.get(link.id);
    const from = places[link.from]!;
    const to = places[link.to]!;
    const fallbackPts: Point[] = [
      {
        x: (from.x + w(link.from) + to.x) / 2,
        y: (from.y + (heights[link.from] ?? TASK_CARD_H) / 2 + to.y + (heights[link.to] ?? TASK_CARD_H) / 2) / 2,
      },
    ];
    const pts = arrow && arrow.points.length > 0 ? arrow.points : fallbackPts;
    const mid = pointAtFraction(pts, 0.5);

    const candidates: { rect: Rect; priority: number; dist: number; anchor: Point }[] = [];

    // Primary candidates: right on or stacked directly above/below the edge's first horizontal segment.
    const fh = arrow?.firstHoriz;
    if (fh && fh.x2 - fh.x1 >= SUGGESTION_W + 12) {
      const anchor = { x: Math.round((fh.x1 + fh.x2) / 2), y: fh.y };
      const xs = [
        Math.round(fh.x1 + 10),
        Math.round(fh.x1 + (fh.x2 - fh.x1 - SUGGESTION_W) / 2),
      ];
      const ys = [
        Math.round(fh.y - SUGGESTION_H / 2),
        Math.round(fh.y - SUGGESTION_H - 8),
        Math.round(fh.y + 8),
        Math.round(fh.y - SUGGESTION_H - 22),
        Math.round(fh.y + 22),
        Math.round(fh.y - SUGGESTION_H - 40),
        Math.round(fh.y + 40),
      ];
      for (const bx of xs) {
        for (const by of ys) {
          const rect: Rect = { x: bx, y: by, w: SUGGESTION_W, h: SUGGESTION_H };
          const cy = rect.y + rect.h / 2;
          candidates.push({
            rect,
            priority: 0,
            dist: Math.abs(cy - fh.y) + Math.abs(rect.x + rect.w / 2 - anchor.x) * 0.25,
            anchor,
          });
        }
      }
    }

    // Secondary candidates: along the sampled path of the edge.
    for (const f of boxFractions) {
      const p = pointAtFraction(pts, f);
      const offsets: Point[] = [
        { x: p.x - SUGGESTION_W / 2, y: p.y - SUGGESTION_H / 2 },
        { x: p.x - SUGGESTION_W / 2, y: p.y - SUGGESTION_H - 8 },
        { x: p.x - SUGGESTION_W / 2, y: p.y + 8 },
        { x: p.x - SUGGESTION_W / 2 + 24, y: p.y - SUGGESTION_H - 8 },
        { x: p.x - SUGGESTION_W / 2 - 24, y: p.y - SUGGESTION_H - 8 },
        { x: p.x - SUGGESTION_W / 2 + 24, y: p.y + 8 },
        { x: p.x - SUGGESTION_W / 2 - 24, y: p.y + 8 },
      ];
      for (const o of offsets) {
        const rect: Rect = { x: Math.round(o.x), y: Math.round(o.y), w: SUGGESTION_W, h: SUGGESTION_H };
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        candidates.push({ rect, priority: 1, dist: Math.hypot(cx - mid.x, cy - mid.y), anchor: p });
      }
    }

    candidates.sort((a, b) => a.priority - b.priority || a.dist - b.dist);

    const chosen = candidates.find((c) => boxFits(c.rect, link.id));
    if (chosen) {
      placedBoxes.push(chosen.rect);
      out.push({
        link,
        mode: 'box',
        x: chosen.rect.x,
        y: chosen.rect.y,
        width: SUGGESTION_W,
        height: SUGGESTION_H,
        anchorX: Math.round(chosen.anchor.x),
        anchorY: Math.round(chosen.anchor.y),
      });
      continue;
    }

    // No room for a full box: place a compact "?" dot on the dashed edge.
    let dotRect: Rect | null = null;
    let dotAnchor = mid;
    for (const checkArrows of [true, false]) {
      for (const f of dotFractions) {
        const p = pointAtFraction(pts, f);
        const r: Rect = {
          x: Math.round(p.x - SUGGESTION_DOT / 2),
          y: Math.round(p.y - SUGGESTION_DOT / 2),
          w: SUGGESTION_DOT,
          h: SUGGESTION_DOT,
        };
        if (dotFits(r, link.id, checkArrows)) {
          dotRect = r;
          dotAnchor = p;
          break;
        }
      }
      if (dotRect) break;
    }
    if (!dotRect) {
      for (let step = 1; step <= 12; step++) {
        for (const dir of [1, -1]) {
          const r: Rect = {
            x: Math.round(mid.x - SUGGESTION_DOT / 2),
            y: Math.round(mid.y - SUGGESTION_DOT / 2 + dir * step * (SUGGESTION_DOT + 4)),
            w: SUGGESTION_DOT,
            h: SUGGESTION_DOT,
          };
          if (dotFits(r, link.id, false)) {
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
  widths: Record<string, number> = {},
): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const [id, p] of Object.entries(places)) {
    width = Math.max(width, p.x + (widths[id] ?? TASK_CARD_W));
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
