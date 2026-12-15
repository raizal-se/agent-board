import type { Claim } from '../types';

/**
 * Deterministic winner when two people pick up the same thread offline (docs/v2-brief.md section 8).
 * Earlier `at` wins; a tie breaks by the lower `device` string (code-unit order, locale-independent).
 */
export function resolveClaim(a: Claim, b: Claim): Claim {
  if (a.at !== b.at) return a.at < b.at ? a : b;
  if (a.device !== b.device) return a.device < b.device ? a : b;
  return a.person <= b.person ? a : b;
}

/** Notice shown to the person whose concurrent claim lost. */
export function lostClaimMessage(winner: Claim): string {
  return `${winner.person} picked this up first`;
}
