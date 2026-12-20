import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { v2 as modelV2 } from '@agent-board/model';
import { newDeviceKey } from '@agent-board/sync/peer';
import { inviteTicket } from '../tickets';
import { mirrorEpic } from './mirror';
import { BRIEF_FILE } from './v5';
import { formatV2Events, v2AgentEvents } from './wait-v2';

/**
 * Unmocked end-to-end integration tests that call lane A's `v5.ts` functions directly
 * (`adoptDraftAsBrief`, `checkSource`, `requestStoryUpdate`).
 * These throw `v5: ... not implemented yet (lane A)` until lane A is merged, and pass once merged.
 */

const dirs: string[] = [];
function tempDir(prefix = 'ab-v5-int-'): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(d);
  return d;
}

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

describe('v5 CLI + lane A integration (depends on lane A)', () => {
  it('mirrors canonical brief.md after adoptDraftAsBrief and emits Checked-only WORKSHOP BRIEF + UPDATE STORY', () => {
    const root = tempDir();
    const doc = modelV2.createEpicDoc({
      title: 'Planning pipeline',
      problem: 'Too many checks',
      goal: 'Simple flow',
      limits: 'No tasks',
      customerVoice: null,
    });

    const srcChecked = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'notes.md',
      size: 12,
      encoding: 'utf8',
      content: 'Real evidence',
      addedBy: 'Ines',
    });
    const shotChecked = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'screen.png',
      size: 8,
      encoding: 'base64',
      content: 'iVBORw0KGgo=',
      addedBy: 'Ines',
    });
    modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'unchecked.md',
      size: 9,
      encoding: 'utf8',
      content: 'Unchecked',
      addedBy: 'Ines',
    });
    modelV2.checkSource(doc, { attachment: srcChecked, person: 'Ines', at: 10 });
    modelV2.checkSource(doc, { attachment: shotChecked, person: 'Ines', at: 11 });

    const draftId = modelV2.addAttachment(doc, {
      target: 'epic',
      name: 'workshop-brief-v1.md',
      size: 60,
      encoding: 'utf8',
      content: '# Planning pipeline\n\n## 1. Summary\nAdopted summary.\n',
      addedBy: 'Ines',
      byAgent: true,
    });
    expect(modelV2.adoptDraftAsBrief(doc, { draft: draftId, by: 'Ines', at: 20 })).toBe(true);

    // Mirror writes canonical brief.md from briefMarkdown(state).
    const mirrored = mirrorEpic(doc, root);
    expect(mirrored.written).toContain(BRIEF_FILE);
    expect(readFileSync(join(root, BRIEF_FILE), 'utf8')).toContain('Adopted summary.');

    // WORKSHOP BRIEF lists only Checked sources and prompts for revision v2.
    modelV2.addMessage(doc, {
      thread: 'epic',
      by: 'Ines',
      byAgent: false,
      to: 'agent',
      text: modelV2.BRIEF_REQUEST,
      at: 30,
    });
    // UPDATE STORY from requestStoryUpdate lists brief.md + Checked screenshots and story-v1.md.
    modelV2.requestStoryUpdate(doc, { by: 'Ines', at: 40 });

    const events = v2AgentEvents(modelV2.readEpic(doc), 'Ines');
    const briefEv = events.find((e) => e.kind === 'split-request');
    const storyEv = events.find((e) => e.kind === 'update-story');
    expect([...(briefEv?.files ?? [])].sort()).toEqual(['brief-attachments/notes.md', 'brief-attachments/screen.png'].sort());
    expect(briefEv?.briefMode).toBe('revision');
    expect(briefEv?.targetFile).toBe('brief-attachments/workshop-brief-v2.md');
    expect(storyEv?.files).toEqual(['brief.md', 'brief-attachments/screen.png']);
    expect(storyEv?.targetFile).toBe('brief-attachments/story-v1.md');

    const formatted = formatV2Events(events, 'Ines', 'agent-board wait ./epic', './epic');
    expect(formatted).toContain('WORKSHOP BRIEF');
    expect(formatted).toContain('UPDATE STORY');
    doc.destroy();
  });

  it('issues a personal qa invite ticket once @agent-board/sync adds qa to Side', () => {
    const dir = tempDir('ab-v5-qa-ticket-');
    const dev = newDeviceKey();
    const { ticket } = inviteTicket(dir, {
      appUrl: 'https://app.example',
      forName: 'Lena',
      side: 'qa',
      device: () => dev,
    });
    expect(ticket.side).toBe('qa');
  });
});
