import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { v2 as formatsV2 } from '@agent-board/formats';
import { v2 as modelV2 } from '@agent-board/model';
import { autoSignV2, type DeviceKey } from '@agent-board/sync/peer';
import type * as Y from 'yjs';
import { loadDevice, loadNetwork } from '../network';
import { DOC_FILE, loadDoc, saveDoc, STATE_DIR } from '../store';
import { applyReplyIntent, enqueueInboxIntent, isBoardRunning, type ReplyIntent } from './inbox';
import { taskDirName } from './mirror';
import { openStoryRequests } from './v5';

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

export interface ReplyFolderOptions {
  /** Optional device key override for signing in the direct (no-board-running) fallback. */
  device?: DeviceKey;
}

export interface ReplyResult {
  messageId: string;
  threadId: string;
  change: string[] | null;
  /** Number of open requests for this agent in this thread that this reply closes. */
  closedRequests: number;
  /** How the reply was persisted: queued as a JSON intent to a running board, or saved directly to board.ydoc. */
  delivery?: 'inbox' | 'direct';
  /** Reminders for the agent (for example a task summary without a short summary). The reply is posted anyway. */
  notes: string[];
}

/**
 * Reminds the agent to write the short summary the epic map shows on the task card (brief
 * section 5): when the thread's task has a summary (on the board, or in `summary.md` in `folder`)
 * without one. `summary.md` on disk wins, since the board may not have read the latest save yet.
 */
export function shortSummaryNotes(state: modelV2.EpicState, threadId: string, folder?: string): string[] {
  const thread = state.threads.find((t) => t.id === threadId);
  const task = thread ? state.tasks.find((t) => t.id === thread.task) : undefined;
  if (!task) return [];
  const dir = taskDirName(task);
  let short: string | null = null;
  const file = folder ? join(folder, dir, 'summary.md') : null;
  if (file && existsSync(file)) {
    const parsed = formatsV2.parseSummary(readFileSync(file, 'utf8'));
    short = parsed.present.short ? parsed.short : (state.summaries[task.id]?.short ?? '');
  } else if (state.summaries[task.id]) {
    short = state.summaries[task.id]!.short ?? '';
  }
  if (short === null || short.trim()) return [];
  return [
    `${dir}/summary.md has no short summary. Write one sentence (up to ${modelV2.SHORT_SUMMARY_MAX} characters) under "## Short summary": the epic map shows it on the task card.`,
  ];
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

/** Builds a validated `ReplyIntent` from `state` and `input`. */
export function buildReplyIntent(state: modelV2.EpicState, input: ReplyInput): ReplyIntent {
  const text = input.text.trim();
  if (!text) throw new Error('Reply text cannot be empty.');
  const at = input.at ?? Date.now();
  const messageId = modelV2.newId('m');

  if (input.thread === 'epic') {
    return {
      kind: 'reply',
      thread: 'epic',
      text,
      by: input.by,
      at,
      change: null,
      nextState: null,
      clearLeases: [],
      messageId,
    };
  }

  const thread = resolveThread(state, input.thread, input.by, input.task);
  if (modelV2.isDeprecated(state, thread.task)) {
    throw new Error(`Cannot reply in thread #${thread.number}. ${modelV2.deprecatedWhy(state, thread.task)}`);
  }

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
  const clearLeases = Object.values(state.leases)
    .filter((l) => l.thread === thread.id && l.person === input.by)
    .map((l) => l.component);

  return {
    kind: 'reply',
    thread: thread.id,
    text,
    by: input.by,
    at,
    change,
    nextState: 'change-ready',
    clearLeases,
    messageId,
  };
}

/**
 * Posts an agent reply into a v2 document in a local transaction:
 * - For epic chat (`thread: 'epic'`): posts an agent message to `'epic'`.
 * - For a task thread: requires the thread to be claimed by `by` and in `agent-working`,
 *   attaches a change card with all unattached versions this agent made for the thread,
 *   moves the thread to `change-ready`, and clears this agent's leases for that thread.
 */
export function replyInDoc(doc: Y.Doc, input: ReplyInput): ReplyResult {
  const state = modelV2.readEpic(doc);
  const intent = buildReplyIntent(state, input);
  const closedRequests =
    modelV2.agentQueue(state, input.by).filter((q) => q.thread === intent.thread).length +
    (intent.thread === 'epic' ? openStoryRequests(state, input.by).length : 0);
  const messageId = applyReplyIntent(doc, intent);
  return { messageId, threadId: intent.thread, change: intent.change, closedRequests, notes: shortSummaryNotes(state, intent.thread) };
}

/**
 * Posts an agent reply for `folder`.
 * - When a board process is running for `folder`: writes a JSON `ReplyIntent` into
 *   `.agent-board/inbox/` so the running board applies it in a local transaction and `autoSignV2`
 *   signs it.
 * - When no board process is running: applies directly to `board.ydoc`, attaching `autoSignV2`
 *   with this device's key if the folder is shared.
 */
export function replyToFolder(
  folder: string,
  input: ReplyInput,
  opts: ReplyFolderOptions = {},
): ReplyResult {
  const docFile = join(folder, STATE_DIR, DOC_FILE);
  if (!existsSync(docFile)) {
    throw new Error(`No board found in ${folder} (${docFile}).`);
  }
  const doc = loadDoc(docFile);
  try {
    if (modelV2.schemaOf(doc) !== modelV2.V2_SCHEMA) {
      throw new Error('This board was made with agent-board 1. `reply` works on v2 boards only.');
    }
    const state = modelV2.readEpic(doc);
    const intent = buildReplyIntent(state, input);
    const closedRequests =
    modelV2.agentQueue(state, input.by).filter((q) => q.thread === intent.thread).length +
    (intent.thread === 'epic' ? openStoryRequests(state, input.by).length : 0);
    const notes = shortSummaryNotes(state, intent.thread, folder);
    if (isBoardRunning(folder)) {
      enqueueInboxIntent(folder, intent);
      return {
        messageId: intent.messageId!,
        threadId: intent.thread,
        change: intent.change,
        closedRequests,
        delivery: 'inbox',
        notes,
      };
    }

    const shared = !!loadNetwork(folder);
    const device = shared ? (opts.device ?? loadDevice()) : undefined;
    const stopSign = device ? autoSignV2(doc, { device, name: input.by }) : undefined;
    try {
      const messageId = applyReplyIntent(doc, intent);
      saveDoc(doc, docFile);
      return {
        messageId,
        threadId: intent.thread,
        change: intent.change,
        closedRequests,
        delivery: 'direct',
        notes,
      };
    } finally {
      stopSign?.();
    }
  } finally {
    doc.destroy();
  }
}
