import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { HostCli, JoinCli, startApp, type Proc } from './peers';

/**
 * Phase 2 · I1 two-person (+ sales viewer) end-to-end test for agent-board v2, on the demo
 * "Checkout" epic (`v2.demoEpic`, Card form UI at its start: the first Pay screen, with the
 * heading typo "oder", and the 3-D Secure question for Arif open):
 *
 * - Dewi (product, host CLI) + Arif (engineering, joined CLI) + Sari (sales, browser peer).
 * - Brief §7 sequence on task 2 (Card form UI): Sari comments on the Pay screen (pin + thread),
 *   Arif picks it up with their agent and asks for an email field, the scripted agent edits
 *   the component files in Arif's folder and runs `agent-board reply`, change card + Show change
 *   diff, Dewi replies to the thread and marks it a Decision.
 * - Question answered and resolved -> product approves (optional, still in review) ->
 *   1 engineering approves -> Approved.
 * - Typo fix by Arif's agent -> approvals reset -> Still OK shows before/after diff and
 *   re-approves in one click.
 * - Saves framed screenshots `docs/demo/v2-0N-*.png` (set `SHOTS_DIR` to override; defaults to
 *   `docs/demo` in the repo root): the 1440x900 board on the design sample's page, with a caption.
 *
 * Run from apps/web:
 *   ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v2-team.e2e.ts
 */

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));
const DEFAULT_SHOTS_DIR = fileURLToPath(new URL('../../../docs/demo', import.meta.url));
const SHOTS_DIR = process.env.SHOTS_DIR ?? DEFAULT_SHOTS_DIR;
const SIZE = { width: 1440, height: 900 };

const TASK_DIR = '02-card-form-ui';
const COMP_PAY = v2.DEMO_IDS.payScreen;
const COMP_RULES = v2.DEMO_IDS.validationRules;
/** The 3-D Secure question for Arif: thread 1 of Card form UI at its start. */
const THREAD_Q = v2.DEMO_IDS.thread2;

/** The page around each screenshot, from the design sample (agent-board.html). */
const FRAME_CSS =
  'html{background:#f5f4ef;color:#1f1e1d;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}' +
  'body{margin:0;padding:48px;display:inline-block}' +
  '.board h2{margin:0 0 12px;font-size:13px;font-weight:500;color:#6b6a68}' +
  '.board img{display:block;border:0;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.12)}';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** A clean moment: no toast, no focus ring, no hover, nothing animating. */
async function settle(page: Page) {
  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
  await page.mouse.move(SIZE.width - 2, SIZE.height - 2);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  await page.waitForTimeout(400);
}

/** Takes the 1440x900 board and frames it like the design sample page, with a caption. */
async function shot(page: Page, name: string, caption: string) {
  if (!SHOTS_DIR) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  await settle(page);
  const png = await page.screenshot();
  const frame = await page.context().newPage();
  try {
    await frame.setViewportSize({ width: SIZE.width + 96, height: SIZE.height + 160 });
    await frame.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><style>${FRAME_CSS}</style></head><body>` +
        `<section class="board"><h2>${escapeHtml(caption)}</h2>` +
        `<img alt="" width="${SIZE.width}" height="${SIZE.height}" src="data:image/png;base64,${png.toString('base64')}"></section>` +
        `</body></html>`,
    );
    await frame.locator('.board img').evaluate((img: HTMLImageElement) => img.decode());
    await frame.locator('body').screenshot({ path: join(SHOTS_DIR, `${name}.png`) });
  } finally {
    await frame.close();
  }
}

/**
 * Seeds the demo Checkout epic into `<folder>/.agent-board/board.ydoc` before `invite`/`watch`.
 * Its day runs from two hours ago, so every time on the board is in the past. People join for
 * real, so the fixture adds no members.
 */
function seedV2Epic(folder: string): void {
  const base = Date.now() - 2 * 3600_000;
  const doc = v2.demoEpic({
    id: 'v2-e2e-checkout',
    people: false,
    cardFormUi: 'start',
    payScreen: v2.demoPayScreen({ heading: 'Pay for your oder' }),
    time: (h, m, sec = 0) => base + ((h - 9) * 3600 + m * 60 + sec) * 1000,
  });
  const stateDir = join(folder, '.agent-board');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
}

/**
 * Scripted v2 engineering agent: runs `agent-board wait` on Arif's folder, edits the mirrored
 * component files when a `MESSAGE FOR AGENT` arrives, and runs `agent-board reply`.
 */
class ScriptedV2Agent {
  private stopped = false;
  private waitProc: ChildProcess | undefined;
  private loop: Promise<void> | undefined;
  readonly log: string[] = [];
  private readonly handled = new Set<string>();

  constructor(
    private readonly folder: string,
    private readonly env: Record<string, string>,
  ) {}

  start() {
    this.loop = this.run();
  }

  private waitOnce(): Promise<{ code: number; out: string }> {
    return new Promise((ok) => {
      const child = spawn(process.execPath, [BIN, 'wait', this.folder, '--timeout', '15s'], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, ...this.env },
      });
      this.waitProc = child;
      let out = '';
      child.stdout!.on('data', (d) => (out += d));
      child.stderr!.on('data', (d) => (out += d));
      child.once('exit', (code) => {
        if (this.waitProc === child) this.waitProc = undefined;
        ok({ code: code ?? 1, out });
      });
    });
  }

  private reply(threadId: string, text: string) {
    execFileSync(process.execPath, [BIN, 'reply', this.folder, '--thread', threadId, text], {
      env: { ...process.env, ...this.env },
      encoding: 'utf8',
    });
  }

  private async waitForDocText(componentId: string, needle: string, timeoutMs = 15_000) {
    const docFile = join(this.folder, '.agent-board', 'board.ydoc');
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      try {
        const doc = new Y.Doc();
        Y.applyUpdate(doc, readFileSync(docFile));
        const s = v2.readEpic(doc);
        const comp = s.components.find((c) => c.id === componentId);
        const head = comp ? s.versions[comp.head] : undefined;
        doc.destroy();
        if (head && head.text.includes(needle)) return;
      } catch {
        // retry while board.ydoc is being written
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`Timed out waiting for ${componentId} to contain "${needle}" in board.ydoc\nArif CLI log:\n${arifCli?.out() ?? ''}\nHost CLI log:\n${host?.out() ?? ''}`);
  }

  private async run() {
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    while (!this.stopped) {
      const { code, out } = await this.waitOnce();
      if (this.stopped) return;
      if (code !== 0) {
        await sleep(250);
        continue;
      }
      this.log.push(out);
      // Every "MESSAGE FOR AGENT" block; old requests on the demo board (other tasks) are not ours.
      // A queued request is printed as "1 of 2 · MESSAGE FOR AGENT …" (a retry adds " (retry)").
      const blocks = out
        .split(/\n(?=(?:\d+ of \d+(?: \(retry\))? · )?MESSAGE FOR AGENT )/)
        .map((x) => x.replace(/^\d+ of \d+(?: \(retry\))? · /, ''))
        .filter((x) => x.startsWith('MESSAGE FOR AGENT '));
      for (const block of blocks) {
        const header = /^MESSAGE FOR AGENT in task \d+ \("[^"]+"\), thread #\d+ \(([^)]+)\)\n {2}(.*)/.exec(block);
        if (!header) continue;
        const threadId = header[1]!;
        const request = header[2]!;
        const key = `${threadId}\n${request}`;
        if (this.handled.has(key)) continue;
        this.handled.add(key);
        const payPath = join(this.folder, TASK_DIR, 'pay-screen.html');
        const rulesPath = join(this.folder, TASK_DIR, 'validation-rules.md');

        if (/email field/i.test(request)) {
          const payNow = readFileSync(payPath, 'utf8');
          if (!payNow.includes('Email for your receipt')) {
            writeFileSync(
              payPath,
              payNow.replace(
                '  <div class="grow">',
                '  <label>Email for your receipt <small>guests only</small> <input type="email" placeholder="you@example.com" data-required="guest"></label>\n  <div class="grow">',
              ),
            );
          }
          const rulesNow = readFileSync(rulesPath, 'utf8');
          if (!rulesNow.includes('Email: required')) {
            writeFileSync(rulesPath, rulesNow.replace('- Errors show', '- Email: required for guests only\n- Errors show'));
          }
          await this.waitForDocText(COMP_PAY, 'Email for your receipt');
          await this.waitForDocText(COMP_RULES, 'Email: required for guests only');
          this.reply(threadId, 'Done. I changed 2 components.');
        } else if (/typo/i.test(request)) {
          const payNow = readFileSync(payPath, 'utf8');
          writeFileSync(payPath, payNow.replace('Pay for your oder', 'Pay for your order'));
          await this.waitForDocText(COMP_PAY, 'Pay for your order');
          this.reply(threadId, 'Fixed the typo in the heading.');
        }
      }
    }
  }

  async stop() {
    this.stopped = true;
    this.waitProc?.kill('SIGTERM');
    await this.loop;
  }
}

test.use({
  viewport: SIZE,
  launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] },
});

let relay: LocalRelay;
let app: Proc & { url: string };
let host: HostCli;
let arifCli: JoinCli;
let agent: ScriptedV2Agent;
const extraContexts: BrowserContext[] = [];
const pageErrors: string[] = [];

test.afterEach(async () => {
  await agent?.stop();
  for (const ctx of extraContexts) await ctx.close();
  extraContexts.length = 0;
  await arifCli?.stop();
  await host?.stop();
  await app?.stop();
  await relay?.close();
});

test('v2 team e2e: comment pin, claim, scripted agent edit + reply, decision, approve, typo -> Still OK', async ({ page, browser }) => {
  test.setTimeout(180_000);

  relay = await startLocalNostrRelay();
  app = await startApp();
  host = new HostCli(relay.url, `${app.url}/`, 'product', 'Dewi');
  mkdirSync(host.folder, { recursive: true });
  seedV2Epic(host.folder);
  await host.start();

  const setRelays = (url: string) => {
    if (window === window.top) localStorage.setItem('agent-board:relays', url);
  };
  await page.context().addInitScript(setRelays, relay.url);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(host.url).origin });
  page.on('pageerror', (e) => pageErrors.push(`Dewi: ${e.message}`));

  const openBrowser = async (name: string): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: SIZE });
    await ctx.addInitScript(setRelays, relay.url);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => pageErrors.push(`${name}: ${e.message}`));
    extraContexts.push(ctx);
    return p;
  };

  // Product (Dewi) opens her CLI-served board. It is not shared yet.
  await page.goto(host.url);
  await page.getByTestId('show-task-map').click({ timeout: 25_000 });
  await expect(page.getByTestId('epic')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId('epic-title')).toHaveText('Checkout');

  // Dewi shares the board from the Invite popover (no CLI command) and copies the link.
  await page.getByTestId('invite-button').click();
  const invitePop = page.getByTestId('invite-pop');
  await expect(invitePop).toHaveAttribute('data-step', 'share');
  await invitePop.getByTestId('share-board').click();
  await expect(invitePop).toHaveAttribute('data-step', 'invite', { timeout: 20_000 });
  const linkField = invitePop.getByTestId('invite-link');
  await expect(linkField).not.toHaveValue('');
  expect((await linkField.inputValue()).startsWith(`${app.url}/#`)).toBe(true);
  const linkCopy = invitePop.locator('.invite').first().getByTestId('copy');
  await linkCopy.click();
  await expect(linkCopy).toHaveText('Copied');
  const boardLink = await page.evaluate(() => navigator.clipboard.readText());
  expect(boardLink).toBe(await linkField.inputValue());

  // Engineering (Arif) joins with the copied link; Dewi lets him in from the same popover.
  arifCli = new JoinCli(relay.url, 'Arif', 'engineering');
  await arifCli.join(boardLink);
  const arifRequest = invitePop.locator('[data-testid="join-request"][data-name="Arif"]');
  await expect(arifRequest).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('invite-waiting-count')).toHaveText('1');
  await expect(arifRequest.getByTestId('join-code')).toHaveText(/\d{3}/);
  await arifRequest.getByRole('button', { name: 'Let in' }).click();
  await expect.poll(() => arifCli.out(), { timeout: 25_000 }).toContain("You're in");
  await expect(arifRequest).toHaveCount(0);

  // A personal invite for Sales (Sari), made in the popover.
  await invitePop.getByTestId('ticket-name').fill('Sari');
  await invitePop.getByRole('radio', { name: 'Sales' }).check();
  await invitePop.getByTestId('ticket-make').click();
  const sariLink = await invitePop.getByTestId('ticket-link').inputValue();
  expect(sariLink.startsWith(`${app.url}/#`)).toBe(true);
  await expect(invitePop.locator('[data-testid="open-ticket"][data-name="Sari"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(invitePop).toHaveCount(0);

  const arifPage = await openBrowser('Arif');
  const sariPage = await openBrowser('Sari');

  await arifPage.goto(arifCli.url);
  await expect(arifPage.getByTestId('epic')).toBeVisible({ timeout: 25_000 });
  await arifPage.getByTestId('show-task-map').click({ timeout: 25_000 });

  await sariPage.goto(sariLink);
  await expect(sariPage.getByTestId('epic')).toBeVisible({ timeout: 30_000 });
  await sariPage.getByTestId('show-task-map').click({ timeout: 25_000 });

  // The epic board: the task map branches at 1 and joins at 4 (2 and 3 before 4).
  await expect(page.getByTestId('order-task-5')).toBeVisible({ timeout: 15_000 });
  await shot(page, 'v2-01-epic-board', 'v2 · Epic board: dashboard + task map');

  // The map zooms on its own: ⌘/Ctrl + = and Ctrl + wheel over the map change only the map, the
  // dashboard and the chat keep their size; the percent button fits the map again.
  {
    const mapView = page.getByTestId('task-map-view');
    const dashBefore = (await page.getByTestId('epic-dashboard').boundingBox())!;
    const zoomBefore = Number(await mapView.getAttribute('data-zoom'));
    const dprBefore = await page.evaluate(() => window.devicePixelRatio);
    await page.keyboard.press('ControlOrMeta+Equal');
    await expect.poll(async () => Number(await mapView.getAttribute('data-zoom'))).toBeGreaterThan(zoomBefore);
    const mapBox = (await mapView.boundingBox())!;
    await page.mouse.move(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Control');
    const dashAfter = (await page.getByTestId('epic-dashboard').boundingBox())!;
    expect(dashAfter.width).toBeCloseTo(dashBefore.width, 0);
    expect(dashAfter.x).toBeCloseTo(dashBefore.x, 0);
    expect(await page.evaluate(() => window.devicePixelRatio)).toBe(dprBefore);
    await page.getByTestId('map-zoom-fit').click();
    await expect.poll(async () => Number(await mapView.getAttribute('data-zoom'))).toBeCloseTo(zoomBefore, 2);
  }

  // Start Arif's scripted v2 agent once Arif's CLI has mirrored the folder.
  await expect
    .poll(() => {
      try {
        return readFileSync(join(arifCli.folder, TASK_DIR, 'pay-screen.html'), 'utf8');
      } catch {
        return '';
      }
    }, { timeout: 25_000 })
    .toContain('Pay for your oder');

  agent = new ScriptedV2Agent(arifCli.folder, { AGENT_BOARD_HOME: arifCli.home, AGENT_BOARD_RELAYS: relay.url });
  agent.start();

  // --- 1. All three open Task 2 ("Card form UI").
  for (const p of [page, arifPage, sariPage]) {
    await p.getByTestId('order-task-2').click();
    await expect(p.getByTestId('v2-task-board')).toBeVisible({ timeout: 15_000 });
  }
  await expect(page.getByTestId('task-status-chip')).toBeVisible();
  // Summary and approvals in the left panel, threads on the right; the first view shows every
  // component between them, with nothing covering it.
  await expect(page.getByTestId('v2-left-rail').getByTestId('v2-summary-panel')).toBeVisible();
  await expect(page.getByTestId('v2-right-rail').getByTestId('v2-threads-list')).toBeVisible();
  {
    const leftBox = (await page.getByTestId('v2-left-rail').boundingBox())!;
    const rightBox = (await page.getByTestId('v2-right-rail').boundingBox())!;
    const strip = (await page.getByTestId('v2-order-strip').boundingBox())!;
    await expect.poll(async () => {
      const boxes = await page.locator('[data-testid="v2-component"]').evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top };
        }),
      );
      return boxes.length > 0 && boxes.every((b) => b.left >= leftBox.x + leftBox.width && b.right <= rightBox.x && b.top >= strip.y + strip.height);
    }, { timeout: 15_000 }).toBe(true);
  }
  await shot(page, 'v2-02-task-board', 'v2 · Task board: summary left, components, threads right');

  // --- 2. Brief §7: Sari (sales) clicks Pay screen, under the card fields at the right edge (where
  // the email field will go), to start a thread. The pin's point lands on that spot.
  const sariPaySurface = sariPage.locator(`[data-testid="v2-component"][data-component-id="${COMP_PAY}"] [data-testid="component-surface"]`);
  await expect(sariPaySurface).toBeVisible({ timeout: 15_000 });
  const box = (await sariPaySurface.boundingBox())!;
  await sariPaySurface.click({ position: { x: Math.round(box.width * 0.95), y: Math.round(box.height * 0.5) } });
  await expect(sariPage.getByTestId('draft-thread-panel')).toBeVisible();
  await sariPage.getByTestId('draft-composer-input').fill('Customers ask this a lot: can guests get the receipt by email?');
  await sariPage.getByTestId('draft-composer-send').click();
  await expect(sariPage.getByTestId('thread-panel')).toBeVisible({ timeout: 15_000 });
  await expect(sariPage.getByTestId('claim-bar')).toContainText('Nobody has it yet');
  const sariThread = (await sariPage.getByTestId('thread-panel').getAttribute('data-thread-id'))!;
  expect(sariThread).toBeTruthy();
  await shot(sariPage, 'v2-03-comment-pin', 'v2 · A comment opens a thread');

  // --- 3. Arif picks up Sari's thread and asks their agent.
  const arifNewPin = arifPage.locator(`[data-testid="thread-pin"][data-thread-id="${sariThread}"]`);
  await expect(arifNewPin).toBeVisible({ timeout: 25_000 });
  await arifNewPin.click();
  await expect(arifPage.getByTestId('thread-panel')).toBeVisible();
  await arifPage.getByTestId('claim-pickup').click();
  await expect(arifPage.getByTestId('claim-bar')).toContainText('Arif has this', { timeout: 15_000 });
  await expect(arifPage.getByTestId('thread-system-line')).toContainText('Arif picked this up');

  await arifPage.getByTestId('to-agent').click();
  await arifPage.getByTestId('composer-input').fill('Add an email field for guests, under the card fields. Update the rules too.');
  await arifPage.getByTestId('composer-send').click();

  // Agent-working placeholder appears right away and clears once the agent's reply lands.
  await expect(arifPage.getByTestId('agent-typing')).toBeVisible({ timeout: 5_000 });

  // Scripted agent edits pay-screen.html + validation-rules.md and runs `agent-board reply`.
  await expect(arifPage.getByTestId('change-card')).toBeVisible({ timeout: 30_000 });
  await expect(arifPage.getByTestId('agent-typing')).toHaveCount(0);
  await expect(arifPage.getByTestId('change-card')).toContainText('Pay screen');
  await expect(arifPage.getByTestId('change-card')).toContainText('Validation rules');

  // Show change diff
  await arifPage.getByTestId('change-show').click();
  await expect(arifPage.getByTestId('change-diff')).toContainText('Email for your receipt');
  await shot(arifPage, 'v2-04-change-card', "v2 · The agent's change");

  // --- 4. Dewi (product) replies to the thread (not to an agent) and marks it a Decision.
  const dewiPin = page.locator(`[data-testid="thread-pin"][data-thread-id="${sariThread}"]`);
  await expect(dewiPin).toBeVisible({ timeout: 25_000 });
  await dewiPin.click();
  await expect(page.getByTestId('change-card')).toBeVisible({ timeout: 25_000 });
  await page.getByTestId('composer-input').fill('Required only for guests, please. Logged-in buyers already have an email.');
  await page.getByTestId('composer-send').click();
  await expect(page.getByTestId('thread-messages')).toContainText('Required only for guests, please.');

  await page.getByTestId('type-decision').click();
  await page.getByTestId('decision-input').fill("Guests give an email for the receipt. Logged-in buyers don't.");
  await page.getByTestId('decision-save').click();
  await expect(page.getByTestId('decision-box')).toContainText('Added to the task summary');
  await shot(page, 'v2-05-decision', 'v2 · A decision');
  await page.getByTestId('thread-close').click();

  // --- 5. Open question blocks approval; Arif answers and resolves it; engineering approval is required, product optional.
  await expect(page.getByTestId('slot-reason-product')).toContainText('Next: answer 1 question');

  await arifPage.getByTestId('thread-close').click();
  const arifQuestionPin = arifPage.locator(`[data-testid="thread-pin"][data-thread-id="${THREAD_Q}"]`);
  await arifQuestionPin.click();
  await arifPage.getByTestId('composer-input').fill('Opens in a popup on the cart screen.');
  await arifPage.getByTestId('composer-send').click();
  await arifPage.getByTestId('thread-resolve').click();
  await arifPage.getByTestId('thread-close').click();

  await expect(page.locator('[data-approval-slot="engineering"]')).toHaveAttribute('data-required', 'true');
  await expect(page.getByTestId('slot-need-product')).toContainText('optional');

  // Dewi approves the optional Product slot: it shows, but the task still waits for engineering.
  const prodApprove = page.locator('[data-approval-slot="product"] button[data-action="approve"]');
  await expect(prodApprove).toBeEnabled({ timeout: 25_000 });
  await prodApprove.click();
  await expect(page.locator('[data-approval-slot="product"]')).toHaveAttribute('data-slot-state', 'approved');
  await expect(page.getByTestId('task-status-chip')).toContainText('In review · 0 of 1');

  // Arif approves the Engineering slot: that alone approves the task.
  const engApprove = arifPage.locator('[data-approval-slot="engineering"] button[data-action="approve"]');
  await expect(engApprove).toBeEnabled({ timeout: 25_000 });
  await engApprove.click();

  await expect(page.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await expect(arifPage.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await shot(page, 'v2-06-approved', 'v2 · Approved');

  // --- 6. Typo fix by Arif's agent -> approvals reset -> Still OK diff & re-approve.
  await arifNewPin.click();
  await arifPage.getByTestId('to-agent').click();
  await arifPage.getByTestId('composer-input').fill('Fix the typo in the Pay screen heading.');
  await arifPage.getByTestId('composer-send').click();
  await arifPage.getByTestId('thread-close').click();

  // Approvals reset and Still OK diff appears on both browsers
  const prodStillOk = page.locator('[data-approval-slot="product"] button[data-action="still-ok"]');
  await expect(prodStillOk).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('still-ok-diff').first()).toContainText('Pay for your oder');
  await expect(page.getByTestId('still-ok-diff').first()).toContainText('Pay for your order');
  await shot(page, 'v2-07-still-ok', 'v2 · A change resets approvals: Still OK');

  // One-click Still OK: product's is optional, engineering's re-approves the task.
  await prodStillOk.click();
  await expect(page.getByTestId('task-status-chip')).toContainText('In review · 0 of 1');
  const engStillOk = arifPage.locator('[data-approval-slot="engineering"] button[data-action="still-ok"]');
  await expect(engStillOk).toBeVisible({ timeout: 25_000 });
  await engStillOk.click();

  await expect(page.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await expect(arifPage.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await shot(page, 'v2-08-reapproved', 'v2 · Approved again');

  // --- 7. M0: Dewi edits the summary by hand -> header shows "Edited by Dewi", Arif sees a field-level summary diff in Still OK.
  await expect(page.getByTestId('summary-byline')).toContainText("Draft by Dewi's agent");
  await page.locator('button[data-action="edit-summary"]').click();
  const goalField = page.locator('form[data-testid="summary-edit-form"] textarea[name="goal"]');
  await goalField.fill('The buyer pays by card on the cart screen, with guest email receipt.');
  await page.locator('form[data-testid="summary-edit-form"] button[type="submit"]').click();
  await expect(page.getByTestId('summary-byline')).toContainText('Edited by Dewi');

  const arifSummaryDiff = arifPage.locator('[data-approval-slot="engineering"] [data-testid="still-ok-summary-diff"]');
  await expect(arifSummaryDiff).toBeVisible({ timeout: 25_000 });
  await expect(arifSummaryDiff).toContainText('Summary · Goal');
  await expect(arifSummaryDiff).toContainText('with guest email receipt.');
  await arifPage.locator('[data-approval-slot="engineering"] button[data-action="still-ok"]').click();
  await expect(arifPage.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });

  expect(pageErrors).toEqual([]);
});
