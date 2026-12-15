import type { AgentState } from '../../agent-state';
import type { EpicState } from '../types';

/** Default silence threshold (10 minutes with no file change) before showing "still working…". */
export const DEFAULT_AGENT_SLOW_MS = 10 * 60_000;

/** Indicator state for the in-chat agent working placeholder. */
export type AgentTypingState = 'sent' | 'working' | 'offline' | 'slow';

export interface AgentPresence {
  name: string;
  state: AgentState;
}

export interface AgentWorkOptions {
  /** Connected agents on the board (e.g. from `agentsOnBoard`). Omit or pass `[]` when none are connected. */
  agents?: readonly AgentPresence[] | null;
  /** Current wall-clock timestamp in ms (defaults to `Date.now()`). */
  now?: number;
  /** Silence duration in ms before transitioning a working agent to `'slow'` (defaults to 10 minutes). */
  slowAfterMs?: number;
}

export interface AgentWorkStatus {
  /** Person whose agent is working (e.g. "Arif"). */
  person: string;
  /** Visual and semantic indicator state. */
  state: AgentTypingState;
  /** Timestamp (ms) when the request was sent. */
  startedAt: number;
  /** Elapsed time (ms) since the request was sent. */
  elapsedMs: number;
  /** Time (ms) since the last file change for this thread (or since the request if none yet). */
  silentMs: number;
  /** Number of distinct components this agent has modified for this thread since its last reply (0 in epic chat). */
  changedFiles: number;
}

export type AgentRequestKind = 'message-for-agent' | 'split-request';

export interface AgentQueueItem {
  /** Event id matching `v2AgentEvents`: `message-for-agent:<msgId>` or `split-request:<msgId>`. */
  id: string;
  kind: AgentRequestKind;
  /** Message id in `state.messages`. */
  messageId: string;
  /** Thread id, or `'epic'` for epic chat. */
  thread: string;
  /** Task id for task threads, or `null` for epic chat. */
  task: string | null;
  /** Person whose agent owns this request. */
  owner: string;
  text: string;
  at: number;
  /** 1-based position in `owner`'s open queue (oldest first). */
  position: number;
}

function openRequests(state: EpicState, owner?: string): Omit<AgentQueueItem, 'position'>[] {
  const ordered = [...state.messages].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const lastAgentReplyIdx = new Map<string, number>();

  // A system line with `closesRequests` (e.g. the task was deprecated) closes every earlier request in its thread.
  const lastCloseIdx = new Map<string, number>();
  for (let i = 0; i < ordered.length; i++) {
    const m = ordered[i]!;
    if (m.system && m.closesRequests) lastCloseIdx.set(m.thread, i);
    if (!m.byAgent) continue;
    if (owner !== undefined && m.by !== owner) continue;
    lastAgentReplyIdx.set(`${m.thread}\0${m.by}`, i);
  }

  // Deprecated tasks are hidden from every agent's queue.
  const taskIds = new Set(state.tasks.filter((t) => !t.deprecated).map((t) => t.id));
  const threadById = new Map(state.threads.map((t) => [t.id, t]));
  const open: Omit<AgentQueueItem, 'position'>[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const m = ordered[i]!;
    if (m.byAgent || m.to !== 'agent') continue;
    if (owner !== undefined && m.by !== owner) continue;

    const lastReply = lastAgentReplyIdx.get(`${m.thread}\0${m.by}`) ?? -1;
    if (i <= lastReply) continue;
    if (i <= (lastCloseIdx.get(m.thread) ?? -1)) continue;

    if (m.thread === 'epic') {
      open.push({
        id: `split-request:${m.id}`,
        kind: 'split-request',
        messageId: m.id,
        thread: 'epic',
        task: null,
        owner: m.by,
        text: m.text,
        at: m.at,
      });
      continue;
    }

    const thread = threadById.get(m.thread);
    if (!thread || thread.state === 'resolved') continue;
    if (thread.claim?.person !== m.by) continue;
    if (!taskIds.has(thread.task)) continue;

    open.push({
      id: `message-for-agent:${m.id}`,
      kind: 'message-for-agent',
      messageId: m.id,
      thread: thread.id,
      task: thread.task,
      owner: m.by,
      text: m.text,
      at: m.at,
    });
  }

  return open;
}

/** Ids of the threads (and 'epic') with at least one open to-agent request, for any agent. */
export function threadsWithOpenRequests(state: EpicState): Set<string> {
  return new Set(openRequests(state).map((q) => q.thread));
}

/**
 * Pure selector for an agent's open work queue across the epic (claimed task threads and epic chat).
 * A request is a non-agent `to: 'agent'` message from `owner`; it stays open until `owner`'s agent
 * posts a message in the same thread after it (or the thread is released/resolved).
 * Returns open requests oldest first, with 1-based `position`.
 */
export function agentQueue(state: EpicState, owner: string): AgentQueueItem[] {
  return openRequests(state, owner).map((item, idx) => ({ ...item, position: idx + 1 }));
}

function findAgentState(agents: readonly AgentPresence[] | null | undefined, person: string): AgentState | null {
  if (!agents || agents.length === 0) return null;
  let found: AgentState | null = null;
  for (const a of agents) {
    if (a.name !== person) continue;
    if (a.state === 'working') return 'working';
    found = a.state;
  }
  return found;
}

function classifyState(
  presence: AgentState | null,
  silentMs: number,
  slowAfterMs: number,
): AgentTypingState {
  if (presence === null) return 'offline';
  if (presence === 'listening') return 'sent';
  return silentMs >= slowAfterMs ? 'slow' : 'working';
}

/**
 * Pure selector for a task thread's in-chat agent loading placeholder.
 * Returns status when the thread is `agent-working` and claimed; returns `null` once the
 * agent replies (`change-ready`), or when the thread is unclaimed, released, or resolved.
 */
export function threadAgentWork(
  state: EpicState,
  threadId: string,
  opts: AgentWorkOptions = {},
): AgentWorkStatus | null {
  const thread = state.threads.find((t) => t.id === threadId);
  if (!thread || thread.state !== 'agent-working' || !thread.claim) return null;

  const person = thread.claim.person;
  const now = opts.now ?? Date.now();
  const slowAfterMs = opts.slowAfterMs ?? DEFAULT_AGENT_SLOW_MS;

  const threadMessages = state.messages.filter((m) => m.thread === thread.id);
  const alreadyAttached = new Set<string>();
  for (const m of threadMessages) {
    for (const vid of m.change ?? []) alreadyAttached.add(vid);
  }

  const openInThread = openRequests(state, person).filter((q) => q.thread === thread.id);
  const startedAt = openInThread.at(-1)?.at ?? thread.claim.at;

  const changedComponents = new Set<string>();
  let lastActivityAt = startedAt;
  for (const v of Object.values(state.versions)) {
    if (v.thread !== thread.id || v.by !== person || !v.byAgent || alreadyAttached.has(v.id)) continue;
    changedComponents.add(v.component);
    if (v.at > lastActivityAt) lastActivityAt = v.at;
  }

  const elapsedMs = Math.max(0, now - startedAt);
  const silentMs = Math.max(0, now - lastActivityAt);
  const presence = findAgentState(opts.agents, person);

  return {
    person,
    state: classifyState(presence, silentMs, slowAfterMs),
    startedAt,
    elapsedMs,
    silentMs,
    changedFiles: changedComponents.size,
  };
}

/**
 * Pure selector for the epic chat's in-chat agent loading placeholder.
 * Finds the latest open `to: 'agent'` request in epic chat across all people.
 */
export function epicChatAgentWork(
  state: EpicState,
  opts: AgentWorkOptions = {},
): AgentWorkStatus | null {
  const openEpic = openRequests(state).filter((q) => q.thread === 'epic');
  const latest = openEpic.at(-1);
  if (!latest) return null;

  const now = opts.now ?? Date.now();
  const slowAfterMs = opts.slowAfterMs ?? DEFAULT_AGENT_SLOW_MS;
  const elapsedMs = Math.max(0, now - latest.at);
  const presence = findAgentState(opts.agents, latest.owner);

  return {
    person: latest.owner,
    state: classifyState(presence, elapsedMs, slowAfterMs),
    startedAt: latest.at,
    elapsedMs,
    silentMs: elapsedMs,
    changedFiles: 0,
  };
}
