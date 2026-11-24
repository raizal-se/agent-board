import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { block, canvasUp, fitAll, frameEl, question, scene, showColumn, showIds, showTop, sliceHead } from './canvas';
import { EngineeringAgent, ProductAgent, SLICES } from './demo-agents';
import { HostCli, JoinCli, startApp, type Proc } from './peers';

/**
 * The demo (design 16): the whole planning flow with two people and two agents, recorded as video.
 *
 * - Raizal (product) hosts the board. Budi (engineering) joins with a personal invite, no click.
 * - Each has a scripted agent (demo-agents.ts) that loops on the real `agent-board wait` and only
 *   writes files in its own folder.
 * - The people work in the page: "Use this" on the brief, Mark ready, "Use this" on the slices,
 *   Accept a suggested answer, answer a question by hand, a ✓ of each side, Copy as tickets.
 *
 * Each step is checked, so the video is also a test. The pauses are only to make it watchable.
 * The videos go to DEMO_DIR: demo-raizal.webm (Raizal's page) and demo-budi.webm (Budi's page).
 * Run from apps/web: `../../node_modules/.bin/playwright test -c e2e/playwright.config.ts demo`.
 */

const DEMO_DIR = '/private/tmp/claude-501/board-solo/demo-video';
const SIZE = { width: 1440, height: 900 };

test.use({
  video: { mode: 'on', size: SIZE },
  viewport: SIZE,
  permissions: ['clipboard-read', 'clipboard-write'],
  // Chromium hides local addresses behind mDNS names; the CLI's WebRTC cannot resolve them.
  launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] },
});

const PAY = 'pay-by-card';
const RECEIPT = 'receipt';
const ASK_PAY = 'What does the buyer see when the 3DS check times out?';
const ASK_RECEIPT = 'Do we send the receipt by email, or only show it on screen?';
const SUGGESTED = 'The card form shows "Try again". The order stays open for 10 minutes.';
const BY_HAND = 'Both: show it on screen, and send it by email.';

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
let budi: JoinCli;
let budiCtx: BrowserContext;
let budiPage: Page;
let product: ProductAgent;
let engineering: EngineeringAgent;
const errors: string[] = [];

interface DemoExport {
  slices: { id: string; status: string }[];
  milestone: { slice: string }[];
}
const exportOf = (folder: string): DemoExport | undefined => {
  try {
    return JSON.parse(readFileSync(join(folder, '.agent-board', 'board.json'), 'utf8')) as DemoExport;
  } catch {
    return undefined;
  }
};

const brief = (page: Page) => page.getByTestId('brief');
const badge = (page: Page, name: string) => page.getByTestId('agent-badge').and(page.locator(`[data-name="${name}"]`));

async function frameId(page: Page): Promise<string> {
  let id = '';
  await expect.poll(async () => (id = frameEl(await scene(page), 'checkout')?.id ?? ''), { timeout: 30_000, message: 'the checkout frame' }).not.toBe('');
  return id;
}

test.afterEach(async ({ page }) => {
  await product?.stop();
  await engineering?.stop();
  mkdirSync(DEMO_DIR, { recursive: true });
  await page.close();
  await page.video()?.saveAs(join(DEMO_DIR, 'demo-raizal.webm'));
  if (budiCtx) {
    await budiCtx.close();
    await budiPage.video()?.saveAs(join(DEMO_DIR, 'demo-budi.webm'));
  }
  await budi?.stop();
  await host?.stop();
  await app?.stop();
  await relay?.close();
});

test('demo: brief, slices, two agents draft and ask, people answer, agree per slice, copy as tickets', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const pause = (ms = 1500) => page.waitForTimeout(ms);

  // --- Setup: Raizal hosts (product), Budi joins with a personal invite (engineering), no click.
  relay = await startLocalNostrRelay();
  app = await startApp();
  host = new HostCli(relay.url, `${app.url}/`, 'product');
  mkdirSync(host.folder, { recursive: true });
  host.invite();
  await host.start();
  budi = new JoinCli(relay.url, 'Budi', 'engineering');
  await budi.join(host.inviteFor('Budi', 'engineering'));
  await expect.poll(() => host.out(), { timeout: 20_000 }).toContain('Budi joined with an invite from Raizal.');

  await page.context().addInitScript((url) => { if (window === window.top) localStorage.setItem('agent-board:relays', url); }, relay.url);
  page.on('pageerror', (e) => errors.push(`Raizal: ${e.message}`));
  budiCtx = await browser.newContext({ viewport: SIZE, recordVideo: { dir: test.info().outputPath('budi-video'), size: SIZE }, permissions: ['clipboard-read', 'clipboard-write'] });
  await budiCtx.addInitScript((url) => { if (window === window.top) localStorage.setItem('agent-board:relays', url); }, relay.url);
  budiPage = await budiCtx.newPage();
  budiPage.on('pageerror', (e) => errors.push(`Budi: ${e.message}`));
  for (const [p, url] of [[page, host.url], [budiPage, budi.url]] as const) {
    await p.goto(url);
    await expect(p.getByTestId('status')).toHaveAttribute('data-status', 'online');
    await canvasUp(p);
  }

  // --- The agents start. The product agent proposes the brief, then both wait on the board.
  product = new ProductAgent('Raizal', host.folder);
  engineering = new EngineeringAgent('Budi', budi.folder);
  product.run();
  engineering.run();
  await expect(badge(page, 'Raizal')).toHaveAttribute('data-state', 'listening', { timeout: 20_000 });
  await expect(badge(page, 'Budi')).toHaveAttribute('data-state', /listening|working/, { timeout: 30_000 });

  // --- 1. Brief: "Use this" on the agent's brief.md, then Mark ready.
  const f = await frameId(page);
  await showTop(page, 'checkout');
  await expect(brief(page).getByTestId('brief-proposal')).toContainText('checkout/brief.md', { timeout: 20_000 });
  await pause();
  await brief(page).getByTestId('use-brief').click();
  await expect(brief(page).getByTestId('brief-title')).toHaveText('Checkout');
  await expect(brief(page).getByTestId('brief-goal')).toHaveText('A buyer pays by card on one screen and gets a receipt.');
  await pause();
  await brief(page).getByTestId('brief-mark-ready').click();
  await expect(brief(page)).toHaveAttribute('data-ready', 'true');
  await expect(brief(page).getByTestId('brief-ready-by')).toHaveText('Ready · Raizal');

  // --- 2. Slices: on "brief ready" the product agent writes slices.md. "Use this" makes the columns.
  await showIds(page, [`${f}~proposal`]);
  const proposal = page.getByTestId('slice-proposal');
  await expect(proposal.getByTestId('proposal-entry')).toHaveText(SLICES.map((s) => `${s.title} · ${s.goal}`), { timeout: 30_000 });
  await pause();
  await proposal.getByTestId('use-slices').click();
  await expect(proposal).toHaveCount(0);
  await expect.poll(() => exportOf(budi.folder)?.slices.map((s) => s.id), { timeout: 20_000 }).toEqual([PAY, RECEIPT]);

  // --- 3. Draft: on "slices set" both agents write their halves. The cards arrive in their columns.
  await fitAll(page);
  await pause(2500);
  for (const [path, side] of [
    [`checkout/${PAY}-flow.md`, 'product'],
    ['checkout/pay-form.html', 'product'],
    [`checkout/${PAY}-api.md`, 'engineering'],
  ] as const) {
    await showColumn(page, 'checkout', PAY, true);
    await expect(block(page, path)).toHaveAttribute('data-column', PAY, { timeout: 30_000 });
    await expect(block(page, path)).toHaveAttribute('data-side', side);
  }
  await expect(badge(page, 'Raizal')).toHaveAttribute('data-state', /listening|working/);
  await pause();
  await showColumn(page, 'checkout', RECEIPT, true);
  await expect(block(page, `checkout/${RECEIPT}-flow.md`)).toHaveAttribute('data-side', 'product', { timeout: 30_000 });
  await expect(block(page, `checkout/${RECEIPT}-api.md`)).toHaveAttribute('data-side', 'engineering', { timeout: 30_000 });
  await pause();

  // --- 4. Challenge: on "slice changed" the engineering agent asks product a question in each slice.
  // On "question for you" the product agent suggests an answer to the one it knows.
  await showColumn(page, 'checkout', PAY, true);
  await expect(question(page, ASK_PAY)).toContainText("Budi's agent (engineering) → product", { timeout: 30_000 });
  await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'open questions');
  const suggestion = question(page, ASK_PAY).getByTestId('suggestion');
  await expect(suggestion).toContainText("Suggested by Raizal's agent (product)", { timeout: 30_000 });
  await expect(suggestion).toContainText(SUGGESTED);
  await pause(2000);
  // Raizal accepts the suggestion.
  await suggestion.getByTestId('accept-suggestion').click();
  await expect(question(page, ASK_PAY)).toHaveAttribute('data-state', 'answered');
  await expect(question(page, ASK_PAY).getByTestId('question-answer')).toContainText(`Raizal accepted Raizal's agent (product): ${SUGGESTED}`);
  await pause();

  // The product agent does not know the other answer: Raizal answers it by hand.
  await showColumn(page, 'checkout', RECEIPT, true);
  await expect(question(page, ASK_RECEIPT)).toHaveAttribute('data-state', 'open', { timeout: 30_000 });
  await expect(question(page, ASK_RECEIPT).getByTestId('suggestion')).toHaveCount(0);
  await question(page, ASK_RECEIPT).getByTestId('answer-text').pressSequentially(BY_HAND, { delay: 25 });
  await question(page, ASK_RECEIPT).getByTestId('answer-send').click();
  await expect(question(page, ASK_RECEIPT)).toHaveAttribute('data-state', 'answered');

  // On "answered" the engineering agent puts the answers in its half.
  await expect(block(page, `checkout/${RECEIPT}-api.md`)).toContainText(BY_HAND, { timeout: 30_000 });
  await showColumn(page, 'checkout', PAY, true);
  await expect(block(page, `checkout/${PAY}-api.md`)).toContainText('The order stays open for 10 minutes.', { timeout: 30_000 });
  await pause();

  // --- 5. Agree per slice: Raizal gives the product ✓, Budi the engineering ✓ in his own page.
  for (const slice of [PAY, RECEIPT]) {
    await showColumn(page, 'checkout', slice, true);
    await expect(sliceHead(page, slice)).toHaveAttribute('data-status', 'ready to agree', { timeout: 30_000 });
    await pause(800);
    await sliceHead(page, slice).getByTestId('agree-product').click();
    await expect(sliceHead(page, slice).getByTestId('agree-product')).toHaveAttribute('aria-pressed', 'true');
  }
  for (const slice of [PAY, RECEIPT]) {
    await showColumn(budiPage, 'checkout', slice, true);
    await expect(sliceHead(budiPage, slice).getByTestId('agree-product')).toContainText('Raizal', { timeout: 20_000 });
    await budiPage.waitForTimeout(800);
    await sliceHead(budiPage, slice).getByTestId('agree-engineering').click();
    await expect(sliceHead(budiPage, slice)).toHaveAttribute('data-status', 'agreed', { timeout: 20_000 });
  }
  for (const slice of [PAY, RECEIPT]) {
    await showColumn(page, 'checkout', slice, true);
    await expect(sliceHead(page, slice)).toHaveAttribute('data-status', 'agreed', { timeout: 20_000 });
    await expect(sliceHead(page, slice).getByTestId('agreed-by')).toContainText('Raizal (product)');
    await expect(sliceHead(page, slice).getByTestId('agreed-by')).toContainText('Budi (engineering)');
    await pause(800);
  }
  await expect.poll(() => exportOf(host.folder)?.milestone.map((m) => m.slice), { timeout: 20_000 }).toEqual([PAY, RECEIPT]);

  // --- 6. Ship: Copy as tickets.
  await showTop(page, 'checkout');
  await page.getByTestId('copy-tickets').click();
  await expect(page.getByTestId('toast')).toHaveText('Tickets copied');
  const copied = await page.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? '');
  for (const text of ['# Pay by card', '# Receipt', '## Product', '## Engineering', `checkout/${PAY}-api.md`, 'pay-form.html', SUGGESTED, BY_HAND]) expect(copied).toContain(text);
  await fitAll(page);
  await pause(2500);

  // --- The agents got each step through `wait`, and only wrote files.
  await expect.poll(() => product.got('SLICE AGREED').length + engineering.got('SLICE AGREED').length, { timeout: 30_000 }).toBe(4);
  for (const kind of ['BRIEF READY', 'SLICES SET']) {
    expect(product.got(kind).length, `product: ${kind}`).toBeGreaterThan(0);
    expect(engineering.got(kind).length, `engineering: ${kind}`).toBeGreaterThan(0);
  }
  expect(product.got('QUESTION').map((e) => e.lines[0])).toEqual(
    expect.arrayContaining([expect.stringContaining(ASK_PAY), expect.stringContaining(ASK_RECEIPT)]),
  );
  expect(product.got('ANSWERED').map((e) => e.lines.join(' '))).toEqual([expect.stringContaining('Your suggested answer was accepted')]);
  expect(engineering.got('SLICE CHANGED').length).toBeGreaterThan(0);
  expect(engineering.got('ANSWERED')).toHaveLength(2);
  expect(engineering.got('CHANGED AFTER AGREEMENT')).toEqual([]);
  expect([...product.errors, ...engineering.errors], 'no agent errors').toEqual([]);
  expect(errors, 'no errors in the pages').toEqual([]);
});
