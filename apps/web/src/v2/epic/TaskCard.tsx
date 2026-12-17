import { v2 } from '@agent-board/model';
import DOMPurify from 'dompurify';
import { memo, useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { HTML_SANDBOX } from '../../blocks/HtmlBlock';
import { loadMermaid, mermaidReady, renderMermaidFence } from '../../blocks/markdown';
import { PaperclipIcon } from '../attachments/icons';
import { DeliveryPill, deliveryOf, EnvDot, ExternalLink, PrChip } from '../delivery';
import { Avatar } from './Avatar';
import { BotIcon, CheckIcon, DiagramIcon, MarkdownIcon, PageIcon, QuestionIcon } from './icons';

/** Card width on the map, as in the design. */
export const TASK_CARD_W = v2.TASK_CARD_DEFAULT_W;
/** Height used for arrows before a card has been measured (a card with a two-line description). */
export const TASK_CARD_H = 264;
/** Horizontal padding inside a card (10 px left + 10 px right). */
export const TASK_CARD_PAD_X = 20;
/** Default preview box dimensions (aspect ratio 180:100 = 9:5). */
const DEFAULT_PREVIEW_W = TASK_CARD_W - TASK_CARD_PAD_X;
const DEFAULT_PREVIEW_H = 100;
/** Keyboard resize step in map pixels (Shift doubles it). */
export const RESIZE_KEY_STEP = 20;

export function previewWidthFor(cardWidth: number): number {
  return Math.max(1, cardWidth - TASK_CARD_PAD_X);
}

export function previewHeightFor(cardWidth: number): number {
  return Math.round((previewWidthFor(cardWidth) * DEFAULT_PREVIEW_H) / DEFAULT_PREVIEW_W);
}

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

/**
 * A page cover renders at the size its box has on the task board, then scales to the preview's
 * width, top-aligned, so the preview shows what people see there. Box sizes are not stored in the
 * model: the task board gives every page its default 420 x 360 box (`DEFAULT_SIZE` in
 * task/scene.ts), so the same size is used here.
 */
export const PAGE_BOX = { width: 420, height: 360 };

/**
 * Style for the page preview's iframe at render scale `k` (see `thumbRenderScale`) and preview
 * width `previewW`. CSS `zoom` on the iframe makes the browser draw the page's content at that
 * size (its layout stays 420 px wide), and `scale(1 / k)` brings the box back to the preview's
 * size, so the map's own scale shows a picture drawn at about the size it is seen, not a stretched
 * small one.
 */
export function pageThumbStyle(k: number, previewW: number = DEFAULT_PREVIEW_W): CSSProperties {
  const pageScale = previewW / PAGE_BOX.width;
  return {
    width: PAGE_BOX.width,
    height: PAGE_BOX.height,
    zoom: pageScale * k,
    transform: k === 1 ? undefined : `scale(${1 / k})`,
  };
}

const PageThumb = memo(function PageThumb({
  title,
  html,
  renderScale,
  previewWidth,
}: {
  title: string;
  html: string;
  renderScale: number;
  previewWidth: number;
}) {
  const pageScale = previewWidth / PAGE_BOX.width;
  return (
    <div
      className="ep-thumb-page"
      data-testid="page-thumb"
      data-preview-width={previewWidth}
      data-scale={pageScale.toFixed(3)}
      data-render-scale={renderScale}
    >
      <iframe
        title={title}
        sandbox={HTML_SANDBOX}
        srcDoc={html}
        tabIndex={-1}
        aria-hidden="true"
        loading="lazy"
        style={pageThumbStyle(renderScale, previewWidth)}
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
  resizing = false,
  thumbScale = 1,
  cardWidth = TASK_CARD_W,
  canvasZoom = 1,
  canResize = false,
  onStartResize,
  onResizeKey,
  onResetSize,
}: {
  state: v2.EpicState;
  task: v2.Task;
  onOpen: (taskId: string) => void;
  /** The map uses this to drag the card; a click without moving still opens the task. */
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
  dragging?: boolean;
  resizing?: boolean;
  /** The scale a page preview draws at, from the map's settled zoom (`thumbRenderScale`). */
  thumbScale?: number;
  /** Current card width in map pixels (defaults to TASK_CARD_W). */
  cardWidth?: number;
  /** Current map zoom (0.4..4), used to keep the resize handle ~20 px on screen. */
  canvasZoom?: number;
  /** True when the viewer may resize this card (known member, live task). */
  canResize?: boolean;
  /** Starts a width resize drag from the bottom-right handle. */
  onStartResize?: (taskId: string, e: PointerEvent<HTMLDivElement>) => void;
  /** Resizes the card width in steps via keyboard arrow keys. */
  onResizeKey?: (taskId: string, nextWidth: number) => void;
  /** Resets the card to the default width (double-click on handle). */
  onResetSize?: (taskId: string) => void;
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

  const delivery = deliveryOf(state, task.id);
  const hasRefs = !!delivery && (delivery.linear.length > 0 || delivery.prs.length > 0);

  const classes = ['ep-node', `is-${status}`];
  if (delivery) classes.push('has-delivery', `tone-${delivery.status?.tone ?? 'other'}`);
  if (isWaiting) classes.push('is-waiting');
  if (dragging) classes.push('is-dragging');
  if (resizing) classes.push('is-resizing');

  const previewW = previewWidthFor(cardWidth);
  const previewH = previewHeightFor(cardWidth);

  // Keep the resize handle about 20 px on screen (grip ~12 px) at any map zoom (40%..400%).
  const handleScale = 1 / Math.max(0.4, Math.min(4, canvasZoom));
  const handleSize = +(20 * handleScale).toFixed(2);
  const handleIconSize = +(12 * handleScale).toFixed(2);
  const handlePad = +(4 * handleScale).toFixed(2);

  const onHandleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? RESIZE_KEY_STEP * 2 : RESIZE_KEY_STEP;
      const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : -step;
      const next = v2.clampTaskCardWidth(cardWidth + delta);
      if (next !== cardWidth) onResizeKey?.(task.id, next);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      onResetSize?.(task.id);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.stopPropagation();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={classes.join(' ')}
      data-testid={`task-card-${task.id}`}
      data-task-number={task.number}
      data-status={status}
      data-delivery-tone={delivery ? (delivery.status?.tone ?? 'other') : undefined}
      data-card-width={cardWidth}
      aria-label={`${task.number} · ${task.title}. ${statusLabel}. Open its board.`}
      onClick={() => onOpen(task.id)}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
    >
      <div
        className={`ep-pv${cover?.type === 'page' || cover?.type === 'diagram' ? '' : ' is-empty'}`}
        style={{ height: previewH }}
      >
        {cover && cover.type === 'page' && coverVersion ? (
          <PageThumb title={cover.title} html={coverVersion.text} renderScale={thumbScale} previewWidth={previewW} />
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
        {delivery?.status && <DeliveryPill status={delivery.status} />}
        {delivery?.milestone?.short && (
          <span className="dl-tag" data-testid="delivery-milestone" title={delivery.milestone.text}>
            {delivery.milestone.short}
          </span>
        )}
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
        {delivery && (delivery.staging || delivery.production) && (
          <span className="dl-envs">
            <EnvDot letter="S" name="Staging" env={delivery.staging} />
            <EnvDot letter="P" name="Production" env={delivery.production} />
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

      {delivery && hasRefs && (
        <div className="dl-refs" data-testid="delivery-refs">
          {delivery.linear.map((l, i) => (
            <ExternalLink key={`l-${i}`} href={l.url} className="dl-chip" title={l.url ?? l.label} testId="delivery-linear">
              {l.label}
            </ExternalLink>
          ))}
          {delivery.prs.map((pr, i) => (
            <PrChip key={`p-${i}`} pr={pr} />
          ))}
        </div>
      )}

      {(counts.length > 0 || v2.attachmentsFor(state, task.id).length > 0) && (
        <div className="ep-ic" aria-label="Components">
          {counts.map((c, i) => (
            <span key={c.key}>
              {c.icon} {i === 0 ? plural(c.n, c.one, c.many) : c.n}
            </span>
          ))}
          {v2.attachmentsFor(state, task.id).length > 0 && (
            <span
              className="ep-attach-badge"
              data-testid="task-attachment-count"
              title={plural(v2.attachmentsFor(state, task.id).length, 'attachment', 'attachments')}
            >
              <PaperclipIcon size={11} /> {v2.attachmentsFor(state, task.id).length}
            </span>
          )}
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

      {canResize && onStartResize && (
        <div
          className="ep-resize-handle"
          data-testid={`task-resize-handle-${task.id}`}
          data-task-id={task.id}
          role="separator"
          aria-orientation="vertical"
          tabIndex={0}
          aria-label={`Resize ${task.number} · ${task.title}`}
          aria-valuemin={v2.TASK_CARD_MIN_W}
          aria-valuemax={v2.TASK_CARD_MAX_W}
          aria-valuenow={cardWidth}
          title="Drag to resize · Arrow keys to adjust · Double-click to reset"
          style={{ width: handleSize, height: handleSize, padding: handlePad }}
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType !== 'touch') return;
            e.stopPropagation();
            e.preventDefault();
            onStartResize(task.id, e);
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onResetSize?.(task.id);
          }}
          onKeyDown={onHandleKeyDown}
        >
          <svg width={handleIconSize} height={handleIconSize} viewBox="0 0 10 10" aria-hidden="true">
            <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
