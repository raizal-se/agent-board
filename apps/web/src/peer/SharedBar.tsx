import { agentStateText, halfOf, v2, PERSON_SIDES, SALES_NO_AGENT, SIDE_LABEL, type PersonSide } from '@agent-board/model';
import type { PeerState } from '@agent-board/sync/peer';
import { useEffect, useRef, useState } from 'react';
import type { Session, SessionView } from './session';
import { agentBadgeText, agentsOnBoard, blockedText, offlineText, onlineNote, requestText, ticketJoinText, ticketNote } from './words';

/** Copy text: the clipboard API where the page may use it, else a selected text field. */
export async function copyText(text: string, field?: HTMLTextAreaElement | HTMLInputElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!field) return false;
    field.select();
    return document.execCommand('copy');
  }
}

export function CopyButton({ text, field, label = 'Copy' }: { text: string; field?: () => HTMLTextAreaElement | HTMLInputElement | null; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn"
      data-testid="copy"
      onClick={() => void copyText(text, field?.()).then((ok) => ok && (setDone(true), setTimeout(() => setDone(false), 2000)))}
    >
      {done ? 'Copied' : label}
    </button>
  );
}

/** The requests to join, on every member's page: one click to let a person in. */
export function Requests({ peer, session, approveLabel = 'Approve', denyLabel = 'Deny' }: { peer: PeerState; session: Session; approveLabel?: string; denyLabel?: string }) {
  const joined = peer.closed.filter((c) => c.result === 'approved' && c.invitedBy);
  if (!peer.member || (peer.requests.length === 0 && joined.length === 0)) return null;
  return (
    <div className="join-requests">
      {joined.map((c) => (
        <div key={c.pk} className="banner banner-ok" data-testid="closed-request" data-name={c.name}>
          {ticketJoinText(c)}
        </div>
      ))}
      {peer.requests.map((r) => (
        <div key={r.pk} className="join-request" data-testid="join-request" data-name={r.name}>
          <div>
            <strong>{requestText(r)}</strong>
            {r.removedEarlier && (
              <div className="hint warning" data-testid="removed-earlier">
                removed earlier
              </div>
            )}
            {r.nameTaken && <div className="hint">Someone on this board already has this name.</div>}
            {r.handledBy && <div className="hint" data-testid="handled-by">{r.handledBy} is handling this</div>}
            <div className="fingerprint" data-testid="join-code" title="Read this 3-digit code out on a call to be sure it is them">
              Code: {r.code}
            </div>
          </div>
          <div className="join-request-actions">
            <button type="button" className="btn btn-primary" onClick={() => session.approve(r.pk)}>
              {approveLabel}
            </button>
            <button type="button" className="btn" onClick={() => session.deny(r.pk)}>
              {denyLabel}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function PeoplePanel({ view, session, onClose }: { view: SessionView; session: Session; onClose: () => void }) {
  const peer = view.peer!;
  const online = new Set(peer.online.map((o) => o.pk));
  const members = peer.members;
  return (
    <div className="side-panel" data-testid="people-panel" role="dialog" aria-label="People">
      <div className="side-panel-head">
        <strong>People</strong>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
      <h4>Online now</h4>
      <ul className="people-list" data-testid="online-list">
        <li data-testid="online-person" data-name={peer.me.name}>
          <span className={`side-dot side-${peer.me.side}`} /> {peer.me.name} <span className="hint">(you){view.agent ? ` · your ${agentStateText(view.agent)}` : ''}</span>
        </li>
        {peer.online.map((o) => (
          <li key={o.id} data-testid="online-person" data-name={o.name}>
            <span className={`side-dot side-${o.side}`} /> {o.name} <span className="hint">{onlineNote(o)}</span>
          </li>
        ))}
      </ul>
      {peer.member && (
        <>
          <h4>Devices on this board</h4>
          <ul className="people-list" data-testid="device-list">
            {members.map((m) => (
              <li key={m.pk} data-testid="device" data-name={m.name}>
                <span className={`side-dot side-${m.side}`} /> {m.name} <span className="hint">{m.kind === 'cli' ? 'agent' : 'browser'}</span>
                {m.pk === peer.me.pk && <span className="hint"> · this device</span>}
                {online.has(m.pk) && <span className="hint"> · online</span>}
                {m.by !== null && m.pk !== peer.me.pk && (
                  <button type="button" className="btn btn-small" onClick={() => session.revoke(m.pk)} aria-label={`remove ${m.name}'s device`}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {view.link ? (
        <>
          <h4>Invite</h4>
          <InviteLink link={view.link} />
          <h4>Invite a person</h4>
          <InvitePerson session={session} />
          <OpenInvites peer={peer} session={session} />
        </>
      ) : (
        view.mode === 'hub' &&
        !view.shared && (
          <p className="hint">
            This board is not shared yet.{' '}
            <button type="button" className="btn btn-small" data-testid="share-board" onClick={() => session.share()}>
              Share this board
            </button>
          </p>
        )
      )}
    </div>
  );
}

export function InviteLink({ link }: { link: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="invite">
      <div className="copy-row">
        <input ref={ref} readOnly value={link} data-testid="invite-link" onFocus={(e) => e.currentTarget.select()} />
        <CopyButton text={link} field={() => ref.current} />
      </div>
      <p className="hint">Anyone with this link can ask to join. Only a person on the board can let them in.</p>
    </div>
  );
}

/** A link for one named person: they get in with no click while a member device is online. */
export function InvitePerson({ session }: { session: Session }) {
  const [name, setName] = useState('');
  const [side, setSide] = useState<PersonSide>('product');
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const ok = name.trim().length > 0 && !busy;
  return (
    <form
      className="invite invite-person"
      data-testid="invite-person"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        setBusy(true);
        setError(null);
        session
          .makeTicket({ name: name.trim(), side })
          .then((l) => setLink(l))
          .catch((err: Error) => setError(err.message))
          .finally(() => setBusy(false));
      }}
    >
      <label className="invite-field">
        Name
        <input data-testid="ticket-name" value={name} maxLength={40} placeholder="for example Budi" onChange={(e) => (setName(e.target.value), setLink(null))} />
      </label>
      <div className="invite-sides" role="radiogroup" aria-label="Side">
        {PERSON_SIDES.map((s) => (
          <label key={s} className={`join-side${side === s ? ' is-picked' : ''}`}>
            <input type="radio" name="ticket-side" value={s} checked={side === s} onChange={() => (setSide(s), setLink(null))} />
            {SIDE_LABEL[s]}
          </label>
        ))}
      </div>
      <button type="submit" className="btn btn-primary" data-testid="ticket-make" disabled={!ok}>
        Make a link for this person
      </button>
      {error && <p className="warning">{error}</p>}
      {link && (
        <>
          <div className="copy-row">
            <input ref={ref} readOnly value={link} data-testid="ticket-link" onFocus={(e) => e.currentTarget.select()} />
            <CopyButton text={link} field={() => ref.current} />
          </div>
          <p className="hint">
            One use, for 7 days. They get in with no click while a person or agent of this board is online. Whoever has this link first can use it: send it to that
            person only.
          </p>
        </>
      )}
    </form>
  );
}

/** Personal invites not used yet, with Cancel. */
export function OpenInvites({ peer, session }: { peer: PeerState; session: Session }) {
  if (!peer.tickets.length) return null;
  return (
    <>
      <h4>Open invites</h4>
      <ul className="people-list" data-testid="open-tickets">
        {peer.tickets.map((t) => (
          <li key={t.tid} data-testid="open-ticket" data-name={t.name}>
            <span className={`side-dot side-${t.side}`} /> {t.name} <span className="hint">{ticketNote(t)}</span>
            <button type="button" className="btn btn-small" onClick={() => session.cancelTicket(t.tid)} aria-label={`cancel the invite for ${t.name}`}>
              Cancel
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** "Connect your agent": a ready prompt to paste into an AI agent. */
export function ConnectAgentDialog({ view, onClose }: { view: SessionView; onClose: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const me = view.me ?? { name: 'me', side: 'product' as const };
  const prompt = v2.agentPromptV2({ name: me.name, side: halfOf(me.side) ?? 'product', epicTitle: view.boardName || 'agent-board', invite: view.link });
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal connect-agent" data-testid="connect-agent" role="dialog" aria-label="Connect your agent" onClick={(e) => e.stopPropagation()}>
        <h3>Connect your agent</h3>
        <p>Paste this into your AI agent (for example Claude Code). It tells the agent how to join this board and where to write.</p>
        <textarea ref={ref} readOnly value={prompt} data-testid="agent-prompt" rows={12} />
        {view.link ? (
          <p className="warning" data-testid="prompt-warning">
            Anyone with this prompt can ask to join. Send it only to your own agent.
          </p>
        ) : (
          <p className="hint">The prompt has no invite link: ask a person on the board for it.</p>
        )}
        <div className="modal-actions">
          <CopyButton text={prompt} field={() => ref.current} label="Copy prompt" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/** A short note that goes away by itself ("You're in"). */
export function useToast(): [string | null, (t: string) => void] {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [
    text,
    (t) => {
      setText(t);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setText(null), 4000);
    },
  ];
}

/** The header buttons of a shared board (People, Connect your agent), its banners and the join requests. */
export function SharedBar({ view, session }: { view: SessionView; session: Session }) {
  const [people, setPeople] = useState(false);
  const [agent, setAgent] = useState(false);
  const peer = view.peer;

  const offline = peer ? offlineText(peer) : null;
  const agents = agentsOnBoard(view);
  return (
    <>
      {peer && (
        <button type="button" className="btn" data-testid="people-button" onClick={() => setPeople((p) => !p)} title="Who is on this board">
          People · {peer.online.length + 1} online
        </button>
      )}
      {/* Sales is the customer voice: a person in the browser, with no agent (design 16.9). */}
      <button
        type="button"
        className="btn"
        data-testid="connect-agent-button"
        disabled={view.me?.side === 'sales'}
        title={view.me?.side === 'sales' ? SALES_NO_AGENT : undefined}
        onClick={() => setAgent(true)}
      >
        Connect your agent
      </button>
      {agents.map((a) => (
        <span
          key={a.name}
          className={`agent-badge agent-${a.state}`}
          data-testid="agent-badge"
          data-name={a.name}
          data-state={a.state}
          title={a.state === 'listening' ? `${a.name}'s agent waits for your answers on the board` : `${a.name}'s agent works on an answer`}
        >
          <span className={`side-dot side-${a.side}`} aria-hidden="true" />
          {agentBadgeText(a)}
        </span>
      ))}
      <div className="shared-notes">
        {offline && (
          <div className="banner" data-testid="offline-banner">
            {offline}
          </div>
        )}
        {peer?.blocked.map((n) => (
          <div key={n} className="banner banner-warn" data-testid="blocked-banner">
            {blockedText(n)}
          </div>
        ))}
        {peer && <Requests peer={peer} session={session} />}
      </div>
      {people && peer && <PeoplePanel view={view} session={session} onClose={() => setPeople(false)} />}
      {agent && <ConnectAgentDialog view={view} onClose={() => setAgent(false)} />}
    </>
  );
}
