// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { v2 } from '@agent-board/model';
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadMermaid } from '../../blocks/markdown';
import { PinLayer } from '../thread/Pin';
import { ComponentEmbed } from './ComponentEmbed';
import {
  buildTaskScene,
  changeChipText,
  defaultMarkdownWidth,
  liveComponentsOf,
  MARKDOWN_LONG_CONTENT_W,
  MARKDOWN_TABLE_CONTENT_W,
  MIN_ELEMENT_H,
  MIN_ELEMENT_W,
  PIN_ROOM,
  TITLE_ROW,
} from './scene';
import { fitTop } from '../../canvas/fit';
import { fitTaskChrome, focusFit, insetFit, insetView, READABLE_FOCUS_ZOOM, READABLE_TASK_FIT_ZOOM, TaskCanvas } from './TaskCanvas';
import { BOARD_CHROME } from './TaskBoard';
import { inView } from '../../canvas/fit';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface MockAppState {
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  zoom: { value: number };
  selectedElementIds: Record<string, true>;
  selectionElement: unknown;
}

type MockPointerDownCb = (
  activeTool: { type: string },
  pointerDownState: {
    hit: { element: unknown };
    resize: { isResizing: boolean };
    scrollbars: { isOverEither: boolean };
  },
  event: Partial<PointerEvent>,
) => void;

const mockExcalidraw = {
  appState: {
    width: 1200,
    height: 800,
    scrollX: 0,
    scrollY: 0,
    zoom: { value: 1 },
    selectedElementIds: {},
    selectionElement: null,
  } as MockAppState,
  elements: [] as Record<string, unknown>[],
  updateSceneCalls: 0,
  elementUpdateCalls: 0,
  pointerDownListeners: new Set<MockPointerDownCb>(),
  onScrollChange: null as ((scrollX: number, scrollY: number, zoom: { value: number }) => void) | null,
  onChange: null as ((elements: readonly Record<string, unknown>[], appState: Record<string, unknown>) => void) | null,
  reset() {
    this.appState = {
      width: 1200,
      height: 800,
      scrollX: 0,
      scrollY: 0,
      zoom: { value: 1 },
      selectedElementIds: {},
      selectionElement: null,
    };
    this.elements = [];
    this.updateSceneCalls = 0;
    this.elementUpdateCalls = 0;
    this.pointerDownListeners.clear();
    this.onScrollChange = null;
    this.onChange = null;
  },
};

// Mock Excalidraw in jsdom: render each embeddable element through renderEmbeddable so the full
// TaskCanvas -> Excalidraw -> ComponentEmbed -> overlay pipeline is exercised in tests.
vi.mock('@excalidraw/excalidraw', () => ({
  CaptureUpdateAction: { NEVER: 'NEVER' },
  MainMenu: Object.assign(
    ({ children }: { children?: React.ReactNode }) => <div data-testid="excalidraw-menu">{children}</div>,
    { DefaultItems: { ToggleTheme: () => null, Help: () => null } },
  ),
  Excalidraw: ({
    excalidrawAPI,
    initialData,
    renderEmbeddable,
    validateEmbeddable,
    onScrollChange,
    onChange,
  }: {
    excalidrawAPI?: (api: unknown) => void;
    initialData?: { elements?: readonly Record<string, unknown>[] };
    renderEmbeddable?: (el: Record<string, unknown>) => React.ReactNode;
    validateEmbeddable?: (link: string) => boolean;
    onScrollChange?: (scrollX: number, scrollY: number, zoom: { value: number }) => void;
    onChange?: (elements: readonly Record<string, unknown>[], appState: Record<string, unknown>) => void;
  }) => {
    const initialElements = (initialData?.elements ?? []) as Record<string, unknown>[];
    if (mockExcalidraw.elements.length === 0 && initialElements.length > 0) {
      mockExcalidraw.elements = [...initialElements];
    }
    mockExcalidraw.onScrollChange = onScrollChange ?? null;
    mockExcalidraw.onChange = onChange ?? null;
    useEffect(() => {
      mockExcalidraw.elements = [...initialElements];
      excalidrawAPI?.({
        getSceneElements: () => mockExcalidraw.elements,
        getSceneElementsIncludingDeleted: () => mockExcalidraw.elements,
        getAppState: () => mockExcalidraw.appState,
        updateScene: ({ elements, appState }: { elements?: readonly Record<string, unknown>[]; appState?: Partial<MockAppState> }) => {
          mockExcalidraw.updateSceneCalls += 1;
          if (elements) {
            mockExcalidraw.elements = [...elements];
            mockExcalidraw.elementUpdateCalls += 1;
          }
          if (!appState) return;
          const prevScrollX = mockExcalidraw.appState.scrollX;
          const prevScrollY = mockExcalidraw.appState.scrollY;
          const prevZoom = mockExcalidraw.appState.zoom.value;
          Object.assign(mockExcalidraw.appState, appState);
          const nextScrollX = mockExcalidraw.appState.scrollX;
          const nextScrollY = mockExcalidraw.appState.scrollY;
          const nextZoom = mockExcalidraw.appState.zoom;
          if (prevScrollX !== nextScrollX || prevScrollY !== nextScrollY || prevZoom !== nextZoom.value) {
            mockExcalidraw.onScrollChange?.(nextScrollX, nextScrollY, nextZoom);
          }
        },
        refresh: () => {},
        setCursor: () => {},
        resetCursor: () => {},
        onPointerDown: (cb: MockPointerDownCb) => {
          mockExcalidraw.pointerDownListeners.add(cb);
          return () => mockExcalidraw.pointerDownListeners.delete(cb);
        },
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
      <div data-testid="excalidraw-mock">
        {initialElements.map((el) => {
          const link = typeof el.link === 'string' ? el.link : '';
          if (el.type === 'embeddable' && (!validateEmbeddable || validateEmbeddable(link))) {
            return (
              <div key={String(el.id)} data-testid={`embed-${String(el.id)}`}>
                {renderEmbeddable?.(el)}
              </div>
            );
          }
          return null;
        })}
      </div>
    );
  },
}));

beforeAll(async () => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
  }
  await loadMermaid();
});

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  mockExcalidraw.reset();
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

describe('E1 · Task canvas scene', () => {
  it('builds one embeddable element per live component and skips gone components', () => {
    const doc = v2.demoEpic();
    const s1 = v2.readEpic(doc);
    const live1 = liveComponentsOf(s1, v2.DEMO_IDS.tasks.ui);
    expect(live1).toHaveLength(5);

    const els1 = buildTaskScene(live1);
    expect(els1).toHaveLength(5);
    expect(els1.every((e) => e.type === 'embeddable')).toBe(true);
    expect(els1.map((e) => e.id)).toContain(v2.DEMO_IDS.payScreen);

    // Deleting a component creates a gone version; it disappears from the scene.
    v2.addVersion(doc, { component: 'c-error-copy', text: '', gone: true, by: 'Nia', byAgent: false });
    const s2 = v2.readEpic(doc);
    const live2 = liveComponentsOf(s2, v2.DEMO_IDS.tasks.ui);
    expect(live2).toHaveLength(4);
    expect(live2.map((x) => x.component.id)).not.toContain('c-error-copy');
  });

  it('formats the changed chip for edited components', () => {
    const doc = v2.demoEpic();
    const s = v2.readEpic(doc);
    const pay = s.components.find((c) => c.id === v2.DEMO_IDS.payScreen)!;
    const payHead = s.versions[pay.head]!;
    expect(changeChipText(payHead)).toBe("+ added by Arif's agent");

    const declined = s.components.find((c) => c.id === 'c-declined-card')!;
    const declinedHead = s.versions[declined.head]!;
    expect(changeChipText(declinedHead)).toBeNull();
  });
});

describe('E1 · TaskCanvas and ComponentEmbed on demoEpic()', () => {
  it('renders page, diagram (Mermaid SVG) and markdown components with author and last editor', () => {
    const doc = v2.demoEpic();
    const el = mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.ui} />);

    // All 5 components of Card form UI are mounted.
    expect(el.textContent).toContain('Pay screen');
    expect(el.textContent).toContain('Declined card');
    expect(el.textContent).toContain('Card form states');
    expect(el.textContent).toContain('Validation rules');
    expect(el.textContent).toContain('Copy for errors');

    // Author + last editor chip on Pay screen (authored by Dewi's agent, edited by Arif's agent).
    const payCard = el.querySelector(`[data-component-id="${v2.DEMO_IDS.payScreen}"]`)!;
    expect(payCard).not.toBeNull();
    expect(payCard.textContent).toContain("Dewi's agent, edited by Arif's agent");
    expect(payCard.getAttribute('data-changed')).toBe('yes');
    expect(payCard.textContent).toContain("+ added by Arif's agent");

    // Diagram (.mmd) renders an SVG via Pele.
    const diagramCard = el.querySelector('[data-component-id="c-card-states"]')!;
    expect(diagramCard.querySelector('.mermaid-block svg')).not.toBeNull();

    // Markdown renders via MarkdownBody.
    const mdCard = el.querySelector(`[data-component-id="${v2.DEMO_IDS.validationRules}"]`)!;
    expect(mdCard.querySelector('.markdown-body')).not.toBeNull();
    expect(mdCard.textContent).toContain('Email: required for guests only');

    // Page renders via HtmlThumb.
    expect(payCard.querySelector('[data-testid="html-thumb"]')).not.toBeNull();

    // No Unicode checkmarks or arrows in rendered UI text (brief §9).
    expect(el.textContent).not.toMatch(/[✓→]/);
  });

  it('uses v2.coverOf automatically and updates cover when Set as cover is clicked', () => {
    const doc = v2.demoEpic();
    const el = mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.ui} />);

    // Automatic cover from v2.coverOf: first page component (Pay screen).
    const payCard = el.querySelector(`[data-component-id="${v2.DEMO_IDS.payScreen}"]`)!;
    expect(payCard.getAttribute('data-cover')).toBe('yes');

    const declinedCard = el.querySelector('[data-component-id="c-declined-card"]')!;
    expect(declinedCard.getAttribute('data-cover')).toBe('no');
    const btn = declinedCard.querySelector('button[data-action="set-cover"]') as HTMLButtonElement;
    expect(btn).not.toBeNull();

    act(() => btn.click());

    const s = v2.readEpic(doc);
    const task = s.tasks.find((t) => t.id === v2.DEMO_IDS.tasks.ui)!;
    expect(task.cover).toBe('c-declined-card');
    expect(declinedCard.getAttribute('data-cover')).toBe('yes');
    expect(payCard.getAttribute('data-cover')).toBe('no');

    // Clicking Cover again on the manually-set cover returns to automatic (task.cover = null).
    act(() => btn.click());
    const afterReset = v2.readEpic(doc);
    expect(afterReset.tasks.find((t) => t.id === v2.DEMO_IDS.tasks.ui)!.cover).toBeNull();
    expect(payCard.getAttribute('data-cover')).toBe('yes');

    // A deprecated task is read-only: Set as cover does nothing.
    act(() => {
      v2.deprecateTask(doc, v2.DEMO_IDS.tasks.ui, { by: 'Product lead' });
    });
    act(() => btn.click());
    expect(v2.readEpic(doc).tasks.find((t) => t.id === v2.DEMO_IDS.tasks.ui)!.cover).toBeNull();
    expect(declinedCard.getAttribute('data-cover')).toBe('no');
  });

  it('shows agent working state when a component has an active lease', () => {
    const doc = v2.demoEpic();
    const el = mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.api} />);
    const seqCard = el.querySelector('[data-component-id="c-api-sequence"]')!;
    expect(seqCard.getAttribute('data-working')).toBe('yes');
    expect(seqCard.textContent).toContain('writing');
  });

  it('mounts Track F overlays per component and at canvas level, and reports 0..1 fractional click coordinates at any zoom', () => {
    const doc = v2.demoEpic();
    const clicks: { componentId: string; fx: number; fy: number }[] = [];
    const el = mount(
      <TaskCanvas
        doc={doc}
        taskId={v2.DEMO_IDS.tasks.ui}
        renderComponentOverlay={({ component }) => <span data-testid={`pin-slot-${component.id}`}>pin</span>}
        renderOverlay={({ task }) => <div data-testid="thread-panel-slot">{task.title}</div>}
        onComponentClick={({ component, fx, fy }) => clicks.push({ componentId: component.id, fx, fy })}
      />,
    );

    expect(el.querySelector(`[data-testid="pin-slot-${v2.DEMO_IDS.payScreen}"]`)).not.toBeNull();
    expect(el.querySelector('[data-testid="thread-panel-slot"]')?.textContent).toBe('Card form UI');

    const surface = el.querySelector(`[data-component-id="${v2.DEMO_IDS.payScreen}"] [data-testid="component-surface"]`) as HTMLElement;
    // Simulate a 0.5x zoomed canvas where the surface renders as a 200x160 box offset at (100, 200).
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 200,
      right: 300,
      bottom: 360,
      width: 200,
      height: 160,
      x: 100,
      y: 200,
      toJSON: () => ({}),
    });

    act(() => {
      surface.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 150, clientY: 320 }));
    });
    expect(clicks).toHaveLength(1);
    expect(clicks[0]).toEqual({ componentId: v2.DEMO_IDS.payScreen, fx: 0.25, fy: 0.75 });

    // Out-of-bounds clicks clamp to 0..1.
    act(() => {
      surface.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 500 }));
    });
    expect(clicks[1]).toEqual({ componentId: v2.DEMO_IDS.payScreen, fx: 0, fy: 1 });
  });

  it('re-enables pointer-events on embed buttons and click surface and hides Excalidraw chrome in task.css and epic.css', () => {
    // jsdom does not evaluate CSS rules, so assert the selectors exist in the stylesheets.
    const taskCss = readFileSync(resolve(process.cwd(), 'src/v2/task/task.css'), 'utf8');
    expect(taskCss).toContain('.excalidraw__embeddable-container .v2-component-actions button');
    expect(taskCss).toContain('.excalidraw__embeddable-container .v2-component-surface');
    expect(taskCss).toMatch(/\.excalidraw__embeddable-container[\s\S]*pointer-events:\s*auto/);
    expect(taskCss).toContain('.v2-task-canvas .App-toolbar-container');
    expect(taskCss).toContain('.v2-task-canvas .HintViewer');
    expect(taskCss).toContain('.v2-task-canvas .layer-ui__wrapper__footer,');

    const epicCss = readFileSync(resolve(process.cwd(), 'src/v2/epic/epic.css'), 'utf8');
    expect(epicCss).toContain('.v2-map-canvas .layer-ui__wrapper__footer,');
    expect(epicCss).toContain('.v2-map-canvas .HintViewer');
  });

  it('docks the open thread panel beside the inset canvas stage instead of covering it', () => {
    const doc = v2.demoEpic();
    const el = mount(
      <TaskCanvas
        doc={doc}
        taskId={v2.DEMO_IDS.tasks.ui}
        focusedComponentId={v2.DEMO_IDS.payScreen}
        renderOverlay={() => <div data-testid="docked-thread-panel">Thread panel</div>}
      />,
    );
    const root = el.querySelector('[data-testid="v2-task-canvas"]')!;
    expect(root.getAttribute('data-panel-open')).toBe('yes');
    const panelSlot = root.querySelector('[data-testid="v2-canvas-panel-slot"]')!;
    const stage = root.querySelector('.v2-task-canvas-stage')!;
    expect(panelSlot.contains(root.querySelector('[data-testid="docked-thread-panel"]'))).toBe(true);
    // Panel slot and canvas stage are siblings (inset layout), not nested on top of each other.
    expect(stage.contains(panelSlot)).toBe(false);
    expect(stage.querySelector('[data-testid="v2-canvas-legend"]')).not.toBeNull();
  });

  it('focusFit shows every component when they stay readable, else only the pinned one', () => {
    const space = { width: 800, height: 600, top: 24, pad: 24 };
    const focus = { minX: 0, minY: 0, maxX: 400, maxY: 300 };
    const smallBoard = { minX: 0, minY: 0, maxX: 700, maxY: 400 };
    expect(focusFit(smallBoard, focus, space)).toEqual(fitTop(smallBoard, space));
    const wideBoard = { minX: 0, minY: 0, maxX: 4000, maxY: 400 };
    const fit = focusFit(wideBoard, focus, space);
    expect(fit).toEqual(fitTop(focus, space));
    expect(fit.zoom).toBeGreaterThanOrEqual(READABLE_FOCUS_ZOOM);
  });

  it('fits the components between the summary panel on the left and the threads rail on the right', () => {
    expect(BOARD_CHROME).toEqual({ top: 84, left: 372, right: 372, bottom: 64 });
    const stage = { width: 1440, height: 848 };
    const bounds = { minX: 0, minY: 0, maxX: 900, maxY: 500 };
    const { left = 0, right, top, bottom } = BOARD_CHROME;
    const fit = insetFit(fitTop(bounds, { width: stage.width - left - right, height: stage.height, top, pad: 24, bottom }), left);
    // Screen x of a scene point is (x + scrollX) * zoom: both edges land between the panels.
    const screenLeft = (bounds.minX + fit.scrollX) * fit.zoom;
    const screenRight = (bounds.maxX + fit.scrollX) * fit.zoom;
    expect(screenLeft).toBeGreaterThanOrEqual(left);
    expect(screenRight).toBeLessThanOrEqual(stage.width - right);
    expect((bounds.minY + fit.scrollY) * fit.zoom).toBeGreaterThanOrEqual(top);
    // Seen from the space between the panels, the fitted view holds the whole of the components.
    const board = insetView({ ...fit, width: stage.width - right, height: stage.height, top, bottom }, left);
    expect(inView(bounds, board)).toBe(true);
    // The same view seen from the full stage (no left inset) would not count the panel.
    expect(inView(bounds, insetView({ scrollX: 0, scrollY: 0, zoom: fit.zoom, width: stage.width - right, height: stage.height, top, bottom }, left))).toBe(false);
  });

  it('opens a component in full-size view and closes it', () => {
    const doc = v2.demoEpic();
    const state = v2.readEpic(doc);
    const pay = state.components.find((c) => c.id === v2.DEMO_IDS.payScreen)!;
    const version = state.versions[pay.head]!;
    const opened: string[] = [];
    const el = mount(
      <ComponentEmbed
        component={pay}
        version={version}
        isCover={true}
        lease={null}
        onSetCover={() => {}}
        onOpen={(c) => opened.push(c.id)}
      />,
    );
    const openBtn = el.querySelector('button[data-action="open"]') as HTMLButtonElement;
    act(() => openBtn.click());
    expect(opened).toEqual([v2.DEMO_IDS.payScreen]);
  });

  it('steps through components in reading order with Prev/Next buttons and arrow keys in the opened view', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    // Place two rows explicitly to verify reading order (top-to-bottom by row, then left-to-right).
    v2.setComponentBox(doc, 'c-error-copy', { x: 40, y: 40, w: 300, h: 200 });
    v2.setComponentBox(doc, v2.DEMO_IDS.payScreen, { x: 400, y: 45, w: 300, h: 200 });
    v2.setComponentBox(doc, 'c-declined-card', { x: 40, y: 320, w: 300, h: 200 });
    v2.setComponentBox(doc, 'c-card-states', { x: 400, y: 320, w: 300, h: 200 });
    v2.setComponentBox(doc, v2.DEMO_IDS.validationRules, { x: 760, y: 325, w: 300, h: 200 });

    const el = mount(<TaskCanvas doc={doc} taskId={taskId} />);

    // Open the first component in reading order (c-error-copy).
    const firstOpen = el.querySelector<HTMLButtonElement>('[data-component-id="c-error-copy"] button[data-action="open"]')!;
    act(() => firstOpen.click());

    const modal = () => el.querySelector('[data-testid="component-full-view"]')!;
    const pos = () => modal().querySelector('[data-testid="component-position"]')?.textContent;
    const prev = () => modal().querySelector<HTMLButtonElement>('button[data-action="prev-component"]')!;
    const next = () => modal().querySelector<HTMLButtonElement>('button[data-action="next-component"]')!;

    expect(modal().getAttribute('data-component-id')).toBe('c-error-copy');
    expect(pos()).toBe('1 / 5');
    expect(prev().disabled).toBe(true);
    expect(next().disabled).toBe(false);

    // Click Next -> moves right on row 1 to payScreen.
    act(() => next().click());
    expect(modal().getAttribute('data-component-id')).toBe(v2.DEMO_IDS.payScreen);
    expect(pos()).toBe('2 / 5');
    expect(prev().disabled).toBe(false);

    // ArrowRight -> moves to row 2 left (c-declined-card).
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(modal().getAttribute('data-component-id')).toBe('c-declined-card');
    expect(pos()).toBe('3 / 5');

    // ArrowRight ignored when focus is in an input.
    const input = document.createElement('input');
    el.appendChild(input);
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(modal().getAttribute('data-component-id')).toBe('c-declined-card');

    // ArrowLeft goes back to 2 / 5.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(modal().getAttribute('data-component-id')).toBe(v2.DEMO_IDS.payScreen);
    expect(pos()).toBe('2 / 5');

    // Step to last item (5 / 5) -> Next disabled, does not wrap.
    act(() => next().click());
    act(() => next().click());
    act(() => next().click());
    expect(modal().getAttribute('data-component-id')).toBe(v2.DEMO_IDS.validationRules);
    expect(pos()).toBe('5 / 5');
    expect(next().disabled).toBe(true);

    // Escape closes.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(el.querySelector('[data-testid="component-full-view"]')).toBeNull();
  });

  it('renders the shared zoom pill and clamps + / - between 40% and 200%', () => {
    const doc = v2.demoEpic();
    const el = mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.ui} />);

    const pill = el.querySelector('[data-testid="task-zoom"]');
    const outBtn = el.querySelector<HTMLButtonElement>('[data-testid="task-zoom-out"]')!;
    const fitBtn = el.querySelector<HTMLButtonElement>('[data-testid="task-zoom-fit"]')!;
    const inBtn = el.querySelector<HTMLButtonElement>('[data-testid="task-zoom-in"]')!;
    expect(pill).not.toBeNull();
    expect(el.querySelector('[data-testid="map-arrange"]')).toBeNull();

    // Zoom all the way in -> clamps at 200% and disables +.
    for (let i = 0; i < 12; i++) act(() => inBtn.click());
    expect(fitBtn.textContent).toBe('200%');
    expect(mockExcalidraw.appState.zoom.value).toBe(2);
    expect(inBtn.disabled).toBe(true);
    expect(outBtn.disabled).toBe(false);

    // Zoom all the way out -> clamps at 40% and disables -.
    for (let i = 0; i < 16; i++) act(() => outBtn.click());
    expect(fitBtn.textContent).toBe('40%');
    expect(mockExcalidraw.appState.zoom.value).toBe(0.4);
    expect(outBtn.disabled).toBe(true);
    expect(inBtn.disabled).toBe(false);

    // Excalidraw scroll/pinch zoom outside 40%–200% is clamped back.
    act(() => {
      mockExcalidraw.appState.zoom = { value: 3.5 };
      mockExcalidraw.onScrollChange?.(0, 0, { value: 3.5 });
    });
    expect(mockExcalidraw.appState.zoom.value).toBe(2);
    expect(fitBtn.textContent).toBe('200%');
  });

  it('supports ⌘/Ctrl =, -, and 0 shortcuts (chrome-aware fit) and ignores typing targets', () => {
    const doc = v2.demoEpic();
    const el = mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.ui} chrome={BOARD_CHROME} />);
    const fitBtn = el.querySelector<HTMLButtonElement>('[data-testid="task-zoom-fit"]')!;

    const initialZoom = mockExcalidraw.appState.zoom.value;
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '=', metaKey: true, bubbles: true, cancelable: true }));
    });
    expect(mockExcalidraw.appState.zoom.value).toBeCloseTo(Math.min(2, initialZoom * 1.2));

    const zoomedIn = mockExcalidraw.appState.zoom.value;
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', ctrlKey: true, bubbles: true, cancelable: true }));
    });
    expect(mockExcalidraw.appState.zoom.value).toBeCloseTo(zoomedIn / 1.2);

    // Pan and zoom away, then press ⌘0 to fit to chrome.
    mockExcalidraw.appState.scrollX = -500;
    mockExcalidraw.appState.scrollY = -400;
    mockExcalidraw.appState.zoom = { value: 2 };
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', metaKey: true, bubbles: true, cancelable: true }));
    });
    expect(mockExcalidraw.appState.zoom.value).toBeLessThan(2);
    expect(mockExcalidraw.appState.zoom.value).toBeGreaterThanOrEqual(0.4);
    expect(fitBtn.textContent).toBe(`${Math.round(mockExcalidraw.appState.zoom.value * 100)}%`);

    // Typing in an input does not trigger shortcuts.
    const input = document.createElement('input');
    el.appendChild(input);
    const before = mockExcalidraw.appState.zoom.value;
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: '=', metaKey: true, bubbles: true, cancelable: true }));
    });
    expect(mockExcalidraw.appState.zoom.value).toBe(before);
  });

  it('pans on empty-space drag, keeps Shift+drag and component hits untouched, and cancels pan on 2-finger touch', () => {
    const doc = v2.demoEpic();
    mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.ui} />);

    mockExcalidraw.appState.scrollX = 20;
    mockExcalidraw.appState.scrollY = 30;
    mockExcalidraw.appState.zoom = { value: 0.5 };
    mockExcalidraw.appState.selectionElement = { id: 'sel-1' };

    const fireDown = (
      opts: { shiftKey?: boolean; hitElement?: unknown; pointerId?: number; pointerType?: string; clientX?: number; clientY?: number },
    ) => {
      for (const cb of mockExcalidraw.pointerDownListeners) {
        cb(
          { type: 'selection' },
          {
            hit: { element: opts.hitElement ?? null },
            resize: { isResizing: false },
            scrollbars: { isOverEither: false },
          },
          {
            button: 0,
            shiftKey: opts.shiftKey ?? false,
            pointerId: opts.pointerId ?? 1,
            pointerType: opts.pointerType ?? 'mouse',
            clientX: opts.clientX ?? 100,
            clientY: opts.clientY ?? 100,
          },
        );
      }
    };

    const pointerEvent = (
      type: string,
      opts: { pointerId: number; clientX?: number; clientY?: number; pointerType?: string },
    ) => {
      const ev = new MouseEvent(type, {
        bubbles: true,
        clientX: opts.clientX ?? 0,
        clientY: opts.clientY ?? 0,
      });
      Object.defineProperty(ev, 'pointerId', { value: opts.pointerId });
      Object.defineProperty(ev, 'pointerType', { value: opts.pointerType ?? 'mouse' });
      return ev;
    };

    // 1. Plain drag on empty space clears selectionElement and pans scrollX/scrollY by delta / zoom.
    act(() => {
      window.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 }));
      fireDown({ pointerId: 1, clientX: 100, clientY: 100 });
    });
    expect(mockExcalidraw.appState.selectionElement).toBeNull();
    act(() => {
      window.dispatchEvent(pointerEvent('pointermove', { pointerId: 1, clientX: 160, clientY: 120 }));
      window.dispatchEvent(pointerEvent('pointerup', { pointerId: 1, clientX: 160, clientY: 120 }));
    });
    expect(mockExcalidraw.appState.scrollX).toBeCloseTo(20 + 60 / 0.5);
    expect(mockExcalidraw.appState.scrollY).toBeCloseTo(30 + 20 / 0.5);

    // 2. Shift+drag on empty space does NOT pan and leaves selectionElement intact.
    const afterPanX = mockExcalidraw.appState.scrollX;
    mockExcalidraw.appState.selectionElement = { id: 'sel-2' };
    act(() => {
      window.dispatchEvent(pointerEvent('pointerdown', { pointerId: 2, clientX: 100, clientY: 100 }));
      fireDown({ pointerId: 2, shiftKey: true, clientX: 100, clientY: 100 });
      window.dispatchEvent(pointerEvent('pointermove', { pointerId: 2, clientX: 200, clientY: 200 }));
      window.dispatchEvent(pointerEvent('pointerup', { pointerId: 2, clientX: 200, clientY: 200 }));
    });
    expect(mockExcalidraw.appState.selectionElement).toEqual({ id: 'sel-2' });
    expect(mockExcalidraw.appState.scrollX).toBe(afterPanX);

    // 3. Drag starting on a component does NOT pan.
    act(() => {
      window.dispatchEvent(pointerEvent('pointerdown', { pointerId: 3, clientX: 100, clientY: 100 }));
      fireDown({ pointerId: 3, hitElement: { id: 'c-pay' }, clientX: 100, clientY: 100 });
      window.dispatchEvent(pointerEvent('pointermove', { pointerId: 3, clientX: 200, clientY: 200 }));
      window.dispatchEvent(pointerEvent('pointerup', { pointerId: 3, clientX: 200, clientY: 200 }));
    });
    expect(mockExcalidraw.appState.scrollX).toBe(afterPanX);

    // 4. Touch: 1 finger starts pan, 2nd finger down cancels pan so Excalidraw pinch can take over.
    act(() => {
      window.dispatchEvent(pointerEvent('pointerdown', { pointerId: 10, pointerType: 'touch', clientX: 100, clientY: 100 }));
      fireDown({ pointerId: 10, pointerType: 'touch', clientX: 100, clientY: 100 });
      window.dispatchEvent(pointerEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: 180, clientY: 100 }));
      window.dispatchEvent(pointerEvent('pointermove', { pointerId: 10, pointerType: 'touch', clientX: 50, clientY: 100 }));
      window.dispatchEvent(pointerEvent('pointerup', { pointerId: 10, pointerType: 'touch' }));
      window.dispatchEvent(pointerEvent('pointerup', { pointerId: 11, pointerType: 'touch' }));
    });
    expect(mockExcalidraw.appState.scrollX).toBe(afterPanX);
  });

  it('settles after initial fit (including clamped 40% fit) and stops calling updateScene', () => {
    const rafQueue: FrameRequestCallback[] = [];
    const origRaf = globalThis.requestAnimationFrame;
    const origCancel = globalThis.cancelAnimationFrame;
    let rafId = 0;
    const cancelled = new Set<number>();
    globalThis.requestAnimationFrame = (cb) => {
      const id = ++rafId;
      rafQueue.push((ts) => {
        if (!cancelled.has(id)) cb(ts);
      });
      return id;
    };
    globalThis.cancelAnimationFrame = (id) => {
      cancelled.add(id);
    };

    try {
      // Narrow width forces fitTop below 0.4, so chromeFit clamps zoom to 0.4.
      mockExcalidraw.appState.width = 1050;
      mockExcalidraw.appState.height = 848;
      const doc = v2.demoEpic();
      mount(<TaskCanvas doc={doc} taskId={v2.DEMO_IDS.tasks.ui} chrome={BOARD_CHROME} />);

      // Flush queued frames; fit retry should converge in a handful of frames (held === 3) and stop.
      let flushed = 0;
      while (rafQueue.length > 0 && flushed < 20) {
        const batch = rafQueue.splice(0);
        act(() => {
          for (const fn of batch) fn(flushed * 16);
        });
        flushed += 1;
      }

      expect(rafQueue).toHaveLength(0);
      expect(flushed).toBeLessThan(10);
      expect(mockExcalidraw.appState.zoom.value).toBe(0.4);
      const settledCalls = mockExcalidraw.updateSceneCalls;
      expect(settledCalls).toBeLessThanOrEqual(4);

      // Firing an out-of-range zoom triggers exactly one corrective updateScene and does not loop.
      act(() => {
        mockExcalidraw.appState.zoom = { value: 0.2 };
        mockExcalidraw.onScrollChange?.(mockExcalidraw.appState.scrollX, mockExcalidraw.appState.scrollY, { value: 0.2 });
      });
      expect(mockExcalidraw.appState.zoom.value).toBe(0.4);
      expect(mockExcalidraw.updateSceneCalls).toBe(settledCalls + 1);
    } finally {
      globalThis.requestAnimationFrame = origRaf;
      globalThis.cancelAnimationFrame = origCancel;
    }
  });
});

describe('Resizable components, shared componentLayout, and auto-height', () => {
  const viewer: v2.Actor = { person: 'Dewi', side: 'product', hasAgent: true };

  function dispatchPointer(
    target: EventTarget,
    type: string,
    opts: { pointerId?: number; clientX?: number; clientY?: number; button?: number; pointerType?: string } = {},
  ) {
    const ev = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: opts.button ?? 0,
      clientX: opts.clientX ?? 0,
      clientY: opts.clientY ?? 0,
    });
    Object.defineProperty(ev, 'pointerId', { value: opts.pointerId ?? 1 });
    Object.defineProperty(ev, 'pointerType', { value: opts.pointerType ?? 'mouse' });
    target.dispatchEvent(ev);
    return ev;
  }

  it('buildTaskScene uses saved boxes and reflows only unsaved components using measured heights without row overlap', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    const state = v2.readEpic(doc);
    const live = liveComponentsOf(state, taskId);
    // Components in ui task: [payScreen (page), c-declined-card (page), c-card-states (diagram), validationRules (markdown), c-error-copy (markdown)]

    // 1. Saved box is used verbatim (clamped) and does not affect unsaved flow; unsaved tall component pushes next row down.
    const els = buildTaskScene(live, {
      saved: {
        [v2.DEMO_IDS.payScreen]: { x: 10, y: 20, w: 410, h: 610 },
        'c-declined-card': { x: 900, y: 50, w: 300, h: 320 },
      },
      measuredHeights: {
        'c-card-states': 480,
        [v2.DEMO_IDS.validationRules]: 720,
      },
    });

    const byId = new Map(els.map((e) => [e.id, e]));
    expect(byId.get(v2.DEMO_IDS.payScreen)).toMatchObject({ x: 10, y: 20, width: 410, height: 610 });
    expect(byId.get('c-declined-card')).toMatchObject({ x: 900, y: 50, width: 300, height: 320 });

    // c-card-states (364px) and validationRules (314px) exceed FLOW_WIDTH (668px) -> wrap to next row, or fit on row 1?
    // Row 1: c-card-states (364) + COL_GAP (26) + validationRules (314) = 704 > 668 -> validationRules wraps to row 2.
    const diagram = byId.get('c-card-states')!;
    const rules = byId.get(v2.DEMO_IDS.validationRules)!;
    const errors = byId.get('c-error-copy')!;
    expect(diagram.height).toBe(480);
    expect(rules.height).toBe(720);
    // Next row starts strictly below diagram (y + height + 40px gap), no overlap.
    expect(rules.y).toBeGreaterThanOrEqual(diagram.y + diagram.height + 40);
    // c-error-copy shares the row with validationRules or starts below it; never overlaps diagram.
    expect(errors.y).toBeGreaterThanOrEqual(diagram.y + diagram.height + 40);
  });

  it('uses measured markdown height and is idempotent (updateScene stops once settled)', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;

    // Mock scrollHeight on HTMLElement.prototype for .markdown-body so jsdom reports a tall markdown card.
    const origScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    let mdHeight = 640;
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('markdown-body')) return mdHeight;
        return 0;
      },
    });

    try {
      const el = mount(<TaskCanvas doc={doc} taskId={taskId} me={viewer} />);
      const rulesEl = mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)!;
      // 640 content + 32 chrome + TITLE_ROW (26) = 698.
      expect(rulesEl.height).toBe(640 + 32 + TITLE_ROW);

      const callsAfterSettle = mockExcalidraw.elementUpdateCalls;
      expect(callsAfterSettle).toBeGreaterThanOrEqual(1);

      // Trigger a benign doc update (unrelated markSeen) while markdown height changes by <= 1 px -> no extra element updateScene.
      mdHeight = 641;
      act(() => {
        v2.markSeen(doc, 'Dewi', taskId);
      });
      expect(mockExcalidraw.elementUpdateCalls).toBe(callsAfterSettle);

      // When a new version arrives with a meaningfully different height, it updates once and stops again.
      mdHeight = 920;
      act(() => {
        v2.addVersion(doc, {
          component: v2.DEMO_IDS.validationRules,
          text: '# Rules\n\nMuch longer spec.',
          by: 'Dewi',
          byAgent: true,
        });
      });
      const updatedEl = mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)!;
      expect(updatedEl.height).toBe(920 + 32 + TITLE_ROW);
      const callsAfterGrow = mockExcalidraw.elementUpdateCalls;
      expect(callsAfterGrow).toBe(callsAfterSettle + 1);

      // Re-rendering without height change does not call updateScene again.
      act(() => {
        v2.markSeen(doc, 'Dewi', 'other');
      });
      expect(mockExcalidraw.elementUpdateCalls).toBe(callsAfterGrow);
      expect(el.querySelector(`[data-component-id="${v2.DEMO_IDS.validationRules}"]`)).not.toBeNull();
    } finally {
      if (origScrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', origScrollHeight);
      else delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    }
  });

  it('resizes via the corner handle, writes setComponentBox, clamps min size, avoids pan/pin, and double-click resets to auto height', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    const clicks: string[] = [];
    const el = mount(
      <TaskCanvas
        doc={doc}
        taskId={taskId}
        me={viewer}
        onComponentClick={({ component }) => clicks.push(component.id)}
      />,
    );

    mockExcalidraw.appState.zoom = { value: 1 };
    const beforeScrollX = mockExcalidraw.appState.scrollX;
    const rulesBefore = mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)!;
    const startW = Number(rulesBefore.width);
    const startH = Number(rulesBefore.height);

    const handle = el.querySelector(
      `[data-testid="component-resize-handle"][data-component-id="${v2.DEMO_IDS.validationRules}"]`,
    ) as HTMLElement;
    expect(handle).not.toBeNull();

    // Drag corner handle +120px right, +80px down.
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 7, clientX: 200, clientY: 200 });
    });
    act(() => {
      dispatchPointer(window, 'pointermove', { pointerId: 7, clientX: 320, clientY: 280 });
      dispatchPointer(window, 'pointerup', { pointerId: 7, clientX: 320, clientY: 280 });
    });

    // Saved in shared componentLayout and no pan or pin click happened.
    const saved = v2.readEpic(doc).componentLayout[v2.DEMO_IDS.validationRules];
    expect(saved).toEqual({
      x: Math.round(Number(rulesBefore.x)),
      y: Math.round(Number(rulesBefore.y)),
      w: Math.round(startW + 120),
      h: Math.round(startH + 80),
    });
    expect(mockExcalidraw.appState.scrollX).toBe(beforeScrollX);
    expect(clicks).toEqual([]);

    // Fixed height enables scroll mode and shows the Fit button.
    const card = el.querySelector(`[data-component-id="${v2.DEMO_IDS.validationRules}"]`)!;
    expect(card.getAttribute('data-fixed-height')).toBe('yes');
    expect(card.querySelector('button[data-action="fit-height"]')).not.toBeNull();

    // Shrinking past minimum clamps to MIN_ELEMENT_W x MIN_ELEMENT_H.
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 8, clientX: 500, clientY: 500 });
      dispatchPointer(window, 'pointermove', { pointerId: 8, clientX: 0, clientY: 0 });
      dispatchPointer(window, 'pointerup', { pointerId: 8, clientX: 0, clientY: 0 });
    });
    expect(v2.readEpic(doc).componentLayout[v2.DEMO_IDS.validationRules]).toMatchObject({
      w: MIN_ELEMENT_W,
      h: MIN_ELEMENT_H,
    });

    // Double-clicking the resize handle returns it to auto height (omits h, keeps x, y, w).
    act(() => {
      handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    });
    const afterReset = v2.readEpic(doc).componentLayout[v2.DEMO_IDS.validationRules]!;
    expect(afterReset.w).toBe(MIN_ELEMENT_W);
    expect(afterReset.h).toBeUndefined();
    expect(card.getAttribute('data-fixed-height')).toBe('no');
  });

  it('hides resize handles for read-only viewers and agents', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;

    const readOnlyEl = mount(<TaskCanvas doc={doc} taskId={taskId} me={null} />);
    expect(readOnlyEl.querySelectorAll('[data-testid="component-resize-handle"]')).toHaveLength(0);
    cleanup?.();
    cleanup = null;
    mockExcalidraw.reset();

    const agentEl = mount(
      <TaskCanvas doc={doc} taskId={taskId} me={{ person: 'Arif', side: 'engineering', hasAgent: true, isAgent: true }} />,
    );
    expect(agentEl.querySelectorAll('[data-testid="component-resize-handle"]')).toHaveLength(0);
  });

  it('applies remote layout updates live without fighting a local resize in progress', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    const el = mount(<TaskCanvas doc={doc} taskId={taskId} me={viewer} />);

    const handle = el.querySelector(
      `[data-testid="component-resize-handle"][data-component-id="${v2.DEMO_IDS.validationRules}"]`,
    ) as HTMLElement;
    const before = mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)!;
    const startW = Number(before.width);
    const startH = Number(before.height);

    // Start local resize drag on validationRules.
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 9, clientX: 100, clientY: 100 });
      dispatchPointer(window, 'pointermove', { pointerId: 9, clientX: 200, clientY: 160 });
    });

    // While resizing validationRules, a remote peer updates both payScreen and validationRules.
    act(() => {
      v2.setComponentBox(doc, v2.DEMO_IDS.payScreen, { x: 80, y: 90, w: 500, h: 700 });
      v2.setComponentBox(doc, v2.DEMO_IDS.validationRules, { x: 0, y: 0, w: 200, h: 200 });
    });

    // Remote update applies live to payScreen, while validationRules keeps its local drag size.
    expect(mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.payScreen)).toMatchObject({
      x: 80,
      y: 90,
      width: 500,
      height: 700,
    });
    expect(mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)).toMatchObject({
      width: Math.round(startW + 100),
      height: Math.round(startH + 60),
    });

    // Releasing commits the local resize.
    act(() => {
      dispatchPointer(window, 'pointerup', { pointerId: 9, clientX: 200, clientY: 160 });
    });
    expect(v2.readEpic(doc).componentLayout[v2.DEMO_IDS.validationRules]).toMatchObject({
      w: Math.round(startW + 100),
      h: Math.round(startH + 60),
    });
  });

  it('keeps a pin anchor at the same relative spot after a resize', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    const thread = v2.readEpic(doc).threads.find((t) => t.id === v2.DEMO_IDS.thread1)!;
    expect(thread.component).toBe(v2.DEMO_IDS.payScreen);
    expect(thread.anchor).not.toBeNull();

    const el = mount(
      <TaskCanvas
        doc={doc}
        taskId={taskId}
        me={viewer}
        renderComponentOverlay={({ component }) => (
          <PinLayer
            doc={doc}
            taskId={taskId}
            componentId={component.id}
            selectedThreadId={null}
            draftPin={null}
            onSelect={() => {}}
          />
        )}
      />,
    );

    const pin = () => el.querySelector(`[data-testid="thread-pin"][data-thread-id="${thread.id}"]`) as HTMLElement;
    const expectedLeft = `${thread.anchor!.x * 100}%`;
    const expectedTop = `${thread.anchor!.y * 100}%`;
    expect(pin().style.left).toBe(expectedLeft);
    expect(pin().style.top).toBe(expectedTop);

    // Resize Pay screen via its handle.
    const handle = el.querySelector(
      `[data-testid="component-resize-handle"][data-component-id="${v2.DEMO_IDS.payScreen}"]`,
    ) as HTMLElement;
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 12, clientX: 300, clientY: 300 });
      dispatchPointer(window, 'pointermove', { pointerId: 12, clientX: 480, clientY: 420 });
      dispatchPointer(window, 'pointerup', { pointerId: 12, clientX: 480, clientY: 420 });
    });

    // The saved box grew, and the pin stays at the exact same relative anchor coordinates.
    expect(v2.readEpic(doc).componentLayout[v2.DEMO_IDS.payScreen]).toBeDefined();
    expect(pin().style.left).toBe(expectedLeft);
    expect(pin().style.top).toBe(expectedTop);
  });

  it('restores planned elements and refits if Excalidraw initialData resets them before user interaction', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    const origScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('markdown-body')) return 600;
        return 0;
      },
    });

    try {
      mockExcalidraw.appState.width = 1440;
      mockExcalidraw.appState.height = 848;
      mount(<TaskCanvas doc={doc} taskId={taskId} me={viewer} chrome={BOARD_CHROME} />);

      const fittedZoom = mockExcalidraw.appState.zoom.value;
      expect(fittedZoom).toBeLessThan(1);
      expect(fittedZoom).toBeGreaterThanOrEqual(0.4);
      const expectedRulesH = 600 + 32 + TITLE_ROW;
      expect(mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)?.height).toBe(expectedRulesH);

      // Simulate Excalidraw's async initialData resolving after mount and resetting both
      // element heights (back to defaults) and viewport (back to 0, 0, 100%).
      const resetElements = mockExcalidraw.elements.map((e) =>
        e.id === v2.DEMO_IDS.validationRules ? { ...e, height: 242 } : e,
      );
      mockExcalidraw.elements = resetElements;
      mockExcalidraw.appState.scrollX = 0;
      mockExcalidraw.appState.scrollY = 0;
      mockExcalidraw.appState.zoom = { value: 1 };

      act(() => {
        mockExcalidraw.onChange?.(resetElements, mockExcalidraw.appState as unknown as Record<string, unknown>);
      });

      // TaskCanvas restores the measured height and re-applies the chrome-aware fit.
      expect(mockExcalidraw.elements.find((e) => e.id === v2.DEMO_IDS.validationRules)?.height).toBe(expectedRulesH);
      expect(mockExcalidraw.appState.zoom.value).toBeCloseTo(fittedZoom, 3);
    } finally {
      if (origScrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', origScrollHeight);
      else delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    }
  });

  it('uses wider default widths for long markdown and tables, wraps tables in scrollable containers, and keeps tall boards at readable zoom', () => {
    expect(defaultMarkdownWidth('# Short\n\n- A\n- B')).toBe(300 + PIN_ROOM);
    expect(defaultMarkdownWidth(`# Spec\n\n${'word '.repeat(120)}`)).toBe(MARKDOWN_LONG_CONTENT_W + PIN_ROOM);
    expect(defaultMarkdownWidth('| A | B |\n| --- | --- |\n| 1 | 2 |')).toBe(MARKDOWN_TABLE_CONTENT_W + PIN_ROOM);

    // Tall board (754x2900) in a 1600x1000 chrome space fits width and keeps zoom at READABLE_TASK_FIT_ZOOM (75%), not 40%.
    const tallBounds = { minX: 40, minY: 40, maxX: 794, maxY: 2940 };
    const space = { width: 1600 - 372 - 372, height: 948, top: 84, pad: 24, bottom: 64 };
    const fit = fitTaskChrome(tallBounds, space);
    expect(fit.zoom).toBeCloseTo(READABLE_TASK_FIT_ZOOM, 3);
    // Top aligns right under the order strip (y = space.top).
    expect((tallBounds.minY + fit.scrollY) * fit.zoom).toBeCloseTo(space.top, 1);

    // Markdown table renders inside .md-table-wrap and resize handle scales up at 40% zoom.
    const doc = v2.createEpicDoc({ title: 'T', problem: 'p', goal: 'g', limits: 'l', customerVoice: null });
    const taskId = v2.addTask(doc, { title: 'Spec', goal: 'g', by: 'Dewi', at: 1 });
    const mdId = v2.addComponent(doc, {
      task: taskId,
      type: 'markdown',
      title: 'Matrix',
      file: 'matrix.md',
      text: '# Matrix\n\n| Col1 | Col2 | Col3 |\n| --- | --- | --- |\n| a | b | c |\n',
      by: 'Dewi',
      byAgent: true,
      at: 2,
    });
    const el = mount(<TaskCanvas doc={doc} taskId={taskId} me={viewer} />);
    expect(el.querySelector(`[data-component-id="${mdId}"] .md-table-wrap table`)).not.toBeNull();

    // Zoom out to 40% and verify the resize handle grows in scene px to stay >= 20 screen px.
    const outBtn = el.querySelector<HTMLButtonElement>('[data-testid="task-zoom-out"]')!;
    for (let i = 0; i < 12; i++) act(() => outBtn.click());
    const handle = el.querySelector<HTMLElement>(`[data-testid="component-resize-handle"][data-component-id="${mdId}"]`)!;
    expect(Number.parseInt(handle.style.width, 10)).toBeGreaterThanOrEqual(48);
    expect(Number.parseInt(handle.style.height, 10)).toBeGreaterThanOrEqual(48);
  });
});
