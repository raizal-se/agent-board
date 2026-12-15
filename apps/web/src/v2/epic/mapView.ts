/**
 * Zoom and pan of the task map. The map stage is drawn at `translate(x, y) scale(zoom)` with its
 * origin at the top left, so a map point m shows on screen at m * zoom + (x, y).
 */

export const MAP_MIN_ZOOM = 0.4;
export const MAP_MAX_ZOOM = 2;
/** One step of the − / + buttons and the ⌘= / ⌘- keys. */
export const MAP_ZOOM_STEP = 1.2;
/** Room kept free around the map when it is fitted. */
export const MAP_FIT_PAD = 8;

export interface MapView {
  x: number;
  y: number;
  zoom: number;
}

export interface Size {
  width: number;
  height: number;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom));
}

/**
 * The view that shows the whole map in the space: never larger than full size, never below the
 * zoom floor. Centred left to right when it fits across, else from the left edge; from the top.
 */
export function fitMapView(extent: Size, space: Size, pad = MAP_FIT_PAD): MapView {
  if (space.width <= 0 || space.height <= 0 || extent.width <= 0 || extent.height <= 0) {
    return { x: 0, y: 0, zoom: 1 };
  }
  const availW = Math.max(1, space.width - 2 * pad);
  const availH = Math.max(1, space.height - 2 * pad);
  const zoom = clampZoom(Math.min(1, availW / extent.width, availH / extent.height));
  const shownW = extent.width * zoom;
  const x = shownW <= availW ? (space.width - shownW) / 2 : pad;
  return { x, y: pad, zoom };
}

/** Zooms to `zoom` (clamped) keeping the map point under `at` (view coordinates) in place. */
export function zoomMapAt(view: MapView, zoom: number, at: { x: number; y: number }): MapView {
  const next = clampZoom(zoom);
  if (next === view.zoom) return view;
  const mx = (at.x - view.x) / view.zoom;
  const my = (at.y - view.y) / view.zoom;
  return { x: at.x - mx * next, y: at.y - my * next, zoom: next };
}

/** Moves the map by a screen distance. */
export function panMap(view: MapView, dx: number, dy: number): MapView {
  return { ...view, x: view.x + dx, y: view.y + dy };
}

/**
 * The zoom factor for one wheel event with Ctrl/⌘ held (or a trackpad pinch, which browsers send
 * as a wheel event with ctrlKey). Line and page deltas are turned into pixels first.
 */
export function wheelZoomFactor(deltaY: number, deltaMode = 0): number {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  const step = Math.max(-50, Math.min(50, px));
  return Math.exp(-step * 0.01);
}

/** The map zoom shortcut for a key event: ⌘/Ctrl with = (or +), - and 0. */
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
