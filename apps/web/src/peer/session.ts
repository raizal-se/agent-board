import type { AgentState, Person, PersonSide } from '@agent-board/model';
import type { PeerState } from '@agent-board/sync/peer';

/**
 * The page's view of a shared board. Two sources give the same view: the CLI that serves the
 * page (hub mode, on the `ctl` channel), or the browser's own peer (peer mode).
 */
export interface AgentWorkingInfo {
  /** Timestamp (ms) when the request was taken or last refreshed by `working`. */
  at: number;
  /** Optional short plain-text status note (max 80 chars). */
  note?: string;
}

export interface SessionView {
  mode: 'hub' | 'peer';
  /** Who acts on this page. Null until the CLI said it. */
  me: Person | null;
  boardName: string;
  /** Hub mode: the local folder path watched by the CLI that serves this page. */
  folder?: string | null;
  /** Hub mode: the CLI command (`node <abs bin/agent-board.mjs>`) that runs `watch` on this laptop. */
  cli?: string | null;
  /** Is the board shared (an invite exists)? */
  shared: boolean;
  /** The invite link. Only an approved device gets it. */
  link: string | null;
  /** Where the web app is served (for an invite made from the page). */
  appUrl: string | null;
  /** The peer of this page or of the CLI. Null on a board that is not shared. */
  peer: PeerState | null;
  /** What the agent of the CLI that serves this page does (hub mode). Other people's agents are in `peer.online`. */
  agent: AgentState | null;
  /** Hub mode (v2): open request event ids currently taken (in progress) by this CLI's agent. */
  agentTaken?: string[];
  /** Hub mode (v2): last heartbeat timestamp and optional short status note per taken event id. */
  agentWorking?: Record<string, AgentWorkingInfo>;
  /** Hub mode: the last personal invite the CLI made for a page, by request id. */
  ticketLink?: { rid: string; link: string } | { rid: string; error: string } | null;
}

/** What a member asks for in "Invite a person". */
export interface TicketRequest {
  name: string;
  side: PersonSide;
  uses?: number;
  /** For example '7d'. Default 7 days. */
  expires?: string;
}

export interface Session {
  view(): SessionView;
  onChange(h: () => void): () => void;
  approve(pk: string): void;
  deny(pk: string): void;
  revoke(pk: string): void;
  /** Remove a person from the board: revokes all their devices, cancels their open invites, and releases their v2 claims. */
  removePerson(name: string): void;
  /** Make a personal invite: resolves to the link for that one person. */
  makeTicket(t: TicketRequest): Promise<string>;
  /** Cancel a personal invite before it is used. */
  cancelTicket(tid: string): void;
  /**
   * Share a board that is not shared yet, as `agent-board invite <folder>` does: the CLI that
   * serves this page makes the room and its link. Hub mode only; a browser peer is shared already.
   */
  share(): void;
  /** Where this person's pointer is on the canvas (scene coordinates), or null. */
  setCursor(c: { x: number; y: number } | null): void;
}

export const EMPTY_VIEW: SessionView = { mode: 'hub', me: null, boardName: '', folder: null, cli: null, shared: false, link: null, appUrl: null, peer: null, agent: null, agentTaken: [], agentWorking: {} };

/** A cursor as other pages send it. */
export function cursorOf(v: unknown): { x: number; y: number } | null {
  if (!v || typeof v !== 'object') return null;
  const { x, y } = v as { x?: unknown; y?: unknown };
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}
