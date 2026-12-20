# v5 integration contract

Goal: make the v5 flow (Workshop → Story → Brief + Present → Plan) usable on the real P2P board tonight.
The prototype at `apps/web/prototype/v5/` is the behaviour and look reference; `docs/plan/v5-scope.md`,
`docs/plan/v5-tasks.md` (owner answers 1–16) and `docs/plan/v5-rubric.md` are the spec.
Old boards don't matter: no migrations, no back-compat.

The single source of names is `packages/model/src/v2/v5.ts`. Import from there. Don't change a
signature there without telling the parent; add new helpers next to them instead.

## 1. Who stores what

| Thing | Where | Written by |
|---|---|---|
| Workshop sources | epic attachments (any name except below), mirrored to `brief-attachments/` | people, agents |
| Agent Brief draft | `brief-attachments/workshop-brief-vN.md` | agent |
| The Brief (canonical, 11 sections, version) | Y map (lane A), mirrored read-only to `brief.md` | people only (adopt, accept, edit) |
| Section proposals | Y map, made from a later draft by `proposeFromDraft` | derived from agent draft |
| Story | `brief-attachments/story-vN.md` | agent |
| Confirm, Checked, Assumed, Agree per part, Story request | Y maps, signed like approvals | people only |
| Questions (Blocks) and decisions (Answered) | existing threads on task `epic`, new field `section` | people (agents may draft) |

The CLI rejects agent writes to the people-only maps the same way it rejects agent approvals.

## 2. File formats

**Brief draft / brief.md**

```md
# <Epic title>
## 1. Summary
<text>
## 2. Problem and why now
...
## 11. Sources
```

Headings are `## N. Title` with the titles in `BRIEF_SECTIONS`. In a later draft the agent may put
`<!-- change: wording -->` or `<!-- change: meaning -->` as the first line of a changed section
(default meaning). §10 is written by the app from open questions; the agent may leave it empty.
§11 lists the Checked source filenames it used. Only Checked sources are sent to the agent.

Flow: first draft → `adoptDraftAsBrief` (Brief v1, all owned sections Draft). Later drafts →
`proposeFromDraft`; each Accept bumps the version and sets the section text. A meaning change
clears that section's Confirm (status Changed) and reopens the parts citing it; wording keeps them.

**story-vN.md**

```md
Based on Brief v3
# <Headline: one sentence, the outcome>
<The scene today: a named person, present tense, a real moment. May embed one Workshop screenshot as ![alt](file.png) with an italic caption line below.>
<The same scene after the change.>
<Why now: 1–2 sentences.>
<What we're not doing: 1–2 lines from §6 Scope out.>
<When: from §8.>
```

No section headings beyond the headline. ≤220 words of prose, no planning-tool words
(Brief, Plan, section, dimension, status words), no repeated sentence, about the project.
The app appends "N questions still open" (link to §10) and marks beats "still being shaped"
when a cited section isn't Confirmed (today/after cite §2+§4, why-now §2, not-doing §6, when §8).

## 3. Roles

`PersonSide` gains `'qa'`. Product = product side, Engineering = engineering side, QA = qa side.
Section owners per `BRIEF_SECTIONS`. Only Product and Engineering agree the Plan.
Only Product requests Update Story. Lena-style QA confirms §7 only.

## 4. Statuses (the only 13 words the UI may show as status)

Section: Draft · Confirmed · Changed. Plan and part: Draft · Agreed · Changed. Item: Blocks · Assumed ·
Answered. Source: Checked · Not checked. Story: Up to date · Out of date. No other state labels
(no "Saved", "Generated", "Connected", "Pending", "Ready").

Part agreement: allowed when the part has zero Blocks items citing its sections (Uncertainty: any
Blocks) and every owned cited section is Confirmed. Part Agreed = both sides' agreements match the
current cited text. Changed = an agreement exists but no longer matches. Plan = Agreed if all 7,
Changed if any Changed, else Draft.

## 5. CLI events (`agent-board wait`)

- `WORKSHOP BRIEF` (exists): now lists only Checked sources, and says whether to write a first draft
  or a revision (`workshop-brief-vN.md`, with change markers).
- `UPDATE STORY` (new): from `requestStoryUpdate`, to the requester's agent. Files: `brief.md`,
  Workshop screenshots. Write `brief-attachments/story-vN.md`. Reply `--thread epic`.

## 6. Lanes (each in its own worktree branch off `build/v5-int`; touch only what you own)

| Lane | Owns |
|---|---|
| A model | `packages/model/src/v2/v5.ts`, `maps.ts`, `writes.ts`, readEpic, roles (`qa`), model tests |
| B CLI | `apps/cli/**` (mirror brief.md, story files, people-only map checks, events, qa join) |
| C agent | `packages/model/src/v2/agent-prompt.ts`, `start-prompt.ts`, `docs/agents.md` |
| D Brief | `apps/web/src/v2/epic/Brief*.tsx`, a new `apps/web/src/v2/v5/brief/` |
| E Plan | new `apps/web/src/v2/v5/plan/` (PlanMap on the existing canvas code; copy, don't edit TaskMapCanvas) |
| F Story/Workshop/For you/shell | `Story.tsx`, `Workshop.tsx`, `ForYou.tsx`, `EpicBoard.tsx`, `EpicApp.tsx`, `epic.css`, new `apps/web/src/v2/v5/shell/` |
| P Present | new `apps/web/src/v2/v5/present/` (slides from Brief, presenter view, raise question, real .pptx export) |
| G e2e | new `apps/web/e2e/v5-*.e2e.ts`, test fixtures |

Lane F owns routing: the sidebar is exactly Story · Workshop · Brief · Plan; Brief's Present opens
lane P's component; D, E, P export one top-level component each:
`<BriefPage doc state actor />`, `<PlanPage doc state actor />`, `<PresentView doc state actor onClose />`.
`actor` is the current person's name; get their role with `roleOf`.

Until lane A lands, v5.ts functions throw. UI lanes may build against a local fake `V5State`
in their own folder for development, but the shipped code must call the v5.ts functions.
