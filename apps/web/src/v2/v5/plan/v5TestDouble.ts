import { v2 } from '@agent-board/model';
import * as Y from 'yjs';

/**
 * Test-only in-memory implementation of the v5.ts contract rules (§4) so PlanPage tests
 * can exercise the real component before Lane A lands. Never imported by shipped code.
 */
export interface TestBoard {
  doc: Y.Doc;
  state: v2.WithV5;
  sectionByThread: Record<string, v2.SectionId | null>;
  roles: Record<string, v2.Role>;
}

function hashText(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function citedHash(state: v2.WithV5, part: v2.PartId): string {
  const def = v2.PLAN_PARTS.find((p) => p.id === part)!;
  const v5 = state.v5!;
  return hashText(def.cites.map((sid) => `${sid}:${v5.brief.sections[sid]?.text ?? ''}`).join('\n'));
}

export function createTestBoard(opts?: {
  briefVersion?: number;
  confirmAll?: boolean;
  withBlocker?: boolean;
  withAssumed?: boolean;
  withAnswered?: boolean;
  /** Override section text. */
  texts?: Partial<Record<v2.SectionId, string>>;
}): TestBoard {
  const doc = new Y.Doc();
  const briefVersion = opts?.briefVersion ?? 1;
  const sections = {} as Record<v2.SectionId, v2.BriefSection>;
  const defaults: Record<v2.SectionId, string> = {
    s1: 'Everyone who opens the Epic sees all the work waiting for them.',
    s2: 'Pending items are scattered across tabs and missed during planning.',
    s3: 'Team members find every action waiting on them in one place.',
    s4: 'The header badge opens the For you list with direct links.',
    s5: 'Compute For you rows from live Yjs board state on read.',
    s6: 'In scope: For you badge; direct links to sections. Out of scope: email digests; mobile push.',
    s7: 'Badge count matches visible rows for every role with zero stale items.',
    s8: 'Ship in Sprint 5 (Jan 12–23).',
    s9: 'All team members join with a named role.',
    s10: '',
    s11: '',
  };

  for (const def of v2.BRIEF_SECTIONS) {
    sections[def.id] = {
      id: def.id,
      text: briefVersion > 0 ? (opts?.texts?.[def.id] ?? defaults[def.id]) : '',
      meaningVersion: briefVersion,
      editedBy: 'Ines',
      editedAt: 1000,
    };
  }

  const confirms: v2.SectionConfirm[] = [];
  if (briefVersion > 0 && opts?.confirmAll) {
    for (const def of v2.BRIEF_SECTIONS) {
      if (!def.owner) continue;
      const person =
        def.owner === 'product' ? 'Ines' : def.owner === 'engineering' ? 'Theo' : 'Lena';
      confirms.push({
        section: def.id,
        person,
        role: def.owner,
        at: 1100,
        briefVersion,
        hash: hashText(sections[def.id].text),
      });
    }
  }

  const threads: v2.Thread[] = [];
  const messages: v2.Message[] = [];
  const assumptions: v2.Assumption[] = [];
  const sectionByThread: Record<string, v2.SectionId | null> = {};

  if (opts?.withBlocker) {
    threads.push({
      id: 'th-u12',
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
      at: 1200,
    });
    messages.push({
      id: 'm-u12',
      thread: 'th-u12',
      by: 'Theo',
      byAgent: false,
      to: 'thread',
      text: 'What unit should the For you badge count?\nEach row once or each action once?',
      at: 1200,
      change: null,
      suggestion: null,
      proposal: null,
    });
    sectionByThread['th-u12'] = 's4';
  }

  if (opts?.withAssumed) {
    threads.push({
      id: 'th-a1',
      task: 'epic',
      number: 2,
      component: null,
      anchor: null,
      type: 'question',
      to: { side: 'engineering' },
      state: 'unclaimed',
      claim: null,
      decision: null,
      by: 'Ines',
      at: 1250,
    });
    messages.push({
      id: 'm-a1',
      thread: 'th-a1',
      by: 'Ines',
      byAgent: false,
      to: 'thread',
      text: 'Does Yjs state stay under 2MB for 50 items?',
      at: 1250,
      change: null,
      suggestion: null,
      proposal: null,
    });
    assumptions.push({
      thread: 'th-a1',
      text: 'Board stays under 2MB for the pilot.',
      owner: 'Theo',
      by: 'Theo',
      at: 1260,
    });
    sectionByThread['th-a1'] = 's5';
  }

  if (opts?.withAnswered) {
    threads.push({
      id: 'th-d1',
      task: 'epic',
      number: 3,
      component: null,
      anchor: null,
      type: 'decision',
      to: { side: 'engineering' },
      state: 'resolved',
      claim: null,
      decision: {
        text: 'Compute counts purely from readEpic without extra Yjs cache.',
        by: 'Theo',
        at: 1300,
      },
      by: 'Ines',
      at: 1280,
    });
    messages.push({
      id: 'm-d1',
      thread: 'th-d1',
      by: 'Ines',
      byAgent: false,
      to: 'thread',
      text: 'Should badge counts be cached in Yjs?',
      at: 1280,
      change: null,
      suggestion: null,
      proposal: null,
    });
    sectionByThread['th-d1'] = 's5';
  }

  const state: v2.WithV5 = {
    meta: { schema: 2, id: 'epic-1' },
    epic: {
      id: 'epic-1',
      title: 'Planning pipeline',
      problem: defaults.s2,
      goal: defaults.s1,
      limits: defaults.s6,
      customerVoice: null,
    },
    tasks: [],
    links: [],
    components: [],
    versions: {},
    threads,
    messages,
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
      { name: 'Ines', side: 'product', agent: false },
      { name: 'Theo', side: 'engineering', agent: true },
      { name: 'Lena', side: 'sales', agent: false },
    ],
    v5: {
      brief: {
        version: briefVersion,
        sections,
        fromDraft: briefVersion > 0 ? 'draft-1' : null,
      },
      proposals: [],
      confirms,
      checks: [],
      assumptions,
      agreements: [],
      storyRequests: [],
    },
  };

  return {
    doc,
    state,
    sectionByThread,
    roles: {
      Ines: 'product',
      Theo: 'engineering',
      Lena: 'qa',
    },
  };
}

export function createV5Stubs(getBoard: () => TestBoard) {
  const v5State = (state: v2.WithV5): v2.V5State => state.v5!;

  const roleOf = (_state: v2.WithV5, person: string): v2.Role | null =>
    getBoard().roles[person] ?? null;

  const sectionStatus = (state: v2.WithV5, section: v2.SectionId): v2.SectionStatus | null => {
    const def = v2.BRIEF_SECTIONS.find((s) => s.id === section);
    if (!def || !def.owner) return null;
    const v5 = v5State(state);
    const sec = v5.brief.sections[section];
    const conf = [...v5.confirms].reverse().find((c) => c.section === section);
    if (!conf) return 'Draft';
    return conf.hash === hashText(sec.text) ? 'Confirmed' : 'Changed';
  };

  const briefItems = (state: v2.WithV5) => {
    const v5 = v5State(state);
    const board = getBoard();
    return state.threads
      .filter((t) => t.task === 'epic' && (t.type === 'question' || t.type === 'decision'))
      .map((thread) => {
        const assumption = v5.assumptions.find((a) => a.thread === thread.id) ?? null;
        const status: v2.ItemStatus =
          thread.type === 'decision' ? 'Answered' : assumption ? 'Assumed' : 'Blocks';
        return {
          thread,
          id: thread.id,
          section: board.sectionByThread[thread.id] ?? null,
          status,
          assumption,
        };
      });
  };

  const partStatus = (state: v2.WithV5, part: v2.PartId) => {
    const v5 = v5State(state);
    const h = citedHash(state, part);
    const all = v5.agreements.filter((a) => a.part === part);
    const latestProd = [...all].reverse().find((a) => a.side === 'product') ?? null;
    const latestEng = [...all].reverse().find((a) => a.side === 'engineering') ?? null;
    const prodValid = latestProd && latestProd.hash === h ? latestProd : null;
    const engValid = latestEng && latestEng.hash === h ? latestEng : null;
    const hasStale =
      (latestProd && latestProd.hash !== h) || (latestEng && latestEng.hash !== h);

    if (prodValid && engValid) {
      return {
        status: 'Agreed' as v2.PartStatus,
        product: prodValid,
        engineering: engValid,
        agreedVersion: Math.max(prodValid.briefVersion, engValid.briefVersion),
      };
    }
    if (hasStale) {
      return {
        status: 'Changed' as v2.PartStatus,
        product: prodValid,
        engineering: engValid,
        agreedVersion: Math.max(latestProd?.briefVersion ?? 0, latestEng?.briefVersion ?? 0) || null,
      };
    }
    return {
      status: 'Draft' as v2.PartStatus,
      product: prodValid,
      engineering: engValid,
      agreedVersion: null,
    };
  };

  const planStatusV5 = (state: v2.WithV5): v2.PlanStatusV5 => {
    const statuses = v2.PLAN_PARTS.map((p) => partStatus(state, p.id).status);
    if (statuses.every((s) => s === 'Agreed')) return 'Agreed';
    if (statuses.some((s) => s === 'Changed')) return 'Changed';
    return 'Draft';
  };

  const canAgreePart = (
    state: v2.WithV5,
    part: v2.PartId,
    _side: 'product' | 'engineering',
  ): { ok: boolean; reason: string } => {
    const def = v2.PLAN_PARTS.find((p) => p.id === part)!;
    const items = briefItems(state);
    const blockers =
      part === 'uncertainty'
        ? items.filter((i) => i.status === 'Blocks')
        : items.filter((i) => i.status === 'Blocks' && i.section && def.cites.includes(i.section));
    if (blockers.length > 0) {
      return { ok: false, reason: 'Resolve blocking items first.' };
    }
    for (const sid of def.cites) {
      const sDef = v2.BRIEF_SECTIONS.find((s) => s.id === sid);
      if (sDef?.owner && sectionStatus(state, sid) !== 'Confirmed') {
        return { ok: false, reason: `Confirm §${sDef.n} ${sDef.title} first.` };
      }
    }
    return { ok: true, reason: '' };
  };

  const agreePart = (
    _doc: Y.Doc,
    o: { part: v2.PartId; side: 'product' | 'engineering'; person: string; at?: number },
  ): boolean => {
    const board = getBoard();
    if (!canAgreePart(board.state, o.part, o.side).ok) return false;
    const v5 = board.state.v5!;
    v5.agreements = [
      ...v5.agreements.filter((a) => !(a.part === o.part && a.side === o.side)),
      {
        part: o.part,
        side: o.side,
        person: o.person,
        at: o.at ?? Date.now(),
        briefVersion: v5.brief.version,
        hash: citedHash(board.state, o.part),
      },
    ];
    return true;
  };

  const agreePlan = (
    doc: Y.Doc,
    o: { side: 'product' | 'engineering'; person: string; at?: number },
  ): v2.PartId[] => {
    const agreed: v2.PartId[] = [];
    for (const p of v2.PLAN_PARTS) {
      if (agreePart(doc, { part: p.id, side: o.side, person: o.person, at: o.at })) {
        agreed.push(p.id);
      }
    }
    return agreed;
  };

  const answerQuestion = (
    _doc: Y.Doc,
    o: { thread: string; answer: string; rejected: string[]; by: string; at?: number },
  ): boolean => {
    const board = getBoard();
    const th = board.state.threads.find((t) => t.id === o.thread);
    if (!th) return false;
    th.type = 'decision';
    th.state = 'resolved';
    th.decision = { text: o.answer, by: o.by, at: o.at ?? Date.now() };
    if (o.rejected.length > 0) {
      board.state.messages.push({
        id: `m-rej-${Date.now()}`,
        thread: th.id,
        by: o.by,
        byAgent: false,
        to: 'thread',
        text: `Rejected options: ${o.rejected.join('; ')}`,
        at: o.at ?? Date.now(),
        change: null,
        suggestion: null,
        proposal: null,
      });
    }
    return true;
  };

  const assumeQuestion = (
    _doc: Y.Doc,
    o: { thread: string; text: string; owner: string; by: string; at?: number },
  ): boolean => {
    if (!o.text.trim() || !o.owner.trim()) return false;
    const board = getBoard();
    const v5 = board.state.v5!;
    v5.assumptions = [
      ...v5.assumptions.filter((a) => a.thread !== o.thread),
      { thread: o.thread, text: o.text, owner: o.owner, by: o.by, at: o.at ?? Date.now() },
    ];
    return true;
  };

  return {
    v5State,
    roleOf,
    sectionStatus,
    partStatus,
    planStatusV5,
    canAgreePart,
    briefItems,
    agreePart,
    agreePlan,
    answerQuestion,
    assumeQuestion,
  };
}
