import { spawnSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseMilestoneFile } from '@agent-board/formats';
import { addComment, agreeItem, createBoardDoc, exportBoard, fileItems, importMilestone, rejectItem, rejectStory, type FileItem, type Side } from '@agent-board/model';
import { afterEach, describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  AGENT_FILE,
  agentEvents,
  agentStateOf,
  durationOf,
  loadCursor,
  ownerOf,
  readHeartbeat,
  STALE_MS,
  waitForEvents,
  writeHeartbeat,
  writeOwner,
  type WaitOptions,
} from './agent-wait';
import { startBoard } from './board';
import { BoardWriter } from './board-writer';
import { EXPORT_FILE, STATE_DIR, writeExport } from './store';
import { fakeWebDir, tempDir, until, write } from './test-helpers';

const dewi = { name: 'dewi', side: 'product' as const };
const arif = { name: 'arif', side: 'engineering' as const };

const MILESTONE = `# Milestone 1: Pay by card
Goal: a shopper can pay by card

## Payment ready
- story: As a shopper, I want to pay
- size: S
- owner: arif
- covers: api.md
- check: a test pays
`;

const cleanup: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of cleanup.splice(0).reverse()) await f();
});

/** A board with arif's files (this folder's agent) and one of dewi's, and board.json in `folder`. */
function setup() {
  const folder = tempDir('ab-wait-');
  const doc = createBoardDoc();
  const writerOf = (owner: { name: string; side: Side }) => new BoardWriter(doc, { owner: owner.name, side: owner.side, rootName: 'pay', exists: () => true });
  const mine = writerOf(arif);
  mine.upsert('checkout/api.md', '# Payment API\n\nPOST /intents\n');
  mine.upsert('checkout/milestone-1.md', MILESTONE);
  writerOf(dewi).upsert('checkout/api.md', '# Dewi API notes\n');
  const file = (owner: string, path: string) => fileItems(doc).find((f) => f.owner === owner && f.path === path) as FileItem;
  const ms = file('arif', 'checkout/milestone-1.md');
  importMilestone(doc, ms, parseMilestoneFile(ms.path, ms.text)!);
  const exportFile = join(folder, STATE_DIR, EXPORT_FILE);
  const flush = () => writeExport(doc, exportFile);
  flush();
  writeOwner(folder, arif);
  return { folder, doc, flush, api: file('arif', 'checkout/api.md'), theirs: file('dewi', 'checkout/api.md') };
}

function wait(folder: string, opts: Partial<WaitOptions> = {}) {
  const stop = new AbortController();
  cleanup.push(() => stop.abort());
  return waitForEvents({ folder, owner: 'arif', timeoutMs: 5000, pollMs: 20, settleMs: 30, again: 'agent-board wait ./board', signal: stop.signal, ...opts });
}

/** Change the board after `wait` started, then write board.json as `watch` does. */
function later(doc: Y.Doc, flush: () => void, change: () => void, ms = 80) {
  setTimeout(() => {
    change();
    flush();
  }, ms);
}

describe('agent-board wait', () => {
  it('wakes on a reject of a card of the folder, with the file, title, who, reason and next step', async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => rejectItem(doc, api.id, { by: dewi, reason: 'use 202, not 201' }));
    const r = await wait(folder);
    expect(r.code).toBe(0);
    expect(r.events.map((e) => [e.kind, e.path, e.who, e.text])).toEqual([['reject', 'checkout/api.md', 'dewi', 'use 202, not 201']]);
    expect(r.text).toContain('REJECTED checkout/api.md (card "Payment API")');
    expect(r.text).toContain('dewi rejected it: use 202, not 201');
    expect(r.text).toContain('Next: change checkout/api.md to answer the reason');
    expect(r.text).toContain('run agent-board wait ./board again');
  });

  it("wakes on a comment and on a reply in the thread, also from the folder's own person", async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => addComment(doc, { target: api.id, by: dewi, text: 'what about refunds?' }));
    const first = await wait(folder);
    expect(first.events.map((e) => [e.kind, e.who, e.text])).toEqual([['comment', 'dewi', 'what about refunds?']]);
    expect(first.text).toContain('COMMENT checkout/api.md');
    later(doc, flush, () => addComment(doc, { target: api.id, by: arif, text: 'add a refund endpoint' }));
    const reply = await wait(folder);
    expect(reply.events.map((e) => [e.kind, e.who, e.text])).toEqual([['comment', 'arif', 'add a refund endpoint']]);
  });

  it('wakes on a reject of a story from the milestone file of the folder', async () => {
    const { folder, doc, flush } = setup();
    later(doc, flush, () => rejectStory(doc, 'story-1', { by: dewi, reason: 'too big' }));
    const r = await wait(folder);
    expect(r.events.map((e) => [e.kind, e.on, e.path, e.title, e.text])).toEqual([['reject', 'story', 'checkout/milestone-1.md', 'Story 1: Payment ready', 'too big']]);
  });

  it('wakes on an agree, so the agent knows to stop changing the card', async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => agreeItem(doc, api.id, { by: dewi }));
    const r = await wait(folder);
    expect(r.events.map((e) => [e.kind, e.agreed])).toEqual([['agree', true]]);
    expect(r.text).toContain('AGREED checkout/api.md');
    expect(r.text).toContain('Do not change it unless arif asks');
  });

  it('never prints an event twice, and prints at once what came while no wait ran', async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => rejectItem(doc, api.id, { by: dewi, reason: 'one' }));
    const first = await wait(folder);
    expect(first.events.map((e) => e.text)).toEqual(['one']);
    // While no wait runs: two comments.
    addComment(doc, { target: api.id, by: dewi, text: 'two', now: Date.now() + 1 });
    addComment(doc, { target: api.id, by: dewi, text: 'three', now: Date.now() + 2 });
    flush();
    const start = Date.now();
    const second = await wait(folder);
    expect(Date.now() - start).toBeLessThan(1000);
    expect(second.events.map((e) => e.text)).toEqual(['two', 'three']);
    expect(loadCursor(folder).size).toBe(3);
    // Nothing new: it waits until the timeout.
    const third = await wait(folder, { timeoutMs: 200 });
    expect(third.code).toBe(2);
    expect(third.text).toContain('nothing new');
  });

  it('exits 2 with "nothing new" on the timeout, and removes its heartbeat', async () => {
    const { folder } = setup();
    const r = await wait(folder, { timeoutMs: 150 });
    expect(r).toMatchObject({ code: 2, events: [] });
    expect(r.text).toMatch(/^nothing new/);
    expect(existsSync(join(folder, STATE_DIR, AGENT_FILE))).toBe(false);
  });

  it("does not wake for cards of another person's folder, or for things that are not about the agent", async () => {
    const { folder, doc, flush, theirs } = setup();
    later(doc, flush, () => {
      rejectItem(doc, theirs.id, { by: arif, reason: 'not yours' });
      addComment(doc, { target: theirs.id, by: arif, text: 'also not yours' });
    });
    const r = await wait(folder, { timeoutMs: 400 });
    expect(r.code).toBe(2);
    // Another person's wait on the same board does wake.
    expect(agentEvents(exportBoard(doc), 'dewi').map((e) => e.text).sort()).toEqual(['also not yours', 'not yours']);
  });

  it('writes a listening heartbeat while it runs, and a working one when it wakes', async () => {
    const { folder, doc, flush, api } = setup();
    const running = wait(folder, { heartbeatMs: 50 });
    const hb = await until(() => readHeartbeat(folder), 2000, 'heartbeat');
    expect(hb).toMatchObject({ state: 'listening', pid: process.pid });
    const beat = await until(() => (readHeartbeat(folder)!.at > hb.at ? readHeartbeat(folder) : undefined), 2000, 'a newer beat');
    expect(beat.state).toBe('listening');
    rejectItem(doc, api.id, { by: dewi, reason: 'no' });
    flush();
    await running;
    expect(readHeartbeat(folder)).toMatchObject({ state: 'working', pid: process.pid });
  });

  it('removes its heartbeat when it is stopped', async () => {
    const { folder } = setup();
    const stop = new AbortController();
    const running = waitForEvents({ folder, owner: 'arif', timeoutMs: 5000, pollMs: 20, signal: stop.signal });
    await until(() => readHeartbeat(folder), 2000, 'heartbeat');
    stop.abort();
    expect((await running).code).toBe(130);
    expect(readHeartbeat(folder)).toBeUndefined();
  });
});

describe('the agent state the board shows', () => {
  const live = () => true;
  it('listening: a fresh beat from a live wait; stale when the beats stop or the process is gone', () => {
    expect(agentStateOf({ state: 'listening', pid: 1, at: 1000 }, 0, 2000, live)).toBe('listening');
    expect(agentStateOf({ state: 'listening', pid: 1, at: 1000 }, 0, 1000 + STALE_MS + 1, live)).toBeNull();
    expect(agentStateOf({ state: 'listening', pid: 1, at: 1000 }, 0, 2000, () => false)).toBeNull();
    expect(agentStateOf(undefined, 0, 2000, live)).toBeNull();
  });

  it('working: from the event to the next change of a file of the folder', () => {
    expect(agentStateOf({ state: 'working', pid: 1, at: 1000 }, 500, 2000, live)).toBe('working');
    expect(agentStateOf({ state: 'working', pid: 1, at: 1000 }, 1500, 2000, live)).toBeNull();
  });

  it('watch reads the heartbeat and shows it to the page, and says whose folder it is', async () => {
    const folder = tempDir('ab-wait-watch-');
    write(folder, 'api.md', '# API');
    const b = await startBoard({ folder, identity: arif, port: 0, webDir: fakeWebDir(), poll: true, agentCheckMs: 30, shareCheckMs: 0 });
    cleanup.push(() => b.stop());
    await b.ready;
    expect(ownerOf(folder)).toBe('arif');
    expect(b.agent()).toBeNull();
    writeHeartbeat(folder, { state: 'listening', pid: process.pid, at: Date.now() });
    await until(() => b.agent() === 'listening', 2000, 'listening');
    writeHeartbeat(folder, { state: 'working', pid: process.pid, at: Date.now() });
    await until(() => b.agent() === 'working', 2000, 'working');
    // The agent changes its file: working ends.
    await new Promise((r) => setTimeout(r, 5));
    write(folder, 'api.md', '# API v2');
    await until(() => b.agent() === null, 5000, 'not working after the file change');
  });
});

const BIN = fileURLToPath(new URL('../bin/agent-board.mjs', import.meta.url));

describe('the wait command', () => {
  it('exits 2 with "nothing new" on the timeout', () => {
    const { folder } = setup();
    const r = spawnSync(process.execPath, [BIN, 'wait', folder, '--timeout', '300ms'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stdout).toContain("nothing new for arif's agent");
  }, 20_000);

  it('exits 0 and prints the reject', async () => {
    const { folder, doc, flush, api } = setup();
    const child = spawn(process.execPath, [BIN, 'wait', folder, '--timeout', '20s'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const code = new Promise<number | null>((ok) => child.once('exit', ok));
    cleanup.push(() => child.kill());
    await until(() => readHeartbeat(folder)?.state === 'listening', 15_000, 'the wait process listens');
    rejectItem(doc, api.id, { by: dewi, reason: 'use 202' });
    flush();
    expect(await code).toBe(0);
    expect(out).toContain('dewi rejected it: use 202');
  }, 20_000);

  it('help names wait', () => {
    const r = spawnSync(process.execPath, [BIN, 'help'], { encoding: 'utf8' });
    expect(r.stdout).toContain('wait <folder>');
    expect(r.stdout).toContain('--timeout <time>');
  }, 20_000);
});

describe('--timeout', () => {
  it('reads 30m, 90s, 2h, 500ms and bare seconds', () => {
    expect(durationOf('30m')).toBe(1_800_000);
    expect(durationOf('90s')).toBe(90_000);
    expect(durationOf('2h')).toBe(7_200_000);
    expect(durationOf('500ms')).toBe(500);
    expect(durationOf('5')).toBe(5000);
    expect(() => durationOf('soon')).toThrow(/Bad --timeout/);
  });
});
