import type * as Y from 'yjs';
import type { AgreeMode } from './agreement';
import { ownerSideOf } from './area';
import { briefsMap } from './brief';
import { flowFrames, sessionSummary, sliceView } from './flow-view';
import { edgesMap, isFileEdge } from './edges';
import { boardIdOf, boardMap } from './index';
import { framesMap, isFileItem, itemsMap } from './items';
import { activeMembers, boardModeOf, peopleOf } from './people';
import { entryText, isComment, isSticky, isThread, type CommentItem } from './native';
import type { AnswerEntry, Question } from './questions';
import { frameSlices, sliceOf } from './slices';

/**
 * The board as JSON for agents (design 3.1 and 8). It holds meaning only: no `x`, `y` or size.
 * Agents read it; they never write it, and they cannot make sticky notes or comments.
 */
export const EXPORT_FORMAT = 'agent-board/1';

const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString());

const entryJson = (e: AnswerEntry) => ({
  id: e.id,
  kind: e.kind,
  text: e.text,
  by: e.by,
  side: e.side,
  at: iso(e.at),
  suggested_by: e.suggested ? { owner: e.suggested.owner, item: e.suggested.item, path: e.suggested.path } : null,
});

const questionJson = (q: Question) => ({
  id: q.id,
  frame: q.frame,
  slice: q.sliceNow,
  asked_in_slice: q.slice,
  to: q.to,
  ask: q.ask,
  from:
    q.from.kind === 'agent'
      ? { kind: 'agent' as const, owner: q.from.owner, side: q.from.side, item: q.from.item, path: q.from.path }
      : { kind: 'person' as const, name: q.from.name, side: q.from.side },
  state: q.state,
  answer: q.answer ? entryJson(q.answer) : null,
  follow_up: q.followUp ? entryJson(q.followUp) : null,
  history: q.history.map(entryJson),
  suggestions: q.suggestions.map((x) => ({ text: x.text, owner: x.owner, item: x.item, path: x.path })),
  asked_at: iso(q.at),
  /** The person who answers it before the next session, while it is open. */
  homework: q.homework ? { name: q.homework.name, by: q.homework.by, at: iso(q.homework.at) } : null,
});

export function exportBoard(doc: Y.Doc, opts: { mode?: AgreeMode; online?: readonly string[] } = {}) {
  const mode = opts.mode ?? boardModeOf(doc);
  const online = new Set(opts.online ?? []);
  const meta = boardMap<string>(doc, 'meta');
  const all = [...itemsMap(doc).values()].filter(Boolean);
  const slicesByFrame = new Map<string, ReturnType<typeof frameSlices>>();
  const slicesIn = (frame: string) => {
    if (!slicesByFrame.has(frame)) slicesByFrame.set(frame, frameSlices(doc, frame, { all: true }));
    return slicesByFrame.get(frame)!;
  };

  const files = all.filter(isFileItem).sort((a, b) => a.path.localeCompare(b.path)).map((f) => ({
      id: f.id,
      kind: 'file' as const,
      type: f.type,
      path: f.path,
      frame: f.frame,
      /** The live slice the file is in (after merges), or null: Unsorted. */
      slice: sliceOf(f, slicesIn(f.frame)),
      /** The slice id the file names, as written. */
      slice_named: f.flow?.slice ?? null,
      /** The half it is in: the side of the file owner. */
      side: ownerSideOf(doc, f.owner),
      /** `brief` or `slices` for a proposal card (`brief.md`, `slices.md`), else null. */
      proposal: f.flow?.brief ? ('brief' as const) : f.flow?.slices ? ('slices' as const) : null,
      flow_problems: f.flow?.problems ?? [],
      author: `${f.owner}'s agent`,
      author_kind: 'agent' as const,
      owner: f.owner,
      owner_device: f.device ?? null,
      gone: f.gone,
      updated_at: iso(f.updatedAt),
      content: f.text,
  }));

  const stickies = all.filter(isSticky).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)).map((s) => ({
    id: s.id,
    kind: 'sticky' as const,
    path: null,
    frame: s.frame,
    slice: null,
    slice_named: null,
    side: null,
    proposal: null,
    flow_problems: [],
    author: s.author,
    author_kind: 'human' as const,
    owner: null,
    created_at: iso(s.createdAt),
    updated_at: iso(s.updatedAt),
    content: s.text,
  }));

  const threads = new Map<string, CommentItem[]>();
  for (const c of all.filter(isComment)) threads.set(c.target, [...(threads.get(c.target) ?? []), c]);
  const comments = [...threads.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([target, list]) => {
    const t = all.find((i) => isThread(i) && i.target === target);
    const resolved = isThread(t) && t.resolved;
    return {
      target,
      resolved,
      resolved_by: resolved && isThread(t) ? (t.by ?? null) : null,
      comments: list
        .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
        .map((c) => ({ id: c.id, author: c.author, verdict: c.verdict ?? null, text: c.text, entry: entryText(c), at: iso(c.at) })),
    };
  });

  const edges = [...edgesMap(doc).values()].filter(Boolean).sort((a, b) => a.id.localeCompare(b.id)).map((e) =>
    isFileEdge(e)
      ? { id: e.id, source: 'file' as const, from: e.from, to: e.to, to_path: e.toPath, label: e.label, author: null }
      : { id: e.id, source: 'human' as const, from: e.from, to: e.to, to_path: null, label: e.label, author: e.author },
  );

  // --- the planning flow (design 16) ---
  const frameIds = flowFrames(doc);
  const views = frameIds.map((frame) => sliceView(doc, frame, { mode }));
  const brief = Object.fromEntries(
    [...briefsMap(doc).values()]
      .filter(Boolean)
      .sort((a, b) => a.frame.localeCompare(b.frame))
      .map((b) => [
        b.frame,
        {
          title: b.title,
          problem: b.problem,
          goal: b.goal,
          limits: b.limits,
          ready: b.ready ? { by: b.ready.by, at: iso(b.ready.at) } : null,
          by: b.by,
          updated_at: iso(b.updatedAt),
          source_item: b.source?.item ?? null,
          /** What customers say and ask for: sales or product wrote it. */
          customer_voice: b.voice ? { text: b.voice.text, by: b.voice.by, at: iso(b.voice.at) } : null,
        },
      ]),
  );
  const halfJson = (list: readonly { id: string; path: string }[]) => list.map((f) => ({ id: f.id, path: f.path }));
  const slices = views.flatMap((v) =>
    v.slices.map((s) => ({
      id: s.slice.id,
      frame: v.frame,
      title: s.slice.title,
      goal: s.slice.goal,
      order: s.slice.order,
      status: s.status,
      product: halfJson(s.product),
      engineering: halfJson(s.engineering),
      questions: s.questions.map((q) => q.id),
      open_questions: s.open,
      queued: s.queued,
      version: s.version,
      accepts: s.accepts.map((x) => ({ name: x.name, side: x.side, at: iso(x.at) })),
      cannot_agree: s.cannotAgree,
      agreement: s.agreement
        ? {
            version: s.agreement.version,
            current: s.agreement.version === s.version,
            at: iso(s.agreement.at),
            accepts: s.agreement.accepts.map((x) => ({ name: x.name, side: x.side, at: iso(x.at) })),
            files: s.agreement.files.map((f) => ({ id: f.item, path: f.path, side: f.side, type: f.type, hash: f.hash, content: f.text })),
          }
        : null,
    })),
  );
  const unsorted = Object.fromEntries(
    views.map((v) => [v.frame, { product: halfJson(v.unsorted.product), engineering: halfJson(v.unsorted.engineering), questions: v.unsorted.questions.map((q) => q.id) }]),
  );
  const questions = views.flatMap((v) => v.questions.map(questionJson));
  /** The agreed slices, in slice order (16.6). */
  const milestone = views.flatMap((v) => v.milestone.map((s) => ({ frame: v.frame, slice: s.slice.id, title: s.slice.title, agreed_at: iso(s.agreement?.at) })));
  const session = Object.fromEntries(
    frameIds.map((frame) => {
      const x = sessionSummary(doc, frame, { mode });
      return [
        frame,
        {
          phase: x.phase,
          brief_ready: x.briefReady,
          slices: x.slices,
          drafting: x.drafting,
          ready_to_agree: x.readyToAgree,
          agreed: x.agreed,
          changed_after_agreement: x.changedAfterAgreement,
          open_questions: x.openQuestions,
          open_for: x.openFor,
          open_from_sales: x.openFromSales,
          homework: x.homework,
          unsorted_files: x.unsortedFiles,
          all_agreed: x.allAgreed,
          text: x.text,
        },
      ];
    }),
  );
  /** The fun vote per frame: every round, oldest first, with its date, votes and average. */
  const fun = Object.fromEntries(
    views.map((v) => [
      v.frame,
      {
        current_round: v.fun.current.n,
        rounds: v.fun.rounds.map((r) => ({
          round: r.n,
          started_at: iso(r.at ?? undefined),
          started_by: r.by,
          votes: r.votes.map((x) => ({ name: x.name, side: x.side, score: x.score, at: iso(x.at) })),
          count: r.count,
          average: r.average,
          boring: r.boring,
        })),
      },
    ]),
  );
  const notes: string[] = [];
  if (peopleOf(doc).some((p) => p.side === 'sales')) {
    notes.push('Sales is the customer voice. Sales asks questions and writes brief.customer_voice. Sales gives no ✓, answers no question and has no half.');
  }
  if (files.some((f) => f.proposal !== null && !f.gone)) {
    notes.push('brief.md and slices.md are proposals. A person imports them; they are in no slice.');
  }

  return {
    format: EXPORT_FORMAT,
    read_only: 'Agents read this file. Never edit it: the board rewrites it after each change.',
    agreement_mode: mode,
    board: { id: boardIdOf(doc) ?? null, name: meta.get('name') ?? null },
    people: peopleOf(doc).map((p) => ({
      name: p.name,
      side: p.side,
      online: online.has(p.name),
      devices: activeMembers(doc)
        .filter((m) => m.name === p.name)
        .map((m) => ({ device: m.pk, kind: m.kind })),
    })),
    frames: [...framesMap(doc).values()].filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)).map((f) => ({ id: f.id, name: f.name })),
    items: [...files, ...stickies],
    edges,
    comments,
    brief,
    slices,
    unsorted,
    questions,
    milestone,
    session,
    fun,
    notes,
  };
}

export type BoardExport = ReturnType<typeof exportBoard>;
