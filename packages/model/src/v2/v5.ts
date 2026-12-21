/**
 * v5 integration contract: Brief sections, people's records (Confirm, Checked, Assumed, Agree per part),
 * the Plan Contract's 7 parts, Story versions and For you.
 *
 * Spec: docs/plan/v5-integration-contract.md. Lane A owns the implementation in this file
 * (and the Y maps it needs in maps.ts / writes.ts / readEpic). Every other lane imports only
 * these names and must not change their signatures without the parent's say-so.
 */
import * as Y from 'yjs';
import { shortHash } from '../hash';
import {
  attachmentsMap,
  emptyV5Brief,
  partAgreementKey,
  readEpic,
  readV5State,
  threadsMap,
  v5AgreementsMap,
  v5AssumptionsMap,
  v5BriefMap,
  v5ChecksMap,
  v5ConfirmsMap,
  v5ProposalsMap,
  v5StoryRequestsMap,
} from './maps';
import type { Attachment, EpicState, PersonSide, Thread } from './types';
import { addThread, appendV5History, newId, setThreadType } from './writes';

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
  /** The confirmer's own side (any side may confirm any owned section; it need not be the owner). */
  role: PersonSide;
  at: number;
  briefVersion: number;
  hash: string; // hash of the section text confirmed
  device?: string;
  sig?: string;
}

export interface SourceCheck {
  attachment: string;
  person: string;
  at: number;
  hash: string; // content hash of the revision checked
  device?: string;
  sig?: string;
}

export interface Assumption {
  thread: string;
  text: string;
  owner: string; // person name
  by: string;
  at: number;
  device?: string;
  sig?: string;
}

export interface PartAgreement {
  part: PartId;
  side: 'product' | 'engineering';
  person: string;
  at: number;
  briefVersion: number;
  hash: string; // hash of the cited sections' text at agreement
  device?: string;
  sig?: string;
}

export interface StoryRequest {
  id: string;
  by: string;
  at: number;
  briefVersion: number;
  device?: string;
  sig?: string;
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

// ---------- Internal & additive helpers ----------

const SECTION_BY_ID = new Map<SectionId, SectionDef>(BRIEF_SECTIONS.map((s) => [s.id, s]));
const SECTION_BY_NUM = new Map<number, SectionDef>(BRIEF_SECTIONS.map((s) => [s.n, s]));
const SECTION_BY_TITLE = new Map<string, SectionDef>(BRIEF_SECTIONS.map((s) => [s.title.toLowerCase(), s]));
const PART_BY_ID = new Map<PartId, PartDef>(PLAN_PARTS.map((p) => [p.id, p]));

const WORKSHOP_DRAFT_RE = /^workshop-brief-v([1-9]\d{0,7})\.md$/i;
const STORY_FILE_RE = /^story-v([1-9]\d{0,7})\.md$/i;
const CHANGE_MARKER_RE = /^<!--\s*change:\s*(wording|meaning)\s*-->$/i;
const BASED_ON_RE = /^Based\s+on\s+Brief\s+v(\d+)/i;

export function isWorkshopDraftName(name: string): boolean {
  return WORKSHOP_DRAFT_RE.test(name);
}

export function isStoryFileName(name: string): boolean {
  return STORY_FILE_RE.test(name);
}

/** Next available `story-vN.md` filename on the epic. */
export function nextStoryName(state: Pick<EpicState, 'attachments'>): string {
  const existing = state.attachments.filter((a) => a.target === 'epic');
  let max = 0;
  const names = new Set<string>();
  for (const a of existing) {
    names.add(a.name.toLowerCase());
    const m = STORY_FILE_RE.exec(a.name);
    if (m) max = Math.max(max, Number(m[1]));
  }
  let v = max + 1;
  while (names.has(`story-v${v}.md`)) v++;
  return `story-v${v}.md`;
}

/** Content hash for a single Brief section's text. */
export function sectionHash(text: string): string {
  return shortHash(text);
}

/** Content hash for a Plan Contract part's owned cited sections. */
export function partHash(brief: Brief, part: PartId): string {
  const def = PART_BY_ID.get(part);
  if (!def) return shortHash('');
  const ownedTexts = def.cites
    .filter((id) => SECTION_BY_ID.get(id)?.owner !== null)
    .map((id) => brief.sections[id]?.text ?? '');
  return shortHash(JSON.stringify(ownedTexts));
}

function emptyV5State(): V5State {
  return {
    brief: emptyV5Brief(),
    proposals: [],
    confirms: [],
    checks: [],
    assumptions: [],
    agreements: [],
    storyRequests: [],
  };
}

function samePerson(a: string, b: string): boolean {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

function ownerAllowed(state: WithV5, person: string, owner: Role): boolean {
  if (state.people.length === 0) return true;
  return roleOf(state, person) === owner;
}

/** Anyone on the board (any side). With no people yet (tests, a fresh doc), anyone. */
function onBoard(state: WithV5, person: string): boolean {
  if (state.people.length === 0) return true;
  return sideOf(state, person) !== null;
}

function blockingItemsForPart(state: WithV5, part: PartId) {
  const def = PART_BY_ID.get(part);
  if (!def) return [];
  const items = briefItems(state).filter((it) => it.status === 'Blocks');
  if (part === 'uncertainty') return items;
  return items.filter((it) => it.section !== null && def.cites.includes(it.section));
}

/**
 * Applies a section text update inside an active `doc.transact()`.
 * When `wordingOnly` is true, `meaningVersion` stays unchanged and valid confirms / part agreements
 * are re-pinned to the new hashes so statuses stay Confirmed / Agreed.
 */
function applySectionUpdate(
  doc: Y.Doc,
  o: { section: SectionId; text: string; wordingOnly: boolean; by: string; at: number },
): Brief {
  const prevBrief = readV5State(doc).brief;
  const prevSec = prevBrief.sections[o.section];
  const oldSecHash = sectionHash(prevSec.text);
  const newSecHash = sectionHash(o.text);

  const oldPartHashes = new Map<PartId, string>();
  if (o.wordingOnly) {
    for (const p of PLAN_PARTS) {
      if (p.cites.includes(o.section)) {
        oldPartHashes.set(p.id, partHash(prevBrief, p.id));
      }
    }
  }

  const newVersion = prevBrief.version + 1;
  const nextSec: BriefSection = {
    id: o.section,
    text: o.text,
    meaningVersion: o.wordingOnly ? prevSec.meaningVersion : newVersion,
    editedBy: o.by,
    editedAt: o.at,
  };

  const bMap = v5BriefMap(doc);
  bMap.set('version', newVersion);
  bMap.set(o.section, nextSec);

  const nextBrief = readV5State(doc).brief;

  if (o.wordingOnly) {
    const cMap = v5ConfirmsMap(doc);
    const prevConfirm = cMap.get(o.section);
    if (prevConfirm && prevConfirm.hash === oldSecHash) {
      cMap.set(o.section, { ...prevConfirm, hash: newSecHash });
    }

    const aMap = v5AgreementsMap(doc);
    for (const [partId, oldHash] of oldPartHashes.entries()) {
      const newHash = partHash(nextBrief, partId);
      for (const side of ['product', 'engineering'] as const) {
        const key = partAgreementKey(partId, side);
        const prevAgr = aMap.get(key);
        if (prevAgr && prevAgr.hash === oldHash) {
          aMap.set(key, { ...prevAgr, hash: newHash });
        }
      }
    }
  }

  return nextBrief;
}

// ---------- Writes (lane A implements; each appends a history entry in the same transaction) ----------

/** Adopt an agent draft as the Brief when there is none yet (version 1, all owned sections Draft). */
export function adoptDraftAsBrief(doc: Y.Doc, o: { draft: string; by: string; at?: number }): boolean {
  const prev = readV5State(doc).brief;
  if (prev.version > 0) return false;
  const att = attachmentsMap(doc).get(o.draft);
  if (!att || att.encoding !== 'utf8') return false;
  const parsed = parseBriefMarkdown(att.content);
  const at = o.at ?? Date.now();
  doc.transact(() => {
    const bMap = v5BriefMap(doc);
    bMap.set('version', 1);
    bMap.set('fromDraft', att.id);
    for (const def of BRIEF_SECTIONS) {
      const sec: BriefSection = {
        id: def.id,
        text: parsed[def.id]?.text ?? '',
        meaningVersion: 1,
        editedBy: o.by,
        editedAt: at,
      };
      bMap.set(def.id, sec);
    }
    const brief = readV5State(doc).brief;
    appendV5History(doc, {
      target: 'brief',
      action: 'adopt-draft',
      by: o.by,
      byAgent: false,
      at,
      snapshot: { draft: att.id, brief },
    });
  });
  return true;
}

/** Turn a later agent draft into per-section proposals (sections equal to the current text are skipped). */
export function proposeFromDraft(doc: Y.Doc, o: { draft: string; at?: number }): BriefProposal[] {
  const v5 = readV5State(doc);
  if (v5.brief.version === 0) return [];
  const att = attachmentsMap(doc).get(o.draft);
  if (!att || att.encoding !== 'utf8') return [];
  const parsed = parseBriefMarkdown(att.content);
  const at = o.at ?? Date.now();

  const existingForDraft = new Set<SectionId>(
    v5.proposals.filter((p) => p.draft === o.draft).map((p) => p.section),
  );

  const created: BriefProposal[] = [];
  for (const def of BRIEF_SECTIONS) {
    if (def.owner === null) continue;
    if (existingForDraft.has(def.id)) continue;
    const entry = parsed[def.id];
    if (!entry) continue;
    const currentText = v5.brief.sections[def.id]?.text ?? '';
    if (entry.text === currentText) continue;
    created.push({
      id: newId('prop'),
      section: def.id,
      text: entry.text,
      kind: entry.kind ?? 'meaning',
      draft: o.draft,
      by: att.addedBy,
      at,
      state: 'open',
    });
  }

  if (created.length === 0) return [];

  doc.transact(() => {
    const pMap = v5ProposalsMap(doc);
    for (const prop of created) {
      pMap.set(prop.id, prop);
    }
    appendV5History(doc, {
      target: 'proposals',
      action: 'propose-from-draft',
      by: att.addedBy,
      byAgent: att.byAgent,
      at,
      snapshot: { draft: o.draft, proposals: created.map((p) => ({ id: p.id, section: p.section, kind: p.kind })) },
    });
  });

  return created;
}

export function acceptProposal(
  doc: Y.Doc,
  o: { proposal: string; by: string; at?: number; kind?: 'wording' | 'meaning' },
): boolean {
  const pMap = v5ProposalsMap(doc);
  const prop = pMap.get(o.proposal);
  if (!prop || prop.state !== 'open') return false;
  const def = SECTION_BY_ID.get(prop.section);
  if (!def || def.owner === null) return false;
  const state = readEpic(doc);
  // Anyone on the board may accept a proposal on any section (not only the owning side).
  if (!onBoard(state, o.by)) return false;

  const at = o.at ?? Date.now();
  const kind = o.kind ?? prop.kind;
  const wordingOnly = kind === 'wording';

  doc.transact(() => {
    const prevBrief = readV5State(doc).brief;
    const changed = prevBrief.sections[prop.section].text !== prop.text;
    const brief = changed
      ? applySectionUpdate(doc, { section: prop.section, text: prop.text, wordingOnly, by: o.by, at })
      : prevBrief;
    pMap.set(prop.id, { ...prop, kind, state: 'accepted' });
    appendV5History(doc, {
      target: prop.section,
      action: 'accept-proposal',
      by: o.by,
      byAgent: false,
      at,
      snapshot: { proposal: prop.id, section: prop.section, kind, version: brief.version, brief },
    });
  });

  return true;
}

export function dismissProposal(doc: Y.Doc, o: { proposal: string; by: string; at?: number }): boolean {
  const pMap = v5ProposalsMap(doc);
  const prop = pMap.get(o.proposal);
  if (!prop || prop.state !== 'open') return false;
  const def = SECTION_BY_ID.get(prop.section);
  if (!def || def.owner === null) return false;
  const state = readEpic(doc);
  // Anyone on the board may dismiss a proposal on any section.
  if (!onBoard(state, o.by)) return false;

  const at = o.at ?? Date.now();
  doc.transact(() => {
    pMap.set(prop.id, { ...prop, state: 'dismissed' });
    appendV5History(doc, {
      target: prop.section,
      action: 'dismiss-proposal',
      by: o.by,
      byAgent: false,
      at,
      snapshot: { proposal: prop.id, section: prop.section },
    });
  });

  return true;
}

/** Owner edits a section. wordingOnly re-pins valid confirms/agreements to the new text (no status change). */
export function editSection(
  doc: Y.Doc,
  o: { section: SectionId; text: string; wordingOnly: boolean; by: string; at?: number },
): boolean {
  const def = SECTION_BY_ID.get(o.section);
  if (!def || def.owner === null) return false;
  const state = readEpic(doc);
  const v5 = v5State(state);
  if (v5.brief.version === 0) return false;
  if (!ownerAllowed(state, o.by, def.owner)) return false;
  if (v5.brief.sections[o.section].text === o.text) return false;

  const at = o.at ?? Date.now();
  doc.transact(() => {
    const brief = applySectionUpdate(doc, {
      section: o.section,
      text: o.text,
      wordingOnly: o.wordingOnly,
      by: o.by,
      at,
    });
    appendV5History(doc, {
      target: o.section,
      action: 'edit-section',
      by: o.by,
      byAgent: false,
      at,
      snapshot: { section: o.section, wordingOnly: o.wordingOnly, version: brief.version, brief },
    });
  });

  return true;
}

/**
 * Anyone on the board (any side) confirms any owned section; `role` is the confirmer's own side,
 * not necessarily the section's owner. §10 / §11 (no owner) are never confirmed.
 */
export function confirmSection(
  doc: Y.Doc,
  o: { section: SectionId; person: string; role: PersonSide; at?: number; device?: string; sig?: string },
): boolean {
  const def = SECTION_BY_ID.get(o.section);
  if (!def || def.owner === null) return false;
  const state = readEpic(doc);
  if (state.people.length > 0 && sideOf(state, o.person) !== o.role) return false;
  const v5 = v5State(state);
  if (v5.brief.version === 0) return false;

  const at = o.at ?? Date.now();
  const sec = v5.brief.sections[o.section];
  const confirm: SectionConfirm = {
    section: o.section,
    person: o.person,
    role: o.role,
    at,
    briefVersion: v5.brief.version,
    hash: sectionHash(sec.text),
    ...(o.device !== undefined ? { device: o.device } : {}),
    ...(o.sig !== undefined ? { sig: o.sig } : {}),
  };

  doc.transact(() => {
    v5ConfirmsMap(doc).set(o.section, confirm);
    appendV5History(doc, {
      target: o.section,
      action: 'confirm-section',
      by: o.person,
      byAgent: false,
      at,
      snapshot: confirm,
    });
  });

  return true;
}

export function checkSource(
  doc: Y.Doc,
  o: { attachment: string; person: string; at?: number; device?: string; sig?: string },
): boolean {
  const att = attachmentsMap(doc).get(o.attachment);
  if (!att || att.target !== 'epic') return false;
  const at = o.at ?? Date.now();
  const check: SourceCheck = {
    attachment: o.attachment,
    person: o.person,
    at,
    hash: shortHash(att.content),
    ...(o.device !== undefined ? { device: o.device } : {}),
    ...(o.sig !== undefined ? { sig: o.sig } : {}),
  };

  doc.transact(() => {
    v5ChecksMap(doc).set(o.attachment, check);
    appendV5History(doc, {
      target: o.attachment,
      action: 'check-source',
      by: o.person,
      byAgent: false,
      at,
      snapshot: check,
    });
  });

  return true;
}

export function uncheckSource(doc: Y.Doc, o: { attachment: string; person: string; at?: number }): boolean {
  const cMap = v5ChecksMap(doc);
  if (!cMap.has(o.attachment)) return false;
  const at = o.at ?? Date.now();

  doc.transact(() => {
    cMap.delete(o.attachment);
    appendV5History(doc, {
      target: o.attachment,
      action: 'uncheck-source',
      by: o.person,
      byAgent: false,
      at,
      snapshot: { attachment: o.attachment },
    });
  });

  return true;
}

/** Open question thread → Assumed. Text and owner required. */
export function assumeQuestion(
  doc: Y.Doc,
  o: { thread: string; text: string; owner: string; by: string; at?: number; device?: string; sig?: string },
): boolean {
  const text = o.text.trim();
  const owner = o.owner.trim();
  if (!text || !owner) return false;
  const raw = threadsMap(doc).get(o.thread);
  if (!(raw instanceof Y.Map)) return false;
  if (raw.get('task') !== 'epic' || raw.get('type') !== 'question' || raw.get('state') === 'resolved') return false;

  const at = o.at ?? Date.now();
  const assumption: Assumption = {
    thread: o.thread,
    text,
    owner,
    by: o.by,
    at,
    ...(o.device !== undefined ? { device: o.device } : {}),
    ...(o.sig !== undefined ? { sig: o.sig } : {}),
  };

  doc.transact(() => {
    v5AssumptionsMap(doc).set(o.thread, assumption);
    appendV5History(doc, {
      target: o.thread,
      action: 'assume-question',
      by: o.by,
      byAgent: false,
      at,
      snapshot: assumption,
    });
  });

  return true;
}

/** Raise a Blocks question on a section (or null = on the Epic). Uses a 'question' thread on task 'epic'. */
export function raiseQuestion(doc: Y.Doc, o: { section: SectionId | null; text: string; by: string; at?: number }): string {
  const at = o.at ?? Date.now();
  const owner = o.section ? SECTION_BY_ID.get(o.section)?.owner ?? null : null;
  const to = owner ? { side: owner } : null;
  let threadId = '';

  doc.transact(() => {
    threadId = addThread(doc, {
      task: 'epic',
      component: null,
      anchor: null,
      type: 'question',
      to,
      section: o.section,
      by: o.by,
      text: o.text,
      at,
    });
    appendV5History(doc, {
      target: threadId,
      action: 'raise-question',
      by: o.by,
      byAgent: false,
      at,
      snapshot: { thread: threadId, section: o.section, text: o.text },
    });
  });

  return threadId;
}

/** Answer = existing decision flow (setThreadType 'decision'); this helper records the chosen option + rejected ones. */
export function answerQuestion(
  doc: Y.Doc,
  o: { thread: string; answer: string; rejected: string[]; by: string; at?: number },
): boolean {
  const answer = o.answer.trim();
  if (!answer) return false;
  const raw = threadsMap(doc).get(o.thread);
  if (!(raw instanceof Y.Map)) return false;
  if (raw.get('task') !== 'epic') return false;

  const at = o.at ?? Date.now();
  const rejected = o.rejected.map((r) => r.trim()).filter(Boolean);

  doc.transact(() => {
    setThreadType(doc, o.thread, 'decision', { text: answer, by: o.by, at, rejected });
    if (v5AssumptionsMap(doc).has(o.thread)) {
      v5AssumptionsMap(doc).delete(o.thread);
    }
    appendV5History(doc, {
      target: o.thread,
      action: 'answer-question',
      by: o.by,
      byAgent: false,
      at,
      snapshot: { thread: o.thread, answer, rejected },
    });
  });

  return true;
}

/** Agree one part for one side. Refused unless canAgreePart().ok. */
export function agreePart(
  doc: Y.Doc,
  o: { part: PartId; side: 'product' | 'engineering'; person: string; at?: number; device?: string; sig?: string },
): boolean {
  const state = readEpic(doc);
  if (!ownerAllowed(state, o.person, o.side)) return false;
  if (!canAgreePart(state, o.part, o.side).ok) return false;

  const v5 = v5State(state);
  const at = o.at ?? Date.now();
  const agreement: PartAgreement = {
    part: o.part,
    side: o.side,
    person: o.person,
    at,
    briefVersion: v5.brief.version,
    hash: partHash(v5.brief, o.part),
    ...(o.device !== undefined ? { device: o.device } : {}),
    ...(o.sig !== undefined ? { sig: o.sig } : {}),
  };

  const key = partAgreementKey(o.part, o.side);
  doc.transact(() => {
    v5AgreementsMap(doc).set(key, agreement);
    appendV5History(doc, {
      target: key,
      action: 'agree-part',
      by: o.person,
      byAgent: false,
      at,
      snapshot: agreement,
    });
  });

  return true;
}

/** Header "Agree as …": agreePart for every part this side can agree, in one transaction. */
export function agreePlan(
  doc: Y.Doc,
  o: { side: 'product' | 'engineering'; person: string; at?: number; device?: string; sig?: string },
): PartId[] {
  const state = readEpic(doc);
  if (!ownerAllowed(state, o.person, o.side)) return [];
  const v5 = v5State(state);
  const eligible = PLAN_PARTS.filter(
    (p) => canAgreePart(state, p.id, o.side).ok && partStatus(state, p.id)[o.side] === null,
  );
  if (eligible.length === 0) return [];

  const at = o.at ?? Date.now();
  const agreed: PartId[] = [];
  doc.transact(() => {
    const aMap = v5AgreementsMap(doc);
    for (const p of eligible) {
      const agreement: PartAgreement = {
        part: p.id,
        side: o.side,
        person: o.person,
        at,
        briefVersion: v5.brief.version,
        hash: partHash(v5.brief, p.id),
        ...(o.device !== undefined ? { device: o.device } : {}),
        ...(o.sig !== undefined ? { sig: o.sig } : {}),
      };
      aMap.set(partAgreementKey(p.id, o.side), agreement);
      agreed.push(p.id);
    }
    appendV5History(doc, {
      target: `plan/${o.side}`,
      action: 'agree-plan',
      by: o.person,
      byAgent: false,
      at,
      snapshot: { side: o.side, parts: agreed, briefVersion: v5.brief.version },
    });
  });

  return agreed;
}

/** Product only. The CLI turns this into an UPDATE STORY event for the requester's agent. */
export function requestStoryUpdate(
  doc: Y.Doc,
  o: { by: string; at?: number; device?: string; sig?: string },
): string {
  const state = readEpic(doc);
  if (!ownerAllowed(state, o.by, 'product')) return '';
  const v5 = v5State(state);
  const id = newId('sreq');
  const at = o.at ?? Date.now();
  const req: StoryRequest = {
    id,
    by: o.by,
    at,
    briefVersion: v5.brief.version,
    ...(o.device !== undefined ? { device: o.device } : {}),
    ...(o.sig !== undefined ? { sig: o.sig } : {}),
  };

  doc.transact(() => {
    v5StoryRequestsMap(doc).set(id, req);
    appendV5History(doc, {
      target: id,
      action: 'request-story-update',
      by: o.by,
      byAgent: false,
      at,
      snapshot: req,
    });
  });

  return id;
}

// ---------- Reads (pure; lane A implements) ----------

export function v5State(state: WithV5): V5State {
  return state.v5 ?? emptyV5State();
}

export function roleOf(state: WithV5, person: string): Role | null {
  const found = state.people.find((p) => p.name === person) ?? state.people.find((p) => samePerson(p.name, person));
  if (!found) return null;
  if (found.side === 'product' || found.side === 'engineering' || found.side === 'qa') return found.side;
  return null;
}

/** The person's side on the board, including Sales (which has no Brief role). */
export function sideOf(state: WithV5, person: string): PersonSide | null {
  const found = state.people.find((p) => p.name === person) ?? state.people.find((p) => samePerson(p.name, person));
  if (!found) return null;
  const side: string = found.side;
  return side === 'product' || side === 'engineering' || side === 'qa' || side === 'sales' ? side : null;
}

export function sectionStatus(state: WithV5, section: SectionId): SectionStatus | null {
  const def = SECTION_BY_ID.get(section);
  if (!def || def.owner === null) return null;
  const v5 = v5State(state);
  const confirm = v5.confirms.find((c) => c.section === section);
  if (!confirm) return 'Draft';
  const currentHash = sectionHash(v5.brief.sections[section]?.text ?? '');
  return confirm.hash === currentHash ? 'Confirmed' : 'Changed';
}

export function partStatus(
  state: WithV5,
  part: PartId,
): { status: PartStatus; product: PartAgreement | null; engineering: PartAgreement | null; agreedVersion: number | null } {
  const v5 = v5State(state);
  const currentHash = partHash(v5.brief, part);
  const hasBlockers = blockingItemsForPart(state, part).length > 0;

  const rawProduct = v5.agreements.find((a) => a.part === part && a.side === 'product') ?? null;
  const rawEngineering = v5.agreements.find((a) => a.part === part && a.side === 'engineering') ?? null;

  const productValid = rawProduct !== null && rawProduct.hash === currentHash && !hasBlockers;
  const engineeringValid = rawEngineering !== null && rawEngineering.hash === currentHash && !hasBlockers;

  const product = productValid ? rawProduct : null;
  const engineering = engineeringValid ? rawEngineering : null;

  if (product && engineering) {
    return {
      status: 'Agreed',
      product,
      engineering,
      agreedVersion: Math.max(product.briefVersion, engineering.briefVersion),
    };
  }

  const hasStale = (rawProduct !== null && !productValid) || (rawEngineering !== null && !engineeringValid);
  return {
    status: hasStale ? 'Changed' : 'Draft',
    product,
    engineering,
    agreedVersion: null,
  };
}

export function planStatusV5(state: WithV5): PlanStatusV5 {
  const statuses = PLAN_PARTS.map((p) => partStatus(state, p.id).status);
  if (statuses.every((s) => s === 'Agreed')) return 'Agreed';
  if (statuses.some((s) => s === 'Changed')) return 'Changed';
  return 'Draft';
}

export function canAgreePart(
  state: WithV5,
  part: PartId,
  side: 'product' | 'engineering',
): { ok: boolean; reason: string } {
  if (side !== 'product' && side !== 'engineering') {
    return { ok: false, reason: 'Only Product and Engineering agree the Plan.' };
  }
  const v5 = v5State(state);
  if (v5.brief.version === 0) {
    return { ok: false, reason: 'No Brief yet.' };
  }
  const def = PART_BY_ID.get(part);
  if (!def) {
    return { ok: false, reason: 'Unknown part.' };
  }
  for (const secId of def.cites) {
    const secDef = SECTION_BY_ID.get(secId);
    if (!secDef || secDef.owner === null) continue;
    if (sectionStatus(state, secId) !== 'Confirmed') {
      return { ok: false, reason: `§${secDef.n} ${secDef.title} must be Confirmed first.` };
    }
  }
  const blockers = blockingItemsForPart(state, part);
  if (blockers.length > 0) {
    return {
      ok: false,
      reason: blockers.length === 1 ? '1 blocking item must be answered or assumed first.' : `${blockers.length} blocking items must be answered or assumed first.`,
    };
  }
  return { ok: true, reason: '' };
}

/** Question threads on the Epic with section, status and assumption/answer. */
export function briefItems(
  state: WithV5,
): { thread: Thread; id: string; section: SectionId | null; status: ItemStatus; assumption: Assumption | null }[] {
  const v5 = v5State(state);
  const assumptionByThread = new Map<string, Assumption>(v5.assumptions.map((a) => [a.thread, a]));
  const out: { thread: Thread; id: string; section: SectionId | null; status: ItemStatus; assumption: Assumption | null }[] = [];

  for (const thread of state.threads) {
    if (thread.task !== 'epic') continue;
    if (thread.type !== 'question' && thread.type !== 'decision') continue;
    const assumption = assumptionByThread.get(thread.id) ?? null;
    const status: ItemStatus =
      thread.type === 'decision' || thread.state === 'resolved'
        ? 'Answered'
        : assumption !== null
          ? 'Assumed'
          : 'Blocks';
    out.push({
      thread,
      id: thread.id,
      section: thread.section ?? null,
      status,
      assumption,
    });
  }
  return out;
}

/**
 * Sources the Brief was built from: the lines of §11 as written in the adopted agent draft
 * (the agent lists only the Checked sources it used). §11 is never re-proposed, so this stays
 * the adopted draft's list. Bullet markers and HTML comments are stripped; empty when unknown.
 */
export function briefSourceNames(brief: Brief): string[] {
  const text = brief.sections.s11?.text ?? '';
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^(?:[-*\u2022]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
}

/** Epic attachments that are Workshop sources (not workshop-brief-vN.md, not story-vN.md). */
export function sources(state: WithV5): { file: Attachment; status: SourceStatus; check: SourceCheck | null }[] {
  const v5 = v5State(state);
  const checkByAtt = new Map<string, SourceCheck>(v5.checks.map((c) => [c.attachment, c]));
  return state.attachments
    .filter((a) => a.target === 'epic' && !isWorkshopDraftName(a.name) && !isStoryFileName(a.name))
    .map((file) => {
      const raw = checkByAtt.get(file.id) ?? null;
      const valid = raw !== null && raw.hash === shortHash(file.content);
      return {
        file,
        status: valid ? ('Checked' as const) : ('Not checked' as const),
        check: valid ? raw : null,
      };
    });
}

/** story-vN.md files, newest first, with the Brief version each is based on (first line "Based on Brief vN"). */
export function stories(state: WithV5): { file: Attachment; version: number; basedOn: number }[] {
  const result: { file: Attachment; version: number; basedOn: number }[] = [];
  for (const file of state.attachments) {
    if (file.target !== 'epic' || file.encoding !== 'utf8') continue;
    const m = STORY_FILE_RE.exec(file.name);
    if (!m) continue;
    const version = Number(m[1]);
    if (!Number.isSafeInteger(version)) continue;
    const firstLine = file.content.replace(/\r\n/g, '\n').split('\n').find((l) => l.trim().length > 0)?.trim() ?? '';
    const bm = BASED_ON_RE.exec(firstLine);
    const basedOn = bm ? Number(bm[1]) : 0;
    result.push({ file, version, basedOn });
  }
  return result.sort((a, b) => b.version - a.version);
}

/** Out of date when any owned section's meaningVersion > latest story's basedOn. Wording changes never. */
export function storyStatus(state: WithV5): StoryStatus | null {
  const list = stories(state);
  if (list.length === 0) return null;
  const latest = list[0]!;
  const v5 = v5State(state);
  for (const def of BRIEF_SECTIONS) {
    if (def.owner === null) continue;
    if ((v5.brief.sections[def.id]?.meaningVersion ?? 0) > latest.basedOn) {
      return 'Out of date';
    }
  }
  return 'Up to date';
}

export type ForYouKind =
  | 'confirm-section'
  | 'agree-plan'
  | 'agree-part'
  | 'answer-question'
  | 'check-source'
  | 'review-proposal'
  | 'update-story';

export interface ForYouRow {
  kind: ForYouKind;
  text: string;
  target: { page: 'workshop' | 'brief' | 'plan' | 'story'; id?: string };
}

function firstMessageText(state: WithV5, threadId: string): string {
  const msg = state.messages.find((m) => m.thread === threadId);
  return msg?.text.trim() ?? '';
}

export function forYou(state: WithV5, person: string): ForYouRow[] {
  const role = roleOf(state, person);
  if (!role) return [];
  const v5 = v5State(state);
  const rows: ForYouRow[] = [];

  // 1. Owned Brief sections that are Draft or Changed
  if (v5.brief.version > 0) {
    for (const def of BRIEF_SECTIONS) {
      if (def.owner !== role) continue;
      const st = sectionStatus(state, def.id);
      if (st === 'Draft' || st === 'Changed') {
        rows.push({
          kind: 'confirm-section',
          text: st === 'Changed' ? `Re-confirm §${def.n} ${def.title}` : `Confirm §${def.n} ${def.title}`,
          target: { page: 'brief', id: def.id },
        });
      }
    }
  }

  // 2. Open proposals on owned sections
  for (const prop of v5.proposals) {
    if (prop.state !== 'open') continue;
    const def = SECTION_BY_ID.get(prop.section);
    if (!def || def.owner !== role) continue;
    rows.push({
      kind: 'review-proposal',
      text: `Review proposal for §${def.n} ${def.title}`,
      target: { page: 'brief', id: prop.section },
    });
  }

  // 3. Blocking items addressed to this person or their role
  for (const item of briefItems(state)) {
    if (item.status !== 'Blocks') continue;
    const to = item.thread.to;
    let addressed = false;
    if (to) {
      addressed = 'person' in to ? samePerson(to.person, person) : to.side === role;
    } else if (item.section) {
      addressed = SECTION_BY_ID.get(item.section)?.owner === role;
    }
    if (!addressed) continue;
    const summary = firstMessageText(state, item.id);
    rows.push({
      kind: 'answer-question',
      text: summary ? `Answer: ${summary}` : 'Answer blocking question',
      target: { page: 'plan', id: item.id },
    });
  }

  // 4. Plan agreement waiting on Product or Engineering (never QA)
  if ((role === 'product' || role === 'engineering') && v5.brief.version > 0) {
    const agreeable = PLAN_PARTS.filter(
      (p) => canAgreePart(state, p.id, role).ok && partStatus(state, p.id)[role] === null,
    );
    if (agreeable.length > 0) {
      const changedAgreeable = agreeable.filter((p) => partStatus(state, p.id).status === 'Changed');
      if (planStatusV5(state) === 'Changed' && changedAgreeable.length > 0) {
        rows.push({
          kind: 'agree-part',
          text:
            changedAgreeable.length === 1
              ? '1 changed dimension to re-agree'
              : `${changedAgreeable.length} changed dimensions to re-agree`,
          target: { page: 'plan', id: changedAgreeable[0]!.id },
        });
      } else if (agreeable.length === PLAN_PARTS.length) {
        rows.push({
          kind: 'agree-plan',
          text: 'Plan agreement waiting on you',
          target: { page: 'plan' },
        });
      } else {
        // Some dimensions are held (Blocks, unconfirmed sections): one row for the header partial agree.
        const remaining = PLAN_PARTS.filter((p) => partStatus(state, p.id)[role] === null).length;
        rows.push({
          kind: 'agree-plan',
          text: `Agree the Plan (${agreeable.length} of ${remaining} ready)`,
          target: { page: 'plan' },
        });
      }
    }
  }

  // 5. Story out of date (Product only)
  if (role === 'product' && storyStatus(state) === 'Out of date') {
    rows.push({
      kind: 'update-story',
      text: 'Story is Out of date',
      target: { page: 'story' },
    });
  }

  return rows;
}

/** Parse an agent draft (workshop-brief-vN.md or brief.md) into section texts by "## N. Title" headings. */
export function parseBriefMarkdown(
  md: string,
): Partial<Record<SectionId, { text: string; kind?: 'wording' | 'meaning' }>> {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: Partial<Record<SectionId, { text: string; kind?: 'wording' | 'meaning' }>> = {};

  let currentId: SectionId | null = null;
  let buf: string[] = [];

  const flush = () => {
    if (!currentId) return;
    // Trim leading/trailing blank lines
    let start = 0;
    let end = buf.length;
    while (start < end && buf[start]!.trim() === '') start++;
    while (end > start && buf[end - 1]!.trim() === '') end--;
    const slice = buf.slice(start, end);

    let kind: 'wording' | 'meaning' | undefined;
    if (slice.length > 0) {
      const m = CHANGE_MARKER_RE.exec(slice[0]!.trim());
      if (m) {
        kind = m[1]!.toLowerCase() as 'wording' | 'meaning';
        slice.shift();
        while (slice.length > 0 && slice[0]!.trim() === '') slice.shift();
      }
    }

    const text = slice.join('\n');
    out[currentId] = kind ? { text, kind } : { text };
  };

  for (const line of lines) {
    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2) {
      const heading = h2[1]!;
      const numMatch = /^(\d{1,2})\.\s*(.*)$/.exec(heading);
      let def: SectionDef | undefined;
      if (numMatch) {
        def = SECTION_BY_NUM.get(Number(numMatch[1]));
      } else {
        def = SECTION_BY_TITLE.get(heading.toLowerCase());
      }
      if (def) {
        flush();
        currentId = def.id;
        buf = [];
        continue;
      }
    }
    if (currentId) {
      buf.push(line);
    }
  }
  flush();

  return out;
}

/** Render the current Brief as markdown (CLI mirrors it to brief.md, read-only for agents). */
export function briefMarkdown(state: WithV5): string {
  const v5 = v5State(state);
  const title = state.epic?.title?.trim() || 'Untitled Epic';
  const blocks: string[] = [`# ${title}`];

  for (const def of BRIEF_SECTIONS) {
    let body = '';
    if (def.id === 's10') {
      const openItems = briefItems(state).filter((it) => it.status !== 'Answered');
      if (openItems.length > 0) {
        body = openItems
          .map((it) => {
            const sec = it.section ? SECTION_BY_ID.get(it.section) : null;
            const prefix = sec ? `§${sec.n} ` : '';
            const qText = firstMessageText(state, it.id) || it.id;
            if (it.status === 'Assumed' && it.assumption) {
              return `- [Assumed · ${it.assumption.owner}] ${prefix}${qText} — ${it.assumption.text}`;
            }
            return `- [Blocks] ${prefix}${qText}`;
          })
          .join('\n');
      } else {
        body = v5.brief.sections.s10?.text ?? '';
      }
    } else if (def.id === 's11') {
      const checked = sources(state).filter((s) => s.status === 'Checked');
      if (checked.length > 0) {
        body = checked.map((s) => `- ${s.file.name}`).join('\n');
      } else {
        body = v5.brief.sections.s11?.text ?? '';
      }
    } else {
      body = v5.brief.sections[def.id]?.text ?? '';
    }

    blocks.push(body ? `## ${def.n}. ${def.title}\n${body}` : `## ${def.n}. ${def.title}`);
  }

  return `${blocks.join('\n\n')}\n`;
}

/** Words compared at the start of each sentence by `storyRepeatedOpenings`. */
export const STORY_OPENING_WORDS = 6;

export interface StoryRepeatedOpening {
  /** Normalized opening (first words, lower case, punctuation removed). */
  opening: string;
  /** The full sentences that share this opening, in story order. */
  sentences: string[];
}

function storyProseSentences(markdown: string): string[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const prose: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (BASED_ON_RE.test(line)) continue;
    if (/^#{1,6}\s/.test(line)) continue;
    if (/^!\[[^\]]*\]\([^)]*\)\s*$/.test(line)) continue;
    if (/^\*[^*]+\*$|^_[^_]+_$/.test(line)) continue;
    prose.push(line);
  }
  return prose
    .join(' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function normalizedWords(sentence: string): string[] {
  return sentence
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/**
 * Pure check on a story-vN.md body: sentences whose first STORY_OPENING_WORDS words
 * (normalized) match another sentence's. Ignores the "Based on Brief" line, the headline,
 * image lines and italic captions. Sentences shorter than 4 words are ignored.
 */
export function storyRepeatedOpenings(markdown: string): StoryRepeatedOpening[] {
  const groups = new Map<string, string[]>();
  for (const sentence of storyProseSentences(markdown)) {
    const words = normalizedWords(sentence);
    if (words.length < 4) continue;
    const opening = words.slice(0, STORY_OPENING_WORDS).join(' ');
    const list = groups.get(opening);
    if (list) list.push(sentence);
    else groups.set(opening, [sentence]);
  }
  return [...groups.entries()]
    .filter(([, sentences]) => sentences.length > 1)
    .map(([opening, sentences]) => ({ opening, sentences }));
}
