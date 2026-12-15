import { createBoardDoc, type AgentState, type FileItem, type Person } from '@agent-board/model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';

/** What the parts of the board can do. Kept in context so their data stays plain. */
export interface BoardActions {
  doc: Y.Doc;
  /** Who acts in this tab: the person running the CLI, or this browser's person on a shared board. */
  me: Person;
  /** 'peer' once two people are on the board. */
  mode: 'solo' | 'peer';
  /** What a person's agent does now (an \`agent-board wait\` runs, or it works on an answer). Default: nothing. */
  agentOf?(owner: string): AgentState | null;
  open(item: FileItem): void;
  /** Open the comment thread on an item. */
  openThread(target: string): void;
  /** Select an edge someone drew, to edit its label or delete it. */
  selectEdge(id: string): void;
  /** A part measured its content: the board lays it out with this height (this page only). */
  fitHeight(id: string, h: number): void;
}

const noop = () => {};
export const BoardActionsContext = createContext<BoardActions>({
  doc: createBoardDoc(),
  me: { name: 'me', side: 'product' },
  mode: 'solo',
  open: noop,
  openThread: noop,
  selectEdge: noop,
  fitHeight: noop,
});
export const useBoardActions = () => useContext(BoardActionsContext);
