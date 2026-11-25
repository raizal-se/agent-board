import type * as Y from 'yjs';
import type { PersonSide } from './index';
import type { Person } from './native';

/**
 * The fun vote (docs/why.md, "The test"): after a session each person answers "Was that fun? 1 to
 * 5". A 3 or lower means a step is boring: find it and fix it.
 *
 * - One vote per person per round. A person may change it. Agents do not vote: they never write
 *   the doc. Sales votes.
 * - Rounds are per feature frame, numbered from 1. A person starts a new round for the next
 *   session. Old rounds stay in the doc and in board.json.
 *
 * `funRounds`: key `<frame>|<n>`, when a round started and who started it. Two people who start
 *   round n at the same time write the same key, so there is still one round n.
 * `funVotes`: key `<frame>|<n>|<name>`, one entry per person per round.
 */

export type FunScore = 1 | 2 | 3 | 4 | 5;

export interface FunRound {
  frame: string;
  n: number;
  at: number;
  by: string;
}

export interface FunVote {
  frame: string;
  round: number;
  name: string;
  side: PersonSide;
  score: FunScore;
  at: number;
}

export interface FunRoundView {
  n: number;
  /** When it started: the round entry, else the first vote. Null for a round with no votes yet. */
  at: number | null;
  by: string | null;
  votes: FunVote[];
  count: number;
  /** The mean score, to one decimal. Null with no votes. */
  average: number | null;
  /** The average is 3 or lower: a step was boring. */
  boring: boolean;
}

export interface FunView {
  frame: string;
  /** The round people vote in now. */
  current: FunRoundView;
  /** Every round, oldest first. The last one is `current`. */
  rounds: FunRoundView[];
}

export const BORING_AT = 3;
export const BORING_TEXT = 'Something was boring. Find the step and fix it.';

export function funRoundsMap(doc: Y.Doc): Y.Map<FunRound> {
  return doc.getMap<FunRound>('funRounds');
}

export function funVotesMap(doc: Y.Doc): Y.Map<FunVote> {
  return doc.getMap<FunVote>('funVotes');
}

export const isFunScore = (v: unknown): v is FunScore => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5;

/** The round people vote in now: the newest round of the frame, or 1. */
export function currentFunRound(doc: Y.Doc, frame: string): number {
  let n = 1;
  for (const r of funRoundsMap(doc).values()) if (r && r.frame === frame && r.n > n) n = r.n;
  return n;
}

/** A person votes in the current round, or changes their vote. False for a score that is not 1 to 5. */
export function voteFun(doc: Y.Doc, frame: string, score: number, opts: { by: Person; now?: number }): boolean {
  if (!isFunScore(score)) return false;
  const n = currentFunRound(doc, frame);
  const at = opts.now ?? Date.now();
  doc.transact(() => {
    const key = `${frame}|${n}`;
    if (!funRoundsMap(doc).has(key)) funRoundsMap(doc).set(key, { frame, n, at, by: opts.by.name });
    funVotesMap(doc).set(`${frame}|${n}|${opts.by.name}`, { frame, round: n, name: opts.by.name, side: opts.by.side, score, at });
  });
  return true;
}

/** A person takes back their vote in the current round. */
export function unvoteFun(doc: Y.Doc, frame: string, opts: { by: Person }): boolean {
  const key = `${frame}|${currentFunRound(doc, frame)}|${opts.by.name}`;
  if (!funVotesMap(doc).has(key)) return false;
  funVotesMap(doc).delete(key);
  return true;
}

/** A person starts a new round, for the next session. Null when the current round has no votes. */
export function startFunRound(doc: Y.Doc, frame: string, opts: { by: Person; now?: number }): number | null {
  const now = currentFunRound(doc, frame);
  if (funOf(doc, frame).current.count === 0) return null;
  const n = now + 1;
  funRoundsMap(doc).set(`${frame}|${n}`, { frame, n, at: opts.now ?? Date.now(), by: opts.by.name });
  return n;
}

export function roundView(n: number, round: FunRound | undefined, votes: readonly FunVote[]): FunRoundView {
  const list = [...votes].sort((a, b) => a.at - b.at || a.name.localeCompare(b.name));
  const sum = list.reduce((s, v) => s + v.score, 0);
  const average = list.length ? Math.round((sum / list.length) * 10) / 10 : null;
  return {
    n,
    at: round?.at ?? list[0]?.at ?? null,
    by: round?.by ?? null,
    votes: list,
    count: list.length,
    average,
    boring: average !== null && average <= BORING_AT,
  };
}

/** The rounds of a frame with their votes, count and average. */
export function funOf(doc: Y.Doc, frame: string): FunView {
  const rounds = new Map<number, FunRound>();
  for (const r of funRoundsMap(doc).values()) if (r && r.frame === frame && Number.isInteger(r.n) && r.n >= 1) rounds.set(r.n, r);
  const votes = new Map<number, FunVote[]>();
  for (const v of funVotesMap(doc).values()) {
    if (!v || v.frame !== frame || !isFunScore(v.score)) continue;
    votes.set(v.round, [...(votes.get(v.round) ?? []), v]);
  }
  const current = currentFunRound(doc, frame);
  const ns = [...new Set([...rounds.keys(), ...votes.keys(), current])].filter((n) => n >= 1 && n <= current).sort((a, b) => a - b);
  const list = ns.map((n) => roundView(n, rounds.get(n), votes.get(n) ?? []));
  return { frame, current: list.at(-1)!, rounds: list };
}

/** The score this person gave in the current round, or null. */
export function myFunVote(fun: FunView, name: string): FunScore | null {
  return fun.current.votes.find((v) => v.name === name)?.score ?? null;
}
