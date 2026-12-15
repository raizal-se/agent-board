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
 * Phase 2 · I1 two-person (+ sales viewer) end-to-end test for agent-board v2:
 *
 * - Raizal (product, host CLI) + Arif (engineering, joined CLI) + Sari (sales, browser peer).
 * - Brief §7 sequence: Sari comments on Pay screen (pin + thread), Arif picks it up with his
 *   agent, asks his agent to add an email field, scripted agent edits component files in Arif's
 *   folder and runs `agent-board reply`, change card + Show change diff, Raizal replies to the
 *   thread and marks it a Decision.
 * - Question answered -> 1 product + 1 engineering approve -> Approved.
 * - Typo fix by Arif's agent -> approvals reset -> Still OK shows before/after diff and
 *   re-approves in one click.
 * - Saves screenshots `docs/demo/v2-0N-*.png` (set `SHOTS_DIR` to override; defaults to
 *   `docs/demo` in the repo root).
 *
 * Run from apps/web:
 *   ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v2-team.e2e.ts
 */

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));
const DEFAULT_SHOTS_DIR = fileURLToPath(new URL('../../../docs/demo', import.meta.url));
const SHOTS_DIR = process.env.SHOTS_DIR ?? DEFAULT_SHOTS_DIR;
const SIZE = { width: 1440, height: 900 };

const TASK_UI = 'task-ui';
const COMP_PAY = 'c-pay-screen';
const COMP_RULES = 'c-validation-rules';
const THREAD_Q = 'th-ui-q1';

const PAY_V1 = `<main class="pay">
  <h1>Pay for your oder</h1>
  <p class="row"><span>2 items</span><b>€48.00</b></p>
  <label>Card number <input placeholder="1234 1234 1234 1234"></label>
  <button>Pay €48.00</button>
</main>
`;

const RULES_V1 = `# Validation

- Card number: check while typing
- Expiry: not in the past
- Errors show under the field, in words
`;

async function shot(page: Page, name: string) {
  if (!SHOTS_DIR) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(SHOTS_DIR, `${name}.png`) });
}

/** Seeds a fresh v2 epic Y.Doc into `<folder>/.agent-board/board.ydoc` before `invite`/`watch`. */
function seedV2Epic(folder: string): void {
  const doc = v2.createEpicDoc(
    {
      title: 'Checkout',
      problem: 'Paying takes three pages, and guests get no receipt.',
      goal: 'A buyer pays by card on one screen and gets a receipt.',
      limits: 'No new payment provider.',
      customerVoice: { text: 'Customers ask for a receipt by email, also when they pay as a guest.', by: 'Sari', at: Date.now() - 60_000 },
    },
    { id: 'v2-e2e-checkout' },
  );
  const t0 = Date.now() - 50_000;
  doc.transact(() => {
    v2.addTask(doc, {
      id: TASK_UI,
      title: 'Card form UI',
      goal: 'The buyer pays by card on the cart screen, without a new page.',
      by: 'Raizal',
      at: t0,
    });
    v2.addComponent(doc, {
      id: COMP_PAY,
      versionId: 'v-pay-1',
      task: TASK_UI,
      type: 'page',
      title: 'Pay screen',
      file: 'pay-screen.html',
      text: PAY_V1,
      by: 'Raizal',
      byAgent: true,
      at: t0 + 1000,
    });
    v2.addComponent(doc, {
      id: COMP_RULES,
      versionId: 'v-rules-1',
      task: TASK_UI,
      type: 'markdown',
      title: 'Validation rules',
      file: 'validation-rules.md',
      text: RULES_V1,
      by: 'Raizal',
      byAgent: true,
      at: t0 + 2000,
    });
    v2.setSummary(doc, {
      task: TASK_UI,
      goal: 'The buyer pays by card on the cart screen, without a new page.',
      decided: ['No saved cards in this version'],
      open: ['Does 3-D Secure open in a popup or a new page?'],
      doneWhen: ['Pays on the cart screen', 'Errors show under the field'],
      size: 'M',
      by: 'Raizal',
      at: t0 + 3000,
    });
    v2.addThread(doc, {
      id: THREAD_Q,
      messageId: 'm-q-1',
      task: TASK_UI,
      component: COMP_PAY,
      anchor: { x: 0.72, y: 0.78, label: 'Pay button' },
      type: 'question',
      to: { person: 'Arif' },
      by: 'Raizal',
      text: 'Does 3-D Secure open in a popup or a new page?',
      at: t0 + 4000,
    });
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
      const header = /MESSAGE FOR AGENT in task \d+ \("[^"]+"\), thread #\d+ \(([^)]+)\)/.exec(out);
      if (!header) continue;
      const threadId = header[1]!;
      const payPath = join(this.folder, '01-card-form-ui', 'pay-screen.html');
      const rulesPath = join(this.folder, '01-card-form-ui', 'validation-rules.md');

      if (/email field/i.test(out)) {
        const payNow = readFileSync(payPath, 'utf8');
        const payNext = payNow.replace(
          '  <button>',
          '  <label>Email for your receipt <input type="email" placeholder="you@example.com" data-required="guest"></label>\n  <button>',
        );
        writeFileSync(payPath, payNext);
        const rulesNow = readFileSync(rulesPath, 'utf8');
        writeFileSync(rulesPath, rulesNow.replace('- Errors show', '- Email: required for guests only\n- Errors show'));
        await this.waitForDocText(COMP_PAY, 'Email for your receipt');
        await this.waitForDocText(COMP_RULES, 'Email: required for guests only');
        this.reply(threadId, 'Done. I changed 2 components.');
      } else if (/typo/i.test(out)) {
        const payNow = readFileSync(payPath, 'utf8');
        writeFileSync(payPath, payNow.replace('Pay for your oder', 'Pay for your order'));
        await this.waitForDocText(COMP_PAY, 'Pay for your order');
        this.reply(threadId, 'Fixed the typo in the heading.');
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
  host = new HostCli(relay.url, `${app.url}/`, 'product');
  mkdirSync(host.folder, { recursive: true });
  seedV2Epic(host.folder);
  host.invite();
  await host.start();

  arifCli = new JoinCli(relay.url, 'Arif', 'engineering');
  await arifCli.join(host.inviteFor('Arif', 'engineering'));
  await expect.poll(() => host.out(), { timeout: 25_000 }).toContain('Arif joined with an invite from Raizal.');

  const setRelays = (url: string) => {
    if (window === window.top) localStorage.setItem('agent-board:relays', url);
  };
  await page.context().addInitScript(setRelays, relay.url);
  page.on('pageerror', (e) => pageErrors.push(`Raizal: ${e.message}`));

  const openBrowser = async (name: string): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: SIZE });
    await ctx.addInitScript(setRelays, relay.url);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => pageErrors.push(`${name}: ${e.message}`));
    extraContexts.push(ctx);
    return p;
  };

  const arifPage = await openBrowser('Arif');
  const sariPage = await openBrowser('Sari');

  // Product (Raizal) and Engineering (Arif) open their CLI-served boards; Sales (Sari) opens her invite link.
  await page.goto(host.url);
  await expect(page.getByTestId('epic')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId('epic-title')).toHaveText('Checkout');

  await arifPage.goto(arifCli.url);
  await expect(arifPage.getByTestId('epic')).toBeVisible({ timeout: 25_000 });

  await sariPage.goto(host.inviteFor('Sari', 'sales'));
  await expect(sariPage.getByTestId('epic')).toBeVisible({ timeout: 30_000 });

  await shot(page, 'v2-01-epic-board');

  // Start Arif's scripted v2 agent once Arif's CLI has mirrored the folder.
  await expect
    .poll(() => {
      try {
        return readFileSync(join(arifCli.folder, '01-card-form-ui', 'pay-screen.html'), 'utf8');
      } catch {
        return '';
      }
    }, { timeout: 25_000 })
    .toContain('Pay for your oder');

  agent = new ScriptedV2Agent(arifCli.folder, { AGENT_BOARD_HOME: arifCli.home, AGENT_BOARD_RELAYS: relay.url });
  agent.start();

  // --- 1. All three open Task 1 ("Card form UI").
  for (const p of [page, arifPage, sariPage]) {
    await p.getByTestId('order-task-1').click();
    await expect(p.getByTestId('v2-task-board')).toBeVisible({ timeout: 15_000 });
  }
  await shot(page, 'v2-02-task-board');

  // --- 2. Brief §7: Sari (sales) clicks Pay screen to create a comment pin + thread.
  const sariPaySurface = sariPage.locator(`[data-testid="v2-component"][data-component-id="${COMP_PAY}"] [data-testid="component-surface"]`);
  await expect(sariPaySurface).toBeVisible({ timeout: 15_000 });
  await sariPaySurface.click({ position: { x: 120, y: 120 } });
  await expect(sariPage.getByTestId('draft-thread-panel')).toBeVisible();
  await sariPage.getByTestId('draft-composer-input').fill('Customers ask this a lot: can guests get the receipt by email?');
  await sariPage.getByTestId('draft-composer-send').click();
  await expect(sariPage.getByTestId('thread-panel')).toBeVisible({ timeout: 15_000 });
  await shot(sariPage, 'v2-03-comment-pin');

  // --- 3. Arif picks up the new thread (#2, since #1 is the open question) and asks his agent.
  const arifNewPin = arifPage.locator('[data-testid="thread-pin"]').filter({ hasText: '2' });
  await expect(arifNewPin).toBeVisible({ timeout: 25_000 });
  await arifNewPin.click();
  await expect(arifPage.getByTestId('thread-panel')).toBeVisible();
  await arifPage.getByTestId('claim-pickup').click();
  await expect(arifPage.getByTestId('claim-bar')).toContainText('Arif has this', { timeout: 15_000 });
  await expect(arifPage.getByTestId('thread-system-line')).toContainText('Arif picked this up');

  await arifPage.getByTestId('to-agent').click();
  await arifPage.getByTestId('composer-input').fill('Add an email field for guests, under the card fields. Update the rules too.');
  await arifPage.getByTestId('composer-send').click();

  // Scripted agent edits pay-screen.html + validation-rules.md and runs `agent-board reply`.
  await expect(arifPage.getByTestId('change-card')).toBeVisible({ timeout: 30_000 });
  await expect(arifPage.getByTestId('change-card')).toContainText('Pay screen');
  await expect(arifPage.getByTestId('change-card')).toContainText('Validation rules');

  // Show change diff
  await arifPage.getByTestId('change-show').click();
  await expect(arifPage.getByTestId('change-diff')).toContainText('Email for your receipt');
  await shot(arifPage, 'v2-04-change-card');

  // --- 4. Raizal (product) replies to the thread (not to an agent) and marks it a Decision.
  const raizalPin2 = page.locator('[data-testid="thread-pin"]').filter({ hasText: '2' });
  await expect(raizalPin2).toBeVisible({ timeout: 25_000 });
  await raizalPin2.click();
  await expect(page.getByTestId('change-card')).toBeVisible({ timeout: 25_000 });
  await page.getByTestId('composer-input').fill('Required only for guests, please.');
  await page.getByTestId('composer-send').click();
  await expect(page.getByTestId('thread-messages')).toContainText('Required only for guests, please.');

  await page.getByTestId('type-decision').click();
  await page.getByTestId('decision-input').fill("Guests give an email for the receipt. Logged-in buyers don't.");
  await page.getByTestId('decision-save').click();
  await expect(page.getByTestId('decision-box')).toContainText('Added to the task summary');
  await shot(page, 'v2-05-decision');
  await page.getByTestId('thread-close').click();

  // --- 5. Open question blocks approval; Arif answers and resolves it; 1 product + 1 engineering approve.
  await expect(page.getByTestId('slot-reason-product')).toContainText('Next: answer 1 question');

  await arifPage.getByTestId('thread-close').click();
  const arifQuestionPin = arifPage.locator(`[data-testid="thread-pin"][data-thread-id="${THREAD_Q}"]`);
  await arifQuestionPin.click();
  await arifPage.getByTestId('composer-input').fill('Opens in a popup on the cart screen.');
  await arifPage.getByTestId('composer-send').click();
  await arifPage.getByTestId('thread-resolve').click();
  await arifPage.getByTestId('thread-close').click();

  // Raizal approves Product slot; Arif approves Engineering slot.
  const prodApprove = page.locator('[data-approval-slot="product"] button[data-action="approve"]');
  await expect(prodApprove).toBeEnabled({ timeout: 25_000 });
  await prodApprove.click();

  const engApprove = arifPage.locator('[data-approval-slot="engineering"] button[data-action="approve"]');
  await expect(engApprove).toBeEnabled({ timeout: 25_000 });
  await engApprove.click();

  await expect(page.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await expect(arifPage.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await shot(page, 'v2-06-approved');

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
  await shot(page, 'v2-07-still-ok');

  // One-click Still OK on both sides re-approves the task
  await prodStillOk.click();
  const engStillOk = arifPage.locator('[data-approval-slot="engineering"] button[data-action="still-ok"]');
  await expect(engStillOk).toBeVisible({ timeout: 25_000 });
  await engStillOk.click();

  await expect(page.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await expect(arifPage.getByTestId('task-status-chip')).toContainText('Approved', { timeout: 25_000 });
  await shot(page, 'v2-08-reapproved');

  expect(pageErrors).toEqual([]);
});
