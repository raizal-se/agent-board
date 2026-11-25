import type * as Y from 'yjs';
import type { PersonSide } from './index';
import type { Person } from './native';

/**
 * People and devices on a shared board (design 9 and 10).
 *
 * - `members`: the approved devices, keyed by device key (hex). Each entry is signed by the member
 *   that approved it; the first device (the board's creator) approves itself. The list travels with
 *   the board, so an approved device rejoins with no prompt.
 * - `revoked`: devices a member took off the board. A revoked device gets no more updates.
 * - `retired`: an owner's signed note that it removed one of its file blocks for good.
 *
 * The signatures are made and checked in the sync package; this file only holds the shapes.
 */

export type DeviceKind = 'cli' | 'browser';

export interface Member {
  /** Device key, hex. */
  pk: string;
  /** The person's name, normalized. Two devices of one person share it. */
  name: string;
  side: PersonSide;
  kind: DeviceKind;
  /** Device key of the member that approved it; null for the board's creator. */
  by: string | null;
  at: number;
  /** Signature of the approver over the entry without `sig`. */
  sig: string;
}

export interface Revocation {
  pk: string;
  by: string;
  at: number;
  sig: string;
}

/** The owner removed a file block for good. Key: item id. */
export interface Retired {
  id: string;
  owner: string;
  device: string;
  at: number;
  sig: string;
}

export function membersMap(doc: Y.Doc): Y.Map<Member> {
  return doc.getMap<Member>('members');
}

export function revokedMap(doc: Y.Doc): Y.Map<Revocation> {
  return doc.getMap<Revocation>('revoked');
}

export function retiredMap(doc: Y.Doc): Y.Map<Retired> {
  return doc.getMap<Retired>('retired');
}

export function isRevoked(doc: Y.Doc, pk: string): boolean {
  return revokedMap(doc).has(pk);
}

/** Approved devices that are not revoked, oldest first. */
export function activeMembers(doc: Y.Doc): Member[] {
  const revoked = revokedMap(doc);
  return [...membersMap(doc).values()]
    .filter((m) => !!m && typeof m.pk === 'string' && !revoked.has(m.pk))
    .sort((a, b) => a.at - b.at || a.pk.localeCompare(b.pk));
}

/** The people on the board: one entry per name, with the side of their first device. */
export function peopleOf(doc: Y.Doc): Person[] {
  const seen = new Map<string, Person>();
  for (const m of activeMembers(doc)) if (!seen.has(m.name)) seen.set(m.name, { name: m.name, side: m.side });
  return [...seen.values()];
}

/**
 * `peer` once a second person is on the board: then a slice needs a ✓ of the product side and
 * a ✓ of the engineering side. A board with one person (or none, a solo board) keeps one accept.
 */
export function boardModeOf(doc: Y.Doc): 'solo' | 'peer' {
  return peopleOf(doc).length >= 2 ? 'peer' : 'solo';
}
