import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { NO_VOICE, SALES_NO_AGENT, SALES_NO_AGREE, SALES_NO_BRIEF, SALES_NO_READY, BORING_TEXT } from '@agent-board/model';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { block, question, questionsOf, showColumn, showTop, sliceHead } from './canvas';
import { HostCli, JoinCli, startApp, type Proc } from './peers';

/**
 * Team roles (design 16.9): Raizal's CLI (engineering, the host), Mei's CLI (product, joined with a
 * personal invite) and Sari in a browser (sales, with a sales invite). Sales writes the customer
 * voice and asks questions, and gives no ✓. A person puts a name on an open question (homework).
 * After a slice is agreed, each person votes "Was that fun?".
 * Run from apps/web: `../../node_modules/.bin/playwright test -c e2e/playwright.config.ts team-roles`.
 */

test.use({ launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const PAY = 'pay-by-card';
const VOICE = 'Shops lose buyers at the card form. They want one step.';
const ASK = 'Can a shop refund a card payment in one tap?';
const FORM = `---\nslice: ${PAY}\n---\n# Card form\n\nCard number, expiry, CVC.\n`;
const API = `---\nslice: ${PAY}\n---\n# Pay API\n\nPOST /intents\n`;

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
let mei: JoinCli;
let raizal: Page;
let meiPage: Page;
let sari: Page;
const contexts: BrowserContext[] = [];
const errors: string[] = [];

async function newPage(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(ctx);
  await ctx.addInitScript((url) => localStorage.setItem('agent-board:relays', url), relay.url);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  return page;
}

interface Exp {
  frames: { id: string; name: string }[];
  brief: Record<string, { customer_voice: { text: string; by: string } | null }>;
  questions: { id: string; ask: string; from: { name?: string; side: string }; homework: { name: string; by: string } | null; state: string }[];
  session: Record<string, { open_from_sales: number; homework: { name: string; count: number }[] }>;
  fun: Record<string, { current_round: number; rounds: { round: number; count: number; average: number | null; boring: boolean; votes: { name: string; side: string; score: number }[] }[] }>;
  people: { name: string; side: string }[];
}
const exportOf = (folder: string): Exp | undefined => {
  try {
    return JSON.parse(readFileSync(join(folder, '.agent-board', 'board.json'), 'utf8')) as Exp;
  } catch {
    return undefined;
  }
};
const frameOf = (e: Exp | undefined) => e?.frames.find((f) => f.name === 'checkout')?.id ?? '';
const all = () => [raizal, meiPage, sari];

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
  sari = await newPage(browser, 'Sari');
  await raizal.goto(host.url);
  await meiPage.goto(mei.url);
  await sari.goto(host.inviteFor('Sari', 'sales'));
  await expect(sari.getByTestId('toast')).toHaveText("You're in. Raizal invited you.", { timeout: 30_000 });
});

test.afterAll(async () => {
  for (const c of contexts) await c.close();
  await mei?.stop();
  await host?.stop();
  await app?.stop();
  await relay?.close();
  expect(errors, 'no errors in the pages').toEqual([]);
});

test('sales writes the customer voice and asks a question; sales gives no ✓, does not answer, has no agent', async () => {
  await expect.poll(() => exportOf(host.folder)?.people.find((p) => p.name === 'Sari')?.side, { timeout: 20_000 }).toBe('sales');

  // Sales may not write the brief or mark it ready; the tooltip says why. Sales has no agent.
  await showTop(sari, 'checkout');
  await expect(sari.getByTestId('edit-brief')).toBeDisabled();
  await expect(sari.getByTestId('edit-brief')).toHaveAttribute('title', SALES_NO_BRIEF);
  await expect(sari.getByTestId('brief-mark-ready')).toHaveAttribute('title', SALES_NO_READY);
  await expect(sari.getByTestId('connect-agent-button')).toBeDisabled();
  await expect(sari.getByTestId('connect-agent-button')).toHaveAttribute('title', SALES_NO_AGENT);

  // Sari writes the customer voice. Everyone sees it; it is in board.json.
  await sari.getByTestId('edit-voice').click();
  const dialog = sari.getByTestId('voice-dialog');
  await dialog.locator('textarea').fill(VOICE);
  await dialog.getByRole('button', { name: 'Save' }).click();
  for (const page of all()) {
    await showTop(page, 'checkout');
    await expect(page.getByTestId('customer-voice-text')).toHaveText(VOICE, { timeout: 20_000 });
  }
  await expect.poll(() => { const e = exportOf(mei.folder); return e?.brief[frameOf(e)]?.customer_voice; }, { timeout: 20_000 }).toMatchObject({ text: VOICE, by: 'Sari' });
  // Engineering does not write the customer voice; product may.
  await expect(raizal.getByTestId('edit-voice')).toBeDisabled();
  await expect(raizal.getByTestId('edit-voice')).toHaveAttribute('title', NO_VOICE);
  await expect(meiPage.getByTestId('edit-voice')).toBeEnabled();

  // A slice with both halves.
  await raizal.getByTestId('add-slice').click();
  const sliceDialog = raizal.getByTestId('slice-dialog');
  await sliceDialog.locator('input[name="title"]').fill('Pay by card');
  await sliceDialog.getByTestId('dialog-save').click();
  mei.write('checkout/form.md', FORM);
  host.write('checkout/pay-api.md', API);
  for (const page of all()) {
    await showColumn(page, 'checkout', PAY);
    await expect(block(page, 'checkout/pay-api.md')).toHaveAttribute('data-side', 'engineering', { timeout: 30_000 });
    await expect(block(page, 'checkout/form.md')).toHaveAttribute('data-side', 'product', { timeout: 30_000 });
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'ready to agree', { timeout: 20_000 });
  }

  // Sales gives no ✓: both buttons are off on Sari's page, with the reason.
  for (const side of ['product', 'engineering']) {
    await expect(sliceHead(sari, PAY).getByTestId(`agree-${side}`)).toBeDisabled();
    await expect(sliceHead(sari, PAY).getByTestId(`agree-${side}`)).toHaveAttribute('title', SALES_NO_AGREE);
  }

  // Sari asks engineering a question. It counts in the session bar, as from sales.
  await questionsOf(sari, PAY).getByTestId('ask-question').click();
  const ask = sari.getByTestId('ask-dialog');
  await expect(ask.getByLabel('product')).toBeChecked();
  await ask.getByLabel('engineering').check();
  await ask.locator('textarea[name="ask"]').fill(ASK);
  await ask.getByTestId('dialog-save').click();
  for (const page of all()) {
    await showColumn(page, 'checkout', PAY);
    await expect(question(page, ASK)).toContainText('Sari (sales) → engineering', { timeout: 20_000 });
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'open questions');
    await showTop(page, 'checkout');
    await expect(page.getByTestId('session-text')).toContainText('1 open question (1 for engineering; 1 from sales)');
  }
  // Sales does not answer; the product side does not answer a question for engineering either.
  await showColumn(sari, 'checkout', PAY);
  await expect(question(sari, ASK).getByTestId('cannot-answer')).toHaveText('Sales asks, and does not answer. A person on the engineering side answers.');
  await expect(question(sari, ASK).getByTestId('answer-text')).toHaveCount(0);
  await showColumn(meiPage, 'checkout', PAY);
  await expect(question(meiPage, ASK).getByTestId('cannot-answer')).toHaveText('A person on the engineering side answers.');
  await expect.poll(() => { const e = exportOf(host.folder); return e?.session[frameOf(e)]?.open_from_sales; }, { timeout: 20_000 }).toBe(1);
});

test('homework: a person puts a name of the asked side on an open question; it ends with the answer', async () => {
  // Mei gives the homework. The only engineering person is Raizal.
  await showColumn(meiPage, 'checkout', PAY);
  await question(meiPage, ASK).getByTestId('homework-set').click();
  const choose = meiPage.getByTestId('choose-dialog');
  await expect(choose.getByTestId('choice')).toHaveCount(1);
  await choose.getByTestId('choice').filter({ hasText: 'Raizal' }).click();
  for (const page of all()) {
    await showColumn(page, 'checkout', PAY);
    await expect(question(page, ASK).getByTestId('homework')).toHaveText('Homework: Raizal', { timeout: 20_000 });
    await showTop(page, 'checkout');
    await expect(page.getByTestId('bar-homework')).toHaveText('Homework: Raizal 1');
  }
  await expect(raizal.getByTestId('my-homework')).toHaveText('You have 1 homework question');
  await expect(meiPage.getByTestId('my-homework')).toHaveCount(0);
  await expect.poll(() => exportOf(host.folder)?.questions.find((q) => q.ask === ASK)?.homework, { timeout: 20_000 }).toMatchObject({ name: 'Raizal', by: 'Mei' });

  // Sari removes the name, then puts it back.
  await showColumn(sari, 'checkout', PAY);
  await question(sari, ASK).getByTestId('homework-set').click();
  await sari.getByTestId('choose-dialog').getByTestId('choice').filter({ hasText: 'Remove Raizal' }).click();
  await showColumn(raizal, 'checkout', PAY);
  await expect(question(raizal, ASK).getByTestId('homework')).toHaveCount(0, { timeout: 20_000 });
  await expect(raizal.getByTestId('my-homework')).toHaveCount(0);
  await question(sari, ASK).getByTestId('homework-set').click();
  await sari.getByTestId('choose-dialog').getByTestId('choice').filter({ hasText: 'Raizal' }).click();
  await expect(question(raizal, ASK).getByTestId('homework')).toHaveText('Homework: Raizal', { timeout: 20_000 });

  // Raizal answers: the homework ends on every page and in board.json.
  await question(raizal, ASK).getByTestId('answer-text').fill('Yes. One tap on the order, for the full amount.');
  await question(raizal, ASK).getByTestId('answer-send').click();
  for (const page of all()) {
    await showColumn(page, 'checkout', PAY);
    await expect(question(page, ASK)).toHaveAttribute('data-state', 'answered', { timeout: 20_000 });
    await expect(question(page, ASK).getByTestId('homework')).toHaveCount(0);
    await expect(page.getByTestId('my-homework')).toHaveCount(0);
    await showTop(page, 'checkout');
    await expect(page.getByTestId('bar-homework')).toHaveCount(0);
  }
  await expect.poll(() => exportOf(host.folder)?.questions.find((q) => q.ask === ASK)?.homework, { timeout: 20_000 }).toBeNull();
  // Sales may ask a follow-up on its own question.
  await showColumn(sari, 'checkout', PAY);
  await expect(question(sari, ASK).getByTestId('follow-up')).toBeVisible();
});

test('fun vote: after the agreement each person votes once with one tap; the average, the boring line, a new round', async () => {
  // Before an agreement the vote is there, but it does not ask for attention.
  await showTop(meiPage, 'checkout');
  await expect(meiPage.getByTestId('fun-vote')).toHaveAttribute('data-highlight', 'false');

  // One ✓ of each side agrees the slice. Sales gives none.
  await showColumn(raizal, 'checkout', PAY);
  await sliceHead(raizal, PAY).getByTestId('agree-engineering').click();
  await showColumn(meiPage, 'checkout', PAY);
  await expect(sliceHead(meiPage, PAY).getByTestId('agree-engineering')).toContainText('Raizal', { timeout: 20_000 });
  await sliceHead(meiPage, PAY).getByTestId('agree-product').click();
  for (const page of all()) {
    await showColumn(page, 'checkout', PAY);
    await expect(sliceHead(page, PAY)).toHaveAttribute('data-status', 'agreed', { timeout: 20_000 });
    await showTop(page, 'checkout');
    await expect(page.getByTestId('fun-vote')).toHaveAttribute('data-highlight', 'true');
  }

  // One tap each. 2, 3 and 4: the average is 3, so a step was boring.
  await meiPage.getByTestId('fun-2').click();
  await raizal.getByTestId('fun-3').click();
  await sari.getByTestId('fun-4').click();
  for (const page of all()) {
    await expect(page.getByTestId('fun-result')).toHaveText('Round 1: 3 votes · average 3', { timeout: 20_000 });
    await expect(page.getByTestId('fun-boring')).toHaveText(BORING_TEXT);
    await expect(page.getByTestId('fun-vote')).toHaveAttribute('data-highlight', 'false');
  }
  await expect(sari.getByTestId('fun-4')).toHaveAttribute('aria-pressed', 'true');

  // Mei changes her vote: still one vote for her.
  await meiPage.getByTestId('fun-5').click();
  for (const page of all()) {
    await expect(page.getByTestId('fun-result')).toHaveText('Round 1: 3 votes · average 4', { timeout: 20_000 });
    await expect(page.getByTestId('fun-boring')).toHaveCount(0);
  }

  // A new round for the next session. The old round stays on the board and in board.json.
  await raizal.getByTestId('fun-new-round').click();
  for (const page of all()) {
    await expect(page.getByTestId('fun-result')).toHaveText('Round 2: no votes yet', { timeout: 20_000 });
    await expect(page.getByTestId('fun-old')).toContainText('Old rounds (1)');
    await expect(page.getByTestId('fun-new-round')).toBeDisabled();
  }
  await expect
    .poll(() => {
      const e = exportOf(mei.folder);
      const fun = e?.fun[frameOf(e)];
      return fun && { current: fun.current_round, rounds: fun.rounds.map((r) => [r.round, r.count, r.average, r.boring]), sides: fun.rounds[0]?.votes.map((v) => `${v.name}:${v.side}:${v.score}`).sort() };
    }, { timeout: 20_000 })
    .toEqual({
      current: 2,
      rounds: [
        [1, 3, 4, false],
        [2, 0, null, false],
      ],
      sides: ['Mei:product:5', 'Raizal:engineering:3', 'Sari:sales:4'],
    });
});
