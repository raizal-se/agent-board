# CASE.md: Agent Board dogfooding Agent Board

This is the single source of truth for every view in `parallel/`. It replaces the fictional Notification Centre case. Each view worker rewrites one view from this sheet without talking to the others, so use the ids, names, numbers and wording given here exactly. If something is not here, keep it generic rather than inventing a new fact.

Legend: **[real]** means it is backed by the repo (file, commit or doc). **[illustrative]** means it was invented for the prototype and must read as plausible, not claimed. Views may show illustrative items normally. They must never present an illustrative item as verified evidence.

Date context: today is **Sat 19 Dec 2026** (18 Dec is a Friday, 17 Dec a Thursday). The real repo head on `build/v2` is `abd132e`. Every date in the prototype follows §0 and the timeline in §10.

---

## 0. Shared state rules (every view follows these)

1. **U12 status.** Read only `ctx.state.agreed` and `ctx.state.expiry` (the chosen unit). When `agreed` is true, every mention reads **"Agreed: <unit> (You + Theo)"**, and OR-4 is no longer blocked anywhere: contract text, cards, banners, statuses. When it is false, keep the open-question wording ("Blocked by U12").
2. **Brief versions.** `ctx.state.briefVersion` is the latest draft number and `ctx.state.published` is the latest published number. Never hard-code v2/v3/v4; derive every label from these two. Show "Published v<published>", and "Working draft (v<briefVersion>)" when briefVersion > published. Brief generation in Workshop finishes with `ctx.update({briefVersion: state.briefVersion + 1})` and does not navigate.
3. **Dates.** Today is Sat 19 Dec 2026 (18 Dec Friday, 17 Dec Thursday). Format: "19 Dec 10:42", 24h, no weekday unless it is correct. Brief v1 published 18 Dec; Brief v2 working draft 19 Dec. Anything after now is "Planned · 22 Dec", never "Deployed ✓" or "Live". Use the timeline in §10. `sample().dates` holds the shared strings.
4. **Empty scenario.** Never mention ids that do not exist yet: U12, D07–D09, OR-1…OR-6, PR numbers, releases after v2.6.0.
5. **Viewer.** `ctx.state.viewer` is the person the app is being used as: `'You'` by default, or `'Theo'`, `'Kai'`, `'Ines'`, `'Lena'` (§2). Read it as `(ctx.state.viewer || 'You')` and re-render on `uxchange`. The shell switches it from the Project team panel (the avatar, top right) and shows "Viewing as <name>" in the top bar, with one click back to You. "Mine", "assigned to you" and For you follow the viewer; the facts themselves (U12, task status, Brief versions) don't change with the viewer. For you per viewer, groups Decisions · Reviews · Tasks · Questions · Agent requests:
   - **You:** decide U12 (until a unit is proposed, then Following · waiting on Theo); review the Brief working draft when briefVersion > published; review the "Plan review" label (delivery); accept or keep Theo's agent's Story proposals (delivery).
   - **Theo:** confirm U12 once You proposed a unit (before that, Following · waiting on You); review OR-5 (#313 in delivery, the task contract in planning); OR-4 is a task once U12 is agreed, otherwise Following · blocked; OR-1 to start (planning); his agent's Story proposals are his to follow; Brief draft sections.
   - **Kai:** OR-3 partly deployed, #306 missing from production (delivery); OR-2 done (delivery); in planning OR-2/OR-3 are Following · waiting; Brief draft section s4.
   - **Ines:** OR-5 in review, Following · waiting on Theo; Brief draft sections s3, s4.
   - **Lena:** decide re-run or hold v2.7.1-rc.1 after the staging failure (delivery); OR-6 in progress (delivery), Following · waiting in planning; Brief draft sections s6, s7, s9.
   - The badge is the number of Needs action items for the viewer. The empty scenario has nothing for anyone.

## 1. Product

- **One-liner.** Agent Board is a shared board where people and their coding agents turn an idea into an agreed plan, executable tasks and traceable delivery. Agents write, people decide. [real, `docs/plan/product-vision.md`]
- **Who it helps.**
  - Product leads, who shape the brief and approve the plan.
  - Engineers, who approve feasibility and run agents on tasks.
  - Designers, who own the UX and flows.
  - QA and release owners, who verify that what shipped matches what was agreed.
- **Why it matters.** Agents now write most of the plan and much of the code. People lose track of what was agreed, who agreed it, and whether what shipped is what was planned. Agent Board keeps one shared, signed record from idea to release, and puts the decisions that only a person can make in front of the right person.
- **How it works.** [real, v2 architecture]
  1. Serverless and peer-to-peer: each Epic is one Yjs document, synced between peers. There is no central server.
  2. People sign approvals. History is append-only and every change carries its author (M0).
  3. A Plan Contract needs dual approval, product plus engineering. When an agreement changes after approval, the approver gets a diff and a **Still OK** prompt (M1).
  4. A CLI watcher (`agent-board watch`) mirrors the board to files. Each person's coding agent runs a `wait` / `reply` loop: it picks up requests, writes proposals and replies, and never approves.
  5. **For you** is the per-person list of everything that needs that person: questions to answer, links to confirm, plans and tasks to approve. It is derived by `needsYou` in `packages/model/src/v2/rules/needs-you.ts`.

## 2. People and roles

"You" is the reader. Use only these names. Do not use any real person's name.

| Name | Role | Typical actions |
|---|---|---|
| You | Product lead (Epic owner) | Owns the brief, decides U12, gives the product approval on the plan |
| Theo | Engineering | Owns OR-1 and OR-4, gives the engineering approval on the plan, confirms U12 |
| Kai | Engineering | Owns OR-2 and OR-3 |
| Ines | Product design | Owns OR-5, designed the Story and Workshop workspaces (#302) |
| Lena | QA and release | Owns OR-6, the release readiness check and the rc |
| Theo’s agent | Coding agent (writes, never decides) | Wrote the Workshop finding, proposed tasks and the suggested link |

The screenshots show a demo fixture called **Checkout demo**, with personas **Dewi, Arif and Sari**. They are demo data inside the captured UI, not members of this team. Every capture is an Agent Board screen. When a view shows one, caption it exactly "Agent Board screen · demo data · captured 15 Dec (f8a6fdc)". Do not call it "Checkout demo" in the UI: testers read that as another product.

## 3. The Epic and the chosen increment

- **Epic:** Planning pipeline. [real; it is the dogfood Epic in `docs/audit/roadmap.md`]
- **Increment:** **For you: find and act on every pending item.** It is the roadmap increment "Rehearse and improve orientation" (the handoff pilot, also called the "first-visit problem") and the first proposed task contract under the Planning pipeline Epic. [real basis]
- **Outcome (direction):** A teammate who opens the Epic finds and acts on every item that needs them without help.
- **The problem in one sentence:** the For-you badge said "3", but `needsYou` stops at three items, so a fourth or fifth item, such as a pending plan approval, was invisible.

Real evidence:
- `needs-you.ts:58` has `const max = opts.max ?? 3;` and line 136 has `items.slice(0, max)`.
- At `37a00c8`:
  - `EpicBoard.tsx:88` calls `v2.needsYou(state, viewer)` with the default cap.
  - `:138` passes `forYouCount={needs.length}`, so the badge can never exceed 3.
  - `:128` makes a badge click jump to `needs[0]` instead of opening a list.
- The BB walkthrough rehearsal on an 11-task Epic produced 11 open questions and 10 proposed links. Engineering saw 3 of 15 grouped actions. At 40% zoom the map controls covered cards.
- The uncommitted working tree on `build/v2` implements the fix:
  - `ForYou.tsx` is the grouped dialog. Groups: Plan review / Questions by task / Task reviews / Suggested dependencies / Changes to your work.
  - `EpicBoard` uses `needsYou(..., { max: Infinity })` and the badge opens the list.
  - Workspace tabs: Story / Workshop / Brief vN / Plan review / Task map.
  - `BriefPanel` has a `reviewPlan` focus.
  - Also part of the same work: `useLinkReview.ts`, `Story.tsx`, `Workshop.tsx`, WORKSHOP BRIEF requests in `wait-v2.ts`, images by filename in `markdown.ts`, and PPTX in `attachments.ts`.

## 4. Workshop sources

All three appear in planning and delivery. Empty has none.

| id | Title | Type | By | Path | Excerpt |
|---|---|---|---|---|---|
| `roadmap` | Handoff pilot · Implementation roadmap | Planning doc | You | `docs/plan/implementation-roadmap.md` | An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state. |
| `board` | Epic board · For you 3 | Screenshot (capture `ab-epic-board`) | Theo | `docs/demo/v2-01-epic-board.png` | The badge reads For you 3 and Needs you lists three rows. Nothing on screen says whether more items, such as a plan approval, are waiting. |
| `finding` | Where the preview hides items · Agent finding | Agent finding | Theo’s agent | `packages/model/src/v2/rules/needs-you.ts` | Code fact: needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task. Recommendation: derive the full list once and count each action. Unverified: what Product means by “one action”. |

- The finding separates **code facts** (verified, with line refs), the **recommendation** and **unverified** items. Views should keep those three parts visible.
- The roadmap excerpt is paraphrased from the real roadmap's handoff pilot. The file exists.

## 5. Brief (9 sections)

- **Brief v1** was published on **Fri 18 Dec** ("18 Dec 11:40"). It is the published version in both planning and delivery.
- **Brief v2** is a working draft in delivery, started **Sat 19 Dec** ("19 Dec 10:42"). Label it "Working draft (v2)", never "Brief v2" as if it were published. Its differences from v1 are marked **(v2)**.

1. **Executive summary.** People who open the Planning pipeline Epic miss work that needs them, because For you shows at most three items and the badge counts only those. This increment makes For you a complete, grouped list, opens each item where it lives, and makes the badge count a unit we agree on.
2. **Problem.**
   - `needsYou` caps its result at three, and the badge shows that capped length.
   - Clicking the badge jumps to the first item.
   - In the walkthrough rehearsal Engineering saw 3 of 15 grouped actions, and a pending plan approval was never shown. [real]
3. **Intended outcome.** A teammate who opens the Epic finds and acts on every item that needs them without help.
4. **UX and flows.**
   - The badge opens For you as a grouped list (Plan review, Questions by task, Task reviews, Suggested dependencies, Changes to your work).
   - Each row opens its object. "Approve the plan" opens the brief at Approvals.
   - Suggested links can be confirmed or rejected inside the list.
   - A missing approver can be invited from the list.
   - The landing preview still shows the first three.
5. **Scope.**
   - In: the full list, open-at-object, the agreed badge unit, inviting a missing approver, and second-role verification.
   - Out:
     - Notifications outside the board (email or push).
     - Read and unread state (see D08).
     - Role-based permissions, which wait for M3 / U1.
     - Blocking-only filtering, which depends on M2 T2.1.
6. **Success criteria.**
   - On the 15-action fixture, every action is reachable from For you.
   - The badge equals the list total in the agreed unit.
   - A plan approval is never hidden behind questions.
   - Keyboard and phone work.
   - **(v2)** The badge matches the list total for 2 roles (product and engineering).
7. **Assumptions.**
   - Older boards load unchanged.
   - Approval permissions are unchanged.
   - The pilot runs with a trusted team until M3 (U7; U1 is still open).
   - One derivation in `needs-you.ts` serves both the list and the preview.
8. **Open questions.**
   - **U12: What does the For-you badge count?** This is the central question, and it blocks OR-4.
   - **(v2)** Should the dashboard button also say "Plan review"?
9. **Sources.** `roadmap`, `board`, `finding`.
   - **(v2)** It also adds a regression note: workspace tabs pushed the task map down, so at 40% zoom the controls overlapped the bottom card row. Hotfix #309 fixed it.

## 6. Plan map

**Direction:** A teammate who opens the Epic finds and acts on every item that needs them without help.

**Capabilities**

| id | Capability | Tasks | Decisions and questions |
|---|---|---|---|
| C1 | See everything that needs you | OR-1, OR-2 | D07, D09 |
| C2 | Act on an item where it lives | OR-3, OR-5 | D08 |
| C3 | Trust the number | OR-4, OR-6 | **U12** (open) |

**Shared considerations** (apply to every task)
- Older boards load unchanged.
- Approval permissions are unchanged.
- The pilot runs with a trusted team until M3 (U7; U1 is open; `docs/audit/authorization.md` recommends option (a)).
- Keyboard and phone both work.
- Derive everything from `needs-you.ts`; do not add a second query.

**Decisions** [illustrative ids; the reasoning is grounded in the real code and vision]

| id | Decision | Chosen | Rejected alternatives | By |
|---|---|---|---|---|
| D07 | One rule derives the list and the preview | `needsYou` returns every item, and the landing preview shows its first three | A separate inbox query (the rules drift apart); raising the cap to 10 (it still hides items) | Theo · Engineering, You · Product |
| D08 | Reading an item leaves it outstanding | An item stays in For you until it is acted on | Clear an item when it is opened ("mark as read"). This was tried in #300 and reverted by #310 | You · Product |
| D09 | The badge opens the full list | The badge click opens the grouped For-you dialog | Jump to the first item (the v2.6.0 behaviour) | Ines · Design, Kai · Engineering |

The real owner decisions 1–6 (2026-12-18, `docs/audit/roadmap.md`) may appear as context. Do not renumber them.

**THE central open question: U12, "What does the For-you badge count?"** (route key `count`)
- Decided by You (Product). Confirmed by Theo (Engineering). It **blocks OR-4**.
- Options:
  1. **Each action once**. Recommended. A task with three open questions adds 3.
  2. **Each row once**. This matches the current grouping, so a task with three questions adds 1.
  3. **Blocking actions only**. This depends on M2 T2.1 (blocking status), which does not exist yet.
- Why it matters:
  - The grouped list shows rows, while the success criterion says actions. If the unit is not decided, the badge and the list disagree.
  - Theo asked in a mention: "Does a task with three questions add one or three to your badge?"
- U12 is a new uncertainty that extends the real table, which ends at U11.
- State: `expiry` holds the chosen option text (empty means undecided). `agreed` becomes true once Theo confirms.

**Suggested link (unconfirmed):** Theo’s agent proposes "OR-5 before OR-6" (a second-role check should include the invite flow). The link is shown as suggested until a person confirms or rejects it.

## 7. Tasks

Phases:
- **P1 "One complete list"**: every action that needs the viewer is reachable from For you.
- **P2 "Act where it lives"**: each item opens its object, and a missing approver can be invited.
- **P3 "A number you can trust"**: the badge shows the agreed unit for each role.

Dependencies: OR-1→OR-2, OR-1→OR-4, OR-2→OR-3, OR-2→OR-5, OR-3→OR-6, OR-4→OR-6.

| id | Title | Owner | Phase | After | Roadmap ref | PRs | Planning status | Delivery status |
|---|---|---|---|---|---|---|---|---|
| OR-1 | Derive the full action list once | Theo | P1 | — | Extends T1.3 | #301 | Ready to start | Live in production |
| OR-2 | Open For you as a complete list | Kai | P1 | OR-1 | Extends T1.3 | #304 | Waiting on OR-1 | Live in production |
| OR-3 | Open each item at its object | Kai | P2 | OR-2 | Extends T1.3 · T2.1 | #305, #306 | Waiting on OR-2 | Partly deployed |
| OR-4 | Badge counts the agreed unit | Theo | P3 | OR-1 | New · needs U12 | #311 | Blocked by U12 | Blocked by U12 |
| OR-5 | Invite a missing approver from the list | Ines | P2 | OR-2 | Extends T1.3 | #313 | In review | In review |
| OR-6 | Second role sees only its actions | Lena | P3 | OR-3, OR-4 | Feeds T6.1 | — | Waiting on OR-4 | In progress |

- In the empty scenario every task is "Not proposed". In planning, views show no PRs.
- OR-5 "In review" in planning means the task contract is in review, not a PR.
- PR links are illustrative. Render them as `#301` and similar; there is no real URL.
- OR-4 shows #311 in delivery: the count fixture merged ahead of the decision, so it is in the rc while the task stays blocked.

## 8. PRs and commits (delivery)

| PR | Title | Task | Owner | State | Note |
|---|---|---|---|---|---|
| #300 | Mark For-you items read when opened | — | Kai | Merged, then reverted by #310 | Net zero in v2.7.0; it contradicted D08 |
| #301 | needsYou returns every action; preview takes the first three | OR-1 | Theo | Merged · in v2.7.0 | |
| #302 | Story and Workshop workspaces with a Brief v1 reader | none (no OR task) | Ines | Merged · in v2.7.0 | Introduced the "Plan review" tab |
| #303 | WORKSHOP BRIEF requests list brief-attachments | none (agent loop) | Theo | Merged · in v2.7.0 | Mirrors the real `wait-v2.ts` diff |
| #304 | For you opens the complete grouped list | OR-2 | Kai | Merged · in v2.7.0 | **Key traced PR** |
| #305 | Plan review opens the brief at its approvals | OR-3 | Kai | Merged · in v2.7.0 | |
| #306 | Confirm or reject suggested links inside For you | OR-3 | Kai | Merged · **missing from the production deploy** | The reconciliation example |
| #307 | Accept PPTX attachments | none (platform) | Theo | Merged · in v2.7.0 | Technical change |
| #308 | Markdown renders Workshop images by filename | none | Ines | Merged · in v2.7.0 | |
| #309 | Hotfix: restore task-map zoom controls above the workspace tabs | none | Kai | Deployed to production only | Fixes the regression |
| #310 | Revert #300 | — | Kai | Merged | |
| #311 | OR-4 count fixture (more than 3 items plus a pending plan approval) | OR-4 | Theo | Merged · in v2.7.1-rc.1 | Merged ahead of the U12 decision |
| #312 | `agent-board queue` shows Workshop brief requests | none (platform) | Theo | Merged · in v2.7.1-rc.1 | |
| #313 | Invite a missing approver | OR-5 | Ines | Open · in review | |

- **Unmatched commit `7d3f0b2`** [illustrative]: "Rename brief button". It is Unattributed and has no PR. It changed the "Open brief" label to the "Plan review" tab label. Evolution flags it as an unexplained visual change. Its review becomes `labelReviewed`.
- The whole PR table is illustrative. The behaviour each PR describes matches the real uncommitted work.

## 9. Feature map

Each journey step lists a screenshot. "Capture pending" means no screenshot exists yet for v2.7.0 UI. Views show a placeholder that says "Capture pending · run the v2-team e2e". Do not reuse an unrelated image.

### for-you: For you (main feature; old key `approval`)
- **Old route (v2.6.0).**
  1. The board shows "For you 3" → `ab-epic-board`.
  2. A badge click jumps to the first item's task → `ab-task-board`.
  3. The pending plan approval is never shown → `ab-epic-board`, with the hidden count annotated.
- **New route (v2.7.0).**
  1. The badge shows the full total → capture pending.
  2. The grouped For-you list → capture pending.
  3. "Approve the plan" opens the brief at Approvals → capture pending.
  4. Confirm a suggested link inside the list → capture pending. In production this step needs verification because #306 is missing.
- **Test cases.**
  - Fixture with 15 actions and a pending plan approval: all reachable (automated; #311 fixture).
  - Badge equals the list total in the agreed unit: **blocked by U12**.
  - A plan approval is listed under "Plan review" first: passing.
  - Keyboard: Tab through the groups and press Enter to open: passing.
  - Second role (engineering) sees only its actions: **no recorded run** (OR-6).

### plan-review-label: "Plan review" label (old key `label`)
- Steps:
  1. The v2.6.0 dashboard button says "Open brief" → `ab-epic-board`.
  2. The v2.7.0 tab says "Plan review" → capture pending.
- Test case: the visual diff was classified as an expected change (`labelReviewed`).
- Real basis: `DashboardPanel.tsx:149` still says "Open brief" in the working tree. Hence the v2 open question.

### still-ok: Approve, change, Still OK (old key `preferences`). Real, verified M0/M1 behaviour
- Steps:
  1. Task summary with approval slots → `ab-task-board`.
  2. A comment pinned on a component → `ab-comment-pin`.
  3. The agent's change card with a diff → `ab-change-card`.
  4. A decision added to the summary → `ab-decision`.
  5. Task approved → `ab-approved`.
  6. "Changed since approval", diff and Still OK → `ab-still-ok`.
  7. Approved again → `ab-reapproved`.
- Test cases: append-only history keeps both approvals; an edit after approval raises Still OK for each approver; authorship is shown on each change. All pass (M0/M1 e2e).

### Secondary features (short)
- **plan-approval:** dual product and engineering approval on the Plan Contract. Real M1. Capture: `ab-approved`.
- **workshop:** sources and an agent finding, then Brief v1. Captures pending.
- **delivery:** delivery status per task. Real (v2.5.0).
- **task-map:** regression case "Controls clear the cards at 40%". Capture `ab-epic-board`, which shows the controls bottom-right at 41%.
- **platform:** PPTX attachments (1 MB limit, `ATTACHMENT_MAX_BYTES`) and queue requests.

## 10. Evolution

**Releases.** Tags v2.2.0–v2.7.1 are illustrative; the commits and dates are real unless marked.

| Release | Date | Contents | Commits |
|---|---|---|---|
| v2.2.0 | 2026-12-15 | Queue, people, revocations, heartbeat, queue badge | `6393712`…`e01c956`; screenshots at `f8a6fdc` |
| v2.3.0 | 2026-12-16 | Deprecate a task, crisp cards | `39d3832`, `49da996` |
| v2.4.0 | 2026-12-16 | Resizable cards, home page | `fa5dac0`, `05d42ff`, `0babf72` |
| v2.5.0 | 2026-12-16 to 18 | Attachments, delivery status, storylines | `2fff5a2`, `c220ca8`, `e88f8c4`; merged at `71d7dfd` |
| **v2.6.0 (baseline)** | 2026-12-18 | Audit, M0 history and authorship, M1 Plan Contract and dual approval | `c116699`, `c87f176`, `37a00c8` |
| **v2.7.0 (current)** | 2026-12-19 (production deploy 19 Dec 09:10) | Orientation: the complete For-you list, Story and Workshop | #300–#310 [illustrative] |
| v2.7.1-rc.1 (candidate) | Planned · 22 Dec (staging build failed 19 Dec 10:20) | #311, #312 | [illustrative] |

- `abd132e` (2026-12-19) is the real prototype commit on `build/v2`, not a release.

**Canonical timeline** [illustrative after 18 Dec]. Use these exact strings, in the "19 Dec 10:42" format (24h, no weekday):

| When | Event |
|---|---|
| 17 Dec 16:30 | Walkthrough rehearsal: Engineering sees 3 of 15 actions (Workshop sources added) |
| 18 Dec 11:40 | Brief v1 published |
| 18 Dec 15:00 | D07–D09 agreed; v2.6.0 baseline notes |
| 18 Dec 16:00 – 19 Dec 08:40 | #300–#310 merged to `build/v2`, then `main` |
| 19 Dec 09:10 | v2.7.0 deployed to production (without #306) |
| 19 Dec 09:55 | Hotfix #309 deployed to production |
| 19 Dec 10:20 | v2.7.1-rc.1 staging build failed (v2-team e2e timeout) |
| 19 Dec 10:42 | Snapshot "now"; Brief v2 working draft; release-note amendment proposed |
| Planned · 22 Dec | v2.7.1 production deploy (only if the rc passes) |
| Planned · 22 Dec | v2.6.0 → v2.7.0 release-note amendment published |

Anything after 19 Dec 10:42 is **Planned · <date>**: never "Deployed ✓", "Live" or "Shipped". The 18 to 19 Dec delivery window is intentionally compressed for the prototype.
- Deploys: production comes from `main` and staging/preview from `build/v2` (CF Pages, real setup). Deploy records are illustrative.
- **Reconciliation example.**
  - Production v2.7.0 lacks the planned #306 and contains the unexpected #309.
  - Result: OR-3 is marked **partly deployed**, the For-you "confirm a suggested link" step is flagged for verification, and a release-note amendment is proposed.
- **Regression.**
  - The workspace tabs (#302) pushed the task map down. At 40% zoom the zoom controls overlapped the bottom card row.
  - Grounded in the real walkthrough finding. Hotfix #309 fixed it in production.
  - Test case "Controls clear the cards at 40%" (task-map).
- **Revert.** #300 was reverted by #310 in the same window. Its net effect is zero, and it is shown as noise that was resolved.
- **Unmatched change.** `7d3f0b2` "Rename brief button" (see §8).
- **Failed rc.**
  - The staging build of v2.7.1-rc.1 failed: the `v2-team` e2e timed out when a second peer joined.
  - Preview stays on v2.7.0, and Lena owns readiness.
- **Flags.**
  - The OR-6 second-role suite has no recorded run.
  - New-state captures are pending: no screenshots of v2.7.0 UI exist.

## 11. Presentation audiences

- **Engineering.** Story: D07 (one derivation) → dependency path OR-1→OR-2→OR-3 → evidence #301 and #304 → risk: the failing rc (v2-team e2e) and the OR-6 gap.
- **Product.** Story: the For-you journey before and after → the unmet criterion (badge equals the list total) → **decision needed: U12**.
- **Stakeholders.** Story: outcome → observed result (all 15 actions reachable on the fixture; usability not yet measured) → risk (trusted-team pilot until M3, U1 open) → decision (U12).

Key facts:
- Before, the badge was capped at 3 and Engineering saw 3 of 15 actions.
- After, 15 of 15 actions are reachable on the fixture.
- 6 tasks: 2 live, 1 partly deployed, 1 blocked, 1 in review, 1 in progress.
- 1 open decision (U12).
- 1 regression, which was hotfixed.

## 12. Scenarios

| | empty | planning | delivery |
|---|---|---|---|
| Agent connected | no | yes | yes |
| Sources | none | roadmap, board, finding | same |
| Brief | none (v0) | v1 published | v1 published, v2 working draft |
| Tasks | all "Not proposed" | as planning column; no PRs | as delivery column; PRs shown |
| U12 | not raised | open, blocks OR-4 | still open, blocks OR-4 |
| Releases | — | baseline v2.6.0 only | v2.6.0 → v2.7.0 in production since 19 Dec 09:10; rc failing; v2.7.1 Planned · 22 Dec |
| Shell description | "Start the Planning pipeline Epic from an idea or your own sources." | "Brief v1 is published. Decide what the For-you badge counts." | "Compare v2.6.0 with v2.7.0 in production." (shell.js still says "(projected)"; drop it in the next shell pass) |

State keys in `sample.js` (existing names and types are kept):
- `expiry` (string): the **chosen U12 counting unit**. It is empty until decided. Valid values are the option texts.
- `agreed` (bool): **U12 confirmed** by Engineering.
- `labelReviewed` (bool): the **"Open brief" → "Plan review" visual change was classified**. The review outcome is: an expected change, linked to #302, with a follow-up to rename the dashboard button.
- `baseline` is 'v2.6.0', `release` is 'v2.7.0' and `candidate` is 'v2.7.1-rc.1'. `briefVersion` is 0/1/2 and `published` is 0/1.
- Added keys: `product`, `epic`, `people`, `question`, `decision`, `phases`, and the task fields `owner`, `prs`, `phase`, `after`, `ref`.

## 13. Mapping from old case

| Old key / id / route | New key / id | Notes |
|---|---|---|
| `prd` (source) | `roadmap` | Planning doc |
| `mockup` (source) | `board` | Screenshot `ab-epic-board` |
| (none) | `finding` | New third source: agent finding |
| `expiry` (question route key and state) | `count` = U12; state `expiry` holds the chosen unit | |
| brief/v1 | brief/v1 (and v2 draft in delivery) | |
| D04 | D07 | Also new: D08, D09 |
| NC-41…NC-46 | OR-1…OR-6 (in order) | |
| `approval` (feature) | `for-you` | |
| `label` (feature) | `plan-review-label` | |
| `preferences` (feature) | `still-ok` | |
| PR-248 / #248 | PR-304 / #304 | Key traced PR |
| #241 | #301 | |
| #245, #246 | #305, #306 | #306 is missing from production |
| #251 | #311 | |
| #253 | #313 | |
| #250 (hotfix) | #309 | |
| #244 / #252 (revert pair) | #300 / #310 | |
| #247 (dependency change) | #307 | PPTX, platform |
| #254 | #312 | |
| a91c3e2 (unmatched commit) | 7d3f0b2 | |
| v1.6.0 | v2.5.0 | |
| v1.7.0 | v2.6.0 | baseline |
| v1.8.0 | v2.7.0 | current |
| v1.8.1-rc.1 | v2.7.1-rc.1 | candidate |
| `candidate` (route) | `candidate` | Now Agent Board's own rc readiness. The old SSL sample can be dropped |
| `ssl` (route) | alias → `candidate` / v2.7.1-rc.1 | Keep the key working |
| Notification Centre | Agent Board / Planning pipeline | |
| Old people names | You, Theo, Kai, Ines, Lena | |

**Capture mapping (old names → ab-\*)**

| Old capture | Replace with |
|---|---|
| `mail` | `ab-epic-board` |
| `inbox` | `ab-epic-board` |
| `review` | `ab-task-board` |
| `denied` | `ab-still-ok` (a changed-since-approval state; or "capture pending" if the meaning is role access → OR-6) |
| `regression` | `ab-epic-board` (controls at 41%) |
| `settings`, `prefs`, `saved` | `ab-change-card`, `ab-still-ok`, `ab-reapproved` (the still-ok sequence) |
| `old` | `ab-epic-board` (baseline "Open brief") |
| `home`, `disabled`, `off` | `ab-approved` / `ab-decision` as fits, otherwise "capture pending" |

The old captures stay on disk. Do not delete them, but do not show them in this case.

## 14. Captures (`apps/web/prototype/captures/ab-*.png`)

All were copied from `docs/demo/v2-0N-*.png`. They were captured on 2026-12-15 at `f8a6fdc`, before M1, on the Checkout demo fixture.

| File | Source | Shows |
|---|---|---|
| `ab-epic-board.png` | v2-01 | Epic board: "For you 3" badge, a Needs-you preview of 3 rows (2 Answer, 1 Confirm link), "3 open questions", the **"Open brief"** button, and the task map at 41% with Arrange/zoom controls bottom-right |
| `ab-task-board.png` | v2-02 | Task summary card "Card form UI": "OPEN · BLOCKS APPROVAL" and approval slots |
| `ab-comment-pin.png` | v2-03 | A comment pinned on a component opens a thread |
| `ab-change-card.png` | v2-04 | An agent change card with a diff |
| `ab-decision.png` | v2-05 | A decision added to the summary |
| `ab-approved.png` | v2-06 | Task approved |
| `ab-still-ok.png` | v2-07 | "Changed since … approved", a diff and **Still OK** |
| `ab-reapproved.png` | v2-08 | Approved again by both approvers |

- The v1 demo captures (`docs/demo/01–09`) were deliberately **not** copied: they show a real person's name in toasts and agent pills.
- No screenshot of the v2.7.0 UI exists. Use "capture pending".

## 15. Illustrative items (invented; not claimed as real)

- Release tags v2.2.0 through v2.7.1-rc.1, and every date after 18 Dec 2026 (see the §10 timeline). The repo has no tags.
- All PR numbers #300–#313 and their states, owners and titles.
- Commit `7d3f0b2`.
- Deploy records: production v2.7.0, the missing #306, hotfix #309 and the failed rc.
- Decision ids D07–D09 and uncertainty U12. The real U table ends at U11; real owner decisions are numbered 1–6.
- Task ids OR-1…OR-6, their owners and statuses. The roadmap's real task contracts are T0.1–T6.1.
- People: You, Theo, Kai, Ines, Lena.
- The "15-action fixture" result (#311 fixture run, 19 Dec).
- The "mark as read" attempt (#300/#310). D08 itself follows the product vision.

### Added by view workers during the rewrite (also illustrative)
- **Task map:** story points (3, OR-4 = 5), branch names (`theo/or-1-full-needs-you` …), merge SHAs (`301a9f2`, `304c8b1`, `305e1d4`, `306b4e9`, `311f7c0`), example path `tests/e2e/v2-team.spec.ts`, seeded whiteboard pins and notes.
- **Feature map:** staging/production URLs (`staging.agent-board.example`, `agent-board.example`), comparison references (Chromium 131 · 1280×800 vs WebKit 18 · 390×844), ignore selector `[data-testid="sync-timestamp"]`, import file `v2-team-e2e-partial.json`.
- **Brief:** snapshot "19 Dec 10:42", v1 published "18 Dec 11:40", per-section reviewers (§4 Ines+Kai, §6 Lena, §7 Lena optional, §8 Theo), contradiction id CT1, question Q2 (dashboard button), seeded comments by Ines and Theo.
- **Workshop:** artifact authors, rehearsal slide captions, discussion threads (Theo/Kai on the `items.slice(0, max)` cut; Ines on "Plan review"), Theo's two findings, board revision 2, roadmap out-of-scope note, timestamps.
- **Plan map:** trade-off and effort lines per counting unit, "usability not measured" assumption, delivery-only risk on C3, D07–D09 agreed 18 Dec 15:00, "Extends T1.3" source lines.
- **Evolution:** merge/deploy dates (**superseded**: use the §10 timeline; v2.7.0 deployed 19 Dec 09:10, v2.7.1 Planned · 22 Dec), PR titles/authors for #300–#313, v2.6.0 notes (18 Dec) and amendment (proposed 19 Dec 10:42, Planned · 22 Dec), candidate change areas (For-you count #311, Agent queue #312, both Theo; Lena accepts the OR-6 risk), follow-up ids from OR-7, five change cards (completion states, @-mentions, mark-as-read added then reverted, workspaces, platform/API).
- **Story:** two seeded section proposals by Theo's agent with a comment from Lena.
- **Presentation:** speaker notes and Q&A prompts.

### Added in the UX-eval fix round (also illustrative)

- Evolution: exact merge times for #300–#312 within 18 Dec 16:00 – 19 Dec 08:40, except #311 at 19 Dec 10:00 and #312 at 19 Dec 10:05; commit `7d3f0b2` sits in the same window.
- Evolution: staging deploys of v2.6.0 (14:40) and v2.7.0 (19 Dec 08:50).
- For you counts pending agent proposals as actions, so the Delivery badge starts at 4 (U12 decision, the "Plan review" label review, and Theo's agent's 2 Story proposals). You has no Brief sections left to review in v2.
- Workshop artifact viewer route: `#workshop/<base>/a/<artifact>`.
