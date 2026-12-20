import { expect, test } from '@playwright/test';
import { V5Team, adoptFirstDraft, confirm, editSection, go, raiseQuestion, statusWord, storyStatusBar, updateStoryButton } from './v5-fixtures';

/**
 * v5 Story (rubric Q5, Q6, Q15, ST-9; contract §2 story-vN.md, §5 UPDATE STORY).
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-story.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 180_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('the agent story file shows as one narrative, Up to date and Based on Brief v1, unconfirmed beats still being shaped', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  team.agentWritesStory(1, 1);
  await go(ines, 'Story');
  await expect(ines.getByRole('heading', { name: 'Everyone who opens the Epic sees all the work waiting for them' })).toBeVisible({ timeout: 30_000 });
  await expect(statusWord(ines.locator('body'), 'Up to date')).toBeVisible();
  await expect(ines.getByText(/Based on Brief v1/)).toBeVisible();
  // Unconfirmed cited sections are marked per beat.
  await expect(ines.getByText(/still being shaped/).first()).toBeVisible();
});

test('a meaning edit makes the Story Out of date (wording does not); Product requests Update Story, the agent gets UPDATE STORY and its new story is Up to date', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await confirm(ines, 's2');
  await confirm(ines, 's4');
  team.agentWritesStory(1, 1);
  await go(ines, 'Story');
  await expect(statusWord(ines.locator('body'), 'Up to date')).toBeVisible({ timeout: 30_000 });

  // Wording-only: still Up to date.
  await go(ines, 'Brief');
  await editSection(ines, 's2', 'Theo misses review requests, because the For you badge only counts some rows. The Q3 planning cycle starts in two weeks.', true);
  await go(ines, 'Story');
  await expect(statusWord(ines.locator('body'), 'Up to date')).toBeVisible();

  // Meaning: Out of date for everyone.
  await go(ines, 'Brief');
  await editSection(ines, 's4', 'Theo opens the Epic on his phone at 9:10 and sees For you 3.', false);
  await go(ines, 'Story');
  await expect(storyStatusBar(ines)).toHaveText(/Out of date/);
  const theo = await team.page('Theo');
  await go(theo, 'Story');
  await expect(statusWord(theo.locator('body'), 'Out of date')).toBeVisible({ timeout: 20_000 });
  // Only Product can request an update.
  await expect(updateStoryButton(theo)).toHaveCount(0);

  // Ines's agent is waiting; she presses Update Story.
  const wait = team.agentWait();
  try {
    await updateStoryButton(ines).click();
    await expect.poll(() => wait.output(), { timeout: 30_000 }).toContain('UPDATE STORY');
    expect(wait.output()).toContain('story-v2.md');
  } finally {
    await wait.stop();
  }
  team.agentWritesStory(2, 3, 'Everyone sees all the work waiting for them, even on the phone');
  await expect(ines.getByRole('heading', { name: /even on the phone/ })).toBeVisible({ timeout: 30_000 });
  await expect(statusWord(ines.locator('body'), 'Up to date')).toBeVisible();
  await expect(ines.getByText(/Based on Brief v3/)).toBeVisible();
  // One Story: no version tabs.
  await expect(ines.getByRole('tab', { name: /v1|v2/ })).toHaveCount(0);
});

test('"N questions still open" counts Blocks items and opens §10', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await raiseQuestion(ines, 's4', 'Does the badge count rows I only follow? q-' + Date.now());
  team.agentWritesStory(1, 1);
  await go(ines, 'Story');
  const link = ines.getByRole('link', { name: /1 questions? still open/ }).or(ines.getByRole('button', { name: /1 questions? still open/ }));
  await expect(link).toBeVisible({ timeout: 30_000 });
  await link.click();
  await expect(ines.getByRole('heading', { name: /10\.?\s+Open questions/ })).toBeInViewport();
});
