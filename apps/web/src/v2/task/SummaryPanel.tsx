import { v2 } from '@agent-board/model';
import { useRef, useState, type FormEvent } from 'react';
import type * as Y from 'yjs';
import { AttachmentSection } from '../attachments/AttachmentSection';
import { DeliveryPill, deliveryOf, EnvDot, ExternalLink, envToneLabel, prStateText, type Delivery } from '../delivery';
import { InlineText } from '../epic/BriefText';
import { canActor } from '../epic/viewer';
import { ProvenanceItemView } from '../provenance/ProvenanceItemView';
import { useEpic } from '../state';
import { CompactDiff } from '../thread/CompactDiff';
import { CheckIcon, TriangleIcon } from './icons';
import { liveComponentsOf } from './scene';
import './task.css';

export interface SummaryPanelProps {
  doc: Y.Doc;
  taskId: string;
  /** The person viewing the board, or null when read-only (connecting). */
  me: v2.Actor | null;
  /** Called when a person clicks a decision or open question to jump to its thread. */
  onOpenThread?: (threadId: string) => void;
}

/** Engineering first: its approval is required. Product's is optional (brief §8). */
const SIDES: readonly v2.Side[] = ['engineering', 'product'];

const SIDE_LABEL: Record<v2.Side, string> = {
  product: 'Product',
  engineering: 'Engineering',
};

function formatClock(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
}

function addresseeLabel(to: v2.Addressee | null): string {
  if (!to) return 'anyone';
  if ('person' in to) return to.person;
  return to.side;
}

function linesToList(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Summary tab and approval area for a v2 task board (E2, brief §6 & §8):
 * - Goal / Decided / Open (blocking) / Done when / Size
 * - Edit summary by hand (checked with `v2.can('edit-summary', ...)`)
 * - Two approval slots: "Engineering" (required) and "Product" (optional), with reasons from `v2.can` & `v2.canApproveTask`
 * - Before/after diff from `v2.stillOkDiff` and one-click **Still OK** after an approval reset
 */
export function SummaryPanel({ doc, taskId, me, onOpenThread }: SummaryPanelProps) {
  const state = useEpic(doc);
  const summary = state.summaries[taskId] ?? null;
  const delivery = deliveryOf(state, taskId);
  const status = v2.taskStatus(state, taskId);
  const readyCheck = v2.canApproveTask(state, taskId);
  const staleList = v2.staleApprovals(state, taskId);
  const editCheck = canActor('edit-summary', me, { ...state, task: taskId });

  const liveCount = liveComponentsOf(state, taskId).length;
  const taskThreads = state.threads.filter((t) => t.task === taskId);
  const decisions = taskThreads.filter((t) => t.type === 'decision' && t.decision);
  const openQuestions = v2.openQuestions(state, taskId);

  const [editing, setEditing] = useState(false);
  const [shortDraft, setShortDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState('');
  const [decidedDraft, setDecidedDraft] = useState('');
  const [openDraft, setOpenDraft] = useState('');
  const [doneWhenDraft, setDoneWhenDraft] = useState('');
  const [sizeDraft, setSizeDraft] = useState<'' | 'S' | 'M' | 'L'>('');
  const [openAttachmentId, setOpenAttachmentId] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const taskAttachments = v2.attachmentsFor(state, taskId);
  const allAttachments = [...taskAttachments, ...v2.attachmentsFor(state, 'epic')];

  const handleChangeSummaryItemKind = (
    listKey: 'decided' | 'open' | 'doneWhen',
    index: number,
    kind: v2.ProvenanceKind | null,
  ) => {
    if (!me || !editCheck.ok || !summary) return;
    const nextList = summary[listKey].map((item, idx) =>
      idx === index ? v2.setProvenanceKind(item, kind) : item,
    );
    v2.setSummary(doc, {
      task: taskId,
      short: summary.short,
      goal: summary.goal,
      decided: listKey === 'decided' ? nextList : summary.decided,
      open: listKey === 'open' ? nextList : summary.open,
      doneWhen: listKey === 'doneWhen' ? nextList : summary.doneWhen,
      size: summary.size,
      delivery: summary.delivery,
      by: me.person,
      byAgent: false,
    });
  };

  const startEdit = () => {
    if (!editCheck.ok) return;
    setShortDraft(summary?.short ?? '');
    setGoalDraft(summary?.goal ?? '');
    setDecidedDraft((summary?.decided ?? []).join('\n'));
    setOpenDraft((summary?.open ?? []).join('\n'));
    setDoneWhenDraft((summary?.doneWhen ?? []).join('\n'));
    setSizeDraft(summary?.size ?? '');
    setEditing(true);
  };

  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!me || !editCheck.ok) return;
    v2.setSummary(doc, {
      task: taskId,
      short: shortDraft,
      goal: goalDraft.trim(),
      decided: linesToList(decidedDraft),
      open: linesToList(openDraft),
      doneWhen: linesToList(doneWhenDraft),
      size: sizeDraft || null,
      // The form does not edit delivery (agents keep it in summary.md); keep it as it is.
      delivery: summary?.delivery,
      by: me.person,
      byAgent: false,
    });
    setEditing(false);
  };

  const componentTitle = (id: string) => state.components.find((c) => c.id === id)?.title ?? id;

  const sideName = (side: v2.Side) => {
    const onSide = state.people.filter((p) => p.side === side);
    return onSide.length === 1 ? onSide[0]!.name : SIDE_LABEL[side];
  };

  return (
    <aside ref={panelRef} className="v2-summary-panel" data-testid="v2-summary-panel" data-task-id={taskId}>
      <div className="v2-summary-scroll">
        {delivery && !editing && <DeliveryBlock delivery={delivery} />}

        {summary && !editing && (
          <p className="v2-summary-byline" data-testid="summary-byline">
            <SummaryIcon />
            <span>
              {summary.byAgent === true
                ? `Draft by ${summary.by}'s agent`
                : summary.byAgent === false
                  ? `Edited by ${summary.by}`
                  : `Summary by ${summary.by}`}{' '}
              · from {liveCount} {liveCount === 1 ? 'component' : 'components'} and{' '}
              {decisions.length} {decisions.length === 1 ? 'decision' : 'decisions'}
            </span>
          </p>
        )}

        {editing ? (
          <form className="v2-summary-form" data-testid="summary-edit-form" onSubmit={saveEdit}>
            <label className="v2-field">
              <span className="v2-field-head">
                <span className="v2-k">Short summary · shown on the epic map</span>
                <span className="v2-count" data-testid="short-summary-count" aria-live="polite">
                  {shortDraft.length}/{v2.SHORT_SUMMARY_MAX}
                </span>
              </span>
              <input
                type="text"
                name="short"
                maxLength={v2.SHORT_SUMMARY_MAX}
                placeholder="One sentence: what this task delivers"
                value={shortDraft}
                onChange={(e) => setShortDraft(e.target.value.replace(/\s*\n\s*/g, ' '))}
              />
            </label>
            <label className="v2-field">
              <span className="v2-k">Goal</span>
              <textarea name="goal" rows={2} value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)} />
            </label>
            <label className="v2-field">
              <span className="v2-k">Decided · one per line</span>
              <textarea name="decided" rows={3} value={decidedDraft} onChange={(e) => setDecidedDraft(e.target.value)} />
            </label>
            <label className="v2-field">
              <span className="v2-k">Open · one per line</span>
              <textarea name="open" rows={2} value={openDraft} onChange={(e) => setOpenDraft(e.target.value)} />
            </label>
            <label className="v2-field">
              <span className="v2-k">Done when · one per line</span>
              <textarea name="doneWhen" rows={3} value={doneWhenDraft} onChange={(e) => setDoneWhenDraft(e.target.value)} />
            </label>
            <label className="v2-field">
              <span className="v2-k">Size</span>
              <select name="size" value={sizeDraft} onChange={(e) => setSizeDraft(e.target.value as '' | 'S' | 'M' | 'L')}>
                <option value="">Not sized</option>
                <option value="S">S</option>
                <option value="M">M</option>
                <option value="L">L</option>
              </select>
            </label>
            <div className="v2-form-actions">
              <button type="submit" className="v2-tb-btn v2-tb-sm v2-tb-pri">
                Save summary
              </button>
              <button type="button" className="v2-tb-btn v2-tb-sm" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : summary ? (
          <>
            {summary.short && (
              <section className="v2-summary-section" data-testid="summary-short">
                <h3 className="v2-k">Short summary</h3>
                <p className="v2-li">{summary.short}</p>
              </section>
            )}
            <section className="v2-summary-section">
              <h3 className="v2-k">Goal</h3>
              <p className="v2-li">{summary.goal || 'No goal written yet.'}</p>
            </section>

            <section className="v2-summary-section">
              <h3 className="v2-k">Decided</h3>
              {summary.decided.length === 0 && decisions.length === 0 ? (
                <p className="v2-li v2-muted">No decisions yet.</p>
              ) : (
                <ul className="v2-summary-list">
                  {summary.decided.map((item, i) => (
                    <li key={`d-${i}`}>
                      <ProvenanceItemView
                        raw={item}
                        attachments={allAttachments}
                        threads={taskThreads}
                        canEdit={editCheck.ok && !!me}
                        onOpenAttachment={(id) => setOpenAttachmentId(id)}
                        onOpenThread={onOpenThread}
                        onChangeKind={(kind) => handleChangeSummaryItemKind('decided', i, kind)}
                      />
                    </li>
                  ))}
                  {decisions.map((th) => (
                    <li key={th.id}>
                      {th.decision!.text}{' '}
                      <span className="v2-muted">
                        · {th.decision!.by},{' '}
                        {onOpenThread ? (
                          <button type="button" className="v2-link-btn" onClick={() => onOpenThread(th.id)}>
                            thread {th.number}
                          </button>
                        ) : (
                          `thread ${th.number}`
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {(openQuestions.length > 0 || summary.open.length > 0) && (
              <section className="v2-summary-section v2-open-box" data-testid="summary-open-box">
                <h3 className="v2-k v2-open-heading">Open · blocks approval</h3>
                <ul className="v2-summary-list v2-plain-list">
                  {openQuestions.map((th) => {
                    const first = state.messages.find((m) => m.thread === th.id);
                    const label = first?.text ?? th.anchor?.label ?? `Question ${th.number}`;
                    return (
                      <li key={th.id}>
                        {label}{' '}
                        <span className="v2-muted">
                          ·{' '}
                          {onOpenThread ? (
                            <button type="button" className="v2-link-btn" onClick={() => onOpenThread(th.id)}>
                              thread {th.number}
                            </button>
                          ) : (
                            `thread ${th.number}`
                          )}
                          , for {addresseeLabel(th.to)}
                        </span>
                      </li>
                    );
                  })}
                  {openQuestions.length === 0 &&
                    summary.open.map((text, i) => (
                      <li key={`o-${i}`}>
                        <ProvenanceItemView
                          raw={text}
                          attachments={allAttachments}
                          threads={taskThreads}
                          canEdit={editCheck.ok && !!me}
                          onOpenAttachment={(id) => setOpenAttachmentId(id)}
                          onOpenThread={onOpenThread}
                          onChangeKind={(kind) => handleChangeSummaryItemKind('open', i, kind)}
                        />
                      </li>
                    ))}
                </ul>
              </section>
            )}

            <section className="v2-summary-section">
              <h3 className="v2-k">Done when</h3>
              {summary.doneWhen.length === 0 ? (
                <p className="v2-li v2-muted">No criteria listed yet.</p>
              ) : (
                <ul className="v2-summary-list">
                  {summary.doneWhen.map((item, i) => (
                    <li key={`w-${i}`}>
                      <ProvenanceItemView
                        raw={item}
                        attachments={allAttachments}
                        threads={taskThreads}
                        canEdit={editCheck.ok && !!me}
                        onOpenAttachment={(id) => setOpenAttachmentId(id)}
                        onOpenThread={onOpenThread}
                        onChangeKind={(kind) => handleChangeSummaryItemKind('doneWhen', i, kind)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="v2-summary-section">
              <h3 className="v2-k">Size</h3>
              <p className="v2-li">{summary.size ?? 'Not sized'}</p>
            </section>
          </>
        ) : (
          <p className="v2-li v2-muted">No summary yet. Ask an agent to draft one, or write it here.</p>
        )}

        {!editing && (
          <button
            type="button"
            className="v2-tb-btn v2-tb-sm v2-edit-summary"
            data-action="edit-summary"
            disabled={!editCheck.ok}
            title={editCheck.ok ? 'Edit the task summary' : editCheck.why}
            onClick={startEdit}
          >
            {summary ? 'Edit summary' : 'Write summary'}
          </button>
        )}

        <AttachmentSection
          doc={doc}
          state={state}
          target={taskId}
          actor={me}
          dropTargetRef={panelRef}
          openId={openAttachmentId}
          onOpenChange={setOpenAttachmentId}
        />
      </div>

      <section className="v2-approve-area" data-testid="v2-approve-area" data-status={status.status}>
        <h3 className="v2-k">Approve · 1 engineer</h3>

        {SIDES.map((side) => {
          const valid = status.approvals[side];
          const stale = !valid ? staleList.find((a) => a.side === side) ?? null : null;
          const perm = canActor('approve', me, { ...state, side, task: taskId });
          const canClick = perm.ok && readyCheck.ok;
          const disabledReason = !perm.ok ? perm.why : !readyCheck.ok ? readyCheck.why : null;
          const slotState = valid ? 'approved' : stale ? 'stale' : 'waiting';
          const diffs = stale ? v2.stillOkDiff(state, stale) : [];
          const summaryDiffs = stale ? v2.stillOkSummaryDiff(state, stale) : [];
          const summaryChanged = stale !== null && summary !== null && stale.summaryHash !== summary.hash;
          const action = stale ? 'still-ok' : 'approve';
          const verb = stale ? 'Still OK' : 'Approve';
          // The readiness reason is short ("Next: answer 1 question") and goes on the button, as in the design.
          // A permission reason is a sentence and goes under it.
          const reasonOnButton = !perm.ok ? null : disabledReason;
          const reasonId = `slot-reason-${taskId}-${side}`;

          return (
            <div
              key={side}
              className={`v2-tb-slot v2-slot-${slotState}`}
              data-approval-slot={side}
              data-slot-state={slotState}
              data-required={v2.approvalRequired(side) ? 'true' : 'false'}
            >
              <span className="v2-slot-need" data-testid={`slot-need-${side}`}>
                {SIDE_LABEL[side]} · {v2.approvalRequired(side) ? 'required' : 'optional'}
              </span>
              {valid ? (
                <div className="v2-approved-bar">
                  <CheckIcon size={11} />
                  <span>
                    {valid.person} · {formatClock(valid.at)}
                  </span>
                  <span className="v2-sr-only"> ({SIDE_LABEL[side]})</span>
                </div>
              ) : (
                <>
                  {stale && (
                    <div className="v2-stale-box">
                      <div className="v2-stale-banner">
                        <TriangleIcon size={12} />
                        <span>Changed since {stale.person} approved</span>
                      </div>
                      {summaryChanged && summaryDiffs && summaryDiffs.length > 0 ? (
                        summaryDiffs.map((f) => (
                          <div
                            key={f.field}
                            className="v2-still-ok-diff"
                            data-testid="still-ok-summary-diff"
                            data-summary-field={f.field}
                          >
                            <div className="v2-stale-title">Summary · {f.label}</div>
                            <CompactDiff before={f.before} after={f.after} />
                          </div>
                        ))
                      ) : summaryChanged ? (
                        <p className="v2-stale-note">The summary changed.</p>
                      ) : null}
                      {diffs.map((d) => (
                        <div key={d.component} className="v2-still-ok-diff" data-testid="still-ok-diff" data-component-id={d.component}>
                          <div className="v2-stale-title">{componentTitle(d.component)}</div>
                          {d.after === '' && d.before !== '' ? (
                            <p className="v2-stale-note">Removed.</p>
                          ) : (
                            <CompactDiff before={d.before} after={d.after} />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {canClick ? (
                    <button
                      type="button"
                      className="v2-tb-btn v2-tb-pri v2-slot-btn"
                      data-action={action}
                      title={stale ? 'Approve again with these changes' : `Approve for ${SIDE_LABEL[side].toLowerCase()}`}
                      onClick={() => {
                        if (!me) return;
                        v2.approve(doc, { task: taskId, side, person: me.person });
                      }}
                    >
                      <span className="v2-slot-side">{SIDE_LABEL[side]}</span>
                      <span>· {verb}</span>
                    </button>
                  ) : (
                    <span
                      className="v2-disabled-tip v2-slot-tip"
                      tabIndex={0}
                      data-tooltip={disabledReason ?? undefined}
                      aria-describedby={disabledReason ? reasonId : undefined}
                    >
                      <button
                        type="button"
                        className="v2-tb-btn v2-slot-btn"
                        data-action={action}
                        disabled
                        title={disabledReason ?? undefined}
                        aria-describedby={disabledReason ? reasonId : undefined}
                      >
                        <span>{sideName(side)}</span>
                        <span aria-hidden={reasonOnButton ? true : undefined}>· {reasonOnButton ?? verb}</span>
                        {sideName(side) !== SIDE_LABEL[side] && <span className="v2-sr-only"> ({SIDE_LABEL[side]})</span>}
                      </button>
                    </span>
                  )}
                </>
              )}

              {!valid && disabledReason && (
                <p
                  id={reasonId}
                  className={`v2-slot-reason${reasonOnButton ? ' v2-sr-only' : ''}`}
                  data-testid={`slot-reason-${side}`}
                >
                  {disabledReason}
                </p>
              )}
            </div>
          );
        })}

        <p className="v2-approve-note">If the summary or a component changes, approvals reset.</p>
      </section>
    </aside>
  );
}

/** The task's delivery (summary.md `## Delivery`): status, milestone, Linear, PRs, environments, next step. */
function DeliveryBlock({ delivery }: { delivery: Delivery }) {
  const tone = delivery.status?.tone ?? 'other';
  const envs = [
    { letter: 'S', name: 'Staging', env: delivery.staging },
    { letter: 'P', name: 'Production', env: delivery.production },
  ];
  return (
    <section className={`dl-block tone-${tone}`} data-testid="summary-delivery" aria-label="Delivery">
      <div className="dl-block-head">
        <h3 className="v2-k">Delivery</h3>
        {delivery.status && <DeliveryPill status={delivery.status} />}
        {delivery.milestone && (
          <span className="dl-milestone" data-testid="summary-delivery-milestone">
            {delivery.milestone.text}
          </span>
        )}
      </div>

      {delivery.linear.length > 0 && (
        <div className="dl-row">
          <span className="v2-k">Linear</span>
          <span className="dl-row-value">
            {delivery.linear.map((l, i) => (
              <ExternalLink key={i} href={l.url} title={l.url ?? undefined}>
                {l.label}
              </ExternalLink>
            ))}
          </span>
        </div>
      )}

      {delivery.prs.length > 0 && (
        <div className="dl-row">
          <span className="v2-k">PRs</span>
          <ul className="dl-pr-list" data-testid="summary-delivery-prs">
            {delivery.prs.map((pr, i) => (
              <li key={i}>
                <ExternalLink href={pr.url} title={pr.raw}>
                  {pr.number !== null ? `#${pr.number}` : pr.label}
                </ExternalLink>
                {prStateText(pr) && <span className={`dl-pr-state pr-${pr.state ?? 'other'}`}>{prStateText(pr)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(delivery.staging || delivery.production) && (
        <table className="dl-env-table" data-testid="summary-delivery-envs">
          <tbody>
            {envs.map(({ letter, name, env }) => (
              <tr key={letter}>
                <th scope="row">
                  <EnvDot letter={letter} name={name} env={env} />
                  {name}
                </th>
                <td title={envToneLabel(env) ?? undefined}>{env?.text ? <InlineText text={env.text} /> : <span className="v2-muted">not set</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {delivery.next && (
        <p className="dl-next" data-testid="summary-delivery-next">
          <b>Next</b>
          <InlineText text={delivery.next} />
        </p>
      )}

      {delivery.extra.map((row, i) => (
        <div key={i} className="dl-row" data-testid="summary-delivery-extra">
          {row.label && <span className="v2-k">{row.label}</span>}
          <span className="dl-row-value">
            <InlineText text={row.value} />
          </span>
        </div>
      ))}
    </section>
  );
}

function SummaryIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="2.5" y="5" width="11" height="8" rx="2" />
      <path d="M8 2v3" />
    </svg>
  );
}
