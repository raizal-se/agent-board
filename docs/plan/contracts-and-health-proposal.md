# Contracts, uncertainty and health: design proposal

20 December 2026 · Draft for review · Scope: four concepts that a principles audit found missing from the prototype

Grounded in [planning principles](planning-principles.md) Phases 3, 4 and 8, the [Plan map](plan-map-ux.md) and [Task map](task-map-ux.md) agreements, the [implementation roadmap](implementation-roadmap.md), the [existing roadmap](../audit/roadmap.md) (T2.1, T6.1, U2, U3) and the v2 model code. Examples use the prototype case (Planning pipeline Epic, OR-1…OR-6, U12, D07).

**Rule shared by all four:** people decide and agents propose. Every status shown is derived from signed records. Nobody picks a status by hand.

## 1. Plan Contract approval

**What the person sees.** At the top of the Plan map, the shared direction shows two slots: **Product ✓ You · 18 Dec 15:00** and **Engineering ✓ Theo · 18 Dec 15:00**. Each capability branch (C1–C3) has the same two slots. The parent shows partial agreement, for example "Agreed 2 of 3 branches · C3 open". When an agreement changes after approval, the affected slot turns to "Changed since approval", with a diff and **Still OK**.

**The rule.**
- A branch is **Agreed** when the shared direction is agreed *and* the branch holds a valid Product approval and a valid Engineering approval.
- An approval is valid while the content hash it signed still matches. This is how `approvalValid` already works.
- The direction hash covers the problem, outcome, success criteria, scope, constraints and shared considerations. Each branch hash covers only that branch's behaviour, decisions and accepted uncertainties.
- A material change to one branch changes only that branch's hash, so only its two approvals go stale. A change to the shared direction reopens the direction. Branch approvals stay valid but show "Direction changed: check still OK", because the branch content itself did not change.
- Humans confirm impact (Phase 8.7; Plan map §7). An agent may *suggest* that a change affects another branch. That branch reopens only when a person confirms it.
- Typos: today any edit resets an approval. Keep that behaviour for now. Whether to allow a "non-material" flag is an open question.

**What the prototype should show.** In `plan/`, put two slots on the direction card and on each of C1–C3, with a name and time in each. Compute "Agreed" from the slots, never from a stored flag. Add a demo action, "Edit C2 behaviour", that turns only C2's slots stale. C1 and C3 stay agreed, and OR-1/OR-2 stay startable. The direction card shows a history row per approval.

**What the real app needs. Reuse:**
- `approvalValid`, `staleApprovals` and `stillOkPlanDiff` in `rules/approval.ts`;
- `planStatus` and `planChecklist` in `rules/plan.ts`. These already give two sides, valid versus stale, and "Waiting on engineering";
- the signed approval write and the append-only history in `writes.ts`.

**What it adds:**
- a `branches` map on the Epic with a per-branch content hash;
- approval targets `epic` (direction) and `epic:branch:<id>`, generalising `PLAN_APPROVAL_TARGET`;
- `branchStatus(s, id)` built on the same valid/stale logic as `planStatus`;
- task → branch links, so a stale branch can mark its own tasks.

Whole-plan approval keeps working when an Epic has no branches.

**Open decision.** Does a stale *direction* block new task commitments on already-agreed branches, or only warn? **Owner:** Product and Engineering together (Phase 8.4).

## 2. Task Contract approval

**What the person sees.** Each task shows two separate blocks:
- **Contract: Draft → Agreed (Engineering ✓ Theo · 19 Dec).** Product ✓ is shown as optional, or as required when U2 says the task changes product expectations.
- **Execution readiness**, as three checks: ☐ Dependencies met (OR-1 live) · ☐ Contract agreed · ☐ Owner accepted (Theo).

The card status says **Ready to start** only when all three are ticked. Otherwise it names the first missing check: "Waiting on owner".

**The rule.**
- *Planning readiness* is whether the contract is agreed. *Execution readiness* adds the other two checks (Phase 3.3, 3.6).
- **Contract agreed:** a valid Engineering approval of the current summary hash, and no **blocking** uncertainty on the task (see §3). Product approval is needed only when U2 applies.
- **Dependencies met:** every confirmed upstream link's *condition* is satisfied. The default condition is "upstream task contract agreed", which is today's rule. A link can instead require merged, staging, production or verified (Task map §6). Objective conditions come from evidence; subjective ones need a person.
- **Owner accepted:** the named human owner has explicitly said "I can execute this without guessing" (the Phase 3 conclusion). An agent can never tick this.
- Editing the contract resets "Contract agreed", and with it "Ready to start". A task already in progress shows "Changed since you started" rather than being moved back.

**What the prototype should show.** In `tasks/` and the task workspace Overview, show the contract block and the three-check block side by side. OR-1 has all three. OR-4 has its contract agreed but dependencies met only once U12 is decided. OR-6 has its contract agreed but is waiting on OR-4. Add an "Accept as owner" button that only the owner sees (it follows `viewer`). The Ready filter uses all three checks.

**What the real app needs.**
- **Reuse:** `taskStatus`, `canApproveTask` and `approvalRequired` in `rules/status.ts` (Engineering required, Product optional), `approvalValid` for summary hashes, and Still OK for task diffs.
- **Add:**
  - an `owner` field and a signed `owner-accepted` record pinned to the summary hash, so a contract edit invalidates it;
  - link conditions;
  - `executionReadiness(s, task) → { deps, contract, owner }`. This is T6.1's "Ready to start", kept separate from the planning counts.
- **Today's limits:** `deriveStatus` folds dependency approval into "approved" (status.ts, `waitingOn`), and `Task` has no owner. Both need splitting.

**Open decision.** Is "owner accepted" a separate signed act, or implied when the owner is also the Engineering approver? **Owner:** Engineering. Also open: **U2**, who marks a task as changing product expectations. **Owner:** Product.

## 3. Uncertainty dispositions

**What the person sees.** Every question, assumption or risk carries one chip:
- **Blocking** (red): "Blocks OR-4 contract".
- **Accepted · Lena** (amber): accepted with an owner and a note on how it is handled.
- **Delegated to Theo** (blue): Theo decides within stated bounds.
- **Unclassified** (grey): counts as blocking until someone classifies it (U10).

The Plan map's Risks branch lists all four groups. Each affected node shows its own chips.

**The rule.**
- An uncertainty is attached to one level: the direction, a branch, or a task. Only **Blocking** prevents commitment at that level.
  - Direction → Plan Contract direction approval.
  - Branch → that branch's agreement.
  - Task → that task's "Contract agreed" check.
- Accepted and Delegated never block (Phase 3.4, 3.5), but both stay visible in the contract and in Health.
- Accepted needs an owner and a note. Delegated needs an owner and its bounds (T2.1).
- **Who may set each.** This is proposed in the roadmap and still unresolved:
  - The side the question is addressed to classifies it (**U3**). An unaddressed question can be classified by Product or Engineering.
  - Accepting a risk that touches product expectations needs Product (**U2**).
  - Agents may *suggest* a class with consequences (T2.2), but never set one.
- Changing a disposition is a material change at its level, so it reopens that level's approvals (§1).
- Example: U12 is Blocking on C3 / OR-4. OR-1, OR-2 and OR-3 continue.

**What the prototype should show.** In `plan/` and `brief/` §8, put chips on U12 and on two illustrative items: "usability not measured" (Accepted · You) and "zoom-control layout" (Delegated to Kai). Add a filter by disposition. Switching U12 to Accepted shows the OR-4 contract unblocking, and the viewer sees who is allowed to make the switch. Label these permissions "pending U2/U3".

**What the real app needs.**
- Do T2.1 as written: `class` on question threads (absent = blocking), a note for Accepted and Delegated, and a `can('classify-question')` permission.
- Add a `level` and target (direction, branch or task) to each question thread.
- `needsYou` and the open-question counts should then count only blocking items.
- **Reuse:** the addressee field, signed suggestion acceptance, and the `Epic.uncertainty` text, which stays as free-text context.

**Open decision.** U3 (who classifies) and U2 (product-expectation scope). **Owner:** Product, before T2.1 and T2.4 are enforced.

## 4. Four status dimensions per Epic

**What the person sees.** A strip of four lines on each Epic, each with one sentence and a link to its evidence:

| Dimension | Question (Phase 4) | Derived from | Example (delivery scenario) |
|---|---|---|---|
| **Execution** | How much agreed work is done? | Task contract and readiness (§2), plus `Summary.delivery` status per task | 2 live · 1 partly deployed · 1 blocked · 1 in review · 1 in progress |
| **Outcome** | How close are we to the desired reality? | Plan success criteria, each linked to evidence: Feature-map test runs and observed results | 1 of 4 criteria met (15/15 actions reachable); badge = total blocked by U12; usability not measured |
| **Knowledge** | Which important uncertainties are resolved? | Uncertainty records (§3) by disposition and level | 3 of 4 decided (D07–D09); 1 blocking (U12); 1 accepted |
| **Health** | Can the plan still meet its commitments? | Commitment (delivery period) against blocking uncertainties, stale approvals, failed checks and missing deploys | At risk: rc failed staging, #306 missing from production, OR-6 has no recorded run |

**The rule.**
- Each dimension is computed separately, and nothing averages them (Phase 4.2, 4.3). A done task never counts as outcome (Phase 4.1).
- Health is a short list of named reasons, each with one owner, and shows "On track" only when the list is empty.
- An agent may propose a Health reason, but it appears only once a person confirms it.

**Where each appears.**
- **Plan map:** Knowledge and Outcome on the direction card. A Health reason sits on the branch it affects, for example on C3.
- **Task map:** Execution per phase container. A Health reason sits on the blocked task or link (OR-4, OR-6).
- **Evolution:** Outcome and Health per release (v2.7.0 deployed without #306; rc failing). Execution comes from reconciliation.
- **Presentation:**
  - Stakeholders see all four.
  - Product sees Outcome and Knowledge first.
  - Engineering sees Execution and Health first.
  - The facts stay the same in every deck.

**What the prototype should show.** One shared `healthStrip(ctx)` in the shell, which all four views call with a different emphasis. Values come from `sample.js` and follow §0 state: agreeing U12 moves Knowledge to 4/4 and removes the U12 reason from Health. The empty scenario shows "Not started" for all four.

**What the real app needs.**
- **Reuse:** `planStatus`, `taskStatus`, `parseDelivery` (`Summary.delivery`), epic `## Status` and storyline counts (T6.1).
- **Add:**
  - success criteria as a list with an evidence link each;
  - `epicDimensions(s)`, a pure function next to `needs-you.ts`.
- Outcome evidence depends on Feature-map imports, so until those exist it reads "not measured".

**Open decision.** What thresholds turn Health from "On track" to "At risk" to "Off track", and may Health be overridden by a person with a reason? **Owner:** Product, with the release/QA owner.

## Decisions for you

1. **Branch approvals:** adopt per-branch Product + Engineering approval, with whole-plan approval kept for Epics without branches?
2. **Stale direction:** should it block new commitments on agreed branches, or only warn?
3. **Owner acceptance:** a separate signed act, or implied when the owner is also the Engineering approver?
4. **U2 and U3:** confirm the roadmap's proposed answers (addressed side classifies; Product or Engineering for unaddressed; Product required for product-expectation risks), or change them?
5. **Health:** a derived list of reasons only, or may a person override it with a stated reason?
6. **Prototype first or model first:** build these in the prototype (`plan/`, `tasks/`, shell strip) before T2.1/T6.1, or in parallel?
