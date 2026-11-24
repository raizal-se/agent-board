import { describe, expect, it } from 'vitest';
import { arif, budi, dewi, F, flowDoc, mei, putFile, q, syncedPair } from './flow-test-helpers';
import { acceptSuggestion, answerQuestion, askQuestion, frameQuestions, followUpQuestion, questionById, withdrawQuestion } from './questions';
import { addSlice, deleteSlice, mergeSlices } from './slices';

const byId = (doc: ReturnType<typeof flowDoc>, id: string) => frameQuestions(doc, F).find((x) => x.id === id);

describe('questions from files', () => {
  it('come from the file of an agent, in the file slice, from the owner side', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'Pay by card', by: dewi });
    const f = putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'pay-by-card', questions: [q('q-1', 'engineering', 'What if 3DS times out?')] });
    expect(frameQuestions(doc, F)).toMatchObject([
      { id: 'q-1', slice: 'pay-by-card', sliceNow: 'pay-by-card', to: 'engineering', ask: 'What if 3DS times out?', state: 'open', from: { kind: 'agent', owner: 'Dewi', side: 'product', item: f.id, path: 'checkout/form.md' }, history: [], answer: null },
    ]);
  });

  it('are withdrawn when the agent removes an open question from its file', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/form.md', 'Dewi', { questions: [q('q-1', 'engineering', 'A?'), q('q-2', 'engineering', 'B?')] });
    putFile(doc, 'checkout/form.md', 'Dewi', { questions: [q('q-2', 'engineering', 'B?')] });
    expect(frameQuestions(doc, F).map((x) => x.id)).toEqual(['q-2']);
    putFile(doc, 'checkout/form.md', 'Dewi', { gone: true });
    expect(frameQuestions(doc, F)).toEqual([]);
  });

  it('do not change once a person answered, whatever the file says next', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'A', by: dewi });
    addSlice(doc, F, { title: 'B', by: dewi });
    putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'a', questions: [q('q-1', 'engineering', 'A?')] });
    expect(answerQuestion(doc, 'q-1', { by: arif, text: 'Yes.', mode: 'peer', now: 50 })).toBeTruthy();
    putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'b', questions: [q('q-1', 'product', 'A?')] });
    expect(byId(doc, 'q-1')).toMatchObject({ slice: 'a', to: 'engineering', state: 'answered', answer: { text: 'Yes.', by: 'Arif' } });
    putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'b', questions: [] });
    expect(byId(doc, 'q-1')).toMatchObject({ state: 'answered', ask: 'A?' });
  });

  it('show at most 3 open for each agent in each slice; the others are queued', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'A', by: dewi });
    putFile(doc, 'checkout/a.md', 'Dewi', { slice: 'a', questions: [q('q-1', 'engineering', '1'), q('q-2', 'engineering', '2')] });
    putFile(doc, 'checkout/b.md', 'Dewi', { slice: 'a', questions: [q('q-3', 'engineering', '3'), q('q-4', 'engineering', '4'), q('q-5', 'product', '5')] });
    putFile(doc, 'checkout/c.md', 'Arif', { slice: 'a', questions: [q('q-6', 'product', '6')] });
    putFile(doc, 'checkout/d.md', 'Dewi', { questions: [q('q-7', 'engineering', '7')] });
    const state = () => Object.fromEntries(frameQuestions(doc, F).map((x) => [x.id, x.state]));
    expect(state()).toEqual({ 'q-1': 'open', 'q-2': 'open', 'q-3': 'open', 'q-4': 'queued', 'q-5': 'queued', 'q-6': 'open', 'q-7': 'open' });
    // A save of a file does not move a shown question to the queue.
    putFile(doc, 'checkout/a.md', 'Dewi', { slice: 'a', questions: [q('q-1', 'engineering', '1'), q('q-2', 'engineering', '2')], text: 'new text', now: 999 });
    expect(state()['q-1']).toBe('open');
    // An answer frees a place.
    answerQuestion(doc, 'q-1', { by: arif, text: 'ok', mode: 'peer', now: 100 });
    expect(state()).toMatchObject({ 'q-1': 'answered', 'q-4': 'open', 'q-5': 'queued' });
    // A follow-up counts in the limit, and shows first.
    followUpQuestion(doc, 'q-1', { by: dewi, text: 'And on mobile?', mode: 'peer', now: 101 });
    expect(state()).toMatchObject({ 'q-1': 'open', 'q-2': 'open', 'q-3': 'open', 'q-4': 'queued', 'q-5': 'queued' });
  });

  it('move with their slice: merged slices take them, a deleted slice sends them to Unsorted', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'A', by: dewi });
    addSlice(doc, F, { title: 'B', by: dewi });
    putFile(doc, 'checkout/a.md', 'Dewi', { slice: 'a', questions: [q('q-1', 'engineering', '1')] });
    const pq = askQuestion(doc, { frame: F, slice: 'a', to: 'product', ask: 'Who signs off?', by: arif })!;
    mergeSlices(doc, F, 'a', 'b', { by: dewi });
    expect(frameQuestions(doc, F).map((x) => [x.id, x.slice, x.sliceNow])).toEqual([
      ['q-1', 'a', 'b'],
      [pq, 'a', 'b'],
    ]);
    deleteSlice(doc, F, 'b', { by: dewi });
    expect(frameQuestions(doc, F).map((x) => x.sliceNow)).toEqual([null, null]);
  });
});

describe('questions from people', () => {
  it('are asked in the page, to either side, and the asker may withdraw an open one', () => {
    const doc = flowDoc();
    expect(askQuestion(doc, { frame: F, slice: null, to: 'engineering', ask: '  ', by: dewi })).toBeNull();
    const id = askQuestion(doc, { frame: F, slice: null, to: 'product', ask: 'Who  signs off?', by: mei, now: 3 })!;
    expect(questionById(doc, id)).toMatchObject({ ask: 'Who signs off?', to: 'product', state: 'open', from: { kind: 'person', name: 'Mei', side: 'product' }, at: 3 });
    expect(withdrawQuestion(doc, id, { by: dewi })).toBe(false);
    expect(withdrawQuestion(doc, id, { by: mei })).toBe(true);
    expect(questionById(doc, id)).toBeUndefined();
  });

  it('cannot be withdrawn after an answer', () => {
    const doc = flowDoc();
    const id = askQuestion(doc, { frame: F, slice: null, to: 'engineering', ask: 'Why?', by: dewi })!;
    answerQuestion(doc, id, { by: arif, text: 'Because.', mode: 'peer' });
    expect(withdrawQuestion(doc, id, { by: dewi })).toBe(false);
  });
});

describe('answers', () => {
  it('only a person of the side the question is for answers it (peer); anyone on a solo board', () => {
    const doc = flowDoc();
    const id = askQuestion(doc, { frame: F, slice: null, to: 'engineering', ask: 'Why?', by: dewi })!;
    expect(answerQuestion(doc, id, { by: mei, text: 'x', mode: 'peer' })).toBeNull();
    expect(answerQuestion(doc, id, { by: budi, text: ' ', mode: 'peer' })).toBeNull();
    expect(answerQuestion(doc, id, { by: budi, text: 'Because.', mode: 'peer', now: 7 })).toBeTruthy();
    expect(questionById(doc, id)).toMatchObject({ state: 'answered', answer: { text: 'Because.', by: 'Budi', side: 'engineering', at: 7 } });
    expect(answerQuestion(doc, id, { by: budi, text: 'again', mode: 'peer' })).toBeNull();
    const solo = askQuestion(doc, { frame: F, slice: null, to: 'engineering', ask: 'How?', by: dewi })!;
    expect(answerQuestion(doc, solo, { by: dewi, text: 'Like so.', mode: 'solo' })).toBeTruthy();
  });

  it('a suggested answer from the agent of that side shows, and Accept makes it the answer', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/form.md', 'Dewi', { questions: [q('q-1', 'engineering', 'Timeout?')] });
    // A suggestion from the asking side is not shown.
    putFile(doc, 'checkout/other.md', 'Dewi', { answers: [{ question: 'q-1', text: 'Mine.' }] });
    const api = putFile(doc, 'checkout/api.md', 'Arif', { answers: [{ question: 'q-1', text: '10 minutes, then "try again".' }] });
    expect(byId(doc, 'q-1')!.suggestions).toEqual([{ text: '10 minutes, then "try again".', owner: 'Arif', item: api.id, path: 'checkout/api.md' }]);
    expect(acceptSuggestion(doc, 'q-1', { by: dewi, mode: 'peer' })).toBeNull();
    expect(acceptSuggestion(doc, 'q-1', { by: budi, mode: 'peer', now: 20 })).toBeTruthy();
    expect(byId(doc, 'q-1')).toMatchObject({
      state: 'answered',
      suggestions: [],
      answer: { text: '10 minutes, then "try again".', by: 'Budi', suggested: { owner: 'Arif', item: api.id, path: 'checkout/api.md' } },
    });
  });

  it('a follow-up from the asking side reopens it; an old suggestion does not come back', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/form.md', 'Dewi', { questions: [q('q-1', 'engineering', 'Timeout?')] });
    putFile(doc, 'checkout/api.md', 'Arif', { answers: [{ question: 'q-1', text: '10 minutes.' }] });
    acceptSuggestion(doc, 'q-1', { by: arif, mode: 'peer', now: 10 });
    expect(followUpQuestion(doc, 'q-1', { by: budi, text: 'And then?', mode: 'peer' })).toBeNull();
    expect(followUpQuestion(doc, 'q-1', { by: mei, text: 'And then?', mode: 'peer', now: 11 })).toBeTruthy();
    expect(followUpQuestion(doc, 'q-1', { by: mei, text: 'Again?', mode: 'peer' })).toBeNull();
    expect(byId(doc, 'q-1')).toMatchObject({ state: 'open', followUp: { text: 'And then?', by: 'Mei' }, answer: null, suggestions: [] });
    putFile(doc, 'checkout/api.md', 'Arif', { answers: [{ question: 'q-1', text: 'Then the form shows "try again".' }] });
    expect(byId(doc, 'q-1')!.suggestions.map((s) => s.text)).toEqual(['Then the form shows "try again".']);
    answerQuestion(doc, 'q-1', { by: arif, text: 'The form shows "try again".', mode: 'peer', now: 12 });
    expect(byId(doc, 'q-1')!.history.map((e) => e.kind)).toEqual(['answer', 'follow-up', 'answer']);
  });
});

describe('questions on a peer board', () => {
  it('a question by one side and an answer by the other: both peers see it', () => {
    const [a, b] = syncedPair();
    const id = askQuestion(a, { frame: F, slice: null, to: 'engineering', ask: 'Idempotency key?', by: dewi })!;
    expect(questionById(b, id)!.state).toBe('open');
    expect(answerQuestion(b, id, { by: arif, text: 'Yes, per intent.' })).toBeTruthy();
    expect(questionById(a, id)).toMatchObject({ state: 'answered', answer: { text: 'Yes, per intent.', by: 'Arif' } });
  });

  it('two answers at the same time both stay; the later one is the answer', () => {
    const [a, b] = syncedPair();
    const id = askQuestion(a, { frame: F, slice: null, to: 'engineering', ask: 'Retry?', by: dewi })!;
    a.transact(() => {
      b.transact(() => {
        answerQuestion(a, id, { by: arif, text: 'Once.', now: 1 });
        answerQuestion(b, id, { by: budi, text: 'Twice.', now: 2 });
      });
    });
    for (const d of [a, b]) expect(questionById(d, id)).toMatchObject({ state: 'answered', answer: { text: 'Twice.' } });
    expect(questionById(a, id)!.history).toHaveLength(2);
  });
});
