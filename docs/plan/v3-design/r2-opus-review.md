# R2 · Opus review and revised position

Judged on (a) principle adherence and (b) usability for 2–6 async teammates with minutes to spare, on desktop and phone.

## 1. The other two proposals

### Astra: "Agree on an example"

**Ideas to adopt**
- **Criteria as concrete examples**, with the observed result beside each. U12 happened because "the badge equals the list total in the agreed unit" read as agreed while meaning two things; "a task with 3 open questions adds ? to the badge" exposes that *before* signing. The same line is then the agreement, the acceptance test and the status check in every phase (Phase 6.5). The best idea in any proposal.
- **A prediction check, not another approval:** both signers say what the example will show; if they differ, add a counterexample.
- Typos keep signatures; one choice with several consequences is one action ID.
- Offline shows the last sync time instead of promising completeness.
- Approvals enter For you only once their prerequisites hold.

**Principle problems and added complexity**
- **Nobody decides what is a typo.** An agent judging materiality is deciding (*Human accountability*).
- **Suggested dependencies stay a separate action**, bringing back the link queue: 10 proposed links on an 11-task Epic (*Materiality over activity*).
- **A live link instead of slides** drifts and loses what was presented (Phase 5.4–5.5); it also drops PPTX (PRODUCT.md).
- Five task states, with both Agreed and Ready, keep R0's overlap.

**UI/UX weaknesses**
- **One long Epic page** (outcome, summary, examples, observations, reasoning, tasks, sources, history, chat, For you expanding above): heavy on a phone.
- T4 ("who can work now?") and T5 ("what's live?") need expanding rows; there is no task or release overview.
- Under-specified: "expand any line" doesn't say what is seen first.

**Risk to mutual understanding:** agreed text and live delivery noise compete on one page.

### Neon: three surfaces, chat bar, drawers

**Ideas to adopt**
- **A chat bar scoped to the open object, plus a Sources drawer** instead of a thinking place. Chat is the main input (PRODUCT.md) and context lands where it belongs.
- Agents surface drafts **only when asked**.
- Reverts (#300, #310) collapse as noise.
- For you opens by default when it has items.

**Principle problems and added complexity**
- **Items addressed to a side:** Theo and Kai both see one approval. That breaks *One owner per change* (Product principle 5) and blurs what "complete" means per person.
- **Draft and Agreed appear in both state lists**, and Agreed sits next to Ready.
- **Criteria are only Unmeasured or Met:** a failing check still reads Unmeasured (*Evidence before assumption*).
- **U12 uses two mechanisms:** a confirmation on the question and Still OK on the branch.
- **Approve and Take are two clicks** for the same engineer.

**UI/UX weaknesses**
- **"3 surfaces" hide 5 drawers**; "what's live" is two levels deep.
- **For you is blocking-only, with no catch-up**, against "catching up must be short".
- No phone layout.

## 2. Where my R1 was wrong or weaker

1. **The Notes tab was a lighter Workshop**, a place to visit. Neon's chat bar plus Sources is better.
2. **Abstract criteria.** I relied on an agent flagging "unverified", which is how U12 slipped through. Examples catch it at agreement.
3. **Typos triggered Still OK**, leaving an R0 complaint unsolved.
4. **No offline completeness.**
5. **"Agents bring only three things" contradicted my walkthrough.** Requested drafts are replies, not interruptions.
6. **No phone layout**; the side panel doesn't fit one.
7. **For you hid your own work**, so T1 ("what first?") failed.
8. **The state count was understated** by 3 tag labels.

## 3. Revised position

**Surfaces.** Three tabs, one item sheet, one chat bar.
- **For you** (home): Needs you (counted, inline actions) · Your work · Since you last looked (one line per material change).
- **Plan:** outcome, why, scope, then Parts, each with examples (observed result as a chip), decisions, questions and task chips. Sources and History are drawers.
- **Progress:** the Epic line expanded, "Live now · Next", tasks by state with a *because*, and Map and Export (both generated).
- **Item sheet:** right panel on desktop, full screen on phone. The **chat bar** is scoped to the open item; attachments become Sources.

**Concepts (closed list).**
- **Objects (8):** Epic, Plan, Part, Example, Decision, Question, Task, Evidence.
- **States (15):** Agreement Draft · Agreed · Changed; Question Blocks · Doesn't block; Task Waiting · Ready · In progress · Done; Example Met · Missed · Not measured; Epic line Done · Unknown · At risk (else On track).
- **Marker (1):** Assumption. Every other line shows its source or is part of a Draft.
- **Actions (4):** Agree, Still OK, Take, Decide.

**Attention rule.** `needsYou(p)` is the set of distinct action IDs where `p ∈ waitingOn(r)` and the prerequisites hold now. `waitingOn` names **people, never sides**: a side resolves to its signer, an ownerless record to the Epic owner. It covers blocking or unclassified questions, required signatures, Changed contracts, offered tasks and at-risk reasons. Badge = set size; reading clears nothing; offline reads "as of 10:42"; every "Waiting on X" label uses the same `waitingOn`.

**Typos.** A person's edit can be marked **"Wording only"**, keeping signatures; signers see the diff under Since you last looked, with **Reopen**. Agents can't mark it.

**For you, desktop** (Plan and Progress share this frame):

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ Planning pipeline        ✓ 2/5 examples met  ? 4 unknown  ⚠ 2 at risk   You▾│ ← Epic line → Progress
├────────────┬───────────────────────────────────────────────────────────────┤
│ For you  1 │ NEEDS YOU                                                     │
│ Plan       │ ┌───────────────────────────────────────────────────────────┐ │
│ Progress   │ │ U12 · What does the badge count?        Blocks OR-4 only │ │
│            │ │ Example: a task with 3 open questions adds … to the badge │ │
│            │ │ (•) 3 · each action once   Recommended by Theo's agent    │ │
│            │ │ ( ) 1 · each row once                                     │ │
│            │ │ ( ) blocking only · needs M2 T2.1                         │ │
│            │ │ Next: Theo re-confirms C3, then OR-4 can start.           │ │
│            │ │                               [Decide]   Open in Plan ›   │ │
│            │ └───────────────────────────────────────────────────────────┘ │
│            │ YOUR WORK  nothing assigned                                   │
│            │ SINCE YOU LAST LOOKED (18 Dec 17:00)                          │
│            │ · v2.7.0 is live (19 Dec 09:10) without #306. Kai decides.    │
│            │ · rc.1 failed staging. Lena decides: re-run or hold.          │
├────────────┴───────────────────────────────────────────────────────────────┤
│ 💬 Ask or add to Planning pipeline…                               [Attach] │
└────────────────────────────────────────────────────────────────────────────┘
```

**Plan and Progress** (main column only):

```text
PLAN                                    Agreed ✓ You 18 Dec · ✓ Theo 18 Dec
Outcome  A teammate finds and acts on every item that needs them, unaided.
Why      Engineering saw 3 of 15 actions (rehearsal 17 Dec) ↗ source
Scope    In: full list · open at object · badge unit   Out: push · read state
C1 See everything that needs you          Agreed    OR-1 ✓  OR-2 ✓
   Example  15-action fixture → all 15 reachable          ✓ met
   D07      One rule for list and preview (not a separate query)
C3 Trust the number                        Agreed    OR-4 ·  OR-6 ·
   Example  task with 3 open questions → badge +?         ? U12
   U12      What does the badge count?   Blocks OR-4 · You decide
▸ Sources (3)   ▸ History

PROGRESS
✓ Done     OR-1, OR-2 live · 2 of 5 examples met
? Unknown  U12 · badge = total · second role · usability
⚠ At risk  rc.1 failed staging (Lena) · #306 not in production (Kai)
Live now v2.7.0 since 19 Dec 09:10 + #309    Next v2.7.1 · Planned 22 Dec
In progress  OR-3 Kai, because #306 isn't live · OR-5 Ines, because #313 is in review
Waiting      OR-4 Theo, because of U12 · OR-6 Lena, because of OR-4
Done         OR-1 Theo · OR-2 Kai                         [Map] [Export]
```

**Phone:**

```text
┌──────────────────────┐
│ Planning pipeline  ● │
│ ⚠ 2 at risk  ? 4   › │  worst line first; tap opens Progress
├──────────────────────┤
│ NEEDS YOU · 1        │
│ U12 What does the    │
│ badge count?         │
│ Blocks OR-4 only     │
│ [ 3 ] [ 1 ] [block.] │  ≥44px targets
│ [     Decide      ]  │
│ SINCE YOU LOOKED · 2 │
├──────────────────────┤
│ For you│ Plan│Progr. │  bottom tabs; chat is a button
└──────────────────────┘
```

Every action card states **what happens next**. The sheet keeps focus and returns it to the row on close.

## 4. Disputes for the decision record

| # | Question | My recommendation |
|---|---|---|
| 1 | 2 surfaces or 3? | 3 tabs. No thinking tab; chat bar plus Sources |
| 2 | Abstract criteria or examples? | Examples, observed result beside each |
| 3 | Address items to a person or a side? | A person; a side resolves to its signer |
| 4 | Who decides a typo? | The editor marks "Wording only"; signers can Reopen |
| 5 | Suggested dependencies? | Part of the task contract; a late one is a Changed contract for the owner, not a queue |
| 6 | How is U12 confirmed? | The decision lands in its Part; the other signer gives Still OK |
| 7 | Approve + Take? | One click when the taker is an engineer |
| 8 | What does For you contain? | Counted: actions waiting on you. Uncounted: Your work, Since you last looked |
| 9 | Slides? | A generated, dated PPTX export, plus a live link |
| 10 | When is a task Done? | Checks pass and it is live; merged-not-live reads "In progress, because not deployed" |
| 11 | Canvas? | None in the v3 prototype; read-only generated map. Ask testers if they miss it |
