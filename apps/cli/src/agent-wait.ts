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

export type EventKind = 'reject' | 'comment' | 'agree';

export interface AgentEvent {
  /** The id of the thread entry (a comment, a reject or an agree). */
  id: string;
  kind: EventKind;
  on: 'card' | 'story' | 'milestone';
  /** The file to change: the card's file, or the milestone file of a story. */
  path: string | null;
  title: string;
  who: string;
  text: string;
  at: string | null;
  /** A card's state after an agree: agreed, or it waits for the other side. */
  agreed?: boolean;
}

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

/** The card title: the first `# ` heading of a markdown file, else the file name. */
function titleOf(path: string, content: string | undefined): string {
  const h = /^#\s+(.+)$/m.exec(content ?? '');
  return h ? h[1]!.trim() : (path.split('/').pop() ?? path);
}

/**
 * Every thread entry that is for `owner`'s agent: on a card made from the owner's files, on a
 * milestone from the owner's milestone file, or on a story of such a milestone. Oldest first.
 */
export function agentEvents(exp: BoardExport, owner: string): AgentEvent[] {
  type Target = { on: AgentEvent['on']; path: string | null; title: string; agreed?: boolean };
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
  const events: AgentEvent[] = [];
  for (const thread of exp.comments) {
    const t = targets.get(thread.target);
    if (!t) continue;
    for (const c of thread.comments) {
      const kind: EventKind = c.verdict === 'reject' ? 'reject' : c.verdict === 'agree' ? 'agree' : 'comment';
      events.push({
        id: c.id,
        kind,
        on: t.on,
        path: t.path,
        title: t.title,
        who: c.author,
        text: c.text,
        at: c.at,
        ...(kind === 'agree' && t.on === 'card' ? { agreed: t.agreed } : {}),
      });
    }
  }
  return events.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '') || a.id.localeCompare(b.id));
}

/** The text `wait` prints: one block per event, made for an agent to read. */
export function formatEvents(events: readonly AgentEvent[], owner: string, again: string): string {
  const what = (e: AgentEvent) => (e.on === 'card' ? 'card' : e.on);
  const blocks = events.map((e) => {
    const where = `${e.path ?? '(no file)'} (${what(e)} "${e.title}")`;
    if (e.kind === 'reject') {
      return [
        `REJECTED ${where}`,
        `  ${e.who} rejected it: ${e.text}`,
        `  Next: change ${e.path ?? 'the file'} to answer the reason, then save it.`,
      ].join('\n');
    }
    if (e.kind === 'comment') {
      return [
        `COMMENT ${where}`,
        `  ${e.who}: ${e.text}`,
        `  Next: change ${e.path ?? 'the file'} to answer, or tell ${owner} in the chat.`,
      ].join('\n');
    }
    const state = e.on !== 'card' ? 'accepted' : e.agreed ? 'agreed' : 'accepted (it waits for the other side)';
    return [
      `AGREED ${where}`,
      `  ${e.who} ${state} it${e.text ? `: ${e.text}` : '.'}`,
      `  Next: nothing to do. Do not change it unless ${owner} asks.`,
    ].join('\n');
  });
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
