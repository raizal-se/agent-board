import { dirname, join } from 'node:path';
import type * as Y from 'yjs';
import { v2 as formatsV2 } from '@agent-board/formats';
import { v2 as modelV2 } from '@agent-board/model';
import { nodeMirrorFs, taskDirName, type MirrorFs } from './mirror';

export type V2SealKind = 'version' | 'lease';

/**
 * Injected signer matching Track B's `signV2(doc, device, kind, record)`.
 * Parent wires the real `signV2` after Track B merges.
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
 * Swappable claim and lease check (Defaults 4 and 5 in docs/plan/v2.md).
 * Kept behind this function so it can be swapped for Track A's rules once A1 merges.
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
  result: 'version' | 'new-component' | 'put-back' | 'summary' | 'proposal' | 'brief' | 'ignored';
  why?: string;
  componentId?: string;
  versionId?: string;
  messageId?: string;
  problems?: string[];
  renamed?: boolean;
  gone?: boolean;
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
  if (/\.html?$/i.test(file)) return 'page';
  if (/\.mmd$/i.test(file)) return 'diagram';
  if (/\.(md|markdown)$/i.test(file)) return 'markdown';
  return null;
}

function titleFromContent(file: string, type: modelV2.ComponentType, text: string): string {
  if (type === 'markdown') {
    const h = /^#[ \t]+(.+?)[ \t]*#*[ \t]*$/m.exec(text);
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

function findTaskForDir(state: modelV2.EpicState, dir: string): modelV2.Task | undefined {
  const exact = state.tasks.find((t) => taskDirName(t) === dir);
  if (exact) return exact;
  const numMatch = /^(\d+)-/.exec(dir);
  if (numMatch) {
    const num = Number(numMatch[1]);
    return state.tasks.find((t) => t.number === num);
  }
  return undefined;
}

/**
 * Default claim and lease rules (docs/plan/v2.md Defaults 4 and 5):
 * - If another person holds a lease on the component: refuse with "Waiting its turn: <person>'s agent is changing <title>".
 * - If `me.person` has an `agent-working` thread on this task: allowed on any component in the task, attributed to that thread.
 * - Without a claim: allowed for new components, or on components authored by `me.person`'s agent while nobody else holds an active claim touching them.
 */
export function checkEditPermission(
  state: modelV2.EpicState,
  component: modelV2.Component | null,
  me: V2Actor,
  taskId: string,
): EditPermission {
  if (component) {
    const lease = state.leases[component.id];
    if (lease && lease.person !== me.person) {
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

function restoreComponentFile(
  fs: MirrorFs,
  root: string,
  relPath: string,
  head: modelV2.Version | undefined,
): void {
  const abs = join(root, relPath);
  if (!head || head.gone) {
    if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
    return;
  }
  fs.mkdirSync(dirname(abs), { recursive: true });
  fs.writeFileSync(abs, head.text, 'utf8');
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
  if (existing && existing.person === me.person && existing.thread === threadId) return;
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

/**
 * Turns a file save inside `root` into the matching v2 document write (`brief`, `proposal`,
 * `summary`, `version`, or `new-component`), or puts the file back from the board if blocked
 * by lease or claim rules (`put-back`).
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

  if (rel === 'epic.md') {
    const parsed = formatsV2.parseEpicFile(text);
    const current = modelV2.readEpic(doc).epic;
    if (
      !current ||
      current.title !== parsed.title ||
      current.problem !== parsed.problem ||
      current.goal !== parsed.goal ||
      current.limits !== parsed.limits
    ) {
      doc.transact(() => {
        const e = modelV2.epicMap(doc);
        if (parsed.title) e.set('title', parsed.title);
        e.set('problem', parsed.problem);
        e.set('goal', parsed.goal);
        e.set('limits', parsed.limits);
      });
    }
    return { result: 'brief', ...(parsed.problems.length ? { problems: parsed.problems } : {}) };
  }

  if (rel === 'proposal.md') {
    const parsed = formatsV2.parseProposal(text);
    const state = modelV2.readEpic(doc);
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
  const state = modelV2.readEpic(doc);
  const task = findTaskForDir(state, dir);
  if (!task) return { result: 'ignored' };

  if (file === 'summary.md') {
    const parsed = formatsV2.parseSummary(text);
    const existing = state.summaries[task.id];
    const nextHash = modelV2.summaryHash(parsed);
    if (!existing || existing.hash !== nextHash) {
      modelV2.setSummary(doc, {
        task: task.id,
        goal: parsed.goal,
        decided: parsed.decided,
        open: parsed.open,
        doneWhen: parsed.doneWhen,
        size: parsed.size,
        by: me.person,
        at,
      });
    }
    return { result: 'summary', ...(parsed.problems.length ? { problems: parsed.problems } : {}) };
  }

  const type = componentTypeOf(file);
  if (!type) return { result: 'ignored' };

  const existing = state.components.find((c) => c.task === task.id && c.file === file) ?? null;

  if (existing) {
    const head = state.versions[existing.head];
    if (head && !head.gone && head.text === text) {
      return { result: 'version', componentId: existing.id, versionId: existing.head };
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
    const abs = join(root, rel);
    if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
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

  const slash = rel.indexOf('/');
  if (slash <= 0 || rel.indexOf('/', slash + 1) !== -1) return { result: 'ignored' };
  const dir = rel.slice(0, slash);
  const file = rel.slice(slash + 1);
  if (file === 'summary.md' || !componentTypeOf(file)) return { result: 'ignored' };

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

/**
 * Stateful file event tracker for a watched v2 folder.
 * Holds unlinks for `renameWindowMs` (default 1000 ms): if a new file with the same content hash
 * appears in the same task within that window, it renames the existing component instead of
 * creating a `gone` version + new component.
 */
export class V2FileTracker {
  private readonly pending = new Map<string, PendingDelete>();
  private readonly windowMs: number;

  constructor(
    private readonly doc: Y.Doc,
    private readonly root: string,
    private readonly me: V2Actor,
    private readonly opts: SaveOptions & { renameWindowMs?: number } = {},
  ) {
    this.windowMs = opts.renameWindowMs ?? 1000;
  }

  save(path: string, text: string): SaveOutcome {
    const rel = normalizeRel(path);
    const slash = rel.indexOf('/');
    if (slash > 0 && rel.indexOf('/', slash + 1) === -1) {
      const dir = rel.slice(0, slash);
      const file = rel.slice(slash + 1);
      const type = componentTypeOf(file);
      if (file !== 'summary.md' && type) {
        const state = modelV2.readEpic(this.doc);
        const task = findTaskForDir(state, dir);
        if (task && !state.components.some((c) => c.task === task.id && c.file === file)) {
          const hash = shortHash(text);
          const match = [...this.pending.values()].find((p) => p.taskId === task.id && p.hash === hash);
          if (match) {
            clearTimeout(match.timer);
            this.pending.delete(match.componentId);
            const comp = state.components.find((c) => c.id === match.componentId);
            if (comp) {
              const check = this.opts.canEdit ?? checkEditPermission;
              const perm = check(state, comp, this.me, task.id);
              const at = (this.opts.now ?? Date.now)();
              if (!perm.ok) {
                const fs = this.opts.fs ?? nodeMirrorFs;
                const newAbs = join(this.root, rel);
                if (fs.existsSync(newAbs)) fs.rmSync(newAbs, { force: true });
                restoreComponentFile(fs, this.root, match.relPath, state.versions[comp.head]);
                this.opts.onPutBack?.({
                  path: rel,
                  component: comp.id,
                  title: comp.title,
                  why: perm.why,
                  at,
                });
                return { result: 'put-back', why: perm.why, componentId: comp.id };
              }
              modelV2.renameComponent(this.doc, comp.id, { file, by: this.me.person, at });
              return { result: 'version', componentId: comp.id, versionId: comp.head, renamed: true };
            }
          }
        }
      }
    }
    return onFileSaved(this.doc, this.root, rel, text, this.me, this.opts);
  }

  unlink(path: string): void {
    const rel = normalizeRel(path);
    const slash = rel.indexOf('/');
    if (slash <= 0 || rel.indexOf('/', slash + 1) !== -1) return;
    const dir = rel.slice(0, slash);
    const file = rel.slice(slash + 1);
    if (file === 'summary.md' || !componentTypeOf(file)) return;

    const state = modelV2.readEpic(this.doc);
    const task = findTaskForDir(state, dir);
    if (!task) return;
    const comp = state.components.find((c) => c.task === task.id && c.file === file);
    if (!comp || this.pending.has(comp.id)) return;
    const head = state.versions[comp.head];
    if (!head || head.gone) return;

    const timer = setTimeout(() => {
      this.pending.delete(comp.id);
      onFileDeleted(this.doc, this.root, rel, this.me, this.opts);
    }, this.windowMs);

    this.pending.set(comp.id, {
      relPath: rel,
      taskId: task.id,
      componentId: comp.id,
      hash: head.hash,
      timer,
    });
  }

  dispose(): void {
    for (const p of this.pending.values()) clearTimeout(p.timer);
    this.pending.clear();
  }
}
