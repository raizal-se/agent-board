import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import {
  arrangeTaskMap,
  buildMapArrows,
  groupBoxes,
  layoutTaskMap,
  makeRoomForResizedCard,
  MAP_COL_GAP,
  MAP_COL_SPACE,
  MAP_ROW_SPACE,
  mapExtent,
  placeSuggestions,
  polylineIntersectsRect,
  type GroupBox,
  type MapArrow,
  type MapSuggestion,
  type Point,
} from './mapScene';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function makeEpic(
  taskCount: number,
  links: { from: number; to: number; state?: v2.Link['state'] }[],
): { state: v2.EpicState; ids: string[] } {
  const doc = v2.createEpicDoc({
    title: 'Test epic',
    problem: 'Problem',
    goal: 'Goal',
    limits: 'Limits',
    customerVoice: null,
  });
  const ids: string[] = [];
  for (let i = 1; i <= taskCount; i++) {
    ids.push(v2.addTask(doc, { id: `t${i}`, title: `Task ${i}`, goal: `Goal ${i}`, by: 'Dewi', at: i }));
  }
  links.forEach((l, idx) => {
    v2.addLink(doc, {
      id: `l${idx + 1}`,
      from: ids[l.from - 1]!,
      to: ids[l.to - 1]!,
      by: 'Dewi',
      byAgent: l.state !== 'confirmed',
      state: l.state ?? 'proposed',
      at: idx + 1,
    });
  });
  return { state: v2.readEpic(doc), ids };
}

function expectNoCardOverlaps(places: Record<string, Point>, heights: Record<string, number> = {}) {
  const entries = Object.entries(places);
  for (let i = 0; i < entries.length; i++) {
    const [idA, a] = entries[i]!;
    const rectA: Rect = { x: a.x, y: a.y, w: TASK_CARD_W, h: heights[idA] ?? TASK_CARD_H };
    for (let j = i + 1; j < entries.length; j++) {
      const [idB, b] = entries[j]!;
      const rectB: Rect = { x: b.x, y: b.y, w: TASK_CARD_W, h: heights[idB] ?? TASK_CARD_H };
      expect(overlaps(rectA, rectB), `cards ${idA} and ${idB} overlap`).toBe(false);
    }
  }
}

function expectNoSuggestionOverlaps(
  places: Record<string, Point>,
  suggestions: MapSuggestion[],
  arrows: MapArrow[],
  heights: Record<string, number> = {},
) {
  const cardRects: { id: string; rect: Rect }[] = Object.entries(places).map(([id, p]) => ({
    id,
    rect: { x: p.x, y: p.y, w: TASK_CARD_W, h: heights[id] ?? TASK_CARD_H },
  }));
  const boxes = suggestions.filter((s) => s.mode === 'box');
  for (const box of boxes) {
    const r: Rect = { x: box.x, y: box.y, w: box.width, h: box.height };
    for (const c of cardRects) {
      expect(overlaps(r, c.rect), `suggestion ${box.link.id} overlaps card ${c.id}`).toBe(false);
    }
    for (const a of arrows) {
      if (a.id === box.link.id) continue;
      expect(
        polylineIntersectsRect(a.points, r, 0),
        `suggestion ${box.link.id} covers arrow ${a.id}`,
      ).toBe(false);
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i]!;
    const ra: Rect = { x: a.x, y: a.y, w: a.width, h: a.height };
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j]!;
      const rb: Rect = { x: b.x, y: b.y, w: b.width, h: b.height };
      expect(overlaps(ra, rb), `suggestions ${a.link.id} and ${b.link.id} overlap`).toBe(false);
    }
  }
}

describe('task map layout (Sugiyama)', () => {
  it('places every dependent task strictly right of all its blockers on an aligned grid', () => {
    const state = v2.readEpic(v2.demoEpic());
    const arranged = arrangeTaskMap(state);
    const { places } = arranged;
    const { flow, ui, api, receipt, refund } = v2.DEMO_IDS.tasks;

    expect(Object.keys(places)).toHaveLength(5);
    for (const l of state.links) {
      expect(places[l.to]!.x).toBeGreaterThan(places[l.from]!.x);
    }
    expect(places[ui]!.x).toBe(places[api]!.x);
    expect(places[receipt]!.x - places[ui]!.x).toBe(arranged.colGap);
    expect(places[refund]!.x - places[receipt]!.x).toBe(arranged.colGap);
    // Receipt sits at the median y of its two predecessors (ui and api).
    expect(places[receipt]!.y).toBe(Math.round((places[ui]!.y + places[api]!.y) / 2));
    expectNoCardOverlaps(places);
  });

  it('uses real measured card heights so taller cards never overlap', () => {
    const state = v2.readEpic(v2.demoEpic());
    const { ui, api } = v2.DEMO_IDS.tasks;
    const heights = { [ui]: 340, [api]: 260 };
    const places = layoutTaskMap(state, heights);
    expectNoCardOverlaps(places, heights);
    expect(places[api]!.y).toBeGreaterThanOrEqual(places[ui]!.y + 340);
  });

  it('keeps the place a person saved by moving a card', () => {
    const doc = v2.demoEpic();
    v2.setTaskPlace(doc, v2.DEMO_IDS.tasks.ui, 520, 180);
    const places = layoutTaskMap(v2.readEpic(doc));
    expect(places[v2.DEMO_IDS.tasks.ui]).toEqual({ x: 520, y: 180 });
  });

  it('lays out the 11-task GSS epic left-to-right with 0 crossings, median fan-in, distinct gutter lanes, at most 2 dots, and no overlaps', () => {
    const gssLinks: { from: number; to: number; state?: v2.Link['state'] }[] = [
      { from: 1, to: 7 },
      { from: 1, to: 8 },
      { from: 2, to: 7 },
      { from: 6, to: 7 },
      { from: 7, to: 9 },
      { from: 7, to: 10 },
      { from: 8, to: 9 },
      { from: 3, to: 11 },
      { from: 4, to: 11 },
      { from: 5, to: 11 },
      { from: 9, to: 11 },
      { from: 10, to: 11 },
    ];
    const { state, ids } = makeEpic(11, gssLinks);
    const arranged = arrangeTaskMap(state);
    const arrows = buildMapArrows(state, arranged.places, {}, arranged);
    const suggestions = placeSuggestions(state, arranged.places, {}, arrows);

    // Every link goes strictly left to right.
    for (const l of state.links) {
      expect(arranged.places[l.to]!.x).toBeGreaterThan(arranged.places[l.from]!.x);
    }
    // Zero crossings on the 11-task GSS graph.
    expect(arranged.crossings).toBe(0);
    expectNoCardOverlaps(arranged.places);
    expectNoSuggestionOverlaps(arranged.places, suggestions, arrows);
    expect(suggestions).toHaveLength(12);

    // Target: at most 2 "?" dots on the 11-task GSS graph with all 12 links suggested.
    const dotCount = suggestions.filter((s) => s.mode === 'dot').length;
    expect(dotCount).toBeLessThanOrEqual(2);

    // Task 11 sits at the median y of its 5 predecessors (not pinned to the top).
    const t11Id = ids[10]!;
    const predYs = [3, 4, 5, 9, 10].map((n) => arranged.places[ids[n - 1]!]!.y).sort((a, b) => a - b);
    expect(arranged.places[t11Id]!.y).toBe(predYs[2]);

    // Entry ports on task 11 are sorted top-to-bottom by source y and evenly spread.
    const inLinks11 = state.links
      .filter((l) => l.to === t11Id)
      .sort((a, b) => arranged.places[a.from]!.y - arranged.places[b.from]!.y);
    const entryYs = inLinks11.map((l) => {
      const a = arrows.find((ar) => ar.id === l.id)!;
      return a.points[a.points.length - 1]!.y;
    });
    for (let i = 1; i < entryYs.length; i++) {
      expect(entryYs[i]!).toBeGreaterThan(entryYs[i - 1]!);
    }

    // Non-horizontal edges into task 11 each have their own distinct vertical gutter track.
    const trackXs = inLinks11
      .map((l) => arrows.find((ar) => ar.id === l.id)!)
      .filter((a) => Math.abs(a.points[0]!.y - a.points[a.points.length - 1]!.y) > 2)
      .map((a) => a.firstHoriz!.x2);
    expect(new Set(trackXs).size).toBe(trackXs.length);
  });

  it('routes multi-column edges through gaps between rows via dummy waypoints', () => {
    // 1 -> 2 -> 3 and 1 -> 3 (spans 2 columns, passing column 1).
    const { state, ids } = makeEpic(3, [
      { from: 1, to: 2, state: 'confirmed' },
      { from: 2, to: 3, state: 'confirmed' },
      { from: 1, to: 3, state: 'proposed' },
    ]);
    const arranged = arrangeTaskMap(state);
    const longLink = state.links.find((l) => l.from === ids[0] && l.to === ids[2])!;
    const wps = arranged.waypoints[longLink.id];
    expect(wps).toBeDefined();
    expect(wps).toHaveLength(1);

    // The dummy waypoint y must sit outside card 2's vertical bounds.
    const card2Y = arranged.places[ids[1]!]!.y;
    const wpY = wps![0]!.y;
    expect(wpY < card2Y || wpY > card2Y + TASK_CARD_H).toBe(true);
  });

  it('keeps isolated tasks in a separate row, not mixed into the chains', () => {
    const { state, ids } = makeEpic(4, [{ from: 1, to: 2, state: 'confirmed' }]);
    const { places } = arrangeTaskMap(state);
    const chainBottom = Math.max(places[ids[0]!]!.y, places[ids[1]!]!.y) + TASK_CARD_H;
    expect(places[ids[2]!]!.y).toBeGreaterThan(chainBottom);
    expect(places[ids[3]!]!.y).toBeGreaterThan(chainBottom);
    expect(places[ids[2]!]!.y).toBe(places[ids[3]!]!.y);
    expectNoCardOverlaps(places);
  });

  describe('hard cases', () => {
    it('handles 1 task', () => {
      const { state, ids } = makeEpic(1, []);
      const { places } = arrangeTaskMap(state);
      expect(Object.keys(places)).toEqual(ids);
      expect(places[ids[0]!]!.x).toBeGreaterThanOrEqual(0);
      expect(places[ids[0]!]!.y).toBeGreaterThanOrEqual(0);
    });

    it('handles tasks with no links in a clean non-overlapping grid', () => {
      const { state } = makeEpic(6, []);
      const { places } = arrangeTaskMap(state);
      expect(Object.keys(places)).toHaveLength(6);
      expectNoCardOverlaps(places);
    });

    it('handles 30 tasks with links and isolated tasks cleanly', () => {
      const links: { from: number; to: number; state?: v2.Link['state'] }[] = [];
      for (let i = 1; i <= 20; i++) {
        if (i + 3 <= 24) links.push({ from: i, to: i + 3, state: i % 3 === 0 ? 'proposed' : 'confirmed' });
        if (i % 4 === 0 && i + 5 <= 24) links.push({ from: i, to: i + 5, state: 'proposed' });
      }
      const { state } = makeEpic(30, links);
      const arranged = arrangeTaskMap(state);
      const arrows = buildMapArrows(state, arranged.places, {}, arranged);
      const suggestions = placeSuggestions(state, arranged.places, {}, arrows);

      expect(Object.keys(arranged.places)).toHaveLength(30);
      for (const l of state.links) {
        expect(arranged.places[l.to]!.x).toBeGreaterThan(arranged.places[l.from]!.x);
      }
      expectNoCardOverlaps(arranged.places);
      expectNoSuggestionOverlaps(arranged.places, suggestions, arrows);
    });

    it('handles a long chain left-to-right in a single row', () => {
      const links = Array.from({ length: 9 }, (_, i) => ({
        from: i + 1,
        to: i + 2,
        state: 'confirmed' as const,
      }));
      const { state, ids } = makeEpic(10, links);
      const { places } = arrangeTaskMap(state);
      for (let i = 0; i < 9; i++) {
        expect(places[ids[i + 1]!]!.x).toBeGreaterThan(places[ids[i]!]!.x);
        expect(places[ids[i + 1]!]!.y).toBe(places[ids[i]!]!.y);
      }
      expectNoCardOverlaps(places);
    });

    it('handles a wide fan-out (1 task before 8 others)', () => {
      const links = Array.from({ length: 8 }, (_, i) => ({
        from: 1,
        to: i + 2,
        state: 'confirmed' as const,
      }));
      const { state, ids } = makeEpic(9, links);
      const arranged = arrangeTaskMap(state);
      const arrows = buildMapArrows(state, arranged.places, {}, arranged);

      expect(arranged.crossings).toBe(0);
      expectNoCardOverlaps(arranged.places);
      for (let i = 1; i < 9; i++) {
        expect(arranged.places[ids[i]!]!.x).toBe(arranged.places[ids[0]!]!.x + MAP_COL_GAP);
      }
      // Every arrow port on task 1 stays inside its card height.
      const t1Y = arranged.places[ids[0]!]!.y;
      for (const a of arrows) {
        const startY = a.points[0]!.y;
        expect(startY).toBeGreaterThanOrEqual(t1Y);
        expect(startY).toBeLessThanOrEqual(t1Y + TASK_CARD_H);
      }
    });

    it('breaks a cycle in suggested links for layout only without crashing or looping', () => {
      const { state, ids } = makeEpic(3, [
        { from: 1, to: 2, state: 'confirmed' },
        { from: 2, to: 3, state: 'confirmed' },
        { from: 3, to: 1, state: 'proposed' },
      ]);
      const arranged = arrangeTaskMap(state);
      const arrows = buildMapArrows(state, arranged.places, {}, arranged);
      const suggestions = placeSuggestions(state, arranged.places, {}, arrows);

      expect(Object.keys(arranged.places)).toHaveLength(3);
      // Confirmed links still go left to right; only the proposed cycle link was broken.
      expect(arranged.places[ids[1]!]!.x).toBeGreaterThan(arranged.places[ids[0]!]!.x);
      expect(arranged.places[ids[2]!]!.x).toBeGreaterThan(arranged.places[ids[1]!]!.x);
      expect(arranged.reversedLinks.size).toBe(1);
      expect(arrows).toHaveLength(3);
      expectNoCardOverlaps(arranged.places);
      expectNoSuggestionOverlaps(arranged.places, suggestions, arrows);
    });
  });
});

describe('task map arrows', () => {
  it('draws one arrow per link: solid when confirmed, marked proposed when suggested', () => {
    const state = v2.readEpic(v2.demoEpic());
    const arranged = arrangeTaskMap(state);
    const arrows = buildMapArrows(state, arranged.places, {}, arranged);

    expect(arrows).toHaveLength(6);
    expect(arrows.filter((a) => a.state === 'confirmed')).toHaveLength(5);
    expect(arrows.filter((a) => a.state === 'proposed')).toHaveLength(1);
    for (const a of arrows) expect(a.d).toMatch(/^M[\d.-]+ [\d.-]+ [CL] /);
  });

  it('starts on the right side of the first card and ends just left of the next', () => {
    const state = v2.readEpic(v2.demoEpic());
    const arranged = arrangeTaskMap(state);
    const places = arranged.places;
    const { flow, ui } = v2.DEMO_IDS.tasks;
    const link = state.links.find((l) => l.from === flow && l.to === ui)!;
    const arrow = buildMapArrows(state, places, {}, arranged).find((a) => a.id === link.id)!;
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
  it('places each suggestion in empty space without overlapping any card, inside the map extent', () => {
    const state = v2.readEpic(v2.demoEpic());
    const arranged = arrangeTaskMap(state);
    const arrows = buildMapArrows(state, arranged.places, {}, arranged);
    const suggestions = placeSuggestions(state, arranged.places, {}, arrows);

    expect(suggestions).toHaveLength(1);
    const s = suggestions[0]!;
    expect(s.mode).toBe('box');
    expectNoSuggestionOverlaps(arranged.places, suggestions, arrows);

    const extent = mapExtent(arranged.places, suggestions, {}, arrows);
    expect(extent.width).toBeGreaterThanOrEqual(s.x + s.width);
    expect(extent.height).toBeGreaterThanOrEqual(s.y + s.height);
  });
});

describe('resizable task cards in layout, arrows, and extent', () => {
  it('uses each card width in arrangeTaskMap, buildMapArrows, placeSuggestions, and mapExtent', () => {
    const doc = v2.demoEpic();
    const { flow, ui, api, receipt, refund } = v2.DEMO_IDS.tasks;
    v2.setTaskSize(doc, flow, 380);
    v2.setTaskSize(doc, refund, 440);
    const state = v2.readEpic(doc);

    const arranged = arrangeTaskMap(state);
    const places = arranged.places;
    // Column 1 (ui, api) shifts right to clear the 380px flow card plus the gutter.
    expect(places[ui]!.x).toBeGreaterThanOrEqual(places[flow]!.x + 380 + 110);
    expect(places[api]!.x).toBe(places[ui]!.x);

    const arrows = buildMapArrows(state, places, {}, arranged);
    const flowToUi = state.links.find((l) => l.from === flow && l.to === ui)!;
    const arrow = arrows.find((a) => a.id === flowToUi.id)!;
    const nums = arrow.d.match(/-?[\d.]+/g)!.map(Number);
    // Arrow leaves from the wider card's right edge (x + 380), not x + 200.
    expect(nums[0]).toBe(places[flow]!.x + 380);
    expect(nums[nums.length - 2]).toBe(places[ui]!.x - 2);

    // Every gutter lane stays strictly right of the widest card in its source column.
    const flowArrows = arrows.filter((a) => a.from === flow);
    for (const a of flowArrows) {
      for (const pt of a.points) {
        expect(pt.x).toBeGreaterThanOrEqual(places[flow]!.x + 380);
      }
    }

    const widths = Object.fromEntries(state.tasks.map((t) => [t.id, state.taskSizes[t.id] ?? TASK_CARD_W]));
    const suggestions = placeSuggestions(state, places, {}, arrows);
    const extent = mapExtent(places, suggestions, {}, arrows, widths);
    // Extent includes the 440px rightmost card.
    expect(extent.width).toBeGreaterThanOrEqual(places[refund]!.x + 440);
  });

  it('routes multi-column lanes past wider middle-column cards without crossing them', () => {
    const doc = v2.createEpicDoc({
      title: 'Wide middle',
      problem: 'P',
      goal: 'G',
      limits: 'L',
      customerVoice: null,
    });
    const t1 = v2.addTask(doc, { id: 't1', title: 'First', goal: 'g1', by: 'Product lead', at: 1 });
    const t2 = v2.addTask(doc, { id: 't2', title: 'Middle', goal: 'g2', by: 'Product lead', at: 2 });
    const t3 = v2.addTask(doc, { id: 't3', title: 'Last', goal: 'g3', by: 'Product lead', at: 3 });
    v2.addLink(doc, { id: 'l12', from: t1, to: t2, by: 'Product lead', byAgent: false, state: 'confirmed', at: 1 });
    v2.addLink(doc, { id: 'l23', from: t2, to: t3, by: 'Product lead', byAgent: false, state: 'confirmed', at: 2 });
    v2.addLink(doc, { id: 'l13', from: t1, to: t3, by: 'Product lead', byAgent: false, state: 'confirmed', at: 3 });
    v2.setTaskSize(doc, t2, 420);

    const state = v2.readEpic(doc);
    const arranged = arrangeTaskMap(state);
    const wp = arranged.waypoints['l13']?.[0];
    expect(wp).toBeDefined();
    expect(wp!.colW).toBe(420);

    const arrows = buildMapArrows(state, arranged.places, {}, arranged);
    const skipArrow = arrows.find((a) => a.id === 'l13')!;
    const middleRect: Rect = {
      x: arranged.places[t2]!.x,
      y: arranged.places[t2]!.y,
      w: 420,
      h: TASK_CARD_H,
    };
    expect(polylineIntersectsRect(skipArrow.points, middleRect, 0)).toBe(false);
  });

  describe('makeRoomForResizedCard', () => {
    it('pushes overlapping right-hand cards by the overlap plus the normal column gap and chains further cards', () => {
      const places: Record<string, Point> = {
        a: { x: 24, y: 24 },
        b: { x: 334, y: 24 },
        c: { x: 644, y: 24 },
        otherRow: { x: 334, y: 400 },
      };
      const widths = { a: 200, b: 200, c: 200, otherRow: 200 };
      const heights = { a: 264, b: 264, c: 264, otherRow: 264 };

      const moved = makeRoomForResizedCard({
        resizedId: 'a',
        oldWidth: 200,
        newWidth: 480,
        places,
        widths,
        heights,
      });

      // b overlapped a (504 > 334), so b moves to 24 + 480 + 110 = 614.
      expect(moved['b']).toEqual({ x: 24 + 480 + MAP_COL_SPACE, y: 24 });
      // b at 614..814 now overlapped c at 644..844, so c chains to 614 + 200 + 110 = 924.
      expect(moved['c']).toEqual({ x: 614 + 200 + MAP_COL_SPACE, y: 24 });
      // otherRow did not overlap vertically, so it does not move.
      expect(moved['otherRow']).toBeUndefined();
      expect(moved['a']).toBeUndefined();
    });

    it('pushes a same-column card below down when the widened card grows taller into it', () => {
      const places: Record<string, Point> = {
        top: { x: 24, y: 24 },
        below: { x: 24, y: 324 },
        right: { x: 334, y: 24 },
      };
      const widths = { top: 200, below: 200, right: 200 };
      const heights = { top: 420, below: 264, right: 264 };

      const moved = makeRoomForResizedCard({
        resizedId: 'top',
        oldWidth: 200,
        newWidth: 480,
        oldHeight: 264,
        places,
        widths,
        heights,
      });

      expect(moved['below']).toEqual({ x: 24, y: 24 + 420 + MAP_ROW_SPACE });
      expect(moved['right']).toEqual({ x: 24 + 480 + MAP_COL_SPACE, y: 24 });
    });

    it('moves nothing when a card shrinks or stays the same width', () => {
      const places: Record<string, Point> = {
        a: { x: 24, y: 24 },
        b: { x: 334, y: 24 },
      };
      const widths = { a: 360, b: 200 };

      expect(
        makeRoomForResizedCard({ resizedId: 'a', oldWidth: 360, newWidth: 200, places, widths }),
      ).toEqual({});
      expect(
        makeRoomForResizedCard({ resizedId: 'a', oldWidth: 360, newWidth: 360, places, widths }),
      ).toEqual({});
    });
  });

  describe('storyline boxes', () => {
    // A: t1 → t2; B: t3 → t4 (B depends on A through t2 → t3); C: t5 alone; t6 has no storyline.
    const { state, ids } = makeEpic(6, [
      { from: 1, to: 2, state: 'confirmed' },
      { from: 2, to: 3, state: 'confirmed' },
      { from: 3, to: 4, state: 'confirmed' },
    ]);
    const groups: Record<string, string> = { [ids[0]!]: 'A', [ids[1]!]: 'A', [ids[2]!]: 'B', [ids[3]!]: 'B', [ids[4]!]: 'C' };
    const { places } = arrangeTaskMap(state, {}, {}, groups);
    const boxes = groupBoxes(places, groups);
    const box = (k: string) => boxes.find((b) => b.key === k)!;
    const inside = (id: string, b: GroupBox) =>
      places[id]!.x >= b.x && places[id]!.y >= b.y && places[id]!.x + TASK_CARD_W <= b.x + b.w && places[id]!.y + TASK_CARD_H <= b.y + b.h;

    it('keeps each group inside its own box, boxes apart, and cards apart', () => {
      expect(boxes.map((b) => b.key)).toEqual(['A', 'B', 'C']);
      for (const b of boxes) for (const id of b.ids) expect(inside(id, b), `${id} in ${b.key}`).toBe(true);
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(overlaps(boxes[i]!, boxes[j]!), `${boxes[i]!.key} and ${boxes[j]!.key} overlap`).toBe(false);
        }
      }
      expectNoCardOverlaps(places);
    });

    it('puts a box right of the box it depends on and leaves the ungrouped task boxless', () => {
      expect(box('B').x).toBeGreaterThan(box('A').x + box('A').w);
      expect(box('C').x).toBe(box('A').x);
      expect(boxes.some((b) => b.ids.includes(ids[5]!))).toBe(false);
      expect(places[ids[5]!]).toBeDefined();
    });

    it('lays out exactly as before when no task has a group', () => {
      expect(arrangeTaskMap(state, {}, {}, {})).toEqual(arrangeTaskMap(state));
    });
  });
});
