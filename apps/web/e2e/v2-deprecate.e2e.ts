import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { HostCli, startApp, type Proc } from './peers';

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));

/** Seeds the demo Checkout epic into `<folder>/.agent-board/board.ydoc`. */
function seedDemo(folder: string) {
  const doc = v2.demoEpic();
  const s = v2.readEpic(doc);
  const number = (id: string) => s.tasks.find((t) => t.id === id)!.number;
  const stateDir = join(folder, '.agent-board');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
  return { refund: number(v2.DEMO_IDS.tasks.refund), receipt: number(v2.DEMO_IDS.tasks.receipt) };
}

/** Every `DEPRECATED.md` under the folder (task folders of the mirror), relative paths. */
function markers(folder: string): string[] {
  return (readdirSync(folder, { recursive: true }) as string[]).filter((p) => p.replace(/\\/g, '/').endsWith('/DEPRECATED.md'));
}

test('v2 deprecate: card menu -> dialog, hidden by default, Show deprecated toggle, DEPRECATED.md marker, CLI restore', async ({ browser }) => {
  const relay: LocalRelay = await startLocalNostrRelay();
  const app: Proc & { url: string } = await startApp();
  const host = new HostCli(relay.url, app.url, 'product', 'Product lead');
  const n = seedDemo(host.folder);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const refundCard = page.getByTestId(`task-card-${v2.DEMO_IDS.tasks.refund}`);

  try {
    await host.start();
    await page.goto(host.url);
    await page.getByTestId('show-task-map').click({ timeout: 25_000 });
    await expect(page.getByTestId('epic')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('progress-label')).toHaveText('1 of 5 tasks approved');
    await expect(page.getByTestId('show-deprecated')).toHaveCount(0);

    // Deprecate Refund from its card menu, replaced by Receipt, links moved.
    await page.getByTestId(`task-menu-${n.refund}`).click();
    await page.getByTestId(`task-menu-deprecate-${n.refund}`).click();
    const dialog = page.getByTestId('deprecate-dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('deprecate-reason').fill('Split into smaller tasks');
    await dialog.getByTestId(`deprecate-replacement-${n.receipt}`).check();
    await expect(dialog.getByTestId('deprecate-move-links')).toBeChecked();
    await dialog.getByTestId('deprecate-confirm').click();
    await expect(dialog).toHaveCount(0);

    // Hidden by default: card, order entry and the count.
    await expect(refundCard).toHaveCount(0);
    await expect(page.getByTestId(`order-task-${n.refund}`)).toHaveCount(0);
    await expect(page.getByTestId('progress-label')).toHaveText('1 of 4 tasks approved');

    // The toggle shows it greyed, with its note.
    const toggle = page.getByTestId('show-deprecated');
    await expect(toggle).toHaveText(/Show deprecated \(1\)/);
    await toggle.locator('input').check();
    await expect(refundCard).toBeVisible();
    const note = page.getByTestId(`deprecated-note-${n.refund}`);
    await expect(note).toContainText('Split into smaller tasks');
    await expect(note.getByTestId(`deprecated-replacement-${n.receipt}`)).toBeVisible();

    // The folder mirror keeps the task folder and writes the marker.
    await expect.poll(() => markers(host.folder), { timeout: 15_000 }).toHaveLength(1);
    const marker = readFileSync(join(host.folder, markers(host.folder)[0]!), 'utf8');
    expect(marker).toContain('Split into smaller tasks');

    // Restore from the CLI while the board runs (through the inbox).
    const out = execFileSync(process.execPath, [BIN, 'restore', host.folder, `#${n.refund}`], {
      env: { ...process.env, AGENT_BOARD_HOME: host.home, AGENT_BOARD_RELAYS: relay.url },
      encoding: 'utf8',
    });
    expect(out).toContain(`Restored task ${n.refund}`);
    await expect(page.getByTestId('show-deprecated')).toHaveCount(0, { timeout: 15_000 });
    await expect(refundCard).toBeVisible();
    await expect(page.getByTestId('progress-label')).toHaveText('1 of 5 tasks approved');
    await expect.poll(() => markers(host.folder), { timeout: 15_000 }).toHaveLength(0);
    expect(existsSync(host.folder)).toBe(true);
  } finally {
    await ctx.close();
    await host.stop();
    await app.stop();
    await relay.close();
  }
});
