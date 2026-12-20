import { v2 } from '@agent-board/model';
import { useEffect, useRef } from 'react';
import type * as Y from 'yjs';
import { useLinkReview } from './useLinkReview';

const groups: [v2.NeedKind, string][] = [
  ['approve-plan', 'Plan review'],
  ['answer', 'Questions by task'],
  ['approve', 'Task reviews'],
  ['confirm-link', 'Suggested dependencies'],
  ['changed-by', 'Changes to your work'],
];

export function ForYou({ doc, state, actor, items, onOpen, onClose }: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  items: v2.NeedItem[];
  onOpen: (item: v2.NeedItem) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { confirmPerm, linkProblemFor, handleConfirmLink, handleRejectLink } = useLinkReview(doc, actor, state);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  function action(item: v2.NeedItem) {
    if (item.kind === 'confirm-link') {
      const link = state.links.find(l => l.id === item.link);
      if (!link) return null;
      const issue = confirmPerm.ok ? linkProblemFor(link) : confirmPerm.why;
      return (
        <>
          <span>{item.label}{issue && <div>{issue}</div>}</span>
          <button className="v2-btn" disabled={!!issue} onClick={() => handleConfirmLink(link)}>Confirm</button>
          <button className="v2-btn" disabled={!confirmPerm.ok} onClick={() => handleRejectLink(link.id)}>Reject</button>
        </>
      );
    }
    if (item.questions && item.questions.length > 1) {
      return (
        <details>
          <summary>{item.label}</summary>
          {item.questions.map(thread => (
            <button key={thread} className="v2-btn" onClick={() => onOpen({ ...item, thread })}>
              {state.messages.find(m => m.thread === thread)?.text || 'Open question'}
            </button>
          ))}
        </details>
      );
    }
    const label = item.kind === 'approve' || item.kind === 'approve-plan'
      ? item.label.replace(/^Approve /, 'Review ')
      : item.label;
    return <button className="v2-btn" onClick={() => onOpen(item)}>{label}</button>;
  }

  return (
    <dialog ref={dialog} className="ep-inbox ep-panel" aria-label="For you" onCancel={onClose}>
      <div className="ep-row-between">
        <strong>For you · {items.length}</strong>
        <button className="v2-btn" onClick={onClose}>Close</button>
      </div>
      {items.length === 0 && <p>No pending actions for you.</p>}
      {groups.map(([kind, title]) => {
        const rows = items.filter(item => item.kind === kind);
        if (!rows.length) return null;
        return (
          <section key={kind}>
            <h3 className="ep-k">{title} · {rows.length}</h3>
            <ul className="ep-needs">
              {rows.map(item => (
                <li key={item.link ?? item.version ?? item.task ?? kind} className="ep-need">{action(item)}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </dialog>
  );
}
