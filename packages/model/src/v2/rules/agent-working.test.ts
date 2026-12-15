import { describe, expect, it } from 'vitest';
import { createEpicDoc, readEpic } from '../maps';
import {
  addComponent,
  addMessage,
  addTask,
  addThread,
  addVersion,
  setClaim,
  setThreadState,
} from '../writes';
import { DEFAULT_AGENT_SLOW_MS, epicChatAgentWork, threadAgentWork } from './agent-working';

function makeDoc() {
  const doc = createEpicDoc({ title: 'Checkout', problem: '', goal: '', limits: '', customerVoice: null }, { id: 'e1' });
  const taskId = addTask(doc, { title: 'Card form UI', goal: 'Collect payment details', by: 'Dewi', at: 1_000 });
  const c1 = addComponent(doc, {
    task: taskId,
    type: 'page',
    title: 'Pay screen',
    file: 'pay-screen.html',
    text: '<p>Pay</p>',
    by: 'Dewi',
    byAgent: true,
    at: 1_100,
  });
  const c2 = addComponent(doc, {
    task: taskId,
    type: 'markdown',
    title: 'Validation rules',
    file: 'validation-rules.md',
    text: '- Required',
    by: 'Dewi',
    byAgent: true,
    at: 1_200,
  });
  const threadId = addThread(doc, {
    task: taskId,
    component: c1,
    anchor: { x: 0.5, y: 0.5, label: 'Pay' },
    by: 'Sari',
    text: 'Can guests get the receipt by email?',
    at: 2_000,
  });
  return { doc, taskId, c1, c2, threadId };
}

describe('threadAgentWork', () => {
  it('returns null when the thread is missing, unclaimed, claimed, change-ready, released, or resolved', () => {
    const { doc, threadId } = makeDoc();
    expect(threadAgentWork(readEpic(doc), 'missing')).toBeNull();
    expect(threadAgentWork(readEpic(doc), threadId)).toBeNull();

    setClaim(doc, threadId, { person: 'Arif', device: 'd1', at: 3_000 });
    expect(threadAgentWork(readEpic(doc), threadId)).toBeNull();

    setThreadState(doc, threadId, 'agent-working');
    expect(threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: 4_000 })).not.toBeNull();

    // Agent reply moves thread to change-ready -> disappears
    setThreadState(doc, threadId, 'change-ready');
    expect(threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: 4_500 })).toBeNull();

    // Back to agent-working, then released -> disappears
    setThreadState(doc, threadId, 'agent-working');
    setClaim(doc, threadId, null);
    expect(threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: 5_000 })).toBeNull();

    // Reclaimed, agent-working, then resolved -> disappears
    setClaim(doc, threadId, { person: 'Arif', device: 'd1', at: 5_100 });
    setThreadState(doc, threadId, 'agent-working');
    setThreadState(doc, threadId, 'resolved');
    expect(threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: 5_500 })).toBeNull();
  });

  it('classifies offline, sent, working, and slow states from agent presence and silence time', () => {
    const { doc, threadId } = makeDoc();
    setClaim(doc, threadId, { person: 'Arif', device: 'd1', at: 3_000 });
    addMessage(doc, { thread: threadId, by: 'Arif', byAgent: false, to: 'agent', text: 'Add email field', at: 10_000 });
    setThreadState(doc, threadId, 'agent-working');

    const state = readEpic(doc);

    // No agents connected (or only someone else's agent) -> offline
    expect(threadAgentWork(state, threadId, { agents: [], now: 12_000 })).toEqual({
      person: 'Arif',
      state: 'offline',
      startedAt: 10_000,
      elapsedMs: 2_000,
      silentMs: 2_000,
      changedFiles: 0,
    });
    expect(
      threadAgentWork(state, threadId, { agents: [{ name: 'Dewi', state: 'working' }], now: 12_000 })?.state,
    ).toBe('offline');

    // Agent listening -> sent
    expect(
      threadAgentWork(state, threadId, { agents: [{ name: 'Arif', state: 'listening' }], now: 12_000 }),
    ).toMatchObject({ person: 'Arif', state: 'sent', changedFiles: 0 });

    // Agent working -> working
    expect(
      threadAgentWork(state, threadId, { agents: [{ name: 'Arif', state: 'working' }], now: 12_000 }),
    ).toMatchObject({ person: 'Arif', state: 'working', elapsedMs: 2_000, silentMs: 2_000 });

    // Working with >= 10 minutes of silence -> slow
    const afterTenMin = 10_000 + DEFAULT_AGENT_SLOW_MS;
    expect(
      threadAgentWork(state, threadId, { agents: [{ name: 'Arif', state: 'working' }], now: afterTenMin }),
    ).toMatchObject({ person: 'Arif', state: 'slow', elapsedMs: DEFAULT_AGENT_SLOW_MS, silentMs: DEFAULT_AGENT_SLOW_MS });

    // Duplicate agent entries for the same person prefer working over listening
    expect(
      threadAgentWork(state, threadId, {
        agents: [
          { name: 'Arif', state: 'listening' },
          { name: 'Arif', state: 'working' },
        ],
        now: 12_000,
      })?.state,
    ).toBe('working');
  });

  it('counts unattached agent-authored components for this thread and resets silence on file changes', () => {
    const { doc, c1, c2, threadId } = makeDoc();
    setClaim(doc, threadId, { person: 'Arif', device: 'd1', at: 3_000 });
    addMessage(doc, { thread: threadId, by: 'Arif', byAgent: false, to: 'agent', text: 'First round', at: 4_000 });
    setThreadState(doc, threadId, 'agent-working');

    // First round: agent writes v1 and replies (attaching v1)
    const v1 = addVersion(doc, {
      component: c1,
      text: '<p>Pay v1</p>',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      at: 5_000,
    })!;
    addMessage(doc, {
      thread: threadId,
      by: 'Arif',
      byAgent: true,
      to: 'thread',
      text: 'Done v1',
      change: [v1],
      at: 5_500,
    });
    setThreadState(doc, threadId, 'change-ready');

    // Second round: Arif asks again at t=10_000
    addMessage(doc, { thread: threadId, by: 'Arif', byAgent: false, to: 'agent', text: 'Second round', at: 10_000 });
    setThreadState(doc, threadId, 'agent-working');

    // Before new versions, changedFiles is 0 (v1 is already attached to an earlier reply)
    expect(
      threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: 15_000 }),
    ).toMatchObject({ changedFiles: 0, state: 'working' });

    // Agent edits c1 twice and c2 once at t = 10_000 + 8 min -> 2 distinct files, silence resets!
    const editAt = 10_000 + 8 * 60_000;
    addVersion(doc, {
      component: c1,
      text: '<p>Pay v2</p>',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      at: editAt - 10_000,
    });
    addVersion(doc, {
      component: c1,
      text: '<p>Pay v3</p>',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      at: editAt - 5_000,
    });
    addVersion(doc, {
      component: c2,
      text: '- Email required',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      at: editAt,
    });

    // At 10_000 + 12 min: total elapsed is 12 min, but silence since last file change is only 4 min -> still 'working'
    const now12m = 10_000 + 12 * 60_000;
    expect(
      threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: now12m }),
    ).toEqual({
      person: 'Arif',
      state: 'working',
      startedAt: 10_000,
      elapsedMs: 12 * 60_000,
      silentMs: 4 * 60_000,
      changedFiles: 2,
    });

    // At editAt + 10 min: silence hits 10 min -> transitions to 'slow' while keeping changedFiles: 2
    const nowSlow = editAt + DEFAULT_AGENT_SLOW_MS;
    expect(
      threadAgentWork(readEpic(doc), threadId, { agents: [{ name: 'Arif', state: 'working' }], now: nowSlow }),
    ).toMatchObject({
      state: 'slow',
      changedFiles: 2,
      silentMs: DEFAULT_AGENT_SLOW_MS,
    });
  });
});

describe('epicChatAgentWork', () => {
  it('returns null when there are no messages or only team messages', () => {
    const { doc } = makeDoc();
    expect(epicChatAgentWork(readEpic(doc))).toBeNull();

    addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: false, to: 'thread', text: 'Hello team', at: 2_000 });
    addMessage(doc, { thread: 'epic', by: 'Arif', byAgent: false, to: { person: 'Dewi' }, text: 'Hi Dewi', at: 3_000 });
    expect(epicChatAgentWork(readEpic(doc))).toBeNull();
  });

  it('shows after a message to an agent, survives team chatter, and disappears when that agent replies', () => {
    const { doc } = makeDoc();
    addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: 'Split the brief', at: 10_000 });

    expect(
      epicChatAgentWork(readEpic(doc), { agents: [{ name: 'Dewi', state: 'listening' }], now: 11_000 }),
    ).toEqual({
      person: 'Dewi',
      state: 'sent',
      startedAt: 10_000,
      elapsedMs: 1_000,
      silentMs: 1_000,
      changedFiles: 0,
    });

    // Team messages or another person's agent message do not clear Dewi's pending request
    addMessage(doc, { thread: 'epic', by: 'Sari', byAgent: false, to: 'thread', text: 'Looks good', at: 12_000 });
    addMessage(doc, { thread: 'epic', by: 'Arif', byAgent: true, to: 'thread', text: 'Note from Arif agent', at: 13_000 });

    expect(
      epicChatAgentWork(readEpic(doc), { agents: [{ name: 'Dewi', state: 'working' }], now: 15_000 }),
    ).toMatchObject({ person: 'Dewi', state: 'working', startedAt: 10_000 });

    // Dewi's agent replies -> disappears
    addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: true, to: 'thread', text: 'Here is a 5-task split.', at: 16_000 });
    expect(
      epicChatAgentWork(readEpic(doc), { agents: [{ name: 'Dewi', state: 'working' }], now: 17_000 }),
    ).toBeNull();

    // A follow-up request from Dewi appears again
    addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: 'Split task 2 further', at: 20_000 });
    expect(
      epicChatAgentWork(readEpic(doc), { agents: [], now: 21_000 }),
    ).toMatchObject({ person: 'Dewi', state: 'offline', startedAt: 20_000 });
  });

  it('transitions to slow after 10 minutes of silence while working', () => {
    const { doc } = makeDoc();
    addMessage(doc, { thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: 'Split the brief', at: 10_000 });

    expect(
      epicChatAgentWork(readEpic(doc), {
        agents: [{ name: 'Dewi', state: 'working' }],
        now: 10_000 + DEFAULT_AGENT_SLOW_MS,
      }),
    ).toMatchObject({ person: 'Dewi', state: 'slow', elapsedMs: DEFAULT_AGENT_SLOW_MS });
  });
});
