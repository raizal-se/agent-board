import { v2 as formatsV2 } from '@agent-board/formats';
import type { v2 } from '@agent-board/model';
import type { KeyboardEvent, PointerEvent, ReactNode, MouseEvent } from 'react';
import './delivery.css';

/**
 * Delivery status shown on the epic map, the task summary and the dashboard: parsed from the
 * `## Delivery` section an agent keeps in summary.md (stored as text on the summary record).
 */
export type Delivery = formatsV2.Delivery;
export type DeliveryTone = formatsV2.DeliveryTone;

export const TONE_LABEL: Record<DeliveryTone, string> = {
  done: 'Done',
  deploy: 'To deploy',
  review: 'In review',
  progress: 'In progress',
  todo: 'To do',
  blocked: 'Blocked',
};

const ENV_LABEL: Record<formatsV2.EnvTone, string> = {
  live: 'live',
  pending: 'pending',
  none: 'not yet',
  failed: 'failed',
};

/** The task's parsed delivery, or null when its summary has no `## Delivery` section. */
export function deliveryOf(state: v2.EpicState, taskId: string): Delivery | null {
  const text = state.summaries[taskId]?.delivery?.trim();
  return text ? formatsV2.parseDelivery(text) : null;
}

const PR_GLYPH: Record<formatsV2.PrState, string> = { merged: '✓', open: '●', draft: '○', closed: '✕' };

/** A PR's state as words, for titles and screen readers. */
export function prStateText(pr: formatsV2.DeliveryPr): string {
  return [pr.state, pr.review === 'changes-requested' ? 'changes requested' : pr.review].filter(Boolean).join(' · ');
}

const stop = (e: PointerEvent | MouseEvent | KeyboardEvent) => e.stopPropagation();

/**
 * A link that opens in a new tab and never reaches the card under it: no drag starts, and the
 * click does not open the task.
 */
export function ExternalLink({ href, className, title, children, testId }: { href: string | null; className?: string; title?: string; children: ReactNode; testId?: string }) {
  if (!href || !/^https?:/i.test(href)) {
    return (
      <span className={className} title={title} data-testid={testId}>
        {children}
      </span>
    );
  }
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      data-testid={testId}
      onPointerDown={stop}
      onMouseDown={stop}
      onClick={stop}
      onKeyDown={stop}
    >
      {children}
    </a>
  );
}

/** The status pill: the label as written, coloured by its tone. */
export function DeliveryPill({ status }: { status: NonNullable<Delivery['status']> }) {
  return (
    <span className={`dl-pill tone-${status.tone ?? 'other'}`} data-testid="delivery-status" data-tone={status.tone ?? 'other'}>
      {status.label}
    </span>
  );
}

/** A staging or production dot, coloured by its tone, with the text as written in the tooltip. */
export function EnvDot({ letter, name, env }: { letter: string; name: string; env: formatsV2.DeliveryEnv | null }) {
  const tone = env?.tone ?? (env ? 'other' : 'none');
  const title = `${name}: ${env?.text || 'not set'}`;
  return (
    <span className={`dl-env env-${tone}`} data-testid={`delivery-env-${letter.toLowerCase()}`} data-tone={tone} title={title}>
      <i aria-hidden="true" />
      {letter}
      <span className="v2-sr-only"> {title}</span>
    </span>
  );
}

/** A PR chip: `#3171` with a glyph for its state, linking to the PR. */
export function PrChip({ pr }: { pr: formatsV2.DeliveryPr }) {
  const state = prStateText(pr);
  return (
    <ExternalLink
      href={pr.url}
      className={`dl-chip dl-pr pr-${pr.state ?? 'other'}${pr.review === 'changes-requested' ? ' is-changes' : ''}`}
      title={pr.raw}
      testId="delivery-pr"
    >
      {pr.state && <span aria-hidden="true">{PR_GLYPH[pr.state]}</span>}
      {pr.number !== null ? `#${pr.number}` : pr.label}
      {state && <span className="v2-sr-only"> {state}</span>}
    </ExternalLink>
  );
}

/** The env tone's word for the summary panel ("live", "pending", ...). */
export function envToneLabel(env: formatsV2.DeliveryEnv | null): string | null {
  return env?.tone ? ENV_LABEL[env.tone] : null;
}
