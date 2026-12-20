# v3 decision record

R5 · 20 Dec 2026 · Opus, from the R1–R4 work of Opus, Astra and Neon. The only source for `apps/web/prototype/v3/`: **if it isn't here, it isn't built.** R4 and R5 change logs at the end.

## 1. Decision summary

1. **One Epic record**; every view, label and count derives from it.
2. **Three tabs:** **For you**, **Plan**, **Progress**, plus one **item sheet** and one **chat bar**.
3. **Plan = Parts with checkable criteria**; an ambiguous criterion gets a concrete example.
4. **Agree once:** one Agree per signer covers the draft. Later only changed text asks its signers for **Still OK** or **Suggest a change**; *Wording only* keeps signatures.
5. **One task chip** with a *because*: Waiting · Ready · In progress · Done. Taking is accepting; changed terms return to Engineering (+ Product) and the owner.
6. **Questions** Block (default) or Don't block with a working assumption. A decision settles once its Part is Agreed again; later versions keep the choice.
7. **For you is complete by construction:** uncapped distinct actions, one named person each; every "Waiting on X" leads to one of them.
8. **Evidence counts only for the version and environment it checked.** The Epic line (Done · Unknown · At risk, or On track) shows on every tab.
9. **Agents work silently**; people see requested drafts, blocking questions, diffs, and risks with evidence.
10. **Removed:** Story, Workshop, Brief versions, maps, canvases, triage, Evolution tabs, slide editor. Export: dated PPTX.

```mermaid
flowchart LR
  subgraph R[One Epic record]
    P[Direction · Parts · Criteria]
    Q[Questions · Decisions]
    T[Tasks + contracts]
    S[Sources · Evidence, per version]
    H[(History, append-only)]
  end
  R --> F1[actions · blockedBy · waitingOn] --> FY[For you + badge]
  F1 --> LB["every 'Waiting on X' label"]
  R --> F2[taskState] --> PG[Progress]
  R --> F3[epicLine] --> EL[Epic line on every tab]
  R --> PL[Plan]
  R --> X[Export PPTX, dated]
  C[Chat bar, scoped to the open item] -- people decide, agents draft --> R
```

## 2. Surfaces

| Surface | Its one question | Who, when |
|---|---|---|
| **For you** | What waits on me, and what changed for me? | Everyone, every return |
| **Plan** | What do we want, why, and what did we agree? | Product and Engineering |
| **Progress** | Is it working, and who can move it? | Anyone; QA before a release |
| **Item sheet** | What is this, why this state, what's next? | From any row |
| **Chat bar** | Ask or add, about what's open | Any time; files become Sources |

**Where you land.** An empty Epic opens on Plan; otherwise For you, even at zero. A link opens its target.

### 2.1 For you

```text
DESKTOP (viewing as You, Delivery)
┌───────────────────────────────────────────────────────────────────────────────┐
│ Planning pipeline   ✓ 3/6 done  ? 4 unknown  ⚠ 3 at risk           View as You▾│
│ [For you 2]  Plan  Progress                                as of 19 Dec 10:42  │
├────────────────────────────────────┬──────────────────────────────────────────┤
│ NEEDS YOU · 2                      │ U12 · What does the For-you badge count? │
│ ▸ Decide U12 · badge unit          │ Blocks OR-4 only · C3 Trust the number   │
│   frees OR-4, then OR-6            │ Example: a task with 3 open questions    │
│   7d3f0b2 changed a label          │ adds ? to the badge                      │
│   no task or PR · unowned → you    │ ( ) Each action once → adds 3            │
│                                    │     Recommended · Theo's agent ↗ finding │
│ YOUR WORK · none                   │ ( ) Each row once → adds 1               │
│                                    │ ( ) Blocking only · needs M2 T2.1        │
│ SINCE YOU LAST LOOKED · 18 Dec 17:00│ Next: Theo gives Still OK on C3, then   │
│ · v2.7.0 live 09:10 without #306   │ Theo can agree & take OR-4.              │
│   → Kai decides                    │ [Decide]  [Doesn't block…]               │
│ · rc.1 failed staging → Lena       ├──────────────────────────────────────────┤
│                                    │ 💬 Ask about U12…               [Attach] │
└────────────────────────────────────┴──────────────────────────────────────────┘

THEO, AFTER YOU DECIDE (detail pane)          DOESN'T BLOCK… (dialog)
│ C3 Trust the number · changed by You    │   │ U12 doesn't block OR-4         │
│ C3.1                                    │   │ Owner  You                     │
│ - Badge = list total in the agreed unit │   │ Note   [decide after phone run]│
│ + Badge = list total, each action once  │   │ OR-4 proceeds assuming:        │
│ Why: You decided U12 ↗                  │   │ ( ) Each action once ★  ( ) …  │
│ Signed v1 stays visible ▸               │   │ U12 stays under Unknown.       │
│ [Suggest a change…]        [Still OK]   │   │ [Cancel]  [Doesn't block]      │

PHONE (390px)
┌────────────────────────────┐
│ Planning pipeline   ⚠ 3  › │ ← worst line; tap opens Progress
├────────────────────────────┤
│ NEEDS YOU · 2  as of 10:42 │
│ ▾ Decide U12 · badge unit  │
│   Blocks OR-4 only         │
│   Task with 3 questions    │
│   adds ?                   │
│   ( ) Each action once ★   │
│   ( ) Each row once        │
│   ( ) Blocking only        │
│   [ Decide ] [Doesn't…]    │
│ ▸ 7d3f0b2 changed a label  │
│ YOUR WORK · none           │
│ SINCE YOU LOOKED · 2     ▸ │
├────────────────────────────┤
│ For you 2│Plan│Progress│Ask│ ← bottom bar, 44px
└────────────────────────────┘
```

- **Needs you** is counted, ordered by tasks freed. *Your work* and *Since you last looked* are not.
- **Desktop:** list plus detail pane. **Phone:** the row expands in place.
- **Decide:** choose, then press Decide. The recommendation is labelled, never preselected.
- **After acting,** a receipt replaces the row ("Decided · Theo gives Still OK next"), offline too. Reading clears nothing (D08).
- **At zero:** "No decisions or requests for you · as of 10:42", then "Your work: OR-1 is ready ▸" if you have one.

### 2.2 Plan

```text
DESKTOP (main column; the item sheet docks on the right when a row is opened)
│ PLAN · Agreed 18 Dec · ✓ You (Product) · ✓ Theo (Engineering)     [History ▸]│
│ Direction A teammate who opens the Epic finds and acts on every item that     │
│           needs them without help.                                            │
│ Why       Engineering saw 3 of 15 actions (rehearsal 17 Dec)  ↗ board finding │
│ Scope     In: full list · open at object · badge unit · invite approver ·     │
│           second-role check     Out: email/push · read state · roles (M3)     │
│ Assumption  Older boards load unchanged · trusted team until M3 (U1 open)     │
│ C1 See everything that needs you      Agreed   OR-1 Done  OR-2 Done           │
│    ✓ 15-action fixture → all 15 reachable          Met · CI 19 Dec · v1       │
│    ✓ A plan approval is never hidden behind questions   Met · staging · v1    │
│    D07 One rule derives list and preview · D09 Badge opens the full list      │
│ C2 Act on an item where it lives      Agreed   OR-3 Done  OR-5 In progress    │
│ C3 Trust the number                   Agreed   OR-4 Waiting  OR-6 Waiting     │
│    ? Badge equals list total in agreed unit             Not measured          │
│      e.g. task with 3 open questions → adds ?   U12 blocks OR-4 · You decide  │
│ Sources (3) ▸                                                                 │
│ 💬 Ask or add to the Plan…                                          [Attach]  │

DRAFT AGREE BAR (replaces the first line while the Plan is a Draft)
│ DRAFT v1 · one signature covers all of it · waiting on You · Theo             │
│ You agree to: direction, scope, C1–C3. Still open: U12, blocking OR-4 only.   │
│                                     [Suggest a change…]  [Agree as Product]   │

DIRECTION CHANGED (shown to Theo after You edit it; counted once; blocks nothing)
│ Direction changed by You · nothing is blocked                                 │
│ - …finds and acts on every item that needs them without help.                 │
│ + …finds and acts on every item that needs them, on desktop and phone.        │
│ Do C1–C3 still serve it?                     [Reopen a part…]  [Still OK]     │

PHONE
┌────────────────────────────┐
│ Planning pipeline   ⚠ 3  › │
├────────────────────────────┤
│ Agreed 18 Dec · You✓ Theo✓ │
│ Direction: a teammate finds│
│ and acts on every item… ▸  │
│ ▸ C1 See everything  2/2 ✓ │
│ ▸ C2 Act where it lives  ? │
│ ▸ C3 Trust the number U12  │
│ Sources 3 ▸   History ▸    │
├────────────────────────────┤
│ For you 2│Plan│Progress│Ask│
└────────────────────────────┘
```

- **Agree** states what you agree to and what stays open.
- **Editing** versions only that Part; the editor may tick *Wording only*. Signers see its word diff in Since you last looked, with **Reopen** to make it material.
- **Sources** keep facts, recommendation and unverified points apart. **History** keeps every change and earlier result.

### 2.3 Progress

```text
DESKTOP
│ ✓ Done     3 of 6 tasks (2 live) · 2 of 4 criteria met                        │
│ ? Unknown  U12 · 2 criteria not measured · outcome: no usability run yet      │
│ ⚠ At risk  rc.1 failed staging · Lena   #306 not in production · Kai          │
│            7d3f0b2 unexplained label change · You                             │
│ Live now   v2.7.0 since 19 Dec 09:10 + hotfix #309, without #306              │
│ Next       v2.7.1 · Planned · 22 Dec, only if the rc passes                   │
│ In progress  OR-5 Ines · because #313 is in review                            │
│ Waiting      OR-4 Theo · because U12 is open · Waiting on You                 │
│              OR-6 Lena · because OR-4 isn't done · Waiting on You             │
│                          prep underway, no PR yet                             │
│ Done         OR-1 Theo · check passed · live                                  │
│              OR-2 Kai · check passed · live                                   │
│              OR-3 Kai · check passed · #306 not live                          │
│                                                            [Preview export]   │

PHONE, AFTER ONE TAP ON THE WORST-LINE CHIP
┌────────────────────────────┐
│ ⚠ At risk 3                │ ← expanded, named
│   rc.1 failed staging·Lena›│
│   #306 not in prod · Kai  ›│
│   7d3f0b2 label · You     ›│
│ ? Unknown 4              ▸ │
│ ✓ Done 3/6 · 2/4 met     ▸ │
│ Live v2.7.0 · Next 22 Dec  │
│ OR-5 In progress · #313    │
│ OR-4 Waiting · U12 · You   │
│ OR-6 Waiting · OR-4 · You  │
├────────────────────────────┤
│ For you 2│Plan│Progress│Ask│
└────────────────────────────┘
```

- **Each reason** opens its sheet: evidence, owner, **Doesn't block…**. A risk clears only when facts change or its owner marks it.
- **Phone chip:** At risk N, else Unknown N, else On track.

### 2.4 Item sheet and chat

```text
DESKTOP: right panel, 420px            PHONE: full screen
┌──────────────────────────────┐       ┌────────────────────────────┐
│ OR-4 Badge counts the agreed │       │ ← Back                OR-4 │
│ unit · Theo (proposed)       │       │ Waiting · because U12      │
│ Waiting · because U12 is open│       │ Waiting on You · decide ›  │
│ Waiting on You · decide U12 ›│       │ Contract · Draft v1        │
│ CONTRACT · Draft v1          │       │ Serves C3.1 · after OR-1 ✓ │
│ Serves C3.1 · after OR-1 ✓   │       │ Done when: count fixture   │
│ Done when: count fixture     │       │ passes in CI, agreed unit  │
│ passes in CI, agreed unit    │       │ Evidence ▸   History ▸     │
│ Signs: Theo (Engineering)    │       │                            │
│ EVIDENCE  #311 merged 19 Dec │       │ [ Ask about OR-4…        ] │
│ HISTORY ▸                    │       └────────────────────────────┘
│ 💬 Ask about OR-4…   [Attach]│
└──────────────────────────────┘
```

Order: state and *because*, who can move it, terms, evidence, history. The `7d3f0b2` sheet shows `captures/ab-epic-board.png` ("Before") beside "After · capture pending".

## 3. Closed concept list

| Object | What it is |
|---|---|
| **Epic** | One plan for one delivery period: direction, why, scope, assumptions, owner, two signers |
| **Part** | A named piece of the plan (C1–C3), signed and versioned on its own |
| **Criterion** | An observable result in a named environment; an example if readable two ways |
| **Decision** | A choice, reasons, rejected alternatives, who, when, and the Part version it produced |
| **Question** | Something uncertain, addressed to one person, naming what it blocks |
| **Task** | A contract (criteria served, its own Done-when check, dependencies, owner) plus the work |
| **Source** | A document, screenshot, note or agent finding |
| **Evidence** | A dated PR, deploy, run or commit, with its environment and the version it checked |

| Applies to | States |
|---|---|
| Direction, Parts, task contracts | Draft · Agreed · Changed |
| Question | Blocks (default) · Doesn't block (owner, note, working assumption) · Decided, settled once its Part is Agreed with the choice in it |
| Task, as one chip with *because* | Waiting · Ready · In progress · Done (its check passes on the agreed version) |
| Criterion | Met · Missed · Not measured (no result for this version) |
| Epic line | Done · Unknown · At risk, or **On track** |

- **Marker:** *Assumption*. Every other line links a source or is Draft.
- **Actions (8):** Agree (or Agree & take) · Still OK · Suggest a change · Take · Decide · Doesn't block · Reopen · Assign.
- **Derived only:** risks, task and criterion states, Epic line. Deployment is evidence, not a state.

## 4. The attention rule

```text
actions(record) → each action: id · kind · person · target · frees N tasks     (only ready ones)

  Plan text never signed by p        → Agree           · each signer · ONE id per signer per plan revision;
                                                         one press signs direction + every Part version
  Direction or Part Changed          → Still OK        · each signer missing this version, except its editor
    (not Wording only)                  or Suggest a change (any Part) · Reopen a part (direction only)
  Question Blocks, undecided         → Decide          · addressee, else whoever raised it
  Contract Draft (new, or edited     → Agree           · Engineering signer (+ Product signer if users affected)
    before Take)                       Agree & take    · when that signer is also the proposed owner
  Contract Agreed, no owner          → Take            · proposed owner
  Contract Changed after Take        → Still OK        · Engineering (+ Product if users affected) + owner;
                                                         one id per person; work goes on under the signed version
  Task with no owner and no proposed owner → Assign    · Epic owner
  Risk, not marked Doesn't block     → Doesn't block / fix · its owner, else the Epic owner

ready? by kind:
  Agree (plan) · Still OK (any)   no UNDECIDED Blocks question whose blocks[] names that text
                                  (the direction, a Part, or a task for its contract)
  Agree / Agree & take / Take     its Part Agreed at the current version
    (contract)                    · no UNSETTLED Blocks question whose blocks[] names the task
                                  · no task in its `after` awaiting Still OK
  Decide · Assign · risks         always
`after`           = ready? reads it only for a predecessor awaiting Still OK;
                    a predecessor must be Done only to start (chip Waiting → Ready)

Suggest a change  = a Blocks question to the editor, blocks:[that Part]; Still OK on it pauses
                    until decided; the signed version stays visible
Decide            = the decider's signature on the Part version holding the choice (new if text changes)
later versions    = keep every decided choice (old ones in History); only another Decide replaces
                    one, and the replaced question then follows that decision
question settles  = Doesn't block, or decided and its Part Agreed at a version holding the choice
Doesn't block     = owner + note; if it blocked a task, a working assumption shown in that contract

Wording only      = text changes, version doesn't (signatures and results stay); Reopen bumps it
needsYou(p)       = distinct ids of ready actions for p · no cap · badge = its size
blockedBy(x)      = x's first unmet gate: Blocks question (once decided, its Part) → Changed Part
                    → predecessor awaiting Still OK → own contract → owner → unfinished predecessor
waitingOn(x)      = follow blockedBy until an item has ready actions → their persons (not counted again)
label(x)          = "Waiting on <person> · <action>"  if waitingOn(x) is non-empty
                    else the end of the chain: "OR-1 · Theo · Ready"
```

```mermaid
sequenceDiagram
  participant You
  participant Theo
  Note over You,Theo: OR-4 "Waiting on You · decide U12"
  You->>You: Decide U12 = Each action once (signs C3 v2)
  Note over You,Theo: OR-4 "Waiting on Theo · Still OK on C3"
  opt Theo disagrees
    Theo->>You: Suggest a change on C3 = U13, blocks C3
    Note over You,Theo: Still OK pauses, signed v1 visible. OR-4 "Waiting on You · decide U13"
    You->>You: Decide U13 (signs C3 v3, keeps Each action once, v2 to History)
  end
  Theo->>Theo: Still OK on the newest C3 → U12 (and U13) settle
  Note over You,Theo: every tab: "Agreed: Each action once (You + Theo)"
  Theo->>Theo: Agree & take OR-4, terms visible
  Note over Theo: OR-4 In progress · #311 merged, check not run
```

**Why it stays complete:**

1. **One derivation.** List, badge, receipts and every "Waiting on X" read `actions()` and `blockedBy()`.
2. **A closed world.** Every gate that can stop work is a row above.
3. **Every action has a named person.** Assign only when nobody is proposed.
4. **Distinct IDs.** One plan Agree per signer; one Still OK per person, even with two roles.
5. **No cap.** Reading never clears an item.
6. **Offline,** the list shows "as of 10:42"; your actions apply locally at once.
7. **A dev assertion** fails if anyone named in "Waiting on X" lacks that action.

**Not counted.** *Your work*: tasks you own, Ready first. *Since you last looked*: one line per change to what you signed, own or raised (what, why, who acts next); cancelled reverts (#300/#310) fold away.

| Scenario | You | Theo | Kai | Ines | Lena |
|---|---|---|---|---|---|
| Empty, after *Agent drafts plan* | 1: Agree | 1: Agree | 0 | 0 | 0 |
| Planning, 18 Dec 16:00 | 1: U12 | 2: Agree OR-5, OR-6 | 0 | 0 → Take OR-5 | 0 → Take OR-6 |
| Delivery, 19 Dec 10:42 | 2: U12, 7d3f0b2 | 0 → Still OK on C3 | 1: #306 | 0 | 1: rc.1 |

"→" appears once its gate clears. OR-5 doesn't change what users get (C2 covers it), so You don't sign it.

## 5. Phase handoffs

```mermaid
flowchart LR
  A[Thinking<br/>chat + Sources] -- agent drafts on request,<br/>keeps source links --> B[Plan Draft]
  B -- one Agree per signer --> C[(Agreed Parts)]
  C -- tasks reference a Part,<br/>Agree or Take --> D[Tasks]
  D -- agent links PRs,<br/>runs, deploys --> E[Evidence, per version]
  E -- derived --> F[Epic line]
  F -- a person edits text --> G{Changed}
  G -- Still OK from the signers<br/>of that text only --> C
  G -- Suggest a change --> Q[Blocks question<br/>to the editor] -- decided --> G
  G -. direction edit: Still OK or Reopen a part,<br/>nothing blocks .-> C
```

| Handoff | What carries across (references, not copies) | What people see |
|---|---|---|
| Thinking → Plan | Source links per line; unverified points become Questions or Assumptions | A Draft with sources in the margin |
| Plan → Agreement | Signatures on exact versions; open questions stay on what they block | One **Agree**, stating what stays open |
| Agreement → Tasks | Criteria served and the task's own check | "Agree & take OR-4?" with terms |
| Tasks → Delivery | PRs, runs and deploys, bound to version and environment | "In progress · because #313 is in review" |
| Delivery → Status | Latest matching result per criterion; each risk has one owner | The Epic line |
| Status → Change | A new version of the changed text only; old results kept | "C3 changed. Still OK?", for its signers |

## 6. Agent behaviour

| Silent | Shown to people, with sources | Never |
|---|---|---|
| Search; draft on request; link PRs, runs and deploys; reconcile planned against live; fold reverts; write catch-up lines; generate the export | 1. A requested draft. 2. A question naming the commitment it blocks (else it stays in Sources). 3. A proposed change, as a diff. 4. A risk with evidence, for its owner | Agree, decide, classify a question, confirm links, mark *Wording only*, clear a risk, or set a status |

## 7. Removed or demoted

| Current prototype | In v3 | Why |
|---|---|---|
| Story | The top of the Plan plus the Epic line | It duplicated both |
| Workshop | Chat bar plus Sources drawer | Thinking needs no gates |
| Brief versions, publishing, section reviewers | The top of the Plan; agreeing is publishing | A second approved copy |
| Plan map | Parts | 9 agreement states become 3 |
| Task map, phases, story points | The task list in Progress | Parts already group tasks |
| Feature map triage | Criteria with evidence; unexplained changes become risks | Observation beside expectation |
| Evolution sub-tabs and amendments | "Live now · Next" and risks | Agents reconcile |
| Presentation editor | Export PPTX | Generated reports (Phase 5.8) |
| Suggested-link queue | Part of the task contract | 10 links on 11 tasks |
| For you tabs; agent Story proposals | One list in three groups | One rule |

## 8. Principle check

| Principle | How v3 meets it | Visible in the prototype |
|---|---|---|
| Intent before action | The Plan leads with direction; tasks serve criteria | OR-4: "Serves C3.1" |
| Shared understanding before commitment | Examples where readings diverge; disagreement becomes a question | Suggest a change on C3 |
| Sufficiency over completeness | Agree with classified questions open | "Still open: U12" |
| Clarity without sacrificing autonomy | A contract gives outcomes and checks, not steps | OR-4's terms |
| Evidence before assumption | Results count only for the version checked | Edit C1.1 → Not measured |
| Materiality over activity | Only actions count; typos and reverts stay quiet | A typo adds 0 |
| One reality, multiple perspectives | One `actions()` feeds every label and count | The dev assertion |
| Human accountability, agent assistance | Changed terms need Engineering (+ Product) and owner; agents never sign | OR-5 edit |
| Adaptability over rigidity | Only changed text re-confirms; a direction change blocks nothing | Editing C3 leaves OR-1 alone |
| Outcomes over outputs | Tasks, criteria and outcome shown apart | "3 of 6 done" beside "no usability run" |

PRODUCT.md holds too: next step on every card, catch-up says who acts, one owner per change.

## 9. Rejected alternatives

| Decision | Chosen | Rejected | Why |
|---|---|---|---|
| Surfaces | 3 tabs, sheet, chat bar (Neon; all in R2) | One long page (Astra R1); Notes tab (Opus R1) | Heavy on phones; one more place to visit |
| Arrival | Empty → Plan, else For you (Astra R2) | For you only when count > 0 (Neon R1) | Count-dependent arrival is unpredictable |
| Epic line on phone | Worst-line chip; one tap shows all three (Astra R3) | Full line (Opus R1, Neon R2); title only (Astra R2) | Worst news at 0 taps, no lost height |
| Criteria | Example where readings diverge (Astra R2) | Everywhere (Astra R1); never (Opus R1, Neon R1) | Abstract let U12 through; mandatory adds writing |
| Prediction check | A test method (§11) | A step before signing (Astra R1) | An ambiguity is already a Question |
| Addressing | A named person (Opus, Astra) | A side (Neon R1) | Breaks *One owner per change* |
| First agreement | One Agree per signer per plan revision (Astra R3) | One Agree per Part (Opus R3) | One signature produced three requests |
| Disagreeing | Suggest a change → Blocks question to the editor (Astra R3) | Sign or stay silent (Opus R3) | Tests compliance, not understanding |
| What pauses a signature | An undecided question naming that text (Neon R4) | Any question on it (Opus R4) | False block, deadlock |
| Prerequisites | `after` read only for a pending Still OK (Astra R4) | Never read (Opus R4) | It is the only predecessor list |
| U12 confirmation | Decide = your signature; settles when C3 is next Agreed, later versions keep the choice (Neon R3, Astra R4) | Owners too (Opus R1); separate Confirm (Neon R1); settles on Decide (Opus R3) | Asks Lena needlessly; a second mechanism; "Agreed" too early |
| Direction edit | Counted Still OK or Reopen a part per other signer (Opus R4, state from Neon R3) | Uncounted banner (Neon R3) | "A person decides" means someone is waited on |
| Typos | Editor marks *Wording only*; signers can Reopen (Astra) | Agent judges; every edit re-confirms (Opus R1) | Agents don't decide; re-checks annoyed R0 testers |
| Suggested dependencies | Inside the contract (Neon, Opus) | A link queue (Astra R1) | 10 links on 11 tasks |
| Counted | Decide, Agree, Take, Assign, risks | No Take/Assign (Neon); Start, due runs (Astra R2) | Zero must be true; own work isn't waiting |
| Approve + take | **Agree & take** in the sheet (Astra R2, Opus) | Two clicks (Neon R1); from the row (Opus R1) | Accept terms you can see |
| Done | Own check passes on the agreed version (Astra R2, R3) | Done = live (Opus R2, Neon) | Mixes execution with release (Phase 4.2) |
| OR-6 in Delivery | Waiting on OR-4, prep noted (Astra R3) | In progress (CASE §7) | Our chip can't show In progress before prerequisites |
| Task chip | One state with *because* | Two tags (Opus R1); separate Agreed state (Astra R1, Neon) | A newcomer reads one chip |
| Deciding | Choose, then Decide | One tap (Astra R2) | Choices deserve a deliberate step |
| Canvas, maps | None in v3 | Canvas (Neon); generated map (Opus R2) | Costliest to keep true |
| Export | Dated PPTX; prototype previews only (Astra R3) | Live link (Astra R1) | PRODUCT.md: PPTX; links drift |

## 10. Prototype build spec

**Views.** Static, no backend, in `apps/web/prototype/v3/`: shell (Epic line, tabs, View as, scenario and script menu), For you, Plan, Progress, item sheet, chat bar, export preview. Reuse only `inter.woff2` and `captures/ab-epic-board.png`.

```ts
// store.js: the only state. Views never cache derived values.
store = {
  now, online, viewer,                       // 'You' | 'Theo' | 'Kai' | 'Ines' | 'Lena'
  lastSeen: { You:'18 Dec 17:00', … },       // per viewer; moves only on "Leave and return"
  people: [{ id, name, side, engineer }],
  epic: { title, why, scope:{in,out}, assumptions, owner:'You',
          signers:{ product:'You', engineering:'Theo' },
          direction:{ text, version, signed:{ You:1, Theo:1 }, editedBy } },
  parts: [{ id:'C3', title, version, lines, signed:{ You:1, Theo:1 }, editedBy }],
  criteria: [{ id:'C1.1', part, version, text, env:'ci', example? }],
  decisions: [{ id:'D07', part, partVersion, chosen, rejected, by, at, fromQuestion?, replaces? }],
  questions: [{ id:'U12', on:{ id:'C3', version:1 }, text, options, recommended,
                addressee, raisedBy, blocks:['OR-4'] /* task or text ids */, cls?:'blocks'|'doesnt',
                note?, assumption?, decision? }],
  tasks: [{ id:'OR-4', part, title, proposedOwner, owner?, after:[], serves:['C3.1'],
            doneWhen:{ text, env }, usersAffected:false,
            contract:{ version, signed:{} }, startedVersion?, note? }],
  sources: [{ id:'roadmap', title, type, by, path, facts, recommendation?, unverified }],
  evidence: [{ id, kind:'pr'|'deploy'|'run'|'commit', ref, checks:[{ id, version }],
               env, at, result }],
  riskNotes: [{ risk, owner, note, at }],     // a "Doesn't block" mark
  history: [{ at, by, kind, target, version, diff, wordingOnly? }]   // append-only
}
// rules.js: pure functions of store
partState, criterionState /* latest result for its version + env, else Not measured */,
taskState → { state, because }, questionState, risks, actions, needsYou(p),
blockedBy(x), waitingOn(x), label(x), yourWork(p), sinceLastLooked(p), epicLine, exportOutline
```

**Scenarios:** Empty · Planning (18 Dec 16:00) · Delivery (19 Dec 10:42) · Offline (Delivery, sync paused).

**Scripted events:** *Agent drafts plan* (three Parts) · *Add 3 questions for You* · *rc.1 re-run passes* · *Leave and return* · *Edit a criterion* (wording or material) · *Edit direction* · *Edit OR-2's contract* · *Edit OR-5's contract* (users affected).

**CASE data** (`parallel/CASE.md`), exactly: people §2, Epic §3, sources §4, C1–C3, D07–D09, U12 §6, OR-1…OR-6 §7, #300–#313 and `7d3f0b2` §8, timeline §10. Use "Agreed: <unit> (You + Theo)".

**Seeded results (illustrative, labelled):** C1.1 CI Met · C1.2 staging Met · C2.1, C3.1 Not measured · passing Done-when runs for OR-1 (CI), OR-2, OR-3 (staging).

**Task states.** Planning: OR-1 Ready; OR-2, OR-3 Waiting; OR-4 Draft, blocked by U12; OR-5, OR-6 Draft (OR-6 includes the suggested "after OR-5"). Delivery: as §2.3 (OR-6 departs from CASE, see §9).

**Must work:** every §3 action with a receipt · View as · editing · sentence diff · Sources and History · scripted chat replies · disabled actions explain why on hover and focus.

**Accessibility (WCAG 2.2 AA):** Tab, arrows in lists, Enter opens, Esc closes with focus back on the row · visible focus rings · a live region announces counts and receipts · chips have text, not only colour · 44px targets (40px minimum) · no horizontal scroll at 390px.

**Acceptance checks** (the dev assertion stays silent throughout):
1. **Counts.** Every scenario matches the §4 table under View as.
2. **First agreement.** Empty lands on Plan with no IDs. After *Agent drafts plan*, each signer has one Agree; after both, none. In Planning, a material edit to C3.1 still gives Theo a ready Still OK: U12 names OR-4, not C3.
3. **Decide U12.** 2 clicks as You. Badges: You 1, Theo 1 (Still OK on C3, ready though U12 is unsettled), Lena unchanged. OR-4 reads "Waiting on Theo · Still OK on C3"; nothing says "Agreed" yet.
4. **Still OK.** It settles U12. Theo then sees **Agree & take OR-4**; every tab reads "Agreed: Each action once (You + Theo)". Once taken, OR-4 is In progress.
5. **Disagree.** After check 3, Theo suggests an example on C3 (a retry counts once): You 2 (decide U13), Theo 0, OR-4 "Waiting on You · decide U13". Deciding makes C3 v3, keeping the U12 choice. Theo's Still OK on v3 settles both; every tab reads "Agreed: Each action once (You + Theo)"; Theo has one Agree & take OR-4.
6. **Defer.** You mark U12 Doesn't block with an assumption. Theo gets Agree & take OR-4 showing it; U12 stays Unknown.
7. **Planning labels.** OR-4 reads "Waiting on You · decide U12"; You get no Assign. After You decide: "Waiting on Theo · Still OK on C3". After Theo signs and takes it, OR-4 is Waiting and reads "OR-1 · Theo · Ready".
8. **Take and prerequisites.** Planning: after Theo agrees OR-5, Ines gets Take OR-5 though OR-2 isn't Done. *Edit OR-2's contract* then pauses it: OR-5 reads "Waiting on Theo, Kai · Still OK on OR-2" until both sign.
9. **Changed contract.** *Edit OR-5's contract* gives Theo, You and Ines one Still OK each; OR-5 stays In progress.
10. **Wording only** on C1.1 adds 0 and keeps Met; Theo sees the word diff, and Reopen gives him a Still OK.
11. **Material edit** to C1.1 asks only Theo; C1.1 → Not measured, the old pass stays in History; OR-1 and OR-2 unchanged.
12. **Direction.** *Edit direction* as You gives Theo one Still OK; nothing else changes state.
13. **Epic line.** Desktop: three lines at 0 clicks, risk evidence 1 click from Progress. Phone: worst line at 0 taps, all three at 1, evidence at 2.
14. **Reading.** Opening items, tabs and View as change no count or baseline; *Leave and return* moves it.
15. **No cap.** *Add 3 questions for You* gives 5, all listed.
16. **Offline.** "as of 19 Dec 10:42"; acting drops the badge at once: "Saved here · syncs when online".
17. **Keyboard and phone.** Check 3 by keyboard alone, and at 390px.
18. **Export.** "Preview export" reads "Generated 19 Dec 10:42 · Plan agreed 18 Dec"; nothing downloads.

## 11. Open questions for testing with people

1. **Shared understanding.** Ask Product and Engineering separately what the badge shows in an unseen case. Do answers match (Astra)?
2. **Dissent.** Do signers use Suggest a change, or sign and complain in chat?
3. **Your work.** At zero, does Theo find OR-1 unprompted?
4. **Canvas.** Does anyone miss a canvas or map while shaping?
5. **Phone deciding.** Is choose-then-Decide clear or slow?
6. **Long plans.** Does the Plan stay readable at 6 Parts × 6 tasks?
7. **Wording only.** Is it misused? Do signers notice Reopen?

## R4 change log

| Blocker | R4 change |
|---|---|
| Astra B1 · three requests | One Agree per signer per plan revision (check 2) |
| Astra B2 · OR-4 names nobody | `blockedBy` leads to a counted action; Assign only without a proposed owner (check 7) |
| Astra B3 · no dissent | Suggest a change; Reopen makes a wording edit material (checks 5, 10) |
| Astra B4 · one approver | Before Take → Draft; after → Engineering (+ Product) + owner (check 9) |
| Astra B5 · stale evidence | Results bind to version and environment; own Done check; OR-6 Waiting (check 11) |
| Astra B6 · phone check | Worst line 0 taps, all three 1, evidence 2 (check 13) |
| Astra B7 · deferral | Doesn't block needs a working assumption (check 6) |
| Neon B1 · `ready?`, Assign | `ready?` per kind; "Waiting on X" only for counted actions |
| Neon B2 · U12 two-step | Decision stores `partVersion`; settles after re-signing (check 3) |
| Neon B3 · direction | Versioned and signed; **adapted** to a counted Still OK (§9) |

Also adopted: zero-state wording, per-viewer baseline, preview-only export (Astra); `7d3f0b2` capture, phone chip order, word diff, OR-5 `usersAffected: false`, instant offline badge (Neon).

## R5 change log

| Blocker | R5 change |
|---|---|
| Astra NB1 · dissent strands U12 | Later versions keep decided choices; a question settles at its Part's next Agreed version (§4, check 5 to v3) |
| Astra NB2 · `after` contradiction | `ready?` reads `after` only for a pending Still OK; Done gates only the start (check 8) |
| Neon NB1 · false block, deadlock | Only an undecided question naming that text pauses Agree or Still OK (checks 2, 3, 5) |

One rule for both NB1s: **a decision counts once its Part is Agreed with the choice in it.** Walked checks 2, 4, 5, 7: every step leaves a named person a ready action; only undecided questions pause signatures, and Decide is always ready.
