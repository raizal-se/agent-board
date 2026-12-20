/**
 * v5 integration contract: Brief sections, people's records (Confirm, Checked, Assumed, Agree per part),
 * the Plan Contract's 7 parts, Story versions and For you.
 *
 * Spec: docs/plan/v5-integration-contract.md. Lane A owns the implementation in this file
 * (and the Y maps it needs in maps.ts / writes.ts / readEpic). Every other lane imports only
 * these names and must not change their signatures without the parent's say-so.
 */
import type * as Y from 'yjs';
import type { Attachment, EpicState, Thread } from './types';

// ---------- Fixed structure ----------

export type SectionId = 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7' | 's8' | 's9' | 's10' | 's11';
export type Role = 'product' | 'engineering' | 'qa';

export interface SectionDef {
  id: SectionId;
  n: number;
  title: string;
  /** Owning role. null = derived section with no status or owner (§10 Open questions, §11 Sources). */
  owner: Role | null;
}

export const BRIEF_SECTIONS: readonly SectionDef[] = [
  { id: 's1', n: 1, title: 'Summary', owner: 'product' },
  { id: 's2', n: 2, title: 'Problem and why now', owner: 'product' },
  { id: 's3', n: 3, title: "Outcome and who it's for", owner: 'product' },
  { id: 's4', n: 4, title: 'User experience and flows', owner: 'product' },
  { id: 's5', n: 5, title: 'Technical approach', owner: 'engineering' },
  { id: 's6', n: 6, title: 'Scope and exclusions', owner: 'product' },
  { id: 's7', n: 7, title: 'Success criteria (expectations)', owner: 'qa' },
  { id: 's8', n: 8, title: 'Timeline / when', owner: 'engineering' },
  { id: 's9', n: 9, title: 'Assumptions', owner: 'product' },
  { id: 's10', n: 10, title: 'Open questions', owner: null },
  { id: 's11', n: 11, title: 'Sources', owner: null },
];

export type PartId = 'intention' | 'outcome' | 'context' | 'scope' | 'approach' | 'uncertainty' | 'commitment';

export interface PartDef {
  id: PartId;
  title: string;
  cites: readonly SectionId[];
}

export const PLAN_PARTS: readonly PartDef[] = [
  { id: 'intention', title: 'Intention', cites: ['s2'] },
  { id: 'outcome', title: 'Outcome + Success criteria', cites: ['s3', 's7'] },
  { id: 'context', title: 'Context', cites: ['s1', 's4'] },
  { id: 'scope', title: 'Scope in / Scope out', cites: ['s6'] },
  { id: 'approach', title: 'Approach', cites: ['s5'] },
  { id: 'uncertainty', title: 'Uncertainty', cites: ['s9', 's10'] },
  { id: 'commitment', title: 'Commitment', cites: ['s8'] },
];

/** The only 13 status words the UI may show (rubric §5). */
export type SectionStatus = 'Draft' | 'Confirmed' | 'Changed';
export type PartStatus = 'Draft' | 'Agreed' | 'Changed';
export type PlanStatusV5 = 'Draft' | 'Agreed' | 'Changed';
export type ItemStatus = 'Blocks' | 'Assumed' | 'Answered';
export type SourceStatus = 'Checked' | 'Not checked';
export type StoryStatus = 'Up to date' | 'Out of date';

// ---------- Stored records (people only; agents never create these) ----------

export interface BriefSection {
  id: SectionId;
  text: string; // markdown body without the heading
  /** Brief version in which this text last changed in meaning. */
  meaningVersion: number;
  editedBy: string;
  editedAt: number;
}

export interface Brief {
  /** 0 = no Brief yet. Bumped on every accepted or saved change (wording or meaning). */
  version: number;
  sections: Record<SectionId, BriefSection>;
  /** Attachment id of the agent draft it was generated from, for §11. */
  fromDraft: string | null;
}

/** A section proposal from an agent draft (workshop-brief-vN.md) that differs from the current Brief. */
export interface BriefProposal {
  id: string;
  section: SectionId;
  text: string;
  kind: 'wording' | 'meaning';
  draft: string; // attachment id
  by: string; // agent's person
  at: number;
  state: 'open' | 'accepted' | 'dismissed';
}

export interface SectionConfirm {
  section: SectionId;
  person: string;
  role: Role;
  at: number;
  briefVersion: number;
  hash: string; // hash of the section text confirmed
}

export interface SourceCheck {
  attachment: string;
  person: string;
  at: number;
  hash: string; // content hash of the revision checked
}

export interface Assumption {
  thread: string;
  text: string;
  owner: string; // person name
  by: string;
  at: number;
}

export interface PartAgreement {
  part: PartId;
  side: 'product' | 'engineering';
  person: string;
  at: number;
  briefVersion: number;
  hash: string; // hash of the cited sections' text at agreement
}

export interface StoryRequest {
  id: string;
  by: string;
  at: number;
  briefVersion: number;
}

export interface V5State {
  brief: Brief;
  proposals: BriefProposal[];
  confirms: SectionConfirm[];
  checks: SourceCheck[];
  assumptions: Assumption[];
  agreements: PartAgreement[];
  storyRequests: StoryRequest[];
}

/** readEpic fills this; tests and old fixtures may omit it (treated as empty). */
export type WithV5 = EpicState & { v5?: V5State };

const todo = (name: string): never => {
  throw new Error(`v5: ${name} not implemented yet (lane A)`);
};

// ---------- Writes (lane A implements; each appends a history entry in the same transaction) ----------

/** Adopt an agent draft as the Brief when there is none yet (version 1, all owned sections Draft). */
export function adoptDraftAsBrief(doc: Y.Doc, o: { draft: string; by: string; at?: number }): boolean { return todo('adoptDraftAsBrief'); }
/** Turn a later agent draft into per-section proposals (sections equal to the current text are skipped). */
export function proposeFromDraft(doc: Y.Doc, o: { draft: string; at?: number }): BriefProposal[] { return todo('proposeFromDraft'); }
export function acceptProposal(doc: Y.Doc, o: { proposal: string; by: string; at?: number }): boolean { return todo('acceptProposal'); }
export function dismissProposal(doc: Y.Doc, o: { proposal: string; by: string; at?: number }): boolean { return todo('dismissProposal'); }
/** Owner edits a section. wordingOnly re-pins valid confirms/agreements to the new text (no status change). */
export function editSection(doc: Y.Doc, o: { section: SectionId; text: string; wordingOnly: boolean; by: string; at?: number }): boolean { return todo('editSection'); }
/** Only a person whose role owns the section. */
export function confirmSection(doc: Y.Doc, o: { section: SectionId; person: string; role: Role; at?: number }): boolean { return todo('confirmSection'); }
export function checkSource(doc: Y.Doc, o: { attachment: string; person: string; at?: number }): boolean { return todo('checkSource'); }
export function uncheckSource(doc: Y.Doc, o: { attachment: string; person: string; at?: number }): boolean { return todo('uncheckSource'); }
/** Open question thread → Assumed. Text and owner required. */
export function assumeQuestion(doc: Y.Doc, o: { thread: string; text: string; owner: string; by: string; at?: number }): boolean { return todo('assumeQuestion'); }
/** Raise a Blocks question on a section (or null = on the Epic). Uses a 'question' thread on task 'epic'. */
export function raiseQuestion(doc: Y.Doc, o: { section: SectionId | null; text: string; by: string; at?: number }): string { return todo('raiseQuestion'); }
/** Answer = existing decision flow (setThreadType 'decision'); this helper records the chosen option + rejected ones. */
export function answerQuestion(doc: Y.Doc, o: { thread: string; answer: string; rejected: string[]; by: string; at?: number }): boolean { return todo('answerQuestion'); }
/** Agree one part for one side. Refused unless canAgreePart().ok. */
export function agreePart(doc: Y.Doc, o: { part: PartId; side: 'product' | 'engineering'; person: string; at?: number }): boolean { return todo('agreePart'); }
/** Header "Agree as …": agreePart for every part this side can agree, in one transaction. */
export function agreePlan(doc: Y.Doc, o: { side: 'product' | 'engineering'; person: string; at?: number }): PartId[] { return todo('agreePlan'); }
/** Product only. The CLI turns this into an UPDATE STORY event for the requester's agent. */
export function requestStoryUpdate(doc: Y.Doc, o: { by: string; at?: number }): string { return todo('requestStoryUpdate'); }

// ---------- Reads (pure; lane A implements) ----------

export function v5State(state: WithV5): V5State { return todo('v5State'); }
export function roleOf(state: WithV5, person: string): Role | null { return todo('roleOf'); }
export function sectionStatus(state: WithV5, section: SectionId): SectionStatus | null { return todo('sectionStatus'); }
export function partStatus(state: WithV5, part: PartId): { status: PartStatus; product: PartAgreement | null; engineering: PartAgreement | null; agreedVersion: number | null } { return todo('partStatus'); }
export function planStatusV5(state: WithV5): PlanStatusV5 { return todo('planStatusV5'); }
export function canAgreePart(state: WithV5, part: PartId, side: 'product' | 'engineering'): { ok: boolean; reason: string } { return todo('canAgreePart'); }
/** Question threads on the Epic with section, status and assumption/answer. */
export function briefItems(state: WithV5): { thread: Thread; id: string; section: SectionId | null; status: ItemStatus; assumption: Assumption | null }[] { return todo('briefItems'); }
/** Epic attachments that are Workshop sources (not workshop-brief-vN.md, not story-vN.md). */
export function sources(state: WithV5): { file: Attachment; status: SourceStatus; check: SourceCheck | null }[] { return todo('sources'); }
/** story-vN.md files, newest first, with the Brief version each is based on (first line "Based on Brief vN"). */
export function stories(state: WithV5): { file: Attachment; version: number; basedOn: number }[] { return todo('stories'); }
/** Out of date when any owned section's meaningVersion > latest story's basedOn. Wording changes never. */
export function storyStatus(state: WithV5): StoryStatus | null { return todo('storyStatus'); }
export type ForYouKind = 'confirm-section' | 'agree-plan' | 'agree-part' | 'answer-question' | 'check-source' | 'review-proposal' | 'update-story';
export interface ForYouRow { kind: ForYouKind; text: string; target: { page: 'workshop' | 'brief' | 'plan' | 'story'; id?: string } }
export function forYou(state: WithV5, person: string): ForYouRow[] { return todo('forYou'); }

/** Parse an agent draft (workshop-brief-vN.md or brief.md) into section texts by "## N. Title" headings. */
export function parseBriefMarkdown(md: string): Partial<Record<SectionId, { text: string; kind?: 'wording' | 'meaning' }>> { return todo('parseBriefMarkdown'); }
/** Render the current Brief as markdown (CLI mirrors it to brief.md, read-only for agents). */
export function briefMarkdown(state: WithV5): string { return todo('briefMarkdown'); }
