// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  clampCanvasView,
  clampFit,
  clampZoom,
  isTypingTarget,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  MAP_ZOOM_STEP,
  mapZoomKey,
  panCanvas,
  zoomCanvasAt,
} from './canvasZoom';

describe('canvasZoom helpers', () => {
  it('clamps zoom to 40%–200% and handles non-finite values', () => {
    expect(MAP_MIN_ZOOM).toBe(0.4);
    expect(MAP_MAX_ZOOM).toBe(2);
    expect(MAP_ZOOM_STEP).toBe(1.2);
    expect(clampZoom(0.1)).toBe(0.4);
    expect(clampZoom(3)).toBe(2);
    expect(clampZoom(1.25)).toBe(1.25);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it('pans an Excalidraw viewport by screen delta divided by zoom', () => {
    expect(panCanvas({ scrollX: 10, scrollY: 20, zoom: 1 }, 50, -30)).toEqual({
      scrollX: 60,
      scrollY: -10,
      zoom: 1,
    });
    expect(panCanvas({ scrollX: 10, scrollY: 20, zoom: 0.5 }, 50, -30)).toEqual({
      scrollX: 110,
      scrollY: -40,
      zoom: 0.5,
    });
    expect(panCanvas({ scrollX: 0, scrollY: 0, zoom: 2 }, 40, 20)).toEqual({
      scrollX: 20,
      scrollY: 10,
      zoom: 2,
    });
  });

  it('zooms around a viewport point without moving the scene point under it', () => {
    const view = { scrollX: 40, scrollY: -20, zoom: 1 };
    const at = { x: 300, y: 200 };
    const sceneX = at.x / view.zoom - view.scrollX;
    const sceneY = at.y / view.zoom - view.scrollY;

    const zoomed = zoomCanvasAt(view, 1.5, at);
    expect(zoomed.zoom).toBe(1.5);
    expect((sceneX + zoomed.scrollX) * zoomed.zoom).toBeCloseTo(at.x);
    expect((sceneY + zoomed.scrollY) * zoomed.zoom).toBeCloseTo(at.y);

    // Clamping at max returns the same view object when already at max.
    const atMax = { scrollX: 10, scrollY: 10, zoom: MAP_MAX_ZOOM };
    expect(zoomCanvasAt(atMax, 3, at)).toBe(atMax);
  });

  it('clamps out-of-range Excalidraw views along the zoom anchor with zero drift at bounds', () => {
    // Already in range -> null (no correction needed).
    expect(clampCanvasView({ scrollX: 0, scrollY: 0, zoom: 1 }, null, { x: 400, y: 300 })).toBeNull();

    // Zoomed past max from a valid previous view: preserves the exact pointer anchor (250, 150).
    const anchor = { x: 250, y: 150 };
    const prev = { scrollX: 30, scrollY: 10, zoom: 1.8 };
    const sceneX = anchor.x / prev.zoom - prev.scrollX;
    const sceneY = anchor.y / prev.zoom - prev.scrollY;
    const overshoot = {
      scrollX: anchor.x / 2.2 - sceneX,
      scrollY: anchor.y / 2.2 - sceneY,
      zoom: 2.2,
    };
    const clamped = clampCanvasView(overshoot, prev, { x: 600, y: 400 })!;
    expect(clamped.zoom).toBe(MAP_MAX_ZOOM);
    expect((sceneX + clamped.scrollX) * clamped.zoom).toBeCloseTo(anchor.x);
    expect((sceneY + clamped.scrollY) * clamped.zoom).toBeCloseTo(anchor.y);

    // Already at max and user keeps scrolling up -> restores prev scroll exactly (zero drift).
    const atMax = { scrollX: 55, scrollY: -12, zoom: MAP_MAX_ZOOM };
    const overshootFromMax = { scrollX: 40, scrollY: -20, zoom: 2.3 };
    const pinned = clampCanvasView(overshootFromMax, atMax, { x: 600, y: 400 })!;
    expect(pinned.zoom).toBe(MAP_MAX_ZOOM);
    expect(pinned.scrollX).toBeCloseTo(atMax.scrollX);
    expect(pinned.scrollY).toBeCloseTo(atMax.scrollY);

    // Below min without a previous view -> falls back to zooming around fallbackAt.
    const low = { scrollX: 0, scrollY: 0, zoom: 0.2 };
    const raised = clampCanvasView(low, null, { x: 400, y: 300 })!;
    expect(raised.zoom).toBe(MAP_MIN_ZOOM);

    // Idempotency: clamping an already-clamped view returns null (no update).
    expect(clampCanvasView(clamped, clamped, { x: 600, y: 400 })).toBeNull();
    expect(clampCanvasView(pinned, pinned, { x: 600, y: 400 })).toBeNull();
    expect(clampCanvasView(raised, raised, { x: 400, y: 300 })).toBeNull();
    expect(clampCanvasView({ scrollX: 12, scrollY: -8, zoom: MAP_MIN_ZOOM }, null, { x: 0, y: 0 })).toBeNull();
    expect(clampCanvasView({ scrollX: 12, scrollY: -8, zoom: MAP_MAX_ZOOM }, null, { x: 0, y: 0 })).toBeNull();

    // Non-finite or non-positive zoom recovers safely without producing NaN and settles on second call.
    const fromNan = clampCanvasView({ scrollX: 10, scrollY: 20, zoom: Number.NaN }, prev, { x: 400, y: 300 })!;
    expect(fromNan).toEqual({ scrollX: prev.scrollX, scrollY: prev.scrollY, zoom: 1 });
    expect(clampCanvasView(fromNan, fromNan, { x: 400, y: 300 })).toBeNull();

    // Out-of-range prev does not extrapolate wildly; falls back cleanly and is idempotent.
    const fromBadPrev = clampCanvasView({ scrollX: 0, scrollY: 0, zoom: 0.35 }, { scrollX: 50, scrollY: 50, zoom: 0.2 }, { x: 400, y: 300 })!;
    expect(fromBadPrev.zoom).toBe(MAP_MIN_ZOOM);
    expect(clampCanvasView(fromBadPrev, fromBadPrev, { x: 400, y: 300 })).toBeNull();
  });

  it('clamps fitTop results to the 40% floor and anchors to top-left when wider than space', () => {
    const bounds = { minX: 100, minY: 50, maxX: 3100, maxY: 650 };
    const space = { width: 800, top: 84, pad: 24 };
    const rawFit = { scrollX: -100, scrollY: 0, zoom: 0.25 };
    const clamped = clampFit(rawFit, bounds, space);
    expect(clamped.zoom).toBe(MAP_MIN_ZOOM);
    // Left edge of bounds lands at pad (24px), top edge lands at top (84px).
    expect((bounds.minX + clamped.scrollX) * clamped.zoom).toBeCloseTo(space.pad);
    expect((bounds.minY + clamped.scrollY) * clamped.zoom).toBeCloseTo(space.top);
    // Idempotent: clamping a clamped fit returns the same fit object.
    expect(clampFit(clamped, bounds, space)).toBe(clamped);

    // Already within range -> returned unchanged.
    const okFit = { scrollX: 10, scrollY: 20, zoom: 0.8 };
    expect(clampFit(okFit, bounds, space)).toBe(okFit);
  });

  it('maps zoom keyboard shortcuts and ignores typing targets', () => {
    expect(mapZoomKey({ key: '=', metaKey: true, ctrlKey: false, altKey: false })).toBe('in');
    expect(mapZoomKey({ key: '+', metaKey: false, ctrlKey: true, altKey: false })).toBe('in');
    expect(mapZoomKey({ key: '-', metaKey: true, ctrlKey: false, altKey: false })).toBe('out');
    expect(mapZoomKey({ key: '0', metaKey: true, ctrlKey: false, altKey: false })).toBe('fit');
    expect(mapZoomKey({ key: '0', metaKey: true, ctrlKey: false, altKey: true })).toBeNull();
    expect(mapZoomKey({ key: '0', metaKey: false, ctrlKey: false, altKey: false })).toBeNull();

    const input = document.createElement('input');
    const div = document.createElement('div');
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(div)).toBe(false);
  });
});
