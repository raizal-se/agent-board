import * as Y from 'yjs';
import { activeMembers, peopleOf } from '../people';
import type {
  Approval,
  ApprovalHistoryEntry,
  Attachment,
  Component,
  ComponentBox,
  Epic,
  EpicHistoryEntry,
  EpicState,
  HistoryEntry,
  HistoryKind,
  Lease,
  Link,
  Message,
  PlanCommitment,
  Side,
  Summary,
  SummaryHistoryEntry,
  Task,
  Thread,
  V5HistoryEntry,
  Version,
} from './types';
import type {
  Assumption,
  Brief,
  BriefProposal,
  BriefSection,
  PartAgreement,
  PartId,
  SectionConfirm,
  SectionId,
  SourceCheck,
  StoryRequest,
  V5State,
} from './v5';

const V5_SECTION_IDS: readonly SectionId[] = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11'];

/** Top-level maps of a v2 epic document. */
export const V2_MAPS = ['meta', 'epic', 'tasks', 'links', 'components', 'versions', 'threads', 'messages', 'summaries', 'approvals', 'leases', 'seen', 'layout', 'taskSizes', 'componentLayout', 'attachments', 'history'] as const;
export type V2MapName = (typeof V2_MAPS)[number];

/** Top-level Y maps added for v5. */
export const V5_MAPS = [
  'v5Brief',
  'v5Proposals',
  'v5Confirms',
  'v5Checks',
  'v5Assumptions',
  'v5Agreements',
  'v5StoryRequests',
] as const;
export type V5MapName = (typeof V5_MAPS)[number];

/** v5 Y maps that only people (never agents) may write to. */
export const V5_PEOPLE_ONLY_MAPS = [
  'v5Brief',
  'v5Confirms',
  'v5Checks',
  'v5Assumptions',
  'v5Agreements',
  'v5StoryRequests',
] as const;

/** `meta.schema` of a v2 epic document. A v1 board has no schema. */
export const V2_SCHEMA = 2;

/**
 * Keys of the keyed maps:
 * - `epic`: one key per Epic field, so two people editing different fields both keep theirs.
 * - `summaries`: task id. `leases`: component id. `layout`: task id.
 * - `approvals`: `approvalKey(task, side)`, one slot per side.
 * - `seen`: `seenKey(person, item)` -> time.
 * - every other map: the record's own id.
 *
 * Tasks, components and threads change field by field (a claim, a type, a head, a rename), so each
 * is a nested Y.Map with one key per field: two people changing different fields at once both keep
 * theirs. Their `number` is not stored; `readEpic` derives it. Every other record is written whole.
 */
export const approvalKey = (task: string, side: string) => `${task}/${side}`;
export const seenKey = (person: string, item: string) => `${person}|${item}`;
export const partAgreementKey = (part: PartId, side: 'product' | 'engineering') => `${part}/${side}`;

export const metaMap = (doc: Y.Doc) => doc.getMap<unknown>('meta');
export const epicMap = (doc: Y.Doc) => doc.getMap<unknown>('epic');
/** A task, component or thread: one key per field. */
export type RecordMap = Y.Map<unknown>;
/** What `tasks` stores: a Task without its derived `number`. */
export type TaskRecord = Omit<Task, 'number'>;
/** What `threads` stores: a Thread without its derived `number`. */
export type ThreadRecord = Omit<Thread, 'number'>;

export const tasksMap = (doc: Y.Doc) => doc.getMap<RecordMap>('tasks');
export const linksMap = (doc: Y.Doc) => doc.getMap<Link>('links');
export const componentsMap = (doc: Y.Doc) => doc.getMap<RecordMap>('components');
export const versionsMap = (doc: Y.Doc) => doc.getMap<Version>('versions');
export const threadsMap = (doc: Y.Doc) => doc.getMap<RecordMap>('threads');
export const messagesMap = (doc: Y.Doc) => doc.getMap<Message>('messages');
export const summariesMap = (doc: Y.Doc) => doc.getMap<Summary>('summaries');
export const approvalsMap = (doc: Y.Doc) => doc.getMap<Approval>('approvals');
export const leasesMap = (doc: Y.Doc) => doc.getMap<Lease>('leases');
export const seenMap = (doc: Y.Doc) => doc.getMap<number>('seen');
export const layoutMap = (doc: Y.Doc) => doc.getMap<{ x: number; y: number }>('layout');
export const taskSizesMap = (doc: Y.Doc) => doc.getMap<number>('taskSizes');
export const componentLayoutMap = (doc: Y.Doc) => doc.getMap<ComponentBox>('componentLayout');
export const attachmentsMap = (doc: Y.Doc) => doc.getMap<Attachment>('attachments');
export const historyMap = (doc: Y.Doc) => doc.getMap<HistoryEntry>('history');

export const v5BriefMap = (doc: Y.Doc) => doc.getMap<unknown>('v5Brief');
export const v5ProposalsMap = (doc: Y.Doc) => doc.getMap<BriefProposal>('v5Proposals');
export const v5ConfirmsMap = (doc: Y.Doc) => doc.getMap<SectionConfirm>('v5Confirms');
export const v5ChecksMap = (doc: Y.Doc) => doc.getMap<SourceCheck>('v5Checks');
export const v5AssumptionsMap = (doc: Y.Doc) => doc.getMap<Assumption>('v5Assumptions');
export const v5AgreementsMap = (doc: Y.Doc) => doc.getMap<PartAgreement>('v5Agreements');
export const v5StoryRequestsMap = (doc: Y.Doc) => doc.getMap<StoryRequest>('v5StoryRequests');

/** The schema of a document: 2 for a v2 epic, null for a v1 board (or one not loaded yet). */
export function schemaOf(doc: Y.Doc): number | null {
  const s = metaMap(doc).get('schema');
  return typeof s === 'number' ? s : null;
}

/** A new epic document: `meta.schema = 2`, `meta.id`, and the brief. The epic id is `meta.id`. */
export function createEpicDoc(epic: Omit<Epic, 'id'>, opts: { id?: string } = {}): Y.Doc {
  const doc = new Y.Doc();
  for (const name of V2_MAPS) doc.getMap(name);
  for (const name of V5_MAPS) doc.getMap(name);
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
    if (epic.successCriteria) e.set('successCriteria', epic.successCriteria);
    if (epic.context) e.set('context', epic.context);
    if (epic.scopeIn) e.set('scopeIn', epic.scopeIn);
    if (epic.approach) e.set('approach', epic.approach);
    if (epic.uncertainty) e.set('uncertainty', epic.uncertainty);
    const commitment = cleanCommitment(epic.commitment);
    if (commitment) e.set('commitment', commitment);
    if (epic.status) e.set('status', epic.status);
    if (epic.environments) e.set('environments', epic.environments);
    if (epic.storylines) e.set('storylines', epic.storylines);
  });
  return doc;
}

/** A record as a nested Y.Map, one key per field. */
export function recordMap(record: object): RecordMap {
  return new Y.Map<unknown>(Object.entries(record));
}

/** A plain copy of a nested record (or of a plain record written whole). */
export function recordOf<T>(v: unknown): T | undefined {
  if (v instanceof Y.Map) return v.toJSON() as T;
  return v == null ? undefined : (v as T);
}

/** A deep copy, frozen: a snapshot can never change what the document holds. */
function frozen<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v;
  const copy: Record<string, unknown> | unknown[] = Array.isArray(v) ? v.map(frozen) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, frozen(x)]));
  return Object.freeze(copy) as T;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const byAt = <T extends { at: number; id: string }>(a: T, b: T) => a.at - b.at || a.id.localeCompare(b.id);

function cleanCommitment(raw: unknown): PlanCommitment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = raw as Partial<PlanCommitment>;
  const start = str(c.start).trim();
  const end = str(c.end).trim();
  const period = str(c.period).trim();
  const responsible = str(c.responsible).trim();
  if (!start && !end && !period && !responsible) return undefined;
  return {
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    ...(period ? { period } : {}),
    ...(responsible ? { responsible } : {}),
  };
}

function readEpicFields(doc: Y.Doc): Epic | null {
  const e = epicMap(doc);
  if (!e.has('id')) return null;
  const voice = e.get('customerVoice') as Epic['customerVoice'] | undefined;
  const successCriteria = str(e.get('successCriteria')).trim();
  const context = str(e.get('context')).trim();
  const scopeIn = str(e.get('scopeIn')).trim();
  const approach = str(e.get('approach')).trim();
  const uncertainty = str(e.get('uncertainty')).trim();
  const commitment = cleanCommitment(e.get('commitment'));
  const status = str(e.get('status')).trim();
  const environments = str(e.get('environments')).trim();
  const storylines = str(e.get('storylines')).trim();
  return {
    id: str(e.get('id')),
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
    customerVoice: voice ?? null,
    ...(status ? { status } : {}),
    ...(environments ? { environments } : {}),
    ...(storylines ? { storylines } : {}),
  };
}

const records = <T>(map: { values(): IterableIterator<unknown> }): T[] => [...map.values()].map((v) => recordOf<T>(v)).filter((v): v is T => !!v);

/** The people on the board, one per name; `agent` when one of their devices is a CLI. */
function peopleWithAgents(doc: Y.Doc): EpicState['people'] {
  const cli = new Set(activeMembers(doc).filter((m) => m.kind === 'cli').map((m) => m.name));
  return peopleOf(doc).map((p) => ({ ...p, agent: cli.has(p.name) }));
}

/** Empty v5 Brief (version 0, all 11 sections blank). */
export function emptyV5Brief(): Brief {
  const sections = {} as Record<SectionId, BriefSection>;
  for (const id of V5_SECTION_IDS) {
    sections[id] = { id, text: '', meaningVersion: 0, editedBy: '', editedAt: 0 };
  }
  return { version: 0, sections, fromDraft: null };
}

/** Reads the v5 Y maps into a plain `V5State`. */
export function readV5State(doc: Y.Doc): V5State {
  const bMap = v5BriefMap(doc);
  const rawVersion = bMap.get('version');
  const version = typeof rawVersion === 'number' && Number.isFinite(rawVersion) ? rawVersion : 0;
  const rawFromDraft = bMap.get('fromDraft');
  const fromDraft = typeof rawFromDraft === 'string' ? rawFromDraft : null;
  const sections = {} as Record<SectionId, BriefSection>;
  for (const id of V5_SECTION_IDS) {
    const raw = bMap.get(id) as Partial<BriefSection> | undefined;
    sections[id] = {
      id,
      text: typeof raw?.text === 'string' ? raw.text : '',
      meaningVersion: typeof raw?.meaningVersion === 'number' ? raw.meaningVersion : 0,
      editedBy: typeof raw?.editedBy === 'string' ? raw.editedBy : '',
      editedAt: typeof raw?.editedAt === 'number' ? raw.editedAt : 0,
    };
  }
  const sectionOrder = new Map<SectionId, number>(V5_SECTION_IDS.map((id, i) => [id, i]));
  return {
    brief: { version, sections, fromDraft },
    proposals: [...v5ProposalsMap(doc).values()].sort(byAt),
    confirms: [...v5ConfirmsMap(doc).values()].sort(
      (a, b) => (sectionOrder.get(a.section) ?? 99) - (sectionOrder.get(b.section) ?? 99),
    ),
    checks: [...v5ChecksMap(doc).values()].sort((a, b) => a.at - b.at || a.attachment.localeCompare(b.attachment)),
    assumptions: [...v5AssumptionsMap(doc).values()].sort((a, b) => a.at - b.at || a.thread.localeCompare(b.thread)),
    agreements: [...v5AgreementsMap(doc).values()].sort(
      (a, b) => a.part.localeCompare(b.part) || a.side.localeCompare(b.side),
    ),
    storyRequests: [...v5StoryRequestsMap(doc).values()].sort(byAt),
  };
}

/**
 * A plain, frozen snapshot of every map. Numbers are derived: tasks 1.. in the epic and threads
 * 1.. per task, both by `at` then `id`, so every copy of the document gives the same numbers.
 */
export function readEpic(doc: Y.Doc): EpicState {
  const meta = metaMap(doc);
  const tasks: Task[] = records<TaskRecord>(tasksMap(doc))
    .sort(byAt)
    .map((t, i) => ({ ...t, number: i + 1 }));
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
  const perTask = new Map<string, number>();
  const threads: Thread[] = records<ThreadRecord>(threadsMap(doc))
    .sort((a, b) => a.task.localeCompare(b.task) || byAt(a, b))
    .map((t) => {
      const number = (perTask.get(t.task) ?? 0) + 1;
      perTask.set(t.task, number);
      return { ...t, number };
    })
    .sort((a, b) => taskOrder(a.task) - taskOrder(b.task) || a.task.localeCompare(b.task) || a.number - b.number);
  const taskSizes: Record<string, number> = {};
  for (const [k, v] of taskSizesMap(doc).entries()) {
    if (typeof v === 'number' && Number.isFinite(v)) taskSizes[k] = v;
  }
  return frozen({
    meta: { schema: typeof schema === 'number' ? schema : null, id: typeof id === 'string' ? id : null },
    epic: readEpicFields(doc),
    tasks,
    links: [...linksMap(doc).values()].sort(byAt),
    components: records<Component>(componentsMap(doc)).sort((a, b) => taskOrder(a.task) - taskOrder(b.task) || byAt(a, b)),
    versions: Object.fromEntries(versionsMap(doc).entries()),
    threads,
    messages: [...messagesMap(doc).values()].sort(byAt),
    summaries: Object.fromEntries(summariesMap(doc).entries()),
    approvals: [...approvalsMap(doc).values()].sort((a, b) => taskOrder(a.task) - taskOrder(b.task) || a.side.localeCompare(b.side)),
    leases: Object.fromEntries(leasesMap(doc).entries()),
    seen,
    layout: Object.fromEntries(layoutMap(doc).entries()),
    taskSizes,
    componentLayout: Object.fromEntries(componentLayoutMap(doc).entries()),
    attachments: [...attachmentsMap(doc).values()].sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id)),
    history: [...historyMap(doc).values()].sort(byAt),
    people: peopleWithAgents(doc),
    v5: readV5State(doc),
  });
}

/** History entries from a `readEpic` snapshot, optionally filtered by `kind` and/or `target`, oldest first. */
export function historyOf(state: EpicState, kind?: HistoryKind, target?: string): HistoryEntry[] {
  return state.history.filter((e) => (!kind || e.kind === kind) && (target === undefined || e.target === target));
}

/** Summary history entries for `task`, oldest first. */
export function summaryHistory(state: EpicState, task: string): SummaryHistoryEntry[] {
  return state.history.filter((e): e is SummaryHistoryEntry => e.kind === 'summary' && e.target === task);
}

/** Epic brief / plan history entries, oldest first. */
export function epicHistory(state: EpicState): EpicHistoryEntry[] {
  return state.history.filter((e): e is EpicHistoryEntry => e.kind === 'epic');
}

/** Approval history entries, optionally filtered by `task` and/or `side`, oldest first. */
export function approvalHistory(state: EpicState, task?: string, side?: Side): ApprovalHistoryEntry[] {
  return state.history.filter(
    (e): e is ApprovalHistoryEntry =>
      e.kind === 'approval' &&
      (task === undefined || e.approval.task === task) &&
      (side === undefined || e.approval.side === side),
  );
}

/** v5 history entries, optionally filtered by `target`, oldest first. */
export function v5History(state: EpicState, target?: string): V5HistoryEntry[] {
  return state.history.filter(
    (e): e is V5HistoryEntry => e.kind === 'v5' && (target === undefined || e.target === target),
  );
}
