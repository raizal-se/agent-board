import { readdirSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type * as Y from 'yjs';
import { watch } from 'chokidar';
import { startSweep } from '../sweep';
import { isIgnored } from '../watcher';
import { V2FileTracker, type V2Actor, type V2Seal } from './attribute';
import { clearBoardPid, watchInbox, writeBoardPid } from './inbox';
import { BRIEF_ATTACHMENTS_DIR, mirrorEpic, parseAttachmentRelPath, readMirrorManifest } from './mirror';
import { recordPutBack } from './wait-v2';

export interface WatchV2Options {
  poll?: boolean;
  renameWindowMs?: number;
  seal?: V2Seal;
  inboxPollMs?: number;
  log?: (line: string) => void;
}

export interface V2FolderWatcher {
  ready: Promise<void>;
  tracker: V2FileTracker;
  close(): Promise<void>;
}

function isV2File(relPath: string): boolean {
  return /\.(md|html|mmd)$/i.test(relPath) || parseAttachmentRelPath(relPath) !== null;
}

/**
 * Watches a v2 epic folder:
 * - Mirrors the Yjs doc into `folder` on start and on every doc update (remote or inbox).
 * - Feeds local saves and deletes into `V2FileTracker` and records put-backs for `wait` v2.
 * - Watches `.agent-board/inbox/` for Yjs updates written by `agent-board reply`.
 */
export function watchV2Folder(
  doc: Y.Doc,
  folder: string,
  me: V2Actor,
  opts: WatchV2Options = {},
): V2FolderWatcher {
  const log = opts.log ?? (() => {});
  const rel = (abs: string) => relative(folder, abs).split(sep).join('/');

  writeBoardPid(folder);
  mirrorEpic(doc, folder, { log });

  const tracker = new V2FileTracker(doc, folder, me, {
    renameWindowMs: opts.renameWindowMs,
    seal: opts.seal,
    onPutBack: (event) => {
      recordPutBack(folder, event);
      log(`put-back ${event.path}: ${event.why}`);
    },
  });

  // Mirror any doc change back to disk (writes only when content differs, updating mirror.json).
  let mirrorTimer: ReturnType<typeof setTimeout> | undefined;
  const onDocUpdate = () => {
    if (mirrorTimer) return;
    mirrorTimer = setTimeout(() => {
      mirrorTimer = undefined;
      mirrorEpic(doc, folder, { log });
    }, 30);
  };
  doc.on('update', onDocUpdate);

  const stopInbox = watchInbox(doc, folder, opts.inboxPollMs ?? 150, log);

  const queues = new Map<string, Promise<void>>();
  const enqueue = (path: string, job: () => Promise<void> | void) => {
    const next = (queues.get(path) ?? Promise.resolve())
      .then(job)
      .catch((err: Error) => log(`error ${path}: ${err.message}`));
    queues.set(path, next);
    void next.finally(() => {
      if (queues.get(path) === next) queues.delete(path);
    });
  };

  const w = watch(folder, {
    ignoreInitial: true,
    ignored: (p, stats) => {
      const r = rel(p);
      if (r === '' || r.startsWith('..')) return false;
      if (isIgnored(r)) return true;
      return stats?.isFile() ? !isV2File(r) : false;
    },
    awaitWriteFinish: { stabilityThreshold: 60, pollInterval: 20 },
    ...(opts.poll ? { usePolling: true, interval: 60, binaryInterval: 300 } : {}),
  });

  const onFile = (abs: string) => {
    const path = rel(abs);
    if (!isV2File(path)) return;
    const isAttachment = parseAttachmentRelPath(path) !== null;
    enqueue(path, async () => {
      if (isAttachment) {
        let buf: Buffer;
        try {
          buf = await readFile(abs);
        } catch {
          return;
        }
        const res = tracker.saveAttachment(path, buf);
        if (res.result !== 'ignored' && !res.unchanged) {
          log(`${res.result} ${path}`);
        }
        return;
      }
      let text: string;
      try {
        text = await readFile(abs, 'utf8');
      } catch {
        return;
      }
      const res = tracker.save(path, text);
      if (res.result !== 'ignored' && !res.unchanged) {
        log(`${res.result} ${path}`);
        for (const problem of res.problems ?? []) log(`  ${path}: ${problem}`);
      }
    });
  };

  const onGone = (abs: string) => {
    const path = rel(abs);
    if (!isV2File(path)) return;
    enqueue(path, () => {
      tracker.unlink(path);
      log(`deleted ${path}`);
    });
  };

  w.on('add', onFile);
  w.on('change', onFile);
  w.on('unlink', onGone);
  w.on('error', (err) => log(`watch error: ${(err as Error).message}`));

  let stopSweep = () => {};
  if (!opts.poll) {
    stopSweep = startSweep({
      folder,
      intervalMs: 100,
      ignored: (r, isFile) => isIgnored(r) || (isFile && !isV2File(r)),
      known: () => Object.keys(readMirrorManifest(folder).files),
      onFile: (r) => onFile(join(folder, ...r.split('/'))),
      onGone: (r) => onGone(join(folder, ...r.split('/'))),
    });
  }
  const ready = new Promise<void>((resolve) => {
    w.once('ready', () => {
      importExistingBriefAttachments();
      resolve();
    });
  });

  /**
   * The watcher ignores files already on disk at start, so a source dropped into
   * `brief-attachments/` before the board started would never reach the Epic.
   * Import those once; files the mirror wrote itself are echoes and are skipped.
   */
  function importExistingBriefAttachments() {
    const known = new Set(Object.keys(readMirrorManifest(folder).files));
    let names: string[];
    try {
      names = readdirSync(join(folder, BRIEF_ATTACHMENTS_DIR));
    } catch {
      return;
    }
    for (const name of names) {
      const relPath = `${BRIEF_ATTACHMENTS_DIR}/${name}`;
      if (known.has(relPath) || isIgnored(relPath) || !isV2File(relPath)) continue;
      const abs = join(folder, BRIEF_ATTACHMENTS_DIR, name);
      try {
        if (!statSync(abs).isFile()) continue;
      } catch {
        continue;
      }
      onFile(abs);
    }
  }

  return {
    ready,
    tracker,
    close: async () => {
      stopSweep();
      if (mirrorTimer) {
        clearTimeout(mirrorTimer);
        mirrorTimer = undefined;
      }
      doc.off('update', onDocUpdate);
      stopInbox();
      await w.close();
      await Promise.all([...queues.values()]);
      tracker.dispose();
      clearBoardPid(folder);
    },
  };
}
