import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { boardIdOf, type DeviceKind } from './board-maps';
import { devicePk, sha256Hex, signFor, verifyFor, type DeviceKey } from './device';
import type { MemberList } from './members';
import { DEFAULT_HOLD_MAX, DEFAULT_HOLD_TTL_MS, V2_GUARD, V2_SIGN, type GuardV2Options } from './v2-guard';
import { RemoteOrigin } from './yjs-sync';

/**
 * v5 guard: signs and checks the people-only v5 records (`V5_PEOPLE_ONLY_MAPS`): Brief sections,
 * section confirms, source checks, assumptions, part agreements and story requests.
 *
 * Every record is signed by the device of the person it names (`person` / `by` / `editedBy`), and
 * a remote record is kept only when that device is an approved, non-revoked member with that name
 * and, where the model has a role rule, the right side:
 * - confirm: any side may confirm any owned section (§10 / §11 have no owner and are never
 *   confirmed); the record's `role` must be the signer's own side;
 * - agreement: the signer's side is the agreement's side;
 * - story request: Product only;
 * - Brief section: the section's owner role, except while the Brief is not adopted yet (guarded
 *   `version` 0) and the section is still empty (adopting a draft, the same rule as
 *   `adoptDraftAsBrief`), when it replaces another adopt (two people adopting at once, see below),
 *   when the signer only seals content that was already there, or when it is an accepted proposal:
 *   anyone on the board may accept an agent's proposal (`acceptProposal`), so a non-owner's section
 *   is kept when `v5Proposals` holds a proposal for that section in state `accepted` with the same
 *   text. A non-owner's direct edit is still put back.
 *
 * Agents: an agent works through its person's CLI and shares the CLI's device key, so the key alone
 * cannot tell them apart. `autoSignV5` on a CLI device therefore signs people-only records only
 * when they come from the person's own browser tab on the local board (a trusted local socket);
 * anything the CLI process writes itself (agent replies, inbox intents) stays unsigned, and every
 * other peer drops it.
 *
 * What this protects against: accidental or confused agent writes (an agent following a prompt,
 * a bug in a tool). It does NOT stop a deliberately hostile agent on the person's machine: the CLI
 * treats a WebSocket as the person's tab based on its `Origin` header, which any local process can
 * set, and the CLI's device key is a file on the same disk the agent can read. Either way the
 * agent can get its writes signed as the person.
 *
 * Confirms and agreements: a wording-only edit re-pins other people's confirms/agreements to the
 * new text hash, so `hash` is not part of the signature. Instead a record whose hash matches the
 * current text must have been made at or after the last meaning change of that text
 * (`meaningVersion <= briefVersion`), which is exactly when the model itself would re-pin. A re-pin
 * is refused only when it makes a stale record match the current text, or when it un-pins a record
 * that matched; when neither hash matches the current text (a re-pin that lost a text conflict)
 * it is accepted, so peers that saw the edits in different orders do not undo each other forever.
 *
 * Concurrent adopts: two people (or two tabs) adopting a draft within the sync delay each write a
 * full Brief at `version` 1. A signed `meaningVersion` 1 section from a member may replace another
 * `meaningVersion` 1 section while the guarded Brief is still at `version` 1, so every peer keeps
 * whichever adopt Yjs picks instead of putting its own back.
 *
 * Legacy data: like the v2 guard, records already in the document when the guard starts (loaded
 * from disk or received in the first sync) are the trusted baseline and are never checked, so
 * unsigned v5 records made before signing existed keep working. Only later remote changes are
 * checked; a new unsigned or forged record is put back to the last good value. Removals are
 * accepted only for source checks and assumptions (the only kinds the model deletes); removing any
 * other record, signed or not, is put back. One exception keeps a late pre-signing adopt: an
 * unsigned Brief section is kept when it fills an empty section while the guarded Brief is still
 * at `version` 0 and its `editedBy` is the name of an approved member.
 *
 * Not covered: removals of source checks and assumptions (any person may uncheck or answer, and a
 * removal carries no signature), `v5Proposals` (agents write them, and accepting or dismissing one
 * is a state change any person may make), and the unsigned Brief
 * scalars (`version` may only grow; `fromDraft` may change only while the Brief is at `version` 1).
 */

export type V5RecordKind = 'brief-section' | 'confirm' | 'check' | 'assumption' | 'agreement' | 'story-request';

/** A Brief section as stored in `v5Brief`, with its signature. */
export type SignedBriefSection = v2.BriefSection & { device?: string; sig?: string };

export interface V5RecordMap {
  'brief-section': SignedBriefSection;
  confirm: v2.SectionConfirm;
  check: v2.SourceCheck;
  assumption: v2.Assumption;
  agreement: v2.PartAgreement;
  'story-request': v2.StoryRequest;
}

export const V5_KINDS: readonly V5RecordKind[] = ['brief-section', 'confirm', 'check', 'assumption', 'agreement', 'story-request'];

const MAP_OF: Record<V5RecordKind, (typeof v2.V5_PEOPLE_ONLY_MAPS)[number]> = {
  'brief-section': 'v5Brief',
  confirm: 'v5Confirms',
  check: 'v5Checks',
  assumption: 'v5Assumptions',
  agreement: 'v5Agreements',
  'story-request': 'v5StoryRequests',
};

const TAG: Record<V5RecordKind, string> = {
  'brief-section': 'agent-board/v5/brief-section/v1',
  confirm: 'agent-board/v5/confirm/v1',
  check: 'agent-board/v5/check/v1',
  assumption: 'agent-board/v5/assumption/v1',
  agreement: 'agent-board/v5/agreement/v1',
  'story-request': 'agent-board/v5/story-request/v1',
};

/** Kinds the model deletes (uncheck a source, answer an assumed question). Others are never removed. */
const REMOVABLE = new Set<V5RecordKind>(['check', 'assumption']);

const SECTION_DEF = new Map<string, v2.SectionDef>(v2.BRIEF_SECTIONS.map((s) => [s.id, s]));
const PART_DEF = new Map<string, v2.PartDef>(v2.PLAN_PARTS.map((p) => [p.id, p]));

const BRIEF_SCALARS = new Set(['version', 'fromDraft']);

/**
 * v5 records were unsigned until this release (2026-12-21). A peer that comes back online after the
 * upgrade receives unsigned confirms, agreements, checks, assumptions and story requests made before
 * it; rejecting them would make it fight the peers that already hold them. So an unsigned record that
 * is new to this peer, names an approved member and is dated before this cutoff is kept as legacy.
 * Like the rest of this guard it stops accidents, not a hostile client that back-dates a record.
 */
export const V5_SIGNING_FROM = Date.UTC(2026, 11, 21, 0, 30);

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** True for local Yjs transactions and updates from trusted local browser tabs (CLI WebSocket hub). */
const isLocalWrite = (tr: Y.Transaction): boolean => tr.local || (tr.origin instanceof RemoteOrigin && tr.origin.trustedLocal);

/** The person a record names as its author. */
export function authorOf(kind: V5RecordKind, r: unknown): string | undefined {
  if (!r || typeof r !== 'object') return undefined;
  const o = r as Record<string, unknown>;
  const name = kind === 'brief-section' ? o.editedBy : kind === 'assumption' || kind === 'story-request' ? o.by : o.person;
  return isStr(name) ? name : undefined;
}

/** False for `v5Brief` keys that hold no signed section (`version`, `fromDraft`, anything unknown). */
function kindAt(kind: V5RecordKind, key: string): boolean {
  return kind !== 'brief-section' || SECTION_DEF.has(key);
}

function payloadFor(boardId: string, kind: V5RecordKind, key: string, r: unknown): string | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  const device = o.device ?? null;
  switch (kind) {
    case 'brief-section':
      if (!isStr(o.id) || !isStr(o.text) || !isNum(o.meaningVersion) || !isStr(o.editedBy) || !isNum(o.editedAt)) return null;
      return JSON.stringify([boardId, key, o.id, sha256Hex(o.text), o.meaningVersion, o.editedBy, o.editedAt, device]);
    case 'confirm':
      // `hash` is left out on purpose: wording-only edits re-pin it (see the header).
      if (!isStr(o.section) || !isStr(o.person) || !isStr(o.role) || !isNum(o.at) || !isNum(o.briefVersion) || !isStr(o.hash)) return null;
      return JSON.stringify([boardId, key, o.section, o.person, o.role, o.at, o.briefVersion, device]);
    case 'agreement':
      if (!isStr(o.part) || !isStr(o.side) || !isStr(o.person) || !isNum(o.at) || !isNum(o.briefVersion) || !isStr(o.hash)) return null;
      return JSON.stringify([boardId, key, o.part, o.side, o.person, o.at, o.briefVersion, device]);
    case 'check':
      if (!isStr(o.attachment) || !isStr(o.person) || !isNum(o.at) || !isStr(o.hash)) return null;
      return JSON.stringify([boardId, key, o.attachment, o.person, o.at, o.hash, device]);
    case 'assumption':
      if (!isStr(o.thread) || !isStr(o.text) || !isStr(o.owner) || !isStr(o.by) || !isNum(o.at)) return null;
      return JSON.stringify([boardId, key, o.thread, o.text, o.owner, o.by, o.at, device]);
    case 'story-request':
      if (!isStr(o.id) || !isStr(o.by) || !isNum(o.at) || !isNum(o.briefVersion)) return null;
      return JSON.stringify([boardId, key, o.id, o.by, o.at, o.briefVersion, device]);
  }
}

/** The record is stored under the key the model gives it. */
function keyOk(kind: V5RecordKind, key: string, r: unknown): boolean {
  const o = r as Record<string, unknown>;
  switch (kind) {
    case 'brief-section':
      return SECTION_DEF.has(key) && o.id === key;
    case 'confirm':
      return o.section === key;
    case 'agreement':
      return isStr(o.part) && (o.side === 'product' || o.side === 'engineering') && key === v2.partAgreementKey(o.part as v2.PartId, o.side);
    case 'check':
      return o.attachment === key;
    case 'assumption':
      return o.thread === key;
    case 'story-request':
      return o.id === key;
  }
}

/** Sign a v5 record stored under `key` with this device's key. Returns a copy with `device` and `sig`. */
export function signV5<K extends V5RecordKind>(doc: Y.Doc, device: DeviceKey, kind: K, key: string, record: V5RecordMap[K]): V5RecordMap[K] {
  const boardId = boardIdOf(doc);
  if (!boardId) throw new Error('the board has no id');
  const withDevice = { ...record, device: devicePk(device) };
  delete (withDevice as { sig?: string }).sig;
  const payload = payloadFor(boardId, kind, key, withDevice);
  if (!payload) throw new Error(`malformed ${kind} record`);
  return { ...withDevice, sig: signFor(device, TAG[kind], payload) };
}

/**
 * A confirm or agreement whose hash matches the current Brief text must not be older than the last
 * meaning change of that text. Records whose hash does not match show as Changed and are harmless.
 */
function freshEnough(doc: Y.Doc, kind: 'confirm' | 'agreement', r: v2.SectionConfirm | v2.PartAgreement): boolean {
  const brief = v2.readV5State(doc).brief;
  if (kind === 'confirm') {
    const c = r as v2.SectionConfirm;
    const sec = brief.sections[c.section];
    if (!sec || c.hash !== v2.sectionHash(sec.text)) return true;
    return sec.meaningVersion <= c.briefVersion;
  }
  const a = r as v2.PartAgreement;
  const def = PART_DEF.get(a.part);
  if (!def || a.hash !== v2.partHash(brief, a.part)) return true;
  return def.cites.every((id) => SECTION_DEF.get(id)?.owner === null || (brief.sections[id]?.meaningVersion ?? 0) <= a.briefVersion);
}

/** True when the hash of `r` matches the current Brief text it points at. */
function hashMatchesCurrent(doc: Y.Doc, kind: 'confirm' | 'agreement', r: v2.SectionConfirm | v2.PartAgreement): boolean {
  const brief = v2.readV5State(doc).brief;
  const current =
    kind === 'confirm'
      ? v2.sectionHash(brief.sections[(r as v2.SectionConfirm).section]?.text ?? '')
      : v2.partHash(brief, (r as v2.PartAgreement).part);
  return r.hash === current;
}

/**
 * A re-pin of `prev` to `next` (same signed record, new hash). Refused when it makes a stale record
 * match the current text, or when it un-pins a record that matched the current text. A re-pin
 * where neither hash matches the current text (it lost a text conflict) is accepted: both values
 * show as Changed, and refusing it would make peers that saw the edits in a different order put
 * their own value back forever.
 */
export function checkV5RepinChange(
  doc: Y.Doc,
  kind: 'confirm' | 'agreement',
  prev: v2.SectionConfirm | v2.PartAgreement,
  next: v2.SectionConfirm | v2.PartAgreement,
): boolean {
  if (hashMatchesCurrent(doc, kind, next)) return freshEnough(doc, kind, next);
  return !hashMatchesCurrent(doc, kind, prev);
}

/** `v5Proposals` holds an accepted proposal for `section` with exactly this text. */
function acceptedProposalText(doc: Y.Doc, section: string, text: unknown): boolean {
  if (!isStr(text)) return false;
  return v2.readV5State(doc).proposals.some((p) => p.section === section && p.state === 'accepted' && p.text === text);
}

function emptySection(s: unknown): boolean {
  if (!s || typeof s !== 'object') return true;
  const o = s as Partial<v2.BriefSection>;
  return !o.text && !o.meaningVersion && !o.editedAt;
}

function sameSectionContent(a: unknown, b: unknown): boolean {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const x = a as Partial<v2.BriefSection>;
  const y = b as Partial<v2.BriefSection>;
  return x.text === y.text && x.meaningVersion === y.meaningVersion && x.editedBy === y.editedBy && x.editedAt === y.editedAt;
}

export interface V5CheckContext {
  /** Last good value under the same key (Brief sections: decides whether a non-owner may write it). */
  prev?: unknown;
  /**
   * The guarded Brief `version` before this change (Brief sections). A non-owner may fill an empty
   * section only at 0, and replace another adopt only at 1. Defaults to the document's version.
   */
  briefVersion?: number;
  /**
   * The change replaces every Brief section at once with `meaningVersion` 1 sections by one person
   * at one time (another adopt). Only then may a non-owner replace an adopted section.
   */
  wholeAdopt?: boolean;
}

/** A section as `adoptDraftAsBrief` writes it. */
const adoptShaped = (s: unknown): boolean => !!s && typeof s === 'object' && (s as Partial<v2.BriefSection>).meaningVersion === 1;

/**
 * Verify a v5 record under `key`: signature, approved (non-revoked) membership, the signer is the
 * person the record names, and the role rules in the header. Returns `undefined` when the signing
 * device is not on `list` yet, so the guard can hold it until the member list syncs.
 */
export function checkV5<K extends V5RecordKind>(
  doc: Y.Doc,
  list: MemberList,
  kind: K,
  key: string,
  record: V5RecordMap[K],
  ctx: V5CheckContext = {},
): boolean | undefined {
  const boardId = boardIdOf(doc);
  if (!boardId || !record || typeof record !== 'object') return false;
  const { device, sig } = record as { device?: unknown; sig?: unknown };
  if (!isStr(device) || !isStr(sig)) return false;
  if (!keyOk(kind, key, record)) return false;
  const payload = payloadFor(boardId, kind, key, record);
  if (!payload || !verifyFor(device, TAG[kind], payload, sig)) return false;

  const member = list.entry(device);
  if (!member) return undefined;
  if (list.revoked(device)) return false;
  if (authorOf(kind, record) !== member.name) return false;

  switch (kind) {
    case 'brief-section': {
      const owner = SECTION_DEF.get(key)?.owner ?? null;
      if (owner === null || member.side === owner) return true;
      const version = ctx.briefVersion ?? v2.readV5State(doc).brief.version;
      // Sealing keeps content that was already there.
      if (sameSectionContent(ctx.prev, record)) return true;
      // Anyone on the board may accept a proposal; acceptProposal writes the proposal's text.
      if (acceptedProposalText(doc, key, (record as v2.BriefSection).text)) return true;
      // Adopting a draft fills every section, only while no Brief is adopted (like adoptDraftAsBrief).
      if (emptySection(ctx.prev)) return version === 0;
      // Two adopts at once: either may win the Yjs conflict, and every peer must keep the winner.
      // Every edit after an adopt raises `version`, so at 1 the previous section is still an adopt.
      return version === 1 && ctx.wholeAdopt === true && adoptShaped(ctx.prev) && adoptShaped(record);
    }
    case 'confirm': {
      const c = record as v2.SectionConfirm;
      const owner = SECTION_DEF.get(c.section)?.owner ?? null;
      // Any side confirms; the record names the confirmer's own side.
      if (owner === null || c.role !== member.side) return false;
      return freshEnough(doc, 'confirm', c);
    }
    case 'agreement': {
      const a = record as v2.PartAgreement;
      if (!PART_DEF.has(a.part) || member.side !== a.side) return false;
      return freshEnough(doc, 'agreement', a);
    }
    case 'story-request':
      return member.side === 'product';
    case 'check':
    case 'assumption':
      return true;
  }
  return false;
}

function canon(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x,
  );
}

const withoutHash = (r: unknown) => {
  const { hash: _hash, ...rest } = r as Record<string, unknown>;
  return canon(rest);
};

function changedKeys(doc: Y.Doc, tr: Y.Transaction): Map<V5RecordKind, Set<string>> {
  const out = new Map<V5RecordKind, Set<string>>();
  for (const kind of V5_KINDS) {
    const keys = tr.changed.get(doc.getMap(MAP_OF[kind]) as unknown as Y.AbstractType<Y.YEvent<any>>);
    if (!keys) continue;
    const set = new Set<string>();
    for (const k of keys) if (isStr(k)) set.add(k);
    if (set.size) out.set(kind, set);
  }
  return out;
}

export interface V5Identity {
  device: DeviceKey;
  /** The person's name; only records naming this person are signed. */
  name?: string;
  /** This device's kind. On `'cli'`, only writes from the person's local browser tab are signed. */
  kind?: DeviceKind;
}

/**
 * Sign every unsigned people-only v5 record this person writes. On a CLI device, only writes that
 * come from a trusted local tab are signed: the CLI's own writes are the agent's and stay unsigned.
 * Signing writes use the `V2_SIGN` transaction origin.
 */
export function autoSignV5(doc: Y.Doc, identity: V5Identity): () => void {
  // Materialise the root maps now, so `tr.changed` keys are these instances (not Yjs placeholders).
  for (const kind of V5_KINDS) doc.getMap(MAP_OF[kind]);
  const onAfter = (tr: Y.Transaction) => {
    if (tr.origin === V2_SIGN || tr.origin === V2_GUARD || !isLocalWrite(tr)) return;
    if (identity.kind === 'cli' && !(tr.origin instanceof RemoteOrigin && tr.origin.trustedLocal)) return;
    if (!boardIdOf(doc)) return;
    const fixes: (() => void)[] = [];
    for (const [kind, keys] of changedKeys(doc, tr)) {
      const map = doc.getMap<unknown>(MAP_OF[kind]);
      for (const key of keys) {
        if (!kindAt(kind, key)) continue;
        const r = map.get(key) as { sig?: unknown } | undefined;
        if (!r || typeof r !== 'object' || r.sig) continue;
        const author = authorOf(kind, r);
        if (!author || (identity.name && identity.name !== author)) continue;
        if (!payloadFor(boardIdOf(doc)!, kind, key, { ...r, device: '' })) continue;
        const signed = signV5(doc, identity.device, kind, key, r as never);
        fixes.push(() => map.set(key, signed));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_SIGN);
  };
  doc.on('afterTransaction', onAfter);
  return () => doc.off('afterTransaction', onAfter);
}

interface Held {
  kind: V5RecordKind;
  key: string;
  record: unknown;
  heldAt: number;
}

/**
 * Watch the people-only v5 maps and put back any incoming remote change that fails `checkV5`
 * (or, for a re-pinned confirm/agreement, `checkV5RepinChange`). Brief sections are judged first, so
 * confirms and agreements are checked against the Brief text that stays. Records already in the
 * document when the guard starts are the trusted baseline.
 */
export function guardV5(doc: Y.Doc, list: MemberList, opts: GuardV2Options & { legacyBefore?: number } = {}): () => void {
  const now = opts.now ?? Date.now;
  /** Unsigned records dated before this are legacy (see V5_SIGNING_FROM). Default 0: none. */
  const legacyBefore = opts.legacyBefore ?? 0;
  const holdTtlMs = opts.holdTtlMs ?? DEFAULT_HOLD_TTL_MS;
  const holdMax = opts.holdMax ?? DEFAULT_HOLD_MAX;

  const maps = Object.fromEntries(V5_KINDS.map((k) => [k, doc.getMap<unknown>(MAP_OF[k])])) as Record<V5RecordKind, Y.Map<unknown>>;
  const good = Object.fromEntries(V5_KINDS.map((k) => [k, new Map<string, unknown>()])) as Record<V5RecordKind, Map<string, unknown>>;
  for (const kind of V5_KINDS) for (const [key, v] of maps[kind].entries()) good[kind].set(key, v);
  const goodScalars = new Map<string, unknown>();
  for (const key of BRIEF_SCALARS) if (maps['brief-section'].has(key)) goodScalars.set(key, maps['brief-section'].get(key));

  const held = new Map<string, Held>();
  const prune = () => {
    const cutoff = now() - holdTtlMs;
    for (const [k, h] of held) if (h.heldAt < cutoff) held.delete(k);
  };
  const hold = (kind: V5RecordKind, key: string, record: unknown) => {
    prune();
    const id = `${kind}:${key}`;
    held.delete(id);
    held.set(id, { kind, key, record: structuredClone(record), heldAt: now() });
    while (held.size > holdMax) {
      const oldest = held.keys().next().value;
      if (oldest === undefined) break;
      held.delete(oldest);
    }
  };

  const remember = (kind: V5RecordKind, key: string) => {
    const map = maps[kind];
    if (kind === 'brief-section' && BRIEF_SCALARS.has(key)) {
      if (map.has(key)) goodScalars.set(key, map.get(key));
      else goodScalars.delete(key);
      return;
    }
    if (map.has(key)) good[kind].set(key, map.get(key));
    else good[kind].delete(key);
  };

  const guardedVersion = (): number => {
    const v = goodScalars.get('version');
    return isNum(v) ? v : 0;
  };

  const judgeScalar = (key: string, versionBefore: number, fixes: (() => void)[]) => {
    const map = maps['brief-section'];
    const cur = map.get(key);
    const last = goodScalars.get(key);
    let ok: boolean;
    if (key === 'version') ok = isNum(cur) && cur >= (isNum(last) ? last : 0);
    // A second adopt at the same time may name another draft (see "Concurrent adopts").
    else ok = cur === last || ((last == null || versionBefore <= 1) && (cur === null || isStr(cur)));
    if (ok) goodScalars.set(key, cur);
    else fixes.push(() => (last === undefined ? map.delete(key) : map.set(key, last)));
  };

  /** An approved, non-revoked member goes by this name. */
  const memberNamed = (name: unknown): boolean => isStr(name) && list.list().some((m) => m.name === name);

  /** This remote change rewrote every section as one adopt (same author, same time, meaningVersion 1). */
  const isWholeAdopt = (briefKeys: Set<string> | undefined): boolean => {
    if (!briefKeys) return false;
    let who: unknown;
    let when: unknown;
    for (const def of v2.BRIEF_SECTIONS) {
      if (!briefKeys.has(def.id)) return false;
      const s = maps['brief-section'].get(def.id) as Partial<v2.BriefSection> | undefined;
      if (!s || s.meaningVersion !== 1) return false;
      if (who === undefined) [who, when] = [s.editedBy, s.editedAt];
      else if (s.editedBy !== who || s.editedAt !== when) return false;
    }
    return true;
  };

  const judge = (kind: V5RecordKind, key: string, versionBefore: number, fixes: (() => void)[], wholeAdopt = false) => {
    const map = maps[kind];
    const cur = map.get(key);
    const last = good[kind].get(key);
    const revert = () => fixes.push(() => (last === undefined ? map.delete(key) : map.set(key, last)));
    if (cur === undefined) {
      held.delete(`${kind}:${key}`);
      // The model only ever removes source checks and assumptions. Any other removal, signed or
      // not, is put back (an unsigned legacy record is still a person's confirm or section).
      if (last === undefined || REMOVABLE.has(kind)) good[kind].delete(key);
      else revert();
      return;
    }
    if (last !== undefined && canon(cur) === canon(last)) return;
    if (!kindAt(kind, key)) return revert();
    if (last !== undefined && (kind === 'confirm' || kind === 'agreement') && withoutHash(cur) === withoutHash(last)) {
      if (checkV5RepinChange(doc, kind, last as v2.SectionConfirm, cur as v2.SectionConfirm)) good[kind].set(key, cur);
      else revert();
      return;
    }
    // A pre-signing (unsigned) adopt that reaches a peer late is kept instead of wiping the Brief on
    // every peer, but only before any Brief exists here and only under an approved member's name.
    const legacyAdopt =
      kind === 'brief-section' &&
      versionBefore === 0 &&
      emptySection(last) &&
      !(cur as { sig?: unknown }).sig &&
      keyOk(kind, key, cur) &&
      payloadFor(boardIdOf(doc) ?? '', kind, key, cur) !== null &&
      memberNamed(authorOf(kind, cur));
    // An unsigned record from before signing that this peer never saw (it was offline at the upgrade).
    const legacyRecord =
      kind !== 'brief-section' &&
      last === undefined &&
      !(cur as { sig?: unknown }).sig &&
      isNum((cur as { at?: unknown }).at) &&
      (cur as { at: number }).at < legacyBefore &&
      keyOk(kind, key, cur) &&
      payloadFor(boardIdOf(doc) ?? '', kind, key, cur) !== null &&
      memberNamed(authorOf(kind, cur));
    const ok = legacyAdopt || legacyRecord ? true : checkV5(doc, list, kind, key, cur as never, { prev: last, briefVersion: versionBefore, wholeAdopt });
    if (ok === true) {
      good[kind].set(key, cur);
      held.delete(`${kind}:${key}`);
    } else {
      if (ok === undefined) hold(kind, key, cur);
      else held.delete(`${kind}:${key}`);
      revert();
    }
  };

  const onAfter = (tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    const changed = changedKeys(doc, tr);
    if (!changed.size) return;
    if (isLocalWrite(tr)) {
      for (const [kind, keys] of changed)
        for (const key of keys) {
          remember(kind, key);
          // A newer local write replaces whatever was held for this key.
          held.delete(`${kind}:${key}`);
        }
      return;
    }
    const fixes: (() => void)[] = [];
    // Judge every section against the Brief version from before this change (an adopt sets
    // `version` and the sections in one transaction).
    const versionBefore = guardedVersion();
    // The Brief first: confirms and agreements are judged against the text that stays.
    const briefKeys = changed.get('brief-section');
    if (briefKeys) {
      const wholeAdopt = isWholeAdopt(briefKeys);
      for (const key of briefKeys) {
        if (BRIEF_SCALARS.has(key)) judgeScalar(key, versionBefore, fixes);
        else judge('brief-section', key, versionBefore, fixes, wholeAdopt);
      }
      if (fixes.length) {
        doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
        fixes.length = 0;
      }
    }
    for (const [kind, keys] of changed) {
      if (kind === 'brief-section') continue;
      for (const key of keys) judge(kind, key, versionBefore, fixes);
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const releaseHeld = () => {
    prune();
    const fixes: (() => void)[] = [];
    for (const [id, h] of held) {
      const last = good[h.kind].get(h.key);
      const ok = checkV5(doc, list, h.kind, h.key, h.record as never, { prev: last, briefVersion: guardedVersion() });
      if (ok === true) {
        held.delete(id);
        good[h.kind].set(h.key, h.record);
        fixes.push(() => maps[h.kind].set(h.key, h.record));
      } else if (ok === false) {
        held.delete(id);
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  doc.on('afterTransaction', onAfter);
  const offList = list.onChange(() => releaseHeld());
  return () => {
    doc.off('afterTransaction', onAfter);
    offList();
  };
}
