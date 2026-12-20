import type * as Y from 'yjs';
import { attachmentsMap } from './maps';
import type { Attachment, AttachmentEncoding, EpicState } from './types';
import { newId } from './writes';

/**
 * File attachments on the epic brief (`target === 'epic'`) and task summaries (`target === taskId`).
 * Stored in the board Yjs doc so every browser and CLI copy has them.
 *
 * Design choice: attaching, renaming, or removing a file does NOT reset task approvals, because
 * attachments are reference material (such as a tech spec), not the approved summary text or
 * board components.
 */

/** Maximum size per attached file: 1 MB. */
export const ATTACHMENT_MAX_BYTES = 1024 * 1024;

interface AttachmentTypeSpec {
  mime: string;
  encoding: AttachmentEncoding;
}

/** Supported extensions (lowercase, without leading dot) -> MIME type and storage encoding. */
export const ATTACHMENT_TYPES: Readonly<Record<string, AttachmentTypeSpec>> = {
  md: { mime: 'text/markdown', encoding: 'utf8' },
  txt: { mime: 'text/plain', encoding: 'utf8' },
  json: { mime: 'application/json', encoding: 'utf8' },
  yaml: { mime: 'text/yaml', encoding: 'utf8' },
  yml: { mime: 'text/yaml', encoding: 'utf8' },
  csv: { mime: 'text/csv', encoding: 'utf8' },
  html: { mime: 'text/html', encoding: 'utf8' },
  mmd: { mime: 'text/plain', encoding: 'utf8' },
  png: { mime: 'image/png', encoding: 'base64' },
  jpg: { mime: 'image/jpeg', encoding: 'base64' },
  jpeg: { mime: 'image/jpeg', encoding: 'base64' },
  gif: { mime: 'image/gif', encoding: 'base64' },
  webp: { mime: 'image/webp', encoding: 'base64' },
  svg: { mime: 'image/svg+xml', encoding: 'base64' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', encoding: 'base64' },
  pdf: { mime: 'application/pdf', encoding: 'base64' },
};

/** HTML `<input type="file" accept="...">` value for supported attachment types. */
export const ATTACHMENT_ACCEPT = Object.keys(ATTACHMENT_TYPES)
  .map((ext) => `.${ext}`)
  .join(',');

const MAX_NAME_LEN = 200;

/** Lowercase extension of a filename (without the dot), or null if none. */
export function attachmentExtension(name: string): string | null {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return null;
  return name.slice(dot + 1).toLowerCase();
}

/**
 * True when `name` is a safe bare filename with a supported extension:
 * no path separators, no `..`, not hidden (no leading `.`), no control characters.
 */
export function isSafeAttachmentName(name: string): boolean {
  if (!name || name.length > MAX_NAME_LEN) return false;
  if (name.startsWith('.') || name.includes('..')) return false;
  if (name.includes('/') || name.includes('\\') || /[\x00-\x1f\x7f]/.test(name)) return false;
  const ext = attachmentExtension(name);
  return ext !== null && Object.prototype.hasOwnProperty.call(ATTACHMENT_TYPES, ext);
}

/** MIME type for a supported attachment filename, or null. */
export function attachmentMimeOf(name: string): string | null {
  const ext = attachmentExtension(name);
  if (!ext) return null;
  return ATTACHMENT_TYPES[ext]?.mime ?? null;
}

/** Storage encoding (`utf8` for text files, `base64` for images and PDF) for a supported filename, or null. */
export function attachmentEncodingOf(name: string): AttachmentEncoding | null {
  const ext = attachmentExtension(name);
  if (!ext) return null;
  return ATTACHMENT_TYPES[ext]?.encoding ?? null;
}

/** Human-readable file size (e.g. "512 B", "4.2 KB", "1.0 MB"). */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type AttachmentValidation =
  | { ok: true; mime: string; encoding: AttachmentEncoding }
  | { ok: false; why: string };

/** Checks filename safety, supported file type, and the 1 MB size cap. */
export function validateAttachment(input: { name: string; size: number }): AttachmentValidation {
  const name = input.name.trim();
  if (!name || name.includes('/') || name.includes('\\') || name.startsWith('.') || name.includes('..') || name.length > MAX_NAME_LEN) {
    return { ok: false, why: 'Choose a file with a plain filename (no folder paths).' };
  }
  const ext = attachmentExtension(name);
  const spec = ext ? ATTACHMENT_TYPES[ext] : undefined;
  if (!spec) {
    return {
      ok: false,
      why: 'This file type is not supported. Attach markdown, text, JSON, YAML, CSV, HTML, Mermaid, images, PPTX, or PDF.',
    };
  }
  if (!Number.isFinite(input.size) || input.size < 0) {
    return { ok: false, why: 'File size could not be read.' };
  }
  if (input.size > ATTACHMENT_MAX_BYTES) {
    return {
      ok: false,
      why: `Files over ${formatFileSize(ATTACHMENT_MAX_BYTES)} cannot be attached. This file is ${formatFileSize(input.size)}.`,
    };
  }
  return { ok: true, mime: spec.mime, encoding: spec.encoding };
}

/** Attachments belonging to `'epic'` or a specific task id, oldest first. */
export function attachmentsFor(state: Pick<EpicState, 'attachments'>, target: string): Attachment[] {
  return state.attachments.filter((a) => a.target === target);
}

/** Adds an attachment to the epic brief (`target: 'epic'`) or a task summary (`target: taskId`). Returns its id. */
export function addAttachment(
  doc: Y.Doc,
  o: {
    target: string;
    name: string;
    mime?: string;
    size: number;
    encoding: AttachmentEncoding;
    content: string;
    addedBy: string;
    byAgent?: boolean;
    addedAt?: number;
    id?: string;
  },
): string {
  const id = o.id ?? newId('att');
  const mime = o.mime ?? attachmentMimeOf(o.name) ?? 'application/octet-stream';
  const record: Attachment = {
    id,
    target: o.target,
    name: o.name,
    mime,
    size: o.size,
    encoding: o.encoding,
    content: o.content,
    addedBy: o.addedBy,
    byAgent: o.byAgent ?? false,
    addedAt: o.addedAt ?? Date.now(),
  };
  attachmentsMap(doc).set(id, record);
  return id;
}

/** Updates an attachment's content and size (e.g. when overwritten in the CLI folder). Returns false if unknown. */
export function updateAttachmentContent(
  doc: Y.Doc,
  id: string,
  o: {
    content: string;
    size: number;
    encoding?: AttachmentEncoding;
    addedBy?: string;
    byAgent?: boolean;
    addedAt?: number;
  },
): boolean {
  const map = attachmentsMap(doc);
  const prev = map.get(id);
  if (!prev) return false;
  map.set(id, {
    ...prev,
    content: o.content,
    size: o.size,
    encoding: o.encoding ?? prev.encoding,
    addedBy: o.addedBy ?? prev.addedBy,
    byAgent: o.byAgent ?? prev.byAgent,
    addedAt: o.addedAt ?? prev.addedAt,
  });
  return true;
}

/** Renames an attachment, updating its MIME type from the new name unless `mime` is given. Returns false if unknown. */
export function renameAttachment(doc: Y.Doc, id: string, o: { name: string; mime?: string }): boolean {
  const map = attachmentsMap(doc);
  const prev = map.get(id);
  if (!prev) return false;
  const mime = o.mime ?? attachmentMimeOf(o.name) ?? prev.mime;
  map.set(id, { ...prev, name: o.name, mime });
  return true;
}

/** Removes an attachment from the board. Returns false if unknown. */
export function removeAttachment(doc: Y.Doc, id: string): boolean {
  const map = attachmentsMap(doc);
  if (!map.has(id)) return false;
  map.delete(id);
  return true;
}

/** Workshop drafts share the Epic's attachment mirror, outside the approved contract. */
export const BRIEF_REQUEST = 'Summarize Workshop sources into a draft brief.';

export function briefVersion(file: Attachment): number | null {
  if (file.target !== 'epic' || !file.byAgent || file.encoding !== 'utf8' || !file.content.trim()) return null;
  const match = /^workshop-brief-v([1-9]\d{0,7})\.md$/.exec(file.name);
  return match && Number.isSafeInteger(Number(match[1])) ? Number(match[1]) : null;
}

export function workshopBriefs(state: Pick<EpicState, 'attachments'>): Attachment[] {
  return state.attachments.filter(a => briefVersion(a) !== null)
    .sort((a, b) => briefVersion(b)! - briefVersion(a)!);
}

export function nextBriefName(state: Pick<EpicState, 'attachments'>): string {
  const latest = workshopBriefs(state)[0];
  let version = latest ? briefVersion(latest)! + 1 : 1;
  const names = new Set(attachmentsFor(state, 'epic').map(a => a.name));
  while (names.has(`workshop-brief-v${version}.md`)) version++;
  return `workshop-brief-v${version}.md`;
}
