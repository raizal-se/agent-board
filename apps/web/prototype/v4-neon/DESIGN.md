# Agent Board v4 (Neon): One Clarity Record, Four Visual Lenses

## Core idea in one sentence

An Epic is one shared record viewed through four visual lenses (Gather, Understand, Shape, Agree) where a Before/After Story orients newcomers in seconds, a generated Path Map exposes trade-offs and dashed-amber gaps, and Agree settles what is still unclear by concrete example and owner rather than collecting signatures.

## Architecture: how visuals stay true to one record

Every visual in `v4-neon` is either a pure function of `store.js` or a clearly marked freeform thinking space that never alters the plan until promoted. No diagram coordinates, duplicate counts, or manual status flags are stored separately.

```mermaid
flowchart LR
  SP["Freeform Scratchpad (7.2)\nNot in plan yet"] -->|Promote| R
  KB["Existing Repo & Docs (7.6)\n#300/#310, needs-you.ts"] -->|Pull| R
  R[("One Shared Epic Record\nsources · story · scope · pillars\ndecisions · gaps · areaChecks")]
  R -->|Pure derivation| V1["1. Gather\nEvidence wall"]
  R -->|Pure derivation| V2["2. Understand\nBefore/After + live badge"]
  R -->|Pure derivation| V3["3. Shape\nSVG Path Map + Scope fence"]
  R -->|Pure derivation| V4["4. Agree\nGap simulators + Scoped diff"]
  V4 -->|0 blockers| LIN["Linear Summary (7.7)\nTasks live in Linear"]
```

Three live proofs of one-reality integrity inside the prototype:
1. **Settling `U12` in Agree** updates Understand's live `For you` badge preview, turns `C3`'s dashed-amber edge solid teal on Shape's Path Map, rewrites criterion `C3.1`'s example, records decision `D10`, and verifies the agent's `finding` source.
2. **Editing `C2.1` (Demo 2: Change arrives)** bumps only `C2` to `v2`. Shape marks only `C2`; Agree shows an inline word diff only to Design and Engineering (the areas covering `C2`), leaving QA untouched and clear.
3. **Freeform Scratchpad notes** live inside a dashed thinking zone in Gather and never pollute Shape or Agree unless promoted.

## The 4 steps

### 1. Gather ("What do we already have?")
- **See:** A visual evidence wall (real `ab-epic-board.png` screenshot with callout, `needs-you.ts` code snippet, rehearsal notes, roadmap quote) beside **Search existing knowledge first** (past reverts `#300/#310`, shipped M0/M1 capability, `EpicCard.tsx`) and a clearly marked **Freeform thinking space**.
- **Do:** Filter sources (`Unchecked`, `Existing`, `Observed`), toggle source verification, pull existing repo/doc findings in one click, drop quick notes with zero required fields, and promote notes into a Source or Open Gap.
- **Understand:** Nothing is shared yet; everyone sees each claim's origin, what already exists in the repo, and what a human still needs to verify.
- **Principles:** 6.1, 6.2, 7.6 (search existing knowledge first), 7.2 (freeform thinking beside structured knowledge), 7.4 (origin and verification status), 2.2 (freeform thoughts become structured through investigation).

### 2. Understand ("What kind of project is this?")
- **See:** A newcomer Story centred on a visual **Today vs. Desired Reality** split (the v2.6.0 `For you 3` screenshot beside a live, record-derived `For you` schematic whose badge updates as `U12` resolves), a **Why now** callout, a **Known vs. Assumed** two-column ledger, team stakes, and a 20-second **Check understanding by applying the plan** scenario.
- **Do:** Scan the visual shift in under 30 seconds, inspect sources, challenge an assumption into an Open Gap, or apply the plan to a concrete case (1 plan approval + 3 task questions) to test comprehension.
- **Understand:** What the product is, what breaks today, what reality we want instead, why now, who feels it, and what is verified versus assumed.
- **Principles:** Intent before action (1.1), progressive disclosure (1.7), Evidence before assumption (5), living overview (5.5), Proposed Principle 1 (understanding shown by applying, not signing), Proposed Principle 3 (one place for any newcomer).

### 3. Shape ("Which path do we take?")
- **See:** A **Planning depth selector** (`Light`, `Standard`, `Thorough`) matched to the cost of being wrong; a pure-derived **Interactive SVG Path Map** (`Sources -> Pillars -> Decisions & Gaps -> Criteria`) where solid edges mark settled lineage and dashed amber edges expose gaps by position; an interactive **Scope fence** (`In`, `Explicitly Out`, `Later`); **Key decision cards** showing crossed-out rejected options; and **Observable criteria** with concrete examples.
- **Do:** Click any node on the Path Map to trace upstream evidence and downstream impact; move items across the Scope fence; edit a criterion to trigger scoped re-check; adjust planning depth.
- **Understand:** Which path we took, what was rejected and why (so dead ends like `#300` do not repeat), what stays out of scope, and where unresolved uncertainty blocks criteria.
- **Principles:** Preserve reasoning (1.5), proportional depth (2.7), separate scope from future aspirations (6.3), observable success criteria (6.5), Larkin & Simon spatial lookup without a drifting canvas.

### 4. Agree = Collecting clarity ("What isn't clear yet?")
- **See:** A top **Clarity banner** counting open clarity blockers (not signatures), a 4-area coverage strip (`Product`, `Engineering`, `Design`, `QA`), a centre-stage **Unclear Queue** with **live simulators** (`U12` badge counter and `U14` draft-safety preview), and role-scoped **Check your area** cards showing inline word diffs when a material change hits.
- **Do:** Preview how each option changes the UI and criterion, then settle each gap via **Decide now**, **Assume with a named owner and revisit trigger**, or **Defer out of scope**. Confirm your area with a 1-line application note, confirm scoped diffs (`Still clear for my area`), raise new gaps, and copy the settled Plan Contract for Linear once zero blockers remain.
- **Understand:** Exactly what still blocks confident commitment, who owns every open gap or assumption, and when the Plan Contract is ready for Linear.
- **Principles:** Shared understanding before commitment, Sufficiency over completeness (3.4, 3.5), each role validates its area (2.6), scoped revalidation on material change (8.7), complement Linear (7.7), Proposed Principles 1 and 2.

## What we deliberately left out and why

- **Task boards, kanban columns, PR lists, and release pipelines:** Tasks live in Linear (7.7). Rebuilding them turns Agent Board back into "just another Linear", which hurt v3.
- **Editable manual node canvases:** Research (`research-visual-thinking.md`, Cherubini 2007, WCAG 2.5.7) shows manual canvases drift from the record and break keyboard use. Freeform thought lives in Gather's scratchpad; Shape's map is 100% generated.
- **Per-step approval gates and signature checklists:** Separate gates created bookkeeping queues in `parallel`. Steps are open lenses; only Agree collects clarity for the next commitment.
- **Phone layout:** Explicitly desktop-only for this round.

## What's still unclear (open questions)

1. **Where does the "Explain it back" check belong in daily team use?** A 20-second scenario check in Understand verifies newcomer comprehension without rubber-stamping, yet on a 5-person team it could feel redundant for authors. Should it appear only for viewers who have not edited the Epic, or become the confirmation interaction inside Agree's area check?
2. **How should the Path Map scale past 6 to 8 pillars or 15+ sources?** At 4 sources and 3 pillars the 4-column SVG reads cleanly at 1240px, but larger Epics could tangle cross-links. Should larger Epics focus the map on one selected Pillar at a time?
3. **What is the lightest boundary between Gather's scratchpad and agent synthesis?** One-click drafting fits a fresh Epic, but once a team drops 5 new notes mid-planning, should the agent propose incremental diffs to Understand and Shape or wait for explicit per-note promotion?
4. **How tight should the Linear handoff link be?** Agree currently produces a copyable Plan Contract summary. When a later scope change happens in Agent Board, should it push a scoped change note into the linked Linear project, or stay one-way until proven useful?
