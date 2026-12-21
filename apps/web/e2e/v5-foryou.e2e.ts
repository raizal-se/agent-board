import {
  expect, test } from '@playwright/test';
import { v2 } from '@agent-board/model';
import { V5Team, adoptFirstDraft, briefSection, confirmAll, editSection, forYouButton, go, openForYou, raiseQuestion } from './v5-fixtures';

/**
 * v5 For you rows per person (rubric Q19; v5.ts ForYouKind).
 * K1 owned Draft/Changed section · K2 Blocks item for my role · K3 Plan agreement · K4 Out of date Story (Product only).
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-foryou.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 240_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('after adoption For you lists Confirm rows only for the sections each person’s side owns', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  const theo = await team.page('Theo');
  const lena = await team.page('Lena');

  const inesList = await openForYou(ines);
  for (const t of ['Summary', 'Problem and why now', 'Scope and exclusions']) await expect(inesList.getByText(t)).toBeVisible();
  await expect(inesList.getByText('Technical approach')).toHaveCount(0);
  await expect(inesList.getByText('Success criteria')).toHaveCount(0);

  const theoList = await openForYou(theo);
  await expect(theoList.getByText('Technical approach')).toBeVisible({ timeout: 20_000 });
  await expect(theoList.getByText('Timeline / when')).toBeVisible();
  await expect(theoList.getByText('Summary')).toHaveCount(0);

  const lenaList = await openForYou(lena);
  await expect(lenaList.getByText(/Success criteria/)).toBeVisible({ timeout: 20_000 });
  await expect(lenaList.locator('li, [role=listitem], a, button').filter({ hasText: /Summary|Technical approach|Timeline/ })).toHaveCount(0);

  // A row opens the place it points to.
  await lenaList.getByText(/Success criteria/).first().click();
  await expect(briefSection(lena, 's7')).toBeInViewport();
});

test('a Blocks question is a row for the role it is addressed to; the badge counts rows', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  const theo = await team.page('Theo');
  const before = Number((await forYouButton(theo).innerText()).match(/\d+/)?.[0] ?? 0);
  const text = 'Which store holds the count? q-' + Date.now();
  await raiseQuestion(ines, 's5', text);
  await expect(forYouButton(theo)).toHaveText(new RegExp(`(^|\\D)${before + 1}(\\D|$)`), { timeout: 20_000 });
  const list = await openForYou(theo);
  await expect(list.getByText(text)).toBeVisible();
});

test('with a Blocks item the Plan is one row with the ready count, not a row per dimension', async ({ browser }) => {
  team = await V5Team.start(browser);
  await adoptFirstDraft(team);
  const { ines } = await confirmAll(team);
  await go(ines, 'Brief');
  await raiseQuestion(ines, 's5', 'Which store holds the count? q-' + Date.now());

  const list = await openForYou(ines);
  await expect(list.getByText('Agree the Plan (5 of 7 ready)')).toBeVisible({ timeout: 20_000 });
  for (const part of v2.PLAN_PARTS) await expect(list.getByText(`Agree ${part.title}`, { exact: true })).toHaveCount(0);
  await list.getByText('Agree the Plan (5 of 7 ready)').click();
  await expect(ines.getByRole('button', { name: 'Agree 5 of 7 as Product', exact: true })).toBeEnabled({ timeout: 20_000 });
});

test('Plan agreement waiting on you for Product and Engineering, not QA; Out of date Story for Product only', async ({ browser }) => {
  team = await V5Team.start(browser);
  await adoptFirstDraft(team);
  const { ines, theo, lena } = await confirmAll(team);

  await expect((await openForYou(ines)).getByText('Plan agreement waiting on you')).toBeVisible({ timeout: 20_000 });
  await expect((await openForYou(theo)).getByText('Plan agreement waiting on you')).toBeVisible({ timeout: 20_000 });
  await expect((await openForYou(lena)).getByText(/Plan agreement/)).toHaveCount(0);
  for (const p of [ines, theo, lena]) await p.keyboard.press('Escape');

  // Story Out of date: a row for Ines (Product), not Theo or Lena.
  team.agentWritesStory(1, 1);
  await go(ines, 'Story');
  await expect(ines.getByText('Up to date', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  await go(ines, 'Brief');
  await editSection(ines, 's4', 'Theo opens the Epic on his phone at 9:10 and sees For you 3.', false);
  await expect((await openForYou(ines)).getByText(/Story/).first()).toBeVisible({ timeout: 20_000 });
  await expect((await openForYou(theo)).getByText(/Update Story|Story is Out of date/)).toHaveCount(0);
  await expect((await openForYou(lena)).getByText(/Update Story|Story is Out of date/)).toHaveCount(0);
});
