import type * as Y from 'yjs';
import type { AgreeMode } from './agreement';
import { briefOf, briefProposal, type Brief, type BriefProposalView } from './brief';
import type { Side } from './index';
import { funOf, type FunView } from './fun';
import { homeworkCounts } from './homework';
import { framesMap } from './items';
import { isOpen } from './questions';
import { frameFacts, milestoneOf, type FrameFacts, type SliceFacts, type SnapshotFile } from './slice-agree';
import { frameSlices, sliceProposal, type SliceProposalView } from './slices';

/**
 * What the page draws for one feature frame (design 16.3): the brief, one column per slice in
 * order, and Unsorted last. Plus the session bar and "Copy as tickets". Pure functions of the doc.
 */

export interface FrameFlow extends FrameFacts {
  brief: Brief | null;
  briefProposal: BriefProposalView | null;
  sliceProposal: SliceProposalView | null;
  /** The agreed slices, in slice order. */
  milestone: SliceFacts[];
  /** The fun vote of the frame: the current round and the old ones. */
  fun: FunView;
}

/** Everything of one frame: per slice, its halves, questions, status and ✓; and Unsorted. */
export function sliceView(doc: Y.Doc, frame: string, opts: { mode?: AgreeMode } = {}): FrameFlow {
  const facts = frameFacts(doc, frame, opts);
  return { ...facts, brief: briefOf(doc, frame), briefProposal: briefProposal(doc, frame), sliceProposal: sliceProposal(doc, frame), milestone: milestoneOf(facts), fun: funOf(doc, frame) };
}

// --- the session bar ---

/** The board works out the phase from the slice states. People do not set it. */
export type SessionPhase = 'brief' | 'slices' | 'draft' | 'challenge' | 'agree';

export interface SessionSummary {
  frame: string;
  phase: SessionPhase;
  briefReady: boolean;
  slices: number;
  drafting: number;
  readyToAgree: number;
  agreed: number;
  changedAfterAgreement: number;
  openQuestions: number;
  openFor: Record<Side, number>;
  /** Open questions that sales asked: they count in `openQuestions` too. */
  openFromSales: number;
  /** Homework per person: open questions with their name on, most first. */
  homework: { name: string; count: number }[];
  unsortedFiles: number;
  /** Every slice is agreed. */
  allAgreed: boolean;
  /** "5 slices · 3 open questions (2 for engineering, 1 for product) · 1 agreed" */
  text: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The phase: Brief until a person marks the brief ready; Slices until there is a slice; Challenge
 * while any question is open; Draft while any slice still lacks a half; else Agree.
 */
export function sessionSummary(doc: Y.Doc, frame: string, opts: { mode?: AgreeMode } = {}): SessionSummary {
  const v = sliceView(doc, frame, opts);
  const count = (s: SliceFacts['status']) => v.slices.filter((x) => x.status === s).length;
  const openQs = v.questions.filter(isOpen);
  const openFor = { product: openQs.filter((q) => q.to === 'product').length, engineering: openQs.filter((q) => q.to === 'engineering').length };
  const briefReady = !!v.brief?.ready;
  const phase: SessionPhase = !briefReady
    ? 'brief'
    : v.slices.length === 0
      ? 'slices'
      : openQs.length > 0
        ? 'challenge'
        : v.slices.some((s) => s.product.length === 0 || s.engineering.length === 0)
          ? 'draft'
          : 'agree';
  const agreed = count('agreed');
  const parts = [plural(v.slices.length, 'slice', 'slices')];
  if (openQs.length > 0) {
    const detail = (['engineering', 'product'] as const)
      .filter((s) => openFor[s] > 0)
      .map((s) => `${openFor[s]} for ${s}`)
      .join(', ');
    const sales = openQs.filter((q) => q.from.side === 'sales').length;
    parts.push(`${plural(openQs.length, 'open question', 'open questions')} (${detail}${sales ? `; ${sales} from sales` : ''})`);
  }
  parts.push(`${agreed} agreed`);
  const changed = count('changed after agreement');
  if (changed > 0) parts.push(`${changed} changed after agreement`);
  return {
    frame,
    phase,
    briefReady,
    slices: v.slices.length,
    drafting: count('drafting'),
    readyToAgree: count('ready to agree'),
    agreed,
    changedAfterAgreement: changed,
    openQuestions: openQs.length,
    openFor,
    openFromSales: openQs.filter((q) => q.from.side === 'sales').length,
    homework: homeworkCounts(openQs),
    unsortedFiles: v.unsorted.product.length + v.unsorted.engineering.length,
    allAgreed: v.slices.length > 0 && agreed === v.slices.length,
    text: parts.join(' · '),
  };
}

/** The frames of the board, by name. */
export function flowFrames(doc: Y.Doc): string[] {
  return [...framesMap(doc).values()]
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => f.id);
}

// --- "Copy as tickets" ---

export interface SliceTicket {
  slice: string;
  title: string;
  markdown: string;
}

function half(files: readonly SnapshotFile[]): string {
  if (files.length === 0) return '_Nothing._';
  return files.map((f) => `#### ${f.path}\n\n${f.type === 'html' ? '```html\n' + f.text.trim() + '\n```' : f.text.trim()}`).join('\n\n');
}

/**
 * One markdown ticket per agreed slice, in slice order (16.6): the goal, both halves from the
 * snapshot, and the answered questions.
 */
export function sliceTickets(doc: Y.Doc, frame: string, opts: { mode?: AgreeMode } = {}): SliceTicket[] {
  const order = frameSlices(doc, frame).map((s) => s.id);
  return milestoneOf(frameFacts(doc, frame, opts))
    .sort((a, b) => order.indexOf(a.slice.id) - order.indexOf(b.slice.id))
    .map((s) => {
      const a = s.agreement!;
      const qa = a.questions
        .filter((q) => q.history.at(-1)?.kind === 'answer')
        .map((q) => {
          const thread = q.history.map((e) => (e.kind === 'answer' ? `  - **A** (${e.by}, ${e.side}${e.suggested ? `, suggested by ${e.suggested.owner}'s agent` : ''}): ${e.text}` : `  - **Follow-up** (${e.by}): ${e.text}`));
          const who = q.from.kind === 'agent' ? `${q.from.owner}'s agent` : q.from.name;
          return [`- **Q** (${who} to ${q.to}): ${q.ask}`, ...thread].join('\n');
        });
      const accepts = a.accepts.map((x) => `${x.name} (${x.side})`).join(', ');
      const markdown = [
        `# ${a.title}`,
        '',
        `**Goal:** ${a.goal || '_none_'}`,
        '',
        `Agreed by ${accepts} on ${new Date(a.at).toISOString().slice(0, 10)}.`,
        '',
        '## Product',
        '',
        half(a.files.filter((f) => f.side === 'product')),
        '',
        '## Engineering',
        '',
        half(a.files.filter((f) => f.side === 'engineering')),
        '',
        '## Answered questions',
        '',
        qa.length ? qa.join('\n') : '_None._',
        '',
      ].join('\n');
      return { slice: s.slice.id, title: a.title, markdown };
    });
}

/** All the tickets of a frame as one markdown text, for the clipboard. */
export function ticketsMarkdown(tickets: readonly SliceTicket[]): string {
  return tickets.map((t) => t.markdown.trim()).join('\n\n---\n\n') + (tickets.length ? '\n' : '');
}
