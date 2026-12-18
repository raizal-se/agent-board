import { stripFrontMatter } from '../links';

export type ParsedSummarySize = 'S' | 'M' | 'L' | null;

export interface ParsedSummary {
  /** One line for the task card on the epic map (`## Short summary`). */
  short: string;
  goal: string;
  decided: string[];
  open: string[];
  doneWhen: string[];
  size: ParsedSummarySize;
  /** The `## Delivery` section's text as written (see `parseDelivery`), or '' when there is none. */
  delivery: string;
  present: {
    short: boolean;
    goal: boolean;
    decided: boolean;
    open: boolean;
    doneWhen: boolean;
    size: boolean;
    delivery: boolean;
  };
  problems: string[];
}

function escapeHeadingLine(line: string): string {
  return /^\\*##/.test(line) ? `\\${line}` : line;
}

function unescapeHeadingLine(line: string): string {
  return /^\\+##/.test(line) ? line.slice(1) : line;
}

function escapeBody(text: string): string {
  if (!text) return '';
  return text.split(/\r?\n/).map(escapeHeadingLine).join('\n');
}

function unescapeBody(lines: string[]): string {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start] === '') start++;
  while (end > start && lines[end - 1] === '') end--;
  return lines.slice(start, end).map(unescapeHeadingLine).join('\n');
}

function h2Sections(body: string): { heading: string; lines: string[] }[] {
  const out: { heading: string; lines: string[] }[] = [];
  for (const line of body.split(/\r?\n/)) {
    const m = /^##[ \t]+(.+?)[ \t]*$/.exec(line);
    if (m && !line.startsWith('###')) out.push({ heading: m[1]!, lines: [] });
    else out.at(-1)?.lines.push(line);
  }
  return out;
}

function parseList(lines: string[]): string[] {
  const items: string[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const bullet = /^(?:[-*+]|\d+[.)])[ \t]+(.*)$/.exec(line);
    if (bullet) {
      items.push(unescapeHeadingLine(bullet[1]!));
      continue;
    }
    // Indented continuation line belongs to the current bullet item.
    if (/^[ \t]{2}/.test(line) && items.length > 0) {
      items[items.length - 1] += `\n${unescapeHeadingLine(line.slice(2))}`;
      continue;
    }
    items.push(unescapeHeadingLine(line.trim()));
  }
  return items;
}

function formatList(items: readonly string[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    const lines = item.split(/\r?\n/).map(escapeHeadingLine);
    out.push(`- ${lines[0] ?? ''}`);
    for (let i = 1; i < lines.length; i++) {
      out.push(`  ${lines[i]}`);
    }
  }
  return out;
}

/**
 * Parses `summary.md`: headings `## Short summary` (one sentence, joined to one line), `## Goal`, `## Decided`, `## Open`, `## Done when`, `## Size`,
 * and the optional `## Delivery` (kept as text). Missing headings (except `## Delivery`) or invalid size are reported in `problems`.
 */
export function parseSummary(text: string): ParsedSummary {
  const body = stripFrontMatter(text);
  const problems: string[] = [];
  const found = new Map<string, string[]>();

  for (const s of h2Sections(body)) {
    const key = s.heading.toLowerCase();
    if (key === 'short summary' || key === 'short') found.set('short', s.lines);
    else if (key === 'goal') found.set('goal', s.lines);
    else if (key === 'decided') found.set('decided', s.lines);
    else if (key === 'open' || key === 'open questions') found.set('open', s.lines);
    else if (key === 'done when') found.set('doneWhen', s.lines);
    else if (key === 'size') found.set('size', s.lines);
    else if (key === 'delivery') found.set('delivery', s.lines);
  }

  const hasShort = found.has('short');
  const hasGoal = found.has('goal');
  const hasDecided = found.has('decided');
  const hasOpen = found.has('open');
  const hasDoneWhen = found.has('doneWhen');
  const hasSize = found.has('size');

  if (!hasShort) problems.push('Missing "## Short summary" heading: write one sentence for the task card on the epic map.');
  if (!hasGoal) problems.push('Missing "## Goal" heading.');
  if (!hasDecided) problems.push('Missing "## Decided" heading.');
  if (!hasOpen) problems.push('Missing "## Open" heading.');
  if (!hasDoneWhen) problems.push('Missing "## Done when" heading.');
  if (!hasSize) problems.push('Missing "## Size" heading.');

  const short = unescapeBody(found.get('short') ?? []).replace(/\s+/g, ' ').trim();
  if (hasShort && !short) problems.push('"## Short summary" is empty: write one sentence for the task card on the epic map.');
  const goal = unescapeBody(found.get('goal') ?? []);
  const decided = parseList(found.get('decided') ?? []);
  const open = parseList(found.get('open') ?? []);
  const doneWhen = parseList(found.get('doneWhen') ?? []);

  let size: ParsedSummarySize = null;
  const rawSize = (found.get('size') ?? []).join(' ').trim();
  if (rawSize && !/^(?:\(none\)|none|-)$/i.test(rawSize)) {
    const upper = rawSize.toUpperCase();
    if (upper === 'S' || upper === 'M' || upper === 'L') {
      size = upper;
    } else {
      problems.push(`Size must be S, M, or L (got "${rawSize}").`);
    }
  }

  return {
    short,
    goal,
    decided,
    open,
    doneWhen,
    size,
    delivery: unescapeBody(found.get('delivery') ?? []),
    present: {
      short: hasShort,
      goal: hasGoal,
      decided: hasDecided,
      open: hasOpen,
      doneWhen: hasDoneWhen,
      size: hasSize,
      delivery: found.has('delivery'),
    },
    problems,
  };
}

/** Formats a task summary as `summary.md`, round-tripping stably with `parseSummary`. `## Delivery` is written only when not empty. */
export function formatSummary(
  summary: {
    short?: string;
    goal: string;
    decided: readonly string[];
    open: readonly string[];
    doneWhen: readonly string[];
    size: ParsedSummarySize;
    delivery?: string;
  },
  title?: string,
): string {
  const lines: string[] = [];
  if (title) {
    lines.push(`# ${title.replace(/\r?\n/g, ' ').trim()}`, '');
  }
  lines.push('## Short summary', escapeBody(summary.short ?? ''), '');
  const delivery = (summary.delivery ?? '').trim();
  if (delivery) lines.push('## Delivery', escapeBody(delivery), '');
  lines.push('## Goal', escapeBody(summary.goal), '');
  lines.push('## Decided', ...formatList(summary.decided), '');
  lines.push('## Open', ...formatList(summary.open), '');
  lines.push('## Done when', ...formatList(summary.doneWhen), '');
  lines.push('## Size');
  if (summary.size) lines.push(summary.size);
  lines.push('');
  return lines.join('\n');
}
