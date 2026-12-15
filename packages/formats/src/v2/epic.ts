import { stripFrontMatter } from '../links';

export interface ParsedEpicFile {
  title: string;
  problem: string;
  goal: string;
  limits: string;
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

/**
 * Parses `epic.md`: `# <title>` (or `# Epic: <title>` / `# Brief: <title>`), then
 * `## Problem`, `## Goal`, and `## Limits`. Missing headings are reported in `problems`.
 */
export function parseEpicFile(text: string): ParsedEpicFile {
  const body = stripFrontMatter(text);
  const problems: string[] = [];

  let title = '';
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const h1 = /^#[ \t]+(.+?)[ \t]*#*[ \t]*$/.exec(trimmed);
    if (h1 && !trimmed.startsWith('##')) {
      title = h1[1]!.replace(/^(?:Epic|Brief)[ \t]*[:·\-–—][ \t]*/i, '').trim();
    }
    break;
  }
  if (!title) problems.push('Missing title heading (# Title).');

  const found = new Map<string, string>();
  for (const s of h2Sections(body)) {
    const key = s.heading.toLowerCase();
    if (key === 'problem' || key === 'goal' || key === 'limits') {
      found.set(key, s.lines.join('\n').trim());
    }
  }

  if (!found.has('problem')) problems.push('Missing "## Problem" heading.');
  if (!found.has('goal')) problems.push('Missing "## Goal" heading.');
  if (!found.has('limits')) problems.push('Missing "## Limits" heading.');

  return {
    title,
    problem: found.get('problem') ?? '',
    goal: found.get('goal') ?? '',
    limits: found.get('limits') ?? '',
    problems,
  };
}

/** Formats an epic brief as `epic.md`, matching `parseEpicFile`. */
export function formatEpicFile(epic: { title: string; problem: string; goal: string; limits: string }): string {
  return [
    `# ${epic.title}`,
    '',
    '## Problem',
    epic.problem,
    '',
    '## Goal',
    epic.goal,
    '',
    '## Limits',
    epic.limits,
    '',
  ].join('\n');
}
