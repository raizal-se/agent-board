// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../board/connection';
import { EMPTY_VIEW, type Session } from '../peer/session';

vi.mock('@excalidraw/excalidraw', () => {
  const MainMenu = Object.assign(
    ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    { DefaultItems: { Help: () => null, ToggleTheme: () => null } },
  );
  return {
    CaptureUpdateAction: { NEVER: 'NEVER' },
    MainMenu,
    Excalidraw: ({
      excalidrawAPI,
      renderEmbeddable,
    }: {
      excalidrawAPI?: (api: unknown) => void;
      renderEmbeddable?: (el: unknown) => React.ReactNode;
    }) => {
      const [elements, setElements] = useState<Array<{ id: string; type: string; customData?: Record<string, unknown> }>>([]);
      useEffect(() => {
        excalidrawAPI?.({
          updateScene: ({ elements: next }: { elements?: typeof elements }) => {
            if (next) setElements(next);
          },
          getSceneElements: () => elements,
          getSceneElementsIncludingDeleted: () => elements,
          getAppState: () => ({ scrollX: 0, scrollY: 0, zoom: { value: 1 }, width: 1200, height: 800 }),
          onPointerDown: () => () => {},
          onPointerUp: () => () => {},
          onChange: () => () => {},
        });
      }, [excalidrawAPI]);
      return (
        <div data-testid="mock-excalidraw">
          {elements
            .filter((el) => el.type === 'embeddable')
            .map((el) => (
              <div key={el.id}>{renderEmbeddable?.(el)}</div>
            ))}
        </div>
      );
    },
  };
});

import { EpicApp } from './EpicApp';
import type { Viewer as ThreadViewer } from './thread';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
}

function fakeConn(doc: Y.Doc): BoardConnection {
  return {
    doc,
    status: () => 'online',
    onStatus: () => () => {},
  };
}

let cleanup: (() => void) | null = null;

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(node: React.ReactNode): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(node));
  act(() => el.querySelector<HTMLButtonElement>('[data-testid="show-task-map"]')?.click());
  cleanup = () => {
    act(() => root.unmount());
    el.remove();
  };
  return el;
}

const DEWI: ThreadViewer = { person: 'Dewi', side: 'product', hasAgent: true, device: 'demo-dewi' };
const ARIF: ThreadViewer = { person: 'Arif', side: 'engineering', hasAgent: true, device: 'demo-arif' };

describe('EpicApp (I0-web integration)', () => {
  it('opens a task from the epic board, clicks a component -> draft pin -> sends one thread with fractional anchor, then returns to the epic board', () => {
    const doc = v2.demoEpic();
    const threadsBefore = v2.readEpic(doc).threads.length;
    const el = mount(<EpicApp conn={fakeConn(doc)} me={DEWI} />);

    // Starts on EpicBoard
    expect(el.querySelector('[data-testid="epic"]')).toBeTruthy();

    // Click Card form UI task card to open TaskBoard
    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });

    expect(el.querySelector('[data-testid="v2-task-board"]')).toBeTruthy();
    expect(window.location.search).toContain(`task=${v2.DEMO_IDS.tasks.ui}`);

    // Click on Pay screen component body to drop a draft pin
    const payEmbed = el.querySelector<HTMLElement>(`[data-component-id="${v2.DEMO_IDS.payScreen}"] [data-testid="component-surface"]`)!;
    expect(payEmbed).toBeTruthy();
    vi.spyOn(payEmbed, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 200,
      width: 400,
      height: 200,
      right: 500,
      bottom: 400,
      x: 100,
      y: 200,
      toJSON: () => ({}),
    });

    act(() => {
      payEmbed.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 200, clientY: 250 }));
    });

    // Draft pin and DraftThreadPanel appear; no thread written yet
    expect(el.querySelector('[data-testid="draft-pin"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="draft-thread-panel"]')).toBeTruthy();
    expect(v2.readEpic(doc).threads.length).toBe(threadsBefore);

    // Type message and send
    const input = el.querySelector<HTMLTextAreaElement>('[data-testid="draft-composer-input"]')!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
      setter.call(input, 'Check the card number spacing.');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="draft-composer-send"]')!.click();
    });

    // Exactly one new thread with fractional anchor (0.25, 0.25)
    const after = v2.readEpic(doc);
    expect(after.threads.length).toBe(threadsBefore + 1);
    const created = after.threads.find((t) =>
      after.messages.some((m) => m.thread === t.id && m.text === 'Check the card number spacing.'),
    )!;
    expect(created).toBeTruthy();
    expect(created.component).toBe(v2.DEMO_IDS.payScreen);
    expect(created.anchor?.x).toBeCloseTo(0.25, 4);
    expect(created.anchor?.y).toBeCloseTo(0.25, 4);

    // Draft panel is replaced by the live ThreadPanel for the created thread
    expect(el.querySelector('[data-testid="draft-thread-panel"]')).toBeNull();
    expect(el.querySelector('[data-testid="thread-panel"]')).toBeTruthy();

    // Navigate back to the epic board via breadcrumb
    act(() => {
      el.querySelector<HTMLButtonElement>('.v2-breadcrumb .v2-link-btn')!.click();
    });
    expect(el.querySelector('[data-testid="epic"]')).toBeTruthy();
    expect(window.location.search).toBe('');
  });

  it('task board: summary and approvals in the left panel, threads on the right, and "thread 1" in Open opens it on the right', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicApp conn={fakeConn(doc)} me={DEWI} />);
    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });

    const left = el.querySelector('[data-testid="v2-left-rail"]')!;
    const right = el.querySelector('[data-testid="v2-right-rail"]')!;
    expect(left.querySelector('[data-testid="v2-summary-panel"]')).not.toBeNull();
    expect(left.querySelector('[data-testid="v2-approve-area"]')).not.toBeNull();
    expect(right.querySelector('[data-testid="v2-threads-list"]')).not.toBeNull();
    expect(right.querySelector('[data-testid="v2-summary-panel"]')).toBeNull();
    // No Summary / Threads tabs any more.
    expect(el.querySelector('[role="tab"]')).toBeNull();

    const link = [...left.querySelectorAll<HTMLButtonElement>('[data-testid="summary-open-box"] .v2-link-btn')][0]!;
    expect(link).toBeTruthy();
    act(() => link.click());
    const panel = el.querySelector('[data-testid="v2-canvas-panel-slot"] [data-testid="thread-panel"]');
    expect(panel?.getAttribute('data-thread-id')).toBe(v2.DEMO_IDS.thread2);
    // The summary stays on the left while the thread is open.
    expect(el.querySelector('[data-testid="v2-left-rail"] [data-testid="v2-summary-panel"]')).not.toBeNull();
  });

  it('starts a task-level thread from the Threads panel composer, labelled "Task", and opens it on the right', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicApp conn={fakeConn(doc)} me={ARIF} />);
    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });
    const before = new Set(v2.readEpic(doc).threads.map((t) => t.id));
    const typeAndSend = (text: string) => {
      const input = el.querySelector<HTMLTextAreaElement>('[data-testid="v2-right-rail"] [data-testid="task-composer-input"]')!;
      expect(input.placeholder).toMatch(/about this task/);
      act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
        setter.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      act(() => el.querySelector<HTMLButtonElement>('[data-testid="task-composer-send"]')!.click());
    };

    // To: The thread (the default).
    typeAndSend('Should the card form remember the last card?');
    let s = v2.readEpic(doc);
    const created = s.threads.find((t) => !before.has(t.id))!;
    expect(created).toMatchObject({ task: v2.DEMO_IDS.tasks.ui, component: null, anchor: null, state: 'unclaimed' });
    expect(s.messages.find((m) => m.thread === created.id)).toMatchObject({ to: 'thread', by: 'Arif', text: 'Should the card form remember the last card?' });
    const panel = el.querySelector('[data-testid="v2-canvas-panel-slot"] [data-testid="thread-panel"]');
    expect(panel?.getAttribute('data-thread-id')).toBe(created.id);
    expect(panel?.querySelector('[data-testid="thread-where"]')?.textContent).toContain('Task');

    // Back in the list, the row says "Task" where pinned threads name their component.
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="thread-close"]')!.click());
    expect(el.querySelector(`[data-testid="threads-tab-where-${created.id}"]`)?.textContent).toBe('Task');
    expect(el.querySelector(`[data-testid="threads-tab-where-${v2.DEMO_IDS.thread2}"]`)?.textContent).not.toBe('Task');

    // To: My agent picks up the new thread and hands the request to Arif's agent.
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="task-to-agent"]')!.click());
    typeAndSend('Add a saved-card option across the task.');
    s = v2.readEpic(doc);
    const asked = s.threads.find((t) => !before.has(t.id) && t.id !== created.id)!;
    expect(asked).toMatchObject({ component: null, state: 'agent-working' });
    expect(asked.claim?.person).toBe('Arif');
    expect(s.messages.find((m) => m.thread === asked.id)?.to).toBe('agent');
    expect(el.querySelector('[data-testid="thread-panel"]')?.getAttribute('data-thread-id')).toBe(asked.id);
  });

  it('a person without an agent cannot send a task-level thread to My agent', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicApp conn={fakeConn(doc)} me={{ person: 'Sari', side: 'sales', hasAgent: false, device: 'demo-sari' }} />);
    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });
    const agentBtn = el.querySelector<HTMLButtonElement>('[data-testid="task-to-agent"]')!;
    expect(agentBtn.getAttribute('aria-disabled') === 'true' || agentBtn.disabled).toBe(true);
  });

  it('has Invite with its popover on the epic and the task top bar when the page has a session', () => {
    const doc = v2.demoEpic();
    const share = vi.fn();
    const view = { ...EMPTY_VIEW, mode: 'hub' as const, me: { name: 'Dewi', side: 'product' as const } };
    const session: Session = {
      view: () => view,
      onChange: () => () => {},
      approve: vi.fn(),
      deny: vi.fn(),
      revoke: vi.fn(),
      removePerson: vi.fn(),
      makeTicket: vi.fn(),
      cancelTicket: vi.fn(),
      share,
      setCursor: vi.fn(),
    };
    const el = mount(<EpicApp conn={{ ...fakeConn(doc), session }} me={DEWI} />);
    const openShare = (bar: string) => {
      act(() => el.querySelector<HTMLButtonElement>(`${bar} [data-testid="invite-button"]`)!.click());
      expect(el.querySelector('[data-testid="invite-help"]')).toBeNull();
      act(() => el.querySelector<HTMLButtonElement>(`${bar} [data-testid="share-board"]`)!.click());
    };
    openShare('[data-testid="epic-topbar"]');
    expect(share).toHaveBeenCalledTimes(1);

    act(() => {
      el.querySelector<HTMLButtonElement>(`[data-testid="task-card-${v2.DEMO_IDS.tasks.ui}"]`)!.click();
    });
    openShare('.v2-task-topbar');
    expect(share).toHaveBeenCalledTimes(2);
  });

  it("an agent badge row opens that task and thread, and an epic chat row goes back to the epic", async () => {
    const doc = v2.demoEpic();
    const base = Date.now();
    v2.setClaim(doc, v2.DEMO_IDS.thread1, { person: 'Arif', device: 'd-arif', at: base });
    v2.addMessage(doc, { thread: v2.DEMO_IDS.thread1, by: 'Arif', byAgent: false, to: 'agent', text: 'Group the card digits', at: base + 1_000 });
    const epicAsk = v2.addMessage(doc, { thread: 'epic', by: 'Arif', byAgent: false, to: 'agent', text: 'Split the refund task', at: base + 2_000 });
    const scrolled: Element[] = [];
    const scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this);
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value: scrollIntoView, configurable: true });
    try {
      const view = { ...EMPTY_VIEW, mode: 'hub' as const, me: { name: 'Arif', side: 'engineering' as const }, agent: 'listening' as const };
      const session: Session = {
        view: () => view,
        onChange: () => () => {},
        approve: vi.fn(),
        deny: vi.fn(),
        revoke: vi.fn(),
        removePerson: vi.fn(),
        makeTicket: vi.fn(),
        cancelTicket: vi.fn(),
        share: vi.fn(),
        setCursor: vi.fn(),
      };
      const el = mount(<EpicApp conn={{ ...fakeConn(doc), session }} me={ARIF} />);
      const openRow = (threadId: string) => {
        act(() => el.querySelector<HTMLButtonElement>('[data-testid="agent-badge"][data-name="Arif"]')!.click());
        act(() => el.querySelector<HTMLButtonElement>(`[data-testid="agent-queue-row"][data-thread-id="${threadId}"]`)!.click());
      };

      openRow(v2.DEMO_IDS.thread1);
      expect(el.querySelector('[data-testid="v2-task-board"]')?.getAttribute('data-task-id')).toBe(v2.DEMO_IDS.tasks.ui);
      expect(el.querySelector('[data-testid="thread-panel"]')?.getAttribute('data-thread-id')).toBe(v2.DEMO_IDS.thread1);
      expect(window.location.search).toContain(`task=${v2.DEMO_IDS.tasks.ui}`);

      openRow('epic');
      expect(el.querySelector('[data-testid="v2-task-board"]')).toBeNull();
      expect(el.querySelector('[data-testid="epic-chat"]')).not.toBeNull();
      expect(window.location.search).toBe('');
      // The request is shown in epic chat.
      // The task map draws on a canvas after a frame: jsdom has no 2d context.
      const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      try {
        await act(async () => {
          await new Promise((r) => requestAnimationFrame(() => r(null)));
        });
      } finally {
        getContext.mockRestore();
      }
      expect(scrolled.map((e) => e.getAttribute('data-testid'))).toContain(`epic-msg-${epicAsk}`);
    } finally {
      delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it('opens the task and thread from Needs-you Go and persists open task across reload', () => {
    const doc = v2.demoEpic();
    const el = mount(<EpicApp conn={fakeConn(doc)} me={ARIF} />);

    // Arif's Needs-you has "Answer 1 question in Card form UI" rendered via NeedThreadNotice
    const needGo = el.querySelector<HTMLButtonElement>('[data-testid="need-go"]')!;
    expect(needGo).toBeTruthy();

    act(() => {
      needGo.click();
    });

    // Opened Card form UI task board AND opened thread 2 directly
    expect(el.querySelector('[data-testid="v2-task-board"]')?.getAttribute('data-task-id')).toBe(v2.DEMO_IDS.tasks.ui);
    expect(el.querySelector('[data-testid="thread-panel"]')?.getAttribute('data-thread-id')).toBe(v2.DEMO_IDS.thread2);

    // Simulate reload: unmount and remount EpicApp with the same URL/sessionStorage
    cleanup?.();
    cleanup = null;
    const reloaded = mount(<EpicApp conn={fakeConn(doc)} me={ARIF} />);
    expect(reloaded.querySelector('[data-testid="v2-task-board"]')?.getAttribute('data-task-id')).toBe(v2.DEMO_IDS.tasks.ui);
  });

  it('shows ChangeNotice on the dashboard for component author Dewi when Arif edited Pay screen', () => {
    const doc = v2.demoEpic();
    // Clear Dewi's other needs? In demoEpic, Dewi has 2 questions + 1 confirm-link (3 items).
    // Confirm the proposed link so the 4th item (changed-by Pay screen) surfaces in top 3 Needs you.
    v2.confirmLink(doc, 'link-api-refund', { by: 'Dewi' });

    const el = mount(<EpicApp conn={fakeConn(doc)} me={DEWI} />);
    const notice = el.querySelector('[data-testid="change-notice"]');
    expect(notice).toBeTruthy();
    expect(notice?.textContent).toContain("Changed by Arif's agent · Pay screen");
  });

  it('keeps an unknown viewer read-only on TaskBoard (cannot drop draft pin or edit summary)', () => {
    const doc = v2.demoEpic();
    window.history.replaceState(null, '', `/?task=${v2.DEMO_IDS.tasks.ui}`);
    const el = mount(<EpicApp conn={fakeConn(doc)} />);

    expect(el.querySelector('[data-testid="v2-task-board"]')).toBeTruthy();

    // Clicking a component does not create a draft pin
    const payEmbed = el.querySelector<HTMLElement>(`[data-component-id="${v2.DEMO_IDS.payScreen}"] [data-testid="component-surface"]`)!;
    act(() => {
      payEmbed.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 }));
    });
    expect(el.querySelector('[data-testid="draft-thread-panel"]')).toBeNull();

    // Summary edit button is disabled with read-only tooltip
    const editBtn = el.querySelector<HTMLButtonElement>('[data-action="edit-summary"]')!;
    expect(editBtn.disabled).toBe(true);
    expect(editBtn.title).toContain('Connecting…');
  });

  it('shows the removed screen with no board content when the peer was removed', () => {
    const doc = v2.demoEpic();
    const view = {
      ...EMPTY_VIEW,
      mode: 'peer' as const,
      me: { name: 'Dewi', side: 'product' as const },
      shared: true,
      peer: {
        me: { name: 'Dewi', side: 'product' as const, kind: 'browser' as const, pk: 'pk-dewi', fingerprint: 'f' },
        member: false,
        join: { step: 'removed' as const },
        online: [],
        members: [],
        requests: [],
        closed: [],
        blocked: [],
        linked: false,
        tickets: [],
        invitedBy: null,
      },
    };
    const session: Session = {
      view: () => view,
      onChange: () => () => {},
      approve: vi.fn(),
      deny: vi.fn(),
      revoke: vi.fn(),
      removePerson: vi.fn(),
      makeTicket: vi.fn(),
      cancelTicket: vi.fn(),
      share: vi.fn(),
      setCursor: vi.fn(),
    };
    const el = mount(<EpicApp conn={{ ...fakeConn(doc), session }} me={DEWI} />);
    expect(el.querySelector('[data-testid="removed-screen"]')?.textContent).toContain('You were removed from this board');
    expect(el.querySelector('[data-testid="epic-topbar"]')).toBeNull();
    expect(el.querySelector('[data-testid="v2-task-board"]')).toBeNull();
  });
});

describe('EpicApp: deprecated task board', () => {
  const PRODUCT: ThreadViewer = { person: 'Product lead', side: 'product', hasAgent: true, device: 'demo-product' };
  const T = v2.DEMO_IDS.tasks;

  it('deprecates from the top bar, then shows the banner and read-only composers; comments stay readable', () => {
    const doc = v2.demoEpic();
    window.history.replaceState(null, '', `/?task=${T.ui}`);
    const el = mount(<EpicApp conn={fakeConn(doc)} me={PRODUCT} />);
    expect(el.querySelector(`[data-testid="v2-task-board"][data-task-id="${T.ui}"]`)).toBeTruthy();
    expect(el.querySelector('[data-testid="deprecated-banner"]')).toBeNull();

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="task-deprecate"]')!.click());
    const receiptNumber = v2.readEpic(doc).tasks.find((t) => t.id === T.receipt)!.number;
    act(() => {
      const reason = el.querySelector<HTMLTextAreaElement>('[data-testid="deprecate-reason"]')!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(reason, 'Split in three');
      reason.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => el.querySelector<HTMLInputElement>(`[data-testid="deprecate-replacement-${receiptNumber}"]`)!.click());
    act(() => el.querySelector<HTMLInputElement>('[data-testid="deprecate-move-links"]')!.click());
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="deprecate-confirm"]')!.click());

    expect(v2.isDeprecated(v2.readEpic(doc), T.ui)).toBe(true);
    // Links were not moved: they stay in the doc, hidden.
    expect(v2.readEpic(doc).links.some((l) => l.from === T.ui || l.to === T.ui)).toBe(true);

    const banner = el.querySelector('[data-testid="deprecated-banner"]')!;
    expect(banner.textContent).toContain('This task is deprecated');
    expect(banner.textContent).toContain('Split in three');
    expect(banner.querySelector(`[data-testid="deprecated-replacement-${receiptNumber}"]`)).not.toBeNull();
    expect(el.querySelector('[data-testid="task-deprecate"]')).toBeNull();
    expect(el.querySelector('[data-testid="task-composer-input"]')).toBeNull();
    expect(el.querySelector('[data-testid="task-composer-read-only"]')?.textContent).toContain('deprecated');

    // An existing thread still reads, but its composer is read-only.
    act(() => el.querySelector<HTMLButtonElement>(`[data-testid="threads-tab-row-${v2.DEMO_IDS.thread1}"]`)!.click());
    const panel = el.querySelector('[data-testid="thread-panel"]')!;
    expect(panel.getAttribute('data-thread-id')).toBe(v2.DEMO_IDS.thread1);
    const firstComment = v2.readEpic(doc).messages.find((m) => m.thread === v2.DEMO_IDS.thread1)!;
    expect(panel.textContent).toContain(firstComment.text.slice(0, 20));
    expect(panel.querySelector('[data-testid="composer-read-only"]')).not.toBeNull();

    // Restore brings the board back to normal.
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="deprecated-banner"] [data-testid="restore-task"]')!.click());
    expect(el.querySelector('[data-testid="deprecated-banner"]')).toBeNull();
    expect(el.querySelector('[data-testid="task-deprecate"]')).not.toBeNull();
  });
});
