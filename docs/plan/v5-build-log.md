# Agent Board v5 Build Log

## Task 0 — Copy and serve parallel
- **Files changed:** Created `apps/web/prototype/v5/` by copying `apps/web/prototype/parallel/` (`rsync -a --exclude=.omc --exclude=.claude`).
- **What was done:** Copied all static ES modules, CSS, fonts, and docs from `parallel/` to `v5/`. Left `parallel/` and the existing static server untouched.
- **Verification:** Confirmed directory listing of `apps/web/prototype/v5/` contains `index.html`, `shell.js`, `shell.css`, `sample.js`, `ui.js`, `inter.woff2`, `inter-license.txt`, and all 8 workspace subdirectories (`story/`, `workshop/`, `brief/`, `presentation/`, `plan/`, `tasks/`, `features/`, `evolution/`).
- **Notes / Browser checks:** Browser check (opening `/parallel/` and `/v5/` and verifying network requests) deferred to parent thread per sandbox rules.

## Task 1 — Remove shell entry points and the old inbox
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/shell.css`.
- **What was done:**
  - Reduced `pages` and `names` in `sample.js` to `['story','workshop','brief','plan']` / `['Story','Workshop','Brief','Plan map']`.
  - Removed Task map, Feature map, Evolution, Presentation and the rail `<hr>` divider from `chrome()` in `shell.js`.
  - Filtered `trace()`, `openAgents()`, `search()`, `preview()`, and `render()` against `pages`; discarded obsolete hash IDs on fallback and Story version IDs.
  - Removed `SEEDED_PROPOSALS`, `proposals`, `BRIEF_SEED`, `briefToReview`, `waitingOnTheo`, `taskStatus`, `PR_NOTES`, and old inbox tabs/groups (`Mentions`, `Following`, `Done`, `Agent requests`, `selectedTab`, `tab` handler). Replaced `forYou()` with an empty array until Task 22.
  - Pruned task, PR, hotfix, release, feature, label, Still OK, and Mine references from `records()`, `preview()`, `team()`, `search()`, `scenarios()`, and `path` dialog.
  - Cleaned up unused rail divider and inbox tab/group CSS in `shell.css`.
- **Verification:** `node --check` passed on `sample.js` and `shell.js`; grep confirmed none of the removed symbols or old inbox labels remain in `shell.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 2 — Cut Version Story and delivery content
- **Files changed:** `apps/web/prototype/v5/story/index.js`, `apps/web/prototype/v5/story/style.css`.
- **What was done:**
  - Removed `getScope`, version tabs (`Product Story`, `v2.7.0`, `v2.6.0`), hero switches, release dates, walkthrough strips, Progress section, `buildVisualCatalog`, comparison lightbox, capture simulation (`simulateMissing`), section proposal panels, previous text, regeneration/acceptance handlers, Concept view, idea-to-Story form, and Review/Publish paths.
  - Collapsed Story to a single route: empty state pointing to Workshop when no Brief exists, and a single narrative view with project introduction and current Brief link when a Brief exists.
  - Pruned matching CSS rules for removed tabs, proposals, diff previews, lightbox, and prototype disclosure from `story/style.css`.
- **Verification:** `node --check` passed on `story/index.js`; grep confirmed none of `getScope`, `v2.7.0`, `v2.6.0`, `OR-4`, `Progress`, `Compare`, `Review proposal`, `buildVisualCatalog`, `simulateMissing`, `Concept`, or `Publish` remain in `story/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 3 — Strip the Presentation studio
- **Files changed:** `apps/web/prototype/v5/presentation/index.js`, `apps/web/prototype/v5/presentation/style.css`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Stripped Studio (`renderStudio`), audience/scope/purpose/duration setup, outline/snapshot controls, manual slide and note editors, reorder/duplicate/hide/remove, tags, locks, branding, drift simulation, refresh drawer, `readLiveFacts`, task summaries, replay data, evidence chips, canned Q&A, and `data-page` actions from `presentation/index.js` and `presentation/style.css`.
  - Retained reusable `renderSlideStage`, `renderPresent`, `renderPresenterConsole`, `stepSlide`, timer (`fmtTimer`/`syncTimer`), slide overview, and `buildPptxSequence` + simulated export drawer in `mountSlideMode(...)` ready for Brief slide mode (Task 15).
  - Removed the unreachable `page!=='presentation'` exceptions in `shell.js`'s `fullscreen()` and Escape listener.
- **Verification:** `node --check` passed on `presentation/index.js` and `shell.js`; grep confirmed no `renderStudio`, `brand-set`, `data-drawer="refresh"`, `readLiveFacts`, `REPLAY_SCENARIOS`, `BRAND_SWATCHES`, `locked`, or `data-page` remain in `presentation/index.js`, and no `presentation` references remain in `shell.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 4 — Cut execution from Plan
- **Files changed:** `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`.
- **What was done:**
  - Removed task arrays (`tasks`, `shapes`, `blocks`) from `NODES`, `TASK_NODE`, `PHASE_INDEX`, `FALLBACK_PHASES`, task helpers (`oid`, `task`, `phases`, `planLink`, `committed`, `commitRecord`, `after`, `selectable`, `held`, `taskList`), `ab-task-board` execution screenshot, and all OR-1..OR-6 / PR #300..#311 references.
  - Deleted `taskLinks`, `taskRows`, `suggestedLink`, `plan(branches)`, `commitPending`, `proposalPanel`, header `Propose tasks` button, branch checkboxes (`data-pick`), commit/link/task handlers, `data-edit` input listener, and `tasks`/`planLink`/`committed`/`commitRecord` `uxchange` keys.
  - Kept map layout, pan/zoom, card details, source previews, and Brief links. Cleaned `.pick`, `.phase`, `.ptask` CSS from `plan/style.css`.
- **Verification:** `node --check` passed on `plan/index.js`; grep confirmed none of `TASK_NODE`, `OR-[0-9]`, `Suggested link`, `Propose tasks`, `Execution proposal`, `commitPending`, `proposalPanel`, `taskLinks`, `taskRows`, `suggestedLink`, `ab-task-board`, or `data-pick` remain in `plan/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 5 — Remove Workshop’s Brief tab and impact flow
- **Files changed:** `apps/web/prototype/v5/workshop/index.js`.
- **What was done:**
  - Removed the Brief and History tabs (per Task 5 and Owner Answer 2) from `renderTop` and `renderPanel`, plus `briefPanel`, `resultHTML`, `genChoice`, `impactHTML`, `historyPanel`, `syncVersions`, `SECTIONS`, `L.pick`, `L.impact`, `L.versions`, `L.snapView`, `L.compare`, and all corresponding `act` handlers (`pick`, `impact`, `ipreview`, `iclose`, `revise`, `ocmp`, `genagain`, `cite`, `snap`, `sview`, `restore`, `simmove`).
  - Rewired the top button directly to `startGen()` / `runGen()` for the first draft only, and to `Open Brief` (`#brief`) once a Brief exists, without version routing.
  - Preserved source revision simulation (`simrev`) in Product Workshop and as a prototype-only button in `renderTop` for populated demos.
  - Preserved Inspect → U12 (`act.u12`) and all canvas operations.
- **Verification:** `node --check` passed on `workshop/index.js`; grep confirmed none of `briefPanel`, `resultHTML`, `genChoice`, `impactHTML`, `historyPanel`, `syncVersions`, `L.pick`, `L.impact`, `Compare with Published`, `Request revision`, `Generate again`, `gen:suggested`, `tab:brief`, or `tab:history` remain.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 6 — Remove publishing and purge retired data and files
- **Files changed:** `apps/web/prototype/v5/brief/index.js`, `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/workshop/index.js`, `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/ui.js`; deleted `apps/web/prototype/v5/tasks/`, `apps/web/prototype/v5/features/`, and `apps/web/prototype/v5/evolution/`.
- **What was done:**
  - Removed Publish, acknowledgement, Published dialog, branch generation, published/earlier draft tabs, Compare effects/explanation, `pub()`, `draftNo()`, `pubs()`, `allVersions()`, `ITEM_LABEL`, `#309` regression note, label classification, and `OR-4`/`M2 T2.1`/`M3` references from `brief/index.js`; kept `lcsOps`/`wordDiff`/`sentences`/`textDiff` for History; enabled `to-plan` without publication gate; simplified route parsing to `#brief/count` and current section anchors. Also applied Owner Answer 16 in `brief/index.js` `renderConn` (disconnected shows only "Connect agent" action, no agent status label).
  - Replaced `!s.published` gate in `plan/index.js` with `!s.briefVersion`, removed `hasDraft()` and `v1`/`draft` Brief links, and pointed directly to Workshop when no Brief exists.
  - Stripped label-only baseline card (`old`), label thread (`t2`), OR-4 references, `ab-task-board` references, and `v2.7.0`/`v2.6.0` labels from `workshop/index.js`.
  - Deleted `TASKS`, `tasks`, `phases`, `planLink`, `committed`, `commitRecord`, `labelReviewed`, `baseline`, `release`, `candidate`, delivery-only dates, `published`, and `question.blocks` from `sample.js`; removed `tasks`, `features`, and `evolution` icons from `ui.js`; cleaned `jobTitle` in `shell.js`.
  - Deleted `tasks/`, `features/`, and `evolution/` directories under `apps/web/prototype/v5/`.
- **Verification:** `node --check` passed on every `.js` file under `apps/web/prototype/v5/`; confirmed the three retired directories no longer exist; grep confirmed no `ITEM_LABEL`, `#309`, `OR-[0-9]`, `PR-3`, `plan-review-label`, `publish-open`, `Available after publishing`, `Compare effects`, `hasDraft`, or `allVersions` remain.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 7 — Set the navigation and demo controls
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/shell.css`.
- **What was done:**
  - Renamed `Plan map` to `Plan` in `sample.js`; rendered the four flat siblings **Story · Workshop · Brief · Plan** in `chrome()` with no `ux-child` indentation at any width; removed Brief's nested parent fallback and `"Workshop › Brief"` search row.
  - Moved Search out of the rail and placed **For you**, **Agents**, **Search** in the header in order; kept `⌘/Ctrl+K` and `Alt+1–4`.
  - Marked View as (both topbar/avatar and For you dialog) and the scenario picker visibly prototype-only (`Prototype` tag); removed `Prototype build r6` copy.
  - Updated presets per Owner Answer 10 (`empty`, `planning`, `agreed`, `changed`), defaulting to `planning` (populated, U12 blocking).
  - Applied Owner Answer 16 in `shell.js` `openAgents()` and connect toast (removed "Agent offline" / "Agent connected" status labels; disconnected shows only "Connect agent" action).
- **Verification:** `node --check` passed on `sample.js` and `shell.js`; grep confirmed no `ux-child`, `Workshop › Brief`, `build r6`, `Plan map`, or `Agent offline` remain in `shell.js`, `shell.css`, or `sample.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 8 — Define and render the Brief contract
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/brief/index.js`, `apps/web/prototype/v5/brief/style.css`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Defined `BRIEF_SECTIONS` (exact 11 sections `s1`–`s11`: Summary, Problem and why now, Outcome and who it's for, User experience and flows, Technical approach, Scope and exclusions, Success criteria (expectations), Timeline / when, Assumptions, Open questions, Sources) and `buildBrief(...)` in `sample.js`, initializing `state.brief` in shared state before Brief mounts.
  - Updated `brief/index.js` to read/render directly from `state.brief`, moved old §5/6/7/8/9 to §6/7/9/10/11 in `ANCHORS`, `sectionFor`, `#brief/sN`, `#brief/count`, and Search's Brief targets in `shell.js`.
  - Added Technical approach (§5) using the existing finding and D07, Timeline / when (§8) without deployment dates, Assumptions (§9) with named owners, and generated §10 and §11.
  - Removed Add section and extra-section templates; preserved Workshop access from empty state and handled generation while empty view is mounted via `uxchange`.
- **Verification:** `node --check` passed on `sample.js`, `brief/index.js`, and `shell.js`; grep confirmed no `Add section`, `EXTRA_EARLY`, `REVIEWERS`, `writeReviews`, or `Mark reviewed` remain in `brief/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 9 — Share Workshop sources and generate the first draft
- **Files changed:** `apps/web/prototype/v5/workshop/index.js`, `apps/web/prototype/v5/sample.js`.
- **What was done:**
  - Reconciled `state.sources` with Workshop's `L.items` by ID via `seed()` and `syncSources()`; kept canvas coordinates/mode/size local so moving cards never changes source revision.
  - Added human-only `Checked` / `Not checked` badges on cards, Inspect toggle (`togglecheck`), and §11 Sources table (per Owner Answer 1). Editing a source resets `checked` to `false` (`Not checked`), while `simrev` ("Theo revises a shared source") arrives `Checked` by Theo (per Owner Answer 11 / TEN-1).
  - Updated Generate Brief button to read `"Generate Brief from N Checked sources"`, using Checked sources only, and constructing `state.brief` v1 via `buildBrief(..., { fresh: true })`.
  - Applied Owner Answer 16 in `workshop/index.js` `renderTop`: removed the `Agent connected` / `Agent offline` status pill so disconnected shows only the `Connect agent` action.
- **Verification:** `node --check` passed on `workshop/index.js`; grep verified `Checked` / `Not checked` badges, `togglecheck`, and `"Generate Brief from N Checked sources"`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 10 — Replace reviews with role confirmation
- **Files changed:** `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/brief/index.js`.
- **What was done:**
  - Deleted `briefReviews` reset in `shell.js` `update()` and updated `connectAgent()` toast to avoid agent status wording (Owner Answer 16).
  - Verified `roleGroupOf(state, name)` in `sample.js` maps You and Ines → Product, Theo and Kai → Engineering, Lena → QA (per Owner Answer 3).
  - Confirmed `brief/index.js` uses `Draft` / `Confirmed` / `Changed` only, checks `viewerRole() === s.owner` at click time in both body and side panel, keeps comments attached with the viewer's name without altering confirmation, stores confirmation on `state.brief.sections`, and leaves generated §§10–11 without owner or status.
- **Verification:** `node --check` passed on `shell.js` and `brief/index.js`; grep across all JS files under `v5/` confirmed none of `briefReviews`, `Mark reviewed`, `Next unresolved`, `Simulate review`, `REVIEWERS`, or `writeReviews` remain.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 11 — Create one set of unclear items
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/brief/index.js`, `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/workshop/index.js`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Created `state.items`, `makeU12()`, and `raiseUnclearItem()` in `sample.js` keyed by stable ID (`count` for U12, originating in `s4`, addressed to `Product`, defaulting to `Blocks`, with options, answer, rejected options, assumption, and assumptionOwner on the same object).
  - Removed `expiry`, global `agreed`, `question`, `UNIT_KEY`, `KINDS`, `WAITING`, `l.u12`, Workshop's split-string unit lookup, and the old two-person U12 proposal/conflict/reopen/simulation paths.
  - Added "Raise question" on owned Brief sections (separate from Comment); rendered open items on their originating section and derived §10 Open questions (`Blocks` and `Assumed`, with Answered items leaving §10 per Owner Answer 5) and §9 Assumed items from `state.items`.
  - Wired Workshop Generate Brief to turn unresolved pinned Workshop questions into `Blocks` items (Owner Answer 2), and wired Search (`shell.js`), Workshop Inspect, Brief, and Plan to read from `state.items`.
- **Verification:** `node --check` passed on all JS files under `v5/`; grep confirmed no `UNIT_KEY`, `expiry`, `ITEMS_V1`, `ITEMS_EARLY`, `waiting on Theo`, `l.u12`, `KINDS`, or `Classify uncertainty` remain.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 12 — Version changes without resetting the Brief
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/brief/index.js`.
- **What was done:**
  - Added `applyBriefSectionChange(state, secId, newText, { kind, by, at, note })` in `sample.js`: snapshots the prior Brief to `state.history.brief` before mutating, advances `brief.version` once, ignores no-op saves (`newText === sec.text`) and generated sections, keeps `Confirmed` on `Wording` edits (and leaves Story alone per Owner Answer 13), and sets only the edited section to `Changed` on `Meaning` edits (marking Story `stale = true`).
  - Updated manual editing in `brief/index.js` to buffer edits in `L.editText`, added the `"Wording only"` checkbox (off by default, per Owner Answer 6), and added `Save` / `Cancel` so typing without saving or cancelling creates no version.
  - Updated proposal acceptance in `brief/index.js` to carry `Wording` / `Meaning` toggle (`prop-kind`), enforce `viewerRole() === s.owner`, and route accepted edits through `applyBriefSectionChange`.
- **Verification:** `node --check` passed on `sample.js` and `brief/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 13 — Propose updates inside Brief
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/brief/index.js`.
- **What was done:**
  - Added `pendingMaterial(state)` in `sample.js` to compare Checked shared sources and their revisions against `state.brief.sourceRevs` (ignoring canvas moves and Not checked sources).
  - Rendered **New material · Update Brief** in Brief's header when `pendingMaterial(S).length > 0`, running the simulated agent only on click, proposing section-level changes with source citation and agent's `Wording`/`Meaning` label, recording handled revisions in `sourceRevs` to avoid duplicate proposals, and scrolling the first affected section into view automatically.
  - Enforced `viewerRole() === s.owner` on Accept/Reject and routed Accept through `applyBriefSectionChange` (Task 12), leaving Confirm inline on the `Changed` section so the Q24 path stays at 5 clicks (1. Theo revises a shared source → 2. Brief → 3. Update Brief → 4. Accept → 5. Confirm).
- **Verification:** `node --check` passed on `sample.js`, `brief/index.js`, and `workshop/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 14 — Generate and update the single Story
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/story/index.js`, `apps/web/prototype/v5/story/style.css`, `apps/web/prototype/v5/workshop/index.js`.
- **What was done:**
  - Added `buildStoryFromBrief` and `updateStoryFromBrief` in `sample.js` producing the exact 6 sections in order (**What is this**, **Who it's for**, **Why now**, **Today → Then**, **How it works**, **When**) with plain-language summaries (stripping file paths/code identifiers) and one visual per section (including a before/after visual for Today → Then).
  - Auto-generated the first Story on Brief v1 creation in Workshop (Owner Answer 7).
  - Displayed `Up to date` / `Out of date`, `"Based on Brief vN"` / `"Based on Brief vN · the Brief has changed since"`, and `"still being shaped"` for sections citing unconfirmed Brief sections.
  - Restricted **Update Story** to any Product person (You and Ines, per Owner Answer 14), enforced in the click handler and `updateStoryFromBrief`, saving prior Story snapshots to `state.history.story`.
- **Verification:** `node --check` passed on `sample.js` and `story/index.js`; grep verified `still being shaped`, `Up to date`, `Out of date`, `Update Story`, and `Based on Brief v`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 15 — Present the Brief directly
- **Files changed:** `apps/web/prototype/v5/brief/index.js`, `apps/web/prototype/v5/presentation/index.js`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Added **Present** button to Brief header; clicking loads `./presentation/style.css` if needed, hides `.bf`, preserves scroll/selection, and mounts `mountSlideMode(...)` from `presentation/index.js` inside Brief without adding a fifth route.
  - Built `buildBriefSlides()` deriving 1–2 read-only slides per Brief section (`s1`–`s11`, 13 slides total) from the live `state.brief`, `state.items`, and `state.sources` on entry, keyed by `${s.id}-1`/`${s.id}-2`.
  - Updated `shell.js` `fullscreen(on, { hideExitPill: true })` so Brief slide mode has one single Exit (Esc) control and Back always clears full screen.
  - Preserved full-screen present mode, Prev/Next + keyboard navigation, Presenter view (`P`), Overview (`G`), and simulated Export `.pptx` (Owner Answer 8).
- **Verification:** `node --check` passed on `shell.js`, `presentation/index.js`, and `brief/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 16 — Raise questions on slides
- **Files changed:** `apps/web/prototype/v5/presentation/index.js`, `apps/web/prototype/v5/presentation/style.css`.
- **What was done:**
  - Wired `raiseUnclearItem` from `sample.js` into both audience mode ("Raise question" toolbar toggle + inline bar) and Presenter view ("Raise a question on this section" form), passing both `sectionId` and `slideId` and keeping the current slide visible on submission.
  - Displayed each slide's section open count (`0 open questions`, `1 open question`, etc.) computed strictly from `Blocks` items on `slide.sectionId` (Owner Answer 5), recomputing on `uxchange` and re-entry.
  - Verified keyboard slide shortcuts are ignored while focus is inside `INPUT` / `TEXTAREA`.
- **Verification:** `node --check` passed on `presentation/index.js` and `brief/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 17 — Derive the Plan map from the Brief
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`, `apps/web/prototype/v5/workshop/index.js`.
- **What was done:**
  - Added `buildPlan()`, `partsForSection()`, `blockersForPart()`, `partCanAgree()`, and `planStatus()` in `sample.js`, using `C1` (cites `§2, §3, §6`), `C2` (cites `§5, §8`), and `C3` (cites `§4, §7`) per Owner Answer 4, and initializing `state.plan` on first Brief generation.
  - Rewrote `plan/index.js` to derive the graph dynamically as **Epic → Parts → decisions and unclear items** (removing `Product direction` and `Shared consideration`), deriving each Part's live text from its cited Brief sections, linking citations directly to `#brief/<secId>` with current headings, and showing `Agreed against Brief vN` separately once agreed.
- **Verification:** `node --check` passed on all JS files under `v5/`; grep confirmed `Product direction` and `Shared consideration` are gone from `plan/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 18 — Answer or assume an unclear item
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`.
- **What was done:**
  - Added `canResolveItem()`, `answerUnclearItem()`, and `assumeUnclearItem()` in `sample.js`.
  - Exposed explicit one-click answer buttons for U12's options directly on the Plan map card (visible on arrival without opening Details, enabling the 6-click Q24 path), plus option cards and free-text answer input in the detail panel.
  - Preserved rejected options on the original item ID when answered (showing it as `Answered` and `Decision · U12` on its Part, one object not two).
  - Added the `Assumed` form requiring both assumption text and a named owner from `people`; recorded assumptions appear on the Part and in Brief §9 Assumptions.
- **Verification:** `node --check` passed on `sample.js` and `plan/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 19 — Agree the Plan as Product and Engineering
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/plan/index.js`.
- **What was done:**
  - Replaced local `AGREEMENTS`, `l.agree`, `agreeStep`, and simulated Theo shortcuts with shared `agreePlanParts()` in `sample.js` storing `{ by, at, briefVersion }` per role (`Product` / `Engineering`) on each Part.
  - Added direct **Agree as Product** / **Agree as Engineering** in the Plan header (and per Part) reachable on arrival without opening a panel; blocked agreement while any item `Blocks` or any cited Brief section isn't `Confirmed` (Owner Answer 9).
  - Enforced role authority (`Product` = You/Ines, `Engineering` = Theo/Kai; QA/Lena cannot sign Plan), requiring both roles to mark a Part `Agreed` against the current Brief version. Re-renders in place on `View as`.
- **Verification:** `node --check` passed on `sample.js` and `plan/index.js`; grep confirmed `AGREEMENTS`, `l.agree`, `agreeStep`, and `Prototype: act as Theo` are removed.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 20 — Re-agree only linked Parts
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/plan/index.js`.
- **What was done:**
  - Wired `applyBriefSectionChange` (meaning changes) and `raiseUnclearItem` (new blockers) in `sample.js` to intersect changed section IDs with each Part's `cites`, snapshot the prior Plan (including cited section texts, actors, and versions) into `state.history.plan` before invalidating, and mark only intersecting agreed Parts `Changed` (and clear partial signatures between the two signatures per Owner Answer 9) even when Plan is closed.
  - Preserved all unaffected Parts' `Agreed` status, actor signatures, and original `agreedVersion`; re-agreeing a `Changed` Part updates only its `agreedVersion` to the new Brief version.
- **Verification:** `node --check` passed on `sample.js` and `plan/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 21 — Open one History drawer from three places
- **Files changed:** `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/shell.css`.
- **What was done:**
  - Implemented one read-only `openHistory(kind, snapId)` drawer in `shell.js` using `#dialog` and `panel`, exposed on `ctx.openHistory` and reachable via the History buttons in Story, Brief, and Plan.
  - Reused `textDiff` from `brief/index.js` to compare Brief, Plan (including cited section texts, actors, and agreed versions), and Story snapshots against the current live version by stable section ID, highlighting every changed section without substituting live values into historical snapshots.
  - Kept the drawer strictly read-only (no edit, confirm, agree, or restore controls); closing with Esc preserves underlying view, selection, current data, and viewer.
- **Verification:** `node --check` passed on `shell.js`, `brief/index.js`, `story/index.js`, and `plan/index.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 22 — Derive For you from four kinds of work
- **Files changed:** `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Replaced the empty `forYou(who)` stub in `shell.js` with one live calculation derived from `state.brief`, `state.items`, `state.plan`, and `state.story` (no `scenario === 'empty'` short-circuit, so it works immediately after generating a Brief from Empty board).
  - Included only the four permitted obligations:
    1. Draft or Changed Brief sections owned by `roleGroupOf(state, who)` → `#brief/<secId>`.
    2. `Blocks` items addressed to `who` or their role → `#plan/<itemId>`.
    3. Unagreed Plan Parts eligible (`partCanAgree(state, p).ok`) and waiting on `Product` or `Engineering` → `#plan/<partId>`.
    4. `Out of date` Story for Product (`You` and `Ines`) → `#story`.
  - Fed the header badge, For you dialog, View as menu counts, and team rows from the exact same `forYou(who)` array, recomputing on every `update(...)`.
- **Verification:** `node --check` passed on `shell.js` and `sample.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 23 — Restrict agent writes
- **Files changed:** `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/brief/index.js`, `apps/web/prototype/v5/workshop/index.js`.
- **What was done:**
  - Added `runEpoch` / `state._epoch` in `shell.js` (incremented on scenario reset) and checked it in every delayed callback in `shell.js`, `brief/index.js`, and `workshop/index.js` so stale jobs can never write into a reset scenario.
  - Captured `viewer` at job start in `brief/index.js` and `workshop/index.js` so delayed completions never impersonate a newly selected viewer.
  - Wired agent section flags in `brief/index.js` (`ask` on `s5`/`s8`) to `raiseUnclearItem(...)` (creating a `Blocks` item without answering, confirming, or agreeing).
  - Replaced visible job status strings (`Working`, `Complete`, `Needs attention`, `Interrupted · request kept`) in `shell.js` with an internal `running` boolean.
  - Verified agents only draft, propose, flag unclear items, and generate Story/slides, and manual work stays available when disconnected.
- **Verification:** `node --check` passed on every JS file under `apps/web/prototype/v5/`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## Task 24 — Audit the vocabulary and run the journeys
- **Files changed:** `apps/web/prototype/v5/workshop/index.js`.
- **What was done:**
  - Audited `index.html`, `sample.js`, `shell.js`, `shell.css`, `ui.js`, and all `index.js` / `style.css` under `story/`, `workshop/`, `brief/`, `presentation/`, and `plan/` against the 13 permitted status pairs (Brief section: `Draft` · `Confirmed` · `Changed`; Unclear item: `Blocks` · `Assumed` · `Answered`; Plan & Parts: `Draft` · `Agreed` · `Changed`; Story: `Up to date` · `Out of date`; Source: `Checked` · `Not checked`) and Owner Answers 1–16 (including Round 2 items 11–16).
  - Removed the last two stale status strings in `workshop/index.js` (`Capture pending · run the v2-team e2e` → `Preview not yet attached`; `Agent offline · manual work available` and assignment `Working` / `Interrupted` badges removed per Owner Answer 16 while preserving Workshop's internal `Open`/`Resolved` and `Personal`/`Shared` states per Owner Answer 12).
  - Verified `index.html` has no stale entry points and no retired routes (`tasks/`, `features/`, `evolution/`, `#presentation`) or old IDs (`OR-*`, `PR #*`, `v2.7.0`, `v2.6.0`, `plan-review-label`) survive.
  - Verified `apps/web/prototype/parallel/` was not modified.
- **Verification:** `node --check` passed on every `.js` file under `apps/web/prototype/v5/`; full grep audit across `v5/index.html`, `v5/*.js`, and `v5/*/*.js` returned 0 forbidden status words or retired references.
- **Notes / Browser checks:** All interactive browser checks and Playwright screenshots for Opus 5.5 evaluation are deferred to the parent thread per sandbox rules.


---

# Round 2 (20 Dec): Plan Contract, Story narrative, evaluation fixes

## R1 — Plan map = the Plan Contract
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`, `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/workshop/index.js`.
- **What was done:**
  - Replaced Parts `C1`–`C3` with the 7 Plan Contract dimensions (`PLAN_DIMENSIONS`) arranged around the center Epic node: **Intention** (§2), **Outcome + Success criteria** (§3, §7), **Context** (§1, §4), **Scope in / Scope out** (§6, parsed live into **In** and **Out** lists), **Approach** (§5, with decisions `D07`–`D09` and answered `U12` hanging off it), **Uncertainty** (§9, §10, listing Blocks and Assumed items with owners), and **Commitment** (§8, showing timeline and responsible roles).
  - Open unclear items hang off the dimension citing their originating Brief section (`U12` from §4 → **Context**) or off the Epic if uncited; once answered, `U12` hangs off **Approach**.
  - Agreement is whole-contract in the Plan header (Product + Engineering, gated on zero Blocks and all cited owned sections Confirmed); per-dimension Agree buttons appear only on `Changed` dimensions. In the `changed` preset, §4 changes after agreement so only **Context** becomes `Changed`.
  - Updated `For you` K3 in `shell.js` to `"Plan agreement waiting on you"` (Draft) or `"N changed dimensions to re-agree"` (Changed), updated Plan History snapshots to use `dimensions` / `changedDimensions`, and removed dead legacy status selectors from `plan/style.css`.
- **Verification:** `node --check` passed on `sample.js`, `plan/index.js`, `shell.js`, and `workshop/index.js`; grep across all `v5/` JS and HTML for `Part\b|\bC1\b|\bC2\b|\bC3\b` returned 0 hits.
- **Notes / Browser checks:** Browser check deferred to parent thread per sandbox rules.

## R2 — Story = one narrative
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/story/index.js`, `apps/web/prototype/v5/story/style.css`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Removed the Story SECTIONS side panel, SOURCE panel, and all six section headings. Kept the sticky top bar (`Up to date` / `Out of date` · `Based on Brief vN`), `Update Story` (shown for Product when `Out of date`), `History`, and `Open Brief`.
  - Rewrote `buildStoryFromBrief` in `sample.js` and `story/index.js` to render one flowing narrative column of 6 beats (~181 words, named person Theo, no planning-tool vocabulary, no repeated sentences, no lowercase sentence starts): Headline (§1), The scene today (§2 + Workshop screenshot `ab-epic-board`), The same scene after (§4 + before/after board visual), Why now (§2), What we're not doing (§6 Out), and When (§8 + live `"N questions still open"` link to `#brief/s10`).
  - Applied `"still being shaped"` to any beat whose cited Brief section is not Confirmed; updated Story History in `shell.js` to diff by `story.beats`.
- **Verification:** `node --check` passed on `sample.js`, `story/index.js`, and `shell.js`; grep confirmed none of `What is this`, `Who it's for`, `Today → Then`, `How it works`, `story-chapters`, or `story-rail-meta` remain.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## R3 — Remove the extra state words (evaluation fix 1)
- **Files changed:** `apps/web/prototype/v5/brief/index.js`, `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/workshop/index.js`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Removed the `All changes saved` / `Saved HH:MM` pill (`bf-saved`) in `brief/index.js`, removed `Generated` from §10/§11 headings, owner tags, title tips, slide kickers, and Search records, removed `Added`/`Removed`/`Changed` key spans from `textDiff` (keeping `<del>`/`<ins>` highlighting), and removed the `Visual preview` placeholder.
  - Removed `Unit undecided · U12` from `sample.js` `DEFAULT_FLOW` (showing live U12 status `Blocks · U12` or `Answered: …`), and renamed the `q1` Workshop note (`Badge count note`) so Search no longer returns a duplicate U12 hit.
  - Removed `Preview not yet attached`, `Interactive`, `Proposed · `, `Generating`, `Saved request`, and `Manual work is available` from `workshop/index.js`; removed `Ready to draft and propose`, `Manual work is available`, `Agent ready`, and `No Brief yet` from `shell.js` and `sample.js` (using full-sentence hints where needed).
- **Verification:** `node --check` passed on all modified JS files; grep for all removed strings returned 0 hits; full rubric §5 regex audit confirmed all remaining matches are allowed action labels, section titles, source quotations, record sentences, or OA12-exempt Workshop-internal states.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## R4 — U12 options look undecided (evaluation fix 2)
- **Files changed:** `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`.
- **What was done:**
  - Rendered all three U12 quick-answer buttons on the Plan map card with the same neutral `sm-act` button style (no `primary` emphasis) and added the `<span class="rec">Agent suggestion</span>` tag next to the recommended option, matching the Details panel.
- **Verification:** `node --check` passed on `plan/index.js`; grep verified no `primary` class is applied to `quick-answer` buttons.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## R5 — Workshop in History (evaluation fix 3)
- **Files changed:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/workshop/index.js`, `apps/web/prototype/v5/shell.js`.
- **What was done:**
  - Added `snapshotWorkshop(...)` in `sample.js` and seeded `history.workshop` with two snapshots in populated scenarios (`Initial materials gathered` and `Generate Brief v1`).
  - Hooked `snapshotWorkshop` in `workshop/index.js` on Generate Brief v1, `simrev` (Theo revises a shared source), and manual source edits (`focusout` after `bumpRev`), and added a read-only `History` button to the Workshop header opening the shared drawer on the `Workshop` tab.
  - Added the `Workshop` tab and read-only source-revision diff view to `openHistory` in `shell.js` (no Restore control).
- **Verification:** `node --check` passed on `sample.js`, `workshop/index.js`, and `shell.js`.
- **Notes / Browser checks:** Browser check deferred to parent thread.

## R6 — Brief side panel overlap (evaluation fix 5)
- **Files changed:** `apps/web/prototype/v5/brief/style.css`.
- **What was done:**
  - Added `min-width: 0; max-width: 100%; overflow-wrap: break-word` to `.bf-sec` and explicit `grid-template-columns: minmax(0, 1fr)` on `.bf-doc` so wide content inside §4 (`.bf-flow-row`) scrolls inside `.bf-flow` rather than expanding `.bf-sec` underneath the sticky `.bf-side` panel.
  - Tuned `--nav`, `--side`, and grid gap defaults (`204px / 300px / 20px`) and the `max-width: 1320px` breakpoint (`184px / 272px / 16px`) so the 3-column grid fits cleanly with no overlap at both 1280 px and 1440 px, and removed the unused `.bf-saved` rule.
- **Verification:** Verified CSS structure and column math at 1280 px and 1440 px viewports (accounting for the 220 px shell rail).
- **Notes / Browser checks:** Visual screenshot check at 1280×900 and 1440×900 deferred to parent thread.

## R7 — Presentation and For you follow the new Story and Plan
- **Files changed:** `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/brief/index.js`.
- **What was done:**
  - Updated `records()` in `shell.js` so Search indexes all 7 Plan Contract dimensions (`Intention`, `Outcome + Success criteria`, `Context`, `Scope in / Scope out`, `Approach`, `Uncertainty`, `Commitment`) and all Plan decisions (`D07`–`D09`) with direct `#plan/<id>` links.
  - Verified `For you` K3 rows use dimension names, `presentation/index.js` and `brief/index.js` slide generation contain no `Part`/`C1`–`C3` references or forbidden status words, and re-ran the full Task 24 / rubric §5 vocabulary audit.
- **Verification:** `node --check` passed on every `.js` file under `apps/web/prototype/v5/`; full grep audits passed; confirmed `apps/web/prototype/parallel/` is untouched and no `.omc/` or `.claude/` folders exist inside `apps/web/prototype/v5/`.
- **Notes / Browser checks:** Browser verification and Playwright screenshots deferred to parent thread per sandbox rules.


---

## Round 3

### Fix 1 — Remove "Agreed" from decision nodes
- **Files:** `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`
- **What:** Cleared `status` on `D07`–`D09` decision nodes (`status: ''` instead of `'Agreed'`), omitted the status chip on cards, expanded child lists, and dimension Details whenever `status` is empty, and kept decision border accent via `data-type="decision"`. Left U12's `Answered` item status unchanged.
- **Verification:** `node --check apps/web/prototype/v5/plan/index.js` passed; confirmed `status: 'Agreed'` no longer appears on decision nodes.

### Fix 2 — Delete agent and request state toasts
- **Files:** `apps/web/prototype/v5/shell.js`, `apps/web/prototype/v5/workshop/index.js`
- **What:** Removed `toast('Connected')` in `connectAgent()` and `toast(on ? 'Connected' : 'Disconnected')` in `shell.js` `case 'connect'`. Replaced `'Request kept · connect agent to send'` with `'Connect your agent to send this request.'`, `'Drafting Brief N%'` with `'Drafting… N%'`, and `'Disconnected from agent.'` / `'Your agent is disconnected.'` with `'Connect your agent to resume.'` in `workshop/index.js`.
- **Verification:** `node --check` passed on `shell.js` and `workshop/index.js`; §5 and OA16 greps returned 0 `Connected`/`Disconnected`/`Request kept` hits.

### Fix 3 — Take the Plan snapshot before the Brief changes
- **Files:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/shell.js`
- **What:** Moved `snapshotPlan(...)` ahead of `brief.version++` and `sec.text = next` in `applyBriefSectionChange`, and ahead of `state.items.push(item)` in `raiseUnclearItem`. Computed `snapVersion` from the dimensions' agreed-against Brief version (`agreedVersion`, falling back to `brief.version`), and updated the Plan snapshot header in `shell.js` to `"Snapshot of Plan (agreed on Brief vN)"`.
- **Verification:** `node --check` passed on `sample.js` and `shell.js`; Node check verified `applyBriefSectionChange` on `agreed` saves `version: 1` and the pre-change §4 text while advancing `brief.version` to `2`, and `raiseUnclearItem` snapshots before pushing the blocker.

### Fix 4 — Fix the Scope In/Out split
- **Files:** `apps/web/prototype/v5/plan/index.js`
- **What:** Changed `parseScope` splitting regex from `/,\s*(?:and\s+)?|\s+and\s+(?=[a-z])/i` to `/,\s*(?:and\s+)?/i` so bare `" and "` inside items (`"the full list and preview"`, `"read and unread state (D08)"`) is preserved intact.
- **Verification:** `node --check apps/web/prototype/v5/plan/index.js` passed; confirmed expected 4 In items and 4 Out items from §6.

### Fix 5 — Rewrite the Story's fallback for edited sections
- **Files:** `apps/web/prototype/v5/sample.js`
- **What:** Updated `buildStoryFromBrief` to preserve the hand-written Theo scene frames and splice in only the changed fact when §2 or §4 is edited, keep `today` (scene) and `why-now` (rehearsal/now clause) sourced from distinct sentences so they are never identical, replace `"Engineering"` with `"Theo’s team"` to preserve grammar, and scrub `"agreed"`, `"object"`, `"resolved"`, and all planning-tool nouns/codes from spliced text.
- **Verification:** `node --check apps/web/prototype/v5/sample.js` passed; Node check verified `[N] 06` (after §4 meaning change) is 218 words (≤ 220), keeps Theo in both scenes, has 0 hard/soft ST-4 hits, and a §2 meaning edit yields distinct grammatical `today` and `why-now` beats with 0 ST-4 hits.

### Fix 6 — Mark both scene beats while §2 or §4 is not Confirmed
- **Files:** `apps/web/prototype/v5/sample.js`
- **What:** Set both `today` and `after` beats in `buildStoryFromBrief` to cite `['s2', 's4']` and compute `shaping` from `isShaping(['s2', 's4'])`, so both scenes carry `"still being shaped"` when either §2 or §4 is not Confirmed.
- **Verification:** Node check on `agreed` → §4 meaning change → `updateStoryFromBrief` confirmed `today:true`, `after:true`, and `headline`/`why-now`/`not-doing`/`when` all `false`.

### Fix 7 — Render "still being shaped" as its own element
- **Files:** `apps/web/prototype/v5/story/index.js`, `apps/web/prototype/v5/story/style.css`
- **What:** Changed `shapingTag` from an inline `<span class="story-shaping">` inside `<p class="story-prose">` to a standalone block `<div class="story-shaping">still being shaped</div>` placed outside the prose paragraph, styled as a self-aligned block pill.
- **Verification:** `node --check apps/web/prototype/v5/story/index.js` passed; confirmed `still being shaped` no longer follows a full stop inline.

### Fix 8 — Hide the header "Agree as …" while the Plan is Changed
- **Files:** `apps/web/prototype/v5/plan/index.js`
- **What:** Changed `renderHeader()` to render the header `Agree as …` control only when `overall === 'Draft'`, leaving per-dimension `Agree <Dimension> as <Role>` buttons as the sole re-agreement path when `overall === 'Changed'`.
- **Verification:** `node --check apps/web/prototype/v5/plan/index.js` passed.

### Fix 10 — Smaller fixes (Context overlap + Story empty heading)
- **Files:** `apps/web/prototype/v5/plan/index.js`, `apps/web/prototype/v5/plan/style.css`, `apps/web/prototype/v5/story/index.js`
- **What:** Increased vertical row spacing in `DIM_POS` (`y = 40 / 420 / 800`, Epic at `y = 420`) and raised `z-index` on `Changed` (`z-index: 2`), `focused` (`z-index: 3`), and expanded (`z-index: 4`) nodes so Context's per-dimension Agree button is never covered by Approach. Changed the empty Story `<h1>` from `"No Story yet"` to `"Nothing to read yet"`.
- **Verification:** `node --check` passed on `plan/index.js` and `story/index.js`; full §5 status-word grep audit across all `v5/*.js` and `v5/*/*.js` passed (only allowed action labels, section titles, source quotations, record sentences, and OA12 Workshop-internal states remain); confirmed `apps/web/prototype/parallel/` is untouched.


---

## Round 4

### Fix 1 — Splice changed facts into the hand-written Story beats without pasting Brief sentences
- **Files:** `apps/web/prototype/v5/sample.js`, `apps/web/prototype/v5/story/index.js`
- **What:** Rewrote `todayText()` and `afterText()` in `buildStoryFromBrief` to keep the hand-written Theo scene sentences and splice only mapped facts: parsed the cap (and total) from §2 to update `"For you N"`, row count (`"lists N rows"`), `"M more items"` (`total - cap`), and stored `story.scene = { cap, total }` so `story/index.js` updates the today alt/caption (`"Today: the badge stops at N..."`) and the before/after mock (`"For you N"`, `N` mock rows, `"M more waiting items stay out of sight."`) in lockstep. Updated `afterText()` to map only `"updating immediately"` and preview row count from §4. Removed all fallbacks that pasted Brief sentences into `today` or `after` (falling back to the last good beat text via `prevStory` and relying on `"still being shaped"`), and removed code-identifier renames (`needsYou`, `EpicBoard`, `max ?? 3`, file extensions, line/rev markers) from `plain()`.
- **Verification:** `node --check` passed on `sample.js` and `story/index.js`; Node checks verified default (`cap: 3`, 211 words), RC-4 §2 `three → five` (`cap: 5`, 211 words, `"For you 5"` / `"five rows"` / `"ten more items"`), unmappable §2 edit (keeps last good beat text and `cap: 5`), §4 seed edit (214 words), and unmappable §4 edit (keeps last good beat text).

### Fix 2 — Make Scope lists show everything in §6 (TEN-17)
- **Files:** `apps/web/prototype/v5/plan/index.js`
- **What:** Updated `parseScope` to read each `In scope:` / `Out of scope:` block up to the next label or the end of §6 rather than stopping at the first full stop, splitting items on `,`, `;`, or `.` while preserving bare `"and"` inside items (e.g. `"read and unread state (D08)"`), and rendering any unlabeled leading text under the lists.
- **Verification:** `node --check apps/web/prototype/v5/plan/index.js` passed; Node check verified default §6 (4 In, 4 Out), RC-6 append (`filtering., and email digests` → 5 Out ending in `email digests`), and a second Out-of-scope sentence.

### Fix 4 — Replace "Connected" wording on Workshop artifact link toast
- **Files:** `apps/web/prototype/v5/workshop/index.js`
- **What:** Changed `toast('Connected · click the dot to label it (optional)')` in `connectClick` to `toast('Linked · click the dot to label it')`.
- **Verification:** `node --check apps/web/prototype/v5/workshop/index.js` passed; rubric §5 main and R3 status-word greps across `apps/web/prototype/v5/**/*.js` passed with no forbidden hits.
