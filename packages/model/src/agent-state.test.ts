import { describe, expect, it } from 'vitest';
import { agentStateText, isAgentState } from './agent-state';

describe('agent state', () => {
  it('knows listening and working only', () => {
    expect(isAgentState('listening')).toBe(true);
    expect(isAgentState('working')).toBe(true);
    expect(isAgentState('idle')).toBe(false);
    expect(isAgentState(null)).toBe(false);
  });

  it('reads as words', () => {
    expect(agentStateText('listening')).toBe('agent listening');
    expect(agentStateText('working')).toBe('agent working');
  });
});
