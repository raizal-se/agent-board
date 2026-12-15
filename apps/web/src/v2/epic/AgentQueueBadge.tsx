import { v2 } from '@agent-board/model';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { AgentOnBoard, AgentWork } from '../../peer/words';
import { formatAgo } from './formatTime';
import '../agent-typing.css';

/** How much of a request a queue row shows. */
const SNIPPET_CHARS = 60;

/** The first ~60 characters of a request on one line. */
export function requestSnippet(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > SNIPPET_CHARS ? `${flat.slice(0, SNIPPET_CHARS - 1).trimEnd()}…` : flat;
}

/** Is this request taken by the agent (or has a working heartbeat)? */
export function isWorkingOn(item: v2.AgentQueueItem, work: AgentWork | undefined): boolean {
  return !!work && (work.taken.has(item.id) || !!work.working[item.id]);
}

/** "3 queued · 1 working", or null when nothing is open. */
export function queueCountText(items: readonly v2.AgentQueueItem[], work: AgentWork | undefined): string | null {
  if (items.length === 0) return null;
  const working = items.filter((q) => isWorkingOn(q, work)).length;
  const queued = items.length - working;
  return [queued > 0 ? `${queued} queued` : null, working > 0 ? `${working} working` : null].filter(Boolean).join(' · ');
}

function ageText(at: number, now: number): string {
  const ago = formatAgo(at, now);
  return ago === 'now' ? 'just now' : `${ago} ago`;
}

export interface AgentQueueBadgeProps {
  agent: AgentOnBoard;
  /** Show the person's name before the state (task bar, where avatars aren't listed). */
  showName?: boolean;
  state: v2.EpicState;
  /** What this agent has taken, from the hub snapshot or the agent's presence. */
  work?: AgentWork;
  /** Go to a request: its task and thread, or epic chat. */
  onOpenRequest?: (item: v2.AgentQueueItem) => void;
}

/**
 * The agent badge in the v2 top bars ("Raizal · listening"), as a button. With open requests it adds
 * "3 queued · 1 working"; a click opens that agent's queue across all tasks and epic chat, oldest first.
 * Keeps the `agent-badge` testid and `data-name`/`data-state` of the plain badge.
 */
export function AgentQueueBadge({ agent, showName = false, state, work, onOpenRequest }: AgentQueueBadgeProps) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const popId = useId();

  const items = useMemo(() => v2.agentQueue(state, agent.name), [state, agent.name]);
  const countText = queueCountText(items, work);
  const taskById = useMemo(() => new Map(state.tasks.map((t) => [t.id, t])), [state.tasks]);
  const threadById = useMemo(() => new Map(state.threads.map((t) => [t.id, t])), [state.threads]);

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Only when focus is in the badge or popover (or nowhere), so another dialog's Escape isn't stolen.
      const active = document.activeElement;
      if (active && active !== document.body && !wrapRef.current?.contains(active)) return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    // Move focus into the popover: the first row, or the dialog itself when the queue is empty.
    const first = popRef.current?.querySelector<HTMLElement>('[data-testid="agent-queue-row"]');
    (first ?? popRef.current)?.focus();
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      clearInterval(tick);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const stateText = agent.state === 'listening' ? 'listening for requests' : 'working';
  const title = `${agent.name}'s agent is ${stateText}${countText ? ` · ${countText}` : ''}. Click to see the queue.`;

  return (
    <span className="v2-agent-queue-wrap" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`v2-agent-badge v2-agent-${agent.state} v2-agent-badge-btn`}
        data-testid="agent-badge"
        data-name={agent.name}
        data-state={agent.state}
        title={title}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? popId : undefined}
        aria-label={`${agent.name}'s agent, ${agent.state}${countText ? `, ${countText}` : ''}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="v2-agent-badge-dot" aria-hidden="true" />
        <span>{showName ? `${agent.name} · ${agent.state}` : agent.state}</span>
        {countText && (
          <span className="v2-agent-queue-count" data-testid="agent-queue-count">
            {countText}
          </span>
        )}
      </button>
      {open && (
        <div
          ref={popRef}
          id={popId}
          tabIndex={-1}
          className="v2-agent-queue-pop"
          role="dialog" aria-label={`${agent.name}'s agent queue`} data-testid="agent-queue-pop">
          <b>{agent.name}&apos;s agent · queue</b>
          {items.length === 0 ? (
            <p className="v2-agent-queue-empty" data-testid="agent-queue-empty">
              Nothing waiting
            </p>
          ) : (
            <ol className="v2-agent-queue-list">
              {items.map((item) => {
                const working = isWorkingOn(item, work);
                const note = work?.working[item.id]?.note;
                const task = item.task ? taskById.get(item.task) : undefined;
                const thread = item.thread !== 'epic' ? threadById.get(item.thread) : undefined;
                const where = task ? `${task.number} · ${task.title}` : 'Epic chat';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="v2-agent-queue-row"
                      data-testid="agent-queue-row"
                      data-state={working ? 'working' : 'queued'}
                      data-thread-id={item.thread}
                      data-position={String(item.position)}
                      onClick={() => {
                        setOpen(false);
                        // Hand focus back to the badge; navigation may then move it to the opened thread.
                        buttonRef.current?.focus();
                        onOpenRequest?.(item);
                      }}
                    >
                      <span className="v2-sr-only">Position {item.position}: </span>
                      <span className="v2-agent-queue-pos" aria-hidden="true">
                        {item.position}
                      </span>
                      <span className="v2-agent-queue-main">
                        <span className="v2-agent-queue-where">
                          <b>{where}</b>
                          {thread && <span className="v2-agent-queue-thread"> · thread #{thread.number}</span>}
                        </span>
                        <span className="v2-agent-queue-text">{requestSnippet(item.text)}</span>
                        <span className="v2-agent-queue-meta">
                          <span className={`v2-queue-state is-${working ? 'working' : 'queued'}`}>
                            <span className="v2-queue-dot" aria-hidden="true" />
                            <span>{working ? (note ? `Working · ${note}` : 'Working') : 'Queued'}</span>
                          </span>
                          <time dateTime={new Date(item.at).toISOString()} title={new Date(item.at).toLocaleString()}>
                            {ageText(item.at, now)}
                          </time>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </span>
  );
}
