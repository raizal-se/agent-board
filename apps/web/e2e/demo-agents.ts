import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Two scripted agents for the demo (demo.e2e.ts). Each acts like a real agent that follows the
 * agent prompt: it loops on the real `agent-board wait <folder>` command, reads what it prints, and
 * reacts by writing files in its own folder. It never touches the board doc, so the demo proves the
 * agent contract: files in, `wait` out.
 */

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));

/** One event as `wait` prints it: the heading line and the lines under it. */
export interface PrintedEvent {
  /** The first word or words in capitals: BRIEF READY, SLICES SET, QUESTION, ANSWERED, ... */
  kind: string;
  head: string;
  lines: string[];
}

const KINDS = ['CHANGED AFTER AGREEMENT', 'CUSTOMER VOICE', 'BRIEF READY', 'SLICES SET', 'SLICE CHANGED', 'SLICE AGREED', 'QUESTION', 'ANSWERED', 'COMMENT'];

/** Read the output of `wait`: blocks split by blank lines, each with a known heading. */
export function parseWait(text: string): PrintedEvent[] {
  const out: PrintedEvent[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    const [head, ...rest] = block.split('\n').filter((l) => l.trim());
    const kind = head && KINDS.find((k) => head.startsWith(`${k} `));
    if (head && kind) out.push({ kind, head, lines: rest.map((l) => l.trim()) });
  }
  return out;
}

/** The slice id in a heading such as `QUESTION q-1 for your side, in slice pay-by-card ("Pay by card")`. */
const sliceIn = (head: string) => /\bslice ([a-z0-9-]+) \(/.exec(head)?.[1] ?? null;
/** The question id in a QUESTION or ANSWERED heading. */
const questionIn = (head: string) => /^(?:QUESTION|ANSWERED) (\S+)/.exec(head)?.[1] ?? null;

const sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

export interface AgentLog {
  at: number;
  agent: string;
  text: string;
}

/** The loop of an agent: run `wait`, act on what it prints, run it again, until stopped. */
export abstract class ScriptedAgent {
  readonly log: AgentLog[] = [];
  readonly errors: string[] = [];
  /** Every event this agent got, in order. */
  readonly seen: PrintedEvent[] = [];
  private child: ChildProcess | undefined;
  private stopped = false;
  private loop: Promise<void> | undefined;

  constructor(
    readonly name: string,
    readonly folder: string,
    /** How long the agent "thinks" before it writes: the board shows "agent working". */
    readonly thinkMs = 1500,
  ) {}

  protected say(text: string) {
    this.log.push({ at: Date.now(), agent: this.name, text });
  }

  protected write(path: string, text: string) {
    const abs = join(this.folder, ...path.split('/'));
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
    this.say(`wrote ${path}`);
  }

  /** What the agent does first, before its first `wait`. */
  protected start(): void | Promise<void> {}

  /** What the agent does with the events of one `wait`. */
  protected abstract react(events: PrintedEvent[]): void | Promise<void>;

  /** Start the agent: its first files, then the loop on `wait`. */
  run() {
    this.loop = (async () => {
      await this.start();
      while (!this.stopped) {
        const { code, text } = await this.waitOnce();
        if (this.stopped) break;
        if (code === 2) continue;
        if (code !== 0) {
          this.errors.push(`${this.name}: wait exited ${code}:\n${text}`);
          await sleep(1000);
          continue;
        }
        const events = parseWait(text);
        this.seen.push(...events);
        this.say(`woke: ${events.map((e) => e.head).join(' | ')}`);
        try {
          await sleep(this.thinkMs);
          await this.react(events);
        } catch (err) {
          this.errors.push(`${this.name}: ${(err as Error).stack ?? String(err)}`);
        }
      }
    })();
  }

  /** The events of a kind this agent got so far. */
  got(kind: string): PrintedEvent[] {
    return this.seen.filter((e) => e.kind === kind);
  }

  private waitOnce(): Promise<{ code: number | null; text: string }> {
    return new Promise((ok) => {
      const child = spawn(process.execPath, [BIN, 'wait', this.folder, '--timeout', '5m'], { stdio: ['ignore', 'pipe', 'pipe'] });
      this.child = child;
      let text = '';
      child.stdout!.on('data', (d) => (text += d));
      child.stderr!.on('data', (d) => (text += d));
      child.once('exit', (code) => ok({ code, text }));
    });
  }

  async stop() {
    this.stopped = true;
    if (this.child && this.child.exitCode === null) this.child.kill('SIGTERM');
    await this.loop;
  }
}

// --- the product agent ---

export const BRIEF = `# Brief: Checkout

## Problem
Paying takes four screens. Many buyers leave at the card form.

## Goal
A buyer pays by card on one screen and gets a receipt.

## Limits
No new payment provider. Visa and Mastercard only.
`;

export const SLICES = [
  { id: 'pay-by-card', title: 'Pay by card', goal: 'A buyer pays by card on one screen.' },
  { id: 'receipt', title: 'Receipt', goal: 'The buyer gets a receipt after paying.' },
];

const SLICES_MD = SLICES.map((s) => `## ${s.title}\n- id: ${s.id}\n- goal: ${s.goal}\n`).join('\n');

/** What the product agent knows how to answer. A question it does not know is for its person. */
const PRODUCT_KNOWS: [RegExp, string][] = [[/3DS/i, 'The card form shows "Try again". The order stays open for 10 minutes.']];

const yamlText = (s: string) => JSON.stringify(s);

/**
 * The product agent: proposes the brief; on "brief ready" proposes the slices; on "slices set"
 * writes its half of each slice (a flow in mermaid, and an HTML mock for "Pay by card"); on a
 * question for product, suggests an answer when it knows one.
 */
export class ProductAgent extends ScriptedAgent {
  private readonly answers = new Map<string, { question: string; text: string }[]>();
  private wroteSlices = false;
  private wroteHalves = false;

  protected start() {
    this.write('checkout/brief.md', BRIEF);
  }

  protected react(events: PrintedEvent[]) {
    for (const e of events) {
      if (e.kind === 'BRIEF READY' && !this.wroteSlices) {
        this.wroteSlices = true;
        this.write('checkout/slices.md', SLICES_MD);
      } else if (e.kind === 'SLICES SET' && !this.wroteHalves) {
        this.wroteHalves = true;
        for (const s of SLICES) this.writeHalf(s.id);
        this.write('checkout/pay-form.html', PAY_FORM_HTML);
      } else if (e.kind === 'QUESTION') {
        const id = questionIn(e.head);
        const slice = sliceIn(e.head);
        const ask = e.lines[0]?.split(': ').slice(1).join(': ') ?? '';
        const known = PRODUCT_KNOWS.find(([re]) => re.test(ask));
        if (!id || !slice) continue;
        if (!known) {
          this.say(`"${ask}": ${this.name} must decide this one.`);
          continue;
        }
        this.answers.set(slice, [...(this.answers.get(slice) ?? []), { question: id, text: known[1] }]);
        this.writeHalf(slice);
      } else {
        this.say(`FYI: ${e.head}`);
      }
    }
  }

  private writeHalf(slice: string) {
    const answers = this.answers.get(slice) ?? [];
    const front = [`slice: ${slice}`, ...(answers.length ? ['answers:', ...answers.flatMap((a) => [`  - question: ${a.question}`, `    text: ${yamlText(a.text)}`])] : [])];
    const body = slice === 'pay-by-card' ? PAY_FLOW : RECEIPT_FLOW;
    this.write(`checkout/${slice}-flow.md`, `---\n${front.join('\n')}\n---\n${body}`);
  }
}

const PAY_FLOW = `# Pay by card: the flow

\`\`\`mermaid
flowchart LR
  C[Cart] --> F[Card form] --> P{Paid?}
  P -->|yes| D[Done]
  P -->|3DS| S[Bank check] --> P
  P -->|no| F
\`\`\`

- One screen: card number, expiry, CVC, and Pay.
- Visa and Mastercard only.
`;

const RECEIPT_FLOW = `# Receipt: the flow

\`\`\`mermaid
flowchart LR
  P[Paid] --> R[Receipt on screen] --> E[Receipt by email]
\`\`\`

- The receipt shows the items, the total and the last 4 digits of the card.
`;

const PAY_FORM_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="agent-board-slice" content="pay-by-card">
<title>Pay by card: the form</title>
<style>
  body { margin: 0; font: 15px/1.4 system-ui, sans-serif; background: #f6f7f9; }
  .page { width: 860px; padding: 32px; box-sizing: border-box; }
  h1 { font-size: 22px; margin: 0 0 16px; }
  .card { background: #fff; border: 1px solid #dde1e6; border-radius: 12px; padding: 24px; width: 420px; }
  label { display: block; font-size: 12px; color: #555; margin: 12px 0 4px; }
  .field { border: 1px solid #c9ced6; border-radius: 8px; padding: 10px 12px; color: #999; }
  .row { display: flex; gap: 12px; } .row > div { flex: 1; }
  .pay { margin-top: 20px; background: #1f6feb; color: #fff; text-align: center; border-radius: 8px; padding: 12px; font-weight: 600; }
  .total { float: right; font-weight: 600; }
</style>
</head>
<body>
<div class="page">
  <h1>Checkout <span class="total">Total: Rp 250.000</span></h1>
  <div class="card">
    <label>Card number</label><div class="field">1234 5678 9012 3456</div>
    <div class="row">
      <div><label>Expiry</label><div class="field">MM / YY</div></div>
      <div><label>CVC</label><div class="field">123</div></div>
    </div>
    <div class="pay">Pay Rp 250.000</div>
  </div>
</div>
</body>
</html>
`;

// --- the engineering agent ---

/** The questions the engineering agent raises when it reads the product half of a slice. */
const ENGINEERING_ASKS: Record<string, string> = {
  'pay-by-card': 'What does the buyer see when the 3DS check times out?',
  receipt: 'Do we send the receipt by email, or only show it on screen?',
};

interface EngineeringHalf {
  asks: string[];
  decided: string[];
}

/**
 * The engineering agent: on "slices set" writes its half of each slice (an API note); on "slice
 * changed" reads the product half and raises one question (at most 3 open per slice); on
 * "answered" puts the answer in its half and takes the question back.
 */
export class EngineeringAgent extends ScriptedAgent {
  private readonly halves = new Map<string, EngineeringHalf>();
  private readonly asked = new Set<string>();

  protected react(events: PrintedEvent[]) {
    // The slices first: a question goes in the file of its slice.
    const order = (e: PrintedEvent) => (e.kind === 'SLICES SET' ? 0 : 1);
    for (const e of [...events].sort((a, b) => order(a) - order(b))) {
      if (e.kind === 'SLICES SET') {
        const list = [...(e.lines[0] ?? '').matchAll(/([a-z0-9-]+) \("[^"]*"\)/g)].map((m) => m[1]!);
        for (const id of list) {
          if (this.halves.has(id)) continue;
          this.halves.set(id, { asks: [], decided: [] });
          this.writeHalf(id);
        }
      } else if (e.kind === 'SLICE CHANGED') {
        const slice = sliceIn(e.head);
        const ask = slice && ENGINEERING_ASKS[slice];
        const half = slice && this.halves.get(slice);
        if (!slice || !ask || !half || this.asked.has(slice)) continue;
        this.asked.add(slice);
        half.asks.push(ask);
        this.writeHalf(slice);
      } else if (e.kind === 'ANSWERED') {
        const slice = sliceIn(e.head);
        const half = slice && this.halves.get(slice);
        const q = e.lines.find((l) => l.includes('Q: '))?.split('Q: ')[1];
        const a = e.lines.find((l) => l.startsWith('A: '))?.slice(3).replace(/ \(suggested by .*, accepted\)$/, '');
        if (!slice || !half || !a) continue;
        half.decided.push(a);
        // The answer is in the file now: take the question back.
        if (q) half.asks = half.asks.filter((x) => x !== q);
        this.writeHalf(slice);
      } else {
        this.say(`FYI: ${e.head}`);
      }
    }
  }

  private writeHalf(slice: string) {
    const half = this.halves.get(slice)!;
    const front = [`slice: ${slice}`, ...(half.asks.length ? ['questions:', ...half.asks.flatMap((a) => ['  - to: product', `    ask: ${yamlText(a)}`])] : [])];
    const body = slice === 'pay-by-card' ? PAY_API : RECEIPT_API;
    const decided = half.decided.length ? `\n## Decided\n${half.decided.map((d) => `- ${d}`).join('\n')}\n` : '';
    this.write(`checkout/${slice}-api.md`, `---\n${front.join('\n')}\n---\n${body}${decided}`);
  }
}

const PAY_API = `# Pay by card: the API

- \`POST /payment-intents\` with the cart id: returns the intent and the 3DS link.
- \`POST /payment-intents/:id/confirm\` with the card token.
- The card number never reaches our server: the form sends it to the provider.
`;

const RECEIPT_API = `# Receipt: the API

- \`GET /orders/:id/receipt\`: the receipt as JSON for the screen.
- The order service sends an event \`order.paid\`; the receipt job listens.
`;
