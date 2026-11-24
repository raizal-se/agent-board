import type { CanvasShape, Layout } from '@agent-board/model';
import {
  barId,
  briefId,
  columnId,
  halfLabelId,
  headId,
  proposalId,
  questionsId,
  stickySize,
  type BoardState,
  type Views,
} from '../board/derive';
import type { Box as PlaceBox } from '../board/flowLayout';
import { placeBoard, type HeightOf, type PlacedFrame } from '../board/place';
import {
  arrowEl,
  arrowGeometry,
  arrowMiddle,
  base,
  boxOf,
  embedLink,
  kindOf,
  MUTED,
  TEXT_PAD,
  textEl,
  type Box,
  type BoundRef,
  type El,
  type Kind,
  type Measure,
} from './elements';

/**
 * The bridge from the doc to the canvas. The doc is the source of truth: `docElements` builds what
 * the canvas should show, and `mergeScene` lays that over what the canvas has now without fighting
 * the user (an element being dragged, resized or typed in stays as the user has it).
 */

/** Column tints: soft, so cards read on top of them. Unsorted is grey. */
export const COLUMN_TINT = 'rgba(37, 99, 235, 0.06)';
export const UNSORTED_TINT = 'rgba(111, 110, 105, 0.08)';
/** Half labels. */
export const HALF_INK = { product: '#1E40AF', engineering: '#9A3412' } as const;
export const STICKY_BG = '#fff3a8';
const STICKY_STROKE = '#e3cd5b';
const BLOCK_STROKE = '#d6d3cc';
const FRAME_STROKE = '#bbb8b0';
const STICKY_FONT = 16;
const LABEL_FONT = 14;
const HALF_FONT = 16;

/** Doc-owned kinds that are bound text in a container. */
const BOUND_TEXT_KINDS = new Set<Kind>(['sticky-text', 'file-edge-label', 'link-label']);

/** The id of the live text bound to `containerId`, if the canvas has one. */
function boundTextId(local: ReadonlyMap<string, El>, containerId: string): string | undefined {
  for (const el of local.values()) if (el.type === 'text' && el.containerId === containerId && !el.isDeleted) return el.id;
  return undefined;
}

/**
 * The doc as canvas elements, in z-order: per frame its column tints, half labels, the parts (bar,
 * brief, proposal, column heads, questions), the cards and the notes, then the frame itself
 * (Excalidraw keeps a frame just above its children); then notes outside frames; then arrows and
 * their labels. The board places everything in a frame (see flowLayout.ts): `heightOf` gives the
 * heights this page measured. `embedded`: embeds Excalidraw has already accepted. They drop their
 * link: Excalidraw checks an embed's link once per element id and keeps the answer, and it draws a
 * link icon on every element that has a link.
 */
export function docElements(
  state: BoardState,
  v: Views,
  local: ReadonlyMap<string, El>,
  measure: Measure,
  embedded: ReadonlySet<string> = new Set(),
  heightOf: HeightOf = () => undefined,
  placed: PlacedFrame[] = placeBoard(v, state.layout, heightOf),
): El[] {
  const frameById = new Map<string, PlacedFrame>(placed.map((f) => [f.view.frame.id, f]));
  const boxes = new Map<string, Box>();
  const bound = new Map<string, BoundRef[]>();
  const bind = (id: string, ref: BoundRef) => bound.set(id, [...(bound.get(id) ?? []), ref]);
  const at = (l: Layout | undefined, frame: string | null): { x: number; y: number } => {
    const f = frame ? frameById.get(frame) : undefined;
    return { x: (f?.x ?? 0) + (l?.x ?? 0), y: (f?.y ?? 0) + (l?.y ?? 0) };
  };

  // Ids first, so a block can list the arrows bound to it.
  const labelIds = new Map<string, string>();
  for (const e of v.edges) {
    bind(e.from, { id: e.id, type: 'arrow' });
    bind(e.to, { id: e.id, type: 'arrow' });
    const labelId = (e.kind === 'human' && boundTextId(local, e.id)) || `${e.id}~label`;
    if (e.label) {
      labelIds.set(e.id, labelId);
      bind(e.id, { id: labelId, type: 'text' });
    }
  }
  const stickyTextIds = new Map<string, string>();
  for (const { sticky } of v.stickies.values()) {
    if (!sticky.text) continue;
    const tid = boundTextId(local, sticky.id) ?? `${sticky.id}~text`;
    stickyTextIds.set(sticky.id, tid);
    bind(sticky.id, { id: tid, type: 'text' });
  }
  const refs = (id: string) => bound.get(id) ?? null;

  const stickyEls = (frame: string | null): El[] => {
    const out: El[] = [];
    for (const { sticky } of v.stickies.values()) {
      if (sticky.frame !== frame) continue;
      const l = state.layout.get(sticky.id);
      const p = at(l, frame);
      const size = stickySize(l);
      boxes.set(sticky.id, { ...p, ...size });
      out.push(
        base(sticky.id, 'rectangle', 'sticky', {
          ...p,
          width: size.w,
          height: size.h,
          backgroundColor: STICKY_BG,
          strokeColor: STICKY_STROKE,
          roundness: { type: 3 },
          frameId: frame,
          boundElements: refs(sticky.id),
          customData: { ab: 'sticky', id: sticky.id, author: sticky.author },
        }),
      );
      const tid = stickyTextIds.get(sticky.id);
      if (tid) {
        out.push(
          textEl(tid, 'sticky-text', {
            text: sticky.text,
            x: p.x + TEXT_PAD,
            y: p.y + TEXT_PAD,
            fontSize: STICKY_FONT,
            measure,
            containerId: sticky.id,
            wrapWidth: size.w - 2 * TEXT_PAD,
            frameId: frame,
            customData: { id: sticky.id },
          }),
        );
      }
    }
    return out;
  };

  const out: El[] = [];
  for (const pf of placed) {
    const fv = pf.view;
    const fid = fv.frame.id;
    const abs = (b: PlaceBox) => ({ x: pf.x + b.x, y: pf.y + b.y, width: b.w, height: b.h });
    /** An embed the board places and people cannot move. */
    const part = (id: string, kind: Kind, b: PlaceBox, extra: Record<string, unknown> = {}, locked = true): El =>
      base(id, 'embeddable', kind, {
        ...abs(b),
        strokeColor: 'transparent',
        backgroundColor: 'transparent',
        link: embedded.has(id) ? null : embedLink(id),
        locked,
        frameId: fid,
        customData: { ab: kind, id, frame: fid, ...extra },
      });

    for (const [i, c] of pf.place.columns.entries()) {
      const col = fv.columns[i]!;
      out.push(
        base(columnId(fid, c.id), 'rectangle', 'column', {
          ...abs(c.box),
          backgroundColor: col.slice ? COLUMN_TINT : UNSORTED_TINT,
          strokeColor: 'transparent',
          strokeWidth: 0,
          roundness: { type: 3 },
          locked: true,
          frameId: fid,
          customData: { ab: 'column', frame: fid, column: c.id },
        }),
      );
      for (const side of ['product', 'engineering'] as const) {
        const lb = side === 'product' ? c.productLabel : c.engineeringLabel;
        const n = col[side].length;
        out.push(
          textEl(halfLabelId(fid, c.id, side), 'half-label', {
            text: `${side.toUpperCase()}${n ? ` · ${n}` : ''}`,
            x: pf.x + lb.x,
            y: pf.y + lb.y + 8,
            fontSize: HALF_FONT,
            measure,
            color: HALF_INK[side],
            locked: true,
            frameId: fid,
            customData: { frame: fid, column: c.id, side },
          }),
        );
      }
    }
    out.push(part(barId(fid), 'bar', pf.place.bar, { phase: fv.summary.phase }));
    out.push(part(briefId(fid), 'brief', pf.place.brief, { ready: !!fv.flow.brief?.ready }));
    if (pf.place.proposal) out.push(part(proposalId(fid), 'slice-proposal', pf.place.proposal));
    for (const [i, c] of pf.place.columns.entries()) {
      const col = fv.columns[i]!;
      // A slice head can be dragged sideways to reorder the slices; Unsorted stays last.
      out.push(part(headId(fid, c.id), 'slice-head', c.head, { column: c.id, status: col.slice?.status ?? 'unsorted', index: i }, !col.slice));
      if (c.questions) out.push(part(questionsId(fid, c.id), 'questions', c.questions, { column: c.id }));
    }
    for (const [i, c] of pf.place.columns.entries()) {
      const col = fv.columns[i]!;
      for (const side of ['product', 'engineering'] as const) {
        for (const item of col[side]) {
          const b = c.cards.get(item.id)!;
          const box = abs(b);
          boxes.set(item.id, { x: box.x, y: box.y, w: box.width, h: box.height });
          out.push(
            base(item.id, 'embeddable', 'file', {
              ...box,
              strokeColor: BLOCK_STROKE,
              backgroundColor: '#ffffff',
              link: embedded.has(item.id) ? null : embedLink(item.id),
              frameId: fid,
              boundElements: refs(item.id),
              customData: { ab: 'file', id: item.id, path: item.path, owner: item.owner, frame: fid, column: c.id, side },
            }),
          );
        }
      }
    }
    out.push(...stickyEls(fid));
    out.push(
      base(fid, 'frame', 'frame', {
        x: pf.x,
        y: pf.y,
        width: pf.place.w,
        height: pf.place.h,
        strokeColor: FRAME_STROKE,
        locked: true,
        name: fv.frame.name,
        customData: { ab: 'frame', id: fid, name: fv.frame.name, count: fv.count },
      }),
    );
  }
  out.push(...stickyEls(null));

  const labels: El[] = [];
  for (const e of v.edges) {
    const a = boxes.get(e.from);
    const b = boxes.get(e.to);
    if (!a || !b) continue;
    const file = e.kind === 'file';
    const arrow = arrowEl(e.id, file ? 'file-edge' : 'link', {
      from: e.from,
      to: e.to,
      a,
      b,
      dashed: file,
      locked: file,
      customData: { id: e.id },
    });
    arrow.boundElements = refs(e.id);
    out.push(arrow);
    const labelId = labelIds.get(e.id);
    if (labelId) {
      const mid = arrowMiddle(arrow);
      const t = textEl(labelId, file ? 'file-edge-label' : 'link-label', {
        text: e.label,
        x: 0,
        y: 0,
        fontSize: LABEL_FONT,
        measure,
        containerId: e.id,
        color: file ? MUTED : undefined,
        locked: file,
        align: 'center',
        verticalAlign: 'middle',
        customData: { id: e.id },
      });
      t.x = mid.x - t.width / 2;
      t.y = mid.y - t.height / 2;
      labels.push(t);
    }
  }
  out.push(...labels);
  return out;
}

/** The parts of Excalidraw's AppState that say what the user is doing right now. */
export interface GestureState {
  /** True from Excalidraw's constructor until initializeScene has put `initialData` on the canvas. */
  isLoading?: boolean;
  selectedElementIds: Readonly<Record<string, true | boolean>>;
  selectedElementsAreBeingDragged?: boolean;
  isResizing?: boolean;
  isRotating?: boolean;
  resizingElement?: { id: string } | null;
  newElement?: { id: string } | null;
  multiElement?: { id: string } | null;
  editingTextElement?: { id: string; containerId?: string | null } | null;
  editingLinearElement?: { elementId: string } | null;
}

/** True while the user is in the middle of something: the scene is not settled, so nothing goes to the doc. */
export function inGesture(app: GestureState, pointerDown: boolean): boolean {
  return (
    pointerDown ||
    !!app.selectedElementsAreBeingDragged ||
    !!app.isResizing ||
    !!app.isRotating ||
    !!app.resizingElement ||
    !!app.newElement ||
    !!app.multiElement ||
    !!app.editingTextElement ||
    !!app.editingLinearElement
  );
}

/**
 * Elements the user holds right now: the canvas keeps them exactly as they are. While the pointer
 * is down or a drag, resize or rotate runs, that is every selected element; plus the element being
 * made, resized or typed in; plus the children of a held frame and the text bound to a held element.
 */
export function heldIds(app: GestureState, local: readonly El[], pointerDown: boolean): Set<string> {
  const held = new Set<string>();
  if (pointerDown || app.selectedElementsAreBeingDragged || app.isResizing || app.isRotating) {
    for (const [id, on] of Object.entries(app.selectedElementIds)) if (on) held.add(id);
  }
  for (const e of [app.resizingElement, app.newElement, app.multiElement]) if (e) held.add(e.id);
  if (app.editingTextElement) {
    held.add(app.editingTextElement.id);
    if (app.editingTextElement.containerId) held.add(app.editingTextElement.containerId);
  }
  if (app.editingLinearElement) held.add(app.editingLinearElement.elementId);
  if (held.size === 0) return held;
  for (const el of local) if (el.frameId && held.has(el.frameId)) held.add(el.id);
  for (const el of local) if (typeof el.containerId === 'string' && held.has(el.containerId)) held.add(el.id);
  return held;
}

const sortedIds = (refs: readonly BoundRef[] | null | undefined) =>
  (refs ?? [])
    .map((r) => `${r.type}:${r.id}`)
    .sort()
    .join(',');
const bindingId = (b: unknown) => (b && typeof b === 'object' ? ((b as { elementId?: string }).elementId ?? null) : null);

/** Labels bound to an arrow: the bridge keeps them at the arrow's middle (Excalidraw does not move them when it is given a new arrow). */
const ARROW_LABEL_KINDS = new Set<Kind>(['file-edge-label', 'link-label']);

/**
 * Whether the canvas element already shows what the doc wants. Text size is left out: the canvas
 * measures text with the real font. A text in a shape is placed by the canvas; a free text and an
 * arrow's label are placed by the doc.
 */
export function sameElement(local: El, want: El): boolean {
  const text = want.type === 'text';
  const keys: string[] = [
    'type',
    'isDeleted',
    'frameId',
    'locked',
    'link',
    'strokeColor',
    'backgroundColor',
    'fillStyle',
    'strokeWidth',
    'strokeStyle',
    'opacity',
    'roughness',
    'angle',
    'name',
    'originalText',
    'containerId',
    'fontSize',
    'fontFamily',
    'textAlign',
    'verticalAlign',
  ];
  if (!text) keys.push('x', 'y', 'width', 'height');
  else if (!want.containerId || ARROW_LABEL_KINDS.has(kindOf(want)!)) keys.push('x', 'y');
  for (const k of keys) if ((local[k] ?? null) !== (want[k] ?? null)) return false;
  if (sortedIds(local.boundElements) !== sortedIds(want.boundElements)) return false;
  if (bindingId(local.startBinding) !== bindingId(want.startBinding) || bindingId(local.endBinding) !== bindingId(want.endBinding)) return false;
  if (want.type === 'arrow' && JSON.stringify(local.points) !== JSON.stringify(want.points)) return false;
  return JSON.stringify(local.customData ?? null) === JSON.stringify(want.customData ?? null);
}

const nonce = () => Math.floor(Math.random() * 2 ** 31);

/** `want`, as the next version of `local`. */
function bump(local: El, want: El): El {
  return { ...want, version: local.version + 1, versionNonce: nonce(), index: local.index, updated: Date.now() };
}

export interface MergeInput {
  /** From `docElements`. */
  desired: readonly El[];
  /** Free drawing stored in the doc, by element id. */
  stored: ReadonlyMap<string, CanvasShape>;
  /** The canvas now, deleted elements included. */
  local: readonly El[];
  held: ReadonlySet<string>;
  /** Free-drawing ids this canvas has seen in the doc: one of them missing from the doc was deleted elsewhere. */
  known: ReadonlySet<string>;
}

/**
 * The scene to show: the doc laid over the canvas. Held elements stay as they are. Any other
 * element the doc owns takes the doc's state, keeping the local object when nothing differs (so the
 * canvas does not redraw it). Free drawing goes by version. Unchanged returns `changed: false`, and
 * then nothing needs to go to the canvas.
 */
export function mergeScene({ desired, stored, local, held, known }: MergeInput): { elements: El[]; changed: boolean } {
  const localById = new Map(local.map((e) => [e.id, e]));
  const desiredIds = new Set(desired.map((e) => e.id));
  const merged = new Map<string, El>();

  const settle = (want: El): El => {
    const l = localById.get(want.id);
    if (!l) return want;
    if (held.has(want.id)) return l;
    // Keep arrows the user bound to this element by hand.
    const extra = (l.boundElements ?? []).filter((r) => !desiredIds.has(r.id) && localById.has(r.id) && !kindOf(localById.get(r.id)));
    if (extra.length) want = { ...want, boundElements: [...(want.boundElements ?? []), ...extra] };
    return sameElement(l, want) ? l : bump(l, want);
  };

  // Shapes first, then arrows (they follow the shapes they join), then bound text.
  for (const want of desired) if (want.type !== 'arrow' && !BOUND_TEXT_KINDS.has(kindOf(want)!)) merged.set(want.id, settle(want));
  for (const want of desired) {
    if (want.type !== 'arrow') continue;
    const l = localById.get(want.id);
    const from = bindingId(want.startBinding)!;
    const to = bindingId(want.endBinding)!;
    const a = merged.get(from);
    const b = merged.get(to);
    if (!a || !b) continue;
    const la = localById.get(from);
    const lb = localById.get(to);
    const moved =
      !l ||
      l.isDeleted ||
      bindingId(l.startBinding) !== from ||
      bindingId(l.endBinding) !== to ||
      !la ||
      !lb ||
      JSON.stringify(boxOf(la)) !== JSON.stringify(boxOf(a)) ||
      JSON.stringify(boxOf(lb)) !== JSON.stringify(boxOf(b));
    const geometry = moved
      ? arrowGeometry(boxOf(a), boxOf(b))
      : { x: l.x, y: l.y, width: l.width, height: l.height, points: l.points as [number, number][] };
    merged.set(want.id, settle({ ...want, ...geometry }));
  }
  for (const want of desired) {
    if (!BOUND_TEXT_KINDS.has(kindOf(want)!)) continue;
    const container = merged.get(want.containerId as string);
    if (!container) continue;
    let t = want;
    if (container.type === 'arrow') {
      // Centred with the size the canvas measured, so a label stays at the middle when its arrow moves.
      const l = localById.get(want.id);
      const width = l && !l.isDeleted ? l.width : want.width;
      const height = l && !l.isDeleted ? l.height : want.height;
      const mid = arrowMiddle(container);
      t = { ...want, width, height, x: mid.x - width / 2, y: mid.y - height / 2 };
    }
    merged.set(want.id, settle(t));
  }

  // Free drawing: whatever is newer wins; held is the user's.
  const free = new Map<string, El>();
  const freeIds: string[] = [];
  for (const l of local) {
    if (desiredIds.has(l.id) || kindOf(l)) continue;
    freeIds.push(l.id);
  }
  for (const id of stored.keys()) if (!desiredIds.has(id) && !localById.has(id)) freeIds.push(id);
  for (const id of freeIds) {
    const l = localById.get(id);
    const s = stored.get(id) as El | undefined;
    if (l && held.has(id)) free.set(id, l);
    else if (!l) free.set(id, s!);
    else if (!s) free.set(id, known.has(id) && !l.isDeleted ? bump(l, { ...l, isDeleted: true }) : l);
    else if (s.version > l.version) free.set(id, { ...s, index: l.index });
    else free.set(id, l);
  }

  // In order: the doc's shapes, free drawing, then arrows and their labels.
  const elements: El[] = [];
  const isTop = (e: El) => e.type === 'arrow' || BOUND_TEXT_KINDS.has(kindOf(e)!);
  for (const want of desired) if (!isTop(want) && merged.has(want.id)) elements.push(merged.get(want.id)!);
  for (const id of freeIds) elements.push(free.get(id)!);
  for (const want of desired) if (isTop(want) && merged.has(want.id)) elements.push(merged.get(want.id)!);

  const changed = elements.length !== local.length || elements.some((e, i) => e !== local[i]);
  return { elements, changed };
}
