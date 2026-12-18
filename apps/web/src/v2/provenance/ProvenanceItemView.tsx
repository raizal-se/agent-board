import { v2 } from '@agent-board/model';
import { InlineText } from '../epic/BriefText';
import './provenance.css';

export interface ProvenanceItemViewProps {
  raw: string;
  attachments?: readonly v2.Attachment[];
  threads?: readonly v2.Thread[];
  canEdit?: boolean;
  onChangeKind?: (kind: v2.ProvenanceKind | null) => void;
  onOpenAttachment?: (attachmentId: string) => void;
  onOpenThread?: (threadId: string) => void;
}

const KIND_SHORT: Record<v2.ProvenanceKind, string> = {
  fact: 'fact',
  requirement: 'req',
  decision: 'decision',
  inference: 'inference',
};

/**
 * Renders a Plan Contract or summary list item with its optional provenance kind chip
 * (`fact`, `req`, `decision`, `inference`) and optional source link (attachment, thread #n, or URL).
 * When `canEdit` is true and `onChangeKind` is provided, a person can change the kind inline.
 */
export function ProvenanceItemView({
  raw,
  attachments = [],
  threads = [],
  canEdit = false,
  onChangeKind,
  onOpenAttachment,
  onOpenThread,
}: ProvenanceItemViewProps) {
  const parsed = v2.parseProvenanceItem(raw);
  const sourceRef = parsed.source ? v2.parseSourceRef(parsed.source) : null;

  const matchedAttachment =
    sourceRef?.kind === 'attachment'
      ? attachments.find((a) => a.name.toLowerCase() === sourceRef.name.toLowerCase()) ?? null
      : null;

  const matchedThread =
    sourceRef?.kind === 'thread'
      ? threads.find((t) => t.number === sourceRef.number) ?? null
      : null;

  return (
    <span className="v2-prov-item" data-testid="provenance-item" data-provenance-kind={parsed.kind ?? 'none'}>
      {parsed.kind && (
        <span
          className={`v2-prov-chip is-${parsed.kind}`}
          data-testid="provenance-chip"
          data-provenance-kind={parsed.kind}
          title={
            parsed.kind === 'inference'
              ? 'Agent inference — review or change kind'
              : v2.PROVENANCE_LABEL[parsed.kind]
          }
        >
          {KIND_SHORT[parsed.kind]}
        </span>
      )}
      {canEdit && onChangeKind && (
        <select
          className={`v2-prov-select${parsed.kind ? ' has-kind' : ''}`}
          aria-label="Provenance kind"
          data-testid="provenance-kind-select"
          value={parsed.kind ?? ''}
          onChange={(e) => {
            const val = e.target.value as v2.ProvenanceKind | '';
            onChangeKind(val || null);
          }}
        >
          <option value="">{parsed.kind ? 'Clear tag' : '+ tag'}</option>
          <option value="fact">fact</option>
          <option value="requirement">req</option>
          <option value="decision">decision</option>
          <option value="inference">inference</option>
        </select>
      )}
      <span className="v2-prov-text">
        <InlineText text={parsed.text} />
      </span>
      {sourceRef && (
        <span className="v2-prov-source" data-testid="provenance-source">
          {sourceRef.kind === 'url' ? (
            <a href={sourceRef.url} target="_blank" rel="noopener noreferrer" className="v2-prov-source-link">
              source
            </a>
          ) : sourceRef.kind === 'attachment' && matchedAttachment && onOpenAttachment ? (
            <button
              type="button"
              className="v2-prov-source-btn"
              data-action="open-provenance-source"
              data-attachment-name={matchedAttachment.name}
              onClick={() => onOpenAttachment(matchedAttachment.id)}
              title={`Open attachment ${matchedAttachment.name}`}
            >
              {matchedAttachment.name}
            </button>
          ) : sourceRef.kind === 'thread' && matchedThread && onOpenThread ? (
            <button
              type="button"
              className="v2-prov-source-btn"
              data-action="open-provenance-source"
              onClick={() => onOpenThread(matchedThread.id)}
              title={`Open thread #${matchedThread.number}`}
            >
              thread #{matchedThread.number}
            </button>
          ) : (
            <span className="v2-prov-source-plain">source: {parsed.source}</span>
          )}
        </span>
      )}
    </span>
  );
}
