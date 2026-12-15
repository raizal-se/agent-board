import type { v2 } from '@agent-board/model';
import { memo, type MouseEvent, type ReactNode } from 'react';
import { HTML_SANDBOX } from '../../blocks/HtmlBlock';
import { MarkdownBody } from '../../blocks/MarkdownBlock';
import { ComponentTypeIcon, CoverIcon, DotsIcon } from './icons';
import { MermaidDiagram } from './MermaidDiagram';
import { actorName, authorLabelOf, changeChipText } from './scene';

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
}

/**
 * One component artboard on the task board canvas:
 * label bar (type icon, title, author/last editor, writing state, cover toggle, open)
 * + content surface (HTML page, Mermaid diagram, or Markdown) + Track F pin slot.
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
}: ComponentEmbedProps) {
  const attribution = authorLabelOf(component, version);
  const changeChip = changeChipText(version);
  const working = lease !== null;

  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onSurfaceClick) return;
    const { fx, fy } = clickFraction(event, event.currentTarget.getBoundingClientRect());
    onSurfaceClick({ component, fx, fy, event });
  };

  return (
    <article
      className={`v2-component v2-component-${component.type}${changeChip ? ' v2-component-changed' : ''}${working ? ' v2-component-working' : ''}`}
      data-testid="v2-component"
      data-component-id={component.id}
      data-component-type={component.type}
      data-cover={isCover ? 'yes' : 'no'}
      data-changed={changeChip ? 'yes' : 'no'}
      data-working={working ? 'yes' : 'no'}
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
        <div className="v2-component-content">
          {component.type === 'page' && <PageFrame text={version.text} title={component.title} />}
          {component.type === 'diagram' && <MermaidDiagram text={version.text} />}
          {component.type === 'markdown' && <MarkdownBody text={version.text} />}
        </div>
        {renderOverlay && <div className="v2-component-overlay">{renderOverlay({ component, version })}</div>}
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
