import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { HostCli, startApp, type Proc } from './peers';

const VERIFY_SHOTS_DIR = process.env.VERIFY_SHOTS_DIR ?? '';

function buildLongMarkdown(): string {
  const tableHeader =
    '| Row ID | Pipeline | Stage | Input Format | Output Format | Retries | Timeout | Owner | Alerting | Status |\n' +
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n';
  const tableRows = Array.from({ length: 8 }, (_, i) =>
    `| ROW-${100 + i} | ingest-batch-${i + 1} | transform | json-lines | parquet-v2 | 3 | 45s | team-data | pagerduty | active |`,
  ).join('\n');

  const sections = Array.from({ length: 12 }, (_, i) =>
    `## Section ${i + 1} · Worker step ${i + 1}\n\n` +
    `This step validates incoming records, enforces schema boundaries, and writes deterministic audit rows so retries remain idempotent across restarts.\n\n` +
    `- Check payload checksum before enqueueing job batch ${i + 1}.\n` +
    `- Record start and finish timestamps on the ledger entry for observability.\n` +
    `- Emit structured metrics when backpressure exceeds the configured threshold.\n`,
  ).join('\n');

  return `# Batch Ingestion End-to-End Spec\n\nOverview of the ingestion pipeline with four diagrams and a wide operational matrix.\n\n## Operations Matrix\n\n${tableHeader}${tableRows}\n\n${sections}`;
}

function seedFixture(folder: string): { taskId: string; mdId: string; diagId: string } {
  const doc = v2.createEpicDoc(
    {
      title: 'Batch Pipeline',
      problem: 'Uploads stall on large files.',
      goal: 'Reliable staged ingestion.',
      limits: 'Keep existing queue.',
      customerVoice: null,
    },
    { id: 'verify-md-resize' },
  );
  const taskId = v2.addTask(doc, { id: 'task-batch', title: 'Staged Upload E2E', goal: 'Upload pipeline', by: 'Dewi', at: 100 });
  v2.addComponent(doc, {
    id: 'c-diag-1',
    task: taskId,
    type: 'diagram',
    title: 'Ingest sequence',
    file: 'ingest-sequence.mmd',
    text: 'flowchart LR\n  Client --> API --> Queue --> Worker --> Store\n',
    by: 'Dewi',
    byAgent: true,
    at: 101,
  });
  const diagId = v2.addComponent(doc, {
    id: 'c-diag-2',
    task: taskId,
    type: 'diagram',
    title: 'Ledger states',
    file: 'ledger-states.mmd',
    text: 'flowchart LR\n  Pending --> Running --> Done\n  Running --> Failed --> Pending\n',
    by: 'Dewi',
    byAgent: true,
    at: 102,
  });
  v2.addComponent(doc, {
    id: 'c-diag-3',
    task: taskId,
    type: 'diagram',
    title: 'Retry backoff',
    file: 'retry-backoff.mmd',
    text: 'flowchart LR\n  Fail1 --> Wait5s --> Fail2 --> Wait30s --> DeadLetter\n',
    by: 'Dewi',
    byAgent: true,
    at: 103,
  });
  v2.addComponent(doc, {
    id: 'c-diag-4',
    task: taskId,
    type: 'diagram',
    title: 'Archive layout',
    file: 'archive-layout.mmd',
    text: 'flowchart LR\n  Batch --> Manifest --> Bucket\n',
    by: 'Dewi',
    byAgent: true,
    at: 104,
  });
  const mdId = v2.addComponent(doc, {
    id: 'c-long-spec',
    task: taskId,
    type: 'markdown',
    title: 'Staged upload end to end',
    file: 'staged-upload.md',
    text: buildLongMarkdown(),
    by: 'Dewi',
    byAgent: true,
    at: 105,
  });
  v2.setSummary(doc, {
    task: taskId,
    goal: 'Reliable staged upload with idempotent ledger rows.',
    decided: ['Use parquet-v2 for archived batches'],
    open: [],
    doneWhen: ['All 4 stages verified in staging'],
    size: 'M',
    by: 'Dewi',
    at: 106,
  });

  const stateDir = join(folder, '.agent-board');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
  return { taskId, mdId, diagId };
}

test('v2 task board: wide markdown with 10-column table, readable first fit, resize at 100% and 40%, reload persistence', async ({ browser }) => {
  const relay: LocalRelay = await startLocalNostrRelay();
  const app: Proc & { url: string } = await startApp();
  const host = new HostCli(relay.url, app.url, 'product', 'Dewi');
  const { mdId, diagId } = seedFixture(host.folder);
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();

  try {
    await host.start();
    await page.goto(host.url);
    await page.getByTestId('show-task-map').click({ timeout: 25_000 });
    await expect(page.getByTestId('epic')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('order-task-1').click();
    await expect(page.getByTestId('v2-task-board')).toBeVisible({ timeout: 15_000 });

    const leftBox = (await page.getByTestId('v2-left-rail').boundingBox())!;
    const rightBox = (await page.getByTestId('v2-right-rail').boundingBox())!;
    const strip = (await page.getByTestId('v2-order-strip').boundingBox())!;

    // 1. First view fits between rails and below order strip at a readable zoom (>= 65%, not 40%).
    await expect.poll(async () => {
      const boxes = await page.locator('[data-testid="v2-component"]').evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top };
        }),
      );
      return boxes.length === 5 && boxes.every((b) => b.left >= leftBox.x + leftBox.width && b.right <= rightBox.x && b.top >= strip.y + strip.height);
    }, { timeout: 15_000 }).toBe(true);

    const zoomText = (await page.getByTestId('task-zoom-fit').textContent())!;
    const zoomPct = Number.parseInt(zoomText, 10);
    expect(zoomPct).toBeGreaterThanOrEqual(65);

    if (VERIFY_SHOTS_DIR) {
      mkdirSync(VERIFY_SHOTS_DIR, { recursive: true });
      await page.screenshot({ path: join(VERIFY_SHOTS_DIR, 'p6-task-after-first-view.png') });
    }

    // 2. Table cells are at least 40px wide on screen (not squashed into 1-letter columns).
    const cellWidths = await page
      .locator(`[data-component-id="${mdId}"] table th, [data-component-id="${mdId}"] table td`)
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    expect(cellWidths.length).toBeGreaterThan(20);
    const minCellW = Math.min(...cellWidths);
    expect(minCellW).toBeGreaterThanOrEqual(40);

    // 3. Resize at ~100% zoom: handle >= 14px on screen, drag changes width & height without moving top-left.
    const zoomInBtn = page.getByTestId('task-zoom-in');
    for (let i = 0; i < 3; i++) {
      const pct = Number.parseInt((await page.getByTestId('task-zoom-fit').textContent())!, 10);
      if (pct >= 95) break;
      await zoomInBtn.click();
    }
    const diagCard = page.locator(`[data-testid="v2-component"][data-component-id="${diagId}"]`);
    const diagHandle = diagCard.getByTestId('component-resize-handle');
    const handleBox100 = (await diagHandle.boundingBox())!;
    expect(handleBox100.width).toBeGreaterThanOrEqual(14);
    expect(handleBox100.height).toBeGreaterThanOrEqual(14);

    const diagBefore100 = (await diagCard.boundingBox())!;
    await page.mouse.move(handleBox100.x + handleBox100.width / 2, handleBox100.y + handleBox100.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox100.x + handleBox100.width / 2 + 100, handleBox100.y + handleBox100.height / 2 + 70, { steps: 6 });
    await page.mouse.up();

    const diagAfter100 = (await diagCard.boundingBox())!;
    expect(diagAfter100.width).toBeGreaterThan(diagBefore100.width + 60);
    expect(diagAfter100.height).toBeGreaterThan(diagBefore100.height + 40);
    expect(Math.abs(diagAfter100.x - diagBefore100.x)).toBeLessThan(3);
    expect(Math.abs(diagAfter100.y - diagBefore100.y)).toBeLessThan(3);

    // 4. Resize at 40% zoom: handle still >= 14px on screen, drag resizes without moving the card.
    const zoomOutBtn = page.getByTestId('task-zoom-out');
    for (let i = 0; i < 10; i++) {
      if (await zoomOutBtn.isDisabled()) break;
      await zoomOutBtn.click();
    }
    expect(await page.getByTestId('task-zoom-fit').textContent()).toBe('40%');

    const handleBox40 = (await diagHandle.boundingBox())!;
    expect(handleBox40.width).toBeGreaterThanOrEqual(14);
    expect(handleBox40.height).toBeGreaterThanOrEqual(14);

    const diagBefore40 = (await diagCard.boundingBox())!;
    await page.mouse.move(handleBox40.x + handleBox40.width / 2, handleBox40.y + handleBox40.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox40.x + handleBox40.width / 2 + 40, handleBox40.y + handleBox40.height / 2 + 30, { steps: 6 });
    await page.mouse.up();

    const diagAfter40 = (await diagCard.boundingBox())!;
    expect(diagAfter40.width).toBeGreaterThan(diagBefore40.width + 25);
    expect(diagAfter40.height).toBeGreaterThan(diagBefore40.height + 18);
    expect(Math.abs(diagAfter40.x - diagBefore40.x)).toBeLessThan(3);
    expect(Math.abs(diagAfter40.y - diagBefore40.y)).toBeLessThan(3);

    if (VERIFY_SHOTS_DIR) {
      await page.screenshot({ path: join(VERIFY_SHOTS_DIR, 'p6-task-after-resize-40pct.png') });
    }

    const expectedSceneW = Math.round(diagAfter40.width / 0.4);
    const expectedSceneH = Math.round(diagAfter40.height / 0.4);

    // 5. Reload and verify the resized dimensions persist.
    await page.reload();
    await expect(page.getByTestId('v2-task-board')).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => Number.parseInt((await page.getByTestId('task-zoom-fit').textContent())!, 10)).toBeGreaterThanOrEqual(65);
    const reloadedZoom = Number.parseInt((await page.getByTestId('task-zoom-fit').textContent())!, 10) / 100;
    const diagReloaded = (await page.locator(`[data-testid="v2-component"][data-component-id="${diagId}"]`).boundingBox())!;
    const reloadedSceneW = Math.round(diagReloaded.width / reloadedZoom);
    const reloadedSceneH = Math.round(diagReloaded.height / reloadedZoom);
    expect(Math.abs(reloadedSceneW - expectedSceneW)).toBeLessThan(15);
    expect(Math.abs(reloadedSceneH - expectedSceneH)).toBeLessThan(15);

    console.log(
      'VERIFY_SUMMARY:',
      JSON.stringify({
        zoomPct,
        minCellW,
        handleBox100: { w: Math.round(handleBox100.width), h: Math.round(handleBox100.height) },
        handleBox40: { w: Math.round(handleBox40.width), h: Math.round(handleBox40.height) },
        expectedSceneW,
        expectedSceneH,
        reloadedSceneW,
        reloadedSceneH,
      }),
    );
  } finally {
    await ctx.close();
    await host.stop();
    await app.stop();
    await relay.close();
  }
});
