# v3 design collaboration

Three models design the simplified Agent Board together, take turns reviewing each other's work, and record the result in [`../v3-decisions.md`](../v3-decisions.md). A new prototype at `apps/web/prototype/v3/` is then built from that record.

| Model | Reasoning | File tag |
|---|---|---|
| Opus 5.5 | xhigh | `opus` |
| GPT-6.3 Astra | high | `astra` |
| Gemini 4 Neon | high | `neon` |

## Goal (from the product owner)

> The goal of this system is to share understanding and reach mutual understanding between phases, not to make planning more complex.
>
> Make planning with other people easier, with a less complex process to reach mutual understanding, and make planning much cleaner and easier to create, manage, update and monitor.

## Agreed diagnosis (round 0)

All three models found the same root cause independently: **the prototype makes people maintain representations of the plan instead of reaching and keeping agreement.** See `r0-diagnosis-*.md`. The shared findings:

1. Every planning step became a separate place, each with its own approval step.
2. The same facts are copied into 8 views, and the copies contradict each other.
3. Views show activity instead of what changed.
4. Agents create human review queues instead of absorbing the bookkeeping.
5. There are 35–75 status words, which overlap.
6. "Is it working?" is spread over 4 views, and For you can't be trusted to be complete.
7. The process is sized for an enterprise, but the users are 2–6 trusted teammates with minutes to spare.

## Inputs every round must respect

- [`../planning-principles.md`](../planning-principles.md) is the yardstick.
- [`../../../apps/web/PRODUCT.md`](../../../apps/web/PRODUCT.md) describes the users, the product principles and accessibility.
- [`../contracts-and-health-proposal.md`](../contracts-and-health-proposal.md) holds 7 decisions the owner has already agreed:
  - one plan approval;
  - only the changed part re-confirms;
  - a stale direction warns instead of blocking;
  - taking a task counts as accepting it;
  - questions are classified by the person they're addressed to;
  - two question states;
  - no Health override, plus one Epic summary.
- Current prototype, for reference only: `apps/web/prototype/parallel/`.

## Rounds

| Round | Each model writes | Content |
|---|---|---|
| R1 | `r1-<tag>-proposal.md` | Independent proposal |
| R2 | `r2-<tag>-review.md` | Review of the other two proposals, plus a revised position |
| R3 | `../v3-decisions.md` (Opus drafts), `r3-<tag>-review.md` (Astra, Neon) | Review with BLOCKING / NON-BLOCKING objections |
| R4 | `../v3-decisions.md` (Opus) | Revision until no blocking objection is left |
| Build | `apps/web/prototype/v3/` | Built from the decision record. Then cross-evaluated by the other two, and fixed. |

The decision record is the single source for the build. If it isn't in the record, it isn't built.
