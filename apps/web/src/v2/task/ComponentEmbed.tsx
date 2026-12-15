import type { v2 } from '@agent-board/model';
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { HTML_SANDBOX } from '../../blocks/HtmlBlock';
import { MarkdownBody } from '../../blocks/MarkdownBlock';
import { ComponentTypeIcon, CoverIcon, DotsIcon } from './icons';
import { MermaidDiagram } from './MermaidDiagram';
import { actorName, authorLabelOf, changeChipText, PIN_ROOM, TITLE_ROW } from './scene';

/** Vertical padding (14px top + 14px bottom) + surface border (2px) + 2px descender buffer. */
const CONTENT_CHROME_Y = 32;
/** Horizontal padding inside markdown/diagram content (14px left + 14px right). */
const CONTENT_PAD_X = 28;

export interface ComponentOverlayContext {
  component: v2.Component;
  version: v2.Version;
}

export interface ComponentClickContext {
  component: v2.Component;
  /** Click position as fractions (0..1) of the component's content box, invariant to zoom and size. */
  fx: number;
  fy: number;
  event: MouseEvent<HTMLDivElement>;
}

/** Converts a pointer click inside `rect` to clamped 0..1 fractions of the content box. */
export function clickFraction(
  point: { clientX: number; clientY: number },
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
): { fx: number; fy: number } {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const fx = rect.width > 0 ? clamp((point.clientX - rect.left) / rect.width) : 0;
  const fy = rect.height > 0 ? clamp((point.clientY - rect.top) / rect.height) : 0;
  return { fx, fy };
}

export interface ComponentEmbedProps {
  component: v2.Component;
  version: v2.Version;
  isCover: boolean;
  /** True when this component was explicitly pinned as cover (`task.cover === component.id`). */
  isManualCover?: boolean;
  lease: v2.Lease | null;
  /** Pass a component id to pin it as cover, or null to return to automatic cover. */
  onSetCover: (componentId: string | null) => void;
  onOpen: (component: v2.Component) => void;
  /** Slot for Track F's numbered thread pins inside the component surface. */
  renderOverlay?: (ctx: ComponentOverlayContext) => ReactNode;
  /** Called when a person clicks on the component surface (e.g. to drop a comment pin). */
  onSurfaceClick?: (ctx: ComponentClickContext) => void;
  /** True when a person has saved an explicit height for this component (markdown scrolls inside). */
  hasSavedHeight?: boolean;
  /** True when the current viewer may resize or reset this component's height. */
  canResize?: boolean;
  /** True while the person is actively dragging this component's resize handle. */
  isResizing?: boolean;
  /** Current element width in scene pixels (re-triggers measurement when width changes). */
  elementWidth?: number;
  /** Current canvas zoom (0.4..2), used to keep the resize handle a usable size on screen. */
  canvasZoom?: number;
  /** Reports the measured natural element height (including TITLE_ROW) for auto-height components. */
  onMeasureHeight?: (componentId: string, elementHeight: number) => void;
  /** Starts a resize drag from the bottom-right handle. */
  onStartResize?: (componentId: string, event: ReactPointerEvent<HTMLDivElement>) => void;
  /** Returns a resized markdown or diagram component to auto height. */
  onResetHeight?: (componentId: string) => void;
  /** Returns true right after a resize drag ends so releasing on the surface does not drop a pin. */
  shouldSuppressClick?: () => boolean;
}

/**
 * One component artboard on the task board canvas:
 * label bar (type icon, title, author/last editor, writing state, cover toggle, fit, open)
 * + content surface (HTML page, Mermaid diagram, or Markdown) + resize handle + Track F pin slot.
 */
export const ComponentEmbed = memo(function ComponentEmbed({
  component,
  version,
  isCover,
  isManualCover = false,
  lease,
  onSetCover,
  onOpen,
  renderOverlay,
  onSurfaceClick,
  hasSavedHeight = false,
  canResize = false,
  isResizing = false,
  elementWidth,
  canvasZoom = 1,
  onMeasureHeight,
  onStartResize,
  onResetHeight,
  shouldSuppressClick,
}: ComponentEmbedProps) {
  const attribution = authorLabelOf(component, version);
  const changeChip = changeChipText(version);
  const working = lease !== null;
  const contentRef = useRef<HTMLDivElement | null>(null);
  const diagramNaturalRef = useRef<{ width: number; height: number } | null>(null);
  const [showScrollFade, setShowScrollFade] = useState(false);

  const measureMarkdown = useCallback(() => {
    if (component.type !== 'markdown' || !onMeasureHeight) return;
    const contentEl = contentRef.current;
    const body = contentEl?.querySelector('.markdown-body') as HTMLElement | null;
    if (!body) return;
    const h = body.scrollHeight;
    if (h > 0) {
      onMeasureHeight(component.id, Math.ceil(h) + CONTENT_CHROME_Y + TITLE_ROW);
    }
  }, [component.id, component.type, onMeasureHeight]);

  const measureDiagram = useCallback(
    (natural?: { width: number; height: number } | null) => {
      if (component.type !== 'diagram' || !onMeasureHeight) return;
      const size = natural ?? diagramNaturalRef.current;
      if (!size || size.width <= 0 || size.height <= 0) return;
      const contentEl = contentRef.current;
      const surfaceW = contentEl && contentEl.clientWidth > 0 ? contentEl.clientWidth : (elementWidth ?? 350 + PIN_ROOM) - PIN_ROOM - 2;
      const innerW = Math.max(1, surfaceW - CONTENT_PAD_X);
      const svgH = Math.ceil(innerW * (size.height / size.width));
      onMeasureHeight(component.id, svgH + CONTENT_CHROME_Y + TITLE_ROW);
    },
    [component.id, component.type, elementWidth, onMeasureHeight],
  );

  const handleDiagramNaturalSize = useCallback(
    (size: { width: number; height: number }) => {
      diagramNaturalRef.current = size;
      measureDiagram(size);
    },
    [measureDiagram],
  );

  const updateScrollFade = useCallback(() => {
    if (component.type !== 'markdown' || !hasSavedHeight) {
      setShowScrollFade(false);
      return;
    }
    const el = contentRef.current;
    if (!el) return;
    const overflows = el.scrollHeight > el.clientHeight + 2;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    setShowScrollFade(overflows && !atBottom);
  }, [component.type, hasSavedHeight]);

  useLayoutEffect(() => {
    measureMarkdown();
    measureDiagram();
    updateScrollFade();
  }, [measureMarkdown, measureDiagram, updateScrollFade, version.id, version.text, elementWidth, hasSavedHeight]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const contentEl = contentRef.current;
    if (!contentEl) return;
    const ro = new ResizeObserver(() => {
      if (component.type === 'markdown') {
        measureMarkdown();
        updateScrollFade();
      } else if (component.type === 'diagram') {
        measureDiagram();
      }
    });
    ro.observe(contentEl);
    const body = contentEl.querySelector('.markdown-body');
    if (body) ro.observe(body);
    return () => ro.disconnect();
  }, [component.type, measureMarkdown, measureDiagram, updateScrollFade, version.id]);

  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (shouldSuppressClick?.()) return;
    if (!onSurfaceClick) return;
    const { fx, fy } = clickFraction(event, event.currentTarget.getBoundingClientRect());
    onSurfaceClick({ component, fx, fy, event });
  };

  const handleContentWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (component.type !== 'markdown') return;
    if (event.ctrlKey || event.metaKey) return;
    const tableWrap = (event.target as HTMLElement | null)?.closest?.('.md-table-wrap') as HTMLElement | null;
    if (tableWrap && tableWrap.scrollWidth > tableWrap.clientWidth + 1) {
      const dx = event.deltaX !== 0 ? event.deltaX : event.shiftKey ? event.deltaY : 0;
      const goingRight = dx > 0 && tableWrap.scrollLeft + tableWrap.clientWidth < tableWrap.scrollWidth - 1;
      const goingLeft = dx < 0 && tableWrap.scrollLeft > 1;
      if (goingRight || goingLeft) {
        event.stopPropagation();
        return;
      }
    }
    if (!hasSavedHeight) return;
    const el = event.currentTarget;
    if (el.scrollHeight <= el.clientHeight + 1) return;
    const goingDown = event.deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    const goingUp = event.deltaY < 0 && el.scrollTop > 1;
    if (goingDown || goingUp) event.stopPropagation();
  };

  const canAutoFit = component.type === 'markdown' || component.type === 'diagram';
  // Keep the resize handle at least ~20px on screen (and the grip ~12px) even at 40% zoom.
  const handleScale = canvasZoom < 1 ? 1 / Math.max(0.4, canvasZoom) : 1;
  const handleSize = Math.round(20 * handleScale);
  const handleIconSize = Math.round(12 * handleScale);
  const handlePad = Math.round(4 * handleScale);

  return (
    <article
      className={`v2-component v2-component-${component.type}${changeChip ? ' v2-component-changed' : ''}${working ? ' v2-component-working' : ''}${hasSavedHeight ? ' v2-component-fixed-height' : ''}${isResizing ? ' v2-component-resizing' : ''}`}
      data-testid="v2-component"
      data-component-id={component.id}
      data-component-type={component.type}
      data-cover={isCover ? 'yes' : 'no'}
      data-changed={changeChip ? 'yes' : 'no'}
      data-working={working ? 'yes' : 'no'}
      data-fixed-height={hasSavedHeight ? 'yes' : 'no'}
      data-resizing={isResizing ? 'yes' : 'no'}
    >
      <header className="v2-component-head">
        <span className="v2-component-icon" aria-hidden="true">
          <ComponentTypeIcon type={component.type} size={12} />
        </span>
        <span className="v2-component-title" title={component.file}>
          {component.title}
        </span>
        <span className="v2-component-meta">
          · {component.type} · <span className="v2-component-author">{attribution}</span>
        </span>
        <span className="v2-component-actions">
          {working && (
            <span className="v2-writing-chip" title={`${actorName(lease.person, true)} is writing`}>
              <DotsIcon size={11} />
              <span>writing</span>
            </span>
          )}
          {canResize && hasSavedHeight && canAutoFit && onResetHeight && (
            <button
              type="button"
              className="v2-btn-subtle v2-hover-action"
              data-action="fit-height"
              onClick={(e) => {
                e.stopPropagation();
                onResetHeight(component.id);
              }}
              title="Return to auto height"
            >
              Fit
            </button>
          )}
          <button
            type="button"
            className={`v2-btn-subtle v2-hover-action${isCover ? ' v2-btn-cover-active' : ''}`}
            data-action="set-cover"
            aria-pressed={isCover}
            onClick={(e) => {
              e.stopPropagation();
              onSetCover(isManualCover ? null : component.id);
            }}
            title={isManualCover ? 'Reset to automatic cover' : isCover ? 'Automatic cover (click to pin)' : 'Set as task cover'}
          >
            <CoverIcon size={11} filled={isCover} />
            <span>{isCover ? 'Cover' : 'Set as cover'}</span>
          </button>
          <button
            type="button"
            className="v2-btn-subtle v2-hover-action"
            data-action="open"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(component);
            }}
            aria-label={`Open ${component.title}`}
          >
            Open
          </button>
        </span>
      </header>

      <div
        className="v2-component-surface"
        data-testid="component-surface"
        onClick={handleSurfaceClick}
      >
        {working && <div className="v2-working-shine" aria-hidden="true" />}
        {changeChip && (
          <div className="v2-change-chip" data-testid="change-chip">
            {changeChip}
          </div>
        )}
        <div
          ref={contentRef}
          className="v2-component-content"
          onScroll={updateScrollFade}
          onWheel={handleContentWheel}
        >
          {component.type === 'page' && <PageFrame text={version.text} title={component.title} />}
          {component.type === 'diagram' && (
            <MermaidDiagram text={version.text} onNaturalSize={handleDiagramNaturalSize} />
          )}
          {component.type === 'markdown' && <MarkdownBody text={version.text} />}
        </div>
        {showScrollFade && <div className="v2-scroll-fade" data-testid="markdown-scroll-fade" aria-hidden="true" />}
        {renderOverlay && <div className="v2-component-overlay">{renderOverlay({ component, version })}</div>}
        {canResize && onStartResize && (
          <div
            className="v2-resize-handle"
            data-testid="component-resize-handle"
            data-component-id={component.id}
            role="separator"
            tabIndex={0}
            aria-label={`Resize ${component.title}`}
            title={canAutoFit ? 'Drag to resize · Double-click to fit' : 'Drag to resize'}
            style={{ width: handleSize, height: handleSize, padding: handlePad }}
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType !== 'touch') return;
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation?.();
              e.preventDefault();
              onStartResize(component.id, e);
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (canAutoFit) onResetHeight?.(component.id);
            }}
          >
            <svg width={handleIconSize} height={handleIconSize} viewBox="0 0 10 10" aria-hidden="true">
              <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>
    </article>
  );
});

/**
 * A page at its real size inside the component box (the design shows pages 1:1, not scaled).
 * Sandboxed like every agent-written page; pointer events go to the surface (for pins).
 */
function PageFrame({ text, title }: { text: string; title: string }) {
  return (
    <div className="html-thumb v2-page-frame" data-testid="html-thumb">
      <iframe title={title} sandbox={HTML_SANDBOX} srcDoc={text} tabIndex={-1} />
    </div>
  );
}
