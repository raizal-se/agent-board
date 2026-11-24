import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { block, question, shot, showColumn, showTop, sliceHead } from './canvas';
import { HostCli, JoinCli, startApp, type Proc } from './peers';

/**
 * Agreement on a slice (design 16.5, 16.6): Raizal's CLI (engineering, the host) and Mei's CLI
 * (product, joined with a personal invite), each with its own page. A slice needs a product half,
 * an engineering half, no open questions, and a ✓ of each side. A save after the agreement shows
 * "changed after agreement" and clears both ✓. "Copy as tickets" copies the agreed slices.
 * Run from apps/web: `../../node_modules/.bin/playwright test -c e2e/playwright.config.ts flow-agree`.
 */

// Chromium hides local addresses behind mDNS names; the CLI's WebRTC cannot resolve them.
test.use({ launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }, video: 'on' });
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const PAY = 'pay-by-card';
const ASK = 'Which cards do we take?';
const FORM = `---\nslice: ${PAY}\n---\n# Card form\n\nCard number, expiry, CVC.\n`;
const API = `---\nslice: ${PAY}\nquestions:\n  - to: product\n    ask: ${ASK}\n---\n# Pay API\n\nPOST /intents\n`;

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
let mei: JoinCli;
let raizal: Page;
let meiPage: Page;
const contexts: BrowserContext[] = [];
const errors: string[] = [];

async function newPage(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  contexts.push(ctx);
  await ctx.addInitScript((url) => localStorage.setItem('agent-board:relays', url), relay.url);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  return page;
}

interface SliceExport {
  id: string;
  status: string;
  accepts: { name: string; side: string }[];
}
const slicesOf = (folder: string): SliceExport[] | undefined => {
  try {
    return (JSON.parse(readFileSync(join(folder, '.agent-board', 'board.json'), 'utf8')) as { slices?: SliceExport[] }).slices;
  } catch {
    return undefined;
  }
};
const payOf = (folder: string) => slicesOf(folder)?.find((s) => s.id === PAY);

test.beforeAll(async ({ browser }) => {
  relay = await startLocalNostrRelay();
  app = await startApp();
  host = new HostCli(relay.url, `${app.url}/`);
  host.write('checkout/readme.md', '# Checkout\n');
  host.invite();
  await host.start();
  mei = new JoinCli(relay.url, 'Mei', 'product');
  await mei.join(host.inviteFor('Mei', 'product'));
  raizal = await newPage(browser, 'Raizal');
  meiPage = await newPage(browser, 'Mei');
  await raizal.goto(host.url);
  await meiPage.goto(mei.url);
});

test.afterAll(async () => {
  for (const c of contexts) await c.close();
  await mei?.stop();
  await host?.stop();
  await app?.stop();
  await relay?.close();
  expect(errors, 'no errors in the pages').toEqual([]);
});

const both = () => [raizal, meiPage];

test('agree needs both halves, no open questions, and a ✓ of each side; then Copy as tickets', async () => {
  // Raizal adds the slice; Mei sees it.
  await showTop(raizal, 'checkout');
  await raizal.getByTestId('add-slice').click();
  const dialog = raizal.getByTestId('slice-dialog');
  await dialog.locator('input[name="title"]').fill('Pay by card');
  await dialog.getByTestId('dialog-save').click();
  await showColumn(meiPage, 'checkout', PAY);
  await expect(sliceHead(meiPage, PAY).getByTestId('slice-title')).toContainText('Pay by card', { timeout: 20_000 });

  // Only the product half: no ✓ yet, and no "Copy as tickets".
  mei.write('checkout/form.md', FORM);
  for (const page of both()) {
    await showColumn(page, 'checkout', PAY);
    await expect(block(page, 'checkout/form.md')).toHaveAttribute('data-side', 'product', { timeout: 30_000 });
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'drafting');
    await expect(sliceHead(page, PAY).getByTestId('agree-product')).toHaveCount(0);
  }

  // The engineering half comes with a question for product: still no ✓.
  host.write('checkout/pay-api.md', API);
  for (const page of both()) {
    await showColumn(page, 'checkout', PAY);
    await expect(block(page, 'checkout/pay-api.md')).toHaveAttribute('data-side', 'engineering', { timeout: 30_000 });
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'open questions');
    await expect(sliceHead(page, PAY).getByTestId('slice-status')).toHaveText('1 open question');
    await expect(sliceHead(page, PAY).getByTestId('agree-product')).toHaveCount(0);
  }
  await expect(question(raizal, ASK)).toContainText('A person on the product side answers.');
  await question(meiPage, ASK).getByTestId('answer-text').fill('Visa and Mastercard.');
  await question(meiPage, ASK).getByTestId('answer-send').click();
  for (const page of both()) {
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'ready to agree', { timeout: 20_000 });
    await expect(page.getByTestId('copy-tickets')).toHaveCount(0);
  }

  // Each page gives the ✓ of its own side. One ✓ is not enough.
  await expect(sliceHead(raizal, PAY).getByTestId('agree-product')).toBeDisabled();
  await sliceHead(raizal, PAY).getByTestId('agree-engineering').click();
  await expect(sliceHead(meiPage, PAY).getByTestId('agree-engineering')).toContainText('Raizal', { timeout: 20_000 });
  await expect(sliceHead(meiPage, PAY).getByTestId('agree-engineering')).toHaveAttribute('aria-pressed', 'true');
  await expect(sliceHead(meiPage, PAY)).toHaveAttribute('data-status', 'ready to agree');
  await sliceHead(meiPage, PAY).getByTestId('agree-product').click();
  for (const page of both()) {
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'agreed', { timeout: 20_000 });
    await expect(sliceHead(page, PAY).getByTestId('agreed-by')).toContainText('Raizal (engineering)');
    await expect(sliceHead(page, PAY).getByTestId('agreed-by')).toContainText('Mei (product)');
  }
  for (const folder of [host.folder, mei.folder]) {
    await expect.poll(() => payOf(folder)?.status, { timeout: 20_000 }).toBe('agreed');
  }
  await showColumn(raizal, 'checkout', PAY, true);
  await shot(raizal, 'agreed.png');

  // "Copy as tickets" is in the bar now; it copies the agreed slice as markdown.
  await showTop(raizal, 'checkout');
  await raizal.getByTestId('copy-tickets').click();
  await expect(raizal.getByTestId('toast')).toHaveText('Tickets copied');
  const copied = await raizal.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? '');
  expect(copied).toContain('# Pay by card');
  expect(copied).toContain('## Product');
  expect(copied).toContain('checkout/form.md');
  expect(copied).toContain('## Engineering');
  expect(copied).toContain('checkout/pay-api.md');
  expect(copied).toContain('Visa and Mastercard.');
});

test('a save after the agreement shows "changed after agreement" and clears both ✓; Compare, then Agree again on each side', async () => {
  mei.write('checkout/form.md', FORM.replace('CVC.', 'CVC, name on card.'));
  for (const page of both()) {
    await showColumn(page, 'checkout', PAY);
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'changed after agreement', { timeout: 30_000 });
    await expect(sliceHead(page, PAY).getByTestId('changed-after-agreement')).toContainText('changed after agreement');
    await expect(sliceHead(page, PAY).getByTestId('agree-product')).toHaveCount(0);
  }
  for (const folder of [host.folder, mei.folder]) {
    await expect.poll(() => payOf(folder)?.accepts, { timeout: 20_000 }).toEqual([]);
  }

  // Compare shows what changed in the card form.
  await sliceHead(raizal, PAY).getByTestId('slice-compare').click();
  const compare = raizal.getByTestId('compare');
  await expect(compare).toBeVisible();
  await expect(compare.getByTestId('compare-file').filter({ hasText: 'checkout/form.md' })).toContainText('name on card');
  await compare.getByRole('button', { name: 'Close' }).click();
  await expect(compare).toHaveCount(0);

  // Agree again: one side is not enough; with both, the slice is agreed.
  await sliceHead(raizal, PAY).getByTestId('agree-again').click();
  await expect.poll(() => payOf(host.folder)?.accepts.map((x) => x.name), { timeout: 20_000 }).toEqual(['Raizal']);
  await expect(sliceHead(raizal, PAY)).toHaveAttribute('data-status', 'changed after agreement');
  await showColumn(meiPage, 'checkout', PAY);
  await sliceHead(meiPage, PAY).getByTestId('agree-again').click();
  for (const page of both()) {
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'agreed', { timeout: 20_000 });
    await expect(sliceHead(page, PAY).getByTestId('agreed-by')).toContainText('Mei (product)');
  }
});

test('delete of an agreed slice moves its cards to Unsorted on both pages', async () => {
  await showColumn(meiPage, 'checkout', PAY);
  await sliceHead(meiPage, PAY).getByTestId('slice-delete').click();
  const confirm = meiPage.getByTestId('confirm-dialog');
  await expect(confirm.getByTestId('confirm-text')).toHaveText("Delete slice 'Pay by card'? Its 2 cards move to Unsorted.");
  await confirm.getByTestId('dialog-save').click();
  for (const page of both()) {
    await expect(sliceHead(page, PAY)).toHaveCount(0, { timeout: 20_000 });
    await showColumn(page, 'checkout', '~unsorted');
    await expect(block(page, 'checkout/form.md')).toHaveAttribute('data-column', '~unsorted');
    await expect(block(page, 'checkout/pay-api.md')).toHaveAttribute('data-column', '~unsorted');
    await expect(page.getByTestId('copy-tickets')).toHaveCount(0);
  }
});
