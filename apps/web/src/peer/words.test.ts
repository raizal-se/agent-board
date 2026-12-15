import type { PeerState } from '@agent-board/sync/peer';
import { describe, expect, it } from 'vitest';
import { agentBadgeText, agentsOnBoard, blockedText, inText, joinText, listNames, offlineText, onlineNote, requestText, ticketJoinText, ticketNote } from './words';

const member = (name: string, side: 'product' | 'engineering' = 'product') => ({ pk: name, name, side, kind: 'browser' as const, by: null, at: 0, sig: '', fingerprint: 'ab12' });

function state(p: Partial<PeerState>): PeerState {
  return {
    me: { name: 'Dewi', side: 'product', kind: 'browser', pk: 'Dewi', fingerprint: 'ab12' },
    member: true,
    join: { step: 'in' },
    online: [],
    members: [member('Dewi'), member('Raizal', 'engineering')],
    requests: [],
    closed: [],
    blocked: [],
    linked: false,
    tickets: [],
    invitedBy: null,
    ...p,
  };
}

describe('plain words', () => {
  it('names one, two or more people', () => {
    expect(listNames(['Raizal'])).toBe('Raizal');
    expect(listNames(['Raizal', 'Tan'], true)).toBe('Raizal or Tan');
    expect(listNames(['A', 'B', 'C'])).toBe('A, B and C');
  });

  it('says who the guest waits for, and what happened', () => {
    expect(joinText({ step: 'waiting', by: ['Raizal'] })).toBe('Waiting for Raizal to let you in');
    expect(joinText({ step: 'in' })).toBe("You're in");
    expect(joinText({ step: 'denied', by: 'Raizal' })).toBe('Raizal did not let you in.');
    expect(joinText({ step: 'removed' })).toBe('You were removed from this board');
  });

  it('says the others are offline only when nobody is online', () => {
    expect(offlineText(state({}))).toBe("Raizal is offline, you're still working on your own copy");
    expect(offlineText(state({ online: [{ id: 'x', pk: 'Raizal', name: 'Raizal', side: 'engineering', kind: 'cli', via: null, cursor: null, agent: null }] }))).toBeNull();
    expect(offlineText(state({ members: [member('Dewi')] }))).toBeNull();
    expect(offlineText(state({ member: false }))).toBeNull();
    expect(offlineText(state({ members: [member('Dewi'), member('Raizal'), member('Tan')] }))).toBe("Raizal and Tan are offline, you're still working on your own copy");
  });

  it('has no ports, relays or keys in what a person reads', () => {
    const lines = [blockedText('Dewi'), requestText({ name: 'Dewi', side: 'product' }), onlineNote({ via: 'Tan', kind: 'browser' })];
    expect(lines).toEqual([
      'Your network blocks a direct link to Dewi; ask them to try another Wi-Fi or a phone hotspot',
      'Dewi (product) wants to join',
      'in a browser · synced through Tan',
    ]);
    for (const l of lines) expect(l).not.toMatch(/port|relay|key|nostr|webrtc/i);
  });

  it("shows each person's agent that listens or works: the CLI's own, and the agents online", () => {
    const cli = (name: string, agent: 'listening' | 'working' | null, side: 'product' | 'engineering' = 'engineering') => ({ id: name, pk: name, name, side, kind: 'cli' as const, via: null, cursor: null, agent });
    const peer = state({ online: [cli('Raizal', 'listening'), cli('Tan', null), cli('Arif', 'working')] });
    expect(agentsOnBoard({ me: { name: 'Dewi', side: 'product' }, agent: 'listening', peer })).toEqual([
      { name: 'Arif', side: 'engineering', state: 'working' },
      { name: 'Dewi', side: 'product', state: 'listening' },
      { name: 'Raizal', side: 'engineering', state: 'listening' },
    ]);
    // A board that is not shared: only the CLI's own agent.
    expect(agentsOnBoard({ me: { name: 'Dewi', side: 'product' }, agent: 'working', peer: null })).toEqual([{ name: 'Dewi', side: 'product', state: 'working' }]);
    expect(agentsOnBoard({ me: { name: 'Dewi', side: 'product' }, agent: null, peer: null })).toEqual([]);
    // Two devices of one person: working wins over listening.
    expect(agentsOnBoard({ me: null, agent: null, peer: state({ online: [cli('Raizal', 'working'), { ...cli('Raizal', 'listening'), id: 'r2' }] }) })).toEqual([
      { name: 'Raizal', side: 'engineering', state: 'working' },
    ]);
    expect(agentBadgeText({ name: 'Raizal', state: 'listening' })).toBe("Raizal's agent listening");
    expect(onlineNote({ via: null, kind: 'cli', agent: 'working' })).toBe('with an agent · agent working');
  });
});

describe('personal invites', () => {
  it('says who invited whom', () => {
    expect(ticketJoinText({ name: 'Budi', invitedBy: 'Raizal' })).toBe('Budi joined with an invite from Raizal');
    expect(inText('Raizal')).toBe("You're in. Raizal invited you.");
    expect(inText(null)).toBe("You're in");
  });

  it('says the uses left and when it ends', () => {
    const now = 0;
    expect(ticketNote({ usesLeft: 1, exp: 7 * 86_400_000 }, now)).toBe('1 use left · ends in 7 days');
    expect(ticketNote({ usesLeft: 2, exp: 3 * 3_600_000 }, now)).toBe('2 uses left · ends in 3 h');
  });
});
