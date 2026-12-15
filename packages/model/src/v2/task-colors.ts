import { shortHash } from '../hash';
import type { Task } from './types';

/**
 * Line colours for the task map (docs/v2-brief.md section 5, "Arrows"). Each one keeps at least
 * 4.4:1 contrast on the light map background, so a 1.6 px line and its arrowhead stay readable.
 * Red and the approved green are left out on purpose: they mean "open question" and "approved".
 */
export const TASK_COLORS = [
  '#2563EB', // blue
  '#C2410C', // orange
  '#7C3AED', // violet
  '#0E7490', // cyan
  '#BE185D', // pink
  '#4D7C0F', // olive
  '#A16207', // ochre
  '#4338CA', // indigo
  '#A21CAF', // magenta
  '#0F766E', // teal
  '#15803D', // green
  '#475569', // slate
] as const;

export type TaskColor = (typeof TASK_COLORS)[number];

const PALETTE = new Set<string>(TASK_COLORS);

/** True for a colour from `TASK_COLORS` (case-insensitive). */
export function isTaskColor(color: unknown): color is string {
  return typeof color === 'string' && PALETTE.has(color.toUpperCase());
}

/** The same colour for the same id on every copy, used until a colour is saved. */
export function fallbackTaskColor(id: string): string {
  return TASK_COLORS[Number.parseInt(shortHash(id), 16) % TASK_COLORS.length]!;
}

/** The task's saved line colour, or its fallback while none is saved. */
export function taskColorOf(task: Pick<Task, 'id' | 'color'>): string {
  return isTaskColor(task.color) ? task.color.toUpperCase() : fallbackTaskColor(task.id);
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Rough perceptual distance between two colours ("redmean" weighted RGB). */
function distance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/**
 * A random colour for a new task. Prefers colours no other task uses yet and, among those, the
 * ones furthest from the colours already used, so neighbouring line groups look different. When
 * every colour is taken, picks among the least used ones.
 */
export function pickTaskColor(used: readonly string[], random: () => number = Math.random): string {
  const counts = new Map<string, number>(TASK_COLORS.map((c) => [c, 0]));
  for (const c of used) {
    const key = c.toUpperCase();
    if (counts.has(key)) counts.set(key, counts.get(key)! + 1);
  }
  const least = Math.min(...counts.values());
  let pool: string[] = TASK_COLORS.filter((c) => counts.get(c) === least);
  const taken = TASK_COLORS.filter((c) => counts.get(c)! > 0);
  if (taken.length > 0 && least === 0) {
    const far = new Map(pool.map((c) => [c, Math.min(...taken.map((t) => distance(c, t)))]));
    const best = Math.max(...far.values());
    pool = pool.filter((c) => far.get(c)! >= best * 0.7);
  }
  const i = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[i]!;
}
