# Agent Board v3 — Proposal (Gemini 4 Neon)

## 1. Design in one sentence

One shared Epic record viewed through **three question-led surfaces**—`For you`, `Plan`, and `Progress`—where agents handle linking, evidence, and health derivations silently so a small async team touches only decisions, agreements, and factual discrepancies.

## 2. Surfaces

A collapsible **Agent chat** bar in the shell is the main input everywhere (scoped to the open object) so chat updates the board directly.

|Surface|Question answered|Who opens it, when|Principle|
|---|---|---|---|
|**For you** *(drawer; default if > 0)*|What needs my decision or action right now?|Anyone returning async with minutes to spare.|Materiality over activity; Phase 6.6.|
|**Plan** *(Contract + `Sources` & `History`)*|What are we achieving, what is agreed, what is open?|Product & Engineering shaping ideas, signing, deciding questions, adapting scope.|Intent before action; Shared understanding; Phase 7.2.|
|**Progress** *(`Epic summary` + `Tasks` + evidence + `Export PPTX`)*|Are we reaching the outcome, who owns what, what is at risk?|Engineers taking tasks; QA checking readiness; anyone asking *"Is it working?"*.|Outcomes over outputs; Phase 4.3 & 4.5.|

`Plan` and `Progress` stay separate because agreeing what to build and verifying reality answer different questions; pinning `Epic summary` above `Tasks` keeps outcome beside execution.

## 3. Concepts (closed list)

**5 objects** (one Yjs Epic doc):
1. **Source** — raw input/evidence (doc, capture, note, finding, PR/CI/deploy fact), tagged `Fact` or `Unverified`.
2. **Plan** — living contract: `Direction` (why/scope), `Success criteria`, `Capability` branches.
3. **Decision** — signed choice, rationale, rejected alternatives.
4. **Question** — uncertainty, contradiction, or discrepancy (`U12`, failed rc, UI diff) attached to Direction, Capability, or Task, with one addressee.
5. **Task** — work under a Capability: objective, criteria, dependencies, owner, linked PR/deploy facts.

**12 states** (zero hand-picked; all derived from signed records/facts):
- **Agreement (3)** *(Plan/Capability/Task)*: `Draft`, `Agreed`, `Changed` *(diff + `Still OK`)*
- **Question (2 active → closed)**: `Blocks` *(default)*, `Doesn't block` *(owner + note)* → `Resolved`
- **Task (5, derived)**: `Draft`, `Agreed` *(first missing check)*, `Ready`, `In progress`, `Done` *(verified & live)*
- **Success criterion (2, derived)**: `Unmeasured`, `Met`

## 4. Phase handoffs

```mermaid
flowchart LR
  S[Sources/Chat]-->|draft|P[Plan+Questions]
  P-->|dual sign|A[Agreed Plan]
  A-->|refs|T[Tasks: Eng sign+Take]
  T-->|auto link|D[PR/CI/Deploys]
  D-->|derive|H[Done·Unknown·At risk]
  H-->|edit/gap|C[Still OK/Warning/At-risk]
  C-.affected part only.->P
```

|Handoff|Carried automatically|What the person sees|
|---|---|---|
|**Thinking → Plan**|`Source` IDs keep `Fact`/`Unverified`; agent drafts `Plan`.|New decisions and blocking questions (`U12`) with citations. No Brief publish gate.|
|**Plan → Agreement**|Same `Plan` record.|One dual-approval bar (**Product + Engineering**). Questions block only what they touch.|
|**Agreement → Tasks**|Tasks reference Direction, Decisions, Questions (`U12 → OR-4`).|Engineering signs Task once (Product only if user-facing). **Take** = acceptance.|
|**Tasks → Delivery**|Watcher links PRs, CI/e2e runs, captures, deploys.|Silence while healthy; cards show state + **first missing check**.|
|**Delivery → Status**|`epicSummary(epic)` derives `Done`, `Unknown`, `At risk`.|Three lines atop `Progress` (`On track` if empty; no override).|
|**Status → Change**|Append-only `History` + per-branch hashes.|Branch edit → `Still OK` on that branch only. Direction edit → non-blocking warning. Mid-work Task edit → `"Changed since you started"`. Gap → `At risk` (1 owner).|

## 5. The attention rule

`For you` and its badge run one pure function, `needsYou(epic, viewer)`, on the single Epic record—never a copy or cap. An item reaches `viewer` **iff** one of four predicates holds:

1. **Plan sign-off:** `Plan` or a `Changed` Capability needs `viewer`'s side (`Product`/`Engineering`), or a `Direction` change awaits review.
2. **Blocking Question:** `Blocks`/unclassified `Question` addressed to `viewer` (including second-side confirmation like Theo on `U12`, or Product if user-facing).
3. **Task contract:** `Draft` Task needs `viewer`'s approval, or owned Task changed mid-work.
4. **Owned At-risk fact:** Unresolved delivery, CI, or visual discrepancy owned by `viewer`.

**Why it is trusted complete:** Uncapped (`max: Infinity`, badge = list total, each action once); action-cleared only (D08); closed-world (every blocking gate is one of these four predicates, so **0** means nothing waits on you). Non-blocking items (`Doesn't block`, FYI, agent prose) stay out.

## 6. Agents

**Silent bookkeeping (zero queue):**
- Inspect repo, docs, PRs, CI logs, deploys, captures; attach `Fact` citations.
- Link PRs/deploys to Tasks/criteria; reconcile planned vs live; collapse reverted noise (`#300`/`#310`).
- Fold suggested dependencies into `Draft` task contracts (reviewed once with the task).
- Generate summaries and PPTX on demand from live records.

**Only things agents may surface:**
1. Requested **Draft Plan** or **Draft Task Contract**.
2. **Blocking Question / Contradiction** (facts, options, one addressee).
3. **Factual Discrepancy (`At risk`)** (failed rc, missing prod PR, unexpected UI diff).

Agents never approve, decide, clear `At risk`, or open prose queues.

## 7. Removed or demoted from the 8-view prototype

|Old view|Disposition|Reason|
|---|---|---|
|**Story**|Removed|Duplicated `Plan`/`Status`; spawned prose-review queues.|
|**Workshop**|→ `Sources` drawer|Drops scope toggles, layout ghosts, Include/Exclude gates.|
|**Brief**|Merged → `Plan`|Drops 9-section reviewer matrix and Publish gate.|
|**Plan map**|Merged → `Plan`|Drops per-node approvals and "Propose tasks" gate.|
|**Task map**|Simplified → `Progress`|Drops story points, conflict modes, 5 sub-tabs, 11 statuses.|
|**Feature map**|→ `Outcome checks` drawer|Drops 7-class triage/baseline gate; diffs raise `At risk`.|
|**Evolution**|→ `Release check` drawer|Drops 6 sub-tabs/amendments; shows discrepancies only.|
|**Presentation**|→ `Export PPTX` action|Drops slide editor, locking, freshness queues.|
|**Shell tabs & jobs**|→ secondary log|Keeps `For you` strictly trusted for blockers.|

## 8. Principle check

|Principle|How v3 meets it|
|---|---|
|Intent before action|`Plan` anchors Direction and criteria before tasks.|
|Shared understanding before commitment|One dual-signed Plan; `U12` blocks only `OR-4`.|
|Sufficiency over completeness|Two question states (`Blocks`/`Doesn't block`); no 9-section gates.|
|Clarity without sacrificing autonomy|Tasks define objective + criteria; taking = accepting.|
|Evidence before assumption|Sources tag `Fact`/`Unverified`; `Done`/`Met` require evidence.|
|Materiality over activity|`For you` uses 4 blocking predicates; `Progress` highlights gaps.|
|One reality, multiple perspectives|One Yjs record + pure rules drive all surfaces and PPTX.|
|Human accountability, agent assistance|Agents link/reconcile silently; humans own signatures and risk calls.|
|Adaptability over rigidity|Per-branch `Still OK`, non-blocking Direction warning, append-only `History`.|
|Outcomes over outputs|`Epic summary` splits `Done` tasks from `Met` criteria; done ≠ outcome.|

## 9. Walkthrough (`CASE.md`: U12 & OR-4)

1. **Shape (`Plan`):** You drop `roadmap` + `board` in `Sources` and prompt chat. Theo's agent attaches `finding` (`Fact: max ?? 3`), drafts `C1`–`C3`, `D07`–`D09`, criteria, and raises **`U12`** (`Blocks` `OR-4`, to You). *(1 prompt.)*
2. **Agree (`Plan`):** You click **Approve (Product)** *(1 click, 1 check)*. Theo approves Engineering via `For you` *(1 click, 1 check)*. `C1`/`C2` unlock; `U12` blocks only `OR-4`.
3. **Commit (`Progress`):** Theo approves contracts and clicks **Take** on `OR-1` *(2 clicks, 1 check)*. Kai, Ines, Lena take `OR-2`/`OR-3`, `OR-5`, `OR-6`.
4. **Resolve U12 (`For you`):** You pick **"Each action once"** *(1 click, 1 check)*. Theo clicks **Confirm** *(1 click, 1 check)*. `OR-4` becomes `Ready` once `OR-1` finishes.
5. **"Is it working?" (`Progress`, 19 Dec 10:42):** **0 clicks, 1 glance** at `Epic summary`: `Done` (2/6 live, 1/4 criteria met); `Unknown` (usability unmeasured); `At risk` (`rc` failed [Lena], `#306` missing [Kai], `7d3f0b2` diff [You]).
6. **Clear & adapt:** You open `7d3f0b2`, check before/after, mark **Doesn't block** *(2 clicks, 1 check)*. Adding a 5th criterion on `C3` triggers `Still OK` **only** on `C3` for Theo *(1 click, 1 check)*.

**Totals:** **You: 4 clicks, 4 checks** (+1 prompt). **Theo: 5 clicks, 4 checks.**

## 10. Prototype scope (no-backend minimum)

- **Single store + pure rules** (`needsYou`, `deriveTaskState`, `epicSummary`) across all surfaces; zero local copies.
- **3 surfaces + shell:** `For you` (uncapped badge, inline actions); `Plan` (`Sources`, dual approval, inline `U12`, per-branch `Still OK`); `Progress` (`Epic summary`, `Tasks` with `Take` = accept, first missing check, evidence drawer for `#306`/rc/`7d3f0b2`, `Export PPTX` preview).
- **Harness:** `View as` (`You`/`Theo`/`Kai`/`Lena`), `Planning`/`Delivery` (`CASE.md`), "Simulate edit" (`Still OK` & Direction warning). WCAG 2.2 AA keyboard/focus.

## 11. Biggest risk or doubt

1. **Spatial thinking:** Demoting `Workshop` into `Sources` cuts ceremony, yet some teammates think spatially during early ideation; an optional lightweight canvas inside `Sources` may be needed.
2. **Quietness vs. async awareness:** Blocking-only `For you` earns trust, but teammates across Indonesia/Singapore may worry about missing non-blocking shifts (`Direction` warnings, `Doesn't block` notes) unless `Progress` shows a short *"Changed since your last visit"* line without reviving an activity feed.
