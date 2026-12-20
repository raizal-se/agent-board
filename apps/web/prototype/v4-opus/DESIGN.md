# v4 · Opus: one map, and the fog on it

**Core idea.** The plan is a single generated map from **Today** along a **path** of parts to **Then**. Whatever isn't clear yet shows as **fog** on that path: fog that blocks sits *on* the line, fog that doesn't sits *beside* it. People reach agreement by **applying the plan to concrete cases**, not by signing it, and **Agreed** simply means no blocking fog is left and every case holds.

```
 What kind · For whom · Why now (3 of 15 seen ■■■□□□□□□□□□□□□)
 Today ●━━━━━ C1 ●━━━━━ C2 ●╍╍?╍╍ C3 ●━━━━━▶ Then (15 of 15)
 facts         forks ⑂     Done when ☐   forks ⑂        goal
 we assume…    Done when ☑              Done when ☐
 ░ U13 blocks ░            ░ U10 beside the path ░
 Not this time: ~~Org-wide inbox~~ · Later: U10
 Sources: You ▸ Rehearsal ✓ · Theo ▸ Board ✓ · Theo's agent ▸ Roadmap …
```

URL: `http://127.0.0.1:4763/v4-opus/`. The timeline replays the record (Idea → Agreed v1). Demos: **A newcomer joins** and **A change arrives**. "Viewing as" switches the person.

## The four steps are lenses, not pages

One screen. The step rail changes which zones of the map are emphasised and what the right panel offers; the map, the record and your selection stay put. Each step tile shows a state line from the record ("3 parts · 4 decisions · 3 out").

| Step | What people see | What they do | What they come to understand | Principles |
|---|---|---|---|---|
| **1 Gather** | Sources and Today light up. The agent's search runs first: roadmap, PRODUCT.md, the org Notifications decision (referenced, not copied), and what it skipped. A lane per person. **Scratch**, a marked thinking area. | Drop a link, screen or chat excerpt. React to extracted statements in one click (**True** checks the source; **Not sure** becomes fog). Turn a note into a fact, a Then, a question or "Not this time". | What exists, who knows what, which statements are only claims. | 6.1, 6.2, 7.2, 7.4, 7.5, 7.6, 2.1, 2.2; proposed principle 2 (react instead of write) |
| **2 Understand** | A generated **Story**: what kind, Today, for whom, why now (3 of 15 dots), where we want to be (15 of 15), how we get there, not this time, known vs assumed, still unclear, what changed. Hover a sentence: its place on the map lights up. | **Check you've got it**: answer a case blind (others' answers show after yours), or explain it back in one sentence and see what it covers. | What this is and why, in about a minute. Gaps show as a mismatch, not a missing signature. | 1.6, 1.7, 5.1, 5.4, 7.3; proposed principles 1 and 3 |
| **3 Shape** | The path: parts, scope chips, **forks** (decisions; the rejected branch drawn faint), "Done when" criteria each holding a case. | Ask the agent to draft the path. Move scope in or out. Mark a decision hard to undo: it then needs rejected options and a reason. | The route, what is out and why, how we'll know it worked. Tasks stay in Linear. | 1.1, 1.5, 2.7, 3.1, 6.3, 6.5, 7.7 |
| **4 Agree** | Fog is the centre, blocking first, each with its origin (mismatched answers, no source, contradiction, newcomer's case) and who settles it. An area table: which cases Product, Engineering and Quality applied. | Three exits: **Decide** (becomes a fork), **Assume** (named owner, when to check) or **Defer** (revisit when). Flip blocks / doesn't block. Apply your area's cases. The Epic owner marks snapshot **vN**. | Readiness is visible: fog plus applied cases. A change re-opens only what it touched. | 2.3, 2.5, 2.6, 3.4, 3.5, 4.6, 5.2, 5.3, 8.4, 8.6, 8.7, 8.8 |

**Newcomer demo**: Ari reads the Story, answers C3.1 blind, hits a case the plan doesn't cover (non-blocking fog U14, so v1 stays agreed), explains it back; You settles U14 as an owned assumption.

**Change demo**: a new fact contradicts A1. Fog appears on C3 only ("v1 agreed · re-check C3"). Theo decides (D11; A1 retired with a reason). Only Product re-applies C3.1; nobody re-reads C1 or C2. v2 is marked, the Story gains "What changed", v1 stays in the timeline.

## How the visual stays true to one record

- **One append-only event log** (`record.js`); state is `replay(events)`. Scenes and demos are slices of it.
- **Every view is a pure function** `(state, ui) → HTML` (`views.js`). The map stores **no layout**: column comes from kind and part, fog position from whether it blocks. There is nothing to drag out of step.
- **One identity**: one id on the map, in the Story, panels and item sheet; hover or select lights it everywhere. The sheet shows source, owner, history.
- **Closed vocabulary**: Known (solid), Assumed (dashed), Proposed (dotted), Decided (double), Unclear (hatched). Border style carries meaning, not colour alone.
- **Derived claims only**: "Agreed" is computed (no blocking fog, every case clear per area); the owner's mark snapshots it. A try counts only after the criterion last changed.
- **Scratch** is the only freeform area, visibly not the plan until a note is turned into an item.
- `check.mjs` (dev only) renders every scene × lens × viewer, demo step and selection (213), asserting no dangling ids and fog cards = unclear items, then clicks the real `app.js` through all steps and demos in jsdom.

## Deliberately left out

- **A free canvas**: its layout would be a second truth; Scratch covers freeform thinking.
- **Signatures and per-item approvals**: the parallel prototype's pile of gates.
- **A page per step**: four representations to maintain.
- **Tasks, kanban, progress**: Linear (7.7). The map ends at Then.
- Chat, notifications, roles beyond "who settles this", phone.
- A real agent: search, extraction and explain-back are scripted.

## Self-check against the proposed principles

1. *Applying, not signing* → blind cases, explain-back; a mismatch raises fog (U12). No signatures anywhere.
2. *Cheaper than the misunderstanding* → react instead of write; depth follows cost of being wrong; one case per area; changes re-open only what they touch. **Risk:** cases may feel like homework (Q2).
3. *One place to learn* → Story plus map on one screen; the newcomer demo.

## What's still unclear

1. **Who decides whether fog blocks, and can it be gamed?** The question's owner (or Epic owner) can flip it, so a tired team could push everything "beside the path" to reach Agreed. Should moving fog off the path need a second person, or a reason the agent checks?
2. **Are blind cases worth their cost?** Answering is cheap, but it can feel patronising, and writing good cases is real work. Should the agent write cases from criteria, and may a confident person skip?
3. **Is one try per area enough of the team?** It keeps things light, but one engineer's answer says nothing about whether another understood. Should everyone who will hold a Task Contract apply at least one case?
4. Does the map stay readable beyond ~5 parts or 15 fog items? Probably needs per-part collapsing.
5. Explain-back needs a real agent mapping a sentence onto the record.
6. Is the owner's "mark vN" one act too many, or the explicit snapshot 8.8 asks for?
