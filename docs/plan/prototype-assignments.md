# Parallel UX prototype assignments

[Review the ten draft tasks, owners and dependencies](prototype-tasks.md)

**Proposed work split.** The [seven shared conventions](shared-interactions.md) and the eight linked workspace agreements define the interaction requirements. These assignments describe the next prototype round. They are not implementation status.

## Shared example and ownership

Use the simulated Notification Centre project in the [existing walkthrough](../../apps/web/prototype/journey.html), its [sample records](../../apps/web/prototype/journey.js) and [captures](../../apps/web/prototype/captures/). Keep real release data separate. Use three starting states so each track can work independently.

| Starting state | Shared facts |
|---|---|
| Empty | A newcomer can describe an idea or bring a document. No draft or connected agent is assumed. |
| Planning | Decision 04 covers opening the correct request after an access check. The expired-link destination is unresolved. NC-44 needs a human decision. NC-43 can proceed independently once its own prerequisites hold. |
| Delivery | NC-42 and PR #248 connect the direct link to v1.8.0. Compare the v1.7.0 and v1.8.0 approval journeys. The shorter route was intended. The button label change needs separate review. PR #251 logs failures and leaves NC-44’s fallback unresolved. Completion rate remains unknown. |

The integration owner prepares the shared shell, canvas controls, reusable source previews, navigation history, inbox, agent panel and simulated state. Publish sample IDs and transitions first. Each track owns only its workspace views and interactions. Use the same sample objects for source links, assignments, decisions, task readiness, captures and releases. Keep proposed changes distinct from confirmed changes. Simulate external services and label sample evidence.

## Parallel tracks

Each track can start from a sample state before upstream screens exist. Deliver one clickable path, one recovery path and a handoff to a specific object. Include desktop and touch behavior. Use the linked agreements for detailed prototype checks.

| Track | Question to answer | Demonstration and handoff |
|---|---|---|
| [Story](story-ux.md) | Can someone understand the product and choose a next step without help? | Show both empty entry paths, then the illustrated product and version views. Open the relevant Workshop source or release. |
| [Workshop](workshop-ux.md) | Can someone turn scattered evidence into a first draft? | Select sources, inspect an agent proposal, reconnect after interruption and generate Brief v1 once. Preserve the snapshot. |
| [Brief](brief-ux.md) | Can a reviewer challenge the interpretation and carry open questions forward? | Pin the expiry question, revise one section, compare drafts, acknowledge open items and propose a Plan map branch. |
| [Plan map](plan-map-ux.md) | Can people see what can proceed despite uncertainty? | Inspect Decision 04, compare fallbacks and propose work from agreed branches. Check that an unresolved fallback affects only dependent work. |
| [Task map](task-map-ux.md) | Can an engineer find safe parallel work and explain a block? | Inspect NC-44 and PR #251, review a delegation conflict and follow NC-42 to the approval journey. |
| [Feature map](feature-map-ux.md) | Can a reviewer separate an intended change from a possible regression? | Replay both journeys and inspect the label change. Leave the baseline intact. Open the exact release and preserve the return path. |
| [Evolution](evolution-ux.md) | Can someone locate and verify what shipped? | Trace the release delta to PR #248 and the affected step. Simulate missing GitHub data. Separately test the documented multi-service example. |
| [Presentation](presentation-ux.md) | Can three audiences get different explanations grounded in the same evidence? | Preview a branded deck, inspect a journey and return. Keep notes private and show how the sequence will appear in PPTX, the only export format. |

## Integration review

1. Start with an empty board. Reach Brief v1 through each Story entry path. Disconnect the agent during generation. Reconnect and verify one request produces one draft.
2. Trace a question from Brief to the Plan map and NC-44. Confirm that reading it leaves the badge unchanged. Resolve it once, check the count once and verify that unrelated work stayed available.
3. From Evolution open the exact changed step, then the task, decision and source. Return through browser history and verify canvas position, zoom, selection, filters and draft text.
4. Show the release in a stakeholder deck. Explore the alternate journey and return. Verify that the presenter’s private notes stay hidden and no measured business result is invented.

Record where a first-time participant hesitates, what they expected and which interaction to revise before production work.
