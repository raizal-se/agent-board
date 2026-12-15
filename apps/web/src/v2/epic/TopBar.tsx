import type { v2 } from '@agent-board/model';
import type { ConnectionStatus } from '@agent-board/sync';
import { Avatar } from './Avatar';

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
  onInvite,
}: {
  epicTitle: string;
  status: ConnectionStatus;
  isPeer?: boolean;
  onlinePeople: readonly OnlinePerson[];
  forYouCount: number;
  onForYou: () => void;
  onInvite?: () => void;
}) {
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

  return (
    <header className="v2-topbar" data-testid="epic-topbar">
      <div className="v2-topbar-left">
        <span className="v2-logo">agent-board</span>
        <span className="v2-epic-tag">Epic</span>
        <h1 className="v2-epic-title" data-testid="epic-title">
          {epicTitle || 'Untitled epic'}
        </h1>
      </div>

      <div className="v2-topbar-right">
        <button type="button" className="v2-btn" data-testid="for-you-button" onClick={onForYou}>
          <span>For you</span>
          {forYouCount > 0 && (
            <span className="v2-count-badge" data-testid="for-you-count">
              {forYouCount}
            </span>
          )}
        </button>

        <span className="v2-live-pill" data-testid="live-status" data-status={status}>
          <span className={`v2-live-dot${isOnline ? '' : ' is-offline'}`} aria-hidden="true" />
          <span>{liveText}</span>
        </span>

        <div className="v2-avatars-row" aria-label="People online">
          {onlinePeople.map((p) => (
            <Avatar key={p.name} name={p.name} side={p.side} size={24} />
          ))}
        </div>

        {onInvite && (
          <button type="button" className="v2-btn v2-btn-primary" data-testid="invite-button" onClick={onInvite}>
            Invite
          </button>
        )}
      </div>
    </header>
  );
}
