import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { DOC_FILE, STATE_DIR, loadDoc, saveDoc } from '../store';
import { writeOwner } from '../agent-wait';
import {
  formatV2Events,
  isV2Folder,
  MAX_PUT_BACKS,
  readPutBacks,
  recordPutBack,
  v2AgentEvents,
  waitForV2Events,
} from './wait-v2';
import { replyInDoc, replyToFolder } from './reply';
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
