import { v2 } from '@agent-board/model';
import { useEffect, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { AttachmentSection } from '../attachments/AttachmentSection';
import { CompactDiff } from '../thread/CompactDiff';
import { Avatar } from './Avatar';
import { BriefText } from './BriefText';
import { formatTime } from './formatTime';
import { CheckIcon, CloseIcon } from './icons';
import { canActor } from './viewer';

const PLAN_SIDES: readonly v2.Side[] = ['product', 'engineering'];
const SIDE_LABEL: Record<v2.Side, string> = {
  product: 'Product',
  engineering: 'Engineering',
};

type PlanTextField =
  | 'problem'
  | 'goal'
  | 'successCriteria'
  | 'context'
  | 'scopeIn'
  | 'limits'
  | 'approach'
  | 'uncertainty';

function formatClock(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function BriefPanel({
  doc,
  state,
  actor,
  onClose,
  reviewPlan,
}: {
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  onClose: () => void;
  reviewPlan?: boolean;
}) {
  const epic = state.epic;
  const voice = epic?.customerVoice ?? null;
  const voicePerm = canActor('write-customer-voice', actor, state);
  const editPlanPerm = canActor('edit-summary', actor, state);
  const plan = v2.planStatus(state);
  const planReady = v2.canApprovePlan(state);
  const checklist = v2.planChecklist(epic);
  const briefAttachments = v2.attachmentsFor(state, 'epic').filter(a => !v2.briefVersion(a));
  const openQuestions = v2.openQuestions(state);

  const [editingVoice, setEditingVoice] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState(voice?.text ?? '');
  const [editingPlan, setEditingPlan] = useState(false);
  const [openAttachmentId, setOpenAttachmentId] = useState<string | null>(null);

  const [problemDraft, setProblemDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState('');
  const [successCriteriaDraft, setSuccessCriteriaDraft] = useState('');
  const [contextDraft, setContextDraft] = useState('');
  const [scopeInDraft, setScopeInDraft] = useState('');
  const [limitsDraft, setLimitsDraft] = useState('');
  const [approachDraft, setApproachDraft] = useState('');
  const [uncertaintyDraft, setUncertaintyDraft] = useState('');
  const [commitStartDraft, setCommitStartDraft] = useState('');
  const [commitEndDraft, setCommitEndDraft] = useState('');
  const [commitPeriodDraft, setCommitPeriodDraft] = useState('');
  const [commitResponsibleDraft, setCommitResponsibleDraft] = useState('');

  const approvalRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reviewPlan) approvalRef.current?.focus();
  }, [reviewPlan]);

  const drawerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !openAttachmentId && !editingPlan && !editingVoice) onClose();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [editingPlan, editingVoice, openAttachmentId, onClose]);
  const authorSide = voice ? state.people.find((p) => p.name === voice.by)?.side ?? 'sales' : 'sales';

  const startEditPlan = () => {
    if (!editPlanPerm.ok) return;
    setProblemDraft(epic?.problem ?? '');
    setGoalDraft(epic?.goal ?? '');
    setSuccessCriteriaDraft(epic?.successCriteria ?? '');
    setContextDraft(epic?.context ?? '');
    setScopeInDraft(epic?.scopeIn ?? '');
    setLimitsDraft(epic?.limits ?? '');
    setApproachDraft(epic?.approach ?? '');
    setUncertaintyDraft(epic?.uncertainty ?? '');
    setCommitStartDraft(epic?.commitment?.start ?? '');
    setCommitEndDraft(epic?.commitment?.end ?? '');
    setCommitPeriodDraft(epic?.commitment?.period ?? '');
    setCommitResponsibleDraft(epic?.commitment?.responsible ?? '');
    setEditingPlan(true);
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !editPlanPerm.ok) return;
    const commitment: v2.PlanCommitment = {
      ...(commitStartDraft.trim() ? { start: commitStartDraft.trim() } : {}),
      ...(commitEndDraft.trim() ? { end: commitEndDraft.trim() } : {}),
      ...(commitPeriodDraft.trim() ? { period: commitPeriodDraft.trim() } : {}),
      ...(commitResponsibleDraft.trim() ? { responsible: commitResponsibleDraft.trim() } : {}),
    };
    const hasCommit = Boolean(commitment.start || commitment.end || commitment.period || commitment.responsible);
    v2.setEpic(doc, {
      problem: problemDraft.trim(),
      goal: goalDraft.trim(),
      successCriteria: successCriteriaDraft.trim(),
      context: contextDraft.trim(),
      scopeIn: scopeInDraft.trim(),
      limits: limitsDraft.trim(),
      approach: approachDraft.trim(),
      uncertainty: uncertaintyDraft.trim(),
      commitment: hasCommit ? commitment : null,
      by: actor.person,
      byAgent: false,
    });
    setEditingPlan(false);
  };

  const handleChangeProvenanceKind = (field: PlanTextField, itemIndex: number, kind: v2.ProvenanceKind | null) => {
    if (!actor || !editPlanPerm.ok || !epic) return;
    const currentText = epic[field] ?? '';
    const updated = v2.updateMarkdownListItemKind(currentText, itemIndex, kind);
    if (updated === currentText) return;
    v2.setEpic(doc, {
      [field]: updated,
      by: actor.person,
      byAgent: false,
    });
  };

  const provenanceFor = (field: PlanTextField) => ({
    attachments: briefAttachments,
    threads: state.threads,
    canEdit: editPlanPerm.ok && !!actor,
    onOpenAttachment: (id: string) => setOpenAttachmentId(id),
    onChangeItemKind: (idx: number, kind: v2.ProvenanceKind | null) =>
      handleChangeProvenanceKind(field, idx, kind),
  });

  const handleSaveVoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !voicePerm.ok) return;
    const trimmed = voiceDraft.trim();
    v2.setCustomerVoice(
      doc,
      trimmed ? { text: trimmed, by: actor.person, at: Date.now() } : null,
      { by: actor.person, byAgent: false },
    );
    setEditingVoice(false);
  };

  const planStatusText =
    plan.status === 'agreed'
      ? 'Plan: agreed'
      : plan.status === 'in-review'
        ? 'Plan: in review'
        : 'Plan not agreed yet';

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
            <span className="ep-k">Epic · Plan Contract</span>
            <h2>{epic?.title || 'Epic brief'}</h2>
          </div>
          <div className="ep-drawer-head-actions">
            {!editingPlan && <button type="button" className="v2-btn v2-btn-sm" onClick={() => approvalRef.current?.focus()}>Approvals</button>}
            {!editingPlan && (
              <button
                type="button"
                className="v2-btn v2-btn-sm"
                data-testid="edit-plan-button"
                disabled={!editPlanPerm.ok}
                title={editPlanPerm.ok ? 'Edit Plan Contract' : editPlanPerm.why}
                onClick={startEditPlan}
              >
                Edit plan
              </button>
            )}
            <button type="button" className="v2-btn v2-btn-sm" onClick={onClose} aria-label="Close brief">
              <CloseIcon size={14} />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="ep-drawer-body">
          <section className="ep-plan-checklist" data-testid="plan-checklist" aria-label="Plan checklist">
            <div className="ep-row-between">
              <span className="ep-k">Plan checklist</span>
              <span className="ep-mu" data-testid="plan-checklist-count">
                {checklist.filledCount} of {checklist.totalCount} filled
              </span>
            </div>
            {checklist.missing.length > 0 ? (
              <div className="ep-plan-missing">
                {checklist.missing.map((m) => (
                  <span key={m.key} className="ep-plan-missing-chip" data-missing-dimension={m.key}>
                    {m.needsReason ? `${m.label} (add reason)` : `Empty: ${m.label}`}
                  </span>
                ))}
              </div>
            ) : (
              <p className="ep-plan-complete">All Plan Contract dimensions filled.</p>
            )}
          </section>

          {epic?.status && !editingPlan && (
            <section className="ep-drawer-field ep-brief-status">
              <h3 className="ep-k">Status</h3>
              <BriefText testId="brief-status" text={epic.status} />
            </section>
          )}

          {epic?.storylines && !editingPlan && (
            <section className="ep-drawer-field">
              <h3 className="ep-k">How to read the map</h3>
              <BriefText testId="brief-storylines" text={epic.storylines} />
            </section>
          )}

          {editingPlan ? (
            <form onSubmit={handleSavePlan} className="ep-plan-form" data-testid="plan-edit-form">
              <label className="ep-plan-field">
                <span className="ep-k">Intention (Problem)</span>
                <textarea rows={3} name="problem" data-testid="plan-input-problem" value={problemDraft} onChange={(e) => setProblemDraft(e.target.value)} />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Outcome (Goal)</span>
                <textarea rows={3} name="goal" data-testid="plan-input-goal" value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)} />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Success criteria</span>
                <textarea rows={3} name="successCriteria" data-testid="plan-input-successCriteria" value={successCriteriaDraft} onChange={(e) => setSuccessCriteriaDraft(e.target.value)} placeholder="- [req] Measurable outcome (source: spec.md)" />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Context</span>
                <textarea rows={3} name="context" data-testid="plan-input-context" value={contextDraft} onChange={(e) => setContextDraft(e.target.value)} placeholder="- [fact] Background and constraints" />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Scope in</span>
                <textarea rows={3} name="scopeIn" data-testid="plan-input-scopeIn" value={scopeInDraft} onChange={(e) => setScopeInDraft(e.target.value)} placeholder="- Included in this delivery period" />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Scope out (Limits)</span>
                <textarea rows={3} name="limits" data-testid="plan-input-limits" value={limitsDraft} onChange={(e) => setLimitsDraft(e.target.value)} placeholder="- Deferred or explicitly excluded" />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Approach</span>
                <textarea rows={3} name="approach" data-testid="plan-input-approach" value={approachDraft} onChange={(e) => setApproachDraft(e.target.value)} placeholder="- How the team will build it" />
              </label>
              <label className="ep-plan-field">
                <span className="ep-k">Uncertainty</span>
                <textarea rows={3} name="uncertainty" data-testid="plan-input-uncertainty" value={uncertaintyDraft} onChange={(e) => setUncertaintyDraft(e.target.value)} placeholder="- Open questions or risks (source: thread #1)" />
              </label>
              <fieldset className="ep-plan-commitment-fields">
                <legend className="ep-k">Commitment</legend>
                <div className="ep-plan-dates">
                  <label className="ep-plan-field">
                    <span className="ep-mu">Start date (optional)</span>
                    <input type="text" name="commitStart" data-testid="plan-input-commit-start" value={commitStartDraft} onChange={(e) => setCommitStartDraft(e.target.value)} placeholder="YYYY-MM-DD" />
                  </label>
                  <label className="ep-plan-field">
                    <span className="ep-mu">End date (optional)</span>
                    <input type="text" name="commitEnd" data-testid="plan-input-commit-end" value={commitEndDraft} onChange={(e) => setCommitEndDraft(e.target.value)} placeholder="YYYY-MM-DD" />
                  </label>
                </div>
                <label className="ep-plan-field">
                  <span className="ep-mu">Delivery period</span>
                  <input type="text" name="commitPeriod" data-testid="plan-input-commit-period" value={commitPeriodDraft} onChange={(e) => setCommitPeriodDraft(e.target.value)} placeholder="e.g. Sprint 4 or M0–M1" />
                </label>
                <label className="ep-plan-field">
                  <span className="ep-mu">Responsible (free text)</span>
                  <input type="text" name="commitResponsible" data-testid="plan-input-commit-responsible" value={commitResponsibleDraft} onChange={(e) => setCommitResponsibleDraft(e.target.value)} placeholder="e.g. Product & Engineering" />
                </label>
              </fieldset>
              <div className="ep-voice-actions">
                <button type="button" className="v2-btn v2-btn-sm" onClick={() => setEditingPlan(false)}>
                  Cancel
                </button>
                <button type="submit" className="v2-btn v2-btn-sm v2-btn-primary" data-testid="save-plan-button">
                  Save plan
                </button>
              </div>
            </form>
          ) : (
            <>
              <section className="ep-drawer-field">
                <h3 className="ep-k">Intention</h3>
                <BriefText testId="brief-problem" text={epic?.problem ?? ''} fallback="No intention written yet." provenance={provenanceFor('problem')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Outcome</h3>
                <BriefText testId="brief-goal" text={epic?.goal ?? ''} fallback="No outcome written yet." provenance={provenanceFor('goal')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Success criteria</h3>
                <BriefText testId="brief-success-criteria" text={epic?.successCriteria ?? ''} fallback="No success criteria yet." provenance={provenanceFor('successCriteria')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Context</h3>
                <BriefText testId="brief-context" text={epic?.context ?? ''} fallback="No context yet." provenance={provenanceFor('context')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Scope in</h3>
                <BriefText testId="brief-scope-in" text={epic?.scopeIn ?? ''} fallback="No in-scope items yet." provenance={provenanceFor('scopeIn')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Scope out</h3>
                <BriefText testId="brief-limits" text={epic?.limits ?? ''} fallback="No out-of-scope items listed." provenance={provenanceFor('limits')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Approach</h3>
                <BriefText testId="brief-approach" text={epic?.approach ?? ''} fallback="No approach written yet." provenance={provenanceFor('approach')} />
              </section>

              <section className="ep-drawer-field">
                <h3 className="ep-k">Uncertainty</h3>
                <BriefText testId="brief-uncertainty" text={epic?.uncertainty ?? ''} fallback="No uncertainties listed yet." provenance={provenanceFor('uncertainty')} />
                {openQuestions.length > 0 && (
                  <p className="ep-mu ep-plan-questions-note" data-testid="brief-open-questions-count">
                    {openQuestions.length} open {openQuestions.length === 1 ? 'question thread' : 'question threads'} across tasks.
                  </p>
                )}
              </section>

              <section className="ep-drawer-field" data-testid="brief-commitment">
                <h3 className="ep-k">Commitment</h3>
                {epic?.commitment && v2.formatCommitment(epic.commitment) ? (
                  <dl className="ep-commitment-dl">
                    {(epic.commitment.start || epic.commitment.end) && (
                      <>
                        <dt>Dates</dt>
                        <dd>
                          {epic.commitment.start || '—'} → {epic.commitment.end || '—'}
                        </dd>
                      </>
                    )}
                    {epic.commitment.period && (
                      <>
                        <dt>Delivery period</dt>
                        <dd>{epic.commitment.period}</dd>
                      </>
                    )}
                    {epic.commitment.responsible && (
                      <>
                        <dt>Responsible</dt>
                        <dd>{epic.commitment.responsible}</dd>
                      </>
                    )}
                  </dl>
                ) : (
                  <p className="ep-empty">No delivery period or commitment set yet.</p>
                )}
              </section>
            </>
          )}

          <section ref={approvalRef} tabIndex={-1} className="ep-plan-approve" data-testid="plan-approve-area" data-plan-status={plan.status}>
            <div className="ep-row-between">
              <h3 className="ep-k">Plan approval · Product &amp; Engineering</h3>
              <span className={`ep-plan-badge is-${plan.status}`} data-testid="brief-plan-status">
                {planStatusText}
              </span>
            </div>
            <p className="ep-mu ep-plan-approve-note">
              Both product and engineering must approve. Editing Plan Contract fields resets approvals; customer voice and attachments do not. If an approver is missing, close the brief and use Invite in the top bar.
            </p>
            <div className="ep-plan-slots">
              {PLAN_SIDES.map((side) => {
                const valid = plan.approvals[side];
                const stale = !valid ? plan.stale[side] : null;
                const perm = canActor('approve', actor, { ...state, side });
                const canClick = perm.ok && planReady.ok;
                const disabledReason = !perm.ok ? perm.why : !planReady.ok ? planReady.why : null;
                const slotState = valid ? 'approved' : stale ? 'stale' : 'waiting';
                const planDiffs = stale ? v2.stillOkPlanDiff(state, stale) : [];
                const verb = stale ? 'Still OK' : 'Approve plan';
                const action = stale ? 'plan-still-ok' : 'plan-approve';

                return (
                  <div
                    key={side}
                    className={`ep-plan-slot is-${slotState}`}
                    data-plan-approval-slot={side}
                    data-slot-state={slotState}
                  >
                    <div className="ep-row-between">
                      <span className="ep-plan-slot-label">
                        {SIDE_LABEL[side]} · required
                      </span>
                      {valid && (
                        <span className="ep-plan-approved-by" data-testid={`plan-approved-${side}`}>
                          <CheckIcon size={11} />
                          <span>
                            {valid.person} · {formatClock(valid.at)}
                          </span>
                        </span>
                      )}
                    </div>

                    {!valid && stale && (
                      <div className="ep-plan-stale-box" data-testid={`plan-stale-${side}`}>
                        <div className="ep-plan-stale-banner">
                          Changed since {stale.person} approved
                        </div>
                        {planDiffs && planDiffs.length > 0 ? (
                          planDiffs.map((f) => (
                            <div
                              key={f.field}
                              className="ep-plan-diff"
                              data-testid="still-ok-plan-diff"
                              data-plan-field={f.field}
                            >
                              <div className="ep-plan-diff-title">Plan · {f.label}</div>
                              <CompactDiff before={f.before} after={f.after} />
                            </div>
                          ))
                        ) : (
                          <p className="ep-mu">The plan changed.</p>
                        )}
                      </div>
                    )}

                    {!valid && (
                      <div className="ep-plan-slot-actions">
                        <button
                          type="button"
                          className={`v2-btn v2-btn-sm${canClick ? ' v2-btn-primary' : ''}`}
                          data-action={action}
                          data-testid={`plan-${action}-${side}`}
                          disabled={!canClick}
                          title={disabledReason ?? `${verb} for ${SIDE_LABEL[side].toLowerCase()}`}
                          onClick={() => {
                            if (!actor || !canClick) return;
                            v2.approvePlan(doc, { side, person: actor.person });
                          }}
                        >
                          {SIDE_LABEL[side]} · {verb}
                        </button>
                        {disabledReason && (
                          <span className="v2-disabled-reason" data-testid={`plan-approve-reason-${side}`}>
                            {disabledReason}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {epic?.environments && !editingPlan && (
            <section className="ep-drawer-field">
              <h3 className="ep-k">Environments</h3>
              <BriefText testId="brief-environments" text={epic.environments} />
            </section>
          )}

          <section className="ep-voice" data-testid="customer-voice-section">
            <div className="ep-row-between">
              <h3 className="ep-k ep-voice-title">Customer voice</h3>
              {!editingVoice && (
                <button
                  type="button"
                  className="v2-btn v2-btn-sm"
                  data-testid="edit-customer-voice"
                  disabled={!voicePerm.ok}
                  title={voicePerm.ok ? undefined : voicePerm.why}
                  onClick={() => {
                    setVoiceDraft(voice?.text ?? '');
                    setEditingVoice(true);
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

            {editingVoice ? (
              <form onSubmit={handleSaveVoice} className="ep-voice-form">
                <textarea
                  rows={4}
                  data-testid="customer-voice-input"
                  value={voiceDraft}
                  onChange={(e) => setVoiceDraft(e.target.value)}
                  placeholder="What are customers asking for?"
                />
                <div className="ep-voice-actions">
                  <button type="button" className="v2-btn v2-btn-sm" onClick={() => setEditingVoice(false)}>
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

          <AttachmentSection
            doc={doc}
            state={state}
            target="epic"
            actor={actor}
            dropTargetRef={drawerRef}
            openId={openAttachmentId}
            onOpenChange={setOpenAttachmentId}
          />
        </div>
      </div>
    </div>
  );
}
