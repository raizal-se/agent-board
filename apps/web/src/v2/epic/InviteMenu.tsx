import type { PeerState } from '@agent-board/sync/peer';
import { useEffect, useRef, useState } from 'react';
import { InviteLink, InvitePerson, OpenInvites, Requests } from '../../peer/SharedBar';
import type { Session, SessionView } from '../../peer/session';
import { useSession } from '../../peer/useSession';

/**
 * What the Invite popover can show for this page:
 * - `share`: the host's own tab, board not shared yet: one click makes the link.
 * - `starting`: shared, the link is on its way (the room is starting).
 * - `wait`: a guest that is not let in yet: they may not invite.
 * - `invite`: a person on the board: the link, personal invites, people on the board and the requests to join.
 */
export type InviteStep = 'share' | 'starting' | 'wait' | 'invite';

export function inviteStep(view: SessionView): InviteStep {
  if (view.link && view.peer?.member !== false) return 'invite';
  if (view.peer && !view.peer.member) return 'wait';
  if (view.mode === 'hub' && !view.shared) return 'share';
  return 'starting';
}

interface PersonGroup {
  key: string;
  name: string;
  side: PeerState['me']['side'];
  pks: string[];
  devices: ('browser' | 'agent')[];
  isMe: boolean;
  isCreator: boolean;
  isOnline: boolean;
  /** Number of additional devices under this name when they do not share one approval chain. */
  otherDevices: number;
}

/** Group approved member devices into one row per person (by name, preserving join order). */
export function groupPeople(peer: PeerState): PersonGroup[] {
  const onlinePks = new Set(peer.online.map((o) => o.pk));
  const meKey = peer.me.name.toLocaleLowerCase();
  const byKey = new Map<string, PersonGroup & { bys: (string | null)[] }>();
  for (const m of peer.members) {
    const key = m.name.toLocaleLowerCase();
    let g = byKey.get(key);
    if (!g) {
      g = {
        key,
        name: m.name,
        side: m.side,
        pks: [],
        devices: [],
        isMe: false,
        isCreator: false,
        isOnline: false,
        otherDevices: 0,
        bys: [],
      };
      byKey.set(key, g);
    }
    g.pks.push(m.pk);
    g.bys.push(m.by);
    const label = m.kind === 'cli' ? 'agent' : 'browser';
    if (!g.devices.includes(label)) g.devices.push(label);
    if (m.pk === peer.me.pk || key === meKey) g.isMe = true;
    if (m.by === null) g.isCreator = true;
    if (onlinePks.has(m.pk)) g.isOnline = true;
  }
  const out: PersonGroup[] = [];
  for (const { bys, ...g } of byKey.values()) {
    g.devices.sort((a, b) => (a === b ? 0 : a === 'browser' ? -1 : 1));
    const pkSet = new Set(g.pks);
    const independent = bys.filter((by) => !by || !pkSet.has(by)).length;
    if (independent > 1) g.otherDevices = g.pks.length - 1;
    out.push(g);
  }
  return out;
}

function PeopleOnBoard({ peer, session }: { peer: PeerState; session: Session }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const people = groupPeople(peer);
  if (people.length === 0) return null;

  return (
    <section className="v2-invite-section" aria-label="People on this board" data-testid="people-section">
      <h4>People on this board</h4>
      <ul className="v2-people-list">
        {people.map((p) => {
          const isConfirming = confirming === p.key;
          return (
            <li key={p.key} className="v2-person-row" data-testid="person-row" data-name={p.name}>
              <div className="v2-person-main">
                <span className={`side-dot side-${p.side}`} aria-hidden="true" />
                <div className="v2-person-info">
                  <span className="v2-person-line">
                    <strong className="v2-person-name">{p.name}</strong>
                    <span className="hint">{p.side}</span>
                    {p.isMe && <span className="hint">· you</span>}
                    {p.isOnline && <span className="v2-person-online">· online</span>}
                  </span>
                  <span className="hint v2-person-devices">{p.devices.join(' · ')}</span>
                </div>
                {!p.isMe && !p.isCreator && !isConfirming && (
                  <button
                    type="button"
                    className="btn btn-small"
                    data-testid="person-remove"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setConfirming(p.key)}
                  >
                    Remove
                  </button>
                )}
              </div>
              {isConfirming && (
                <div className="v2-person-confirm" role="alert">
                  <p className="v2-person-confirm-text">
                    Remove {p.name}? They lose access to this board on every device.
                  </p>
                  {p.otherDevices > 0 && (
                    <p className="hint" data-testid="person-remove-extra">
                      This also removes {p.otherDevices} other {p.otherDevices === 1 ? 'device' : 'devices'} named {p.name}.
                    </p>
                  )}
                  <div className="v2-person-confirm-actions">
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      data-testid="person-remove-confirm"
                      onClick={() => {
                        session.removePerson(p.name);
                        setConfirming(null);
                      }}
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      className="btn btn-small"
                      data-testid="person-remove-cancel"
                      onClick={() => setConfirming(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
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
              <PeopleOnBoard peer={peer} session={session} />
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
