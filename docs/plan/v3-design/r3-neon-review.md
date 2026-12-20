# R3 Review of `v3-decisions.md` — Gemini 4 Neon

Strong synthesis—the 3 tabs, single `actions()` derivation, `Agree & take`, and examples on ambiguous criteria are crisp and user-friendly. Three concrete defects in `store.js`/`rules.js` still make several acceptance checks contradictory or unbuildable.

## 1. BLOCKING objections

### B1. Ambiguous `ready?`, `waitingOn()`, and ownerless `Assign` break Checks #1, #2, #4 and #10
- **What is wrong:**
  1. §4 defines `ready? = every prerequisite holds now`, conflating **contract prerequisites** (Part agreed, no blocking Question) with **execution dependencies** (`after[]`). In Planning, `OR-5` (`after: [OR-2]`) and `OR-6` (`after: [OR-3, OR-4, OR-5]`) have unfinished `after[]` predecessors yet must emit `Agree` (Theo) and `Take` (Ines, Check #10).
  2. §4 defines `waitingOn(target)` as ready actions *on that target*, yet in Delivery `OR-4` has no ready action on itself (it's on `U12`) while displaying `"Waiting on You"`. Conversely, if `OR-2` (waiting on `OR-1`, which is `Ready` for Theo and uncounted) prints `"Waiting on Theo"`, Check #2's dev assertion fails.
  3. §4 `Task with no owner → Assign · Epic owner` matches tasks with a `proposedOwner` (`OR-4`, `OR-5`, `OR-6`) before `Take`, inflating You's badge and breaking Check #1.
- **Principle / UX harm:** Breaks *One reality, multiple perspectives* and `For you` completeness; `rules.js` cannot satisfy Checks #1, #2 and #10 simultaneously.
- **Exact change required:**
  1. Define `ready?` per kind: `Agree`/`Agree & take` requires Part `Agreed` and no active `Blocks` Question targeting the Task (never `after[]`); `Take` requires Contract `Agreed` and no `owner`. Keep `after[]` inside `taskState` (`Waiting` vs `Ready`).
  2. Define `waitingOn(target)` to traverse blocking links (`questions.blocks`, unsigned `part`) to counted ready actions only; reserve `"Waiting on X"` for counted actions (predecessor waits print `"Waiting · because OR-1 (Theo)"`).
  3. Change Assign to: `Task with neither owner nor proposedOwner → Assign · Epic owner`.

### B2. Two-step `U12` → `C3 Still OK` → `OR-4` transition is missing from `store.js`/`rules.js` (Checks #3, #4)
- **What is wrong:** After You decides `U12`, `C3` flips to `Changed` for Theo's `Still OK` (Check #3) while `Agree & take OR-4` waits until Theo signs (Check #4). Yet `store.js` has no `partVersion` on `Decision` or pending state on `Question`. Checking `question.answer` immediately unblocks `OR-4` (Theo's badge becomes **2**, failing Check #3) and renders `"Agreed: Each action once (You + Theo)"` prematurely.
- **Principle / UX harm:** Breaks *Shared understanding before commitment* and *Human accountability*; misleads users into thinking Theo agreed.
- **Exact change required:** Add `partVersion` to `Decision`. A `Question` resolves only when `cls === 'doesnt'` OR its `Decision`'s `partVersion` is signed by all required Part signers. Until then, `U12` keeps blocking `OR-4` (`"Decided by You · waiting on Theo (Still OK on C3)"`), suppresses `Agree & take OR-4`, and never prints `"Agreed: … (You + Theo)"`. State that a `Changed` Part holds `Draft` tasks in that Part without pausing `In progress` tasks (`OR-6`).

### B3. Direction warning and *Wording only* `Reopen` lack state and resolution mechanics (Checks #7, #9)
- **What is wrong:** Check #9 tests `*Edit direction*` and Check #7 tests `Reopen`, yet `store.js` lacks acknowledgment state for `directionVersion`, UI banner/controls (`contracts-and-health-proposal.md`: *"show a warning. A person decides; only dependent work waits"*), and a mutation rule for `Reopen`.
- **Principle / UX harm:** Breaks *Adaptability over rigidity*; unbuildable under *"If it isn't here, it isn't built."*
- **Exact change required:**
  1. Add `directionAck: { [person]: version }` on `epic`. When `directionVersion > directionAck[viewer]`, show a non-blocking banner atop `Plan` (and 1 line in `Since you last looked`) with `[Keep current parts]` (sets `directionAck`) and `[Reopen a part…]` (bumps chosen Part's version).
  2. Define `Reopen`: sets `wordingOnly: false` (if applicable) and increments `part.version` so signers get `Still OK`.

## 2. NON-BLOCKING improvements (ranked)

1. **Visual diff for `7d3f0b2`:** Allow `captures/ab-epic-board.png` (captioned per `CASE.md`) beside `"Plan review · capture pending"` in the `7d3f0b2` sheet so Product sees what changed.
2. **Phone `Epic bar` priority:** State explicit order (`⚠ At risk N` > `? Unknown N` > `✓ On track`).
3. **Inline diff on *Wording only* catch-up:** Show the word diff beside `[Reopen]` in `Since you last looked`.
4. **Explicit `OR-5` `usersAffected`:** Note `OR-5`'s user impact is covered by agreed `C2` (`usersAffected: false`), matching Planning `You: 1`.
5. **Offline badge update:** State offline actions decrement the local badge immediately with `"Saved here · syncs when online"`.

## 3. Where my own position was rejected

- **Land on `For you` at 0:** **Yes** — predictable arrival beats count-dependent jumps.
- **Phone worst-line chip:** **Yes** — preserves 390px height with 0-click status.
- **Examples only where ambiguous:** **Yes** — avoids boilerplate while catching divergence (`U12`).
- **Named addressee (vs side):** **Yes** — enforces *One owner per change*.
- **U12 via `C3 Still OK`:** **Yes, once B2 is fixed** — one mechanism without pinging Lena.
- **Counting `Take` & `Assign`:** **Yes, once B1.3 is fixed** — unblocks work while keeping `Ready` uncounted.
- **`Agree & take` in sheet:** **Yes** — better than two clicks or blind row-taking.
- **`Done` = checks pass, deploy beside:** **Yes** — honors Phase 4.2 while `#306` surfaces in `At risk`.
- **One task chip with *because*:** **Yes** — clearer than separate `Agreed`/`Ready` chips.
- **No canvas/map in v3:** **Yes** — smallest testable prototype; §11 #3 tests need.

## 4. Verdict

**APPROVE AFTER BLOCKERS**

## R4 verification

### R3 blocker status
- **B1 (`ready?`, `waitingOn()`, `Assign`):** **Resolved.** §4 defines `ready?` per kind without reading `after[]`, `blockedBy()`/`waitingOn()`/`label()` reserve `"Waiting on X"` strictly for counted ready actions (Check #7), and `Assign` requires no owner and no `proposedOwner`.
- **B2 (`U12` two-step transition):** **Resolved.** `Decision` stores `partVersion`, `question settles` requires all Part signers on that version, and Checks #3–#4 + the sequence diagram pin every intermediate state cleanly.
- **B3 (`Direction` edit & `Reopen`):** **Resolved (adaptation accepted).** Making a `Direction` edit a counted, non-blocking `Still OK` / `Reopen a part…` for the other signer guarantees *"a person decides"* without blocking work, and `Reopen` cleanly bumps the version (Check #10). All five non-blocking items were also adopted.

### New blocker introduced in R4
- **NB1. Deadlock/false-block in §4 `ready?` for `Agree (plan)` and `Still OK (any)` (line 266):**
  - **What is wrong:** Line 266 says `Agree (plan) · Still OK (any)` is ready when there is `"no Blocks question on that text"`, while line 275 says a decided question doesn't settle until every signer signs the new Part version, and `store.js` puts `U12` `on: { id:'C3', version:1 }` with `blocks: ['OR-4']`. Taken literally, this creates two failures:
    1. Checking `q.on` makes `U12` block `Agree` on Draft v1 (breaking Check #2 and `contracts-and-health-proposal.md` #3).
    2. Checking unsettled (rather than **undecided**) `Blocks` questions deadlocks Check #5 (`Suggest a change` on `C3`): after You decides Theo's question (`C3` bumps to v3), the question stays unsettled until Theo signs `C3` v3, so Theo's `Still OK` stays paused forever.
  - **Exact change required:** Replace line 266's condition with:
    **`no undecided Blocks question whose blocks[] targets that text (e.g. !q.decision && q.blocks.includes(targetId))`** (and clarify that `Suggest a change` sets `blocks: [targetId]`). Contracts (`Agree / Agree & take / Take`) continue checking unsettled `Blocks` questions on the task so `OR-4` still waits for Theo's `Still OK`.

### Final verdict
**STILL BLOCKED** — resolve **NB1** with the one-line precision fix to §4 line 266 above; otherwise ready to build.

## R5 verification

- **NB1 (`ready?` false block & deadlock):** **Resolved.** §4 now splits `ready?` cleanly: `Agree`/`Still OK` pause only on an **undecided** `Blocks` question whose `blocks[]` names that text, while contract actions check **unsettled** `Blocks` questions naming the task. Combined with the single settlement rule (*"a decision counts once its Part is Agreed with the choice in it"*) and `later versions` keeping decided choices, Checks #2, #3, #4 and #5 all trace cleanly with zero deadlock and zero stranded questions.
- **New blockers:** **None.** The `after` clarification (Check #8) aligns `ready?` and `blockedBy()` cleanly, and every check leaves a named person with a ready action.
- **Rules stay invisible to people:** **Confirmed.** Version tracking (`partVersion`, `replaces?`), `undecided` vs `unsettled`, and `blockedBy()` stay entirely inside `rules.js`; users encounter only the closed concept list, one task chip with *because*, and plain next-step prompts.

### Final verdict
**APPROVE**
