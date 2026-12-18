import type * as Y from 'yjs';
import { membersMap, type Member } from '../people';
import { createEpicDoc } from './maps';
import type { PersonSide } from './types';
import {
  addComponent,
  addLink,
  addMessage,
  addThread,
  addVersion,
  approve,
  confirmLink,
  setClaim,
  setCustomerVoice,
  setLease,
  setSummary,
  setThreadState,
  setThreadType,
  useProposal,
} from './writes';

/**
 * The "Checkout" epic of the reference screens (docs/v2-brief.md sections 5 to 7 and 14), built
 * with the writes, so it is the same document every time. Times are 15 December 2026, local time,
 * so the screens show 10:20 wherever they run.
 *
 * - Dewi (product), Arif (engineering), Sari (sales, no agent), Nia (engineering).
 * - 5 tasks from the proposal Dewi used: 1 Checkout flow (approved), 2 Card form UI (in review,
 *   Dewi approved, 1 open question for Arif), 3 Payments API (drafting, Arif's agent working,
 *   1 open question), 4 Receipt (waits on 2 and 3, 1 open question), 5 Refund in one tap (waits on
 *   4, one markdown draft, nobody working on it).
 * - Links 1>2, 1>3, 2>4, 3>4, 4>5 confirmed (the map branches at 1 and joins at 4); 3>5 suggested by Arif's agent.
 * - Thread 1 on the Pay screen follows brief section 7: Sari asks, Arif picks it up, his agent
 *   changes Pay screen and Validation rules, Dewi replies to the thread, Arif passes it on to his
 *   agent, his agent updates Pay screen, Dewi marks it a decision.
 */

/** 15 December 2026, local time. */
export const demoTime = (h: number, m: number, s = 0) => new Date(2026, 11, 15, h, m, s).getTime();

/** A clock time on the demo day (`h:m:s`) as a timestamp. */
export type DemoTime = (h: number, m: number, s?: number) => number;

export const DEMO_PEOPLE: readonly { name: string; side: PersonSide; agent: boolean }[] = [
  { name: 'Dewi', side: 'product', agent: true },
  { name: 'Arif', side: 'engineering', agent: true },
  { name: 'Sari', side: 'sales', agent: false },
  { name: 'Nia', side: 'engineering', agent: true },
];

/** Device id of a demo person's laptop (or browser, for Sari). */
export const demoDevice = (name: string) => `demo-${name.toLowerCase()}`;

/** Ids of the records other tracks' tests look up. */
export const DEMO_IDS = {
  epic: 'demo-checkout',
  tasks: { flow: 'task-flow', ui: 'task-ui', api: 'task-api', receipt: 'task-receipt', refund: 'task-refund' },
  payScreen: 'c-pay-screen',
  validationRules: 'c-validation-rules',
  thread1: 'th-ui-1',
  thread2: 'th-ui-2',
} as const;

const T = DEMO_IDS.tasks;

/** The look of the design's mock pages. Every demo page carries it inline: no external loads. */
const PAGE_CSS = `*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{font-family:Inter,system-ui,-apple-system,sans-serif;font-size:13px;color:#1d1d1f;background:#fff}
main{min-height:100%;max-width:440px;margin:0 auto;padding:22px;display:flex;flex-direction:column;gap:12px}
h1{margin:0;font-size:16px;font-weight:700}
p{margin:0}
.row{display:flex;justify-content:space-between;font-size:12px}
.mu{color:#5f5e58}
hr{width:100%;height:1px;margin:0;border:0;background:#e6e5df}
label{display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:600}
small{font-weight:500;color:#5f5e58}
input{height:30px;padding:0 8px;border:1px solid #d6d5cf;border-radius:6px;font:inherit;font-size:11.5px;font-weight:400;color:#1d1d1f;background:#fff}
input::placeholder{color:#77766f}
.pair{display:flex;gap:8px}
.pair>*{flex:1;min-width:0}
.grow{flex:1}
button{height:40px;border:0;border-radius:8px;background:#1d1d1f;color:#fff;font:inherit;font-weight:600}`;

const page = (body: string, css = '') => `<style>\n${PAGE_CSS}${css ? `\n${css}` : ''}\n</style>\n${body}`;

/**
 * The Pay screen of Card form UI, as Dewi's agent first drew it: no email field yet.
 * `heading` lets the team e2e start from a typo ("Pay for your oder") that Arif's agent fixes later.
 * Arif's agent adds the email field by inserting a label before the `  <div class="grow">` line.
 */
export function demoPayScreen(opts: { heading?: string; email?: 'none' | 'required' | 'guests' } = {}): string {
  const email =
    opts.email === 'required'
      ? '  <label>Email for your receipt <input type="email" placeholder="you@example.com" required></label>\n'
      : opts.email === 'guests'
        ? '  <label>Email for your receipt <small>guests only</small> <input type="email" placeholder="you@example.com" data-required="guest"></label>\n'
        : '';
  return page(`<main>
  <h1>${opts.heading ?? 'Pay for your order'}</h1>
  <p class="row"><span class="mu">2 items</span><b>€48.00</b></p>
  <hr>
  <label>Card number <input placeholder="1234 1234 1234 1234"></label>
  <div class="pair">
    <label>Expiry <input placeholder="MM / YY"></label>
    <label>CVC <input placeholder="123"></label>
  </div>
${email}  <div class="grow"></div>
  <button>Pay €48.00</button>
</main>
`);
}

const PAY_SCREEN_V1 = demoPayScreen();
const PAY_SCREEN_V2 = demoPayScreen({ email: 'required' });
const PAY_SCREEN_V3 = demoPayScreen({ email: 'guests' });

const DECLINED_CARD = page(
  `<main>
  <h1>Pay for your order</h1>
  <p class="error" role="alert">Your bank said no. Try another card.</p>
  <input aria-label="Card number" placeholder="1234 1234 1234 1234">
  <div class="pair">
    <input aria-label="Expiry" placeholder="MM / YY">
    <input aria-label="CVC" placeholder="CVC">
  </div>
  <div class="grow"></div>
  <button>Try again</button>
</main>
`,
  `main{padding:16px;gap:10px}
h1{font-size:13px}
.error{background:#fdecef;color:#a11d34;border-radius:6px;padding:7px 8px;font-size:11px;line-height:1.4}
.pair{gap:6px}
button{height:32px;border-radius:7px;font-size:12px}`,
);

const CHECKOUT_STEPS = page(
  `<main>
  <h1>Pay for your order</h1>
  <p class="mu">One screen, four steps. A declined card goes back to Pay.</p>
  <ol class="steps">
    <li class="done">Cart</li>
    <li class="now">Pay</li>
    <li>3-D Secure</li>
    <li class="paid">Paid</li>
  </ol>
  <p class="declined">Declined: back to Pay</p>
</main>
`,
  `.steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;counter-reset:s}
.steps li{counter-increment:s;display:flex;align-items:center;gap:10px;height:36px;padding:0 10px;border:1.5px solid #1d1d1f;border-radius:7px;font-size:12px;font-weight:600}
.steps li::before{content:counter(s);width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:#f3f2ee;font-size:10.5px}
.steps .done{border-color:#d6d5cf;color:#5f5e58}
.steps .now{background:#1d1d1f;color:#fff}
.steps .now::before{background:#fff;color:#1d1d1f}
.steps .paid{border-color:#17803d;color:#17803d}
.declined{align-self:flex-start;border:1.5px solid #a11d34;color:#a11d34;border-radius:7px;padding:5px 9px;font-size:11.5px;font-weight:600}`,
);

const RECEIPT_PAGE = page(
  `<main>
  <div class="ok" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg></div>
  <h1>Paid · €48.00</h1>
  <p class="mu">We sent the receipt to your email.</p>
  <hr>
  <p class="row"><span class="mu">2 items</span><b>€48.00</b></p>
  <p class="row"><span class="mu">Card</span><span>ending 4242</span></p>
  <div class="grow"></div>
  <button class="ghost">Back to the shop</button>
</main>
`,
  `main{align-items:stretch;text-align:center}
.ok{align-self:center;width:44px;height:44px;border-radius:50%;background:#17803d;display:grid;place-items:center;margin-top:8px}
.row{text-align:left}
.ghost{background:#fff;color:#1d1d1f;border:1.5px solid #1d1d1f}`,
);

const RULES_V1 = `# Validation

- Card number: check while typing
- Expiry: not in the past
- Errors show under the field, in words
`;

const RULES_V2 = RULES_V1.replace('- Errors show', '- Email: required for guests only\n- Errors show');

function addPeople(doc: Y.Doc, t: DemoTime) {
  const members = membersMap(doc);
  DEMO_PEOPLE.forEach((p, i) => {
    const pk = demoDevice(p.name);
    members.set(pk, { pk, name: p.name, side: p.side, kind: p.agent ? 'cli' : 'browser', by: i === 0 ? null : demoDevice('Dewi'), at: t(9, i), sig: '' } satisfies Member);
  });
}

function addEpicChat(doc: Y.Doc, t: DemoTime) {
  addMessage(doc, { id: 'm-epic-1', thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: 'Split the brief into tasks.', at: t(9, 30) });
  const proposal = addMessage(doc, {
    id: 'm-epic-2',
    thread: 'epic',
    by: 'Dewi',
    byAgent: true,
    to: 'thread',
    text: 'I suggest 5 tasks and 5 links.',
    at: t(9, 31),
    proposal: {
      tasks: [
        { key: 'flow', title: 'Checkout flow', goal: 'Cart, pay, 3-D Secure and paid, as one flow on the cart screen.' },
        { key: 'ui', title: 'Card form UI', goal: 'The buyer pays by card on the cart screen, without a new page.' },
        { key: 'api', title: 'Payments API', goal: 'Take card payments through the provider we have.' },
        { key: 'receipt', title: 'Receipt', goal: 'Every buyer gets a receipt, guests by email.' },
        { key: 'refund', title: 'Refund in one tap', goal: 'Support refunds a payment in one tap.' },
      ],
      links: [
        { from: 'flow', to: 'ui' },
        { from: 'flow', to: 'api' },
        { from: 'ui', to: 'receipt' },
        { from: 'api', to: 'receipt' },
        { from: 'receipt', to: 'refund' },
      ],
    },
  });
  useProposal(doc, proposal, { by: 'Dewi', at: t(9, 35), idOf: (kind, key) => (kind === 'task' ? `task-${key}` : `link-${key.replace('->', '-')}`) });
  for (const id of ['link-flow-ui', 'link-flow-api', 'link-ui-receipt', 'link-api-receipt', 'link-receipt-refund']) confirmLink(doc, id, { by: 'Arif' });

  addMessage(doc, { id: 'm-epic-3', thread: 'epic', by: 'Arif', byAgent: false, to: 'agent', text: 'Refund needs the payments API. Add that link.', at: t(10, 37) });
  addLink(doc, { id: 'link-api-refund', from: T.api, to: T.refund, by: 'Arif', byAgent: true, at: t(10, 38) });
  addMessage(doc, {
    id: 'm-epic-4',
    thread: 'epic',
    by: 'Arif',
    byAgent: true,
    to: 'thread',
    text: 'Added a suggested link on the map: Payments API before Refund in one tap. A person needs to confirm it.',
    at: t(10, 38),
  });
}

/** 1 · Checkout flow: approved by Dewi and Arif. */
function addCheckoutFlow(doc: Y.Doc, t: DemoTime) {
  const by = { by: 'Dewi', byAgent: true };
  addComponent(doc, { ...by, id: 'c-flow-page', versionId: 'v-flow-page-1', task: T.flow, type: 'page', title: 'Checkout steps', file: 'checkout-steps.html', at: t(9, 40), text: CHECKOUT_STEPS });
  addComponent(doc, { ...by, id: 'c-flow-diagram', versionId: 'v-flow-diagram-1', task: T.flow, type: 'diagram', title: 'Checkout flow', file: 'checkout-flow.mmd', at: t(9, 41), text: 'flowchart LR\n  Cart --> Pay --> 3DS[3-D Secure] --> Paid\n  Pay --> Declined\n  Declined --> Pay\n' });
  addComponent(doc, { ...by, id: 'c-flow-errors', versionId: 'v-flow-errors-1', task: T.flow, type: 'diagram', title: 'When payment fails', file: 'payment-fails.mmd', at: t(9, 42), text: 'flowchart LR\n  Pay --> Declined --> Retry[Try another card]\n' });
  addComponent(doc, { ...by, id: 'c-flow-notes', versionId: 'v-flow-notes-1', task: T.flow, type: 'markdown', title: 'Flow notes', file: 'flow-notes.md', at: t(9, 43), text: '# Flow notes\n\n- One screen: the cart.\n- No saved cards in this version.\n' });
  setSummary(doc, {
    task: T.flow,
    short: 'One checkout flow on the cart screen, from cart to paid.',
    goal: 'Cart, pay, 3-D Secure and paid, as one flow on the cart screen.',
    decided: ['The buyer never leaves the cart screen'],
    open: [],
    doneWhen: ['Every step has a screen', 'A declined card goes back to Pay'],
    size: 'S',
    by: 'Dewi',
    byAgent: true,
    at: t(9, 45),
    historyId: 'h-flow-summary-1',
  });
  approve(doc, { task: T.flow, side: 'product', person: 'Dewi', at: t(9, 50), device: demoDevice('Dewi'), historyId: 'h-flow-approve-product-1' });
  approve(doc, { task: T.flow, side: 'engineering', person: 'Arif', at: t(9, 55), device: demoDevice('Arif'), historyId: 'h-flow-approve-engineering-1' });
}

/** 2 · Card form UI: the task board and the comment chat of the reference screens. */
function addCardFormUi(doc: Y.Doc, t: DemoTime, opts: { payScreen: string; start: boolean }) {
  const dewisAgent = { by: 'Dewi', byAgent: true };
  addComponent(doc, { ...dewisAgent, id: DEMO_IDS.payScreen, versionId: 'v-pay-1', task: T.ui, type: 'page', title: 'Pay screen', file: 'pay-screen.html', text: opts.payScreen, at: t(10, 0) });
  addComponent(doc, {
    ...dewisAgent,
    id: 'c-declined-card',
    versionId: 'v-declined-1',
    task: T.ui,
    type: 'page',
    title: 'Declined card',
    file: 'declined-card.html',
    at: t(10, 1),
    text: DECLINED_CARD,
  });
  addComponent(doc, {
    by: 'Arif',
    byAgent: true,
    id: 'c-card-states',
    versionId: 'v-states-1',
    task: T.ui,
    type: 'diagram',
    title: 'Card form states',
    file: 'card-form-states.mmd',
    at: t(10, 2),
    // Left to right with tight spacing, so it reads at the box's width (like the design's states).
    text: '%%{init: {"flowchart": {"rankSpacing": 14, "nodeSpacing": 14}}}%%\nflowchart LR\n  Empty --> Filling --> Paying\n  Paying --> TDS[3-D Secure] --> Paid\n  Paying --> Declined\n  Declined --> Filling\n',
  });
  addComponent(doc, { ...dewisAgent, id: DEMO_IDS.validationRules, versionId: 'v-rules-1', task: T.ui, type: 'markdown', title: 'Validation rules', file: 'validation-rules.md', text: RULES_V1, at: t(10, 3) });
  addComponent(doc, {
    by: 'Nia',
    byAgent: false,
    id: 'c-error-copy',
    versionId: 'v-copy-1',
    task: T.ui,
    type: 'markdown',
    title: 'Copy for errors',
    file: 'copy-for-errors.md',
    at: t(10, 4),
    text: '# Error copy\n\n- "Your bank said no. Try another card."\n- "This card has expired."\n- "Check the card number."\n',
  });
  setSummary(doc, {
    task: T.ui,
    short: 'A card form on the cart screen, with clear errors and 3-D Secure.',
    goal: 'The buyer pays by card on the cart screen, without a new page.',
    decided: ['No saved cards in this version'],
    // Thread 2's question is open from 10:21; the full demo adds it to the summary at 10:28.
    open: opts.start ? ['Does 3-D Secure open in a popup or a new page?'] : [],
    doneWhen: ['Pays on the cart screen', 'Declined card keeps the form', '3-D Secure returns to the page', 'Errors show under the field'],
    size: 'M',
    by: 'Dewi',
    byAgent: true,
    at: t(10, 10),
    historyId: 'h-ui-summary-1',
  });
}

/** Thread 1 on the Pay screen, in the order of brief section 7. */
function addThreadOne(doc: Y.Doc, t: DemoTime) {
  const th = DEMO_IDS.thread1;
  addThread(doc, {
    id: th,
    messageId: 'm-ui-1-1',
    task: T.ui,
    component: DEMO_IDS.payScreen,
    anchor: { x: 0.95, y: 0.5, label: 'Email field' },
    by: 'Sari',
    text: 'Customers ask this a lot: can guests get the receipt by email?',
    at: t(10, 20),
  });
  setClaim(doc, th, { person: 'Arif', device: demoDevice('Arif'), at: t(10, 22) });
  addMessage(doc, { id: 'm-ui-1-2', thread: th, by: 'Arif', byAgent: false, to: 'agent', text: 'Add an email field for guests, under the card fields. Update the rules too.', at: t(10, 22, 30) });
  setThreadState(doc, th, 'agent-working');
  const arifsAgent = { by: 'Arif', byAgent: true, thread: th, device: demoDevice('Arif') };
  const pay2 = addVersion(doc, { ...arifsAgent, id: 'v-pay-2', component: DEMO_IDS.payScreen, text: PAY_SCREEN_V2, at: t(10, 23) })!;
  const rules2 = addVersion(doc, { ...arifsAgent, id: 'v-rules-2', component: DEMO_IDS.validationRules, text: RULES_V2, at: t(10, 23) })!;
  addMessage(doc, { id: 'm-ui-1-3', thread: th, by: 'Arif', byAgent: true, to: 'thread', text: 'Done. I changed 2 components.', change: [pay2, rules2], at: t(10, 23, 30) });
  setThreadState(doc, th, 'change-ready');
  // Dewi replies to the thread, not to an agent. Arif passes it on.
  addMessage(doc, { id: 'm-ui-1-4', thread: th, by: 'Dewi', byAgent: false, to: 'thread', text: 'Required only for guests, please. Logged-in buyers already have an email.', at: t(10, 25) });
  addMessage(doc, { id: 'm-ui-1-5', thread: th, by: 'Arif', byAgent: false, to: 'agent', text: 'Make it required only for guests.', at: t(10, 25, 40) });
  setThreadState(doc, th, 'agent-working');
  const pay3 = addVersion(doc, { ...arifsAgent, id: 'v-pay-3', component: DEMO_IDS.payScreen, text: PAY_SCREEN_V3, at: t(10, 26) })!;
  addMessage(doc, { id: 'm-ui-1-6', thread: th, by: 'Arif', byAgent: true, to: 'thread', text: 'Updated: required for guests only.', change: [pay3], at: t(10, 26, 30) });
  setThreadState(doc, th, 'change-ready');
  setThreadType(doc, th, 'decision', { text: "Guests give an email for the receipt. Logged-in buyers don't.", by: 'Dewi', at: t(10, 27) });

  // Dewi's agent updates the summary with the decision; then Dewi approves.
  setSummary(doc, {
    task: T.ui,
    short: 'A card form on the cart screen, with clear errors and 3-D Secure.',
    goal: 'The buyer pays by card on the cart screen, without a new page.',
    decided: ['Guests give an email for the receipt', 'No saved cards in this version'],
    open: ['Does 3-D Secure open in a popup or a new page?'],
    doneWhen: ['Pays on the cart screen', 'Declined card keeps the form', '3-D Secure returns to the page', 'Errors show under the field'],
    size: 'M',
    by: 'Dewi',
    byAgent: true,
    at: t(10, 28),
    historyId: 'h-ui-summary-2',
  });
  approve(doc, { task: T.ui, side: 'product', person: 'Dewi', at: t(10, 31), device: demoDevice('Dewi'), historyId: 'h-ui-approve-product-1' });
}

/** Threads 2 to 4 of Card form UI (numbered by time: 10:21, 10:29, 10:32): a question for Arif (it blocks approval), one resolved, one nobody has. */
function addOtherUiThreads(doc: Y.Doc, t: DemoTime) {
  addThread(doc, {
    id: DEMO_IDS.thread2,
    messageId: 'm-ui-2-1',
    task: T.ui,
    component: DEMO_IDS.payScreen,
    anchor: { x: 0.95, y: 0.92, label: 'Pay button' },
    type: 'question',
    to: { person: 'Arif' },
    by: 'Dewi',
    text: 'Does 3-D Secure open in a popup or a new page?',
    at: t(10, 21),
  });
  const t3 = addThread(doc, {
    id: 'th-ui-3',
    messageId: 'm-ui-3-1',
    task: T.ui,
    component: 'c-card-states',
    anchor: { x: 0.78, y: 0.38, label: '3-D Secure' },
    by: 'Arif',
    text: 'Paying can also end in 3-D Secure. I added that state.',
    at: t(10, 29),
  });
  setThreadState(doc, t3, 'resolved');
  addThread(doc, {
    id: 'th-ui-4',
    messageId: 'm-ui-4-1',
    task: T.ui,
    component: DEMO_IDS.validationRules,
    anchor: { x: 0.47, y: 0.38, label: 'Expiry' },
    by: 'Nia',
    text: 'Should the expiry error name the month?',
    at: t(10, 32),
  });
}

/** 3 · Payments API: drafting, Arif's agent is changing it now, 1 open question for product. */
function addPaymentsApi(doc: Y.Doc, t: DemoTime) {
  const arifsAgent = { by: 'Arif', byAgent: true, task: T.api };
  addComponent(doc, { ...arifsAgent, id: 'c-api-sequence', versionId: 'v-api-sequence-1', type: 'diagram', title: 'Payment sequence', file: 'payment-sequence.mmd', at: t(10, 6), text: 'sequenceDiagram\n  Page->>API: create payment\n  API->>Provider: charge\n  Provider-->>API: needs_3ds or paid\n  API-->>Page: status\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-states', versionId: 'v-api-states-1', type: 'diagram', title: 'Payment states', file: 'payment-states.mmd', at: t(10, 7), text: 'stateDiagram-v2\n  [*] --> pending\n  pending --> needs_3ds\n  pending --> paid\n  pending --> declined\n  needs_3ds --> paid\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-endpoints', versionId: 'v-api-endpoints-1', type: 'markdown', title: 'Endpoints', file: 'endpoints.md', at: t(10, 8), text: '# Endpoints\n\n- `POST /payments`: create a payment\n- `GET /payments/:id`: its status\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-errors', versionId: 'v-api-errors-1', type: 'markdown', title: 'Error codes', file: 'error-codes.md', at: t(10, 9), text: '# Error codes\n\n- `card_declined`\n- `expired_card`\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-idempotency', versionId: 'v-api-idempotency-1', type: 'markdown', title: 'Retries', file: 'retries.md', at: t(10, 10), text: '# Retries\n\nEvery request carries an idempotency key.\n' });

  addThread(doc, {
    id: 'th-api-1',
    messageId: 'm-api-1-1',
    task: T.api,
    component: 'c-api-states',
    anchor: { x: 0.3, y: 0.15, label: 'pending' },
    type: 'question',
    to: { side: 'product' },
    by: 'Arif',
    text: 'Which currencies do we take at launch?',
    at: t(10, 30),
  });
  const working = addThread(doc, {
    id: 'th-api-2',
    messageId: 'm-api-2-1',
    task: T.api,
    component: 'c-api-sequence',
    anchor: { x: 0.45, y: 0.25, label: 'charge' },
    by: 'Nia',
    text: 'The provider can answer late. Add a timeout?',
    at: t(10, 33),
  });
  setClaim(doc, working, { person: 'Arif', device: demoDevice('Arif'), at: t(10, 39) });
  addMessage(doc, { id: 'm-api-2-2', thread: working, by: 'Arif', byAgent: false, to: 'agent', text: 'Add a 30 second timeout to the charge call.', at: t(10, 39, 30) });
  setThreadState(doc, working, 'agent-working');
  setLease(doc, { component: 'c-api-sequence', thread: working, person: 'Arif', at: t(10, 40), device: demoDevice('Arif') });
}

/** 4 · Receipt: waits on 2 and 3; Sari asked a question. */
function addReceipt(doc: Y.Doc, t: DemoTime) {
  const dewisAgent = { by: 'Dewi', byAgent: true, task: T.receipt };
  addComponent(doc, { ...dewisAgent, id: 'c-receipt-page', versionId: 'v-receipt-page-1', type: 'page', title: 'Receipt', file: 'receipt.html', at: t(10, 11), text: RECEIPT_PAGE });
  addComponent(doc, { ...dewisAgent, id: 'c-receipt-email', versionId: 'v-receipt-email-1', type: 'markdown', title: 'Receipt email', file: 'receipt-email.md', at: t(10, 12), text: '# Receipt email\n\nSubject: Your receipt\n\n- Items, total, card ending\n' });
  addThread(doc, {
    id: 'th-receipt-1',
    messageId: 'm-receipt-1-1',
    task: T.receipt,
    component: 'c-receipt-page',
    anchor: { x: 0.3, y: 0.08, label: 'Total' },
    type: 'question',
    to: { side: 'product' },
    by: 'Sari',
    text: 'Business customers ask for the VAT number on the receipt. Can we show it?',
    at: t(10, 31),
  });
}

/** 5 · Refund in one tap: one markdown draft, nobody working on it. */
function addRefund(doc: Y.Doc, t: DemoTime) {
  addComponent(doc, {
    by: 'Dewi',
    byAgent: true,
    id: 'c-refund-draft',
    versionId: 'v-refund-draft-1',
    task: T.refund,
    type: 'markdown',
    title: 'Refund',
    file: 'refund.md',
    at: t(9, 36),
    text: '# Refund in one tap\n\nDraft. Support opens the order and taps Refund.\n',
  });
}

export interface DemoEpicOptions {
  /** Maps a clock time of the demo day to a timestamp. Default `demoTime` (15 December 2026). */
  time?: DemoTime;
  /** Add Dewi, Arif, Sari and Nia as members. Default true. Live peers join for real instead. */
  people?: boolean;
  /**
   * `'full'` (default): Card form UI after thread 1, decided and approved by Dewi.
   * `'start'`: Card form UI before thread 1: the first Pay screen, no approval, thread 2's
   * question for Arif open. Its threads then number 1 to 3.
   */
  cardFormUi?: 'full' | 'start';
  /** Text of the first Pay screen. Default `demoPayScreen()`. */
  payScreen?: string;
  /** Epic id. Default `DEMO_IDS.epic`. */
  id?: string;
}

export function demoEpic(opts: DemoEpicOptions = {}): Y.Doc {
  const t = opts.time ?? demoTime;
  const start = opts.cardFormUi === 'start';
  const doc = createEpicDoc(
    {
      title: 'Checkout',
      problem: 'Paying takes three pages, and guests get no receipt. Many buyers leave at the card step.',
      goal: 'A buyer pays by card on one screen and gets a receipt.',
      limits: 'No new payment provider.',
      customerVoice: null,
    },
    { id: opts.id ?? DEMO_IDS.epic },
  );
  doc.transact(() => {
    if (opts.people !== false) addPeople(doc, t);
    setCustomerVoice(
      doc,
      { text: 'Customers ask for a receipt by email, also when they pay as a guest.', by: 'Sari', at: t(9, 20) },
      { historyId: 'h-epic-voice-1' },
    );
    addEpicChat(doc, t);
    addCheckoutFlow(doc, t);
    addCardFormUi(doc, t, { payScreen: opts.payScreen ?? PAY_SCREEN_V1, start });
    if (!start) addThreadOne(doc, t);
    addOtherUiThreads(doc, t);
    addPaymentsApi(doc, t);
    addReceipt(doc, t);
    addRefund(doc, t);
  });
  return doc;
}
