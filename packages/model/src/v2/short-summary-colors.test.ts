import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { shortHash } from '../hash';
import { createEpicDoc, readEpic, summariesMap } from './maps';
import { fallbackTaskColor, isTaskColor, pickTaskColor, TASK_COLORS, taskColorOf } from './task-colors';
import { addTask, assignTaskColors, normaliseShortSummary, setSummary, setTaskColor, SHORT_SUMMARY_MAX, summaryHash } from './writes';

const brief = { title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null };
const sum = { goal: 'g', decided: ['d'], open: [], doneWhen: ['w'], size: 'M' as const };

describe('short summary', () => {
  it('normalises to one trimmed line and caps the length at a word, with an ellipsis', () => {
    expect(normaliseShortSummary('  Pay by card\n  on one   screen. ')).toBe('Pay by card on one screen.');
    expect(normaliseShortSummary(undefined)).toBe('');
    const long = 'word '.repeat(60);
    const out = normaliseShortSummary(long);
    expect(out.length).toBeLessThanOrEqual(SHORT_SUMMARY_MAX);
    expect(out.endsWith('word…')).toBe(true);
    expect(normaliseShortSummary(out)).toBe(out);
  });

  it('keeps the old hash when the short summary is empty or missing', () => {
    const old = shortHash(JSON.stringify([sum.goal, sum.decided, sum.open, sum.doneWhen, sum.size]));
    expect(summaryHash(sum)).toBe(old);
    expect(summaryHash({ ...sum, short: '' })).toBe(old);
    expect(summaryHash({ ...sum, short: '   ' })).toBe(old);
    expect(summaryHash({ ...sum, short: 'Pay by card.' })).not.toBe(old);
    expect(summaryHash({ ...sum, short: ' Pay  by card. ' })).toBe(summaryHash({ ...sum, short: 'Pay by card.' }));
  });

  it('setSummary stores the normalised short summary, and none when empty', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'Card form UI', goal: 'Pay by card', by: 'Dewi', at: 1 });
    setSummary(doc, { task, ...sum, by: 'Dewi' });
    expect(readEpic(doc).summaries[task]).not.toHaveProperty('short');
    setSummary(doc, { task, ...sum, short: 'Card form\nfor guests.', by: 'Dewi' });
    const s = readEpic(doc).summaries[task]!;
    expect(s.short).toBe('Card form for guests.');
    expect(s.hash).toBe(summaryHash({ ...sum, short: 'Card form for guests.' }));
  });

  it('a summary saved before short summaries existed still loads', () => {
    const doc = createEpicDoc(brief);
    const task = addTask(doc, { title: 'T', goal: 'g', by: 'Dewi', at: 1 });
    summariesMap(doc).set(task, { task, ...sum, version: 1, hash: summaryHash(sum), by: 'Dewi', at: 2 });
    const s = readEpic(doc).summaries[task]!;
    expect(s.short).toBeUndefined();
    expect(s.hash).toBe(summaryHash(s));
  });
});

describe('task line colours', () => {
  it('the palette has distinct colours and a stable fallback per id', () => {
    expect(new Set(TASK_COLORS).size).toBe(TASK_COLORS.length);
    expect(fallbackTaskColor('task_a')).toBe(fallbackTaskColor('task_a'));
    expect(isTaskColor(fallbackTaskColor('task_b'))).toBe(true);
    expect(taskColorOf({ id: 'task_a' })).toBe(fallbackTaskColor('task_a'));
    expect(taskColorOf({ id: 'task_a', color: TASK_COLORS[3].toLowerCase() })).toBe(TASK_COLORS[3]);
    expect(taskColorOf({ id: 'task_a', color: 'red' })).toBe(fallbackTaskColor('task_a'));
  });

  it('pickTaskColor avoids colours in use until every colour is taken', () => {
    const used: string[] = [];
    for (let i = 0; i < TASK_COLORS.length; i++) used.push(pickTaskColor(used, () => 0.5));
    expect(new Set(used).size).toBe(TASK_COLORS.length);
    const next = pickTaskColor([...used, TASK_COLORS[0]], () => 0);
    expect(next).not.toBe(TASK_COLORS[0]);
  });

  it('assignTaskColors saves a colour once per task, in one transaction, and never rewrites it', () => {
    const doc = createEpicDoc(brief);
    const a = addTask(doc, { title: 'A', goal: '', by: 'Dewi', at: 1 });
    const b = addTask(doc, { title: 'B', goal: '', by: 'Dewi', at: 2 });
    let n = 0;
    const count = () => n++;
    doc.on('afterTransaction', count);
    const got = assignTaskColors(doc);
    expect(n).toBe(1);
    expect(Object.keys(got).sort()).toEqual([a, b].sort());
    expect(got[a]).not.toBe(got[b]);
    const before = Y.encodeStateAsUpdate(doc);
    expect(assignTaskColors(doc)).toEqual({});
    expect(Y.encodeStateAsUpdate(doc)).toEqual(before);
    doc.off('afterTransaction', count);
    const s = readEpic(doc);
    expect(s.tasks.map((t) => t.color)).toEqual([got[a], got[b]]);
  });

  it('a saved colour reaches another copy, and setTaskColor refuses colours outside the palette', () => {
    const doc = createEpicDoc(brief);
    const a = addTask(doc, { title: 'A', goal: '', by: 'Dewi', at: 1 });
    expect(setTaskColor(doc, a, '#123456')).toBe(false);
    expect(setTaskColor(doc, 'nope', TASK_COLORS[0])).toBe(false);
    expect(setTaskColor(doc, a, TASK_COLORS[2])).toBe(true);
    const other = new Y.Doc();
    Y.applyUpdate(other, Y.encodeStateAsUpdate(doc));
    expect(readEpic(other).tasks[0]!.color).toBe(TASK_COLORS[2]);
    expect(assignTaskColors(other)).toEqual({});
  });
});
