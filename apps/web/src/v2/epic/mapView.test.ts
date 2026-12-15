// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  clampMapZoom,
  clampZoom,
  EPIC_MAP_MAX_ZOOM,
  fitMapView,
  isTypingTarget,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  mapZoomKey,
  panMap,
  pinchMapView,
  thumbRenderScale,
  wheelZoomFactor,
  zoomMapAt,
} from './mapView';

describe('clampZoom', () => {
  it('keeps the zoom between 0.4 and 2', () => {
    expect(MAP_MIN_ZOOM).toBe(0.4);
    expect(MAP_MAX_ZOOM).toBe(2);
    expect(clampZoom(0.1)).toBe(0.4);
    expect(clampZoom(5)).toBe(2);
    expect(clampZoom(1.3)).toBe(1.3);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it('lets the task map zoom in to 400% (the task board stays at 200%)', () => {
    expect(EPIC_MAP_MAX_ZOOM).toBe(4);
    expect(clampMapZoom(5)).toBe(4);
    expect(clampMapZoom(3)).toBe(3);
    expect(clampMapZoom(0.1)).toBe(0.4);
    expect(clampMapZoom(Number.NaN)).toBe(1);
  });
});

describe('zoomMapAt', () => {
  it('keeps the map point under the pointer in place', () => {
    const view = { x: 40, y: 10, zoom: 1 };
    const at = { x: 240, y: 110 };
    const mapPoint = { x: (at.x - view.x) / view.zoom, y: (at.y - view.y) / view.zoom };
    const next = zoomMapAt(view, 1.5, at);
    expect(next.zoom).toBe(1.5);
    expect(mapPoint.x * next.zoom + next.x).toBeCloseTo(at.x);
    expect(mapPoint.y * next.zoom + next.y).toBeCloseTo(at.y);
  });

  it('clamps, and returns the same view when the zoom does not change', () => {
    const view = { x: 0, y: 0, zoom: 4 };
    expect(zoomMapAt(view, 5, { x: 10, y: 10 })).toBe(view);
    expect(zoomMapAt({ x: 0, y: 0, zoom: 1 }, 0.01, { x: 0, y: 0 }).zoom).toBe(0.4);
  });
});

describe('fitMapView', () => {
  it('shows a small map at full size, centred across, from the top', () => {
    const v = fitMapView({ width: 400, height: 300 }, { width: 800, height: 600 }, 8);
    expect(v.zoom).toBe(1);
    expect(v.x).toBe(200);
    expect(v.y).toBe(8);
  });

  it('scales a big map down to fit the space', () => {
    const v = fitMapView({ width: 1600, height: 600 }, { width: 816, height: 816 }, 8);
    expect(v.zoom).toBeCloseTo(0.5);
    expect(v.x).toBeCloseTo(8);
  });

  it('never goes below the zoom floor (the rest pans into view)', () => {
    const v = fitMapView({ width: 5000, height: 5000 }, { width: 500, height: 500 }, 8);
    expect(v.zoom).toBe(0.4);
    expect(v.x).toBe(8);
  });

  it('falls back to full size before the space is measured', () => {
    expect(fitMapView({ width: 400, height: 300 }, { width: 0, height: 0 })).toEqual({ x: 0, y: 0, zoom: 1 });
  });
});

describe('panMap, wheel and keys', () => {
  it('pans by a screen distance', () => {
    expect(panMap({ x: 1, y: 2, zoom: 0.5 }, 10, -4)).toEqual({ x: 11, y: -2, zoom: 0.5 });
  });

  it('zooms in on wheel up, out on wheel down', () => {
    expect(wheelZoomFactor(-10)).toBeGreaterThan(1);
    expect(wheelZoomFactor(10)).toBeLessThan(1);
    expect(wheelZoomFactor(1, 1)).toBeCloseTo(wheelZoomFactor(16, 0));
  });

  it('reads ⌘/Ctrl = - 0 and nothing else', () => {
    const k = (key: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {}) =>
      mapZoomKey({ key, metaKey: false, ctrlKey: false, altKey: false, ...mods });
    expect(k('=', { metaKey: true })).toBe('in');
    expect(k('+', { ctrlKey: true })).toBe('in');
    expect(k('-', { metaKey: true })).toBe('out');
    expect(k('0', { ctrlKey: true })).toBe('fit');
    expect(k('=')).toBeNull();
    expect(k('a', { metaKey: true })).toBeNull();
  });

  it('knows a text field from the rest of the page', () => {
    const input = document.createElement('textarea');
    const div = document.createElement('div');
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(div)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });

  it('pinches and pans with two fingers while clamping zoom', () => {
    const start = { origin: { x: 0, y: 0, zoom: 1 }, center: { x: 150, y: 100 }, distance: 100 };
    // Pure pinch out (2x) around (150, 100)
    const zoomed = pinchMapView(start, { x: 150, y: 100 }, 200);
    expect(zoomed.zoom).toBe(2);
    expect(150 * zoomed.zoom + zoomed.x).toBeCloseTo(150);
    expect(100 * zoomed.zoom + zoomed.y).toBeCloseTo(100);

    // Pure two-finger pan down by 40px
    const panned = pinchMapView(start, { x: 150, y: 140 }, 100);
    expect(panned).toEqual({ x: 0, y: 40, zoom: 1 });

    // Clamps to 0.4 floor on strong pinch in
    const clamped = pinchMapView(start, { x: 150, y: 100 }, 10);
    expect(clamped.zoom).toBe(MAP_MIN_ZOOM);
  });
});

describe('thumbRenderScale', () => {
  it('is 1 up to 100%, then the zoom rounded up to the next half, never past 4', () => {
    expect(thumbRenderScale(0.4)).toBe(1);
    expect(thumbRenderScale(1)).toBe(1);
    expect(thumbRenderScale(1.2)).toBe(1.5);
    expect(thumbRenderScale(2)).toBe(2);
    expect(thumbRenderScale(2.01)).toBe(2.5);
    expect(thumbRenderScale(3.58)).toBe(4);
    expect(thumbRenderScale(9)).toBe(4);
    expect(thumbRenderScale(Number.NaN)).toBe(1);
  });
});
