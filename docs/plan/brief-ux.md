# Brief UX agreement

**Locked on 19 December 2026.** These eight decisions define the experience to prototype. [Workshop](workshop-ux.md) owns the Brief. [Story](story-ux.md) links to it. Reviewing a section acknowledges understanding. Publishing a Brief records the team's current understanding. The Plan Contract governs approval for execution.

## 1. Core sections and adaptive content

Use nine core sections in every Brief.

1. Executive summary
2. Problem and motivation
3. Intended outcome
4. User experience and illustrated flows
5. Scope and exclusions
6. Success criteria
7. Assumptions and uncertainties
8. Open questions and contradictions
9. Source references

Add sections when the project needs them, such as business rules, architecture, data models or migration strategy. Every section supports diagrams, pictures, comparisons and embedded source references.

## 2. Continuous reading and section review

Use a wide, continuous document with collapsible chapter navigation and visible review progress. Readers can scroll or jump to an unresolved section. Each section shows its own review status, sources, discussions and agent actions.

## 3. Editing and investigation

Select text, a diagram node or a screenshot region to edit, suggest a change, discuss, investigate with an agent or inspect sources. People with editing permission can edit directly. People can accept, modify or dismiss proposals individually. Agents propose revisions and people decide what enters the draft. Attribute every edit and preserve its history.

## 4. Working draft and publication

The first agent summary starts the working draft for Brief v1. Save edits continuously. A human explicitly publishes an immutable version. Subsequent edits accumulate in the working draft until the next publication. Flag previously reviewed sections for another review when their content changes. Preserve each published version's sources and the Workshop snapshot used for generation.

## 5. Review assignments

Agents suggest reviewers based on the section and available participants. People can adjust assignments, mark reviewers required or optional and request more expertise. Show each reviewer's status. Everyone can read, comment and suggest changes regardless of assignment.

## 6. Publishing with open items

Before publication, summarize section coverage, sources, visuals, pending reviews, unresolved questions and contradictions. Let the publisher inspect issues or explicitly acknowledge outstanding items and publish. Preserve the review status and outstanding items with that version. Carry them forward into planning.

## 7. Comparing versions

Without an agent, let readers compare text, diagrams, flows, images, section additions and removals, and source references. With a connected agent, offer an explanation of what changed and why, plus an on-demand investigation of potential effects on plan decisions, tasks and feature verification. Label potential effects as findings for review.

## 8. Moving into the Plan map

Follow the [Plan map UX agreement](plan-map-ux.md). After publication, offer **Start manually** and **Generate Plan map**. A connected agent can propose outcomes, requirements, decisions, open questions and alternatives. Link each generated node to its originating Brief section and supporting evidence. When a map exists, propose changes to affected branches only. Preserve unrelated decisions and manual layout. Publishing alone never changes the map or approves work.

## Prototype checks

- Follow a diagram node to its source, challenge it and inspect the agent's proposed revision before accepting it.
- Change a reviewed section. Verify that its review reopens while unrelated reviews remain intact.
- Publish with a pending required reviewer and a contradiction. Verify explicit acknowledgment, then find both items in planning.
- Compare the working draft with the last publication offline. Connect an agent and request an impact investigation.
- Start a map manually, then request a proposal from a later Brief. Trace a proposed change to evidence and verify that unrelated branches stay in place.
