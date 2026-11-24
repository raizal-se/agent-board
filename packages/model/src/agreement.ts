import type { Accept } from './native';

/**
 * Who must accept. `solo`: one person on their own board, one accept is enough. `peer`: one
 * product person and one engineer (design 16.6), for a board with more than one person.
 */
export type AgreeMode = 'solo' | 'peer';

export function isAgreed(accepts: readonly Accept[], mode: AgreeMode): boolean {
  if (mode === 'solo') return accepts.length > 0;
  return accepts.some((a) => a.side === 'product') && accepts.some((a) => a.side === 'engineering');
}
