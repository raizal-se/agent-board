# Workshop UX agreement

**Locked on 19 December 2026.** These ten decisions define the experience to prototype. See the [Story agreement](story-ux.md) for how people arrive here and the [interaction model](product-vision.md) for how planning continues.

Workshop is where people collect unfinished ideas, investigate conflicting evidence and generate a versioned Brief. A team can start with one note and organize the canvas as its understanding grows.

## 1. Freeform canvas

Drop, move, resize, connect and group artifacts on an infinite whiteboard. Organization is optional. Select material to ask an agent to group it, find relationships, identify contradictions, summarize it or suggest missing information. Preview and approve proposed changes before the agent rearranges the canvas.

## 2. Artifact display

Start each artifact in **Preview**. Let people resize it and switch modes in place.

| Mode | What readers see |
|---|---|
| Compact | Thumbnail, title and metadata |
| Preview | Meaningful content such as the first page or a selected slide |
| Expanded | A readable document, interactive prototype or full-size image |

Double-click an artifact to open a dedicated full-screen viewer.

## 3. Connections

Draw an arrow without filling out a form. Optionally assign a relationship, add a custom label or ask an agent to interpret the connection. Show agent suggestions as dashed lines until accepted. Preserve the distinction between an unlabeled connection and an assertion such as “contradicts.”

## 4. Discussions

Start a discussion on the entire Workshop, a group, an artifact or a precise location such as a paragraph, slide, screen or image region. Each level supports human replies, agent investigation and resolution. Mark unresolved discussions on the canvas. Include relevant unresolved discussions as uncertainty when generating the Brief.

## 5. Brief generation

Keep **Generate brief** visible near the materials. If the viewer’s agent is offline, offer **Connect your agent** first. Connecting alone never starts generation.

By default, the agent suggests which sources to include, which need review and which to exclude. Let the person inspect and adjust that selection before generating. **Generate from selection** and **Generate from all** skip the suggested selection. Show waiting and processing states while people continue collecting material.

The first agent summary becomes **Brief v1**. For every version, preserve references to the exact sources used and the Workshop snapshot taken during generation. Workshop owns the Brief. Story links directly to it. Generating a draft leaves plan approvals and committed tasks unchanged.

## 6. Changes and impact

Flag new or revised materials and resolved discussions. A person can request an impact assessment that identifies affected Brief sections, contradictions and sections that appear unchanged. Let the person inspect the evidence and decide whether to request a revision. Keep earlier versions and their source references accessible. Neither assessment nor regeneration runs automatically.

## 7. Product and version scope

Keep reusable material in the Product Workshop. Give each version its own Workshop. A version can reference an artifact from the product or a previous version without copying it. When the original changes, flag the change in every affected Workshop. Historical Brief citations keep pointing to the revisions originally used.

## 8. Agent interaction

Selecting artifacts exposes **Summarize**, **Compare**, **Investigate**, **Organize** and **Ask AI**. Show progress near the selection. Return findings as proposed canvas objects with links to their sources. People can inspect, discuss, edit, accept or dismiss each finding independently. Accepted findings become artifacts eligible for Brief generation. Keep chat available for deeper discussion.

## 9. Parallel assignments

Each person controls their own agent. Show everyone the owner, scope, progress and proposed results of active assignments. Before starting an investigation, let people see overlapping work. Multiple agents can explore the same materials in parallel from different perspectives.

## 10. History and restoration

Maintain a chronological activity log with attribution. Support manual named snapshots and automatic snapshots during Brief generation. Let people inspect and compare past states and restore an individual artifact while preserving everyone else’s work.

## Prototype checks

- Drop a deck and screenshot, switch display modes, pin a question to a slide and inspect the original in full screen.
- Have two people investigate the same selection. Each can see the other’s assignment. Accept one finding, dismiss another and verify the layout stays put until a rearrangement is accepted.
- Review suggested sources and generate v1. Repeat with each shortcut. Verify each version identifies its inputs and snapshot.
- Update a shared source and resolve a discussion. Check the affected Workshops, request an assessment and compare the proposed revision with v1. Verify the original citation still opens.
- Restore one artifact from a snapshot after a teammate has moved another. Verify the teammate’s change survives.

See the [Brief UX agreement](brief-ux.md) for section review, publication, comparison and the transition to the Plan map.
