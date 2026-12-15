import { v2 } from '@agent-board/model';
import { useState } from 'react';
import type * as Y from 'yjs';
import { Avatar, SIDE_COLORS } from './Avatar';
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

  const authorSide = voice ? state.people.find((p) => p.name === voice.by)?.side ?? 'sales' : 'sales';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !voicePerm.ok) return;
    const trimmed = draft.trim();
    v2.setCustomerVoice(doc, trimmed ? { text: trimmed, by: actor.person, at: Date.now() } : null);
    setEditing(false);
  };

  return (
    <div className="v2-drawer-backdrop" data-testid="brief-drawer" onClick={onClose}>
      <div
        className="v2-brief-drawer"
        role="dialog"
        aria-label="Epic brief"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="v2-brief-drawer-head">
          <h2>{epic?.title || 'Epic brief'}</h2>
          <button type="button" className="v2-btn v2-btn-sm" onClick={onClose} aria-label="Close brief">
            <CloseIcon size={14} />
            <span>Close</span>
          </button>
        </div>

        <div className="v2-brief-drawer-body">
          <section className="v2-brief-field">
            <h3>Problem</h3>
            <p data-testid="brief-problem">{epic?.problem || 'No problem statement yet.'}</p>
          </section>

          <section className="v2-brief-field">
            <h3>Goal</h3>
            <p data-testid="brief-goal">{epic?.goal || 'No goal yet.'}</p>
          </section>

          <section className="v2-brief-field">
            <h3>Limits</h3>
            <p data-testid="brief-limits">{epic?.limits || 'No limits listed.'}</p>
          </section>

          <section className="v2-customer-voice" data-testid="customer-voice-section">
            <div className="v2-customer-voice-head">
              <h3 style={{ margin: 0, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em', color: SIDE_COLORS.sales }}>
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
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <textarea
                  rows={4}
                  data-testid="customer-voice-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="What are customers asking for?"
                />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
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
                <p style={{ margin: 0, fontSize: 13.5 }} data-testid="customer-voice-text">
                  {voice.text}
                </p>
                <div className="v2-customer-voice-meta">
                  <Avatar name={voice.by} side={authorSide} size={18} />
                  <span>{voice.by}</span>
                  <span>·</span>
                  <time>{formatTime(voice.at)}</time>
                </div>
              </>
            ) : (
              <p className="v2-muted">No customer voice added yet.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
