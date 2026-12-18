import { v2 } from '@agent-board/model';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { ArrowRightIcon, CheckIcon } from './icons';
import { canActor } from './viewer';

const normTitle = (t: string) => t.trim().toLowerCase();

export interface ProposalDiff {
  added: v2.Proposal['tasks'];
  unchanged: v2.Proposal['tasks'];
  notInSplit: v2.Task[];
}

export function diffProposalByTitle(proposal: v2.Proposal, existingTasks: readonly v2.Task[]): ProposalDiff {
  const existingByTitle = new Map(existingTasks.map((t) => [normTitle(t.title), t]));
  const proposedTitles = new Set(proposal.tasks.map((t) => normTitle(t.title)));

  const added: v2.Proposal['tasks'] = [];
  const unchanged: v2.Proposal['tasks'] = [];
  for (const t of proposal.tasks) {
    if (existingByTitle.has(normTitle(t.title))) unchanged.push(t);
    else added.push(t);
  }
  const notInSplit = existingTasks.filter((t) => !proposedTitles.has(normTitle(t.title)));
  return { added, unchanged, notInSplit };
}

/**
 * Applies a revised proposal without duplicating existing tasks:
 * adds only tasks whose title is not yet on the epic, adds new valid proposed links,
 * leaves tasks not in the new split untouched, and marks the proposal used in one transaction.
 */
function applyRevisedProposal(doc: Y.Doc, state: v2.EpicState, message: v2.Message, by: string): void {
  const proposal = message.proposal;
  if (!proposal) return;
  const now = Date.now();
  const existingByTitle = new Map(state.tasks.map((t) => [normTitle(t.title), t.id]));
  const existingLinks = new Set(state.links.map((l) => `${l.from}|${l.to}`));

  doc.transact(() => {
    const idByKey = new Map<string, string>();
    let addedIndex = 0;
    for (const t of proposal.tasks) {
      const existingId = existingByTitle.get(normTitle(t.title));
      if (existingId) {
        idByKey.set(t.key, existingId);
      } else {
        const id = v2.addTask(doc, { title: t.title, goal: t.goal, by, at: now + addedIndex++ });
        idByKey.set(t.key, id);
      }
    }
    for (const l of proposal.links) {
      const from = idByKey.get(l.from);
      const to = idByKey.get(l.to);
      if (!from || !to || from === to) continue;
      const pairKey = `${from}|${to}`;
      if (existingLinks.has(pairKey)) continue;
      existingLinks.add(pairKey);
      v2.addLink(doc, { from, to, by: message.by, byAgent: message.byAgent, at: now });
    }
    const messages = v2.messagesMap(doc);
    const current = messages.get(message.id);
    if (current?.proposal) {
      messages.set(message.id, { ...current, proposal: { ...current.proposal, usedBy: by } });
    }
  });
}

export function ProposalCard({
  doc,
  state,
  message,
  actor,
  isNewest,
  isRevision,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  message: v2.Message;
  actor: v2.Actor | null;
  isNewest: boolean;
  isRevision: boolean;
}) {
  const proposal = message.proposal;
  if (!proposal) return null;

  const usePerm = canActor('use-proposal', actor, state);
  const planNotAgreed = v2.planStatus(state).status !== 'agreed';
  const titleByKey = new Map(proposal.tasks.map((t) => [t.key, t.title]));
  const showDiff = isRevision && isNewest && !proposal.usedBy;
  const diff = useMemo(
    () => (showDiff ? diffProposalByTitle(proposal, state.tasks) : null),
    [showDiff, proposal, state.tasks],
  );

  const handleUse = () => {
    if (!actor || !usePerm.ok || proposal.usedBy || !isNewest) return;
    if (isRevision) {
      applyRevisedProposal(doc, state, message, actor.person);
    } else {
      v2.useProposal(doc, message.id, { by: actor.person });
    }
  };

  const linkCount = proposal.links.length;

  return (
    <div className={`ep-proposal${proposal.usedBy ? ' is-used' : ''}`} data-testid={`proposal-card-${message.id}`}>
      <div className="ep-proposal-head">
        <span className="ep-mu">
          {proposal.tasks.length} {proposal.tasks.length === 1 ? 'task' : 'tasks'}
          {linkCount > 0 ? `, ${linkCount} ${linkCount === 1 ? 'link' : 'links'}` : ''}
        </span>
        {showDiff && (
          <span className="ep-chip ep-chip-new" data-testid="new-proposal-badge">
            New proposal · Review changes
          </span>
        )}
      </div>

      {diff ? (
        <div className="ep-proposal-diff" data-testid="proposal-diff">
          {diff.added.length > 0 && (
            <div data-testid="proposal-diff-new">
              <span className="ep-k">New tasks ({diff.added.length})</span>
              <ul className="ep-proposal-tasks">
                {diff.added.map((t) => (
                  <li key={t.key}>
                    <b>{t.title}</b>
                    {t.goal ? <span className="ep-mu"> · {t.goal}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {diff.notInSplit.length > 0 && (
            <div data-testid="proposal-diff-removed">
              <span className="ep-k">No longer in this split (kept on board)</span>
              <ul className="ep-proposal-tasks">
                {diff.notInSplit.map((t) => (
                  <li key={t.id}>
                    {t.number} · {t.title}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {diff.unchanged.length > 0 && (
            <div data-testid="proposal-diff-unchanged">
              <span className="ep-k">Unchanged ({diff.unchanged.length})</span>
              <ul className="ep-proposal-tasks">
                {diff.unchanged.map((t) => (
                  <li key={t.key}>{t.title}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="ep-proposal-list">{proposal.tasks.map((t) => t.title).join(' · ')}</p>
      )}

      {linkCount > 0 && !proposal.usedBy && (
        <div className="ep-proposal-links" aria-label="Suggested links">
          {proposal.links.map((l) => (
            <span key={`${l.from}-${l.to}`} className="ep-proposal-link">
              {titleByKey.get(l.from) ?? l.from} <ArrowRightIcon size={11} className="ep-inline-icon" />
              <span className="v2-sr-only">before</span> {titleByKey.get(l.to) ?? l.to}
            </span>
          ))}
        </div>
      )}

      {planNotAgreed && !proposal.usedBy && isNewest && (
        <p className="ep-proposal-plan-warn" data-testid="proposal-plan-warning">
          Plan not agreed yet. You can still split into tasks, or agree the plan first.
        </p>
      )}

      <div className="ep-proposal-actions">
        {proposal.usedBy ? (
          <span className="ep-chip ep-chip-used" data-testid="proposal-used-by">
            <CheckIcon size={11} />
            <span>Used by {proposal.usedBy}</span>
          </span>
        ) : !isNewest ? (
          <span className="v2-disabled-reason" data-testid="proposal-replaced">
            Replaced by a newer split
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
