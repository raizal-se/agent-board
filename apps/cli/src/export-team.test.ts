import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { askQuestion, createBoardDoc, fileItems, membersMap, setCustomerVoice, setHomework, startFunRound, voteFun, type BoardExport, type FileItem } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { BoardWriter } from './board-writer';
import { EXPORT_FILE, STATE_DIR, writeExport } from './store';
import { tempDir } from './test-helpers';

/** What `watch` writes to board.json about sales, homework and the fun vote (design 16.9). */
describe('board.json: customer voice, homework and fun rounds', () => {
  it('has the customer voice, the homework of an open question, the fun rounds and the session counts', () => {
    const doc = createBoardDoc();
    const dewi = { name: 'dewi', side: 'product' as const };
    const arif = { name: 'arif', side: 'engineering' as const };
    const sari = { name: 'sari', side: 'sales' as const };
    for (const [i, p] of [dewi, arif, sari].entries()) membersMap(doc).set(`pk-${p.name}`, { pk: `pk-${p.name}`, name: p.name, side: p.side, kind: 'browser', by: null, at: i, sig: 'x' });
    new BoardWriter(doc, { owner: 'dewi', rootName: 'pay', exists: () => true }).upsert('checkout/brief.md', '# Brief: Checkout\n');
    const frame = (fileItems(doc)[0] as FileItem).frame;

    setCustomerVoice(doc, frame, 'Shops want one step.', { by: sari, now: Date.parse('2026-11-26T09:00:00Z') });
    const q = askQuestion(doc, { frame, slice: null, to: 'engineering', ask: 'Refund in one tap?', by: sari })!;
    expect(setHomework(doc, q, 'arif', { by: dewi, now: Date.parse('2026-11-26T09:05:00Z') })).toBe(true);
    voteFun(doc, frame, 2, { by: dewi, now: 1 });
    voteFun(doc, frame, 3, { by: sari, now: 2 });
    startFunRound(doc, frame, { by: arif, now: 3 });
    voteFun(doc, frame, 5, { by: arif, now: 4 });

    const file = join(tempDir('ab-exp-'), STATE_DIR, EXPORT_FILE);
    writeExport(doc, file);
    const exp = JSON.parse(readFileSync(file, 'utf8')) as BoardExport;

    expect(exp.brief[frame]!.customer_voice).toEqual({ text: 'Shops want one step.', by: 'sari', at: '2026-11-26T09:00:00.000Z' });
    const question = exp.questions.find((x) => x.id === q)!;
    expect(question.from).toMatchObject({ kind: 'person', name: 'sari', side: 'sales' });
    expect(question.homework).toEqual({ name: 'arif', by: 'dewi', at: '2026-11-26T09:05:00.000Z' });
    expect(exp.session[frame]).toMatchObject({ open_from_sales: 1, homework: [{ name: 'arif', count: 1 }] });
    const fun = exp.fun[frame]!;
    expect(fun.current_round).toBe(2);
    expect(fun.rounds.map((r) => [r.round, r.count, r.average, r.boring])).toEqual([
      [1, 2, 2.5, true],
      [2, 1, 5, false],
    ]);
    expect(fun.rounds[0]!.votes.map((v) => [v.name, v.side, v.score])).toEqual([
      ['dewi', 'product', 2],
      ['sari', 'sales', 3],
    ]);
    expect(exp.people.map((p) => [p.name, p.side])).toContainEqual(['sari', 'sales']);
    expect(exp.notes.join(' ')).toContain('Sales is the customer voice');
  });
});
