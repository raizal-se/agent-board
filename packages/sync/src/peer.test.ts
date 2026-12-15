import { v2 } from '@agent-board/model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { membersMap, revokedMap } from './board-maps';
import { checkHelloProof, devicePk, helloProof, newDeviceKey, newNonce, signFor, type DeviceKey } from './device';
import { GatedTransport } from './gate';
import { makeRoot, revoke, rootOf } from './members';
import { agentWorkOf, BoardPeer, type PeerMe } from './peer';
import { RATE_PER_MINUTE } from './requests';
import { FakeNetwork } from './testing/fake-network';
import { signV2 } from './v2-guard';

const peers: BoardPeer[] = [];
afterEach(() => {
  for (const p of peers.splice(0)) p.destroy();
  vi.useRealTimers();
});

let n = 0;
function node(net: FakeNetwork, me: PeerMe, root: string, opts: { doc?: Y.Doc; device?: DeviceKey; onRejected?: () => void; rejoinAfterMs?: number; id?: string } = {}) {
  const doc = opts.doc ?? new Y.Doc();
  const device = opts.device ?? newDeviceKey();
  const base = opts.id ?? me.name;
  const p = new BoardPeer({
    doc,
    device,
    me: { ...me },
    root,
    connect: async () => net.join(`${base}#${++n}`),
    onRejected: opts.onRejected,
    rejoinAfterMs: opts.rejoinAfterMs ?? 60_000,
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

async function guest(net: FakeNetwork, root: string, name = 'Dewi', side: PeerMe['side'] = 'product', extra: Parameters<typeof node>[3] = {}) {
  const g = node(net, { name, side, kind: 'browser' }, root, extra);
  await g.p.start();
  return g;
}

const text = (doc: Y.Doc) => doc.getText('t').toString();

describe('join with one click', () => {
  it('the guest asks, the host approves, both sync and see each other', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    h.doc.getText('t').insert(0, 'board');
    const g = await guest(net, h.root);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'waiting', by: ['Raizal'] });
    expect(text(g.doc)).toBe('');
    const [req] = h.p.state().requests;
    expect(req).toMatchObject({ name: 'Dewi', side: 'product', kind: 'browser', pk: devicePk(g.device) });
    expect(req!.fingerprint).toMatch(/^[0-9a-f]{4} [0-9a-f]{4}$/);
    expect(req!.rid).toMatch(/^[0-9a-f]{32}$/);
    expect(req!.memberNonce).toMatch(/^[0-9a-f]{32}$/);
    expect(req!.code).toMatch(/^\d{3}$/);
    expect(g.p.state().joinCodes).toEqual([{ by: 'Raizal', code: req!.code }]);

    expect(h.p.approve(req!.pk)).toBe(true);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'in' });
    expect(text(g.doc)).toBe('board');
    expect(rootOf(g.doc)).toBe(h.root);
    g.doc.getText('t').insert(5, '!');
    await net.settle();
    expect(text(h.doc)).toBe('board!');
    expect(h.p.state().online.map((o) => [o.name, o.via])).toEqual([['Dewi', null]]);
    expect(g.p.state().online.map((o) => o.name)).toEqual(['Raizal']);
    expect(h.p.state().requests).toEqual([]);
  });

  it("the others see what a person's agent does: listening, working, then nothing", async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root);
    await net.settle();
    h.p.approve(h.p.state().requests[0]!.pk);
    await net.settle();
    const seen = () => g.p.state().online.find((o) => o.name === 'Raizal')?.agent;
    expect(seen()).toBeNull();
    h.p.setAgent('listening');
    await net.settle();
    expect(seen()).toBe('listening');
    h.p.setAgent('working');
    await net.settle();
    expect(seen()).toBe('working');
    h.p.setAgent(null);
    await net.settle();
    expect(seen()).toBeNull();
  });

  it("the others see which v2 requests a person's agent took, with its working note", async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root);
    await net.settle();
    h.p.approve(h.p.state().requests[0]!.pk);
    await net.settle();
    const seen = () => {
      const o = g.p.state().online.find((p) => p.name === 'Raizal');
      return { taken: o?.agentTaken, working: o?.agentWorking };
    };
    expect(seen()).toEqual({ taken: [], working: {} });

    h.p.setAgentWork({
      taken: ['message-for-agent:m1', 'split-request:m2'],
      working: { 'message-for-agent:m1': { at: 1000, note: 'running the tests' } },
    });
    await net.settle();
    expect(seen()).toEqual({
      taken: ['message-for-agent:m1', 'split-request:m2'],
      working: { 'message-for-agent:m1': { at: 1000, note: 'running the tests' } },
    });

    h.p.setAgentWork(null);
    await net.settle();
    expect(seen()).toEqual({ taken: [], working: {} });
  });

  it('agentWorkOf drops malformed entries and caps notes', () => {
    expect(agentWorkOf('x', null)).toEqual({ taken: [], working: {} });
    const w = agentWorkOf(['a', 7, '', 'b'], { a: { at: 5, note: ` ${'n'.repeat(100)} ` }, b: { at: 'soon' }, c: { at: 1 } });
    expect(w.taken).toEqual(['a', 'b']);
    expect(w.working).toEqual({ a: { at: 5, note: 'n'.repeat(80) } });
  });

  it('a denied guest gets nothing', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    h.doc.getText('t').insert(0, 'secret plan');
    const g = await guest(net, h.root);
    await net.settle();
    h.p.deny(devicePk(g.device));
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'denied', by: 'Raizal' });
    h.doc.getText('t').insert(0, 'more ');
    await net.settle();
    expect(text(g.doc)).toBe('');
    expect(g.p.state().online).toEqual([]);
    expect(membersMap(h.doc).has(devicePk(g.device))).toBe(false);
  });

  it('one request per guest device, and at most 5 new requests a minute', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const device = newDeviceKey();
    await guest(net, h.root, 'Dewi', 'product', { device, id: 'dewi-tab-1' });
    await guest(net, h.root, 'Dewi', 'product', { device, id: 'dewi-tab-2' });
    await net.settle();
    expect(h.p.state().requests).toHaveLength(1);
    for (let i = 0; i < RATE_PER_MINUTE + 2; i++) await guest(net, h.root, `Guest ${i}`);
    await net.settle();
    expect(h.p.state().requests).toHaveLength(RATE_PER_MINUTE);
  });

  it('names are cleaned; a name already on the board is flagged', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    await guest(net, h.root, '  raizal​ ', 'engineering');
    await net.settle();
    expect(h.p.state().requests[0]).toMatchObject({ name: 'raizal', nameTaken: true });
  });

  it('a request goes away after 5 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const net = new FakeNetwork();
    const h = await host(net);
    await guest(net, h.root);
    await net.settle();
    expect(h.p.state().requests).toHaveLength(1);
    vi.setSystemTime(Date.now() + 5 * 60_000 + 1);
    expect(h.p.state().requests).toHaveLength(0);
  });

  it('other members see who handled it ("Raizal let Dewi in")', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const tan = await guest(net, h.root, 'Tan', 'engineering');
    await net.settle();
    h.p.approve(devicePk(tan.device));
    await net.settle();
    const dewi = await guest(net, h.root);
    await net.settle();
    expect(tan.p.state().requests.map((r) => r.name)).toEqual(['Dewi']);
    h.p.approve(devicePk(dewi.device));
    await net.settle();
    expect(tan.p.state().requests).toEqual([]);
    expect(tan.p.state().closed).toMatchObject([{ name: 'Dewi', by: 'Raizal', result: 'approved' }]);
    expect(dewi.p.state().join).toEqual({ step: 'in' });
  });

  it('an approved device rejoins after a reload with no prompt', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root);
    await net.settle();
    h.p.approve(devicePk(g.device));
    await net.settle();
    g.p.destroy();
    await net.settle();
    h.doc.getText('t').insert(0, 'while away');
    const again = await guest(net, h.root, 'Dewi', 'product', { doc: g.doc, device: g.device });
    await net.settle();
    expect(again.p.state().join).toEqual({ step: 'in' });
    expect(h.p.state().requests).toEqual([]);
    expect(text(again.doc)).toBe('while away');
  });

  it('a person with the link but another board cannot pass it off as this one', async () => {
    const net = new FakeNetwork();
    const real = newDeviceKey();
    // Mallory has the secret (is in the room) and runs a board of her own.
    const fake = new Y.Doc();
    fake.getMap('meta').set('id', 'board-0001');
    const mallory = newDeviceKey();
    makeRoot(fake, mallory, { name: 'Raizal', side: 'engineering', kind: 'cli' }, 1);
    const m = node(net, { name: 'Raizal', side: 'engineering', kind: 'cli' }, devicePk(mallory), { doc: fake, device: mallory });
    await m.p.start();
    let wiped = false;
    const g = await guest(net, devicePk(real), 'Dewi', 'product', { onRejected: () => (wiped = true) });
    await net.settle();
    m.p.approve(devicePk(g.device));
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'rejected' });
    expect(wiped).toBe(true);
  });

  it('a revoked device gets no more updates', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root);
    await net.settle();
    h.p.approve(devicePk(g.device));
    await net.settle();
    expect(h.p.revoke(devicePk(g.device))).toBe(true);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'removed' });
    h.doc.getText('t').insert(0, 'after');
    await net.settle();
    expect(text(g.doc)).toBe('');
    expect(h.p.state().members.map((m) => m.name)).toEqual(['Raizal']);
    expect(h.p.revoke(h.root)).toBe(false);
  });

  it('the gate stops syncing with a revoked device even if the client ignores onRejected and stays connected', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root);
    await net.settle();
    h.p.approve(devicePk(g.device));
    await net.settle();
    h.doc.getText('t').insert(0, 'before');
    await net.settle();
    expect(text(g.doc)).toBe('before');

    // Simulate a modified client that refuses to stop when revoked.
    vi.spyOn(g.p, 'stop').mockResolvedValue();
    expect(h.p.revoke(devicePk(g.device))).toBe(true);
    await net.settle();

    // The host's gate dropped the revoked peer on its own side.
    expect(h.p.gate?.peers()).toEqual([]);

    // Host updates must not reach the rogue client.
    h.doc.getText('t').insert(6, '-secret');
    await net.settle();
    expect(text(g.doc)).toBe('before');

    // Rogue client updates must not reach the host.
    g.doc.getText('t').insert(0, 'injected-');
    await net.settle();
    expect(text(h.doc)).toBe('before-secret');
  });

  it('removePerson revokes every device of that person, cancels their open invites, and releases v2 claims in one transaction', async () => {
    const net = new FakeNetwork();
    const doc = v2.createEpicDoc({ title: 'Checkout', problem: 'p', goal: 'g', limits: 'l', customerVoice: null }, { id: 'board-v2' });
    const taskId = v2.addTask(doc, { title: 'Card form', goal: 'Build form', by: 'Raizal', at: 1 });
    const threadId = v2.addThread(doc, { task: taskId, component: null, anchor: null, by: 'Raizal', text: 'Check email', at: 2 });
    const rootDev = newDeviceKey();
    const root = devicePk(rootDev);
    makeRoot(doc, rootDev, { name: 'Raizal', side: 'engineering', kind: 'cli' }, 1);
    const h = node(net, { name: 'Raizal', side: 'engineering', kind: 'cli' }, root, { doc, device: rootDev });
    await h.p.start();

    // Dewi joins on two devices (browser + agent CLI); Tan joins too so we check remote v2-guard acceptance.
    const dewiBrowser = await guest(net, root, 'Dewi', 'product');
    const dewiCli = node(net, { name: 'Dewi', side: 'product', kind: 'cli' }, root);
    await dewiCli.p.start();
    const tan = await guest(net, root, 'Tan', 'engineering');
    await net.settle();

    h.p.approve(devicePk(dewiBrowser.device));
    h.p.approve(devicePk(dewiCli.device));
    h.p.approve(devicePk(tan.device));
    await net.settle();

    // Dewi claims the thread (signed by Dewi's browser device).
    const signedClaim = signV2(
      dewiBrowser.doc,
      dewiBrowser.device,
      'claim',
      { person: 'Dewi', device: devicePk(dewiBrowser.device), at: 50 },
      { thread: threadId },
    );
    v2.setClaim(dewiBrowser.doc, threadId, signedClaim);
    await net.settle();
    expect(v2.readEpic(h.doc).threads[0]!.claim?.person).toBe('Dewi');
    expect(v2.readEpic(tan.doc).threads[0]!.claim?.person).toBe('Dewi');

    // Open personal invites for Dewi and for Sari.
    h.p.makeTicket({ name: 'Dewi', side: 'product' });
    h.p.makeTicket({ name: 'Sari', side: 'sales' });
    await net.settle();
    expect(h.p.state().tickets.map((t) => t.name).sort()).toEqual(['Dewi', 'Sari']);

    // Cannot remove self or creator.
    expect(h.p.removePerson('Raizal')).toBe(false);
    expect(tan.p.removePerson('Raizal')).toBe(false);
    expect(tan.p.removePerson('Tan')).toBe(false);

    // Count Yjs transactions for removePerson.
    let txCount = 0;
    const countTx = () => txCount++;
    h.doc.on('afterTransaction', countTx);
    expect(h.p.removePerson('Dewi')).toBe(true);
    h.doc.off('afterTransaction', countTx);
    expect(txCount).toBe(1);

    await net.settle();

    // Both of Dewi's devices are revoked and show 'removed'.
    expect(h.p.state().members.map((m) => m.name)).toEqual(['Raizal', 'Tan']);
    expect(dewiBrowser.p.state().join).toEqual({ step: 'removed' });
    expect(dewiCli.p.state().join).toEqual({ step: 'removed' });

    // Dewi's ticket is cancelled; Sari's stays open.
    expect(h.p.state().tickets.map((t) => t.name)).toEqual(['Sari']);

    // Claim is released on both host and Tan (accepted by Tan's v2-guard), with a system line.
    for (const d of [h.doc, tan.doc]) {
      const s = v2.readEpic(d);
      expect(s.threads[0]!.claim).toBeNull();
      expect(s.threads[0]!.state).toBe('unclaimed');
      expect(s.messages.some((m) => m.thread === threadId && m.system && m.text.includes('Dewi was removed from the board'))).toBe(true);
    }
  });

  it('a removed person who knocks again is flagged "removed earlier" and can be let back in explicitly', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const g = await guest(net, h.root, 'Dewi', 'product');
    await net.settle();
    h.p.approve(devicePk(g.device));
    await net.settle();

    expect(h.p.removePerson('Dewi')).toBe(true);
    await net.settle();
    expect(g.p.state().join).toEqual({ step: 'removed' });

    // Dewi knocks again with a fresh doc (same browser device key).
    const gAgain = await guest(net, h.root, 'Dewi', 'product', { device: g.device });
    await net.settle();
    expect(gAgain.p.state().join).toEqual({ step: 'waiting', by: ['Raizal'] });
    const [req] = h.p.state().requests;
    expect(req).toMatchObject({ name: 'Dewi', removedEarlier: true });

    // A member explicitly lets Dewi back in.
    expect(h.p.approve(req!.pk)).toBe(true);
    await net.settle();
    expect(gAgain.p.state().join).toEqual({ step: 'in' });
    h.doc.getText('t').insert(0, 'welcome back');
    await net.settle();
    expect(text(gAgain.doc)).toBe('welcome back');
  });

  it('a revoked device cannot kick another member by sending a forged revocation over rv', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const alice = await guest(net, h.root, 'Alice', 'product');
    const bob = await guest(net, h.root, 'Bob', 'engineering');
    await net.settle();
    h.p.approve(devicePk(alice.device));
    h.p.approve(devicePk(bob.device));
    await net.settle();

    // Remove Bob.
    expect(h.p.removePerson('Bob')).toBe(true);
    await net.settle();
    expect(bob.p.state().join).toEqual({ step: 'removed' });

    // Removed Bob reconnects with a raw GatedTransport and sends a forged revocation of Alice over `rv`.
    const bobInner = net.join('rogue-bob');
    const bobGate = new GatedTransport(bobInner, { device: bob.device, admit: () => false });
    await net.settle();

    const boardId = String(h.doc.getMap('meta').get('id'));
    const alicePk = devicePk(alice.device);
    const bobPk = devicePk(bob.device);
    const at = Date.now() + 1000;
    const forged = {
      pk: alicePk,
      by: bobPk,
      at,
      sig: signFor(bob.device, 'agent-board/revoke/v1', JSON.stringify([boardId, alicePk, bobPk, at])),
    };
    bobGate.raw('rv').send(new TextEncoder().encode(JSON.stringify({ t: 'revoked', r: forged })));
    await net.settle();

    // Alice stays in and remains approved on both Alice and the host.
    expect(alice.p.state().join).toEqual({ step: 'in' });
    expect(alice.p.member).toBe(true);
    expect(h.p.list.approved(alicePk)).toBe(true);
    await bobGate.leave();
  });

  it('a personal ticket for a removed person never auto-admits even if a fresh key asks under another name', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const bob = await guest(net, h.root, 'Bob', 'engineering');
    await net.settle();
    h.p.approve(devicePk(bob.device));
    await net.settle();

    // Revoke Bob's device directly (leaving an uncancelled ticket for Bob).
    const { ticket } = h.p.makeTicket({ name: 'Bob', side: 'engineering' });
    expect(h.p.revoke(devicePk(bob.device))).toBe(true);
    await net.settle();

    // A fresh device key asks as "Robert" while presenting Bob's ticket over the raw join channel.
    const freshDev = newDeviceKey();
    const freshInner = net.join('fresh-robert');
    const freshGate = new GatedTransport(freshInner, { device: freshDev, admit: () => false });
    await net.settle();

    const ask = { t: 'ask', rid: newNonce(), name: 'Robert', side: 'engineering', kind: 'browser', ticket };
    freshGate.raw('jn').send(new TextEncoder().encode(JSON.stringify(ask)));
    await net.settle();

    // Must NOT auto-admit; goes to Waiting to join flagged removedEarlier.
    expect(h.p.list.approved(devicePk(freshDev))).toBe(false);
    const [req] = h.p.state().requests;
    expect(req).toMatchObject({ pk: devicePk(freshDev), name: 'Robert', removedEarlier: true });
    await freshGate.leave();
  });

  it('delivers an earlier valid revocation over rv even after the signer was later removed', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const memberM = await guest(net, h.root, 'Tan', 'engineering');
    const targetX = await guest(net, h.root, 'Dewi', 'product');
    await net.settle();
    h.p.approve(devicePk(memberM.device));
    h.p.approve(devicePk(targetX.device));
    await net.settle();

    // Target X goes offline before being removed.
    await targetX.p.stop();
    await net.settle();

    // Member M removes X at t1, then Root removes M at t2 > t1.
    const t1 = Date.now() + 100;
    const t2 = t1 + 100;
    revoke(h.doc, memberM.device, devicePk(targetX.device), t1);
    const revM = revoke(h.doc, h.device, devicePk(memberM.device), t2);
    await net.settle();

    // Even if X already knows M was revoked at t2 (so approved(M) is false on X),
    // M's earlier revocation of X at t1 is still valid when delivered by admitted Root over `rv`.
    revokedMap(targetX.doc).set(revM.pk, revM);
    const targetXBack = node(net, { name: 'Dewi', side: 'product', kind: 'browser' }, h.root, {
      doc: targetX.doc,
      device: targetX.device,
    });
    expect(targetXBack.p.list.approved(devicePk(memberM.device))).toBe(false);
    await targetXBack.p.start();
    await net.settle();

    expect(targetXBack.p.state().join).toEqual({ step: 'removed' });
  });
});

describe('without the host', () => {
  it('two approved browsers sync with the CLI gone, and the CLI catches up when it is back', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const a = await guest(net, h.root);
    const b = await guest(net, h.root, 'Tan', 'engineering');
    await net.settle();
    h.p.approve(devicePk(a.device));
    h.p.approve(devicePk(b.device));
    await net.settle();
    await h.p.stop();
    await net.settle();
    a.doc.getText('t').insert(0, 'offline work');
    await net.settle();
    expect(text(b.doc)).toBe('offline work');
    const back = node(net, { name: 'Raizal', side: 'engineering', kind: 'cli' }, h.root, { doc: h.doc, device: h.device });
    await back.p.start();
    await net.settle();
    expect(text(h.doc)).toBe('offline work');
  });

  it('a peer behind a blocked link is synced through another; the board names the peer it goes through', async () => {
    const net = new FakeNetwork();
    const h = await host(net);
    const tan = await guest(net, h.root, 'Tan', 'engineering', { id: 'tan' });
    await net.settle();
    h.p.approve(devicePk(tan.device));
    await net.settle();
    // Dewi's links to Raizal are blocked: she reaches the board through Tan.
    net.blockWhere((a, b) => a.startsWith('dewi#') && b.startsWith('Raizal#'));
    const dewi = await guest(net, h.root, 'Dewi', 'product', { id: 'dewi' });
    await net.settle();
    expect(tan.p.state().requests.map((r) => r.name)).toEqual(['Dewi']);
    tan.p.approve(devicePk(dewi.device));
    await net.settle();
    expect(dewi.p.state().join).toEqual({ step: 'in' });
    h.doc.getText('t').insert(0, 'from Raizal');
    await net.settle();
    expect(text(dewi.doc)).toBe('from Raizal');
    const seen = h.p.state().online.find((o) => o.name === 'Dewi');
    expect(seen?.via).toBe('Tan');
  });
});

describe('the reconnect check', () => {
  it('a peer seen only through others makes the board rejoin; if that does not help, it says the network blocks it', async () => {
    const net = new FakeNetwork();
    net.blockWhere((a, b) => a.startsWith('dewi#') && b.startsWith('Raizal#'));
    const h = await host(net);
    const tan = await guest(net, h.root, 'Tan', 'engineering', { id: 'tan' });
    await net.settle();
    h.p.approve(devicePk(tan.device));
    await net.settle();
    const dewi = await guest(net, h.root, 'Dewi', 'product', { id: 'dewi' });
    await net.settle();
    tan.p.approve(devicePk(dewi.device));
    await net.settle();
    // Rebuild the host with a short check time.
    h.p.destroy();
    const fast = node(net, { name: 'Raizal', side: 'engineering', kind: 'cli' }, h.root, { doc: h.doc, device: h.device, rejoinAfterMs: 40 });
    const spy = vi.spyOn(fast.p, 'rejoin');
    await fast.p.start();
    await waitFor(() => spy.mock.calls.length >= 1);
    await waitFor(() => fast.p.state().blocked.includes('Dewi'), 2_000);
    expect(fast.p.state().online.find((o) => o.name === 'Dewi')?.via).toBe('Tan');
  });
});

async function waitFor(ok: () => boolean, ms = 1_000) {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 10));
  }
}

describe('the hello', () => {
  it('a proof made on another link does not pass', () => {
    const d = newDeviceKey();
    const nonce = newNonce();
    const sig = helloProof(d, nonce, 'sha-256 aa|sha-256 bb');
    expect(checkHelloProof(devicePk(d), nonce, 'sha-256 aa|sha-256 bb', sig)).toBe(true);
    expect(checkHelloProof(devicePk(d), nonce, 'sha-256 aa|sha-256 cc', sig)).toBe(false);
    expect(checkHelloProof(devicePk(d), newNonce(), 'sha-256 aa|sha-256 bb', sig)).toBe(false);
  });
});
