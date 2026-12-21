import { v2 } from '@agent-board/model';
import type * as Y from 'yjs';
import { formatTime } from '../../epic/formatTime';
import { CheckIcon, CloseIcon } from '../../epic/icons';
import { BriefMarkdown } from './BriefMarkdown';
import { type BriefItem, confirmerLabel, questionTextOf, roleLabel, type SourceRow } from './helpers';

export interface BriefSidePanelProps {
  doc: Y.Doc;
  state: v2.WithV5;
  sectionDef: v2.SectionDef;
  sectionData: v2.BriefSection | undefined;
  status: v2.SectionStatus | null;
  confirmRecord: v2.SectionConfirm | null;
  actor: string | null;
  /** The actor's side; any side may confirm. */
  actorSide: v2.PersonSide | null;
  openProposalsCount: number;
  sectionItems: BriefItem[];
  allOpenItems: BriefItem[];
  sourceRows: SourceRow[];
  onCloseSheet: () => void;
  onStartQuestion: () => void;
  /** Workshop images by file name, for `![](name.png)` in section text. */
  images?: ReadonlyMap<string, string>;
}

export function BriefSidePanel({
  doc,
  state,
  sectionDef,
  sectionData,
  status,
  confirmRecord,
  actor,
  actorSide,
  openProposalsCount,
  sectionItems,
  allOpenItems,
  sourceRows,
  onCloseSheet,
  onStartQuestion,
  images,
}: BriefSidePanelProps) {
  const isDerived = sectionDef.owner === null;
  const canConfirm = !isDerived && actor !== null && actorSide !== null;

  const blocksCount = (sectionDef.id === 's10' ? allOpenItems : sectionItems).filter(
    (it) => it.status === 'Blocks',
  ).length;
  const assumedCount = (sectionDef.id === 's10' ? allOpenItems : sectionItems).filter(
    (it) => it.status === 'Assumed',
  ).length;
  const checkedCount = sourceRows.filter((s) => s.status === 'Checked').length;

  return (
    <aside className="bf-side" aria-label="Section details" data-testid="brief-side-panel" tabIndex={-1}>
      <div className="bf-side-in">
        <button
          type="button"
          className="bf-btn quiet bf-icon bf-sheet-close"
          aria-label="Close details"
          onClick={onCloseSheet}
        >
          <CloseIcon size={16} />
        </button>

        <span className="bf-eyebrow">
          §{sectionDef.n}
          {!isDerived && ` · ${roleLabel(sectionDef.owner)}`}
          {!isDerived && status ? ` · ${status}` : ''}
        </span>
        <h3>{sectionDef.title}</h3>

        {!isDerived ? (
          <>
            <div className="bf-block">
              <span className="bf-eyebrow">Section text</span>
              <BriefMarkdown
                text={sectionData?.text ?? ''}
                images={images}
                fallback="Not written yet."
                className="bf-side-text"
                testId="brief-side-text"
              />
            </div>

            <div className="bf-block">
              <span className="bf-eyebrow">Ownership</span>
              <p className="bf-small">
                Owned by <b>{roleLabel(sectionDef.owner)}</b>.
                {status === 'Confirmed' && confirmRecord && (
                  <>
                    {' '}
                    Confirmed by <b>{confirmerLabel(confirmRecord, sectionDef.owner)}</b> ({formatTime(confirmRecord.at)}).
                  </>
                )}
              </p>
              {status !== 'Confirmed' && (
                <div style={{ marginTop: 10 }}>
                  {canConfirm && actor && actorSide ? (
                    <button
                      type="button"
                      className="bf-btn primary sm"
                      onClick={() =>
                        v2.confirmSection(doc, {
                          section: sectionDef.id,
                          person: actor,
                          role: actorSide,
                        })
                      }
                    >
                      <CheckIcon size={14} />
                      Confirm{actorSide !== sectionDef.owner ? ` as ${roleLabel(actorSide)}` : ''}
                    </button>
                  ) : (
                    <p className="bf-reason">
                      Only people on this board confirm this section.
                    </p>
                  )}
                </div>
              )}
            </div>

            {openProposalsCount > 0 && (
              <div className="bf-block">
                <span className="bf-eyebrow">Proposals</span>
                <p className="bf-small">
                  {openProposalsCount} proposed {openProposalsCount === 1 ? 'update' : 'updates'} on
                  this section.
                </p>
              </div>
            )}

            <div className="bf-block">
              <span className="bf-eyebrow">Questions</span>
              {blocksCount === 0 && assumedCount === 0 ? (
                <p className="bf-muted bf-small">No open questions on this section.</p>
              ) : (
                <p className="bf-small">
                  {blocksCount > 0 && (
                    <span>
                      <b>{blocksCount}</b> Blocks
                    </span>
                  )}
                  {blocksCount > 0 && assumedCount > 0 && ' · '}
                  {assumedCount > 0 && (
                    <span>
                      <b>{assumedCount}</b> Assumed
                    </span>
                  )}
                </p>
              )}
              {sectionItems.length > 0 && (
                <ul className="bf-side-questions">
                  {sectionItems.map((it) => (
                    <li key={it.id}>
                      <span className={`bf-chip ${it.status === 'Blocks' ? 'bad' : 'warn'}`}>{it.status}</span>{' '}
                      {questionTextOf(state, it)}
                    </li>
                  ))}
                </ul>
              )}
              {actor && (
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="bf-btn sm" onClick={onStartQuestion}>
                    Raise question
                  </button>
                </div>
              )}
            </div>

            {sectionData?.editedBy && (
              <div className="bf-block">
                <span className="bf-eyebrow">Last edit</span>
                <p className="bf-small bf-muted">
                  {sectionData.editedBy} · {formatTime(sectionData.editedAt)} · meaning v
                  {sectionData.meaningVersion}
                </p>
              </div>
            )}
          </>
        ) : sectionDef.id === 's10' ? (
          <div className="bf-block">
            <p className="bf-small bf-muted">Collected from open questions across the Brief.</p>
            <p className="bf-small">
              <b>{blocksCount}</b> Blocks · <b>{assumedCount}</b> Assumed
            </p>
          </div>
        ) : (
          <div className="bf-block">
            <p className="bf-small bf-muted">Collected from Workshop sources.</p>
            <p className="bf-small">
              <b>{checkedCount}</b> Checked · <b>{sourceRows.length - checkedCount}</b> Not checked
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
