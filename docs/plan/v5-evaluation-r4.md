# v5 evaluation, round 4 (delta)

**Evaluated:** `apps/web/prototype/v5/` (served at `/v5/`), round 4 build
**Rubric:** [v5-rubric.md](v5-rubric.md) (round 2 rows), with the four owner defaults listed in r3
**Base report:** [v5-evaluation-r3.md](v5-evaluation-r3.md). This report is a delta. Any row not named below keeps its r3 mark and r3 note.
**Changes this round:** [v5-build-log.md](v5-build-log.md) "Round 4" (Neon: r3 fixes 1, 2 and 4). The parent did r3 fix 3: the T2b log now records the clicked label and is numbered from 1.
**Evidence:** [v5-check/evidence/](v5-check/evidence/), fully recaptured: 76 screenshots and 0 failures. I read the [N] 02, 06 and 06b dumps, [S] 06b-story-after-s2, [S]/[T] rc6-plan-live-text, INDEX.md, every [I] file (for §5) and every [T] file (for §5). I also read the round-4 code (`sample.js` `buildStoryFromBrief`, `story/index.js` `renderBeatVisual`, `plan/index.js` `parseScope`) and ran `buildStoryFromBrief` in Node on three §2 edits. No browser was run.
**Date:** 2026-12-20

```
v5 verdict: PASS
Gate rows failed: none
Other rows failed: 0 of 35
No evidence: none. RC-7 to RC-12 are still scored from code ([code]); see "Recaptures still needed".
Targets: T1 6 clicks · T2 5 clicks · T3 0 extra words · T4 0 clicks · T2b 5 clicks (report)
Story (round 2): 215 words in [N] 02, 218 in [N] 06, 215 in [N] 06b (mock labels and markers excluded) · 0 duplicate sentences · 0 hard + 0 failing soft tool-vocabulary hits · beats 6/6 in 02, 06 and 06b
Plan (round 2): dimensions 7/7 · wrong citations 0 · reopened sets per change: §4 {Context} ([S] 30, 30b, 30c) §7 {Outcome + Success criteria} [code] §6 {Scope in / Scope out} [code] wording {} ([S] 47 + [code])
Places / cross-links / status words / checks: ~17 / not counted / 11 state strings (all allowed) plus 4 Workshop-internal / 7 kinds of check vs 100 / 213 / 104 / 54
Spec tensions observed: TEN-7, TEN-9, TEN-10, TEN-12 (unchanged); TEN-15 now implemented; TEN-17 resolved by fix 2; new: TEN-18 (the real today screenshot vs a changed §2 fact)
```

## Verdict

**PASS.** The one r3 gate failure (ST-2 → Q5 on [N] 06b) and the one non-gate failure (ST-10 on 06b) are fixed. No regression shows in [N] 02 or 06.

[N] 06b's today beat now reads as one hand-written moment, with the changed fact spliced in:

> On Tuesday morning Theo opens the board and sees "For you 5". The sidebar lists five rows, and clicking the badge jumps straight to the first one. Nothing on screen hints that ten more items are waiting behind them, including an approval that needs his sign-off.

The prose, the caption ("Today: the badge stops at 5…"), the before mock ("For you 5", five rows, "10 more waiting items stay out of sight.") and the alt text all say 5. The after mock's "For you 15" matches the total. No Brief sentence is pasted into the today or after beat, and the code-identifier renames are gone from `plain()`.

The parent asked one question: the real screenshot still shows "For you 3". My answer is that this is acceptable and fails no ST row. It is reported as TEN-18, and the alt text is listed as a follow-up. See the next section.

### Parent question: the today screenshot shows "For you 3" while the prose and caption say 5

**Judgement: acceptable as the real evidence picture. It is not a contradiction under the ST rows.** Reasons:

1. **The rubric fixes the picture.**
   - ST-2 beat 2 asks for "the real Workshop screenshot (Epic board · For you 3)".
   - ST-7 asks that the scene-today image be the real Workshop screenshot, and it fails a placeholder or an image traced to no source.
   - PR-15 asks that the scene-today picture be the observed screenshot.

   v5 cannot show a "For you 5" photo without inventing evidence. That would fail ST-7 and PR-15.
2. **The mismatch comes from the test input, not from the Story.** The RC-4 edit changes only `three → five` in §2's first sentence. The edited Brief then disagrees with Theo's Checked source, which still says "The badge reads For you 3 and Needs you lists three rows" (`sample.js:36`). It also disagrees with its own unchanged rehearsal sentence ("Engineering saw 3 of 15"). The Story follows the Brief, which is what owner default 2 asks for. The photo stays the observed evidence, and the beat carries "still being shaped".
3. **It is consistent with r3.** r3 fix 1 asked for the number to change in the prose, the caption and the before mock. It deliberately left out the real screenshot. The r3 failure was a beat that contradicted itself in its own prose and pasted a code sentence. Neither is true now.
4. **The beat is still one recognisable moment** (ST-2), with Theo, a time, a screen and an action (ST-6). Nothing in it is a template leftover (ST-10).

**The one real defect is the alt text.** `story/index.js:40` writes `alt="Epic board today showing For you ${cap}"`, so in 06b it says the photo shows "For you 5". It shows 3. Alt text should describe the image. No row scores alt-text accuracy: ST-4 checks alt text for vocabulary only, and it passes. So this is a follow-up, not a failure (follow-up A).

The question for the owner is TEN-18.

### r3 fix list: done?

| r3 fix | Round 4 | Evidence |
|---|---|---|
| 1. Splice the changed fact into the hand-written today scene; never paste a Brief sentence into today or after; remove identifier renames | **Done.** `todayText()` keeps the default prose and fills in the cap, the rows and the remainder (`sample.js:500–505`). If no cap can be read from §2, it keeps the previous beat. `afterText()` only maps "updating immediately" and the preview count; otherwise it keeps the previous or default beat (`:507–519`). `story.scene = {cap,total}` drives the caption, the alt text and the before mock (`story/index.js:33–56`). `plain()` has no `needsYou` or `EpicBoard` renames. | [N] 06b; [S] 06b; [code]; Node probe |
| 2. Scope lists show everything in §6 (TEN-17) | **Done.** `parseScope` reads each list up to the next label or the end of §6 (`plan/index.js:28–51`). RC-6: OUT ends with "… blocking-only filtering · email digests" (5 items). The default stays at 4 IN / 4 OUT, and "read and unread state (D08)" is still one item. | [T]/[S] rc6; [T] 25, 51 |
| 3. Capture hygiene (parent) | **Done for the T2b log:** it is numbered 1–5 and records "Agree Context as Product" and "Agree Context as Engineering", the labels that were clicked. **Not done:** RC-7 to RC-12 still have no browser evidence. | INDEX T2b |
| 4. Link toast wording | **Done.** `workshop/index.js:974` `toast('Linked · click the dot to label it')`. The log record "Connected A to B" stays; it is a record. | [G] |

### Rows rescored this round

These are the rows whose code or evidence changed. Every row not listed keeps its r3 mark.

| ID | r3 | r4 | Notes |
|---|---|---|---|
| Q5 ★ | F | **P** | All ST rows pass on 02, 06 and 06b. The Q5 tech grep has 0 hits on all three. The status bar reads "Up to date · Based on Brief v2" with History and Open Brief ([S] 06b). |
| ST-2 ★ | F | **P** | 06b: six beats in order. The today beat is one moment with the changed fact spliced in (quoted above). The today image is the real screenshot (TEN-18). Not-doing and when are unchanged and still match §6 and §8. |
| ST-3 ★ | P | P | 14 sentences each in 02, 06 and 06b. 0 duplicates, 0 contained sentences, 0 shared 8-word runs. |
| ST-4 ★ | P | P | Hard grep, including alt text and captions: 0 hits in all three. Soft: "sign-off" (prose) and "Sign-off" (mock) only, ordinary English, as in r2 and r3. |
| ST-5 ★ | P | P | 215 / 218 / 215 words for 02 / 06 / 06b. The 06b mock now has 65 label words (five before-rows); they are excluded under owner default 3. The dump header `words=289` includes them. |
| ST-6 ★ | P | P | Theo in both scenes, on Tuesday morning, opening the board, in all three dumps. |
| ST-7 ★ | P | **P (judgement)** | The today image is still `captures/ab-epic-board.png`, which is Workshop source `board`. The after picture is the same screen, labelled as after. The photo's "For you 3" next to the 06b caption's 5 is accepted; see the parent question and TEN-18. |
| ST-9 | P | P | "0 questions still open" in 06 and 06b, "1 question still open" in 02. The link is [code] (RC-11). |
| ST-10 | F | **P** | 06b: no lowercase starts, no `{`, `undefined`, `null` or `NaN`, no code sentence. The r3 sentence "The list rule caps its result at five…" is gone. |
| Q15 | P | P | 06b: today, after and why-now carry "still being shaped" on their own lines. The headline, not-doing and when do not. 06: today and after only. |
| Q6 ★ | P | P | Unchanged behaviour. [T] rc4-story-out-of-date, then [S] 06b Up to date on Brief v2. |
| Q8 ★ | P (with TEN-17) | **P** | RC-6 ([T] rc6, Brief v4): the Scope OUT list now includes "email digests", and Outcome and Commitment show the live text. The tension is gone. |
| PC-2 ★ | P | P | Scope In/Out match §6 in the default ([T] 25, 51) and after the append (rc6). |
| PR-15 | P | P | The observed photo is the observed screenshot. The after picture is captioned "The same screen after". |
| PR-1 ★ | P | P | [N] 02 is unchanged (215 words, same beats). |
| Q18 ★ / 3e / OA16 ★ | P | P | §5 rerun below passes. |
| OA15 | P | P | T2 and T2b are logged separately, and T2b now names the per-dimension buttons. |
| Q24 ★ / T2b | P / report | P / report | T1 6 (zero-blocker 5) · T2 5 · T3 0 · T4 0 · T2b 5. The T2b log now matches the clicks. |

**Count:** 35 non-gate rows, as in r3. 0 fail. Gate failures: 0.

---

## §5 The 13 status words (rerun on the fresh evidence)

**Step 1, subset: Pass.** I listed every `label` and `attr` entry in all 76 [I] files. The entries that name a state are the 11 strings (Draft, Confirmed, Changed, Blocks, Assumed, Answered, Agreed, Up to date, Out of date, Checked, Not checked), the counted forms ("Blocks (1)/(3)", "Assumed (3)/(4)", "Assumed · Theo") and records ("Agreed · Brief v1", "Product agreed Context", "Accepted meaning change · You", "Added by", "rev 1 · Checked", "Product · Confirmed", "Answered: Each action once", "Changed since this snapshot"). The Workshop "Open" appears only in [I] 08, 41 and rc14c (OA12). Three strings are not status words:
- "Owned by ." is how the inventory flattens "Owned by **Product**.".
- "Simulated agent" is the prototype eyebrow in Agents.
- "Read-only snapshot" is History copy.

**Step 2, binding: Pass.** Same as r3. D07–D09 carry only "Decision". "Confirmed" appears only on sections and "Agreed" only on the Plan and its dimensions. The rc6 toast "Brief v4 saved · §8 is now Changed" names a section's own state.

**Step 3, coverage: 13 of 13.**

| Pair | Seen in |
|---|---|
| Section Draft / Confirmed / Changed | [I] 11 / 12 / 19 |
| Item Blocks / Assumed / Answered | [I] 25 / 48 / 29 |
| Plan Draft / Agreed / Changed | [I] 25 / 28, 30c / 30 |
| Story Up to date / Out of date | [I] 01, 06b / 04 |
| Source Checked / Not checked | [I] 08 |

**Step 4, net regex over all [T]: Pass.** The hits are:
- Open ×174: action labels, "Open questions" titles and the Workshop thread state.
- Needs you ×56: always inside Workshop source content quoting the project's old screen ("The badge reads For you 3 and Needs you lists three rows"). The badge and the screen are the project's subject (TEN-11), so this is allowed.
- Unverified ×6: inside finding content.
- Added ×3: "Added by" records.
- Proposed ×1: "Proposed change".
- Accepted ×1: "Accepted meaning change · You".

The R3 regex has 0 hits in the dumps.

**Step 5, source: Pass.** The counts match r3: Open 24, Added 6, Proposed 5, Accepted 5, Shared 3, Personal 1, Resolved 2, Removed 2, Edited 1, Unverified 1. The one new name in the tally is Needs you ×5. All five are sample content or source titles (`sample.js:34, 36`, `workshop/index.js:796`, `brief/index.js:33`). The R3 regex finds only the record `Generated Brief v1 from N Checked sources` (`workshop/index.js:676`). There is no `Connected` toast: the r3 borderline string is now "Linked · click the dot to label it". "Drafting… N%" is still not counted, as in r3.

**Result: §5 passes. T3 = 0.**

---

## §8 Spec tensions (delta)

| ID | Round 4 |
|---|---|
| TEN-15 | **Implemented.** After a §2 meaning edit, the hand-written beats stay and only the mapped fact changes ([N] 06b). If no number can be read from §2, the previous beat stays [code + Node]. |
| TEN-17 | **Resolved by fix 2.** The Scope lists cover all of §6 ([T] rc6). |
| **TEN-18 (new)** | When a §2 meaning edit changes a fact that the real Workshop screenshot shows, the rubric asks for two things that cannot both hold: the real "For you 3" screenshot (ST-2 beat 2, ST-7, PR-15) and the changed fact in the beat (owner default 2). v5 keeps the photo and puts the Brief's new number in the prose, caption and mock ([S] 06b). I scored that as acceptable. **The owner should pick one:** (a) keep this; (b) keep the photo but caption it as the observed evidence (e.g. "Screenshot, 17 Dec: the badge read 3"), with the new number only in the prose and mock; or (c) flag the Brief for contradicting a Checked source. |
| TEN-7, 9, 10, 12 | Unchanged from r3. |

---

## Recommended follow-ups (not required for PASS)

These are not rubric failures, so the fix list below stays empty.

- **A. Make the today alt text describe the photo.** At `story/index.js:40`, use a fixed alt from the source note, e.g. "Epic board screenshot: For you 3, three rows under Needs you", instead of `For you ${cap}`. Today a screen-reader user is told the photo shows 5.
- **B. Latent: the why-now beat can still paste a code sentence.** `whyNowText()` (`sample.js:521–530`) still returns `plain(new §2 sentence)` when the sentence contains now, rehearsal, pilot, handoff or before. Because `plain()` no longer renames identifiers, a Node run of the RC-4 edit plus "now" ("needsYou now caps its result at five…") gives the why-now beat **"NeedsYou now caps its result at five, and the badge shows that capped length."** That would fail ST-10, and it repeats the today fact. It is not on any captured path: the RC-4 edit keeps the hand-written why-now. To fix it, apply the today/after rule to why-now: keep the hand-written beat and splice in only the rehearsal numbers ("N of M").
- **C. Latent: `parseScope` splits on commas inside brackets.** "notifications outside the board (such as push, email)" would become two items. To fix it, skip splitting inside `(...)`.

## Recaptures still needed

These are unchanged from r3. Each one turns a [code] row into browser evidence, and none of them changes the verdict.

| ID | Rows |
|---|---|
| RC-7 | Q4, PR-5 |
| RC-8 | Q14, PR-8 |
| RC-9 | T1 from a new Brief (report) |
| RC-10 | Q22 |
| RC-11 | Q16, Q1, Q2, Q20, ST-9, PR-12 |
| RC-12 | Q25, OA2 |
| RC-4b (optional) | ST-2/ST-10 on an unmappable §2 edit and on a non-seed §4 edit. Both are covered by Node and the code only. |

## Fix list

None. v5 passes round 4.
