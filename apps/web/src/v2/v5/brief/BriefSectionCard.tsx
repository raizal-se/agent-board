import { v2 } from '@agent-board/model';
import { Fragment, useState } from 'react';
import type * as Y from 'yjs';
import { formatTime } from '../../epic/formatTime';
import { CheckIcon } from '../../epic/icons';
import { BriefItemCard } from './BriefItemCard';
import { BriefMarkdown } from './BriefMarkdown';
import { type BriefItem, confirmerLabel, roleLabel, type SourceRow, statusChipClass } from './helpers';
import { diffParagraphs } from './textDiff';

export interface BriefSectionCardProps {
  doc: Y.Doc;
  state: v2.WithV5;
  sectionDef: v2.SectionDef;
  sectionData: v2.BriefSection | undefined;
  status: v2.SectionStatus | null;
  actor: string | null;
  /** Owning role of the actor; only the owning side edits a section directly. */
  actorRole: v2.Role | null;
  /** The actor's side (any side may confirm a section and accept or dismiss a proposal). */
  actorSide: v2.PersonSide | null;
  selected: boolean;
  proposals: v2.BriefProposal[];
  sectionItems: BriefItem[];
  allOpenItems: BriefItem[];
  assumedItems: BriefItem[];
  sourceRows: SourceRow[];
  isEditing: boolean;
  isRaisingQuestion: boolean;
  onSelect: () => void;
  onOpenDetails: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onStartQuestion: () => void;
  onCancelQuestion: () => void;
  onJumpSection: (id: v2.SectionId) => void;
  onOpenPlan?: (threadId?: string) => void;
  /** Workshop images by file name, for `![](name.png)` in section text. */
  images?: ReadonlyMap<string, string>;
}

function ProposalDiff({ before, after }: { before: string; after: string }) {
  const blocks = diffParagraphs(before, after);
  if (!blocks.length) return null;
  return (
    <div className="bf-diff-box" data-testid="proposal-diff">
      {blocks.map((block, idx) => {
        if (block.kind === 'same') {
          return (
            <p key={idx} className="bf-sd same">
              {block.text}
            </p>
          );
        }
        if (block.kind === 'del') {
          return (
            <p key={idx} className="bf-sd del">
              <del>{block.text}</del>
            </p>
          );
        }
        if (block.kind === 'add') {
          return (
            <p key={idx} className="bf-sd add">
              <ins>{block.text}</ins>
            </p>
          );
        }
        return (
          <p key={idx} className="bf-sd chg">
            {block.parts.map((part, pIdx) => {
              if (part.op === '=') return <Fragment key={pIdx}>{part.text}</Fragment>;
              if (part.op === '+') return <ins key={pIdx}>{part.text}</ins>;
              return <del key={pIdx}>{part.text}</del>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export function BriefSectionCard({
  doc,
  state,
  sectionDef,
  sectionData,
  status,
  actor,
  actorRole,
  actorSide,
  selected,
  proposals,
  sectionItems,
  allOpenItems,
  assumedItems,
  sourceRows,
  isEditing,
  isRaisingQuestion,
  onSelect,
  onOpenDetails,
  onStartEdit,
  onCancelEdit,
  onStartQuestion,
  onCancelQuestion,
  onJumpSection,
  onOpenPlan,
  images,
}: BriefSectionCardProps) {
  const isDerived = sectionDef.owner === null;
  const isOwner = !isDerived && actor !== null && actorRole === sectionDef.owner;
  const currentText = sectionData?.text ?? '';

  const [editText, setEditText] = useState(currentText);
  const [wordingOnly, setWordingOnly] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [questionError, setQuestionError] = useState<string | null>(null);

  function beginEdit() {
    setEditText(currentText);
    setWordingOnly(false);
    onStartEdit();
  }

  function saveEdit() {
    if (!actor || !isOwner) return;
    if (editText !== currentText) {
      v2.editSection(doc, {
        section: sectionDef.id,
        text: editText,
        wordingOnly,
        by: actor,
      });
    }
    onCancelEdit();
  }

  function handleConfirm() {
    if (!actor || !actorSide || isDerived) return;
    v2.confirmSection(doc, {
      section: sectionDef.id,
      person: actor,
      role: actorSide,
    });
  }

  function submitQuestion() {
    if (!actor) return;
    const trimmed = questionText.trim();
    if (!trimmed) {
      setQuestionError('Write a question first.');
      return;
    }
    v2.raiseQuestion(doc, {
      section: isDerived ? null : sectionDef.id,
      text: trimmed,
      by: actor,
    });
    setQuestionText('');
    setQuestionError(null);
    onCancelQuestion();
  }

  const openProposals = proposals.filter((p) => p.state === 'open');

  return (
    <article
      className={`bf-sec${selected ? ' sel' : ''}`}
      data-sec={sectionDef.id}
      data-testid={`brief-section-${sectionDef.id}`}
      tabIndex={-1}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('button,textarea,input,select,a')) {
          onSelect();
        }
      }}
    >
      <header className="bf-sec-head">
        <span className="bf-num">{String(sectionDef.n).padStart(2, '0')}</span>
        <h2>{sectionDef.title}</h2>
        {!isDerived && (
          <>
            <span className="bf-owner-tag">{roleLabel(sectionDef.owner)}</span>
            {status && (
              <span
                className={`bf-chip ${statusChipClass(status)}`}
                data-testid={`section-status-${sectionDef.id}`}
              >
                {status}
              </span>
            )}
          </>
        )}
      </header>

      {/* §10 Open questions */}
      {sectionDef.id === 's10' && (
        <div>
          {allOpenItems.length === 0 ? (
            <p className="bf-muted bf-small">No open questions right now.</p>
          ) : (
            <div className="bf-items">
              {allOpenItems.map((item) => (
                <BriefItemCard
                  key={item.id}
                  doc={doc}
                  state={state}
                  item={item}
                  actor={actor}
                  showOrigin
                  onJumpSection={onJumpSection}
                  onOpenPlan={onOpenPlan}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* §11 Sources */}
      {sectionDef.id === 's11' && (
        <div>
          {sourceRows.length === 0 ? (
            <p className="bf-muted bf-small">No sources collected in Workshop yet.</p>
          ) : (
            <table className="bf-refs" data-testid="brief-sources-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Added by</th>
                  {actor && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {sourceRows.map(({ file, status: srcStatus, check }) => (
                  <tr key={file.id} data-testid={`source-row-${file.id}`}>
                    <td>
                      <strong>{file.name}</strong>
                      <div className="bf-muted bf-small">{v2.formatFileSize(file.size)}</div>
                    </td>
                    <td>
                      <span
                        className={`bf-chip ${srcStatus === 'Checked' ? 'ok' : 'wait'}`}
                        data-testid={`source-status-${file.id}`}
                      >
                        {srcStatus}
                      </span>
                      {check && srcStatus === 'Checked' && (
                        <div className="bf-muted bf-small">by {check.person}</div>
                      )}
                    </td>
                    <td className="bf-muted">
                      {file.byAgent ? `${file.addedBy}'s agent` : file.addedBy}
                    </td>
                    {actor && (
                      <td>
                        {srcStatus === 'Checked' ? (
                          <button
                            type="button"
                            className="bf-btn quiet sm"
                            onClick={() =>
                              v2.uncheckSource(doc, { attachment: file.id, person: actor })
                            }
                          >
                            Uncheck
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="bf-btn sm"
                            onClick={() =>
                              v2.checkSource(doc, { attachment: file.id, person: actor })
                            }
                          >
                            Mark Checked
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Owned sections (§1–§9) */}
      {!isDerived && (
        <>
          {isEditing ? (
            <div className="bf-edit" data-testid={`edit-form-${sectionDef.id}`}>
              <textarea
                rows={6}
                aria-label={`Edit ${sectionDef.title}`}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                autoFocus
              />
              <div className="bf-edit-bar">
                <label className="bf-wording-toggle">
                  <input
                    type="checkbox"
                    checked={wordingOnly}
                    onChange={(e) => setWordingOnly(e.target.checked)}
                  />
                  Wording only
                </label>
                <span className="bf-muted bf-spacer">
                  {wordingOnly
                    ? 'Keeps current confirmation.'
                    : 'Meaning change — returns section to Changed.'}
                </span>
                <button type="button" className="bf-btn quiet sm" onClick={onCancelEdit}>
                  Cancel
                </button>
                <button type="button" className="bf-btn primary sm" onClick={saveEdit}>
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div className="bf-body">
              <BriefMarkdown text={currentText} images={images} fallback="Not written yet." />
            </div>
          )}

          {/* §9 Assumptions also lists Assumed items with named owners */}
          {sectionDef.id === 's9' && assumedItems.length > 0 && (
            <ul className="bf-assumptions" data-testid="brief-assumptions-list">
              {assumedItems.map((item) => (
                <li key={item.id}>
                  <span>{item.assumption?.text}</span>{' '}
                  <span className="bf-muted">
                    · Owner: <b>{item.assumption?.owner}</b>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {/* Open proposals from later agent drafts */}
          {openProposals.map((prop) => (
            <div
              key={prop.id}
              className="bf-prop"
              data-prop={prop.id}
              data-testid={`brief-proposal-${prop.id}`}
            >
              <div className="bf-prop-h">
                <b>Proposed update</b>
                <span className="bf-prop-kind">
                  {prop.kind === 'wording' ? 'Wording change' : 'Meaning change'}
                </span>
                <span className="bf-muted">
                  {prop.by}&apos;s agent · {formatTime(prop.at)}
                </span>
              </div>

              <ProposalDiff before={currentText} after={prop.text} />

              {actor && actorSide ? (
                <div className="bf-prop-acts">
                  <button
                    type="button"
                    className="bf-btn primary sm"
                    onClick={() => v2.acceptProposal(doc, { proposal: prop.id, by: actor })}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="bf-btn quiet sm"
                    onClick={() => v2.dismissProposal(doc, { proposal: prop.id, by: actor })}
                  >
                    Dismiss
                  </button>
                </div>
              ) : (
                <p className="bf-reason">
                  Only people on this board can accept or dismiss this change.
                </p>
              )}
            </div>
          ))}

          {/* Section questions (Blocks / Assumed) */}
          {sectionItems.length > 0 && (
            <div className="bf-items">
              {sectionItems.map((item) => (
                <BriefItemCard
                  key={item.id}
                  doc={doc}
                  state={state}
                  item={item}
                  actor={actor}
                  onOpenPlan={onOpenPlan}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Inline raise-question composer */}
      {isRaisingQuestion && actor && (
        <div className="bf-compose" data-testid={`question-form-${sectionDef.id}`}>
          <textarea
            rows={3}
            aria-label={`Question on ${sectionDef.title}`}
            placeholder="Write the question that blocks agreement…"
            value={questionText}
            onChange={(e) => {
              setQuestionText(e.target.value);
              setQuestionError(null);
            }}
            autoFocus
          />
          {questionError && <p className="bf-error">{questionError}</p>}
          <div className="bf-edit-bar">
            <span className="bf-muted bf-spacer">
              Blocks · attached to {isDerived ? 'the Epic' : `§${sectionDef.n}`}
            </span>
            <button
              type="button"
              className="bf-btn quiet sm"
              onClick={() => {
                setQuestionText('');
                setQuestionError(null);
                onCancelQuestion();
              }}
            >
              Cancel
            </button>
            <button type="button" className="bf-btn primary sm" onClick={submitQuestion}>
              Raise question
            </button>
          </div>
        </div>
      )}

      {/* Footer actions */}
      <footer className="bf-acts">
        {!isDerived && actor && actorSide && status !== 'Confirmed' && (
          <button
            type="button"
            className="bf-btn primary sm"
            onClick={handleConfirm}
            data-testid={`confirm-btn-${sectionDef.id}`}
          >
            <CheckIcon size={14} />
            Confirm
          </button>
        )}
        {!isDerived && isOwner && !isEditing && (
          <button
            type="button"
            className="bf-btn sm"
            onClick={beginEdit}
            data-testid={`edit-btn-${sectionDef.id}`}
          >
            Edit
          </button>
        )}
        {actor && !isRaisingQuestion && sectionDef.id !== 's11' && (
          <button
            type="button"
            className="bf-btn sm"
            onClick={() => {
              setQuestionError(null);
              onStartQuestion();
            }}
            data-testid={`raise-question-btn-${sectionDef.id}`}
          >
            Raise question
          </button>
        )}
        <button type="button" className="bf-btn quiet sm" onClick={onOpenDetails}>
          Details
        </button>
        {!isDerived && (status === 'Confirmed' || status === 'Changed') && (() => {
          const c = v2.v5State(state).confirms.find((x) => x.section === sectionDef.id);
          return c ? (
            <span className="bf-attr bf-muted" data-testid={`confirmed-by-${sectionDef.id}`}>
              Confirmed by {confirmerLabel(c, sectionDef.owner)} · {formatTime(c.at)}
            </span>
          ) : null;
        })()}
        {!isDerived && sectionData?.editedBy && (
          <span className="bf-attr bf-muted">
            Edited by {sectionData.editedBy} · {formatTime(sectionData.editedAt)}
          </span>
        )}
      </footer>
    </article>
  );
}
