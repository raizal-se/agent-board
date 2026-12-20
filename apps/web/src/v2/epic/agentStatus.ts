import type { v2 } from '@agent-board/model';
import type { AgentWorkingInfo } from '../../peer/session';
import type { AgentOnBoard } from '../../peer/words';

/**
 * One person's agent as the Epic header shows it:
 * - `listening`: an `agent-board wait` runs for the person now (presence says listening);
 * - `working`: no wait runs, but the person's agent did something in the last 5 minutes;
 * - `offline`: neither. Only then the page asks the person to connect their agent.
 *
 * In `listening` and `working` a request (Generate Brief, Update Story) is recorded on the board
 * and the agent gets it on its next `wait`, which hands out every open request, old or new.
 */
export type AgentStatus = 'listening' | 'working' | 'offline';

/** How long agent activity keeps the agent "working" after its last sign of life. */
export const AGENT_ACTIVE_MS = 5 * 60_000;

/**
 * When the person's agent last changed the board: the newest file it added (sources, drafts,
 * stories), reply it posted, or file version it saved. These are written by the person's own CLI
 * with `byAgent: true` and reach every peer through the doc, so they work for people who are not
 * online right now too. 0 when the agent never did anything.
 */
export function lastAgentActivity(state: Pick<v2.EpicState, 'attachments' | 'messages' | 'versions'>, person: string): number {
  let last = 0;
  for (const a of state.attachments) if (a.byAgent && a.addedBy === person && a.addedAt > last) last = a.addedAt;
  for (const m of state.messages) if (m.byAgent && m.by === person && m.at > last) last = m.at;
  for (const v of Object.values(state.versions)) if (v.byAgent && v.by === person && v.at > last) last = v.at;
  return last;
}

export interface AgentStatusInput {
  person: string;
  /** Agents with a live `wait` or a fresh hand-out, from presence (`agentsOnBoard`). */
  agents: readonly AgentOnBoard[];
  /** The person's in-progress requests with their `working` heartbeats (`agentWorkByName`). */
  working?: Readonly<Record<string, AgentWorkingInfo>>;
  /** The board, for agent activity recorded in the doc. */
  state: Pick<v2.EpicState, 'attachments' | 'messages' | 'versions'>;
  now: number;
}

/**
 * Listening wins over everything (a wait picks requests up right away). Working: presence says
 * the agent took events and is on them, a `working` heartbeat on a taken request, or a byAgent
 * change in the doc within AGENT_ACTIVE_MS.
 */
export function agentStatusOf({ person, agents, working, state, now }: AgentStatusInput): AgentStatus {
  const presence = agents.find((a) => a.name === person)?.state;
  if (presence === 'listening') return 'listening';
  if (presence === 'working') return 'working';
  const recent = (at: number) => now - at <= AGENT_ACTIVE_MS;
  if (Object.values(working ?? {}).some((w) => recent(w.at))) return 'working';
  const last = lastAgentActivity(state, person);
  return last > 0 && recent(last) ? 'working' : 'offline';
}

/** Header label for the person's own agent. Never the banned "Connected" status word. */
export function agentStatusLabel(status: AgentStatus): string {
  return status === 'listening' ? 'Agent listening' : status === 'working' ? 'Agent working' : 'Connect your agent';
}

/** "Queued for Ines's agent": a request recorded while no wait listens. */
export function queuedText(person: string): string {
  return `Queued for ${person}’s agent`;
}
