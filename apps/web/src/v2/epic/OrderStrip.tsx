import { v2 } from '@agent-board/model';
import { Fragment, useMemo } from 'react';
import { ArrowRightIcon, CheckIcon } from './icons';

/** Derives task order from `v2.autoLayout` columns (ignoring saved drag positions). */
export function tasksInLinkOrder(state: v2.EpicState): v2.Task[] {
  const auto = v2.autoLayout({ ...state, layout: {} });
  return [...state.tasks].sort((a, b) => {
    const pa = auto[a.id] ?? { x: 0, y: 0 };
    const pb = auto[b.id] ?? { x: 0, y: 0 };
    return pa.x - pb.x || pa.y - pb.y || a.number - b.number;
  });
}

export function OrderStrip({
  state,
  onOpenTask,
}: {
  state: v2.EpicState;
  onOpenTask: (taskId: string) => void;
}) {
  const ordered = useMemo(() => tasksInLinkOrder(state), [state]);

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
