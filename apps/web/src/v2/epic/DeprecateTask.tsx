import { v2 } from '@agent-board/model';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type * as Y from 'yjs';
import { canActor } from './viewer';
import './deprecate.css';

/**
 * Deprecate a task (hide it, keep it): docs/v2-brief.md "Deprecated tasks".
 * The dialog, the greyed-card note on the map, the task board banner, and the card menu.
 */

/** The dialog: optional reason, optional replacements, and "Move its links to the replacements". */
export function DeprecateTaskDialog({
  doc,
  state,
  task,
  actor,
  onClose,
  onDone,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  task: v2.Task;
  actor: v2.Actor | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [reason, setReason] = useState('');
  const [replacedBy, setReplacedBy] = useState<string[]>([]);
  const [moveLinks, setMoveLinks] = useState(true);
  const perm = canActor('deprecate-task', actor, { ...state, task: task.id });
  const others = useMemo(() => state.tasks.filter((t) => t.id !== task.id && !t.deprecated), [state.tasks, task.id]);
  const plan = useMemo(
    () => (replacedBy.length && moveLinks ? v2.linkMovePlan(state, task.id, replacedBy) : null),
    [state, task.id, replacedBy, moveLinks],
  );
  const linkCount = useMemo(() => state.links.filter((l) => l.from === task.id || l.to === task.id).length, [state.links, task.id]);
  const reasonId = useId();
  const first = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggle = (id: string) => setReplacedBy((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!actor || !perm.ok) return;
    v2.deprecateTask(doc, task.id, { by: actor.person, reason, replacedBy, moveLinks: replacedBy.length > 0 && moveLinks });
    onDone?.();
    onClose();
  };

  return (
    <div className="dp-backdrop" data-testid="deprecate-dialog-backdrop" onClick={onClose}>
      <form
        className="dp-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`Deprecate task ${task.number}`}
        data-testid="deprecate-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <h2 className="dp-title">
          Deprecate task {task.number} · {task.title}
        </h2>
        <p className="dp-mu">
          The task leaves the map, the order and the counts. Its data stays, and anyone who can edit the epic can restore it.
          Open requests to agents on it close.
        </p>

        <label className="dp-field" htmlFor={reasonId}>
          <span className="dp-k">Reason (optional)</span>
          <textarea
            id={reasonId}
            ref={first}
            rows={2}
            maxLength={280}
            value={reason}
            placeholder="For example: split into smaller tasks"
            data-testid="deprecate-reason"
            onChange={(e) => setReason(e.target.value)}
          />
        </label>

        <fieldset className="dp-field">
          <legend className="dp-k">Replaced by (optional)</legend>
          {others.length === 0 ? (
            <span className="dp-mu">No other tasks in this epic.</span>
          ) : (
            <div className="dp-options" data-testid="deprecate-replaced-by">
              {others.map((t) => (
                <label key={t.id} className="dp-option">
                  <input
                    type="checkbox"
                    checked={replacedBy.includes(t.id)}
                    data-testid={`deprecate-replacement-${t.number}`}
                    onChange={() => toggle(t.id)}
                  />
                  <span>
                    {t.number} · {t.title}
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        {replacedBy.length > 0 && (
          <label className="dp-option dp-move">
            <input type="checkbox" checked={moveLinks} data-testid="deprecate-move-links" onChange={(e) => setMoveLinks(e.target.checked)} />
            <span>
              Move its links to the replacements
              <span className="dp-mu dp-block" data-testid="deprecate-move-note">
                {plan
                  ? `${plan.add.length} new ${plan.add.length === 1 ? 'link' : 'links'}, suggested for a person to confirm${plan.skipped.length ? `; ${plan.skipped.length} skipped (duplicate, self-link or loop)` : ''}.`
                  : linkCount
                    ? 'Its links stay with it, hidden while it is deprecated.'
                    : 'It has no links.'}
              </span>
            </span>
          </label>
        )}

        <div className="dp-actions">
          <button type="button" className="v2-btn v2-btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="v2-btn v2-btn-sm v2-btn-primary" disabled={!perm.ok} title={perm.ok ? undefined : perm.why} data-testid="deprecate-confirm">
            Deprecate task
          </button>
        </div>
      </form>
    </div>
  );
}

/** "Replaced by 7 · Card form, 8 · Receipt" with each task as a link. Nothing when there are none. */
export function ReplacedByLinks({ state, task, onOpenTask }: { state: v2.EpicState; task: v2.Task; onOpenTask?: (id: string) => void }) {
  const reps = v2.replacementsOf(state, task);
  if (reps.length === 0) return null;
  return (
    <span className="dp-replaced" data-testid="deprecated-replaced-by">
      Replaced by{' '}
      {reps.map((r, i) => (
        <span key={r.id}>
          {i > 0 && ', '}
          <button
            type="button"
            className="dp-link"
            data-testid={`deprecated-replacement-${r.number}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpenTask?.(r.id);
            }}
          >
            {r.number} · {r.title}
          </button>
        </span>
      ))}
    </span>
  );
}

function RestoreButton({ doc, state, task, actor }: { doc: Y.Doc; state: v2.EpicState; task: v2.Task; actor: v2.Actor | null }) {
  const perm = canActor('deprecate-task', actor, { ...state, task: task.id });
  return (
    <button
      type="button"
      className="v2-btn v2-btn-sm"
      disabled={!perm.ok}
      title={perm.ok ? 'Show this task again' : perm.why}
      data-testid="restore-task"
      onClick={(e) => {
        e.stopPropagation();
        if (actor && perm.ok) v2.restoreTask(doc, task.id, { by: actor.person });
      }}
    >
      Restore
    </button>
  );
}

/** Under a greyed card on the map (with "Show deprecated" on): chip, reason, replacements, Restore. */
export function DeprecatedCardNote({
  doc,
  state,
  task,
  actor,
  onOpenTask,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  task: v2.Task;
  actor: v2.Actor | null;
  onOpenTask?: (id: string) => void;
}) {
  return (
    <div className="dp-card-note" data-testid={`deprecated-note-${task.number}`} onPointerDown={(e) => e.stopPropagation()}>
      <div className="dp-row">
        <span className="dp-chip">Deprecated</span>
        <RestoreButton doc={doc} state={state} task={task} actor={actor} />
      </div>
      {task.deprecated?.reason && <span className="dp-reason">{task.deprecated.reason}</span>}
      <ReplacedByLinks state={state} task={task} onOpenTask={onOpenTask} />
    </div>
  );
}

/** On a deprecated task's board: "This task is deprecated", the reason, replacements and Restore. */
export function DeprecatedBanner({
  doc,
  state,
  task,
  actor,
  onOpenTask,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  task: v2.Task;
  actor: v2.Actor | null;
  onOpenTask?: (id: string) => void;
}) {
  const d = task.deprecated;
  if (!d) return null;
  return (
    <div className="dp-banner" role="status" data-testid="deprecated-banner">
      <span className="dp-chip">Deprecated</span>
      <span className="dp-banner-text">
        <b>This task is deprecated.</b> It is read-only: comments in its threads stay readable.
        {d.reason && <span className="dp-reason"> Reason: {d.reason}</span>}{' '}
        <ReplacedByLinks state={state} task={task} onOpenTask={onOpenTask} />
      </span>
      <RestoreButton doc={doc} state={state} task={task} actor={actor} />
    </div>
  );
}

/** A small "⋯" menu with "Reset size" (when resized) and "Deprecate task…", for a card on the map. */
export function TaskCardMenu({
  task,
  onDeprecate,
  disabledWhy,
  hasSavedSize = false,
  onResetSize,
  resetSizeDisabledWhy,
}: {
  task: v2.Task;
  onDeprecate: () => void;
  disabledWhy?: string;
  hasSavedSize?: boolean;
  onResetSize?: () => void;
  resetSizeDisabledWhy?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="dp-menu" ref={ref} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="dp-menu-btn"
        aria-label={`More for task ${task.number}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid={`task-menu-${task.number}`}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="3.5" cy="8" r="1.4" fill="currentColor" />
          <circle cx="8" cy="8" r="1.4" fill="currentColor" />
          <circle cx="12.5" cy="8" r="1.4" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div className="dp-menu-pop" role="menu">
          {hasSavedSize && onResetSize && (
            <button
              type="button"
              role="menuitem"
              className="dp-menu-item"
              disabled={!!resetSizeDisabledWhy}
              title={resetSizeDisabledWhy}
              data-testid={`task-menu-reset-size-${task.number}`}
              onClick={() => {
                setOpen(false);
                onResetSize();
              }}
            >
              Reset size
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="dp-menu-item"
            disabled={!!disabledWhy}
            title={disabledWhy}
            data-testid={`task-menu-deprecate-${task.number}`}
            onClick={() => {
              setOpen(false);
              onDeprecate();
            }}
          >
            Deprecate task…
          </button>
        </div>
      )}
    </div>
  );
}
