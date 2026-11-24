import {
  boardMap,
  boardModeOf,
  canvasMap,
  edgesMap,
  framesMap,
  isComment,
  isFileEdge,
  isFileItem,
  isHumanEdge,
  isSticky,
  isThread,
  itemsMap,
  layoutMap,
  sessionSummary,
  sliceTickets,
  sliceView,
  ticketsMarkdown,
  type CommentItem,
  type Device,
  type FileEdge,
  type FileItem,
  type Frame,
  type HumanEdge,
  type StickyItem,
  type ThreadItem,
} from '@agent-board/model';
import { useMemo, useSyncExternalStore } from 'react';
import type * as Y from 'yjs';
import type { BoardState, FlowData } from './derive';

/** A version number that changes on each doc update, for useSyncExternalStore. */
function useDocVersion(doc: Y.Doc): number {
  const store = useMemo(() => {
    let version = 0;
    return {
      subscribe(cb: () => void) {
        const on = () => {
          version++;
          cb();
        };
        doc.on('update', on);
        return () => doc.off('update', on);
      },
      get: () => version,
    };
  }, [doc]);
  return useSyncExternalStore(store.subscribe, store.get);
}

/** The whole board as plain values. Unchanged Yjs entries keep their object identity between versions. */
export function readBoard(doc: Y.Doc): Required<BoardState> {
  const items: FileItem[] = [];
  const stickies: StickyItem[] = [];
  const comments: CommentItem[] = [];
  const threads = new Map<string, ThreadItem>();
  for (const i of itemsMap(doc).values()) {
    if (isFileItem(i)) items.push(i);
    else if (isSticky(i)) stickies.push(i);
    else if (isComment(i)) comments.push(i);
    else if (isThread(i)) threads.set(i.target, i);
  }
  const edges: FileEdge[] = [];
  const humanEdges: HumanEdge[] = [];
  for (const e of edgesMap(doc).values()) {
    if (isFileEdge(e)) edges.push(e);
    else if (isHumanEdge(e)) humanEdges.push(e);
  }
  const meta = boardMap<string>(doc, 'meta');
  const frames = [...framesMap(doc).values()].filter((f): f is Frame => !!f && typeof f.id === 'string');
  const mode = boardModeOf(doc);
  const flows = new Map<string, FlowData>();
  for (const f of frames) {
    flows.set(f.id, {
      flow: sliceView(doc, f.id, { mode }),
      summary: sessionSummary(doc, f.id, { mode }),
      tickets: ticketsMarkdown(sliceTickets(doc, f.id, { mode })),
    });
  }
  return {
    frames,
    items,
    edges,
    layout: new Map(layoutMap(doc).entries()),
    name: meta.get('name') ?? '',
    owner: meta.get('owner') ?? '',
    stickies,
    comments,
    threads,
    humanEdges,
    devices: new Map(boardMap<Device>(doc, 'devices').entries()),
    canvas: new Map(canvasMap(doc).entries()),
    flows,
    mode,
  };
}

export function useBoardState(doc: Y.Doc): Required<BoardState> {
  const version = useDocVersion(doc);
  return useMemo(() => {
    void version;
    return readBoard(doc);
  }, [doc, version]);
}
