import { v2 } from '@agent-board/model';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useEpic } from '../state';
import { ChangeCard } from './ChangeCard';
import { GuardedButton } from './controls';
import { AlertIcon, BotIcon, CheckIcon, CloseIcon, CommentIcon, DotsIcon, formatTime, PersonAvatar, QuestionIcon } from './icons';
import type { ThreadPanelProps } from './types';
import './thread.css';

function encodeAddressee(to: v2.Addressee | null): string {
  if (!to) return '';
  if ('side' in to) return `side:${to.side}`;
  return `person:${to.person}`;
}

function decodeAddressee(value: string): v2.Addressee | null {
  if (!value) return null;
  if (value.startsWith('side:')) return { side: value.slice(5) as v2.PersonSide };
  if (value.startsWith('person:')) return { person: value.slice(7) };
  return null;
}

type TimelineItem =
  | { kind: 'message'; at: number; id: string; message: v2.Message }
  | { kind: 'claim'; at: number; id: string; claim: v2.Claim };

/**
 * Standalone comment thread panel (brief §7). Takes a Y.Doc, a thread id, and the viewer.
 * Reads live state through `useEpic(doc)`.
 */
export function ThreadPanel({ doc, threadId, viewer, onClose }: ThreadPanelProps) {
  const state = useEpic(doc);
  const thread = state.threads.find((t) => t.id === threadId);
  const component = thread?.component ? state.components.find((c) => c.id === thread.component) : undefined;
  const messages = useMemo(() => state.messages.filter((m) => m.thread === threadId), [state.messages, threadId]);
  const peopleByName = useMemo(() => new Map(state.people.map((p) => [p.name, p])), [state.people]);

  const [to, setTo] = useState<v2.Message['to']>('thread');
  const [text, setText] = useState('');
  const [editingDecision, setEditingDecision] = useState(false);
  const [decisionDraft, setDecisionDraft] = useState('');
  const [attemptedClaim, setAttemptedClaim] = useState<v2.Claim | null>(null);
  const [lostNotice, setLostNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const questionForTipId = useId();

  // Reset local per-thread state when switching threads.
  useEffect(() => {
    setAttemptedClaim(null);
    setLostNotice(null);
    setEditingDecision(false);
  }, [threadId]);

  // Detect a lost claim when a concurrent claim from another person wins via `resolveClaim`.
  useEffect(() => {
    if (!attemptedClaim || !thread?.claim) return;
    const current = thread.claim;
    if (current.person === attemptedClaim.person && current.device === attemptedClaim.device && current.at === attemptedClaim.at) {
      return;
    }
    const winner = v2.resolveClaim(attemptedClaim, current);
    if (winner.person !== viewer.person || winner.device !== viewer.device) {
      setLostNotice(v2.lostClaimMessage(winner));
      setAttemptedClaim(null);
    }
  }, [attemptedClaim, thread?.claim, viewer.person, viewer.device]);

  // Mark thread seen when opened or updated while open.
  useEffect(() => {
    if (!thread) return;
    v2.markSeen(doc, viewer.person, thread.id);
  }, [doc, viewer.person, thread?.id, messages.length]);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!thread) {
    return (
      <aside className="v2-thread-panel" data-testid="thread-panel" aria-label="Thread">
        <div className="v2-thread-header">
          <span>Thread not found.</span>
          {onClose && (
            <button type="button" className="v2-icon-btn" onClick={onClose} data-testid="thread-close" aria-label="Close">
              <CloseIcon size={14} />
              <span>Close</span>
            </button>
          )}
        </div>
      </aside>
    );
  }

  const permCtx = { ...state, thread };
  const canChangeType = v2.can('change-thread-type', viewer, permCtx);
  const canSetQuestionFor = v2.can('set-question-for', viewer, permCtx);
  const canAskAgent = v2.can('ask-agent', viewer, permCtx);
  const canPickUp = v2.can('pick-up', viewer, permCtx);
  const canRelease = v2.can('release', viewer, permCtx);
  const canResolve = v2.can('resolve', viewer, permCtx);
  const canReopen = v2.can('reopen', viewer, permCtx);
  const canAnswerQuestion = v2.can('answer-question', viewer, permCtx);
  const canSuggestAnswer = v2.can('suggest-answer', viewer, permCtx);
  const canAcceptSuggestion = v2.can('accept-suggestion', viewer, permCtx);

  // If the viewer can no longer ask an agent (e.g. claim released or taken by another), fall back to thread.
  const effectiveTo: v2.Message['to'] = to === 'agent' && !canAskAgent.ok ? 'thread' : to;

  // Merge messages and the current claim system line chronologically.
  const timeline: TimelineItem[] = [
    ...messages.map((message): TimelineItem => ({ kind: 'message', at: message.at, id: message.id, message })),
    ...(thread.claim ? [{ kind: 'claim' as const, at: thread.claim.at, id: `claim-${thread.id}`, claim: thread.claim }] : []),
  ].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));

  // Lease held by another thread on this thread's component -> waiting line for claimed, unresolved threads only.
  const blockingLease = thread.component ? state.leases[thread.component] : undefined;
  const isWaitingOnLease = thread.state !== 'resolved' && thread.claim !== null && !!blockingLease && blockingLease.thread !== thread.id;

  const otherPeople = state.people.filter((p) => p.name !== viewer.person);
  const showSuggestButton = thread.type === 'question' && !canAnswerQuestion.ok && canSuggestAnswer.ok;

  const handleTypeClick = (next: v2.ThreadType) => {
    if (!canChangeType.ok) return;
    if (next === 'decision') {
      setDecisionDraft(thread.decision?.text ?? messages.at(-1)?.text ?? '');
      setEditingDecision(true);
      return;
    }
    setEditingDecision(false);
    v2.setThreadType(doc, thread.id, next);
  };

  const handleSaveDecision = () => {
    const trimmed = decisionDraft.trim();
    if (!trimmed) return;
    v2.setThreadType(doc, thread.id, 'decision', { text: trimmed, by: viewer.person, at: Date.now() });
    setEditingDecision(false);
  };

  const handlePickUp = () => {
    if (!canPickUp.ok) return;
    const claim: v2.Claim = { person: viewer.person, device: viewer.device, at: Date.now() };
    setLostNotice(null);
    setAttemptedClaim(claim);
    v2.setClaim(doc, thread.id, claim);
  };

  const handleRelease = () => {
    if (!canRelease.ok) return;
    setAttemptedClaim(null);
    v2.setClaim(doc, thread.id, null);
  };

  const handleJustReply = () => {
    setTo('thread');
    inputRef.current?.focus();
  };

  const handleSend = (asSuggestion = false) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (effectiveTo === 'agent' && !canAskAgent.ok) return;
    doc.transact(() => {
      v2.addMessage(doc, {
        thread: thread.id,
        by: viewer.person,
        byAgent: false,
        to: asSuggestion ? 'thread' : effectiveTo,
        text: trimmed,
        suggestion: asSuggestion,
      });
      if (!asSuggestion && effectiveTo === 'agent') {
        v2.setThreadState(doc, thread.id, 'agent-working');
      }
    });
    setText('');
  };

  return (
    <aside
      className="v2-thread-panel"
      role="region"
      aria-label={`Thread ${thread.number}`}
      data-testid="thread-panel"
      data-thread-id={thread.id}
    >
      <header className="v2-thread-header" data-testid="thread-header">
        <div className="v2-thread-header-info">
          <span className="v2-thread-badge" data-testid="thread-number">
            {thread.number}
          </span>
          <div className="v2-thread-titles">
            <span className="v2-thread-anchor">{thread.anchor?.label || `Thread ${thread.number}`}</span>
            {component && <span className="v2-thread-component">{component.title}</span>}
          </div>
        </div>
        {onClose && (
          <button type="button" className="v2-icon-btn" onClick={onClose} data-testid="thread-close" aria-label="Close">
            <CloseIcon size={14} />
            <span>Close</span>
          </button>
        )}
      </header>

      {lostNotice && (
        <div className="v2-lost-claim" role="status" data-testid="lost-claim-banner">
          <AlertIcon size={14} />
          <span>{lostNotice}</span>
        </div>
      )}

      <div className="v2-claim-bar" data-testid="claim-bar">
        {thread.state === 'resolved' ? (
          <>
            <span>Resolved</span>
            <div className="v2-claim-actions">
              <GuardedButton
                allowed={canReopen.ok}
                why={canReopen.ok ? undefined : canReopen.why}
                className="v2-btn"
                testId="thread-reopen"
                onClick={() => v2.setThreadState(doc, thread.id, thread.claim ? 'claimed' : 'unclaimed')}
              >
                Reopen
              </GuardedButton>
            </div>
          </>
        ) : thread.claim ? (
          <>
            <span>{thread.claim.person} has this</span>
            <div className="v2-claim-actions">
              <GuardedButton
                allowed={canRelease.ok}
                why={canRelease.ok ? undefined : canRelease.why}
                className="v2-btn"
                testId="claim-release"
                onClick={handleRelease}
              >
                Release
              </GuardedButton>
              <GuardedButton
                allowed={canResolve.ok}
                why={canResolve.ok ? undefined : canResolve.why}
                className="v2-btn"
                testId="thread-resolve"
                onClick={() => v2.setThreadState(doc, thread.id, 'resolved')}
              >
                Resolve
              </GuardedButton>
            </div>
          </>
        ) : (
          <>
            <span>Nobody has it yet</span>
            <div className="v2-claim-actions">
              <GuardedButton
                allowed={canPickUp.ok}
                why={canPickUp.ok ? undefined : canPickUp.why}
                className="v2-btn v2-btn-primary"
                testId="claim-pickup"
                onClick={handlePickUp}
              >
                Pick up with my agent
              </GuardedButton>
              <button type="button" className="v2-btn" data-testid="claim-just-reply" onClick={handleJustReply}>
                Just reply
              </button>
              <GuardedButton
                allowed={canResolve.ok}
                why={canResolve.ok ? undefined : canResolve.why}
                className="v2-btn"
                testId="thread-resolve"
                onClick={() => v2.setThreadState(doc, thread.id, 'resolved')}
              >
                Resolve
              </GuardedButton>
            </div>
          </>
        )}
      </div>

      <div className="v2-type-bar" data-testid="type-picker">
        <div className="v2-type-row">
          <span className="v2-type-label">This thread is a:</span>
          <div className="v2-type-group" role="group" aria-label="Thread type">
            <GuardedButton
              allowed={canChangeType.ok}
              why={canChangeType.ok ? undefined : canChangeType.why}
              active={thread.type === 'comment'}
              className={`v2-pill-btn${thread.type === 'comment' ? ' v2-active' : ''}`}
              testId="type-comment"
              onClick={() => handleTypeClick('comment')}
            >
              <CommentIcon size={12} />
              <span>Comment</span>
            </GuardedButton>
            <GuardedButton
              allowed={canChangeType.ok}
              why={canChangeType.ok ? undefined : canChangeType.why}
              active={thread.type === 'question'}
              className={`v2-pill-btn${thread.type === 'question' ? ' v2-active-question' : ''}`}
              testId="type-question"
              onClick={() => handleTypeClick('question')}
            >
              <QuestionIcon size={12} />
              <span>Question</span>
            </GuardedButton>
            <GuardedButton
              allowed={canChangeType.ok}
              why={canChangeType.ok ? undefined : canChangeType.why}
              active={thread.type === 'decision'}
              className={`v2-pill-btn${thread.type === 'decision' ? ' v2-active-decision' : ''}`}
              testId="type-decision"
              onClick={() => handleTypeClick('decision')}
            >
              <CheckIcon size={12} />
              <span>Decision</span>
            </GuardedButton>
          </div>
        </div>

        {thread.type === 'question' && (
          <label className="v2-question-to">
            <span>For:</span>
            <span className="v2-tip-wrap">
              <select
                className="v2-select"
                data-testid="question-to-select"
                value={encodeAddressee(thread.to)}
                aria-disabled={canSetQuestionFor.ok ? undefined : 'true'}
                aria-describedby={!canSetQuestionFor.ok ? questionForTipId : undefined}
                title={!canSetQuestionFor.ok ? canSetQuestionFor.why : undefined}
                onChange={(e) => {
                  if (canSetQuestionFor.ok) {
                    v2.setThreadTo(doc, thread.id, decodeAddressee(e.target.value));
                  }
                }}
              >
                <option value="">Anyone</option>
                <option value="side:product">Product</option>
                <option value="side:engineering">Engineering</option>
                {state.people.map((p) => (
                  <option key={p.name} value={`person:${p.name}`}>
                    {p.name}
                  </option>
                ))}
              </select>
              {!canSetQuestionFor.ok && (
                <span id={questionForTipId} role="tooltip" className="v2-tip">
                  {canSetQuestionFor.why}
                </span>
              )}
            </span>
          </label>
        )}

        {editingDecision && (
          <div className="v2-decision-form" data-testid="decision-form">
            <label htmlFor={`decision-input-${thread.id}`}>What was decided?</label>
            <input
              id={`decision-input-${thread.id}`}
              type="text"
              data-testid="decision-input"
              value={decisionDraft}
              onChange={(e) => setDecisionDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveDecision();
                }
              }}
            />
            <div className="v2-decision-form-actions">
              <button type="button" className="v2-btn" onClick={() => setEditingDecision(false)}>
                Cancel
              </button>
              <button type="button" className="v2-btn v2-btn-primary" data-testid="decision-save" onClick={handleSaveDecision}>
                Mark decision
              </button>
            </div>
          </div>
        )}
      </div>

      <ol className="v2-messages" data-testid="thread-messages">
        {timeline.map((item) => {
          if (item.kind === 'claim') {
            return (
              <li key={item.id} className="v2-system-line" data-testid="thread-system-line">
                <span>
                  {item.claim.person} picked this up · only their agent edits from this thread
                </span>
              </li>
            );
          }
          const m = item.message;
          const person = peopleByName.get(m.by);
          const side: v2.PersonSide = person?.side ?? 'product';
          const toLabel = m.to === 'agent' ? 'to their agent' : typeof m.to === 'object' ? `@${m.to.person}` : null;
          const toAttr = m.to === 'agent' ? 'agent' : m.to === 'thread' ? 'thread' : `person:${m.to.person}`;

          return (
            <li
              key={m.id}
              className={`v2-msg${m.byAgent ? ' v2-msg-agent' : ''}`}
              data-testid="thread-message"
              data-message-id={m.id}
              data-by-agent={m.byAgent ? 'true' : 'false'}
              data-to={toAttr}
            >
              <div className="v2-msg-head">
                {m.byAgent ? (
                  <span className="v2-agent-avatar" aria-hidden="true">
                    <BotIcon size={14} />
                  </span>
                ) : (
                  <PersonAvatar name={m.by} side={side} size={24} />
                )}
                <span className="v2-msg-author">{m.byAgent ? `${m.by}'s agent` : m.by}</span>
                {!m.byAgent && <span className="v2-msg-side">{side}</span>}
                {toLabel && <span className="v2-msg-to">{toLabel}</span>}
                <time className="v2-msg-time" dateTime={new Date(m.at).toISOString()}>
                  {formatTime(m.at)}
                </time>
              </div>
              <p className="v2-msg-text">{m.text}</p>
              {m.change && m.change.length > 0 && (
                <ChangeCard doc={doc} state={state} threadId={thread.id} versionIds={m.change} viewer={viewer} />
              )}
              {m.suggestion && (
                <div className="v2-suggestion-bar" data-testid="suggestion-bar">
                  {m.suggestion.accepted ? (
                    <span className="v2-suggestion-accepted">
                      <CheckIcon size={13} />
                      <span>
                        Accepted by {m.suggestion.accepted.by} · {formatTime(m.suggestion.accepted.at)}
                      </span>
                    </span>
                  ) : (
                    <>
                      <span>Suggested answer</span>
                      <GuardedButton
                        allowed={canAcceptSuggestion.ok}
                        why={canAcceptSuggestion.ok ? undefined : canAcceptSuggestion.why}
                        className="v2-btn v2-btn-primary"
                        testId="suggestion-accept"
                        onClick={() =>
                          v2.acceptSuggestion(doc, m.id, {
                            by: viewer.person,
                            device: viewer.device,
                          })
                        }
                      >
                        Accept answer
                      </GuardedButton>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}

        {isWaitingOnLease && blockingLease && thread.claim && (
          <li className="v2-system-line v2-system-line-waiting" data-testid="thread-waiting-line">
            <DotsIcon size={14} />
            <span>
              Waiting its turn: {blockingLease.person}&apos;s agent is changing {component?.title ?? 'this component'} now.{' '}
              {thread.claim.person}&apos;s request starts when theirs is done.
            </span>
          </li>
        )}
      </ol>

      {thread.type === 'decision' && thread.decision && (
        <section className="v2-decision-box" data-testid="decision-box" aria-label="Decision">
          <div className="v2-decision-head">
            <CheckIcon size={14} />
            <span>Decision</span>
          </div>
          <p className="v2-decision-text">{thread.decision.text}</p>
          <div className="v2-decision-meta">
            <span>
              {thread.decision.by} · {formatTime(thread.decision.at)}
            </span>
            <span>Added to the task summary</span>
          </div>
        </section>
      )}

      <form
        className="v2-composer"
        data-testid="composer-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(false);
        }}
      >
        <div className="v2-to-row" role="group" aria-label="Send to">
          <span className="v2-type-label">To:</span>
          <button
            type="button"
            className={`v2-pill-btn${effectiveTo === 'thread' ? ' v2-active' : ''}`}
            data-testid="to-thread"
            aria-pressed={effectiveTo === 'thread' ? 'true' : 'false'}
            onClick={() => setTo('thread')}
          >
            The thread
          </button>
          <GuardedButton
            allowed={canAskAgent.ok}
            why={canAskAgent.ok ? undefined : canAskAgent.why}
            active={effectiveTo === 'agent'}
            className={`v2-pill-btn${effectiveTo === 'agent' ? ' v2-active' : ''}`}
            testId="to-agent"
            onClick={() => setTo('agent')}
          >
            <BotIcon size={12} />
            <span>My agent</span>
          </GuardedButton>
          {otherPeople.length > 0 && (
            <select
              className="v2-select"
              aria-label="Send to person"
              data-testid="to-person-select"
              value={typeof effectiveTo === 'object' ? effectiveTo.person : ''}
              onChange={(e) => {
                const name = e.target.value;
                setTo(name ? { person: name } : 'thread');
              }}
            >
              <option value="">@person</option>
              {otherPeople.map((p) => (
                <option key={p.name} value={p.name}>
                  @{p.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <textarea
          ref={inputRef}
          rows={2}
          aria-label="Message"
          data-testid="composer-input"
          placeholder={effectiveTo === 'agent' ? 'Ask your agent to change this…' : 'Reply in this thread…'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              handleSend(false);
            }
          }}
        />
        <div className="v2-composer-actions">
          {showSuggestButton && (
            <button
              type="button"
              className="v2-btn"
              data-testid="composer-suggest"
              disabled={text.trim() === ''}
              onClick={() => handleSend(true)}
            >
              Suggest answer
            </button>
          )}
          <button type="submit" className="v2-btn v2-btn-primary" data-testid="composer-send" disabled={text.trim() === ''}>
            Send
          </button>
        </div>
      </form>
    </aside>
  );
}
