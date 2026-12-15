import { v2 } from '@agent-board/model';
import { CaptureUpdateAction, Excalidraw, MainMenu } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawEmbeddableElement, NonDeleted } from '@excalidraw/excalidraw/element/types';
import type { AppState, ExcalidrawImperativeAPI, ExcalidrawInitialDataState, NormalizedZoomValue, Zoom } from '@excalidraw/excalidraw/types';
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type * as Y from 'yjs';
import { HTML_SANDBOX } from '../../blocks/HtmlBlock';
import { MarkdownBody } from '../../blocks/MarkdownBlock';
import { selectedIds, undoActivation, type ActivationState } from '../../canvas/activation';
import { EMBED_SCHEME, FONT_HELVETICA, type El } from '../../canvas/elements';
import { contentBounds, fitTop, inView, type Bounds, type Fit, type ViewSpace } from '../../canvas/fit';
import {
  clampCanvasView,
  clampFit,
  isTypingTarget,
  MAP_ZOOM_STEP,
  mapZoomKey,
  panCanvas,
  zoomCanvasAt,
  type CanvasView,
} from '../canvasZoom';
import { useEpic } from '../state';
import { ZoomPill } from '../ZoomPill';
import {
  clickFraction,
  ComponentEmbed,
  type ComponentClickContext,
  type ComponentOverlayContext,
} from './ComponentEmbed';
import { CheckIcon, CloseIcon, ComponentTypeIcon, DotsIcon, MinusIcon, QuestionIcon } from './icons';
import { MermaidDiagram } from './MermaidDiagram';
import { buildTaskScene, COMPONENT_EMBED_KIND, liveComponentsOf, type LiveComponent } from './scene';
import './task.css';

/** Below this zoom component cards are hard to read; then the view shows the pinned component alone. */
export const READABLE_FOCUS_ZOOM = 0.65;

/**
 * The view that shows the pinned component next to the thread panel: every component when they
 * all fit at a readable zoom, else the pinned component alone.
 */
export function focusFit(all: Bounds | null, focus: Bounds, space: ViewSpace): Fit {
  const allFit = all ? clampFit(fitTop(all, space), all, space) : null;
  return allFit && allFit.zoom >= READABLE_FOCUS_ZOOM ? allFit : clampFit(fitTop(focus, space), focus, space);
}

export interface CanvasOverlayContext {
  task: v2.Task;
  state: v2.EpicState;
}

export interface TaskCanvasProps {
  doc: Y.Doc;
  taskId: string;
  /**
   * Optional override for the cover component id.
   * Defaults to `v2.coverOf(state, taskId)`.
   */
  coverId?: string | null;
  /** Track F hook: renders pins or annotations inside each component's content surface. */
  renderComponentOverlay?: (ctx: ComponentOverlayContext) => ReactNode;
  /** Track F hook: called with 0..1 content-box fractions (fx, fy) when a person clicks a component surface. */
  onComponentClick?: (ctx: ComponentClickContext) => void;
  /** Track F hook: renders a canvas-level panel (for example, the open thread panel) docked beside the canvas. */
  renderOverlay?: (ctx: CanvasOverlayContext) => ReactNode;
  /** Component id to keep visible next to the open thread panel (e.g. the pinned component). */
  focusedComponentId?: string | null;
  /**
   * Room taken by floating chrome over the canvas (TaskBoard's order strip, summary panel on the
   * left, threads rail on the right and legend), kept clear when fitting the components. While the
   * thread panel is open only the left side is kept clear (the panel takes the right).
   */
  chrome?: Chrome;
}

export interface Chrome {
  top: number;
  right: number;
  bottom: number;
  left?: number;
}

const NO_CHROME: Chrome = { top: 24, right: 0, bottom: 72 };

/**
 * The fit for a space that starts `left` px in from the stage's left edge. Excalidraw maps a scene
 * point to the screen as (point + scroll) * zoom, so moving the space right adds left / zoom.
 */
export function insetFit(fit: Fit, left: number): Fit {
  return left ? { ...fit, scrollX: fit.scrollX + left / fit.zoom } : fit;
}

/** A view (scroll and zoom) as seen from a space that starts `left` px in from the stage's left. */
export function insetView<V extends { scrollX: number; zoom: number; width: number }>(view: V, left: number): V {
  return left ? { ...view, scrollX: view.scrollX - left / view.zoom, width: view.width - left } : view;
}

interface TaskEmbedsValue {
  items: ReadonlyMap<string, LiveComponent>;
  leases: Readonly<Record<string, v2.Lease>>;
  coverId: string | null;
  manualCoverId: string | null;
  onSetCover: (componentId: string | null) => void;
  onOpen: (component: v2.Component) => void;
  renderComponentOverlay?: (ctx: ComponentOverlayContext) => ReactNode;
  onComponentClick?: (ctx: ComponentClickContext) => void;
}

const TaskEmbedsContext = createContext<TaskEmbedsValue | null>(null);

const TaskEmbedNode = memo(function TaskEmbedNode({ id }: { id: string }) {
  const ctx = useContext(TaskEmbedsContext);
  const item = ctx?.items.get(id);
  if (!ctx || !item) return null;
  return (
    <ComponentEmbed
      component={item.component}
      version={item.version}
      isCover={ctx.coverId === item.component.id}
      isManualCover={ctx.manualCoverId === item.component.id}
      lease={ctx.leases[item.component.id] ?? null}
      onSetCover={ctx.onSetCover}
      onOpen={ctx.onOpen}
      renderOverlay={ctx.renderComponentOverlay}
      onSurfaceClick={ctx.onComponentClick}
    />
  );
});

const UI_OPTIONS = {
  canvasActions: {
    changeViewBackgroundColor: false,
    clearCanvas: false,
    export: false as const,
    loadScene: false,
    saveToActiveFile: false,
    toggleTheme: null,
    saveAsImage: false,
  },
  tools: { image: false },
};

const validateEmbeddable = (link: string) => link.startsWith(EMBED_SCHEME);

const preventLinkOpen = (_el: unknown, e: { preventDefault(): void }) => e.preventDefault();

const renderEmbeddable = (el: NonDeleted<ExcalidrawEmbeddableElement>) => {
  const kind = (el.customData as { ab?: unknown } | undefined)?.ab;
  return kind === COMPONENT_EMBED_KIND ? <TaskEmbedNode id={el.id} /> : null;
};

/** Full-size view when a person opens a component from the task canvas. */
function ComponentFullView({
  item,
  onClose,
  renderOverlay,
  onSurfaceClick,
}: {
  item: LiveComponent;
  onClose: () => void;
  renderOverlay?: (ctx: ComponentOverlayContext) => ReactNode;
  onSurfaceClick?: (ctx: ComponentClickContext) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { component, version } = item;
  return (
    <div className="v2-modal-backdrop" role="dialog" aria-modal="true" aria-label={component.title} onClick={onClose}>
      <div className="v2-modal" onClick={(e) => e.stopPropagation()}>
        <header className="v2-modal-head">
          <span className="v2-modal-title">
            <ComponentTypeIcon type={component.type} size={16} />
            <strong>{component.title}</strong>
            <span className="v2-modal-file">{component.file}</span>
          </span>
          <button type="button" className="v2-btn-subtle" onClick={onClose} aria-label="Close">
            <CloseIcon size={14} />
            <span>Close</span>
          </button>
        </header>
        <div
          className="v2-modal-body"
          onClick={(event) => {
            if (!onSurfaceClick) return;
            const { fx, fy } = clickFraction(event, event.currentTarget.getBoundingClientRect());
            onSurfaceClick({ component, fx, fy, event });
          }}
        >
          {component.type === 'page' && (
            <iframe className="v2-full-iframe" title={component.title} sandbox={HTML_SANDBOX} srcDoc={version.text} />
          )}
          {component.type === 'diagram' && <MermaidDiagram text={version.text} />}
          {component.type === 'markdown' && <MarkdownBody text={version.text} />}
          {renderOverlay && <div className="v2-component-overlay">{renderOverlay({ component, version })}</div>}
        </div>
      </div>
    </div>
  );
}

/**
 * The view that fits every component into the canvas, clear of the floating chrome (order strip on
 * top, summary on the left, threads on the right, legend below). Null when the stage has no size yet.
 */
function chromeFit(api: ExcalidrawImperativeAPI, stage: HTMLElement | null, chrome: Chrome): Fit | null {
  const els = (api.getSceneElements() as unknown as readonly El[]).filter((e) => !e.isDeleted);
  const bounds = contentBounds(els);
  if (!bounds) return null;
  const app = api.getAppState();
  const rect = stage?.getBoundingClientRect();
  const width = rect && rect.width > 0 ? rect.width : app.width;
  const height = rect && rect.height > 0 ? rect.height : app.height;
  if (width <= 0 || height <= 0) return null;
  const left = chrome.left ?? 0;
  const space = { width: Math.max(1, width - left - chrome.right), height, top: chrome.top, pad: 24, bottom: chrome.bottom };
  return insetFit(clampFit(fitTop(bounds, space), bounds, space), left);
}

function stageSize(api: ExcalidrawImperativeAPI, stage: HTMLElement | null): { width: number; height: number } {
  const app = api.getAppState();
  const rect = stage?.getBoundingClientRect();
  return {
    width: rect && rect.width > 0 ? rect.width : app.width,
    height: rect && rect.height > 0 ? rect.height : app.height,
  };
}

interface EmptyPan {
  pointerId: number;
  startX: number;
  startY: number;
  origin: CanvasView;
}

function applyFit(api: ExcalidrawImperativeAPI, fit: Fit) {
  api.updateScene({
    appState: { scrollX: fit.scrollX, scrollY: fit.scrollY, zoom: { value: fit.zoom as NormalizedZoomValue } },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}

function showsFit(api: ExcalidrawImperativeAPI, fit: Fit): boolean {
  const app = api.getAppState();
  return Math.abs(app.scrollX - fit.scrollX) < 0.5 && Math.abs(app.scrollY - fit.scrollY) < 0.5 && Math.abs(app.zoom.value - fit.zoom) < 0.001;
}

/** Fits the view now; null when the stage has no size yet. */
function fitToChrome(api: ExcalidrawImperativeAPI, stage: HTMLElement | null, chrome: Chrome): Fit | null {
  const fit = chromeFit(api, stage, chrome);
  if (fit && !showsFit(api, fit)) applyFit(api, fit);
  return fit;
}

/**
 * Excalidraw canvas for a single v2 task board (E1).
 * Components are rendered as live embeds; Track F mounts thread pins via `renderComponentOverlay`
 * and `onComponentClick`, and the thread panel via `renderOverlay`.
 */
export function TaskCanvas({
  doc,
  taskId,
  coverId,
  renderComponentOverlay,
  onComponentClick,
  renderOverlay,
  focusedComponentId,
  chrome = NO_CHROME,
}: TaskCanvasProps) {
  const state = useEpic(doc);
  const task = state.tasks.find((t) => t.id === taskId) ?? null;
  const live = useMemo(() => liveComponentsOf(state, taskId), [state, taskId]);
  const byId = useMemo(() => new Map(live.map((item) => [item.component.id, item])), [live]);

  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const syncZoom = useCallback((next: number) => {
    setZoom((prev) => (Math.abs(prev - next) < 1e-6 ? prev : next));
  }, []);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastSelected = useRef<Record<string, true>>({});
  const fittedTask = useRef<string | null>(null);
  const lastValidView = useRef<CanvasView | null>(null);
  const panRef = useRef<EmptyPan | null>(null);
  const activePointers = useRef(new Set<number>());

  const overlayNode = task && renderOverlay ? renderOverlay({ task, state }) : null;
  const hasOverlay = overlayNode !== null;

  const resolvedCover = coverId !== undefined ? coverId : v2.coverOf(state, taskId);
  const manualCoverId = task?.cover ?? null;

  const onSetCover = useCallback(
    (componentId: string | null) => {
      v2.setCover(doc, taskId, componentId);
    },
    [doc, taskId],
  );

  const onOpen = useCallback((component: v2.Component) => {
    setOpenId(component.id);
  }, []);

  const initialData = useMemo<ExcalidrawInitialDataState>(
    () => ({
      elements: buildTaskScene(live, new Map()) as unknown as ExcalidrawElement[],
      appState: {
        // Transparent: the board's CSS dot grid shows through, as in the design.
        viewBackgroundColor: 'transparent',
        currentItemRoughness: 0,
        currentItemFontFamily: FONT_HELVETICA,
        currentItemStrokeColor: '#1f1f1c',
        objectsSnapModeEnabled: false,
      },
    }),
    // Initial scene is built once per task mount; subsequent updates go through `api.updateScene`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [taskId],
  );

  useEffect(() => {
    apiRef.current = api;
    if (!api) return;
    const current = api.getSceneElements() as unknown as readonly El[];
    const existing = new Map<string, Pick<El, 'x' | 'y' | 'width' | 'height'>>();
    const freeDrawing: El[] = [];
    for (const el of current) {
      if (el.isDeleted) continue;
      if ((el.customData as { ab?: unknown } | undefined)?.ab === COMPONENT_EMBED_KIND) {
        existing.set(el.id, { x: el.x, y: el.y, width: el.width, height: el.height });
      } else {
        freeDrawing.push(el);
      }
    }
    const next = [...buildTaskScene(live, existing), ...freeDrawing];
    api.updateScene({
      elements: next as unknown as ExcalidrawElement[],
      captureUpdate: CaptureUpdateAction.NEVER,
    });
    if (fittedTask.current === taskId || next.length === 0) return;
    // The first view starts below the floating chrome. Excalidraw may not know its size yet, and
    // it sets its own scroll once its initial data has loaded, which can undo an early fit. So the
    // fit is applied each frame until the view has kept it for a few frames in a row.
    let frame = 0;
    let tries = 0;
    let held = 0;
    const tryFit = () => {
      const fit = chromeFit(api, stageRef.current, chrome);
      if (fit && showsFit(api, fit)) {
        held += 1;
        lastValidView.current = fit;
        syncZoom(fit.zoom);
      } else {
        held = 0;
        if (fit) {
          applyFit(api, fit);
          lastValidView.current = fit;
          syncZoom(fit.zoom);
        }
      }
      if (held >= 3) fittedTask.current = taskId;
      else if (++tries < 120) frame = requestAnimationFrame(tryFit);
    };
    tryFit();
    return () => cancelAnimationFrame(frame);
  }, [api, live, taskId, chrome, syncZoom]);

  // When the thread panel opens, closes or moves to another component, the canvas stage changes
  // width. Excalidraw re-measures its container, then the view moves only if the pinned component
  // is not already whole on screen: all components when they stay readable, else that component.
  useEffect(() => {
    if (!api) return;
    const frame = requestAnimationFrame(() => {
      api.refresh();
      const els = (api.getSceneElements() as unknown as readonly El[]).filter((e) => !e.isDeleted);
      if (els.length === 0) return;
      const app = api.getAppState();
      const stageRect = stageRef.current?.getBoundingClientRect();
      const width = stageRect && stageRect.width > 0 ? stageRect.width : app.width;
      const height = stageRect && stageRect.height > 0 ? stageRect.height : app.height;
      if (width <= 0 || height <= 0) return;
      const focusEl = focusedComponentId ? els.find((e) => e.id === focusedComponentId) : undefined;
      const focusBounds = focusEl ? contentBounds([focusEl]) : null;
      if (!focusBounds) {
        // Panel closed: the order strip and threads rail are back, so make sure nothing sits under them.
        if (!hasOverlay && fittedTask.current === taskId) {
          const all = contentBounds(els);
          const board = insetView(
            { scrollX: app.scrollX, scrollY: app.scrollY, zoom: app.zoom.value, width: width - chrome.right, height, top: chrome.top, bottom: chrome.bottom },
            chrome.left ?? 0,
          );
          if (all && !inView(all, board)) {
            const fit = fitToChrome(api, stageRef.current, chrome);
            if (fit) {
              lastValidView.current = fit;
              syncZoom(fit.zoom);
            }
          }
        }
        return;
      }
      // The summary panel stays on the left while the thread panel is open; keep clear of it.
      const left = chrome.left ?? 0;
      const view = insetView({ scrollX: app.scrollX, scrollY: app.scrollY, zoom: app.zoom.value, width, height, top: 0 }, left);
      if (inView(focusBounds, view)) return;
      const fit = insetFit(focusFit(contentBounds(els), focusBounds, { width: Math.max(1, width - left), height, top: 24, pad: 24 }), left);
      applyFit(api, fit);
      lastValidView.current = fit;
      syncZoom(fit.zoom);
    });
    return () => cancelAnimationFrame(frame);
  }, [api, hasOverlay, focusedComponentId, taskId, chrome, syncZoom]);

  // Empty-space drag pans the view (like the epic map), leaving component clicks/drags,
  // Shift+drag marquee selection, and two-finger touch pinch zoom intact.
  useEffect(() => {
    if (!api) return;
    const stopPan = () => {
      if (!panRef.current) return;
      panRef.current = null;
      api.resetCursor?.();
    };
    const unsubPointerDown = api.onPointerDown?.((activeTool, pointerDownState, event) => {
      if (activeTool.type !== 'selection') return;
      if (event.shiftKey) return;
      if (event.button !== 0 && event.pointerType !== 'touch') return;
      if (pointerDownState.hit.element) return;
      if (pointerDownState.resize.isResizing) return;
      if (pointerDownState.scrollbars.isOverEither) return;
      if (activePointers.current.size > 1) return;

      const app = api.getAppState();
      // Cancel Excalidraw's marquee box so dragging over components never selects them.
      api.updateScene({
        appState: { selectionElement: null },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      api.setCursor?.('grabbing');
      panRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        origin: { scrollX: app.scrollX, scrollY: app.scrollY, zoom: app.zoom.value },
      };
    });

    const onWindowPointerDown = (e: PointerEvent) => {
      activePointers.current.add(e.pointerId);
      // Two fingers down: abort single-finger pan so Excalidraw's native pinch zoom takes over.
      if (activePointers.current.size > 1) stopPan();
    };
    const onWindowPointerMove = (e: PointerEvent) => {
      const pan = panRef.current;
      if (!pan || e.pointerId !== pan.pointerId) return;
      const next = panCanvas(pan.origin, e.clientX - pan.startX, e.clientY - pan.startY);
      lastValidView.current = next;
      api.updateScene({
        appState: { scrollX: next.scrollX, scrollY: next.scrollY },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };
    const onWindowPointerUp = (e: PointerEvent) => {
      activePointers.current.delete(e.pointerId);
      if (panRef.current && e.pointerId === panRef.current.pointerId) stopPan();
    };
    const onWindowBlur = () => {
      activePointers.current.clear();
      stopPan();
    };

    window.addEventListener('pointerdown', onWindowPointerDown, { capture: true });
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      unsubPointerDown?.();
      stopPan();
      window.removeEventListener('pointerdown', onWindowPointerDown, { capture: true });
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [api]);

  const zoomTo = useCallback(
    (nextZoom: number) => {
      const currentApi = apiRef.current;
      if (!currentApi) return;
      const app = currentApi.getAppState();
      const { width, height } = stageSize(currentApi, stageRef.current);
      const next = zoomCanvasAt(
        { scrollX: app.scrollX, scrollY: app.scrollY, zoom: app.zoom.value },
        nextZoom,
        { x: width / 2, y: height / 2 },
      );
      lastValidView.current = next;
      syncZoom(next.zoom);
      currentApi.updateScene({
        appState: {
          scrollX: next.scrollX,
          scrollY: next.scrollY,
          zoom: { value: next.zoom as NormalizedZoomValue },
        },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    },
    [syncZoom],
  );

  const zoomIn = useCallback(() => {
    const current = apiRef.current?.getAppState().zoom.value ?? lastValidView.current?.zoom ?? 1;
    zoomTo(current * MAP_ZOOM_STEP);
  }, [zoomTo]);

  const zoomOut = useCallback(() => {
    const current = apiRef.current?.getAppState().zoom.value ?? lastValidView.current?.zoom ?? 1;
    zoomTo(current / MAP_ZOOM_STEP);
  }, [zoomTo]);

  const zoomFit = useCallback(() => {
    const currentApi = apiRef.current;
    if (!currentApi) return;
    const effectiveChrome = hasOverlay ? { ...chrome, top: 24, right: 0 } : chrome;
    const fit = fitToChrome(currentApi, stageRef.current, effectiveChrome);
    if (!fit) return;
    lastValidView.current = fit;
    syncZoom(fit.zoom);
  }, [chrome, hasOverlay, syncZoom]);

  // ⌘/Ctrl + = / - / 0 zoom and fit the task canvas (matching the epic map), in capture phase
  // so Excalidraw's own shortcuts (100% reset on ⌘0, 10% steps) do not also fire.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = mapZoomKey(e);
      if (!action || isTypingTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      if (action === 'in') zoomIn();
      else if (action === 'out') zoomOut();
      else zoomFit();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [zoomIn, zoomOut, zoomFit]);

  const onScrollChange = useCallback(
    (scrollX: number, scrollY: number, nextZoom: Zoom) => {
      const currentApi = apiRef.current;
      const current: CanvasView = { scrollX, scrollY, zoom: nextZoom.value };
      const center = currentApi
        ? (() => {
            const { width, height } = stageSize(currentApi, stageRef.current);
            return { x: width / 2, y: height / 2 };
          })()
        : { x: 0, y: 0 };
      const corrected = clampCanvasView(current, lastValidView.current, center);
      if (corrected && currentApi) {
        lastValidView.current = corrected;
        syncZoom(corrected.zoom);
        currentApi.updateScene({
          appState: {
            scrollX: corrected.scrollX,
            scrollY: corrected.scrollY,
            zoom: { value: corrected.zoom as NormalizedZoomValue },
          },
          captureUpdate: CaptureUpdateAction.NEVER,
        });
        return;
      }
      lastValidView.current = current;
      syncZoom(nextZoom.value);
    },
    [syncZoom],
  );

  const onChange = useCallback((_elements: readonly ExcalidrawElement[], appState: AppState) => {
    const undo = undoActivation(appState as unknown as ActivationState, lastSelected.current);
    if (undo && apiRef.current) {
      apiRef.current.updateScene({ appState: undo, captureUpdate: CaptureUpdateAction.NEVER });
      return;
    }
    lastSelected.current = selectedIds(appState as unknown as ActivationState);
  }, []);

  const contextValue = useMemo<TaskEmbedsValue>(
    () => ({
      items: byId,
      leases: state.leases,
      coverId: resolvedCover,
      manualCoverId,
      onSetCover,
      onOpen,
      renderComponentOverlay,
      onComponentClick,
    }),
    [byId, state.leases, resolvedCover, manualCoverId, onSetCover, onOpen, renderComponentOverlay, onComponentClick],
  );

  const openItem = openId ? (byId.get(openId) ?? null) : null;

  return (
    <TaskEmbedsContext.Provider value={contextValue}>
      <section
        className={`v2-task-canvas${hasOverlay ? ' v2-task-canvas-with-panel' : ''}`}
        data-testid="v2-task-canvas"
        data-task-id={taskId}
        data-panel-open={hasOverlay ? 'yes' : 'no'}
      >
        <div className="v2-task-canvas-stage" ref={stageRef}>
          <Excalidraw
            key={taskId}
            excalidrawAPI={setApi}
            initialData={initialData}
            onChange={onChange}
            onScrollChange={onScrollChange}
            UIOptions={UI_OPTIONS}
            validateEmbeddable={validateEmbeddable}
            renderEmbeddable={renderEmbeddable}
            onLinkOpen={preventLinkOpen}
            aiEnabled={false}
          >
            <MainMenu>
              <MainMenu.DefaultItems.Help />
            </MainMenu>
          </Excalidraw>

          <div
            className="v2-canvas-footer"
            style={{
              left: Math.max(16, chrome.left ?? 0),
              right: hasOverlay ? 16 : Math.max(16, chrome.right),
            }}
          >
            <div className="v2-canvas-legend" data-testid="v2-canvas-legend" aria-label="Pin legend">
              <span className="v2-legend-item v2-legend-question">
                <span className="v2-legend-pin">
                  <QuestionIcon size={9} />
                </span>
                <span>Open question</span>
              </span>
              <span className="v2-legend-item v2-legend-working">
                <span className="v2-legend-pin">
                  <DotsIcon size={9} />
                </span>
                <span>Agent working</span>
              </span>
              <span className="v2-legend-item v2-legend-decided">
                <span className="v2-legend-pin">
                  <CheckIcon size={9} />
                </span>
                <span>Decided</span>
              </span>
              <span className="v2-legend-item v2-legend-resolved">
                <span className="v2-legend-pin">
                  <MinusIcon size={9} />
                </span>
                <span>Resolved</span>
              </span>
            </div>

            <ZoomPill
              className="v2-task-zoom"
              zoom={zoom}
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onFit={zoomFit}
              ariaLabel="Canvas zoom controls"
              fitLabel="Fit the board"
              testIdPrefix="task-zoom"
            />
          </div>
        </div>

        {overlayNode && (
          <div className="v2-canvas-panel-slot" data-testid="v2-canvas-panel-slot">
            {overlayNode}
          </div>
        )}

        {openItem && (
          <ComponentFullView
            item={openItem}
            onClose={() => setOpenId(null)}
            renderOverlay={renderComponentOverlay}
            onSurfaceClick={onComponentClick}
          />
        )}
      </section>
    </TaskEmbedsContext.Provider>
  );
}
