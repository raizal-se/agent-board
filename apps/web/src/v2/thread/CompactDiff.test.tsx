// @vitest-environment jsdom
import { lineDiff } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompactDiff, compactRows, wordChange } from './CompactDiff';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(node: React.ReactNode): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(node));
  cleanup = () => {
    act(() => root.unmount());
    el.remove();
  };
  return el;
}

const page = (heading: string, extra = '') =>
  [
    '<style>',
    '*{box-sizing:border-box}',
    'html,body{height:100%;margin:0}',
    'body{font-family:Inter}',
    'main{padding:22px}',
    '</style>',
    '<main>',
    `  <h1>${heading}</h1>`,
    '  <p>2 items</p>',
    ...(extra ? [extra] : []),
    '  <button>Pay</button>',
    '</main>',
  ].join('\n');

describe('CompactDiff', () => {
  it('keeps the changed lines with one line of context and folds the rest', () => {
    const items = compactRows(lineDiff(page('Pay for your oder'), page('Pay for your order')));
    expect(items).toEqual([
      { kind: 'gap', count: 6 },
      { kind: 'same', text: '<main>' },
      { kind: 'changed', left: '  <h1>Pay for your oder</h1>', right: '  <h1>Pay for your order</h1>' },
      { kind: 'same', text: '  <p>2 items</p>' },
      { kind: 'gap', count: 2 },
    ]);
  });

  it('marks only the changed words', () => {
    expect(wordChange('<h1>Pay for your oder</h1>', '<h1>Pay for your order</h1>')).toEqual({
      start: '<h1>Pay for your ',
      left: 'oder',
      right: 'order',
      end: '</h1>',
    });
    expect(wordChange('No saved cards in v1.', 'No saved cards in this version.')).toEqual({
      start: 'No saved cards in ',
      left: 'v1',
      right: 'this version',
      end: '.',
    });
  });

  it('renders no style block, a fold count and the word change', () => {
    const el = mount(<CompactDiff before={page('Pay for your oder')} after={page('Pay for your order')} />);
    expect(el.textContent).not.toContain('box-sizing');
    expect(el.textContent).toContain('6 unchanged lines');
    expect(el.querySelector('del')?.textContent).toBe('oder');
    expect(el.querySelector('ins')?.textContent).toBe('order');
  });

  it('shows added lines in full', () => {
    const el = mount(<CompactDiff before={page('Pay')} after={page('Pay', '  <label>Email for your receipt</label>')} />);
    const added = [...el.querySelectorAll('.v2-cd-add')].map((n) => n.textContent);
    expect(added).toEqual(['+<label>Email for your receipt</label>']);
    expect(el.textContent).toContain('8 unchanged lines');
    expect(el.textContent).toContain('1 unchanged line');
  });

  it('says so when nothing changed', () => {
    expect(mount(<CompactDiff before="a" after="a" />).textContent).toBe('No line changes');
  });
});
