import { v2 } from '@agent-board/model';
import { useMemo, useState, type ReactNode } from 'react';
import type * as Y from 'yjs';
import type { Session } from '../../peer/session';
import { useSession } from '../../peer/useSession';
import { agentsOnBoard, agentWorkByName } from '../../peer/words';
import { AgentQueueBadge } from '../epic/AgentQueueBadge';
import { ConnectAgentMenu } from '../epic/ConnectAgentMenu';
import { DeprecatedBanner, DeprecateTaskDialog } from '../epic/DeprecateTask';
import { canActor } from '../epic/viewer';
import { InviteMenu } from '../epic/InviteMenu';
import { useEpic } from '../state';
import { CheckIcon, LogoMark, OrderArrow, QuestionIcon } from './icons';
import { liveComponentsOf } from './scene';
import { SummaryPanel } from './SummaryPanel';
import {
  TaskCanvas,
  type CanvasOverlayContext,
  type Chrome,
} from './TaskCanvas';
import type { ComponentClickContext, ComponentOverlayContext } from './ComponentEmbed';
import './task.css';

/**
 * Floating chrome over the canvas: summary panel on the left (as the epic's brief panel), threads
 * rail on the right, order strip on top between them, legend below. Each side panel is 340 px wide,
 * 16 px from the edge, with 16 px to the canvas.
 */
export const BOARD_CHROME: Chrome = { top: 84, left: 372, right: 372, bottom: 64 };

export interface TaskBoardProps {
  doc: Y.Doc;
  taskId: string;
  me: v2.Actor | null;
  /** Resolved cover component id (e.g. from Track A's `coverOf`). */
  coverId?: string | null;
  onBackToEpic?: () => void;
  onSelectTask?: (taskId: string) => void;
  onOpenThread?: (threadId: string) => void;
  /** Track F hooks forwarded to TaskCanvas. */
  renderComponentOverlay?: (ctx: ComponentOverlayContext) => ReactNode;
  onComponentClick?: (ctx: ComponentClickContext) => void;
  renderOverlay?: (ctx: CanvasOverlayContext) => ReactNode;
  /** Component id to keep visible next to the open thread panel. */
  focusedComponentId?: string | null;
  /** Optional custom content for the threads list in the right rail (Track F). */
  renderThreadsTab?: (ctx: { task: v2.Task; state: v2.EpicState }) => ReactNode;
  /**
   * Names of the people online now, for the top bar's "Live · Dewi, Sari here" pill.
   * Leave out to hide the pill (TaskBoard has no connection of its own).
   */
  onlinePeople?: readonly string[];
  /** The board's session: the top bar shows Invite with its popover. Leave out to hide Invite. */
  session?: Session;
  connectAgentOpen?: boolean;
  onConnectAgentOpenChange?: (open: boolean) => void;
  /** A row in an agent's queue (agent badge popover) was clicked: go to its task and thread, or epic chat. */
  onOpenAgentRequest?: (item: v2.AgentQueueItem) => void;
}

/**
 * Full Screen 2 · Task board (brief §6):
 * top bar + order strip + Excalidraw task canvas (E1) + left panel with Summary & Approvals (E2) +
 * right rail with the task's threads (the open thread panel takes its place).
 */
export function TaskBoard({
  doc,
  taskId,
  me,
  coverId,
  onBackToEpic,
  onSelectTask,
  onOpenThread,
  renderComponentOverlay,
  onComponentClick,
  renderOverlay,
  focusedComponentId,
  renderThreadsTab,
  onlinePeople,
  session,
  connectAgentOpen,
  onConnectAgentOpenChange,
  onOpenAgentRequest,
}: TaskBoardProps) {
  const state = useEpic(doc);
  const sessionView = useSession(session);
  const agents = session ? agentsOnBoard(sessionView) : [];
  const workByName = agentWorkByName(sessionView);
  const task = state.tasks.find((t) => t.id === taskId) ?? null;
  // Without a host handler: a thread on this task opens here; another task opens; epic chat goes back to the epic.
  const openAgentRequest =
    onOpenAgentRequest ??
    ((item: v2.AgentQueueItem) => {
      if (item.task === taskId) onOpenThread?.(item.thread);
      else if (item.task) onSelectTask?.(item.task);
      else onBackToEpic?.();
    });
  const needs = useMemo(() => (me ? v2.needsYou(state, { person: me.person, side: me.side }) : []), [state, me]);
  // Counts and the order strip leave deprecated tasks out (docs/v2-brief.md "Deprecated tasks").
  const active = useMemo(() => v2.activeEpic(state), [state]);
  const [deprecateOpen, setDeprecateOpen] = useState(false);

  if (!task) {
    return (
      <div className="v2-task-missing" data-testid="v2-task-missing">
        Task not found.
      </div>
    );
  }

  const status = v2.taskStatus(state, taskId);
  const liveCount = liveComponentsOf(state, taskId).length;
  const taskThreads = state.threads.filter((t) => t.task === taskId);
  const taskById = new Map(active.tasks.map((t) => [t.id, t]));
  const deprecatePerm = canActor('deprecate-task', me, { ...state, task: taskId });
  const focusedComponent = focusedComponentId ? state.components.find((c) => c.id === focusedComponentId) ?? null : null;

  const beforeTasks = state.links
    .filter((l) => l.state === 'confirmed' && l.to === taskId)
    .map((l) => taskById.get(l.from))
    .filter((t): t is v2.Task => !!t);
  const afterTasks = state.links
    .filter((l) => l.state === 'confirmed' && l.from === taskId)
    .map((l) => taskById.get(l.to))
    .filter((t): t is v2.Task => !!t);

  return (
    <div className="v2-task-board" data-testid="v2-task-board" data-task-id={taskId}>
      <header className="v2-task-topbar">
        <span className="v2-brand">
          <span className="v2-brand-mark">
            <LogoMark />
          </span>
          <b>agent-board</b>
        </span>
        <nav className="v2-breadcrumb" aria-label="Where you are">
          <span className="v2-crumb-sep">/</span>
          <button type="button" className="v2-link-btn" onClick={onBackToEpic}>
            {state.epic?.title || 'Epic'}
          </button>
          <span className="v2-crumb-sep">/</span>
          {focusedComponent ? (
            <>
              <span className="v2-crumb">
                {task.number} · {task.title}
              </span>
              <span className="v2-crumb-sep">/</span>
              <strong>{focusedComponent.title}</strong>
            </>
          ) : (
            <strong>
              {task.number} · {task.title}
            </strong>
          )}
        </nav>
        <span className={`v2-status-chip v2-status-${status.status}`} data-testid="task-status-chip">
          {status.status === 'approved' && <CheckIcon size={11} />}
          <span>{status.next}</span>
        </span>
        <span className="v2-topbar-fill" />
        {onlinePeople && (
          <span className="v2-live-chip" data-testid="task-live">
            <span className="v2-live-dot" aria-hidden="true" />
            {onlinePeople.length > 0 ? `Live · ${onlinePeople.join(', ')} here` : 'Live'}
          </span>
        )}
        {agents.length > 0 && (
          <div className="v2-task-agents" aria-label="Connected agents">
            {agents.map((a) => (
              <AgentQueueBadge
                key={a.name}
                agent={a}
                showName
                state={active}
                work={workByName.get(a.name)}
                onOpenRequest={openAgentRequest}
              />
            ))}
          </div>
        )}
        {me && (
          <button
            type="button"
            className="v2-tb-btn"
            data-testid="task-for-you"
            disabled={needs.length === 0}
            title={needs[0]?.label ?? 'Nothing needs you now'}
            onClick={() => {
              const need = needs[0];
              if (!need) return;
              if (need.thread && need.task === taskId) onOpenThread?.(need.thread);
              else if (need.task) onSelectTask?.(need.task);
            }}
          >
            For you
            {needs.length > 0 && <span className="v2-count-chip">{needs.length}</span>}
          </button>
        )}
        {!task.deprecated && (
          <button
            type="button"
            className="v2-tb-btn"
            data-testid="task-deprecate"
            disabled={!deprecatePerm.ok}
            title={deprecatePerm.ok ? 'Hide this task and keep it, for example after a split' : deprecatePerm.why}
            onClick={() => setDeprecateOpen(true)}
          >
            Deprecate task…
          </button>
        )}
        <ConnectAgentMenu
          session={session}
          me={me}
          epicTitle={state.epic?.title || 'agent-board'}
          open={connectAgentOpen}
          onOpenChange={onConnectAgentOpenChange}
        />
        {session && <InviteMenu session={session} className="v2-tb-btn" />}
      </header>

      {task.deprecated && <DeprecatedBanner doc={doc} state={state} task={task} actor={me} onOpenTask={onSelectTask} />}
      {deprecateOpen && !task.deprecated && (
        <DeprecateTaskDialog doc={doc} state={state} task={task} actor={me} onClose={() => setDeprecateOpen(false)} />
      )}

      <div className="v2-task-body">
        <div className="v2-order-strip v2-float" data-testid="v2-order-strip">
          {beforeTasks.length > 0 && (
            <>
              <span className="v2-order-label">Before this</span>
              {beforeTasks.map((bt) => {
                const done = v2.taskStatus(state, bt.id).status === 'approved';
                return (
                  <button
                    key={bt.id}
                    type="button"
                    className={`v2-order-chip${done ? ' v2-order-chip-done' : ''}`}
                    onClick={() => onSelectTask?.(bt.id)}
                  >
                    {done && <CheckIcon size={11} />}
                    <span>
                      {bt.number} · {bt.title}
                    </span>
                  </button>
                );
              })}
              <OrderArrow />
            </>
          )}
          <b className="v2-order-current">This task</b>
          {afterTasks.length > 0 && (
            <>
              <OrderArrow />
              {afterTasks.map((at) => (
                <button key={at.id} type="button" className="v2-order-chip v2-order-chip-waits" onClick={() => onSelectTask?.(at.id)}>
                  <span>
                    {at.number} · {at.title} waits for this
                  </span>
                </button>
              ))}
            </>
          )}
          <span className="v2-topbar-fill" />
          <span className="v2-order-counts">
            {liveCount} {liveCount === 1 ? 'component' : 'components'} · {taskThreads.length}{' '}
            {taskThreads.length === 1 ? 'thread' : 'threads'}
          </span>
        </div>

        <TaskCanvas
          doc={doc}
          taskId={taskId}
          me={me}
          coverId={coverId}
          renderComponentOverlay={renderComponentOverlay}
          onComponentClick={onComponentClick}
          renderOverlay={renderOverlay}
          focusedComponentId={focusedComponentId}
          chrome={BOARD_CHROME}
        />

        <aside className="v2-left-rail v2-float" aria-label="Task summary" data-testid="v2-left-rail">
          <SummaryPanel doc={doc} taskId={taskId} me={me} onOpenThread={onOpenThread} />
        </aside>

        <aside className="v2-right-rail v2-float" aria-label="Threads" data-testid="v2-right-rail">
          <div className="v2-rail-head">
            <b>Threads</b>
            <span className="v2-muted">{taskThreads.length}</span>
          </div>
          {renderThreadsTab ? (
            renderThreadsTab({ task, state })
          ) : (
            <div className="v2-threads-fallback" data-testid="v2-threads-list">
              {taskThreads.length === 0 ? (
                <p className="v2-muted">No threads yet. Click any component to start one.</p>
              ) : (
                <ul className="v2-summary-list">
                  {taskThreads.map((th) => {
                    const first = state.messages.find((m) => m.thread === th.id);
                    return (
                      <li key={th.id} className="v2-thread-row">
                        <button type="button" className="v2-thread-row-btn" onClick={() => onOpenThread?.(th.id)}>
                          <span className="v2-thread-num">{th.number}</span>
                          {th.type === 'question' && th.state !== 'resolved' && <QuestionIcon size={12} />}
                          {th.type === 'decision' && <CheckIcon size={12} />}
                          <span>{th.anchor?.label || first?.text || `Thread ${th.number}`}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
