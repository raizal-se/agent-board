import type { EpicState, Link, Task } from '../types';
import { linkProblem } from './links';

/**
 * Deprecated tasks (docs/v2-brief.md "Deprecated tasks"): a task that was split or replaced is
 * hidden, not deleted. Its data stays in the document; these helpers say what to hide.
 */

/** True when `task` (a task or task id) is deprecated in `s`. */
export function isDeprecated(s: Pick<EpicState, 'tasks'>, task: string | Pick<Task, 'deprecated'> | null | undefined): boolean {
  if (!task) return false;
  const t = typeof task === 'string' ? s.tasks.find((x) => x.id === task) : task;
  return !!t?.deprecated;
}

/** Ids of every deprecated task. */
export function deprecatedTaskIds(s: Pick<EpicState, 'tasks'>): Set<string> {
  return new Set(s.tasks.filter((t) => !!t.deprecated).map((t) => t.id));
}

/** True when either end of the link is a deprecated task. */
export function linkTouchesDeprecated(s: Pick<EpicState, 'tasks'>, link: Pick<Link, 'from' | 'to'>, ids = deprecatedTaskIds(s)): boolean {
  return ids.has(link.from) || ids.has(link.to);
}

/**
 * The epic as people see it by default: deprecated tasks left out, with their links, threads,
 * components, summaries and approvals. Task numbers stay as they are. Returns `s` itself when no
 * task is deprecated.
 */
export function activeEpic(s: EpicState): EpicState {
  const gone = deprecatedTaskIds(s);
  if (gone.size === 0) return s;
  const summaries = Object.fromEntries(Object.entries(s.summaries).filter(([task]) => !gone.has(task)));
  return {
    ...s,
    tasks: s.tasks.filter((t) => !gone.has(t.id)),
    links: s.links.filter((l) => !gone.has(l.from) && !gone.has(l.to)),
    threads: s.threads.filter((t) => !gone.has(t.task)),
    components: s.components.filter((c) => !gone.has(c.task)),
    summaries,
    approvals: s.approvals.filter((a) => !gone.has(a.task)),
  };
}

/** "6 · Card form" or the bare id when the task is unknown. */
export function taskLabel(s: Pick<EpicState, 'tasks'>, id: string): string {
  const t = s.tasks.find((x) => x.id === id);
  return t ? `${t.number} · ${t.title}` : id;
}

/** The replacement tasks that still exist, in the order given. */
export function replacementsOf(s: Pick<EpicState, 'tasks'>, task: string | Task): Task[] {
  const t = typeof task === 'string' ? s.tasks.find((x) => x.id === task) : task;
  const ids = t?.deprecated?.replacedBy ?? [];
  return ids.map((id) => s.tasks.find((x) => x.id === id)).filter((x): x is Task => !!x);
}

/**
 * Plain copy for a refused write on a deprecated task, naming the replacements:
 * "Task 6 · Checkout is deprecated. Use 7 · Card form or 8 · Receipt instead."
 */
export function deprecatedWhy(s: Pick<EpicState, 'tasks'>, task: string | Task): string {
  const t = typeof task === 'string' ? s.tasks.find((x) => x.id === task) : task;
  if (!t) return 'This task is deprecated.';
  // A replacement deprecated later is not worth pointing to.
  const reps = replacementsOf(s, t)
    .filter((r) => !r.deprecated)
    .map((r) => `${r.number} · ${r.title}`);
  const head = `Task ${t.number} · ${t.title} is deprecated.`;
  if (reps.length === 0) return `${head} It is read-only.`;
  const list = reps.length === 1 ? reps[0]! : `${reps.slice(0, -1).join(', ')} or ${reps[reps.length - 1]}`;
  return `${head} Use ${list} instead.`;
}

/** One new link a move would add: `from` must be done before `to`. `was` is the link it replaces. */
export interface MovedLink {
  from: string;
  to: string;
  was: string;
}

export interface LinkMovePlan {
  /** Links of the old task that move (and are removed from it). */
  remove: string[];
  /** New links to add, as proposals. */
  add: MovedLink[];
  /** New links left out: a self-link, a duplicate, or one that would make a loop. */
  skipped: (MovedLink & { why: string })[];
}

/**
 * How "Move its links to the replacements" rewires the old task's links:
 * each X->old becomes X->each replacement, each old->Y becomes each replacement->Y.
 * Self-links, duplicates (of any existing or planned link, proposed or confirmed) and loops are
 * skipped. Links between deprecated tasks are left alone. Pure: the write applies it.
 */
export function linkMovePlan(s: EpicState, task: string, replacements: readonly string[]): LinkMovePlan {
  const reps = [...new Set(replacements)].filter((r) => r !== task && s.tasks.some((t) => t.id === r));
  const plan: LinkMovePlan = { remove: [], add: [], skipped: [] };
  if (reps.length === 0) return plan;
  // Loops and duplicates are checked on the epic without the old task (and other deprecated
  // tasks), plus each new link as it is planned.
  let working: EpicState = activeEpic({ ...s, tasks: s.tasks.map((t) => (t.id === task ? { ...t, deprecated: t.deprecated ?? { by: '', at: 0 } } : t)) });
  const gone = deprecatedTaskIds(s);
  for (const l of s.links) {
    if (l.from !== task && l.to !== task) continue;
    const other = l.from === task ? l.to : l.from;
    if (other === task || gone.has(other)) continue;
    plan.remove.push(l.id);
    for (const r of reps) {
      const next: MovedLink = l.to === task ? { from: l.from, to: r, was: l.id } : { from: r, to: l.to, was: l.id };
      if (next.from === next.to) {
        plan.skipped.push({ ...next, why: 'self-link' });
        continue;
      }
      if (working.links.some((x) => x.from === next.from && x.to === next.to)) {
        plan.skipped.push({ ...next, why: 'duplicate' });
        continue;
      }
      const problem = linkProblem(working, next.from, next.to);
      if (problem) {
        plan.skipped.push({ ...next, why: problem });
        continue;
      }
      plan.add.push(next);
      const planned: Link = { id: `planned:${plan.add.length}`, from: next.from, to: next.to, state: 'proposed', by: '', byAgent: false, at: 0, confirmedBy: null };
      working = { ...working, links: [...working.links, planned] };
    }
  }
  return plan;
}
