import { describe, expect, it } from 'vitest';
import { formatEpicFile, parseEpicFile } from './epic';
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
      expect(parsed.present).toEqual({ title: true, problem: false, goal: true, limits: false });
      expect(parsed.problems).toContain('Missing "## Problem" heading.');
      expect(parsed.problems).toContain('Missing "## Limits" heading.');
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
      });
      expect(parsed.problems).toContain('Missing "## Short summary" heading: write one sentence for the task card on the epic map.');
      expect(parsed.problems).toContain('Missing "## Decided" heading.');
      expect(parsed.problems).toContain('Missing "## Open" heading.');
      expect(parsed.problems).toContain('Missing "## Done when" heading.');
      expect(parsed.problems.some((p) => p.includes('S, M, or L'))).toBe(true);
    });
  });
});
