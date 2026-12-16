import { expect, test } from '@playwright/test';
import { startApp } from './peers';

test('home page renders at the static app root, fills prompts live, copies, and fits mobile', async ({ browser }) => {
  const app = await startApp();
  const context = await browser.newContext({
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  try {
    const page = await context.newPage();
    await page.goto(app.url);

    await expect(page.getByTestId('home-page')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Shared planning');
    await expect(page.getByRole('heading', { name: 'Start your own board' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Share it and invite people' })).toBeVisible();
    await expect(page.getByRole('heading', { name: "Join someone's board with your agent" })).toBeVisible();

    const startPrompt = page.getByTestId('start-prompt');
    await expect(startPrompt).toHaveValue(/ask the person for:/);
    await expect(startPrompt).toHaveValue(/prompt <epic-folder>/);

    await page.getByTestId('home-name').fill('Dewi');
    await page.getByTestId('home-epic').fill('Checkout');
    await page.locator('.home-side-pill', { hasText: 'Product' }).click();
    await expect(page.getByRole('radio', { name: 'Product' })).toBeChecked();

    await expect(page.getByTestId('home-folder-hint')).toContainText('./checkout');
    await expect(startPrompt).toHaveValue(/setup --name Dewi --side product/);
    await expect(startPrompt).toHaveValue(/watch \.\/checkout/);
    await expect(startPrompt).toHaveValue(/prompt \.\/checkout/);
    await expect(page.getByTestId('join-prompt')).toHaveValue(/join '<invite link>' \.\/checkout/);

    const copyBtn = page.getByTestId('copy-start-prompt');
    await copyBtn.click();
    await expect(copyBtn).toContainText('Copied');

    // Reachable explicitly via ?home
    await page.goto(`${app.url}/?home`);
    await expect(page.getByTestId('home-page')).toBeVisible();

    // Phone layout: single column with no horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  } finally {
    await context.close();
    await app.stop();
  }
});
