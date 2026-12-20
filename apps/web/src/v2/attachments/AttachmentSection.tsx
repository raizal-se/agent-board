import { v2 } from '@agent-board/model';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent, type RefObject } from 'react';
import type * as Y from 'yjs';
import { canActor } from '../epic/viewer';
import { CloseIcon } from '../epic/icons';
import { AttachmentViewer } from './AttachmentViewer';
import { FileTypeIcon, PaperclipIcon, TrashIcon } from './icons';
import './attachments.css';

export interface AttachmentSectionProps {
  doc: Y.Doc;
  state: v2.EpicState;
  /** `'epic'` for the epic brief, or a task id for a task summary. */
  target: string;
  actor: v2.Actor | null;
  workshop?: boolean;
  /** Optional enclosing panel element that also accepts file drops. */
  dropTargetRef?: RefObject<HTMLElement | null>;
  /** Optional controlled viewer attachment id (used when opening from a provenance source link). */
  openId?: string | null;
  onOpenChange?: (id: string | null) => void;
}

function readAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsText(file);
  });
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Validates and attaches one or more browser `File` objects to `target` (`'epic'` or a task id).
 * Returns any refusal reasons to display to the person.
 */
export async function attachBrowserFiles(
  doc: Y.Doc,
  target: string,
  files: readonly File[],
  actor: v2.Actor,
): Promise<string[]> {
  const errors: string[] = [];
  for (const file of files) {
    const check = v2.validateAttachment({ name: file.name, size: file.size });
    if (!check.ok) {
      errors.push(`${file.name}: ${check.why}`);
      continue;
    }
    try {
      const content = check.encoding === 'utf8' ? await readAsText(file) : await readAsBase64(file);
      v2.addAttachment(doc, {
        target,
        name: file.name.trim(),
        mime: check.mime,
        size: file.size,
        encoding: check.encoding,
        content,
        addedBy: actor.person,
        byAgent: false,
      });
    } catch {
      errors.push(`${file.name}: Could not read this file.`);
    }
  }
  return errors;
}

/**
 * Attachments list + Attach file button + drag-and-drop + viewer modal,
 * shared by the epic brief drawer and the task summary panel.
 */
export function AttachmentSection({
  doc,
  state,
  target,
  actor,
  dropTargetRef,
  workshop,
  openId: controlledOpenId,
  onOpenChange,
}: AttachmentSectionProps) {
  const items = v2.attachmentsFor(state, target).filter(a => !v2.briefVersion(a));
  const action = target === 'epic' ? 'attach-brief' : 'attach-summary';
  const perm = canActor(action, actor, target === 'epic' ? state : { ...state, task: target });

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [internalOpenId, setInternalOpenId] = useState<string | null>(null);
  const openId = controlledOpenId !== undefined ? controlledOpenId : internalOpenId;
  const setOpenId = (next: string | null) => {
    if (onOpenChange) onOpenChange(next);
    else setInternalOpenId(next);
  };
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const handleFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      if (!actor || !perm.ok) {
        setError(perm.ok ? 'Connect to attach files.' : perm.why);
        return;
      }
      const errs = await attachBrowserFiles(doc, target, Array.from(fileList), actor);
      setError(errs.length > 0 ? errs.join(' ') : null);
    },
    [actor, doc, perm, target],
  );

  useEffect(() => {
    const el = dropTargetRef?.current;
    if (!el) return;
    const handleDragOver = (e: globalThis.DragEvent) => {
      e.preventDefault();
      if (perm.ok) setDragging(true);
    };
    const handleDragLeave = (e: globalThis.DragEvent) => {
      if (el.contains(e.relatedTarget as Node | null)) return;
      setDragging(false);
    };
    const handleDrop = (e: globalThis.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      void handleFiles(e.dataTransfer?.files ?? null);
    };
    el.addEventListener('dragover', handleDragOver);
    el.addEventListener('dragleave', handleDragLeave);
    el.addEventListener('drop', handleDrop);
    return () => {
      el.removeEventListener('dragover', handleDragOver);
      el.removeEventListener('dragleave', handleDragLeave);
      el.removeEventListener('drop', handleDrop);
    };
  }, [dropTargetRef, handleFiles, perm.ok]);

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(e.target.files);
    e.target.value = '';
  };

  const onDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!perm.ok) return;
    setDragging(true);
  };

  const onDragLeave = (e: DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    void handleFiles(e.dataTransfer?.files ?? null);
  };

  const openIndex = openId ? items.findIndex((a) => a.id === openId) : -1;

  return (
    <section
      className={`v2-attach-section${dragging ? ' v2-attach-dragging' : ''}`}
      data-testid="attachments-section"
      data-target={target}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="v2-attach-head">
        <h3 className="v2-attach-heading">
          <PaperclipIcon size={12} />
          <span>{workshop ? 'Sources' : 'Attachments'}</span>
          {items.length > 0 && <span className="v2-attach-count">· {items.length}</span>}
        </h3>
        <button
          type="button"
          className="v2-btn v2-btn-sm"
          data-action="attach-file"
          disabled={!perm.ok}
          title={perm.ok ? 'Attach a file (up to 1 MB)' : perm.why}
          onClick={() => inputRef.current?.click()}
        >
          Attach file
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={v2.ATTACHMENT_ACCEPT}
          data-testid="attachment-file-input"
          className="v2-sr-only"
          tabIndex={-1}
          onChange={onInputChange}
        />
      </div>

      {error && (
        <div className="v2-attach-error" role="alert" data-testid="attachment-error">
          <span>{error}</span>
          <button
            type="button"
            className="v2-attach-error-dismiss"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <p className="v2-attach-empty">
          {perm.ok ? 'No files attached. Drop a tech spec or file here.' : 'No files attached.'}
        </p>
      ) : (
        <ul className="v2-attach-list" data-testid="attachments-list">
          {items.map((att) => {
            const confirming = confirmRemoveId === att.id;
            const author = att.byAgent ? `${att.addedBy}'s agent` : att.addedBy;
            return (
              <li key={att.id} className="v2-attach-row" data-testid="attachment-item" data-attachment-id={att.id}>
                <button
                  type="button"
                  className="v2-attach-open"
                  data-action="open-attachment"
                  onClick={() => setOpenId(att.id)}
                >
                  {workshop && <span className="ws-excerpt">
                    {att.mime.startsWith('image/') && att.encoding === 'base64'
                      ? <img alt="" src={`data:${att.mime};base64,${att.content}`} />
                      : att.encoding === 'utf8'
                        ? att.content.slice(0, 600)
                            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
                            .replace(/[a-f0-9]{32,}/gi, hash => hash.slice(0, 7))
                            .replace(/[#*|`]/g, '').trim()
                        : att.name.split('.').pop()?.toUpperCase()}
                  </span>}
                  <span className="v2-attach-icon">
                    <FileTypeIcon mime={att.mime} size={14} />
                  </span>
                  <span className="v2-attach-info">
                    <span className="v2-attach-name">{att.name}</span>
                    <span className="v2-attach-meta">
                      {v2.formatFileSize(att.size)} · {author}
                    </span>
                  </span>
                </button>

                {perm.ok &&
                  (confirming ? (
                    <span className="v2-attach-confirm" data-testid="attachment-remove-confirm">
                      <button
                        type="button"
                        className="v2-btn v2-btn-sm v2-attach-confirm-del"
                        data-action="confirm-remove-attachment"
                        onClick={() => {
                          v2.removeAttachment(doc, att.id);
                          setConfirmRemoveId(null);
                          if (openId === att.id) setOpenId(null);
                        }}
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        className="v2-btn v2-btn-sm"
                        data-action="cancel-remove-attachment"
                        onClick={() => setConfirmRemoveId(null)}
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="v2-attach-remove-btn"
                      data-action="remove-attachment"
                      title={`Remove ${att.name}`}
                      aria-label={`Remove ${att.name}`}
                      onClick={() => setConfirmRemoveId(att.id)}
                    >
                      <TrashIcon size={13} />
                    </button>
                  ))}
              </li>
            );
          })}
        </ul>
      )}

      {openIndex >= 0 && (
        <AttachmentViewer
          items={items}
          index={openIndex}
          onSelectIndex={(next) => {
            const targetAtt = items[next];
            if (targetAtt) setOpenId(targetAtt.id);
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}
