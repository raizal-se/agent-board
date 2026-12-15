import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  addComment,
  addSticky,
  boardIdOf,
  fileEdgesOf,
  itemsMap,
  layoutMap,
  v2 as modelV2,
  type BoardExport,
} from '@agent-board/model';
import { afterEach, describe, expect, it } from 'vitest';
import { newDeviceKey } from '@agent-board/sync/peer';
import { startLocalNostrRelay } from '@agent-board/sync/testing/local-nostr-relay';
import { DEFAULT_CLI_BIN, localCliCommand, startBoard, type RunningBoard } from './board';
import { resolveAppUrl } from './config';
import { loadNetwork } from './network';
import { DOC_FILE, EXPORT_FILE, loadDoc, STATE_DIR } from './store';
import { connectTab, fakeWebDir, itemAt, seedV1Board, tempDir, until, write } from './test-helpers';

const identity = { name: 'dewi', side: 'product' as const };
const cleanup: (() => Promise<unknown> | unknown)[] = [];
afterEach(async () => {
  for (const f of cleanup.splice(0).reverse()) await f();
});

async function board(folder: string): Promise<RunningBoard> {
  seedV1Board(folder);
  // Polling: native FSEvents watching fails with EMFILE inside the agent sandbox.
  const b = await startBoard({ folder, identity, port: 0, webDir: fakeWebDir(), poll: true });
  cleanup.push(() => b.stop());
  await b.ready;
  return b;
}

async function tab(port: number) {
  const t = connectTab(port);
  cleanup.push(() => t.close());
  await until(() => t.transport.status === 'online', 3000, 'tab online');
  return t;
}

describe('agent-board watch: which board a folder opens', () => {
  async function watchOnly(folder: string): Promise<RunningBoard> {
    const b = await startBoard({ folder, identity, port: 0, webDir: fakeWebDir(), poll: true, agentCheckMs: 0, shareCheckMs: 0 });
    cleanup.push(() => b.stop());
    await b.ready;
    return b;
  }

  it('a new folder gets a v2 epic named after the folder, and keeps it after a restart', async () => {
    const folder = join(tempDir('ab-new-'), 'checkout');
    mkdirSync(folder);
    const b = await startBoard({ folder, identity, port: 0, webDir: fakeWebDir(), poll: true, agentCheckMs: 0, shareCheckMs: 0 });
    await b.ready;
    expect(modelV2.schemaOf(b.doc)).toBe(modelV2.V2_SCHEMA);
    const epic = modelV2.readEpic(b.doc).epic!;
    expect(epic.title).toBe('checkout');
    expect(boardIdOf(b.doc)).toBe(epic.id);
    expect(existsSync(join(folder, 'epic.md'))).toBe(true);
    await b.stop();
    const again = await watchOnly(folder);
    expect(modelV2.schemaOf(again.doc)).toBe(modelV2.V2_SCHEMA);
    expect(modelV2.readEpic(again.doc).epic?.id).toBe(epic.id);
  });

  it('a folder with a v1 board keeps opening it as v1', async () => {
    const folder = tempDir('ab-old-');
    write(folder, 'api.md', '# API');
    seedV1Board(folder);
    const b = await watchOnly(folder);
    expect(modelV2.schemaOf(b.doc)).toBeNull();
    await until(() => itemAt(b.doc, 'api.md'), 3000, 'the v1 file card');
  });
});

describe('agent-board watch (real folder, real WebSocket)', () => {
  it('streams files to a tab, live, with frames from subfolders', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'readme.md', '# Root');
    write(folder, 'checkout/flow.md', '# Flow v1');
    write(folder, 'notes.txt', 'not a block');
    write(folder, '.hidden/x.md', 'ignored');
    const b = await board(folder);
    const t = await tab(b.server.port);

    await until(() => itemAt(t.doc, 'checkout/flow.md'), 3000, 'initial sync');
    expect(itemAt(t.doc, 'readme.md')?.frame).toBe(`frame:${folder.split('/').pop()}`);
    expect(itemAt(t.doc, 'checkout/flow.md')?.frame).toBe('frame:checkout');
    expect(itemAt(t.doc, 'notes.txt')).toBeUndefined();
    expect(itemAt(t.doc, '.hidden/x.md')).toBeUndefined();

    const start = Date.now();
    write(folder, 'checkout/flow.md', '# Flow v2');
    await until(() => itemAt(t.doc, 'checkout/flow.md')?.text === '# Flow v2', 3000, 'live update');
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('rename keeps the block id, position and edges', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'a.md', '---\nlinks:\n  - to: b.md\n    label: uses\n---\nA');
    write(folder, 'b.md', 'B body');
    const b = await board(folder);
    const t = await tab(b.server.port);
    const before = await until(() => itemAt(t.doc, 'b.md'), 3000, 'b.md');
    const pos = layoutMap(t.doc).get(before.id);

    renameSync(join(folder, 'b.md'), join(folder, 'b-renamed.md'));
    await until(() => itemAt(t.doc, 'b-renamed.md'), 3000, 'rename');
    await new Promise((r) => setTimeout(r, 1300)); // past the rename window
    const after = itemAt(t.doc, 'b-renamed.md')!;
    expect(after.id).toBe(before.id);
    expect(after.gone).toBe(false);
    expect(itemAt(t.doc, 'b.md')).toBeUndefined();
    expect(layoutMap(t.doc).get(after.id)).toEqual(pos);
    expect(fileEdgesOf(t.doc, itemAt(t.doc, 'a.md')!.id)[0]?.to).toBe(before.id);
  });

  it('a deleted file goes gone and comes back in the same place', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'a.md', 'A');
    const b = await board(folder);
    const t = await tab(b.server.port);
    const a = await until(() => itemAt(t.doc, 'a.md'), 3000, 'a.md');
    rmSync(join(folder, 'a.md'));
    await until(() => itemAt(t.doc, 'a.md')?.gone, 4000, 'gone');
    write(folder, 'a.md', 'A is back');
    await until(() => itemAt(t.doc, 'a.md')?.gone === false, 3000, 'back');
    expect(itemAt(t.doc, 'a.md')?.id).toBe(a.id);
  });

  it('links: add draws an edge, a missing target waits, removing deletes', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'a.md', 'A');
    write(folder, 'ui/page.html', '<meta name="board:link" content="a.md | shows">');
    const b = await board(folder);
    const t = await tab(b.server.port);
    const a = await until(() => itemAt(t.doc, 'a.md'), 3000, 'a.md');
    const page = await until(() => itemAt(t.doc, 'ui/page.html'), 3000, 'page');
    await until(() => fileEdgesOf(t.doc, page.id)[0]?.to === a.id, 3000, 'html edge');

    write(folder, 'a.md', '---\nlinks:\n  - to: later.md\n---\nA');
    await until(() => fileEdgesOf(t.doc, a.id)[0]?.toPath === 'later.md', 3000, 'waiting edge');
    expect(fileEdgesOf(t.doc, a.id)[0]?.to).toBeNull();
    write(folder, 'later.md', 'L');
    await until(() => fileEdgesOf(t.doc, a.id)[0]?.to, 3000, 'resolved edge');

    write(folder, 'a.md', 'no links');
    await until(() => fileEdgesOf(t.doc, a.id).length === 0, 3000, 'edge removed');
  });

  it('saves the doc and survives a restart: ids, layout from the tab, gone while off', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'a.md', 'A');
    write(folder, 'b.md', 'B');
    const b1 = await board(folder);
    const t1 = await tab(b1.server.port);
    const a = await until(() => itemAt(t1.doc, 'a.md'), 3000, 'a.md');
    // The tab drags the block: it writes layout, the CLI must keep it.
    layoutMap(t1.doc).set(a.id, { x: 777, y: 555 });
    await until(() => layoutMap(loadDoc(join(folder, STATE_DIR, DOC_FILE))).get(a.id)?.x === 777, 3000, 'saved to disk');
    await t1.close();
    await b1.stop();
    cleanup.length = 0;

    rmSync(join(folder, 'b.md')); // deleted while the board is off
    const b2 = await board(folder);
    const t2 = await tab(b2.server.port);
    await until(() => itemAt(t2.doc, 'a.md'), 3000, 'reload');
    expect(itemAt(t2.doc, 'a.md')?.id).toBe(a.id);
    expect(layoutMap(t2.doc).get(a.id)).toMatchObject({ x: 777, y: 555 });
    expect(itemAt(t2.doc, 'b.md')?.gone).toBe(true);
    expect(existsSync(join(folder, STATE_DIR, DOC_FILE))).toBe(true);
  });

  it('writes the JSON export after a change: stickies, comments, no position', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'checkout/api.md', 'v1');
    const b = await board(folder);
    const t = await tab(b.server.port);
    const api = await until(() => itemAt(t.doc, 'checkout/api.md'), 3000, 'api.md');
    const file = join(folder, STATE_DIR, EXPORT_FILE);
    const read = (): BoardExport | undefined => {
      try {
        return JSON.parse(readFileSync(file, 'utf8')) as BoardExport;
      } catch {
        return undefined;
      }
    };
    await until(() => read()?.items.some((i) => i.id === api.id), 3000, 'export with the file');

    const sticky = addSticky(t.doc, { by: identity, frame: api.frame, x: 10, y: 10, text: 'idempotency key?' });
    addComment(t.doc, { target: api.id, by: identity, text: 'timeout?' });
    const out = await until(() => {
      const o = read();
      return o && o.items.some((i) => i.id === sticky) && o.comments.length === 1 ? o : undefined;
    }, 3000, 'export with the board changes');
    expect(out.items.find((i) => i.id === api.id)).toMatchObject({ content: 'v1', side: 'product' });
    expect(out.comments[0]!.comments.map((c) => c.entry)).toEqual(['timeout?']);
    expect(JSON.stringify(out)).not.toMatch(/"(x|y)":/);
    // No temp file left behind, and the watcher does not make a block of the export.
    expect(readdirSync(join(folder, STATE_DIR)).filter((f) => f.endsWith('.tmp'))).toEqual([]);
    expect(itemAt(t.doc, `${STATE_DIR}/${EXPORT_FILE}`)).toBeUndefined();
  });

  it('stickies and comments survive a restart', async () => {
    const folder = tempDir('ab-folder-');
    write(folder, 'checkout/a.md', 'A');
    const b1 = await board(folder);
    const t1 = await tab(b1.server.port);
    await until(() => itemAt(t1.doc, 'checkout/a.md'), 3000, 'a.md');
    const sticky = addSticky(t1.doc, { by: identity, frame: null, x: -400, y: 0, text: 'loose note' });
    addComment(t1.doc, { target: sticky, by: identity, text: 'on the note' });
    await until(() => [...itemsMap(loadDoc(join(folder, STATE_DIR, DOC_FILE))).values()].some((i) => i.kind === 'comment'), 3000, 'saved to disk');
    await t1.close();
    await b1.stop();
    cleanup.length = 0;

    const b2 = await board(folder);
    const t2 = await tab(b2.server.port);
    await until(() => itemsMap(t2.doc).get(sticky), 3000, 'sticky after restart');
    expect(itemsMap(t2.doc).get(sticky)).toMatchObject({ text: 'loose note', author: 'dewi' });
    expect([...itemsMap(t2.doc).values()].filter((i) => i.kind === 'comment')).toHaveLength(1);
  });
});

describe('agent-board watch: Invite on the page shares the board', () => {
  it('the local tab sends share: the CLI makes the room, the tab gets the link, and the log never has it', async () => {
    const relay = await startLocalNostrRelay();
    cleanup.push(() => relay.close());
    const folder = join(tempDir('ab-share-'), 'checkout');
    mkdirSync(folder);
    const lines: string[] = [];
    const b = await startBoard({
      folder,
      identity,
      port: 0,
      webDir: fakeWebDir(),
      poll: true,
      agentCheckMs: 0,
      shareCheckMs: 0,
      device: newDeviceKey(),
      relayUrls: [relay.url],
      log: (l) => lines.push(l),
    });
    cleanup.push(() => b.stop());
    await b.ready;
    const t = await tab(Number(new URL(b.url).port));
    const ctl = t.transport.channel('ctl');
    let view: { shared?: boolean; link?: string | null; appUrl?: string | null; folder?: string | null; cli?: string | null } = {};
    ctl.onMessage((d) => (view = JSON.parse(new TextDecoder().decode(d))));
    // The join snapshot came before this listener: any command sends a new one.
    ctl.send(new TextEncoder().encode(JSON.stringify({ cmd: 'hello' })));
    await until(() => view.shared === false, 3000, 'first snapshot: not shared');
    expect(view.folder).toBe(resolve(folder));
    expect(view.cli).toBe(localCliCommand());
    expect(existsSync(DEFAULT_CLI_BIN)).toBe(true);
    expect(view.appUrl).toBe(resolveAppUrl());
    ctl.send(new TextEncoder().encode(JSON.stringify({ cmd: 'share' })));
    const link = await until(() => view.link ?? undefined, 15_000, 'the link on the tab');
    expect(link.startsWith(`${resolveAppUrl()}/#`) || link.startsWith(`${resolveAppUrl()}#`)).toBe(true);
    const cfg = loadNetwork(folder)!;
    expect(cfg.appUrl).toBe(resolveAppUrl());
    // Never logged: not the link, not the secret.
    expect(lines.join('\n')).not.toContain(cfg.secret);
    expect(lines.join('\n')).not.toContain(link);
  }, 30_000);
});
