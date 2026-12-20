import { expect, test } from '@playwright/test';
import { BANNED_STATUS, PLACES, V5Team, adoptFirstDraft, forYouButton, go, sidebar } from './v5-fixtures';

/**
 * v5 shell (rubric Q16, Q18, §3 cuts; contract §4, §6 lane F routing).
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-shell.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 120_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('sidebar is exactly Story · Workshop · Brief · Plan; header has For you; each place opens', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  const nav = sidebar(ines);
  const entries = (await nav.getByRole('link').or(nav.getByRole('button')).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  expect(entries).toEqual([...PLACES]);
  await expect(forYouButton(ines)).toBeVisible();
  for (const place of PLACES) {
    await go(ines, place);
    await expect(ines.getByRole('heading', { level: 1 }).or(ines.getByRole('main')).first()).toBeVisible();
  }
});

test('no banned status labels anywhere in the four places', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  for (const place of PLACES) {
    await go(ines, place);
    await ines.waitForTimeout(500);
    for (const w of BANNED_STATUS) await expect(ines.getByText(w, { exact: true }), `${place}: "${w}"`).toHaveCount(0);
    await expect(ines.getByText(/publish/i), `${place}: publish`).toHaveCount(0);
  }
});
