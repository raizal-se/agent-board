import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { devicePk, newDeviceKey, type DeviceKey } from './device';
import { approve as approveMember, makeRoot, MemberList, revoke as revokeMember, rootOf } from './members';
import { autoSignV2, checkV2, guardV2, signV2, signV2Removal, V2_GUARD, V2_SIGN } from './v2-guard';
import { RemoteOrigin } from './yjs-sync';

function setupBoard() {
  const doc = v2.createEpicDoc(
    { title: 'Checkout', problem: 'Need card pay', goal: 'Pay by card', limits: 'No crypto', customerVoice: null },
    { id: 'epic-1' },
  );
  const dewi = newDeviceKey(); // product
  const arif = newDeviceKey(); // engineering
  const nia = newDeviceKey(); // product
  const sari = newDeviceKey(); // sales

  makeRoot(doc, dewi, { name: 'Dewi', side: 'product', kind: 'browser' }, 1);
  approveMember(doc, dewi, { pk: devicePk(arif), name: 'Arif', side: 'engineering', kind: 'browser' }, 2);
  approveMember(doc, dewi, { pk: devicePk(nia), name: 'Nia', side: 'product', kind: 'browser' }, 3);
  approveMember(doc, dewi, { pk: devicePk(sari), name: 'Sari', side: 'sales', kind: 'browser' }, 4);

  const list = new MemberList(doc, () => rootOf(doc));
  const taskId = v2.addTask(doc, { title: 'Card form UI', goal: 'Form', by: 'Dewi', at: 10, id: 't1' });
  const compId = v2.addComponent(doc, {
    task: taskId,
    type: 'page',
    title: 'Pay screen',
    file: 'pay.html',
    text: '<form>v0</form>',
    by: 'Dewi',
    byAgent: true,
    at: 11,
    id: 'c1',
    versionId: 'v0',
  });
  const threadId = v2.addThread(doc, {
    task: taskId,
    component: compId,
    anchor: { x: 0.1, y: 0.2, label: 'Pay button' },
    type: 'comment',
    by: 'Sari',
    text: 'Can guests pay?',
    at: 12,
    id: 'th1',
  });
  const thread2Id = v2.addThread(doc, {
    task: taskId,
    component: compId,
    anchor: { x: 0.5, y: 0.5, label: 'Card number' },
    type: 'comment',
    by: 'Sari',
    text: 'Amex supported?',
    at: 13,
    id: 'th2',
  });
  v2.setSummary(doc, { task: taskId, goal: 'Form', decided: [], open: [], doneWhen: ['Works'], size: 'S', by: 'Dewi', at: 14 });

  return { doc, list, dewi, arif, nia, sari, taskId, compId, threadId, thread2Id };
}

function cloneDoc(src: Y.Doc): Y.Doc {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(src));
  return copy;
}

/** Apply remote delta from `from` into `to` (sets tr.local = false on `to`). */
function syncOneWay(from: Y.Doc, to: Y.Doc) {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));
}

/** Two-way sync between two peers. */
function syncBoth(a: Y.Doc, b: Y.Doc) {
  syncOneWay(a, b);
  syncOneWay(b, a);
}

describe('signV2 and checkV2', () => {
  it('signs and checks all 5 record kinds for valid members, binding each to its owning place', () => {
    const { doc, list, dewi, arif, compId, taskId, threadId, thread2Id } = setupBoard();

    // Version with mismatched hash fails
    const badHashVer = signV2(doc, arif, 'version', {
      id: 'v1',
      component: compId,
      text: '<form>v1</form>',
      hash: v2.versionsMap(doc).get('v0')!.hash,
      gone: false,
      prev: 'v0',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      undoOf: null,
      at: 20,
    });
    expect(checkV2(doc, list, 'version', badHashVer)).toBe(false);

    // Valid version passes; tampering text fails SHA-256 signature even if shortHash were forged
    const tempDoc = cloneDoc(doc);
    v2.addVersion(tempDoc, { component: compId, text: '<form>v1</form>', by: 'Arif', byAgent: true, thread: threadId, at: 20, id: 'v1' });
    const rawVer = v2.versionsMap(tempDoc).get('v1')!;
    const goodVer = signV2(doc, arif, 'version', rawVer);
    expect(checkV2(doc, list, 'version', goodVer)).toBe(true);
    expect(checkV2(doc, list, 'version', { ...goodVer, text: '<form>tampered</form>' })).toBe(false);

    // Claim bound to threadId: valid on th1, invalid when copied to th2 or without thread context
    const claim = signV2(doc, arif, 'claim', { person: 'Arif', at: 21 }, { thread: threadId });
    expect(checkV2(doc, list, 'claim', claim, { thread: threadId })).toBe(true);
    expect(checkV2(doc, list, 'claim', claim, { thread: thread2Id })).toBe(false);
    expect(checkV2(doc, list, 'claim', claim)).toBe(false);

    // Approval
    const summary = v2.summariesMap(doc).get(taskId)!;
    const approval = signV2(doc, dewi, 'approval', {
      task: taskId,
      side: 'product',
      person: 'Dewi',
      at: 22,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    expect(checkV2(doc, list, 'approval', approval)).toBe(true);
    expect(checkV2(doc, list, 'approval', { ...approval, heads: { [compId]: 'v999' } })).toBe(false);

    // Lease
    const lease = signV2(doc, arif, 'lease', { component: compId, thread: threadId, person: 'Arif', at: 23 });
    expect(checkV2(doc, list, 'lease', lease)).toBe(true);
    expect(checkV2(doc, list, 'lease', { ...lease, thread: thread2Id })).toBe(false);

    // Suggestion accepted bound to messageId: valid on m1, invalid when copied to m2
    const accepted = signV2(doc, dewi, 'suggestion-accepted', { by: 'Dewi', at: 24 }, { message: 'm1' });
    expect(checkV2(doc, list, 'suggestion-accepted', accepted, { message: 'm1' })).toBe(true);
    expect(checkV2(doc, list, 'suggestion-accepted', accepted, { message: 'm2' })).toBe(false);
    expect(checkV2(doc, list, 'suggestion-accepted', accepted)).toBe(false);
  });

  it('returns undefined for unknown devices, false for revoked devices, impersonation, sales, or wrong side', () => {
    const { doc, list, dewi, arif, sari, taskId, compId, threadId } = setupBoard();
    const stranger = newDeviceKey();

    const strangerClaim = signV2(doc, stranger, 'claim', { person: 'Stranger', at: 30 }, { thread: threadId });
    expect(checkV2(doc, list, 'claim', strangerClaim, { thread: threadId })).toBeUndefined();

    // Impersonation: Arif's key signing as Dewi
    const fakeClaim = signV2(doc, arif, 'claim', { person: 'Dewi', at: 31 }, { thread: threadId });
    expect(checkV2(doc, list, 'claim', fakeClaim, { thread: threadId })).toBe(false);

    // Sales cannot claim or approve
    const salesClaim = signV2(doc, sari, 'claim', { person: 'Sari', at: 32 }, { thread: threadId });
    expect(checkV2(doc, list, 'claim', salesClaim, { thread: threadId })).toBe(false);

    const summary = v2.summariesMap(doc).get(taskId)!;
    const salesApproval = signV2(doc, sari, 'approval', {
      task: taskId,
      side: 'product',
      person: 'Sari',
      at: 33,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    expect(checkV2(doc, list, 'approval', salesApproval)).toBe(false);

    // Product cannot fill engineering approval slot
    const wrongSide = signV2(doc, dewi, 'approval', {
      task: taskId,
      side: 'engineering',
      person: 'Dewi',
      at: 34,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    expect(checkV2(doc, list, 'approval', wrongSide)).toBe(false);

    // Revoked device fails (false, not true or undefined)
    const arifClaim = signV2(doc, arif, 'claim', { person: 'Arif', at: 35 }, { thread: threadId });
    expect(checkV2(doc, list, 'claim', arifClaim, { thread: threadId })).toBe(true);
    revokeMember(doc, dewi, devicePk(arif), 36);
    expect(checkV2(doc, list, 'claim', arifClaim, { thread: threadId })).toBe(false);
  });
});

describe('guardV2', () => {
  it('checks incoming changes only and never touches unsigned records already in the demo fixture', () => {
    const demo = v2.demoEpic();
    const before = v2.readEpic(demo);
    const list = new MemberList(demo, () => rootOf(demo));
    const stop = guardV2(demo, list);
    const after = v2.readEpic(demo);

    expect(after.versions).toEqual(before.versions);
    expect(after.threads).toEqual(before.threads);
    expect(after.approvals).toEqual(before.approvals);
    expect(Object.keys(after.versions).length).toBeGreaterThan(0);
    expect(after.approvals.length).toBeGreaterThan(0);
    stop();
  });

  it('Review Focus 5: puts back a sales-written claim and approval on the other peer', () => {
    const { doc: peerA, list: listA, sari, taskId, compId, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const stopA = guardV2(peerA, listA);

    const salesClaim = signV2(peerB, sari, 'claim', { person: 'Sari', at: 50 }, { thread: threadId });
    v2.setClaim(peerB, threadId, salesClaim);

    const summary = v2.summariesMap(peerB).get(taskId)!;
    const salesApproval = signV2(peerB, sari, 'approval', {
      task: taskId,
      side: 'product',
      person: 'Sari',
      at: 51,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    v2.approve(peerB, salesApproval);

    const origins: unknown[] = [];
    peerA.on('afterTransaction', (tr) => origins.push(tr.origin));

    syncOneWay(peerB, peerA);

    const stateA = v2.readEpic(peerA);
    const th = stateA.threads.find((t) => t.id === threadId)!;
    expect(th.claim).toBeNull();
    expect(th.state).toBe('unclaimed');
    expect(stateA.approvals).toEqual([]);
    expect(origins).toContain(V2_GUARD);

    stopA();
  });

  it('puts back a product member approving the engineering slot and rejects revoked devices', () => {
    const { doc: peerA, list: listA, dewi, arif, taskId, compId, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const stopA = guardV2(peerA, listA);

    const summary = v2.summariesMap(peerB).get(taskId)!;
    const bad = signV2(peerB, dewi, 'approval', {
      task: taskId,
      side: 'engineering',
      person: 'Dewi',
      at: 60,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    v2.approve(peerB, bad);
    syncOneWay(peerB, peerA);
    expect(v2.readEpic(peerA).approvals).toEqual([]);

    // Revoke Arif on peerA; incoming claim from Arif is put back
    revokeMember(peerA, dewi, devicePk(arif), 61);
    const arifClaim = signV2(peerB, arif, 'claim', { person: 'Arif', at: 62 }, { thread: threadId });
    v2.setClaim(peerB, threadId, arifClaim);
    syncOneWay(peerB, peerA);
    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim).toBeNull();

    stopA();
  });

  it('blocks copy attacks: copying a signed claim to another thread or accepted to another message is put back', () => {
    const { doc: peerA, list: listA, dewi, arif, threadId, thread2Id } = setupBoard();
    const m1 = v2.addMessage(peerA, { thread: threadId, by: 'Sari', byAgent: false, to: 'thread', text: 'Answer 1', suggestion: true, at: 40, id: 'm1' });
    const m2 = v2.addMessage(peerA, { thread: thread2Id, by: 'Sari', byAgent: false, to: 'thread', text: 'Answer 2', suggestion: true, at: 41, id: 'm2' });

    const peerB = cloneDoc(peerA);
    const stopA = guardV2(peerA, listA);

    // Legitimate claim on th1 copied to th2
    const claimTh1 = signV2(peerB, arif, 'claim', { person: 'Arif', at: 42 }, { thread: threadId });
    v2.setClaim(peerB, threadId, claimTh1);
    v2.setClaim(peerB, thread2Id, claimTh1);

    // Legitimate acceptance on m1 copied to m2
    const accM1 = signV2(peerB, dewi, 'suggestion-accepted', { by: 'Dewi', at: 43 }, { message: m1 });
    v2.acceptSuggestion(peerB, m1, accM1);
    v2.acceptSuggestion(peerB, m2, accM1);

    syncOneWay(peerB, peerA);

    const state = v2.readEpic(peerA);
    expect(state.threads.find((t) => t.id === threadId)!.claim).toEqual(claimTh1);
    expect(state.threads.find((t) => t.id === thread2Id)!.claim).toBeNull();
    expect(state.threads.find((t) => t.id === thread2Id)!.state).toBe('unclaimed');
    expect(v2.messagesMap(peerA).get(m1)!.suggestion!.accepted).toEqual(accM1);
    expect(v2.messagesMap(peerA).get(m2)!.suggestion!.accepted).toBeNull();

    stopA();
  });

  it('detects forged heads on an accepted approval and forged thread on an accepted lease (no partial unchanged shortcuts)', () => {
    const { doc: peerA, list: listA, dewi, arif, taskId, compId, threadId, thread2Id } = setupBoard();
    const peerB = cloneDoc(peerA);
    const stopA = guardV2(peerA, listA);

    const summary = v2.summariesMap(peerB).get(taskId)!;
    const validApproval = signV2(peerB, dewi, 'approval', {
      task: taskId,
      side: 'product',
      person: 'Dewi',
      at: 50,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    const validLease = signV2(peerB, arif, 'lease', { component: compId, thread: threadId, person: 'Arif', at: 51 });
    v2.approve(peerB, validApproval);
    v2.setLease(peerB, validLease);
    syncOneWay(peerB, peerA);

    expect(v2.readEpic(peerA).approvals).toEqual([validApproval]);
    expect(v2.readEpic(peerA).leases[compId]).toEqual(validLease);

    // Remote forges approval.heads and lease.thread keeping the same sig
    v2.approvalsMap(peerB).set(v2.approvalKey(taskId, 'product'), { ...validApproval, heads: { [compId]: 'v-forged' } });
    v2.leasesMap(peerB).set(compId, { ...validLease, thread: thread2Id });
    syncOneWay(peerB, peerA);

    expect(v2.readEpic(peerA).approvals[0]!.heads).toEqual({ [compId]: 'v0' });
    expect(v2.readEpic(peerA).leases[compId]!.thread).toBe(threadId);

    stopA();
  });

  it('Review Focus 1: two signed claims merged in both orders and clientID orderings keep the same resolveClaim winner', () => {
    const { doc: base, nia, arif, threadId } = setupBoard();

    const mergeOrder = (first: 'nia' | 'arif', niaAt: number, arifAt: number) => {
      const docNia = cloneDoc(base);
      const docArif = cloneDoc(base);
      const docMerged = cloneDoc(base);

      const listMerged = new MemberList(docMerged, () => rootOf(docMerged));
      const stop = guardV2(docMerged, listMerged);

      const claimNia = signV2(docNia, nia, 'claim', { person: 'Nia', at: niaAt }, { thread: threadId });
      const claimArif = signV2(docArif, arif, 'claim', { person: 'Arif', at: arifAt }, { thread: threadId });

      v2.setClaim(docNia, threadId, claimNia);
      v2.setClaim(docArif, threadId, claimArif);

      const updNia = Y.encodeStateAsUpdate(docNia, Y.encodeStateVector(base));
      const updArif = Y.encodeStateAsUpdate(docArif, Y.encodeStateVector(base));

      if (first === 'nia') {
        Y.applyUpdate(docMerged, updNia);
        Y.applyUpdate(docMerged, updArif);
      } else {
        Y.applyUpdate(docMerged, updArif);
        Y.applyUpdate(docMerged, updNia);
      }

      const winner = v2.readEpic(docMerged).threads.find((t) => t.id === threadId)!.claim;
      stop();
      listMerged.destroy();
      return { winner, expected: v2.resolveClaim(claimNia, claimArif) };
    };

    const ab = mergeOrder('nia', 100, 200);
    const ba = mergeOrder('arif', 100, 200);
    expect(ab.winner).toEqual(ab.expected);
    expect(ba.winner).toEqual(ba.expected);
    expect(ab.winner!.person).toBe('Nia');

    const tieAB = mergeOrder('nia', 150, 150);
    const tieBA = mergeOrder('arif', 150, 150);
    expect(tieAB.winner).toEqual(tieAB.expected);
    expect(tieBA.winner).toEqual(tieBA.expected);
    expect(tieAB.winner).toEqual(tieBA.winner);

    for (const [niaCid, arifCid] of [
      [10, 20],
      [20, 10],
    ] as const) {
      const docNia = cloneDoc(base);
      const docArif = cloneDoc(base);
      docNia.clientID = niaCid;
      docArif.clientID = arifCid;
      const listNia = new MemberList(docNia, () => rootOf(docNia));
      const listArif = new MemberList(docArif, () => rootOf(docArif));
      const stopNia = guardV2(docNia, listNia);
      const stopArif = guardV2(docArif, listArif);

      const claimNia = signV2(docNia, nia, 'claim', { person: 'Nia', at: 100 }, { thread: threadId });
      const claimArif = signV2(docArif, arif, 'claim', { person: 'Arif', at: 200 }, { thread: threadId });
      v2.setClaim(docNia, threadId, claimNia);
      v2.setClaim(docArif, threadId, claimArif);

      syncBoth(docNia, docArif);

      expect(v2.readEpic(docNia).threads.find((t) => t.id === threadId)!.claim).toEqual(claimNia);
      expect(v2.readEpic(docArif).threads.find((t) => t.id === threadId)!.claim).toEqual(claimNia);
      stopNia();
      stopArif();
      listNia.destroy();
      listArif.destroy();
    }
  });

  it('requires the owner device removal note to release a claim or delete an approval/lease', () => {
    const { doc: peerA, list: listA, dewi, nia, arif, taskId, compId, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const stopA = guardV2(peerA, listA);

    const claimNia = signV2(peerB, nia, 'claim', { person: 'Nia', at: 100 }, { thread: threadId });
    const summary = v2.summariesMap(peerB).get(taskId)!;
    const approvalDewi = signV2(peerB, dewi, 'approval', {
      task: taskId,
      side: 'product',
      person: 'Dewi',
      at: 101,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    const leaseArif = signV2(peerB, arif, 'lease', { component: compId, thread: threadId, person: 'Arif', at: 102 });

    v2.setClaim(peerB, threadId, claimNia);
    v2.approve(peerB, approvalDewi);
    v2.setLease(peerB, leaseArif);
    syncOneWay(peerB, peerA);

    // Unauthorized release/deletes (no removal note) are put back along with thread state
    v2.setClaim(peerB, threadId, null);
    v2.clearApprovals(peerB, taskId);
    v2.clearLease(peerB, compId);
    syncOneWay(peerB, peerA);

    const thRestored = v2.readEpic(peerA).threads.find((t) => t.id === threadId)!;
    expect(thRestored.claim).toEqual(claimNia);
    expect(thRestored.state).toBe('claimed');
    expect(v2.readEpic(peerA).approvals).toEqual([approvalDewi]);
    expect(v2.readEpic(peerA).leases[compId]).toEqual(leaseArif);

    // Sync peerA's restores back to peerB, then release/delete with signed removal notes from owners
    syncOneWay(peerA, peerB);
    peerB.transact(() => {
      signV2Removal(peerB, nia, 'claim', threadId, claimNia.sig!, 110);
      v2.setClaim(peerB, threadId, null);
      signV2Removal(peerB, dewi, 'approval', v2.approvalKey(taskId, 'product'), approvalDewi.sig!, 111);
      v2.clearApprovals(peerB, taskId);
      signV2Removal(peerB, arif, 'lease', compId, leaseArif.sig!, 112);
      v2.clearLease(peerB, compId);
    });
    syncOneWay(peerB, peerA);

    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim).toBeNull();
    expect(v2.readEpic(peerA).approvals).toEqual([]);
    expect(v2.readEpic(peerA).leases[compId]).toBeUndefined();

    // After release, Arif can pick up the thread
    const claimArif = signV2(peerB, arif, 'claim', { person: 'Arif', at: 200 }, { thread: threadId });
    v2.setClaim(peerB, threadId, claimArif);
    syncOneWay(peerB, peerA);
    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim).toEqual(claimArif);

    stopA();
  });

  it('puts back a version with a bad hash and rejects invalid component.head moves', () => {
    const { doc: peerA, list: listA, arif, compId, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const stopA = guardV2(peerA, listA);

    const badVer = signV2(peerB, arif, 'version', {
      id: 'v-bad',
      component: compId,
      text: '<form>tampered</form>',
      hash: '00000000',
      gone: false,
      prev: 'v0',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      undoOf: null,
      at: 70,
    });
    peerB.transact(() => {
      v2.versionsMap(peerB).set(badVer.id, badVer);
      v2.componentsMap(peerB).get(compId)!.set('head', badVer.id);
    });
    syncOneWay(peerB, peerA);

    expect(v2.readEpic(peerA).versions['v-bad']).toBeUndefined();
    expect(v2.readEpic(peerA).components.find((c) => c.id === compId)!.head).toBe('v0');

    // Moving head to a non-existent version id is put back
    v2.componentsMap(peerB).get(compId)!.set('head', 'v-does-not-exist');
    syncOneWay(peerB, peerA);
    expect(v2.readEpic(peerA).components.find((c) => c.id === compId)!.head).toBe('v0');

    stopA();
  });

  it('takes held records out of the doc until MemberList approves, then releases them; expires after TTL', () => {
    const { doc: peerA, list: listA, dewi, threadId, thread2Id } = setupBoard();
    const peerB = cloneDoc(peerA);
    let clock = 1_000;
    const stopA = guardV2(peerA, listA, { now: () => clock, holdTtlMs: 60_000 });

    // Unknown device (throwaway or not-yet-synced) claims th1 as Budi
    const late: DeviceKey = newDeviceKey();
    const lateClaim = signV2(peerB, late, 'claim', { person: 'Budi', at: 90 }, { thread: threadId });
    v2.setClaim(peerB, threadId, lateClaim);
    syncOneWay(peerB, peerA);

    // Must NOT stay live in peerA's doc while unverified
    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim).toBeNull();
    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.state).toBe('unclaimed');

    // Once Budi is approved in MemberList, the held claim is written back into the doc!
    approveMember(peerA, dewi, { pk: devicePk(late), name: 'Budi', side: 'engineering', kind: 'browser' }, 91);
    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim).toEqual(lateClaim);
    expect(v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.state).toBe('claimed');

    // Another unknown device claims th2, then TTL expires before approval -> dropped
    const expiredKey: DeviceKey = newDeviceKey();
    const expiredClaim = signV2(peerB, expiredKey, 'claim', { person: 'Tono', at: 92 }, { thread: thread2Id });
    v2.setClaim(peerB, thread2Id, expiredClaim);
    syncOneWay(peerB, peerA);
    expect(v2.readEpic(peerA).threads.find((t) => t.id === thread2Id)!.claim).toBeNull();

    clock += 120_000; // past 60s TTL
    approveMember(peerA, dewi, { pk: devicePk(expiredKey), name: 'Tono', side: 'engineering', kind: 'browser' }, 93);
    expect(v2.readEpic(peerA).threads.find((t) => t.id === thread2Id)!.claim).toBeNull();

    stopA();
  });

  it('autoSignV2 signs local unsigned writes and releases so a second peer with guardV2 accepts them', () => {
    const { doc: peerA, list: listA, arif, taskId, compId, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const listB = new MemberList(peerB, () => rootOf(peerB));

    const stopSignA = autoSignV2(peerA, { device: arif, name: 'Arif' });
    const stopGuardA = guardV2(peerA, listA);
    const stopGuardB = guardV2(peerB, listB);

    const origins: unknown[] = [];
    peerA.on('afterTransaction', (tr) => origins.push(tr.origin));

    // Local unsigned claim on peerA -> autoSignV2 signs it with V2_SIGN
    v2.setClaim(peerA, threadId, { person: 'Arif', device: '', at: 300 });
    expect(origins).toContain(V2_SIGN);
    const signedClaim = v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim;
    expect(signedClaim?.sig).toMatch(/^[0-9a-f]{128}$/);
    expect(signedClaim?.device).toBe(devicePk(arif));

    // Local unsigned version, lease, approval
    const verId = v2.addVersion(peerA, { component: compId, text: '<form>v1</form>', by: 'Arif', byAgent: true, thread: threadId, at: 301, id: 'v1' });
    expect(v2.versionsMap(peerA).get(verId!)!.sig).toMatch(/^[0-9a-f]{128}$/);
    v2.setLease(peerA, { component: compId, thread: threadId, person: 'Arif', at: 302 });
    v2.approve(peerA, { task: taskId, side: 'engineering', person: 'Arif', at: 303 });

    // Sync peerA -> peerB: peerB's guardV2 accepts every record!
    syncOneWay(peerA, peerB);
    const stateB = v2.readEpic(peerB);
    expect(stateB.threads.find((t) => t.id === threadId)!.claim).toEqual(signedClaim);
    expect(stateB.versions[verId!]!.text).toBe('<form>v1</form>');
    expect(stateB.components.find((c) => c.id === compId)!.head).toBe(verId);
    expect(stateB.leases[compId]?.person).toBe('Arif');
    expect(stateB.approvals.some((a) => a.side === 'engineering' && a.person === 'Arif')).toBe(true);

    // Local release on peerA -> autoSignV2 records signed removal -> peerB accepts null claim
    v2.setClaim(peerA, threadId, null);
    syncOneWay(peerA, peerB);
    expect(v2.readEpic(peerB).threads.find((t) => t.id === threadId)!.claim).toBeNull();

    stopSignA();
    stopGuardA();
    stopGuardB();
    listB.destroy();
  });

  it('three peers with a relayed update: guard fix-writes propagate back and all three converge', () => {
    const { doc: peerA, list: listA, sari, taskId, compId, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const peerC = cloneDoc(peerA); // relay peer
    const listB = new MemberList(peerB, () => rootOf(peerB));
    const listC = new MemberList(peerC, () => rootOf(peerC));

    const stopA = guardV2(peerA, listA);
    const stopC = guardV2(peerC, listC);

    // Rogue sales peer (peerB, no guard) writes a sales claim and approval
    const salesClaim = signV2(peerB, sari, 'claim', { person: 'Sari', at: 400 }, { thread: threadId });
    v2.setClaim(peerB, threadId, salesClaim);
    const summary = v2.summariesMap(peerB).get(taskId)!;
    v2.approve(
      peerB,
      signV2(peerB, sari, 'approval', {
        task: taskId,
        side: 'product',
        person: 'Sari',
        at: 401,
        summaryVersion: summary.version,
        summaryHash: summary.hash,
        heads: { [compId]: 'v0' },
      }),
    );

    // Relay peerB -> peerC -> peerA, then guard fix-writes back peerA -> peerC -> peerB
    syncOneWay(peerB, peerC);
    syncOneWay(peerC, peerA);
    syncOneWay(peerA, peerC);
    syncOneWay(peerC, peerB);

    for (const d of [peerA, peerB, peerC]) {
      const s = v2.readEpic(d);
      expect(s.threads.find((t) => t.id === threadId)!.claim).toBeNull();
      expect(s.threads.find((t) => t.id === threadId)!.state).toBe('unclaimed');
      expect(s.approvals).toEqual([]);
    }

    stopA();
    stopC();
    listB.destroy();
    listC.destroy();
  });

  it('signs trustedLocal updates (CLI WebSocket hub tab) via autoSignV2 without local guardV2 reverting them', () => {
    const { doc: peerA, list: listA, arif, threadId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const listB = new MemberList(peerB, () => rootOf(peerB));
    const tabDoc = cloneDoc(peerA);

    const stopSignA = autoSignV2(peerA, { device: arif, name: 'Arif' });
    const stopGuardA = guardV2(peerA, listA);
    const stopGuardB = guardV2(peerB, listB);

    // Local browser tab writes an unsigned claim and syncs it to peerA with trustedLocal = true
    v2.setClaim(tabDoc, threadId, { person: 'Arif', device: 'hub-Arif', at: 500 });
    const tabUpdate = Y.encodeStateAsUpdate(tabDoc, Y.encodeStateVector(peerA));
    Y.applyUpdate(peerA, tabUpdate, new RemoteOrigin('tab-1', true));

    // peerA signed it (did not revert it)
    const claimA = v2.readEpic(peerA).threads.find((t) => t.id === threadId)!.claim;
    expect(claimA?.person).toBe('Arif');
    expect(claimA?.sig).toBeTruthy();

    // peerB accepts the signed claim
    syncOneWay(peerA, peerB);
    const claimB = v2.readEpic(peerB).threads.find((t) => t.id === threadId)!.claim;
    expect(claimB?.person).toBe('Arif');
    expect(claimB?.sig).toBe(claimA?.sig);

    stopSignA();
    stopGuardA();
    stopGuardB();
    listB.destroy();
  });

  it('preserves additive history entries across guarded peers including concurrent summary edits', () => {
    const { doc: peerA, list: listA, dewi, arif, taskId } = setupBoard();
    const peerB = cloneDoc(peerA);
    const listB = new MemberList(peerB, () => rootOf(peerB));

    const stopSignA = autoSignV2(peerA, { device: dewi, name: 'Dewi' });
    const stopSignB = autoSignV2(peerB, { device: arif, name: 'Arif' });
    const stopGuardA = guardV2(peerA, listA);
    const stopGuardB = guardV2(peerB, listB);

    v2.setSummary(peerA, {
      task: taskId,
      goal: 'Dewi agent summary',
      decided: ['Use Stripe'],
      open: [],
      doneWhen: ['Works'],
      size: 'S',
      by: 'Dewi',
      byAgent: true,
      at: 600,
      historyId: 'h-dewi',
    });
    v2.setSummary(peerB, {
      task: taskId,
      goal: 'Arif manual summary',
      decided: ['Use Adyen'],
      open: [],
      doneWhen: ['Works'],
      size: 'M',
      by: 'Arif',
      byAgent: false,
      at: 601,
      historyId: 'h-arif',
    });
    v2.setEpic(peerA, { status: 'On track', by: 'Dewi', byAgent: true, at: 602, historyId: 'h-epic-1' });
    v2.approve(peerB, { task: taskId, side: 'engineering', person: 'Arif', at: 603, historyId: 'h-app-1' });

    syncOneWay(peerA, peerB);
    syncOneWay(peerB, peerA);

    for (const d of [peerA, peerB]) {
      const s = v2.readEpic(d);
      const sumHist = v2.summaryHistory(s, taskId);
      expect(sumHist.map((e) => e.id)).toEqual(expect.arrayContaining(['h-dewi', 'h-arif']));
      expect(v2.epicHistory(s).map((e) => e.id)).toContain('h-epic-1');
      expect(v2.approvalHistory(s, taskId, 'engineering').map((e) => e.id)).toContain('h-app-1');
    }

    stopSignA();
    stopSignB();
    stopGuardA();
    stopGuardB();
    listB.destroy();
  });

  it('M1 T1.3: accepts valid signed plan approvals from product and engineering, and refuses forged or sales plan approvals', () => {
    const { doc: peerA, list: listA, dewi, arif, sari } = setupBoard();
    v2.setEpic(peerA, { approach: 'Inline card form', by: 'Dewi', byAgent: false, at: 500 });

    const peerB = cloneDoc(peerA);
    const listB = new MemberList(peerB, () => rootOf(peerB));
    const stopGuardA = guardV2(peerA, listA);
    const stopGuardB = guardV2(peerB, listB);

    // Valid product plan approval signed by Dewi
    const prodApp = signV2(peerA, dewi, 'approval', {
      task: v2.PLAN_APPROVAL_TARGET,
      side: 'product',
      person: 'Dewi',
      at: 510,
      summaryVersion: 1,
      summaryHash: v2.planHash(v2.readEpic(peerA).epic!),
      heads: {},
    });
    v2.approvalsMap(peerA).set(v2.approvalKey(v2.PLAN_APPROVAL_TARGET, 'product'), prodApp);

    // Valid engineering plan approval signed by Arif
    const engApp = signV2(peerA, arif, 'approval', {
      task: v2.PLAN_APPROVAL_TARGET,
      side: 'engineering',
      person: 'Arif',
      at: 520,
      summaryVersion: 1,
      summaryHash: v2.planHash(v2.readEpic(peerA).epic!),
      heads: {},
    });
    v2.approvalsMap(peerA).set(v2.approvalKey(v2.PLAN_APPROVAL_TARGET, 'engineering'), engApp);

    syncOneWay(peerA, peerB);
    expect(v2.planStatus(v2.readEpic(peerB)).status).toBe('agreed');

    // Forged sales plan approval on a third doc -> refused and reverted by peerB's guard
    const peerC = cloneDoc(peerB);
    const forgedSales = signV2(peerC, sari, 'approval', {
      task: v2.PLAN_APPROVAL_TARGET,
      side: 'product',
      person: 'Sari',
      at: 530,
      summaryVersion: 1,
      summaryHash: v2.planHash(v2.readEpic(peerC).epic!),
      heads: {},
    });
    v2.approvalsMap(peerC).set(v2.approvalKey(v2.PLAN_APPROVAL_TARGET, 'product'), forgedSales);
    syncOneWay(peerC, peerB);
    expect(v2.approvalsMap(peerB).get(v2.approvalKey(v2.PLAN_APPROVAL_TARGET, 'product'))?.person).toBe('Dewi');

    // Wrong-side plan approval (Dewi product tries to sign engineering slot) -> refused
    const wrongSide = signV2(peerC, dewi, 'approval', {
      task: v2.PLAN_APPROVAL_TARGET,
      side: 'engineering',
      person: 'Dewi',
      at: 540,
      summaryVersion: 1,
      summaryHash: v2.planHash(v2.readEpic(peerC).epic!),
      heads: {},
    });
    v2.approvalsMap(peerC).set(v2.approvalKey(v2.PLAN_APPROVAL_TARGET, 'engineering'), wrongSide);
    syncOneWay(peerC, peerB);
    expect(v2.approvalsMap(peerB).get(v2.approvalKey(v2.PLAN_APPROVAL_TARGET, 'engineering'))?.person).toBe('Arif');

    stopGuardA();
    stopGuardB();
    listB.destroy();
  });
});
