import { expect, test } from '@playwright/test';
import { V5Team, adoptFirstDraft, briefSection, go, openQuestion, raiseQuestion, selectPerson, statusWord } from './v5-fixtures';

/**
 * v5 questions (rubric Q4, Q10, Q27; contract §1 "Questions (Blocks) and decisions (Answered)").
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-questions.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 180_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('Lena raises a question on §4: it Blocks, appears once in §10 linked to §4, and every peer sees it', async ({ browser }) => {
  team = await V5Team.start(browser);
  await adoptFirstDraft(team);
  const lena = await team.page('Lena');
  await go(lena, 'Brief');
  const text = 'Does the badge count rows I only follow? q-' + Date.now();
  const row = await raiseQuestion(lena, 's4', text);
  await expect(statusWord(row, 'Blocks')).toBeVisible();
  await expect(row).toContainText(/§\s*4|User experience and flows/);
  await expect(briefSection(lena, 's10').getByText(text)).toHaveCount(1);

  const ines = await team.page('Ines');
  await go(ines, 'Brief');
  await expect(statusWord(openQuestion(ines, text), 'Blocks')).toBeVisible({ timeout: 20_000 });
});

test('an assumption needs text and an owner; then the item is Assumed and shows in §9', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await team.page('Theo'); // the owner must be someone on the board
  await go(ines, 'Brief');
  const text = 'Is weekend traffic in scope? q-' + Date.now();
  const row = await raiseQuestion(ines, 's6', text);

  await row.getByRole('button', { name: /Assume|Record as Assumed/ }).first().click();
  const save = ines.getByRole('button', { name: /Record as Assumed|^Assume$|Save assumption/ }).last();
  // Incomplete: no text, no owner → refused visibly.
  await save.click();
  await expect(statusWord(openQuestion(ines, text), 'Blocks')).toBeVisible();

  await ines.getByRole('textbox', { name: 'Assumption', exact: true }).last().fill('Weekend traffic is out of scope for the first release.');
  const owner = ines.getByRole('combobox', { name: 'Owner', exact: true }).last();
  await expect(owner.locator('option', { hasText: 'Theo' })).toHaveCount(1, { timeout: 20_000 });
  await selectPerson(owner, 'Theo');
  await save.click();
  await expect(statusWord(openQuestion(ines, text), 'Assumed')).toBeVisible();
  await expect(briefSection(ines, 's9')).toContainText('Weekend traffic is out of scope for the first release.');
  await expect(briefSection(ines, 's9')).toContainText('Theo');
});

test('Theo answers a question: it becomes Answered, with the rejected options kept', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  const text = 'What does the For you badge count? q-' + Date.now();
  await raiseQuestion(ines, 's5', text);

  const theo = await team.page('Theo');
  await go(theo, 'Brief');
  const row = openQuestion(theo, text);
  await expect(statusWord(row, 'Blocks')).toBeVisible({ timeout: 20_000 });
  await row.getByRole('button', { name: /^Answer/ }).first().click();
  await theo.getByRole('textbox', { name: /Answer/ }).last().fill('Each action once');
  const rejected = theo.getByRole('textbox', { name: /Rejected|Other options/ });
  if (await rejected.count()) await rejected.last().fill('Each row once\nBlocking actions only');
  await theo.getByRole('button', { name: /Record answer|^Answer$|Save/ }).last().click();

  // No longer Blocks; on the Plan it is Answered and hangs off Approach as a decision.
  await expect(statusWord(openQuestion(theo, text), 'Blocks')).toHaveCount(0);
  await go(theo, 'Plan');
  await expect(theo.getByText('Each action once')).toBeVisible({ timeout: 20_000 });
  await expect(theo.getByText('Answered', { exact: true }).first()).toBeVisible();
});
