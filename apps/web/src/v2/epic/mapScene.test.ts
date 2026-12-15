import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { buildTaskMapScene } from './mapScene';

describe('buildTaskMapScene', () => {
  it('creates an embeddable card per task and arrows for confirmed and proposed links', () => {
    const doc = v2.demoEpic();
    const state = v2.readEpic(doc);
    const els = buildTaskMapScene(state);

    const cards = els.filter((e) => e.customData?.ab === 'v2-task');
    const arrows = els.filter((e) => e.customData?.ab === 'v2-link');

    expect(cards).toHaveLength(5);
    expect(arrows).toHaveLength(6);

    const confirmed = arrows.filter((a) => a.customData?.state === 'confirmed');
    const proposed = arrows.filter((a) => a.customData?.state === 'proposed');

    expect(confirmed).toHaveLength(5);
    expect(proposed).toHaveLength(1);

    // All confirmed arrows share identical solid styling (no longest-path highlight).
    for (const a of confirmed) {
      expect(a.strokeStyle).toBe('solid');
      expect(a.strokeWidth).toBe(2);
    }
    expect(proposed[0]!.strokeStyle).toBe('dashed');

    // autoLayout places dependent tasks to the right of their blockers.
    const flow = cards.find((e) => e.id === v2.DEMO_IDS.tasks.flow)!;
    const ui = cards.find((e) => e.id === v2.DEMO_IDS.tasks.ui)!;
    const receipt = cards.find((e) => e.id === v2.DEMO_IDS.tasks.receipt)!;
    const refund = cards.find((e) => e.id === v2.DEMO_IDS.tasks.refund)!;
    expect(ui.x).toBeGreaterThan(flow.x);
    expect(receipt.x).toBeGreaterThan(ui.x);
    expect(refund.x).toBeGreaterThan(receipt.x);
  });

  it('keeps user-saved layout coordinates when a person moved a card', () => {
    const doc = v2.demoEpic();
    v2.setTaskPlace(doc, v2.DEMO_IDS.tasks.ui, 520, 180);
    const state = v2.readEpic(doc);

    const els = buildTaskMapScene(state);
    const ui = els.find((e) => e.id === v2.DEMO_IDS.tasks.ui)!;
    expect({ x: ui.x, y: ui.y }).toEqual({ x: 520, y: 180 });
  });
});
