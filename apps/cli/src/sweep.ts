import type { Dirent, Stats } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * A backup for late native file events.
 *
 * On macOS, FSEvents can give a save to the CLI 0.5 to 3 s late when the machine is busy, while the
 * event loop of the CLI is idle (AGENT_BOARD_TRACE showed this). The sweep makes sure that a save
 * shows on the board in a short time, also when the native event comes late:
 * - Each tick, it reads the stat of each known file. A changed or deleted file goes to the watcher.
 * - It also reads the mtime of each known folder. When a folder changes, it reads the folder again
 *   to find new files and new subfolders.
 * - A changed file goes to the watcher only when two ticks in sequence see the same stat. Thus a
 *   file that is not fully written does not go to the watcher (as `awaitWriteFinish`).
 *
 * The native event comes later and does the same work again. This is safe: an upsert of the same
 * text changes nothing, and a second unlink does nothing.
 */
export interface SweepOptions {
  folder: string;
  intervalMs: number;
  /** Paths are relative to `folder`, with `/`. True for a file or folder that the board ignores. */
  ignored(relPath: string, isFile: boolean): boolean;
  /** The files that the watcher knows now. */
  known(): Iterable<string>;
  onFile(relPath: string): void;
  onGone(relPath: string): void;
}

/** A folder that the sweep did not stat yet. */
const UNKNOWN = -1;
const sigOf = (s: Stats) => `${s.mtimeMs}:${s.size}`;
const parentOf = (relPath: string) => {
  const i = relPath.lastIndexOf('/');
  return i < 0 ? '' : relPath.slice(0, i);
};

export function startSweep(opts: SweepOptions): () => void {
  const abs = (relPath: string) => (relPath ? join(opts.folder, ...relPath.split('/')) : opts.folder);
  /** The last stat that the sweep gave to the watcher (or saw first), per file. */
  const seen = new Map<string, string>();
  /** A new stat seen in one tick. It goes to the watcher if the next tick sees it again. */
  const pending = new Map<string, string>();
  const dirs = new Map<string, number>();
  let stopped = false;
  let busy = false;
  let started = false;

  const fileTick = async (path: string, isNew: boolean) => {
    let s: Stats;
    try {
      s = await stat(abs(path));
    } catch {
      seen.delete(path);
      pending.delete(path);
      if (!isNew) opts.onGone(path);
      return;
    }
    const sig = sigOf(s);
    const last = seen.get(path);
    if (last === undefined && !isNew) {
      seen.set(path, sig); // first look at a file that the watcher found
      return;
    }
    if (last === sig) {
      pending.delete(path);
      return;
    }
    if (pending.get(path) === sig) {
      pending.delete(path);
      seen.set(path, sig);
      opts.onFile(path);
    } else {
      pending.set(path, sig);
    }
  };

  /** New board files in `dir` and in its new subfolders. */
  const newFilesIn = async (dir: string, found: string[]) => {
    let entries: Dirent[];
    try {
      entries = await readdir(abs(dir), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const path = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (opts.ignored(path, false) || dirs.has(path)) continue;
        try {
          dirs.set(path, (await stat(abs(path))).mtimeMs);
        } catch {
          continue;
        }
        await newFilesIn(path, found);
      } else if (e.isFile() && !opts.ignored(path, true)) {
        found.push(path);
      }
    }
  };

  const tick = async () => {
    if (!started) {
      // Learn all folders (also the empty ones) and their mtimes, so that a new file in any folder shows.
      started = true;
      try {
        dirs.set('', (await stat(opts.folder)).mtimeMs);
      } catch {
        return;
      }
      await newFilesIn('', []);
    }
    const known = new Set(opts.known());
    for (const path of known) {
      for (let d = parentOf(path); !dirs.has(d); d = parentOf(d)) {
        dirs.set(d, UNKNOWN);
        if (d === '') break;
      }
    }
    if (!dirs.has('')) dirs.set('', UNKNOWN);

    const candidates = new Set<string>();
    for (const [dir, mtime] of [...dirs]) {
      let s: Stats;
      try {
        s = await stat(abs(dir));
      } catch {
        dirs.delete(dir);
        continue;
      }
      if (s.mtimeMs === mtime) continue;
      dirs.set(dir, s.mtimeMs);
      if (mtime === UNKNOWN) continue; // the watcher scanned this folder when it started
      const found: string[] = [];
      await newFilesIn(dir, found);
      for (const path of found) if (!known.has(path)) candidates.add(path);
    }
    // A file that the sweep saw new and that is not known yet stays a candidate until it is stable.
    for (const path of pending.keys()) if (!known.has(path)) candidates.add(path);

    for (const path of known) await fileTick(path, false);
    for (const path of candidates) await fileTick(path, true);
    for (const path of seen.keys()) if (!known.has(path) && !candidates.has(path)) seen.delete(path);
  };

  const timer = setInterval(() => {
    if (busy || stopped) return;
    busy = true;
    tick()
      .catch(() => {})
      .finally(() => {
        busy = false;
      });
  }, opts.intervalMs);
  timer.unref?.();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
