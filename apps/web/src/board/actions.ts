import { createBoardDoc, type AgentState, type FileItem, type FunScore, type Person, type Side } from '@agent-board/model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';

/** What the parts of the board can do. Kept in context so their data stays plain. */
export interface BoardActions {
  doc: Y.Doc;
  /** Who acts in this tab: the person running the CLI, or this browser's person on a shared board. */
  me: Person;
  /** 'peer' once two people are on the board: each side then agrees and answers for itself. */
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
  /** Write or edit the brief of a frame. */
  editBrief(frame: string): void;
  /** "Mark ready", and its undo. */
  setBriefReady(frame: string, ready: boolean): void;
  /** "Use this" on a `brief.md` proposal. */
  useBrief(frame: string): void;
  /** "Use this" on a `slices.md` proposal. */
  useSlices(frame: string): void;
  dismissSlices(frame: string): void;
  addSlice(frame: string): void;
  /** Rename a slice and change its goal. */
  editSlice(frame: string, slice: string): void;
  /** One place left (-1) or right (+1). */
  moveSlice(frame: string, slice: string, by: -1 | 1): void;
  mergeSlice(frame: string, slice: string): void;
  /** Asks first: its cards move to Unsorted. */
  deleteSlice(frame: string, slice: string): void;
  /** A ✓ for one side. */
  agree(frame: string, slice: string, side: Side): void;
  /** The agreed snapshot against now. */
  compare(frame: string, slice: string): void;
  ask(frame: string, slice: string): void;
  answer(question: string, text: string): void;
  acceptSuggestion(question: string, item: string): void;
  followUp(question: string): void;
  copyTickets(frame: string): void;
  /** Write or edit the customer voice of the brief (sales and product). */
  editVoice(frame: string): void;
  /** "Was that fun?": this person's score in the current round of the frame. */
  voteFun(frame: string, score: FunScore): void;
  /** Start a new round of the fun vote. */
  newFunRound(frame: string): void;
  /** Put a name on an open question, change it, or remove it. */
  homework(question: string): void;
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
  editBrief: noop,
  setBriefReady: noop,
  useBrief: noop,
  useSlices: noop,
  dismissSlices: noop,
  addSlice: noop,
  editSlice: noop,
  moveSlice: noop,
  mergeSlice: noop,
  deleteSlice: noop,
  agree: noop,
  compare: noop,
  ask: noop,
  answer: noop,
  acceptSuggestion: noop,
  followUp: noop,
  copyTickets: noop,
  editVoice: noop,
  voteFun: noop,
  newFunRound: noop,
  homework: noop,
});
export const useBoardActions = () => useContext(BoardActionsContext);
