import type { v2 } from '@agent-board/model';
import type * as Y from 'yjs';

/** Placeholder for lane E (Plan). Overwritten at merge. */
export function PlanPage(_props: {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string;
}) {
  return (
    <section className="v5-placeholder" data-testid="plan-page">
      <h1>Plan</h1>
    </section>
  );
}
