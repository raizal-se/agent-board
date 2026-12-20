import type { v2 } from '@agent-board/model';
import type * as Y from 'yjs';

/** Placeholder for lane P (Present). Overwritten at merge. */
export function PresentView({
  onClose,
}: {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string;
  onClose: () => void;
}) {
  return (
    <section className="v5-placeholder" data-testid="present-view">
      <h1>Presentation</h1>
      <button type="button" className="v5-btn" onClick={onClose}>
        Exit
      </button>
    </section>
  );
}
