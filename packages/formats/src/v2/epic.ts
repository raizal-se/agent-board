import { stripFrontMatter } from '../links';

export interface ParsedEpicCommitment {
  start?: string;
  end?: string;
  period?: string;
  responsible?: string;
}

export interface ParsedEpicFile {
  title: string;
  /** Intention (`## Intention` or legacy `## Problem`). */
  problem: string;
  /** Outcome (`## Outcome` or legacy `## Goal`). */
  goal: string;
  /** Scope out (`## Scope out` or legacy `## Limits`). */
  limits: string;
  /** Optional Plan Contract sections, '' (or undefined for commitment) when absent. */
  successCriteria: string;
  context: string;
  scopeIn: string;
  approach: string;
  uncertainty: string;
  commitment?: ParsedEpicCommitment;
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
    successCriteria: boolean;
    context: boolean;
    scopeIn: boolean;
    approach: boolean;
    uncertainty: boolean;
    commitment: boolean;
    status: boolean;
    environments: boolean;
    storylines: boolean;
  };
  problems: string[];
}

/** Parses a `## Commitment` section into optional start/end dates, free-text period, and responsible line (U8, U11). */
export function parseCommitmentSection(text: string): ParsedEpicCommitment | undefined {
  let start = '';
  let end = '';
  let responsible = '';
  const periodLines: string[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/^[-*+][ \t]+/, '');
    if (!line) continue;
    const m = /^(start|end|period|delivery period|responsible)[ \t]*:[ \t]*(.*)$/i.exec(line);
    if (m) {
      const key = m[1]!.toLowerCase();
      const val = m[2]!.trim();
      if (!val) continue;
      if (key === 'start') start = val;
      else if (key === 'end') end = val;
      else if (key === 'responsible') responsible = val;
      else periodLines.push(val);
    } else {
      periodLines.push(line);
    }
  }

  const period = periodLines.join('\n').trim();
  if (!start && !end && !period && !responsible) return undefined;
  return {
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    ...(period ? { period } : {}),
    ...(responsible ? { responsible } : {}),
  };
}

/** Formats a commitment object into `## Commitment` body lines. */
export function formatCommitmentSection(c?: ParsedEpicCommitment): string {
  if (!c) return '';
  const lines: string[] = [];
  if (c.start?.trim()) lines.push(`Start: ${c.start.trim()}`);
  if (c.end?.trim()) lines.push(`End: ${c.end.trim()}`);
  if (c.period?.trim()) {
    const periodLines = c.period.trim().split(/\r?\n/);
    lines.push(`Period: ${periodLines[0]!}`);
    for (let i = 1; i < periodLines.length; i++) lines.push(periodLines[i]!);
  }
  if (c.responsible?.trim()) lines.push(`Responsible: ${c.responsible.trim()}`);
  return lines.join('\n');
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
 * Parses `epic.md`: `# <title>`, then Plan Contract sections (`## Intention`/`## Problem`,
 * `## Outcome`/`## Goal`, `## Success criteria`, `## Context`, `## Scope in`,
 * `## Scope out`/`## Limits`, `## Approach`, `## Uncertainty`, `## Commitment`), plus optional
 * `## Status`, `## Storylines`, and `## Environments`. Missing core headings are reported in
 * `problems`; every missing heading is marked `false` in `present`.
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
    if (key === 'problem' || key === 'intention') found.set('problem', unescapeBody(s.lines));
    else if (key === 'goal' || key === 'outcome') found.set('goal', unescapeBody(s.lines));
    else if (key === 'limits' || key === 'scope out' || key === 'out of scope') found.set('limits', unescapeBody(s.lines));
    else if (key === 'success criteria') found.set('successCriteria', unescapeBody(s.lines));
    else if (key === 'context') found.set('context', unescapeBody(s.lines));
    else if (key === 'scope in' || key === 'in scope') found.set('scopeIn', unescapeBody(s.lines));
    else if (key === 'approach') found.set('approach', unescapeBody(s.lines));
    else if (key === 'uncertainty' || key === 'uncertainties') found.set('uncertainty', unescapeBody(s.lines));
    else if (key === 'commitment') found.set('commitment', unescapeBody(s.lines));
    else if (key === 'status' || key === 'environments' || key === 'storylines') {
      found.set(key, unescapeBody(s.lines));
    }
  }

  const hasProblem = found.has('problem');
  const hasGoal = found.has('goal');
  const hasLimits = found.has('limits');

  if (!hasProblem) problems.push('Missing "## Intention" (or "## Problem") heading.');
  if (!hasGoal) problems.push('Missing "## Outcome" (or "## Goal") heading.');
  if (!hasLimits) problems.push('Missing "## Scope out" (or "## Limits") heading.');

  const commitment = found.has('commitment') ? parseCommitmentSection(found.get('commitment') ?? '') : undefined;

  return {
    title,
    problem: found.get('problem') ?? '',
    goal: found.get('goal') ?? '',
    limits: found.get('limits') ?? '',
    successCriteria: found.get('successCriteria') ?? '',
    context: found.get('context') ?? '',
    scopeIn: found.get('scopeIn') ?? '',
    approach: found.get('approach') ?? '',
    uncertainty: found.get('uncertainty') ?? '',
    ...(commitment ? { commitment } : {}),
    status: found.get('status') ?? '',
    environments: found.get('environments') ?? '',
    storylines: found.get('storylines') ?? '',
    present: {
      title: hasTitle,
      problem: hasProblem,
      goal: hasGoal,
      limits: hasLimits,
      successCriteria: found.has('successCriteria'),
      context: found.has('context'),
      scopeIn: found.has('scopeIn'),
      approach: found.has('approach'),
      uncertainty: found.has('uncertainty'),
      commitment: found.has('commitment'),
      status: found.has('status'),
      environments: found.has('environments'),
      storylines: found.has('storylines'),
    },
    problems,
  };
}

/**
 * Formats an epic brief / Plan Contract as `epic.md`, round-tripping stably with `parseEpicFile`.
 * Optional sections (`## Status`, `## Storylines`, `## Success criteria`, `## Context`,
 * `## Scope in`, `## Approach`, `## Uncertainty`, `## Commitment`, `## Environments`) are written
 * only when not empty.
 */
export function formatEpicFile(epic: {
  title: string;
  problem: string;
  goal: string;
  limits: string;
  successCriteria?: string;
  context?: string;
  scopeIn?: string;
  approach?: string;
  uncertainty?: string;
  commitment?: ParsedEpicCommitment;
  status?: string;
  environments?: string;
  storylines?: string;
}): string {
  const cleanTitle = epic.title.replace(/\r?\n/g, ' ').trim();
  const status = (epic.status ?? '').trim();
  const environments = (epic.environments ?? '').trim();
  const storylines = (epic.storylines ?? '').trim();
  const successCriteria = (epic.successCriteria ?? '').trim();
  const context = (epic.context ?? '').trim();
  const scopeIn = (epic.scopeIn ?? '').trim();
  const approach = (epic.approach ?? '').trim();
  const uncertainty = (epic.uncertainty ?? '').trim();
  const commitment = formatCommitmentSection(epic.commitment);
  return [
    `# ${cleanTitle}`,
    '',
    ...(status ? ['## Status', escapeBody(status), ''] : []),
    ...(storylines ? ['## Storylines', escapeBody(storylines), ''] : []),
    '## Intention',
    escapeBody(epic.problem),
    '',
    '## Outcome',
    escapeBody(epic.goal),
    '',
    ...(successCriteria ? ['## Success criteria', escapeBody(successCriteria), ''] : []),
    ...(context ? ['## Context', escapeBody(context), ''] : []),
    ...(scopeIn ? ['## Scope in', escapeBody(scopeIn), ''] : []),
    '## Scope out',
    escapeBody(epic.limits),
    '',
    ...(approach ? ['## Approach', escapeBody(approach), ''] : []),
    ...(uncertainty ? ['## Uncertainty', escapeBody(uncertainty), ''] : []),
    ...(commitment ? ['## Commitment', escapeBody(commitment), ''] : []),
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
