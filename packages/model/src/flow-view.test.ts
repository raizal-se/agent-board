import { describe, expect, it } from 'vitest';
import { setBrief, setBriefReady } from './brief';
import { arif, dewi, F, flow, flowDoc, putFile, q } from './flow-test-helpers';
import { sessionSummary, sliceTickets, sliceView, ticketsMarkdown } from './flow-view';
import { answerQuestion, askQuestion, followUpQuestion } from './questions';
import { agreeSlice } from './slice-agree';
import { addSlice, deleteSlice } from './slices';

describe('sliceView', () => {
  it('gives the brief, the proposals, each slice in order with its halves and questions, and Unsorted', () => {
    const doc = flowDoc();
    setBrief(doc, F, { title: 'Checkout', goal: 'Pay fast.' }, { by: dewi });
    const briefFile = putFile(doc, 'checkout/brief.md', 'Dewi', { flow: flow({ brief: { title: 'Checkout', problem: '', goal: 'Pay fast.', limits: '' } }) });
    const slicesFile = putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries: [{ id: 'b', title: 'B', goal: '' }], problems: [] } }) });
    addSlice(doc, F, { title: 'B', by: dewi });
    addSlice(doc, F, { title: 'A', by: dewi });
    putFile(doc, 'checkout/a.html', 'Dewi', { slice: 'a' });
    putFile(doc, 'checkout/old.md', 'Arif');
    putFile(doc, 'checkout/lost.md', 'Dewi', { slice: 'nowhere', questions: [q('q-9', 'engineering', 'Lost?')] });
    putFile(doc, 'checkout/b-api.md', 'Arif', { slice: 'b' });
    const v = sliceView(doc, F, { mode: 'peer' });
    expect(v.brief!.goal).toBe('Pay fast.');
    expect(v.briefProposal).toMatchObject({ item: briefFile.id, differs: false });
    expect(v.sliceProposal).toMatchObject({ item: slicesFile.id, pending: true });
    expect(v.proposals.map((f) => f.path)).toEqual(['checkout/brief.md', 'checkout/slices.md']);
    expect(v.slices.map((s) => [s.slice.id, s.status, s.product.length, s.engineering.length])).toEqual([
      ['b', 'drafting', 0, 1],
      ['a', 'drafting', 1, 0],
    ]);
    expect(v.unsorted.product.map((f) => f.path)).toEqual(['checkout/lost.md']);
    expect(v.unsorted.engineering.map((f) => f.path)).toEqual(['checkout/old.md']);
    expect(v.unsorted.questions.map((x) => x.id)).toEqual(['q-9']);
    expect(v.milestone).toEqual([]);
  });

  it('puts every card of an old board in Unsorted', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/api.md', 'Arif', { flow: undefined });
    const v = sliceView(doc, F);
    expect(v.slices).toEqual([]);
    expect(v.unsorted.engineering).toHaveLength(1);
  });
});

describe('sessionSummary', () => {
  it('works out the phase from the brief and the slice states', () => {
    const doc = flowDoc();
    const phase = () => sessionSummary(doc, F, { mode: 'peer' }).phase;
    expect(phase()).toBe('brief');
    setBrief(doc, F, { goal: 'Pay fast.' }, { by: dewi });
    expect(phase()).toBe('brief');
    setBriefReady(doc, F, true, { by: dewi });
    expect(phase()).toBe('slices');
    addSlice(doc, F, { title: 'Pay', id: 'pay', by: dewi });
    expect(phase()).toBe('draft');
    putFile(doc, 'checkout/form.html', 'Dewi', { slice: 'pay', questions: [q('q-1', 'engineering', 'Timeout?')] });
    expect(phase()).toBe('challenge');
    answerQuestion(doc, 'q-1', { by: arif, text: '10 minutes.', mode: 'peer' });
    expect(phase()).toBe('draft');
    putFile(doc, 'checkout/api.md', 'Arif', { slice: 'pay' });
    expect(phase()).toBe('agree');
  });

  it('counts slices, open questions by side, and agreed slices', () => {
    const doc = flowDoc();
    for (const id of ['a', 'b', 'c', 'd', 'e']) addSlice(doc, F, { title: id, by: dewi });
    putFile(doc, 'checkout/a1.md', 'Dewi', { slice: 'a' });
    putFile(doc, 'checkout/a2.md', 'Arif', { slice: 'a' });
    agreeSlice(doc, F, 'a', { by: dewi, mode: 'peer' });
    agreeSlice(doc, F, 'a', { by: arif, mode: 'peer' });
    putFile(doc, 'checkout/b.md', 'Dewi', { slice: 'b', questions: [q('q-1', 'engineering', '1'), q('q-2', 'engineering', '2')] });
    askQuestion(doc, { frame: F, slice: 'c', to: 'product', ask: '3', by: arif });
    putFile(doc, 'checkout/loose.md', 'Dewi');
    const s = sessionSummary(doc, F, { mode: 'peer' });
    expect(s).toMatchObject({ slices: 5, agreed: 1, openQuestions: 3, openFor: { product: 1, engineering: 2 }, unsortedFiles: 1, allAgreed: false });
    expect(s.text).toBe('5 slices · 3 open questions (2 for engineering, 1 for product) · 1 agreed');
    deleteSlice(doc, F, 'b', { by: dewi });
    // The questions of a deleted slice go to Unsorted and still count.
    expect(sessionSummary(doc, F, { mode: 'peer' }).text).toBe('4 slices · 3 open questions (2 for engineering, 1 for product) · 1 agreed');
  });
});

describe('sliceTickets', () => {
  it('makes one markdown ticket per agreed slice, in slice order, from the snapshot', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'Refunds', id: 'refunds', goal: 'Money back.', by: dewi });
    addSlice(doc, F, { title: 'Pay by card', id: 'pay', goal: 'A shopper pays by card.', by: dewi });
    addSlice(doc, F, { title: 'Not agreed', id: 'later', by: dewi });
    putFile(doc, 'checkout/form.html', 'Dewi', { slice: 'pay', text: '<form>card</form>' });
    putFile(doc, 'checkout/api.md', 'Arif', { slice: 'pay', text: 'POST /intents', questions: [q('q-1', 'product', 'Which cards?')] });
    answerQuestion(doc, 'q-1', { by: dewi, text: 'Visa.', mode: 'peer', now: 1 });
    followUpQuestion(doc, 'q-1', { by: arif, text: 'Amex?', mode: 'peer', now: 2 });
    answerQuestion(doc, 'q-1', { by: dewi, text: 'Visa and Amex.', mode: 'peer', now: 3 });
    putFile(doc, 'checkout/r1.md', 'Dewi', { slice: 'refunds', text: 'refund page' });
    putFile(doc, 'checkout/r2.md', 'Arif', { slice: 'refunds', text: 'refund api' });
    for (const s of ['pay', 'refunds']) {
      agreeSlice(doc, F, s, { by: dewi, mode: 'peer', now: Date.UTC(2026, 10, 25) });
      agreeSlice(doc, F, s, { by: arif, mode: 'peer', now: Date.UTC(2026, 10, 25) });
    }
    const tickets = sliceTickets(doc, F, { mode: 'peer' });
    expect(tickets.map((t) => t.slice)).toEqual(['refunds', 'pay']);
    const pay = tickets[1]!.markdown;
    expect(pay).toContain('# Pay by card');
    expect(pay).toContain('**Goal:** A shopper pays by card.');
    expect(pay).toContain('Agreed by Dewi (product), Arif (engineering) on 2026-11-25.');
    expect(pay).toContain('## Product\n\n#### checkout/form.html\n\n```html\n<form>card</form>\n```');
    expect(pay).toContain('## Engineering\n\n#### checkout/api.md\n\nPOST /intents');
    expect(pay).toContain("- **Q** (Arif's agent to product): Which cards?\n  - **A** (Dewi, product): Visa.\n  - **Follow-up** (Arif): Amex?\n  - **A** (Dewi, product): Visa and Amex.");
    expect(ticketsMarkdown(tickets)).toContain('\n\n---\n\n# Pay by card');

    putFile(doc, 'checkout/r2.md', 'Arif', { slice: 'refunds', text: 'refund api v2' });
    expect(sliceTickets(doc, F, { mode: 'peer' }).map((t) => t.slice)).toEqual(['pay']);
    expect(ticketsMarkdown([])).toBe('');
  });
});
