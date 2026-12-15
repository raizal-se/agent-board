import type { EpicState } from '../types';

/**
 * Link validation for the v2 epic task map (docs/v2-brief.md section 8).
 * Loops are refused with plain words ("This would make a loop: 2 then 4 then 2.").
 */

/**
 * Returns a plain-English reason why adding `from` -> `to` is not allowed, or null if valid.
 * Checks both confirmed and proposed links for loops and duplicates.
 */
export function linkProblem(s: EpicState, from: string, to: string): string | null {
  const taskById = new Map(s.tasks.map((t) => [t.id, t]));
  const fromTask = taskById.get(from);
  const toTask = taskById.get(to);
  if (!fromTask || !toTask) return 'One of those tasks does not exist.';

  if (from === to) {
    return `This would make a loop: ${fromTask.number} then ${fromTask.number}.`;
  }

  if (s.links.some((l) => l.from === from && l.to === to)) {
    return 'That link is already on the map.';
  }

  // BFS from `to` looking for `from` along existing outgoing links
  const outgoing = new Map<string, string[]>();
  for (const l of s.links) {
    let list = outgoing.get(l.from);
    if (!list) {
      list = [];
      outgoing.set(l.from, list);
    }
    list.push(l.to);
  }

  const parent = new Map<string, string | null>([[to, null]]);
  const queue: string[] = [to];
  let head = 0;
  let found = false;

  while (head < queue.length) {
    const cur = queue[head++]!;
    for (const next of outgoing.get(cur) ?? []) {
      if (parent.has(next)) continue;
      parent.set(next, cur);
      if (next === from) {
        found = true;
        break;
      }
      queue.push(next);
    }
    if (found) break;
  }

  if (!found) return null;

  // Reconstruct directed cycle [to, ..., from] (which connects back to `to` via the proposed link)
  const cycleIds: string[] = [];
  let cur: string | null | undefined = from;
  while (cur) {
    cycleIds.push(cur);
    cur = parent.get(cur);
  }
  cycleIds.reverse(); // [to, ..., from]

  const nums = cycleIds.map((id) => taskById.get(id)?.number ?? 0);
  // Rotate so the cycle starts at the lowest task number
  let minIdx = 0;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i]! < nums[minIdx]!) minIdx = i;
  }
  const rotated = [...nums.slice(minIdx), ...nums.slice(0, minIdx), nums[minIdx]!];
  return `This would make a loop: ${rotated.join(' then ')}.`;
}
