import { describe, expect, it } from 'vitest';
import {
  addAttachment,
  addComponent,
  addTask,
  approve,
  approvalValid,
  ATTACHMENT_MAX_BYTES,
  attachmentsFor,
  can,
  createEpicDoc,
  deprecateTask,
  formatFileSize,
  isSafeAttachmentName,
  readEpic,
  removeAttachment,
  renameAttachment,
  setSummary,
  updateAttachmentContent,
  validateAttachment,
  type Actor,
} from './index';

const PRODUCT: Actor = { person: 'Dewi', side: 'product', hasAgent: true };
const ENG: Actor = { person: 'Arif', side: 'engineering', hasAgent: true };
const SALES: Actor = { person: 'Sari', side: 'sales', hasAgent: false };
const AGENT: Actor = { person: 'Arif', side: 'engineering', hasAgent: true, isAgent: true };

describe('v2 attachments model', () => {
  it('adds, updates, renames, filters, and removes attachments on epic brief and task summaries', () => {
    const doc = createEpicDoc({ title: 'Checkout', problem: '', goal: '', limits: '', customerVoice: null });
    const t1 = addTask(doc, { title: 'Card form', goal: 'Collect card details', by: 'Dewi', at: 100 });

    const briefId = addAttachment(doc, {
      target: 'epic',
      name: 'tech-spec.md',
      size: 24,
      encoding: 'utf8',
      content: '# Tech Spec\n\nUse Stripe.',
      addedBy: 'Dewi',
      addedAt: 200,
    });
    const taskId = addAttachment(doc, {
      target: t1,
      name: 'wireframe.png',
      size: 16,
      encoding: 'base64',
      content: 'iVBORw0KGgo=',
      addedBy: 'Arif',
      byAgent: true,
      addedAt: 300,
    });

    let state = readEpic(doc);
    expect(attachmentsFor(state, 'epic')).toHaveLength(1);
    expect(attachmentsFor(state, 'epic')[0]).toMatchObject({
      id: briefId,
      name: 'tech-spec.md',
      mime: 'text/markdown',
      encoding: 'utf8',
      addedBy: 'Dewi',
      byAgent: false,
    });
    expect(attachmentsFor(state, t1)).toHaveLength(1);
    expect(attachmentsFor(state, t1)[0]).toMatchObject({
      id: taskId,
      name: 'wireframe.png',
      mime: 'image/png',
      encoding: 'base64',
      byAgent: true,
    });

    expect(updateAttachmentContent(doc, briefId, { content: '# Updated', size: 9 })).toBe(true);
    expect(renameAttachment(doc, briefId, { name: 'architecture.txt' })).toBe(true);
    state = readEpic(doc);
    expect(attachmentsFor(state, 'epic')[0]).toMatchObject({
      name: 'architecture.txt',
      mime: 'text/plain',
      content: '# Updated',
      size: 9,
    });

    expect(removeAttachment(doc, briefId)).toBe(true);
    expect(removeAttachment(doc, 'missing')).toBe(false);
    expect(attachmentsFor(readEpic(doc), 'epic')).toHaveLength(0);
    expect(attachmentsFor(readEpic(doc), t1)).toHaveLength(1);
  });

  it('validates supported types, safe names, and the 1 MB size cap', () => {
    expect(validateAttachment({ name: 'spec.md', size: 100 })).toEqual({ ok: true, mime: 'text/markdown', encoding: 'utf8' });
    expect(validateAttachment({ name: 'data.json', size: 100 })).toEqual({ ok: true, mime: 'application/json', encoding: 'utf8' });
    expect(validateAttachment({ name: 'config.yaml', size: 100 })).toEqual({ ok: true, mime: 'text/yaml', encoding: 'utf8' });
    expect(validateAttachment({ name: 'diagram.mmd', size: 100 })).toEqual({ ok: true, mime: 'text/plain', encoding: 'utf8' });
    expect(validateAttachment({ name: 'mock.png', size: 100 })).toEqual({ ok: true, mime: 'image/png', encoding: 'base64' });
    expect(validateAttachment({ name: 'logo.svg', size: 100 })).toEqual({ ok: true, mime: 'image/svg+xml', encoding: 'base64' });
    expect(validateAttachment({ name: 'contract.pdf', size: 100 })).toEqual({ ok: true, mime: 'application/pdf', encoding: 'base64' });

    const tooBig = validateAttachment({ name: 'huge.md', size: ATTACHMENT_MAX_BYTES + 1 });
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.why).toMatch(/1\.0 MB/);

    const badExt = validateAttachment({ name: 'archive.zip', size: 100 });
    expect(badExt.ok).toBe(false);
    if (!badExt.ok) expect(badExt.why).toMatch(/not supported/i);

    expect(isSafeAttachmentName('../secret.md')).toBe(false);
    expect(isSafeAttachmentName('sub/spec.md')).toBe(false);
    expect(isSafeAttachmentName('.hidden.md')).toBe(false);
    expect(isSafeAttachmentName('tech-spec.md')).toBe(true);
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(ATTACHMENT_MAX_BYTES)).toBe('1.0 MB');
  });

  it('enforces attachment permissions for brief, summary, agents, and deprecated tasks', () => {
    const doc = createEpicDoc({ title: 'Checkout', problem: '', goal: '', limits: '', customerVoice: null });
    const t1 = addTask(doc, { title: 'Card form', goal: 'Collect card details', by: 'Dewi', at: 100 });
    const state = readEpic(doc);

    // Epic brief: product, engineering, sales, and agents may attach.
    expect(can('attach-brief', PRODUCT, state)).toEqual({ ok: true });
    expect(can('attach-brief', ENG, state)).toEqual({ ok: true });
    expect(can('attach-brief', SALES, state)).toEqual({ ok: true });
    expect(can('attach-brief', AGENT, state)).toEqual({ ok: true });

    // Task summary: product, engineering, and agents may attach; sales may not.
    expect(can('attach-summary', PRODUCT, { ...state, task: t1 })).toEqual({ ok: true });
    expect(can('attach-summary', ENG, { ...state, task: t1 })).toEqual({ ok: true });
    expect(can('attach-summary', AGENT, { ...state, task: t1 })).toEqual({ ok: true });
    const salesSummary = can('attach-summary', SALES, { ...state, task: t1 });
    expect(salesSummary.ok).toBe(false);
    if (!salesSummary.ok) expect(salesSummary.why).toMatch(/sales/i);

    // Deprecated task: read-only for everyone.
    deprecateTask(doc, t1, { by: 'Dewi', reason: 'Replaced' });
    const depState = readEpic(doc);
    expect(can('attach-summary', PRODUCT, { ...depState, task: t1 }).ok).toBe(false);
    expect(can('attach-summary', ENG, { ...depState, task: t1 }).ok).toBe(false);
    expect(can('attach-summary', AGENT, { ...depState, task: t1 }).ok).toBe(false);
  });

  it('does not reset task approvals when attaching or removing a file', () => {
    const doc = createEpicDoc({ title: 'Checkout', problem: '', goal: '', limits: '', customerVoice: null });
    const t1 = addTask(doc, { title: 'Card form', goal: 'Collect card details', by: 'Dewi', at: 100 });
    addComponent(doc, {
      task: t1,
      type: 'markdown',
      title: 'Notes',
      file: 'notes.md',
      text: '# Notes',
      by: 'Dewi',
      byAgent: true,
      at: 110,
    });
    setSummary(doc, { task: t1, short: 'Card form', goal: 'Collect card', decided: [], open: [], doneWhen: [], size: 'S', by: 'Dewi', at: 120 });
    approve(doc, { task: t1, side: 'engineering', person: 'Arif', at: 130 });

    const attId = addAttachment(doc, {
      target: t1,
      name: 'tech-spec.md',
      size: 12,
      encoding: 'utf8',
      content: '# Tech spec\n',
      addedBy: 'Dewi',
      addedAt: 140,
    });
    let state = readEpic(doc);
    expect(approvalValid(state, state.approvals[0]!)).toBe(true);

    removeAttachment(doc, attId);
    state = readEpic(doc);
    expect(approvalValid(state, state.approvals[0]!)).toBe(true);
  });
});
