import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createEpicDoc, readEpic } from '../maps';
import type { EpicState } from '../types';
import {
  DEPRECATED_REQUESTS_NOTE,
  addComponent,
  addLink,
  addMessage,
  addTask,
  addThread,
  deprecateTask,
  restoreTask,
  setClaim,
  setLease,
  setThreadState,
} from '../writes';
import { agentQueue } from './agent-working';
import { activeEpic, deprecatedWhy, isDeprecated, linkMovePlan, replacementsOf } from './deprecated';
import { needsYou } from './needs-you';
import type { Actor } from './permissions';
import { can } from './permissions';
import { taskStatus } from './status';

const brief = { title: 'Checkout', problem: 'Paying takes three pages.', goal: 'Pay on one screen.', limits: 'No new payment provider.', customerVoice: null };
const product: Actor = { person: 'Product lead', side: 'product', hasAgent: true };
const engineer: Actor = { person: 'Engineer', side: 'engineering', hasAgent: true };
const sales: Actor = { person: 'Sales rep', side: 'sales', hasAgent: false };
const agent: Actor = { person: 'Engineer', side: 'engineering', hasAgent: true, isAgent: true };

/**
 * Tasks 1..5: design -> old -> ship, plus two replacements (a, b) for "old".
 * Links: design->old (confirmed), old->ship (confirmed).
 */
function split() {
  const doc = createEpicDoc(brief);
  const design = addTask(doc, { title: 'Design', goal: 'g', by: 'Product lead', at: 1, id: 'design' });
  const old = addTask(doc, { title: 'Payment page', goal: 'g', by: 'Product lead', at: 2, id: 'old' });
  const ship = addTask(doc, { title: 'Ship', goal: 'g', by: 'Product lead', at: 3, id: 'ship' });
  const a = addTask(doc, { title: 'Card form', goal: 'g', by: 'Product lead', at: 4, id: 'a' });
  const b = addTask(doc, { title: 'Receipt', goal: 'g', by: 'Product lead', at: 5, id: 'b' });
  addLink(doc, { from: design, to: old, by: 'Product lead', byAgent: false, state: 'confirmed', id: 'l-in' });
  addLink(doc, { from: old, to: ship, by: 'Product lead', byAgent: false, state: 'confirmed', id: 'l-out' });
  return { doc, design, old, ship, a, b };
}

const ids = (s: EpicState) => s.tasks.map((t) => t.id);
const pairs = (s: EpicState) => s.links.map((l) => `${l.from}->${l.to}:${l.state}`).sort();

describe('deprecateTask', () => {
  it('stores by, at, reason and replacedBy on the task, and older tasks load without it', () => {
    const { doc, old, a, b, design } = split();
    expect(readEpic(doc).tasks.find((t) => t.id === old)!.deprecated).toBeUndefined();
    const r = deprecateTask(doc, old, { by: 'Product lead', at: 50, reason: '  Split in two.  ', replacedBy: [a, b, a, old, 'missing'] });
    expect(r).not.toBeNull();
    const s = readEpic(doc);
    expect(s.tasks.find((t) => t.id === old)!.deprecated).toEqual({ by: 'Product lead', at: 50, reason: 'Split in two.', replacedBy: [a, b] });
    expect(s.tasks.find((t) => t.id === design)!.deprecated).toBeUndefined();
    expect(isDeprecated(s, old)).toBe(true);
    expect(replacementsOf(s, old).map((t) => t.id)).toEqual([a, b]);
  });

  it('leaves out an empty reason and replacedBy, and refuses a missing or already deprecated task', () => {
    const { doc, old } = split();
    deprecateTask(doc, old, { by: 'Product lead', at: 9, reason: '   ' });
    expect(readEpic(doc).tasks.find((t) => t.id === old)!.deprecated).toEqual({ by: 'Product lead', at: 9 });
    expect(deprecateTask(doc, old, { by: 'Product lead' })).toBeNull();
    expect(deprecateTask(doc, 'nope', { by: 'Product lead' })).toBeNull();
  });

  it('writes in one transaction', () => {
    const { doc, old, a } = split();
    let n = 0;
    doc.on('afterTransaction', () => n++);
    deprecateTask(doc, old, { by: 'Product lead', replacedBy: [a], moveLinks: true });
    expect(n).toBe(1);
  });

  it('keeps the links when not moving; they are hidden while deprecated and come back on restore', () => {
    const { doc, old, a } = split();
    deprecateTask(doc, old, { by: 'Product lead', replacedBy: [a] });
    const s = readEpic(doc);
    expect(pairs(s)).toEqual(['design->old:confirmed', 'old->ship:confirmed']);
    const active = activeEpic(s);
    expect(ids(active)).not.toContain(old);
    expect(active.links).toEqual([]);
    expect(restoreTask(doc, old, { by: 'Product lead' })).toBe(true);
    const back = readEpic(doc);
    expect(back.tasks.find((t) => t.id === old)!.deprecated).toBeNull();
    expect(activeEpic(back).links.map((l) => l.id).sort()).toEqual(['l-in', 'l-out']);
  });

  it('restore is false for a live task', () => {
    const { doc, old } = split();
    expect(restoreTask(doc, old, { by: 'Product lead' })).toBe(false);
  });
});

describe('moving links to the replacements', () => {
  it('turns X->old into X->each replacement and old->Y into each replacement->Y, as proposals', () => {
    const { doc, old, a, b } = split();
    const r = deprecateTask(doc, old, { by: 'Product lead', at: 7, replacedBy: [a, b], moveLinks: true })!;
    expect(r.links.remove.sort()).toEqual(['l-in', 'l-out']);
    expect(r.links.added).toHaveLength(4);
    const s = readEpic(doc);
    expect(pairs(s)).toEqual(['a->ship:proposed', 'b->ship:proposed', 'design->a:proposed', 'design->b:proposed']);
    for (const l of s.links) expect(l).toMatchObject({ by: 'Product lead', byAgent: false, confirmedBy: null });
    // Restore after a move: the old links are gone, the moved ones stay.
    restoreTask(doc, old, { by: 'Product lead' });
    expect(pairs(readEpic(doc))).toHaveLength(4);
  });

  it('skips duplicates, self-links and loops', () => {
    const { doc, old, a, b, ship, design } = split();
    addLink(doc, { from: design, to: a, by: 'Engineer', byAgent: false, state: 'confirmed', id: 'dup' });
    // a -> old: moving it to a would be a self-link (a->a); to b it becomes a->b.
    addLink(doc, { from: a, to: old, by: 'Engineer', byAgent: false, state: 'confirmed', id: 'a-old' });
    // ship -> b already: b->ship would make a loop.
    addLink(doc, { from: ship, to: b, by: 'Engineer', byAgent: true, id: 'ship-b' });
    const plan = linkMovePlan(readEpic(doc), old, [a, b]);
    expect(plan.skipped.map((x) => `${x.from}->${x.to}:${x.why}`)).toEqual(
      expect.arrayContaining(['design->a:duplicate', 'a->a:self-link', expect.stringMatching(/^b->ship:/)]),
    );
    expect(plan.add.map((x) => `${x.from}->${x.to}`).sort()).toEqual(['a->b', 'a->ship', 'design->b']);
    void old;
  });

  it('does nothing without replacements', () => {
    const { doc, old } = split();
    const r = deprecateTask(doc, old, { by: 'Product lead', moveLinks: true })!;
    expect(r.links).toEqual({ remove: [], add: [], skipped: [], added: [] });
    expect(readEpic(doc).links).toHaveLength(2);
  });
});

describe('hidden by default', () => {
  it('activeEpic drops the task, its links, threads and components, and keeps numbers', () => {
    const { doc, old } = split();
    const comp = addComponent(doc, { task: old, type: 'markdown', title: 'Page', file: 'page.md', text: 'x', by: 'Engineer', byAgent: false });
    addThread(doc, { task: old, component: comp, anchor: null, by: 'Engineer', text: 'hi', id: 'th-old' });
    deprecateTask(doc, old, { by: 'Product lead' });
    const s = readEpic(doc);
    const a = activeEpic(s);
    expect(a.tasks.map((t) => t.number)).toEqual([1, 3, 4, 5]);
    expect(a.threads.find((t) => t.id === 'th-old')).toBeUndefined();
    expect(a.components.find((c) => c.id === comp)).toBeUndefined();
    expect(activeEpic(readEpic(createEpicDoc(brief)))).toBeDefined();
  });

  it('a task no longer waits on a deprecated blocker', () => {
    const { doc, old, ship } = split();
    expect(taskStatus(readEpic(doc), ship).waitingOn).toContain(2);
    deprecateTask(doc, old, { by: 'Product lead' });
    expect(taskStatus(readEpic(doc), ship).waitingOn ?? []).not.toContain(2);
  });

  it('needsYou leaves out a deprecated task', () => {
    const { doc, old } = split();
    addThread(doc, { task: old, component: null, anchor: null, type: 'question', to: { person: 'Product lead' }, by: 'Engineer', text: 'Which card types?', id: 'th-q' });
    const before = needsYou(readEpic(doc), { person: 'Product lead', side: 'product' }).length;
    deprecateTask(doc, old, { by: 'Engineer' });
    expect(needsYou(readEpic(doc), { person: 'Product lead', side: 'product' }).length).toBeLessThan(before === 0 ? 1 : before);
  });
});

describe('open agent requests', () => {
  function withRequest() {
    const env = split();
    const { doc, old } = env;
    const th = addThread(doc, { task: old, component: null, anchor: null, by: 'Engineer', text: 'Start', id: 'th-1', at: 10 });
    setClaim(doc, th, { person: 'Engineer', device: 'laptop', at: 11 });
    setThreadState(doc, th, 'agent-working');
    addMessage(doc, { thread: th, by: 'Engineer', byAgent: false, to: 'agent', text: 'Build the form', at: 12 });
    const comp = addComponent(doc, { task: old, type: 'markdown', title: 'Form', file: 'form.md', text: 'x', by: 'Engineer', byAgent: false });
    setLease(doc, { component: comp, thread: th, person: 'Engineer', at: 13 });
    return { ...env, th, comp };
  }

  it('closes them with a system note, moves agent-working back to claimed, and clears leases', () => {
    const { doc, old, th, comp } = withRequest();
    expect(agentQueue(readEpic(doc), 'Engineer')).toHaveLength(1);
    const r = deprecateTask(doc, old, { by: 'Product lead', at: 20 })!;
    expect(r.closedThreads).toEqual([th]);
    const s = readEpic(doc);
    const note = s.messages.find((m) => m.thread === th && m.system);
    expect(note).toMatchObject({ text: DEPRECATED_REQUESTS_NOTE, closesRequests: true, byAgent: false });
    expect(s.threads.find((t) => t.id === th)!.state).toBe('claimed');
    expect(s.leases[comp]).toBeUndefined();
    expect(agentQueue(s, 'Engineer')).toEqual([]);
  });

  it('stay closed after restore', () => {
    const { doc, old } = withRequest();
    deprecateTask(doc, old, { by: 'Product lead', at: 20 });
    restoreTask(doc, old, { by: 'Product lead' });
    expect(agentQueue(readEpic(doc), 'Engineer')).toEqual([]);
  });

  it('a request sent after the note is open again', () => {
    const { doc, old, th } = withRequest();
    deprecateTask(doc, old, { by: 'Product lead', at: 20 });
    restoreTask(doc, old, { by: 'Product lead' });
    addMessage(doc, { thread: th, by: 'Engineer', byAgent: false, to: 'agent', text: 'Again', at: 30 });
    expect(agentQueue(readEpic(doc), 'Engineer').map((q) => q.text)).toEqual(['Again']);
  });

  it('closesRequests is stored only on system messages', () => {
    const doc = new Y.Doc();
    const id = addMessage(doc, { thread: 'epic', by: 'x', byAgent: false, to: 'thread', text: 't', closesRequests: true });
    expect(readEpic(doc).messages.find((m) => m.id === id)!.closesRequests).toBeUndefined();
  });
});

describe('permission', () => {
  it('product and engineering may deprecate and restore; sales and agents may not', () => {
    const { doc, old } = split();
    const s = readEpic(doc);
    expect(can('deprecate-task', product, { ...s, task: old })).toEqual({ ok: true });
    expect(can('deprecate-task', engineer, { ...s, task: old })).toEqual({ ok: true });
    expect(can('deprecate-task', sales, { ...s, task: old })).toEqual({
      ok: false,
      why: 'Only product or engineering can deprecate or restore a task. You joined as sales.',
    });
    expect(can('deprecate-task', agent, { ...s, task: old }).ok).toBe(false);
  });

  it('a deprecated task refuses other writes with copy naming the replacements, but allows restore', () => {
    const { doc, old, a, b } = split();
    addThread(doc, { task: old, component: null, anchor: null, by: 'Engineer', text: 'hi', id: 'th-x' });
    deprecateTask(doc, old, { by: 'Product lead', replacedBy: [a, b] });
    const s = readEpic(doc);
    const why = 'Task 2 · Payment page is deprecated. Use 4 · Card form or 5 · Receipt instead.';
    expect(deprecatedWhy(s, old)).toBe(why);
    const thread = s.threads.find((t) => t.id === 'th-x')!;
    expect(can('comment', product, { ...s, thread })).toEqual({ ok: false, why });
    expect(can('comment', agent, { ...s, thread })).toEqual({ ok: false, why });
    expect(can('pick-up', engineer, { ...s, thread })).toEqual({ ok: false, why });
    expect(can('edit-summary', product, { ...s, task: old })).toEqual({ ok: false, why });
    expect(can('deprecate-task', product, { ...s, task: old })).toEqual({ ok: true });
    // Other tasks are unaffected.
    expect(can('edit-summary', product, { ...s, task: a })).toEqual({ ok: true });
  });

  it('copy without replacements says read-only', () => {
    const { doc, old } = split();
    deprecateTask(doc, old, { by: 'Product lead' });
    expect(deprecatedWhy(readEpic(doc), old)).toBe('Task 2 · Payment page is deprecated. It is read-only.');
  });

  it('copy leaves out a replacement that was deprecated later', () => {
    const { doc, old, a, b } = split();
    deprecateTask(doc, old, { by: 'Product lead', replacedBy: [a, b] });
    deprecateTask(doc, a, { by: 'Product lead' });
    expect(deprecatedWhy(readEpic(doc), old)).toBe('Task 2 · Payment page is deprecated. Use 5 · Receipt instead.');
  });
});
