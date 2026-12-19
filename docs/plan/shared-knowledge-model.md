# Agent Board · Shared knowledge model

19 December 2026 · Proposed domain model

[Principles](planning-principles.md) · [Product vision](product-vision.md) · [Implementation roadmap](implementation-roadmap.md)

One Epic represents one plan for a scoped delivery period. The Epic holds the Plan Contract. [Workshop](workshop-ux.md) owns the versioned Brief that informs it. A version, a release and an Epic can cover different periods. Keep the existing Epic identity when presenting any of them.

## Shared language

| Term | Meaning |
|---|---|
| Intention | Why a change is worth pursuing. |
| Outcome | An observable change in the world, with a way to evaluate it. |
| Thought | An unfinished idea that can remain informal. |
| Source | The original artifact, observation or reference from which a statement is drawn. |
| Finding | An attributed statement about evidence. Distinguish fact, requirement, assumption and inference. |
| Question | An uncertainty someone can classify or resolve. |
| Proposal | A suggested change awaiting a human response. |
| Decision | A person's recorded choice, its rationale and scope. |
| Agreement | A particular revision of a commitment confirmed by the required people. |
| Brief version | An immutable publication of the [working draft](brief-ux.md), including its sources, Workshop snapshot, review status and open items. The first agent summary starts the v1 draft. Publication never implies plan approval. |
| Plan Contract | The collective agreement on intention, outcome, context, scope, approach, uncertainty and commitment. |
| Task Contract | An individual commitment with objective, context, deliverable, boundaries, acceptance criteria, a task-specific definition of done and accountable human ownership, including estimates and timing where relevant. |
| Phase | A group of tasks with a title, short description, expected outcome and explicit exit criteria. A human confirms completion against the outcome. Its display order alone imposes no prerequisite. |
| Evidence | A versioned observation supporting or challenging a specific assertion. |
| Snapshot | An explicit, immutable record of what the team knew and agreed at a point in time. |
| Baseline | A human-approved run or capture for a case and its relevant test conditions. [Individual change review](feature-map-ux.md) and replacement baseline approval are separate decisions. |

The existing code also uses “claim” for taking responsibility for a thread. Use “finding” for an extracted statement to avoid confusing discovery with thread ownership.

## Identity and relationships

Keep stable IDs across views. A reference to the current object follows its latest revision. An approval, historical report or piece of evidence names the revision it relied on. A source reference should identify the artifact, revision and locator, such as slide 7 or a section heading. A changed source leaves the previous citation intact.

| Relationship | Rule |
|---|---|
| Source → finding → question or decision | Preserve attribution and uncertainty. Several sources may support or contradict a finding. Accepting a finding does not approve a plan. |
| Epic → phase → task | Start with one primary phase per task and allow ungrouped work. A task may appear in several views under the same ID. |
| Task → prerequisite → task | Record direction, confirmation and the condition needed to proceed. A proposed link does not block work. Flag cycles for resolution. |
| Task ↔ PR | Allow multiple PRs per task and multiple tasks per PR. Keep unmatched PRs visible. A suggested match needs verification. |
| PR title → commit title → release delta | Retain the source GitHub release link and environment for staging and production. Preserve original entries through grouping and editorial changes. Group by repository and PR number when known. Keep per-service membership and version ranges. Distinguish co-changes from deployment requirements and retain deferral reasons. Verify deployment separately. |
| PR ↔ deployment → release | Record repository, PR number, revision, build, environment, time, result and source. A rollback is a later event. Preserve earlier deployments. |
| Feature → case → run → step capture | A feature contains many test cases. A case defines one test. A run executes a revision of that case. Each capture belongs to an ordered step of that run. |
| Criterion ↔ evidence | A test can cover several criteria. A criterion may need more than one observation, including measurements outside the UI. |
| Snapshot → report or deck | Pin the versions consulted and disclose unavailable evidence. A current report may refresh. A historical report keeps its original basis. [Presentation](presentation-ux.md) refreshes require explicit selection and preserve locked slides. |

Use stable step identities across runs. Match steps before comparing pixels. A deleted workspace step should produce a removal and preserve the pairing of the subsequent request screens. Treat different viewports, different scenarios or unavailable captures as explicit comparison limitations. Keep run verdict, visual difference and human review disposition independent.

## Who may change what?

| Record | Proposed authority |
|---|---|
| Notes, sources and findings | Contributors and authorized agents may add material with attribution. Preserve the distinction between the requester, the agent and the author of the underlying evidence. |
| Question classification and decision | The responsible human side. An agent may offer a second opinion. Routing for unaddressed questions remains open under U3. |
| Plan agreement | Product and Engineering confirm the same revision of shared direction and constraints. Track [branch agreements](plan-map-ux.md) independently so unrelated work can proceed. |
| Task agreement | Engineering confirms. Product also confirms when the task changes product expectations. The trigger policy remains open under U2. |
| Delivery observation | An authorized person or importer records source evidence. A deployment observation cannot approve a contract. |
| Materiality and baseline decisions | A human confirms impact or accepts a replacement baseline. Preserve the reason and prior state. |

“Owner” describes accountability for a commitment. The existing decision defers a separate privileged Owner role. Presentation audiences do not grant access.

## Readiness and progress

Ask these questions independently. For low-risk work, reference existing agreements and keep new content short. Record only what the assignee needs to proceed.

1. **Can we plan?** Product and Engineering understand the outcome, boundaries and consequential uncertainties well enough to design and estimate.
2. **Can we commit?** The relevant contract is sufficient, the required people agree, and no blocking question remains for that commitment. An accepted uncertainty needs a responsible person and handling plan. A delegated choice needs a decision maker and boundaries.
3. **Can we start?** The assignee confirms readiness and the required prerequisites hold. Approval, implementation and deployment are different possible prerequisite conditions. The [Task map](task-map-ux.md) shows each condition and its status. Trusted evidence can satisfy objective conditions. Subjective conditions require human confirmation.
4. **What reached users?** Show backlog, to do, in progress and in review alongside per-PR merge and staging or production observations. Keep unknown, failure and rollback visible. A task with one deployed PR and another in review is only partially delivered.
5. **Is the task complete?** Verify the deliverable against the agreed criteria and applicable checks. Cite the evidence. Missing evidence stays visible.
6. **Did it work?** Compare observed outcomes with the intended change. A passing UI test can show the path works while customer completion remains unmeasured.

Report execution, outcome, knowledge and health separately. For example, all implementation tasks may be complete while a new access risk puts the release commitment in doubt. Explain the risk and next decision instead of deriving confidence from a percentage.

## Change and recovery

A proposal identifies its target, input revisions, author, rationale and proposed operations. On review, compare those inputs to the current objects. If a person already answered the question, show the conflict and preserve both accounts. Rejecting a proposal must leave the agreement untouched. Replaying the same reply should not duplicate work.

Keep agreement history separate from Workshop snapshots. People can name snapshots manually. Brief generation automatically captures a snapshot and records the source revisions used. Restoring one artifact preserves unrelated work and previous citations. For a material edit, the agent identifies potentially affected commitments and explains the path. A person confirms the scope. Reopen only affected agreements and notify downstream owners. During review the prior agreement stands. Warn on potential impact and block dependent work only for a human-confirmed conflict. Investigate merged work and flag deployed changes for remediation and verification. The pilot still uses the existing approval reset and “Still OK” behavior.

## Mapping to v2

This describes behavior, not a database migration. Reuse these existing boundaries first.

- [Epic, Summary, Link, Version, Thread and HistoryEntry](../../packages/model/src/v2/types.ts) already represent much of the domain. Extend them where a round trip through the existing formats preserves meaning.
- [Provenance](../../packages/model/src/v2/provenance.ts) and [summary parsing](../../packages/formats/src/v2/summary.ts) are starting points for evidence. A text tag alone cannot guarantee that a historical source remains retrievable.
- [Delivery parsing](../../packages/formats/src/v2/delivery.ts) and [Storyline grouping](../../apps/web/src/v2/delivery.tsx) already describe phases and delivery in part. Keep existing IDs and links. A free-text report needs verification before it can support a deployment claim.
- [Task rules](../../packages/model/src/v2/rules/status.ts) currently derive planning status and approval dependencies. Execution gates and human verification need distinct checks.
- [Attachment limits](../../packages/model/src/v2/attachments.ts) and peer replication make large capture histories a separate storage decision. Trial redacted files and durable references. Verify access from a second device, retention and behavior after removal before sharing real captures.

Choose storage only after testing compatibility, offline edits and reconnection. Preserve unknown fields, source attribution and old-board access during the pilot.
