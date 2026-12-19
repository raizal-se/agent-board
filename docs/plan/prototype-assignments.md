# Parallel UX prototype assignments

[Review the ten tasks, owners, dependencies and status](prototype-tasks.md)

**Work split.** The [seven shared conventions](shared-interactions.md) and the eight linked workspace agreements define the interaction requirements. These assignments describe the prototype round built in `apps/web/prototype/parallel/`. Status is tracked in the task list.

## Shared example and ownership

Use Agent Board itself: the Planning pipeline Epic and its "For you" increment, defined in [CASE.md](../../apps/web/prototype/parallel/CASE.md), with its [sample records](../../apps/web/prototype/parallel/sample.js) and the `ab-*` [captures](../../apps/web/prototype/captures/). Label illustrative items as such (CASE.md §15). Use three starting states so each track can work independently.

| Starting state | Shared facts |
|---|---|
| Empty | A newcomer can describe an idea or bring a document. No draft or connected agent is assumed. |
| Planning | D07 makes one rule derive both the full For-you list and its preview. U12, what the For-you badge counts, is unresolved. OR-4 needs that human decision. OR-3 can proceed independently once its own prerequisites hold. |
| Delivery | OR-2 and PR #304 connect the complete For-you list to v2.7.0. Compare the v2.6.0 and v2.7.0 For-you journeys. The complete list was intended. The "Plan review" label change needs separate review. PR #311 adds the count fixture and leaves OR-4’s unit unresolved. Usability remains unmeasured. |

The integration owner prepares the shared shell, canvas controls, reusable source previews, navigation history, For you, agent panel and simulated state. Publish sample IDs and transitions first. Each track owns only its workspace views and interactions. Use the same sample objects for source links, assignments, decisions, task readiness, captures and releases. Keep proposed changes distinct from confirmed changes. Simulate external services and label sample evidence.

## Parallel tracks

Each track can start from a sample state before upstream screens exist. Deliver one clickable path, one recovery path and a handoff to a specific object. Include desktop and touch behavior. Use the linked agreements for detailed prototype checks.

| Track | Question to answer | Demonstration and handoff |
|---|---|---|
| [Story](story-ux.md) | Can someone understand the product and choose a next step without help? | Show both empty entry paths, then the illustrated product and version views. Open the relevant Workshop source or release. |
| [Workshop](workshop-ux.md) | Can someone turn scattered evidence into a first draft? | Select sources, inspect an agent proposal, reconnect after interruption and generate Brief v1 once. Preserve the snapshot. |
| [Brief](brief-ux.md) | Can a reviewer challenge the interpretation and carry open questions forward? | Pin U12 (the badge-count question), revise one section, compare drafts, acknowledge open items and propose a Plan map branch. |
| [Plan map](plan-map-ux.md) | Can people see what can proceed despite uncertainty? | Inspect D07, compare the U12 counting options and propose work from agreed branches. Check that the unresolved U12 affects only dependent work. |
| [Task map](task-map-ux.md) | Can an engineer find safe parallel work and explain a block? | Inspect OR-4 and PR #311, review a delegation conflict and follow OR-2 to the For-you journey. |
| [Feature map](feature-map-ux.md) | Can a reviewer separate an intended change from a possible regression? | Replay both journeys and inspect the "Plan review" label change. Leave the baseline intact. Open the exact release and preserve the return path. |
| [Evolution](evolution-ux.md) | Can someone locate and verify what shipped? | Trace the release delta to PR #304 and the affected step. Simulate missing GitHub data. Separately check v2.7.1-rc.1 readiness. |
| [Presentation](presentation-ux.md) | Can three audiences get different explanations grounded in the same evidence? | Preview a branded deck, inspect a journey and return. Keep notes private and show how the sequence will appear in PPTX, the only export format. |

## Integration review

1. Start with an empty board. Reach Brief v1 through each Story entry path. Disconnect the agent during generation. Reconnect and verify one request produces one draft.
2. Trace U12 from Brief to the Plan map and OR-4. Confirm that reading it leaves the badge unchanged. Resolve it once, check the count once and verify that unrelated work stayed available.
3. From Evolution open the exact changed step, then the task, decision and source. Return through browser history and verify canvas position, zoom, selection, filters and draft text.
4. Show the release in a stakeholder deck. Explore the alternate journey and return. Verify that the presenter’s private notes stay hidden and no measured business result is invented.

Record where a first-time participant hesitates, what they expected and which interaction to revise before production work.

### Results (UX-09, 19–20 Dec 2026)

Run by an agent in Chrome on desktop (keyboard included), plus a scripted phone pass at 390×844 with touch.

| Exercise | Build r3 | Build r4 |
|---|---|---|
| 1 · Empty board to Brief v1, disconnect, one draft | Fail: Agents-panel disconnect did not interrupt; Delivery data leaked into Empty | Pass |
| 2 · U12 from Brief to Plan map and OR-4 | Pass (Decide far down the Tab order) | Pass |
| 3 · Evolution to step, task, decision, source, then Back | Fail: OR-3 linked D07; Task map Back lost zoom and pin | Pass |
| 4 · Stakeholder deck | Fail: demo-epic screenshots captioned as another product; focus lost while stepping | Pass after r4 follow-up (captions name the demo epic) |

Revised before production: one-click Connect agent; focus moves to the new view or panel heading, never the page body; toggles report their pressed state; phone touch targets of at least 40px; Brief no longer scrolls sideways on phone; Task map filters fold behind one button on phone. Full reports: UX-EVAL.md and USABILITY-TEST.md in `apps/web/prototype/parallel/`.

Still open: testing with 3–5 people (USABILITY-TEST.md), the team review, and the Presenter window (P), which was not exercised.
