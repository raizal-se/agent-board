# R1 · Opus proposal: one living plan, read three ways

## 1. Design in one sentence

Each Epic is **one signed record** that agents keep current. People read it three ways: what we agreed (**Plan**), what reality says (**Progress**) and what waits on me (**For you**). The same functions compute all three, so they can't disagree.

## 2. Surfaces

```text
┌ Planning pipeline   ✓ 2 of 5 criteria met · ? U12, 3 not measured · ⚠ 2 at risk  For you 3 ┐  ← Epic line, always visible
├ Plan │ Progress │ Notes ──────────────────────────────────┬────────────────────────┤
│                                                          │ Item panel             │
└──────────────────────────────────────────────────────────┴────────────────────────┘
```

| Surface | Its one question | Who, when | Principle |
|---|---|---|---|
| **For you** (landing) | What waits on me, and what changed for me? | Everyone, every visit | Materiality over activity |
| **Plan** | What do we want, why, and what did we agree? | Product and Engineering, while shaping and signing | Intent before action; Shared understanding before commitment |
| **Progress** | Are we getting there, and is it working? | Anyone checking in; QA before a release | Outcomes over outputs |
| **Notes** | What do we know and think so far? | Anyone, any time | Phase 2.1: thinking ≠ planning |
| **Item panel** | One thing: its contract, its state and why, its history | Opened from any row | Phase 7.3: one identity |

Plan and Progress stay separate: agreed text changes only through decisions, reality with every deploy (Phase 5.4). Map, compare, slides and release notes are **generated on demand** (Phase 5.8).

## 3. Concepts (closed list)

- **Objects (9):** Epic, Note, Plan, Part, Success criterion, Decision, Question, Task, Evidence (PR, deploy, run, capture).
- **Agreement (3)**, for a plan part or a task contract: Draft · Agreed · Changed.
- **Question (2):** Blocks · Doesn't block. Its answer becomes a Decision in its part, so that part re-confirms.
- **Task (4)**, always with "because …": Waiting · Ready · In progress · Done.
- **Epic line (3):** Done · Unknown · At risk (**On track** when At risk is empty). Each criterion sits on one of these lines.
- **Actions (4):** Agree, Still OK, Take (= accept; also agree, if you're an engineer), Decide.

That is **15 states**, down from 35–75.

## 4. Phase handoffs

Handoffs carry **references, not copies**. A signature covers one part's exact text.

```mermaid
flowchart LR
  N[Notes] -- agent drafts,<br/>keeps sources --> P[Plan<br/>outcome · scope · criteria · parts]
  P -- Agree once<br/>Product + Engineering --> A[(Signed parts)]
  A -- agent proposes,<br/>owner takes --> T[Tasks<br/>inherit their part]
  T -- agent links --> E[Evidence]
  E -- derived --> S[Epic line]
  S -- a person edits a part --> C{Changed}
  C -- Still OK from affected<br/>signers + task owners only --> A
```

| Handoff | What is carried | What the person sees |
|---|---|---|
| Thinking → Plan | Each sentence links to its note and is tagged **known**, **assumed** or **proposed**. In a finding, facts become known lines, the recommendation a proposed Decision, unverified points Questions. | A draft with sources in the margin |
| Plan → Agreement | One signature per part; open questions stay attached to their part. The Brief is the top of the Plan, so agreeing is publishing. | One **Agree**: "You agree to C1–C3. U12 still blocks OR-4." |
| Agreement → Tasks | Each task inherits its part's outcome, criteria and constraints. Dependencies and a proposed owner are part of the contract. | "Take OR-4?" with "Waiting · because U12" |
| Tasks → Delivery | PRs, deploys and runs are linked to the task and its criteria. | "In progress · because #313 is in review" |
| Delivery → Status | Criteria checked against evidence; each risk has a reason and one owner. | The Epic line |
| Status → Change | An edit creates a new version of that part only, with a sentence diff for its signers and the owners of tasks that inherit from it. A changed direction warns but doesn't block. | "C3 changed. Still OK?" |

Your signature holds until the text you signed changes, so nobody re-checks anything.

## 5. The attention rule

```text
needsYou(p)  = { r : p ∈ waitingOn(r) }        no cap · badge = number of records
waitingOn(r) =
  plan part, Draft or Changed        → signers who haven't signed this version
  question, Blocks or unclassified   → its addressee (else the owner of what it blocks)
  task contract, Draft               → its proposed owner, + the Engineering signer
                                       if that owner isn't an engineer
  task contract, Changed             → its owner
  at-risk reason                     → its owner
  anything else                      → nobody
```

**Why the list can be trusted to be complete:**
1. Every "Waiting on Theo" label, on every surface, is printed by this same `waitingOn`, so the label and Theo's list can't disagree.
2. A question addressed to a side goes to the person who signed for that side.
3. An unfinished record with no owner becomes an at-risk reason, "nobody owns this", owned by the Epic owner.

Items are ordered by how many tasks wait on them, and only acting on an item clears it (D08). **Since you last looked**, which is not counted, has one line per material change to something you signed, own or raised, with what happens next.

## 6. Agents

**Silently:** draft the plan, propose tasks and owners, link evidence, reconcile planned with deployed, check notes against agreed parts, write catch-up lines, generate outputs.

**They can bring a person only three things:**
1. A **question that blocks a named commitment**, addressed to one person, with options and a recommendation. Otherwise it stays a note.
2. A **proposed change** to an agreed part, as a sentence diff. It applies only when a signer accepts it.
3. An **at-risk reason** with its evidence, for its owner. An unmatched commit goes to its author.

They never approve, set a status or queue reviews.

## 7. Removed or demoted

| Today | Becomes | Why |
|---|---|---|
| Story | Top of the Plan and the Epic line | It duplicated both |
| Workshop | **Notes**; no Include/Review/Exclude, layout proposals or snapshots | Thinking needs no gates |
| Brief | Top of the Plan; no reviewer matrix, no publish step | A second copy with its own approval |
| Plan map | **Parts**, with the map on demand | Its 9 agreement states become 3 |
| Task map | A list in Progress; no phases or story points | Parts already group tasks |
| Feature map | Criteria with evidence; no 7-class triage | An unexpected diff becomes a question to its author |
| Evolution | One "Live now · Next" line | Agents reconcile, and gaps become risks |
| Presentation | An **Export** action | Reports are generated |
| For you's 4 tabs × 5 groups | One list | One rule |

## 8. Principle check

| Principle | How it is met |
|---|---|
| Intent before action | The Plan opens with the outcome, and each task inherits it |
| Shared understanding before commitment | One Agree by Product + Engineering before tasks |
| Sufficiency over completeness | No required sections; you can agree with classified questions still open |
| Clarity without sacrificing autonomy | A contract gives the objective, criteria and boundaries, not steps |
| Evidence before assumption | Lines tagged known, assumed or proposed; Done needs evidence |
| Materiality over activity | For you holds only what waits on you |
| One reality, multiple perspectives | One record; every label comes from one function |
| Human accountability, agent assistance | Agents raise 3 kinds of item; people Agree, Take, Decide |
| Adaptability over rigidity | Only the changed part re-confirms; history is automatic |
| Outcomes over outputs | The Epic line leads with criteria met, not tasks done |

## 9. Walkthrough: U12 / OR-4

| # | Who | What happens | Clicks | Checks |
|---|---|---|---|---|
| 1 | You | Add the roadmap excerpt and the screenshot to Notes; Theo's agent adds its finding | 2 | 0 |
| 2 | You | **Draft plan** writes the outcome, criteria, C1–C3 and D07–D09; the finding's unverified point becomes U12, blocking OR-4 | 1 | 0 |
| 3 | You, Theo | Read the plan and Agree. | 1 each | 1 each |
| 4 | Owners | Take tasks: Theo OR-1, OR-4; Kai OR-2, OR-3; Ines OR-5; Lena OR-6. Theo also agrees OR-5 and OR-6 | 1 per task | 1 per task |
| 5 | You | In For you, decide U12: "Each action once", which becomes D10. | 2 | 1 |
| 6 | Theo | "C3 changed. Still OK?" Yes. OR-4 turns Ready by itself. | 1 | 1 |
| 7 | Nobody | PRs #301–#313 link themselves to their tasks. | 0 | 0 |
| 8 | Lena, Kai | "rc.1 failed staging. Re-run or hold?" · "#306 is missing from production. Redeploy?" | 1 each | 1 each |
| 9 | You | Is it working? The Epic line at a glance, Progress for detail | 1 | 1 |

**You: 7 clicks and 3 checks. Theo: 6 and 6. Kai: 3 and 3. Lena: 2 and 2. Ines: 1 and 1.** Zero re-checks. Today's prototype puts at least six gates in four views on the same path.

## 10. Prototype scope (no backend)

- One in-memory record read through four pure functions: `waitingOn`, `taskState`, `epicLine`, `needsYou`. A dev assertion fails if any rendered "Waiting on X" is missing from X's list.
- Surfaces: For you, Plan, Progress, a minimal Notes (3 sources plus Draft plan) and the Item panel.
- **View as** You, Theo, Kai or Lena.
- Scripted events: *Agent drafts plan*, *PR merged*, *rc fails*, *A day passes*. Scenarios: Empty, Planning and Delivery. No map and no export.
- Rerun usability tasks T1–T5, plus T6: "You were away a day. What changed?"

## 11. Biggest risk

**For you floods, and people stop trusting it.** Treating unclassified questions as Blocks, while agents keep raising questions, is how the BB rehearsal got 11 questions and 10 links on an 11-task Epic. My guard is untested: an agent question must name the commitment it blocks. I also doubt one Plan page stays readable at 6 parts × 6 tasks, and people may miss the canvas.
