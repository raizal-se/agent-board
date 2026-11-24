/**
 * What a person's agent does now, as the board shows it (design 8, "agent watch"). `listening`: an
 * `agent-board wait` runs for the person's folder. `working`: `wait` woke the agent with an event,
 * and the agent has not changed a file since.
 */
export type AgentState = 'listening' | 'working';

export function isAgentState(v: unknown): v is AgentState {
  return v === 'listening' || v === 'working';
}

/** "agent listening", "agent working". */
export function agentStateText(state: AgentState): string {
  return state === 'listening' ? 'agent listening' : 'agent working';
}
