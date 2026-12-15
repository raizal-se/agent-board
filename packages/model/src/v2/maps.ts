import * as Y from 'yjs';
import { peopleOf } from '../people';
import type { Approval, Component, Epic, EpicState, Lease, Link, Message, Summary, Task, Thread, Version } from './types';

/** Top-level maps of a v2 epic document. */
export const V2_MAPS = ['meta', 'epic', 'tasks', 'links', 'components', 'versions', 'threads', 'messages', 'summaries', 'approvals', 'leases', 'seen', 'layout'] as const;
export type V2MapName = (typeof V2_MAPS)[number];

/** `meta.schema` of a v2 epic document. A v1 board has no schema. */
export const V2_SCHEMA = 2;

/**
 * Keys of the keyed maps:
 * - `epic`: one key per Epic field, so two people editing different fields both keep theirs.
 * - `summaries`: task id. `leases`: component id. `layout`: task id.
 * - `approvals`: `approvalKey(task, side)`, one slot per side.
 * - `seen`: `seenKey(person, item)` -> time.
 * - every other map: the record's own id.
 */
export const approvalKey = (task: string, side: string) => `${task}/${side}`;
export const seenKey = (person: string, item: string) => `${person}|${item}`;

export const metaMap = (doc: Y.Doc) => doc.getMap<unknown>('meta');
export const epicMap = (doc: Y.Doc) => doc.getMap<unknown>('epic');
export const tasksMap = (doc: Y.Doc) => doc.getMap<Task>('tasks');
export const linksMap = (doc: Y.Doc) => doc.getMap<Link>('links');
export const componentsMap = (doc: Y.Doc) => doc.getMap<Component>('components');
export const versionsMap = (doc: Y.Doc) => doc.getMap<Version>('versions');
export const threadsMap = (doc: Y.Doc) => doc.getMap<Thread>('threads');
export const messagesMap = (doc: Y.Doc) => doc.getMap<Message>('messages');
export const summariesMap = (doc: Y.Doc) => doc.getMap<Summary>('summaries');
export const approvalsMap = (doc: Y.Doc) => doc.getMap<Approval>('approvals');
export const leasesMap = (doc: Y.Doc) => doc.getMap<Lease>('leases');
export const seenMap = (doc: Y.Doc) => doc.getMap<number>('seen');
export const layoutMap = (doc: Y.Doc) => doc.getMap<{ x: number; y: number }>('layout');

/** The schema of a document: 2 for a v2 epic, null for a v1 board (or one not loaded yet). */
export function schemaOf(doc: Y.Doc): number | null {
  const s = metaMap(doc).get('schema');
  return typeof s === 'number' ? s : null;
}

/** A new epic document: `meta.schema = 2`, `meta.id`, and the brief. The epic id is `meta.id`. */
export function createEpicDoc(epic: Omit<Epic, 'id'>, opts: { id?: string } = {}): Y.Doc {
  const doc = new Y.Doc();
  for (const name of V2_MAPS) doc.getMap(name);
  const id = opts.id ?? globalThis.crypto.randomUUID();
  doc.transact(() => {
    const meta = metaMap(doc);
    meta.set('schema', V2_SCHEMA);
    meta.set('id', id);
    const e = epicMap(doc);
    e.set('id', id);
    e.set('title', epic.title);
    e.set('problem', epic.problem);
    e.set('goal', epic.goal);
    e.set('limits', epic.limits);
    e.set('customerVoice', epic.customerVoice);
  });
  return doc;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const byAt = <T extends { at: number; id: string }>(a: T, b: T) => a.at - b.at || a.id.localeCompare(b.id);

function readEpicFields(doc: Y.Doc): Epic | null {
  const e = epicMap(doc);
  if (!e.has('id')) return null;
  const voice = e.get('customerVoice') as Epic['customerVoice'] | undefined;
  return { id: str(e.get('id')), title: str(e.get('title')), problem: str(e.get('problem')), goal: str(e.get('goal')), limits: str(e.get('limits')), customerVoice: voice ?? null };
}

/** A plain snapshot of every map. Unchanged Yjs entries keep their object identity. */
export function readEpic(doc: Y.Doc): EpicState {
  const meta = metaMap(doc);
  const tasks = [...tasksMap(doc).values()].sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
  const order = new Map(tasks.map((t, i) => [t.id, i]));
  const taskOrder = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  const seen: EpicState['seen'] = {};
  for (const [key, at] of seenMap(doc).entries()) {
    const i = key.lastIndexOf('|');
    if (i < 0) continue;
    (seen[key.slice(0, i)] ??= {})[key.slice(i + 1)] = at;
  }
  const schema = meta.get('schema');
  const id = meta.get('id');
  return {
    meta: { schema: typeof schema === 'number' ? schema : null, id: typeof id === 'string' ? id : null },
    epic: readEpicFields(doc),
    tasks,
    links: [...linksMap(doc).values()].sort(byAt),
    components: [...componentsMap(doc).values()].sort((a, b) => taskOrder(a.task) - taskOrder(b.task) || byAt(a, b)),
    versions: Object.fromEntries(versionsMap(doc).entries()),
    threads: [...threadsMap(doc).values()].sort((a, b) => taskOrder(a.task) - taskOrder(b.task) || a.number - b.number || a.id.localeCompare(b.id)),
    messages: [...messagesMap(doc).values()].sort(byAt),
    summaries: Object.fromEntries(summariesMap(doc).entries()),
    approvals: [...approvalsMap(doc).values()].sort((a, b) => taskOrder(a.task) - taskOrder(b.task) || a.side.localeCompare(b.side)),
    leases: Object.fromEntries(leasesMap(doc).entries()),
    seen,
    layout: Object.fromEntries(layoutMap(doc).entries()),
    people: peopleOf(doc),
  };
}
