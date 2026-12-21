import { v2 } from '@agent-board/model';
import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../../epic/formatTime';
import { DimensionBody } from './DimensionBody';
import { PlanText } from './PlanText';
import {
  STATUS_TONE,
  blockersForPart,
  canResolveItem,
  itemAddresseeLabel,
  itemCode,
  itemDetail,
  itemRejectedOptions,
  itemTitle,
  roleLabel,
  sectionDef,
  sigSummary,
  type DimensionMapNode,
  type EpicMapNode,
  type ItemMapNode,
  type PlanGraph,
} from './planModel';

export interface PlanInspectorProps {
  state: v2.WithV5;
  graph: PlanGraph;
  panelKey: string;
  fullWidth: boolean;
  actor: string | null;
  actorRole: v2.Role | null;
  onClose: () => void;
  onToggleFullWidth: () => void;
  onSelectNode: (id: string) => void;
  onTraceNode: (id: string) => void;
  onAgreePart: (partId: v2.PartId) => void;
  onAnswerItem: (threadId: string, answer: string, rejected: string[]) => void;
  onAssumeItem: (threadId: string, text: string, owner: string) => void;
  onOpenSection?: (sectionId: v2.SectionId) => void;
}

export function PlanInspector({
  state,
  graph,
  panelKey,
  fullWidth,
  actor,
  actorRole,
  onClose,
  onToggleFullWidth,
  onSelectNode,
  onTraceNode,
  onAgreePart,
  onAnswerItem,
  onAssumeItem,
  onOpenSection,
}: PlanInspectorProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [rejectedDrafts, setRejectedDrafts] = useState<Record<string, string>>({});
  const [assumeDrafts, setAssumeDrafts] = useState<Record<string, string>>({});
  const [assumeOwners, setAssumeOwners] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    setFormError('');
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    headingRef.current?.focus({ preventScroll: true });
  }, [panelKey]);

  const node = panelKey !== 'issues' ? graph.nodes[panelKey] : undefined;
  if (panelKey !== 'issues' && !node) return null;

  const label = node ? node.kind : 'Unclear items';
  const side: 'product' | 'engineering' | null =
    actorRole === 'product' || actorRole === 'engineering' ? actorRole : null;

  const renderDimensionDetails = (n: DimensionMapNode) => {
    const v5 = v2.v5State(state);
    const ps = n.partStatus;
    const blockers = blockersForPart(graph.items, n.part.id);
    const alreadySigned = side ? Boolean(ps[side]) : false;
    const check = side ? v2.canAgreePart(state, n.part.id, side) : { ok: false, reason: '' };
    const childrenIds = graph.keys.filter((k) => graph.nodes[k]?.parent === n.id);
    const showSpecialBody =
      n.part.id === 'scope' || n.part.id === 'commitment' || n.part.id === 'uncertainty';

    return (
      <>
        <h2 ref={headingRef} tabIndex={-1}>
          {n.part.title}
        </h2>
        <p className="v5-plan-status-line">
          <span className="v5-plan-chip" data-tone={STATUS_TONE[n.status]}>
            {n.status}
          </span>
          <span className="v5-plan-muted">{sigSummary(ps)}</span>
        </p>

        {ps.agreedVersion !== null && (
          <p className="v5-plan-muted">
            Agreed against: <b>Brief v{ps.agreedVersion}</b>
          </p>
        )}

        {n.status !== 'Agreed' && (
          <>
            {side === null ? (
              <p className="v5-plan-reason">Product and Engineering agree the Plan.</p>
            ) : alreadySigned ? (
              <p className="v5-plan-reason">
                {roleLabel(side)} agreed · waiting on{' '}
                {side === 'product' ? 'Engineering' : 'Product'}
              </p>
            ) : check.ok ? (
              <div className="v5-plan-row">
                <button
                  type="button"
                  className="v5-plan-btn primary"
                  data-testid={`inspector-agree-part-${n.part.id}`}
                  onClick={() => onAgreePart(n.part.id)}
                >
                  Agree {n.part.title} as {roleLabel(side)}
                </button>
              </div>
            ) : (
              <p className="v5-plan-reason" data-testid={`inspector-agree-blocked-${n.part.id}`}>
                {check.reason || 'Confirm cited Brief sections first.'}
              </p>
            )}
          </>
        )}

        {showSpecialBody && <DimensionBody state={state} node={n} items={graph.items} rich />}

        <h3>Cited Brief sections</h3>
        {n.cites.map((sid) => {
          const def = sectionDef(sid);
          if (!def) return null;
          const sec = v5.brief.sections[sid];
          const secStatus = def.owner ? v2.sectionStatus(state, sid) : null;
          return (
            <div key={sid} className="v5-plan-notice" data-testid={`cited-section-${sid}`}>
              <div className="v5-plan-top">
                <b>
                  §{def.n} {def.title}
                </b>
                {secStatus && (
                  <span className="v5-plan-chip" data-tone={STATUS_TONE[secStatus]}>
                    {secStatus}
                  </span>
                )}
              </div>
              {sec?.text ? (
                <PlanText className="v5-plan-cited-body" text={sec.text} rich />
              ) : (
                <p className="v5-plan-muted">No text in §{def.n} yet.</p>
              )}
              {onOpenSection && (
                <button
                  type="button"
                  className="v5-plan-btn quiet"
                  onClick={() => onOpenSection(sid)}
                >
                  Open §{def.n} in Brief
                </button>
              )}
            </div>
          );
        })}

        {childrenIds.length > 0 && (
          <>
            <h3>Decisions &amp; unclear items</h3>
            <ul className="v5-plan-branches">
              {childrenIds.map((cid) => {
                const child = graph.nodes[cid];
                if (!child) return null;
                return (
                  <li key={cid}>
                    <button
                      type="button"
                      className="v5-plan-linkish"
                      onClick={() => onSelectNode(cid)}
                    >
                      {child.title}
                    </button>
                    <span className="v5-plan-chip" data-tone={STATUS_TONE[child.status]}>
                      {child.status}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {blockers.length > 0 && (
          <div className="v5-plan-notice red">
            <b>Blocking agreement</b>
            <p>{blockers.map((b) => `${itemCode(b)}: ${itemTitle(state, b)}`).join(' · ')}</p>
          </div>
        )}
      </>
    );
  };

  const renderItemDetails = (n: ItemMapNode) => {
    const it = n.item;
    const origin = it.section ? sectionDef(it.section) : undefined;
    const canAct = canResolveItem(it, actor, actorRole);
    const detail = itemDetail(state, it);
    const rejected = itemRejectedOptions(state, it);
    const answerVal = answerDrafts[it.id] ?? '';
    const rejectedVal = rejectedDrafts[it.id] ?? '';
    const assumeVal = assumeDrafts[it.id] ?? '';
    const ownerVal = assumeOwners[it.id] ?? '';

    const submitAnswer = () => {
      const trimmed = answerVal.trim();
      if (!trimmed) {
        setFormError('Write an answer first.');
        return;
      }
      const rejectedList = rejectedVal
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      setFormError('');
      onAnswerItem(it.id, trimmed, rejectedList);
      setAnswerDrafts((prev) => ({ ...prev, [it.id]: '' }));
      setRejectedDrafts((prev) => ({ ...prev, [it.id]: '' }));
    };

    const submitAssume = () => {
      const txt = assumeVal.trim();
      const own = ownerVal.trim();
      if (!txt || !own) {
        setFormError('Enter both the assumption text and a named owner.');
        return;
      }
      setFormError('');
      onAssumeItem(it.id, txt, own);
      setAssumeDrafts((prev) => ({ ...prev, [it.id]: '' }));
      setAssumeOwners((prev) => ({ ...prev, [it.id]: '' }));
    };

    return (
      <>
        <h2 ref={headingRef} tabIndex={-1}>
          {n.title}
        </h2>
        <p className="v5-plan-status-line">
          <span className="v5-plan-chip" data-tone={STATUS_TONE[it.status]}>
            {it.status}
          </span>
          <span className="v5-plan-muted">Addressed to {itemAddresseeLabel(it)}</span>
        </p>

        {origin && onOpenSection && (
          <div className="v5-plan-links">
            <button
              type="button"
              className="v5-plan-btn quiet"
              onClick={() => onOpenSection(origin.id)}
            >
              Origin: §{origin.n} {origin.title}
            </button>
          </div>
        )}

        {it.status === 'Answered' && (
          <>
            <div className="v5-plan-notice green">
              <b>Answered: {it.thread.decision?.text || ''}</b>
              <p>
                Recorded by {it.thread.decision?.by || it.thread.by}
                {it.thread.decision?.at ? ` · ${formatTime(it.thread.decision.at)}` : ''}. This
                decision lives under Approach.
              </p>
            </div>
            {rejected.length > 0 && (
              <details open>
                <summary>Rejected options ({rejected.length})</summary>
                {rejected.map((opt, idx) => (
                  <div key={idx} className="v5-plan-rejected">
                    <b>{opt}</b>
                  </div>
                ))}
              </details>
            )}
          </>
        )}

        {it.status === 'Assumed' && (
          <div className="v5-plan-notice amber">
            <b>Assumed · Owner: {it.assumption?.owner || ''}</b>
            <p>{it.assumption?.text || ''}</p>
            <p className="v5-plan-muted">
              Listed in Brief §9 Assumptions and under Uncertainty. Does not block agreement.
            </p>
          </div>
        )}

        {it.status === 'Blocks' && (
          <div className="v5-plan-notice red">
            <b>Blocks</b>
            <p>
              {detail || 'Answer or write an assumption with a named owner to clear this blocker.'}
            </p>
          </div>
        )}

        {it.status !== 'Answered' && canAct && (
          <>
            {formError && (
              <p className="v5-plan-flag red" role="alert" data-testid="item-form-error">
                {formError}
              </p>
            )}

            <h3>Record an answer</h3>
            <label>
              Decision
              <textarea
                data-testid={`answer-input-${it.id}`}
                aria-label="Answer text"
                placeholder="Write the decision…"
                value={answerVal}
                onChange={(ev) =>
                  setAnswerDrafts((prev) => ({ ...prev, [it.id]: ev.target.value }))
                }
              />
            </label>
            <label>
              Rejected options (optional, one per line)
              <textarea
                data-testid={`rejected-input-${it.id}`}
                aria-label="Rejected options"
                placeholder="Options considered and rejected…"
                value={rejectedVal}
                onChange={(ev) =>
                  setRejectedDrafts((prev) => ({ ...prev, [it.id]: ev.target.value }))
                }
              />
            </label>
            <div className="v5-plan-row">
              <button
                type="button"
                className="v5-plan-btn primary"
                data-testid={`submit-answer-${it.id}`}
                onClick={submitAnswer}
              >
                Record answer
              </button>
            </div>

            <h3>Or write down an assumption</h3>
            <label>
              Assumption text
              <textarea
                data-testid={`assume-input-${it.id}`}
                placeholder="What are we assuming for now?"
                value={assumeVal}
                onChange={(ev) =>
                  setAssumeDrafts((prev) => ({ ...prev, [it.id]: ev.target.value }))
                }
              />
            </label>
            <label>
              Assumption owner
              {state.people.length > 0 ? (
                <select
                  data-testid={`assume-owner-${it.id}`}
                  value={ownerVal}
                  onChange={(ev) =>
                    setAssumeOwners((prev) => ({ ...prev, [it.id]: ev.target.value }))
                  }
                >
                  <option value="">Choose a person…</option>
                  {state.people.map((p) => {
                    const r = v2.roleOf(state, p.name);
                    return (
                      <option key={p.name} value={p.name}>
                        {p.name}
                        {r ? ` · ${roleLabel(r)}` : ''}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <input
                  type="text"
                  data-testid={`assume-owner-${it.id}`}
                  placeholder="Person name"
                  value={ownerVal}
                  onChange={(ev) =>
                    setAssumeOwners((prev) => ({ ...prev, [it.id]: ev.target.value }))
                  }
                />
              )}
            </label>
            <div className="v5-plan-row">
              <button
                type="button"
                className="v5-plan-btn"
                data-testid={`submit-assume-${it.id}`}
                onClick={submitAssume}
              >
                Record as Assumed
              </button>
            </div>
          </>
        )}

        {it.status !== 'Answered' && !canAct && (
          <p className="v5-plan-reason">
            Only {itemAddresseeLabel(it)}, Product, or Engineering can answer or assume this item.
          </p>
        )}
      </>
    );
  };

  const renderEpicDetails = (n: EpicMapNode) => (
    <>
      <h2 ref={headingRef} tabIndex={-1}>
        {n.title}
      </h2>
      {n.text && <PlanText className="v5-plan-lead" text={n.text} rich />}
      <p className="v5-plan-status-line">
        <span className="v5-plan-chip" data-tone={STATUS_TONE[n.status]}>
          {n.status}
        </span>
        <span className="v5-plan-muted">Brief v{graph.briefVersion}</span>
      </p>
      <h3>Contract dimensions</h3>
      <ul className="v5-plan-branches">
        {v2.PLAN_PARTS.map((p) => {
          const dimNode = graph.nodes[p.id];
          if (!dimNode) return null;
          return (
            <li key={p.id}>
              <button
                type="button"
                className="v5-plan-linkish"
                onClick={() => onSelectNode(p.id)}
              >
                {p.title}
              </button>
              <span className="v5-plan-chip" data-tone={STATUS_TONE[dimNode.status]}>
                {dimNode.status}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );

  const renderIssuesPanel = () => (
    <>
      <h2 ref={headingRef} tabIndex={-1}>
        Unclear items
      </h2>
      <p className="v5-plan-lead">
        Blocking items must be answered or assumed before Product and Engineering can agree.
      </p>
      {graph.items.length === 0 ? (
        <p className="v5-plan-muted">No unclear items.</p>
      ) : (
        graph.items.map((it) => (
          <div
            key={it.id}
            className={`v5-plan-issue ${it.status === 'Blocks' ? '' : 'closed'}`}
          >
            <div className="v5-plan-top">
              <span className="v5-plan-chip" data-tone={STATUS_TONE[it.status]}>
                {it.status}
              </span>
              <button
                type="button"
                className="v5-plan-linkish"
                onClick={() => onSelectNode(it.id)}
              >
                {itemCode(it)} · {itemTitle(state, it)}
              </button>
            </div>
            <div className="v5-plan-row">
              <button
                type="button"
                className="v5-plan-btn quiet"
                onClick={() => onTraceNode(it.id)}
              >
                Show on map
              </button>
            </div>
          </div>
        ))
      )}
    </>
  );

  return (
    <aside className="v5-plan-panel" aria-label="Plan details" data-testid="plan-inspector">
      <div className="v5-plan-panel-bar">
        <span className="v5-plan-eyebrow">{label}</span>
        <div className="v5-plan-panel-bar-actions">
          <button
            type="button"
            className="v5-plan-btn quiet"
            aria-label={fullWidth ? 'Exit full width' : 'Full width'}
            title={fullWidth ? 'Exit full width' : 'Full width'}
            onClick={onToggleFullWidth}
          >
            ⤢
          </button>
          <button
            type="button"
            className="v5-plan-btn quiet"
            aria-label="Close details"
            title="Close details"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </div>
      <div className="v5-plan-panel-body" ref={bodyRef}>
        {panelKey === 'issues'
          ? renderIssuesPanel()
          : node?.nodeType === 'dimension'
            ? renderDimensionDetails(node)
            : node?.nodeType === 'item'
              ? renderItemDetails(node)
              : node?.nodeType === 'epic'
                ? renderEpicDetails(node)
                : null}
      </div>
    </aside>
  );
}
