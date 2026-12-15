import { useEffect, useRef, useState } from 'react';
import { InviteLink, InvitePerson, OpenInvites, Requests } from '../../peer/SharedBar';
import type { Session, SessionView } from '../../peer/session';
import { useSession } from '../../peer/useSession';

/**
 * What the Invite popover can show for this page:
 * - `share`: the host's own tab, board not shared yet: one click makes the link.
 * - `starting`: shared, the link is on its way (the room is starting).
 * - `wait`: a guest that is not let in yet: they may not invite.
 * - `invite`: a person on the board: the link, personal invites and the requests to join.
 */
export type InviteStep = 'share' | 'starting' | 'wait' | 'invite';

export function inviteStep(view: SessionView): InviteStep {
  if (view.link && view.peer?.member !== false) return 'invite';
  if (view.peer && !view.peer.member) return 'wait';
  if (view.mode === 'hub' && !view.shared) return 'share';
  return 'starting';
}

/**
 * The Invite button of the v2 top bars, with its popover. The parts inside are the v1 invite flow
 * (peer/SharedBar.tsx), styled for v2 by `.v2-invite-pop`.
 */
export function InviteMenu({ session, className = 'v2-btn' }: { session: Session; className?: string }) {
  const view = useSession(session);
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const step = inviteStep(view);
  const peer = view.peer;
  const waiting = peer?.member ? peer.requests.length : 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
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

  useEffect(() => {
    if (step !== 'share') setSharing(false);
  }, [step]);

  return (
    <div className="ep-invite" ref={ref}>
      <button
        type="button"
        className={className}
        data-testid="invite-button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        Invite
        {waiting > 0 && (
          <span className="v2-count-badge" data-testid="invite-waiting-count" title={`${waiting} waiting to join`}>
            {waiting}
          </span>
        )}
      </button>
      {open && (
        <div className="ep-invite-pop v2-invite-pop" role="dialog" aria-label="Invite" data-testid="invite-pop" data-step={step}>
          {step === 'share' && (
            <>
              <b>Share this board</b>
              <span className="hint">
                This board is not shared yet. Sharing makes a link. Anyone with the link can ask to join, and only a person on the board can let them in.
              </span>
              <button
                type="button"
                className="v2-btn v2-btn-primary"
                data-testid="share-board"
                disabled={sharing}
                onClick={() => {
                  setSharing(true);
                  session.share();
                }}
              >
                {sharing ? 'Making the link…' : 'Share this board'}
              </button>
            </>
          )}
          {step === 'starting' && <span className="hint">Getting the link…</span>}
          {step === 'wait' && (
            <span className="hint" data-testid="invite-wait">
              You can invite people once a person on the board lets you in.
            </span>
          )}
          {step === 'invite' && view.link && peer && (
            <>
              {(peer.requests.length > 0 || peer.closed.some((c) => c.result === 'approved' && c.invitedBy)) && (
                <section className="v2-invite-section" aria-label="Waiting to join">
                  <h4>Waiting to join</h4>
                  <Requests peer={peer} session={session} approveLabel="Let in" denyLabel="Not now" />
                </section>
              )}
              <section className="v2-invite-section" aria-label="Board link">
                <h4>Board link</h4>
                <InviteLink link={view.link} />
              </section>
              <section className="v2-invite-section" aria-label="Invite a person">
                <h4>Invite a person</h4>
                <InvitePerson session={session} />
              </section>
              {peer.tickets.length > 0 && (
                <section className="v2-invite-section">
                  <OpenInvites peer={peer} session={session} />
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
