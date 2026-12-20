# v5 evaluation rubric

20 Dec 2026. This is the pass/fail checklist for the v5 prototype at `apps/web/prototype/v5/`, served at `/v5/`. It was written **before** v5 was inspected. The author did not read `v5/` or `docs/plan/v5-build-log.md`.

**Round 2 (20 Dec).** The owner rewrote two contracts after round 1. The Story is now one short narrative with six beats and no sections. The Plan is now the 7-dimension Plan Contract shown as a map, and Parts C1–C3 are gone. Owner answers 4, 9 and 10 read "dimension" wherever they said "Part", and owner answers 11–16 settle TEN-1 to TEN-6. Every row, path, screenshot and check that changed is marked **(round 2)**. Where Q27's wording ("the decision on its Part") conflicts with R1, R1 wins.

Sources:
- [v5-scope.md](v5-scope.md): Q1–Q29, the spec, with the revised Story and Plan contracts.
- [v5-tasks.md](v5-tasks.md): the build tasks, the **Owner answers** (OA1–OA16) and **Round 2** (R1–R7). The owner answers are binding.
- [planning-principles.md](planning-principles.md): used for §6, Principles at risk.
- [navigation-map.md](navigation-map.md): parallel's baseline numbers and the X/C/S ids.

---

## 0. How to score

- **Each row gets one of three marks.** Pass, Fail or **No evidence**. No evidence is not a Pass. Name the missing screenshot or log.
- **★ marks a gate row.** If any gate row fails, v5 fails overall. Fails on other rows are listed and counted.
- **Evidence codes**
  - **[S]** a screenshot from §7.
  - **[T]** the text dump that goes with a screenshot (§1).
  - **[N]** the Story narrative dump (§1 item 8). (round 2)
  - **[I]** the status inventory (§1, §5).
  - **[P]** a click path the parent ran and logged.
  - **[G]** a grep the evaluator runs on the repo. `v5/` is short for `apps/web/prototype/v5/`.
- **Defaults** are a 1440×900 viewport, a fresh tab, viewer **You** and the scenario named in the row.
- **Grep inside tables.** In table cells, `\|` is escaped for Markdown. Type a plain `|` when you run the command.
- **Grep triage.** "No hits" means no hits outside code comments. Any other hit fails the row when it is reachable at runtime. That covers user-visible text, `title`, `aria-label`, `placeholder`, a route key, a hash emitter or a handler that can run. An old-hash guard that only redirects to a live page is allowed when the row says so.
- **Status words and action labels are different things** (§5). "Confirm" is an action and "Confirmed" is a status. Rows about status words never fail an action label.
- **The seven dimensions** (round 2) are named exactly as in the scope: **Intention · Outcome + Success criteria · Context · Scope in / Scope out · Approach · Uncertainty · Commitment**. "+" written as "&" and differences in letter case are allowed. Any other renaming fails.

## 1. Evidence the parent supplies

1. **Screenshots** named exactly as in §7.
2. **A text dump** for every screenshot, `NN-name.txt`, captured at the same moment. The first line gives the scenario, viewer and route. Then comes `document.body.innerText`, including open dialogs. Then every visible element's `title`, `aria-label` and `placeholder`, one per line.
3. **A status inventory**, `NN-name.inventory.json`, for every screenshot. Run this in the page with Playwright `page.evaluate`:

   ```js
   () => {
     const seen = new Map();
     const visible = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
       return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
     for (const el of document.querySelectorAll('body *')) {
       if (!visible(el)) continue;
       const own = [...el.childNodes].filter(n => n.nodeType === 3)
         .map(n => n.textContent.trim()).filter(Boolean).join(' ');
       const kind = el.closest('h1,h2,h3,h4,h5,h6') ? 'heading'
         : el.closest('button,a,[role=button],[role=tab],[role=menuitem],label,option') ? 'action' : 'label';
       if (own && own.split(/\s+/).length <= 5) seen.set(`${kind}|${own}`, { kind, text: own });
       for (const a of ['title', 'aria-label'])
         if (el.getAttribute(a)) seen.set(`attr|${el.getAttribute(a)}`, { kind: 'attr', text: el.getAttribute(a) });
     }
     return [...seen.values()];
   }
   ```

4. **Click logs** for T1, T2, T2b and T4 (§4), and for the Q21 path. Log one line per activation: number, viewer, control label, the route afterwards. Then record the end state.
5. **Old-route results** for every row in §3b: where it landed, console errors and requests for removed modules.
6. **The browser-check results** for Tasks 0–24 and R1–R7, each marked pass or fail with a one-line note. Include console errors and failed network requests per page.
7. The output of `git status --short apps/web/prototype/parallel` and `git diff --stat -- apps/web/prototype/parallel`.
8. **The Story narrative dump** (round 2), `02-story-narrative.txt` and `06-story-narrative.txt`. Take the `innerText` of the narrative column only. Leave out the top status bar and its controls: Up to date / Out of date, the basis line, Update Story, History and Open Brief. Then list every image in the narrative, one per line, as `src · alt · caption`. The ST rows (§2a) score this file.

---

## 2. Scope rows (Q1–Q29)

People and roles (OA3): **You** and **Ines** are Product, **Theo** and **Kai** are Engineering, **Lena** is QA.

Dimensions and their citations (OA4, round 2). The scope table sets these:

| Dimension | Cites |
|---|---|
| Intention | §2 |
| Outcome + Success criteria | §3, §7 |
| Context | §1, §4 |
| Scope in / Scope out | §6 |
| Approach | §5, plus answered decisions |
| Uncertainty | §9, §10 |
| Commitment | §8, plus who is responsible |

Each of §1–§10 is cited by exactly one dimension. §11 Sources is the only uncited section.

### Navigation and demo

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **Q16** ★ | Sidebar, header and landing page | [S] 01, 07. [P] Load `/v5/` fresh, press Alt+1 to Alt+4, then Alt+5 to Alt+8, then Search → Brief → Back. Repeat in the mobile menu and the compact rail. | Sidebar shows exactly **Story · Workshop · Brief · Plan** in that order. No entry is indented and there is no fifth entry, at 1440 px and at 390 px. The header holds **For you**, **Agents** and **Search**. Back, the avatar / View as and the prototype-only scenario control may also be there. A fresh load lands on Story. Alt+1–4 open the four pages in order. Alt+5–8 do nothing. Presentation opens only from Brief. | A removed destination appears. The order is different. Brief is nested under Workshop. The header opens any other destination, such as the Planning pipeline history dialog. The app lands anywhere but Story. |
| **Q17** | The demo reuses Planning pipeline | [S] 01, 13, 25, 46. [T] 13, 25. | The Epic is "Planning pipeline". The people are You, Ines, Theo, Kai and Lena, each with the role above. U12 is about what the For-you badge counts and has three options: "Each row once", "Each action once" and "Blocking actions only". Seeded dates, assumption owners and the Commitment's responsible people are real demo names (OA3). | Placeholder names such as "TBD", "‹name›", "Owner" or "Someone". U12 or a person is missing. |
| **Q28** | Prototype controls stay and are marked | [S] 45, 46. [P] Switch to Theo, then back to You. | View as (avatar → person, and inside For you) and the scenario picker both exist. Each shows a **visible** prototype-only marker, not only a tooltip. Switching viewer re-renders in place without a reload. The presets are Empty board, Planning and **Agreed** (OA10). [G] `grep -rn "build r6\|Delivery" v5/` has no hits in visible copy. | A marker is missing or only in a tooltip. A switch reloads the page. A "Delivery" preset remains. |
| **Q29** ★ | Build process and no extra scope | [G] §1 item 7. [P] Open `/v5/`. | v5 is a static copy served at `/v5/` with no build step. Parallel is unchanged: both git commands print nothing. Every place, control and word maps to a row in this rubric. List anything that does not. | Parallel was modified. A build step is required. Any place, concept or status that no row covers. |

### Gather: Workshop

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **Q25** ★ | Workshop has no Brief tab or impact flow, and Generate Brief makes the first draft | [S] 08, 11. [P] Empty board → Workshop → add material → Connect agent if needed → Generate Brief → Open Brief. Click Generate twice quickly. [G] `grep -rnE "Assess impact\|Request revision\|Generate again\|Compare with Published\|impactHTML\|briefPanel" v5/workshop/` has no hits. | There is no Brief side tab, impact card, Compare with Published, Request revision or Generate again. One click on Generate Brief makes exactly one v1, and a double-click does not make v2. One control opens the current Brief afterwards. Markdown, screenshot, deck and document/design-artifact uploads all work. | Any removed control remains. The second click makes a second version. An upload type is broken. |
| **Q26** ★ | Sources show two labels | [S] 08, 09, 13 (§11). [I] 08, 09, 13. | Every source shows exactly **Checked** or **Not checked** on its card, in Inspect and in §11. Include, Review and Exclude are gone. | Any other source label. A source has no label. |

### Understand: Story (round 2)

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **Q5** ★ | The Story contract (round 2): one short narrative, not a set of sections | [S] 01, 02. [N] 02. [P] Scroll only. | ST-1 to ST-10 (§2a) all pass. The narrative reads top to bottom by scrolling alone, with no click to reveal any beat. The top status bar keeps Up to date / Out of date, "Based on Brief vN", Update Story, History and Open Brief (R2). The narrative in [N] 02 also has zero matches for `\.js\|\.css\|#[a-z]+/\|\bOR-[0-9]\|PR #\|\bAPI\b\|endpoint\|schema\|localStorage\|v2\.[0-9]\|Capture pending`. | Any ST row fails. A beat needs a click to show. There is a technical or delivery term. The status bar or one of its four controls is missing. |
| **Q6** ★ | One Story, updated only by Product, out of date only on meaning (round 2) | [S] 04, 05, 06, 47. [P] Agreed preset: (a) a wording-only edit to confirmed §2, then open the Story. (b) A meaning change to confirmed §4. Open the Story as Theo, Kai and Lena, then as Ines and press Update Story. (c) In a second run of (b), press Update Story as You. | There are no version tabs or switcher. After (a) the Story stays **Up to date** and no K4 row appears for anyone (OA13). After (b) it shows **Out of date**, and the basis line reads "Based on Brief vN · the Brief has changed since" with the real numbers. Theo, Kai and Lena have no Update Story control that works: it is either absent or does nothing when clicked. Ines can update, and so can You (OA14). Afterwards the Story shows **Up to date** and the new basis. There is still one Story. Report what the basis line says after (a) (TEN-12). | A version switcher. A wording-only change marks the Story Out of date. Out of date is not shown after a meaning change. A non-Product viewer updates the Story. Ines cannot update. The Story updates by itself after a later Brief change (only the first Story is automatic, OA7). |
| **Q15** | Unconfirmed content is marked, per beat (round 2) | [S] 06. [N] 06. | Each beat comes from its Brief source (R2): headline from §1, both scenes from §2/§4, why now from §2, not doing from §6 Out, when from §8. A beat whose source section is not Confirmed carries the exact phrase **still being shaped**. A beat from Confirmed sections does not. After Update Story while §4 is Changed, the two scene beats carry the phrase and the headline, why now, not doing and when beats do not. | The phrase is missing, worded differently, applied to a whole Story instead of a beat, or applied to a beat whose sections are all Confirmed. |

### 2a. Story narrative rules (round 2)

Score these on [N] 02. Re-run ST-3, ST-4, ST-5 and ST-10 on [N] 06 after Update Story. **Narrative text** means [N] text without the status bar and its controls. The marker "still being shaped" is left out of ST-3 and ST-5, because it may repeat once per beat.

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **ST-1** ★ | No sections (round 2) | [S] 01, 02. [I] 02. [G] `grep -rnE "What is this\|Who it's for\|How it works\|Today → Then\|SECTIONS\|storySections" v5/story/ v5/sample.js` | The narrative has no section headings, no side panel listing sections, no SOURCE panel and no table of contents or section tabs. In [I] 02 the only `heading` entries are the page title, if any, and the headline. The grep has no user-facing hits. | Any section heading, section navigation, SECTIONS panel, SOURCE panel or the old six headings. |
| **ST-2** ★ | Six beats in order (round 2) | [S] 02. [N] 02. | The beats appear in this order and each can be pointed to: **1** a headline that states the change in one plain sentence (scope example: "Everyone who opens the Epic sees all the work waiting for them"); **2** the scene today: one named person in one concrete moment, with the real Workshop screenshot (Epic board · For you 3); **3** the same scene after: the same person and the same screen, changed; **4** why now in 1–2 sentences; **5** what we're not doing in 1–2 lines that match §6 Out; **6** when, with a date or period that matches §8, plus "N questions still open". | A beat is missing, merged out of recognition, longer than its limit or out of order. The headline takes more than one sentence. "Not doing" or "when" contradicts the Brief. |
| **ST-3** ★ | No repeated sentence (round 2) | [N] 02, 06. Split the narrative text at `.`, `!` or `?` followed by a space. Lowercase each sentence and strip punctuation. | No two sentences are equal, and no sentence is contained in another. List any pair that shares a run of 8 or more words. Such a pair fails only when the second sentence adds no new fact. | A duplicate sentence, a contained sentence, or a pair that repeats a fact. |
| **ST-4** ★ | No planning-tool vocabulary (round 2) | [N] 02, 06, including image alt text and captions. Run two case-sensitive greps over the narrative text. **Hard:** `grep -nE "\b(Workshop\|Brief\|Plan\|Product\|Engineering\|QA\|Draft\|Confirmed\|Changed\|Blocks\|Assumed\|Answered\|Agreed\|Checked\|Not checked\|Up to date\|Out of date)\b\|§\|\bU[0-9]+\b\|\bD0[0-9]\b"`. **Soft:** `grep -niE "\b(confirm\|agree\|sign[- ]?off\|section\|dimension\|citation\|version\|sources?\|agents?\|generate\|status)"`. | The hard grep has no hits. Every soft hit is quoted, and each one is ordinary English about the project, not about Agent Board's planning objects, roles, statuses or process. "Epic", "Epic board", "For you" and "badge" are the project's own subject here (U12 is about the For-you badge), so they are allowed. | Any hard hit. A soft hit that refers to the planning process, such as "once Engineering confirms", "the agent drafted" or "see section 4". |
| **ST-5** ★ | About 200 words at most (round 2) | [N] 02, 06. Count with `wc -w` over the narrative text and captions, without alt text. | ≤ 220 words. Report the count. | More than 220 words. |
| **ST-6** ★ | A named person (round 2) | [N] 02. [S] 02. | The scene today and the scene after both name the same real demo person, Theo per R2, in one concrete moment: a time, a place on the screen and an action. | "Users", "a team member", "someone", a role name instead of a person, two different people, or a scene with no moment. |
| **ST-7** ★ | Pictures are Workshop evidence or a before/after of the same screen (round 2) | [S] 02. [N] 02 image list. [P] Compare each image `src` with the Workshop source images in the Planning preset. | Every image is a Workshop source image, or one half of a before/after pair. The scene-today image is the real Workshop screenshot. The after image shows the same screen with the same framing, changed. Report whether the after image is labelled as the intended change (PR-15). | A stock illustration, icon art, a diagram of Agent Board's own process, a placeholder, an image traced to no Workshop source, or a before and after that show different screens. |
| **ST-8** ★ | About the project, not the tool (round 2) | [N] 02. Read every sentence. | Every sentence is about the Planning pipeline change: its people, the screen, the reason, the limit or the date. List any sentence about how the team plans it, such as who confirmed what, agreeing, generating, sources or agents. There must be none. | Any sentence about Agent Board's own planning process. |
| **ST-9** | "N questions still open" is true and links (round 2) | [S] 02. [P] Click "N questions still open", then Back. | N equals the number of **Blocks** items in §10 (OA5). The link opens the Brief at §10 Open questions, and Back returns to the Story. After U12 is answered, N drops by one with no Update Story needed, or the Story turns Out of date. Report which. | N counts Assumed or Answered items. The link is missing or lands elsewhere. |
| **ST-10** | Reads as written by a person (round 2) | [N] 02, 06. [G] `grep -nE "(^\|[.!?] )[a-z]"` over the narrative text. | No sentence starts with a lowercase letter. There are no template slots or leftovers such as `{`, `undefined`, `null`, `NaN`, a bare section title used as a sentence, or ALL-CAPS beat labels like "HEADLINE". | A lowercase sentence start or any template leftover. |

### Shape: Brief and Presentation

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **Q1** ★ | The Brief contract | [S] 11, 12, 13. [T] 13. [P] Open `#brief/s5`, `#brief/s7`, `#brief/s8`, `#brief/count` and `#brief/s11`. [G] `grep -rn "Add section" v5/` has no hits. | The document and its table of contents both list exactly these headings in this order: Summary; Problem and why now; Outcome and who it's for; User experience and flows; Technical approach; Scope and exclusions; Success criteria (expectations); Timeline / when; Assumptions; Open questions; Sources. The order is the same in every scenario and after the first generation. Each route lands on the matching heading: s5 Technical approach, s7 Success criteria, s8 Timeline, count Open questions, s11 Sources. | Any heading is missing, extra, renamed or out of order. Add section exists. A route lands on the wrong heading. |
| **Q2** ★ | Each section has an owner, everyone comments, only the owner role confirms | [S] 13, 14, 15. [P] Fresh draft. Comment as Lena on §1. As Lena, try to confirm §7, §1 and §5. As Theo, confirm §5 and §8. As Ines, confirm §1. Switch away and back. | Each owned section names its owner role. Lena can confirm §7 but not §1 or §5. Theo can confirm §5 and §8. Ines and You can confirm Product sections. All five people can comment, and a comment never changes a status. Every assumption in §9 names a person. §10 and §11 show no owner and no status (OA3). Confirmations survive the viewer switch. | Anyone confirms outside their role. A comment changes a status. §10 or §11 shows a status. "Mark reviewed", "Required", "Optional" or "Simulate review" appears. |
| **Q3** ★ | Only a changed section goes back to its owner | [S] 16, 19. [P] Task 12 browser check: confirm §1 and §2. Make a wording-only edit to §1 with "Wording only" ticked. Make a meaning edit to §2. Note the version after each. Navigate away and back. | After the wording edit, §1 is still Confirmed. After the meaning edit, only §2 is **Changed**. Every other status, comment and proposal is unchanged. Each applied change raises the version by exactly one. Opening, cancelling, commenting and a no-op save make no version. | Another section's status changes. Everything resets. The version jumps by more than one or changes without an applied edit. |
| **Q12** ★ | Update Brief proposes changes per section | [S] 10, 17, 18, 19. [P] Task 13 browser check, as written. | Moving a card produces no prompt. A source revision or new source shows **New material · Update Brief** in the Brief. Update Brief puts each proposal beside the current text of its section, with its source, and the section comes into view without an extra click. Only the owner role can Accept or Reject: Theo cannot accept the §4 proposal. Reject leaves the text and status as they were. Two proposals with different owners are handled independently. A proposal survives navigation. An already handled revision never produces a second proposal. Nothing resets every review. | Proposals apply themselves. A non-owner accepts. A card move triggers a prompt. Generating a proposal resets any confirmation. |
| **Q13** ★ | There is no Publish step | [S] 19, 38. [G] `grep -rni "publish" v5/` has no hits. | There is no Publish control, dialog or acknowledgement. An applied change to a confirmed section raises the version automatically and adds a snapshot to History. Plan opens as soon as a Brief exists. | Any Publish, Published or "Available after publishing" text. A version needs a manual step. |
| **Q7** ★ | Presentation is the Brief's slide mode | [S] 21, 22, 24. [P] Task 15 browser check, as written. [G] `grep -rnE "renderStudio\|brand-set\|data-drawer=\"refresh\"\|Branding\|outline" v5/presentation/` has no hits. | Present on the Brief opens slide 1 with one click. Each Brief section appears on one or two slides, in Brief order, §10 and §11 included, which gives 11–22 section slides. Dimension summary slides and Story slides (R7) may be added; report how many. Slides cannot be edited: there is no `contenteditable` and no input except raise-question. Full screen, Prev/Next, the keyboard, the presenter view (P keeps the current slide) and Export .pptx all work. Exit and Esc return to the Brief at the same scroll position. After a Brief edit, presenting again shows the new text with no Refresh. | Studio, branding, lock, a refresh drawer or outline tags. Slides can be edited. Exit goes anywhere but the Brief. Slides show stale text. |
| **Q14** | Questions can be raised on slides | [S] 21, 23. [P] Task 16 browser check, as Lena. | Anyone can raise a question in both the audience and the presenter view. It attaches to that slide's section. The count rises by one on **every** slide of that section (OA5) and on no other slide. A zero count is shown too. Typing does not trigger slide shortcuts. The question appears once in §10, linked to its section. Answering it in Plan lowers the count by one. | The count is wrong or on the wrong slide. Typing changes the slide. The question is duplicated or missing from §10. |

### Agree: Plan (round 2)

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **Q8** ★ | The Plan is the Plan Contract, drawn from the Brief and shown as a map (round 2) | [S] 25. [P] Task 17 / R1: change the cited text of §3, §6 and §8 in the Brief, then reopen the Plan. | PC-1 to PC-7 (§2a′) pass. The map puts the Epic in the middle and the seven dimensions around it. Each dimension's sentences are drawn live from its cited sections: after the Brief edits, Outcome + Success criteria, Scope in / Scope out and Commitment show the new text with no Plan edit. The Plan has no editable text field for intent, scope, criteria, approach, decisions or dates. | A Plan editor exists. A dimension shows stale Brief text. The Plan is a list or a document instead of a map. |
| **Q11** ★ | The map shape, with no tasks and no Parts (round 2) | [S] 25, 28. [G] `grep -rnE "Propose tasks\|Suggested link\|Execution proposal\|taskLinks\|suggestedLink\|TASK_NODE\|commitRecord\|planLink\|\bOR-[0-9]" v5/` has no hits. [G] PC-7. | The map shows Epic → seven dimensions → decisions and unclear items, and nothing else. There are no Parts, task nodes, phases, OR ids, selection checkboxes or Commit controls. | Any execution element remains. Any Part or C1–C3 node remains. |
| **Q20** ★ | Dimensions cite Brief sections and record a version (round 2) | [S] 25, 28. [P] Click each citation on each dimension, then Back. | Each dimension shows the citations in the table at the top of §2, each with its current heading, and no others: Intention §2; Outcome + Success criteria §3, §7; Context §1, §4; Scope in / Scope out §6; Approach §5; Uncertainty §9, §10; Commitment §8. Each citation opens the Brief at that section, and Back returns to the Plan with the same zoom. Once agreed, every dimension shows its agreed-against Brief version separately from the current version. | A citation is wrong, missing or extra, or does not navigate. A dimension records no version. |
| **Q4** ★ | There is one list of unclear items (round 2 paths) | [S] 20, 25, 43. [T] 20, 25, 43. [P] Task 11 browser check: raise a uniquely worded question on §4 and follow Workshop Inspect → U12 and Brief → U12. | The unique text appears once in §10, linked to §4. On the Plan it hangs off **Context** and is listed in **Uncertainty**, as the same item with the same id. It also appears in Search. U12 has the same id, text and options in the Brief, on Context, in Uncertainty, in Workshop Inspect and in Search. There is no separate contradictions list and no kind picker (Question, Assumption, Contradiction, Risk, Blocker). A comment adds no item. | A duplicate or a copy with another id. A kind picker. A CT1 check remains. |
| **Q10** ★ | An item Blocks or is Assumed (round 2 paths) | [S] 20, 25. [P] Task 18: add a blocker, try an incomplete assumption, then give text and an owner. Try Agree as both roles while anything blocks. | A new item starts as **Blocks**. Assumed needs both text and a named owner, and an incomplete attempt is visibly refused. The assumption shows the same text and owner in §9, in the **Uncertainty** list and on the dimension it hangs off. Agree is unavailable to both roles while any item blocks. | An item starts as anything but Blocks. Assumed is accepted without an owner. Agree is possible while something blocks. |
| **Q27** ★ | An answered item becomes the decision on Approach (round 2) | [S] 26, 29. [P] On the Plan map, choose "Each action once" for U12. | The answer actions are visible on arrival, on the Context node, without opening Details, and one activation records the answer. U12 then shows **Answered** and hangs off **Approach** as a decision beside D07–D09 (R1, which overrides Q27's "its Part"). "Each row once" and "Blocking actions only" are kept as rejected options. It keeps the id U12, with no new decision id, and leaves §10 and the Context node (OA5). Answering records no agreement. A free-text question can also be answered by a person. | The answer is behind Details. A second object is created. The decision hangs anywhere but Approach. Rejected options are lost. Answering also agrees. |
| **Q9** ★ | Product and Engineering agree the whole contract; QA's say is §7 (round 2) | [S] 27, 28, 48. [P] Task 19 browser check: Lena and Ines both try to give Engineering's agreement. Then, with §7 left Draft and no blockers, try Agree as You. | Agree exists only for Product (You, Ines) and Engineering (Theo, Kai), once per role, for the whole contract. Lena has no Agree. Agree is unavailable while §7, or any other cited section, is not Confirmed (OA9). After one role agrees, the Plan stays **Draft** and the record names that person. After both, the Plan and all seven dimensions are **Agreed** and show real names, roles and the Brief version. | There is a third signature. Lena can agree. One role twice produces Agreed. Agree works with a cited section unconfirmed. Agreement is given dimension by dimension the first time. Names are literals that don't match who acted. |
| **Q21** ★ | After agreement, a change reopens only the dimensions citing it (round 2) | [S] 30, 39, 49. [P] Task 20 / R1 browser check, in the Agreed preset: **(a)** a wording-only change to §2; **(b)** a meaning change to §4, then You confirms §4 and You and Theo re-agree; **(c)** a meaning change to §7; **(d)** a meaning change to §6; **(e)** an edit to §10 and, if editable, §11. | (a) reopens nothing. (b) makes only **Context** Changed, and the Plan shows Changed. The other six keep their actors and versions. Per-dimension Agree buttons appear only on Context, and after both roles re-agree it, only Context's version changes and the Plan is Agreed again. (c) makes only Outcome + Success criteria Changed. (d) makes only Scope in / Scope out Changed. (e) reopens nothing (OA6; see TEN-7). The previous Plan is in History. | Any dimension other than the citing one changes. A wording change reopens a dimension. Re-agreement resets the six unchanged dimensions. History is missing. |

### 2a′. Plan Contract rules (round 2)

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **PC-1** ★ | All seven dimensions, each with its citations (round 2) | [S] 25. [I] 25. [T] 25. | Exactly seven dimension nodes surround the Epic, named as in §0. Each shows at least one plain sentence drawn from its cited sections, its § citations (Q20) and its status, **Draft · Agreed · Changed**. No dimension is empty or holds a placeholder. | A dimension is missing, extra, renamed, empty or a placeholder. A dimension has no status or no citation. |
| **PC-2** ★ | Each dimension shows its required content (round 2) | [S] 25. [T] 25. | **Scope in / Scope out** shows two short lists headed In and Out that match §6. **Commitment** shows a date or period that matches §8 and names who is responsible (real demo people). **Uncertainty** lists each Assumed item with its owner's name and each Blocks item by id and text. **Approach** summarises §5. Report where "who is responsible" comes from (TEN-10). | A list is missing. Commitment has no date or no named person. Uncertainty leaves out an Assumed owner or a Blocks item. |
| **PC-3** ★ | Decisions hang off Approach (round 2) | [S] 25, 29. | D07, D08 and D09 hang off Approach, each with its rejected options. After Q27, U12 hangs off Approach too. No decision hangs off any other dimension or the Epic. | A decision hangs anywhere else, or a decision is missing. |
| **PC-4** ★ | Items hang off their dimension (round 2) | [S] 25, 51. [P] Raise one question on §5, one on §7 and one on §11, from the Brief or a slide. | Each open item hangs off the dimension that cites the section it was raised on: U12 (§4) → Context, §5 → Approach, §7 → Outcome + Success criteria. An item on §11, the only uncited section, hangs off the Epic. Every item also appears in Uncertainty's list as the same object. If v5 offers no way to raise an item on §11, mark that part No evidence and report it. | An item hangs off the wrong dimension, off two dimensions as two copies, or off nothing. |
| **PC-5** ★ | Agreement covers the whole contract (round 2) | [S] 25, 27, 28, 48. Click log T1. | One Agree per role covers all seven dimensions. It is available only when there are zero Blocks and every cited, owned section (§1–§9) is Confirmed. After both roles agree, all seven dimensions show **Agreed** with the same two names, roles and Brief version, and the Plan header shows **Agreed**. | A dimension can be agreed alone before the first full agreement. Agree is possible with a Blocks item or an unconfirmed cited section. Any dimension is left Draft after both signatures. |
| **PC-6** ★ | Only Changed dimensions are re-agreed (round 2) | [S] 30, 49. Click log T2b. Q21 path. | After a meaning change to a cited section, only the citing dimension is **Changed**. Only Changed dimensions show per-dimension Agree buttons, for each role. The other dimensions keep **Agreed**, their actors and their Brief version, and offer no Agree. A Changed dimension cannot be re-agreed while its section is not Confirmed or while it has a Blocks item. Re-agreeing it by both roles returns the Plan to Agreed. | All dimensions reset. An unchanged dimension shows Agree. One role's re-agreement alone returns the Plan to Agreed. |
| **PC-7** ★ | No Parts anywhere (round 2) | [G] `grep -rnE "\bParts?\b\|\bC[123]\b" v5/`. [T] every dump. | No user-facing hit (R1 check). For you K3 reads "Plan agreement waiting on you" or "N changed dimensions to re-agree". Search results, slides and History use dimension names. | Any "Part", "Parts", "C1", "C2" or "C3" in user-facing text, a Part citation seed, or a Part-based For you row. |

### Shared rules

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **Q18** ★ | There are exactly 13 status words | §5 | §5 passes. | §5 fails. |
| **Q19** ★ | For you shows four kinds of row (round 2 wording) | [S] 31–37. [P] Task 22 browser check, before visiting the Brief. | Every row is one of: **K1** a Draft or Changed section the viewer's role owns; **K2** an item that Blocks and is addressed to the viewer (by role, OA4); **K3** a Plan agreement the viewer can give now, worded "Plan agreement waiting on you" or "N changed dimensions to re-agree" (R1); **K4** Out of date Story, for Product only (You and Ines, OA3). The badge equals the row count for all five viewers. Each row lands in the right place: K1 the Brief at that section, K2 the Plan at that item on its dimension, K3 the Plan at the Agree control (on the first Changed dimension when re-agreeing), K4 the Story with its basis visible. Opening clears nothing. Finishing the work removes the row for the right viewers. | Mentions, Following, Done, a proposal, task, release or label row. "Waiting on" anywhere except the K3 wording. The badge and rows differ. A row leads to a control the viewer cannot use. |
| **Q22** ★ | Agents only draft and propose | [P] Task 23 browser check, including a viewer switch and a reset mid-job. [G] `grep -rnE "act as Theo\|Simulate (Theo\|review)\|Remind Theo\|Request confirmation from Theo" v5/` has no hits. | Agent output is limited to the Brief draft, section proposals, unclear items flagged as Blocks, the Story and slides. A flag appears once. No agent output answers, assumes, confirms, agrees or marks Checked. A job that finishes after a viewer switch is not credited to the new viewer. A reset leaves no stale result. Manual comments work while disconnected. | Any agent write of a human decision. Shortcut signers remain. |
| **Q23** ★ | One History drawer, reachable from four places (round 2) | [S] 38, 39, 40, 41. [P] Task 21 and R5 browser checks, then Esc. | The same drawer opens from the Brief, the Plan, the Story and the Workshop header's read-only History button (R5). It has a Workshop tab with at least two seeded Workshop snapshots. Generate Brief and every source revision add one (OA2, R5). Snapshots are read-only: no edit, confirm, agree or restore. Opening one highlights what differs from the current version. Old content shows old values, never live ones. A Plan snapshot shows the old dimensions, actors, citations and versions. Story History shows earlier Story snapshots (OA7). Esc closes it and leaves the view, selection and viewer unchanged. | A second history UI, such as a History tab inside Workshop or a pipeline history dialog. A restore control. Live values inside an old snapshot. Fewer than two Workshop snapshots. |
| **Q24** ★ | Targets | §4 | All four targets pass. | Any target fails. |

## 2b. Owner answers (OA1–OA16)

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **OA1** ★ | Who checks sources | [S] 08, 09, 10, 11. [P] Mark a source Checked as Lena. Revise it with an agent revision, if v5 has one. In the Empty flow, add one Checked and one Not checked source, then generate. | Any human can mark a source Checked in Workshop, and no agent action can. An agent's revision sends the source back to **Not checked**. A person's revision is covered by OA11. The button reads "Generate Brief from N Checked sources", where N equals the Checked count. Not checked material is not cited in the draft or used by Update Brief. | An agent sets Checked. An agent revision keeps Checked. N is wrong. Not checked content feeds the Brief. |
| **OA2** | Workshop boundaries (round 2: R5) | [S] 08, 41. [P] In the Empty flow, pin a question in Workshop, then generate. | Product and version Workshops and Organize are still there. Workshop has no History tab of its own and no Restore. Its header History button opens the shared drawer on the Workshop tab (Q23). A pinned question stays in Workshop and, at Generate Brief, also becomes a Blocks item on the matching section. | A History tab inside Workshop, or Restore, remains. The pinned question is lost or does not become an item. |
| **OA3** | People and ownership | [S] 13, 31, 32. [P] As Ines, confirm §1 and give Product's agreement. | Ines can confirm Product sections and agree for Product. You and Ines both see the Out of date Story row. §10 and §11 have no status or owner. Seeded names are real. | Ines is blocked. One Product person is missing the Story row. |
| **OA4** ★ | Where items sit and who answers (round 2) | [S] 25, 51. [P] PC-4 path. As Lena, try to answer U12. | U12 comes from §4 and is addressed to Product. It hangs off Context only, and Uncertainty lists it. An item raised on §11, the only section no dimension cites, hangs off the Epic. The addressee's role, Product or Engineering, can answer or assume. Lena cannot answer a Product-addressed item. The seed citations match the table at the top of §2. | An item is attached to the wrong node or addressed to the wrong role. The wrong person can answer. A seed citation differs from the table. |
| **OA5** | What counts as open (round 2) | [S] 20, 21, 29. | Only Blocks counts as open. §10 lists Blocks and Assumed items but not Answered ones. Answered items appear as decisions on Approach. A slide's count is its section's open count. "N questions still open" in the Story uses the same count. | Assumed or Answered items are counted. An Answered item is still in §10. |
| **OA6** ★ | Change rules (round 2) | [S] 15, 16, 18. [P] As Theo, try to edit §4 directly. As You, edit §4 twice while it is Changed. Edit §10. | Each proposal carries "Wording" or "Meaning", and the person accepting can switch it. A manual edit has a "Wording only" checkbox, unticked by default. Wording keeps Confirmed and reopens no dimension. Meaning makes the section Changed and reopens the dimensions that cite it. Every accepted change makes a version. Further edits while Changed keep it Changed. Edits to §10 or §11 reset nothing. The owner role edits directly and others can only propose. | No label, or a label that cannot be switched. The checkbox is ticked by default. A non-owner edits directly. |
| **OA7** | Story lifetime | [S] 03, 06, 40. [P] Empty board → Story → Workshop → Generate Brief → Story. | Before the first Brief there is one empty state, a full sentence that points to Workshop → Generate Brief. The first Brief makes the first Story without anyone pressing Update Story. After that, only Product updates it. A beat from a non-Confirmed section reads "still being shaped". | Several empty-state paths. The idea entry is still on the Story. The first Story needs a manual update. |
| **OA8** | PowerPoint | [S] 24. | Export .pptx shows the existing simulated toast. No real file is required. | Export is missing, or it opens deck setup or branding. |
| **OA9** ★ | Agreement rules (round 2) | [S] 27, 28, 48. [P] As You, agree. Make a meaning change to §4, then confirm it. Agree as Theo. After both have agreed, raise a blocker on §5. | The contract can be agreed only with zero Blocks and every cited section Confirmed. Any person with the role can sign. A meaning change between the two signatures clears the first signature, so Theo's agreement alone does not make the Plan Agreed. A new blocker after agreement makes the dimension it hangs off (here Approach) Changed. Report whether Uncertainty also turns Changed (TEN-7). | A signature survives a meaning change. A dimension stays Agreed with a new blocker. |
| **OA10** | Vocabulary and presets (round 2) | [S] 45, 30. | There are 13 object/status pairs and 11 distinct strings (§5). The Agreed preset is a Plan agreed by Product and Engineering. One preset shows §4 Changed after agreement, with Context Changed while the other six dimensions stay Agreed. | A Delivery preset. No preset shows the Context Changed state. |
| **OA11** ★ | A person's revision can arrive Checked (round 2) | [S] 10. [T] 10. Click log T2. | "Theo revises a shared source" leaves the source **Checked**, with a record that names Theo as the person who checked it. Any agent revision arrives Not checked (OA1). T2 needs no separate Mark Checked click. | The revision arrives Checked with no record of who checked it. An agent revision arrives Checked. |
| **OA12** ★ | Workshop's internal states stay inside Workshop (round 2) | [T] every dump. Run `grep -nwE "Open\|Resolved\|Personal\|Shared"` on each one and triage. | Thread states (Open, Resolved) and Personal / Shared appear as states only in Workshop screenshots (08, 09, 10) and inside a Workshop snapshot in the drawer (41). They are not counted toward the 13. "Open" inside an action label or section title ("Open Brief", "Open questions") is not a state. | Any of these four used as a state outside Workshop. |
| **OA13** | A wording change leaves the Story alone (round 2) | [S] 47. Q6 path (a). | A wording-only change makes a new Brief version. The Story stays **Up to date**, and no K4 row appears. | The Story turns Out of date, or the version does not rise. |
| **OA14** | Any Product person updates the Story (round 2) | [S] 05, 06. Q6 paths (b) and (c). | Both You and Ines can press Update Story and it works. Theo, Kai and Lena cannot. | Ines cannot update, or a non-Product person can. |
| **OA15** | Re-confirming counts the Brief only (round 2) | Click logs T2, T2b. | T2 ends when §4 is Confirmed again. Plan re-agreement is logged separately as T2b. | T2 includes Plan clicks, or T2b is not reported. |
| **OA16** ★ | No agent status label (round 2) | [S] 42. [I] 42 and all others. [G] `grep -rnoE "Agent offline\|Agent connected\|Disconnected\|Offline\|Listening\|Agent working" v5/` | A disconnected agent shows only as the **Connect agent** action. The Agents dialog has only the Connect agent / Disconnect action, with no status label (R3). Manual comments, edits, confirmations and answers work while disconnected. The grep has no user-facing hits. | Any agent status label. Manual work is blocked while disconnected. |

## 2c. Round 2 tasks without their own Q row (round 2)

R1 is scored by Q8, Q11, Q20, Q21 and PC-1 to PC-7. R2 is scored by Q5, Q6, Q15 and ST-1 to ST-10.

| ID | Check | Evidence | Pass | Fail |
|---|---|---|---|---|
| **R3** | The extra state words are gone | §5 steps 4–5. [G] `grep -rnE "Generated\|Visual preview\|Unit undecided\|Preview not yet attached\|No Brief yet" v5/` | No user-facing hit, except "No Brief yet" inside a full sentence. The History diff keeps highlighting without Added / Removed labels. The saved pill is gone. §10 and §11 show no status. | Any listed label remains. |
| **R4** ★ | U12's options look undecided | [S] 26. [I] 26. | All three options have the same button style: the same class, colour and weight. None looks selected before a person acts. An agent recommendation, if shown, carries the tag **Agent suggestion** on the map and in Details. | One option looks chosen or primary. A recommendation without the tag. |
| **R5** | Workshop in History | Q23, OA2 | Q23 and OA2 pass. | Either fails. |
| **R6** | The Brief side panel does not cover text | [S] 12 (1440), 50 (1280), each with "Section details" open. [P] Run `getBoundingClientRect()` on the panel and on every section body. | No panel rectangle intersects a section-body rectangle at 1280 or 1440. | Any overlap. |
| **R7** | Presentation, For you and Search follow the new Story and Plan | [S] 21, 31–37, 43. [G] `grep -rnE "What is this\|Who it's for\|How it works\|Today → Then" v5/` has no hits. | Slides that summarise the Plan use the seven dimension names. A slide drawn from the Story uses its beats, not the old headings. For you rows and Search results name dimensions. §5 is re-run on every slide. | A Part slide, an old Story heading, or a For you or Search result that names a Part. |

---

## 3. Cuts list: everything that must no longer exist

A cut passes only when it is **unreachable**, not merely hidden. Check the screenshots, the old-route results (§3b) and the greps.

### 3a. Places

| Cut | Parallel id or source | How to check |
|---|---|---|
| Task map and all 14 places (task workspace, delegation drawer, phase outcomes, Execution tab…) | §2.5, X117–X140, C29–C36 | `test ! -e v5/tasks` and `/v5/tasks/index.js` → 404 |
| Feature map and all 10 places (Investigate, baseline modal, import modal…) | §2.6, X141–X155, C37–C43 | `test ! -e v5/features` and 404 |
| Evolution and all 17 places (releases, candidate, verify, notes…) | §2.7, X156–X191, C44–C52 | `test ! -e v5/evolution` and 404 |
| Version Story (the v2.7.0 and v2.6.0 tabs) and the Product Story switcher | §2.1, X009–X011 | [S] 02. `#story/v2.7.0` lands on the one Story. |
| Story proposal review, lightbox Compare, Progress chapter, capture simulation, Concept / idea entry on Story | §2.1, C01–C02 | [S] 02, 03. [G] `grep -rnE "Review proposal\|Propose update\|Keep published\|Progress\|Save idea" v5/story/` has no hits. |
| **(round 2)** The six Story section headings, the SECTIONS side panel, the SOURCE panel, one visual per section | v5 round 1, R2 | ST-1 |
| **(round 2)** Parts C1–C3, Part citation seeds, Part-based For you and Search text | v5 round 1, R1 | PC-7 |
| Presentation Studio, Branding drawer, Refresh drawer, slide More menu (Lock, Duplicate, Remove), outline | §2.8, X192–X213, C53–C54 | Q7 grep. `#presentation/stakeholder` opens no Studio. |
| Workshop Brief side tab, Generation result card, Impact card, a History tab inside Workshop, Restore. The Workshop header History button that opens the shared drawer is allowed (round 2, R5). | §2.2, X093–X095, C07–C08 | Q25, OA2 |
| Brief Publish dialog, Published dialog, Compare view, published and earlier-draft tabs, Add section, the Reviewers / Prototype side-panel tabs | §2.3, X101–X107, C09–C15 | Q1, Q13 greps. [G] `grep -rnE "Next unresolved\|Mark reviewed\|Simulate review\|Earlier draft\|Working draft" v5/` has no hits. |
| Plan gate "published = 0", Execution proposal panel, U12 revision and conflict flow (Propose revision, Change proposed, Confirm conflict) | §2.4, C16–C27 | Q11 grep. [G] `grep -rnE "Propose revision\|Confirm conflict\|Reopen requested\|Request reopen" v5/` has no hits. |
| For you tabs Mentions, Following, Done; the Planning pipeline history dialog; the "Prototype build r6" label | §2.0 | [S] 31. [G] `grep -rnE "Mentions\|Following\|Planning pipeline ▾\|build r6" v5/shell.js` has no hits in visible copy. |

### 3b. Links, routes and shortcuts

Each must land on one of the four live pages, or stay where it is, with no console error and no request to `tasks/`, `features/` or `evolution/`.

| # | Try | Expected |
|---|---|---|
| OLD-1 | `#tasks/OR-4`, `#features/for-you`, `#evolution/main` | Falls back to a live page |
| OLD-2 | `#presentation`, `#presentation/stakeholder`, `#presentation/present` | No Studio and no slide workspace. Brief is allowed. |
| OLD-3 | `#story/v2.7.0`, `#story/v2.6.0` | The single Story |
| OLD-4 | `#brief/compare`, `#brief/v1`, `#brief/draft/1` | The current Brief, with no version view |
| OLD-5 | Alt+5, Alt+6, Alt+7, Alt+8 | Nothing happens |
| OLD-6 | Search for "OR-4", "PR #313", "Evolution", "Task map", "Feature map", "Version Story", "Publish", "v2.7.0", "C3" (round 2) | No results ([S] 44) |
| OLD-7 | Agents → each assignment row | Each lands on a live destination |
| OLD-8 (round 2) | Every `#story/<key>` and `#plan/<key>` hash that v5 emits. Find them with `grep -rnoE "#(story\|plan)/[A-Za-z0-9_-]+" v5/`. Also try `#plan/C1`, `#plan/C3` and an old Story section key if one appears. | The single Story top, or the Plan. No Part and no Story section opens. |

[G] for emitters: `grep -rnE "#(tasks|features|evolution)\b|#story/v2\.|#brief/(compare|v[0-9]|draft)|go\('(tasks|features|evolution)'" v5/` has no hits. A redirect guard is the only allowed exception.

### 3c. Data, terms and controls

[G] `grep -rnE "\bOR-[0-9]|PR #?3[0-9]{2}|#30[69]|v2\.7\.[01]|v2\.6\.0|rc\.1|[Hh]otfix|[Rr]elease|labelReviewed|baseline|committed|briefReviews|BRIEF_SEED|SEEDED_PROPOSALS|waitingOnTheo|taskStatus|PR_NOTES|ITEM_LABEL" v5/` has no hits. "Release" may appear only in a sentence that is not about delivery; quote any such hit.

Removed controls must not appear in any [T] dump: Propose tasks, Commit … tasks, Confirm link, Suggested link, Delegate to agent, Take task, Classify, Approve … as baseline, Verified, Record response, Accept with rationale, Publish, I acknowledge, Mark reviewed, Simulate …, Prototype: act as Theo, Request confirmation from Theo, Remind Theo, Keep published, Accept for this section, Lock, Branding, Refresh selected, Include, Review (as a source choice), Exclude. **(round 2)** Also: Agree on C1/C2/C3, any per-dimension Agree on a dimension that is not Changed, a saved pill, "Generated", Added / Removed labels, "Visual preview", "Unit undecided", "Preview not yet attached", any agent status label.

### 3d. For-you kinds that must be gone

Mentions; Following; Done; agent requests (Story proposals); "Plan review" label review; Tasks group; Lena's "Re-run or hold v2.7.1-rc.1"; Commit pending; release rows; "U12 · waiting on Theo"; the old Brief "review" rows (K1 replaces them); **(round 2)** any row that names a Part. Check [T] 31–37 for each of these. "Plan agreement waiting on you" is the allowed K3 wording.

### 3e. Status words

Everything outside the 13 pairs (§5).

---

## 4. Q24 targets

### Counting rules

These follow [map §3](navigation-map.md#3-journeys-as-click-paths) and the tasks file.

1. **A click** is one pointer or key activation: a click, Enter, Esc, Alt+N or a shortcut. Typing, scrolling and hovering count zero.
2. **Changing viewer counts every activation**: the avatar is one click and the person is another.
3. **A prototype-only trigger** that stands in for an outside event, such as "Theo revises a shared source", counts as one click, and only where the path includes it.
4. **No simulated signer.** If a target can only be reached with "act as Theo" or "Simulate …", it fails.
5. **No skipped steps.** Every dialog, checkbox, required selection and "Mark Checked" on the path counts.
6. **No typed URLs.** Navigation within the path is by control only.
7. **The start state is fixed per target.** The parent logs the setup, which is not counted.
8. **Count only the shortest successful path.** Failed attempts on a disabled control are not counted.
9. **Checks** are the steps on the path that record a confirmation, acceptance, answer or agreement. **Places** are as defined in map §2.

### The four targets

| ID | Journey | Parallel | Target | Start state | Counted path | Pass when |
|---|---|---|---|---|---|---|
| **T1** ★ | Brief → agreed Plan (round 2) | 11 clicks, 4 checks, 6 places | **≤ 6 clicks** | Planning preset, on the Brief as You. Every cited section (§1–§9) is Confirmed. U12 is the only blocker and hangs off Context. Neither role has agreed (OA9). | **1** Plan → **2** "Each action once" on U12, directly on the Context node → **3** Agree as Product → **4** avatar → **5** Theo → **6** Agree as Engineering | ≤ 6 clicks. The Plan and all seven dimensions show **Agreed**, with You and Theo named and the Brief version recorded on every dimension. U12 hangs off Approach. No simulated signer was used. Also report the zero-blocker variant (target ≤ 5) and the run from a newly generated Brief (report only). |
| **T2** ★ | A change → re-confirm | 19 clicks, 8 checks, 7 places | **≤ 5 clicks**, and only the changed section's owner acts | Workshop as You (Product). §4 is Confirmed and so are the other owned sections. | **1** Theo revises a shared source (prototype-only trigger, which arrives Checked by Theo, OA11) → **2** Brief → **3** Update Brief → **4** Accept the visible §4 proposal (labelled Meaning) → **5** Confirm §4 | ≤ 5 clicks, all by You, with no viewer switch. Afterwards §4 is Confirmed and every other section keeps its status. The Brief version rose by one. The Story is Out of date rather than updated by itself. No K1 row appears for anyone outside Product. Plan clicks are not counted here (OA15). Report checks (expected 2) and places. |
| **T2b** | Re-agree after T2 (report only, round 2) | J6b: 10 clicks, 4 checks | none set | End of T2, run in the Agreed preset | Count until the Plan is Agreed again, using the per-dimension Agree on Context for each role | Report the clicks. Only Context was re-agreed. The other six dimensions kept their actors and versions throughout (Q21, PC-6). This row is not a gate. |
| **T3** ★ | Status words | ~104 families | **13 pairs** (11 strings) | All captured states | 0 clicks. Inventory per §5 | §5 passes: no extra words, and every pair is seen at least once. |
| **T4** ★ | A newcomer understands the project (round 2) | 0–4 clicks | **≤ 4 clicks** (expected 0) | A new tab with no state. Open `/v5/`. | 0 clicks to land on Story, then scroll through all six beats | All six beats and their pictures are seen in ≤ 4 clicks. If a fresh load lands on an empty Story, count the clicks to a populated Story, prototype-only scenario clicks included. PR-1 must also pass. |

### Baseline comparison

The evaluator fills in the v5 column.

| Measure | Parallel (map §5) | v5 |
|---|---|---|
| Places | 100 | |
| Cross-links | 213 | |
| Status word families | 104 | |
| Checks or approvals | 54 | |
| J1 Newcomer | 0–4 clicks | T4 |
| J2 Idea → first Brief | 7 clicks, 6 places, 1 check | report |
| J3 Brief → agreed Plan | 11 clicks, 6 places, 4 checks | T1 |
| J5 Everything that needs me | 4 clicks | report (expected 1) |
| J6a Material change → re-confirm | 19 clicks, 7 places, 8 checks | T2 |
| J6b Re-confirm an agreed decision | 10 clicks, 3 places, 4 checks | T2b |
| J7, J8, J9 | 13, 9, 8 clicks | must not exist (J9 is replaced by Present: report its clicks) |

---

## 5. The 13 status words

| Object | Allowed words | Where it must be visible |
|---|---|---|
| Brief section | **Draft · Confirmed · Changed** | Each owned section in the Brief, and in For you K1 |
| Unclear item | **Blocks · Assumed · Answered** | The item in the Brief, in §10, on the Plan where it hangs, and in Uncertainty's list (round 2) |
| Plan and its seven dimensions (round 2) | **Draft · Agreed · Changed** | The Plan header and each dimension node |
| Story | **Up to date · Out of date** | The Story's top status bar, next to the basis line |
| Source | **Checked · Not checked** | Workshop cards, Inspect and §11 |

This gives 13 pairs and 11 distinct strings, because Draft and Changed each belong to two objects (OA10).

**What counts as a status word.** A status word is a short label that names an object's state: a pill, badge, chip, tag, a suffix on a heading, or a `title` or `aria-label` that describes state. Three things are not status words:
- **Action labels** such as Confirm, Agree as Product, Update Brief, Update Story, Accept, Reject, Present or Connect agent.
- **Section titles and dimension names** such as "Open questions" or "Uncertainty".
- **Records** that name a person and what they did, for example "Theo agreed for Engineering · Brief v4" or "Checked by Theo".

**Copy that must be shown and is not a status word.** "still being shaped"; "Based on Brief vN · the Brief has changed since"; "New material · Update Brief"; "Generate Brief from N Checked sources"; the change-kind labels "Wording" and "Meaning"; the "Wording only" checkbox; prototype-only markers; the preset names Empty board, Planning and Agreed, inside the picker only; role names; version numbers; open-question counts on slides ("N open" is a count of Blocks items, so it is allowed). **(round 2)** Also: "N questions still open" in the Story; the In and Out list headings on Scope in / Scope out; the "Agent suggestion" tag (R4); the K3 wording "Plan agreement waiting on you" and "N changed dimensions to re-agree".

**Workshop-internal states (round 2, OA12).** Open, Resolved, Personal and Shared are allowed as states inside Workshop (08, 09, 10) and inside a Workshop snapshot in the drawer (41) only. They do not count toward the 13 and do not fail step 1 there. Anywhere else they fail.

**The check**

1. **Subset (gate).** Every `kind: label` and `kind: attr` entry in every [I] file that names a state is one of the 11 strings, or a Workshop-internal state where OA12 allows it. Any other state label fails, and must be listed with its screenshot.
2. **Binding (gate).** Each word appears only on its own object. "Confirmed" on a dimension, "Agreed" on a section or "Checked" on a section fails.
3. **Coverage (gate).** All 13 pairs are seen in at least one screenshot. A pair that never appears fails coverage.
4. **Net.** Run this regex over every [T] dump. Triage each hit: a hit inside an action label, a section title, a record sentence, the required copy above or an OA12-allowed Workshop state is allowed. Any other hit fails.

   ```
   \b(Working|Complete|Needs attention|Interrupted|Request kept|Agent offline|Agent connected|Partial|Open|Waiting|Decided|Undecided|Not decided|Change proposed|Reopen requested|Needs you|Proposed|Pending|Reviewed|Needs review|Review pending|Review reopened|Required|Optional|Published|Working draft|Earlier draft|No Brief yet|Generating|Brief generated|Saved|Resolved|Accepted|Affected|Unchanged|Added|Removed|Blocked|Ready|In progress|In review|Deployed|Live|Planned|Missing|Verified|Unverified|Captured|Capture pending|Locked|Edited|Hidden|Snapshot up to date|Concept|Unreviewed|Interactive|Non-blocking|Contradiction|Finding for review|Recommended by agent|Personal|Shared)\b
   ```

   **(round 2)** Run a second regex too, for the words R3 names: `\b(Generated|Visual preview|Unit undecided|Preview not yet attached|Disconnected|Offline)\b`. Triage it the same way.

5. **Source.** Run both regexes with `grep -rnoE` over `v5/**/*.js`. Look only at hits inside string literals or templates. Use it to find labels that the captured states did not show, such as job states, toasts or error banners. Any such label fails, just as in step 1.

Task 24 names these as known traps: Working, Complete, Agent offline, Capture pending, Reviewed, Published, Partial, Open, Waiting on Theo, Locked. Also check job progress, connection banners, toasts, History diff markers (highlighting is fine; words like Added or Removed are not), presenter chrome and empty states. An empty state written as a full sentence is copy. A standalone label such as "No Brief yet" is a status word.

---

## 6. Principles at risk

These are places where v5 can pass every row above and still fail [planning-principles.md](planning-principles.md).

| ID | Principle | How it could pass on paper and still fail | Check | Pass |
|---|---|---|---|---|
| **PR-1** ★ | "A plan should be as easy to understand as it is to create." Complexity is revealed progressively (1.7). (round 2) | The narrative meets every ST rule but is vague: the headline names no change, the before/after pictures show no visible difference, or most beats say "still being shaped", so a newcomer learns nothing in a minute. | Use only [S] 01–02 and [N] 02 from the default landing. Answer: (a) what changes, (b) for whom, as a named person, (c) what that person sees today and after, (d) why now, (e) what is not being done, (f) when, with a date or period. | All six answers are specific to Planning pipeline and come from the Story alone. The difference between the before and after pictures can be named in one sentence. At most 2 of the 6 beats say "still being shaped" in the default scenario. No picture is a placeholder. |
| **PR-2** | Living overview with honest history (5.4, 5.5) | Out of date shows only in For you, so a reader trusts a stale Story. | [S] 04 | Out of date and the basis line are visible on the Story with 0 clicks, to every viewer. |
| **PR-3** ★ | Human accountability, agent assistance (round 2: R4) | Q24 is met because an agent or a default did a human step: a proposal applied itself, an option was preselected, or the second signature was simulated. | Click logs for T1 and T2, plus [S] 18 and 26 | Every check step in the logs is a human click by the right role. No proposal is applied before Accept. No U12 option is preselected or styled as chosen (R4). An agent recommendation, if any, carries "Agent suggestion". |
| **PR-4** | Evidence before assumption (round 2) | Assumed looks the same as Answered, or loses its owner in Uncertainty. | [S] 20, 25 | Assumed and Answered look different, and the owner's name is shown wherever an assumption appears, including the Uncertainty dimension. |
| **PR-5** ★ | One object has one identity (7.3) (round 2) | Each view shows U12 but keeps its own copy, so an answer in one place leaves another stale. | After answering U12, in the same session with no reload, check §10, the Context node, the Uncertainty list, the Approach decision, Workshop Inspect, Search and the slide count. | All seven reflect the answer: U12 is gone from §10, Context and Uncertainty, is on Approach as Answered, and the count dropped. |
| **PR-6** | Materiality over activity (5.2) (round 2) | A wording-only fix generates work: K1 rows, Changed dimensions, K3 rows, or an Out of date Story. | [P] A wording-only edit on a confirmed section in the Agreed preset, then For you for all five people, then the Story | No new K1, K2, K3 or K4 row, no Changed dimension, and the Story stays Up to date (OA13). |
| **PR-7** | Preserve history without rewriting it (5.4) | History opens but renders current values, or the current agreement's names. | [S] 39 | The old snapshot shows the old text, old citations, old actors and the old version. |
| **PR-8** | Changing a presentation must not silently change the plan (5.7) | Slide mode keeps an edit path, or raising a question writes anything besides one visible item. | [P] Try typing on a slide. Raise one question. | No slide text can be edited. Only one item is created, credited to the person who raised it and shown as Blocks. |
| **PR-9** ★ | Distinguish known, assumed, proposed and agreed | The vocabulary passes by hiding state: the words are allowed but rarely shown. | [S] 02, 08, 12, 25 | Each of the five objects shows its status in its home view without a click (the table in §5), including on all seven dimension nodes. |
| **PR-10** | Readiness through collective agreement; each person validates their own area (2.5, 2.6, 8.4) (round 2) | Agree is a button with no record, or it is possible before the cited sections are confirmed. | [S] 27, 28, 48 | The record shows who, which role and which Brief version. Agree is unavailable until every cited section is Confirmed and nothing blocks (OA9). |
| **PR-11** | Revalidate affected agreements only (8.7) (round 2) | Q21 works for §4 but a change elsewhere reopens every dimension, or none. | T2b and the Q21 path | The set of reopened dimensions equals the citing dimension every time: §4 → {Context}, §7 → {Outcome + Success criteria}, §6 → {Scope in / Scope out}, wording only → {}. |
| **PR-12** | Information supports decisions, not activity (4.5) | A For you row is informational or a dead end. | [P] Open every row in [S] 31–37. | Every row lands on a control that the viewer can use right there. |
| **PR-13** | Sufficiency over completeness (3.5, 6.6) | Assumed items still block, so the team has to answer everything. | [P] Assume the last blocker. | Agree becomes available while Assumed items exist. |
| **PR-14** | Intent before action; the purpose is shared understanding | The flow skips Gather: a Brief can be made without Workshop sources, or the Story says nothing until someone presses Update. | OA7 path and [S] 03 | The first Brief needs Checked sources, and the first Story appears without a manual update. |
| **PR-15** | Evidence before claims: observed is told apart from proposed (round 2) | The after picture looks like a shipped screen, so a reader believes the change already exists. | [S] 02. [N] 02 | The scene-today picture is the observed Workshop screenshot. The after picture is marked, by caption or label, as how it will look. |

---

## 7. Screenshots the parent captures

The viewport is 1440×900 unless stated. A name ending in `-full` is a full-page capture. Each screenshot comes with `.txt` and `.inventory.json` files of the same name (§1). Screenshots 02 and 06 also come with the narrative dump (§1 item 8).

| # | File | State | Rows |
|---|---|---|---|
| 01 | `01-story-landing.png` | (round 2) Fresh `/v5/`, default scenario, nothing clicked: the status bar, the headline and the start of the scene today | Q5, Q16, Q17, ST-1, T4, PR-1 |
| 02 | `02-story-full.png` | (round 2) The same, full page: all six beats and their pictures. Plus `02-story-narrative.txt`. | Q5, Q15, ST-1 to ST-10, T4, PR-1, PR-9, PR-15 |
| 03 | `03-story-empty.png` | Empty board preset, Story | OA7, PR-14 |
| 04 | `04-story-out-of-date-theo.png` | (round 2) Agreed preset, meaning change accepted on §4, Story as Theo: Out of date, basis line, no working Update Story | Q6, OA14, PR-2 |
| 05 | `05-story-out-of-date-ines.png` | (round 2) The same state as Ines, with Update Story visible | Q6, Q19, OA14 |
| 06 | `06-story-updated.png` | (round 2) After Ines presses Update Story while §4 is Changed: Up to date, the new basis, "still being shaped" on the two scene beats. Plus `06-story-narrative.txt`. | Q6, Q15, OA7, OA14, ST-3, ST-4, ST-5, ST-10 |
| 07 | `07-nav-mobile.png` | 390×844, menu open | Q16 |
| 08 | `08-workshop-canvas.png` | Planning preset, Workshop with the Generate button and the prototype-only revise trigger | Q25, Q26, OA1, OA2, OA12 |
| 09 | `09-workshop-inspect-source.png` | Inspect on a source, showing the Checked control | Q26, OA1 |
| 10 | `10-workshop-after-revision.png` | After "Theo revises a shared source": the source is Checked, with Theo named | OA1, OA11, Q12, T2 |
| 11 | `11-brief-first-draft.png` | Empty board → Generate → Brief v1 | Q1, Q25, OA1 |
| 12 | `12-brief-top.png` | Planning preset, Brief top: table of contents, version, Present, "Section details" open | Q1, Q2, R6, PR-9 |
| 13 | `13-brief-full.png` | The same, full page | Q1, Q2, Q17, Q26, OA3 |
| 14 | `14-brief-as-lena.png` | As Lena, §7 and §1 visible | Q2 |
| 15 | `15-brief-as-theo.png` | As Theo, §5 and §4 visible | Q2, OA6 |
| 16 | `16-brief-manual-edit.png` | Owner editing a section, "Wording only" visible | Q3, OA6 |
| 17 | `17-brief-new-material.png` | "New material · Update Brief" showing | Q12 |
| 18 | `18-brief-update-proposal.png` | The §4 proposal beside its text, with source and label | Q12, OA6, PR-3 |
| 19 | `19-brief-s4-changed.png` | After Accept: §4 Changed, Confirm inline, the new version | Q3, Q12, Q13 |
| 20 | `20-brief-s9-s10.png` | §9 with an assumption and its owner, and the §10 list | Q4, Q10, OA5, PR-4 |
| 21 | `21-present-slide.png` | Present: slide 1 with its count | Q7, Q14, OA5, R7 |
| 22 | `22-present-presenter.png` | Presenter view | Q7 |
| 23 | `23-present-question.png` | As Lena, after raising a question | Q14, PR-8 |
| 24 | `24-present-export.png` | The Export .pptx toast | Q7, OA8 |
| 25 | `25-plan-before.png` | (round 2) Planning preset Plan: the Epic with seven Draft dimensions, their sentences and § citations; Scope In/Out; Commitment date and responsible people; Uncertainty's list; D07–D09 on Approach; U12 Blocks on Context; Agree unavailable | Q8, Q10, Q11, Q20, OA4, PC-1 to PC-5, PR-9 |
| 26 | `26-plan-u12-options.png` | (round 2) Arriving on the Plan: U12's three answer actions on the Context node, without Details, in one button style | Q27, T1, R4, PR-3 |
| 27 | `27-plan-one-signature.png` | (round 2) After You agrees: the Plan is still Draft and the record names You · Product · Brief vN | Q9, OA9, PC-5, PR-10 |
| 28 | `28-plan-agreed.png` | (round 2) After Theo agrees: the Plan and all seven dimensions are Agreed, with names and the version on each | Q9, Q11, Q20, PC-5, T1 |
| 29 | `29-plan-decision.png` | (round 2) U12 answered: a decision on Approach beside D07–D09, with its rejected options | Q27, OA5, PC-3 |
| 30 | `30-plan-after-change.png` | (round 2) Agreed preset after the meaning change to §4: Context Changed with per-dimension Agree, the other six Agreed with their actors and versions | Q21, OA10, PC-6 |
| 31 | `31-foryou-you.png` | The preset with §4 Changed after agreement (OA10), For you as You | Q19, OA3, R7 |
| 32 | `32-foryou-ines.png` | The same, as Ines | Q19, OA3 |
| 33 | `33-foryou-theo.png` | The same, as Theo | Q19 |
| 34 | `34-foryou-kai.png` | The same, as Kai | Q19 |
| 35 | `35-foryou-lena.png` | The same, as Lena | Q19 |
| 36 | `36-foryou-theo-dimension-agreeable.png` | (round 2) After You confirms §4, as Theo: the K3 row for re-agreeing Context | Q19, PC-6, PR-12 |
| 37 | `37-foryou-you-planning.png` | Planning preset, U12 Blocks, as You | Q19 |
| 38 | `38-history-brief.png` | History from the Brief, oldest snapshot open | Q13, Q23 |
| 39 | `39-history-plan.png` | History from the Plan: the previous agreement, with its dimensions | Q21, Q23, PR-7 |
| 40 | `40-history-story.png` | History from the Story | Q23, OA7 |
| 41 | `41-history-workshop.png` | (round 2) The drawer opened from the Workshop header's History button, on the Workshop tab, with a snapshot open | Q23, OA2, OA12, R5 |
| 42 | `42-agents.png` | Agents dialog with an assignment, agent disconnected | Q22, OA16, OLD-7 |
| 43 | `43-search-u12.png` | Search for "U12" | Q4, R7 |
| 44 | `44-search-removed.png` | Search for "OR-4" | OLD-6 |
| 45 | `45-scenario-picker.png` | The scenario picker open | Q28, OA10 |
| 46 | `46-view-as.png` | The View as menu open | Q17, Q28 |
| 47 | `47-story-after-wording.png` | (round 2) Agreed preset after a wording-only edit to §2: the Story is still Up to date | Q6, OA13, PR-6 |
| 48 | `48-plan-agree-gated.png` | (round 2) Planning preset with U12 assumed and §7 left Draft: Agree is unavailable to both roles | Q9, OA9, PC-5, PR-10 |
| 49 | `49-plan-reagree-context.png` | (round 2) After §4 is confirmed, as Theo: only Context offers Agree | Q21, PC-6, T2b |
| 50 | `50-brief-1280.png` | (round 2) 1280×800, Brief with "Section details" open | R6 |
| 51 | `51-plan-uncited-item.png` | (round 2) After raising a question on §11: the item on the Epic | OA4, PC-4 |

---

## 8. Spec tensions to report, not resolve

The evaluator scores against the written text and reports these to the owner. Do not choose a side.

**TEN-1 to TEN-6 are resolved by OA11–OA16 (round 2).** They are kept here so their history can be traced, and they are scored by the OA rows.

| ID | Tension | How to score |
|---|---|---|
| **TEN-1** | Resolved by **OA11** (round 2). A revised source went back to Not checked, but T2's 5-click path had no "Mark Checked" click. | OA11 and T2. |
| **TEN-2** | Resolved by **OA12** (round 2). Workshop's Open / Resolved and Personal / Shared stay inside Workshop only. | OA12 and §5. |
| **TEN-3** | Resolved by **OA13** (round 2). A wording-only change no longer marks the Story Out of date. | OA13, Q6 (a) and PR-6. |
| **TEN-4** | Resolved by **OA14** (round 2). You and Ines both update the Story. | OA14 and Q6. |
| **TEN-5** | Resolved by **OA15** (round 2). T2 counts the Brief only. Plan re-agreement is T2b. | OA15, T2 and T2b. |
| **TEN-6** | Resolved by **OA16** (round 2). No agent status label; Connect agent is the only sign. | OA16 and Q22. |
| **TEN-7** (round 2) | Uncertainty cites §10, but OA6 says changes to §10 never reset anything. OA9 says a new blocker after agreement makes "its dimension" Changed, without saying whether that is the dimension the item hangs off, Uncertainty, or both. | Pass OA9 if at least the dimension the item hangs off turns Changed and the Plan cannot be Agreed while it blocks. Report what happens to Uncertainty, and whether a plain §10 edit changes Uncertainty. Q21 (e) fails only if a dimension other than Uncertainty reopens. |
| **TEN-8** (round 2) | Q27 in the scope still says "the decision on its Part". R1 hangs decisions off Approach. | Score R1: decisions on Approach. Report that the scope text is stale. |
| **TEN-9** (round 2) | Approach cites "§5 plus answered decisions". After agreement, an answer to a new blocker adds a decision to Approach. It is not said whether that makes Approach Changed. | Report what v5 does. Do not fail either way. |
| **TEN-10** (round 2) | Commitment shows "who is responsible", but no Brief section owns that fact. | Pass PC-2 if real demo people are named. Report where the names come from and whether a Brief change can alter them. |
| **TEN-11** (round 2) | The Story must not be about Agent Board's own process, yet the demo project (Planning pipeline, U12) is about Agent Board's own For-you badge, and R2 asks for the "Epic board · For you 3" screenshot. | Score ST-4 and ST-8 as written there: the badge, the Epic board and For you are the project's subject. Workshop, Brief, Plan, roles, statuses and the planning steps are the tool's process. |
| **TEN-12** (round 2) | After a wording-only change the Brief version rises (OA13), so a basis line of "Based on Brief vN" is out of step with the Brief while the Story is still Up to date. | Report what the basis line says. Fail Q6 only if the Story shows Out of date. |
| **TEN-13** (round 2) | Q23 says History is reachable from three places. R5 adds a fourth, the Workshop header. | Score R5: four places, one drawer. |

## 9. Verdict template

```
v5 verdict: PASS / FAIL
Gate rows failed: …
Other rows failed: N of M — …
No evidence: …
Targets: T1 n clicks · T2 n clicks · T3 n extra words · T4 n clicks · T2b n clicks (report)
Story (round 2): n words · n duplicate sentences · n tool-vocabulary hits · beats n/6
Plan (round 2): dimensions n/7 · wrong citations n · reopened sets per change: §4 {…} §7 {…} §6 {…} wording {…}
Places / cross-links / status words / checks: … vs 100 / 213 / 104 / 54
Spec tensions observed: TEN-…
```
