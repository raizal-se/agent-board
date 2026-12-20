import { v2 } from '@agent-board/model';
import { useEffect, useMemo, useRef } from 'react';
import { V5Icon } from '../v5/shell/icons';
import { callV5Read, pageLabel, roleLabel, type V5Page } from '../v5/shell/v5Safe';

export interface ForYouProps {
  state: v2.WithV5;
  actor: string;
  rows: readonly v2.ForYouRow[];
  onNavigate: (page: V5Page, id?: string) => void;
  onClose: () => void;
}

export function ForYou({ state, actor, rows, onNavigate, onClose }: ForYouProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const role = useMemo(
    () => (actor ? callV5Read(() => v2.roleOf(state, actor), null) : null),
    [state, actor],
  );
  const roleText = roleLabel(role);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (typeof node.showModal === 'function' && !node.open) {
      node.showModal();
    } else {
      node.setAttribute('open', '');
    }
    return () => {
      if (typeof node.close === 'function' && node.open) {
        node.close();
      } else {
        node.removeAttribute('open');
      }
    };
  }, []);

  const title = actor
    ? roleText
      ? `For ${actor} · ${roleText}`
      : `For ${actor}`
    : 'For you';

  return (
    <dialog
      ref={dialogRef}
      className="v5-drawer"
      aria-label="For you"
      data-testid="for-you-drawer"
      onCancel={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="v5-drawer-hd">
        <h2>{title}</h2>
        <button
          type="button"
          className="v5-drawer-close"
          aria-label="Close"
          onClick={onClose}
        >
          <V5Icon name="close" size={18} />
        </button>
      </div>

      <div className="v5-drawer-body">
        {rows.length === 0 ? (
          <p className="v5-muted" data-testid="for-you-empty">
            Nothing needs {actor || 'you'} right now.
          </p>
        ) : (
          <ul className="v5-inbox-list" data-testid="for-you-list">
            {rows.map((row, index) => (
              <li key={`${row.kind}-${row.target.page}-${row.target.id ?? index}`}>
                <button
                  type="button"
                  className="v5-inbox-row"
                  data-testid={`for-you-row-${row.kind}`}
                  onClick={() => {
                    onNavigate(row.target.page, row.target.id);
                    onClose();
                  }}
                >
                  <V5Icon name={row.target.page} size={18} />
                  <div>
                    <strong>{row.text}</strong>
                    <small>{pageLabel(row.target.page)}</small>
                  </div>
                  <V5Icon name="right" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
