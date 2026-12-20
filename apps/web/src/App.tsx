import { addHumanEdge, addSticky, deleteHumanEdge, setEdgeLabel, type AgentState, type FileItem, type Person } from '@agent-board/model';
import type { ConnectionStatus } from '@agent-board/sync';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { FullView } from './blocks/FullView';
import { HiddenList } from './blocks/HiddenList';
import { TextDialog } from './blocks/TextDialog';
import { ThreadPanel } from './blocks/ThreadPanel';
import { BoardActionsContext, type BoardActions } from './board/actions';
import type { BoardConnection } from './board/connection';
import { nameOf, stickySize, views } from './board/derive';
import { Heights } from './board/heights';
import { noteSpot, placeBoard } from './board/place';
import { useBoardState } from './board/useBoard';
import { useSchema } from './v2/state';
import { EpicApp } from './v2/EpicApp';
import { useNarrow } from './canvas/bars';
import { BoardCanvas, type CursorOf, type Selection, type Viewport } from './canvas/BoardCanvas';
import { ViewsContext } from './canvas/embeds';
import { cursorOf } from './peer/session';
import { SharedBar } from './peer/SharedBar';
import { useSession } from './peer/useSession';
import { agentsOnBoard } from './peer/words';

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'connecting…',
  online: 'live',
  offline: 'CLI not reachable, retrying…',
  'other-board': 'the CLI serves another board now, reloading…',
};

/** A browser peer has no CLI: offline means it works on its own copy. */
const PEER_STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'connecting…',
  online: 'live',
  offline: 'on your own copy',
  'other-board': 'another board',
};

const SIDE_COLOR = { product: '#c2410c', engineering: '#1d4ed8', qa: '#0f766e', sales: '#7e22ce' } as const;

function useStatus(conn: BoardConnection): ConnectionStatus {
  return useSyncExternalStore(conn.onStatus, conn.status);
}

type Ask =
  | { kind: 'link'; from: string; to: string }
  | { kind: 'label'; edge: string; initial: string };

const NONE: Selection = { items: [], link: null };

/** The board: a v2 epic when `meta.schema` is 2, else a v1 board. */
export function App({ conn }: { conn: BoardConnection }) {
  return useSchema(conn.doc) === 2 ? <EpicApp conn={conn} /> : <BoardApp conn={conn} />;
}

/** A v1 board. */
function BoardApp({ conn }: { conn: BoardConnection }) {
  const { doc } = conn;
  const state = useBoardState(doc);
  const v = useMemo(() => views(state), [state]);
  const status = useStatus(conn);
  const heights = useMemo(() => new Heights(), []);
  const heightsVersion = useSyncExternalStore(heights.subscribe, heights.version);
  const placed = useMemo(() => placeBoard(v, state.layout, (id) => heights.get(id)), [v, state.layout, heights, heightsVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const [openId, setOpenId] = useState<string | null>(null);
  const [threadOn, setThreadOn] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sel, setSel] = useState<Selection>(NONE);
  const [viewport, setViewport] = useState<Viewport | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const session = conn.session;
  const view = useSession(session);
  const shared = !!view.peer;

  const me: Person = useMemo(() => {
    // On a shared board each page has its own person: the CLI's or the browser's.
    if (view.me) return view.me;
    const owner = state.owner || 'me';
    return { name: owner, side: state.devices.get(owner)?.side ?? 'product' };
  }, [view.me?.name, view.me?.side, state.owner, state.devices]); // eslint-disable-line react-hooks/exhaustive-deps

  const cursors = useMemo<CursorOf[] | undefined>(() => {
    if (!view.peer) return undefined;
    return view.peer.online.flatMap((o) => {
      const c = cursorOf(o.cursor);
      return c ? [{ id: o.id, name: o.name, ...c, color: SIDE_COLOR[o.side] ?? '#555' }] : [];
    });
  }, [view.peer]);
  // Only a shared board shows pointers to other people.
  const onPointer = useMemo(() => (session && shared ? (p: { x: number; y: number }) => session.setCursor(p) : undefined), [session, shared]);

  // The agents that listen or work now: a key, so the cards re-render only when one changes.
  const agentKey = agentsOnBoard(view)
    .map((a) => `${a.name}\t${a.state}`)
    .join('\n');
  const agentOf = useMemo(() => {
    const m = new Map(agentKey ? agentKey.split('\n').map((l) => l.split('\t') as [string, AgentState]) : []);
    return (owner: string) => m.get(owner) ?? null;
  }, [agentKey]);

  const mode = v.mode;

  const actions = useMemo<BoardActions>(
    () => ({
      doc,
      me,
      mode,
      agentOf,
      open: (item: FileItem) => setOpenId(item.id),
      openThread: (target) => setThreadOn(target),
      selectEdge: (id) => viewport?.select([id]),
      fitHeight: (id, h) => heights.set(id, h),
    }),
    [doc, me, mode, viewport, agentOf, heights],
  );

  /** A new note in the middle of the view, on the free canvas (a frame lays out its own inside). */
  const addNoteInView = useCallback(() => {
    // The notes on the free canvas: a new note does not cover one of them.
    const notes = state.stickies.filter((s) => !s.frame || !placed.some((p) => p.view.frame.id === s.frame)).map((s) => {
      const l = state.layout.get(s.id);
      return { x: l?.x ?? 0, y: l?.y ?? 0, ...stickySize(l) };
    });
    const id = addSticky(doc, { by: me, ...noteSpot(placed, viewport?.center() ?? { x: 0, y: 0 }, notes) });
    viewport?.select([id]);
  }, [doc, me, placed, viewport, state]);

  const clearSelection = useCallback(() => viewport?.select([]), [viewport]);

  const byId = useMemo(() => {
    const m = new Map<string, Parameters<typeof nameOf>[0]>();
    for (const i of [...state.items, ...state.stickies]) m.set(i.id, i);
    return m;
  }, [state]);

  const openItem = openId ? state.items.find((i) => i.id === openId) : undefined;
  /** A name for anything that can be picked or commented on. */
  const nameFor = (id: string): string => {
    const i = byId.get(id);
    return i ? nameOf(i) : id;
  };
  const selectedEdge = sel.link && v.edges.some((e) => e.id === sel.link) ? state.humanEdges.find((e) => e.id === sel.link) : undefined;
  const close = useCallback(() => setOpenId(null), []);
  const closeThread = useCallback(() => setThreadOn(null), []);
  const closeAsk = () => setAsk(null);

  // What the selection bar offers.
  const known = sel.items.filter((id) => byId.has(id));
  const oneId = known.length === 1 ? known[0] : undefined;
  const one = oneId ? byId.get(oneId) : undefined;
  const canLink = known.length === 2;
  const onePin = oneId ? (v.blocks.get(oneId) ?? v.stickies.get(oneId))?.pin : undefined;

  // The selection bar: at the top on a wide screen, at the bottom on a narrow one (see bars.ts).
  const narrow = useNarrow();
  const selectionBar = (known.length > 0 || selectedEdge) && (
    <div className="selection-bar" data-testid="selection-bar">
      {selectedEdge ? (
        <>
          <span className="selection-count">Link by {selectedEdge.author}</span>
          <button type="button" className="btn" onClick={() => setAsk({ kind: 'label', edge: selectedEdge.id, initial: selectedEdge.label })}>
            Edit label
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              deleteHumanEdge(doc, selectedEdge.id);
              clearSelection();
            }}
          >
            Delete link
          </button>
        </>
      ) : (
        <>
          <span className="selection-count">{oneId ? nameFor(oneId) : `${known.length} selected`}</span>
          {one?.kind === 'file' && (
            <button type="button" className="btn" onClick={() => setOpenId(one.id)}>
              Open
            </button>
          )}
          {oneId && (
            <button type="button" className="btn" onClick={() => setThreadOn(oneId)}>
              Comments{onePin?.count ? ` (${onePin.count})` : ''}
            </button>
          )}
          {canLink && (
            <button type="button" className="btn" onClick={() => setAsk({ kind: 'link', from: known[0]!, to: known[1]! })}>
              Link
            </button>
          )}
        </>
      )}
      <button type="button" className="btn" onClick={clearSelection}>
        Clear
      </button>
    </div>
  );

  const dialog = (() => {
    if (!ask) return null;
    switch (ask.kind) {
      case 'link':
        return (
          <TextDialog
            title="Link"
            label={`From ${nameFor(ask.from)} to ${nameFor(ask.to)}. Label (optional)`}
            submit="Link"
            onCancel={closeAsk}
            onSubmit={(label) => {
              addHumanEdge(doc, { from: ask.from, to: ask.to, label, by: me });
              setAsk(null);
              clearSelection();
            }}
          />
        );
      case 'label':
        return (
          <TextDialog
            title="Link label"
            label="Label"
            initial={ask.initial}
            submit="Save"
            onCancel={closeAsk}
            onSubmit={(label) => {
              setEdgeLabel(doc, ask.edge, label);
              setAsk(null);
            }}
          />
        );
    }
  })();

  return (
    <BoardActionsContext.Provider value={actions}>
      <ViewsContext.Provider value={v}>
        <div className="board-root">
          <BoardCanvas doc={doc} heights={heights} onSelection={setSel} onViewport={setViewport} cursors={cursors} onPointer={onPointer} />
          <div className="board-overlay board-overlay-top">
            <div className="board-header">
              <strong>{state.name || 'agent-board'}</strong>
              <span className={`status status-${status}`} data-testid="status" data-status={status}>
                {(view.mode === 'peer' ? PEER_STATUS_TEXT : STATUS_TEXT)[status]}
              </span>
              <button type="button" className="btn" onClick={addNoteInView} title="Add a note in the middle of the view">
                + note
              </button>
              <button type="button" className="btn" onClick={() => viewport?.fitAll()} title="Show the whole board">
                Fit all
              </button>
              {session && <SharedBar view={view} session={session} />}
            </div>
            {!narrow && selectionBar}
          </div>
          <div className="board-overlay board-overlay-bottom">
            <HiddenList items={v.hidden} onOpen={actions.open} />
            {status === 'online' && state.items.length === 0 && state.stickies.length === 0 && (
              <div className="empty">
                {view.mode === 'peer' ? 'No files yet. Add a note, or connect your agent.' : 'No files yet. Add .md or .html files to the watched folder, or add a note.'}
              </div>
            )}
            {narrow && selectionBar}
          </div>
          {toast && (
            <div className="toast-float banner banner-ok" role="status" data-testid="toast">
              {toast}
            </div>
          )}
        </div>
        {openItem && <FullView item={openItem} onClose={close} />}
        {threadOn && (
          <ThreadPanel
            target={threadOn}
            name={nameFor(threadOn)}
            comments={state.comments.filter((c) => c.target === threadOn).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))}
            thread={state.threads.get(threadOn)}
            onClose={closeThread}
          />
        )}
        {dialog}
      </ViewsContext.Provider>
    </BoardActionsContext.Provider>
  );
}
