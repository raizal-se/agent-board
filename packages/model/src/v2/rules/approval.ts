import type { Approval, EpicHistoryEntry, EpicState, SummaryHistoryEntry } from '../types';
import { formatCommitment, PLAN_APPROVAL_TARGET, planHash } from '../writes';

/**
 * Approval validity and "Still OK" diffs (docs/v2-brief.md section 8, decision 6).
 * An approval stays valid only while the task's summary hash and every component head match
 * what was approved. Even a typo resets it so approvers see a before/after diff and Still OK.
 */

export interface StillOkChange {
  component: string;
  before: string;
  after: string;
}

export type SummaryDiffField = 'short' | 'goal' | 'decided' | 'open' | 'doneWhen' | 'size';

export interface StillOkSummaryField {
  field: SummaryDiffField;
  label: string;
  before: string;
  after: string;
}

export type PlanDiffField =
  | 'problem'
  | 'goal'
  | 'successCriteria'
  | 'context'
  | 'scopeIn'
  | 'limits'
  | 'approach'
  | 'uncertainty'
  | 'commitment';

export interface StillOkPlanField {
  field: PlanDiffField;
  label: string;
  before: string;
  after: string;
}

/** True while the approval matches the task's current summary hash and component heads, or the epic's current `planHash`. */
export function approvalValid(s: EpicState, a: Approval): boolean {
  if (a.task === PLAN_APPROVAL_TARGET) {
    return !!s.epic && a.summaryHash === planHash(s.epic);
  }
  const summary = s.summaries[a.task];
  if (!summary || a.summaryHash !== summary.hash) return false;
  const comps = s.components.filter((c) => c.task === a.task);
  if (Object.keys(a.heads).length !== comps.length) return false;
  for (const c of comps) {
    if (a.heads[c.id] !== c.head) return false;
  }
  return true;
}

/** Approvals on `task` that are no longer valid (eligible for Still OK). */
export function staleApprovals(s: EpicState, task: string): Approval[] {
  return s.approvals.filter((a) => a.task === task && !approvalValid(s, a));
}

function versionText(s: EpicState, id: string | undefined): string {
  if (!id) return '';
  const v = s.versions[id];
  if (!v || v.gone) return '';
  return v.text;
}

/** Component-level before/after text for every component that changed since `a` was given. */
export function stillOkDiff(s: EpicState, a: Approval): StillOkChange[] {
  const changes: StillOkChange[] = [];
  const comps = s.components.filter((c) => c.task === a.task);
  const seen = new Set<string>();
  for (const c of comps) {
    seen.add(c.id);
    const prevHead = a.heads[c.id];
    if (prevHead === c.head) continue;
    changes.push({
      component: c.id,
      before: versionText(s, prevHead),
      after: versionText(s, c.head),
    });
  }
  for (const [id, prevHead] of Object.entries(a.heads)) {
    if (seen.has(id)) continue;
    changes.push({
      component: id,
      before: versionText(s, prevHead),
      after: '',
    });
  }
  return changes;
}

/**
 * Field-level before/after diff between the summary `a` approved and the task's current summary.
 * Returns `[]` when the summary did not change (or no summary exists), and `null` when the summary
 * changed but the approved version is not in history (for example, on an older board from before M0).
 */
export function stillOkSummaryDiff(s: EpicState, a: Approval): StillOkSummaryField[] | null {
  const current = s.summaries[a.task];
  if (!current || a.summaryHash === current.hash) return [];

  const matches = s.history.filter(
    (e): e is SummaryHistoryEntry => e.kind === 'summary' && e.target === a.task && e.summary.hash === a.summaryHash,
  );
  if (matches.length === 0) return null;

  const beforeApproval = matches.filter((e) => e.at <= a.at);
  const prev = (beforeApproval.length > 0 ? beforeApproval[beforeApproval.length - 1] : matches[matches.length - 1])!.summary;

  const fields: StillOkSummaryField[] = [
    { field: 'short', label: 'Short summary', before: prev.short ?? '', after: current.short ?? '' },
    { field: 'goal', label: 'Goal', before: prev.goal, after: current.goal },
    { field: 'decided', label: 'Decided', before: prev.decided.join('\n'), after: current.decided.join('\n') },
    { field: 'open', label: 'Open', before: prev.open.join('\n'), after: current.open.join('\n') },
    { field: 'doneWhen', label: 'Done when', before: prev.doneWhen.join('\n'), after: current.doneWhen.join('\n') },
    { field: 'size', label: 'Size', before: prev.size ?? '', after: current.size ?? '' },
  ];
  return fields.filter((f) => f.before !== f.after);
}

/**
 * Field-level before/after diff between the Plan Contract `a` approved and the epic's current
 * Plan Contract fields. Returns `[]` when the plan did not change (or no epic exists), and `null`
 * when the plan changed but the approved version is not in history.
 */
export function stillOkPlanDiff(s: EpicState, a: Approval): StillOkPlanField[] | null {
  if (a.task !== PLAN_APPROVAL_TARGET || !s.epic) return [];
  if (a.summaryHash === planHash(s.epic)) return [];

  const matches = s.history.filter(
    (e): e is EpicHistoryEntry => e.kind === 'epic' && planHash(e.epic) === a.summaryHash,
  );
  if (matches.length === 0) return null;

  const beforeApproval = matches.filter((e) => e.at <= a.at);
  const prev = (beforeApproval.length > 0 ? beforeApproval[beforeApproval.length - 1] : matches[matches.length - 1])!.epic;

  const fields: StillOkPlanField[] = [
    { field: 'problem', label: 'Intention', before: prev.problem, after: s.epic.problem },
    { field: 'goal', label: 'Outcome', before: prev.goal, after: s.epic.goal },
    { field: 'successCriteria', label: 'Success criteria', before: prev.successCriteria ?? '', after: s.epic.successCriteria ?? '' },
    { field: 'context', label: 'Context', before: prev.context ?? '', after: s.epic.context ?? '' },
    { field: 'scopeIn', label: 'Scope in', before: prev.scopeIn ?? '', after: s.epic.scopeIn ?? '' },
    { field: 'limits', label: 'Scope out', before: prev.limits, after: s.epic.limits },
    { field: 'approach', label: 'Approach', before: prev.approach ?? '', after: s.epic.approach ?? '' },
    { field: 'uncertainty', label: 'Uncertainty', before: prev.uncertainty ?? '', after: s.epic.uncertainty ?? '' },
    { field: 'commitment', label: 'Commitment', before: formatCommitment(prev.commitment), after: formatCommitment(s.epic.commitment) },
  ];
  return fields.filter((f) => f.before !== f.after);
}
