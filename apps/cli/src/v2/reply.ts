import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as Y from 'yjs';
import { v2 as modelV2 } from '@agent-board/model';
import { DOC_FILE, loadDoc, saveDoc, STATE_DIR } from '../store';
import { enqueueInboxUpdate, isBoardRunning } from './inbox';

export interface ReplyInput {
  /** Thread id, thread number (e.g. "1"), or "epic" for epic chat. */
  thread: string;
  /** Optional task id or task number to disambiguate a thread number. */
  task?: string;
  /** Person whose agent is replying. */
  by: string;
  /** Reply message text. */
  text: string;
  at?: number;
}

export interface ReplyResult {
  messageId: string;
  threadId: string;
  change: string[] | null;
  /** How the update was persisted: queued to a running board's inbox, or saved directly to board.ydoc. */
  delivery?: 'inbox' | 'direct';
}

function resolveThread(state: modelV2.EpicState, ref: string, by: string, taskRef?: string): modelV2.Thread {
  const byId = state.threads.find((t) => t.id === ref);
  if (byId) return byId;

  const num = Number(ref);
  if (!Number.isInteger(num) || num < 1) {
    throw new Error(`Thread not found: ${ref}`);
  }

  let matches = state.threads.filter((t) => t.number === num);
  if (taskRef) {
    const taskNum = Number(taskRef);
    const task =
      state.tasks.find((t) => t.id === taskRef) ??
      (Number.isInteger(taskNum) ? state.tasks.find((t) => t.number === taskNum) : undefined);
    if (!task) throw new Error(`Task not found: ${taskRef}`);
    matches = matches.filter((t) => t.task === task.id);
  }

  if (matches.length === 0) throw new Error(`Thread #${num} not found.`);
  if (matches.length === 1) return matches[0]!;

  // Prefer a thread claimed by `by` and currently agent-working, then any thread claimed by `by`.
  const working = matches.filter((t) => t.claim?.person === by && t.state === 'agent-working');
  if (working.length === 1) return working[0]!;
  const claimed = matches.filter((t) => t.claim?.person === by);
  if (claimed.length === 1) return claimed[0]!;

  throw new Error(`More than one task has thread #${num}. Pass --task <n> or the thread id.`);
}

/**
 * Posts an agent reply into a v2 document:
 * - For epic chat (`thread: 'epic'`): posts an agent message to `'epic'`.
 * - For a task thread: requires the thread to be claimed by `by` and in `agent-working`,
 *   attaches a change card with all versions this agent made for the thread that are not yet
 *   attached to an earlier message, moves the thread to `change-ready`, and clears this agent's
 *   leases for that thread.
 */
export function replyInDoc(doc: Y.Doc, input: ReplyInput): ReplyResult {
  const text = input.text.trim();
  if (!text) throw new Error('Reply text cannot be empty.');
  const at = input.at ?? Date.now();

  if (input.thread === 'epic') {
    const messageId = modelV2.addMessage(doc, {
      thread: 'epic',
      by: input.by,
      byAgent: true,
      to: 'thread',
      text,
      at,
    });
    return { messageId, threadId: 'epic', change: null };
  }

  const state = modelV2.readEpic(doc);
  const thread = resolveThread(state, input.thread, input.by, input.task);

  if (thread.claim?.person !== input.by) {
    throw new Error(`Cannot reply in thread #${thread.number}: it is not claimed by ${input.by}.`);
  }
  if (thread.state !== 'agent-working') {
    throw new Error(`Cannot reply in thread #${thread.number}: thread is ${thread.state}, not agent-working.`);
  }

  const threadMessages = state.messages.filter((m) => m.thread === thread.id);
  const alreadyAttached = new Set<string>();
  for (const m of threadMessages) {
    for (const vid of m.change ?? []) alreadyAttached.add(vid);
  }

  // Rely on alreadyAttached (no clock-skew `v.at >= since` filter).
  const newVersions = Object.values(state.versions)
    .filter(
      (v) =>
        v.thread === thread.id &&
        v.by === input.by &&
        v.byAgent &&
        !alreadyAttached.has(v.id),
    )
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));

  const change = newVersions.length > 0 ? newVersions.map((v) => v.id) : null;

  let messageId = '';
  doc.transact(() => {
    messageId = modelV2.addMessage(doc, {
      thread: thread.id,
      by: input.by,
      byAgent: true,
      to: 'thread',
      text,
      change,
      at,
    });
    modelV2.setThreadState(doc, thread.id, 'change-ready');
    for (const lease of Object.values(state.leases)) {
      if (lease.thread === thread.id && lease.person === input.by) {
        modelV2.clearLease(doc, lease.component);
      }
    }
  });

  return { messageId, threadId: thread.id, change };
}

/**
 * Loads `<folder>/.agent-board/board.ydoc` and posts the agent reply.
 * When a board process is running for `folder`, writes a Yjs delta into `.agent-board/inbox/`
 * so the running board applies it without autosave clobbering. Otherwise saves `board.ydoc` directly.
 */
export function replyToFolder(folder: string, input: ReplyInput): ReplyResult {
  const docFile = join(folder, STATE_DIR, DOC_FILE);
  if (!existsSync(docFile)) {
    throw new Error(`No board found in ${folder} (${docFile}).`);
  }
  const doc = loadDoc(docFile);
  try {
    if (modelV2.schemaOf(doc) !== modelV2.V2_SCHEMA) {
      throw new Error('This board was made with agent-board 1. `reply` works on v2 boards only.');
    }
    const before = Y.encodeStateVector(doc);
    const result = replyInDoc(doc, input);
    if (isBoardRunning(folder)) {
      const delta = Y.encodeStateAsUpdate(doc, before);
      enqueueInboxUpdate(folder, delta);
      return { ...result, delivery: 'inbox' };
    }
    saveDoc(doc, docFile);
    return { ...result, delivery: 'direct' };
  } finally {
    doc.destroy();
  }
}
