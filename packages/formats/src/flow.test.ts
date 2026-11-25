import { describe, expect, it } from 'vitest';
import { isBriefPath, isSlicesPath, parseBrief, parseFileFlow, parseSlices, questionId, slugify } from './flow';

describe('slice, questions and answers in a file', () => {
  it('reads them from markdown front matter', () => {
    const text = [
      '---',
      'slice: Pay by card',
      'questions:',
      '  - to: engineering',
      '    ask: What happens if 3DS times out?',
      '  - to: Product',
      '    ask: "Which cards do we take?"',
      'answers:',
      '  - question: q-3f2a9c',
      '    text: The intent stays open for 10 minutes.',
      '---',
      '# Card form',
    ].join('\n');
    const f = parseFileFlow('checkout/card-form.md', text)!;
    expect(f.slice).toBe('pay-by-card');
    expect(f.questions).toEqual([
      { id: questionId('checkout/card-form.md', 'What happens if 3DS times out?'), to: 'engineering', ask: 'What happens if 3DS times out?' },
      { id: questionId('checkout/card-form.md', 'Which cards do we take?'), to: 'product', ask: 'Which cards do we take?' },
    ]);
    expect(f.answers).toEqual([{ question: 'q-3f2a9c', text: 'The intent stays open for 10 minutes.' }]);
    expect(f.problems).toEqual([]);
  });

  it('reads them from HTML meta tags', () => {
    const html = [
      '<meta name="agent-board-slice" content="pay-by-card">',
      '<meta name="agent-board-question" content="engineering | What if 3DS times out?">',
      '<meta name="agent-board-answer" content="q-111111 | Visa and Mastercard.">',
      '<!-- <meta name="agent-board-question" content="product | hidden"> -->',
    ].join('\n');
    const f = parseFileFlow('checkout/card.html', html)!;
    expect(f.slice).toBe('pay-by-card');
    expect(f.questions.map((q) => [q.to, q.ask])).toEqual([['engineering', 'What if 3DS times out?']]);
    expect(f.answers).toEqual([{ question: 'q-111111', text: 'Visa and Mastercard.' }]);
  });

  it('skips bad entries and says why', () => {
    const text = ['---', 'questions:', '  - to: legal', '    ask: x', '  - to: product', '  - to: product', '    ask: A?', '  - to: product', '    ask: "A? "', 'answers:', '  - text: no id', '---'].join('\n');
    const f = parseFileFlow('a.md', text)!;
    expect(f.questions).toHaveLength(1);
    expect(f.answers).toEqual([]);
    expect(f.problems).toHaveLength(4);
  });

  it('does not take a question to sales: sales answers no question', () => {
    const md = ['---', 'questions:', '  - to: sales', '    ask: Do shops want this?', '  - to: product', '    ask: Which shops?', '---', '# X'].join('\n');
    const f = parseFileFlow('checkout/a.md', md)!;
    expect(f.questions.map((q) => q.to)).toEqual(['product']);
    expect(f.problems).toEqual(['question 1: sales answers no question; ask product or engineering']);
    const html = '<meta name="agent-board-question" content="sales | Do shops want this?">';
    expect(parseFileFlow('checkout/a.html', html)!.problems).toEqual(['question 1: sales answers no question; ask product or engineering']);
  });

  it('gives no slice, questions or answers for a plain file, and null for other types', () => {
    expect(parseFileFlow('a.md', '# hi')).toEqual({ slice: null, questions: [], answers: [], problems: [] });
    expect(parseFileFlow('a.txt', 'x')).toBeNull();
  });

  it('makes the question id from the path and the text, with spaces made one', () => {
    expect(questionId('a.md', 'Why  not?')).toBe(questionId('a.md', ' Why not? '));
    expect(questionId('a.md', 'Why not?')).not.toBe(questionId('b.md', 'Why not?'));
    expect(questionId('a.md', 'Why not?')).toMatch(/^q-[0-9a-f]{6}$/);
  });

  it('slugs titles', () => {
    expect(slugify('  Pay by Card! ')).toBe('pay-by-card');
    expect(slugify('Café 3DS')).toBe('cafe-3ds');
  });
});

describe('brief.md', () => {
  it('reads the title and the three sections', () => {
    const b = parseBrief('# Brief: Checkout\n\n## Problem\nPeople drop out.\nMany.\n\n## Goal\nPay in one step.\n\n## Limits\nNo new provider.\n### Note\nkept\n');
    expect(b).toEqual({ title: 'Checkout', problem: 'People drop out.\nMany.', goal: 'Pay in one step.', limits: 'No new provider.\n### Note\nkept' });
  });

  it('is null without the brief heading', () => {
    expect(parseBrief('# Checkout\n## Goal\nx')).toBeNull();
  });

  it('is a proposal only in a file named brief.md', () => {
    expect(isBriefPath('checkout/brief.md')).toBe(true);
    expect(isBriefPath('checkout/my-brief.md')).toBe(false);
    expect(parseFileFlow('checkout/brief.md', '# Brief: X\n## Goal\ng')!.brief?.goal).toBe('g');
    expect(parseFileFlow('checkout/notes.md', '# Brief: X\n## Goal\ng')!.brief).toBeUndefined();
  });
});

describe('slices.md', () => {
  it('reads the slices in order, with the id, title and goal', () => {
    const p = parseSlices('# Slices\n\n## Pay by card\n- id: pay-by-card\n- goal: A shopper pays by card.\n\n## Refunds\n- goal: Support refunds.\n');
    expect(p.entries).toEqual([
      { id: 'pay-by-card', title: 'Pay by card', goal: 'A shopper pays by card.' },
      { id: 'refunds', title: 'Refunds', goal: 'Support refunds.' },
    ]);
    expect(p.problems).toEqual([]);
  });

  it('skips an id used twice and reports a slice with no goal', () => {
    const p = parseSlices('## A\n- id: a\n- goal: g\n## A again\n- id: a\n- goal: g\n## B\n');
    expect(p.entries.map((e) => e.id)).toEqual(['a', 'b']);
    expect(p.problems).toHaveLength(2);
  });

  it('is a proposal only in a file named slices.md', () => {
    expect(isSlicesPath('checkout/slices.md')).toBe(true);
    expect(parseFileFlow('checkout/slices.md', '## A\n- goal: g')!.slices?.entries).toHaveLength(1);
    expect(parseFileFlow('checkout/other.md', '## A\n- goal: g')!.slices).toBeUndefined();
  });
});
