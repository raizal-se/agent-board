import { v2 } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { devicePk, newDeviceKey, type DeviceKey } from './device';
import { approve as approveMember, makeRoot, MemberList, rootOf } from './members';
import { checkV2, guardV2, signV2, V2_GUARD } from './v2-guard';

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
    anchor: { x: 10, y: 20, label: 'Pay button' },
    type: 'comment',
    by: 'Sari',
    text: 'Can guests pay?',
    at: 12,
    id: 'th1',
  });
  v2.setSummary(doc, { task: taskId, goal: 'Form', decided: [], open: [], doneWhen: ['Works'], size: 'S', by: 'Dewi', at: 13 });

  return { doc, list, dewi, arif, nia, sari, taskId, compId, threadId };
}

function cloneDoc(src: Y.Doc): Y.Doc {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(src));
  return copy;
}

describe('signV2 and checkV2', () => {
  it('signs and checks all 5 record kinds for valid members', () => {
    const { doc, list, dewi, arif, compId, taskId, threadId } = setupBoard();

    const ver = signV2(doc, arif, 'version', {
      id: 'v1',
      component: compId,
      text: '<form>v1</form>',
      hash: v2.versionsMap(doc).get('v0')!.hash, // placeholder, replaced below
      gone: false,
      prev: 'v0',
      by: 'Arif',
      byAgent: true,
      thread: threadId,
      undoOf: null,
      at: 20,
    });
    // Hash does not match '<form>v1</form>' -> false
    expect(checkV2(doc, list, 'version', ver)).toBe(false);

    // Build a version with the real hash via addVersion, then sign it
    const tempDoc = cloneDoc(doc);
    v2.addVersion(tempDoc, { component: compId, text: '<form>v1</form>', by: 'Arif', byAgent: true, thread: threadId, at: 20, id: 'v1' });
    const rawVer = v2.versionsMap(tempDoc).get('v1')!;
    const goodVer = signV2(doc, arif, 'version', rawVer);
    expect(checkV2(doc, list, 'version', goodVer)).toBe(true);
    expect(checkV2(doc, list, 'version', { ...goodVer, text: '<form>tampered</form>' })).toBe(false);

    const claim = signV2(doc, arif, 'claim', { person: 'Arif', at: 21 });
    expect(checkV2(doc, list, 'claim', claim)).toBe(true);
    expect(checkV2(doc, list, 'claim', { ...claim, at: 22 })).toBe(false);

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

    const lease = signV2(doc, arif, 'lease', { component: compId, thread: threadId, person: 'Arif', at: 23 });
    expect(checkV2(doc, list, 'lease', lease)).toBe(true);

    const accepted = signV2(doc, dewi, 'suggestion-accepted', { by: 'Dewi', at: 24 });
    expect(checkV2(doc, list, 'suggestion-accepted', accepted)).toBe(true);
  });

  it('returns undefined for an unknown device and false for impersonation or wrong side', () => {
    const { doc, list, dewi, arif, sari, taskId, compId } = setupBoard();
    const stranger = newDeviceKey();

    const strangerClaim = signV2(doc, stranger, 'claim', { person: 'Stranger', at: 30 });
    expect(checkV2(doc, list, 'claim', strangerClaim)).toBeUndefined();

    // Impersonation: Arif's key signing as Dewi
    const fakeClaim = signV2(doc, arif, 'claim', { person: 'Dewi', at: 31 });
    expect(checkV2(doc, list, 'claim', fakeClaim)).toBe(false);

    // Sales cannot claim or approve
    const salesClaim = signV2(doc, sari, 'claim', { person: 'Sari', at: 32 });
    expect(checkV2(doc, list, 'claim', salesClaim)).toBe(false);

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
    const listB = new MemberList(peerB, () => rootOf(peerB));
    const stopA = guardV2(peerA, listA);

    // Sales writes a claim and an approval straight into peerB (even signed by Sari's device!)
    const salesClaim = signV2(peerB, sari, 'claim', { person: 'Sari', at: 50 });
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

    // Sync peerB -> peerA
    Y.applyUpdate(peerA, Y.encodeStateAsUpdate(peerB));

    const stateA = v2.readEpic(peerA);
    const th = stateA.threads.find((t) => t.id === threadId)!;
    expect(th.claim).toBeNull();
    expect(th.state).toBe('unclaimed');
    expect(stateA.approvals).toEqual([]);
    expect(origins).toContain(V2_GUARD);

    stopA();
    listB.destroy();
  });

  it('puts back a product member approving the engineering slot', () => {
    const { doc, list, dewi, taskId, compId } = setupBoard();
    const stop = guardV2(doc, list);
    const summary = v2.summariesMap(doc).get(taskId)!;
    const bad = signV2(doc, dewi, 'approval', {
      task: taskId,
      side: 'engineering',
      person: 'Dewi',
      at: 60,
      summaryVersion: summary.version,
      summaryHash: summary.hash,
      heads: { [compId]: 'v0' },
    });
    v2.approve(doc, bad);
    expect(v2.readEpic(doc).approvals).toEqual([]);
    stop();
  });

  it('Review Focus 1: two signed claims merged in both orders keep the same resolveClaim winner', () => {
    const { doc: base, nia, arif, threadId } = setupBoard();

    const mergeOrder = (first: 'nia' | 'arif', niaAt: number, arifAt: number) => {
      const docNia = cloneDoc(base);
      const docArif = cloneDoc(base);
      const docMerged = cloneDoc(base);

      const listMerged = new MemberList(docMerged, () => rootOf(docMerged));
      const stop = guardV2(docMerged, listMerged);

      const claimNia = signV2(docNia, nia, 'claim', { person: 'Nia', at: niaAt });
      const claimArif = signV2(docArif, arif, 'claim', { person: 'Arif', at: arifAt });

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

    // Earlier `at` wins regardless of merge order
    const ab = mergeOrder('nia', 100, 200);
    const ba = mergeOrder('arif', 100, 200);
    expect(ab.winner).toEqual(ab.expected);
    expect(ba.winner).toEqual(ba.expected);
    expect(ab.winner!.person).toBe('Nia');
    expect(ba.winner!.person).toBe('Nia');

    // Same `at` tie breaks by lower device id regardless of merge order
    const tieAB = mergeOrder('nia', 150, 150);
    const tieBA = mergeOrder('arif', 150, 150);
    expect(tieAB.winner).toEqual(tieAB.expected);
    expect(tieBA.winner).toEqual(tieBA.expected);
    expect(tieAB.winner).toEqual(tieBA.winner);

    // Deterministic clientID check: both peers running guardV2 converge even when the loser has higher clientID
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

      const claimNia = signV2(docNia, nia, 'claim', { person: 'Nia', at: 100 });
      const claimArif = signV2(docArif, arif, 'claim', { person: 'Arif', at: 200 });
      v2.setClaim(docNia, threadId, claimNia);
      v2.setClaim(docArif, threadId, claimArif);

      const uNia = Y.encodeStateAsUpdate(docNia);
      const uArif = Y.encodeStateAsUpdate(docArif);
      Y.applyUpdate(docNia, uArif);
      Y.applyUpdate(docArif, uNia);

      expect(v2.readEpic(docNia).threads.find((t) => t.id === threadId)!.claim).toEqual(claimNia);
      expect(v2.readEpic(docArif).threads.find((t) => t.id === threadId)!.claim).toEqual(claimNia);
      stopNia();
      stopArif();
      listNia.destroy();
      listArif.destroy();
    }
  });

  it('allows releasing a claim and a later person picking it up', () => {
    const { doc, list, nia, arif, threadId } = setupBoard();
    const stop = guardV2(doc, list);

    const claimNia = signV2(doc, nia, 'claim', { person: 'Nia', at: 100 });
    v2.setClaim(doc, threadId, claimNia);
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim?.person).toBe('Nia');

    v2.setClaim(doc, threadId, null);
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim).toBeNull();

    const claimArif = signV2(doc, arif, 'claim', { person: 'Arif', at: 200 });
    v2.setClaim(doc, threadId, claimArif);
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim?.person).toBe('Arif');

    stop();
  });

  it('puts back a version with a bad hash and restores the component head', () => {
    const { doc, list, arif, compId, threadId } = setupBoard();
    const stop = guardV2(doc, list);

    const badVer = signV2(doc, arif, 'version', {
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
    doc.transact(() => {
      v2.versionsMap(doc).set(badVer.id, badVer);
      v2.componentsMap(doc).get(compId)!.set('head', badVer.id);
    });

    const state = v2.readEpic(doc);
    expect(state.versions['v-bad']).toBeUndefined();
    expect(state.components.find((c) => c.id === compId)!.head).toBe('v0');
    stop();
  });

  it('guards leases and suggestion acceptances against sales or unsigned writes', () => {
    const { doc, list, dewi, arif, sari, compId, threadId } = setupBoard();
    const stop = guardV2(doc, list);

    // Valid lease from Arif is kept
    const goodLease = signV2(doc, arif, 'lease', { component: compId, thread: threadId, person: 'Arif', at: 80 });
    v2.setLease(doc, goodLease);
    expect(v2.readEpic(doc).leases[compId]).toEqual(goodLease);

    // Sales tries to overwrite lease -> restored to Arif's lease
    const badLease = signV2(doc, sari, 'lease', { component: compId, thread: threadId, person: 'Sari', at: 81 });
    v2.setLease(doc, badLease);
    expect(v2.readEpic(doc).leases[compId]).toEqual(goodLease);

    // Suggestion acceptance: sales is put back, product is kept
    const msgId = v2.addMessage(doc, { thread: threadId, by: 'Sari', byAgent: false, to: 'thread', text: 'Maybe yes', suggestion: true, at: 82 });
    const salesAccept = signV2(doc, sari, 'suggestion-accepted', { by: 'Sari', at: 83 });
    v2.acceptSuggestion(doc, msgId, salesAccept);
    expect(v2.messagesMap(doc).get(msgId)!.suggestion!.accepted).toBeNull();

    const dewiAccept = signV2(doc, dewi, 'suggestion-accepted', { by: 'Dewi', at: 84 });
    v2.acceptSuggestion(doc, msgId, dewiAccept);
    expect(v2.messagesMap(doc).get(msgId)!.suggestion!.accepted).toEqual(dewiAccept);

    stop();
  });

  it('holds a record from an unknown device until the member list updates', () => {
    const { doc, list, dewi, threadId } = setupBoard();
    const stop = guardV2(doc, list);

    const late: DeviceKey = newDeviceKey();
    const lateClaim = signV2(doc, late, 'claim', { person: 'Budi', at: 90 });
    v2.setClaim(doc, threadId, lateClaim);

    // Held while Budi is not on the member list yet
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim).toEqual(lateClaim);

    // Once approved as engineering, stays kept
    approveMember(doc, dewi, { pk: devicePk(late), name: 'Budi', side: 'engineering', kind: 'browser' }, 91);
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim).toEqual(lateClaim);

    // Now test one that turns out to be sales -> put back on member list update
    v2.setClaim(doc, threadId, null);
    const lateSales: DeviceKey = newDeviceKey();
    const lateSalesClaim = signV2(doc, lateSales, 'claim', { person: 'Rina', at: 92 });
    v2.setClaim(doc, threadId, lateSalesClaim);
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim).toEqual(lateSalesClaim);

    approveMember(doc, dewi, { pk: devicePk(lateSales), name: 'Rina', side: 'sales', kind: 'browser' }, 93);
    expect(v2.readEpic(doc).threads.find((t) => t.id === threadId)!.claim).toBeNull();

    stop();
  });
});
