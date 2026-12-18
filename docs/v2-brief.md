# agent-board v2 · Build brief

You are building the **chat-first planning board** for agent-board. This brief describes how the new UX/UI works. The design canvas has 3 reference screens: **Epic board**, **Task board** and **Comment chat**. Follow this brief when the screens and this text disagree. Ask when something is missing.

**Base:** both boards (the epic map and each task board) are **Excalidraw canvases**. Our product UI sits on top of them (panels, bars, pins) and inside them (task cards, components).

**Canvas gestures:** both canvases move and zoom the same way. Drag empty space (or one finger on touch) to pan; Shift+drag on the task board draws a selection box. Wheel or two-finger swipe pans; ⌘/Ctrl + wheel or two-finger pinch zooms around the pointer, clamped to 40%–200% on the task board and 40%–400% on the task map (so a card's preview can be read up close). ⌘/Ctrl `=`, `−`, and `0` zoom in, zoom out, and fit the board, and both canvases show the same `− % +` zoom pill in the bottom-right corner.

**Revised on 2026-12-15:** the decisions in section 14 are applied throughout this brief. Where the reference screens still differ, section 14 lists what to change.

---

## 1. What it is

agent-board is a shared planning space for a product team and their AI agents. Think of it as a design canvas, but for planning.

- An **epic** is the brief for one feature (example: "Checkout").
- The epic is split into **tasks**. Each task has its own board.
- A task board holds **components**: a page (HTML), a diagram (mermaid) or a markdown file.
- Anyone can comment on a component, or start a thread about the whole task. A comment opens a **chat thread**. In the thread, people talk, and anyone can ask their agent to do the work.
- People **approve** each task by approving its **task summary**.
- The epic board shows the **big picture**: a dashboard plus a map of all tasks, with arrows for "must be done before".

**Main idea: people talk in chat, agents put the results on the board, and people decide.**

---

## 2. Principles

1. **Chat is the main input.** People don't build boards by hand. They ask, and agents write components.
2. **Agents write, people decide.** Agents can draft, change, suggest and ask. Only people approve, confirm links, mark decisions and answer questions.
3. **Async, but live.** There is no meeting or timer. Everything updates live for everyone who is online. People who were away get a catch-up list. (This replaces v1's 30–60 minute live session.)
4. **One owner per change.** A comment thread is claimed by one person. Only that person sends requests to their agent from that thread, and only that agent edits from it. Others reply in the thread, and the claimer passes requests on. Any claimer's agent may edit any component in the task, including components another agent wrote. Two agents never edit the same component at the same time.
5. **Decisions don't get lost in chat.** A thread can be marked as a **Decision** or a **Question**. Decisions go into the task summary. Open questions block approval.
6. **Show the next step, not the rule.** A blocked thing always says what to do next and who can do it.
7. **Visible, not hidden.** Disabled actions stay on screen, with the reason on hover and on focus.

---

## 3. Structure

```mermaid
flowchart TB
  E["Epic<br/>brief + dashboard + task map + epic chat"]
  T1["Task board<br/>components + summary + approvals"]
  T2["Task board"]
  T3["Task board"]
  C1["Component: page"]
  C2["Component: diagram"]
  C3["Component: markdown"]
  TH["Comment thread<br/>chat on one spot of a component,<br/>or on the whole task"]
  S["Task summary<br/>drafted by an agent, approved by people"]

  E --> T1
  E --> T2
  E --> T3
  T1 -. "must be done before" .-> T2
  T1 -. "must be done before" .-> T3
  T1 --> C1
  T1 --> C2
  T1 --> C3
  C1 --> TH
  TH -- "decisions" --> S
  C1 & C2 & C3 -- "content" --> S
  S -- "approved by 1 engineer<br/>(product optional)" --> T1
```

### Objects

| Object | Main fields | Notes |
|---|---|---|
| **Epic** | title, Plan Contract (intention/problem, outcome/goal, success criteria, context, scope in, scope out/limits, approach, uncertainty, commitment), customer voice, plan approvals, tasks, links, chat | One per feature. The brief (`epic.md`) holds the Plan Contract and a scoped delivery period. Product and engineering both approve the Plan Contract. Sales or product writes the customer voice (editing it does not reset plan approvals). |
| **Task** | number, title, goal, status, components, threads, summary, approvals, cover, line colour, deprecated (by, time, reason, replaced by) | Has its own board. A task can be a feature ("Receipt") or one discipline ("Card form UI", "Payments API"). Links set the order. No owner role. A deprecated task is hidden and read-only but kept (see **Deprecated tasks** under §8). |
| **Link** | from task, to task, state (suggested / confirmed), suggested by | "From" must be done before "to". |
| **Component** | type (page / diagram / markdown), file, title, author, last editor, position on the board | A file written by an agent or a person. The board holds its content. Every person's CLI keeps a copy, so any claimer's agent can edit it. |
| **Thread** | component and anchor (spot on the component), or none for a task-level thread, type (comment / question / decision), to (for a question: product / engineering / a person), state, claimed by, messages | Shown as a numbered pin. A task-level thread has no pin; the threads list labels it "Task". |
| **Message** | author (person or agent), to (thread / an agent / @person), text, attached change | |
| **Change** | components changed, before/after, by agent, thread | Can be undone. |
| **Summary** | short summary, goal, decided, open questions, done when, size, delivery, drafted by (`by`, `byAgent`), version | The thing people approve. The short summary is one sentence (at most 140 characters) for the task card on the map. Summaries saved before it existed have none and still load. `byAgent` records whether an agent drafted it or a person edited it (absent on older summaries). Every edit appends to agreement history. |
| **Attachment** | target (`epic` or task id), name, mime, size, encoding, content, added by, time | Reference file (up to 1 MB) attached to the epic brief or a task summary (markdown, text, JSON, YAML, CSV, HTML, Mermaid, images, PDF). Stored on the board and mirrored to `brief-attachments/` or `NN-task-slug/attachments/`. Does not reset approvals. |
| **Approval** | person, side, time, summary/plan hash | At the plan level (`epic`), both product and engineering must approve; any Plan Contract change resets both and shows a Still OK field diff from agreement history. At the task level, 1 engineer is required (product optional); reset when the summary or a component changes. Every approval appends to agreement history. |
| **Person** | name, colour, side (product / engineering / sales), online, has agent | Sales usually has no agent. |
| **Agent** | owner person, status (listening / working / offline), current job | Runs on the owner's laptop. |

---

## 4. The flow of work

```mermaid
flowchart TB
  A["Product writes the epic brief"] --> B["Ask an agent in epic chat:<br/>'Split the brief into tasks'"]
  B --> C["Agent suggests tasks + links"]
  C --> D{"A person clicks Use this"}
  D -- "no / change" --> B
  D -- "yes" --> E["Tasks appear on the task map<br/>links stay dashed until confirmed"]
  E --> F["Inside each task: agents draft components<br/>pages, diagrams, markdown"]
  F --> G["People comment on components"]
  G --> H["Someone picks up the thread<br/>their agent changes components"]
  H --> I{"Thread result"}
  I -- "Decision" --> J["Goes into the task summary"]
  I -- "Question" --> K["Blocks approval until answered"]
  K --> G
  J --> L["Agent drafts / updates the task summary"]
  L --> M{"1 engineering approves?<br/>no open questions?<br/>blockers approved?"}
  M -- "not yet" --> G
  M -- "yes" --> N["Task approved"]
  N --> O{"All tasks approved?"}
  O -- "no" --> F
  O -- "yes" --> P["Epic done"]
  N -. "a component changes later" .-> Q["Approvals reset<br/>task back to In review"]
  Q --> M
```

---

## Home page

Shown at the web app root (https://agent-board-9nb.pages.dev/) when there is no invite hash in the URL, no saved last invite, and no local CLI serving the page. It is also always reachable at `?home` (which does not clash with invite hashes).

- **Existing board routing stays the same:** an invite hash opens that board; a page served by `agent-board watch` opens its board; a saved last invite reopens that board.
- **Getting back and forth:** the `agent-board` brand in the epic top bar links to `?home`. When the home page is opened from a browser that already has a board (CLI-served or a saved last invite), the header shows a **Back to your board** button.
- **What it shows** (responsive: single column on phone, centered cards on desktop, same warm light theme as v2):
  1. **What it is:** plain one-paragraph intro in the tone of `docs/why.md`, plus a preview of an epic board.
  2. **Start your own board:** optional fields (your name, your side, epic name — which derives the local folder name) that fill a copyable agent prompt live. Empty fields tell the agent to ask the person. The prompt has the agent check Node 22+ and pnpm, clone or pull the repo, install and build the web app, run `setup`, start `watch <folder>` as a long-running process, tell the person to open `http://127.0.0.1:4747`, and run `agent-board prompt <folder>` to connect itself. Contains no secrets or invite links.
  3. **Share it and invite people:** short steps covering personal invites (one use, 7 days, auto-approved while a member or agent is online), browser-only teammates (e.g. sales), teammates with an agent, approving general board-link requests (3-digit code) and removing people from **Invite**, and peer-to-peer sync with local CLI copies.
  4. **Join someone's board with your agent:** a second copyable prompt that runs setup, asks the person for their invite link privately (never printing it back in shared places), runs `agent-board join '<invite link>' <folder>` as a long-running process, opens `http://127.0.0.1:4747`, and runs `agent-board prompt <folder>`.
  5. **Links:** GitHub repository, `docs/why.md`, and `docs/how-we-work.md`.
- **Copy buttons:** use the Clipboard API with a visible **Copied** state and fall back to selecting the prompt text when clipboard access is unavailable.

---

## 5. Screen 1 · Epic board

**Layout (desktop, about 1440 × 900):**

- **Top bar:** logo, `Epic` tag + epic name, clickable **Plan status** chip (`Plan: drafting` / `Plan: in review` / `Plan: agreed`, opens the brief drawer), **For you** (count), live status ("Live · 3 here"), avatars of people online (each with a small "listening" or "working" badge when their agent is connected; with open requests the badge adds a count such as "3 queued · 1 working", and clicking it opens that agent's queue: see **Agent queue popover** under §8 Claim and queue), **Connect your agent** (disabled for sales; shows a subtle dot when nobody's agent is connected), **Invite** (shows requests waiting to join, who is on the board with the option to remove someone, the board link, and personal invites).
- **Left · Dashboard panel** (about 340 px):
  - Brief summary (goal + limits) and **Open brief**.
  - **Plan readiness** (shown separately from task approvals): `Plan: drafting` / `Plan: in review` / `Plan: agreed`, with next-step copy ("Plan not agreed yet", "Waiting on engineering", etc.). Pre-M1 epics with no Plan Contract sections show empty sections and "Plan not agreed yet".
  - Progress: "1 of 5 tasks approved" with a segmented bar (one segment per task). Deprecated tasks are not counted here, in the stats, in the top bar or in the agent queue counts.
  - 4 stats: In review, Drafting, Waiting on another task, Open questions (red).
  - **Needs you:** max 3 items for the viewer (approve the plan for both product and engineering when in review, approve a task for engineering only, confirm a link, answer a question). Each has **Go**. Show the next step the viewer can take now: if a task can't be approved yet because of a question for them, show "Answer 1 question in Card form UI", not "Approve".
  - **Live activity:** newest first, short lines ("Arif's agent is changing Payments API").
- **Centre · Task map:** an Excalidraw canvas with task cards and arrows. The board lays the cards out from the links at first. After that, people may move or resize cards, and the arrows follow.
- **Right · Epic chat** (about 340 px): chat with the team or with your own agent. A **To** picker (My agent / @person / everyone) that keeps the choice the person picked after sending, falling back to Everyone if My agent is no longer allowed. Proposal cards warn when the plan is not agreed yet, without blocking **Use this**.

### Epic brief drawer (Plan Contract & dual approval)

The epic brief drawer shows the **Plan Contract** (mirrored in `epic.md`), a deterministic **Plan checklist** highlighting empty dimensions (or bare "Not applicable" without a reason), an **Edit plan** form for product and engineering, and the **Plan approval** section:

1. **Intention** (`## Intention`, or legacy `## Problem`)
2. **Outcome** (`## Outcome`, or legacy `## Goal`) and **Success criteria** (`## Success criteria`)
3. **Context** (`## Context`)
4. **Scope in** (`## Scope in`) and **Scope out** (`## Scope out`, or legacy `## Limits`)
5. **Approach** (`## Approach`)
6. **Uncertainty** (`## Uncertainty`, plus open question thread count)
7. **Commitment** (`## Commitment`: optional `Start:` / `End:` dates, free-text `Period:`, and free-text `Responsible:`)

- **Provenance tags:** list items in Plan Contract sections and task summaries (`Decided`, `Open`, `Done when`) may carry a leading tag (`[fact]`, `[req]`, `[decision]`, `[inference]`) and an optional trailing source (`(source: <attachment | thread #n | URL>)`). Untagged items written by an agent are stored as `[inference]` and shown with a distinct dashed amber chip. People can change an item's kind inline; clicking a source naming an attachment opens it in the attachment viewer. Only people can mark items as `fact` or `decision` — the CLI refuses agent files that add or promote items to `fact` or `decision` with a put-back.
- **Dual plan approval:** both **Product** and **Engineering** must approve the Plan Contract. Sales cannot approve. Approvals pin a hash of the Plan Contract fields only — editing Customer voice, Status, Environments, Storylines, or attachments does not reset plan approvals. Any Plan Contract edit resets both approvals and shows a field-level before/after **Still OK** diff from agreement history.

### Task card on the map

Each card shows, from top to bottom:

1. **Preview** (about 100 px tall at the default width; keeps its aspect ratio when resized): a small picture of the task's cover component.
   - Default cover: the first page. If there are no pages, the first diagram. If there are no diagrams, a faded markdown draft with "No page yet".
   - Anyone on the task can choose another one with **Set as cover**.
   - "+N" in the corner = how many more components.
   - If an agent is writing: a soft shine moves over the preview, plus a "writing…" tag.
   - **Sharp at every zoom (40%–400%):** text, lines and previews on the cards are drawn again at the map's zoom, never stretched from a smaller picture. A page preview is laid out at its task-board box size (420 × 360) and, once the zoom has been still for a moment (about 150 ms), its content is drawn again at the zoom (rounded up to the next half, 1× up to 100%), so pan and zoom stay smooth while the gesture moves. The map stage never keeps a fixed-resolution layer (no `will-change` on it).
2. **Status chip** (+ open question count if > 0). The counts on the cards must add up to the "Open questions" stat.
3. **Number + title.**
4. **Short description:** the summary's short summary, shown in full (it is at most 140 characters, so the card grows to fit it), so anyone can tell what the task is about from the map. With no short summary, the opening of the task's goal: its text up to the first blank line or list item, cut at a word to at most 140 characters with "…"; the whole goal shows on hover. With neither, nothing (no empty gap).
5. **Component counts** with icons (page, diagram, markdown), plus a small paperclip count when the task summary has attachments.
6. **People:** the engineering approval slot (approved = filled, waiting = dashed) with "Needs 1 approval", plus the product person's avatar when product approved too (optional), or the agent working, or "Nobody working on this yet".

Click a card to open its task board.

**Resizing cards:** any member may resize a live card by dragging the handle in its bottom-right corner (shown on hover, focus, or on touch when the card is selected) or by using the arrow keys while the handle is focused. Width runs from 160 to 480 px (default 200 px); height follows the content and the preview scales to keep its aspect ratio. While dragging, the card draws above its neighbours; on release, any cards it now overlaps move aside (pushing further cards along so nothing overlaps) in one update, with a short "Resized · Undo" toast that puts back both the width and the moved places. Shrinking a card moves nothing. Double-clicking the handle or choosing **Reset size** in the card's **More** menu returns the card to the default width. Sizes are saved on the board for everyone and kept by **Arrange**. Deprecated cards cannot be resized.

Each card has a small **More** menu (three-dot icon) in its corner with **Reset size** (shown only when the card has a saved size) and **Deprecate task…** (disabled with the reason for people who may not, e.g. sales).

**Deprecated cards** are hidden by default. When at least one task is deprecated, the map head shows a **Show deprecated (n)** toggle. With it on, deprecated cards show greyed, with a "Deprecated" chip, the reason, "Replaced by 4 · Receipt" links and **Restore**.

### Arrows

- Solid line = confirmed "must be done before".
- No critical path or longest-path line. Confirmed arrows differ only in colour (below).
- Dashed line = **suggested by an agent**, not confirmed. Next to it: a small box "Suggested link by Arif's agent · Confirm / No".
- **Line colour = the colour of the task the arrow starts from** (its first parent, the task that must be done first). Every arrow leaving a task, with its arrowhead and its suggestion box or `?` dot, has that task's colour, so the lines from one task read as one family.
  - Each task gets its colour at random from a palette of 12 distinct, readable colours (no red, which means "open question"), the first time the map needs it. It is picked to avoid colours already in use where possible.
  - The colour is saved on the task for everyone, in one update by the first person with write access who opens the map, so it never changes on reload. A task's saved colour is never rewritten.
  - Until it is saved (or for a viewer who can't write yet), the map uses a colour derived from the task's id, so nothing flickers.
- Links to or from a deprecated task are hidden with the card. With **Show deprecated** on, they show as a light, finely dashed grey line with no suggestion box (not the task's colour).
- Always show a legend at the bottom of the map. It explains solid and dashed lines and says each line has the colour of the task it starts from; it does not list colours.

**Arrange:** a button in the map's control pill (next to zoom) lays out every task left to right by its confirmed and suggested links, routes multi-column arrows through row gaps, places suggested-link boxes in empty space (or as a compact `?` dot on crowded edges), keeps each card's saved size, saves the new places for everyone in one update, and fits the map. A short "Arranged · Undo" toast lets the person who clicked it put the previous places back. Any known member may arrange the map.

### Task status (derived, never picked by hand)

```mermaid
stateDiagram-v2
  [*] --> Drafting: task created
  Drafting --> WaitingOnTasks: has unapproved blockers
  WaitingOnTasks --> Drafting: blockers approved
  Drafting --> InReview: summary exists
  InReview --> Drafting: summary removed or big rework
  InReview --> Approved: 1 engineering approved + 0 open questions + blockers approved
  Approved --> InReview: component or summary changed (approvals reset)
  Approved --> [*]
```

Notes:
- "Waiting on N tasks" does **not** stop drafting. It only stops approval. Say so on the card: "Approve after 2 and 3".
- "In review · 0 of 1" counts only the required approval: one engineering person. A product approval is optional and is not counted.

---

## 6. Screen 2 · Task board

**Layout:**

- **Top bar:** breadcrumb `Checkout / 2 · Card form UI`, status chip, live status ("Live · Dewi, Sari here"), connected agent badges ("Arif · listening" / "Arif · working", with the same "3 queued · 1 working" count and **Agent queue popover** as on the epic board), **For you**, **Connect your agent** (disabled for sales), **Invite** (shows requests waiting to join, who is on the board with the option to remove someone, the board link, and personal invites).
- **Deprecate task…** in the top bar of a live task (same permission as the card menu). It opens the same dialog.
- **Deprecated banner** under the top bar of a deprecated task: "This task is deprecated. It is read-only: comments in its threads stay readable.", the reason, links to the replacement tasks, and **Restore**. Composers, pick up, layout and summary edits are disabled with the reason; existing threads stay readable.
- **Order strip** under the top bar: `Before this: [✓ 1 · Checkout flow] → This task → [4 · Receipt waits for this]`. Each chip links to that task. Right side: "5 components · 4 threads" and **+ Add component**.
- **Canvas:** components placed freely, like artboards. Each component has a small label above it: type icon, title, author ("Dewi's agent, edited by Arif's agent"). Any person can move or resize a component (dragging its bottom-right handle); the layout is shared with everyone on the board and never resets approvals. By default markdown and diagram components grow to fit their full content; resizing a component keeps the chosen height (markdown scrolls inside with a subtle bottom fade), and double-clicking the resize handle or clicking **Fit** returns it to auto height.
- **Pins** on components = comment threads. Numbered. The pin colour + icon shows the thread state (see legend below).
- **Legend** (bottom left): Open question · Agent working · Decided · Resolved.
- **Left panel** (about 340 px): the task summary and the approve area.
- **Right panel** (about 340 px): **Threads · N**, the list of all threads. Each row says where the thread is: the component name, or **Task** for a thread about the whole task. At the bottom, a composer, "Start a thread about this task…", with the same To choices as a thread (The thread / My agent / A person). The To picker stays on the choice the person picked after sending, and falls back to The thread if My agent is no longer allowed. Sending creates a task-level thread with no component and opens it in the right panel. My agent also picks the new thread up.

### Summary tab

Drafted by an agent from the components and the decided threads, or edited by a person in the web form. Shows "Draft by Dewi's agent · from 5 components and 2 decisions" when written by an agent, "Edited by Dewi · …" when edited by a person, or "Summary by Dewi · …" on older summaries without authorship tracking.

Sections:
1. **Short summary**: one sentence, at most 140 characters, shown on the task's card on the map. Shown only when there is one.
2. **Goal**: one line.
3. **Decided**: each decision with who decided and a link to its thread.
4. **Open · blocks approval** (red box): each open question with who must answer.
5. **Done when**: acceptance criteria.
6. **Size**: estimate + who gave it.
7. **Edit summary** (people can edit by hand). The **Short summary** field comes first: one line, with a live `n/140` counter, and it stops at 140 characters.
8. **Attachments** (also in the epic brief drawer): list of attached reference files (icon, name, size, who added) with **Attach file** (file picker or drag-and-drop onto the panel, up to 1 MB) and remove with confirmation. Clicking a file opens it in a viewer (markdown rendered, other text in monospace, images inline, PDF embedded) with **Download**, **Prev** / **Next** (`←` / `→` keys, disabled at ends, showing position such as `2 / 5`), and `Escape` to close. Attaching or removing a file does **not** reset task approvals. Deprecated tasks keep existing attachments viewable and read-only.

The short summary is part of the summary, so changing it resets approvals like any other edit. Extra spaces are collapsed when it is saved; text over 140 characters (from an agent's file) is cut at a word and ends in "…".

**Agents and the short summary:** an agent writes the summary in `NN-task-slug/summary.md`, and the file starts with a `## Short summary` section (one sentence). The agent instructions require it on every summary the agent writes or changes. If the heading is missing, the board keeps the short summary it already had, and the CLI prints a note in its log. If a task's summary has no short summary when the agent runs `agent-board reply`, the reply still posts (nothing is blocked) and the CLI prints a note asking the agent to add one.

**Approve area** (bottom of the panel):
- Heading "Approve · 1 engineer". The engineering slot comes first and is marked "required"; the product slot is marked "optional". Any person on that side may fill the slot.
- Given approval: filled chip with a check icon, "Dewi · 10:31".
- Not possible yet: disabled button with the next step: "Arif · Next: answer 1 question".
- Note: "If the summary changes, approvals reset."
- After a reset, each approver sees what changed (before / after for changed components, and a field-level before / after diff for changed summary fields from agreement history; older boards without history show "The summary changed.") and a one-click **Still OK**.

### Component types

| Type | Shown as | Opens as |
|---|---|---|
| Page | Live HTML render, scaled | Full size, can comment on any spot |
| Diagram | Rendered mermaid, auto-sized to fit | Full size |
| Markdown | Rendered text, grows to fit full content (scrolls if resized) | Full size, can comment on a line |

The opened component view includes **Prev** and **Next** buttons (and `←` / `→` keys when focus is not in a text field) with a position indicator (e.g. `2 / 5`), disabled at the ends (no wrap), stepping through the task board's components in reading order (top-to-bottom by overlapping row, then left-to-right).

---

## 7. Screen 3 · Comment opens a chat

When someone clicks a spot on a component, a pin is created and a thread panel opens next to the component. A thread started from the right panel's composer is about the whole task: it has no pin, its header says "Task" instead of a component name, and it works like any other thread (claim, Question / Decision, resolve, the claimer's agent).

**Thread panel:**

- **Header:** pin number, anchor name ("Email field"), component name, **Close**.
- **Type picker:** "This thread is a: Comment / Question / Decision". Any person can change it.
- **Messages**, oldest at the top:
  - Person messages: avatar, name, side, time.
  - Agent messages: bot icon, "Arif's agent", time.
  - System lines: "Arif picked this up · only their agent edits from this thread".
  - **Agent working placeholder** (bottom of the thread, and in epic chat after a "to my agent" request): a live bot message row shown until the agent replies (or the thread is released/resolved). With several requests pending, it shows one row per thread, not one per message. When the agent is listening, it reads "Sent to Arif's agent" with a calm pulsing dot; when working, animated dots with "Arif's agent is working…" (and a live file count such as "· changed 2 files" as edits land); after 10 minutes without a file change, a soft "still working…" with elapsed time; and if no agent is connected, a muted note explaining it will pick the request up when it runs `wait`, with a link to **Connect your agent**.
  - **Queue state** under each open "to my agent" message: **Working** when the agent has taken the request (or **Working · &lt;note&gt; · 3m ago** when the agent sends a status note with `working`), **Queued · 2nd in line** when it sits behind earlier open requests for the same agent across the epic (or **Queued** when first in line and not yet taken), and nothing once the agent replies. Every browser on the board sees the same state, not only the agent owner's own tab.
  - **Change card** inside an agent message: list of changed components + **Show change** + **Undo**.
  - **Decision box** (green): the decided text, who, when, "Added to the task summary".
- **Composer:** **To** picker (The thread / my agent / @person) + text field + **Send**. After sending, the composer keeps the To choice the person picked; it falls back to The thread if "My agent" is no longer allowed (for example, when a claim is released or taken by someone else). "My agent" is only enabled for the person who claimed the thread. For others it stays visible, with the reason as a tooltip: "Arif has this thread. Reply here, and Arif asks their agent."

On the component, the changed part is outlined and gets a small chip: "+ added by Arif's agent".

### Thread states

```mermaid
stateDiagram-v2
  [*] --> Unclaimed: someone comments
  Unclaimed --> Claimed: first person clicks "Pick up with my agent"
  Unclaimed --> Unclaimed: replies only
  Claimed --> Waiting: another agent is editing the same component
  Waiting --> AgentWorking: the other edit is done
  Claimed --> AgentWorking: claimer asks their agent
  AgentWorking --> ChangeReady: agent finished
  ChangeReady --> Claimed: Undo or more requests
  ChangeReady --> Decision: a person marks it Decision
  Claimed --> Question: a person marks it Question
  Question --> Decision: a person answers and marks it
  Decision --> Resolved: closed
  ChangeReady --> Resolved: closed, nothing to decide
  Resolved --> [*]
```

| State | Pin | What people see |
|---|---|---|
| Unclaimed | grey, question icon | "Nobody has it yet" · **Pick up with my agent** · **Just reply** |
| Claimed | claimer colour | "Arif has this". Others can still reply. |
| Waiting | dark, dots icon | "Nia's agent is changing this page now. Arif's request starts when theirs is done." |
| Agent working | dark, dots icon | shine on the component, "writing…" |
| Change ready | dark | change card with **Show change** / **Undo** |
| Question | red, question icon | counts as an open question, blocks approval |
| Decision | green, check icon | goes into the summary |
| Resolved | light grey, minus icon | collapsed in the Threads list |

### How a comment becomes work

```mermaid
sequenceDiagram
  actor Sari as Sari (sales, no agent)
  actor Arif as Arif (engineering)
  participant AA as Arif's agent
  participant Board as Task board
  actor Dewi as Dewi (product)

  Sari->>Board: Comment on Pay screen: "Can guests get the receipt by email?"
  Board-->>Arif: Thread is unclaimed (For you)
  Arif->>Board: Pick up with my agent
  Board-->>Sari: "Arif picked this up"
  Arif->>AA: "Add an email field for guests"
  AA->>Board: Change Pay screen + Validation rules
  Board-->>Arif: Change card (Show change / Undo)
  Dewi->>Board: Reply: "Required only for guests, please"
  Board-->>Arif: New reply in thread 1
  Arif->>AA: "Make it required only for guests"
  AA->>Board: Update Pay screen
  Dewi->>Board: Mark thread as Decision
  Board->>Board: Agent updates the task summary
  Board-->>Dewi: Approvals reset (summary changed)
```

---

## 8. Rules

### Who can do what

| Action | Product | Engineering | Sales | Agent |
|---|---|---|---|---|
| Comment / reply | ✓ | ✓ | ✓ | ✓ |
| Pick up a thread | ✓ (needs an agent) | ✓ (needs an agent) | ✗ (no agent) | ✗ |
| Ask an agent to change a component | own agent, in a thread they claimed | own agent, in a thread they claimed | ✗ | — |
| Change thread type (Question / Decision) | ✓ | ✓ | ✗ | ✗ |
| Answer a question | ✓ | ✓ | can **suggest** only | can **suggest** only |
| Write the customer voice | ✓ | ✗ | ✓ | ✗ |
| Approve a task | the product slot | the engineering slot | ✗ | ✗ |
| Confirm / reject a link | ✓ | ✓ | ✗ | can **suggest** only |
| Use a proposal ("Use this") | ✓ | ✓ | ✗ | ✗ |
| Edit summary by hand | ✓ | ✓ | ✗ | drafts it |
| Attach / remove file on epic brief | ✓ | ✓ | ✓ | ✓ (via `brief-attachments/`) |
| Attach / remove file on task summary | ✓ | ✓ | ✗ | ✓ (via `NN-task-slug/attachments/`) |
| Remove a person from the board | ✓ | ✓ | ✓ | ✗ |
| Deprecate / restore a task | ✓ | ✓ | ✗ | ✗ |

Disabled actions stay visible, with the reason as a tooltip (hover and keyboard focus). Example: "Only product or engineering can approve. You joined as sales."

### Claim and queue

- The first **Pick up** wins. Others see "Arif has this". There is no server, so two people may pick up at the same moment on different laptops. Every copy then applies the same rule: the earlier time wins, and on a tie the lower device id wins. The person who lost sees "Nia picked this up first" and their claim is undone.
- Only the claiming person's agent edits from that thread.
- If a component is being edited by another agent, the new request waits. Show "Waiting its turn" with who is editing.
- The claimer can **Release** a thread. It goes back to Unclaimed. When a person is removed from the board, any threads they claimed are released automatically with a system line so their work is not stuck.
- **Per-agent work queue:** every open "to my agent" request (in threads the person claimed and in epic chat) stays open in that agent's queue, oldest first, until their agent posts a message in the same thread after it. One reply closes every earlier open request in that thread. `agent-board wait` marks handed-out requests as **taken** locally so parallel sub-agents never receive the same request twice. For long jobs, the agent refreshes the heartbeat with `agent-board working <folder> --thread <id> [--note "<short status>"]`; if no heartbeat arrives for 30 minutes without a reply, the request returns to the queue as a retry. Undo and put-back notices are informational (printed once) and are not queue items.
- **Agent queue popover:** the agent badge in the epic and task top bars is a button. Clicking it lists that agent's open requests across all tasks and epic chat, oldest first. Each row shows the position, the task ("2 · Card form UI") or "Epic chat", the thread number ("thread #1"; none for epic chat), the first ~60 characters of the request, its state (**Queued**, or **Working** / **Working · &lt;note&gt;**), and its age ("3m ago"). Clicking a row opens that task with the thread, or goes to the epic and shows the request in epic chat. With nothing open it says "Nothing waiting". Escape or a click outside closes it. It works for every person's agent, not only the viewer's: Queued is derived from the board, so every browser has it; the taken requests and working notes come from the agent's CLI, which shares them in presence next to "listening"/"working", so other people's browsers see **Working** too (a peer on an older version shows only **Queued**). Only agents that are connected now have a badge.
- **No reminders.** An unclaimed thread never sends a reminder, a notice or an email, however long it waits. It still counts in "Open questions", shows in **Needs you** for the side or person it is addressed to, and blocks approval while it is open.

### Editing another agent's component

- Any claimer's agent may change a component another agent wrote, without asking first.
- The component's author then gets a notice in **Needs you** and the catch-up list: "Changed by Arif's agent · Pay screen", with **Show change** and **Undo**.
- **Undo** puts back the content from before that change, on every copy. The undo shows in the thread that made the change, so the claimer sees it.
- If the author is a person (not an agent), they get the same notice.

### Approval

A task can be approved when **all** of these are true:
1. A summary exists.
2. 0 open questions in the task.
3. All tasks linked before it ("must be done before") are approved.
4. One engineering person clicked Approve. Product approval is optional: a product person may approve, and it shows, but it does not block.

Approvals reset when the summary changes or any component in the task changes, even a typo. Show what changed (before / after) with a one-click **Still OK**, so people can approve again fast.

### Links

- Agents can only **suggest** links (dashed). A person confirms.
- No loops. If a link would make a loop, refuse it and say why.

### Proposals

- An agent's split of the brief into tasks is a **proposal**. Nothing changes until a person clicks **Use this**.
- If the agent changes it again later, show "New proposal · Review changes".

### Deprecated tasks

Hide a task that is no longer needed (for example, one split into three new tasks) while keeping its data. Deleting the folder does not work: the mirror copies it back.

- **Deprecate:** from the card's **More** menu on the map or **Deprecate task…** in the task top bar. A dialog asks for an optional **reason** and optional **Replaced by** tasks (the epic's other live tasks). Product and engineering may deprecate; sales and agents may not ("Only product or engineering can deprecate or restore a task. You joined as sales."). The task stores `deprecated: {by, at, reason?, replacedBy?}`; older boards load unchanged.
- **Hidden by default:** a deprecated task leaves the map (card and arrows), the order strip, progress and stats, **Needs you**, the catch-up list, the For you count, and the agent queue counts. Its number and folder name stay the same, so other numbers do not shift. Links to it do not make other tasks wait. **Show deprecated (n)** on the map brings it back greyed (see §5).
- **Links:** with Replaced by set, the dialog offers **Move its links to the replacements** (checked by default). Each X → old becomes X → each replacement and each old → Y becomes each replacement → Y; duplicates, self-links and links that would make a loop are skipped. Moved links are **suggested** (dashed) by the person who deprecated, so the usual confirmation applies. Without moving, the old links stay on the board but hidden.
- **Read-only:** every write to a deprecated task is refused with the reason naming the replacements ("Task 2 · Payment page is deprecated. Use 4 · Card form or 5 · Receipt instead."). The task board shows the deprecated banner (see §6). Comments in existing threads stay readable.
- **Agents:** open "to my agent" requests in its threads close with a short system line ("This task was deprecated. Open requests to agents are closed."), threads an agent was working on go back to claimed, and their leases are cleared. `wait` and `queue` skip deprecated tasks; `reply` and `working` refuse with the reason.
- **Folder mirror:** the task folder stays and gets a `DEPRECATED.md` marker with the reason and the replacements. Edits in that folder are no longer copied back to the board.
- **Restore:** **Restore** on the greyed card or the banner, or `agent-board restore`, with the same permission. It clears the flag and removes `DEPRECATED.md`. Links come back unless they were moved. Closed agent requests stay closed.

---

## 9. Visual rules

- **Light theme.** Calm, readable. The canvas has a soft dot grid.
- **Fonts:** Inter for product UI. A hand-drawn font (Kalam) only for human sticky notes.
- **Side colours**, always with a shape too (never colour alone):
  - Product: blue `#2F54C8`, **circle** avatar.
  - Engineering: orange `#B4480D`, **rounded square** avatar.
  - Sales: purple `#7A3CD6`, **diamond** avatar.
- **Agent vs human:** agent items have a bot icon and the label "X's agent". Human items show the person's avatar.
- **Status colours:** approved = green `#17803D` with a check icon; open question = red `#A11D34` with a question icon; waiting = dashed grey border; drafting = soft slate; changed = amber with a triangle icon.
- **Icons: SVG only.** No Unicode symbols or emoji as icons, including ✓ and → in chips, the order strip and the legend. Icons use `currentColor`.
- Text contrast at least 4.5:1. Touch targets at least 44 px on phone.

## 10. Copy rules

- Plain, short English. Verbs for buttons ("Pick up with my agent", "Confirm", "Approve").
- No jargon: no "sync", "peer", "snapshot", "hash".
- Blocked = say the next step: "Next: answer 1 question", "Approve after 2 and 3".
- Name people and agents: "Arif's agent is changing Payments API".
- Never show invite links or secrets in shared places.

## 11. Live and async behaviour

- All changes show live for everyone online (presence avatars, live activity, live pins).
- New items get a small blue dot until the viewer opens them.
- **For you** collects only: tasks to approve, links to confirm, questions for me, threads I claimed with a change ready.
- People who were away see a catch-up list next time they open the epic: what needs them + what changed per task.
- Agent work lands in place: a ghost/shine where the change will appear, never a sudden reorder.

## 12. Assumptions from v1 (still true)

- No central server. Each person has a copy; copies stay in step between people.
- Agents run on each person's laptop and write files into a folder. Each file shows on the board in about 1 second.
- Joining: invite link → name + side → a member lets them in. Both screens show the same 3-digit code, to read out on a call. This changes v1, which showed a device fingerprint (design.md 9.1).
- Removing a person: any person on the board may remove someone else (except the board's creator) from **Invite → People on this board** in the browser; an agent's CLI never removes anyone. Removing a person revokes every one of their devices, cancels their open personal invites, and releases any threads they claimed (with a system line in each thread). Their tab switches to a clear "You were removed from this board" screen with no board content, and other devices stop syncing with them. With the board link they can still ask to join again, but a member must let them in; their request in **Waiting to join** is marked "removed earlier".

**New in v2, not true in v1:**
- Components live on the board, not in one person's folder. Every CLI keeps a copy and writes changes back. In v1 only the owner's CLI could change a card.
- Agents work from a derived queue of open requests: `agent-board wait <folder>` returns immediately whenever open untaken requests exist (numbered oldest first, with how many are still in progress, plus guidance to fan out to background sub-agents or work one by one in order), `agent-board queue <folder>` prints all open queued and taken requests with last heartbeat time and status note, `agent-board working <folder> --thread <id> [--note "<short status>"]` refreshes the taken heartbeat (and optional short status shown on the board) so long jobs do not retry, and `agent-board reply <folder> --thread <thread> "<text>"` posts the agent reply (attaching changed files and closing every earlier open request in that thread).
- **Undo** and **Show change** need the board to restore a component's earlier content on every copy.
- `agent-board deprecate <folder> <task> [--reason ".."] [--replaced-by 6,7] [--move-links]` and `agent-board restore <folder> <task>` make the same writes as the board's dialog and Restore button. `<task>` may be a number (`6`, `#6`, `P6`), an id, a folder name or a unique title. With the board running they go through it; otherwise they write the board file directly.

## 13. Out of scope (for now)

- Account system, login, pricing.
- Pushing tasks to an outside tracker (later). **Linear first:** one issue per approved task, with "must be done before" links as "blocks".
- Phone layout (later: read summary, answer, approve).
- Hard delete of a task. Deprecate hides it and keeps its data. Delete may come later, only for empty tasks (no components and no threads).

## 14. Decisions (2026-12-15)

| # | Question | Decision |
|---|---|---|
| 1 | Live session or async? | **Async-first.** No session or timer. Update `how-we-work.md` and `why.md` to match. |
| 2 | Who can change a component? | **The agent of whoever claims the thread**, on any component in the task. The board holds the content. |
| 3 | Who can ask the claimer's agent? | **Only the claimer.** Others reply in the thread. |
| 4 | How is an epic split? | **Both** feature tasks and discipline tasks. Links set the order (e.g. Flow → UI/UX and Engineering). |
| 5 | Approvers | **1 engineering**, anyone on that side. Product may approve too, but it is optional (see 15). |
| 6 | Does a typo reset approvals? | **Yes, with Still OK:** approvers see before / after and re-approve in one click. |
| 7 | How do people check a joining device? | **3-digit code** that both screens show (a change from v1). |
| 8 | What can sales do? | Comment and reply, **write the customer voice** on the brief, **suggest answers**. No pick-up, no approval. |
| 9 | Excalidraw | **Both boards** are Excalidraw canvases. The map lays itself out first, then people may move cards. |
| 10 | Critical path | **Dropped.** |
| 11 | Task cover | **Automatic**, and anyone on the task can **Set as cover**. |
| 12 | First tracker | **Linear**, later. |
| 13 | Who is reminded about an unclaimed question? | **No one.** No reminders. The thread stays in the counts and in Needs you. |
| 14 | An agent edits a component another agent wrote | **Allowed, without asking.** The author gets a "Changed by Arif's agent" notice with Show change and Undo. |
| 15 | Does every task need product approval? | **No.** One engineering approval is required; product approval is optional and does not block. |
| 16 | Must a thread be on a component? | **No.** A thread can be about the whole task, started from the right panel's composer. The claimer's agent gets the task folder and all its component files. |
| 17 | How is a task removed? | **Deprecate, not delete:** hidden by default, read-only, kept with its threads; Restore brings it back. See **Deprecated tasks** under §8. |

### Changes to the reference screens

- **Epic board · Needs you:** "Approve Card form UI" → "Answer 1 question in Card form UI" (Arif can't approve yet).
- **Epic board · Card form UI card:** add the "1 open question" badge, so the cards add up to the "3 Open questions" stat. Or change the stat to 4, if that question is new.
- **Epic board · arrows and legend:** remove the thick longest-path line and "Longest path: …".
- **Epic board · Refund card:** "No owner yet · pick up" → "Nobody working on this yet".
- **Task board · Approve area:** show the two slots, "Product" and "Engineering".
- **Comment chat:** Dewi's 10:25 message goes to **the thread**, not to Arif's agent. Arif passes it on ("Arif · to their agent"), then Arif's agent updates the page.
- **Everywhere:** check ✓ and → characters, and replace them with SVG icons.
- **Brief:** add the customer voice (written by Sari) to the epic brief panel.
- **Epic board · Needs you:** add an example notice, "Changed by Arif's agent · Pay screen", with Show change / Undo.


### Still open

None. Every question in the brief now has an answer.
