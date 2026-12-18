import { v2 } from '@agent-board/model';
import { useRef, useState } from 'react';
import type * as Y from 'yjs';
import { AttachmentSection } from '../attachments/AttachmentSection';
import { Avatar } from './Avatar';
import { BriefText } from './BriefText';
import { formatTime } from './formatTime';
import { CloseIcon } from './icons';
import { canActor } from './viewer';

export function BriefPanel({
  doc,
  state,
  actor,
  onClose,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  onClose: () => void;
}) {
  const epic = state.epic;
  const voice = epic?.customerVoice ?? null;
  const voicePerm = canActor('write-customer-voice', actor, state);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(voice?.text ?? '');
  const drawerRef = useRef<HTMLDivElement | null>(null);

  const authorSide = voice ? state.people.find((p) => p.name === voice.by)?.side ?? 'sales' : 'sales';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !voicePerm.ok) return;
    const trimmed = draft.trim();
    v2.setCustomerVoice(
      doc,
      trimmed ? { text: trimmed, by: actor.person, at: Date.now() } : null,
      { by: actor.person, byAgent: false },
    );
    setEditing(false);
  };

  return (
    <div className="ep-drawer-backdrop" data-testid="brief-drawer" onClick={onClose}>
      <div
        ref={drawerRef}
        className="ep-panel ep-drawer"
        role="dialog"
        aria-label="Epic brief"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ep-drawer-head">
          <div className="ep-drawer-title">
            <span className="ep-k">Epic · brief</span>
            <h2>{epic?.title || 'Epic brief'}</h2>
          </div>
          <button type="button" className="v2-btn v2-btn-sm" onClick={onClose} aria-label="Close brief">
            <CloseIcon size={14} />
            <span>Close</span>
          </button>
        </div>

        <div className="ep-drawer-body">
          {epic?.status && (
            <section className="ep-drawer-field ep-brief-status">
              <h3 className="ep-k">Status</h3>
              <BriefText testId="brief-status" text={epic.status} />
            </section>
          )}

          {epic?.storylines && (
            <section className="ep-drawer-field">
              <h3 className="ep-k">How to read the map</h3>
              <BriefText testId="brief-storylines" text={epic.storylines} />
            </section>
          )}

          <section className="ep-drawer-field">
            <h3 className="ep-k">Problem</h3>
            <BriefText testId="brief-problem" text={epic?.problem ?? ''} fallback="No problem statement yet." />
          </section>

          <section className="ep-drawer-field">
            <h3 className="ep-k">Goal</h3>
            <BriefText testId="brief-goal" text={epic?.goal ?? ''} fallback="No goal yet." />
          </section>

          <section className="ep-drawer-field">
            <h3 className="ep-k">Limits</h3>
            <BriefText testId="brief-limits" text={epic?.limits ?? ''} fallback="No limits listed." />
          </section>

          {epic?.environments && (
            <section className="ep-drawer-field">
              <h3 className="ep-k">Environments</h3>
              <BriefText testId="brief-environments" text={epic.environments} />
            </section>
          )}

          <section className="ep-voice" data-testid="customer-voice-section">
            <div className="ep-row-between">
              <h3 className="ep-k ep-voice-title">
                Customer voice
              </h3>
              {!editing && (
                <button
                  type="button"
                  className="v2-btn v2-btn-sm"
                  data-testid="edit-customer-voice"
                  disabled={!voicePerm.ok}
                  title={voicePerm.ok ? undefined : voicePerm.why}
                  onClick={() => {
                    setDraft(voice?.text ?? '');
                    setEditing(true);
                  }}
                >
                  {voice ? 'Edit' : 'Add customer voice'}
                </button>
              )}
            </div>

            {!voicePerm.ok && (
              <p className="v2-disabled-reason" data-testid="customer-voice-reason">
                {voicePerm.why}
              </p>
            )}

            {editing ? (
              <form onSubmit={handleSave} className="ep-voice-form">
                <textarea
                  rows={4}
                  data-testid="customer-voice-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="What are customers asking for?"
                />
                <div className="ep-voice-actions">
                  <button type="button" className="v2-btn v2-btn-sm" onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="v2-btn v2-btn-sm v2-btn-primary" data-testid="save-customer-voice">
                    Save
                  </button>
                </div>
              </form>
            ) : voice ? (
              <>
                <p className="ep-voice-text" data-testid="customer-voice-text">
                  {voice.text}
                </p>
                <div className="ep-voice-meta">
                  <Avatar name={voice.by} side={authorSide} size={18} />
                  <span>{voice.by}</span>
                  <span>·</span>
                  <time>{formatTime(voice.at)}</time>
                </div>
              </>
            ) : (
              <p className="ep-empty">No customer voice added yet.</p>
            )}
          </section>

          <AttachmentSection doc={doc} state={state} target="epic" actor={actor} dropTargetRef={drawerRef} />
        </div>
      </div>
    </div>
  );
}
