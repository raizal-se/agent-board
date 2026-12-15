import { v2 } from '@agent-board/model';

/** Tooltip shown on every write action when the viewer's identity is not known yet. */
export const READ_ONLY_WHY = 'Connecting… you can look around, but not change anything yet.';

/** Checks a v2 permission for a possibly unknown (read-only) viewer. */
export function canActor(
  action: v2.Action,
  actor: v2.Actor | null,
  ctx: v2.PermissionContext,
): v2.PermissionResult {
  if (!actor) return { ok: false, why: READ_ONLY_WHY };
  return v2.can(action, actor, ctx);
}
