import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { v2 as modelV2 } from '@agent-board/model';
import type * as Y from 'yjs';
import { STATE_DIR, writeAtomic } from '../store';
import { peopleOnlyIntentRefusal } from './v5';

export const INBOX_DIR = 'inbox';
export const BOARD_PID_FILE = 'board.pid';

/**
 * JSON reply intent queued into `.agent-board/inbox/` by `agent-board reply` when a board process
 * is running. The running board applies it via v2 write functions in a local Yjs transaction so
 * `autoSignV2` signs the writes and lease removals.
 */
export interface ReplyIntent {
  kind: 'reply';
  thread: string;
  text: string;
  by: string;
  at: number;
  change: string[] | null;
  nextState: modelV2.ThreadState | null;
  clearLeases: string[];
  messageId?: string;
}

/** Deprecate a task (`agent-board deprecate`), applied by the running board. */
export interface DeprecateIntent {
  kind: 'deprecate';
  task: string;
  by: string;
  at: number;
  reason?: string;
  replacedBy?: string[];
  moveLinks?: boolean;
}

/** Restore a deprecated task (`agent-board restore`), applied by the running board. */
export interface RestoreIntent {
  kind: 'restore';
  task: string;
  by: string;
  at: number;
}

export type InboxIntent = ReplyIntent | DeprecateIntent | RestoreIntent;

const stateFile = (folder: string, name: string) => join(folder, STATE_DIR, name);

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Records the running board process PID so separate CLI commands (`reply`) route intents via the inbox. */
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

/** Writes one reply intent JSON file atomically into `.agent-board/inbox/`. */
export function enqueueInboxIntent(folder: string, intent: InboxIntent): string {
  const dir = stateFile(folder, INBOX_DIR);
  mkdirSync(dir, { recursive: true });
  const name = `${String(Date.now()).padStart(15, '0')}-${process.pid}-${randomUUID().slice(0, 8)}.json`;
  const file = join(dir, name);
  writeAtomic(file, `${JSON.stringify(intent, null, 2)}\n`);
  return file;
}

function isReplyIntent(v: unknown): v is ReplyIntent {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<ReplyIntent>;
  return (
    r.kind === 'reply' &&
    typeof r.thread === 'string' &&
    typeof r.text === 'string' &&
    typeof r.by === 'string' &&
    typeof r.at === 'number' &&
    Array.isArray(r.clearLeases)
  );
}

function isTaskIntent(v: unknown): v is DeprecateIntent | RestoreIntent {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<DeprecateIntent>;
  return (r.kind === 'deprecate' || r.kind === 'restore') && typeof r.task === 'string' && typeof r.by === 'string' && typeof r.at === 'number';
}

/** Applies a deprecate or restore intent in a LOCAL transaction. False when it changed nothing. */
export function applyTaskIntent(doc: Y.Doc, intent: DeprecateIntent | RestoreIntent): boolean {
  if (intent.kind === 'restore') return modelV2.restoreTask(doc, intent.task, { by: intent.by, at: intent.at });
  const replacedBy = Array.isArray(intent.replacedBy) ? intent.replacedBy.filter((x): x is string => typeof x === 'string') : undefined;
  return (
    modelV2.deprecateTask(doc, intent.task, {
      by: intent.by,
      at: intent.at,
      reason: typeof intent.reason === 'string' ? intent.reason : undefined,
      replacedBy,
      moveLinks: intent.moveLinks === true,
    }) !== null
  );
}

/**
 * Why the running board refuses a queued reply, or null. `reply` checked the file on disk;
 * the board may have deprecated the task since.
 */
export function replyRefusal(state: modelV2.EpicState, intent: ReplyIntent): string | null {
  if (intent.thread === 'epic') return null;
  const task = state.threads.find((t) => t.id === intent.thread)?.task;
  if (!task || !modelV2.isDeprecated(state, task)) return null;
  return `Cannot reply in thread ${intent.thread}. ${modelV2.deprecatedWhy(state, task)}`;
}

/**
 * Applies a single reply intent to `doc` in a LOCAL Yjs transaction (`tr.local === true`),
 * so `autoSignV2` signs any records and lease removals.
 */
export function applyReplyIntent(doc: Y.Doc, intent: ReplyIntent): string {
  const state = modelV2.readEpic(doc);
  const refused = replyRefusal(state, intent);
  if (refused) throw new Error(refused);
  let change = intent.change ? [...intent.change] : [];

  // Also pick up any unattached versions in the live doc that had not yet flushed to disk when `reply` ran.
  if (intent.thread !== 'epic') {
    const attached = new Set<string>(change);
    for (const m of state.messages) {
      if (m.thread === intent.thread) {
        for (const vid of m.change ?? []) attached.add(vid);
      }
    }
    const extra = Object.values(state.versions)
      .filter((v) => v.thread === intent.thread && v.by === intent.by && v.byAgent && !attached.has(v.id))
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
      .map((v) => v.id);
    if (extra.length) change = [...change, ...extra];
  }

  const leasesToClear = new Set<string>(intent.clearLeases);
  if (intent.thread !== 'epic') {
    for (const lease of Object.values(state.leases)) {
      if (lease.thread === intent.thread && lease.person === intent.by) {
        leasesToClear.add(lease.component);
      }
    }
  }

  let messageId = '';
  doc.transact(() => {
    messageId = modelV2.addMessage(doc, {
      id: intent.messageId,
      thread: intent.thread,
      by: intent.by,
      byAgent: true,
      to: 'thread',
      text: intent.text,
      change: change.length > 0 ? change : null,
      at: intent.at,
    });
    if (intent.nextState && intent.thread !== 'epic') {
      modelV2.setThreadState(doc, intent.thread, intent.nextState);
    }
    for (const compId of leasesToClear) {
      modelV2.clearLease(doc, compId);
    }
  });
  return messageId;
}

/** Applies all pending `.json` intents in `.agent-board/inbox/` to `doc` in local transactions and deletes each file. */
export function applyInbox(doc: Y.Doc, folder: string, log?: (line: string) => void): number {
  const dir = stateFile(folder, INBOX_DIR);
  if (!existsSync(dir)) return 0;
  let files: string[];
  try {
    files = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort();
  } catch {
    return 0;
  }
  let applied = 0;
  for (const name of files) {
    const abs = join(dir, name);
    try {
      const parsed = JSON.parse(readFileSync(abs, 'utf8')) as unknown;
      const peopleOnly = peopleOnlyIntentRefusal(parsed);
      if (peopleOnly) {
        log?.(`inbox: ${peopleOnly}`);
      } else if (isReplyIntent(parsed)) {
        const refused = replyRefusal(modelV2.readEpic(doc), parsed);
        if (refused) log?.(`inbox: ${refused}`);
        else {
          applyReplyIntent(doc, parsed);
          applied++;
        }
      } else if (isTaskIntent(parsed)) {
        if (applyTaskIntent(doc, parsed)) applied++;
      } else {
        log?.(`inbox: ignored unknown intent in ${name}`);
      }
      rmSync(abs, { force: true });
    } catch (err) {
      log?.(`inbox error ${name}: ${(err as Error).message}`);
    }
  }
  return applied;
}

/** Polls `.agent-board/inbox/` and applies incoming intents into the live `doc`. */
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
