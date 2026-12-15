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

    it('accepts # Epic: and # Brief: prefixes in the title heading', () => {
      const parsed = parseEpicFile(
        '# Epic: Checkout\n\n## Problem\nToo slow.\n\n## Goal\nFast.\n\n## Limits\nNo new vendor.\n',
      );
      expect(parsed.problems).toEqual([]);
      expect(parsed.title).toBe('Checkout');
    });

    it('reports missing headings in plain words', () => {
      const parsed = parseEpicFile('# Checkout\n\n## Goal\nOne screen.\n');
      expect(parsed.title).toBe('Checkout');
      expect(parsed.goal).toBe('One screen.');
      expect(parsed.problem).toBe('');
      expect(parsed.limits).toBe('');
      expect(parsed.problems).toContain('Missing "## Problem" heading.');
      expect(parsed.problems).toContain('Missing "## Limits" heading.');
    });

    it('reports a missing title heading', () => {
      const parsed = parseEpicFile('## Problem\nSlow.\n\n## Goal\nFast.\n\n## Limits\nNone.\n');
      expect(parsed.title).toBe('');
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
      expect(parsed.goal).toBe(DEMO_SUMMARY.goal);
      expect(parsed.decided).toEqual(DEMO_SUMMARY.decided);
      expect(parsed.open).toEqual(DEMO_SUMMARY.open);
      expect(parsed.doneWhen).toEqual(DEMO_SUMMARY.doneWhen);
      expect(parsed.size).toBe(DEMO_SUMMARY.size);
    });

    it('handles empty lists and empty size cleanly', () => {
      const md = formatSummary({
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
    });

    it('reports missing headings and invalid size in plain words', () => {
      const parsed = parseSummary('## Goal\nShip it.\n\n## Size\nXL\n');
      expect(parsed.goal).toBe('Ship it.');
      expect(parsed.size).toBeNull();
      expect(parsed.problems).toContain('Missing "## Decided" heading.');
      expect(parsed.problems).toContain('Missing "## Open" heading.');
      expect(parsed.problems).toContain('Missing "## Done when" heading.');
      expect(parsed.problems.some((p) => p.includes('S, M, or L'))).toBe(true);
    });
  });
});
