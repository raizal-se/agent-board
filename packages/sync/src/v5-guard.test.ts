import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { devicePk, newDeviceKey, type DeviceKey } from './device';
import { approve as approveMember, makeRoot, MemberList, revoke as revokeMember, rootOf } from './members';
import { autoSignV5, checkV5, guardV5, signV5 } from './v5-guard';
import { RemoteOrigin } from './yjs-sync';

const TEXT: Record<v2.SectionId, string> = {
  s1: 'Summary text',
  s2: 'Problem text',
  s3: 'Outcome text',
  s4: 'Flows text',
  s5: 'Technical approach text',
  s6: 'Scope text',
  s7: 'Success text',
  s8: 'Timeline text',
  s9: 'Assumptions text',
  s10: '',
  s11: '',
};

/** A board with Ines (product, browser + CLI), Theo (engineering), Lena (qa) and a Brief v1 (unsigned baseline). */
function setupBoard(o: { brief?: boolean } = {}) {
  const doc = v2.createEpicDoc(
    { title: 'Planning', problem: 'p', goal: 'g', limits: 'l', customerVoice: null },
    { id: 'epic-5' },
  );
  const ines = newDeviceKey();
  const inesCli = newDeviceKey();
  const theo = newDeviceKey();
  const lena = newDeviceKey();
  makeRoot(doc, ines, { name: 'Ines', side: 'product', kind: 'browser' }, 1);
  approveMember(doc, ines, { pk: devicePk(inesCli), name: 'Ines', side: 'product', kind: 'cli' }, 2);
  approveMember(doc, ines, { pk: devicePk(theo), name: 'Theo', side: 'engineering', kind: 'browser' }, 3);
  approveMember(doc, ines, { pk: devicePk(lena), name: 'Lena', side: 'qa', kind: 'browser' }, 4);
  if (o.brief !== false) writeBrief(doc);
  return { doc, ines, inesCli, theo, lena };
}

/** Brief v1 adopted by Ines, as the pre-signing model wrote it (unsigned). */
function writeBrief(doc: Y.Doc) {
  doc.transact(() => {
    const b = v2.v5BriefMap(doc);
    b.set('version', 1);
    b.set('fromDraft', 'att-1');
    for (const def of v2.BRIEF_SECTIONS) {
      b.set(def.id, { id: def.id, text: TEXT[def.id], meaningVersion: 1, editedBy: 'Ines', editedAt: 10 });
    }
  });
}

function peer(src: Y.Doc): Y.Doc {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(src));
  return copy;
}

function guarded(src: Y.Doc, legacyBefore?: number) {
  const doc = peer(src);
  const list = new MemberList(doc, () => rootOf(doc));
  const stop = guardV5(doc, list, { legacyBefore });
  return { doc, list, stop };
}

/** Remote delta from `from` into `to` (tr.local = false on `to`). */
function syncOneWay(from: Y.Doc, to: Y.Doc) {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));
}

function signedPeer(src: Y.Doc, device: DeviceKey, name: string, kind: 'browser' | 'cli' = 'browser') {
  const doc = peer(src);
  autoSignV5(doc, { device, name, kind });
  return doc;
}

const confirmOf = (doc: Y.Doc, section: v2.SectionId) => v2.v5ConfirmsMap(doc).get(section);

describe('signV5 and checkV5', () => {
  it('accepts a confirm signed by the owning side and refuses impersonation, a role that is not the signer’s side and unknown devices', () => {
    const { doc, ines, theo } = setupBoard();
    const list = new MemberList(doc, () => rootOf(doc));
    const base = { section: 's5' as const, role: 'engineering' as const, at: 20, briefVersion: 1, hash: v2.sectionHash(TEXT.s5) };

    const good = signV5(doc, theo, 'confirm', 's5', { ...base, person: 'Theo' });
    expect(checkV5(doc, list, 'confirm', 's5', good)).toBe(true);
    // Bound to its key: the same record under another section fails.
    expect(checkV5(doc, list, 'confirm', 's8', good)).toBe(false);
    // Tampered person after signing fails.
    expect(checkV5(doc, list, 'confirm', 's5', { ...good, person: 'Ines' })).toBe(false);
    // Ines (product) signing as Theo: impersonation.
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, ines, 'confirm', 's5', { ...base, person: 'Theo' }))).toBe(false);
    // Ines (product) confirming an engineering section as herself but claiming engineering: not her side.
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, ines, 'confirm', 's5', { ...base, person: 'Ines' }))).toBe(false);
    // Ines claiming the engineering role on a product-owned section: not her side.
    expect(checkV5(doc, list, 'confirm', 's1', signV5(doc, ines, 'confirm', 's1', { ...base, section: 's1', person: 'Ines' }))).toBe(false);
    // Unsigned is refused.
    expect(checkV5(doc, list, 'confirm', 's5', { ...base, person: 'Theo' })).toBe(false);
    // Unknown device: held (undefined).
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, newDeviceKey(), 'confirm', 's5', { ...base, person: 'Theo' }))).toBeUndefined();
    // Revoked device fails.
    revokeMember(doc, ines, devicePk(theo), 30);
    expect(checkV5(doc, list, 'confirm', 's5', good)).toBe(false);
  });

  it('any side confirms any owned section with its own side as the role; §10 / §11 never', () => {
    const { doc, ines, lena } = setupBoard();
    const list = new MemberList(doc, () => rootOf(doc));
    const base = { at: 20, briefVersion: 1 };
    // Lena (QA) confirms the engineering-owned §5 as QA.
    const lenaS5 = signV5(doc, lena, 'confirm', 's5', { ...base, section: 's5', person: 'Lena', role: 'qa', hash: v2.sectionHash(TEXT.s5) });
    expect(checkV5(doc, list, 'confirm', 's5', lenaS5)).toBe(true);
    // Ines (product) confirms §5 as Product.
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, ines, 'confirm', 's5', { ...base, section: 's5', person: 'Ines', role: 'product', hash: v2.sectionHash(TEXT.s5) }))).toBe(true);
    // Lena claiming Engineering: the role must be her own side.
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, lena, 'confirm', 's5', { ...base, section: 's5', person: 'Lena', role: 'engineering', hash: v2.sectionHash(TEXT.s5) }))).toBe(false);
    // Sections with no owner stay unconfirmable.
    expect(checkV5(doc, list, 'confirm', 's10', signV5(doc, lena, 'confirm', 's10', { ...base, section: 's10', person: 'Lena', role: 'qa', hash: v2.sectionHash('') }))).toBe(false);
  });

  it('agreements must match the signer side; story requests are Product only', () => {
    const { doc, ines, theo, lena } = setupBoard();
    const list = new MemberList(doc, () => rootOf(doc));
    const agr = { part: 'approach' as const, at: 20, briefVersion: 1, hash: 'x' };
    const eng = v2.partAgreementKey('approach', 'engineering');
    expect(checkV5(doc, list, 'agreement', eng, signV5(doc, theo, 'agreement', eng, { ...agr, side: 'engineering', person: 'Theo' }))).toBe(true);
    expect(checkV5(doc, list, 'agreement', eng, signV5(doc, ines, 'agreement', eng, { ...agr, side: 'engineering', person: 'Ines' }))).toBe(false);
    expect(checkV5(doc, list, 'agreement', eng, signV5(doc, lena, 'agreement', eng, { ...agr, side: 'engineering', person: 'Lena' }))).toBe(false);

    const req = { id: 'sreq-1', at: 21, briefVersion: 1 };
    expect(checkV5(doc, list, 'story-request', 'sreq-1', signV5(doc, ines, 'story-request', 'sreq-1', { ...req, by: 'Ines' }))).toBe(true);
    expect(checkV5(doc, list, 'story-request', 'sreq-1', signV5(doc, theo, 'story-request', 'sreq-1', { ...req, by: 'Theo' }))).toBe(false);
  });
});

describe('guardV5', () => {
  it('keeps a valid confirm made in the owner’s browser', () => {
    const { doc: base, theo } = setupBoard();
    const b = guarded(base);
    const theoDoc = signedPeer(base, theo, 'Theo');
    expect(v2.confirmSection(theoDoc, { section: 's5', person: 'Theo', role: 'engineering', at: 20 })).toBe(true);
    expect(confirmOf(theoDoc, 's5')?.sig).toBeTruthy();
    syncOneWay(theoDoc, b.doc);
    expect(confirmOf(b.doc, 's5')?.person).toBe('Theo');
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Confirmed');
  });

  it('puts back a forged confirm from the wrong side, an impersonated one and an unsigned one', () => {
    const { doc: base, ines } = setupBoard();
    const b = guarded(base);

    // Ines (product) writes a confirm for the engineering section in Theo's name, signed with her key.
    const forger = peer(base);
    const forged = signV5(forger, ines, 'confirm', 's5', { section: 's5', person: 'Theo', role: 'engineering', at: 20, briefVersion: 1, hash: v2.sectionHash(TEXT.s5) });
    v2.v5ConfirmsMap(forger).set('s5', forged);
    syncOneWay(forger, b.doc);
    expect(confirmOf(b.doc, 's5')).toBeUndefined();

    // As herself on the engineering section.
    const forger2 = peer(base);
    v2.v5ConfirmsMap(forger2).set('s5', signV5(forger2, ines, 'confirm', 's5', { section: 's5', person: 'Ines', role: 'engineering', at: 21, briefVersion: 1, hash: v2.sectionHash(TEXT.s5) }));
    syncOneWay(forger2, b.doc);
    expect(confirmOf(b.doc, 's5')).toBeUndefined();

    // Unsigned (the pre-signing model write, or devtools).
    const forger3 = peer(base);
    v2.v5ConfirmsMap(forger3).set('s5', { section: 's5', person: 'Theo', role: 'engineering', at: 22, briefVersion: 1, hash: v2.sectionHash(TEXT.s5) });
    syncOneWay(forger3, b.doc);
    expect(confirmOf(b.doc, 's5')).toBeUndefined();
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Draft');

    // The revert reaches the forger too.
    syncOneWay(b.doc, forger3);
    expect(confirmOf(forger3, 's5')).toBeUndefined();
  });

  it('refuses a confirm written by the agent through the CLI, and accepts the same person’s confirm from the local browser tab', () => {
    const { doc: base, inesCli } = setupBoard();
    const b = guarded(base);

    // The CLI process itself writes (agent reply / inbox): local transaction on a CLI device → not signed.
    const cli = signedPeer(base, inesCli, 'Ines', 'cli');
    expect(v2.confirmSection(cli, { section: 's1', person: 'Ines', role: 'product', at: 20 })).toBe(true);
    expect(confirmOf(cli, 's1')?.sig).toBeUndefined();
    syncOneWay(cli, b.doc);
    expect(confirmOf(b.doc, 's1')).toBeUndefined();

    // A CLI key signing a confirm for someone else is still impersonation.
    const cli2 = peer(base);
    v2.v5ConfirmsMap(cli2).set('s5', signV5(cli2, inesCli, 'confirm', 's5', { section: 's5', person: 'Theo', role: 'engineering', at: 21, briefVersion: 1, hash: v2.sectionHash(TEXT.s5) }));
    syncOneWay(cli2, b.doc);
    expect(confirmOf(b.doc, 's5')).toBeUndefined();

    // Ines's own browser tab on her CLI's local board (trusted local socket) → signed with the CLI key, accepted.
    const cli3 = signedPeer(base, inesCli, 'Ines', 'cli');
    const tab = peer(base);
    v2.confirmSection(tab, { section: 's1', person: 'Ines', role: 'product', at: 22 });
    Y.applyUpdate(cli3, Y.encodeStateAsUpdate(tab, Y.encodeStateVector(cli3)), new RemoteOrigin('tab-1', true));
    expect(confirmOf(cli3, 's1')?.device).toBe(devicePk(inesCli));
    const b2 = guarded(base);
    syncOneWay(cli3, b2.doc);
    expect(confirmOf(b2.doc, 's1')?.person).toBe('Ines');
  });

  it('allows proposals from agents (not people-only)', () => {
    const { doc: base } = setupBoard();
    const b = guarded(base);
    const agent = peer(base);
    v2.v5ProposalsMap(agent).set('prop-1', { id: 'prop-1', section: 's5', text: 'New approach', kind: 'meaning', draft: 'att-2', by: 'Ines', at: 30, state: 'open' });
    syncOneWay(agent, b.doc);
    expect(v2.v5ProposalsMap(b.doc).get('prop-1')?.text).toBe('New approach');
  });

  it('accepts a wording edit that re-pins another person’s confirm, and refuses a forged re-pin after a meaning change', () => {
    const { doc: base, theo } = setupBoard();
    const b = guarded(base);
    const theoDoc = signedPeer(base, theo, 'Theo');
    v2.confirmSection(theoDoc, { section: 's5', person: 'Theo', role: 'engineering', at: 20 });
    syncOneWay(theoDoc, b.doc);

    // Theo edits his own section, wording only: his confirm is re-pinned and stays Confirmed.
    expect(v2.editSection(theoDoc, { section: 's5', text: 'Technical approach, reworded', wordingOnly: true, by: 'Theo', at: 30 })).toBe(true);
    syncOneWay(theoDoc, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe('Technical approach, reworded');
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Confirmed');

    // Meaning edit: Changed. A forged re-pin of the old confirm to the new hash is put back.
    syncOneWay(b.doc, theoDoc);
    v2.editSection(theoDoc, { section: 's5', text: 'A different approach', wordingOnly: false, by: 'Theo', at: 40 });
    syncOneWay(theoDoc, b.doc);
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Changed');
    const forger = peer(b.doc);
    const old = confirmOf(forger, 's5')!;
    v2.v5ConfirmsMap(forger).set('s5', { ...old, hash: v2.sectionHash('A different approach') });
    syncOneWay(forger, b.doc);
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Changed');
    expect(confirmOf(b.doc, 's5')?.hash).toBe(old.hash);
  });

  it('keeps a confirm by QA on an Engineering section', () => {
    const { doc: base, lena } = setupBoard();
    const b = guarded(base);
    const lenaDoc = signedPeer(base, lena, 'Lena');
    expect(v2.confirmSection(lenaDoc, { section: 's5', person: 'Lena', role: 'qa', at: 20 })).toBe(true);
    syncOneWay(lenaDoc, b.doc);
    expect(confirmOf(b.doc, 's5')).toMatchObject({ person: 'Lena', role: 'qa' });
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Confirmed');
  });

  it('keeps a Product section written by Engineering when it accepts a proposal, and puts back other non-owner writes', () => {
    const { doc: base, theo } = setupBoard();
    v2.v5ProposalsMap(base).set('prop-1', { id: 'prop-1', section: 's1', text: 'Agent summary', kind: 'meaning', draft: 'att-2', by: 'Ines', at: 30, state: 'open' });
    const b = guarded(base);

    // Theo (engineering) edits §1 directly to the proposal's text while it is still open: put back.
    const early = signedPeer(base, theo, 'Theo');
    v2.v5BriefMap(early).set('s1', { id: 's1', text: 'Agent summary', meaningVersion: 2, editedBy: 'Theo', editedAt: 39 });
    syncOneWay(early, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s1.text).toBe(TEXT.s1);

    // Theo accepts the proposal: the signed section is kept.
    const theoDoc = signedPeer(base, theo, 'Theo');
    // Theo's device has the put-back before he accepts (otherwise his write races it on clientID).
    syncOneWay(b.doc, theoDoc);
    expect(v2.acceptProposal(theoDoc, { proposal: 'prop-1', by: 'Theo', at: 40 })).toBe(true);
    expect((v2.v5BriefMap(theoDoc).get('s1') as { sig?: string }).sig).toBeTruthy();
    syncOneWay(theoDoc, b.doc);
    const s1 = v2.readV5State(b.doc).brief.sections.s1;
    expect(s1.text).toBe('Agent summary');
    expect(s1.editedBy).toBe('Theo');
    expect(v2.v5ProposalsMap(b.doc).get('prop-1')?.state).toBe('accepted');

    // A later direct edit by Theo to other text is put back.
    v2.v5BriefMap(theoDoc).set('s1', { id: 's1', text: 'Theo rewrote it', meaningVersion: 3, editedBy: 'Theo', editedAt: 50 });
    syncOneWay(theoDoc, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s1.text).toBe('Agent summary');
  });

  it('refuses a Brief section edit by someone outside the owning role', () => {
    const { doc: base, ines } = setupBoard();
    const b = guarded(base);
    const inesDoc = signedPeer(base, ines, 'Ines');
    // The model refuses it locally; a modified client writes it anyway.
    v2.v5BriefMap(inesDoc).set('s5', { id: 's5', text: 'Product rewrote engineering', meaningVersion: 2, editedBy: 'Ines', editedAt: 50 });
    v2.v5BriefMap(inesDoc).set('version', 2);
    expect((v2.v5BriefMap(inesDoc).get('s5') as { sig?: string }).sig).toBeTruthy();
    syncOneWay(inesDoc, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe(TEXT.s5);
    // Her own section is fine.
    v2.editSection(inesDoc, { section: 's1', text: 'New summary', wordingOnly: false, by: 'Ines', at: 51 });
    syncOneWay(inesDoc, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s1.text).toBe('New summary');
  });

  it('keeps unsigned v5 records already on the board when the guard starts (legacy boards)', () => {
    const { doc: base } = setupBoard();
    v2.confirmSection(base, { section: 's5', person: 'Theo', role: 'engineering', at: 20 });
    v2.agreePart(base, { part: 'intention', side: 'product', person: 'Ines', at: 21 });
    const b = guarded(base);
    expect(confirmOf(b.doc, 's5')?.sig).toBeUndefined();
    expect(confirmOf(b.doc, 's5')?.person).toBe('Theo');
    // A later re-pin of the legacy confirm by a wording edit still works.
    const editor = peer(b.doc);
    v2.editSection(editor, { section: 's5', text: 'Approach, reworded', wordingOnly: true, by: 'Theo', at: 30 });
    syncOneWay(editor, b.doc);
    expect(v2.sectionStatus(v2.readEpic(b.doc), 's5')).toBe('Confirmed');
  });

  it('a late legacy Brief is kept on a peer with no Brief; removing a legacy or signed confirm is put back', () => {
    const { doc: base, theo } = setupBoard({ brief: false });
    // A stale peer that has no Brief yet (left before the adopt).
    const stale = guarded(base);
    // The legacy (unsigned) Brief reaches it late, with an unsigned legacy confirm.
    const legacy = peer(base);
    writeBrief(legacy);
    v2.confirmSection(legacy, { section: 's5', person: 'Theo', role: 'engineering', at: 20 });
    syncOneWay(legacy, stale.doc);
    expect(v2.readV5State(stale.doc).brief.sections.s1.text).toBe(TEXT.s1);
    expect(confirmOf(stale.doc, 's5')).toBeUndefined();

    // A peer that holds the legacy confirm does not accept its removal: no model write deletes one.
    const holder = guarded(legacy);
    const remover0 = peer(legacy);
    v2.v5ConfirmsMap(remover0).delete('s5');
    syncOneWay(remover0, holder.doc);
    expect(confirmOf(holder.doc, 's5')?.person).toBe('Theo');

    // Same for a signed confirm.
    const theoDoc = signedPeer(holder.doc, theo, 'Theo');
    v2.confirmSection(theoDoc, { section: 's5', person: 'Theo', role: 'engineering', at: 30 });
    syncOneWay(theoDoc, holder.doc);
    const remover = peer(holder.doc);
    v2.v5ConfirmsMap(remover).delete('s5');
    syncOneWay(remover, holder.doc);
    expect(confirmOf(holder.doc, 's5')?.at).toBe(30);
  });

  it('a peer back online after the upgrade keeps unsigned records from before signing, not new ones', () => {
    const { doc: base } = setupBoard();
    const returning = guarded(base, 100);
    // Made by old-build tabs while this peer was away (before the cutoff), by members.
    const other = peer(base);
    v2.confirmSection(other, { section: 's5', person: 'Theo', role: 'engineering', at: 50 });
    v2.v5AgreementsMap(other).set(v2.partAgreementKey('intention', 'product'), { part: 'intention', side: 'product', person: 'Ines', at: 60, briefVersion: 1, hash: 'h' });
    // Unsigned after the cutoff, and unsigned under a stranger's name: still rejected.
    v2.confirmSection(other, { section: 's6', person: 'Theo', role: 'engineering', at: 150 });
    v2.confirmSection(other, { section: 's7', person: 'Mallory', role: 'product', at: 50 });
    syncOneWay(other, returning.doc);
    expect(confirmOf(returning.doc, 's5')?.person).toBe('Theo');
    expect(v2.v5AgreementsMap(returning.doc).size).toBe(1);
    expect(confirmOf(returning.doc, 's6')).toBeUndefined();
    expect(confirmOf(returning.doc, 's7')).toBeUndefined();
    // A legacy record already held can't be swapped for another unsigned one.
    const forger = peer(returning.doc);
    v2.confirmSection(forger, { section: 's5', person: 'Theo', role: 'engineering', at: 70 });
    syncOneWay(forger, returning.doc);
    expect(confirmOf(returning.doc, 's5')?.at).toBe(50);
  });

  it('puts back a delete-then-rewrite of another side’s Brief section, unsigned or signed', () => {
    const { doc: base, ines } = setupBoard();
    const b = guarded(base);

    // Unsigned (the agent through the CLI): delete §5, then write it again.
    const agent = peer(base);
    v2.v5BriefMap(agent).delete('s5');
    syncOneWay(agent, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe(TEXT.s5);
    syncOneWay(b.doc, agent);
    v2.v5BriefMap(agent).delete('s5');
    v2.v5BriefMap(agent).set('s5', { id: 's5', text: 'Agent rewrote it', meaningVersion: 1, editedBy: 'Ines', editedAt: 60 });
    syncOneWay(agent, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe(TEXT.s5);

    // Signed by Ines (product) on an engineering section: delete, then fill the "empty" slot.
    const inesDoc = peer(b.doc);
    v2.v5BriefMap(inesDoc).delete('s5');
    syncOneWay(inesDoc, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe(TEXT.s5);
    const inesDoc2 = peer(base);
    v2.v5BriefMap(inesDoc2).delete('s5');
    const rewrite = signV5(inesDoc2, ines, 'brief-section', 's5', { id: 's5', text: 'Product rewrote it', meaningVersion: 1, editedBy: 'Ines', editedAt: 61 });
    // The slot reads empty to a peer that accepted the delete; the Brief is adopted, so the fill is refused.
    const list = new MemberList(b.doc, () => rootOf(b.doc));
    expect(checkV5(b.doc, list, 'brief-section', 's5', rewrite, { prev: undefined, briefVersion: 1 })).toBe(false);
    expect(checkV5(b.doc, list, 'brief-section', 's5', rewrite, { prev: undefined, briefVersion: 0 })).toBe(true);
    // Nor may it replace the adopted section outside a whole adopt.
    const prevS5 = v2.v5BriefMap(b.doc).get('s5');
    expect(checkV5(b.doc, list, 'brief-section', 's5', rewrite, { prev: prevS5, briefVersion: 1 })).toBe(false);
    expect(checkV5(b.doc, list, 'brief-section', 's5', rewrite, { prev: prevS5, briefVersion: 1, wholeAdopt: true })).toBe(true);
    v2.v5BriefMap(inesDoc2).set('s5', rewrite);
    syncOneWay(inesDoc2, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe(TEXT.s5);
  });

  it('refuses an unsigned Brief fill on a board with no Brief when the name is not a member', () => {
    const { doc: base } = setupBoard({ brief: false });
    const b = guarded(base);
    const agent = peer(base);
    doc5Fill(agent, 'Mallory');
    syncOneWay(agent, b.doc);
    expect(v2.readV5State(b.doc).brief.sections.s5.text).toBe('');
    expect(v2.readV5State(b.doc).brief.sections.s1.text).toBe('');

    // The same late legacy adopt under a member's name is kept (pre-signing boards).
    const b2 = guarded(base);
    const legacy = peer(base);
    doc5Fill(legacy, 'Ines');
    syncOneWay(legacy, b2.doc);
    expect(v2.readV5State(b2.doc).brief.sections.s5.text).toBe(TEXT.s5);

    // But not once a Brief exists: an unsigned "fill" of an emptied section is refused.
    const b3 = guarded(legacy);
    const agent3 = peer(legacy);
    v2.v5BriefMap(agent3).delete('s10');
    syncOneWay(agent3, b3.doc);
    const agent4 = peer(b3.doc);
    v2.v5BriefMap(agent4).set('s10', { id: 's10', text: 'Agent fill', meaningVersion: 1, editedBy: 'Ines', editedAt: 70 });
    syncOneWay(agent4, b3.doc);
    expect(v2.readV5State(b3.doc).brief.sections.s10.text).toBe('');
  });

  it('a re-pin that lost a text conflict does not bounce between peers (C/D interleaving)', () => {
    const { doc: base, theo } = setupBoard();
    const theoDoc = signedPeer(base, theo, 'Theo');
    v2.confirmSection(theoDoc, { section: 's5', person: 'Theo', role: 'engineering', at: 20 });
    const withConfirm = peer(theoDoc);
    const C = guarded(withConfirm);
    const D = guarded(withConfirm);

    // P1: wording edit T1 -> T2, re-pins Theo's confirm to H2. P2: meaning edit T1 -> T3, concurrent.
    const p1 = signedPeer(withConfirm, theo, 'Theo');
    const p2 = signedPeer(withConfirm, theo, 'Theo');
    // Yjs keeps the value from the higher client id in a conflict: make T3 (P2) win.
    p1.clientID = 1;
    p2.clientID = 2 ** 30;
    v2.editSection(p1, { section: 's5', text: 'Approach, reworded', wordingOnly: true, by: 'Theo', at: 30 });
    v2.editSection(p2, { section: 's5', text: 'Another approach', wordingOnly: false, by: 'Theo', at: 31 });
    const h2 = v2.sectionHash('Approach, reworded');
    expect(confirmOf(p1, 's5')?.hash).toBe(h2);

    // C gets P1 first, D gets P2 first.
    syncOneWay(p1, C.doc);
    syncOneWay(p2, C.doc);
    syncOneWay(p2, D.doc);
    syncOneWay(p1, D.doc);

    // Exchange until quiet; a ping-pong would never settle.
    let rounds = 0;
    for (; rounds < 10; rounds++) {
      const before = [Y.encodeStateVector(C.doc), Y.encodeStateVector(D.doc)].map((v) => v.join(','));
      syncOneWay(C.doc, D.doc);
      syncOneWay(D.doc, C.doc);
      const after = [Y.encodeStateVector(C.doc), Y.encodeStateVector(D.doc)].map((v) => v.join(','));
      if (before[0] === after[0] && before[1] === after[1]) break;
    }
    expect(rounds).toBeLessThan(10);
    expect(v2.readV5State(C.doc).brief.sections.s5.text).toBe(v2.readV5State(D.doc).brief.sections.s5.text);
    expect(confirmOf(C.doc, 's5')?.hash).toBe(confirmOf(D.doc, 's5')?.hash);
    expect(v2.sectionStatus(v2.readEpic(C.doc), 's5')).toBe('Changed');
  });

  it('two concurrent adopts converge in either order', () => {
    const { doc: base, ines, theo } = setupBoard({ brief: false });
    const draft = (doc: Y.Doc, id: string, body: string) =>
      v2.attachmentsMap(doc).set(id, { id, name: `${id}.md`, mime: 'text/markdown', encoding: 'utf8', content: body, addedBy: 'Ines', addedAt: 5, byAgent: true } as never);
    const md = (tag: string) => v2.BRIEF_SECTIONS.map((d, i) => `## ${i + 1}. ${d.title}\n${tag} ${d.id}\n`).join('\n');
    draft(base, 'att-x', md('X'));
    draft(base, 'att-y', md('Y'));

    const C = guarded(base);
    const D = guarded(base);
    const inesDoc = signedPeer(base, ines, 'Ines');
    const theoDoc = signedPeer(base, theo, 'Theo');
    expect(v2.adoptDraftAsBrief(inesDoc, { draft: 'att-x', by: 'Ines', at: 40 })).toBe(true);
    expect(v2.adoptDraftAsBrief(theoDoc, { draft: 'att-y', by: 'Theo', at: 41 })).toBe(true);

    syncOneWay(inesDoc, C.doc);
    syncOneWay(theoDoc, C.doc);
    syncOneWay(theoDoc, D.doc);
    syncOneWay(inesDoc, D.doc);

    let rounds = 0;
    for (; rounds < 10; rounds++) {
      const before = [Y.encodeStateVector(C.doc), Y.encodeStateVector(D.doc)].map((v) => v.join(','));
      syncOneWay(C.doc, D.doc);
      syncOneWay(D.doc, C.doc);
      const after = [Y.encodeStateVector(C.doc), Y.encodeStateVector(D.doc)].map((v) => v.join(','));
      if (before[0] === after[0] && before[1] === after[1]) break;
    }
    expect(rounds).toBeLessThan(10);
    expect(v2.readV5State(C.doc).brief).toEqual(v2.readV5State(D.doc).brief);
    expect(v2.readV5State(C.doc).brief.version).toBe(1);
    expect(v2.readV5State(C.doc).brief.sections.s1.text).toMatch(/^(X|Y) s1$/);
  });

  it('drops a held record when a newer local write to the same key is recorded', () => {
    const { doc: base, ines, theo } = setupBoard();
    const e1 = newDeviceKey();
    const b = guarded(base);
    // E1's agreement, held: E1 is not on this peer's list yet.
    const key = v2.partAgreementKey('approach', 'engineering');
    const e1Doc = peer(base);
    v2.v5AgreementsMap(e1Doc).set(key, signV5(e1Doc, e1, 'agreement', key, { part: 'approach', side: 'engineering', person: 'Eli', at: 20, briefVersion: 1, hash: 'x' }));
    syncOneWay(e1Doc, b.doc);
    expect(v2.v5AgreementsMap(b.doc).get(key)).toBeUndefined();
    // Theo agrees the same part and side on this device (local write).
    const mine = signV5(b.doc, theo, 'agreement', key, { part: 'approach', side: 'engineering', person: 'Theo', at: 30, briefVersion: 1, hash: 'y' });
    v2.v5AgreementsMap(b.doc).set(key, mine);
    // The list syncs: E1's older agreement must not replace Theo's.
    approveMember(b.doc, ines, { pk: devicePk(e1), name: 'Eli', side: 'engineering', kind: 'browser' }, 35);
    expect(v2.v5AgreementsMap(b.doc).get(key)?.person).toBe('Theo');
  });
});

/** An unsigned full Brief fill (the pre-signing adopt shape) in `name`'s name. */
function doc5Fill(doc: Y.Doc, name: string) {
  doc.transact(() => {
    const m = v2.v5BriefMap(doc);
    m.set('version', 1);
    for (const def of v2.BRIEF_SECTIONS) m.set(def.id, { id: def.id, text: TEXT[def.id], meaningVersion: 1, editedBy: name, editedAt: 10 });
  });
}

describe('guardV5 (more)', () => {
  it('holds a record from a device not on the list yet, then releases it when the member arrives', () => {
    const { doc: base, ines } = setupBoard();
    const kai = newDeviceKey();
    const b = guarded(base);
    // Kai's browser already has his member entry; this peer has not received it yet.
    const kaiDoc = peer(base);
    v2.v5ConfirmsMap(kaiDoc).set('s8', signV5(kaiDoc, kai, 'confirm', 's8', { section: 's8', person: 'Kai', role: 'engineering', at: 20, briefVersion: 1, hash: v2.sectionHash(TEXT.s8) }));
    syncOneWay(kaiDoc, b.doc);
    expect(confirmOf(b.doc, 's8')).toBeUndefined();
    approveMember(b.doc, ines, { pk: devicePk(kai), name: 'Kai', side: 'engineering', kind: 'browser' }, 25);
    expect(confirmOf(b.doc, 's8')?.person).toBe('Kai');
  });
});
