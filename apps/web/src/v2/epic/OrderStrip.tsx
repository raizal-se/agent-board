import { v2 } from '@agent-board/model';
import { Fragment, useMemo } from 'react';
import { ArrowRightIcon } from './icons';

/** Derives task order from `v2.autoLayout` columns (ignoring saved drag positions). */
export function tasksInLinkOrder(state: v2.EpicState): v2.Task[] {
  const auto = v2.autoLayout({ ...state, layout: {} });
  return [...state.tasks].sort((a, b) => {
    const pa = auto[a.id] ?? { x: 0, y: 0 };
    const pb = auto[b.id] ?? { x: 0, y: 0 };
    return pa.x - pb.x || pa.y - pb.y || a.number - b.number;
  });
}

/**
 * The order the tasks must be done in, as a legend item on the task map: "Order: 1 → 3 → 2 …".
 * Each number opens that task's board. (It takes the place of the design's "Longest path" item,
 * which the brief dropped.)
 */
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
    <nav className="ep-order" aria-label="Task order" data-testid="order-strip">
      <span>Order:</span>
      {ordered.map((task, idx) => {
        const approved = v2.taskStatus(state, task.id).status === 'approved';
        return (
          <Fragment key={task.id}>
            {idx > 0 && <ArrowRightIcon size={11} className="ep-order-arrow" />}
            <button
              type="button"
              className={`ep-order-num${approved ? ' is-approved' : ''}`}
              data-testid={`order-task-${task.number}`}
              title={`${task.number} · ${task.title}${approved ? ' (approved)' : ''}`}
              aria-label={`Open ${task.number} · ${task.title}`}
              onClick={() => onOpenTask(task.id)}
            >
              {task.number}
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}
