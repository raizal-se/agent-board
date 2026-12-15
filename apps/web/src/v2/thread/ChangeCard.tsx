import { lineDiff, v2 } from '@agent-board/model';
import { useState } from 'react';
import type * as Y from 'yjs';
import { DiffIcon, UndoIcon } from './icons';
import type { Viewer } from './types';

/**
 * Restores every component in `versionIds` to its content before that version (`prev`),
 * records `undoOf` on each new version, posts an undo note in the thread (when known),
 * and moves a `change-ready` thread back to `claimed`.
 */
export function undoVersions(
  doc: Y.Doc,
  state: v2.EpicState,
  opts: { versionIds: readonly string[]; threadId: string | null; by: string; device?: string },
): string[] {
  const targets = opts.versionIds
    .map((id) => state.versions[id])
    .filter((v): v is v2.Version => !!v);
  if (targets.length === 0) return [];

  const componentsById = new Map(state.components.map((c) => [c.id, c]));
  const titles: string[] = [];
  const createdIds: string[] = [];

  doc.transact(() => {
    for (const v of targets) {
      const prev = v.prev ? state.versions[v.prev] ?? null : null;
      const newId = v2.addVersion(doc, {
        component: v.component,
        text: prev ? prev.text : '',
        gone: prev ? prev.gone : false,
        by: opts.by,
        byAgent: false,
        thread: opts.threadId ?? v.thread,
        undoOf: v.id,
        device: opts.device,
      });
      if (newId) createdIds.push(newId);
      const title = componentsById.get(v.component)?.title ?? v.component;
      if (!titles.includes(title)) titles.push(title);
    }

    const threadId = opts.threadId ?? targets[0]?.thread ?? null;
    if (threadId) {
      v2.addMessage(doc, {
        thread: threadId,
        by: opts.by,
        byAgent: false,
        to: 'thread',
        text: `Undid change to ${titles.join(', ')}.`,
      });
      const thread = state.threads.find((t) => t.id === threadId);
      if (thread?.state === 'change-ready') {
        v2.setThreadState(doc, threadId, 'claimed');
      }
    }
  });

  return createdIds;
}

/** Side-by-side before/after diff for one or more versions. */
export function VersionDiff({ state, versionIds }: { state: v2.EpicState; versionIds: readonly string[] }) {
  const componentsById = new Map(state.components.map((c) => [c.id, c]));
  const versions = versionIds
    .map((id) => state.versions[id])
    .filter((v): v is v2.Version => !!v);

  return (
    <div className="v2-diff" data-testid="change-diff">
      {versions.map((v) => {
        const prev = v.prev ? state.versions[v.prev] ?? null : null;
        const title = componentsById.get(v.component)?.title ?? v.component;
        const beforeText = prev && !prev.gone ? prev.text : '';
        const afterText = v.gone ? '' : v.text;
        const rows = lineDiff(beforeText, afterText);
        return (
          <div key={v.id} className="v2-diff-file" data-testid="change-diff-file">
            <div className="v2-diff-title">
              {title}
              {!prev && ' · new'}
              {v.gone && ' · removed'}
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
  const componentsById = new Map(state.components.map((c) => [c.id, c]));

  const titles = versionIds.map((vid) => {
    const v = state.versions[vid];
    return v ? componentsById.get(v.component)?.title ?? v.component : vid;
  });

  const versionSet = new Set(versionIds);
  const alreadyUndone = Object.values(state.versions).some((v) => v.undoOf !== null && versionSet.has(v.undoOf));

  return (
    <div className="v2-change-card" data-testid="change-card">
      <ul className="v2-change-list">
        {titles.map((title, idx) => (
          <li key={`${versionIds[idx] ?? idx}`} className="v2-change-chip">
            {title}
          </li>
        ))}
      </ul>
      <div className="v2-change-actions">
        <button
          type="button"
          className="v2-btn"
          data-testid="change-show"
          aria-expanded={open ? 'true' : 'false'}
          onClick={() => setOpen((x) => !x)}
        >
          <DiffIcon size={12} />
          <span>{open ? 'Hide change' : 'Show change'}</span>
        </button>
        {alreadyUndone ? (
          <span className="v2-change-undone" data-testid="change-undone">
            Undone
          </span>
        ) : (
          <button
            type="button"
            className="v2-btn"
            data-testid="change-undo"
            onClick={() =>
              undoVersions(doc, state, {
                versionIds,
                threadId,
                by: viewer.person,
                device: viewer.device,
              })
            }
          >
            <UndoIcon size={12} />
            <span>Undo</span>
          </button>
        )}
      </div>
      {open && <VersionDiff state={state} versionIds={versionIds} />}
    </div>
  );
}
