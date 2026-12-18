import { v2 } from '@agent-board/model';
import type { ConnectionStatus } from '@agent-board/sync';
import { useEffect, useRef, useState } from 'react';
import type { Session } from '../../peer/session';
import { useSession } from '../../peer/useSession';
import { agentsOnBoard, agentWorkByName, type AgentOnBoard } from '../../peer/words';
import { AgentQueueBadge } from './AgentQueueBadge';
import { Avatar } from './Avatar';
import { AgentStatusBadge, ConnectAgentMenu } from './ConnectAgentMenu';
import { LogoMark } from './icons';
import { InviteMenu } from './InviteMenu';

export interface OnlinePerson {
  name: string;
  side: v2.PersonSide;
}

export function TopBar({
  epicTitle,
  status,
  isPeer = false,
  onlinePeople,
  forYouCount,
  onForYou,
  session,
  me,
  connectAgentOpen,
  onConnectAgentOpenChange,
  state,
  onOpenAgentRequest,
  onOpenBrief,
}: {
  epicTitle: string;
  status: ConnectionStatus;
  isPeer?: boolean;
  onlinePeople: readonly OnlinePerson[];
  forYouCount: number;
  onForYou: () => void;
  /** The board's session: Invite opens the invite popover. Without it, Invite explains the CLI. */
  session?: Session;
  /** Current viewer fallback when session has not announced `me`. */
  me?: { person: string; side: v2.PersonSide } | null;
  connectAgentOpen?: boolean;
  onConnectAgentOpenChange?: (open: boolean) => void;
  /** The epic: with it, each agent badge counts and lists that agent's open requests. */
  state?: v2.EpicState;
  /** A row in an agent's queue was clicked: go to its task and thread, or epic chat. */
  onOpenAgentRequest?: (item: v2.AgentQueueItem) => void;
  /** Clicking the Plan status chip opens the epic brief / Plan Contract drawer. */
  onOpenBrief?: () => void;
}) {
  const sessionView = useSession(session);
  const agents = session ? agentsOnBoard(sessionView) : [];
  const agentByName = new Map(agents.map((a) => [a.name, a]));
  const onlineNames = new Set(onlinePeople.map((p) => p.name));
  const extraAgents = agents.filter((a) => !onlineNames.has(a.name));
  const workByName = agentWorkByName(sessionView);
  const badge = (a: AgentOnBoard) =>
    state ? (
      <AgentQueueBadge agent={a} state={state} work={workByName.get(a.name)} onOpenRequest={onOpenAgentRequest} />
    ) : (
      <AgentStatusBadge agent={a} />
    );

  const isOnline = status === 'online';
  const liveText = isOnline
    ? onlinePeople.length > 0
      ? `Live · ${onlinePeople.length} here`
      : 'Live'
    : status === 'connecting'
      ? 'Connecting…'
      : isPeer
        ? 'Offline · on your own copy'
        : 'Offline';

  const [inviteOpen, setInviteOpen] = useState(false);
  const inviteRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!inviteOpen) return;
    const close = (e: PointerEvent) => {
      if (!inviteRef.current?.contains(e.target as Node)) setInviteOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [inviteOpen]);

  const plan = state ? v2.planStatus(state) : null;
  const planChipLabel =
    plan?.status === 'agreed'
      ? 'Plan: agreed'
      : plan?.status === 'in-review'
        ? 'Plan: in review'
        : 'Plan: drafting';

  return (
    <header className="ep-bar" data-testid="epic-topbar">
      <a className="ep-brand ep-brand-link" href="?home" data-testid="home-link" title="Home: start a board, connect your agent, share it">
        <span className="ep-logo" aria-hidden="true">
          <LogoMark size={14} />
        </span>
        <b className="ep-brand-name">agent-board</b>
      </a>
      <span className="ep-crumb-sep" aria-hidden="true">
        /
      </span>
      <span className="ep-chip ep-chip-ink">Epic</span>
      <h1 className="ep-epic-title" data-testid="epic-title">
        {epicTitle || 'Untitled epic'}
      </h1>
      {plan && (
        <button
          type="button"
          className={`ep-plan-badge is-${plan.status} ep-plan-badge-btn`}
          data-testid="topbar-plan-status"
          data-plan-status={plan.status}
          title={plan.next}
          onClick={onOpenBrief}
        >
          {planChipLabel}
        </button>
      )}

      <div className="ep-spacer" />

      <button type="button" className="v2-btn" data-testid="for-you-button" onClick={onForYou}>
        <span>For you</span>
        {forYouCount > 0 && (
          <span className="v2-count-badge" data-testid="for-you-count">
            {forYouCount}
          </span>
        )}
      </button>

      <span className={`ep-chip ep-live${isOnline ? '' : ' is-offline'}`} data-testid="live-status" data-status={status}>
        <svg width="8" height="8" aria-hidden="true">
          <circle cx="4" cy="4" r="4" fill={isOnline ? '#17803d' : status === 'connecting' ? '#8a8983' : '#a11d34'} />
        </svg>
        <span>{liveText}</span>
      </span>

      <div className="ep-people" aria-label="People online">
        {onlinePeople.map((p) => {
          const agent = agentByName.get(p.name);
          if (!agent) return <Avatar key={p.name} name={p.name} side={p.side} size={28} ring />;
          return (
            <span key={p.name} className="ep-person-agent">
              <Avatar name={p.name} side={p.side} size={28} ring />
              {badge(agent)}
            </span>
          );
        })}
        {extraAgents.map((a) => (
          <span key={a.name} className="ep-person-agent">
            <Avatar name={a.name} side={a.side} size={28} ring />
            {badge(a)}
          </span>
        ))}
      </div>

      <ConnectAgentMenu
        session={session}
        me={me}
        epicTitle={epicTitle}
        open={connectAgentOpen}
        onOpenChange={onConnectAgentOpenChange}
      />

      {session ? (
        <InviteMenu session={session} />
      ) : (
        <div className="ep-invite" ref={inviteRef}>
          <button type="button" className="v2-btn" data-testid="invite-button" aria-expanded={inviteOpen} onClick={() => setInviteOpen((o) => !o)}>
            Invite
          </button>
          {inviteOpen && (
            <div className="ep-invite-pop" role="dialog" aria-label="Invite" data-testid="invite-help">
              <b>Invite a person</b>
              <span>
                On a laptop that watches this board, run <code>agent-board invite &lt;folder&gt;</code>. Send the link to the people you work with.
              </span>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
