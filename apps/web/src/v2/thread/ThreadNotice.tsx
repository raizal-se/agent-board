import type { v2 } from '@agent-board/model';
import { useState } from 'react';
import type * as Y from 'yjs';
import { useEpic } from '../state';
import { canUndoVersions, undoVersions, VersionDiff } from './ChangeCard';
import { GuardedButton } from './controls';
import { AlertIcon, DiffIcon, UndoIcon } from './icons';
import type { Viewer } from './types';
import './thread.css';

/**
 * Notice shown to a component's author when another agent edits their component (brief §8, decision 14):
 * "Changed by Arif's agent · Pay screen", with Show change, Undo, and Open thread.
 */
export function ChangeNotice({
  doc,
  versionId,
  viewer,
  onOpenThread,
}: {
  doc: Y.Doc;
  versionId: string;
  viewer: Viewer;
  onOpenThread?: (threadId: string) => void;
}) {
  const state = useEpic(doc);
  const [showDiff, setShowDiff] = useState(false);
  const version = state.versions[versionId];
  if (!version) return null;

  const component = state.components.find((c) => c.id === version.component);
  const componentTitle = component?.title ?? version.component;
  const actor = version.byAgent ? `${version.by}'s agent` : version.by;
  const alreadyUndone = Object.values(state.versions).some((v) => v.undoOf === version.id);
  const thread = version.thread ? state.threads.find((t) => t.id === version.thread) : undefined;
  const undoCheck = canUndoVersions(state, [version.id], viewer, thread);

  return (
    <div className="v2-notice-card" data-testid="change-notice" data-version-id={version.id}>
      <span className="v2-notice-label">
        <AlertIcon size={14} />
        <span>
          Changed by {actor} · {componentTitle}
        </span>
      </span>
      <div className="v2-notice-actions">
        <button
          type="button"
          className="v2-btn"
          data-testid="notice-show-change"
          onClick={() => setShowDiff((x) => !x)}
        >
          <DiffIcon size={12} />
          <span>{showDiff ? 'Hide change' : 'Show change'}</span>
        </button>
        {alreadyUndone ? (
          <span className="v2-change-undone">Undone</span>
        ) : (
          <GuardedButton
            allowed={undoCheck.ok}
            why={undoCheck.ok ? undefined : undoCheck.why}
            className="v2-btn"
            testId="notice-undo"
            onClick={() => undoVersions(doc, state, { versionIds: [version.id], threadId: version.thread, viewer })}
          >
            <UndoIcon size={12} />
            <span>Undo</span>
          </GuardedButton>
        )}
        {version.thread && onOpenThread && (
          <button
            type="button"
            className="v2-btn"
            data-testid="notice-open-thread"
            onClick={() => onOpenThread(version.thread!)}
          >
            Open thread
          </button>
        )}
      </div>
      {showDiff && <VersionDiff state={state} versionIds={[version.id]} />}
    </div>
  );
}

/**
 * A Needs-you row that opens a thread (e.g. "Answer 1 question in Card form UI" -> Go).
 */
export function ThreadNoticeButton({
  threadId,
  label,
  actionLabel = 'Go',
  onOpenThread,
}: {
  threadId: string;
  label: string;
  actionLabel?: string;
  onOpenThread: (threadId: string) => void;
}) {
  return (
    <div className="v2-notice-card" data-testid="thread-notice" data-thread-id={threadId}>
      <span className="v2-notice-label">{label}</span>
      <button
        type="button"
        className="v2-btn v2-btn-primary"
        data-testid="need-go"
        onClick={() => onOpenThread(threadId)}
      >
        {actionLabel}
      </button>
    </div>
  );
}

/**
 * Renders any thread-linked `v2.NeedItem` (`answer` or `changed-by`) from `v2.needsYou`
 * so clicking it opens the thread (with Show change / Undo for `changed-by`).
 */
export function NeedThreadNotice({
  doc,
  item,
  viewer,
  onOpenThread,
}: {
  doc: Y.Doc;
  item: v2.NeedItem;
  viewer: Viewer;
  onOpenThread: (threadId: string) => void;
}) {
  if (item.kind === 'changed-by' && item.version) {
    return <ChangeNotice doc={doc} versionId={item.version} viewer={viewer} onOpenThread={onOpenThread} />;
  }
  if (item.thread) {
    return <ThreadNoticeButton threadId={item.thread} label={item.label} onOpenThread={onOpenThread} />;
  }
  return null;
}
