// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { BriefPanel } from './epic/BriefPanel';
import { BriefText, parseBriefText } from './epic/BriefText';
import { DashboardPanel, deliveryStats } from './epic/DashboardPanel';
import { TaskCard } from './epic/TaskCard';
import { SummaryPanel } from './task/SummaryPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ARIF: v2.Actor = { person: 'Arif', side: 'engineering', hasAgent: true };

const DELIVERY = [
  'Status: In Review',
  'Milestone: M2 · Notify Suppliers · due 2026-12-18',
  'Linear: [SPL-2688](https://linear.app/x/issue/SPL-2688)',
  'PR: [#3171](https://github.com/o/r/pull/3171) open · approved',
  'PR: [#3170](https://github.com/o/r/pull/3170) merged',
  'Staging: live',
  'Production: not yet',
  'Next: Merge #3171 after #3170 is applied',
  'Owner: Arif',
].join('\n');

let cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups) c();
  cleanups = [];
});

function mount(node: ReactNode): HTMLElement {
  const el = document.createElement('div');
  el.className = 'v2-root';
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(node));
  cleanups.push(() => {
    act(() => root.unmount());
    el.remove();
  });
  return el;
}

/** The demo epic with a delivery section on task `taskId` (and its summary kept otherwise). */
function withDelivery(doc: Y.Doc, taskId: string, delivery: string): void {
  const s = v2.readEpic(doc).summaries[taskId];
  v2.setSummary(doc, {
    task: taskId,
    short: s?.short ?? '',
    goal: s?.goal ?? 'Goal',
    decided: [...(s?.decided ?? [])],
    open: [...(s?.open ?? [])],
    doneWhen: [...(s?.doneWhen ?? [])],
    size: s?.size ?? null,
    delivery,
    by: 'Arif',
  });
}

describe('delivery on the epic map card', () => {
  it('shows the status pill, tone edge, milestone tag, Linear and PR chips, and env dots', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    withDelivery(doc, taskId, DELIVERY);
    const state = v2.readEpic(doc);
    const onOpen = vi.fn();
    const onPointerDown = vi.fn();
    const el = mount(<TaskCard state={state} task={state.tasks.find((t) => t.id === taskId)!} onOpen={onOpen} onPointerDown={onPointerDown} />);

    const card = el.querySelector(`[data-testid="task-card-${taskId}"]`)!;
    expect(card.classList.contains('has-delivery')).toBe(true);
    expect(card.classList.contains('tone-review')).toBe(true);
    expect(card.getAttribute('data-delivery-tone')).toBe('review');
    expect(el.querySelector('[data-testid="delivery-status"]')!.textContent).toBe('In Review');
    const ms = el.querySelector('[data-testid="delivery-milestone"]')!;
    expect(ms.textContent).toBe('M2');
    expect(ms.getAttribute('title')).toBe('M2 · Notify Suppliers · due 2026-12-18');

    const linear = el.querySelector<HTMLAnchorElement>('[data-testid="delivery-linear"]')!;
    expect(linear.textContent).toBe('SPL-2688');
    expect(linear.target).toBe('_blank');
    const prs = [...el.querySelectorAll<HTMLAnchorElement>('[data-testid="delivery-pr"]')];
    expect(prs.map((a) => a.textContent)).toEqual(['●#3171 open · approved', '✓#3170 merged']);
    expect(prs[0]!.href).toBe('https://github.com/o/r/pull/3171');

    const s = el.querySelector('[data-testid="delivery-env-s"]')!;
    const p = el.querySelector('[data-testid="delivery-env-p"]')!;
    expect(s.getAttribute('data-tone')).toBe('live');
    expect(s.getAttribute('title')).toBe('Staging: live');
    expect(p.getAttribute('data-tone')).toBe('none');
    expect(p.getAttribute('title')).toBe('Production: not yet');

    // A chip click neither opens the task nor starts a card drag (jsdom has no PointerEvent; React listens by event name).
    act(() => {
      prs[0]!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      prs[0]!.addEventListener('click', (e) => e.preventDefault(), { once: true });
      prs[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(onOpen).not.toHaveBeenCalled();
    expect(onPointerDown).not.toHaveBeenCalled();
  });

  it('shows no delivery UI for a task without a Delivery section', () => {
    const doc = v2.demoEpic();
    const state = v2.readEpic(doc);
    const task = state.tasks[0]!;
    const el = mount(<TaskCard state={state} task={task} onOpen={() => {}} />);
    expect(el.querySelector('.has-delivery')).toBeNull();
    expect(el.querySelector('[data-testid="delivery-status"]')).toBeNull();
    expect(el.querySelector('[data-testid="delivery-refs"]')).toBeNull();
  });
});

describe('delivery on the task summary panel', () => {
  it('renders the Delivery block first, with PRs, environments, next and extra rows', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    withDelivery(doc, taskId, DELIVERY);
    const el = mount(<SummaryPanel doc={doc} taskId={taskId} me={ARIF} />);

    const block = el.querySelector('[data-testid="summary-delivery"]')!;
    expect(block).not.toBeNull();
    expect(el.querySelector('.v2-summary-scroll')!.firstElementChild).toBe(block);
    expect(block.querySelector('[data-testid="delivery-status"]')!.textContent).toBe('In Review');
    expect(block.querySelector('[data-testid="summary-delivery-milestone"]')!.textContent).toContain('Notify Suppliers');
    expect(block.querySelector('a[href="https://linear.app/x/issue/SPL-2688"]')!.textContent).toBe('SPL-2688');
    const prRows = [...block.querySelectorAll('[data-testid="summary-delivery-prs"] li')].map((li) => li.textContent);
    expect(prRows).toEqual(['#3171open · approved', '#3170merged']);
    const envRows = [...block.querySelectorAll('[data-testid="summary-delivery-envs"] tr')];
    expect(envRows).toHaveLength(2);
    expect(envRows[0]!.textContent).toContain('Staging');
    expect(envRows[0]!.textContent).toContain('live');
    expect(envRows[1]!.querySelector('[data-tone]')!.getAttribute('data-tone')).toBe('none');
    expect(block.querySelector('[data-testid="summary-delivery-next"]')!.textContent).toBe('NextMerge #3171 after #3170 is applied');
    expect(block.querySelector('[data-testid="summary-delivery-extra"]')!.textContent).toBe('OwnerArif');
  });

  it('keeps the delivery when a person edits the summary by hand', () => {
    const doc = v2.demoEpic();
    const taskId = v2.DEMO_IDS.tasks.ui;
    withDelivery(doc, taskId, DELIVERY);
    const el = mount(<SummaryPanel doc={doc} taskId={taskId} me={ARIF} />);
    act(() => el.querySelector<HTMLButtonElement>('[data-action="edit-summary"]')!.click());
    act(() => el.querySelector<HTMLFormElement>('[data-testid="summary-edit-form"]')!.requestSubmit());
    expect(v2.readEpic(doc).summaries[taskId]!.delivery).toBe(DELIVERY);
  });
});

describe('delivery on the dashboard', () => {
  it('counts tasks with delivery by tone and per milestone', () => {
    const doc = v2.demoEpic();
    const t = v2.DEMO_IDS.tasks;
    withDelivery(doc, t.ui, DELIVERY);
    withDelivery(doc, t.api, 'Status: Done\nMilestone: M1 · Basics');
    withDelivery(doc, t.receipt, 'Status: Blocked\nMilestone: M2 · Notify Suppliers · due 2026-12-18');
    withDelivery(doc, t.refund, 'Status: whatever');
    const state = v2.readEpic(doc);

    const stats = deliveryStats(state);
    expect(stats.count).toBe(4);
    expect(stats.total).toMatchObject({ done: 1, review: 1, blocked: 1, other: 1, todo: 0 });
    expect(stats.milestones.map((m) => [m.short, m.count])).toEqual([
      ['M2', 2],
      ['M1', 1],
      ['', 1],
    ]);

    const el = mount(<DashboardPanel state={state} me={null} onOpenBrief={() => {}} onGoNeed={() => {}} />);
    const section = el.querySelector('[data-testid="delivery-section"]')!;
    expect(section.querySelector('[data-testid="delivery-done-label"]')!.textContent).toBe('1 of 4 done');
    const segs = [...section.querySelectorAll('.dl-bar:not(.is-mini) .dl-bar-seg')].map((s) => s.getAttribute('data-tone'));
    expect(segs).toEqual(['done', 'review', 'blocked', 'other']);
    expect(section.querySelector('[data-testid="delivery-legend"]')!.textContent).toContain('Blocked 1');
    const m2 = section.querySelector('[data-milestone="M2"]')!;
    expect(m2.getAttribute('title')).toBe('M2 · Notify Suppliers · due 2026-12-18');
    expect(m2.textContent).toContain('0/2');
  });

  it('hides the Delivery section when no task has delivery data', () => {
    const state = v2.readEpic(v2.demoEpic());
    const el = mount(<DashboardPanel state={state} me={null} onOpenBrief={() => {}} onGoNeed={() => {}} />);
    expect(el.querySelector('[data-testid="delivery-section"]')).toBeNull();
  });
});

describe('epic brief Status and Environments', () => {
  const ENV = '| Piece | Staging | Production |\n| :-- | --- | --: |\n| Event stream | 🟢 live | 🟡 partial |\n| [Notify](https://x.dev/n) | ⚪ not yet | 🔴 failed |';

  it('parses GFM pipe tables with alignment and inline links', () => {
    expect(parseBriefText(`Intro.\n${ENV}\nAfter.`)).toEqual([
      { kind: 'p', text: 'Intro.' },
      {
        kind: 'table',
        head: ['Piece', 'Staging', 'Production'],
        align: ['left', null, 'right'],
        rows: [
          ['Event stream', '🟢 live', '🟡 partial'],
          ['[Notify](https://x.dev/n)', '⚪ not yet', '🔴 failed'],
        ],
      },
      { kind: 'p', text: 'After.' },
    ]);
    const el = mount(<BriefText text={ENV} />);
    expect([...el.querySelectorAll('th')].map((th) => th.textContent)).toEqual(['Piece', 'Staging', 'Production']);
    expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
    const link = el.querySelector<HTMLAnchorElement>('td a')!;
    expect(link.textContent).toBe('Notify');
    expect(link.target).toBe('_blank');
  });

  it('does not link unsafe urls', () => {
    const el = mount(<BriefText text="See [this](javascript:alert(1))." />);
    expect(el.querySelector('a')).toBeNull();
    expect(el.textContent).toContain('this');
  });

  it('shows Status at the top of the brief and Environments as a table', () => {
    const doc = v2.demoEpic();
    doc.transact(() => {
      v2.epicMap(doc).set('status', 'On track for **M2**.');
      v2.epicMap(doc).set('environments', ENV);
    });
    const state = v2.readEpic(doc);
    const el = mount(<BriefPanel doc={doc} state={state} actor={ARIF} onClose={() => {}} />);
    const fields = [...el.querySelectorAll('.ep-drawer-field h3')].map((h) => h.textContent);
    expect(fields[0]).toBe('Status');
    expect(fields).toContain('Environments');
    expect(el.querySelector('[data-testid="brief-status"] b')!.textContent).toBe('M2');
    expect(el.querySelectorAll('[data-testid="brief-environments"] table tbody tr')).toHaveLength(2);
  });
});
