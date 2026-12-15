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
  let startedAt = thread.claim.at;

  for (const m of threadMessages) {
    for (const vid of m.change ?? []) alreadyAttached.add(vid);
    if (!m.byAgent && m.by === person && m.to === 'agent') {
      startedAt = m.at;
    }
  }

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
 * Finds the latest message addressed "to my agent" (`!byAgent && to === 'agent'`) that has
 * no later message from that person's agent in epic chat.
 */
export function epicChatAgentWork(
  state: EpicState,
  opts: AgentWorkOptions = {},
): AgentWorkStatus | null {
  const epicMessages = state.messages.filter((m) => m.thread === 'epic');
  const repliedAgents = new Set<string>();

  for (let i = epicMessages.length - 1; i >= 0; i--) {
    const m = epicMessages[i]!;
    if (m.byAgent) {
      repliedAgents.add(m.by);
      continue;
    }
    if (m.to === 'agent' && !repliedAgents.has(m.by)) {
      const now = opts.now ?? Date.now();
      const slowAfterMs = opts.slowAfterMs ?? DEFAULT_AGENT_SLOW_MS;
      const elapsedMs = Math.max(0, now - m.at);
      const presence = findAgentState(opts.agents, m.by);
      return {
        person: m.by,
        state: classifyState(presence, elapsedMs, slowAfterMs),
        startedAt: m.at,
        elapsedMs,
        silentMs: elapsedMs,
        changedFiles: 0,
      };
    }
  }

  return null;
}
