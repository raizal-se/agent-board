import { v2 } from '@agent-board/model';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type * as Y from 'yjs';
import { ArrowRightIcon } from './icons';
import { buildMapArrows, layoutTaskMap, mapExtent, placeSuggestions, type Point } from './mapScene';
import {
  clampZoom,
  fitMapView,
  isTypingTarget,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  MAP_ZOOM_STEP,
  mapZoomKey,
  panMap,
  wheelZoomFactor,
  zoomMapAt,
  type MapView,
  type Size,
} from './mapView';
import { OrderStrip } from './OrderStrip';
import { TASK_CARD_W, TaskCard } from './TaskCard';
import { canActor } from './viewer';

/** A press that moves less than this is a click (opens the task), not a drag. */
const DRAG_SLOP = 4;

interface CardDrag {
  id: string;
  pointer: number;
  startX: number;
  startY: number;
  origin: Point;
  moved: boolean;
}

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

export function TaskMapCanvas({
  doc,
  state,
  actor,
  onOpenTask,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  onOpenTask: (taskId: string) => void;
}) {
  const { heights, measure } = useCardHeights();
  const basePlaces = useMemo(() => layoutTaskMap(state), [state]);

  // While a card is dragged its place is local; it is written once, on release.
  const [dragPlace, setDragPlace] = useState<{ id: string; at: Point } | null>(null);
  const places = useMemo(
    () => (dragPlace ? { ...basePlaces, [dragPlace.id]: dragPlace.at } : basePlaces),
    [basePlaces, dragPlace],
  );

  const arrows = useMemo(() => buildMapArrows(state, places, heights), [state, places, heights]);
  const suggestions = useMemo(() => placeSuggestions(state, places, heights), [state, places, heights]);
  const extent = useMemo(() => mapExtent(basePlaces, placeSuggestions(state, basePlaces, heights), heights), [state, basePlaces, heights]);
  const { viewRef, size } = useViewSize();

  // The map follows the fit (as the window or map changes) until a person zooms or pans it.
  const fit = useMemo(() => (size ? fitMapView(extent, size) : { x: 0, y: 0, zoom: 1 }), [extent, size]);
  const [userView, setUserView] = useState<MapView | null>(null);
  const view = userView ?? fit;
  const viewNow = useRef(view);
  viewNow.current = view;
  const sizeNow = useRef(size);
  sizeNow.current = size;

  const zoomTo = useCallback((zoom: number, at?: { x: number; y: number }) => {
    const s = sizeNow.current;
    const point = at ?? { x: (s?.width ?? 0) / 2, y: (s?.height ?? 0) / 2 };
    setUserView(zoomMapAt(viewNow.current, zoom, point));
  }, []);
  const zoomIn = useCallback(() => zoomTo(viewNow.current.zoom * MAP_ZOOM_STEP), [zoomTo]);
  const zoomOut = useCallback(() => zoomTo(viewNow.current.zoom / MAP_ZOOM_STEP), [zoomTo]);
  const zoomFit = useCallback(() => setUserView(null), []);

  const panRef = useRef<Pan | null>(null);
  const dragRef = useRef<CardDrag | null>(null);
  const suppressClick = useRef(false);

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
    if (!actor || e.button !== 0) return;
    const origin = places[id];
    if (!origin) return;
    e.stopPropagation();
    suppressClick.current = false;
    dragRef.current = { id, pointer: e.pointerId, startX: e.clientX, startY: e.clientY, origin, moved: false };
  };

  // Pan: drag the empty map.
  const startPan = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, .ep-node, .ep-sugg, .ep-legend')) return;
    if (target.closest('.ep-zoom')) return;
    panRef.current = { pointer: e.pointerId, startX: e.clientX, startY: e.clientY, origin: viewNow.current };
  };

  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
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
    const onUp = (e: globalThis.PointerEvent) => {
      const drag = dragRef.current;
      if (drag && e.pointerId === drag.pointer) {
        dragRef.current = null;
        if (drag.moved) {
          suppressClick.current = true;
          const zoom = viewNow.current.zoom;
          const x = drag.origin.x + (e.clientX - drag.startX) / zoom;
          const y = drag.origin.y + (e.clientY - drag.startY) / zoom;
          v2.setTaskPlace(doc, drag.id, Math.max(0, x), Math.max(0, y));
          // A click event follows pointerup on the same card; let it through on the next press.
          window.setTimeout(() => {
            suppressClick.current = false;
          }, 0);
        }
        setDragPlace(null);
      }
      if (panRef.current && e.pointerId === panRef.current.pointer) panRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [doc]);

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

  const percent = Math.round(view.zoom * 100);
  const atMin = view.zoom <= clampZoom(MAP_MIN_ZOOM) + 1e-6;
  const atMax = view.zoom >= MAP_MAX_ZOOM - 1e-6;

  return (
    <section className="ep-map" aria-label="Task map" data-testid="task-map">
      <div className="ep-map-head">
        <b className="ep-map-title">Task map</b>
        <span className="ep-mu">Arrows mean &quot;must be done before&quot;. Click a task to open its board.</span>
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
          <svg className="ep-map-arrows" width={extent.width} height={extent.height} aria-hidden="true">
            <defs>
              <marker id="ep-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L10 5L0 10z" fill="#1d1d1f" />
              </marker>
              <marker id="ep-ahg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L10 5L0 10z" fill="#8a8983" />
              </marker>
            </defs>
            {arrows.map((a) =>
              a.state === 'proposed' ? (
                <path
                  key={a.id}
                  d={a.d}
                  data-link={a.id}
                  data-state={a.state}
                  stroke="#8a8983"
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                  fill="none"
                  markerEnd="url(#ep-ahg)"
                />
              ) : (
                <path
                  key={a.id}
                  d={a.d}
                  data-link={a.id}
                  data-state={a.state}
                  stroke="#1d1d1f"
                  strokeWidth={1.6}
                  fill="none"
                  markerEnd="url(#ep-ah)"
                />
              ),
            )}
          </svg>

          {state.tasks.map((task) => {
            const p = places[task.id];
            if (!p) return null;
            return (
              <div
                key={task.id}
                ref={measure(task.id)}
                data-map-task={task.id}
                className="ep-node-slot"
                style={{ left: p.x, top: p.y, width: TASK_CARD_W }}
              >
                <TaskCard
                  state={state}
                  task={task}
                  onOpen={openTask}
                  onPointerDown={startCardDrag(task.id)}
                  dragging={dragPlace?.id === task.id}
                />
              </div>
            );
          })}

          {suggestions.map(({ link, x, y }) => {
            const fromTitle = taskById.get(link.from)?.title ?? link.from;
            const toTitle = taskById.get(link.to)?.title ?? link.to;
            const suggester = link.byAgent ? `${link.by}'s agent` : link.by;
            const problem = linkProblemFor(link);
            const confirmDisabled = !confirmPerm.ok || problem !== null;
            const confirmReason = !confirmPerm.ok ? confirmPerm.why : (problem ?? undefined);
            const rejectReason = confirmPerm.ok ? undefined : confirmPerm.why;
            return (
              <div
                key={link.id}
                className="ep-sugg"
                style={{ left: x, top: y, width: TASK_CARD_W }}
                data-testid={`proposed-link-${link.id}`}
              >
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
                    onClick={() => handleConfirmLink(link)}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="v2-btn v2-btn-sm"
                    disabled={!confirmPerm.ok}
                    title={rejectReason}
                    onClick={() => handleRejectLink(link.id)}
                  >
                    No
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="ep-zoom" role="group" aria-label="Map zoom" data-testid="map-zoom">
          <button
            type="button"
            className="ep-zoom-btn"
            aria-label="Zoom out"
            title="Zoom out (⌘ −)"
            data-testid="map-zoom-out"
            disabled={atMin}
            onClick={zoomOut}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className="ep-zoom-pct"
            aria-label={`Zoom ${percent}%, fit the map`}
            title="Fit the map (⌘ 0)"
            data-testid="map-zoom-fit"
            onClick={zoomFit}
          >
            {percent}%
          </button>
          <button
            type="button"
            className="ep-zoom-btn"
            aria-label="Zoom in"
            title="Zoom in (⌘ =)"
            data-testid="map-zoom-in"
            disabled={atMax}
            onClick={zoomIn}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 6h8M6 2v8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="ep-legend" data-testid="map-legend" aria-label="Map legend">
        <OrderStrip state={state} onOpenTask={onOpenTask} />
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
      </div>
    </section>
  );
}
