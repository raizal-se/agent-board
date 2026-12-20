import { describe, expect, it } from 'vitest';
import { devicePk, newDeviceKey } from './device';
import { GatedTransport } from './gate';
import { FakeNetwork } from './testing/fake-network';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The late gate: B's link to A is up before B listens on the hello channel, so A's one hello is
 * dropped (Trystero drops a message for an action the receiver has not made yet).
 */
async function lateGate(helloRetryMs: number) {
  const net = new FakeNetwork();
  const a = newDeviceKey();
  const b = newDeviceKey();
  const gateA = new GatedTransport(net.join('a'), { device: a, admit: () => false, helloRetryMs });
  const innerB = net.join('b');
  await net.settle(); // the link is up, A said hello into the void
  const gateB = new GatedTransport(innerB, { device: b, admit: () => false, helloRetryMs });
  await net.settle();
  return { net, a, b, gateA, gateB };
}

describe('gate hello', () => {
  it('without a resend, a hello lost before the other side listens leaves both links unproven', async () => {
    const { net, gateA, gateB } = await lateGate(60_000);
    await wait(50);
    await net.settle();
    expect(gateA.provenPeers()).toEqual([]);
    expect(gateB.provenPeers()).toEqual([]);
    await gateA.leave();
    await gateB.leave();
  });

  it('resends the hello until the link is proven on both sides', async () => {
    const { net, a, b, gateA, gateB } = await lateGate(10);
    for (let i = 0; i < 50 && (gateA.provenPeers().length === 0 || gateB.provenPeers().length === 0); i++) {
      await wait(10);
      await net.settle();
    }
    expect(gateA.provenPeers()).toEqual([{ id: 'b', pk: devicePk(b) }]);
    expect(gateB.provenPeers()).toEqual([{ id: 'a', pk: devicePk(a) }]);
    // Once proven, nothing is sent again.
    const sent = net.delivered;
    await wait(50);
    await net.settle();
    expect(net.delivered).toBe(sent);
    await gateA.leave();
    await gateB.leave();
  });

  it('stops resending after leave', async () => {
    const net = new FakeNetwork();
    const gate = new GatedTransport(net.join('a'), { device: newDeviceKey(), admit: () => false, helloRetryMs: 5 });
    net.join('b'); // no gate: never answers
    await net.settle();
    await gate.leave();
    const sent = net.delivered;
    await wait(40);
    expect(net.delivered).toBe(sent);
  });

  it('answers at most one resend request per link every 2 s, whatever the other side sends', async () => {
    const net = new FakeNetwork();
    let clock = 1_000;
    const gate = new GatedTransport(net.join('a'), { device: newDeviceKey(), admit: () => false, helloRetryMs: 60_000, now: () => clock });
    const raw = net.join('m'); // a peer without a gate that floods resend requests
    const hi = raw.channel('hi');
    let proofs = 0;
    hi.onMessage((data) => {
      if ((JSON.parse(new TextDecoder().decode(data)) as { t: string }).t === 'p') proofs++;
    });
    await net.settle();
    const pk = devicePk(newDeviceKey());
    const ask = (re: boolean) => hi.send(new TextEncoder().encode(JSON.stringify({ t: 'h', pk, nonce: 'a'.repeat(32), re })), 'a');
    ask(false);
    await net.settle();
    expect(proofs).toBe(1);
    // 50 requests at once: only the first is answered.
    for (let i = 0; i < 50; i++) ask(true);
    await net.settle();
    expect(proofs).toBe(2);
    clock += 1_999;
    ask(true);
    await net.settle();
    expect(proofs).toBe(2);
    clock += 1;
    for (let i = 0; i < 50; i++) ask(true);
    await net.settle();
    expect(proofs).toBe(3);
    await gate.leave();
  });
});
