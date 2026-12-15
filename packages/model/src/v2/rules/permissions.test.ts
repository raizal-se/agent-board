import { describe, expect, it } from 'vitest';
import { demoEpic, DEMO_IDS } from '../fixture';
import { readEpic } from '../maps';
import type { Actor } from './permissions';
import { can } from './permissions';

const s = readEpic(demoEpic());
const dewi: Actor = { person: 'Dewi', side: 'product', hasAgent: true };
const arif: Actor = { person: 'Arif', side: 'engineering', hasAgent: true };
const nia: Actor = { person: 'Nia', side: 'engineering', hasAgent: true };
const sari: Actor = { person: 'Sari', side: 'sales', hasAgent: false };
const noAgentProduct: Actor = { person: 'Rina', side: 'product', hasAgent: false };
const agent: Actor = { person: 'Arif', side: 'engineering', hasAgent: true, isAgent: true };

const thread1 = s.threads.find((t) => t.id === DEMO_IDS.thread1)!; // claimed by Arif
const thread2 = s.threads.find((t) => t.id === DEMO_IDS.thread2)!; // unclaimed question
const resolvedThread = s.threads.find((t) => t.id === 'th-ui-3')!; // resolved

describe('can (v2 permissions)', () => {
  it('allows anyone (including sales and agents) to comment', () => {
    for (const actor of [dewi, arif, sari, noAgentProduct, agent]) {
      expect(can('comment', actor, s)).toEqual({ ok: true });
    }
  });

  it('refuses sales pick-up with exact tooltip copy', () => {
    expect(can('pick-up', sari, { ...s, thread: thread2 })).toEqual({
      ok: false,
      why: 'Sales picks up no threads. Reply here instead.',
    });
  });

  it('requires an agent and an unclaimed open thread for pick-up', () => {
    expect(can('pick-up', dewi, { ...s, thread: thread2 })).toEqual({ ok: true });
    expect(can('pick-up', arif, { ...s, thread: thread2 })).toEqual({ ok: true });
    expect(can('pick-up', noAgentProduct, { ...s, thread: thread2 })).toEqual({
      ok: false,
      why: 'You need an agent to pick up a thread.',
    });
    expect(can('pick-up', dewi, { ...s, thread: thread1 })).toEqual({
      ok: false,
      why: 'Arif has this thread.',
    });
    expect(can('pick-up', dewi, { ...s, thread: resolvedThread })).toEqual({
      ok: false,
      why: 'This thread is resolved.',
    });
  });

  it('refuses non-claimer ask-agent with exact tooltip copy', () => {
    expect(can('ask-agent', arif, { ...s, thread: thread1 })).toEqual({ ok: true });
    expect(can('ask-agent', dewi, { ...s, thread: thread1 })).toEqual({
      ok: false,
      why: 'Arif has this thread. Reply here, and Arif asks their agent.',
    });
    expect(can('ask-agent', nia, { ...s, thread: thread1 })).toEqual({
      ok: false,
      why: 'Arif has this thread. Reply here, and Arif asks their agent.',
    });
    expect(can('ask-agent', dewi, { ...s, thread: thread2 })).toEqual({
      ok: false,
      why: 'Pick up this thread first to ask your agent.',
    });
    expect(can('ask-agent', sari, { ...s, thread: thread1 })).toEqual({
      ok: false,
      why: 'Sales has no agent. Reply here instead.',
    });
    expect(can('ask-agent', noAgentProduct, { ...s, thread: thread2 })).toEqual({
      ok: false,
      why: 'Connect your agent to ask it for changes.',
    });
    // Epic chat (no thread): product/engineering with an agent may ask their agent.
    expect(can('ask-agent', dewi, s)).toEqual({ ok: true });
  });

  it('allows only the claimer to release a thread', () => {
    expect(can('release', arif, { ...s, thread: thread1 })).toEqual({ ok: true });
    expect(can('release', dewi, { ...s, thread: thread1 })).toEqual({
      ok: false,
      why: 'Only Arif can release this thread.',
    });
    expect(can('release', arif, { ...s, thread: thread2 })).toEqual({
      ok: false,
      why: 'Nobody has this thread.',
    });
  });

  it('refuses sales for approve, change-thread-type, answer-question, accept-suggestion, confirm-link, use-proposal, edit-summary', () => {
    expect(can('approve', sari, s)).toEqual({
      ok: false,
      why: 'Only product or engineering can approve. You joined as sales.',
    });
    for (const action of ['change-thread-type', 'answer-question', 'accept-suggestion', 'confirm-link', 'use-proposal', 'edit-summary'] as const) {
      expect(can(action, dewi, s)).toEqual({ ok: true });
      expect(can(action, arif, s)).toEqual({ ok: true });
      const res = can(action, sari, s);
      expect(res.ok).toBe(false);
    }
  });

  it('checks the approval slot side when side is given', () => {
    expect(can('approve', dewi, { ...s, side: 'product' })).toEqual({ ok: true });
    expect(can('approve', arif, { ...s, side: 'engineering' })).toEqual({ ok: true });
    expect(can('approve', dewi, { ...s, side: 'engineering' })).toEqual({
      ok: false,
      why: 'Only engineering can fill the engineering approval slot. You joined as product.',
    });
    expect(can('approve', arif, { ...s, side: 'product' })).toEqual({
      ok: false,
      why: 'Only product can fill the product approval slot. You joined as engineering.',
    });
  });

  it('allows sales and product to write customer voice, refuses engineering', () => {
    expect(can('write-customer-voice', sari, s)).toEqual({ ok: true });
    expect(can('write-customer-voice', dewi, s)).toEqual({ ok: true });
    expect(can('write-customer-voice', arif, s)).toEqual({
      ok: false,
      why: 'Only sales or product can write the customer voice. You joined as engineering.',
    });
  });

  it('allows anyone to suggest an answer', () => {
    for (const actor of [dewi, arif, sari, agent]) {
      expect(can('suggest-answer', actor, s)).toEqual({ ok: true });
    }
  });

  it('restricts agents to comment, suggest-answer, and edit-summary', () => {
    expect(can('comment', agent, s)).toEqual({ ok: true });
    expect(can('suggest-answer', agent, s)).toEqual({ ok: true });
    expect(can('edit-summary', agent, s)).toEqual({ ok: true });
    for (const action of ['pick-up', 'ask-agent', 'change-thread-type', 'answer-question', 'accept-suggestion', 'write-customer-voice', 'approve', 'confirm-link', 'use-proposal', 'release'] as const) {
      expect(can(action, agent, { ...s, thread: thread2 }).ok).toBe(false);
    }
  });
});

describe('can: resolve, reopen, undo, set-question-for', () => {
  const s = readEpic(demoEpic());
  const sales = { person: 'Sari', side: 'sales' as const, hasAgent: false };
  const eng = { person: 'Arif', side: 'engineering' as const, hasAgent: true };
  it('refuses sales with plain copy', () => {
    expect(can('resolve', sales, s)).toEqual({ ok: false, why: 'Only product or engineering can resolve a thread. You joined as sales.' });
    expect(can('undo', sales, s)).toEqual({ ok: false, why: 'Only product or engineering can undo a change. You joined as sales.' });
    expect(can('set-question-for', sales, s).ok).toBe(false);
    expect(can('reopen', sales, s).ok).toBe(false);
  });
  it('lets product or engineering act, by thread state', () => {
    const open = Object.values(s.threads).find((t) => t.state !== 'resolved')!;
    expect(can('resolve', eng, { ...s, thread: open })).toEqual({ ok: true });
    expect(can('reopen', eng, { ...s, thread: open })).toEqual({ ok: false, why: 'This thread is still open.' });
    expect(can('undo', eng, s)).toEqual({ ok: true });
  });
  it('refuses agents', () => {
    expect(can('undo', { ...eng, isAgent: true }, s).ok).toBe(false);
  });

  it('allows any person (including sales) to move or resize components, and refuses agents', () => {
    expect(can('layout-component', dewi, s)).toEqual({ ok: true });
    expect(can('layout-component', arif, s)).toEqual({ ok: true });
    expect(can('layout-component', sari, s)).toEqual({ ok: true });
    expect(can('layout-component', noAgentProduct, s)).toEqual({ ok: true });
    expect(can('layout-component', agent, s)).toEqual({ ok: false, why: 'Only people can do this.' });
  });

  it('allows any person (including sales) to move or resize task cards, and refuses agents', () => {
    expect(can('layout-task', dewi, s)).toEqual({ ok: true });
    expect(can('layout-task', arif, s)).toEqual({ ok: true });
    expect(can('layout-task', sari, s)).toEqual({ ok: true });
    expect(can('layout-task', noAgentProduct, s)).toEqual({ ok: true });
    expect(can('layout-task', agent, s)).toEqual({ ok: false, why: 'Only people can do this.' });
  });

  it('allows any person (including sales) to remove a person, and refuses agents', () => {
    expect(can('remove-person', dewi, s)).toEqual({ ok: true });
    expect(can('remove-person', arif, s)).toEqual({ ok: true });
    expect(can('remove-person', sari, s)).toEqual({ ok: true });
    expect(can('remove-person', agent, s)).toEqual({ ok: false, why: 'Only people can do this.' });
  });

  it('allows any person to release a thread when its claimer is removed, but still refuses agents', () => {
    expect(can('release', dewi, { ...s, thread: thread1, claimerRemoved: true })).toEqual({ ok: true });
    expect(can('release', sari, { ...s, thread: thread1, claimerRemoved: true })).toEqual({ ok: true });
    expect(can('release', agent, { ...s, thread: thread1, claimerRemoved: true })).toEqual({ ok: false, why: 'Only people can do this.' });
    // Still requires an existing claim.
    expect(can('release', dewi, { ...s, thread: thread2, claimerRemoved: true })).toEqual({ ok: false, why: 'Nobody has this thread.' });
  });
});
