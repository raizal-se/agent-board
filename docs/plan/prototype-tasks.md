# Prototype tasks for review

**UX-00–08 built · UX-09 agent review passed on build r4; people testing and team review pending.** The IDs below are local to this review. The [shared interactions](shared-interactions.md) and [sample project](prototype-assignments.md) apply to all tasks. The example case is Agent Board itself, defined in [CASE.md](../../apps/web/prototype/parallel/CASE.md). Views were built by Opus 5.5 and Gemini 4 Neon; Codex (Astra) was replaced. The UX review and usability rounds are recorded in [UX-EVAL.md](../../apps/web/prototype/parallel/UX-EVAL.md) and [USABILITY-TEST.md](../../apps/web/prototype/parallel/USABILITY-TEST.md).

## How to read the plan

| ID | Deliverable | Owner | Dependency |
|---|---|---|---|
| UX-00 | Shared navigation, data and controls | Opus 5.5 Medium · lead | Review first |
| UX-01 | Story | Gemini 4 Neon Medium | UX-00 interface |
| UX-02 | Workshop | Opus 5.5 Medium | UX-00 interface |
| UX-03 | Brief | Opus 5.5 Medium | UX-00 interface |
| UX-04 | Plan map | Opus 5.5 Medium | UX-00 interface |
| UX-05 | Task map | Gemini 4 Neon Medium | UX-00 interface |
| UX-06 | Feature map | Gemini 4 Neon Medium | UX-00 interface |
| UX-07 | Evolution | Opus 5.5 Medium | UX-00 interface |
| UX-08 | Presentation | Gemini 4 Neon Medium | UX-00 interface |
| UX-09 | Integrated journey review | Opus 5.5 Medium · lead | Check pairs as they land. Finish after UX-00–08. |

## UX-00 · Make every workspace speak the same language

**Question** Can a reader move across workspaces without losing context?

**First handoff** Publish a shared test page, a mount function and a small set of navigation, selection, request and state-change callbacks. Supply empty, planning and delivery examples with stable IDs, sample actions and reusable screenshots. Provide shared typography, colors and one working example of each common control. Verify that a placeholder can open OR-2 and return to its previous view. Make these files and the untracked planning documents available in every worker checkout before splitting work.

**Continue in parallel** Finish the collapsible rail, header, canvas gestures, full-width previews, keyboard and touch access, For you, Agents and recovery states. Only the lead edits shared files, routing, fixtures and global styling.

**Pass** Opening a grouped action does not reduce the count. Resolving it reduces the count once. A disconnected request survives retry. Returning restores selection, zoom, filters and unsaved text.

## UX-01 · Orient a first-time visitor

**Own** `story/` · [Story agreement](story-ux.md)

**Build** Product and version narratives, illustrated chapters, shared progress, next action and section proposal review. Offer idea entry and direct artifact collection on an empty board.

**Pass** A newcomer can explain the goal and find the next action. Switch to v2.7.0, open the release and return. A pending edit leaves accepted content visible. A missing visual does not hide the narrative.

## UX-02 · Turn scattered materials into a draft

**Own** `workshop/` · [Workshop agreement](workshop-ux.md)

**Build** Arrange sources, change display mode, connect artifacts, pin a question and compare two agents’ proposals. Choose sources for a brief and capture the input snapshot. Demonstrate a shared reference changing and selective restoration.

**Pass** An offline viewer can collect sources. After connecting, request generation explicitly. Interrupt and retry once. Open exactly one Brief v1 from the chosen sources. Rejecting a proposed rearrangement leaves the layout intact.

## UX-03 · Review the agent’s interpretation

**Own** `brief/` inside Workshop · [Brief agreement](brief-ux.md)

**Build** A wide illustrated draft with the nine core sections, reviewer assignments, contextual editing, version comparison and publication. Include the unresolved U12 question (what the For-you badge counts).

**Pass** Edit a reviewed section and show which review reopened. Acknowledge outstanding items before publication. Compare with the preserved version offline. Open the proposed branch in Plan map with evidence attached.

## UX-04 · Agree on independent branches

**Own** `plan/` · [Plan map agreement](plan-map-ux.md)

**Build** Expand D07, compare the U12 counting options, inspect evidence and classify uncertainty. Demonstrate a proposed revision and human confirmation of impact. Select agreed branches for an execution proposal.

**Pass** The unresolved U12 count decision blocks OR-4 while eligible work proceeds. One shared prerequisite appears once. Revising a branch preserves unrelated agreement and manual layout. Follow a generated task back to its source.

## UX-05 · Find safe parallel work

**Own** `tasks/` · [Task map agreement](task-map-ux.md)

**Build** Phase containers, condition-labeled links, adaptive cards, ready filters and delegation conflict review. Open the individual task workspace and inspect per-PR delivery, task criteria and phase outcomes.

**Pass** Explain why merged PR #311 does not finish OR-4. Identify work that can start together. Inspect a shared-file warning before delegating. Follow OR-2 to verification and return to the selected task.

## UX-06 · Inspect a journey without running the product

**Own** `features/` · [Feature map agreement](feature-map-ux.md)

**Build** Journey and Test case views, screenshot replay, annotations, health and coverage, baseline selection and per-change comparison. Reuse the existing captures. Simulate missing evidence and incompatible runs.

**Pass** Compare v2.6.0 and v2.7.0. Accept the complete For-you route while leaving the "Plan review" label change open. The approved baseline stays intact. Trace a difference to the release and back to the exact step.

## UX-07 · Explain a release and guide verification

**Own** `evolution/` · [Evolution agreement](evolution-ux.md)

**Build** A simulated GitHub Releases timeline, original PR entries, illustrated changes, environment comparison, candidate readiness, reconciliation and guided verification. Use v2.7.1-rc.1 readiness as the candidate example.

**Pass** Open PR #304 and its comparison from v2.7.0. Distinguish stale evidence from a failed deployment. Show #306 missing from production. For v2.7.1-rc.1, separate the failed staging build from its contents (#311, #312) and the accepted OR-6 risk. Exclude announcement generation.

## UX-08 · Present the same evidence to three audiences

**Own** `presentation/` · [Presentation agreement](presentation-ux.md)

**Build** Audience, scope, purpose and duration choices, editable outline, branded full-screen slides, presenter tools, contextual replay and selective refresh. Show the PPTX export sequence as a labeled preview.

**Pass** Engineering, Product and Stakeholder tell different stories with consistent delivery facts. Keep usability marked as not yet measured. Return from a journey to the same slide. Private notes stay off the audience display. A source change leaves the live deck stable.

## UX-09 · Rehearse the integrated product

**Own** Integration review and shared fixes. Return local issues to the owner of the affected view.

**Check as pairs arrive** Story to Workshop, Workshop to Brief, Brief to Plan, Plan to Tasks, Tasks to Features, Evolution to Features, Presentation to evidence. Run both forward and return paths.

**Pass** Complete the [four end-to-end exercises](prototype-assignments.md#integration-review) on desktop and phone. Include keyboard use, offline and interruption cases. Record wrong turns, broken links, inconsistent facts and follow-up changes. Review the connected experience before production implementation.

## Proposed scheduling and limits

After review, the lead publishes the UX-00 interface first. Use one isolated change set per workspace under `apps/web/prototype/parallel/`. Each worker owns its folder and can use sample destinations while adjacent work is in progress. Start canvas-heavy tasks first if capacity is limited. The lead completes the shell and integrates pairs continuously. UX-09 reuses the lead thread.

On the checked host, one lead plus eight workers fits the configured global ceiling of ten if other threads leave room. Provider limits and actual throughput are unverified. Start one worker per provider, inspect the first usable interactions and queue times, then fill the remaining slots as capacity allows. Reassign queued work before duplicating any active assignment.

This round tests interactions with simulated external services. Production integrations and generating a real PowerPoint file are separate implementation work. The mixed-model run is an exception to the usual Opus-only child-thread preference.
