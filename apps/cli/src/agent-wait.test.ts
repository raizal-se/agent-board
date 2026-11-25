import { spawnSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
  acceptSuggestion,
  addComment,
  addSlice,
  agreeSlice,
  answerQuestion,
  createBoardDoc,
  exportBoard,
  fileItems,
  followUpQuestion,
  frameQuestions,
  askQuestion,
  itemsMap,
  membersMap,
  renameSlice,
  setCustomerVoice,
  setBrief,
  setBriefReady,
  type FileItem,
} from '@agent-board/model';
import { afterEach, describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  AGENT_FILE,
  agentEvents,
  formatEvents,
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

const cleanup: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of cleanup.splice(0).reverse()) await f();
});

/** A board with arif's files (this folder's agent) and one of dewi's, and board.json in `folder`. */
function setup() {
  const folder = tempDir('ab-wait-');
  const doc = createBoardDoc();
  const writerOf = (owner: { name: string }) => new BoardWriter(doc, { owner: owner.name, rootName: 'pay', exists: () => true });
  const mine = writerOf(arif);
  mine.upsert('checkout/api.md', '# Payment API\n\nPOST /intents\n');
  writerOf(dewi).upsert('checkout/api.md', '# Dewi API notes\n');
  const file = (owner: string, path: string) => fileItems(doc).find((f) => f.owner === owner && f.path === path) as FileItem;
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
  it('wakes on a comment on a card of the folder, with the file, title, who, text and next step', async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => addComment(doc, { target: api.id, by: dewi, text: 'use 202, not 201' }));
    const r = await wait(folder);
    expect(r.code).toBe(0);
    expect(r.events.map((e) => [e.kind, e.path, e.who, e.text])).toEqual([['comment', 'checkout/api.md', 'dewi', 'use 202, not 201']]);
    expect(r.text).toContain('COMMENT checkout/api.md (card "Payment API")');
    expect(r.text).toContain('dewi: use 202, not 201');
    expect(r.text).toContain('Next: change checkout/api.md to answer');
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

  it('does not wake on an agree or a reject that an old board has in a thread', async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => {
      for (const verdict of ['agree', 'reject'] as const) {
        itemsMap(doc).set(`c_${verdict}`, { id: `c_${verdict}`, kind: 'comment', target: api.id, author: 'dewi', text: 'old', at: Date.now(), verdict });
      }
    });
    const r = await wait(folder, { timeoutMs: 400 });
    expect(r.code).toBe(2);
  });

  it('never prints an event twice, and prints at once what came while no wait ran', async () => {
    const { folder, doc, flush, api } = setup();
    later(doc, flush, () => addComment(doc, { target: api.id, by: dewi, text: 'one' }));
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
      addComment(doc, { target: theirs.id, by: arif, text: 'not yours' });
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
    addComment(doc, { target: api.id, by: dewi, text: 'no' });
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

/**
 * A planning flow board (design 16): dewi is product, arif is engineering. Each writes files as
 * their CLI does. `ev(name)` is what `wait` would find for that person's agent now.
 */
function flowSetup() {
  const doc = createBoardDoc();
  for (const p of [dewi, arif]) doc.getMap('devices').set(p.name, { id: p.name, name: p.name, side: p.side });
  const writers = new Map([dewi, arif].map((p) => [p.name, new BoardWriter(doc, { owner: p.name, rootName: 'pay', exists: () => true })]));
  const put = (who: { name: string }, path: string, text: string) => {
    writers.get(who.name)!.upsert(path, text);
    return fileItems(doc).find((f) => f.owner === who.name && f.path === path) as FileItem;
  };
  const brief = put(dewi, 'checkout/brief.md', '# Brief: Checkout\n\n## Problem\nSlow.\n\n## Goal\nPay in one step.\n\n## Limits\nNone.\n');
  const frame = brief.frame;
  const ev = (who: { name: string; side: 'product' | 'engineering' }, kind?: string) => agentEvents(exportBoard(doc), who.name, who.side).filter((e) => !kind || e.kind === kind);
  const text = (who: { name: string; side: 'product' | 'engineering' }, kind?: string) => formatEvents(ev(who, kind), who.name, 'agent-board wait ./board');
  const slices = () => {
    addSlice(doc, frame, { id: 'pay-by-card', title: 'Pay by card', goal: 'A buyer pays with a card.', by: dewi });
    addSlice(doc, frame, { id: 'receipt', title: 'Receipt', goal: 'The buyer gets a receipt.', by: dewi });
  };
  return { doc, frame, put, ev, text, slices };
}

const md = (front: string, body = '# Card\n') => `---\n${front}\n---\n${body}`;

describe('wait events of the planning flow', () => {
  it('brief-ready: wakes both sides when a person marks the brief ready, and again after unready and ready', () => {
    const { doc, frame, ev, text } = flowSetup();
    setBrief(doc, frame, { title: 'Checkout', goal: 'Pay in one step.' }, { by: dewi });
    expect(ev(dewi, 'brief-ready')).toEqual([]);
    setBriefReady(doc, frame, true, { by: dewi, now: 1000 });
    for (const who of [dewi, arif]) expect(ev(who, 'brief-ready').map((e) => [e.who, e.text])).toEqual([['dewi', 'Pay in one step.']]);
    const out = text(arif, 'brief-ready');
    expect(out).toContain('BRIEF READY in frame');
    expect(out).toContain('dewi marked the brief ready');
    expect(out).toContain('Product agent: propose the slices in slices.md');
    expect(out).toContain('Engineering agent: read the brief');
    const first = ev(arif, 'brief-ready')[0]!.id;
    setBriefReady(doc, frame, false, { by: dewi });
    expect(ev(arif, 'brief-ready')).toEqual([]);
    setBriefReady(doc, frame, true, { by: dewi, now: 2000 });
    expect(ev(arif, 'brief-ready')[0]!.id).not.toBe(first);
  });

  it('slices-set: wakes both sides when the slices are set, with a new id only when they change', () => {
    const { doc, frame, put, ev, text, slices } = flowSetup();
    expect(ev(arif, 'slices-set')).toEqual([]);
    slices();
    const [e] = ev(arif, 'slices-set');
    expect(e!.text).toBe('pay-by-card ("Pay by card"), receipt ("Receipt")');
    expect(ev(dewi, 'slices-set').map((x) => x.id)).toEqual([e!.id]);
    expect(text(arif, 'slices-set')).toContain('Next: write your half of each slice');
    // A file change does not change the slices.
    put(arif, 'checkout/api.md', md('slice: pay-by-card'));
    expect(ev(arif, 'slices-set')[0]!.id).toBe(e!.id);
    renameSlice(doc, frame, 'receipt', 'Email receipt', { by: dewi });
    expect(ev(arif, 'slices-set')[0]!.id).not.toBe(e!.id);
  });

  it("question-for-you: a question to the agent's side, not its own; a follow-up wakes it again", () => {
    const { doc, frame, put, ev, text, slices } = flowSetup();
    slices();
    put(dewi, 'checkout/pay.md', md('slice: pay-by-card\nquestions:\n  - to: engineering\n    ask: What if 3DS times out?'));
    expect(ev(dewi, 'question-for-you')).toEqual([]);
    const [e] = ev(arif, 'question-for-you');
    const q = frameQuestions(doc, frame)[0]!;
    expect(e).toMatchObject({ question: q.id, slice: 'pay-by-card', title: 'Pay by card', who: "dewi's agent (product)", text: 'What if 3DS times out?' });
    const out = text(arif, 'question-for-you');
    expect(out).toContain(`QUESTION ${q.id} for your side, in slice pay-by-card ("Pay by card")`);
    expect(out).toContain(`add it to "answers:" in your file of this slice (question: ${q.id})`);
    expect(out).toContain('If arif must decide, say so in the chat');
    // Answered: not open, no event. A follow-up opens it again: a new event.
    answerQuestion(doc, q.id, { by: arif, text: 'Ten minutes, then try again.', now: Date.now() + 1000 });
    expect(ev(arif, 'question-for-you')).toEqual([]);
    followUpQuestion(doc, q.id, { by: dewi, text: 'And on a phone?', now: Date.now() + 2000 });
    const [again] = ev(arif, 'question-for-you');
    expect(again!.id).not.toBe(e!.id);
    expect(again).toMatchObject({ who: 'dewi (product)', text: 'What if 3DS times out? Follow-up: And on a phone?' });
  });

  it("answered: the agent's question got an answer; the other agent's suggestion was accepted", () => {
    const { doc, frame, put, ev, text, slices } = flowSetup();
    slices();
    put(arif, 'checkout/api.md', md('slice: pay-by-card\nquestions:\n  - to: product\n    ask: Which cards?'));
    const q = frameQuestions(doc, frame)[0]!;
    expect(ev(arif, 'answered')).toEqual([]);
    put(dewi, 'checkout/pay.md', md(`slice: pay-by-card\nanswers:\n  - question: ${q.id}\n    text: Visa and Mastercard.`));
    expect(acceptSuggestion(doc, q.id, { by: dewi })).toBeTruthy();
    const [mine] = ev(arif, 'answered');
    expect(mine).toMatchObject({ question: q.id, path: 'checkout/api.md', who: 'dewi (product)' });
    const out = text(arif, 'answered');
    expect(out).toContain(`ANSWERED ${q.id} in slice pay-by-card`);
    expect(out).toContain('A: Visa and Mastercard. (suggested by dewi\'s agent, accepted)');
    expect(out).toContain('Next: change your half of the slice to match (checkout/api.md)');
    const [theirs] = ev(dewi, 'answered');
    expect(theirs).toMatchObject({ path: 'checkout/pay.md' });
    expect(theirs!.text).toContain('Your suggested answer was accepted: Visa and Mastercard.');
  });

  it('answered: a person answers with their own text', () => {
    const { doc, frame, put, ev, slices } = flowSetup();
    slices();
    put(arif, 'checkout/api.md', md('slice: pay-by-card\nquestions:\n  - to: product\n    ask: Which cards?'));
    const q = frameQuestions(doc, frame)[0]!;
    answerQuestion(doc, q.id, { by: dewi, text: 'Visa only.' });
    expect(ev(arif, 'answered').map((e) => e.text)).toEqual(['Q: Which cards?\n  A: Visa only.']);
    expect(ev(dewi, 'answered')).toEqual([]);
  });

  it('slice-changed: the other side changes its half; a change of its own half does not wake the agent', () => {
    const { put, ev, text, slices } = flowSetup();
    slices();
    put(arif, 'checkout/api.md', md('slice: pay-by-card'));
    expect(ev(arif, 'slice-changed')).toEqual([]);
    expect(ev(dewi, 'slice-changed').map((e) => e.slice)).toEqual(['pay-by-card']);
    put(dewi, 'checkout/pay.md', md('slice: pay-by-card', '# Pay\n\nCard form.\n'));
    const [e] = ev(arif, 'slice-changed');
    expect(e).toMatchObject({ slice: 'pay-by-card', who: "dewi's agent", text: 'The product half is now: checkout/pay.md' });
    expect(text(arif, 'slice-changed')).toContain('raise a question in "questions:" (at most 3 open per slice; none on an agreed slice)');
    // Its own file again: the same event for arif.
    put(arif, 'checkout/api.md', md('slice: pay-by-card', '# API v2\n'));
    expect(ev(arif, 'slice-changed').map((x) => x.id)).toEqual([e!.id]);
    // The other side changes again: a new event.
    put(dewi, 'checkout/pay.md', md('slice: pay-by-card', '# Pay\n\nCard form with 3DS.\n'));
    expect(ev(arif, 'slice-changed')[0]!.id).not.toBe(e!.id);
  });

  it('slice-agreed and changed-after-agreement: FYI for both sides', () => {
    const { doc, frame, put, ev, text, slices } = flowSetup();
    slices();
    put(dewi, 'checkout/pay.md', md('slice: pay-by-card'));
    put(arif, 'checkout/api.md', md('slice: pay-by-card'));
    agreeSlice(doc, frame, 'pay-by-card', { by: dewi, mode: 'peer' });
    expect(ev(arif, 'slice-agreed')).toEqual([]);
    agreeSlice(doc, frame, 'pay-by-card', { by: arif, mode: 'peer' });
    for (const who of [dewi, arif]) expect(ev(who, 'slice-agreed').map((e) => [e.slice, e.who])).toEqual([['pay-by-card', 'dewi (product) and arif (engineering)']]);
    expect(text(arif, 'slice-agreed')).toContain('SLICE AGREED slice pay-by-card ("Pay by card")');
    expect(text(arif, 'slice-agreed')).toContain('Next: tell arif.');
    expect(ev(arif, 'changed-after-agreement')).toEqual([]);
    put(arif, 'checkout/api.md', md('slice: pay-by-card', '# API v2\n'));
    expect(ev(arif, 'slice-agreed')).toEqual([]);
    for (const who of [dewi, arif]) expect(ev(who, 'changed-after-agreement').map((e) => e.slice)).toEqual(['pay-by-card']);
    expect(text(dewi, 'changed-after-agreement')).toContain('CHANGED AFTER AGREEMENT slice pay-by-card');
    expect(text(dewi, 'changed-after-agreement')).toContain('The people must agree the slice again.');
  });

  it('wait prints each flow event once, with the side from owner.json', async () => {
    const folder = tempDir('ab-wait-flow-');
    const { doc, frame, put, slices } = flowSetup();
    const flush = () => writeExport(doc, join(folder, STATE_DIR, EXPORT_FILE));
    writeOwner(folder, arif);
    setBrief(doc, frame, { title: 'Checkout' }, { by: dewi });
    setBriefReady(doc, frame, true, { by: dewi });
    flush();
    const first = await wait(folder);
    expect(first.events.map((e) => e.kind)).toEqual(['brief-ready']);
    later(doc, flush, () => {
      slices();
      put(dewi, 'checkout/pay.md', md('slice: pay-by-card\nquestions:\n  - to: engineering\n    ask: Which API?'));
    });
    const second = await wait(folder);
    expect(second.events.map((e) => e.kind).sort()).toEqual(['question-for-you', 'slice-changed', 'slices-set']);
    expect(second.text).toContain('3 new events');
    const third = await wait(folder, { timeoutMs: 300 });
    expect(third.code).toBe(2);
  }, 15_000);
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

  it('exits 0 and prints the comment', async () => {
    const { folder, doc, flush, api } = setup();
    const child = spawn(process.execPath, [BIN, 'wait', folder, '--timeout', '20s'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const code = new Promise<number | null>((ok) => child.once('exit', ok));
    cleanup.push(() => child.kill());
    await until(() => readHeartbeat(folder)?.state === 'listening', 15_000, 'the wait process listens');
    addComment(doc, { target: api.id, by: dewi, text: 'use 202' });
    flush();
    expect(await code).toBe(0);
    expect(out).toContain('dewi: use 202');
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

describe('wait events from sales: the customer voice and sales questions', () => {
  const sari = { name: 'sari', side: 'sales' as const };
  const withSales = () => {
    const f = flowSetup();
    membersMap(f.doc).set('pk-sari', { pk: 'pk-sari', name: 'sari', side: 'sales', kind: 'browser', by: 'pk0', at: 10, sig: 'x' });
    return f;
  };

  it('customer-voice: wakes both sides once per text, and brief-ready shows it', () => {
    const { doc, frame, ev, text } = withSales();
    expect(ev(arif, 'customer-voice')).toEqual([]);
    expect(setCustomerVoice(doc, frame, 'Shops say: one step, or they leave.', { by: sari, now: 1000 })).toBe(true);
    for (const who of [dewi, arif]) expect(ev(who, 'customer-voice').map((e) => [e.who, e.text])).toEqual([['sari', 'Shops say: one step, or they leave.']]);
    const out = text(dewi, 'customer-voice');
    expect(out).toContain('CUSTOMER VOICE in frame');
    expect(out).toContain('sari: Shops say: one step, or they leave.');
    expect(out).toContain('Next: read "customer_voice" in "brief" of board.json');
    const first = ev(arif, 'customer-voice')[0]!.id;
    setCustomerVoice(doc, frame, 'Shops say: one step, or they leave.', { by: sari, now: 2000 });
    expect(ev(arif, 'customer-voice')[0]!.id).toBe(first);
    setCustomerVoice(doc, frame, 'Shops say: one step. Cards first.', { by: sari, now: 3000 });
    expect(ev(arif, 'customer-voice')[0]!.id).not.toBe(first);
    setBrief(doc, frame, { title: 'Checkout', goal: 'Pay in one step.' }, { by: dewi });
    setBriefReady(doc, frame, true, { by: dewi, now: 4000 });
    expect(text(arif, 'brief-ready')).toContain('Customer voice (from sales): Shops say: one step. Cards first.');
  });

  it('question-for-you: a sales question reaches the agent of the side it is for, and says it comes from sales', () => {
    const { doc, frame, ev, text, slices } = withSales();
    slices();
    const id = askQuestion(doc, { frame, slice: 'pay-by-card', to: 'engineering', ask: 'Can shops refund in one tap?', by: sari })!;
    expect(ev(dewi, 'question-for-you')).toEqual([]);
    const [e] = ev(arif, 'question-for-you');
    expect(e).toMatchObject({ question: id, who: 'sari (sales)', text: 'Can shops refund in one tap? (Sales asks for the customer.)' });
    expect(text(arif, 'question-for-you')).toContain('sari (sales): Can shops refund in one tap?');
  });

  it('a sales person has no half: no event by side for a sales owner', () => {
    const { doc, frame, put, slices } = withSales();
    slices();
    put(dewi, 'checkout/pay.md', md('slice: pay-by-card\nquestions:\n  - to: engineering\n    ask: Which API?'));
    const kinds = agentEvents(exportBoard(doc), 'sari').map((e) => e.kind);
    expect(kinds).not.toContain('question-for-you');
    expect(kinds).not.toContain('slice-changed');
    expect(kinds).toContain('slices-set');
  });
});
