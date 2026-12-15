import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { BOARD_MAPS, createBoardDoc, exportBoard, v2 } from '@agent-board/model';
import * as Y from 'yjs';

/** Where the CLI keeps the board for a watched folder. The watcher ignores this folder. */
export const STATE_DIR = '.agent-board';
export const DOC_FILE = 'board.ydoc';
/** The board as JSON for agents (docs/agents.md). Written by the CLI, read by agents. */
export const EXPORT_FILE = 'board.json';

/** Load the saved doc, or a new empty board. */
export function loadDoc(file: string): Y.Doc {
  const doc = createBoardDoc();
  let bytes: Uint8Array | undefined;
  try {
    bytes = readFileSync(file);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
  if (bytes && bytes.length > 0) Y.applyUpdate(doc, bytes);
  return doc;
}

/** Whether the board has nothing in it yet: no saved doc, or an empty one. */
export function isNewBoard(doc: Y.Doc): boolean {
  return [...BOARD_MAPS, ...v2.V2_MAPS].every((name) => doc.getMap(name).size === 0);
}

/**
 * Make a new board a v2 epic, titled with the folder's name. An existing board keeps what it is:
 * a v1 board still opens in the file board. Returns whether it made the epic.
 */
export function startEpicIfNew(doc: Y.Doc, title: string): boolean {
  if (!isNewBoard(doc)) return false;
  const epic = v2.createEpicDoc({ title, problem: '', goal: '', limits: '', customerVoice: null });
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(epic));
  epic.destroy();
  return true;
}

/** Write to a temp file, then rename: a crash or a reader never sees half a file. */
export function writeAtomic(file: string, data: string | Uint8Array): void {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}

export function saveDoc(doc: Y.Doc, file: string): void {
  writeAtomic(file, Y.encodeStateAsUpdate(doc));
}

/** Names of the people online now, on a shared board. */
export type OnlineNames = () => string[] | undefined;

export function writeExport(doc: Y.Doc, file: string, online?: OnlineNames): void {
  const names = online?.();
  writeAtomic(file, `${JSON.stringify(exportBoard(doc, names ? { online: names } : {}), null, 2)}\n`);
}

export interface AutoSave {
  /** Write now if anything changed. */
  flush(): void;
  close(): void;
}

/** Save the doc to disk shortly after each change. The CLI is the source of truth. */
export function autoSave(doc: Y.Doc, file: string, delayMs = 150): AutoSave {
  return afterChanges(doc, delayMs, () => saveDoc(doc, file));
}

/**
 * Write the JSON export about 300 ms after the last of a burst of changes (a long burst still
 * writes at least once a second), and once now, so it is there from the start.
 */
export function autoExport(doc: Y.Doc, file: string, delayMs = 300, online?: OnlineNames): AutoSave {
  writeExport(doc, file, online);
  return afterChanges(doc, delayMs, () => writeExport(doc, file, online), 1000);
}

/** Run `write` `delayMs` after the last change; with `maxWaitMs`, no later than that after the first. */
function afterChanges(doc: Y.Doc, delayMs: number, write: () => void, maxWaitMs?: number): AutoSave {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let first = 0;
  let dirty = false;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!dirty) return;
    dirty = false;
    write();
  };
  const onUpdate = () => {
    const now = Date.now();
    if (!dirty) first = now;
    dirty = true;
    if (maxWaitMs === undefined) {
      if (!timer) timer = setTimeout(flush, delayMs);
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(flush, Math.max(0, Math.min(delayMs, first + maxWaitMs - now)));
  };
  doc.on('update', onUpdate);
  return {
    flush,
    close: () => {
      doc.off('update', onUpdate);
      flush();
    },
  };
}
