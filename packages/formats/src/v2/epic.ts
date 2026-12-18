import { stripFrontMatter } from '../links';

export interface ParsedEpicFile {
  title: string;
  problem: string;
  goal: string;
  limits: string;
  /** Optional `## Status` (free markdown, a one-paragraph headline), '' when absent. */
  status: string;
  /** Optional `## Environments` (free markdown, often a pipe table), '' when absent. */
  environments: string;
  /** Optional `## Storylines` (how to read the map: one line per storyline box), '' when absent. */
  storylines: string;
  present: {
    title: boolean;
    problem: boolean;
    goal: boolean;
    limits: boolean;
    status: boolean;
    environments: boolean;
    storylines: boolean;
  };
  problems: string[];
}

function escapeBody(text: string): string {
  if (!text) return '';
  return text
    .split(/\r?\n/)
    .map((line) => (/^\\*##/.test(line) ? `\\${line}` : line))
    .join('\n');
}

function unescapeBody(lines: string[]): string {
  // Trim only empty separator lines at the start and end of a section, preserving spaces on content lines.
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start] === '') start++;
  while (end > start && lines[end - 1] === '') end--;
  return lines
    .slice(start, end)
    .map((line) => (/^\\+##/.test(line) ? line.slice(1) : line))
    .join('\n');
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

/**
 * Parses `epic.md`: `# <title>`, then `## Problem`, `## Goal`, and `## Limits`, with optional
 * `## Status` and `## Environments`. Missing required headings are reported in `problems`; every
 * missing heading is marked `false` in `present`.
 */
export function parseEpicFile(text: string): ParsedEpicFile {
  const body = stripFrontMatter(text);
  const problems: string[] = [];

  let title = '';
  let hasTitle = false;
  for (const line of body.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const h1 = /^#[ \t]+(.+?)[ \t]*$/.exec(line);
    if (h1 && !line.startsWith('##')) {
      title = h1[1]!;
      hasTitle = true;
    }
    break;
  }
  if (!hasTitle) problems.push('Missing title heading (# Title).');

  const found = new Map<string, string>();
  for (const s of h2Sections(body)) {
    const key = s.heading.toLowerCase();
    if (
      key === 'problem' ||
      key === 'goal' ||
      key === 'limits' ||
      key === 'status' ||
      key === 'environments' ||
      key === 'storylines'
    ) {
      found.set(key, unescapeBody(s.lines));
    }
  }

  const hasProblem = found.has('problem');
  const hasGoal = found.has('goal');
  const hasLimits = found.has('limits');

  if (!hasProblem) problems.push('Missing "## Problem" heading.');
  if (!hasGoal) problems.push('Missing "## Goal" heading.');
  if (!hasLimits) problems.push('Missing "## Limits" heading.');

  return {
    title,
    problem: found.get('problem') ?? '',
    goal: found.get('goal') ?? '',
    limits: found.get('limits') ?? '',
    status: found.get('status') ?? '',
    environments: found.get('environments') ?? '',
    storylines: found.get('storylines') ?? '',
    present: {
      title: hasTitle,
      problem: hasProblem,
      goal: hasGoal,
      limits: hasLimits,
      status: found.has('status'),
      environments: found.has('environments'),
      storylines: found.has('storylines'),
    },
    problems,
  };
}

/**
 * Formats an epic brief as `epic.md`, round-tripping stably with `parseEpicFile`. `## Status` and
 * `## Storylines` (after the title) and `## Environments` (after the limits) are written only when
 * not empty.
 */
export function formatEpicFile(epic: {
  title: string;
  problem: string;
  goal: string;
  limits: string;
  status?: string;
  environments?: string;
  storylines?: string;
}): string {
  const cleanTitle = epic.title.replace(/\r?\n/g, ' ').trim();
  const status = (epic.status ?? '').trim();
  const environments = (epic.environments ?? '').trim();
  const storylines = (epic.storylines ?? '').trim();
  return [
    `# ${cleanTitle}`,
    '',
    ...(status ? ['## Status', escapeBody(status), ''] : []),
    ...(storylines ? ['## Storylines', escapeBody(storylines), ''] : []),
    '## Problem',
    escapeBody(epic.problem),
    '',
    '## Goal',
    escapeBody(epic.goal),
    '',
    '## Limits',
    escapeBody(epic.limits),
    '',
    ...(environments ? ['## Environments', escapeBody(environments), ''] : []),
  ].join('\n');
}

/** One storyline box of the map, from a `## Storylines` line or a task's `Storyline` delivery line. */
export interface Storyline {
  /** The text before the first ` · ` (for example `A`): what tasks are grouped by. */
  key: string;
  /** The text after it (for example `Build the pipe`), or the key when there is none. */
  title: string;
  /** What the storyline means, after the bold label; '' when not given. */
  meaning: string;
}

/** Splits a `KEY · Title` label; the key alone when there is no ` · `. */
export function parseStorylineLabel(label: string): { key: string; title: string } | null {
  const text = label.trim();
  if (!text) return null;
  const at = text.indexOf(' · ');
  if (at < 0) return { key: text, title: text };
  const key = text.slice(0, at).trim();
  return { key, title: text.slice(at + 3).trim() || key };
}

/**
 * Parses the `## Storylines` section: list lines `- **KEY · Title**: meaning` (the separator after
 * the bold label may be `:`, `—`, `–` or `-`). Indented lines that follow an entry continue its
 * meaning (wrapped markdown). Other lines are ignored; a repeated key keeps the first.
 */
export function parseStorylines(text: string): Storyline[] {
  const out: Storyline[] = [];
  const seen = new Set<string>();
  let current: Storyline | null = null;
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*[-*]\s+\*\*(.+?)\*\*\s*(?:[:—–-]\s*)?(.*)$/.exec(line);
    if (!m) {
      if (current && /^\s+\S/.test(line)) current.meaning = `${current.meaning} ${line.trim()}`.trim();
      else current = null;
      continue;
    }
    current = null;
    const label = parseStorylineLabel(m[1]!);
    if (!label || seen.has(label.key)) continue;
    seen.add(label.key);
    current = { ...label, meaning: m[2]!.trim() };
    out.push(current);
  }
  return out;
}
