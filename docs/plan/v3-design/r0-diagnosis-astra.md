## 1. Root issues (ranked, max 6)

**1. The system cannot reliably tell someone when they’ve checked enough.**  
*Principle — Phase 6.6, “Stop investigating when the responsible person confirms sufficient understanding.”*  
`shell.js:110–157` builds For you separately from the workspaces. Engineering’s suggested dependency and pending execution confirmation in `plan/index.js:507,635–645` are absent. Meanwhile, two Story editorial proposals count as actions. An empty inbox cannot establish that nothing consequential remains. **Cost — manage, monitor.**

**2. People must reconcile competing interpretations of the same facts.**  
*Principle — “One reality, multiple perspectives.”*  
After U12 agreement in planning, `shell.js:133` tells Theo OR-4 is ready. `tasks/index.js:509` still waits for OR-1. Worse, `features/index.js:972–978` reduces every non-open classification, including regression, to `labelReviewed`; `evolution/index.js:500,609` interprets that as an expected change. **Cost — mutual understanding, update, monitor.**

**3. Document maintenance generates obligations independently of decision importance.**  
*Principle — Phase 8.7, “Material changes require human-confirmed revalidation of affected agreements only.”*  
`brief/index.js:640–644,719–724,965–975` counts optional reviews and reopens every completed reviewer on the first text edit to a section. A typo can create work for multiple people. Publication adds another outstanding-item acknowledgment. **Cost — create, update.**

**4. The prototype makes the team manage the transformation of knowledge into work.**  
*Principle — “Sufficiency over completeness”; Phase 2.7, proportional planning.*  
`workshop/index.js:542–561`, `brief/index.js:36`, `plan/index.js:79–89,635–669` expose source selection, nine-section drafting, reviewer allocation, branch agreements, branch selection, proposal freshness and execution signatures. Even a small increment inherits substantial coordination machinery. **Cost — create, manage, mutual understanding.**

**5. Verification is fragmented across independently maintained records.**  
*Principle — Phase 4.5, “Project information should support decisions, not merely display activity.”*  
OR-3 requires checking task criteria and PRs (`tasks/index.js`), journey verification (`features/index.js:764`), deployment reconciliation and separately recorded manual verification (`evolution/index.js:589–609,1067–1084`). Someone must assemble the answer to “Does this work for users?” **Cost — monitor, manage.**

**6. Reporting becomes another product to maintain.**  
*Principle — Phase 5.8, “Reporting should be generated from shared project knowledge.”*  
`story/index.js:191–214` offers separate product and version progress proposals covering overlapping facts. `presentation/index.js:1733–1797` adds slide-level refresh selection and wording protection. A delivery change creates editorial review work alongside operational work. **Cost — update, monitor.**

## 2. Inventory of checking load

**E** = essential human judgment or understanding. **B** = derived information or bookkeeping the system can carry and expose on demand.

| View | E | B |
|---|---|---|
| Shell | My decisions, requests, commitments | Counts, mentions, following, completed items, agent jobs, connectivity |
| Workshop | Intent, credible evidence, conflicting findings, consequential omissions | Artifact arrangement, selection, relationships, attribution, overlapping investigations, snapshots, generation progress |
| Story | Outcome, current reality, material changes, next decision | Chapters, version narratives, illustrations, duplicate editorial proposals |
| Brief | Problem, scope, exclusions, assumptions, proposed experience, success criteria, unresolved questions | Section completeness, citations, reviewer assignments, review counts, comparisons, publication history |
| Plan | Approach, alternatives, rationale, blockers, affected agreements, consequential dependencies, commitment | Branch bookkeeping, graph layout, proposal generation, freshness, signature tracking |
| Tasks | Owner, deliverable, boundaries, readiness, prerequisites, acceptance, exceptions | Phase grouping, dependency calculations, delegation conflicts, agent runs, PR states, deployment tracking, history |
| Features | Expected versus observed behavior, consequential regressions, baseline acceptance | Run matching, step ordering, captures, pixel differences, freshness, test coverage |
| Evolution | Material release discrepancies, unresolved risk, ship/hold decision | Commit attribution, release grouping, environment comparisons, rollbacks, verification logs, reruns, changelog |
| Presentation | Audience, purpose, consequential claims | Layout, branding, sequencing, timing, snapshots, refresh, export |

## 3. Concepts count

**At least 75 contextual labels**, counting distinct meanings within each vocabulary, collapsing names, task IDs and wording variants. Excludes navigation and ordinary controls.

- **Inbox (9)** — Needs action, Mentions, Following, Done, Decisions, Reviews, Tasks, Questions, Agent requests.
- **Agent (4)** — Working, Complete, Interrupted, Needs attention.
- **Brief (7)** — Working draft, Published, Reviewed, Review pending, Review reopened, Required, Optional.
- **Uncertainty (5)** — Question, Assumption, Contradiction, Risk, Blocker.
- **Agreement (9)** — Agreed, Partial, Open, Decided awaiting confirmation, Change proposed, Reopen requested, No agreement recorded, Waiting on Product, Waiting on Engineering.
- **Dependency (3)** — Suggested, Confirmed, Rejected.
- **Task (11)** — Not proposed, Ready to start, Waiting, Blocked, In progress, Prep only, In review, Deferred, Partly deployed, Live in production, Done.
- **Visual review (7)** — Open, Expected change, Unexpected regression, Needs investigation, Dynamic content, Test problem, Deferred issue.
- **Evidence (7)** — Baseline, Capture pending, Unverified, Verify in production, No recorded run, Passed, Missing capture.
- **Release (10)** — Planned, Deployed, Failed, Out-of-date evidence, Unknown, Verified, Skipped, Issue, Ready, Not ready.
- **Deck (3)** — Snapshot up to date, Source changed, Newer evidence.

Sources are the respective `index.js` status definitions and renderers, plus `shell.js`.

**Overlaps:** pending/open/waiting; reviewed/agreed/verified; ready/committed; done/live/deployed; missing/unknown/unverified. Several distinctions matter, but people currently have to interpret their relationships themselves.

## 4. Principle-based simplification

**Two surfaces.**

1. **Shared plan** — living outcome, evidence, scope, decisions, unresolved questions, commitments and actual results. Freeform input alongside it.
2. **My work** — decisions and executable commitments requiring me, with supporting evidence inline.

Generate maps, history, comparisons and presentations on demand from those records.

**Five core concepts:** outcome, evidence, question, decision, commitment.

**One attention rule:** Show me something only when it materially changes my understanding, requires my judgment, or changes what I can or must do next.

## 5. What you are unsure about

This is a source-based review. `USABILITY-TEST.md` reports agent walkthroughs, not human testing. Some inconsistencies may be simulation shortcuts. The deeper problem survives fixing them: the product assigns people responsibility for maintaining representations of work alongside doing the work itself.
