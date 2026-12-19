# Agent Board · Product vision and interaction model

19 December 2026 · Product direction for review

[Planning principles](planning-principles.md) · [Shared knowledge model](shared-knowledge-model.md) · [Implementation roadmap](implementation-roadmap.md)

## What a team should be able to do

A teammate who missed planning opens the board, understands the intended outcome, finds the next consequential decision and sees what depends on it. Later, someone looking at a changed screen can trace it back to the decision and evidence behind it. Both people can challenge the reasoning without reconstructing it from chat.

We will first use Agent Board to plan its own development. The practical test is whether an engineer can take one agreed task and proceed independently, and whether Product can explain what success would look like.

The [principles](planning-principles.md) and [prior owner decisions](../audit/roadmap.md#3-context) govern this direction. The [Story](story-ux.md), [Workshop](workshop-ux.md), [Brief](brief-ux.md), [Plan map](plan-map-ux.md), [Task map](task-map-ux.md), [Feature map](feature-map-ux.md), [Evolution](evolution-ux.md) and [Presentation](presentation-ux.md) UX agreements are locked. The [shared interaction agreement](shared-interactions.md) applies throughout. See the [parallel prototype assignments](prototype-assignments.md) for the next review. The [interactive exploration](../../apps/web/prototype/journey.html) uses simulated records. The [earlier journey](project-journey.md) explains why traceability matters. This document incorporates the subsequent decision to combine task flow and delivery state.

## One Epic, several ways in

Open the board on Product Story. Introduce the product, then guide readers to shared progress and the next step. A version selector opens the narrative for a specific version. On an empty board, offer both an initial idea and a direct route to bring materials into Workshop. Follow the [Story UX agreement](story-ux.md) for navigation, visuals and human review.

Open a shared object link at its target. Preserve the reader's place when following a reference and returning. Workshop owns the versioned brief. Link to it directly from Story and flag sources added since the latest draft in Workshop.

**For you** opens the complete list. Group decisions, approvals and proposed connections separately. The badge counts all outstanding actions for the viewer, regardless of preview limits or grouping. Reading an item leaves it outstanding. Keep informational activity separate. Each item explains why it needs attention, who can act and what it affects. If a second approver is missing, offer an invitation. Keep agent investigation available alongside a direct human answer.

| Workspace | What people do | What they carry forward |
|---|---|---|
| Workshop | Arrange notes, PRDs, decks, prototype pages, diagrams and discussions on a freeform canvas. Select sources for investigation. | Original artifacts, attributed findings, contradictions, questions and the versioned brief. |
| Plan map | Read the intended outcome and follow the chosen approach, alternatives, open branches and rationale. Inspect the evidence behind each branch. | A Plan Contract on the Epic, with separate Product and Engineering confirmations. |
| Task map | Follow dependencies through phase boxes. Inspect a task's agreement, prerequisites, PRs, environments and verification together. | An executable commitment and evidence of what happened. |
| Feature map | Walk through captured user journeys by feature and test case. Compare two runs and investigate changes. | Test results, human review decisions and links to affected work. |
| Story | Explore the product or one version through illustrated chapters, then follow links from Progress to the work. | What this version sets out to change, what shipped, what remains uncertain and which outcomes have been observed. |
| Evolution | Browse the existing release delta, illustrated notes and unreleased changes. Open the exact case, step and pair of runs behind a change. | A trace from a changelog entry to evidence and back. |
| Present | Choose an audience and enter a full-screen slide deck. | A guided account of the same records, with a visible version or snapshot date. |

### From first artifact to first brief

1. Anyone with attachment permission can drop files, add a note or paste a link. An agent can contribute through the same mirrored collection. Show authorship and let everyone inspect the originals. No brief or task is required.
2. Follow the [Workshop source selection flow](workshop-ux.md#5-brief-generation). Offer agent-assisted selection and shortcuts for selected or all materials. Show Generate brief above the Workshop sources. If the viewer’s agent is offline, offer Connect your agent first. Require an explicit request after connection. Show when the request is waiting or in progress. Let people continue collecting material.
3. The first agent summary is **Brief v1**. Give it a full reading surface with sources, intended outcome, proposed scope and open questions. Preserve contradictions and missing evidence. New uploads alone do not create revisions.
4. Discuss the draft. Flag source changes and offer an on-demand impact assessment before requesting a new version. Earlier drafts stay available. A human publishes the Brief and explicitly acknowledges outstanding items. Carry these into planning. Offer manual planning or an agent-proposed Plan map linked to the published evidence. A draft cannot grant approval or generate committed tasks.
5. Agree on shared direction and constraints. Select agreed branches for a task proposal that accounts for shared prerequisites and parallel work. Story continues to orient visitors as delivery evidence and outcomes become available.

### Canvas behavior

Keep the existing whiteboard conventions for pan, zoom, selection and discussion. At a distance show group names, outcomes and exceptions. At reading scale show cards and connections. Open details for sources, reviews and history. Offer jump-to controls and an ordered alternative to tracing lines, especially on phones. Layout changes never create dependencies.

- **Phase box.** Title, short description and expected result. A task card shows its owner, next action, active blockers and each PR's state. Select a card to see both prerequisites and downstream work. Label the difference between a satisfied prerequisite and a current blocker. A merged logging PR can coexist with an unresolved fallback on the same task.
- **Feature box.** Description, staging and production entry points, and a summary of the most recent comparable run. Each nested case has a title, intent, scenario, expected result, observed result and verdict. Each connected screenshot card identifies the screen and the action to take. A reviewer should be able to replay the journey without running the application.
- **Comparison.** Show added, removed and reordered steps alongside visual differences. Keep the expected change, unexplained difference and functional verdict distinct. Offer inspection, investigation and baseline review. Preserve the old capture and the reason for accepting a new baseline.

### Presentation behavior

Follow the [Presentation UX agreement](presentation-ux.md). Choose the audience, scope, purpose and duration. Apply project branding to predefined layouts. Export only to PowerPoint (.pptx). Provide next, previous, keyboard navigation and exit back to the originating view. Each slide can point to its supporting records.

| Audience | Example slide sequence |
|---|---|
| Engineering | Design choice → dependency path → implementation and deployment evidence → failing cases and next checks |
| Product | Intended behavior → before and after journey → unmet acceptance criteria → decision needed |
| Stakeholders | Intended outcome → observed result and confidence → delivery risk → decision or resource request |

Changing the audience, emphasis or wording leaves agreements intact. A request to change scope or timing opens a proposal for review.

## How people and agents work together

A person can ask in chat, select several objects and instruct their agent, request a review in a thread, or run a named workflow. Each entry point should use the same on-demand BB request and reply path. Start with selection and a single investigation. Add shortcuts when teams repeat an action.

1. **Scope the request.** Show the selected objects, versions and intended output. Search accessible board and organizational sources before asking for information again. Private agent sessions stay private. Only share an authorized excerpt or reference.
2. **Investigate.** Show the requesting person, agent and activity on the affected objects. Let people continue working. A second participant can request an independent review from their own agent.
3. **Return proposals.** Separate supported findings, inferences and missing evidence. Show proposed additions and edits beside the relevant source. Let a reviewer inspect, accept selected items, reject or request clarification. Surface stale inputs before applying changes.
4. **Decide.** Product owns expectations. Engineering owns feasibility and implementation choices. The responsible person classifies uncertainty and records decisions. The people committing resources own those commitments. The agent can challenge the answer and explain consequences.
5. **Remember.** Preserve the decision, rationale, source references and accountable person independently of the conversation. Notify only those whose understanding or commitments may need to change.

The current team pilot relies partly on trusted behavior. Human-only enforcement remains a separate engineering milestone. An agent must never supply a person's approval, silently change a commitment or accept a visual baseline.

## A walkthrough to evaluate

Use this fictional Notification Centre scenario to compare designs. The real pilot uses Agent Board's own work.

A brief asks reviewers to open a request directly from email. The design shows the happy path. Engineering's agent finds that access is checked but the brief does not say what an expired link should show. Product records the fallback. Engineering confirms feasibility. The unresolved question should hold up only work that depends on its answer.

After release, the feature map shows the workspace step disappeared as intended. The button also changed from “Approve request” to “Approve”. A reviewer flags that difference, opens the release and checks the related PR. If no evidence connects that PR to the label change, attribution remains unknown.

The stakeholder deck reports a shorter journey. Completion rate remains unknown until measured. A later decision about the label must leave the original release evidence intact.

## What would make us change course?

If the assignee still needs the planner to explain the work, inspect the missing context before adding fields. If readers cannot follow arrows, test the ordered path. If agents create more review work than they save, narrow the proposal. Stop investigating when the accountable people have enough evidence for the next commitment.
