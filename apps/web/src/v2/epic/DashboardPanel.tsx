import { v2 } from '@agent-board/model';
import { Fragment, useMemo, type ReactNode } from 'react';
import { v2 as formatsV2 } from '@agent-board/formats';
import { deliveryOf, TONE_LABEL, type DeliveryTone } from '../delivery';
import { liveActivity } from './activity';
import { BriefText } from './BriefText';
import { formatAgo } from './formatTime';

type SegmentKind = 'approved' | 'in-review' | 'drafting' | 'waiting';

function segmentKind(info: v2.TaskStatusResult): SegmentKind {
  if (info.status === 'approved') return 'approved';
  if (info.waitingOn.length > 0) return 'waiting';
  return info.status;
}

type ToneCounts = Record<DeliveryTone | 'other', number>;

const emptyCounts = (): ToneCounts => ({ done: 0, deploy: 0, review: 0, progress: 0, todo: 0, blocked: 0, other: 0 });
const TONE_KEYS: readonly (DeliveryTone | 'other')[] = [...formatsV2.DELIVERY_TONES, 'other'];
const toneLabel = (k: DeliveryTone | 'other') => (k === 'other' ? 'Other' : TONE_LABEL[k]);

/**
 * Delivery counts for the dashboard: tasks with a `## Delivery` section, by status tone, and the
 * same per milestone (grouped by its short tag, in first-seen task order; no milestone last).
 */
export function deliveryStats(state: v2.EpicState) {
  const total = emptyCounts();
  let count = 0;
  const milestones = new Map<string, { short: string; text: string; counts: ToneCounts; count: number }>();
  for (const task of state.tasks) {
    const d = deliveryOf(state, task.id);
    if (!d) continue;
    const tone = d.status?.tone ?? 'other';
    total[tone]++;
    count++;
    const short = d.milestone?.short || '';
    let ms = milestones.get(short);
    if (!ms) {
      ms = { short, text: d.milestone?.text ?? 'No milestone', counts: emptyCounts(), count: 0 };
      milestones.set(short, ms);
    }
    ms.counts[tone]++;
    ms.count++;
  }
  const groups = [...milestones.values()].sort((a, b) => (a.short ? 0 : 1) - (b.short ? 0 : 1));
  return { total, count, milestones: groups };
}

function ToneBar({ counts, count, mini = false, label }: { counts: ToneCounts; count: number; mini?: boolean; label: string }) {
  return (
    <div className={`dl-bar${mini ? ' is-mini' : ''}`} role="img" aria-label={label}>
      {TONE_KEYS.filter((k) => counts[k] > 0).map((k) => (
        <span
          key={k}
          className={`dl-bar-seg tone-${k}`}
          style={{ width: `${(counts[k] / count) * 100}%` }}
          title={`${toneLabel(k)}: ${counts[k]}`}
          data-tone={k}
        />
      ))}
    </div>
  );
}

/** "Approve Card form UI" with the verb bold, as in the design. */
function NeedLabel({ item }: { item: v2.NeedItem }) {
  const label = item.label;
  let cut = label.indexOf(' ');
  if (item.kind === 'answer') {
    const at = label.lastIndexOf(' in ');
    if (at > 0) cut = at;
  } else if (item.kind === 'confirm-link') {
    const at = label.indexOf(':');
    if (at > 0) cut = at + 1;
  } else if (item.kind === 'changed-by') {
    const at = label.indexOf(' · ');
    if (at > 0) cut = at;
  }
  if (cut <= 0) return <>{label}</>;
  return (
    <>
      <b>{label.slice(0, cut)}</b>
      {label.slice(cut)}
    </>
  );
}

export function DashboardPanel({
  state,
  me,
  onOpenBrief,
  onGoNeed,
  renderNeedItem,
}: {
  state: v2.EpicState;
  me: v2.Viewer | null;
  onOpenBrief: () => void;
  onGoNeed: (need: v2.NeedItem) => void;
  renderNeedItem?: (need: v2.NeedItem) => ReactNode;
}) {
  const stats = useMemo(() => {
    let approved = 0;
    let inReview = 0;
    let drafting = 0;
    let waiting = 0;
    const segments: { id: string; kind: SegmentKind; title: string }[] = [];

    for (const task of state.tasks) {
      const info = v2.taskStatus(state, task.id);
      segments.push({ id: task.id, kind: segmentKind(info), title: `${task.number} · ${task.title}` });
      if (info.status === 'approved') approved++;
      else if (info.status === 'in-review') inReview++;
      else drafting++;
      if (info.waitingOn.length > 0 && info.status !== 'approved') waiting++;
    }

    const openQuestionCount = v2.openQuestions(state).length;

    return { total: state.tasks.length, approved, inReview, drafting, waiting, openQuestionCount, segments };
  }, [state]);

  const delivery = useMemo(() => deliveryStats(state), [state]);
  const plan = useMemo(() => v2.planStatus(state), [state]);
  const needs = useMemo(() => (me ? v2.needsYou(state, me) : []), [state, me]);
  const activity = useMemo(() => liveActivity(state), [state]);
  const now = Date.now();

  const goal = state.epic?.goal?.trim() ?? '';
  const limits = state.epic?.limits?.trim() ?? '';
  const headline = state.epic?.status?.trim() ?? '';
  const planStatusLabel =
    plan.status === 'agreed'
      ? 'Plan: agreed'
      : plan.status === 'in-review'
        ? 'Plan: in review'
        : 'Plan: drafting';
  const planSubLabel =
    plan.status === 'agreed'
      ? `${plan.approvals.product!.person} & ${plan.approvals.engineering!.person}`
      : plan.next;

  return (
    <aside className="ep-panel ep-dash" aria-label="Epic dashboard" data-testid="epic-dashboard">
      <section className="ep-dash-brief" aria-label="Epic brief">
        <div className="ep-row-between">
          <span className="ep-k">Epic · brief</span>
          <button type="button" className="v2-btn v2-btn-sm" data-testid="open-brief-button" onClick={onOpenBrief}>
            Open brief
          </button>
        </div>
        <b className="ep-dash-title">{state.epic?.title || 'Untitled epic'}</b>
        {headline && <BriefText text={headline} className="ep-dash-headline" testId="brief-status-preview" />}
        <div className="ep-dash-goal" data-testid="brief-goal-preview">
          <BriefText text={goal} fallback="No goal written yet." />
          {limits && <BriefText text={limits} className="ep-mu" testId="brief-limits-preview" />}
        </div>
      </section>

      <section
        className="ep-dash-plan"
        aria-label="Plan readiness"
        data-testid="dashboard-plan-status"
        data-plan-status={plan.status}
      >
        <div className="ep-row-between">
          <span className={`ep-plan-badge is-${plan.status}`}>{planStatusLabel}</span>
          <span className="ep-mu" data-testid="dashboard-plan-next">
            {planSubLabel}
          </span>
        </div>
      </section>

      <section className="ep-dash-progress" aria-label="Progress">
        <div className="ep-row-between ep-progress-head">
          <b data-testid="progress-label">
            {stats.approved} of {stats.total} tasks approved
          </b>
          <span className="ep-mu">updated live</span>
        </div>
        <div className="ep-progress" role="img" aria-label={`${stats.approved} of ${stats.total} tasks approved`}>
          {stats.segments.map((seg) => (
            <span key={seg.id} className={`ep-progress-seg is-${seg.kind}`} title={seg.title} />
          ))}
        </div>
      </section>

      <div className="ep-stats" data-testid="stats-grid">
        <div className="ep-stat" data-testid="stat-in-review">
          <b>{stats.inReview}</b>
          <span>In review</span>
        </div>
        <div className="ep-stat" data-testid="stat-drafting">
          <b>{stats.drafting}</b>
          <span>Drafting</span>
        </div>
        <div className="ep-stat" data-testid="stat-waiting">
          <b>{stats.waiting}</b>
          <span>Waiting on another task</span>
        </div>
        <div className={`ep-stat${stats.openQuestionCount > 0 ? ' is-danger' : ''}`} data-testid="stat-open-questions">
          <b>{stats.openQuestionCount}</b>
          <span>Open questions</span>
        </div>
      </div>

      {delivery.count > 0 && (
        <section className="ep-dash-section" aria-label="Delivery" data-testid="delivery-section">
          <div className="ep-row-between">
            <span className="ep-k">Delivery</span>
            <span className="ep-mu" data-testid="delivery-done-label">
              {delivery.total.done} of {delivery.count} done
            </span>
          </div>
          <ToneBar counts={delivery.total} count={delivery.count} label={`${delivery.total.done} of ${delivery.count} tasks done`} />
          <ul className="dl-legend" data-testid="delivery-legend">
            {TONE_KEYS.filter((k) => k !== 'other' || delivery.total.other > 0).map((k) => (
              <li key={k} className={`tone-${k}`} data-tone={k}>
                <i aria-hidden="true" />
                {toneLabel(k)} <b>{delivery.total[k]}</b>
              </li>
            ))}
          </ul>
          {delivery.milestones.some((m) => m.short) && (
            <ul className="dl-milestones" data-testid="delivery-milestones">
              {delivery.milestones.map((m) => (
                <li key={m.short || '-'} title={m.text} data-milestone={m.short || undefined}>
                  <span className="dl-ms-name">{m.short || 'None'}</span>
                  <ToneBar counts={m.counts} count={m.count} mini label={`${m.text}: ${m.counts.done} of ${m.count} done`} />
                  <span className="dl-ms-count">
                    {m.counts.done}/{m.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="ep-dash-section" aria-label="Needs you" data-testid="needs-you-section">
        <span className="ep-k">Needs you{me ? ` · ${me.person}` : ''}</span>
        {needs.length === 0 ? (
          <p className="ep-empty">Nothing waiting on you right now.</p>
        ) : (
          <ul className="ep-needs">
            {needs.map((item, idx) => {
              const key = `${item.kind}-${item.task ?? ''}-${item.thread ?? ''}-${item.link ?? ''}-${item.version ?? idx}`;
              const custom = renderNeedItem?.(item);
              if (custom) {
                return (
                  <li key={key} className="ep-need-custom" data-testid="need-item">
                    {custom}
                  </li>
                );
              }
              return (
                <li key={key} className={`ep-need is-${item.kind}`} data-testid="need-item">
                  <span className="ep-need-text">
                    <NeedLabel item={item} />
                  </span>
                  <button type="button" className="v2-btn v2-btn-sm" onClick={() => onGoNeed(item)}>
                    Go
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="ep-dash-section ep-dash-activity" aria-label="Live activity" data-testid="live-activity">
        <span className="ep-k">Live activity</span>
        {activity.length === 0 ? (
          <p className="ep-empty">No recent activity yet.</p>
        ) : (
          <ul className="ep-activity">
            {activity.map((line) => (
              <li key={line.id} className="ep-act">
                <time className="ep-act-time" dateTime={new Date(line.at).toISOString()}>
                  {line.live ? 'now' : formatAgo(line.at, now)}
                </time>
                <span>
                  {line.parts.map((p, i) => (
                    <Fragment key={i}>{p.strong ? <b>{p.text}</b> : p.text}</Fragment>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
