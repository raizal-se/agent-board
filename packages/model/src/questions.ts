import type * as Y from 'yjs';
import { ownerSideOf } from './area';
import type { PersonSide, Side } from './index';
import { fileItems, type FileItem } from './items';
import type { Person } from './native';
import { activeHomework, homeworkMap, type Homework } from './homework';
import { boardModeOf } from './people';
import { cannotAnswerReason } from './roles';
import { frameSlices, isProposalFile, resolveSlice, type Slice } from './slices';

/**
 * Questions and answers (design 16.4). A question belongs to a slice (or to Unsorted), is for one
 * side, and while it is open it blocks agreement on its slice.
 *
 * - An agent asks in the front matter of its file (`questions:`). Such a question is not stored: it
 *   comes from the file, so only the file's owner can change it (the owner check covers file items).
 *   The id is a hash of the file path and the text. If the agent removes an open question from the
 *   file, the question is withdrawn: it is gone.
 * - A person asks in the page: stored in `questions`.
 * - The agent of the side a question is for may suggest an answer in its file (`answers:`).
 * - Only a person closes a question: an answer of their own, or Accept on a suggestion. A person on
 *   the asking side may reopen it with a follow-up. Answers and follow-ups are entries in
 *   `answers`, one entry each (two people at once both keep theirs). Each entry keeps a copy of the
 *   question, so once a person has answered, a change to the file does not change the question.
 * - At most 3 open questions show for each agent in each slice; the others are queued.
 *
 * People's questions and the entries are people's items: any approved member may change them.
 */

export const OPEN_LIMIT = 3;

export type QuestionFrom =
  | { kind: 'agent'; owner: string; side: Side; item: string; path: string }
  /** A person of any side asks, sales too. */
  | { kind: 'person'; name: string; side: PersonSide };

/** What a question says and who asked it. */
export interface QuestionText {
  id: string;
  frame: string;
  /** The slice id it was asked in, as named (before merges). Null: Unsorted. */
  slice: string | null;
  to: Side;
  ask: string;
  from: QuestionFrom;
}

/** A question a person asked in the page. */
export interface PersonQuestion extends QuestionText {
  at: number;
  /** The asker took it back while it was open. */
  withdrawn?: { by: string; at: number };
}

/** An answer or a follow-up. The last entry decides: an answer closes, a follow-up opens again. */
export interface AnswerEntry {
  id: string;
  question: string;
  kind: 'answer' | 'follow-up';
  text: string;
  by: string;
  /** An answer comes from the side the question is for; a follow-up from the asking side (sales too). */
  side: PersonSide;
  at: number;
  /** An accepted suggestion: the agent's person and the file it came from. */
  suggested?: { owner: string; item: string; path: string };
  /** The question as it was when this entry was made. */
  asked: QuestionText;
}

export type QuestionState = 'open' | 'queued' | 'answered';

export interface Suggestion {
  text: string;
  owner: string;
  item: string;
  path: string;
}

export interface Question extends QuestionText {
  /** The live slice it is in now (after merges), or null for Unsorted. */
  sliceNow: string | null;
  state: QuestionState;
  /** Answers and follow-ups, oldest first. */
  history: AnswerEntry[];
  /** The answer that closed it, while it is answered. */
  answer: AnswerEntry | null;
  /** The follow-up that opened it again, while it is open after one. */
  followUp: AnswerEntry | null;
  /** Suggested answers from the agents of the side it is for, while it is open. */
  suggestions: Suggestion[];
  /** When it was asked: the file's last save for an agent's question that nobody answered yet. */
  at: number;
  /** The name on it while it is open and not answered since (homework.ts). */
  homework: Homework | null;
}

export function questionsMap(doc: Y.Doc): Y.Map<PersonQuestion> {
  return doc.getMap<PersonQuestion>('questions');
}

export function answersMap(doc: Y.Doc): Y.Map<AnswerEntry> {
  return doc.getMap<AnswerEntry>('answers');
}

const rid = (p: string) => `${p}${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
const byTime = (a: AnswerEntry, b: AnswerEntry) => a.at - b.at || a.id.localeCompare(b.id);

/** What `questionsOf` works from: plain values, so the page, the CLI and tests share it. */
export interface QuestionWorld {
  files: readonly FileItem[];
  people: readonly PersonQuestion[];
  entries: readonly AnswerEntry[];
  slices: readonly Slice[];
  ownerSide: (owner: string) => Side;
  /** The names on questions, by question id. */
  homework?: ReadonlyMap<string, Homework>;
}

export function questionWorld(doc: Y.Doc, frame: string): QuestionWorld {
  return {
    files: fileItems(doc).filter((f) => f.frame === frame),
    people: [...questionsMap(doc).values()].filter((q) => q && q.frame === frame),
    entries: [...answersMap(doc).values()].filter((e) => e && e.asked?.frame === frame),
    slices: frameSlices(doc, frame, { all: true }),
    ownerSide: (owner) => ownerSideOf(doc, owner),
    homework: new Map([...homeworkMap(doc).entries()].filter(([, h]) => h && h.frame === frame)),
  };
}

/** Every question of a frame that is not withdrawn: open, queued and answered. */
export function questionsOf(w: QuestionWorld): Question[] {
  const live = new Map<string, { q: QuestionText; at: number; rank: number }>();
  let rank = 0;
  const files = [...w.files].filter((f) => !f.gone && !isProposalFile(f)).sort((a, b) => a.path.localeCompare(b.path));
  for (const f of files) {
    for (const fq of f.flow?.questions ?? []) {
      if (live.has(fq.id)) continue;
      const from: QuestionFrom = { kind: 'agent', owner: f.owner, side: w.ownerSide(f.owner), item: f.id, path: f.path };
      live.set(fq.id, { q: { id: fq.id, frame: f.frame, slice: f.flow?.slice ?? null, to: fq.to, ask: fq.ask, from }, at: f.updatedAt, rank: rank++ });
    }
  }
  for (const p of w.people) {
    if (p.withdrawn) continue;
    const { at: _at, withdrawn: _w, ...q } = p;
    live.set(p.id, { q, at: p.at, rank: rank++ });
  }
  const entries = new Map<string, AnswerEntry[]>();
  for (const e of [...w.entries].sort(byTime)) entries.set(e.question, [...(entries.get(e.question) ?? []), e]);
  const withdrawnPeople = new Set(w.people.filter((p) => p.withdrawn).map((p) => p.id));

  const out: Question[] = [];
  const ids = new Set([...live.keys(), ...entries.keys()]);
  for (const id of ids) {
    if (withdrawnPeople.has(id)) continue;
    const history = entries.get(id) ?? [];
    const first = history[0];
    // Once a person answered, the question is the copy in the entries, whatever the file says now.
    const text = first ? first.asked : live.get(id)!.q;
    const last = history.at(-1);
    const answered = last?.kind === 'answer';
    const prior = new Set(history.filter((e) => e.kind === 'answer').map((e) => e.text));
    const suggestions: Suggestion[] = answered
      ? []
      : files
          .filter((f) => w.ownerSide(f.owner) === text.to)
          .flatMap((f) => (f.flow?.answers ?? []).filter((a) => a.question === id && !prior.has(a.text)).map((a) => ({ text: a.text, owner: f.owner, item: f.id, path: f.path })));
    out.push({
      ...text,
      sliceNow: resolveSlice(w.slices, text.slice),
      state: answered ? 'answered' : 'open',
      history,
      answer: answered ? last : null,
      followUp: !answered && last?.kind === 'follow-up' ? last : null,
      suggestions,
      at: first ? Math.min(first.at, live.get(id)?.at ?? first.at) : live.get(id)!.at,
      homework: activeHomework(w.homework?.get(id), { state: answered ? 'answered' : 'open', history }),
    });
  }
  const rankOf = (q: Question) => live.get(q.id)?.rank ?? -1;
  out.sort((a, b) => a.at - b.at || rankOf(a) - rankOf(b) || a.id.localeCompare(b.id));

  // At most OPEN_LIMIT open questions show for each agent in each slice; reopened ones show first.
  const groups = new Map<string, Question[]>();
  for (const q of out) {
    if (q.state !== 'open' || q.from.kind !== 'agent') continue;
    const key = `${q.from.owner}\u0000${q.sliceNow ?? ''}`;
    groups.set(key, [...(groups.get(key) ?? []), q]);
  }
  for (const list of groups.values()) {
    // File order (path, then place in the file), so a save does not move a question in or out of view.
    const inFile = (a: Question, b: Question) => rankOf(a) - rankOf(b);
    const ordered = [...list.filter((q) => q.followUp).sort(inFile), ...list.filter((q) => !q.followUp).sort(inFile)];
    for (const q of ordered.slice(OPEN_LIMIT)) q.state = 'queued';
  }
  return out;
}

export function frameQuestions(doc: Y.Doc, frame: string): Question[] {
  return questionsOf(questionWorld(doc, frame));
}

/** A question of any frame by id. */
export function questionById(doc: Y.Doc, id: string): Question | undefined {
  const frames = new Set<string>();
  const pq = questionsMap(doc).get(id);
  if (pq) frames.add(pq.frame);
  for (const e of answersMap(doc).values()) if (e?.question === id) frames.add(e.asked.frame);
  for (const f of fileItems(doc)) if (f.flow?.questions.some((q) => q.id === id)) frames.add(f.frame);
  for (const frame of frames) {
    const q = frameQuestions(doc, frame).find((x) => x.id === id);
    if (q) return q;
  }
  return undefined;
}

/** Open or queued: it blocks agreement on its slice. */
export const isOpen = (q: Pick<Question, 'state'>) => q.state !== 'answered';

/** The side that asked: a follow-up comes from there. */
export const askingSide = (q: Pick<QuestionText, 'from'>): PersonSide => q.from.side;

/** A person asks a question in the page. Returns its id, or null for empty text. */
export function askQuestion(doc: Y.Doc, opts: { frame: string; slice: string | null; to: Side; ask: string; by: Person; now?: number }): string | null {
  const ask = opts.ask.replace(/\s+/g, ' ').trim();
  if (!ask) return null;
  const id = rid('q-p');
  questionsMap(doc).set(id, {
    id,
    frame: opts.frame,
    slice: opts.slice,
    to: opts.to,
    ask,
    from: { kind: 'person', name: opts.by.name, side: opts.by.side },
    at: opts.now ?? Date.now(),
  });
  return id;
}

/** The person who asked takes back an open question. */
export function withdrawQuestion(doc: Y.Doc, id: string, opts: { by: Person; now?: number }): boolean {
  const p = questionsMap(doc).get(id);
  const q = questionById(doc, id);
  if (!p || p.withdrawn || p.from.kind !== 'person' || p.from.name !== opts.by.name || !q || !isOpen(q)) return false;
  questionsMap(doc).set(id, { ...p, withdrawn: { by: opts.by.name, at: opts.now ?? Date.now() } });
  return true;
}

function addEntry(doc: Y.Doc, q: Question, e: Omit<AnswerEntry, 'id' | 'question' | 'asked'>): string {
  const id = rid('a_');
  const { sliceNow: _s, state: _st, history: _h, answer: _a, followUp: _f, suggestions: _g, at: _at, homework: _hw, ...asked } = q;
  answersMap(doc).set(id, { id, question: q.id, asked, ...e });
  return id;
}

/** On a peer board only a person of the side a question is for may answer it. A solo board has one person. Sales never answers. */
function mayAnswer(doc: Y.Doc, q: Question, by: Person, mode?: 'solo' | 'peer') {
  return cannotAnswerReason(by, q.to, mode ?? boardModeOf(doc)) === null;
}

/** A person answers an open question with their own text: it is answered. */
export function answerQuestion(doc: Y.Doc, id: string, opts: { by: Person; text: string; mode?: 'solo' | 'peer'; now?: number }): string | null {
  const text = opts.text.trim();
  const q = questionById(doc, id);
  if (!text || !q || !isOpen(q) || !mayAnswer(doc, q, opts.by, opts.mode)) return null;
  return addEntry(doc, q, { kind: 'answer', text, by: opts.by.name, side: opts.by.side, at: opts.now ?? Date.now() });
}

/** "Accept" on a suggested answer: it becomes the answer, by this person. The first suggestion when no file is given. */
export function acceptSuggestion(doc: Y.Doc, id: string, opts: { by: Person; item?: string; mode?: 'solo' | 'peer'; now?: number }): string | null {
  const q = questionById(doc, id);
  const s = q?.suggestions.find((x) => !opts.item || x.item === opts.item);
  if (!q || !s || !isOpen(q) || !mayAnswer(doc, q, opts.by, opts.mode)) return null;
  return addEntry(doc, q, {
    kind: 'answer',
    text: s.text,
    by: opts.by.name,
    side: opts.by.side,
    at: opts.now ?? Date.now(),
    suggested: { owner: s.owner, item: s.item, path: s.path },
  });
}

/** A person on the asking side reopens an answered question with a follow-up. */
export function followUpQuestion(doc: Y.Doc, id: string, opts: { by: Person; text: string; mode?: 'solo' | 'peer'; now?: number }): string | null {
  const text = opts.text.trim();
  const q = questionById(doc, id);
  if (!text || !q || q.state !== 'answered') return null;
  if ((opts.mode ?? boardModeOf(doc)) === 'peer' && opts.by.side !== askingSide(q)) return null;
  return addEntry(doc, q, { kind: 'follow-up', text, by: opts.by.name, side: opts.by.side, at: opts.now ?? Date.now() });
}
