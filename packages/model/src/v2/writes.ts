import * as Y from 'yjs';
import { shortHash } from '../hash';
import { threadsWithOpenRequests } from './rules/agent-working';
import { linkMovePlan, type LinkMovePlan } from './rules/deprecated';
import {
  approvalKey,
  approvalsMap,
  componentLayoutMap,
  componentsMap,
  epicMap,
  historyMap,
  layoutMap,
  leasesMap,
  linksMap,
  messagesMap,
  readEpic,
  recordMap,
  recordOf,
  type RecordMap,
  seenKey,
  seenMap,
  summariesMap,
  type TaskRecord,
  tasksMap,
  taskSizesMap,
  type ThreadRecord,
  threadsMap,
  versionsMap,
} from './maps';
import { isTaskColor, pickTaskColor } from './task-colors';
import type {
  Addressee,
  Approval,
  Claim,
  Component,
  ComponentBox,
  ComponentType,
  Decision,
  Deprecation,
  Epic,
  EpicHistoryEntry,
  EpicHistorySnapshot,
  HistoryEntry,
  HistoryKind,
  Lease,
  Link,
  Message,
  PlanCommitment,
  Proposal,
  Side,
  Summary,
  SummaryHistoryEntry,
  ApprovalHistoryEntry,
  Thread,
  ThreadState,
  ThreadType,
  V5HistoryEntry,
  Version,
} from './types';
import type { SectionId } from './v5';

/**
 * One function per user action. Each one is one Yjs transaction and checks no rule: the rules in
 * `./rules` (track A) decide whether an action is allowed, before the write. Records that carry a
 * signature (`device`, `sig`) are stored as given.
 *
 * Every write takes an optional `at` (default now) and, where it makes a record, an optional `id`,
 * so fixtures and tests are stable.
 *
 * A write never keeps the caller's arrays or objects: it stores copies, so changing them later
 * cannot change the document. Tasks, components and threads are nested maps (see `./maps`); a
 * write sets only the fields it changes.
 */

export function newId(prefix: string): string {
  return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

/** A deep copy of a plain JSON value. */
const copy = <T>(v: T): T => (v == null ? v : structuredClone(v));

/** The nested map of a task, component or thread, or undefined. */
const recordIn = (map: Y.Map<RecordMap>, id: string): RecordMap | undefined => {
  const r = map.get(id);
  return r instanceof Y.Map ? r : undefined;
};

/** Latest history entry id for `(kind, target)` by `at` then `id`, or null if none yet. */
export function latestHistoryId(doc: Y.Doc, kind: HistoryKind, target: string): string | null {
  let latest: HistoryEntry | null = null;
  for (const e of historyMap(doc).values()) {
    if (e.kind !== kind || e.target !== target) continue;
    if (!latest || e.at > latest.at || (e.at === latest.at && e.id.localeCompare(latest.id) > 0)) {
      latest = e;
    }
  }
  return latest?.id ?? null;
}

/** Appends a `prev`-linked v5 history entry. Call inside a `doc.transact()`. */
export function appendV5History(
  doc: Y.Doc,
  o: { target: string; action: string; by: string; byAgent?: boolean; at: number; snapshot?: unknown; historyId?: string },
): string {
  const prev = latestHistoryId(doc, 'v5', o.target);
  const id = o.historyId ?? newId('h');
  const entry: V5HistoryEntry = {
    id,
    kind: 'v5',
    target: o.target,
    prev,
    by: o.by,
    ...(o.byAgent !== undefined ? { byAgent: o.byAgent } : {}),
    at: o.at,
    action: o.action,
    ...(o.snapshot !== undefined ? { snapshot: copy(o.snapshot) } : {}),
  };
  historyMap(doc).set(id, entry);
  return id;
}

/** Target key for epic-level Plan Contract approvals in `approvalsMap`. */
export const PLAN_APPROVAL_TARGET = 'epic' as const;

function normalizeCommitment(raw: PlanCommitment | null | undefined): PlanCommitment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const start = (raw.start ?? '').trim();
  const end = (raw.end ?? '').trim();
  const period = (raw.period ?? '').trim();
  const responsible = (raw.responsible ?? '').trim();
  if (!start && !end && !period && !responsible) return undefined;
  return {
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    ...(period ? { period } : {}),
    ...(responsible ? { responsible } : {}),
  };
}

/** Formats a `PlanCommitment` as human-readable lines (for diffs and previews). */
export function formatCommitment(c: PlanCommitment | null | undefined): string {
  if (!c) return '';
  const lines: string[] = [];
  if (c.start) lines.push(`Start: ${c.start}`);
  if (c.end) lines.push(`End: ${c.end}`);
  if (c.period) lines.push(`Period: ${c.period}`);
  if (c.responsible) lines.push(`Responsible: ${c.responsible}`);
  return lines.join('\n');
}

/**
 * Hash of the Plan Contract fields only: Intention (`problem`), Outcome (`goal`), Success criteria,
 * Context, Scope in, Scope out (`limits`), Approach, Uncertainty, and Commitment.
 * Customer voice, status, environments, storylines and attachments are intentionally excluded so
 * editing them does not invalidate plan approvals (T1.3).
 */
export function planHash(
  epic: Pick<
    Epic,
    'problem' | 'goal' | 'limits' | 'successCriteria' | 'context' | 'scopeIn' | 'approach' | 'uncertainty' | 'commitment'
  >,
): string {
  const c = normalizeCommitment(epic.commitment);
  const content = [
    epic.problem ?? '',
    epic.goal ?? '',
    epic.successCriteria ?? '',
    epic.context ?? '',
    epic.scopeIn ?? '',
    epic.limits ?? '',
    epic.approach ?? '',
    epic.uncertainty ?? '',
    c?.start ?? '',
    c?.end ?? '',
    c?.period ?? '',
    c?.responsible ?? '',
  ];
  return shortHash(JSON.stringify(content));
}

/** Reads the current epic fields from `epicMap(doc)` as a plain snapshot for history. */
function currentEpicSnapshot(doc: Y.Doc): EpicHistorySnapshot {
  const e = epicMap(doc);
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const voice = e.get('customerVoice') as Epic['customerVoice'] | undefined;
  const successCriteria = str(e.get('successCriteria')).trim();
  const context = str(e.get('context')).trim();
  const scopeIn = str(e.get('scopeIn')).trim();
  const approach = str(e.get('approach')).trim();
  const uncertainty = str(e.get('uncertainty')).trim();
  const commitment = normalizeCommitment(e.get('commitment') as PlanCommitment | undefined);
  const status = str(e.get('status')).trim();
  const environments = str(e.get('environments')).trim();
  const storylines = str(e.get('storylines')).trim();
  return {
    title: str(e.get('title')),
    problem: str(e.get('problem')),
    goal: str(e.get('goal')),
    limits: str(e.get('limits')),
    ...(successCriteria ? { successCriteria } : {}),
    ...(context ? { context } : {}),
    ...(scopeIn ? { scopeIn } : {}),
    ...(approach ? { approach } : {}),
    ...(uncertainty ? { uncertainty } : {}),
    ...(commitment ? { commitment } : {}),
    customerVoice: voice ? { ...voice } : null,
    ...(status ? { status } : {}),
    ...(environments ? { environments } : {}),
    ...(storylines ? { storylines } : {}),
  };
}

// --- tasks and links ---

/** A task. Its number is derived by `readEpic` (by `at`, then id). */
export function addTask(doc: Y.Doc, o: { title: string; goal: string; by: string; at?: number; id?: string }): string {
  const id = o.id ?? newId('task');
  tasksMap(doc).set(id, recordMap({ id, title: o.title, goal: o.goal, by: o.by, at: o.at ?? Date.now(), cover: null } satisfies TaskRecord));
  return id;
}

/** A "must be done before" link. Proposed unless `state` says otherwise. */
export function addLink(
  doc: Y.Doc,
  o: { from: string; to: string; by: string; byAgent: boolean; state?: Link['state']; at?: number; id?: string },
): string {
  const id = o.id ?? newId('link');
  const state = o.state ?? 'proposed';
  linksMap(doc).set(id, { id, from: o.from, to: o.to, state, by: o.by, byAgent: o.byAgent, at: o.at ?? Date.now(), confirmedBy: state === 'confirmed' ? o.by : null } satisfies Link);
  return id;
}

export function confirmLink(doc: Y.Doc, id: string, o: { by: string }): boolean {
  const links = linksMap(doc);
  const l = links.get(id);
  if (!l) return false;
  links.set(id, { ...l, state: 'confirmed', confirmedBy: o.by });
  return true;
}

/** No: removes a proposed link. A confirmed link stays (false). `by` and `at` name the action; the link keeps no record of it. */
export function rejectLink(doc: Y.Doc, id: string, o: { by: string; at?: number }): boolean {
  void o;
  const links = linksMap(doc);
  if (links.get(id)?.state !== 'proposed') return false;
  links.delete(id);
  return true;
}

// --- components and versions ---

function versionRecord(
  o: { component: string; text: string; gone?: boolean; by: string; byAgent: boolean; thread?: string | null; undoOf?: string | null; at?: number; id?: string; device?: string; sig?: string },
  prev: string | null,
): Version {
  const text = o.gone ? '' : o.text;
  const v: Version = {
    id: o.id ?? newId('v'),
    component: o.component,
    text,
    hash: shortHash(text),
    gone: !!o.gone,
    prev,
    by: o.by,
    byAgent: o.byAgent,
    thread: o.thread ?? null,
    undoOf: o.undoOf ?? null,
    at: o.at ?? Date.now(),
  };
  if (o.device !== undefined) v.device = o.device;
  if (o.sig !== undefined) v.sig = o.sig;
  return v;
}

/** A component with its first version. Returns the component id. */
export function addComponent(
  doc: Y.Doc,
  o: {
    task: string;
    type: ComponentType;
    title: string;
    file: string;
    text: string;
    by: string;
    byAgent: boolean;
    thread?: string | null;
    at?: number;
    id?: string;
    versionId?: string;
    device?: string;
    sig?: string;
  },
): string {
  const id = o.id ?? newId('c');
  const at = o.at ?? Date.now();
  doc.transact(() => {
    const v = versionRecord({ ...o, component: id, at, id: o.versionId }, null);
    versionsMap(doc).set(v.id, v);
    componentsMap(doc).set(id, recordMap({ id, task: o.task, type: o.type, title: o.title, file: o.file, author: o.by, byAgent: o.byAgent, head: v.id, at } satisfies Component));
  });
  return id;
}

/**
 * A new version of a component: moves `head`, keeps the old head as `prev`. `gone` = the
 * component was deleted; `undoOf` = this version puts back the content from before that version.
 * Returns the version id, or null for an unknown component.
 */
export function addVersion(
  doc: Y.Doc,
  o: { component: string; text: string; gone?: boolean; by: string; byAgent: boolean; thread?: string | null; undoOf?: string | null; at?: number; id?: string; device?: string; sig?: string },
): string | null {
  const c = recordIn(componentsMap(doc), o.component);
  if (!c) return null;
  const v = versionRecord(o, c.get('head') as string);
  doc.transact(() => {
    versionsMap(doc).set(v.id, v);
    c.set('head', v.id);
  });
  return v.id;
}

/** A renamed (or moved) file: same component, new `file`, and a new title if given. Head and versions stay. */
export function renameComponent(doc: Y.Doc, id: string, o: { file: string; title?: string; by: string; at?: number }): boolean {
  const c = recordIn(componentsMap(doc), id);
  if (!c) return false;
  doc.transact(() => {
    c.set('file', o.file);
    if (o.title !== undefined) c.set('title', o.title);
  });
  return true;
}

// --- threads and messages ---

/** A thread on a spot of a component (or on the task). Its number is derived by `readEpic`. With `text`, also its first message. */
export function addThread(
  doc: Y.Doc,
  o: {
    task: string;
    component: string | null;
    anchor: Thread['anchor'];
    type?: ThreadType;
    to?: Addressee | null;
    section?: SectionId | null;
    by: string;
    text?: string;
    at?: number;
    id?: string;
    messageId?: string;
  },
): string {
  const id = o.id ?? newId('th');
  const at = o.at ?? Date.now();
  doc.transact(() => {
    threadsMap(doc).set(
      id,
      recordMap({
        id,
        task: o.task,
        component: o.component,
        anchor: copy(o.anchor),
        type: o.type ?? 'comment',
        to: copy(o.to ?? null),
        ...(o.section !== undefined ? { section: o.section } : {}),
        state: 'unclaimed',
        claim: null,
        decision: null,
        by: o.by,
        at,
      } satisfies ThreadRecord),
    );
    if (o.text !== undefined) addMessage(doc, { thread: id, by: o.by, byAgent: false, to: 'thread', text: o.text, at, id: o.messageId });
  });
  return id;
}

/** Comment, question or decision. A decision keeps what was decided; any other type clears it. */
export function setThreadType(doc: Y.Doc, id: string, type: ThreadType, decision?: Decision): boolean {
  const t = recordIn(threadsMap(doc), id);
  if (!t) return false;
  doc.transact(() => {
    t.set('type', type);
    if (type !== 'decision') t.set('decision', null);
    else if (decision) t.set('decision', copy(decision));
  });
  return true;
}

/** Who must answer: a side, a person, or nobody in particular (null). */
export function setThreadTo(doc: Y.Doc, id: string, to: Addressee | null): boolean {
  const t = recordIn(threadsMap(doc), id);
  if (!t) return false;
  t.set('to', copy(to));
  return true;
}

export function setThreadState(doc: Y.Doc, id: string, state: ThreadState): boolean {
  const t = recordIn(threadsMap(doc), id);
  if (!t) return false;
  t.set('state', state);
  return true;
}

/**
 * Pick up (a claim) or Release (null). Pick up moves an unclaimed thread to claimed; Release moves
 * a claimed thread back to unclaimed. A resolved thread keeps its state.
 */
export function setClaim(doc: Y.Doc, id: string, claim: Claim | null): boolean {
  const t = recordIn(threadsMap(doc), id);
  if (!t) return false;
  const now = t.get('state') as ThreadState;
  const state: ThreadState = now === 'resolved' ? 'resolved' : claim ? (now === 'unclaimed' ? 'claimed' : now) : 'unclaimed';
  doc.transact(() => {
    t.set('claim', copy(claim));
    if (state !== now) t.set('state', state);
  });
  return true;
}

/**
 * Release every thread currently claimed by `person` (case-insensitive) and clear any component
 * leases they hold, in one Yjs transaction. Appends a system line to each released thread so its
 * work is not left stuck. Returns the ids of the released threads.
 */
export function releaseClaimsOf(
  doc: Y.Doc,
  person: string,
  o: { by?: string; at?: number; text?: string } = {},
): string[] {
  const target = person.toLocaleLowerCase();
  const threads = threadsMap(doc);
  const leases = leasesMap(doc);
  const at = o.at ?? Date.now();
  const by = o.by ?? person;
  const text = o.text ?? `${person} was removed from the board; the thread is free`;
  const released: string[] = [];
  doc.transact(() => {
    for (const [id, raw] of threads.entries()) {
      if (!(raw instanceof Y.Map)) continue;
      const claim = raw.get('claim') as Claim | null | undefined;
      if (!claim || claim.person.toLocaleLowerCase() !== target) continue;
      setClaim(doc, id, null);
      addMessage(doc, { thread: id, by, byAgent: false, to: 'thread', text, system: true, at });
      released.push(id);
    }
    for (const [compId, lease] of [...leases.entries()]) {
      if (lease && lease.person.toLocaleLowerCase() === target) clearLease(doc, compId);
    }
  });
  return released;
}

/** A chat message in a thread or the epic chat ('epic'). `suggestion: true` = a suggested answer. */
export function addMessage(
  doc: Y.Doc,
  o: {
    thread: string;
    by: string;
    byAgent: boolean;
    to: Message['to'];
    text: string;
    change?: string[] | null;
    suggestion?: boolean;
    proposal?: Omit<Proposal, 'usedBy'> | null;
    system?: boolean;
    /** With `system`: closes every earlier open to-agent request in the thread. */
    closesRequests?: boolean;
    at?: number;
    id?: string;
  },
): string {
  const id = o.id ?? newId('m');
  const msg: Message = {
    id,
    thread: o.thread,
    by: o.by,
    byAgent: o.byAgent,
    to: copy(o.to),
    text: o.text,
    at: o.at ?? Date.now(),
    change: o.change ? [...o.change] : null,
    suggestion: o.suggestion ? { accepted: null } : null,
    proposal: o.proposal ? { tasks: copy(o.proposal.tasks), links: copy(o.proposal.links), usedBy: null } : null,
    ...(o.system ? { system: true } : {}),
    ...(o.system && o.closesRequests ? { closesRequests: true } : {}),
  };
  messagesMap(doc).set(id, msg);
  return id;
}

/** A person accepts a suggested answer. */
export function acceptSuggestion(doc: Y.Doc, message: string, accepted: { by: string; at?: number; device?: string; sig?: string }): boolean {
  const messages = messagesMap(doc);
  const m = messages.get(message);
  if (!m?.suggestion) return false;
  messages.set(message, { ...m, suggestion: { accepted: { ...copy(accepted), at: accepted.at ?? Date.now() } } });
  return true;
}

/**
 * Use this: the proposal's tasks and its links. Task i gets `at + i`, so the tasks keep the
 * proposal's order after the ones already there (1..n on a new epic). The links are
 * proposed and credited to the agent that wrote the proposal. Returns the new task ids in order.
 */
export function useProposal(
  doc: Y.Doc,
  message: string,
  o: { by: string; at?: number; /** Ids for the new records, by task key or `<from>-><to>`. */ idOf?: (kind: 'task' | 'link', key: string) => string },
): string[] {
  const messages = messagesMap(doc);
  const m = messages.get(message);
  if (!m?.proposal) return [];
  const proposal = m.proposal;
  const at = o.at ?? Date.now();
  const ids: string[] = [];
  doc.transact(() => {
    const byKey = new Map<string, string>();
    for (const [i, t] of proposal.tasks.entries()) {
      const id = addTask(doc, { title: t.title, goal: t.goal, by: o.by, at: at + i, id: o.idOf?.('task', t.key) });
      byKey.set(t.key, id);
      ids.push(id);
    }
    for (const l of proposal.links) {
      const from = byKey.get(l.from);
      const to = byKey.get(l.to);
      if (from && to) addLink(doc, { from, to, by: m.by, byAgent: m.byAgent, at, id: o.idOf?.('link', `${l.from}->${l.to}`) });
    }
    messages.set(message, { ...m, proposal: { ...proposal, usedBy: o.by } });
  });
  return ids;
}

// --- deprecated tasks ---

/** The system line posted in each thread whose open agent requests close when its task is deprecated. */
export const DEPRECATED_REQUESTS_NOTE = 'This task was deprecated. Open requests to agents are closed.';

export interface DeprecateResult {
  /** Threads whose open to-agent requests were closed with a system line. */
  closedThreads: string[];
  /** The link move that was applied (empty unless `moveLinks`). */
  links: LinkMovePlan & { added: string[] };
}

/**
 * Deprecate a task: hide it and keep its data (docs/v2-brief.md "Deprecated tasks"). In one transaction:
 * - stores `deprecated: { by, at, reason?, replacedBy? }` on the task;
 * - closes open to-agent requests in its threads with a short system line, moves agent-working
 *   threads back to claimed, and clears the leases on its components;
 * - with `moveLinks` and replacements: moves its links to them (`linkMovePlan`), as proposed links
 *   by `by`, so a person still confirms them.
 * Returns null when the task does not exist or is already deprecated. Checks no permission.
 */
export function deprecateTask(
  doc: Y.Doc,
  task: string,
  o: { by: string; at?: number; reason?: string; replacedBy?: readonly string[]; moveLinks?: boolean; idOf?: (n: number) => string },
): DeprecateResult | null {
  const t = recordIn(tasksMap(doc), task);
  if (!t || t.get('deprecated')) return null;
  const state = readEpic(doc);
  const at = o.at ?? Date.now();
  const reason = o.reason?.trim();
  const replacedBy = [...new Set(o.replacedBy ?? [])].filter((id) => id !== task && state.tasks.some((x) => x.id === id));
  const record: Deprecation = { by: o.by, at, ...(reason ? { reason } : {}), ...(replacedBy.length ? { replacedBy } : {}) };
  const open = threadsWithOpenRequests(state);
  const plan: LinkMovePlan = o.moveLinks && replacedBy.length ? linkMovePlan(state, task, replacedBy) : { remove: [], add: [], skipped: [] };
  const result: DeprecateResult = { closedThreads: [], links: { ...plan, added: [] } };
  doc.transact(() => {
    t.set('deprecated', record);
    for (const th of state.threads) {
      if (th.task !== task) continue;
      if (open.has(th.id)) {
        addMessage(doc, { thread: th.id, by: o.by, byAgent: false, to: 'thread', text: DEPRECATED_REQUESTS_NOTE, system: true, closesRequests: true, at });
        result.closedThreads.push(th.id);
      }
      if (th.state === 'agent-working') setThreadState(doc, th.id, 'claimed');
    }
    for (const c of state.components) if (c.task === task && state.leases[c.id]) clearLease(doc, c.id);
    const links = linksMap(doc);
    for (const id of plan.remove) links.delete(id);
    for (const [i, l] of plan.add.entries()) {
      result.links.added.push(addLink(doc, { from: l.from, to: l.to, by: o.by, byAgent: false, at, id: o.idOf?.(i) }));
    }
  });
  return result;
}

/** Restore a deprecated task: clears the flag. Links that were not moved show again. False when it was not deprecated. */
export function restoreTask(doc: Y.Doc, task: string, o: { by: string; at?: number }): boolean {
  void o;
  const t = recordIn(tasksMap(doc), task);
  if (!t || !t.get('deprecated')) return false;
  t.set('deprecated', null);
  return true;
}

// --- summary and approvals ---

/** Longest short summary, in characters. */
export const SHORT_SUMMARY_MAX = 140;

/**
 * A short summary as stored: one line (runs of spaces and line breaks become one space), trimmed,
 * and at most `SHORT_SUMMARY_MAX` characters (cut at a word, with an ellipsis).
 */
export function normaliseShortSummary(text: string | null | undefined): string {
  const one = (text ?? '').replace(/\s+/g, ' ').trim();
  if (one.length <= SHORT_SUMMARY_MAX) return one;
  const cut = one.slice(0, SHORT_SUMMARY_MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > SHORT_SUMMARY_MAX * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-]+$/, '')}…`;
}

/**
 * The hash of a summary's content: short summary, goal, decided, open, done when and size.
 * An empty or missing short summary is left out, so summaries written before it existed keep
 * their hash (and their approvals).
 */
export function summaryHash(s: Pick<Summary, 'goal' | 'decided' | 'open' | 'doneWhen' | 'size'> & { short?: string | null }): string {
  const content: unknown[] = [s.goal, s.decided, s.open, s.doneWhen, s.size];
  const short = normaliseShortSummary(s.short);
  if (short) content.push(short);
  return shortHash(JSON.stringify(content));
}

/**
 * Writes the task summary; its version is the last one + 1, and `hash` is `summaryHash` of it.
 * `short` is normalised (`normaliseShortSummary`) and stored only when not empty; `delivery` is
 * trimmed, stored only when not empty, and left out of `hash`.
 * Appends an immutable `prev`-linked summary history entry in the same Yjs transaction.
 * Two copies saving at once can both write the same version: `hash` tells them apart. Returns the new version.
 */
export function setSummary(
  doc: Y.Doc,
  o: Omit<Summary, 'version' | 'hash' | 'at' | 'short' | 'delivery'> & {
    short?: string | null;
    delivery?: string | null;
    at?: number;
    historyId?: string;
  },
): number {
  const summaries = summariesMap(doc);
  const version = (summaries.get(o.task)?.version ?? 0) + 1;
  const short = normaliseShortSummary(o.short);
  const delivery = (o.delivery ?? '').trim();
  const at = o.at ?? Date.now();
  const content = { goal: o.goal, decided: [...o.decided], open: [...o.open], doneWhen: [...o.doneWhen], size: o.size };
  const hash = summaryHash({ ...content, short });
  const record: Summary = {
    task: o.task,
    ...(short ? { short } : {}),
    ...content,
    ...(delivery ? { delivery } : {}),
    version,
    hash,
    by: o.by,
    ...(o.byAgent !== undefined ? { byAgent: o.byAgent } : {}),
    at,
  };
  doc.transact(() => {
    const prev = latestHistoryId(doc, 'summary', o.task);
    const id = o.historyId ?? newId('h');
    const entry: SummaryHistoryEntry = {
      id,
      kind: 'summary',
      target: o.task,
      prev,
      by: o.by,
      ...(o.byAgent !== undefined ? { byAgent: o.byAgent } : {}),
      at,
      summary: {
        ...(short ? { short } : {}),
        goal: content.goal,
        decided: [...content.decided],
        open: [...content.open],
        doneWhen: [...content.doneWhen],
        size: content.size,
        ...(delivery ? { delivery } : {}),
        version,
        hash,
      },
    };
    summaries.set(o.task, record);
    historyMap(doc).set(id, entry);
  });
  return version;
}

/** The current head of each live component of a task. */
export function headsOf(doc: Y.Doc, task: string): Record<string, string> {
  const heads: Record<string, string> = {};
  for (const v of componentsMap(doc).values()) {
    const c = recordOf<Component>(v);
    if (c?.task === task) heads[c.id] = c.head;
  }
  return heads;
}

/**
 * Fills the side's approval slot and appends an immutable `prev`-linked approval history entry
 * in the same Yjs transaction. Without `summaryVersion`, `summaryHash` and `heads`, the approval
 * is of the summary and the component heads as they are now ('' and 0 when there is no summary).
 */
export function approve(
  doc: Y.Doc,
  o: {
    task: string;
    side: Side;
    person: string;
    at?: number;
    summaryVersion?: number;
    summaryHash?: string;
    heads?: Record<string, string>;
    device?: string;
    sig?: string;
    historyId?: string;
  },
): Approval {
  const isPlan = o.task === PLAN_APPROVAL_TARGET;
  const summary = isPlan ? undefined : summariesMap(doc).get(o.task);
  let defaultVersion = summary?.version ?? 0;
  let defaultHash = summary?.hash ?? '';
  if (isPlan) {
    let epicEdits = 0;
    for (const e of historyMap(doc).values()) {
      if (e.kind === 'epic') epicEdits++;
    }
    defaultVersion = Math.max(1, epicEdits);
    defaultHash = epicMap(doc).has('id') ? planHash(currentEpicSnapshot(doc)) : '';
  }
  const a: Approval = {
    task: o.task,
    side: o.side,
    person: o.person,
    at: o.at ?? Date.now(),
    summaryVersion: o.summaryVersion ?? defaultVersion,
    summaryHash: o.summaryHash ?? defaultHash,
    heads: o.heads ? { ...o.heads } : isPlan ? {} : headsOf(doc, o.task),
  };
  if (o.device !== undefined) a.device = o.device;
  if (o.sig !== undefined) a.sig = o.sig;
  const target = approvalKey(o.task, o.side);
  doc.transact(() => {
    const prev = latestHistoryId(doc, 'approval', target);
    const id = o.historyId ?? newId('h');
    const entry: ApprovalHistoryEntry = {
      id,
      kind: 'approval',
      target,
      prev,
      by: o.person,
      byAgent: false,
      at: a.at,
      approval: { ...a, heads: { ...a.heads } },
    };
    approvalsMap(doc).set(target, a);
    historyMap(doc).set(id, entry);
  });
  return { ...a, heads: { ...a.heads } };
}

/**
 * Fills the side's Plan Contract approval slot (`task: 'epic'`), pinned to the current `planHash`,
 * and appends an immutable approval history entry in the same Yjs transaction.
 */
export function approvePlan(
  doc: Y.Doc,
  o: {
    side: Side;
    person: string;
    at?: number;
    device?: string;
    sig?: string;
    historyId?: string;
  },
): Approval {
  return approve(doc, { ...o, task: PLAN_APPROVAL_TARGET });
}

export function clearApprovals(doc: Y.Doc, task: string): void {
  const approvals = approvalsMap(doc);
  doc.transact(() => {
    for (const [key, a] of [...approvals.entries()]) if (a.task === task) approvals.delete(key);
  });
}

// --- the rest ---

/** Set as cover; null = automatic. */
export function setCover(doc: Y.Doc, task: string, component: string | null): boolean {
  const t = recordIn(tasksMap(doc), task);
  if (!t) return false;
  t.set('cover', component);
  return true;
}

export function setLease(doc: Y.Doc, lease: Lease): void {
  leasesMap(doc).set(lease.component, copy(lease));
}

export function clearLease(doc: Y.Doc, component: string): void {
  leasesMap(doc).delete(component);
}

/** The person opened an item (thread, task, message): its blue dot goes away. */
export function markSeen(doc: Y.Doc, person: string, item: string, at = Date.now()): void {
  seenMap(doc).set(seenKey(person, item), at);
}

export interface SetEpicOptions {
  title?: string;
  problem?: string;
  goal?: string;
  limits?: string;
  successCriteria?: string | null;
  context?: string | null;
  scopeIn?: string | null;
  approach?: string | null;
  uncertainty?: string | null;
  commitment?: PlanCommitment | null;
  status?: string | null;
  environments?: string | null;
  storylines?: string | null;
  by: string;
  byAgent?: boolean;
  at?: number;
  historyId?: string;
}

/**
 * Updates one or more epic brief / plan fields and appends an immutable `prev`-linked epic
 * history entry in the same Yjs transaction. Returns the new history entry id.
 */
export function setEpic(doc: Y.Doc, o: SetEpicOptions): string {
  const at = o.at ?? Date.now();
  const id = o.historyId ?? newId('h');
  doc.transact(() => {
    const e = epicMap(doc);
    if (o.title !== undefined) e.set('title', o.title);
    if (o.problem !== undefined) e.set('problem', o.problem);
    if (o.goal !== undefined) e.set('goal', o.goal);
    if (o.limits !== undefined) e.set('limits', o.limits);
    if (o.successCriteria !== undefined) e.set('successCriteria', (o.successCriteria ?? '').trim());
    if (o.context !== undefined) e.set('context', (o.context ?? '').trim());
    if (o.scopeIn !== undefined) e.set('scopeIn', (o.scopeIn ?? '').trim());
    if (o.approach !== undefined) e.set('approach', (o.approach ?? '').trim());
    if (o.uncertainty !== undefined) e.set('uncertainty', (o.uncertainty ?? '').trim());
    if (o.commitment !== undefined) {
      const cleaned = normalizeCommitment(o.commitment);
      if (cleaned) e.set('commitment', cleaned);
      else e.delete('commitment');
    }
    if (o.status !== undefined) e.set('status', (o.status ?? '').trim());
    if (o.environments !== undefined) e.set('environments', (o.environments ?? '').trim());
    if (o.storylines !== undefined) e.set('storylines', (o.storylines ?? '').trim());
    const prev = latestHistoryId(doc, 'epic', 'epic');
    const entry: EpicHistoryEntry = {
      id,
      kind: 'epic',
      target: 'epic',
      prev,
      by: o.by,
      ...(o.byAgent !== undefined ? { byAgent: o.byAgent } : {}),
      at,
      epic: currentEpicSnapshot(doc),
    };
    historyMap(doc).set(id, entry);
  });
  return id;
}

/** The customer voice of the brief; null removes it. Appends an epic history entry in the same transaction. */
export function setCustomerVoice(
  doc: Y.Doc,
  voice: Epic['customerVoice'],
  o: { by?: string; byAgent?: boolean; at?: number; historyId?: string } = {},
): void {
  const at = voice ? voice.at : (o.at ?? Date.now());
  const by = voice ? voice.by : (o.by ?? '');
  const byAgent = o.byAgent ?? false;
  doc.transact(() => {
    epicMap(doc).set('customerVoice', voice ? { ...voice } : null);
    const prev = latestHistoryId(doc, 'epic', 'epic');
    const id = o.historyId ?? newId('h');
    const entry: EpicHistoryEntry = {
      id,
      kind: 'epic',
      target: 'epic',
      prev,
      by,
      byAgent,
      at,
      epic: currentEpicSnapshot(doc),
    };
    historyMap(doc).set(id, entry);
  });
}

/** Saves a task's line colour on the map (`TASK_COLORS`). Unknown task or colour: false. */
export function setTaskColor(doc: Y.Doc, task: string, color: string): boolean {
  const t = recordIn(tasksMap(doc), task);
  if (!t || !isTaskColor(color)) return false;
  t.set('color', color.toUpperCase());
  return true;
}

/**
 * Gives every task without a saved line colour a random one (`pickTaskColor`), in one Yjs
 * transaction, avoiding colours other tasks already use. Tasks that have a colour keep it, so a
 * second call writes nothing. Returns task id -> the colour it got.
 */
export function assignTaskColors(doc: Y.Doc, random: () => number = Math.random): Record<string, string> {
  const tasks = tasksMap(doc);
  const missing: { id: string; at: number }[] = [];
  const used: string[] = [];
  for (const [id, raw] of tasks.entries()) {
    if (!(raw instanceof Y.Map)) continue;
    const color = raw.get('color');
    if (isTaskColor(color)) used.push(color);
    else missing.push({ id, at: Number(raw.get('at')) || 0 });
  }
  const assigned: Record<string, string> = {};
  if (missing.length === 0) return assigned;
  missing.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  doc.transact(() => {
    for (const { id } of missing) {
      const color = pickTaskColor(used, random);
      used.push(color);
      (tasks.get(id) as RecordMap).set('color', color);
      assigned[id] = color;
    }
  });
  return assigned;
}

/** Moves a task card on the map. */
export function setTaskPlace(doc: Y.Doc, task: string, x: number, y: number): void {
  layoutMap(doc).set(task, { x: Math.round(x), y: Math.round(y) });
}

/** Moves several task cards on the map in one Yjs transaction. A `null` entry clears a task's saved place. */
export function setTaskPlaces(doc: Y.Doc, places: Record<string, { x: number; y: number } | null>): void {
  const layout = layoutMap(doc);
  doc.transact(() => {
    for (const [task, place] of Object.entries(places)) {
      if (place === null) layout.delete(task);
      else layout.set(task, { x: Math.round(place.x), y: Math.round(place.y) });
    }
  });
}

/** Minimum, maximum and default width of a task card on the epic map, in map pixels. */
export const TASK_CARD_MIN_W = 160;
export const TASK_CARD_MAX_W = 480;
export const TASK_CARD_DEFAULT_W = 200;

/** Rounds and clamps a task card width into `TASK_CARD_MIN_W..TASK_CARD_MAX_W`. */
export function clampTaskCardWidth(width: number): number {
  if (!Number.isFinite(width)) return TASK_CARD_DEFAULT_W;
  return Math.min(TASK_CARD_MAX_W, Math.max(TASK_CARD_MIN_W, Math.round(width)));
}

/**
 * Saves a task card's width on the map in one Yjs transaction, clamped to
 * `TASK_CARD_MIN_W..TASK_CARD_MAX_W`. `null` clears the saved width (back to default).
 */
export function setTaskSize(doc: Y.Doc, task: string, width: number | null): void {
  const sizes = taskSizesMap(doc);
  doc.transact(() => {
    if (width === null) {
      sizes.delete(task);
      return;
    }
    sizes.set(task, clampTaskCardWidth(width));
  });
}

/**
 * Saves a task card's width and any moved card places in one Yjs transaction.
 * `width: null` clears the saved width; a `null` place entry clears that task's saved place.
 */
export function setTaskSizeAndPlaces(
  doc: Y.Doc,
  task: string,
  width: number | null,
  places: Record<string, { x: number; y: number } | null>,
): void {
  doc.transact(() => {
    setTaskSize(doc, task, width);
    if (Object.keys(places).length > 0) setTaskPlaces(doc, places);
  });
}

/** Moves or resizes a component on its task board in one Yjs transaction. Rounds values; `null` clears the saved box. */
export function setComponentBox(doc: Y.Doc, id: string, box: ComponentBox | null): void {
  const layout = componentLayoutMap(doc);
  doc.transact(() => {
    if (box === null) {
      layout.delete(id);
      return;
    }
    const next: ComponentBox = {
      x: Math.round(box.x),
      y: Math.round(box.y),
      w: Math.round(box.w),
    };
    if (typeof box.h === 'number' && Number.isFinite(box.h)) {
      next.h = Math.round(box.h);
    }
    layout.set(id, next);
  });
}
