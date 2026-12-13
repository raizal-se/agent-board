import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { NO_VOICE } from '@agent-board/model';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { block, canvasUp, fitAll, frameEl, question, questionsOf, scene, showColumn, showIds, showTop, sliceHead } from './canvas';
import { EngineeringAgent, ProductAgent } from './demo-agents';
import { HostCli, JoinCli, startApp, type Proc } from './peers';

/**
 * The team demo (design 16.9): three people in three browsers, two agents, recorded as video.
 *
 * - Raizal (product) hosts the board. Budi (engineering) joins with a personal invite. Sari (sales)
 *   opens a sales invite in a browser: sales has no agent.
 * - Sari writes the customer voice on the brief and asks engineering a question. Raizal puts
 *   Budi's name on it (homework). Budi answers it, and the homework ends.
 * - The agents (demo-agents.ts) see the customer voice through `wait`.
 * - Each slice gets a product ✓ and an engineering ✓. Sales gives none.
 * - Each person votes "Was that fun?".
 *
 * Each step is checked, so the video is also a test. The pauses only make it watchable.
 * The videos go to DEMO_DIR: team-raizal.webm, team-budi.webm and team-sari.webm.
 * Run from apps/web: `../../node_modules/.bin/playwright test -c e2e/playwright.config.ts demo-team.e2e`.
 */

const DEMO_DIR = process.env.DEMO_DIR ?? '/private/tmp/claude-501/board-solo/team-demo-video';
const SIZE = { width: 1440, height: 900 };
/** SHOTS_DIR: also save a screenshot at each step, for the README (docs/demo). */
const SHOTS_DIR = process.env.SHOTS_DIR;
const shot = async (p: Page, name: string) => {
  if (!SHOTS_DIR) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(SHOTS_DIR, `${name}.png`) });
};
/** Zoom in on the parts of a kind (questions, slice-head) in these slice columns, for a readable screenshot. */
const closeUp = async (p: Page, kind: string, slices: string[]) => {
  if (!SHOTS_DIR) return;
  const ids = (await scene(p)).filter((e) => e.ab?.ab === kind && slices.includes(e.ab.column as string)).map((e) => e.id);
  await showIds(p, ids);
  await p.waitForTimeout(1000);
};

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
const BY_HAND = 'Both: show it on screen, and send it by email.';
const VOICE = 'Shops lose buyers at the card form. Buyers want to pay in one step, and want a receipt they can find later.';
const ASK_SALES = 'Can a shop refund a card payment in one tap? Shops ask for this in every demo.';
const ANSWER_SALES = 'Yes. One tap on the order refunds the full amount. Part refunds come later.';

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
let budi: JoinCli;
const others: { name: string; ctx: BrowserContext; page: Page }[] = [];
let product: ProductAgent;
let engineering: EngineeringAgent;
const errors: string[] = [];

interface TeamExport {
  frames: { id: string; name: string }[];
  brief: Record<string, { customer_voice: { text: string; by: string } | null }>;
  questions: { ask: string; homework: { name: string } | null; state: string }[];
  fun: Record<string, { rounds: { count: number; average: number | null; votes: { name: string; side: string; score: number }[] }[] }>;
}
const exportOf = (folder: string): TeamExport | undefined => {
  try {
    return JSON.parse(readFileSync(join(folder, '.agent-board', 'board.json'), 'utf8')) as TeamExport;
  } catch {
    return undefined;
  }
};
const frameOf = (e: TeamExport | undefined) => e?.frames.find((f) => f.name === 'checkout')?.id ?? '';

const brief = (page: Page) => page.getByTestId('brief');
const SHORT = { timeout: 3_000 };

/**
 * Show a column, then check it. A card or a question that comes later makes the column longer, and
 * the canvas draws only what is in view: so show the column again on each try.
 */
const inColumn = (p: Page, slice: string, check: () => Promise<unknown>, timeout = 30_000) =>
  expect(async () => {
    await showColumn(p, 'checkout', slice, true);
    await check();
  }).toPass({ timeout });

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
  await page.video()?.saveAs(join(DEMO_DIR, 'team-raizal.webm'));
  for (const o of others) {
    await o.ctx.close();
    await o.page.video()?.saveAs(join(DEMO_DIR, `team-${o.name.toLowerCase()}.webm`));
  }
  await budi?.stop();
  await host?.stop();
  await app?.stop();
  await relay?.close();
});

test('team demo: sales writes the customer voice and asks; homework; agree per slice; everyone votes', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const pause = (ms = 1500) => page.waitForTimeout(ms);

  // --- Setup: Raizal hosts (product). Budi joins with an invite (engineering). Sari opens a sales invite.
  relay = await startLocalNostrRelay();
  app = await startApp();
  host = new HostCli(relay.url, `${app.url}/`, 'product');
  mkdirSync(host.folder, { recursive: true });
  host.invite();
  await host.start();
  budi = new JoinCli(relay.url, 'Budi', 'engineering');
  await budi.join(host.inviteFor('Budi', 'engineering'));
  await expect.poll(() => host.out(), { timeout: 20_000 }).toContain('Budi joined with an invite from Raizal.');

  const relays = (url: string) => { if (window === window.top) localStorage.setItem('agent-board:relays', url); };
  await page.context().addInitScript(relays, relay.url);
  page.on('pageerror', (e) => errors.push(`Raizal: ${e.message}`));
  const open = async (name: string): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: SIZE, recordVideo: { dir: test.info().outputPath(`${name}-video`), size: SIZE }, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript(relays, relay.url);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    others.push({ name, ctx, page: p });
    return p;
  };
  const budiPage = await open('Budi');
  const sari = await open('Sari');
  for (const [p, url] of [[page, host.url], [budiPage, budi.url]] as const) {
    await p.goto(url);
    await expect(p.getByTestId('status')).toHaveAttribute('data-status', 'online');
    await canvasUp(p);
  }
  await sari.goto(host.inviteFor('Sari', 'sales'));
  await expect(sari.getByTestId('toast')).toHaveText("You're in. Raizal invited you.", { timeout: 30_000 });
  await canvasUp(sari);
  await expect(sari.getByTestId('connect-agent-button')).toBeDisabled();

  // --- The agents start. The product agent proposes the brief.
  product = new ProductAgent('Raizal', host.folder);
  engineering = new EngineeringAgent('Budi', budi.folder);
  product.run();
  engineering.run();

  // --- 1. Brief: Raizal takes the agent's brief. Sari adds the customer voice. Raizal marks it ready.
  const f = await frameId(page);
  await showTop(page, 'checkout');
  await expect(brief(page).getByTestId('brief-proposal')).toContainText('checkout/brief.md', { timeout: 20_000 });
  await shot(page, '01-brief-proposal');
  await brief(page).getByTestId('use-brief').click();
  await expect(brief(page).getByTestId('brief-title')).toHaveText('Checkout');
  await pause();
  // Product (Raizal, the host) and sales may write the customer voice; engineering may not.
  await expect(brief(page).getByTestId('edit-voice')).toBeEnabled();
  await showTop(budiPage, 'checkout');
  await expect(brief(budiPage).getByTestId('edit-voice')).toBeDisabled();
  await expect(brief(budiPage).getByTestId('edit-voice')).toHaveAttribute('title', NO_VOICE);

  await showTop(sari, 'checkout');
  await expect(brief(sari).getByTestId('brief-title')).toHaveText('Checkout', { timeout: 20_000 });
  await expect(brief(sari).getByTestId('brief-mark-ready')).toBeDisabled();
  await brief(sari).getByTestId('edit-voice').click();
  await sari.getByTestId('voice-dialog').locator('textarea').pressSequentially(VOICE, { delay: 15 });
  await sari.getByTestId('voice-dialog').getByTestId('dialog-save').click();
  await expect(brief(sari).getByTestId('customer-voice-text')).toHaveText(VOICE);
  await expect(brief(page).getByTestId('customer-voice-text')).toHaveText(VOICE, { timeout: 20_000 });
  await shot(sari, '02-customer-voice');
  await pause(2000);

  await brief(page).getByTestId('brief-mark-ready').click();
  await expect(brief(page)).toHaveAttribute('data-ready', 'true');

  // --- 2. Slices: "Use this" on the agent's slices.
  await showIds(page, [`${f}~proposal`]);
  const proposal = page.getByTestId('slice-proposal');
  await expect(proposal.getByTestId('proposal-entry')).toHaveCount(2, { timeout: 30_000 });
  await shot(page, '03-slices-proposal');
  await pause();
  await proposal.getByTestId('use-slices').click();
  await expect(proposal).toHaveCount(0);

  // --- 3. Draft: the agents write their halves.
  await fitAll(page);
  await pause(2000);
  for (const slice of [PAY, RECEIPT]) {
    await inColumn(page, slice, async () => {
      await expect(block(page, `checkout/${slice}-flow.md`)).toHaveAttribute('data-side', 'product', SHORT);
      await expect(block(page, `checkout/${slice}-api.md`)).toHaveAttribute('data-side', 'engineering', SHORT);
    });
  }
  await fitAll(page);
  await shot(page, '04-draft');

  // --- 4. Sari asks engineering a question in "Pay by card".
  await inColumn(sari, PAY, () => expect(questionsOf(sari, PAY).getByTestId('ask-question')).toBeVisible(SHORT));
  await questionsOf(sari, PAY).getByTestId('ask-question').click();
  const ask = sari.getByTestId('ask-dialog');
  await ask.getByLabel('engineering').check();
  await ask.locator('textarea[name="ask"]').pressSequentially(ASK_SALES, { delay: 15 });
  await ask.getByTestId('dialog-save').click();
  await inColumn(sari, PAY, () => expect(question(sari, ASK_SALES)).toContainText('Sari (sales) → engineering', SHORT));
  await expect(question(sari, ASK_SALES).getByTestId('cannot-answer')).toBeVisible();
  await closeUp(sari, 'questions', [PAY]);
  await shot(sari, '05-sales-question');
  await pause();

  // Raizal puts Budi's name on it: homework.
  await inColumn(page, PAY, () => expect(question(page, ASK_SALES)).toBeVisible(SHORT));
  await question(page, ASK_SALES).getByTestId('homework-set').click();
  await pause(800);
  await page.getByTestId('choose-dialog').getByTestId('choice').filter({ hasText: 'Budi' }).click();
  await expect(question(page, ASK_SALES).getByTestId('homework')).toHaveText('Homework: Budi');
  await showTop(page, 'checkout');
  await expect(page.getByTestId('bar-homework')).toContainText('Budi 1');
  await expect(budiPage.getByTestId('my-homework')).toHaveText('You have 1 homework question', { timeout: 20_000 });
  await shot(budiPage, '06-homework');
  await pause();

  // Raizal takes the product questions of the engineering agent: one by hand, one with his words.
  for (const [slice, q, text] of [
    [PAY, ASK_PAY, 'The card form shows "Try again". The order stays open for 10 minutes.'],
    [RECEIPT, ASK_RECEIPT, BY_HAND],
  ] as const) {
    await inColumn(page, slice, () => expect(question(page, q)).toBeVisible(SHORT));
    if ((await question(page, q).getAttribute('data-state')) === 'open') {
      await question(page, q).getByTestId('answer-text').fill(text);
      await question(page, q).getByTestId('answer-send').click();
    }
    await expect(question(page, q)).toHaveAttribute('data-state', 'answered');
  }

  // Budi does his homework.
  await inColumn(budiPage, PAY, () => expect(question(budiPage, ASK_SALES).getByTestId('homework')).toHaveText('Homework: Budi', SHORT));
  await question(budiPage, ASK_SALES).getByTestId('answer-text').pressSequentially(ANSWER_SALES, { delay: 15 });
  await question(budiPage, ASK_SALES).getByTestId('answer-send').click();
  await expect(question(budiPage, ASK_SALES)).toHaveAttribute('data-state', 'answered');
  await expect(budiPage.getByTestId('my-homework')).toHaveCount(0);
  await closeUp(budiPage, 'questions', [PAY]);
  await shot(budiPage, '07-answered');
  await inColumn(sari, PAY, () => expect(question(sari, ASK_SALES)).toHaveAttribute('data-state', 'answered', SHORT));
  await expect(question(sari, ASK_SALES).getByTestId('homework')).toHaveCount(0);
  await pause(2000);

  // --- 5. Agree per slice: Raizal gives the product ✓, Budi the engineering ✓. Sales gives none.
  await expect(sliceHead(sari, PAY).getByTestId('agree-product')).toBeDisabled();
  for (const slice of [PAY, RECEIPT]) {
    await inColumn(page, slice, () => expect(sliceHead(page, slice)).toHaveAttribute('data-status', 'ready to agree', SHORT));
    await sliceHead(page, slice).getByTestId('agree-product').click();
    await expect(sliceHead(page, slice).getByTestId('agree-product')).toHaveAttribute('aria-pressed', 'true');
  }
  for (const slice of [PAY, RECEIPT]) {
    await showColumn(budiPage, 'checkout', slice, true);
    await expect(sliceHead(budiPage, slice).getByTestId('agree-product')).toContainText('Raizal', { timeout: 20_000 });
    await budiPage.waitForTimeout(600);
    await sliceHead(budiPage, slice).getByTestId('agree-engineering').click();
    await expect(sliceHead(budiPage, slice)).toHaveAttribute('data-status', 'agreed', { timeout: 20_000 });
  }
  await closeUp(budiPage, 'slice-head', [PAY, RECEIPT]);
  await shot(budiPage, '08-agreed');

  // --- 6. Copy as tickets, then everyone votes "Was that fun?" with one tap.
  await showTop(page, 'checkout');
  await page.getByTestId('copy-tickets').click();
  await expect(page.getByTestId('toast')).toHaveText('Tickets copied');
  const copied = await page.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? '');
  expect(copied).toContain(ANSWER_SALES);
  for (const [p, score] of [[page, 4], [budiPage, 5], [sari, 5]] as const) {
    await showTop(p, 'checkout');
    await expect(p.getByTestId('fun-vote')).toHaveAttribute('data-highlight', 'true', { timeout: 20_000 });
    await p.waitForTimeout(700);
    await p.getByTestId(`fun-${score}`).click();
  }
  for (const p of [page, budiPage, sari]) {
    await expect(p.getByTestId('fun-result')).toHaveText('Round 1: 3 votes · average 4.7', { timeout: 20_000 });
    await expect(p.getByTestId('fun-boring')).toHaveCount(0);
  }
  await shot(page, '09-fun-vote');
  await pause(2500);

  // --- The record: board.json has the voice, the ended homework and the votes.
  await expect
    .poll(() => {
      const e = exportOf(host.folder);
      const fid = frameOf(e);
      return e && { voice: e.brief[fid]?.customer_voice?.by, homework: e.questions.find((q) => q.ask === ASK_SALES)?.homework ?? null, votes: e.fun[fid]?.rounds[0]?.votes.map((v) => `${v.name}:${v.side}:${v.score}`).sort() };
    }, { timeout: 20_000 })
    .toEqual({ voice: 'Sari', homework: null, votes: ['Budi:engineering:5', 'Raizal:product:4', 'Sari:sales:5'] });

  // --- The agents saw the customer voice through `wait`: as its own event, or on "brief ready".
  const sawVoice = (a: ProductAgent | EngineeringAgent) =>
    a.got('CUSTOMER VOICE').length > 0 || a.got('BRIEF READY').some((e) => e.lines.some((l) => l.startsWith('Customer voice (from sales):')));
  await expect.poll(() => sawVoice(product) && sawVoice(engineering), { timeout: 30_000 }).toBe(true);
  expect([...product.errors, ...engineering.errors], 'no agent errors').toEqual([]);
  expect(errors, 'no errors in the pages').toEqual([]);
});
