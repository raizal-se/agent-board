import type { PersonSide, Side } from './index';
import type { Person } from './native';

/**
 * What each side of a person may do (docs/how-we-work.md, design 16.9).
 *
 * - Product and engineering write their halves, answer the questions for their side, give a ✓ and
 *   mark the brief ready.
 * - Sales is the customer voice. Sales writes the customer voice of the brief, asks questions to
 *   either side, asks follow-ups on its own questions, comments and adds stickies. Sales gives no
 *   ✓, answers no question, does not mark the brief ready and owns no half. So agreement stays one
 *   product ✓ and one engineering ✓.
 *
 * Each rule has a short reason. The page shows it in the tooltip of a control it turns off.
 */

type Who = Pick<Person, 'side'>;

export const PERSON_SIDES: readonly PersonSide[] = ['product', 'engineering', 'sales'];

export const isSide = (v: unknown): v is Side => v === 'product' || v === 'engineering';
export const isPersonSide = (v: unknown): v is PersonSide => isSide(v) || v === 'sales';

export const isSales = (p: Who) => p.side === 'sales';

/** The half a person writes and agrees for, or null for sales. */
export const halfOf = (side: PersonSide): Side | null => (isSide(side) ? side : null);

export const SIDE_LABEL: Record<PersonSide, string> = { product: 'Product', engineering: 'Engineering', sales: 'Sales' };

export const SALES_NO_AGREE = 'Sales gives no ✓. One product ✓ and one engineering ✓ agree a slice.';
export const SALES_NO_READY = 'Sales does not mark the brief ready. Product does.';
export const SALES_NO_BRIEF = 'Sales writes the customer voice. Product writes the brief.';
export const NO_VOICE = 'Sales and product write the customer voice.';
export const SALES_NO_AGENT = 'Sales has no agent yet. Join the board in the browser with a sales invite.';

/** Why this person may not answer a question for `to`, or null when they may. */
export function cannotAnswerReason(by: Who, to: Side, mode: 'solo' | 'peer'): string | null {
  if (isSales(by)) return `Sales asks, and does not answer. A person on the ${to} side answers.`;
  if (mode === 'peer' && by.side !== to) return `A person on the ${to} side answers.`;
  return null;
}

/** Why this person may not give a ✓ for `side`, or null when they may. */
export function cannotAgreeAsReason(by: Who, side: Side, mode: 'solo' | 'peer'): string | null {
  if (isSales(by)) return SALES_NO_AGREE;
  if (mode === 'peer' && by.side !== side) return `A person on the ${side} side agrees for it.`;
  return null;
}

/** Sales may not mark the brief ready. */
export const mayMarkReady = (by: Who) => !isSales(by);

/** Sales may not change the problem, goal and limits of the brief. */
export const mayEditBrief = (by: Who) => !isSales(by);

/** Sales and product write the customer voice. On a solo board the one person may. */
export const mayEditVoice = (by: Who, mode: 'solo' | 'peer') => by.side === 'sales' || by.side === 'product' || mode === 'solo';
