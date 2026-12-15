import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type * as Y from 'yjs';
import { slugify, v2 as formatsV2 } from '@agent-board/formats';
import { v2 as modelV2 } from '@agent-board/model';

/** Minimal filesystem interface for `mirrorEpic` so tests can spy or substitute it. */
export interface MirrorFs {
  existsSync(path: string): boolean;
  readFileSync(path: string, encoding: 'utf8'): string;
  writeFileSync(path: string, data: string, encoding: 'utf8'): void;
  mkdirSync(path: string, opts: { recursive: true }): void;
  rmSync(path: string, opts: { force: true }): void;
}

export const nodeMirrorFs: MirrorFs = {
  existsSync,
  readFileSync: (path, encoding) => readFileSync(path, encoding),
  writeFileSync: (path, data, encoding) => writeFileSync(path, data, encoding),
  mkdirSync: (path, opts) => mkdirSync(path, opts),
  rmSync: (path, opts) => rmSync(path, opts),
};

export interface MirrorResult {
  /** Relative paths written or updated on disk. */
  written: string[];
  /** Relative paths deleted because their component head is gone. */
  removed: string[];
}

/** Canonical folder name for a task: `NN-task-slug` (e.g. `02-card-form-ui`). */
export function taskDirName(task: Pick<modelV2.Task, 'number' | 'title'>): string {
  const num = String(task.number).padStart(2, '0');
  const slug = slugify(task.title) || 'task';
  return `${num}-${slug}`;
}

function writeIfChanged(fs: MirrorFs, root: string, relPath: string, text: string, written: string[]): void {
  const abs = join(root, relPath);
  if (fs.existsSync(abs)) {
    try {
      if (fs.readFileSync(abs, 'utf8') === text) return;
    } catch {
      // Fall through and rewrite if unreadable
    }
  }
  fs.mkdirSync(dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, 'utf8');
  written.push(relPath);
}

/**
 * Mirrors a v2 epic document into `root`:
 * - `<root>/epic.md`
 * - `<root>/NN-task-slug/summary.md` (when a task has a summary)
 * - `<root>/NN-task-slug/<component.file>` for every live component head
 * - deletes `<root>/NN-task-slug/<component.file>` when the component head is `gone`
 *
 * Writes only when file text differs, preventing watcher loops.
 */
export function mirrorEpic(doc: Y.Doc, root: string, fs: MirrorFs = nodeMirrorFs): MirrorResult {
  const state = modelV2.readEpic(doc);
  const written: string[] = [];
  const removed: string[] = [];

  if (state.epic) {
    writeIfChanged(fs, root, 'epic.md', formatsV2.formatEpicFile(state.epic), written);
  }

  const dirByTask = new Map<string, string>();
  for (const task of state.tasks) {
    const dir = taskDirName(task);
    dirByTask.set(task.id, dir);
    fs.mkdirSync(join(root, dir), { recursive: true });

    const summary = state.summaries[task.id];
    if (summary) {
      writeIfChanged(fs, root, `${dir}/summary.md`, formatsV2.formatSummary(summary, task.title), written);
    }
  }

  for (const comp of state.components) {
    const dir = dirByTask.get(comp.task);
    if (!dir) continue;
    const rel = `${dir}/${comp.file}`;
    const abs = join(root, rel);
    const head = state.versions[comp.head];
    if (!head || head.gone) {
      if (fs.existsSync(abs)) {
        fs.rmSync(abs, { force: true });
        removed.push(rel);
      }
      continue;
    }
    writeIfChanged(fs, root, rel, head.text, written);
  }

  return { written, removed };
}
