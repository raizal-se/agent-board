import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import type * as Y from 'yjs';
import { slugify, v2 as formatsV2 } from '@agent-board/formats';
import { v2 as modelV2 } from '@agent-board/model';
import { STATE_DIR } from '../store';
import { BRIEF_FILE, canonicalBriefMarkdown } from './v5';

/** Manifest of paths and content hashes last written by `mirrorEpic`. */
export const MIRROR_MANIFEST_FILE = 'mirror.json';

const SAFE_COMPONENT_FILE = /^[\w.-]+\.(md|html|mmd)$/;
const SAFE_TASK_DIR = /^\d{2,}-[a-z0-9-]+$/;
const RESERVED_COMPONENT_FILES = new Set(['summary.md', 'epic.md', 'brief.md', 'proposal.md', 'deprecated.md']);

/** Marker the mirror writes in a deprecated task's folder. Removed on restore. */
export const DEPRECATED_MARKER_FILE = 'DEPRECATED.md';

/** Folder at root holding epic brief attachments (`<root>/brief-attachments/<name>`). */
export const BRIEF_ATTACHMENTS_DIR = 'brief-attachments';
/** Subfolder inside each task folder holding summary attachments (`<root>/NN-slug/attachments/<name>`). */
export const TASK_ATTACHMENTS_DIR = 'attachments';

export type ParsedAttachmentPath =
  | { kind: 'brief'; name: string }
  | { kind: 'task'; taskDir: string; name: string };

/**
 * Parses a normalized relative path into a brief or task attachment path, or returns null.
 * Never matches component paths (`NN-slug/<file>`).
 */
export function parseAttachmentRelPath(relPath: string): ParsedAttachmentPath | null {
  const rel = relPath.replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '');
  const parts = rel.split('/');
  if (parts.length === 2 && parts[0] === BRIEF_ATTACHMENTS_DIR) {
    const name = parts[1]!;
    return modelV2.isSafeAttachmentName(name) ? { kind: 'brief', name } : null;
  }
  if (parts.length === 3 && isSafeTaskDirName(parts[0]!) && parts[1] === TASK_ATTACHMENTS_DIR) {
    const name = parts[2]!;
    return modelV2.isSafeAttachmentName(name) ? { kind: 'task', taskDir: parts[0]!, name } : null;
  }
  return null;
}

/** Text of a deprecated task's `DEPRECATED.md`: the reason and the replacement folders. */
export function formatDeprecatedMarker(state: modelV2.EpicState, task: modelV2.Task): string {
  const d = task.deprecated;
  const lines = [`# Deprecated: ${task.number} · ${task.title}`, '', 'This task is deprecated: hidden on the board and read-only.', 'Edits in this folder are not copied to the board.', ''];
  if (d?.reason) lines.push(`Reason: ${d.reason}`, '');
  const reps = modelV2.replacementsOf(state, task);
  if (reps.length) {
    lines.push('Replaced by:');
    for (const r of reps) lines.push(`- ${r.number} · ${r.title} (${taskDirName(r)}/)`);
    lines.push('');
  }
  return lines.join('\n');
}

/** Minimal filesystem interface for `mirrorEpic` so tests can spy or substitute it. */
export interface MirrorFs {
  existsSync(path: string): boolean;
  readFileSync(path: string, encoding: 'utf8'): string;
  writeFileSync(path: string, data: string, encoding: 'utf8'): void;
  readFileBuffer?(path: string): Buffer;
  writeFileBuffer?(path: string, data: Buffer): void;
  mkdirSync(path: string, opts: { recursive: true }): void;
  rmSync(path: string, opts: { force: true }): void;
}

export const nodeMirrorFs: MirrorFs = {
  existsSync,
  readFileSync: (path, encoding) => readFileSync(path, encoding),
  writeFileSync: (path, data, encoding) => writeFileSync(path, data, encoding),
  readFileBuffer: (path) => readFileSync(path),
  writeFileBuffer: (path, data) => writeFileSync(path, data),
  mkdirSync: (path, opts) => mkdirSync(path, opts),
  rmSync: (path, opts) => rmSync(path, opts),
};

export interface MirrorOptions {
  fs?: MirrorFs;
  log?: (line: string) => void;
}

export interface MirrorResult {
  /** Relative paths written or updated on disk. */
  written: string[];
  /** Relative paths deleted because their component head is gone or renamed away. */
  removed: string[];
  /** Unsafe, reserved, or duplicate component paths skipped by the mirror. */
  skipped: string[];
}

export interface MirrorManifest {
  files: Record<string, string>;
}

/** SHA-256 digest used to detect echo saves of text or bytes the mirror just wrote. */
export function mirrorDigest(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

/** Validates a bare component file name: no path separators, no `..`, not reserved. */
export function isSafeComponentFile(file: string): boolean {
  if (!SAFE_COMPONENT_FILE.test(file)) return false;
  if (file.startsWith('.') || file.includes('..')) return false;
  if (RESERVED_COMPONENT_FILES.has(file.toLowerCase())) return false;
  return true;
}

/** Validates a canonical task folder name (`NN-slug`). */
export function isSafeTaskDirName(dir: string): boolean {
  return SAFE_TASK_DIR.test(dir) && !dir.includes('..');
}

/** Resolves `relPath` inside `root`, returning null if it escapes `root`. */
export function resolveWithinRoot(root: string, relPath: string): string | null {
  if (!relPath || relPath.startsWith('/') || relPath.startsWith('\\')) return null;
  const absRoot = resolve(root);
  const abs = resolve(absRoot, ...relPath.split('/'));
  const prefix = absRoot.endsWith(sep) ? absRoot : `${absRoot}${sep}`;
  if (!abs.startsWith(prefix)) return null;
  return abs;
}

/** Canonical folder name for a task: `NN-task-slug` (e.g. `02-card-form-ui`). */
export function taskDirName(task: Pick<modelV2.Task, 'number' | 'title'>): string {
  const num = String(task.number).padStart(2, '0');
  const slug = slugify(task.title) || 'task';
  const dir = `${num}-${slug}`;
  return isSafeTaskDirName(dir) ? dir : `${num}-task`;
}

function manifestPath(root: string): string {
  return join(root, STATE_DIR, MIRROR_MANIFEST_FILE);
}

export function readMirrorManifest(root: string, fs: MirrorFs = nodeMirrorFs): MirrorManifest {
  const file = manifestPath(root);
  if (!fs.existsSync(file)) return { files: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as { files?: unknown };
    if (parsed && typeof parsed === 'object' && parsed.files && typeof parsed.files === 'object') {
      const files: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.files as Record<string, unknown>)) {
        if (typeof v === 'string') files[k] = v;
      }
      return { files };
    }
  } catch {
    // Ignore corrupt manifest and rebuild on next mirror
  }
  return { files: {} };
}

function writeMirrorManifest(root: string, manifest: MirrorManifest, fs: MirrorFs): void {
  const file = manifestPath(root);
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function writeIfChanged(fs: MirrorFs, abs: string, relPath: string, data: string | Buffer, written: string[]): void {
  if (typeof data === 'string') {
    if (fs.existsSync(abs)) {
      try {
        if (fs.readFileSync(abs, 'utf8') === data) return;
      } catch {
        // Fall through and rewrite if unreadable
      }
    }
    fs.mkdirSync(dirname(abs), { recursive: true });
    fs.writeFileSync(abs, data, 'utf8');
    written.push(relPath);
    return;
  }

  if (fs.existsSync(abs)) {
    try {
      const existing = fs.readFileBuffer ? fs.readFileBuffer(abs) : Buffer.from(fs.readFileSync(abs, 'utf8'), 'utf8');
      if (existing.equals(data)) return;
    } catch {
      // Fall through and rewrite if unreadable
    }
  }
  fs.mkdirSync(dirname(abs), { recursive: true });
  if (fs.writeFileBuffer) fs.writeFileBuffer(abs, data);
  else fs.writeFileSync(abs, data.toString('utf8'), 'utf8');
  written.push(relPath);
}

function resolveFsAndLog(fsOrOpts?: MirrorFs | MirrorOptions): { fs: MirrorFs; log: (line: string) => void } {
  if (!fsOrOpts) return { fs: nodeMirrorFs, log: () => {} };
  if ('existsSync' in fsOrOpts) return { fs: fsOrOpts, log: () => {} };
  return { fs: fsOrOpts.fs ?? nodeMirrorFs, log: fsOrOpts.log ?? (() => {}) };
}

/**
 * Mirrors a v2 epic document into `root`:
 * - `<root>/epic.md`
 * - `<root>/proposal.md` (when an epic chat proposal exists)
 * - `<root>/NN-task-slug/summary.md` (when a task has a summary)
 * - `<root>/NN-task-slug/DEPRECATED.md` (while a task is deprecated; the folder stays)
 * - `<root>/NN-task-slug/<component.file>` for every safe, unique, live component head
 * - deletes files previously mirrored that are no longer produced (remote renames/deletes)
 *   and files of `gone` component heads
 *
 * Writes only when file text differs, preventing watcher loops.
 */
export function mirrorEpic(
  doc: Y.Doc,
  root: string,
  fsOrOpts?: MirrorFs | MirrorOptions,
): MirrorResult {
  const { fs, log } = resolveFsAndLog(fsOrOpts);
  const state = modelV2.readEpic(doc);
  const written: string[] = [];
  const removed: string[] = [];
  const skipped: string[] = [];
  const produced = new Map<string, string | Buffer>();

  if (state.epic) {
    produced.set('epic.md', formatsV2.formatEpicFile(state.epic));
  }

  const briefMd = canonicalBriefMarkdown(state);
  if (briefMd !== null) {
    produced.set(BRIEF_FILE, briefMd);
  }

  const latestProposalMsg = [...state.messages]
    .reverse()
    .find((m) => m.thread === 'epic' && m.proposal !== null);
  if (latestProposalMsg?.proposal) {
    produced.set('proposal.md', formatsV2.formatProposal(latestProposalMsg.proposal));
  }

  const dirByTask = new Map<string, string>();
  for (const task of state.tasks) {
    const dir = taskDirName(task);
    if (!isSafeTaskDirName(dir)) {
      log(`mirror skipped unsafe task folder: ${dir}`);
      skipped.push(dir);
      continue;
    }
    const absDir = resolveWithinRoot(root, dir);
    if (!absDir) {
      log(`mirror skipped task folder outside root: ${dir}`);
      skipped.push(dir);
      continue;
    }
    dirByTask.set(task.id, dir);
    fs.mkdirSync(absDir, { recursive: true });

    if (task.deprecated) produced.set(`${dir}/${DEPRECATED_MARKER_FILE}`, formatDeprecatedMarker(state, task));

    const summary = state.summaries[task.id];
    if (summary) {
      produced.set(`${dir}/summary.md`, formatsV2.formatSummary(summary, task.title));
    }
  }

  // Deterministic winner for duplicate file names in the same task: earliest `at`, then `id`.
  const sortedComponents = [...state.components].sort(
    (a, b) => a.at - b.at || a.id.localeCompare(b.id),
  );
  const claimedInTask = new Map<string, Set<string>>();
  const gonePaths: string[] = [];

  for (const comp of sortedComponents) {
    const dir = dirByTask.get(comp.task);
    if (!dir) continue;

    if (!isSafeComponentFile(comp.file)) {
      log(`mirror skipped unsafe component file "${comp.file}" (${comp.id})`);
      skipped.push(comp.file);
      continue;
    }

    const rel = `${dir}/${comp.file}`;
    const abs = resolveWithinRoot(root, rel);
    if (!abs) {
      log(`mirror skipped path outside root "${rel}" (${comp.id})`);
      skipped.push(rel);
      continue;
    }

    const head = state.versions[comp.head];
    if (!head || head.gone) {
      gonePaths.push(rel);
      continue;
    }

    let seen = claimedInTask.get(comp.task);
    if (!seen) {
      seen = new Set<string>();
      claimedInTask.set(comp.task, seen);
    }
    const key = comp.file.toLowerCase();
    if (seen.has(key)) {
      log(`mirror skipped duplicate file "${rel}" (${comp.id})`);
      skipped.push(rel);
      continue;
    }
    seen.add(key);
    produced.set(rel, head.text);
  }

  // Mirror epic brief and task summary attachments without colliding with component files.
  const sortedAttachments = [...state.attachments].sort(
    (a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id),
  );
  const claimedAttachments = new Map<string, Set<string>>();
  for (const att of sortedAttachments) {
    if (!modelV2.isSafeAttachmentName(att.name)) {
      log(`mirror skipped unsafe attachment "${att.name}" (${att.id})`);
      skipped.push(att.name);
      continue;
    }
    let rel: string;
    if (att.target === 'epic') {
      rel = `${BRIEF_ATTACHMENTS_DIR}/${att.name}`;
    } else {
      const dir = dirByTask.get(att.target);
      if (!dir) continue;
      rel = `${dir}/${TASK_ATTACHMENTS_DIR}/${att.name}`;
    }
    const abs = resolveWithinRoot(root, rel);
    if (!abs) {
      log(`mirror skipped attachment outside root "${rel}" (${att.id})`);
      skipped.push(rel);
      continue;
    }
    let seenAtt = claimedAttachments.get(att.target);
    if (!seenAtt) {
      seenAtt = new Set<string>();
      claimedAttachments.set(att.target, seenAtt);
    }
    const key = att.name.toLowerCase();
    if (seenAtt.has(key)) {
      log(`mirror skipped duplicate attachment "${rel}" (${att.id})`);
      skipped.push(rel);
      continue;
    }
    seenAtt.add(key);
    const data: string | Buffer =
      att.encoding === 'base64' ? Buffer.from(att.content, 'base64') : att.content;
    produced.set(rel, data);
  }

  const prevManifest = readMirrorManifest(root, fs);
  const nextFiles: Record<string, string> = {};

  for (const [rel, data] of produced) {
    const abs = resolveWithinRoot(root, rel);
    if (!abs) {
      log(`mirror skipped path outside root "${rel}"`);
      skipped.push(rel);
      continue;
    }
    writeIfChanged(fs, abs, rel, data, written);
    nextFiles[rel] = mirrorDigest(data);
  }

  const toRemove = new Set<string>();
  for (const oldRel of Object.keys(prevManifest.files)) {
    if (!produced.has(oldRel)) toRemove.add(oldRel);
  }
  for (const goneRel of gonePaths) {
    if (!produced.has(goneRel)) toRemove.add(goneRel);
  }

  for (const rel of toRemove) {
    const abs = resolveWithinRoot(root, rel);
    if (!abs) continue;
    if (fs.existsSync(abs)) {
      fs.rmSync(abs, { force: true });
      removed.push(rel);
    }
  }

  writeMirrorManifest(root, { files: nextFiles }, fs);
  return { written, removed, skipped };
}
