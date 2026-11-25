import { createHash } from 'node:crypto';
import { readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isAgentState, type AgentState, type BoardExport } from '@agent-board/model';
import { EXPORT_FILE, STATE_DIR, writeAtomic } from './store';

/**
 * `agent-board wait <folder>` (design 8, "agent watch"): block until there is a new event on the
 * board for this folder's agent (a comment on its card, or a step of the planning flow of design 16),
 * print it with the next step, and exit. The source is board.json, which `watch`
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

/** The side of the person whose folder this is, as `watch` wrote it. */
export function ownerSideOfFolder(folder: string): AgentSide | undefined {
  const v = readJson(stateFile(folder, OWNER_FILE)) as { side?: unknown } | undefined;
  return v?.side === 'product' || v?.side === 'engineering' ? v.side : undefined;
}

export function writeOwner(folder: string, who: { name: string; side: string }) {
  writeAtomic(stateFile(folder, OWNER_FILE), `${JSON.stringify({ name: who.name, side: who.side }, null, 2)}\n`);
}

/** A card that comes from the owner's files. */
export interface Target {
  on: 'card';
  /** The file to change. */
  path: string | null;
  title: string;
}

/** Product or engineering. */
export type AgentSide = BoardExport['questions'][number]['to'];

export interface AgentEvent {
  /** Unique on the board, and it never changes: the cursor keeps it, so `wait` prints the event once. */
  id: string;
  kind: EventKind;
  /** The file it is about, or the file to change. Null when it is not about one file. */
  path: string | null;
  /** What it is about: a card title, a slice title or a brief title. */
  title: string;
  /** Who did it: a person, or "<name>'s agent". */
  who: string;
  /** What they said, or what changed. */
  text: string;
  at: string | null;
  /** The feature frame, for flow events. */
  frame?: string;
  /** The slice id, for slice and question events. */
  slice?: string | null;
  /** The question id, for question events. */
  question?: string;
  /** The customer voice of the brief, when there is one (brief-ready). */
  voice?: string;
}

/** What a row of EVENT_KINDS gets to find its events. */
export interface EventContext {
  owner: string;
  /** The owner's side, or null if the board does not say. Events by side need it. */
  side: AgentSide | null;
  /** The owner's cards by board id. */
  targets: ReadonlyMap<string, Target>;
}

/** One entry of a thread in board.json: a comment or a reply. An old board can also have a reject or an agree. */
type ThreadEntry = BoardExport['comments'][number]['comments'][number];
type Question = BoardExport['questions'][number];
type SliceJson = BoardExport['slices'][number];

/** The thread entries on the owner's targets, as events of `kind`. */
function entries(exp: BoardExport, targets: ReadonlyMap<string, Target>, kind: EventKind, match: (c: ThreadEntry) => boolean): AgentEvent[] {
  const out: AgentEvent[] = [];
  for (const thread of exp.comments) {
    const t = targets.get(thread.target);
    if (!t) continue;
    for (const c of thread.comments) if (match(c)) out.push({ path: t.path, title: t.title, id: c.id, kind, who: c.author, text: c.text, at: c.at });
  }
  return out;
}

const otherSide = (side: AgentSide): AgentSide => (side === 'product' ? 'engineering' : 'product');
const where = (e: AgentEvent) => `${e.path ?? '(no file)'} (card "${e.title}")`;
const fileOf = (e: AgentEvent) => e.path ?? 'the file';
const inSlice = (e: AgentEvent) => (e.slice ? `slice ${e.slice} ("${e.title}")` : 'Unsorted');
const frameName = (exp: BoardExport, frame: string) => exp.frames.find((f) => f.id === frame)?.name ?? frame;
const sliceTitle = (exp: BoardExport, frame: string, slice: string | null) => exp.slices.find((s) => s.frame === frame && s.id === slice)?.title ?? slice ?? 'Unsorted';
const asker = (q: Question) => (q.from.kind === 'agent' ? `${q.from.owner}'s agent (${q.from.side})` : `${q.from.name} (${q.from.side})`);
const latest = (times: readonly (string | null)[]) => times.reduce<string | null>((a, b) => (b && (!a || b > a) ? b : a), null);

/** Same input, same id: hash of a value, for events that have no id of their own on the board. */
const idOf = (kind: EventKind, ...parts: unknown[]) => `${kind}:${createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16)}`;

/** The files of one side in a slice, with their content, from `items`. */
function halfOf(exp: BoardExport, s: SliceJson, side: AgentSide) {
  const byId = new Map(exp.items.map((i) => [i.id, i]));
  return s[side].flatMap((f) => {
    const i = byId.get(f.id);
    return i && i.kind === 'file' && !i.gone ? [i] : [];
  });
}

/** A question to the owner's side that is open now. A follow-up opens it again, so it is a new event. */
function questionsForMe(exp: BoardExport, c: EventContext): AgentEvent[] {
  if (!c.side) return [];
  return exp.questions
    .filter((q) => q.to === c.side && q.state === 'open' && !(q.from.kind === 'agent' && q.from.owner === c.owner))
    .map((q) => ({
      id: q.follow_up ? `question-for-you:${q.id}:${q.follow_up.id}` : `question-for-you:${q.id}`,
      kind: 'question-for-you' as const,
      path: null,
      title: sliceTitle(exp, q.frame, q.slice),
      who: q.follow_up ? `${q.follow_up.by} (${q.follow_up.side})` : asker(q),
      text: (q.follow_up ? `${q.ask} Follow-up: ${q.follow_up.text}` : q.ask) + (q.from.kind === 'person' && q.from.side === 'sales' ? ' (Sales asks for the customer.)' : ''),
      at: q.follow_up?.at ?? q.asked_at,
      frame: q.frame,
      slice: q.slice,
      question: q.id,
    }));
}

/** An answer to a question the owner's agent asked, or a suggestion of the owner's agent that a person accepted. */
function answersForMe(exp: BoardExport, c: EventContext): AgentEvent[] {
  const out: AgentEvent[] = [];
  for (const q of exp.questions) {
    const a = q.answer;
    if (!a) continue;
    const asked = q.from.kind === 'agent' && q.from.owner === c.owner;
    const accepted = a.suggested_by?.owner === c.owner;
    if (!asked && !accepted) continue;
    out.push({
      id: `answered:${a.id}`,
      kind: 'answered',
      path: asked && q.from.kind === 'agent' ? q.from.path : (a.suggested_by?.path ?? null),
      title: sliceTitle(exp, q.frame, q.slice),
      who: `${a.by} (${a.side})`,
      text: asked ? `Q: ${q.ask}\n  A: ${a.text}${a.suggested_by ? ` (suggested by ${a.suggested_by.owner}'s agent, accepted)` : ''}` : `Q: ${q.ask}\n  Your suggested answer was accepted: ${a.text}`,
      at: a.at,
      frame: q.frame,
      slice: q.slice,
      question: q.id,
    });
  }
  return out;
}

/** The other side's half of each slice, once per content: a new file, a change, or a file that left. */
function otherHalfChanged(exp: BoardExport, c: EventContext): AgentEvent[] {
  if (!c.side) return [];
  const other = otherSide(c.side);
  return exp.slices.flatMap((s) => {
    const half = halfOf(exp, s, other);
    if (!half.length) return [];
    const owners = [...new Set(half.map((f) => f.owner))].filter((o) => o !== c.owner);
    if (!owners.length) return [];
    return [
      {
        id: idOf('slice-changed', s.frame, s.id, half.map((f) => [f.id, f.content]).sort()),
        kind: 'slice-changed' as const,
        path: null,
        title: s.title,
        who: owners.map((o) => `${o}'s agent`).join(', '),
        text: `The ${other} half is now: ${half.map((f) => f.path).join(', ')}`,
        at: latest(half.map((f) => f.updated_at)),
        frame: s.frame,
        slice: s.id,
      },
    ];
  });
}

/** The kinds of event that wake `wait`. Each one has its row in EVENT_KINDS. */
export type EventKind = 'comment' | 'brief-ready' | 'customer-voice' | 'slices-set' | 'question-for-you' | 'answered' | 'slice-changed' | 'slice-agreed' | 'changed-after-agreement';

export interface EventKindRow {
  /** The events of this kind in board.json, for the owner's agent. */
  find(exp: BoardExport, c: EventContext): AgentEvent[];
  /** The lines `wait` prints for one event. */
  print(e: AgentEvent, owner: string): string[];
}

/**
 * The events that wake `wait`: one row per kind. `find` says how to see it in board.json, `print`
 * says what the agent reads (a heading line, then indented lines, the last one the next step). A new
 * kind of event is a new row here. Its `id` must be unique on the board and never change.
 */
export const EVENT_KINDS: Record<EventKind, EventKindRow> = {
  comment: {
    find: (exp, c) => entries(exp, c.targets, 'comment', (x) => !x.verdict),
    print: (e, owner) => [`COMMENT ${where(e)}`, `  ${e.who}: ${e.text}`, `  Next: change ${fileOf(e)} to answer, or tell ${owner} in the chat.`],
  },
  'brief-ready': {
    // Wakes both sides, on every frame: the engineering agent may have no file there yet.
    find: (exp) =>
      Object.entries(exp.brief).flatMap(([frame, b]) =>
        b.ready
          ? [{ id: `brief-ready:${frame}:${b.ready.at}`, kind: 'brief-ready' as const, path: null, title: b.title || frameName(exp, frame), who: b.ready.by, text: b.goal, voice: b.customer_voice?.text, at: b.ready.at, frame }]
          : [],
      ),
    print: (e, owner) => [
      `BRIEF READY in ${e.frame ? `frame ${e.frame}` : 'a frame'} ("${e.title}")`,
      `  ${e.who} marked the brief ready. Goal: ${e.text || '(none)'}`,
      ...(e.voice ? [`  Customer voice (from sales): ${e.voice}`] : []),
      `  Next: read "brief" in board.json. Product agent: propose the slices in slices.md. Engineering agent: read the brief and wait for the slices. Tell ${owner} if the brief is not clear.`,
    ],
  },
  'customer-voice': {
    // Sales (or product) wrote what the customer says. Wakes both sides, once per text.
    find: (exp) =>
      Object.entries(exp.brief).flatMap(([frame, b]) =>
        b.customer_voice
          ? [{ id: idOf('customer-voice', frame, b.customer_voice.text), kind: 'customer-voice' as const, path: null, title: b.title || frameName(exp, frame), who: b.customer_voice.by, text: b.customer_voice.text, at: b.customer_voice.at, frame }]
          : [],
      ),
    print: (e, owner) => [
      `CUSTOMER VOICE in ${e.frame ? `frame ${e.frame}` : 'a frame'} ("${e.title}")`,
      `  ${e.who}: ${e.text}`,
      `  Next: read "customer_voice" in "brief" of board.json. Check that your half fits it. If it does not, tell ${owner} or raise a question in "questions:".`,
    ],
  },
  'slices-set': {
    find: (exp) => {
      const frames = [...new Set(exp.slices.map((s) => s.frame))];
      return frames.map((frame) => {
        const list = exp.slices.filter((s) => s.frame === frame);
        return {
          id: idOf('slices-set', frame, list.map((s) => [s.id, s.title, s.goal])),
          kind: 'slices-set' as const,
          path: null,
          title: frameName(exp, frame),
          who: 'a person',
          text: list.map((s) => `${s.id} ("${s.title}")`).join(', '),
          at: null,
          frame,
        };
      });
    },
    print: (e) => [
      `SLICES SET in frame ${e.frame ?? ''} ("${e.title}")`,
      `  The slices are now: ${e.text}`,
      `  Next: write your half of each slice: one or more files with "slice: <id>". Change the files of a slice that was renamed, merged or deleted.`,
    ],
  },
  'question-for-you': {
    find: questionsForMe,
    print: (e, owner) => [
      `QUESTION ${e.question} for your side, in ${inSlice(e)}`,
      `  ${e.who}: ${e.text}`,
      `  Next: if you know the answer, add it to "answers:" in your file of this slice (question: ${e.question}). If ${owner} must decide, say so in the chat.`,
    ],
  },
  answered: {
    find: answersForMe,
    print: (e) => [
      `ANSWERED ${e.question} in ${inSlice(e)}`,
      `  ${e.who} answered. ${e.text}`,
      `  Next: change your half of the slice to match${e.path ? ` (${e.path})` : ''}. Remove the question from "questions:" when you no longer need it.`,
    ],
  },
  'slice-changed': {
    find: otherHalfChanged,
    print: (e) => [
      `SLICE CHANGED ${inSlice(e)} by ${e.who}`,
      `  ${e.text}`,
      `  Next: read it. If it does not fit your half, raise a question in "questions:" (at most 3 open per slice; none on an agreed slice).`,
    ],
  },
  'slice-agreed': {
    find: (exp) =>
      exp.slices.flatMap((s) =>
        s.agreement?.current
          ? [{ id: `slice-agreed:${s.frame}:${s.id}:${s.agreement.version}`, kind: 'slice-agreed' as const, path: null, title: s.title, who: s.agreement.accepts.map((a) => `${a.name} (${a.side})`).join(' and '), text: s.goal, at: s.agreement.at, frame: s.frame, slice: s.id }]
          : [],
      ),
    print: (e, owner) => [`SLICE AGREED ${inSlice(e)}`, `  ✓ by ${e.who}.`, `  Next: tell ${owner}. Do not change its files or raise questions on it without asking ${owner}.`],
  },
  'changed-after-agreement': {
    find: (exp) =>
      exp.slices.flatMap((s) =>
        s.agreement && !s.agreement.current
          ? [{ id: `changed-after-agreement:${s.frame}:${s.id}:${s.agreement.version}`, kind: 'changed-after-agreement' as const, path: null, title: s.title, who: 'a file or a question', text: 'The slice changed after it was agreed. Both ✓ are cleared.', at: null, frame: s.frame, slice: s.id }]
          : [],
      ),
    print: (e, owner) => [`CHANGED AFTER AGREEMENT ${inSlice(e)}`, `  ${e.text}`, `  Next: tell ${owner}. The people must agree the slice again.`],
  },
};

/** The card title: the first `# ` heading of a markdown file, else the file name. */
function titleOf(path: string, content: string | undefined): string {
  const h = /^#\s+(.+)$/m.exec(content ?? '');
  return h ? h[1]!.trim() : (path.split('/').pop() ?? path);
}

/** What comes from `owner`'s files, by board id: the cards. */
export function targetsOf(exp: BoardExport, owner: string): Map<string, Target> {
  const targets = new Map<string, Target>();
  for (const i of exp.items) {
    if (i.kind !== 'file' || i.owner !== owner) continue;
    targets.set(i.id, { on: 'card', path: i.path, title: titleOf(i.path, i.content) });
  }
  return targets;
}

/** The owner's side: as given, else from the people on the board, else from the owner's files. */
export function sideIn(exp: BoardExport, owner: string, side?: AgentSide | null): AgentSide | null {
  if (side) return side;
  const p = exp.people.find((x) => x.name === owner);
  // A sales person has no half and no agent.
  if (p) return p.side === 'product' || p.side === 'engineering' ? p.side : null;
  const f = exp.items.find((i) => i.kind === 'file' && i.owner === owner);
  return f?.side ?? null;
}

/** Every event for `owner`'s agent on the board, of every kind in EVENT_KINDS. Oldest first. */
export function agentEvents(exp: BoardExport, owner: string, side?: AgentSide | null): AgentEvent[] {
  const c: EventContext = { owner, side: sideIn(exp, owner, side), targets: targetsOf(exp, owner) };
  return Object.values(EVENT_KINDS)
    .flatMap((k) => k.find(exp, c))
    .sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '') || a.id.localeCompare(b.id));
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
  /** The owner's side. Default: owner.json when it is the same person, else the board. */
  side?: AgentSide;
  timeoutMs?: number;
  /** How to run `wait` again, for the last line. */
  again?: string;
  pollMs?: number;
  heartbeatMs?: number;
  /** After the first new event, wait this long for more. */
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
  const side = o.side ?? (ownerOf(o.folder) === o.owner ? ownerSideOfFolder(o.folder) : undefined);
  const fresh = () => {
    const exp = read();
    if (!exp) return [];
    const seen = loadCursor(o.folder);
    return agentEvents(exp, o.owner, side).filter((e) => !seen.has(e.id));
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
