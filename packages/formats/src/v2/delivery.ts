/**
 * The optional `## Delivery` section of a task's `summary.md`: `Key: value` lines that say where the
 * task is in delivery (status, milestone, Linear issues, pull requests, staging and production).
 * The board stores the section's text as it is and parses it only for display, so nothing an agent
 * writes there is lost.
 */

/** Where a task is in delivery, from its `Status` line. */
export type DeliveryTone = 'done' | 'deploy' | 'review' | 'progress' | 'todo' | 'blocked';
/** How an environment stands, from its `Staging` or `Production` line. */
export type EnvTone = 'live' | 'pending' | 'none' | 'failed';
export type PrState = 'merged' | 'open' | 'draft' | 'closed';
export type PrReview = 'approved' | 'changes-requested';

/** Display order of the tones, from finished to stuck. */
export const DELIVERY_TONES: readonly DeliveryTone[] = ['done', 'deploy', 'review', 'progress', 'todo', 'blocked'];

/** A link or plain text from a value: `[label](url)` keeps both, plain text has no url. */
export interface DeliveryLink {
  label: string;
  url: string | null;
}

export interface DeliveryPr {
  /** The PR number from `#123` (in the label or the url), or null. */
  number: number | null;
  url: string | null;
  /** The link label, or the raw value when there is no link. */
  label: string;
  state: PrState | null;
  review: PrReview | null;
  /** The whole value, as written. */
  raw: string;
}

export interface DeliveryEnv {
  text: string;
  tone: EnvTone | null;
}

export interface Delivery {
  status: { label: string; tone: DeliveryTone | null } | null;
  /** `short` is the text before the first ` · ` (for example `M2`). */
  milestone: { text: string; short: string } | null;
  linear: DeliveryLink[];
  prs: DeliveryPr[];
  staging: DeliveryEnv | null;
  production: DeliveryEnv | null;
  next: string | null;
  /** Lines with any other key, or no key, in the order written. `label` is '' for a line with no key. */
  extra: { label: string; value: string }[];
}

const TONE_WORDS: [DeliveryTone, RegExp][] = [
  ['blocked', /^(?:blocked|failed|broken)\b/],
  ['deploy', /^(?:pending deploy|deploying|merged[ -]not[ -]deployed|ready to deploy|awaiting deploy)\b/],
  ['done', /^(?:done|merged|live|shipped|deployed|released|complete|completed)\b/],
  ['review', /^(?:in review|review|reviewing|in code review)\b/],
  ['progress', /^(?:in progress|doing|wip|started|working)\b/],
  ['todo', /^(?:todo|to do|backlog|not started|planned|triage)\b/],
];

/** The tone of a `Status` label (case-insensitive), or null when no word matches. */
export function deliveryTone(label: string): DeliveryTone | null {
  const s = label.trim().toLowerCase();
  for (const [tone, re] of TONE_WORDS) if (re.test(s)) return tone;
  return null;
}

const ENV_WORDS: [EnvTone, RegExp][] = [
  ['failed', /^(?:failed|broken|down|error)\b/],
  ['none', /^(?:not yet|none|off|no|never|n\/a|-)(?:\W|$)/],
  ['pending', /^(?:partial|partly|pending|applying|merged|waiting|in progress|deploying|rolling)\b/],
  ['live', /^(?:live|applied|deployed|on|done|yes|enabled)\b/],
];

/** The tone of a `Staging` or `Production` value (case-insensitive, by its first words), or null. */
export function envTone(text: string): EnvTone | null {
  const s = text
    .trim()
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}-]+/u, '');
  for (const [tone, re] of ENV_WORDS) if (re.test(s)) return tone;
  return null;
}

const LINK = /\[([^\]]*)\]\(([^)\s]+)\)/g;

/** Every `[label](url)` in a value; plain text without links becomes one link with no url. */
export function deliveryLinks(value: string): DeliveryLink[] {
  const out: DeliveryLink[] = [];
  for (const m of value.matchAll(LINK)) out.push({ label: m[1]!.trim(), url: m[2]! });
  if (out.length === 0 && value.trim()) out.push({ label: value.trim(), url: null });
  return out;
}

function parsePr(raw: string): DeliveryPr {
  const link = [...raw.matchAll(LINK)][0];
  const label = link ? link[1]!.trim() : raw.trim();
  const url = link ? link[2]! : null;
  const rest = (link ? raw.replace(link[0], ' ') : raw).toLowerCase();
  const num = /#(\d+)/.exec(label) ?? (url ? /\/pull\/(\d+)/.exec(url) : null) ?? /#(\d+)/.exec(raw);
  const state: PrState | null = /\bmerged\b/.test(rest)
    ? 'merged'
    : /\bdraft\b/.test(rest)
      ? 'draft'
      : /\bclosed\b/.test(rest)
        ? 'closed'
        : /\bopen\b/.test(rest)
          ? 'open'
          : null;
  const review: PrReview | null = /\bchanges[ -]requested\b/.test(rest) ? 'changes-requested' : /\bapproved\b/.test(rest) ? 'approved' : null;
  return { number: num ? Number(num[1]) : null, url, label, state, review, raw: raw.trim() };
}

/** The text of a milestone before its first ` · ` (or the whole text). */
export function milestoneShort(text: string): string {
  const cut = text.indexOf(' · ');
  return (cut >= 0 ? text.slice(0, cut) : text).trim();
}

/** Parses the body of a `## Delivery` section. Empty lines are skipped; a leading `- ` is allowed. */
export function parseDelivery(text: string): Delivery {
  const d: Delivery = { status: null, milestone: null, linear: [], prs: [], staging: null, production: null, next: null, extra: [] };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/^\s*[-*+][ \t]+/, '').trim();
    if (!line) continue;
    const m = /^([A-Za-z][\w &/-]*?)[ \t]*:[ \t]*(.*)$/.exec(line);
    if (!m) {
      d.extra.push({ label: '', value: line });
      continue;
    }
    const label = m[1]!.trim();
    const value = m[2]!.trim();
    switch (label.toLowerCase()) {
      case 'status':
        d.status = { label: value, tone: deliveryTone(value) };
        break;
      case 'milestone':
        d.milestone = { text: value, short: milestoneShort(value) };
        break;
      case 'linear':
        d.linear.push(...deliveryLinks(value));
        break;
      case 'pr':
      case 'prs':
        if (value) d.prs.push(parsePr(value));
        break;
      case 'staging':
        d.staging = { text: value, tone: envTone(value) };
        break;
      case 'production':
      case 'prod':
        d.production = { text: value, tone: envTone(value) };
        break;
      case 'next':
        d.next = value;
        break;
      default:
        d.extra.push({ label, value });
    }
  }
  return d;
}
