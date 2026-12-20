import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SALES_NO_AGENT, v2 as modelV2 } from '@agent-board/model';
import { devicePk, encodeTicket, inviteUrl, makeTicket, newDeviceKey, newSecret } from '@agent-board/sync/peer';
import { resolveIdentity } from '../config';
import { joinFolder, setupIdentity } from '../commands';
import { STATE_DIR } from '../store';
import { onFileDeleted, onFileSaved, V2FileTracker } from './attribute';
import { applyInbox, INBOX_DIR } from './inbox';
import { mirrorEpic } from './mirror';
import { replyInDoc } from './reply';
import {
  BRIEF_FILE,
  BRIEF_READ_ONLY_WHY,
  isPeopleOnlyMap,
  peopleOnlyIntentRefusal,
} from './v5';
import { formatV2Events, v2AgentEvents } from './wait-v2';

const BIN = resolve(import.meta.dirname, '../../bin/agent-board.mjs');
const dirs: string[] = [];
function tempDir(prefix = 'ab-v5-cli-'): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(d);
  return d;
}

afterEach(() => {
  vi.restoreAllMocks();
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

function emptyV5(overrides: Partial<modelV2.V5State> = {}): modelV2.V5State {
  const sections = Object.fromEntries(
    modelV2.BRIEF_SECTIONS.map((s) => [
      s.id,
      { id: s.id, text: '', meaningVersion: 0, editedBy: '', editedAt: 0 },
    ]),
  ) as Record<modelV2.SectionId, modelV2.BriefSection>;
  return {
    brief: { version: 0, sections, fromDraft: null },
    proposals: [],
    confirms: [],
    checks: [],
    assumptions: [],
    agreements: [],
    storyRequests: [],
    ...overrides,
  };
}

describe('v5 CLI mirror: canonical brief.md (read-only) and draft/story attachments', () => {
  it('mirrors canonical brief.md when brief.version > 0 and rejects agent edits or deletes', () => {
    const root = tempDir();
    const doc = modelV2.createEpicDoc({
      title: 'Planning pipeline',
      problem: 'Too many checks',
      goal: 'Simple flow',
      limits: 'No tasks',
      customerVoice: null,
    });
    const canonical = '# Planning pipeline\n\n## 1. Summary\nCanonical summary.\n';

    vi.spyOn(modelV2, 'v5State').mockReturnValue(
      emptyV5({ brief: { ...emptyV5().brief, version: 2 } }),
    );
    vi.spyOn(modelV2, 'briefMarkdown').mockReturnValue(canonical);

    const first = mirrorEpic(doc, root);
    expect(first.written).toContain(BRIEF_FILE);
    expect(readFileSync(join(root, BRIEF_FILE), 'utf8')).toBe(canonical);

    // Second mirror is a no-op.
    expect(mirrorEpic(doc, root).written).not.toContain(BRIEF_FILE);

    // Echo from mirror is ignored.
    const tracker = new V2FileTracker(doc, root, { person: 'Ines', side: 'product', byAgent: true });
    expect(tracker.save(BRIEF_FILE, canonical)).toEqual({ result: 'ignored', unchanged: true });

    // Agent edit to brief.md is rejected and restored to canonical Brief.
    const putBacks: string[] = [];
    writeFileSync(join(root, BRIEF_FILE), '# Tampered by agent\n', 'utf8');
    const editRes = onFileSaved(
      doc,
      root,
      BRIEF_FILE,
      '# Tampered by agent\n',
      { person: 'Ines', side: 'product', byAgent: true },
      { onPutBack: (e) => putBacks.push(e.why) },
    );
    expect(editRes).toEqual({ result: 'put-back', why: BRIEF_READ_ONLY_WHY });
    expect(putBacks).toEqual([BRIEF_READ_ONLY_WHY]);
    expect(readFileSync(join(root, BRIEF_FILE), 'utf8')).toBe(canonical);

    // Agent delete of brief.md is also rejected and restored.
    rmSync(join(root, BRIEF_FILE), { force: true });
    const delRes = onFileDeleted(
      doc,
      root,
      BRIEF_FILE,
      { person: 'Ines', side: 'product', byAgent: true },
      { onPutBack: (e) => putBacks.push(e.why) },
    );
    expect(delRes).toEqual({ result: 'put-back', why: BRIEF_READ_ONLY_WHY });
    expect(readFileSync(join(root, BRIEF_FILE), 'utf8')).toBe(canonical);

    // Deleting via V2FileTracker.unlink also restores brief.md.
    rmSync(join(root, BRIEF_FILE), { force: true });
    tracker.unlink(BRIEF_FILE);
    expect(readFileSync(join(root, BRIEF_FILE), 'utf8')).toBe(canonical);

    tracker.dispose();
    doc.destroy();
  });

  it('does not write brief.md when brief.version is 0', () => {
    const root = tempDir();
    const doc = modelV2.createEpicDoc({
      title: 'Empty',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    });
    vi.spyOn(modelV2, 'v5State').mockReturnValue(emptyV5());
    vi.spyOn(modelV2, 'briefMarkdown').mockReturnValue('');

    const res = mirrorEpic(doc, root);
    expect(res.written).not.toContain(BRIEF_FILE);
    expect(existsSync(join(root, BRIEF_FILE))).toBe(false);
    doc.destroy();
  });

  it('mirrors and ingests agent-written workshop-brief-vN.md and story-vN.md as epic attachments', () => {
    const root = tempDir();
    const doc = modelV2.createEpicDoc({
      title: 'Planning pipeline',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    });
    mirrorEpic(doc, root);

    const tracker = new V2FileTracker(doc, root, { person: 'Ines', side: 'product', byAgent: true });
    const draftBody = '# Planning pipeline\n\n## 1. Summary\nFirst draft.\n';
    const storyBody = 'Based on Brief v1\n# Everyone sees all work waiting for them\n\nTheo opens the board.\n';

    const r1 = tracker.saveAttachment('brief-attachments/workshop-brief-v1.md', Buffer.from(draftBody, 'utf8'));
    const r2 = tracker.saveAttachment('brief-attachments/story-v1.md', Buffer.from(storyBody, 'utf8'));
    expect(r1.result).toBe('attachment');
    expect(r2.result).toBe('attachment');

    const state = modelV2.readEpic(doc);
    const epicAtts = modelV2.attachmentsFor(state, 'epic');
    expect(epicAtts.map((a) => a.name).sort()).toEqual(['story-v1.md', 'workshop-brief-v1.md']);
    expect(epicAtts.every((a) => a.byAgent && a.addedBy === 'Ines')).toBe(true);
    expect(state.components).toHaveLength(0);

    // Mirroring writes both files to brief-attachments/ on disk.
    const mirrored = mirrorEpic(doc, root);
    expect(mirrored.written).toContain('brief-attachments/workshop-brief-v1.md');
    expect(mirrored.written).toContain('brief-attachments/story-v1.md');
    expect(readFileSync(join(root, 'brief-attachments/story-v1.md'), 'utf8')).toBe(storyBody);

    tracker.dispose();
    doc.destroy();
  });
});

describe('v5 CLI people-only signed maps guard', () => {
  it('rejects inbox intents targeting section confirms, part agreements, source checks, assumptions, story requests, and approvals', () => {
    const root = tempDir();
    const doc = modelV2.createEpicDoc({
      title: 'Guard test',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    });
    const inboxDir = join(root, STATE_DIR, INBOX_DIR);
    mkdirSync(inboxDir, { recursive: true });

    const forbiddenIntents = [
      { kind: 'confirm-section', section: 's1', person: 'Ines', role: 'product' },
      { kind: 'agree-part', part: 'intention', side: 'product', person: 'Ines' },
      { kind: 'check-source', attachment: 'att-1', person: 'Lena' },
      { kind: 'assume-question', thread: 'th-1', text: 'Assume X', owner: 'Theo' },
      { kind: 'request-story-update', by: 'Ines' },
      { kind: 'approve', task: 't1', side: 'product', person: 'Ines' },
      { kind: 'custom', map: 'sectionConfirms', data: {} },
      { kind: 'custom', map: 'partAgreements', data: {} },
      { kind: 'custom', map: 'sourceChecks', data: {} },
      { kind: 'custom', map: 'assumptions', data: {} },
    ];

    forbiddenIntents.forEach((intent, idx) => {
      writeFileSync(join(inboxDir, `${String(idx).padStart(2, '0')}-bad.json`), JSON.stringify(intent), 'utf8');
      expect(peopleOnlyIntentRefusal(intent)).toMatch(/Refused agent/);
    });

    const logs: string[] = [];
    const applied = applyInbox(doc, root, (line) => logs.push(line));
    expect(applied).toBe(0);
    expect(logs).toHaveLength(forbiddenIntents.length);
    for (const line of logs) expect(line).toMatch(/inbox: Refused agent/);

    expect(isPeopleOnlyMap('sectionConfirms')).toBe(true);
    expect(isPeopleOnlyMap('partAgreements')).toBe(true);
    expect(isPeopleOnlyMap('sourceChecks')).toBe(true);
    expect(isPeopleOnlyMap('assumptions')).toBe(true);
    expect(isPeopleOnlyMap('storyRequests')).toBe(true);
    expect(isPeopleOnlyMap('approvals')).toBe(true);
    expect(isPeopleOnlyMap('attachments')).toBe(false);
    expect(isPeopleOnlyMap('messages')).toBe(false);

    doc.destroy();
  });
});

describe('v5 CLI wait events: WORKSHOP BRIEF and UPDATE STORY', () => {
  it('emits WORKSHOP BRIEF with only Checked sources, first draft vs revision + change markers, and next filename', () => {
    const doc = modelV2.createEpicDoc({
      title: 'Planning pipeline',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    });
    const checkedId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'notes.md',
      size: 10,
      encoding: 'utf8',
      content: 'Checked note',
      addedBy: 'Ines',
    });
    const uncheckedId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'raw-dump.md',
      size: 10,
      encoding: 'utf8',
      content: 'Unchecked',
      addedBy: 'Ines',
    });
    modelV2.addMessage(doc, {
      thread: 'epic',
      by: 'Ines',
      byAgent: false,
      to: 'agent',
      text: modelV2.BRIEF_REQUEST,
      at: 100,
    });

    const state1 = modelV2.readEpic(doc);
    const checkedAtt = state1.attachments.find((a) => a.id === checkedId)!;
    const uncheckedAtt = state1.attachments.find((a) => a.id === uncheckedId)!;

    const sourcesSpy = vi.spyOn(modelV2, 'sources').mockReturnValue([
      { file: checkedAtt, status: 'Checked', check: { attachment: checkedId, person: 'Ines', at: 50, hash: 'h1' } },
      { file: uncheckedAtt, status: 'Not checked', check: null },
    ]);
    const v5Spy = vi.spyOn(modelV2, 'v5State').mockReturnValue(emptyV5());

    // 1. First draft (brief.version === 0)
    const firstEvents = v2AgentEvents(state1, 'Ines');
    expect(firstEvents).toHaveLength(1);
    expect(firstEvents[0]).toMatchObject({
      kind: 'split-request',
      files: ['brief-attachments/notes.md'],
      briefMode: 'first-draft',
      briefVersion: 0,
      targetFile: 'brief-attachments/workshop-brief-v1.md',
    });
    const firstOut = formatV2Events(firstEvents, 'Ines', 'agent-board wait ./epic', './epic');
    expect(firstOut).toContain('WORKSHOP BRIEF in epic chat (first draft)');
    expect(firstOut).toContain('Checked sources: ["brief-attachments/notes.md"]');
    expect(firstOut).not.toContain('raw-dump.md');
    expect(firstOut).toContain('Write: brief-attachments/workshop-brief-v1.md');
    expect(firstOut).toContain('--thread epic');

    // 2. Revision (brief.version === 2 and workshop-brief-v1.md already exists)
    modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'workshop-brief-v1.md',
      size: 20,
      encoding: 'utf8',
      content: '# Planning pipeline\n',
      addedBy: 'Ines',
      byAgent: true,
    });
    v5Spy.mockReturnValue(emptyV5({ brief: { ...emptyV5().brief, version: 2 } }));
    const state2 = modelV2.readEpic(doc);
    const revEvents = v2AgentEvents(state2, 'Ines');
    expect(revEvents[0]).toMatchObject({
      files: ['brief-attachments/notes.md'],
      briefMode: 'revision',
      briefVersion: 2,
      targetFile: 'brief-attachments/workshop-brief-v2.md',
    });
    const revOut = formatV2Events(revEvents, 'Ines', 'agent-board wait ./epic', './epic');
    expect(revOut).toContain('WORKSHOP BRIEF in epic chat (revision of Brief v2)');
    expect(revOut).toContain('Write: brief-attachments/workshop-brief-v2.md');
    expect(revOut).toContain('<!-- change: wording -->');
    expect(revOut).toContain('<!-- change: meaning -->');
    expect(revOut).toContain('Read brief.md');

    expect(sourcesSpy).toHaveBeenCalled();
    doc.destroy();
  });

  it('emits UPDATE STORY to requester agent with brief.md + Checked screenshots, next story-vN.md, and closes on --thread epic reply', () => {
    const doc = modelV2.createEpicDoc({
      title: 'Planning pipeline',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    });
    const shotCheckedId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'board-today.png',
      size: 8,
      encoding: 'base64',
      content: 'iVBORw0KGgo=',
      addedBy: 'Ines',
    });
    const shotUncheckedId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'scratch.png',
      size: 8,
      encoding: 'base64',
      content: 'iVBORw0KGgo=',
      addedBy: 'Ines',
    });
    const noteCheckedId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'notes.md',
      size: 5,
      encoding: 'utf8',
      content: 'Notes',
      addedBy: 'Ines',
    });
    const storyV1Id = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'story-v1.md',
      size: 20,
      encoding: 'utf8',
      content: 'Based on Brief v1\n# Old\n',
      addedBy: 'Ines',
      byAgent: true,
    });

    const state = modelV2.readEpic(doc);
    const shotChecked = state.attachments.find((a) => a.id === shotCheckedId)!;
    const shotUnchecked = state.attachments.find((a) => a.id === shotUncheckedId)!;
    const noteChecked = state.attachments.find((a) => a.id === noteCheckedId)!;
    const storyV1 = state.attachments.find((a) => a.id === storyV1Id)!;

    vi.spyOn(modelV2, 'sources').mockReturnValue([
      { file: shotChecked, status: 'Checked', check: { attachment: shotCheckedId, person: 'Ines', at: 10, hash: 'h1' } },
      { file: shotUnchecked, status: 'Not checked', check: null },
      { file: noteChecked, status: 'Checked', check: { attachment: noteCheckedId, person: 'Ines', at: 11, hash: 'h2' } },
    ]);
    vi.spyOn(modelV2, 'stories').mockReturnValue([{ file: storyV1, version: 1, basedOn: 1 }]);
    vi.spyOn(modelV2, 'v5State').mockReturnValue(
      emptyV5({
        brief: { ...emptyV5().brief, version: 3 },
        storyRequests: [{ id: 'sr-1', by: 'Ines', at: 500, briefVersion: 3 }],
      }),
    );

    // Only Ines's agent receives it, not Theo's.
    expect(v2AgentEvents(state, 'Theo')).toEqual([]);

    const inesEvents = v2AgentEvents(state, 'Ines');
    expect(inesEvents).toHaveLength(1);
    expect(inesEvents[0]).toMatchObject({
      id: 'update-story:sr-1',
      kind: 'update-story',
      who: 'Ines',
      thread: 'epic',
      briefVersion: 3,
      targetFile: 'brief-attachments/story-v2.md',
      files: ['brief.md', 'brief-attachments/board-today.png'],
    });

    const out = formatV2Events(inesEvents, 'Ines', 'agent-board wait ./epic', './epic');
    expect(out).toContain('UPDATE STORY in epic chat (Brief v3)');
    expect(out).toContain('Files: brief.md, brief-attachments/board-today.png');
    expect(out).toContain('Write: brief-attachments/story-v2.md');
    expect(out).toContain('Based on Brief v3');
    expect(out).toContain('agent-board reply ./epic --thread epic');
    expect(out).toContain("The after scene must not reuse the today scene's opening clause");
    expect(out).toContain('no sentence may repeat or start with the same words as another');
    // story-v1.md has no repeated openings, so no fix line.
    expect(inesEvents[0]!.storyRepeats).toBeUndefined();
    expect(out).not.toContain('Two sentences start the same way');

    // Replying on --thread epic closes the UPDATE STORY request.
    const reply = replyInDoc(doc, { thread: 'epic', by: 'Ines', text: 'Updated Story to v2.', at: 600 });
    expect(reply.closedRequests).toBe(1);
    expect(v2AgentEvents(modelV2.readEpic(doc), 'Ines')).toEqual([]);

    doc.destroy();
  });

  it('tells the agent on UPDATE STORY when the latest Story has two sentences that start the same way', () => {
    const doc = modelV2.createEpicDoc({
      title: 'Planning pipeline',
      problem: '',
      goal: '',
      limits: '',
      customerVoice: null,
    });
    const storyId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'story-v1.md',
      size: 200,
      encoding: 'utf8',
      content: [
        'Based on Brief v1',
        '# Theo sees every open question in one place',
        '',
        'At 9:10 on Monday Theo opens the Epic and scrolls through three chats.',
        '',
        'At 9:10 on Monday Theo opens the Epic and sees one list.',
        '',
        'Launch is close.',
      ].join('\n'),
      addedBy: 'Ines',
      byAgent: true,
    });
    const state = modelV2.readEpic(doc);
    const story = state.attachments.find((a) => a.id === storyId)!;
    vi.spyOn(modelV2, 'sources').mockReturnValue([]);
    vi.spyOn(modelV2, 'stories').mockReturnValue([{ file: story, version: 1, basedOn: 1 }]);
    vi.spyOn(modelV2, 'v5State').mockReturnValue(
      emptyV5({
        brief: { ...emptyV5().brief, version: 2 },
        storyRequests: [{ id: 'sr-2', by: 'Ines', at: 500, briefVersion: 2 }],
      }),
    );

    const events = v2AgentEvents(state, 'Ines');
    expect(events).toHaveLength(1);
    expect(events[0]!.storyRepeats).toEqual([
      {
        file: 'brief-attachments/story-v1.md',
        sentences: [
          'At 9:10 on Monday Theo opens the Epic and scrolls through three chats.',
          'At 9:10 on Monday Theo opens the Epic and sees one list.',
        ],
      },
    ]);
    const out = formatV2Events(events, 'Ines', 'agent-board wait ./epic', './epic');
    expect(out).toContain(
      'Fix from brief-attachments/story-v1.md: Two sentences start the same way ("At 9:10 on Monday Theo opens the Epic and scrolls through three chats." / "At 9:10 on Monday Theo opens the Epic and sees one list."). Start them differently.',
    );

    doc.destroy();
  });
});

describe('v5 CLI qa side support and help text', () => {
  it('accepts qa side in resolveIdentity, setupIdentity, and joinFolder', () => {
    const dir = tempDir();
    const cfgFile = join(dir, 'config.json');
    const dev = newDeviceKey();

    expect(resolveIdentity({ name: 'Lena', side: 'qa' }, cfgFile)).toEqual({ name: 'Lena', side: 'qa' });
    const me = setupIdentity({ name: 'Lena', side: 'qa' }, cfgFile, () => dev);
    expect(me).toEqual({ name: 'Lena', side: 'qa' });
    expect(resolveIdentity({}, cfgFile)).toEqual({ name: 'Lena', side: 'qa' });

    // Plain invite + qa side is accepted by joinFolder (and sales personal invite is still rejected).
    const hostDev = newDeviceKey();
    const boardId = 'board-qa-1';
    const plain = inviteUrl('https://app.example', {
      boardId,
      secret: newSecret(),
      root: devicePk(hostDev),
    });
    const joined = joinFolder(plain, join(dir, 'joined-qa'));
    expect(joined.boardId).toBe(boardId);

    // Sales personal invite is still rejected.
    const salesTicket = makeTicket(hostDev, boardId, { name: 'Sari', side: 'sales' });
    const salesInvite = inviteUrl('https://app.example', {
      boardId,
      secret: newSecret(),
      root: devicePk(hostDev),
      ticket: encodeTicket(salesTicket),
    });
    expect(() => joinFolder(salesInvite, join(dir, 'joined-sales'))).toThrow(SALES_NO_AGENT);
  });

  it('documents qa side and WORKSHOP BRIEF / UPDATE STORY in CLI --help', () => {
    const help = execFileSync(process.execPath, [BIN, '--help'], { encoding: 'utf8' });
    expect(help).toContain('product, engineering or qa');
    expect(help).toContain('WORKSHOP BRIEF');
    expect(help).toContain('UPDATE STORY');
  });
});
