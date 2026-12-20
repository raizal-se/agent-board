import { v2 } from '@agent-board/model';
import '@fontsource-variable/inter';
import { useMemo, type ReactNode } from 'react';
import type { BoardConnection } from '../board/connection';
import { RemovedScreen } from '../peer/JoinScreen';
import { useSession } from '../peer/useSession';
import { EpicBoard } from './epic';
import { useEpic } from './state';
import './theme.css';
import type { Viewer as ThreadViewer } from './thread';

/** The v2 root carries the font, base type and palette (theme.css) for every screen. */
function wrapRoot(node: ReactNode) {
  return <div className="v2-root">{node}</div>;
}

/**
 * Host component for agent-board v5: connects the P2P session and Yjs doc to the v5 EpicBoard shell.
 */
export function EpicApp({
  conn,
  me: meOverride,
}: {
  conn: BoardConnection;
  /** Optional explicit viewer for tests; in production comes from `conn.session`. */
  me?: ThreadViewer;
}) {
  const state = useEpic(conn.doc);
  const view = useSession(conn.session);

  const actor = useMemo<v2.Actor | undefined>(() => {
    if (meOverride) {
      return { person: meOverride.person, side: meOverride.side, hasAgent: meOverride.hasAgent };
    }
    if (view.me) {
      const personRecord = state.people.find((p) => p.name === view.me!.name);
      return {
        person: view.me.name,
        side: view.me.side,
        hasAgent: personRecord?.agent ?? view.me.side !== 'sales',
      };
    }
    return undefined;
  }, [meOverride, view.me, state.people]);

  if (view.peer?.join.step === 'removed') {
    return wrapRoot(<RemovedScreen />);
  }

  return wrapRoot(<EpicBoard conn={conn} me={actor} />);
}
