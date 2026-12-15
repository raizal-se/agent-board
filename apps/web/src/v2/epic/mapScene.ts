import { v2 } from '@agent-board/model';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

/** Column pitch and row pitch on the map, as in the design (cards at x 10 / 248 / 486). */
export const MAP_COL_GAP = 238;
export const MAP_ROW_GAP = 260;
export const MAP_ORIGIN_X = 10;
export const MAP_ORIGIN_Y = 40;
/** Room the suggested-link boxes need under a card. */
const SUGGESTION_H = 76;

export interface Point {
  x: number;
  y: number;
}

export interface MapArrow {
  id: string;
  state: v2.Link['state'];
  /** SVG path: a cubic curve from the right side of one card to the left side of the next. */
  d: string;
}

export interface MapSuggestion {
  link: v2.Link;
  x: number;
  y: number;
}

/**
 * Where each task card sits. Columns come from `v2.autoLayout` (a task sits right of every task
 * that must be done before it). A task with nothing before it moves right, to the column just
 * left of the first task that needs it, so it sits next to where it is used (as in the design).
 * Each column is centred against the tallest one. A place a person saved by moving a card
 * (`state.layout`) always wins.
 */
export function layoutTaskMap(state: v2.EpicState): Record<string, Point> {
  const auto = v2.autoLayout({ ...state, layout: {} }, { colGap: 1, rowGap: 1, originX: 0, originY: 0 });
  const column = new Map(state.tasks.map((t) => [t.id, Math.round(auto[t.id]?.x ?? 0)]));

  const hasBefore = new Set<string>();
  const after = new Map<string, string[]>();
  for (const l of state.links) {
    if (!column.has(l.from) || !column.has(l.to)) continue;
    hasBefore.add(l.to);
    after.set(l.from, [...(after.get(l.from) ?? []), l.to]);
  }
  for (const t of state.tasks) {
    const next = after.get(t.id);
    if (hasBefore.has(t.id) || !next) continue;
    const latest = Math.min(...next.map((id) => column.get(id)!)) - 1;
    if (latest > column.get(t.id)!) column.set(t.id, latest);
  }

  const byColumn = new Map<number, v2.Task[]>();
  for (const t of [...state.tasks].sort((a, b) => a.number - b.number)) {
    const c = column.get(t.id)!;
    byColumn.set(c, [...(byColumn.get(c) ?? []), t]);
  }
  const maxRows = Math.max(1, ...[...byColumn.values()].map((list) => list.length));

  const places: Record<string, Point> = {};
  for (const [c, list] of byColumn) {
    const offset = ((maxRows - list.length) * MAP_ROW_GAP) / 2;
    list.forEach((t, row) => {
      const saved = state.layout[t.id];
      places[t.id] = saved
        ? { x: saved.x, y: saved.y }
        : { x: MAP_ORIGIN_X + c * MAP_COL_GAP, y: MAP_ORIGIN_Y + offset + row * MAP_ROW_GAP };
    });
  }
  return places;
}

/** Spreads the ends of several arrows on one side of a card so they do not overlap. */
function spread(index: number, count: number): number {
  return (index - (count - 1) / 2) * 18;
}

/**
 * The arrows between cards. Every confirmed link looks the same (no longest-path line: brief
 * section 14, decision 10); a suggested link is dashed.
 */
export function buildMapArrows(
  state: v2.EpicState,
  places: Record<string, Point>,
  heights: Record<string, number> = {},
): MapArrow[] {
  const h = (id: string) => heights[id] ?? TASK_CARD_H;
  const links = state.links.filter((l) => places[l.from] && places[l.to]);

  const outgoing = new Map<string, v2.Link[]>();
  const incoming = new Map<string, v2.Link[]>();
  for (const l of links) {
    outgoing.set(l.from, [...(outgoing.get(l.from) ?? []), l]);
    incoming.set(l.to, [...(incoming.get(l.to) ?? []), l]);
  }
  // Order each side's ends top to bottom by the other card's place, so arrows do not cross.
  for (const list of outgoing.values()) list.sort((a, b) => places[a.to]!.y - places[b.to]!.y);
  for (const list of incoming.values()) list.sort((a, b) => places[a.from]!.y - places[b.from]!.y);

  return links.map((link) => {
    const a = places[link.from]!;
    const b = places[link.to]!;
    const sameColumn = Math.abs(a.x - b.x) < TASK_CARD_W / 2;
    let d: string;
    if (sameColumn) {
      const x = a.x + TASK_CARD_W / 2;
      const down = b.y > a.y;
      const y1 = down ? a.y + h(link.from) : a.y;
      const y2 = down ? b.y - 2 : b.y + h(link.to) + 2;
      d = `M${x} ${y1} L ${b.x + TASK_CARD_W / 2} ${y2}`;
    } else {
      const outs = outgoing.get(link.from)!;
      const ins = incoming.get(link.to)!;
      const rightward = b.x > a.x;
      const x1 = rightward ? a.x + TASK_CARD_W : a.x;
      const x2 = rightward ? b.x - 2 : b.x + TASK_CARD_W + 2;
      const y1 = a.y + h(link.from) / 2 + spread(outs.indexOf(link), outs.length);
      const y2 = b.y + h(link.to) / 2 + spread(ins.indexOf(link), ins.length);
      const bend = Math.max(20, Math.abs(x2 - x1) / 2.5) * (rightward ? 1 : -1);
      d = `M${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
    }
    return { id: link.id, state: link.state, d };
  });
}

/** Suggested-link boxes sit under the card the link starts from (stacked if there are several). */
export function placeSuggestions(
  state: v2.EpicState,
  places: Record<string, Point>,
  heights: Record<string, number> = {},
): MapSuggestion[] {
  const used = new Map<string, number>();
  const out: MapSuggestion[] = [];
  for (const link of state.links) {
    if (link.state !== 'proposed') continue;
    const from = places[link.from];
    if (!from) continue;
    const n = used.get(link.from) ?? 0;
    used.set(link.from, n + 1);
    out.push({ link, x: from.x, y: from.y + (heights[link.from] ?? TASK_CARD_H) + 24 + n * SUGGESTION_H });
  }
  return out;
}

/** The size the map's content needs, for fitting it into the panel. */
export function mapExtent(
  places: Record<string, Point>,
  suggestions: MapSuggestion[],
  heights: Record<string, number> = {},
): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const [id, p] of Object.entries(places)) {
    width = Math.max(width, p.x + TASK_CARD_W);
    height = Math.max(height, p.y + (heights[id] ?? TASK_CARD_H));
  }
  for (const s of suggestions) {
    width = Math.max(width, s.x + TASK_CARD_W);
    height = Math.max(height, s.y + SUGGESTION_H);
  }
  return { width: width + MAP_ORIGIN_X, height: height + 16 };
}
