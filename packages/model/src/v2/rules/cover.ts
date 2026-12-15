import type { Component, ComponentType, EpicState } from '../types';

/**
 * Task card cover selection (docs/v2-brief.md section 5, decision 11).
 * Uses `task.cover` if set and still live (not gone); otherwise the first page, then diagram,
 * then markdown by creation time (`at`).
 */

const TYPE_RANK: Record<ComponentType, number> = {
  page: 0,
  diagram: 1,
  markdown: 2,
};

function isLive(s: EpicState, c: Component): boolean {
  const head = s.versions[c.head];
  return !!head && !head.gone;
}

/** Component id to use as the preview cover of `task`, or null if no live components exist. */
export function coverOf(s: EpicState, task: string): string | null {
  const t = s.tasks.find((x) => x.id === task);
  if (t?.cover) {
    const chosen = s.components.find((c) => c.id === t.cover && c.task === task);
    if (chosen && isLive(s, chosen)) return chosen.id;
  }

  const live = s.components.filter((c) => c.task === task && isLive(s, c));
  if (live.length === 0) return null;

  live.sort((a, b) => TYPE_RANK[a.type] - TYPE_RANK[b.type] || a.at - b.at || a.id.localeCompare(b.id));
  return live[0]!.id;
}
