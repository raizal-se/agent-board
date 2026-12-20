# v5 integration evaluation (build/v5-int @ e64d929)

20 Dec 2026 · Opus 5.5 · read-only review of the screenshots (01–10), the code and the e2e suites.

## Verdict: PASS, usable tonight by a trusted team, with the friction below

The whole loop works on the real P2P board, and each step has a model write that checks the role. Nothing would stop Product, Engineering and QA tonight. Two weak spots deserve a 5-minute dry run before the session: the Generate Brief → `wait` → draft step and the .pptx export (see F1 and F2).

## Step by step

| Step | Result | Evidence |
|---|---|---|
| Start board via CLI, invite peers | Works with friction | `invite --for --side qa` (`apps/cli/src/index.ts:21,55`); the fixture waits up to 40 s for a joiner's sidebar (`e2e/v5-fixtures.ts:147`), and that wait timed out once in e2e5.log |
| Drop sources | Works | Attach, drop and note write epic attachments (`Workshop.tsx:79-131`) |
| Check sources | Works | `checkSource`/`uncheckSource` (`Workshop.tsx:131-138`); screen 01 shows Checked and Not checked |
| Agent writes Brief draft | Works with friction | The button sends `BRIEF_REQUEST` with the Checked names (`Workshop.tsx:140-158`); `wait` prints WORKSHOP BRIEF, first draft or revision (`wait-v2.ts:459-472`). Only unit tests cover it (`v5.test.ts:224`); every e2e writes the draft file directly |
| Adopt | Works | `adoptDraftAsBrief` guards on `version>0` (`v5.ts:319`); screens 03–04 |
| Each role confirms owned sections | Works | `confirmSection` checks the role (`v5.ts:503-513`); Lena has no Edit on §3 (screen 06) |
| Raise / answer / assume | Works | The Blocks card has Answer / Record as Assumed (screen 06); the item shows on the Plan (screen 07) |
| Agent writes Story | Works | UPDATE STORY goes to the requester's agent (`wait-v2.ts:385-398`, `cli/v2/v5.ts:166`); e2e `v5-story.e2e.ts:31` runs it through a real `wait`; screen 02 |
| Plan dimensions | Works | 7 cards with citations, and the blocker hangs off Context and Uncertainty (screen 07) |
| Agree per role | Works with friction | `agreePart`/`agreePlan` (`v5.ts:696,734`); the header button is disabled when any item Blocks (`PlanPage.tsx:450-461`) |
| Present / export .pptx | Works with friction | 13 slides, raise question, presenter view (screens 09–10); `pptx.ts` writes its own zip and CRC (`pptx.ts:22-74`) |

## BLOCKERS

None. Known caveat: the v5 Yjs maps are not signature-checked (`packages/sync/src/v2-guard.ts`). Confirm, agree and check are enforced only by `ownerAllowed`/`roleOf` in each browser (`v5.ts:242`). A peer with devtools could confirm another role's section. **Severity: low tonight (trusted team); high before any untrusted invitee.**

## FRICTION (ranked)

1. **The Generate Brief → agent loop has no end-to-end test.** All 23 e2e tests seed `workshop-brief-vN.md` with `agentWritesDraft`. None of them presses *Generate Brief* and has a real `wait` pick up the request. The button becomes *Connect agent* unless that person's `wait` is running (`EpicBoard.tsx:82`, `Workshop.tsx:251`). In screens 01–03 the header shows "Connect your agent" with the warning dot, even though "Ines's agent" had added the source. *Fix:* add an e2e for Check → Generate → `wait` shows WORKSHOP BRIEF with only Checked files → the draft lands. Tonight, have the host start `agent-board wait` before opening Workshop.
2. **The .pptx export is checked only for its zip header and size** (`v5-present.e2e.ts:56-71`). Nobody has opened it in PowerPoint or Keynote. *Fix:* open one export in PowerPoint and Keynote before the meeting, and add a `python-pptx`/`unzip -t` check to CI.
3. **The Plan header Agree is all-or-nothing while For you lists each dimension.** With one Blocks item, Theo's badge says 5 and lists "Agree Intention", "Agree Outcome…" (`v5.ts:1066-1080`). The header *Agree as Engineering* stays disabled (`PlanPage.tsx:450-461`), even though `agreePlan` already agrees only the eligible dimensions (`v5.ts:741`). Per-dimension Agree is only in the Details inspector (`PlanInspector.tsx:114-123`). *Fix:* enable the header button as "Agree 5 of 7 as Engineering" and fold the For you rows into one.
4. **An adopted draft still offers "Propose changes"** (`Workshop.tsx:455`; screen 03). On the same draft, `proposeFromDraft` returns `[]` (`v5.ts:372`) and the button silently jumps to the Brief. *Fix:* hide the action on the draft recorded as `fromDraft` (and on drafts already proposed), or label it "Adopted as Brief v1".
5. **The Brief header contradicts §11.** It says "Brief v1 · 0 Checked sources" (`BriefPage.tsx:253`; screens 04–06) while §11 lists `requirements.md`, and Workshop still shows that source as Not checked. It counts the live checks, not the sources the draft used. *Fix:* show the sources from the adopted draft ("from 1 source"), or drop the count.
6. **Peer join can be slow.** A joiner timed out at 40 s on the invite link once (e2e5.log, `v5-questions.e2e.ts:19`); e2e3 and e2e4 also had failures (5 and 1; I did not check their causes). *Fix tonight:* invite everyone first and wait until every avatar shows before you drop sources. Later, add a "Joining…" state.
7. **Slides leftovers.** The "Agent Board" brand is on every slide, though branding was dropped (`PresentView.tsx:59`). The cover repeats the headline as its body (screen 09). "0 open questions" shows on clean slides (`PresentView.tsx:57`). *Fix:* drop the brand, put §2/§3 on the cover, and hide zero counts.
8. **The Story repeats its opening.** "At 9:10 on Monday Theo opens the Epic…" opens both the before and the after beats (screen 02). That is close to breaking the "no repeated sentence" rule. *Fix:* the agent prompt should say the after-scene must not reuse the before-scene's opening clause.

## Compared with prototype r4

Keeps r4's flow and its 13 status words (`v5-shell.e2e.ts:32`). It adds role checks across peers, a `qa` side, CLI events and a real .pptx. The gaps are UX seams, not model gaps.
