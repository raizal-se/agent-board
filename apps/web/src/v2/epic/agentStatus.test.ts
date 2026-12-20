import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { AGENT_ACTIVE_MS, agentStatusLabel, agentStatusOf, lastAgentActivity, queuedText } from './agentStatus';

const NOW = 1_000_000_000;

function board() {
  return v2.createEpicDoc({ title: 'T', problem: '', goal: '', limits: '', customerVoice: null });
}

function addSource(doc: ReturnType<typeof board>, by: string, byAgent: boolean, at: number) {
  const id = v2.addAttachment(doc, {
    name: `s-${at}.md`, target: 'epic', addedBy: by, byAgent, content: 'x', encoding: 'utf8', size: 1,
  });
  // addAttachment stamps the current time; pin it for the test.
  const state = v2.readEpic(doc);
  const att = state.attachments.find((a) => a.id === id)!;
  return { ...state, attachments: state.attachments.map((a) => (a === att ? { ...a, addedAt: at } : a)) };
}

const empty = { attachments: [], messages: [], versions: {} };

describe('agentStatusOf', () => {
  it('listening when a wait runs for the person, even with no activity', () => {
    expect(
      agentStatusOf({ person: 'Ines', agents: [{ name: 'Ines', side: 'product', state: 'listening' }], state: empty, now: NOW }),
    ).toBe('listening');
  });

  it('working when presence says the agent took events', () => {
    expect(
      agentStatusOf({ person: 'Ines', agents: [{ name: 'Ines', side: 'product', state: 'working' }], state: empty, now: NOW }),
    ).toBe('working');
  });

  it("ignores other people's agents", () => {
    expect(
      agentStatusOf({ person: 'Ines', agents: [{ name: 'Theo', side: 'engineering', state: 'listening' }], state: empty, now: NOW }),
    ).toBe('offline');
  });

  it('working when the agent added a source in the last 5 minutes, offline after', () => {
    const state = addSource(board(), 'Ines', true, NOW - 60_000);
    expect(agentStatusOf({ person: 'Ines', agents: [], state, now: NOW })).toBe('working');
    expect(agentStatusOf({ person: 'Ines', agents: [], state, now: NOW - 60_000 + AGENT_ACTIVE_MS })).toBe('working');
    expect(agentStatusOf({ person: 'Ines', agents: [], state, now: NOW - 60_000 + AGENT_ACTIVE_MS + 1 })).toBe('offline');
  });

  it('a source the person attached in the browser is not agent activity', () => {
    const state = addSource(board(), 'Ines', false, NOW - 1000);
    expect(agentStatusOf({ person: 'Ines', agents: [], state, now: NOW })).toBe('offline');
  });

  it("another person's agent activity does not count", () => {
    const state = addSource(board(), 'Theo', true, NOW - 1000);
    expect(agentStatusOf({ person: 'Ines', agents: [], state, now: NOW })).toBe('offline');
  });

  it('working on a fresh `working` heartbeat for a taken request', () => {
    expect(
      agentStatusOf({ person: 'Ines', agents: [], working: { r1: { at: NOW - 10_000 } }, state: empty, now: NOW }),
    ).toBe('working');
    expect(
      agentStatusOf({ person: 'Ines', agents: [], working: { r1: { at: NOW - AGENT_ACTIVE_MS - 1 } }, state: empty, now: NOW }),
    ).toBe('offline');
  });

  it('listening wins over recent activity', () => {
    const state = addSource(board(), 'Ines', true, NOW - 1000);
    expect(
      agentStatusOf({ person: 'Ines', agents: [{ name: 'Ines', side: 'product', state: 'listening' }], state, now: NOW }),
    ).toBe('listening');
  });
});

describe('lastAgentActivity', () => {
  it('takes the newest agent attachment, reply or version of the person', () => {
    const doc = board();
    v2.addMessage(doc, { thread: 'epic', by: 'Ines', byAgent: true, to: 'thread', text: 'Draft ready.', at: 500 });
    v2.addMessage(doc, { thread: 'epic', by: 'Ines', byAgent: false, to: 'thread', text: 'Thanks', at: 900 });
    const state = v2.readEpic(doc);
    expect(lastAgentActivity({ ...state, attachments: [] }, 'Ines')).toBe(500);
    expect(lastAgentActivity(empty, 'Ines')).toBe(0);
  });
});

describe('future activity times (agent clock ahead)', () => {
  it('caps a time slightly ahead at now and ignores one far ahead', () => {
    const doc = board();
    v2.addMessage(doc, { thread: 'epic', by: 'Ines', byAgent: true, to: 'thread', text: 'Old', at: NOW - 60_000 });
    v2.addMessage(doc, { thread: 'epic', by: 'Ines', byAgent: true, to: 'thread', text: 'Ahead', at: NOW + 60_000 });
    const state = v2.readEpic(doc);
    expect(lastAgentActivity(state, 'Ines', NOW)).toBe(NOW);
    v2.addMessage(doc, { thread: 'epic', by: 'Ines', byAgent: true, to: 'thread', text: 'Far ahead', at: NOW + 24 * 3_600_000 });
    const far = v2.readEpic(doc);
    // The far-future time is ignored; the other activity still counts.
    expect(lastAgentActivity(far, 'Ines', NOW)).toBe(NOW);
    // Without the slightly-ahead one, only the old activity is left.
    const onlyFar = { ...far, messages: far.messages.filter((m) => m.text !== 'Ahead') };
    expect(lastAgentActivity(onlyFar, 'Ines', NOW)).toBe(NOW - 60_000);
  });

  it('a clock a day ahead does not keep the agent working', () => {
    const doc = board();
    v2.addMessage(doc, { thread: 'epic', by: 'Ines', byAgent: true, to: 'thread', text: 'Ahead', at: NOW + 24 * 3_600_000 });
    expect(agentStatusOf({ person: 'Ines', agents: [], state: v2.readEpic(doc), now: NOW })).toBe('offline');
    expect(agentStatusOf({ person: 'Ines', agents: [], working: { r1: { at: NOW + 24 * 3_600_000 } }, state: empty, now: NOW })).toBe('offline');
    // A few seconds ahead still counts as working now.
    expect(agentStatusOf({ person: 'Ines', agents: [], working: { r1: { at: NOW + 5_000 } }, state: empty, now: NOW })).toBe('working');
  });
});

describe('labels', () => {
  it('uses plain words, never "Connected"', () => {
    expect(agentStatusLabel('listening')).toBe('Agent listening');
    expect(agentStatusLabel('working')).toBe('Agent working');
    expect(agentStatusLabel('offline')).toBe('Connect your agent');
    expect(queuedText('Ines')).toBe('Queued for Ines’s agent');
  });
});
