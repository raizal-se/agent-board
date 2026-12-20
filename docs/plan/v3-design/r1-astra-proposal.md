# Agree on an example

Agree on a concrete example, attach the work to it, then compare the result with that same example.

## Two surfaces

| Surface | One question | Who opens it and when | Principle |
|---|---|---|---|
| Epic | Are we getting the change we want? | Anyone starting, shaping or checking a plan | Outcomes over outputs |
| For you | What needs me now? | A returning teammate opens the badge to act across the Epic | Materiality over activity |

The Epic opens with the outcome and one summary. Below, examples sit beside observations. Expand any line for reasoning, tasks, sources or history. Type rough ideas into inline chat. For you expands above the examples. Act there or follow a link to the original line.

## What to learn

| Object | Meaning and states |
|---|---|
| Epic | One plan per delivery period. Draft or agreed, including revisions to individual parts. |
| Example | Expected behavior and an observable criterion. Met, missed or unknown. |
| Question | Blocks by default or doesn't block with owner and note. An answer becomes a decision. |
| Decision | A choice with reasons, alternatives, author and date. Proposed or agreed. Includes dependency choices. |
| Task | Draft, agreed, ready, in progress or done. Waiting reasons explain missing conditions. |
| Evidence | Dated observation with source and context. No states. |

## How understanding travels

**Thinking → plan.** From chat or pasted sources, the agent checks existing behavior and drafts a brief in the Epic. It pairs today's problem with the intended behavior, flags assumptions and names exclusions.

**Plan → agreement.** Show both sides the same difficult case, alternatives, consequences and remaining unknowns. Anyone can offer a counterexample. One Product person and one engineer approve the plan once. Questions hold only the commitment they touch.

**Agreement → tasks.** Each task references its signed example and adds deliverable, boundaries, prerequisites and verification method. Show signatures inline. Engineering approves. Product joins task and question decisions only when user expectations change.

**Tasks → delivery.** Taking a task means accepting it. Ready requires agreement, an owner, no applicable blocker and evidence for every confirmed prerequisite. Show the first missing condition, who can fix it and how. Starting records the agreed version. Done requires evidence that task criteria passed.

**Delivery → status.** Match evidence by example version and environment. Show Done (tasks completed, tasks live and criteria met separately), Unknown (open questions and missing measurements) and At risk (each discrepancy, owner and next move). Show On track when risks clear. No override. Fix the cause or record “doesn't block” with owner and reason. Keep evidence visible.

**Status → change.** On return, summarize what changed since last visit, why it matters and who acts next. Compare proposed behavior with signed terms inline. Only affected signers get **Still OK** for material changes. Only dependent work waits. Flag changes on work underway and retain original terms. Stale direction warns without blocking. Typos preserve signatures.

## Attention and agents

Include an action exactly when the record requires that person to act now under one of these rules.

- a blocking question to classify or answer, routed to its addressee, otherwise its raiser
- a requested decision, including confirming or rejecting a suggested dependency
- a required approval, review or reconfirmation whose prerequisites hold
- a task offered to take, owned work ready to start, or a required verification due
- a failed check or delivery mismatch awaiting its owner's response.

Missing owner? The Epic owner gets the assignment action. A blocked task points to the upstream action. Multiple consequences of one choice share one action ID. Independent questions retain separate IDs.

```text
Epic records → required actions → filter by person → distinct action IDs
                   ↓                                  ↓
            inline controls                 full list → badge count
```

Recompute after every edit. Count each action once before grouping or previewing. Reading clears nothing. Test equality of required Epic action IDs and list IDs per person, including beyond three. Offline, show last sync instead of promising completeness.

On request, agents search, compare, draft, trace dependencies and collect evidence silently. They may show requested drafts, material differences and questions requiring judgment, each with sources and consequences. People alone answer, confirm links, sign and commit. Routine updates generate no review requests.

## What leaves navigation

| Former view | Replacement and reason |
|---|---|
| Workshop | Chat and attached sources preserve free thinking without sorting artifacts. |
| Story | The Epic opening gives current context without editorial upkeep. |
| Brief | Inline scope removes publication and section reviews. |
| Plan map | Examples expose disagreement without branch signatures. |
| Task map | Expand related tasks to see dependencies without tracing arrows. |
| Feature map | Observations beside expectations expose mismatches directly. |
| Evolution | Deployment evidence explains gaps without release reconciliation by hand. |
| Presentation | Share the Epic link so slides cannot drift. |

## Principle check

| Principle | Test in this design |
|---|---|
| Intent before action | Each task points to the user problem. |
| Shared understanding before commitment | Both sides see the same counterexample before signing. |
| Sufficiency over completeness | U12 leaves OR-1 free to proceed. |
| Clarity without sacrificing autonomy | Engineers choose how to meet the example. |
| Evidence before assumption | Missing production checks stay unknown. |
| Materiality over activity | A typo creates zero actions. |
| One reality, multiple perspectives | Badge and Epic expose identical obligations. |
| Human accountability, agent assistance | Every agreement names human signers. |
| Adaptability over rigidity | A changed example retains the old reasoning. |
| Outcomes over outputs | Task completion never proves usability. |

## Planning pipeline walkthrough

Illustrative path from [CASE.md](../../../apps/web/prototype/parallel/CASE.md). Start each visit on the Epic. Count button presses and distinct judgments, excluding typing, implementation and unrelated tasks.

1. You send “Engineering saw 3 of 15 and missed approval.” Check the draft goal of finding and acting on everything unaided. Approve with the badge unit explicitly open. **2 clicks, 1 check.**
2. Theo opens For you, checks feasibility and approves. **2 clicks, 1 check.**
3. In delivery, you open For you. U12 blocks only OR-4. Do three questions grouped under one task add one or three? Choose **Each action once**. Your action moves to Theo for confirmation. **2 clicks, 1 check.**
4. Theo opens For you, confirms U12, checks and approves OR-4, then takes it. OR-1 is live. In planning the same choice would still show “Waiting on OR-1.” **4 clicks, 2 checks.**
5. You return to the summary. The fixture reaches 15/15. Two tasks are live. Production lacks #306 (Kai), staging failed (Lena), OR-6 has no recorded run and usability remains unmeasured. **0 clicks, 1 check.** We still don't know whether teammates succeed unaided.

Across visits that takes **10 clicks and 6 checks**. The same example now reads

```text
Agreed by You + Theo    Three questions in one row add three.
OR-4 acceptance test    Open one without answering. Still three.
Production              Unknown. #311 adds a fixture to the failed candidate.
```

## Smallest prototype and biggest doubt

Use one in-memory Epic, scripted chat, switchable people and simulated delivery. Test the walkthrough, finding a fourth action beyond the preview, a typo, a changed criterion and offline recovery. Test keyboard and phone with visible retained focus, announced changes, disabled reasons, AA contrast and 40px touch targets.

One example may hide different interpretations. Separately ask both signers what the badge shows if someone else answers two questions while the row stays open. If predictions differ, add that counterexample before adding another approval.
