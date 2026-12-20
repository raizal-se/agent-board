import { halfOf, SALES_NO_AGENT, v2 } from '@agent-board/model';
import { useEffect, useRef, useState } from 'react';
import { copyText } from '../../peer/SharedBar';
import type { Session, SessionView } from '../../peer/session';
import { EMPTY_VIEW } from '../../peer/session';
import { useSession } from '../../peer/useSession';
import { agentsOnBoard, type AgentOnBoard } from '../../peer/words';
import { agentStatusLabel, type AgentStatus } from './agentStatus';

export interface ConnectAgentMenuProps {
  /** The board's session, when connected (hub or peer). */
  session?: Session;
  /** Fallback viewer identity when the session has not announced `me` yet. */
  me?: { person: string; side: v2.PersonSide } | null;
  /** Epic title used in the generated prompt. */
  epicTitle?: string;
  /** Extra or override class name for the trigger button. Default `v2-btn`. */
  className?: string;
  /** Optional controlled open state (e.g. opened from an offline agent hint in chat). */
  open?: boolean;
  /** Called when the popover opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * The viewer's own agent (Epic header): the button says Agent listening, Agent working or
   * Connect your agent, and only the last shows the warning dot. Without it the button keeps
   * saying Connect your agent, with the dot while no agent is on the board.
   */
  status?: AgentStatus;
}

/**
 * Small status badge for a connected agent ("listening" or "working") in the v2 top bars.
 * Keeps v1's `agent-badge` testid and `data-name`/`data-state` attributes.
 */
export function AgentStatusBadge({
  agent,
  showName = false,
}: {
  agent: AgentOnBoard;
  /** Show the person's name before the state (used on the task bar where avatars aren't listed). */
  showName?: boolean;
}) {
  const title =
    agent.state === 'listening'
      ? `${agent.name}'s agent is listening for requests`
      : `${agent.name}'s agent is working`;
  return (
    <span
      className={`v2-agent-badge v2-agent-${agent.state}`}
      data-testid="agent-badge"
      data-name={agent.name}
      data-state={agent.state}
      title={title}
    >
      <span className="v2-agent-badge-dot" aria-hidden="true" />
      <span>{showName ? `${agent.name} · ${agent.state}` : agent.state}</span>
    </span>
  );
}

/** Build the v2 agent prompt and metadata for the current session view. */
export function promptInfoFor(
  view: SessionView,
  meFallback?: { person: string; side: v2.PersonSide } | null,
  epicTitle?: string,
): {
  prompt: string;
  isLocal: boolean;
  hasInvite: boolean;
  hasFolder: boolean;
} {
  const person = view.me ?? (meFallback ? { name: meFallback.person, side: meFallback.side } : null);
  const name = person?.name || 'me';
  const side = halfOf(person?.side ?? 'product') ?? 'product';
  const title = epicTitle || view.boardName || 'agent-board';
  const isLocal = view.mode === 'hub';

  if (isLocal) {
    const folder = view.folder?.trim() || '<folder>';
    const cli = view.cli?.trim() || undefined;
    return {
      prompt: v2.agentPromptV2({
        name,
        side,
        epicTitle: title,
        invite: null,
        cli,
        local: { folder },
      }),
      isLocal: true,
      hasInvite: false,
      hasFolder: Boolean(view.folder?.trim()),
    };
  }

  return {
    prompt: v2.agentPromptV2({
      name,
      side,
      epicTitle: title,
      invite: view.link,
    }),
    isLocal: false,
    hasInvite: Boolean(view.link),
    hasFolder: false,
  };
}

/**
 * The "Connect your agent" button and popover for the v2 top bars (Epic and Task).
 */
export function ConnectAgentMenu({
  session,
  me,
  epicTitle,
  className = 'v2-btn',
  open: openProp,
  onOpenChange,
  status,
}: ConnectAgentMenuProps) {
  const sessionView = useSession(session);
  const view = session ? sessionView : EMPTY_VIEW;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (openProp === undefined) setInternalOpen(resolved);
    onOpenChange?.(resolved);
  };
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const side = view.me?.side ?? me?.side;
  const isSales = side === 'sales';
  const agents = agentsOnBoard(view);
  const noAgents = agents.length === 0;
  const showHint = status ? status === 'offline' : noAgents;
  const label = status ? agentStatusLabel(status) : 'Connect your agent';
  const statusTitle =
    status === 'listening'
      ? 'Your agent is listening for requests. Click for the prompt.'
      : status === 'working'
        ? 'Your agent was active in the last 5 minutes. New requests wait for it until it listens again.'
        : undefined;

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const { prompt, isLocal, hasInvite, hasFolder } = promptInfoFor(view, me, epicTitle);

  const handleCopy = () => {
    void copyText(prompt, promptRef.current).then((ok) => {
      if (!ok) return;
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="v2-connect-wrap" ref={wrapRef}>
      <button
        type="button"
        className={className}
        data-testid="connect-agent-button"
        disabled={isSales}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-agent-status={status}
        title={
          isSales
            ? SALES_NO_AGENT
            : statusTitle ?? (showHint ? 'No agent connected yet. Click to connect your agent.' : 'Connect your agent')
        }
        onClick={() => setOpen((o) => !o)}
      >
        {showHint && !isSales && <span className="v2-connect-dot" data-testid="connect-agent-hint" aria-hidden="true" />}
        {status && status !== 'offline' && !isSales && (
          <span className={`v5-agent-dot is-${status}`} data-testid="agent-status-dot" aria-hidden="true" />
        )}
        <span>{isSales ? 'Connect your agent' : label}</span>
      </button>
      {open && !isSales && (
        <div
          className="v2-connect-pop"
          role="dialog"
          aria-label="Connect your agent"
          data-testid="connect-agent"
          data-mode={isLocal ? 'local' : 'peer'}
        >
          <b>Connect your agent</b>
          <p className="v2-connect-desc">
            {isLocal
              ? 'Paste this into your AI agent (for example Claude Code). It tells your agent to listen to this watched folder and where to write.'
              : 'Paste this into your AI agent (for example Claude Code). It tells your agent how to join this board and where to write.'}
          </p>
          <textarea
            ref={promptRef}
            className="v2-connect-prompt"
            readOnly
            value={prompt}
            data-testid="agent-prompt"
            rows={12}
            onFocus={(e) => e.currentTarget.select()}
          />
          {hasInvite && (
            <p className="v2-connect-warning" data-testid="prompt-warning">
              Anyone with this prompt can ask to join. Send it only to your own agent.
            </p>
          )}
          {!isLocal && !hasInvite && (
            <p className="v2-connect-hint">The prompt has no invite link: ask a person on the board for it.</p>
          )}
          {isLocal && !hasFolder && (
            <p className="v2-connect-hint">Replace &lt;folder&gt; with the folder path passed to agent-board watch.</p>
          )}
          <div className="v2-connect-actions">
            <button type="button" className="v2-btn v2-btn-primary" data-testid="copy" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy prompt'}
            </button>
            <button type="button" className="v2-btn" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
