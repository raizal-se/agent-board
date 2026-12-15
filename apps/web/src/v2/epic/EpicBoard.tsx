import { v2 } from '@agent-board/model';
import type { ConnectionStatus } from '@agent-board/sync';
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { BoardConnection } from '../../board/connection';
import { useSession } from '../../peer/useSession';
import { useEpic } from '../state';
import { BriefPanel } from './BriefPanel';
import { DashboardPanel } from './DashboardPanel';
import './epic.css';
import { EpicChatPanel } from './EpicChatPanel';
import { OrderStrip } from './OrderStrip';
import { TaskMapCanvas } from './TaskMapCanvas';
import { TopBar, type OnlinePerson } from './TopBar';

function useStatus(conn: BoardConnection): ConnectionStatus {
  return useSyncExternalStore(conn.onStatus, conn.status);
}

export function EpicBoard({
  conn,
  me: meOverride,
  onOpenTask,
  onGoNeed: onGoNeedProp,
  renderNeedItem,
}: {
  conn: BoardConnection;
  me?: v2.Actor;
  onOpenTask?: (taskId: string) => void;
  onGoNeed?: (need: v2.NeedItem) => void;
  renderNeedItem?: (need: v2.NeedItem) => ReactNode;
}) {
  const state = useEpic(conn.doc);
  const status = useStatus(conn);
  const view = useSession(conn.session);

  const [briefOpen, setBriefOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Unknown viewer stays read-only (null) so writes are never attributed to someone else.
  const actor = useMemo<v2.Actor | null>(() => {
    if (meOverride) return meOverride;
    if (view.me) {
      const personRecord = state.people.find((p) => p.name === view.me!.name);
      return {
        person: view.me.name,
        side: view.me.side,
        hasAgent: personRecord?.agent ?? view.me.side !== 'sales',
      };
    }
    return null;
  }, [meOverride, view.me, state.people]);

  const onlinePeople = useMemo<OnlinePerson[]>(() => {
    if (view.peer) {
      const seen = new Set<string>();
      const list: OnlinePerson[] = [{ name: view.peer.me.name, side: view.peer.me.side }];
      seen.add(view.peer.me.name);
      for (const o of view.peer.online) {
        if (!seen.has(o.name)) {
          seen.add(o.name);
          list.push({ name: o.name, side: o.side });
        }
      }
      return list;
    }
    return actor ? [{ name: actor.person, side: actor.side }] : [];
  }, [view.peer, actor]);

  const viewer = useMemo<v2.Viewer | null>(
    () => (actor ? { person: actor.person, side: actor.side } : null),
    [actor],
  );

  const needs = useMemo(
    () => (viewer ? v2.needsYou(state, viewer) : []),
    [state, viewer],
  );

  const handleOpenTask = useCallback(
    (taskId: string) => {
      setSelectedTaskId(taskId);
      onOpenTask?.(taskId);
    },
    [onOpenTask],
  );

  const handleGoNeed = useCallback(
    (need: v2.NeedItem) => {
      if (onGoNeedProp) {
        onGoNeedProp(need);
        return;
      }
      if (need.task) handleOpenTask(need.task);
    },
    [onGoNeedProp, handleOpenTask],
  );

  const handleForYou = useCallback(() => {
    if (needs[0]) handleGoNeed(needs[0]);
  }, [needs, handleGoNeed]);

  return (
    <main className="v2-epic-root" data-testid="epic" data-selected-task={selectedTaskId ?? undefined}>
      <TopBar
        epicTitle={state.epic?.title || 'agent-board'}
        status={status}
        isPeer={view.mode === 'peer'}
        onlinePeople={onlinePeople}
        forYouCount={needs.length}
        onForYou={handleForYou}
      />

      <OrderStrip state={state} onOpenTask={handleOpenTask} />

      <div className="v2-epic-body">
        <DashboardPanel
          state={state}
          me={viewer}
          onOpenBrief={() => setBriefOpen(true)}
          onGoNeed={handleGoNeed}
          renderNeedItem={renderNeedItem}
        />

        <TaskMapCanvas
          doc={conn.doc}
          state={state}
          actor={actor}
          onOpenTask={handleOpenTask}
        />

        <EpicChatPanel doc={conn.doc} state={state} actor={actor} />
      </div>

      {briefOpen && <BriefPanel doc={conn.doc} state={state} actor={actor} onClose={() => setBriefOpen(false)} />}
    </main>
  );
}
