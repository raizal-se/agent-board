import type { v2 } from '@agent-board/model';
import { BotIcon } from './thread/icons';
import './agent-typing.css';

export function formatElapsed(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 60_000) return `${Math.max(1, Math.floor(safe / 1000))}s`;
  const totalMins = Math.floor(safe / 60_000);
  if (totalMins < 60) return `${totalMins}m`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export interface AgentTypingRowProps {
  work: v2.AgentWorkStatus;
  /** Visual container variant: `'thread'` renders an `<li>` inside `.v2-th-messages`, `'epic'` renders an `<article>` inside `.ep-chat-msgs`. */
  variant: 'thread' | 'epic';
  /** Person's side (used for the epic chat bot avatar tint). */
  side?: v2.PersonSide;
  /** Opens the Connect your agent popover when the agent is offline. */
  onConnectAgent?: () => void;
}

/**
 * In-chat placeholder message shown while a person's agent is handling a request.
 * Supports four states driven by `work.state`: `sent`, `working`, `offline`, and `slow`.
 */
export function AgentTypingRow({ work, variant, side = 'product', onConnectAgent }: AgentTypingRowProps) {
  const filesSuffix =
    work.changedFiles > 0 ? ` · changed ${work.changedFiles} ${work.changedFiles === 1 ? 'file' : 'files'}` : '';

  const statusContent = (() => {
    switch (work.state) {
      case 'sent':
        return (
          <>
            <span className="v2-typing-pulse" aria-hidden="true" />
            <span className="v2-typing-text">Sent to {work.person}&apos;s agent</span>
          </>
        );
      case 'working':
        return (
          <>
            <span className="v2-typing-dots" aria-hidden="true">
              <span className="v2-typing-dot" />
              <span className="v2-typing-dot" />
              <span className="v2-typing-dot" />
            </span>
            <span className="v2-typing-text">
              {work.person}&apos;s agent is working…{filesSuffix}
            </span>
          </>
        );
      case 'slow':
        return (
          <>
            <span className="v2-typing-dots is-slow" aria-hidden="true">
              <span className="v2-typing-dot" />
              <span className="v2-typing-dot" />
              <span className="v2-typing-dot" />
            </span>
            <span className="v2-typing-text">
              {work.person}&apos;s agent is still working… · {formatElapsed(work.elapsedMs)}
              {filesSuffix}
            </span>
          </>
        );
      case 'offline':
        return (
          <span className="v2-typing-text is-offline">
            {work.person}&apos;s agent isn&apos;t connected. It will pick this up when it runs <code>wait</code>.
            {onConnectAgent && (
              <>
                {' '}
                <button
                  type="button"
                  className="v2-typing-link"
                  data-testid="agent-typing-connect"
                  onClick={onConnectAgent}
                >
                  Connect your agent
                </button>
              </>
            )}
          </span>
        );
    }
  })();

  if (variant === 'epic') {
    return (
      <article
        className="ep-msg v2-typing-row"
        role="status"
        aria-live="polite"
        data-testid="agent-typing"
        data-state={work.state}
      >
        <span className={`ep-agent-av is-${side}`} aria-hidden="true">
          <BotIcon size={12} />
        </span>
        <div className="ep-mb">
          <span className="ep-msg-meta">
            <b>{work.person}&apos;s agent</b>
          </span>
          <div className="v2-typing-body">{statusContent}</div>
        </div>
      </article>
    );
  }

  return (
    <li
      className="v2-th-msg v2-th-msg-agent v2-typing-row"
      role="status"
      aria-live="polite"
      data-testid="agent-typing"
      data-state={work.state}
    >
      <span className="v2-th-av v2-th-av-bot" aria-hidden="true">
        <BotIcon size={13} />
      </span>
      <div className="v2-th-mb">
        <span className="v2-th-who">
          <b>{work.person}&apos;s agent</b>
        </span>
        <div className="v2-typing-body">{statusContent}</div>
      </div>
    </li>
  );
}
