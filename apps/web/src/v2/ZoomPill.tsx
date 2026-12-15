import type { ReactNode } from 'react';
import { clampZoom, MAP_MAX_ZOOM, MAP_MIN_ZOOM } from './canvasZoom';
import './zoom-pill.css';

export interface ZoomPillProps {
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  /** Accessible group label, e.g. "Map controls" or "Canvas zoom controls". */
  ariaLabel?: string;
  /** Label used for the centre percentage / fit button, e.g. "Fit the map" or "Fit the board". */
  fitLabel?: string;
  /** Prefix for data-testid attributes: `<prefix>`, `<prefix>-out`, `<prefix>-fit`, `<prefix>-in`. */
  testIdPrefix?: string;
  className?: string;
  /** Optional leading controls inside the pill (such as the epic map's Arrange button). */
  leading?: ReactNode;
}

/**
 * Shared − / % (fit) / + zoom pill used by both the epic map and the task page canvas.
 */
export function ZoomPill({
  zoom,
  minZoom = MAP_MIN_ZOOM,
  maxZoom = MAP_MAX_ZOOM,
  onZoomIn,
  onZoomOut,
  onFit,
  ariaLabel = 'Zoom controls',
  fitLabel = 'Fit to view',
  testIdPrefix = 'map-zoom',
  className,
  leading,
}: ZoomPillProps) {
  const percent = Math.round(zoom * 100);
  const atMin = zoom <= clampZoom(minZoom) + 1e-6;
  const atMax = zoom >= maxZoom - 1e-6;

  return (
    <div
      className={className ? `v2-zoom-pill ${className}` : 'v2-zoom-pill'}
      role="group"
      aria-label={ariaLabel}
      data-testid={testIdPrefix}
    >
      {leading}
      <button
        type="button"
        className="v2-zoom-btn"
        aria-label="Zoom out"
        title="Zoom out (⌘ −)"
        data-testid={`${testIdPrefix}-out`}
        disabled={atMin}
        onClick={onZoomOut}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        className="v2-zoom-pct"
        aria-label={`Zoom ${percent}%, ${fitLabel.toLowerCase()}`}
        title={`${fitLabel} (⌘ 0)`}
        data-testid={`${testIdPrefix}-fit`}
        onClick={onFit}
      >
        {percent}%
      </button>
      <button
        type="button"
        className="v2-zoom-btn"
        aria-label="Zoom in"
        title="Zoom in (⌘ =)"
        data-testid={`${testIdPrefix}-in`}
        disabled={atMax}
        onClick={onZoomIn}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 6h8M6 2v8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
