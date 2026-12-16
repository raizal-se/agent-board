/**
 * Orders items on a 2D board in reading order: top-to-bottom by row, then left-to-right within
 * each row. Rows are defined by overlapping vertical spans `[y, y + height]`.
 *
 * Row grouping uses the intersection of its members' vertical spans so a tall card on the left
 * (such as the first page artboard) shares row 1 with the top-right cards without pulling
 * lower-right rows into row 1.
 */
export interface PositionedBox {
  x: number;
  y: number;
  height: number;
}

export function orderByReadingPosition<T extends { id: string }>(
  items: readonly T[],
  boxOf: (item: T) => PositionedBox | undefined,
): T[] {
  if (items.length <= 1) return [...items];

  const entries = items.map((item, idx) => {
    const b = boxOf(item);
    const x = b && Number.isFinite(b.x) ? b.x : idx * 100;
    const y = b && Number.isFinite(b.y) ? b.y : 0;
    const height = b && Number.isFinite(b.height) && b.height > 0 ? b.height : 1;
    return { item, x, y, bottom: y + height };
  });

  // Seed rows top-to-bottom, breaking ties left-to-right then by id.
  entries.sort((a, b) => a.y - b.y || a.x - b.x || a.item.id.localeCompare(b.item.id));

  interface Row {
    top: number;
    bottom: number;
    entries: typeof entries;
  }

  const rows: Row[] = [];
  for (const entry of entries) {
    const last = rows[rows.length - 1];
    if (last && entry.y < last.bottom && entry.bottom > last.top) {
      last.top = Math.max(last.top, entry.y);
      last.bottom = Math.min(last.bottom, entry.bottom);
      last.entries.push(entry);
    } else {
      rows.push({ top: entry.y, bottom: entry.bottom, entries: [entry] });
    }
  }

  const ordered: T[] = [];
  for (const row of rows) {
    row.entries.sort((a, b) => a.x - b.x || a.y - b.y || a.item.id.localeCompare(b.item.id));
    for (const entry of row.entries) ordered.push(entry.item);
  }
  return ordered;
}
