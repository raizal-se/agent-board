import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { boardIdOf } from './board-maps';
import { devicePk, sha256Hex, signFor, verifyFor, type DeviceKey } from './device';
import type { MemberList } from './members';
import { RemoteOrigin } from './yjs-sync';

/** True for local Yjs transactions and updates from trusted local browser tabs (CLI WebSocket hub). */
const isLocalWrite = (tr: Y.Transaction): boolean =>
  tr.local || (tr.origin instanceof RemoteOrigin && tr.origin.trustedLocal);

/**
 * v2 guard (docs/plan/v2.md task B1): signs and checks incoming v2 records (`Version`, `Claim`,
 * `Approval`, `Lease`, suggestion `accepted`) against device signatures, board membership
 * (excluding revoked devices), SHA-256 content hashes, A1's `can()` rules for the member's side,
 * and `resolveClaim()` for concurrent claims.
 *
 * Checks incoming remote changes only (`!tr.local`), never records already in the doc at start
 * (the demo fixture is unsigned). `autoSignV2` signs local writes automatically.
 */

export type V2RecordKind = 'version' | 'claim' | 'approval' | 'lease' | 'suggestion-accepted';

export type SuggestionAccepted = NonNullable<NonNullable<v2.Message['suggestion']>['accepted']>;

export interface V2RecordMap {
  version: v2.Version;
  claim: v2.Claim;
  approval: v2.Approval;
  lease: v2.Lease;
  'suggestion-accepted': SuggestionAccepted;
}

export interface V2SignContext {
  /** Thread id owning a `claim`. Required for `'claim'`. */
  thread?: string;
  /** Message id owning a `suggestion-accepted`. Required for `'suggestion-accepted'`. */
  message?: string;
}

export interface V2Removal {
  kind: 'claim' | 'approval' | 'lease';
  target: string;
  /** Signature of the record being released or deleted, so old removals cannot delete newer records. */
  ofSig: string;
  device: string;
  at: number;
  sig: string;
}

export interface V2Identity {
  device: DeviceKey;
  /** Optional person name; when set, `autoSignV2` only signs records authored by this person. */
  name?: string;
}

export interface GuardV2Options {
  /** Clock for held-record TTL. Default `Date.now`. */
  now?: () => number;
  /** How long to hold records from unknown devices before dropping them. Default 10 min. */
  holdTtlMs?: number;
  /** Maximum number of held entries per record kind. Default 256. */
  holdMax?: number;
}

const TAG: Record<V2RecordKind, string> = {
  version: 'agent-board/v2/version/v1',
  claim: 'agent-board/v2/claim/v1',
  approval: 'agent-board/v2/approval/v1',
  lease: 'agent-board/v2/lease/v1',
  'suggestion-accepted': 'agent-board/v2/suggestion-accepted/v1',
};

const REMOVAL_TAG = 'agent-board/v2/removal/v1';

/** Transaction origin of the v2 guard's own repairs. */
export const V2_GUARD = Symbol('v2-guard');
/** Transaction origin of `autoSignV2`'s local signing writes. */
export const V2_SIGN = Symbol('v2-sign');

export const DEFAULT_HOLD_TTL_MS = 10 * 60_000;
export const DEFAULT_HOLD_MAX = 256;

export const removalsMap = (doc: Y.Doc) => doc.getMap<V2Removal>('v2Removals');
const removalKey = (kind: V2Removal['kind'], target: string) => `${kind}:${target}`;

/** FNV-1a 32-bit hex hash, matching `packages/model/src/hash.ts` (`shortHash`). */
function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function sortedHeads(heads: Record<string, string>): [string, string][] {
  return Object.entries(heads).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function payloadFor<K extends V2RecordKind>(boardId: string, kind: K, r: V2RecordMap[K], ctx?: V2SignContext): string | null {
  switch (kind) {
    case 'version': {
      const v = r as v2.Version;
      if (typeof v.text !== 'string') return null;
      return JSON.stringify([boardId, v.id, v.component, sha256Hex(v.text), v.hash, v.gone, v.prev, v.by, v.byAgent, v.thread, v.undoOf, v.at, v.device ?? null]);
    }
    case 'claim': {
      const c = r as v2.Claim;
      if (!ctx?.thread) return null;
      return JSON.stringify([boardId, ctx.thread, c.person, c.device, c.at]);
    }
    case 'approval': {
      const a = r as v2.Approval;
      return JSON.stringify([boardId, a.task, a.side, a.person, a.at, a.summaryVersion, a.summaryHash, sortedHeads(a.heads), a.device ?? null]);
    }
    case 'lease': {
      const l = r as v2.Lease;
      return JSON.stringify([boardId, l.component, l.thread, l.person, l.at, l.device ?? null]);
    }
    case 'suggestion-accepted': {
      const s = r as SuggestionAccepted;
      if (!ctx?.message) return null;
      return JSON.stringify([boardId, ctx.message, s.by, s.at, s.device ?? null]);
    }
  }
}

function removalPayload(boardId: string, r: Omit<V2Removal, 'sig'>): string {
  return JSON.stringify([boardId, r.kind, r.target, r.ofSig, r.device, r.at]);
}

/** Sign a v2 record with this device's key. Returns a copy with `device` and `sig`. */
export function signV2<K extends V2RecordKind>(
  doc: Y.Doc,
  device: DeviceKey,
  kind: K,
  record: Omit<V2RecordMap[K], 'device' | 'sig'> & { device?: string; sig?: string },
  ctx?: V2SignContext,
): V2RecordMap[K] {
  const boardId = boardIdOf(doc);
  if (!boardId) throw new Error('the board has no id');
  const withDevice = { ...record, device: devicePk(device) } as V2RecordMap[K];
  const payload = payloadFor(boardId, kind, withDevice, ctx);
  if (!payload) throw new Error(`missing context for signing ${kind}`);
  const sig = signFor(device, TAG[kind], payload);
  return { ...withDevice, sig };
}

/** Sign and record a release/deletion note for a signed claim, approval or lease. */
export function signV2Removal(
  doc: Y.Doc,
  device: DeviceKey,
  kind: V2Removal['kind'],
  target: string,
  ofSig: string,
  now = Date.now(),
): V2Removal {
  const boardId = boardIdOf(doc);
  if (!boardId) throw new Error('the board has no id');
  const body: Omit<V2Removal, 'sig'> = { kind, target, ofSig, device: devicePk(device), at: now };
  const r: V2Removal = { ...body, sig: signFor(device, REMOVAL_TAG, removalPayload(boardId, body)) };
  removalsMap(doc).set(removalKey(kind, target), r);
  return r;
}

function checkRemoval(doc: Y.Doc, list: MemberList, kind: V2Removal['kind'], target: string, ownerDevice: string, ofSig: string): boolean {
  const boardId = boardIdOf(doc);
  if (!boardId) return false;
  const r = removalsMap(doc).get(removalKey(kind, target));
  if (!r || r.kind !== kind || r.target !== target || r.ofSig !== ofSig) return false;
  const sameOwner = r.device === ownerDevice;
  const removerOfRevoked = (kind === 'claim' || kind === 'lease') && list.revoked(ownerDevice);
  if (!sameOwner && !removerOfRevoked) return false;
  if (!list.approved(r.device)) return false;
  return verifyFor(r.device, REMOVAL_TAG, removalPayload(boardId, r), r.sig);
}

/**
 * Verify a v2 record's signature, SHA-256 + shortHash (for versions), owning-place binding,
 * approved (non-revoked) board membership, and A1 permission for the member's side.
 * Returns `undefined` when the signing device is not on `list` yet so the guard can hold it
 * until the member list syncs.
 */
export function checkV2<K extends V2RecordKind>(
  doc: Y.Doc,
  list: MemberList,
  kind: K,
  record: V2RecordMap[K],
  ctx?: V2SignContext,
): boolean | undefined {
  const boardId = boardIdOf(doc);
  if (!boardId || !record || typeof record !== 'object') return false;
  const device = (record as { device?: unknown }).device;
  const sig = (record as { sig?: unknown }).sig;
  if (typeof device !== 'string' || typeof sig !== 'string') return false;

  if (kind === 'version') {
    const v = record as v2.Version;
    if (typeof v.text !== 'string' || typeof v.hash !== 'string') return false;
    if (v.gone && v.text !== '') return false;
    if (shortHash(v.text) !== v.hash) return false;
  }

  const payload = payloadFor(boardId, kind, record, ctx);
  if (!payload) return false;
  if (!verifyFor(device, TAG[kind], payload, sig)) return false;

  const member = list.entry(device);
  if (!member) return undefined;
  if (list.revoked(device)) return false;

  const actor: v2.Actor = { person: member.name, side: member.side, hasAgent: member.side !== 'sales' };
  const state = v2.readEpic(doc);

  switch (kind) {
    case 'version': {
      const v = record as v2.Version;
      if (v.by !== member.name) return false;
      return v2.can('ask-agent', actor, state).ok;
    }
    case 'claim': {
      const c = record as v2.Claim;
      if (c.person !== member.name) return false;
      return v2.can('pick-up', actor, state).ok;
    }
    case 'approval': {
      const a = record as v2.Approval;
      if (a.person !== member.name) return false;
      return v2.can('approve', actor, { ...state, side: a.side }).ok;
    }
    case 'lease': {
      const l = record as v2.Lease;
      if (l.person !== member.name) return false;
      return v2.can('ask-agent', actor, state).ok;
    }
    case 'suggestion-accepted': {
      const s = record as SuggestionAccepted;
      if (s.by !== member.name) return false;
      return v2.can('accept-suggestion', actor, state).ok;
    }
  }
}

function sameSigned<K extends V2RecordKind>(
  boardId: string | undefined,
  kind: K,
  a: V2RecordMap[K] | null | undefined,
  b: V2RecordMap[K] | null | undefined,
  ctx?: V2SignContext,
): boolean {
  if (a === b) return true;
  if (!a || !b || !boardId) return false;
  if (a.sig !== b.sig) return false;
  const pa = payloadFor(boardId, kind, a, ctx);
  const pb = payloadFor(boardId, kind, b, ctx);
  return pa !== null && pa === pb;
}

function isClaim(v: unknown): v is v2.Claim {
  if (!v || typeof v !== 'object') return false;
  const c = v as Partial<v2.Claim>;
  return typeof c.person === 'string' && typeof c.device === 'string' && typeof c.at === 'number';
}

/** Extract any `Claim` values for `threadMap['claim']` that arrived in transaction `tr` (including shadowed concurrent items). */
function incomingClaimsInTransaction(threadMap: v2.RecordMap, tr: Y.Transaction): v2.Claim[] {
  const internal = threadMap as unknown as { _map?: Map<string, Y.Item> };
  let item = internal._map?.get('claim') ?? null;
  const found: v2.Claim[] = [];
  while (item) {
    const before = tr.beforeState.get(item.id.client) ?? 0;
    if (item.id.clock >= before) {
      const arr = (item.content as { arr?: unknown[] } | undefined)?.arr;
      const val = arr?.[0];
      if (isClaim(val)) found.push(val);
    }
    item = item.left;
  }
  return found;
}

interface HeldEntry<T> {
  record: T;
  heldAt: number;
}

class HeldStore<T> {
  private readonly map = new Map<string, HeldEntry<T>>();

  constructor(
    private readonly now: () => number,
    private readonly ttlMs: number,
    private readonly max: number,
  ) {}

  set(key: string, record: T) {
    this.prune();
    this.map.delete(key);
    this.map.set(key, { record: structuredClone(record), heldAt: this.now() });
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  delete(key: string) {
    this.map.delete(key);
  }

  entries(): [string, HeldEntry<T>][] {
    this.prune();
    return [...this.map.entries()];
  }

  get size(): number {
    return this.map.size;
  }

  private prune() {
    const cutoff = this.now() - this.ttlMs;
    for (const [k, entry] of this.map) {
      if (entry.heldAt < cutoff) this.map.delete(k);
    }
  }
}

/**
 * Automatically signs any unsigned v2 record written by this device in a local transaction
 * (`Version`, `Claim`, `Approval`, `Lease`, suggestion `accepted`), and writes a signed removal
 * note when this device locally releases its own claim or deletes its own approval/lease.
 * All signing writes use the `V2_SIGN` transaction origin.
 */
export function autoSignV2(doc: Y.Doc, identity: V2Identity): () => void {
  const myPk = devicePk(identity.device);
  const versions = v2.versionsMap(doc);
  const threads = v2.threadsMap(doc);
  const approvals = v2.approvalsMap(doc);
  const leases = v2.leasesMap(doc);
  const messages = v2.messagesMap(doc);

  const knownClaims = new Map<string, v2.Claim | null>();
  for (const [id, th] of threads.entries()) {
    const c = th instanceof Y.Map ? (th.get('claim') as v2.Claim | null | undefined) : undefined;
    knownClaims.set(id, c ?? null);
  }
  const knownApprovals = new Map<string, v2.Approval>();
  for (const [k, a] of approvals.entries()) knownApprovals.set(k, a);
  const knownLeases = new Map<string, v2.Lease>();
  for (const [k, l] of leases.entries()) knownLeases.set(k, l);

  const matchesAuthor = (name: string) => !identity.name || identity.name === name;

  const onVersions = (ev: Y.YMapEvent<v2.Version>, tr: Y.Transaction) => {
    if (!isLocalWrite(tr) || tr.origin === V2_SIGN || tr.origin === V2_GUARD) return;
    if (!boardIdOf(doc)) return;
    const fixes: (() => void)[] = [];
    for (const id of ev.keysChanged) {
      const v = versions.get(id);
      if (v && !v.sig && matchesAuthor(v.by)) {
        const signed = signV2(doc, identity.device, 'version', v);
        fixes.push(() => versions.set(id, signed));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_SIGN);
  };

  const onThreads = (events: Y.YEvent<Y.AbstractType<unknown>>[], tr: Y.Transaction) => {
    const touched = new Set<string>();
    for (const ev of events) {
      if (ev.target === threads && ev instanceof Y.YMapEvent) {
        for (const id of ev.keysChanged) touched.add(id);
      } else if (ev.path.length === 1 && typeof ev.path[0] === 'string' && ev instanceof Y.YMapEvent && ev.keysChanged.has('claim')) {
        touched.add(ev.path[0]);
      }
    }
    if (!touched.size) return;

    if (!isLocalWrite(tr) || tr.origin === V2_SIGN || tr.origin === V2_GUARD) {
      for (const id of touched) {
        const th = threads.get(id);
        knownClaims.set(id, th instanceof Y.Map ? ((th.get('claim') as v2.Claim | null | undefined) ?? null) : null);
      }
      return;
    }
    if (!boardIdOf(doc)) return;

    const fixes: (() => void)[] = [];
    for (const id of touched) {
      const th = threads.get(id);
      if (!(th instanceof Y.Map)) continue;
      const cur = (th.get('claim') as v2.Claim | null | undefined) ?? null;
      const prev = knownClaims.get(id) ?? null;
      if (cur && !cur.sig && matchesAuthor(cur.person)) {
        const signed = signV2(doc, identity.device, 'claim', cur, { thread: id });
        knownClaims.set(id, signed);
        fixes.push(() => th.set('claim', signed));
      } else if (cur === null && prev?.sig && prev.device === myPk) {
        knownClaims.set(id, null);
        fixes.push(() => signV2Removal(doc, identity.device, 'claim', id, prev.sig!));
      } else {
        knownClaims.set(id, cur);
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_SIGN);
  };

  const onApprovals = (ev: Y.YMapEvent<v2.Approval>, tr: Y.Transaction) => {
    if (!isLocalWrite(tr) || tr.origin === V2_SIGN || tr.origin === V2_GUARD) {
      for (const k of ev.keysChanged) {
        const a = approvals.get(k);
        if (a) knownApprovals.set(k, a);
        else knownApprovals.delete(k);
      }
      return;
    }
    if (!boardIdOf(doc)) return;
    const fixes: (() => void)[] = [];
    for (const k of ev.keysChanged) {
      const a = approvals.get(k);
      const prev = knownApprovals.get(k);
      if (a && !a.sig && matchesAuthor(a.person)) {
        const signed = signV2(doc, identity.device, 'approval', a);
        knownApprovals.set(k, signed);
        fixes.push(() => approvals.set(k, signed));
      } else if (!a && prev?.sig && prev.device === myPk) {
        knownApprovals.delete(k);
        fixes.push(() => signV2Removal(doc, identity.device, 'approval', k, prev.sig!));
      } else if (a) {
        knownApprovals.set(k, a);
      } else {
        knownApprovals.delete(k);
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_SIGN);
  };

  const onLeases = (ev: Y.YMapEvent<v2.Lease>, tr: Y.Transaction) => {
    if (!isLocalWrite(tr) || tr.origin === V2_SIGN || tr.origin === V2_GUARD) {
      for (const k of ev.keysChanged) {
        const l = leases.get(k);
        if (l) knownLeases.set(k, l);
        else knownLeases.delete(k);
      }
      return;
    }
    if (!boardIdOf(doc)) return;
    const fixes: (() => void)[] = [];
    for (const k of ev.keysChanged) {
      const l = leases.get(k);
      const prev = knownLeases.get(k);
      if (l && !l.sig && matchesAuthor(l.person)) {
        const signed = signV2(doc, identity.device, 'lease', l);
        knownLeases.set(k, signed);
        fixes.push(() => leases.set(k, signed));
      } else if (!l && prev?.sig && prev.device === myPk) {
        knownLeases.delete(k);
        fixes.push(() => signV2Removal(doc, identity.device, 'lease', k, prev.sig!));
      } else if (l) {
        knownLeases.set(k, l);
      } else {
        knownLeases.delete(k);
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_SIGN);
  };

  const onMessages = (ev: Y.YMapEvent<v2.Message>, tr: Y.Transaction) => {
    if (!isLocalWrite(tr) || tr.origin === V2_SIGN || tr.origin === V2_GUARD) return;
    if (!boardIdOf(doc)) return;
    const fixes: (() => void)[] = [];
    for (const id of ev.keysChanged) {
      const m = messages.get(id);
      const acc = m?.suggestion?.accepted;
      if (m && acc && !acc.sig && matchesAuthor(acc.by)) {
        const signed = signV2(doc, identity.device, 'suggestion-accepted', acc, { message: id });
        fixes.push(() => messages.set(id, { ...m, suggestion: { accepted: signed } }));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_SIGN);
  };

  versions.observe(onVersions);
  threads.observeDeep(onThreads);
  approvals.observe(onApprovals);
  leases.observe(onLeases);
  messages.observe(onMessages);

  return () => {
    versions.unobserve(onVersions);
    threads.unobserveDeep(onThreads);
    approvals.unobserve(onApprovals);
    leases.unobserve(onLeases);
    messages.unobserve(onMessages);
  };
}

/**
 * Watch a v2 epic document and put back any incoming remote change that fails signature,
 * membership, SHA-256/shortHash, owning-place binding, or A1 permission checks. For concurrent
 * valid claims on the same thread, keeps the `resolveClaim` winner regardless of merge order.
 * Checks incoming remote changes only (`!tr.local`), never records already in the doc at start.
 */
export function guardV2(doc: Y.Doc, list: MemberList, opts: GuardV2Options = {}): () => void {
  const now = opts.now ?? Date.now;
  const holdTtlMs = opts.holdTtlMs ?? DEFAULT_HOLD_TTL_MS;
  const holdMax = opts.holdMax ?? DEFAULT_HOLD_MAX;

  const versions = v2.versionsMap(doc);
  const components = v2.componentsMap(doc);
  const threads = v2.threadsMap(doc);
  const approvals = v2.approvalsMap(doc);
  const leases = v2.leasesMap(doc);
  const messages = v2.messagesMap(doc);

  const threadIdByMap = new WeakMap<v2.RecordMap, string>();
  const handledClaimsInTr = new WeakMap<Y.Transaction, Set<string>>();

  // Snapshot existing state as trusted baseline (never checked, so unsigned fixtures stay intact).
  const goodVersions = new Map<string, v2.Version>();
  for (const [id, ver] of versions.entries()) goodVersions.set(id, ver);

  const goodHeads = new Map<string, string>();
  for (const [id, comp] of components.entries()) {
    const head = comp instanceof Y.Map ? comp.get('head') : undefined;
    if (typeof head === 'string') goodHeads.set(id, head);
  }

  const goodClaims = new Map<string, v2.Claim | null>();
  const goodThreadStates = new Map<string, v2.ThreadState>();
  for (const [id, th] of threads.entries()) {
    if (th instanceof Y.Map) {
      threadIdByMap.set(th, id);
      const claim = th.get('claim') as v2.Claim | null | undefined;
      goodClaims.set(id, claim ?? null);
      const st = th.get('state') as v2.ThreadState | undefined;
      if (st) goodThreadStates.set(id, st);
    }
  }

  const goodApprovals = new Map<string, v2.Approval>();
  for (const [key, a] of approvals.entries()) goodApprovals.set(key, a);

  const goodLeases = new Map<string, v2.Lease>();
  for (const [key, l] of leases.entries()) goodLeases.set(key, l);

  const goodAccepted = new Map<string, SuggestionAccepted | null>();
  for (const [id, m] of messages.entries()) goodAccepted.set(id, m.suggestion?.accepted ?? null);

  const heldVersions = new HeldStore<v2.Version>(now, holdTtlMs, holdMax);
  const heldClaims = new HeldStore<v2.Claim>(now, holdTtlMs, holdMax);
  const heldApprovals = new HeldStore<v2.Approval>(now, holdTtlMs, holdMax);
  const heldLeases = new HeldStore<v2.Lease>(now, holdTtlMs, holdMax);
  const heldMessages = new HeldStore<SuggestionAccepted>(now, holdTtlMs, holdMax);

  const judgeVersions = (keys: Iterable<string>) => {
    const boardId = boardIdOf(doc);
    const fixes: (() => void)[] = [];
    for (const id of keys) {
      const cur = versions.get(id);
      const last = goodVersions.get(id);
      if (cur === undefined) {
        heldVersions.delete(id);
        if (last) fixes.push(() => versions.set(id, last));
        continue;
      }
      if (last && sameSigned(boardId, 'version', cur, last)) continue;
      const ok = cur.id === id ? checkV2(doc, list, 'version', cur) : false;
      if (ok === true) {
        goodVersions.set(id, cur);
        heldVersions.delete(id);
        const comp = components.get(cur.component);
        if (comp instanceof Y.Map && comp.get('head') === id) goodHeads.set(cur.component, id);
      } else if (ok === undefined) {
        heldVersions.set(id, cur);
        if (last) {
          fixes.push(() => versions.set(id, last));
        } else {
          fixes.push(() => {
            versions.delete(id);
            const comp = components.get(cur.component);
            const prevHead = goodHeads.get(cur.component) ?? cur.prev;
            if (comp instanceof Y.Map && comp.get('head') === id && typeof prevHead === 'string') {
              comp.set('head', prevHead);
            }
          });
        }
      } else {
        heldVersions.delete(id);
        if (last) {
          fixes.push(() => versions.set(id, last));
        } else {
          fixes.push(() => {
            versions.delete(id);
            const comp = components.get(cur.component);
            const prevHead = goodHeads.get(cur.component) ?? cur.prev;
            if (comp instanceof Y.Map && comp.get('head') === id && typeof prevHead === 'string') {
              comp.set('head', prevHead);
            }
          });
        }
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeHeads = (compIds: Iterable<string>) => {
    const fixes: (() => void)[] = [];
    for (const compId of compIds) {
      const comp = components.get(compId);
      if (!(comp instanceof Y.Map)) continue;
      const head = comp.get('head');
      const lastHead = goodHeads.get(compId);
      if (typeof head !== 'string') {
        if (lastHead !== undefined) fixes.push(() => comp.set('head', lastHead));
        continue;
      }
      if (head === lastHead) continue;
      const ver = versions.get(head);
      const valid = !!ver && ver.component === compId && (goodVersions.has(head) || checkV2(doc, list, 'version', ver) === true);
      if (valid) {
        goodHeads.set(compId, head);
      } else if (lastHead !== undefined) {
        fixes.push(() => comp.set('head', lastHead));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeClaims = (threadIds: Iterable<string>, tr?: Y.Transaction) => {
    const boardId = boardIdOf(doc);
    const fixes: (() => void)[] = [];
    for (const id of threadIds) {
      const th = threads.get(id);
      if (!(th instanceof Y.Map)) continue;
      threadIdByMap.set(th, id);
      const cur = (th.get('claim') as v2.Claim | null | undefined) ?? null;
      const last = goodClaims.get(id) ?? null;
      const lastState = goodThreadStates.get(id) ?? (last ? 'claimed' : 'unclaimed');

      // Gather any concurrent claims that arrived in this transaction (even if shadowed by Yjs clientID).
      const incomingValid: v2.Claim[] = [];
      if (tr) {
        for (const c of incomingClaimsInTransaction(th, tr)) {
          const ok = checkV2(doc, list, 'claim', c, { thread: id });
          if (ok === true) incomingValid.push(c);
          else if (ok === undefined) heldClaims.set(id, c);
        }
      }

      if (cur === null) {
        // Releasing a signed claim requires a signed removal note from the current claimer's device.
        if (last?.sig && last.device) {
          if (checkRemoval(doc, list, 'claim', id, last.device, last.sig)) {
            heldClaims.delete(id);
            goodClaims.set(id, null);
            const curState = th.get('state') as v2.ThreadState | undefined;
            if (curState) goodThreadStates.set(id, curState);
          } else {
            fixes.push(() => {
              th.set('claim', { ...last });
              if (th.get('state') !== lastState) th.set('state', lastState);
            });
          }
        } else {
          heldClaims.delete(id);
          goodClaims.set(id, null);
          const curState = th.get('state') as v2.ThreadState | undefined;
          if (curState) goodThreadStates.set(id, curState);
        }
        continue;
      }

      const curOk = sameSigned(boardId, 'claim', cur, last, { thread: id }) ? true : checkV2(doc, list, 'claim', cur, { thread: id });
      if (curOk === true) {
        heldClaims.delete(id);
        const candidates: v2.Claim[] = [cur];
        if (last && !sameSigned(boardId, 'claim', last, cur, { thread: id })) candidates.push(last);
        for (const c of incomingValid) {
          if (!candidates.some((x) => sameSigned(boardId, 'claim', x, c, { thread: id }))) candidates.push(c);
        }
        const winner = candidates.reduce((best, c) => v2.resolveClaim(best, c));
        goodClaims.set(id, winner);
        const curState = th.get('state') as v2.ThreadState | undefined;
        if (curState) goodThreadStates.set(id, curState);
        if (!sameSigned(boardId, 'claim', winner, cur, { thread: id })) {
          fixes.push(() => th.set('claim', { ...winner }));
        }
      } else if (curOk === undefined) {
        heldClaims.set(id, cur);
        fixes.push(() => {
          th.set('claim', last ? { ...last } : null);
          if (th.get('state') !== lastState) th.set('state', lastState);
        });
      } else {
        heldClaims.delete(id);
        fixes.push(() => {
          th.set('claim', last ? { ...last } : null);
          if (th.get('state') !== lastState) th.set('state', lastState);
        });
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeApprovals = (keys: Iterable<string>) => {
    const boardId = boardIdOf(doc);
    const fixes: (() => void)[] = [];
    for (const key of keys) {
      const cur = approvals.get(key);
      const last = goodApprovals.get(key);
      if (cur === undefined) {
        if (last?.sig && last.device) {
          if (checkRemoval(doc, list, 'approval', key, last.device, last.sig)) {
            heldApprovals.delete(key);
            goodApprovals.delete(key);
          } else {
            fixes.push(() => approvals.set(key, last));
          }
        } else {
          heldApprovals.delete(key);
          goodApprovals.delete(key);
        }
        continue;
      }
      if (last && sameSigned(boardId, 'approval', cur, last)) continue;
      const keyOk = key === v2.approvalKey(cur.task, cur.side);
      const ok = keyOk ? checkV2(doc, list, 'approval', cur) : false;
      if (ok === true) {
        goodApprovals.set(key, cur);
        heldApprovals.delete(key);
      } else if (ok === undefined) {
        heldApprovals.set(key, cur);
        if (last) fixes.push(() => approvals.set(key, last));
        else fixes.push(() => approvals.delete(key));
      } else {
        heldApprovals.delete(key);
        if (last) fixes.push(() => approvals.set(key, last));
        else fixes.push(() => approvals.delete(key));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeLeases = (keys: Iterable<string>) => {
    const boardId = boardIdOf(doc);
    const fixes: (() => void)[] = [];
    for (const key of keys) {
      const cur = leases.get(key);
      const last = goodLeases.get(key);
      if (cur === undefined) {
        if (last?.sig && last.device) {
          if (checkRemoval(doc, list, 'lease', key, last.device, last.sig)) {
            heldLeases.delete(key);
            goodLeases.delete(key);
          } else {
            fixes.push(() => leases.set(key, last));
          }
        } else {
          heldLeases.delete(key);
          goodLeases.delete(key);
        }
        continue;
      }
      if (last && sameSigned(boardId, 'lease', cur, last)) continue;
      const ok = cur.component === key ? checkV2(doc, list, 'lease', cur) : false;
      if (ok === true) {
        goodLeases.set(key, cur);
        heldLeases.delete(key);
      } else if (ok === undefined) {
        heldLeases.set(key, cur);
        if (last) fixes.push(() => leases.set(key, last));
        else fixes.push(() => leases.delete(key));
      } else {
        heldLeases.delete(key);
        if (last) fixes.push(() => leases.set(key, last));
        else fixes.push(() => leases.delete(key));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeMessages = (keys: Iterable<string>) => {
    const boardId = boardIdOf(doc);
    const fixes: (() => void)[] = [];
    for (const key of keys) {
      const cur = messages.get(key);
      const last = goodAccepted.get(key) ?? null;
      if (!cur) {
        heldMessages.delete(key);
        goodAccepted.delete(key);
        continue;
      }
      const accepted = cur.suggestion?.accepted ?? null;
      if (sameSigned(boardId, 'suggestion-accepted', accepted, last, { message: key })) continue;
      if (accepted === null) {
        heldMessages.delete(key);
        goodAccepted.set(key, null);
        continue;
      }
      const ok = checkV2(doc, list, 'suggestion-accepted', accepted, { message: key });
      if (ok === true) {
        goodAccepted.set(key, accepted);
        heldMessages.delete(key);
      } else if (ok === undefined) {
        heldMessages.set(key, accepted);
        fixes.push(() => messages.set(key, { ...cur, suggestion: { accepted: last ? { ...last } : null } }));
      } else {
        heldMessages.delete(key);
        fixes.push(() => messages.set(key, { ...cur, suggestion: { accepted: last ? { ...last } : null } }));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const releaseHeld = () => {
    const fixes: (() => void)[] = [];

    for (const [id, entry] of heldVersions.entries()) {
      const ok = entry.record.id === id ? checkV2(doc, list, 'version', entry.record) : false;
      if (ok === true) {
        heldVersions.delete(id);
        goodVersions.set(id, entry.record);
        fixes.push(() => {
          versions.set(id, entry.record);
          const comp = components.get(entry.record.component);
          if (comp instanceof Y.Map && comp.get('head') === entry.record.prev) {
            comp.set('head', id);
            goodHeads.set(entry.record.component, id);
          }
        });
      } else if (ok === false) {
        heldVersions.delete(id);
      }
    }

    for (const [id, entry] of heldClaims.entries()) {
      const th = threads.get(id);
      if (!(th instanceof Y.Map)) {
        heldClaims.delete(id);
        continue;
      }
      const ok = checkV2(doc, list, 'claim', entry.record, { thread: id });
      if (ok === true) {
        heldClaims.delete(id);
        const cur = (th.get('claim') as v2.Claim | null | undefined) ?? null;
        const winner = cur ? v2.resolveClaim(cur, entry.record) : entry.record;
        goodClaims.set(id, winner);
        fixes.push(() => {
          th.set('claim', { ...winner });
          if (th.get('state') === 'unclaimed') {
            th.set('state', 'claimed');
            goodThreadStates.set(id, 'claimed');
          }
        });
      } else if (ok === false) {
        heldClaims.delete(id);
      }
    }

    for (const [key, entry] of heldApprovals.entries()) {
      const keyOk = key === v2.approvalKey(entry.record.task, entry.record.side);
      const ok = keyOk ? checkV2(doc, list, 'approval', entry.record) : false;
      if (ok === true) {
        heldApprovals.delete(key);
        goodApprovals.set(key, entry.record);
        fixes.push(() => approvals.set(key, entry.record));
      } else if (ok === false) {
        heldApprovals.delete(key);
      }
    }

    for (const [key, entry] of heldLeases.entries()) {
      const ok = entry.record.component === key ? checkV2(doc, list, 'lease', entry.record) : false;
      if (ok === true) {
        heldLeases.delete(key);
        goodLeases.set(key, entry.record);
        fixes.push(() => leases.set(key, entry.record));
      } else if (ok === false) {
        heldLeases.delete(key);
      }
    }

    for (const [key, entry] of heldMessages.entries()) {
      const cur = messages.get(key);
      if (!cur) {
        heldMessages.delete(key);
        continue;
      }
      const ok = checkV2(doc, list, 'suggestion-accepted', entry.record, { message: key });
      if (ok === true) {
        heldMessages.delete(key);
        goodAccepted.set(key, entry.record);
        fixes.push(() => messages.set(key, { ...cur, suggestion: { accepted: { ...entry.record } } }));
      } else if (ok === false) {
        heldMessages.delete(key);
      }
    }

    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const onVersions = (ev: Y.YMapEvent<v2.Version>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    if (isLocalWrite(tr)) {
      for (const id of ev.keysChanged) {
        const ver = versions.get(id);
        if (ver) goodVersions.set(id, ver);
        else goodVersions.delete(id);
      }
      return;
    }
    judgeVersions(ev.keysChanged);
  };

  const onComponents = (events: Y.YEvent<Y.AbstractType<unknown>>[], tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    const touched = new Set<string>();
    for (const ev of events) {
      if (ev.target === components && ev instanceof Y.YMapEvent) {
        for (const id of ev.keysChanged) touched.add(id);
      } else if (ev.path.length === 1 && typeof ev.path[0] === 'string' && ev instanceof Y.YMapEvent && ev.keysChanged.has('head')) {
        touched.add(ev.path[0]);
      }
    }
    if (!touched.size) return;
    if (isLocalWrite(tr)) {
      for (const id of touched) {
        const c = components.get(id);
        const head = c instanceof Y.Map ? c.get('head') : undefined;
        if (typeof head === 'string') goodHeads.set(id, head);
      }
      return;
    }
    judgeHeads(touched);
  };

  const onThreads = (events: Y.YEvent<Y.AbstractType<unknown>>[], tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    const touchedClaims = new Set<string>();
    const touchedStates = new Set<string>();
    for (const ev of events) {
      if (ev.target === threads && ev instanceof Y.YMapEvent) {
        for (const id of ev.keysChanged) {
          touchedClaims.add(id);
          touchedStates.add(id);
        }
      } else if (ev.path.length === 1 && typeof ev.path[0] === 'string' && ev instanceof Y.YMapEvent) {
        if (ev.keysChanged.has('claim')) touchedClaims.add(ev.path[0]);
        if (ev.keysChanged.has('state')) touchedStates.add(ev.path[0]);
      }
    }
    if (isLocalWrite(tr)) {
      for (const id of new Set([...touchedClaims, ...touchedStates])) {
        const th = threads.get(id);
        if (th instanceof Y.Map) {
          threadIdByMap.set(th, id);
          goodClaims.set(id, (th.get('claim') as v2.Claim | null | undefined) ?? null);
          const st = th.get('state') as v2.ThreadState | undefined;
          if (st) goodThreadStates.set(id, st);
        }
      }
      return;
    }
    if (touchedClaims.size) {
      handledClaimsInTr.set(tr, touchedClaims);
      judgeClaims(touchedClaims, tr);
    }
    // Record state changes on threads whose claim did not fail
    for (const id of touchedStates) {
      if (!touchedClaims.has(id)) {
        const th = threads.get(id);
        const st = th instanceof Y.Map ? (th.get('state') as v2.ThreadState | undefined) : undefined;
        if (st) goodThreadStates.set(id, st);
      }
    }
  };

  const onAfterTransaction = (tr: Y.Transaction) => {
    if (isLocalWrite(tr) || tr.origin === V2_GUARD) return;
    // Only walk threads touched in tr.changed (catches concurrent claims shadowed by Yjs clientID).
    const already = handledClaimsInTr.get(tr);
    const shadowed: string[] = [];
    for (const [type, keys] of tr.changed) {
      if (!keys.has('claim') || !(type instanceof Y.Map)) continue;
      const id = threadIdByMap.get(type) ?? (typeof type.get('id') === 'string' ? (type.get('id') as string) : undefined);
      if (id && !already?.has(id) && threads.get(id) === type && incomingClaimsInTransaction(type, tr).length > 0) {
        shadowed.push(id);
      }
    }
    if (shadowed.length) judgeClaims(shadowed, tr);
  };

  const onApprovals = (ev: Y.YMapEvent<v2.Approval>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    if (isLocalWrite(tr)) {
      for (const k of ev.keysChanged) {
        const a = approvals.get(k);
        if (a) goodApprovals.set(k, a);
        else goodApprovals.delete(k);
      }
      return;
    }
    judgeApprovals(ev.keysChanged);
  };

  const onLeases = (ev: Y.YMapEvent<v2.Lease>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    if (isLocalWrite(tr)) {
      for (const k of ev.keysChanged) {
        const l = leases.get(k);
        if (l) goodLeases.set(k, l);
        else goodLeases.delete(k);
      }
      return;
    }
    judgeLeases(ev.keysChanged);
  };

  const onMessages = (ev: Y.YMapEvent<v2.Message>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    if (isLocalWrite(tr)) {
      for (const k of ev.keysChanged) {
        const m = messages.get(k);
        goodAccepted.set(k, m?.suggestion?.accepted ?? null);
      }
      return;
    }
    judgeMessages(ev.keysChanged);
  };

  versions.observe(onVersions);
  components.observeDeep(onComponents);
  threads.observeDeep(onThreads);
  doc.on('afterTransaction', onAfterTransaction);
  approvals.observe(onApprovals);
  leases.observe(onLeases);
  messages.observe(onMessages);

  const offList = list.onChange(() => releaseHeld());

  return () => {
    versions.unobserve(onVersions);
    components.unobserveDeep(onComponents);
    threads.unobserveDeep(onThreads);
    doc.off('afterTransaction', onAfterTransaction);
    approvals.unobserve(onApprovals);
    leases.unobserve(onLeases);
    messages.unobserve(onMessages);
    offList();
  };
}
