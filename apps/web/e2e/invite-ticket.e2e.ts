import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { block, canvasUp, fitAll, idOf } from './canvas';
import { HostCli, startApp, type Proc } from './peers';

/**
 * Personal invites (design 9.1): a CLI board with no person at a page lets in a browser guest that
 * opens a ticket link, with no click. A second browser on the same 1-use link waits for a person.
 * Run from apps/web: `../../node_modules/.bin/playwright test -c e2e/playwright.config.ts invite-ticket`.
 */

test.use({ launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ mode: 'serial', timeout: 120_000 });

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
const contexts: BrowserContext[] = [];
const errors: string[] = [];

async function newPage(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, permissions: ['clipboard-read', 'clipboard-write'] });
  contexts.push(ctx);
  await ctx.addInitScript((url) => localStorage.setItem('agent-board:relays', url), relay.url);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  return page;
}

async function showsFile(page: Page, path: string) {
  await canvasUp(page);
  await idOf(page, path);
  await fitAll(page);
  await expect(block(page, path)).toBeVisible();
}

test.beforeAll(async () => {
  relay = await startLocalNostrRelay();
  app = await startApp();
  host = new HostCli(relay.url, `${app.url}/`);
  host.write('checkout/api.md', '# Payment API\n');
  host.invite();
  await host.start();
});

test.afterAll(async () => {
  for (const c of contexts) await c.close();
  await host?.stop();
  await app?.stop();
  await relay?.close();
  expect(errors, 'no errors in the pages').toEqual([]);
});

let ticketLink = '';

test('a CLI board with no page open lets in the person a ticket is for, with no click', async ({ browser }) => {
  ticketLink = host.inviteFor('Budi', 'engineering');
  expect(ticketLink.split('#')[1]!.split('.')).toHaveLength(4);

  const budi = await newPage(browser, 'Budi');
  await budi.goto(ticketLink);
  // No form: the name and the side come from the ticket.
  await expect(budi.getByTestId('toast')).toHaveText("You're in. Raizal invited you.", { timeout: 30_000 });
  await showsFile(budi, 'checkout/api.md');
  await expect.poll(() => host.out(), { timeout: 20_000 }).toContain('Budi joined with an invite from Raizal.');
});

test('a second browser on the same 1-use link waits for a person to let it in', async ({ browser }) => {
  const other = await newPage(browser, 'Other');
  await other.goto(ticketLink);
  // Budi is a member now, so the guest may wait for either of them (in any order).
  await expect(other.getByTestId('join-status')).toHaveText(/^Waiting for (Budi or Raizal|Raizal or Budi) to let you in$/, { timeout: 30_000 });

  // The host page shows the ask from the second browser, and what happened with Budi.
  const hostPage = await newPage(browser, 'host');
  await hostPage.goto(host.url);
  await showsFile(hostPage, 'checkout/api.md');
  await expect(hostPage.getByTestId('closed-request').filter({ hasText: 'Budi joined with an invite from Raizal' })).toBeVisible({ timeout: 20_000 });
  await expect(hostPage.getByTestId('join-request').filter({ hasText: 'Budi (' })).toBeVisible({ timeout: 20_000 });
  // It never got in by itself.
  await expect(other.getByTestId('toast')).toHaveCount(0);
});

test('"Invite a person" on the page makes a link that lets that person in; open invites can be cancelled', async ({ browser }) => {
  const hostPage = await newPage(browser, 'host 2');
  await hostPage.goto(host.url);
  await showsFile(hostPage, 'checkout/api.md');
  await hostPage.getByTestId('people-button').click();
  const panel = hostPage.getByTestId('people-panel');
  await panel.getByTestId('ticket-name').fill('Sari');
  await panel.getByLabel('Product').check();
  await panel.getByTestId('ticket-make').click();
  const link = await panel.getByTestId('ticket-link').inputValue({ timeout: 15_000 });
  expect(link.split('#')[1]!.split('.')).toHaveLength(4);
  await expect(panel.getByTestId('open-ticket').filter({ hasText: 'Sari' })).toContainText('1 use left', { timeout: 15_000 });

  // One more, cancelled at once: it leaves the list.
  await panel.getByTestId('ticket-name').fill('Eko');
  await panel.getByTestId('ticket-make').click();
  await expect(panel.locator('[data-testid="open-ticket"][data-name="Eko"]')).toBeVisible({ timeout: 15_000 });
  await panel.getByRole('button', { name: 'cancel the invite for Eko' }).click();
  await expect(panel.locator('[data-testid="open-ticket"][data-name="Eko"]')).toHaveCount(0, { timeout: 15_000 });

  const sari = await newPage(browser, 'Sari');
  await sari.goto(link);
  await expect(sari.getByTestId('toast')).toHaveText("You're in. Raizal invited you.", { timeout: 30_000 });
  await showsFile(sari, 'checkout/api.md');
  await expect(panel.locator('[data-testid="open-ticket"][data-name="Sari"]')).toHaveCount(0, { timeout: 20_000 });
});
