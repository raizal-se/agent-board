import { lineDiff, v2 } from '@agent-board/model';
import { useState } from 'react';
import type * as Y from 'yjs';
import { GuardedButton } from './controls';
import type { Viewer } from './types';

export interface ComponentChangeGroup {
  componentId: string;
  component: v2.Component | undefined;
  earliest: v2.Version;
  latest: v2.Version;
  /** The version immediately before the earliest version in this change, or null if created here. */
  before: v2.Version | null;
}

/**
 * Groups `versionIds` by component, identifying the earliest and latest version of each component
 * in the change so multi-version edits undo and diff cleanly as one before/after per component.
 */
export function groupComponentChanges(state: v2.EpicState, versionIds: readonly string[]): ComponentChangeGroup[] {
  const byComponent = new Map<string, v2.Version[]>();
  for (const id of versionIds) {
    const v = state.versions[id];
    if (!v) continue;
    let list = byComponent.get(v.component);
    if (!list) {
      list = [];
      byComponent.set(v.component, list);
    }
    if (!list.some((x) => x.id === v.id)) list.push(v);
  }

  const componentsById = new Map(state.components.map((c) => [c.id, c]));
  const groups: ComponentChangeGroup[] = [];

  for (const [componentId, list] of byComponent) {
    const ids = new Set(list.map((v) => v.id));
    const prevIds = new Set(list.map((v) => v.prev).filter((p): p is string => p !== null));

    const earliestCandidates = list.filter((v) => !v.prev || !ids.has(v.prev));
    const earliest = (earliestCandidates.length > 0 ? earliestCandidates : list)
      .slice()
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))[0]!;

    const latestCandidates = list.filter((v) => !prevIds.has(v.id));
    const latest = (latestCandidates.length > 0 ? latestCandidates : list)
      .slice()
      .sort((a, b) => b.at - a.at || b.id.localeCompare(a.id))[0]!;

    const before = earliest.prev ? state.versions[earliest.prev] ?? null : null;
    groups.push({
      componentId,
      component: componentsById.get(componentId),
      earliest,
      latest,
      before,
    });
  }

  return groups;
}

/**
 * Checks whether `viewer` may undo `versionIds`:
 * 1. `v2.can('undo', ...)` permission check
 * 2. No other person holds a lease on any affected component
 * 3. Every affected component's head is still this change's latest version (never overwrite later edits)
 */
export function canUndoVersions(
  state: v2.EpicState,
  versionIds: readonly string[],
  viewer: Viewer,
  thread?: v2.Thread,
): v2.PermissionResult {
  const perm = v2.can('undo', viewer, { ...state, thread });
  if (!perm.ok) return perm;

  const groups = groupComponentChanges(state, versionIds);
  if (groups.length === 0) return { ok: false, why: 'Nothing to undo.' };

  for (const g of groups) {
    const lease = state.leases[g.componentId];
    if (lease && lease.person !== viewer.person) {
      return {
        ok: false,
        why: `Waiting its turn: ${lease.person}'s agent is changing ${g.component?.title ?? g.componentId}.`,
      };
    }
    if (g.component && g.component.head !== g.latest.id) {
      return {
        ok: false,
        why: 'Someone changed this after. Open the latest version first.',
      };
    }
  }

  return { ok: true };
}

export type UndoResult = { ok: true; createdIds: string[] } | { ok: false; why: string };

/**
 * Restores every component in `versionIds` to the `prev` of the earliest version in this change,
 * writing one undo version per component. Refuses without writing if disallowed, leased by another
 * person, or superseded by a later version.
 */
export function undoVersions(
  doc: Y.Doc,
  state: v2.EpicState,
  opts: { versionIds: readonly string[]; threadId: string | null; viewer: Viewer },
): UndoResult {
  const thread = opts.threadId ? state.threads.find((t) => t.id === opts.threadId) : undefined;
  const check = canUndoVersions(state, opts.versionIds, opts.viewer, thread);
  if (!check.ok) return check;

  const groups = groupComponentChanges(state, opts.versionIds);
  const titles: string[] = [];
  const createdIds: string[] = [];

  doc.transact(() => {
    for (const g of groups) {
      const prev = g.before;
      const gone = prev ? prev.gone : true;
      const text = prev && !prev.gone ? prev.text : '';
      const newId = v2.addVersion(doc, {
        component: g.componentId,
        text,
        gone,
        by: opts.viewer.person,
        byAgent: false,
        thread: opts.threadId ?? g.latest.thread,
        undoOf: g.latest.id,
        device: opts.viewer.device,
      });
      if (newId) createdIds.push(newId);
      const title = g.component?.title ?? g.componentId;
      if (!titles.includes(title)) titles.push(title);
    }

    const threadId = opts.threadId ?? groups[0]?.latest.thread ?? null;
    if (threadId) {
      v2.addMessage(doc, {
        thread: threadId,
        by: opts.viewer.person,
        byAgent: false,
        to: 'thread',
        text: `Undid change to ${titles.join(', ')}.`,
      });
      const t = state.threads.find((x) => x.id === threadId);
      if (t?.state === 'change-ready') {
        v2.setThreadState(doc, threadId, 'claimed');
      }
    }
  });

  return { ok: true, createdIds };
}

/** Side-by-side before/after diff for one or more versions, grouped per component. */
export function VersionDiff({ state, versionIds }: { state: v2.EpicState; versionIds: readonly string[] }) {
  const groups = groupComponentChanges(state, versionIds);

  return (
    <div className="v2-diff" data-testid="change-diff">
      {groups.map((g) => {
        const title = g.component?.title ?? g.componentId;
        const beforeText = g.before && !g.before.gone ? g.before.text : '';
        const afterText = g.latest.gone ? '' : g.latest.text;
        const rows = lineDiff(beforeText, afterText);
        return (
          <div key={g.componentId} className="v2-diff-file" data-testid="change-diff-file">
            <div className="v2-diff-title">
              {title}
              {!g.before && ' · new'}
              {g.latest.gone && ' · removed'}
            </div>
            <div className="v2-diff-lines">
              {rows.map((r, i) => (
                <div key={i} className="v2-diff-row" data-kind={r.kind}>
                  <div className={`v2-diff-cell${r.kind === 'removed' || r.kind === 'changed' ? ' v2-diff-del' : ''}`}>
                    {'left' in r ? r.left : ''}
                  </div>
                  <div className={`v2-diff-cell${r.kind === 'added' || r.kind === 'changed' ? ' v2-diff-add' : ''}`}>
                    {'right' in r ? r.right : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** "+ 1 line", "+ 3 lines, − 1 line", "new" or "removed": the size of one component's change. */
export function changeSize(g: ComponentChangeGroup): string {
  if (g.latest.gone) return 'removed';
  if (!g.before || g.before.gone) return 'new';
  let added = 0;
  let removed = 0;
  for (const r of lineDiff(g.before.text, g.latest.text)) {
    if (r.kind === 'added' || r.kind === 'changed') added += 1;
    if (r.kind === 'removed' || r.kind === 'changed') removed += 1;
  }
  const parts = [added > 0 ? `+ ${plural(added, 'line')}` : '', removed > 0 ? `− ${plural(removed, 'line')}` : ''].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'no line changes';
}

/** Change card inside an agent message: changed components + Show change + Undo. */
export function ChangeCard({
  doc,
  state,
  threadId,
  versionIds,
  viewer,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  threadId: string;
  versionIds: readonly string[];
  viewer: Viewer;
}) {
  const [open, setOpen] = useState(false);
  const groups = groupComponentChanges(state, versionIds);
  const thread = state.threads.find((t) => t.id === threadId);

  const versionSet = new Set(versionIds);
  const alreadyUndone = Object.values(state.versions).some((v) => v.undoOf !== null && versionSet.has(v.undoOf));
  const undoCheck = canUndoVersions(state, versionIds, viewer, thread);

  return (
    <div className="v2-th-change" data-testid="change-card">
      <div className="v2-th-change-row">
        <ul className="v2-th-change-list">
          {groups.map((g) => (
            <li key={g.componentId}>
              <b>{g.component?.title ?? g.componentId}</b> {changeSize(g)}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="v2-th-btn v2-th-sm"
          data-testid="change-show"
          aria-expanded={open ? 'true' : 'false'}
          onClick={() => setOpen((x) => !x)}
        >
          {open ? 'Hide change' : 'Show change'}
        </button>
        {alreadyUndone ? (
          <span className="v2-th-change-undone" data-testid="change-undone">
            Undone
          </span>
        ) : (
          <GuardedButton
            allowed={undoCheck.ok}
            why={undoCheck.ok ? undefined : undoCheck.why}
            className="v2-th-btn v2-th-sm"
            testId="change-undo"
            onClick={() => undoVersions(doc, state, { versionIds, threadId, viewer })}
          >
            Undo
          </GuardedButton>
        )}
      </div>
      {open && <VersionDiff state={state} versionIds={versionIds} />}
    </div>
  );
}
