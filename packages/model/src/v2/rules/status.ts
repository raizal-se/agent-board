import type { Approval, EpicState, PersonSide, TaskStatus } from '../types';
import { approvalValid } from './approval';
import { deprecatedTaskIds } from './deprecated';
import type { PermissionResult } from './permissions';

/**
 * Derived task status and next-step copy (docs/v2-brief.md sections 5 and 8).
 * Status is never picked by hand; every copy derives the same status from the document.
 */

export interface TaskStatusResult {
  status: TaskStatus;
  /** Numbers of confirmed blocker tasks that are not yet approved, ascending. */
  waitingOn: number[];
  /** Currently valid approvals per side (null when missing or reset). Engineering is required, product optional. */
  approvals: { product: Approval | null; engineering: Approval | null };
  /** Plain next-step copy for the card and approve area. */
  next: string;
}

/** Formats task numbers as "Approve after 2", "Approve after 2 and 3", "Approve after 1, 2 and 3". */
export function formatApproveAfter(numbers: number[]): string {
  if (numbers.length === 0) return '';
  if (numbers.length === 1) return `Approve after ${numbers[0]}`;
  return `Approve after ${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}

/** Approvals a task needs: one engineering person. A product approval is optional and does not block. */
export const REQUIRED_APPROVALS = 1;

/** Does this side's approval block the task? Only engineering does. */
export function approvalRequired(side: PersonSide): boolean {
  return side === 'engineering';
}

function openQuestionCount(s: EpicState, task: string): number {
  let n = 0;
  for (const t of s.threads) {
    if (t.task === task && t.type === 'question' && t.state !== 'resolved') n++;
  }
  return n;
}

function deriveStatus(s: EpicState, task: string, visiting: Set<string>): TaskStatusResult {
  const summary = s.summaries[task];
  const openCount = openQuestionCount(s, task);

  let product: Approval | null = null;
  let engineering: Approval | null = null;
  for (const a of s.approvals) {
    if (a.task !== task) continue;
    if (!approvalValid(s, a)) continue;
    if (a.side === 'product') product = a;
    if (a.side === 'engineering') engineering = a;
  }

  const taskById = new Map(s.tasks.map((t) => [t.id, t]));
  const waitingSet = new Set<number>();
  // A deprecated task is hidden: its links neither block nor wait (docs/v2-brief.md "Deprecated tasks").
  const gone = deprecatedTaskIds(s);
  visiting.add(task);
  for (const l of s.links) {
    if (l.state !== 'confirmed' || l.to !== task) continue;
    if (gone.has(l.from) || gone.has(l.to)) continue;
    const blocker = taskById.get(l.from);
    if (!blocker) continue;
    if (visiting.has(blocker.id)) {
      waitingSet.add(blocker.number);
      continue;
    }
    const blockerStatus = deriveStatus(s, blocker.id, visiting);
    if (blockerStatus.status !== 'approved') waitingSet.add(blocker.number);
  }
  visiting.delete(task);
  const waitingOn = [...waitingSet].sort((a, b) => a - b);

  let status: TaskStatus;
  if (!summary) {
    status = 'drafting';
  } else if (engineering && openCount === 0 && waitingOn.length === 0) {
    // Engineering approval is required; product approval is optional (docs/v2-brief.md section 8).
    status = 'approved';
  } else {
    status = 'in-review';
  }

  let next: string;
  if (status === 'approved') {
    next = 'Approved';
  } else if (openCount > 0) {
    next = openCount === 1 ? 'Next: answer 1 question' : `Next: answer ${openCount} questions`;
  } else if (waitingOn.length > 0) {
    next = formatApproveAfter(waitingOn);
  } else if (status === 'drafting') {
    next = 'Drafting';
  } else {
    // Only the required approval counts: one engineering person.
    next = `In review · ${engineering ? 1 : 0} of ${REQUIRED_APPROVALS}`;
  }

  return { status, waitingOn, approvals: { product, engineering }, next };
}

/** Derived status, unapproved confirmed blockers, valid approvals, and next-step copy for `task`. */
export function taskStatus(s: EpicState, task: string): TaskStatusResult {
  return deriveStatus(s, task, new Set());
}

/** Whether `task` is ready to be approved right now (summary exists, 0 open questions, blockers approved). */
export function canApproveTask(s: EpicState, task: string): PermissionResult {
  if (!s.summaries[task]) return { ok: false, why: 'Draft a summary before approving.' };
  const openCount = openQuestionCount(s, task);
  if (openCount > 0) {
    return { ok: false, why: openCount === 1 ? 'Next: answer 1 question' : `Next: answer ${openCount} questions` };
  }
  const st = taskStatus(s, task);
  if (st.waitingOn.length > 0) {
    return { ok: false, why: formatApproveAfter(st.waitingOn) };
  }
  return { ok: true };
}
