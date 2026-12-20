# v3 build review · Astra

Reviewed all 14 screenshots and the implementation against R5. All 16 supplied Node checks passed. Additional in-memory walkthroughs exposed failures where one person’s action changes what another sees. UI findings use screenshots and source inspection.

## MUST FIX

1. **An old signature endorses a new answer.** In Delivery, add three questions and answer U13 “Engineering.” Plan immediately says “Agreed: Engineering (You + Theo).” Theo never saw it. `store.js:356–376` leaves C3 at v1 for choices without `apply`. `rules.js:65–70` checks only the version number. Editing C3.1 to count rows after U12 agreement also leaves “Each action once” agreed. Version new choices, bind signatures to the choices present, and require a replacement decision to change the unit. Update the example and OR-4 together (§4, human accountability).

2. **Empty stops before commitment.** In `chat.js` and `store.js:214–220,430–455`, any first message creates the same unsourced plan. Attachments retain only filenames. After both signatures, “Add a task” repeats the instructions because creation requires an existing task. Label the scripted example, draft only on request, link its sample sources and allow the first task after agreement. Validate the Part before insertion. “Add a task for C9” in Delivery creates an unreachable contract and trips the assertion. Require a real completion check before offering Agree (§5).

3. **Approval can hide the terms and misname the next person.** For you → Agree shows only “direction, scope, C1–C3.” After a draft suggestion, `sheet.js:260–275` still names both signers as waiting while only Decide is ready. Show the actual direction, scope and criteria inline before Agree. Derive the waiting line from ready actions and link to the blocking question. Test the displayed names against each viewer’s list.

4. **Saving unchanged terms erases progress.** As Theo, open completed OR-1, Edit terms, Save without changes. Done drops from three to two and live from two to one. `store.js:273–283` always increments the version. Compare normalized terms first. Preserve signatures, evidence and counts on identical saves (materiality).

5. **Deferral loses accountability.** `sheet.js:490–513` and `shell.js:313–320` accept blank question notes. After deferral, Progress includes U12 under Unknown while Plan chat reports “Nothing is open.” Require a trimmed reason for questions and risks. Use the same open-question set in chat and Progress, distinguish deferred from blocking, and let the owner return to Decide.

6. **Stale claims survive handoffs.** After Theo confirms and takes OR-4, returning as You still shows “Theo gives Still OK next” (`store.js:569–581`, `for-you.js:42–62`). Preview export pairs a newly edited direction with “Plan agreed 18 Dec” (`rules.js:588–600`). Keep completed facts in receipts and derive next steps live. Mark pending export text as changed, with the last signed version separate.

7. **Duplicate controls and lost focus.** Desktop `d-delivery-You-U12sheet.png` shows two complete U12 forms with identical radio IDs and names (`sheet.js:154`). `shell.js:232–266` replaces the DOM and searches globally for the first key. Acting from Plan targets a receipt rendered only in For you. Render one active form, scope focus to the visible surface, and fall back to the updated heading when a control disappears. Test Enter and Escape from Plan and nested sheets.

8. **Phone drops the question.** `for-you.js:85–88` renders only the detail body. “Decide U13 · second role” and two options omit what Lena asked. Render the full question above the options, with an accessible group label.

9. **A suggestion silently becomes a prerequisite.** `store.js:71` puts OR-5 in both OR-6’s confirmed and suggested dependencies. `sheet.js:284–288,353–366` still labels it suggested after agreement and offers no way to exclude it. Let Theo include or remove it inside contract review. Only signed dependencies should gate execution. Keep the choice in History (PRODUCT.md, people confirm links).

10. **A pending signature disappears from the dependency explanation.** In Planning, agree OR-5, let Ines take it, then edit OR-2’s contract. OR-5 points past Theo and Kai’s pending confirmations to “OR-1 · Theo · Ready.” `rules.js:157–166` checks changed predecessor terms only for unowned tasks. Follow those terms first for waiting owners too. Test both orders of Take and Edit (§4).

## SHOULD FIX

11. **Make the summary useful in one visit.** In `progress.js`, replace “Epic line” with “Progress” and link “2 criteria not measured” to the named checks. Label simulated results visibly outside Demo. In `plan.js:129–139`, distinguish unmeasured from missed on collapsed phone rows.

12. **Reduce catch-up noise.** The desktop For you screenshot repeats the deploy time and explains “without #306” with “left it out.” In `store.js:185`, say “#306 missing from production. Kai checks whether people can confirm links.”

**FIX MUST ITEMS**

## Verification

I reran the rules suite (27/27 passed), checked the source and refreshed screenshots, and reproduced two failures in memory.

**Resolved**

- **2–3.** Empty drafts on request, labels sample sources, supports a first task against an agreed criterion and rejects C9. Agree shows the terms and names only people who can act.
- **4–5.** Identical saves preserve signatures and counts. Deferral requires a reason, stays visible across views and allows a later decision.
- **7–8.** Desktop shows one active form. Focus returns within the relevant surface or to the receipt. Phone shows the question and labels the options.
- **9–10.** Engineering can include or remove a suggested dependency. Changed predecessor terms take priority before and after Take.

**Still open**

1. **Replacement loses the agreed unit.** New answers require fresh signatures. But choose “Each action once” for U12, have Theo suggest “Badge equals list total, each row once,” accept it and have Theo give Still OK. C3.1 still says three questions add three. U12 shows a blank agreement and OR-4 offers Agree & take citing the superseded choice. In `store.js`, require an explicit replacement unit and update its example together. In `rules.js`, follow the replacement for U12 and OR-4 (§4).

6. **Export invents agreement.** Receipts now update correctly. In Delivery, have You edit Direction to v2, then Theo edit to v3 without confirming v2. Preview says “Last agreed v2.” Only You signed it. Replace `rules.js`’s minimum signature version with a snapshot saved when everyone signs the same version. Direction and Parts must retain v1 until another version earns all signatures.

**STILL MUST FIX**

### Re-verification

All 29 rules tests passed. I also replayed both failures independently in memory.

1. **Resolved.** After Theo suggested “each row once” and You accepted, C3.1 showed that a task with three open questions adds one. OR-4 waited for Theo’s Still OK. Once he confirmed, U12 and OR-4 both showed “Each row once” as agreed, and Theo could Agree & take.

6. **Resolved.** You edited Direction and C1 to v2, then Theo edited both to v3 without confirming v2. Export kept v1 as the last agreement and preserved the original direction text. After You confirmed v3 and another edit created v4, export correctly identified v3 as the last agreement for both.

**SHIP-READY**
