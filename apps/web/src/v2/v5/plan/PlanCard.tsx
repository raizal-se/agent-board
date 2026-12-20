import { v2 } from '@agent-board/model';
import { DimensionBody } from './DimensionBody';
import {
  STATUS_TONE,
  blockersForPart,
  itemAddresseeLabel,
  itemCode,
  roleLabel,
  sectionDef,
  sigSummary,
  type BriefItem,
  type PlanGraph,
  type PlanMapNode,
} from './planModel';

export interface PlanCardProps {
  state: v2.WithV5;
  graph: PlanGraph;
  node: PlanMapNode;
  position: readonly [number, number];
  actorRole: v2.Role | null;
  focused: boolean;
  dimmed: boolean;
  expanded: boolean;
  childrenIds: readonly string[];
  cardRef: (el: HTMLElement | null) => void;
  onOpen: (id: string, fullWidth?: boolean) => void;
  onToggleExpand: (id: string) => void;
  onAgreePart: (partId: v2.PartId) => void;
  onOpenSection?: (sectionId: v2.SectionId) => void;
}

export function PlanCard({
  state,
  graph,
  node,
  position,
  actorRole,
  focused,
  dimmed,
  expanded,
  childrenIds,
  cardRef,
  onOpen,
  onToggleExpand,
  onAgreePart,
  onOpenSection,
}: PlanCardProps) {
  const [x, y] = position;
  const side: 'product' | 'engineering' | null =
    actorRole === 'product' || actorRole === 'engineering' ? actorRole : null;

  const renderDimensionExtra = () => {
    if (node.nodeType !== 'dimension') return null;
    const ps = node.partStatus;
    const blockers = blockersForPart(graph.items, node.part.id);
    const alreadySigned = side ? Boolean(ps[side]) : false;
    const check = side ? v2.canAgreePart(state, node.part.id, side) : { ok: false, reason: '' };
    const canReagree = node.status === 'Changed' && side !== null && !alreadySigned;

    return (
      <>
        <p className="v5-plan-meta">{sigSummary(ps)}</p>
        <div className="v5-plan-cite-row">
          {node.cites.map((sid) => {
            const def = sectionDef(sid);
            if (!def) return null;
            return (
              <button
                key={sid}
                type="button"
                className="v5-plan-btn quiet sm-cite"
                data-testid={`cite-${node.id}-${sid}`}
                onClick={() => onOpenSection?.(sid)}
                title={`Open §${def.n} ${def.title} in Brief`}
              >
                §{def.n} {def.title}
              </button>
            );
          })}
        </div>
        {blockers.length > 0 && (
          <p className="v5-plan-flag red">
            <b>Blocks</b> · {blockers.map((b) => itemCode(b)).join(', ')}
          </p>
        )}
        {canReagree && side && (
          <div className="v5-plan-row">
            <button
              type="button"
              className="v5-plan-btn primary sm-act"
              data-testid={`agree-part-${node.part.id}`}
              onClick={() => onAgreePart(node.part.id)}
              disabled={!check.ok}
              title={check.ok ? undefined : check.reason}
            >
              Agree {node.part.title} as {roleLabel(side)}
            </button>
            {!check.ok && <span className="v5-plan-reason">{check.reason}</span>}
          </div>
        )}
      </>
    );
  };

  const renderItemExtra = () => {
    if (node.nodeType !== 'item') return null;
    const it: BriefItem = node.item;
    const origin = it.section ? sectionDef(it.section) : undefined;
    return (
      <p className="v5-plan-meta">
        {origin ? `From §${origin.n} ${origin.title}` : 'On the Epic'} · {itemAddresseeLabel(it)}
      </p>
    );
  };

  const renderEpicExtra = () => {
    if (node.nodeType !== 'epic') return null;
    const agreedCount = v2.PLAN_PARTS.filter(
      (p) => graph.nodes[p.id]?.status === 'Agreed',
    ).length;
    return (
      <p className="v5-plan-meta">
        {agreedCount} of {v2.PLAN_PARTS.length} dimensions agreed
      </p>
    );
  };

  const renderFootStatus = () => {
    if (node.nodeType === 'dimension') {
      if (node.status === 'Agreed' && node.partStatus.agreedVersion !== null) {
        return <span className="v5-plan-ok">✓ Brief v{node.partStatus.agreedVersion}</span>;
      }
      return <span className="v5-plan-muted">{node.status}</span>;
    }
    if (node.nodeType === 'item') {
      if (node.status === 'Answered') {
        return <span className="v5-plan-ok">✓ Answered</span>;
      }
      if (node.status === 'Assumed') {
        return (
          <span className="v5-plan-muted">
            Assumed{node.item.assumption?.owner ? ` · ${node.item.assumption.owner}` : ''}
          </span>
        );
      }
      return <span className="v5-plan-blocked">✕ Blocks</span>;
    }
    return <span className="v5-plan-muted">{node.status}</span>;
  };

  const className = [
    'v5-plan-node',
    focused ? 'focused' : '',
    dimmed ? 'dim' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      ref={cardRef}
      className={className}
      data-node={node.id}
      data-testid={`plan-node-${node.id}`}
      data-status={node.status}
      data-type={node.nodeType}
      style={{ transform: `translate(${x}px,${y}px)` }}
    >
      <div className="v5-plan-top">
        <span className="v5-plan-eyebrow">{node.kind}</span>
        <span className="v5-plan-chip" data-tone={STATUS_TONE[node.status]}>
          {node.status}
        </span>
      </div>

      <button
        type="button"
        className="v5-plan-title"
        data-testid={`open-node-${node.id}`}
        onClick={() => onOpen(node.id)}
        title="Open details"
      >
        {node.title}
      </button>

      {node.nodeType === 'dimension' ? (
        <DimensionBody state={state} node={node} items={graph.items} />
      ) : (
        <p className="v5-plan-text">{node.text}</p>
      )}

      {renderDimensionExtra()}
      {renderItemExtra()}
      {renderEpicExtra()}

      {expanded && (
        <div className="v5-plan-more">
          {node.nodeType !== 'epic' && node.fullText && <p>{node.fullText}</p>}
          {childrenIds.length > 0 && (
            <p className="v5-plan-muted">
              {childrenIds.map((cid, idx) => {
                const child = graph.nodes[cid];
                if (!child) return null;
                return (
                  <span key={cid}>
                    {idx > 0 && <br />}
                    {child.title}
                    {child.status ? ` · ${child.status}` : ''}
                  </span>
                );
              })}
            </p>
          )}
          <div className="v5-plan-row">
            <button type="button" className="v5-plan-btn" onClick={() => onOpen(node.id)}>
              Details
            </button>
            <button
              type="button"
              className="v5-plan-btn quiet"
              onClick={() => onOpen(node.id, true)}
            >
              Full width
            </button>
          </div>
        </div>
      )}

      <div className="v5-plan-foot">
        {renderFootStatus()}
        <span className="v5-plan-foot-actions">
          <button
            type="button"
            className="v5-plan-btn quiet"
            aria-expanded={expanded}
            onClick={() => onToggleExpand(node.id)}
          >
            {expanded ? 'Less' : 'More'}
          </button>
          <button
            type="button"
            className="v5-plan-btn quiet"
            data-testid={`details-node-${node.id}`}
            onClick={() => onOpen(node.id)}
          >
            Details ›
          </button>
        </span>
      </div>
    </article>
  );
}
