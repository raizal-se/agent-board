import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { writeOwner } from '../agent-wait';
import { DOC_FILE, loadDoc, saveDoc, STATE_DIR } from '../store';
import { onFileDeleted, onFileSaved, V2FileTracker } from './attribute';
import { buildDeprecateIntent, deprecateInFolder, resolveTaskRef, restoreInFolder } from './deprecate';
import { applyInbox, clearBoardPid, INBOX_DIR, writeBoardPid } from './inbox';
import { DEPRECATED_MARKER_FILE, mirrorEpic, taskDirName } from './mirror';
import { replyToFolder } from './reply';
import { queueForFolder, v2AgentEvents, waitForV2Events, workingForFolder } from './wait-v2';

const BIN = resolve(import.meta.dirname, '../../bin/agent-board.mjs');
const temps: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ab-v2-deprecate-'));
  temps.push(dir);
  return dir;
}
afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

const ENG = 'Engineer';
const PM = 'Product lead';

/** One old task with a component, an agent-working thread with an open request, and two replacements. */
function board() {
  const dir = tempDir();
  const doc = modelV2.createEpicDoc({ title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null });
  const old = modelV2.addTask(doc, { title: 'Payment page', goal: 'Pay', by: PM, at: 1_000, id: 'old' });
  const a = modelV2.addTask(doc, { title: 'Card form', goal: 'Card', by: PM, at: 1_001, id: 'a' });
  const b = modelV2.addTask(doc, { title: 'Receipt', goal: 'Receipt', by: PM, at: 1_002, id: 'b' });
  modelV2.addLink(doc, { from: old, to: b, by: PM, byAgent: false, state: 'confirmed', id: 'l1' });
  const comp = modelV2.addComponent(doc, { task: old, type: 'markdown', title: 'Notes', file: 'notes.md', text: 'v1', by: ENG, byAgent: true, at: 1_100 });
  const th = modelV2.addThread(doc, { task: old, component: comp, anchor: null, by: PM, text: 'Add a field', at: 2_000 });
  modelV2.setClaim(doc, th, { person: ENG, device: 'd-1', at: 2_100 });
  modelV2.setThreadState(doc, th, 'agent-working');
  modelV2.addMessage(doc, { thread: th, by: ENG, byAgent: false, to: 'agent', text: 'Add the field.', at: 3_000 });
  writeOwner(dir, { name: ENG, side: 'engineering' });
  const file = join(dir, STATE_DIR, DOC_FILE);
  saveDoc(doc, file);
  return { dir, doc, file, old, a, b, comp, th };
}

const read = (file: string) => {
  const d = loadDoc(file);
  try {
    return modelV2.readEpic(d);
  } finally {
    d.destroy();
  }
};

describe('agent-board deprecate and restore', () => {
  it('resolves tasks by number, P-number, id, folder name and title', () => {
    const { file } = board();
    const s = read(file);
    expect(resolveTaskRef(s, '1').id).toBe('old');
    expect(resolveTaskRef(s, 'P2').id).toBe('a');
    expect(resolveTaskRef(s, '#3').id).toBe('b');
    expect(resolveTaskRef(s, 'b').id).toBe('b');
    expect(resolveTaskRef(s, '01-payment-page/').id).toBe('old');
    expect(resolveTaskRef(s, 'card form').id).toBe('a');
    expect(() => resolveTaskRef(s, '9')).toThrow('Task not found: 9');
  });

  it('deprecates directly, closes open requests, and restore clears the flag', () => {
    const { dir, file } = board();
    const r = deprecateInFolder(dir, { task: '1', by: PM, side: 'product', reason: 'Split in two', replacedBy: ['2', '3'] });
    expect(r.delivery).toBe('direct');
    expect(r.replacedBy.map((t) => t.number)).toEqual([2, 3]);
    let s = read(file);
    expect(s.tasks.find((t) => t.id === 'old')!.deprecated).toMatchObject({ by: PM, reason: 'Split in two', replacedBy: ['a', 'b'] });
    expect(modelV2.agentQueue(s, ENG)).toEqual([]);
    // Without --move-links the old link stays in the doc.
    expect(s.links.map((l) => l.id)).toEqual(['l1']);

    expect(() => deprecateInFolder(dir, { task: '1', by: PM, side: 'product' })).toThrow('already deprecated');
    restoreInFolder(dir, { task: '1', by: PM, side: 'product' });
    s = read(file);
    expect(s.tasks.find((t) => t.id === 'old')!.deprecated).toBeNull();
    expect(() => restoreInFolder(dir, { task: '1', by: PM, side: 'product' })).toThrow('is not deprecated');
  });

  it('moves links as proposals with --move-links, and refuses it without replacements', () => {
    const { dir, file } = board();
    expect(() => deprecateInFolder(dir, { task: '1', by: PM, side: 'product', moveLinks: true })).toThrow('--move-links needs --replaced-by');
    const r = deprecateInFolder(dir, { task: '1', by: PM, side: 'product', replacedBy: ['2', '3'], moveLinks: true });
    // old->b becomes a->b; b->b is a self-link and is skipped.
    expect(r.links.add.map((l) => `${l.from}->${l.to}`)).toEqual(['a->b']);
    expect(r.links.skipped.map((l) => l.why)).toEqual(['self-link']);
    expect(read(file).links.map((l) => `${l.from}->${l.to}:${l.state}`)).toEqual(['a->b:proposed']);
  });

  it('refuses sales, a replacement that is the task itself, and a deprecated replacement', () => {
    const { dir, file } = board();
    expect(() => deprecateInFolder(dir, { task: '1', by: 'Sales rep', side: 'sales' })).toThrow('You joined as sales');
    expect(() => buildDeprecateIntent(read(file), { task: '1', by: PM, side: 'product', replacedBy: ['1'] })).toThrow('cannot replace itself');
    deprecateInFolder(dir, { task: '2', by: PM, side: 'product' });
    expect(() => deprecateInFolder(dir, { task: '1', by: PM, side: 'product', replacedBy: ['2'] })).toThrow('deprecated too');
  });

  it('goes through the inbox when a board is running', () => {
    const { dir, file } = board();
    writeBoardPid(dir);
    try {
      const r = deprecateInFolder(dir, { task: '1', by: PM, side: 'product', replacedBy: ['2'] });
      expect(r.delivery).toBe('inbox');
      expect(readdirSync(join(dir, STATE_DIR, INBOX_DIR))).toHaveLength(1);
      const doc = loadDoc(file);
      expect(applyInbox(doc, dir)).toBe(1);
      expect(modelV2.readEpic(doc).tasks.find((t) => t.id === 'old')!.deprecated?.replacedBy).toEqual(['a']);
      saveDoc(doc, file);
      doc.destroy();
      restoreInFolder(dir, { task: '1', by: PM, side: 'product' });
      const doc2 = loadDoc(file);
      expect(applyInbox(doc2, dir)).toBe(1);
      expect(modelV2.readEpic(doc2).tasks.find((t) => t.id === 'old')!.deprecated).toBeNull();
      doc2.destroy();
    } finally {
      clearBoardPid(dir);
    }
  });

  it('runs from the CLI binary and documents both commands', () => {
    const { dir, file } = board();
    const outText = execFileSync(process.execPath, [BIN, 'deprecate', dir, '1', '--reason', 'Split', '--replaced-by', '2,3', '--move-links', '--side', 'product'], { encoding: 'utf8' });
    expect(outText).toContain('Deprecated task 1 · Payment page. Replaced by 2 · Card form, 3 · Receipt.');
    expect(outText).toContain('1 new proposal to confirm');
    expect(read(file).tasks.find((t) => t.id === 'old')!.deprecated?.reason).toBe('Split');
    expect(execFileSync(process.execPath, [BIN, 'restore', dir, '1', '--side', 'product'], { encoding: 'utf8' })).toContain('Restored task 1 · Payment page.');
    const help = execFileSync(process.execPath, [BIN, '--help'], { encoding: 'utf8' });
    expect(help).toContain('deprecate <folder> <task>');
    expect(help).toContain('restore <folder> <task>');
  });
});

describe('agents skip deprecated tasks', () => {
  it('wait and queue skip them', async () => {
    const { dir } = board();
    expect(queueForFolder(dir, ENG, 10_000).items).toHaveLength(1);
    deprecateInFolder(dir, { task: '1', by: PM, side: 'product' });
    expect(queueForFolder(dir, ENG, 10_000).items).toEqual([]);
    const r = await waitForV2Events({ folder: dir, owner: ENG, timeoutMs: 80, pollMs: 15, settleMs: 0 });
    expect(r.code).toBe(2);
  });

  it('wait skips undo events on a deprecated task', () => {
    const { doc, old, comp } = board();
    const head = modelV2.readEpic(doc).components.find((c) => c.id === comp)!.head;
    modelV2.addVersion(doc, { component: comp, text: 'v0', by: PM, byAgent: false, undoOf: head, at: 4_000 });
    expect(v2AgentEvents(modelV2.readEpic(doc), ENG).some((e) => e.kind === 'undo')).toBe(true);
    modelV2.deprecateTask(doc, old, { by: PM });
    expect(v2AgentEvents(modelV2.readEpic(doc), ENG)).toEqual([]);
  });

  it('reply and working refuse with copy naming the replacements', () => {
    const { dir, th } = board();
    deprecateInFolder(dir, { task: '1', by: PM, side: 'product', replacedBy: ['2', '3'] });
    // Put the thread back into agent-working, as if a stale agent still had it.
    const file = join(dir, STATE_DIR, DOC_FILE);
    const doc = loadDoc(file);
    modelV2.setThreadState(doc, th, 'agent-working');
    saveDoc(doc, file);
    doc.destroy();
    const why = 'Task 1 · Payment page is deprecated. Use 2 · Card form or 3 · Receipt instead.';
    expect(() => replyToFolder(dir, { thread: th, by: ENG, text: 'Done' })).toThrow(why);
    expect(() => workingForFolder(dir, { thread: th, owner: ENG })).toThrow(why);
  });

  it('the running board drops a queued reply when the task was deprecated after it was queued', () => {
    const { dir, file, old, th } = board();
    writeBoardPid(dir);
    try {
      replyToFolder(dir, { thread: th, by: ENG, text: 'Done' });
      const inbox = join(dir, STATE_DIR, INBOX_DIR);
      expect(readdirSync(inbox)).toHaveLength(1);
      // Deprecated in the browser before the board picked the reply up.
      const doc = loadDoc(file);
      modelV2.deprecateTask(doc, old, { by: PM });
      const before = modelV2.readEpic(doc).messages.length;
      const logs: string[] = [];
      expect(applyInbox(doc, dir, (l) => logs.push(l))).toBe(0);
      expect(modelV2.readEpic(doc).messages).toHaveLength(before);
      expect(readdirSync(inbox)).toHaveLength(0);
      expect(logs.join('\n')).toContain('Task 1 · Payment page is deprecated.');
      doc.destroy();
    } finally {
      clearBoardPid(dir);
    }
  });
});

describe('folder mirror of a deprecated task', () => {
  it('keeps the folder, writes DEPRECATED.md, and removes it on restore', () => {
    const { doc, old, a } = board();
    const root = tempDir();
    mirrorEpic(doc, root);
    const dir = taskDirName(modelV2.readEpic(doc).tasks.find((t) => t.id === old)!);
    const marker = join(root, dir, DEPRECATED_MARKER_FILE);
    expect(existsSync(marker)).toBe(false);

    modelV2.deprecateTask(doc, old, { by: PM, reason: 'Split in two', replacedBy: [a] });
    const res = mirrorEpic(doc, root);
    expect(res.written).toContain(`${dir}/${DEPRECATED_MARKER_FILE}`);
    expect(existsSync(join(root, dir, 'notes.md'))).toBe(true);
    const text = readFileSync(marker, 'utf8');
    expect(text).toContain('Reason: Split in two');
    expect(text).toContain('- 2 · Card form (02-card-form/)');

    modelV2.restoreTask(doc, old, { by: PM });
    expect(mirrorEpic(doc, root).removed).toContain(`${dir}/${DEPRECATED_MARKER_FILE}`);
    expect(existsSync(marker)).toBe(false);
    expect(existsSync(join(root, dir, 'notes.md'))).toBe(true);
  });

  it('does not copy saves, new files or deletes in its folder back into the doc', () => {
    const { doc, old, comp } = board();
    const root = tempDir();
    modelV2.deprecateTask(doc, old, { by: PM });
    mirrorEpic(doc, root);
    const dir = taskDirName(modelV2.readEpic(doc).tasks.find((t) => t.id === old)!);
    const before = Object.keys(modelV2.readEpic(doc).versions).length;
    const me = { person: ENG, side: 'engineering' as const };
    expect(onFileSaved(doc, root, `${dir}/notes.md`, 'edited', me).result).toBe('ignored');
    expect(onFileSaved(doc, root, `${dir}/new.md`, '# New', me).result).toBe('ignored');
    expect(onFileSaved(doc, root, `${dir}/summary.md`, '# Summary', me).result).toBe('ignored');
    expect(onFileDeleted(doc, root, `${dir}/notes.md`, me).result).toBe('ignored');
    const tracker = new V2FileTracker(doc, root, me, { renameWindowMs: 0 });
    expect(tracker.save(`${dir}/other.md`, 'x').result).toBe('ignored');
    tracker.unlink(`${dir}/notes.md`);
    const after = modelV2.readEpic(doc);
    expect(Object.keys(after.versions)).toHaveLength(before);
    expect(after.components.map((c) => c.id)).toEqual([comp]);
  });
});
