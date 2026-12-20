import { v2 } from '@agent-board/model';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import type * as Y from 'yjs';
import { attachBrowserFiles } from '../attachments/AttachmentSection';
import { AttachmentViewer } from '../attachments/AttachmentViewer';
import { V5Icon } from '../v5/shell/icons';
import { callV5Read, callV5Write, type V5Page } from '../v5/shell/v5Safe';
import { queuedText, type AgentStatus } from './agentStatus';
import { BriefBody } from './BriefBody';
import { canActor } from './viewer';

const STORY_FILE_RE = /^story-v\d+\.md$/i;

export interface WorkshopProps {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: v2.Actor | null;
  /** The viewer's agent. Listening or working: requests are recorded and picked up on its next wait. */
  agentStatus: AgentStatus;
  pending: boolean;
  processing: boolean;
  onConnect: () => void;
  onNavigate: (page: V5Page, id?: string) => void;
}

function fallbackSources(state: v2.EpicState): { file: v2.Attachment; status: v2.SourceStatus; check: v2.SourceCheck | null }[] {
  return v2
    .attachmentsFor(state, 'epic')
    .filter((a) => !v2.briefVersion(a) && !STORY_FILE_RE.test(a.name))
    .map((file) => ({ file, status: 'Not checked' as const, check: null }));
}

function isImageAttachment(file: v2.Attachment): boolean {
  return file.encoding === 'base64' && /^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(file.mime);
}

export function Workshop({
  doc,
  state,
  actor,
  agentStatus,
  pending,
  processing,
  onConnect,
  onNavigate,
}: WorkshopProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const connected = agentStatus !== 'offline';
  const [note, setNote] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [readingDraftId, setReadingDraftId] = useState<string | null>(null);

  const sourceEntries = useMemo(
    () => callV5Read(() => v2.sources(state), fallbackSources(state)),
    [state],
  );
  const sourceFiles = useMemo(() => sourceEntries.map((s) => s.file), [sourceEntries]);
  const checkedEntries = useMemo(
    () => sourceEntries.filter((s) => s.status === 'Checked'),
    [sourceEntries],
  );
  const checkedCount = checkedEntries.length;

  const drafts = useMemo(() => v2.workshopBriefs(state), [state]);
  const adoptedDraftId = v2.v5State(state).brief.fromDraft;
  const briefVersion = useMemo(
    () => callV5Read(() => v2.v5State(state).brief.version, 0),
    [state],
  );

  const canAsk = canActor('ask-agent', actor, state).ok && canActor('comment', actor, state).ok;
  const canAttach = canActor('attach-brief', actor, state).ok;

  const handleFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      if (!actor || !canAttach) {
        setError('Sign in to attach files to Workshop.');
        return;
      }
      const errs = await attachBrowserFiles(doc, 'epic', Array.from(fileList), actor);
      setError(errs.length > 0 ? errs.join(' ') : null);
    },
    [actor, canAttach, doc],
  );

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    void handleFiles(e.target.files);
    e.target.value = '';
  }

  function onDragOver(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    if (canAttach) setDragging(true);
  }

  function onDragLeave(e: DragEvent<HTMLElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  }

  function onDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setDragging(false);
    void handleFiles(e.dataTransfer?.files ?? null);
  }

  function saveNote() {
    const content = note?.trim();
    if (!actor || !canAttach || !content) return;
    v2.addAttachment(doc, {
      target: 'epic',
      name: `note-${Date.now()}.txt`,
      content,
      size: new TextEncoder().encode(content).length,
      encoding: 'utf8',
      mime: 'text/plain',
      addedBy: actor.person,
      byAgent: false,
    });
    setNote(null);
  }

  function toggleChecked(entry: { file: v2.Attachment; status: v2.SourceStatus }) {
    if (!actor) return;
    if (entry.status === 'Checked') {
      callV5Write(() => v2.uncheckSource(doc, { attachment: entry.file.id, person: actor.person }), false);
    } else {
      callV5Write(() => v2.checkSource(doc, { attachment: entry.file.id, person: actor.person }), false);
    }
  }

  function requestBrief() {
    if (!actor || !connected || checkedCount === 0 || pending || !canAsk || !canAttach) return;
    const isRevision = briefVersion > 0 || drafts.length > 0;
    const checkedNames = checkedEntries.map((s) => s.file.name).join(', ');
    v2.addMessage(doc, {
      thread: 'epic',
      by: actor.person,
      byAgent: false,
      to: 'agent',
      text: [
        v2.BRIEF_REQUEST,
        `Write brief-attachments/${v2.nextBriefName(state)} (${isRevision ? 'revision with <!-- change: wording --> or <!-- change: meaning --> markers' : 'first draft'}).`,
        `Use only Checked sources: ${checkedNames}.`,
        'Follow the 11-section Brief format (## 1. Summary through ## 11. Sources).',
      ].join(' '),
    });
  }

  function handleAdoptOrPropose(draftId: string) {
    if (!actor) return;
    if (briefVersion === 0) {
      callV5Write(() => v2.adoptDraftAsBrief(doc, { draft: draftId, by: actor.person }), false);
    } else {
      callV5Write(() => v2.proposeFromDraft(doc, { draft: draftId }), []);
    }
    onNavigate('brief');
  }

  const generateLabel =
    pending
      ? processing
        ? 'Writing Brief draft…'
        : agentStatus === 'listening' || !actor
          ? 'Brief requested'
          : queuedText(actor.person)
      : briefVersion > 0
        ? `Update Brief from ${checkedCount} Checked ${checkedCount === 1 ? 'source' : 'sources'}`
        : `Generate Brief from ${checkedCount} Checked ${checkedCount === 1 ? 'source' : 'sources'}`;

  return (
    <section
      className={`v5-workshop${dragging ? ' is-dragging' : ''}`}
      aria-label="Workshop"
      data-testid="workshop"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="v5-workshop-inner">
        <header className="v5-workshop-head">
          <div>
            <span className="v5-eyebrow">Workshop</span>
            <h1 tabIndex={-1}>Gather sources</h1>
            <p>Drop documents, decks, screenshots, or notes here. Mark the ones you want in the Brief as Checked.</p>
          </div>
          <div className="v5-workshop-head-actions">
            <input
              ref={inputRef}
              type="file"
              multiple
              hidden
              onChange={onInputChange}
            />
            {canAttach && (
              <>
                <button
                  type="button"
                  className="v5-btn"
                  data-testid="workshop-attach-button"
                  onClick={() => inputRef.current?.click()}
                >
                  <V5Icon name="upload" size={16} />
                  Attach file
                </button>
                <button
                  type="button"
                  className="v5-btn"
                  data-testid="workshop-add-note-button"
                  onClick={() => setNote(note ?? '')}
                >
                  <V5Icon name="plus" size={16} />
                  Add note or link
                </button>
              </>
            )}
          </div>
        </header>

        {error && (
          <p className="v5-error" role="alert">
            {error}
          </p>
        )}

        <div className="v5-workshop-bar" data-testid="workshop-brief-bar">
          <div className="v5-workshop-bar-copy" aria-live="polite">
            <strong>
              {briefVersion > 0
                ? `Brief v${briefVersion}`
                : drafts[0]
                  ? `Brief draft v${v2.briefVersion(drafts[0])}`
                  : 'Create the first Brief'}
            </strong>
            <p>
              {checkedCount === 0
                ? 'Mark at least one source Checked to include it in the Brief.'
                : !connected
                  ? 'Connect an agent to draft the Brief from your Checked sources.'
                  : agentStatus === 'working' && !pending
                    ? `${checkedCount} Checked ${checkedCount === 1 ? 'source' : 'sources'} will be sent to your agent the next time it checks the board.`
                    : `${checkedCount} Checked ${checkedCount === 1 ? 'source' : 'sources'} will be sent to your agent.`}
            </p>
          </div>
          <div className="v5-workshop-bar-actions">
            {canAsk && canAttach && (
              checkedCount > 0 && !connected ? (
                <button
                  type="button"
                  className="v5-btn is-primary"
                  data-testid="workshop-connect-agent"
                  onClick={onConnect}
                >
                  Connect agent
                </button>
              ) : (
                <button
                  type="button"
                  className="v5-btn is-primary"
                  data-testid="workshop-generate-brief"
                  disabled={pending || checkedCount === 0}
                  onClick={requestBrief}
                >
                  {generateLabel}
                </button>
              )
            )}
            {briefVersion > 0 && (
              <button
                type="button"
                className="v5-btn"
                onClick={() => onNavigate('brief')}
              >
                Open Brief
              </button>
            )}
          </div>
        </div>

        {note !== null && (
          <form
            className="v5-note-form"
            onSubmit={(e) => {
              e.preventDefault();
              saveNote();
            }}
          >
            <textarea
              autoFocus
              aria-label="Note or link"
              placeholder="A thought, question, or prototype URL"
              maxLength={10000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="v5-note-form-actions">
              <button type="button" className="v5-btn" onClick={() => setNote(null)}>
                Cancel
              </button>
              <button type="submit" className="v5-btn is-primary" disabled={!note.trim()}>
                Add to Workshop
              </button>
            </div>
          </form>
        )}

        <div>
          <div className="v5-section-head">
            <h2>Sources · {sourceEntries.length}</h2>
            <span className="v5-reason">
              {checkedCount} Checked · {sourceEntries.length - checkedCount} Not checked
            </span>
          </div>

          {sourceEntries.length === 0 ? (
            <div className="v5-source-empty" data-testid="workshop-empty-sources">
              No sources yet. Attach a file, drop one here, or add a note to get started.
            </div>
          ) : (
            <div className="v5-source-grid" data-testid="workshop-sources">
              {sourceEntries.map((entry, idx) => {
                const { file, status, check } = entry;
                const isChecked = status === 'Checked';
                const confirming = confirmRemoveId === file.id;
                return (
                  <article
                    key={file.id}
                    className={`v5-source-card${isChecked ? ' is-checked' : ''}`}
                    data-testid={`source-card-${file.id}`}
                    data-source-status={status}
                  >
                    <div className="v5-source-top">
                      <button
                        type="button"
                        className="v5-source-name"
                        onClick={() => setViewerIndex(idx)}
                      >
                        {file.name}
                      </button>
                      <span
                        className={`v5-pill${isChecked ? ' is-green' : ''}`}
                        data-testid={`source-status-${file.id}`}
                      >
                        {status}
                      </span>
                    </div>

                    {isImageAttachment(file) ? (
                      <img
                        className="v5-source-thumb"
                        src={`data:${file.mime};base64,${file.content}`}
                        alt={file.name}
                      />
                    ) : file.encoding === 'utf8' && file.content.trim() ? (
                      <p className="v5-source-snippet">{file.content.trim().slice(0, 220)}</p>
                    ) : null}

                    <div className="v5-source-meta">
                      {v2.formatFileSize(file.size)} · Added by {file.byAgent ? `${file.addedBy}’s agent` : file.addedBy}
                      {isChecked && check?.person ? ` · Checked by ${check.person}` : ''}
                    </div>

                    <div className="v5-source-actions">
                      {actor && (
                        <button
                          type="button"
                          className={`v5-btn is-sm${isChecked ? '' : ' is-primary'}`}
                          data-testid={`toggle-check-${file.id}`}
                          onClick={() => toggleChecked(entry)}
                        >
                          {isChecked ? 'Mark Not checked' : 'Mark Checked'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="v5-btn is-sm"
                        onClick={() => setViewerIndex(idx)}
                      >
                        Inspect
                      </button>
                      {canAttach && !confirming && (
                        <button
                          type="button"
                          className="v5-btn is-sm"
                          aria-label={`Remove ${file.name}`}
                          onClick={() => setConfirmRemoveId(file.id)}
                        >
                          Remove
                        </button>
                      )}
                      {canAttach && confirming && (
                        <>
                          <button
                            type="button"
                            className="v5-btn is-sm"
                            onClick={() => {
                              v2.removeAttachment(doc, file.id);
                              setConfirmRemoveId(null);
                            }}
                          >
                            Confirm remove
                          </button>
                          <button
                            type="button"
                            className="v5-btn is-sm"
                            onClick={() => setConfirmRemoveId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {drafts.length > 0 && (
          <div data-testid="workshop-drafts">
            <div className="v5-section-head">
              <h2>Brief drafts · {drafts.length}</h2>
            </div>
            <ul className="v5-draft-list">
              {drafts.map((draft) => {
                const ver = v2.briefVersion(draft);
                return (
                  <li key={draft.id} className="v5-draft-row" data-testid={`draft-row-${draft.id}`}>
                    <div className="v5-draft-meta">
                      <strong>Brief draft v{ver}</strong>
                      <small>
                        {draft.byAgent ? `${draft.addedBy}’s agent` : draft.addedBy} · {new Date(draft.addedAt).toLocaleString()}
                      </small>
                    </div>
                    <div className="v5-draft-actions">
                      <button
                        type="button"
                        className="v5-btn is-sm"
                        onClick={() => setReadingDraftId(draft.id)}
                      >
                        Read draft
                      </button>
                      {draft.id === adoptedDraftId ? (
                        <span className="v5-muted" data-testid={`adopted-draft-${draft.id}`}>
                          Adopted as Brief v{ver}
                        </span>
                      ) : actor && (
                        <button
                          type="button"
                          className="v5-btn is-sm is-primary"
                          data-testid={`adopt-draft-${draft.id}`}
                          onClick={() => handleAdoptOrPropose(draft.id)}
                        >
                          {briefVersion === 0 ? 'Adopt as Brief' : 'Propose changes'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {viewerIndex !== null && sourceFiles.length > 0 && (
        <AttachmentViewer
          items={sourceFiles}
          index={viewerIndex}
          onSelectIndex={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}

      {readingDraftId && (
        <DraftReader
          drafts={drafts}
          initialId={readingDraftId}
          sources={sourceFiles}
          onOpenBrief={() => {
            setReadingDraftId(null);
            onNavigate('brief');
          }}
          onClose={() => setReadingDraftId(null)}
        />
      )}
    </section>
  );
}

export function DraftReader({
  drafts,
  initialId,
  sources,
  onOpenBrief,
  onPlan,
  onClose,
}: {
  drafts: v2.Attachment[];
  initialId?: string;
  sources: v2.Attachment[];
  onOpenBrief?: () => void;
  onPlan?: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState(initialId ?? drafts[0]?.id);
  const current = drafts.find((d) => d.id === id) ?? drafts[0];

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (typeof node.showModal === 'function' && !node.open) {
      node.showModal();
    }
    return () => {
      if (typeof node.close === 'function' && node.open) node.close();
    };
  }, []);

  const openAction = onOpenBrief ?? onPlan;

  return (
    <dialog
      className="ep-panel ws-reader"
      aria-label="Draft brief"
      ref={dialog}
      onCancel={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header className="ws-heading">
        <select
          aria-label="Brief version"
          value={current?.id ?? ''}
          onChange={(e) => {
            setId(e.target.value);
            if (dialog.current) dialog.current.scrollTop = 0;
          }}
        >
          {drafts.map((d) => (
            <option key={d.id} value={d.id}>
              Brief v{v2.briefVersion(d)} · Draft
            </option>
          ))}
        </select>
        {openAction && (
          <button type="button" className="v5-btn is-sm" onClick={openAction}>
            Open Brief
          </button>
        )}
        <button type="button" className="v5-btn is-sm" onClick={onClose}>
          Close
        </button>
      </header>
      {current ? (
        <article key={current.id}>
          <p className="v5-muted">
            Prepared by {current.addedBy}’s agent · {new Date(current.addedAt).toLocaleString()}
          </p>
          <BriefBody text={current.content} sources={sources} />
        </article>
      ) : (
        <p>This draft has been removed.</p>
      )}
    </dialog>
  );
}
