import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { lvCat } from './device';

const JOIN_CODE = 'agent-board/join-code/v1';

/**
 * A 3-digit code ("000"–"999") shown on both the guest's screen and the member's screen
 * so they can read it out on a call before approving (brief section 12, decision 7).
 */
export function joinCode(guestPk: string, memberPk: string, nonce: string): string {
  const digest = sha256(lvCat(utf8ToBytes(JOIN_CODE), utf8ToBytes(guestPk), utf8ToBytes(memberPk), utf8ToBytes(nonce)));
  const n = new DataView(digest.buffer, digest.byteOffset, digest.byteLength).getUint32(0) % 1000;
  return String(n).padStart(3, '0');
}
