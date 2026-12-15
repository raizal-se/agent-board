import { agentStateText, type AgentState, type PersonSide } from '@agent-board/model';
import type { JoinStep, PeerState } from '@agent-board/sync/peer';
import type { AgentWorkingInfo, SessionView } from './session';

/** Everything a person reads about the shared board: plain words, no ports, relays or keys. */

export function listNames(names: readonly string[], or = false): string {
  const n = [...new Set(names)];
  if (n.length <= 1) return n[0] ?? '';
  return `${n.slice(0, -1).join(', ')} ${or ? 'or' : 'and'} ${n.at(-1)}`;
}

/** What the join screen says while this device asks to join. */
export function joinText(step: JoinStep): string {
  switch (step.step) {
    case 'looking':
      return 'Looking for the people on this board…';
    case 'waiting':
      return `Waiting for ${listNames(step.by, true)} to let you in`;
    case 'denied':
      return `${step.by} did not let you in.`;
    case 'approved':
      return `${step.by} let you in. Getting the board…`;
    case 'in':
      return "You're in";
    case 'rejected':
      return 'This link does not lead to the board it names. Ask the person who sent it for a new link.';
    case 'removed':
      return 'You were removed from this board';
  }
}

/** The other people on the board (not this person), by name. */
export function otherPeople(s: PeerState): string[] {
  return [...new Set(s.members.map((m) => m.name))].filter((n) => n !== s.me.name);
}

/** "Raizal is offline, you're still working on your own copy" when nobody else is online. */
export function offlineText(s: PeerState): string | null {
  if (!s.member || s.online.length > 0) return null;
  const others = otherPeople(s);
  if (others.length === 0) return null;
  const who = others.length > 2 ? 'Everyone else is' : `${listNames(others)} ${others.length === 1 ? 'is' : 'are'}`;
  return `${who} offline, you're still working on your own copy`;
}

/** One line per person we reach only through someone else, even after a new try. */
export function blockedText(name: string): string {
  return `Your network blocks a direct link to ${name}; ask them to try another Wi-Fi or a phone hotspot`;
}

/** "Dewi (product) wants to join". */
export function requestText(r: { name: string; side: string }): string {
  return `${r.name} (${r.side}) wants to join`;
}

/** "Budi joined with an invite from Raizal", for the members. */
export function ticketJoinText(c: { name: string; invitedBy?: string }): string {
  return `${c.name} joined with an invite from ${c.invitedBy ?? 'someone'}`;
}

/** What the guest of a personal invite reads when it gets in. */
export function inText(invitedBy: string | null): string {
  return invitedBy ? `You're in. ${invitedBy} invited you.` : "You're in";
}

/** "1 use left · ends in 7 days" under an open personal invite. */
export function ticketNote(t: { usesLeft: number; exp: number }, now = Date.now()): string {
  const hours = Math.max(0, (t.exp - now) / 3_600_000);
  const ends = hours >= 24 ? `${Math.ceil(hours / 24)} ${Math.ceil(hours / 24) === 1 ? 'day' : 'days'}` : `${Math.max(1, Math.ceil(hours))} h`;
  return `${t.usesLeft} ${t.usesLeft === 1 ? 'use' : 'uses'} left · ends in ${ends}`;
}

/** The line under a name in the online list. */
export function onlineNote(o: { via: string | null; kind: string; agent?: AgentState | null }): string {
  const what = o.kind === 'cli' ? `with an agent${o.agent ? ` · ${agentStateText(o.agent)}` : ''}` : 'in a browser';
  return o.via ? `${what} · synced through ${o.via}` : what;
}

export interface AgentOnBoard {
  name: string;
  side: PersonSide;
  state: AgentState;
}

/**
 * The agents that listen or work now, one per person: the agent of the CLI that serves this page,
 * and the agents of the people online (their CLI peers).
 */
export function agentsOnBoard(view: Pick<SessionView, 'me' | 'agent' | 'peer'>): AgentOnBoard[] {
  const out = new Map<string, AgentOnBoard>();
  if (view.agent && view.me) out.set(view.me.name, { name: view.me.name, side: view.me.side, state: view.agent });
  for (const o of view.peer?.online ?? []) {
    if (!o.agent || out.get(o.name)?.state === 'working') continue;
    out.set(o.name, { name: o.name, side: o.side, state: o.agent });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** "Raizal's agent listening". */
export function agentBadgeText(a: Pick<AgentOnBoard, 'name' | 'state'>): string {
  return `${a.name}'s ${agentStateText(a.state)}`;
}

/** What one person's agent has taken from its v2 queue, with the working heartbeat per request. */
export interface AgentWork {
  taken: ReadonlySet<string>;
  working: Readonly<Record<string, AgentWorkingInfo>>;
}

/**
 * Taken requests and working notes per person: the CLI that serves this page (hub snapshot), and
 * the CLI peers of the people online (presence). A browser that joined sees others' agents here too.
 */
export function agentWorkByName(view: Pick<SessionView, 'me' | 'peer' | 'agentTaken' | 'agentWorking'>): Map<string, AgentWork> {
  const out = new Map<string, { taken: Set<string>; working: Record<string, AgentWorkingInfo> }>();
  const add = (name: string, taken: readonly string[] | undefined, working: Readonly<Record<string, AgentWorkingInfo>> | undefined) => {
    if (!taken?.length) return;
    let w = out.get(name);
    if (!w) out.set(name, (w = { taken: new Set(), working: {} }));
    for (const id of taken) {
      w.taken.add(id);
      const info = working?.[id];
      if (info && (!w.working[id] || w.working[id]!.at < info.at)) w.working[id] = info;
    }
  };
  if (view.me) add(view.me.name, view.agentTaken, view.agentWorking);
  for (const o of view.peer?.online ?? []) add(o.name, o.agentTaken, o.agentWorking);
  return out;
}

/** Every agent's taken ids and working notes in one set (request ids are unique across the board). */
export function allAgentWork(view: Pick<SessionView, 'me' | 'peer' | 'agentTaken' | 'agentWorking'>): {
  taken: string[];
  working: Record<string, AgentWorkingInfo>;
} {
  const taken: string[] = [];
  const working: Record<string, AgentWorkingInfo> = {};
  for (const w of agentWorkByName(view).values()) {
    taken.push(...w.taken);
    Object.assign(working, w.working);
  }
  return { taken, working };
}
