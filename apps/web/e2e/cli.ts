import { test } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { loadavg, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBoardDoc, ensureBoardId } from '@agent-board/model';
import * as Y from 'yjs';

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));

/**
 * An existing v1 board in this folder, for the tests of the v1 file board: `watch` and `invite`
 * make a new folder a v2 epic. A folder that already has a saved board keeps it.
 */
export function seedV1Board(folder: string): void {
  const file = join(folder, '.agent-board', 'board.ydoc');
  if (existsSync(file)) return;
  const doc = createBoardDoc();
  ensureBoardId(doc);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Y.encodeStateAsUpdate(doc));
  doc.destroy();
}

export interface RunningCli {
  url: string;
  folder: string;
  write(path: string, text: string): void;
  remove(path: string): void;
  stop(): Promise<void>;
  log(): string;
}

async function freePort(): Promise<number> {
  return new Promise((ok, fail) => {
    const s = createServer();
    s.once('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
  });
}

/**
 * AGENT_BOARD_TRACE=1 (with AGENT_BOARD_TRACE_DIR): the CLI logs its timing trace (apps/cli/src/
 * trace.ts), the log notes each file write of the test, and each CLI's log goes to a file there
 * when it stops, named after the test.
 */
const TRACE_DIR = process.env.AGENT_BOARD_TRACE === '1' ? process.env.AGENT_BOARD_TRACE_DIR : undefined;
let traced = 0;

function saveTrace(out: string): void {
  if (!TRACE_DIR) return;
  let title = 'no-test';
  try {
    const info = test.info();
    title = `${info.titlePath.join(' ')} r${info.repeatEachIndex}`;
  } catch {
    // not inside a test
  }
  mkdirSync(TRACE_DIR, { recursive: true });
  const name = `${String(Date.now())}-${++traced}-${title.replace(/[^a-z0-9]+/gi, '-').slice(0, 80)}.log`;
  writeFileSync(join(TRACE_DIR, name), out);
}

/** Start `agent-board watch` on a new temp folder holding `files`. */
export async function startCli(files: Record<string, string>, folder?: string): Promise<RunningCli> {
  const root = folder ?? join(realpathSync(mkdtempSync(join(tmpdir(), 'ab-e2e-'))), 'payments');
  let out = '';
  const note = (what: string, path: string) => {
    if (TRACE_DIR) out += `  test ${what} ${path} load=${loadavg()[0]!.toFixed(1)} t=${Date.now()}\n`;
  };
  const write = (path: string, text: string) => {
    const abs = join(root, ...path.split('/'));
    mkdirSync(dirname(abs), { recursive: true });
    note('write', path);
    writeFileSync(abs, text);
  };
  mkdirSync(root, { recursive: true });
  seedV1Board(root);
  for (const [p, t] of Object.entries(files)) write(p, t);

  const port = await freePort();
  const child: ChildProcess = spawn(process.execPath, [BIN, 'watch', root, '--port', String(port), '--name', 'e2e', '--side', 'product'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout!.on('data', (d) => (out += d));
  child.stderr!.on('data', (d) => (out += d));
  const url = await new Promise<string>((ok, fail) => {
    const t = setTimeout(() => fail(new Error(`CLI did not start:\n${out}`)), 15_000);
    const check = () => {
      const m = /Board: (http:\/\/\S+)/.exec(out);
      if (m) {
        clearTimeout(t);
        ok(m[1]!);
      }
    };
    child.stdout!.on('data', check);
    child.once('exit', (code) => fail(new Error(`CLI exited ${code}:\n${out}`)));
  });

  return {
    url,
    folder: root,
    write,
    remove: (path) => {
      note('remove', path);
      rmSync(join(root, ...path.split('/')));
    },
    log: () => out,
    stop: () =>
      new Promise<void>((ok) => {
        if (child.exitCode !== null) {
          saveTrace(out);
          return ok();
        }
        child.once('exit', () => {
          saveTrace(out);
          ok();
        });
        child.kill('SIGTERM');
      }),
  };
}

export interface RunningWait {
  /** What `wait` printed so far. */
  output(): string;
  /** Its exit code. */
  exit: Promise<number | null>;
  stop(): Promise<void>;
}

/** Start `agent-board wait` on the folder of a running CLI, as an agent does. */
export function startWait(cli: RunningCli, args: string[] = []): RunningWait {
  const child = spawn(process.execPath, [BIN, 'wait', cli.folder, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout!.on('data', (d) => (out += d));
  child.stderr!.on('data', (d) => (out += d));
  const exit = new Promise<number | null>((ok) => child.once('exit', (code) => ok(code)));
  return {
    output: () => out,
    exit,
    stop: async () => {
      if (child.exitCode === null) child.kill('SIGTERM');
      await exit;
    },
  };
}
