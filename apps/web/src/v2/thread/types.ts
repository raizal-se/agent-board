import type { v2 } from '@agent-board/model';
import type * as Y from 'yjs';

/** The person viewing or acting in the thread UI. */
export interface Viewer {
  person: string;
  side: v2.PersonSide;
  hasAgent: boolean;
  device: string;
}

export interface PinLayerProps {
  doc: Y.Doc;
  taskId: string;
  componentId: string;
  viewer: Viewer;
  selectedThreadId?: string | null;
  /** Called when a pin is clicked or a new pin is created on the surface. */
  onSelect: (threadId: string) => void;
  /** Optional label generator for a newly clicked spot. */
  anchorLabel?: (spot: { x: number; y: number }) => string;
  /** When false, clicking the background surface does not create a new pin. Defaults to true. */
  allowCreate?: boolean;
}

export interface ThreadPanelProps {
  doc: Y.Doc;
  threadId: string;
  viewer: Viewer;
  onClose?: () => void;
  /** Optional callback to open another thread (e.g. from a notice). */
  onOpenThread?: (threadId: string) => void;
}
