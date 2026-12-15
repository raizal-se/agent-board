import type * as Y from 'yjs';
import { isSide, revokedMap, type DeviceKind, type Side } from './board-maps';
import { newNonce, normalizeName, type DeviceKey } from './device';
import { joinCode } from './join-code';
import type { GatedTransport } from './gate';
import { approve as approveDevice, type MemberList } from './members';
import { checkTicket, decodeTicket, spendTicket, ticketOfDevice } from './tickets';
import type { Unsubscribe } from './transport';

/**
 * Asking to join and letting people in (design 10, one click).
 *
 * guest → member (join channel):  ask { rid, name, side, kind, ticket? }
 * member → guest (join channel):  wait { by } · ok { by, byPk, invitedBy? } · no { by }
 * member → members (board channel): claim { pk, by } · close { pk, by, result, invitedBy? }
 *
 * The ask is tied to the device key the guest proved on that link, so a request cannot name
 * another device. Members keep one request per guest device (a new ask replaces the old one), take
 * at most 5 new requests a minute, and drop requests after 5 minutes.
 *
 * An ask with a good personal invite (`tickets.ts`) is approved at once, with the name and side
 * of the ticket, and the use is written into the board. The check and the write happen in one
 * step on this member, so two devices that ask this member can not both take the last use. A
 * ticket that does not check out makes a normal request: a person approves.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

export const RATE_PER_MINUTE = 5;
export const REQUEST_TTL_MS = 5 * 60_000;
export const DENIED_MS = 10 * 60_000;

type Ask = { t: 'ask'; rid: string; name: string; side: Side; kind: DeviceKind; ticket?: string };
type Reply = { t: 'wait'; by: string; nonce?: string } | { t: 'ok'; by: string; byPk: string; invitedBy?: string } | { t: 'no'; by: string };
type Desk = { t: 'claim'; pk: string; by: string } | { t: 'close'; pk: string; by: string; result: 'approved' | 'denied'; invitedBy?: string };

export interface JoinRequest {
  pk: string;
  rid: string;
  /** Random nonce contributed by this member so a guest cannot grind a chosen join code. */
  memberNonce?: string;
  name: string;
  side: Side;
  kind: DeviceKind;
  at: number;
  /** Someone already on the board has this name (another device of theirs, or a look-alike). */
  nameTaken: boolean;
  /** This device or person name was previously removed from the board. */
  removedEarlier?: boolean;
  /** Another member is handling it (point 14). */
  handledBy?: string;
}

export interface ClosedRequest {
  pk: string;
  name: string;
  side: Side;
  by: string;
  result: 'approved' | 'denied';
  at: number;
  /** The person whose personal invite let this device in ("Budi joined with an invite from Raizal"). */
  invitedBy?: string;
}

function decode<T>(data: Uint8Array): T | null {
  try {
    return JSON.parse(dec.decode(data)) as T;
  } catch {
    return null;
  }
}

const isKind = (v: unknown): v is DeviceKind => v === 'cli' || v === 'browser';

export interface MemberDeskOptions {
  doc: Y.Doc;
  gate: GatedTransport;
  list: MemberList;
  device: DeviceKey;
  /** This member's name, as others see it. */
  name: () => string;
  now?: () => number;
}

/** The requests a member sees, and its Approve and Deny. */
export class MemberDesk {
  private readonly requests = new Map<string, JoinRequest & { links: Set<string> }>();
  private readonly closed: ClosedRequest[] = [];
  private readonly denied = new Map<string, number>();
  private recent: number[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly offs: Unsubscribe[] = [];
  private readonly join;
  private readonly desk;
  private readonly now: () => number;

  constructor(private readonly o: MemberDeskOptions) {
    this.now = o.now ?? Date.now;
    this.join = o.gate.raw('jn');
    this.desk = o.gate.channel('jd');
    this.offs.push(this.join.onMessage((d, from) => this.onAsk(decode<Ask>(d), from)));
    this.offs.push(this.desk.onMessage((d) => this.onDesk(decode<Desk>(d))));
    this.offs.push(
      o.gate.inner.onPeerLeave((id) => {
        let changed = false;
        for (const [pk, r] of this.requests) {
          if (r.links.delete(id) && r.links.size === 0) {
            this.requests.delete(pk);
            changed = true;
          }
        }
        if (changed) this.emit();
      }),
    );
    this.offs.push(o.list.onChange(() => this.dropSettled()));
  }

  private get me() {
    return this.o.name();
  }

  private get myPk() {
    return this.o.gate.pk;
  }

  private reply(to: string | string[], m: Reply) {
    this.join.send(enc.encode(JSON.stringify(m)), to);
  }

  private onAsk(m: Ask | null, from: string) {
    if (!m || m.t !== 'ask' || !this.o.list.approved(this.myPk)) return;
    const pk = this.o.gate.provenPk(from);
    if (!pk) return;
    const now = this.now();
    if (this.o.list.approved(pk)) {
      // Already on the list (it has not synced the list yet): let it in again.
      this.reply(from, { t: 'ok', by: this.me, byPk: this.myPk });
      return;
    }
    const deniedAt = this.denied.get(pk);
    if (deniedAt !== undefined && now - deniedAt < DENIED_MS) {
      this.reply(from, { t: 'no', by: this.me });
      return;
    }
    const name = normalizeName(m.name);
    if (!name || !isSide(m.side) || !isKind(m.kind) || typeof m.rid !== 'string' || m.rid.length > 64) return;
    // Sales has no agent: a CLI never joins as sales.
    if (m.kind === 'cli' && m.side === 'sales') return;
    const known = this.requests.get(pk);
    if (!known || known.rid !== m.rid) {
      this.recent = this.recent.filter((t) => now - t < 60_000);
      if (!known && this.recent.length >= RATE_PER_MINUTE) return;
      if (!known) this.recent.push(now);
    }
    const ticket = m.ticket !== undefined ? decodeTicket(m.ticket) : null;
    const removedEarlier =
      this.o.list.wasRevoked(pk) ||
      this.o.list.wasNameRevoked(name) ||
      (!!ticket && this.o.list.wasNameRevoked(ticket.name));
    if (!removedEarlier && m.ticket !== undefined && this.admitWithTicket(m, pk, from, known)) return;
    const nameTaken = this.o.list.list().some((x) => x.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    const links = known?.links ?? new Set<string>();
    links.add(from);
    const memberNonce = known?.rid === m.rid && known.memberNonce ? known.memberNonce : newNonce();
    this.requests.set(pk, {
      pk,
      rid: m.rid,
      memberNonce,
      name,
      side: m.side,
      kind: m.kind,
      at: known?.rid === m.rid ? known.at : now,
      nameTaken,
      ...(removedEarlier ? { removedEarlier: true } : {}),
      links,
      handledBy: known?.handledBy,
    });
    this.reply(from, { t: 'wait', by: this.me, nonce: memberNonce });
    this.emit();
  }

  /** A good personal invite: approve now, with the ticket's name and side. False when it does not check out. */
  private admitWithTicket(m: Ask, pk: string, from: string, known: (JoinRequest & { links: Set<string> }) | undefined): boolean {
    const now = this.now();
    const check = checkTicket(this.o.doc, this.o.list, m.ticket, pk, now);
    if (!check.ok) return false;
    const t = check.ticket;
    if (this.o.list.wasRevoked(pk) || this.o.list.wasNameRevoked(t.name)) return false;
    const invitedBy = this.o.list.entry(t.by)?.name ?? 'someone';
    this.sendDesk({ t: 'claim', pk, by: this.me });
    this.o.doc.transact(() => {
      approveDevice(this.o.doc, this.o.device, { pk, name: t.name, side: t.side, kind: m.kind }, now);
      spendTicket(this.o.doc, t, pk, this.myPk, now);
    });
    this.reply([from, ...(known?.links ?? [])], { t: 'ok', by: this.me, byPk: this.myPk, invitedBy });
    this.requests.delete(pk);
    this.closed.push({ pk, name: t.name, side: t.side, by: this.me, result: 'approved', at: now, invitedBy });
    this.sendDesk({ t: 'close', pk, by: this.me, result: 'approved', invitedBy });
    this.emit();
    return true;
  }

  private onDesk(m: Desk | null) {
    if (!m || typeof m.pk !== 'string' || typeof m.by !== 'string') return;
    const r = this.requests.get(m.pk);
    if (m.t === 'claim') {
      if (r) {
        r.handledBy = m.by;
        this.emit();
      }
    } else if (m.t === 'close' && (m.result === 'approved' || m.result === 'denied')) {
      if (m.result === 'denied') this.denied.set(m.pk, this.now());
      if (r) {
        this.requests.delete(m.pk);
        const invitedBy = typeof m.invitedBy === 'string' ? normalizeName(m.invitedBy) || undefined : undefined;
        this.closed.push({ pk: m.pk, name: r.name, side: r.side, by: m.by, result: m.result, at: this.now(), ...(invitedBy ? { invitedBy } : {}) });
      }
      if (r && m.result === 'denied') this.reply([...r.links], { t: 'no', by: m.by });
      this.emit();
    }
  }

  private dropSettled() {
    let changed = false;
    for (const [pk, r] of this.requests) {
      const rev = revokedMap(this.o.doc).get(pk);
      const revokedAfterAsk = this.o.list.revoked(pk) && !!rev && rev.at >= r.at;
      if (this.o.list.approved(pk) || revokedAfterAsk) {
        this.requests.delete(pk);
        const by = this.o.list.entry(pk)?.by;
        const approver = by ? this.o.list.entry(by)?.name : undefined;
        if (approver && this.o.list.approved(pk)) {
          const m = this.o.list.entry(pk)!;
          const ticket = ticketOfDevice(this.o.doc, pk);
          const invitedBy = ticket ? this.o.list.entry(ticket.by)?.name : undefined;
          this.closed.push({ pk, name: m.name, side: m.side, by: approver, result: 'approved', at: this.now(), ...(invitedBy ? { invitedBy } : {}) });
        }
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  /** Open requests, oldest first. */
  list(): JoinRequest[] {
    const now = this.now();
    for (const [pk, r] of this.requests) if (now - r.at > REQUEST_TTL_MS) this.requests.delete(pk);
    return [...this.requests.values()].map(({ links: _links, ...r }) => r).sort((a, b) => a.at - b.at);
  }

  /** What other members did in the last minute ("Raizal let Dewi in"). */
  recentlyClosed(): ClosedRequest[] {
    const now = this.now();
    return this.closed.filter((c) => now - c.at < 60_000);
  }

  approve(pk: string): boolean {
    const r = this.requests.get(pk);
    if (!r || !this.o.list.approved(this.myPk)) return false;
    this.sendDesk({ t: 'claim', pk, by: this.me });
    const prevRev = revokedMap(this.o.doc).get(pk)?.at ?? 0;
    const at = Math.max(this.now(), prevRev + 1);
    approveDevice(this.o.doc, this.o.device, { pk, name: r.name, side: r.side, kind: r.kind }, at);
    this.reply([...r.links], { t: 'ok', by: this.me, byPk: this.myPk });
    this.requests.delete(pk);
    this.closed.push({ pk, name: r.name, side: r.side, by: this.me, result: 'approved', at: this.now() });
    this.sendDesk({ t: 'close', pk, by: this.me, result: 'approved' });
    this.emit();
    return true;
  }

  deny(pk: string): boolean {
    const r = this.requests.get(pk);
    if (!r) return false;
    this.sendDesk({ t: 'claim', pk, by: this.me });
    this.denied.set(pk, this.now());
    this.reply([...r.links], { t: 'no', by: this.me });
    this.requests.delete(pk);
    this.closed.push({ pk, name: r.name, side: r.side, by: this.me, result: 'denied', at: this.now() });
    this.sendDesk({ t: 'close', pk, by: this.me, result: 'denied' });
    this.emit();
    return true;
  }

  private sendDesk(m: Desk) {
    this.desk.send(enc.encode(JSON.stringify(m)));
  }

  onChange(h: () => void): Unsubscribe {
    this.listeners.add(h);
    return () => this.listeners.delete(h);
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  destroy() {
    for (const off of this.offs.splice(0)) off();
    this.listeners.clear();
  }
}

export type GuestStatus =
  | { step: 'looking' }
  | { step: 'waiting'; by: string[] }
  | { step: 'denied'; by: string }
  | { step: 'approved'; by: string; byPk: string; invitedBy?: string };

export interface GuestDeskOptions {
  gate: GatedTransport;
  me: { name: string; side: Side; kind: DeviceKind };
  /** A personal invite from the link (`encodeTicket`). Its name and side are sent instead of `me`'s. */
  ticket?: string;
  rid?: string;
  /** How often to ask again links that did not answer. Default 15 s. */
  retryMs?: number;
}

/** The guest's side: ask every linked device, wait, and let in the member that approved. */
export class GuestDesk {
  status: GuestStatus = { step: 'looking' };
  private readonly waiting = new Map<string, { by: string; memberNonce: string }>();
  private readonly listeners = new Set<() => void>();
  private readonly offs: Unsubscribe[] = [];
  private readonly join;
  private readonly rid: string;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly o: GuestDeskOptions) {
    this.rid = o.rid ?? newNonce();
    this.join = o.gate.raw('jn');
    this.offs.push(
      o.gate.onProven((id) => {
        if (this.waiting.has(id)) this.emit();
        this.ask(id);
      }),
    );
    this.offs.push(this.join.onMessage((d, from) => this.onReply(decode<Reply>(d), from)));
    this.offs.push(
      o.gate.inner.onPeerLeave((id) => {
        if (this.waiting.delete(id) && this.status.step === 'waiting') this.setWaiting();
      }),
    );
    for (const p of o.gate.provenPeers()) this.ask(p.id);
    this.timer = setInterval(() => {
      if (this.status.step !== 'looking' && this.status.step !== 'waiting') return;
      for (const p of o.gate.provenPeers()) if (!this.waiting.has(p.id)) this.ask(p.id);
    }, o.retryMs ?? 15_000);
  }

  private ask(id: string) {
    if (this.status.step === 'approved' || this.status.step === 'denied') return;
    const { kind } = this.o.me;
    const t = this.o.ticket ? decodeTicket(this.o.ticket) : null;
    const { name, side } = t ?? this.o.me;
    const ask: Ask = { t: 'ask', rid: this.rid, name: normalizeName(name), side, kind, ...(t ? { ticket: this.o.ticket } : {}) };
    this.join.send(enc.encode(JSON.stringify(ask)), id);
  }

  private onReply(m: Reply | null, from: string) {
    if (!m || typeof m.by !== 'string' || this.status.step === 'approved') return;
    const by = normalizeName(m.by) || 'someone';
    if (m.t === 'wait') {
      const memberNonce = typeof m.nonce === 'string' ? m.nonce : '';
      this.waiting.set(from, { by, memberNonce });
      if (this.status.step === 'looking' || this.status.step === 'waiting') this.setWaiting();
    } else if (m.t === 'ok') {
      // The member's key must be the one it proved on this link.
      if (m.byPk !== this.o.gate.provenPk(from)) return;
      const invitedBy = typeof m.invitedBy === 'string' ? normalizeName(m.invitedBy) : '';
      this.status = { step: 'approved', by, byPk: m.byPk, ...(invitedBy ? { invitedBy } : {}) };
      this.o.gate.letIn(from);
      this.emit();
    } else if (m.t === 'no') {
      this.status = { step: 'denied', by };
      this.emit();
    }
  }

  private setWaiting() {
    const by = [...new Set([...this.waiting.values()].map((e) => e.by))];
    this.status = by.length ? { step: 'waiting', by } : { step: 'looking' };
    this.emit();
  }

  /** 3-digit join codes for each member currently showing this guest's request. */
  codes(): { by: string; code: string }[] {
    const out: { by: string; code: string }[] = [];
    for (const [peerId, entry] of this.waiting.entries()) {
      const memberPk = this.o.gate.provenPk(peerId);
      if (!memberPk) continue;
      const nonce = entry.memberNonce ? `${this.rid}:${entry.memberNonce}` : this.rid;
      out.push({ by: entry.by, code: joinCode(this.o.gate.pk, memberPk, nonce) });
    }
    return out;
  }

  onChange(h: () => void): Unsubscribe {
    this.listeners.add(h);
    return () => this.listeners.delete(h);
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  destroy() {
    clearInterval(this.timer);
    for (const off of this.offs.splice(0)) off();
    this.listeners.clear();
  }
}
