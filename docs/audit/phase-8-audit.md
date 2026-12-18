# Phase 8 · Architecture and capability audit of agent-board

**Inspected:** `build/v2` at `2fff5a200ecc48eaace5f493467ba8da29de2554` ("merge: v2 attachments on brief/summary and prev/next in opened views"), on audit branch `bb/phase-8-read-only-audit-of-agent-board-thr_cfp8mr23du`. The working tree was clean (no uncommitted changes). This audit changed no code, tests, docs or config. This file is its only output.

**Scope:** v2 only (`packages/model/src/v2`, `packages/sync`, `apps/cli/src/v2`, `apps/web/src/v2`, `packages/formats/src/v2`). v1 code (`apps/web/src/canvas`, `apps/web/src/board`, `packages/model/src/*.ts` outside `v2`) still ships, but new boards always start as v2 (`apps/cli/src/store.ts:34`). I did not audit v1 in depth.

**Labels used:** **Implemented** · **Partial** · **Documented only** (in the docs but not in code) · **Not found** (searched, nothing found, which does not prove absence) · **Unknown**.

**Test results**

| Package | Result | Notes |
|---|---|---|
| `packages/formats` | 31/31 pass | |
| `packages/model` | 180/180 pass | |
| `packages/sync` | 92/93 on the full run | `trystero-node.test.ts` "three peers, A-C blocked" timed out on the full run and passed 3/3 when rerun alone. It uses real WebRTC on a local relay, so it is load or sandbox sensitive (flaky, not broken). |
| `apps/cli` | 127/127 pass | |
| `apps/web` (vitest) | 295/295 pass | Needed `--configLoader runner`, because the sandbox blocks Vite's temp config file. |
| Playwright e2e (`apps/web/e2e/*.e2e.ts`, including `v2-team.e2e.ts`) | **Not run** | The repo says to run them outside the sandbox (`docs/plan/v2.md` "Global Constraints"). |

How the tests were run: `pnpm install` in this worktree failed inside the sandbox (EPERM on a `.idea/` folder inside a package tarball). So the unit tests ran with `vitest run --cache=false` in the main checkout, which was at the **same commit** (2fff5a2) and clean. The sandbox was never disabled.

---

## 1. Executive summary

**Verified starting point.** agent-board v2 works as a serverless, peer-to-peer planning board. Its parts:
- One Yjs document per epic, replicated by every member's CLI over WebRTC (Trystero with Nostr discovery) and served to local browser tabs.
- Signed device membership, with a 3-digit join code and revocation.
- Epic brief → agent proposal → tasks with confirmed "must be done before" links.
- Task boards with components (HTML, Mermaid, markdown). Each component keeps a signed, undoable version chain.
- Comment threads with a single claimer, a per-agent request queue (`wait` / `queue` / `working` / `reply`), and Question/Decision thread types.
- A task summary, approved by one engineer, with approvals invalidated by hash and a "Still OK" re-approval.

It is coherent, well tested at unit level, and its rules are pure functions in one place (`packages/model/src/v2/rules`). **Preserve the substrate.** The gaps are in what the planning objects mean, not in the infrastructure.

**What the parent's quick mapping got right, and the corrections:**
- **Confirmed:** brief ≈ partial Plan Contract. Summary ≈ partial Task Contract. 1 engineering approval + 0 open questions + approved blockers. Still OK after edits. Every open Question blocks approval, with no accepted or delegated type. Dashboard shows execution counts only. On-demand agents via wait/queue/reply. Attachments were just added. No Linear or GitHub code.
- **Correction 1 (canvas):** the v2 *task* board is an Excalidraw canvas (`apps/web/src/v2/task/TaskCanvas.tsx:2`), but only component boxes are saved to the board. There is no map for drawings in `V2_MAPS` (`packages/model/src/v2/maps.ts:6`). The epic map is a custom canvas, not Excalidraw, even though `docs/v2-brief.md` (line 5) says both boards are Excalidraw. So freeform thinking is not shared anywhere in v2.
- **Correction 2 (what changed):** the model already has a "catch-up" function (`catchUp()`, `packages/model/src/v2/rules/needs-you.ts:128`): what needs you plus what changed per task since a time. **Nothing in the web app or CLI calls it** (only its tests do). That is the nearest seed for a "what changed" view.

**Biggest blockers for the target vertical slice (handover §9):**
1. **No Plan Contract or epic-level agreement (P0).** The epic is `{title, problem, goal, limits, customerVoice}` (`types.ts:20-27`). It has no approach, no uncertainty or assumptions, no success criteria, no in/out scope, and no epic-level readiness or approval. Approval exists only per task.
2. **Uncertainty is binary and partly inconsistent (P0).** Every unresolved Question thread blocks (`rules/status.ts:36-42, 80`). Strings in a summary's `## Open` section show under "Open · blocks approval" but do **not** block (`apps/web/src/v2/task/SummaryPanel.tsx:215-239` vs `rules/status.ts:110-120`). There is no accepted or delegated type.
3. **No history for agreements (P0/P1).** The summary, epic fields, thread type and approvals are overwritten in place:
   - `setSummary` replaces the record (`writes.ts:496-511`).
   - Each approval slot is one key (`maps.ts:24`, `writes.ts:527-545`).
   - So "Still OK" can only say "The summary changed." with no before/after (`SummaryPanel.tsx:328`).
   - Snapshots and "what changed" reports need history. Today only components have it (the `Version` chain, `types.ts:85-103`).
4. **No provenance or trust layer for agent-written planning content (P1).** An agent's `summary.md` (including `## Decided`) is saved with `by: <person>`, and `Summary` has no `byAgent` field (`apps/cli/src/v2/attribute.ts:513-540`, `types.ts:166-184`). Attachments from any member, sales included, are mirrored into folders that agents read (`permissions.ts:88`, `agent-prompt.ts:77, 118`), with no labels saying where they came from or how far to trust them.
5. **Reporting and presentation do not exist (P1).** There is no report, snapshot, overview or outcome/confidence view. The dashboard shows counts only (`apps/web/src/v2/epic/DashboardPanel.tsx:51-70`).

**Not blockers for the first slice:** Linear/GitHub (none exist; manual links can prove value first), event-driven agents, the Owner role (agreed out of scope for now), and rewrites. Nothing found justifies replacing Yjs, the sync layer, the CLI mirror or the queue.

---

## 2. Architecture, data flow and component inventory

```mermaid
flowchart LR
  subgraph LaptopA["Member laptop: product or engineering"]
    AG["Agent (any coding agent, e.g. one run in BB ADE)<br/>talks to the CLI only"]
    FS["Watched folder<br/>epic.md, proposal.md, NN-task/summary.md,<br/>components *.html/*.mmd/*.md, attachments/"]
    CLI["agent-board watch (apps/cli)<br/>mirror.ts: doc → files<br/>attribute.ts: files → versions / summary / proposal<br/>wait-v2.ts, reply.ts, inbox.ts<br/>store.ts: .agent-board/board.ydoc"]
    BR["Browser tab on 127.0.0.1:4747<br/>apps/web/src/v2 (EpicApp)"]
    AG -- "wait / queue / working / reply" --> CLI
    AG -- "edit files" --> FS
    FS -- "chokidar" --> CLI
    CLI -- "mirror" --> FS
    BR <-- "WebSocket /sync (trusted local)" --> CLI
  end
  subgraph Doc["Y.Doc per epic (packages/model/src/v2)"]
    M["meta, epic, tasks, links, components, versions,<br/>threads, messages, summaries, approvals, leases,<br/>seen, layout, taskSizes, componentLayout, attachments"]
    R["rules/: can(), taskStatus(), approvalValid(),<br/>needsYou(), catchUp() (not wired), claims, links"]
  end
  CLI --- Doc
  subgraph Net["packages/sync"]
    G["gate.ts: device hello, member check"]
    V["v2-guard.ts: signs and checks Version, Claim,<br/>Approval, Lease, suggestion-accepted"]
    T["Trystero WebRTC + Nostr discovery"]
  end
  CLI <--> G <--> T
  T <--> CLIB["Other members' CLIs"]
  T <--> BRO["Browser-only member (e.g. sales)<br/>no local persistence"]
```

**Core flow, traced through the code:**
1. `watch` on a new folder creates the v2 epic (`apps/cli/src/store.ts:34-40`).
2. A person asks their agent in epic chat. `wait` prints a `split-request` (`apps/cli/src/v2/wait-v2.ts:392-398`).
3. The agent writes `proposal.md`, which becomes a proposal message (`attribute.ts:462-500`). A person clicks **Use this**, which creates the tasks and *proposed* links (`writes.ts:369-417`). A person confirms each link.
4. The agent writes components into task folders. Each save becomes a signed `Version` (`attribute.ts`, `v2-guard.ts:101-107, 217-221`).
5. A person comments, which creates a thread. A person with an agent claims it (signed `Claim`; ties resolved in `rules/claims.ts`). The claimer's "to agent" message goes into that agent's queue, and the agent finishes with `reply` (a change card with Undo).
6. A person marks the thread Question or Decision (agents are refused: `permissions.ts:69-80`). The agent writes `summary.md`, which calls `setSummary`.
7. An engineer approves: a signed `Approval` that pins the summary hash and the component heads (`writes.ts:527-545`).
8. Any later hash change makes the approval invalid (`rules/approval.ts:16-25`). The approver sees component diffs and clicks Still OK.

**Component inventory**

| Area | Key files | Role |
|---|---|---|
| Model | `packages/model/src/v2/{types,maps,writes}.ts` | Schema (16 maps), write helpers, `readEpic` snapshot |
| Rules | `packages/model/src/v2/rules/*` | Permissions, status, approval validity, Needs you, catch-up, claims, links (no loops), deprecation |
| Formats | `packages/formats/src/v2/{epic,summary,proposal}.ts` | Markdown ⇄ record parsers for agent-written files |
| Agent prompts | `packages/model/src/v2/{agent-prompt,start-prompt}.ts` | The Connect / Start / Join prompts |
| Sync | `packages/sync/src/{peer,gate,members,tickets,v2-guard,trystero-transport,websocket}.ts` | P2P transport, membership chain, invites, signatures |
| CLI | `apps/cli/src/index.ts:338-349` (13 commands), `apps/cli/src/v2/*` | watch/join/invite/setup/app/wait/prompt/queue/working/reply/deprecate/restore |
| Web | `apps/web/src/v2/{EpicApp,epic/*,task/*,thread/*,attachments/*}` | Epic map + dashboard + chat; task canvas + summary + threads |

---

## 3. Capability matrix

Priority: **P0** blocks the vertical slice · **P1** needed for a credible MVP · **P2** useful after the slice · **Defer**.

| Capability / requirement | Current state | Evidence (path:line / symbol / test) | Gap and consequence | Action | Priority | Confidence |
|---|---|---|---|---|---|---|
| **Project container (epic)** | Implemented | `types.ts:20-27` `Epic`; `maps.ts:58-75` `createEpicDoc`; one doc per epic | One epic per board, with no cross-epic references (handover §7.3 shared org knowledge). Fine for the slice. | Preserve | — | High |
| **Plan Contract: intention / outcome** | Partial | `Epic.problem`, `Epic.goal`; `epic.md` parsed in `attribute.ts:430-460` | Free text with no status or provenance. Usable as is. | Improve | P0 | High |
| **Plan Contract: scope, approach, uncertainty, commitment** | Not found | `Epic` has `limits` only; `formats/src/v2/epic.ts` parses `Problem/Goal/Limits` | No place to record approach, assumptions, risks, alternatives, in/out scope or success criteria. The handover's core artifact is missing. | Build (as `epic.md` sections + fields) | P0 | High |
| **Epic-level readiness / agreement** | Not found | `Approval.task` is a task id (`types.ts:186-198`); the epic is done when all tasks are approved (`docs/v2-brief.md` §4) | Nobody agrees the plan before the work is split. Planning readiness and execution readiness cannot be told apart. | Build (reuse the `Approval` + hash mechanism with an epic target) | P0 | High |
| **Freeform canvas (thinking space)** | Partial | Task board: Excalidraw (`TaskCanvas.tsx:2`), but only component embeds are saved (`TaskCanvas.tsx:964`; no drawings map in `maps.ts:6`). Epic map: custom canvas (`epic/TaskMapCanvas.tsx`, no Excalidraw import) | Sketches and notes are not shared or kept. The brief says both boards are Excalidraw, but the epic map is not. | Improve (save a drawings map) or Defer | P2 | Medium-high |
| **Source inputs (PRD, transcripts, images, PDF)** | Partial | `Attachment` (`types.ts:222-239`), up to 1 MB (`attachments.ts:16`), mirrored to `brief-attachments/` and `NN-task/attachments/`; commit 4fd4d9e | Sources can be stored, but nothing extracts from them and claims cannot link back to them. PPTX is not in the brief's list. The 1 MB cap may be too small for decks. | Preserve + Improve | P1 | High |
| **Extraction of facts, assumptions, requirements with provenance** | Not found | No Claim/Source/Evidence types in `types.ts`; `Summary.decided/open` are plain strings (`types.ts:174-175`) | Agents can only write prose. Nothing records "this came from that source" or whether it was validated. | Build (minimal: typed items with `source` ref + status) | P1 | High |
| **Questions / uncertainty** | Partial | `ThreadType 'question'`, `to: Addressee` (`types.ts:14-18, 128-129`); every unresolved question blocks (`rules/status.ts:36-42, 80, 110-115`) | No blocking/accepted/delegated split, so accepted uncertainty must be closed or it blocks. The summary's `open` list shows as blocking but does not block (`SummaryPanel.tsx:215-239`). | Improve (add a class to question threads; reconcile `summary.open`) | P0 | High |
| **Decisions** | Implemented (basic) | `Thread.decision {text,by,at}` (`types.ts:112-117, 133`); only people mark them (`permissions.ts:69-80, 122-124`) | No rationale, alternatives or links to what a decision affects. The agent-written `Summary.decided` strings are a separate list that a person never validated. | Preserve + Improve | P1 | High |
| **Task split proposal** | Implemented | `Proposal` (`types.ts:158-164`); `useProposal` (`writes.ts:369`); dedupe (`attribute.ts:470-482`); `ProposalCard.tsx` revision diff | Works as a "propose, then a person accepts" pattern. A good model to reuse for contract changes. | Preserve | — | High |
| **Dependencies** | Implemented (task to task) | `Link` proposed/confirmed (`types.ts:58-68`); loop refusal `rules/links.ts`; blockers in status (`status.ts:62-73`) | No dependencies on external work or other epics, and no "constraint" or "impact" kinds. | Preserve; extend later | P2 | High |
| **Task Contract** | Partial | `Summary {short, goal, decided, open, doneWhen, size}` (`types.ts:166-184`); `summary.md` sections (`agent-prompt.ts:79`) | Objective ≈ goal; acceptance ≈ `doneWhen`; estimate ≈ `size`. **Missing:** context refs, deliverable, boundaries/in-out, owner/assignee, timing. The brief says "no owner role" (`v2-brief.md` §3, Task). Who gave the size is not recorded. | Improve (add sections; keep inheritance by reference) | P0 | High |
| **Definition of Ready / execution readiness** | Partial | Approved = summary + 0 questions + blockers approved + 1 engineering approval (`status.ts:77-85`) | "Approved" mixes planning agreement and ready-to-start. No assignee confirmation. | Improve | P1 | High |
| **Execution states / Definition of Done** | Not found | `TaskStatus = drafting \| in-review \| approved` (`types.ts:16`) | The board ends at "approved". Nothing tracks in progress, done, verified or reopened, and no evidence of done is recorded. | Build (minimal manual states + evidence links) | P1 | High |
| **Role-specific approval** | Implemented (1 engineering) | `approvalRequired` (`status.ts:28-34`); signed `Approval` checked by `can('approve')` on receipt (`v2-guard.ts:227-231`) | Product acceptance of intent is optional, so nothing records product sign-off on the outcome. Owner role: not needed yet (owner's answer). It would fit as a third side or slot here. **Docs conflict:** `how-we-work.md:54,70` and `why.md:52` say both sides must approve, but the code needs engineering only. | Improve; fix docs | P1 | High |
| **Approval invalidation and Still OK** | Implemented (coarse) | `approvalValid` (`rules/approval.ts:16-25`); `stillOkDiff` components only (`approval.ts:40-63`); UI (`SummaryPanel.tsx:292-337`); attachments and layout do not reset (`types.ts:217-221`); e2e `v2-team.e2e.ts:254` (not run here) | Every hash change resets, typos included (decision 6). A summary change gives no diff because history is overwritten. Nothing judges materiality, and an upstream task's change does not reach approvals of downstream tasks. | Improve (summary history; later: material flag) | P1 | High |
| **History / audit / events** | Partial | Component `Version` chain with `by/byAgent/thread/undoOf/sig` (`types.ts:85-103`); `messages` log; `setSummary` and `approve` overwrite (`writes.ts:496-545`); no `gc:false` found | Old summaries, approvals, epic fields and thread type changes are lost, so nobody can show what was agreed at time T. | Build (append-only summary/approval/epic history) | P0 for the slice's "what changed"; P1 otherwise | High |
| **Snapshots / presentation / report** | Not found | No report, snapshot or presentation code in `apps/web/src/v2` or `packages/model/src/v2` | The handover's fourth view is missing entirely. | Build (on-demand, read-only) | P1 | High |
| **"What changed" / catch-up** | Partial (model only) | `catchUp()` (`rules/needs-you.ts:128-`): versions and decisions since a time; `seen` map (`types.ts:263-264`); `markSeen` only on thread open (`thread/ThreadPanel.tsx:118`); no callers in web or CLI | A tested seed for material-change updates that nobody can see yet. It lacks the "why it matters" and "affected objects" parts. | Improve (wire it up, extend) | P1 | High |
| **Progress / health** | Partial | Dashboard counts approved/in review/drafting/waiting/open questions (`DashboardPanel.tsx:51-70`); Needs you kinds `answer/approve/confirm-link/changed-by` (`needs-you.ts:10`); live activity (`epic/activity.ts:28`) | Execution and planning counts only. Nothing shows outcome, knowledge or delivery confidence. | Improve | P2 | High |
| **Agent operating model** | Implemented (on demand) | `wait/queue/working/reply` (`apps/cli/src/index.ts:343-347`); queue (`rules/agent-working.ts`, `wait-v2.ts`); 30 min retry (`v2-brief.md` §8) | Matches the agreed MVP model (on demand). Entry points: thread or epic chat only. No contextual or template actions. | Preserve; add templates | P1 | High |
| **Agent context assembly** | Partial | `wait` event gives only the claimer's message text, the task folder and file names (`wait-v2.ts:380-390`); v2 has no `board.json` export (`board.ts:229` writes it for v1 only) | The agent cannot see thread replies, decisions or open questions unless they are written to files. That weakens synthesis and impact assessment. | Improve (mirror a read-only context file) | P1 | High |
| **BB ADE integration** | CLI + prompt only (verified) | Generic prompts (`agent-prompt.ts:46-121`; `start-prompt.ts`); sub-agent and worktree advice is tool-neutral (`agent-prompt.ts:100-107`); no `bb`/getbb references in code | Matches the brief. Nothing pulls BB session history into the board. Any retrieval would happen on the agent's side. | Preserve; decide later | Defer | High |
| **Linear integration** | Not found | Search for `linear`/Linear API found none (only CSS gradients); "Linear first, later" (`v2-brief.md` §13) | Prove value first with a manual link field. | Defer (manual link P2) | P2 | High |
| **GitHub evidence** | Not found | Only `AGENT_BOARD_REPO` constant (`agent-prompt.ts:1`) | Done cannot be backed by PR evidence. | Defer (manual URL P1 with execution states) | P1/P2 | High |
| **Multiplayer consistency** | Implemented | Yjs; per-field nested maps for task/component/thread (`maps.ts:12-23`); deterministic claim winner (`rules/claims.ts`); edit leases | The summary is written as one record, so concurrent edits are last-writer-wins. The same version number with different hashes is tolerated (`types.ts:178`). | Preserve | — | High |
| **Persistence and recovery** | Implemented for CLI members | `board.ydoc` atomic write ~150 ms after a change (`store.ts:42-52, 69-71`) | Browser-only members keep only the last invite in localStorage (`peer/browserPeer.ts:14, 83`), so they need an online peer. No backup or export of v2 state. | Preserve; P2 export | P2 | Medium-high |
| **Identity and access** | Implemented | Device keys; signed member chain to the creator (`sync/src/members.ts` header); gate (`gate.ts`); tickets; revocation | Only 5 record kinds are signature- and `can()`-checked on receipt (`v2-guard.ts:21, 185-243`). Summaries, thread type/decision, link confirm, Use this, tasks, epic and messages are not, so a modified client of any member (sales included) could mark decisions or confirm links. Permissions are enforced in the UI and CLI only. | Improve before contracts carry weight | P1 | Medium (inferred from the guard's scope, not exploited) |
| **Agent authorization** | Prompt-level | "Never claim … or approve" (`agent-prompt.ts:116`); no CLI approve command (`index.ts:338-349`); local tabs are trusted (`apps/cli/src/server.ts:93` `trustedLocal: true`) and their writes are auto-signed with the person's device key (`v2-guard.ts:335` `autoSignV2`) | The agent works as the person, with access to the localhost board. The rule against agents approving is not technically enforced. | Note; Improve with contracts | P2 | Medium |
| **Prompt-injection boundary for imported sources** | Not found | Any member can attach to the brief (`permissions.ts:88`); agents are told to read attachments (`agent-prompt.ts:77, 118`); request text is passed verbatim (`wait-v2.ts:386`) | Imported PRDs and transcripts reach agents with no marking that they are untrusted. Matters once extraction exists. | Build (labels + agent rule) with extraction | P1 | Medium-high |
| **Idempotency** | Implemented | Taken-marks in `wait`; one reply closes earlier requests; proposal dedupe (`attribute.ts:470-482`); mirror echo guard (`attribute.ts:423`) | Fine for on-demand agents. | Preserve | — | High |

---

## 4. Recommended first vertical slice and incremental changes

**Slice 1: "Agree the plan, see what changed."** Reuse the existing doc, CLI mirror, approval-hash mechanism, proposal pattern and `catchUp()`. Every step is additive, and old boards still load (the repo already handles optional fields this way, e.g. `Task.deprecated?`, `Summary.short?`).

| # | Change | Builds on | Depends on |
|---|---|---|---|
| 1 | **Plan Contract on the epic.** Add `epic.md` sections and fields for Scope (in/out), Approach, Assumptions & risks, Success criteria. Agents draft them; people edit in the brief drawer. | `Epic` + `formats/src/v2/epic.ts` + `attribute.ts:430` | — |
| 2 | **Epic plan agreement.** A "Plan ready" approval per side on the epic, pinned to a hash of the Plan Contract. It resets on change, with Still OK. Engineering required; whether product is required is an **owner decision** (Q2). | `Approval` / `approvalValid` / `v2-guard` approval signing | 1 |
| 3 | **Classify questions.** Add `class: blocking \| accepted \| delegated` (default blocking) to question threads. Only blocking ones count in `status.ts`. Show accepted and delegated items in the summary. Make `summary.open` agree with the threads (convert it or stop labelling it "blocks"). | `Thread`, `rules/status.ts`, `SummaryPanel` | — |
| 4 | **Agreement history.** Make summary, Plan Contract and approval writes append-only (a `prev` chain like `Version`). Still OK then shows a summary diff. | `setSummary`, `approve` | — |
| 5 | **Task Contract fields.** Add `## Context` (references to epic sections and attachments), `## Deliverable`, `## Out of scope` sections to `summary.md`. Record who gave the size. Add `byAgent` to the summary. | `Summary`, `formats/src/v2/summary.ts`, agent prompt | 4 |
| 6 | **"What changed" + on-demand report.** Wire `catchUp()` into an epic panel ("since my last visit / since snapshot X"). Add a **Snapshot** action that freezes the Plan Contract, task summaries, statuses and open questions into an immutable record. An agent template writes `report.md` (the handover's 7-section structure) from the mirrored context, and it is stored as an attachment of that snapshot. | `catchUp`, attachments, epic chat request | 4 |
| 7 | **Agent context file.** Mirror a read-only `context.md` per task and for the epic: decisions, open questions by class, links, last snapshot. Mark attachments "untrusted source material" in the prompt. | `mirror.ts`, `agent-prompt.ts` | 3, 6 |

**Deliberately not in slice 1:** execution states and evidence (slice 2), Linear/GitHub, shared freeform canvas, materiality scoring, cross-task impact, Owner role, event-driven agents, stronger remote permission checks (P1 before a real pilot with outside members).

**Risks:**
- **Schema growth in one Y.Doc:** history adds size, but text-only records are small next to 1 MB attachments.
- **Agent prompt drift:** new sections need parser tolerance (the existing `present` flags already handle missing sections).
- **Reset noise:** a Plan Contract approval that resets on every typo repeats today's Still OK friction at a higher level. Mitigate by scoping its hash to the contract fields, not the brief prose.

**Alternatives where a real design decision exists:**
- **Plan Contract location:** A) sections in `epic.md` and the `Epic` record (recommended: cheapest, and agents already write `epic.md`); B) a separate "Plan" component on a pseudo-task (reuses components and versions, but bends the model).
- **Snapshot storage:** A) immutable records in the doc (recommended: syncs to every copy); B) files in each CLI folder only (cheaper, but copies diverge and browser-only members never see them).
- **Uncertainty modelling:** A) a class on question threads (recommended: smallest change, keeps the conversation); B) a new typed Claim/Uncertainty object (closer to handover §7.1, larger, better in slice 2 alongside extraction).

---

## 5. Prioritized roadmap

Effort is relative only. **Grounding:** the attachments feature (one new record kind across model, sync, CLI mirror and web) was one commit, `4fd4d9e`: 28 files, +2,287/-32 lines, tests included. Items marked "≈ attachments" are of that kind. Anything else is **unknown**.

| Order | Item | Priority | Relative effort |
|---|---|---|---|
| 1 | Question class + `summary.open` consistency (slice step 3) | P0 | Smaller than attachments (one field + status rule + UI) |
| 2 | Agreement history for summary and approval (step 4) | P0 | Smaller than attachments (model + Still OK UI) |
| 3 | Plan Contract sections + epic agreement (steps 1–2) | P0 | ≈ attachments |
| 4 | Task Contract sections + `byAgent` (step 5) | P1 | Smaller (parser + prompt + panel) |
| 5 | What-changed panel + snapshot + report template (step 6) | P1 | ≈ attachments; the report quality depends on the agent (unknown) |
| 6 | Agent context file + untrusted-source labelling (step 7) | P1 | Unknown |
| 7 | Fix `how-we-work.md` / `why.md` approval wording | P1 (docs) | Trivial |
| 8 | Remote `can()` checks for unsigned decision/link/summary writes | P1 before an external pilot | Unknown (the guard is 1,053 lines and already has patterns) |
| 9 | Slice 2: execution states (in progress / done / verified) + manual evidence and Linear/PR URLs | P1 | Unknown |
| 10 | Shared drawings on the task canvas, then an epic-level thinking canvas | P2 | Unknown |
| 11 | Typed extraction (Claim/Source) with provenance | P2 | Unknown |
| — | Linear publish/read, GitHub read, event-driven agents, Owner role, materiality scoring | Defer | — |

---

## 6. Decisions and questions for the owner

Everything in §4–5 is a **recommendation**. The only **validated agreements** are: audit first; Owner role not needed yet; on-demand agents for the MVP (handover §7.4); Linear later (`v2-brief.md` decision 12).

1. **Plan Contract placement:** extend `epic.md` and the brief (recommended), or a separate Plan object? This changes where agents write and what the epic drawer shows.
2. **Plan agreement roles:** should product approval be **required** at the *plan* level, even though it stays optional per task? The code and the brief say engineering only for tasks, while `how-we-work.md` and `why.md` still say both. Which one is intended?
3. **Accepted/delegated uncertainty:** may any product or engineering person mark a question "accepted" or "delegated", or only the side it is addressed to?
4. **Reset policy:** keep "any change resets + Still OK" for Plan Contract approvals, or scope resets to the contract fields only (recommended)?
5. **Snapshots:** manual only for the first slice (recommended), and should they sync to everyone (recommended) or stay local?
6. **Pilot:** which real epic, with which product and engineering pair, should run slice 1? That sets the baseline for §7. Use real data in the pilot only, not in fixtures.
7. **External members:** will the pilot include anyone outside the core team? If yes, item 8 of the roadmap (remote permission checks) moves before the pilot.

---

## 7. Verification plan and MVP evaluation

**Verification of the slice** (follow the repo's red → green → commit rule, `docs/plan/v2.md`):
- **Model unit tests:**
  - Plan Contract hash and approval validity.
  - Question classes in `taskStatus` (only blocking ones block).
  - Append-only history, with old summaries still readable.
  - `catchUp` since a snapshot.
  - Snapshot immutability.
- **Formats tests:** new `epic.md` and `summary.md` sections, both missing and present (the existing `present` pattern).
- **Sync tests:** a signed epic-level approval is accepted from engineering and refused from sales (extend `v2-guard.test.ts`); history records survive concurrent writes.
- **CLI tests:** the mirror writes and reads the new sections and `context.md`; a missing section never wipes data (as `attribute.ts:523-530` does today).
- **E2e (outside the sandbox):** extend `v2-team.e2e.ts`:
  1. A brief with a Plan Contract.
  2. Agree the plan.
  3. Split into tasks.
  4. Accept one uncertainty.
  5. Approve a task.
  6. Edit the summary, see the summary diff and click Still OK.
  7. Take a snapshot.
  8. Make a change and see "what changed since the snapshot".
- **Regression:** the full `pnpm -r test` stays green. Older boards (no new fields) load unchanged, as fixture tests already do for `short` and `deprecated`.

**MVP evaluation (from handover §10).** Baseline on the current v2 with the pilot team, then compare after slice 1:
- **Time to understand:** a new participant opens the epic and states the intention, current state and the next action. Time it and score it against the planner's own answer.
- **Time to communicate a change:** from a material edit to every affected approver knowing what changed and why.
- **Questions found before work starts versus after approval:** count the questions raised after approval.
- **Still OK friction:** how many re-approvals happen per real change, and how many of them were noise.
- **Rework traced to misunderstood requirements:** the owner's judgement per task at close.

Thresholds and the sample are **not yet agreed** (handover §10). The owner should set them with the pilot team (question 6).
