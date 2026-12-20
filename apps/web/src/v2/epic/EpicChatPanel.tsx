import { v2 } from '@agent-board/model';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { AgentQueueState, AgentTypingRow } from '../AgentTypingRow';
import { readSavedTo, writeSavedTo } from '../composerTo';
import { Avatar } from './Avatar';
import { formatAgo } from './formatTime';
import { BotIcon, ChevronDownIcon } from './icons';
import { ProposalCard } from './ProposalCard';
import { canActor } from './viewer';

/** Scroll epic chat to one message (after the panel renders), e.g. from an agent's queue. */
export function revealEpicMessage(messageId: string): void {
  const reveal = () => {
    const el = document.querySelector<HTMLElement>(`[data-testid="epic-msg-${messageId.replace(/["\\]/g, '\\$&')}"]`);
    el?.scrollIntoView?.({ block: 'center' });
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(reveal);
  else setTimeout(reveal, 0);
}

/** Never guess pronouns: a message to the sender's own agent says "to their agent". */
function formatToLabel(to: v2.Message['to']): string | null {
  if (to === 'thread') return null;
  if (to === 'agent') return 'to their agent';
  return `to @${to.person}`;
}

export function EpicChatPanel({
  doc,
  state,
  actor,
  agents,
  agentTaken,
  agentWorking,
  onConnectAgent,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  /** Connected agents on the board (from `agentsOnBoard`), used to drive the agent-typing placeholder. */
  agents?: readonly v2.AgentPresence[];
  /** Open request event ids currently taken (in progress) by the local CLI's agent. */
  agentTaken?: readonly string[];
  /** Last heartbeat timestamp and optional short status note per taken event id. */
  agentWorking?: Readonly<Record<string, { at: number; note?: string }>>;
  /** Opens the Connect your agent popover when the agent is offline. */
  onConnectAgent?: () => void;
}) {
  const epicMessages = useMemo(() => state.messages.filter((m) => m.thread === 'epic'), [state.messages]);
  const sideByName = useMemo(() => new Map(state.people.map((p) => [p.name, p.side])), [state.people]);
  const otherPeople = useMemo(
    () => state.people.filter((p) => !actor || p.name !== actor.person),
    [state.people, actor],
  );

  const commentPerm = useMemo(() => canActor('comment', actor, state), [actor, state]);
  const askAgentPerm = useMemo(() => canActor('ask-agent', actor, state), [actor, state]);

  const boardId = state.meta.id ?? state.epic?.id ?? null;
  const viewerName = actor?.person ?? null;
  const [target, setTarget] = useState<string>(
    () => readSavedTo(boardId, 'epic', viewerName) ?? (askAgentPerm.ok ? 'agent' : 'thread'),
  );
  const [text, setText] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  const agentWork = useMemo(
    () => v2.epicChatAgentWork(state, { agents, now }),
    [state, agents, now],
  );

  const queueByMessageId = useMemo(() => {
    const owners = new Set<string>();
    for (const m of epicMessages) {
      if (!m.byAgent && m.to === 'agent') owners.add(m.by);
    }
    const map = new Map<string, v2.AgentQueueItem>();
    for (const owner of owners) {
      for (const q of v2.agentQueue(state, owner)) {
        if (q.thread === 'epic') map.set(q.messageId, q);
      }
    }
    return map;
  }, [state, epicMessages]);
  const takenSet = useMemo(() => new Set(agentTaken ?? []), [agentTaken]);

  const hasPendingAgent = agentWork !== null;
  useEffect(() => {
    if (!hasPendingAgent) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [hasPendingAgent]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [epicMessages.length, hasPendingAgent]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 32;
  };

  // Restore remembered epic chat target when switching board or viewer.
  useEffect(() => {
    const saved = readSavedTo(boardId, 'epic', viewerName);
    setTarget(saved ?? (askAgentPerm.ok ? 'agent' : 'thread'));
  }, [boardId, viewerName]);

  const effectiveTarget = target === 'agent' && !askAgentPerm.ok ? 'thread' : target;

  // Track the first used proposal and the newest proposal in epic chat.
  const { firstUsedIdx, newestProposalIdx } = useMemo(() => {
    let firstUsed = -1;
    let newestProposal = -1;
    for (let i = 0; i < epicMessages.length; i++) {
      const p = epicMessages[i]!.proposal;
      if (!p) continue;
      newestProposal = i;
      if (firstUsed < 0 && p.usedBy != null) firstUsed = i;
    }
    return { firstUsedIdx: firstUsed, newestProposalIdx: newestProposal };
  }, [epicMessages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !commentPerm.ok) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    let to: v2.Message['to'] = 'thread';
    if (effectiveTarget === 'agent') {
      if (!askAgentPerm.ok) return;
      to = 'agent';
    } else if (effectiveTarget.startsWith('person:')) {
      to = { person: effectiveTarget.slice('person:'.length) };
    }
    stickToBottomRef.current = true;
    v2.addMessage(doc, {
      thread: 'epic',
      by: actor.person,
      byAgent: false,
      to,
      text: trimmed,
    });
    setText('');
  };

  const epicTitle = state.epic?.title?.trim();

  return (
    <aside className="ep-panel ep-chat" aria-label="Epic chat" data-testid="epic-chat">
      <div className="ep-chat-head">
        <b>Chat · {epicTitle ? `${epicTitle} epic` : 'Epic'}</b>
        <span className="ep-mu">Talk to the team or to your agent. Agents put the results on the board.</span>
      </div>

      <div className="ep-chat-msgs" ref={listRef} onScroll={handleScroll} data-testid="epic-chat-messages">
        {epicMessages.length === 0 && !agentWork ? (
          <p className="ep-empty">Add sources in Workshop, then ask your agent for a brief. Discuss the draft here.</p>
        ) : (
          <>
            {epicMessages.map((msg, idx) => {
              const side = sideByName.get(msg.by) ?? 'product';
              const toLabel = formatToLabel(msg.to);
              const isNewest = idx === newestProposalIdx;
              const isRevision = firstUsedIdx >= 0 && idx > firstUsedIdx;
              return (
                <article key={msg.id} className="ep-msg" data-testid={`epic-msg-${msg.id}`}>
                  {msg.byAgent ? (
                    <span className={`ep-agent-av is-${side}`} aria-hidden="true">
                      <BotIcon size={12} />
                    </span>
                  ) : (
                    <Avatar name={msg.by} side={side} size={20} />
                  )}
                  <div className="ep-mb">
                    <span className="ep-msg-meta">
                      <b>{msg.byAgent ? `${msg.by}'s agent` : msg.by}</b>{' '}
                      <span className="ep-mu">
                        {toLabel ? `· ${toLabel} ` : ''}·{' '}
                        <time dateTime={new Date(msg.at).toISOString()} title={new Date(msg.at).toLocaleString()}>
                          {formatAgo(msg.at, now)}
                        </time>
                      </span>
                    </span>
                    <span className="ep-msg-text">{msg.text}</span>
                    {(() => {
                      const q = queueByMessageId.get(msg.id);
                      return q ? (
                        <AgentQueueState item={q} taken={takenSet.has(q.id)} working={agentWorking?.[q.id]} now={now} />
                      ) : null;
                    })()}
                    {msg.proposal && (
                      <ProposalCard
                        doc={doc}
                        state={state}
                        message={msg}
                        actor={actor}
                        isNewest={isNewest}
                        isRevision={isRevision}
                      />
                    )}
                  </div>
                </article>
              );
            })}
            {agentWork && (
              <AgentTypingRow
                work={agentWork}
                variant="epic"
                side={sideByName.get(agentWork.person) ?? 'product'}
                onConnectAgent={actor?.side !== 'sales' ? onConnectAgent : undefined}
              />
            )}
          </>
        )}
      </div>

      <form className="ep-composer" onSubmit={handleSend} data-testid="epic-chat-composer">
        <div className="ep-composer-to">
          <label htmlFor="v2-epic-chat-to" className="ep-mu">
            To
          </label>
          <span className="ep-to-select">
            <select
              id="v2-epic-chat-to"
              data-testid="epic-chat-to"
              value={effectiveTarget}
              disabled={!commentPerm.ok}
              onChange={(e) => {
                const next = e.target.value;
                setTarget(next);
                writeSavedTo(boardId, 'epic', viewerName, next);
              }}
              title={!commentPerm.ok ? commentPerm.why : !askAgentPerm.ok && target === 'agent' ? askAgentPerm.why : undefined}
            >
              <option value="agent" disabled={!askAgentPerm.ok} title={askAgentPerm.ok ? undefined : askAgentPerm.why}>
                My agent{!askAgentPerm.ok ? ' (unavailable)' : ''}
              </option>
              <option value="thread">Everyone</option>
              {otherPeople.map((p) => (
                <option key={p.name} value={`person:${p.name}`}>
                  @{p.name}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={11} aria-hidden="true" />
          </span>
        </div>

        <div className="ep-composer-row">
          <label htmlFor="v2-epic-chat-input" className="v2-sr-only">
            Message
          </label>
          <input
            id="v2-epic-chat-input"
            data-testid="epic-chat-input"
            value={text}
            disabled={!commentPerm.ok}
            title={!commentPerm.ok ? commentPerm.why : undefined}
            onChange={(e) => setText(e.target.value)}
            placeholder={commentPerm.ok ? 'Ask your agent or the team…' : commentPerm.why}
            autoComplete="off"
          />
          <button
            type="submit"
            className="v2-btn v2-btn-primary ep-send"
            data-testid="epic-chat-send"
            disabled={!commentPerm.ok || !text.trim()}
            title={!commentPerm.ok ? commentPerm.why : undefined}
          >
            Send
          </button>
        </div>
      </form>
    </aside>
  );
}
