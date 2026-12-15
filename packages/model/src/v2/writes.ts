import type * as Y from 'yjs';
import { shortHash } from '../hash';
import {
  approvalKey,
  approvalsMap,
  componentsMap,
  epicMap,
  layoutMap,
  leasesMap,
  linksMap,
  messagesMap,
  seenKey,
  seenMap,
  summariesMap,
  tasksMap,
  threadsMap,
  versionsMap,
} from './maps';
import type {
  Addressee,
  Approval,
  Claim,
  Component,
  ComponentType,
  Decision,
  Epic,
  Lease,
  Link,
  Message,
  Proposal,
  Side,
  Summary,
  Task,
  Thread,
  ThreadState,
  ThreadType,
  Version,
} from './types';

/**
 * One function per user action. Each one is one Yjs transaction and checks no rule: the rules in
 * `./rules` (track A) decide whether an action is allowed, before the write. Records that carry a
 * signature (`device`, `sig`) are stored as given.
 *
 * Every write takes an optional `at` (default now) and, where it makes a record, an optional `id`,
 * so fixtures and tests are stable.
 */

export function newId(prefix: string): string {
  return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

const nextNumber = (numbers: Iterable<number>) => Math.max(0, ...numbers) + 1;

// --- tasks and links ---

/** A task, numbered after the last one. */
export function addTask(doc: Y.Doc, o: { title: string; goal: string; by: string; at?: number; id?: string }): string {
  const id = o.id ?? newId('task');
  doc.transact(() => {
    const tasks = tasksMap(doc);
    const number = nextNumber([...tasks.values()].map((t) => t.number));
    tasks.set(id, { id, number, title: o.title, goal: o.goal, by: o.by, at: o.at ?? Date.now(), cover: null } satisfies Task);
  });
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
    componentsMap(doc).set(id, { id, task: o.task, type: o.type, title: o.title, file: o.file, author: o.by, byAgent: o.byAgent, head: v.id, at } satisfies Component);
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
  const components = componentsMap(doc);
  const c = components.get(o.component);
  if (!c) return null;
  const v = versionRecord(o, c.head);
  doc.transact(() => {
    versionsMap(doc).set(v.id, v);
    components.set(c.id, { ...c, head: v.id });
  });
  return v.id;
}

/** A renamed (or moved) file: same component, new `file`, and a new title if given. Head and versions stay. */
export function renameComponent(doc: Y.Doc, id: string, o: { file: string; title?: string; by: string; at?: number }): boolean {
  const components = componentsMap(doc);
  const c = components.get(id);
  if (!c) return false;
  components.set(id, { ...c, file: o.file, title: o.title ?? c.title });
  return true;
}

// --- threads and messages ---

/** A thread on a spot of a component (or on the task), numbered after the last one of its task. With `text`, also its first message. */
export function addThread(
  doc: Y.Doc,
  o: {
    task: string;
    component: string | null;
    anchor: Thread['anchor'];
    type?: ThreadType;
    to?: Addressee | null;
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
    const threads = threadsMap(doc);
    const number = nextNumber([...threads.values()].filter((t) => t.task === o.task).map((t) => t.number));
    threads.set(id, {
      id,
      task: o.task,
      number,
      component: o.component,
      anchor: o.anchor,
      type: o.type ?? 'comment',
      to: o.to ?? null,
      state: 'unclaimed',
      claim: null,
      decision: null,
      by: o.by,
      at,
    } satisfies Thread);
    if (o.text !== undefined) addMessage(doc, { thread: id, by: o.by, byAgent: false, to: 'thread', text: o.text, at, id: o.messageId });
  });
  return id;
}

/** Comment, question or decision. A decision keeps what was decided; any other type clears it. */
export function setThreadType(doc: Y.Doc, id: string, type: ThreadType, decision?: Decision): boolean {
  const threads = threadsMap(doc);
  const t = threads.get(id);
  if (!t) return false;
  threads.set(id, { ...t, type, decision: type === 'decision' ? (decision ?? t.decision) : null });
  return true;
}

export function setThreadState(doc: Y.Doc, id: string, state: ThreadState): boolean {
  const threads = threadsMap(doc);
  const t = threads.get(id);
  if (!t) return false;
  threads.set(id, { ...t, state });
  return true;
}

/**
 * Pick up (a claim) or Release (null). Pick up moves an unclaimed thread to claimed; Release moves
 * a claimed thread back to unclaimed. A resolved thread keeps its state.
 */
export function setClaim(doc: Y.Doc, id: string, claim: Claim | null): boolean {
  const threads = threadsMap(doc);
  const t = threads.get(id);
  if (!t) return false;
  const state: ThreadState = t.state === 'resolved' ? 'resolved' : claim ? (t.state === 'unclaimed' ? 'claimed' : t.state) : 'unclaimed';
  threads.set(id, { ...t, claim: claim ? { ...claim } : null, state });
  return true;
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
    at?: number;
    id?: string;
  },
): string {
  const id = o.id ?? newId('m');
  messagesMap(doc).set(id, {
    id,
    thread: o.thread,
    by: o.by,
    byAgent: o.byAgent,
    to: o.to,
    text: o.text,
    at: o.at ?? Date.now(),
    change: o.change ?? null,
    suggestion: o.suggestion ? { accepted: null } : null,
    proposal: o.proposal ? { tasks: o.proposal.tasks, links: o.proposal.links, usedBy: null } : null,
  } satisfies Message);
  return id;
}

/** A person accepts a suggested answer. */
export function acceptSuggestion(doc: Y.Doc, message: string, accepted: { by: string; at?: number; device?: string; sig?: string }): boolean {
  const messages = messagesMap(doc);
  const m = messages.get(message);
  if (!m?.suggestion) return false;
  messages.set(message, { ...m, suggestion: { accepted: { ...accepted, at: accepted.at ?? Date.now() } } });
  return true;
}

/**
 * Use this: the proposal's tasks (numbered after the last task, 1..n on a new epic) and its links,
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
    for (const t of proposal.tasks) {
      const id = addTask(doc, { title: t.title, goal: t.goal, by: o.by, at, id: o.idOf?.('task', t.key) });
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

// --- summary and approvals ---

/** Writes the task summary; its version is the last one + 1. Returns the new version. */
export function setSummary(doc: Y.Doc, o: Omit<Summary, 'version' | 'at'> & { at?: number }): number {
  const summaries = summariesMap(doc);
  const version = (summaries.get(o.task)?.version ?? 0) + 1;
  summaries.set(o.task, { task: o.task, goal: o.goal, decided: o.decided, open: o.open, doneWhen: o.doneWhen, size: o.size, version, by: o.by, at: o.at ?? Date.now() } satisfies Summary);
  return version;
}

/** The current head of each live component of a task. */
export function headsOf(doc: Y.Doc, task: string): Record<string, string> {
  const heads: Record<string, string> = {};
  for (const c of componentsMap(doc).values()) if (c.task === task) heads[c.id] = c.head;
  return heads;
}

/**
 * Fills the side's approval slot. Without `summaryVersion` and `heads`, the approval is of the
 * summary and the component heads as they are now.
 */
export function approve(
  doc: Y.Doc,
  o: { task: string; side: Side; person: string; at?: number; summaryVersion?: number; heads?: Record<string, string>; device?: string; sig?: string },
): Approval {
  const a: Approval = {
    task: o.task,
    side: o.side,
    person: o.person,
    at: o.at ?? Date.now(),
    summaryVersion: o.summaryVersion ?? summariesMap(doc).get(o.task)?.version ?? 0,
    heads: o.heads ?? headsOf(doc, o.task),
  };
  if (o.device !== undefined) a.device = o.device;
  if (o.sig !== undefined) a.sig = o.sig;
  approvalsMap(doc).set(approvalKey(o.task, o.side), a);
  return a;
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
  const tasks = tasksMap(doc);
  const t = tasks.get(task);
  if (!t) return false;
  tasks.set(task, { ...t, cover: component });
  return true;
}

export function setLease(doc: Y.Doc, lease: Lease): void {
  leasesMap(doc).set(lease.component, { ...lease });
}

export function clearLease(doc: Y.Doc, component: string): void {
  leasesMap(doc).delete(component);
}

/** The person opened an item (thread, task, message): its blue dot goes away. */
export function markSeen(doc: Y.Doc, person: string, item: string, at = Date.now()): void {
  seenMap(doc).set(seenKey(person, item), at);
}

/** The customer voice of the brief; null removes it. */
export function setCustomerVoice(doc: Y.Doc, voice: Epic['customerVoice']): void {
  epicMap(doc).set('customerVoice', voice ? { ...voice } : null);
}

/** Moves a task card on the map. */
export function setTaskPlace(doc: Y.Doc, task: string, x: number, y: number): void {
  layoutMap(doc).set(task, { x: Math.round(x), y: Math.round(y) });
}
