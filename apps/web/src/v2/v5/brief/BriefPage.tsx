import { v2 } from '@agent-board/model';
import { useEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { briefImages } from '../../epic/BriefBody';
import { BriefMarkdown } from './BriefMarkdown';
import { BriefSectionCard } from './BriefSectionCard';
import { BriefSidePanel } from './BriefSidePanel';
import { navStatusClass, roleLabel, sectionForAnchor } from './helpers';
import './brief.css';

export interface BriefPageProps {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string | null;
  onPresent?: () => void;
  initialSection?: v2.SectionId | string;
  onOpenWorkshop?: () => void;
  onOpenPlan?: (threadId?: string) => void;
  onOpenHistory?: () => void;
}

const OWNED_SECTIONS = v2.BRIEF_SECTIONS.filter((s) => s.owner !== null);

export function BriefPage({
  doc,
  state,
  actor,
  onPresent,
  initialSection,
  onOpenWorkshop,
  onOpenPlan,
  onOpenHistory,
}: BriefPageProps) {
  const v5 = v2.v5State(state);
  const brief = v5.brief;
  const actorRole = actor ? v2.roleOf(state, actor) : null;
  const actorSide = actor ? v2.sideOf(state, actor) : null;
  const items = v2.briefItems(state);
  const sourceRows = v2.sources(state);
  const drafts = v2.workshopBriefs(state);

  const [selectedSec, setSelectedSec] = useState<v2.SectionId>(
    () => sectionForAnchor(initialSection) ?? 's1',
  );
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingSec, setEditingSec] = useState<v2.SectionId | null>(null);
  const [questionSec, setQuestionSec] = useState<v2.SectionId | null>(null);
  const [chosenDraftId, setChosenDraftId] = useState<string | null>(null);
  const [checkedEmptyDrafts, setCheckedEmptyDrafts] = useState<Set<string>>(() => new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const images = useMemo(() => briefImages(v2.attachmentsFor(state, 'epic')), [state]);
  const adopted = brief.version > 0;

  // The sticky nav and details panel sit just under the sticky header, whose height changes with
  // the window width and its wrapped actions; a fixed offset slid them under it.
  useEffect(() => {
    const root = rootRef.current;
    const head = root?.querySelector<HTMLElement>('.bf-head');
    if (!root || !head) return;
    const measure = () => {
      root.style.setProperty('--bf-head-h', `${head.offsetHeight}px`);
      root.style.setProperty('--bf-view-h', `${root.clientHeight}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(head);
    ro.observe(root);
    return () => ro.disconnect();
  }, [adopted]);

  useEffect(() => {
    const target = sectionForAnchor(initialSection);
    if (!target) return;
    setSelectedSec(target);
    const node = rootRef.current?.querySelector<HTMLElement>(`[data-sec="${target}"]`);
    node?.scrollIntoView?.({ behavior: 'auto', block: 'start' });
  }, [initialSection]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (questionSec) {
        setQuestionSec(null);
      } else if (editingSec) {
        setEditingSec(null);
      } else if (sheetOpen) {
        setSheetOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [questionSec, editingSec, sheetOpen]);

  const statuses = useMemo(() => {
    const map = {} as Record<v2.SectionId, v2.SectionStatus | null>;
    for (const s of v2.BRIEF_SECTIONS) {
      map[s.id] = v2.sectionStatus(state, s.id);
    }
    return map;
  }, [state]);

  const openItems = useMemo(
    () => items.filter((it) => it.status === 'Blocks' || it.status === 'Assumed'),
    [items],
  );
  const assumedItems = useMemo(
    () => items.filter((it) => it.status === 'Assumed'),
    [items],
  );

  // Detect a newer agent draft that hasn't been adopted or turned into proposals yet.
  const newerDraft = useMemo(() => {
    if (brief.version === 0 || drafts.length === 0) return null;
    const adoptedVer = brief.fromDraft
      ? (drafts.find((d) => d.id === brief.fromDraft)
          ? v2.briefVersion(drafts.find((d) => d.id === brief.fromDraft)!)
          : null)
      : null;
    const proposedDraftIds = new Set(v5.proposals.map((p) => p.draft));
    return (
      drafts.find((d) => {
        if (d.id === brief.fromDraft) return false;
        if (proposedDraftIds.has(d.id)) return false;
        if (checkedEmptyDrafts.has(d.id)) return false;
        const ver = v2.briefVersion(d);
        if (adoptedVer !== null && ver !== null && ver <= adoptedVer) return false;
        return true;
      }) ?? null
    );
  }, [brief.version, brief.fromDraft, drafts, v5.proposals, checkedEmptyDrafts]);

  function jumpToSection(id: v2.SectionId) {
    setSelectedSec(id);
    const node = rootRef.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`);
    node?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    node?.focus?.({ preventScroll: true });
  }

  /** Details: select the section, bring its card into view and show the panel from its top. */
  function openDetails(id: v2.SectionId) {
    setSelectedSec(id);
    setSheetOpen(true);
    const node = rootRef.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`);
    node?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    requestAnimationFrame(() => {
      const panel = rootRef.current?.querySelector<HTMLElement>('.bf-side');
      panel?.scrollTo?.({ top: 0 });
      panel?.focus?.({ preventScroll: true });
    });
  }

  function handleProposeFromDraft() {
    if (!newerDraft) return;
    const created = v2.proposeFromDraft(doc, { draft: newerDraft.id });
    if (created.length === 0) {
      setCheckedEmptyDrafts((prev) => new Set(prev).add(newerDraft.id));
      setNotice(`No section differences in ${newerDraft.name}.`);
      return;
    }
    setNotice(null);
    const firstSection = created[0]?.section;
    if (firstSection) jumpToSection(firstSection);
  }

  const epicTitle = state.epic?.title || 'Brief';
  // Sources the adopted Brief was built from (§11 of the adopted draft), not live Workshop checks.
  const builtFromCount = v2.briefSourceNames(brief).length;

  // ---------- Empty / Adopt first draft state (brief.version === 0) ----------
  if (brief.version === 0) {
    const activeDraft = drafts.find((d) => d.id === chosenDraftId) ?? drafts[0] ?? null;

    return (
      <div className="v5-brief" ref={rootRef} data-testid="v5-brief-page">
        <div className="bf">
          <header className="bf-head">
            <div className="bf-title">
              <div className="bf-eyebrow">{epicTitle} · Brief</div>
              <h1>Brief</h1>
              <p className="bf-muted">
                {activeDraft
                  ? 'Adopt an agent draft to create Brief v1 and start section review.'
                  : 'Collect sources in Workshop and generate the first Brief draft.'}
              </p>
            </div>
          </header>

          {activeDraft ? (
            <section className="bf-draft-card" data-testid="brief-adopt-draft">
              <div className="bf-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="bf-eyebrow">Agent draft</span>
                  <h2 style={{ margin: '4px 0 0', fontSize: 20 }}>{activeDraft.name}</h2>
                  <p className="bf-muted bf-small">
                    Drafted by {activeDraft.addedBy}&apos;s agent ·{' '}
                    {v2.formatFileSize(activeDraft.size)}
                  </p>
                </div>
                <div className="bf-row">
                  {drafts.length > 1 && (
                    <select
                      aria-label="Choose draft"
                      value={activeDraft.id}
                      onChange={(e) => setChosenDraftId(e.target.value)}
                      style={{ width: 'auto' }}
                    >
                      {drafts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    className="bf-btn primary"
                    disabled={!actor}
                    onClick={() => {
                      if (!actor) return;
                      v2.adoptDraftAsBrief(doc, { draft: activeDraft.id, by: actor });
                    }}
                    data-testid="adopt-draft-btn"
                  >
                    Adopt as Brief v1
                  </button>
                </div>
              </div>
              <BriefMarkdown
                text={activeDraft.content}
                images={images}
                className="bf-draft-preview"
                testId="brief-draft-preview"
              />
            </section>
          ) : (
            <section className="bf-empty" data-testid="brief-empty">
              <div className="bf-empty-art" aria-hidden="true">
                {v2.BRIEF_SECTIONS.map((s, i) => (
                  <span
                    key={s.id}
                    style={{ ['--w' as string]: `${60 + ((i * 29) % 35)}%` }}
                  >
                    <i>{s.n}</i>
                  </span>
                ))}
              </div>
              <div>
                <h2>Collect sources first</h2>
                <p>
                  Workshop turns your Checked sources into an 11-section Brief: Summary, Problem and
                  why now, Outcome and who it&apos;s for, User experience and flows, Technical
                  approach, Scope and exclusions, Success criteria (expectations), Timeline / when,
                  Assumptions, Open questions, and Sources.
                </p>
                {onOpenWorkshop && (
                  <div className="bf-row">
                    <button type="button" className="bf-btn primary" onClick={onOpenWorkshop}>
                      Open Workshop
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  // ---------- Main 11-section Brief view ----------
  const confirmedCount = OWNED_SECTIONS.filter((s) => statuses[s.id] === 'Confirmed').length;
  const pct = Math.round((confirmedCount / OWNED_SECTIONS.length) * 100);
  const selectedDef =
    v2.BRIEF_SECTIONS.find((s) => s.id === selectedSec) ?? v2.BRIEF_SECTIONS[0]!;
  const selectedConfirm =
    v5.confirms.find((c) => c.section === selectedDef.id) ?? null;
  const selectedOpenProposals = v5.proposals.filter(
    (p) => p.section === selectedDef.id && p.state === 'open',
  ).length;
  const selectedSectionItems = openItems.filter((it) => it.section === selectedDef.id);

  return (
    <div className="v5-brief" ref={rootRef} data-testid="v5-brief-page">
      <div className={`bf${navCollapsed ? ' nav-min' : ''}${sheetOpen ? ' sheet' : ''}`}>
        <header className="bf-head">
          <div className="bf-title">
            <div className="bf-eyebrow">{epicTitle} · Brief</div>
            <h1>{epicTitle}</h1>
            <p className="bf-muted">
              Brief v{brief.version}
              {builtFromCount > 0 &&
                ` · from ${builtFromCount} ${builtFromCount === 1 ? 'source' : 'sources'}`}
            </p>
          </div>

          <div className="bf-head-side">
            <div className="bf-head-actions">
              {newerDraft && (
                <button
                  type="button"
                  className="bf-btn primary"
                  onClick={handleProposeFromDraft}
                  data-testid="propose-draft-btn"
                >
                  New draft · Review updates
                </button>
              )}
              <button
                type="button"
                className="bf-btn"
                onClick={onPresent}
                disabled={!onPresent}
                data-testid="brief-present-btn"
              >
                Present
              </button>
              {onOpenHistory && (
                <button
                  type="button"
                  className="bf-btn"
                  onClick={onOpenHistory}
                  data-testid="brief-history-btn"
                >
                  History
                </button>
              )}
            </div>
          </div>

          <div className="bf-bar">
            {notice && <span className="bf-notice">{notice}</span>}
            <div className="bf-progress">
              <span>
                <b>{confirmedCount}</b> of {OWNED_SECTIONS.length} owned sections confirmed
              </span>
              <span
                className="bf-meter"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <i style={{ width: `${pct}%` }} />
              </span>
            </div>
          </div>
        </header>

        <div className="bf-grid">
          {/* Left section nav */}
          <nav className="bf-nav" aria-label="Brief sections">
            <div className="bf-nav-head">
              <span className="bf-eyebrow">Sections</span>
              <button
                type="button"
                className="bf-btn quiet bf-icon"
                aria-label={navCollapsed ? 'Expand sections' : 'Collapse sections'}
                aria-expanded={!navCollapsed}
                onClick={() => setNavCollapsed((c) => !c)}
              >
                {navCollapsed ? '›' : '‹'}
              </button>
            </div>
            <ol>
              {v2.BRIEF_SECTIONS.map((s) => {
                const st = statuses[s.id];
                const tip =
                  s.owner === null
                    ? s.title
                    : `${s.title} · ${roleLabel(s.owner)}${st ? ` · ${st}` : ''}`;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`${navStatusClass(st)}${selectedSec === s.id ? ' on' : ''}`}
                      title={tip}
                      onClick={() => jumpToSection(s.id)}
                    >
                      <span className="bf-dot" aria-hidden="true" />
                      <span className="bf-n">{s.n}</span>
                      <span className="bf-l">{s.title}</span>
                      {st && <span className="bf-sr">{st}</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Center 11 sections */}
          <article className="bf-doc" aria-label="Brief">
            {v2.BRIEF_SECTIONS.map((s) => (
              <BriefSectionCard
                key={s.id}
                doc={doc}
                state={state}
                sectionDef={s}
                sectionData={brief.sections[s.id]}
                status={statuses[s.id]}
                actor={actor}
                actorRole={actorRole}
                actorSide={actorSide}
                selected={selectedSec === s.id}
                proposals={v5.proposals.filter((p) => p.section === s.id)}
                sectionItems={openItems.filter((it) => it.section === s.id)}
                allOpenItems={openItems}
                assumedItems={assumedItems}
                sourceRows={sourceRows}
                isEditing={editingSec === s.id}
                isRaisingQuestion={questionSec === s.id}
                onSelect={() => setSelectedSec(s.id)}
                onOpenDetails={() => openDetails(s.id)}
                images={images}
                onStartEdit={() => {
                  setSelectedSec(s.id);
                  setQuestionSec(null);
                  setEditingSec(s.id);
                }}
                onCancelEdit={() => setEditingSec(null)}
                onStartQuestion={() => {
                  setSelectedSec(s.id);
                  setEditingSec(null);
                  setQuestionSec(s.id);
                }}
                onCancelQuestion={() => setQuestionSec(null)}
                onJumpSection={jumpToSection}
                onOpenPlan={onOpenPlan}
              />
            ))}
          </article>

          {/* Right section details panel */}
          <BriefSidePanel
            doc={doc}
            state={state}
            images={images}
            sectionDef={selectedDef}
            sectionData={brief.sections[selectedDef.id]}
            status={statuses[selectedDef.id]}
            confirmRecord={selectedConfirm}
            actor={actor}
            actorSide={actorSide}
            openProposalsCount={selectedOpenProposals}
            sectionItems={selectedSectionItems}
            allOpenItems={openItems}
            sourceRows={sourceRows}
            onCloseSheet={() => setSheetOpen(false)}
            onStartQuestion={() => {
              setEditingSec(null);
              setQuestionSec(selectedDef.id);
              setSheetOpen(false);
            }}
          />
        </div>
      </div>
    </div>
  );
}
