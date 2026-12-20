import { v2 } from '@agent-board/model';
import { useEffect } from 'react';
import { MarkdownBody } from '../../blocks/MarkdownBlock';
import { isTypingTarget } from '../canvasZoom';
import { CloseIcon } from '../epic/icons';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, FileTypeIcon } from './icons';
import './attachments.css';

export interface AttachmentViewerProps {
  items: readonly v2.Attachment[];
  index: number;
  onSelectIndex: (next: number) => void;
  onClose: () => void;
}

function attachmentDataUrl(att: v2.Attachment): string {
  if (att.encoding === 'base64') {
    return `data:${att.mime};base64,${att.content}`;
  }
  return `data:${att.mime};charset=utf-8,${encodeURIComponent(att.content)}`;
}

function triggerDownload(att: v2.Attachment): void {
  const href = attachmentDataUrl(att);
  const a = document.createElement('a');
  a.href = href;
  a.download = att.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function authorLabel(att: v2.Attachment): string {
  return att.byAgent ? `${att.addedBy}'s agent` : att.addedBy;
}

/**
 * Full-size viewer modal for an attached file (markdown rendered, other text as monospace,
 * images inline, PDF in an iframe), with Download and Prev/Next navigation.
 */
export function AttachmentViewer({ items, index, onSelectIndex, onClose }: AttachmentViewerProps) {
  const safeIndex = Math.min(Math.max(0, index), Math.max(0, items.length - 1));
  const att = items[safeIndex];
  const hasPrev = safeIndex > 0;
  const hasNext = safeIndex < items.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        onSelectIndex(safeIndex - 1);
      } else if (e.key === 'ArrowRight' && hasNext) {
        e.preventDefault();
        onSelectIndex(safeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [onClose, onSelectIndex, safeIndex, hasPrev, hasNext]);

  if (!att) return null;

  const isMarkdown = att.mime === 'text/markdown' || /\.md$/i.test(att.name);
  const isImage = att.mime.startsWith('image/');
  const isPdf = att.mime === 'application/pdf';
  const dataUrl = isImage || isPdf ? attachmentDataUrl(att) : null;

  return (
    <div
      className="v2-viewer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={att.name}
      data-testid="attachment-viewer"
      onClick={onClose}
    >
      <div className="v2-viewer-modal" onClick={(e) => e.stopPropagation()}>
        <header className="v2-viewer-head">
          <span className="v2-viewer-title">
            <FileTypeIcon mime={att.mime} size={16} />
            <strong data-testid="attachment-viewer-name">{att.name}</strong>
            <span className="v2-viewer-sub">
              {v2.formatFileSize(att.size)} · {authorLabel(att)}
            </span>
          </span>

          <div className="v2-viewer-actions">
            <div className="v2-nav-group" role="group" aria-label="Attachment navigation">
              <button
                type="button"
                className="v2-btn v2-btn-sm"
                data-action="prev-attachment"
                disabled={!hasPrev}
                onClick={() => onSelectIndex(safeIndex - 1)}
                aria-label="Previous attachment"
              >
                <ChevronLeftIcon size={12} />
                <span>Prev</span>
              </button>
              <span className="v2-nav-pos" data-testid="attachment-position">
                {safeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                className="v2-btn v2-btn-sm"
                data-action="next-attachment"
                disabled={!hasNext}
                onClick={() => onSelectIndex(safeIndex + 1)}
                aria-label="Next attachment"
              >
                <span>Next</span>
                <ChevronRightIcon size={12} />
              </button>
            </div>

            <button
              type="button"
              className="v2-btn v2-btn-sm"
              data-action="download-attachment"
              onClick={() => triggerDownload(att)}
              aria-label={`Download ${att.name}`}
            >
              <DownloadIcon size={12} />
              <span>Download</span>
            </button>

            <button
              type="button"
              className="v2-btn v2-btn-sm"
              data-action="close-attachment"
              onClick={onClose}
              aria-label="Close"
            >
              <CloseIcon size={13} />
              <span>Close</span>
            </button>
          </div>
        </header>

        <div className="v2-viewer-body" data-testid="attachment-viewer-body">
          {isMarkdown && att.encoding === 'utf8' ? (
            <MarkdownBody text={att.content} />
          ) : isImage && dataUrl ? (
            <div className="v2-attach-img-wrap">
              <img className="v2-attach-img" src={dataUrl} alt={att.name} />
            </div>
          ) : isPdf && dataUrl ? (
            <iframe className="v2-attach-pdf" title={att.name} src={dataUrl} />
          ) : att.encoding === 'base64' ? (
            <p>Download this file to view it in its original application.</p>
          ) : (
            <pre className="v2-attach-pre">
              <code>{att.content}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
