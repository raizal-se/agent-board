// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEpic } from '../state';
import { AttachmentSection } from './AttachmentSection';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function LiveAttachments({
  doc,
  target,
  actor,
}: {
  doc: ReturnType<typeof v2.demoEpic>;
  target: string;
  actor: v2.Actor | null;
}) {
  const state = useEpic(doc);
  return <AttachmentSection doc={doc} state={state} target={target} actor={actor} />;
}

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

const PRODUCT: v2.Actor = { person: 'Dewi', side: 'product', hasAgent: true };
const SALES: v2.Actor = { person: 'Sari', side: 'sales', hasAgent: false };

describe('AttachmentSection and AttachmentViewer', () => {
  it('attaches markdown and JSON files, renders them in the viewer, supports Prev/Next and Escape, and removes with confirm', async () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    const el = mount(<LiveAttachments doc={doc} target={taskId} actor={PRODUCT} />);

    // Attach two files via the file input.
    const input = el.querySelector<HTMLInputElement>('[data-testid="attachment-file-input"]')!;
    const mdFile = new File(['# Payment Spec\n\nSupports **3DS** cards.'], 'tech-spec.md', { type: 'text/markdown' });
    const jsonFile = new File(['{"version": 2}'], 'schema.json', { type: 'application/json' });

    await act(async () => {
      Object.defineProperty(input, 'files', { value: [mdFile, jsonFile], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await vi.waitFor(() => {
      expect(el.querySelectorAll('[data-testid="attachment-item"]')).toHaveLength(2);
    });

    const rows = el.querySelectorAll('[data-testid="attachment-item"]');
    expect(rows).toHaveLength(2);
    expect(el.textContent).toContain('tech-spec.md');
    expect(el.textContent).toContain('schema.json');

    // Click first attachment -> opens viewer with rendered markdown.
    const openBtns = el.querySelectorAll<HTMLButtonElement>('button[data-action="open-attachment"]');
    act(() => openBtns[0]!.click());

    const viewer = el.querySelector('[data-testid="attachment-viewer"]')!;
    expect(viewer).not.toBeNull();
    expect(viewer.querySelector('[data-testid="attachment-viewer-name"]')?.textContent).toBe('tech-spec.md');
    expect(viewer.querySelector('[data-testid="attachment-position"]')?.textContent).toBe('1 / 2');
    expect(viewer.querySelector('.markdown-body h1')?.textContent).toBe('Payment Spec');

    const prevBtn = viewer.querySelector<HTMLButtonElement>('button[data-action="prev-attachment"]')!;
    const nextBtn = viewer.querySelector<HTMLButtonElement>('button[data-action="next-attachment"]')!;
    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    // Next button switches to schema.json (monospace <pre>).
    act(() => nextBtn.click());
    expect(viewer.querySelector('[data-testid="attachment-viewer-name"]')?.textContent).toBe('schema.json');
    expect(viewer.querySelector('[data-testid="attachment-position"]')?.textContent).toBe('2 / 2');
    expect(viewer.querySelector('.v2-attach-pre')?.textContent).toContain('"version": 2');
    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(true);

    // ArrowLeft goes back to 1 / 2.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(viewer.querySelector('[data-testid="attachment-viewer-name"]')?.textContent).toBe('tech-spec.md');
    expect(viewer.querySelector('[data-testid="attachment-position"]')?.textContent).toBe('1 / 2');

    // ArrowRight is ignored while focus is inside a text input.
    const textInput = document.createElement('input');
    el.appendChild(textInput);
    act(() => {
      textInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(viewer.querySelector('[data-testid="attachment-viewer-name"]')?.textContent).toBe('tech-spec.md');

    // Escape closes the viewer.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(el.querySelector('[data-testid="attachment-viewer"]')).toBeNull();

    // Remove requires confirmation.
    const removeBtn = el.querySelector<HTMLButtonElement>('button[data-action="remove-attachment"]')!;
    act(() => removeBtn.click());
    expect(el.querySelector('[data-testid="attachment-remove-confirm"]')).not.toBeNull();
    act(() => {
      el.querySelector<HTMLButtonElement>('button[data-action="confirm-remove-attachment"]')!.click();
    });
    expect(el.querySelectorAll('[data-testid="attachment-item"]')).toHaveLength(1);
  });

  it('refuses oversized or unsupported files with an error banner', async () => {
    const doc = v2.demoEpic();
    const el = mount(<LiveAttachments doc={doc} target="epic" actor={SALES} />);

    const input = el.querySelector<HTMLInputElement>('[data-testid="attachment-file-input"]')!;
    const badFile = new File(['abc'], 'archive.zip', { type: 'application/zip' });
    await act(async () => {
      Object.defineProperty(input, 'files', { value: [badFile], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await vi.waitFor(() => {
      expect(el.querySelector('[data-testid="attachment-error"]')).not.toBeNull();
    });

    const err = el.querySelector('[data-testid="attachment-error"]');
    expect(err?.textContent).toMatch(/not supported/i);
    expect(v2.attachmentsFor(v2.readEpic(doc), 'epic')).toHaveLength(0);
  });

  it('keeps deprecated task attachments viewable while disabling Attach file', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    v2.addAttachment(doc, {
      target: taskId,
      name: 'spec.md',
      size: 10,
      encoding: 'utf8',
      content: '# Old Spec',
      addedBy: 'Dewi',
    });
    v2.deprecateTask(doc, taskId, { by: 'Dewi', reason: 'Replaced' });

    const el = mount(<LiveAttachments doc={doc} target={taskId} actor={PRODUCT} />);
    const attachBtn = el.querySelector<HTMLButtonElement>('button[data-action="attach-file"]')!;
    expect(attachBtn.disabled).toBe(true);
    expect(el.querySelector('button[data-action="remove-attachment"]')).toBeNull();

    // Still viewable.
    act(() => {
      el.querySelector<HTMLButtonElement>('button[data-action="open-attachment"]')!.click();
    });
    expect(el.querySelector('[data-testid="attachment-viewer"]')?.textContent).toContain('Old Spec');
  });
});
