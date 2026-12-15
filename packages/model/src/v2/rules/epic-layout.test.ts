import { describe, expect, it } from 'vitest';
import { demoEpic, DEMO_IDS } from '../fixture';
import { readEpic } from '../maps';
import { setTaskPlace } from '../writes';
import { autoLayout } from './epic-layout';

describe('autoLayout', () => {
  it('puts every task strictly right of all its blockers (confirmed and proposed)', () => {
    const s = readEpic(demoEpic());
    const pos = autoLayout(s);
    for (const l of s.links) {
      expect(pos[l.to]!.x).toBeGreaterThan(pos[l.from]!.x);
    }
    // The map branches at 1: Task 2 and Task 3 share column 1, ordered by task number (2 above 3)
    expect(pos[DEMO_IDS.tasks.ui]!.x).toBe(pos[DEMO_IDS.tasks.api]!.x);
    expect(pos[DEMO_IDS.tasks.ui]!.y).toBeLessThan(pos[DEMO_IDS.tasks.api]!.y);
    // Longest chain: 1 -> 2 -> 4 -> 5 puts 5 in column 3
    expect(pos[DEMO_IDS.tasks.ui]!.x).toBeGreaterThan(pos[DEMO_IDS.tasks.flow]!.x);
    expect(pos[DEMO_IDS.tasks.receipt]!.x).toBeGreaterThan(pos[DEMO_IDS.tasks.ui]!.x);
    expect(pos[DEMO_IDS.tasks.refund]!.x).toBeGreaterThan(pos[DEMO_IDS.tasks.receipt]!.x);
  });

  it('keeps existing layout entries for tasks a person already moved', () => {
    const doc = demoEpic();
    setTaskPlace(doc, DEMO_IDS.tasks.ui, 900, 120);
    const pos = autoLayout(readEpic(doc));
    expect(pos[DEMO_IDS.tasks.ui]).toEqual({ x: 900, y: 120 });
    expect(pos[DEMO_IDS.tasks.flow]).toBeDefined();
  });
});
