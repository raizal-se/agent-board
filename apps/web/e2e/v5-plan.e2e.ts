import { expect, test } from '@playwright/test';
import { v2 } from '@agent-board/model';
import {
  DRAFT_V1,
  V5Team,
  adoptFirstDraft,
  agreeAs,
  briefSection,
  confirm,
  confirmAll,
  editSection,
  go,
  planHeader,
  planPart,
  raiseQuestion,
  statusWord,
} from './v5-fixtures';

/**
 * v5 Plan: the Plan Contract's 7 dimensions drawn from the Brief (rubric Q8, Q9, Q20, Q21, PC-1..PC-7;
 * contract §4 "Part agreement").
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-plan.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 240_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('Plan shows the 7 dimensions with their citations, all Draft; no Parts wording', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await go(ines, 'Plan');
  for (const part of v2.PLAN_PARTS) {
    const node = planPart(ines, part.id);
    await expect(node).toBeVisible({ timeout: 20_000 });
    await expect(statusWord(node, 'Draft')).toBeVisible();
    for (const s of part.cites) {
      const n = v2.BRIEF_SECTIONS.find((d) => d.id === s)!.n;
      await expect(node.getByText(new RegExp(`§\\s*${n}\\b`)).first()).toBeVisible();
    }
  }
  await expect(statusWord(planHeader(ines), 'Draft')).toBeVisible();
  await expect(ines.getByText(/\bParts?\b|\bC[123]\b/)).toHaveCount(0);
});

test('Agree covers only ready dimensions while a cited section is not Confirmed or an item Blocks; Lena has no Agree', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  // Everything but §7 confirmed.
  for (const s of v2.BRIEF_SECTIONS.filter((d) => d.owner === 'product')) await confirm(ines, s.id);
  const theo = await team.page('Theo');
  await go(theo, 'Brief');
  await confirm(theo, 's5');
  await confirm(theo, 's8');

  await go(ines, 'Plan');
  // §7 holds Outcome only: the header offers the other 6 and names what holds the rest.
  await expect(ines.getByRole('button', { name: 'Agree 6 of 7 as Product', exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(ines.getByTestId('plan-agree-held')).toHaveText('1 held by §7');

  const lena = await team.page('Lena');
  await go(lena, 'Brief');
  await confirm(lena, 's7');
  await go(lena, 'Plan');
  await expect(agreeAs(lena, 'Product')).toHaveCount(0);
  await expect(agreeAs(lena, 'Engineering')).toHaveCount(0);
  await expect(lena.getByRole('button', { name: /^Agree/ })).toHaveCount(0);

  // Now all cited sections are Confirmed: Agree is available.
  await expect(agreeAs(ines, 'Product')).toBeEnabled({ timeout: 20_000 });

  // A Blocks item on §5 disables it again (Uncertainty: any Blocks).
  await go(ines, 'Brief');
  await raiseQuestion(ines, 's5', 'Which store holds the count? q-' + Date.now());
  await go(ines, 'Plan');
  await expect(ines.getByRole('button', { name: 'Agree 5 of 7 as Product', exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(ines.getByTestId('plan-agree-held')).toHaveText(/^2 held by Q\d+$/);
  await expect(statusWord(planPart(ines, 'approach'), 'Blocks')).toBeVisible();

  // Partial agree signs the 5 ready dimensions; the held 2 leave the button disabled with the reason shown.
  await ines.getByRole('button', { name: 'Agree 5 of 7 as Product', exact: true }).click();
  await expect(agreeAs(ines, 'Product')).toBeDisabled({ timeout: 20_000 });
  await expect(ines.getByTestId('plan-agree-reason')).toHaveText(/^Resolve Q\d+ first\.$/);
  await expect(planPart(ines, 'intention')).toContainText('Ines');
});

test('whole-plan agree by Product and Engineering makes all 7 dimensions and the Plan Agreed', async ({ browser }) => {
  team = await V5Team.start(browser);
  await adoptFirstDraft(team);
  const { ines, theo } = await confirmAll(team);

  await go(ines, 'Plan');
  await agreeAs(ines, 'Product').click();
  // One side is not enough.
  await expect(statusWord(planHeader(ines), 'Agreed')).toHaveCount(0);
  await expect(agreeAs(ines, 'Engineering')).toHaveCount(0);

  await go(theo, 'Plan');
  await agreeAs(theo, 'Engineering').click();
  for (const p of [ines, theo]) {
    await expect(statusWord(planHeader(p), 'Agreed')).toBeVisible({ timeout: 20_000 });
    for (const part of v2.PLAN_PARTS) await expect(statusWord(planPart(p, part.id), 'Agreed')).toBeVisible();
  }
  await expect(planPart(ines, 'intention')).toContainText('Ines');
  await expect(planPart(ines, 'intention')).toContainText('Theo');
});

test('after agreement a meaning edit to §4 makes only Context Changed; re-confirm and re-agree that dimension returns to Agreed', async ({ browser }) => {
  team = await V5Team.start(browser);
  await adoptFirstDraft(team);
  const { ines, theo } = await confirmAll(team);
  await go(ines, 'Plan');
  await agreeAs(ines, 'Product').click();
  await go(theo, 'Plan');
  await agreeAs(theo, 'Engineering').click();
  await expect(statusWord(planHeader(ines), 'Agreed')).toBeVisible({ timeout: 20_000 });

  // Wording-only edit to §2 reopens nothing.
  await go(ines, 'Brief');
  await editSection(ines, 's2', 'Theo misses review requests, because the For you badge only counts some rows. The Q3 planning cycle starts in two weeks.', true);
  await go(ines, 'Plan');
  await expect(statusWord(planHeader(ines), 'Agreed')).toBeVisible();

  // Meaning edit to §4 → Context Changed, Plan Changed, other six keep Agreed.
  await go(ines, 'Brief');
  await editSection(ines, 's4', 'Theo opens the Epic on his phone at 9:10 and sees For you 3.', false);
  await expect(statusWord(briefSection(ines, 's4'), 'Changed')).toBeVisible();
  await go(ines, 'Plan');
  await expect(statusWord(planHeader(ines), 'Changed')).toBeVisible();
  await expect(statusWord(planPart(ines, 'context'), 'Changed')).toBeVisible();
  for (const part of v2.PLAN_PARTS.filter((p) => p.id !== 'context')) await expect(statusWord(planPart(ines, part.id), 'Agreed')).toBeVisible();
  // The Plan shows the new §4 text with no Plan edit.
  await expect(planPart(ines, 'context')).toContainText('on his phone');

  // Context can't be re-agreed until §4 is Confirmed again.
  const reagree = (p: typeof ines, side: string) => planPart(p, 'context').getByRole('button', { name: new RegExp(`^Agree.*as ${side}`) });
  await expect(reagree(ines, 'Product')).toBeDisabled();
  await go(ines, 'Brief');
  await confirm(ines, 's4');
  await go(ines, 'Plan');
  await reagree(ines, 'Product').click();
  await go(theo, 'Plan');
  await reagree(theo, 'Engineering').click();
  await expect(statusWord(planHeader(ines), 'Agreed')).toBeVisible({ timeout: 20_000 });
  await expect(statusWord(planPart(ines, 'context'), 'Agreed')).toBeVisible();
});

test('Plan details render Brief markdown (bold, lists, code); the canvas card stays plain', async ({ browser }) => {
  team = await V5Team.start(browser);
  const s5 = 'Count For you rows **on read**:\n\n- from the `live` board state\n- no new storage';
  const ines = await adoptFirstDraft(team, { ...DRAFT_V1, s5 });
  await go(ines, 'Plan');
  await ines.getByTestId('open-node-approach').click();
  const cited = ines.getByTestId('cited-section-s5');
  await expect(cited.locator('strong')).toHaveText('on read');
  await expect(cited.locator('li')).toHaveText(['from the live board state', 'no new storage']);
  await expect(cited.locator('code')).toHaveText('live');
  await expect(cited).not.toContainText('**');
  if (process.env.SHOTS_DIR) await ines.screenshot({ path: `${process.env.SHOTS_DIR}/plan-details-markdown.png` });
});
