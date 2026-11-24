import { lineDiff, type SliceFacts } from '@agent-board/model';
import { useEffect, useMemo } from 'react';
import { shortTime } from './BlockChrome';

/** One file of a slice: its text in the agreed snapshot, its text now (null: not there). */
interface FileCompare {
  path: string;
  before: string | null;
  after: string | null;
}

/** The files of the snapshot and of the slice now, by path. */
export function sliceFiles(s: SliceFacts): FileCompare[] {
  const m = new Map<string, FileCompare>();
  for (const f of s.agreement?.files ?? []) m.set(f.item, { path: f.path, before: f.text, after: null });
  for (const f of [...s.product, ...s.engineering]) {
    const was = m.get(f.id);
    m.set(f.id, { path: f.path, before: was?.before ?? null, after: f.text });
  }
  return [...m.values()].sort((a, b) => a.path.localeCompare(b.path));
}

/** The questions whose answers changed since the snapshot, or that are new. */
function changedQuestions(s: SliceFacts): string[] {
  const was = new Map((s.agreement?.questions ?? []).map((q) => [q.id, q.history.length]));
  return s.questions.filter((q) => was.get(q.id) !== q.history.length).map((q) => q.ask);
}

/**
 * The agreed snapshot of a slice and the slice as it is now: each file side by side (an edited
 * line shows as one changed line), and the questions that changed. "Agree again" agrees to the
 * slice as it is now.
 */
export function CompareView({ facts, onAgain, onClose }: { facts: SliceFacts; onAgain: (() => void) | null; onClose: () => void }) {
  const files = useMemo(() => sliceFiles(facts).map((f) => ({ ...f, rows: lineDiff(f.before ?? '', f.after ?? '') })), [facts]);
  const questions = useMemo(() => changedQuestions(facts), [facts]);
  const shown = files.filter((f) => f.before !== f.after);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const title = facts.slice.title;
  return (
    <div className="fullview-backdrop" onClick={onClose}>
      <div className="fullview compare" role="dialog" aria-modal="true" aria-label={`Compare ${title}`} data-testid="compare" onClick={(e) => e.stopPropagation()}>
        <div className="fullview-title">
          <span>Compare slice {title}</span>
          {facts.status === 'changed after agreement' && <span className="changed-tag">changed after agreement</span>}
          <button type="button" className="fullview-close" onClick={onClose} aria-label="Close" title="Close (Esc)">
            Close <kbd>Esc</kbd>
          </button>
        </div>
        <div className="compare-cols compare-heads">
          <div>Agreed snapshot · {facts.agreement ? shortTime(facts.agreement.at) : 'none'}</div>
          <div>Now</div>
        </div>
        <div className="compare-body" data-testid="compare-rows">
          {shown.length === 0 && questions.length === 0 && <div className="compare-same">The slice is the same as the agreed snapshot.</div>}
          {shown.map((f) => (
            <div key={f.path} className="compare-file" data-testid="compare-file">
              <div className="compare-path">
                {f.path}
                {f.before === null && ' · new'}
                {f.after === null && ' · not in the slice now'}
              </div>
              {f.rows.map((r, i) => (
                <div key={i} className={`compare-cols diff-row diff-${r.kind}`} data-testid="diff-row" data-kind={r.kind}>
                  <div className="diff-cell diff-left">
                    {'leftNo' in r && <span className="diff-no">{r.leftNo}</span>}
                    <code>{'left' in r ? r.left : ''}</code>
                  </div>
                  <div className="diff-cell diff-right">
                    {'rightNo' in r && <span className="diff-no">{r.rightNo}</span>}
                    <code>{'right' in r ? r.right : ''}</code>
                  </div>
                </div>
              ))}
            </div>
          ))}
          {questions.length > 0 && (
            <div className="compare-file" data-testid="compare-questions">
              <div className="compare-path">Questions with new answers or follow-ups</div>
              <ul>
                {questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="compare-actions">
          <span className="compare-hint">{onAgain ? 'Agree again: the slice as it is now becomes the agreement.' : facts.cannotAgree}</span>
          {onAgain && (
            <button
              type="button"
              className="btn btn-primary"
              data-testid="compare-agree-again"
              onClick={() => {
                onAgain();
                onClose();
              }}
            >
              Agree again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
