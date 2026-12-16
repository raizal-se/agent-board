import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { v2 as modelV2 } from '@agent-board/model';
import { afterEach, describe, expect, it } from 'vitest';
import { writeOwner } from '../agent-wait';
import { localCliCommand } from '../board';
import { DOC_FILE, saveDoc, STATE_DIR } from '../store';
import { promptForFolder } from './prompt';

const temps: string[] = [];
afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ab-prompt-'));
  temps.push(dir);
  return dir;
}

describe('promptForFolder', () => {
  it('prints the same local v2 agent prompt as ConnectAgentMenu using board values', () => {
    const folder = tempDir();
    const doc = modelV2.createEpicDoc({
      title: 'Checkout',
      problem: 'Slow checkout',
      goal: 'Faster card pay',
      limits: '',
      customerVoice: null,
    });
    saveDoc(doc, join(folder, STATE_DIR, DOC_FILE));
    doc.destroy();
    writeOwner(folder, { name: 'Dewi', side: 'product' });

    const out = promptForFolder(folder);
    const expected = modelV2.agentPromptV2({
      name: 'Dewi',
      side: 'product',
      epicTitle: 'Checkout',
      invite: null,
      cli: localCliCommand(),
      local: { folder },
    });

    expect(out).toBe(expected);
    expect(out).toContain('You help Dewi (product) on the epic "Checkout"');
    expect(out).toContain(`wait ${folder}`);
    expect(out).not.toContain(' join ');
  });

  it('respects --name and --side overrides and falls back to the folder name', () => {
    const root = tempDir();
    const folder = join(root, 'checkout');
    saveDoc(modelV2.createEpicDoc({ title: '', problem: '', goal: '', limits: '', customerVoice: null }), join(folder, STATE_DIR, DOC_FILE));

    const out = promptForFolder(folder, { name: 'Arif', side: 'engineering', cli: 'agent-board' });
    expect(out).toContain('You help Arif (engineering) on the epic "checkout"');
    expect(out).toContain(`agent-board wait ${folder}`);
  });

  it('throws when the folder does not exist', () => {
    expect(() => promptForFolder(join(tmpdir(), 'ab-prompt-missing-does-not-exist'))).toThrow(/Folder not found/);
  });
});
