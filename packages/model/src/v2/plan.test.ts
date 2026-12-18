import { describe, expect, it } from 'vitest';
import { createEpicDoc, epicHistory, readEpic } from './maps';
import {
  extractMarkdownListItems,
  findDisallowedAgentProvenance,
  formatProvenanceItem,
  parseProvenanceItem,
  parseSourceRef,
  setProvenanceKind,
  tagUntaggedAgentListItems,
  tagUntaggedAgentMarkdownListItems,
  updateMarkdownListItemKind,
} from './provenance';
import { approvalValid, staleApprovals, stillOkPlanDiff } from './rules/approval';
import { needsYou } from './rules/needs-you';
import { can } from './rules/permissions';
import { canApprovePlan, hasPlanContract, planChecklist, planStatus } from './rules/plan';
import { addAttachment } from './attachments';
import { approvePlan, PLAN_APPROVAL_TARGET, planHash, setCustomerVoice, setEpic } from './writes';

const legacyBrief = {
  title: 'Checkout',
  problem: 'Paying takes three pages.',
  goal: 'One-screen card payment.',
  limits: 'No new payment provider.',
  customerVoice: null,
};

describe('M1 · Plan Contract (T1.1)', () => {
  it('loads pre-M1 boards with empty Plan Contract sections and drafting status', () => {
    const doc = createEpicDoc(legacyBrief);
    const s = readEpic(doc);
    expect(s.epic?.problem).toBe(legacyBrief.problem);
    expect(s.epic?.goal).toBe(legacyBrief.goal);
    expect(s.epic?.limits).toBe(legacyBrief.limits);
    expect(s.epic?.approach).toBeUndefined();
    expect(s.epic?.commitment).toBeUndefined();
    expect(hasPlanContract(s.epic)).toBe(false);

    const status = planStatus(s);
    expect(status.status).toBe('drafting');
    expect(status.next).toBe('Plan not agreed yet');

    const checklist = planChecklist(s.epic);
    expect(checklist.filledCount).toBe(3);
    expect(checklist.totalCount).toBe(9);
    expect(checklist.missing.map((m) => m.key)).toEqual([
      'successCriteria',
      'context',
      'scopeIn',
      'approach',
      'uncertainty',
      'commitment',
    ]);
  });

  it('stores all Plan Contract fields, commitment period + responsible, and appends to epicHistory', () => {
    const doc = createEpicDoc(legacyBrief);
    setEpic(doc, {
      problem: 'Paying takes three pages.',
      goal: 'One-screen card payment.',
      successCriteria: '- [req] Conversion increases by 10%',
      context: '- [fact] Current flow has 3 redirects (source: audit.md)',
      scopeIn: '- Card payment form\n- Guest email receipt',
      limits: '- No new payment provider',
      approach: '- [inference] Inline card form on cart screen',
      uncertainty: '- 3-D Secure popup vs redirect (source: thread #2)',
      commitment: {
        start: '2026-01-05',
        end: '2026-01-30',
        period: 'Sprint 4',
        responsible: 'Dewi & Arif',
      },
      by: 'Dewi',
      byAgent: false,
      at: 100,
    });

    const s = readEpic(doc);
    expect(hasPlanContract(s.epic)).toBe(true);
    expect(s.epic?.successCriteria).toContain('Conversion increases');
    expect(s.epic?.commitment).toEqual({
      start: '2026-01-05',
      end: '2026-01-30',
      period: 'Sprint 4',
      responsible: 'Dewi & Arif',
    });

    const checklist = planChecklist(s.epic);
    expect(checklist.filledCount).toBe(9);
    expect(checklist.missing).toEqual([]);

    const hist = epicHistory(s);
    expect(hist).toHaveLength(1);
    expect(hist[0]!.by).toBe('Dewi');
    expect(hist[0]!.byAgent).toBe(false);
    expect(hist[0]!.epic.approach).toBe('- [inference] Inline card form on cart screen');
  });

  it('requires a reason for "Not applicable" in the deterministic plan checklist', () => {
    const doc = createEpicDoc({
      ...legacyBrief,
      uncertainty: 'N/A',
      context: 'Not applicable — greenfield prototype.',
    });
    const checklist = planChecklist(readEpic(doc).epic);
    const uncertainty = checklist.items.find((i) => i.key === 'uncertainty')!;
    const context = checklist.items.find((i) => i.key === 'context')!;
    expect(uncertainty.filled).toBe(false);
    expect(uncertainty.needsReason).toBe(true);
    expect(context.filled).toBe(true);
    expect(context.needsReason).toBeUndefined();
  });
});

describe('M1 · Minimal provenance tags (T1.2)', () => {
  it('parses and formats leading tags and trailing sources (U9)', () => {
    const cases = [
      {
        raw: '[fact] Current API is REST (source: tech-spec.md)',
        parsed: { kind: 'fact', text: 'Current API is REST', source: 'tech-spec.md' },
        formatted: '[fact] Current API is REST (source: tech-spec.md)',
      },
      {
        raw: '[req] Guests receive email receipts (source: thread #3)',
        parsed: { kind: 'requirement', text: 'Guests receive email receipts', source: 'thread #3' },
        formatted: '[req] Guests receive email receipts (source: thread #3)',
      },
      {
        raw: '[requirement] Supports mobile screens',
        parsed: { kind: 'requirement', text: 'Supports mobile screens', source: null },
        formatted: '[req] Supports mobile screens',
      },
      {
        raw: '[decision] Keep existing provider (source: https://example.com/adr-1)',
        parsed: { kind: 'decision', text: 'Keep existing provider', source: 'https://example.com/adr-1' },
        formatted: '[decision] Keep existing provider (source: https://example.com/adr-1)',
      },
      {
        raw: '[inference] Latency stays under 200ms',
        parsed: { kind: 'inference', text: 'Latency stays under 200ms', source: null },
        formatted: '[inference] Latency stays under 200ms',
      },
      {
        raw: 'Plain untagged item',
        parsed: { kind: null, text: 'Plain untagged item', source: null },
        formatted: 'Plain untagged item',
      },
    ] as const;

    for (const c of cases) {
      expect(parseProvenanceItem(c.raw)).toEqual(c.parsed);
      expect(formatProvenanceItem(c.parsed)).toBe(c.formatted);
    }
  });

  it('changes provenance kind while preserving text and source', () => {
    const raw = '[inference] Guests need a receipt (source: spec.md)';
    expect(setProvenanceKind(raw, 'fact')).toBe('[fact] Guests need a receipt (source: spec.md)');
    expect(setProvenanceKind(raw, 'requirement')).toBe('[req] Guests need a receipt (source: spec.md)');
    expect(setProvenanceKind(raw, null)).toBe('Guests need a receipt (source: spec.md)');
  });

  it('classifies source references into url, thread, or attachment', () => {
    expect(parseSourceRef('https://example.com/prd')).toEqual({ kind: 'url', url: 'https://example.com/prd' });
    expect(parseSourceRef('thread #4')).toEqual({ kind: 'thread', number: 4 });
    expect(parseSourceRef('brief-attachments/spec.md')).toEqual({ kind: 'attachment', name: 'spec.md' });
    expect(parseSourceRef('audit.md')).toEqual({ kind: 'attachment', name: 'audit.md' });
  });

  it('tags untagged agent items as inference while preserving existing human untagged items', () => {
    const existing = ['Human untagged note'];
    const incoming = ['Human untagged note', 'Agent new item', '[req] Tagged item'];
    expect(tagUntaggedAgentListItems(incoming, existing)).toEqual([
      'Human untagged note',
      '[inference] Agent new item',
      '[req] Tagged item',
    ]);

    const md = '- Existing note\n- New agent bullet\n- [req] Explicit req';
    expect(tagUntaggedAgentMarkdownListItems(md, '- Existing note')).toBe(
      '- Existing note\n- [inference] New agent bullet\n- [req] Explicit req',
    );
  });

  it('flags agent attempts to add or promote items to fact or decision, but allows keeping existing ones', () => {
    const existing = ['[fact] Existing fact', '[inference] Draft assumption'];
    const allowed = ['[fact] Existing fact', '[inference] Draft assumption', '[req] New requirement'];
    expect(findDisallowedAgentProvenance(allowed, existing)).toEqual([]);

    const promoted = ['[fact] Existing fact', '[fact] Draft assumption', '[decision] Picked option A'];
    expect(findDisallowedAgentProvenance(promoted, existing)).toEqual([
      '[fact] Draft assumption',
      '[decision] Picked option A',
    ]);

    expect(extractMarkdownListItems('Intro\n- [fact] One\n2. [req] Two')).toEqual(['[fact] One', '[req] Two']);
    expect(updateMarkdownListItemKind('- [inference] One\n- [req] Two', 0, 'fact')).toBe(
      '- [fact] One\n- [req] Two',
    );
  });
});

describe('M1 · Dual plan approval and Still OK diff (T1.3)', () => {
  it('requires BOTH product and engineering approvals to reach agreed', () => {
    const doc = createEpicDoc(legacyBrief);
    setEpic(doc, { approach: 'Single-page card form', by: 'Dewi', byAgent: false, at: 10 });
    expect(planStatus(readEpic(doc)).status).toBe('in-review');

    // Product approves -> still in-review
    approvePlan(doc, { side: 'product', person: 'Dewi', at: 20 });
    let st = planStatus(readEpic(doc));
    expect(st.status).toBe('in-review');
    expect(st.approvals.product?.person).toBe('Dewi');
    expect(st.approvals.engineering).toBeNull();
    expect(st.next).toBe('Waiting on engineering');

    // Engineering approves -> agreed
    approvePlan(doc, { side: 'engineering', person: 'Arif', at: 30 });
    st = planStatus(readEpic(doc));
    expect(st.status).toBe('agreed');
    expect(st.approvals.product?.person).toBe('Dewi');
    expect(st.approvals.engineering?.person).toBe('Arif');
    expect(st.next).toBe('Plan agreed');
  });

  it('makes both approvals stale when Approach changes, and produces a Still OK diff from history', () => {
    const doc = createEpicDoc(legacyBrief);
    setEpic(doc, { approach: 'Inline form', by: 'Dewi', byAgent: false, at: 10 });
    const pApp = approvePlan(doc, { side: 'product', person: 'Dewi', at: 20 });
    const eApp = approvePlan(doc, { side: 'engineering', person: 'Arif', at: 30 });

    setEpic(doc, { approach: 'Hosted iframe form', by: 'Arif', byAgent: false, at: 40 });
    const s = readEpic(doc);

    expect(approvalValid(s, pApp)).toBe(false);
    expect(approvalValid(s, eApp)).toBe(false);
    expect(staleApprovals(s, PLAN_APPROVAL_TARGET)).toHaveLength(2);
    expect(planStatus(s).status).toBe('in-review');

    const diff = stillOkPlanDiff(s, pApp);
    expect(diff).toEqual([
      { field: 'approach', label: 'Approach', before: 'Inline form', after: 'Hosted iframe form' },
    ]);
  });

  it('does NOT invalidate plan approvals when customer voice, status, or attachments change', () => {
    const doc = createEpicDoc(legacyBrief);
    setEpic(doc, { approach: 'Inline form', by: 'Dewi', byAgent: false, at: 10 });
    const hashBefore = planHash(readEpic(doc).epic!);
    approvePlan(doc, { side: 'product', person: 'Dewi', at: 20 });
    approvePlan(doc, { side: 'engineering', person: 'Arif', at: 30 });

    setCustomerVoice(doc, { text: 'Enterprise buyers ask for receipts.', by: 'Sari', at: 40 }, { by: 'Sari' });
    setEpic(doc, { status: 'On track', by: 'Dewi', byAgent: false, at: 50 });
    addAttachment(doc, {
      target: 'epic',
      name: 'notes.md',
      mime: 'text/markdown',
      size: 5,
      encoding: 'utf8',
      content: 'hello',
      addedBy: 'Sari',
      byAgent: false,
      addedAt: 60,
    });

    const s = readEpic(doc);
    expect(planHash(s.epic!)).toBe(hashBefore);
    expect(planStatus(s).status).toBe('agreed');
  });

  it('refuses sales approval via can() and asks both product and engineering in needsYou', () => {
    const doc = createEpicDoc(legacyBrief);
    setEpic(doc, { approach: 'Inline form', by: 'Dewi', byAgent: false, at: 10 });
    const s = readEpic(doc);

    expect(can('approve', { person: 'Sari', side: 'sales', hasAgent: false }, { ...s, side: 'product' }).ok).toBe(false);
    expect(can('approve', { person: 'Dewi', side: 'product', hasAgent: true }, { ...s, side: 'engineering' }).ok).toBe(false);
    expect(can('approve', { person: 'Dewi', side: 'product', hasAgent: true }, { ...s, side: 'product' }).ok).toBe(true);
    expect(canApprovePlan(s).ok).toBe(true);

    // Needs you asks BOTH product and engineering, never sales
    expect(needsYou(s, { person: 'Dewi', side: 'product' })).toEqual([
      { kind: 'approve-plan', label: 'Approve the plan' },
    ]);
    expect(needsYou(s, { person: 'Arif', side: 'engineering' })).toEqual([
      { kind: 'approve-plan', label: 'Approve the plan' },
    ]);
    expect(needsYou(s, { person: 'Sari', side: 'sales' })).toEqual([]);

    // Once product approves, product is no longer asked, engineering still is
    approvePlan(doc, { side: 'product', person: 'Dewi', at: 20 });
    const s2 = readEpic(doc);
    expect(needsYou(s2, { person: 'Dewi', side: 'product' })).toEqual([]);
    expect(needsYou(s2, { person: 'Arif', side: 'engineering' })).toEqual([
      { kind: 'approve-plan', label: 'Approve the plan' },
    ]);
  });
});
