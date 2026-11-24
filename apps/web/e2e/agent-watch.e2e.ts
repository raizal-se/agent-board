import { expect, test } from '@playwright/test';
import { block, guardPage, openBoard } from './canvas';
import { startCli, startWait, type RunningCli, type RunningWait } from './cli';

/** Agent watch: the agent waits with `agent-board wait`; a person answers on the board; the agent wakes. */

const FILES = {
  'checkout/api.md': '# Payment API\n\nPOST /intents\nreturns 201\n',
  'checkout/flow.md': '# Checkout flow\n\nCard form, then pay.\n',
};

let cli: RunningCli | undefined;
let wait: RunningWait | undefined;
guardPage(() => cli);
test.beforeEach(async () => {
  cli = await startCli(FILES);
});
test.afterEach(async () => {
  await wait?.stop();
  wait = undefined;
});

test('a reject on the page wakes agent-board wait with the reason; the page shows the agent listening, then working', async ({ page }) => {
  wait = startWait(cli!, ['--timeout', '2m']);
  await openBoard(page, cli!, 'checkout/flow.md');

  // While wait runs: the header and the agent's cards say the agent listens.
  const badge = page.getByTestId('agent-badge').and(page.locator('[data-name="e2e"]'));
  await expect(badge).toHaveAttribute('data-state', 'listening', { timeout: 10_000 });
  await expect(badge).toHaveText("e2e's agent listening");
  const flow = block(page, 'checkout/flow.md');
  await expect(flow.getByTestId('agent-mark')).toHaveAttribute('data-agent', 'listening');
  await expect(flow.getByTestId('agent-live')).toHaveText('listening');

  // A person rejects a card of the folder.
  await flow.getByTestId('reject').click();
  const dialog = page.getByTestId('text-dialog');
  await dialog.locator('textarea').fill('Say what happens when the card is declined');
  await dialog.getByRole('button', { name: 'Reject' }).click();
  await expect(dialog).toHaveCount(0);

  // wait exits 0 with the file, the person and the reason.
  expect(await wait.exit).toBe(0);
  const out = wait.output();
  expect(out).toContain('REJECTED checkout/flow.md (card "Checkout flow")');
  expect(out).toContain('e2e rejected it: Say what happens when the card is declined');
  expect(out).toContain('Next: change checkout/flow.md');

  // From the event to the next file change, the agent works.
  await expect(badge).toHaveAttribute('data-state', 'working', { timeout: 10_000 });
  await expect(badge).toHaveText("e2e's agent working");
  cli!.write('checkout/flow.md', '# Checkout flow\n\nCard form, then pay. A declined card shows the reason.\n');
  await expect(page.getByTestId('agent-badge')).toHaveCount(0, { timeout: 10_000 });
  await expect(flow).toHaveAttribute('data-mark', 'updated, review again');

  // The next wait does not print the same reject again.
  wait = startWait(cli!, ['--timeout', '2s']);
  expect(await wait.exit).toBe(2);
  expect(wait.output()).toContain('nothing new');
});
