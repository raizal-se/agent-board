import { describe, expect, it } from 'vitest';
import { AGENT_BOARD_REPO_URL, epicFolderName, joinBoardPrompt, startBoardPrompt } from './start-prompt';

describe('epicFolderName', () => {
  it('turns an epic name into a clean relative folder path', () => {
    expect(epicFolderName('Checkout')).toBe('./checkout');
    expect(epicFolderName('Guest Checkout Flow!')).toBe('./guest-checkout-flow');
    expect(epicFolderName('  ')).toBeNull();
    expect(epicFolderName('')).toBeNull();
    expect(epicFolderName(undefined)).toBeNull();
  });
});

describe('startBoardPrompt', () => {
  it('asks the person for missing fields when inputs are empty', () => {
    const prompt = startBoardPrompt();
    expect(prompt).toContain('Node 22+');
    expect(prompt).toContain('pnpm');
    expect(prompt).toContain(AGENT_BOARD_REPO_URL);
    expect(prompt).toContain('git -C ~/agent-board pull');
    expect(prompt).toContain('(cd ~/agent-board && pnpm install && pnpm --filter @agent-board/web build)');
    expect(prompt).toContain('--port 4748');
    expect(prompt).toContain('pnpm install');
    expect(prompt).toContain('pnpm --filter @agent-board/web build');
    expect(prompt).toContain('ask the person for:');
    expect(prompt).toContain('their name');
    expect(prompt).toContain('their side (`product` or `engineering`)');
    expect(prompt).toContain('the epic name');
    expect(prompt).toContain('setup --name <name> --side <product|engineering>');
    expect(prompt).toContain('watch <epic-folder>');
    expect(prompt).toContain('http://127.0.0.1:4747');
    expect(prompt).toContain('prompt <epic-folder>');
    expect(prompt).not.toMatch(/#[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/);
  });

  it('fills in name, side, epic and folder live when provided', () => {
    const prompt = startBoardPrompt({ name: 'Dewi', side: 'product', epic: 'Checkout flow' });
    expect(prompt).toContain('for the epic "Checkout flow"');
    expect(prompt).not.toContain('Before running setup, ask the person for:');
    expect(prompt).toContain('setup --name Dewi --side product');
    expect(prompt).toContain('mkdir -p ./checkout-flow');
    expect(prompt).toContain('watch ./checkout-flow');
    expect(prompt).toContain('prompt ./checkout-flow');
  });

  it('quotes names containing spaces and handles sales side safely', () => {
    const prompt = startBoardPrompt({ name: 'Sari Putri', side: 'sales', epic: 'Checkout' });
    expect(prompt).toContain("setup --name 'Sari Putri' --side <product|engineering>");
    expect(prompt).toContain('sales joins in the browser without a CLI or agent');
    expect(prompt).not.toContain('--side sales');
  });

  it('supports qa side for startBoardPrompt and notes --side qa when side is omitted', () => {
    const qaPrompt = startBoardPrompt({ name: 'Lena', side: 'qa', epic: 'Planning pipeline' });
    expect(qaPrompt).toContain('setup --name Lena --side qa');
    expect(qaPrompt).not.toContain('Before running setup, ask the person for:');

    const emptyPrompt = startBoardPrompt();
    expect(emptyPrompt).toContain('--side qa');
  });
});

describe('joinBoardPrompt', () => {
  it('always asks for the invite link privately and asks for empty fields', () => {
    const prompt = joinBoardPrompt();
    expect(prompt).toContain('Node 22+');
    expect(prompt).toContain(AGENT_BOARD_REPO_URL);
    expect(prompt).toContain('pnpm --filter @agent-board/web build');
    expect(prompt).toContain('the invite link they received');
    expect(prompt).toContain('never print the full link back');
    expect(prompt).toContain("join '<invite link>' <epic-folder>");
    expect(prompt).toContain('http://127.0.0.1:4747');
    expect(prompt).toContain('prompt <epic-folder>');
  });

  it('fills in name, side and folder when provided', () => {
    const prompt = joinBoardPrompt({ name: 'Arif', side: 'engineering', epic: 'Checkout' });
    expect(prompt).toContain('join the "Checkout" agent-board');
    expect(prompt).toContain('setup --name Arif --side engineering');
    expect(prompt).toContain("join '<invite link>' ./checkout");
    expect(prompt).toContain('prompt ./checkout');
    expect(prompt).not.toContain('- their name');
    expect(prompt).not.toContain('- their side');
  });

  it('supports qa side for joinBoardPrompt', () => {
    const qaPrompt = joinBoardPrompt({ name: 'Lena', side: 'qa', epic: 'Planning pipeline' });
    expect(qaPrompt).toContain('setup --name Lena --side qa');
    expect(qaPrompt).not.toContain('- their side');
  });
});
