import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { mirrorEpic, nodeMirrorFs, taskDirName, type MirrorFs } from './mirror';
import { checkEditPermission, onFileDeleted, onFileSaved, V2FileTracker } from './attribute';

const temps: string[] = [];
function tempDir(prefix = 'ab-v2-c2-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

/** Recursively collect relative file paths and their contents for comparing two mirrored folders. */
function snapshotFolder(root: string, base = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(join(root, base)).sort()) {
    const rel = base ? `${base}/${name}` : name;
    const abs = join(root, rel);
    if (statSync(abs).isDirectory()) Object.assign(out, snapshotFolder(root, rel));
    else out[rel] = readFileSync(abs, 'utf8');
  }
  return out;
}

describe('C2 mirrorEpic', () => {
  it('writes epic.md, NN-slug task folders, summaries, and component heads; deletes gone heads', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();

    const first = mirrorEpic(doc, dir);
    expect(first.written).toContain('epic.md');
    expect(first.written).toContain('01-checkout-flow/summary.md');
    expect(first.written).toContain('02-card-form-ui/pay-screen.html');
    expect(first.written).toContain('03-payments-api/payment-sequence.mmd');
    expect(first.written).toContain('05-refund-in-one-tap/refund.md');

    // Second mirror writes nothing (no watch loop)
    const writeSpy = vi.fn(nodeMirrorFs.writeFileSync);
    const spyFs: MirrorFs = { ...nodeMirrorFs, writeFileSync: writeSpy };
    const second = mirrorEpic(doc, dir, spyFs);
    expect(second.written).toEqual([]);
    expect(writeSpy).not.toHaveBeenCalled();

    // Deleting a component (gone version) removes its file on mirror
    modelV2.addVersion(doc, {
      component: modelV2.DEMO_IDS.validationRules,
      text: '',
      gone: true,
      by: 'Arif',
      byAgent: true,
    });
    const third = mirrorEpic(doc, dir);
    expect(third.removed).toContain('02-card-form-ui/validation-rules.md');
    expect(snapshotFolder(dir)['02-card-form-ui/validation-rules.md']).toBeUndefined();
  });

  it('two CLIs mirroring the same doc produce identical folders', () => {
    const doc = modelV2.demoEpic();
    const dirA = tempDir('ab-cli-a-');
    const dirB = tempDir('ab-cli-b-');

    mirrorEpic(doc, dirA);
    mirrorEpic(doc, dirB);

    expect(snapshotFolder(dirA)).toEqual(snapshotFolder(dirB));
  });
});

describe('C2 onFileSaved, attribute, and leases', () => {
  it('Review Focus 2: leased by another agent -> put-back, file restored, no version made', () => {
    const doc = modelV2.demoEpic();
    // Arif's agent holds a lease on c-pay-screen via an agent-working thread
    const th = modelV2.addThread(doc, {
      task: modelV2.DEMO_IDS.tasks.ui,
      component: modelV2.DEMO_IDS.payScreen,
      anchor: { x: 10, y: 10, label: 'Pay' },
      by: 'Dewi',
      text: 'Tweak button',
    });
    modelV2.setClaim(doc, th, { person: 'Arif', device: 'd-arif', at: 100 });
    modelV2.setThreadState(doc, th, 'agent-working');
    modelV2.setLease(doc, {
      component: modelV2.DEMO_IDS.payScreen,
      thread: th,
      person: 'Arif',
      at: 101,
    });

    const dir = tempDir();
    mirrorEpic(doc, dir);

    const beforeState = modelV2.readEpic(doc);
    const originalHead = beforeState.components.find((c) => c.id === modelV2.DEMO_IDS.payScreen)!.head;
    const originalText = beforeState.versions[originalHead]!.text;
    const relPath = '02-card-form-ui/pay-screen.html';
    const absPath = join(dir, relPath);

    // Nia's agent overwrites the file on disk and saves
    writeFileSync(absPath, '<main>Nia tried to overwrite</main>\n', 'utf8');
    const putBacks: { path: string; why: string }[] = [];
    const outcome = onFileSaved(
      doc,
      dir,
      relPath,
      '<main>Nia tried to overwrite</main>\n',
      { person: 'Nia', side: 'engineering', device: 'd-nia' },
      { onPutBack: (e) => putBacks.push({ path: e.path, why: e.why }) },
    );

    expect(outcome.result).toBe('put-back');
    expect(outcome.why).toBe("Waiting its turn: Arif's agent is changing Pay screen");
    // File restored on disk
    expect(readFileSync(absPath, 'utf8')).toBe(originalText);
    // No new version made
    const afterState = modelV2.readEpic(doc);
    expect(afterState.components.find((c) => c.id === modelV2.DEMO_IDS.payScreen)!.head).toBe(originalHead);
    expect(putBacks).toEqual([{ path: relPath, why: "Waiting its turn: Arif's agent is changing Pay screen" }]);
  });

  it('Default 4: editing another author component without a claim is put back; drafting own component is allowed', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    // Pay screen was authored by Dewi's agent; Nia has no claim on Card form UI
    const relPay = '02-card-form-ui/pay-screen.html';
    const originalPay = readFileSync(join(dir, relPay), 'utf8');
    writeFileSync(join(dir, relPay), '<main>Unauthorized</main>', 'utf8');

    const denied = onFileSaved(doc, dir, relPay, '<main>Unauthorized</main>', {
      person: 'Nia',
      side: 'engineering',
    });
    expect(denied.result).toBe('put-back');
    expect(denied.why).toBeTruthy();
    expect(readFileSync(join(dir, relPay), 'utf8')).toBe(originalPay);

    // Dewi's agent can draft on her own component (refund.md) when nobody holds a claim on it
    const relRefund = '05-refund-in-one-tap/refund.md';
    const nextRefund = '# Refund in one tap\n\nUpdated draft.\n';
    const allowed = onFileSaved(doc, dir, relRefund, nextRefund, {
      person: 'Dewi',
      side: 'product',
      device: 'd-dewi',
    });
    expect(allowed.result).toBe('version');
    const state = modelV2.readEpic(doc);
    const comp = state.components.find((c) => c.file === 'refund.md')!;
    expect(state.versions[comp.head]!.text).toBe(nextRefund);
  });

  it('signs versions and leases with injected seal and records the agent-working thread', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    // Nia claims a thread on Card form UI and enters agent-working
    const th = modelV2.addThread(doc, {
      task: modelV2.DEMO_IDS.tasks.ui,
      component: modelV2.DEMO_IDS.payScreen,
      anchor: { x: 20, y: 20, label: 'Button' },
      by: 'Nia',
      text: 'Update label',
    });
    modelV2.setClaim(doc, th, { person: 'Nia', device: 'd-nia', at: 500 });
    modelV2.setThreadState(doc, th, 'agent-working');

    const sealedKinds: string[] = [];
    const seal = <T extends object>(kind: 'version' | 'lease', record: T): T => {
      sealedKinds.push(kind);
      return { ...record, device: 'd-nia', sig: `sig-${kind}` };
    };

    const outcome = onFileSaved(
      doc,
      dir,
      '02-card-form-ui/pay-screen.html',
      '<main>Updated by Nia</main>\n',
      { person: 'Nia', side: 'engineering', device: 'd-nia' },
      { seal },
    );

    expect(outcome.result).toBe('version');
    expect(sealedKinds).toEqual(['version', 'lease']);

    const state = modelV2.readEpic(doc);
    const comp = state.components.find((c) => c.id === modelV2.DEMO_IDS.payScreen)!;
    const headVer = state.versions[comp.head]!;
    expect(headVer.thread).toBe(th);
    expect(headVer.by).toBe('Nia');
    expect(headVer.byAgent).toBe(true);
    expect(headVer.device).toBe('d-nia');
    expect(headVer.sig).toBe('sig-version');

    const lease = state.leases[modelV2.DEMO_IDS.payScreen]!;
    expect(lease).toMatchObject({
      component: modelV2.DEMO_IDS.payScreen,
      thread: th,
      person: 'Nia',
      device: 'd-nia',
      sig: 'sig-lease',
    });
  });

  it('Review Focus 3: delete creates a gone version (undo brings it back); rename within 1s keeps the same component', async () => {
    vi.useFakeTimers();
    try {
      const doc = modelV2.demoEpic();
      const dir = tempDir();
      mirrorEpic(doc, dir);

      const me = { person: 'Dewi', side: 'product' as const, device: 'd-dewi' };
      const tracker = new V2FileTracker(doc, dir, me, { renameWindowMs: 1000 });

      // 1. Rename refund.md -> refund-flow.md within 1 second
      const oldRel = '05-refund-in-one-tap/refund.md';
      const newRel = '05-refund-in-one-tap/refund-flow.md';
      const refundText = readFileSync(join(dir, oldRel), 'utf8');
      const refundId = modelV2.readEpic(doc).components.find((c) => c.file === 'refund.md')!.id;

      tracker.unlink(oldRel);
      vi.advanceTimersByTime(400);
      const renamed = tracker.save(newRel, refundText);
      expect(renamed.result).toBe('version');
      expect(renamed.componentId).toBe(refundId);

      // Advance past rename window: old component must NOT become gone
      vi.advanceTimersByTime(1000);
      const afterRename = modelV2.readEpic(doc);
      const comp = afterRename.components.find((c) => c.id === refundId)!;
      expect(comp.file).toBe('refund-flow.md');
      expect(afterRename.versions[comp.head]!.gone).toBe(false);

      // 2. Delete checkout-steps.html (task 1, which is approved) -> gone version after 1s
      const delRel = '01-checkout-flow/checkout-steps.html';
      const delCompBefore = modelV2.readEpic(doc).components.find((c) => c.file === 'checkout-steps.html')!;
      const delHeadBefore = delCompBefore.head;

      tracker.unlink(delRel);
      vi.advanceTimersByTime(1100);

      const afterDelete = modelV2.readEpic(doc);
      const delCompAfter = afterDelete.components.find((c) => c.id === delCompBefore.id)!;
      const goneVer = afterDelete.versions[delCompAfter.head]!;
      expect(goneVer.gone).toBe(true);
      expect(goneVer.prev).toBe(delHeadBefore);
      // Approval heads no longer match -> approval is invalidated
      const productApproval = afterDelete.approvals.find(
        (a) => a.task === modelV2.DEMO_IDS.tasks.flow && a.side === 'product',
      )!;
      expect(productApproval.heads[delCompBefore.id]).not.toBe(delCompAfter.head);

      // Undo brings it back
      const restoredId = modelV2.addVersion(doc, {
        component: delCompBefore.id,
        text: afterDelete.versions[delHeadBefore]!.text,
        undoOf: goneVer.id,
        by: 'Dewi',
        byAgent: false,
      })!;
      mirrorEpic(doc, dir);
      expect(readFileSync(join(dir, delRel), 'utf8')).toBe(afterDelete.versions[delHeadBefore]!.text);
      expect(modelV2.readEpic(doc).versions[restoredId]!.gone).toBe(false);

      tracker.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles brief, proposal, summary, and new component saves', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const me = { person: 'Dewi', side: 'product' as const };

    // Brief
    const briefRes = onFileSaved(
      doc,
      dir,
      'epic.md',
      '# Checkout v2\n\n## Problem\nSlow.\n\n## Goal\nFast.\n\n## Limits\nNone.\n',
      me,
    );
    expect(briefRes.result).toBe('brief');
    expect(modelV2.readEpic(doc).epic?.title).toBe('Checkout v2');

    // Proposal
    const propRes = onFileSaved(
      doc,
      dir,
      'proposal.md',
      '# Proposal\n\n## 1. Setup\nConfigure keys.\nBefore: 2\n\n## 2. Launch\nShip it.\n',
      me,
    );
    expect(propRes.result).toBe('proposal');
    const propMsg = modelV2.readEpic(doc).messages.find((m) => m.id === propRes.messageId);
    expect(propMsg?.thread).toBe('epic');
    expect(propMsg?.proposal?.tasks).toHaveLength(2);

    // Summary
    const sumRes = onFileSaved(
      doc,
      dir,
      '05-refund-in-one-tap/summary.md',
      '## Goal\nOne tap refund.\n\n## Decided\n- Full refund only\n\n## Open\n\n## Done when\n- Refund succeeds\n\n## Size\nS\n',
      me,
    );
    expect(sumRes.result).toBe('summary');
    expect(modelV2.readEpic(doc).summaries[modelV2.DEMO_IDS.tasks.refund]).toMatchObject({
      goal: 'One tap refund.',
      size: 'S',
    });

    // New component
    const newRes = onFileSaved(
      doc,
      dir,
      '05-refund-in-one-tap/refund-flow.mmd',
      'flowchart LR\n  Order --> Refund --> Done\n',
      me,
    );
    expect(newRes.result).toBe('new-component');
    const created = modelV2.readEpic(doc).components.find((c) => c.id === newRes.componentId);
    expect(created).toMatchObject({
      task: modelV2.DEMO_IDS.tasks.refund,
      type: 'diagram',
      file: 'refund-flow.mmd',
      author: 'Dewi',
      byAgent: true,
    });

    // Direct delete helper works too
    const delRes = onFileDeleted(doc, dir, '05-refund-in-one-tap/refund-flow.mmd', me);
    expect(delRes.result).toBe('version');
    expect(modelV2.readEpic(doc).versions[delRes.versionId!]!.gone).toBe(true);
    expect(taskDirName({ number: 5, title: 'Refund in one tap' })).toBe('05-refund-in-one-tap');
    expect(checkEditPermission(modelV2.readEpic(doc), null, me, modelV2.DEMO_IDS.tasks.refund)).toEqual({
      ok: true,
      thread: null,
    });
  });
});
