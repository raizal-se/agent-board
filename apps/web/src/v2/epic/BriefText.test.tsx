// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { BriefText, parseBriefText } from './BriefText';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('parseBriefText', () => {
  it('keeps paragraphs as paragraphs, split on blank lines', () => {
    expect(parseBriefText('One line\nsame paragraph.\n\nSecond.')).toEqual([
      { kind: 'p', text: 'One line same paragraph.' },
      { kind: 'p', text: 'Second.' },
    ]);
  });

  it('reads "- " and "* " lines as a bullet list, and continues an item on the next line', () => {
    expect(parseBriefText('Limits:\n- No new payment provider\n- Ship by June,\n  not later\n* Web only')).toEqual([
      { kind: 'p', text: 'Limits:' },
      { kind: 'ul', items: ['No new payment provider', 'Ship by June, not later', 'Web only'] },
    ]);
  });

  it('reads "1. " lines as a numbered list', () => {
    expect(parseBriefText('1. First\n2) Second\n\nAfter.')).toEqual([
      { kind: 'ol', items: ['First', 'Second'] },
      { kind: 'p', text: 'After.' },
    ]);
  });

  it('returns nothing for empty text', () => {
    expect(parseBriefText('  \n\n')).toEqual([]);
  });
});

describe('BriefText', () => {
  it('renders list items without literal "- " markers', () => {
    const el = document.createElement('div');
    const root = createRoot(el);
    act(() => root.render(<BriefText testId="t" text={'- Card only\n- No refunds over 10M'} />));
    const items = [...el.querySelectorAll('ul li')].map((li) => li.textContent);
    expect(items).toEqual(['Card only', 'No refunds over 10M']);
    expect(el.textContent).not.toContain('- ');
    act(() => root.unmount());
  });

  it('shows the fallback when the text is empty', () => {
    const el = document.createElement('div');
    const root = createRoot(el);
    act(() => root.render(<BriefText text="" fallback="No limits listed." />));
    expect(el.textContent).toBe('No limits listed.');
    act(() => root.unmount());
  });
});
