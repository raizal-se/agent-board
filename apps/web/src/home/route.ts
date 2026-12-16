import type { Invite } from '@agent-board/sync/peer';

export interface RouteInput {
  href: string;
  search: string;
  hash: string;
  isCli: boolean;
  lastInvite: { invite: string; appUrl: string } | null;
  parseInvite: (link: string) => Invite | null;
}

export type AppRoute =
  | { screen: 'home'; backHref: string | null }
  | { screen: 'cli' }
  | { screen: 'peer'; invite: Invite; appUrl: string };

/**
 * Decide which top-level screen to render:
 * 1. Explicit `?home` always opens the home page (with a back link if a board is available).
 * 2. A valid invite hash in the URL opens that peer board.
 * 3. A page served by the local CLI (`agent-board watch`) opens its board.
 * 4. A saved last invite opens that board again.
 * 5. Otherwise, show the home page.
 */
export function resolveRoute(input: RouteInput): AppRoute {
  const params = new URLSearchParams(input.search);
  const hasSavedInvite = Boolean(input.lastInvite && input.parseInvite(input.lastInvite.invite));

  if (params.has('home')) {
    return {
      screen: 'home',
      backHref: input.isCli || hasSavedInvite ? './' : null,
    };
  }

  const hash = input.hash.replace(/^#/, '');
  if (hash) {
    const invite = input.parseInvite(input.href);
    if (invite) {
      return { screen: 'peer', invite, appUrl: input.href.replace(/#.*$/, '') };
    }
  }

  if (input.isCli) {
    return { screen: 'cli' };
  }

  if (input.lastInvite) {
    const invite = input.parseInvite(input.lastInvite.invite);
    if (invite) {
      return { screen: 'peer', invite, appUrl: input.lastInvite.appUrl };
    }
  }

  return { screen: 'home', backHref: null };
}
