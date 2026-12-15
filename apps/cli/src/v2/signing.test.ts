import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { v2 as modelV2 } from '@agent-board/model';
import {
  approve as approveMember,
  autoSignV2,
  checkV2,
  devicePk,
  guardV2,
  makeRoot,
  MemberList,
  newDeviceKey,
} from '@agent-board/sync/peer';
import { newShare, saveNetwork, sealOwnV2Records } from '../network';
import { startBoard } from '../board';
import { seedV1Board } from '../test-helpers';
import { DOC_FILE, loadDoc, saveDoc, STATE_DIR } from '../store';
import { writeOwner } from '../agent-wait';
import { applyInbox, clearBoardPid, writeBoardPid } from './inbox';
import { replyToFolder } from './reply';

const temps: string[] = [];
function tempDir(prefix = 'ab-v2-i0-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

/** Syncs all changes from `from` into `to` as a remote update (`tr.local === false`). */
function syncOneWay(from: Y.Doc, to: Y.Doc) {
  const update = Y.encodeStateAsUpdate(from, Y.encodeStateVector(to));
  if (update.length > 0) Y.applyUpdate(to, update, 'remote-peer');
}

describe('I0-cli v2 signing and JSON inbox integration', () => {
  it('reply delivered via JSON inbox to a running, shared board is signed by autoSignV2 and accepted by a second peer guardV2', () => {
    const dir = tempDir();
    const arifDev = newDeviceKey();
    const dewiDev = newDeviceKey();
    const arifPk = devicePk(arifDev);
    const dewiPk = devicePk(dewiDev);

    // Arif creates and shares a v2 epic
    const arifDoc = modelV2.createEpicDoc(
      { title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null },
      { id: 'epic-shared-1' },
    );
    makeRoot(arifDoc, arifDev, { name: 'Arif', side: 'engineering', kind: 'cli' });
    approveMember(arifDoc, arifDev, { pk: dewiPk, name: 'Dewi', side: 'product', kind: 'browser' });

    const arifList = new MemberList(arifDoc, () => arifPk);
    const stopSign = autoSignV2(arifDoc, { device: arifDev, name: 'Arif' });
    const stopArifGuard = guardV2(arifDoc, arifList);

    // Second peer (Dewi) starts from the initial shared board with guardV2 active
    const dewiDoc = new Y.Doc();
    syncOneWay(arifDoc, dewiDoc);
    const dewiList = new MemberList(dewiDoc, () => arifPk);
    const stopDewiGuard = guardV2(dewiDoc, dewiList);

    try {
      // Arif creates a task, component, thread, claims it, enters agent-working, writes a version, and takes a lease
      const taskId = modelV2.addTask(arifDoc, { title: 'Card form UI', goal: 'Pay by card', by: 'Arif', at: 1 });
      const compId = modelV2.addComponent(arifDoc, {
        task: taskId,
        type: 'page',
        title: 'Pay screen',
        file: 'pay-screen.html',
        text: '<main>v1</main>',
        by: 'Arif',
        byAgent: true,
        at: 2,
      });
      const thId = modelV2.addThread(arifDoc, {
        task: taskId,
        component: compId,
        anchor: { x: 0.5, y: 0.5, label: 'Email' },
        by: 'Dewi',
        text: 'Add email?',
        at: 3,
      });
      modelV2.setClaim(arifDoc, thId, { person: 'Arif', device: arifPk, at: 4 });
      modelV2.setThreadState(arifDoc, thId, 'agent-working');
      const v2Id = modelV2.addVersion(arifDoc, {
        component: compId,
        text: '<main>v2</main>',
        by: 'Arif',
        byAgent: true,
        thread: thId,
        at: 5,
      })!;
      modelV2.setLease(arifDoc, { component: compId, thread: thId, person: 'Arif', at: 5 });

      // Sync signed version + signed lease to Dewi's doc; Dewi's guardV2 accepts them
      syncOneWay(arifDoc, dewiDoc);
      const dewiBefore = modelV2.readEpic(dewiDoc);
      expect(dewiBefore.versions[v2Id]?.sig).toBeTruthy();
      expect(dewiBefore.leases[compId]?.sig).toBeTruthy();

      // Save Arif's doc to disk and mark board as running
      writeOwner(dir, { name: 'Arif', side: 'engineering' });
      saveDoc(arifDoc, join(dir, STATE_DIR, DOC_FILE));
      writeBoardPid(dir, process.pid);

      // `agent-board reply` queues a JSON intent into `.agent-board/inbox/`
      const res = replyToFolder(dir, { thread: thId, by: 'Arif', text: 'Added email field.' });
      expect(res.delivery).toBe('inbox');
      expect(res.change).toEqual([v2Id]);

      // Running board applies the JSON intent in a local transaction -> autoSignV2 signs the lease removal
      expect(applyInbox(arifDoc, dir)).toBe(1);

      // Sync Arif's doc to Dewi's doc -> Dewi's guardV2 MUST accept the reply and the signed lease removal
      syncOneWay(arifDoc, dewiDoc);
      const dewiAfter = modelV2.readEpic(dewiDoc);
      expect(dewiAfter.threads.find((t) => t.id === thId)?.state).toBe('change-ready');
      expect(dewiAfter.messages.some((m) => m.thread === thId && m.byAgent && m.text === 'Added email field.' && m.change?.[0] === v2Id)).toBe(true);
      expect(dewiAfter.leases[compId]).toBeUndefined();
    } finally {
      clearBoardPid(dir, process.pid);
      stopDewiGuard();
      stopArifGuard();
      stopSign();
      arifDoc.destroy();
      dewiDoc.destroy();
    }
  });

  it('no-board fallback signs reply and lease removal when the folder is shared', () => {
    const dir = tempDir();
    const arifDev = newDeviceKey();
    const arifPk = devicePk(arifDev);

    const arifDoc = modelV2.createEpicDoc(
      { title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null },
      { id: 'epic-shared-offline' },
    );
    makeRoot(arifDoc, arifDev, { name: 'Arif', side: 'engineering', kind: 'cli' });
    const stopSign = autoSignV2(arifDoc, { device: arifDev, name: 'Arif' });

    const taskId = modelV2.addTask(arifDoc, { title: 'API', goal: 'API', by: 'Arif', at: 1 });
    const compId = modelV2.addComponent(arifDoc, {
      task: taskId,
      type: 'markdown',
      title: 'Endpoints',
      file: 'endpoints.md',
      text: '# API\n',
      by: 'Arif',
      byAgent: true,
      at: 2,
    });
    const thId = modelV2.addThread(arifDoc, {
      task: taskId,
      component: compId,
      anchor: { x: 0.2, y: 0.2, label: 'POST' },
      by: 'Arif',
      text: 'Add timeout',
      at: 3,
    });
    modelV2.setClaim(arifDoc, thId, { person: 'Arif', device: arifPk, at: 4 });
    modelV2.setThreadState(arifDoc, thId, 'agent-working');
    modelV2.setLease(arifDoc, { component: compId, thread: thId, person: 'Arif', at: 5 });
    stopSign();

    // Second peer starts with Arif's signed lease
    const peerDoc = new Y.Doc();
    syncOneWay(arifDoc, peerDoc);
    const peerList = new MemberList(peerDoc, () => arifPk);
    const stopPeerGuard = guardV2(peerDoc, peerList);

    // Save to disk with network.json (shared), NO board.pid (board not running)
    saveDoc(arifDoc, join(dir, STATE_DIR, DOC_FILE));
    saveNetwork(dir, newShare('epic-shared-offline', arifDev, 'http://localhost:4748'));

    const res = replyToFolder(dir, { thread: thId, by: 'Arif', text: 'Offline reply.' }, { device: arifDev });
    expect(res.delivery).toBe('direct');

    const saved = loadDoc(join(dir, STATE_DIR, DOC_FILE));
    syncOneWay(saved, peerDoc);
    const peerState = modelV2.readEpic(peerDoc);
    expect(peerState.leases[compId]).toBeUndefined();
    expect(peerState.threads.find((t) => t.id === thId)?.state).toBe('change-ready');
    expect(peerState.messages.some((m) => m.text === 'Offline reply.')).toBe(true);

    stopPeerGuard();
    saved.destroy();
    arifDoc.destroy();
    peerDoc.destroy();
  });

  it('a solo v2 board edited before sharing gets its own records signed when sharing starts and passes peer guardV2', () => {
    const dewiDev = newDeviceKey();
    const dewiPk = devicePk(dewiDev);

    // Solo v2 board edited before sharing (no autoSignV2, no root yet)
    const doc = modelV2.createEpicDoc(
      { title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null },
      { id: 'epic-pre-share' },
    );
    const taskId = modelV2.addTask(doc, { title: 'Flow', goal: 'One screen', by: 'Dewi', at: 1 });
    const compId = modelV2.addComponent(doc, {
      task: taskId,
      type: 'markdown',
      title: 'Notes',
      file: 'notes.md',
      text: '# Notes\n',
      by: 'Dewi',
      byAgent: true,
      at: 2,
    });
    const thId = modelV2.addThread(doc, {
      task: taskId,
      component: compId,
      anchor: { x: 0.3, y: 0.3, label: 'Note' },
      type: 'question',
      by: 'Dewi',
      text: 'Confirm flow?',
      at: 3,
    });
    modelV2.setClaim(doc, thId, { person: 'Dewi', device: 'local-unsigned', at: 4 });
    // Clear device so it represents a pre-share unsigned local claim
    const thMap = modelV2.threadsMap(doc).get(thId)!;
    thMap.set('claim', { person: 'Dewi', device: '', at: 4 });
    modelV2.setThreadState(doc, thId, 'agent-working');
    modelV2.setLease(doc, { component: compId, thread: thId, person: 'Dewi', at: 5 });
    modelV2.setSummary(doc, {
      task: taskId,
      goal: 'One screen',
      decided: [],
      open: [],
      doneWhen: ['Done'],
      size: 'S',
      by: 'Dewi',
      at: 6,
    });
    modelV2.approve(doc, { task: taskId, side: 'product', person: 'Dewi', at: 7 });
    const sugMsgId = modelV2.addMessage(doc, {
      thread: thId,
      by: 'Sari',
      byAgent: false,
      to: 'thread',
      text: 'Yes.',
      suggestion: true,
      at: 8,
    });
    modelV2.acceptSuggestion(doc, sugMsgId, { by: 'Dewi', at: 9 });

    // Confirm everything is unsigned before sharing
    const before = modelV2.readEpic(doc);
    const verId = before.components[0]!.head;
    expect(before.versions[verId]!.sig).toBeUndefined();
    expect(before.threads[0]!.claim!.sig).toBeUndefined();
    expect(before.approvals[0]!.sig).toBeUndefined();
    expect(before.leases[compId]!.sig).toBeUndefined();
    expect(before.messages.find((m) => m.id === sugMsgId)!.suggestion!.accepted!.sig).toBeUndefined();

    // Sharing starts: sealOwnV2Records + makeRoot
    doc.transact(() => {
      sealOwnV2Records(doc, dewiDev, 'Dewi');
      makeRoot(doc, dewiDev, { name: 'Dewi', side: 'product', kind: 'cli' });
    });

    const list = new MemberList(doc, () => dewiPk);
    const after = modelV2.readEpic(doc);
    expect(checkV2(doc, list, 'version', after.versions[verId]!)).toBe(true);
    expect(checkV2(doc, list, 'claim', after.threads[0]!.claim!, { thread: thId })).toBe(true);
    expect(checkV2(doc, list, 'approval', after.approvals[0]!)).toBe(true);
    expect(checkV2(doc, list, 'lease', after.leases[compId]!)).toBe(true);
    expect(
      checkV2(doc, list, 'suggestion-accepted', after.messages.find((m) => m.id === sugMsgId)!.suggestion!.accepted!, {
        message: sugMsgId,
      }),
    ).toBe(true);

    // Sync to a fresh peer that already has guardV2 attached -> all records are accepted
    const peerDoc = new Y.Doc();
    const peerList = new MemberList(peerDoc, () => dewiPk);
    const stopPeerGuard = guardV2(peerDoc, peerList);
    syncOneWay(doc, peerDoc);

    const peerState = modelV2.readEpic(peerDoc);
    expect(peerState.versions[verId]?.sig).toBe(after.versions[verId]!.sig);
    expect(peerState.threads[0]?.claim?.sig).toBe(after.threads[0]!.claim!.sig);
    expect(peerState.approvals[0]?.sig).toBe(after.approvals[0]!.sig);
    expect(peerState.leases[compId]?.sig).toBe(after.leases[compId]!.sig);
    expect(peerState.messages.find((m) => m.id === sugMsgId)?.suggestion?.accepted?.sig).toBe(
      after.messages.find((m) => m.id === sugMsgId)!.suggestion!.accepted!.sig,
    );

    stopPeerGuard();
    doc.destroy();
    peerDoc.destroy();
  });

  it('startBoard switches to watchV2Folder and mirrors files when a v2 doc arrives on an empty joined folder', async () => {
    const dir = tempDir('ab-v2-join-switch-');
    // An existing v1 board: a new folder would start as a v2 epic and not need the switch.
    seedV1Board(dir);
    const webDir = tempDir('ab-v2-web-');
    writeFileSync(join(webDir, 'index.html'), '<!doctype html>');
    const board = await startBoard({
      folder: dir,
      webDir,
      identity: { name: 'Arif', side: 'engineering' },
      port: 0,
      poll: true,
      log: () => {},
      agentCheckMs: 0,
      shareCheckMs: 0,
    });
    try {
      await board.ready;
      const src = modelV2.createEpicDoc(
        { title: 'Checkout', problem: 'Slow', goal: 'Fast', limits: 'None', customerVoice: null },
        { id: 'epic-joined-1' },
      );
      Y.applyUpdate(board.doc, Y.encodeStateAsUpdate(src), 'remote-peer');
      src.destroy();

      // Mirror runs synchronously on watchV2Folder start
      expect(existsSync(join(dir, 'epic.md'))).toBe(true);
      expect(readFileSync(join(dir, 'epic.md'), 'utf8')).toContain('# Checkout');
    } finally {
      await board.stop();
    }
  });
});
