# R2 Review & Revised Position — Gemini 4 Neon

## 1. Review of the other two proposals

### Opus (`r1-opus-proposal.md`)
- **Strongest ideas to adopt:**
  - Persistent **Epic line** in the shell (`criteria · unknown · at risk · For you N`): answers *"Is it working?"* in 0 clicks anywhere.
  - **`waitingOn(r)`** powering both inline labels and `For you`, with a dev assertion preventing drift.
  - **Engineer `Take` = approve + accept** in one click; **unowned-item fallback** to Epic owner; impact-ordered `For you`.
  - Uncounted **Since you last looked** strip for async catch-up without badge noise.
  - **Agent guard:** agent questions must name the commitment they block, else stay notes.
- **Principle violations / added complexity:**
  - Five surfaces (`For you`, `Plan`, `Progress`, `Notes`, `Item panel`) and 9 objects/15 states re-introduce room-switching (*One reality, multiple perspectives*; Phase 1.7).
  - Resolving `U12` by flipping parent Part `C3` to `Changed` forces re-confirm on unrelated sibling tasks (`OR-6`), breaking Phase 8.7 and `contracts-and-health-proposal.md` ("stops only what it touches").
  - Splitting task `Agreement` (`Draft`) from task `State` (`Waiting`) makes newcomers parse two status tags per row.
- **UI/UX weaknesses:**
  - No mobile plan: a 5-part horizontal `Epic line` + side `Item panel` breaks at 390px.
  - Long `Plan` pages risk wall-of-text reading load; no inline before/after visual diff for UI checks (`7d3f0b2`).
- **Handoff risk:** A separate `Notes` tab lets post-approval findings sit unnoticed, drifting from `Plan`.

### Astra (`r1-astra-proposal.md`)
- **Strongest ideas to adopt:**
  - **Concrete `Example`s** (expected behavior + observable criterion beside live observations): strongest tool for genuine *Shared understanding before commitment*.
  - **Counterexample check** before signing; **typos preserve signatures**; **shared action IDs** preventing duplicate counts.
  - **Offline honesty** ("Last synced HH:MM" instead of promising completeness)—crucial for P2P Yjs (`PRODUCT.md`).
- **Principle violations / added complexity:**
  - Counting `Ready` tasks and suggested dependencies in `For you` breaks `contracts-and-health-proposal.md` (blocking only) and *Materiality over activity*, reviving badge fatigue.
  - Dropping PPTX export violates `PRODUCT.md` ("exports to PPTX only").
  - Merging agreed intent and live execution into one `Epic` accordion blurs Phase 5.4 (agreed record vs live reality).
- **UI/UX weaknesses:**
  - **Accordion jungle:** nested disclosures for reasoning, tasks, sources, and history hurt findability ("who owns OR-3?") and feel cramped on phones.
  - More clicks (**10** vs Opus's 7): Theo approves `OR-4` separately from taking it.
  - Inline chat alone is weak for scanning messy multi-source inputs before examples exist.
- **Handoff risk:** Cross-cutting constraints ("older boards load unchanged", "trusted team until M3") don't belong to one Example and get buried inside collapsed rows.

## 2. Where my own R1 was wrong or weaker

1. **No catch-up strip:** I left async awareness as a doubt instead of designing Opus's uncounted *Since you last looked* strip.
2. **Abstract criteria:** My `Plan` risked becoming a mini-Brief; Astra's concrete `Example`s prevent hidden misinterpretation.
3. **Buried summary:** Keeping `Epic summary` inside `Progress` cost an extra click vs Opus's persistent `Epic line`.
4. **Missed edge cases:** Omitted unowned-work escalation (Opus) and offline sync honesty (Astra).
5. **Double click for engineers:** Didn't fold Engineering approval into `Take` (Opus).
6. **Weak agent-spam guard & no mobile layout:** Didn't require agent questions to name a blocked commitment, nor design for 390px screens.

## 3. Revised position

- **3 surfaces + persistent `Epic bar` + universal `Item sheet` + collapsible `Chat`:**
  1. **`For you`** (default if badge > 0): Blocking actions (ordered by tasks unblocked, actionable inline) + uncounted **Since you last looked** below.
  2. **`Plan`**: Direction & shared constraints + **Parts (`C1`–`C3`) anchored by Concrete Examples** + inline Decisions/Questions + collapsible **`Sources` drawer** (`Fact`/`Unverified`) + single dual-approval bar (typos preserve signatures).
  3. **`Progress`**: **Examples vs Reality** (discrepancies + before/after capture diffs) + **Tasks** (derived state + *"because …"*, 1-click Engineer `Take` = approve+accept) + on-demand timestamped **Export PPTX**.
- **Closed concepts — 6 objects, 13 states:** `Source` (`Fact`/`Unverified`), `Plan` (Direction + Parts: `Draft`/`Agreed`/`Changed`), `Example` (`Unmeasured`/`Met`/`Mismatch`), `Decision`, `Question` (`Blocks`/`Doesn't block` → `Resolved`), `Task` (`Draft`/`Waiting`/`Ready`/`In progress`/`Done` — derived).
- **Attention rule:** One `waitingOn(r)` drives inline labels and `For you` (dev-asserted equal): unsigned/changed Part, `Blocks` Question (naming blocked commitment), `Draft`/changed Task, or owned `At risk` (unowned → Epic owner). Shared action IDs; uncapped; reading clears nothing; `Ready` tasks stay out of badge; offline shows last sync time.

```text
DESKTOP (1280px)
+------------------------------------------------------------------------+
| Planning pipeline | ✓1/4 · ?U12,2 unmeas · ⚠2 risk | [For you 3]      |
| [For you] [Plan] [Progress]                  [View as: You] [Chat]     |
+-----------------------------------------------+------------------------+
| FOR YOU (3 blocking · by impact)              | ITEM SHEET             |
| [!] U12: Badge unit? (blocks OR-4)            | U12 · Blocks OR-4      |
|     (*) Each action ( ) Each row   [Decide]   | Fact: needs-you.ts:58  |
| [!] 7d3f0b2 UI diff ("Open brief"→"Plan rev") | [Before][After] diff   |
|     [Doesn't block + note] [Open diff]        | History · Citations    |
| --- Since you last looked (uncounted) ---     |                        |
| • Theo shipped OR-1 (#301) → OR-2 live        |                        |
+-----------------------------------------------+------------------------+
| PLAN: Direction+Constraints | C1–C3 Parts     | [Sources drawer ▸]     |
|   Each Part: Examples + Decisions + Questions | roadmap·board·finding  |
|   [✓ Product · You] [✓ Engineering · Theo]    | [Draft into Plan]      |
+-----------------------------------------------+------------------------+
| PROGRESS: Examples vs Reality | Tasks by Part | [Export PPTX]          |
|   OR-3 Kai · Waiting · because #306 not live  | OR-4 Theo · Waiting U12|
+-----------------------------------------------+------------------------+

PHONE (390px · ≥44px targets)
+---------------------------+
| Planning pipeline [You 3] | <- tap -> For you
| ✓1/4   ?U12,2   ⚠2 risk   | <- tap -> Progress
+---------------------------+
| [!] U12 (blocks OR-4)     |
| (*) Each action once      |
| ( ) Each row once         |
| [      Decide U12      ]  |
| [!] 7d3f0b2 UI diff       |
| [Diff] [Doesn't block]    |
| -- Since last visit (2) ▾ |
+---------------------------+
| For you|Plan|Prog|Chat    | <- fixed 44px bar
+---------------------------+
```

## 4. Points in dispute for `v3-decisions.md`

|Dispute|Options|Recommended decision|
|---|---|---|
|1. Surfaces & `Notes`|2 (Astra) · 3 + `Sources` drawer (Neon) · 5 with `Notes` tab (Opus)|**3 surfaces + `Sources` drawer in `Plan`**: avoids accordion nesting and prevents `Notes` drift.|
|2. Badge scope|Blocking only (Opus/Neon) vs include `Ready` & links (Astra)|**Blocking actions only** (`contracts-and-health-proposal.md`); fold suggested links into `Draft` tasks.|
|3. Plan unit|Parts (Opus/Neon) vs Examples (Astra)|**Parts anchored by Concrete Examples**: Parts scope `Still OK`; Examples prevent misinterpretation and pair with live checks.|
|4. Question resolution|Direct 2nd-side confirm (Astra/Neon) vs `Part` Changed (Opus)|**Confirm the Question directly** (You → Theo) so sibling tasks in the Part stay untouched.|
|5. Export|Drop PPTX (Astra) vs on-demand PPTX (Opus/Neon)|**On-demand timestamped PPTX** (`PRODUCT.md`, zero slide editor).|
