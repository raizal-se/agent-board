# Task map UX agreement

**Locked on 19 December 2026.** These ten decisions define the experience to prototype. The [Plan map](plan-map-ux.md) supplies agreed branches and an execution proposal for human review. Preserve links to the originating plan nodes when work enters the Task map.

The map helps a team answer three questions. What can start now? What can run in parallel? What evidence will let the next task start?

## 1. Dependency-driven phases

Use the whiteboard for task flow and current delivery state. Draw each phase as a container with a title, short description and expected outcome. Place connected task cards inside. Phase numbers communicate the intended journey. Tasks in later phases can start as soon as their own prerequisites hold. Allow explicit phase-wide prerequisites where necessary. Agents propose arrangements that expose safe parallel work.

## 2. Adaptive task cards

Keep readiness, execution and delivery distinguishable at every zoom level. A merged PR can coexist with unfinished implementation.

| View | Visible information |
|---|---|
| Overview | Task ID, title, status and blockers |
| Normal | Add owner, agent activity, dependencies and PR status |
| Detailed | Add description, estimate, acceptance progress, individual PRs, environments and discussions |

Double-click a card to enter its dedicated task workspace.

## 3. Finding work

Filter the same canvas by All, Ready to start, In progress, Blocked, Review or Mine. Keep spatial relationships visible. Support filtering by expertise, assignee, phase and capability. Selecting a task highlights upstream prerequisites and downstream work.

An optional recommendations panel shows ready tasks, how much work each unlocks and which can run concurrently. Let people locate a task on the map or take it directly. Agents can recommend an execution strategy.

## 4. Ownership and delegation

Every task has an accountable human owner. The owner can work independently, delegate to their own agent or collaborate with it. Allow selection and delegation of multiple ready tasks together. Keep each task's conversation, activity, implementation evidence and PR references separate during parallel work.

## 5. Conflict-aware execution

Before starting parallel assignments, assess dependencies, overlapping files, shared interfaces, API contracts, schemas, configuration, business logic, active branches and PRs. Explain likely conflicts. Recommend parallel work, isolated branches or worktrees, sequencing or an additional prerequisite. Let people inspect, adjust or override the strategy. File overlap alone does not establish a conflict.

## 6. Conditions on dependencies

Show the required condition and its current state on each connection. Conditions can include agreement, artifact availability, implementation readiness, merge, staging, production, passed verification or a custom prerequisite. Trusted evidence can satisfy objective conditions automatically. Subjective conditions require human confirmation.

For example, agreeing on an API contract can release frontend, backend and test preparation in parallel. E2E verification can wait for staging without delaying those tasks.

## 7. Delivery across PRs

Show a compact delivery summary on each task. Expand it to inspect each PR's repository, branch, author, description, review, CI, merge commit and time, deployment history, releases, verification evidence, failures and rollbacks. A PR can serve multiple tasks through one shared record. Preserve partial delivery across repositories and environments.

Offer a Delivery view across phases. Link to the [Feature map](feature-map-ux.md) for verification evidence and to Evolution for release history.

## 8. Task completion

Agents propose a task-specific definition of done during planning. Humans review it before execution. Show criteria and supporting evidence individually. Research may finish with reviewed findings, while a feature may require deployment and passing E2E checks. Track task completion, feature verification and observed product outcomes separately.

## 9. Phase completion

Show explicit exit criteria alongside the expected outcome. Agents propose criteria, trusted evidence updates applicable checks and a human confirms completion. Distinguish required and optional work. Allow optional items to move or be deferred. Retain the rationale and history of superseded tasks. Independent work can start before the phase closes.

## 10. Individual task workspace

| Section | What people do |
|---|---|
| Overview | Inspect the Task Contract, objective, scope, acceptance criteria, definition of done, dependencies and plan links. |
| Whiteboard | Use the existing canvas for diagrams, designs, code references and technical exploration. |
| Execution | Follow assignments, implementation plans, agent activity and progress. |
| Delivery | Inspect PRs, CI, deployments and verification evidence. |
| History | Trace decisions, revisions, approvals and activity. |

Support contextual discussions, pins and agent investigation throughout. Provide a direct return to the Task map.

## Prototype checks

- Agree on an API contract. Find three newly ready tasks in different phases and trace the condition still blocking E2E verification.
- Select independent tasks for delegation. Inspect a shared-file warning, adjust the strategy and follow each assignment separately.
- Open one task with PRs in review, on staging and in production. Find a shared PR from a second task and trace a failed verification to its evidence.
- Confirm a phase outcome while deferring optional work. Verify that superseded work retains its history and unrelated tasks keep their readiness.
- Open a task, pin a question on its whiteboard, inspect the agent response and return to its phase.
