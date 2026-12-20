// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Y from 'yjs';
import type { BoardConnection } from '../../../board/connection';
import { EMPTY_VIEW, type Session } from '../../../peer/session';
import { EpicBoard } from '../../epic/EpicBoard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function fakeConn(doc: Y.Doc, session?: Session): BoardConnection {
  return {
    doc,
    status: () => 'online',
    onStatus: () => () => {},
    session,
  };
}

function fakeSessionWithAgent(agentName: string): Session {
  const view = {
    ...EMPTY_VIEW,
    mode: 'hub' as const,
    me: { name: agentName, side: 'product' as const },
    agent: 'listening' as const,
  };
  return {
    view: () => view,
    onChange: () => () => {},
    invite: async () => '',
    setCursor: () => {},
    removePeer: () => {},
  } as unknown as Session;
}

const PRODUCT_ACTOR: v2.Actor = { person: 'Ines', side: 'product', hasAgent: true };
const ENG_ACTOR: v2.Actor = { person: 'Theo', side: 'engineering', hasAgent: true };

let cleanup: (() => void) | null = null;

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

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

describe('v5 shell, Story, Workshop, For you', () => {
  it('renders exactly Story · Workshop · Brief · Plan in the sidebar and lands on Story', () => {
    const doc = v2.demoEpic();
    const md = v2.BRIEF_SECTIONS.map((d, i) => `## ${i + 1}. ${d.title}\n\nText for ${d.title}.\n`).join('\n');
    const draft = v2.addAttachment(doc, { target: 'epic', name: 'workshop-brief-v1.md', size: md.length, encoding: 'utf8', content: md, addedBy: 'Ines', byAgent: true, addedAt: 1 });
    expect(v2.adoptDraftAsBrief(doc, { draft, by: 'Ines' })).toBe(true);
    const el = mount(<EpicBoard conn={fakeConn(doc)} me={PRODUCT_ACTOR} />);

    const navItems = Array.from(el.querySelectorAll('[data-testid="v5-sidebar"] nav a')).map((a) =>
      a.textContent?.trim(),
    );
    expect(navItems).toEqual(['Story', 'Workshop', 'Brief', 'Plan']);
    expect(el.querySelector('[data-testid="story"]')).toBeTruthy();

    // Navigate via sidebar to Brief and open Present full-screen
    act(() => {
      el.querySelector<HTMLAnchorElement>('[data-testid="nav-brief"]')?.click();
    });
    expect(el.querySelector('[data-testid="v5-brief-page"]')).toBeTruthy();

    act(() => {
      const presentBtn = Array.from(el.querySelectorAll('button')).find((b) => b.textContent === 'Present');
      presentBtn?.click();
    });
    expect(el.querySelector('[data-testid="present-view"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="v5-sidebar"]')).toBeNull();

    // Exit Present returns to Brief
    act(() => {
      const exitBtn = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.startsWith('Exit'));
      exitBtn?.click();
    });
    expect(el.querySelector('[data-testid="v5-brief-page"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="v5-sidebar"]')).toBeTruthy();

    // Navigate to Plan
    act(() => {
      el.querySelector<HTMLAnchorElement>('[data-testid="nav-plan"]')?.click();
    });
    expect(el.querySelector('[data-testid="plan-page"]')).toBeTruthy();
  });

  it('renders Story six-beat narrative, status, shaping markers, open questions link, and Product-only Update Story', () => {
    const doc = v2.demoEpic();
    const storyAtt: v2.Attachment = {
      id: 'story-1',
      target: 'epic',
      name: 'story-v1.md',
      mime: 'text/markdown',
      size: 400,
      encoding: 'utf8',
      content: [
        'Based on Brief v2',
        '# Everyone sees all waiting work.',
        '',
        'Today Theo sees a capped list.',
        '',
        'After the change Theo sees every waiting item.',
        '',
        'Approvals slipped last week.',
        '',
        'We are not changing email notifications.',
        '',
        'Shipping 14 Jan.',
      ].join('\n'),
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 1000,
    };

    vi.spyOn(v2, 'stories').mockReturnValue([{ file: storyAtt, version: 1, basedOn: 2 }]);
    vi.spyOn(v2, 'storyStatus').mockReturnValue('Out of date');
    vi.spyOn(v2, 'roleOf').mockImplementation((_s, person) => (person === 'Ines' ? 'product' : 'engineering'));
    vi.spyOn(v2, 'sectionStatus').mockImplementation((_s, sid) => (sid === 's4' ? 'Changed' : 'Confirmed'));
    vi.spyOn(v2, 'briefItems').mockReturnValue([
      { thread: {} as v2.Thread, id: 't1', section: 's4', status: 'Blocks', assumption: null },
      { thread: {} as v2.Thread, id: 't2', section: 's5', status: 'Assumed', assumption: null },
    ]);
    const reqSpy = vi.spyOn(v2, 'requestStoryUpdate').mockReturnValue('req-1');

    const el = mount(<EpicBoard conn={fakeConn(doc)} me={PRODUCT_ACTOR} />);

    expect(el.querySelector('[data-testid="story-status"]')?.textContent).toBe('Out of date');
    expect(el.querySelector('[data-testid="story-basis"]')?.textContent).toBe(
      'Based on Brief v2 · the Brief has changed since',
    );
    expect(el.querySelector('h1')?.textContent).toBe('Everyone sees all waiting work.');

    // Today & after cite s4 (Changed) -> marked "still being shaped"; headline (s1 Confirmed) is not
    expect(el.querySelector('[data-beat="today"]')?.textContent).toContain('still being shaped');
    expect(el.querySelector('[data-beat="after"]')?.textContent).toContain('still being shaped');
    expect(el.querySelector('[data-beat="headline"]')?.textContent).not.toContain('still being shaped');

    // Only Blocks items count as open questions
    const openLink = el.querySelector<HTMLButtonElement>('[data-testid="story-open-questions"]');
    expect(openLink?.textContent).toContain('1 question still open');

    // Product can click Update Story
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="update-story-button"]')?.click();
    });
    expect(reqSpy).toHaveBeenCalledWith(doc, { by: 'Ines' });
    // No wait listens and no recent agent activity: queued, with Connect agent next to it.
    expect(el.querySelector('[data-testid="story"] [role="status"]')?.textContent).toBe('Queued for Ines’s agent');
    expect(el.querySelector('[data-testid="story-connect-agent"]')).toBeTruthy();

    // Clicking open questions navigates to Brief (#brief/s10)
    act(() => {
      openLink?.click();
    });
    expect(el.querySelector('[data-testid="v5-brief-page"]')).toBeTruthy();
    expect(window.location.hash).toBe('#brief/s10');

    // Engineering sees no Update Story button
    cleanup?.();
    window.history.replaceState(null, '', '/');
    const engEl = mount(<EpicBoard conn={fakeConn(doc)} me={ENG_ACTOR} />);
    expect(engEl.querySelector('[data-testid="update-story-button"]')).toBeNull();
    expect(engEl.textContent).toContain('Only Product can update the Story');
  });

  it('Workshop lists Checked/Not checked sources, toggles via checkSource/uncheckSource, requests brief, and lists drafts', () => {
    const doc = v2.demoEpic();
    const src1: v2.Attachment = {
      id: 'att-1',
      target: 'epic',
      name: 'notes.md',
      mime: 'text/markdown',
      size: 120,
      encoding: 'utf8',
      content: 'Customer feedback on For you badge.',
      addedBy: 'Ines',
      byAgent: false,
      addedAt: 1000,
    };
    const src2: v2.Attachment = {
      id: 'att-2',
      target: 'epic',
      name: 'scratch.txt',
      mime: 'text/plain',
      size: 60,
      encoding: 'utf8',
      content: 'Unchecked rough note.',
      addedBy: 'Theo',
      byAgent: false,
      addedAt: 1001,
    };
    v2.addAttachment(doc, {
      target: 'epic',
      name: 'workshop-brief-v1.md',
      mime: 'text/markdown',
      size: 80,
      encoding: 'utf8',
      content: '# Epic\n## 1. Summary\nShort summary.',
      addedBy: 'Ines',
      byAgent: true,
    });

    vi.spyOn(v2, 'sources').mockReturnValue([
      { file: src1, status: 'Checked', check: { attachment: 'att-1', person: 'Ines', at: 1002, hash: 'h1' } },
      { file: src2, status: 'Not checked', check: null },
    ]);
    vi.spyOn(v2, 'v5State').mockReturnValue({
      brief: { version: 0, sections: {} as v2.Brief['sections'], fromDraft: null },
      proposals: [],
      confirms: [],
      checks: [],
      assumptions: [],
      agreements: [],
      storyRequests: [],
    });
    const checkSpy = vi.spyOn(v2, 'checkSource').mockReturnValue(true);
    const uncheckSpy = vi.spyOn(v2, 'uncheckSource').mockReturnValue(true);
    const adoptSpy = vi.spyOn(v2, 'adoptDraftAsBrief').mockReturnValue(true);

    const el = mount(
      <EpicBoard
        conn={fakeConn(doc, fakeSessionWithAgent('Ines'))}
        me={PRODUCT_ACTOR}
        initialWorkspace="workshop"
      />,
    );

    expect(el.querySelector('[data-testid="source-status-att-1"]')?.textContent).toBe('Checked');
    expect(el.querySelector('[data-testid="source-status-att-2"]')?.textContent).toBe('Not checked');

    // Toggle check/uncheck
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="toggle-check-att-1"]')?.click();
      el.querySelector<HTMLButtonElement>('[data-testid="toggle-check-att-2"]')?.click();
    });
    expect(uncheckSpy).toHaveBeenCalledWith(doc, { attachment: 'att-1', person: 'Ines' });
    expect(checkSpy).toHaveBeenCalledWith(doc, { attachment: 'att-2', person: 'Ines' });

    // Generate Brief mentions only Checked sources
    const genBtn = el.querySelector<HTMLButtonElement>('[data-testid="workshop-generate-brief"]')!;
    expect(genBtn.textContent).toContain('Generate Brief from 1 Checked source');
    act(() => {
      genBtn.click();
    });
    const epicMsgs = v2.readEpic(doc).messages.filter((m) => m.thread === 'epic');
    const briefReq = epicMsgs.find((m) => m.text.startsWith(v2.BRIEF_REQUEST));
    expect(briefReq?.text).toContain('notes.md');
    expect(briefReq?.text).not.toContain('scratch.txt');

    // Adopt draft navigates to Brief
    const adoptBtn = el.querySelector<HTMLButtonElement>('[data-testid^="adopt-draft-"]')!;
    act(() => {
      adoptBtn.click();
    });
    expect(adoptSpy).toHaveBeenCalled();
    expect(el.querySelector('[data-testid="v5-brief-page"]')).toBeTruthy();
  });

  it('For you drawer renders rows from forYou(state, actor) and navigates on click', () => {
    const doc = v2.demoEpic();
    vi.spyOn(v2, 'forYou').mockReturnValue([
      { kind: 'confirm-section', text: '§2 Problem and why now', target: { page: 'brief', id: 's2' } },
      { kind: 'agree-plan', text: 'Plan agreement waiting on you', target: { page: 'plan' } },
    ]);
    vi.spyOn(v2, 'roleOf').mockReturnValue('product');

    const el = mount(<EpicBoard conn={fakeConn(doc)} me={PRODUCT_ACTOR} />);

    expect(el.querySelector('[data-testid="for-you-count"]')?.textContent).toBe('2');

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="for-you-button"]')?.click();
    });
    expect(el.querySelector('[data-testid="for-you-drawer"]')).toBeTruthy();

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="for-you-row-confirm-section"]')?.click();
    });
    expect(el.querySelector('[data-testid="for-you-drawer"]')).toBeNull();
    expect(el.querySelector('[data-testid="v5-brief-page"]')).toBeTruthy();
    expect(window.location.hash).toBe('#brief/s2');
  });
});
