import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { DOC_FILE, STATE_DIR, loadDoc, saveDoc } from '../store';
import { saveCursor, WORKING_MS, writeOwner } from '../agent-wait';
import {
  activeTakenIds,
  activeWorkingMap,
  formatV2Events,
  isV2Folder,
  MAX_PUT_BACKS,
  MAX_WORKING_NOTE,
  QUEUE_FILE,
  queueForFolder,
  readPutBacks,
  recordPutBack,
  v2AgentEvents,
  waitForV2Events,
  workingForFolder,
} from './wait-v2';
import { replyInDoc, replyToFolder, shortSummaryNotes } from './reply';
import { applyInbox, INBOX_DIR, writeBoardPid, clearBoardPid } from './inbox';
import { watchV2Folder } from './watch-v2';

const BIN = resolve(import.meta.dirname, '../../bin/agent-board.mjs');
const temps: string[] = [];
function tempDir(prefix = 'ab-v2-c3-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

describe('C3 v2AgentEvents', () => {
  it('yields one message-for-agent for a message to: agent from the claimer, and none from a non-claimer', () => {
    const doc = modelV2.createEpicDoc({
      title: 'Checkout',
      problem: 'Slow',
      goal: 'Fast',
      limits: 'None',
      customerVoice: null,
    });
    const taskId = modelV2.addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1 });
    const compId = modelV2.addComponent(doc, {
      task: taskId,
      type: 'page',
      title: 'Pay screen',
      file: 'pay-screen.html',
      text: '<main>Pay</main>',
      by: 'Dewi',
      byAgent: true,
      at: 2,
    });
    const thId = modelV2.addThread(doc, {
      task: taskId,
      component: compId,
      anchor: { x: 0.5, y: 0.5, label: 'Email' },
      by: 'Sari',
      text: 'Add email?',
      at: 3,
    });
    modelV2.setClaim(doc, thId, { person: 'Arif', device: 'd-arif', at: 4 });

    modelV2.addMessage(doc, {
      thread: thId,
      by: 'Dewi',
      byAgent: false,
      to: 'agent',
      text: 'Unauthorized agent ask',
      at: 5,
    });
    expect(v2AgentEvents(modelV2.readEpic(doc), 'Arif')).toEqual([]);
    expect(v2AgentEvents(modelV2.readEpic(doc), 'Dewi')).toEqual([]);

    const reqId = modelV2.addMessage(doc, {
      thread: thId,
      by: 'Arif',
      byAgent: false,
      to: 'agent',
      text: 'Add an email field for guests.',
      at: 6,
    });
    const events = v2AgentEvents(modelV2.readEpic(doc), 'Arif');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: `message-for-agent:${reqId}`,
      kind: 'message-for-agent',
      thread: thId,
      threadNumber: 1,
      task: taskId,
      taskNumber: 1,
      who: 'Arif',
      text: 'Add an email field for guests.',
      files: ['01-card-form-ui/pay-screen.html'],
    });
  });

  it('yields split-request, undo, and put-back events, and caps put-backs.json with unique ids', () => {
    const doc = modelV2.demoEpic();
    const splitId = modelV2.addMessage(doc, {
      thread: 'epic',
      by: 'Dewi',
      byAgent: false,
      to: 'agent',
      text: 'Re-split the brief into 4 tasks.',
      at: 9999999999001,
    });

    const stateBefore = modelV2.readEpic(doc);
    const payComp = stateBefore.components.find((c) => c.id === modelV2.DEMO_IDS.payScreen)!;
    const arifVer = payComp.head;
    const undoVerId = modelV2.addVersion(doc, {
      component: modelV2.DEMO_IDS.payScreen,
      text: stateBefore.versions['v-pay-2']!.text,
      undoOf: arifVer,
      by: 'Dewi',
      byAgent: false,
      at: 9999999999002,
    })!;

    const dewiEvents = v2AgentEvents(modelV2.readEpic(doc), 'Dewi');
    expect(dewiEvents.some((e) => e.kind === 'split-request' && e.id === `split-request:${splitId}`)).toBe(true);

    const dir = tempDir();
    for (let i = 0; i < MAX_PUT_BACKS + 15; i++) {
      recordPutBack(dir, {
        path: '02-card-form-ui/pay-screen.html',
        component: modelV2.DEMO_IDS.payScreen,
        title: 'Pay screen',
        why: `Put-back #${i}`,
        at: 1000, // same timestamp and path -> must still have unique ids
      });
    }
    const stored = readPutBacks(dir);
    expect(stored).toHaveLength(MAX_PUT_BACKS);
    expect(stored[0]!.why).toBe('Put-back #15');

    const arifEvents = v2AgentEvents(modelV2.readEpic(doc), 'Arif', stored);
    const putBackIds = new Set(arifEvents.filter((e) => e.kind === 'put-back').map((e) => e.id));
    expect(putBackIds.size).toBe(MAX_PUT_BACKS);
    expect(arifEvents.some((e) => e.kind === 'undo' && e.id === `undo:${undoVerId}`)).toBe(true);

    const formatted = formatV2Events(arifEvents.slice(-2), 'Arif', 'agent-board wait ./epic');
    expect(formatted).toContain('UNDO');
  });
});

describe('C3 task-level threads (no component)', () => {
  it('names the task folder and lists every component file in wait, and reply attaches versions on any component', () => {
    const doc = modelV2.createEpicDoc({ title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null });
    const taskId = modelV2.addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1 });
    const payId = modelV2.addComponent(doc, {
      task: taskId, type: 'page', title: 'Pay screen', file: 'pay-screen.html', text: '<main>v1</main>', by: 'Dewi', byAgent: true, at: 2,
    });
    const rulesId = modelV2.addComponent(doc, {
      task: taskId, type: 'markdown', title: 'Validation rules', file: 'validation-rules.md', text: '# Rules\n', by: 'Dewi', byAgent: true, at: 3,
    });
    const thId = modelV2.addThread(doc, { task: taskId, component: null, anchor: null, by: 'Arif', text: 'Can guests pay?', at: 4 });
    modelV2.setClaim(doc, thId, { person: 'Arif', device: 'd-arif', at: 5 });
    const reqId = modelV2.addMessage(doc, {
      thread: thId, by: 'Arif', byAgent: false, to: 'agent', text: 'Add a guest email across the task.', at: 6,
    });

    const events = v2AgentEvents(modelV2.readEpic(doc), 'Arif');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: `message-for-agent:${reqId}`,
      kind: 'message-for-agent',
      thread: thId,
      component: null,
      taskDir: '01-card-form-ui',
      files: ['01-card-form-ui/pay-screen.html', '01-card-form-ui/validation-rules.md'],
    });
    const out = formatV2Events(events, 'Arif', 'agent-board wait', '/tmp/board');
    expect(out).toContain('About: the whole task, folder 01-card-form-ui/ (not one component)');
    expect(out).toContain('Files: 01-card-form-ui/pay-screen.html, 01-card-form-ui/validation-rules.md');
    expect(out).toContain(`agent-board reply /tmp/board --thread ${thId}`);

    modelV2.setThreadState(doc, thId, 'agent-working');
    const vPay = modelV2.addVersion(doc, { component: payId, text: '<main>v2</main>', by: 'Arif', byAgent: true, thread: thId, at: 7 })!;
    const vRules = modelV2.addVersion(doc, { component: rulesId, text: '# Rules\n- Email\n', by: 'Arif', byAgent: true, thread: thId, at: 8 })!;
    modelV2.setLease(doc, { component: payId, thread: thId, person: 'Arif', at: 7 });
    const r = replyInDoc(doc, { thread: '1', by: 'Arif', text: 'Added the email to the screen and the rules.', at: 9 });
    expect(r.threadId).toBe(thId);
    expect(r.change).toEqual([vPay, vRules]);
    const state = modelV2.readEpic(doc);
    expect(state.threads[0]!.state).toBe('change-ready');
    expect(state.leases).toEqual({});
  });
});

describe('C3 reply and inbox delivery', () => {
  it('reminds the agent when the task summary has no short summary, from summary.md on disk first', () => {
    const doc = modelV2.createEpicDoc({ title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null });
    const taskId = modelV2.addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1 });
    const thId = modelV2.addThread(doc, { task: taskId, component: null, anchor: null, by: 'Dewi', text: 'Sum it up', at: 2 });
    modelV2.setClaim(doc, thId, { person: 'Arif', device: 'd1', at: 3 });
    modelV2.setThreadState(doc, thId, 'agent-working');
    const sum = { task: taskId, goal: 'g', decided: [], open: [], doneWhen: [], size: null, by: 'Arif' };

    // No summary yet: nothing to remind.
    expect(shortSummaryNotes(modelV2.readEpic(doc), thId)).toEqual([]);

    modelV2.setSummary(doc, sum);
    const notes = shortSummaryNotes(modelV2.readEpic(doc), thId);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('01-card-form-ui/summary.md has no short summary');
    expect(notes[0]).toContain('## Short summary');

    // summary.md on disk is newer than the board: it wins.
    const dir = tempDir();
    mkdirSync(join(dir, '01-card-form-ui'));
    writeFileSync(join(dir, '01-card-form-ui/summary.md'), '## Short summary\nCard form for guests.\n\n## Goal\ng\n');
    expect(shortSummaryNotes(modelV2.readEpic(doc), thId, dir)).toEqual([]);

    modelV2.setSummary(doc, { ...sum, short: 'Card form for guests.' });
    expect(shortSummaryNotes(modelV2.readEpic(doc), thId)).toEqual([]);
    const r = replyInDoc(doc, { thread: thId, by: 'Arif', text: 'Wrote the summary.', at: 9 });
    expect(r.notes).toEqual([]);
  });

  it('requires thread claimed by caller and agent-working, attaches unattached versions even with clock skew', () => {
    const doc = modelV2.createEpicDoc({
      title: 'Checkout',
      problem: 'Slow',
      goal: 'Fast',
      limits: 'None',
      customerVoice: null,
    });
    const taskId = modelV2.addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1 });
    const payId = modelV2.addComponent(doc, {
      task: taskId,
      type: 'page',
      title: 'Pay screen',
      file: 'pay-screen.html',
      text: '<main>v1</main>',
      by: 'Dewi',
      byAgent: true,
      at: 2,
    });
    const rulesId = modelV2.addComponent(doc, {
      task: taskId,
      type: 'markdown',
      title: 'Validation rules',
      file: 'validation-rules.md',
      text: '# Rules\n',
      by: 'Dewi',
      byAgent: true,
      at: 3,
    });
    const thId = modelV2.addThread(doc, {
      task: taskId,
      component: payId,
      anchor: { x: 0.5, y: 0.5, label: 'Email' },
      by: 'Sari',
      text: 'Email for guests?',
      at: 4,
    });
    modelV2.setClaim(doc, thId, { person: 'Arif', device: 'd-arif', at: 5 });

    // Refused when not agent-working
    expect(() => replyInDoc(doc, { thread: '1', by: 'Arif', text: 'Too early.' })).toThrow(/not agent-working/);
    // Refused when claimed by another person
    modelV2.setThreadState(doc, thId, 'agent-working');
    expect(() => replyInDoc(doc, { thread: '1', by: 'Dewi', text: 'Not mine.' })).toThrow(/not claimed by Dewi/);

    // Round 1 (request timestamp ahead of version timestamp due to clock skew)
    modelV2.addMessage(doc, { thread: thId, by: 'Arif', byAgent: false, to: 'agent', text: 'Add email.', at: 500 });
    const vPay2 = modelV2.addVersion(doc, { component: payId, text: '<main>v2</main>', by: 'Arif', byAgent: true, thread: thId, at: 11 })!;
    const vRules2 = modelV2.addVersion(doc, { component: rulesId, text: '# Rules\n- Email\n', by: 'Arif', byAgent: true, thread: thId, at: 12 })!;
    modelV2.setLease(doc, { component: payId, thread: thId, person: 'Arif', at: 11 });
    modelV2.setLease(doc, { component: rulesId, thread: thId, person: 'Arif', at: 12 });

    const r1 = replyInDoc(doc, { thread: '1', by: 'Arif', text: 'Added email field and rule.', at: 13 });
    expect(r1.threadId).toBe(thId);
    expect(r1.change).toEqual([vPay2, vRules2]);

    let state = modelV2.readEpic(doc);
    expect(state.threads[0]!.state).toBe('change-ready');
    expect(state.leases).toEqual({});

    // Round 2: only the NEW version vPay3 is attached
    modelV2.addMessage(doc, { thread: thId, by: 'Arif', byAgent: false, to: 'agent', text: 'Guests only.', at: 600 });
    modelV2.setThreadState(doc, thId, 'agent-working');
    const vPay3 = modelV2.addVersion(doc, { component: payId, text: '<main>v3</main>', by: 'Arif', byAgent: true, thread: thId, at: 21 })!;
    const r2 = replyInDoc(doc, { thread: '1', by: 'Arif', text: 'Made it guests only.', at: 22 });
    expect(r2.change).toEqual([vPay3]);
  });

  it('delivers reply via .agent-board/inbox/ when a board is running, and saves directly when no board runs', () => {
    const dir = tempDir();
    const doc = modelV2.demoEpic();
    writeOwner(dir, { name: 'Arif', side: 'engineering' });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));

    // 1. Running board (board.pid points to live process): reply writes to inbox
    writeBoardPid(dir, process.pid);
    const inboxRes = replyToFolder(dir, {
      thread: 'th-api-2',
      by: 'Arif',
      text: 'Added timeout via inbox.',
    });
    expect(inboxRes.delivery).toBe('inbox');
    const inboxDir = join(dir, STATE_DIR, INBOX_DIR);
    expect(readdirSync(inboxDir).filter((f) => f.endsWith('.json'))).toHaveLength(1);

    // Running board applies inbox intent and deletes the file
    const applied = applyInbox(doc, dir);
    expect(applied).toBe(1);
    expect(readdirSync(inboxDir).filter((f) => f.endsWith('.json'))).toHaveLength(0);
    const stateAfterInbox = modelV2.readEpic(doc);
    expect(stateAfterInbox.threads.find((t) => t.id === 'th-api-2')!.state).toBe('change-ready');
    expect(stateAfterInbox.messages.some((m) => m.text === 'Added timeout via inbox.')).toBe(true);

    // 2. No board running: falls back to direct board.ydoc save
    clearBoardPid(dir, process.pid);
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));
    const directRes = replyToFolder(dir, {
      thread: 'epic',
      by: 'Arif',
      text: 'Direct epic reply.',
    });
    expect(directRes.delivery).toBe('direct');
    const reloaded = loadDoc(join(dir, STATE_DIR, DOC_FILE));
    expect(modelV2.readEpic(reloaded).messages.some((m) => m.text === 'Direct epic reply.')).toBe(true);
    reloaded.destroy();
  });

  it('wires mirror, V2FileTracker, put-backs, and inbox together in watchV2Folder', async () => {
    const dir = tempDir();
    const doc = modelV2.demoEpic();
    writeOwner(dir, { name: 'Nia', side: 'engineering' });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));

    const watcher = watchV2Folder(doc, dir, { person: 'Nia', side: 'engineering' }, { poll: true, inboxPollMs: 40 });
    await watcher.ready;
    try {
      expect(existsSync(join(dir, 'epic.md'))).toBe(true);
      expect(existsSync(join(dir, '03-payments-api/payment-sequence.mmd'))).toBe(true);

      // Nia edits payment-sequence.mmd while Arif holds active lease -> put-back recorded for wait
      writeFileSync(join(dir, '03-payments-api/payment-sequence.mmd'), 'sequenceDiagram\n  A->>B: blocked\n', 'utf8');
      const waitRes = await waitForV2Events({
        folder: dir,
        owner: 'Nia',
        timeoutMs: 2000,
        pollMs: 40,
        settleMs: 20,
      });
      expect(waitRes.code).toBe(0);
      expect(waitRes.events.some((e) => e.kind === 'put-back' && e.text.includes("Arif's agent"))).toBe(true);

      // Reply via CLI while board is running -> routed through inbox and applied to live doc
      execFileSync(
        process.execPath,
        [BIN, 'reply', dir, '--thread', 'th-api-2', '--name', 'Arif', 'Done with timeout.'],
        { encoding: 'utf8' },
      );

      // Wait briefly for inbox poll to apply
      await new Promise((r) => setTimeout(r, 150));
      const state = modelV2.readEpic(doc);
      expect(state.threads.find((t) => t.id === 'th-api-2')!.state).toBe('change-ready');
      expect(state.messages.some((m) => m.text === 'Done with timeout.')).toBe(true);
      expect(isV2Folder(dir)).toBe(true);
    } finally {
      await watcher.close();
    }
  });
});

describe('v2 agent queue, wait taken/retry, queue command, and multi-request reply', () => {
  function setupFolderWithRequests() {
    const dir = tempDir('ab-v2-queue-');
    const doc = modelV2.createEpicDoc({
      title: 'Checkout',
      problem: 'Slow',
      goal: 'Fast',
      limits: 'None',
      customerVoice: null,
    });
    const taskId = modelV2.addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1_000 });
    const payId = modelV2.addComponent(doc, {
      task: taskId,
      type: 'page',
      title: 'Pay screen',
      file: 'pay-screen.html',
      text: '<main>v1</main>',
      by: 'Dewi',
      byAgent: true,
      at: 1_100,
    });
    const th1 = modelV2.addThread(doc, {
      task: taskId,
      component: payId,
      anchor: { x: 0.5, y: 0.5, label: 'Email' },
      by: 'Sari',
      text: 'Email for guests?',
      at: 2_000,
    });
    modelV2.setClaim(doc, th1, { person: 'Arif', device: 'd-arif', at: 2_100 });
    modelV2.setThreadState(doc, th1, 'agent-working');
    const r1 = modelV2.addMessage(doc, {
      thread: th1,
      by: 'Arif',
      byAgent: false,
      to: 'agent',
      text: 'Add guest email field.',
      at: 3_000,
    });
    const r2 = modelV2.addMessage(doc, {
      thread: 'epic',
      by: 'Arif',
      byAgent: false,
      to: 'agent',
      text: 'Split the epic into 3 tasks.',
      at: 4_000,
    });
    writeOwner(dir, { name: 'Arif', side: 'engineering' });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));
    return { dir, doc, taskId, payId, th1, r1, r2 };
  }

  it('hands out open requests numbered oldest first, never double-hands out taken requests, and retries after WORKING_MS', async () => {
    const { dir, doc, th1, r1, r2 } = setupFolderWithRequests();
    let clock = 10_000;
    const now = () => clock;

    // First wait returns both open requests right away, numbered 1 of 2 and 2 of 2.
    const first = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 1_000,
      pollMs: 20,
      settleMs: 0,
      now,
    });
    expect(first.code).toBe(0);
    expect(first.events.map((e) => e.id)).toEqual([`message-for-agent:${r1}`, `split-request:${r2}`]);
    expect(first.text).toContain('1 of 2 · MESSAGE FOR AGENT');
    expect(first.text).toContain('2 of 2 · SPLIT REQUEST');
    expect(first.text).toContain('Still in progress (taken): 0.');
    expect(first.text).toContain('With sub-agents');
    expect(first.text).toContain('Without sub-agents');
    expect(existsSync(join(dir, STATE_DIR, QUEUE_FILE))).toBe(true);
    expect(activeTakenIds(dir, modelV2.readEpic(doc), 'Arif', clock)).toEqual(
      [`message-for-agent:${r1}`, `split-request:${r2}`].sort(),
    );

    // Second wait right away does NOT hand out the already-taken requests (times out with code 2).
    clock = 11_000;
    const second = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 50,
      pollMs: 15,
      settleMs: 0,
      now: () => {
        clock += 20;
        return clock;
      },
    });
    expect(second.code).toBe(2);
    expect(second.events).toEqual([]);

    // Adding a 3rd request while r1 and r2 are taken hands out ONLY r3 and reports 2 still in progress.
    clock = 15_000;
    const r3 = modelV2.addMessage(doc, {
      thread: th1,
      by: 'Arif',
      byAgent: false,
      to: 'agent',
      text: 'Make email optional for signed-in users.',
      at: 14_000,
    });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));
    const third = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
      now,
    });
    expect(third.code).toBe(0);
    expect(third.events.map((e) => e.id)).toEqual([`message-for-agent:${r3}`]);
    expect(third.text).toContain('1 of 1 · MESSAGE FOR AGENT');
    expect(third.text).toContain('Still in progress (taken): 2.');

    // After WORKING_MS (30 min), r1 and r2 expire from taken and return marked as (retry).
    // r3 was taken at 15_000, so at 10_000 + WORKING_MS it is still active.
    clock = 10_000 + WORKING_MS;
    const retried = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
      now,
    });
    expect(retried.code).toBe(0);
    expect(retried.events.map((e) => ({ id: e.id, retry: e.retry }))).toEqual([
      { id: `message-for-agent:${r1}`, retry: true },
      { id: `split-request:${r2}`, retry: true },
    ]);
    expect(retried.text).toContain('1 of 2 (retry) · MESSAGE FOR AGENT');
    expect(retried.text).toContain('2 of 2 (retry) · SPLIT REQUEST');
    expect(retried.text).toContain('Still in progress (taken): 1.');
  });

  it('migrates legacy wait-cursor.json so still-open ids count as taken and do not flood the agent', async () => {
    const { dir, doc, r1, r2 } = setupFolderWithRequests();
    // Simulate a legacy v2 folder that only had wait-cursor.json with r1 already printed.
    saveCursor(dir, new Set([`message-for-agent:${r1}`, 'put-back:old-pb']));

    const res = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
      now: () => 20_000,
    });
    expect(res.code).toBe(0);
    // Only r2 is handed out; r1 is treated as taken from the migrated cursor.
    expect(res.events.map((e) => e.id)).toEqual([`split-request:${r2}`]);
    expect(res.text).toContain('Still in progress (taken): 1.');
    expect(activeTakenIds(dir, modelV2.readEpic(doc), 'Arif', 20_000)).toEqual(
      [`message-for-agent:${r1}`, `split-request:${r2}`].sort(),
    );
  });

  it('agent-board queue lists queued and taken requests with age, and help documents queue', async () => {
    const { dir, doc, th1, r1, r2 } = setupFolderWithRequests();
    // Take r1 and r2 via wait, then add r3 so we have both taken and queued items.
    await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
      now: () => 10_000,
    });
    const r3 = modelV2.addMessage(doc, {
      thread: th1,
      by: 'Arif',
      byAgent: false,
      to: 'agent',
      text: 'Also validate domain.',
      at: 65_000,
    });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));

    const q = queueForFolder(dir, 'Arif', 130_000);
    expect(q.items.map((e) => ({ id: e.item.id, status: e.status }))).toEqual([
      { id: `message-for-agent:${r1}`, status: 'taken' },
      { id: `split-request:${r2}`, status: 'taken' },
      { id: `message-for-agent:${r3}`, status: 'queued' },
    ]);
    expect(q.text).toContain('Open requests for Arif\'s agent: 3 (1 queued, 2 taken).');
    expect(q.text).toContain('last heartbeat 2m ago');
    expect(q.text).toContain('queued · requested 1m ago');

    // Run the CLI binary for `queue` and `--help`.
    const cliOut = execFileSync(process.execPath, [BIN, 'queue', dir], { encoding: 'utf8' });
    expect(cliOut).toContain("Open requests for Arif's agent: 3");
    expect(cliOut).toContain('Add guest email field.');

    const helpOut = execFileSync(process.execPath, [BIN, '--help'], { encoding: 'utf8' });
    expect(helpOut).toContain('queue <folder>');
  });

  it('reply to a thread with two open requests closes both and reports the count in output', () => {
    const { dir, doc, th1 } = setupFolderWithRequests();
    modelV2.addMessage(doc, {
      thread: th1,
      by: 'Arif',
      byAgent: false,
      to: 'agent',
      text: 'And add helper text under the email field.',
      at: 5_000,
    });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));

    const stdout = execFileSync(
      process.execPath,
      [BIN, 'reply', dir, '--thread', th1, 'Added the email field and helper text.'],
      { encoding: 'utf8' },
    );
    expect(stdout).toContain(`Replied in ${th1}`);
    expect(stdout).toContain('closed 2 open requests');

    // Reloading shows only the epic split-request remains open in the queue.
    const reloaded = loadDoc(join(dir, STATE_DIR, DOC_FILE));
    try {
      const remaining = modelV2.agentQueue(modelV2.readEpic(reloaded), 'Arif');
      expect(remaining).toHaveLength(1);
      expect(remaining[0]!.kind).toBe('split-request');
    } finally {
      reloaded.destroy();
    }
  });

  it('working heartbeat keeps a request alive past 30 minutes, exposes note in snapshot/queue, and fails on threads with no open taken request', async () => {
    const { dir, doc, th1, r1, r2 } = setupFolderWithRequests();
    const r1Id = `message-for-agent:${r1}`;
    const r2Id = `split-request:${r2}`;

    // Before wait takes them, `working` fails clearly because nothing is taken yet.
    expect(() => workingForFolder(dir, { thread: th1, owner: 'Arif', now: 10_000 })).toThrow(/No active taken request/);

    // Take both r1 (th1) and r2 (epic) at t = 10_000.
    const first = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
      now: () => 10_000,
    });
    expect(first.code).toBe(0);
    expect(first.text).toContain('agent-board working');

    // At t = 10_000 + 20m, refresh ONLY th1 with a note (long note is trimmed to MAX_WORKING_NOTE).
    const t20m = 10_000 + 20 * 60_000;
    const longNote = 'Running integration tests on card form validation and checking all edge cases in detail';
    const hb = workingForFolder(dir, { thread: th1, owner: 'Arif', note: longNote, now: t20m });
    expect(hb.threadId).toBe(th1);
    expect(hb.refreshedIds).toEqual([r1Id]);
    expect(hb.note).not.toBeNull();
    expect(hb.note!.length).toBeLessThanOrEqual(MAX_WORKING_NOTE);

    // Hub snapshot map (`activeWorkingMap`) and `queue` both carry the note and last heartbeat time.
    const t23m = t20m + 3 * 60_000;
    const snap = activeWorkingMap(dir, modelV2.readEpic(doc), 'Arif', t23m);
    expect(snap[r1Id]).toEqual({ at: t20m, note: hb.note! });
    expect(snap[r2Id]).toEqual({ at: 10_000 });

    const q = queueForFolder(dir, 'Arif', t23m);
    expect(q.items[0]!.note).toBe(hb.note);
    expect(q.text).toContain('last heartbeat 3m ago');
    expect(q.text).toContain(`Status: ${hb.note}`);

    // At t = 10_000 + 35m: r2 (no heartbeat) has expired (> 30m) and retries, while r1 (refreshed at 20m) stays active!
    const t35m = 10_000 + 35 * 60_000;
    const retried = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
      now: () => t35m,
    });
    expect(retried.code).toBe(0);
    expect(retried.events.map((e) => ({ id: e.id, retry: e.retry }))).toEqual([{ id: r2Id, retry: true }]);
    expect(retried.text).toContain('Still in progress (taken): 1.');

    // CLI binary `working` refreshes th1 with a short note (using a fresh real-time take), and `--help` documents `working`.
    await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 500,
      pollMs: 15,
      settleMs: 0,
    });
    const cliWorking = execFileSync(
      process.execPath,
      [BIN, 'working', dir, '--thread', th1, '--note', 'Updating pay screen'],
      { encoding: 'utf8' },
    );
    expect(cliWorking).toContain(`Working heartbeat recorded for ${th1}`);
    expect(cliWorking).toContain('Updating pay screen');

    const helpOut = execFileSync(process.execPath, [BIN, '--help'], { encoding: 'utf8' });
    expect(helpOut).toContain('working <folder> --thread <id>');

    // After replying in th1, th1 has no open request so `working` fails clearly.
    replyToFolder(dir, { thread: th1, by: 'Arif', text: 'Done.' });
    expect(() => workingForFolder(dir, { thread: th1, owner: 'Arif' })).toThrow(/No open taken request/);
  });
});

it('routes Workshop requests to the sources without prompting a task split', () => {
  const doc = modelV2.createEpicDoc({ title: 'Test', problem: '', goal: '', limits: '', customerVoice: null });
  const add = (name: string) => modelV2.addAttachment(doc, {
    name, target: 'epic', addedBy: 'Dewi', byAgent: true, content: 'Test', encoding: 'utf8', size: 4,
  });
  const req = add('requirements.md');
  add('workshop-brief-v1.md');
  modelV2.checkSource(doc, { attachment: req, person: 'Dewi' });
  const state = modelV2.readEpic(doc);
  expect(modelV2.nextBriefName(state)).toBe('workshop-brief-v2.md');
  modelV2.addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: modelV2.BRIEF_REQUEST });
  const events = v2AgentEvents(modelV2.readEpic(doc), 'Dewi');
  expect(events[0]?.files).toEqual(['brief-attachments/requirements.md']);
  const output = formatV2Events(events, 'Dewi', 'wait');
  expect(output).toContain('WORKSHOP BRIEF');
  expect(output).not.toContain('SPLIT REQUEST');
});

it('delivers a Generate Brief request made while no wait was running, with only Checked sources, once', async () => {
  const dir = tempDir();
  const doc = modelV2.createEpicDoc({ title: 'Test', problem: '', goal: '', limits: '', customerVoice: null });
  const add = (name: string) => modelV2.addAttachment(doc, {
    name, target: 'epic', addedBy: 'Dewi', byAgent: true, content: 'Test', encoding: 'utf8', size: 4,
  });
  const req = add('requirements.md');
  add('notes.md');
  modelV2.checkSource(doc, { attachment: req, person: 'Dewi' });
  // The request is recorded on the board before any `wait` runs (the agent is working or offline).
  modelV2.addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: modelV2.BRIEF_REQUEST });
  writeOwner(dir, { name: 'Dewi', side: 'product' });
  saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));

  const first = await waitForV2Events({ folder: dir, owner: 'Dewi', timeoutMs: 2000, pollMs: 20, settleMs: 0 });
  expect(first.code).toBe(0);
  expect(first.text).toContain('WORKSHOP BRIEF');
  expect(first.text).toContain('brief-attachments/requirements.md');
  expect(first.text).not.toContain('notes.md');

  // Taken: the next wait does not hand it out again.
  const second = await waitForV2Events({ folder: dir, owner: 'Dewi', timeoutMs: 200, pollMs: 20, settleMs: 0 });
  expect(second.code).toBe(2);
});
