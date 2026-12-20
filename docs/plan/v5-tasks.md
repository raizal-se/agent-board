# Agent Board v5 build tasks

Gemini Neon, work through Tasks 0–24 in order. [v5 scope](v5-scope.md) is the entire spec. The [navigation map](navigation-map.md) identifies old links (X), checks (C), and status families (S). All function names below refer to the original parallel code. After Task 0, paths are relative to `apps/web/prototype/v5/`. Keep the static ES modules, scoped CSS and in-memory demo. Leave parallel, shared captures and the rest of the repo alone.

Finish each browser check before moving on. Use a fresh tab or reset the scenario between independent tests. Within a journey, switch viewers in the same tab without reloading. Check the console for mount failures and the Network panel for missing modules. Under Q29 the child keeps its sandbox on. Have the parent run the browser checks and capture Playwright screenshots for Opus 5.5 to evaluate against the scope and Q24. Flag any check that depends on an unanswered [owner question](#questions-for-the-owner). Keep that choice open and continue independent work.

## Task 0 — Copy and serve parallel

**Goal** — Run a separate, initially identical copy at [http://127.0.0.1:4763/v5/](http://127.0.0.1:4763/v5/).

**Scope** — How it gets built (Q29). **Files** — Copy `apps/web/prototype/parallel/` to `apps/web/prototype/v5/`.

From the repo root, run once with no existing destination.

```sh
test ! -e apps/web/prototype/v5 && rsync -a --exclude=.omc --exclude=.claude apps/web/prototype/parallel/ apps/web/prototype/v5/
```

Reuse the server serving `/parallel/`. If absent, run `python3 -m http.server 4763 --bind 127.0.0.1 --directory apps/web/prototype` from the repo root. Both URLs share that document root. Keep `index.html`'s relative imports, `inter.woff2`, its license and `shell.js`'s `../captures/` lookup. No build step.

**Browser check** — Open both URLs. Both start on Story with the old eight destinations. Open Workshop in v5. Verify `/v5/shell.js`, `/v5/workshop/index.js`, its CSS and a `/captures/` image load. Navigation stays under `/v5/`.

## Cuts

Remove the named entry points, their handlers, state, styles, tooltips and alternate keyboard paths together. Keep old target files until their last callers are gone in Task 6. Browser checks in Tasks 1–5 apply to the named surfaces.

## Task 1 — Remove shell entry points and the old inbox

**Goal** — Stop the shell from opening removed places or assigning work from them.

**Scope** — Navigation (Q16), Shared rules (Q19). **Files** — `sample.js`, `shell.js`, `shell.css`.

- Reduce `pages` and matching `names` to story, workshop, brief and plan. In `chrome`, remove the Task map, Feature map and Evolution destinations and Presentation from the rail, including the divider (X005–008). Use the four keys for Alt+1–4, Search, hash interception, `go` and dynamic imports. Filter `trace()`, Back labels, the path dialog and agent job destinations. Discard obsolete keys on fallback, including Story version IDs (X009–011, X028–031).
- Remove `SEEDED_PROPOSALS`, `proposals`, `BRIEF_SEED`, `briefToReview`, `waitingOnTheo`, `taskStatus` and all old viewer rows X012–027. Remove Mentions, Following, Done, agent requests, tab state and handlers. Keep the empty For you dialog, viewer switch and one empty collection feeding all counts until Task 22.
- Prune `PR_NOTES`, task, PR, hotfix, release, feature, label and Still OK records, feature preview image, search hints, scenario descriptions and Mine references. Retain real source previews, D07 and U12 where present. Remove the call to `waitingOnTheo()` in `records()` along with the helper. Guard `preview` and “Open in workspace” against removed targets.

**Browser check** — Try Alt+5–8, Search for OR-4, PR #313 and Evolution, and paste `#tasks/OR-4`, `#features/for-you`, `#evolution/main` and `#presentation`. No deleted module loads. Check For you for all five viewers and Planning pipeline after Back. No old rows, tabs or Version Story.

## Task 2 — Cut Version Story and delivery content

**Goal** — Leave one Story route with no release, proposal or progress branches.

**Scope** — Navigation (Q16), Understand (Q5–6), Later iterations. **Files** — `story/index.js`, `story/style.css`.

- Remove `getScope`, version tabs, hero switches, release dates, walkthrough strips, Progress, `buildVisualCatalog` entries and comparison lightbox, capture simulation, proposal panels, previous text, regeneration and acceptance handlers (C01–02). Remove matching local state and event branches in `renderFull` and `uxchange`.
- Audit X033–077 in topbar, chapter rail, hero, body, visual buttons and enlarged views. Drop delivery links, previews, decision shortcuts and technical details. Keep the project introduction and current Brief link for now. Collapse X078–091 to the existing Workshop handoff when there is no material and current Brief access when available. Remove the separate Concept, idea-to-Story and Review / Publish paths. Idea entry remains in Workshop.

**Browser check** — Open `#story/v2.7.0` and `#story/v2.6.0`, then Story in both populated scenarios. Each shows the same single route for its scenario. No Product Story switcher, Progress, Compare, Review proposal, OR-4 or release links. Empty board → Workshop still works.

## Task 3 — Strip the Presentation studio

**Goal** — Retain only reusable presenting, presenter and export code for Brief slide mode.

**Scope** — Navigation (Q16), Shape (Q7, Q14). **Files** — `presentation/index.js`, `presentation/style.css`, `shell.js`.

- Remove Studio initialization and `renderStudio`, audience/scope/purpose/duration setup, outline and snapshot controls, manual slide and note editors, reorder/duplicate/hide/remove, tags, locks, branding, drift simulation, refresh and protection logic (C53–54). Delete corresponding drawer branches, handlers, CSS and shortcuts. Remove the return to Studio from Exit and Esc.
- Remove old `readLiveFacts`, task summaries, custom audience decks, replay data, evidence chips, editor links, canned Q&A and slide-specific actions X192–213. Check presenter and audience markup, including dynamic `data-page` actions. Retain `renderSlideStage`, `renderPresent`, `renderPresenterConsole`, stepping, timer and `buildPptxSequence` where reusable. Remove dependencies on deleted brand and snapshot fields. Keep the module off the route list. Remove the shell’s now-unreachable Presentation page exceptions in `fullscreen` and the Esc listener.

**Browser check** — Try `#presentation/stakeholder`, `#presentation/present`, Search and Alt+8. No Studio or slide workspace opens. Open the served `/v5/presentation/index.js` in a separate browser tab and check for leftover `renderStudio`, `brand-set`, `data-drawer="refresh"` or lock handlers. Task 15 exercises the retained controls.

## Task 4 — Cut execution from Plan

**Goal** — Keep the map usable without task creation, task dependencies or execution checks.

**Scope** — Agree (Q8, Q11), Later iterations. **Files** — `plan/index.js`, `plan/style.css`.

- Remove task arrays from `NODES` including numeric `shapes` and `blocks`, `TASK_NODE`, phase constants, task helpers, branch selections, counts, dependency flags and all OR references. Clean `cardHTML`, `mark`, `details`, `issues`, `issuesPanel` (including its inline `taskLinks(4)` and `taskLinks(6)`), `impacts`, U12 options, history, toasts and agent output. Remove task screenshots used as execution evidence.
- Delete `taskLinks`, `taskRows`, `suggestedLink`, `plan(branches)`, `commitPending`, `proposalPanel`, proposal header and fallback panel, generation jobs, link/commit handlers, input/change listeners and related `uxchange` keys (X113–116, C23, C25–27). Keep map layout, node details, source previews and Brief links.

**Browser check** — In Planning and Delivery, open C2, C3 and U12, expand More and Full width, and inspect the issues panel. No selection checkbox, Suggested link, Propose tasks, Execution proposal, Commit, phase or OR link remains. Drag a card and open a source preview.

## Task 5 — Remove Workshop’s Brief tab and impact flow

**Goal** — Keep gathering and first generation in Workshop with no embedded Brief review.

**Scope** — Gather (Q25–26), Shape (Q12). **Files** — `workshop/index.js`, `workshop/style.css`.

- Remove the Brief entry and badge in `renderTop`, the `renderPanel` branch, `briefPanel`, `resultHTML`, `genChoice`, `impactHTML`, source Include/Review/Exclude choices, version list, comparison, preview revision, repeat generation and all corresponding `act` handlers (X093–095, C07–08). Remove `L.pick`, `L.impact`, Brief result/version bookkeeping, `syncVersions`, the nine-section list and references from focus, retry, interruption, thread resolution and refresh. Preserve source revisions and canvas operations (C03–06) subject to owner question 2.
- Rewire the existing top button directly to `startGen` / `runGen` for the first draft only. Guard repeated clicks and completion. Keep one way to open the current Brief after generation (X092) without routing to a version. Keep Inspect → U12 (X096) when the item exists. Retain the source revision simulation for Q24.

**Browser check** — Empty board → Workshop → add material → Connect agent if needed → Generate Brief → Open Brief. One draft opens. Return to Workshop and revise a source. No Brief side tab, impact card, Compare with Published, Request revision or Generate again appears.

## Task 6 — Remove publishing and purge retired data and files

**Goal** — Eliminate the last delivery links, publication gate and dependencies on deleted workspaces.

**Scope** — Navigation (Q16), Shape (Q13), Agree (Q11), Later iterations. **Files** — `brief/index.js`, `brief/style.css`, `plan/index.js`, `workshop/index.js`, `shell.js`, `sample.js`, `ui.js`, `tasks/`, `features/`, `evolution/`.

- In Brief remove Publish, acknowledgement, Published dialog, branch generation, published/earlier draft tabs, Compare effects and investigation (X101–107, C13–15). Keep diff helpers for History. Remove publication tests on X099–100. In Plan replace the `!s.published` gate with Brief existence. Keep X108 to Workshop before generation and retire X109’s publication detour. Use current Brief links everywhere. Remove the old `#brief/compare`, `#brief/vN` and `#brief/draft/…` emitters and route branches. Keep `#brief/count` and point the criteria link at the current section until Task 17.
- Purge `ITEM_LABEL`, #309, label classification, task flow steps, old groups, old approval routes and dependency examples from Brief text, flow, notes, proposals and early variants. Strip Workshop’s label-only baseline card and dependent group references, label thread, OR messages, obsolete task suggestions and release-only claims. Preserve genuine source artifacts and the Planning pipeline problem. Check Workshop scope and History against owner question 2.
- Delete `TASKS`, `tasks` including PRs and dependencies, `phases`, `planLink`, `committed`, `commitRecord`, `labelReviewed`, `baseline`, `release`, `candidate`, delivery-only dates including hotfix and rcFailed, `published`, publication timestamps and `question.blocks` pointing at OR-4. Remove all readers in the same pass, including Brief’s `pub()`, `draftNo()`, `pubs()` and `allVersions()`, Plan’s `hasDraft()` and shell job and search descriptions. Clean product copy and all fallback literals. Keep the scenario picker and people. Remove unused task, feature and evolution icons once callers are gone.
- Delete all three copied directories including JS and CSS. This retires X117–191, C28–52 and their internal routes, drawers, hover previews and shortcuts. Search surviving JS/CSS for their route keys, IDs, statuses and data fields, including generated hrefs.

**Browser check** — Generate the first Brief from Empty board and click Plan directly. In populated scenarios follow Brief → U12 → Plan, then open its evidence. No Publish, Available after publishing, Compare effects, OR, PR or label review actions. Check all four destinations after reset and verify the three retired module URLs no longer serve JS.

## Changes

## Task 7 — Set the navigation and demo controls

**Goal** — Land on Story and expose four sibling destinations in step order.

**Scope** — Navigation (Q16), Demo (Q17, Q28). **Files** — `sample.js`, `shell.js`, `shell.css`.

- Render X001–004 as **Story · Workshop · Brief · Plan**. Replace the Plan map navigation label, `ux-child` indentation at all widths, “Workshop › Brief” search row and Brief’s nested parent fallback. Keep Back through valid routes. Start and reset on Story (X032).
- Put **For you**, **Agents**, **Search** in the header. Move the existing Search trigger out of the rail and retain ⌘/Ctrl+K and Enter. Keep View as via avatar → person and inside For you. Mark both viewer controls and the scenario picker visibly prototype-only. Remove build r6 copy. Retain Planning pipeline, You, Theo, Ines, Kai and Lena.

**Browser check** — Load `/v5/` fresh, use Alt+1–4 in order, then Search → Brief → Back. Repeat with the mobile menu and compact rail. No fifth destination or indented Brief. Switch to Theo without leaving the page, then reset and check Story and You.

## Task 8 — Define and render the Brief contract

**Goal** — Make one ordered set of eleven sections available even before Brief mounts.

**Scope** — Shape (Q1–2), Demo (Q17). **Files** — `sample.js`, `brief/index.js`, `brief/style.css`, `shell.js`.

Move the current Brief data from `L.draft` to shared state initialized by `sample()` or first generation. Use `ctx.update` and `uxchange` for shared facts and `ctx.local` for selection, scroll and unfinished input. Replace `TITLES`, `buildSections`, `buildDoc` and parallel text/source arrays with the same ordered definition for every scenario.

| ID | Exact heading | Owner or derivation |
|---|---|---|
| s1 | Summary | Product |
| s2 | Problem and why now | Product |
| s3 | Outcome and who it's for | Product |
| s4 | User experience and flows | Product |
| s5 | Technical approach | Engineering |
| s6 | Scope and exclusions | Product |
| s7 | Success criteria (expectations) | QA |
| s8 | Timeline / when | Engineering |
| s9 | Assumptions | Product, with a named person for each assumption |
| s10 | Open questions | Generated from unclear items |
| s11 | Sources | Generated from Workshop |

- Move old §5/6/7/8/9 to §6/7/9/10/11. Apply this to `ANCHORS`, `sectionFor`, flow, source chips, notes, suggestions, discussion, jump links, and `#brief/count`. Use `#brief/sN` for current sections. Update Search’s Brief targets. Use the existing finding and D07 for technical content. Do not repurpose deployment dates for §8.
- Remove Add section and extra-section templates. Keep one current document and one table of contents. Preserve Workshop access before a Brief exists (X097). Handle generation while the empty view is mounted.

**Browser check** — Count eleven headings in the document and navigation. Open `#brief/s5`, `#brief/s7`, `#brief/s8`, `#brief/count` and `#brief/s11`. Verify Technical approach, Success criteria, Timeline, Open questions and Sources respectively. No Add section. Check the same order after first generation.

## Task 9 — Share Workshop sources and generate the first draft

**Goal** — Carry the actual Workshop materials and their revisions into the first Brief.

**Scope** — Gather (Q25–26), Shape (Q1, Q12). **Files** — `sample.js`, `workshop/index.js`, `workshop/style.css`, `brief/index.js`, `shell.js`.

- Reconcile the three `SOURCES` entries with Workshop’s local `L.items` by ID. Share material, revision and check state across seed, import, add/drop, edit, accepted findings, restore and `simrev`. Keep pan, position and selection local. Render exactly **Checked** or **Not checked** for each source in cards, Inspect and §11. See owner question 1 for the transition and inclusion rule.
- Keep `addFiles`, notes, images, decks, documents, Markdown and design artifacts. At Generate Brief capture source IDs and revisions, construct v1 with owned sections Draft, and populate §11 from Workshop. Avoid canned citations to absent materials. Refresh Search, `records()`, source previews and “Open in workspace” (X031, X098). Keep `a/<id>` artifact navigation.

**Browser check** — Add a Markdown file, a screenshot, a deck and a document or design artifact. Inspect both source labels using the agreed rule. Generate once and open §11. Follow a citation through Preview to the correct Workshop item. Return to Brief and verify v1 persists. Moving a card does not change its source revision.

## Task 10 — Replace reviews with role confirmation

**Goal** — Let everyone comment and only the owning role confirm an owned section.

**Scope** — Shape (Q1–3), Shared rules (Q18). **Files** — `sample.js`, `brief/index.js`, `brief/style.css`, `shell.js`.

- Use one role lookup from `people` for all actions. Map You to Product, Theo and Kai to Engineering and Lena to QA. See owner question 3. Replace `REVIEWERS`, `SUGGEST`, `statusOf`, reviewer counts, Next unresolved, expertise controls, simulations and `writeReviews` with the Task 8 owner and **Draft**, **Confirmed** or **Changed**. Delete `briefReviews` and the reset in shell `update` (C09–10).
- Keep comments attached to a section with the actual viewer’s name. Check ownership at click time in both body and side panel. Store confirmation on the section. Never give generated sections an invented reviewer.

**Browser check** — On a fresh draft, comment as Lena on Summary. Lena can confirm §7 and cannot confirm §1 or §5. Theo can confirm §5 and §8. You can confirm §1. Switch away and back. Each confirmation survives and no comment changes it. No Mark reviewed, Required, Optional or Simulate review.

## Task 11 — Create one set of unclear items

**Goal** — Attach each question to its source section once and reuse its identity everywhere.

**Scope** — Shape (Q1, Q14), Agree (Q4, Q10, Q27). **Files** — `sample.js`, `brief/index.js`, `brief/style.css`, `plan/index.js`, `workshop/index.js`, `shell.js`.

- Use a shared collection keyed by stable ID. Keep U12’s `count` route, wording, addressee and three options. Store its originating section separately from the §10 list. Keep the Part reference, optional originating slide, answer, alternatives and assumption owner on the same item. See owner questions 4–5.
- Replace `ITEMS_V1`, `ITEMS_EARLY`, local `resolved`, `itemOpen`, Plan’s literal `issues()` and hard-coded Search results. Remove the separate CT1/C1 resolution check for the same rows-versus-actions conflict, plus the duplicate Q1/U12 identity (C11). Keep distinct questions distinct. Remove the separate Question/Assumption/Contradiction/Risk/Blocker kind selector and the corresponding Plan issue filters. Remove the old two-person U12 proposal, conflict, reopen and simulation paths (C16–22, C24), `expiry`, global `agreed`, `question.confirms`, `l.u12`, and Workshop’s split-string unit lookup. Read the item in all remaining consumers. Keep the U12 detail and options readable until Task 18 adds the new answer actions.
- Let readers raise a question on a Brief section. Default it to **Blocks**. Render it there and derive §10 from the collection. Keep ordinary comments separate. Render item links in Brief, Workshop Inspect, Search and Plan from the same ID.

**Browser check** — Raise a uniquely worded question on §4. Leave and reopen Brief. It occurs once in §10, linked to §4. A comment adds no item. Search for U12 and follow Workshop Inspect → U12 and Brief → U12. The same question and options appear, with no separate contradiction check or “waiting on Theo”.

## Task 12 — Version changes without resetting the Brief

**Goal** — Save the previous Brief automatically and reopen only a section whose meaning changed.

**Scope** — Shape (Q3, Q13), Shared rules (Q23). **Files** — `sample.js`, `brief/index.js`, `shell.js`.

- Replace `syncVersion`’s clone-and-reset loop, `reopen`, local draft/version stores and per-keystroke consequences with one shared operation for an applied section edit. Use it for the existing edit completion and Task 13 acceptance. See owner question 6 for classifying edits.
- When a Confirmed section changes, deep-copy the prior Brief and referenced values into shared History before mutation, record the changed section ID and advance the Brief version once. Wording alone preserves Confirmed. A meaning change sets only that section to Changed until its owner confirms. Keep unrelated text, confirmations, proposals and discussion intact.
- Opening, typing without applying, cancelling, comments, rejected suggestions, no-op saves and re-rendering must not create versions. Expose the applied section IDs for Story and Plan even when neither is mounted.

**Browser check** — Confirm two sections. Apply a wording-only correction to the first, then a meaning change to the second. Check the version after each applied change. Only the second requires confirmation. Navigate away and back, then confirm it. Neither remount nor confirmation duplicates the edit. Inspect the previous values through History in Task 21.

## Task 13 — Propose updates inside Brief

**Goal** — Let owners accept or reject changes from new Workshop material section by section.

**Scope** — Shape (Q3, Q12–13), Gather (Q25), Shared rules (Q22). **Files** — `workshop/index.js`, `workshop/style.css`, `sample.js`, `brief/index.js`, `brief/style.css`, `shell.js`.

- Compare shared source IDs and revisions with those already considered for the Brief. Cover additions and revisions including Theo’s existing simulation. Move the existing “Theo revises a shared source” button from `historyPanel` into `renderTop`’s Workshop action area for the populated demo, visibly marked prototype-only. Reuse `act.simrev` unchanged in purpose. This keeps the simulation one click from the canvas. Ignore canvas movement. Show **New material · Update Brief** in Brief. Run the existing simulated agent only on Update Brief.
- Replace the old blanket regeneration and unrestricted proposal acceptance (C12). Show proposed changes beside the relevant current text, including the source. Bring the affected section into view without an extra navigation click. Keep each proposal across navigation. Do not apply it, version it or remove a confirmation on generation.
- Check the current viewer’s role on **Accept** and **Reject**. Apply accepted edits through Task 12. Keep **Confirm** available inline for Changed. Reject preserves the section. Handle each proposal independently and avoid duplicate proposals for a revision already handled.

**Browser check** — Start with confirmed §4. Move a card, then separately use Workshop → Theo revises a shared source. Only the revision produces the prompt. Brief → Update Brief shows the §4 proposal. Theo cannot accept it. As You, test Reject, then repeat from reset with Accept → Confirm. Check another confirmed section throughout. Test two affected sections with different owners and verify handling one leaves the other available.

## Task 14 — Generate and update the single Story

**Goal** — Give newcomers a six-section visual Story that changes only when the Epic owner updates it.

**Scope** — Understand (Q5–6, Q15), Shared rules (Q18, Q22). **Files** — `sample.js`, `story/index.js`, `story/style.css`, `shell.js`.

- Replace old chapter data with exactly **What is this**, **Who it's for**, **Why now**, **Today → Then**, **How it works**, **When**, in order. Generate from the Brief’s summary, audience/outcome, problem, experience/flows and timeline. Use one relevant visual per section, including a single before/after visual for Today → Then. Keep all six readable by scrolling. Omit code, file paths, implementation details, delivery progress and capture placeholders.
- Store generated content, contributing section IDs and the Brief version used. Mark material from unconfirmed sections **still being shaped**. A newer Brief leaves the existing Story intact and makes it **Out of date**. Render the actual version, for example “Based on Brief v3 · the Brief has changed since”.
- Only Product as Epic owner can invoke **Update Story**. Enforce this in the handler and regenerate from the current Brief. Show **Up to date** and its new basis. Keep one live Story. See owner questions 3 and 7 for first generation and freshness.

**Browser check** — Count six headings and six visuals without clicking. Apply a change to a confirmed contributing section. Return as Theo and verify the old Story, old basis, stale message and no usable update action. Update as the Epic owner while that section is Changed. Its contribution says “still being shaped”. No version tabs or technical explanation.

## Task 15 — Present the Brief directly

**Goal** — Open generated read-only slides from Brief and return to the same document.

**Scope** — Navigation (Q16), Shape (Q7). **Files** — `brief/index.js`, `brief/style.css`, `presentation/index.js`, `presentation/style.css`, `shell.js`, `shell.css`.

- Add **Present** to the current Brief. Mount the retained presentation module and scoped CSS as a Brief mode. Keep the four-page router. Preserve Brief selection and scroll. Have `fullscreen` and Escape recognize the active Brief slide mode so there is one exit control. Release mode listeners and timers on exit and navigation.
- Generate one or two slides for each section in order, including §10 and §11. Key slides by section and position. Derive slides from the current Brief on entry. Keep full-screen presentation, Prev/Next, keyboard navigation, presenter view and pptx export accessible without Studio. Feed the same ordered audience content to `buildPptxSequence`. Exclude private presenter material. See owner question 8.
- Exit and Esc from the slide return to Brief. Back must not strand the shell in full screen. No hand editing, deck setup, refresh, branding, lock or outline tags.

**Browser check** — Brief → Present opens slide 1. Step through 11–22 slides and check every section appears once or twice. Toggle presenter with P and verify the current slide is unchanged. Exercise Export .pptx against the owner’s answer. Exit and try Esc on a second run. Edit the Brief, present again and verify the revised content without Refresh.

## Task 16 — Raise questions on slides

**Goal** — Let any viewer ask a section question while presenting and see each slide’s open count.

**Scope** — Shape (Q14), Agree (Q4, Q10). **Files** — `presentation/index.js`, `presentation/style.css`, `brief/index.js`, `sample.js`.

- Use Task 11’s creation path from the slide and presenter controls. Supply both originating slide and Brief section IDs. Keep the current slide visible on submission. Ignore slide shortcuts while typing.
- Derive each slide’s number from its own items. Render zero too. Recompute on `uxchange` and re-entry. Use the owner’s definition for Assumed (question 5). Keep the same question in the section, §10 and Plan.

**Browser check** — As Lena, present and raise a question. Its count rises by one. Next slide stays unchanged, including a second slide of the same section if present. Exit, locate the text once in §10 and follow it to its section. After Task 18, answer in Plan and present again. The original slide’s count falls by one.

## Task 17 — Derive the Plan map from the Brief

**Goal** — Show the commitments in the Brief as Epic → Parts → decisions and unclear items.

**Scope** — Agree (Q4, Q8, Q11, Q20). **Files** — `sample.js`, `plan/index.js`, `plan/style.css`, `brief/index.js`, `shell.js`.

- Rework `NODES`, `KEYS`, `kids`, card and edge rendering, `drawPanel` and `details`. Reuse C1–C3 as Parts and the existing decision relationships. Remove separate Product direction and Shared consideration levels. Read scope, exclusions, success criteria and decisions from the shared facts. Keep coordinates and zoom local. No second editable Plan text.
- Give each Part actual Brief section references. Replace `briefRoute`’s fixed criteria/count choice and hard-coded §6/§8 labels with current section IDs and headings (X110–111). Show the agreed-against Brief version separately from current citations once agreed. Keep real Workshop evidence previews (X112).
- Build child nodes from shared IDs, including newly raised questions. Wire Brief → U12/decision, Search → D07/U12 and Workshop → U12 to the correct detail (X096, X099–100). Check `syncHash`, aliases and re-entry. Preserve the originating section link even for an item listed under §10. See owner question 4.

**Browser check** — Plan shows the Epic, Parts and their children. Open C3 → U12 and follow its origin to Brief. Follow a success criterion citation to §7, then Back. Verify a newly raised question is on its Part and each Part has citations. Change cited text in Brief and check Plan reflects it without a separate edit.

## Task 18 — Answer or assume an unclear item

**Goal** — Resolve a blocker by recording a human answer or a written assumption with an owner.

**Scope** — Agree (Q4, Q10, Q27), Shape (Q1). **Files** — `sample.js`, `plan/index.js`, `plan/style.css`, `brief/index.js`, `workshop/index.js`, `shell.js`.

- Use **Blocks** by default. Require both text and a named person for **Assumed**. Show the same assumption in §9 and on its Part. Leave Product as section owner. No parallel resolve toggle or status-type picker.
- Rework `optionCards`, `countReview`, `countFooter` and `decisionPanel` around one item. For U12 expose explicit answer actions for each option directly on the Plan map, visible on arrival without opening Details. One activation records the named choice. Support a human answer to free-text questions too. Preserve rejected options on the original ID and show it as **Answered** and a decision on that Part. Never infer an answer from an agent recommendation.
- Refresh the section, §10, map, Inspect, Search and slide counts from that record. Answering alone records no Plan agreement. Apply owner answers 4–5 where necessary.

**Browser check** — See U12 Blocks. Choose “Each action once” as its answer. Open the decision and verify both “Each row once” and “Blocking actions only” were retained as rejected options. No duplicate U12 remains. Add another blocker, try an incomplete assumption, then supply text and owner. Check §9 and the Part show the same assumption.

## Task 19 — Agree the Plan as Product and Engineering

**Goal** — Reach Agreed with one action from each role once blockers are cleared.

**Scope** — Agree (Q9–10, Q20), Targets (Q24). **Files** — `sample.js`, `plan/index.js`, `plan/style.css`, `shell.js`.

- Replace `AGREEMENTS`, `l.agree`, `own`, `status`, `agreeStep`, branch rollups, forced actor names and shortcut confirmations with shared agreement records. Store actor, role and Brief version. Keep **Agree** on the map, reachable after answering without another panel click.
- While any item Blocks, prevent agreement for both roles. Enforce the same rule and role check in the write handler. Confirmed success criteria are QA’s contribution. Never collect a third Plan signature. See owner question 9 regarding additional prerequisites.
- The first agreement leaves the Plan Draft. Repeating the same role cannot supply the other signature. After both agree, mark the Plan Agreed and record the Brief version on every covered Part. Re-render in place on View as.

**Browser check** — With U12 blocking, try both roles. Answer it and agree as You. Lena and a second Product viewer cannot supply Engineering’s agreement. View as → Theo → Agree. Check Agreed, actual names and version on every Part. Repeat with another blocker left unresolved and ensure agreement stays unavailable.

## Task 20 — Re-agree only linked Parts

**Goal** — Preserve unaffected agreements when an agreed Plan’s cited Brief sections change.

**Scope** — Agree (Q20–21), Shared rules (Q23). **Files** — `sample.js`, `shell.js`, `brief/index.js`, `plan/index.js`, `plan/style.css`.

- On Task 12’s applied change, intersect changed section IDs with each Part’s citations. Before invalidating an agreement, save the previous Plan, citations, section values, actors and versions for History. Perform this even when the map is closed.
- Mark only intersecting agreed Parts **Changed** and show Changed on the Plan. Require fresh Product and Engineering agreement only for those Parts. Leave every other Part’s actor records and original Brief version intact. Replace affected versions when both roles agree again. See owner questions 6 and 9.

**Browser check** — Agree a Plan and note each version. Change a section cited by one Part, then reopen Plan. Only that Part needs both roles again. Re-agree and compare versions. Repeat with a shared citation and an uncited section. The affected sets must equal the citation matches, including zero.

## Task 21 — Open one History drawer from three places

**Goal** — Show read-only snapshots with the differences from the current version highlighted.

**Scope** — Shared rules (Q23), Shape (Q13), Agree (Q21), Understand (Q6). **Files** — `shell.js`, `shell.css`, `story/index.js`, `brief/index.js`, `plan/index.js`, `sample.js`.

- Use the existing `#dialog` and `panel` for one History implementation. Expose it through the shell context from Story, Brief and Plan. Keep navigation trace separate. Replace local Brief section logs and Plan decision history as version browsers. See owner questions 2 and 7 for Workshop and Story.
- Read Task 12 and 20 snapshots. Reuse Brief diff helpers to compare by stable section ID with the **current** version, including cited sections for Plan. Highlight changes in the opened snapshot. Never substitute live values into historical content. No editing, confirming, agreeing or restoring from this drawer.

**Browser check** — Make two changes to different sections. Open the oldest snapshot from all three places. Both changes relative to today are highlighted. Inspect a previous agreement and its old citations. Close with Esc. The underlying view, selection, current data and viewer remain unchanged.

## Task 22 — Derive For you from four kinds of work

**Goal** — Show only the current viewer’s actionable items and count exactly those rows.

**Scope** — Shared rules (Q19), Demo (Q17, Q28). **Files** — `shell.js`, `shell.css`, `sample.js`, `brief/index.js`, `plan/index.js`, `story/index.js`.

Replace the empty collection from Task 1 with one `forYou(who)` calculation used by the badge, dialog, team rows and viewer menu, even before any workspace mounts.

| Include only | Click destination |
|---|---|
| Each Draft or Changed section owned by the viewer’s role | Brief at that section |
| Each Blocks item addressed to that person | Plan at that item |
| Plan agreement waiting on that viewer | Plan at the applicable agreement control |
| Out of date Story for Product only | Story with the version basis visible |

Recompute after edits, answers, assumptions, confirmations, agreement, Story updates, viewer switches and reset. Avoid the old unconditional empty-scenario return after generation. See owner questions 3 and 9 for eligibility. Keep sample screenshot text “For you 3” separate from the live count.

**Browser check** — Compare the badge with the rows for You, Theo, Ines, Kai and Lena before visiting Brief. Exercise every row kind and its destination. Opening alone clears nothing. Confirm, assume or answer, agree, and update Story. Each completed obligation disappears for the correct viewers. No mention, following, done, proposal, task or release rows.

## Task 23 — Restrict agent writes

**Goal** — Allow drafting and proposals while reserving confirmation, agreement and answers for humans.

**Scope** — Shared rules (Q22), Gather, Shape (Q12, Q14). **Files** — `shell.js`, `sample.js`, `workshop/index.js`, `brief/index.js`, `story/index.js`, `presentation/index.js`, `plan/index.js`.

- Audit `job`, `jobTitle`, `openAgents`, Workshop `produce` and thread replies, Brief `agent` / `finish`, Plan analysis, Story generation and slide generation. Wire agent flags to Task 11 with the relevant section. Keep supported outputs to drafting the Brief, proposing section changes, flagging unclear items and generating Story and slides. Respect owner-triggered updates. See owner question 2 for existing Workshop tools.
- Remove direct agent decision writes, simulated signatures, automatic answers and implied acceptance. Ensure delayed jobs cannot impersonate a newly selected viewer or write into a reset scenario. Retain X028–029 only for real, reachable destinations. Keep manual work available when disconnected.

**Browser check** — Run a section proposal and an agent flag. Switch viewers before completion. The proposal leaves the current text intact and the flag appears once as Blocks. No answer, assumption, confirmation or agreement occurs. Open Agents → assignment and verify its destination. Disconnect and comment manually. Reset during a job and check for stale results.

## Task 24 — Audit the vocabulary and run the journeys

**Goal** — Verify the complete prototype uses exactly the allowed status vocabulary and no removed paths.

**Scope** — Shared rules (Q18, Q26), Targets (Q24), How it gets built (Q29). **Files** — `sample.js`, `shell.js`, `shell.css`, `ui.js` and `index.js` / `style.css` under `story/`, `workshop/`, `brief/`, `presentation/` and `plan/`. Inspect `index.html` for stale entry points.

| Object | Permitted status text |
|---|---|
| Brief section | Draft · Confirmed · Changed |
| Unclear item | Blocks · Assumed · Answered |
| Plan and its Parts | Draft · Agreed · Changed |
| Story | Up to date · Out of date |
| Source | Checked · Not checked |

- Share these values across renderers. Audit S001–104 in [map §4b](navigation-map.md#4b-status-words-and-their-places), including tooltips, accessible names, generated CSS, empty states, jobs, connection banners, transient toasts, proposals, snapshots and presenter chrome. Remove extra labels such as Working, Complete, Agent offline, Capture pending, Reviewed, Published, Partial, Open, Waiting on Theo and Locked. Keep action labels, section titles, required explanatory copy and source quotations distinct from status labels.
- Replay X001–213 by source range in Tasks 1–7 and 15–17. Check dynamic preview targets, old hashes, direct links, keyboard shortcuts, Back and scenario resets. Inspect the surviving runtime files for stale handlers and fallback strings. Recheck the old C01–54 actions against their replacements and owner answers.

**Browser check** — Exercise the five rows above across all scenarios, including generated, changed, stale, disconnected and re-agreed cases. Inventory observed statuses by object. No additional state labels. Run the final four Q24 checks below. Have the parent capture the Story, Workshop, Brief, both presenting modes, Plan before and after agreement and a cited change, For you by role and History differences for Opus.

## Questions for the owner

These choices affect the indicated checks. Do not add a workflow, status or screen to settle them.

1. **Source checks (Q25–26, Task 9).** Parallel has Include/Review/Exclude and acceptance of agent findings. Who sets Checked, what happens on revision, and can Not checked material feed Generate Brief or Update Brief?
2. **Workshop boundaries (Q16, Q22–23, Q25, Tasks 5–6, 21, 23).** “Workshop stays as it is” includes Product and version Workshops, a local History tab with restorable artifact snapshots, and agent actions such as Organize. Which survive the single read-only History rule, removal of release surfaces and restricted agent outputs? Should pinned Workshop questions enter the shared list once a section exists?
3. **People and ownership (Q2, Q6, Q19, Tasks 10, 14, 22).** Parallel groups Product lead and Product design together for some actions and hard-codes You for others. Is Ines Product for confirmations and Plan agreement? Is You the sole Epic owner, and should Ines see a stale Story row? Do generated §§10–11 have a confirmation status or owner at all? Who supplies missing dates and named assumption owners in the demo?
4. **Item placement and authority (Q4, Q10, Q19–20, Q27, Tasks 11, 17–18).** Parallel points U12 at the aggregate Open questions section and C3. Which section originates it? How should new questions get an addressee and a Part when zero or several Parts cite the section? Who can answer or assume them? Which citations should the demo Parts use?
5. **Question counts (Q1, Q10, Q14, Q27, Tasks 11, 16, 18).** Does Assumed count as still open on a slide and in §10? Should Answered items remain visible in §10 as decisions or only on their Parts? How should a slide’s questions be counted if regeneration changes the number of slides for that section?
6. **Change rules (Q3, Q12–13, Q21, Tasks 12–13, 20).** Parallel resets on every edit. How should the prototype distinguish wording from meaning for free edits? Does a wording-only version also reopen cited Parts? What happens to the version on first confirmation, repeated edits while Changed, or generated-section changes? Which roles may directly edit text?
7. **Story lifetime (Q5–6, Q15, Q23, Tasks 14, 21).** What should Story show before the first Brief and before the first Update Story? Does first generation require the owner’s click? Does confirming a section alone clear “still being shaped”? Does Story’s History entry show Brief snapshots only or also prior Story snapshots given “latest only”?
8. **PowerPoint (Q7, Task 15).** Parallel’s `confirm-pptx` only displays a simulated success toast. Does keeping export require a downloadable .pptx or the existing simulated preview? A toast does not verify a file download.
9. **Agreement and measurement (Q9–10, Q19, Q21, Q24, Tasks 19–22).** Is zero Blocks sufficient or must QA’s §7 or other sections be Confirmed first? Which people see agreement work when several share a role? What happens if a blocker or edit arrives between signatures or after agreement? Does Q24 start with a fresh draft as in J3 or with the required sections already confirmed?
10. **Vocabulary and scenarios (Q17–18, Q26, Q28, Task 24).** The table has 13 object/status pairs and 11 distinct strings because Draft and Changed each occur twice. Is the table the intended count? What planning state should the existing Delivery preset show once delivery is removed? Which seed values should demonstrate changes without adding a scenario?

## Targets (Q24) — counted browser paths

Use [map §3](navigation-map.md#3-journeys-as-click-paths) counting. Each pointer or key activation counts once, including both clicks to change viewer. Typing text and reading by scrolling add zero. No simulated second signer, hidden approvals or skipped dialogs. These are planned checks, pending the owner decisions above.

| Journey | Parallel | v5 target | Counted path and expected result |
|---|---|---|---|
| Brief → agreed Plan | 11 clicks | ≤6 | Start on Brief as You, with U12 the only blocker and neither role signed. **1** Plan → **2** answer U12 with “Each action once” directly on the map → **3** Agree as Product → **4** avatar / View as → **5** Theo → **6** Agree as Engineering. Plan shows Agreed. With zero blockers skip step 2 for **5 clicks**. |
| A change → re-confirm | 19 clicks, 8 checks | ≤5, changed section’s owner only | Start in Workshop as the Product owner of a confirmed §4 after new material arrives. **1** Brief → **2** Update Brief → **3** Accept the visible §4 change → **4** Confirm §4. **4 clicks**. Including the existing demo trigger from the Workshop canvas after Task 13, **1** Theo revises a shared source → **2** Brief → **3** Update Brief → **4** Accept → **5** Confirm. No other owner acts and all other confirmations survive. |
| Status words | ~104 families | 13 | **0 additional clicks** for this inventory. Tally the labels observed across the Task 24 journeys. Count 3 Brief + 3 unclear item + 3 Plan + 2 Story + 2 source entries = **13**. Draft and Changed each count in two rows. |
| Newcomer understands the project | 0–4 clicks | ≤4 | Open `/v5/` in the populated case. **0 clicks** to land on Story. Scroll through What is this, Who it's for, Why now, Today → Then, How it works and When. **0 clicks total** to see all six visuals and explanations. |

**Measurement limits** — Repeat the first path from a newly generated Brief. If additional confirmations are mandatory, count them and report the actual total. For J6a, leaving the simulation inside Workshop History would cost a sixth click. Verify the Task 13 placement and that Update Brief exposes Accept and then Confirm without requiring a section jump.

## Owner answers

The owner delegated these to the parent's recommendation (grilling, Q29: "other questions, use ur recommendation"). They are binding for the build. Keep each one as simple as the prototype allows.

1. **Source checks.** A person (any human role) marks a source Checked in Workshop. Map parallel's Include → Checked; Review and Exclude → Not checked. A revised source goes back to Not checked. Agents can't set Checked. Generate Brief and Update Brief use Checked sources only, and the button says how many ("Generate Brief from 6 Checked sources").
2. **Workshop boundaries.** Keep Product and version Workshops and agent tools such as Organize (they draft or propose). Remove Workshop's own History tab and restore. Workshop snapshots open in the one read-only History drawer. Pinned Workshop questions stay in Workshop. At Generate Brief they become unclear items (Blocks) on the matching section.
3. **People and ownership.** Product = You (Epic owner, Product lead) and Ines (Product design). Either can confirm a Product section or give Product's Plan agreement. Engineering = Theo and Kai. QA = Lena (owns §7 Success criteria). These match the people in sample.js. Both Product people see the Out of date Story row. §10 and §11 are generated, with no status and no owner. Seed dates and assumption owners in sample.js with real demo names.
4. **Item placement and authority.** An item is raised against one Brief section. U12 originates in §4 UX and flows. Its addressee is that section's owner role. It shows on every Part that cites the section. If no Part cites it, it shows on the Epic. The addressee's role, or Product or Engineering, can answer or assume it. Seed citations: C1 cites §2, §3 and §6; C2 cites §5 and §8; C3 cites §4 and §7.
5. **Question counts.** Only Blocks counts as open. Assumed and Answered don't. §10 lists Blocks and Assumed items. Answered items leave §10 and appear as decisions on their Parts. A slide's count is its section's open count, shown on every slide of that section.
6. **Change rules.** Each proposed change from Update Brief carries the agent's label, "Wording" or "Meaning", and the person accepting can switch it. A manual edit has a "Wording only" checkbox, off by default. Wording keeps the confirmation and reopens no Parts. Meaning makes the section Changed and reopens the Parts that cite it. Every accepted change makes a new Brief version automatically. More edits while Changed keep it Changed. Changes to §10 and §11 never reset anything. The section's owner role edits directly. Anyone else proposes.
7. **Story lifetime.** Before the first Brief, Story shows one empty state that points to Workshop → Generate Brief. The first Brief generates the first Story automatically. After that, only Product updates it with Update Story. A section that isn't Confirmed shows in Story as "still being shaped". Story's History shows earlier Story snapshots.
8. **PowerPoint.** Keep the existing simulated export with its toast. No real .pptx.
9. **Agreement.** A Part can be agreed when it has zero Blocks and its cited sections are Confirmed. Any person with the role can give that role's agreement. If a meaning change hits a cited section between the two signatures, the first signature on that Part is cleared. If a new blocker appears after agreement, that Part becomes Changed. Q24 starts from a Brief whose cited sections are already Confirmed, with U12 as the only blocker (the path you counted).
10. **Vocabulary and scenarios.** Yes, 13 object and status pairs, 11 distinct strings. Rename the Delivery preset to "Agreed": a Plan agreed by Product and Engineering. Reuse the existing presets for the other states. One of them shows §4 Changed after agreement, so C3 is Changed.

### Owner answers, round 2 (tensions found by the rubric)

Also delegated to the parent's recommendation. Binding.

11. **A person's revision can arrive Checked (TEN-1).** A person who revises a source can mark it Checked in the same action, and the record shows who checked it. An agent's revision always arrives Not checked. The demo trigger is "Theo revises a shared source", and it arrives Checked by Theo, so the change → re-confirm path stays at 5 clicks.
12. **Workshop's internal states stay (TEN-2).** Workshop stays as it is, so its thread states (Open, Resolved) and Personal / Shared remain inside Workshop only. They don't count toward the 13 status words and must never appear outside Workshop.
13. **Wording changes leave the Story alone (TEN-3).** A wording-only change still makes a new Brief version, but it doesn't mark the Story Out of date. Only a meaning change does.
14. **Any Product person updates the Story (TEN-4).** You and Ines both can. This replaces "the Epic owner" in Q6.
15. **Re-confirming a change (TEN-5)** counts the Brief only: the changed section's owner re-confirms it. Re-agreeing the Plan afterwards is a separate path, reported on its own.
16. **No agent status label (TEN-6).** A disconnected agent shows only as a "Connect agent" action, never as a status word such as "Agent offline". Manual work stays available.

---

# Round 2 (20 Dec): Plan Contract, Story narrative, evaluation fixes

The owner reviewed round 1. Two contracts in [v5-scope.md](v5-scope.md) were rewritten: **Agree: Plan** (the Plan is the 7-dimension Plan Contract, shown as a map) and **Understand: Story** (one short narrative, no sections). These supersede every earlier task and owner answer that mentions Parts, C1–C3, or the six Story sections. Owner answers 4, 9 and 10 now read "dimension" wherever they say "Part"; their seed citations follow the table in the scope.

Order: R1 → R7. Same rules as round 1: edit only `apps/web/prototype/v5/` and append to `docs/plan/v5-build-log.md` under a "Round 2" heading.

## R1 — Plan map = the Plan Contract
**Files:** `sample.js`, `plan/index.js`, `plan/style.css`, `shell.js`, `brief/index.js`, `story/index.js`, `presentation/index.js`.
- Replace Parts C1–C3 with seven dimension nodes around the Epic: Intention, Outcome + Success criteria, Context, Scope in / Scope out, Approach, Uncertainty, Commitment. Each node shows the contract content in plain sentences drawn live from its Brief sections (table in the scope), its citations (§ links back to the Brief) and its status (Draft · Agreed · Changed).
- Scope node shows "In" and "Out" as two short lists. Commitment shows dates/period and who is responsible. Uncertainty lists the Assumed items with owners and the Blocks items.
- Decisions D07–D09 and the answered U12 hang off **Approach**. Open items hang off the dimension whose cited section they were raised on (U12 from §4 → Context). An item on an uncited section hangs off the Epic.
- Agreement is for the whole contract, by Product and Engineering, gated on zero Blocks and all cited sections Confirmed. After a meaning change, only dimensions citing the changed section become Changed and need both roles again; the others keep their agreement and Brief version. Per-dimension agree buttons appear only on Changed dimensions.
- Remove every "Part", "C1/C2/C3" string, Part citation seed and Part-based For you text across v5. For you K3 becomes "Plan agreement waiting on you" (or "N changed dimensions to re-agree").
- **Check:** grep v5 for `Part\b|C1|C2|C3` in user-facing strings → no hits. The map shows Epic + 7 dimensions + decisions/items.

## R2 — Story = one narrative
**Files:** `story/index.js`, `story/style.css`, `sample.js` (`buildStoryFromBrief`).
- Remove the SECTIONS side panel, the SOURCE panel and all six section headings. Keep the top status bar (Up to date / Out of date · Based on Brief vN), Update Story, History, Open Brief.
- Render the six beats of the new contract as one flowing column: headline (large), the scene today with the real Workshop screenshot (Epic board · For you 3), the same scene after (a before/after of that same screen), why now, what we're not doing, when + "N questions still open" (links to §10).
- Write the demo narrative fresh for a newcomer, ~200 words, named person (Theo), no tool vocabulary (no Workshop/Brief/Plan/roles/status words in the narrative), no sentence repeated, no lowercase sentence starts. `buildStoryFromBrief` derives each beat from its Brief source (headline ← §1, scenes ← §2/§4 + evidence, why now ← §2, not doing ← §6 Out, when ← §8 + open count) — but the seed text must read as written by a person.
- "Still being shaped" applies to a beat whose Brief section is not Confirmed.
- Empty state unchanged (one sentence pointing to Workshop).

## R3 — Remove the extra state words (evaluation fix 1)
`brief/index.js:200` saved pill; `:231, 356, 397, 553` "Generated"; `:92–93` Added/Removed labels (keep highlighting); `:250` "Visual preview"; `sample.js:82` "Unit undecided"; `workshop/index.js:14` "Preview not yet attached"; `shell.js:197` agents panel shows only the Connect agent / Disconnect action; `sample.js:201` "No Brief yet" → a full sentence. §10 and §11 show no status at all. Then grep v5 for the rubric §5 regex in `docs/plan/v5-rubric.md` and clear any other hit outside Workshop-internal states.

## R4 — U12 options look undecided (evaluation fix 2)
`plan/index.js:274`: all answer options get the same button style; the agent's recommendation is marked with the same "Agent suggestion" tag Details uses (`:560–561`).

## R5 — Workshop in History (evaluation fix 3)
Take a Workshop snapshot at Generate Brief (`workshop/index.js:674–676`) and on every source revision; seed `history.workshop` in `sample.js` with at least two snapshots; add a Workshop tab to the History drawer; add a read-only History button to the Workshop header that opens the same drawer.

## R6 — Brief side panel overlap (evaluation fix 5)
At 1440 px the "Section details" panel covers section text (`brief/style.css:34`, `:169`). Make the panel take its own column or push content; no overlap at 1280 and 1440.

## R7 — Presentation and For you follow the new Story and Plan
Slides that summarised Parts now summarise dimensions; any slide drawn from the Story uses the narrative beats. For you rows and Search results use dimension names. Re-run the round-1 Task 24 vocabulary audit.
