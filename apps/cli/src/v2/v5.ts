import { v2 as modelV2 } from '@agent-board/model';

/** Canonical read-only Brief filename at the mirror root. */
export const BRIEF_FILE = 'brief.md';

/** Reason reported when an agent or local save tries to edit or delete `brief.md`. */
export const BRIEF_READ_ONLY_WHY =
  'brief.md is read-only. Write a Brief draft to brief-attachments/workshop-brief-vN.md instead.';

/** Yjs maps that only people may write (never agents via CLI/inbox/files). */
export const PEOPLE_ONLY_V5_MAPS = [
  'approvals',
  'brief',
  'sectionConfirms',
  'confirms',
  'partAgreements',
  'agreements',
  'sourceChecks',
  'checks',
  'assumptions',
  'storyRequests',
  'v5Brief',
  'v5Confirms',
  'v5Agreements',
  'v5Checks',
  'v5Assumptions',
  'v5StoryRequests',
] as const;

const PEOPLE_ONLY_MAP_SET = new Set<string>(PEOPLE_ONLY_V5_MAPS.map((m) => m.toLowerCase()));

const PEOPLE_ONLY_INTENT_KINDS = new Set<string>([
  'approve',
  'confirm',
  'confirm-section',
  'agree',
  'agree-part',
  'agree-plan',
  'check-source',
  'uncheck-source',
  'assume',
  'assume-question',
  'request-story-update',
  'adopt-draft',
  'accept-proposal',
  'dismiss-proposal',
  'edit-section',
]);

const STORY_FILE_RE = /^story-v([1-9]\d{0,7})\.md$/;

/** True when a `v5.ts` function threw its pre-lane-A stub error. */
export function isV5NotImplemented(err: unknown): boolean {
  return err instanceof Error && /^v5: .+ not implemented yet \(lane A\)$/.test(err.message);
}

/** True when `name` is a people-only Yjs map that agents must never write. */
export function isPeopleOnlyMap(name: string): boolean {
  return PEOPLE_ONLY_MAP_SET.has(name.trim().toLowerCase());
}

/**
 * Returns a rejection reason if an inbox intent attempts to write a people-only record
 * (section confirms, part agreements, source checks, assumptions, story requests, approvals,
 * or canonical Brief edits), or `null` if it is not a people-only intent.
 */
export function peopleOnlyIntentRefusal(v: unknown): string | null {
  if (!v || typeof v !== 'object') return null;
  const obj = v as Record<string, unknown>;
  const kind = typeof obj.kind === 'string' ? obj.kind.trim().toLowerCase() : '';
  if (kind && PEOPLE_ONLY_INTENT_KINDS.has(kind)) {
    return `Refused agent intent "${kind}": only people can write to people-only signed maps.`;
  }
  const map = typeof obj.map === 'string' ? obj.map.trim() : '';
  if (map && isPeopleOnlyMap(map)) {
    return `Refused agent write to people-only map "${map}": only people can modify it.`;
  }
  return null;
}

/** Parses `story-vN.md` and returns N, or null if not a story file name. */
export function storyVersionFromName(name: string): number | null {
  const m = STORY_FILE_RE.exec(name);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) ? n : null;
}

/** True when `name` matches `story-vN.md`. */
export function isStoryFileName(name: string): boolean {
  return storyVersionFromName(name) !== null;
}

/** Returns the canonical Brief markdown when a Brief exists (`version > 0`), or null. */
export function canonicalBriefMarkdown(state: modelV2.WithV5): string | null {
  try {
    const v5 = modelV2.v5State(state);
    if (v5.brief.version <= 0) return null;
    const md = modelV2.briefMarkdown(state);
    return md || null;
  } catch (err) {
    if (isV5NotImplemented(err)) return null;
    throw err;
  }
}

/** Returns the current Brief version (`0` if none yet or lane A not merged yet). */
export function currentBriefVersion(state: modelV2.WithV5): number {
  try {
    return modelV2.v5State(state).brief.version;
  } catch (err) {
    if (isV5NotImplemented(err)) return 0;
    throw err;
  }
}

/**
 * Returns `brief-attachments/<name>` paths for Checked Workshop sources only.
 * Falls back to non-draft, non-story epic attachments only while lane A's `sources()` is a stub.
 */
export function checkedSourcePaths(state: modelV2.WithV5, opts?: { imagesOnly?: boolean }): string[] {
  const imagesOnly = opts?.imagesOnly === true;
  try {
    return modelV2
      .sources(state)
      .filter((s) => s.status === 'Checked' && (!imagesOnly || s.file.mime.startsWith('image/')))
      .map((s) => `brief-attachments/${s.file.name}`);
  } catch (err) {
    if (!isV5NotImplemented(err)) throw err;
    return modelV2
      .attachmentsFor(state, 'epic')
      .filter(
        (a) =>
          !modelV2.briefVersion(a) &&
          !isStoryFileName(a.name) &&
          (!imagesOnly || a.mime.startsWith('image/')),
      )
      .map((a) => `brief-attachments/${a.name}`);
  }
}

/** Returns the next unused `story-vN.md` filename for `brief-attachments/`. */
export function nextStoryName(state: modelV2.WithV5): string {
  const names = new Set(modelV2.attachmentsFor(state, 'epic').map((a) => a.name));
  let version = 1;
  try {
    const latest = modelV2.stories(state)[0];
    if (latest) version = latest.version + 1;
  } catch (err) {
    if (!isV5NotImplemented(err)) throw err;
    for (const name of names) {
      const n = storyVersionFromName(name);
      if (n !== null && n >= version) version = n + 1;
    }
  }
  while (names.has(`story-v${version}.md`)) version++;
  return `story-v${version}.md`;
}

/**
 * Open `StoryRequest` records addressed to `owner`'s agent: requests from `owner` that have not
 * been followed by an agent reply from `owner`'s agent in `'epic'`.
 */
export function openStoryRequests(state: modelV2.WithV5, owner: string): modelV2.StoryRequest[] {
  let requests: modelV2.StoryRequest[];
  try {
    requests = modelV2.v5State(state).storyRequests;
  } catch (err) {
    if (isV5NotImplemented(err)) return [];
    throw err;
  }
  if (!requests.length) return [];

  let lastAgentEpicReplyAt = -1;
  for (const m of state.messages) {
    if (m.thread === 'epic' && m.by === owner && m.byAgent && m.at > lastAgentEpicReplyAt) {
      lastAgentEpicReplyAt = m.at;
    }
  }

  return requests
    .filter((r) => r.by === owner && r.at > lastAgentEpicReplyAt)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
