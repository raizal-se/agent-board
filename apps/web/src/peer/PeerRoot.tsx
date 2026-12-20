import { decodeTicket, type Invite } from '@agent-board/sync/peer';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { connectPeer, knownMember, savedMe, type Me, type PeerConnection } from './browserPeer';
import { JoinForm, JoinWait } from './JoinScreen';
import { useToast } from './SharedBar';
import { useSession } from './useSession';
import { inText } from './words';

/** Nostr relays for tests and private setups (`localStorage['agent-board:relays']`, comma separated). */
function relayUrls(): string[] | undefined {
  const v = localStorage.getItem('agent-board:relays')?.split(',').map((s) => s.trim()).filter(Boolean);
  return v?.length ? v : undefined;
}

type Phase = { at: 'loading' } | { at: 'form'; initial?: Me } | { at: 'on'; conn: PeerConnection };

/**
 * A browser that opened an invite: the join form, then the wait, then the board. A device that is
 * already on the board's list goes to the board with no prompt. A personal invite (a link with a
 * ticket) has no form either: the name and side come from the ticket.
 */
export function PeerRoot({ invite, appUrl, children }: { invite: Invite; appUrl: string; children: (conn: PeerConnection) => ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ at: 'loading' });

  const start = (me: Me) => {
    setPhase({ at: 'loading' });
    void connectPeer({ invite, appUrl, me, relayUrls: relayUrls() }).then((conn) => setPhase({ at: 'on', conn }));
  };

  useEffect(() => {
    let live = true;
    const ticket = invite.ticket ? decodeTicket(invite.ticket) : null;
    void Promise.all([savedMe(invite.boardId), knownMember(invite.boardId)]).then(([me, member]) => {
      if (!live) return;
      if (me && member) start(me);
      else if (ticket) start({ name: ticket.name, side: ticket.side });
      else setPhase({ at: 'form', initial: me });
    });
    return () => {
      live = false;
    };
  }, [invite.boardId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase.at === 'loading') return <JoinWait step={{ step: 'looking' }} />;
  if (phase.at === 'form') return <JoinForm initial={phase.initial} onJoin={start} />;
  return (
    <Joined
      conn={phase.conn}
      onBack={() => {
        const me = phase.conn.session.view().me ?? undefined;
        void phase.conn.stop();
        setPhase({ at: 'form', initial: me });
      }}
    >
      {children}
    </Joined>
  );
}

function Joined({ conn, onBack, children }: { conn: PeerConnection; onBack: () => void; children: (conn: PeerConnection) => ReactNode }) {
  const view = useSession(conn.session);
  const peer = view.peer;
  const inside = !!peer && peer.member && peer.join.step !== 'rejected' && peer.join.step !== 'removed';
  // The board mounts only after approval, so the wait screen says when the person got in.
  const waited = useRef(false);
  const [toast, showToast] = useToast();
  // A personal invite goes from looking to in with no wait: any step before 'in' counts.
  const asking = !!peer && !inside;
  useEffect(() => {
    if (asking) waited.current = true;
    else if (inside && waited.current) {
      waited.current = false;
      showToast(inText(peer?.invitedBy ?? null));
    }
  }, [inside, asking]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!inside) {
    return <JoinWait step={peer?.join ?? { step: 'looking' }} codes={peer?.joinCodes} onRetry={onBack} onReconnect={conn.reconnect} />;
  }
  return (
    <>
      {children(conn)}
      {toast && (
        <div className="banner banner-ok toast-float" data-testid="toast">
          {toast}
        </div>
      )}
    </>
  );
}
