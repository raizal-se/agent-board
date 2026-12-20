// @vitest-environment jsdom
import type { v2 as V2Types } from '@agent-board/model';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';

const raiseQuestionSpy = vi.fn();

// Pure test doubles for lane A's v5.ts stubs (which throw until lane A merges).
vi.mock('@agent-board/model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@agent-board/model')>();
  const { BRIEF_SECTIONS, PLAN_PARTS } = actual.v2;

  const emptySections = () =>
    Object.fromEntries(
      BRIEF_SECTIONS.map((s) => [
        s.id,
        { id: s.id, text: '', meaningVersion: 0, editedBy: '', editedAt: 0 },
      ]),
    ) as Record<V2Types.SectionId, V2Types.BriefSection>;

  const v5State = (state: V2Types.WithV5): V2Types.V5State =>
    state.v5 ?? {
      brief: { version: 0, sections: emptySections(), fromDraft: null },
      proposals: [],
      confirms: [],
      checks: [],
      assumptions: [],
      agreements: [],
      storyRequests: [],
    };

  const sectionStatus = (
    state: V2Types.WithV5,
    section: V2Types.SectionId,
  ): V2Types.SectionStatus | null => {
    const def = BRIEF_SECTIONS.find((s) => s.id === section);
    if (!def?.owner) return null;
    const v5 = v5State(state);
    const sec = v5.brief.sections[section];
    const confirm = v5.confirms.find((c) => c.section === section);
    if (!confirm) return 'Draft';
    return confirm.hash === sec?.text ? 'Confirmed' : 'Changed';
  };

  const partStatus = (state: V2Types.WithV5, part: V2Types.PartId) => {
    const v5 = v5State(state);
    const def = PLAN_PARTS.find((p) => p.id === part)!;
    const citedHash = def.cites.map((c) => v5.brief.sections[c]?.text ?? '').join('|');
    const product = v5.agreements.find((a) => a.part === part && a.side === 'product') ?? null;
    const engineering =
      v5.agreements.find((a) => a.part === part && a.side === 'engineering') ?? null;
    const prodMatch = product ? product.hash === citedHash : false;
    const engMatch = engineering ? engineering.hash === citedHash : false;
    let status: V2Types.PartStatus = 'Draft';
    if (prodMatch && engMatch) status = 'Agreed';
    else if ((product && !prodMatch) || (engineering && !engMatch)) status = 'Changed';
    return {
      status,
      product,
      engineering,
      agreedVersion: status === 'Agreed' ? (product?.briefVersion ?? null) : null,
    };
  };

  const planStatusV5 = (state: V2Types.WithV5): V2Types.PlanStatusV5 => {
    const statuses = PLAN_PARTS.map((p) => partStatus(state, p.id).status);
    if (statuses.every((s) => s === 'Agreed')) return 'Agreed';
    if (statuses.some((s) => s === 'Changed')) return 'Changed';
    return 'Draft';
  };

  const briefItems = (state: V2Types.WithV5) => {
    const v5 = v5State(state);
    return state.threads
      .filter((t) => t.task === 'epic' && (t.type === 'question' || t.type === 'decision'))
      .map((thread) => {
        const assumption = v5.assumptions.find((a) => a.thread === thread.id) ?? null;
        const status: V2Types.ItemStatus =
          thread.type === 'decision' ? 'Answered' : assumption ? 'Assumed' : 'Blocks';
        const section = ((thread as { section?: V2Types.SectionId | null }).section ??
          null) as V2Types.SectionId | null;
        return { thread, id: thread.id, section, status, assumption };
      });
  };

  const sources = (state: V2Types.WithV5) => {
    const v5 = v5State(state);
    return state.attachments
      .filter(
        (a) =>
          a.target === 'epic' &&
          !/^workshop-brief-v\d+\.md$/.test(a.name) &&
          !/^story-v\d+\.md$/.test(a.name),
      )
      .map((file) => {
        const check = v5.checks.find((c) => c.attachment === file.id) ?? null;
        const status: V2Types.SourceStatus = check ? 'Checked' : 'Not checked';
        return { file, status, check };
      });
  };

  const stories = (state: V2Types.WithV5) =>
    state.attachments
      .filter((a) => a.target === 'epic' && /^story-v\d+\.md$/.test(a.name))
      .map((file) => {
        const version = Number(file.name.match(/^story-v(\d+)\.md$/)?.[1] ?? 1);
        const basedOn = Number(file.content.match(/Based on Brief v(\d+)/)?.[1] ?? 1);
        return { file, version, basedOn };
      })
      .sort((a, b) => b.version - a.version);

  const storyStatus = (state: V2Types.WithV5): V2Types.StoryStatus | null => {
    const list = stories(state);
    if (!list.length) return null;
    const latest = list[0]!;
    const v5 = v5State(state);
    const stale = BRIEF_SECTIONS.some(
      (s) => s.owner && (v5.brief.sections[s.id]?.meaningVersion ?? 0) > latest.basedOn,
    );
    return stale ? 'Out of date' : 'Up to date';
  };

  return {
    ...actual,
    v2: {
      ...actual.v2,
      v5State,
      sectionStatus,
      partStatus,
      planStatusV5,
      briefItems,
      sources,
      stories,
      storyStatus,
      raiseQuestion: (...args: unknown[]) => {
        raiseQuestionSpy(...args);
        return 'th_new';
      },
    },
  };
});

import { v2 } from '@agent-board/model';
import { PresentView } from './PresentView';
import { buildPptxBlob, buildPptxBytes, pptxFilename } from './pptx';
import { buildSlides } from './slides';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function makeBriefState(overrides?: Partial<v2.WithV5>): v2.WithV5 {
  const sections: Record<v2.SectionId, v2.BriefSection> = {
    s1: {
      id: 's1',
      text: 'Give every teammate a single **For you** queue that lists all pending work. Keep the badge accurate.',
      meaningVersion: 3,
      editedBy: 'Ines',
      editedAt: 1000,
    },
    s2: {
      id: 's2',
      text: 'Today the badge shows 3 while 15 actions wait. Engineers miss reviews until standup.',
      meaningVersion: 2,
      editedBy: 'Ines',
      editedAt: 1000,
    },
    s3: {
      id: 's3',
      text: 'Product, Engineering, and QA open the Epic and see every action waiting on them.',
      meaningVersion: 2,
      editedBy: 'Ines',
      editedAt: 1000,
    },
    s4: {
      id: 's4',
      text: 'Clicking For you opens a unified list.\n- Group by action type\n- Jump directly to the section\n- Keep unread count synced\n- Clear item when resolved\n- Support keyboard navigation\n- Show empty state when clear',
      meaningVersion: 3,
      editedBy: 'Ines',
      editedAt: 1000,
    },
    s5: {
      id: 's5',
      text: 'Compute rows purely from Yjs state via `forYou(state, actor)`.',
      meaningVersion: 2,
      editedBy: 'Theo',
      editedAt: 1000,
    },
    s6: {
      id: 's6',
      text: '- In: Epic-level For you list and badge\n- Out: Cross-epic digest emails',
      meaningVersion: 2,
      editedBy: 'Ines',
      editedAt: 1000,
    },
    s7: {
      id: 's7',
      text: 'Badge count equals visible rows for every role & zero stale rows after action.',
      meaningVersion: 2,
      editedBy: 'Lena',
      editedAt: 1000,
    },
    s8: {
      id: 's8',
      text: 'Ship to beta team on 22 Dec; full rollout 5 Jan.',
      meaningVersion: 2,
      editedBy: 'Theo',
      editedAt: 1000,
    },
    s9: {
      id: 's9',
      text: 'Team members use one role per board.',
      meaningVersion: 2,
      editedBy: 'Ines',
      editedAt: 1000,
    },
    s10: { id: 's10', text: '', meaningVersion: 1, editedBy: '', editedAt: 0 },
    s11: { id: 's11', text: '', meaningVersion: 1, editedBy: '', editedAt: 0 },
  };

  const s2Text = sections.s2.text;
  const s5Text = sections.s5.text;

  const base: v2.WithV5 = {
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
    threads: [
      {
        id: 'th_block_s4',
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
        at: 100,
        section: 's4',
      } as v2.Thread,
      {
        id: 'th_assumed_s9',
        task: 'epic',
        number: 2,
        component: null,
        anchor: null,
        type: 'question',
        to: { side: 'product' },
        state: 'unclaimed',
        claim: null,
        decision: null,
        by: 'Kai',
        at: 110,
        section: 's9',
      } as v2.Thread,
      {
        id: 'th_answered_s5',
        task: 'epic',
        number: 3,
        component: null,
        anchor: null,
        type: 'decision',
        to: { side: 'engineering' },
        state: 'resolved',
        claim: null,
        decision: { text: 'Compute client-side from Yjs', by: 'Theo', at: 120 },
        by: 'Theo',
        at: 115,
        section: 's5',
      } as v2.Thread,
    ],
    messages: [
      {
        id: 'm1',
        thread: 'th_block_s4',
        by: 'Theo',
        byAgent: false,
        to: 'thread',
        text: 'Should the badge count each row once or each action once?',
        at: 100,
        change: null,
        suggestion: null,
        proposal: null,
      },
      {
        id: 'm2',
        thread: 'th_assumed_s9',
        by: 'Kai',
        byAgent: false,
        to: 'thread',
        text: 'Do mobile users need push notifications in v1?',
        at: 110,
        change: null,
        suggestion: null,
        proposal: null,
      },
    ],
    summaries: {},
    approvals: [],
    leases: {},
    seen: {},
    layout: {},
    taskSizes: {},
    componentLayout: {},
    attachments: [
      {
        id: 'att_src_1',
        target: 'epic',
        name: 'workshop-notes.md',
        mime: 'text/markdown',
        size: 120,
        encoding: 'utf8',
        content: '# Notes',
        addedBy: 'Ines',
        byAgent: false,
        addedAt: 50,
      },
      {
        id: 'att_src_2',
        target: 'epic',
        name: 'for-you-screenshot.png',
        mime: 'image/png',
        size: 400,
        encoding: 'base64',
        content: '',
        addedBy: 'Theo',
        byAgent: false,
        addedAt: 60,
      },
      {
        id: 'att_story_1',
        target: 'epic',
        name: 'story-v1.md',
        mime: 'text/markdown',
        size: 200,
        encoding: 'utf8',
        content:
          'Based on Brief v2\n# Everyone who opens the Epic sees all the work waiting for them\nToday Theo opens the board and sees 3.',
        addedBy: 'Ines',
        byAgent: true,
        addedAt: 80,
      },
    ],
    history: [],
    people: [],
    v5: {
      brief: { version: 3, sections, fromDraft: null },
      proposals: [],
      confirms: [
        { section: 's2', person: 'Ines', role: 'product', at: 200, briefVersion: 3, hash: s2Text },
        {
          section: 's5',
          person: 'Theo',
          role: 'engineering',
          at: 201,
          briefVersion: 3,
          hash: s5Text,
        },
        {
          section: 's4',
          person: 'Ines',
          role: 'product',
          at: 150,
          briefVersion: 2,
          hash: 'stale-previous-text',
        },
      ],
      checks: [{ attachment: 'att_src_1', person: 'Ines', at: 70, hash: 'h1' }],
      assumptions: [
        {
          thread: 'th_assumed_s9',
          text: 'No mobile push notifications in v1',
          owner: 'Ines',
          by: 'Ines',
          at: 115,
        },
      ],
      agreements: [
        {
          part: 'intention',
          side: 'product',
          person: 'Ines',
          at: 210,
          briefVersion: 3,
          hash: s2Text,
        },
        {
          part: 'intention',
          side: 'engineering',
          person: 'Theo',
          at: 211,
          briefVersion: 3,
          hash: s2Text,
        },
      ],
      storyRequests: [],
    },
  };

  return { ...base, ...overrides };
}

describe('buildSlides (slide generation from Brief)', () => {
  it('returns empty slides when no Brief exists yet', () => {
    const emptyState = makeBriefState({ v5: undefined });
    const deck = buildSlides(emptyState);
    expect(deck.meta.briefVersion).toBe(0);
    expect(deck.slides).toEqual([]);
  });

  it('generates cover with Epic title, §2 line and status, §1–§11 in order, and Plan Contract summary', () => {
    const deck = buildSlides(makeBriefState());

    expect(deck.meta.title).toBe('Planning pipeline');
    expect(deck.meta.briefVersion).toBe(3);
    expect(deck.meta.storyHeadline).toBe(
      'Everyone who opens the Epic sees all the work waiting for them',
    );
    expect(deck.meta.storyStatus).toBe('Out of date');
    expect(deck.meta.planStatus).toBe('Draft');
    expect(deck.meta.totalBlocks).toBe(1);

    // Cover slide
    expect(deck.slides[0]?.id).toBe('cover');
    // Cover: Epic title, §2 first sentence, then the status line (no repeated Summary).
    expect(deck.slides[0]?.title).toBe('Planning pipeline');
    expect(deck.slides[0]?.subtitle).toBe('Today the badge shows 3 while 15 actions wait.');
    expect(deck.slides[0]?.body).toBe('2 of 9 confirmed · 1 open question');
    expect(deck.slides[0]?.openCount).toBe(0);
    expect(deck.slides[0]?.status).toBe('Draft');

    // All 11 Brief sections appear in canonical order
    const sectionOrder = deck.slides
      .filter((s) => s.kind === 'section')
      .map((s) => s.sectionId)
      .filter((id, i, arr) => i === 0 || arr[i - 1] !== id);
    expect(sectionOrder).toEqual([
      's1',
      's2',
      's3',
      's4',
      's5',
      's6',
      's7',
      's8',
      's9',
      's10',
      's11',
    ]);

    // Section statuses use only the 13 status words; §10 and §11 have null status
    const byId = new Map(deck.slides.map((s) => [s.id, s]));
    expect(byId.get('s1-1')?.status).toBe('Draft');
    expect(byId.get('s2-1')?.status).toBe('Confirmed');
    expect(byId.get('s4-1')?.status).toBe('Changed');
    expect(byId.get('s10-1')?.status).toBeNull();
    expect(byId.get('s11-1')?.status).toBeNull();

    for (const slide of deck.slides) {
      if (slide.status !== null) {
        expect(ALLOWED_STATUS_WORDS.has(slide.status)).toBe(true);
      }
    }

    // §4 overflow creates s4-2 and BOTH slides carry the same Blocks openCount
    expect(byId.get('s4-1')?.openCount).toBe(1);
    expect(byId.get('s4-2')?.openCount).toBe(1);
    expect(byId.get('s4-2')?.bullets).toEqual(['Show empty state when clear']);

    // §9 named owners slide
    expect(byId.get('s9-2')?.bullets).toEqual(['No mobile push notifications in v1 — Ines']);

    // §10 lists Blocks and Assumed, never Answered
    const s10Bullets = byId.get('s10-1')?.bullets ?? [];
    expect(s10Bullets.some((b) => b.includes('Blocks'))).toBe(true);
    expect(s10Bullets.some((b) => b.includes('Assumed'))).toBe(true);
    expect(s10Bullets.some((b) => b.includes('Answered'))).toBe(false);

    // §11 lists sources with Checked / Not checked
    expect(byId.get('s11-1')?.bullets).toEqual([
      'workshop-notes.md (Checked)',
      'for-you-screenshot.png (Not checked)',
    ]);

    // Plan Contract summary slide lists all 7 dimensions
    const planSlide = deck.slides[deck.slides.length - 1]!;
    expect(planSlide.id).toBe('plan-summary');
    expect(planSlide.bullets).toHaveLength(7);
    expect(planSlide.bullets[0]).toContain('Intention (§2) — Agreed');
    expect(planSlide.bullets[1]).toContain('Outcome + Success criteria (§3, §7) — Draft');
  });
});

describe('PPTX export (real OOXML archive)', () => {
  it('builds a valid ZIP/.pptx containing every generated slide with escaped XML', () => {
    const deck = buildSlides(makeBriefState());
    const bytes = buildPptxBytes(deck);
    const blob = buildPptxBlob(deck);

    // ZIP local file header magic: PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // EOCD signature: PK\x05\x06 at bytes.length - 22
    const eocdOffset = bytes.length - 22;
    expect(bytes[eocdOffset]).toBe(0x50);
    expect(bytes[eocdOffset + 1]).toBe(0x4b);
    expect(bytes[eocdOffset + 2]).toBe(0x05);
    expect(bytes[eocdOffset + 3]).toBe(0x06);

    expect(blob.type).toBe(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    expect(pptxFilename(deck.meta)).toBe('planning-pipeline-v3.pptx');

    // The .pptx cover carries the same content as the on-screen cover.
    const all = new TextDecoder().decode(bytes);
    const coverStart = all.indexOf('ppt/slides/slide1.xml<?xml');
    expect(coverStart).toBeGreaterThan(-1);
    const coverXml = all.slice(coverStart, all.indexOf('</p:sld>', coverStart));
    expect(coverXml).toContain('Planning pipeline');
    expect(coverXml).toContain('Today the badge shows 3 while 15 actions wait.');
    expect(coverXml).toContain('2 of 9 confirmed · 1 open question');
    expect(coverXml).not.toContain('Engineers miss reviews');

    // Stored (uncompressed) entries can be inspected directly as UTF-8
    const raw = new TextDecoder().decode(bytes);
    expect(raw).toContain('[Content_Types].xml');
    expect(raw).toContain('ppt/presentation.xml');
    expect(raw).toContain(`ppt/slides/slide${deck.slides.length}.xml`);
    // Special XML characters like '&' in §7 are escaped
    expect(raw).toContain('every role &amp; zero stale rows');
    // Cover §2 line & Plan Contract present
    expect(raw).toContain('Today the badge shows 3 while 15 actions wait.');
    expect(raw).toContain('Plan Contract');
  });
});

describe('<PresentView />', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    raiseQuestionSpy.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('navigates slides via buttons and keyboard, switches to presenter view, and raises questions via v5.ts', () => {
    const doc = new Y.Doc();
    const state = makeBriefState();
    const onClose = vi.fn();

    act(() => {
      root.render(<PresentView doc={doc} state={state} actor="Lena" onClose={onClose} />);
    });

    // Slides are read-only
    expect(container.querySelectorAll('[contenteditable]').length).toBe(0);

    // Starts on cover slide
    expect(container.querySelector('.pres-slide-title')?.textContent).toBe('Planning pipeline');

    // Keyboard ArrowRight advances to §1 Summary
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(container.querySelector('.pres-slide-title')?.textContent).toBe('Summary');
    expect(container.querySelector('.pres-slide')?.getAttribute('data-section-id')).toBe('s1');

    // Toggle Presenter view with 'p' — stays on §1 Summary, shows notes & next slide
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }));
    });
    expect(container.querySelector('.v5-present.is-presenter')).not.toBeNull();
    expect(container.querySelector('.pres-slide-title')?.textContent).toBe('Summary');
    expect(container.querySelector('[data-testid="presenter-notes"]')?.textContent).toContain(
      'Owner: Product · Status: Draft',
    );
    expect(container.textContent).toContain('Problem and why now');

    // Typing inside the Raise question input does not trigger slide shortcuts
    const input = container.querySelector('.pres-ask-input') as HTMLInputElement;
    expect(input).not.toBeNull();
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('.pres-slide-title')?.textContent).toBe('Summary');

    // Submit a question on §1 -> calls v2.raiseQuestion with section 's1' and actor 'Lena'
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'Does this include QA confirmations?');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const form = input.closest('form')!;
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(raiseQuestionSpy).toHaveBeenCalledTimes(1);
    expect(raiseQuestionSpy).toHaveBeenCalledWith(doc, {
      section: 's1',
      text: 'Does this include QA confirmations?',
      by: 'Lena',
    });

    // Escape closes the presentation
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens the Export .pptx drawer and downloads a real .pptx blob', () => {
    const doc = new Y.Doc();
    const state = makeBriefState();
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pptx');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    act(() => {
      root.render(<PresentView doc={doc} state={state} actor="Ines" onClose={() => {}} />);
    });

    const exportBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Export .pptx',
    )!;
    act(() => exportBtn.click());

    expect(container.querySelector('[role="dialog"][aria-label="Export to PowerPoint"]')).not.toBeNull();

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Export .pptx ('),
    )!;
    act(() => confirmBtn.click());

    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    const blobArg = createUrlSpy.mock.calls[0]?.[0] as Blob;
    expect(blobArg).toBeInstanceOf(Blob);
    expect(blobArg.type).toBe(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    expect(clickSpy).toHaveBeenCalledTimes(1);

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
    clickSpy.mockRestore();
  });
});
