import { describe, expect, it } from 'vitest';
import { demoEpic, DEMO_IDS } from '../fixture';
import { createEpicDoc, readEpic } from '../maps';
import { addComponent, addTask, addVersion, setCover } from '../writes';
import { coverOf } from './cover';

const brief = { title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null };

describe('coverOf', () => {
  it('picks first page > diagram > markdown by at when no cover is chosen', () => {
    const s = readEpic(demoEpic());
    // Card form UI: first page is Pay screen
    expect(coverOf(s, DEMO_IDS.tasks.ui)).toBe(DEMO_IDS.payScreen);
    // Payments API: no pages, first diagram is Payment sequence
    expect(coverOf(s, DEMO_IDS.tasks.api)).toBe('c-api-sequence');
    // Refund: only markdown draft
    expect(coverOf(s, DEMO_IDS.tasks.refund)).toBe('c-refund-draft');
  });

  it('uses task.cover when set and live, and falls back when the chosen component is gone', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form UI', goal: '', by: 'Dewi', at: 1 });
    const md = addComponent(doc, { task, type: 'markdown', title: 'Notes', file: 'notes.md', text: 'hi', by: 'Dewi', byAgent: true, at: 2 });
    const diag = addComponent(doc, { task, type: 'diagram', title: 'Flow', file: 'flow.mmd', text: 'flowchart LR\n A-->B', by: 'Dewi', byAgent: true, at: 3 });
    const page = addComponent(doc, { task, type: 'page', title: 'Pay', file: 'pay.html', text: '<p>pay</p>', by: 'Dewi', byAgent: true, at: 4 });

    // Automatic picks page over earlier diagram/markdown
    expect(coverOf(readEpic(doc), task)).toBe(page);

    // Explicit choice wins
    setCover(doc, task, diag);
    expect(coverOf(readEpic(doc), task)).toBe(diag);

    // Chosen component becomes gone -> falls back to automatic (page)
    addVersion(doc, { component: diag, text: '', gone: true, by: 'Arif', byAgent: true, at: 5 });
    expect(coverOf(readEpic(doc), task)).toBe(page);

    // Page becomes gone -> falls back to markdown
    addVersion(doc, { component: page, text: '', gone: true, by: 'Arif', byAgent: true, at: 6 });
    expect(coverOf(readEpic(doc), task)).toBe(md);

    // All components gone -> null
    addVersion(doc, { component: md, text: '', gone: true, by: 'Arif', byAgent: true, at: 7 });
    expect(coverOf(readEpic(doc), task)).toBeNull();
  });
});
