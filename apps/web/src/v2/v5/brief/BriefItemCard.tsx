import { v2 } from '@agent-board/model';
import { useState } from 'react';
import type * as Y from 'yjs';
import { type BriefItem, questionTextOf, sectionDefOf } from './helpers';

export interface BriefItemCardProps {
  doc: Y.Doc;
  state: v2.WithV5;
  item: BriefItem;
  actor: string | null;
  showOrigin?: boolean;
  onJumpSection?: (id: v2.SectionId) => void;
  onOpenPlan?: (threadId?: string) => void;
}

export function BriefItemCard({
  doc,
  state,
  item,
  actor,
  showOrigin = false,
  onJumpSection,
  onOpenPlan,
}: BriefItemCardProps) {
  const [mode, setMode] = useState<'none' | 'answer' | 'assume'>('none');
  const [answerText, setAnswerText] = useState('');
  const [rejectedText, setRejectedText] = useState('');
  const [assumeText, setAssumeText] = useState('');
  const [assumeOwner, setAssumeOwner] = useState(actor ?? state.people[0]?.name ?? '');
  const [error, setError] = useState<string | null>(null);

  const title = questionTextOf(state, item);
  const origin = showOrigin ? sectionDefOf(item.section) : null;
  const peopleNames = state.people.map((p) => p.name);
  const ownerOptions = actor && !peopleNames.includes(actor) ? [actor, ...peopleNames] : peopleNames;

  function submitAnswer() {
    if (!actor) return;
    const trimmed = answerText.trim();
    if (!trimmed) {
      setError('Write an answer first.');
      return;
    }
    const rejected = rejectedText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    v2.answerQuestion(doc, {
      thread: item.thread.id,
      answer: trimmed,
      rejected,
      by: actor,
    });
    setMode('none');
    setAnswerText('');
    setRejectedText('');
    setError(null);
  }

  function submitAssume() {
    if (!actor) return;
    const trimmedText = assumeText.trim();
    const trimmedOwner = assumeOwner.trim();
    if (!trimmedText || !trimmedOwner) {
      setError('Both assumption text and an owner name are required.');
      return;
    }
    v2.assumeQuestion(doc, {
      thread: item.thread.id,
      text: trimmedText,
      owner: trimmedOwner,
      by: actor,
    });
    setMode('none');
    setAssumeText('');
    setError(null);
  }

  return (
    <div
      className={`bf-item${item.status === 'Blocks' ? ' blocks' : ''}`}
      data-item={item.id}
      data-testid={`brief-item-${item.id}`}
    >
      <div className="bf-item-h">
        <span className={`bf-chip ${item.status === 'Blocks' ? 'bad' : 'warn'}`}>{item.status}</span>
        {showOrigin && (
          <span className="bf-muted">
            {origin ? (
              <>
                From{' '}
                <button
                  type="button"
                  className="bf-link"
                  onClick={() => onJumpSection?.(origin.id)}
                >
                  §{origin.n} {origin.title}
                </button>
              </>
            ) : (
              'Epic'
            )}
          </span>
        )}
        <span className="bf-muted">Raised by {item.thread.by}</span>
      </div>

      <h3>{title}</h3>

      {item.status === 'Assumed' && item.assumption && (
        <p>
          Assumed: {item.assumption.text} · Owner: <b>{item.assumption.owner}</b>
        </p>
      )}

      {mode === 'answer' && (
        <div className="bf-inline-form" data-testid={`answer-form-${item.id}`}>
          <label className="bf-field">
            Answer
            <input
              type="text"
              value={answerText}
              onChange={(e) => {
                setAnswerText(e.target.value);
                setError(null);
              }}
              placeholder="Write the decision…"
              autoFocus
            />
          </label>
          <label className="bf-field">
            Rejected options (optional, one per line)
            <textarea
              rows={2}
              value={rejectedText}
              onChange={(e) => setRejectedText(e.target.value)}
              placeholder="Alternatives not chosen…"
            />
          </label>
          {error && <p className="bf-error">{error}</p>}
          <div className="bf-row">
            <button
              type="button"
              className="bf-btn primary sm"
              onClick={submitAnswer}
            >
              Record answer
            </button>
            <button
              type="button"
              className="bf-btn quiet sm"
              onClick={() => {
                setMode('none');
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {mode === 'assume' && (
        <div className="bf-inline-form" data-testid={`assume-form-${item.id}`}>
          <label className="bf-field">
            Assumption
            <input
              type="text"
              value={assumeText}
              onChange={(e) => {
                setAssumeText(e.target.value);
                setError(null);
              }}
              placeholder="State what we are assuming…"
              autoFocus
            />
          </label>
          <label className="bf-field">
            Owner
            {ownerOptions.length > 0 ? (
              <select
                value={assumeOwner}
                onChange={(e) => {
                  setAssumeOwner(e.target.value);
                  setError(null);
                }}
              >
                <option value="">Choose an owner…</option>
                {ownerOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={assumeOwner}
                onChange={(e) => {
                  setAssumeOwner(e.target.value);
                  setError(null);
                }}
                placeholder="Person name"
              />
            )}
          </label>
          {error && <p className="bf-error">{error}</p>}
          <div className="bf-row">
            <button
              type="button"
              className="bf-btn primary sm"
              onClick={submitAssume}
            >
              Save assumption
            </button>
            <button
              type="button"
              className="bf-btn quiet sm"
              onClick={() => {
                setMode('none');
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {mode === 'none' && (
        <div className="bf-item-acts">
          {actor && item.status === 'Blocks' && (
            <>
              <button
                type="button"
                className="bf-btn sm"
                onClick={() => {
                  setMode('answer');
                  setError(null);
                }}
              >
                Answer
              </button>
              <button
                type="button"
                className="bf-btn sm"
                onClick={() => {
                  setMode('assume');
                  setAssumeOwner(actor);
                  setError(null);
                }}
              >
                Record as Assumed
              </button>
            </>
          )}
          {onOpenPlan && (
            <button
              type="button"
              className="bf-btn quiet sm"
              onClick={() => onOpenPlan(item.thread.id)}
            >
              Open in Plan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
