import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { HostCli, JoinCli, startApp, type Proc } from './peers';

/**
 * M1 Plan Contract & dual approval end-to-end test:
 * 1. Product (Dewi) opens an epic with no Plan Contract -> sees empty sections & "Plan not agreed yet".
 * 2. Dewi fills the Plan Contract (including provenance tags) -> provenance chip renders.
 * 3. Product (Dewi) approves -> plan stays "in review".
 * 4. Engineering (Arif) joins and approves -> plan shows as "Plan: agreed" on both top bar and dashboard,
 *    separately from task approval counts.
 * 5. Dewi edits Approach -> both approvals reset and Still OK shows the field-level before/after diff.
 *
 * Run from apps/web:
 *   ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v2-plan-contract.e2e.ts
 */

const SIZE = { width: 1440, height: 900 };

function seedEpic(folder: string): void {
  const base = Date.now() - 2 * 3600_000;
  const doc = v2.demoEpic({
    id: 'v2-e2e-plan-contract',
    people: false,
    time: (h, m, sec = 0) => base + ((h - 9) * 3600 + m * 60 + sec) * 1000,
  });
  const stateDir = join(folder, '.agent-board');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
}

test.use({
  viewport: SIZE,
  launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] },
});

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
let arifCli: JoinCli;
const extraContexts: BrowserContext[] = [];
const pageErrors: string[] = [];

test.afterEach(async () => {
  for (const ctx of extraContexts) await ctx.close();
  extraContexts.length = 0;
  await arifCli?.stop();
  await host?.stop();
  await app?.stop();
  await relay?.close();
});

test('M1 Plan Contract: fill plan, provenance chip, dual approval, edit -> Still OK diff', async ({ page, browser }) => {
  test.setTimeout(150_000);

  relay = await startLocalNostrRelay();
  app = await startApp();
  host = new HostCli(relay.url, `${app.url}/`, 'product', 'Dewi');
  mkdirSync(host.folder, { recursive: true });
  seedEpic(host.folder);
  await host.start();

  const setRelays = (url: string) => {
    if (window === window.top) localStorage.setItem('agent-board:relays', url);
  };
  await page.context().addInitScript(setRelays, relay.url);
  page.on('pageerror', (e) => pageErrors.push(`Dewi: ${e.message}`));

  const openBrowser = async (name: string): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: SIZE });
    await ctx.addInitScript(setRelays, relay.url);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => pageErrors.push(`${name}: ${e.message}`));
    extraContexts.push(ctx);
    return p;
  };

  // 1. Dewi opens the epic: pre-M1 board starts in drafting / "Plan not agreed yet"
  await page.goto(host.url);
  await page.getByTestId('show-task-map').click({ timeout: 25_000 });
  await expect(page.getByTestId('epic')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId('dashboard-plan-status')).toHaveAttribute('data-plan-status', 'drafting');
  await expect(page.getByTestId('dashboard-plan-next')).toContainText('Plan not agreed yet');
  await expect(page.getByTestId('topbar-plan-status')).toContainText('Plan: drafting');

  // Share the board and let Arif (engineering) join
  await page.getByTestId('invite-button').click();
  const invitePop = page.getByTestId('invite-pop');
  await invitePop.getByTestId('share-board').click();
  await expect(invitePop).toHaveAttribute('data-step', 'invite', { timeout: 20_000 });
  const boardLink = await invitePop.getByTestId('invite-link').inputValue();

  arifCli = new JoinCli(relay.url, 'Arif', 'engineering');
  await arifCli.join(boardLink);
  const arifRequest = invitePop.locator('[data-testid="join-request"][data-name="Arif"]');
  await expect(arifRequest).toBeVisible({ timeout: 30_000 });
  await arifRequest.getByRole('button', { name: 'Let in' }).click();
  await expect.poll(() => arifCli.out(), { timeout: 25_000 }).toContain("You're in");
  await page.getByTestId('invite-button').click();

  // 2. Dewi opens the brief drawer and fills the Plan Contract with provenance tags
  await page.getByTestId('open-brief-button').click();
  await expect(page.getByTestId('brief-drawer')).toBeVisible();
  await page.getByTestId('edit-plan-button').click();
  await page.getByTestId('plan-input-successCriteria').fill('- [req] Checkout completes under 30s');
  await page.getByTestId('plan-input-context').fill('- [fact] Current checkout uses 3 pages');
  await page.getByTestId('plan-input-scopeIn').fill('- Inline card form on cart screen');
  await page.getByTestId('plan-input-approach').fill('- [inference] Single-screen card form');
  await page.getByTestId('plan-input-uncertainty').fill('- 3-D Secure popup vs redirect');
  await page.getByTestId('plan-input-commit-start').fill('2026-01-05');
  await page.getByTestId('plan-input-commit-end').fill('2026-01-30');
  await page.getByTestId('plan-input-commit-period').fill('Sprint 4');
  await page.getByTestId('plan-input-commit-responsible').fill('Dewi & Arif');
  await page.getByTestId('save-plan-button').click();

  // Provenance chip renders
  const approachChip = page.getByTestId('brief-approach').getByTestId('provenance-chip');
  await expect(approachChip).toHaveAttribute('data-provenance-kind', 'inference');
  await expect(approachChip).toHaveText('inference');
  await expect(page.getByTestId('plan-checklist-count')).toContainText('9 of 9 filled');

  // 3. Product (Dewi) approves -> still in-review until engineering also approves
  await page.getByTestId('plan-plan-approve-product').click();
  await expect(page.getByTestId('plan-approved-product')).toContainText('Dewi');
  await expect(page.getByTestId('plan-approve-area')).toHaveAttribute('data-plan-status', 'in-review');

  // 4. Engineering (Arif) opens their board and approves -> plan becomes agreed
  const arifPage = await openBrowser('Arif');
  await arifPage.goto(arifCli.url);
  await expect(arifPage.getByTestId('epic')).toBeVisible({ timeout: 25_000 });
  await arifPage.getByTestId('show-task-map').click({ timeout: 25_000 });
  await expect(arifPage.getByTestId('topbar-plan-status')).toHaveAttribute('data-plan-status', 'in-review', {
    timeout: 20_000,
  });
  await arifPage.getByTestId('topbar-plan-status').click();
  await expect(arifPage.getByTestId('plan-approved-product')).toContainText('Dewi');
  await arifPage.getByTestId('plan-plan-approve-engineering').click();

  // Both peers see "Plan: agreed"
  await expect(arifPage.getByTestId('plan-approve-area')).toHaveAttribute('data-plan-status', 'agreed');
  await expect(page.getByTestId('plan-approve-area')).toHaveAttribute('data-plan-status', 'agreed', {
    timeout: 20_000,
  });
  await expect(page.getByTestId('topbar-plan-status')).toContainText('Plan: agreed');
  await expect(page.getByTestId('dashboard-plan-status')).toContainText('Plan: agreed');

  // 5. Dewi edits Approach -> approvals reset and Still OK shows the before/after diff
  await page.getByTestId('edit-plan-button').click();
  await page.getByTestId('plan-input-approach').fill('- [inference] Hosted iframe card form');
  await page.getByTestId('save-plan-button').click();

  await expect(page.getByTestId('plan-approve-area')).toHaveAttribute('data-plan-status', 'in-review');
  const staleProd = page.getByTestId('plan-stale-product');
  await expect(staleProd).toContainText('Changed since Dewi approved');
  const diff = staleProd.getByTestId('still-ok-plan-diff');
  await expect(diff).toHaveAttribute('data-plan-field', 'approach');
  await expect(diff).toContainText('Plan · Approach');

  expect(pageErrors).toEqual([]);
});
