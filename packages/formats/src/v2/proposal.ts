import { slugify } from '../flow';
import { stripFrontMatter } from '../links';

export interface ParsedProposalTask {
  key: string;
  title: string;
  goal: string;
}

export interface ParsedProposal {
  tasks: ParsedProposalTask[];
  links: { from: string; to: string }[];
  usedBy: null;
  problems: string[];
}

const PROPOSAL_META_LINE = /^\\*(?:##|(?:[-*][ \t]+)?(?:before|goal)[ \t]*:)/i;
const PROPOSAL_ESCAPED_LINE = /^\\+(?:##|(?:[-*][ \t]+)?(?:before|goal)[ \t]*:)/i;

function escapeProposalGoal(text: string): string {
  if (!text) return '';
  return text
    .split(/\r?\n/)
    .map((line) => (PROPOSAL_META_LINE.test(line) ? `\\${line}` : line))
    .join('\n');
}

function unescapeProposalLine(line: string): string {
  return PROPOSAL_ESCAPED_LINE.test(line) ? line.slice(1) : line;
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
 * Parses `proposal.md`: `## 1. Title` sections with goal text and optional `Before: 2, 3` lines.
 * Missing sections, missing goals, or invalid `Before` targets are reported in `problems`.
 */
export function parseProposal(text: string): ParsedProposal {
  const body = stripFrontMatter(text);
  const sections = h2Sections(body);
  const problems: string[] = [];
  const tasks: ParsedProposalTask[] = [];
  const rawLinks: { from: string; toRaw: string }[] = [];
  const keys = new Set<string>();
  const keyByRef = new Map<string, string>();

  if (sections.length === 0) {
    problems.push('No tasks found. Add sections like "## 1. Task title".');
    return { tasks, links: [], usedBy: null, problems };
  }

  for (const [index, s] of sections.entries()) {
    const numbered = /^(\d+)[.)·\-–—:\s]+[ \t]*(.+)$/.exec(s.heading);
    const num = numbered ? numbered[1]! : null;
    const title = (numbered ? numbered[2]! : s.heading).trim();
    if (!title) {
      problems.push(`Section ${index + 1} has no title.`);
      continue;
    }

    const key = num ?? (slugify(title) || String(index + 1));
    if (keys.has(key)) {
      problems.push(`Task "${title}" uses the same number or key (${key}) as an earlier task.`);
      continue;
    }
    keys.add(key);
    keyByRef.set(key.toLowerCase(), key);
    const slug = slugify(title);
    if (slug && !keyByRef.has(slug)) keyByRef.set(slug, key);

    const goalLines: string[] = [];
    for (const line of s.lines) {
      const trimmed = line.trim();
      const beforeMatch = /^(?:[-*][ \t]+)?before[ \t]*:[ \t]*(.*)$/i.exec(trimmed);
      if (beforeMatch && !line.startsWith('\\')) {
        const targets = beforeMatch[1]!
          .split(/[,\s]+/)
          .map((t) => t.trim())
          .filter(Boolean);
        for (const toRaw of targets) rawLinks.push({ from: key, toRaw });
        continue;
      }
      const goalMatch = /^(?:[-*][ \t]+)?goal[ \t]*:[ \t]*(.*)$/i.exec(trimmed);
      if (goalMatch && !line.startsWith('\\')) {
        goalLines.push(goalMatch[1]!.trim());
        continue;
      }
      goalLines.push(unescapeProposalLine(line));
    }

    let start = 0;
    let end = goalLines.length;
    while (start < end && goalLines[start] === '') start++;
    while (end > start && goalLines[end - 1] === '') end--;
    const goal = goalLines.slice(start, end).join('\n');
    if (!goal.trim()) problems.push(`Task ${key} ("${title}") has no goal.`);
    tasks.push({ key, title, goal });
  }

  const links: { from: string; to: string }[] = [];
  const seenLinks = new Set<string>();
  for (const { from, toRaw } of rawLinks) {
    const to = keyByRef.get(toRaw.toLowerCase()) ?? keyByRef.get(slugify(toRaw));
    if (!to) {
      problems.push(`Task ${from}: "Before: ${toRaw}" refers to a task that is not in the proposal.`);
      continue;
    }
    if (to === from) {
      problems.push(`Task ${from} cannot come before itself.`);
      continue;
    }
    const sig = `${from}->${to}`;
    if (!seenLinks.has(sig)) {
      seenLinks.add(sig);
      links.push({ from, to });
    }
  }

  return { tasks, links, usedBy: null, problems };
}

/** Formats a proposal as `proposal.md`, round-tripping stably with `parseProposal`. */
export function formatProposal(proposal: {
  tasks: readonly { key: string; title: string; goal: string }[];
  links: readonly { from: string; to: string }[];
}): string {
  const numByKey = new Map<string, string>();
  proposal.tasks.forEach((t, i) => numByKey.set(t.key, String(i + 1)));

  const lines: string[] = ['# Proposal', ''];
  for (const [i, t] of proposal.tasks.entries()) {
    const num = String(i + 1);
    const cleanTitle = t.title.replace(/\r?\n/g, ' ').trim();
    lines.push(`## ${num}. ${cleanTitle}`);
    if (t.goal) lines.push(escapeProposalGoal(t.goal));
    const befores = proposal.links
      .filter((l) => l.from === t.key)
      .map((l) => numByKey.get(l.to))
      .filter((n): n is string => !!n);
    if (befores.length > 0) lines.push(`Before: ${befores.join(', ')}`);
    lines.push('');
  }
  return lines.join('\n');
}
