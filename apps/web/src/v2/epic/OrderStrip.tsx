import { v2 } from '@agent-board/model';
import { Fragment, useMemo } from 'react';
import { ArrowRightIcon, CheckIcon } from './icons';

/** Orders tasks so every linked blocker appears before the task that depends on it, breaking ties by task number. */
export function tasksInLinkOrder(tasks: readonly v2.Task[], links: readonly v2.Link[]): v2.Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const t of tasks) {
    indegree.set(t.id, 0);
    outgoing.set(t.id, []);
  }
  for (const l of links) {
    if (!byId.has(l.from) || !byId.has(l.to) || l.from === l.to) continue;
    outgoing.get(l.from)!.push(l.to);
    indegree.set(l.to, (indegree.get(l.to) ?? 0) + 1);
  }
  const ready = tasks.filter((t) => (indegree.get(t.id) ?? 0) === 0).sort((a, b) => a.number - b.number);
  const out: v2.Task[] = [];
  const seen = new Set<string>();
  while (ready.length > 0) {
    const next = ready.shift()!;
    if (seen.has(next.id)) continue;
    seen.add(next.id);
    out.push(next);
    for (const toId of outgoing.get(next.id) ?? []) {
      const deg = (indegree.get(toId) ?? 1) - 1;
      indegree.set(toId, deg);
      if (deg === 0 && !seen.has(toId)) {
        const target = byId.get(toId);
        if (target) {
          ready.push(target);
          ready.sort((a, b) => a.number - b.number);
        }
      }
    }
  }
  // Any remaining tasks (e.g. if a cycle somehow exists in raw data) follow by number.
  for (const t of tasks) {
    if (!seen.has(t.id)) out.push(t);
  }
  return out;
}

export function OrderStrip({
  state,
  onOpenTask,
}: {
  state: v2.EpicState;
  onOpenTask: (taskId: string) => void;
}) {
  const ordered = useMemo(() => tasksInLinkOrder(state.tasks, state.links), [state.tasks, state.links]);

  if (ordered.length === 0) return null;

  return (
    <nav className="v2-order-strip" aria-label="Task order" data-testid="order-strip">
      <span className="v2-order-label">Order</span>
      {ordered.map((task, idx) => {
        const approved = v2.taskStatus(state, task.id).status === 'approved';
        return (
          <Fragment key={task.id}>
            {idx > 0 && <ArrowRightIcon size={14} className="v2-order-arrow" />}
            <button
              type="button"
              className={`v2-order-chip${approved ? ' is-approved' : ''}`}
              data-testid={`order-task-${task.number}`}
              onClick={() => onOpenTask(task.id)}
            >
              {approved && <CheckIcon size={13} />}
              <span>
                {task.number} · {task.title}
              </span>
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}
