/**
 * Zoom and pan of the task map. The map stage is drawn at `translate(x, y) scale(zoom)` with its
 * origin at the top left, so a map point m shows on screen at m * zoom + (x, y).
 */

import { clampZoom, isTypingTarget, MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_ZOOM_STEP, mapZoomKey } from '../canvasZoom';

export { clampZoom, isTypingTarget, MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_ZOOM_STEP, mapZoomKey };

/**
 * The task map zooms further in than the task board (400%, not 200%) so a card's preview can be
 * read up close; cards stay sharp across the whole range (brief §14).
 */
export const EPIC_MAP_MAX_ZOOM = 4;

/** Clamps a task map zoom to [MAP_MIN_ZOOM, EPIC_MAP_MAX_ZOOM]. */
export function clampMapZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(EPIC_MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom));
}

/**
 * The scale a card's page preview draws its content at, for a map zoom. A page preview is an
 * iframe, and the browser draws an iframe at its own size and then stretches that picture with the
 * map's scale, so past about 230% it would look blurred. The preview draws at this scale instead
 * (1 up to 100%, then the zoom rounded up to the next half), so it stays sharp up to 400%.
 */
export function thumbRenderScale(zoom: number): number {
  const z = clampMapZoom(zoom);
  return z <= 1 ? 1 : Math.min(EPIC_MAP_MAX_ZOOM, Math.ceil(z * 2 - 1e-6) / 2);
}

/** How long the zoom must stay still before page previews are drawn again at the new scale. */
export const THUMB_RESCALE_MS = 150;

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

export interface PinchStart {
  origin: MapView;
  center: { x: number; y: number };
  distance: number;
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
  const zoom = clampMapZoom(Math.min(1, availW / extent.width, availH / extent.height));
  const shownW = extent.width * zoom;
  const x = shownW <= availW ? (space.width - shownW) / 2 : pad;
  return { x, y: pad, zoom };
}

/** Zooms to `zoom` (clamped) keeping the map point under `at` (view coordinates) in place. */
export function zoomMapAt(view: MapView, zoom: number, at: { x: number; y: number }): MapView {
  const next = clampMapZoom(zoom);
  if (next === view.zoom) return view;
  const mx = (at.x - view.x) / view.zoom;
  const my = (at.y - view.y) / view.zoom;
  return { x: at.x - mx * next, y: at.y - my * next, zoom: next };
}

/** Moves the map by a screen distance. */
export function panMap(view: MapView, dx: number, dy: number): MapView {
  return { ...view, x: view.x + dx, y: view.y + dy };
}

/** Updates the map view for a two-finger touch pinch/pan from `start` to the current midpoint and distance. */
export function pinchMapView(start: PinchStart, center: { x: number; y: number }, distance: number): MapView {
  const scale = start.distance > 0 ? distance / start.distance : 1;
  const zoomed = zoomMapAt(start.origin, start.origin.zoom * scale, start.center);
  return panMap(zoomed, center.x - start.center.x, center.y - start.center.y);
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
