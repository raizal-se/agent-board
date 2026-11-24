import { describe, expect, it } from 'vitest';
import { agreeItem } from './agreement';
import { setBrief, setBriefReady } from './brief';
import { DEPRECATED_EXPORT_FIELDS, exportBoard } from './export';
import { arif, dewi, F, flow, flowDoc, putFile, q } from './flow-test-helpers';
import { addComment, addHumanEdge, addSticky } from './native';
import { answerQuestion, askQuestion } from './questions';
import { agreeSlice } from './slice-agree';
import { addSlice } from './slices';

/** A frame with a ready brief, two slices, one agreed, an open question and a proposal card. */
function planned() {
  const doc = flowDoc();
  setBrief(doc, F, { title: 'Checkout', problem: 'Slow.', goal: 'Pay fast.', limits: 'No new provider.' }, { by: dewi, now: 1000 });
  setBriefReady(doc, F, true, { by: dewi, now: 2000 });
  putFile(doc, 'checkout/brief.md', 'Dewi', { flow: flow({ brief: { title: 'Checkout', problem: 'Slow.', goal: 'Pay fast.', limits: 'No new provider.' } }) });
  addSlice(doc, F, { title: 'Pay by card', goal: 'Pay.', by: dewi, now: 1 });
  addSlice(doc, F, { title: 'Refunds', goal: 'Give money back.', by: dewi, now: 2 });
  const ui = putFile(doc, 'checkout/card.html', 'Dewi', { slice: 'pay-by-card' });
  const api = putFile(doc, 'checkout/card-api.md', 'Arif', { slice: 'pay-by-card' });
  putFile(doc, 'checkout/refund-ui.md', 'Dewi', { slice: 'refunds', questions: [q('q-aaaaaa', 'engineering', 'How long does a refund take?')] });
  putFile(doc, 'checkout/old.md', 'Arif');
  expect(agreeSlice(doc, F, 'pay-by-card', { by: dewi, now: 3000 })).toBe(true);
  return { doc, ui, api };
}

describe('exportBoard: the planning flow', () => {
  it('holds the brief per frame, the slices with their halves, status and agreement, and Unsorted', () => {
    const { doc, ui, api } = planned();
    const x = exportBoard(doc, { mode: 'solo' });
    expect(x.brief[F]).toMatchObject({ title: 'Checkout', problem: 'Slow.', goal: 'Pay fast.', limits: 'No new provider.', ready: { by: 'Dewi', at: new Date(2000).toISOString() } });
    expect(x.slices.map((s) => [s.id, s.status])).toEqual([
      ['pay-by-card', 'agreed'],
      ['refunds', 'open questions'],
    ]);
    const card = x.slices[0]!;
    expect(card).toMatchObject({ frame: F, title: 'Pay by card', goal: 'Pay.', product: [{ id: ui.id, path: ui.path }], engineering: [{ id: api.id, path: api.path }] });
    expect(card.agreement).toMatchObject({ current: true, accepts: [{ name: 'Dewi', side: 'product' }] });
    expect(card.agreement!.files.map((f) => f.path).sort()).toEqual(['checkout/card-api.md', 'checkout/card.html']);
    expect(x.slices[1]).toMatchObject({ open_questions: 1, questions: ['q-aaaaaa'], cannot_agree: expect.any(String) });
    expect(x.unsorted[F]).toEqual({ product: [], engineering: [{ id: expect.any(String), path: 'checkout/old.md' }], questions: [] });
  });

  it('holds the questions with who asked, the state, the answer and the history', () => {
    const { doc } = planned();
    const person = askQuestion(doc, { frame: F, slice: 'refunds', to: 'product', ask: 'Partial refunds too?', by: arif, now: 4000 })!;
    answerQuestion(doc, 'q-aaaaaa', { by: arif, text: 'Five days.', now: 5000 });
    const x = exportBoard(doc, { mode: 'solo' });
    const agent = x.questions.find((y) => y.id === 'q-aaaaaa')!;
    expect(agent).toMatchObject({
      frame: F,
      slice: 'refunds',
      to: 'engineering',
      ask: 'How long does a refund take?',
      from: { kind: 'agent', owner: 'Dewi', side: 'product', path: 'checkout/refund-ui.md' },
      state: 'answered',
      answer: { kind: 'answer', text: 'Five days.', by: 'Arif', side: 'engineering', at: new Date(5000).toISOString(), suggested_by: null },
    });
    expect(agent.history).toHaveLength(1);
    expect(x.questions.find((y) => y.id === person)).toMatchObject({ from: { kind: 'person', name: 'Arif', side: 'engineering' }, state: 'open', answer: null });
  });

  it('holds the milestone (agreed slices in order) and the session bar per frame', () => {
    const { doc } = planned();
    const x = exportBoard(doc, { mode: 'solo' });
    expect(x.milestone).toEqual([{ frame: F, slice: 'pay-by-card', title: 'Pay by card', agreed_at: new Date(3000).toISOString() }]);
    expect(x.session[F]).toMatchObject({ phase: 'challenge', brief_ready: true, slices: 2, agreed: 1, open_questions: 1, open_for: { product: 0, engineering: 1 }, unsorted_files: 1, all_agreed: false });
    expect(x.session[F]!.text).toBe('2 slices · 1 open question (1 for engineering) · 1 agreed');
  });

  it('gives each file item its slice, its side and whether it is a proposal; stickies have none', () => {
    const { doc } = planned();
    addSticky(doc, { by: dewi, frame: F, x: 0, y: 0, text: 'hi' });
    const x = exportBoard(doc, { mode: 'solo' });
    const byPath = (p: string) => x.items.find((i) => i.path === p)!;
    expect(byPath('checkout/card.html')).toMatchObject({ slice: 'pay-by-card', slice_named: 'pay-by-card', side: 'product', proposal: null });
    expect(byPath('checkout/card-api.md')).toMatchObject({ slice: 'pay-by-card', side: 'engineering' });
    expect(byPath('checkout/old.md')).toMatchObject({ slice: null, slice_named: null, side: 'engineering' });
    expect(byPath('checkout/brief.md')).toMatchObject({ slice: null, proposal: 'brief' });
    expect(x.items.find((i) => i.kind === 'sticky')).toMatchObject({ slice: null, side: null, proposal: null });
    expect(x.notes.some((n) => n.includes('brief.md and slices.md are proposals'))).toBe(true);
  });

  it('keeps items, edges, comments and people; the old fields are still there and marked for removal', () => {
    const { doc, api } = planned();
    const sticky = addSticky(doc, { by: dewi, frame: F, x: 0, y: 0, text: 'retry?' });
    addHumanEdge(doc, { from: sticky, to: api.id, label: 'about', by: dewi });
    addComment(doc, { target: api.id, by: dewi, text: 'timeout?', now: 0 });
    const x = exportBoard(doc, { mode: 'solo' });
    expect(x.edges).toHaveLength(1);
    expect(x.comments[0]!.comments[0]!.text).toBe('timeout?');
    expect(Array.isArray(x.people)).toBe(true);
    expect(x.deprecated).toEqual([...DEPRECATED_EXPORT_FIELDS]);
    expect(x).toHaveProperty('decisions');
    expect(x).toHaveProperty('milestones');
    expect(x).toHaveProperty('stories');
    expect(x.items.find((i) => i.id === api.id)).toHaveProperty('pending_accepts');
    expect(x.notes[0]).toContain('part 2 of the planning flow removes them');
  });

  it('an old board: no slices, all cards in Unsorted, and one note about the old agreements', () => {
    const doc = flowDoc();
    const api = putFile(doc, 'checkout/api.md', 'Arif', { flow: undefined });
    agreeItem(doc, api.id, { by: dewi, now: 1 });
    const x = exportBoard(doc, { mode: 'solo' });
    expect(x.slices).toEqual([]);
    expect(x.brief).toEqual({});
    expect(x.unsorted[F]!.engineering.map((f) => f.path)).toEqual(['checkout/api.md']);
    expect(x.session[F]).toMatchObject({ phase: 'brief', slices: 0 });
    expect(x.notes.filter((n) => n.includes('old agreements on cards'))).toHaveLength(1);
  });

  it('two exports of the same doc are the same (no positions, nothing random)', () => {
    const { doc } = planned();
    expect(JSON.stringify(exportBoard(doc, { mode: 'solo' }))).toBe(JSON.stringify(exportBoard(doc, { mode: 'solo' })));
  });
});
