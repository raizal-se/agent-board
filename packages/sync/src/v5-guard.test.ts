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

function guarded(src: Y.Doc) {
  const doc = peer(src);
  const list = new MemberList(doc, () => rootOf(doc));
  const stop = guardV5(doc, list);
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
  it('accepts a confirm signed by the owning role and refuses impersonation, wrong side and unknown devices', () => {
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
    // Ines (product) confirming an engineering section as herself: wrong side.
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, ines, 'confirm', 's5', { ...base, person: 'Ines' }))).toBe(false);
    // Ines claiming the engineering role on a product-owned section: role does not match the owner.
    expect(checkV5(doc, list, 'confirm', 's1', signV5(doc, ines, 'confirm', 's1', { ...base, section: 's1', person: 'Ines' }))).toBe(false);
    // Unsigned is refused.
    expect(checkV5(doc, list, 'confirm', 's5', { ...base, person: 'Theo' })).toBe(false);
    // Unknown device: held (undefined).
    expect(checkV5(doc, list, 'confirm', 's5', signV5(doc, newDeviceKey(), 'confirm', 's5', { ...base, person: 'Theo' }))).toBeUndefined();
    // Revoked device fails.
    revokeMember(doc, ines, devicePk(theo), 30);
    expect(checkV5(doc, list, 'confirm', 's5', good)).toBe(false);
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

  it('peers that missed legacy records converge: the late unsigned Brief is kept, a legacy confirm removal is accepted, a signed one is put back', () => {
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

    // A peer that holds the legacy confirm accepts its removal instead of putting it back forever.
    const holder = guarded(legacy);
    syncOneWay(stale.doc, holder.doc);
    expect(confirmOf(holder.doc, 's5')).toBeUndefined();

    // A signed confirm cannot be removed: no model write deletes one.
    const theoDoc = signedPeer(holder.doc, theo, 'Theo');
    v2.confirmSection(theoDoc, { section: 's5', person: 'Theo', role: 'engineering', at: 30 });
    syncOneWay(theoDoc, holder.doc);
    const remover = peer(holder.doc);
    v2.v5ConfirmsMap(remover).delete('s5');
    syncOneWay(remover, holder.doc);
    expect(confirmOf(holder.doc, 's5')?.at).toBe(30);
  });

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
