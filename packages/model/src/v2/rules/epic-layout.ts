import type { EpicState } from '../types';

/**
 * Automatic initial layout for the v2 epic task map (docs/v2-brief.md section 5, decision 9).
 * Columns are the longest chain of confirmed + proposed links; rows follow task number.
 * Tasks that already have a `layout` entry keep their saved position.
 */

export interface AutoLayoutOptions {
  colGap?: number;
  rowGap?: number;
  originX?: number;
  originY?: number;
}

const DEFAULT_COL_GAP = 340;
const DEFAULT_ROW_GAP = 240;
const DEFAULT_ORIGIN_X = 40;
const DEFAULT_ORIGIN_Y = 40;

/** Returns `{ x, y }` for every task, keeping existing `s.layout` entries untouched. */
export function autoLayout(s: EpicState, opts: AutoLayoutOptions = {}): Record<string, { x: number; y: number }> {
  const colGap = opts.colGap ?? DEFAULT_COL_GAP;
  const rowGap = opts.rowGap ?? DEFAULT_ROW_GAP;
  const originX = opts.originX ?? DEFAULT_ORIGIN_X;
  const originY = opts.originY ?? DEFAULT_ORIGIN_Y;

  const taskIds = new Set(s.tasks.map((t) => t.id));
  const incoming = new Map<string, string[]>();
  for (const l of s.links) {
    if (!taskIds.has(l.from) || !taskIds.has(l.to)) continue;
    let list = incoming.get(l.to);
    if (!list) {
      list = [];
      incoming.set(l.to, list);
    }
    list.push(l.from);
  }

  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  function columnOf(id: string): number {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let col = 0;
    for (const prev of incoming.get(id) ?? []) {
      col = Math.max(col, columnOf(prev) + 1);
    }
    visiting.delete(id);
    memo.set(id, col);
    return col;
  }

  const byCol = new Map<number, typeof s.tasks>();
  for (const t of s.tasks) {
    const col = columnOf(t.id);
    let list = byCol.get(col);
    if (!list) {
      list = [];
      byCol.set(col, list);
    }
    list.push(t);
  }

  const result: Record<string, { x: number; y: number }> = {};
  for (const [col, tasks] of byCol.entries()) {
    const sorted = [...tasks].sort((a, b) => a.number - b.number);
    sorted.forEach((t, row) => {
      const saved = s.layout[t.id];
      result[t.id] = saved
        ? { x: saved.x, y: saved.y }
        : { x: originX + col * colGap, y: originY + row * rowGap };
    });
  }

  return result;
}
