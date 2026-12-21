// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlanPage } from './PlanPage';
import { edgePath, parseScope } from './planModel';
import { createTestBoard, type TestBoard } from './v5TestDouble';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const boardBox = vi.hoisted(() => ({ current: null as unknown as TestBoard }));

vi.mock('@agent-board/model', async () => {
  const actual = await vi.importActual<typeof import('@agent-board/model')>('@agent-board/model');
  const { createV5Stubs } = await import('./v5TestDouble');
  const stubs = createV5Stubs(() => boardBox.current);
  return {
    ...actual,
    v2: {
      ...actual.v2,
      ...stubs,
    },
  };
});

const ALLOWED_STATUS_WORDS = new Set([
  'Draft',
  'Confirmed',
  'Changed',
  'Agreed',
  'Blocks',
  'Assumed',
  'Answered',
  'Checked',
  'Not checked',
  'Up to date',
  'Out of date',
]);

let cleanupFn: (() => void) | null = null;
afterEach(() => {
  cleanupFn?.();
  cleanupFn = null;
});

function snap(): v2.WithV5 {
  return { ...boardBox.current.state };
}

function mount(node: React.ReactNode) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root: Root = createRoot(el);
  act(() => root.render(node));
  cleanupFn = () => {
    act(() => root.unmount());
    el.remove();
  };
  return {
    el,
    rerender: (next: React.ReactNode) => act(() => root.render(next)),
  };
}

function byTestId(root: ParentNode, id: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`Missing data-testid="${id}"`);
  return found;
}

function click(el: Element) {
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function setFieldValue(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string,
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter?.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('planModel helpers', () => {
  it('parses In scope and Out of scope lists cleanly', () => {
    const parsed = parseScope(
      'In scope: For you badge; direct links. Out of scope: email digests; mobile push.',
    );
    expect(parsed.inList).toEqual(['For you badge', 'direct links']);
    expect(parsed.outList).toEqual(['email digests', 'mobile push']);
  });

  it('computes SVG Bezier edge paths for horizontal and vertical links', () => {
    const right = edgePath([380, 420], [760, 420], 160, 160);
    expect(right.startsWith('M670 500 C')).toBe(true);
    const down = edgePath([760, 420], [760, 800], 160, 160);
    expect(down.startsWith('M905 580 C')).toBe(true);
  });
});

describe('PlanPage', () => {
  it('shows the empty state when no Brief exists yet', () => {
    boardBox.current = createTestBoard({ briefVersion: 0 });
    const onOpenWorkshop = vi.fn();
    const { el } = mount(
      <PlanPage
        doc={boardBox.current.doc}
        state={boardBox.current.state}
        actor="Ines"
        onOpenWorkshop={onOpenWorkshop}
      />,
    );

    expect(byTestId(el, 'plan-empty').textContent).toContain('Generate a Brief in Workshop');
    click(el.querySelector('button')!);
    expect(onOpenWorkshop).toHaveBeenCalledTimes(1);
  });

  it('renders all 7 PLAN_PARTS, citations, special bodies, and only the 13 status words', () => {
    boardBox.current = createTestBoard({
      briefVersion: 2,
      confirmAll: true,
      withBlocker: true,
      withAssumed: true,
      withAnswered: true,
    });
    const onOpenSection = vi.fn();
    const { el } = mount(
      <PlanPage
        doc={boardBox.current.doc}
        state={boardBox.current.state}
        actor="Ines"
        onOpenSection={onOpenSection}
      />,
    );

    expect(byTestId(el, 'plan-brief-label').textContent).toContain('Brief v2');
    expect(byTestId(el, 'plan-overall-status').textContent).toBe('Draft');

    for (const part of v2.PLAN_PARTS) {
      const card = byTestId(el, `plan-node-${part.id}`);
      expect(card.textContent).toContain(part.title);
      for (const sid of part.cites) {
        expect(byTestId(el, `cite-${part.id}-${sid}`)).toBeTruthy();
      }
    }

    // Scope card parses In / Out lists
    const scopeCard = byTestId(el, 'plan-node-scope');
    expect(scopeCard.textContent).toContain('For you badge');
    expect(scopeCard.textContent).toContain('email digests');

    // Commitment card lists responsible people
    const commitCard = byTestId(el, 'plan-node-commitment');
    expect(commitCard.textContent).toContain('Ines');
    expect(commitCard.textContent).toContain('Theo');
    expect(commitCard.textContent).toContain('Lena');

    // Uncertainty card lists Blocks and Assumed items
    const uncCard = byTestId(el, 'plan-node-uncertainty');
    expect(uncCard.textContent).toContain('Blocks (1)');
    expect(uncCard.textContent).toContain('Assumed (1)');
    expect(uncCard.textContent).toContain('Board stays under 2MB');

    // Clicking a citation navigates to Brief section
    click(byTestId(el, 'cite-intention-s2'));
    expect(onOpenSection).toHaveBeenCalledWith('s2');

    // Every rendered status chip is strictly one of the 13 allowed words
    const chips = [...el.querySelectorAll('.v5-plan-chip')].map((c) => c.textContent?.trim() || '');
    expect(chips.length).toBeGreaterThan(7);
    for (const word of chips) {
      expect(ALLOWED_STATUS_WORDS.has(word)).toBe(true);
    }
  });

  it('renders Brief markdown in the details panel; the canvas card keeps plain text', () => {
    boardBox.current = createTestBoard({
      briefVersion: 1,
      confirmAll: true,
      texts: { s5: 'Compute rows **on read**:\n\n- from `live` state\n- no new storage\n\n<img src=x onerror="alert(1)">' },
    });
    const { el } = mount(<PlanPage doc={boardBox.current.doc} state={boardBox.current.state} actor="Ines" />);

    click(byTestId(el, 'open-node-approach'));
    const cited = byTestId(el, 'cited-section-s5');
    expect(cited.querySelector('strong')?.textContent).toBe('on read');
    expect([...cited.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['from live state', 'no new storage']);
    expect(cited.querySelector('code')?.textContent).toBe('live');
    expect(cited.textContent).not.toContain('**');
    // Sanitized: no inline handlers survive.
    expect(cited.querySelector('[onerror]')).toBeNull();

    // The details body for the dimension itself renders markdown too.
    const inspector = byTestId(el, 'plan-inspector');
    expect(inspector.querySelector('.v5-plan-md strong')).not.toBeNull();
  });

  it('inspects a dimension to show live cited section text and resolves a blocker to allow agreement', () => {
    boardBox.current = createTestBoard({
      briefVersion: 1,
      confirmAll: true,
      withBlocker: true,
    });

    const { el, rerender } = mount(
      <PlanPage doc={boardBox.current.doc} state={boardBox.current.state} actor="Ines" />,
    );

    // Blocker Q1 on §4 holds Context and Uncertainty; the header offers the other 5
    const agreeBtn = byTestId(el, 'agree-plan-button') as HTMLButtonElement;
    expect(agreeBtn.disabled).toBe(false);
    expect(agreeBtn.textContent).toBe('Agree 5 of 7 as Product');
    expect(byTestId(el, 'plan-agree-held').textContent).toBe('2 held by Q1');

    // Inspect Context dimension -> sees live §1 and §4 text
    click(byTestId(el, 'open-node-context'));
    const inspector = byTestId(el, 'plan-inspector');
    expect(inspector.textContent).toContain('Context');
    expect(byTestId(el, 'cited-section-s1').textContent).toContain(
      'Everyone who opens the Epic sees all the work waiting for them.',
    );
    expect(byTestId(el, 'cited-section-s4').textContent).toContain(
      'The header badge opens the For you list',
    );

    // Inspect blocker item th-u12 and test assumption validation (missing owner refused)
    click(byTestId(el, 'open-node-th-u12'));
    setFieldValue(byTestId(el, 'assume-input-th-u12') as HTMLTextAreaElement, 'Count rows');
    click(byTestId(el, 'submit-assume-th-u12'));
    expect(byTestId(el, 'item-form-error').textContent).toContain('named owner');

    // Now answer the blocker with rejected options
    setFieldValue(byTestId(el, 'answer-input-th-u12') as HTMLTextAreaElement, 'Each action once');
    setFieldValue(
      byTestId(el, 'rejected-input-th-u12') as HTMLTextAreaElement,
      'Each row once\nBlocking actions only',
    );
    click(byTestId(el, 'submit-answer-th-u12'));

    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Ines" />);

    // Blocker is now Answered and Agree as Product is enabled
    expect(byTestId(el, 'plan-node-th-u12').getAttribute('data-status')).toBe('Answered');
    const agreeProduct = byTestId(el, 'agree-plan-button') as HTMLButtonElement;
    expect(agreeProduct.disabled).toBe(false);
    click(agreeProduct);

    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Ines" />);
    expect(byTestId(el, 'plan-overall-status').textContent).toBe('Draft');
    expect(byTestId(el, 'plan-waiting-other').textContent).toContain('waiting on Engineering');

    // QA (Lena) cannot agree
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Lena" />);
    expect(byTestId(el, 'plan-agree-role-note').textContent).toContain(
      'Product and Engineering agree the Plan',
    );

    // Engineering (Theo) agrees -> whole Plan and all 7 parts become Agreed
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Theo" />);
    click(byTestId(el, 'agree-plan-button'));

    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Theo" />);
    expect(byTestId(el, 'plan-overall-status').textContent).toBe('Agreed');
    for (const part of v2.PLAN_PARTS) {
      expect(byTestId(el, `plan-node-${part.id}`).getAttribute('data-status')).toBe('Agreed');
    }
  });

  it('header agrees the ready dimensions while a blocker holds the rest, then the rest once answered', () => {
    boardBox.current = createTestBoard({ briefVersion: 1, confirmAll: true, withBlocker: true });
    const { el, rerender } = mount(
      <PlanPage doc={boardBox.current.doc} state={boardBox.current.state} actor="Ines" />,
    );

    const partial = byTestId(el, 'agree-plan-button') as HTMLButtonElement;
    expect(partial.textContent).toBe('Agree 5 of 7 as Product');
    click(partial);
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Ines" />);

    const signed = v2.PLAN_PARTS.filter(
      (p) => v2.partStatus(boardBox.current.state, p.id).product !== null,
    ).map((p) => p.id);
    expect(signed).toEqual(['intention', 'outcome', 'scope', 'approach', 'commitment']);

    // Only held dimensions remain: disabled, with the reason as title and visible text
    const held = byTestId(el, 'agree-plan-button') as HTMLButtonElement;
    expect(held.disabled).toBe(true);
    expect(held.textContent).toBe('Agree as Product');
    expect(held.title).toBe('Resolve Q1 first.');
    expect(byTestId(el, 'plan-agree-reason').textContent).toBe('Resolve Q1 first.');

    // Answer Q1 -> the remaining 2 are all ready: plain "Agree as Product"
    v2.answerQuestion(boardBox.current.doc, { thread: 'th-u12', answer: 'Each action once', rejected: [], by: 'Ines' });
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Ines" />);
    const rest = byTestId(el, 'agree-plan-button') as HTMLButtonElement;
    expect(rest.disabled).toBe(false);
    expect(rest.textContent).toBe('Agree as Product');
    expect(el.querySelector('[data-testid="plan-agree-held"]')).toBeNull();
    click(rest);
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Ines" />);
    expect(byTestId(el, 'plan-waiting-other').textContent).toContain('waiting on Engineering');
  });

  it('header names unconfirmed cited sections that hold dimensions, and disables with a reason when none are ready', () => {
    boardBox.current = createTestBoard({ briefVersion: 1, confirmAll: true });
    // Drop the §7 confirm: Outcome (cites §3, §7) is held
    const v5 = boardBox.current.state.v5!;
    v5.confirms = v5.confirms.filter((c) => c.section !== 's7');
    const { el, rerender } = mount(
      <PlanPage doc={boardBox.current.doc} state={snap()} actor="Theo" />,
    );
    expect(byTestId(el, 'agree-plan-button').textContent).toBe('Agree 6 of 7 as Engineering');
    expect(byTestId(el, 'plan-agree-held').textContent).toBe('1 held by §7');

    // No section confirmed: nothing is ready
    v5.confirms = [];
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Theo" />);
    const none = byTestId(el, 'agree-plan-button') as HTMLButtonElement;
    expect(none.disabled).toBe(true);
    expect(none.title).not.toBe('');
    expect(byTestId(el, 'plan-agree-reason').textContent).toBe(none.title);
  });

  it('reopens only the citing dimension on a meaning change and supports per-part re-agreement', () => {
    boardBox.current = createTestBoard({ briefVersion: 1, confirmAll: true });
    // Agree whole plan as both sides
    v2.agreePlan(boardBox.current.doc, { side: 'product', person: 'Ines' });
    v2.agreePlan(boardBox.current.doc, { side: 'engineering', person: 'Theo' });

    // Meaning edit to §4 + re-confirm §4 -> only Context becomes Changed
    boardBox.current.state.v5!.brief.version = 2;
    boardBox.current.state.v5!.brief.sections.s4.text = 'Updated §4 flow with grouped rows.';
    boardBox.current.state.v5!.brief.sections.s4.meaningVersion = 2;
    boardBox.current.state.v5!.confirms.push({
      section: 's4',
      person: 'Ines',
      role: 'product',
      at: 2000,
      briefVersion: 2,
      hash: (() => {
        let h = 2166136261;
        const s = boardBox.current.state.v5!.brief.sections.s4.text;
        for (let i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(16);
      })(),
    });

    const { el, rerender } = mount(
      <PlanPage doc={boardBox.current.doc} state={boardBox.current.state} actor="Ines" />,
    );

    expect(byTestId(el, 'plan-overall-status').textContent).toBe('Changed');
    expect(byTestId(el, 'plan-node-context').getAttribute('data-status')).toBe('Changed');
    expect(byTestId(el, 'plan-node-intention').getAttribute('data-status')).toBe('Agreed');

    // Per-dimension agree button appears on Context card
    click(byTestId(el, 'agree-part-context'));
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Theo" />);
    click(byTestId(el, 'agree-part-context'));
    rerender(<PlanPage doc={boardBox.current.doc} state={snap()} actor="Theo" />);

    expect(byTestId(el, 'plan-node-context').getAttribute('data-status')).toBe('Agreed');
    expect(byTestId(el, 'plan-overall-status').textContent).toBe('Agreed');
  });
});
