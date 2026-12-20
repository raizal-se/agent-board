import type { v2 } from '@agent-board/model';
import type * as Y from 'yjs';

/** Placeholder for lane D (Brief). Overwritten at merge. */
export function BriefPage({
  onPresent,
}: {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string;
  onPresent?: () => void;
}) {
  return (
    <section className="v5-placeholder" data-testid="brief-page">
      <h1>Brief</h1>
      {onPresent && (
        <button type="button" className="v5-btn" onClick={onPresent}>
          Present
        </button>
      )}
    </section>
  );
}
