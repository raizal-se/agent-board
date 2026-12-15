import {
  addHumanEdge,
  addSlice,
  addSticky,
  acceptSuggestion,
  agreeSlice,
  answerQuestion,
  askQuestion,
  deleteHumanEdge,
  deleteSlice,
  dismissSliceProposal,
  followUpQuestion,
  halfOf,
  homeworkCandidates,
  questionById,
  setCustomerVoice,
  setHomework,
  mergeSlices,
  renameSlice,
  reorderSlices,
  setBrief,
  setBriefReady,
  setEdgeLabel,
  setSliceGoal,
  useBriefProposal,
  useSliceProposal,
  type AgentState,
  type FileItem,
  type Person,
  type Side,
} from '@agent-board/model';
import type { ConnectionStatus } from '@agent-board/sync';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { CompareView } from './blocks/CompareView';
import { AskDialog, ChooseDialog, ConfirmDialog, FieldsDialog, type Choice } from './blocks/Dialogs';
import { FullView } from './blocks/FullView';
import { HiddenList } from './blocks/HiddenList';
import { TextDialog } from './blocks/TextDialog';
import { ThreadPanel } from './blocks/ThreadPanel';
import { BoardActionsContext, type BoardActions } from './board/actions';
import type { BoardConnection } from './board/connection';
import { deleteSliceText, nameOf, stickySize, views } from './board/derive';
import { moveTo } from './board/flowLayout';
import { Heights } from './board/heights';
import { noteSpot, placeBoard } from './board/place';
import { useBoardState } from './board/useBoard';
import { useEpic, useSchema } from './v2/state';
import { useNarrow } from './canvas/bars';
import { BoardCanvas, type CursorOf, type Selection, type Viewport } from './canvas/BoardCanvas';
import { ViewsContext } from './canvas/embeds';
import { PhoneStrip } from './PhoneStrip';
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

const SIDE_COLOR = { product: '#c2410c', engineering: '#1d4ed8', sales: '#7e22ce' } as const;

function useStatus(conn: BoardConnection): ConnectionStatus {
  return useSyncExternalStore(conn.onStatus, conn.status);
}

type Ask =
  | { kind: 'link'; from: string; to: string }
  | { kind: 'label'; edge: string; initial: string }
  | { kind: 'brief'; frame: string }
  /** Add a slice (no `slice`), or edit one. */
  | { kind: 'slice'; frame: string; slice?: string }
  | { kind: 'merge'; frame: string; slice: string }
  | { kind: 'delete-slice'; frame: string; slice: string }
  | { kind: 'ask'; frame: string; slice: string }
  | { kind: 'follow-up'; question: string }
  | { kind: 'voice'; frame: string }
  | { kind: 'homework'; question: string };

const NONE: Selection = { items: [], link: null };

/** Copies text; falls back to a hidden text area where the clipboard API is not allowed. */
async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

/** The board: a v2 epic when `meta.schema` is 2, else a v1 board. */
export function App({ conn }: { conn: BoardConnection }) {
  return useSchema(conn.doc) === 2 ? <EpicApp conn={conn} /> : <BoardApp conn={conn} />;
}

/** The v2 epic: its title and tasks. The epic board (track D) takes this place. */
function EpicApp({ conn }: { conn: BoardConnection }) {
  const s = useEpic(conn.doc);
  const status = useStatus(conn);
  const view = useSession(conn.session);
  return (
    <main className="epic-root" data-testid="epic">
      <header className="board-header">
        <strong>{s.epic?.title || 'agent-board'}</strong>
        <span className={`status status-${status}`} data-testid="status" data-status={status}>
          {(view.mode === 'peer' ? PEER_STATUS_TEXT : STATUS_TEXT)[status]}
        </span>
      </header>
      <ol className="epic-tasks">
        {s.tasks.map((t) => (
          <li key={t.id} value={t.number}>
            {t.title}
          </li>
        ))}
      </ol>
    </main>
  );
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
  const [compareOn, setCompareOn] = useState<{ frame: string; slice: string } | null>(null);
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
  // The latest data for the actions, without a new context value on each doc change.
  const latest = useMemo(() => ({ v }), []); // eslint-disable-line react-hooks/exhaustive-deps
  latest.v = v;

  const actions = useMemo<BoardActions>(() => {
    const flowOf = (frame: string) => latest.v.frames.find((f) => f.frame.id === frame);
    return {
      doc,
      me,
      mode,
      agentOf,
      open: (item: FileItem) => setOpenId(item.id),
      openThread: (target) => setThreadOn(target),
      selectEdge: (id) => viewport?.select([id]),
      fitHeight: (id, h) => heights.set(id, h),
      editBrief: (frame) => setAsk({ kind: 'brief', frame }),
      setBriefReady: (frame, ready) => void setBriefReady(doc, frame, ready, { by: me }),
      useBrief: (frame) => void useBriefProposal(doc, frame, { by: me }),
      useSlices: (frame) => void useSliceProposal(doc, frame, { by: me }),
      dismissSlices: (frame) => void dismissSliceProposal(doc, frame, { by: me }),
      addSlice: (frame) => setAsk({ kind: 'slice', frame }),
      editSlice: (frame, slice) => setAsk({ kind: 'slice', frame, slice }),
      moveSlice: (frame, slice, by) => {
        const ids = flowOf(frame)?.flow.slices.map((s) => s.slice.id) ?? [];
        const i = ids.indexOf(slice);
        if (i < 0) return;
        reorderSlices(doc, frame, moveTo(ids, slice, i + by), { by: me });
      },
      mergeSlice: (frame, slice) => setAsk({ kind: 'merge', frame, slice }),
      deleteSlice: (frame, slice) => setAsk({ kind: 'delete-slice', frame, slice }),
      // A solo board has one person: either button agrees, for that side. On a peer board each
      // person agrees for their own side. Sales gives no ✓ (the model says no).
      agree: (frame, slice, side: Side) => void agreeSlice(doc, frame, slice, { by: { name: me.name, side: mode === 'solo' && me.side !== 'sales' ? side : me.side } }),
      compare: (frame, slice) => setCompareOn({ frame, slice }),
      ask: (frame, slice) => setAsk({ kind: 'ask', frame, slice }),
      answer: (question, text) => void answerQuestion(doc, question, { by: me, text, mode }),
      acceptSuggestion: (question, item) => void acceptSuggestion(doc, question, { by: me, item, mode }),
      followUp: (question) => setAsk({ kind: 'follow-up', question }),
      copyTickets: (frame) => {
        const text = flowOf(frame)?.tickets ?? '';
        (window as unknown as { __copied?: string }).__copied = text;
        void copyText(text).then(() => setToast('Tickets copied'));
      },
      editVoice: (frame) => setAsk({ kind: 'voice', frame }),
      homework: (question) => setAsk({ kind: 'homework', question }),
    };
  }, [doc, me, mode, viewport, agentOf, heights, latest]);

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

  const myHalf = halfOf(me.side);
  // "You have N homework questions": the open questions with this person's name on, on all frames.
  const myHomework = v.frames.reduce((n, f) => n + (f.summary.homework.find((h) => h.name === me.name)?.count ?? 0), 0);

  const openItem = openId ? state.items.find((i) => i.id === openId) : undefined;
  const sliceFacts = (frame: string, slice: string) => v.frames.find((f) => f.frame.id === frame)?.flow.slices.find((s) => s.slice.id === slice);
  const compareFacts = compareOn ? sliceFacts(compareOn.frame, compareOn.slice) : undefined;
  /** A name for anything that can be picked or commented on. */
  const nameFor = (id: string): string => {
    const i = byId.get(id);
    return i ? nameOf(i) : id;
  };
  const selectedEdge = sel.link && v.edges.some((e) => e.id === sel.link) ? state.humanEdges.find((e) => e.id === sel.link) : undefined;
  const close = useCallback(() => setOpenId(null), []);
  const closeThread = useCallback(() => setThreadOn(null), []);
  const closeCompare = useCallback(() => setCompareOn(null), []);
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
      case 'brief': {
        const b = v.frames.find((f) => f.frame.id === ask.frame)?.flow.brief;
        return (
          <FieldsDialog
            title="Brief"
            testId="brief-dialog"
            submit="Save"
            fields={[
              { name: 'problem', label: 'Problem *', multiline: true, required: true },
              { name: 'goal', label: 'Goal *', multiline: true, required: true },
              { name: 'limits', label: 'Limits', multiline: true },
              { name: 'title', label: 'Title' },
            ]}
            initial={{ problem: b?.problem ?? '', goal: b?.goal ?? '', limits: b?.limits ?? '', title: b?.title ?? '' }}
            onCancel={closeAsk}
            onSubmit={(f) => {
              setBrief(doc, ask.frame, { problem: f.problem!.trim(), goal: f.goal!.trim(), limits: (f.limits ?? '').trim(), title: (f.title ?? '').trim() }, { by: me });
              setAsk(null);
            }}
          />
        );
      }
      case 'slice': {
        const s = ask.slice ? sliceFacts(ask.frame, ask.slice)?.slice : undefined;
        return (
          <FieldsDialog
            title={s ? `Slice ${s.title}` : 'New slice'}
            testId="slice-dialog"
            submit={s ? 'Save' : 'Add'}
            fields={[
              { name: 'title', label: 'Title *', required: true },
              { name: 'goal', label: 'Goal', multiline: true },
            ]}
            initial={{ title: s?.title ?? '', goal: s?.goal ?? '' }}
            onCancel={closeAsk}
            onSubmit={(f) => {
              const title = f.title!.trim();
              const goal = (f.goal ?? '').trim();
              if (s) {
                doc.transact(() => {
                  if (title !== s.title) renameSlice(doc, ask.frame, s.id, title, { by: me });
                  if (goal !== s.goal) setSliceGoal(doc, ask.frame, s.id, goal, { by: me });
                });
              } else {
                addSlice(doc, ask.frame, { title, goal, by: me });
              }
              setAsk(null);
            }}
          />
        );
      }
      case 'merge': {
        const fv = v.frames.find((f) => f.frame.id === ask.frame);
        const from = sliceFacts(ask.frame, ask.slice);
        if (!fv || !from) return null;
        const choices: Choice[] = fv.flow.slices.filter((s) => s.slice.id !== ask.slice).map((s) => ({ id: s.slice.id, label: s.slice.title, note: s.slice.goal || undefined }));
        return (
          <ChooseDialog
            title={`Merge slice '${from.slice.title}' into`}
            label="Its cards and questions move to this slice"
            choices={choices}
            empty="No other slice to merge into."
            onCancel={closeAsk}
            onPick={(into) => {
              mergeSlices(doc, ask.frame, ask.slice, into, { by: me });
              setAsk(null);
            }}
          />
        );
      }
      case 'delete-slice': {
        const s = sliceFacts(ask.frame, ask.slice);
        if (!s) return null;
        return (
          <ConfirmDialog
            title="Delete slice"
            text={deleteSliceText(s.slice.title, s.product.length + s.engineering.length)}
            confirm="Delete"
            onCancel={closeAsk}
            onConfirm={() => {
              deleteSlice(doc, ask.frame, ask.slice, { by: me });
              setAsk(null);
            }}
          />
        );
      }
      case 'ask': {
        const s = sliceFacts(ask.frame, ask.slice);
        return (
          <AskDialog
            title={`Ask a question in '${s?.slice.title ?? ask.slice}'`}
            initialTo={me.side === 'product' ? 'engineering' : 'product'}
            onCancel={closeAsk}
            onSubmit={(q) => {
              askQuestion(doc, { frame: ask.frame, slice: ask.slice, to: q.to, ask: q.ask, by: me });
              setAsk(null);
            }}
          />
        );
      }
      case 'voice': {
        const b = v.frames.find((f) => f.frame.id === ask.frame)?.flow.brief;
        return (
          <TextDialog
            title="Customer voice"
            label="What the customer says (empty to remove)"
            initial={b?.voice?.text ?? ''}
            submit="Save"
            multiline
            testId="voice-dialog"
            onCancel={closeAsk}
            onSubmit={(text) => {
              if (setCustomerVoice(doc, ask.frame, text, { by: me, mode })) setAsk(null);
            }}
          />
        );
      }
      case 'homework': {
        const q = questionById(doc, ask.question);
        if (!q) return null;
        const set = q.homework?.name;
        const choices: Choice[] = [
          ...homeworkCandidates(doc, q)
            .filter((p) => p.name !== set)
            .map((p) => ({ id: p.name, label: p.name, note: p.name === me.name ? 'you' : undefined })),
          ...(set ? [{ id: '', label: `Remove ${set}`, note: 'No name on it' }] : []),
        ];
        return (
          <ChooseDialog
            title="Homework"
            label={`Who finds the answer? A person on the ${q.to} side.`}
            choices={choices}
            empty={`No other person on the ${q.to} side is on the board.`}
            onCancel={closeAsk}
            onPick={(name) => {
              setHomework(doc, q.id, name || null, { by: me });
              setAsk(null);
            }}
          />
        );
      }
      case 'follow-up':
        return (
          <TextDialog
            title="Follow-up"
            label="What is still not clear"
            submit="Send"
            multiline
            required
            onCancel={closeAsk}
            onSubmit={(text) => {
              if (followUpQuestion(doc, ask.question, { by: me, text, mode })) setAsk(null);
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
              {myHomework > 0 && (
                <span className="my-homework" data-testid="my-homework" data-count={myHomework}>
                  You have {myHomework} homework {myHomework === 1 ? 'question' : 'questions'}
                </span>
              )}
            </div>
            {narrow && placed.length > 0 && <PhoneStrip frames={placed} viewport={viewport} />}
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
        {compareOn && compareFacts && (
          <CompareView facts={compareFacts} onAgain={compareFacts.cannotAgree || !myHalf ? null : () => actions.agree(compareOn.frame, compareOn.slice, myHalf)} onClose={closeCompare} />
        )}
        {dialog}
      </ViewsContext.Provider>
    </BoardActionsContext.Provider>
  );
}
