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
 * - Links 1>2, 2>4, 3>4, 4>5 confirmed; 3>5 suggested by Arif's agent.
 * - Thread 1 on the Pay screen follows brief section 7: Sari asks, Arif picks it up, his agent
 *   changes Pay screen and Validation rules, Dewi replies to the thread, Arif passes it on to his
 *   agent, his agent updates Pay screen, Dewi marks it a decision.
 */

/** 15 December 2026, local time. */
export const demoTime = (h: number, m: number, s = 0) => new Date(2026, 11, 15, h, m, s).getTime();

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

const PAY_SCREEN_V1 = `<main class="pay">
  <h1>Pay for your order</h1>
  <p class="row"><span>2 items</span><b>€48.00</b></p>
  <label>Card number <input placeholder="1234 1234 1234 1234"></label>
  <div class="row">
    <label>Expiry <input placeholder="MM / YY"></label>
    <label>CVC <input placeholder="123"></label>
  </div>
  <button>Pay €48.00</button>
</main>
`;

const PAY_SCREEN_V2 = PAY_SCREEN_V1.replace(
  '  <button>',
  '  <label>Email for your receipt <input type="email" placeholder="you@example.com" required></label>\n  <button>',
);

const PAY_SCREEN_V3 = PAY_SCREEN_V1.replace(
  '  <button>',
  '  <label>Email for your receipt <small>guests only</small> <input type="email" placeholder="you@example.com" data-required="guest"></label>\n  <button>',
);

const RULES_V1 = `# Validation

- Card number: check while typing
- Expiry: not in the past
- Errors show under the field, in words
`;

const RULES_V2 = RULES_V1.replace('- Errors show', '- Email: required for guests only\n- Errors show');

function addPeople(doc: Y.Doc) {
  const members = membersMap(doc);
  DEMO_PEOPLE.forEach((p, i) => {
    const pk = demoDevice(p.name);
    members.set(pk, { pk, name: p.name, side: p.side, kind: p.agent ? 'cli' : 'browser', by: i === 0 ? null : demoDevice('Dewi'), at: demoTime(9, i), sig: '' } satisfies Member);
  });
}

function addEpicChat(doc: Y.Doc) {
  addMessage(doc, { id: 'm-epic-1', thread: 'epic', by: 'Dewi', byAgent: false, to: 'agent', text: 'Split the brief into tasks.', at: demoTime(9, 30) });
  const proposal = addMessage(doc, {
    id: 'm-epic-2',
    thread: 'epic',
    by: 'Dewi',
    byAgent: true,
    to: 'thread',
    text: 'I suggest 5 tasks and 4 links.',
    at: demoTime(9, 31),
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
        { from: 'ui', to: 'receipt' },
        { from: 'api', to: 'receipt' },
        { from: 'receipt', to: 'refund' },
      ],
    },
  });
  useProposal(doc, proposal, { by: 'Dewi', at: demoTime(9, 35), idOf: (kind, key) => (kind === 'task' ? `task-${key}` : `link-${key.replace('->', '-')}`) });
  for (const id of ['link-flow-ui', 'link-ui-receipt', 'link-api-receipt', 'link-receipt-refund']) confirmLink(doc, id, { by: 'Arif' });

  addMessage(doc, { id: 'm-epic-3', thread: 'epic', by: 'Arif', byAgent: false, to: 'agent', text: 'Refund needs the payments API. Add that link.', at: demoTime(10, 37) });
  addLink(doc, { id: 'link-api-refund', from: T.api, to: T.refund, by: 'Arif', byAgent: true, at: demoTime(10, 38) });
  addMessage(doc, {
    id: 'm-epic-4',
    thread: 'epic',
    by: 'Arif',
    byAgent: true,
    to: 'thread',
    text: 'Added a suggested link on the map: Payments API before Refund in one tap. A person needs to confirm it.',
    at: demoTime(10, 38),
  });
}

/** 1 · Checkout flow: approved by Dewi and Arif. */
function addCheckoutFlow(doc: Y.Doc) {
  const by = { by: 'Dewi', byAgent: true };
  addComponent(doc, { ...by, id: 'c-flow-page', versionId: 'v-flow-page-1', task: T.flow, type: 'page', title: 'Checkout steps', file: 'checkout-steps.html', at: demoTime(9, 40), text: '<main><h1>Pay for your order</h1><ol><li>Cart</li><li>Pay</li><li>3-D Secure</li><li>Paid</li></ol></main>\n' });
  addComponent(doc, { ...by, id: 'c-flow-diagram', versionId: 'v-flow-diagram-1', task: T.flow, type: 'diagram', title: 'Checkout flow', file: 'checkout-flow.mmd', at: demoTime(9, 41), text: 'flowchart LR\n  Cart --> Pay --> 3DS[3-D Secure] --> Paid\n  Pay --> Declined\n  Declined --> Pay\n' });
  addComponent(doc, { ...by, id: 'c-flow-errors', versionId: 'v-flow-errors-1', task: T.flow, type: 'diagram', title: 'When payment fails', file: 'payment-fails.mmd', at: demoTime(9, 42), text: 'flowchart LR\n  Pay --> Declined --> Retry[Try another card]\n' });
  addComponent(doc, { ...by, id: 'c-flow-notes', versionId: 'v-flow-notes-1', task: T.flow, type: 'markdown', title: 'Flow notes', file: 'flow-notes.md', at: demoTime(9, 43), text: '# Flow notes\n\n- One screen: the cart.\n- No saved cards in this version.\n' });
  setSummary(doc, {
    task: T.flow,
    goal: 'Cart, pay, 3-D Secure and paid, as one flow on the cart screen.',
    decided: ['The buyer never leaves the cart screen'],
    open: [],
    doneWhen: ['Every step has a screen', 'A declined card goes back to Pay'],
    size: 'S',
    by: 'Dewi',
    at: demoTime(9, 45),
  });
  approve(doc, { task: T.flow, side: 'product', person: 'Dewi', at: demoTime(9, 50), device: demoDevice('Dewi') });
  approve(doc, { task: T.flow, side: 'engineering', person: 'Arif', at: demoTime(9, 55), device: demoDevice('Arif') });
}

/** 2 · Card form UI: the task board and the comment chat of the reference screens. */
function addCardFormUi(doc: Y.Doc) {
  const dewisAgent = { by: 'Dewi', byAgent: true };
  addComponent(doc, { ...dewisAgent, id: DEMO_IDS.payScreen, versionId: 'v-pay-1', task: T.ui, type: 'page', title: 'Pay screen', file: 'pay-screen.html', text: PAY_SCREEN_V1, at: demoTime(10, 0) });
  addComponent(doc, {
    ...dewisAgent,
    id: 'c-declined-card',
    versionId: 'v-declined-1',
    task: T.ui,
    type: 'page',
    title: 'Declined card',
    file: 'declined-card.html',
    at: demoTime(10, 1),
    text: '<main class="pay">\n  <h1>Pay for your order</h1>\n  <p class="error">Your bank said no. Try another card.</p>\n  <label>Card number <input placeholder="1234 1234 1234 1234"></label>\n  <button>Try again</button>\n</main>\n',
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
    at: demoTime(10, 2),
    text: 'stateDiagram-v2\n  [*] --> Empty\n  Empty --> Filling\n  Filling --> Paying\n  Paying --> 3DS: 3-D Secure\n  Paying --> Declined\n  Paying --> Paid\n  3DS --> Paid\n  Declined --> Filling\n',
  });
  addComponent(doc, { ...dewisAgent, id: DEMO_IDS.validationRules, versionId: 'v-rules-1', task: T.ui, type: 'markdown', title: 'Validation rules', file: 'validation-rules.md', text: RULES_V1, at: demoTime(10, 3) });
  addComponent(doc, {
    by: 'Nia',
    byAgent: false,
    id: 'c-error-copy',
    versionId: 'v-copy-1',
    task: T.ui,
    type: 'markdown',
    title: 'Copy for errors',
    file: 'copy-for-errors.md',
    at: demoTime(10, 4),
    text: '# Error copy\n\n- "Your bank said no. Try another card."\n- "This card has expired."\n- "Check the card number."\n',
  });
  setSummary(doc, {
    task: T.ui,
    goal: 'The buyer pays by card on the cart screen, without a new page.',
    decided: ['No saved cards in this version'],
    open: [],
    doneWhen: ['Pays on the cart screen', 'Declined card keeps the form', '3-D Secure returns to the page', 'Errors show under the field'],
    size: 'M',
    by: 'Dewi',
    at: demoTime(10, 10),
  });
}

/** Thread 1 on the Pay screen, in the order of brief section 7. */
function addThreadOne(doc: Y.Doc) {
  const th = DEMO_IDS.thread1;
  addThread(doc, {
    id: th,
    messageId: 'm-ui-1-1',
    task: T.ui,
    component: DEMO_IDS.payScreen,
    anchor: { x: 0.5, y: 0.5, label: 'Email field' },
    by: 'Sari',
    text: 'Customers ask this a lot: can guests get the receipt by email?',
    at: demoTime(10, 20),
  });
  setClaim(doc, th, { person: 'Arif', device: demoDevice('Arif'), at: demoTime(10, 22) });
  addMessage(doc, { id: 'm-ui-1-2', thread: th, by: 'Arif', byAgent: false, to: 'agent', text: 'Add an email field for guests, under the card fields. Update the rules too.', at: demoTime(10, 22, 30) });
  setThreadState(doc, th, 'agent-working');
  const arifsAgent = { by: 'Arif', byAgent: true, thread: th, device: demoDevice('Arif') };
  const pay2 = addVersion(doc, { ...arifsAgent, id: 'v-pay-2', component: DEMO_IDS.payScreen, text: PAY_SCREEN_V2, at: demoTime(10, 23) })!;
  const rules2 = addVersion(doc, { ...arifsAgent, id: 'v-rules-2', component: DEMO_IDS.validationRules, text: RULES_V2, at: demoTime(10, 23) })!;
  addMessage(doc, { id: 'm-ui-1-3', thread: th, by: 'Arif', byAgent: true, to: 'thread', text: 'Done. I changed 2 components.', change: [pay2, rules2], at: demoTime(10, 23, 30) });
  setThreadState(doc, th, 'change-ready');
  // Dewi replies to the thread, not to an agent. Arif passes it on.
  addMessage(doc, { id: 'm-ui-1-4', thread: th, by: 'Dewi', byAgent: false, to: 'thread', text: 'Required only for guests, please. Logged-in buyers already have an email.', at: demoTime(10, 25) });
  addMessage(doc, { id: 'm-ui-1-5', thread: th, by: 'Arif', byAgent: false, to: 'agent', text: 'Make it required only for guests.', at: demoTime(10, 25, 40) });
  setThreadState(doc, th, 'agent-working');
  const pay3 = addVersion(doc, { ...arifsAgent, id: 'v-pay-3', component: DEMO_IDS.payScreen, text: PAY_SCREEN_V3, at: demoTime(10, 26) })!;
  addMessage(doc, { id: 'm-ui-1-6', thread: th, by: 'Arif', byAgent: true, to: 'thread', text: 'Updated: required for guests only.', change: [pay3], at: demoTime(10, 26, 30) });
  setThreadState(doc, th, 'change-ready');
  setThreadType(doc, th, 'decision', { text: "Guests give an email for the receipt. Logged-in buyers don't.", by: 'Dewi', at: demoTime(10, 27) });

  // Dewi's agent updates the summary with the decision; then Dewi approves.
  setSummary(doc, {
    task: T.ui,
    goal: 'The buyer pays by card on the cart screen, without a new page.',
    decided: ['Guests give an email for the receipt', 'No saved cards in this version'],
    open: ['Does 3-D Secure open in a popup or a new page?'],
    doneWhen: ['Pays on the cart screen', 'Declined card keeps the form', '3-D Secure returns to the page', 'Errors show under the field'],
    size: 'M',
    by: 'Dewi',
    at: demoTime(10, 28),
  });
  approve(doc, { task: T.ui, side: 'product', person: 'Dewi', at: demoTime(10, 31), device: demoDevice('Dewi') });
}

/** Threads 2 to 4 of Card form UI (numbered by time: 10:21, 10:29, 10:32): a question for Arif (it blocks approval), one resolved, one nobody has. */
function addOtherUiThreads(doc: Y.Doc) {
  addThread(doc, {
    id: DEMO_IDS.thread2,
    messageId: 'm-ui-2-1',
    task: T.ui,
    component: DEMO_IDS.payScreen,
    anchor: { x: 0.5, y: 0.6, label: 'Pay button' },
    type: 'question',
    to: { person: 'Arif' },
    by: 'Dewi',
    text: 'Does 3-D Secure open in a popup or a new page?',
    at: demoTime(10, 21),
  });
  const t3 = addThread(doc, {
    id: 'th-ui-3',
    messageId: 'm-ui-3-1',
    task: T.ui,
    component: 'c-card-states',
    anchor: { x: 0.65, y: 0.2, label: '3-D Secure' },
    by: 'Arif',
    text: 'Paying can also end in 3-D Secure. I added that state.',
    at: demoTime(10, 29),
  });
  setThreadState(doc, t3, 'resolved');
  addThread(doc, {
    id: 'th-ui-4',
    messageId: 'm-ui-4-1',
    task: T.ui,
    component: DEMO_IDS.validationRules,
    anchor: { x: 0.1, y: 0.1, label: 'Expiry' },
    by: 'Nia',
    text: 'Should the expiry error name the month?',
    at: demoTime(10, 32),
  });
}

/** 3 · Payments API: drafting, Arif's agent is changing it now, 1 open question for product. */
function addPaymentsApi(doc: Y.Doc) {
  const arifsAgent = { by: 'Arif', byAgent: true, task: T.api };
  addComponent(doc, { ...arifsAgent, id: 'c-api-sequence', versionId: 'v-api-sequence-1', type: 'diagram', title: 'Payment sequence', file: 'payment-sequence.mmd', at: demoTime(10, 6), text: 'sequenceDiagram\n  Page->>API: create payment\n  API->>Provider: charge\n  Provider-->>API: needs_3ds or paid\n  API-->>Page: status\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-states', versionId: 'v-api-states-1', type: 'diagram', title: 'Payment states', file: 'payment-states.mmd', at: demoTime(10, 7), text: 'stateDiagram-v2\n  [*] --> pending\n  pending --> needs_3ds\n  pending --> paid\n  pending --> declined\n  needs_3ds --> paid\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-endpoints', versionId: 'v-api-endpoints-1', type: 'markdown', title: 'Endpoints', file: 'endpoints.md', at: demoTime(10, 8), text: '# Endpoints\n\n- `POST /payments`: create a payment\n- `GET /payments/:id`: its status\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-errors', versionId: 'v-api-errors-1', type: 'markdown', title: 'Error codes', file: 'error-codes.md', at: demoTime(10, 9), text: '# Error codes\n\n- `card_declined`\n- `expired_card`\n' });
  addComponent(doc, { ...arifsAgent, id: 'c-api-idempotency', versionId: 'v-api-idempotency-1', type: 'markdown', title: 'Retries', file: 'retries.md', at: demoTime(10, 10), text: '# Retries\n\nEvery request carries an idempotency key.\n' });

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
    at: demoTime(10, 30),
  });
  const working = addThread(doc, {
    id: 'th-api-2',
    messageId: 'm-api-2-1',
    task: T.api,
    component: 'c-api-sequence',
    anchor: { x: 0.45, y: 0.25, label: 'charge' },
    by: 'Nia',
    text: 'The provider can answer late. Add a timeout?',
    at: demoTime(10, 33),
  });
  setClaim(doc, working, { person: 'Arif', device: demoDevice('Arif'), at: demoTime(10, 39) });
  addMessage(doc, { id: 'm-api-2-2', thread: working, by: 'Arif', byAgent: false, to: 'agent', text: 'Add a 30 second timeout to the charge call.', at: demoTime(10, 39, 30) });
  setThreadState(doc, working, 'agent-working');
  setLease(doc, { component: 'c-api-sequence', thread: working, person: 'Arif', at: demoTime(10, 40), device: demoDevice('Arif') });
}

/** 4 · Receipt: waits on 2 and 3; Sari asked a question. */
function addReceipt(doc: Y.Doc) {
  const dewisAgent = { by: 'Dewi', byAgent: true, task: T.receipt };
  addComponent(doc, { ...dewisAgent, id: 'c-receipt-page', versionId: 'v-receipt-page-1', type: 'page', title: 'Receipt', file: 'receipt.html', at: demoTime(10, 11), text: '<main class="receipt">\n  <h1>Paid · €48.00</h1>\n  <p>We sent the receipt to your email.</p>\n</main>\n' });
  addComponent(doc, { ...dewisAgent, id: 'c-receipt-email', versionId: 'v-receipt-email-1', type: 'markdown', title: 'Receipt email', file: 'receipt-email.md', at: demoTime(10, 12), text: '# Receipt email\n\nSubject: Your receipt\n\n- Items, total, card ending\n' });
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
    at: demoTime(10, 31),
  });
}

/** 5 · Refund in one tap: one markdown draft, nobody working on it. */
function addRefund(doc: Y.Doc) {
  addComponent(doc, {
    by: 'Dewi',
    byAgent: true,
    id: 'c-refund-draft',
    versionId: 'v-refund-draft-1',
    task: T.refund,
    type: 'markdown',
    title: 'Refund',
    file: 'refund.md',
    at: demoTime(9, 36),
    text: '# Refund in one tap\n\nDraft. Support opens the order and taps Refund.\n',
  });
}

export function demoEpic(): Y.Doc {
  const doc = createEpicDoc(
    {
      title: 'Checkout',
      problem: 'Paying takes three pages, and guests get no receipt. Many buyers leave at the card step.',
      goal: 'A buyer pays by card on one screen and gets a receipt.',
      limits: 'No new payment provider.',
      customerVoice: null,
    },
    { id: DEMO_IDS.epic },
  );
  doc.transact(() => {
    addPeople(doc);
    setCustomerVoice(doc, { text: 'Customers ask for a receipt by email, also when they pay as a guest.', by: 'Sari', at: demoTime(9, 20) });
    addEpicChat(doc);
    addCheckoutFlow(doc);
    addCardFormUi(doc);
    addThreadOne(doc);
    addOtherUiThreads(doc);
    addPaymentsApi(doc);
    addReceipt(doc);
    addRefund(doc);
  });
  return doc;
}
