import type { ProvenanceItem, ProvenanceKind } from './types';

/**
 * Minimal provenance tags for Plan Contract and summary list items (T1.2, U9):
 * Leading tag `[fact]`, `[req]`, `[decision]`, `[inference]` and optional trailing `(source: ...)`.
 */

export const PROVENANCE_KINDS: readonly ProvenanceKind[] = ['fact', 'requirement', 'decision', 'inference'] as const;

export const PROVENANCE_TAG: Record<ProvenanceKind, string> = {
  fact: 'fact',
  requirement: 'req',
  decision: 'decision',
  inference: 'inference',
};

export const PROVENANCE_LABEL: Record<ProvenanceKind, string> = {
  fact: 'Fact',
  requirement: 'Requirement',
  decision: 'Decision',
  inference: 'Inference',
};

/** Provenance kinds that only a person (never an agent file save) may assign. */
export const HUMAN_ONLY_PROVENANCE: ReadonlySet<ProvenanceKind> = new Set<ProvenanceKind>(['fact', 'decision']);

const LEADING_TAG_RE = /^\[(fact|req|requirement|decision|inference)\](?:[ \t]+|$)/i;
const TRAILING_SOURCE_RE = /[ \t]*\(source:[ \t]*([^)]+?)[ \t]*\)[ \t]*$/i;

function normalizeKind(raw: string): ProvenanceKind {
  const lower = raw.toLowerCase();
  if (lower === 'req' || lower === 'requirement') return 'requirement';
  if (lower === 'fact' || lower === 'decision' || lower === 'inference') return lower;
  return 'inference';
}

/** Parses a list item string into `{ kind, text, source }`. */
export function parseProvenanceItem(raw: string): ProvenanceItem {
  let rest = raw.trim();
  let kind: ProvenanceKind | null = null;
  let source: string | null = null;

  const tagMatch = LEADING_TAG_RE.exec(rest);
  if (tagMatch) {
    kind = normalizeKind(tagMatch[1]!);
    rest = rest.slice(tagMatch[0].length);
  }

  const srcMatch = TRAILING_SOURCE_RE.exec(rest);
  if (srcMatch) {
    const val = srcMatch[1]!.trim();
    if (val) {
      source = val;
      rest = rest.slice(0, srcMatch.index).trimEnd();
    }
  }

  return { kind, text: rest.trim(), source };
}

/** Formats a `ProvenanceItem` back into U9 markdown list item text. */
export function formatProvenanceItem(item: ProvenanceItem): string {
  const parts: string[] = [];
  if (item.kind) parts.push(`[${PROVENANCE_TAG[item.kind]}]`);
  if (item.text.trim()) parts.push(item.text.trim());
  if (item.source?.trim()) parts.push(`(source: ${item.source.trim()})`);
  return parts.join(' ');
}

/** Replaces (or clears when `kind === null`) the provenance kind on a raw list item string. */
export function setProvenanceKind(raw: string, kind: ProvenanceKind | null): string {
  const parsed = parseProvenanceItem(raw);
  return formatProvenanceItem({ ...parsed, kind });
}

export type SourceRef =
  | { kind: 'url'; url: string }
  | { kind: 'thread'; number: number }
  | { kind: 'attachment'; name: string };

const SAFE_HTTP_URL = /^https?:\/\/\S+$/i;
const THREAD_REF_RE = /^thread[ \t]*#?(\d+)$/i;

/** Classifies a `(source: ...)` value as a URL, a `thread #n` reference, or an attachment name. */
export function parseSourceRef(source: string): SourceRef {
  const trimmed = source.trim();
  if (SAFE_HTTP_URL.test(trimmed)) {
    return { kind: 'url', url: trimmed };
  }
  const threadMatch = THREAD_REF_RE.exec(trimmed);
  if (threadMatch) {
    return { kind: 'thread', number: Number(threadMatch[1]!) };
  }
  const cleaned = trimmed.replace(/^(?:brief-attachments|attachments)\//i, '').trim();
  return { kind: 'attachment', name: cleaned };
}

const MD_LIST_LINE = /^([ \t]*(?:[-*+]|\d+[.)])[ \t]+)(.+)$/;

/** Extracts the content of every bullet/numbered list item from a markdown section. */
export function extractMarkdownListItems(markdown: string): string[] {
  if (!markdown) return [];
  const out: string[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = MD_LIST_LINE.exec(line);
    if (m) out.push(m[2]!.trim());
  }
  return out;
}

/**
 * Tags untagged list items written by an agent as `[inference]`.
 * Items that already existed untagged verbatim in `existingItems` (e.g. written by a person earlier)
 * are left unchanged.
 */
export function tagUntaggedAgentListItems(
  items: readonly string[],
  existingItems: readonly string[] = [],
): string[] {
  const existingUntagged = new Set(
    existingItems.filter((item) => parseProvenanceItem(item).kind === null).map((item) => item.trim()),
  );
  return items.map((item) => {
    const parsed = parseProvenanceItem(item);
    if (parsed.kind !== null) return item;
    if (existingUntagged.has(item.trim())) return item;
    return formatProvenanceItem({ ...parsed, kind: 'inference' });
  });
}

/**
 * Tags untagged bullet/numbered list items inside a markdown section written by an agent as `[inference]`.
 * Items that already existed untagged verbatim in `existingMarkdown` are left unchanged.
 */
export function tagUntaggedAgentMarkdownListItems(markdown: string, existingMarkdown = ''): string {
  if (!markdown) return markdown;
  const existingUntagged = new Set(
    extractMarkdownListItems(existingMarkdown)
      .filter((item) => parseProvenanceItem(item).kind === null)
      .map((item) => item.trim()),
  );
  return markdown
    .split(/\r?\n/)
    .map((line) => {
      const m = MD_LIST_LINE.exec(line);
      if (!m) return line;
      const prefix = m[1]!;
      const body = m[2]!.trim();
      const parsed = parseProvenanceItem(body);
      if (parsed.kind !== null) return line;
      if (existingUntagged.has(body)) return line;
      return `${prefix}${formatProvenanceItem({ ...parsed, kind: 'inference' })}`;
    })
    .join('\n');
}

function provenanceKey(item: ProvenanceItem): string {
  return `${item.kind ?? ''}|${item.text.trim()}`;
}

/**
 * Finds any list items in `incomingItems` tagged `fact` or `decision` that were NOT already
 * present with the same `fact`/`decision` kind and text in `existingItems`.
 * Used by the CLI to refuse agent files that promote or add `fact`/`decision` items.
 */
export function findDisallowedAgentProvenance(
  incomingItems: readonly string[],
  existingItems: readonly string[],
): string[] {
  const existingAuthoritative = new Set<string>();
  for (const raw of existingItems) {
    const parsed = parseProvenanceItem(raw);
    if (parsed.kind && HUMAN_ONLY_PROVENANCE.has(parsed.kind)) {
      existingAuthoritative.add(provenanceKey(parsed));
    }
  }
  const disallowed: string[] = [];
  for (const raw of incomingItems) {
    const parsed = parseProvenanceItem(raw);
    if (parsed.kind && HUMAN_ONLY_PROVENANCE.has(parsed.kind)) {
      if (!existingAuthoritative.has(provenanceKey(parsed))) {
        disallowed.push(raw);
      }
    }
  }
  return disallowed;
}

/**
 * Replaces the provenance kind of the `targetIndex`-th bullet/numbered list item in a markdown section.
 * Returns the updated markdown string.
 */
export function updateMarkdownListItemKind(
  markdown: string,
  targetIndex: number,
  kind: ProvenanceKind | null,
): string {
  let idx = 0;
  return markdown
    .split(/\r?\n/)
    .map((line) => {
      const m = MD_LIST_LINE.exec(line);
      if (!m) return line;
      if (idx++ !== targetIndex) return line;
      return `${m[1]!}${setProvenanceKind(m[2]!.trim(), kind)}`;
    })
    .join('\n');
}
