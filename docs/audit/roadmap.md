# agent-board · Planning pipeline roadmap (Plan Contract)

**Status:** proposed, for owner review. This is planning only: no code has changed.
**Based on:** [phase-8-audit.md](phase-8-audit.md) (revision `2fff5a2`, `build/v2`) and the owner's confirmed decisions 1–6 (2026-12-18).
**Format:** this roadmap is itself a Plan Contract (§1–§7). Each milestone's work is written as Task Contracts (§8).

**Corrections to the audit, found while writing this:**
- **Browser storage.** The audit said browser-only peers keep no local copy of the board. They do: browser peers store the board and their device key in IndexedDB (`apps/web/src/peer/browserPeer.ts:31, 70, 90`, `apps/web/src/peer/idb.ts:1`).
- **How a local tab's approval is signed.** A local browser tab (served by `watch`) has no key of its own. Its writes reach the CLI over the trusted WebSocket (`apps/cli/src/server.ts:93`) and are signed with the **CLI's** device key (`packages/sync/src/peer.ts:160` `autoSignV2`). That is the same key the person's agent's CLI uses. This is the core of the agent-approval weakness (see M3).

**Updated after c220ca8/e88f8c4:** Two commits landed on `build/v2` after the audit (`2fff5a2`):
- `c220ca8` added an optional `## Delivery` section on `summary.md` (`Summary.delivery`, outside `summaryHash` so delivery updates keep approvals) with key-value lines (`Status`, `Milestone`, `Linear`, `PR`, `Staging`, `Production`, `Next`), rendered as card status pills, Linear/PR chips, S/P environment dots, a summary Delivery block, and dashboard delivery + per-milestone bars; plus optional `## Status` and `## Environments` sections on `epic.md` and the brief drawer.
- `e88f8c4` added `## Storylines` on `epic.md` and storyline boxes on the epic map (tasks join via `Storyline: KEY · Title` in `## Delivery`, with "X of N done" progress per box).
M0's history covers these new summary and epic fields, and M6 (T6.1) below is adjusted to build on `## Delivery`, epic `## Status` / `## Environments`, and storyline progress instead of duplicating them.

**Relative size unit.** **A** = the attachments feature: one new record kind through model, sync, CLI mirror and web, with tests. It was one commit, `4fd4d9e`, 28 files, +2,287 lines. Sizes:

| Size | Meaning |
|---|---|
| **S** | well under 0.3 A |
| **M** | about 0.5 A |
| **L** | about 1 A |
| **XL** | more than 1 A, or unknown |

---

## 1. Intention

Teams lose time and rework because product intent, technical approach and open uncertainty are not agreed before work starts, and are not visible when they change. agent-board already gets people and agents working on one live board. It does not yet hold an agreed plan, show what kind of uncertainty is open, or explain what changed since the last agreement.

## 2. Outcome

These must be observable at the end of the roadmap (M5). The dogfood epic checks them on agent-board's own development.
1. An epic carries a Plan Contract that product **and** engineering have approved, and its earlier agreed versions stay readable.
2. Every task carries a Task Contract. Engineering approves it, and product approves too when the task changes product expectations.
3. Every open uncertainty is blocking, accepted or delegated. Only blocking uncertainty stops approval.
4. Planning content shows its kind (fact, requirement, decision, inference) and, where there is one, its source.
5. Agents cannot produce an approval or any other human-only record through the CLI, the files they write, or the local board connection.
6. A change to an agreed contract is assessed by an agent and confirmed by a person. A non-material change keeps the approvals. A material one asks the affected approvers to revalidate.
7. Anyone can take a shared, immutable snapshot, see what changed since it, and generate a report from the current state or from any snapshot.

## 3. Context

- **What exists today.** The v2 board is serverless and peer-to-peer: one Yjs doc per epic; signed versions, claims, approvals and leases; an on-demand agent queue; per-task approval by one engineer; Still OK after any change (audit §1–§2).
- **What it lacks.** No Plan Contract, no history for agreements, binary questions, no provenance, no snapshots or reports, and only five record kinds are checked on receipt (audit §1, matrix).
- **Owner decisions 1–6 (2026-12-18):**
  1. Extend the existing Epic; do not add a Plan entity.
  2. Product and engineering approve the plan. Engineering approves tasks, and product too when a task changes product expectations. Agents never approve, and this is enforced in code.
  3. Uncertainty is blocking, accepted or delegated, classified by the responsible side. Agents give a second opinion.
  4. An agent assesses materiality and a person confirms it. Non-material changes keep approvals. Every change is kept in history.
  5. History is automatic. Snapshots are manual, immutable and shared. Reports come from the current state or from a snapshot.
  6. Pilot by dogfooding.
- **Constraints:** preserve the architecture and the agent harness (CLI + `wait`/`reply` + mirrored files). Each milestone is an incremental release, not the whole MVP.

## 4. Scope

**In:**
- Plan Contract on the Epic and the brief.
- Dual plan approval.
- Append-only agreement history.
- Minimal provenance tags.
- Uncertainty classes.
- Task Contract sections, plus a flag for tasks that change product expectations.
- Planning readiness and execution readiness shown separately.
- Human-only enforcement for approvals and other human-only records.
- Manual snapshots, a "what changed" view, and on-demand reports.
- Agent materiality assessment with human confirmation.
- Minimal execution states with manual evidence links.

**Out (deferred):**
- External participants beyond the owner's own team.
- Linear and GitHub integration (manual URLs only).
- Event-driven agents.
- Automatic snapshots.
- Owner role.
- Shared freeform canvas.
- Typed extraction pipeline (Claim/Source objects).
- Cross-epic references.
- Rewrites of sync, storage or the CLI.

## 5. Approach

- **Additive, schema-tolerant changes.** Every new field is optional, so older boards load unchanged. The repo already works this way: `Task.deprecated?` (`packages/model/src/v2/types.ts:46`), `Summary.short?` (`types.ts:172`).
- **Agents write markdown; parsers fill the records.** Agents keep writing `epic.md` and `summary.md`. New sections are parsed with the existing `present` flags, so a missing section never wipes data (`apps/cli/src/v2/attribute.ts:523-530`).
- **Reuse the approval pattern.** Pin a content hash, sign it, derive validity (`packages/model/src/v2/rules/approval.ts:16-25`, `packages/sync/src/v2-guard.ts:113-116`). Plan approval reuses it with an epic target.
- **Reuse "agent proposes, person confirms".** It already exists for proposals and suggested answers (`types.ts:150, 158-164`). Agent second opinions and materiality assessments are suggestion messages that a person accepts.
- **History before semantics.** Agreement history (M0) comes first, because diffs, snapshots, reports and materiality all need it.
- **Dogfood as early as possible.** Start after M1; M2–M6 are then planned on the board itself.

## 6. Uncertainty

Only items that would materially change the plan are listed. "Who" means the side that classifies and decides, per decision 3.

| # | Uncertainty | Class | Who decides | Affects | Recommendation |
|---|---|---|---|---|---|
| U1 | **How strong human-only enforcement must be.** An agent runs on the same laptop with the person's rights, so it can read the CLI key file and, in principle, drive a browser. Options: (a) a key kept in the browser as non-extractable WebCrypto plus a user gesture, (b) refuse human-only writes from the CLI and agent channels only. | **Blocking** for M3 design | Engineering | T3.1 size and design | (a). Document a local agent driving a real browser as an accepted residual risk. |
| U2 | **Who sets "this task changes product expectations",** and what the default is. | **Blocking** for T2.4 | Product | When product approval is required | Product or engineering sets it, and the agent suggests it. Default: not set, but a task with a product-addressed question or a decision made by product sets it automatically. |
| U3 | **Area of responsibility for classifying a question.** Is it the side the question is addressed to (a person addressee → that person's side)? Who classifies an unaddressed question? | **Blocking** for T2.1 | Product | Permission rules | The addressed side classifies. An unaddressed question can be classified by product or engineering. |
| U4 | **Materiality semantics.** (a) Whether an approval is valid between a change and the human's materiality confirmation. (b) Which agreements are "affected": the same task, the plan, downstream linked tasks. | **Blocking** for M5 | Product + engineering | Status rules and revalidation scope | (a) It is "pending": not counted as approved, and one click to confirm. (b) The same contract always; the plan when a task's scope changes; downstream tasks get a notice, not a reset. |
| U5 | **Doc size growth** from history and snapshots in one Y.Doc. | Accepted | Engineering | Performance on long epics | Snapshots refer to attachment ids and never copy content. Measure doc size during dogfood. |
| U6 | **Every edit resets plan and task approvals until M5** (today's rule). | Accepted | Product + engineering | Friction during dogfood | Keep Still OK with diffs (M0) until M5. |
| U7 | **No agent-approval enforcement during early dogfood (M1–M2).** | Accepted (owner's team only) | Product + engineering, to confirm | Trust in approvals during the pilot | The agent prompt rule plus no CLI approve command (`apps/cli/src/index.ts:338-349`). M3 lands before anyone else joins. |
| U8 | **Format of the delivery period** (free text vs start/end dates). | Delegated | Engineering | T1.1 only | Optional start/end dates plus free text. |
| U9 | **Markdown syntax for provenance tags.** | Delegated | Engineering | T1.2 only | A leading tag `[fact]`, `[req]`, `[decision]`, `[inference]` and a trailing `(source: …)`. |
| U10 | **Migrating existing `Summary.open` strings** into classified uncertainty. | Delegated | Engineering | T2.1 only | Show them as unclassified, which counts as blocking, and let a person classify them. |
| U11 | **Owner role.** | Accepted (deferred by owner) | — | The commitment fields | A free-text "responsible" line in the commitment section, with no permissions attached. |

## 7. Commitment

- **Owner:** TBD (decision pending; there is no Owner role in the product yet, U11).
- **Approvals of this roadmap:** product and engineering, per decision 2.
- **Delivery period:** the first period covers M0–M1 (ends when dogfood starts). Later periods are set on the board.
- **Relative size by milestone:**

| Milestone | Size |
|---|---|
| M0 | M |
| M1 | L |
| M2 | L |
| M3 | L–XL (depends on U1) |
| M4 | L |
| M5 | L |
| M6 | M |

**Success criteria:** the outcomes in §2, checked on the dogfood epic, plus the §10 measures.

---

## Milestones at a glance

```mermaid
flowchart LR
  M0["M0 History + authorship"] --> M1["M1 Plan Contract + dual approval<br/><b>dogfood starts</b>"]
  M1 --> M2["M2 Uncertainty + Task Contract"]
  M1 --> M3["M3 Human-only enforcement<br/>(before wider adoption)"]
  M0 --> M4["M4 Snapshots + reports"]
  M1 --> M4
  M2 --> M5["M5 Material change + revalidation"]
  M3 --> M5
  M4 --> M5
  M2 --> M6["M6 Execution readiness + tracking"]
```

| Milestone | Depends on | Expected outcome | Main risk |
|---|---|---|---|
| **M0** History and authorship | — | Earlier summaries, briefs and approvals are readable. Still OK shows summary diffs. Agent vs person authorship is recorded. | Doc growth (U5) |
| **M1** Plan Contract + dual approval | M0 | The epic is an agreed plan. **This is the minimum for dogfooding.** | Plan resets are noisy until M5 (U6) |
| **M2** Uncertainty + Task Contract | M1 | Accepted and delegated uncertainty stops blocking. Tasks are contracts, and product approves when needed. | U2, U3 |
| **M3** Human-only enforcement | M1 (parallel with M2) | Agents cannot approve, classify, decide or confirm through any agent-board channel. | U1 |
| **M4** Snapshots + reports | M0, M1 | Shared immutable snapshots, a "what changed" view, and reports from the current state or a snapshot. | Report quality depends on the agent |
| **M5** Material change | M2, M3, M4 | Non-material edits keep approvals. Material edits revalidate only the affected agreements. | U4; the most semantic change to the approval rules |
| **M6** Execution readiness + tracking | M2 | "Agreed" and "ready to start" are separate. Done is backed by an evidence link. | Scope creep toward project management |

**Why this order:**
- M1 is the smallest step that lets agent-board's own plan live on the board.
- M3 has to land before wider adoption, but not before dogfood within the owner's team (U7).
- Snapshots and reports (M4) come before materiality (M5). They are simpler, useful in the pilot right away, and the pilot then shows how noisy today's resets really are before the hardest rule change.

### Dogfood mapping (starts after M1)

| Board element | What it holds |
|---|---|
| **Epic** | "Planning pipeline" |
| **Brief, Plan Contract sections** | §1–§7 of this document |
| **Brief attachments** | `phase-8-audit.md` and this roadmap (markdown, under 1 MB) |
| **Tasks** | One per Task Contract in M2–M6 (§8). Their "must be done before" links follow the milestone graph. |
| **Uncertainty** | U1–U11 become question threads, addressed to the side that decides. Until M2 lands, every one of them blocks (U10). |
| **Agents** | Agents of the owner's team work through the existing `wait`/`reply` loop. Code changes happen in separate worktrees, as the agent prompt already allows (`packages/model/src/v2/agent-prompt.ts:107`). |
| **People** | Owner's team only, until M3 is done. |

---

## 8. Task Contracts

Each task has the same fields: **objective**, **context**, **deliverable**, **boundaries**, **acceptance criteria**, and **commitment/size**. Responsibility for every task is TBD.

**Product validation:** marked **[P]** where decision 2 applies, that is, where the task introduces or changes product expectations (it changes what users see or what the rules mean). Every task needs engineering approval.

All tasks share these rules:
- Unit tests come first, following the repo's red → green → commit rule (`docs/plan/v2.md` "Global Constraints").
- `pnpm -r test` stays green.
- Older boards load unchanged.
- `docs/v2-brief.md` is updated where the behaviour changes.

### M0 · History and authorship

**T0.1 · Append-only history for summaries, the brief and approvals**
- **Objective:** keep every earlier version of the agreements, so diffs, snapshots and materiality are possible.
- **Context:**
  - `setSummary` overwrites the record (`packages/model/src/v2/writes.ts:496-511`).
  - Each approval slot is a single key (`packages/model/src/v2/maps.ts:24`, `writes.ts:527-545`).
  - Epic fields are set in place (`apps/cli/src/v2/attribute.ts:451-457`).
  - Components already keep a `prev` chain (`types.ts:85-103`).
- **Deliverable:**
  - A history map with `prev`-linked, immutable entries for summaries, epic/plan fields and approvals, written in the same transaction as each change.
  - A `readEpic` accessor for history.
  - Still OK shows a summary diff in place of "The summary changed." (`apps/web/src/v2/task/SummaryPanel.tsx:328`).
- **Boundaries:**
  - No UI to browse history yet, beyond the Still OK diff.
  - Messages, layout and seen state are not versioned.
- **Acceptance:**
  - After 3 summary edits, all 3 earlier versions can be read.
  - The approver sees a field-level summary diff.
  - Concurrent edits keep both entries.
  - Older docs with no history still load.
- **Size:** M. **[P]** because the Still OK display changes.

**T0.2 · Record agent vs person authorship on agreements**
- **Objective:** say who really wrote planning content, as the base for provenance.
- **Context:**
  - `Summary` has no `byAgent` field (`types.ts:166-184`).
  - The CLI stores agent writes under the person's name (`attribute.ts:533-540`, `me.byAgent ?? true` at `attribute.ts:420`).
- **Deliverable:**
  - `byAgent` on summary and brief history entries.
  - The summary header shows "Draft by X's agent" or "Edited by X".
- **Boundaries:** item-level provenance is in T1.2.
- **Acceptance:**
  - A summary written by an agent file is marked `byAgent: true`.
  - An edit in the web form is marked `false`.
  - Older summaries load with the field absent.
- **Size:** S.

**T0.3 · Align the docs with decision 2**
- **Objective:** remove the conflicting approval rules from the docs.
- **Context:** `docs/how-we-work.md:54, 70` and `docs/why.md:52` say both sides approve each task, while the code needs engineering only (`packages/model/src/v2/rules/status.ts:28-34`).
- **Deliverable:** updated `how-we-work.md`, `why.md` and `README.md` stating decision 2: plan needs product + engineering; a task needs engineering, plus product when it changes expectations.
- **Boundaries:** docs only.
- **Acceptance:** no doc contradicts decision 2; the product side reviews the wording.
- **Size:** S. **[P]**

**T0.4 · Authorization investigation (spike, write-up only)**
- **Objective:** turn the audit's authorization findings into a concrete design for M3, before deciding U1.
- **Context:**
  - Only 5 record kinds are checked on receipt (`packages/sync/src/v2-guard.ts:21, 185-243`).
  - Local tabs are trusted (`apps/cli/src/server.ts:93`) and signed with the CLI key (`packages/sync/src/peer.ts:160`).
  - Device kinds `cli`/`browser` already exist (`packages/sync/src/board-maps.ts:9`).
  - Browser keys live in IndexedDB (`apps/web/src/peer/browserPeer.ts:56-66`).
- **Deliverable:**
  - `docs/audit/authorization.md`: a list of every human-only write and the channels that can produce it, a threat model, options for U1 with costs, and a recommendation.
  - Failing tests that reproduce each gap, kept on a branch and not merged.
- **Boundaries:** no fixes.
- **Acceptance:**
  - Every write helper in `writes.ts` is classified as human-only, agent-allowed or any.
  - Engineering decides U1 from the write-up.
- **Size:** S–M.

### M1 · Plan Contract and dual approval (minimum for dogfooding)

**T1.1 · Plan Contract sections on the Epic and in `epic.md`**
- **Objective:** make the epic a single plan with a scoped delivery period (decision 1).
- **Context:**
  - `Epic` has `problem`, `goal`, `limits` and `customerVoice` (`types.ts:20-27`).
  - `epic.md` is parsed for Problem/Goal/Limits (`packages/formats/src/v2/epic.ts`, `attribute.ts:430-460`).
  - The agent prompt documents the file (`agent-prompt.ts:76`).
- **Deliverable:**
  - Optional fields and `epic.md` sections:
    - Intention (= Problem)
    - Outcome (= Goal) and Success criteria
    - Context
    - Scope in / Scope out (Limits shown as Scope out)
    - Approach
    - Uncertainty (links to question threads)
    - Commitment (delivery period, responsible: free text)
  - Parser, mirror and agent prompt updates.
  - Brief drawer sections to view and edit them.
  - A plan checklist that shows empty dimensions (deterministic; no agent needed).
- **Boundaries:**
  - No new entity.
  - "Not applicable" is a value with a reason.
  - Customer voice is unchanged.
- **Acceptance:**
  - An agent writes all sections and the board shows them.
  - Removing a section from the file keeps the board value.
  - A v2 board from before this change shows its Problem/Goal/Limits under the new headings.
  - Each edit lands in T0.1 history.
- **Size:** M. **[P]**

**T1.2 · Minimal provenance tags**
- **Objective:** tell authoritative facts, requirements, decisions and agent inferences apart, early and cheaply.
- **Context:**
  - Today summary and brief items are plain strings (`types.ts:174-176`).
  - Attachments are the only sources stored on the board (`types.ts:222-239`).
  - Threads are referenced by number.
- **Deliverable:**
  - List items in Plan Contract and summary sections may carry a kind (`fact | requirement | decision | inference`) and an optional source: an attachment name, `thread #n`, or a URL (syntax per U9).
  - Items an agent writes with no kind are stored as `inference`.
  - A person can change the kind.
  - Kind chips and source links in the UI.
  - The agent prompt asks for tags and sources.
- **Boundaries:**
  - No Claim/Source objects.
  - No extraction pipeline.
  - No validation that a source supports the claim.
- **Acceptance:**
  - Tagged items round-trip file → board → file.
  - Untagged agent items show "inference".
  - A source naming an attachment opens it.
  - Only a person can change an item to `fact` or `decision`. The CLI refuses an agent file that does it, with a put-back.
- **Size:** M. **[P]** because users see the new kinds.

**T1.3 · Plan approval by product and engineering**
- **Objective:** apply decision 2 at the plan level.
- **Context:**
  - Today's approval pins a hash and heads and is signed and checked (`writes.ts:527-545`, `v2-guard.ts:113-116, 227-231`, `rules/approval.ts:16-25`).
  - Approval slots are keyed by task and side (`maps.ts:24`).
- **Deliverable:**
  - Approval slots with target `epic` for product and engineering, pinned to a hash of the Plan Contract fields only (not the customer voice or attachments).
  - Plan status: drafting / in review / agreed.
  - Still OK with a diff from T0.1.
  - The epic top bar and dashboard show plan status.
  - Needs you asks both sides.
- **Boundaries:**
  - Task approval rules are unchanged here (T2.4).
  - Any change still resets the approvals until M5 (U6).
- **Acceptance:**
  - Agreed only with both valid approvals.
  - An edit to Approach makes both stale.
  - An edit to customer voice does not.
  - Sales cannot approve.
  - A forged remote approval is refused by the guard.
- **Size:** M. **[P]**

**T1.4 · Planning readiness shown separately from task approval**
- **Objective:** start separating planning readiness (decision feedback) at the epic level.
- **Context:** the epic has no status today, and "epic done" means every task is approved (`docs/v2-brief.md` §4).
- **Deliverable:**
  - The dashboard shows "Plan: agreed / in review / drafting" separately from the task approval count.
  - Splitting into tasks is not blocked, but the proposal card warns when the plan is not agreed.
- **Boundaries:** no hard gate (keeps the work flowing).
- **Acceptance:** the plan status and the task counts show independently, and the warning shows before the plan is agreed.
- **Size:** S. **[P]**

### M2 · Uncertainty and Task Contracts

**T2.1 · Uncertainty classes on question threads**
- **Objective:** apply decision 3.
- **Context:**
  - Every unresolved question blocks (`rules/status.ts:36-42, 80, 110-115`).
  - `Summary.open` shows under "blocks approval" but does not block (`SummaryPanel.tsx:215-239`).
  - The addressee field already exists (`types.ts:18, 129`).
- **Deliverable:**
  - `class: blocking | accepted | delegated` on question threads (absent = unclassified = blocking).
  - Accepted and delegated items need a note: the handling for accepted, the scope for delegated.
  - Only blocking items count in status, in Needs you "answer", and in the open-question stats.
  - The summary and Plan Contract list all three groups.
  - `Summary.open` strings are shown as unclassified (U10).
  - Permission: the responsible side classifies (U3) through a new `can('classify-question')`.
- **Boundaries:** applies to question threads only, with no new object.
- **Acceptance:**
  - Accepting a question unblocks approval.
  - Engineering cannot classify a question addressed to product (per U3).
  - Map card counts still add up to the stat.
- **Size:** M. **[P]**

**T2.2 · Agent second opinion on uncertainty**
- **Objective:** agents point out overlooked consequences (decision 3) without deciding anything.
- **Context:** suggestion messages exist (`types.ts:150`; accepted through a signed `suggestion-accepted`, `v2-guard.ts:237-242`). Agents may suggest (`packages/model/src/v2/rules/permissions.ts:69-80`).
- **Deliverable:**
  - A "Second opinion" action on a question, sent to the claimer's or the viewer's agent.
  - The agent replies with a suggestion message giving its proposed class and consequences.
  - A person accepts it, which applies the class, or ignores it.
  - Agent prompt guidance.
- **Boundaries:** no automatic classification, and no event-driven triggering.
- **Acceptance:** the suggestion shows as from the agent, and accepting it sets the class with the person as the decider.
- **Size:** S.

**T2.3 · Task Contract sections in `summary.md`**
- **Objective:** make the summary a Task Contract.
- **Context:**
  - The summary has short, goal, decided, open, doneWhen and size (`types.ts:166-184`).
  - The parser is `packages/formats/src/v2/summary.ts`; the prompt is `agent-prompt.ts:79`.
  - Who gave the size is not recorded.
- **Deliverable:**
  - Optional sections:
    - Context (references to Plan Contract sections, attachments and threads, never copies)
    - Deliverable
    - In scope / Out of scope
    - Constraints and dependencies
    - Size with who gave it
    - Responsible (free text, U11)
  - Provenance tags as in T1.2.
  - Panel and prompt updates.
- **Boundaries:** no implementation prescription fields.
- **Acceptance:** the sections round-trip; a reference to "Plan › Approach" links to it; older summaries load.
- **Size:** M. **[P]**

**T2.4 · Product approval when a task changes product expectations**
- **Objective:** apply the conditional product approval in decision 2.
- **Context:** `approvalRequired` covers engineering only (`rules/status.ts:28-34`), and the status rule is at `status.ts:77-85`.
- **Deliverable:**
  - A `productExpectations` flag on the task, set per U2. The agent can suggest it.
  - When the flag is set, product approval is required in status, on the card and in Needs you.
- **Boundaries:** no other approval roles.
- **Acceptance:**
  - A flagged task stays in review until product approves.
  - An unflagged task behaves as today.
  - The flag change is recorded in history.
- **Size:** S. **[P]**

### M3 · Human-only enforcement (before wider adoption)

**T3.1 · Human-only records need a human-device signature**
- **Objective:** agents never approve on behalf of humans, enforced in code (decision 2).
- **Context:**
  - The CLI key signs local tab writes (`peer.ts:160`, `server.ts:93`).
  - The rule is prompt-only today (`agent-prompt.ts:116`).
  - Device `kind` exists (`board-maps.ts:9`).
- **Deliverable:** the U1 design. If (a):
  - The local tab gets its own browser key (non-extractable) and registers it as a `browser` device of the person, approved by the CLI.
  - Human-only kinds are signed by a browser key after a user gesture, and the guard refuses them from `cli` devices:
    - task and plan approvals
    - classification
    - decision marking
    - link confirm
    - Use this
    - materiality confirmation (M5)
  - The CLI WebSocket refuses human-only writes that are not signed by a browser key.
- **Boundaries:**
  - Does not defend against a local agent driving a real browser (documented residual risk).
- **Acceptance:**
  - Tests: an approval written through the CLI, the agent's files or a raw WebSocket client is refused on every copy.
  - The same approval from a browser tab is accepted.
  - Existing boards keep their old approvals.
- **Size:** L–XL. **[P]** only if users see a new step.

**T3.2 · Check currently unsigned writes on receipt**
- **Objective:** close the gap where a modified member client can mark decisions, confirm links or edit summaries outside its permissions.
- **Context:** the guard covers version, claim, approval, lease and suggestion-accepted only (`v2-guard.ts:21`). `can()` holds the rules (`permissions.ts:64-184`).
- **Deliverable:** receipt-time checks using `can()` for the thread type/decision/class, link confirm, proposal use, summary and Plan Contract edits, and deprecation.
- **Boundaries:** messages and layout stay open to any member.
- **Acceptance:** in `v2-guard.test.ts`, a sales member's forged decision or link confirm is reverted on peers.
- **Size:** M–L.

### M4 · Snapshots and reports

**T4.1 · Manual, immutable, shared snapshots**
- **Objective:** apply decision 5.
- **Context:** T0.1 history; `readEpic` (`maps.ts:117`); attachments (`types.ts:222-239`).
- **Deliverable:**
  - A **Snapshot** action (product or engineering) that writes a write-once record: name, by, at, and the plan, summary and approval history ids, statuses, and classified uncertainty. Attachments are referenced by id (U5).
  - A snapshot list on the epic.
  - Read-only snapshot view.
  - The guard refuses changes to an existing snapshot.
- **Boundaries:** no automatic or scheduled snapshots, and no deletion.
- **Acceptance:**
  - A snapshot taken before an edit still shows the old plan.
  - A peer modifying a snapshot is refused.
  - It syncs to browser-only peers.
- **Size:** M. **[P]**

**T4.2 · "What changed" view**
- **Objective:** show material and recent changes since a snapshot or since the viewer's last visit.
- **Context:**
  - `catchUp()` exists but nothing calls it (`packages/model/src/v2/rules/needs-you.ts:128`).
  - The `seen` map (`types.ts:263-264`).
- **Deliverable:**
  - An epic panel showing changes since: my last visit, or snapshot X. It covers plan field diffs, summary diffs, new decisions, class changes and approvals.
  - `catchUp` extended to read T0.1 history.
- **Boundaries:** no impact analysis yet (M5).
- **Acceptance:** after the edits since a snapshot, the panel lists exactly those, newest first, each linking to its diff.
- **Size:** M. **[P]**

**T4.3 · On-demand report from current state or a snapshot**
- **Objective:** a readable overview built from the same knowledge as the plan (decision 5).
- **Context:**
  - The epic chat request path (`apps/cli/src/v2/wait-v2.ts:392-398` `split-request` pattern).
  - The mirror (`apps/cli/src/v2/mirror.ts`).
- **Deliverable:**
  - A "Write report" request with a choice of Current or Snapshot X.
  - The CLI mirrors a read-only `context.md` (or `snapshots/<id>.md`) with plan, tasks, decisions, uncertainty and changes. Attachments are labelled untrusted source material.
  - The agent writes `report.md` in the handover's 7-part structure, stored as an epic attachment named after its basis.
- **Boundaries:**
  - The report never changes commitments.
  - No scheduling and no slide output.
- **Acceptance:**
  - A report from a snapshot cites only snapshot content.
  - A report request from sales is refused.
  - The report shows its basis and time.
- **Size:** M.

### M5 · Material change and scoped revalidation

**T5.1 · Agent materiality assessment, human confirmation**
- **Objective:** apply decision 4.
- **Context:**
  - Today any hash change invalidates approvals (`rules/approval.ts:16-25`).
  - The Still OK UI (`SummaryPanel.tsx:282-340`).
  - T0.1 history and T2.2 suggestions.
- **Deliverable:**
  - A change to an agreed contract (plan or task) creates a pending-review state (semantics per U4a).
  - An agent request produces a suggestion: material or not, why, and the affected agreements.
  - A person on an approving side confirms. Non-material: approvals carry over to the new hash, recorded in history. Material: the affected approvals go stale, with a diff and Still OK.
  - Downstream linked tasks get a notice (U4b).
- **Boundaries:**
  - No automatic agent triggering (the person or the CLI queues the request).
  - Components keep today's rule unless U4 says otherwise.
- **Acceptance:**
  - A typo confirmed non-material keeps both plan approvals, and history shows who confirmed it.
  - A scope change confirmed material resets them.
  - An agent cannot confirm (M3).
- **Size:** L. **[P]**

### M6 · Execution readiness and tracking

**T6.1 · Ready to start and execution states** *(Updated after c220ca8/e88f8c4)*
- **Objective:** separate execution readiness from planning agreement, and give the existing delivery tracking human-only state transitions and Done verification.
- **Context:**
  - `TaskStatus` stops at approved (`types.ts:16`); the derived status is in `rules/status.ts`.
  - `c220ca8` and `e88f8c4` already provide `Summary.delivery` (`Status`, `Milestone`, `Linear`, `PR`, `Staging`, `Production`, `Next`, `Storyline`), card status pills, Linear/PR chips, S/P env dots, dashboard delivery + per-milestone bars, epic `## Status` / `## Environments`, and storyline "X of N done" boxes — currently written as free text in `summary.md`.
- **Deliverable:**
  - Build on `Summary.delivery` and the existing delivery UI rather than adding a second status or link system:
    - After approval: **Ready to start** (blocking dependencies approved, and an engineer confirms readiness), then In progress, Done (every Done-when item ticked, backed by the existing `PR` / `Linear` links in `## Delivery`), Verified.
    - Reopen goes back to In review.
    - Keep the dashboard's planning readiness counts clearly separated from the existing delivery/execution bars.
- **Boundaries:**
  - No Linear or GitHub API.
  - No duplicate delivery status, PR/Linear link fields, or dashboard bars beyond what `c220ca8`/`e88f8c4` provide.
  - No assignment workflow beyond the free-text Responsible field.
- **Acceptance:**
  - Execution state transitions (Ready to start, Done, Verified, Reopen) are derived or set by people only, and sync with `Summary.delivery` / the existing card and dashboard delivery views.
  - Done needs every Done-when item ticked.
  - The dashboard shows execution and planning counts separately.
- **Size:** S–M (reduced from M by `c220ca8`/`e88f8c4`). **[P]**

---

## 9. Deferred, with the trigger that would bring it back

| Item | Trigger |
|---|---|
| External participants | M3 is done and the dogfood has proved its value |
| Linear / GitHub APIs | Manual links in M6 are the bottleneck in the pilot |
| Event-driven agents | On-demand requests are measurably the slow step |
| Automatic snapshots | Manual snapshots are forgotten in the pilot |
| Owner role | The owner decides priority or resources need to be on the board |
| Shared drawings / epic canvas | The dogfood shows that people sketch outside the board |
| Claim/Source extraction | T1.2 tags prove too coarse |

## 10. Verification and evaluation

- **Per task:** the acceptance criteria above, as unit tests in model/formats/sync/CLI/web.
- **Per milestone:** an extended `apps/web/e2e/v2-team.e2e.ts` run outside the sandbox. Playwright was not run during this audit.
- **Dogfood measures, starting at M1:**
  - Time for a newcomer to state the plan's intention, current state and next action.
  - Plan and task approval resets per real change, and how many were noise (the baseline for M5).
  - Questions raised after approval.
  - Time from a material change to all affected approvers revalidating.
- Thresholds are set by the owner after two weeks of baseline.
