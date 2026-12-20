import { describe, expect, it } from 'vitest';
import { AGENT_BOARD_CLI, agentPromptV2 } from './agent-prompt';
import { BRIEF_SECTIONS } from './v5';

describe('v2 agent prompt', () => {
  it('tells the agent to join, work only from wait events, write files in the task folder, and finish with reply', () => {
    const prompt = agentPromptV2({
      name: 'Arif',
      side: 'engineering',
      epicTitle: 'Checkout',
      invite: 'https://example.com/#invite',
      folder: './checkout',
    });

    expect(prompt).toContain('Arif');
    expect(prompt).toContain('Checkout');
    expect(prompt).toContain("join 'https://example.com/#invite' ./checkout");
    expect(prompt).toContain('wait ./checkout');
    expect(prompt).toContain('queue ./checkout');
    expect(prompt).toContain('working ./checkout --thread');
    expect(prompt).toContain('10 minutes');
    expect(prompt).toContain('reply ./checkout --thread');
    expect(prompt).toContain('sub-agent');
    expect(prompt).toContain('same component');
    expect(prompt).toContain('worktree');
    expect(prompt).toContain('one by one');
    expect(prompt).toContain('epic.md');
    expect(prompt).toContain('proposal.md');
    expect(prompt).toContain('summary.md');
    // Agents always write the short summary the epic map shows on the task card.
    expect(prompt).toContain('`## Short summary`, `## Goal`');
    expect(prompt).toMatch(/start it with `## Short summary`: one plain sentence \(at most 140 characters\)/);
    expect(prompt).toContain('Never leave it empty.');
    // Plain words, no ✓ or →
    expect(prompt).not.toContain('✓');
    expect(prompt).not.toContain('→');
  });

  it('asks for the invite link when invite is null on a shared board', () => {
    const prompt = agentPromptV2({
      name: 'Dewi',
      side: 'product',
      epicTitle: 'Checkout',
      invite: null,
    });

    expect(prompt).toContain("join '<invitation link: ask Dewi for it>' ./board");
    expect(prompt).toContain('wait ./board');
  });

  it('local board variant runs wait on the watched folder without join and notes watch must keep running', () => {
    const prompt = agentPromptV2({
      name: 'Dewi',
      side: 'product',
      epicTitle: 'Checkout',
      invite: null,
      local: { folder: '/Users/dewi/checkout' },
    });

    expect(prompt).toContain('Dewi');
    expect(prompt).toContain('Checkout');
    expect(prompt).toContain('wait /Users/dewi/checkout');
    expect(prompt).toContain('reply /Users/dewi/checkout --thread');
    expect(prompt).toContain('agent-board watch');
    expect(prompt).toMatch(/keep .*watch.* running/i);
    expect(prompt).not.toContain("join '");
    expect(prompt).not.toContain('✓');
    expect(prompt).not.toContain('→');
  });

  it('quotes local folder paths containing spaces in shell commands', () => {
    const prompt = agentPromptV2({
      name: 'Dewi',
      side: 'product',
      epicTitle: 'Checkout',
      invite: null,
      local: { folder: '/Users/dewi/My Board' },
    });

    expect(prompt).toContain("wait '/Users/dewi/My Board'");
    expect(prompt).toContain("reply '/Users/dewi/My Board' --thread");
  });

  it('local mode uses the provided cli command for wait and reply, falling back to AGENT_BOARD_CLI when absent', () => {
    const customCli = 'node /Users/dewi/projects/agent-board/apps/cli/bin/agent-board.mjs';
    const withCustom = agentPromptV2({
      name: 'Dewi',
      side: 'product',
      epicTitle: 'Checkout',
      invite: null,
      cli: customCli,
      local: { folder: '/Users/dewi/checkout' },
    });

    expect(withCustom).toContain(`${customCli} wait /Users/dewi/checkout`);
    expect(withCustom).toContain(`${customCli} queue /Users/dewi/checkout`);
    expect(withCustom).toContain(`${customCli} working /Users/dewi/checkout --thread`);
    expect(withCustom).toContain(`${customCli} reply /Users/dewi/checkout --thread`);
    expect(withCustom).not.toContain(AGENT_BOARD_CLI);

    const withDefault = agentPromptV2({
      name: 'Dewi',
      side: 'product',
      epicTitle: 'Checkout',
      invite: null,
      local: { folder: '/Users/dewi/checkout' },
    });

    expect(withDefault).toContain(`${AGENT_BOARD_CLI} wait /Users/dewi/checkout`);
    expect(withDefault).toContain(`${AGENT_BOARD_CLI} queue /Users/dewi/checkout`);
    expect(withDefault).toContain(`${AGENT_BOARD_CLI} working /Users/dewi/checkout --thread`);
    expect(withDefault).toContain(`${AGENT_BOARD_CLI} reply /Users/dewi/checkout --thread`);
  });

  it('documents the v5 Brief 11-section format, change markers, Checked sources, and people-only rules', () => {
    const prompt = agentPromptV2({
      name: 'Ines',
      side: 'product',
      epicTitle: 'Planning pipeline',
      invite: null,
      local: { folder: './planning-pipeline' },
    });

    expect(prompt).toContain('brief.md');
    expect(prompt).toContain('workshop-brief-vN.md');
    expect(prompt).toContain('<!-- change: wording -->');
    expect(prompt).toContain('<!-- change: meaning -->');
    expect(prompt).toContain('Checked sources');
    expect(prompt).toContain('WORKSHOP BRIEF');
    expect(prompt).toContain('never confirm');
    expect(prompt).toContain('agree a Plan');

    // Every section from BRIEF_SECTIONS appears in order as `## N. Title`.
    let prevIdx = -1;
    for (const s of BRIEF_SECTIONS) {
      const heading = `## ${s.n}. ${s.title}`;
      const idx = prompt.indexOf(heading);
      expect(idx, `missing heading ${heading}`).toBeGreaterThan(prevIdx);
      prevIdx = idx;
    }
  });

  it('documents UPDATE STORY, story-vN.md rules, and all CLI events', () => {
    const prompt = agentPromptV2({
      name: 'Lena',
      side: 'qa',
      epicTitle: 'Planning pipeline',
      invite: null,
      local: { folder: './planning-pipeline' },
    });

    expect(prompt).toContain('You help Lena (qa) on the epic "Planning pipeline"');
    expect(prompt).toContain('UPDATE STORY');
    expect(prompt).toContain('story-vN.md');
    expect(prompt).toContain('Based on Brief vN');
    expect(prompt).toContain('220 words');
    expect(prompt).toContain('Six beats');
    expect(prompt).toContain('No planning-tool jargon');
    expect(prompt).toContain("never reuse the today beat's opening words");
    expect(prompt).toContain('no two sentences may start with the same words');
    expect(prompt).toContain('message-for-agent');
    expect(prompt).toContain('split-request');
    expect(prompt).toContain('undo');
    expect(prompt).toContain('put-back');
    expect(prompt).not.toContain('✓');
    expect(prompt).not.toContain('→');
  });
});
