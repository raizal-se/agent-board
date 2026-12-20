# Contracts, uncertainty and health: proposal

20 December 2026 · Draft · Goal: **share understanding, not add planning steps**

> **One rule:** people decide, agents propose. Every status comes from signed records. Nobody picks a status by hand.

## The whole idea in one picture

```mermaid
flowchart LR
    A[Plan agreed<br/>Product + Engineering] --> B[Task agreed<br/>Engineering]
    B --> C{Ready?}
    C -- deps met<br/>+ someone took it --> D[In progress]
    D --> E[Done]
    U[Open question] -. blocks only<br/>what it touches .-> B
    E --> S[Epic summary<br/>done · unknown · at risk]
    U --> S
```

Four ideas. Each one is described below in one picture and a few lines.

---

## 1. Plan approval: agree once, re-confirm only what changed

```mermaid
flowchart TD
    P[Plan<br/>✓ Product · You<br/>✓ Engineering · Theo] --> C1[C1 ✓ agreed]
    P --> C2[C2 ⚠ changed<br/>re-confirm]
    P --> C3[C3 ✓ agreed]
    C1 --> T1[OR-1, OR-2<br/>keep going]
    C2 --> T2[C2 tasks<br/>wait for re-confirm]
    C3 --> T3[C3 tasks<br/>keep going]
    style C2 fill:#fff3cd,stroke:#d39e00
    style T2 fill:#fff3cd,stroke:#d39e00
```

- Product and Engineering approve the plan **once**.
- If one part changes, **only that part** asks for a re-confirm, with a diff and **Still OK**.
- If the shared direction changes, show a **warning**. A person decides; only dependent work waits.

## 2. Task: agreed, then ready

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Draft
    Draft --> Agreed: Engineering approves
    Agreed --> Ready: dependencies met<br/>and someone takes it
    Ready --> InProgress: work starts
    InProgress --> Done
    Agreed --> Draft: contract edited
    InProgress --> InProgress: contract edited<br/>("changed since you started")
```

| Check | Who / what ticks it |
|---|---|
| Contract agreed | Engineering (Product too, only if it changes what users get) |
| Dependencies met | Evidence from upstream tasks |
| Owner | **Taking the task counts as accepting it.** There is no extra sign-off. |

The card shows the **first missing check**, for example "Waiting on OR-1".

## 3. Open questions: two states only

```mermaid
flowchart LR
    Q[Question / risk] --> W{Who classifies?<br/>the person it's addressed to,<br/>else whoever raised it}
    W --> B[🔴 Blocks<br/>stops only the task<br/>or part it's attached to]
    W --> N[🟢 Doesn't block<br/>owner + short note]
    Q -. unclassified .-> B
```

- Unclassified counts as **Blocks** until someone decides.
- Product must agree only when the question changes what users get.
- Example: U12 blocks OR-4 only. OR-1, OR-2 and OR-3 continue.

## 4. One Epic summary instead of four dashboards

```text
┌─ Planning pipeline ─────────────────────────────────────────┐
│ ✅ Done        2 tasks live · 1 of 4 success criteria met   │
│ ❓ Unknown     U12 (blocks OR-4) · usability not measured   │
│ ⚠️ At risk     rc failed staging · #306 not in production  │
└─────────────────────────────────────────────────────────────┘
```

- Each line is computed from records, links to its evidence and is never averaged.
- "At risk" lists named reasons, each with one owner. When the list is empty, it reads **On track**.
- There is **no manual override.** To clear a reason, fix the fact or mark it "doesn't block" with an owner.
- Done tasks never count as outcome.

---

## Recommended decisions

| # | Question | Recommended answer |
|---|---|---|
| 1 | How is the plan approved? | Once, by Product + Engineering. Only the changed part re-confirms. |
| 2 | Does a stale direction block work? | No. It warns, a person decides, and only dependent work waits. |
| 3 | Is owner acceptance a separate step? | No. Taking the task is acceptance. |
| 4 | Who classifies questions (U2/U3)? | The person it's addressed to, else whoever raised it. Product joins only when it changes what users get. |
| 5 | How many uncertainty states? | Two: Blocks / Doesn't block (owner + note). |
| 6 | Can a person override Health? | No. Fix the fact or mark the reason "doesn't block". |
| 7 | Prototype first or real app? | Real app, in the v2 integration. The prototype stays for people testing. |

<details>
<summary>For engineers: what to reuse and add in the real app</summary>

- **Plan:** reuse `approvalValid`, `staleApprovals`, `stillOkPlanDiff` (`rules/approval.ts`) and `planStatus` (`rules/plan.ts`). Add a per-branch content hash and an `epic:branch:<id>` approval target. Whole-plan approval still works when an Epic has no branches.
- **Task:** reuse `taskStatus`, `canApproveTask`, `approvalRequired` (`rules/status.ts`). Add an `owner` field, set when someone takes the task, and `executionReadiness(s, task) → { deps, contract, owner }`. Split `deriveStatus` so dependency state is separate from "approved".
- **Questions:** T2.1 with two classes (`blocks` / `ok` + owner + note), absent = blocks. Add a target (direction, branch or task). `needsYou` counts only blocking items.
- **Summary:** `epicSummary(s)`, a pure function next to `needs-you.ts`, returning `{ done, unknown, atRisk[] }`. Outcome reads "not measured" until Feature-map evidence exists.

Grounding: [planning principles](planning-principles.md) Phases 3, 4, 8 · [Plan map](plan-map-ux.md) · [Task map](task-map-ux.md) · [roadmap](../audit/roadmap.md) (T2.1, T6.1, U2, U3).

</details>
