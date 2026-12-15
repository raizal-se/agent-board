import { v2 } from '@agent-board/model';
import { CaptureUpdateAction, Excalidraw } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawEmbeddableElement, NonDeleted } from '@excalidraw/excalidraw/element/types';
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types';
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { EMBED_SCHEME, FONT_HELVETICA } from '../../canvas/elements';
import { buildTaskMapScene } from './mapScene';
import { TaskCard } from './TaskCard';
import { canActor } from './viewer';

interface TaskMapContextValue {
  state: v2.EpicState;
  onOpenTask: (taskId: string) => void;
}

const TaskMapContext = createContext<TaskMapContextValue | null>(null);

const INITIAL_DATA: ExcalidrawInitialDataState = {
  appState: {
    viewBackgroundColor: '#f7f6f3',
    currentItemRoughness: 0,
    currentItemFontFamily: FONT_HELVETICA,
    currentItemStrokeColor: '#1f1f1c',
    currentItemEndArrowhead: 'arrow',
    objectsSnapModeEnabled: false,
  },
};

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

const TaskEmbed = memo(function TaskEmbed({ taskId }: { taskId: string }) {
  const ctx = useContext(TaskMapContext);
  if (!ctx) return null;
  const task = ctx.state.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  return <TaskCard state={ctx.state} task={task} onOpen={ctx.onOpenTask} />;
});

const renderEmbeddable = (el: NonDeleted<ExcalidrawEmbeddableElement>) => {
  const data = el.customData as { ab?: string; taskId?: string } | undefined;
  if (data?.ab !== 'v2-task' || !data.taskId) return null;
  return <TaskEmbed taskId={data.taskId} />;
};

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
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const draggingRef = useRef(false);
  const lastCoordsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const sceneElements = useMemo(() => buildTaskMapScene(state), [state]);
  const sceneElementsRef = useRef(sceneElements);
  sceneElementsRef.current = sceneElements;

  const applyLatestScene = useCallback(
    (targetApi: ExcalidrawImperativeAPI) => {
      const latest = sceneElementsRef.current;
      targetApi.updateScene({
        elements: latest as unknown as ExcalidrawElement[],
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      const nextCoords = new Map<string, { x: number; y: number }>();
      for (const el of latest) {
        if (el.customData?.ab === 'v2-task') {
          nextCoords.set(el.id, { x: Math.round(el.x), y: Math.round(el.y) });
        }
      }
      lastCoordsRef.current = nextCoords;
    },
    [],
  );

  useEffect(() => {
    if (!api || draggingRef.current) return;
    applyLatestScene(api);
  }, [api, sceneElements, applyLatestScene]);

  useEffect(() => {
    if (!api) return;
    const offDown = api.onPointerDown(() => {
      draggingRef.current = true;
    });
    const commitMovedCards = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      if (actor) {
        const els = api.getSceneElements();
        for (const el of els) {
          const data = el.customData as { ab?: string; taskId?: string } | undefined;
          if (data?.ab !== 'v2-task' || !data.taskId) continue;
          const rx = Math.round(el.x);
          const ry = Math.round(el.y);
          const prev = lastCoordsRef.current.get(data.taskId);
          if (!prev || prev.x !== rx || prev.y !== ry) {
            lastCoordsRef.current.set(data.taskId, { x: rx, y: ry });
            v2.setTaskPlace(doc, data.taskId, rx, ry);
          }
        }
      }
      // Re-apply latest scene after pointer-up so any remote updates arriving mid-drag are shown.
      applyLatestScene(api);
    };
    const offUp = api.onPointerUp(commitMovedCards);
    window.addEventListener('pointercancel', commitMovedCards);
    return () => {
      offDown();
      offUp();
      window.removeEventListener('pointercancel', commitMovedCards);
    };
  }, [api, doc, actor, applyLatestScene]);

  const ctxValue = useMemo<TaskMapContextValue>(
    () => ({ state, onOpenTask }),
    [state, onOpenTask],
  );

  const taskById = useMemo(() => new Map(state.tasks.map((t) => [t.id, t])), [state.tasks]);
  const proposedLinks = useMemo(() => state.links.filter((l) => l.state === 'proposed'), [state.links]);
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

  return (
    <section className="v2-map-stage" aria-label="Task map" data-testid="task-map">
      {proposedLinks.length > 0 && (
        <div className="v2-map-proposed-bar" data-testid="proposed-links-bar">
          {proposedLinks.map((link) => {
            const fromTitle = taskById.get(link.from)?.title ?? link.from;
            const toTitle = taskById.get(link.to)?.title ?? link.to;
            const suggester = link.byAgent ? `${link.by}'s agent` : link.by;
            const problem = linkProblemFor(link);
            const confirmDisabled = !confirmPerm.ok || problem !== null;
            const confirmReason = !confirmPerm.ok ? confirmPerm.why : (problem ?? undefined);
            const rejectReason = confirmPerm.ok ? undefined : confirmPerm.why;
            return (
              <div key={link.id} className="v2-proposed-box" data-testid={`proposed-link-${link.id}`}>
                <span>
                  Suggested link by {suggester}: {fromTitle} before {toTitle}
                </span>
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
            );
          })}
        </div>
      )}

      <TaskMapContext.Provider value={ctxValue}>
        <div className="v2-map-canvas">
          <Excalidraw
            excalidrawAPI={setApi}
            initialData={INITIAL_DATA}
            UIOptions={UI_OPTIONS}
            validateEmbeddable={validateEmbeddable}
            renderEmbeddable={renderEmbeddable}
            onLinkOpen={(_el, e) => e.preventDefault()}
            aiEnabled={false}
          />
        </div>
      </TaskMapContext.Provider>

      <div className="v2-map-legend" data-testid="map-legend" aria-label="Map legend">
        <span className="v2-legend-item">
          <span className="v2-legend-line" aria-hidden="true" />
          <span>Must be done before</span>
        </span>
        <span className="v2-legend-item">
          <span className="v2-legend-line is-dashed" aria-hidden="true" />
          <span>Suggested link</span>
        </span>
        <span className="v2-legend-item">
          <span className="v2-legend-dot is-approved" aria-hidden="true" />
          <span>Approved</span>
        </span>
        <span className="v2-legend-item">
          <span className="v2-legend-dot is-drafting" aria-hidden="true" />
          <span>Drafting</span>
        </span>
        <span className="v2-legend-item">
          <span className="v2-legend-dot is-question" aria-hidden="true" />
          <span>Open question</span>
        </span>
      </div>
    </section>
  );
}
