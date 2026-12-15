import type { Approval, EpicState } from '../types';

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

/** True while the approval matches the task's current summary hash and every component head. */
export function approvalValid(s: EpicState, a: Approval): boolean {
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
