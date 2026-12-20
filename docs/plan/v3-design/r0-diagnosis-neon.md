### 1. Root issues (ranked)

1. **Every planning step became a permanent workspace with its own human gate.**
   - **Principle broken:** [planning-principles.md](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L11-L22) (*Sufficiency over completeness*; *"A plan should be as easy to understand as it is to create"*) and [§IV](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L233) (*"mechanisms... None of them is the purpose itself"*).
   - **Evidence:** Going from idea to shipped check requires passing six separate gates: accept Workshop findings + pick Include/Review/Exclude ([workshop/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/workshop/index.js#L512-L577)), review 9 Brief sections per reviewer + acknowledge Publish modal ([brief/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/brief/index.js#L658-L672)), sign Plan map branches + propose tasks ([plan/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/plan/index.js#L189-L200)), confirm Task contracts + phase outcomes ([tasks/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/tasks/index.js#L1-L60)), and triage 7-class visual diffs + baseline approval ([features/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/features/index.js#L226-L234)).
   - **Goal cost:** Destroys **create**, **manage**, and **update**—people service ceremony instead of reaching alignment.

2. **One reality is duplicated into 8 view-local state trees, forcing humans to cross-check for drift.**
   - **Principle broken:** [planning-principles.md](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L15) (*One reality, multiple perspectives*) and [Phase 7 #1/#3](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L159-L161).
   - **Evidence:** [sample.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/sample.js#L22-L54) shares only ~10 fields; each view hardcodes its own copy of U12, tasks, PRs, releases, and proposals. [shell.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/shell.js#L83-L103) even copies `BRIEF_SEED` and `SEEDED_PROPOSALS` to compute `For you`. [UX-EVAL.md](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/UX-EVAL.md#L10-L52) (B1, B2) shows deciding U12 or generating Brief v3 left stale contradictions across six views.
   - **Goal cost:** Breaks **update**, **monitor**, and **mutual understanding**—no single view can be trusted.

3. **Bookkeeping and audit trails are elevated to primary surfaces instead of surfacing only material changes.**
   - **Principle broken:** [planning-principles.md](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L14) (*Materiality over activity*), [Phase 1 #7](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L38) (*progressive disclosure*), and [Phase 5 #1–2](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L112-L113).
   - **Evidence:** Four views (`story`, `features`, `evolution`, `presentation`) are overlapping read/verification lenses over the same 6 tasks and 14 PRs. [evolution/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/evolution/index.js#L190) alone has 6 sub-tabs; [tasks/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/tasks/index.js#L353-L354) has 5 task tabs, 7 status filters, 4 field filters, and a Delivery view; [workshop/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/workshop/index.js#L413) has 2 scopes × 4 panel tabs.
   - **Goal cost:** Overloads **monitor** and **mutual understanding**—material decisions (like U12) drown in operational telemetry.

4. **Enterprise-grade process is imposed on a 2–6 person trusted team.**
   - **Principle broken:** [planning-principles.md Phase 2 #7](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L54) (*depth proportional to consequences*) and [Phase 8 #9](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L186) (*smallest useful version*).
   - **Evidence:** [PRODUCT.md](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/PRODUCT.md#L11-L17) targets 2–6 trusted teammates with *"only minutes between other work."* Yet the prototype adds per-section required/optional Brief reviewers, per-branch Plan reopen workflows, story points + 4 worktree conflict strategies ([tasks/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/tasks/index.js#L355-L360)), release-note amendments ([evolution/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/evolution/index.js#L53)), and 3×4×7 slide-deck permutations ([presentation/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/presentation/index.js#L8-L47)).
   - **Goal cost:** Punishes **create**, **manage**, and **update** with boring overhead.

5. **Agents multiply human review queues instead of absorbing bookkeeping.**
   - **Principle broken:** [planning-principles.md §I](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/planning-principles.md#L16) (*Human accountability, agent assistance*) and [product-vision.md](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/product-vision.md#L85) (*"If agents create more review work than they save, narrow the proposal"*).
   - **Evidence:** Agents emit separate human-review queues in five views: Workshop findings/links/layout arrangements, Story section rewrites ([story/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/story/index.js#L191-L217)), Brief section proposals, Plan/Task suggested links, and Feature map gap proposals. Even [shell.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/shell.js#L110-L157) splits `For you` into 4 tabs × 5 groups.
   - **Goal cost:** Turns **manage** and **mutual understanding** into full-time copy-editing of agent proposals.

---

### 2. Inventory of checking load

- **Shell ([shell.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/shell.js)):** `For you` decisions & approvals (**Essential**); Mentions/Following/Done tabs, Agent jobs list, View-as (**Derived/bookkeeping**).
- **Story ([story/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/story/index.js)):** Intended outcome & next decision (**Essential**); 3 scope tabs, 4 chapters, agent section-prose proposals + word diffs, visual maturity badges, missing-capture toggles (**Derived/bookkeeping**).
- **Workshop ([workshop/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/workshop/index.js)):** Contradictions & open questions on raw sources (**Essential**); Product vs Version scope, C/P/E display modes, connection labels, proposed layout ghosts, Include/Review/Exclude per source, snapshots/restore, impact assessment, activity log (**Derived/bookkeeping**).
- **Brief ([brief/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/brief/index.js)):** Scope, success criteria, open questions (**Essential**); 9-section per-reviewer required/optional sign-offs, reopened-review banners, working-draft vs earlier-draft vs published version tabs, Compare diff mode, Publish acknowledgment modal, flow-step region pins (**Derived/bookkeeping**).
- **Plan map ([plan/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/plan/index.js)):** Shared direction, key decisions & rejected alternatives, blocking questions (U12) (**Essential**); per-node agreement status across 10 nodes, reopen-with-evidence forms, capability selection checkboxes to "Propose tasks", auto-layout (**Derived/bookkeeping**).
- **Task map ([tasks/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/tasks/index.js)):** Task contract (objective, criteria, owner) & real blockers (**Essential**); Map vs Delivery toggle, 7 status + 4 field filters, 5 task tabs (incl. per-task Whiteboard pins), story points, 4 delegation conflict strategies, Phase exit criteria sign-offs, PR-per-task tables (**Derived/bookkeeping**).
- **Feature map ([features/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/features/index.js)):** Did the shipped behavior match intent? (**Essential**); Journey vs Case view, 4 comparison refs (browser/viewport compatibility), 7-class visual diff triage, ignore rules, step pins, separate baseline-approval gate, JSON report import (**Derived/bookkeeping**).
- **Evolution ([evolution/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/evolution/index.js)):** What is live and what blocks the next release? (**Essential**); 6 sub-tabs (Releases, Features, PRs, Compare, Verify, Candidate), As-released vs Current snapshots, PR-to-deploy reconciliation, manual guided-verification checklist, release-note amendments (**Derived/bookkeeping**).
- **Presentation ([presentation/index.js](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/presentation/index.js)):** Sharing current state with outsiders (**Essential**, on demand); audience/scope/purpose/duration builder, per-slide lock/hide/duplicate/reorder, snapshot-freshness diffing, branding, presenter timer (**Derived/bookkeeping**).

---

### 3. Concepts count

A newcomer faces **~66 distinct statuses, states, and classification labels** across the shell and 8 views:
- **Shell (9):** `Needs action`, `Mentions`, `Following`, `Done`; `Working`, `Complete`, `Needs attention`, `Interrupted`; `Connected / Offline`.
- **Workshop (13):** `Proposed`, `Accepted`, `Open`, `Resolved`; `Include`, `Review`, `Exclude`; `New`, `Revised`, `Resolved`; `Affected`, `Contradiction`, `Unchanged`.
- **Brief (10):** `Reviewed`, `Review pending`, `Review reopened`; `Required`, `Optional`; `Working draft`, `Earlier draft`, `Published`; `Undecided`, `Agreed`.
- **Plan map (14):** `Agreed`, `Partial`, `Open`, `Decided · waiting on Theo`, `Change proposed`, `Reopen requested`, `No agreement recorded`, `Waiting on Engineering`, `Waiting on Product`; `Question`, `Assumption`, `Contradiction`, `Risk`, `Blocker`.
- **Task map (10):** `Not proposed`, `Ready to start`, `Waiting on OR-*`, `Blocked by U12`, `In review`, `In progress`, `Partly deployed`, `Live in production`, `Done`, `Deferred` (plus `Still OK`).
- **Feature map (12):** `Open · Needs review`, `Expected change`, `Unexpected regression`, `Needs investigation`, `Dynamic content`, `Test problem`, `Deferred issue`; `Baseline`, `Defect`, `Unverified`, `Passed`, `No recorded run`.
- **Evolution (8):** `Deployed`, `Deployed · unverified`, `Planned`, `Deployment failed`, `Out-of-date evidence`, `Waiting to go live`, `Missing from deploy`, `Unknown`.

**Heavy overlaps:**
- *Not ready:* `Open`, `Pending`, `Undecided`, `Waiting on…`, `Blocked`, `Unverified`, `Unknown`, `No agreement recorded`.
- *Not yet decided:* `Proposed`, `Suggested`, `Draft`, `Working draft`, `Unconfirmed`, `Candidate`, `Pending proposal`.
- *Yes / Done:* `Agreed`, `Approved`, `Confirmed`, `Reviewed`, `Accepted`, `Verified`, `Passed`, `Live`, `Done`.
- *Changed after yes:* `Reopened`, `Change proposed`, `Reopen requested`, `Still OK`, `Stale`, `Amendment proposed`.
- *Something wrong:* `Question`, `Contradiction`, `Risk`, `Blocker`, `Defect`, `Unexpected regression`, `Flag`.

---

### 4. Principle-based simplification

Collapse the 8 views into **3 surfaces** backed by **1 shared record** (aligned with [contracts-and-health-proposal.md](file:///Users/raizal.pregnanta/projects/agent-board/docs/plan/contracts-and-health-proposal.md)):

1. **Plan (merges Story + Workshop + Brief + Plan map):** One living document for intent, outcome, scope, decisions, and open questions, with attached sources/notes in a drawer and a single dual-approved Plan Contract. No separate Brief publication gate or 9-section reviewer matrix.
2. **Work (Task map simplified):** The agreed tasks with owner, dependencies, criteria, and linked PR/deploy evidence. Taking a task = accepting it.
3. **Reality (merges Feature map + Evolution + Epic summary):** One derived status view answering three questions—*Done* (live + criteria met), *Unknown* (blocking questions + unmeasured outcomes), *At risk* (failed checks / deploy gaps)—with links to evidence. Presentation becomes an on-demand **Export / Present** action, not a workspace.

**Minimum concepts (11 total):**
- **Objects (4):** `Source`, `Decision`, `Question`, `Task`.
- **Question states (2):** `Blocks` / `Doesn't block` (with owner + note).
- **Agreement states (3):** `Draft`, `Agreed`, `Changed (Still OK)`.
- **Task states (4, derived):** `Blocked`, `Ready`, `In progress`, `Done`.

**Single rule deciding what a person ever has to look at:**
> **Show a person only items that block the next human commitment they own, or that materially invalidate an agreement they already signed; everything else stays collapsed as drill-down evidence.**

---

### 5. What I am unsure about

- **Spatial canvas value:** I only read source code, not live user sessions ([USABILITY-TEST.md](file:///Users/raizal.pregnanta/projects/agent-board/apps/web/prototype/parallel/USABILITY-TEST.md) has agent walkthroughs only). Some teams may genuinely think better spatially in Workshop or Task map than in a structured doc/list.
- **Visual diffing frequency:** If Agent Board's team ships heavy UI changes daily, a dedicated visual-comparison drawer inside *Reality* may still earn its keep—even if the 7-class triage and separate baseline gate do not.
- **Presentation demand:** If external stakeholder demos happen weekly, a lightweight auto-generated slide mode may still be worth keeping as an export view, provided it has zero manual slide-management state.
