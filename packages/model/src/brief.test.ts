import { describe, expect, it } from 'vitest';
import { briefOf, briefProposal, setBrief, setBriefReady, useBriefProposal } from './brief';
import { arif, dewi, F, flow, flowDoc, putFile } from './flow-test-helpers';

const proposal = { title: 'Checkout', problem: 'People drop out.', goal: 'Pay in one step.', limits: 'No new provider.' };

describe('the brief', () => {
  it('is written by a person and marked ready by a person', () => {
    const doc = flowDoc();
    expect(briefOf(doc, F)).toBeNull();
    expect(setBriefReady(doc, F, true, { by: dewi })).toBe(false);
    setBrief(doc, F, { title: 'Checkout', goal: ' Pay in one step. ' }, { by: dewi, now: 5 });
    setBrief(doc, F, { limits: 'No new provider.' }, { by: arif, now: 6 });
    expect(briefOf(doc, F)).toMatchObject({ title: 'Checkout', goal: 'Pay in one step.', limits: 'No new provider.', problem: '', ready: null, by: 'Arif', updatedAt: 6 });
    expect(setBriefReady(doc, F, true, { by: dewi, now: 7 })).toBe(true);
    expect(briefOf(doc, F)!.ready).toEqual({ by: 'Dewi', at: 7 });
    setBrief(doc, F, { goal: 'Pay in two steps.' }, { by: dewi });
    expect(briefOf(doc, F)!.ready).toEqual({ by: 'Dewi', at: 7 });
    setBriefReady(doc, F, false, { by: arif });
    expect(briefOf(doc, F)!.ready).toBeNull();
  });

  it('takes an agent proposal from brief.md with "Use this", and says when they differ', () => {
    const doc = flowDoc();
    expect(briefProposal(doc, F)).toBeNull();
    const file = putFile(doc, 'checkout/brief.md', 'Dewi', { flow: flow({ brief: proposal }) });
    expect(briefProposal(doc, F)).toMatchObject({ item: file.id, path: 'checkout/brief.md', owner: 'Dewi', proposal, differs: true });
    expect(useBriefProposal(doc, F, { by: dewi, now: 9 })).toBe(true);
    expect(briefOf(doc, F)).toMatchObject({ ...proposal, ready: null, source: { item: file.id, hash: file.hash } });
    expect(briefProposal(doc, F)!.differs).toBe(false);

    putFile(doc, 'checkout/brief.md', 'Dewi', { flow: flow({ brief: { ...proposal, goal: 'Pay with one tap.' } }) });
    expect(briefProposal(doc, F)!.differs).toBe(true);
    setBrief(doc, F, { goal: 'Pay with one tap.' }, { by: arif });
    expect(briefProposal(doc, F)!.differs).toBe(false);
  });

  it('has no proposal from a deleted brief.md', () => {
    const doc = flowDoc();
    putFile(doc, 'checkout/brief.md', 'Dewi', { flow: flow({ brief: proposal }), gone: true });
    expect(briefProposal(doc, F)).toBeNull();
    expect(useBriefProposal(doc, F, { by: dewi })).toBe(false);
  });
});
