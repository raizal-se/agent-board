import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { boardIdOf } from './board-maps';
import { devicePk, signFor, verifyFor, type DeviceKey } from './device';
import type { MemberList } from './members';

/**
 * v2 guard (docs/plan/v2.md task B1): signs and checks incoming v2 records (`Version`, `Claim`,
 * `Approval`, `Lease`, suggestion `accepted`) against device signatures, board membership, content
 * hashes, A1's `can()` rules for the member's side, and `resolveClaim()` for concurrent claims.
 *
 * Checks incoming changes only, never records already in the doc at start (the demo fixture is
 * unsigned).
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

const TAG: Record<V2RecordKind, string> = {
  version: 'agent-board/v2/version/v1',
  claim: 'agent-board/v2/claim/v1',
  approval: 'agent-board/v2/approval/v1',
  lease: 'agent-board/v2/lease/v1',
  'suggestion-accepted': 'agent-board/v2/suggestion-accepted/v1',
};

/** Transaction origin of the v2 guard's own repairs. */
export const V2_GUARD = Symbol('v2-guard');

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

function payloadFor<K extends V2RecordKind>(boardId: string, kind: K, r: V2RecordMap[K]): string {
  switch (kind) {
    case 'version': {
      const v = r as v2.Version;
      return JSON.stringify([boardId, v.id, v.component, v.hash, v.gone, v.prev, v.by, v.byAgent, v.thread, v.undoOf, v.at, v.device ?? null]);
    }
    case 'claim': {
      const c = r as v2.Claim;
      return JSON.stringify([boardId, c.person, c.device, c.at]);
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
      return JSON.stringify([boardId, s.by, s.at, s.device ?? null]);
    }
  }
}

/** Sign a v2 record with this device's key. Returns a copy with `device` and `sig`. */
export function signV2<K extends V2RecordKind>(
  doc: Y.Doc,
  device: DeviceKey,
  kind: K,
  record: Omit<V2RecordMap[K], 'device' | 'sig'> & { device?: string; sig?: string },
): V2RecordMap[K] {
  const boardId = boardIdOf(doc);
  if (!boardId) throw new Error('the board has no id');
  const withDevice = { ...record, device: devicePk(device) } as V2RecordMap[K];
  const sig = signFor(device, TAG[kind], payloadFor(boardId, kind, withDevice));
  return { ...withDevice, sig };
}

/**
 * Verify a v2 record's signature, hash (for versions), board membership, and A1 permission for the
 * member's side. Returns `undefined` when the signing device is not on `list` yet so the guard can
 * hold it until the member list syncs.
 */
export function checkV2<K extends V2RecordKind>(doc: Y.Doc, list: MemberList, kind: K, record: V2RecordMap[K]): boolean | undefined {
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

  if (!verifyFor(device, TAG[kind], payloadFor(boardId, kind, record), sig)) return false;

  const member = list.entry(device);
  if (!member) return undefined;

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

function sameClaim(a: v2.Claim | null | undefined, b: v2.Claim | null | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.person === b.person && a.device === b.device && a.at === b.at && a.sig === b.sig;
}

function sameAccepted(a: SuggestionAccepted | null | undefined, b: SuggestionAccepted | null | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.by === b.by && a.at === b.at && a.device === b.device && a.sig === b.sig;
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

/**
 * Watch a v2 epic document and put back any incoming change that fails signature, membership,
 * hash, or A1 permission checks. For concurrent valid claims on the same thread, keeps the
 * `resolveClaim` winner regardless of merge order. Never modifies records already in the doc when
 * `guardV2` is attached.
 */
export function guardV2(doc: Y.Doc, list: MemberList): () => void {
  const versions = v2.versionsMap(doc);
  const components = v2.componentsMap(doc);
  const threads = v2.threadsMap(doc);
  const approvals = v2.approvalsMap(doc);
  const leases = v2.leasesMap(doc);
  const messages = v2.messagesMap(doc);

  // Snapshot existing state as trusted baseline (never checked, so unsigned fixtures stay intact).
  const goodVersions = new Map<string, v2.Version>();
  for (const [id, ver] of versions.entries()) goodVersions.set(id, ver);

  const goodHeads = new Map<string, string>();
  for (const [id, comp] of components.entries()) {
    const head = comp instanceof Y.Map ? comp.get('head') : undefined;
    if (typeof head === 'string') goodHeads.set(id, head);
  }

  const goodClaims = new Map<string, v2.Claim | null>();
  for (const [id, th] of threads.entries()) {
    const claim = th instanceof Y.Map ? (th.get('claim') as v2.Claim | null | undefined) : undefined;
    goodClaims.set(id, claim ?? null);
  }

  const goodApprovals = new Map<string, v2.Approval>();
  for (const [key, a] of approvals.entries()) goodApprovals.set(key, a);

  const goodLeases = new Map<string, v2.Lease>();
  for (const [key, l] of leases.entries()) goodLeases.set(key, l);

  const goodAccepted = new Map<string, SuggestionAccepted | null>();
  for (const [id, m] of messages.entries()) goodAccepted.set(id, m.suggestion?.accepted ?? null);

  const heldVersions = new Set<string>();
  const heldClaims = new Set<string>();
  const heldApprovals = new Set<string>();
  const heldLeases = new Set<string>();
  const heldMessages = new Set<string>();

  const judgeVersions = (keys: Iterable<string>) => {
    const fixes: (() => void)[] = [];
    for (const id of keys) {
      const cur = versions.get(id);
      const last = goodVersions.get(id);
      if (cur === undefined) {
        heldVersions.delete(id);
        if (last) fixes.push(() => versions.set(id, last));
        continue;
      }
      if (last && cur.sig === last.sig && cur.hash === last.hash && cur.text === last.text) continue;
      const ok = cur.id === id ? checkV2(doc, list, 'version', cur) : false;
      if (ok === true) {
        goodVersions.set(id, cur);
        heldVersions.delete(id);
        const comp = components.get(cur.component);
        if (comp instanceof Y.Map && comp.get('head') === id) goodHeads.set(cur.component, id);
      } else if (ok === undefined && !last) {
        heldVersions.add(id);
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

  const judgeClaims = (threadIds: Iterable<string>, tr?: Y.Transaction) => {
    const fixes: (() => void)[] = [];
    for (const id of threadIds) {
      const th = threads.get(id);
      if (!(th instanceof Y.Map)) continue;
      const cur = (th.get('claim') as v2.Claim | null | undefined) ?? null;
      const last = goodClaims.get(id) ?? null;

      // Gather any valid concurrent claims that arrived in this transaction (even if shadowed by Yjs clientID).
      const incomingValid: v2.Claim[] = [];
      if (tr) {
        for (const c of incomingClaimsInTransaction(th, tr)) {
          if (checkV2(doc, list, 'claim', c) === true) incomingValid.push(c);
        }
      }

      if (cur === null) {
        heldClaims.delete(id);
        goodClaims.set(id, null);
        continue;
      }

      const curOk = sameClaim(cur, last) ? true : checkV2(doc, list, 'claim', cur);
      if (curOk === true) {
        heldClaims.delete(id);
        const candidates: v2.Claim[] = [cur];
        if (last && !sameClaim(last, cur)) candidates.push(last);
        for (const c of incomingValid) {
          if (!candidates.some((x) => sameClaim(x, c))) candidates.push(c);
        }
        const winner = candidates.reduce((best, c) => v2.resolveClaim(best, c));
        goodClaims.set(id, winner);
        if (!sameClaim(winner, cur)) {
          fixes.push(() => th.set('claim', { ...winner }));
        }
      } else if (curOk === undefined && !last) {
        heldClaims.add(id);
      } else {
        heldClaims.delete(id);
        fixes.push(() => {
          th.set('claim', last ? { ...last } : null);
          if (!last && th.get('state') === 'claimed') th.set('state', 'unclaimed');
        });
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeApprovals = (keys: Iterable<string>) => {
    const fixes: (() => void)[] = [];
    for (const key of keys) {
      const cur = approvals.get(key);
      const last = goodApprovals.get(key);
      if (cur === undefined) {
        heldApprovals.delete(key);
        goodApprovals.delete(key);
        continue;
      }
      if (last && cur.sig === last.sig && cur.at === last.at && cur.person === last.person) continue;
      const keyOk = key === v2.approvalKey(cur.task, cur.side);
      const ok = keyOk ? checkV2(doc, list, 'approval', cur) : false;
      if (ok === true) {
        goodApprovals.set(key, cur);
        heldApprovals.delete(key);
      } else if (ok === undefined && !last) {
        heldApprovals.add(key);
      } else {
        heldApprovals.delete(key);
        if (last) fixes.push(() => approvals.set(key, last));
        else fixes.push(() => approvals.delete(key));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeLeases = (keys: Iterable<string>) => {
    const fixes: (() => void)[] = [];
    for (const key of keys) {
      const cur = leases.get(key);
      const last = goodLeases.get(key);
      if (cur === undefined) {
        heldLeases.delete(key);
        goodLeases.delete(key);
        continue;
      }
      if (last && cur.sig === last.sig && cur.at === last.at && cur.person === last.person) continue;
      const ok = cur.component === key ? checkV2(doc, list, 'lease', cur) : false;
      if (ok === true) {
        goodLeases.set(key, cur);
        heldLeases.delete(key);
      } else if (ok === undefined && !last) {
        heldLeases.add(key);
      } else {
        heldLeases.delete(key);
        if (last) fixes.push(() => leases.set(key, last));
        else fixes.push(() => leases.delete(key));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const judgeMessages = (keys: Iterable<string>) => {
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
      if (sameAccepted(accepted, last)) continue;
      if (accepted === null) {
        heldMessages.delete(key);
        goodAccepted.set(key, null);
        continue;
      }
      const ok = checkV2(doc, list, 'suggestion-accepted', accepted);
      if (ok === true) {
        goodAccepted.set(key, accepted);
        heldMessages.delete(key);
      } else if (ok === undefined && !last) {
        heldMessages.add(key);
      } else {
        heldMessages.delete(key);
        fixes.push(() => messages.set(key, { ...cur, suggestion: { accepted: last ? { ...last } : null } }));
      }
    }
    if (fixes.length) doc.transact(() => fixes.forEach((f) => f()), V2_GUARD);
  };

  const onVersions = (ev: Y.YMapEvent<v2.Version>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    judgeVersions(ev.keysChanged);
  };

  const onComponents = (events: Y.YEvent<Y.AbstractType<unknown>>[], tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    for (const ev of events) {
      if (ev.target === components && ev instanceof Y.YMapEvent) {
        for (const id of ev.keysChanged) {
          const c = components.get(id);
          const head = c instanceof Y.Map ? c.get('head') : undefined;
          if (typeof head === 'string' && goodVersions.has(head)) goodHeads.set(id, head);
        }
      } else if (ev.path.length === 1 && typeof ev.path[0] === 'string' && ev instanceof Y.YMapEvent && ev.keysChanged.has('head')) {
        const id = ev.path[0];
        const c = components.get(id);
        const head = c instanceof Y.Map ? c.get('head') : undefined;
        if (typeof head === 'string' && goodVersions.has(head)) goodHeads.set(id, head);
      }
    }
  };

  const onThreads = (events: Y.YEvent<Y.AbstractType<unknown>>[], tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    const touched = new Set<string>();
    for (const ev of events) {
      if (ev.target === threads && ev instanceof Y.YMapEvent) {
        for (const id of ev.keysChanged) touched.add(id);
      } else if (ev.path.length === 1 && typeof ev.path[0] === 'string' && ev instanceof Y.YMapEvent && ev.keysChanged.has('claim')) {
        touched.add(ev.path[0]);
      }
    }
    if (touched.size) judgeClaims(touched, tr);
  };

  const onAfterTransaction = (tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    // Catch concurrent claims that lost Yjs's clientID LWW tie-break (so observeDeep did not fire).
    const shadowed: string[] = [];
    for (const [id, th] of threads.entries()) {
      if (!(th instanceof Y.Map)) continue;
      if (incomingClaimsInTransaction(th, tr).length > 0) shadowed.push(id);
    }
    if (shadowed.length) judgeClaims(shadowed, tr);
  };

  const onApprovals = (ev: Y.YMapEvent<v2.Approval>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    judgeApprovals(ev.keysChanged);
  };

  const onLeases = (ev: Y.YMapEvent<v2.Lease>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    judgeLeases(ev.keysChanged);
  };

  const onMessages = (ev: Y.YMapEvent<v2.Message>, tr: Y.Transaction) => {
    if (tr.origin === V2_GUARD) return;
    judgeMessages(ev.keysChanged);
  };

  versions.observe(onVersions);
  components.observeDeep(onComponents);
  threads.observeDeep(onThreads);
  doc.on('afterTransaction', onAfterTransaction);
  approvals.observe(onApprovals);
  leases.observe(onLeases);
  messages.observe(onMessages);

  const offList = list.onChange(() => {
    if (heldVersions.size) judgeVersions([...heldVersions]);
    if (heldClaims.size) judgeClaims([...heldClaims]);
    if (heldApprovals.size) judgeApprovals([...heldApprovals]);
    if (heldLeases.size) judgeLeases([...heldLeases]);
    if (heldMessages.size) judgeMessages([...heldMessages]);
  });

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
