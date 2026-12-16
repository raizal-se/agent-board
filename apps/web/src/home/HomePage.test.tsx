// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from './HomePage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  vi.restoreAllMocks();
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

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('HomePage', () => {
  it('renders all sections, both prompts, and documentation links', () => {
    const el = mount(<HomePage />);
    expect(el.querySelector('[data-testid="home-page"]')).not.toBeNull();
    expect(el.querySelector('h1')?.textContent).toContain('Shared planning');
    expect(el.textContent).toContain('Start your own board');
    expect(el.textContent).toContain('Share it and invite people');
    expect(el.textContent).toContain("Join someone's board with your agent");

    const startPrompt = el.querySelector<HTMLTextAreaElement>('[data-testid="start-prompt"]');
    const joinPrompt = el.querySelector<HTMLTextAreaElement>('[data-testid="join-prompt"]');
    expect(startPrompt?.value).toContain('ask the person for:');
    expect(startPrompt?.value).toContain('prompt <epic-folder>');
    expect(joinPrompt?.value).toContain("join '<invite link>' <epic-folder>");

    const links = [...el.querySelectorAll('footer a')].map((a) => a.getAttribute('href'));
    expect(links).toContain('https://github.com/raizal-se/agent-board');
    expect(links).toContain('https://github.com/raizal-se/agent-board/blob/main/docs/why.md');
    expect(links).toContain('https://github.com/raizal-se/agent-board/blob/main/docs/how-we-work.md');
    expect(el.querySelector('[data-testid="back-to-board"]')).toBeNull();
  });

  it('shows Back to your board when backHref is provided', () => {
    const el = mount(<HomePage backHref="./" />);
    const back = el.querySelector<HTMLAnchorElement>('[data-testid="back-to-board"]');
    expect(back).not.toBeNull();
    expect(back?.getAttribute('href')).toBe('./');
    expect(back?.textContent).toBe('Back to your board');
  });

  it('fills both prompts live when optional fields are edited', () => {
    const el = mount(<HomePage />);
    const nameInput = el.querySelector<HTMLInputElement>('[data-testid="home-name"]')!;
    const epicInput = el.querySelector<HTMLInputElement>('[data-testid="home-epic"]')!;
    const engRadio = el.querySelector<HTMLInputElement>('input[name="home-side"][value="engineering"]')!;

    act(() => {
      setInputValue(nameInput, 'Arif');
      setInputValue(epicInput, 'Checkout flow');
      engRadio.click();
    });

    expect(el.querySelector('[data-testid="home-folder-hint"]')?.textContent).toContain('./checkout-flow');
    const startPrompt = el.querySelector<HTMLTextAreaElement>('[data-testid="start-prompt"]')!.value;
    const joinPrompt = el.querySelector<HTMLTextAreaElement>('[data-testid="join-prompt"]')!.value;
    expect(startPrompt).toContain('setup --name Arif --side engineering');
    expect(startPrompt).toContain('watch ./checkout-flow');
    expect(startPrompt).toContain('prompt ./checkout-flow');
    expect(joinPrompt).toContain('setup --name Arif --side engineering');
    expect(joinPrompt).toContain("join '<invite link>' ./checkout-flow");

    const salesRadio = el.querySelector<HTMLInputElement>('input[name="home-side"][value="sales"]')!;
    act(() => {
      salesRadio.click();
    });
    expect(el.querySelector('[data-testid="home-sales-note"]')).not.toBeNull();
    expect(el.querySelector<HTMLTextAreaElement>('[data-testid="start-prompt"]')!.value).not.toContain('--side sales');
  });

  it('copies the prompt via clipboard and shows Copied', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const el = mount(<HomePage />);
    const copyBtn = el.querySelector<HTMLButtonElement>('[data-testid="copy-start-prompt"]')!;
    const expected = el.querySelector<HTMLTextAreaElement>('[data-testid="start-prompt"]')!.value;

    await act(async () => {
      copyBtn.click();
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith(expected);
    expect(copyBtn.textContent).toContain('Copied');
  });

  it('falls back to selecting the prompt when clipboard is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });

    const el = mount(<HomePage />);
    const copyBtn = el.querySelector<HTMLButtonElement>('[data-testid="copy-join-prompt"]')!;
    const textarea = el.querySelector<HTMLTextAreaElement>('[data-testid="join-prompt"]')!;
    const selectSpy = vi.spyOn(textarea, 'select');

    await act(async () => {
      copyBtn.click();
      await Promise.resolve();
    });

    expect(selectSpy).toHaveBeenCalled();
    expect(copyBtn.textContent).toContain('Selected');
  });
});
