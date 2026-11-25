import type * as Y from 'yjs';
import type { Person } from './native';
import { peopleOf } from './people';
import { isOpen, questionById, type Question } from './questions';

/**
 * Homework (docs/how-we-work.md, "After the session"): a question still open after the session gets
 * one name on it, to be answered before the next session.
 *
 * - Any person may put one name on an open question: a person on the side the question is for.
 *   Changing or removing the name is allowed.
 * - When the question is answered, the homework ends. A follow-up opens the question again with no
 *   name on it: the old name was for the old answer.
 *
 * `homework`: key question id. A people's item, like the questions of people.
 */

export interface Homework {
  question: string;
  frame: string;
  /** The person who answers it. */
  name: string;
  /** Who put the name on it. */
  by: string;
  at: number;
}

export function homeworkMap(doc: Y.Doc): Y.Map<Homework> {
  return doc.getMap<Homework>('homework');
}

/** The homework of a question while it is on: the question is open and was not answered after the name was put on it. */
export function activeHomework(entry: Homework | undefined | null, q: Pick<Question, 'state' | 'history'>): Homework | null {
  if (!entry || !isOpen(q)) return null;
  const lastAnswer = q.history.filter((e) => e.kind === 'answer').at(-1);
  return lastAnswer && lastAnswer.at >= entry.at ? null : entry;
}

/** The people who may get this question as homework: the people on the side it is for. */
export function homeworkCandidates(doc: Y.Doc, q: Pick<Question, 'to'>): Person[] {
  return peopleOf(doc).filter((p) => p.side === q.to);
}

/**
 * A person puts a name on an open question, changes it, or removes it (name null). False when the
 * question is not open, or the name is not a person on the side the question is for.
 */
export function setHomework(doc: Y.Doc, question: string, name: string | null, opts: { by: Person; now?: number }): boolean {
  const q = questionById(doc, question);
  if (!q || !isOpen(q)) return false;
  if (name === null) {
    if (!homeworkMap(doc).has(question)) return false;
    homeworkMap(doc).delete(question);
    return true;
  }
  if (!homeworkCandidates(doc, q).some((p) => p.name === name)) return false;
  homeworkMap(doc).set(question, { question, frame: q.frame, name, by: opts.by.name, at: opts.now ?? Date.now() });
  return true;
}

/** How many homework questions each person has, most first. */
export function homeworkCounts(questions: readonly Pick<Question, 'homework'>[]): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const q of questions) if (q.homework) m.set(q.homework.name, (m.get(q.homework.name) ?? 0) + 1);
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
