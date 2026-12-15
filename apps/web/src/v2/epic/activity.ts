import { v2 } from '@agent-board/model';

/** A piece of an activity line; `strong` parts (people, agents, tasks) are shown bold. */
export interface ActivityPart {
  text: string;
  strong?: boolean;
}

export interface ActivityLine {
  id: string;
  parts: ActivityPart[];
  at: number;
  /** An agent is changing something right now (a live edit lease). */
  live: boolean;
}

const who = (person: string, byAgent: boolean): ActivityPart => ({ text: byAgent ? `${person}'s agent` : person, strong: true });
const t = (text: string): ActivityPart => ({ text });
const b = (text: string): ActivityPart => ({ text, strong: true });

/** Plain text of a line, for tests and tooltips. */
export const activityText = (line: ActivityLine): string => line.parts.map((p) => p.text).join('');

/**
 * Live activity for the dashboard (brief section 5): agents changing a task right now first, then
 * the newest events (versions, questions, decisions, summaries, approvals), newest first.
 */
export function liveActivity(state: v2.EpicState, max = 6): ActivityLine[] {
  const taskById = new Map(state.tasks.map((x) => [x.id, x]));
  const compById = new Map(state.components.map((c) => [c.id, c]));
  const taskTitle = (id: string | undefined) => (id ? taskById.get(id)?.title : undefined) ?? 'a task';

  const live: ActivityLine[] = [];
  const seenLive = new Set<string>();
  for (const lease of Object.values(state.leases)) {
    const comp = compById.get(lease.component);
    const key = `${lease.person}|${comp?.task ?? lease.component}`;
    if (seenLive.has(key)) continue;
    seenLive.add(key);
    live.push({
      id: `lease-${lease.component}`,
      parts: [who(lease.person, true), t(' is changing '), b(comp ? taskTitle(comp.task) : 'a task')],
      at: lease.at,
      live: true,
    });
  }
  live.sort((x, y) => y.at - x.at);

  const recent: ActivityLine[] = [];
  for (const ver of Object.values(state.versions)) {
    const comp = compById.get(ver.component);
    if (!comp) continue;
    const action = ver.undoOf ? ' undid a change to ' : ver.gone ? ' removed ' : ver.prev === null ? ' added ' : ' updated ';
    recent.push({
      id: `ver-${ver.id}`,
      parts: [who(ver.by, ver.byAgent), t(action), t(comp.title), t(' in '), b(taskTitle(comp.task))],
      at: ver.at,
      live: false,
    });
  }
  for (const th of state.threads) {
    if (th.type === 'question') {
      recent.push({
        id: `q-${th.id}`,
        parts: [b(th.by), t(' asked a question in '), b(taskTitle(th.task))],
        at: th.at,
        live: false,
      });
    }
    if (th.decision) {
      recent.push({
        id: `d-${th.id}`,
        parts: [b(th.decision.by), t(` decided "${th.decision.text}" in `), b(taskTitle(th.task))],
        at: th.decision.at,
        live: false,
      });
    }
  }
  for (const s of Object.values(state.summaries)) {
    recent.push({
      id: `sum-${s.task}-${s.version}`,
      parts: [b(s.by), t(' updated the summary of '), b(taskTitle(s.task))],
      at: s.at,
      live: false,
    });
  }

  const approvalsByTask = new Map<string, v2.Approval[]>();
  for (const a of state.approvals) {
    if (!v2.approvalValid(state, a)) continue;
    const list = approvalsByTask.get(a.task) ?? [];
    list.push(a);
    approvalsByTask.set(a.task, list);
  }
  for (const [task, list] of approvalsByTask) {
    const sorted = [...list].sort((x, y) => x.at - y.at);
    const names = sorted.map((a) => a.person);
    const approved = v2.taskStatus(state, task).status === 'approved';
    recent.push({
      id: `app-${task}`,
      parts: approved
        ? [b(taskTitle(task)), t(` approved by ${names.join(' and ')}`)]
        : [b(names.join(' and ')), t(' approved '), b(taskTitle(task))],
      at: sorted[sorted.length - 1]!.at,
      live: false,
    });
  }
  recent.sort((x, y) => y.at - x.at || x.id.localeCompare(y.id));

  return [...live, ...recent].slice(0, max);
}
