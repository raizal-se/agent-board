import { v2 } from '@agent-board/model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import { canActor } from './viewer';

export function useLinkReview(doc: Y.Doc, actor: v2.Actor | null, state: v2.EpicState) {
  const confirmPerm = useMemo(() => canActor('confirm-link', actor, state), [actor, state]);

  const linkProblemFor = useCallback(
    (link: v2.Link): string | null => {
      const otherConfirmedState: v2.EpicState = {
        ...state,
        links: state.links.filter((l) => l.state === 'confirmed' && l.id !== link.id),
      };
      return v2.linkProblem(otherConfirmedState, link.from, link.to);
    },
    [state],
  );

  const handleConfirmLink = useCallback(
    (link: v2.Link) => {
      if (!actor || !confirmPerm.ok) return;
      if (linkProblemFor(link)) return;
      v2.confirmLink(doc, link.id, { by: actor.person });
    },
    [actor, confirmPerm.ok, doc, linkProblemFor],
  );

  const handleRejectLink = useCallback(
    (linkId: string) => {
      if (!actor || !confirmPerm.ok) return;
      v2.rejectLink(doc, linkId, { by: actor.person });
    },
    [actor, confirmPerm.ok, doc],
  );

  return { confirmPerm, linkProblemFor, handleConfirmLink, handleRejectLink };
}
