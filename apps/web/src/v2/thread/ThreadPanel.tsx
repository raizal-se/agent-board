import { v2 } from '@agent-board/model';
import { type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AgentQueueState, AgentTypingRow } from '../AgentTypingRow';
import { decodeTo, encodeTo, readSavedTo, writeSavedTo } from '../composerTo';
import { useEpic } from '../state';
import { ChangeCard } from './ChangeCard';
import { GuardedButton } from './controls';
import { AlertIcon, BotIcon, CheckIcon, DotsIcon, formatTime, QuestionIcon } from './icons';
import { pinKindOf } from './Pin';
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
export function ThreadPanel({ doc, threadId, viewer, onClose, agents, agentTaken, agentWorking, onConnectAgent }: ThreadPanelProps) {
  const state = useEpic(doc);
  const thread = state.threads.find((t) => t.id === threadId);
  const component = thread?.component ? state.components.find((c) => c.id === thread.component) : undefined;
  const messages = useMemo(() => state.messages.filter((m) => m.thread === threadId), [state.messages, threadId]);
  const peopleByName = useMemo(() => new Map(state.people.map((p) => [p.name, p])), [state.people]);

  const boardId = state.meta.id ?? state.epic?.id ?? null;
  const [to, setTo] = useState<v2.Message['to']>(
    () => decodeTo(readSavedTo(boardId, threadId, viewer.person)) ?? 'thread',
  );
  const chooseTo = (next: v2.Message['to']) => {
    setTo(next);
    writeSavedTo(boardId, threadId, viewer.person, encodeTo(next));
  };
  const [text, setText] = useState('');
  const [editingDecision, setEditingDecision] = useState(false);
  const [decisionDraft, setDecisionDraft] = useState('');
  const [attemptedClaim, setAttemptedClaim] = useState<v2.Claim | null>(null);
  const [lostNotice, setLostNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const questionForTipId = useId();

  const agentWork = useMemo(
    () => (thread ? v2.threadAgentWork(state, thread.id, { agents, now }) : null),
    [state, thread, agents, now],
  );
  const hasAgentWork = agentWork !== null;

  const queueByMessageId = useMemo(() => {
    if (!thread?.claim) return new Map<string, v2.AgentQueueItem>();
    return new Map(v2.agentQueue(state, thread.claim.person).map((q) => [q.messageId, q]));
  }, [state, thread?.claim]);
  const takenSet = useMemo(() => new Set(agentTaken ?? []), [agentTaken]);

  // Tick elapsed time while an agent is working so "Taking long" activates without doc changes.
  useEffect(() => {
    if (!hasAgentWork) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [hasAgentWork]);

  // Reset local per-thread state and restore remembered To choice when switching threads.
  useEffect(() => {
    setAttemptedClaim(null);
    setLostNotice(null);
    setEditingDecision(false);
    stickToBottomRef.current = true;
    setTo(decodeTo(readSavedTo(boardId, threadId, viewer.person)) ?? 'thread');
  }, [boardId, threadId, viewer.person]);

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, hasAgentWork, threadId]);

  const handleBodyScroll = () => {
    const el = bodyRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 32;
  };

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
        <div className="v2-th-head v2-th-row">
          <span className="v2-th-mu">Thread not found.</span>
          <span className="v2-th-fill" />
          {onClose && (
            <button type="button" className="v2-th-btn v2-th-sm" onClick={onClose} data-testid="thread-close" aria-label="Close">
              Close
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
  // A deprecated task is read-only: the thread stays readable, the composer is replaced by a note.
  const canComment = v2.can('comment', viewer, permCtx);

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
    chooseTo('thread');
    inputRef.current?.focus();
  };

  const handleSend = (asSuggestion = false) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (effectiveTo === 'agent' && !canAskAgent.ok) return;
    stickToBottomRef.current = true;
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

  const kind = pinKindOf(thread, state);
  const claimer = thread.claim?.person ?? null;
  const viewerHasClaim = claimer === viewer.person;
  const asker = messages[0]?.by ?? null;
  const askerHasAgent = asker ? peopleByName.get(asker)?.agent ?? false : false;
  const toHint = claimer ? (viewerHasClaim ? 'your agent takes requests here' : `${claimer}'s agent takes requests here`) : null;
  const placeholder =
    effectiveTo === 'agent'
      ? 'Ask your agent to change this…'
      : viewerHasClaim && canAskAgent.ok
        ? 'Reply, or ask your agent…'
        : 'Reply in this thread…';

  const resolveButton = (
    <GuardedButton
      allowed={canResolve.ok}
      why={canResolve.ok ? undefined : canResolve.why}
      className="v2-th-btn v2-th-sm"
      testId="thread-resolve"
      onClick={() => v2.setThreadState(doc, thread.id, 'resolved')}
    >
      Resolve
    </GuardedButton>
  );

  const typeButton = (type: v2.ThreadType, label: string, icon: ReactNode) => {
    const on = thread.type === type;
    return (
      <GuardedButton
        allowed={canChangeType.ok}
        why={canChangeType.ok ? undefined : canChangeType.why}
        active={on}
        className={`v2-th-btn v2-th-sm${on ? ` v2-th-on v2-th-on-${type}` : ''}`}
        testId={`type-${type}`}
        onClick={() => handleTypeClick(type)}
      >
        {icon}
        <span>{label}</span>
      </GuardedButton>
    );
  };

  return (
    <aside
      className="v2-thread-panel"
      role="region"
      aria-label={`Thread ${thread.number}`}
      data-testid="thread-panel"
      data-thread-id={thread.id}
    >
      <header className="v2-th-head" data-testid="thread-header">
        <div className="v2-th-row">
          <span className={`v2-th-pin v2-th-pin-${kind}`} data-testid="thread-number">
            {thread.number}
          </span>
          <b className="v2-th-anchor">{thread.anchor?.label || `Thread ${thread.number}`}</b>
          {component && component.title !== thread.anchor?.label && (
            <span className="v2-th-mu v2-th-component">· {component.title}</span>
          )}
          {thread.component === null && (
            <span className="v2-th-mu v2-th-component" data-testid="thread-where">
              · Task
            </span>
          )}
          <span className="v2-th-fill" />
          {onClose && (
            <button type="button" className="v2-th-btn v2-th-sm" onClick={onClose} data-testid="thread-close" aria-label="Close">
              Close
            </button>
          )}
        </div>

        <div className="v2-th-row" role="group" aria-label="Thread type" data-testid="type-picker">
          <span className="v2-th-mu v2-th-small">This thread is a</span>
          {typeButton('comment', 'Comment', null)}
          {typeButton('question', 'Question', null)}
          {typeButton('decision', 'Decision', thread.type === 'decision' ? <CheckIcon size={11} /> : null)}
        </div>

        {thread.type === 'question' && (
          <label className="v2-th-row v2-th-small">
            <span className="v2-th-mu">For</span>
            <span className="v2-tip-wrap">
              <select
                className="v2-th-select"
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
          <div className="v2-th-decision-form" data-testid="decision-form">
            <label htmlFor={`decision-input-${thread.id}`} className="v2-th-mu v2-th-small">
              What was decided?
            </label>
            <div className="v2-th-input-row">
              <input
                id={`decision-input-${thread.id}`}
                type="text"
                className="v2-th-input"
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
              <button type="button" className="v2-th-btn" onClick={() => setEditingDecision(false)}>
                Cancel
              </button>
              <button type="button" className="v2-th-btn v2-th-pri" data-testid="decision-save" onClick={handleSaveDecision}>
                Mark decision
              </button>
            </div>
          </div>
        )}

        {(thread.state === 'resolved' || thread.claim) && (
          <div className="v2-th-row v2-th-small" data-testid="claim-bar">
            {thread.state === 'resolved' ? (
              <>
                <span className="v2-th-mu">Resolved</span>
                <span className="v2-th-fill" />
                <GuardedButton
                  allowed={canReopen.ok}
                  why={canReopen.ok ? undefined : canReopen.why}
                  className="v2-th-btn v2-th-sm"
                  testId="thread-reopen"
                  onClick={() => v2.setThreadState(doc, thread.id, thread.claim ? 'claimed' : 'unclaimed')}
                >
                  Reopen
                </GuardedButton>
              </>
            ) : (
              <>
                <span className="v2-th-mu">
                  <b className="v2-th-ink">{claimer} has this</b>
                </span>
                <span className="v2-th-fill" />
                <GuardedButton
                  allowed={canRelease.ok}
                  why={canRelease.ok ? undefined : canRelease.why}
                  className="v2-th-btn v2-th-sm"
                  testId="claim-release"
                  onClick={handleRelease}
                >
                  Release
                </GuardedButton>
                {resolveButton}
              </>
            )}
          </div>
        )}
      </header>

      {lostNotice && (
        <div className="v2-th-lost" role="status" data-testid="lost-claim-banner">
          <AlertIcon size={13} />
          <span>{lostNotice}</span>
        </div>
      )}

      <div className="v2-th-body" ref={bodyRef} onScroll={handleBodyScroll}>
        <ol className="v2-th-messages" data-testid="thread-messages">
          {timeline.map((item) => {
            if (item.kind === 'claim') {
              const side = peopleByName.get(item.claim.person)?.side ?? 'product';
              return (
                <li key={item.id} className="v2-th-sys" data-testid="thread-system-line">
                  <Avatar name={item.claim.person} side={side} small />
                  <span>
                    <b className="v2-th-ink">{item.claim.person} picked this up</b> · {formatTime(item.claim.at)} · only their
                    agent edits from this thread
                  </span>
                </li>
              );
            }
            const m = item.message;
            if (m.system) {
              return (
                <li key={m.id} className="v2-th-sys" data-testid="thread-system-line">
                  <span>
                    {m.text} · {formatTime(m.at)}
                  </span>
                </li>
              );
            }
            const person = peopleByName.get(m.by);
            const side: v2.PersonSide = person?.side ?? 'product';
            const toLabel = m.to === 'agent' ? 'to their agent' : typeof m.to === 'object' ? `to ${m.to.person}` : null;
            const toAttr = m.to === 'agent' ? 'agent' : m.to === 'thread' ? 'thread' : `person:${m.to.person}`;
            const meta = [!m.byAgent && side === 'sales' ? 'sales' : null, toLabel, formatTime(m.at)].filter(Boolean).join(' · ');

            return (
              <li
                key={m.id}
                className={`v2-th-msg${m.byAgent ? ' v2-th-msg-agent' : ''}`}
                data-testid="thread-message"
                data-message-id={m.id}
                data-by-agent={m.byAgent ? 'true' : 'false'}
                data-to={toAttr}
              >
                {m.byAgent ? (
                  <span className="v2-th-av v2-th-av-bot" aria-hidden="true">
                    <BotIcon size={13} />
                  </span>
                ) : (
                  <Avatar name={m.by} side={side} />
                )}
                <div className="v2-th-mb">
                  <span className="v2-th-who">
                    <b className={!m.byAgent && side === 'sales' ? 'v2-th-sales' : undefined}>{m.byAgent ? `${m.by}'s agent` : m.by}</b>{' '}
                    <time className="v2-th-mu" dateTime={new Date(m.at).toISOString()}>
                      · {meta}
                    </time>
                  </span>
                  <p className="v2-th-text">{m.text}</p>
                  {(() => {
                    const q = queueByMessageId.get(m.id);
                    return q ? (
                      <AgentQueueState item={q} taken={takenSet.has(q.id)} working={agentWorking?.[q.id]} now={now} />
                    ) : null;
                  })()}
                  {m.change && m.change.length > 0 && (
                    <ChangeCard doc={doc} state={state} threadId={thread.id} versionIds={m.change} viewer={viewer} />
                  )}
                  {m.suggestion && (
                    <div className="v2-th-suggestion" data-testid="suggestion-bar">
                      {m.suggestion.accepted ? (
                        <span className="v2-th-suggestion-ok">
                          <CheckIcon size={12} />
                          <span>
                            Accepted by {m.suggestion.accepted.by} · {formatTime(m.suggestion.accepted.at)}
                          </span>
                        </span>
                      ) : (
                        <>
                          <span className="v2-th-mu">Suggested answer</span>
                          <GuardedButton
                            allowed={canAcceptSuggestion.ok}
                            why={canAcceptSuggestion.ok ? undefined : canAcceptSuggestion.why}
                            className="v2-th-btn v2-th-sm v2-th-pri"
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
                </div>
              </li>
            );
          })}

          {isWaitingOnLease && blockingLease && thread.claim && (
            <li className="v2-th-sys v2-th-waiting" data-testid="thread-waiting-line">
              <span className="v2-th-pin v2-th-pin-small v2-th-pin-waiting" aria-hidden="true">
                <DotsIcon size={10} />
              </span>
              <span>
                Waiting its turn: {blockingLease.person}&apos;s agent is changing {component?.title ?? 'this component'} now.{' '}
                {thread.claim.person}&apos;s request starts when theirs is done.
              </span>
            </li>
          )}

          {agentWork && (
            <AgentTypingRow
              work={agentWork}
              variant="thread"
              onConnectAgent={viewer.side !== 'sales' ? onConnectAgent : undefined}
            />
          )}
        </ol>

        {thread.type === 'decision' && thread.decision && (
          <section className="v2-th-decision" data-testid="decision-box" aria-label="Decision">
            <b className="v2-th-decision-head">
              <CheckIcon size={11} />
              <span>
                Decision · {thread.decision.by} · {formatTime(thread.decision.at)}
              </span>
            </b>
            <p className="v2-th-decision-text">{thread.decision.text}</p>
            <span className="v2-th-mu v2-th-small">Added to the task summary.</span>
          </section>
        )}

        {thread.state !== 'resolved' && !thread.claim && (
          <div className="v2-th-state" data-testid="claim-bar">
            <div className="v2-th-state-head">
              <span className="v2-th-pin v2-th-pin-small v2-th-pin-unclaimed" aria-hidden="true">
                <QuestionIcon size={10} />
              </span>
              Nobody has it yet
            </div>
            <span className="v2-th-state-text">
              {asker ? `${asker} asked${askerHasAgent ? '' : ' and has no agent'}. ` : ''}Anyone can take it.
            </span>
            <div className="v2-th-row">
              <GuardedButton
                allowed={canPickUp.ok}
                why={canPickUp.ok ? undefined : canPickUp.why}
                className="v2-th-btn v2-th-sm v2-th-pri"
                testId="claim-pickup"
                onClick={handlePickUp}
              >
                Pick up with my agent
              </GuardedButton>
              <button type="button" className="v2-th-btn v2-th-sm" data-testid="claim-just-reply" onClick={handleJustReply}>
                Just reply
              </button>
              <span className="v2-th-fill" />
              {resolveButton}
            </div>
          </div>
        )}
      </div>

      {!canComment.ok ? (
        <p className="v2-th-composer v2-th-mu" data-testid="composer-read-only">
          {canComment.why}
        </p>
      ) : (
      <form
        className="v2-th-composer"
        data-testid="composer-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(false);
        }}
      >
        <div className="v2-th-row v2-th-small" role="group" aria-label="Send to">
          <span className="v2-th-mu">To</span>
          <button
            type="button"
            className={`v2-th-btn v2-th-sm${effectiveTo === 'thread' ? ' v2-th-on' : ''}`}
            data-testid="to-thread"
            aria-pressed={effectiveTo === 'thread' ? 'true' : 'false'}
            onClick={() => chooseTo('thread')}
          >
            The thread
          </button>
          <GuardedButton
            allowed={canAskAgent.ok}
            why={canAskAgent.ok ? undefined : canAskAgent.why}
            active={effectiveTo === 'agent'}
            className={`v2-th-btn v2-th-sm${effectiveTo === 'agent' ? ' v2-th-on' : ''}`}
            testId="to-agent"
            onClick={() => chooseTo('agent')}
          >
            <BotIcon size={11} />
            <span>My agent</span>
          </GuardedButton>
          {otherPeople.length > 0 && (
            <select
              className="v2-th-select"
              aria-label="Send to person"
              data-testid="to-person-select"
              value={typeof effectiveTo === 'object' ? effectiveTo.person : ''}
              onChange={(e) => {
                const name = e.target.value;
                chooseTo(name ? { person: name } : 'thread');
              }}
            >
              <option value="">A person</option>
              {otherPeople.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          {toHint && <span className="v2-th-mu">· {toHint}</span>}
        </div>
        <div className="v2-th-input-row">
          <textarea
            ref={inputRef}
            rows={1}
            className="v2-th-input"
            aria-label="Message"
            data-testid="composer-input"
            placeholder={placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleSend(false);
              }
            }}
          />
          {showSuggestButton && (
            <button
              type="button"
              className="v2-th-btn"
              data-testid="composer-suggest"
              disabled={text.trim() === ''}
              onClick={() => handleSend(true)}
            >
              Suggest answer
            </button>
          )}
          <button type="submit" className="v2-th-btn v2-th-pri" data-testid="composer-send" disabled={text.trim() === ''}>
            Send
          </button>
        </div>
      </form>
      )}
    </aside>
  );
}

/** The design's letter avatars: product circle, engineering rounded square, sales diamond. */
function Avatar({ name, side, small }: { name: string; side: v2.PersonSide; small?: boolean }) {
  return (
    <span className={`v2-th-av v2-th-av-${side}${small ? ' v2-th-av-small' : ''}`} data-side={side} aria-hidden="true">
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}
