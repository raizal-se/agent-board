# v3 prototype

Built from `docs/plan/v3-decisions.md`, mainly §10, with §2–§4 for screens and rules. Plain static ES modules, no build step, no dependencies.

## Run

Open <http://127.0.0.1:4763/v3/>. The server serves `apps/web/prototype/`.

| Param | Values | Default |
|---|---|---|
| `scenario` | `empty`, `planning`, `delivery`, `offline` | `delivery` |
| `viewer` | `You`, `Theo`, `Kai`, `Ines`, `Lena` | `You` |
| `tab` | `for-you`, `plan`, `progress` | Plan for Empty, otherwise For you |

A `#U12` (or any item id) hash opens that item's sheet. The **Demo** button in the header loads a scenario, runs the scripted events (*Agent drafts plan*, *Edit OR-2's contract*, *Leave and return*, …) and switches **View as**.

## Files

| File | Role |
|---|---|
| `index.html` | Page shell: `#app`, `#dialogs`, the `#live` region |
| `store.js` | The only state. CASE data, the four scenarios, `perform(action)`, scripted events |
| `rules.js` | Pure derivations (counts, labels, task states, readiness, epic line). No DOM |
| `shell.js` | Header, tabs or bottom bar, View as, demo panel, routing, focus, live region, dev assertion |
| `for-you.js` | Needs you, Your work, Since you last looked |
| `plan.js` | Direction, Parts and criteria, agreement header |
| `progress.js` | Epic line, risks, tasks, release, export |
| `sheet.js` | Item sheet: question, Part, contract, task, criterion, risk, export preview; Doesn't block dialog |
| `chat.js` | Chat bar |
| `styles.css` | All styles; desktop and 390px phone |
| `rules.test.mjs` | Node check of rules and store, no browser |
| `acceptance.mjs` | Playwright run of all 18 §10 checks plus console sweeps |
| `inter.woff2`, `inter-license.txt` | Copied from `../parallel/` |

`../captures/ab-epic-board.png` is referenced, not copied.

## Verify

| Command | Needs | Covers |
|---|---|---|
| `node apps/web/prototype/v3/rules.test.mjs` | Node only | §4 count table, §10 checks 1–12, 14, 15, 16, 18, and one check per build-review logic fix, including round 3's R3-1 and R3-6 (29/29) |
| `node apps/web/prototype/v3/acceptance.mjs` | Chromium and the server on 4763 | §10 checks 1–18, plus no console errors, no sideways scroll and no target under 40px at 1440px and 390px |

`acceptance.mjs` options: `V3_ONLY=3,17` runs a subset (ids `1`–`18`, `console-1440`, `console-390`), `V3_HEADED=1` shows the browser, `V3_URL` overrides the base URL. It exits 1 on any failure.

The dev assertion runs on every render. A violation logs `console.error('[v3 dev assertion]', …)`, so the console checks catch it.

## Ambiguities resolved

Where the record was silent or open to two readings, the simplest reading was built.

| Topic | Reading built |
|---|---|
| Who edits contracts in scripts | Contract edits come from "Theo's agent" |
| Taken tasks and Part changes | A Part change does not pause a task already taken. Contract changes do (check 9) |
| Take | Take assigns the task. It does not start work |
| OR-6 prerequisites | OR-5 is suggested, not in the terms. It does not hold OR-6 back until Theo includes it |
| Empty draft | Only a chat message that asks for a draft makes one. It adds the direction, Parts and the sample sources, captioned as an example; no questions or tasks |
| Empty Unknown line | Reads "no plan yet" |
| Reopen a part | Signing a direction change through Reopen bumps the Part's version |
| Wording-only Reopen | Bumps the version. Every signer except the editor then owes a Still OK, so Theo gets one in check 10 |
| Suggest a change routing | To the item's editor, then the epic owner, then Engineering. A repeated suggestion (network retry) adds no second question |
| Changed plan header | Never uses the word "Agreed" while a signature is missing |
| Last seen | Stored as `{at, seq}`. *Leave and return* moves it |
| Hotfix and staging entries | Shown in history without a count |
| Since you last looked | Each line ends with its next step where there is one |
| #311 | Hidden from You, as it is Engineering only |
| *Add 3 questions for You* | Asked by Lena, to You, blocking OR-6 |
| Chat "Add …" | "Add a task for C2: …" drafts the next OR with no owner, done when the Part's first unmet criterion is met. Refused while the Part is a draft or changed, or if the Part doesn't exist |
| Scripted edits | Act as the current View as person |
| Times and texts | Illustrative, from CASE where it gives them |
| U12 copy | Astra's wording |
| Impeccable decision round | Skipped: the record already fixes screens and copy |
| "Next:" preview | Uses the recommended option when nothing is chosen |
| Doesn't block dialog | Requires an assumption before Confirm |
| Demo panel | Closes after a scripted event so the result is visible |
| Tabs and the sheet | Switching tab closes the sheet |
| Phone "as of" | Shows the clock only |
| Acceptance check 5 retry | Uses `store.perform('suggest', …)`: there is no button for a network retry |
| Disabled reasons | Inline text in the product; tooltip only in the demo panel |
| 641–980px | The sheet overlays the content instead of sitting beside it |

## Accessibility (WCAG 2.2 AA, §10)

| Need | Where |
|---|---|
| Keyboard | Tab between regions, arrows within lists and radio groups, Enter opens, Esc closes (editing, then sheet, then demo). A sheet opened from a sheet closes back to the first one; focus returns to the control that opened it |
| Focus | Visible 2px ring on every control (`:focus-visible`) |
| Live region | `#live` announces counts, receipts and scenario changes |
| Not colour alone | Every chip and state has text |
| Targets | 44px on phone, 40px minimum; checked by `acceptance.mjs` at 390px |
| Phone | Bottom bar, no horizontal scroll at 390px |
| Motion | `prefers-reduced-motion` turns transitions off |

## Build fixes

From the build round 1 reviews: `docs/plan/v3-design/b1-astra-eval.md` and `b1-neon-eval.md`. Logic fixes each have a check in `rules.test.mjs` (named in the last column).

### Astra

| # | Item | Result | How · check |
|---|---|---|---|
| 1 | Old signature endorses a new answer | Fixed | Every Decide versions the Part that holds the choice, so U13 waits for Theo's Still OK. The choice is recorded in the Part: an edit that drops it is refused ("only another Decide replaces one"). Blank edits are refused · A1 |
| 2 | Empty stops before commitment | Fixed | Draft only when asked, with sample sources and an example caption. First task allowed once the Part is agreed. The Part is validated ("C9" and "which Part?" answers); the task is done when the Part's first unmet criterion is met · A2 |
| 3 | Agree hides terms; waiting line misnames | Fixed | Agree shows the direction, In/Out, and each Part with its criteria. The waiting line comes from ready actions and links to the blocking question · A3 |
| 4 | Identical save erases progress | Fixed | Unchanged terms save nothing: "No change: the text is the same, so nothing was versioned" · A4 |
| 5 | Deferral loses accountability | Fixed | Blank notes are refused with an inline error. Chat, Plan and Progress use one open-question set and mark deferred items. The owner or the decider can still Decide · A5 |
| 6 | Stale claims survive handoffs | Fixed | Receipts store only what was done; who acts next is derived each time they show. Export shows the changed text and the last agreed version, and the stamp adds "changed since, waiting on Still OK" · A6 |
| 7 | Duplicate controls, lost focus | Fixed | Form ids are scoped (`fy-`, `sheet-`). The For you detail defers to the panel when both show the item. Focus lookup is scoped to the region that had it, then falls back to the heading. A sheet opened from a sheet closes back to it. Not run in a browser here: Chromium can't start in this sandbox |
| 8 | Phone drops the question | Fixed | The expanded phone row shows the question above the options, and the group has a legend |
| 9 | Suggestion becomes a prerequisite | Fixed | Only signed links gate. OR-6 shows "Suggested, not in the terms" with Include / Remove for the Engineering signer; the choice goes to History · A9 |
| 10 | Pending signature skipped | Fixed | An owned task names a predecessor's changed terms first, in either order · A10 |
| 11 | Summary in one visit | Partly fixed | "2 criteria not measured" links the checks; a caption outside Demo says the checks, deploys and PRs are illustrative; phone Part rows count met, missed and not measured. **Rejected:** renaming "Epic line" to "Progress". The record names it the Epic line, and Progress is already the tab name |
| 12 | Catch-up noise | Fixed | "#306 missing from production. Kai checks whether people can confirm links." |

### Neon

| # | Item | Result | How · check |
|---|---|---|---|
| MUST 1 | `.zero` collision | Fixed | Renamed to `.fy-zero` |
| MUST 2 | Duplicate panel and ids | Fixed | Same as Astra 7. A render sweep finds no duplicate ids in 1,428 states |
| MUST 3 | "On track" never appears | Fixed | With a plan and no risks, the third header slot and the Progress risk row read On track. Unknown stays separate · N3. Phone chip unchanged: the record makes it At risk, else Unknown, else On track |
| MUST 4 | Focus to body; no receipt outside For you | Fixed | Acting in Plan, Progress or a sheet shows the receipt as a banner there and focuses it. Focus never falls to the body |
| SHOULD 1 | Criteria in the header | Rejected | The record's header reads "3/6 done". Criteria stay on the Epic line in Progress |
| SHOULD 2 | Self-edit signer | Fixed | An owner-signer's own edit does not ask them for Still OK · N-S2 |
| SHOULD 3 | rc.1 line lacks a verb | Fixed | "Lena decides" · N-S3 |
| SHOULD 4 | Duplicate History link | Fixed | Desktop Plan keeps the header link; the footer link shows only on phone and in Draft |
| SHOULD 5 | `role="tooltip"` on inline reasons | Fixed | Removed; `aria-describedby` stays |

### Round 3 (Astra verification)

| # | Item | Result | How · check |
|---|---|---|---|
| 1 | A replacement choice loses the agreed unit | Fixed | A suggestion that drops a held choice must name the new unit; otherwise it is refused ("Keep it in the wording, or name the new unit: …"). The suggest form has a "Change the unit" option. Accepting it changes C3.1's text and example together, and the earlier decision is marked "replaced by D11". U12, OR-4's gate and rests-on line, Plan, the decision sheet, chat and export all read the choice in force: "Agreed: Each row once (You + Theo) · replaced Each action once via U13" · R3-1 |
| 2 | Export claims an agreement that didn't happen | Fixed | "Last agreed" is a saved snapshot of the text and version. It is saved only when every signer has signed the same version. After You edits Direction to v2 and Theo edits to v3, export reads "Changed v3, not agreed yet" and "Last agreed v1: …". Parts do the same ("Changed v3 (last agreed v1)"). A text never agreed reads "Never agreed by every signer" · R3-6 |

`acceptance.mjs` now selects options by their scoped ids. It was not run: Chromium can't start in this sandbox. After round 3, `rules.test.mjs` passes 29/29, and a node render sweep (920 renders, 4 scenarios × 5 viewers × tabs and sheets, desktop and phone) showed no errors or dev-assertion failures. The id scan found no duplicates in 1,428 states.
