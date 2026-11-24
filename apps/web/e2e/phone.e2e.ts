import { devices, expect, test, type Page } from '@playwright/test';
import { block, firstFrame, frameEl, guardPage, idOf, openBoard, pressPoint, question, questionsOf, scene, screenBox, shot, sliceHead, toScreen, view } from './canvas';
import { startCli, type RunningCli } from './cli';

/** The board on a phone: the first view, a tap on a block, its full view, pinch zoom and two-finger pan. */
test.use({ ...devices['Pixel 7'] });

const FILES: Record<string, string> = {
  'checkout/flow.md': '# Checkout flow\n\nCard form, then the payment API.\n',
  'checkout/api.md': '# Payment API\n\nPOST /pay\n',
  'ui/notes.md': '# UI notes\n',
  'readme.md': '# Payments board\n',
};

let cli: RunningCli | undefined;
guardPage(() => cli);
test.beforeEach(async () => {
  cli = await startCli(FILES);
});

/**
 * Open the board as a phone user does (no fit), and return the first card of the first feature
 * board: the leftmost frame's Product card nearest the top left. Its block must show.
 */
async function openFirst(page: Page): Promise<string> {
  await openBoard(page, cli!, 'checkout/flow.md', { fit: false });
  const els = await scene(page);
  const frame = firstFrame(els)!;
  const card = els
    .filter((e) => e.ab?.ab === 'file' && e.frameId === frame.id)
    .sort((a, b) => a.y - b.y || a.x - b.x)[0]!;
  const path = card.ab!.path as string;
  await expect(block(page, path), 'a card of the first feature board shows in the first view').toBeVisible();
  return path;
}

/** The heading of a fixture file: what its full view shows. */
const heading = (path: string) => FILES[path]!.split('\n')[0]!.replace(/^# /, '');

/** Two fingers, from `from` to `to` (screen points), through Chrome's touch input. */
async function twoFingers(page: Page, from: [{ x: number; y: number }, { x: number; y: number }], to: [{ x: number; y: number }, { x: number; y: number }]): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const pts = (t: number) => from.map((p, i) => ({ x: p.x + (to[i]!.x - p.x) * t, y: p.y + (to[i]!.y - p.y) * t, id: i }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(0) });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(i / 10) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('the first view opens on the first feature board, one card across, readable, just under the bars; Fit all shows the rest', async ({ page }) => {
  const first = await openFirst(page);
  const { width, height } = page.viewportSize()!;
  const v = await view(page);
  // One column fills the width: the text is readable.
  expect(v.zoom).toBeGreaterThan(0.6);
  const els = await scene(page);
  const frame = firstFrame(els)!;
  const bar = els.find((e) => e.id === `${frame.id}~bar`)!;
  // The session bar starts at the left edge, not cut off, and just under the bars. On a phone the
  // header and the phone strip (frame, phase, slice picker) are over the board, so "just under"
  // is the strip's bottom edge, not a fixed part of the screen.
  const tl = await toScreen(page, { x: bar.x, y: bar.y });
  expect(tl.x).toBeGreaterThanOrEqual(0);
  expect(tl.x).toBeLessThan(24);
  const strip = (await page.getByTestId('phone-strip').boundingBox())!;
  expect(tl.y).toBeGreaterThanOrEqual(strip.y + strip.height);
  expect(tl.y).toBeLessThan(strip.y + strip.height + 48);
  expect(tl.y).toBeLessThan(height / 2);
  // The first card is on screen, whole across.
  const card = (await block(page, first).boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width).toBeLessThanOrEqual(width);
  expect(card.width).toBeGreaterThan(width * 0.7);

  // Fit all: the whole board, from the top, across the width.
  await page.getByRole('button', { name: 'Fit all' }).tap();
  await expect.poll(async () => (await view(page)).zoom).toBeLessThan(v.zoom / 2);
  const all = await scene(page);
  const left = await toScreen(page, { x: Math.min(...all.map((e) => e.x)), y: Math.min(...all.map((e) => e.y)) });
  const right = await toScreen(page, { x: Math.max(...all.map((e) => e.x + e.width)), y: 0 });
  expect(left.x).toBeGreaterThanOrEqual(0);
  expect(right.x).toBeLessThanOrEqual(width);
});

test('tap a block to select it; its open button shows the full view, and so does the Open in the bar', async ({ page }) => {
  const first = await openFirst(page);
  const p = await pressPoint(page, await idOf(page, first));
  await page.touchscreen.tap(p.x, p.y);
  const bar = page.getByTestId('selection-bar');
  await expect(bar, 'the tap selects the block').toContainText(first);
  // On a phone the bar sits at the bottom, clear of the blocks' own buttons at their top.
  const barBox = (await bar.boundingBox())!;
  expect(barBox.y, 'the selection bar is in the lower half of the screen').toBeGreaterThan(page.viewportSize()!.height / 2);
  const open = block(page, first).getByRole('button', { name: `open ${first}` });
  await expect(open, "the block's open button is on screen").toBeInViewport();
  // Bounded: if something covers the button (a bar), the error names it instead of the test timing out.
  await open.tap({ timeout: 10_000 });
  await expect(page.getByTestId('fullview'), 'the open button shows the full view').toBeVisible();
  await expect(page.getByTestId('fullview')).toContainText(heading(first));

  await page.getByTestId('fullview').getByRole('button', { name: 'Close' }).tap({ timeout: 10_000 });
  await expect(page.getByTestId('fullview'), 'Close shuts the full view').toHaveCount(0);
  await expect(bar, 'the block is still selected').toContainText(first);
  await bar.getByRole('button', { name: 'Open', exact: true }).tap({ timeout: 10_000 });
  await expect(page.getByTestId('fullview'), "the bar's Open shows the full view").toContainText(heading(first));
});

test('pinch zooms in, two fingers pan', async ({ page }) => {
  await openFirst(page);
  const { width, height } = page.viewportSize()!;
  const cy = height * 0.7;
  const before = await view(page);
  await twoFingers(page, [{ x: width / 2 - 30, y: cy }, { x: width / 2 + 30, y: cy }], [{ x: width / 2 - 120, y: cy }, { x: width / 2 + 120, y: cy }]);
  await expect.poll(async () => (await view(page)).zoom).toBeGreaterThan(before.zoom * 1.5);

  const zoomed = await view(page);
  await twoFingers(page, [{ x: width / 2 - 40, y: cy }, { x: width / 2 + 40, y: cy }], [{ x: width / 2 - 40, y: cy - 150 }, { x: width / 2 + 40, y: cy - 150 }]);
  await expect.poll(async () => (await view(page)).scrollY).toBeLessThan(zoomed.scrollY - 50 / zoomed.zoom);
});

/** A button is a good tap target: 32 px or more each way. */
async function tapSize(page: Page, testId: string, within = page.locator('body')): Promise<void> {
  const el = within.getByTestId(testId).first();
  // On the screen, whole: a button off to the side is no button for a phone user.
  await expect(el, `${testId} is on the screen`).toBeInViewport({ ratio: 0.99 });
  const b = await el.boundingBox();
  expect(b, `${testId} is on the screen`).not.toBeNull();
  expect(b!.height, `${testId} height`).toBeGreaterThanOrEqual(32);
  expect(b!.width, `${testId} width`).toBeGreaterThanOrEqual(32);
}

test('the planning flow on a phone: one column at a time, picked in the strip; the bar and the question actions are 32 px or more', async ({ page }) => {
  test.setTimeout(120_000);
  const ASK = 'Which cards do we take?';
  await openBoard(page, cli!, 'checkout/flow.md');
  const f = frameEl(await scene(page), 'checkout')!.id;
  const strip = page.getByTestId('phone-strip');
  await expect(strip).toBeVisible();
  // The fixture has more than one frame: pick checkout.
  const frames = strip.getByLabel('Frame');
  if (await frames.count()) await frames.selectOption({ label: 'checkout' });
  await expect(strip.getByTestId('phone-phase')).toHaveText('brief');
  for (const id of ['phone-prev', 'phone-next']) await tapSize(page, id, strip);

  // The bar and the brief, as a phone user sees them: "Brief" in the strip (a column first, so
  // the pick is a change). Tap targets, and two slices from "+ slice".
  const pick = strip.getByTestId('phone-slice');
  const toBrief = async () => {
    await pick.selectOption('0');
    await pick.selectOption('-1');
  };
  await toBrief();
  const bar = page.locator(`[data-testid="session-bar"][data-frame="${f}"]`);
  const brief = page.locator(`[data-testid="brief"][data-frame="${f}"]`);
  await tapSize(page, 'add-slice', bar);
  await tapSize(page, 'edit-brief', brief);
  await tapSize(page, 'brief-mark-ready', brief);
  for (const title of ['Card form', 'Pay']) {
    await toBrief();
    await bar.getByTestId('add-slice').tap();
    const d = page.getByTestId('slice-dialog');
    await d.locator('input[name="title"]').fill(title);
    await d.getByTestId('dialog-save').tap();
    await expect(d).toHaveCount(0);
  }
  cli!.write('checkout/form.md', '---\nslice: card-form\n---\n# Card form\n\nCard number, expiry, CVC.\n');
  cli!.write('checkout/pay.md', `---\nslice: pay\nquestions:\n  - to: product\n    ask: ${ASK}\n---\n# Pay\n\nPOST /intents\n`);
  await expect.poll(async () => (await scene(page)).some((e) => e.id === `${f}~questions:pay`), { timeout: 15_000 }).toBe(true);

  // One column at a time: the picker, then ›.
  await pick.selectOption('0');
  const { width } = page.viewportSize()!;
  const inView = async (col: string) => {
    const b = await screenBox(page, `${f}~col:${col}`);
    return b.x >= -1 && b.x + b.width <= width + 1;
  };
  await expect.poll(() => inView('card-form')).toBe(true);
  expect(await inView('pay')).toBe(false);
  await expect(block(page, 'checkout/form.md')).toBeVisible();
  await strip.getByTestId('phone-next').tap();
  await expect(pick).toHaveValue('1');
  await expect.poll(() => inView('pay')).toBe(true);
  expect(await inView('card-form')).toBe(false);
  await expect(sliceHead(page, 'pay')).toBeVisible();

  await tapSize(page, 'slice-left', sliceHead(page, 'pay'));

  // The questions sit under the cards, below the screen: "Questions" in the strip shows them.
  const qid = (await question(page, ASK).getAttribute('data-question'))!;
  cli!.write('checkout/pay-notes.md', `---\nslice: pay\nanswers:\n  - question: ${qid}\n    text: Visa and Mastercard.\n---\n# Pay notes\n`);
  const q = question(page, ASK);
  await expect(q.getByTestId('suggestion')).toContainText('Visa and Mastercard.', { timeout: 15_000 });
  await expect(strip.getByTestId('phone-questions')).toHaveText('Questions (1 open)');
  await tapSize(page, 'phone-questions', strip);
  await strip.getByTestId('phone-questions').tap();
  // The question actions: a suggestion to accept, the Answer box, and "Ask a question".
  for (const id of ['accept-suggestion', 'edit-suggestion', 'answer-send']) await tapSize(page, id, q);
  await tapSize(page, 'ask-question', questionsOf(page, 'pay'));
  await shot(page, 'phone.png');
  await q.getByTestId('accept-suggestion').tap();
  await expect(q).toHaveAttribute('data-state', 'answered');
  await expect(sliceHead(page, 'pay')).toHaveAttribute('data-status', 'drafting');
});
