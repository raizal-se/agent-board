import { PERSON_SIDES, SIDE_LABEL, type PersonSide } from '@agent-board/model';
import type { JoinStep } from '@agent-board/sync/peer';
import { useEffect, useRef, useState } from 'react';
import type { Me } from './browserPeer';
import { JoinRetry, waitedText } from './joinRetry';
import { joinText } from './words';

/** A guest's first screen: a name and a side, then one button. */
export function JoinForm({ initial, onJoin }: { initial?: Me; onJoin: (me: Me) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [side, setSide] = useState<PersonSide>(initial?.side ?? 'product');
  const ok = name.trim().length > 0;
  return (
    <div className="join-screen" data-testid="join-screen">
      <form
        className="join-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onJoin({ name: name.trim(), side });
        }}
      >
        <h2>Join this board</h2>
        <label>
          Your name
          <input data-testid="join-name" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} placeholder="for example Dewi" />
        </label>
        <fieldset className="join-sides">
          <legend>Your side</legend>
          {PERSON_SIDES.map((s) => (
            <label key={s} className={`join-side${side === s ? ' is-picked' : ''}`}>
              <input type="radio" name="side" value={s} checked={side === s} onChange={() => setSide(s)} />
              {SIDE_LABEL[s]}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="btn btn-primary" data-testid="join-submit" disabled={!ok}>
          Ask to join
        </button>
        {side === 'sales' && <p className="hint">Sales is the customer voice: you comment, suggest answers, and write what the customer says. You do not pick up threads or approve tasks.</p>}
        <p className="hint">A person on the board lets you in. Then your browser keeps a copy of the board.</p>
      </form>
    </div>
  );
}

/** Shown when this device was removed from the board: no board content, plain words. */
export function RemovedScreen() {
  return (
    <div className="join-screen" data-testid="removed-screen">
      <div className="join-card">
        <h2>You were removed from this board</h2>
        <p className="hint">You no longer have access to this board. If you need to rejoin, ask a person on the board.</p>
      </div>
    </div>
  );
}

/**
 * Still looking after a while: nobody on the board answered. Rejoins the room on its own with
 * backoff and offers Try again. Mounted only while the step is 'looking'.
 */
function StillLooking({ onReconnect }: { onReconnect: () => Promise<void> | void }) {
  const [, setTick] = useState(0);
  const retry = useRef<JoinRetry | null>(null);
  const reconnect = useRef(onReconnect);
  reconnect.current = onReconnect;
  useEffect(() => {
    const r = new JoinRetry({ reconnect: () => reconnect.current(), onTick: () => setTick((t) => t + 1) });
    retry.current = r;
    return () => {
      r.stop();
      retry.current = null;
    };
  }, []);
  const r = retry.current;
  if (!r?.stuck()) return null;
  return (
    <div className="join-stuck" data-testid="join-stuck">
      <p className="hint">Still connecting. Someone already on the board needs to be online.</p>
      <p className="hint" data-testid="join-waited">
        Waiting {waitedText(r.waited())}
      </p>
      <button type="button" className="btn" data-testid="join-try-again" onClick={() => r.retryNow()}>
        Try again
      </button>
    </div>
  );
}

/** While the guest waits: plain words only. */
export function JoinWait({
  step,
  codes,
  onRetry,
  onReconnect,
}: {
  step: JoinStep;
  codes?: { by: string; code: string }[];
  onRetry?: () => void;
  /** Join the room again (Try again, and the automatic tries while still looking). */
  onReconnect?: () => Promise<void> | void;
}) {
  if (step.step === 'removed') return <RemovedScreen />;
  const done = step.step === 'denied' || step.step === 'rejected';
  return (
    <div className="join-screen" data-testid="join-screen">
      <div className="join-card">
        {!done && <div className="spinner" aria-hidden="true" />}
        <p className="join-status" data-testid="join-status" data-step={step.step}>
          {joinText(step)}
        </p>
        {step.step === 'looking' && onReconnect && <StillLooking onReconnect={onReconnect} />}
        {step.step === 'waiting' && codes && codes.length > 0 && (
          <p className="hint" data-testid="join-code">
            Your code:{' '}
            {codes.length === 1 ? (
              <span className="fingerprint">{codes[0]!.code}</span>
            ) : (
              codes.map((c, i) => (
                <span key={`${c.by}-${c.code}`}>
                  {i > 0 ? ' · ' : ''}
                  <span className="fingerprint">{c.code}</span> ({c.by})
                </span>
              ))
            )}
          </p>
        )}
        {done && onRetry && (
          <button type="button" className="btn" onClick={onRetry}>
            Back
          </button>
        )}
      </div>
    </div>
  );
}

/** The app URL alone, in a browser that never joined a board. */
export function NoBoard() {
  return (
    <div className="join-screen" data-testid="no-board">
      <div className="join-card">
        <h2>agent-board</h2>
        <p>Open the invite link you got from a person on the board.</p>
      </div>
    </div>
  );
}
