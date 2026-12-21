import { expect, test } from '@playwright/test';
import { v2 } from '@agent-board/model';
import {
  BANNED_STATUS,
  DRAFT_V1,
  V5Team,
  adoptFirstDraft,
  briefSection,
  briefVersion,
  confirm,
  confirmButton,
  editSection,
  go,
  statusWord,
} from './v5-fixtures';

/**
 * v5 Brief journeys (rubric Q1, Q2, Q3, Q12, Q13; contract §1–§4).
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-brief.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 180_000 });

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

test('agent draft arrives in Workshop and Product adopts it as Brief v1, all owned sections Draft', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await team.page('Ines');

  // No Brief yet: Brief shows no sections until a draft is adopted.
  await go(ines, 'Brief');
  await expect(briefSection(ines, 's1')).toHaveCount(0);

  team.agentWritesDraft(1, DRAFT_V1);
  const adopt = ines.getByRole('button', { name: /Adopt|Use as Brief|Use this draft/ });
  await expect(adopt).toBeVisible({ timeout: 30_000 });
  await adopt.click();

  await expect(briefVersion(ines, 1)).toBeVisible();
  // The 11 headings in order.
  const titles: string[] = [];
  for (const d of v2.BRIEF_SECTIONS) titles.push((await briefSection(ines, d.id).getByRole('heading', { level: 2 }).innerText()).trim());
  expect(titles.slice(0, 11)).toEqual([
    'Summary',
    'Problem and why now',
    "Outcome and who it's for",
    'User experience and flows',
    'Technical approach',
    'Scope and exclusions',
    'Success criteria (expectations)',
    'Timeline / when',
    'Assumptions',
    'Open questions',
    'Sources',
  ]);
  for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] as const) {
    await expect(statusWord(briefSection(ines, id), 'Draft')).toBeVisible();
    await expect(briefSection(ines, id)).toContainText(DRAFT_V1[id].split('\n')[0]!);
  }
  // §11 lists the Checked source the agent used; no Publish step anywhere.
  await expect(briefSection(ines, 's11')).toContainText('requirements.md');
  // The header counts the sources the Brief was built from (§11), not live Workshop checks.
  await expect(ines.getByText('Brief v1 · from 1 source', { exact: true })).toBeVisible();
  await expect(ines.getByText(/publish/i)).toHaveCount(0);
  for (const w of BANNED_STATUS) await expect(ines.getByText(w, { exact: true })).toHaveCount(0);
});

test('every side can confirm any owned section: Product §1, Lena (QA) §7, Theo (Engineering) §5 and §8', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);

  // Product confirms §1, and sees Confirm on §5 (Engineering) and §7 (QA) too.
  await confirm(ines, 's1');
  await expect(confirmButton(briefSection(ines, 's5'))).toBeVisible();
  await expect(confirmButton(briefSection(ines, 's7'))).toBeVisible();
  // §10 and §11 have no owner and are never confirmed.
  await expect(confirmButton(briefSection(ines, 's10'))).toHaveCount(0);
  await expect(confirmButton(briefSection(ines, 's11'))).toHaveCount(0);

  const lena = await team.page('Lena');
  await go(lena, 'Brief');
  await expect(confirmButton(briefSection(lena, 's5'))).toBeVisible();
  await expect(confirmButton(briefSection(lena, 's8'))).toBeVisible();
  await confirm(lena, 's7');

  const theo = await team.page('Theo');
  await go(theo, 'Brief');
  await expect(confirmButton(briefSection(theo, 's2'))).toBeVisible();
  await confirm(theo, 's5');
  await confirm(theo, 's8');

  // Every peer sees the same statuses, with who confirmed.
  for (const p of [ines, lena, theo]) {
    await expect(statusWord(briefSection(p, 's1'), 'Confirmed')).toBeVisible({ timeout: 20_000 });
    await expect(statusWord(briefSection(p, 's5'), 'Confirmed')).toBeVisible({ timeout: 20_000 });
    await expect(statusWord(briefSection(p, 's7'), 'Confirmed')).toBeVisible({ timeout: 20_000 });
    await expect(statusWord(briefSection(p, 's8'), 'Confirmed')).toBeVisible({ timeout: 20_000 });
    await expect(statusWord(briefSection(p, 's2'), 'Draft')).toBeVisible();
  }
  await expect(briefSection(ines, 's7')).toContainText('Confirmed by Lena');
  await expect(briefSection(ines, 's7')).not.toContainText('Lena (QA)');
  await expect(briefSection(ines, 's5')).toContainText('Theo');
});

test('Lena (QA) confirms Engineering §5 and accepts a proposal on Product §1; Edit stays with the owner', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  const lena = await team.page('Lena');
  await go(lena, 'Brief');

  // QA confirms the Engineering section; everyone sees who and from which side.
  await confirm(lena, 's5');
  await expect(briefSection(lena, 's5').getByTestId('confirmed-by-s5')).toContainText('Confirmed by Lena (QA)');
  await expect(statusWord(briefSection(ines, 's5'), 'Confirmed')).toBeVisible({ timeout: 20_000 });
  await expect(briefSection(ines, 's5').getByTestId('confirmed-by-s5')).toContainText('Confirmed by Lena (QA)');
  // Lena edits only her own §7.
  await expect(briefSection(lena, 's5').getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await expect(briefSection(lena, 's1').getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await expect(briefSection(lena, 's7').getByRole('button', { name: 'Edit', exact: true })).toBeVisible();

  // The agent revises §1; Ines turns the draft into proposals; Lena accepts §1.
  team.writeSource('requirements.md', '# Requirements\n\nThe summary must say who sees what.\n');
  const s1 = 'Everyone who opens the Epic sees, at the top, the work that blocks them.';
  team.agentWritesDraft(2, { ...DRAFT_V1, s1 }, { s1: 'meaning' });
  const review = ines.getByRole('button', { name: /Review updates/ });
  await expect(review).toBeVisible({ timeout: 30_000 });
  await review.click();

  const l1 = briefSection(lena, 's1');
  await expect(l1.getByText(s1)).toBeVisible({ timeout: 30_000 });
  await l1.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(briefVersion(lena, 2)).toBeVisible();
  // The accepted text reaches Product (the guard keeps Lena's signed write).
  await expect(briefSection(ines, 's1')).toContainText(s1, { timeout: 20_000 });
  await expect(briefSection(ines, 's1').getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
  await expect(briefVersion(ines, 2)).toBeVisible();
});

test('Product edits: wording-only keeps Confirmed, a meaning edit makes only that section Changed; each edit bumps the version by one', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await confirm(ines, 's1');
  await confirm(ines, 's2');
  await expect(briefVersion(ines, 1)).toBeVisible();

  await editSection(ines, 's1', 'Everyone who opens the Epic sees all of the work waiting for them.', true);
  await expect(briefVersion(ines, 2)).toBeVisible();
  await expect(statusWord(briefSection(ines, 's1'), 'Confirmed')).toBeVisible();

  await editSection(ines, 's2', 'Theo misses review requests; the badge counts rows, not actions. Planning starts next week.', false);
  await expect(briefVersion(ines, 3)).toBeVisible();
  await expect(statusWord(briefSection(ines, 's2'), 'Changed')).toBeVisible();
  await expect(statusWord(briefSection(ines, 's1'), 'Confirmed')).toBeVisible();
  await expect(statusWord(briefSection(ines, 's3'), 'Draft')).toBeVisible();

  // The owner re-confirms the Changed section inline.
  await confirm(ines, 's2');

  // A non-owner cannot edit §5.
  await expect(briefSection(ines, 's5').getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
});

test('a revised agent draft becomes per-section proposals; any side accepts; Accept of a meaning change makes it Changed', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team);
  await confirm(ines, 's4');
  await confirm(ines, 's6');
  const theo = await team.page('Theo');
  await go(theo, 'Brief');
  await confirm(theo, 's5');

  // A source revision → "New material · Update Brief"; the agent then writes draft v2.
  team.writeSource('requirements.md', '# Requirements\n\nFor you must count every action, and blocking ones first.\n');

  const s4 = 'Theo opens the Epic at 9:10, sees For you 4 with blocking rows first, and clicks the top row.';
  const s6 = 'In: For you rows for every role.\nOut: email, push or Slack notifications.';
  const s5 = 'Count For you rows in the model from the same reads the pages use.';
  team.agentWritesDraft(2, { ...DRAFT_V1, s4, s5, s6 }, { s4: 'meaning', s5: 'wording', s6: 'meaning' });

  // The new draft is offered for review; reviewing turns it into per-section proposals.
  const review = ines.getByRole('button', { name: /Review updates/ });
  await expect(review).toBeVisible({ timeout: 30_000 });
  await review.click();

  // Proposals beside the sections they change; unchanged sections get none.
  const p4 = briefSection(ines, 's4');
  await expect(p4.getByText(s4)).toBeVisible({ timeout: 30_000 });
  await expect(p4.getByRole('button', { name: 'Accept', exact: true })).toBeVisible();
  await expect(briefSection(ines, 's1').getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
  // Any side may accept: Product sees Accept on Engineering's §5, Theo on Product's §4.
  await expect(briefSection(ines, 's5').getByRole('button', { name: 'Accept', exact: true })).toBeVisible();
  await expect(briefSection(theo, 's4').getByRole('button', { name: 'Accept', exact: true })).toBeVisible({ timeout: 20_000 });

  // Accept §4 (meaning) → Changed, v2. Reject §6 → text and status unchanged.
  await p4.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(statusWord(p4, 'Changed')).toBeVisible();
  await expect(briefVersion(ines, 2)).toBeVisible();
  const p6 = briefSection(ines, 's6');
  await p6.getByRole('button', { name: /^(Reject|Dismiss)$/ }).click();
  await expect(statusWord(p6, 'Confirmed')).toBeVisible();
  await expect(p6).toContainText('Out: email or push notifications.');

  // Theo accepts the wording-only §5 → stays Confirmed, v3.
  const t5 = briefSection(theo, 's5');
  await t5.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(statusWord(t5, 'Confirmed')).toBeVisible();
  await expect(briefVersion(theo, 3)).toBeVisible();
});

test('Workshop sources show Checked or Not checked, and checking one changes only that source', async ({ browser }) => {
  team = await V5Team.start(browser, { sources: { 'requirements.md': '# Requirements\n', 'notes.md': '# Notes\n' } });
  const ines = await team.page('Ines');
  await go(ines, 'Workshop');
  const req = ines.locator('[data-source-status]').filter({ hasText: 'requirements.md' }).first();
  const notes = ines.locator('[data-source-status]').filter({ hasText: 'notes.md' }).first();
  await expect(statusWord(req, 'Not checked')).toBeVisible({ timeout: 30_000 });
  await expect(statusWord(notes, 'Not checked')).toBeVisible();
  await req.getByRole('button', { name: /^Mark Checked$/i }).or(req.getByRole('checkbox')).first().click();
  await expect(statusWord(req, 'Checked')).toBeVisible();
  await expect(statusWord(notes, 'Not checked')).toBeVisible();
  // No other source labels.
  for (const w of ['Include', 'Review', 'Exclude']) await expect(ines.getByRole('button', { name: w, exact: true })).toHaveCount(0);
});

test('section text renders as markdown: bold, lists and a mermaid diagram', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team, {
    ...DRAFT_V1,
    s5: 'Count rows **in the model**.\n\n- same reads as the pages\n- no new storage\n\n```mermaid\nflowchart LR\n  Reads --> Count\n```',
  });
  const s5 = briefSection(ines, 's5');
  await expect(s5.locator('.bf-body strong')).toHaveText('in the model');
  await expect(s5.locator('.bf-body li')).toHaveText(['same reads as the pages', 'no new storage']);
  await expect(s5.locator('.bf-body .mermaid-block svg')).toBeVisible({ timeout: 15_000 });
  await expect(s5.locator('.bf-body')).not.toContainText('**');
  // The diagram fits inside the card.
  const card = (await s5.boundingBox())!;
  const svg = (await s5.locator('.mermaid-block svg').boundingBox())!;
  expect(svg.x + svg.width).toBeLessThanOrEqual(card.x + card.width + 1);
});

test('at 1920x1080, Details on a lower section shows that section in full, below the sticky header', async ({ browser }) => {
  team = await V5Team.start(browser);
  const ines = await adoptFirstDraft(team, { ...DRAFT_V1, s8: 'Ship by **30 January**.\n\n- Theo responsible\n- Kai responsible' });
  await ines.setViewportSize({ width: 1920, height: 1080 });
  const s8 = briefSection(ines, 's8');
  await s8.getByRole('button', { name: 'Details', exact: true }).click();

  const panel = ines.getByTestId('brief-side-panel');
  await expect(panel.getByRole('heading', { level: 3 })).toHaveText('Timeline / when');
  await expect(panel.getByTestId('brief-side-text').locator('strong')).toHaveText('30 January');
  await expect(panel.getByTestId('brief-side-text').locator('li')).toHaveCount(2);
  await expect(panel.getByRole('button', { name: 'Close details' })).toBeVisible();

  // Wait for the smooth scroll to settle, then check nothing is tucked under the header or the window edge.
  await expect.poll(async () => (await s8.boundingBox())?.y, { timeout: 5_000 }).toBeLessThan(400);
  await ines.waitForTimeout(500);
  const head = (await ines.locator('.v5-brief .bf-head').boundingBox())!;
  const headBottom = head.y + head.height;
  const p = (await panel.boundingBox())!;
  const card = (await s8.boundingBox())!;
  expect(p.y).toBeGreaterThanOrEqual(headBottom);
  expect(p.y + p.height).toBeLessThanOrEqual(1080);
  expect(card.y).toBeGreaterThanOrEqual(headBottom);
  expect(card.y + card.height).toBeLessThanOrEqual(1080);
  // The panel's own top (eyebrow and title) is what shows, not a scrolled middle.
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);
  expect(p.width).toBeGreaterThan(320);
});
