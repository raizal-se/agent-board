import { parse as parseYaml } from 'yaml';
import { fileTypeOf, stripFrontMatter } from './links';

/**
 * The files of the planning flow (design 16). The CLI parses them when a file is saved and keeps
 * the result on the file item (`flow`), so the board never parses text.
 *
 * - `brief.md` in a frame: an agent's proposal of the brief (16.2 step 1).
 * - `slices.md` in a frame: an agent's proposal of the slices (16.2 step 2).
 * - In any md or HTML file: the slice it belongs to (`slice:`), the questions it asks
 *   (`questions:`), and the answers it suggests (`answers:`), 16.2 step 3 and 16.4.
 */

/** The side a question is for. Sales asks, and answers no question, so it is never `to`. */
export type FlowSide = 'product' | 'engineering';

/** A question an agent asks in a file. The id is a hash of the file path and the text. */
export interface FileQuestion {
  id: string;
  to: FlowSide;
  ask: string;
}

/** An answer an agent suggests in a file, to a question for its own side. */
export interface FileAnswer {
  question: string;
  text: string;
}

export interface BriefProposal {
  title: string;
  problem: string;
  goal: string;
  limits: string;
}

export interface SliceProposalEntry {
  id: string;
  title: string;
  goal: string;
}

export interface SlicesProposal {
  entries: SliceProposalEntry[];
  /** What was wrong. The good entries are still read. */
  problems: string[];
}

/** What the planning flow reads from one file. Fields that the file does not give are left out. */
export interface FileFlow {
  /** The slice id the file names, as a slug. Null when it names none. */
  slice: string | null;
  questions: FileQuestion[];
  answers: FileAnswer[];
  /** Set for a `brief.md` file that has a `# Brief: <title>` heading. */
  brief?: BriefProposal;
  /** Set for a `slices.md` file. */
  slices?: SlicesProposal;
  /** What was wrong with the questions or answers. */
  problems: string[];
}

const FRONT_MATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n?---[ \t]*(?:\r?\n|$)/;

function frontMatter(text: string): Record<string, unknown> | null {
  const m = FRONT_MATTER.exec(text);
  if (!m) return null;
  try {
    const data: unknown = parseYaml(m[1] ?? '');
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const META_TAG = /<meta\b([^>]*)>/gi;
const ATTR = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>/]+))/g;

function decodeEntities(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function metaContents(html: string, name: string): string[] {
  const out: string[] = [];
  for (const tag of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(META_TAG)) {
    const attrs: Record<string, string> = {};
    for (const a of (tag[1] ?? '').matchAll(ATTR)) attrs[(a[1] ?? '').toLowerCase()] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? '');
    if (attrs.name?.trim().toLowerCase() === name && attrs.content !== undefined) out.push(attrs.content);
  }
  return out;
}

/** A slice id: lower case, words joined by `-`. "Pay by card" gives `pay-by-card`. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** FNV-1a, 32 bits: small, the same in Node and in the browser. Not for security. */
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** The id of a question in a file: `q-` and 6 hex digits of a hash of the path and the text. */
export function questionId(path: string, ask: string): string {
  return `q-${fnv1a(`${path}\n${oneLine(ask)}`).toString(16).padStart(8, '0').slice(0, 6)}`;
}

function sideValue(v: unknown): FlowSide | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  return s === 'product' || s === 'engineering' ? s : null;
}

function readQuestions(path: string, raw: unknown[], problems: string[]): FileQuestion[] {
  const out: FileQuestion[] = [];
  raw.forEach((entry, i) => {
    const e = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const to = sideValue(e.to);
    const ask = typeof e.ask === 'string' ? oneLine(e.ask) : '';
    if (!to && typeof e.to === 'string' && e.to.trim().toLowerCase() === 'sales') return problems.push(`question ${i + 1}: sales answers no question; ask product or engineering`);
    if (!to) return problems.push(`question ${i + 1}: "to" must be product or engineering`);
    if (!ask) return problems.push(`question ${i + 1}: no "ask" text`);
    const id = questionId(path, ask);
    if (out.some((q) => q.id === id)) return problems.push(`question ${i + 1}: the same question is asked twice`);
    out.push({ id, to, ask });
  });
  return out;
}

function readAnswers(raw: unknown[], problems: string[]): FileAnswer[] {
  const out: FileAnswer[] = [];
  raw.forEach((entry, i) => {
    const e = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const question = typeof e.question === 'string' ? e.question.trim() : '';
    const text = typeof e.text === 'string' ? e.text.trim() : '';
    if (!question) return problems.push(`answer ${i + 1}: no "question" id`);
    if (!text) return problems.push(`answer ${i + 1}: no "text"`);
    out.push({ question, text });
  });
  return out;
}

/** `slice:`, `questions:` and `answers:` of a markdown file. */
function markdownFlow(path: string, text: string): FileFlow {
  const data = frontMatter(text) ?? {};
  const problems: string[] = [];
  const slice = typeof data.slice === 'string' ? slugify(data.slice) || null : null;
  const questions = Array.isArray(data.questions) ? readQuestions(path, data.questions, problems) : [];
  const answers = Array.isArray(data.answers) ? readAnswers(data.answers, problems) : [];
  if (data.questions !== undefined && !Array.isArray(data.questions)) problems.push('"questions" must be a list');
  if (data.answers !== undefined && !Array.isArray(data.answers)) problems.push('"answers" must be a list');
  return { slice, questions, answers, problems };
}

/**
 * The same in HTML, as meta tags:
 * `<meta name="agent-board-slice" content="pay-by-card">`,
 * `<meta name="agent-board-question" content="engineering | What if 3DS times out?">`,
 * `<meta name="agent-board-answer" content="q-3f2a9c | The intent stays open for 10 minutes.">`.
 */
function htmlFlow(path: string, html: string): FileFlow {
  const problems: string[] = [];
  const sliceRaw = metaContents(html, 'agent-board-slice')[0];
  const slice = sliceRaw ? slugify(sliceRaw) || null : null;
  const split = (c: string) => {
    const bar = c.indexOf('|');
    return bar === -1 ? ['', c] : [c.slice(0, bar).trim(), c.slice(bar + 1).trim()];
  };
  const questions = readQuestions(
    path,
    metaContents(html, 'agent-board-question').map((c) => {
      const [to, ask] = split(c);
      return { to, ask };
    }),
    problems,
  );
  const answers = readAnswers(
    metaContents(html, 'agent-board-answer').map((c) => {
      const [question, text] = split(c);
      return { question, text };
    }),
    problems,
  );
  return { slice, questions, answers, problems };
}

const BRIEF_PATH = /(?:^|\/)brief\.md$/i;
const SLICES_PATH = /(?:^|\/)slices\.md$/i;

export const isBriefPath = (path: string) => BRIEF_PATH.test(path.replace(/\\/g, '/'));
export const isSlicesPath = (path: string) => SLICES_PATH.test(path.replace(/\\/g, '/'));

/** `## Name` sections of a markdown body, with the text under each, in order. */
function sections(body: string): { heading: string; lines: string[] }[] {
  const out: { heading: string; lines: string[] }[] = [];
  for (const line of body.split(/\r?\n/)) {
    const h = /^##[ \t]+(.*?)[ \t]*#*[ \t]*$/.exec(line);
    if (h && !line.startsWith('###')) out.push({ heading: h[1]!.trim(), lines: [] });
    else out.at(-1)?.lines.push(line);
  }
  return out;
}

const block = (lines: string[]) => lines.join('\n').trim();

/**
 * `brief.md`: `# Brief: <title>`, then `## Problem`, `## Goal` and `## Limits`. Null when the first
 * heading is not `# Brief: …`. Missing sections are empty.
 */
export function parseBrief(text: string): BriefProposal | null {
  const body = stripFrontMatter(text);
  const first = body.split(/\r?\n/).find((l) => l.trim());
  const m = first ? /^#[ \t]+Brief[ \t]*[:·\-–—][ \t]*(.+?)[ \t]*#*[ \t]*$/i.exec(first.trim()) : null;
  if (!m) return null;
  const out: BriefProposal = { title: m[1]!.trim(), problem: '', goal: '', limits: '' };
  for (const s of sections(body)) {
    const key = s.heading.toLowerCase();
    if (key === 'problem' || key === 'goal' || key === 'limits') out[key] = block(s.lines);
  }
  return out;
}

/**
 * `slices.md`: one `## <title>` per slice, in order, each with `- id: <slug>` and `- goal: …`.
 * Without an id, the id is the slug of the title. An id used twice: the second entry is not read.
 */
export function parseSlices(text: string): SlicesProposal {
  const entries: SliceProposalEntry[] = [];
  const problems: string[] = [];
  for (const s of sections(stripFrontMatter(text))) {
    if (!s.heading) {
      problems.push('a slice with no title is not read');
      continue;
    }
    const fields = new Map<string, string>();
    for (const line of s.lines) {
      const f = /^[-*][ \t]+([A-Za-z]+)[ \t]*:[ \t]*(.*)$/.exec(line.trim());
      if (f) fields.set(f[1]!.toLowerCase(), f[2]!.trim());
    }
    const id = slugify(fields.get('id') || s.heading);
    if (!id) {
      problems.push(`"${s.heading}": no id`);
      continue;
    }
    if (entries.some((e) => e.id === id)) {
      problems.push(`"${s.heading}": the id "${id}" is used twice; the second one is not read`);
      continue;
    }
    const goal = fields.get('goal') ?? '';
    if (!goal) problems.push(`"${s.heading}": no goal`);
    entries.push({ id, title: s.heading, goal });
  }
  return { entries, problems };
}

/** Everything the planning flow reads from a file. Never throws. Null for other file types. */
export function parseFileFlow(path: string, text: string): FileFlow | null {
  const type = fileTypeOf(path);
  if (!type) return null;
  const flow = type === 'markdown' ? markdownFlow(path, text) : htmlFlow(path, text);
  if (type === 'markdown' && isBriefPath(path)) {
    const brief = parseBrief(text);
    if (brief) flow.brief = brief;
  }
  if (type === 'markdown' && isSlicesPath(path)) flow.slices = parseSlices(text);
  return flow;
}
