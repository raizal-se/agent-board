import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { DOC_FILE, STATE_DIR, loadDoc, saveDoc } from '../store';
import { writeOwner } from '../agent-wait';
import {
  formatV2Events,
  isV2Folder,
  recordPutBack,
  v2AgentEvents,
  waitForV2Events,
} from './wait-v2';
import { replyInDoc, replyToFolder } from './reply';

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
      anchor: { x: 10, y: 10, label: 'Email' },
      by: 'Sari',
      text: 'Add email?',
      at: 3,
    });
    modelV2.setClaim(doc, thId, { person: 'Arif', device: 'd-arif', at: 4 });

    // Non-claimer Dewi writes to: 'agent' -> must NOT yield an event for Arif's agent or Dewi's agent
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

    // Claimer Arif writes to: 'agent' -> yields exactly one message-for-agent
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

  it('yields split-request, undo, and put-back events', () => {
    const doc = modelV2.demoEpic();
    // 1. split-request in epic chat from Dewi
    const splitId = modelV2.addMessage(doc, {
      thread: 'epic',
      by: 'Dewi',
      byAgent: false,
      to: 'agent',
      text: 'Re-split the brief into 4 tasks.',
      at: 9999999999001,
    });

    // 2. undo of a version written by Arif's agent
    const stateBefore = modelV2.readEpic(doc);
    const payComp = stateBefore.components.find((c) => c.id === modelV2.DEMO_IDS.payScreen)!;
    const arifVer = payComp.head; // v-pay-3 was written by Arif's agent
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

    const arifEvents = v2AgentEvents(modelV2.readEpic(doc), 'Arif', [
      {
        path: '02-card-form-ui/pay-screen.html',
        component: modelV2.DEMO_IDS.payScreen,
        title: 'Pay screen',
        why: "Waiting its turn: Nia's agent is changing Pay screen",
        at: 9999999999003,
      },
    ]);
    expect(arifEvents.some((e) => e.kind === 'undo' && e.id === `undo:${undoVerId}`)).toBe(true);
    expect(arifEvents.some((e) => e.kind === 'put-back' && e.text.includes("Nia's agent"))).toBe(true);

    const formatted = formatV2Events(arifEvents, 'Arif', 'agent-board wait ./epic');
    expect(formatted).toContain('UNDO');
    expect(formatted).toContain('PUT BACK');
    expect(formatted).toContain('agent-board reply');
  });
});

describe('C3 reply', () => {
  it('posts an agent message, attaches exactly the new version ids, moves thread to change-ready, and clears leases', () => {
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
      anchor: { x: 10, y: 10, label: 'Email' },
      by: 'Sari',
      text: 'Email for guests?',
      at: 4,
    });
    modelV2.setClaim(doc, thId, { person: 'Arif', device: 'd-arif', at: 5 });

    // Round 1
    modelV2.addMessage(doc, { thread: thId, by: 'Arif', byAgent: false, to: 'agent', text: 'Add email.', at: 10 });
    modelV2.setThreadState(doc, thId, 'agent-working');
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
    expect(state.messages.find((m) => m.id === r1.messageId)).toMatchObject({
      by: 'Arif',
      byAgent: true,
      to: 'thread',
      text: 'Added email field and rule.',
      change: [vPay2, vRules2],
    });

    // Round 2: only the NEW version vPay3 is attached, not vPay2 or vRules2
    modelV2.addMessage(doc, { thread: thId, by: 'Arif', byAgent: false, to: 'agent', text: 'Guests only.', at: 20 });
    modelV2.setThreadState(doc, thId, 'agent-working');
    const vPay3 = modelV2.addVersion(doc, { component: payId, text: '<main>v3</main>', by: 'Arif', byAgent: true, thread: thId, at: 21 })!;
    const r2 = replyInDoc(doc, { thread: '1', by: 'Arif', text: 'Made it guests only.', at: 22 });
    expect(r2.change).toEqual([vPay3]);

    state = modelV2.readEpic(doc);
    expect(state.messages.find((m) => m.id === r2.messageId)?.change).toEqual([vPay3]);
  });

  it('works through waitForV2Events, replyToFolder, and the CLI binary', async () => {
    const dir = tempDir();
    const doc = modelV2.demoEpic();
    writeOwner(dir, { name: 'Arif', side: 'engineering' });
    saveDoc(doc, join(dir, STATE_DIR, DOC_FILE));
    expect(isV2Folder(dir)).toBe(true);

    recordPutBack(dir, {
      path: '02-card-form-ui/pay-screen.html',
      component: modelV2.DEMO_IDS.payScreen,
      title: 'Pay screen',
      why: "Waiting its turn: Nia's agent is changing Pay screen",
      at: 9999999999010,
    });

    const waitRes = await waitForV2Events({
      folder: dir,
      owner: 'Arif',
      timeoutMs: 1000,
      pollMs: 25,
      settleMs: 10,
    });
    expect(waitRes.code).toBe(0);
    expect(waitRes.events.some((e) => e.kind === 'message-for-agent')).toBe(true);
    expect(waitRes.events.some((e) => e.kind === 'put-back')).toBe(true);

    // CLI reply command
    const out = execFileSync(
      process.execPath,
      [BIN, 'reply', dir, '--thread', 'th-api-2', 'Added a 30 second timeout.'],
      { encoding: 'utf8' },
    );
    expect(out).toContain('Replied');

    const reloaded = loadDoc(join(dir, STATE_DIR, DOC_FILE));
    const state = modelV2.readEpic(reloaded);
    const th = state.threads.find((t) => t.id === 'th-api-2')!;
    expect(th.state).toBe('change-ready');
    expect(state.messages.some((m) => m.thread === 'th-api-2' && m.byAgent && m.text === 'Added a 30 second timeout.')).toBe(true);

    // Direct helper works too
    const direct = replyToFolder(dir, { thread: 'epic', by: 'Arif', text: 'Epic update.' });
    expect(direct.threadId).toBe('epic');
  });
});
