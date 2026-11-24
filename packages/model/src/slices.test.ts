import { describe, expect, it } from 'vitest';
import { arif, dewi, F, flow, flowDoc, putFile } from './flow-test-helpers';
import {
  addSlice,
  deleteSlice,
  dismissSliceProposal,
  frameSlices,
  mergeSlices,
  renameSlice,
  reorderSlices,
  resolveSlice,
  setSliceGoal,
  sliceOf,
  sliceProposal,
  useSliceProposal,
} from './slices';

const entries = [
  { id: 'pay-by-card', title: 'Pay by card', goal: 'A shopper pays by card.' },
  { id: 'refunds', title: 'Refunds', goal: 'Support refunds.' },
];

const ids = (doc: ReturnType<typeof flowDoc>) => frameSlices(doc, F).map((s) => s.id);

describe('slices', () => {
  it('are added, renamed, given a goal and put in order by people', () => {
    const doc = flowDoc();
    expect(addSlice(doc, F, { title: 'Pay by card', by: dewi })).toBe('pay-by-card');
    expect(addSlice(doc, F, { title: 'Pay by card', by: dewi })).toBe('pay-by-card-2');
    expect(addSlice(doc, F, { title: 'Refunds', goal: 'Money back.', by: arif })).toBe('refunds');
    expect(renameSlice(doc, F, 'pay-by-card', 'Card payments', { by: dewi })).toBe(true);
    expect(renameSlice(doc, F, 'pay-by-card', '  ', { by: dewi })).toBe(false);
    setSliceGoal(doc, F, 'pay-by-card', 'A shopper pays by card.', { by: dewi });
    reorderSlices(doc, F, ['refunds', 'pay-by-card'], { by: dewi });
    expect(frameSlices(doc, F).map((s) => [s.id, s.title, s.order])).toEqual([
      ['refunds', 'Refunds', 1],
      ['pay-by-card', 'Card payments', 2],
      ['pay-by-card-2', 'Pay by card', 3],
    ]);
  });

  it('put a file in the slice it names; an unknown, deleted or missing slice is Unsorted; merged files follow', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'A', by: dewi });
    addSlice(doc, F, { title: 'B', by: dewi });
    addSlice(doc, F, { title: 'C', by: dewi });
    const all = () => frameSlices(doc, F, { all: true });
    expect(sliceOf({ flow: flow({ slice: 'a' }) }, all())).toBe('a');
    expect(sliceOf({ flow: flow({ slice: 'nope' }) }, all())).toBeNull();
    expect(sliceOf({ flow: flow() }, all())).toBeNull();
    expect(sliceOf({}, all())).toBeNull();
    expect(mergeSlices(doc, F, 'a', 'b', { by: dewi })).toBe(true);
    expect(sliceOf({ flow: flow({ slice: 'a' }) }, all())).toBe('b');
    expect(mergeSlices(doc, F, 'b', 'c', { by: dewi })).toBe(true);
    expect(resolveSlice(all(), 'a')).toBe('c');
    expect(deleteSlice(doc, F, 'c', { by: dewi })).toBe(true);
    expect(resolveSlice(all(), 'a')).toBeNull();
    expect(ids(doc)).toEqual([]);
    expect(sliceOf({ flow: flow({ slice: 'x', brief: { title: '', problem: '', goal: '', limits: '' } }) }, all())).toBeNull();
  });

  it('bring a deleted slice back when a person adds its id again', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'A', by: dewi });
    deleteSlice(doc, F, 'a', { by: dewi });
    expect(addSlice(doc, F, { title: 'A again', id: 'a', by: dewi })).toBe('a');
    expect(frameSlices(doc, F).map((s) => [s.id, s.title, s.deleted])).toEqual([['a', 'A again', false]]);
  });

  it('refuse a merge into itself or into a deleted slice', () => {
    const doc = flowDoc();
    addSlice(doc, F, { title: 'A', by: dewi });
    addSlice(doc, F, { title: 'B', by: dewi });
    deleteSlice(doc, F, 'b', { by: dewi });
    expect(mergeSlices(doc, F, 'a', 'a', { by: dewi })).toBe(false);
    expect(mergeSlices(doc, F, 'a', 'b', { by: dewi })).toBe(false);
    expect(deleteSlice(doc, F, 'b', { by: dewi })).toBe(false);
  });
});

describe('the slices.md proposal', () => {
  it('is imported once with "Use this", then the doc owns the slices', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries, problems: [] } }) });
    const p = sliceProposal(doc, F)!;
    expect(p).toMatchObject({ first: true, pending: true, path: 'checkout/slices.md', owner: 'Dewi' });
    expect(p.diff.added.map((e) => e.id)).toEqual(['pay-by-card', 'refunds']);
    expect(useSliceProposal(doc, F, { by: dewi })).toBe(true);
    expect(frameSlices(doc, F).map((s) => [s.id, s.title, s.goal])).toEqual(entries.map((e) => [e.id, e.title, e.goal]));
    expect(sliceProposal(doc, F)).toMatchObject({ first: false, pending: false });
    renameSlice(doc, F, 'refunds', 'Money back', { by: arif });
    // A person's change is not a new proposal; the diff shows it, but it does not ask for review.
    expect(sliceProposal(doc, F)!.diff.changed).toEqual([{ id: 'refunds', title: { from: 'Money back', to: 'Refunds' } }]);
    expect(sliceProposal(doc, F)!.pending).toBe(false);
  });

  it('shows a later proposal as a diff to review: added, removed, changed, reordered', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries, problems: [] } }) });
    useSliceProposal(doc, F, { by: dewi });
    putFile(doc, 'checkout/slices.md', 'Dewi', {
      flow: flow({
        slices: {
          entries: [
            { id: 'saved-cards', title: 'Saved cards', goal: 'Pay with a saved card.' },
            { id: 'pay-by-card', title: 'Pay by card', goal: 'A shopper pays by card, with 3DS.' },
          ],
          problems: [],
        },
      }),
    });
    const p = sliceProposal(doc, F)!;
    expect(p.pending).toBe(true);
    expect(p.diff.added.map((e) => e.id)).toEqual(['saved-cards']);
    expect(p.diff.removed.map((s) => s.id)).toEqual(['refunds']);
    expect(p.diff.changed).toEqual([{ id: 'pay-by-card', goal: { from: 'A shopper pays by card.', to: 'A shopper pays by card, with 3DS.' } }]);
    expect(p.diff.reordered).toBe(false);

    // Only some of the changes.
    useSliceProposal(doc, F, { by: dewi, only: ['saved-cards'] });
    expect(ids(doc)).toEqual(['pay-by-card', 'refunds', 'saved-cards']);
    expect(sliceProposal(doc, F)!.pending).toBe(false);

    // All of them: the order is the proposal's, and the removed slice is deleted.
    useSliceProposal(doc, F, { by: dewi });
    expect(ids(doc)).toEqual(['saved-cards', 'pay-by-card']);
    expect(frameSlices(doc, F, { all: true }).find((s) => s.id === 'refunds')!.deleted).toBe(true);
  });

  it('is not new any more after "Not now", until the file changes again', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries, problems: [] } }) });
    expect(dismissSliceProposal(doc, F, { by: dewi })).toBe(true);
    expect(sliceProposal(doc, F)!.pending).toBe(false);
    putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries: entries.slice(0, 1), problems: ['x'] } }) });
    expect(sliceProposal(doc, F)).toMatchObject({ pending: true, problems: ['x'] });
  });

  it('sees a reorder', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries, problems: [] } }) });
    useSliceProposal(doc, F, { by: dewi });
    putFile(doc, 'checkout/slices.md', 'Dewi', { flow: flow({ slices: { entries: [...entries].reverse(), problems: [] } }) });
    expect(sliceProposal(doc, F)!.diff).toMatchObject({ added: [], removed: [], changed: [], reordered: true });
  });
});
