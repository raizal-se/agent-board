import { describe, expect, it } from 'vitest';
import { arif, budi, dewi, F, flowDoc, mei, putFile, q, syncedPair } from './flow-test-helpers';
import { itemsMap } from './items';
import { answerQuestion, askQuestion } from './questions';
import { agreeSlice, frameFacts, milestoneOf, settleSliceAgreements, sliceAcceptKey, sliceAcceptsMap, sliceFacts, unagreeSlice } from './slice-agree';
import { addSlice, deleteSlice, mergeSlices } from './slices';

function twoHalves(doc: ReturnType<typeof flowDoc>, slice = 'pay') {
  addSlice(doc, F, { title: slice, id: slice, by: dewi });
  putFile(doc, `checkout/${slice}-form.html`, 'Dewi', { slice });
  putFile(doc, `checkout/${slice}-api.md`, 'Arif', { slice });
}

const facts = (doc: ReturnType<typeof flowDoc>, slice = 'pay', mode: 'solo' | 'peer' = 'peer') => sliceFacts(doc, F, slice, { mode })!;

describe('slice status', () => {
  it('drafting, then ready to agree with both halves, open questions block it, then agreed', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'Pay', id: 'pay', by: dewi });
    expect(facts(doc)).toMatchObject({ status: 'drafting', cannotAgree: 'No product half yet' });
    putFile(doc, 'checkout/form.html', 'Dewi', { slice: 'pay' });
    putFile(doc, 'checkout/form-error.html', 'Dewi', { slice: 'pay' });
    expect(facts(doc)).toMatchObject({ status: 'drafting', cannotAgree: 'No engineering half yet' });
    putFile(doc, 'checkout/api.md', 'Arif', { slice: 'pay', questions: [q('q-1', 'product', 'Which cards?')] });
    const f = facts(doc);
    expect(f.product.map((x) => x.path)).toEqual(['checkout/form-error.html', 'checkout/form.html']);
    expect(f.engineering.map((x) => x.path)).toEqual(['checkout/api.md']);
    expect(f).toMatchObject({ status: 'open questions', open: 1, openFor: { product: 1, engineering: 0 }, cannotAgree: '1 open question' });
    expect(agreeSlice(doc, F, 'pay', { by: dewi, mode: 'peer' })).toBe(false);
    answerQuestion(doc, 'q-1', { by: dewi, text: 'Visa.', mode: 'peer' });
    expect(facts(doc)).toMatchObject({ status: 'ready to agree', cannotAgree: null, open: 0 });
  });

  it('the side of a file is its owner side, not its area', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'Pay', id: 'pay', by: dewi });
    const f = putFile(doc, 'checkout/form.md', 'Dewi', { slice: 'pay' });
    itemsMap(doc).set(f.id, { ...f, area: 'engineering' });
    expect(facts(doc).product).toHaveLength(1);
    expect(facts(doc).engineering).toHaveLength(0);
  });

  it('queued questions block too, and the count says how many wait', () => {
    const doc = flowDoc();
    twoHalves(doc);
    putFile(doc, 'checkout/x.md', 'Arif', { slice: 'pay', questions: ['1', '2', '3', '4', '5'].map((n) => q(`q-${n}`, 'product', n)) });
    expect(facts(doc)).toMatchObject({ open: 5, queued: [{ owner: 'Arif', count: 2 }], cannotAgree: '5 open questions' });
  });
});

describe('agree per slice', () => {
  it('needs one ✓ per side; two of one side count once; then takes a snapshot', () => {
    const doc = flowDoc();
    twoHalves(doc);
    expect(agreeSlice(doc, F, 'pay', { by: dewi, mode: 'peer', now: 1 })).toBe(true);
    expect(agreeSlice(doc, F, 'pay', { by: mei, mode: 'peer', now: 2 })).toBe(true);
    expect(facts(doc)).toMatchObject({ status: 'ready to agree', agreement: null, accepts: [{ name: 'Dewi' }, { name: 'Mei' }] });
    expect(agreeSlice(doc, F, 'pay', { by: arif, mode: 'peer', now: 3 })).toBe(true);
    const f = facts(doc);
    expect(f.status).toBe('agreed');
    expect(f.agreement!.files.map((x) => [x.path, x.side])).toEqual([
      ['checkout/pay-form.html', 'product'],
      ['checkout/pay-api.md', 'engineering'],
    ]);
    expect(f.agreement!.accepts.map((a) => a.name)).toEqual(['Dewi', 'Mei', 'Arif']);
    expect(agreeSlice(doc, F, 'pay', { by: budi, mode: 'peer' })).toBe(false);
    expect(milestoneOf(frameFacts(doc, F, { mode: 'peer' })).map((s) => s.slice.id)).toEqual(['pay']);
  });

  it('one ✓ is enough on a solo board', () => {
    const doc = flowDoc();
    twoHalves(doc);
    agreeSlice(doc, F, 'pay', { by: dewi, mode: 'solo' });
    expect(facts(doc, 'pay', 'solo').status).toBe('agreed');
  });

  it('a change to a file of an agreed slice: "changed after agreement", both ✓ cleared, the snapshot stays', () => {
    const doc = flowDoc();
    twoHalves(doc);
    agreeSlice(doc, F, 'pay', { by: dewi, mode: 'peer' });
    agreeSlice(doc, F, 'pay', { by: arif, mode: 'peer' });
    const snap = facts(doc).agreement!;
    putFile(doc, 'checkout/pay-api.md', 'Arif', { slice: 'pay', text: 'v2' });
    const f = facts(doc);
    expect(f).toMatchObject({ status: 'changed after agreement', accepts: [], cannotAgree: null });
    expect(f.agreement).toEqual(snap);
    expect(milestoneOf(frameFacts(doc, F, { mode: 'peer' }))).toEqual([]);
    agreeSlice(doc, F, 'pay', { by: dewi, mode: 'peer' });
    agreeSlice(doc, F, 'pay', { by: arif, mode: 'peer' });
    expect(facts(doc).status).toBe('agreed');
    expect(facts(doc).agreement!.files.find((x) => x.path.endsWith('api.md'))!.text).toBe('v2');
  });

  it('a new file, a file that leaves, a merge in, or a new question also change an agreed slice', () => {
    const cases: ((doc: ReturnType<typeof flowDoc>) => void)[] = [
      (doc) => putFile(doc, 'checkout/more.md', 'Arif', { slice: 'pay' }),
      (doc) => putFile(doc, 'checkout/pay-api.md', 'Arif', { slice: null }),
      (doc) => putFile(doc, 'checkout/pay-api.md', 'Arif', { slice: 'pay', gone: true }),
      (doc) => {
        addSlice(doc, F, { title: 'Other', id: 'other', by: dewi });
        putFile(doc, 'checkout/o.md', 'Dewi', { slice: 'other' });
        mergeSlices(doc, F, 'other', 'pay', { by: dewi });
      },
      (doc) => askQuestion(doc, { frame: F, slice: 'pay', to: 'engineering', ask: 'Push back: why?', by: mei }),
    ];
    for (const change of cases) {
      const doc = flowDoc();
      twoHalves(doc);
      agreeSlice(doc, F, 'pay', { by: dewi, mode: 'peer' });
      agreeSlice(doc, F, 'pay', { by: arif, mode: 'peer' });
      change(doc);
      expect(facts(doc).status).toBe('changed after agreement');
    }
  });

  it('a person takes back a ✓ before agreement; a deleted slice is gone from the facts', () => {
    const doc = flowDoc();
    twoHalves(doc);
    agreeSlice(doc, F, 'pay', { by: dewi, mode: 'peer' });
    expect(unagreeSlice(doc, F, 'pay', { by: arif })).toBe(false);
    expect(unagreeSlice(doc, F, 'pay', { by: dewi })).toBe(true);
    expect(sliceAcceptsMap(doc).has(sliceAcceptKey(F, 'pay', 'Dewi'))).toBe(false);
    deleteSlice(doc, F, 'pay', { by: dewi });
    expect(sliceFacts(doc, F, 'pay')).toBeUndefined();
    expect(frameFacts(doc, F).unsorted.product.map((f) => f.path)).toEqual(['checkout/pay-form.html']);
  });
});

describe('agree per slice on a peer board', () => {
  it('two ✓ of one side count once; the other side on the other peer agrees it for both', () => {
    const [a, b] = syncedPair();
    twoHalves(a);
    a.transact(() => {
      b.transact(() => {
        agreeSlice(a, F, 'pay', { by: dewi });
        agreeSlice(b, F, 'pay', { by: mei });
      });
    });
    for (const d of [a, b]) expect(sliceFacts(d, F, 'pay')).toMatchObject({ status: 'ready to agree', accepts: [{ side: 'product' }, { side: 'product' }] });
    expect(agreeSlice(b, F, 'pay', { by: arif })).toBe(true);
    for (const d of [a, b]) expect(sliceFacts(d, F, 'pay')!.status).toBe('agreed');
  });

  it('two sides at the same moment: settle agrees it', () => {
    const [a, b] = syncedPair();
    twoHalves(a);
    a.transact(() => {
      b.transact(() => {
        agreeSlice(a, F, 'pay', { by: dewi, now: 1 });
        agreeSlice(b, F, 'pay', { by: arif, now: 2 });
      });
    });
    expect(sliceFacts(a, F, 'pay')!.status).toBe('ready to agree');
    expect(settleSliceAgreements(a, 5)).toEqual([`${F}|pay`]);
    for (const d of [a, b]) expect(sliceFacts(d, F, 'pay')!.status).toBe('agreed');
    expect(settleSliceAgreements(b, 6)).toEqual([]);
  });
});
