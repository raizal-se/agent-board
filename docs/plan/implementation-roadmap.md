# Agent Board · Incremental implementation roadmap

19 December 2026 · Proposal for review against local build/v2 at 37a00c8

[Planning principles](planning-principles.md) · [Product vision](product-vision.md) · [Shared knowledge model](shared-knowledge-model.md)

Review the [shared interaction agreement](shared-interactions.md) and [parallel prototype assignments](prototype-assignments.md) before implementation.

## Start by collecting the source material

Follow the [locked Story UX agreement](story-ux.md). On a new Epic, let the reader describe an idea or bring materials directly into Workshop. Let participants attach original documents, screenshots, diagrams, decks, notes and prototype links. Show material added by people and agents together. Use the [Workshop UX agreement](workshop-ux.md) for canvas interactions, parallel investigations, source selection and snapshot checks. Request a synthesis only when someone is ready. The agent’s first summary becomes Brief v1.

**First acceptance check.** From Story on an empty Epic, test both entry paths. A person can enter Workshop, add a source, see an agent-contributed source, connect their agent, explicitly generate a draft, read it at document width and return to the originals. Follow the [Brief UX agreement](brief-ux.md) to publish v1, review proposed revisions and compare the working draft with the preserved publication. Neither summary edits the contract, approves work or creates tasks.

## Then rehearse one decision and one task

Use the existing **Planning pipeline** Epic to plan the next change to Agent Board. Ask a team member to investigate a real unanswered question, attach evidence and prepare one task another engineer can execute without a verbal handoff. Record where they get stuck. Start with current capabilities before building new workflows.

The [Phase 8 audit](../audit/phase-8-audit.md) describes an earlier revision. Keep the [existing roadmap](../audit/roadmap.md) as the reference for task IDs, prior decisions and open questions. Its M0 and M1 are now implemented. The [journey proposal](project-journey.md) supplies the traceability experiment. The [prototype](../../apps/web/prototype/journey.html) adds a combined task and delivery canvas plus nested feature cases. Neither prototype records nor proposed milestones establish production readiness.

## What to preserve and what to change

| Area | Current evidence | Increment |
|---|---|---|
| Collaboration | [EpicApp](../../apps/web/src/v2/EpicApp.tsx), [CLI watcher](../../apps/cli/src/v2/watch-v2.ts) and [request handling](../../apps/cli/src/v2/wait-v2.ts) connect shared state, files and agent conversations. | Keep peer sync and the BB queue. Pass selected references and return reviewable findings through the same path. |
| Agreements | [History writes](../../packages/model/src/v2/writes.ts), [plan readiness](../../packages/model/src/v2/rules/plan.ts) and [approval checks](../../packages/model/src/v2/rules/approval.ts) support history, dual plan approval and reapproval. | Implement the [Plan map agreement](plan-map-ux.md) with shared direction, independent branch agreements and scoped revalidation. Add uncertainty classification and conditional Product review of tasks. |
| Navigation | [EpicBoard](../../apps/web/src/v2/epic/EpicBoard.tsx) uses the length of [a preview capped at three](../../packages/model/src/v2/rules/needs-you.ts). | Show the true actionable total, direct decisions, discoverable approvals and a separate list of proposed links. |
| Task flow | [Delivery UI](../../apps/web/src/v2/delivery.tsx) already reads Storylines, PRs and environment information. [Task rules](../../packages/model/src/v2/rules/status.ts) check approval dependencies. | Use the [Task map prototype checks](task-map-ux.md#prototype-checks) to validate parallel delegation, conditional readiness, partial delivery and outcome-based phase completion. |
| Authority | [Authorization investigation](../audit/authorization.md) and [sync guard](../../packages/sync/src/v2-guard.ts) show the limits of trusted local writes and device attribution. | Resolve U1 and verify human-only operations across all write paths before wider adoption. |
| Verification and communication | The prototype shows screenshots, role-specific slides and a changelog using fixtures. | Start with agent-assisted and CLI imports. Exercise the [Feature map prototype checks](feature-map-ux.md#prototype-checks) with a real report and two redacted runs. Connect them to tasks, snapshots and evidence before automating refresh. |

## Handoff pilot after the first brief

Use the earlier first-visit problem as the brief. An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. The desired outcome is for a teammate to find and act on the right item without help.

1. Check for an existing matching Epic, question and task before creating anything. Record the current revision, role, counts and what a first-time visitor tries. Preserve existing decisions and approvals.
2. Attach the brief or cite its location. Ask the connected BB agent to inspect the relevant source and propose a finding. Use a thread and source links while selection tools are unavailable.
3. Product and Engineering review the evidence. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state. Keep unrelated questions out of this decision.
4. Review the affected plan scope and seek the appropriate human confirmations. Ask Engineering to propose a phase, dependencies and one task. Use an existing Storyline and task summary for the first rehearsal.
5. Give the task to a second engineer. Ask them to explain the outcome, identify what blocks them and show how they would verify it. Capture missing context before adding more structure.

**Suggested investigation request**

> Inspect the current Epic view and how “For you” is calculated. Find where a preview can hide a pending approval. Cite the source and reproduce the behavior for one viewer. Separate code facts from design recommendations. Check whether grouping or reading an item changes the actionable count. Return a proposal and leave existing agreements unchanged.

**Exit test.** A reviewer can trace the proposal to its source, see who decided and why, and identify one ready task. An engineer can describe the acceptance checks without replaying the chat. If the rehearsal fails, fix the observed gap and repeat it before expanding scope.

## Proposed first task contracts

These are drafts for review. They do not assign people, establish dates or replace the numbered tasks in the existing roadmap. Engineering supplies an estimate and the assignee confirms readiness after the relevant decision.

### Find and act on every pending item

- **Objective and context.** Give the viewer a complete queue while keeping a short preview. Use the current eligibility rules and the shared counting rule.
- **Deliverable and boundaries.** Derive the count and groups once. Open decisions, approvals and suggested links at the relevant object. Show how to invite a missing approver. Leave approval permissions unchanged.
- **Acceptance.** With more than three eligible items and a pending plan approval, the full list exposes every eligible action exactly once. The preview count matches the agreed unit. A second role sees only its actions. Resolving an item updates both views. Exercise keyboard and phone navigation.
- **Responsibility.** Product checks that each item describes a real action. Engineering verifies the behavior with a shared fixture and a second peer.

### Investigate selected evidence

- **Objective and context.** Let a reviewer understand an agent finding without searching a private conversation. Start with one brief and one question.
- **Deliverable and boundaries.** Pass authorized references and revision identifiers through the existing queue. Return a draft finding, citations, unresolved question and suggested next action. Display requester and agent. Defer background monitoring and agent-to-agent automation.
- **Acceptance.** A second participant can open the cited source or see why it is unavailable. A stale reply cannot replace a newer decision. Replaying a reply creates no duplicate. Dismissing the draft leaves the contract unchanged.
- **Responsibility.** Engineering owns the request and reply path. Product checks that evidence and interpretation remain distinguishable. Shared-source access is a prerequisite.

### Turn a decision into executable work

- **Objective and context.** Use one resolved question to prepare a task with a verifiable outcome. Extend T2.1–T2.4 and reuse T6.1 for execution readiness.
- **Deliverable and boundaries.** Record the responsible side, uncertainty classification, decision and source. Reference the plan, phase outcome, acceptance criteria and prerequisite. Preserve engineering discretion over implementation.
- **Acceptance.** A blocking question prevents the relevant commitment. An accepted risk with an owner or a delegated choice within bounds need not block it. An agent recommendation never counts as approval. An approved but blocked task explains why it cannot start.
- **Responsibility.** Product resolves U2 and U3. Engineering validates the dependency rule and confirms the task can be executed. Until M3, treat the pilot as trusted-team use only.

## Delivery order and dependencies

Keep M0–M6 stable. The increments below are proposed work packages and can overlap where their prerequisites allow. They describe development order, not a mandatory sequence for every user.

| Increment | Existing work and dependencies | Demonstration required |
|---|---|---|
| Rehearse and improve orientation | M0 and M1 exist. Collect sources and review Brief v1 before using the action queue. | A new teammate finds the decision, its evidence and its approver. |
| Workshop to Plan map | Extend M2 with selected-source investigation. Start M3 alongside it after U1. | One finding leads to a human decision and an agreed plan. The source remains accessible after closing chat. |
| Task flow and readiness | T2.3, T2.4 and M6. Reuse Storylines and delivery fields. | A phase contains linked tasks. The team can distinguish pending approval, active blocker, merged PR, staging, production and verification. |
| Historical awareness | M4 can start after M1. M5 depends on M2, M3 and M4. | Two peers can reopen a snapshot after an edit. A human confirms impact. Only affected approvals reopen. |
| Release and feature evidence | Proposed extension to M6. Read the [existing release delta](evolution-ux.md#existing-release-delta) from GitHub Releases for staging and production. Check how the repository identifies each environment. Use the [SSL request announcement](evolution-ux.md#worked-example-from-the-ssl-request-announcement) to test overlapping PRs and service dependencies. Verify repository identity and final deployment evidence separately. | Trace a changed screenshot to a task and decision. Explain a removed step, an unexplained change, a partial deployment and a rollback. |
| Story, Evolution and Present | Extend M4 reports using confirmed delivery evidence. | Run the [Presentation prototype checks](presentation-ux.md#prototype-checks) for shared facts, project branding, private presenter controls and PowerPoint as the sole export. The changelog opens the exact comparison. Revising slide emphasis leaves approvals intact. |

U4 is resolved for the [Plan map prototype](plan-map-ux.md). During impact review, preserve current agreements and warn on potential impact. Humans confirm conflicts and block only dependent work. Test this behavior in M5 before changing approval validity.

## Decisions that remain open

| Decision | Who resolves it | When it matters |
|---|---|---|
| U1. What constitutes adequate proof of a human action on a shared machine? | Engineering | Before finalizing M3. Test browser, CLI, mirror and remote writes. |
| U2. Who marks a task as changing product expectations, and what is the default? | Product | Before T2.4 gates task approval. |
| U3. Who classifies an unaddressed question? | Product | Before T2.1 enforces classification rights. |
| Which release fields prove deployment, and where can a second peer retrieve authorized historical screenshots? | Engineering and the release or QA owner | Before importing real evidence. Obtain a representative report and two comparable redacted runs. |

The earlier roadmap deferred a shared freeform canvas and direct integrations. The new direction brings selected artifacts and feature evidence into the pilot. Start with references, existing components and manual refresh. Decide whether a general drawing editor, continuous sync or new storage service is justified after observing the pilot.

## Verification and rollout

- **Compatibility.** Test an older board, edit through the mirrored files, reconnect an offline peer and reopen the original view. Verify identity, history and attachments survive. Keep experimental views optional. Disabling a view must not discard shared edits.
- **Human accountability.** Before opening access beyond the trusted team, verify that an agent cannot approve, classify, confirm a dependency or accept a baseline through supported write paths. Document residual risk.
- **Evidence.** Replay a report, an unmatched PR, missing deployment data, a revoked capture link and mismatched viewports. Preserve previous observations on failed refresh. Keep private artifacts out of unauthorized presentations.
- **Usefulness.** Compare time and wrong turns to find the next action, repeated clarification, mistaken deployment claims and the ability to trace a change. Record the baseline first. Agree on thresholds with participants after the rehearsal.
- **Decision after the pilot.** Continue the workflow if people can act independently and explain the evidence. Otherwise identify the failed handoff, revise it and repeat. Record the outcome on the same Epic.
