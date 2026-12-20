import { v2 } from '@agent-board/model';
import '@fontsource-variable/inter';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BoardConnection } from '../board/connection';
import { RemovedScreen } from '../peer/JoinScreen';
import { useSession } from '../peer/useSession';
import { agentsOnBoard, allAgentWork } from '../peer/words';
import { EpicBoard } from './epic';
import { revealEpicMessage } from './epic/EpicChatPanel';
import { useEpic } from './state';
import { TaskBoard } from './task';
import './theme.css';
import {
  DraftThreadPanel,
  NeedThreadNotice,
  PinLayer,
  pinKindOf,
  TaskThreadComposer,
  ThreadPanel,
  type DraftPin,
  type Viewer as ThreadViewer,
} from './thread';

/** The v2 root carries the font, base type and palette (theme.css) for every v2 screen. */
function wrapRoot(node: ReactNode) {
  return <div className="v2-root">{node}</div>;
}

const STORAGE_PREFIX = 'agent-board:v2:task:';

function readTaskFromUrl(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('task');
  } catch {
    return null;
  }
}

function readTaskFromStorage(epicId: string | null): string | null {
  if (!epicId) return null;
  try {
    return window.sessionStorage.getItem(`${STORAGE_PREFIX}${epicId}`);
  } catch {
    return null;
  }
}

function persistTaskLocation(epicId: string | null, taskId: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (taskId) url.searchParams.set('task', taskId);
    else url.searchParams.delete('task');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history errors in restricted environments.
  }
  if (!epicId) return;
  try {
    if (taskId) window.sessionStorage.setItem(`${STORAGE_PREFIX}${epicId}`, taskId);
    else window.sessionStorage.removeItem(`${STORAGE_PREFIX}${epicId}`);
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Host component for agent-board v2: connects Track D (EpicBoard), Track E (TaskBoard),
 * and Track F (PinLayer, DraftThreadPanel, ThreadPanel, NeedThreadNotice) under one viewer.
 */
export function EpicApp({
  conn,
  me: meOverride,
}: {
  conn: BoardConnection;
  /** Optional explicit viewer for tests; in production comes from `conn.session`. */
  me?: ThreadViewer;
}) {
  const state = useEpic(conn.doc);
  const view = useSession(conn.session);
  const epicId = state.meta.id;

  const [openTaskId, setOpenTaskId] = useState<string | null>(() => readTaskFromUrl() ?? readTaskFromStorage(epicId));
  const [returnWorkspace, setReturnWorkspace] = useState<'story' | 'tasks' | 'workshop'>(openTaskId ? 'tasks' : 'story');
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const [draftPin, setDraftPin] = useState<DraftPin | null>(null);
  const [connectAgentOpen, setConnectAgentOpen] = useState(false);
  const agents = useMemo(() => (conn.session ? agentsOnBoard(view) : []), [conn.session, view]);
  // Taken/working from every agent we can see (this page's CLI and the agents of people online).
  const agentWork = useMemo(() => allAgentWork(view), [view]);

  // One viewer across D, E, and F; null when identity is not yet known (read-only).
  const viewer = useMemo<ThreadViewer | null>(() => {
    if (meOverride) return meOverride;
    if (view.me) {
      const personRecord = state.people.find((p) => p.name === view.me!.name);
      return {
        person: view.me.name,
        side: view.me.side,
        hasAgent: personRecord?.agent ?? view.me.side !== 'sales',
        device: view.peer?.me.pk ?? `hub-${view.me.name}`,
      };
    }
    return null;
  }, [meOverride, view.me, view.peer?.me.pk, state.people]);

  const actor = useMemo<v2.Actor | undefined>(
    () => (viewer ? { person: viewer.person, side: viewer.side, hasAgent: viewer.hasAgent } : undefined),
    [viewer],
  );

  // Who is here, for the task board's "Live · … here" pill: me first, then the rest online.
  const onlinePeople = useMemo<string[]>(() => {
    if (view.peer) {
      const names = [view.peer.me.name];
      for (const o of view.peer.online) if (!names.includes(o.name)) names.push(o.name);
      return names;
    }
    return actor ? [actor.person] : [];
  }, [view.peer, actor]);

  // Sync from storage if epicId arrives asynchronously after first render.
  useEffect(() => {
    if (openTaskId || !epicId) return;
    const saved = readTaskFromStorage(epicId);
    if (saved && state.tasks.some((t) => t.id === saved)) {
      setOpenTaskId(saved);
    }
  }, [epicId, openTaskId, state.tasks]);

  const navigateToTask = useCallback(
    (taskId: string | null, threadId: string | null = null) => {
      if (taskId) setReturnWorkspace('tasks');
      setOpenTaskId(taskId);
      setOpenThreadId(threadId);
      setDraftPin(null);
      persistTaskLocation(epicId, taskId);
    },
    [epicId],
  );

  // A row in an agent's queue: open its task with the thread, or go to the epic and show the message in chat.
  const handleOpenAgentRequest = useCallback(
    (item: v2.AgentQueueItem) => {
      if (item.task) {
        navigateToTask(item.task, item.thread);
        return;
      }
      setReturnWorkspace('workshop');
      navigateToTask(null);
      revealEpicMessage(item.messageId);
    },
    [navigateToTask],
  );

  const handleGoNeed = useCallback(
    (need: v2.NeedItem) => {
      if (need.task) {
        navigateToTask(need.task, need.thread ?? null);
      }
    },
    [navigateToTask],
  );

  const renderNeedItem = useCallback(
    (need: v2.NeedItem) => {
      if (!viewer) return null;
      if ((need.kind === 'changed-by' && need.version) || (need.kind === 'answer' && need.thread)) {
        return (
          <NeedThreadNotice
            doc={conn.doc}
            item={need}
            viewer={viewer}
            onOpenThread={(threadId) => {
              const targetTask = need.task ?? state.threads.find((t) => t.id === threadId)?.task ?? null;
              if (targetTask) navigateToTask(targetTask, threadId);
            }}
          />
        );
      }
      return null;
    },
    [viewer, conn.doc, state.threads, navigateToTask],
  );

  if (view.peer?.join.step === 'removed') {
    return wrapRoot(<RemovedScreen />);
  }

  if (openTaskId && state.tasks.some((t) => t.id === openTaskId)) {
    const focusedComponentId =
      draftPin?.componentId ??
      (openThreadId ? (state.threads.find((t) => t.id === openThreadId)?.component ?? null) : null);
    return wrapRoot(
      <TaskBoard
        doc={conn.doc}
        taskId={openTaskId}
        me={actor ?? null}
        onlinePeople={onlinePeople}
        session={conn.session}
        connectAgentOpen={connectAgentOpen}
        onConnectAgentOpenChange={setConnectAgentOpen}
        onOpenAgentRequest={handleOpenAgentRequest}
        coverId={v2.coverOf(state, openTaskId)}
        focusedComponentId={focusedComponentId}
        onBackToEpic={() => navigateToTask(null)}
        onSelectTask={(id) => navigateToTask(id)}
        onOpenThread={(threadId) => {
          setDraftPin(null);
          setOpenThreadId(threadId);
        }}
        renderComponentOverlay={({ component }) => (
          <PinLayer
            doc={conn.doc}
            taskId={openTaskId}
            componentId={component.id}
            selectedThreadId={openThreadId}
            draftPin={draftPin?.componentId === component.id ? draftPin : null}
            onSelect={(threadId) => {
              setDraftPin(null);
              setOpenThreadId(threadId);
            }}
          />
        )}
        onComponentClick={({ component, fx, fy }) => {
          // A deprecated task is read-only: clicking a component starts no new thread.
          if (!viewer || v2.isDeprecated(state, openTaskId)) return;
          setOpenThreadId(null);
          setDraftPin({ taskId: openTaskId, componentId: component.id, x: fx, y: fy });
        }}
        renderOverlay={() => {
          if (draftPin && viewer) {
            return (
              <DraftThreadPanel
                doc={conn.doc}
                draft={draftPin}
                viewer={viewer}
                onCreated={(threadId) => {
                  setDraftPin(null);
                  setOpenThreadId(threadId);
                }}
                onDiscard={() => setDraftPin(null)}
              />
            );
          }
          if (openThreadId && viewer) {
            return (
              <ThreadPanel
                doc={conn.doc}
                threadId={openThreadId}
                viewer={viewer}
                agents={agents}
                agentTaken={agentWork.taken}
                agentWorking={agentWork.working}
                onConnectAgent={() => setConnectAgentOpen(true)}
                onClose={() => setOpenThreadId(null)}
                onOpenThread={(threadId) => {
                  setDraftPin(null);
                  setOpenThreadId(threadId);
                }}
              />
            );
          }
          return null;
        }}
        renderThreadsTab={({ task, state: taskState }) => {
          const threads = taskState.threads.filter((t) => t.task === task.id);
          const openThreads = threads.filter((t) => t.state !== 'resolved');
          const resolvedThreads = threads.filter((t) => t.state === 'resolved');
          const compTitle = new Map(taskState.components.map((c) => [c.id, c.title]));
          const renderRow = (th: v2.Thread) => {
            const first = taskState.messages.find((m) => m.thread === th.id);
            const kind = pinKindOf(th, taskState);
            const openThis = () => {
              setDraftPin(null);
              setOpenThreadId(th.id);
            };
            return (
              <li key={th.id} className="v2-thread-row">
                <button
                  type="button"
                  className="v2-thread-row-btn"
                  data-testid={`threads-tab-row-${th.id}`}
                  data-kind={kind}
                  aria-current={openThreadId === th.id ? 'true' : undefined}
                  onClick={openThis}
                >
                  <span className="v2-thread-num">{th.number}</span>
                  {/* A task-level thread has no component: it says "Task" where others name their component. */}
                  <span className="v2-thread-where" data-testid={`threads-tab-where-${th.id}`}>
                    {th.component === null ? 'Task' : (compTitle.get(th.component) ?? 'Component')}
                  </span>
                  <span>{th.anchor?.label || first?.text || `Thread ${th.number}`}</span>
                </button>
              </li>
            );
          };
          return (
            <>
              <div className="v2-threads-fallback" data-testid="v2-threads-list">
                {threads.length === 0 ? (
                  <p className="v2-muted">No threads yet. Click any component, or write below about the whole task.</p>
                ) : (
                  <>
                    {openThreads.length > 0 && <ul className="v2-summary-list">{openThreads.map(renderRow)}</ul>}
                    {resolvedThreads.length > 0 && (
                      <details className="v2-resolved-threads">
                        <summary>Resolved ({resolvedThreads.length})</summary>
                        <ul className="v2-summary-list">{resolvedThreads.map(renderRow)}</ul>
                      </details>
                    )}
                  </>
                )}
              </div>
              {viewer && (
                <TaskThreadComposer
                  doc={conn.doc}
                  taskId={task.id}
                  viewer={viewer}
                  onCreated={(threadId) => {
                    setDraftPin(null);
                    setOpenThreadId(threadId);
                  }}
                />
              )}
            </>
          );
        }}
      />
    );
  }

  return wrapRoot(
    <EpicBoard
      initialWorkspace={returnWorkspace}
      conn={conn}
      me={actor}
      onOpenTask={(taskId) => navigateToTask(taskId)}
      onGoNeed={handleGoNeed}
      renderNeedItem={renderNeedItem}
      onOpenAgentRequest={handleOpenAgentRequest}
    />
  );
}
