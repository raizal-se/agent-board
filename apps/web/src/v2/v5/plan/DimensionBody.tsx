import { v2 } from '@agent-board/model';
import {
  itemCode,
  itemTitle,
  parseScope,
  type BriefItem,
  type DimensionMapNode,
} from './planModel';
import { PlanText } from './PlanText';

export interface DimensionBodyProps {
  state: v2.WithV5;
  node: DimensionMapNode;
  items: readonly BriefItem[];
  /** Render Brief text as markdown (the details panel). */
  rich?: boolean;
}

export function DimensionBody({ state, node, items, rich = false }: DimensionBodyProps) {
  const v5 = v2.v5State(state);
  const id = node.part.id;

  if (id === 'scope') {
    const s6Text = v5.brief.sections.s6?.text || '';
    const { inList, outList, extra } = parseScope(s6Text);
    if (inList.length > 0 || outList.length > 0) {
      return (
        <>
          <div className="v5-plan-scope-lists">
            <div>
              <b>In</b>
              <ul>
                {inList.map((entry, idx) => (
                  <li key={idx}>{entry}</li>
                ))}
              </ul>
            </div>
            <div>
              <b>Out</b>
              <ul>
                {outList.map((entry, idx) => (
                  <li key={idx}>{entry}</li>
                ))}
              </ul>
            </div>
          </div>
          {extra && <PlanText className="v5-plan-text" text={extra} rich={rich} />}
        </>
      );
    }
  }

  if (id === 'commitment') {
    const s8Text = v5.brief.sections.s8?.text?.trim() || node.text;
    const byRole = (targetRole: v2.Role) =>
      state.people
        .filter((p) => v2.roleOf(state, p.name) === targetRole)
        .map((p) => p.name)
        .join(', ');
    const pr = byRole('product');
    const en = byRole('engineering');
    const qa = byRole('qa');
    const groups = [
      pr ? `Product (${pr})` : '',
      en ? `Engineering (${en})` : '',
      qa ? `QA (${qa})` : '',
    ].filter(Boolean);

    return (
      <>
        {s8Text ? <PlanText className="v5-plan-text" text={s8Text} rich={rich} /> : <p className="v5-plan-text">Not written in §8 yet.</p>}
        {groups.length > 0 && (
          <p className="v5-plan-meta">
            <b>Responsible:</b> {groups.join(' · ')}
          </p>
        )}
      </>
    );
  }

  if (id === 'uncertainty') {
    const s9Text = v5.brief.sections.s9?.text?.trim() || '';
    const blocks = items.filter((it) => it.status === 'Blocks');
    const assumed = items.filter((it) => it.status === 'Assumed');

    return (
      <div className="v5-plan-unc-lists">
        {blocks.length > 0 ? (
          <div className="v5-plan-unc-group">
            <b>Blocks ({blocks.length})</b>
            <ul>
              {blocks.map((b) => (
                <li key={b.id}>
                  {itemCode(b)}: {itemTitle(state, b)}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="v5-plan-meta">No blocking items.</p>
        )}
        {assumed.length > 0 && (
          <div className="v5-plan-unc-group">
            <b>Assumed ({assumed.length})</b>
            <ul>
              {assumed.map((a) => (
                <li key={a.id}>
                  {a.assumption?.text || itemTitle(state, a)}{' '}
                  {a.assumption?.owner && (
                    <span className="v5-plan-muted">({a.assumption.owner})</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {s9Text && <PlanText className="v5-plan-text" text={s9Text} rich={rich} />}
      </div>
    );
  }

  if (!node.text) return <p className="v5-plan-text">Not written in the Brief yet.</p>;
  return <PlanText className="v5-plan-text" text={node.text} rich={rich} />;
}
