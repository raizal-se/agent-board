import { describe, expect, it } from 'vitest';
import { deliveryTone, envTone, parseDelivery } from './delivery';
import { formatEpicFile, parseEpicFile, parseStorylineLabel, parseStorylines } from './epic';
import { formatProposal, parseProposal } from './proposal';
import { formatSummary, parseSummary } from './summary';

/** Fixture data matching packages/model/src/v2/fixture.ts (Checkout epic). */
const DEMO_EPIC = {
  title: 'Checkout',
  problem: 'Paying takes three pages, and guests get no receipt. Many buyers leave at the card step.',
  goal: 'A buyer pays by card on one screen and gets a receipt.',
  limits: 'No new payment provider.',
};

const DEMO_PROPOSAL = {
  tasks: [
    { key: '1', title: 'Checkout flow', goal: 'Cart, pay, 3-D Secure and paid, as one flow on the cart screen.' },
    { key: '2', title: 'Card form UI', goal: 'The buyer pays by card on the cart screen, without a new page.' },
    { key: '3', title: 'Payments API', goal: 'Take card payments through the provider we have.' },
    { key: '4', title: 'Receipt', goal: 'Every buyer gets a receipt, guests by email.' },
    { key: '5', title: 'Refund in one tap', goal: 'Support refunds a payment in one tap.' },
  ],
  links: [
    { from: '1', to: '2' },
    { from: '2', to: '4' },
    { from: '3', to: '4' },
    { from: '4', to: '5' },
  ],
  usedBy: null,
};

const DEMO_SUMMARY = {
  short: 'Card payment on the cart screen, with an email receipt for guests.',
  goal: 'The buyer pays by card on the cart screen, without a new page.',
  decided: ['Guests give an email for the receipt', 'No saved cards in this version'],
  open: ['Does 3-D Secure open in a popup or a new page?'],
  doneWhen: [
    'Pays on the cart screen',
    'Declined card keeps the form',
    '3-D Secure returns to the page',
    'Errors show under the field',
  ],
  size: 'M' as const,
};

describe('v2 parsers', () => {
  describe('parseEpicFile', () => {
    it('parses the fixture epic file and round-trips with formatEpicFile', () => {
      const md = formatEpicFile(DEMO_EPIC);
      const parsed = parseEpicFile(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.title).toBe(DEMO_EPIC.title);
      expect(parsed.problem).toBe(DEMO_EPIC.problem);
      expect(parsed.goal).toBe(DEMO_EPIC.goal);
      expect(parsed.limits).toBe(DEMO_EPIC.limits);
    });

    it('preserves trailing #, "Epic:" prefixes, leading spaces, and heading-like lines inside sections', () => {
      const tricky = {
        title: 'Epic: Pay in C#',
        problem: '  indented line\n## Goal\nnot a real heading\n\\## escaped heading',
        goal: 'Fast checkout\n## Limits\ndo not overwrite limits',
        limits: 'No new vendor',
      };
      const md1 = formatEpicFile(tricky);
      const parsed = parseEpicFile(md1);
      expect(parsed.problems).toEqual([]);
      expect(parsed.title).toBe(tricky.title);
      expect(parsed.problem).toBe(tricky.problem);
      expect(parsed.goal).toBe(tricky.goal);
      expect(parsed.limits).toBe(tricky.limits);
      expect(formatEpicFile(parsed)).toBe(md1);
    });

    it('reports missing headings in plain words and records present flags', () => {
      const parsed = parseEpicFile('# Checkout\n\n## Goal\nOne screen.\n');
      expect(parsed.title).toBe('Checkout');
      expect(parsed.goal).toBe('One screen.');
      expect(parsed.present).toEqual({
        title: true,
        problem: false,
        goal: true,
        limits: false,
        successCriteria: false,
        context: false,
        scopeIn: false,
        approach: false,
        uncertainty: false,
        commitment: false,
        status: false,
        environments: false,
        storylines: false,
      });
      expect(parsed.problems).toContain('Missing "## Intention" (or "## Problem") heading.');
      expect(parsed.problems).toContain('Missing "## Scope out" (or "## Limits") heading.');
    });

    it('reports a missing title heading', () => {
      const parsed = parseEpicFile('## Problem\nSlow.\n\n## Goal\nFast.\n\n## Limits\nNone.\n');
      expect(parsed.title).toBe('');
      expect(parsed.present.title).toBe(false);
      expect(parsed.problems).toContain('Missing title heading (# Title).');
    });
  });

  describe('parseProposal', () => {
    it('parses the fixture proposal and round-trips with formatProposal', () => {
      const md = formatProposal(DEMO_PROPOSAL);
      const parsed = parseProposal(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.usedBy).toBeNull();
      expect(parsed.tasks).toEqual(DEMO_PROPOSAL.tasks);
      expect(parsed.links).toEqual(DEMO_PROPOSAL.links);
      expect(formatProposal(parsed)).toBe(md);
    });

    it('prevents goals from injecting ## N. tasks or Before lines and preserves trailing # in titles', () => {
      const tricky = {
        tasks: [
          {
            key: '1',
            title: 'SDK in C#',
            goal: 'First line\n## 2. Injected task\nBefore: 99\nGoal: literal goal line',
          },
          { key: '2', title: 'Checkout', goal: 'Ship it.' },
        ],
        links: [{ from: '1', to: '2' }],
      };
      const md1 = formatProposal(tricky);
      const parsed = parseProposal(md1);
      expect(parsed.problems).toEqual([]);
      expect(parsed.tasks).toEqual(tricky.tasks);
      expect(parsed.links).toEqual(tricky.links);
      expect(formatProposal(parsed)).toBe(md1);
    });

    it('parses multiple Before targets on one line', () => {
      const md = [
        '# Proposal',
        '',
        '## 1. Core API',
        'Build the payment API.',
        'Before: 2, 3',
        '',
        '## 2. Card form',
        'Card inputs on cart.',
        '',
        '## 3. Receipt',
        'Email receipt.',
      ].join('\n');
      const parsed = parseProposal(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.links).toEqual([
        { from: '1', to: '2' },
        { from: '1', to: '3' },
      ]);
    });

    it('reports missing sections, missing goals, and bad Before targets in plain words', () => {
      const empty = parseProposal('# Proposal\n\nNothing here yet.\n');
      expect(empty.tasks).toEqual([]);
      expect(empty.problems.length).toBeGreaterThan(0);

      const bad = parseProposal('## 1. Flow\n\nBefore: 9, 1\n');
      expect(bad.problems.some((p) => p.toLowerCase().includes('goal'))).toBe(true);
      expect(bad.problems.some((p) => p.includes('9'))).toBe(true);
      expect(bad.problems.some((p) => p.toLowerCase().includes('itself'))).toBe(true);
    });
  });

  describe('parseSummary', () => {
    it('parses the fixture summary and round-trips with formatSummary', () => {
      const md = formatSummary(DEMO_SUMMARY, 'Card form UI');
      const parsed = parseSummary(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.short).toBe(DEMO_SUMMARY.short);
      expect(parsed.goal).toBe(DEMO_SUMMARY.goal);
      expect(parsed.decided).toEqual(DEMO_SUMMARY.decided);
      expect(parsed.open).toEqual(DEMO_SUMMARY.open);
      expect(parsed.doneWhen).toEqual(DEMO_SUMMARY.doneWhen);
      expect(parsed.size).toBe(DEMO_SUMMARY.size);
      expect(formatSummary(parsed, 'Card form UI')).toBe(md);
    });

    it('preserves multi-line items, literal "none" items, and heading-like lines', () => {
      const tricky = {
        short: 'Pay fast in C#.',
        goal: 'Pay fast\n## Size\nnot the size heading',
        decided: ['none', 'Line 1\nLine 2\n## Open'],
        open: ['None'],
        doneWhen: ['All checks pass\nincluding C# SDK'],
        size: 'L' as const,
      };
      const md1 = formatSummary(tricky, 'Pay in C#');
      const parsed = parseSummary(md1);
      expect(parsed.problems).toEqual([]);
      expect(parsed.goal).toBe(tricky.goal);
      expect(parsed.decided).toEqual(tricky.decided);
      expect(parsed.open).toEqual(tricky.open);
      expect(parsed.doneWhen).toEqual(tricky.doneWhen);
      expect(parsed.size).toBe('L');
      expect(formatSummary(parsed, 'Pay in C#')).toBe(md1);
    });

    it('handles empty lists and empty size cleanly', () => {
      const md = formatSummary({
        short: 'The whole pay flow.',
        goal: 'Cart, pay, 3-D Secure and paid.',
        decided: ['The buyer never leaves the cart screen'],
        open: [],
        doneWhen: ['Every step has a screen'],
        size: null,
      });
      const parsed = parseSummary(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.open).toEqual([]);
      expect(parsed.size).toBeNull();
      expect(formatSummary(parsed)).toBe(md);
    });

    it('reads the short summary first, as one line, and reports an empty one', () => {
      const md = formatSummary({ short: 'Card form\nfor guests.', goal: 'g', decided: [], open: [], doneWhen: [], size: null });
      expect(md.startsWith('## Short summary\nCard form\nfor guests.\n\n## Goal\n')).toBe(true);
      expect(parseSummary(md).short).toBe('Card form for guests.');
      expect(parseSummary('## Short\nOne line.\n').short).toBe('One line.');
      const empty = parseSummary(formatSummary({ goal: 'g', decided: [], open: [], doneWhen: [], size: null }));
      expect(empty.present.short).toBe(true);
      expect(empty.short).toBe('');
      expect(empty.problems).toEqual(['"## Short summary" is empty: write one sentence for the task card on the epic map.']);
    });

    it('reports missing headings and invalid size in plain words', () => {
      const parsed = parseSummary('## Goal\nShip it.\n\n## Size\nXL\n');
      expect(parsed.goal).toBe('Ship it.');
      expect(parsed.size).toBeNull();
      expect(parsed.present).toEqual({
        short: false,
        goal: true,
        decided: false,
        open: false,
        doneWhen: false,
        size: true,
        delivery: false,
      });
      expect(parsed.problems).toContain('Missing "## Short summary" heading: write one sentence for the task card on the epic map.');
      expect(parsed.problems).toContain('Missing "## Decided" heading.');
      expect(parsed.problems).toContain('Missing "## Open" heading.');
      expect(parsed.problems).toContain('Missing "## Done when" heading.');
      expect(parsed.problems.some((p) => p.includes('S, M, or L'))).toBe(true);
    });
  });

  describe('epic.md Status and Environments', () => {
    const ENV = '| Piece | Staging | Production |\n| --- | --- | --- |\n| Event stream | 🟢 live | 🟡 partial |';

    it('reads optional sections without problems and writes them only when present', () => {
      const plain = formatEpicFile(DEMO_EPIC);
      expect(plain).not.toContain('## Status');
      expect(plain).not.toContain('## Environments');

      const md = formatEpicFile({ ...DEMO_EPIC, status: 'On track for M2.', environments: ENV });
      expect(md.indexOf('## Status')).toBeLessThan(md.indexOf('## Intention'));
      expect(md.indexOf('## Environments')).toBeGreaterThan(md.indexOf('## Scope out'));
      const parsed = parseEpicFile(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.status).toBe('On track for M2.');
      expect(parsed.environments).toBe(ENV);
      expect(parsed.present.status && parsed.present.environments).toBe(true);
      expect(formatEpicFile(parsed)).toBe(md);
    });

    it('round-trips ## Storylines after Status and parses its lines', () => {
      const lines = [
        'Each box is one storyline.',
        '',
        '- **A · Build the pipe**: The event stream. Nothing users see.',
        '- **B · Bell and email** — What users get.',
        '- **C**',
        '- **A · Duplicate**: ignored',
        '- plain bullet, ignored',
      ].join('\n');
      const md = formatEpicFile({ ...DEMO_EPIC, status: 'Late.', storylines: lines });
      expect(md.indexOf('## Status')).toBeLessThan(md.indexOf('## Storylines'));
      expect(md.indexOf('## Storylines')).toBeLessThan(md.indexOf('## Intention'));
      const parsed = parseEpicFile(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.present.storylines).toBe(true);
      expect(parsed.storylines).toBe(lines);
      expect(formatEpicFile(parsed)).toBe(md);
      expect(parseStorylines(parsed.storylines)).toEqual([
        { key: 'A', title: 'Build the pipe', meaning: 'The event stream. Nothing users see.' },
        { key: 'B', title: 'Bell and email', meaning: 'What users get.' },
        { key: 'C', title: 'C', meaning: '' },
      ]);
      expect(parseStorylineLabel('  ')).toBeNull();
    });

    it('joins wrapped storyline lines into the meaning', () => {
      const text = [
        'Intro paragraph.',
        '',
        '- **A · Build the pipe**: The plumbing that carries events',
        '  to the service.',
        '- **B · Safe**: One line.',
        'Not indented, so not a continuation.',
      ].join('\n');
      expect(parseStorylines(text)).toEqual([
        { key: 'A', title: 'Build the pipe', meaning: 'The plumbing that carries events to the service.' },
        { key: 'B', title: 'Safe', meaning: 'One line.' },
      ]);
    });

    it('round-trips all Plan Contract sections, commitment fields, and legacy headings', () => {
      const full = {
        ...DEMO_EPIC,
        successCriteria: '- [req] Checkout completes under 30s (source: spec.md)',
        context: '- [fact] Existing flow uses 3 pages (source: audit.md)',
        scopeIn: '- Inline card form\n- Guest receipt email',
        approach: '- [inference] Embed card fields on cart screen',
        uncertainty: '- 3-D Secure flow (source: thread #2)',
        commitment: {
          start: '2026-01-05',
          end: '2026-01-30',
          period: 'Sprint 4',
          responsible: 'Dewi & Arif',
        },
      };
      const md = formatEpicFile(full);
      expect(md).toContain('## Intention');
      expect(md).toContain('## Outcome');
      expect(md).toContain('## Success criteria');
      expect(md).toContain('## Context');
      expect(md).toContain('## Scope in');
      expect(md).toContain('## Scope out');
      expect(md).toContain('## Approach');
      expect(md).toContain('## Uncertainty');
      expect(md).toContain('## Commitment');
      const parsed = parseEpicFile(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.problem).toBe(full.problem);
      expect(parsed.goal).toBe(full.goal);
      expect(parsed.limits).toBe(full.limits);
      expect(parsed.successCriteria).toBe(full.successCriteria);
      expect(parsed.context).toBe(full.context);
      expect(parsed.scopeIn).toBe(full.scopeIn);
      expect(parsed.approach).toBe(full.approach);
      expect(parsed.uncertainty).toBe(full.uncertainty);
      expect(parsed.commitment).toEqual(full.commitment);
      expect(formatEpicFile(parsed)).toBe(md);

      // Legacy ## Problem / ## Goal / ## Limits still parse cleanly
      const legacy = parseEpicFile('# Checkout\n\n## Problem\nOld P\n\n## Goal\nOld G\n\n## Limits\nOld L\n');
      expect(legacy.problems).toEqual([]);
      expect(legacy.problem).toBe('Old P');
      expect(legacy.goal).toBe('Old G');
      expect(legacy.limits).toBe('Old L');
    });
  });

  describe('summary.md Delivery', () => {
    const DELIVERY = [
      'Status: In Review',
      'Milestone: M2 · Notify Suppliers of Manufacturer Actions · due 2026-12-18',
      'Linear: [SPL-2688](https://linear.app/x/issue/SPL-2688)',
      'PR: [#3171](https://github.com/o/r/pull/3171) open · approved',
      'PR: [#3170](https://github.com/o/r/pull/3170) merged',
      'Staging: live',
      'Production: not yet',
      'Next: Merge #3171 after #3170 is applied',
      'Owner: Arif',
    ].join('\n');

    it('keeps the section text, writes it only when present, and round-trips stably', () => {
      expect(formatSummary(DEMO_SUMMARY)).not.toContain('## Delivery');
      const plain = parseSummary(formatSummary(DEMO_SUMMARY));
      expect(plain.delivery).toBe('');
      expect(plain.present.delivery).toBe(false);

      const md = formatSummary({ ...DEMO_SUMMARY, delivery: DELIVERY }, 'Notify');
      const parsed = parseSummary(md);
      expect(parsed.problems).toEqual([]);
      expect(parsed.present.delivery).toBe(true);
      expect(parsed.delivery).toBe(DELIVERY);
      expect(formatSummary(parsed, 'Notify')).toBe(md);
    });

    it('parses status, milestone, Linear, PRs, environments, next and extra rows', () => {
      const d = parseDelivery(DELIVERY);
      expect(d.status).toEqual({ label: 'In Review', tone: 'review' });
      expect(d.milestone).toEqual({ text: 'M2 · Notify Suppliers of Manufacturer Actions · due 2026-12-18', short: 'M2' });
      expect(d.linear).toEqual([{ label: 'SPL-2688', url: 'https://linear.app/x/issue/SPL-2688' }]);
      expect(d.prs).toEqual([
        { number: 3171, url: 'https://github.com/o/r/pull/3171', label: '#3171', state: 'open', review: 'approved', raw: '[#3171](https://github.com/o/r/pull/3171) open · approved' },
        { number: 3170, url: 'https://github.com/o/r/pull/3170', label: '#3170', state: 'merged', review: null, raw: '[#3170](https://github.com/o/r/pull/3170) merged' },
      ]);
      expect(d.staging).toEqual({ text: 'live', tone: 'live' });
      expect(d.production).toEqual({ text: 'not yet', tone: 'none' });
      expect(d.next).toBe('Merge #3171 after #3170 is applied');
      expect(d.extra).toEqual([{ label: 'Owner', value: 'Arif' }]);
    });

    it('reads repeated Linear links, plain values, drafts and changes requested', () => {
      const d = parseDelivery('- Linear: [SPL-1](u1), [SPL-2](u2)\nLinear: SPL-3\nPR: #12 draft · changes requested\nfree note');
      expect(d.linear.map((l) => l.label)).toEqual(['SPL-1', 'SPL-2', 'SPL-3']);
      expect(d.linear[2]!.url).toBeNull();
      expect(d.prs[0]).toMatchObject({ number: 12, url: null, state: 'draft', review: 'changes-requested' });
      expect(d.extra).toEqual([{ label: '', value: 'free note' }]);
      expect(d.status).toBeNull();
    });

    it('maps status labels and environment values to tones', () => {
      const tones: [string, string | null][] = [
        ['Done', 'done'], ['merged', 'done'], ['LIVE', 'done'], ['Shipped', 'done'],
        ['Pending deploy', 'deploy'], ['Deploying', 'deploy'], ['merged-not-deployed', 'deploy'],
        ['In Review', 'review'], ['review', 'review'],
        ['In progress', 'progress'], ['Doing', 'progress'],
        ['Todo', 'todo'], ['Backlog', 'todo'], ['Not started', 'todo'],
        ['Blocked on infra', 'blocked'], ['Failed', 'blocked'], ['broken', 'blocked'],
        ['Something else', null],
      ];
      for (const [label, tone] of tones) expect(deliveryTone(label), label).toBe(tone);
      const envs: [string, string | null][] = [
        ['live', 'live'], ['applied', 'live'], ['🟢 deployed', 'live'], ['on', 'live'], ['done', 'live'],
        ['partial', 'pending'], ['pending', 'pending'], ['applying', 'pending'], ['merged', 'pending'], ['waiting on #3170', 'pending'],
        ['not yet', 'none'], ['none', 'none'], ['off', 'none'], ['no', 'none'], ['never', 'none'],
        ['failed', 'failed'], ['broken', 'failed'], ['down', 'failed'],
        ['unknown', null],
      ];
      for (const [text, tone] of envs) expect(envTone(text), text).toBe(tone);
    });
  });
});
