// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { v2 as V2Types } from '@agent-board/model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// ---- Stateful mock harness for v5.ts (until Lane A implements the stubs) ----

const mockCalls = {
  adoptDraftAsBrief: vi.fn(),
  proposeFromDraft: vi.fn(),
  acceptProposal: vi.fn(),
  dismissProposal: vi.fn(),
  editSection: vi.fn(),
  confirmSection: vi.fn(),
  checkSource: vi.fn(),
  uncheckSource: vi.fn(),
  assumeQuestion: vi.fn(),
  raiseQuestion: vi.fn(),
  answerQuestion: vi.fn(),
};

interface MockFixture {
  v5: V2Types.V5State;
  roles: Record<string, V2Types.Role>;
  statuses: Partial<Record<V2Types.SectionId, V2Types.SectionStatus | null>>;
  items: ReturnType<typeof V2Types.briefItems>;
  sources: ReturnType<typeof V2Types.sources>;
}

let activeFixture: MockFixture;

vi.mock('@agent-board/model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@agent-board/model')>();
  return {
    ...actual,
    v2: {
      ...actual.v2,
      v5State: () => activeFixture.v5,
      roleOf: (_state: V2Types.WithV5, person: string) => activeFixture.roles[person] ?? null,
      sideOf: (_state: V2Types.WithV5, person: string) => activeFixture.roles[person] ?? null,
      sectionStatus: (_state: V2Types.WithV5, section: V2Types.SectionId) => {
        if (section === 's10' || section === 's11') return null;
        return activeFixture.statuses[section] ?? 'Draft';
      },
      briefItems: () => activeFixture.items,
      sources: () => activeFixture.sources,
      adoptDraftAsBrief: (doc: Y.Doc, o: { draft: string; by: string; at?: number }) => {
        mockCalls.adoptDraftAsBrief(doc, o);
        return true;
      },
      proposeFromDraft: (doc: Y.Doc, o: { draft: string; at?: number }) => {
        return mockCalls.proposeFromDraft(doc, o) ?? [];
      },
      acceptProposal: (doc: Y.Doc, o: { proposal: string; by: string; at?: number }) => {
        mockCalls.acceptProposal(doc, o);
        return true;
      },
      dismissProposal: (doc: Y.Doc, o: { proposal: string; by: string; at?: number }) => {
        mockCalls.dismissProposal(doc, o);
        return true;
      },
      editSection: (
        doc: Y.Doc,
        o: { section: V2Types.SectionId; text: string; wordingOnly: boolean; by: string; at?: number },
      ) => {
        mockCalls.editSection(doc, o);
        return true;
      },
      confirmSection: (
        doc: Y.Doc,
        o: { section: V2Types.SectionId; person: string; role: V2Types.PersonSide; at?: number },
      ) => {
        mockCalls.confirmSection(doc, o);
        return true;
      },
      checkSource: (doc: Y.Doc, o: { attachment: string; person: string; at?: number }) => {
        mockCalls.checkSource(doc, o);
        return true;
      },
      uncheckSource: (doc: Y.Doc, o: { attachment: string; person: string; at?: number }) => {
        mockCalls.uncheckSource(doc, o);
        return true;
      },
      assumeQuestion: (
        doc: Y.Doc,
        o: { thread: string; text: string; owner: string; by: string; at?: number },
      ) => {
        mockCalls.assumeQuestion(doc, o);
        return true;
      },
      raiseQuestion: (
        doc: Y.Doc,
        o: { section: V2Types.SectionId | null; text: string; by: string; at?: number },
      ) => {
        mockCalls.raiseQuestion(doc, o);
        return 'thr_new';
      },
      answerQuestion: (
        doc: Y.Doc,
        o: { thread: string; answer: string; rejected: string[]; by: string; at?: number },
      ) => {
        mockCalls.answerQuestion(doc, o);
        return true;
      },
    },
  };
});

import { v2 } from '@agent-board/model';
import { BriefPage, diffParagraphs } from './index';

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

function makeSections(overrides: Partial<Record<V2Types.SectionId, string>> = {}): Record<V2Types.SectionId, V2Types.BriefSection> {
  const out = {} as Record<V2Types.SectionId, V2Types.BriefSection>;
  for (const s of v2.BRIEF_SECTIONS) {
    out[s.id] = {
      id: s.id,
      text: overrides[s.id] ?? `Content for ${s.title}.`,
      meaningVersion: 1,
      editedBy: 'Ines',
      editedAt: 1_700_000_000_000,
    };
  }
  return out;
}

function makeState(overrides: Partial<V2Types.WithV5> = {}): V2Types.WithV5 {
  return {
    meta: { schema: 2, id: 'epic_1' },
    epic: {
      id: 'epic_1',
      title: 'Planning pipeline',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    },
    tasks: [],
    links: [],
    components: [],
    versions: {},
    threads: [],
    messages: [],
    summaries: {},
    approvals: [],
    leases: {},
    seen: {},
    layout: {},
    taskSizes: {},
    componentLayout: {},
    attachments: [],
    history: [],
    people: [
      { name: 'Ines', side: 'product', agent: true },
      { name: 'Theo', side: 'engineering', agent: true },
      { name: 'Lena', side: 'product', agent: false },
    ],
    ...overrides,
  };
}

function makeFixture(overrides: Partial<MockFixture> = {}): MockFixture {
  return {
    v5: {
      brief: {
        version: 1,
        sections: makeSections({
          s1: 'Everyone who opens the Epic sees every item waiting for them.',
          s4: 'The landing preview shows three items, while the badge shows the full total.',
        }),
        fromDraft: 'att_draft1',
      },
      proposals: [],
      confirms: [],
      checks: [],
      assumptions: [],
      agreements: [],
      storyRequests: [],
    },
    roles: {
      Ines: 'product',
      Theo: 'engineering',
      Lena: 'qa',
    },
    statuses: {
      s1: 'Confirmed',
      s2: 'Draft',
      s3: 'Draft',
      s4: 'Changed',
      s5: 'Draft',
      s6: 'Draft',
      s7: 'Draft',
      s8: 'Draft',
      s9: 'Draft',
    },
    items: [],
    sources: [],
    ...overrides,
  };
}

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('diffParagraphs', () => {
  it('computes inline word diff for small sentence edits', () => {
    const blocks = diffParagraphs(
      'The badge shows the full total in the agreed unit.',
      'The badge shows the exact total in the agreed unit.',
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.kind).toBe('chg');
    if (blocks[0]!.kind === 'chg') {
      expect(blocks[0]!.parts.some((p) => p.op === '-' && p.text.includes('full'))).toBe(true);
      expect(blocks[0]!.parts.some((p) => p.op === '+' && p.text.includes('exact'))).toBe(true);
    }
  });

  it('splits large rewrites into del and add blocks', () => {
    const blocks = diffParagraphs('Old completely different text.', 'Brand new replacement sentence here.');
    expect(blocks.map((b) => b.kind)).toEqual(['del', 'add']);
  });
});

describe('BriefPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let doc: Y.Doc;

  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    doc = new Y.Doc();
    activeFixture = makeFixture();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows empty state when Brief version is 0 and no agent drafts exist', () => {
    activeFixture.v5.brief.version = 0;
    const onOpenWorkshop = vi.fn();
    act(() =>
      root.render(
        <BriefPage doc={doc} state={makeState()} actor="Ines" onOpenWorkshop={onOpenWorkshop} />,
      ),
    );
    expect(container.querySelector('[data-testid="brief-empty"]')).not.toBeNull();
    const btn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Open Workshop'),
    );
    expect(btn).toBeDefined();
    act(() => btn!.click());
    expect(onOpenWorkshop).toHaveBeenCalledTimes(1);
  });

  it('adopts the first agent draft when Brief version is 0 and workshop-brief-v1.md exists', () => {
    activeFixture.v5.brief.version = 0;
    const draft: V2Types.Attachment = {
      id: 'att_draft1',
      target: 'epic',
      name: 'workshop-brief-v1.md',
      mime: 'text/markdown',
      size: 42,
      encoding: 'utf8',
      content: '# Planning pipeline\n## 1. Summary\nFirst draft body.',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 1_700_000_000_000,
    };
    act(() =>
      root.render(
        <BriefPage doc={doc} state={makeState({ attachments: [draft] })} actor="Ines" />,
      ),
    );
    expect(container.querySelector('[data-testid="brief-adopt-draft"]')).not.toBeNull();
    expect(container.textContent).toContain('workshop-brief-v1.md');
    // The draft preview renders as markdown, not raw text.
    const preview = container.querySelector('[data-testid="brief-draft-preview"]')!;
    expect(preview.querySelector('h1')?.textContent).toBe('Planning pipeline');
    expect(preview.querySelector('h2')?.textContent).toBe('1. Summary');
    expect(container.querySelector('pre.bf-draft-preview')).toBeNull();
    const adoptBtn = container.querySelector<HTMLButtonElement>('[data-testid="adopt-draft-btn"]');
    act(() => adoptBtn!.click());
    expect(mockCalls.adoptDraftAsBrief).toHaveBeenCalledWith(doc, {
      draft: 'att_draft1',
      by: 'Ines',
    });
  });

  it('renders section text as markdown in the card and the details panel', () => {
    activeFixture.v5.brief.sections.s2!.text =
      'Theo **misses** reviews.\n\n- first row\n- second row\n\n```mermaid\nflowchart LR\n  A --> B\n```\n';
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Ines" initialSection="s2" />));
    const body = container.querySelector('[data-testid="brief-section-s2"] .bf-body')!;
    expect(body.querySelector('strong')?.textContent).toBe('misses');
    expect([...body.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['first row', 'second row']);
    expect(body.querySelector('.mermaid-block')).not.toBeNull();
    expect(body.textContent).not.toContain('**');
    const side = container.querySelector('[data-testid="brief-side-text"]')!;
    expect(side.querySelector('strong')?.textContent).toBe('misses');
  });

  it('keeps the proposal diff as a plain-text diff', () => {
    activeFixture.v5.brief.sections.s2!.text = 'The badge shows the **full** total.';
    activeFixture.v5.proposals = [
      { id: 'prop_1', section: 's2', draft: 'att_d2', text: 'The badge shows the **exact** total.', kind: 'wording', state: 'open', by: 'Ines', at: 1_700_000_100_000 } as V2Types.BriefProposal,
    ];
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Ines" />));
    const diff = container.querySelector('[data-testid="proposal-diff"]')!;
    expect(diff.querySelector('del')?.textContent).toContain('full');
    expect(diff.querySelector('ins')?.textContent).toContain('exact');
  });

  it('Details selects the section, brings it into view and shows its full text in the panel', () => {
    activeFixture.v5.brief.sections.s8!.text = 'Ship by **30 January**.';
    const scrolled: string[] = [];
    const orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push((this as HTMLElement).dataset.sec ?? '');
    };
    try {
      act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Ines" />));
      const card = container.querySelector('[data-testid="brief-section-s8"]')!;
      const details = [...card.querySelectorAll('button')].find((b) => b.textContent === 'Details')!;
      act(() => details.click());
      expect(scrolled).toContain('s8');
      expect(container.querySelector('.bf')!.classList.contains('sheet')).toBe(true);
      const panel = container.querySelector('[data-testid="brief-side-panel"]')!;
      expect(panel.querySelector('h3')?.textContent).toBe('Timeline / when');
      expect(panel.querySelector('[data-testid="brief-side-text"] strong')?.textContent).toBe('30 January');
      act(() => panel.querySelector<HTMLButtonElement>('[aria-label="Close details"]')!.click());
      expect(container.querySelector('.bf')!.classList.contains('sheet')).toBe(false);
    } finally {
      Element.prototype.scrollIntoView = orig;
    }
  });

  it('renders all 11 sections in order with owner roles and statuses only on owned sections', () => {
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Ines" />));
    const sectionEls = [...container.querySelectorAll<HTMLElement>('.bf-sec')];
    expect(sectionEls).toHaveLength(11);
    expect(sectionEls.map((el) => el.dataset.sec)).toEqual(v2.BRIEF_SECTIONS.map((s) => s.id));

    // Owned section s1 has status Confirmed and owner Product
    expect(container.querySelector('[data-testid="section-status-s1"]')?.textContent).toBe('Confirmed');
    expect(container.querySelector('[data-testid="section-status-s4"]')?.textContent).toBe('Changed');
    expect(container.querySelector('[data-testid="section-status-s5"]')?.textContent).toBe('Draft');

    // Derived sections s10 & s11 have no status chip and no owner tag
    expect(container.querySelector('[data-testid="section-status-s10"]')).toBeNull();
    expect(container.querySelector('[data-testid="section-status-s11"]')).toBeNull();
    expect(container.querySelector('[data-testid="brief-section-s10"] .bf-owner-tag')).toBeNull();
    expect(container.querySelector('[data-testid="brief-section-s11"] .bf-owner-tag')).toBeNull();

    // Every status chip uses only the 13 allowed words
    const chips = [...container.querySelectorAll('.bf-chip')].map((c) => c.textContent?.trim());
    for (const c of chips) {
      expect(ALLOWED_STATUS_WORDS.has(c ?? '')).toBe(true);
    }
  });

  it('lets anyone on the board Confirm any owned section as their own side; Edit stays owner-only', () => {
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Lena" />));
    expect(container.querySelector('[data-testid="confirm-btn-s7"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="confirm-btn-s2"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="confirm-btn-s5"]')).not.toBeNull();
    // Already Confirmed, and no-owner sections, show no Confirm
    expect(container.querySelector('[data-testid="confirm-btn-s1"]')).toBeNull();
    expect(container.querySelector('[data-testid="confirm-btn-s10"]')).toBeNull();
    expect(container.querySelector('[data-testid="confirm-btn-s11"]')).toBeNull();
    // Lena (QA) edits only §7
    expect(container.querySelector('[data-testid="edit-btn-s7"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="edit-btn-s5"]')).toBeNull();
    expect(container.querySelector('[data-testid="edit-btn-s2"]')).toBeNull();

    act(() => container.querySelector<HTMLButtonElement>('[data-testid="confirm-btn-s5"]')!.click());
    expect(mockCalls.confirmSection).toHaveBeenCalledWith(doc, {
      section: 's5',
      person: 'Lena',
      role: 'qa',
    });
  });

  it('shows no Confirm to someone who is not on the board', () => {
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Nobody" />));
    expect(container.querySelector('[data-testid="confirm-btn-s5"]')).toBeNull();
  });

  it('names the confirmer and their side when it is not the owner side', () => {
    activeFixture.statuses.s5 = 'Confirmed';
    activeFixture.v5.confirms = [
      { section: 's1', person: 'Ines', role: 'product', at: 1_700_000_000_000, briefVersion: 1, hash: 'h1' },
      { section: 's5', person: 'Lena', role: 'qa', at: 1_700_000_000_000, briefVersion: 1, hash: 'h5' },
    ];
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Theo" />));
    expect(container.querySelector('[data-testid="confirmed-by-s5"]')!.textContent).toContain('Confirmed by Lena (QA)');
    const s1 = container.querySelector('[data-testid="confirmed-by-s1"]')!.textContent!;
    expect(s1).toContain('Confirmed by Ines');
    expect(s1).not.toContain('(Product)');
  });

  it('allows owner to edit with Wording only unchecked by default, and toggles wordingOnly', () => {
    act(() => root.render(<BriefPage doc={doc} state={makeState()} actor="Theo" />));
    // Theo (Engineering) can edit s5, not s2 (Product)
    expect(container.querySelector('[data-testid="edit-btn-s5"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="edit-btn-s2"]')).toBeNull();

    // Meaning edit (default unchecked)
    act(() => container.querySelector<HTMLButtonElement>('[data-testid="edit-btn-s5"]')!.click());
    const form = container.querySelector('[data-testid="edit-form-s5"]')!;
    const checkbox = form.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.checked).toBe(false);
    const textarea = form.querySelector<HTMLTextAreaElement>('textarea')!;
    act(() => setInputValue(textarea, 'Updated technical approach.'));
    const saveBtn = [...form.querySelectorAll('button')].find((b) => b.textContent === 'Save')!;
    act(() => saveBtn.click());
    expect(mockCalls.editSection).toHaveBeenCalledWith(doc, {
      section: 's5',
      text: 'Updated technical approach.',
      wordingOnly: false,
      by: 'Theo',
    });

    // Wording-only edit
    act(() => container.querySelector<HTMLButtonElement>('[data-testid="edit-btn-s5"]')!.click());
    const form2 = container.querySelector('[data-testid="edit-form-s5"]')!;
    const checkbox2 = form2.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    act(() => checkbox2.click());
    expect(checkbox2.checked).toBe(true);
    act(() => setInputValue(form2.querySelector('textarea')!, 'Polished technical approach.'));
    const saveBtn2 = [...form2.querySelectorAll('button')].find((b) => b.textContent === 'Save')!;
    act(() => saveBtn2.click());
    expect(mockCalls.editSection).toHaveBeenLastCalledWith(doc, {
      section: 's5',
      text: 'Polished technical approach.',
      wordingOnly: true,
      by: 'Theo',
    });
  });

  it('shows proposals from later drafts with diff view and Accept/Dismiss for every side', () => {
    const draft1: V2Types.Attachment = {
      id: 'att_draft1',
      target: 'epic',
      name: 'workshop-brief-v1.md',
      mime: 'text/markdown',
      size: 50,
      encoding: 'utf8',
      content: 'v1',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 1_700_000_000_000,
    };
    const draft2: V2Types.Attachment = {
      id: 'att_draft2',
      target: 'epic',
      name: 'workshop-brief-v2.md',
      mime: 'text/markdown',
      size: 60,
      encoding: 'utf8',
      content: 'v2',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 1_700_000_100_000,
    };
    activeFixture.v5.proposals = [
      {
        id: 'prop_1',
        section: 's4',
        text: 'The landing preview shows three items, while the badge shows the exact count.',
        kind: 'meaning',
        draft: 'att_draft_prev',
        by: 'Ines',
        at: 1_700_000_050_000,
        state: 'open',
      },
    ];

    // As Engineering (Theo), can accept/dismiss a proposal on Product's s4 too
    act(() =>
      root.render(
        <BriefPage doc={doc} state={makeState({ attachments: [draft1, draft2] })} actor="Theo" />,
      ),
    );
    const propEl = container.querySelector('[data-testid="brief-proposal-prop_1"]')!;
    expect(propEl.querySelector('[data-testid="proposal-diff"]')).not.toBeNull();
    const theoAccept = [...propEl.querySelectorAll('button')].find((b) => b.textContent === 'Accept')!;
    act(() => theoAccept.click());
    expect(mockCalls.acceptProposal).toHaveBeenCalledWith(doc, { proposal: 'prop_1', by: 'Theo' });

    // Newer draft button triggers proposeFromDraft
    const proposeBtn = container.querySelector<HTMLButtonElement>('[data-testid="propose-draft-btn"]')!;
    act(() => proposeBtn.click());
    expect(mockCalls.proposeFromDraft).toHaveBeenCalledWith(doc, { draft: 'att_draft2' });

    // As Product (Ines), can Accept or Dismiss
    act(() =>
      root.render(
        <BriefPage doc={doc} state={makeState({ attachments: [draft1, draft2] })} actor="Ines" />,
      ),
    );
    const propElInes = container.querySelector('[data-testid="brief-proposal-prop_1"]')!;
    const acceptBtn = [...propElInes.querySelectorAll('button')].find((b) => b.textContent === 'Accept')!;
    const dismissBtn = [...propElInes.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss')!;
    act(() => acceptBtn.click());
    expect(mockCalls.acceptProposal).toHaveBeenCalledWith(doc, { proposal: 'prop_1', by: 'Ines' });
    act(() => dismissBtn.click());
    expect(mockCalls.dismissProposal).toHaveBeenCalledWith(doc, { proposal: 'prop_1', by: 'Ines' });
  });

  it('supports raising, answering, and recording a question as Assumed', () => {
    const thread: V2Types.Thread = {
      id: 'thr_q1',
      task: 'epic',
      number: 1,
      component: null,
      anchor: null,
      type: 'question',
      to: { side: 'product' },
      state: 'unclaimed',
      claim: null,
      decision: null,
      by: 'Theo',
      at: 1_700_000_000_000,
    };
    const assumedThread: V2Types.Thread = {
      ...thread,
      id: 'thr_q2',
      number: 2,
    };
    activeFixture.items = [
      { thread, id: 'thr_q1', section: 's4', status: 'Blocks', assumption: null },
      {
        thread: assumedThread,
        id: 'thr_q2',
        section: 's5',
        status: 'Assumed',
        assumption: {
          thread: 'thr_q2',
          text: 'Re-deriving counts stays under 5ms',
          owner: 'Theo',
          by: 'Theo',
          at: 1_700_000_010_000,
        },
      },
    ];
    const state = makeState({
      threads: [thread, assumedThread],
      messages: [
        {
          id: 'm1',
          thread: 'thr_q1',
          by: 'Theo',
          byAgent: false,
          to: 'thread',
          text: 'What unit should the For you badge count?',
          at: 1_700_000_000_000,
          change: null,
          suggestion: null,
          proposal: null,
        },
      ],
    });

    act(() => root.render(<BriefPage doc={doc} state={state} actor="Ines" />));

    // Assumed item appears in §9 Assumptions with its owner
    const assumptionsList = container.querySelector('[data-testid="brief-assumptions-list"]');
    expect(assumptionsList?.textContent).toContain('Re-deriving counts stays under 5ms');
    expect(assumptionsList?.textContent).toContain('Theo');

    // Raise a new question on s4
    act(() =>
      container.querySelector<HTMLButtonElement>('[data-testid="raise-question-btn-s4"]')!.click(),
    );
    const qForm = container.querySelector('[data-testid="question-form-s4"]')!;
    act(() => setInputValue(qForm.querySelector('textarea')!, 'Does the preview cap at 3 on mobile?'));
    const raiseSubmit = [...qForm.querySelectorAll('button')].find(
      (b) => b.textContent === 'Raise question',
    )!;
    act(() => raiseSubmit.click());
    expect(mockCalls.raiseQuestion).toHaveBeenCalledWith(doc, {
      section: 's4',
      text: 'Does the preview cap at 3 on mobile?',
      by: 'Ines',
    });

    // Answer thr_q1 from s4
    const itemCard = container.querySelector('[data-testid="brief-section-s4"] [data-testid="brief-item-thr_q1"]')!;
    const answerBtn = [...itemCard.querySelectorAll('button')].find((b) => b.textContent === 'Answer')!;
    act(() => answerBtn.click());
    const answerForm = itemCard.querySelector('[data-testid="answer-form-thr_q1"]')!;
    act(() => setInputValue(answerForm.querySelector('input')!, 'Each action once'));
    act(() => setInputValue(answerForm.querySelector('textarea')!, 'Each row once\nBlocking actions only'));
    const recordAnswerBtn = [...answerForm.querySelectorAll('button')].find(
      (b) => b.textContent === 'Record answer',
    )!;
    act(() => recordAnswerBtn.click());
    expect(mockCalls.answerQuestion).toHaveBeenCalledWith(doc, {
      thread: 'thr_q1',
      answer: 'Each action once',
      rejected: ['Each row once', 'Blocking actions only'],
      by: 'Ines',
    });

    // Record as Assumed (refuses empty text, then succeeds with text + owner)
    const assumeBtn = [...itemCard.querySelectorAll('button')].find(
      (b) => b.textContent === 'Record as Assumed',
    )!;
    act(() => assumeBtn.click());
    const assumeForm = itemCard.querySelector('[data-testid="assume-form-thr_q1"]')!;
    const saveAssumeBtn = [...assumeForm.querySelectorAll('button')].find(
      (b) => b.textContent === 'Save assumption',
    )!;
    act(() => saveAssumeBtn.click());
    expect(mockCalls.assumeQuestion).not.toHaveBeenCalled();
    expect(assumeForm.textContent).toContain('required');

    act(() => setInputValue(assumeForm.querySelector('input')!, 'Count each action once for pilot'));
    act(() => saveAssumeBtn.click());
    expect(mockCalls.assumeQuestion).toHaveBeenCalledWith(doc, {
      thread: 'thr_q1',
      text: 'Count each action once for pilot',
      owner: 'Ines',
      by: 'Ines',
    });
  });

  it('toggles Sources between Checked and Not checked and invokes onPresent', () => {
    const fileChecked: V2Types.Attachment = {
      id: 'att_1',
      target: 'epic',
      name: 'roadmap.md',
      mime: 'text/markdown',
      size: 1200,
      encoding: 'utf8',
      content: 'roadmap',
      addedBy: 'Ines',
      byAgent: false,
      addedAt: 1_700_000_000_000,
    };
    const fileUnchecked: V2Types.Attachment = {
      id: 'att_2',
      target: 'epic',
      name: 'finding.md',
      mime: 'text/markdown',
      size: 800,
      encoding: 'utf8',
      content: 'finding',
      addedBy: 'Theo',
      byAgent: true,
      addedAt: 1_700_000_050_000,
    };
    activeFixture.sources = [
      {
        file: fileChecked,
        status: 'Checked',
        check: { attachment: 'att_1', person: 'Ines', at: 1_700_000_000_000, hash: 'abc' },
      },
      { file: fileUnchecked, status: 'Not checked', check: null },
    ];
    const onPresent = vi.fn();

    act(() =>
      root.render(<BriefPage doc={doc} state={makeState()} actor="Lena" onPresent={onPresent} />),
    );

    expect(container.querySelector('[data-testid="source-status-att_1"]')?.textContent).toBe('Checked');
    expect(container.querySelector('[data-testid="source-status-att_2"]')?.textContent).toBe('Not checked');

    const row1 = container.querySelector('[data-testid="source-row-att_1"]')!;
    act(() => row1.querySelector('button')!.click());
    expect(mockCalls.uncheckSource).toHaveBeenCalledWith(doc, {
      attachment: 'att_1',
      person: 'Lena',
    });

    const row2 = container.querySelector('[data-testid="source-row-att_2"]')!;
    act(() => row2.querySelector('button')!.click());
    expect(mockCalls.checkSource).toHaveBeenCalledWith(doc, {
      attachment: 'att_2',
      person: 'Lena',
    });

    act(() =>
      container.querySelector<HTMLButtonElement>('[data-testid="brief-present-btn"]')!.click(),
    );
    expect(onPresent).toHaveBeenCalledTimes(1);
  });
});
