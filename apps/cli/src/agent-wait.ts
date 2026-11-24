import { readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isAgentState, type AgentState, type BoardExport } from '@agent-board/model';
import { EXPORT_FILE, STATE_DIR, writeAtomic } from './store';

/**
 * `agent-board wait <folder>` (design 8, "agent watch"): block until a person answers this folder's
 * agent on the board, print what they said, and exit. The source is board.json, which `watch`
 * writes the same way on the board's host and on a joined CLI.
 *
 * Files in `.agent-board/` (the CLI writes them, agents never do):
 * - `owner.json`: whose folder this is. `watch` writes it.
 * - `wait-cursor.json`: the ids of the events `wait` printed. An event is printed once.
 * - `agent.json`: the heartbeat. `wait` writes it; `watch` reads it and shows it on the board.
 */

export const OWNER_FILE = 'owner.json';
export const CURSOR_FILE = 'wait-cursor.json';
export const AGENT_FILE = 'agent.json';
/** `wait` writes its heartbeat this often. */
export const HEARTBEAT_MS = 2000;
/** A "listening" heartbeat older than this is stale: the `wait` is gone. */
export const STALE_MS = 10_000;
/** "working" ends with the next change to a file of the folder, or after this time. */
export const WORKING_MS = 30 * 60_000;
export const DEFAULT_TIMEOUT_MS = 30 * 60_000;

const stateFile = (folder: string, name: string) => join(folder, STATE_DIR, name);

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

/** The person whose folder this is, as `watch` wrote it. */
export function ownerOf(folder: string): string | undefined {
  const v = readJson(stateFile(folder, OWNER_FILE)) as { name?: unknown } | undefined;
  return typeof v?.name === 'string' && v.name ? v.name : undefined;
}

export function writeOwner(folder: string, who: { name: string; side: string }) {
  writeAtomic(stateFile(folder, OWNER_FILE), `${JSON.stringify({ name: who.name, side: who.side }, null, 2)}\n`);
}

/** A thing on the board that comes from the owner's files: a card, or a milestone or story from a milestone file. */
export interface Target {
  on: 'card' | 'story' | 'milestone';
  /** The file to change: the card's file, or the milestone file. */
  path: string | null;
  title: string;
  /** A card only: agreed now, and not changed after that. */
  agreed?: boolean;
}

export interface AgentEvent extends Target {
  /** Unique on the board: the cursor keeps it, so `wait` prints the event once. Here, the thread entry's id. */
  id: string;
  kind: EventKind;
  who: string;
  text: string;
  at: string | null;
}

/** One entry of a thread in board.json: a comment, a reply, a reject or an agree. */
type ThreadEntry = BoardExport['comments'][number]['comments'][number];

/** The thread entries on the owner's targets, as events of `kind`. */
function entries(exp: BoardExport, targets: ReadonlyMap<string, Target>, kind: EventKind, match: (c: ThreadEntry) => boolean): AgentEvent[] {
  const out: AgentEvent[] = [];
  for (const thread of exp.comments) {
    const t = targets.get(thread.target);
    if (!t) continue;
    for (const c of thread.comments) if (match(c)) out.push({ ...t, id: c.id, kind, who: c.author, text: c.text, at: c.at });
  }
  return out;
}

const where = (e: AgentEvent) => `${e.path ?? '(no file)'} (${e.on} "${e.title}")`;
const fileOf = (e: AgentEvent) => e.path ?? 'the file';

/** The kinds of event that wake `wait`. Each one has its row in EVENT_KINDS. */
export type EventKind = 'reject' | 'comment' | 'agree';

export interface EventKindRow {
  /** The events of this kind in board.json, on the owner's targets. */
  find(exp: BoardExport, targets: ReadonlyMap<string, Target>): AgentEvent[];
  /** The lines `wait` prints for one event. */
  print(e: AgentEvent, owner: string): string[];
}

/**
 * The events that wake `wait`: one row per kind. `find` says how to see it in board.json, `print`
 * says what the agent reads (a heading line, then indented lines, the last one the next step). A new
 * kind of event is a new row here. Its `id` must be unique on the board and never change.
 */
export const EVENT_KINDS: Record<EventKind, EventKindRow> = {
  reject: {
    find: (exp, targets) => entries(exp, targets, 'reject', (c) => c.verdict === 'reject'),
    print: (e) => [`REJECTED ${where(e)}`, `  ${e.who} rejected it: ${e.text}`, `  Next: change ${fileOf(e)} to answer the reason, then save it.`],
  },
  comment: {
    find: (exp, targets) => entries(exp, targets, 'comment', (c) => !c.verdict),
    print: (e, owner) => [`COMMENT ${where(e)}`, `  ${e.who}: ${e.text}`, `  Next: change ${fileOf(e)} to answer, or tell ${owner} in the chat.`],
  },
  agree: {
    find: (exp, targets) => entries(exp, targets, 'agree', (c) => c.verdict === 'agree'),
    print: (e, owner) => {
      const state = e.on !== 'card' ? 'accepted' : e.agreed ? 'agreed' : 'accepted (it waits for the other side)';
      return [`AGREED ${where(e)}`, `  ${e.who} ${state} it${e.text ? `: ${e.text}` : '.'}`, `  Next: nothing to do. Do not change it unless ${owner} asks.`];
    },
  },
};

/** The card title: the first `# ` heading of a markdown file, else the file name. */
function titleOf(path: string, content: string | undefined): string {
  const h = /^#\s+(.+)$/m.exec(content ?? '');
  return h ? h[1]!.trim() : (path.split('/').pop() ?? path);
}

/** What comes from `owner`'s files, by board id: the cards, the milestones of their milestone files, and the stories of those. */
export function targetsOf(exp: BoardExport, owner: string): Map<string, Target> {
  const targets = new Map<string, Target>();
  for (const i of exp.items) {
    if (i.kind !== 'file' || i.owner !== owner) continue;
    targets.set(i.id, { on: 'card', path: i.path, title: titleOf(i.path, i.content), agreed: i.state === 'agreed' && !i.changed_after_agreement });
  }
  const milestones = new Map<string, string | null>();
  for (const m of exp.milestones) {
    if (!m.source_item || !targets.has(m.source_item)) continue;
    milestones.set(m.id, m.source_path);
    targets.set(m.id, { on: 'milestone', path: m.source_path, title: `Milestone ${m.number}: ${m.name}` });
  }
  for (const s of exp.stories) {
    if (!milestones.has(s.milestone)) continue;
    targets.set(s.id, { on: 'story', path: s.source?.path ?? milestones.get(s.milestone) ?? null, title: `Story ${s.number}: ${s.title}` });
  }
  return targets;
}

/** Every event for `owner`'s agent on the board, of every kind in EVENT_KINDS. Oldest first. */
export function agentEvents(exp: BoardExport, owner: string): AgentEvent[] {
  const targets = targetsOf(exp, owner);
  return Object.values(EVENT_KINDS).flatMap((k) => k.find(exp, targets)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '') || a.id.localeCompare(b.id));
}

/** The text `wait` prints: one block per event, made for an agent to read. */
export function formatEvents(events: readonly AgentEvent[], owner: string, again: string): string {
  const blocks = events.map((e) => EVENT_KINDS[e.kind].print(e, owner).join('\n'));
  const n = events.length;
  return [`${n} new ${n === 1 ? 'event' : 'events'} on the board for ${owner}'s agent.`, '', blocks.join('\n\n'), '', `When you are done, run ${again} again.`, ''].join('\n');
}

/** "30m", "90s", "2h", "500ms"; a bare number is seconds. */
export function durationOf(v: string): number {
  const m = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(v.trim());
  if (!m) throw new Error(`Bad --timeout: ${v} (use for example 30m, 90s or 2h)`);
  const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[m[2] ?? 's']!;
  return Math.round(Number(m[1]) * unit);
}

// --- cursor ---

export function loadCursor(folder: string): Set<string> {
  const v = readJson(stateFile(folder, CURSOR_FILE)) as { seen?: unknown } | undefined;
  return new Set(Array.isArray(v?.seen) ? v.seen.filter((x): x is string => typeof x === 'string') : []);
}

export function saveCursor(folder: string, seen: ReadonlySet<string>) {
  writeAtomic(stateFile(folder, CURSOR_FILE), `${JSON.stringify({ seen: [...seen] }, null, 2)}\n`);
}

// --- heartbeat ---

export interface Heartbeat {
  state: AgentState;
  pid: number;
  /** ms. The last beat (listening), or when the agent woke (working). */
  at: number;
}

export function readHeartbeat(folder: string): Heartbeat | undefined {
  const v = readJson(stateFile(folder, AGENT_FILE)) as Partial<Heartbeat> | undefined;
  if (!v || !isAgentState(v.state) || typeof v.pid !== 'number' || typeof v.at !== 'number') return undefined;
  return { state: v.state, pid: v.pid, at: v.at };
}

export function writeHeartbeat(folder: string, hb: Heartbeat) {
  writeAtomic(stateFile(folder, AGENT_FILE), `${JSON.stringify(hb)}\n`);
}

/** Remove the heartbeat if it is this process's. */
export function clearHeartbeat(folder: string, pid = process.pid) {
  if (readHeartbeat(folder)?.pid === pid) rmSync(stateFile(folder, AGENT_FILE), { force: true });
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * What the board shows for the folder's agent. Listening: a fresh beat from a live `wait`. Working:
 * `wait` woke the agent, and no file of the folder changed since (`lastChange`, ms).
 */
export function agentStateOf(hb: Heartbeat | undefined, lastChange: number, now: number, isAlive: (pid: number) => boolean = alive): AgentState | null {
  if (!hb) return null;
  if (hb.state === 'listening') return now - hb.at <= STALE_MS && isAlive(hb.pid) ? 'listening' : null;
  return now - hb.at <= WORKING_MS && lastChange <= hb.at ? 'working' : null;
}

// --- wait ---

export interface WaitOptions {
  folder: string;
  owner: string;
  timeoutMs?: number;
  /** How to run `wait` again, for the last line. */
  again?: string;
  pollMs?: number;
  heartbeatMs?: number;
  /** After the first new event, wait this long for more (a reject is a comment and a mark). */
  settleMs?: number;
  signal?: AbortSignal;
  now?: () => number;
}

export interface WaitResult {
  /** 0: events printed. 2: nothing new before the timeout. 130: stopped. */
  code: 0 | 2 | 130;
  text: string;
  events: AgentEvent[];
}

/** Read board.json when it changed since the last read. */
function exportReader(folder: string) {
  const file = stateFile(folder, EXPORT_FILE);
  let key = '';
  let last: BoardExport | undefined;
  return (): BoardExport | undefined => {
    try {
      const st = statSync(file);
      const k = `${st.mtimeMs}:${st.size}`;
      if (k === key && last) return last;
      const v = JSON.parse(readFileSync(file, 'utf8')) as BoardExport;
      key = k;
      last = v;
    } catch {
      // not there yet, or half written by another tool: try again at the next poll
    }
    return last;
  };
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), ok()), { once: true });
  });

export async function waitForEvents(o: WaitOptions): Promise<WaitResult> {
  const now = o.now ?? Date.now;
  const pollMs = o.pollMs ?? 250;
  const beatMs = o.heartbeatMs ?? HEARTBEAT_MS;
  const again = o.again ?? `agent-board wait ${o.folder}`;
  const end = now() + (o.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const read = exportReader(o.folder);
  const fresh = () => {
    const exp = read();
    if (!exp) return [];
    const seen = loadCursor(o.folder);
    return agentEvents(exp, o.owner).filter((e) => !seen.has(e.id));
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
        return { code: 0, text: formatEvents(events, o.owner, again), events };
      }
      if (now() >= end) {
        clearHeartbeat(o.folder);
        return { code: 2, text: `nothing new for ${o.owner}'s agent. Run ${again} again to keep listening.\n`, events: [] };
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
