import { v2 } from '@agent-board/model';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { downloadPptx } from './pptx';
import { buildSlides, type PresentationMeta, type Slide } from './slides';
import './present.css';

export interface PresentViewProps {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string;
  onClose: () => void;
  initialIndex?: number;
  initialMode?: 'present' | 'presenter';
}

export function fmtTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function SlideStage({
  slide,
  meta,
  index,
  total,
}: {
  slide: Slide;
  meta: PresentationMeta;
  index: number;
  total: number;
}) {
  return (
    <div
      className="pres-slide"
      data-slide-stage={slide.id}
      data-section-id={slide.sectionId ?? ''}
    >
      <div className="pres-slide-accent-bar" />
      <div className="pres-slide-header">
        <div>
          {slide.kicker && <div className="pres-slide-kicker">{slide.kicker}</div>}
          <h2 className="pres-slide-title">{slide.title}</h2>
          {slide.subtitle && <p className="pres-slide-subtitle">{slide.subtitle}</p>}
        </div>
        <div className="pres-brand-mark">
          {slide.status && (
            <span className="pres-status" data-status={slide.status}>
              {slide.status}
            </span>
          )}
          <span
            className={`pres-q-count${slide.openCount > 0 ? ' has-open' : ''}`}
            data-slide-q-count={slide.id}
          >
            {slide.openCount} open question{slide.openCount === 1 ? '' : 's'}
          </span>
          <span>Agent Board</span>
        </div>
      </div>

      <div className="pres-slide-body">
        {slide.body && <p className="pres-slide-prose">{slide.body}</p>}
        {slide.bullets.length > 0 && (
          <ul className="pres-bullets">
            {slide.bullets.map((bullet, i) => (
              <li key={i}>{bullet}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="pres-slide-footer">
        <span>
          {meta.title} · Brief v{meta.briefVersion}
        </span>
        <span>
          Slide {index + 1} / {total}
        </span>
      </div>
    </div>
  );
}

const EMPTY_SLIDE: Slide = {
  id: 'empty',
  sectionId: null,
  kicker: 'Brief',
  title: 'No Brief yet',
  subtitle: 'Generate a Brief from Workshop to present slides.',
  body: '',
  bullets: [],
  notes: 'Generate a Brief from Workshop to present slides.',
  status: null,
  owner: null,
  openCount: 0,
  kind: 'cover',
};

export function PresentView({
  doc,
  state,
  actor,
  onClose,
  initialIndex = 0,
  initialMode = 'present',
}: PresentViewProps) {
  const deck = useMemo(() => buildSlides(state), [state]);
  const slides = deck.slides.length > 0 ? deck.slides : [EMPTY_SLIDE];
  const hasRealSlides = deck.slides.length > 0;

  const [mode, setMode] = useState<'present' | 'presenter'>(initialMode);
  const [rawIndex, setRawIndex] = useState(() => Math.max(0, initialIndex));
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [askDraft, setAskDraft] = useState('');
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const askInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const index = Math.max(0, Math.min(slides.length - 1, rawIndex));
  const slide = slides[index]!;
  const nextSlide = slides[index + 1] ?? null;

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Presenter elapsed timer
  useEffect(() => {
    if (mode !== 'presenter' || !timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [mode, timerRunning]);

  // Focus ask input when toggled open in audience mode
  useEffect(() => {
    if (askOpen && mode === 'present') {
      askInputRef.current?.focus();
    }
  }, [askOpen, mode]);

  const stepSlide = useCallback(
    (delta: number) => {
      setRawIndex((prev) => {
        const clamped = Math.max(0, Math.min(slides.length - 1, prev));
        return Math.max(0, Math.min(slides.length - 1, clamped + delta));
      });
      setOverviewOpen(false);
    },
    [slides.length],
  );

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (exportOpen) {
          setExportOpen(false);
        } else if (askOpen) {
          setAskOpen(false);
        } else if (overviewOpen) {
          setOverviewOpen(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setRawIndex(0);
        setOverviewOpen(false);
      } else if (e.key === 'End') {
        e.preventDefault();
        setRawIndex(slides.length - 1);
        setOverviewOpen(false);
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setMode((m) => (m === 'presenter' ? 'present' : 'presenter'));
        setOverviewOpen(false);
      } else if (e.key.toLowerCase() === 'g' && mode === 'present') {
        e.preventDefault();
        setOverviewOpen((o) => !o);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [askOpen, exportOpen, mode, onClose, overviewOpen, slides.length, stepSlide]);

  const handleRaiseQuestion = (e: FormEvent) => {
    e.preventDefault();
    const text = askDraft.trim();
    if (!text) return;
    const targetSection: v2.SectionId | null =
      slide.sectionId && slide.sectionId !== 's10' ? slide.sectionId : null;
    v2.raiseQuestion(doc, {
      section: targetSection,
      text,
      by: actor || 'You',
    });
    setAskDraft('');
    setAskOpen(false);
    showNotice(`Question raised (Blocks) on ${slide.title}`);
  };

  const handleConfirmPptx = () => {
    if (!hasRealSlides) return;
    const filename = downloadPptx(deck);
    setExportOpen(false);
    showNotice(`Downloaded ${filename} (${deck.slides.length} slides)`);
  };

  const exportDrawer = exportOpen ? (
    <div
      className="pres-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setExportOpen(false);
      }}
    >
      <div className="pres-drawer" role="dialog" aria-label="Export to PowerPoint">
        <div className="pres-drawer-head">
          <div>
            <strong>Export .pptx</strong>
            <div className="pres-drawer-sub">
              {deck.slides.length} slides from Brief v{deck.meta.briefVersion}
            </div>
          </div>
          <button
            type="button"
            className="pres-btn light"
            onClick={() => setExportOpen(false)}
          >
            Close
          </button>
        </div>
        <div className="pres-drawer-body">
          {deck.slides.map((item, i) => (
            <div className="pres-pptx-card" key={item.id}>
              <div className="pres-pptx-thumb">Slide {i + 1}</div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 13 }}>{item.title}</strong>
                  {item.status && (
                    <span className="pres-status" data-status={item.status}>
                      {item.status}
                    </span>
                  )}
                </div>
                {item.kicker && (
                  <div className="pres-drawer-sub">{item.kicker}</div>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="pres-drawer-foot">
          <button
            type="button"
            className="pres-btn light"
            onClick={() => setExportOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pres-btn primary"
            disabled={!hasRealSlides}
            onClick={handleConfirmPptx}
          >
            Export .pptx ({deck.slides.length} slides)
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div
      className={`v5-present ${mode === 'presenter' ? 'is-presenter' : 'is-present'}`}
      role="dialog"
      aria-modal="true"
      aria-label="Brief presentation"
      data-testid="present-view"
    >
      {mode === 'present' ? (
        <div className="pres-present-wrap">
          {overviewOpen ? (
            <div className="pres-overview-grid" aria-label="Slide overview">
              {slides.map((s, i) => (
                <button
                  type="button"
                  key={s.id}
                  className={`pres-overview-tile${i === index ? ' active' : ''}`}
                  onClick={() => {
                    setRawIndex(i);
                    setOverviewOpen(false);
                  }}
                >
                  <div className="pres-overview-top">
                    <span className="pres-eyebrow">Slide {i + 1}</span>
                    {s.status && (
                      <span className="pres-pill">{s.status}</span>
                    )}
                  </div>
                  <strong style={{ fontSize: 13 }}>{s.title}</strong>
                  {s.kicker && (
                    <span style={{ fontSize: 11, color: '#a3aba2' }}>{s.kicker}</span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <SlideStage
              slide={slide}
              meta={deck.meta}
              index={index}
              total={slides.length}
            />
          )}

          <div
            className="pres-present-bar"
            role="toolbar"
            aria-label="Presentation controls"
          >
            <div className="pres-bar-group">
              <button
                type="button"
                className="pres-btn"
                disabled={index === 0}
                title={index === 0 ? 'First slide' : 'Previous slide'}
                onClick={() => stepSlide(-1)}
              >
                Prev
              </button>
              <span className="pres-counter">
                {index + 1} / {slides.length}
              </span>
              <button
                type="button"
                className="pres-btn"
                disabled={index >= slides.length - 1}
                title={index >= slides.length - 1 ? 'Last slide' : 'Next slide'}
                onClick={() => stepSlide(1)}
              >
                Next
              </button>
              <button
                type="button"
                className="pres-btn"
                aria-pressed={overviewOpen}
                onClick={() => setOverviewOpen((o) => !o)}
              >
                {overviewOpen ? 'Back to slide' : 'Overview (G)'}
              </button>
            </div>

            <div className="pres-bar-group">
              {hasRealSlides && (
                <button
                  type="button"
                  className="pres-btn"
                  aria-pressed={askOpen}
                  onClick={() => setAskOpen((o) => !o)}
                >
                  Raise question
                </button>
              )}
              {hasRealSlides && (
                <button
                  type="button"
                  className="pres-btn"
                  onClick={() => setExportOpen(true)}
                >
                  Export .pptx
                </button>
              )}
              <button
                type="button"
                className="pres-btn"
                onClick={() => {
                  setMode('presenter');
                  setOverviewOpen(false);
                }}
              >
                Presenter view (P)
              </button>
              <button type="button" className="pres-btn primary" onClick={onClose}>
                Exit (Esc)
              </button>
            </div>
          </div>

          {askOpen && hasRealSlides && (
            <form className="pres-ask-form" onSubmit={handleRaiseQuestion}>
              <input
                ref={askInputRef}
                type="text"
                className="pres-ask-input"
                name="question"
                value={askDraft}
                onChange={(e) => setAskDraft(e.target.value)}
                placeholder={`Raise a question on ${slide.title} (Blocks)…`}
                aria-label="Raise a question on this slide"
                autoComplete="off"
              />
              <button type="submit" className="pres-btn primary" disabled={!askDraft.trim()}>
                Raise question
              </button>
              <button
                type="button"
                className="pres-btn"
                onClick={() => {
                  setAskOpen(false);
                  setAskDraft('');
                }}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="pres-dual-shell">
          <div className="pres-dual-top">
            <div className="pres-bar-group">
              <strong>Presenter view</strong>
              <span className="pres-pill ok">Brief v{deck.meta.briefVersion}</span>
              <span className="pres-pill">{deck.meta.planStatus}</span>
            </div>
            <div className="pres-bar-group">
              {hasRealSlides && (
                <button
                  type="button"
                  className="pres-btn"
                  onClick={() => setExportOpen(true)}
                >
                  Export .pptx
                </button>
              )}
              <button
                type="button"
                className="pres-btn"
                onClick={() => setMode('present')}
              >
                Audience view (P)
              </button>
              <button type="button" className="pres-btn primary" onClick={onClose}>
                Exit (Esc)
              </button>
            </div>
          </div>

          <div className="pres-dual-grid">
            <div className="pres-dual-pane">
              <div className="pres-pane-badge">
                <span className="pres-pill ok">Audience display</span>
              </div>
              <SlideStage
                slide={slide}
                meta={deck.meta}
                index={index}
                total={slides.length}
              />
              <div className="pres-present-bar">
                <div className="pres-bar-group">
                  <button
                    type="button"
                    className="pres-btn"
                    disabled={index === 0}
                    title={index === 0 ? 'First slide' : 'Previous slide'}
                    onClick={() => stepSlide(-1)}
                  >
                    Prev
                  </button>
                  <span className="pres-counter">
                    Slide {index + 1} / {slides.length}
                  </span>
                  <button
                    type="button"
                    className="pres-btn"
                    disabled={index >= slides.length - 1}
                    title={index >= slides.length - 1 ? 'Last slide' : 'Next slide'}
                    onClick={() => stepSlide(1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>

            <aside className="pres-dual-pane" aria-label="Presenter tools">
              <div className="pres-pane-badge">
                <span className="pres-pill">Presenter</span>
              </div>

              <div className="pres-private-box">
                <div className="pres-timer-row">
                  <div>
                    <div className="pres-eyebrow">Elapsed time</div>
                    <div className="pres-timer-readout" data-testid="presenter-timer">
                      {fmtTimer(timerSec)}
                    </div>
                  </div>
                  <div className="pres-bar-group">
                    <button
                      type="button"
                      className="pres-btn"
                      onClick={() => setTimerRunning((r) => !r)}
                    >
                      {timerRunning ? 'Pause' : 'Start'}
                    </button>
                    <button
                      type="button"
                      className="pres-btn"
                      onClick={() => {
                        setTimerSec(0);
                        setTimerRunning(false);
                      }}
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              <div className="pres-private-box">
                <div className="pres-eyebrow">Presenter notes</div>
                <div className="pres-notes-body" data-testid="presenter-notes">
                  {slide.notes}
                </div>
              </div>

              {hasRealSlides && (
                <div className="pres-private-box">
                  <div className="pres-eyebrow">Raise a question on this section</div>
                  <form
                    className="pres-ask-form is-inline"
                    onSubmit={handleRaiseQuestion}
                  >
                    <input
                      type="text"
                      className="pres-ask-input"
                      name="question"
                      value={askDraft}
                      onChange={(e) => setAskDraft(e.target.value)}
                      placeholder={`Question for ${slide.title}…`}
                      aria-label="Raise a question on this slide"
                      autoComplete="off"
                    />
                    <button
                      type="submit"
                      className="pres-btn primary"
                      disabled={!askDraft.trim()}
                    >
                      Raise
                    </button>
                  </form>
                </div>
              )}

              <div className="pres-private-box">
                <div className="pres-eyebrow">Up next</div>
                {nextSlide ? (
                  <div>
                    <div className="pres-next-title">{nextSlide.title}</div>
                    {nextSlide.kicker && (
                      <div className="pres-next-meta">{nextSlide.kicker}</div>
                    )}
                    {(nextSlide.body || nextSlide.bullets[0]) && (
                      <div className="pres-next-meta">
                        {nextSlide.body || nextSlide.bullets[0]}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pres-next-meta">Final slide</div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {exportDrawer}
      {notice && (
        <div className="pres-toast" role="status" aria-live="polite">
          {notice}
        </div>
      )}
    </div>
  );
}
