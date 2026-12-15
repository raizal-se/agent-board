/**
 * Shared zoom, pan, and keyboard shortcut helpers for both v2 canvases (the epic map and the
 * Excalidraw task canvas). Both share the same 40%–200% zoom range, step size, and shortcuts.
 */

export const MAP_MIN_ZOOM = 0.4;
export const MAP_MAX_ZOOM = 2;
/** One step of the − / + buttons and the ⌘= / ⌘- keys. */
export const MAP_ZOOM_STEP = 1.2;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom));
}

/** The map/canvas zoom shortcut for a key event: ⌘/Ctrl with = (or +), - and 0. */
export function mapZoomKey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): 'in' | 'out' | 'fit' | null {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return null;
  if (e.key === '=' || e.key === '+') return 'in';
  if (e.key === '-' || e.key === '_') return 'out';
  if (e.key === '0') return 'fit';
  return null;
}

/** True when keys typed now go into a text field (so shortcuts must leave them alone). */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  if (el.isContentEditable) return true;
  return el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null;
}

/** Excalidraw viewport state: a scene point (sx, sy) shows at ((sx + scrollX) * zoom, (sy + scrollY) * zoom). */
export interface CanvasView {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

/** Moves an Excalidraw viewport by a screen pixel delta (dx, dy). */
export function panCanvas(origin: CanvasView, dx: number, dy: number): CanvasView {
  const zoom = origin.zoom > 0 && Number.isFinite(origin.zoom) ? origin.zoom : 1;
  return {
    scrollX: origin.scrollX + dx / zoom,
    scrollY: origin.scrollY + dy / zoom,
    zoom: origin.zoom,
  };
}

/** Zooms an Excalidraw viewport to `zoom` (clamped) keeping the scene point under `at` (viewport px) fixed. */
export function zoomCanvasAt(view: CanvasView, zoom: number, at: { x: number; y: number }): CanvasView {
  const next = clampZoom(zoom);
  if (Math.abs(next - view.zoom) < 1e-9) return view;
  return {
    scrollX: view.scrollX + at.x * (1 / next - 1 / view.zoom),
    scrollY: view.scrollY + at.y * (1 / next - 1 / view.zoom),
    zoom: next,
  };
}

/**
 * Clamps an out-of-range Excalidraw viewport zoom back into [MAP_MIN_ZOOM, MAP_MAX_ZOOM].
 * Returns null if the view is already in range.
 * When `prev` (the last in-range view) is given, interpolates scroll along the same zoom anchor
 * (1/zoom is linear in scroll) so scrolling past the floor or ceiling does not drift the canvas.
 */
export function clampCanvasView(
  current: CanvasView,
  prev: CanvasView | null,
  fallbackAt: { x: number; y: number },
): CanvasView | null {
  if (!Number.isFinite(current.zoom) || current.zoom <= 0) {
    return {
      scrollX: prev && Number.isFinite(prev.scrollX) ? prev.scrollX : 0,
      scrollY: prev && Number.isFinite(prev.scrollY) ? prev.scrollY : 0,
      zoom: 1,
    };
  }
  if (current.zoom >= MAP_MIN_ZOOM - 1e-6 && current.zoom <= MAP_MAX_ZOOM + 1e-6) {
    return null;
  }
  const clamped = clampZoom(current.zoom);
  if (
    prev &&
    Number.isFinite(prev.zoom) &&
    prev.zoom >= MAP_MIN_ZOOM - 1e-6 &&
    prev.zoom <= MAP_MAX_ZOOM + 1e-6 &&
    Math.abs(current.zoom - prev.zoom) > 1e-9
  ) {
    const denom = 1 / current.zoom - 1 / prev.zoom;
    const t = (1 / clamped - 1 / prev.zoom) / denom;
    if (Number.isFinite(t) && t >= 0 && t <= 1) {
      return {
        scrollX: prev.scrollX + t * (current.scrollX - prev.scrollX),
        scrollY: prev.scrollY + t * (current.scrollY - prev.scrollY),
        zoom: clamped,
      };
    }
  }
  return zoomCanvasAt(current, clamped, fallbackAt);
}

/**
 * Clamps a `fitTop` result to [MAP_MIN_ZOOM, MAP_MAX_ZOOM], re-anchoring scrollX/scrollY to the
 * top (and left when wider than the space, else centred) if the zoom was clamped.
 */
export function clampFit(
  fit: CanvasView,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  space: { width: number; top: number; pad: number },
): CanvasView {
  const zoom = clampZoom(fit.zoom);
  if (Math.abs(zoom - fit.zoom) < 1e-9) return fit;
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const availW = Math.max(1, space.width - 2 * space.pad);
  const scrollX = w * zoom <= availW ? (space.width / zoom - w) / 2 - bounds.minX : space.pad / zoom - bounds.minX;
  return {
    zoom,
    scrollX,
    scrollY: space.top / zoom - bounds.minY,
  };
}
