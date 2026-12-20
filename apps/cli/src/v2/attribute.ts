import { dirname } from 'node:path';
import type * as Y from 'yjs';
import { v2 as formatsV2 } from '@agent-board/formats';
import { v2 as modelV2 } from '@agent-board/model';
import {
  isSafeComponentFile,
  mirrorDigest,
  nodeMirrorFs,
  parseAttachmentRelPath,
  readMirrorManifest,
  resolveWithinRoot,
  taskDirName,
  type MirrorFs,
} from './mirror';
import { BRIEF_FILE, BRIEF_READ_ONLY_WHY, canonicalBriefMarkdown } from './v5';

export type V2SealKind = 'version' | 'lease' | 'rename';

/**
 * Injected signer matching Track B's `signV2(doc, device, kind, record)`.
 * Parent wires the real `signV2` / `autoSignV2` after Track B merges.
 */
export type V2Seal = <T extends object>(kind: V2SealKind, record: T) => T;

export interface V2Actor {
  person: string;
  side?: modelV2.PersonSide;
  device?: string;
  /** Default true (saves from a watched folder are attributed to `<person>'s agent`). */
  byAgent?: boolean;
}

export interface PutBackEvent {
  path: string;
  component: string | null;
  title: string;
  why: string;
  at: number;
}

export type EditPermission =
  | { ok: true; thread: string | null }
  | { ok: false; why: string };

/**
 * Claim and lease check (Defaults 4 and 5 in docs/plan/v2.md), backed by Track A's `v2.can`.
 */
export type EditPermissionCheck = (
  state: modelV2.EpicState,
  component: modelV2.Component | null,
  me: V2Actor,
  taskId: string,
) => EditPermission;

export interface SaveOptions {
  fs?: MirrorFs;
  seal?: V2Seal;
  canEdit?: EditPermissionCheck;
  onPutBack?: (event: PutBackEvent) => void;
  now?: () => number;
}

export interface SaveOutcome {
  result: 'version' | 'new-component' | 'put-back' | 'summary' | 'proposal' | 'brief' | 'attachment' | 'ignored';
  why?: string;
  componentId?: string;
  versionId?: string;
  attachmentId?: string;
  messageId?: string;
  problems?: string[];
  renamed?: boolean;
  gone?: boolean;
  unchanged?: boolean;
}

/** Same 32-bit FNV-1a hash as `packages/model/src/hash.ts` (`shortHash`). */
function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function normalizeRel(path: string): string {
  return path.replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '');
}

function componentTypeOf(file: string): modelV2.ComponentType | null {
  if (/\.html$/i.test(file)) return 'page';
  if (/\.mmd$/i.test(file)) return 'diagram';
  if (/\.md$/i.test(file)) return 'markdown';
  return null;
}

function titleFromContent(file: string, type: modelV2.ComponentType, text: string): string {
  if (type === 'markdown') {
    const h = /^#[ \t]+(.+?)[ \t]*$/m.exec(text);
    if (h) return h[1]!.trim();
  } else if (type === 'page') {
    const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(text);
    const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(text);
    const raw = (h1?.[1] ?? titleTag?.[1] ?? '').replace(/<[^>]+>/g, '').trim();
    if (raw) return raw;
  }
  const stem = file.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return stem ? stem[0]!.toUpperCase() + stem.slice(1) : file;
}

/**
 * Exact canonical folder match (`NN-slug`). A deprecated task's folder matches nothing: its
 * saves, renames and deletes are not copied back into the doc (docs/v2-brief.md "Deprecated tasks").
 */
function findTaskForDir(state: modelV2.EpicState, dir: string): modelV2.Task | undefined {
  return state.tasks.find((t) => !t.deprecated && taskDirName(t) === dir);
}

function personActorFor(state: modelV2.EpicState, me: V2Actor): modelV2.Actor {
  const known = state.people.find((p) => p.name === me.person);
  const side: modelV2.PersonSide = me.side ?? known?.side ?? 'product';
  const hasAgent = known ? known.agent : side !== 'sales';
  return { person: me.person, side, hasAgent, isAgent: false };
}

/** True only while the lease's thread is still `agent-working` and claimed by `lease.person`. */
export function isLeaseActive(state: modelV2.EpicState, lease: modelV2.Lease): boolean {
  const thread = state.threads.find((t) => t.id === lease.thread);
  return !!thread && thread.state === 'agent-working' && thread.claim?.person === lease.person;
}

/**
 * Claim and lease rules (docs/plan/v2.md Defaults 4 and 5), using Track A's `v2.can`:
 * - Sales has no agent (`v2.can('ask-agent', ...)` fails) and cannot edit components.
 * - If another person holds an active lease on the component: refuse with
 *   "Waiting its turn: <person>'s agent is changing <title>".
 * - If `me.person` has an `agent-working` thread on this task: allowed on any component in the task.
 * - Without a claim: allowed for new components, or on components authored by `me.person`'s agent
 *   while nobody else holds an active claim touching them.
 */
export function checkEditPermission(
  state: modelV2.EpicState,
  component: modelV2.Component | null,
  me: V2Actor,
  taskId: string,
): EditPermission {
  const actor = personActorFor(state, me);
  const agentCheck = modelV2.can('ask-agent', actor, state);
  if (!agentCheck.ok) {
    return agentCheck;
  }

  if (component) {
    const lease = state.leases[component.id];
    if (lease && lease.person !== me.person && isLeaseActive(state, lease)) {
      return { ok: false, why: `Waiting its turn: ${lease.person}'s agent is changing ${component.title}` };
    }
  }

  const workingThreads = state.threads.filter(
    (t) => t.task === taskId && t.state === 'agent-working' && t.claim?.person === me.person,
  );
  const workingThread =
    (component ? workingThreads.find((t) => t.component === component.id) : undefined) ?? workingThreads[0] ?? null;

  if (workingThread) {
    return { ok: true, thread: workingThread.id };
  }

  if (!component) {
    return { ok: true, thread: null };
  }

  if (component.author !== me.person || !component.byAgent) {
    const ownerLabel = component.byAgent ? `${component.author}'s agent` : component.author;
    return {
      ok: false,
      why: `${component.title} was written by ${ownerLabel}. Pick up a thread to change it.`,
    };
  }

  const otherClaim = state.threads.find(
    (t) =>
      t.task === taskId &&
      t.claim !== null &&
      t.claim.person !== me.person &&
      (t.state === 'claimed' || t.state === 'agent-working') &&
      (t.component === component.id || t.component === null),
  );
  if (otherClaim) {
    return {
      ok: false,
      why: `${otherClaim.claim!.person} has a thread on ${component.title}. Wait until they finish.`,
    };
  }

  return { ok: true, thread: null };
}

function restoreTextFile(fs: MirrorFs, root: string, relPath: string, text: string | null): void {
  const abs = resolveWithinRoot(root, relPath);
  if (!abs) return;
  if (text === null) {
    if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
    return;
  }
  fs.mkdirSync(dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, 'utf8');
}

function restoreComponentFile(
  fs: MirrorFs,
  root: string,
  relPath: string,
  head: modelV2.Version | undefined,
): void {
  restoreTextFile(fs, root, relPath, head && !head.gone ? head.text : null);
}

function takeLeaseIfNeeded(
  doc: Y.Doc,
  state: modelV2.EpicState,
  componentId: string,
  threadId: string | null,
  me: V2Actor,
  at: number,
  seal?: V2Seal,
): void {
  if (!threadId) return;
  const existing = state.leases[componentId];
  if (existing && existing.person === me.person && existing.thread === threadId && isLeaseActive(state, existing)) {
    return;
  }
  const baseLease: modelV2.Lease = {
    component: componentId,
    thread: threadId,
    person: me.person,
    at,
    ...(me.device !== undefined ? { device: me.device } : {}),
  };
  const sealed = seal ? seal('lease', baseLease) : baseLease;
  modelV2.setLease(doc, sealed);
}

function restoreBytesFile(fs: MirrorFs, root: string, relPath: string, data: Buffer | null): void {
  const abs = resolveWithinRoot(root, relPath);
  if (!abs) return;
  if (data === null) {
    if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
    return;
  }
  fs.mkdirSync(dirname(abs), { recursive: true });
  if (fs.writeFileBuffer) fs.writeFileBuffer(abs, data);
  else fs.writeFileSync(abs, data.toString('utf8'), 'utf8');
}

function attachmentBytes(att: modelV2.Attachment | undefined): Buffer | null {
  if (!att) return null;
  return att.encoding === 'base64' ? Buffer.from(att.content, 'base64') : Buffer.from(att.content, 'utf8');
}

function isEchoFromMirror(root: string, rel: string, data: string | Uint8Array, fs: MirrorFs): boolean {
  const manifest = readMirrorManifest(root, fs);
  return manifest.files[rel] === mirrorDigest(data);
}

/**
 * Turns a file save in `brief-attachments/<name>` or `NN-task-slug/attachments/<name>` into an
 * attachment write on the Yjs doc, or restores the file if refused by size/type/permission rules.
 */
export function onAttachmentSaved(
  doc: Y.Doc,
  root: string,
  path: string,
  data: string | Buffer,
  me: V2Actor,
  opts: SaveOptions = {},
): SaveOutcome {
  const rel = normalizeRel(path);
  const parsed = parseAttachmentRelPath(rel);
  if (!parsed) return { result: 'ignored' };

  const fs = opts.fs ?? nodeMirrorFs;
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : data;
  const now = opts.now ?? Date.now;
  const at = now();
  const byAgent = me.byAgent ?? true;

  if (isEchoFromMirror(root, rel, buf, fs)) {
    return { result: 'ignored', unchanged: true };
  }

  const state = modelV2.readEpic(doc);
  let target: string;
  if (parsed.kind === 'brief') {
    target = 'epic';
  } else {
    const task = findTaskForDir(state, parsed.taskDir);
    if (!task) return { result: 'ignored' };
    target = task.id;
  }

  const existing = state.attachments.find(
    (a) => a.target === target && a.name.toLowerCase() === parsed.name.toLowerCase(),
  );

  const check = modelV2.validateAttachment({ name: parsed.name, size: buf.length });
  if (!check.ok) {
    restoreBytesFile(fs, root, rel, attachmentBytes(existing));
    opts.onPutBack?.({ path: rel, component: null, title: parsed.name, why: check.why, at });
    return { result: 'put-back', why: check.why };
  }

  const personActor = personActorFor(state, me);
  const perm = modelV2.can(
    parsed.kind === 'brief' ? 'attach-brief' : 'attach-summary',
    personActor,
    parsed.kind === 'brief' ? state : { ...state, task: target },
  );
  if (!perm.ok) {
    restoreBytesFile(fs, root, rel, attachmentBytes(existing));
    opts.onPutBack?.({ path: rel, component: null, title: parsed.name, why: perm.why, at });
    return { result: 'put-back', why: perm.why };
  }

  const content = check.encoding === 'utf8' ? buf.toString('utf8') : buf.toString('base64');
  if (existing) {
    if (existing.content === content && existing.encoding === check.encoding) {
      return { result: 'attachment', attachmentId: existing.id, unchanged: true };
    }
    modelV2.updateAttachmentContent(doc, existing.id, {
      content,
      size: buf.length,
      encoding: check.encoding,
      addedBy: me.person,
      byAgent,
      addedAt: at,
    });
    return { result: 'attachment', attachmentId: existing.id };
  }

  const attachmentId = modelV2.addAttachment(doc, {
    target,
    name: parsed.name,
    mime: check.mime,
    size: buf.length,
    encoding: check.encoding,
    content,
    addedBy: me.person,
    byAgent,
    addedAt: at,
  });
  return { result: 'attachment', attachmentId };
}

/** Removes an attachment when its mirrored file is deleted locally (or restores if refused). */
export function onAttachmentDeleted(
  doc: Y.Doc,
  root: string,
  path: string,
  me: V2Actor,
  opts: SaveOptions = {},
): SaveOutcome {
  const rel = normalizeRel(path);
  const parsed = parseAttachmentRelPath(rel);
  if (!parsed) return { result: 'ignored' };

  const fs = opts.fs ?? nodeMirrorFs;
  const now = opts.now ?? Date.now;
  const at = now();
  const state = modelV2.readEpic(doc);

  let target: string;
  if (parsed.kind === 'brief') {
    target = 'epic';
  } else {
    const task = findTaskForDir(state, parsed.taskDir);
    if (!task) return { result: 'ignored' };
    target = task.id;
  }

  const existing = state.attachments.find(
    (a) => a.target === target && a.name.toLowerCase() === parsed.name.toLowerCase(),
  );
  if (!existing) return { result: 'ignored' };

  const personActor = personActorFor(state, me);
  const perm = modelV2.can(
    parsed.kind === 'brief' ? 'attach-brief' : 'attach-summary',
    personActor,
    parsed.kind === 'brief' ? state : { ...state, task: target },
  );
  if (!perm.ok) {
    restoreBytesFile(fs, root, rel, attachmentBytes(existing));
    opts.onPutBack?.({ path: rel, component: null, title: existing.name, why: perm.why, at });
    return { result: 'put-back', why: perm.why };
  }

  modelV2.removeAttachment(doc, existing.id);
  return { result: 'attachment', attachmentId: existing.id, gone: true };
}

/**
 * Turns a file save inside `root` into the matching v2 document write (`brief`, `proposal`,
 * `summary`, `version`, or `new-component`), or puts the file back from the board if refused
 * by `v2.can`, lease, or claim rules (`put-back`).
 */
export function onFileSaved(
  doc: Y.Doc,
  root: string,
  path: string,
  text: string,
  me: V2Actor,
  opts: SaveOptions = {},
): SaveOutcome {
  const rel = normalizeRel(path);
  const fs = opts.fs ?? nodeMirrorFs;
  const check = opts.canEdit ?? checkEditPermission;
  const now = opts.now ?? Date.now;
  const at = now();
  const byAgent = me.byAgent ?? true;

  if (rel === BRIEF_FILE) {
    const state = modelV2.readEpic(doc);
    const briefMd = canonicalBriefMarkdown(state);
    if (briefMd === null) return { result: 'ignored' };
    restoreTextFile(fs, root, rel, briefMd);
    opts.onPutBack?.({ path: rel, component: null, title: 'Brief', why: BRIEF_READ_ONLY_WHY, at });
    return { result: 'put-back', why: BRIEF_READ_ONLY_WHY };
  }

  // Never echo back text that the mirror just wrote.
  if (isEchoFromMirror(root, rel, text, fs)) {
    return { result: 'ignored', unchanged: true };
  }

  const state = modelV2.readEpic(doc);
  const personActor = personActorFor(state, me);

  if (rel === BRIEF_FILE) {
    restoreTextFile(fs, root, rel, canonicalBriefMarkdown(state));
    opts.onPutBack?.({ path: rel, component: null, title: 'Brief', why: BRIEF_READ_ONLY_WHY, at });
    return { result: 'put-back', why: BRIEF_READ_ONLY_WHY };
  }

  if (rel === 'epic.md') {
    const perm = modelV2.can('edit-summary', personActor, state);
    if (!perm.ok) {
      restoreTextFile(fs, root, rel, state.epic ? formatsV2.formatEpicFile(state.epic) : null);
      opts.onPutBack?.({ path: rel, component: null, title: 'Epic brief', why: perm.why, at });
      return { result: 'put-back', why: perm.why };
    }
    const parsed = formatsV2.parseEpicFile(text);
    const current = state.epic;

    // T1.2: Only a person can mark an item as fact or decision. Refuse agent files that do so.
    if (byAgent) {
      const planSections: [boolean, string, string][] = [
        [parsed.present.problem, parsed.problem, current?.problem ?? ''],
        [parsed.present.goal, parsed.goal, current?.goal ?? ''],
        [parsed.present.successCriteria, parsed.successCriteria, current?.successCriteria ?? ''],
        [parsed.present.context, parsed.context, current?.context ?? ''],
        [parsed.present.scopeIn, parsed.scopeIn, current?.scopeIn ?? ''],
        [parsed.present.limits, parsed.limits, current?.limits ?? ''],
        [parsed.present.approach, parsed.approach, current?.approach ?? ''],
        [parsed.present.uncertainty, parsed.uncertainty, current?.uncertainty ?? ''],
      ];
      const incomingItems = planSections
        .filter(([present]) => present)
        .flatMap(([, incoming]) => modelV2.extractMarkdownListItems(incoming));
      const existingItems = planSections.flatMap(([, , existing]) => modelV2.extractMarkdownListItems(existing));
      const disallowed = modelV2.findDisallowedAgentProvenance(incomingItems, existingItems);
      if (disallowed.length > 0) {
        const why = 'Only a person can mark an item as fact or decision.';
        restoreTextFile(fs, root, rel, current ? formatsV2.formatEpicFile(current) : null);
        opts.onPutBack?.({ path: rel, component: null, title: 'Epic brief', why, at });
        return { result: 'put-back', why };
      }
    }

    const tagSection = (incoming: string, existing: string) =>
      byAgent ? modelV2.tagUntaggedAgentMarkdownListItems(incoming, existing) : incoming;

    const nextTitle = parsed.present.title ? parsed.title : (current?.title ?? '');
    const nextProblem = parsed.present.problem ? tagSection(parsed.problem, current?.problem ?? '') : (current?.problem ?? '');
    const nextGoal = parsed.present.goal ? tagSection(parsed.goal, current?.goal ?? '') : (current?.goal ?? '');
    const nextLimits = parsed.present.limits ? tagSection(parsed.limits, current?.limits ?? '') : (current?.limits ?? '');
    const nextSuccessCriteria = parsed.present.successCriteria
      ? tagSection(parsed.successCriteria.trim(), current?.successCriteria ?? '')
      : (current?.successCriteria ?? '');
    const nextContext = parsed.present.context
      ? tagSection(parsed.context.trim(), current?.context ?? '')
      : (current?.context ?? '');
    const nextScopeIn = parsed.present.scopeIn
      ? tagSection(parsed.scopeIn.trim(), current?.scopeIn ?? '')
      : (current?.scopeIn ?? '');
    const nextApproach = parsed.present.approach
      ? tagSection(parsed.approach.trim(), current?.approach ?? '')
      : (current?.approach ?? '');
    const nextUncertainty = parsed.present.uncertainty
      ? tagSection(parsed.uncertainty.trim(), current?.uncertainty ?? '')
      : (current?.uncertainty ?? '');
    const nextCommitment = parsed.present.commitment ? parsed.commitment : current?.commitment;
    // Optional sections: stored trimmed, as `readEpic` gives them back.
    const nextStatus = parsed.present.status ? parsed.status.trim() : (current?.status ?? '');
    const nextEnvironments = parsed.present.environments ? parsed.environments.trim() : (current?.environments ?? '');
    const nextStorylines = parsed.present.storylines ? parsed.storylines.trim() : (current?.storylines ?? '');

    if (
      !current ||
      current.title !== nextTitle ||
      current.problem !== nextProblem ||
      current.goal !== nextGoal ||
      current.limits !== nextLimits ||
      (current.successCriteria ?? '') !== nextSuccessCriteria ||
      (current.context ?? '') !== nextContext ||
      (current.scopeIn ?? '') !== nextScopeIn ||
      (current.approach ?? '') !== nextApproach ||
      (current.uncertainty ?? '') !== nextUncertainty ||
      JSON.stringify(current.commitment ?? null) !== JSON.stringify(nextCommitment ?? null) ||
      (current.status ?? '') !== nextStatus ||
      (current.environments ?? '') !== nextEnvironments ||
      (current.storylines ?? '') !== nextStorylines
    ) {
      modelV2.setEpic(doc, {
        ...(parsed.present.title ? { title: nextTitle } : {}),
        ...(parsed.present.problem ? { problem: nextProblem } : {}),
        ...(parsed.present.goal ? { goal: nextGoal } : {}),
        ...(parsed.present.limits ? { limits: nextLimits } : {}),
        ...(parsed.present.successCriteria ? { successCriteria: nextSuccessCriteria } : {}),
        ...(parsed.present.context ? { context: nextContext } : {}),
        ...(parsed.present.scopeIn ? { scopeIn: nextScopeIn } : {}),
        ...(parsed.present.approach ? { approach: nextApproach } : {}),
        ...(parsed.present.uncertainty ? { uncertainty: nextUncertainty } : {}),
        ...(parsed.present.commitment ? { commitment: nextCommitment ?? null } : {}),
        ...(parsed.present.status ? { status: nextStatus } : {}),
        ...(parsed.present.environments ? { environments: nextEnvironments } : {}),
        ...(parsed.present.storylines ? { storylines: nextStorylines } : {}),
        by: me.person,
        byAgent,
        at,
      });
    }
    return { result: 'brief', ...(parsed.problems.length ? { problems: parsed.problems } : {}) };
  }

  if (rel === 'proposal.md') {
    const perm = modelV2.can('ask-agent', personActor, state);
    if (!perm.ok) {
      const latestProp = [...state.messages].reverse().find((m) => m.thread === 'epic' && m.proposal)?.proposal;
      restoreTextFile(fs, root, rel, latestProp ? formatsV2.formatProposal(latestProp) : null);
      opts.onPutBack?.({ path: rel, component: null, title: 'Proposal', why: perm.why, at });
      return { result: 'put-back', why: perm.why };
    }
    const parsed = formatsV2.parseProposal(text);
    const latestFromMe = [...state.messages]
      .reverse()
      .find((m) => m.thread === 'epic' && m.by === me.person && m.byAgent === byAgent && m.proposal);
    if (
      latestFromMe?.proposal &&
      JSON.stringify(latestFromMe.proposal.tasks) === JSON.stringify(parsed.tasks) &&
      JSON.stringify(latestFromMe.proposal.links) === JSON.stringify(parsed.links)
    ) {
      return {
        result: 'proposal',
        messageId: latestFromMe.id,
        ...(parsed.problems.length ? { problems: parsed.problems } : {}),
      };
    }
    const tCount = parsed.tasks.length;
    const lCount = parsed.links.length;
    const msgText = `I suggest ${tCount} ${tCount === 1 ? 'task' : 'tasks'} and ${lCount} ${lCount === 1 ? 'link' : 'links'}.`;
    const messageId = modelV2.addMessage(doc, {
      thread: 'epic',
      by: me.person,
      byAgent,
      to: 'thread',
      text: msgText,
      proposal: { tasks: parsed.tasks, links: parsed.links },
      at,
    });
    return {
      result: 'proposal',
      messageId,
      ...(parsed.problems.length ? { problems: parsed.problems } : {}),
    };
  }

  const slash = rel.indexOf('/');
  if (slash <= 0 || rel.indexOf('/', slash + 1) !== -1) {
    return { result: 'ignored' };
  }
  const dir = rel.slice(0, slash);
  const file = rel.slice(slash + 1);
  const task = findTaskForDir(state, dir);
  if (!task) return { result: 'ignored' };

  if (file === 'summary.md') {
    const perm = modelV2.can('edit-summary', personActor, state);
    if (!perm.ok) {
      const existing = state.summaries[task.id];
      restoreTextFile(fs, root, rel, existing ? formatsV2.formatSummary(existing, task.title) : null);
      opts.onPutBack?.({ path: rel, component: null, title: `${task.title} summary`, why: perm.why, at });
      return { result: 'put-back', why: perm.why };
    }
    const parsed = formatsV2.parseSummary(text);
    const existing = state.summaries[task.id];

    // T1.2: Only a person can mark an item as fact or decision. Refuse agent files that do so.
    if (byAgent) {
      const incomingItems = [
        ...(parsed.present.decided ? parsed.decided : []),
        ...(parsed.present.open ? parsed.open : []),
        ...(parsed.present.doneWhen ? parsed.doneWhen : []),
      ];
      const existingItems = [
        ...(existing?.decided ?? []),
        ...(existing?.open ?? []),
        ...(existing?.doneWhen ?? []),
      ];
      const disallowed = modelV2.findDisallowedAgentProvenance(incomingItems, existingItems);
      if (disallowed.length > 0) {
        const why = 'Only a person can mark an item as fact or decision.';
        restoreTextFile(fs, root, rel, existing ? formatsV2.formatSummary(existing, task.title) : null);
        opts.onPutBack?.({ path: rel, component: null, title: `${task.title} summary`, why, at });
        return { result: 'put-back', why };
      }
    }

    const tagList = (incoming: string[], prev: readonly string[]) =>
      byAgent ? modelV2.tagUntaggedAgentListItems(incoming, prev) : incoming;

    const nextSummary = {
      short: parsed.present.short ? parsed.short : (existing?.short ?? ''),
      goal: parsed.present.goal ? parsed.goal : (existing?.goal ?? ''),
      decided: parsed.present.decided ? tagList(parsed.decided, existing?.decided ?? []) : [...(existing?.decided ?? [])],
      open: parsed.present.open ? tagList(parsed.open, existing?.open ?? []) : [...(existing?.open ?? [])],
      doneWhen: parsed.present.doneWhen ? tagList(parsed.doneWhen, existing?.doneWhen ?? []) : [...(existing?.doneWhen ?? [])],
      size: parsed.present.size ? parsed.size : (existing?.size ?? null),
    };
    const nextHash = modelV2.summaryHash(nextSummary);
    // Delivery is not in the hash (a delivery update keeps approvals), so compare it on its own.
    const nextDelivery = parsed.present.delivery ? parsed.delivery.trim() : (existing?.delivery ?? '');
    if (!existing || existing.hash !== nextHash || (existing.delivery ?? '') !== nextDelivery) {
      modelV2.setSummary(doc, {
        task: task.id,
        ...nextSummary,
        delivery: nextDelivery,
        by: me.person,
        byAgent,
        at,
      });
    }
    return { result: 'summary', ...(parsed.problems.length ? { problems: parsed.problems } : {}) };
  }

  if (!isSafeComponentFile(file)) return { result: 'ignored' };
  const type = componentTypeOf(file);
  if (!type) return { result: 'ignored' };

  const existing = state.components.find((c) => c.task === task.id && c.file === file) ?? null;

  if (existing) {
    const head = state.versions[existing.head];
    if (head && !head.gone && head.text === text) {
      return { result: 'version', componentId: existing.id, versionId: existing.head, unchanged: true };
    }
    const perm = check(state, existing, me, task.id);
    if (!perm.ok) {
      restoreComponentFile(fs, root, rel, head);
      opts.onPutBack?.({ path: rel, component: existing.id, title: existing.title, why: perm.why, at });
      return { result: 'put-back', why: perm.why, componentId: existing.id };
    }
    const verId = modelV2.newId('v');
    const ver: modelV2.Version = {
      id: verId,
      component: existing.id,
      text,
      hash: shortHash(text),
      gone: false,
      prev: existing.head,
      by: me.person,
      byAgent,
      thread: perm.thread,
      undoOf: null,
      at,
      ...(me.device !== undefined ? { device: me.device } : {}),
    };
    const sealed = opts.seal ? opts.seal('version', ver) : ver;
    modelV2.addVersion(doc, {
      component: existing.id,
      text,
      gone: false,
      by: me.person,
      byAgent,
      thread: perm.thread,
      at,
      id: verId,
      device: sealed.device,
      sig: sealed.sig,
    });
    takeLeaseIfNeeded(doc, state, existing.id, perm.thread, me, at, opts.seal);
    return { result: 'version', componentId: existing.id, versionId: verId };
  }

  // New component
  const perm = check(state, null, me, task.id);
  if (!perm.ok) {
    restoreTextFile(fs, root, rel, null);
    opts.onPutBack?.({ path: rel, component: null, title: file, why: perm.why, at });
    return { result: 'put-back', why: perm.why };
  }

  const compId = modelV2.newId('c');
  const verId = modelV2.newId('v');
  const title = titleFromContent(file, type, text);
  const ver: modelV2.Version = {
    id: verId,
    component: compId,
    text,
    hash: shortHash(text),
    gone: false,
    prev: null,
    by: me.person,
    byAgent,
    thread: perm.thread,
    undoOf: null,
    at,
    ...(me.device !== undefined ? { device: me.device } : {}),
  };
  const sealed = opts.seal ? opts.seal('version', ver) : ver;
  modelV2.addComponent(doc, {
    task: task.id,
    type,
    title,
    file,
    text,
    by: me.person,
    byAgent,
    thread: perm.thread,
    at,
    id: compId,
    versionId: verId,
    device: sealed.device,
    sig: sealed.sig,
  });
  takeLeaseIfNeeded(doc, state, compId, perm.thread, me, at, opts.seal);
  return { result: 'new-component', componentId: compId, versionId: verId };
}

/**
 * Turns a deleted component file into a `gone` version (or puts the file back if blocked).
 */
export function onFileDeleted(
  doc: Y.Doc,
  root: string,
  path: string,
  me: V2Actor,
  opts: SaveOptions = {},
): SaveOutcome {
  const rel = normalizeRel(path);
  const fs = opts.fs ?? nodeMirrorFs;
  const check = opts.canEdit ?? checkEditPermission;
  const now = opts.now ?? Date.now;
  const at = now();
  const byAgent = me.byAgent ?? true;

  if (rel === BRIEF_FILE) {
    const state = modelV2.readEpic(doc);
    const briefMd = canonicalBriefMarkdown(state);
    if (briefMd === null) return { result: 'ignored' };
    restoreTextFile(fs, root, rel, briefMd);
    opts.onPutBack?.({ path: rel, component: null, title: 'Brief', why: BRIEF_READ_ONLY_WHY, at });
    return { result: 'put-back', why: BRIEF_READ_ONLY_WHY };
  }

  const slash = rel.indexOf('/');
  if (slash <= 0 || rel.indexOf('/', slash + 1) !== -1) return { result: 'ignored' };
  const dir = rel.slice(0, slash);
  const file = rel.slice(slash + 1);
  if (!isSafeComponentFile(file) || !componentTypeOf(file)) return { result: 'ignored' };

  const state = modelV2.readEpic(doc);
  const task = findTaskForDir(state, dir);
  if (!task) return { result: 'ignored' };

  const existing = state.components.find((c) => c.task === task.id && c.file === file);
  if (!existing) return { result: 'ignored' };

  const head = state.versions[existing.head];
  if (!head || head.gone) return { result: 'ignored' };

  const perm = check(state, existing, me, task.id);
  if (!perm.ok) {
    restoreComponentFile(fs, root, rel, head);
    opts.onPutBack?.({ path: rel, component: existing.id, title: existing.title, why: perm.why, at });
    return { result: 'put-back', why: perm.why, componentId: existing.id };
  }

  const verId = modelV2.newId('v');
  const ver: modelV2.Version = {
    id: verId,
    component: existing.id,
    text: '',
    hash: shortHash(''),
    gone: true,
    prev: existing.head,
    by: me.person,
    byAgent,
    thread: perm.thread,
    undoOf: null,
    at,
    ...(me.device !== undefined ? { device: me.device } : {}),
  };
  const sealed = opts.seal ? opts.seal('version', ver) : ver;
  modelV2.addVersion(doc, {
    component: existing.id,
    text: '',
    gone: true,
    by: me.person,
    byAgent,
    thread: perm.thread,
    at,
    id: verId,
    device: sealed.device,
    sig: sealed.sig,
  });
  takeLeaseIfNeeded(doc, state, existing.id, perm.thread, me, at, opts.seal);
  return { result: 'version', componentId: existing.id, versionId: verId, gone: true };
}

interface PendingDelete {
  relPath: string;
  taskId: string;
  componentId: string;
  hash: string;
  timer: ReturnType<typeof setTimeout>;
}

interface PendingAdd {
  relPath: string;
  file: string;
  taskId: string;
  text: string;
  hash: string;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Stateful file event tracker for a watched v2 folder.
 * Buffers both `unlink` and potential-rename `add` events for `renameWindowMs` (default 1000 ms),
 * so renames are detected whether chokidar emits `unlink` before `add` or `add` before `unlink`.
 */
export class V2FileTracker {
  private readonly pendingDeletes = new Map<string, PendingDelete>();
  private readonly pendingAdds = new Map<string, PendingAdd>();
  private readonly windowMs: number;

  constructor(
    private readonly doc: Y.Doc,
    private readonly root: string,
    private readonly me: V2Actor,
    private readonly opts: SaveOptions & { renameWindowMs?: number } = {},
  ) {
    this.windowMs = opts.renameWindowMs ?? 1000;
  }

  private performRename(
    state: modelV2.EpicState,
    comp: modelV2.Component,
    oldRel: string,
    newRel: string,
    newFile: string,
  ): SaveOutcome {
    const check = this.opts.canEdit ?? checkEditPermission;
    const perm = check(state, comp, this.me, comp.task);
    const at = (this.opts.now ?? Date.now)();
    if (!perm.ok) {
      const fs = this.opts.fs ?? nodeMirrorFs;
      restoreTextFile(fs, this.root, newRel, null);
      restoreComponentFile(fs, this.root, oldRel, state.versions[comp.head]);
      this.opts.onPutBack?.({
        path: newRel,
        component: comp.id,
        title: comp.title,
        why: perm.why,
        at,
      });
      return { result: 'put-back', why: perm.why, componentId: comp.id };
    }
    const renameRecord = {
      component: comp.id,
      file: newFile,
      by: this.me.person,
      at,
      ...(this.me.device !== undefined ? { device: this.me.device } : {}),
    };
    if (this.opts.seal) this.opts.seal('rename', renameRecord);
    modelV2.renameComponent(this.doc, comp.id, { file: newFile, by: this.me.person, at });
    return { result: 'version', componentId: comp.id, versionId: comp.head, renamed: true };
  }

  saveAttachment(path: string, data: Buffer | string): SaveOutcome {
    return onAttachmentSaved(this.doc, this.root, path, data, this.me, this.opts);
  }

  save(path: string, text: string): SaveOutcome {
    const rel = normalizeRel(path);
    if (parseAttachmentRelPath(rel)) {
      return onAttachmentSaved(this.doc, this.root, rel, text, this.me, this.opts);
    }
    const fs = this.opts.fs ?? nodeMirrorFs;
    if (isEchoFromMirror(this.root, rel, text, fs)) {
      return { result: 'ignored', unchanged: true };
    }

    // Cancel any earlier buffered add for the same path.
    const existingAdd = this.pendingAdds.get(rel);
    if (existingAdd) {
      clearTimeout(existingAdd.timer);
      this.pendingAdds.delete(rel);
    }

    const slash = rel.indexOf('/');
    if (slash > 0 && rel.indexOf('/', slash + 1) === -1) {
      const dir = rel.slice(0, slash);
      const file = rel.slice(slash + 1);
      if (isSafeComponentFile(file) && componentTypeOf(file)) {
        const state = modelV2.readEpic(this.doc);
        const task = findTaskForDir(state, dir);
        if (task && !state.components.some((c) => c.task === task.id && c.file === file)) {
          const hash = shortHash(text);

          // 1. Unlink arrived first -> rename immediately.
          const delMatch = [...this.pendingDeletes.values()].find(
            (p) => p.taskId === task.id && p.hash === hash,
          );
          if (delMatch) {
            clearTimeout(delMatch.timer);
            this.pendingDeletes.delete(delMatch.componentId);
            const comp = state.components.find((c) => c.id === delMatch.componentId);
            if (comp) {
              return this.performRename(state, comp, delMatch.relPath, rel, file);
            }
          }

          // 2. Add arrived before unlink: if a live component in this task has the same hash,
          // buffer briefly so a following unlink can pair into a rename.
          const sameHashComp = state.components.find((c) => {
            if (c.task !== task.id) return false;
            const head = state.versions[c.head];
            return !!head && !head.gone && head.hash === hash;
          });
          if (sameHashComp && this.windowMs > 0) {
            const timer = setTimeout(() => {
              this.pendingAdds.delete(rel);
              onFileSaved(this.doc, this.root, rel, text, this.me, this.opts);
            }, this.windowMs);
            this.pendingAdds.set(rel, { relPath: rel, file, taskId: task.id, text, hash, timer });
            return { result: 'ignored' };
          }
        }
      }
    }
    return onFileSaved(this.doc, this.root, rel, text, this.me, this.opts);
  }

  unlink(path: string): void {
    const rel = normalizeRel(path);
    if (rel === BRIEF_FILE) {
      onFileDeleted(this.doc, this.root, rel, this.me, this.opts);
      return;
    }
    if (parseAttachmentRelPath(rel)) {
      onAttachmentDeleted(this.doc, this.root, rel, this.me, this.opts);
      return;
    }
    const slash = rel.indexOf('/');
    if (slash <= 0 || rel.indexOf('/', slash + 1) !== -1) return;
    const dir = rel.slice(0, slash);
    const file = rel.slice(slash + 1);
    if (!isSafeComponentFile(file) || !componentTypeOf(file)) return;

    const state = modelV2.readEpic(this.doc);
    const task = findTaskForDir(state, dir);
    if (!task) return;
    const comp = state.components.find((c) => c.task === task.id && c.file === file);
    if (!comp || this.pendingDeletes.has(comp.id)) return;
    const head = state.versions[comp.head];
    if (!head || head.gone) return;

    // If a matching add was buffered first (add-before-unlink), pair it into a rename now.
    const addMatch = [...this.pendingAdds.values()].find(
      (a) => a.taskId === task.id && a.hash === head.hash,
    );
    if (addMatch) {
      clearTimeout(addMatch.timer);
      this.pendingAdds.delete(addMatch.relPath);
      this.performRename(state, comp, rel, addMatch.relPath, addMatch.file);
      return;
    }

    const timer = setTimeout(() => {
      this.pendingDeletes.delete(comp.id);
      onFileDeleted(this.doc, this.root, rel, this.me, this.opts);
    }, this.windowMs);

    this.pendingDeletes.set(comp.id, {
      relPath: rel,
      taskId: task.id,
      componentId: comp.id,
      hash: head.hash,
      timer,
    });
  }

  dispose(): void {
    for (const p of this.pendingDeletes.values()) clearTimeout(p.timer);
    this.pendingDeletes.clear();
    for (const a of this.pendingAdds.values()) clearTimeout(a.timer);
    this.pendingAdds.clear();
  }
}
