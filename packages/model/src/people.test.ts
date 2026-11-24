import { describe, expect, it } from 'vitest';
import { edgesMap, resolveEdgesTo } from './edges';
import { exportBoard } from './export';
import { createBoardDoc } from './index';
import { fileItemOf, itemsMap, type FileItem } from './items';
import { boardModeOf, membersMap, peopleOf, revokedMap, type Member } from './people';
import type { Person } from './native';

const raizal: Person = { name: 'Raizal', side: 'engineering' };
const dewi: Person = { name: 'Dewi', side: 'product' };

function member(pk: string, p: Person, at: number, kind: Member['kind'] = 'browser'): Member {
  return { pk, name: p.name, side: p.side, kind, by: null, at, sig: 'x' };
}

function file(id: string, text: string, owner = 'Raizal'): FileItem {
  return { id, kind: 'file', path: `checkout/${id}.md`, frame: 'frame:checkout', type: 'markdown', text, hash: `h:${text}`, owner, gone: false, updatedAt: 0 };
}

function shared() {
  const doc = createBoardDoc();
  membersMap(doc).set('a1', member('a1', raizal, 1, 'cli'));
  membersMap(doc).set('a2', member('a2', raizal, 2));
  membersMap(doc).set('d1', member('d1', dewi, 3));
  itemsMap(doc).set('api', file('api', 'POST /intents'));
  return doc;
}

describe('people and mode', () => {
  it('one entry per person; a board is peer once a second person is on it', () => {
    const doc = createBoardDoc();
    expect(boardModeOf(doc)).toBe('solo');
    membersMap(doc).set('a1', member('a1', raizal, 1, 'cli'));
    membersMap(doc).set('a2', member('a2', raizal, 2));
    expect(peopleOf(doc)).toEqual([raizal]);
    expect(boardModeOf(doc)).toBe('solo');
    membersMap(doc).set('d1', member('d1', dewi, 3));
    expect(peopleOf(doc)).toEqual([raizal, dewi]);
    expect(boardModeOf(doc)).toBe('peer');
  });

  it('a revoked device is not on the board; a person with no device left is not either', () => {
    const doc = shared();
    revokedMap(doc).set('d1', { pk: 'd1', by: 'a1', at: 9, sig: 'x' });
    expect(peopleOf(doc)).toEqual([raizal]);
    expect(boardModeOf(doc)).toBe('solo');
  });
});

describe('links on a shared board', () => {
  it('resolve inside the owner folder only', () => {
    const doc = shared();
    itemsMap(doc).set('dewiFlow', file('dewiFlow', 'x', 'Dewi'));
    itemsMap(doc).set('raizalFlow', file('raizalFlow', 'y', 'Raizal'));
    edgesMap(doc).set('e1', { id: 'e1', source: 'file', from: 'dewiFlow', toPath: 'checkout/api.md', to: null, label: '' });
    edgesMap(doc).set('e2', { id: 'e2', source: 'file', from: 'raizalFlow', toPath: 'checkout/api.md', to: null, label: '' });
    const raizals = (id: string) => fileItemOf(doc, id)?.owner === 'Raizal';
    expect(resolveEdgesTo(doc, 'checkout/api.md', 'api', raizals)).toBe(1);
    expect(edgesMap(doc).get('e1')).toMatchObject({ to: null });
    expect(edgesMap(doc).get('e2')).toMatchObject({ to: 'api' });
  });
});

describe('export on a shared board', () => {
  it('has people with sides and online, and the owner device', () => {
    const doc = shared();
    itemsMap(doc).set('api', { ...file('api', 'POST /intents'), device: 'a1', sig: 's' });
    const out = exportBoard(doc, { online: ['Dewi'] });
    expect(out.agreement_mode).toBe('peer');
    expect(out.people).toEqual([
      { name: 'Raizal', side: 'engineering', online: false, devices: [{ device: 'a1', kind: 'cli' }, { device: 'a2', kind: 'browser' }] },
      { name: 'Dewi', side: 'product', online: true, devices: [{ device: 'd1', kind: 'browser' }] },
    ]);
    const api = out.items.find((i) => i.id === 'api')!;
    expect(api).toMatchObject({ owner: 'Raizal', owner_device: 'a1' });
  });
});
