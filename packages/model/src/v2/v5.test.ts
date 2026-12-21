import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { membersMap } from '../people';
import { isPersonSide, isQa, PERSON_SIDES, SIDE_LABEL } from '../roles';
import { addAttachment, updateAttachmentContent } from './attachments';
import { createEpicDoc, readEpic, v5History } from './maps';
import {
  acceptProposal,
  adoptDraftAsBrief,
  agreePart,
  agreePlan,
  answerQuestion,
  assumeQuestion,
  BRIEF_SECTIONS,
  storyRepeatedOpenings,
  briefItems,
  briefMarkdown,
  briefSourceNames,
  canAgreePart,
  checkSource,
  confirmSection,
  dismissProposal,
  editSection,
  forYou,
  parseBriefMarkdown,
  partStatus,
  PLAN_PARTS,
  planStatusV5,
  proposeFromDraft,
  raiseQuestion,
  requestStoryUpdate,
  roleOf,
  sectionStatus,
  sources,
  stories,
  storyStatus,
  uncheckSource,
  v5State,
  type SectionId,
} from './v5';

const SAMPLE_DRAFT_V1 = `# Planning pipeline

## 1. Summary
Everyone who opens the Epic sees all work waiting for them.

## 2. Problem and why now
People miss pending reviews across tabs.

## 3. Outcome and who it's for
Product, Engineering, and QA see their exact queue.

## 4. User experience and flows
One For you drawer with direct links.

## 5. Technical approach
Derive queue from the Yjs snapshot on every render.

## 6. Scope and exclusions
In: For you drawer and badge.
Out: Email notifications.

## 7. Success criteria (expectations)
Badge count equals row count for all roles.

## 8. Timeline / when
Target: Friday 26 Dec.

## 9. Assumptions
Badge updates synchronously in browser.

## 10. Open questions

## 11. Sources
- notes.md
`;

function addPerson(doc: Y.Doc, name: string, side: 'product' | 'engineering' | 'qa' | 'sales', pk = `pk-${name}`) {
  membersMap(doc).set(pk, {
    pk,
    name,
    side,
    kind: 'browser',
    by: null,
    at: 1,
    sig: 'sig',
  });
}

function setupBoard() {
  const doc = createEpicDoc({
    title: 'Planning pipeline',
    problem: 'People miss reviews.',
    goal: 'Unified queue.',
    limits: 'No emails.',
    customerVoice: null,
  });
  addPerson(doc, 'Ines', 'product');
  addPerson(doc, 'Theo', 'engineering');
  addPerson(doc, 'Lena', 'qa');
  addPerson(doc, 'Sam', 'sales');
  return doc;
}

function attachDraft(doc: Y.Doc, name: string, content: string, addedBy = 'Ines', at = 10) {
  return addAttachment(doc, {
    target: 'epic',
    name,
    size: content.length,
    encoding: 'utf8',
    content,
    addedBy,
    byAgent: true,
    addedAt: at,
  });
}

function confirmAllSections(doc: Y.Doc, at = 100) {
  for (const def of BRIEF_SECTIONS) {
    if (!def.owner) continue;
    const person = def.owner === 'product' ? 'Ines' : def.owner === 'engineering' ? 'Theo' : 'Lena';
    expect(confirmSection(doc, { section: def.id, person, role: def.owner, at })).toBe(true);
  }
}

function countTransactions(doc: Y.Doc, fn: () => void): number {
  let count = 0;
  const on = () => count++;
  doc.on('afterTransaction', on);
  fn();
  doc.off('afterTransaction', on);
  return count;
}

describe('v5 roles', () => {
  it('supports qa in PersonSide, PERSON_SIDES, SIDE_LABEL and roleOf', () => {
    expect(PERSON_SIDES).toContain('qa');
    expect(isPersonSide('qa')).toBe(true);
    expect(SIDE_LABEL.qa).toBe('QA');
    expect(isQa({ side: 'qa' })).toBe(true);
    expect(isQa({ side: 'product' })).toBe(false);

    const doc = setupBoard();
    const state = readEpic(doc);
    expect(roleOf(state, 'Ines')).toBe('product');
    expect(roleOf(state, 'theo')).toBe('engineering');
    expect(roleOf(state, 'Lena')).toBe('qa');
    expect(roleOf(state, 'Sam')).toBeNull();
    expect(roleOf(state, 'Unknown')).toBeNull();
  });
});

describe('v5 adopt draft & markdown round trip', () => {
  it('adopts a first draft as Brief v1 in one transaction with history, and refuses a second adopt', () => {
    const doc = setupBoard();
    const draftId = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);

    let ok = false;
    const tx = countTransactions(doc, () => {
      ok = adoptDraftAsBrief(doc, { draft: draftId, by: 'Ines', at: 20 });
    });
    expect(ok).toBe(true);
    expect(tx).toBe(1);

    const state = readEpic(doc);
    const v5 = v5State(state);
    expect(v5.brief.version).toBe(1);
    expect(v5.brief.fromDraft).toBe(draftId);
    expect(v5.brief.sections.s1.text).toBe('Everyone who opens the Epic sees all work waiting for them.');
    expect(v5.brief.sections.s7.meaningVersion).toBe(1);

    // Owned sections start Draft; derived §10 and §11 have null status
    for (const def of BRIEF_SECTIONS) {
      expect(sectionStatus(state, def.id)).toBe(def.owner ? 'Draft' : null);
    }

    // History entry recorded
    const hist = v5History(state, 'brief');
    expect(hist).toHaveLength(1);
    expect(hist[0]!.action).toBe('adopt-draft');
    expect(hist[0]!.by).toBe('Ines');

    // Second adopt refused
    expect(adoptDraftAsBrief(doc, { draft: draftId, by: 'Ines', at: 21 })).toBe(false);
  });

  it('round-trips markdown via briefMarkdown and parseBriefMarkdown, including change markers and §10/§11', () => {
    const doc = setupBoard();
    const srcId = addAttachment(doc, {
      target: 'epic',
      name: 'research.md',
      size: 12,
      encoding: 'utf8',
      content: 'field notes!',
      addedBy: 'Ines',
      addedAt: 5,
    });
    checkSource(doc, { attachment: srcId, person: 'Lena', at: 6 });

    const draftId = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: draftId, by: 'Ines', at: 20 });
    raiseQuestion(doc, { section: 's4', text: 'Count each row or action?', by: 'Theo', at: 25 });

    const state = readEpic(doc);
    const md = briefMarkdown(state);
    expect(md).toContain('# Planning pipeline');
    expect(md).toContain('## 10. Open questions\n- [Blocks] §4 Count each row or action?');
    expect(md).toContain('## 11. Sources\n- research.md');

    const parsed = parseBriefMarkdown(md);
    for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] as SectionId[]) {
      expect(parsed[id]?.text).toBe(v5State(state).brief.sections[id].text);
    }

    // Parse change markers
    const withMarkers = parseBriefMarkdown(`# T
## 1. Summary
<!-- change: wording -->
Tweaked copy.
## 5. Technical approach
<!-- change: meaning -->
New architecture.
## 7. Success criteria (expectations)
Default meaning without marker.
`);
    expect(withMarkers.s1).toEqual({ text: 'Tweaked copy.', kind: 'wording' });
    expect(withMarkers.s5).toEqual({ text: 'New architecture.', kind: 'meaning' });
    expect(withMarkers.s7).toEqual({ text: 'Default meaning without marker.' });
  });

  it('briefSourceNames lists the sources the adopted draft used, not live checks', () => {
    const doc = createEpicDoc({ title: 'Planning pipeline', problem: '', goal: '', limits: '', customerVoice: null });
    expect(briefSourceNames(v5State(readEpic(doc)).brief)).toEqual([]);

    const draftId = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: draftId, by: 'Ines', at: 20 });
    // No source is Checked now, but the Brief was built from notes.md.
    expect(briefSourceNames(v5State(readEpic(doc)).brief)).toEqual(['notes.md']);

    const brief = v5State(readEpic(doc)).brief;
    const withText = (text: string) => ({ ...brief, sections: { ...brief.sections, s11: { ...brief.sections.s11, text } } });
    expect(briefSourceNames(withText('<!-- change: meaning -->\n- a.md\n* b.pdf\n1. c.png\n\nplain.md'))).toEqual([
      'a.md',
      'b.pdf',
      'c.png',
      'plain.md',
    ]);
    expect(briefSourceNames(withText('  \n'))).toEqual([]);
  });
});

describe('v5 proposals (propose, accept, dismiss)', () => {
  it('creates per-section proposals only for changed owned sections, refuses people not on the board, and avoids duplicates', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 20 });
    confirmAllSections(doc, 30);

    const v2Md = `# Planning pipeline
## 1. Summary
<!-- change: wording -->
Everyone opening the Epic sees all work waiting for them.

## 2. Problem and why now
People miss pending reviews across tabs.

## 5. Technical approach
Use an incremental selector over the Yjs snapshot.

## 10. Open questions
Ignored derived section.
`;
    const v2 = attachDraft(doc, 'workshop-brief-v2.md', v2Md, 'Theo', 40);
    const props = proposeFromDraft(doc, { draft: v2, at: 41 });
    expect(props).toHaveLength(2);
    expect(props.map((p) => [p.section, p.kind])).toEqual([
      ['s1', 'wording'],
      ['s5', 'meaning'],
    ]);

    // Calling proposeFromDraft again on the same draft creates no duplicates
    expect(proposeFromDraft(doc, { draft: v2, at: 42 })).toEqual([]);

    const s1Prop = props.find((p) => p.section === 's1')!;
    const s5Prop = props.find((p) => p.section === 's5')!;

    // Someone not on the board cannot accept or dismiss
    expect(acceptProposal(doc, { proposal: s1Prop.id, by: 'Nobody', at: 50 })).toBe(false);
    expect(dismissProposal(doc, { proposal: s5Prop.id, by: 'Nobody', at: 50 })).toBe(false);

    // Product accepts wording proposal -> version bumps, §1 stays Confirmed, meaningVersion unchanged
    expect(acceptProposal(doc, { proposal: s1Prop.id, by: 'Ines', at: 51 })).toBe(true);
    let state = readEpic(doc);
    expect(v5State(state).brief.version).toBe(2);
    expect(v5State(state).brief.sections.s1.meaningVersion).toBe(1);
    expect(sectionStatus(state, 's1')).toBe('Confirmed');

    // Engineering dismisses §5 proposal -> text and status unchanged
    expect(dismissProposal(doc, { proposal: s5Prop.id, by: 'Theo', at: 52 })).toBe(true);
    state = readEpic(doc);
    expect(v5State(state).brief.version).toBe(2);
    expect(sectionStatus(state, 's5')).toBe('Confirmed');
    expect(v5State(state).proposals.find((p) => p.id === s5Prop.id)?.state).toBe('dismissed');
  });
});

describe('v5 edit wording vs meaning & confirm -> Changed', () => {
  it('re-pins confirms and agreements on wordingOnly, invalidates on meaning, and ignores no-op edits', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });
    confirmAllSections(doc, 20);

    // Agree all 7 parts
    expect(agreePlan(doc, { side: 'product', person: 'Ines', at: 30 })).toHaveLength(7);
    expect(agreePlan(doc, { side: 'engineering', person: 'Theo', at: 31 })).toHaveLength(7);
    expect(planStatusV5(readEpic(doc))).toBe('Agreed');

    // No-op edit returns false and does not bump version
    expect(
      editSection(doc, {
        section: 's2',
        text: v5State(readEpic(doc)).brief.sections.s2.text,
        wordingOnly: false,
        by: 'Ines',
        at: 35,
      }),
    ).toBe(false);
    expect(v5State(readEpic(doc)).brief.version).toBe(1);

    // Non-owner cannot edit
    expect(editSection(doc, { section: 's2', text: 'Hacked', wordingOnly: false, by: 'Theo', at: 36 })).toBe(false);
    expect(editSection(doc, { section: 's10', text: 'Derived', wordingOnly: false, by: 'Ines', at: 36 })).toBe(false);

    // Wording-only edit to §2 -> version bumps to 2, meaningVersion stays 1, §2 stays Confirmed, Intention & Plan stay Agreed
    expect(
      editSection(doc, { section: 's2', text: 'People miss pending reviews across open tabs.', wordingOnly: true, by: 'Ines', at: 40 }),
    ).toBe(true);
    let state = readEpic(doc);
    expect(v5State(state).brief.version).toBe(2);
    expect(v5State(state).brief.sections.s2.meaningVersion).toBe(1);
    expect(sectionStatus(state, 's2')).toBe('Confirmed');
    expect(partStatus(state, 'intention').status).toBe('Agreed');
    expect(planStatusV5(state)).toBe('Agreed');

    // Meaning edit to §4 -> version bumps to 3, meaningVersion = 3, §4 becomes Changed, ONLY Context becomes Changed
    expect(
      editSection(doc, { section: 's4', text: 'Full-page For you view instead of a drawer.', wordingOnly: false, by: 'Ines', at: 50 }),
    ).toBe(true);
    state = readEpic(doc);
    expect(v5State(state).brief.version).toBe(3);
    expect(v5State(state).brief.sections.s4.meaningVersion).toBe(3);
    expect(sectionStatus(state, 's4')).toBe('Changed');
    expect(sectionStatus(state, 's1')).toBe('Confirmed');
    expect(partStatus(state, 'context').status).toBe('Changed');
    expect(partStatus(state, 'intention').status).toBe('Agreed');
    expect(planStatusV5(state)).toBe('Changed');

    // Wording-only edit while already Changed keeps it Changed
    expect(
      editSection(doc, { section: 's4', text: 'Full-page For you view rather than a drawer.', wordingOnly: true, by: 'Ines', at: 55 }),
    ).toBe(true);
    expect(sectionStatus(readEpic(doc), 's4')).toBe('Changed');

    // Re-confirm §4 and re-agree Context by both sides -> Plan Agreed again
    expect(confirmSection(doc, { section: 's4', person: 'Ines', role: 'product', at: 60, device: 'dev1', sig: 'sig1' })).toBe(true);
    expect(v5State(readEpic(doc)).confirms.find((c) => c.section === 's4')?.sig).toBe('sig1');
    expect(agreePart(doc, { part: 'context', side: 'product', person: 'Ines', at: 61 })).toBe(true);
    expect(partStatus(readEpic(doc), 'context').status).toBe('Changed'); // still needs engineering
    expect(agreePart(doc, { part: 'context', side: 'engineering', person: 'Theo', at: 62 })).toBe(true);
    expect(partStatus(readEpic(doc), 'context').status).toBe('Agreed');
    expect(planStatusV5(readEpic(doc))).toBe('Agreed');
  });

  it('lets anyone on the board confirm any owned section as their own side; never §10 / §11 or a spoofed role', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });

    // QA confirms an Engineering section
    expect(confirmSection(doc, { section: 's5', person: 'Lena', role: 'qa', at: 20 })).toBe(true);
    let state = readEpic(doc);
    expect(sectionStatus(state, 's5')).toBe('Confirmed');
    expect(v5State(state).confirms.find((c) => c.section === 's5')).toMatchObject({ person: 'Lena', role: 'qa' });
    // The owning side no longer sees "Confirm §5"; Lena gets no row for it either
    expect(forYou(state, 'Theo').some((r) => r.kind === 'confirm-section' && r.target.id === 's5')).toBe(false);
    expect(forYou(state, 'Lena').some((r) => r.kind === 'confirm-section' && r.target.id === 's5')).toBe(false);

    expect(confirmSection(doc, { section: 's7', person: 'Lena', role: 'qa', at: 21 })).toBe(true);
    // Sales and Product confirm other sides' sections
    expect(confirmSection(doc, { section: 's8', person: 'Sam', role: 'sales', at: 22 })).toBe(true);
    expect(confirmSection(doc, { section: 's1', person: 'Theo', role: 'engineering', at: 23 })).toBe(true);
    state = readEpic(doc);
    expect(sectionStatus(state, 's8')).toBe('Confirmed');
    expect(sectionStatus(state, 's1')).toBe('Confirmed');

    // Sections with no owner stay unconfirmable
    expect(confirmSection(doc, { section: 's10', person: 'Lena', role: 'qa', at: 24 })).toBe(false);
    expect(confirmSection(doc, { section: 's11', person: 'Ines', role: 'product', at: 24 })).toBe(false);
    // The role must be the confirmer's own side, and the person must be on the board
    expect(confirmSection(doc, { section: 's2', person: 'Lena', role: 'product', at: 25 })).toBe(false);
    expect(confirmSection(doc, { section: 's2', person: 'Nobody', role: 'product', at: 25 })).toBe(false);
    expect(sectionStatus(readEpic(doc), 's2')).toBe('Draft');
  });

  it('counts a confirm by another side for Plan agreement and For you', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });
    // Engineering's §5 is confirmed only by Lena (QA); Approach cites §5
    expect(canAgreePart(readEpic(doc), 'approach', 'engineering').ok).toBe(false);
    expect(confirmSection(doc, { section: 's5', person: 'Lena', role: 'qa', at: 20 })).toBe(true);
    expect(canAgreePart(readEpic(doc), 'approach', 'engineering').ok).toBe(true);
    // Every owned section confirmed by someone from another side
    for (const def of BRIEF_SECTIONS) {
      if (def.owner === null) continue;
      const by = def.owner === 'product' ? ['Theo', 'engineering'] : ['Ines', 'product'];
      confirmSection(doc, { section: def.id, person: by[0]!, role: by[1] as 'product' | 'engineering', at: 30 });
    }
    const state = readEpic(doc);
    expect(BRIEF_SECTIONS.filter((d) => d.owner !== null).every((d) => sectionStatus(state, d.id) === 'Confirmed')).toBe(true);
    for (const who of ['Ines', 'Theo', 'Lena']) {
      expect(forYou(state, who).filter((r) => r.kind === 'confirm-section')).toEqual([]);
    }
    expect(canAgreePart(state, 'intention', 'product').ok).toBe(true);
  });

  it('keeps Confirm rows in For you for the owning side only', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });
    const state = readEpic(doc);
    const confirmRows = (who: string) => forYou(state, who).filter((r) => r.kind === 'confirm-section').map((r) => r.target.id);
    expect(confirmRows('Lena')).toEqual(['s7']);
    expect(confirmRows('Theo')).toEqual(['s5', 's8']);
    expect(confirmRows('Sam')).toEqual([]);
  });

  it('lets Engineering accept a proposal on a Product section but not edit it directly', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });
    const before = v5State(readEpic(doc)).brief.sections.s1.text;
    expect(editSection(doc, { section: 's1', text: 'Theo rewrote the summary', wordingOnly: false, by: 'Theo', at: 20 })).toBe(false);
    expect(v5State(readEpic(doc)).brief.sections.s1.text).toBe(before);

    const v2Md = `# Planning pipeline
## 1. Summary
A new summary from the agent.

## 2. Problem and why now
Another problem from the agent.
`;
    const draft = attachDraft(doc, 'workshop-brief-v2.md', v2Md, 'Theo', 30);
    const props = proposeFromDraft(doc, { draft, at: 31 });
    const s1Prop = props.find((p) => p.section === 's1')!;
    const s2Prop = props.find((p) => p.section === 's2')!;
    // Owner side still sees the proposal in For you; the other side does not get a row
    expect(forYou(readEpic(doc), 'Ines').some((r) => r.kind === 'review-proposal' && r.target.id === 's1')).toBe(true);
    expect(forYou(readEpic(doc), 'Theo').some((r) => r.kind === 'review-proposal')).toBe(false);

    expect(acceptProposal(doc, { proposal: s1Prop.id, by: 'Theo', at: 40 })).toBe(true);
    let sec = v5State(readEpic(doc)).brief.sections.s1;
    expect(sec.text).toBe('A new summary from the agent.');
    expect(sec.editedBy).toBe('Theo');
    // QA and Sales may dismiss too
    expect(dismissProposal(doc, { proposal: s2Prop.id, by: 'Sam', at: 41 })).toBe(true);
    expect(v5State(readEpic(doc)).proposals.find((p) => p.id === s2Prop.id)?.state).toBe('dismissed');
    sec = v5State(readEpic(doc)).brief.sections.s1;
    expect(sec.text).toBe('A new summary from the agent.');
  });
});

describe('v5 questions (raise, assume, answer) & part agreement gating', () => {
  it('blocks agreement when cited sections are unconfirmed or Blocks items exist, and unblocks on assume or answer', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });

    // Unconfirmed sections block agreement
    expect(canAgreePart(readEpic(doc), 'outcome', 'product').ok).toBe(false);
    expect(agreePart(doc, { part: 'outcome', side: 'product', person: 'Ines', at: 15 })).toBe(false);

    confirmAllSections(doc, 20);
    expect(canAgreePart(readEpic(doc), 'context', 'product').ok).toBe(true);

    // Raise a Blocks question on §4 (Context)
    const qId = raiseQuestion(doc, { section: 's4', text: 'What does the badge count?', by: 'Lena', at: 25 });
    let state = readEpic(doc);
    const items = briefItems(state);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: qId, section: 's4', status: 'Blocks', assumption: null });

    // Blocks Context AND Uncertainty, but not Intention
    expect(canAgreePart(state, 'context', 'product').ok).toBe(false);
    expect(canAgreePart(state, 'uncertainty', 'product').ok).toBe(false);
    expect(canAgreePart(state, 'intention', 'product').ok).toBe(true);

    // Incomplete assumption refused
    expect(assumeQuestion(doc, { thread: qId, text: 'Each row once', owner: '  ', by: 'Ines', at: 30 })).toBe(false);
    expect(assumeQuestion(doc, { thread: qId, text: '', owner: 'Ines', by: 'Ines', at: 30 })).toBe(false);

    // Valid assumption moves item to Assumed and unblocks Context + Uncertainty
    expect(assumeQuestion(doc, { thread: qId, text: 'Each row once', owner: 'Ines', by: 'Ines', at: 31 })).toBe(true);
    state = readEpic(doc);
    expect(briefItems(state)[0]!.status).toBe('Assumed');
    expect(briefItems(state)[0]!.assumption?.owner).toBe('Ines');
    expect(canAgreePart(state, 'context', 'product').ok).toBe(true);
    expect(canAgreePart(state, 'uncertainty', 'product').ok).toBe(true);

    // Answering converts to decision with rejected options and clears assumption
    expect(
      answerQuestion(doc, {
        thread: qId,
        answer: 'Each action once',
        rejected: ['Each row once', 'Blocking actions only'],
        by: 'Ines',
        at: 35,
      }),
    ).toBe(true);
    state = readEpic(doc);
    const answered = briefItems(state)[0]!;
    expect(answered.status).toBe('Answered');
    expect(answered.assumption).toBeNull();
    expect(answered.thread.decision?.text).toBe('Each action once');
    expect(answered.thread.decision?.rejected).toEqual(['Each row once', 'Blocking actions only']);
  });

  it('invalidates first signature on meaning change between signatures, and marks agreed part Changed on new blocker', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });
    confirmAllSections(doc, 20);

    // Product agrees Context
    expect(agreePart(doc, { part: 'context', side: 'product', person: 'Ines', at: 30 })).toBe(true);
    expect(partStatus(readEpic(doc), 'context').status).toBe('Draft');

    // Meaning change to §4 before Engineering agrees
    editSection(doc, { section: 's4', text: 'Changed UX flow.', wordingOnly: false, by: 'Ines', at: 40 });
    confirmSection(doc, { section: 's4', person: 'Ines', role: 'product', at: 41 });

    // Engineering agrees -> still Changed (not Agreed) because Product's earlier signature is stale
    expect(agreePart(doc, { part: 'context', side: 'engineering', person: 'Theo', at: 42 })).toBe(true);
    expect(partStatus(readEpic(doc), 'context').status).toBe('Changed');

    // Product re-agrees -> Agreed!
    expect(agreePart(doc, { part: 'context', side: 'product', person: 'Ines', at: 43 })).toBe(true);
    expect(partStatus(readEpic(doc), 'context').status).toBe('Agreed');

    // Agree the rest
    agreePlan(doc, { side: 'product', person: 'Ines', at: 50 });
    agreePlan(doc, { side: 'engineering', person: 'Theo', at: 51 });
    expect(planStatusV5(readEpic(doc))).toBe('Agreed');

    // New blocker on §5 -> Approach and Uncertainty become Changed; Plan becomes Changed
    raiseQuestion(doc, { section: 's5', text: 'Does this scale?', by: 'Theo', at: 60 });
    const state = readEpic(doc);
    expect(partStatus(state, 'approach').status).toBe('Changed');
    expect(partStatus(state, 'uncertainty').status).toBe('Changed');
    expect(partStatus(state, 'intention').status).toBe('Agreed');
    expect(planStatusV5(state)).toBe('Changed');
  });
});

describe('v5 sources and story status', () => {
  it('tracks Checked / Not checked sources, excludes drafts/stories, and resets on content revision', () => {
    const doc = setupBoard();
    const srcId = addAttachment(doc, {
      target: 'epic',
      name: 'interview.md',
      size: 10,
      encoding: 'utf8',
      content: 'raw quotes',
      addedBy: 'Ines',
      addedAt: 5,
    });
    attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    addAttachment(doc, {
      target: 'epic',
      name: 'story-v1.md',
      size: 30,
      encoding: 'utf8',
      content: 'Based on Brief v1\n# Headline\n',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 15,
    });

    // Only interview.md is a Workshop source
    let list = sources(readEpic(doc));
    expect(list).toHaveLength(1);
    expect(list[0]!.file.id).toBe(srcId);
    expect(list[0]!.status).toBe('Not checked');

    expect(checkSource(doc, { attachment: srcId, person: 'Lena', at: 20 })).toBe(true);
    list = sources(readEpic(doc));
    expect(list[0]!.status).toBe('Checked');
    expect(list[0]!.check?.person).toBe('Lena');

    // Revision of content sends it back to Not checked
    updateAttachmentContent(doc, srcId, { content: 'updated quotes', size: 14, byAgent: true, addedAt: 25 });
    expect(sources(readEpic(doc))[0]!.status).toBe('Not checked');

    // Re-check and uncheck
    expect(checkSource(doc, { attachment: srcId, person: 'Theo', at: 30 })).toBe(true);
    expect(sources(readEpic(doc))[0]!.status).toBe('Checked');
    expect(uncheckSource(doc, { attachment: srcId, person: 'Theo', at: 31 })).toBe(true);
    expect(sources(readEpic(doc))[0]!.status).toBe('Not checked');
  });

  it('derives storyStatus from meaningVersion vs latest story basedOn, and restricts requestStoryUpdate to Product', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });

    expect(storyStatus(readEpic(doc))).toBeNull();

    addAttachment(doc, {
      target: 'epic',
      name: 'story-v1.md',
      size: 40,
      encoding: 'utf8',
      content: 'Based on Brief v1\n# Everyone sees their work\n',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 15,
    });

    expect(stories(readEpic(doc))).toHaveLength(1);
    expect(stories(readEpic(doc))[0]!.basedOn).toBe(1);
    expect(storyStatus(readEpic(doc))).toBe('Up to date');

    // Wording-only edit bumps Brief to v2, Story stays Up to date
    editSection(doc, { section: 's1', text: 'Everyone opening the Epic sees all work waiting.', wordingOnly: true, by: 'Ines', at: 20 });
    expect(v5State(readEpic(doc)).brief.version).toBe(2);
    expect(storyStatus(readEpic(doc))).toBe('Up to date');

    // Meaning edit bumps Brief to v3 and meaningVersion to 3 -> Story Out of date
    editSection(doc, { section: 's2', text: 'Teams lose track of blockers across tools.', wordingOnly: false, by: 'Ines', at: 30 });
    expect(storyStatus(readEpic(doc))).toBe('Out of date');

    // Only Product can requestStoryUpdate
    expect(requestStoryUpdate(doc, { by: 'Theo', at: 35 })).toBe('');
    expect(requestStoryUpdate(doc, { by: 'Lena', at: 35 })).toBe('');
    const reqId = requestStoryUpdate(doc, { by: 'Ines', at: 36 });
    expect(reqId).not.toBe('');
    expect(v5State(readEpic(doc)).storyRequests).toHaveLength(1);
    expect(v5State(readEpic(doc)).storyRequests[0]!.briefVersion).toBe(3);

    // New story-v2.md based on Brief v3 returns Story to Up to date
    addAttachment(doc, {
      target: 'epic',
      name: 'story-v2.md',
      size: 40,
      encoding: 'utf8',
      content: 'Based on Brief v3\n# Teams track every blocker\n',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 40,
    });
    expect(stories(readEpic(doc))[0]!.version).toBe(2);
    expect(storyStatus(readEpic(doc))).toBe('Up to date');
  });
});

describe('v5 forYou per role & Yjs sync', () => {
  it('returns role-scoped rows for Product, Engineering, and QA', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });

    let state = readEpic(doc);
    // Product owns 6 sections (s1,s2,s3,s4,s6,s9), Engineering owns 2 (s5,s8), QA owns 1 (s7)
    expect(forYou(state, 'Ines').filter((r) => r.kind === 'confirm-section')).toHaveLength(6);
    expect(forYou(state, 'Theo').filter((r) => r.kind === 'confirm-section')).toHaveLength(2);
    expect(forYou(state, 'Lena').filter((r) => r.kind === 'confirm-section')).toHaveLength(1);
    expect(forYou(state, 'Sam')).toEqual([]);

    // Confirm all sections -> Product and Engineering see 'agree-plan', QA sees nothing
    confirmAllSections(doc, 20);
    state = readEpic(doc);
    expect(forYou(state, 'Ines')).toEqual([
      { kind: 'agree-plan', text: 'Plan agreement waiting on you', target: { page: 'plan' } },
    ]);
    expect(forYou(state, 'Theo')).toEqual([
      { kind: 'agree-plan', text: 'Plan agreement waiting on you', target: { page: 'plan' } },
    ]);
    expect(forYou(state, 'Lena')).toEqual([]);

    // Add story v1, agree plan, then meaning-edit §4 -> Product sees confirm-section + update-story, Theo sees nothing yet until §4 confirmed
    addAttachment(doc, {
      target: 'epic',
      name: 'story-v1.md',
      size: 30,
      encoding: 'utf8',
      content: 'Based on Brief v1\n# Story\n',
      addedBy: 'Ines',
      byAgent: true,
      addedAt: 25,
    });
    agreePlan(doc, { side: 'product', person: 'Ines', at: 30 });
    agreePlan(doc, { side: 'engineering', person: 'Theo', at: 31 });
    editSection(doc, { section: 's4', text: 'New UX.', wordingOnly: false, by: 'Ines', at: 40 });

    state = readEpic(doc);
    expect(forYou(state, 'Ines').map((r) => r.kind)).toEqual(['confirm-section', 'update-story']);
    expect(forYou(state, 'Theo')).toEqual([]); // §4 not confirmed yet, and Theo is not Product
    expect(forYou(state, 'Lena')).toEqual([]);

    // Confirm §4 -> both Product and Engineering see re-agree row for Context
    confirmSection(doc, { section: 's4', person: 'Ines', role: 'product', at: 45 });
    state = readEpic(doc);
    expect(forYou(state, 'Theo')).toEqual([
      { kind: 'agree-part', text: '1 changed dimension to re-agree', target: { page: 'plan', id: 'context' } },
    ]);
  });

  it('one Plan row with the ready count when some dimensions are held', () => {
    const doc = setupBoard();
    const v1 = attachDraft(doc, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(doc, { draft: v1, by: 'Ines', at: 10 });
    confirmAllSections(doc, 20);
    // A Blocks item on §5 holds Approach + Uncertainty: one Plan row with the ready count, no per-dimension rows
    const q = raiseQuestion(doc, { section: 's5', text: 'Which store holds the count?', by: 'Lena', at: 21 });
    const state = readEpic(doc);
    expect(forYou(state, 'Ines')).toEqual([
      { kind: 'agree-plan', text: 'Agree the Plan (5 of 7 ready)', target: { page: 'plan' } },
    ]);
    expect(forYou(state, 'Theo')).toEqual([
      { kind: 'answer-question', text: 'Answer: Which store holds the count?', target: { page: 'plan', id: q } },
      { kind: 'agree-plan', text: 'Agree the Plan (5 of 7 ready)', target: { page: 'plan' } },
    ]);
    // After the partial agree, the row counts only what Product still has to sign
    expect(agreePlan(doc, { side: 'product', person: 'Ines', at: 22 })).toHaveLength(5);
    expect(forYou(readEpic(doc), 'Ines')).toEqual([]);
    assumeQuestion(doc, { thread: q, text: 'Postgres', owner: 'Theo', by: 'Theo', at: 23 });
    expect(forYou(readEpic(doc), 'Ines')).toEqual([
      { kind: 'agree-plan', text: 'Agree the Plan (2 of 2 ready)', target: { page: 'plan' } },
    ]);
  });

  it('syncs all v5 state cleanly between two Yjs docs', () => {
    const docA = setupBoard();
    const v1 = attachDraft(docA, 'workshop-brief-v1.md', SAMPLE_DRAFT_V1);
    adoptDraftAsBrief(docA, { draft: v1, by: 'Ines', at: 10 });
    confirmAllSections(docA, 20);
    agreePlan(docA, { side: 'product', person: 'Ines', at: 30 });
    agreePlan(docA, { side: 'engineering', person: 'Theo', at: 31 });

    const docB = new Y.Doc();
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    const stateB = readEpic(docB);
    expect(v5State(stateB).brief.version).toBe(1);
    expect(planStatusV5(stateB)).toBe('Agreed');
    expect(PLAN_PARTS.every((p) => partStatus(stateB, p.id).status === 'Agreed')).toBe(true);
  });
});

describe('storyRepeatedOpenings', () => {
  const story = (...body: string[]) =>
    ['Based on Brief v2', '# Theo sees every open question in one place', '', ...body].join('\n');

  it('flags the today and after beats starting with the same clause', () => {
    const md = story(
      'At 9:10 on Monday Theo opens the Epic and scrolls through three chats.',
      '',
      '![Board today](board-today.png)',
      '*Three chats, no list*',
      '',
      'At 9:10 on Monday, Theo opens the Epic and sees one list.',
      '',
      'Launch is in two weeks.',
    );
    expect(storyRepeatedOpenings(md)).toEqual([
      {
        opening: 'at 910 on monday theo opens',
        sentences: [
          'At 9:10 on Monday Theo opens the Epic and scrolls through three chats.',
          'At 9:10 on Monday, Theo opens the Epic and sees one list.',
        ],
      },
    ]);
  });

  it('flags repeated sentences inside one paragraph and ignores case and punctuation', () => {
    const md = story('Theo reads the list twice today. THEO READS THE LIST — twice, today, again! Done.');
    const result = storyRepeatedOpenings(md);
    expect(result).toHaveLength(1);
    expect(result[0]!.sentences).toHaveLength(2);
  });

  it('returns nothing for a story whose sentences all start differently', () => {
    const md = story(
      'At 9:10 on Monday Theo opens the Epic and scrolls through three chats.',
      '',
      'Now the same Monday starts with one list of open questions.',
      '',
      'Launch is in two weeks.',
    );
    expect(storyRepeatedOpenings(md)).toEqual([]);
  });

  it('ignores the headline, the Based on line, captions and short sentences', () => {
    const md = [
      'Based on Brief v2',
      '# Theo sees every open question',
      '',
      'Theo sees every open question in one place.',
      '*Theo sees every open question*',
      '',
      'Not yet. Not yet.',
    ].join('\n');
    expect(storyRepeatedOpenings(md)).toEqual([]);
    expect(storyRepeatedOpenings('')).toEqual([]);
  });
});
