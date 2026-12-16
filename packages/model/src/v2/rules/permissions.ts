import type { EpicState, PersonSide, Side, Thread } from '../types';
import { deprecatedWhy, isDeprecated } from './deprecated';

/**
 * Who can do what on a v2 epic board (docs/v2-brief.md section 8).
 * Every refusal returns plain tooltip copy shown on hover and focus.
 */

export type Action =
  | 'comment'
  | 'pick-up'
  | 'release'
  | 'ask-agent'
  | 'change-thread-type'
  | 'answer-question'
  | 'accept-suggestion'
  | 'suggest-answer'
  | 'write-customer-voice'
  | 'approve'
  | 'confirm-link'
  | 'use-proposal'
  | 'edit-summary'
  | 'resolve'
  | 'reopen'
  | 'undo'
  | 'set-question-for'
  | 'layout-component'
  | 'layout-task'
  | 'remove-person'
  /** Deprecate a task (hide it, keep it) or restore it. */
  | 'deprecate-task'
  /** Attach, rename, or remove a file on the epic brief. */
  | 'attach-brief'
  /** Attach, rename, or remove a file on a task summary. */
  | 'attach-summary';

export interface Actor {
  person: string;
  side: PersonSide;
  hasAgent: boolean;
  /** True when the actor is an agent rather than a person. */
  isAgent?: boolean;
}

export type PermissionContext = EpicState & {
  thread?: Thread;
  /** Approval slot being checked (product or engineering). */
  side?: Side;
  /** True when the thread's claimer is being removed from the board. */
  claimerRemoved?: boolean;
  /** The task the action is on (defaults to the thread's task). A deprecated task is read-only. */
  task?: string;
};

/** Actions still allowed on a deprecated task: restoring it, and board-wide ones. */
const ALLOWED_WHEN_DEPRECATED: ReadonlySet<Action> = new Set<Action>(['deprecate-task', 'remove-person']);

export type PermissionResult = { ok: true } | { ok: false; why: string };

const OK: PermissionResult = { ok: true };
const no = (why: string): PermissionResult => ({ ok: false, why });

/** Whether `actor` may perform `action` in `ctx`, with tooltip copy when refused. */
export function can(action: Action, actor: Actor, ctx: PermissionContext): PermissionResult {
  const taskId = ctx.task ?? ctx.thread?.task;
  if (taskId && !ALLOWED_WHEN_DEPRECATED.has(action) && ctx.tasks && isDeprecated(ctx, taskId)) {
    return no(deprecatedWhy(ctx, taskId));
  }
  if (actor.isAgent) {
    if (
      action === 'comment' ||
      action === 'suggest-answer' ||
      action === 'edit-summary' ||
      action === 'attach-brief' ||
      action === 'attach-summary'
    ) {
      return OK;
    }
    return no('Only people can do this.');
  }

  switch (action) {
    case 'comment':
    case 'suggest-answer':
    case 'layout-component':
    case 'layout-task':
    case 'remove-person':
    case 'attach-brief':
      return OK;

    case 'pick-up': {
      if (actor.side === 'sales') return no('Sales picks up no threads. Reply here instead.');
      if (!actor.hasAgent) return no('You need an agent to pick up a thread.');
      if (ctx.thread?.state === 'resolved') return no('This thread is resolved.');
      if (ctx.thread?.claim && ctx.thread.claim.person !== actor.person) {
        return no(`${ctx.thread.claim.person} has this thread.`);
      }
      return OK;
    }

    case 'release': {
      if (!ctx.thread?.claim) return no('Nobody has this thread.');
      if (ctx.thread.claim.person !== actor.person && !ctx.claimerRemoved) {
        return no(`Only ${ctx.thread.claim.person} can release this thread.`);
      }
      return OK;
    }

    case 'ask-agent': {
      if (actor.side === 'sales') return no('Sales has no agent. Reply here instead.');
      if (!actor.hasAgent) return no('Connect your agent to ask it for changes.');
      if (ctx.thread) {
        if (!ctx.thread.claim) return no('Pick up this thread first to ask your agent.');
        if (ctx.thread.claim.person !== actor.person) {
          const claimer = ctx.thread.claim.person;
          return no(`${claimer} has this thread. Reply here, and ${claimer} asks their agent.`);
        }
      }
      return OK;
    }

    case 'change-thread-type':
      if (actor.side === 'sales') return no('Only product or engineering can mark a question or decision. You joined as sales.');
      return OK;

    case 'answer-question':
      if (actor.side === 'sales') return no('Sales can suggest an answer. Product or engineering marks the answer.');
      return OK;

    case 'accept-suggestion':
      if (actor.side === 'sales') return no('Only product or engineering can accept a suggested answer. You joined as sales.');
      return OK;

    case 'write-customer-voice':
      if (actor.side === 'engineering') return no('Only sales or product can write the customer voice. You joined as engineering.');
      return OK;

    case 'approve':
      if (actor.side === 'sales') return no('Only product or engineering can approve. You joined as sales.');
      if (ctx.side && ctx.side !== actor.side) {
        return no(`Only ${ctx.side} can fill the ${ctx.side} approval slot. You joined as ${actor.side}.`);
      }
      return OK;

    case 'confirm-link':
      if (actor.side === 'sales') return no('Only product or engineering can confirm or reject links. You joined as sales.');
      return OK;

    case 'use-proposal':
      if (actor.side === 'sales') return no('Only product or engineering can use a proposal. You joined as sales.');
      return OK;

    case 'edit-summary':
      if (actor.side === 'sales') return no('Only product or engineering can edit the summary. You joined as sales.');
      return OK;

    case 'attach-summary':
      if (actor.side === 'sales') return no('Only product or engineering can attach files to a task summary. You joined as sales.');
      return OK;

    case 'resolve':
      if (actor.side === 'sales') return no('Only product or engineering can resolve a thread. You joined as sales.');
      if (ctx.thread?.state === 'resolved') return no('This thread is already resolved.');
      return OK;

    case 'reopen':
      if (actor.side === 'sales') return no('Only product or engineering can reopen a thread. You joined as sales.');
      if (ctx.thread && ctx.thread.state !== 'resolved') return no('This thread is still open.');
      return OK;

    case 'undo':
      if (actor.side === 'sales') return no('Only product or engineering can undo a change. You joined as sales.');
      return OK;

    case 'deprecate-task':
      // Whoever may edit the task or the epic (product or engineering) may deprecate or restore it.
      if (actor.side === 'sales') return no('Only product or engineering can deprecate or restore a task. You joined as sales.');
      return OK;

    case 'set-question-for':
      if (actor.side === 'sales') return no('Only product or engineering can choose who answers. You joined as sales.');
      return OK;
  }
}
