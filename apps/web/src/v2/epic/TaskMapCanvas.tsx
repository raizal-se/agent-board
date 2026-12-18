import { v2 } from '@agent-board/model';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type * as Y from 'yjs';
import { ArrowRightIcon, QuestionIcon } from './icons';
import {
  arrangeTaskMap,
  buildMapArrows,
  groupBoxes,
  layoutTaskMap,
  MAP_ORIGIN_X,
  MAP_ORIGIN_Y,
  makeRoomForResizedCard,
  mapExtent,
  placeSuggestions,
  SUGGESTION_W,
  taskCardWidth,
  type Point,
} from './mapScene';
import {
  EPIC_MAP_MAX_ZOOM,
  THUMB_RESCALE_MS,
  thumbRenderScale,
  fitMapView,
  isTypingTarget,
  MAP_ZOOM_STEP,
  mapZoomKey,
  panMap,
  pinchMapView,
  wheelZoomFactor,
  zoomMapAt,
  type MapView,
  type PinchStart,
  type Size,
} from './mapView';
import { ZoomPill } from '../ZoomPill';
import { OrderStrip } from './OrderStrip';
import { TASK_CARD_H, TASK_CARD_W, TaskCard } from './TaskCard';
import { canActor, READ_ONLY_WHY } from './viewer';
import { DeprecatedCardNote, DeprecateTaskDialog, TaskCardMenu } from './DeprecateTask';
import { storylinesOf } from '../delivery';

/** A press that moves less than this is a click (opens the task), not a drag. */
const DRAG_SLOP = 4;
/** How long the "Arranged · Undo" toast stays visible. */
const ARRANGE_TOAST_MS = 6000;

interface CardDrag {
  id: string;
  pointer: number;
  startX: number;
  startY: number;
  origin: Point;
  moved: boolean;
}

interface CardResize {
  id: string;
  pointer: number;
  startX: number;
  startWidth: number;
  startHeight: number;
  currentWidth: number;
  moved: boolean;
}

type MapUndoToast =
  | { kind: 'arrange'; places: Record<string, Point | null> }
  | { kind: 'resize'; taskId: string; prevWidth: number | null; prevPlaces: Record<string, Point | null> };

interface Pan {
  pointer: number;
  startX: number;
  startY: number;
  origin: MapView;
}

/** Card heights, measured so arrows meet the middle of each card. */
function useCardHeights() {
  const [heights, setHeights] = useState<Record<string, number>>({});
  const observer = useRef<ResizeObserver | null>(null);
  const nodes = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      setHeights((prev) => {
        let next = prev;
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.mapTask;
          const h = Math.round((entry.target as HTMLElement).offsetHeight);
          if (id && h > 0 && prev[id] !== h) {
            if (next === prev) next = { ...prev };
            next[id] = h;
          }
        }
        return next;
      });
    });
    observer.current = ro;
    for (const el of nodes.current.values()) ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // One stable ref callback per task, so React does not detach and re-attach it on every render.
  const refs = useRef(new Map<string, (el: HTMLElement | null) => void>());
  const measure = useCallback((id: string) => {
    let ref = refs.current.get(id);
    if (!ref) {
      ref = (el: HTMLElement | null) => {
        const old = nodes.current.get(id);
        if (old && old !== el) observer.current?.unobserve(old);
        if (el) {
          nodes.current.set(id, el);
          observer.current?.observe(el);
        } else nodes.current.delete(id);
      };
      refs.current.set(id, ref);
    }
    return ref;
  }, []);

  return { heights, measure };
}

/** The size of the map's view, kept up to date. */
function useViewSize() {
  const viewRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<Size | null>(null);

  useLayoutEffect(() => {
    const el = viewRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { viewRef, size };
}

/** SVG marker id for an arrowhead of one colour (`#2563EB` -> `ep-ah-2563eb`). */
export function arrowMarkerId(color: string): string {
  return `ep-ah-${color.replace('#', '').toLowerCase()}`;
}

export function TaskMapCanvas({
  doc,
  state: fullState,
  actor,
  onOpenTask,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  onOpenTask: (taskId: string) => void;
}) {
  // Deprecated tasks: hidden by default, greyed with "Show deprecated" (docs/v2-brief.md "Deprecated tasks").
  const [showDeprecated, setShowDeprecated] = useState(false);
  const [deprecating, setDeprecating] = useState<string | null>(null);
  const activeState = useMemo(() => v2.activeEpic(fullState), [fullState]);
  const deprecatedIds = useMemo(() => v2.deprecatedTaskIds(fullState), [fullState]);
  const deprecatedLinkIds = useMemo(
    () => new Set(fullState.links.filter((l) => v2.linkTouchesDeprecated(fullState, l, deprecatedIds)).map((l) => l.id)),
    [fullState, deprecatedIds],
  );
  const state = showDeprecated ? fullState : activeState;
  const { heights, measure } = useCardHeights();
  const baseWidths = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of state.tasks) out[t.id] = taskCardWidth(state, t.id);
    return out;
  }, [state]);
  const storylines = useMemo(() => storylinesOf(state), [state]);
  const arranged = useMemo(
    () => arrangeTaskMap(state, heights, baseWidths, storylines.groups),
    [state, heights, baseWidths, storylines],
  );
  const basePlaces = useMemo(() => layoutTaskMap(state, heights, arranged, baseWidths), [state, heights, arranged, baseWidths]);

  // While a card is dragged or resized, its place/width is local; written once, on release.
  const [dragPlace, setDragPlace] = useState<{ id: string; at: Point } | null>(null);
  const [resizeWidth, setResizeWidth] = useState<{ id: string; width: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const places = useMemo(
    () => (dragPlace ? { ...basePlaces, [dragPlace.id]: dragPlace.at } : basePlaces),
    [basePlaces, dragPlace],
  );
  const widths = useMemo(
    () => (resizeWidth ? { ...baseWidths, [resizeWidth.id]: resizeWidth.width } : baseWidths),
    [baseWidths, resizeWidth],
  );

  const baseArrows = useMemo(
    () => buildMapArrows(state, basePlaces, heights, arranged, baseWidths),
    [state, basePlaces, heights, arranged, baseWidths],
  );
  const arrows = useMemo(
    () => (dragPlace || resizeWidth ? buildMapArrows(state, places, heights, arranged, widths) : baseArrows),
    [dragPlace, resizeWidth, state, places, heights, arranged, widths, baseArrows],
  );
  const baseSuggestions = useMemo(
    () => placeSuggestions(state, basePlaces, heights, baseArrows, baseWidths),
    [state, basePlaces, heights, baseArrows, baseWidths],
  );
  const suggestions = useMemo(
    () => (dragPlace || resizeWidth ? placeSuggestions(state, places, heights, arrows, widths) : baseSuggestions),
    [dragPlace, resizeWidth, state, places, heights, arrows, widths, baseSuggestions],
  );
  // One arrowhead marker per colour in use: an arrow's head matches its line.
  const arrowColors = useMemo(
    () => [...new Set(arrows.filter((a) => !deprecatedLinkIds.has(a.id)).map((a) => a.color))].sort(),
    [arrows, deprecatedLinkIds],
  );
  const arrowColorById = useMemo(() => new Map(arrows.map((a) => [a.id, a.color])), [arrows]);

  // Every task gets a saved line colour the first time the map needs one (brief §14). One write by
  // whoever can write; tasks that already have a colour are never rewritten, so there is no loop.
  const missingColor = actor !== null && fullState.tasks.some((t) => !v2.isTaskColor(t.color));
  useEffect(() => {
    if (missingColor) v2.assignTaskColors(doc);
  }, [doc, missingColor]);

  // Storyline boxes follow the cards' current places, so a dragged card takes its box along.
  const boxes = useMemo(() => groupBoxes(places, storylines.groups, heights, widths), [places, storylines, heights, widths]);
  const extent = useMemo(() => {
    const e = mapExtent(basePlaces, baseSuggestions, heights, baseArrows, baseWidths);
    for (const b of groupBoxes(basePlaces, storylines.groups, heights, baseWidths)) {
      e.width = Math.max(e.width, Math.ceil(b.x + b.w + MAP_ORIGIN_X));
      e.height = Math.max(e.height, Math.ceil(b.y + b.h + MAP_ORIGIN_Y));
    }
    return e;
  }, [basePlaces, baseSuggestions, heights, baseArrows, baseWidths, storylines]);
  const { viewRef, size } = useViewSize();

  const [openSuggId, setOpenSuggId] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<MapUndoToast | null>(null);
  const undoTimer = useRef<number | null>(null);

  const showUndoToast = useCallback((toast: MapUndoToast) => {
    setUndoToast(toast);
    if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => {
      undoTimer.current = null;
      setUndoToast(null);
    }, ARRANGE_TOAST_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!openSuggId) return;
    const stillProposed = state.links.some((l) => l.id === openSuggId && l.state === 'proposed');
    if (!stillProposed) setOpenSuggId(null);
  }, [openSuggId, state.links]);

  useEffect(() => {
    if (!openSuggId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenSuggId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSuggId]);

  // The map follows the fit (as the window or map changes) until a person zooms or pans it.
  const fit = useMemo(() => (size ? fitMapView(extent, size) : { x: 0, y: 0, zoom: 1 }), [extent, size]);
  const [userView, setUserView] = useState<MapView | null>(null);
  const view = userView ?? fit;
  // Page previews draw again at the new zoom once it stays still (not on every wheel step).
  const wantThumbScale = thumbRenderScale(view.zoom);
  const [thumbScale, setThumbScale] = useState(wantThumbScale);
  useEffect(() => {
    if (wantThumbScale === thumbScale) return;
    const t = window.setTimeout(() => setThumbScale(wantThumbScale), THUMB_RESCALE_MS);
    return () => window.clearTimeout(t);
  }, [wantThumbScale, thumbScale, view.zoom]);
  const viewNow = useRef(view);
  viewNow.current = view;
  const sizeNow = useRef(size);
  sizeNow.current = size;
  const mapSnapRef = useRef({ basePlaces, baseWidths, heights, fullState });
  mapSnapRef.current = { basePlaces, baseWidths, heights, fullState };

  const zoomTo = useCallback((zoom: number, at?: { x: number; y: number }) => {
    const s = sizeNow.current;
    const point = at ?? { x: (s?.width ?? 0) / 2, y: (s?.height ?? 0) / 2 };
    setUserView(zoomMapAt(viewNow.current, zoom, point));
  }, []);
  const zoomIn = useCallback(() => zoomTo(viewNow.current.zoom * MAP_ZOOM_STEP), [zoomTo]);
  const zoomOut = useCallback(() => zoomTo(viewNow.current.zoom / MAP_ZOOM_STEP), [zoomTo]);
  const zoomFit = useCallback(() => setUserView(null), []);

  // Arrange lays out live tasks only: deprecated cards keep their places.
  const handleArrange = useCallback(() => {
    if (!actor || activeState.tasks.length === 0) return;
    const prev: Record<string, Point | null> = {};
    for (const t of activeState.tasks) {
      const saved = activeState.layout[t.id];
      prev[t.id] = saved ? { x: saved.x, y: saved.y } : null;
    }
    const next = arrangeTaskMap(activeState, heights, {}, storylinesOf(activeState).groups);
    v2.setTaskPlaces(doc, next.places);
    setUserView(null);
    setOpenSuggId(null);
    showUndoToast({ kind: 'arrange', places: prev });
  }, [actor, doc, heights, activeState, showUndoToast]);

  const handleUndoToast = useCallback(() => {
    if (!undoToast) return;
    if (undoTimer.current !== null) {
      window.clearTimeout(undoTimer.current);
      undoTimer.current = null;
    }
    if (undoToast.kind === 'arrange') {
      v2.setTaskPlaces(doc, undoToast.places);
      setUserView(null);
    } else {
      v2.setTaskSizeAndPlaces(doc, undoToast.taskId, undoToast.prevWidth, undoToast.prevPlaces);
    }
    setUndoToast(null);
  }, [doc, undoToast]);

  /** Commits a card resize + any cards pushed aside to make room in one Yjs transaction, with Undo. */
  const commitCardResize = useCallback(
    (taskId: string, oldWidth: number, newWidth: number, oldHeight?: number) => {
      const snap = mapSnapRef.current;
      const movedPlaces = makeRoomForResizedCard({
        resizedId: taskId,
        oldWidth,
        newWidth,
        places: snap.basePlaces,
        widths: snap.baseWidths,
        heights: snap.heights,
        oldHeight,
      });
      const prevWidth = typeof snap.fullState.taskSizes[taskId] === 'number' ? snap.fullState.taskSizes[taskId]! : null;
      const prevPlaces: Record<string, Point | null> = {};
      for (const id of Object.keys(movedPlaces)) {
        const saved = snap.fullState.layout[id];
        prevPlaces[id] = saved ? { x: saved.x, y: saved.y } : null;
      }
      v2.setTaskSizeAndPlaces(doc, taskId, newWidth, movedPlaces);
      showUndoToast({ kind: 'resize', taskId, prevWidth, prevPlaces });
    },
    [doc, showUndoToast],
  );

  const panRef = useRef<Pan | null>(null);
  const dragRef = useRef<CardDrag | null>(null);
  const resizeRef = useRef<CardResize | null>(null);
  const touchesRef = useRef(new Map<number, Point>());
  const pinchRef = useRef<PinchStart | null>(null);
  const suppressClick = useRef(false);

  const deprecatingTask = deprecating ? (fullState.tasks.find((t) => t.id === deprecating && !t.deprecated) ?? null) : null;
  const deprecatePermWhy = (taskId: string): string | undefined => {
    const r = canActor('deprecate-task', actor, { ...fullState, task: taskId });
    return r.ok ? undefined : r.why;
  };
  const layoutPermWhy = (taskId: string): string | undefined => {
    const r = canActor('layout-task', actor, { ...fullState, task: taskId });
    return r.ok ? undefined : r.why;
  };

  const taskById = useMemo(() => new Map(state.tasks.map((t) => [t.id, t])), [state.tasks]);
  const confirmPerm = useMemo(() => canActor('confirm-link', actor, state), [actor, state]);

  const linkProblemFor = useCallback(
    (link: v2.Link): string | null => {
      const otherConfirmedState: v2.EpicState = {
        ...state,
        links: state.links.filter((l) => l.state === 'confirmed' && l.id !== link.id),
      };
      return v2.linkProblem(otherConfirmedState, link.from, link.to);
    },
    [state],
  );

  const handleConfirmLink = useCallback(
    (link: v2.Link) => {
      if (!actor || !confirmPerm.ok) return;
      if (linkProblemFor(link)) return;
      v2.confirmLink(doc, link.id, { by: actor.person });
    },
    [actor, confirmPerm.ok, doc, linkProblemFor],
  );

  const handleRejectLink = useCallback(
    (linkId: string) => {
      if (!actor || !confirmPerm.ok) return;
      v2.rejectLink(doc, linkId, { by: actor.person });
    },
    [actor, confirmPerm.ok, doc],
  );

  const openTask = useCallback(
    (taskId: string) => {
      if (suppressClick.current) {
        suppressClick.current = false;
        return;
      }
      onOpenTask(taskId);
    },
    [onOpenTask],
  );

  // Card drag (people may move cards: brief decision 9). Only a known viewer can move one.
  const startCardDrag = (id: string) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') setSelectedId(id);
    if (!actor || (e.button !== 0 && e.pointerType !== 'touch') || deprecatedIds.has(id) || resizeRef.current) return;
    const origin = places[id];
    if (!origin) return;
    e.stopPropagation();
    suppressClick.current = false;
    dragRef.current = { id, pointer: e.pointerId, startX: e.clientX, startY: e.clientY, origin, moved: false };
  };

  // Card width resize from the bottom-right handle; commits one Yjs write on release.
  const startCardResize = useCallback(
    (taskId: string, e: PointerEvent<HTMLDivElement>) => {
      if (!canActor('layout-task', actor, { ...fullState, task: taskId }).ok) return;
      const startWidth = widths[taskId] ?? TASK_CARD_W;
      const startHeight = heights[taskId] ?? TASK_CARD_H;
      suppressClick.current = false;
      setSelectedId(taskId);
      resizeRef.current = {
        id: taskId,
        pointer: e.pointerId,
        startX: e.clientX,
        startWidth,
        startHeight,
        currentWidth: startWidth,
        moved: false,
      };
      setResizeWidth({ id: taskId, width: startWidth });
    },
    [actor, fullState, heights, widths],
  );

  const handleResizeKey = useCallback(
    (taskId: string, nextWidth: number) => {
      if (!canActor('layout-task', actor, { ...fullState, task: taskId }).ok) return;
      const oldWidth = widths[taskId] ?? TASK_CARD_W;
      commitCardResize(taskId, oldWidth, nextWidth, heights[taskId] ?? TASK_CARD_H);
    },
    [actor, commitCardResize, fullState, heights, widths],
  );

  const handleResetSize = useCallback(
    (taskId: string) => {
      if (!canActor('layout-task', actor, { ...fullState, task: taskId }).ok) return;
      v2.setTaskSize(doc, taskId, null);
    },
    [actor, doc, fullState],
  );

  // Pan: drag the empty map (or two-finger touch pinch-zoom anywhere on the map).
  const startPan = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') {
      touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchesRef.current.size === 2) {
        panRef.current = null;
        dragRef.current = null;
        resizeRef.current = null;
        setDragPlace(null);
        setResizeWidth(null);
        const pts = [...touchesRef.current.values()];
        const rect = viewRef.current?.getBoundingClientRect();
        const ox = rect?.left ?? 0;
        const oy = rect?.top ?? 0;
        pinchRef.current = {
          origin: viewNow.current,
          center: { x: (pts[0]!.x + pts[1]!.x) / 2 - ox, y: (pts[0]!.y + pts[1]!.y) / 2 - oy },
          distance: Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y),
        };
        return;
      }
    }
    if (e.button !== 0 && e.pointerType !== 'touch') return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, .ep-node, .ep-resize-handle, .ep-sugg, .ep-sugg-dot, .ep-legend, .ep-arrange-toast')) return;
    if (target.closest('.ep-zoom')) return;
    if (openSuggId) setOpenSuggId(null);
    setSelectedId(null);
    panRef.current = { pointer: e.pointerId, startX: e.clientX, startY: e.clientY, origin: viewNow.current };
  };

  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType === 'touch' && touchesRef.current.has(e.pointerId)) {
        touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinchRef.current && touchesRef.current.size >= 2) {
          const pts = [...touchesRef.current.values()];
          const rect = viewRef.current?.getBoundingClientRect();
          const ox = rect?.left ?? 0;
          const oy = rect?.top ?? 0;
          const center = { x: (pts[0]!.x + pts[1]!.x) / 2 - ox, y: (pts[0]!.y + pts[1]!.y) / 2 - oy };
          const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
          setUserView(pinchMapView(pinchRef.current, center, dist));
          return;
        }
      }
      const resize = resizeRef.current;
      if (resize && e.pointerId === resize.pointer) {
        const dx = e.clientX - resize.startX;
        if (!resize.moved && Math.abs(dx) >= 1) resize.moved = true;
        const zoom = viewNow.current.zoom;
        const nextW = v2.clampTaskCardWidth(resize.startWidth + dx / zoom);
        if (nextW !== resize.currentWidth) {
          resize.currentWidth = nextW;
          setResizeWidth({ id: resize.id, width: nextW });
        }
        return;
      }
      const drag = dragRef.current;
      if (drag && e.pointerId === drag.pointer) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (!drag.moved && Math.hypot(dx, dy) < DRAG_SLOP) return;
        drag.moved = true;
        const zoom = viewNow.current.zoom;
        setDragPlace({ id: drag.id, at: { x: drag.origin.x + dx / zoom, y: drag.origin.y + dy / zoom } });
        return;
      }
      const p = panRef.current;
      if (p && e.pointerId === p.pointer) {
        setUserView(panMap(p.origin, e.clientX - p.startX, e.clientY - p.startY));
      }
    };
    const finishPointer = (e: globalThis.PointerEvent, commit: boolean) => {
      if (touchesRef.current.delete(e.pointerId) && touchesRef.current.size < 2) {
        pinchRef.current = null;
      }
      const resize = resizeRef.current;
      if (resize && e.pointerId === resize.pointer) {
        resizeRef.current = null;
        setResizeWidth(null);
        if (resize.moved) {
          suppressClick.current = true;
          if (commit && resize.currentWidth !== resize.startWidth) {
            commitCardResize(resize.id, resize.startWidth, resize.currentWidth, resize.startHeight);
          }
          window.setTimeout(() => {
            suppressClick.current = false;
          }, 0);
        }
      }
      const drag = dragRef.current;
      if (drag && e.pointerId === drag.pointer) {
        dragRef.current = null;
        if (drag.moved) {
          suppressClick.current = true;
          if (commit) {
            const zoom = viewNow.current.zoom;
            const x = drag.origin.x + (e.clientX - drag.startX) / zoom;
            const y = drag.origin.y + (e.clientY - drag.startY) / zoom;
            v2.setTaskPlace(doc, drag.id, Math.max(0, x), Math.max(0, y));
          }
          // A click event follows pointerup on the same card; let it through on the next press.
          window.setTimeout(() => {
            suppressClick.current = false;
          }, 0);
        }
        setDragPlace(null);
      }
      if (panRef.current && e.pointerId === panRef.current.pointer) panRef.current = null;
    };
    const onUp = (e: globalThis.PointerEvent) => finishPointer(e, true);
    const onCancel = (e: globalThis.PointerEvent) => finishPointer(e, false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [commitCardResize, doc, viewRef]);

  // Ctrl/⌘ + wheel and trackpad pinch zoom the map around the pointer; a plain wheel or two-finger
  // scroll pans it. The listener is not passive, so the browser never zooms the whole page here.
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        zoomTo(viewNow.current.zoom * wheelZoomFactor(e.deltaY, e.deltaMode), local(e));
        return;
      }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
      const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
      setUserView(panMap(viewNow.current, -dx * unit, -dy * unit));
    };
    // Safari sends trackpad pinch as gesture events, not ctrl + wheel.
    let gestureStart = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStart = viewNow.current.zoom;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale?: number; clientX?: number; clientY?: number };
      const at = g.clientX !== undefined && g.clientY !== undefined ? local({ clientX: g.clientX, clientY: g.clientY }) : undefined;
      zoomTo(gestureStart * (g.scale ?? 1), at);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('gesturestart', onGestureStart, { passive: false } as AddEventListenerOptions);
    el.addEventListener('gesturechange', onGestureChange, { passive: false } as AddEventListenerOptions);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', onGestureStart);
      el.removeEventListener('gesturechange', onGestureChange);
    };
  }, [viewRef, zoomTo]);

  // ⌘/Ctrl + = / - / 0 zoom the map (not the page) while the epic board is shown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = mapZoomKey(e);
      if (!action || isTypingTarget(e.target)) return;
      e.preventDefault();
      if (action === 'in') zoomIn();
      else if (action === 'out') zoomOut();
      else zoomFit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomIn, zoomOut, zoomFit]);

  return (
    <section className="ep-map" aria-label="Task map" data-testid="task-map">
      <div className="ep-map-head">
        <b className="ep-map-title">Task map</b>
        <span className="ep-mu">Arrows mean &quot;must be done before&quot;. Click a task to open its board.</span>
        {deprecatedIds.size > 0 && (
          <label className="dp-toggle" data-testid="show-deprecated">
            <input type="checkbox" checked={showDeprecated} onChange={(e) => setShowDeprecated(e.target.checked)} />
            Show deprecated ({deprecatedIds.size})
          </label>
        )}
      </div>

      <div
        ref={viewRef}
        className="ep-map-view"
        data-testid="task-map-view"
        data-zoom={view.zoom.toFixed(3)}
        onPointerDown={startPan}
      >
        <div
          className="ep-map-stage"
          style={{
            width: extent.width,
            height: extent.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          }}
        >
          {boxes.map((b) => {
            const s = storylines.info[b.key];
            const complete = !!s && s.total > 0 && s.done === s.total;
            return (
              <div
                key={b.key}
                className={`ep-storyline${complete ? ' is-complete' : ''}`}
                data-storyline={b.key}
                style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
              >
                <div className="ep-storyline-head">
                  <span className="ep-storyline-key">{b.key}</span>
                  <b className="ep-storyline-title">{s?.title ?? b.key}</b>
                  {s && s.total > 0 && (
                    <span className="ep-storyline-progress" data-testid={`storyline-progress-${b.key}`}>
                      {s.done} of {s.total} done
                    </span>
                  )}
                </div>
                {s?.meaning && <p className="ep-storyline-meaning">{s.meaning}</p>}
              </div>
            );
          })}

          <svg className="ep-map-arrows" width={extent.width} height={extent.height} aria-hidden="true">
            <defs>
              {arrowColors.map((color) => (
                <marker
                  key={color}
                  id={arrowMarkerId(color)}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M0 0L10 5L0 10z" fill={color} />
                </marker>
              ))}
              <marker id="ep-ahg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L10 5L0 10z" fill="#8a8983" />
              </marker>
            </defs>
            {arrows.map((a) =>
              deprecatedLinkIds.has(a.id) ? (
                <path key={a.id} d={a.d} data-link={a.id} data-state={a.state} data-deprecated="true" stroke="#c4c3bd" strokeWidth={1.4} strokeDasharray="3 4" fill="none" markerEnd="url(#ep-ahg)" />
              ) : (
                <path
                  key={a.id}
                  d={a.d}
                  data-link={a.id}
                  data-state={a.state}
                  data-from={a.from}
                  stroke={a.color}
                  strokeWidth={1.6}
                  strokeDasharray={a.state === 'proposed' ? '5 4' : undefined}
                  fill="none"
                  markerEnd={`url(#${arrowMarkerId(a.color)})`}
                />
              ),
            )}
          </svg>

          {state.tasks.map((task) => {
            const p = places[task.id];
            if (!p) return null;
            const cardW = widths[task.id] ?? TASK_CARD_W;
            const isDragging = dragPlace?.id === task.id;
            const isResizing = resizeWidth?.id === task.id;
            const isSelected = selectedId === task.id;
            const resizeWhy = layoutPermWhy(task.id);
            const canResize = !task.deprecated && !resizeWhy;
            const hasSavedSize = typeof fullState.taskSizes[task.id] === 'number';
            const slotClass = [
              'ep-node-slot',
              task.deprecated ? 'is-deprecated' : '',
              isSelected ? 'is-selected' : '',
              isDragging ? 'is-dragging' : '',
              isResizing ? 'is-resizing' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={task.id}
                ref={measure(task.id)}
                data-map-task={task.id}
                data-deprecated={task.deprecated ? 'true' : undefined}
                data-selected={isSelected ? 'true' : undefined}
                data-resizing={isResizing ? 'true' : undefined}
                className={slotClass}
                style={{ left: p.x, top: p.y, width: cardW }}
              >
                <TaskCard
                  state={state}
                  task={task}
                  onOpen={openTask}
                  onPointerDown={startCardDrag(task.id)}
                  dragging={dragPlace?.id === task.id}
                  resizing={isResizing}
                  thumbScale={thumbScale}
                  cardWidth={cardW}
                  canvasZoom={view.zoom}
                  canResize={canResize}
                  onStartResize={startCardResize}
                  onResizeKey={handleResizeKey}
                  onResetSize={handleResetSize}
                />
                {task.deprecated ? (
                  <DeprecatedCardNote doc={doc} state={fullState} task={task} actor={actor} onOpenTask={onOpenTask} />
                ) : (
                  <TaskCardMenu
                    task={task}
                    onDeprecate={() => setDeprecating(task.id)}
                    disabledWhy={deprecatePermWhy(task.id)}
                    hasSavedSize={hasSavedSize}
                    onResetSize={() => handleResetSize(task.id)}
                    resetSizeDisabledWhy={resizeWhy}
                  />
                )}
              </div>
            );
          })}

          {suggestions.map((s) => {
            const { link, mode, x, y, width, height } = s;
            if (deprecatedIds.has(link.from) || deprecatedIds.has(link.to)) return null;
            const fromTitle = taskById.get(link.from)?.title ?? link.from;
            const toTitle = taskById.get(link.to)?.title ?? link.to;
            const suggester = link.byAgent ? `${link.by}'s agent` : link.by;
            const problem = linkProblemFor(link);
            const confirmDisabled = !confirmPerm.ok || problem !== null;
            const confirmReason = !confirmPerm.ok ? confirmPerm.why : (problem ?? undefined);
            const rejectReason = confirmPerm.ok ? undefined : confirmPerm.why;
            const isOpen = mode === 'dot' && openSuggId === link.id;
            const lineColor = arrowColorById.get(link.id) ?? v2.fallbackTaskColor(link.from);
            const tint = { '--ep-line': lineColor } as CSSProperties;

            const boxContent = (
              <>
                <span className="ep-sugg-text">
                  <b>Suggested link</b> by {suggester}: {fromTitle}{' '}
                  <ArrowRightIcon size={11} className="ep-inline-icon" />
                  <span className="v2-sr-only">before</span> {toTitle}
                </span>
                <div className="ep-sugg-actions">
                  <button
                    type="button"
                    className="v2-btn v2-btn-sm v2-btn-primary"
                    disabled={confirmDisabled}
                    title={confirmReason}
                    onClick={() => {
                      handleConfirmLink(link);
                      setOpenSuggId(null);
                    }}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="v2-btn v2-btn-sm"
                    disabled={!confirmPerm.ok}
                    title={rejectReason}
                    onClick={() => {
                      handleRejectLink(link.id);
                      setOpenSuggId(null);
                    }}
                  >
                    No
                  </button>
                </div>
              </>
            );

            if (mode === 'dot') {
              const popX = Math.max(4, Math.round(x + width / 2 - SUGGESTION_W / 2));
              const popY = Math.round(y + height + 6);
              return (
                <div key={link.id}>
                  <button
                    type="button"
                    className={`ep-sugg-dot${isOpen ? ' is-open' : ''}`}
                    style={{ ...tint, left: x, top: y, width, height }}
                    data-testid={`proposed-link-dot-${link.id}`}
                    aria-label={`Suggested link: ${fromTitle} before ${toTitle}`}
                    aria-expanded={isOpen}
                    title={`Suggested link: ${fromTitle} before ${toTitle}`}
                    onClick={() => setOpenSuggId(isOpen ? null : link.id)}
                  >
                    <QuestionIcon size={13} />
                  </button>
                  {isOpen && (
                    <div
                      className="ep-sugg is-popover"
                      style={{ ...tint, left: popX, top: popY, width: SUGGESTION_W }}
                      data-testid={`proposed-link-${link.id}`}
                    >
                      {boxContent}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div
                key={link.id}
                className="ep-sugg"
                style={{ ...tint, left: x, top: y, width }}
                data-testid={`proposed-link-${link.id}`}
              >
                {boxContent}
              </div>
            );
          })}
        </div>

        {undoToast && (
          <div
            className="ep-arrange-toast"
            role="status"
            aria-live="polite"
            data-testid={undoToast.kind === 'arrange' ? 'map-arrange-toast' : 'map-resize-toast'}
          >
            <span>{undoToast.kind === 'arrange' ? 'Arranged' : 'Resized'}</span>
            <span className="ep-toast-dot" aria-hidden="true">·</span>
            <button
              type="button"
              className="ep-toast-undo"
              data-testid={undoToast.kind === 'arrange' ? 'map-arrange-undo' : 'map-resize-undo'}
              onClick={handleUndoToast}
            >
              Undo
            </button>
          </div>
        )}

        <ZoomPill
          className="ep-zoom"
          zoom={view.zoom}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onFit={zoomFit}
          ariaLabel="Map controls"
          fitLabel="Fit the map"
          testIdPrefix="map-zoom"
          maxZoom={EPIC_MAP_MAX_ZOOM}
          leading={
            <>
              <button
                type="button"
                className="ep-zoom-arrange"
                data-testid="map-arrange"
                disabled={!actor || state.tasks.length === 0}
                title={!actor ? READ_ONLY_WHY : 'Arrange the map so the order reads left to right'}
                onClick={handleArrange}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="1.5" y="5.5" width="4" height="5" rx="1" />
                  <rect x="10.5" y="2" width="4" height="4.5" rx="1" />
                  <rect x="10.5" y="9.5" width="4" height="4.5" rx="1" />
                  <path d="M5.5 8h2.5M8 4.25v7.5M8 4.25h2.5M8 11.75h2.5" />
                </svg>
                <span>Arrange</span>
              </button>
              <span className="ep-zoom-sep" aria-hidden="true" />
            </>
          }
        />
      </div>

      <div className="ep-legend" data-testid="map-legend" aria-label="Map legend">
        <OrderStrip state={activeState} onOpenTask={onOpenTask} />
        <span className="ep-legend-item">
          <svg width="28" height="8" aria-hidden="true">
            <path d="M0 4h26" stroke="#1d1d1f" strokeWidth="1.6" />
          </svg>
          Must be done before
        </span>
        <span className="ep-legend-item">
          <svg width="28" height="8" aria-hidden="true">
            <path d="M0 4h26" stroke="#8a8983" strokeWidth="1.6" strokeDasharray="5 4" />
          </svg>
          Suggested, not confirmed
        </span>
        <span className="ep-legend-item ep-mu">Each line has the colour of the task it starts from</span>
      </div>
      {deprecatingTask && (
        <DeprecateTaskDialog doc={doc} state={fullState} task={deprecatingTask} actor={actor} onClose={() => setDeprecating(null)} />
      )}
    </section>
  );
}
