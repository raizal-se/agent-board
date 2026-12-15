import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { buildMapArrows, layoutTaskMap, mapExtent, placeSuggestions } from './mapScene';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

describe('task map layout', () => {
  it('places dependent tasks right of the tasks that must be done before them', () => {
    const state = v2.readEpic(v2.demoEpic());
    const places = layoutTaskMap(state);
    const { flow, ui, receipt, refund } = v2.DEMO_IDS.tasks;

    expect(Object.keys(places)).toHaveLength(5);
    expect(places[ui]!.x).toBeGreaterThan(places[flow]!.x);
    expect(places[receipt]!.x).toBeGreaterThan(places[ui]!.x);
    expect(places[refund]!.x).toBeGreaterThan(places[receipt]!.x);
  });

  it('centres a short column against the tallest one', () => {
    const state = v2.readEpic(v2.demoEpic());
    const places = layoutTaskMap(state);
    const { flow, ui, api } = v2.DEMO_IDS.tasks;
    // Card form UI and Payments API share a column; Checkout flow sits half way between them.
    expect(places[ui]!.x).toBe(places[api]!.x);
    expect(places[flow]!.y).toBe((places[ui]!.y + places[api]!.y) / 2);
  });

  it('keeps the place a person saved by moving a card', () => {
    const doc = v2.demoEpic();
    v2.setTaskPlace(doc, v2.DEMO_IDS.tasks.ui, 520, 180);
    const places = layoutTaskMap(v2.readEpic(doc));
    expect(places[v2.DEMO_IDS.tasks.ui]).toEqual({ x: 520, y: 180 });
  });
});

describe('task map arrows', () => {
  it('draws one arrow per link: solid when confirmed, marked proposed when suggested', () => {
    const state = v2.readEpic(v2.demoEpic());
    const arrows = buildMapArrows(state, layoutTaskMap(state));

    expect(arrows).toHaveLength(6);
    expect(arrows.filter((a) => a.state === 'confirmed')).toHaveLength(5);
    expect(arrows.filter((a) => a.state === 'proposed')).toHaveLength(1);
    for (const a of arrows) expect(a.d).toMatch(/^M[\d.-]+ [\d.-]+ [CL] /);
  });

  it('starts on the right side of the first card and ends just left of the next', () => {
    const state = v2.readEpic(v2.demoEpic());
    const places = layoutTaskMap(state);
    const { flow, ui } = v2.DEMO_IDS.tasks;
    const link = state.links.find((l) => l.from === flow && l.to === ui)!;
    const arrow = buildMapArrows(state, places).find((a) => a.id === link.id)!;
    const nums = arrow.d.match(/-?[\d.]+/g)!.map(Number);
    expect(nums[0]).toBe(places[flow]!.x + TASK_CARD_W);
    expect(nums[nums.length - 2]).toBe(places[ui]!.x - 2);
  });

  it('runs straight down when a card was moved under the one before it', () => {
    const doc = v2.demoEpic();
    const { receipt, refund } = v2.DEMO_IDS.tasks;
    const state0 = v2.readEpic(doc);
    const r = layoutTaskMap(state0)[receipt]!;
    v2.setTaskPlace(doc, refund, r.x, r.y + 300);
    const state = v2.readEpic(doc);
    const link = state.links.find((l) => l.from === receipt && l.to === refund)!;
    const arrow = buildMapArrows(state, layoutTaskMap(state)).find((a) => a.id === link.id)!;
    expect(arrow.d).toBe(`M${r.x + TASK_CARD_W / 2} ${r.y + TASK_CARD_H} L ${r.x + TASK_CARD_W / 2} ${r.y + 298}`);
  });
});

describe('suggested links', () => {
  it('puts each suggestion under the card it starts from, inside the map extent', () => {
    const state = v2.readEpic(v2.demoEpic());
    const places = layoutTaskMap(state);
    const suggestions = placeSuggestions(state, places);
    expect(suggestions).toHaveLength(1);
    const s = suggestions[0]!;
    const from = places[s.link.from]!;
    expect(s.x).toBe(from.x);
    expect(s.y).toBeGreaterThan(from.y + TASK_CARD_H);

    const extent = mapExtent(places, suggestions);
    expect(extent.height).toBeGreaterThan(s.y);
  });
});
