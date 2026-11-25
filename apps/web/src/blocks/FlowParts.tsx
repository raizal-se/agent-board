import {
  BORING_TEXT,
  cannotAgreeAsReason,
  cannotAnswerReason,
  halfOf,
  mayEditBrief,
  mayEditVoice,
  mayMarkReady,
  myFunVote,
  NO_VOICE,
  SALES_NO_BRIEF,
  SALES_NO_READY,
  type FunRoundView,
  type FunScore,
  type Question,
  type SessionPhase,
  type Side,
  type SliceFacts,
} from '@agent-board/model';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { useBoardActions } from '../board/actions';
import { statusText, UNSORTED, type ColumnView, type FrameView, type PartData } from '../board/derive';
import { shortTime } from './BlockChrome';

/** An embed that is not drawn has no size: do not measure it. */
const MIN_MEASURED_W = 160;

/**
 * Measures the natural height of a part and gives it to the board, which lays the frame out with
 * it. Excalidraw sizes an embed in scene units (the zoom is a transform), so `offsetHeight` is the
 * height on the board.
 */
function usePartFit(id: string) {
  const { fitHeight } = useBoardActions();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (el.offsetWidth >= MIN_MEASURED_W) fitHeight(id, el.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [id, fitHeight]);
  return ref;
}

/** The frame of every part: it fills its element; the inside keeps its natural height, measured. */
function Part({ id, className, testId, data, children }: { id: string; className: string; testId: string; data?: Record<string, string | number | boolean>; children: ReactNode }) {
  const ref = usePartFit(id);
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(data ?? {})) attrs[`data-${k}`] = String(v);
  return (
    <div className={`part ${className}`} data-testid={testId} {...attrs}>
      <div ref={ref} className="part-inner">
        {children}
      </div>
    </div>
  );
}

const PHASES: [SessionPhase, string][] = [
  ['brief', 'Brief'],
  ['slices', 'Slices'],
  ['draft', 'Draft'],
  ['challenge', 'Challenge'],
  ['agree', 'Agree'],
];

const SIDE_LABEL: Record<Side, string> = { product: 'product', engineering: 'engineering' };
const SCORES: FunScore[] = [1, 2, 3, 4, 5];

const dayOf = (at: number | null) => (at === null ? '' : new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
const roundText = (r: FunRoundView) => (r.count === 0 ? 'no votes yet' : `${r.count} ${r.count === 1 ? 'vote' : 'votes'} · average ${r.average}`);

/**
 * "Was that fun?" (design 16.9): one tap to vote 1 to 5, the count and the average of this round,
 * the line for a boring round, a new round, and the old rounds. It stands out once a slice is
 * agreed or the tickets were copied, until this person votes.
 */
function FunVote({ fv, highlight }: { fv: FrameView; highlight: boolean }) {
  const a = useBoardActions();
  const fun = fv.flow.fun;
  const mine = myFunVote(fun, a.me.name);
  const cur = fun.current;
  const old = fun.rounds.slice(0, -1);
  return (
    <div className={`fun-vote ${highlight && mine === null ? 'is-asking' : ''}`} data-testid="fun-vote" data-round={cur.n} data-count={cur.count} data-average={cur.average ?? ''} data-highlight={highlight && mine === null}>
      <span className="fun-q">Was that fun?</span>
      <span className="fun-scores" role="group" aria-label="Was that fun? 1 to 5">
        {SCORES.map((n) => (
          <button key={n} type="button" className={`fun-score ${mine === n ? 'is-mine' : ''}`} data-testid={`fun-${n}`} aria-pressed={mine === n} title={`${n} of 5`} onClick={() => a.voteFun(fv.frame.id, n)}>
            {n}
          </button>
        ))}
      </span>
      <span className="fun-result" data-testid="fun-result">
        Round {cur.n}: {roundText(cur)}
      </span>
      {cur.boring && (
        <span className="fun-boring" data-testid="fun-boring">
          {BORING_TEXT}
        </span>
      )}
      <button type="button" className="btn flow-btn fun-new" data-testid="fun-new-round" disabled={cur.count === 0} title={cur.count === 0 ? 'Vote first. Then start a new round for the next session.' : 'Start a new round for the next session'} onClick={() => a.newFunRound(fv.frame.id)}>
        New round
      </button>
      {old.length > 0 && (
        <details className="fun-old" data-testid="fun-old">
          <summary>Old rounds ({old.length})</summary>
          <ul>
            {old.map((r) => (
              <li key={r.n} data-testid="fun-old-round" data-round={r.n}>
                Round {r.n} · {dayOf(r.at)} · {roundText(r)}
                {r.boring ? ' · boring' : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** The session bar: the frame's name, the phase, the counts, "+ slice" and "Copy as tickets". */
export function SessionBar({ id, fv }: { id: string; fv: FrameView }) {
  const a = useBoardActions();
  const { summary } = fv;
  const now = PHASES.findIndex(([p]) => p === summary.phase);
  const [copied, setCopied] = useState(false);
  return (
    <Part id={id} className="flow-bar" testId="session-bar" data={{ phase: summary.phase, frame: fv.frame.id }}>
      <div className="bar-row">
        <strong className="bar-name">{fv.frame.name}</strong>
        <ol className="phase-steps" aria-label="Phase">
          {PHASES.map(([p, label], i) => (
            <li key={p} className={`phase-step ${i < now ? 'is-done' : ''} ${i === now ? 'is-now' : ''}`} aria-current={i === now ? 'step' : undefined} data-testid="phase-step">
              {label}
            </li>
          ))}
        </ol>
        <span className="bar-actions">
          <button type="button" className="btn flow-btn" data-testid="add-slice" onClick={() => a.addSlice(fv.frame.id)}>
            + slice
          </button>
          {summary.agreed > 0 && (
            <button type="button" className="btn btn-primary flow-btn" data-testid="copy-tickets" onClick={() => (setCopied(true), a.copyTickets(fv.frame.id))}>
              Copy as tickets
            </button>
          )}
        </span>
      </div>
      <div className="bar-text">
        {!summary.briefReady && (
          <span className="bar-hint" data-testid="bar-hint">
            Write the brief, then mark it ready
          </span>
        )}
        <span data-testid="session-text">{summary.text}</span>
        {summary.homework.length > 0 && (
          <span className="bar-homework" data-testid="bar-homework">
            Homework: {summary.homework.map((h) => `${h.name} ${h.count}`).join(', ')}
          </span>
        )}
      </div>
      <FunVote fv={fv} highlight={summary.agreed > 0 || copied} />
    </Part>
  );
}

/** The brief: problem, goal and limits. People write it here, or use an agent's `brief.md`. */
export function BriefCard({ id, fv }: { id: string; fv: FrameView }) {
  const a = useBoardActions();
  const { brief, briefProposal } = fv.flow;
  const f = fv.frame.id;
  const voice = brief?.voice;
  const mayBrief = mayEditBrief(a.me);
  const mayReady = mayMarkReady(a.me);
  const mayVoice = mayEditVoice(a.me, a.mode);
  return (
    <Part id={id} className="flow-brief" testId="brief" data={{ ready: !!brief?.ready, frame: f }}>
      <div className="part-head">
        <span className="part-label">Brief</span>
        <span className="part-title" data-testid="brief-title">
          {brief?.title || fv.frame.name}
        </span>
        {brief?.ready && (
          <span className="ready-chip" data-testid="brief-ready-by">
            Ready · {brief.ready.by}
          </span>
        )}
      </div>
      {brief ? (
        <dl className="brief-fields">
          {(['problem', 'goal', 'limits'] as const).map((k) => (
            <div key={k} className="brief-field">
              <dt>{k}</dt>
              <dd data-testid={`brief-${k}`}>{brief[k] || <span className="muted">Not written yet.</span>}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="part-empty">No brief yet. Write it here, or ask the product agent for a brief.md.</p>
      )}
      <div className="brief-voice" data-testid="customer-voice" data-empty={!voice}>
        <span className="voice-label">Customer voice</span>
        {voice ? (
          <>
            <span className="voice-text" data-testid="customer-voice-text">
              {voice.text}
            </span>
            <span className="voice-by">· {voice.by}</span>
          </>
        ) : (
          <span className="muted">What the customer says. Sales writes it.</span>
        )}
        <button type="button" className="btn flow-btn" data-testid="edit-voice" disabled={!mayVoice} title={mayVoice ? undefined : NO_VOICE} onClick={() => a.editVoice(f)}>
          {voice ? 'Edit voice' : 'Add the customer voice'}
        </button>
      </div>
      {briefProposal?.differs && (
        <div className="proposal-box" data-testid="brief-proposal">
          <div>
            <strong>{briefProposal.path}</strong> by {briefProposal.owner}'s agent
          </div>
          <div className="proposal-text">{briefProposal.proposal.problem || briefProposal.proposal.goal}</div>
          <button type="button" className="btn btn-primary flow-btn" data-testid="use-brief" disabled={!mayBrief} title={mayBrief ? undefined : SALES_NO_BRIEF} onClick={() => a.useBrief(f)}>
            Use this
          </button>
        </div>
      )}
      <div className="part-actions">
        <button type="button" className="btn flow-btn" data-testid="edit-brief" disabled={!mayBrief} title={mayBrief ? undefined : SALES_NO_BRIEF} onClick={() => a.editBrief(f)}>
          {brief ? 'Edit' : 'Write the brief'}
        </button>
        {brief?.ready ? (
          <button type="button" className="btn flow-btn" data-testid="brief-undo" disabled={!mayReady} title={mayReady ? undefined : SALES_NO_READY} onClick={() => a.setBriefReady(f, false)}>
            Undo ready
          </button>
        ) : (
          <button type="button" className="btn btn-primary flow-btn" data-testid="brief-mark-ready" disabled={!brief || !mayReady} title={mayReady ? undefined : SALES_NO_READY} onClick={() => a.setBriefReady(f, true)}>
            Mark ready
          </button>
        )}
      </div>
    </Part>
  );
}

/** A `slices.md` proposal: the first one to use, or a later one with what it changes. */
export function SliceProposalCard({ id, fv }: { id: string; fv: FrameView }) {
  const a = useBoardActions();
  const p = fv.flow.sliceProposal;
  if (!p) return null;
  const f = fv.frame.id;
  const title = (sid: string) => fv.flow.slices.find((s) => s.slice.id === sid)?.slice.title ?? sid;
  return (
    <Part id={id} className="flow-proposal" testId="slice-proposal" data={{ first: p.first, frame: f }}>
      <div className="part-head">
        <span className="part-label">{p.first ? 'Slices proposal' : 'new proposal: review changes'}</span>
        <span className="part-note">
          {p.path} by {p.owner}'s agent
        </span>
      </div>
      {p.first ? (
        <ol className="proposal-list">
          {p.entries.map((e) => (
            <li key={e.id} data-testid="proposal-entry">
              <strong>{e.title}</strong>
              {e.goal && <span className="muted"> · {e.goal}</span>}
            </li>
          ))}
        </ol>
      ) : (
        <ul className="proposal-list proposal-diff" data-testid="proposal-diff">
          {p.diff.added.map((e) => (
            <li key={`+${e.id}`} className="diff-added" data-testid="diff-added">
              + {e.title}
            </li>
          ))}
          {p.diff.removed.map((s) => (
            <li key={`-${s.id}`} className="diff-removed" data-testid="diff-removed">
              − {s.title}
            </li>
          ))}
          {p.diff.changed.map((c) => (
            <li key={`~${c.id}`} className="diff-changed" data-testid="diff-changed">
              {c.title ? `${c.title.from} → ${c.title.to}` : title(c.id)}
              {c.goal && <span className="muted"> · goal: {c.goal.to || 'none'}</span>}
            </li>
          ))}
          {p.diff.reordered && <li data-testid="diff-reordered">A new order</li>}
        </ul>
      )}
      {p.problems.length > 0 && (
        <ul className="proposal-problems">
          {p.problems.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      <div className="part-actions">
        <button type="button" className="btn btn-primary flow-btn" data-testid="use-slices" onClick={() => a.useSlices(f)}>
          {p.first ? 'Use this' : 'Use'}
        </button>
        <button type="button" className="btn flow-btn" data-testid="dismiss-slices" onClick={() => a.dismissSlices(f)}>
          Dismiss
        </button>
      </div>
    </Part>
  );
}

/** The names on the ✓ of one side. */
const namesOf = (s: SliceFacts, side: Side) =>
  s.accepts
    .filter((x) => x.side === side)
    .map((x) => x.name)
    .join(', ');

function AgreeButtons({ c, s }: { c: ColumnView; s: SliceFacts }) {
  const a = useBoardActions();
  return (
    <div className="agree-row">
      {(['product', 'engineering'] as const).map((side) => {
        const by = namesOf(s, side);
        const why = cannotAgreeAsReason(a.me, side, a.mode);
        const mine = !why;
        return (
          <button
            key={side}
            type="button"
            className={`btn flow-btn agree-btn agree-${side} ${by ? 'is-agreed' : ''}`}
            data-testid={`agree-${side}`}
            aria-pressed={!!by}
            disabled={!!by || !mine}
            title={why ?? undefined}
            onClick={() => a.agree(c.frame, c.id, side)}
          >
            ✓ Agree ({SIDE_LABEL[side]}){by && <span className="agree-by"> · {by}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The head of a column: status chip, title, goal, the tools, and the ✓. */
export function SliceHead({ id, c, count }: { id: string; c: ColumnView; count: number }) {
  const a = useBoardActions();
  const s = c.slice;
  if (!s) {
    return (
      <Part id={id} className="flow-head head-unsorted" testId="slice-head" data={{ slice: UNSORTED, status: 'unsorted' }}>
        <div className="head-row">
          <h3 className="slice-title" data-testid="slice-title">
            Unsorted
          </h3>
        </div>
        <p className="slice-goal">Cards with no slice, or a slice that is gone. Name a slice in the card's front matter to move it.</p>
      </Part>
    );
  }
  const last = c.index >= count - 1;
  const myHalf = halfOf(a.me.side);
  return (
    <Part id={id} className="flow-head" testId="slice-head" data={{ slice: c.id, status: s.status, index: c.index }}>
      <div className="head-row">
        <span className={`status-chip status-${s.status.replace(/ /g, '-')}`} data-testid="slice-status">
          {statusText(s)}
        </span>
        <span className="head-tools">
          <button type="button" className="icon-btn" aria-label="Move left" title="Move left" data-testid="slice-left" disabled={c.index === 0} onClick={() => a.moveSlice(c.frame, c.id, -1)}>
            ‹
          </button>
          <button type="button" className="icon-btn" aria-label="Move right" title="Move right" data-testid="slice-right" disabled={last} onClick={() => a.moveSlice(c.frame, c.id, 1)}>
            ›
          </button>
        </span>
      </div>
      <h3 className="slice-title" data-testid="slice-title">
        <span className="slice-index">{c.index + 1}.</span> {s.slice.title}
      </h3>
      {s.slice.goal && (
        <p className="slice-goal" data-testid="slice-goal">
          {s.slice.goal}
        </p>
      )}
      <div className="part-actions head-actions">
        <button type="button" className="btn flow-btn" data-testid="slice-edit" onClick={() => a.editSlice(c.frame, c.id)}>
          Edit
        </button>
        <button type="button" className="btn flow-btn" data-testid="slice-merge" onClick={() => a.mergeSlice(c.frame, c.id)}>
          Merge
        </button>
        <button type="button" className="btn btn-danger flow-btn" data-testid="slice-delete" onClick={() => a.deleteSlice(c.frame, c.id)}>
          Delete
        </button>
      </div>
      {s.status === 'ready to agree' && <AgreeButtons c={c} s={s} />}
      {s.status === 'changed after agreement' && (
        <div className="changed-box" data-testid="changed-after-agreement">
          <span className="changed-tag">changed after agreement</span>
          <span className="part-actions">
            <button type="button" className="btn flow-btn" data-testid="slice-compare" onClick={() => a.compare(c.frame, c.id)}>
              Compare
            </button>
            {!s.cannotAgree && myHalf && (
              <button type="button" className="btn btn-primary flow-btn" data-testid="agree-again" onClick={() => a.agree(c.frame, c.id, myHalf)}>
                Agree again
              </button>
            )}
          </span>
          {s.cannotAgree && <span className="muted">{s.cannotAgree}</span>}
        </div>
      )}
      {s.status === 'agreed' && s.agreement && (
        <div className="agreed-by" data-testid="agreed-by">
          ✓ Agreed by {s.agreement.accepts.map((x) => `${x.name} (${x.side})`).join(', ')} · {shortTime(s.agreement.at)}
        </div>
      )}
    </Part>
  );
}

function who(q: Question): string {
  return q.from.kind === 'agent' ? `${q.from.owner}'s agent` : q.from.name;
}

function QuestionItem({ q }: { q: Question }) {
  const a = useBoardActions();
  const [draft, setDraft] = useState('');
  const cannotAnswer = cannotAnswerReason(a.me, q.to, a.mode);
  const mayAnswer = !cannotAnswer;
  const mayFollowUp = a.mode === 'solo' || a.me.side === q.from.side;
  const send = () => {
    if (!draft.trim()) return;
    a.answer(q.id, draft.trim());
    setDraft('');
  };
  return (
    <li className={`question q-${q.state}`} data-testid="question" data-question={q.id} data-state={q.state}>
      <div className="q-meta">
        <span className={`side-dot side-${q.from.side}`} /> {who(q)} ({q.from.side}) → {q.to}
      </div>
      {q.state === 'open' && (
        <div className="q-homework">
          {q.homework && (
            <span className="homework-chip" data-testid="homework" data-name={q.homework.name}>
              Homework: {q.homework.name}
            </span>
          )}
          <button type="button" className="btn btn-small" data-testid="homework-set" title="Put one name on this question" onClick={() => a.homework(q.id)}>
            {q.homework ? 'Change' : 'Homework'}
          </button>
        </div>
      )}
      <div className="q-ask" data-testid="question-ask">
        {q.ask}
      </div>
      {q.followUp && (
        <div className="q-entry q-followup">
          Follow-up by {q.followUp.by}: {q.followUp.text}
        </div>
      )}
      {q.state === 'answered' && q.answer && (
        <>
          <div className="q-entry q-answer" data-testid="question-answer">
            <span className="q-entry-by">
              {q.answer.suggested ? `${q.answer.by} accepted ${q.answer.suggested.owner}'s agent` : q.answer.by} ({q.answer.side}):
            </span>{' '}
            {q.answer.text}
          </div>
          {mayFollowUp && (
            <div className="part-actions">
              <button type="button" className="btn flow-btn" data-testid="follow-up" onClick={() => a.followUp(q.id)}>
                Follow-up
              </button>
            </div>
          )}
        </>
      )}
      {q.state === 'open' && (
        <>
          {q.suggestions.map((s) => (
            <div key={s.item} className="q-suggestion" data-testid="suggestion">
              <div className="q-entry-by">
                Suggested by {s.owner}'s agent ({q.to})
              </div>
              <div className="q-suggestion-text">{s.text}</div>
              {mayAnswer && (
                <div className="part-actions">
                  <button type="button" className="btn btn-primary flow-btn" data-testid="accept-suggestion" onClick={() => a.acceptSuggestion(q.id, s.item)}>
                    Accept
                  </button>
                  <button type="button" className="btn flow-btn" data-testid="edit-suggestion" onClick={() => setDraft(s.text)}>
                    Edit
                  </button>
                </div>
              )}
            </div>
          ))}
          {mayAnswer ? (
            <div className="answer-box">
              <textarea
                className="answer-text"
                data-testid="answer-text"
                aria-label="Answer"
                placeholder="Answer"
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
                }}
              />
              <button type="button" className="btn btn-primary flow-btn" data-testid="answer-send" disabled={!draft.trim()} onClick={send}>
                Answer
              </button>
            </div>
          ) : (
            <div className="muted" data-testid="cannot-answer">
              {cannotAnswer}
            </div>
          )}
        </>
      )}
    </li>
  );
}

/** How many questions wait behind the open ones, per agent: "2 more queued". */
function queuedOf(c: ColumnView): { owner: string; count: number }[] {
  if (c.slice) return c.slice.queued;
  const m = new Map<string, number>();
  for (const q of c.questions) if (q.state === 'queued' && q.from.kind === 'agent') m.set(q.from.owner, (m.get(q.from.owner) ?? 0) + 1);
  return [...m].map(([owner, count]) => ({ owner, count }));
}

/** The questions of a column: open ones first, then the answered ones; queued ones as a count. */
export function QuestionsCard({ id, c }: { id: string; c: ColumnView }) {
  const a = useBoardActions();
  const open = c.questions.filter((q) => q.state === 'open');
  const answered = c.questions.filter((q) => q.state === 'answered');
  const queued = queuedOf(c);
  return (
    <Part id={id} className="flow-questions" testId="questions" data={{ slice: c.id, open: open.length }}>
      <div className="part-head">
        <span className="part-label">Questions</span>
        {open.length > 0 && <span className="q-count">{open.length} open</span>}
      </div>
      {open.length + answered.length === 0 && queued.length === 0 && <p className="part-empty">No questions.</p>}
      <ul className="question-list">
        {[...open, ...answered].map((q) => (
          <QuestionItem key={q.id} q={q} />
        ))}
      </ul>
      {queued.map((x) => (
        <div key={x.owner} className="q-queued" data-testid="queued">
          {x.count} more queued · {x.owner}'s agent
        </div>
      ))}
      {c.slice && (
        <div className="part-actions">
          <button type="button" className="btn flow-btn" data-testid="ask-question" onClick={() => a.ask(c.frame, c.id)}>
            Ask a question
          </button>
        </div>
      )}
    </Part>
  );
}

/** The part with this element id. */
export const FlowPart = memo(function FlowPart({ id, part }: { id: string; part: PartData }) {
  switch (part.kind) {
    case 'bar':
      return <SessionBar id={id} fv={part.frame} />;
    case 'brief':
      return <BriefCard id={id} fv={part.frame} />;
    case 'slice-proposal':
      return <SliceProposalCard id={id} fv={part.frame} />;
    case 'slice-head':
      return <SliceHead id={id} c={part.column} count={part.frame.flow.slices.length} />;
    case 'questions':
      return <QuestionsCard id={id} c={part.column} />;
  }
});

