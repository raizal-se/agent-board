import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { onAttachmentDeleted, onAttachmentSaved, V2FileTracker } from './attribute';
import { mirrorEpic, parseAttachmentRelPath, taskDirName } from './mirror';

const dirs: string[] = [];
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'ab-v2-att-'));
  dirs.push(d);
  return d;
}

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

describe('v2 CLI attachment mirror and round-trip', () => {
  it('mirrors brief and task attachments to disk and deletes them when removed from the doc', () => {
    const root = tempDir();
    const doc = modelV2.demoEpic();
    const task = modelV2.readEpic(doc).tasks.find((t) => t.id === modelV2.DEMO_IDS.tasks.ui)!;
    const dir = taskDirName(task);

    const briefAttId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'tech-spec.md',
      size: 20,
      encoding: 'utf8',
      content: '# Epic Tech Spec\n',
      addedBy: 'Dewi',
    });
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    modelV2.addAttachment(doc, {
      target: task.id,
      name: 'flow.png',
      size: pngBytes.length,
      encoding: 'base64',
      content: pngBytes.toString('base64'),
      addedBy: 'Arif',
    });

    const first = mirrorEpic(doc, root);
    expect(first.written).toContain('brief-attachments/tech-spec.md');
    expect(first.written).toContain(`${dir}/attachments/flow.png`);
    expect(readFileSync(join(root, 'brief-attachments/tech-spec.md'), 'utf8')).toBe('# Epic Tech Spec\n');
    expect(readFileSync(join(root, dir, 'attachments/flow.png'))).toEqual(pngBytes);

    // Second mirror is a no-op.
    const second = mirrorEpic(doc, root);
    expect(second.written).toHaveLength(0);

    // Removing from Yjs deletes the mirrored file on disk.
    modelV2.removeAttachment(doc, briefAttId);
    const third = mirrorEpic(doc, root);
    expect(third.removed).toContain('brief-attachments/tech-spec.md');
    expect(existsSync(join(root, 'brief-attachments/tech-spec.md'))).toBe(false);
  });

  it('round-trips agent-written attachment files into Yjs without creating components', () => {
    const root = tempDir();
    const doc = modelV2.demoEpic();
    const task = modelV2.readEpic(doc).tasks.find((t) => t.id === modelV2.DEMO_IDS.tasks.ui)!;
    const dir = taskDirName(task);
    mirrorEpic(doc, root);

    const beforeComponents = modelV2.readEpic(doc).components.length;
    const tracker = new V2FileTracker(doc, root, { person: 'Arif', side: 'engineering', byAgent: true });

    // Agent writes a brief attachment and a task summary attachment.
    const briefRel = 'brief-attachments/architecture.md';
    const taskRel = `${dir}/attachments/api-contract.json`;
    const r1 = tracker.saveAttachment(briefRel, Buffer.from('# Architecture\n', 'utf8'));
    const r2 = tracker.saveAttachment(taskRel, Buffer.from('{"ok":true}', 'utf8'));

    expect(r1.result).toBe('attachment');
    expect(r2.result).toBe('attachment');

    const state = modelV2.readEpic(doc);
    // Components were untouched: attachments are never mistaken for components.
    expect(state.components).toHaveLength(beforeComponents);
    expect(modelV2.attachmentsFor(state, 'epic').map((a) => a.name)).toContain('architecture.md');
    expect(modelV2.attachmentsFor(state, task.id).map((a) => a.name)).toContain('api-contract.json');

    // Mirroring writes them and echo-check ignores re-saving the same bytes.
    mirrorEpic(doc, root);
    const echo = tracker.saveAttachment(taskRel, Buffer.from('{"ok":true}', 'utf8'));
    expect(echo).toEqual({ result: 'ignored', unchanged: true });

    // Updating the file updates the existing attachment in place (no duplicate).
    const updated = tracker.saveAttachment(taskRel, Buffer.from('{"ok":false}', 'utf8'));
    expect(updated.result).toBe('attachment');
    expect(modelV2.attachmentsFor(modelV2.readEpic(doc), task.id)).toHaveLength(1);
    expect(modelV2.attachmentsFor(modelV2.readEpic(doc), task.id)[0]!.content).toBe('{"ok":false}');

    // Deleting the file removes the attachment from Yjs.
    const del = onAttachmentDeleted(doc, root, taskRel, { person: 'Arif', side: 'engineering', byAgent: true });
    expect(del.result).toBe('attachment');
    expect(del.gone).toBe(true);
    expect(modelV2.attachmentsFor(modelV2.readEpic(doc), task.id)).toHaveLength(0);

    tracker.dispose();
  });

  it('refuses oversized attachments and ignores edits in deprecated task folders', () => {
    const root = tempDir();
    const doc = modelV2.demoEpic();
    const task = modelV2.readEpic(doc).tasks.find((t) => t.id === modelV2.DEMO_IDS.tasks.ui)!;
    const dir = taskDirName(task);
    mirrorEpic(doc, root);

    const putBacks: string[] = [];
    const huge = Buffer.alloc(modelV2.ATTACHMENT_MAX_BYTES + 10, 'a');
    mkdirSync(join(root, 'brief-attachments'), { recursive: true });
    writeFileSync(join(root, 'brief-attachments/too-big.md'), huge);
    const res = onAttachmentSaved(
      doc,
      root,
      'brief-attachments/too-big.md',
      huge,
      { person: 'Arif', side: 'engineering', byAgent: true },
      { onPutBack: (e) => putBacks.push(e.why) },
    );
    expect(res.result).toBe('put-back');
    expect(putBacks[0]).toMatch(/1\.0 MB/);
    expect(existsSync(join(root, 'brief-attachments/too-big.md'))).toBe(false);

    // Deprecated task attachment edits are ignored.
    modelV2.deprecateTask(doc, task.id, { by: 'Dewi' });
    const depRes = onAttachmentSaved(
      doc,
      root,
      `${dir}/attachments/note.md`,
      Buffer.from('# Note', 'utf8'),
      { person: 'Arif', side: 'engineering', byAgent: true },
    );
    expect(depRes.result).toBe('ignored');
    expect(modelV2.attachmentsFor(modelV2.readEpic(doc), task.id)).toHaveLength(0);

    // Path parser rejects component paths and unsafe names.
    expect(parseAttachmentRelPath(`${dir}/notes.md`)).toBeNull();
    expect(parseAttachmentRelPath('brief-attachments/../secret.md')).toBeNull();
    expect(parseAttachmentRelPath('brief-attachments/spec.md')).toEqual({ kind: 'brief', name: 'spec.md' });
  });
});
