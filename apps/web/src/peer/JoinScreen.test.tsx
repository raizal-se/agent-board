// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWait, RemovedScreen } from './JoinScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

describe('RemovedScreen', () => {
  it('shows a clear removed message with no board content', () => {
    const el = mount(<RemovedScreen />);
    const screen = el.querySelector('[data-testid="removed-screen"]');
    expect(screen).not.toBeNull();
    expect(screen?.textContent).toContain('You were removed from this board');
    expect(el.querySelector('[data-testid="epic-topbar"]')).toBeNull();
  });

  it('JoinWait renders RemovedScreen when join step is removed', () => {
    const el = mount(<JoinWait step={{ step: 'removed' }} />);
    expect(el.querySelector('[data-testid="removed-screen"]')).not.toBeNull();
    expect(el.textContent).toContain('You were removed from this board');
  });
});
