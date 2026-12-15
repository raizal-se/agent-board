import { describe, expect, it } from 'vitest';
import { demoEpic, DEMO_IDS } from '../fixture';
import { createEpicDoc, readEpic } from '../maps';
import { addLink, addTask } from '../writes';
import { linkProblem } from './links';

const brief = { title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null };

describe('linkProblem', () => {
  it('refuses a direct loop with task numbers joined by "then" and no arrows', () => {
    const doc = createEpicDoc(brief);
    const t1 = addTask(doc, { title: 'One', goal: '', by: 'Dewi', at: 1 });
    const t2 = addTask(doc, { title: 'Two', goal: '', by: 'Dewi', at: 2 });
    const t3 = addTask(doc, { title: 'Three', goal: '', by: 'Dewi', at: 3 });
    const t4 = addTask(doc, { title: 'Four', goal: '', by: 'Dewi', at: 4 });
    addLink(doc, { from: t2, to: t4, by: 'Dewi', byAgent: false, state: 'confirmed', at: 5 });

    const s = readEpic(doc);
    const problem = linkProblem(s, t4, t2);
    expect(problem).toBe('This would make a loop: 2 then 4 then 2.');
    expect(problem).not.toContain('→');
    void t1;
    void t3;
  });

  it('refuses a multi-hop loop and a self-link', () => {
    const s = readEpic(demoEpic());
    // Fixture has 1->3 confirmed and 3->5 suggested; adding 5->1 makes a loop 1 -> 3 -> 5 -> 1
    expect(linkProblem(s, DEMO_IDS.tasks.refund, DEMO_IDS.tasks.flow)).toBe(
      'This would make a loop: 1 then 3 then 5 then 1.',
    );
    // Without the shortcut, the loop goes the long way: 2 -> 4 -> 5 -> 2
    expect(linkProblem(s, DEMO_IDS.tasks.refund, DEMO_IDS.tasks.ui)).toBe(
      'This would make a loop: 2 then 4 then 5 then 2.',
    );
    expect(linkProblem(s, DEMO_IDS.tasks.ui, DEMO_IDS.tasks.ui)).toBe(
      'This would make a loop: 2 then 2.',
    );
  });

  it('refuses a duplicate link and allows a valid non-loop link', () => {
    const s = readEpic(demoEpic());
    expect(linkProblem(s, DEMO_IDS.tasks.flow, DEMO_IDS.tasks.ui)).toBe('That link is already on the map.');
    expect(linkProblem(s, DEMO_IDS.tasks.ui, DEMO_IDS.tasks.api)).toBeNull();
  });
});
