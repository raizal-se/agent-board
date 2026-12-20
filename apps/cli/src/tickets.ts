import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  cancelTicket,
  devicePk,
  encodeTicket,
  infoOf,
  inviteUrl,
  makeTicket,
  MemberList,
  openTickets,
  parseDuration,
  recordTicket,
  ticketsMap,
  type DeviceKey,
  type OpenTicket,
  type Side,
  type TicketInfo,
} from '@agent-board/sync/peer';
import type * as Y from 'yjs';
import { inviteFolder } from './commands';
import { loadOrCreateDevice } from './network';
import { DOC_FILE, loadDoc, STATE_DIR } from './store';

/**
 * Personal invites from the CLI (design 9.1). `agent-board invite --for` runs while `watch` may
 * hold the board, so it does not write the board file. It writes what it made and what it
 * cancelled into `.agent-board/tickets.json`; `watch` puts that into the board within 2 s (the same
 * hand-off as `network.json`). The file has no signatures: it can not be used as a link.
 */
export const TICKETS_FILE = 'tickets.json';

interface Outbox {
  issued: TicketInfo[];
  cancels: { tid: string; at: number }[];
}

const outboxFile = (folder: string) => join(folder, STATE_DIR, TICKETS_FILE);

export function loadOutbox(folder: string): Outbox {
  try {
    const v = JSON.parse(readFileSync(outboxFile(folder), 'utf8')) as Partial<Outbox>;
    return { issued: Array.isArray(v.issued) ? v.issued : [], cancels: Array.isArray(v.cancels) ? v.cancels : [] };
  } catch {
    return { issued: [], cancels: [] };
  }
}

function saveOutbox(folder: string, box: Outbox, now: number) {
  // Expired tickets need no more hand-off.
  const issued = box.issued.filter((t) => t.exp > now);
  const live = new Set(issued.map((t) => t.tid));
  const out: Outbox = { issued, cancels: box.cancels.filter((c) => live.has(c.tid)) };
  mkdirSync(join(folder, STATE_DIR), { recursive: true });
  writeFileSync(outboxFile(folder), `${JSON.stringify(out, null, 2)}\n`, { mode: 0o600 });
}

/** Put the tickets made and cancelled by `invite` into the board. `watch` runs it every 2 s. */
export function applyOutbox(doc: Y.Doc, folder: string, device: DeviceKey): boolean {
  if (!existsSync(outboxFile(folder))) return false;
  const box = loadOutbox(folder);
  let changed = false;
  doc.transact(() => {
    for (const t of box.issued) {
      if (!ticketsMap(doc).has(t.tid)) {
        recordTicket(doc, t);
        changed = true;
      }
    }
    for (const c of box.cancels) if (cancelTicket(doc, c.tid, devicePk(device), c.at)) changed = true;
  });
  return changed;
}

/** The saved board with the outbox on top: what `--list` and `--cancel` read. */
function boardView(folder: string, root: string, device: DeviceKey) {
  const doc = loadDoc(join(folder, STATE_DIR, DOC_FILE));
  applyOutbox(doc, folder, device);
  const list = new MemberList(doc, () => root);
  return { doc, list, done: () => (list.destroy(), doc.destroy()) };
}

export interface TicketFlags {
  appUrl?: string;
  forName: string;
  side?: string;
  uses?: string;
  expires?: string;
  device?: () => DeviceKey;
  now?: number;
}

/** `agent-board invite <folder> --for <name> --side <side>`: a link for one person. */
export function inviteTicket(folder: string, f: TicketFlags): { link: string; tid: string; ticket: OpenTicket } {
  const now = f.now ?? Date.now();
  if (f.side !== 'product' && f.side !== 'engineering' && f.side !== 'qa' && f.side !== 'sales') {
    throw new Error('Say the side of the person: --side product, --side engineering, --side qa or --side sales.');
  }
  const uses = f.uses === undefined ? undefined : Number(f.uses);
  const ms = f.expires === undefined ? undefined : parseDuration(f.expires);
  if (ms === null) throw new Error(`Bad --expires: ${f.expires}. Use for example 7d or 12h.`);
  const getDevice = f.device ?? loadOrCreateDevice;
  const { cfg } = inviteFolder(folder, { appUrl: f.appUrl, device: getDevice });
  const device = getDevice();
  const pk = devicePk(device);
  const view = boardView(folder, cfg.root, device);
  try {
    // The creator is on the list from its first `watch`; another device must be on it already.
    if (pk !== cfg.root && !view.list.approved(pk)) throw new Error('This device is not on the board yet. A member must let it in before it can invite.');
  } finally {
    view.done();
  }
  const t = makeTicket(device, cfg.boardId, { name: f.forName, side: f.side as Side, uses, expiresInMs: ms }, now);
  const box = loadOutbox(folder);
  box.issued.push(infoOf(t, now));
  saveOutbox(folder, box, now);
  const link = inviteUrl(cfg.appUrl, { boardId: cfg.boardId, secret: cfg.secret, root: cfg.root, ticket: encodeTicket(t) });
  return { link, tid: t.tid, ticket: { tid: t.tid, name: t.name, side: t.side, usesLeft: t.uses, exp: t.exp, byName: null } };
}

/** `agent-board invite <folder> --list`: the personal invites that can still let someone in. */
export function listTickets(folder: string, opts: { device?: () => DeviceKey; now?: number } = {}): OpenTicket[] {
  const { cfg } = inviteFolder(folder, { device: opts.device });
  const view = boardView(folder, cfg.root, (opts.device ?? loadOrCreateDevice)());
  try {
    return openTickets(view.doc, view.list, opts.now ?? Date.now());
  } finally {
    view.done();
  }
}

/** `agent-board invite <folder> --cancel <id>`: the link stops working. `watch` tells the others. */
export function cancelTicketCli(folder: string, tid: string, opts: { device?: () => DeviceKey; now?: number } = {}): OpenTicket {
  const now = opts.now ?? Date.now();
  const hit = listTickets(folder, { ...opts, now }).find((t) => t.tid === tid);
  if (!hit) throw new Error(`No open invite with id ${tid}. See them with: agent-board invite <folder> --list`);
  const box = loadOutbox(folder);
  // A ticket made in a page is in the board only: put what it says in the hand-off too.
  if (!box.issued.some((t) => t.tid === tid)) {
    const doc = loadDoc(join(folder, STATE_DIR, DOC_FILE));
    const info = ticketsMap(doc).get(tid);
    doc.destroy();
    if (info) box.issued.push(info);
  }
  box.cancels.push({ tid, at: now });
  saveOutbox(folder, box, now);
  return hit;
}

/** One line of `--list`. */
export function ticketLine(t: OpenTicket, now = Date.now()): string {
  const days = Math.max(0, (t.exp - now) / 86_400_000);
  const left = days >= 1 ? `${Math.ceil(days)}d` : `${Math.max(1, Math.ceil(days * 24))}h`;
  return `${t.tid}  ${t.name} (${t.side})  ${t.usesLeft} ${t.usesLeft === 1 ? 'use' : 'uses'} left  ends in ${left} (${new Date(t.exp).toISOString().slice(0, 16).replace('T', ' ')} UTC)`;
}
