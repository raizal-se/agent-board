# v5 evaluation

**Evaluated:** `apps/web/prototype/v5/` (served at `/v5/`)
**Rubric:** [v5-rubric.md](v5-rubric.md)
**Spec:** [v5-scope.md](v5-scope.md), [v5-tasks.md](v5-tasks.md) and owner answers 1–16
**Evidence:** [v5-check/evidence/](v5-check/evidence/) (48 screenshots with text dumps and inventories, plus INDEX.md click logs and old-route results), greps over the v5 source, and code reading where a click path was not logged.
**Date:** 2026-12-20

```
v5 verdict: FAIL
Gate rows failed: Q18 (status words), Q24 (via T3), Q2 (§10/§11 show "Generated"), Q23 (no Workshop snapshots in History), PR-3 (U12 recommended option is styled as the default on the map with no label)
Other rows failed: 2 of 32 — OA2 (Workshop snapshots not in drawer), 3e (status words; §5 coverage also unmet: Unclear item · Assumed never seen)
No evidence: Q16 (mobile menu, Alt/Back path), Q4 (Task 11 and Workshop Inspect of U12), Q22 (Task 23), OA4 (§1 item on Epic, Lena answer), PR-4, PR-5, PR-6, PR-8, PR-12, OLD-6 (7 of 8 searches), §5 coverage (Assumed)
Targets: T1 6 clicks · T2 5 clicks · T3 11 extra words · T4 0 clicks · T2b 5 clicks (report)
Places / cross-links / status words / checks: ~17 / not counted / 24 families (11 allowed + 11 extra + 2 Workshop-internal) / 7 kinds of check vs 100 / 213 / 104 / 54
Spec tensions observed: TEN-1 (resolved by OA11, passes), TEN-2 (Interactive, Proposed · Finding), TEN-3 (resolved by OA13, wording leaves Story Up to date by code), TEN-4 (resolved by OA14, Ines gets the row and can update by role), TEN-5 (T2 measured Brief-only), TEN-6 (fails: "Ready to draft and propose" / "Manual work is available")
```

## Verdict

**FAIL.** Five gate rows fail. Three have the same cause: v5 keeps state labels outside the 13 pairs (Q18, Q24 through T3, and Q2 for "Generated" on §10/§11). The other two are separate:
- **Q23:** Workshop snapshots are not in the shared History drawer (OA2).
- **PR-3:** on the Plan map, the agent's recommended U12 option is a filled primary button with no "Agent suggestion" label, so it reads as the default.

The click targets are met: T1 6, T2 5, T4 0. Every gate fail can be fixed in copy or markup; none needs the structure to change.

### Q24 targets

| ID | Target | v5 | Result | Evidence |
|---|---|---|---|---|
| T1 ★ | ≤ 6 clicks | **6** clicks, 3 checks (answer U12, Agree as Product, Agree as Engineering), 2 places | Pass | INDEX.md T1 log; [S] 26, 27, 28. Plan Agreed, "Agreed by You (Product) + Theo (Engineering) · Brief v1" on every Part. No simulated signer. |
| T1 zero-blocker | ≤ 5 | **5** | Pass | INDEX.md T1-zero log |
| T1 from new Brief | report | not logged | No evidence | Recapture R14 |
| T2 ★ | ≤ 5, only owner acts | **5** clicks, all by You, no viewer switch, 2 checks (Accept, Confirm) | Pass | INDEX.md T2 log; [S] 10, 17, 18, 19, t2. Brief v1→v2. Story Out of date ([S] t2). The log's "version before=undefined" is a capture glitch; [S] 12 shows v1 and [S] 19 shows v2. |
| T2b | report | **5** clicks (Plan, Agree as Product, avatar, Theo, Agree as Engineering); only C3 re-agreed | Report | INDEX.md T2b log; [S] 30 |
| T3 ★ | 13 pairs, 0 extra | **11 extra** state labels (9 seen in captures, 2 found in source), plus 2 borderline and 2 Workshop-internal | **Fail** | §5 below |
| T4 ★ | ≤ 4 clicks | **0** clicks; fresh `/v5/` lands on a populated Story; all six sections readable by scroll ([T] 02) | Pass (PR-1 passes) | [S] 01, [T] 02 |

### Top 5 fixes, in priority order

1. **Remove every state label outside the 13 pairs.** This fixes Q18, Q2, T3/Q24, 3e and TEN-6.
   - `brief/index.js:200`: drop the "All changes saved" / "Saved HH:MM" pill (`bf-saved`). Edits apply on Save, and History holds the record.
   - `brief/index.js:231, 356, 397, 407, 553` and the matching slide kicker in `presentation/`: drop "Generated" as a heading suffix, owner tag, title tip and slide kicker. §10 and §11 show title only. Keep the sentence "Generated automatically from unclear items." only if it reads as copy, not a chip.
   - `brief/index.js:92–93`: History diffs keep `<del>`/`<ins>` highlighting but drop the "Removed" / "Added" key spans.
   - `brief/index.js:250`: remove the "Visual preview" placeholder.
   - `sample.js:82`: remove `note:'Unit undecided · U12'`. Show U12's real status, Blocks, or nothing.
   - `workshop/index.js:14`: remove "Preview not yet attached" (`PENDING`). Render the card without a label, or with the source's Checked / Not checked only.
   - `shell.js:197`: replace the `<strong>` with nothing when connected, and nothing when disconnected. The only control is "Connect agent" / "Disconnect" (OA16, TEN-6). Drop "Ready to draft and propose" and "Manual work is available".
   - `sample.js:201`: never surface `reason:'No Brief yet'`. Use a full sentence such as "Generate a Brief in Workshop first."
2. **Label or neutralise the agent's U12 recommendation on the map.** This fixes PR-3.
   - At `plan/index.js:274`, `o.rec ? 'primary sm-act' : 'sm-act'` makes the recommended option the filled default with no label. Details (`plan/index.js:560–561`) labels it "Agent suggestion"; the map does not.
   - Render all three options with the same `sm-act` style and add the same `<span class="rec">Agent suggestion</span>` next to the recommended one on the map card. T1 stays at 6 clicks.
3. **Put Workshop snapshots in the shared History drawer.** This fixes Q23 and OA2.
   - `sample.js:219/361/430/469` always initialise `history.workshop` to `[]`, and the drawer has only Brief / Plan / Story tabs ([S] 38).
   - Workshop has no History entry point ([S] 41; INDEX.md "no History control in Workshop").
   - Fix: snapshot the Workshop at Generate Brief (`workshop/index.js:674–676`) and on source revisions, seed one snapshot in the Planning and Changed presets, add a "Workshop" tab to the shell History drawer, and add a History button in the Workshop header that opens that tab. Keep it read-only with no Restore.
4. **Make the Story about the project.** This is the core complaint. It is not a gate fail, but it is the biggest design gap.
   - In `story/index.js` (`renderVisual`), the "What is this" visual is the tool's own pipeline ("Flow from Workshop to Brief to Plan to Story": Workshop / Gather material → Brief / Shape the whole plan → Plan → Story). "Who it's for" lists generic tool roles ("Product · Confirms direction, scope and Story updates", "Newcomers · Understand the project in one scroll"). Both are v4's mistake again: they explain the method, not the project.
   - Derive both visuals from Brief §1/§3: the For-you badge and list as the thing being built, and the actual users with their pain.
   - In `sample.js:401` (`buildStoryFromBrief`), "Why now" and "Today → Then" use the same paragraph, copied from §2, which starts lowercase with internal jargon ("the list rule caps its result at three…"). Give each heading its own plain sentence, starting with a capital, and keep Today → Then to its before/after visual plus one line.
5. **Fix the Brief side panel overlapping section text at 1440 px.**
   - In [S] 12/13, the "Section details" aside covers the right edge of the section cards and cuts off text.
   - Check `brief/style.css:34` (`grid-template-columns: var(--nav) minmax(0,1fr) var(--side)`) and `:169` (sticky `.bf-side`). Make sure `--side` resolves at 1440 px and the aside stays in its own grid column. Re-shoot [S] 12 at 1440×900.

Also worth fixing (not top 5):
- **Story source link** ([S] t2): the Story sidebar says "SOURCE Brief v2" while the basis line says Based on Brief v1. The link should show the basis version.
- **Plan history label** ([S] 39): the snapshot is labelled "Plan (Brief v2)" while showing the Brief v1 agreement.
- **Dead CSS** (`plan/style.css:33`): selectors for "Change proposed" / "Reopen requested" are still there.
- **Update Story button** ([S] 43): it shows while the Story is Up to date.
- **U12 Workshop note** (`sample.js:46`): it is titled "Open question · U12" and uses the cut word "task" ("Does a task with three questions…"). Search returns it as a second "U12" hit with a different title ([S] 43). See Q4.

### Design-director read

v5 is the first version that looks like a planning surface for *this* project, not a PM tool or a principles poster. The four places map cleanly onto material → Brief → agreed Plan. The walk from material to an agreed Plan is short: 3 clicks to a first Brief, 6 to agreement, 5 to absorb a meaningful change. The checks are human, few and in the right places.

Where it still drowns the reader is in small chrome: save pills, "Generated", Added/Removed, "Visual preview", agent-readiness lines. Each re-creates the status noise the 13-word vocabulary was meant to remove, and together they are why T3 fails.

The newcomer half of the complaint is only half solved. The Story has the right six questions, real dates and a good before/after, but its first two visuals describe Agent Board's own process, and its text is the Brief pasted twice with a lowercase start. A newcomer learns what the project is from the words despite the pictures, not because of them.

Fix the labels, the U12 emphasis and the Workshop History, rebuild the two Story visuals from the Brief, and v5 is a credible PASS.

---

## Per-row scoring

Marks: **P** Pass · **F** Fail · **NE** No evidence. ★ = gate. "[code]" means the row was decided by reading the source because no click path was logged. Those rows are listed in the recaptures so they can be confirmed in a browser.

### §2 Scope rows

#### Navigation and demo

| Row | Mark | Evidence and notes |
|---|---|---|
| Q16 ★ | **NE** | **Desktop parts pass:** sidebar Story · Workshop · Brief · Plan, landing on Story ([S] 01); Alt+1–4 map to `pages` and Alt+5–8 do nothing (`shell.js:325`, `pages` has 4 entries) [code]. **Missing:** [S] 07 is meant to show the 390×844 menu *open* but shows it closed (capture fault). The Alt+1…8 and Search → Brief → Back path was not logged. Recapture R1, R2. |
| Q17 | P | Epic "Planning pipeline"; people You, Ines, Theo, Kai, Lena with the OA3 roles ([S] 01, 13, 25, 46). |
| Q28 | P | "Prototype only" markers on View as (inside For you and on the avatar) and on the scenario picker ([S] 45, 46). The picker has four presets: Empty board, Planning, Agreed and "Changed after agreement". The fourth isn't in the allowed copy list but is what OA10 asks for (§4 Changed after agreement); it lives inside the picker only. |
| Q29 ★ | P | `git status` and `git diff --stat` on `prototype/parallel` are empty (INDEX.md). v5 is static, with no build step. No extra scope: `tasks/`, `features/` and `evolution/` are absent. |

#### Workshop

| Row | Mark | Evidence and notes |
|---|---|---|
| Q25 ★ | P | No Brief tab, Generation result card or Impact card ([S] 08; Q25 grep has no hits). Generate makes Brief v1 ([S] 11). The double-click case was not logged (R3), but the button disables after the first generate in [S] 11a/11. |
| Q26 ★ | P | Workshop cards, Inspect and §11 show only Checked / Not checked for sources ([S] 08, 09, 13). Agent finding cards show "Proposed · Finding" instead; they are not sources until accepted (TEN-2). |

#### Story

| Row | Mark | Evidence and notes |
|---|---|---|
| Q5 ★ | P | **Meets the letter of the row:** six headings in order; one visual each, including a single Today → Then before/after ([T] 02); scroll only; the technical-term regex has 0 hits in [T] 02. **Quality, not scored here** (see fix 4 and PR-1): the What is this / Who it's for visuals describe the tool, not the project; Why now and Today → Then repeat the same §2 paragraph; Why now starts lowercase. The full-page [S] 02 shows only the top of the Story because the Story scrolls inside its own container, so the lower visuals are confirmed from [T] 02 only (R4). |
| Q6 ★ | P | Changed preset: as Theo, "Out of date · Based on Brief v1 · the Brief has changed since" with no Update Story control ([S] 04). As You, Update Story is present ([S] 05). After the update: Up to date, Based on Brief v2, one Story ([S] 06). No version switcher. |
| Q15 | P | [S] 06 (§4 Changed at update): "still being shaped" sits on Today → Then and How it works; it is not on Confirmed-derived sections. The default scenario has 0 occurrences ([T] 01, 02). Minor: Today → Then shows the §2 paragraph but is marked as shaped because its *visual* comes from §4, so the marker and the text disagree. |

#### Brief and Presentation

| Row | Mark | Evidence and notes |
|---|---|---|
| Q1 ★ | P | Document and TOC list the 11 headings in order ([S] 11, 12, 13; [T] 13). There is no "Add section" (grep). **Routes [code]:** `brief/index.js:105` `sectionFor` maps `s1`–`s11` directly and named keys via `ANCHORS`. Not browser-checked: R5. |
| Q2 ★ | **F** | Owners and role limits are right: Lena sees Edit on §7 only and Propose change elsewhere ([S] 14); Theo sees Edit on §5 ([S] 15); every §9 assumption names a person. **Fails "§10 and §11 show no owner and no status":** [T] 13 and 20 show "Open questions · Generated" and "Sources · Generated" as heading suffixes and title tips, plus the standalone "Generated" tag (lines 209, 221, 268, 269; `brief/index.js:231, 356, 397`). Comments and the viewer-switch survival were not logged (R6). |
| Q3 ★ | P | "Wording only" checkbox is unticked by default ([S] 16). One meaning change takes Brief v1 → v2, makes §4 Changed and leaves the others ([S] 19). [code] `sample.js:374` adds one version per accepted change; wording leaves the status (`:378`). The wording path is not browser-checked (R7). |
| Q12 ★ | P | "New material · Update Brief" after a revision ([S] 17). The per-section proposal shows a Meaning label, struck/inserted text, its source and revision, the Wording only switch, and Accept / Reject ([S] 18). After Accept, only §4 is Changed ([S] 19). |
| Q13 ★ | P | `publish` appears only in a comment (`workshop/index.js:114`). No Publish UI in [S] 19 or 38. |
| Q7 ★ | P | Slide mode of the Brief: 13 slides (within 11–22), with Prev/Next/Overview, Presenter view and Export ([S] 21, 22, 24). The Q7 grep has no hits. |
| Q14 | P | Raise question works in the audience view ([S] 23: "Raised Q2 (Blocks) on Problem and why now", "1 open question") and the presenter view has an input ([S] 22). The count on both §4 slides was not captured (R8). |

#### Plan

| Row | Mark | Evidence and notes |
|---|---|---|
| Q8 | P | The Plan has no editable body; Parts cite Brief sections ([S] 25). A §4 change shows on C3 ([S] 30). |
| Q11 ★ | P | Map shape (Epic → Parts → decisions/items) with no tasks ([S] 25, 28). The Q11 grep has no hits. |
| Q20 ★ | P | C1 §2 §3 §6 · C2 §5 §8 · C3 §4 §7 ([S] 25). Agreed against "Brief v1" on every Part ([S] 28). The citation-click → Back path was not logged. |
| Q4 ★ | **NE** | U12 has the same id, text and options in Brief §4/§10 and on the Plan ([S] 13, 20, 25). No kind picker. **Risk:** Search returns two "U12" hits ([S] 43). The second is the Workshop note `q1` "Open question · U12 / Does a task with three questions add one or three to your badge?" (`sample.js:46`), a separate source object with the id in its title. If Workshop Inspect shows that note rather than U12, Q4 fails. Task 11 was not run (R9). |
| Q10 ★ | P | Agree is unavailable while U12 Blocks ([S] 25, greyed "Agree as Product"). [code] Assume requires both text and owner and refuses with a toast (`plan/index.js:710–712`; `sample.js:261–262`). New items start as Blocks (`sample.js:322`). The Assumed state itself was never captured (R10). |
| Q27 ★ | P | Options are visible on arrival ([S] 26). One activation records "Answered: Each action once" ([S] 27). Details show Answered, origin §4, the record, and "Rejected options (2)" with reasons ([S] 29). Same id U12. No agreement is recorded by answering. |
| Q9 ★ | P | After You: Plan stays Draft, "Product signed (You) · waiting on Engineering" ([S] 27). After Theo: Plan Agreed with real names, roles and Brief v1 ([S] 28). [code] Lena has no Agree (role check) and C3 needs §7 Confirmed (`sample.js:202–203`). The Lena/Ines attempt (Task 19) was not logged (R11). |
| Q21 ★ | P | §4 meaning change → only C3 Changed, C1/C2 keep "Agreed · Brief v1", Plan Changed, "2 of 3 Parts agreed" ([S] 30). The previous Plan is in History ([S] 39). [code] Only `!isWording` reopens, and only Parts whose `cites` include the section (`sample.js:378–394`), so a wording change on §2 and a §1 change reopen 0. Not browser-checked (R12). |

#### Shared rules

| Row | Mark | Evidence and notes |
|---|---|---|
| Q18 ★ | **F** | §5 fails on subset (11 extra labels) and on coverage (Assumed never seen). |
| Q19 ★ | P | Rows are K1–K4 only ([S] 31–37). The badge matches the row count for all five (View as counts You 3, Ines 3, Theo 2, Kai 2, Lena 0 in [S] 46 match [S] 37 and the Changed-preset rows). No Mentions / Following / Done / "waiting on" text in For you. The row landings were not all opened (PR-12). |
| Q22 ★ | **NE** | The Q22 grep has no hits. The Agents dialog states "Agents draft and propose only…" ([S] 42). Task 23 (viewer switch and reset mid-job, manual comment while disconnected) was not run (R13). |
| Q23 ★ | **F** | One drawer opens from Brief, Plan and Story with read-only snapshots and old values ([S] 38, 39, 40). **No Workshop snapshots:** the drawer has no Workshop tab, the Workshop has no History control ([S] 41, INDEX.md), and `history.workshop` is always `[]`. Also, the Brief diff uses "Added"/"Removed" words (§5). |
| Q24 ★ | **F** | T3 fails; T1, T2 and T4 pass. |

### §2b Owner answers

| Row | Mark | Evidence and notes |
|---|---|---|
| OA1 ★ | P | Generate reads "Generate Brief from 2 Checked sources" with N equal to the Checked count ([S] 11a). A revision arrives "Checked by Theo" with the record shown (OA11, [S] 10, 17). Agents cannot mark Checked (no such agent action in the source). The "Lena marks Checked" path was not logged (R15). |
| OA2 | **F** | Workshop has no History tab or Restore (pass), but its snapshots do not open in the shared drawer (fail, [S] 41). The pinned-question → Blocks path was not run (R16). |
| OA3 | P | Ines has the Story row ([S] 32) and the role Product. [code] Confirm/agree checks use the role, not the name. §10/§11 have no owner (but see Q2 on status). |
| OA4 ★ | **NE** | U12 comes from §4, is addressed to Product and sits on C3 only ([S] 25, 29). [code] `canResolveItem` allows the addressee's role, Product or Engineering; Lena cannot answer a Product item. **Missing:** the "§1 item shows on the Epic" path and the Lena attempt (R17). |
| OA5 | P | §10 lists Blocks/Assumed only (`brief/index.js:286`). Answered U12 appears as a decision on C3 ([S] 29). The slide count is the open (Blocks) count ([S] 21, 23). |
| OA6 ★ | P | Proposal labels can be switched ([S] 18 "Wording only" on the proposal). The manual edit checkbox is unticked ([S] 16). Theo sees "Propose change" on §4, not Edit ([S] 15). [code] Wording keeps Confirmed and reopens nothing; meaning → Changed and reopens citing Parts; every accepted change adds a version. "Edit §4 twice while Changed" and "edit §10" were not logged (R7). |
| OA7 | P | The Empty Story points to Workshop → Generate Brief ([S] 03). Generate builds the first Story automatically (`workshop/index.js:676`). Only Product updates it afterwards ([S] 04–06). |
| OA8 | P | Export .pptx shows a simulated panel ("13 slides from Brief v1 · audience content only"), with no deck setup or branding ([S] 24). |
| OA9 ★ | P | Agree needs zero Blocks and Confirmed cites (`sample.js:200–206`; [S] 25). One signature keeps Draft ([S] 27). [code] A meaning change clears both signatures on citing Parts (`sample.js:386–391`). A new blocker after agreement makes citing Parts Changed (`sample.js:332–339`). The §5 blocker path was not browser-checked (R18). |
| OA10 | P | The Agreed preset is Product + Engineering ([S] 28). A preset shows §4 Changed with C3 Changed and C1/C2 Agreed ([S] 30, 45). Vocabulary itself fails (Q18). |

### §3 Cuts

| Row | Mark | Evidence and notes |
|---|---|---|
| 3a Places | P | `tasks/`, `features/` and `evolution/` are absent. Story-cut grep, Q7 grep, Q25, "Next unresolved…" grep, "Propose revision…" grep and the shell Mentions/Following/build r6 grep have no hits in visible copy. |
| OLD-1 | P | `#tasks`, `#features`, `#evolution` landed on the Story (h1 is the Story title "For you: find and act on every pending item") with no errors (INDEX.md). [code] Any unknown page → story (`shell.js:339–340`). The `#tasks/OR-4` form was not tried literally; same code path. |
| OLD-2 | P | `#presentation` landed on Story with no errors. Presentation is not a page, so no Studio is reachable. |
| OLD-3 | P [code] | `page==='story'` forces `id=''` (`shell.js:341`), so `#story/v2.7.0` gives the one Story. Not browser-logged (R19). |
| OLD-4 | P [code] | `#brief/compare` and `#brief/v1` don't match `sectionFor`, so they give the current Brief; there is no version view in the code. Not browser-logged (R19). |
| OLD-5 | P [code] | `shell.js:325` only handles Alt+N where `pages[N-1]` exists. |
| OLD-6 | **NE** | Only "OR-4" was searched ("No matches", [S] 44). The source grep finds none of Evolution / Task map / Feature map / Version Story / PR #313 / v2.7.0 in `.js`. "Publish" appears only in a comment. Search indexes Brief text, so run the other 7 (R20). |
| OLD-7 | P [code] | Agents rows are filtered to live pages (`shell.js:194`). [S] 42 has no assignment rows. R21 confirms with a running job. |
| 3c Data/terms | P | Hits are comments, CSS (`align-items:baseline`), the `release` variable at `plan/index.js:454` and CSS comments — none visible. Residue: dead selectors for "Change proposed" / "Reopen requested" in `plan/style.css:33`. No removed controls in any [T] dump. |
| 3d For-you kinds | P | None of the cut kinds appear in [T] 31–37. |
| 3e Status words | **F** | See §5. |

### §5 The 13 status words

**Step 1, subset (gate) — FAIL.** These labels name a state and are not among the 11 strings:

| # | Label | Where | Screenshot / source |
|---|---|---|---|
| 1 | "All changes saved" (green pill) | Brief header | [S] 11–20 · `brief/index.js:200` |
| 2 | "Saved 19:00" / "Saved 19:01" | Brief header | [S] 19, 36 |
| 3 | "Generated" | §10/§11 heading suffix, owner tag, title tip, slide kicker | [S] 11–14, 20, 24 · `brief/index.js:231, 356, 397, 553` |
| 4 | "Added" | History diff key | [S] 38 · `brief/index.js:93` (Task 24 trap) |
| 5 | "Removed" | History diff key | [S] 38 · `brief/index.js:92` (Task 24 trap) |
| 6 | "Visual preview" | Brief §4 illustrated-flow placeholders | [S] 13, 16 · `brief/index.js:250` |
| 7 | "Unit undecided · U12" | Brief §4 flow card; a second state name for U12 | [S] 13 · `sample.js:82` |
| 8 | "Preview not yet attached" | Workshop card (a renamed "Capture pending"; not covered by OA12) | [S] 10 · `workshop/index.js:14` |
| 9 | "Ready to draft and propose" | Agents dialog, connected (OA16) | [S] 42 · `shell.js:197` |
| 10 | "Manual work is available" | Agents dialog, disconnected (OA16, TEN-6); source only | `shell.js:197` |
| 11 | "No Brief yet" | Agree reason → toast / disabled hint in the Empty preset; source only | `sample.js:201`, surfaced at `plan/index.js:218, 722, 728` |

Borderline, not counted; the owner should decide:
- "Changed since Brief v1 · needs Product + Engineering" on Parts ([S] 30). "needs…" describes outstanding action.
- The "Changed since this snapshot" chip in History ([S] 38). This is "Changed" on a snapshot rather than a live section.

**Workshop-internal (TEN-2), listed separately.** Not covered by OA12, which exempts only threads Open/Resolved and Personal/Shared:
- "Interactive", the prototype thumbnail ([S] 08);
- "Proposed · Finding" on agent finding cards ([S] 08, 42).

"Unverified:" appears inside finding text and is content. "Open" and "1 open" in Workshop threads are exempt under OA12.

**Allowed (triaged):**
- action labels: "Proposed change" as a proposal title, "Agree C1 as Product";
- records: "Accepted meaning change · You", "Product agreed · waiting on Engineering", "Product signed (You) · waiting on Engineering", "Agreed by You (Product) + Theo (Engineering) · Brief v1";
- counts: "9 of 9 owned sections confirmed", "0 of 3 Parts agreed", "Blockers 1", "N open question(s)";
- type labels: "Decision · U12";
- prototype markers: "Read-only snapshot", "Simulated agent".

**Step 2, binding — pass.** No allowed word appears on the wrong object in the captures. Checked appears only on sources, Confirmed only on sections, Agreed only on the Plan and its Parts.

**Step 3, coverage — FAIL / No evidence.** 12 of 13 pairs are seen:

| Pair | Screenshot |
|---|---|
| Section Draft / Confirmed / Changed | [S] 11, 12, 19 |
| Item Blocks | [S] 25 |
| Item Answered | [S] 27, 29 |
| Plan Draft / Agreed / Changed | [S] 25, 28, 30 |
| Story Up to date / Out of date | [S] 01, 04 |
| Source Checked / Not checked | [S] 08 |

**Unclear item · Assumed is never seen.** The §9 assumptions in the seed are text, not Assumed items. The code path exists (`plan/index.js:128, 281, 546`), so this is a capture gap: R10.

**Step 4, net regex on [T]:** the hits are the labels above, plus allowed hits in records and actions ("Accepted", "Added by Theo…" record, "Open in Plan", "Proposed change").

**Step 5, source:** found #10 and #11 above. No job-state words ("Working", "Complete", "Interrupted", "Agent offline") appear in string literals.

### §6 Principles at risk

| Row | Mark | Evidence and notes |
|---|---|---|
| PR-1 ★ | P | From [S] 01 and [T] 02 alone: (a) a complete, grouped For you list with a true badge; (b) Product, Engineering, Design and QA teammates on a shared Epic; (c) the 3-item cap hid 12 of 15 actions in rehearsal; (d) Today "Capped at 3 items" → Then "Every waiting item in one list"; (e) a two-week window, pilot review 8 Jan 2027. 0 of 6 sections are "still being shaped" in the default scenario. No visual is a placeholder. **Caveat:** the visuals for (a) and (b) explain the tool, not the project (fix 4). Answers (a) and (b) come from the text. |
| PR-2 | P | Out of date and the basis line are visible with 0 clicks to Theo ([S] 04) and to You ([S] 05). |
| PR-3 ★ | **F** | The T1/T2 checks are all human clicks by the right role, and no proposal applies itself ([S] 18). But on the map, U12's recommended "Each action once" is a filled primary button with no label (`plan/index.js:274`; [S] 25, 26), while the others are secondary. It reads as the preselected default. The "Agent suggestion" tag exists only in Details (`:560–561`). The rubric asks that a recommendation be labelled as a proposal. |
| PR-4 | NE | Assumed was never captured (R10). The code renders Assumed amber with the owner (`plan/index.js:16, 281, 546`) and Answered green, which looks right. |
| PR-5 ★ | NE | The answer shows on C3, the Plan and Details ([S] 27, 29). §10, Workshop Inspect, Search and slide count after answering were not captured (R22). The Workshop note "Open question · U12" (`sample.js:46`) is a separate object and the likely stale copy. |
| PR-6 | NE | [code] Wording leaves the status, Parts and Story untouched (`sample.js:378`), so it should pass. Not browser-checked (R7). |
| PR-7 | P | The Plan snapshot shows old actors, citations and Brief v1 ([S] 39). Its "Plan (Brief v2)" header is confusing (see "Also worth fixing"). The Brief snapshot shows v1 text against v2 ([S] 38). |
| PR-8 | NE | Raising a question creates one Blocks item credited to its author ([S] 23). There is no `contenteditable` in `presentation/`, but "type on a slide" was not logged (R8). |
| PR-9 ★ | P | Each object shows its status in its home view without a click: Story Up to date ([S] 01), sources Checked / Not checked ([S] 08), sections ([S] 12), Plan/Parts and U12 Blocks ([S] 25). |
| PR-10 | P | Records name who, which role and which Brief version ([S] 27, 28). Agree is unavailable until cites are Confirmed (`sample.js:202–203`). |
| PR-11 | P | T2b and [S] 30: only C3 reopened. [code] Reopened Parts equal the citation matches, including zero for §1. |
| PR-12 | NE | Not every row in [S] 31–37 was opened. [S] 36 shows the K3 row reaches Agree C3 for Theo. TEN-4: Ines's Story row is usable by role. Recapture R23. |
| PR-13 | P [code] | `blockersForPart` counts only `Blocks` (`sample.js:197`), so Assumed items don't block. Confirm with R10. |
| PR-14 | P | The first Brief needs Checked sources (J2: Import, Connect, Generate) and the first Story appears without Update Story (`workshop/index.js:676`). |

### §8 Spec tensions observed

| ID | What v5 does |
|---|---|
| TEN-1 | Resolved by OA11. Theo's revision arrives "Checked by Theo" and shows the record ([S] 10, 17), so T2 is 5 clicks and OA1 holds. **Pass.** |
| TEN-2 | Workshop-internal labels outside OA12: "Interactive" and "Proposed · Finding". OA12-exempt and present: Open / Resolved and Personal / Shared. For the owner. |
| TEN-3 | Resolved by OA13. [code] Only `!isWording` sets `story.stale` (`sample.js:383–385`), so a wording change leaves the Story Up to date and adds no K4 row. Confirm with R7. |
| TEN-4 | Resolved by OA14. Ines gets the Out of date Story row ([S] 32). `updateStoryFromBrief` gates on role Product, so she can update. **Pass** [code]; confirm with R24. |
| TEN-5 | T2 was measured Brief-only (5). Plan re-agreement is T2b (5, report). |
| TEN-6 | **Fails.** Disconnected, the dialog shows "Manual work is available" next to Connect agent; connected, it shows "Ready to draft and propose". OA16 says only "Connect agent". |

### Baseline comparison

| Measure | Parallel (map §5) | v5 |
|---|---|---|
| Places | 100 | ~17 (estimate, not counted with the map §2 method): Story, Workshop, Workshop Inspect, Brief, Brief side panel, slide mode, presenter view, export panel, Plan map, Plan Details, History drawer, For you, Agents, Search, View as, scenario picker, mobile nav |
| Cross-links | 213 | not counted (needs a crawl like `nav-map-crawl.json`) |
| Status word families | 104 | 24: 11 allowed + 11 extra + 2 Workshop-internal (+ OA12-exempt Open/Resolved, Personal/Shared) |
| Checks or approvals | 54 | 7 kinds: Mark Checked, Accept/Reject proposal, Confirm section, Answer item, Assume item, Agree per role, Update Story |
| J1 Newcomer | 0–4 clicks | T4: 0 |
| J2 Idea → first Brief | 7 clicks, 6 places, 1 check | 3 clicks (Import sample material, Connect agent, Generate), 1 place, 0 checks (sources arrive Checked) |
| J3 Brief → agreed Plan | 11 clicks, 6 places, 4 checks | T1: 6 clicks, 2 places, 3 checks |
| J5 Everything that needs me | 4 clicks | 1 |
| J6a Material change → re-confirm | 19 clicks, 7 places, 8 checks | T2: 5 clicks, 2 places, 2 checks |
| J6b Re-confirm an agreed decision | 10 clicks, 3 places, 4 checks | T2b: 5 clicks, 1 place, 2 checks |
| J7, J8 | 13, 9 clicks | do not exist (no tasks / features / evolution) |
| J9 → Present | 8 clicks | not logged (R25) |

---

## Recaptures for the parent

Each entry gives the start state, the clicks and what to show. Default: 1440×900, fresh tab, viewer You.

| # | For | Start | Clicks | Show / log |
|---|---|---|---|---|
| R1 | Q16 | Planning, 390×844, `/v5/` | Tap the menu button | **07** with the nav drawer **open** showing Story · Workshop · Brief · Plan |
| R2 | Q16 | Planning, `/v5/` | Alt+1, Alt+2, Alt+3, Alt+4, then Alt+5, Alt+6, Alt+7, Alt+8; then ⌘K → type "Brief" → Enter → Back | Log the route after each key (Alt+5–8 must not change it); final route after Back |
| R3 | Q25 | Empty → Workshop | Import sample material → Connect agent → double-click Generate | Brief version (must be v1, one Brief) |
| R4 | Q5, PR-1 | Planning `/v5/` | Scroll the Story container to each of the six headings | Six viewport screenshots (02a–02f), one per section with its visual. The current 02 full-page shot doesn't scroll the inner container. |
| R5 | Q1 | Planning | Load `#brief/s5`, `#brief/s7`, `#brief/s8`, `#brief/count`, `#brief/s11` (setup by URL is fine) | The heading in view for each |
| R6 | Q2 | Empty → Generate | As Lena: comment on §1; try Confirm on §7, §1, §5. As Theo: confirm §5, §8. As Ines: confirm §1. Switch to You and back to Ines | Which Confirms exist and work; statuses after the switch; that the comment changed no status |
| R7 | Q3, OA6, PR-6, TEN-3 | Agreed | Confirm §1, §2 if needed. Edit §1 with "Wording only" ticked → Save; edit §2 without it → Save. Edit §4 twice while Changed. Edit §10. Then For you for all five | Brief version after each save (+1 each); statuses; Part statuses; Story Up to date or Out of date; For you rows |
| R8 | Q14, PR-8 | Planning, as Lena, Brief | Present → go to the first §4 slide → Raise question "R8 test" → next slide (second §4 slide) → Presenter view (P) → try typing on the slide | Count on both §4 slides, the presenter chrome, that no slide text is editable, one item Q? (Blocks) by Lena in §10 |
| R9 | Q4 | Planning | Raise "Unique R9 wording" on §4 in the Brief; open Workshop → Inspect the "Open question · U12" note; Brief → U12 in §10; Search "U12"; Search "Unique R9" | Whether Workshop Inspect shows U12's real text/options/status or a separate note; search hits |
| R10 | §5 coverage, PR-4, PR-13, Q10 | Planning, Plan | Open U12 Details → Record as Assumed with empty owner (expect refusal) → fill text and owner "Kai" → Record | Screenshot of U12 **Assumed** on the map and Details, §9 and §10 in the Brief, and whether Agree as Product becomes available |
| R11 | Q9 | Planning, U12 answered | As Lena → Plan; as Ines → Plan → try Agree as Engineering | No Agree for Lena; Ines only gets Agree as Product |
| R12 | Q21, PR-11 | Agreed | Meaning change on §1 (accept); then wording change on §2 | Part statuses after each (expect all Agreed) |
| R13 | Q22 | Planning | Ask the agent for a §4 draft → switch viewer to Theo mid-job → reset the scenario mid-job → Disconnect → comment on §3 | Who is credited, no stale result after reset, comment saved while disconnected |
| R14 | T1 from new Brief | Empty | Import → Connect → Generate → confirm the cited sections as owners → Plan → … → Agreed | Click log |
| R15 | OA1 | Planning, as Lena, Workshop | Mark a Not checked source Checked | Card shows Checked with Lena's record |
| R16 | OA2 | Empty, Workshop | Pin a question → Generate | The question stays in Workshop and appears as Blocks on the matching section |
| R17 | OA4 | Planning | Raise a question on §1 → Plan; as Lena try to answer U12 | The §1 item on the Epic node; Lena cannot answer |
| R18 | OA9 | Agreed | Raise a blocker on §5 | C2 Changed, signatures cleared, C1/C3 unchanged |
| R19 | OLD-3, OLD-4, OLD-1 | Planning | Load `#story/v2.7.0`, `#story/v2.6.0`, `#brief/compare`, `#brief/v1`, `#brief/draft/1`, `#tasks/OR-4`, `#features/for-you`, `#evolution/main`, `#presentation/stakeholder`, `#presentation/present` | Landing view, console errors, any request to removed modules |
| R20 | OLD-6 | Planning | Search each: "PR #313", "Evolution", "Task map", "Feature map", "Version Story", "Publish", "v2.7.0" | Result list per term |
| R21 | OLD-7 | Planning, agent connected | Start an agent job → open Agents → click each assignment row | Destination of each row |
| R22 | PR-5 | Planning, Plan | Answer U12 "Each action once" on the map, then without reload check §10, C3, Workshop Inspect (U12 note), Search "U12", slide count on §4 | All five reflect Answered |
| R23 | PR-12, Q19 | Changed and Planning | For each viewer, open every For you row | Landing control usable by that viewer |
| R24 | TEN-4 / OA14 | Changed, as Ines | Story → Update Story | Story Up to date, Based on Brief v2 |
| R25 | J9 → Present | Planning, Story | Brief → Present → Export .pptx | Click count |
| R26 | §5 source labels | Empty, as You | Plan (no Brief) → try Agree; Agents → Disconnect state | Whether "No Brief yet" and "Manual work is available" appear (expected yes) |

---

## Notes

- I edited no prototype file and committed nothing.
- While I worked inside `apps/web/prototype/v5/`, the OMC/Claude hooks created two harness folders there: `apps/web/prototype/v5/.omc/state/sessions/…` and `apps/web/prototype/v5/.claude/.cc-writes/`. They are not v5 content and should be deleted or ignored before any commit.
