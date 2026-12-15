import { v2 } from '@agent-board/model';
import type * as Y from 'yjs';
import { ArrowRightIcon, CheckIcon } from './icons';

export function ProposalCard({
  doc,
  state,
  message,
  actor,
  isRevision,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  message: v2.Message;
  actor: v2.Actor;
  isRevision: boolean;
}) {
  const proposal = message.proposal;
  if (!proposal) return null;

  const usePerm = v2.can('use-proposal', actor, state);
  const titleByKey = new Map(proposal.tasks.map((t) => [t.key, t.title]));

  const handleUse = () => {
    if (!usePerm.ok || proposal.usedBy) return;
    v2.useProposal(doc, message.id, { by: actor.person });
  };

  return (
    <div className="v2-proposal-card" data-testid={`proposal-card-${message.id}`}>
      <div className="v2-proposal-head">
        <span>
          Proposed split ({proposal.tasks.length} {proposal.tasks.length === 1 ? 'task' : 'tasks'})
        </span>
        {isRevision && !proposal.usedBy && (
          <span className="v2-proposal-badge" data-testid="new-proposal-badge">
            New proposal · Review changes
          </span>
        )}
      </div>

      <ol className="v2-proposal-tasks">
        {proposal.tasks.map((t) => (
          <li key={t.key}>
            <strong>{t.title}</strong>
            {t.goal ? ` — ${t.goal}` : ''}
          </li>
        ))}
      </ol>

      {proposal.links.length > 0 && (
        <div className="v2-proposal-links" aria-label="Suggested links">
          {proposal.links.map((l) => (
            <span key={`${l.from}-${l.to}`} className="v2-proposal-link-pill">
              <span>{titleByKey.get(l.from) ?? l.from}</span>
              <ArrowRightIcon size={12} />
              <span>{titleByKey.get(l.to) ?? l.to}</span>
            </span>
          ))}
        </div>
      )}

      <div className="v2-proposal-actions">
        {proposal.usedBy ? (
          <span className="v2-proposal-used" data-testid="proposal-used-by">
            <CheckIcon size={13} />
            <span>Used by {proposal.usedBy}</span>
          </span>
        ) : (
          <>
            <button
              type="button"
              className="v2-btn v2-btn-sm v2-btn-primary"
              data-testid="use-proposal-button"
              disabled={!usePerm.ok}
              title={usePerm.ok ? undefined : usePerm.why}
              onClick={handleUse}
            >
              Use this
            </button>
            {!usePerm.ok && (
              <span className="v2-disabled-reason" data-testid="use-proposal-reason">
                {usePerm.why}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
