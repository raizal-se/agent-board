import { v2 } from '@agent-board/model';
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
  if (thread.claim && lease && lease.thread !== thread.id) return 'waiting';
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
        ...(thread.anchor ? { left: `${thread.anchor.x * 100}%`, top: `${thread.anchor.y * 100}%` } : {}),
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
 * Renders numbered pins for every anchored thread on a component (and an optional unsent draft pin).
 * Pointer events apply only to the pins themselves; Track E owns component clicks.
 */
export function PinLayer({ doc, taskId, componentId, selectedThreadId, draftPin, onSelect }: PinLayerProps) {
  const state = useEpic(doc);
  const threads = state.threads.filter((t) => t.task === taskId && t.component === componentId && t.anchor !== null);
  const showDraft = draftPin && draftPin.taskId === taskId && draftPin.componentId === componentId;

  return (
    <div className="v2-pin-layer" data-testid="pin-layer" data-component-id={componentId}>
      {threads.map((t) => (
        <ThreadPin key={t.id} thread={t} state={state} selected={t.id === selectedThreadId} onSelect={onSelect} />
      ))}
      {showDraft && (
        <span
          className="v2-pin v2-pin-draft v2-pin-selected"
          style={{ left: `${draftPin.x * 100}%`, top: `${draftPin.y * 100}%` }}
          aria-label="New thread draft pin"
          data-testid="draft-pin"
        >
          <span className="v2-pin-icon">
            <QuestionIcon size={12} />
          </span>
        </span>
      )}
    </div>
  );
}
