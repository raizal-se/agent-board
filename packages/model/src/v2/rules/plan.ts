import type { Approval, Epic, EpicState, PlanStatus } from '../types';
import { formatCommitment, PLAN_APPROVAL_TARGET } from '../writes';
import { approvalValid } from './approval';
import type { PermissionResult } from './permissions';

/**
 * Plan Contract checklist, derived plan status, and approval readiness (T1.1, T1.3, T1.4).
 * Plan status is derived from the document, never picked by hand.
 * Both product AND engineering must approve for the plan to be agreed (decision 2).
 */

export type PlanDimensionKey =
  | 'intention'
  | 'outcome'
  | 'successCriteria'
  | 'context'
  | 'scopeIn'
  | 'scopeOut'
  | 'approach'
  | 'uncertainty'
  | 'commitment';

export interface PlanChecklistItem {
  key: PlanDimensionKey;
  label: string;
  filled: boolean;
  /** True when the text is bare "N/A" or "Not applicable" without a reason (T1.1 boundary). */
  needsReason?: boolean;
}

export interface PlanChecklistResult {
  items: PlanChecklistItem[];
  filledCount: number;
  totalCount: number;
  missing: PlanChecklistItem[];
}

export interface PlanStatusResult {
  status: PlanStatus;
  /** Currently valid approvals per side (null when missing or reset). Both are required. */
  approvals: { product: Approval | null; engineering: Approval | null };
  /** Stale (reset) approvals per side, eligible for Still OK. */
  stale: { product: Approval | null; engineering: Approval | null };
  /** Plain status/next-step copy. */
  next: string;
}

const BARE_NA_RE = /^(?:n\/a|not\s+applicable)\.?$/i;

function checkDimension(key: PlanDimensionKey, label: string, text: string): PlanChecklistItem {
  const trimmed = text.trim();
  if (!trimmed) return { key, label, filled: false };
  if (BARE_NA_RE.test(trimmed)) return { key, label, filled: false, needsReason: true };
  return { key, label, filled: true };
}

/** Deterministic checklist of Plan Contract dimensions (no agent needed). */
export function planChecklist(epic: Epic | null): PlanChecklistResult {
  const items: PlanChecklistItem[] = [
    checkDimension('intention', 'Intention', epic?.problem ?? ''),
    checkDimension('outcome', 'Outcome', epic?.goal ?? ''),
    checkDimension('successCriteria', 'Success criteria', epic?.successCriteria ?? ''),
    checkDimension('context', 'Context', epic?.context ?? ''),
    checkDimension('scopeIn', 'Scope in', epic?.scopeIn ?? ''),
    checkDimension('scopeOut', 'Scope out', epic?.limits ?? ''),
    checkDimension('approach', 'Approach', epic?.approach ?? ''),
    checkDimension('uncertainty', 'Uncertainty', epic?.uncertainty ?? ''),
    checkDimension('commitment', 'Commitment', formatCommitment(epic?.commitment)),
  ];
  const missing = items.filter((i) => !i.filled);
  return {
    items,
    filledCount: items.length - missing.length,
    totalCount: items.length,
    missing,
  };
}

/** True when any of the M1 Plan Contract sections beyond legacy Problem/Goal/Limits is populated. */
export function hasPlanContract(epic: Epic | null): boolean {
  if (!epic) return false;
  return Boolean(
    epic.successCriteria?.trim() ||
      epic.context?.trim() ||
      epic.scopeIn?.trim() ||
      epic.approach?.trim() ||
      epic.uncertainty?.trim() ||
      formatCommitment(epic.commitment),
  );
}

/** True when at least one Plan Contract field (including Intention/Outcome/Scope out) is non-empty. */
export function hasAnyPlanContent(epic: Epic | null): boolean {
  if (!epic) return false;
  return Boolean(epic.problem.trim() || epic.goal.trim() || epic.limits.trim() || hasPlanContract(epic));
}

/**
 * Derived Plan Contract status (`drafting` / `in-review` / `agreed`) and valid/stale approvals.
 * - `agreed`: BOTH product and engineering hold valid approvals for the current `planHash`.
 * - `in-review`: not agreed, and either at least one approval (valid or stale) exists OR Plan Contract sections have been filled.
 * - `drafting`: otherwise (including pre-M1 boards with no Plan Contract sections yet).
 */
export function planStatus(s: EpicState): PlanStatusResult {
  let product: Approval | null = null;
  let engineering: Approval | null = null;
  let staleProduct: Approval | null = null;
  let staleEngineering: Approval | null = null;

  for (const a of s.approvals) {
    if (a.task !== PLAN_APPROVAL_TARGET) continue;
    const valid = approvalValid(s, a);
    if (a.side === 'product') {
      if (valid) product = a;
      else staleProduct = a;
    } else if (a.side === 'engineering') {
      if (valid) engineering = a;
      else staleEngineering = a;
    }
  }

  let status: PlanStatus;
  if (product && engineering) {
    status = 'agreed';
  } else if (product || engineering || staleProduct || staleEngineering || hasPlanContract(s.epic)) {
    status = 'in-review';
  } else {
    status = 'drafting';
  }

  const count = (product ? 1 : 0) + (engineering ? 1 : 0);
  let next: string;
  if (status === 'agreed') {
    next = 'Plan agreed';
  } else if (status === 'drafting') {
    next = 'Plan not agreed yet';
  } else if (count === 1) {
    next = product ? 'Waiting on engineering' : 'Waiting on product';
  } else {
    next = 'Plan not agreed yet';
  }

  return {
    status,
    approvals: { product, engineering },
    stale: { product: staleProduct, engineering: staleEngineering },
    next,
  };
}

/** Whether the Plan Contract is ready to be approved right now. */
export function canApprovePlan(s: EpicState): PermissionResult {
  if (!hasAnyPlanContent(s.epic)) {
    return { ok: false, why: 'Fill the plan before approving.' };
  }
  return { ok: true };
}
