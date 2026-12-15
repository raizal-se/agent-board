import type { v2 } from '@agent-board/model';
import { memo, type MouseEvent, type ReactNode } from 'react';
import { HtmlThumb } from '../../blocks/HtmlBlock';
import { MarkdownBody } from '../../blocks/MarkdownBlock';
import { BotIcon, ComponentTypeIcon, CoverIcon, DotsIcon } from './icons';
import { MermaidDiagram } from './MermaidDiagram';
import { actorName, authorLabelOf, changeChipText } from './scene';

export interface ComponentOverlayContext {
  component: v2.Component;
  version: v2.Version;
}

export interface ComponentClickContext {
  component: v2.Component;
  /** Click coordinates in the component surface's own pixels. */
  x: number;
  y: number;
  event: MouseEvent<HTMLDivElement>;
}

export interface ComponentEmbedProps {
  component: v2.Component;
  version: v2.Version;
  isCover: boolean;
  lease: v2.Lease | null;
  onSetCover: (componentId: string) => void;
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
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round(event.clientX - rect.left);
    const y = Math.round(event.clientY - rect.top);
    onSurfaceClick({ component, x, y, event });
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
        <span className="v2-component-title-wrap">
          <span className="v2-component-icon">
            <ComponentTypeIcon type={component.type} size={14} />
          </span>
          <span className="v2-component-title" title={component.file}>
            {component.title}
          </span>
        </span>
        <span className="v2-component-meta">
          {component.byAgent && <BotIcon size={12} className="v2-bot-icon" />}
          <span className="v2-component-author">{attribution}</span>
        </span>
        <span className="v2-component-actions">
          {working && (
            <span className="v2-writing-chip" title={`${actorName(lease.person, true)} is writing`}>
              <DotsIcon size={12} />
              <span>writing</span>
            </span>
          )}
          <button
            type="button"
            className={`v2-btn-subtle${isCover ? ' v2-btn-cover-active' : ''}`}
            data-action="set-cover"
            aria-pressed={isCover}
            onClick={(e) => {
              e.stopPropagation();
              onSetCover(component.id);
            }}
            title={isCover ? 'Current task cover' : 'Set as task cover'}
          >
            <CoverIcon size={12} filled={isCover} />
            <span>{isCover ? 'Cover' : 'Set as cover'}</span>
          </button>
          <button
            type="button"
            className="v2-btn-subtle"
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
          {component.type === 'page' && <HtmlThumb text={version.text} title={component.title} />}
          {component.type === 'diagram' && <MermaidDiagram text={version.text} />}
          {component.type === 'markdown' && <MarkdownBody text={version.text} />}
        </div>
        {renderOverlay && <div className="v2-component-overlay">{renderOverlay({ component, version })}</div>}
      </div>
    </article>
  );
});
