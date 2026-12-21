import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { v2 as modelV2 } from '@agent-board/model';
import {
  clearHeartbeat,
  CURSOR_FILE,
  DEFAULT_TIMEOUT_MS,
  HEARTBEAT_MS,
  loadCursor,
  WORKING_MS,
  writeHeartbeat,
} from '../agent-wait';
import { DOC_FILE, loadDoc, STATE_DIR, writeAtomic } from '../store';
import type { PutBackEvent } from './attribute';
import { taskDirName } from './mirror';
import {
  BRIEF_FILE,
  checkedSourcePaths,
  currentBriefVersion,
  nextStoryName,
  openStoryRequests,
} from './v5';

export const PUT_BACKS_FILE = 'put-backs.json';
export const QUEUE_FILE = 'queue.json';
export const MAX_PUT_BACKS = 200;
export const MAX_WORKING_NOTE = 80;

export type V2EventKind = 'message-for-agent' | 'split-request' | 'update-story' | 'undo' | 'put-back';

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
  /** True when a previously taken request timed out (WORKING_MS) and returned to the queue. */
  retry?: boolean;
  /** For `WORKSHOP BRIEF`: whether to write a first draft or a revision with change markers. */
  briefMode?: 'first-draft' | 'revision';
  /** Current or requested Brief version number (for `WORKSHOP BRIEF` revision or `UPDATE STORY`). */
  briefVersion?: number;
  /** Target output file path (e.g. `brief-attachments/workshop-brief-v1.md` or `brief-attachments/story-v1.md`). */
  targetFile?: string;
  /** For `UPDATE STORY`: sentences in the latest story-vN.md that start the same way. */
  storyRepeats?: { file: string; sentences: string[] }[];
}

export interface AgentWorkingInfo {
  /** Timestamp (ms) when the request was taken or last refreshed by `working`. */
  at: number;
  /** Optional short plain-text status note (max 80 chars). */
  note?: string;
}

export interface V2QueueState {
  /** Event ids handed out by `wait` and still in progress: eventId -> timestamp (ms) when taken or last refreshed. */
  taken: Record<string, number>;
  /** Optional short status note per taken event id. */
  notes?: Record<string, string>;
  /** Informational one-shot event ids (`undo:*`, `put-back:*`) already printed. */
  seenInfo: string[];
}

export interface V2QueueEntry {
  item: modelV2.AgentQueueItem;
  status: 'queued' | 'taken';
  takenAt: number | null;
  note: string | null;
  retry: boolean;
  location: string;
}

export interface V2QueueResult {
  items: V2QueueEntry[];
  text: string;
}

export interface WorkingInput {
  /** Thread id, thread number (e.g. "1"), or "epic" for epic chat. */
  thread: string;
  /** Optional task id or task number to disambiguate a thread number. */
  task?: string;
  /** Person whose agent is working. */
  owner: string;
  /** Optional short status note (plain text, max 80 chars). */
  note?: string;
  now?: number;
  retryAfterMs?: number;
}

export interface WorkingResult {
  threadId: string;
  refreshedIds: string[];
  at: number;
  note: string | null;
}

const stateFile = (folder: string, name: string) => join(folder, STATE_DIR, name);

export function isRequestEvent(kind: V2EventKind): boolean {
  return kind === 'message-for-agent' || kind === 'split-request' || kind === 'update-story';
}

function openRequestItems(state: modelV2.WithV5, owner: string): modelV2.AgentQueueItem[] {
  const base = modelV2.agentQueue(state, owner);
  const storyReqs = openStoryRequests(state, owner);
  if (storyReqs.length === 0) return base;
  const combined: Omit<modelV2.AgentQueueItem, 'position'>[] = [
    ...base.map(({ position: _p, ...rest }) => rest),
    ...storyReqs.map((r) => ({
      id: `update-story:${r.id}`,
      kind: 'split-request' as const,
      messageId: r.id,
      thread: 'epic',
      task: null,
      owner: r.by,
      text: `Update Story based on Brief v${r.briefVersion}.`,
      at: r.at,
    })),
  ];
  combined.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  return combined.map((item, idx) => ({ ...item, position: idx + 1 }));
}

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

/**
 * Loads `.agent-board/queue.json`. If it does not exist yet and a legacy `.agent-board/wait-cursor.json`
 * is present, migrates in memory: still-open request ids in the old cursor count as taken at `now`,
 * and old `undo:`/`put-back:` ids go into `seenInfo`.
 */
export function loadQueueState(
  folder: string,
  state: modelV2.EpicState,
  owner: string,
  now = Date.now(),
): V2QueueState {
  const file = stateFile(folder, QUEUE_FILE);
  if (existsSync(file)) {
    try {
      const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<V2QueueState> | undefined;
      const taken: Record<string, number> = {};
      if (raw?.taken && typeof raw.taken === 'object') {
        for (const [k, v] of Object.entries(raw.taken)) {
          if (typeof v === 'number' && Number.isFinite(v)) taken[k] = v;
        }
      }
      const notes: Record<string, string> = {};
      if (raw?.notes && typeof raw.notes === 'object') {
        for (const [k, v] of Object.entries(raw.notes)) {
          if (typeof v === 'string' && v.trim()) notes[k] = sanitizeWorkingNote(v);
        }
      }
      const seenInfo = Array.isArray(raw?.seenInfo)
        ? raw.seenInfo.filter((x): x is string => typeof x === 'string')
        : [];
      return { taken, ...(Object.keys(notes).length ? { notes } : {}), seenInfo };
    } catch {
      return { taken: {}, seenInfo: [] };
    }
  }

  // Migrate from v1/legacy wait-cursor.json if present.
  if (existsSync(stateFile(folder, CURSOR_FILE))) {
    const oldSeen = loadCursor(folder);
    const openIds = new Set(openRequestItems(state, owner).map((q) => q.id));
    const taken: Record<string, number> = {};
    const seenInfo: string[] = [];
    for (const id of oldSeen) {
      if (id.startsWith('undo:') || id.startsWith('put-back:')) {
        seenInfo.push(id);
      } else if (openIds.has(id)) {
        taken[id] = now;
      }
    }
    return { taken, seenInfo };
  }

  return { taken: {}, seenInfo: [] };
}

export function saveQueueState(folder: string, q: V2QueueState): void {
  writeAtomic(stateFile(folder, QUEUE_FILE), `${JSON.stringify(q, null, 2)}\n`);
}

interface ReconciledQueue {
  activeTaken: Record<string, number>;
  activeNotes: Record<string, string>;
  retriedIds: Set<string>;
  seenInfo: Set<string>;
}

export function sanitizeWorkingNote(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= MAX_WORKING_NOTE) return clean;
  return `${clean.slice(0, MAX_WORKING_NOTE - 1).trimEnd()}…`;
}

function reconcileQueue(
  raw: V2QueueState,
  openIds: ReadonlySet<string>,
  now: number,
  retryAfterMs = WORKING_MS,
): ReconciledQueue {
  const activeTaken: Record<string, number> = {};
  const activeNotes: Record<string, string> = {};
  const retriedIds = new Set<string>();
  for (const [id, takenAt] of Object.entries(raw.taken)) {
    if (!openIds.has(id)) continue;
    if (now - takenAt >= retryAfterMs) {
      retriedIds.add(id);
    } else {
      activeTaken[id] = takenAt;
      const note = raw.notes?.[id];
      if (note) activeNotes[id] = note;
    }
  }
  return { activeTaken, activeNotes, retriedIds, seenInfo: new Set(raw.seenInfo) };
}

/** Map of currently taken (in-progress, non-expired) open request event ids to `{ at, note? }` for `owner`. */
export function activeWorkingMap(
  folder: string,
  state: modelV2.EpicState,
  owner: string,
  now = Date.now(),
  retryAfterMs = WORKING_MS,
): Record<string, AgentWorkingInfo> {
  const openIds = new Set(openRequestItems(state, owner).map((q) => q.id));
  if (openIds.size === 0) return {};
  const raw = loadQueueState(folder, state, owner, now);
  const { activeTaken, activeNotes } = reconcileQueue(raw, openIds, now, retryAfterMs);
  const out: Record<string, AgentWorkingInfo> = {};
  for (const id of Object.keys(activeTaken).sort()) {
    const note = activeNotes[id];
    out[id] = note ? { at: activeTaken[id]!, note } : { at: activeTaken[id]! };
  }
  return out;
}

/** Sorted list of currently taken (in-progress, non-expired) open request event ids for `owner`. */
export function activeTakenIds(
  folder: string,
  state: modelV2.EpicState,
  owner: string,
  now = Date.now(),
  retryAfterMs = WORKING_MS,
): string[] {
  return Object.keys(activeWorkingMap(folder, state, owner, now, retryAfterMs));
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
 * - `message-for-agent` & `split-request`: derived from `agentQueue(state, owner)` (open requests only)
 * - `undo`: a version written by `owner`'s agent was undone (informational, print once)
 * - `put-back`: a file save was put back by C2 (informational, print once)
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

  for (const item of modelV2.agentQueue(state, owner)) {
    if (item.kind === 'split-request') {
      if (item.text.startsWith(modelV2.BRIEF_REQUEST)) {
        const briefVersion = currentBriefVersion(state);
        const briefMode: 'first-draft' | 'revision' = briefVersion > 0 ? 'revision' : 'first-draft';
        const targetFile = `brief-attachments/${modelV2.nextBriefName(state)}`;
        events.push({
          id: item.id,
          kind: 'split-request',
          who: item.owner,
          text: item.text,
          at: item.at,
          thread: 'epic',
          files: checkedSourcePaths(state),
          briefMode,
          briefVersion,
          targetFile,
        });
      } else {
        events.push({
          id: item.id,
          kind: 'split-request',
          who: item.owner,
          text: item.text,
          at: item.at,
          thread: 'epic',
          files: ['epic.md', 'proposal.md'],
        });
      }
      continue;
    }

    const thread = threadById.get(item.thread);
    const task = item.task ? taskById.get(item.task) : undefined;
    if (!thread || !task) continue;

    events.push({
      id: item.id,
      kind: 'message-for-agent',
      who: item.owner,
      text: item.text,
      at: item.at,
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

  const latestStory = modelV2.stories(state)[0] ?? null;
  const storyRepeats = latestStory
    ? modelV2
        .storyRepeatedOpenings(latestStory.file.content)
        .map((r) => ({ file: `brief-attachments/${latestStory.file.name}`, sentences: r.sentences }))
    : [];
  for (const req of openStoryRequests(state, owner)) {
    const screenshots = checkedSourcePaths(state, { imagesOnly: true });
    events.push({
      id: `update-story:${req.id}`,
      kind: 'update-story',
      who: req.by,
      text: `Update Story based on Brief v${req.briefVersion}.`,
      at: req.at,
      thread: 'epic',
      briefVersion: req.briefVersion,
      targetFile: `brief-attachments/${nextStoryName(state)}`,
      files: [BRIEF_FILE, ...screenshots],
      ...(storyRepeats.length ? { storyRepeats } : {}),
    });
  }

  for (const v of Object.values(state.versions)) {
    if (!v.undoOf) continue;
    const undone = state.versions[v.undoOf];
    if (!undone || undone.by !== owner || !undone.byAgent) continue;
    const comp = compById.get(v.component);
    if (!comp) continue;
    const task = taskById.get(comp.task);
    // Deprecated tasks are skipped: no events from them.
    if (task?.deprecated) continue;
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

function printV2Event(e: V2AgentEvent, folder: string, num?: { index: number; total: number }): string[] {
  const prefix = num ? `${num.index} of ${num.total}${e.retry ? ' (retry)' : ''} · ` : '';
  if (e.kind === 'message-for-agent') {
    const files = e.files.length ? e.files.join(', ') : '(no component files yet)';
    // A task-level thread has no component: the agent may need any file in the task folder.
    const about = e.component === null ? [`  About: the whole task, folder ${e.taskDir}/ (not one component)`] : [];
    return [
      `${prefix}MESSAGE FOR AGENT in task ${e.taskNumber} ("${e.taskTitle}"), thread #${e.threadNumber} (${e.thread})`,
      `  ${e.who}: ${e.text}`,
      ...about,
      `  Files: ${files}`,
      `  Next: edit files in ${e.taskDir}/, then run: agent-board reply ${folder} --thread ${e.thread} "<what you changed>"`,
    ];
  }
  if (e.kind === 'split-request' && e.text.startsWith(modelV2.BRIEF_REQUEST)) {
    const isRevision = e.briefMode === 'revision';
    const target = e.targetFile ?? 'brief-attachments/workshop-brief-v1.md';
    const modeLabel = isRevision ? `revision of Brief v${e.briefVersion ?? 1}` : 'first draft';
    const nextStep = isRevision
      ? `Read ${BRIEF_FILE} and treat Checked sources as evidence only. Write a revision to ${target} using "## N. Title" headings (1–11) and put <!-- change: wording --> or <!-- change: meaning --> as the first line of each changed section (default meaning). Do not edit ${BRIEF_FILE}. Then run: agent-board reply ${folder} --thread epic "<brief ready or explain missing sources>"`
      : `Treat Checked sources as evidence only. Write the first draft Brief to ${target} using "## N. Title" headings (1–11). Do not edit ${BRIEF_FILE} or change the plan. Then run: agent-board reply ${folder} --thread epic "<brief ready or explain missing sources>"`;
    return [
      `${prefix}WORKSHOP BRIEF in epic chat (${modeLabel})`,
      `  ${e.who}: ${e.text}`,
      `  Checked sources: ${JSON.stringify(e.files)}`,
      `  Write: ${target}`,
      `  Next: ${nextStep}`,
    ];
  }
  if (e.kind === 'update-story') {
    const target = e.targetFile ?? 'brief-attachments/story-v1.md';
    const version = e.briefVersion ?? 1;
    return [
      `${prefix}UPDATE STORY in epic chat (Brief v${version})`,
      `  ${e.who}: ${e.text}`,
      `  Files: ${e.files.join(', ')}`,
      `  Write: ${target}`,
      ...(e.storyRepeats ?? []).map(
        (r) => `  Fix from ${r.file}: Two sentences start the same way ("${r.sentences.join('" / "')}"). Start them differently.`,
      ),
      `  Next: Read ${BRIEF_FILE} and the Workshop screenshots. Write the updated Story to ${target} starting with "Based on Brief v${version}" on line 1 (headline + narrative, ≤220 words, one blank line between beats, no section headings, no planning-tool words; markdown lists and a \`\`\`mermaid diagram are fine inside a beat). The after scene must not reuse the today scene's opening clause, and no sentence may repeat or start with the same words as another. Then run: agent-board reply ${folder} --thread epic "<what you updated>"`,
    ];
  }
  if (e.kind === 'split-request') {
    return [
      `${prefix}SPLIT REQUEST in epic chat`,
      `  ${e.who}: ${e.text}`,
      `  Files: epic.md, proposal.md`,
      `  Next: read epic.md, write the proposed tasks and links in proposal.md, then run: agent-board reply ${folder} --thread epic "<what you proposed>"`,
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

export interface FormatV2Options {
  /** Number of other open requests already taken (in progress). */
  inProgress?: number;
}

export function formatV2Events(
  events: readonly V2AgentEvent[],
  owner: string,
  again: string,
  folder = '.',
  opts: FormatV2Options = {},
): string {
  const requestTotal = events.filter((e) => isRequestEvent(e.kind)).length;
  let reqIdx = 0;
  const blocks = events.map((e) => {
    if (isRequestEvent(e.kind)) {
      reqIdx += 1;
      return printV2Event(e, folder, { index: reqIdx, total: requestTotal }).join('\n');
    }
    return printV2Event(e, folder).join('\n');
  });
  const n = events.length;
  const inProgress = opts.inProgress ?? 0;
  return [
    `${n} new ${n === 1 ? 'event' : 'events'} on the board for ${owner}'s agent.`,
    `Still in progress (taken): ${inProgress}.`,
    '',
    blocks.join('\n\n'),
    '',
    'Next steps:',
    `- With sub-agents: hand each request to one background sub-agent, then run ${again} right away.`,
    `- Without sub-agents: handle them in order, one by one, then run ${again} again.`,
    `- For long jobs (more than a few minutes): run \`agent-board working ${folder} --thread <thread> --note "<short status>"\` at least every 10 minutes until you reply.`,
    '',
  ].join('\n');
}

function formatAge(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 60_000) return `${Math.max(1, Math.floor(safe / 1000))}s`;
  const totalMins = Math.floor(safe / 60_000);
  if (totalMins < 60) return `${totalMins}m`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

/**
 * Inspects open requests for `owner`'s agent in `folder`, returning queued and taken items with age.
 * Does not mutate `.agent-board/queue.json`.
 */
export function queueForFolder(folder: string, owner: string, now = Date.now(), retryAfterMs = WORKING_MS): V2QueueResult {
  const docFile = stateFile(folder, DOC_FILE);
  if (!existsSync(docFile)) {
    throw new Error(`No board found in ${folder} (${docFile}).`);
  }
  const doc = loadDoc(docFile);
  let state: modelV2.EpicState;
  try {
    if (modelV2.schemaOf(doc) !== modelV2.V2_SCHEMA) {
      throw new Error('This board was made with agent-board 1. `queue` works on v2 boards only.');
    }
    state = modelV2.readEpic(doc);
  } finally {
    doc.destroy();
  }

  const open = openRequestItems(state, owner);
  const openIds = new Set(open.map((q) => q.id));
  const raw = loadQueueState(folder, state, owner, now);
  const { activeTaken, activeNotes, retriedIds } = reconcileQueue(raw, openIds, now, retryAfterMs);

  const taskById = new Map(state.tasks.map((t) => [t.id, t]));
  const threadById = new Map(state.threads.map((t) => [t.id, t]));

  const items: V2QueueEntry[] = open.map((item) => {
    const takenAt = activeTaken[item.id] ?? null;
    const status: 'queued' | 'taken' = takenAt !== null ? 'taken' : 'queued';
    const note = status === 'taken' ? (activeNotes[item.id] ?? null) : null;
    const retry = retriedIds.has(item.id);
    let location = 'epic chat';
    if (item.kind === 'message-for-agent') {
      const th = threadById.get(item.thread);
      const task = item.task ? taskById.get(item.task) : undefined;
      location =
        th && task
          ? `task ${task.number} ("${task.title}"), thread #${th.number} (${th.id})`
          : `thread ${item.thread}`;
    }
    return { item, status, takenAt, note, retry, location };
  });

  if (items.length === 0) {
    return { items, text: `No open requests for ${owner}'s agent.\n` };
  }

  const takenCount = items.filter((e) => e.status === 'taken').length;
  const queuedCount = items.length - takenCount;
  const lines: string[] = [
    `Open requests for ${owner}'s agent: ${items.length} (${queuedCount} queued, ${takenCount} taken).`,
    '',
  ];
  for (const entry of items) {
    const reqAge = `${formatAge(now - entry.item.at)} ago`;
    const tag =
      entry.status === 'taken' && entry.takenAt !== null
        ? `taken · last heartbeat ${formatAge(now - entry.takenAt)} ago · requested ${reqAge}`
        : `${entry.retry ? 'queued (retry)' : 'queued'} · requested ${reqAge}`;
    lines.push(`${entry.item.position}. [${tag}] ${entry.location}`);
    if (entry.note) {
      lines.push(`   Status: ${entry.note}`);
    }
    lines.push(`   ${entry.item.owner}: ${entry.item.text}`);
  }
  lines.push('');

  return { items, text: lines.join('\n') };
}

function resolveThreadIdForWorking(
  state: modelV2.EpicState,
  ref: string,
  owner: string,
  taskRef?: string,
): string {
  if (ref === 'epic') return 'epic';
  const byId = state.threads.find((t) => t.id === ref);
  if (byId) return byId.id;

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
  if (matches.length === 1) return matches[0]!.id;

  const claimed = matches.filter((t) => t.claim?.person === owner);
  if (claimed.length === 1) return claimed[0]!.id;

  throw new Error(`More than one task has thread #${num}. Pass --task <n> or the thread id.`);
}

/**
 * Refreshes the taken timestamp (and optional short note) for all open taken requests in `input.thread`,
 * keeping them alive past `WORKING_MS` without retrying. Fails clearly if the thread has no open taken request.
 */
export function workingForFolder(folder: string, input: WorkingInput): WorkingResult {
  const docFile = stateFile(folder, DOC_FILE);
  if (!existsSync(docFile)) {
    throw new Error(`No board found in ${folder} (${docFile}).`);
  }
  const doc = loadDoc(docFile);
  let state: modelV2.EpicState;
  try {
    if (modelV2.schemaOf(doc) !== modelV2.V2_SCHEMA) {
      throw new Error('This board was made with agent-board 1. `working` works on v2 boards only.');
    }
    state = modelV2.readEpic(doc);
  } finally {
    doc.destroy();
  }

  const now = input.now ?? Date.now();
  const retryAfterMs = input.retryAfterMs ?? WORKING_MS;
  const threadId = resolveThreadIdForWorking(state, input.thread, input.owner, input.task);
  const threadTask = state.threads.find((t) => t.id === threadId)?.task;
  if (threadTask && modelV2.isDeprecated(state, threadTask)) {
    throw new Error(`Cannot record work in ${threadId}. ${modelV2.deprecatedWhy(state, threadTask)}`);
  }
  const open = openRequestItems(state, input.owner);
  const openIds = new Set(open.map((q) => q.id));
  const raw = loadQueueState(folder, state, input.owner, now);
  const reconciled = reconcileQueue(raw, openIds, now, retryAfterMs);

  const openInThread = open.filter((q) => q.thread === threadId);
  const takenInThread = openInThread.filter((q) => reconciled.activeTaken[q.id] !== undefined);
  if (takenInThread.length === 0) {
    if (openInThread.length > 0) {
      throw new Error(
        `No active taken request in ${threadId} for ${input.owner}'s agent (run wait first, or the previous one expired).`,
      );
    }
    throw new Error(`No open taken request in ${threadId} for ${input.owner}'s agent.`);
  }

  const nextTaken: Record<string, number> = { ...reconciled.activeTaken };
  const nextNotes: Record<string, string> = { ...reconciled.activeNotes };
  const cleanNote = input.note !== undefined ? sanitizeWorkingNote(input.note) : undefined;
  const refreshedIds: string[] = [];

  for (const item of takenInThread) {
    nextTaken[item.id] = now;
    refreshedIds.push(item.id);
    if (cleanNote !== undefined) {
      if (cleanNote) nextNotes[item.id] = cleanNote;
      else delete nextNotes[item.id];
    }
  }

  saveQueueState(folder, {
    taken: nextTaken,
    ...(Object.keys(nextNotes).length ? { notes: nextNotes } : {}),
    seenInfo: [...reconciled.seenInfo],
  });

  const resolvedNote = cleanNote !== undefined ? (cleanNote || null) : (nextNotes[takenInThread[0]!.id] ?? null);
  return { threadId, refreshedIds, at: now, note: resolvedNote };
}

export interface WaitV2Options {
  folder: string;
  owner: string;
  timeoutMs?: number;
  again?: string;
  pollMs?: number;
  heartbeatMs?: number;
  settleMs?: number;
  /** How long a taken request stays in progress before returning to the queue as a retry (default WORKING_MS). */
  retryAfterMs?: number;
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
  const retryAfterMs = o.retryAfterMs ?? WORKING_MS;
  const again = o.again ?? `agent-board wait ${o.folder}`;
  const end = now() + (o.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const read = docReader(o.folder);

  const pollOnce = () => {
    const state = read();
    if (!state) return null;
    const currentNow = now();
    const putBacks = readPutBacks(o.folder);
    const allEvents = v2AgentEvents(state, o.owner, putBacks);
    const openIds = new Set(allEvents.filter((e) => isRequestEvent(e.kind)).map((e) => e.id));
    const raw = loadQueueState(o.folder, state, o.owner, currentNow);
    const reconciled = reconcileQueue(raw, openIds, currentNow, retryAfterMs);

    const untaken: V2AgentEvent[] = [];
    for (const e of allEvents) {
      if (isRequestEvent(e.kind)) {
        if (reconciled.activeTaken[e.id] !== undefined) continue;
        untaken.push(reconciled.retriedIds.has(e.id) ? { ...e, retry: true } : e);
      } else {
        if (reconciled.seenInfo.has(e.id)) continue;
        untaken.push(e);
      }
    }

    return {
      events: untaken,
      reconciled,
      inProgress: Object.keys(reconciled.activeTaken).length,
    };
  };

  const beat = () => writeHeartbeat(o.folder, { state: 'listening', pid: process.pid, at: now() });
  beat();
  let lastBeat = now();

  try {
    for (;;) {
      if (o.signal?.aborted) return { code: 130, text: 'Stopped.\n', events: [] };
      let res = pollOnce();
      if (res && res.events.length > 0) {
        if ((o.settleMs ?? 300) > 0) {
          await sleep(o.settleMs ?? 300, o.signal);
          res = pollOnce() ?? res;
        }
        const handOutAt = now();
        const nextTaken: Record<string, number> = { ...res.reconciled.activeTaken };
        const nextNotes: Record<string, string> = { ...res.reconciled.activeNotes };
        const nextSeenInfo = new Set(res.reconciled.seenInfo);
        for (const e of res.events) {
          if (isRequestEvent(e.kind)) {
            nextTaken[e.id] = handOutAt;
          } else {
            nextSeenInfo.add(e.id);
          }
        }
        saveQueueState(o.folder, {
          taken: nextTaken,
          ...(Object.keys(nextNotes).length ? { notes: nextNotes } : {}),
          seenInfo: [...nextSeenInfo],
        });
        writeHeartbeat(o.folder, { state: 'working', pid: process.pid, at: handOutAt });
        return {
          code: 0,
          text: formatV2Events(res.events, o.owner, again, o.folder, { inProgress: res.inProgress }),
          events: res.events,
        };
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
