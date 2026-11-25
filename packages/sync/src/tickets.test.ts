import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { membersMap } from './board-maps';
import { devicePk, newDeviceKey, newSecret, type DeviceKey } from './device';
import { inviteUrl, parseInvite } from './invite';
import { approve, makeRoot, MemberList, rootOf } from './members';
import { BoardPeer, type PeerMe } from './peer';
import { RATE_PER_MINUTE } from './requests';
import { FakeNetwork } from './testing/fake-network';
import { decodeTicket, encodeTicket, makeTicket, parseDuration, ticketTerms, ticketUsesMap, usedBy } from './tickets';

const peers: BoardPeer[] = [];
afterEach(() => {
  for (const p of peers.splice(0)) p.destroy();
  vi.useRealTimers();
});

let n = 0;
function node(net: FakeNetwork, me: PeerMe, root: string, opts: { doc?: Y.Doc; device?: DeviceKey; ticket?: string; id?: string } = {}) {
  const doc = opts.doc ?? new Y.Doc();
  const device = opts.device ?? newDeviceKey();
  const base = opts.id ?? me.name;
  const p = new BoardPeer({
    doc,
    device,
    me: { ...me },
    root,
    ticket: opts.ticket,
    connect: async () => net.join(`${base}#${++n}`),
    rejoinAfterMs: 60_000,
    presenceHeartbeatMs: 60_000,
  });
  peers.push(p);
  return { p, doc, device };
}

async function host(net: FakeNetwork) {
  const doc = new Y.Doc();
  doc.getMap('meta').set('id', 'board-0001');
  const device = newDeviceKey();
  makeRoot(doc, device, { name: 'Raizal', side: 'engineering', kind: 'cli' }, 1);
  const h = node(net, { name: 'Raizal', side: 'engineering', kind: 'cli' }, devicePk(device), { doc, device });
  await h.p.start();
  return { ...h, root: devicePk(device) };
}

/** A guest who opened a link: the name and side typed (or prefilled), and the ticket of the link. */
async function guest(net: FakeNetwork, root: string, ticket?: string, me: Partial<PeerMe> = {}, device?: DeviceKey) {
  const g = node(net, { name: 'Budi', side: 'product', kind: 'browser', ...me }, root, { ticket, device });
  await g.p.start();
  return g;
}

const text = (doc: Y.Doc) => doc.getText('t').toString();

describe('a personal invite', () => {
  it('a good ticket lets the guest in with no click; the name and side come from the ticket', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    h.doc.getText('t').insert(0, 'board');
    const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'engineering' });
    // The guest's own name and side do not count.
    const g = await guest(net, h.root, ticket, { name: 'Boss', side: 'product' });
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'in' });
    expect(g.p.state().invitedBy).toBe('Raizal');
    expect(text(g.doc)).toBe('board');
    const entry = membersMap(h.doc).get(devicePk(g.device));
    expect(entry).toMatchObject({ name: 'Budi', side: 'engineering', kind: 'browser', by: h.root });
    expect(h.p.state().requests).toEqual([]);
    expect(h.p.state().closed).toMatchObject([{ name: 'Budi', by: 'Raizal', result: 'approved', invitedBy: 'Raizal' }]);
    // The use is in the board; the ticket is no longer open.
    expect(usedBy(h.doc, decodeTicket(ticket)!.tid)).toEqual([devicePk(g.device)]);
    expect(h.p.state().tickets).toEqual([]);
  });

  it('a sales invite lets a browser in as sales; a CLI with it is not let in', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const { ticket } = h.p.makeTicket({ name: 'Sari', side: 'sales', uses: 2 });
    const g = await guest(net, h.root, ticket);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'in' });
    expect(membersMap(h.doc).get(devicePk(g.device))).toMatchObject({ name: 'Sari', side: 'sales', kind: 'browser' });
    const cli = await guest(net, h.root, ticket, { kind: 'cli' });
    await net.settle();
    expect(cli.p.state().join).not.toEqual({ step: 'in' });
    expect(membersMap(h.doc).get(devicePk(cli.device))).toBeUndefined();
    expect(h.p.state().requests).toEqual([]);
  });

  it('a plain ask as sales waits for a click like any other', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root, undefined, { name: 'Sari', side: 'sales' });
    await net.settle();
    expect(h.p.state().requests).toMatchObject([{ name: 'Sari', side: 'sales' }]);
    h.p.approve(devicePk(g.device));
    await net.settle();
    expect(membersMap(h.doc).get(devicePk(g.device))).toMatchObject({ name: 'Sari', side: 'sales' });
  });

  it('the other members see "Budi joined with an invite from Raizal", and the open list', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const tan = await guest(net, h.root, undefined, { name: 'Tan', side: 'engineering' });
    await net.settle();
    h.p.approve(devicePk(tan.device));
    await net.settle();
    const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'product' });
    await net.settle();
    expect(tan.p.state().tickets).toMatchObject([{ name: 'Budi', side: 'product', usesLeft: 1, byName: 'Raizal' }]);
    const g = await guest(net, h.root, ticket);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'in' });
    // Both members got the ask; the one device used one use.
    expect(ticketUsesMap(h.doc).size).toBe(1);
    expect(tan.p.state().closed).toMatchObject([{ name: 'Budi', result: 'approved', invitedBy: 'Raizal' }]);
    expect(tan.p.state().tickets).toEqual([]);
  });

  it('a ticket with 2 uses lets in two devices and not a third; the third waits for a person', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'product', uses: 2 });
    const a = await guest(net, h.root, ticket);
    const b = await guest(net, h.root, ticket);
    const c = await guest(net, h.root, ticket);
    await net.settle();
    const steps = [a, b, c].map((g) => g.p.state().join.step).sort();
    expect(steps).toEqual(['in', 'in', 'waiting']);
    const third = [a, b, c].find((g) => g.p.state().join.step === 'waiting')!;
    expect(h.p.state().requests).toMatchObject([{ name: 'Budi', side: 'product', pk: devicePk(third.device) }]);
    expect(h.p.approve(devicePk(third.device))).toBe(true);
    await net.settle();
    expect(third.p.state().join).toEqual({ step: 'in' });
  });

  it('a 1-use ticket opened on two devices that ask the same member lets in one; the other waits', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'product' });
    const a = await guest(net, h.root, ticket);
    const b = await guest(net, h.root, ticket);
    await net.settle();
    expect([a, b].map((g) => g.p.state().join.step).sort()).toEqual(['in', 'waiting']);
    expect(ticketUsesMap(h.doc).size).toBe(1);
  });

  it('the same device that asks again (a reload) does not use a second use', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'product', uses: 2 });
    const device = newDeviceKey();
    const first = await guest(net, h.root, ticket, {}, device);
    await net.settle();
    expect(first.p.state().join).toEqual({ step: 'in' });
    first.p.destroy();
    await guest(net, h.root, ticket, {}, device);
    await net.settle();
    expect(ticketUsesMap(h.doc).size).toBe(1);
    expect(h.p.state().tickets).toMatchObject([{ name: 'Budi', usesLeft: 1 }]);
  });

  it('the rate limit counts asks with a ticket too', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    for (let i = 0; i < RATE_PER_MINUTE; i++) await guest(net, h.root, undefined, { name: `Guest ${i}` });
    await net.settle();
    const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'product' });
    const g = await guest(net, h.root, ticket);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'looking' });
    expect(membersMap(h.doc).has(devicePk(g.device))).toBe(false);
  });
});

describe('a ticket that does not check out makes a normal request', () => {
  async function refused(make: (h: Awaited<ReturnType<typeof host>>) => string | Promise<string>) {
    const net = new FakeNetwork();
    const h = await host(net);
    const ticket = await make(h);
    const g = await guest(net, h.root, ticket);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'waiting', by: ['Raizal'] });
    expect(membersMap(h.doc).has(devicePk(g.device))).toBe(false);
    expect(h.p.state().requests.map((r) => r.pk)).toEqual([devicePk(g.device)]);
    // A person can still let them in.
    expect(h.p.approve(devicePk(g.device))).toBe(true);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'in' });
    return h;
  }

  it('expired', async () => {
    await refused((h) => h.p.makeTicket({ name: 'Budi', side: 'product', expiresInMs: 60_000 }, Date.now() - 120_000).ticket);
  });

  it('used up', async () => {
    await refused(async (h) => {
      const { ticket } = h.p.makeTicket({ name: 'Budi', side: 'product' });
      // The one use, by another device, is already in the board.
      const t = decodeTicket(ticket)!;
      ticketUsesMap(h.doc).set(`${t.tid}|${'ab'.repeat(32)}`, { tid: t.tid, pk: 'ab'.repeat(32), by: h.root, at: 1 });
      return ticket;
    });
  });

  it('cancelled', async () => {
    const h = await refused((h) => {
      const { tid, ticket } = h.p.makeTicket({ name: 'Budi', side: 'product' });
      expect(h.p.state().tickets.map((t) => t.tid)).toEqual([tid]);
      expect(h.p.cancelTicket(tid)).toBe(true);
      expect(h.p.state().tickets).toEqual([]);
      return ticket;
    });
    expect(h.p.state().tickets).toEqual([]);
  });

  it('a bad signature', async () => {
    await refused((h) => {
      const t = decodeTicket(h.p.makeTicket({ name: 'Budi', side: 'product' }).ticket)!;
      return encodeTicket({ ...t, uses: 5 });
    });
  });

  it('for another board', async () => {
    await refused((h) => encodeTicket(makeTicket(h.device, 'board-0002', { name: 'Budi', side: 'product' })));
  });

  it('the issuer is not a member', async () => {
    await refused(() => encodeTicket(makeTicket(newDeviceKey(), 'board-0001', { name: 'Budi', side: 'product' })));
  });

  it('the issuer was revoked', async () => {
    await refused((h) => {
      const dewi = newDeviceKey();
      approve(h.doc, h.device, { pk: devicePk(dewi), name: 'Dewi', side: 'product', kind: 'browser' }, 2);
      const ticket = encodeTicket(makeTicket(dewi, 'board-0001', { name: 'Budi', side: 'product' }));
      expect(h.p.revoke(devicePk(dewi))).toBe(true);
      return ticket;
    });
  });
});

describe('ticket links and terms', () => {
  it('a 4-part link round trips; a 3-part link still parses', () => {
    const device = newDeviceKey();
    const plain = { boardId: 'board-0001', secret: newSecret(), root: devicePk(device) };
    const ticket = encodeTicket(makeTicket(device, 'board-0001', { name: 'Budi', side: 'engineering' }));
    const url = inviteUrl('https://board.example/app', { ...plain, ticket });
    expect(url.split('#')[1]!.split('.')).toHaveLength(4);
    expect(parseInvite(url)).toEqual({ ...plain, ticket });
    expect(parseInvite(inviteUrl('https://board.example/app', plain))).toEqual(plain);
    expect(parseInvite(`${inviteUrl('https://board.example/app', plain)}.notaticket`)).toBeNull();
  });

  it('defaults: 1 use, 7 days; at most 30 days', () => {
    const now = 1_000_000;
    const t = makeTicket(newDeviceKey(), 'board-0001', { name: ' Budi ', side: 'product' }, now);
    expect(t).toMatchObject({ name: 'Budi', uses: 1, exp: now + 7 * 24 * 3_600_000 });
    expect(() => ticketTerms({ name: 'Budi', side: 'product', expiresInMs: 31 * 24 * 3_600_000 })).toThrow(/30 days/);
    expect(() => ticketTerms({ name: '', side: 'product' })).toThrow(/name/);
    expect(() => ticketTerms({ name: 'Budi', side: 'product', uses: 0 })).toThrow(/Uses/);
    expect(parseDuration('7d')).toBe(7 * 24 * 3_600_000);
    expect(parseDuration('12h')).toBe(12 * 3_600_000);
    expect(parseDuration('3')).toBe(3 * 24 * 3_600_000);
    expect(parseDuration('soon')).toBeNull();
  });

  it('the board keeps what the ticket says, not its signature', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const { tid } = h.p.makeTicket({ name: 'Budi', side: 'product' });
    expect(h.doc.getMap('tickets').get(tid)).not.toHaveProperty('sig');
    expect(new MemberList(h.doc, () => rootOf(h.doc)).approved(h.root)).toBe(true);
  });

  it('a device that is not let in can not write uses into the board', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root);
    await net.settle();
    ticketUsesMap(g.doc).set('x|y', { tid: 'x', pk: 'y', by: 'y', at: 1 });
    await net.settle();
    expect(ticketUsesMap(h.doc).size).toBe(0);
  });
});
