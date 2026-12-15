import { v2 } from '@agent-board/model';
import { HTML_SANDBOX } from '../../blocks/HtmlBlock';
import { BotIcon, CheckIcon, DiagramIcon, MarkdownIcon, PageIcon, QuestionIcon } from './icons';

export const TASK_CARD_W = 280;
export const TASK_CARD_H = 268;

export function TaskCard({
  state,
  task,
  onOpen,
}: {
  state: v2.EpicState;
  task: v2.Task;
  onOpen: (taskId: string) => void;
}) {
  const liveComponents = state.components.filter((c) => {
    if (c.task !== task.id) return false;
    const head = state.versions[c.head];
    return !head?.gone;
  });

  const coverId = v2.coverOf(state, task.id);
  const cover = coverId ? liveComponents.find((c) => c.id === coverId) ?? null : null;
  const coverVersion = cover ? state.versions[cover.head] : undefined;
  const moreCount = Math.max(0, liveComponents.length - (cover ? 1 : 0));

  const pageCount = liveComponents.filter((c) => c.type === 'page').length;
  const diagramCount = liveComponents.filter((c) => c.type === 'diagram').length;
  const markdownCount = liveComponents.filter((c) => c.type === 'markdown').length;

  const taskThreads = state.threads.filter((t) => t.task === task.id);
  const openCount = v2.openQuestions(state, task.id).length;

  const activeLease = liveComponents.map((c) => state.leases[c.id]).find((l): l is v2.Lease => !!l);
  const workingThread = taskThreads.find((t) => t.state === 'agent-working' && t.claim);
  const workingPerson = activeLease?.person ?? workingThread?.claim?.person ?? null;

  const statusInfo = v2.taskStatus(state, task.id);
  const prodApproval = statusInfo.approvals.product;
  const engApproval = statusInfo.approvals.engineering;
  const status = statusInfo.status;
  const waitingOn = statusInfo.waitingOn;
  const approvalCount = (prodApproval ? 1 : 0) + (engApproval ? 1 : 0);

  const statusLabel =
    status === 'approved'
      ? 'Approved'
      : status === 'in-review'
        ? approvalCount > 0
          ? `In review · ${approvalCount} of 2`
          : 'In review'
        : 'Drafting';

  const hasSummary = !!state.summaries[task.id];
  const hasAnyActivity = workingPerson !== null || hasSummary || approvalCount > 0 || taskThreads.length > 0;

  return (
    <button
      type="button"
      className={`v2-task-card is-${status}${waitingOn.length > 0 && status !== 'approved' ? ' is-waiting' : ''}`}
      data-testid={`task-card-${task.id}`}
      data-task-number={task.number}
      data-status={status}
      onClick={() => onOpen(task.id)}
    >
      <div className="v2-task-preview">
        {cover && cover.type === 'page' && coverVersion ? (
          <iframe
            className="v2-task-preview-html"
            title={cover.title}
            sandbox={HTML_SANDBOX}
            srcDoc={coverVersion.text}
            tabIndex={-1}
          />
        ) : cover && cover.type === 'diagram' && coverVersion ? (
          <div className="v2-task-preview-text">{coverVersion.text}</div>
        ) : (
          <>
            <div className="v2-task-preview-text is-faded">{coverVersion?.text ?? task.goal}</div>
            <span className="v2-no-page-tag">No page yet</span>
          </>
        )}

        {moreCount > 0 && <span className="v2-more-badge">+{moreCount}</span>}

        {workingPerson && (
          <>
            <span className="v2-writing-shine" aria-hidden="true" />
            <span className="v2-writing-tag" data-testid="writing-tag">
              <BotIcon size={12} />
              <span>writing...</span>
            </span>
          </>
        )}
      </div>

      <div className="v2-task-card-body">
        <div className="v2-task-chips">
          <span className={`v2-status-chip is-${status}`} data-testid="task-status-chip">
            {status === 'approved' && <CheckIcon size={12} />}
            <span>{statusLabel}</span>
          </span>
          {openCount > 0 && (
            <span className="v2-question-chip" data-testid="task-open-questions">
              <QuestionIcon size={12} />
              <span>
                {openCount} {openCount === 1 ? 'open question' : 'open questions'}
              </span>
            </span>
          )}
        </div>

        <h3 className="v2-task-title">
          {task.number} · {task.title}
        </h3>

        {waitingOn.length > 0 && status !== 'approved' && (
          <p className="v2-task-waiting-note" data-testid="task-waiting-on">
            {v2.formatApproveAfter(waitingOn)}
          </p>
        )}

        <div className="v2-component-counts" aria-label="Components">
          {pageCount > 0 && (
            <span className="v2-component-count">
              <PageIcon size={13} />
              <span>{pageCount}</span>
            </span>
          )}
          {diagramCount > 0 && (
            <span className="v2-component-count">
              <DiagramIcon size={13} />
              <span>{diagramCount}</span>
            </span>
          )}
          {markdownCount > 0 && (
            <span className="v2-component-count">
              <MarkdownIcon size={13} />
              <span>{markdownCount}</span>
            </span>
          )}
        </div>

        <div className="v2-task-footer">
          {workingPerson ? (
            <span className="v2-agent-working" data-testid="task-agent-working">
              <BotIcon size={13} />
              <span>{workingPerson}&apos;s agent is working</span>
            </span>
          ) : hasSummary || approvalCount > 0 ? (
            <>
              <span className={`v2-approval-slot${prodApproval ? ' is-filled' : ''}`} data-testid="slot-product">
                {prodApproval && <CheckIcon size={12} />}
                <span>{prodApproval ? prodApproval.person : 'Product'}</span>
              </span>
              <span className={`v2-approval-slot${engApproval ? ' is-filled' : ''}`} data-testid="slot-engineering">
                {engApproval && <CheckIcon size={12} />}
                <span>{engApproval ? engApproval.person : 'Engineering'}</span>
              </span>
            </>
          ) : !hasAnyActivity ? (
            <span className="v2-nobody-working" data-testid="task-nobody-working">
              Nobody working on this yet
            </span>
          ) : (
            <span className="v2-muted">
              {taskThreads.length} {taskThreads.length === 1 ? 'thread' : 'threads'}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
