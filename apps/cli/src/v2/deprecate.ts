import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { v2 as modelV2 } from '@agent-board/model';
import { autoSignV2, type DeviceKey } from '@agent-board/sync/peer';
import { loadDevice, loadNetwork } from '../network';
import { DOC_FILE, loadDoc, saveDoc, STATE_DIR } from '../store';
import { applyTaskIntent, enqueueInboxIntent, isBoardRunning, type DeprecateIntent, type RestoreIntent } from './inbox';
import { taskDirName } from './mirror';

export interface DeprecateInput {
  /** Task id, number (`6`, `#6`, `P6`), folder name (`06-card-form`) or exact title. */
  task: string;
  /** The person deprecating. */
  by: string;
  side: modelV2.PersonSide;
  reason?: string;
  /** Replacement task refs, same forms as `task`. */
  replacedBy?: string[];
  moveLinks?: boolean;
  at?: number;
}

export interface RestoreInput {
  task: string;
  by: string;
  side: modelV2.PersonSide;
  at?: number;
}

export interface TaskWriteOptions {
  device?: DeviceKey;
}

export interface DeprecateFolderResult {
  task: modelV2.Task;
  replacedBy: modelV2.Task[];
  /** The link move (empty unless `moveLinks` with replacements). */
  links: modelV2.LinkMovePlan;
  delivery: 'inbox' | 'direct';
}

export interface RestoreFolderResult {
  task: modelV2.Task;
  delivery: 'inbox' | 'direct';
}

/** Finds a task by id, number (`6`, `#6`, `P6`), folder name or exact title (case-insensitive). */
export function resolveTaskRef(state: modelV2.EpicState, ref: string): modelV2.Task {
  const r = ref.trim();
  const byId = state.tasks.find((t) => t.id === r);
  if (byId) return byId;
  const num = /^(?:#|p)?(\d+)$/i.exec(r);
  if (num) {
    const t = state.tasks.find((x) => x.number === Number(num[1]));
    if (t) return t;
  }
  const dir = r.replace(/\/+$/, '');
  const byDir = state.tasks.find((t) => taskDirName(t) === dir);
  if (byDir) return byDir;
  const byTitle = state.tasks.filter((t) => t.title.toLowerCase() === r.toLowerCase());
  if (byTitle.length === 1) return byTitle[0]!;
  throw new Error(`Task not found: ${ref}`);
}

function checkPermission(state: modelV2.EpicState, by: string, side: modelV2.PersonSide, task: string): void {
  // The side the board knows for this person wins over the local config.
  const known = state.people.find((p) => p.name === by);
  const actual = known?.side ?? side;
  const res = modelV2.can('deprecate-task', { person: by, side: actual, hasAgent: known ? known.agent : actual !== 'sales' }, { ...state, task });
  if (!res.ok) throw new Error(res.why);
}

/** Validates a deprecate request and builds the intent the board applies. */
export function buildDeprecateIntent(state: modelV2.EpicState, input: DeprecateInput): { intent: DeprecateIntent; task: modelV2.Task; replacedBy: modelV2.Task[]; links: modelV2.LinkMovePlan } {
  const task = resolveTaskRef(state, input.task);
  if (task.deprecated) throw new Error(`Task ${task.number} · ${task.title} is already deprecated.`);
  checkPermission(state, input.by, input.side, task.id);
  const replacedBy: modelV2.Task[] = [];
  for (const ref of input.replacedBy ?? []) {
    const r = resolveTaskRef(state, ref);
    if (r.id === task.id) throw new Error(`Task ${task.number} cannot replace itself.`);
    if (r.deprecated) throw new Error(`Task ${r.number} · ${r.title} is deprecated too. Pick a live task.`);
    if (!replacedBy.some((x) => x.id === r.id)) replacedBy.push(r);
  }
  if (input.moveLinks && replacedBy.length === 0) throw new Error('--move-links needs --replaced-by.');
  const ids = replacedBy.map((t) => t.id);
  const links = input.moveLinks ? modelV2.linkMovePlan(state, task.id, ids) : { remove: [], add: [], skipped: [] };
  const reason = input.reason?.trim();
  const intent: DeprecateIntent = {
    kind: 'deprecate',
    task: task.id,
    by: input.by,
    at: input.at ?? Date.now(),
    ...(reason ? { reason } : {}),
    ...(ids.length ? { replacedBy: ids } : {}),
    ...(input.moveLinks ? { moveLinks: true } : {}),
  };
  return { intent, task, replacedBy, links };
}

/** Validates a restore request and builds the intent the board applies. */
export function buildRestoreIntent(state: modelV2.EpicState, input: RestoreInput): { intent: RestoreIntent; task: modelV2.Task } {
  const task = resolveTaskRef(state, input.task);
  if (!task.deprecated) throw new Error(`Task ${task.number} · ${task.title} is not deprecated.`);
  checkPermission(state, input.by, input.side, task.id);
  return { intent: { kind: 'restore', task: task.id, by: input.by, at: input.at ?? Date.now() }, task };
}

/**
 * Writes an intent for `folder` like `reply` does: into the running board's inbox, or straight
 * into `board.ydoc` (signed when the folder is shared).
 */
function writeIntent<T>(
  folder: string,
  by: string,
  opts: TaskWriteOptions,
  build: (state: modelV2.EpicState) => T & { intent: DeprecateIntent | RestoreIntent },
): T & { delivery: 'inbox' | 'direct' } {
  const docFile = join(folder, STATE_DIR, DOC_FILE);
  if (!existsSync(docFile)) throw new Error(`No board found in ${folder} (${docFile}).`);
  const doc = loadDoc(docFile);
  try {
    if (modelV2.schemaOf(doc) !== modelV2.V2_SCHEMA) throw new Error('This board was made with agent-board 1. This command works on v2 boards only.');
    const built = build(modelV2.readEpic(doc));
    if (isBoardRunning(folder)) {
      enqueueInboxIntent(folder, built.intent);
      return { ...built, delivery: 'inbox' };
    }
    const device = loadNetwork(folder) ? (opts.device ?? loadDevice()) : undefined;
    const stopSign = device ? autoSignV2(doc, { device, name: by }) : undefined;
    try {
      applyTaskIntent(doc, built.intent);
      saveDoc(doc, docFile);
    } finally {
      stopSign?.();
    }
    return { ...built, delivery: 'direct' };
  } finally {
    doc.destroy();
  }
}

/** `agent-board deprecate`: hides a task and keeps it (docs/v2-brief.md "Deprecated tasks"). */
export function deprecateInFolder(folder: string, input: DeprecateInput, opts: TaskWriteOptions = {}): DeprecateFolderResult {
  const r = writeIntent(folder, input.by, opts, (state) => buildDeprecateIntent(state, input));
  return { task: r.task, replacedBy: r.replacedBy, links: r.links, delivery: r.delivery };
}

/** `agent-board restore`: shows a deprecated task again. */
export function restoreInFolder(folder: string, input: RestoreInput, opts: TaskWriteOptions = {}): RestoreFolderResult {
  const r = writeIntent(folder, input.by, opts, (state) => buildRestoreIntent(state, input));
  return { task: r.task, delivery: r.delivery };
}
