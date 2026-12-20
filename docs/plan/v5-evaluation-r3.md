# v5 evaluation, round 3

**Evaluated:** `apps/web/prototype/v5/` (served at `/v5/`), round 3 build
**Rubric:** [v5-rubric.md](v5-rubric.md) (round 2 rows)
**Spec:** [v5-scope.md](v5-scope.md), [v5-tasks.md](v5-tasks.md) (owner answers 1–16, Round 2 R1–R7), plus four owner defaults for this round:
1. Both Story scene beats depend on §2 and §4.
2. Update Story keeps the hand-written beats and splices in only the changed fact.
3. Labels inside the before/after picture don't count toward the 220-word limit.
4. §11 has no Raise question, so the §11 part of OA4/PC-4 counts as accepted by the owner.

**Build log:** [v5-build-log.md](v5-build-log.md), "Round 3" (fixes 1–8 and 10 of the r2 list)
**Evidence:** [v5-check/evidence/](v5-check/evidence/). It holds 76 screenshots, each with a text dump and an inventory, plus the narrative dumps `02-`, `06-` and `06b-story-narrative.txt`. INDEX.md holds the click logs, the RC-13 searches, failures (0), the old routes and the parallel check ("no changes"). I also ran greps over the v5 source and read the code. No browser was run for this evaluation.
**Rows marked [code]:** RC-7 to RC-12 were not recaptured, so I scored those rows from the code.
**Round 2:** [v5-evaluation-r2.md](v5-evaluation-r2.md) is unchanged. The table "Round-2 failures and NE rows: fixed?" below answers each one.
**Date:** 2026-12-20

```
v5 verdict: FAIL
Gate rows failed: ST-2 → Q5 ([N] 06b: after a §2 meaning edit (three → five), Update Story replaced the hand-written today scene with a pasted Brief sentence. The beat now says Theo "sees "For you 3"" and that "the list rule caps its result at five", which contradicts itself, its caption and its picture. This is a judgement call; see the verdict.)
Other rows failed: 1 of 35 — ST-10 ([N] 06b: a renamed code rule, "The list rule caps its result at five, and the badge shows that capped length.", is left in the scene)
No evidence: none. RC-7 to RC-12 were scored from code and are marked [code].
Targets: T1 6 clicks · T2 5 clicks · T3 0 extra words · T4 0 clicks · T2b 5 clicks (report)
Story (round 2): 215 words in [N] 02, 218 in [N] 06, 196 in [N] 06b (mock labels excluded, owner default) · 0 duplicate sentences · 0 hard + 0 failing soft tool-vocabulary hits · beats 6/6 in 02 and 06; in 06b the today beat fails ST-2
Plan (round 2): dimensions 7/7 · wrong citations 0 · reopened sets per change: §4 {Context} ([S] 30, 30b, 30c) §7 {Outcome + Success criteria} [code] §6 {Scope in / Scope out} [code] wording {} ([S] 47 + [code])
Places / cross-links / status words / checks: ~17 / not counted / 11 state strings (all allowed) plus 4 Workshop-internal / 7 kinds of check vs 100 / 213 / 104 / 54
Spec tensions observed: TEN-7, TEN-9, TEN-10 (unchanged from r2), TEN-12 (basis line still "Brief v1" after a wording edit), TEN-14 (resolved by owner default 1, implemented), TEN-15 (resolved by owner default 2, not implemented for §2: see the gate failure), TEN-16 (resolved by owner default 3); new: TEN-17 (the Scope lists end at the first full stop)
```

## Verdict

**FAIL, on one gate row.** Every round-2 gate failure is fixed, and every NE row now has evidence or a [code] score.

The failure is in one place. Fix 5 was meant to make Update Story keep the hand-written beat when §2 changes, and it does not. In [N] 06b the today scene reads:

> On Tuesday morning Theo opens the board and sees "For you 3". The list rule caps its result at five, and the badge shows that capped length.

This breaks the scene in three ways:

1. **The hand-written sentences are gone.** "The sidebar lists three rows…" and "Nothing on screen hints that twelve more items are waiting…" were dropped. In their place is §2's first sentence, with `needsYou` renamed to "the list rule". Owner default 2 says to keep the hand-written beat and splice in only the changed fact.
2. **The stale fact stayed and the new fact was pasted beside it.** If the rule caps at five, the badge shows 5, yet Theo "sees For you 3". The caption ("Today: the badge stops at 3…") and the before mock ("For you 3", "12 more") still say three.
3. **It no longer reads as one moment** for a newcomer. That is the ST-2 beat-2 requirement and the reason ST-6 asks for one concrete moment.

The cause is in `todayText()` in `sample.js` `buildStoryFromBrief`. When §2 changes, it returns the fixed frame `On Tuesday morning Theo opens the board and sees "For you 3". ` plus `plain(first new sentence)`.

**This is a judgement call, and the owner may overrule it.** Read literally, each of the six beats can still be pointed to, the scene names Theo with a time and an action, and no sentence starts in lowercase. On that reading ST-2 and ST-10 pass. **Every other row then passes, and the verdict would be PASS.** I fail ST-2 because two things meet here:
- The parent asked me to check the ST rows against this exact sentence.
- The owner default this round says what Update Story must do, and 06b does the opposite.

The fix is small (fix 1 below).

Everything else that r2 failed is now verified fixed:
- **Q18, OA16, 3e, T3:** there are no Agreed chips on decisions and no agent-state toasts. All 13 pairs are seen, so T3 = 0.
- **Q23, PR-7:** the Plan snapshot holds the old text and is labelled "agreed on Brief v1".
- **PC-2 → Q8:** "read and unread state" is one item.
- **ST-4:** "the agreed unit" is gone from [N] 06.
- **Q15:** both scene beats are marked while §4 is Changed, and why-now is marked after a §2 edit.
- **Header Agree:** it is hidden while the Plan is Changed.
- **Assumed path:** it is proven end to end: refused when incomplete, recorded with Theo, shown in §9, on Context and in Uncertainty, and it does not block agreement.

### Round-2 failures and NE rows: fixed?

| r2 row | r2 mark | Round 3 | Evidence |
|---|---|---|---|
| Q18 ★ (decisions "Agreed"; Connected / Disconnected / Request kept toasts) | F | **Fixed.** D07, D08 and D09 show only the kind label "Decision" with no state chip (`plan/index.js:140` `status: ''`). No captured toast and no source string names an agent or request state. | [S] 25, 51; [S] rc14a–c; §5 step 5 below |
| OA16 ★ ("Disconnected" toast) | F | **Fixed.** Disconnect and Connect agent produce no toast ([T] rc14a, rc14b). The R3 grep finds only the Workshop log record "Generated…". Agents still has only the Disconnect button, with no status label ([S] 42). | [S] rc14a–c, 42; [G] |
| Q23 ★ (Plan snapshot held the new §4 text) | F | **Fixed.** "Snapshot of Plan (agreed on Brief v1) · saved 20:17 by You · Cited section §4 changed." Every dimension reads "Agreed · Brief v1 · Product: You · Engineering: Theo". The cited §4 text shows the old text as the base, with the change marked as a diff. The Story snapshot works too ([S] 40b: "Snapshot of Story (Brief v1)", the after beat marked "Changed since this snapshot"). | [S] 39, 40b; `sample.js` `applyBriefSectionChange` snapshots before `sec.text = next` |
| Q24 ★ (via T3) | F | **Fixed.** T1 6, T2 5, T3 0, T4 0. | §4 targets below |
| PC-2 → Q8 ★ (scope split "read and unread") | F | **Fixed.** OUT: notifications outside the board (such as push) · read and unread state (D08) · role-based permissions · blocking-only filtering. IN has four items matching §6. A new edge case is reported as TEN-17 / fix 2. | [T] 25, 51, rc6 |
| ST-4 → Q5 ★ ("the agreed unit" in [N] 06) | F | **ST-4 fixed** in 06 and 06b (0 hard hits; the soft hit "sign-off" is ordinary English, as in r2). **Q5 still fails**, now through ST-2 on 06b (new). | [N] 02, 06, 06b |
| Q15 (only the after beat marked) | F | **Fixed.** [N] 06: "still being shaped" sits under the today and after beats, on its own line. [N] 06b (§2 Changed): today, after and why-now are marked; the headline, not-doing and when beats are not. | [N] 06, 06b; [S] 06b |
| PR-7 (snapshot text and "Brief v2" label) | F | **Fixed** (same as Q23). | [S] 39 |
| 3e status words | F | **Fixed.** §5 passes. | §5 |
| Q10 ★ (Assumed path) | NE | **Pass.** An empty assumption is refused with "Enter both the assumption text and a named owner" ([T] 48b). Recording it gives "Assumed (Theo): Count each outstanding action once until the team decides." on the U12 node, "ASSUMED (4) … (Theo)" in Uncertainty with "No blocking items.", and §10 shows "U12 · Owner: Theo" ([T] 48, 48c). | [S]/[T] 48, 48b, 48c |
| Q22 ★ (Task 23) | NE | **Pass [code].** A Workshop request stores `owner: reqViewer` when it starts, so a later View-as switch does not re-credit it (`workshop/index.js:601–605`). Every job checks `S._epoch`. A reset bumps `runEpoch` and drops stale results (`shell.js:128, 326`; `workshop/index.js:591–596, 658–661`). [S] 42: "Agents draft and propose only. People confirm…". | [code], [S] 42 |
| PC-4 ★ / OA4 ★ (§11 part) | NE | **Pass, with §11 accepted by the owner** (owner default 4; [S] 51a shows no Raise on §11). Placement is verified: Q2 raised on §5 hangs off **Approach** and Q3 raised on §7 hangs off **Outcome + Success criteria**, and both are listed in Uncertainty ([S] 51). As Lena (QA), U12 (addressed to Product) offers no Answer or Assume ([T] 51b). | [S] 51, 51a, 51b |
| PR-4 (Assumed styling) | NE | **Pass.** The node chip reads "Assumed · Theo". Uncertainty shows the owner. Answered is styled differently ([S] 29, 49). | [S] 48; [code] |
| PR-5 ★ (one item everywhere after answering) | NE | **Pass [code].** §10, the nodes, Uncertainty, the Workshop note, Search and the slide count all read the same `state.items` entry. The Workshop note uses its live status. Partly seen: Context, Uncertainty and Approach agree in [S] 29 and 49. RC-7 was not run. | [code] |
| PR-8 (slide typing) | NE | **Pass [code].** The slide key handler returns early for `INPUT`, `TEXTAREA` and contenteditable targets (`presentation/index.js:399–400`). No slide body is contenteditable. A raise calls `raiseUnclearItem` with `by: viewer` (`:372–376`). | [code] |
| PR-12 (For you rows land correctly) | NE | **Pass [code].** K1 → `#brief/sN`, K2 → the item node, K3 → the first Changed dimension, K4 → Story. [S] rc4-foryou-you and -ines show the right rows after the §2 edit (K1 "§2 Problem and why now · Changed · Product", K4 "Update Story · Out of date · Based on Brief v1"; badge 2). Theo, Kai and Lena have 0, because no re-agreement is possible while §2 is unconfirmed. | [code], [S] rc4-foryou-* |
| PR-13 (Assumed does not block Agree) | NE | **Pass.** After §7 is confirmed again while U12 is Assumed, "Agree as Product disabled=false" ([S] 48e). While §7 is Changed, both roles see Agree disabled with the title "Confirm §7 in Brief first." ([S] 48, 48d). | [S] 48, 48d, 48e |
| OLD-6 (8 of 9 searches) | NE | **Pass.** "PR #313", "Evolution", "Task map", "Feature map", "Version Story", "Publish", "v2.7.0" and "C3" each return "No matches." | INDEX RC-13 |
| §5 coverage of Item · Assumed | NE | **Seen.** "Assumed" on U12, and "Assumed · Theo" in the inventories. Coverage is 13/13. | [S]/[I] 48 |
| r2 latent defect: today = why-now after a §2 edit (ST-3) | — | **Fixed.** In 06b why-now is distinct ("In our latest rehearsal…"), with 0 duplicates and 0 shared 8-word runs. A new defect replaced it: see the gate failure. | [N] 06b |
| Fix 7: inline marker | — | **Fixed.** `shapingTag` is a standalone block; [N] 06 and 06b show the marker on its own line. | [S] 06b |
| Fix 8: header Agree while Changed | — | **Fixed.** [S] 30b has no header Agree while the Plan is Changed. [T] 49 lists only "Agree Context as Engineering". | [S] 30b, 49 |
| Fix 10: Context overlap and the "No Story yet" h1 | — | **Fixed.** Context, U12 and the decisions no longer overlap ([S] 25, 51). The empty Story h1 reads "Nothing to read yet" ([T] 03). | [S] 25, 51; [T] 03 |

### Q24 targets

| ID | Target | Result | Mark | Evidence |
|---|---|---|---|---|
| T1 ★ | ≤ 6 | **6**: Plan → Each action once → Agree as Product → Avatar → Theo → Agree as Engineering. Agreed, with You and Theo named and Brief v1 on every dimension. Zero-blocker variant: **5**. From a new Brief: not logged, report only (RC-9). | Pass | INDEX T1, T1-zero; [S] 28 |
| T2 ★ | ≤ 5, owner only | **5**, all by You, with 2 checks (Accept, Confirm). It ends at Brief v2 with "9 of 9 owned sections confirmed". The Story is Out of date and was not updated by itself ([T] t2-story-after: "Based on Brief v1 · the Brief has changed since"). | Pass | INDEX T2 |
| T3 ★ | 13 pairs, 0 extra | **0 extra**, 13/13 seen, no binding misuse. | Pass | §5 |
| T4 ★ | ≤ 4 | **0** (a fresh load lands on the populated Story). | Pass | [S] 01, old routes |
| T2b | report | **5**, using the per-dimension Agree on Context for each role. The capture script targets `/^Agree Context as Product/` and `/^Agree Context as Engineering/`; INDEX prints the shorter labels. After one role, the Plan stays Changed at "6 of 7" ([S] 30b). After both, it is Agreed at 7 of 7, with Context on Brief v2 and the other six on Brief v1 with their actors ([S] 30c). | Report | INDEX T2b; [S] 30b, 30c |

### Fix list for Neon, in priority order

1. **Splice the changed fact into the hand-written today scene. Never paste a Brief sentence into a beat.** This fixes ST-2 → Q5 and ST-10, and implements owner default 2.
   - **Where:** `sample.js` `buildStoryFromBrief`, `todayText()`. Today, when §2 changes it returns the fixed frame (`On Tuesday morning Theo opens the board and sees "For you 3". `) plus `plain(first new sentence)`.
   - **Do instead:**
     - Keep the default today prose.
     - Read the cap from §2: the word or digit before "result at" / "caps … at". Write it into every place the scene uses it: "For you N", "lists N rows", "fifteen minus N" more items, the caption "Today: the badge stops at N…", and the before mock ("For you N", "M more waiting items").
     - If no number can be read from the changed §2, leave the hand-written beat exactly as it was. It already carries "still being shaped".
   - **Same rule for `afterText()`:** today, any §4 meaning edit other than the seed edit falls through to frame + `plain(changed sentence)`, which pastes a Brief sentence into the after beat.
   - **Remove the code-identifier renames from `plain()`** (`needsYou` → "the list rule", etc.). Once no Brief sentence is pasted, they are not needed. If they stay, they only hide leftovers.
   - **Pass check:** rerun "RC-4". In [N] 06b the today beat reads as one moment (for example: `sees "For you 5". The sidebar lists five rows, … Nothing on screen hints that ten more items are waiting…`). The caption and the before mock say 5. ST-3 (0 duplicates), ST-4 (0 hard), ST-5 (≤ 220) and ST-10 (grep clean) all pass on 06b.
2. **Make the Scope lists show everything in §6** (TEN-17; not a gate failure today).
   - **Where:** `plan/index.js:28–41`. `parseScope` captures `In scope:` and `Out of scope:` only up to the first `.`, so anything added after a full stop never reaches the node.
   - **What RC-6 showed:** the capture appended ", and email digests" to §6. The Brief is v4 and Details shows the full live §6 text. But the Scope node's OUT list stays at four items ([T] rc6).
   - **Do instead:** read each list up to the next `In scope:` / `Out of scope:` label or the end of the section, splitting on `,`, `;` or a full stop. Or, if §6 has text that falls in neither list, show that text under the lists.
   - **Pass check:** rerun RC-6. The OUT list ends "… blocking-only filtering · email digests" (or the leftover text shows under the lists).
3. **Capture script hygiene** (not a product fix).
   - The T2b log prints "Agree as Product/Engineering", but the clicks were the per-dimension "Agree Context as …" buttons. Log the accessible name that was actually clicked.
   - Number T2b from 1. It currently starts at "2.".
   - Before the next round, run RC-7 to RC-12 so the [code] rows get browser evidence.
4. **Optional wording.** `workshop/index.js:974` `toast('Connected · click the dot to label it (optional)')` is about linking two artifacts, not the agent. It is not counted, but "Linked · click the dot to label it" avoids reusing the agent-state word that r2 removed.

### Design-director read

- **The Plan, Brief and History surfaces now tell one consistent story.** A §4 change makes only Context Changed. The header steps back while one dimension is open. One role's signature leaves the Plan Changed with "Product signed (You) · waiting on Engineering", and the second role closes it. History shows the old contract against its own version, with the change marked as a diff, the same pattern the Brief already uses.
- **The Story is the weak seam.** The default Story ([N] 02) and the §4 update ([N] 06) read like a person wrote them. The §2 update ([N] 06b) reads like a template that ran out of hand-written text. A newcomer reading 06b sees two numbers that disagree, in the one beat meant to make the problem concrete. That is why this round fails on the Story and not anywhere else.
- **The Assumed path is quiet and correct.** It refuses an incomplete assumption with a clear reason, names the owner wherever the item shows, and lets agreement proceed. No extra state was invented to do this.

---

## Scores per row

Rows that r2 passed and that no round-3 change touches keep their r2 mark. For those, the note says "r2 stands", and the r2 evidence is still in the recaptured set.

### Navigation and demo

| ID | Mark | Notes |
|---|---|---|
| Q16 ★ | P | r2 stands. Alt keys and mobile [code] (RC-11 not run). |
| Q17 | P | r2 stands. |
| Q28 | P | r2 stands. |
| Q29 ★ | P | r2 stands. |
| Q25 ★ | P | r2 stands; [code] for the four uploads and the double Generate (RC-12 not run). |
| Q26 ★ | P | r2 stands. |

### Understand: Story (round 2)

| ID | Mark | Notes |
|---|---|---|
| Q5 ★ | **F** | Fails through **ST-2** on [N] 06b (judgement; see the verdict). On [N] 02 and 06, every ST row passes and the Q5 tech grep has 0 hits. The status bar keeps Up to date / Out of date, "Based on Brief vN", Update Story, History and Open Brief ([T] rc4-story-out-of-date: "Out of date · Based on Brief v1 · the Brief has changed since"). |
| Q6 ★ | P | [T] rc4-story-out-of-date, [T] t2-story-after and [S] 06b. After a meaning edit the Story is Out of date with the real basis. Ines can update, and afterwards it is "Up to date · Based on Brief v2". There is still one Story. Wording-only: [S] 47 Up to date (see TEN-12). |
| Q15 | **P** | [N] 06 (§4 Changed): today and after are marked; the other four are not. [N] 06b (§2 Changed): today, after and why-now are marked; the headline, not-doing and when are not. Both scenes cite `['s2','s4']` (owner default 1). The phrase is exact and on its own line. |

### 2a. Story narrative rules (round 2)

| ID | Mark | Notes |
|---|---|---|
| ST-1 ★ | P | r2 stands. There are no section headings. |
| ST-2 ★ | **F** | [N] 02 and 06: six beats, in order. **[N] 06b: the today beat is not one scene.** It reads `sees "For you 3". The list rule caps its result at five, and the badge shows that capped length.` The hand-written sentences were replaced by a Brief sentence that contradicts the remaining one, the caption ("stops at 3") and the before mock ("For you 3", "12 more"). Judged merged out of recognition. Fix 1. |
| ST-3 ★ | P | Sentences: 14 in 02, 14 in 06, 13 in 06b. In all three: 0 duplicates, 0 contained sentences, 0 shared 8-word runs. The r2 latent today = why-now defect is gone. |
| ST-4 ★ | **P** | Hard grep: 0 in 02, 06 and 06b. Soft hits: "sign-off" in prose (an approval in the project, ordinary English, as r2 judged) and "Sign-off" in the mock. "The agreed unit" is gone; `plain()` rewrites it. |
| ST-5 ★ | P | 215 / 218 / 196 words for 02 / 06 / 06b: prose and captions, without the 57 mock-label words (owner default 3) or the markers. |
| ST-6 ★ | P | Theo is in both scenes in 02, 06 and 06b, with a time, a screen and an action. The defect in 06b is that the scene contradicts itself; it is scored under ST-2. |
| ST-7 ★ | P | r2 stands. The today image is the real Workshop screenshot, and the after picture is the same screen changed. |
| ST-8 ★ | P | No sentence about the planning process in 02, 06 or 06b. |
| ST-9 | P | "1 question still open" in 02. "0 questions still open" in 06 and 06b once U12 is answered (the agreed preset). Link and Back [code] (RC-11 not run). |
| ST-10 | **F** | 02 and 06: clean. **06b:** no lowercase starts and no `{`, `undefined` or `null`. But "The list rule caps its result at five, and the badge shows that capped length." is a Brief sentence about the code (`needsYou`), with the identifier renamed and pasted beside a contradicting one. It does not read as written by a person. Fix 1. |

### Shape: Brief and Presentation

| ID | Mark | Notes |
|---|---|---|
| Q1 ★ | P | r2 stands; deep links [code] (RC-11). |
| Q2 ★ | P | r2 stands. §10 and §11 have no status. |
| Q3 ★ | P | r2 stands. |
| Q12 ★ | P | r2 stands. |
| Q13 ★ | P | r2 stands. |
| Q7 ★ | P | r2 stands. |
| Q14 | P | [code] (RC-8 not run). Typing in the raise field does not move slides, and a raise is credited to the viewer (see PR-8). |

### Agree: Plan (round 2)

| ID | Mark | Notes |
|---|---|---|
| Q8 ★ | **P** | The map has the Epic in the centre and seven dimensions around it ([S] 25, 51). **RC-6 ([T] rc6):** after the §3, §6 and §8 edits (Brief v4), Outcome shows "…Kai also u…" (truncated) and Commitment shows "…Pilot review moves to 15 Jan 2027." with no Plan edit. Scope's lists did not pick up ", and email digests", which the capture appended after §6's final full stop ("filtering., and email digests"), but Scope Details shows the full live §6 text under "Cited Brief sections (live)" (`plan/index.js:694–700`). Passed because the dimension shows the live section. The node-list gap is reported as TEN-17 / fix 2. There is no Plan text editor. |
| Q11 ★ | P | Epic → 7 dimensions → D07–D09 and items only. The PC-7 grep is clean. |
| Q20 ★ | P | [T] 25: each dimension cites its sections with current headings. After agreement, each dimension shows its own Brief version ([S] 30c: Context v2, the others v1). Click-through and Back [code]. |
| Q4 ★ | P | r2 stands. Q2 and Q3 each show once with one id, on their dimension and in Uncertainty ([S] 51). [code] for Search (RC-7). |
| Q10 ★ | **P** | See the fixed table: refused when incomplete, recorded with Theo, and shown on Context, in Uncertainty and in §10. |
| Q27 ★ | P | r2 stands ([S] 26, 29, 49). |
| Q9 ★ | P | [S] 27/30b: one role leaves the Plan unagreed. [S] 48 and 48d: Agree is disabled for You and Theo with "Confirm §7 in Brief first." Lena has no Agree. |
| Q21 ★ | P | (b) [S] 30, 30b, 30c, 49: only Context reopens, per-dimension Agree appears only on Context, and after both roles agree it alone moves to v2. (a) [S] 47 + [code]. (c)/(d)/(e) [code] by `cites.includes(secId)`. History: [S] 39 is now correct. |

### 2a′. Plan Contract rules (round 2)

| ID | Mark | Notes |
|---|---|---|
| PC-1 ★ | P | r2 stands. |
| PC-2 ★ | **P** | Scope In/Out match §6 ([T] 25). Commitment shows 8 Jan 2027, with "Responsible: Product (You, Ines) · Engineering (Theo, Kai) · QA (Lena)" (TEN-10). Uncertainty lists every Assumed item with its owner and every Blocks item by id ([T] 48, 51). Approach summarises §5. |
| PC-3 ★ | P | r2 stands. |
| PC-4 ★ | **P** | Items raised on §5 and §7 hang off Approach and Outcome ([S] 51). §11 is accepted by the owner. |
| PC-5 ★ | P | r2 stands. |
| PC-6 ★ | P | Only Context is Changed. Only Context offers Agree ([T] 49: one button), with no header Agree ([S] 30b). One role leaves the Plan Changed (30b). |
| PC-7 ★ | P | `grep -rnE "\bParts?\b|\bC[123]\b"` over v5: 0 hits. RC-13 "C3": No matches. |

### Shared rules

| ID | Mark | Notes |
|---|---|---|
| Q18 ★ | **P** | §5 passes, with no extra strings and no binding misuse. |
| Q19 ★ | P | [S] rc4-foryou-*: You and Ines get K1 (§2 Changed) and K4 (Update Story), badge 2. Theo, Kai and Lena get 0 (badge empty). The badge equals the row count for all five. r2's 31–37 still hold. |
| Q22 ★ | **P [code]** | See the fixed table. |
| Q23 ★ | **P** | [S] 39 (Plan) and 40b (Story): old values, correct version, change marked. |
| Q24 ★ | **P** | T1 6 · T2 5 · T3 0 · T4 0. |

### 2b. Owner answers

| ID | Mark | Notes |
|---|---|---|
| OA1 ★ | P | r2 stands. |
| OA2 | P | r2 stands; [code] (RC-12). |
| OA3 | P | K4 only for You and Ines ([S] rc4-foryou-*). |
| OA4 ★ | **P** | Placement and authority are verified ([S] 51, 51b). §11 is accepted by the owner. |
| OA5 | P | r2 stands. |
| OA6 ★ | P | r2 stands. |
| OA7 | P | [S] 40b: the Story snapshot is in History. |
| OA8 | P | r2 stands. |
| OA9 ★ | P | r2 stands; [S] 48/48e. |
| OA10 | P | r2 stands. |
| OA11 ★ | P | r2 stands. |
| OA12 ★ | P | r2 stands. The Workshop-internal Open, Resolved, Personal and Shared stay inside the Workshop. |
| OA13 | P | [S] 47: a wording-only edit leaves the Story Up to date with no K4. |
| OA14 | P | r2 stands. |
| OA15 | P | T2 and T2b are logged separately. |
| OA16 ★ | **P** | No status label in Agents ([S] 42) and no agent-state toast ([S] rc14a–c; [G]). |

### 2c. Round 2 tasks

| ID | Mark | Notes |
|---|---|---|
| R3 | P | The R3 regex over the source has one hit: `workshop/index.js:676`, "Generated Brief v1 from N Checked sources", a log record (allowed). |
| R4 ★ | P | r2 stands. U12's "Each action once" carries "Agent suggestion" and is not preselected ([T] 25, 51). |
| R5, R6, R7 | P | r2 stands. |

### 3. Cuts

| ID | Mark | Notes |
|---|---|---|
| 3a Places | P | r2 stands. |
| 3b Routes | P | All 7 old routes land on the Story with no errors (INDEX). OLD-6: all 8 RC-13 searches return "No matches.". |
| 3c Data/terms | P | `publish` appears only in a code comment (`workshop/index.js:114`). |
| 3d For-you kinds | P | K1 and K4 in rc4. K2 and K3 per r2. |
| 3e Status words | **P** | §5. |

### Principle rows (§6)

| ID | Mark | Notes |
|---|---|---|
| PR-1 ★ | P | r2 stands. |
| PR-2 | P | r2 stands. |
| PR-3 ★ | P | Every check in the T1 and T2 logs is a human click by the right role. No simulated signer. |
| PR-4 | **P** | Fixed table. |
| PR-5 ★ | **P [code]** | Fixed table. |
| PR-6 | P | r2 stands. |
| PR-7 | **P** | [S] 39. |
| PR-8 | **P [code]** | Fixed table. |
| PR-9 ★, PR-10 | P | r2 stands. |
| PR-11 | P | §4 → {Context} ([S] 30–30c); §7, §6 and wording [code]. |
| PR-12 | **P [code]** | Fixed table. |
| PR-13 | **P** | [S] 48e. |
| PR-14, PR-15 | P | r2 stands. |

**Count:** 35 non-gate rows, as in r2. 1 fails (ST-10).

---

## §5 The 13 status words

**Step 1, subset (captures): Pass.**
- Across every [I] file, the `label` and `attr` entries that name a state are the 11 strings, plus the OA12 Workshop "Open".
- Records: "Agreed · Brief v1", "Plan Agreed · Brief v1", "Context Agreed · Brief v2", "Assumed · Theo", "Assumed (3)/(4)", "Accepted meaning change · You", "Added by …".
- The required copy "still being shaped".
- No Connected, Disconnected, Request kept or Offline anywhere.

**Step 2, binding: Pass.** Decisions D07–D09 carry no state chip, only the kind label "Decision" ([S] 25, 51). Every other word sits on its own object, as r2 listed.

**Step 3, coverage: 13 of 13.**

| Pair | Seen in |
|---|---|
| Section Draft | [S] 11 |
| Section Confirmed | [S] 12 |
| Section Changed | [S] 19, rc4 |
| Item Blocks | [S] 25, 51 |
| **Item Assumed** | **[S] 48** ("Assumed", "Assumed · Theo") |
| Item Answered | [S] 29, 49 |
| Plan Draft | [S] 25 |
| Plan Agreed | [S] 28, 30c |
| Plan Changed | [S] 30, 30b |
| Story Up to date | [S] 01, 06b |
| Story Out of date | [S] 04, rc4-story-out-of-date |
| Source Checked | [S] 08 |
| Source Not checked | [S] 08, 13 |

**Step 4, net regex on [T]: Pass.** The allowed hits are the same as in r2:
- "Open" in action labels and section titles, and as the Workshop thread state;
- "Proposed change";
- "Accepted meaning change";
- "Added by";
- "Unverified:" inside finding content.

**Step 5, source: Pass.** Main regex over `v5/**/*.js`:
- Open ×24, Added ×6, Proposed ×5, Accepted ×5: actions, titles and records, as in r2.
- Shared ×3 and Personal ×1: the Workshop annotation chip (OA12) and two comments.
- Resolved ×2, Removed ×2, Edited ×1: Workshop log records and `'Removed artifact'`.
- Unverified ×1: sample finding text.

The R3 regex finds "Generated" once (a record).

The r2 failures are gone:
- `toast('Connected')`, `toast(on?'Connected':'Disconnected')` and "Request kept" have no hits.
- The Workshop now says "Connect your agent to send this request." (`workshop/index.js:604, 744`), an instruction.

Two borderline strings are not counted:
- "Drafting… N%" on the busy button (`:406`).
- The link toast "Connected · click the dot…" (`:974`; fix 4).

**Result: §5 passes. T3 = 0.**

---

## §6 Principles at risk

There are no new principle failures. The Story principle "reads as written by a person" is the one at risk, through the §2 Update Story path (ST-2 and ST-10 above). Every other PR row passes.

---

## §8 Spec tensions

| ID | What v5 does |
|---|---|
| TEN-7 | Unchanged from r2 [code]. A new blocker reopens the dimensions citing its section. Uncertainty is not reopened by a blocker raised elsewhere. |
| TEN-8 | Scored R1: decisions on Approach. |
| TEN-9 | Unchanged [code]. Answering after agreement adds a decision on Approach without making Approach Changed. |
| TEN-10 | Unchanged. "Responsible" is built from the seeded people list by role group (`plan/index.js` `dimensionBodyHTML`), not from a Brief section. |
| TEN-12 | Unchanged. After the wording-only §2 edit, the Brief is v2 and the Story reads "Up to date · Based on Brief v1" ([T] 47). |
| TEN-14 | **Resolved by owner default 1 and implemented.** Both scenes cite §2 and §4 and are marked when either is not Confirmed ([N] 06, 06b). |
| TEN-15 | **Resolved by owner default 2, but not implemented for §2.** [N] 06 keeps the hand-written after beat for the seed §4 edit. [N] 06b replaces the today beat with a Brief sentence. Fix 1. |
| TEN-16 | **Resolved by owner default 3.** The mock labels are excluded: 215 / 218 / 196 words. |
| **TEN-17 (new)** | The Scope node builds its In/Out lists from the first sentence after each label. Text added to §6 after a full stop shows in Details (live) but not in the lists ([T] rc6). The rubric asks for lists "that match §6". The owner should say whether the lists must cover all of §6 or only the In/Out sentences. Fix 2 removes the question. |

---

## Baseline comparison

| Measure | Parallel (map §5) | v5 round 2 | v5 round 3 |
|---|---|---|---|
| Places | 100 | ~17 | ~17 (unchanged) |
| Cross-links | 213 | not counted | not counted |
| Status word families | 104 | 14 strings (11 + 3 extra) plus 4 Workshop-internal | **11** strings (all allowed) plus 4 Workshop-internal (Open, Resolved, Personal, Shared) |
| Checks or approvals | 54 | 7 kinds | 7 kinds |
| J1 Newcomer | 0–4 clicks | 0 | **0** (T4) |
| J2 Idea → first Brief | 7 clicks | 3 | **3** (INDEX J2) |
| J3 Brief → agreed Plan | 11 clicks, 4 checks | 6 | **6**, 3 checks (T1); 5 with no blocker |
| J5 Everything that needs me | 4 clicks | 1 | **1** |
| J6a Material change → re-confirm | 19 clicks, 8 checks | 5 | **5**, 2 checks (T2) |
| J6b Re-confirm an agreed decision | 10 clicks, 4 checks | 5 | **5**, 2 checks (T2b) |

---

## Recaptures still needed

Each of these turns a [code] row into browser evidence. None changes the verdict.

| ID | Rows | What |
|---|---|---|
| RC-4 again | ST-2, ST-3, ST-4, ST-5, ST-10 | After fix 1: the same §2 three → five meaning edit, Update Story as Ines, then dump `06b-story-narrative.txt` and the before mock. Also a §4 meaning edit other than the seed, to check `afterText()`. |
| RC-6 again | Q8, PC-2, TEN-17 | After fix 2: the same appends, then the Scope node lists. |
| RC-7 | Q4, PR-5 | As in r2. |
| RC-8 | Q14, PR-8 | As in r2. |
| RC-9 | T1 from a new Brief | As in r2 (report only). |
| RC-10 | Q22 | As in r2. |
| RC-11 | Q16, Q1, Q2, Q20, ST-9, PR-12 | As in r2. |
| RC-12 | Q25, OA2 | As in r2. |

---

## Notes

**Word counts.** Counted on the narrative dumps as prose plus captions, without the 57 mock-label words or the "still being shaped" markers. The dump headers (`words=262` in 06b) include the mock labels.

**INDEX notes.**
- "Failed or impossible steps: None."
- The parallel check reports "(no changes)".
- `apps/web/prototype/v5/` has no `.omc` or `.claude` folders.

**RC-6 append.** The capture appended text to the end of each textarea. For §6 that produced "…blocking-only filtering., and email digests". This awkward input is why Q8 is a pass with a tension, not a failure. A cleanly written second Out-of-scope sentence would be dropped from the node lists in the same way (fix 2).

**06b after beat.** It is the unchanged hand-written after beat, which is correct, because §4 did not change. Why-now is also unchanged. It still says 3 of 15, which is a rehearsal fact and not the cap, so it is consistent.

**Next step if the owner overrules ST-2/ST-10 on 06b.** The verdict line becomes PASS, with no gate failures and 0 other failures. Fix 1 would still be the most valuable change before the Story is shown to a newcomer after a §2 edit.
