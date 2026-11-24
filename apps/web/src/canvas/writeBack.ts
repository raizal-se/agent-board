import {
  addHumanEdge,
  canvasMap,
  deleteHumanEdge,
  deleteSticky,
  edgesMap,
  frameSlices,
  isHumanEdge,
  isSticky,
  itemsMap,
  layoutMap,
  moveSticky,
  reorderSlices,
  setEdgeLabel,
  setStickyText,
  STICKY_H,
  STICKY_W,
  type CanvasShape,
  type Layout,
  type Person,
} from '@agent-board/model';
import type * as Y from 'yjs';
import { columnAt, dropOrder, moveTo } from '../board/flowLayout';
import { kindOf, type El } from './elements';

/** The origin of every doc change the canvas makes. */
export const CANVAS_ORIGIN = Symbol('canvas');

const bindingId = (b: unknown) => (b && typeof b === 'object' ? ((b as { elementId?: string }).elementId ?? null) : null);

/** Layout with a new place and size; the size is left out while it is the default. */
function placed(old: Layout | undefined, x: number, y: number, w: number, h: number, dflt: { w: number; h: number }): Layout {
  const next: Layout = { ...old, x: Math.round(x), y: Math.round(y) };
  delete next.w;
  delete next.h;
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (rw !== dflt.w || rh !== dflt.h || old?.w !== undefined || old?.h !== undefined) {
    next.w = rw;
    next.h = rh;
  }
  return next;
}

const sameLayout = (a: Layout | undefined, b: Layout) =>
  !!a && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.tilt === b.tilt && a.placedBy === b.placedBy && a.order === b.order;

/** An element as plain JSON for the doc. */
function plain(el: El): CanvasShape {
  return JSON.parse(JSON.stringify(el)) as CanvasShape;
}

/**
 * Writes what the user changed on the canvas into the doc. Only elements whose version differs
 * from `seen` are looked at, and each write compares first, so the doc's own updates coming back
 * through the canvas write nothing (no echo). Things the canvas may not change (file blocks being
 * deleted, links from files, the board's own parts) are left alone: the next merge puts them back.
 * The board places the cards: a card dropped in its column takes a new place in its half (by the
 * height of the drop), and a column head dragged sideways moves its slice.
 * Returns how many elements changed the doc.
 */
export function writeScene(doc: Y.Doc, elements: readonly El[], seen: Map<string, number>, me: Person): number {
  const byId = new Map(elements.map((e) => [e.id, e]));
  const todo = elements.filter((e) => seen.get(e.id) !== e.version);
  if (todo.length === 0) return 0;
  const items = itemsMap(doc);
  const layout = layoutMap(doc);
  const edges = edgesMap(doc);
  const canvas = canvasMap(doc);
  let writes = 0;
  const onBoard = (id: string | null): id is string => {
    if (!id) return false;
    const i = items.get(id);
    return !!i && (i.kind === 'sticky' || (i.kind === 'file' && !i.gone));
  };
  const setLayout = (id: string, next: Layout) => {
    if (sameLayout(layout.get(id), next)) return;
    layout.set(id, next);
    writes++;
  };
  const labelOf = (arrowId: string): string => {
    for (const e of elements) if (e.type === 'text' && e.containerId === arrowId && !e.isDeleted) return String(e.originalText ?? e.text ?? '');
    return '';
  };

  const text = (el: El) => (el.isDeleted ? '' : String(el.originalText ?? el.text ?? '').trim());

  doc.transact(() => {
    for (const el of todo) {
      const kind = kindOf(el);
      const container = typeof el.containerId === 'string' ? el.containerId : null;
      switch (kind) {
        case 'file': {
          // A copy of a card (Ctrl+D, paste) is not a card: the next merge takes it off.
          if (el.isDeleted || !onBoard(el.id) || el.customData?.id !== el.id) break;
          const cd = el.customData ?? {};
          // The cards of its half, by the height of their middle: this one where it was dropped.
          const half = elements.filter((e) => {
            const d = e.customData ?? {};
            return !e.isDeleted && kindOf(e) === 'file' && d.id === e.id && onBoard(e.id) && d.frame === cd.frame && d.column === cd.column && d.side === cd.side;
          });
          const now = dropOrder(half.map((e) => ({ id: e.id, centerY: e.y + e.height / 2 })));
          now.forEach((id, order) => {
            const old = layout.get(id);
            if (old?.order === order) return;
            setLayout(id, { ...(old ?? { x: 0, y: 0 }), order });
          });
          break;
        }
        case 'slice-head': {
          if (el.isDeleted) break;
          const frame = String(el.customData?.frame ?? '');
          const frameEl = byId.get(frame);
          const ids = frameSlices(doc, frame).map((x) => x.id);
          const id = String(el.customData?.column ?? '');
          if (!frameEl || !ids.includes(id)) break;
          const to = columnAt(el.x + el.width / 2 - frameEl.x, ids.length);
          const next = moveTo(ids, id, to);
          if (next.join() === ids.join()) break;
          reorderSlices(doc, frame, next, { by: me });
          writes++;
          break;
        }
        case 'sticky': {
          const s = items.get(el.id);
          if (!isSticky(s)) break;
          if (el.isDeleted) {
            if (deleteSticky(doc, el.id)) writes++;
            break;
          }
          const frameEl = el.frameId ? byId.get(el.frameId) : undefined;
          const frame = frameEl && kindOf(frameEl) === 'frame' ? frameEl.id : null;
          const x = el.x - (frame ? frameEl!.x : 0);
          const y = el.y - (frame ? frameEl!.y : 0);
          const next = placed(layout.get(el.id), x, y, el.width, el.height, { w: STICKY_W, h: STICKY_H });
          if (s.frame !== frame) {
            moveSticky(doc, el.id, frame, next.x, next.y);
            writes++;
          }
          setLayout(el.id, next);
          break;
        }
        case 'link': {
          const e = edges.get(el.id);
          if (!isHumanEdge(e)) break;
          if (el.isDeleted) {
            if (deleteHumanEdge(doc, el.id)) writes++;
            break;
          }
          const from = bindingId(el.startBinding);
          const to = bindingId(el.endBinding);
          if (onBoard(from) && onBoard(to) && from !== to && (from !== e.from || to !== e.to)) {
            edges.set(el.id, { ...e, from, to });
            writes++;
          }
          break;
        }
        case 'frame':
        case 'file-edge':
        case 'file-edge-label':
        case 'column':
        case 'half-label':
        case 'bar':
        case 'brief':
        case 'slice-proposal':
        case 'questions':
          break;
        default: {
          // Text the user typed into a note or onto a drawn link.
          if (el.type === 'text' && container && (kind === undefined || kind === 'sticky-text' || kind === 'link-label')) {
            if (isSticky(items.get(container))) {
              if (setStickyText(doc, container, text(el))) writes++;
              if (canvas.has(el.id)) canvas.delete(el.id);
              break;
            }
            const e = edges.get(container);
            if (isHumanEdge(e)) {
              if (e.label !== text(el) && setEdgeLabel(doc, container, text(el))) writes++;
              if (canvas.has(el.id)) canvas.delete(el.id);
              break;
            }
          }
          if (kind !== undefined) break;
          // An arrow drawn from one thing on the board to another is a link.
          const from = bindingId(el.startBinding);
          const to = bindingId(el.endBinding);
          if (el.type === 'arrow' && !el.isDeleted && onBoard(from) && onBoard(to) && from !== to && !edges.has(el.id)) {
            addHumanEdge(doc, { id: el.id, from, to, label: labelOf(el.id), by: me });
            if (canvas.has(el.id)) canvas.delete(el.id);
            for (const t of elements) if (t.type === 'text' && t.containerId === el.id && canvas.has(t.id)) canvas.delete(t.id);
            writes++;
            break;
          }
          // Anything else is free drawing.
          if (el.isDeleted) {
            if (canvas.has(el.id)) {
              canvas.delete(el.id);
              writes++;
            }
          } else if ((canvas.get(el.id) as El | undefined)?.version !== el.version) {
            canvas.set(el.id, plain(el));
            writes++;
          }
        }
      }
    }
  }, CANVAS_ORIGIN);

  for (const el of todo) seen.set(el.id, el.version);
  return writes;
}
