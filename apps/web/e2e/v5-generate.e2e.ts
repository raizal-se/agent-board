import { expect, test, type Page } from '@playwright/test';
import { DRAFT_V1, SOURCE_REQUIREMENTS, V5Team, go } from './v5-fixtures';

/**
 * v5 Generate Brief end to end (friction lane Q1): a person Checks a Workshop source, presses
 * Generate Brief, and a real `agent-board wait` hands the agent WORKSHOP BRIEF with only the
 * Checked files. The agent's draft then shows in Workshop. Covers both orders: the request made
 * while no wait runs (queued for the agent) and the request made while the wait listens.
 * Run from apps/web: ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v5-generate.e2e.ts
 */

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } });
test.describe.configure({ timeout: 180_000 });

const SOURCES = {
  'requirements.md': SOURCE_REQUIREMENTS,
  'notes.md': '# Notes\n\nNot for the Brief yet.\n',
};

let team: V5Team;
test.afterEach(async () => {
  const errors = team?.errors ?? [];
  await team?.stop();
  expect(errors, 'no page errors').toEqual([]);
});

function agentButton(page: Page) {
  return page.getByTestId('connect-agent-button');
}

function generateButton(page: Page) {
  return page.getByTestId('workshop-generate-brief');
}

/** Ines opens Workshop and marks requirements.md Checked (notes.md stays Not checked). */
async function checkRequirements(page: Page): Promise<void> {
  await go(page, 'Workshop');
  const card = page.locator('[data-testid^="source-card-"]').filter({ hasText: 'requirements.md' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-testid^="source-card-"]').filter({ hasText: 'notes.md' })).toBeVisible({ timeout: 30_000 });
  await card.getByRole('button', { name: 'Mark Checked', exact: true }).click();
  await expect(card).toHaveAttribute('data-source-status', 'Checked');
}

/** The wait printed WORKSHOP BRIEF with requirements.md and without notes.md. */
async function expectWorkshopBrief(output: () => string): Promise<void> {
  await expect.poll(output, { timeout: 30_000 }).toContain('WORKSHOP BRIEF');
  const out = output();
  expect(out).toContain('(first draft)');
  expect(out).toContain('Checked sources: ["brief-attachments/requirements.md"]');
  expect(out).not.toContain('notes.md');
  expect(out).toContain('brief-attachments/workshop-brief-v1.md');
}

/** The agent writes workshop-brief-v1.md; Workshop lists the draft. */
async function agentWritesDraftAndItShows(page: Page): Promise<void> {
  team.agentWritesDraft(1, DRAFT_V1);
  const drafts = page.getByTestId('workshop-drafts');
  await expect(drafts).toBeVisible({ timeout: 30_000 });
  await expect(drafts.locator('[data-testid^="draft-row-"]')).toHaveCount(1);
  await expect(drafts.getByText('Brief draft v1', { exact: true })).toBeVisible();
}

test('a Brief request made while no wait runs is queued for the agent and delivered on its next wait', async ({ browser }) => {
  team = await V5Team.start(browser, { sources: SOURCES });
  const ines = await team.page('Ines');
  await checkRequirements(ines);

  // The CLI just imported the folder sources as Ines's agent: no wait, but the agent is working.
  await expect(agentButton(ines)).toHaveAttribute('data-agent-status', 'working', { timeout: 20_000 });
  await expect(agentButton(ines)).toHaveText('Agent working');
  await expect(ines.getByTestId('workshop-connect-agent')).toHaveCount(0);

  const generate = generateButton(ines);
  await expect(generate).toBeEnabled();
  await expect(generate).toHaveText('Generate Brief from 1 Checked source');
  await generate.click();
  await expect(generate).toHaveText(/Queued for Ines.s agent/);
  await expect(generate).toBeDisabled();

  // Ines's agent runs wait only now; the open request is still handed out.
  const wait = team.agentWait();
  try {
    await expectWorkshopBrief(() => wait.output());
    expect(await wait.exit).toBe(0);
  } finally {
    await wait.stop();
  }
  await agentWritesDraftAndItShows(ines);
});

test('with a wait listening, the header says Agent listening and Generate Brief goes straight to the agent', async ({ browser }) => {
  team = await V5Team.start(browser, { sources: SOURCES });
  const ines = await team.page('Ines');
  await checkRequirements(ines);

  const wait = team.agentWait();
  try {
    await expect(agentButton(ines)).toHaveAttribute('data-agent-status', 'listening', { timeout: 20_000 });
    await expect(agentButton(ines)).toHaveText('Agent listening');
    const generate = generateButton(ines);
    await expect(generate).toBeEnabled();
    await generate.click();
    await expect(generate).toBeDisabled();
    await expectWorkshopBrief(() => wait.output());
  } finally {
    await wait.stop();
  }
  await agentWritesDraftAndItShows(ines);
});
