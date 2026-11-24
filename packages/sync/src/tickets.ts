import type * as Y from 'yjs';
import { boardIdOf, type Side } from './board-maps';
import { devicePk, fromB64url, isDevicePk, newNonce, normalizeName, signFor, toB64url, verifyFor, type DeviceKey } from './device';
import type { MemberList } from './members';

/**
 * Personal invites (design 9.1). A ticket lets one named person in with no click: the member desk
 * that gets the guest's ask checks the ticket and approves at once.
 *
 * - The ticket is signed by the device that made it (an approved member), for one board, with a
 *   number of uses and an end time. It rides in the invite link as a 4th part after `#`, so it
 *   never goes to the server that serves the app.
 * - The ticket is a bearer token: whoever has the link first can use it, once per use. If a link
 *   leaks, cancel the ticket, or revoke the device that used it.
 * - The board keeps what is needed to count and cancel, in three maps, so that two writes from two
 *   members at the same time never drop each other (a Y.Map keeps one value per key):
 *   `tickets` (tid → what the ticket says, without its signature), `ticketUses` (`tid|pk` → one
 *   use) and `ticketCancels` (tid → the cancel). Only members write the doc (the gate drops writes
 *   from devices that are not let in).
 */

const TICKET = 'agent-board/ticket/v1';
export const TICKET_USES_MAX = 50;
export const TICKET_DAYS_MAX = 30;
export const TICKET_DAYS_DEFAULT = 7;
const DAY_MS = 24 * 60 * 60_000;
const TID = /^[A-Za-z0-9_-]{8,32}$/;

export interface Ticket {
  v: 1;
  boardId: string;
  /** Random id. */
  tid: string;
  /** The person it is for, normalized. The guest can not change it. */
  name: string;
  side: Side;
  uses: number;
  /** End time, ms since 1970. */
  exp: number;
  /** The issuer's device key, hex. */
  by: string;
  sig: string;
}

/** What the board keeps about a ticket: all but the signature (a member can not use it as a link). */
export type TicketInfo = Omit<Ticket, 'sig' | 'v'> & { at: number };
export interface TicketUse {
  tid: string;
  pk: string;
  /** The member device that let it in. */
  by: string;
  at: number;
}
export interface TicketCancel {
  tid: string;
  by: string;
  at: number;
}

export const ticketsMap = (doc: Y.Doc) => doc.getMap<TicketInfo>('tickets');
export const ticketUsesMap = (doc: Y.Doc) => doc.getMap<TicketUse>('ticketUses');
export const ticketCancelsMap = (doc: Y.Doc) => doc.getMap<TicketCancel>('ticketCancels');

const isSide = (v: unknown): v is Side => v === 'product' || v === 'engineering';

function payload(t: Omit<Ticket, 'sig'>): string {
  return JSON.stringify([t.v, t.boardId, t.tid, t.name, t.side, t.uses, t.exp, t.by]);
}

export interface TicketAsk {
  name: string;
  side: Side;
  /** Default 1. */
  uses?: number;
  /** Default 7 days; at most 30. */
  expiresInMs?: number;
}

/** Check and clean what a person asked for. Throws with plain words. */
export function ticketTerms(a: TicketAsk): { name: string; side: Side; uses: number; ms: number } {
  const name = normalizeName(a.name);
  if (!name) throw new Error('Give the name of the person the invite is for.');
  if (!isSide(a.side)) throw new Error('The side must be product or engineering.');
  const uses = a.uses ?? 1;
  if (!Number.isInteger(uses) || uses < 1 || uses > TICKET_USES_MAX) throw new Error(`Uses must be a whole number from 1 to ${TICKET_USES_MAX}.`);
  const ms = a.expiresInMs ?? TICKET_DAYS_DEFAULT * DAY_MS;
  if (!Number.isFinite(ms) || ms <= 0 || ms > TICKET_DAYS_MAX * DAY_MS) throw new Error(`An invite can last at most ${TICKET_DAYS_MAX} days.`);
  return { name, side: a.side, uses, ms };
}

/** Make and sign a ticket. It does not write the board: see `recordTicket`. */
export function makeTicket(device: DeviceKey, boardId: string, ask: TicketAsk, now = Date.now()): Ticket {
  const { name, side, uses, ms } = ticketTerms(ask);
  // Hex: an id never starts with '-', so `invite --cancel <id>` reads it as a value.
  const tid = newNonce().slice(0, 16);
  const body: Omit<Ticket, 'sig'> = { v: 1, boardId, tid, name, side, uses, exp: now + ms, by: devicePk(device) };
  return { ...body, sig: signFor(device, TICKET, payload(body)) };
}

/** The ticket as the 4th part of an invite link (base64url of JSON). */
export function encodeTicket(t: Ticket): string {
  return toB64url(new TextEncoder().encode(JSON.stringify(t)));
}

/** Read a ticket's shape (not its signature). Null when it is not one. */
export function decodeTicket(text: unknown): Ticket | null {
  if (typeof text !== 'string' || text.length > 2000) return null;
  const bytes = fromB64url(text);
  if (!bytes) return null;
  try {
    const t = JSON.parse(new TextDecoder().decode(bytes)) as Partial<Ticket>;
    if (!t || t.v !== 1 || typeof t.boardId !== 'string' || typeof t.tid !== 'string' || !TID.test(t.tid)) return null;
    if (typeof t.name !== 'string' || !t.name || normalizeName(t.name) !== t.name || !isSide(t.side)) return null;
    if (!Number.isInteger(t.uses) || t.uses! < 1 || t.uses! > TICKET_USES_MAX || !Number.isFinite(t.exp)) return null;
    if (!isDevicePk(t.by) || typeof t.sig !== 'string') return null;
    return { v: 1, boardId: t.boardId, tid: t.tid, name: t.name, side: t.side, uses: t.uses!, exp: t.exp!, by: t.by, sig: t.sig };
  } catch {
    return null;
  }
}

export function ticketSigOk(t: Ticket): boolean {
  return verifyFor(t.by, TICKET, payload(t), t.sig);
}

export function infoOf(t: Ticket, at: number): TicketInfo {
  return { boardId: t.boardId, tid: t.tid, name: t.name, side: t.side, uses: t.uses, exp: t.exp, by: t.by, at };
}

/** Write what a ticket says into the board, so members can list and cancel it. */
export function recordTicket(doc: Y.Doc, info: TicketInfo): void {
  if (!ticketsMap(doc).has(info.tid)) ticketsMap(doc).set(info.tid, info);
}

export function cancelTicket(doc: Y.Doc, tid: string, by: string, now = Date.now()): boolean {
  if (!ticketsMap(doc).has(tid) || ticketCancelsMap(doc).has(tid)) return false;
  ticketCancelsMap(doc).set(tid, { tid, by, at: now });
  return true;
}

/** Devices that used a ticket. */
export function usedBy(doc: Y.Doc, tid: string): string[] {
  const out: string[] = [];
  for (const u of ticketUsesMap(doc).values()) if (u && u.tid === tid) out.push(u.pk);
  return out;
}

/** The ticket a device came in with, if any. */
export function ticketOfDevice(doc: Y.Doc, pk: string): TicketInfo | undefined {
  for (const u of ticketUsesMap(doc).values()) if (u && u.pk === pk) return ticketsMap(doc).get(u.tid);
  return undefined;
}

export type TicketCheck = { ok: true; ticket: Ticket } | { ok: false; why: 'shape' | 'board' | 'signature' | 'issuer' | 'expired' | 'cancelled' | 'used up' };

/** May this ticket let device `pk` in now? */
export function checkTicket(doc: Y.Doc, list: MemberList, raw: unknown, pk: string, now = Date.now()): TicketCheck {
  const t = decodeTicket(raw);
  if (!t) return { ok: false, why: 'shape' };
  if (t.boardId !== boardIdOf(doc)) return { ok: false, why: 'board' };
  if (!ticketSigOk(t)) return { ok: false, why: 'signature' };
  if (!list.approved(t.by)) return { ok: false, why: 'issuer' };
  if (now >= t.exp) return { ok: false, why: 'expired' };
  if (ticketCancelsMap(doc).has(t.tid)) return { ok: false, why: 'cancelled' };
  const used = usedBy(doc, t.tid);
  if (!used.includes(pk) && used.length >= t.uses) return { ok: false, why: 'used up' };
  return { ok: true, ticket: t };
}

/** Write one use of a ticket (with what it says, if the board did not have it yet). */
export function spendTicket(doc: Y.Doc, t: Ticket, pk: string, by: string, now = Date.now()): void {
  doc.transact(() => {
    recordTicket(doc, infoOf(t, now));
    ticketUsesMap(doc).set(`${t.tid}|${pk}`, { tid: t.tid, pk, by, at: now });
  });
}

export interface OpenTicket {
  tid: string;
  name: string;
  side: Side;
  usesLeft: number;
  exp: number;
  /** The issuer's name, if it is on the list. */
  byName: string | null;
}

/** Tickets that can still let someone in: not cancelled, not expired, not used up. Newest first. */
export function openTickets(doc: Y.Doc, list: MemberList, now = Date.now()): OpenTicket[] {
  const boardId = boardIdOf(doc);
  const cancels = ticketCancelsMap(doc);
  const out: (OpenTicket & { at: number })[] = [];
  for (const t of ticketsMap(doc).values()) {
    if (!t || t.boardId !== boardId || cancels.has(t.tid) || now >= t.exp) continue;
    const usesLeft = t.uses - usedBy(doc, t.tid).length;
    if (usesLeft <= 0) continue;
    out.push({ tid: t.tid, name: t.name, side: t.side, usesLeft, exp: t.exp, byName: list.entry(t.by)?.name ?? null, at: t.at });
  }
  return out.sort((a, b) => b.at - a.at).map(({ at: _at, ...t }) => t);
}

/** "7d", "12h", "30m" or a number of days: milliseconds. Null when it is not one of these. */
export function parseDuration(text: string): number | null {
  const m = /^(\d+)\s*([dhm]?)$/.exec(text.trim());
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] === 'h' ? 60 * 60_000 : m[2] === 'm' ? 60_000 : DAY_MS;
  return n * unit;
}
