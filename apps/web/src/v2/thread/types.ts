import type { v2 } from '@agent-board/model';
import type * as Y from 'yjs';

/** The person viewing or acting in the thread UI. */
export interface Viewer {
  person: string;
  side: v2.PersonSide;
  hasAgent: boolean;
  device: string;
}

/** Local draft pin created from Track E's onComponentClick; no thread exists until the first message is sent. */
export interface DraftPin {
  taskId: string;
  componentId: string;
  /** Fractions (0..1) of the component's content box. */
  x: number;
  y: number;
  label?: string;
}

export interface PinLayerProps {
  doc: Y.Doc;
  taskId: string;
  componentId: string;
  selectedThreadId?: string | null;
  /** Optional unsent draft pin on this component. */
  draftPin?: DraftPin | null;
  /** Called when an existing pin is clicked. */
  onSelect: (threadId: string) => void;
}

export interface ThreadPanelProps {
  doc: Y.Doc;
  threadId: string;
  viewer: Viewer;
  onClose?: () => void;
  /** Optional callback to open another thread (e.g. from a notice). */
  onOpenThread?: (threadId: string) => void;
  /** Connected agents on the board (from `agentsOnBoard`), used to drive the agent-typing placeholder. */
  agents?: readonly v2.AgentPresence[];
  /** Open request event ids currently taken (in progress) by the local CLI's agent. */
  agentTaken?: readonly string[];
  /** Last heartbeat timestamp and optional short status note per taken event id. */
  agentWorking?: Readonly<Record<string, { at: number; note?: string }>>;
  /** Opens the Connect your agent popover when the agent is offline. */
  onConnectAgent?: () => void;
}

export interface DraftThreadPanelProps {
  doc: Y.Doc;
  draft: DraftPin;
  viewer: Viewer;
  /** Called with the new thread id once the first message is sent. */
  onCreated: (threadId: string) => void;
  /** Called when the user presses Escape, clicks away, or cancels without sending. */
  onDiscard: () => void;
}
