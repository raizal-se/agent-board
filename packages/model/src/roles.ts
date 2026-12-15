import type { PersonSide, Side } from './index';
import type { Person } from './native';

type Who = Pick<Person, 'side'>;

export const PERSON_SIDES: readonly PersonSide[] = ['product', 'engineering', 'sales'];

export const isSide = (v: unknown): v is Side => v === 'product' || v === 'engineering';
export const isPersonSide = (v: unknown): v is PersonSide => isSide(v) || v === 'sales';

export const isSales = (p: Who) => p.side === 'sales';

/** The side that can approve and run an agent, or null for sales. */
export const halfOf = (side: PersonSide): Side | null => (isSide(side) ? side : null);

export const SIDE_LABEL: Record<PersonSide, string> = { product: 'Product', engineering: 'Engineering', sales: 'Sales' };

export const SALES_NO_AGENT = 'Sales has no agent yet. Join the board in the browser with a sales invite.';
