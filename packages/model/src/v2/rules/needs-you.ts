import type { Addressee, EpicState, PersonSide, Thread } from '../types';
import { approvalValid } from './approval';
import { approvalRequired, canApproveTask, taskStatus } from './status';
import { canApprovePlan, planStatus } from './plan';
import { activeEpic } from './deprecated';

/**
 * Open questions, Needs you, and Catch-up lists (docs/v2-brief.md sections 5, 8, 11, decisions 13–14).
 */

export type NeedKind = 'answer' | 'approve' | 'approve-plan' | 'confirm-link' | 'changed-by';

export interface NeedItem {
  kind: NeedKind;
  label: string;
  task?: string;
  thread?: string;
  questions?: string[];
  link?: string;
  component?: string;
  version?: string;
}

export interface Viewer {
  person: string;
  side: PersonSide;
}

export interface CatchUpResult {
  needs: NeedItem[];
  changes: { task: number; lines: string[] }[];
}

/** Open question threads (type 'question', state !== 'resolved'), optionally filtered to one task. */
export function openQuestions(s: EpicState, task?: string): Thread[] {
  return s.threads.filter((t) => t.type === 'question' && t.state !== 'resolved' && (!task || t.task === task));
}

function addressedTo(to: Addressee | null, me: Viewer): boolean {
  if (!to) return false;
  if ('person' in to) return to.person === me.person;
  return to.side === me.side;
}

function actorLabel(by: string, byAgent: boolean): string {
  return byAgent ? `${by}'s agent` : by;
}

/**
 * Up to `max` (default 3) next actions for `me`, ordered:
 * 1. Open questions addressed to `me` or `me.side`
 * 2. Tasks waiting for the required engineering approval (engineering people only)
 * 3. Proposed links waiting for confirmation
 * 4. Change notices on components `me` authored that someone else edited
 */
export function needsYou(all: EpicState, me: Viewer, opts: { max?: number } = {}): NeedItem[] {
  // Deprecated tasks are hidden: nothing on them needs anyone.
  const s = activeEpic(all);
  const max = opts.max ?? 3;
  const items: NeedItem[] = [];
  const taskById = new Map(s.tasks.map((t) => [t.id, t]));

  // 1. Open questions addressed to me or my side, grouped per task
  const questionsByTask = new Map<string, Thread[]>();
  for (const q of openQuestions(s)) {
    if (!addressedTo(q.to, me)) continue;
    let list = questionsByTask.get(q.task);
    if (!list) {
      list = [];
      questionsByTask.set(q.task, list);
    }
    list.push(q);
  }
  for (const t of s.tasks) {
    const qs = questionsByTask.get(t.id);
    if (!qs || qs.length === 0) continue;
    const label = qs.length === 1 ? `Answer 1 question in ${t.title}` : `Answer ${qs.length} questions in ${t.title}`;
    items.push({ kind: 'answer', label, task: t.id, thread: qs[0]!.id, questions: qs.map(q => q.id) });
  }

  // 2a. Plan Contract approval: asks BOTH product and engineering when the plan is in review (T1.3).
  if (me.side === 'product' || me.side === 'engineering') {
    const plan = planStatus(s);
    if (plan.status === 'in-review' && plan.approvals[me.side] === null && canApprovePlan(s).ok) {
      items.push({
        kind: 'approve-plan',
        label: plan.stale[me.side] ? 'Review plan changes' : 'Approve the plan',
      });
    }
  }

  // 2b. Task approvals I can give right now: only the required one (engineering). Product may approve,
  // but it is optional, so it is never asked for.
  if (approvalRequired(me.side)) {
    for (const t of s.tasks) {
      if (!canApproveTask(s, t.id).ok) continue;
      const st = taskStatus(s, t.id);
      if (st.approvals.engineering !== null) continue;
      items.push({ kind: 'approve', label: `Approve ${t.title}`, task: t.id });
    }
  }

  // 3. Proposed links to confirm
  if (me.side !== 'sales') {
    for (const l of s.links) {
      if (l.state !== 'proposed') continue;
      const fromTask = taskById.get(l.from);
      const toTask = taskById.get(l.to);
      if (!fromTask || !toTask) continue;
      items.push({
        kind: 'confirm-link',
        label: `Confirm link: ${fromTask.title} before ${toTask.title}`,
        link: l.id,
        task: toTask.id,
      });
    }
  }

  // 4. Change notices on components I authored
  const seen = s.seen[me.person] ?? {};
  for (const c of s.components) {
    if (c.author !== me.person) continue;
    const head = s.versions[c.head];
    if (!head || head.by === me.person) continue;
    const seenAt = Math.max(seen[head.id] ?? 0, seen[c.id] ?? 0);
    if (seenAt >= head.at) continue;
    items.push({
      kind: 'changed-by',
      label: `Changed by ${actorLabel(head.by, head.byAgent)} · ${c.title}`,
      task: c.task,
      component: c.id,
      version: head.id,
      ...(head.thread ? { thread: head.thread } : {}),
    });
  }

  return items.slice(0, max);
}

/** What needs `me` now plus what changed per task since `since`. */
export function catchUp(all: EpicState, me: Viewer, since: number): CatchUpResult {
  const s = activeEpic(all);
  const needs = needsYou(s, me);
  const compById = new Map(s.components.map((c) => [c.id, c]));
  const changes: { task: number; lines: string[] }[] = [];

  for (const t of s.tasks) {
    const events: { at: number; line: string }[] = [];

    // Component versions in this task since `since`
    const taskVersions = Object.values(s.versions)
      .filter((v) => v.at > since && compById.get(v.component)?.task === t.id)
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    for (const v of taskVersions) {
      const comp = compById.get(v.component)!;
      const who = actorLabel(v.by, v.byAgent);
      let line: string;
      if (v.undoOf) {
        line = `${who} undid a change to ${comp.title}`;
      } else if (v.gone) {
        line = `${who} removed ${comp.title}`;
      } else if (comp.author === me.person && v.by !== me.person) {
        line = `Changed by ${who} · ${comp.title}`;
      } else if (v.prev === null) {
        line = `${who} added ${comp.title}`;
      } else {
        line = `${who} updated ${comp.title}`;
      }
      events.push({ at: v.at, line });
    }

    // Decisions marked since `since` (unclaimed questions produce no notice, decision 13)
    for (const th of s.threads) {
      if (th.task !== t.id) continue;
      if (th.type === 'decision' && th.decision && th.decision.at > since) {
        events.push({ at: th.decision.at, line: `${th.decision.by} decided: ${th.decision.text}` });
      }
    }

    // Summary updated since `since`
    const summary = s.summaries[t.id];
    if (summary && summary.at > since) {
      events.push({ at: summary.at, line: `${summary.by} updated the summary` });
    }

    // Valid approvals given since `since`
    for (const a of s.approvals) {
      if (a.task === t.id && a.at > since && approvalValid(s, a)) {
        events.push({ at: a.at, line: `${a.person} approved (${a.side})` });
      }
    }

    if (events.length > 0) {
      events.sort((a, b) => a.at - b.at);
      changes.push({ task: t.number, lines: events.map((e) => e.line) });
    }
  }

  return { needs, changes };
}
