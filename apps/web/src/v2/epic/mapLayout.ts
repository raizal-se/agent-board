import { v2 } from '@agent-board/model';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

export interface Point {
  x: number;
  y: number;
}

export interface EdgeWaypoint {
  col: number;
  colX: number;
  /** Width of the column this waypoint crosses (so multi-column lanes clear wider cards). */
  colW: number;
  y: number;
}

/** Resolved card width on the map: live override, then saved size in state, else default. */
export function taskCardWidth(
  state: Pick<v2.EpicState, 'taskSizes'>,
  id: string,
  widths?: Record<string, number>,
): number {
  const raw = widths?.[id] ?? state.taskSizes?.[id];
  return typeof raw === 'number' && Number.isFinite(raw) ? v2.clampTaskCardWidth(raw) : TASK_CARD_W;
}

export interface MapLayoutResult {
  /** Arranged top-left coordinate for every task in the epic. */
  places: Record<string, Point>;
  /** Ordered row-gap waypoints for each link that spans more than one column. */
  waypoints: Record<string, EdgeWaypoint[]>;
  /** Links broken for layout only so a suggested-link cycle never loops or crashes. */
  reversedLinks: Set<string>;
  /** Real task ids per column (left to right), excluding isolated tasks. */
  columns: string[][];
  /** Horizontal pitch (card width + gutter) used for this layout. */
  colGap: number;
  /** Total edge crossings between adjacent columns in the layered graph. */
  crossings: number;
}

export const MAP_ORIGIN_X = 24;
export const MAP_ORIGIN_Y = 24;
/** Horizontal gap between adjacent columns when there are no suggested links. */
export const MAP_COL_SPACE = 110;
/** Wider horizontal gap when suggested links exist, so boxes fit on their edge's horizontal segment. */
export const MAP_SUGG_COL_SPACE = 268;
/** Default column pitch without suggested links. */
export const MAP_COL_GAP = TASK_CARD_W + MAP_COL_SPACE;
/** Minimum vertical gap between rows of cards. */
export const MAP_ROW_SPACE = 36;
/** Vertical lane height reserved per multi-column edge routed through a row gap. */
const DUMMY_LANE_H = 22;
/** Top and bottom clearance between a card and a dummy edge passing through a row gap. */
const DUMMY_PAD = 16;
/** Number of left-to-right / right-to-left barycenter sweeps. */
const BARYCENTER_SWEEPS = 8;

interface LayeredNode {
  id: string;
  dummy: boolean;
  col: number;
  sortKey: number;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function canReach(adj: Map<string, Set<string>>, start: string, target: string): boolean {
  if (start === target) return true;
  const visited = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const nexts = adj.get(cur);
    if (!nexts) continue;
    for (const n of nexts) {
      if (n === target) return true;
      if (!visited.has(n)) {
        visited.add(n);
        queue.push(n);
      }
    }
  }
  return false;
}

/** Counts crossings between two adjacent columns using inversion count on target positions. */
export function countLayerCrossings(
  leftOrder: string[],
  rightOrder: string[],
  edgesFromLeft: Map<string, string[]>,
): number {
  const rightPos = new Map<string, number>();
  rightOrder.forEach((id, idx) => rightPos.set(id, idx));

  const targetIndices: number[] = [];
  for (const u of leftOrder) {
    const outs = edgesFromLeft.get(u);
    if (!outs || outs.length === 0) continue;
    const positions = outs
      .map((v) => rightPos.get(v))
      .filter((p): p is number => p !== undefined)
      .sort((a, b) => a - b);
    for (const p of positions) targetIndices.push(p);
  }

  let crossings = 0;
  for (let i = 0; i < targetIndices.length; i++) {
    for (let j = i + 1; j < targetIndices.length; j++) {
      if (targetIndices[i]! > targetIndices[j]!) crossings++;
    }
  }
  return crossings;
}

function totalCrossings(columns: string[][], edgesFromLeft: Map<string, string[]>): number {
  let sum = 0;
  for (let c = 0; c < columns.length - 1; c++) {
    sum += countLayerCrossings(columns[c]!, columns[c + 1]!, edgesFromLeft);
  }
  return sum;
}

/**
 * Sugiyama-style layered layout for the epic task map:
 * 1. Breaks any cycle in suggested links for layout only (confirmed links always win).
 * 2. Keeps isolated (unlinked) tasks in separate row(s) below the linked chains.
 * 3. Assigns columns with longest-path layering, then pulls nodes right only when it shortens edges.
 * 4. Inserts dummy nodes for multi-column edges so they route through gaps between rows.
 * 5. Minimizes crossings with barycenter sweeps (left→right and right→left) + adjacent swaps.
 * 6. Places cards on an aligned column grid using real measured heights, aligning multi-predecessor
 *    targets to the median y of their predecessors so vertical gutter segments stay short.
 */
export function arrangeTaskMap(
  state: v2.EpicState,
  heights: Record<string, number> = {},
  widths: Record<string, number> = {},
  groups: Record<string, string> = {},
): MapLayoutResult {
  if (state.tasks.some((t) => groups[t.id])) return arrangeGroupedTaskMap(state, heights, widths, groups);
  return arrangeFlatTaskMap(state, heights, widths);
}

function arrangeFlatTaskMap(
  state: v2.EpicState,
  heights: Record<string, number>,
  widths: Record<string, number>,
): MapLayoutResult {
  const tasks = [...state.tasks].sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const heightOf = (id: string) => heights[id] ?? TASK_CARD_H;
  const widthOf = (id: string) => taskCardWidth(state, id, widths);

  // 1. Filter valid links and break cycles (confirmed links first so they are never broken by proposed ones).
  const validLinks = state.links
    .filter((l) => l.from !== l.to && taskById.has(l.from) && taskById.has(l.to))
    .sort((a, b) => {
      const aConf = a.state === 'confirmed' ? 0 : 1;
      const bConf = b.state === 'confirmed' ? 0 : 1;
      return aConf - bConf || a.at - b.at || a.id.localeCompare(b.id);
    });

  const hasProposed = validLinks.some((l) => l.state === 'proposed');
  const colSpace = hasProposed ? MAP_SUGG_COL_SPACE : MAP_COL_SPACE;
  const colGap = TASK_CARD_W + colSpace;

  const dagAdj = new Map<string, Set<string>>();
  const dagPred = new Map<string, Set<string>>();
  const reversedLinks = new Set<string>();
  const linkedIds = new Set<string>();

  for (const l of validLinks) {
    linkedIds.add(l.from);
    linkedIds.add(l.to);
    if (dagAdj.get(l.from)?.has(l.to)) continue;
    if (canReach(dagAdj, l.to, l.from)) {
      reversedLinks.add(l.id);
      continue;
    }
    if (!dagAdj.has(l.from)) dagAdj.set(l.from, new Set());
    dagAdj.get(l.from)!.add(l.to);
    if (!dagPred.has(l.to)) dagPred.set(l.to, new Set());
    dagPred.get(l.to)!.add(l.from);
  }

  const linkedTasks = tasks.filter((t) => linkedIds.has(t.id));
  const isolatedTasks = tasks.filter((t) => !linkedIds.has(t.id));

  const places: Record<string, Point> = {};
  const waypoints: Record<string, EdgeWaypoint[]> = {};
  let realColumns: string[][] = [];
  let crossings = 0;
  let linkedBottomY = MAP_ORIGIN_Y;
  let linkedColWs: number[] = [];

  if (linkedTasks.length > 0) {
    // 2. Longest-path layering via Kahn topological order.
    const inDeg = new Map<string, number>();
    for (const t of linkedTasks) inDeg.set(t.id, dagPred.get(t.id)?.size ?? 0);

    const ready = linkedTasks.filter((t) => (inDeg.get(t.id) ?? 0) === 0).map((t) => t.id);
    const topo: string[] = [];
    while (ready.length > 0) {
      const u = ready.shift()!;
      topo.push(u);
      for (const v of dagAdj.get(u) ?? []) {
        const nextDeg = (inDeg.get(v) ?? 1) - 1;
        inDeg.set(v, nextDeg);
        if (nextDeg === 0) ready.push(v);
      }
    }
    for (const t of linkedTasks) {
      if (!topo.includes(t.id)) topo.push(t.id);
    }

    const layer = new Map<string, number>();
    for (const u of topo) {
      let col = 0;
      for (const p of dagPred.get(u) ?? []) {
        col = Math.max(col, (layer.get(p) ?? 0) + 1);
      }
      layer.set(u, col);
    }

    // Pull nodes right in reverse topological order only when it strictly shortens total edge span
    // without breaking left-to-right order (e.g. source tasks feeding a far-right column).
    for (let i = topo.length - 1; i >= 0; i--) {
      const u = topo[i]!;
      const succs = [...(dagAdj.get(u) ?? [])];
      if (succs.length === 0) continue;
      const preds = dagPred.get(u)?.size ?? 0;
      if (preds >= succs.length) continue;
      const latest = Math.min(...succs.map((s) => layer.get(s)!)) - 1;
      if (latest > layer.get(u)!) {
        layer.set(u, latest);
      }
    }

    const usedLayers = [...new Set(layer.values())].sort((a, b) => a - b);
    const layerRank = new Map(usedLayers.map((l, idx) => [l, idx]));
    for (const [id, l] of layer) layer.set(id, layerRank.get(l)!);
    const numCols = usedLayers.length;

    // 3. Build layered graph with dummy nodes for multi-column edges.
    const nodes = new Map<string, LayeredNode>();
    for (const t of linkedTasks) {
      nodes.set(t.id, { id: t.id, dummy: false, col: layer.get(t.id)!, sortKey: t.number });
    }

    const layeredOut = new Map<string, string[]>();
    const layeredIn = new Map<string, string[]>();
    const addLayeredEdge = (u: string, v: string) => {
      let outs = layeredOut.get(u);
      if (!outs) {
        outs = [];
        layeredOut.set(u, outs);
      }
      outs.push(v);
      let ins = layeredIn.get(v);
      if (!ins) {
        ins = [];
        layeredIn.set(v, ins);
      }
      ins.push(u);
    };

    const edgeDummyIds = new Map<string, string[]>();
    for (const u of topo) {
      const succs = [...(dagAdj.get(u) ?? [])].sort(
        (a, b) => taskById.get(a)!.number - taskById.get(b)!.number,
      );
      const uCol = layer.get(u)!;
      for (const v of succs) {
        const vCol = layer.get(v)!;
        if (vCol - uCol <= 1) {
          addLayeredEdge(u, v);
          continue;
        }
        const dummies: string[] = [];
        let prev = u;
        for (let c = uCol + 1; c < vCol; c++) {
          const dId = `dummy:${u}->${v}:${c}`;
          nodes.set(dId, {
            id: dId,
            dummy: true,
            col: c,
            sortKey: taskById.get(u)!.number + taskById.get(v)!.number * 0.001,
          });
          addLayeredEdge(prev, dId);
          dummies.push(dId);
          prev = dId;
        }
        addLayeredEdge(prev, v);
        edgeDummyIds.set(`${u}->${v}`, dummies);
      }
    }

    // 4. Crossing minimization: initial order by task number, then barycenter sweeps + transpose.
    let order: string[][] = Array.from({ length: numCols }, () => []);
    for (const node of nodes.values()) order[node.col]!.push(node.id);
    for (const col of order) {
      col.sort((a, b) => {
        const na = nodes.get(a)!;
        const nb = nodes.get(b)!;
        if (na.dummy !== nb.dummy) return na.dummy ? 1 : -1;
        return na.sortKey - nb.sortKey || a.localeCompare(b);
      });
    }

    let bestOrder = order.map((col) => [...col]);
    let bestCrossings = totalCrossings(order, layeredOut);

    const reorderByNeighbors = (colIdx: number, neighborIdx: number, neighborMap: Map<string, string[]>) => {
      const neighborPos = new Map<string, number>();
      order[neighborIdx]!.forEach((id, idx) => neighborPos.set(id, idx));

      const current = order[colIdx]!;
      const scored = current.map((id, idx) => {
        const ns = (neighborMap.get(id) ?? [])
          .map((n) => neighborPos.get(n))
          .filter((p): p is number => p !== undefined);
        const bary = ns.length > 0 ? ns.reduce((a, b) => a + b, 0) / ns.length : idx;
        return { id, bary, idx, key: nodes.get(id)!.sortKey };
      });
      scored.sort((a, b) => a.bary - b.bary || a.key - b.key || a.idx - b.idx);
      order[colIdx] = scored.map((s) => s.id);
    };

    const transposePass = () => {
      let improved = true;
      let guard = 0;
      while (improved && guard < 4) {
        improved = false;
        guard++;
        for (let c = 0; c < numCols; c++) {
          const col = order[c]!;
          for (let i = 0; i < col.length - 1; i++) {
            const before =
              (c > 0 ? countLayerCrossings(order[c - 1]!, col, layeredOut) : 0) +
              (c < numCols - 1 ? countLayerCrossings(col, order[c + 1]!, layeredOut) : 0);
            [col[i], col[i + 1]] = [col[i + 1]!, col[i]!];
            const after =
              (c > 0 ? countLayerCrossings(order[c - 1]!, col, layeredOut) : 0) +
              (c < numCols - 1 ? countLayerCrossings(col, order[c + 1]!, layeredOut) : 0);
            if (after < before) {
              improved = true;
            } else {
              [col[i], col[i + 1]] = [col[i + 1]!, col[i]!];
            }
          }
        }
      }
    };

    for (let sweep = 0; sweep < BARYCENTER_SWEEPS; sweep++) {
      if (sweep % 2 === 0) {
        for (let c = 1; c < numCols; c++) reorderByNeighbors(c, c - 1, layeredIn);
      } else {
        for (let c = numCols - 2; c >= 0; c--) reorderByNeighbors(c, c + 1, layeredOut);
      }
      transposePass();
      const cCount = totalCrossings(order, layeredOut);
      if (cCount < bestCrossings) {
        bestCrossings = cCount;
        bestOrder = order.map((col) => [...col]);
        if (bestCrossings === 0) break;
      }
    }

    order = bestOrder;
    crossings = bestCrossings;
    realColumns = order.map((col) => col.filter((id) => !nodes.get(id)!.dummy));

    // 5. Y-coordinate assignment: pack each column top-to-bottom using real card heights,
    // aligning nodes to the median vertical center of their predecessors so verticals stay short.
    const itemHeight = (id: string) => (nodes.get(id)!.dummy ? 0 : heightOf(id));
    const gapBetween = (aId: string, bId: string) => {
      const aDummy = nodes.get(aId)!.dummy;
      const bDummy = nodes.get(bId)!.dummy;
      if (!aDummy && !bDummy) return MAP_ROW_SPACE;
      if (aDummy && bDummy) return DUMMY_LANE_H;
      return DUMMY_PAD;
    };

    const nodeTop = new Map<string, number>();
    const nodeCenter = (id: string) => nodeTop.get(id)! + itemHeight(id) / 2;

    const packColumn = (colIds: string[], desiredCenterOf: (id: string) => number | null) => {
      let minTop = MAP_ORIGIN_Y;
      for (let i = 0; i < colIds.length; i++) {
        const id = colIds[i]!;
        const h = itemHeight(id);
        const desiredCenter = desiredCenterOf(id);
        const desiredTop = desiredCenter !== null ? desiredCenter - h / 2 : minTop;
        const top = Math.round(Math.max(minTop, desiredTop));
        nodeTop.set(id, top);
        if (i < colIds.length - 1) {
          minTop = top + h + gapBetween(id, colIds[i + 1]!);
        }
      }
    };

    // Left-to-right pass: align each node to the median center of its predecessors in the previous column.
    for (let c = 0; c < numCols; c++) {
      packColumn(order[c]!, (id) => {
        const preds = (layeredIn.get(id) ?? []).filter((p) => nodeTop.has(p));
        if (preds.length === 0) return null;
        return median(preds.map((p) => nodeCenter(p)));
      });
    }

    // Center a single-node source column (e.g. a lone root feeding a fan-out) against its successors.
    for (let c = numCols - 2; c >= 0; c--) {
      const colIds = order[c]!;
      if (colIds.length !== 1) continue;
      const id = colIds[0]!;
      if ((layeredIn.get(id)?.length ?? 0) > 0) continue;
      const succs = (layeredOut.get(id) ?? []).filter((s) => nodeTop.has(s));
      if (succs.length < 2) continue;
      const med = median(succs.map((s) => nodeCenter(s)));
      nodeTop.set(id, Math.round(Math.max(MAP_ORIGIN_Y, med - itemHeight(id) / 2)));
    }

    // Compute each column's width and x from the widest card in that column.
    const colWs: number[] = Array.from({ length: numCols }, (_, c) => {
      let maxW = TASK_CARD_W;
      for (const id of realColumns[c] ?? []) maxW = Math.max(maxW, widthOf(id));
      return maxW;
    });
    const colXs: number[] = [];
    let curX = MAP_ORIGIN_X;
    for (let c = 0; c < numCols; c++) {
      colXs.push(curX);
      curX += colWs[c]! + colSpace;
    }
    linkedColWs = colWs;

    // Normalize top edge to MAP_ORIGIN_Y and compute linkedBottomY.
    let minY = Infinity;
    for (const top of nodeTop.values()) minY = Math.min(minY, top);
    const shiftY = Number.isFinite(minY) && minY !== MAP_ORIGIN_Y ? MAP_ORIGIN_Y - minY : 0;

    linkedBottomY = MAP_ORIGIN_Y;
    for (let c = 0; c < numCols; c++) {
      const colX = colXs[c]!;
      for (const id of order[c]!) {
        const y = Math.round(nodeTop.get(id)! + shiftY);
        nodeTop.set(id, y);
        const h = itemHeight(id);
        linkedBottomY = Math.max(linkedBottomY, y + h);
        if (!nodes.get(id)!.dummy) {
          places[id] = { x: colX, y };
        }
      }
    }

    // Map each multi-column link to its ordered dummy waypoints.
    for (const l of validLinks) {
      if (reversedLinks.has(l.id)) continue;
      const dIds = edgeDummyIds.get(`${l.from}->${l.to}`);
      if (!dIds || dIds.length === 0) continue;
      waypoints[l.id] = dIds.map((dId) => {
        const col = nodes.get(dId)!.col;
        return {
          col,
          colX: colXs[col]!,
          colW: colWs[col]!,
          y: nodeTop.get(dId)!,
        };
      });
    }
  }

  // 6. Place isolated (unlinked) tasks in separate row(s), aligned to the column grid with real widths.
  if (isolatedTasks.length > 0) {
    const gridCols =
      linkedTasks.length > 0
        ? Math.max(3, realColumns.length)
        : Math.min(isolatedTasks.length, Math.max(1, Math.min(4, Math.ceil(Math.sqrt(isolatedTasks.length)))));

    const isoColWs: number[] = Array.from({ length: gridCols }, (_, c) => linkedColWs[c] ?? TASK_CARD_W);
    for (let i = 0; i < isolatedTasks.length; i++) {
      const col = i % gridCols;
      isoColWs[col] = Math.max(isoColWs[col]!, widthOf(isolatedTasks[i]!.id));
    }
    const isoColXs: number[] = [];
    let curX = MAP_ORIGIN_X;
    for (let c = 0; c < gridCols; c++) {
      isoColXs.push(curX);
      curX += isoColWs[c]! + colSpace;
    }

    let rowY = linkedTasks.length > 0 ? linkedBottomY + MAP_ROW_SPACE + 16 : MAP_ORIGIN_Y;
    for (let start = 0; start < isolatedTasks.length; start += gridCols) {
      const slice = isolatedTasks.slice(start, start + gridCols);
      let rowH = TASK_CARD_H;
      slice.forEach((t, col) => {
        places[t.id] = {
          x: isoColXs[col]!,
          y: Math.round(rowY),
        };
        rowH = Math.max(rowH, heightOf(t.id));
      });
      rowY += rowH + MAP_ROW_SPACE;
    }
  }

  return {
    places,
    waypoints,
    reversedLinks,
    columns: realColumns,
    colGap,
    crossings,
  };
}

/** Padding between a storyline box edge and the cards inside it. */
export const GROUP_PAD = 20;
/** Height of a storyline box header (title, one-line meaning, progress) above its cards. */
export const GROUP_HEAD_H = 76;
/** Narrowest storyline box, so its header text has room. */
export const GROUP_MIN_W = 340;
/** Vertical gap between storyline boxes stacked in one column. */
const GROUP_ROW_GAP = 56;
/** Horizontal gap between storyline box columns (room for arrows between boxes). */
const GROUP_COL_GAP = 140;

/** A storyline box: the group key and the rectangle around its cards. */
export interface GroupBox {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  ids: string[];
}

/**
 * Lays tasks out as storyline boxes: each group (`groups[taskId]`, '' for none) is arranged on its own
 * with only the links inside it, then the boxes are placed in columns by the links between groups
 * (a box sits right of every box it depends on) and stacked in key order within a column.
 */
function arrangeGroupedTaskMap(
  state: v2.EpicState,
  heights: Record<string, number>,
  widths: Record<string, number>,
  groups: Record<string, string>,
): MapLayoutResult {
  const keyOf = (id: string) => groups[id] ?? '';
  const heightOf = (id: string) => heights[id] ?? TASK_CARD_H;
  const widthOf = (id: string) => taskCardWidth(state, id, widths);
  const taskIds = new Set(state.tasks.map((t) => t.id));
  const links = state.links.filter((l) => l.from !== l.to && taskIds.has(l.from) && taskIds.has(l.to));
  const keys = [...new Set(state.tasks.map((t) => keyOf(t.id)))].sort((a, b) =>
    a === '' ? 1 : b === '' ? -1 : a.localeCompare(b),
  );

  // 1. Arrange each group on its own, with only the links inside it.
  const subs = new Map<string, { res: MapLayoutResult; w: number; h: number }>();
  for (const k of keys) {
    const ids = new Set(state.tasks.filter((t) => keyOf(t.id) === k).map((t) => t.id));
    const res = arrangeFlatTaskMap(
      {
        ...state,
        tasks: state.tasks.filter((t) => ids.has(t.id)),
        links: links.filter((l) => ids.has(l.from) && ids.has(l.to)),
      },
      heights,
      widths,
    );
    let maxX = MAP_ORIGIN_X;
    let maxY = MAP_ORIGIN_Y;
    for (const [id, p] of Object.entries(res.places)) {
      maxX = Math.max(maxX, p.x + widthOf(id));
      maxY = Math.max(maxY, p.y + heightOf(id));
    }
    const w = Math.max(GROUP_MIN_W, maxX - MAP_ORIGIN_X + 2 * GROUP_PAD);
    const h = maxY - MAP_ORIGIN_Y + GROUP_HEAD_H + 2 * GROUP_PAD;
    subs.set(k, { res, w, h });
  }

  // 2. A column per group: longest path over the links between groups (a cycle-closing link is ignored).
  const adj = new Map<string, Set<string>>();
  const pred = new Map<string, Set<string>>();
  for (const l of links) {
    const a = keyOf(l.from);
    const b = keyOf(l.to);
    if (a === b || adj.get(a)?.has(b) || canReach(adj, b, a)) continue;
    if (!adj.has(a)) adj.set(a, new Set());
    adj.get(a)!.add(b);
    if (!pred.has(b)) pred.set(b, new Set());
    pred.get(b)!.add(a);
  }
  const col = new Map<string, number>();
  const colOf = (k: string): number => {
    const known = col.get(k);
    if (known !== undefined) return known;
    let c = 0;
    for (const p of pred.get(k) ?? []) c = Math.max(c, colOf(p) + 1);
    col.set(k, c);
    return c;
  };
  for (const k of keys) colOf(k);
  const numCols = Math.max(0, ...col.values()) + 1;
  const byCol: string[][] = Array.from({ length: numCols }, () => []);
  for (const k of keys) byCol[col.get(k)!]!.push(k);

  // 3. Place the boxes, then shift each group's cards and edge waypoints into its box.
  const places: Record<string, Point> = {};
  const waypoints: Record<string, EdgeWaypoint[]> = {};
  const reversedLinks = new Set<string>();
  const columns: string[][] = [];
  let crossings = 0;
  let colX = MAP_ORIGIN_X;
  for (const colKeys of byCol) {
    let y = MAP_ORIGIN_Y;
    let colW = 0;
    for (const k of colKeys) {
      const { res, w, h } = subs.get(k)!;
      const dx = colX + GROUP_PAD - MAP_ORIGIN_X;
      const dy = y + GROUP_HEAD_H + GROUP_PAD - MAP_ORIGIN_Y;
      for (const [id, p] of Object.entries(res.places)) places[id] = { x: p.x + dx, y: p.y + dy };
      for (const [id, wps] of Object.entries(res.waypoints)) {
        waypoints[id] = wps.map((wp) => ({ ...wp, colX: wp.colX + dx, y: wp.y + dy }));
      }
      for (const id of res.reversedLinks) reversedLinks.add(id);
      columns.push(...res.columns);
      crossings += res.crossings;
      colW = Math.max(colW, w);
      y += h + GROUP_ROW_GAP;
    }
    colX += colW + GROUP_COL_GAP;
  }

  return { places, waypoints, reversedLinks, columns, colGap: TASK_CARD_W + MAP_COL_SPACE, crossings };
}

/**
 * The storyline boxes around the cards' current places, so a dragged card takes its box with it.
 * Tasks without a group get no box.
 */
export function groupBoxes(
  places: Record<string, Point>,
  groups: Record<string, string>,
  heights: Record<string, number> = {},
  widths: Record<string, number> = {},
): GroupBox[] {
  const members = new Map<string, string[]>();
  for (const id of Object.keys(places)) {
    const k = groups[id];
    if (!k) continue;
    if (!members.has(k)) members.set(k, []);
    members.get(k)!.push(id);
  }
  const boxes: GroupBox[] = [];
  for (const [key, ids] of members) {
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    for (const id of ids) {
      const p = places[id]!;
      x1 = Math.min(x1, p.x);
      y1 = Math.min(y1, p.y);
      x2 = Math.max(x2, p.x + (widths[id] ?? TASK_CARD_W));
      y2 = Math.max(y2, p.y + (heights[id] ?? TASK_CARD_H));
    }
    const x = x1 - GROUP_PAD;
    const y = y1 - GROUP_PAD - GROUP_HEAD_H;
    boxes.push({ key, x, y, w: Math.max(GROUP_MIN_W, x2 - x1 + 2 * GROUP_PAD), h: y2 - y + GROUP_PAD, ids });
  }
  return boxes.sort((a, b) => a.key.localeCompare(b.key));
}

export interface MakeRoomOptions {
  resizedId: string;
  oldWidth: number;
  newWidth: number;
  places: Record<string, Point>;
  widths: Record<string, number>;
  heights?: Record<string, number>;
  /** Height of the resized card before widening, used to tell same-column vertical neighbours apart. */
  oldHeight?: number;
  colGap?: number;
  rowGap?: number;
}

/**
 * Computes new positions for cards that would otherwise be overlapped after `resizedId` is widened.
 * Overlapping right-hand neighbours are pushed right by the overlap plus `colGap` (chaining further
 * cards right so nothing else overlaps). Same-column neighbours directly below are pushed down if
 * the widened card also grew taller into them. Shrinking (`newWidth <= oldWidth`) moves nothing.
 * Returns only the cards whose position changed.
 */
export function makeRoomForResizedCard({
  resizedId,
  oldWidth,
  newWidth,
  places,
  widths,
  heights = {},
  oldHeight,
  colGap = MAP_COL_SPACE,
  rowGap = MAP_ROW_SPACE,
}: MakeRoomOptions): Record<string, Point> {
  if (newWidth <= oldWidth) return {};
  const origin = places[resizedId];
  if (!origin) return {};

  const ids = Object.keys(places);
  const pos: Record<string, Point> = {};
  for (const id of ids) pos[id] = { x: places[id]!.x, y: places[id]!.y };

  const wOf = (id: string) => (id === resizedId ? newWidth : (widths[id] ?? TASK_CARD_W));
  const hOf = (id: string) => heights[id] ?? TASK_CARD_H;
  const overlaps = (aId: string, bId: string) => {
    const a = pos[aId]!;
    const b = pos[bId]!;
    return a.x < b.x + wOf(bId) && a.x + wOf(aId) > b.x && a.y < b.y + hOf(bId) && a.y + hOf(aId) > b.y;
  };

  const moved = new Set<string>();
  const rightQueue: string[] = [];
  const downQueue: string[] = [];
  const prevH = oldHeight ?? hOf(resizedId);

  // 1. Direct overlaps with the resized card.
  for (const id of ids) {
    if (id === resizedId || !overlaps(resizedId, id)) continue;
    const p = pos[id]!;
    const wasInSameColumn = p.x < origin.x + oldWidth - 4 && p.x + wOf(id) > origin.x + 4;
    const wasBelow = wasInSameColumn && p.y >= origin.y + Math.min(prevH, hOf(resizedId)) - 4;
    if (wasBelow) {
      const nextY = Math.round(origin.y + hOf(resizedId) + rowGap);
      if (nextY > p.y) {
        pos[id] = { x: p.x, y: nextY };
        moved.add(id);
        downQueue.push(id);
      }
    } else {
      const nextX = Math.round(origin.x + newWidth + colGap);
      if (nextX > p.x) {
        pos[id] = { x: nextX, y: p.y };
        moved.add(id);
        rightQueue.push(id);
      }
    }
  }

  // 2. Chain push down for any same-column cards pushed downward.
  while (downQueue.length > 0) {
    const u = downQueue.shift()!;
    const pu = pos[u]!;
    for (const v of ids) {
      if (v === u || v === resizedId || !overlaps(u, v)) continue;
      const pv = pos[v]!;
      if (pv.y < pu.y) continue;
      const nextY = Math.round(pu.y + hOf(u) + rowGap);
      if (nextY > pv.y) {
        pos[v] = { x: pv.x, y: nextY };
        moved.add(v);
        downQueue.push(v);
      }
    }
  }

  // 3. Chain push right so pushed cards never overlap further neighbours.
  while (rightQueue.length > 0) {
    const u = rightQueue.shift()!;
    const pu = pos[u]!;
    for (const v of ids) {
      if (v === u || v === resizedId || !overlaps(u, v)) continue;
      const pv = pos[v]!;
      const nextX = Math.round(pu.x + wOf(u) + colGap);
      if (nextX > pv.x) {
        pos[v] = { x: nextX, y: pv.y };
        moved.add(v);
        rightQueue.push(v);
      }
    }
  }

  const out: Record<string, Point> = {};
  for (const id of moved) out[id] = pos[id]!;
  return out;
}
