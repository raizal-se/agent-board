import { v2 } from '@agent-board/model';
import { useEffect, useId, useRef, useState } from 'react';
import { useEpic } from '../state';
import { GuardedButton } from './controls';
import { CommentIcon } from './icons';
import type { DraftThreadPanelProps } from './types';
import './thread.css';

function encodeAddressee(to: v2.Addressee | null): string {
  if (!to) return '';
  if ('side' in to) return `side:${to.side}`;
  return `person:${to.person}`;
}

function decodeAddressee(value: string): v2.Addressee | null {
  if (!value) return null;
  if (value.startsWith('side:')) return { side: value.slice(5) as v2.PersonSide };
  if (value.startsWith('person:')) return { person: value.slice(7) };
  return null;
}

/**
 * Local draft thread composer for a newly clicked spot on a component (from Track E's
 * `onComponentClick`). Nothing is written to the Y.Doc until the first message is sent;
 * Escape or clicking outside discards the draft.
 */
export function DraftThreadPanel({ doc, draft, viewer, onCreated, onDiscard }: DraftThreadPanelProps) {
  const state = useEpic(doc);
  const component = state.components.find((c) => c.id === draft.componentId);
  const [type, setType] = useState<'comment' | 'question'>('comment');
  const [questionTo, setQuestionTo] = useState<v2.Addressee | null>(null);
  const [text, setText] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const forTipId = useId();

  useEffect(() => {
    inputRef.current?.focus();
  }, [draft.componentId, draft.x, draft.y]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDiscard();
    };
    const onPointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onDiscard();
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [onDiscard]);

  const canChangeType = v2.can('change-thread-type', viewer, state);
  const canSetQuestionFor = v2.can('set-question-for', viewer, state);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    // The task may have been deprecated while the draft was open.
    if (!v2.can('comment', viewer, { ...state, task: draft.taskId }).ok) return;
    let createdId = '';
    doc.transact(() => {
      createdId = v2.addThread(doc, {
        task: draft.taskId,
        component: draft.componentId,
        anchor: {
          x: draft.x,
          y: draft.y,
          label: draft.label || component?.title || 'Spot',
        },
        type: canChangeType.ok ? type : 'comment',
        to: type === 'question' && canSetQuestionFor.ok ? questionTo : null,
        by: viewer.person,
        text: trimmed,
      });
    });
    onCreated(createdId);
  };

  return (
    <aside
      ref={panelRef}
      className="v2-thread-panel"
      role="region"
      aria-label="New thread"
      data-testid="draft-thread-panel"
    >
      <header className="v2-th-head">
        <div className="v2-th-row">
          <span className="v2-th-pin v2-th-pin-unclaimed" aria-hidden="true">
            <CommentIcon size={10} />
          </span>
          <b className="v2-th-anchor">{draft.label || 'New comment'}</b>
          {component && <span className="v2-th-mu v2-th-component">· {component.title}</span>}
          <span className="v2-th-fill" />
          <button type="button" className="v2-th-btn v2-th-sm" onClick={onDiscard} data-testid="draft-discard" aria-label="Cancel">
            Cancel
          </button>
        </div>

        <div className="v2-th-row" role="group" aria-label="Thread type">
          <span className="v2-th-mu v2-th-small">This thread is a</span>
          <GuardedButton
            allowed={canChangeType.ok}
            why={canChangeType.ok ? undefined : canChangeType.why}
            active={type === 'comment'}
            className={`v2-th-btn v2-th-sm${type === 'comment' ? ' v2-th-on v2-th-on-comment' : ''}`}
            testId="draft-type-comment"
            onClick={() => setType('comment')}
          >
            Comment
          </GuardedButton>
          <GuardedButton
            allowed={canChangeType.ok}
            why={canChangeType.ok ? undefined : canChangeType.why}
            active={type === 'question'}
            className={`v2-th-btn v2-th-sm${type === 'question' ? ' v2-th-on v2-th-on-question' : ''}`}
            testId="draft-type-question"
            onClick={() => setType('question')}
          >
            Question
          </GuardedButton>
        </div>

        {type === 'question' && (
          <label className="v2-th-row v2-th-small">
            <span className="v2-th-mu">For</span>
            <span className="v2-tip-wrap">
              <select
                className="v2-th-select"
                data-testid="draft-question-to"
                value={encodeAddressee(questionTo)}
                aria-disabled={canSetQuestionFor.ok ? undefined : 'true'}
                aria-describedby={!canSetQuestionFor.ok ? forTipId : undefined}
                title={!canSetQuestionFor.ok ? canSetQuestionFor.why : undefined}
                onChange={(e) => {
                  if (canSetQuestionFor.ok) setQuestionTo(decodeAddressee(e.target.value));
                }}
              >
                <option value="">Anyone</option>
                <option value="side:product">Product</option>
                <option value="side:engineering">Engineering</option>
                {state.people.map((p) => (
                  <option key={p.name} value={`person:${p.name}`}>
                    {p.name}
                  </option>
                ))}
              </select>
              {!canSetQuestionFor.ok && (
                <span id={forTipId} role="tooltip" className="v2-tip">
                  {canSetQuestionFor.why}
                </span>
              )}
            </span>
          </label>
        )}
      </header>

      <div className="v2-th-body">
        <p className="v2-th-mu v2-th-small v2-th-draft-note">Nothing is saved until you send the first message.</p>
      </div>

      <form
        className="v2-th-composer"
        data-testid="draft-composer-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
      >
        <div className="v2-th-input-row">
          <textarea
            ref={inputRef}
            rows={1}
            className="v2-th-input"
            aria-label="First message"
            data-testid="draft-composer-input"
            placeholder="Start a comment on this spot…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button type="submit" className="v2-th-btn v2-th-pri" data-testid="draft-composer-send" disabled={text.trim() === ''}>
            Send
          </button>
        </div>
      </form>
    </aside>
  );
}
