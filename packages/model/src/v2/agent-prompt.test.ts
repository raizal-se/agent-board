import { describe, expect, it } from 'vitest';
import { agentPromptV2 } from './agent-prompt';

describe('v2 agent prompt', () => {
  it('tells the agent to work only from wait events, write files in the task folder, and finish with reply', () => {
    const prompt = agentPromptV2({
      name: 'Arif',
      side: 'engineering',
      epicTitle: 'Checkout',
      invite: 'https://example.com/#invite',
      folder: './checkout',
    });

    expect(prompt).toContain('Arif');
    expect(prompt).toContain('Checkout');
    expect(prompt).toContain('wait ./checkout');
    expect(prompt).toContain('reply ./checkout --thread');
    expect(prompt).toContain('epic.md');
    expect(prompt).toContain('proposal.md');
    expect(prompt).toContain('summary.md');
    // Plain words, no ✓ or →
    expect(prompt).not.toContain('✓');
    expect(prompt).not.toContain('→');
  });
});
