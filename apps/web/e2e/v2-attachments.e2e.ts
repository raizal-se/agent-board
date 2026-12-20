import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { HostCli, startApp, type Proc } from './peers';

/** Seeds the demo Checkout epic into `<folder>/.agent-board/board.ydoc`. */
function seedDemo(folder: string) {
  const doc = v2.demoEpic();
  const stateDir = join(folder, '.agent-board');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
}

test('v2 attachments and component prev/next: attach markdown to summary, open rendered, step components with buttons and arrow keys', async ({ browser }) => {
  const relay: LocalRelay = await startLocalNostrRelay();
  const app: Proc & { url: string } = await startApp();
  const host = new HostCli(relay.url, app.url, 'product', 'Product lead');
  seedDemo(host.folder);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  try {
    await host.start();
    await page.goto(host.url);
    await page.getByTestId('show-task-map').click({ timeout: 25_000 });
    await expect(page.getByTestId('epic')).toBeVisible({ timeout: 20_000 });

    // Open the Card form UI task board (which has 5 components).
    await page.getByTestId(`task-card-${v2.DEMO_IDS.tasks.ui}`).click();
    await expect(page.getByTestId('v2-task-board')).toBeVisible({ timeout: 15_000 });

    // Attach a markdown tech spec to the task summary.
    const summaryPanel = page.getByTestId('v2-summary-panel');
    const fileInput = summaryPanel.getByTestId('attachment-file-input');
    await fileInput.setInputFiles({
      name: 'payment-techspec.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# Payment Tech Spec\n\nTokenize card details on the client.\n', 'utf8'),
    });

    const attItem = summaryPanel.getByTestId('attachment-item').filter({ hasText: 'payment-techspec.md' });
    await expect(attItem).toBeVisible({ timeout: 10_000 });

    // Click the attachment to open it rendered in the viewer.
    await attItem.locator('button[data-action="open-attachment"]').click();
    const attViewer = page.getByTestId('attachment-viewer');
    await expect(attViewer).toBeVisible();
    await expect(attViewer.getByTestId('attachment-viewer-name')).toHaveText('payment-techspec.md');
    await expect(attViewer.locator('.markdown-body h1')).toHaveText('Payment Tech Spec');
    await expect(attViewer.getByTestId('attachment-viewer-body')).toContainText('Tokenize card details on the client.');

    // Escape closes the attachment viewer.
    await page.keyboard.press('Escape');
    await expect(attViewer).toHaveCount(0);

    // Open a component on the task board and step with Prev / Next buttons and arrow keys.
    const payCard = page.locator(`[data-testid="v2-component"][data-component-id="${v2.DEMO_IDS.payScreen}"]`);
    await expect(payCard).toBeVisible({ timeout: 15_000 });
    await payCard.locator('button[data-action="open"]').click({ force: true });

    const fullView = page.getByTestId('component-full-view');
    await expect(fullView).toBeVisible();
    await expect(fullView.getByTestId('component-position')).toHaveText('1 / 5');
    await expect(fullView.locator('button[data-action="prev-component"]')).toBeDisabled();
    const firstId = await fullView.getAttribute('data-component-id');

    // Click Next button -> advances to 2 / 5 and changes component.
    await fullView.locator('button[data-action="next-component"]').click();
    await expect(fullView.getByTestId('component-position')).toHaveText('2 / 5');
    const secondId = await fullView.getAttribute('data-component-id');
    expect(secondId).not.toBe(firstId);

    // ArrowRight -> advances to 3 / 5.
    await page.keyboard.press('ArrowRight');
    await expect(fullView.getByTestId('component-position')).toHaveText('3 / 5');

    // ArrowLeft -> returns to 2 / 5, then Prev button -> returns to 1 / 5.
    await page.keyboard.press('ArrowLeft');
    await expect(fullView.getByTestId('component-position')).toHaveText('2 / 5');
    expect(await fullView.getAttribute('data-component-id')).toBe(secondId);

    await fullView.locator('button[data-action="prev-component"]').click();
    await expect(fullView.getByTestId('component-position')).toHaveText('1 / 5');
    expect(await fullView.getAttribute('data-component-id')).toBe(firstId);

    await page.keyboard.press('Escape');
    await expect(fullView).toHaveCount(0);
  } finally {
    await ctx.close();
    await host.stop();
    await app.stop();
    await relay.close();
  }
});
