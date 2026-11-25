import { describe, expect, it } from 'vitest';
import { agentPrompt, AGENT_BOARD_CLI, AGENT_BOARD_REPO } from './agent-prompt';

describe('the agent prompt', () => {
  const invite = 'https://board.example/#board-0001.c2VjcmV0c2VjcmV0c2VjcmV0.AAAA';

  it('holds who the person is, the board, the join command with the invite, and the rules', () => {
    const text = agentPrompt({ name: 'Dewi', side: 'product', boardName: 'checkout', invite });
    expect(text).toContain('Dewi (product)');
    expect(text).toContain('"checkout"');
    expect(text).toContain(`${AGENT_BOARD_CLI} join '${invite}' ./board`);
    expect(text).toContain(`git clone ${AGENT_BOARD_REPO} ~/agent-board`);
    expect(text).toContain('cd ~/agent-board && pnpm install');
    expect(text).toContain('git pull');
    expect(text).toContain('product half');
    expect(text).toContain('mermaid');
    expect(text).toContain('review.md');
    expect(text).toContain('slices.md');
    expect(text).toContain('brief.md');
    expect(text).not.toContain('milestone');
    expect(text).not.toContain('area');
    expect(text).toContain('.agent-board/board.json');
    expect(text).toContain('Write only files in your own folder');
    expect(text).toContain('Never make or change stickies, comments or agreements, and never close a question');
    expect(text).toContain('slice: pay-by-card');
    expect(text).toContain('questions: [{ to: engineering');
    expect(text).toContain('answers: [{ question: <id>, text: <text> }]');
    expect(text).toContain('At most 3 open questions per slice. No questions on an agreed slice.');
    expect(text).toContain('Never agree, and never close a question');
    expect(text).toContain('Do not start the slices before it is ready.');
    // The product agent proposes the slices.
    expect(text).toContain('you propose the slices in `./board/checkout/slices.md`');
    expect(text).toContain('a question for your side, an answer to your question, the engineering side changed a slice');
    expect(text).toContain(`${AGENT_BOARD_CLI} wait ./board`);
    expect(text).toContain('Then run `wait` again');
    expect(text).toContain('until Dewi tells you to stop');
  });

  it('without an invite it says to ask for one', () => {
    const text = agentPrompt({ name: 'Tan', side: 'engineering', boardName: 'b', invite: null, cli: 'agent-board', folder: './work' });
    expect(text).toContain("agent-board join '<invitation link: ask Tan for it>' ./work");
    expect(text).not.toContain('git clone');
    expect(text).toContain('engineering half');
    expect(text).toContain('`agent-board wait ./work`');
    // The engineering agent does not propose the slices; it raises a question to split or merge.
    expect(text).not.toContain('you propose the slices');
    expect(text).toContain('the product agent proposes the slices');
    expect(text).toContain('ask the product side a question');
    expect(text).toContain('questions: [{ to: product');
    expect(text).toContain('the product side changed a slice');
  });

  it('tells both agents about the customer voice and sales questions', () => {
    for (const side of ['product', 'engineering'] as const) {
      const text = agentPrompt({ name: 'Dewi', side, boardName: 'Pay', invite: null });
      expect(text).toContain('customer_voice');
      expect(text).toContain('A question can come from a sales person');
      expect(text).toContain('the customer voice changed');
    }
  });
});
