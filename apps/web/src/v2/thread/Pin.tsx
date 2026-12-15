import { v2 } from '@agent-board/model';
import type { MouseEvent } from 'react';
import { useEpic } from '../state';
import { CheckIcon, DotsIcon, MinusIcon, QuestionIcon, SIDE_COLORS } from './icons';
import type { PinLayerProps } from './types';
import './thread.css';

export type PinKind = 'resolved' | 'decision' | 'question' | 'waiting' | 'agent-working' | 'change-ready' | 'claimed' | 'unclaimed';

export function pinKindOf(thread: v2.Thread, state: v2.EpicState): PinKind {
  if (thread.state === 'resolved') return 'resolved';
  if (thread.type === 'decision') return 'decision';
  if (thread.type === 'question') return 'question';
  const lease = thread.component ? state.leases[thread.component] : undefined;
  if (lease && lease.thread !== thread.id) return 'waiting';
  if (thread.state === 'agent-working') return 'agent-working';
  if (thread.state === 'change-ready') return 'change-ready';
  if (thread.claim) return 'claimed';
  return 'unclaimed';
}

function pinIcon(kind: PinKind) {
  switch (kind) {
    case 'resolved':
      return <MinusIcon size={12} />;
    case 'decision':
      return <CheckIcon size={12} />;
    case 'question':
    case 'unclaimed':
      return <QuestionIcon size={12} />;
    case 'waiting':
    case 'agent-working':
      return <DotsIcon size={12} />;
    case 'change-ready':
    case 'claimed':
      return null;
  }
}

export function ThreadPin({
  thread,
  state,
  selected,
  onSelect,
}: {
  thread: v2.Thread;
  state: v2.EpicState;
  selected?: boolean;
  onSelect: (threadId: string) => void;
}) {
  const kind = pinKindOf(thread, state);
  const claimerSide = thread.claim ? state.people.find((p) => p.name === thread.claim!.person)?.side : undefined;
  const style =
    kind === 'claimed' && claimerSide
      ? { backgroundColor: SIDE_COLORS[claimerSide], borderColor: SIDE_COLORS[claimerSide] }
      : undefined;
  const label = `Thread ${thread.number}${thread.anchor?.label ? `: ${thread.anchor.label}` : ''} (${kind})`;

  return (
    <button
      type="button"
      className={`v2-pin v2-pin-${kind}${selected ? ' v2-pin-selected' : ''}`}
      style={{
        ...style,
        ...(thread.anchor ? { left: `${thread.anchor.x}px`, top: `${thread.anchor.y}px` } : {}),
      }}
      aria-label={label}
      aria-pressed={selected ? 'true' : 'false'}
      data-testid="thread-pin"
      data-thread-id={thread.id}
      data-kind={kind}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(thread.id);
      }}
    >
      <span className="v2-pin-num">{thread.number}</span>
      {pinIcon(kind) && <span className="v2-pin-icon">{pinIcon(kind)}</span>}
    </button>
  );
}

/**
 * Overlay on top of a component: shows numbered pins for every anchored thread on that component,
 * and creates a new pin + thread where a person clicks.
 */
export function PinLayer({ doc, taskId, componentId, viewer, selectedThreadId, onSelect, anchorLabel, allowCreate = true }: PinLayerProps) {
  const state = useEpic(doc);
  const threads = state.threads.filter((t) => t.task === taskId && t.component === componentId && t.anchor !== null);
  const component = state.components.find((c) => c.id === componentId);

  const handleSurfaceClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!allowCreate) return;
    if (e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    const label = anchorLabel ? anchorLabel({ x, y }) : component?.title ?? 'Spot';
    const id = v2.addThread(doc, {
      task: taskId,
      component: componentId,
      anchor: { x, y, label },
      by: viewer.person,
    });
    onSelect(id);
  };

  return (
    <div
      className="v2-pin-layer"
      data-testid="pin-surface"
      data-component-id={componentId}
      onClick={handleSurfaceClick}
    >
      {threads.map((t) => (
        <ThreadPin key={t.id} thread={t} state={state} selected={t.id === selectedThreadId} onSelect={onSelect} />
      ))}
    </div>
  );
}
