import type { v2 } from '@agent-board/model';

export type V5Page = 'story' | 'workshop' | 'brief' | 'plan';

export const V5_PAGES: readonly { id: V5Page; label: string }[] = [
  { id: 'story', label: 'Story' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'brief', label: 'Brief' },
  { id: 'plan', label: 'Plan' },
];

export function isV5Page(value: string | null | undefined): value is V5Page {
  return value === 'story' || value === 'workshop' || value === 'brief' || value === 'plan';
}

export function pageLabel(page: V5Page): string {
  return V5_PAGES.find((p) => p.id === page)?.label ?? 'Story';
}

export function roleLabel(role: v2.Role | null): string {
  if (role === 'product') return 'Product';
  if (role === 'engineering') return 'Engineering';
  if (role === 'qa') return 'QA';
  return '';
}

export function parseHashRoute(hash: string): { page: V5Page; id: string } {
  const clean = hash.replace(/^#/, '');
  if (!clean) return { page: 'story', id: '' };
  const slash = clean.indexOf('/');
  const rawPage = slash === -1 ? clean : clean.slice(0, slash);
  const rawId = slash === -1 ? '' : decodeURIComponent(clean.slice(slash + 1));
  if (!isV5Page(rawPage)) return { page: 'story', id: '' };
  return { page: rawPage, id: rawPage === 'story' ? '' : rawId };
}

export function buildHashRoute(page: V5Page, id = ''): string {
  if (page === 'story' || !id) return `#${page}`;
  return `#${page}/${encodeURIComponent(id)}`;
}

/**
 * Calls a v5.ts read helper; while lane A's stubs are still in place, degrades
 * gracefully to `fallback` instead of crashing the UI. Real errors are rethrown.
 */
export function callV5Read<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof Error && err.message.includes('not implemented yet')) {
      return fallback;
    }
    throw err;
  }
}

/**
 * Calls a v5.ts write helper; catches only lane A's unimplemented-stub error.
 */
export function callV5Write<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof Error && err.message.includes('not implemented yet')) {
      return fallback;
    }
    throw err;
  }
}
