# Agent Board · From intention to shipped behavior

Proposal for review · 19 December 2026 · based on local build/v2 and main at 37a00c8

**Keep v2 and build a new way to enter and explore an Epic.** The first experiment should answer one question. Can someone who missed planning explain why a screen changed, see whether it reached production, and find the person who can resolve an open decision?

## What we have

The [Phase 8 audit](../audit/phase-8-audit.md) predates M0 and M1. The [agreed roadmap](../audit/roadmap.md#3-context) remains the baseline. The proposal below brings a small delivery experiment forward and leaves wider integration open.

| Evidence at this revision | Implication |
|---|---|
| [EpicApp](../../apps/web/src/v2/EpicApp.tsx) connects the Epic map, task surfaces and threads. [EpicBoard](../../apps/web/src/v2/epic/EpicBoard.tsx) opens plan review in the brief. | Keep existing editors, comments, attachments, saved layouts and links. Replace the first screen behind a local switch. |
| [needsYou](../../packages/model/src/v2/rules/needs-you.ts) returns three items by default. EpicBoard uses that length as the total. | Separate the complete inbox from the landing preview. Derive both from the same rules. |
| [planStatus](../../packages/model/src/v2/rules/plan.ts), [writes](../../packages/model/src/v2/writes.ts) and [history tests](../../packages/model/src/v2/history.test.ts) cover two approval slots, versioned agreements and authorship. | Reuse the Epic as the plan. Preserve what people agreed at the time. |
| [CLI watcher](../../apps/cli/src/v2/watch-v2.ts) mirrors the shared document and handles replies. [Sync guard](../../packages/sync/src/v2-guard.ts) checks selected record types and trusts local writes. | Keep the BB workflow. Device identity alone cannot prove a person approved something. Keep M3 as a gate for wider use. |
| [Attachments](../../packages/model/src/v2/attachments.ts) cap individual files at 1 MiB. Each peer replicates the Epic. | Keep capture history outside the shared document. Prototype with bundled examples and test retrieval from a second device. |

The earlier walkthrough in BB thread thr_75dj56qurv saw 11 tasks, 11 open questions and 10 proposed links. At 40% zoom, controls covered cards. Engineering saw 3 of 15 grouped actions. Use that board to test orientation and use a separate demo for delivery until real evidence is available.

A clean rewrite would let us choose a central service and cross-project search immediately. It would also require migration, peer compatibility and a replacement for the local agent workflow before we could test the main idea. Revisit storage separately if repository-wide release history must work while all board peers are offline. A read-only release index could satisfy that requirement without replacing planning.

## The experience

**Enter through the current situation.** Open the Epic at a readable scale. Show the intended outcome, what changed since the last shared snapshot, and one action appropriate to the viewer. If no snapshot exists, say so. Keep execution, measured outcome and uncertainty separate. Show who still owes a decision. Put the full review queue one click away.

**Explore by selecting something.** The center of the workspace follows a selected question, task, screen or release. Show the immediate reasons on one side and affected work on the other. Keep the selection when switching between the map, story, E2E board and PR board. Back restores the previous selection and viewport. On a phone, use an ordered path with expandable neighbors.

**Change detail with zoom.** At a distance show outcomes and feature groups. At reading scale show decisions, owners and dependencies. Open a single item for source excerpts, versions, discussion and evidence. Keep the full task map available. Move proposed link controls into a review list. Never turn visual proximity or drawn arrows into confirmed dependencies.

**Think together.** Start with a brief, attachment or note. Ask BB to investigate a selection. Place each proposed finding beside its source with a reason and affected work. A person can answer, classify uncertainty, accept a proposal or dismiss it. Keep source material and dissent available. Test this with existing task components before adding a shared freeform canvas.

**Tell the story.** Presentation follows the same selection through intention, approach, evidence, unresolved risks and next action. A visitor can interrupt the story to inspect a source and return. A historical presentation reads pinned versions. Changing the narrative never changes commitments.

## The first walkthrough

Use the handover’s Notification Centre as an illustrative fixture. The PR numbers and releases below are simulated.

1. Product wants reviewers to reach a request directly from email. Engineering confirms that the existing event stream can support it. The expired-link fallback stays open with an explicit owner.
2. Select “Review request” in the E2E board. The old path went through Workspace. The new path skips it. Compare the email button before and after, then inspect the removed step. Identify the build, environment and capture time.
3. Follow the change to PR #248, task NC-42, its acceptance criterion and the original decision. Return to the exact comparison. Show when the relationship is inferred or missing.
4. Open the PR board by release, then by task. Show a merged PR awaiting deployment, a task spanning multiple PRs and a release with an unmapped PR. A reviewer can correct the mapping without editing the report.
5. Ask whether the change achieved its purpose. A screenshot verifies the displayed path. Actual reviewer completion and duplicate-delivery rates remain unknown until measured.
6. Change the fallback requirement. BB proposes which agreements are affected and explains why. A human confirms the impact. Only affected approvals reopen. The previous release story remains intact.

## Sources of truth

| Question | Proposed authority and behavior |
|---|---|
| What did we agree? | Existing Epic, tasks, decisions and approval history. Reference stable IDs and versions. Distinguish proposed from confirmed relationships. |
| What merged? | Repository and PR number with merge commit and merge time. A task can link to multiple PRs and vice versa. Keep unmatched rows visible. |
| What shipped? | Existing release report where it documents deployment. Preserve report identity, revision, environment, build, time and outcome. Show unknown for missing evidence. Record rollback separately from the original deployment. |
| What did users see? | Versioned flow runs keyed by feature, scenario, build and viewport. Match stable step IDs before comparing images. Show added, removed, reordered and visually changed steps separately. Require review for ambiguous matches. |
| What belongs on this board? | Scope the first view to one Epic. A repository release can span Epics. Distinguish the full release from linked work and do not expose another board’s private details. |

Start with a read-only report adapter and a capture manifest. Preview mappings before saving any links. Reimporting the same report must be harmless. Show last refresh and retain previous evidence if refresh fails. Use redacted sample captures first. Before sharing real images, verify access, retention and deletion, including what a revoked peer can still see. Do not put credentials or expiring signed URLs into shared history.

## Delivery sequence

| Stage | Work | Exit test |
|---|---|---|
| 1. Find the next action | Add an opt-in entry view over current v2 data. Show full counts, grouped decisions, approvals and links, an explicit Answer action and an invite path for a missing approver. | On the original walkthrough fixture all 15 engineering actions are reachable. A first-time visitor identifies the goal, blocker and next action without coaching. Existing boards still open unchanged. |
| 2. Prove the connection | Add a read-only path across one decision, task, PR, release and two capture runs. Try starting from the story and from the changed screen. Use fixtures first, then one real report and a redacted capture pair. | A teammate traces a change both ways, identifies the skipped step and distinguishes merged from deployed. No duplicate data entry. |
| 3. Make decisions reliable | Continue M2 and M3. Add uncertainty classification, task criteria, conditional Product approval and enforcement at write boundaries. | Blocking questions prevent the relevant commitment. Accepted and delegated items retain owners. Test browser, CLI, mirror and remote paths, including rejected agent approvals. |
| 4. Preserve change over time | Continue M4 and M5. Add manual shared snapshots, report comparison and human-confirmed impact review. | Two peers reopen the same historical story after an edit. An editorial correction preserves approvals. A changed requirement reopens only affected agreements. |
| 5. Connect real delivery | Extend M6 with explicit task evidence, report import and E2E capture references. Verify mixed client behavior before persisting new records. | Replay an import, a rollback, a missing image, a disconnected peer and a multi-PR task. No false deployment or completion claims. |

Keep the original board available throughout. Start with derived views and local fixtures, with no document migration. Before shared writes, test old-board loading, export and restore, concurrent edits, reconnect and older clients. Disable the experimental view independently of saved data.

## How to decide whether to continue

Run the same orientation exercise on today's board and the proposed entry view. Record time, wrong turns and whether someone had to explain the project. For the delivery exercise, compare against the team's current report and GitHub workflow. Count incorrect deployment answers and missing links. If the map slows people down, keep the story as the entry point and offer the map on demand.

The first design review should settle which entry works best. The first integration review needs one representative release report and a pair of capture runs. Their format, deployment semantics and access model remain unverified. Defer automatic ingestion, a new backend, a separate Plan entity and a general drawing editor until an observed limitation justifies them.

## Verification for this proposal

Reviewed the earlier UX walkthrough, local source and roadmap. Ran the three model suites for history, plan and needs-you at 37a00c8. All 28 tests passed. This does not establish live peer behavior, release integration or usability.
