import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import * as Y from 'yjs';
import { STATE_DIR, writeAtomic } from '../store';

export const INBOX_DIR = 'inbox';
export const BOARD_PID_FILE = 'board.pid';

const stateFile = (folder: string, name: string) => join(folder, STATE_DIR, name);

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Records the running board process PID so separate CLI commands (`reply`) route updates via the inbox. */
export function writeBoardPid(folder: string, pid = process.pid): void {
  writeAtomic(stateFile(folder, BOARD_PID_FILE), `${JSON.stringify({ pid, at: Date.now() })}\n`);
}

/** Removes the board PID file if it belongs to this process. */
export function clearBoardPid(folder: string, pid = process.pid): void {
  const file = stateFile(folder, BOARD_PID_FILE);
  if (!existsSync(file)) return;
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { pid?: unknown };
    if (parsed.pid === pid) rmSync(file, { force: true });
  } catch {
    rmSync(file, { force: true });
  }
}

/** Returns true when a live `agent-board watch` process owns `folder`. */
export function isBoardRunning(folder: string, checkAlive: (pid: number) => boolean = isPidAlive): boolean {
  const file = stateFile(folder, BOARD_PID_FILE);
  if (!existsSync(file)) return false;
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { pid?: unknown };
    return typeof parsed.pid === 'number' && parsed.pid > 0 && checkAlive(parsed.pid);
  } catch {
    return false;
  }
}

/** Writes one Yjs update file atomically into `.agent-board/inbox/`. */
export function enqueueInboxUpdate(folder: string, update: Uint8Array): string {
  const dir = stateFile(folder, INBOX_DIR);
  mkdirSync(dir, { recursive: true });
  const name = `${String(Date.now()).padStart(15, '0')}-${process.pid}-${randomUUID().slice(0, 8)}.yupdate`;
  const file = join(dir, name);
  writeAtomic(file, update);
  return file;
}

/** Applies all pending `.yupdate` files in `.agent-board/inbox/` to `doc` and deletes each one. */
export function applyInbox(doc: Y.Doc, folder: string, log?: (line: string) => void): number {
  const dir = stateFile(folder, INBOX_DIR);
  if (!existsSync(dir)) return 0;
  let files: string[];
  try {
    files = readdirSync(dir)
      .filter((f) => f.endsWith('.yupdate'))
      .sort();
  } catch {
    return 0;
  }
  let applied = 0;
  for (const name of files) {
    const abs = join(dir, name);
    try {
      const bytes = readFileSync(abs);
      if (bytes.length > 0) Y.applyUpdate(doc, bytes, 'inbox');
      rmSync(abs, { force: true });
      applied++;
    } catch (err) {
      log?.(`inbox error ${name}: ${(err as Error).message}`);
    }
  }
  return applied;
}

/** Polls `.agent-board/inbox/` and applies incoming updates into the live `doc`. */
export function watchInbox(
  doc: Y.Doc,
  folder: string,
  intervalMs = 150,
  log?: (line: string) => void,
): () => void {
  applyInbox(doc, folder, log);
  const timer = setInterval(() => applyInbox(doc, folder, log), intervalMs);
  timer.unref?.();
  return () => {
    clearInterval(timer);
    applyInbox(doc, folder, log);
  };
}
