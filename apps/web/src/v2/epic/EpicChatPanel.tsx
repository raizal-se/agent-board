import { v2 } from '@agent-board/model';
import { useEffect, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { Avatar } from './Avatar';
import { formatTime } from './formatTime';
import { BotIcon, SendIcon } from './icons';
import { ProposalCard } from './ProposalCard';
import { canActor } from './viewer';

function formatToLabel(to: v2.Message['to'], by: string): string | null {
  if (to === 'thread') return null;
  if (to === 'agent') return `to ${by}'s agent`;
  return `to @${to.person}`;
}

export function EpicChatPanel({
  doc,
  state,
  actor,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
}) {
  const epicMessages = useMemo(() => state.messages.filter((m) => m.thread === 'epic'), [state.messages]);
  const sideByName = useMemo(() => new Map(state.people.map((p) => [p.name, p.side])), [state.people]);
  const otherPeople = useMemo(
    () => state.people.filter((p) => !actor || p.name !== actor.person),
    [state.people, actor],
  );

  const commentPerm = useMemo(() => canActor('comment', actor, state), [actor, state]);
  const askAgentPerm = useMemo(() => canActor('ask-agent', actor, state), [actor, state]);

  const [target, setTarget] = useState<string>(askAgentPerm.ok ? 'agent' : 'thread');
  const [text, setText] = useState('');

  // Reset `target` when ask-agent permission changes (e.g. actor connects/loses agent or changes).
  useEffect(() => {
    setTarget((prev) => {
      if (!askAgentPerm.ok && prev === 'agent') return 'thread';
      return prev;
    });
  }, [askAgentPerm.ok]);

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
    if (target === 'agent') {
      if (!askAgentPerm.ok) return;
      to = 'agent';
    } else if (target.startsWith('person:')) {
      to = { person: target.slice('person:'.length) };
    }
    v2.addMessage(doc, {
      thread: 'epic',
      by: actor.person,
      byAgent: false,
      to,
      text: trimmed,
    });
    setText('');
  };

  return (
    <aside className="v2-chat-panel" aria-label="Epic chat" data-testid="epic-chat">
      <div className="v2-chat-head">
        <h2>Epic chat</h2>
      </div>

      <div className="v2-chat-messages" data-testid="epic-chat-messages">
        {epicMessages.length === 0 ? (
          <p className="v2-muted">Ask your agent to split the brief into tasks, or talk with the team here.</p>
        ) : (
          epicMessages.map((msg, idx) => {
            const side = sideByName.get(msg.by) ?? 'product';
            const toLabel = formatToLabel(msg.to, msg.by);
            const isNewest = idx === newestProposalIdx;
            const isRevision = firstUsedIdx >= 0 && idx > firstUsedIdx;
            return (
              <article key={msg.id} className="v2-msg" data-testid={`epic-msg-${msg.id}`}>
                <div className="v2-msg-meta">
                  {msg.byAgent ? (
                    <span className="v2-agent-avatar" aria-hidden="true">
                      <BotIcon size={14} />
                    </span>
                  ) : (
                    <Avatar name={msg.by} side={side} size={22} />
                  )}
                  <span className="v2-msg-author">{msg.byAgent ? `${msg.by}'s agent` : msg.by}</span>
                  {toLabel && <span className="v2-msg-to">{toLabel}</span>}
                  <time className="v2-msg-time">{formatTime(msg.at)}</time>
                </div>
                <p className="v2-msg-text">{msg.text}</p>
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
              </article>
            );
          })
        )}
      </div>

      <form className="v2-composer" onSubmit={handleSend} data-testid="epic-chat-composer">
        <div className="v2-composer-to">
          <label htmlFor="v2-epic-chat-to">To</label>
          <select
            id="v2-epic-chat-to"
            data-testid="epic-chat-to"
            value={target}
            disabled={!commentPerm.ok}
            onChange={(e) => setTarget(e.target.value)}
            title={!commentPerm.ok ? commentPerm.why : !askAgentPerm.ok && target === 'agent' ? askAgentPerm.why : undefined}
          >
            <option value="thread">Everyone</option>
            <option value="agent" disabled={!askAgentPerm.ok} title={askAgentPerm.ok ? undefined : askAgentPerm.why}>
              My agent{!askAgentPerm.ok ? ' (unavailable)' : ''}
            </option>
            {otherPeople.map((p) => (
              <option key={p.name} value={`person:${p.name}`}>
                @{p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="v2-composer-row">
          <textarea
            rows={2}
            data-testid="epic-chat-input"
            value={text}
            disabled={!commentPerm.ok}
            title={!commentPerm.ok ? commentPerm.why : undefined}
            onChange={(e) => setText(e.target.value)}
            placeholder={commentPerm.ok ? 'Write a message…' : commentPerm.why}
          />
          <button
            type="submit"
            className="v2-btn v2-btn-primary"
            data-testid="epic-chat-send"
            disabled={!commentPerm.ok || !text.trim()}
            title={!commentPerm.ok ? commentPerm.why : undefined}
          >
            <SendIcon size={14} />
            <span>Send</span>
          </button>
        </div>
      </form>
    </aside>
  );
}
