import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { v2 as modelV2 } from '@agent-board/model';
import {
  clearHeartbeat,
  DEFAULT_TIMEOUT_MS,
  HEARTBEAT_MS,
  loadCursor,
  saveCursor,
  writeHeartbeat,
} from '../agent-wait';
import { DOC_FILE, loadDoc, STATE_DIR, writeAtomic } from '../store';
import type { PutBackEvent } from './attribute';
import { taskDirName } from './mirror';

export const PUT_BACKS_FILE = 'put-backs.json';
export const MAX_PUT_BACKS = 200;

export type V2EventKind = 'message-for-agent' | 'split-request' | 'undo' | 'put-back';

export interface StoredPutBackEvent extends PutBackEvent {
  id?: string;
}

export interface V2AgentEvent {
  id: string;
  kind: V2EventKind;
  who: string;
  text: string;
  at: number;
  files: string[];
  thread?: string | null;
  threadNumber?: number;
  task?: string;
  taskNumber?: number;
  taskTitle?: string;
  taskDir?: string;
  component?: string | null;
  componentTitle?: string;
  versionId?: string;
  undoOf?: string;
}

const stateFile = (folder: string, name: string) => join(folder, STATE_DIR, name);

/** Returns true when `folder` holds a v2 epic document (`meta.schema === 2`). */
export function isV2Folder(folder: string): boolean {
  const docFile = stateFile(folder, DOC_FILE);
  if (!existsSync(docFile)) return false;
  try {
    const doc = loadDoc(docFile);
    const isV2 = modelV2.schemaOf(doc) === modelV2.V2_SCHEMA;
    doc.destroy();
    return isV2;
  } catch {
    return false;
  }
}

/** Reads put-back notices recorded by C2 for `wait` v2. */
export function readPutBacks(folder: string): StoredPutBackEvent[] {
  try {
    const raw = JSON.parse(readFileSync(stateFile(folder, PUT_BACKS_FILE), 'utf8')) as unknown;
    return Array.isArray(raw) ? (raw as StoredPutBackEvent[]) : [];
  } catch {
    return [];
  }
}

/** Appends a put-back notice from C2 with a unique id and caps the file at MAX_PUT_BACKS entries. */
export function recordPutBack(folder: string, event: StoredPutBackEvent): void {
  const prev = readPutBacks(folder);
  prev.push({ ...event, id: event.id ?? randomUUID().slice(0, 12) });
  const capped = prev.length > MAX_PUT_BACKS ? prev.slice(-MAX_PUT_BACKS) : prev;
  writeAtomic(stateFile(folder, PUT_BACKS_FILE), `${JSON.stringify(capped, null, 2)}\n`);
}

function liveFilesForTask(
  state: modelV2.EpicState,
  task: modelV2.Task,
  priorityComponentId: string | null,
): string[] {
  const dir = taskDirName(task);
  const live = state.components.filter((c) => {
    if (c.task !== task.id) return false;
    const head = state.versions[c.head];
    return !!head && !head.gone;
  });
  live.sort((a, b) => {
    if (a.id === priorityComponentId && b.id !== priorityComponentId) return -1;
    if (b.id === priorityComponentId && a.id !== priorityComponentId) return 1;
    return a.file.localeCompare(b.file);
  });
  return live.map((c) => `${dir}/${c.file}`);
}

/**
 * Finds all v2 events for `owner`'s agent:
 * - `message-for-agent`: a message `to: 'agent'` from the claimer of a thread claimed by `owner`
 * - `split-request`: a message `to: 'agent'` in epic chat from `owner`
 * - `undo`: a version written by `owner`'s agent was undone
 * - `put-back`: a file save was put back by C2
 */
export function v2AgentEvents(
  state: modelV2.EpicState,
  owner: string,
  putBacks: readonly StoredPutBackEvent[] = [],
): V2AgentEvent[] {
  const events: V2AgentEvent[] = [];
  const taskById = new Map(state.tasks.map((t) => [t.id, t]));
  const threadById = new Map(state.threads.map((t) => [t.id, t]));
  const compById = new Map(state.components.map((c) => [c.id, c]));

  for (const m of state.messages) {
    if (m.to !== 'agent' || m.byAgent) continue;

    if (m.thread === 'epic') {
      if (m.by !== owner) continue;
      events.push({
        id: `split-request:${m.id}`,
        kind: 'split-request',
        who: m.by,
        text: m.text,
        at: m.at,
        files: ['epic.md', 'proposal.md'],
      });
      continue;
    }

    const thread = threadById.get(m.thread);
    if (!thread) continue;
    // Only the person who claimed the thread can ask their agent from it.
    if (thread.claim?.person !== owner || m.by !== owner) continue;
    const task = taskById.get(thread.task);
    if (!task) continue;

    events.push({
      id: `message-for-agent:${m.id}`,
      kind: 'message-for-agent',
      who: m.by,
      text: m.text,
      at: m.at,
      thread: thread.id,
      threadNumber: thread.number,
      task: task.id,
      taskNumber: task.number,
      taskTitle: task.title,
      taskDir: taskDirName(task),
      component: thread.component,
      files: liveFilesForTask(state, task, thread.component),
    });
  }

  for (const v of Object.values(state.versions)) {
    if (!v.undoOf) continue;
    const undone = state.versions[v.undoOf];
    if (!undone || undone.by !== owner || !undone.byAgent) continue;
    const comp = compById.get(v.component);
    if (!comp) continue;
    const task = taskById.get(comp.task);
    const dir = task ? taskDirName(task) : '';
    const rel = dir ? `${dir}/${comp.file}` : comp.file;
    const actor = v.byAgent ? `${v.by}'s agent` : v.by;

    events.push({
      id: `undo:${v.id}`,
      kind: 'undo',
      who: actor,
      text: `${actor} undid your change to ${comp.title}.`,
      at: v.at,
      files: [rel],
      versionId: v.id,
      undoOf: v.undoOf,
      component: comp.id,
      componentTitle: comp.title,
      thread: undone.thread,
      ...(task ? { task: task.id, taskNumber: task.number, taskTitle: task.title, taskDir: dir } : {}),
    });
  }

  for (const [idx, p] of putBacks.entries()) {
    events.push({
      id: p.id ? `put-back:${p.id}` : `put-back:${p.at}:${p.path}:${idx}`,
      kind: 'put-back',
      who: 'board',
      text: p.why,
      at: p.at,
      files: [p.path],
      component: p.component,
      componentTitle: p.title,
    });
  }

  return events.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

function printV2Event(e: V2AgentEvent, folder: string): string[] {
  if (e.kind === 'message-for-agent') {
    const files = e.files.length ? e.files.join(', ') : '(no component files yet)';
    // A task-level thread has no component: the agent may need any file in the task folder.
    const about = e.component === null ? [`  About: the whole task, folder ${e.taskDir}/ (not one component)`] : [];
    return [
      `MESSAGE FOR AGENT in task ${e.taskNumber} ("${e.taskTitle}"), thread #${e.threadNumber} (${e.thread})`,
      `  ${e.who}: ${e.text}`,
      ...about,
      `  Files: ${files}`,
      `  Next: edit files in ${e.taskDir}/, then run: agent-board reply ${folder} --thread ${e.thread} "<what you changed>"`,
    ];
  }
  if (e.kind === 'split-request') {
    return [
      `SPLIT REQUEST in epic chat`,
      `  ${e.who}: ${e.text}`,
      `  Files: epic.md, proposal.md`,
      `  Next: read epic.md, write the proposed tasks and links in proposal.md, and reply if needed.`,
    ];
  }
  if (e.kind === 'undo') {
    return [
      `UNDO on ${e.files[0] ?? e.componentTitle ?? 'component'}`,
      `  ${e.text}`,
      `  Next: check the restored file and wait for ${e.who} or the thread claimer before editing again.`,
    ];
  }
  return [
    `PUT BACK ${e.files[0] ?? e.componentTitle ?? 'file'}`,
    `  ${e.text}`,
    `  Next: the file was restored from the board. Wait until it is your turn or pick up a thread.`,
  ];
}

export function formatV2Events(events: readonly V2AgentEvent[], owner: string, again: string, folder = '.'): string {
  const blocks = events.map((e) => printV2Event(e, folder).join('\n'));
  const n = events.length;
  return [
    `${n} new ${n === 1 ? 'event' : 'events'} on the board for ${owner}'s agent.`,
    '',
    blocks.join('\n\n'),
    '',
    `When you are done, run ${again} again.`,
    '',
  ].join('\n');
}

export interface WaitV2Options {
  folder: string;
  owner: string;
  timeoutMs?: number;
  again?: string;
  pollMs?: number;
  heartbeatMs?: number;
  settleMs?: number;
  signal?: AbortSignal;
  now?: () => number;
}

export interface WaitV2Result {
  code: 0 | 2 | 130;
  text: string;
  events: V2AgentEvent[];
}

function docReader(folder: string) {
  const file = stateFile(folder, DOC_FILE);
  let key = '';
  let last: modelV2.EpicState | undefined;
  return (): modelV2.EpicState | undefined => {
    try {
      const st = statSync(file);
      const k = `${st.mtimeMs}:${st.size}`;
      if (k === key && last) return last;
      const doc = loadDoc(file);
      const state = modelV2.readEpic(doc);
      doc.destroy();
      key = k;
      last = state;
    } catch {
      // Half-written or missing; retry on next poll
    }
    return last;
  };
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), ok()), { once: true });
  });

export async function waitForV2Events(o: WaitV2Options): Promise<WaitV2Result> {
  const now = o.now ?? Date.now;
  const pollMs = o.pollMs ?? 250;
  const beatMs = o.heartbeatMs ?? HEARTBEAT_MS;
  const again = o.again ?? `agent-board wait ${o.folder}`;
  const end = now() + (o.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const read = docReader(o.folder);

  const fresh = () => {
    const state = read();
    if (!state) return [];
    const seen = loadCursor(o.folder);
    const putBacks = readPutBacks(o.folder);
    return v2AgentEvents(state, o.owner, putBacks).filter((e) => !seen.has(e.id));
  };

  const beat = () => writeHeartbeat(o.folder, { state: 'listening', pid: process.pid, at: now() });
  beat();
  let lastBeat = now();

  try {
    for (;;) {
      if (o.signal?.aborted) return { code: 130, text: 'Stopped.\n', events: [] };
      let events = fresh();
      if (events.length) {
        await sleep(o.settleMs ?? 300, o.signal);
        events = fresh();
        const seen = loadCursor(o.folder);
        for (const e of events) seen.add(e.id);
        saveCursor(o.folder, seen);
        writeHeartbeat(o.folder, { state: 'working', pid: process.pid, at: now() });
        return { code: 0, text: formatV2Events(events, o.owner, again, o.folder), events };
      }
      if (now() >= end) {
        clearHeartbeat(o.folder);
        return {
          code: 2,
          text: `nothing new for ${o.owner}'s agent. Run ${again} again to keep listening.\n`,
          events: [],
        };
      }
      if (now() - lastBeat >= beatMs) {
        beat();
        lastBeat = now();
      }
      await sleep(Math.min(pollMs, Math.max(0, end - now())), o.signal);
    }
  } catch (err) {
    clearHeartbeat(o.folder);
    throw err;
  } finally {
    if (o.signal?.aborted) clearHeartbeat(o.folder);
  }
}
