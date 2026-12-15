import { describe, expect, it } from 'vitest';
import { demoEpic, demoPayScreen, DEMO_IDS } from './fixture';
import { readEpic } from './maps';
import type { EpicState } from './types';

const s: EpicState = readEpic(demoEpic());
const task = (title: string) => s.tasks.find((t) => t.title === title)!;
const openQuestions = (taskId?: string) => s.threads.filter((t) => t.type === 'question' && t.state !== 'resolved' && (!taskId || t.task === taskId));
const hhmm = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

describe('demoEpic: the "Checkout" epic of the reference screens', () => {
  it('is a v2 epic with its brief and the customer voice by Sari', () => {
    expect(s.meta.schema).toBe(2);
    expect(s.epic).toMatchObject({ title: 'Checkout', goal: 'A buyer pays by card on one screen and gets a receipt.', limits: 'No new payment provider.' });
    expect(s.epic!.customerVoice?.by).toBe('Sari');
  });

  it('has Dewi (product), Arif (engineering), Sari (sales) and Nia (engineering)', () => {
    expect(s.people).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'Dewi', side: 'product' }),
        expect.objectContaining({ name: 'Arif', side: 'engineering' }),
        expect.objectContaining({ name: 'Sari', side: 'sales' }),
        expect.objectContaining({ name: 'Nia', side: 'engineering' }),
      ]),
    );
    expect(s.people).toHaveLength(4);
    expect(Object.fromEntries(s.people.map((p) => [p.name, p.agent]))).toEqual({ Dewi: true, Arif: true, Sari: false, Nia: true });
  });

  it('has 5 tasks, numbered 1..5, from the proposal Dewi used', () => {
    expect(s.tasks.map((t) => [t.number, t.title])).toEqual([
      [1, 'Checkout flow'],
      [2, 'Card form UI'],
      [3, 'Payments API'],
      [4, 'Receipt'],
      [5, 'Refund in one tap'],
    ]);
    const proposal = s.messages.find((m) => m.proposal)!;
    expect(proposal).toMatchObject({ thread: 'epic', by: 'Dewi', byAgent: true });
    expect(proposal.proposal!.usedBy).toBe('Dewi');
  });

  it('has 5 confirmed links and 1 link suggested by Arif\'s agent (Payments API before Refund)', () => {
    const n = (id: string) => s.tasks.find((t) => t.id === id)!.number;
    const pairs = (state: string) => s.links.filter((l) => l.state === state).map((l) => [n(l.from), n(l.to)]);
    expect(pairs('confirmed')).toEqual(expect.arrayContaining([[1, 2], [1, 3], [2, 4], [3, 4], [4, 5]]));
    expect(pairs('confirmed')).toHaveLength(5);
    expect(pairs('proposed')).toEqual([[3, 5]]);
    expect(s.links.find((l) => l.state === 'proposed')).toMatchObject({ by: 'Arif', byAgent: true, confirmedBy: null });
  });

  it('has 3 open question threads: 1 in Card form UI (for Arif), 1 in Payments API, 1 in Receipt', () => {
    expect(openQuestions()).toHaveLength(3);
    expect(openQuestions(task('Card form UI').id)).toHaveLength(1);
    expect(openQuestions(task('Card form UI').id)[0]!.to).toEqual({ person: 'Arif' });
    expect(openQuestions(task('Payments API').id)).toHaveLength(1);
    expect(openQuestions(task('Receipt').id)).toHaveLength(1);
  });

  it('Card form UI has 5 components, a summary, and Dewi\'s product approval only', () => {
    const t = task('Card form UI');
    expect(s.components.filter((c) => c.task === t.id).map((c) => [c.type, c.title])).toEqual([
      ['page', 'Pay screen'],
      ['page', 'Declined card'],
      ['diagram', 'Card form states'],
      ['markdown', 'Validation rules'],
      ['markdown', 'Copy for errors'],
    ]);
    expect(s.summaries[t.id]).toMatchObject({ decided: expect.arrayContaining(['Guests give an email for the receipt']), size: 'M' });
    expect(s.approvals.filter((a) => a.task === t.id)).toMatchObject([{ side: 'product', person: 'Dewi' }]);
    expect(s.threads.filter((th) => th.task === t.id).map((th) => [th.number, th.id])).toEqual([
      [1, 'th-ui-1'],
      [2, 'th-ui-2'],
      [3, 'th-ui-3'],
      [4, 'th-ui-4'],
    ]);
  });

  it('Checkout flow is approved by Dewi and Arif against its current summary and heads', () => {
    const t = task('Checkout flow');
    const approvals = s.approvals.filter((a) => a.task === t.id);
    expect(approvals.map((a) => [a.side, a.person])).toEqual([
      ['engineering', 'Arif'],
      ['product', 'Dewi'],
    ]);
    const heads = Object.fromEntries(s.components.filter((c) => c.task === t.id).map((c) => [c.id, c.head]));
    for (const a of approvals) {
      expect(a.summaryVersion).toBe(s.summaries[t.id]!.version);
      expect(a.summaryHash).toBe(s.summaries[t.id]!.hash);
      expect(a.heads).toEqual(heads);
    }
  });

  it('Payments API has Arif\'s agent working, with a lease; Refund has nobody working on it', () => {
    const api = s.threads.filter((th) => th.task === task('Payments API').id && th.state === 'agent-working');
    expect(api).toHaveLength(1);
    expect(api[0]!.claim?.person).toBe('Arif');
    expect(Object.values(s.leases)).toMatchObject([{ thread: api[0]!.id, person: 'Arif' }]);
    const refund = task('Refund in one tap');
    expect(s.threads.filter((th) => th.task === refund.id)).toEqual([]);
    expect(s.components.filter((c) => c.task === refund.id).map((c) => c.type)).toEqual(['markdown']);
  });

  it('thread 1 is on the Pay screen, claimed by Arif, decided by Dewi, with the 6 messages of brief section 7 in order', () => {
    const t = task('Card form UI');
    const th = s.threads.find((x) => x.task === t.id && x.number === 1)!;
    const pay = s.components.find((c) => c.id === th.component)!;
    expect(pay.title).toBe('Pay screen');
    expect(th.anchor?.label).toBe('Email field');
    expect(th.claim).toMatchObject({ person: 'Arif' });
    expect(hhmm(th.claim!.at)).toBe('10:22');
    expect(th.type).toBe('decision');
    expect(th.decision).toMatchObject({ text: "Guests give an email for the receipt. Logged-in buyers don't.", by: 'Dewi' });
    expect(hhmm(th.decision!.at)).toBe('10:27');

    const msgs = s.messages.filter((m) => m.thread === th.id);
    expect(msgs.map((m) => [m.by, m.byAgent, m.to, hhmm(m.at)])).toEqual([
      ['Sari', false, 'thread', '10:20'],
      ['Arif', false, 'agent', '10:22'],
      ['Arif', true, 'thread', '10:23'],
      ['Dewi', false, 'thread', '10:25'],
      ['Arif', false, 'agent', '10:25'],
      ['Arif', true, 'thread', '10:26'],
    ]);
    expect(msgs[0]!.text).toBe('Customers ask this a lot: can guests get the receipt by email?');
    expect(msgs[3]!.text).toBe('Required only for guests, please. Logged-in buyers already have an email.');

    // The change cards: Pay screen + Validation rules, then Pay screen again, all from thread 1.
    const title = (v: string) => s.components.find((c) => c.id === s.versions[v]!.component)!.title;
    expect(msgs[2]!.change!.map(title)).toEqual(['Pay screen', 'Validation rules']);
    expect(msgs[5]!.change!.map(title)).toEqual(['Pay screen']);
    for (const v of [...msgs[2]!.change!, ...msgs[5]!.change!]) expect(s.versions[v]).toMatchObject({ thread: th.id, by: 'Arif', byAgent: true });
    // Pay screen: written by Dewi's agent, now at the second change of Arif's agent.
    expect(pay).toMatchObject({ author: 'Dewi', byAgent: true, head: msgs[5]!.change![0] });
  });

  it('is the same document every time', () => {
    expect(readEpic(demoEpic())).toEqual(readEpic(demoEpic()));
  });

  it('every page is self-contained: inline style, Inter, no external loads or storage', () => {
    for (const c of s.components.filter((x) => x.type === 'page')) {
      const text = s.versions[c.head]!.text;
      expect(text).toContain('<style>');
      expect(text).toContain('font-family:Inter,system-ui,-apple-system,sans-serif');
      expect(text).not.toMatch(/https?:|<link|<script|@import|localStorage|sessionStorage|indexedDB/);
    }
  });
});

describe('demoEpic options: the start of the team e2e', () => {
  const base = Date.UTC(2030, 0, 1);
  const time = (h: number, m: number, sec = 0) => base + ((h - 9) * 3600 + m * 60 + sec) * 1000;
  const start = readEpic(demoEpic({ cardFormUi: 'start', people: false, time, payScreen: demoPayScreen({ heading: 'Pay for your oder' }) }));
  const ui = start.tasks.find((t) => t.id === DEMO_IDS.tasks.ui)!;

  it('keeps the 5 tasks and links, without members', () => {
    expect(start.tasks.map((t) => [t.number, t.title])).toEqual(s.tasks.map((t) => [t.number, t.title]));
    expect(start.links.length).toBe(s.links.length);
    expect(start.people).toEqual([]);
  });

  it('Card form UI is before thread 1: first Pay screen, no approval, the question for Arif open', () => {
    const pay = start.components.find((c) => c.id === DEMO_IDS.payScreen)!;
    expect(start.versions[pay.head]!.text).toContain('Pay for your oder');
    expect(start.versions[pay.head]!.text).not.toContain('Email for your receipt');
    expect(start.approvals.filter((a) => a.task === ui.id)).toEqual([]);
    expect(start.summaries[ui.id]!.open).toEqual(['Does 3-D Secure open in a popup or a new page?']);
    expect(start.threads.filter((th) => th.task === ui.id).map((th) => [th.number, th.id])).toEqual([
      [1, 'th-ui-2'],
      [2, 'th-ui-3'],
      [3, 'th-ui-4'],
    ]);
  });

  it('uses the given clock', () => {
    expect(Math.max(...start.messages.map((m) => m.at))).toBeLessThanOrEqual(time(10, 40));
    expect(Math.min(...start.messages.map((m) => m.at))).toBeGreaterThanOrEqual(time(9, 0));
  });
});
