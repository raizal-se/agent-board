import { v2 } from '@agent-board/model';
import { useMemo, type ReactNode } from 'react';
import { formatTime } from './formatTime';
import { BotIcon, BriefIcon, CheckIcon, LinkIcon, QuestionIcon, TriangleIcon } from './icons';

interface ActivityLine {
  id: string;
  text: string;
  at?: number;
  byAgent: boolean;
}

function buildLiveActivity(state: v2.EpicState, me: v2.Viewer | null): ActivityLine[] {
  const taskById = new Map(state.tasks.map((t) => [t.id, t]));
  const compById = new Map(state.components.map((c) => [c.id, c]));
  const leaseLines: ActivityLine[] = [];

  for (const lease of Object.values(state.leases)) {
    const comp = compById.get(lease.component);
    const task = comp ? taskById.get(comp.task) : undefined;
    const target = task?.title ?? comp?.title ?? 'a task';
    leaseLines.push({
      id: `lease-${lease.component}`,
      text: `${lease.person}'s agent is changing ${target}`,
      at: lease.at,
      byAgent: true,
    });
  }
  leaseLines.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));

  // Recent events: use v2.catchUp when viewer is known, otherwise valid approvals + versions.
  const recent: ActivityLine[] = [];
  if (me) {
    const cu = v2.catchUp(state, me, 0);
    for (const group of cu.changes) {
      for (let i = group.lines.length - 1; i >= 0; i--) {
        const line = group.lines[i]!;
        recent.push({
          id: `cu-${group.task}-${i}`,
          text: line,
          byAgent: line.includes("'s agent"),
        });
      }
    }
  } else {
    for (const v of Object.values(state.versions)) {
      const comp = compById.get(v.component);
      const actor = v.byAgent ? `${v.by}'s agent` : v.by;
      const action = v.undoOf ? 'undid a change on' : v.gone ? 'removed' : 'updated';
      recent.push({
        id: `ver-${v.id}`,
        text: `${actor} ${action} ${comp?.title ?? 'a component'}`,
        at: v.at,
        byAgent: v.byAgent,
      });
    }
    for (const a of state.approvals) {
      if (!v2.approvalValid(state, a)) continue;
      const task = taskById.get(a.task);
      recent.push({
        id: `app-${a.task}-${a.side}`,
        text: `${a.person} approved ${task?.title ?? 'a task'}`,
        at: a.at,
        byAgent: false,
      });
    }
    recent.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  }

  return [...leaseLines, ...recent].slice(0, 6);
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
    const segments: { id: string; status: v2.TaskStatus }[] = [];

    for (const task of state.tasks) {
      const info = v2.taskStatus(state, task.id);
      segments.push({ id: task.id, status: info.status });
      if (info.status === 'approved') approved++;
      else if (info.status === 'in-review') inReview++;
      else drafting++;
      if (info.waitingOn.length > 0 && info.status !== 'approved') waiting++;
    }

    const openQuestionCount = v2.openQuestions(state).length;

    return { total: state.tasks.length, approved, inReview, drafting, waiting, openQuestionCount, segments };
  }, [state]);

  const needs = useMemo(() => (me ? v2.needsYou(state, me) : []), [state, me]);
  const activity = useMemo(() => buildLiveActivity(state, me), [state, me]);

  return (
    <aside className="v2-dashboard" aria-label="Epic dashboard" data-testid="epic-dashboard">
      <section className="v2-panel-section" aria-label="Epic brief">
        <div className="v2-section-head">
          <h2 className="v2-section-title">Brief</h2>
          <button type="button" className="v2-btn v2-btn-sm" data-testid="open-brief-button" onClick={onOpenBrief}>
            <BriefIcon size={13} />
            <span>Open brief</span>
          </button>
        </div>
        <div className="v2-brief-card">
          <p className="v2-brief-goal" data-testid="brief-goal-preview">
            {state.epic?.goal || 'No goal written yet.'}
          </p>
          {state.epic?.limits && <p className="v2-brief-limits">Limits: {state.epic.limits}</p>}
        </div>
      </section>

      <section className="v2-panel-section" aria-label="Progress">
        <div className="v2-progress-label" data-testid="progress-label">
          {stats.approved} of {stats.total} tasks approved
        </div>
        <div className="v2-progress-bar" role="img" aria-label={`${stats.approved} of ${stats.total} tasks approved`}>
          {stats.segments.map((seg) => (
            <span key={seg.id} className={`v2-progress-seg is-${seg.status}`} />
          ))}
        </div>

        <div className="v2-stats-grid" data-testid="stats-grid">
          <div className="v2-stat-card" data-testid="stat-in-review">
            <span className="v2-stat-value">{stats.inReview}</span>
            <span className="v2-stat-label">In review</span>
          </div>
          <div className="v2-stat-card" data-testid="stat-drafting">
            <span className="v2-stat-value">{stats.drafting}</span>
            <span className="v2-stat-label">Drafting</span>
          </div>
          <div className="v2-stat-card" data-testid="stat-waiting">
            <span className="v2-stat-value">{stats.waiting}</span>
            <span className="v2-stat-label">Waiting on another task</span>
          </div>
          <div className={`v2-stat-card${stats.openQuestionCount > 0 ? ' is-danger' : ''}`} data-testid="stat-open-questions">
            <span className="v2-stat-value">{stats.openQuestionCount}</span>
            <span className="v2-stat-label">Open questions</span>
          </div>
        </div>
      </section>

      <section className="v2-panel-section" aria-label="Needs you" data-testid="needs-you-section">
        <h2 className="v2-section-title">Needs you</h2>
        {needs.length === 0 ? (
          <p className="v2-muted">Nothing waiting on you right now.</p>
        ) : (
          <ul className="v2-needs-list">
            {needs.map((item, idx) => {
              const key = `${item.kind}-${item.task ?? ''}-${item.thread ?? ''}-${item.link ?? ''}-${item.version ?? idx}`;
              const custom = renderNeedItem?.(item);
              if (custom) {
                return (
                  <li key={key} data-testid="need-item">
                    {custom}
                  </li>
                );
              }
              const cls =
                item.kind === 'answer'
                  ? 'is-question'
                  : item.kind === 'changed-by'
                    ? 'is-changed'
                    : item.kind === 'approve'
                      ? 'is-approve'
                      : '';
              return (
                <li key={key} className={`v2-need-item ${cls}`} data-testid="need-item">
                  <span className="v2-need-text">
                    <span className={`v2-need-icon ${cls}`}>
                      {item.kind === 'answer' && <QuestionIcon size={14} />}
                      {item.kind === 'changed-by' && <TriangleIcon size={14} />}
                      {item.kind === 'approve' && <CheckIcon size={14} />}
                      {item.kind === 'confirm-link' && <LinkIcon size={14} />}
                    </span>
                    <span>{item.label}</span>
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

      <section className="v2-panel-section" aria-label="Live activity" data-testid="live-activity">
        <h2 className="v2-section-title">Live activity</h2>
        {activity.length === 0 ? (
          <p className="v2-muted">No recent activity yet.</p>
        ) : (
          <ul className="v2-activity-list">
            {activity.map((line) => (
              <li key={line.id} className="v2-activity-item">
                {line.byAgent && <BotIcon size={13} />}
                <span>{line.text}</span>
                {line.at !== undefined && <time className="v2-activity-time">{formatTime(line.at)}</time>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
