import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { Presence } from './awareness';
import { boardIdOf, membersMap, revokedMap, type DeviceKind, type Member, type Revocation, type Side } from './board-maps';
import { devicePk, fingerprint, normalizeName, type DeviceKey } from './device';
import { joinCode } from './join-code';
import { GatedTransport } from './gate';
import { MemberList, revoke as revokeDevice, rootOf, verifyRevocation } from './members';
import { OwnerGuard } from './owner';
import { autoSignV2, guardV2, signV2Removal } from './v2-guard';
import { autoSignV5, guardV5, V5_SIGNING_FROM } from './v5-guard';
import { GuestDesk, MemberDesk, type ClosedRequest, type GuestStatus, type JoinRequest } from './requests';
import { cancelTicket, encodeTicket, infoOf, makeTicket, openTickets, recordTicket, ticketCancelsMap, ticketsMap, ticketUsesMap, type OpenTicket, type TicketAsk } from './tickets';
import type { Transport, Unsubscribe } from './transport';
import { YjsSync } from './yjs-sync';

/**
 * One device on a shared board: the gate, the doc sync, presence, the owner check and the join
 * desk, over one room link. The same class runs in the CLI (Node) and in a browser.
 */

export interface PeerMe {
  name: string;
  side: Side;
  kind: DeviceKind;
}

export interface PeerOptions {
  doc: Y.Doc;
  device: DeviceKey;
  me: PeerMe;
  /** The board creator's key: from the invite on a guest; from the board on a member. */
  root: string;
  /** Join the room. Called again for a rejoin. */
  connect: () => Promise<Transport>;
  /** Rejoin when a peer is seen only through others for this long. Default 10 s. */
  rejoinAfterMs?: number;
  /** A guest drops the board when the approval does not check out in this time. Default 20 s. */
  verifyMs?: number;
  /** A personal invite from the link (`encodeTicket`): a member lets this device in with no click. */
  ticket?: string;
  /** Called when the guest's check fails: the caller wipes the copy. */
  onRejected?: () => void;
  presenceHeartbeatMs?: number;
  presenceTimeoutMs?: number;
}

export interface OnlinePeer {
  id: string;
  pk: string;
  name: string;
  side: Side;
  kind: DeviceKind;
  /** Name of the peer it is synced through, or null for a direct link. */
  via: string | null;
  cursor: unknown;
  /** What this person's agent does now (a CLI peer only): an `agent-board wait` runs, or it works on an event. */
  agent: PeerAgent | null;
  /** v2: request event ids this person's agent has taken (a CLI peer only). Missing on older peers. */
  agentTaken?: string[];
  /** v2: last heartbeat and optional short status note per taken event id (a CLI peer only). */
  agentWorking?: Record<string, PeerAgentWorking>;
}

export type PeerAgent = 'listening' | 'working';

/** The working heartbeat of one taken request, as `agent-board working` sets it. */
export interface PeerAgentWorking {
  at: number;
  note?: string;
}

/** What this person's agent has taken from its v2 queue: shared in presence so other browsers show Working. */
export interface PeerAgentWork {
  taken: string[];
  working: Record<string, PeerAgentWorking>;
}

/** Caps for the presence payload: it is re-sent on every heartbeat. */
const MAX_TAKEN = 50;
const MAX_ID = 200;
const MAX_NOTE = 80;

/** Read an agent's work from a presence entry; anything malformed is dropped. */
export function agentWorkOf(taken: unknown, working: unknown): PeerAgentWork {
  const ids = Array.isArray(taken)
    ? taken.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID).slice(0, MAX_TAKEN)
    : [];
  const out: Record<string, PeerAgentWorking> = {};
  if (working && typeof working === 'object') {
    for (const id of ids) {
      const w = (working as Record<string, unknown>)[id];
      if (!w || typeof w !== 'object') continue;
      const { at, note } = w as { at?: unknown; note?: unknown };
      if (typeof at !== 'number' || !Number.isFinite(at)) continue;
      out[id] = typeof note === 'string' && note.trim() ? { at, note: note.trim().slice(0, MAX_NOTE) } : { at };
    }
  }
  return { taken: ids, working: out };
}

export type JoinStep = GuestStatus | { step: 'in' } | { step: 'rejected' } | { step: 'removed' };

export interface PeerState {
  me: PeerMe & { pk: string; fingerprint: string };
  member: boolean;
  join: JoinStep;
  online: OnlinePeer[];
  members: (Member & { fingerprint: string })[];
  requests: (JoinRequest & { fingerprint: string; code: string })[];
  /** 3-digit join codes for each member currently showing this guest's request. */
  joinCodes?: { by: string; code: string }[];
  closed: ClosedRequest[];
  /** Names of people we see only through others even after a rejoin: their network blocks a direct link. */
  blocked: string[];
  /** Any direct link to a member right now. */
  linked: boolean;
  /** Personal invites that can still let someone in (members only). */
  tickets: OpenTicket[];
  /** The person whose personal invite let this device in, this session ("Raizal invited you"). */
  invitedBy: string | null;
}

interface Layers {
  gate: GatedTransport;
  sync: YjsSync;
  presence: Presence;
  desk: MemberDesk;
  guest?: GuestDesk;
  offs: Unsubscribe[];
}

export class BoardPeer {
  readonly list: MemberList;
  readonly guard: OwnerGuard;
  readonly pk: string;
  private stopV2Guard: (() => void) | undefined;
  private stopV2Sign: (() => void) | undefined;
  private layers: Layers | undefined;
  private readonly listeners = new Set<() => void>();
  private readonly offs: Unsubscribe[] = [];
  private cursor: unknown = null;
  private agent: PeerAgent | null = null;
  private agentWork: PeerAgentWork = { taken: [], working: {} };
  private joinStep: JoinStep;
  private verifyTimer: ReturnType<typeof setTimeout> | undefined;
  private watchdog: ReturnType<typeof setInterval> | undefined;
  private readonly forwardedSince = new Map<string, number>();
  private readonly blocked = new Set<string>();
  private lastRejoin = 0;
  private rejoining = false;
  private stopped = false;
  private invitedBy: string | null = null;

  constructor(private readonly o: PeerOptions) {
    this.pk = devicePk(o.device);
    this.list = new MemberList(o.doc, () => o.root);
    this.guard = new OwnerGuard(o.doc, this.list);
    const ensureV2Guard = () => {
      if (!this.stopV2Guard && v2.schemaOf(o.doc) === v2.V2_SCHEMA) {
        const stopSign = autoSignV2(o.doc, { device: o.device, name: o.me.name });
        const stopSign5 = autoSignV5(o.doc, { device: o.device, name: o.me.name, kind: o.me.kind });
        const stopGuard = guardV2(o.doc, this.list);
        const stopGuard5 = guardV5(o.doc, this.list, { legacyBefore: V5_SIGNING_FROM });
        this.stopV2Sign = () => {
          stopSign();
          stopSign5();
        };
        this.stopV2Guard = () => {
          stopGuard();
          stopGuard5();
        };
      }
    };
    ensureV2Guard();
    const meta = o.doc.getMap('meta');
    meta.observe(ensureV2Guard);
    this.offs.push(() => meta.unobserve(ensureV2Guard));
    this.joinStep = this.list.approved(this.pk) ? { step: 'in' } : { step: 'looking' };
    // Tickets made, used or cancelled on any device: the open list changes.
    const ticketChange = () => this.emit();
    for (const m of [ticketsMap(o.doc), ticketUsesMap(o.doc), ticketCancelsMap(o.doc)]) {
      m.observe(ticketChange);
      this.offs.push(() => m.unobserve(ticketChange));
    }
    this.offs.push(
      this.list.onChange(() => {
        this.layers?.gate.recheck();
        this.notifyRevokedPeers();
        this.verify();
        if (this.joinStep.step === 'in' && !this.list.approved(this.pk) && this.list.revoked(this.pk)) {
          // We were taken off the board.
          this.joinStep = { step: 'removed' };
          void this.stop();
          o.onRejected?.();
        }
        this.emit();
      }),
    );
  }

  get member(): boolean {
    return this.list.approved(this.pk);
  }

  async start(): Promise<void> {
    await this.connect();
    const rejoinAfter = this.o.rejoinAfterMs ?? 10_000;
    this.watchdog = setInterval(() => this.watch(rejoinAfter), Math.min(2_000, rejoinAfter / 2));
  }

  private async connect() {
    const inner = await this.o.connect();
    if (this.stopped) {
      await inner.leave();
      return;
    }
    const gate = new GatedTransport(inner, { device: this.o.device, admit: (pk) => this.list.approved(pk) });
    const sync = new YjsSync(this.o.doc, gate);
    const presence = new Presence(gate, this.presenceState(), {
      heartbeatMs: this.o.presenceHeartbeatMs,
      timeoutMs: this.o.presenceTimeoutMs,
    });
    const desk = new MemberDesk({ doc: this.o.doc, gate, list: this.list, device: this.o.device, name: () => this.o.me.name });
    const revCh = gate.raw('rv');
    const layers: Layers = { gate, sync, presence, desk, offs: [] };
    layers.offs.push(
      revCh.onMessage((data, from) => {
        if (this.joinStep.step !== 'in') return;
        if (!gate.isAdmitted(from)) return;
        let msg: { t?: unknown; r?: unknown } | null = null;
        try {
          msg = JSON.parse(new TextDecoder().decode(data)) as { t?: unknown; r?: unknown };
        } catch {
          return;
        }
        if (msg?.t !== 'revoked') return;
        const r = msg.r;
        if (!verifyRevocation(this.o.doc, this.list, r, this.o.root) || r.pk !== this.pk) return;
        const m = this.list.entry(this.pk);
        if (m && m.at > r.at) return;
        revokedMap(this.o.doc).set(r.pk, r);
      }),
    );
    layers.offs.push(
      gate.onProven((id, pk) => {
        if (this.member && this.list.revoked(pk)) this.sendRevocation(gate, id, pk);
      }),
    );
    if (!this.member && this.joinStep.step !== 'in') {
      layers.guest = new GuestDesk({ gate, me: this.o.me, ticket: this.o.ticket });
      layers.offs.push(
        layers.guest.onChange(() => {
          const s = layers.guest!.status;
          if (this.joinStep.step !== 'in' && this.joinStep.step !== 'rejected' && this.joinStep.step !== 'removed') this.joinStep = s;
          if (s.step === 'approved') {
            this.invitedBy = s.invitedBy ?? null;
            this.startVerify();
          }
          this.emit();
        }),
      );
    }
    layers.offs.push(presence.onChange(() => this.emit()));
    layers.offs.push(desk.onChange(() => this.emit()));
    layers.offs.push(gate.onPeerJoin(() => this.emit()));
    layers.offs.push(gate.onPeerLeave(() => this.emit()));
    this.layers = layers;
    this.emit();
  }

  private sendRevocation(gate: GatedTransport, peerId: string, pk: string) {
    const r: Revocation | undefined = revokedMap(this.o.doc).get(pk);
    if (!r) return;
    gate.raw('rv').send(new TextEncoder().encode(JSON.stringify({ t: 'revoked', r })), peerId);
  }

  private notifyRevokedPeers() {
    const gate = this.layers?.gate;
    if (!gate || !this.member) return;
    for (const p of gate.provenPeers()) {
      if (this.list.revoked(p.pk)) this.sendRevocation(gate, p.id, p.pk);
    }
  }

  private presenceState() {
    const { name, side, kind } = this.o.me;
    const { taken, working } = this.agentWork;
    return { name, side, kind, pk: this.pk, cursor: this.cursor, agent: this.agent, taken, working };
  }

  /** The guest checks the board it got: the creator from the invite, and a chain to it for us and our approver. */
  private startVerify() {
    clearTimeout(this.verifyTimer);
    this.verifyTimer = setTimeout(() => {
      if (this.joinStep.step === 'approved') this.reject();
    }, this.o.verifyMs ?? 20_000);
    this.verify();
  }

  private verify() {
    const s = this.joinStep;
    if (s.step !== 'approved') return;
    const root = rootOf(this.o.doc);
    if (root !== undefined && root !== this.o.root) return this.reject();
    if (root === this.o.root && this.list.approved(this.pk) && this.list.approved(s.byPk)) {
      clearTimeout(this.verifyTimer);
      this.joinStep = { step: 'in' };
      this.layers?.guest?.destroy();
      if (this.layers) this.layers.guest = undefined;
      this.layers?.gate.recheck();
      this.emit();
    }
  }

  private reject() {
    clearTimeout(this.verifyTimer);
    this.joinStep = { step: 'rejected' };
    void this.stop();
    this.o.onRejected?.();
    this.emit();
  }

  /** Peers seen only through others for a while: rejoin the room once; if that does not help, the network blocks it. */
  private watch(after: number) {
    const l = this.layers;
    if (!l || this.rejoining) return;
    const now = Date.now();
    const direct = new Set(l.gate.peers());
    const seen = new Set<string>();
    for (const e of l.presence.others()) {
      const st = e.state as { pk?: string; name?: string } | null;
      const key = st?.pk ?? e.id;
      seen.add(key);
      if (direct.has(e.id)) {
        this.forwardedSince.delete(key);
        if (st?.name) this.blocked.delete(st.name);
        continue;
      }
      if (!this.forwardedSince.has(key)) this.forwardedSince.set(key, now);
    }
    for (const k of [...this.forwardedSince.keys()]) if (!seen.has(k)) this.forwardedSince.delete(k);
    const stuck = [...this.forwardedSince.entries()].filter(([, t]) => now - t >= after);
    if (!stuck.length) return;
    if (now - this.lastRejoin >= after * 3) {
      void this.rejoin();
      return;
    }
    // Rejoined recently and still no direct link: say so.
    let changed = false;
    for (const e of l.presence.others()) {
      const st = e.state as { pk?: string; name?: string } | null;
      if (st?.name && stuck.some(([k]) => k === (st.pk ?? e.id)) && !this.blocked.has(st.name)) {
        this.blocked.add(st.name);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  /** Leave the room and join it again (new WebRTC links). The board copy stays. */
  async rejoin(): Promise<void> {
    if (this.rejoining || this.stopped) return;
    this.rejoining = true;
    this.lastRejoin = Date.now();
    this.forwardedSince.clear();
    try {
      await this.teardown();
      await this.connect();
    } finally {
      this.rejoining = false;
    }
  }

  private async teardown() {
    const l = this.layers;
    this.layers = undefined;
    if (!l) return;
    for (const off of l.offs) off();
    l.guest?.destroy();
    l.desk.destroy();
    l.presence.destroy();
    l.sync.destroy();
    await l.gate.leave();
  }

  setCursor(cursor: unknown) {
    this.cursor = cursor;
    this.layers?.presence.setState(this.presenceState());
  }

  /** Tell the others what this person's agent does now. Sent only when it changed. */
  setAgent(agent: PeerAgent | null) {
    if (agent === this.agent) return;
    this.agent = agent;
    this.layers?.presence.setState(this.presenceState());
    this.emit();
  }

  /** Tell the others which v2 requests this person's agent has taken, with its heartbeat notes. Sent only when it changed. */
  setAgentWork(work: PeerAgentWork | null) {
    const next = agentWorkOf(work?.taken, work?.working);
    if (JSON.stringify(next) === JSON.stringify(this.agentWork)) return;
    this.agentWork = next;
    this.layers?.presence.setState(this.presenceState());
    this.emit();
  }

  /** Change the name or side shown to others (presence only; the approved entry stays). */
  setMe(me: Partial<PeerMe>) {
    Object.assign(this.o.me, me);
    this.layers?.presence.setState(this.presenceState());
  }

  approve(pk: string): boolean {
    return this.layers?.desk.approve(pk) ?? false;
  }

  deny(pk: string): boolean {
    return this.layers?.desk.deny(pk) ?? false;
  }

  /**
   * Make a personal invite for one person: signed by this device, written into the board so the
   * members can list and cancel it. Returns the ticket for the link (the 4th part).
   */
  makeTicket(ask: TicketAsk, now = Date.now()): { tid: string; ticket: string } {
    const boardId = boardIdOf(this.o.doc);
    if (!this.member || !boardId) throw new Error('Only a person on the board can invite.');
    const t = makeTicket(this.o.device, boardId, ask, now);
    recordTicket(this.o.doc, infoOf(t, now));
    return { tid: t.tid, ticket: encodeTicket(t) };
  }

  /** Cancel a personal invite before it is used up. Any member can. */
  cancelTicket(tid: string): boolean {
    if (!this.member) return false;
    return cancelTicket(this.o.doc, tid, this.pk);
  }

  /** Take a device off the board. Any member can; the creator's device cannot be taken off. */
  revoke(pk: string): boolean {
    if (!this.member || pk === this.o.root || !membersMap(this.o.doc).has(pk)) return false;
    revokeDevice(this.o.doc, this.o.device, pk);
    return true;
  }

  /**
   * Remove a person from the board in one transaction: revokes every approved device matching
   * `name`, cancels their open personal invites, and (on v2 boards) releases any threads they
   * claimed with a system line and signed removal notes. Refuses removing self or the creator.
   */
  removePerson(name: string, now = Date.now()): boolean {
    if (!this.member) return false;
    const target = normalizeName(name).toLocaleLowerCase();
    if (!target || target === normalizeName(this.o.me.name).toLocaleLowerCase()) return false;
    const devices = this.list.list().filter((m) => m.name.toLocaleLowerCase() === target);
    if (devices.some((m) => m.pk === this.o.root || m.pk === this.pk)) return false;
    const tickets = openTickets(this.o.doc, this.list, now).filter((t) => t.name.toLocaleLowerCase() === target);
    if (devices.length === 0 && tickets.length === 0) return false;

    const displayName = devices[0]?.name ?? normalizeName(name);
    const isV2 = v2.schemaOf(this.o.doc) === v2.V2_SCHEMA;
    this.o.doc.transact(() => {
      for (const m of devices) revokeDevice(this.o.doc, this.o.device, m.pk, now);
      for (const t of tickets) cancelTicket(this.o.doc, t.tid, this.pk, now);
      if (isV2) {
        const signedClaims: { id: string; sig: string }[] = [];
        for (const [id, raw] of v2.threadsMap(this.o.doc).entries()) {
          if (!(raw instanceof Y.Map)) continue;
          const claim = raw.get('claim') as v2.Claim | null | undefined;
          if (claim?.sig && claim.person.toLocaleLowerCase() === target) signedClaims.push({ id, sig: claim.sig });
        }
        const signedLeases: { compId: string; sig: string }[] = [];
        for (const [compId, lease] of v2.leasesMap(this.o.doc).entries()) {
          if (lease?.sig && lease.person.toLocaleLowerCase() === target) signedLeases.push({ compId, sig: lease.sig });
        }
        v2.releaseClaimsOf(this.o.doc, displayName, { by: this.o.me.name, at: now });
        for (const c of signedClaims) signV2Removal(this.o.doc, this.o.device, 'claim', c.id, c.sig, now);
        for (const l of signedLeases) signV2Removal(this.o.doc, this.o.device, 'lease', l.compId, l.sig, now);
      }
    });
    return true;
  }

  get sync(): YjsSync | undefined {
    return this.layers?.sync;
  }

  get gate(): GatedTransport | undefined {
    return this.layers?.gate;
  }

  state(): PeerState {
    const l = this.layers;
    const direct = new Set(l?.gate.peers() ?? []);
    const names = new Map<string, string>();
    const online: OnlinePeer[] = [];
    for (const e of l?.presence.others() ?? []) {
      const st = e.state as Partial<OnlinePeer> & { name?: string; taken?: unknown; working?: unknown };
      if (!st?.name || !st.pk) continue;
      names.set(e.id, st.name);
      online.push({
        id: e.id,
        pk: st.pk,
        name: st.name,
        side: st.side === 'product' || st.side === 'sales' ? st.side : 'engineering',
        kind: st.kind === 'cli' ? 'cli' : 'browser',
        via: direct.has(e.id) ? null : e.via,
        cursor: st.cursor ?? null,
        agent: st.agent === 'listening' || st.agent === 'working' ? st.agent : null,
        ...(() => {
          const w = agentWorkOf(st.taken, st.working);
          return { agentTaken: w.taken, agentWorking: w.working };
        })(),
      });
    }
    for (const p of online) if (p.via !== null) p.via = names.get(p.via) ?? null;
    const memberLinks = [...direct].some((id) => {
      const pk = l?.gate.provenPk(id);
      return !!pk && this.list.approved(pk);
    });
    return {
      me: { ...this.o.me, pk: this.pk, fingerprint: fingerprint(this.pk) },
      member: this.member,
      join: this.joinStep,
      online: online.filter((p) => p.pk !== this.pk),
      members: this.list.list().map((m) => ({ ...m, fingerprint: fingerprint(m.pk) })),
      requests: (this.member ? (l?.desk.list() ?? []) : []).map((r) => ({
        ...r,
        fingerprint: fingerprint(r.pk),
        code: joinCode(r.pk, this.pk, r.memberNonce ? `${r.rid}:${r.memberNonce}` : r.rid),
      })),
      joinCodes: l?.guest?.codes() ?? [],
      closed: l?.desk.recentlyClosed() ?? [],
      blocked: [...this.blocked],
      linked: memberLinks,
      tickets: this.member ? openTickets(this.o.doc, this.list) : [],
      invitedBy: this.invitedBy,
    };
  }

  onChange(h: () => void): Unsubscribe {
    this.listeners.add(h);
    return () => this.listeners.delete(h);
  }

  private emit() {
    for (const h of this.listeners) h();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    clearInterval(this.watchdog);
    clearTimeout(this.verifyTimer);
    await this.teardown();
  }

  destroy() {
    void this.stop();
    for (const off of this.offs.splice(0)) off();
    this.stopV2Guard?.();
    this.stopV2Guard = undefined;
    this.stopV2Sign?.();
    this.stopV2Sign = undefined;
    this.guard.destroy();
    this.list.destroy();
    this.listeners.clear();
  }
}
