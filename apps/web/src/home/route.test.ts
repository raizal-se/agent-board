import { describe, expect, it } from 'vitest';
import type { Invite } from '@agent-board/sync/peer';
import { resolveRoute } from './route';

const SAMPLE_INVITE: Invite = {
  boardId: 'b123',
  secret: 'sec456',
  root: 'root789',
};

const parseInvite = (link: string): Invite | null =>
  link.includes('#b123.sec456.root789') ? SAMPLE_INVITE : null;

describe('resolveRoute', () => {
  it('shows the home page when there is no invite, no CLI, and no saved invite', () => {
    const route = resolveRoute({
      href: 'https://agent-board-9nb.pages.dev/',
      search: '',
      hash: '',
      isCli: false,
      lastInvite: null,
      parseInvite,
    });
    expect(route).toEqual({ screen: 'home', backHref: null });
  });

  it('opens the peer board when the URL has a valid invite hash', () => {
    const route = resolveRoute({
      href: 'https://agent-board-9nb.pages.dev/#b123.sec456.root789',
      search: '',
      hash: '#b123.sec456.root789',
      isCli: false,
      lastInvite: null,
      parseInvite,
    });
    expect(route).toEqual({
      screen: 'peer',
      invite: SAMPLE_INVITE,
      appUrl: 'https://agent-board-9nb.pages.dev/',
    });
  });

  it('opens the CLI board when served by agent-board watch', () => {
    const route = resolveRoute({
      href: 'http://127.0.0.1:4747/',
      search: '',
      hash: '',
      isCli: true,
      lastInvite: null,
      parseInvite,
    });
    expect(route).toEqual({ screen: 'cli' });
  });

  it('reopens the saved last invite when no hash is in the URL', () => {
    const route = resolveRoute({
      href: 'https://agent-board-9nb.pages.dev/',
      search: '',
      hash: '',
      isCli: false,
      lastInvite: {
        invite: 'https://agent-board-9nb.pages.dev/#b123.sec456.root789',
        appUrl: 'https://agent-board-9nb.pages.dev/',
      },
      parseInvite,
    });
    expect(route).toEqual({
      screen: 'peer',
      invite: SAMPLE_INVITE,
      appUrl: 'https://agent-board-9nb.pages.dev/',
    });
  });

  it('opens the home page on ?home with a Back to your board link when CLI-served or saved invite exists', () => {
    expect(
      resolveRoute({
        href: 'http://127.0.0.1:4747/?home',
        search: '?home',
        hash: '',
        isCli: true,
        lastInvite: null,
        parseInvite,
      }),
    ).toEqual({ screen: 'home', backHref: './' });

    expect(
      resolveRoute({
        href: 'https://agent-board-9nb.pages.dev/?home',
        search: '?home',
        hash: '',
        isCli: false,
        lastInvite: {
          invite: 'https://agent-board-9nb.pages.dev/#b123.sec456.root789',
          appUrl: 'https://agent-board-9nb.pages.dev/',
        },
        parseInvite,
      }),
    ).toEqual({ screen: 'home', backHref: './' });

    expect(
      resolveRoute({
        href: 'https://agent-board-9nb.pages.dev/?home',
        search: '?home',
        hash: '',
        isCli: false,
        lastInvite: null,
        parseInvite,
      }),
    ).toEqual({ screen: 'home', backHref: null });
  });

  it('treats non-invite section hashes like #start as the home page', () => {
    const route = resolveRoute({
      href: 'https://agent-board-9nb.pages.dev/#start',
      search: '',
      hash: '#start',
      isCli: false,
      lastInvite: null,
      parseInvite,
    });
    expect(route).toEqual({ screen: 'home', backHref: null });
  });
});
