import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import * as Y from 'yjs';
import { mirrorEpic, nodeMirrorFs, taskDirName, type MirrorFs } from './mirror';
import { checkEditPermission, isLeaseActive, onFileDeleted, onFileSaved, V2FileTracker } from './attribute';

const temps: string[] = [];
function tempDir(prefix = 'ab-v2-c2-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

/** Recursively collect relative file paths (excluding .agent-board) and their contents. */
function snapshotFolder(root: string, base = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(join(root, base)).sort()) {
    if (name === '.agent-board') continue;
    const rel = base ? `${base}/${name}` : name;
    const abs = join(root, rel);
    if (statSync(abs).isDirectory()) Object.assign(out, snapshotFolder(root, rel));
    else out[rel] = readFileSync(abs, 'utf8');
  }
  return out;
}

describe('C2 mirrorEpic', () => {
  it('writes epic.md, proposal.md, NN-slug task folders, summaries, and component heads; deletes gone heads', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();

    const first = mirrorEpic(doc, dir);
    expect(first.written).toContain('epic.md');
    expect(first.written).toContain('proposal.md');
    expect(first.written).toContain('01-checkout-flow/summary.md');
    expect(first.written).toContain('02-card-form-ui/pay-screen.html');
    expect(first.written).toContain('03-payments-api/payment-sequence.mmd');
    expect(first.written).toContain('05-refund-in-one-tap/refund.md');

    // Second mirror writes nothing (no watch loop)
    const writeSpy = vi.fn(nodeMirrorFs.writeFileSync);
    const spyFs: MirrorFs = {
      ...nodeMirrorFs,
      writeFileSync: (p, data, enc) => {
        if (!p.endsWith('mirror.json')) writeSpy(p, data, enc);
        else nodeMirrorFs.writeFileSync(p, data, enc);
      },
    };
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

  it('removes stale files after a remote rename', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);
    expect(existsSync(join(dir, '05-refund-in-one-tap/refund.md'))).toBe(true);

    modelV2.renameComponent(doc, 'c-refund-draft', { file: 'refund-spec.md', by: 'Dewi' });
    const res = mirrorEpic(doc, dir);
    expect(res.written).toContain('05-refund-in-one-tap/refund-spec.md');
    expect(res.removed).toContain('05-refund-in-one-tap/refund.md');
    expect(existsSync(join(dir, '05-refund-in-one-tap/refund.md'))).toBe(false);
    expect(existsSync(join(dir, '05-refund-in-one-tap/refund-spec.md'))).toBe(true);
  });

  it('blocks path traversal (live and gone), reserved file names, and resolves duplicate file collisions deterministically', () => {
    const parentDir = tempDir('ab-v2-parent-');
    const dir = join(parentDir, 'epic');
    const victimFile = join(parentDir, 'victim.md');
    writeFileSync(victimFile, 'DO NOT TOUCH\n', 'utf8');

    const doc = modelV2.createEpicDoc({
      title: 'Security test',
      problem: 'p',
      goal: 'g',
      limits: 'l',
      customerVoice: null,
    });
    const taskId = modelV2.addTask(doc, { title: 'Core', goal: 'Core', by: 'Dewi', at: 1 });

    // 1. Live path traversal
    modelV2.addComponent(doc, {
      id: 'c-escape',
      task: taskId,
      type: 'markdown',
      title: 'Escape',
      file: '../../escape.md',
      text: 'pwned',
      by: 'Dewi',
      byAgent: true,
      at: 2,
    });
    // 2. Gone path traversal targeting victim.md
    const goneEscape = modelV2.addComponent(doc, {
      id: 'c-gone-escape',
      task: taskId,
      type: 'markdown',
      title: 'Gone escape',
      file: '../../victim.md',
      text: 'x',
      by: 'Dewi',
      byAgent: true,
      at: 3,
    });
    modelV2.addVersion(doc, { component: goneEscape, text: '', gone: true, by: 'Dewi', byAgent: true, at: 4 });
    // 3. Reserved names
    for (const reserved of ['summary.md', 'epic.md', 'proposal.md']) {
      modelV2.addComponent(doc, {
        task: taskId,
        type: 'markdown',
        title: reserved,
        file: reserved,
        text: 'bad',
        by: 'Dewi',
        byAgent: true,
        at: 5,
      });
    }
    // 4. Duplicate file names: earliest `at` (then `id`) wins
    modelV2.addComponent(doc, {
      id: 'c-dup-b',
      task: taskId,
      type: 'markdown',
      title: 'Later',
      file: 'notes.md',
      text: 'later content',
      by: 'Dewi',
      byAgent: true,
      at: 20,
    });
    modelV2.addComponent(doc, {
      id: 'c-dup-a',
      task: taskId,
      type: 'markdown',
      title: 'Earlier',
      file: 'notes.md',
      text: 'earlier content',
      by: 'Dewi',
      byAgent: true,
      at: 10,
    });

    const logs: string[] = [];
    const res = mirrorEpic(doc, dir, { log: (l) => logs.push(l) });

    expect(existsSync(join(parentDir, 'escape.md'))).toBe(false);
    expect(readFileSync(victimFile, 'utf8')).toBe('DO NOT TOUCH\n');
    expect(readFileSync(join(dir, '01-core/notes.md'), 'utf8')).toBe('earlier content');
    expect(res.skipped).toContain('../../escape.md');
    expect(res.skipped).toContain('../../victim.md');
    expect(res.skipped).toContain('summary.md');
    expect(res.skipped).toContain('epic.md');
    expect(res.skipped).toContain('proposal.md');
    expect(res.skipped).toContain('01-core/notes.md');
    expect(logs.some((l) => l.includes('duplicate'))).toBe(true);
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
    const th = modelV2.addThread(doc, {
      task: modelV2.DEMO_IDS.tasks.ui,
      component: modelV2.DEMO_IDS.payScreen,
      anchor: { x: 0.5, y: 0.5, label: 'Pay' },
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
    expect(readFileSync(absPath, 'utf8')).toBe(originalText);
    const afterState = modelV2.readEpic(doc);
    expect(afterState.components.find((c) => c.id === modelV2.DEMO_IDS.payScreen)!.head).toBe(originalHead);
    expect(putBacks).toEqual([{ path: relPath, why: "Waiting its turn: Arif's agent is changing Pay screen" }]);
  });

  it('expires leases when the lease thread is released or resolved', () => {
    const doc = modelV2.demoEpic();
    const th = modelV2.addThread(doc, {
      task: modelV2.DEMO_IDS.tasks.ui,
      component: modelV2.DEMO_IDS.payScreen,
      anchor: { x: 0.5, y: 0.5, label: 'Pay' },
      by: 'Dewi',
      text: 'Tweak button',
    });
    modelV2.setClaim(doc, th, { person: 'Arif', device: 'd-arif', at: 100 });
    modelV2.setThreadState(doc, th, 'agent-working');
    const lease: modelV2.Lease = {
      component: modelV2.DEMO_IDS.payScreen,
      thread: th,
      person: 'Arif',
      at: 101,
    };
    modelV2.setLease(doc, lease);
    expect(isLeaseActive(modelV2.readEpic(doc), lease)).toBe(true);

    // Released thread -> lease is expired
    modelV2.setClaim(doc, th, null);
    expect(isLeaseActive(modelV2.readEpic(doc), lease)).toBe(false);

    // Re-claim and resolve -> lease is expired
    modelV2.setClaim(doc, th, { person: 'Arif', device: 'd-arif', at: 102 });
    modelV2.setThreadState(doc, th, 'resolved');
    expect(isLeaseActive(modelV2.readEpic(doc), lease)).toBe(false);

    // Dewi (original author) can now edit Pay screen despite stale lease record
    const dir = tempDir();
    mirrorEpic(doc, dir);
    const res = onFileSaved(doc, dir, '02-card-form-ui/pay-screen.html', '<main>Updated</main>\n', {
      person: 'Dewi',
      side: 'product',
    });
    expect(res.result).toBe('version');
  });

  it('Default 4: editing another author component without a claim is put back; drafting own component is allowed', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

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

    // Dewi's agent can draft on their own component (refund.md) when nobody holds a claim on it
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

  it('checks brief and summary edits through v2.can (sales refused and put back) and preserves missing epic headings', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const origEpic = readFileSync(join(dir, 'epic.md'), 'utf8');
    const origSummary = readFileSync(join(dir, '01-checkout-flow/summary.md'), 'utf8');
    const sales = { person: 'Sari', side: 'sales' as const };

    // Sales cannot edit epic.md
    writeFileSync(join(dir, 'epic.md'), '# Hacked\n', 'utf8');
    const briefDenied = onFileSaved(doc, dir, 'epic.md', '# Hacked\n', sales);
    expect(briefDenied.result).toBe('put-back');
    expect(readFileSync(join(dir, 'epic.md'), 'utf8')).toBe(origEpic);
    expect(modelV2.readEpic(doc).epic?.title).toBe('Checkout');

    // Sales cannot edit summary.md
    writeFileSync(join(dir, '01-checkout-flow/summary.md'), '## Goal\nHacked\n', 'utf8');
    const sumDenied = onFileSaved(doc, dir, '01-checkout-flow/summary.md', '## Goal\nHacked\n', sales);
    expect(sumDenied.result).toBe('put-back');
    expect(sumDenied.why).toContain('sales');
    expect(readFileSync(join(dir, '01-checkout-flow/summary.md'), 'utf8')).toBe(origSummary);

    // Missing headings in epic.md do NOT blank existing problem/limits
    const partial = onFileSaved(doc, dir, 'epic.md', '# Checkout\n\n## Goal\nNew goal only.\n', {
      person: 'Dewi',
      side: 'product',
    });
    expect(partial.result).toBe('brief');
    const epicAfter = modelV2.readEpic(doc).epic!;
    expect(epicAfter.goal).toBe('New goal only.');
    expect(epicAfter.problem).toBe('Paying takes three pages, and guests get no receipt. Many buyers leave at the card step.');
    expect(epicAfter.limits).toBe('No new payment provider.');
  });

  it('skips echo writes matching the mirror manifest and ignores non-canonical task folders', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const mirroredEpic = readFileSync(join(dir, 'epic.md'), 'utf8');
    const echo = onFileSaved(doc, dir, 'epic.md', mirroredEpic, { person: 'Dewi', side: 'product' });
    expect(echo).toEqual({ result: 'ignored', unchanged: true });

    // Non-canonical folder name "05-wrong-slug" does not match task 5
    const wrongFolder = onFileSaved(doc, dir, '05-wrong-slug/extra.md', '# Extra\n', {
      person: 'Dewi',
      side: 'product',
    });
    expect(wrongFolder.result).toBe('ignored');
  });

  it('signs versions, leases, and renames with injected seal and records the agent-working thread', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const th = modelV2.addThread(doc, {
      task: modelV2.DEMO_IDS.tasks.ui,
      component: modelV2.DEMO_IDS.payScreen,
      anchor: { x: 0.2, y: 0.2, label: 'Button' },
      by: 'Nia',
      text: 'Update label',
    });
    modelV2.setClaim(doc, th, { person: 'Nia', device: 'd-nia', at: 500 });
    modelV2.setThreadState(doc, th, 'agent-working');

    const sealedKinds: string[] = [];
    const seal = <T extends object>(kind: 'version' | 'lease' | 'rename', record: T): T => {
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

  it('Review Focus 3: delete creates a gone version; rename works for both unlink->add and add->unlink and calls seal', () => {
    vi.useFakeTimers();
    try {
      const doc = modelV2.demoEpic();
      const dir = tempDir();
      mirrorEpic(doc, dir);

      const sealedKinds: string[] = [];
      const me = { person: 'Dewi', side: 'product' as const, device: 'd-dewi' };
      const tracker = new V2FileTracker(doc, dir, me, {
        renameWindowMs: 1000,
        seal: (kind, rec) => {
          sealedKinds.push(kind);
          return rec;
        },
      });

      // 1. Rename unlink -> add within 1 s
      const oldRel = '05-refund-in-one-tap/refund.md';
      const newRel = '05-refund-in-one-tap/refund-flow.md';
      const refundText = readFileSync(join(dir, oldRel), 'utf8');
      const refundId = modelV2.readEpic(doc).components.find((c) => c.file === 'refund.md')!.id;

      tracker.unlink(oldRel);
      vi.advanceTimersByTime(400);
      const renamed = tracker.save(newRel, refundText);
      expect(renamed.result).toBe('version');
      expect(renamed.componentId).toBe(refundId);
      expect(sealedKinds).toContain('rename');

      vi.advanceTimersByTime(1000);
      expect(modelV2.readEpic(doc).components.find((c) => c.id === refundId)!.file).toBe('refund-flow.md');

      // 2. Rename add -> unlink within 1 s (chokidar add-before-unlink order)
      const thirdRel = '05-refund-in-one-tap/refund-v2.md';
      tracker.save(thirdRel, refundText);
      vi.advanceTimersByTime(300);
      tracker.unlink(newRel);
      vi.advanceTimersByTime(1000);
      const afterAddFirst = modelV2.readEpic(doc);
      const compAfterAddFirst = afterAddFirst.components.find((c) => c.id === refundId)!;
      expect(compAfterAddFirst.file).toBe('refund-v2.md');
      expect(afterAddFirst.versions[compAfterAddFirst.head]!.gone).toBe(false);
      // No duplicate component created
      expect(afterAddFirst.components.filter((c) => c.task === modelV2.DEMO_IDS.tasks.refund)).toHaveLength(1);

      // 3. Delete checkout-steps.html -> gone version after 1 s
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

  it('summary.md carries the short summary: written to the board, kept when the heading is left out, and mirrored back', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);
    const me = { person: 'Dewi', side: 'product' as const };
    const refund = modelV2.DEMO_IDS.tasks.refund;
    const body = '## Goal\nOne tap refund.\n\n## Decided\n\n## Open\n\n## Done when\n- Refund succeeds\n\n## Size\nS\n';

    const res = onFileSaved(doc, dir, '05-refund-in-one-tap/summary.md', `## Short summary\nRefund a paid order\nin one tap.\n\n${body}`, me);
    expect(res).toMatchObject({ result: 'summary' });
    expect(res.problems).toBeUndefined();
    const saved = modelV2.readEpic(doc).summaries[refund]!;
    expect(saved.short).toBe('Refund a paid order in one tap.');
    expect(saved.hash).toBe(modelV2.summaryHash(saved));

    // An agent that leaves the heading out keeps the short summary, and is told it is missing.
    const kept = onFileSaved(doc, dir, '05-refund-in-one-tap/summary.md', body.replace('One tap refund.', 'One tap refund, any card.'), me);
    expect(kept.problems?.[0]).toContain('## Short summary');
    expect(modelV2.readEpic(doc).summaries[refund]).toMatchObject({ short: 'Refund a paid order in one tap.', goal: 'One tap refund, any card.' });

    mirrorEpic(doc, dir);
    expect(readFileSync(join(dir, '05-refund-in-one-tap/summary.md'), 'utf8')).toContain('## Short summary\nRefund a paid order in one tap.\n');
  });

  it('summary.md ## Delivery survives agent save -> board -> mirror, and a delivery update keeps approvals', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);
    const me = { person: 'Dewi', side: 'product' as const };
    const refund = modelV2.DEMO_IDS.tasks.refund;
    const rel = '05-refund-in-one-tap/summary.md';
    const delivery = [
      'Status: In Review',
      'Milestone: M2 · Refunds · due 2026-12-18',
      'Linear: [SPL-2688](https://linear.app/x/issue/SPL-2688)',
      'PR: [#3171](https://github.com/o/r/pull/3171) open · approved',
      'PR: [#3170](https://github.com/o/r/pull/3170) merged',
      'Staging: live',
      'Production: not yet',
      'Next: Merge #3171 after #3170 is applied',
    ].join('\n');
    const body = (d: string) =>
      `## Short summary\nRefund in one tap.\n\n## Delivery\n${d}\n\n## Goal\nOne tap refund.\n\n## Decided\n\n## Open\n\n## Done when\n- Refund succeeds\n\n## Size\nS\n`;

    expect(onFileSaved(doc, dir, rel, body(delivery), me)).toMatchObject({ result: 'summary' });
    const saved = modelV2.readEpic(doc).summaries[refund]!;
    expect(saved.delivery).toBe(delivery);

    // The mirror writes summary.md back from the board record, with the same section.
    mirrorEpic(doc, dir);
    const mirrored = readFileSync(join(dir, rel), 'utf8');
    expect(mirrored).toContain(`## Delivery\n${delivery}\n`);
    expect(onFileSaved(doc, dir, rel, mirrored, me)).toMatchObject({ result: 'ignored', unchanged: true });

    // A second CLI mirroring the synced doc writes the same file.
    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
    const peerDir = tempDir();
    mirrorEpic(peer, peerDir);
    expect(readFileSync(join(peerDir, rel), 'utf8')).toBe(mirrored);

    // A delivery-only change bumps the version but keeps the hash, so approvals stay valid.
    const next = delivery.replace('Production: not yet', 'Production: live');
    onFileSaved(doc, dir, rel, body(next), me);
    const updated = modelV2.readEpic(doc).summaries[refund]!;
    expect(updated.delivery).toBe(next);
    expect(updated.version).toBe(saved.version + 1);
    expect(updated.hash).toBe(saved.hash);

    // Leaving the heading out keeps the delivery on the board.
    onFileSaved(doc, dir, rel, body(next).replace(/## Delivery\n[\s\S]*?\n\n/, ''), me);
    expect(modelV2.readEpic(doc).summaries[refund]!.delivery).toBe(next);
  });

  it('epic.md ## Status and ## Environments survive agent save -> board -> mirror', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);
    const me = { person: 'Dewi', side: 'product' as const };
    const env = '| Piece | Staging | Production |\n| --- | --- | --- |\n| Event stream | 🟢 live | ⚪ not yet |';
    const md = `# Checkout\n\n## Status\nOn track for M2.\n\n## Problem\nP.\n\n## Goal\nG.\n\n## Limits\nL.\n\n## Environments\n${env}\n`;

    expect(onFileSaved(doc, dir, 'epic.md', md, me)).toMatchObject({ result: 'brief' });
    const epic = modelV2.readEpic(doc).epic!;
    expect(epic.status).toBe('On track for M2.');
    expect(epic.environments).toBe(env);

    mirrorEpic(doc, dir);
    const mirrored = readFileSync(join(dir, 'epic.md'), 'utf8');
    expect(mirrored).toContain('## Status\nOn track for M2.\n');
    expect(mirrored).toContain('## Intention\nP.\n');
    expect(mirrored).toContain('## Outcome\nG.\n');
    expect(mirrored).toContain('## Scope out\nL.\n');
    expect(mirrored).toContain(`## Environments\n${env}\n`);
  });

  it('handles brief, proposal, summary, new component, and direct delete', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const me = { person: 'Dewi', side: 'product' as const };

    const briefRes = onFileSaved(
      doc,
      dir,
      'epic.md',
      '# Checkout v2\n\n## Problem\nSlow.\n\n## Goal\nFast.\n\n## Limits\nNone.\n',
      me,
    );
    expect(briefRes.result).toBe('brief');
    expect(modelV2.readEpic(doc).epic?.title).toBe('Checkout v2');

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

    const delRes = onFileDeleted(doc, dir, '05-refund-in-one-tap/refund-flow.mmd', me);
    expect(delRes.result).toBe('version');
    expect(modelV2.readEpic(doc).versions[delRes.versionId!]!.gone).toBe(true);
    expect(taskDirName({ number: 5, title: 'Refund in one tap' })).toBe('05-refund-in-one-tap');
    expect(checkEditPermission(modelV2.readEpic(doc), null, me, modelV2.DEMO_IDS.tasks.refund)).toEqual({
      ok: true,
      thread: null,
    });
  });

  it('mirrors componentLayout updates without rewriting files, creating versions, or triggering put-backs', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const beforeVersions = Object.keys(modelV2.readEpic(doc).versions).length;
    const putBacks: unknown[] = [];
    const tracker = new V2FileTracker(doc, dir, { person: 'Dewi', side: 'product' }, {
      onPutBack: (ev) => putBacks.push(ev),
    });

    try {
      // Simulate a person moving and resizing a component on the task board.
      modelV2.setComponentBox(doc, modelV2.DEMO_IDS.validationRules, { x: 420, y: 120, w: 480, h: 360 });
      const res = mirrorEpic(doc, dir);
      expect(res.written).toEqual([]);
      expect(res.removed).toEqual([]);
      expect(res.skipped).toEqual([]);

      // Saving the unchanged mirrored file after layout change creates no version and no put-back.
      const diskText = readFileSync(join(dir, '02-card-form-ui/validation-rules.md'), 'utf8');
      const saveRes = tracker.save('02-card-form-ui/validation-rules.md', diskText);
      expect(saveRes.result).toBe('ignored');
      expect(Object.keys(modelV2.readEpic(doc).versions)).toHaveLength(beforeVersions);
      expect(putBacks).toEqual([]);
      expect(modelV2.readEpic(doc).componentLayout[modelV2.DEMO_IDS.validationRules]).toEqual({
        x: 420,
        y: 120,
        w: 480,
        h: 360,
      });
    } finally {
      tracker.dispose();
    }
  });

  it('records byAgent and append-only history when saving summary.md and epic.md', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    mirrorEpic(doc, dir);

    const agentActor = { person: 'Dewi', side: 'product' as const };
    const refund = modelV2.DEMO_IDS.tasks.refund;
    const rel = '05-refund-in-one-tap/summary.md';

    onFileSaved(
      doc,
      dir,
      rel,
      '## Short summary\nOne-tap refund.\n\n## Goal\nRefund in one tap.\n\n## Decided\n\n## Open\n\n## Done when\n- Works\n\n## Size\nS\n\n## Delivery\nStatus: planned\n',
      agentActor,
      { now: () => 1_800_000_001_000 },
    );

    let state = modelV2.readEpic(doc);
    expect(state.summaries[refund]?.byAgent).toBe(true);
    expect(modelV2.summaryHistory(state, refund)).toHaveLength(1);
    expect(modelV2.summaryHistory(state, refund)[0]).toMatchObject({
      by: 'Dewi',
      byAgent: true,
      summary: { goal: 'Refund in one tap.', delivery: 'Status: planned' },
    });

    onFileSaved(
      doc,
      dir,
      'epic.md',
      '# Checkout\n\n## Status\nIn progress.\n\n## Storylines\n- **A · Pay**: Core payment\n\n## Problem\nP.\n\n## Goal\nG.\n\n## Limits\nL.\n',
      agentActor,
      { now: () => 1_800_000_002_000 },
    );
    state = modelV2.readEpic(doc);
    const epicHist = modelV2.epicHistory(state);
    expect(epicHist.at(-1)).toMatchObject({
      by: 'Dewi',
      byAgent: true,
      epic: { status: 'In progress.', storylines: '- **A · Pay**: Core payment' },
    });
  });

  it('M1 T1.1 & T1.2: round-trips Plan Contract sections, tags untagged agent items as inference, and puts back agent fact/decision tags', () => {
    const doc = modelV2.demoEpic();
    const dir = tempDir();
    // Seed a human-authored fact on the board first.
    modelV2.setEpic(doc, {
      context: '- [fact] Current flow uses 3 pages (source: audit.md)',
      by: 'Dewi',
      byAgent: false,
      at: 1_800_000_000_000,
    });
    mirrorEpic(doc, dir);

    const agentActor = { person: 'Dewi', side: 'product' as const, byAgent: true };
    const planMd = [
      '# Checkout',
      '',
      '## Intention',
      'Paying takes three pages.',
      '',
      '## Outcome',
      'One-screen card payment.',
      '',
      '## Success criteria',
      '- [req] Checkout under 30s (source: spec.md)',
      '- Conversion improves',
      '',
      '## Context',
      '- [fact] Current flow uses 3 pages (source: audit.md)',
      '',
      '## Scope in',
      '- Card form on cart screen',
      '',
      '## Scope out',
      'No new payment provider.',
      '',
      '## Approach',
      '- [inference] Inline card fields',
      '',
      '## Uncertainty',
      '- 3-D Secure popup vs redirect (source: thread #2)',
      '',
      '## Commitment',
      'Start: 2026-01-05',
      'End: 2026-01-30',
      'Period: Sprint 4',
      'Responsible: Dewi & Arif',
      '',
    ].join('\n');

    // Agent save succeeds (keeps existing human [fact], tags untagged items as [inference]).
    const res = onFileSaved(doc, dir, 'epic.md', planMd, agentActor, { now: () => 1_800_000_001_000 });
    expect(res.result).toBe('brief');
    const epic = modelV2.readEpic(doc).epic!;
    expect(epic.successCriteria).toBe(
      '- [req] Checkout under 30s (source: spec.md)\n- [inference] Conversion improves',
    );
    expect(epic.scopeIn).toBe('- [inference] Card form on cart screen');
    expect(epic.approach).toBe('- [inference] Inline card fields');
    expect(epic.commitment).toEqual({
      start: '2026-01-05',
      end: '2026-01-30',
      period: 'Sprint 4',
      responsible: 'Dewi & Arif',
    });

    // Removing a section from epic.md keeps the board value.
    const withoutApproach = planMd.replace(/## Approach\n[\s\S]*?\n\n/, '');
    expect(onFileSaved(doc, dir, 'epic.md', withoutApproach, agentActor, { now: () => 1_800_000_002_000 }).result).toBe('brief');
    expect(modelV2.readEpic(doc).epic!.approach).toBe('- [inference] Inline card fields');

    // Mirror round-trips cleanly.
    mirrorEpic(doc, dir);
    const mirrored = readFileSync(join(dir, 'epic.md'), 'utf8');
    expect(mirrored).toContain('- [req] Checkout under 30s (source: spec.md)');
    expect(mirrored).toContain('- [inference] Conversion improves');
    expect(mirrored).toContain('## Commitment\nStart: 2026-01-05\nEnd: 2026-01-30\nPeriod: Sprint 4\nResponsible: Dewi & Arif\n');

    // Agent trying to add or promote an item to [fact] or [decision] is refused with a put-back.
    const putBacks: string[] = [];
    const badEpicMd = mirrored.replace('- [inference] Inline card fields', '- [decision] Inline card fields');
    const refusedEpic = onFileSaved(doc, dir, 'epic.md', badEpicMd, agentActor, {
      now: () => 1_800_000_003_000,
      onPutBack: (info) => putBacks.push(info.why),
    });
    expect(refusedEpic.result).toBe('put-back');
    expect(putBacks).toContain('Only a person can mark an item as fact or decision.');
    expect(readFileSync(join(dir, 'epic.md'), 'utf8')).toBe(mirrored);

    // Same enforcement on summary.md
    const refund = modelV2.DEMO_IDS.tasks.refund;
    const sumRel = '05-refund-in-one-tap/summary.md';
    const goodSum = '## Short summary\nRefund.\n\n## Goal\nRefund.\n\n## Decided\n- Full refund\n\n## Open\n\n## Done when\n- [req] Works\n\n## Size\nS\n';
    expect(onFileSaved(doc, dir, sumRel, goodSum, agentActor, { now: () => 1_800_000_004_000 }).result).toBe('summary');
    expect(modelV2.readEpic(doc).summaries[refund]?.decided).toEqual(['[inference] Full refund']);
    expect(modelV2.readEpic(doc).summaries[refund]?.doneWhen).toEqual(['[req] Works']);

    const badSum = goodSum.replace('- Full refund', '- [fact] Full refund');
    const refusedSum = onFileSaved(doc, dir, sumRel, badSum, agentActor, { now: () => 1_800_000_005_000 });
    expect(refusedSum.result).toBe('put-back');
  });
});
