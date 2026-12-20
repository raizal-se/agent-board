import type { PersonSide, Side } from '../index';
import type { Person } from '../native';
import type { SectionId, V5State } from './v5';

/**
 * The v2 epic document (docs/v2-brief.md section 3, docs/plan/v2.md task T0). One Yjs document per
 * epic, `meta.schema = 2`. Every person and agent is named by the person: `by` is the person's name,
 * and `byAgent: true` means "<by>'s agent" did it.
 */

export type { PersonSide, Side, Person };

export type ComponentType = 'page' | 'diagram' | 'markdown';
export type AttachmentEncoding = 'utf8' | 'base64';
export type ThreadType = 'comment' | 'question' | 'decision';
export type ThreadState = 'unclaimed' | 'claimed' | 'agent-working' | 'change-ready' | 'resolved';
export type TaskStatus = 'drafting' | 'in-review' | 'approved';
export type PlanStatus = 'drafting' | 'in-review' | 'agreed';
export type ProvenanceKind = 'fact' | 'requirement' | 'decision' | 'inference';
/** Who a question is for: a whole side, or one person. */
export type Addressee = { side: PersonSide } | { person: string };

/** Parsed provenance tag on a Plan Contract or summary list item (U9). */
export interface ProvenanceItem {
  kind: ProvenanceKind | null;
  text: string;
  source: string | null;
}

/** Delivery period and responsible line in the Plan Contract commitment section (U8, U11). */
export interface PlanCommitment {
  /** Optional delivery period start date (e.g. `2026-01-05`). */
  start?: string;
  /** Optional delivery period end date (e.g. `2026-01-30`). */
  end?: string;
  /** Free-text delivery period or cadence notes. */
  period?: string;
  /** Free-text responsible line; no permissions attached (U11). */
  responsible?: string;
}

export interface Epic {
  id: string;
  title: string;
  /** Intention (= Problem on pre-M1 boards). */
  problem: string;
  /** Outcome (= Goal on pre-M1 boards). */
  goal: string;
  /** Scope out (= Limits on pre-M1 boards). */
  limits: string;
  /** Optional Plan Contract: Success criteria. Absent when empty and on older docs. */
  successCriteria?: string;
  /** Optional Plan Contract: Context. Absent when empty and on older docs. */
  context?: string;
  /** Optional Plan Contract: Scope in. Absent when empty and on older docs. */
  scopeIn?: string;
  /** Optional Plan Contract: Approach. Absent when empty and on older docs. */
  approach?: string;
  /** Optional Plan Contract: Uncertainty (links to question threads). Absent when empty and on older docs. */
  uncertainty?: string;
  /** Optional Plan Contract: Commitment (delivery period + responsible). Absent when empty and on older docs. */
  commitment?: PlanCommitment;
  customerVoice: { text: string; by: string; at: number } | null;
  /** Optional `## Status` of epic.md (free markdown headline). Absent when empty and on older docs. */
  status?: string;
  /** Optional `## Environments` of epic.md (free markdown, often a pipe table). Absent when empty and on older docs. */
  environments?: string;
  /**
   * Optional `## Storylines` of epic.md: how to read the map, one `- **<KEY> · <Title>**: <meaning>`
   * line per storyline box (a task joins a box with a `Storyline: <KEY> · <Title>` delivery line).
   * Absent when empty and on older docs.
   */
  storylines?: string;
}

export interface Task {
  id: string;
  /** 1.. in the epic, by `at` then `id`. Derived by `readEpic`, never stored. */
  number: number;
  title: string;
  goal: string;
  by: string;
  at: number;
  /** Component id a person chose; null = automatic. */
  cover: string | null;
  /**
   * Line colour on the task map (`#rrggbb` from `TASK_COLORS`): every arrow leaving this task uses
   * it. Picked at random the first time the map needs it, then saved so every copy shows the same
   * colour. Absent until then; `taskColorOf` falls back to a colour derived from the id.
   */
  color?: string;
  /** Set while the task is deprecated (hidden, kept). Absent on older docs and live tasks. */
  deprecated?: Deprecation | null;
}

/** Why and by whom a task was deprecated (docs/v2-brief.md "Deprecated tasks"). */
export interface Deprecation {
  by: string;
  at: number;
  reason?: string;
  /** Task ids that replace this one. */
  replacedBy?: string[];
}

export interface Link {
  id: string;
  /** `from` must be done before `to`. Both are task ids. */
  from: string;
  to: string;
  state: 'proposed' | 'confirmed';
  by: string;
  byAgent: boolean;
  at: number;
  confirmedBy: string | null;
}

export interface Component {
  id: string;
  task: string;
  type: ComponentType;
  title: string;
  /** File name inside the task folder (`NN-task-slug/<file>`). */
  file: string;
  author: string;
  byAgent: boolean;
  /** Version id of the current content. */
  head: string;
  /** When the component was made. */
  at: number;
}

export interface Version {
  id: string;
  component: string;
  text: string;
  /** `shortHash(text)`; '' text for a gone version. */
  hash: string;
  /** The component was deleted in this version. Undo brings it back. */
  gone: boolean;
  prev: string | null;
  by: string;
  byAgent: boolean;
  /** The thread whose claim made this change, if any. */
  thread: string | null;
  /** The version this one undoes. */
  undoOf: string | null;
  at: number;
  device?: string;
  sig?: string;
}

export interface Claim {
  person: string;
  device: string;
  at: number;
  sig?: string;
}

/** What a person decided in a decision thread (the green Decision box). */
export interface Decision {
  text: string;
  by: string;
  at: number;
  /** Rejected options recorded when answering a v5 question. */
  rejected?: string[];
}

export interface Thread {
  id: string;
  task: string;
  /** Pin number, 1.. per task, by `at` then `id`. Derived by `readEpic`, never stored. */
  number: number;
  component: string | null;
  /** Spot on the component as fractions (0..1) of its content box, so it holds at any zoom or size, with a name ("Email field"). */
  anchor: { x: number; y: number; label: string } | null;
  type: ThreadType;
  /** For a question: who must answer. */
  to: Addressee | null;
  state: ThreadState;
  claim: Claim | null;
  /** Set while `type` is 'decision'. */
  decision: Decision | null;
  /** Optional v5 Brief section this epic thread is attached to (null = Epic-level). */
  section?: SectionId | null;
  by: string;
  at: number;
}

export interface Message {
  id: string;
  /** Thread id, or 'epic' for the epic chat. */
  thread: string;
  by: string;
  byAgent: boolean;
  to: 'thread' | 'agent' | { person: string };
  text: string;
  at: number;
  /** Version ids this message's change card shows. */
  change: string[] | null;
  /** Set when the message is a suggested answer (sales or an agent). */
  suggestion: { accepted: { by: string; at: number; device?: string; sig?: string } | null } | null;
  proposal: Proposal | null;
  /** True for system lines written by the board (e.g. a claim released when someone is removed). */
  system?: boolean;
  /** A system line that closes every earlier open to-agent request in its thread (e.g. the task was deprecated). */
  closesRequests?: boolean;
}

export interface Proposal {
  tasks: { key: string; title: string; goal: string }[];
  /** `from` and `to` are task keys of this proposal. */
  links: { from: string; to: string }[];
  /** The person who clicked Use this. */
  usedBy: string | null;
}

export interface Summary {
  task: string;
  /**
   * One sentence for the task card on the epic map (at most `SHORT_SUMMARY_MAX` characters, on one
   * line). Absent or '' in summaries written before it existed, or when nobody wrote one yet.
   */
  short?: string;
  goal: string;
  decided: string[];
  open: string[];
  doneWhen: string[];
  size: 'S' | 'M' | 'L' | null;
  /**
   * The `## Delivery` section of summary.md, as written (trimmed): delivery status, milestone, Linear
   * issues, PRs and environments (`parseDelivery` in @agent-board/formats). Absent when empty and on
   * older docs. Not part of `hash`: a delivery update does not reset approvals.
   */
  delivery?: string;
  /** 1 for the first summary, +1 on each change. Two saves at once can share a version: compare `hash`. */
  version: number;
  /** `summaryHash(summary)`: the hash of its content (short summary, goal, decided, open, done when, size). */
  hash: string;
  by: string;
  /** True when drafted by `<by>`'s agent, false when edited by `<by>`. Absent on summaries written before T0.2. */
  byAgent?: boolean;
  at: number;
}

export interface Approval {
  task: string;
  side: Side;
  person: string;
  at: number;
  summaryVersion: number;
  /** `Summary.hash` of the summary approved. */
  summaryHash: string;
  /** Component id -> version id, at the time of the approval. */
  heads: Record<string, string>;
  device?: string;
  sig?: string;
}

export interface Lease {
  component: string;
  thread: string;
  person: string;
  at: number;
  device?: string;
  sig?: string;
}

/** Place and size of a component on its task board. `h` is omitted for auto height. */
export interface ComponentBox {
  x: number;
  y: number;
  w: number;
  h?: number;
}

/**
 * A file attached to the epic brief (`target === 'epic'`) or a task summary (`target === task.id`).
 * Stored in the board doc so every browser and CLI copy has it. Reference material: attaching or
 * removing a file does not reset task approvals.
 */
export interface Attachment {
  id: string;
  /** `'epic'` for the epic brief, or a task id for a task summary. */
  target: string;
  /** Bare file name (e.g. `tech-spec.md`). */
  name: string;
  /** MIME type (e.g. `text/markdown`, `image/png`, `application/pdf`). */
  mime: string;
  /** Decoded byte size. */
  size: number;
  /** Whether `content` is raw UTF-8 text or base64-encoded bytes. */
  encoding: AttachmentEncoding;
  /** UTF-8 text or base64 string matching `encoding`. */
  content: string;
  addedBy: string;
  byAgent: boolean;
  addedAt: number;
}

export type HistoryKind = 'summary' | 'epic' | 'approval' | 'v5';

/** Snapshot of a task summary stored in an immutable history entry. */
export interface SummaryHistorySnapshot {
  short?: string;
  goal: string;
  decided: string[];
  open: string[];
  doneWhen: string[];
  size: 'S' | 'M' | 'L' | null;
  delivery?: string;
  version: number;
  hash: string;
}

/** Snapshot of epic brief / plan fields stored in an immutable history entry. */
export interface EpicHistorySnapshot {
  title: string;
  problem: string;
  goal: string;
  limits: string;
  successCriteria?: string;
  context?: string;
  scopeIn?: string;
  approach?: string;
  uncertainty?: string;
  commitment?: PlanCommitment;
  customerVoice: Epic['customerVoice'];
  status?: string;
  environments?: string;
  storylines?: string;
}

/** Snapshot of an approval stored in an immutable history entry. */
export interface ApprovalHistorySnapshot {
  task: string;
  side: Side;
  person: string;
  at: number;
  summaryVersion: number;
  summaryHash: string;
  heads: Record<string, string>;
  device?: string;
  sig?: string;
}

export interface HistoryEntryBase {
  id: string;
  kind: HistoryKind;
  /** Task id for `'summary'`, `'epic'` for `'epic'`, `approvalKey(task, side)` for `'approval'`. */
  target: string;
  /** Previous history entry id for the same `(kind, target)`, or null. */
  prev: string | null;
  by: string;
  byAgent?: boolean;
  at: number;
}

export interface SummaryHistoryEntry extends HistoryEntryBase {
  kind: 'summary';
  summary: SummaryHistorySnapshot;
}

export interface EpicHistoryEntry extends HistoryEntryBase {
  kind: 'epic';
  epic: EpicHistorySnapshot;
}

export interface ApprovalHistoryEntry extends HistoryEntryBase {
  kind: 'approval';
  approval: ApprovalHistorySnapshot;
}

export interface V5HistoryEntry extends HistoryEntryBase {
  kind: 'v5';
  action: string;
  snapshot?: unknown;
}

/** Append-only, `prev`-linked record of an agreement change (summary, epic brief, approval, or v5). */
export type HistoryEntry = SummaryHistoryEntry | EpicHistoryEntry | ApprovalHistoryEntry | V5HistoryEntry;

/** A plain, frozen snapshot of every v2 map (`readEpic`). Lists are sorted; keyed maps are records. */
export interface EpicState {
  meta: { schema: number | null; id: string | null };
  epic: Epic | null;
  /** By number. */
  tasks: Task[];
  /** By time. */
  links: Link[];
  /** By task, then time. */
  components: Component[];
  /** Version id -> version. */
  versions: Record<string, Version>;
  /** By task, then number. */
  threads: Thread[];
  /** Oldest first, all threads and the epic chat. */
  messages: Message[];
  /** Task id -> its summary. */
  summaries: Record<string, Summary>;
  /** By task, then side. */
  approvals: Approval[];
  /** Component id -> lease. */
  leases: Record<string, Lease>;
  /** Person -> item id -> when they last opened it. */
  seen: Record<string, Record<string, number>>;
  /** Task id -> place on the task map, once a person moved it. */
  layout: Record<string, { x: number; y: number }>;
  /** Task id -> saved card width on the task map (160..480). Absent means default (200). */
  taskSizes: Record<string, number>;
  /** Component id -> place and size on its task board, once a person moved or resized it. */
  componentLayout: Record<string, ComponentBox>;
  /** Files attached to the epic brief or task summaries, oldest first. */
  attachments: Attachment[];
  /** Append-only history of summaries, epic brief fields and approvals, oldest first. */
  history: HistoryEntry[];
  /** The people on the board (members map), one per name. `agent`: one of their devices is a CLI. */
  people: (Person & { agent: boolean })[];
  /** v5 Brief, proposals, confirmations, source checks, assumptions, part agreements, and story requests. */
  v5?: V5State;
}
