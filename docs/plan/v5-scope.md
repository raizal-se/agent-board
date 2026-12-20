# v5 scope

20 Dec 2026. v5 is built on the [parallel prototype](../../apps/web/prototype/parallel/). It is not built on v3 or v4. Every decision below was settled with the owner in a grilling session (Q1–Q29). Inputs: [planning-principles.md](planning-principles.md) and [navigation-map.md](navigation-map.md) (cross-check: [navigation-map-neon.md](navigation-map-neon.md)).

## Why v5
- **The concept was right; parallel just asks people to check too much.** The navigation map counts 100 places, ~104 status words and 54 checks or approvals.
- **The cost is in agreeing, not understanding:**

  | Journey | Clicks | Checks |
  |---|---|---|
  | A change → re-review the Brief | 19 | 8 |
  | Split into tasks → accept a task | 13 | 4 |
  | Brief → agreed plan | 11 | 4 |
  | Newcomer reads the Story | 0–4 | 0 |

- **v3 and v4 were rejected.** v3 dropped Gather and Understand and looked like Linear. v4 showed the principles' theory on screen instead of the project.

## The flow

```mermaid
flowchart LR
  G[Gather<br/>Workshop: pptx, docs, md,<br/>screenshots, design artifacts] -- Generate Brief --> B[Shape: Brief<br/>whole plan · PRD + tech spec]
  G -. new material .-> U[Update Brief<br/>changes proposed per section]
  U --> B
  B -- Present --> P[Presentation<br/>Brief as slides · raise questions]
  P -- questions on sections --> B
  B --> A[Agree: Plan<br/>Plan Contract: 7 dimensions<br/>Product + Engineering agree]
  B -. manual Update Story .-> S[Story<br/>simplified Brief · latest only]
  A -. later iteration .-> L[Phases → Tasks<br/>Task contract]
```

## Navigation (Q16)
- **Sidebar:** **Story · Workshop · Brief · Plan**, in step order. Presentation opens from the Brief ("Present").
- **Header:** For you, Agents, Search.
- **Landing page:** the app opens on the Story.
- **Removed:** Evolution, Task map, Feature map, Version Story, and the Presentation studio.

| Parallel workspace | In v5 |
|---|---|
| Story | Kept: simplified, one version, updated by hand |
| Workshop | Kept. Its Brief tab is removed (Q25) |
| Brief | Kept: the whole plan |
| Presentation | Kept as the Brief's slide mode (Q7) |
| Plan map | Kept, without tasks (Q11) |
| For you, Agents, Search | Kept |
| Version Story, Evolution, Task map, Feature map | Removed |

## Step by step

### Gather: Workshop
- Workshop stays as it is. It collects pptx, docs, md, screenshots and design artifacts.
- **Generate Brief** creates the first draft. There is no Brief tab or impact flow inside Workshop (Q25).
- Each source shows one of two labels: **Checked** or **Not checked** (Q26).

### Understand: Story
- **The Story contract** (Q5, revised 20 Dec after the first build) is one short narrative, not a set of sections. There are no section headings and no section navigation. It reads top to bottom in under a minute, in this order:
  1. **Headline:** the change in one plain sentence ("Everyone who opens the Epic sees all the work waiting for them").
  2. **The scene today:** one named person in one concrete moment, with the real screenshot from Workshop.
  3. **The same scene after:** the same person and the same screen, changed.
  4. **Why now:** the consequence or evidence, in 1–2 sentences.
  5. **What we're not doing:** 1–2 lines from Scope out.
  6. **When, and what's still open:** a date, plus "N questions still open" linking to them.
  - **Rules:** no sentence repeats another; no planning-tool vocabulary (no Workshop, Brief, Plan, roles or statuses in the narrative); about 200 words at most; every picture is Workshop evidence or a before/after of the same screen; it is about the project, never about Agent Board's own process.
- **Updates.** The Story has a single version, the latest. Only Product (You or Ines) can press **Update Story** (Q6). Only a meaning change to the Brief makes the Story Out of date. The Story shows "Based on Brief v3 · the Brief has changed since".
- **Unconfirmed Brief sections** show in the Story as "still being shaped" (Q15).

### Shape: Brief + Presentation
- **The Brief contract** (Q1) is a fixed list of 11 sections, each owned by one role (Q2). Everyone can comment; only the owning role confirms.

  | # | Section | Owner |
  |---|---|---|
  | 1 | Summary | Product |
  | 2 | Problem and why now | Product |
  | 3 | Outcome and who it's for | Product |
  | 4 | User experience and flows | Product |
  | 5 | **Technical approach** (new) | Engineering |
  | 6 | Scope and exclusions | Product |
  | 7 | Success criteria (expectations) | QA |
  | 8 | **Timeline / when** (new) | Engineering |
  | 9 | Assumptions | Product (the person who owns each assumption is named) |
  | 10 | Open questions | Generated from the unclear items |
  | 11 | Sources | Generated from Workshop |

- **Only changed sections need review again** (Q3). A section goes back to its owner only when its meaning changed. A wording-only edit keeps the confirmation.
- **Update Brief** (Q12). New material in Workshop shows in the Brief as "New material · Update Brief", which proposes changes per section. Each section's owner accepts or rejects them. Nothing resets all the reviews.
- **No Publish step** (Q13). The Brief gets a new version automatically whenever a confirmed section changes. Snapshots go to History.
- **Presentation** (Q7) shows the Brief as generated slides, one or two per section, and they can't be edited by hand.
  - **Kept:** full-screen presenting, the presenter view and pptx export.
  - **Dropped:** branding, lock, the refresh drawer and outline tags.
  - While presenting, anyone can raise a question on a slide (Q14). The question attaches to that section, and each slide shows how many questions on it are still open.

### Agree: Plan
- **The Plan is the Plan Contract** (Q8, revised 20 Dec after the first build), the one defined in [v2-brief.md](../v2-brief.md#epic-brief-drawer-plan-contract--dual-approval) and planning principles §II. It is drawn from the Brief, not a second document, and shown as a map (owner's choice): the Epic in the middle, the seven contract dimensions around it, and unclear items and decisions hanging off the dimension they affect.

  | Contract dimension | Filled from the Brief |
  |---|---|
  | Intention | §2 Problem and why now |
  | Outcome + Success criteria | §3 Outcome, §7 Success criteria |
  | Context | §1 Summary, §4 UX and flows |
  | Scope in / Scope out | §6 Scope |
  | Approach | §5 Technical approach, plus answered decisions |
  | Uncertainty | §9 Assumptions, §10 open items (Blocks / Assumed) |
  | Commitment | §8 Timeline, plus who is responsible |

  - There are no Parts (C1–C3 are gone), no tasks, no "Propose tasks", task links or "Suggested link" chips.
  - **Each dimension cites its Brief sections** (Q20) and records the Brief version it was agreed against.
- **Product and Engineering agree the Plan** (Q9). QA's say comes from confirming Success criteria.
- **One list of unclear items** (Q4). Anything unclear, whether raised while reading, during a presentation or by an agent, is a single item attached to its Brief section. It is the same item in the Plan, never a copy.
- **What stops agreement** (Q10). An unclear item either **Blocks** (the default; it must be answered first) or is **Assumed** (written down, with an owner). The Plan can be agreed only once nothing blocks.
- **An answered item becomes the decision on its Part** (Q27), together with the options that were rejected. There is one object, not two.
- **Changes after agreement** (Q21). If a cited Brief section changes meaning, only the dimensions citing it become **Changed**. Only those dimensions need Product and Engineering to agree again. The old version goes to History.

## Shared rules
- **Status words, 13 in total** (Q18, Q26). No others are allowed.

  | Item | Words |
  |---|---|
  | Brief section | Draft · Confirmed · Changed |
  | Unclear item | Blocks · Assumed · Answered |
  | Plan | Draft · Agreed · Changed |
  | Story | Up to date · Out of date |
  | Source | Checked · Not checked |

- **For you** (Q19) lists only these four things:
  1. Brief sections your role owns that are Draft or Changed.
  2. Blocking items addressed to you.
  3. Plan agreement waiting on you.
  4. For Product only: the Story is out of date.
- **Agents** (Q22) draft and propose. That means drafting the Brief, proposing section changes, flagging unclear items, and generating the Story and the slides. They never confirm, agree or answer.
- **History** (Q23) is one drawer, reachable from the Brief, the Plan and the Story. It holds read-only snapshots, and opening one highlights the sections that changed against the current version.
- **Demo** (Q17, Q28) reuses parallel's "Planning pipeline" case: For you, U12, Theo, Ines, Kai and Lena. "View as" and the scenario picker stay, marked as prototype-only.

## Later iterations, not this one
- Brief → Plan → Phases → Tasks.
- The Task contract (kept as a concept).
- Progress after planning.

## Targets (Q24)

| Journey | Parallel | v5 target |
|---|---|---|
| Brief → agreed Plan | 11 clicks | ≤ 6 |
| A change → re-confirm | 19 clicks, 8 checks | ≤ 5 clicks; only the changed section's owner acts |
| Status words | ~104 | 13 |
| Newcomer understands the project | ≤ 4 clicks | stays ≤ 4 |

## How it gets built (Q29)

| Role | Model | Job |
|---|---|---|
| Plan the tasks | Astra 6.3, high reasoning | Break this scope into ordered build tasks: cuts first, then changes |
| Build | Gemini Neon | Copy `parallel/` to `apps/web/prototype/v5/` and work through Astra's tasks |
| Evaluate | Opus 5.5, high reasoning | Check against this scope and the targets, and review the screenshots |

- **Screenshots:** child threads keep the sandbox on, and the browser can't start inside it. So the parent thread captures the screens with Playwright and hands them to Opus to evaluate.
- **If a model hits its usage limit,** the stand-in priority is Neon first, then Astra, then Opus.
- Nothing outside this document gets built. No new concepts or vocabulary without the owner's approval.
