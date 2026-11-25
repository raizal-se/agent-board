import { describe, expect, it } from 'vitest';
import { briefOf, setBrief, setBriefReady, setCustomerVoice, useBriefProposal } from './brief';
import { exportBoard } from './export';
import { sessionSummary, sliceView } from './flow-view';
import { addSales, arif, budi, dewi, F, flow, flowDoc, putFile, sari } from './flow-test-helpers';
import { currentFunRound, funOf, myFunVote, startFunRound, unvoteFun, voteFun } from './fun';
import { homeworkCandidates, homeworkCounts, setHomework } from './homework';
import { acceptSuggestion, answerQuestion, askQuestion, followUpQuestion, frameQuestions, questionById } from './questions';
import { cannotAgreeAsReason, cannotAnswerReason, mayEditVoice, mayMarkReady } from './roles';
import { agreeSlice, sliceFacts } from './slice-agree';
import { addSlice } from './slices';

/** A peer board with Sari (sales) on it, one slice with both halves, and a brief. */
function teamDoc() {
  const doc = flowDoc({ peer: true });
  addSales(doc);
  setBrief(doc, F, { title: 'Checkout', problem: 'Slow.', goal: 'Pay fast.' }, { by: dewi, now: 1 });
  addSlice(doc, F, { title: 'Pay by card', by: dewi });
  putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'pay-by-card' });
  putFile(doc, 'checkout/api.md', 'Arif', { slice: 'pay-by-card' });
  return doc;
}

describe('sales: the customer voice', () => {
  it('writes the customer voice; product may too, engineering may not', () => {
    const doc = teamDoc();
    expect(setCustomerVoice(doc, F, ' Shops ask for Apple Pay. ', { by: sari, now: 5 })).toBe(true);
    expect(briefOf(doc, F)?.voice).toEqual({ text: 'Shops ask for Apple Pay.', by: 'Sari', at: 5 });
    expect(setCustomerVoice(doc, F, 'Shops ask for Apple Pay and Google Pay.', { by: dewi, now: 6 })).toBe(true);
    expect(briefOf(doc, F)?.voice?.by).toBe('Dewi');
    expect(setCustomerVoice(doc, F, 'Nobody asks.', { by: arif })).toBe(false);
    expect(briefOf(doc, F)?.voice?.text).toBe('Shops ask for Apple Pay and Google Pay.');
    expect(mayEditVoice(dewi, 'peer')).toBe(true);
    expect(mayEditVoice(sari, 'peer')).toBe(true);
    expect(mayEditVoice(arif, 'peer')).toBe(false);
    expect(mayEditVoice(arif, 'solo')).toBe(true);
  });

  it('can write the voice before the brief, and the brief stays not ready', () => {
    const doc = flowDoc({ peer: true });
    addSales(doc);
    expect(setCustomerVoice(doc, F, 'Shops want one tap.', { by: sari, now: 3 })).toBe(true);
    expect(briefOf(doc, F)).toMatchObject({ problem: '', goal: '', ready: null, voice: { text: 'Shops want one tap.' } });
    setBrief(doc, F, { goal: 'Pay fast.' }, { by: dewi });
    expect(briefOf(doc, F)?.voice?.text).toBe('Shops want one tap.');
  });

  it('empty text removes the voice', () => {
    const doc = teamDoc();
    setCustomerVoice(doc, F, 'Shops want one tap.', { by: sari });
    setCustomerVoice(doc, F, '  ', { by: sari });
    expect(briefOf(doc, F)?.voice).toBeUndefined();
  });

  it('does not write the brief, mark it ready or use a brief.md', () => {
    const doc = teamDoc();
    expect(setBrief(doc, F, { goal: 'Sell more.' }, { by: sari })).toBeNull();
    expect(briefOf(doc, F)?.goal).toBe('Pay fast.');
    expect(setBriefReady(doc, F, true, { by: sari })).toBe(false);
    expect(briefOf(doc, F)?.ready).toBeNull();
    expect(mayMarkReady(sari)).toBe(false);
    putFile(doc, 'checkout/brief.md', 'Dewi', { flow: flow({ brief: { title: 'X', problem: 'P', goal: 'G', limits: '' } }) });
    expect(useBriefProposal(doc, F, { by: sari })).toBe(false);
    expect(setBriefReady(doc, F, true, { by: dewi })).toBe(true);
  });

  it('asks questions to either side and asks follow-ups on them', () => {
    const doc = teamDoc();
    const toEng = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Can shops refund?', by: sari, now: 10 })!;
    const toProd = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'product', ask: 'Is it for all shops?', by: sari, now: 11 })!;
    expect(questionById(doc, toEng)).toMatchObject({ to: 'engineering', from: { kind: 'person', name: 'Sari', side: 'sales' }, state: 'open' });
    expect(answerQuestion(doc, toEng, { by: arif, text: 'Yes, in v1.', now: 12 })).toBeTruthy();
    expect(followUpQuestion(doc, toEng, { by: sari, text: 'Partial refunds too?', now: 13 })).toBeTruthy();
    expect(questionById(doc, toEng)).toMatchObject({ state: 'open', followUp: { by: 'Sari', side: 'sales' } });
    // Engineering is not the asking side of a sales question.
    answerQuestion(doc, toEng, { by: arif, text: 'Yes.', now: 14 });
    expect(followUpQuestion(doc, toEng, { by: arif, text: 'More?', now: 15 })).toBeNull();
    expect(questionById(doc, toProd)?.state).toBe('open');
  });

  it('answers no question, not even with Accept, on a peer or a solo board', () => {
    const doc = teamDoc();
    const id = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Refunds?', by: dewi })!;
    expect(answerQuestion(doc, id, { by: sari, text: 'Yes.' })).toBeNull();
    expect(answerQuestion(doc, id, { by: sari, text: 'Yes.', mode: 'solo' })).toBeNull();
    putFile(doc, 'checkout/api.md', 'Arif', { slice: 'pay-by-card', answers: [{ question: id, text: 'Yes, in v1.' }] });
    expect(questionById(doc, id)?.suggestions).toHaveLength(1);
    expect(acceptSuggestion(doc, id, { by: sari })).toBeNull();
    expect(questionById(doc, id)?.state).toBe('open');
    expect(cannotAnswerReason(sari, 'engineering', 'peer')).toMatch(/Sales asks, and does not answer/);
    expect(cannotAnswerReason(arif, 'engineering', 'peer')).toBeNull();
  });

  it('gives no ✓; one product ✓ and one engineering ✓ still agree a slice', () => {
    const doc = teamDoc();
    expect(agreeSlice(doc, F, 'pay-by-card', { by: sari })).toBe(false);
    expect(agreeSlice(doc, F, 'pay-by-card', { by: sari, mode: 'solo' })).toBe(false);
    expect(sliceFacts(doc, F, 'pay-by-card')?.accepts).toEqual([]);
    expect(cannotAgreeAsReason(sari, 'product', 'peer')).toMatch(/Sales gives no ✓/);
    agreeSlice(doc, F, 'pay-by-card', { by: dewi, now: 20 });
    agreeSlice(doc, F, 'pay-by-card', { by: arif, now: 21 });
    expect(sliceFacts(doc, F, 'pay-by-card')?.status).toBe('agreed');
  });

  it('an open question from sales blocks agreement, and the session bar counts it', () => {
    const doc = teamDoc();
    askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Refunds?', by: sari, now: 10 });
    expect(sliceFacts(doc, F, 'pay-by-card')?.cannotAgree).toBe('1 open question');
    const s = sessionSummary(doc, F);
    expect(s.openQuestions).toBe(1);
    expect(s.openFromSales).toBe(1);
    expect(s.text).toBe('1 slice · 1 open question (1 for engineering; 1 from sales) · 0 agreed');
  });

  it('a ✓ a peer wrote with side sales does not count', () => {
    const doc = teamDoc();
    doc.getMap('sliceAccepts').set(`${F}|pay-by-card|Sari`, { frame: F, slice: 'pay-by-card', name: 'Sari', side: 'sales', version: sliceFacts(doc, F, 'pay-by-card')!.version, at: 1 });
    expect(sliceFacts(doc, F, 'pay-by-card')?.accepts).toEqual([]);
  });

  it('the export has the customer voice, the sales person and a note for agents', () => {
    const doc = teamDoc();
    setCustomerVoice(doc, F, 'Shops ask for Apple Pay.', { by: sari, now: 5 });
    askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Refunds?', by: sari, now: 10 });
    const exp = exportBoard(doc);
    expect(exp.brief[F]?.customer_voice).toEqual({ text: 'Shops ask for Apple Pay.', by: 'Sari', at: new Date(5).toISOString() });
    expect(exp.people.find((p) => p.name === 'Sari')?.side).toBe('sales');
    expect(exp.questions[0]?.from).toEqual({ kind: 'person', name: 'Sari', side: 'sales' });
    expect(exp.session[F]?.open_from_sales).toBe(1);
    expect(exp.notes.join(' ')).toMatch(/Sales is the customer voice/);
  });
});

describe('the fun vote', () => {
  it('one vote per person per round; a person may change it; count and average', () => {
    const doc = teamDoc();
    expect(voteFun(doc, F, 4, { by: dewi, now: 100 })).toBe(true);
    expect(voteFun(doc, F, 5, { by: arif, now: 101 })).toBe(true);
    expect(voteFun(doc, F, 2, { by: sari, now: 102 })).toBe(true);
    expect(voteFun(doc, F, 5, { by: sari, now: 103 })).toBe(true);
    const fun = funOf(doc, F);
    expect(fun.current).toMatchObject({ n: 1, at: 100, by: 'Dewi', count: 3, average: 4.7, boring: false });
    expect(myFunVote(fun, 'Sari')).toBe(5);
    expect(myFunVote(fun, 'Budi')).toBeNull();
  });

  it('a score must be 1 to 5', () => {
    const doc = teamDoc();
    for (const bad of [0, 6, 2.5, Number.NaN]) expect(voteFun(doc, F, bad, { by: dewi })).toBe(false);
    expect(funOf(doc, F).current.count).toBe(0);
  });

  it('an average of 3 or lower is boring', () => {
    const doc = teamDoc();
    voteFun(doc, F, 3, { by: dewi });
    voteFun(doc, F, 3, { by: arif });
    expect(funOf(doc, F).current).toMatchObject({ average: 3, boring: true });
    voteFun(doc, F, 4, { by: arif });
    expect(funOf(doc, F).current).toMatchObject({ average: 3.5, boring: false });
  });

  it('a new round keeps the old one; it needs a vote in the current round', () => {
    const doc = teamDoc();
    expect(startFunRound(doc, F, { by: dewi })).toBeNull();
    voteFun(doc, F, 2, { by: dewi, now: 100 });
    voteFun(doc, F, 3, { by: arif, now: 101 });
    expect(startFunRound(doc, F, { by: arif, now: 200 })).toBe(2);
    expect(currentFunRound(doc, F)).toBe(2);
    expect(startFunRound(doc, F, { by: arif })).toBeNull();
    voteFun(doc, F, 5, { by: dewi, now: 201 });
    const fun = funOf(doc, F);
    expect(fun.rounds.map((r) => [r.n, r.count, r.average, r.boring])).toEqual([
      [1, 2, 2.5, true],
      [2, 1, 5, false],
    ]);
    expect(fun.current).toMatchObject({ n: 2, at: 200, by: 'Arif' });
  });

  it('a person takes back a vote', () => {
    const doc = teamDoc();
    voteFun(doc, F, 4, { by: dewi });
    expect(unvoteFun(doc, F, { by: dewi })).toBe(true);
    expect(unvoteFun(doc, F, { by: dewi })).toBe(false);
    expect(funOf(doc, F).current.count).toBe(0);
  });

  it('rounds are per frame', () => {
    const doc = teamDoc();
    voteFun(doc, F, 4, { by: dewi });
    expect(funOf(doc, 'frame:other').current.count).toBe(0);
  });

  it('the export keeps every round with its date, votes and average', () => {
    const doc = teamDoc();
    voteFun(doc, F, 2, { by: dewi, now: 1000 });
    voteFun(doc, F, 4, { by: sari, now: 1001 });
    startFunRound(doc, F, { by: dewi, now: 2000 });
    voteFun(doc, F, 5, { by: arif, now: 2001 });
    expect(exportBoard(doc).fun[F]).toEqual({
      current_round: 2,
      rounds: [
        {
          round: 1,
          started_at: new Date(1000).toISOString(),
          started_by: 'Dewi',
          votes: [
            { name: 'Dewi', side: 'product', score: 2, at: new Date(1000).toISOString() },
            { name: 'Sari', side: 'sales', score: 4, at: new Date(1001).toISOString() },
          ],
          count: 2,
          average: 3,
          boring: true,
        },
        { round: 2, started_at: new Date(2000).toISOString(), started_by: 'Dewi', votes: [{ name: 'Arif', side: 'engineering', score: 5, at: new Date(2001).toISOString() }], count: 1, average: 5, boring: false },
      ],
    });
  });
});

describe('homework', () => {
  it('a person puts one name on an open question: a person of the side it is for', () => {
    const doc = teamDoc();
    const id = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Refunds?', by: sari, now: 10 })!;
    expect(homeworkCandidates(doc, questionById(doc, id)!).map((p) => p.name)).toEqual(['Arif', 'Budi']);
    expect(setHomework(doc, id, 'Dewi', { by: sari })).toBe(false);
    expect(setHomework(doc, id, 'Sari', { by: sari })).toBe(false);
    expect(setHomework(doc, id, 'Nobody', { by: sari })).toBe(false);
    expect(setHomework(doc, id, 'Budi', { by: sari, now: 20 })).toBe(true);
    expect(questionById(doc, id)?.homework).toEqual({ question: id, frame: F, name: 'Budi', by: 'Sari', at: 20 });
  });

  it('the name can change or go', () => {
    const doc = teamDoc();
    const id = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Refunds?', by: dewi, now: 10 })!;
    setHomework(doc, id, 'Budi', { by: dewi, now: 20 });
    expect(setHomework(doc, id, 'Arif', { by: arif, now: 21 })).toBe(true);
    expect(questionById(doc, id)?.homework?.name).toBe('Arif');
    expect(setHomework(doc, id, null, { by: arif })).toBe(true);
    expect(questionById(doc, id)?.homework).toBeNull();
    expect(setHomework(doc, id, null, { by: arif })).toBe(false);
  });

  it('ends when the question is answered, and a follow-up does not bring it back', () => {
    const doc = teamDoc();
    const id = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'Refunds?', by: dewi, now: 10 })!;
    setHomework(doc, id, 'Budi', { by: dewi, now: 20 });
    answerQuestion(doc, id, { by: budi, text: 'Yes.', now: 30 });
    expect(questionById(doc, id)?.homework).toBeNull();
    expect(setHomework(doc, id, 'Budi', { by: dewi, now: 31 })).toBe(false);
    followUpQuestion(doc, id, { by: dewi, text: 'Partial?', now: 40 });
    expect(questionById(doc, id)).toMatchObject({ state: 'open', homework: null });
    expect(setHomework(doc, id, 'Arif', { by: dewi, now: 41 })).toBe(true);
    expect(questionById(doc, id)?.homework?.name).toBe('Arif');
  });

  it('works on an agent question too', () => {
    const doc = teamDoc();
    putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'pay-by-card', questions: [{ id: 'q-1', to: 'engineering', ask: 'Timeout?' }] });
    expect(setHomework(doc, 'q-1', 'Arif', { by: dewi })).toBe(true);
    expect(frameQuestions(doc, F).find((x) => x.id === 'q-1')?.homework?.name).toBe('Arif');
  });

  it('counts per person in the session bar and in the export', () => {
    const doc = teamDoc();
    const a = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'A?', by: dewi, now: 10 })!;
    const b = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'engineering', ask: 'B?', by: sari, now: 11 })!;
    const c = askQuestion(doc, { frame: F, slice: 'pay-by-card', to: 'product', ask: 'C?', by: arif, now: 12 })!;
    setHomework(doc, a, 'Budi', { by: dewi, now: 20 });
    setHomework(doc, b, 'Budi', { by: sari, now: 21 });
    setHomework(doc, c, 'Dewi', { by: arif, now: 22 });
    expect(sessionSummary(doc, F).homework).toEqual([
      { name: 'Budi', count: 2 },
      { name: 'Dewi', count: 1 },
    ]);
    expect(homeworkCounts(sliceView(doc, F).questions)).toEqual(sessionSummary(doc, F).homework);
    const exp = exportBoard(doc);
    expect(exp.session[F]?.homework).toEqual([
      { name: 'Budi', count: 2 },
      { name: 'Dewi', count: 1 },
    ]);
    expect(exp.questions.find((x) => x.id === a)?.homework).toEqual({ name: 'Budi', by: 'Dewi', at: new Date(20).toISOString() });
    answerQuestion(doc, a, { by: budi, text: 'Yes.', now: 30 });
    expect(exportBoard(doc).questions.find((x) => x.id === a)?.homework).toBeNull();
  });
});
