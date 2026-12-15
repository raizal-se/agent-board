import { v2 } from '@agent-board/model';
import { useState, type ReactNode } from 'react';
import type * as Y from 'yjs';
import { useEpic } from '../state';
import { ArrowRightIcon, CheckIcon, QuestionIcon } from './icons';
import { liveComponentsOf } from './scene';
import { SummaryPanel } from './SummaryPanel';
import {
  TaskCanvas,
  type CanvasOverlayContext,
} from './TaskCanvas';
import type { ComponentClickContext, ComponentOverlayContext } from './ComponentEmbed';
import './task.css';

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
  /** Optional custom content for the Threads tab in the right panel (Track F). */
  renderThreadsTab?: (ctx: { task: v2.Task; state: v2.EpicState }) => ReactNode;
}

/**
 * Full Screen 2 · Task board (brief §6):
 * top bar + order strip + Excalidraw task canvas (E1) + right panel with Summary & Approvals (E2).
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
}: TaskBoardProps) {
  const state = useEpic(doc);
  const [tab, setTab] = useState<'summary' | 'threads'>('summary');
  const task = state.tasks.find((t) => t.id === taskId) ?? null;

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
  const taskById = new Map(state.tasks.map((t) => [t.id, t]));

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
        <div className="v2-breadcrumb">
          <button type="button" className="v2-link-btn" onClick={onBackToEpic}>
            {state.epic?.title || 'Epic'}
          </button>
          <span className="v2-crumb-sep">/</span>
          <strong>
            {task.number} · {task.title}
          </strong>
        </div>
        <span className={`v2-status-chip v2-status-${status.status}`} data-testid="task-status-chip">
          {status.status === 'approved' && <CheckIcon size={12} />}
          <span>{status.next}</span>
        </span>
      </header>

      <div className="v2-order-strip" data-testid="v2-order-strip">
        <div className="v2-order-flow">
          {beforeTasks.length > 0 && (
            <>
              <span className="v2-order-label">Before this:</span>
              {beforeTasks.map((bt) => {
                const btStatus = v2.taskStatus(state, bt.id);
                return (
                  <button
                    key={bt.id}
                    type="button"
                    className={`v2-order-chip${btStatus.status === 'approved' ? ' v2-order-chip-done' : ''}`}
                    onClick={() => onSelectTask?.(bt.id)}
                  >
                    {btStatus.status === 'approved' && <CheckIcon size={12} />}
                    <span>
                      {bt.number} · {bt.title}
                    </span>
                  </button>
                );
              })}
              <ArrowRightIcon size={14} className="v2-order-arrow" />
            </>
          )}
          <span className="v2-order-current">This task</span>
          {afterTasks.length > 0 && (
            <>
              <ArrowRightIcon size={14} className="v2-order-arrow" />
              {afterTasks.map((at) => (
                <button key={at.id} type="button" className="v2-order-chip" onClick={() => onSelectTask?.(at.id)}>
                  <span>
                    {at.number} · {at.title} waits for this
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
        <div className="v2-order-counts">
          {liveCount} {liveCount === 1 ? 'component' : 'components'} · {taskThreads.length}{' '}
          {taskThreads.length === 1 ? 'thread' : 'threads'}
        </div>
      </div>

      <div className="v2-task-body">
        <TaskCanvas
          doc={doc}
          taskId={taskId}
          coverId={coverId}
          renderComponentOverlay={renderComponentOverlay}
          onComponentClick={onComponentClick}
          renderOverlay={renderOverlay}
          focusedComponentId={focusedComponentId}
        />

        <div className="v2-right-rail">
          <div className="v2-rail-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'summary'}
              className={`v2-rail-tab${tab === 'summary' ? ' v2-rail-tab-active' : ''}`}
              onClick={() => setTab('summary')}
            >
              Summary
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'threads'}
              className={`v2-rail-tab${tab === 'threads' ? ' v2-rail-tab-active' : ''}`}
              onClick={() => setTab('threads')}
            >
              Threads · {taskThreads.length}
            </button>
          </div>

          {tab === 'summary' ? (
            <SummaryPanel doc={doc} taskId={taskId} me={me} onOpenThread={onOpenThread} />
          ) : renderThreadsTab ? (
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
        </div>
      </div>
    </div>
  );
}
