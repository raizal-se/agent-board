import { v2 } from '@agent-board/model';
import type { ConnectionStatus } from '@agent-board/sync';
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { BoardConnection } from '../../board/connection';
import { useSession } from '../../peer/useSession';
import { agentsOnBoard, allAgentWork } from '../../peer/words';
import { useEpic } from '../state';
import { Workshop, DraftReader } from './Workshop';
import { Story } from './Story';
import { ForYou } from './ForYou';
import { BriefPanel } from './BriefPanel';
import { DashboardPanel } from './DashboardPanel';
import './shared.css';
import './epic.css';
import { EpicChatPanel, revealEpicMessage } from './EpicChatPanel';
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
  onOpenAgentRequest: onOpenAgentRequestProp,
  initialBriefOpen = false,
  initialWorkspace = 'story',
}: {
  conn: BoardConnection;
  me?: v2.Actor;
  onOpenTask?: (taskId: string) => void;
  onGoNeed?: (need: v2.NeedItem) => void;
  renderNeedItem?: (need: v2.NeedItem) => ReactNode;
  /** A row in an agent's queue (agent badge popover) was clicked. Default: open its task, or show it in epic chat. */
  onOpenAgentRequest?: (item: v2.AgentQueueItem) => void;
  initialBriefOpen?: boolean;
  initialWorkspace?: 'story' | 'workshop' | 'tasks';
}) {
  const state = useEpic(conn.doc);
  const status = useStatus(conn);
  const view = useSession(conn.session);

  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [reading, setReading] = useState(false);
  const drafts = v2.workshopBriefs(state);
  const sources = v2.attachmentsFor(state, 'epic').filter(a => !v2.briefVersion(a));
  const sourceCount = sources.length;
  const latest = drafts[0];
  // A screenshot can sync just after the draft that already embeds it.
  const newer = latest ? sources.filter(source => source.addedAt > latest.addedAt &&
    !latest.content.includes(source.name) && !latest.content.includes(encodeURIComponent(source.name))).length : 0;
  const update = newer && latest ? `${newer} ${newer === 1 ? 'source added' : 'sources added'} after Brief v${v2.briefVersion(latest)}` : '';
  const workshop = workspace === 'workshop';
  const [queueOpen, setQueueOpen] = useState(false);
  const [reviewPlan, setReviewPlan] = useState(false);
  const [briefOpen, setBriefOpen] = useState(initialBriefOpen);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [connectAgentOpen, setConnectAgentOpen] = useState(false);
  const agents = useMemo(() => (conn.session ? agentsOnBoard(view) : []), [conn.session, view]);
  // Taken/working from every agent we can see (this page's CLI and the agents of people online).
  const agentWork = useMemo(() => allAgentWork(view), [view]);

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

  const connected = agents.some(agent => agent.name === actor?.person);
  const request = actor && v2.agentQueue(state, actor.person).find(
    item => item.thread === 'epic' && item.text.startsWith(v2.BRIEF_REQUEST),
  );
  const processing = !!request && (agentWork.taken.includes(request.id) || !!agentWork.working[request.id]);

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

  // Deprecated tasks are hidden from counts and progress (docs/v2-brief.md "Deprecated tasks").
  const active = useMemo(() => v2.activeEpic(state), [state]);

  const needs = useMemo(
    () => (viewer ? v2.needsYou(state, viewer, { max: Infinity }) : []),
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
      if (need.kind === 'approve-plan') {
        setReviewPlan(true);
        setBriefOpen(true);
        return;
      }
      if (onGoNeedProp) {
        onGoNeedProp(need);
        return;
      }
      if (need.task) handleOpenTask(need.task);
    },
    [onGoNeedProp, handleOpenTask],
  );

  const handleOpenAgentRequest = useCallback(
    (item: v2.AgentQueueItem) => {
      if (!item.task) setWorkspace('workshop');
      if (onOpenAgentRequestProp) {
        onOpenAgentRequestProp(item);
        return;
      }
      if (item.task) handleOpenTask(item.task);
      else revealEpicMessage(item.messageId);
    },
    [onOpenAgentRequestProp, handleOpenTask],
  );

  return (
    <main className="ep-root" data-testid="epic" data-selected-task={selectedTaskId ?? undefined}>
      <TopBar
        epicTitle={state.epic?.title || 'agent-board'}
        status={status}
        isPeer={view.mode === 'peer'}
        onlinePeople={onlinePeople}
        forYouCount={needs.length}
        onForYou={() => setQueueOpen(true)}
        session={conn.session}
        me={actor}
        connectAgentOpen={connectAgentOpen}
        onConnectAgentOpenChange={setConnectAgentOpen}
        state={active}
        onOpenAgentRequest={handleOpenAgentRequest}
        onOpenBrief={() => setBriefOpen(true)}
      />

      <nav className="ws-tabs" aria-label="Epic workspaces">
        <button aria-pressed={workspace === 'story'} onClick={() => setWorkspace('story')}>Story</button>
        <button aria-pressed={workshop} onClick={() => setWorkspace('workshop')}>Workshop · {sourceCount}</button>
        {drafts[0] && <button onClick={() => setReading(true)}>Brief v{v2.briefVersion(drafts[0])}</button>}
        <button data-testid={workspace !== 'tasks' ? 'open-brief-button' : undefined} onClick={() => setBriefOpen(true)}>Plan review</button>
        <button data-testid="show-task-map" aria-pressed={workspace === 'tasks'} onClick={() => setWorkspace('tasks')}>Task map · {active.tasks.length}</button>
      </nav>
      {workspace === 'story' ? (
        <Story update={update} state={active} sourceCount={sourceCount} pending={!!request}
          onWorkshop={() => setWorkspace('workshop')} onRead={() => setReading(true)}
          onPlan={() => setBriefOpen(true)} onTasks={() => setWorkspace('tasks')} />
      ) : <div className={workshop ? 'ep-body ws-body' : 'ep-body'}>
        {workshop ? (
          <Workshop update={update} connected={connected} pending={!!request} processing={processing}
            onConnect={() => setConnectAgentOpen(true)} doc={conn.doc} state={state} actor={actor} onRead={() => setReading(true)} />
        ) : <>

        <DashboardPanel
          state={active}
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

        </>}
        <EpicChatPanel
          doc={conn.doc}
          state={state}
          actor={actor}
          agents={agents}
          agentTaken={agentWork.taken}
          agentWorking={agentWork.working}
          onConnectAgent={() => setConnectAgentOpen(true)}
        />
      </div>}

      {reading && <DraftReader drafts={drafts} sources={sources} onClose={() => setReading(false)}
        onPlan={() => { setReading(false); setBriefOpen(true); }} />}
      {queueOpen && (
        <ForYou doc={conn.doc} state={active} actor={actor} items={needs}
          onClose={() => setQueueOpen(false)}
          onOpen={(item) => { setQueueOpen(false); handleGoNeed(item); }}
        />
      )}
      {briefOpen && (
        <BriefPanel doc={conn.doc} state={state} actor={actor} reviewPlan={reviewPlan}
          onClose={() => { setBriefOpen(false); setReviewPlan(false); }}
        />
      )}
    </main>
  );
}
