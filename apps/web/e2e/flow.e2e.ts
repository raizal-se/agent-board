import { expect, test, type Page } from '@playwright/test';
import { block, exported, fitAll, frameEl, guardPage, openBoard, placeOfPath, question, questionsOf, scene, screenBox, shot, showColumn, showIds, showTop, sliceHead, toScreen, UNSORTED } from './canvas';
import { startCli, type RunningCli } from './cli';

/**
 * The planning flow on one board (design 16): the brief, the slices from `slices.md`, the cards in
 * their slice columns, the questions of the agents, and the slice tools. The CLI is solo and on the
 * product side. Agreement needs both sides: flow-agree.e2e.ts has it.
 */

test.use({ video: 'on' });


const FLOW = '# Checkout flow\n\nCard form, then pay.\n';
const BRIEF_MD = '# Brief: Pay by card\n\n## Problem\nShoppers cannot pay by card.\n\n## Goal\nA shopper pays by card in two steps.\n\n## Limits\nVisa and Mastercard only.\n';
const SLICES_1 = '## Card form\n- id: card-form\n- goal: The shopper types the card.\n\n## Pay\n- id: pay\n- goal: The card pays.\n';
const SLICES_2 = '## Card form\n- id: card-form\n- goal: The shopper types the card and the expiry.\n\n## Pay\n- id: pay\n- goal: The card pays.\n\n## Refund\n- id: refund\n- goal: The shopper gets the money back.\n';
const FORM = '---\nslice: card-form\n---\n# Card form\n\nCard number, expiry, CVC.\n';
const LATER = '---\nslice: gift-cards\n---\n# Gift cards\n\nLater.\n';
const ASKS = ['Which cards do we take?', 'How long does a payment intent stay open?', 'Do we keep the card for next time?', 'Who sends the receipt?'];
const PAY = `---\nslice: pay\nquestions:\n${ASKS.map((q) => `  - to: product\n    ask: ${q}\n`).join('')}---\n# Pay\n\nPOST /intents\n`;

let cli: RunningCli | undefined;
guardPage(() => cli);

const brief = (page: Page) => page.getByTestId('brief');
const bar = (page: Page) => page.getByTestId('session-bar');

async function frameId(page: Page): Promise<string> {
  let id = '';
  await expect.poll(async () => (id = frameEl(await scene(page), 'checkout')?.id ?? '')).not.toBe('');
  return id;
}

/** Where the block of a file is: its column and its half. */
const placeOn = async (page: Page, path: string) => placeOfPath(await scene(page), path);

test('the main flow: brief, slices proposal, cards in columns, questions, slice tools; it survives a reload and a CLI restart', async ({ page }) => {
  test.setTimeout(180_000);
  cli = await startCli({ 'checkout/flow.md': FLOW });
  await openBoard(page, cli, 'checkout/flow.md');
  const f = await frameId(page);

  // 1. The brief. The bar says what to do first; Mark ready needs a brief.
  await showTop(page, 'checkout');
  await expect(bar(page).getByTestId('bar-hint')).toHaveText('Write the brief, then mark it ready');
  await expect(bar(page)).toHaveAttribute('data-phase', 'brief');
  await expect(brief(page).getByTestId('brief-mark-ready')).toBeDisabled();
  await brief(page).getByTestId('edit-brief').click();
  const bd = page.getByTestId('brief-dialog');
  await bd.locator('textarea[name="problem"]').fill('Shoppers leave at checkout.');
  await bd.locator('textarea[name="goal"]').fill('A shopper pays by card.');
  await bd.locator('textarea[name="limits"]').fill('No wallets yet.');
  await bd.getByTestId('dialog-save').click();
  await expect(bd).toHaveCount(0);
  await expect(brief(page).getByTestId('brief-problem')).toHaveText('Shoppers leave at checkout.');
  await expect(brief(page).getByTestId('brief-goal')).toHaveText('A shopper pays by card.');
  await brief(page).getByTestId('brief-mark-ready').click();
  await expect(brief(page)).toHaveAttribute('data-ready', 'true');
  await expect(brief(page).getByTestId('brief-ready-by')).toHaveText('Ready · e2e');
  await expect(bar(page).getByTestId('bar-hint')).toHaveCount(0);
  // Undo ready.
  await brief(page).getByTestId('brief-undo').click();
  await expect(brief(page)).toHaveAttribute('data-ready', 'false');
  await expect(bar(page).getByTestId('bar-hint')).toBeVisible();

  // An agent's brief.md: "Use this" takes it.
  cli.write('checkout/brief.md', BRIEF_MD);
  await expect(brief(page).getByTestId('brief-proposal')).toContainText('checkout/brief.md', { timeout: 15_000 });
  await brief(page).getByTestId('use-brief').click();
  await expect(brief(page).getByTestId('brief-proposal')).toHaveCount(0);
  await expect(brief(page).getByTestId('brief-title')).toHaveText('Pay by card');
  await expect(brief(page).getByTestId('brief-goal')).toHaveText('A shopper pays by card in two steps.');
  await expect(brief(page).getByTestId('brief-limits')).toHaveText('Visa and Mastercard only.');
  await brief(page).getByTestId('brief-mark-ready').click();
  await expect(brief(page)).toHaveAttribute('data-ready', 'true');
  await expect.poll(() => exported(cli!)?.brief?.[f]?.ready?.by, { timeout: 15_000 }).toBe('e2e');
  await shot(page, 'brief.png');

  // 2. The slices. The first slices.md is a proposal; "Use this" makes the columns.
  cli.write('checkout/slices.md', SLICES_1);
  await showIds(page, [`${f}~proposal`]);
  const proposal = page.getByTestId('slice-proposal');
  await expect(proposal).toHaveAttribute('data-first', 'true');
  await expect(proposal.getByTestId('proposal-entry')).toHaveText(['Card form · The shopper types the card.', 'Pay · The card pays.']);
  await proposal.getByTestId('use-slices').click();
  await expect(proposal).toHaveCount(0);
  await showColumn(page, 'checkout', 'card-form', true);
  await expect(sliceHead(page, 'card-form')).toHaveAttribute('data-index', '0');
  await expect(sliceHead(page, 'card-form').getByTestId('slice-goal')).toHaveText('The shopper types the card.');

  // A later slices.md: "new proposal: review changes", with the diff. Dismiss, then Use.
  cli.write('checkout/slices.md', SLICES_2);
  await showIds(page, [`${f}~proposal`]);
  await expect(proposal).toHaveAttribute('data-first', 'false');
  await expect(proposal).toContainText('new proposal: review changes');
  await expect(proposal.getByTestId('diff-added')).toHaveText('+ Refund');
  await expect(proposal.getByTestId('diff-changed')).toContainText('Card form');
  await proposal.getByTestId('dismiss-slices').click();
  await expect(proposal).toHaveCount(0);
  cli.write('checkout/slices.md', `${SLICES_2}\n`);
  await showIds(page, [`${f}~proposal`]);
  await expect(proposal.getByTestId('diff-added')).toHaveText('+ Refund');
  await proposal.getByTestId('use-slices').click();
  await expect(proposal).toHaveCount(0);
  await showColumn(page, 'checkout', 'refund');
  await expect(sliceHead(page, 'refund')).toHaveAttribute('data-index', '2');
  await expect.poll(() => exported(cli!)?.slices.map((s) => s.id)).toEqual(['card-form', 'pay', 'refund']);
  await showColumn(page, 'checkout', 'card-form');
  await expect(sliceHead(page, 'card-form').getByTestId('slice-goal')).toHaveText('The shopper types the card and the expiry.');

  // 3. A file goes to the column of its slice; an unknown slice and no slice go to Unsorted.
  cli.write('checkout/form.md', FORM);
  cli.write('checkout/later.md', LATER);
  await expect.poll(() => placeOn(page, 'checkout/form.md'), { timeout: 15_000 }).toEqual({ column: 'card-form', side: 'product' });
  await expect.poll(() => placeOn(page, 'checkout/later.md'), { timeout: 15_000 }).toEqual({ column: UNSORTED, side: 'product' });
  expect(await placeOn(page, 'checkout/flow.md')).toEqual({ column: UNSORTED, side: 'product' });
  await showColumn(page, 'checkout', 'card-form');
  await expect(block(page, 'checkout/form.md')).toHaveAttribute('data-column', 'card-form');
  await showColumn(page, 'checkout', UNSORTED);
  await expect(block(page, 'checkout/later.md')).toHaveAttribute('data-column', UNSORTED);

  // 4. Questions. The agent asks 4: 3 show, 1 is queued.
  cli.write('checkout/pay.md', PAY);
  await showColumn(page, 'checkout', 'pay');
  const qs = questionsOf(page, 'pay');
  await expect(qs.getByTestId('question')).toHaveCount(3, { timeout: 15_000 });
  await expect(qs.getByTestId('queued')).toHaveText("1 more queued · e2e's agent");
  await expect(question(page, ASKS[0]!)).toContainText("e2e's agent (product) → product");
  await expect(sliceHead(page, 'pay').getByTestId('slice-status')).toContainText('open question');
  // A person answers the first: the queued one shows.
  await question(page, ASKS[0]!).getByTestId('answer-text').fill('Visa and Mastercard.');
  await question(page, ASKS[0]!).getByTestId('answer-send').click();
  await expect(question(page, ASKS[0]!)).toHaveAttribute('data-state', 'answered');
  await expect(question(page, ASKS[0]!).getByTestId('question-answer')).toContainText('e2e (product): Visa and Mastercard.');
  await expect(qs.getByTestId('queued')).toHaveCount(0);
  await expect(question(page, ASKS[3]!)).toHaveAttribute('data-state', 'open');

  // The agent suggests an answer in another file; the person accepts it.
  const qid = (await question(page, ASKS[1]!).getAttribute('data-question'))!;
  cli.write('checkout/pay-notes.md', `---\nslice: pay\nanswers:\n  - question: ${qid}\n    text: Ten minutes.\n---\n# Pay notes\n`);
  const sug = question(page, ASKS[1]!).getByTestId('suggestion');
  await expect(sug).toContainText("Suggested by e2e's agent (product)", { timeout: 15_000 });
  await expect(sug).toContainText('Ten minutes.');
  await sug.getByTestId('accept-suggestion').click();
  await expect(question(page, ASKS[1]!)).toHaveAttribute('data-state', 'answered');
  await expect(question(page, ASKS[1]!).getByTestId('question-answer')).toContainText("e2e accepted e2e's agent (product): Ten minutes.");

  // Edit on a suggestion puts its text in the Answer box.
  const qid3 = (await question(page, ASKS[2]!).getAttribute('data-question'))!;
  cli.write('checkout/pay-notes.md', `---\nslice: pay\nanswers:\n  - question: ${qid}\n    text: Ten minutes.\n  - question: ${qid3}\n    text: No, not now.\n---\n# Pay notes\n`);
  await question(page, ASKS[2]!).getByTestId('edit-suggestion').click({ timeout: 15_000 });
  await expect(question(page, ASKS[2]!).getByTestId('answer-text')).toHaveValue('No, not now.');
  await question(page, ASKS[2]!).getByTestId('answer-text').fill('No, not in this slice.');
  await question(page, ASKS[2]!).getByTestId('answer-send').click();
  await expect(question(page, ASKS[2]!).getByTestId('question-answer')).toContainText('No, not in this slice.');

  // A follow-up opens an answered question again.
  await question(page, ASKS[0]!).getByTestId('follow-up').click();
  const td = page.getByTestId('text-dialog');
  await td.locator('textarea').fill('And Amex?');
  await td.getByRole('button', { name: 'Send' }).click();
  await expect(question(page, ASKS[0]!)).toHaveAttribute('data-state', 'open');
  await expect(question(page, ASKS[0]!)).toContainText('Follow-up by e2e: And Amex?');

  // A person asks a question in the page.
  await qs.getByTestId('ask-question').click();
  const ad = page.getByTestId('ask-dialog');
  await ad.locator('input[name="to"][value="engineering"]').check();
  await ad.locator('textarea[name="ask"]').fill('What if 3DS times out?');
  await ad.getByTestId('dialog-save').click();
  await expect(question(page, 'What if 3DS times out?')).toContainText('e2e (product) → engineering');
  await expect.poll(() => exported(cli!)?.questions.find((q) => q.ask === 'What if 3DS times out?')?.state).toBe('open');
  await fitAll(page);
  await showColumn(page, 'checkout', 'pay', true);
  await shot(page, 'slices-questions.png');

  // 5. Slice tools: reorder with the arrows, rename and goal, merge.
  await sliceHead(page, 'pay').getByTestId('slice-left').click();
  await expect(sliceHead(page, 'pay')).toHaveAttribute('data-index', '0');
  await expect.poll(() => exported(cli!)?.slices.map((s) => s.id)).toEqual(['pay', 'card-form', 'refund']);
  await showColumn(page, 'checkout', 'pay');
  await sliceHead(page, 'pay').getByTestId('slice-right').click();
  await expect(sliceHead(page, 'pay')).toHaveAttribute('data-index', '1');
  await showColumn(page, 'checkout', 'refund');
  await sliceHead(page, 'refund').getByTestId('slice-edit').click();
  const sd = page.getByTestId('slice-dialog');
  await sd.locator('input[name="title"]').fill('Refunds');
  await sd.locator('textarea[name="goal"]').fill('The money goes back in 5 days.');
  await sd.getByTestId('dialog-save').click();
  await expect(sliceHead(page, 'refund').getByTestId('slice-title')).toContainText('Refunds');
  await expect(sliceHead(page, 'refund').getByTestId('slice-goal')).toHaveText('The money goes back in 5 days.');
  await showTop(page, 'checkout');
  await bar(page).getByTestId('add-slice').click();
  await sd.locator('input[name="title"]').fill('Receipt');
  await sd.getByTestId('dialog-save').click();
  await showColumn(page, 'checkout', 'receipt');
  await sliceHead(page, 'receipt').getByTestId('slice-merge').click();
  const cd = page.getByTestId('choose-dialog');
  await cd.getByTestId('choice').filter({ hasText: 'Refunds' }).click();
  await expect(cd).toHaveCount(0);
  await expect.poll(() => exported(cli!)?.slices.map((s) => s.id)).toEqual(['card-form', 'pay', 'refund']);

  // 6. Delete asks first; its cards move to Unsorted.
  await showColumn(page, 'checkout', 'card-form');
  await sliceHead(page, 'card-form').getByTestId('slice-delete').click();
  const confirm = page.getByTestId('confirm-dialog');
  await expect(confirm.getByTestId('confirm-text')).toHaveText("Delete slice 'Card form'? Its 1 card moves to Unsorted.");
  await confirm.getByTestId('dialog-save').click();
  await expect(sliceHead(page, 'card-form')).toHaveCount(0);
  await expect.poll(() => placeOn(page, 'checkout/form.md')).toEqual({ column: UNSORTED, side: 'product' });
  await expect.poll(() => exported(cli!)?.unsorted?.[f]?.product.map((x) => x.path).sort()).toEqual(['checkout/flow.md', 'checkout/form.md', 'checkout/later.md']);

  // 7. The board survives a reload and a CLI restart.
  const check = async () => {
    await expect.poll(() => placeOn(page, 'checkout/pay.md'), { timeout: 15_000 }).toEqual({ column: 'pay', side: 'product' });
    expect(await placeOn(page, 'checkout/form.md')).toEqual({ column: UNSORTED, side: 'product' });
    await showColumn(page, 'checkout', 'pay', true);
    await expect(brief(page)).toHaveAttribute('data-ready', 'true');
    await expect(brief(page).getByTestId('brief-title')).toHaveText('Pay by card');
    await expect(sliceHead(page, 'pay')).toHaveAttribute('data-index', '0');
    await expect(question(page, ASKS[1]!)).toHaveAttribute('data-state', 'answered');
    await expect(question(page, ASKS[0]!)).toHaveAttribute('data-state', 'open');
    await expect(question(page, 'What if 3DS times out?')).toBeVisible();
    await showColumn(page, 'checkout', 'refund');
    await expect(sliceHead(page, 'refund').getByTestId('slice-title')).toContainText('Refunds');
  };
  await page.reload();
  await openBoard(page, cli, 'checkout/flow.md');
  await check();
  const folder = cli.folder;
  await cli.stop();
  cli = await startCli({}, folder);
  await openBoard(page, cli, 'checkout/flow.md');
  await check();
  await expect.poll(() => exported(cli!)?.slices.map((s) => s.id)).toEqual(['pay', 'refund']);
});

test('a card moves only inside its column: a drag to another column puts it back', async ({ page }) => {
  cli = await startCli({ 'checkout/flow.md': FLOW, 'checkout/slices.md': SLICES_1, 'checkout/form.md': FORM });
  await openBoard(page, cli, 'checkout/form.md');
  const f = await frameId(page);
  await showIds(page, [`${f}~proposal`]);
  await page.getByTestId('slice-proposal').getByTestId('use-slices').click();
  await expect.poll(() => placeOn(page, 'checkout/form.md'), { timeout: 15_000 }).toEqual({ column: 'card-form', side: 'product' });
  await fitAll(page);
  const els = await scene(page);
  const card = els.find((e) => e.ab?.ab === 'file' && e.ab.path === 'checkout/form.md')!;
  const pay = els.find((e) => e.id === `${f}~col:pay`)!;
  const from = await screenBox(page, card.id);
  const to = await toScreen(page, { x: pay.x + pay.width / 2, y: pay.y + pay.height / 2 });
  await page.mouse.move(from.x + from.width / 2, from.y + from.height * 0.65);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => placeOn(page, 'checkout/form.md')).toEqual({ column: 'card-form', side: 'product' });
  await page.reload();
  await openBoard(page, cli, 'checkout/form.md');
  expect(await placeOn(page, 'checkout/form.md')).toEqual({ column: 'card-form', side: 'product' });
});
