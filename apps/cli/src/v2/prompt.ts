import { existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as modelV2 } from '@agent-board/model';
import { ownerInfoOf } from '../agent-wait';
import { resolveIdentity } from '../config';
import { DOC_FILE, loadDoc, STATE_DIR } from '../store';

const CLI_BIN = fileURLToPath(new URL('../../bin/agent-board.mjs', import.meta.url));

function defaultCliCommand(): string {
  const abs = resolve(CLI_BIN);
  const arg = /\s/.test(abs) ? `'${abs.replace(/'/g, "'\\''")}'` : abs;
  return `node ${arg}`;
}

function epicTitleOf(folder: string): string {
  const docFile = join(folder, STATE_DIR, DOC_FILE);
  if (!existsSync(docFile)) return basename(folder);
  const doc = loadDoc(docFile);
  try {
    const meta = doc.getMap('meta');
    if (meta.get('schema') === 2) {
      const title = modelV2.readEpic(doc).epic?.title?.trim();
      if (title) return title;
    }
    const name = meta.get('name');
    if (typeof name === 'string' && name.trim()) return name.trim();
    return basename(folder);
  } finally {
    doc.destroy();
  }
}

export interface PromptOptions {
  name?: string;
  side?: string;
  cli?: string;
}

/**
 * Print the same "Connect your agent" prompt that the local board's menu gives,
 * using the watched folder's real epic title, owner name/side, and CLI path.
 */
export function promptForFolder(folder: string, opts: PromptOptions = {}): string {
  const absFolder = resolve(folder);
  if (!existsSync(absFolder)) throw new Error(`Folder not found: ${absFolder}`);
  const owner = ownerInfoOf(absFolder);
  const me = resolveIdentity({
    name: opts.name?.trim() || owner?.name,
    side: opts.side ?? owner?.side,
  });
  const epicTitle = epicTitleOf(absFolder);
  return modelV2.agentPromptV2({
    name: me.name,
    side: me.side as modelV2.Side,
    epicTitle,
    invite: null,
    cli: opts.cli?.trim() || defaultCliCommand(),
    local: { folder: absFolder },
  });
}
