# v5 evaluation, round 2

**Evaluated:** `apps/web/prototype/v5/` (served at `/v5/`), round 2 build
**Rubric:** [v5-rubric.md](v5-rubric.md) (round 2)
**Spec:** [v5-scope.md](v5-scope.md), [v5-tasks.md](v5-tasks.md) (owner answers 1–16, Round 2 R1–R7)
**Build log:** [v5-build-log.md](v5-build-log.md) (Round 2)
**Evidence:** [v5-check/evidence/](v5-check/evidence/): 57 screenshots, each with a text dump and an inventory; `02-` and `06-story-narrative.txt`; INDEX.md, which holds the click logs, old routes and the parallel check. Also greps over the v5 source and code reading. No browser was run for this evaluation.
**Round 1:** [v5-evaluation.md](v5-evaluation.md) is kept as it was. The table "Round-1 failures: fixed?" below answers each one.
**Date:** 2026-12-20

```
v5 verdict: FAIL
Gate rows failed: Q18 (status words: "Agreed" on decisions D07–D09; "Connected" / "Disconnected" / "Request kept" toasts), OA16 ("Disconnected" toast), Q23 (the Plan snapshot in History holds the new §4 text), Q24 (via T3), PC-2 → Q8 (Scope In/Out lists split "read and unread state" into "read" + "unread state"), ST-4 → Q5 ("the agreed unit" in [N] 06)
Other rows failed: 3 of 35 — Q15 (only the after beat is marked; the today beat is not), PR-7 (Plan snapshot shows new text and is labelled "Brief v2"), 3e (status words)
No evidence: Q10 (Assumed path), Q22 (Task 23), PC-4 and OA4 (the §11 part: v5 has no way to raise an item on §11), PR-4, PR-5, PR-8, PR-12, PR-13, OLD-6 (8 of 9 searches), §5 coverage of Unclear item · Assumed
Targets: T1 6 clicks · T2 5 clicks · T3 3 extra words (+1 binding misuse) · T4 0 clicks · T2b 5 clicks (report)
Story (round 2): 215 words in [N] 02 (204 in 06; 272 / 261 if the before/after mock's labels count) · 0 duplicate sentences · 0 hard + 1 failing soft tool-vocabulary hits ("the agreed unit", 06 only) · beats 6/6
Plan (round 2): dimensions 7/7 · wrong citations 0 · reopened sets per change: §4 {Context} §7 {Outcome + Success criteria} [code] §6 {Scope in / Scope out} [code] wording {} ([S] 47 + [code])
Places / cross-links / status words / checks: ~17 / not counted / 14 state strings (11 allowed + 3 extra) plus 4 Workshop-internal / 7 kinds of check vs 100 / 213 / 104 / 54
Spec tensions observed: TEN-7 (a new blocker reopens the dimension it hangs off; Uncertainty is not reopened), TEN-8 (scope text is stale, R1 scored), TEN-9 (Approach is not reopened by a new decision, by code), TEN-10 (responsible people come from a seeded Plan field, not the Brief), TEN-11 (scored as written), TEN-12 (basis line stays "Brief v1" while the Brief is v2), TEN-13 (four places scored); new: TEN-14, TEN-15, TEN-16
```

## Verdict

**FAIL.** Six gate rows fail. Two more fail only because a gate row they depend on fails.

The clear failures are four:
1. **Q18 / T3 / Q24 (status words).**
   - The decision nodes D07, D08 and D09 carry an "Agreed" chip (`plan/index.js:140`; [S] 25, 26, 28, 49). "Agreed" belongs to the Plan and its dimensions, so this fails the binding step.
   - Three toast labels outside the 13 pairs remain in the source: "Connected" (`shell.js:122, 323`), "Disconnected" (`shell.js:323`) and "Request kept · connect agent to send" (`workshop/index.js:744`).
2. **OA16.** The `Disconnected` grep hit is a user-facing toast.
3. **Q23.**
   - The Plan snapshot that History saves when §4 changes holds the *new* §4 text and is labelled "Plan (Brief v2)". Its dimensions, though, say "Agreed · Brief v1" ([S] 39).
   - The cause is in `applyBriefSectionChange` (`sample.js:384–399`). It raises `brief.version` and writes `sec.text` first, and only then calls `snapshotPlan`.
   - So the "previous Plan" shows a value that never existed in that agreement. That hits Q23's fail clause "live values inside an old snapshot".

Two are judgement calls. Both are stated so the owner can overrule them:
4. **PC-2 (and so Q8).** The Scope in / Scope out lists are made by splitting §6 on every " and ".
   - The Out list therefore shows "read" and "unread state (D08)" as two items, which says *reading* is out of scope. The In list splits "the full list and preview" the same way ([T] 25).
   - The lists do not match §6.
5. **ST-4 (and so Q5).** After Update Story while §4 is Changed, the after beat becomes the plain §4 text: "…shows the full total in **the agreed unit**…" and "Each row opens its object directly" ([N] 06).
   - "The agreed unit" refers to the team's planning decision (U12), not to the project.
   - [N] 02 is clean.

The rest of round 2 works:
- The Story is a real six-beat narrative about Theo, with no sections. It has a real "For you 3" screenshot and a same-screen before/after.
- The Plan Contract map has all seven dimensions with correct citations, Draft/Agreed/Changed, decisions and U12 on the right nodes.
- All of round 1's eleven extra labels are gone.
- Workshop snapshots are in the shared drawer.
- The U12 options look undecided, and the recommended one carries the "Agent suggestion" tag.
- The click targets hold: T1 6, T2 5, T4 0.

Every gate fail is a small, local fix: one chip, three toasts, one call moved, one regex, and the plain-text fallback for an edited §4.

### Round-1 failures: fixed?

| Round-1 failure | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| Q18 ★ status words: 11 extra labels | F | **Still fails, for different reasons.** All 11 round-1 labels are gone: the saved pill, Generated, Added/Removed, Visual preview, Unit undecided, Preview not yet attached, the "No Brief yet" reason, the agent-readiness lines, Interactive, Proposed · Finding, Capture pending. New fails: "Agreed" on decisions; the Connected / Disconnected / Request kept toasts. | [I] all; greps below |
| Q24 ★ via T3 (11 extra) | F | **Still fails.** T3 is 3 extra words plus 1 binding misuse. | §5 |
| Q2 ★ §10/§11 show "Generated" | F | **Fixed.** §10 and §11 show a title only, with no owner and no status. | [T] 13, 20; grep `Generated` (only a Workshop log record) |
| Q23 ★ no Workshop snapshots | F | **Workshop part fixed**: the drawer has a Workshop tab with 2 seeded snapshots, Workshop's header has a History button, and the snapshots are read-only ([S] 38, 41). **Q23 fails again on a new cause:** the Plan snapshot shows the new §4 text (see Verdict). | [S] 38, 39, 41 |
| PR-3 ★ U12 recommended option styled as default | F | **Fixed.** The three options share one style, and "Agent suggestion" sits on the map and in Details. | [S] 26; [T] 48a |
| OA2 Workshop snapshots not in drawer | F | **Fixed.** | [S] 41 |
| 3e status words | F | **Still fails** (same as Q18). | §5 |
| §5 coverage: Assumed never seen | NE / F | **Still not seen.** 48 clicked the §9 citation chip, not "Record as Assumed". The control exists ([T] 48a). | Recapture RC-1 |
| Q16 NE (mobile, Alt keys) | NE | **Pass.** [S] 07 shows the open drawer at 390 px with exactly four entries. Alt+N is decided from code (`shell.js:351`). | [S] 07 |
| Q4 NE | NE | **Pass** (U12 identity) [code]. Search now returns one U12 hit; the Workshop note shows U12's live status. | [S] 09, 43 |
| Q22, OA4, PR-4, PR-5, PR-6, PR-8, PR-12, OLD-6 NE | NE | PR-6 now **Pass** ([S] 47 + [code]). Q22, PR-4, PR-5, PR-8, PR-12 and OLD-6 are still NE. OA4's §11 part is NE because v5 has no §11 raise control. | — |
| Top fix 4: Story is about the tool | design gap | **Fixed** for the default Story ([N] 02). It regresses after an edited §4 ([N] 06) and, by code, after an edited §2. | [N] 02, 06 |
| Top fix 5: Brief side panel overlap at 1440 | design gap | **Fixed.** No overlap at 1440 or 1280. | [S] 12, 50 |
| Also: Story source link shows Brief v2 vs basis v1 | — | **Fixed.** The Story has no source sidebar now. | [S] t2 |
| Also: Plan history label "Plan (Brief v2)" | — | **Not fixed.** Now part of PR-7 / Q23. | [S] 39 |
| Also: Update Story visible when Up to date | — | **Fixed.** | [S] 01, 47 |
| Also: U12 Workshop note titled "Open question · U12", second Search hit | — | **Fixed.** Now "Badge count note", which shows U12's live status; Search has one U12 hit. | [S] 09, 43 |
| Also: dead CSS for Change proposed / Reopen requested | — | Not rechecked; not user-facing. | — |
| TEN-6 agent-readiness lines | F | **Fixed in the dialog** ([S] 42 has no status label). The Connected / Disconnected toasts still fail OA16. | [S] 42; `shell.js:122, 323` |

### Q24 targets

| ID | Target | v5 | Result | Evidence |
|---|---|---|---|---|
| T1 ★ | ≤ 6 clicks | **6** (Plan → "Each action once" on the Context node → Agree as Product → avatar → Theo → Agree as Engineering). 3 checks, 2 places. | Pass | INDEX T1; [S] 26, 27, 28. Plan and all seven dimensions Agreed, "Agreed by You (Product) + Theo (Engineering) · Brief v1" on each; U12 on Approach ([S] 29). |
| T1 zero-blocker | ≤ 5 | **5** | Pass | INDEX T1-zero |
| T1 from new Brief | report | not logged | NE | RC-9 |
| T2 ★ | ≤ 5, only the owner acts | **5**, all by You, no viewer switch, 2 checks (Accept, Confirm) | Pass | INDEX T2; [S] 10, 17, 18, 19, t2. Brief v1→v2, 9 of 9 confirmed again; Story Out of date ([S] t2). "Changed still visible: false" is expected: T2 ends with §4 re-Confirmed, and the Planning preset's dimensions are Draft, so nothing turns Changed. "version before=undefined" is a capture glitch ([S] 12 shows v1). |
| T2b | report | **5** (Plan, Agree as Product, avatar, Theo, Agree as Engineering). Only Context re-agreed; the other six kept "Brief v1" and their actors. | Report | INDEX T2b; [S] 39 (map behind the drawer: Context "Brief v2", the others "Brief v1"). The log used the **header** Agree, not the per-dimension "Agree Context as …" the rubric names. The header button re-agrees only non-Agreed dimensions (`sample.js:287`), so the result is the same. RC-3 re-runs it with the per-dimension button. |
| T3 ★ | 13 pairs, 0 extra | **3 extra** state labels (Connected, Disconnected, Request kept; all found in source) + **1 binding misuse** ("Agreed" on decisions) + **1 pair not seen** (Item · Assumed) | **Fail** | §5 |
| T4 ★ | ≤ 4 clicks | **0**. A fresh `/v5/` lands on the populated Story, and all six beats and both pictures are reached by scrolling. | Pass (PR-1 passes) | [S] 01, 02; [N] 02 |

### Fix list for Neon, in priority order

1. **Remove "Agreed" from decision nodes** (`plan/index.js:140`, `status: 'Agreed'` on D07–D09). This fixes Q18 step 2.
   - A decision is not the Plan or a dimension.
   - Show no status chip on decisions. The node kind "Decision", its people and its rejected options are enough.
   - U12's "Answered" is correct (item status) and stays.
2. **Delete the agent and request state toasts.** This fixes OA16, Q18 step 5 and T3.
   - `shell.js:122` `toast('Connected')` and `shell.js:323` `toast(on?'Connected':'Disconnected')`: show no toast. The button flipping between Connect agent and Disconnect is the only sign (OA16).
   - `workshop/index.js:744` `'Request kept · connect agent to send'`: use a sentence that is not a state, e.g. "Connect your agent to send this request." Or show nothing, since the panel already shows the kept request.
   - Also consider rewording `workshop/index.js:406` "Drafting Brief N%" to a plain progress bar or "Drafting… N%". It is borderline job-progress chrome and was not counted.
3. **Take the Plan snapshot before the Brief changes** (`sample.js:384–399`). This fixes Q23 and PR-7.
   - Call `snapshotPlan(...)` before `brief.version++` and `sec.text = next`. Or pass the pre-change Brief, which is already cloned into the Brief snapshot a few lines above.
   - Label the snapshot with the version the dimensions were agreed against: "Snapshot of Plan (agreed on Brief v1)", not "Plan (Brief v2)".
   - Apply the same order in the new-blocker path (`sample.js:341–346`). It snapshots after `state.items.push(item)`, so the old Uncertainty list would show the new blocker.
4. **Fix the Scope In/Out split** (`plan/index.js:28–35`, `parseScope`). This fixes PC-2 and Q8.
   - Split on ", " and a final ", and " only, never on a bare " and ". The current pattern is `/,\s*(?:and\s+)?|\s+and\s+(?=[a-z])/i`.
   - Expected In: one derivation for the full list and preview · opening each item where it lives · an agreed badge counting unit · second-role verification.
   - Expected Out: notifications outside the board (such as push) · read and unread state (D08) · role-based permissions · blocking-only filtering.
5. **Rewrite the Story's fallback for edited sections** (`sample.js:411–490`, `buildStoryFromBrief`). This fixes ST-4 in 06 and prevents an ST-3 / ST-6 fail after a §2 edit.
   - When §4 is edited, the after beat becomes `plain(§4)`. That beat loses Theo and the moment, and keeps "the agreed unit" and "its object".
   - When §2 is edited, the today beat **and** the why-now beat both become the identical `plain(§2)`. That duplicates a sentence (ST-3) and drops Theo from today (ST-6). Stripping "Engineering" also leaves broken grammar ("In the walkthrough rehearsal saw 3 of 15").
   - Fix: keep the hand-written scene frame ("After this change, Theo opens the same board and …") and splice in only the changed fact. Or keep the last good beat text and rely on "still being shaped".
   - Never emit "agreed", "object", "resolved" or tool nouns. Give today and why-now different sources: today from the §2 scene, why-now from §2's "now" clause.
6. **Mark both scene beats while §2 or §4 is not Confirmed.** This fixes Q15.
   - The today beat cites only §2, so after a §4 meaning change only the after beat says "still being shaped" ([N] 06).
   - The rubric reads "both scenes from §2/§4": have both scene beats cite §2 and §4.
7. **Render "still being shaped" as its own element.**
   - It is now an inline `<span>` after the prose, so the text reads "…shows the first three. still being shaped". That is a lowercase start after a full stop.
   - Put it on its own line or chip, or before the beat text.
8. **Hide the header "Agree as …" while the Plan is Changed** ([S] 49 shows "Agree as Engineering" and "Agree Context as Engineering" together).
   - Per-dimension Agree is the re-agreement path (PC-6). The header button duplicates it with a different scope.
   - Alternatively, relabel it to say what it does ("Agree changed dimensions as Engineering").
9. **Fix the capture script before round 3** (`docs/plan/v5-check/capture.mjs`). See Recaptures.
   - 48: click "Record as Assumed" after filling in the text and owner, not the first `/Assum/` match.
   - T2b: use `/Agree Context as/`.
   - 51: §11 has no Raise question; decide with the owner whether it should, or mark the row NE.
10. **Smaller fixes** (not gates):
    - The Context node's per-dimension Agree button is partly covered by the Approach node at 59% zoom ([S] 49). Give Changed nodes room, or bring the active node to the front.
    - "No Story yet" is an `<h1>` above a full sentence ([S] 03). It is not a label in the inventory sense, but "Nothing to read yet" or folding it into the sentence would be safer.
    - Rubric owner: decide whether an HTML before/after mock's labels count toward ST-5 (TEN-16).

### Design-director read

Round 2 delivers the two contracts the owner rewrote.

The Story now does what the Story is for: in about 200 words a newcomer learns that Theo sees "For you 3" while twelve items hide behind it, and what changes. They also learn why now, what is out, and that review is 8 Jan 2027. The picture is the real screen and the "after" is the same screen changed, labelled as the change. It no longer explains Agent Board.

The Plan reads as a contract: seven named dimensions around the Epic, each quoting its Brief sections, with decisions on Approach and the one open question where it bites.

The gate fails are bookkeeping, not structure:
- a chip on the wrong object;
- three toasts;
- a snapshot taken one line too late;
- a regex that splits "read and unread";
- a fallback that pastes Brief prose into the Story.

The fallback matters most for the product's promise. The Story is right until someone edits §2 or §4, and then it decays into Brief text with tool words and a missing person. That is the exact failure v4 and round 1 were criticised for. It must hold up after Update Story, not only in the seeded state.

Fix items 1–7 and v5 is a credible PASS.

---

## Scores per row

Marks: **P** Pass · **F** Fail · **NE** No evidence. ★ = gate. **[code]** = decided by reading the source because no click path was logged; listed in Recaptures to confirm in a browser.

### Navigation and demo

| ID | Mark | Notes |
|---|---|---|
| Q16 ★ | P | The sidebar shows exactly Story · Workshop · Brief · Plan at 1440 ([S] 01) and in the 390 px drawer ([S] 07, drawer open, nothing indented, no fifth entry). The header holds For you, Agents, Search, a focus/full-screen toggle, Back, the avatar and the prototype scenario. A fresh load lands on Story. [code] `shell.js:351` maps Alt+1–4 to the four pages, and Alt+5–8 index past the array and do nothing. Presentation opens only from the Brief's Present. The Search → Brief → Back path and the compact rail were not logged (RC-11). |
| Q17 | P | Epic "Planning pipeline"; You/Ines Product, Theo/Kai Engineering, Lena QA ([S] 46). U12 has the three named options ([T] 25, 13). Assumption owners Theo/You/Kai; Commitment "Responsible: Product (You, Ines) · Engineering (Theo, Kai) · QA (Lena)". |
| Q28 | P | View as and the scenario picker each show a visible "PROTOTYPE" / "Prototype only" marker ([S] 45, 46, 49). Switching viewer re-renders in place with a toast ([S] 49). The presets are Empty board, Planning, Agreed, plus "Changed" (the OA10 state). The `build r6\|Delivery` grep has no hits. |
| Q29 ★ | P | Static copy at `/v5/`; INDEX "parallel/ untouched? (no changes)". Not covered by a row: "Ask agent" on Brief sections, slide "Overview (G)", the focus/full-screen header toggle, Workshop "Pin question". All are minor. |

### Gather: Workshop

| ID | Mark | Notes |
|---|---|---|
| Q25 ★ | P | No Brief tab, impact card, Compare, Request revision or Generate again ([S] 08; Q25 grep clean). Empty → Import → Connect agent → Generate → Brief v1 ([S] 11a, 11; J2 log). One "Open Brief" control. [code] Generate is disabled while a job runs (`workshop/index.js:406`), so a double-click makes one v1. Upload types were not logged (RC-12). |
| Q26 ★ | P | Every source card shows Checked or Not checked ([T] 08, 09). Inspect shows "Checked · by You · 17 Dec 16:35 · Mark Not checked" ([T] 11a). §11 shows a Status column with Checked / Not checked ([T] 13). Include / Review / Exclude are gone. Agent findings still awaiting Accept / Dismiss show no label; they are proposals, not sources yet. |

### Understand: Story (round 2)

| ID | Mark | Notes |
|---|---|---|
| Q5 ★ | **F** | Fails only through **ST-4 on [N] 06**. Everything else passes. The narrative reads by scrolling, with no click to reveal anything ([S] 02). The status bar shows Up to date / Out of date, "Based on Brief vN", History and Open Brief, plus Update Story when it applies ([S] 01, 04, 05). The Q5 technical grep has 0 hits on [N] 02 and 06. |
| Q6 ★ | P | (a) [S] 47: after a wording-only §2 edit ("Brief v2 saved · confirmation kept"), the Story stays "Up to date · Based on Brief v1". (b) [S] 04: Theo sees "Out of date · Based on Brief v1 · the Brief has changed since" and "Only Product can update the Story", with no button. [S] 05: Ines has Update Story. [S] 06: after Ines updates, "Up to date · Based on Brief v2". There is one Story and no switcher. Kai and Lena [code]: the same `isProduct` check. (c) You updating: [code] the same check. TEN-12: after (a) the basis line still reads "Brief v1" while the Brief is v2. |
| Q15 | **F** | [N] 06: only the after beat carries "still being shaped". The today beat cites only §2 (`sample.js` beat sources: headline s1, today s2, after s4, why-now s2, not-doing s6, when s8), so it is unmarked while §4 is Changed. The rubric expects both scene beats to be marked. The headline, why now, not doing and when are correctly unmarked. See TEN-14. |

### 2a. Story narrative rules (round 2)

| ID | Mark | Notes |
|---|---|---|
| ST-1 ★ | P | No section headings, side panel, SOURCE panel or TOC ([S] 01, 02). [I] 02 headings: the page title and the headline only. The grep has only the `BRIEF_SECTIONS` identifier (not user-facing). |
| ST-2 ★ | P | [N] 02 has the six beats in order: (1) "Everyone who opens the Epic sees all the work waiting for them." (2) Tuesday morning, Theo, "For you 3", plus the real screenshot. (3) "After this change, Theo opens the same board…" plus the before/after. (4) Why now: two sentences. (5) Not doing: one line, matching §6 Out. (6) "Target review with the pilot team is 8 Jan 2027, following a two-week build window." plus "1 question still open". |
| ST-3 ★ | P | [N] 02: 16 sentences, 0 duplicates, 0 contained, 0 pairs sharing an 8-word run. [N] 06: 15 sentences, same result. **Latent defect [code]:** after a meaning edit to §2, today and why-now both become `plain(§2)`, which would be an exact duplicate (fix 5, RC-4). |
| ST-4 ★ | **F** | Hard grep: 0 hits on 02 and 06. Soft: "sign-off" ×2 in both ("an approval that needs his sign-off"; "Sign-off waiting" in the mock). This is the project's own subject and is allowed. **[N] 06 after beat:** "shows the full total in **the agreed unit**". This refers to the team's planning decision on the counting unit (U12), so it is a soft hit about the planning process → Fail. Judgement call; the owner may rule it project language, since §6 lists "an agreed badge counting unit" as in scope. The same beat's "Each row opens its object directly" is tool jargon that the grep does not catch. |
| ST-5 ★ | P | Prose + captions, without alt text: **215** ([N] 02) and **204** ([N] 06; 201 without the marker). If the 57 words of labels inside the before/after HTML mock (`role=img`) count as narrative text, the counts are **272** and **261**, which fail. Scored as a picture, the same as text inside a screenshot. See TEN-16. |
| ST-6 ★ | P | [N] 02: both scenes name Theo. Today: "On Tuesday morning Theo opens the board and sees 'For you 3'… clicking the badge jumps straight to the first one". After: "After this change, Theo opens the same board… Clicking it opens one grouped list". Note: in [N] 06 the after beat no longer names Theo (not scored here; fix 5). |
| ST-7 ★ | P | Today image: `../captures/ab-epic-board.png`, alt "Epic board today showing For you 3", which is the Workshop source screenshot "Epic board · For you 3". After: an HTML before/after of the same Epic board For you list, same framing ("For you 3" → "For you 15"). PR-15: the caption reads "The same screen after: …" and the narrative says "After this change". It reads as intended, not shipped. |
| ST-8 ★ | P | Every [N] 02 sentence is about Theo, the board, the rehearsal, the limit or the date. None is about confirming, generating, sources or agents. |
| ST-9 | P | "1 question still open" in [N] 02 equals the Blocks count (U12 only). [code] `story/index.js` counts `status==='Blocks'` live and links to the Brief at `s10`. After U12 is answered the count drops with no Update Story: [N] 06 shows "0 questions still open" in the answered state. The click-and-Back path was not logged (RC-11). |
| ST-10 | P | No sentence starts in lowercase, and there are no leftovers (`{`, undefined, null, NaN, ALL-CAPS beat labels). The one grep hit is ". still being shaped" in [N] 06. That is the required marker rendered inline, triaged as marker, not a sentence. Fix 7 makes it its own element. |

### Shape: Brief and Presentation

| ID | Mark | Notes |
|---|---|---|
| Q1 ★ | P | [T] 13: the TOC and document list the 11 headings in order, with the same order in the Empty-generated Brief ([T] 11). The `Add section` grep has no hits. [code] the `#brief/s5…s11`/`count` routes map to section ids (`count` → §10). Not browser-logged (RC-11). |
| Q2 ★ | P | Each owned section names its owner role. Lena sees Edit only on §7 and Propose change elsewhere ([T] 14). Theo has Edit on §5 / §8 ([T] 15). Every §9 assumption names a person. **§10 and §11 show no owner and no status** ([T] 13, 20; fixed from round 1). The comment and viewer-switch survival path was not logged (RC-11). |
| Q3 ★ | P | [S] 47a: the wording-only §2 save keeps Confirmed ("confirmation kept"), v1→v2. [S] 19: after the meaning accept only §4 is Changed, 8 of 9, v2. [code] no-op save, cancel and comment make no version. |
| Q12 ★ | P | [S] 10, 17, 18, 19: "New material · Update Brief"; the §4 proposal beside the current text with its source "Epic board · For you 3 (rev 2)" and a Meaning label; Accept / Reject / Edit / Comment. As Theo the proposal is not acceptable [code]. |
| Q13 ★ | P | No Publish text (one code comment at `workshop/index.js:114`). The version rises on accept ([S] 19). History has the Brief snapshot ([S] 38). |
| Q7 ★ | P | Present → slide 1 ([S] 21), 13 slides in Brief order. The 2 slides beyond the 11 sections were not identified in the evidence. Presenter view with "UP NEXT" ([S] 22); Export .pptx ([S] 24). The Q7 grep is clean; no `contenteditable` in `presentation/`. Esc/Exit returning to the same scroll position was not logged. |
| Q14 | P | As Lena on §2's slide, "Raise question" → "Raised Q2 (Blocks) on Problem and why now", and the slide count reads "1 open question" ([S] 23; slide 1 shows "0 open questions", [S] 21). The count on every slide of the section, typing, and answering in Plan were not logged (RC-8). |

### Agree: Plan (round 2)

| ID | Mark | Notes |
|---|---|---|
| Q8 ★ | **F** | Fails through **PC-2**. The map (Epic centre, seven dimensions around it) and the live sentences pass: the dimension text is computed from the current section text in `plan/index.js` [code], and there is no Plan text editor. The R1 edit-then-reopen path was not logged (RC-6). |
| Q11 ★ | P | Epic → 7 dimensions → D07–D09 and U12 only ([S] 25, 28). The Q11 grep and the PC-7 grep are clean. |
| Q20 ★ | P | [T] 25: Intention §2; Outcome §3 §7; Context §1 §4; Scope §6; Approach §5; Uncertainty §9 §10; Commitment §8, each with its current heading. After agreement, every dimension shows "Brief v1" separately from the header's "Brief v1/v2" ([S] 28, 49). Click-through and Back zoom [code] (RC-11). |
| Q4 ★ | P | U12 has the same id, text and options in §10 ([T] 13), on Context and in Uncertainty ([T] 25), in Workshop as "Badge count note" with U12's live status ([T] 09; `workshop/index.js:121–129`), and in Search as one hit ([T] 43). No kind picker. [code] a new question on §4 hangs off Context (parent = first dimension citing the section). The Task 11 unique-question path was not logged (RC-7). |
| Q10 ★ | NE | A new item starts as Blocks ([S] 23). Agree is unavailable while U12 blocks ("Resolve U12 first.", [S] 25, 26). The Assume control exists, with text, an owner select (You/Theo/Kai/Ines/Lena) and "Record as Assumed" ([T] 48a). But no capture records an assumption, refuses an incomplete one, or shows it in §9, Uncertainty and on Context (RC-1). |
| Q27 ★ | P | The three answer actions are on the Context node on arrival ([S] 26). One click answers. U12 shows Answered on Approach beside D07–D09 ([S] 29, 49), keeps the id U12, with rejected options in Details ([S] 29b). Answering records no agreement (Plan still Draft in T1 before Agree). |
| Q9 ★ | P | [S] 27: after You, the Plan stays Draft with "Product signed (You) · waiting on Engineering" on each dimension. [S] 28: after Theo, all seven are Agreed with names, roles and Brief v1. [code] Agree is offered only to Product and Engineering roles (Lena none). `dimensionCanAgree` refuses with "Confirm §n in Brief first." when a cited section is unconfirmed. The Task 19 attempts and the §7-Draft state were not captured (48 failed; RC-1). |
| Q21 ★ | P | (b) [S] 30: only Context Changed, "6 of 7 dimensions agreed", per-dimension Agree only on Context; [S] 49 as Theo. After re-agreement only Context moves to Brief v2 ([S] 39 map). (a) Story Up to date ([S] 47); dimensions unchanged [code] (wording skips `hitDims`). (c)/(d)/(e) [code]: reopening is by `cites.includes(secId)` → §7 {Outcome}, §6 {Scope}; §10 has no meaning-edit path; §11 is not cited. The previous Plan is in History ([S] 39), but its content is wrong (Q23, PR-7). |

### 2a′. Plan Contract rules (round 2)

| ID | Mark | Notes |
|---|---|---|
| PC-1 ★ | P | Seven dimension nodes named exactly as in §0, each with plain sentences, its citations and a Draft / Agreed / Changed chip ([S] 25, 28, 30). |
| PC-2 ★ | **F** | Commitment: the §8 date/period and named people. Uncertainty: "BLOCKS (1) U12: What does the For-you badge count?" and "ASSUMED (3)" with owners. Approach: summarises §5. **Scope In / Out do not match §6** ([T] 25): In splits "the full list and preview" into "one derivation for the full list" + "preview"; Out splits "read and unread state (D08)" into "read" + "unread state (D08)". The Out list now states that reading is out of scope. Cause: `plan/index.js:34`. TEN-10: the responsible people come from a seeded Plan field, not a Brief section, so a Brief change cannot alter them. |
| PC-3 ★ | P | D07, D08, D09 and the answered U12 hang off Approach, with rejected options in Details ([S] 25, 29, 29b). (The "Agreed" chip on these nodes fails §5 binding, not PC-3.) |
| PC-4 ★ | NE | U12 (§4) → Context ([S] 25). [code] a §5 item → Approach and a §7 item → Outcome (first citing dimension); a §11 item → Epic (`'plan'` parent). **v5 has no Raise question on §11** ([S] 51a; capture step 51 failed). Per the row: §11 part NE, reported. The §5/§7 path was not run (RC-2). |
| PC-5 ★ | P | One Agree per role covers all seven (T1; [S] 27, 28). Unavailable with U12 blocking ([S] 25, 26). [code] unavailable with an unconfirmed cited section. After both: all seven Agreed with the same two names and Brief v1, and the header shows Agreed. |
| PC-6 ★ | P | [S] 30, 49: only Context is Changed; only Context shows "Agree Context as …"; the other six keep Agreed, actors and Brief v1 and offer no Agree. [code] a Changed dimension cannot be re-agreed while §4 is Changed or a Blocks item hangs on it. One role's re-agreement leaves the Plan Changed [code] (RC-3). The header "Agree as Engineering" also shows in the Changed state (fix 8). It is not a per-dimension button, so not a fail. |
| PC-7 ★ | P | The Parts / C1–3 grep has no hits; no dump has Part text. K3 reads "1 changed dimension to re-agree" ([T] 36). |

### Shared rules

| ID | Mark | Notes |
|---|---|---|
| Q18 ★ | **F** | §5 fails on step 2 (binding) and step 5 (source), and step 3 is unproven (Assumed not seen). |
| Q19 ★ | P | [T] 31–37: K1 "§4 … Changed · Product" (You, Ines); K4 "Update Story · Out of date · Based on Brief v1" (You, Ines); Theo, Kai and Lena have none in the Changed state ([S] 33–35); K3 "1 changed dimension to re-agree · Context · Engineering" for Theo after §4 is confirmed ([S] 36); K2 "U12 … Blocks · Product" for You in Planning ([S] 37). The badges match the rows (View as counts You 1/2, Ines 2, Theo 0/1, Kai 0, Lena 0). There is no "waiting on" outside the K3 wording in For you. Row landings were not all opened (PR-12). |
| Q22 ★ | NE | The grep is clean. [S] 42: "Agents draft and propose only. People confirm sections, answer blockers and agree the Plan." [code] Workshop jobs check an epoch (`S._epoch`) so a reset drops stale results. Task 23 (viewer switch and reset mid-job) was not run (RC-10). |
| Q23 ★ | **F** | Passes: one drawer from the Brief, Plan, Story and the Workshop header ([S] 38–41); a Workshop tab with 2 snapshots ("Workshop 2"; [S] 41 "Snapshot of Workshop #2 · … Generate Brief v1"); read-only; the Brief snapshot highlighted against v2 with no Added/Removed words ([S] 38). **Fails "old content shows old values, never live ones":** the Plan snapshot ([S] 39) says "Snapshot of Plan (Brief v2)…", its Context reads "Agreed · Brief v1", yet its §4-derived text is the v2 text "…in the agreed unit (board rev 2)…". Cause: `sample.js:384–399` (fix 3). Story History shows "No story snapshots yet" in the Changed preset ([S] 40); an Update Story snapshot was not captured (RC-5). Esc was not logged. |
| Q24 ★ | **F** | T3 fails; T1, T2 and T4 pass. |

### 2b. Owner answers

| ID | Mark | Notes |
|---|---|---|
| OA1 ★ | P | The button reads "Generate Brief from 2 Checked sources" with 2 Checked and 1 Not checked ([T] 11a), and the Brief says "from 2 Checked sources" ([T] 11). The agent finding arrives Not checked. [code] agent revisions set `checked:false`. The Lena path was not logged. |
| OA2 | P | Product and Epic Workshops remain ([T] 09). No History tab inside Workshop and no Restore; the header History opens the shared drawer on the Workshop tab ([S] 41). [code] at Generate, the pinned U12 question becomes the U12 Blocks item (`workshop/index.js:670`). A free pinned question was not run (RC-12). |
| OA3 | P | Ines has the K1 and K4 rows ([S] 32) and can update the Story ([S] 05/06). §10 and §11 have no owner or status. Names are real. |
| OA4 ★ | NE | U12 comes from §4, is addressed to Product, hangs off Context only and is listed in Uncertainty ([T] 25, 13). The citations match the table. **§11 item → Epic: no evidence** (no §11 raise control). Lena answering U12 was not logged; [code] the answer controls check the addressee role. |
| OA5 | P | Only Blocks counts: Story "1 question still open", slide counts ([S] 21, 23). [S] 13: §10 lists U12 Blocks. Answered U12 sits on Approach ([S] 29). |
| OA6 ★ | P | The proposal shows Meaning with a switchable "Wording only" box ([S] 18; `brief/index.js:315`). The manual edit has "Wording only", unticked unless chosen (`brief/index.js:345`; [S] 16). Wording keeps Confirmed ([S] 47a). Meaning → Changed and reopens the citing dimensions ([S] 19, 30). Theo has "Propose change", not Edit, on Product sections ([T] 15). [code] edits to §10 have no meaning path. |
| OA7 | P | Empty preset: "No Story yet" over the sentence "Collect your materials in Workshop and generate the first Brief to create the Story." with Open Workshop ([S] 03). [code] the first Generate builds the Story. "still being shaped" is per beat ([N] 06). |
| OA8 | P | The Export .pptx toast ([S] 24). |
| OA9 ★ | P | [code] only with zero Blocks and every cited section Confirmed (`dimensionCanAgree`). A meaning change clears the signatures on citing dimensions (`d.signatures = {Product:null, Engineering:null}`, `sample.js:~401`). A new blocker after agreement makes the dimensions citing its section Changed (`sample.js:341–346`), so a §5 blocker reopens Approach. TEN-7: Uncertainty is not reopened unless it cites the section. Not browser-run (RC-1). |
| OA10 | P | 13 pairs / 11 strings is the intended vocabulary. The Agreed preset ([S] 47) and the Changed preset with Context Changed and six Agreed ([S] 30, 49) exist. No Delivery preset. |
| OA11 ★ | P | [T] 10: "Updated in Product Workshop · rev 2 by Theo (Checked)". The T2 path has no Mark Checked click. |
| OA12 ★ | P | `-w Open\|Resolved\|Personal\|Shared` hits outside 08/09/10/41 are only action labels ("Open Brief", "Open Workshop", "Open U12 in Plan") and section titles ("Open questions"). |
| OA13 | P | [S] 47: a wording-only edit → Brief v2, Story Up to date, no K4. |
| OA14 | P | Ines updates ([S] 05 → 06). Theo is refused with a sentence ([S] 04). You [code]. |
| OA15 | P | T2 stops at Confirm §4; T2b is logged separately. |
| OA16 ★ | **F** | The Agents dialog has only Disconnect, with no status label ([S] 42). **The grep hits `shell.js:323` `toast(on?'Connected':'Disconnected')`**, a user-facing agent status label (and `shell.js:122` `toast('Connected')`). `workshop/index.js:594` "Disconnected from agent." is a full-sentence interruption reason; borderline, but also removable. |

### 2c. Round 2 tasks

| ID | Mark | Notes |
|---|---|---|
| R3 | P | The `Generated\|Visual preview\|Unit undecided\|Preview not yet attached\|No Brief yet` grep finds only the Workshop log record "Generated Brief v1 from N Checked sources" (`workshop/index.js:676`; a record). The History diff has no Added/Removed words ([S] 38). No saved pill. §10 and §11 have no status. (The new toast labels are counted under Q18/OA16, not here.) |
| R4 ★ | P | [S] 26: the three options share one style; "Agent suggestion" is on "Each action once" on the map and in Details ([T] 48a). |
| R5 | P | Workshop in History passes (see Q23 Workshop part, OA2). Q23 fails for a Plan-snapshot reason R5 does not cover. |
| R6 | P | No overlap of "Section details" and section bodies at 1440 ([S] 12) or 1280 ([S] 50), by eye. The `getBoundingClientRect` numbers were not logged. |
| R7 | P | The R7 grep is clean. For you K3 names dimensions ([T] 36). The Search U12 result is the item itself ([T] 43). Slides are section slides ([S] 21). |

### 3. Cuts

| Cut | Mark | Notes |
|---|---|---|
| 3a Places | P | `tasks/`, `features/` and `evolution/` are absent. Story has no section headings, SECTIONS or SOURCE panel (ST-1). No Parts (PC-7). Presentation has no Studio. Workshop has no Brief tab or Restore. |
| 3b Routes | P | INDEX old routes: `#tasks`, `#features`, `#evolution`, `#presentation`, `#inbox`, `#release`, `#version-story` all land on the Story with no errors. OLD-5 [code]. OLD-6: only "OR-4" was searched ("No matches.", [S] 44); the other 8 terms are NE (RC-13). OLD-8: no `#story/` or `#plan/` emitters in the source. |
| 3c Data/terms | P | The 3c grep shows only code comments and the internal `release` variable, not user-facing. No removed control appears in any dump. |
| 3d For-you kinds | P | [T] 31–37 have only K1–K4. |
| 3e Status words | **F** | See §5. |

---

## §5 The 13 status words

**Step 1, subset (captures): Pass.**
- None of round 1's 11 extra labels appears in any [I] file.
- Remaining non-status labels, triaged as allowed:
  - Records: "Changed since this snapshot" ([S] 38), "Changed since Brief v1 · needs Product + Engineering" and "Needs Product + Engineering" ([S] 25, 30, 49), "Editing as You" ([S] 16), "Product signed (You) · waiting on Engineering" ([S] 27).
  - Prototype markers: "Read-only snapshot", "Simulated agent".
  - The snapshot label "Plan (Brief v2)" ([S] 39; wrong version, see PR-7).
- "Needs Product + Engineering" is the closest to a state label. It is kept as a record of who still has to agree because it names the roles.

**Step 2, binding: Fail.**
- **"Agreed" on decision nodes D07, D08, D09** ([S] 25, 26, 28, 49; `plan/index.js:140`). A decision is neither the Plan nor a dimension.
- Every other word sits on its own object:
  - Section Draft/Confirmed/Changed in the Brief and K1.
  - Item Blocks/Answered on U12 in §10, on Context, in Uncertainty and in the Workshop note.
  - Plan/dimension Draft/Agreed/Changed.
  - Story Up to date / Out of date.
  - Source Checked / Not checked.

**Step 3, coverage: 12 of 13 seen. Item · Assumed not seen.**

| Pair | Seen in |
|---|---|
| Section Draft | [S] 11 |
| Section Confirmed | [S] 12 |
| Section Changed | [S] 19 |
| Item Blocks | [S] 25 |
| Item Assumed | **not seen**: 48 clicked the "§9 Assumptions" chip; "Assumed (3)" in Uncertainty lists the §9 assumptions, not an Assumed item (RC-1) |
| Item Answered | [S] 29, 49 |
| Plan Draft | [S] 25 |
| Plan Agreed | [S] 28 |
| Plan Changed | [S] 30 |
| Story Up to date | [S] 01 |
| Story Out of date | [S] 04 |
| Source Checked | [S] 08 |
| Source Not checked | [S] 08, 13 |

**Step 4, net regex on [T]: Pass.** The main regex has no hits that are not allowed:
- "Open" in action labels and section titles, and as a Workshop thread state in 08 and 41 (OA12).
- "Needs you" inside quoted source text.
- "Unverified:" inside finding content.
- "Added by …" and "Accepted meaning change · You" (records).
- "Proposed change" (the proposal card's title).
- The R3 regex has 0 hits on [T].

**Step 5, source: Fail.**

| Label | Where | Verdict |
|---|---|---|
| "Connected" (toast) | `shell.js:122`, `shell.js:323` | **Fail**: an agent state label (also OA16) |
| "Disconnected" (toast) | `shell.js:323` | **Fail**: an agent state label (OA16 grep hit) |
| "Request kept · connect agent to send" (toast) | `workshop/index.js:744` | **Fail**: "Request kept" is in the net regex and names a request's state |
| "Drafting Brief N%" (busy button) | `workshop/index.js:406` | Borderline job-progress label; not counted, worth rewording |
| "Proposed arrangement ready · nothing moved yet" (toast) | `workshop/index.js:620` | Borderline, Workshop-internal; not counted |
| "Disconnected from agent." / "Your agent is disconnected." | `workshop/index.js:594`, `:657` | Full sentences (copy); not counted |
| "Generated Brief v1 from N Checked sources" (log) | `workshop/index.js:676` | Record; allowed |
| "Plan Agreed · Brief vN" / "… agreement recorded · waiting on …" (toasts) | `plan/index.js:816` | Plan word on the Plan, and a record; allowed |

**Result: §5 fails** (step 2, step 5; step 3 unproven). T3 = 3 extra words, plus 1 binding misuse.

---

## §6 Principles at risk

| ID | Mark | Notes |
|---|---|---|
| PR-1 ★ | P | From [S] 01–02 and [N] 02 alone: (a) the badge shows the full count and opens one grouped list; (b) Theo; (c) today "For you 3" with 12 hidden, after "For you 15" with every item listed; (d) the rehearsal missed a pending approval before more teams join; (e) no alerts outside the board, read/unread, role permissions or urgent filter; (f) 8 Jan 2027 after a two-week window. The difference fits one sentence ("3 → 15, everything listed"). 0 of 6 beats say "still being shaped" by default. No placeholder picture. |
| PR-2 | P | Out of date and the basis line are on the Story with 0 clicks, for Theo too ([S] 04). |
| PR-3 ★ | P | T1/T2 checks are human clicks by the right role. The proposal waits for Accept ([S] 18). The U12 options share one style, and the recommendation carries "Agent suggestion" ([S] 26). Fixed from round 1. |
| PR-4 | NE | No Assumed item was captured (RC-1). [code] Assumed renders amber with the owner on the map and in Uncertainty; Answered renders green. Uncertainty already shows §9 owners ("(Theo)", "(You)", "(Kai)"). |
| PR-5 ★ | NE | After answering: Context, Uncertainty and Approach agree ([S] 29, 49). The Story count drops ([N] 06, "0"). §10, Workshop Inspect, Search and the slide count after answering were not captured (RC-7). [code] all read the same `state.items` entry, and the Workshop note uses its live status, so a Pass is likely. |
| PR-6 | P | [S] 47: Story Up to date after a wording-only edit, For you badge unchanged. [code] wording skips `hitDims` and `sec.status`, so no K1, K3 or Changed dimension appears. The five-viewer For you check was not logged (RC-4). |
| PR-7 | **F** | [S] 39: the old Plan snapshot shows the new §4 text and is labelled "Plan (Brief v2)" while its dimensions say "Agreed · Brief v1". The actors and citations are right; the text and version label are not. Fix 3. |
| PR-8 | NE | One raise → one Blocks item ([S] 23). No `contenteditable` in `presentation/`. Typing on a slide and the credit to Lena were not logged (RC-8). |
| PR-9 ★ | P | Each object shows its status in its home view without a click: the Story bar, Workshop cards, Brief sections, U12 on Context, and the Plan header and all seven dimension nodes ([S] 02, 08, 12, 25). |
| PR-10 | P | Records name person, role and version ("Agreed by You (Product) + Theo (Engineering) · Brief v1", [S] 28). Agree is gated on Blocks ([S] 25, 26) and on confirmation [code]. |
| PR-11 | P | §4 → {Context} ([S] 30, 49). §7 → {Outcome + Success criteria} and §6 → {Scope in / Scope out} [code]. Wording → {} ([S] 47 + [code]). |
| PR-12 | NE | Not every row in [S] 31–37 was opened. [code] K1 → `#brief/s4`, K2 → the U12 node, K3 → the Plan at the first Changed dimension, K4 → Story. RC-11. |
| PR-13 | NE | [code] `dimensionCanAgree` refuses only on Blocks and unconfirmed sections, so Assumed items do not block. Not run (RC-1). |
| PR-14 | P | Generate needs Checked sources ([S] 11a). The first Story appears without Update Story [code]. The empty Story points to Workshop ([S] 03). |
| PR-15 | P | The today picture is the observed screenshot. The after picture is an HTML mock captioned "The same screen after: …" under "After this change", read as intended. "Proposed:" in the caption would make it explicit. |

---

## §8 Spec tensions

| ID | What v5 does |
|---|---|
| TEN-1 to TEN-6 | Resolved by OA11–OA16, scored there. OA16 fails on the toasts. |
| TEN-7 | [code] A new blocker reopens the dimensions citing the section it was raised on (`sample.js:341–346`). A §5 blocker reopens Approach. Uncertainty (§9, §10) is not reopened by a blocker raised elsewhere. A plain §10 edit has no meaning path and reopens nothing. Not browser-run. |
| TEN-8 | Scored R1: decisions on Approach. The scope text "its Part" is stale. |
| TEN-9 | [code] Answering a blocker after agreement adds a decision on Approach without making Approach Changed. Reported, not scored. |
| TEN-10 | Commitment's "Responsible: Product (You, Ines) · Engineering (Theo, Kai) · QA (Lena)" comes from a seeded Plan field. No Brief section owns it, and a Brief change cannot alter it. |
| TEN-11 | Scored as written. "Epic board", "For you" and "badge" are the subject; [N] 02 uses no tool words. "The agreed unit" in [N] 06 was judged process. |
| TEN-12 | After the wording-only §2 edit, the Brief is v2 and the Story reads "Up to date · Based on Brief v1" ([S] 47). |
| TEN-13 | Scored R5: four entry points, one drawer. |
| **TEN-14 (new)** | The rubric says "both scenes from §2/§4" and expects both scene beats to be marked while §4 is Changed. v5 sources today from §2 only and after from §4 only (the build log's R2 mapping). The owner should say which mapping is intended. Q15 is scored as the rubric reads. |
| **TEN-15 (new)** | A meaning edit to §2 or §4 forces the Story to re-derive beats from Brief prose. The Brief is written for planners, so the re-derived beats carry tool vocabulary and lose the person and moment. ST-4 and ST-6 then become hard to keep without an agent or a person rewriting the beat. The owner should decide whether Update Story may keep the previous human-written beat and only mark it "still being shaped". |
| **TEN-16 (new)** | ST-5 counts "narrative text and captions, without alt text". The after picture is an HTML mock with 57 words of labels. Counted as a picture, the narrative is 215 words (pass); counted as text, 272 (fail). The rubric should say which. |

---

## Baseline comparison

| Measure | Parallel (map §5) | v5 round 1 | v5 round 2 |
|---|---|---|---|
| Places | 100 | ~17 | ~17 (4 pages; For you, Agents, Search, View as, scenario, History drawer with 4 tabs; Presentation with presenter view) |
| Cross-links | 213 | not counted | not counted |
| Status word families | 104 | 24 (11 + 11 extra + 2 Workshop-internal) | **14** state strings (11 allowed + 3 extra, all toasts) plus 4 Workshop-internal (Open, Resolved, Personal, Shared) |
| Checks or approvals | 54 | 7 kinds | 7 kinds: Mark Checked, Confirm section, Accept/Reject proposal, Answer or Assume item, Agree Plan (per role), Agree a Changed dimension, Update Story |
| J1 Newcomer | 0–4 clicks | 0 | **0** (T4) |
| J2 Idea → first Brief | 7 clicks, 6 places, 1 check | 3 | **3** (Import sample material, Connect agent, Generate), 1 place, 0 checks (Checked was preset by the import) |
| J3 Brief → agreed Plan | 11 clicks, 6 places, 4 checks | 6 | **6**, 2 places, 3 checks (T1) |
| J5 Everything that needs me | 4 clicks | 1 | **1** |
| J6a Material change → re-confirm | 19 clicks, 7 places, 8 checks | 5 | **5**, 2 places, 2 checks (T2) |
| J6b Re-confirm an agreed decision | 10 clicks, 3 places, 4 checks | 5 | **5**, 1 place, 2 checks (T2b, report) |
| J7, J8, J9 | 13, 9, 8 clicks | — | J7/J8 do not exist. J9 → Present: 1 click from the Brief to slide 1 (from [S] 21; not click-logged) |

---

## Recaptures needed

Each needs a browser run by the parent. Viewport 1440×900 unless stated.

| # | For | Start | Clicks | Show / log |
|---|---|---|---|---|
| RC-1 | Q10, §5 coverage (Item · Assumed), PR-4, PR-13, Q9, OA9 | Planning preset, Plan as You | U12 Details → "Record as Assumed" with the text empty (log the refusal) → fill in the text, pick owner Theo → "Record as Assumed". Then Brief → §7 → Edit → meaning edit → Save (§7 Changed) → Plan. | `48-plan-agree-gated`: U12 **Assumed** with "(Theo)" on Context and in Uncertainty; §9 in the Brief with the assumption and owner; Agree disabled for You and (View as Theo) for Theo, with its title text. Then confirm §7 again and log that Agree becomes available while U12 is Assumed (PR-13). In `capture.mjs`, target `getByRole('button', {name: 'Record as Assumed'})`, not `/Assum/`. |
| RC-2 | PC-4, OA4 | Planning preset, Brief as You | Raise question on §5 → Plan; Raise question on §7 → Plan. As Lena, open U12. | §5 item on Approach and §7 item on Outcome + Success criteria, each also in Uncertainty with the same id. Lena has no Answer/Assume on U12. §11: v5 offers no Raise question (51a). Log it as "no control", or add one if the owner wants it. |
| RC-3 | PC-6, T2b, Q21 | End of T2 in the Agreed preset | Plan → **"Agree Context as Product"** → avatar → Theo → **"Agree Context as Engineering"** | The click log with per-dimension buttons. A screenshot after You only: the Plan still Changed, Context still Changed. A final screenshot: Plan Agreed, only Context on Brief v2. |
| RC-4 | ST-3, ST-6, Q15, PR-6 | Agreed preset, Brief as You | §2 Edit → meaning edit (Wording only unticked) → Save → For you as each of the five viewers → Story as Ines → Update Story | `06b-story-narrative.txt` after a §2 meaning change; this shows whether today = why-now (expected defect). Separately, a wording-only §2 edit, then For you for all five (PR-6). |
| RC-5 | Q23, OA7 | Changed preset, Story as Ines | Update Story → History | The Story tab with the previous Story snapshot (OA7). |
| RC-6 | Q8 (R1 live text) | Planning preset, Brief as You | Edit §3, §6 and §8 (meaning) → Save each → Plan | Outcome, Scope and Commitment show the new text with no Plan edit. |
| RC-7 | Q4, PR-5 | Planning preset | Raise a uniquely worded question on §4 → Plan → Search for it. Then answer U12 "Each action once" → Brief §10 → Workshop (Inspect the Badge count note) → Search "U12" → Present (§4 slide count). | The unique item on Context and in Uncertainty with one id; after answering, U12 gone from §10, Context and Uncertainty, Answered on Approach, the Workshop note "Answered: …", Search showing Answered, the §4 slide count down by one. |
| RC-8 | Q14, PR-8 | Planning preset, as Lena, Present on a section with two slides | Click into the slide body and type "abc", then press ←/→ inside the raise field → Raise question | The slide text is unchanged and typing does not move slides. The count rises on both slides of that section. One item in §10 credited to Lena. Then answer it in Plan and show the count drop. |
| RC-9 | T1 report | Empty board | Import → Connect → Generate → Brief → confirm §1–§9 by role → Plan → … → Agreed | A click log of T1 from a newly generated Brief. |
| RC-10 | Q22 | Planning preset, Workshop | Start an agent job → View as Theo mid-job → wait; separately start a job → change scenario mid-job | No result credited to Theo; no stale result after reset; a manual comment while disconnected. |
| RC-11 | Q16, Q1, Q2, Q20, ST-9, PR-12 | Fresh `/v5/` | Alt+1…Alt+8; Search → Brief result → Back; `#brief/s5`, `s7`, `s8`, `count`, `s11`; click each dimension citation → Back; click "1 question still open" → Back; open every For you row in 31–37; comment as Lena on §1 and switch viewer away and back | One log line each. Route and heading after each. Zoom kept after Back. Comment does not change status. |
| RC-12 | Q25, OA2 | Empty board, Workshop | Upload a markdown file, a screenshot, a deck and a document; pin a free-text question; Generate twice quickly | Each upload card; one Brief v1; the pinned question as a Blocks item on its section. |
| RC-13 | OLD-6 | Planning preset | Search "PR #313", "Evolution", "Task map", "Feature map", "Version Story", "Publish", "v2.7.0", "C3" | "No matches." for each. |
| RC-14 | OA16, Q18 step 5 | Planning preset | Agents → Disconnect → Connect agent; Workshop: send a request while disconnected | Screenshots of the toasts. They should show no "Connected" / "Disconnected" / "Request kept" text after fix 2. |

---

## Notes

- **No browser was run.** Every mark comes from the captured evidence or from reading the source. Rows decided from source carry [code] and appear in Recaptures.
- **Files edited:** only this file. Nothing was committed. The prototype and the round-1 evaluation are unchanged.
- **Harness folders inside v5.**
  - `apps/web/prototype/v5/` now contains `.omc/state/sessions/…/pre-tool-advisory-throttle.json` and an empty `.claude/.cc-writes/`, created 19:43–20:03 today.
  - They are written by the oh-my-claudecode hooks whenever a shell's working directory is inside `v5/`, not by the prototype or the evaluation.
  - One session id is this evaluator's, and the other is an earlier session.
  - They are not served or read by the prototype. Delete them before committing v5 (`rm -rf apps/web/prototype/v5/.omc apps/web/prototype/v5/.claude`). I did not delete them, to keep to "edit no file except the evaluation".
- **Capture script issues** (`docs/plan/v5-check/capture.mjs`):
  - 48 clicked the wrong control.
  - T2b used the header Agree.
  - 51 has no target.
  - T2's "Changed still visible" tests the whole body, so its false is uninformative.
  - "words=" in the narrative dumps includes the before/after mock's labels.
- **Parent notes, checked:**
  - "48: no Assume control": wrong. The control exists in U12 Details ([T] 48a); the script clicked the "§9 Assumptions" chip.
  - "51: no Raise question on §11": confirmed ([S] 51a).
  - "49: two Agree buttons": confirmed, and explained under PC-6 and fix 8.
  - "T2: Changed still visible: false": expected (see T2).
