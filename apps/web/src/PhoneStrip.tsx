import { useEffect, useRef, useState } from 'react';
import { useBoardActions } from './board/actions';
import type { PlacedFrame } from './board/place';
import type { Viewport } from './canvas/BoardCanvas';

/** A swipe: this far across, and less far up or down. */
const SWIPE_X = 50;
const SWIPE_Y = 40;

/**
 * The phone shows one slice column at a time. This strip over the canvas has the phase and the
 * counts of the frame, a slice picker with ‹ and ›, "Questions" for the column on screen, and "Copy
 * as tickets". A swipe left or right on the strip goes to the next or last column. Picking "Brief"
 * shows the bar and the brief.
 */
export function PhoneStrip({ frames, viewport }: { frames: readonly PlacedFrame[]; viewport: Viewport | null }) {
  const a = useBoardActions();
  const [fi, setFi] = useState(0);
  // -1: the bar and the brief. 0..n: a column.
  const [ci, setCi] = useState(-1);
  const pf = frames[Math.min(fi, frames.length - 1)]!;
  const cols = pf.view.columns;
  const at = Math.min(ci, cols.length - 1);
  const s = pf.view.summary;

  /** The questions of the column on screen: they sit under its cards, often below the screen. */
  const showQuestions = () => {
    const q = at >= 0 ? pf.place.columns[at]?.questions : null;
    if (viewport && q) viewport.show({ minX: pf.x + q.x, minY: pf.y + q.y, maxX: pf.x + q.x + q.w, maxY: pf.y + q.y + q.h });
  };
  const col = at >= 0 ? cols[at] : undefined;
  const openQs = col ? col.questions.filter((q) => q.state === 'open').length : 0;

  const show = (col: number) => {
    if (!viewport) return;
    if (col < 0) {
      const { bar, brief } = pf.place;
      viewport.show({ minX: pf.x + bar.x, minY: pf.y + bar.y, maxX: pf.x + brief.x + brief.w, maxY: pf.y + brief.y + brief.h });
      return;
    }
    const box = pf.place.columns[col]?.box;
    if (box) viewport.show({ minX: pf.x + box.x, minY: pf.y + box.y, maxX: pf.x + box.x + box.w, maxY: pf.y + box.y + box.h });
  };
  const go = (col: number) => {
    const c = Math.max(-1, Math.min(cols.length - 1, col));
    setCi(c);
    show(c);
  };
  // A new frame: start at its brief.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    go(-1);
  }, [fi]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="phone-strip"
      data-testid="phone-strip"
      onTouchStart={(e) => {
        const t = e.touches[0];
        start.current = t ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0];
        const from = start.current;
        start.current = null;
        if (!t || !from) return;
        const dx = t.clientX - from.x;
        if (Math.abs(dx) >= SWIPE_X && Math.abs(t.clientY - from.y) < SWIPE_Y) go(at + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="phone-strip-row">
        {frames.length > 1 && (
          <select className="phone-pick" aria-label="Frame" value={fi} onChange={(e) => setFi(Number(e.target.value))}>
            {frames.map((f, i) => (
              <option key={f.view.frame.id} value={i}>
                {f.view.frame.name}
              </option>
            ))}
          </select>
        )}
        <span className="phone-phase" data-testid="phone-phase">
          {s.phase}
        </span>
        <span className="phone-text">{s.briefReady ? s.text : 'Write the brief, then mark it ready'}</span>
      </div>
      <div className="phone-strip-row">
        <button type="button" className="btn phone-btn" aria-label="Last column" data-testid="phone-prev" disabled={at < 0} onClick={() => go(at - 1)}>
          ‹
        </button>
        <select className="phone-pick phone-slice" aria-label="Slice" data-testid="phone-slice" value={at} onChange={(e) => go(Number(e.target.value))}>
          <option value={-1}>Brief</option>
          {cols.map((c, i) => (
            <option key={c.id} value={i}>
              {c.slice ? `${i + 1}. ${c.title}` : 'Unsorted'}
            </option>
          ))}
        </select>
        <button type="button" className="btn phone-btn" aria-label="Next column" data-testid="phone-next" disabled={at >= cols.length - 1} onClick={() => go(at + 1)}>
          ›
        </button>
        {col && col.questions.length > 0 && pf.place.columns[at]?.questions && (
          <button type="button" className="btn phone-btn" data-testid="phone-questions" onClick={showQuestions}>
            {openQs > 0 ? `Questions (${openQs} open)` : 'Questions'}
          </button>
        )}
        {s.agreed > 0 && (
          <button type="button" className="btn btn-primary phone-btn" data-testid="phone-copy-tickets" onClick={() => a.copyTickets(pf.view.frame.id)}>
            Copy as tickets
          </button>
        )}
      </div>
    </div>
  );
}
