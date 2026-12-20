import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { EPIC_TITLE, V5Team, adoptFirstDraft, go, openQuestion } from './v5-fixtures';

/**
 * v5 Present: the Brief's slide mode (rubric Q7, Q14; contract §6 lane P `<PresentView />`).
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-present.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 180_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('Present opens slide 1 from the Brief, steps with arrows, and Esc closes it', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await ines.getByRole('button', { name: 'Present', exact: true }).click();
  const deck = ines.getByRole('dialog', { name: 'Brief presentation' });
  await expect(deck).toBeVisible();
  // Slide 1 is the cover: Epic title, the first line of §2, and a status line (no question part at 0).
  const cover = deck.locator('[data-slide-stage="cover"]').first();
  await expect(cover).toContainText(EPIC_TITLE);
  await expect(cover).toContainText('Theo misses review requests because the For you badge only counts some rows.');
  await expect(cover).not.toContainText('The Q3 planning cycle starts in two weeks.');
  await expect(cover).toContainText('0 of 9 confirmed');
  await expect(cover).not.toContainText(/open question/);
  await expect(cover).not.toContainText('Everyone who opens the Epic sees all the work waiting for them.');
  await ines.keyboard.press('ArrowRight');
  await expect(deck).toContainText('Summary');
  await ines.keyboard.press('ArrowRight');
  await expect(deck).toContainText('Problem and why now');
  await ines.keyboard.press('Escape');
  await expect(deck).toHaveCount(0);
});

test('Lena raises a question from a slide: it lands in §10 linked to that section', async ({ browser }) => {
  team = await V5Team.start(browser);
  await adoptFirstDraft(team);
  const lena = await team.page('Lena');
  await go(lena, 'Brief');
  await lena.getByRole('button', { name: 'Present', exact: true }).click();
  await lena.keyboard.press('ArrowRight'); // §1
  await lena.keyboard.press('ArrowRight'); // §2
  await lena.getByRole('button', { name: /Raise question/ }).click();
  const text = 'Is two weeks enough? q-' + Date.now();
  // Typing must not trigger slide shortcuts (p, arrows).
  await lena.getByRole('dialog', { name: 'Brief presentation' }).getByRole('textbox').last().fill(text);
  await lena.getByRole('button', { name: /^(Raise|Add|Save)( question)?$/ }).last().click();
  await expect(lena.getByText(/1 (open )?question/).first()).toBeVisible();
  await lena.keyboard.press('Escape');
  const row = openQuestion(lena, text);
  await expect(row).toBeVisible();
  await expect(row).toContainText(/§\s*2|Problem and why now/);
});

test('Export .pptx downloads a real PowerPoint file', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await ines.getByRole('button', { name: 'Present', exact: true }).click();
  await ines.getByRole('button', { name: /^Export \.pptx$/ }).first().click();
  const download = ines.waitForEvent('download');
  await ines.getByRole('dialog', { name: 'Export to PowerPoint' }).getByRole('button', { name: /^Export \.pptx \(\d+ slides\)$/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.pptx$/);
  const path = await file.path();
  const bytes = readFileSync(path);
  // A .pptx is a zip (PK\x03\x04) holding ppt/presentation.xml.
  expect(bytes.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');
  expect(bytes.includes(Buffer.from('ppt/presentation.xml'))).toBe(true);
  expect(bytes.length).toBeGreaterThan(5_000);
});
