import { v2 } from '@agent-board/model';
import DOMPurify from 'dompurify';
import { memo, useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { HTML_SANDBOX } from '../../blocks/HtmlBlock';
import { loadMermaid, mermaidReady, renderMermaidFence } from '../../blocks/markdown';
import { Avatar } from './Avatar';
import { BotIcon, CheckIcon, DiagramIcon, MarkdownIcon, PageIcon, QuestionIcon } from './icons';

/** Card width on the map, as in the design. */
export const TASK_CARD_W = 200;
/** Height used for arrows before a card has been measured (a card with a two-line description). */
export const TASK_CARD_H = 264;

/**
 * The text under a card's title (brief §5): the summary's short summary in full, else the opening
 * of the task's goal, else nothing. A goal's opening is its text up to the first blank line or list
 * item, cut like a short summary (at most 140 characters, at a word, with "…"), so a goal that is a
 * long list still reads as one sentence on the map. `full` is the whole text, for the hover title.
 */
export function taskCardDescription(
  state: v2.EpicState,
  task: v2.Task,
): { text: string; full: string; source: 'short' | 'goal' | 'none' } {
  const short = v2.normaliseShortSummary(state.summaries[task.id]?.short);
  if (short) return { text: short, full: short, source: 'short' };
  const goal = (task.goal ?? '').trim();
  if (!goal) return { text: '', full: '', source: 'none' };
  const lead = goal.split(/\n\s*\n|\n\s*(?:[-*+•]|\d+[.)])\s+/)[0] ?? goal;
  const text = v2.normaliseShortSummary(lead) || v2.normaliseShortSummary(goal);
  return { text, full: goal.replace(/\s+/g, ' ').trim(), source: 'goal' };
}

/** The preview box width inside a card (card width minus padding). */
const PREVIEW_W = TASK_CARD_W - 20;
/**
 * A page cover renders at the size its box has on the task board, then scales to the preview's
 * width, top-aligned, so the preview shows what people see there. Box sizes are not stored in the
 * model: the task board gives every page its default 420 x 360 box (`DEFAULT_SIZE` in
 * task/scene.ts), so the same size is used here.
 */
export const PAGE_BOX = { width: 420, height: 360 };
const PAGE_SCALE = PREVIEW_W / PAGE_BOX.width;

/**
 * Style for the page preview's iframe at render scale `k` (see `thumbRenderScale`). CSS `zoom` on
 * the iframe makes the browser draw the page's content at that size (its layout stays 420 px wide),
 * and `scale(1 / k)` brings the box back to the preview's size, so the map's own scale shows a
 * picture drawn at about the size it is seen, not a stretched small one.
 */
export function pageThumbStyle(k: number): CSSProperties {
  return {
    width: PAGE_BOX.width,
    height: PAGE_BOX.height,
    zoom: PAGE_SCALE * k,
    transform: k === 1 ? undefined : `scale(${1 / k})`,
  };
}

const PageThumb = memo(function PageThumb({ title, html, renderScale }: { title: string; html: string; renderScale: number }) {
  return (
    <div className="ep-thumb-page" data-testid="page-thumb" data-scale={PAGE_SCALE.toFixed(3)} data-render-scale={renderScale}>
      <iframe
        title={title}
        sandbox={HTML_SANDBOX}
        srcDoc={html}
        tabIndex={-1}
        aria-hidden="true"
        loading="lazy"
        style={pageThumbStyle(renderScale)}
      />
    </div>
  );
});

const DiagramThumb = memo(function DiagramThumb({ text }: { text: string }) {
  const [ready, setReady] = useState(mermaidReady);
  useEffect(() => {
    if (!ready) void loadMermaid().then(() => setReady(true));
  }, [ready]);
  const html = useMemo(
    () =>
      DOMPurify.sanitize(renderMermaidFence(text), {
        USE_PROFILES: { html: true, svg: true, svgFilters: true },
        FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'],
      }),
    [text, ready],
  );
  return <div className="ep-thumb-diagram" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Product or engineering slot: the approver's avatar, or a dashed shape while it waits. */
function ApprovalSlot({
  side,
  approval,
  people,
}: {
  side: 'product' | 'engineering';
  approval: v2.Approval | null | undefined;
  people: v2.Person[];
}) {
  const sideName = side === 'product' ? 'Product' : 'Engineering';
  if (approval) {
    return (
      <span className="ep-slot is-filled" data-testid={`slot-${side}`} title={`${approval.person} approved`}>
        <Avatar name={approval.person} side={side} size={20} />
        <span className="v2-sr-only">{approval.person} approved</span>
      </span>
    );
  }
  const onSide = people.filter((p) => p.side === side);
  const letterName = onSide.length === 1 ? onSide[0]!.name : sideName;
  return (
    <span className="ep-slot" data-testid={`slot-${side}`} title={`${sideName} to approve`}>
      <Avatar name={letterName} side={side} size={20} waiting />
      <span className="v2-sr-only">{sideName} to approve</span>
    </span>
  );
}

export function TaskCard({
  state,
  task,
  onOpen,
  onPointerDown,
  dragging = false,
  thumbScale = 1,
}: {
  state: v2.EpicState;
  task: v2.Task;
  onOpen: (taskId: string) => void;
  /** The map uses this to drag the card; a click without moving still opens the task. */
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
  dragging?: boolean;
  /** The scale a page preview draws at, from the map's settled zoom (`thumbRenderScale`). */
  thumbScale?: number;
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
  const waitingOn = status === 'approved' ? [] : statusInfo.waitingOn;
  const isWaiting = waitingOn.length > 0;
  // Only engineering's approval is required; product's is optional and shows only when given.
  const approvalCount = engApproval ? 1 : 0;

  let statusLabel: string;
  if (isWaiting) {
    const only = waitingOn.length === 1 ? state.tasks.find((t) => t.number === waitingOn[0]) : undefined;
    statusLabel = only ? `Waiting on ${only.title}` : `Waiting on ${waitingOn.length} tasks`;
  } else if (status === 'approved') statusLabel = 'Approved';
  else if (status === 'in-review') statusLabel = `In review · ${approvalCount} of ${v2.REQUIRED_APPROVALS}`;
  else statusLabel = 'Drafting';

  const hasSummary = !!state.summaries[task.id];
  const description = taskCardDescription(state, task);
  const showSlots = hasSummary || approvalCount > 0 || !!prodApproval;
  const hasAnyActivity = workingPerson !== null || showSlots || taskThreads.length > 0;

  // Counts row: the first kind gets its noun ("1 page"), as in the design.
  const allCounts: { key: string; icon: ReactElement; n: number; one: string; many: string }[] = [
    { key: 'page', icon: <PageIcon size={12} />, n: pageCount, one: 'page', many: 'pages' },
    { key: 'diagram', icon: <DiagramIcon size={12} />, n: diagramCount, one: 'diagram', many: 'diagrams' },
    { key: 'markdown', icon: <MarkdownIcon size={12} />, n: markdownCount, one: 'doc', many: 'docs' },
  ];
  const counts = allCounts.filter((c) => c.n > 0);

  const draftName = cover?.type === 'markdown' ? cover.title : liveComponents.find((c) => c.type === 'markdown')?.title;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(task.id);
    }
  };

  const classes = ['ep-node', `is-${status}`];
  if (isWaiting) classes.push('is-waiting');
  if (dragging) classes.push('is-dragging');

  return (
    <div
      role="button"
      tabIndex={0}
      className={classes.join(' ')}
      data-testid={`task-card-${task.id}`}
      data-task-number={task.number}
      data-status={status}
      aria-label={`${task.number} · ${task.title}. ${statusLabel}. Open its board.`}
      onClick={() => onOpen(task.id)}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
    >
      <div className={`ep-pv${cover?.type === 'page' || cover?.type === 'diagram' ? '' : ' is-empty'}`}>
        {cover && cover.type === 'page' && coverVersion ? (
          <PageThumb title={cover.title} html={coverVersion.text} renderScale={thumbScale} />
        ) : cover && cover.type === 'diagram' && coverVersion ? (
          <DiagramThumb text={coverVersion.text} />
        ) : (
          <>
            <div className="ep-pg-draft" aria-hidden="true">
              <b>{draftName ? `${draftName} · draft` : task.title}</b>
              <i />
              <i style={{ width: '80%' }} />
              <i style={{ width: '60%' }} />
            </div>
            <span className="ep-no-page">No page yet</span>
          </>
        )}

        {moreCount > 0 && <span className="ep-more">+{moreCount}</span>}

        {workingPerson && (
          <>
            <span className="ep-shine" aria-hidden="true" />
            <span className="ep-writing" data-testid="writing-tag">
              writing…
            </span>
          </>
        )}
      </div>

      <div className="ep-chips">
        <span className={`ep-chip ep-status is-${isWaiting ? 'waiting' : status}`} data-testid="task-status-chip">
          {status === 'approved' && <CheckIcon size={11} />}
          <span>{statusLabel}</span>
        </span>
        {openCount > 0 && (
          <span className="ep-chip ep-chip-question" data-testid="task-open-questions" title={plural(openCount, 'open question', 'open questions')}>
            <QuestionIcon size={11} />
            <span>{openCount}</span>
            <span className="v2-sr-only"> {openCount === 1 ? 'open question' : 'open questions'}</span>
          </span>
        )}
      </div>

      <span className="ep-nt">
        {task.number} · {task.title}
      </span>

      {description.text && (
        <p className="ep-desc" data-testid="task-description" data-source={description.source} title={description.full}>
          {description.text}
        </p>
      )}

      {counts.length > 0 && (
        <div className="ep-ic" aria-label="Components">
          {counts.map((c, i) => (
            <span key={c.key}>
              {c.icon} {i === 0 ? plural(c.n, c.one, c.many) : c.n}
            </span>
          ))}
        </div>
      )}

      {isWaiting && (
        <span className="ep-note" data-testid="task-waiting-on">
          {v2.formatApproveAfter(waitingOn)}
        </span>
      )}

      {workingPerson ? (
        <span className="ep-working" data-testid="task-agent-working">
          <BotIcon size={12} />
          <span>{workingPerson}&apos;s agent is working</span>
        </span>
      ) : showSlots ? (
        <div className="ep-slots">
          <ApprovalSlot side="engineering" approval={engApproval} people={state.people} />
          {prodApproval && <ApprovalSlot side="product" approval={prodApproval} people={state.people} />}
          {approvalCount < v2.REQUIRED_APPROVALS && (
            <span className="ep-mu ep-slot-note" data-testid="task-approvals-needed">
              {prodApproval ? 'Engineering to approve' : 'Needs 1 approval'}
            </span>
          )}
        </div>
      ) : !hasAnyActivity ? (
        <span className="ep-note" data-testid="task-nobody-working">
          Nobody working on this yet
        </span>
      ) : (
        <span className="ep-note">{plural(taskThreads.length, 'thread', 'threads')}</span>
      )}
    </div>
  );
}
