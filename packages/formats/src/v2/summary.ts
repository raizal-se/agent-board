import { stripFrontMatter } from '../links';

export type ParsedSummarySize = 'S' | 'M' | 'L' | null;

export interface ParsedSummary {
  goal: string;
  decided: string[];
  open: string[];
  doneWhen: string[];
  size: ParsedSummarySize;
  problems: string[];
}

function h2Sections(body: string): { heading: string; lines: string[] }[] {
  const out: { heading: string; lines: string[] }[] = [];
  for (const line of body.split(/\r?\n/)) {
    const m = /^##[ \t]+(.*?)[ \t]*#*[ \t]*$/.exec(line);
    if (m && !line.startsWith('###')) out.push({ heading: m[1]!.trim(), lines: [] });
    else out.at(-1)?.lines.push(line);
  }
  return out;
}

function parseList(lines: string[]): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const stripped = trimmed.replace(/^(?:[-*+]|\d+[.)])[ \t]+/, '').trim();
    if (!stripped || /^(?:\(none\)|none|-)$/i.test(stripped)) continue;
    items.push(stripped);
  }
  return items;
}

/**
 * Parses `summary.md`: headings `## Goal`, `## Decided`, `## Open`, `## Done when`, `## Size`.
 * Missing headings or invalid size are reported in `problems`.
 */
export function parseSummary(text: string): ParsedSummary {
  const body = stripFrontMatter(text);
  const problems: string[] = [];
  const found = new Map<string, string[]>();

  for (const s of h2Sections(body)) {
    const key = s.heading.toLowerCase();
    if (key === 'goal') found.set('goal', s.lines);
    else if (key === 'decided') found.set('decided', s.lines);
    else if (key === 'open' || key === 'open questions') found.set('open', s.lines);
    else if (key === 'done when') found.set('doneWhen', s.lines);
    else if (key === 'size') found.set('size', s.lines);
  }

  if (!found.has('goal')) problems.push('Missing "## Goal" heading.');
  if (!found.has('decided')) problems.push('Missing "## Decided" heading.');
  if (!found.has('open')) problems.push('Missing "## Open" heading.');
  if (!found.has('doneWhen')) problems.push('Missing "## Done when" heading.');
  if (!found.has('size')) problems.push('Missing "## Size" heading.');

  const goal = (found.get('goal') ?? []).join('\n').trim();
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

  return { goal, decided, open, doneWhen, size, problems };
}

/** Formats a task summary as `summary.md`, matching `parseSummary`. */
export function formatSummary(
  summary: {
    goal: string;
    decided: readonly string[];
    open: readonly string[];
    doneWhen: readonly string[];
    size: ParsedSummarySize;
  },
  title?: string,
): string {
  const list = (items: readonly string[]) => (items.length ? items.map((i) => `- ${i}`) : []);
  const lines: string[] = [];
  if (title) {
    lines.push(`# ${title}`, '');
  }
  lines.push('## Goal', summary.goal, '');
  lines.push('## Decided', ...list(summary.decided), '');
  lines.push('## Open', ...list(summary.open), '');
  lines.push('## Done when', ...list(summary.doneWhen), '');
  lines.push('## Size');
  if (summary.size) lines.push(summary.size);
  lines.push('');
  return lines.join('\n');
}
