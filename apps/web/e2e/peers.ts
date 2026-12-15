import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedV1Board } from './cli';

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));

export function tempDir(prefix: string): string {
  return realpathSync(mkdtempSync(join(tmpdir(), prefix)));
}

export async function freePort(): Promise<number> {
  return new Promise((ok, fail) => {
    const s = createServer();
    s.once('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
  });
}

export interface Proc {
  out(): string;
  stop(): Promise<void>;
}

function run(args: string[], env: Record<string, string>, ready: RegExp): Promise<Proc & { match: RegExpExecArray }> {
  const child: ChildProcess = spawn(process.execPath, [BIN, ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
  let out = '';
  child.stdout!.on('data', (d) => (out += d));
  child.stderr!.on('data', (d) => (out += d));
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error(`agent-board ${args[0]} did not start:\n${out}`)), 20_000);
    const check = () => {
      const m = ready.exec(out);
      if (m) {
        clearTimeout(t);
        ok({
          match: m,
          out: () => out,
          stop: () =>
            new Promise<void>((done) => {
              if (child.exitCode !== null) return done();
              child.once('exit', () => done());
              child.kill('SIGTERM');
            }),
        });
      }
    };
    child.stdout!.on('data', check);
    child.once('exit', (code) => fail(new Error(`agent-board ${args[0]} exited ${code}:\n${out}`)));
  });
}

/** `agent-board app`: the web app alone, the page an invite link opens. */
export async function startApp(): Promise<Proc & { url: string }> {
  const p = await run(['app', '--port', String(await freePort())], {}, /Web app: (http:\/\/\S+)/);
  return { ...p, url: p.match[1]! };
}

/**
 * The host: a CLI on its folder, shared with `invite`, then `watch`. Its device key lives in `home`.
 * Its folder holds a v1 board unless a test saved another board there first (v2-team seeds an epic).
 */
export class HostCli {
  readonly folder = join(tempDir('ab-peers-'), 'payments');
  readonly home = tempDir('ab-home-');
  link = '';
  url = '';
  private proc: Proc | undefined;
  private port = 0;

  constructor(
    private readonly relay: string,
    private readonly appUrl: string,
    /** The host's side. */
    private readonly side: 'product' | 'engineering' = 'engineering',
    /** The host's name. */
    private readonly name = 'Raizal',
  ) {}

  write(path: string, text: string) {
    const abs = join(this.folder, ...path.split('/'));
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }

  private get env() {
    return { AGENT_BOARD_HOME: this.home, AGENT_BOARD_RELAYS: this.relay };
  }

  invite(): string {
    seedV1Board(this.folder);
    const out = execFileSync(process.execPath, [BIN, 'invite', this.folder, '--app-url', this.appUrl], { env: { ...process.env, ...this.env }, encoding: 'utf8' });
    this.link = out.split('\n')[0]!.trim();
    return this.link;
  }

  /** `invite --for`: a personal invite for one person (first line: the link). */
  inviteFor(name: string, side: 'product' | 'engineering' | 'sales', ...more: string[]): string {
    const out = execFileSync(process.execPath, [BIN, 'invite', this.folder, '--app-url', this.appUrl, '--for', name, '--side', side, ...more], {
      env: { ...process.env, ...this.env },
      encoding: 'utf8',
    });
    return out.split('\n')[0]!.trim();
  }

  async start() {
    seedV1Board(this.folder);
    this.port ||= await freePort();
    // --app-url: links made with Invite on the page open the local web app, not the hosted one.
    const p = await run(['watch', this.folder, '--port', String(this.port), '--name', this.name, '--side', this.side, '--app-url', this.appUrl], this.env, /Board: (http:\/\/\S+)/);
    this.url = p.match[1]!;
    this.proc = p;
  }

  out() {
    return this.proc?.out() ?? '';
  }

  async stop() {
    await this.proc?.stop();
    this.proc = undefined;
  }
}

/** A second CLI that joins the shared board with `agent-board join`, as another person. */
export class JoinCli {
  readonly folder = join(tempDir('ab-join-'), 'payments');
  readonly home = tempDir('ab-home-');
  url = '';
  private proc: Proc | undefined;

  constructor(
    private readonly relay: string,
    private readonly name: string,
    private readonly side: 'product' | 'engineering',
  ) {}

  write(path: string, text: string) {
    const abs = join(this.folder, ...path.split('/'));
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }

  /** Join with a link. A personal invite lets it in with no click. */
  async join(link: string) {
    const env = { AGENT_BOARD_HOME: this.home, AGENT_BOARD_RELAYS: this.relay };
    const p = await run(['join', link, this.folder, '--port', String(await freePort()), '--name', this.name, '--side', this.side], env, /Board: (http:\/\/\S+)/);
    this.url = p.match[1]!;
    this.proc = p;
  }

  out() {
    return this.proc?.out() ?? '';
  }

  async stop() {
    await this.proc?.stop();
    this.proc = undefined;
  }
}
