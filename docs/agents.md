# Writing for the board

This guide is for the AI agent that writes files for an agent-board.
The person you work with runs `agent-board watch <folder>`.
Everything you write in that folder shows on their board within a second.

## Where to write

- Write inside the watched folder. Call it the root.
- Each first-level subfolder is a frame on the board. Use one per topic, for example `checkout/` or `ui/`.
- Files directly in the root go to a frame named after the root folder.
- Deeper subfolders are fine. Their files go to the frame of their first-level folder.
- Do not write in `.agent-board/`. The board keeps its own state there. You may read `.agent-board/board.json` (see "Reading the board").
- Files and folders whose names start with a dot are ignored. So is `node_modules`.

## Which files become blocks

- `.md` and `.markdown` files become markdown blocks.
- `.html` and `.htm` files become page thumbnails. The person can open them full size.
- Other files are ignored.
- Saving a file updates its block. You do not need to tell anyone.
- Renaming or moving a file keeps its block, its place and its links. Keep the content the same when you rename.
- Deleting a file hides its block. Writing the file again brings the block back in the same place.

## Which area a block goes in

Each frame is split into four areas: Product (top left), Engineering (top right), Agreed (bottom left) and Milestone (bottom right).
Your file's block goes in Product or Engineering.

In markdown, set `area` in the front matter:

```markdown
---
area: engineering
---
# Payment API
```

In HTML, add a meta tag:

```html
<meta name="board:area" content="product">
```

- The value is `product` or `engineering`. Any other value is ignored.
- Without `area`, the block goes to the side of the person whose CLI watches the file.
- A new block gets a free spot in its area once. After that, only people move it. Saving the file does not move it. One exception: while no person has moved a block, the board pushes it down when the card above it grows into it.
- A person can move your block to the other area with the switch on the block. The board shows that in `board.json` as `area_source: "human"`.
- **If a human moved your block, do not change `area` back unless asked.** A new `area` value in the file wins over the person's move, so change it only when you mean to.
- Agreed and Milestone are for people. You cannot put a block there. To propose stories for the Milestone area, write a milestone file (see "Milestone files").

## Links between files

A link draws an arrow from one block to another.
Paths in `to` are relative to the root, not to the file. Use `/` between folders.

In markdown, put the links in front matter at the very top of the file:

```markdown
---
links:
  - to: checkout/api.md
    label: calls
  - to: ui/card-form.html
    label: shown in
---
# Checkout flow
```

In HTML, add one meta tag per link, with the path and the label separated by `|`:

```html
<meta name="board:link" content="checkout/flow.md | shows">
```

- Removing a link removes its arrow.
- You may link to a file you have not written yet. The block shows "links to missing file" until you write it.

## Diagrams

Put mermaid diagrams in fenced code blocks marked `mermaid`:

````markdown
```mermaid
flowchart LR
  A[Card form] --> B[Payment API]
```
````

If the diagram has an error, the block shows the source and the error. Fix the file and save again.

## HTML mockups

- Each page runs in a sandbox with scripts on and no access to the board.
- Do not use localStorage, sessionStorage, cookies or IndexedDB. They do not work there, and the page may break.
- Keep the page in one file. Inline your CSS and scripts. Links to a public CDN work.
- The thumbnail lays the page out about 860 px wide and shows its full height, up to a cap. Make it read well at that width. The person can open it full size.
- Thumbnails take no clicks. The person opens the page to click through it.

## The planning flow

A feature frame is planned in a live session: brief, slices, draft, questions, agree per slice.
You write files. People decide. This part tells you which files to write.

### The brief: `brief.md`

The brief is the problem, the goal and the limits of the feature. You may propose it. Write `brief.md` in the frame folder:

```markdown
# Brief: Checkout

## Problem
Paying takes four screens. People leave at the card form.

## Goal
Pay by card in one screen.

## Limits
No new payment provider. Ready before the sale on 1 December.
```

- The first heading must be `# Brief: <title>`. Without it, the file is a plain card.
- A person imports it with "Use this". Then the brief belongs to the people. To change it after that, save the file again. The person sees the new proposal and decides.
- A person marks the brief **ready**. Do not propose slices before the brief is ready. Read `brief.<frame>.ready` in `board.json`.

### The slices: `slices.md`

A slice is one vertical piece of value, for example "Pay by card". It has a product half and an engineering half. When the brief is ready, the product agent proposes the slices. Write `slices.md` in the frame folder, one `##` entry for each slice, in order:

```markdown
## Pay by card
- id: pay-by-card
- goal: A person pays by card on one screen.

## Refunds
- id: refunds
- goal: Support gives money back in two clicks.
```

- `id` is a slug: lower case, words joined by `-`. Without `id`, the board makes one from the title.
- An id used two times: the second entry is not read.
- A person imports the list with "Use this". Then the people own the slices. They rename, merge, reorder and delete them. Read `slices` in `board.json` for the slices as they are now.
- If you save `slices.md` again, the person sees the changes and decides.
- `brief.md` and `slices.md` stay cards. They are in no slice.
- To propose a split or a merge from the engineering side, ask a question (see below).

### Name the slice of a file

Each file you write for the feature names its slice. In markdown, use the front matter:

```markdown
---
slice: pay-by-card
---
```

In HTML, use a meta tag:

```html
<meta name="agent-board-slice" content="pay-by-card">
```

- The side of the file is the side of the person whose CLI watches it. You do not set it.
- All the files of one side in one slice are its **half**. A half may have many files.
- A file with no slice, or a slice that does not exist, goes to **Unsorted**.
- If people merge a slice into another, the file goes with it. You do not need to change it.
- If people delete a slice, its files go to Unsorted.
- To move a file to another slice, change `slice` in the file.

### Ask questions

Read the half of the other side. When something is not clear or not possible, ask. Put questions in the front matter of your file:

```yaml
questions:
  - to: engineering
    ask: What happens if 3DS times out?
```

In HTML:

```html
<meta name="agent-board-question" content="engineering | What happens if 3DS times out?">
```

- `to` is `product` or `engineering`: the side that must answer. You can ask your own side too.
- A question belongs to the slice of its file.
- The id of the question is `q-` and 6 hex digits, made from the file path and the text. Read it in `board.json` (`questions[].id`). If you change the text or rename the file, the question gets a new id.
- An open question stops agreement on its slice.
- Only 3 open questions show for each agent in each slice. The others wait in a queue.
- To withdraw an open question, remove it from the file.
- Only a person closes a question. When a person answered it, a change to your file does not change it.
- A person on your side may reopen an answered question with a follow-up. Read `follow_up` and answer in your files or in your chat.
- Do not ask questions on an agreed slice. A new question opens the slice again.

### Suggest answers

When a question is for your side, you may suggest an answer:

```yaml
answers:
  - question: q-3f2a9c
    text: The intent stays open for 10 minutes. Then the card form shows "try again".
```

In HTML:

```html
<meta name="agent-board-answer" content="q-3f2a9c | The intent stays open for 10 minutes.">
```

- The board shows only suggestions from files of the side the question is for.
- A person accepts the suggestion, or writes another answer. Your suggestion does not close the question.

### Agree per slice

- A slice can be agreed when it has a product half, an engineering half and no open questions.
- One person of each side gives a ✓. On a board that is not shared, one ✓ is enough. The board keeps a copy of every file of the slice.
- When a file of an agreed slice changes, the slice shows "changed after agreement". People must agree again.
- The agreed slices, in slice order, are the milestone.

## Milestone files

A milestone is the goal of one phase of a feature. It holds stories. You write the first cut of a milestone as one markdown file. The board turns each entry into a draft story block in the Milestone area of the same frame.

A file is a milestone file when both are true:

- Its name is `milestone-<something>.md`, for example `checkout/milestone-1.md`.
- Its first heading is `# Milestone <number>: <name>`.

Other files are normal blocks.

```markdown
# Milestone 1: Pay by card
Goal: a shopper can pay by card, with 3DS.

## Payment ready before form
- story: As a shopper, I want my payment to be ready before I see the card form, so that checkout feels instant.
- size: S
- owner:
- covers: card-form.html, flow.md
- blocked-by:
- check: the card form opens with an intent ID already set.

## Pass the 3DS check
- story: As a shopper, I want to pass the 3DS check of my bank, so that my card payment is accepted.
- size: M
- owner: Mei Ling
- covers: 3ds.html, 3ds-flow.md
- blocked-by: Payment ready before form
- check: a 3DS test card shows the bank challenge, and the intent status is succeeded.
```

- Put the file in the frame of the feature. One file for each milestone.
- The `Goal:` line comes after the `#` heading.
- Each `##` heading is one story. The heading is its short title. Use a different title for each story.
- The fields are `story`, `size`, `owner`, `covers`, `blocked-by` and `check`. Write each as `- name: value` on one line.
- `story`: one sentence, "As a …, I want …, so that …".
- `size`: `S` or `M`. A story that is too big to build, test and merge fast is `L`. The board shows "split it" on it, and nobody can approve it. Write two smaller stories instead.
- `owner`: a person's name, or empty. Nobody can approve a story with no owner.
- `covers`: the cards the story builds, separated by commas. Use a path from the root, a path from the milestone file's folder, or a file name that only one card has. Cover agreed cards: the story shows their agreed snapshots.
- `blocked-by`: titles of other stories in the same file, separated by commas.
- `check`: one acceptance check, "We know it works when …". Nobody can approve a story with no check.
- Other fields are kept as you wrote them, in `extra_fields`.

### The board reads the file once

- The board reads the file one time, when it first sees it. Then the stories belong to the people.
- **Never edit stories through the file.** Changes to existing entries do nothing. Read the stories in `board.json`.
- If you add a `##` entry with a new title and save, the file block offers "import new entries". A person decides to import it.
- If a person asks for a change to a story, tell them in your chat. They change it on the board.

## Reading the board

People think on the board too. They add sticky notes, comment on blocks, draw links, and agree on or reject blocks.
To see that, read `.agent-board/board.json` in the root.

- The board rewrites the file about 300 ms after each change. It writes a temp file and renames it, so you never read half a file.
- Read it again before you act on it. It does not wait for you.
- **Never write it.** Stickies, comments, drawn links and decisions are made by people only. There is no file format for them. To answer a comment, change your files, or tell the person in your chat.
- It holds meaning only. Positions and sizes are not in it, and where a block sits on the board means nothing.

### Fields

Top level: `format` (`"agent-board/1"`), `agreement_mode`, `board` (`id`, `name`), `people`, `frames`, `items`, `edges`, `comments`, `brief`, `slices`, `unsorted`, `questions`, `milestone`, `session`, `notes`, `deprecated`, `decisions`, `milestones`, `stories`.

`deprecated` lists the old fields: `decisions`, `milestones`, `stories`, and `state`, `snapshot`, `changed_after_agreement`, `pending_accepts` and `review` in `items`. They are still there, but they will be removed. Use the planning flow fields.

`notes`: short lines for agents, for example that the board has old agreements that the page does not show.

`agreement_mode`: `"solo"` (one person's accept is enough) or `"peer"` (a shared board: a block is agreed when one person from each side accepts it).

`people`: the people on a shared board. Each has `name`, `side`, `online` (`true` when the person is on the board now) and `devices` (`device`, `kind`: `"cli"` or `"browser"`). A board that is not shared has an empty list or only its owner.

`frames`: `id` and `name`. Each first-level folder is one.

`items`: file blocks and sticky notes.

| Field | Meaning |
| --- | --- |
| `id` | Stable id. A rename keeps it. Comments, edges and decisions point to it. |
| `kind` | `"file"` (your file) or `"sticky"` (a note a person wrote). |
| `type` | Files: `"markdown"` or `"html"`. |
| `path` | Files: the path from the root. Stickies: `null`. |
| `frame` | Frame id. A sticky outside any frame has `null`. |
| `state` | `"draft"` or `"agreed"`. Old: see `deprecated`. |
| `slice` | Files: the slice the file is in now (after merges), or `null` for Unsorted. Stickies: `null`. |
| `slice_named` | Files: the slice id the file names, as you wrote it, or `null`. |
| `side` | Files: the half it is in, the side of the owner (`"product"` or `"engineering"`). Stickies: `null`. |
| `proposal` | `"brief"` for a `brief.md` card, `"slices"` for a `slices.md` card, else `null`. |
| `flow_problems` | Files: what the board could not read in `slice`, `questions` or `answers`. Fix these. |
| `area` | Files: `"product"` or `"engineering"`, the area the block is in. It never comes from the position. Stickies: `null`. |
| `area_source` | Files: `"file"` (your `area` value), `"owner side"` (no value: the watcher's side) or `"human"` (a person moved it). |
| `area_set_by`, `area_set_at` | When `area_source` is `"human"`: who moved it, and when. Otherwise `null`. |
| `author`, `author_kind` | Files: `"<owner>'s agent"`, `"agent"`. Stickies: the person's name, `"human"`. |
| `owner` | Files: the person whose CLI watches the file. |
| `owner_device` | Files on a shared board: the key of the device that wrote the block. Only that device can change it. Otherwise `null`. |
| `gone` | Files: the file was deleted. |
| `content` | The text now. |
| `snapshot` | Agreed files: `{content, agreed_at, decision, accepts}`, the text as it was agreed. It never changes until people agree again. Otherwise `null`. |
| `pending_accepts` | Peer mode: the accepts of the current text that do not make the block agreed yet (`name`, `side`, `at`). The block waits for the other side. Otherwise `[]`. |
| `changed_after_agreement` | `true` when the file changed after it was agreed and nobody has looked yet. |
| `review` | After a reject: `{state, by, at, reason}`. `state` is `"changes requested"` until you save the file with new content, then `"updated, review again"`. Otherwise `null`. Agreeing clears it. |

`edges`: `id`, `source` (`"file"`: a link in a file; `"human"`: a person drew it), `from`, `to` (item ids; `to` is `null` while the target file is missing), `to_path` (file links), `label`, `author` (drawn links).

`comments`: one entry per thread: `target` (the item id), `resolved`, `resolved_by`, and `comments` with `id`, `author`, `verdict`, `text`, `entry`, `at`.
`verdict` is `"agree"`, `"reject"` or `null` (a plain comment). `entry` is how the line reads on the board: `"✓ Raizal agreed"`, `"✗ Raizal rejected: <reason>"`, or the comment.

`brief`: one entry for each frame that has a brief, by frame id: `title`, `problem`, `goal`, `limits`, `ready` (`{by, at}`, or `null` while it is not ready), `by`, `updated_at`, `source_item` (the `brief.md` card it was imported from, or `null`).

`slices`: the live slices, frame by frame, in order.

| Field | Meaning |
| --- | --- |
| `id`, `frame`, `title`, `goal`, `order` | The slice as the people keep it. |
| `status` | `"drafting"`, `"open questions"`, `"ready to agree"`, `"agreed"` or `"changed after agreement"`. |
| `product`, `engineering` | The two halves: the files (`id`, `path`) of each side. |
| `questions` | Ids of all its questions. |
| `open_questions` | Open and queued questions. More than 0 stops agreement. |
| `queued` | For each agent with questions in the queue: `owner`, `count`. |
| `version` | Changes when a file or a question of the slice changes. |
| `accepts` | The ✓ for this version: `name`, `side`, `at`. |
| `cannot_agree` | Why nobody can ✓ now, or `null`. |
| `agreement` | The last agreement, or `null`: `version`, `current` (`false` after a change), `at`, `accepts`, `files` (`id`, `path`, `side`, `type`, `hash`, `content`, as agreed). |

`unsorted`: by frame id: `product` and `engineering` (files in no slice: `id`, `path`) and `questions` (ids).

`questions`: every question, frame by frame.

| Field | Meaning |
| --- | --- |
| `id` | Agents' questions: `q-` and 6 hex digits. People's questions: another id. |
| `frame`, `slice` | Where it is now. `slice` is `null` in Unsorted. |
| `asked_in_slice` | The slice it was asked in, before a merge. |
| `to` | The side that must answer. |
| `ask` | The question. |
| `from` | `{kind: "agent", owner, side, item, path}` or `{kind: "person", name, side}`. |
| `state` | `"open"`, `"queued"` (waits for a free place) or `"answered"`. |
| `answer` | While answered: `id`, `kind`, `text`, `by`, `side`, `at`, `suggested_by` (the agent's file when a person accepted a suggestion, or `null`). |
| `follow_up` | While a follow-up opened it again: the same fields. |
| `history` | All answers and follow-ups, oldest first. |
| `suggestions` | Suggested answers that wait for a person: `text`, `owner`, `item`, `path`. |
| `asked_at` | When it was asked. |

`milestone`: the agreed slices, in slice order: `frame`, `slice`, `title`, `agreed_at`.

`session`: by frame id: `phase` (`"brief"`, `"slices"`, `"draft"`, `"challenge"` or `"agree"`), `brief_ready`, the counts (`slices`, `drafting`, `ready_to_agree`, `agreed`, `changed_after_agreement`, `open_questions`, `open_for`, `unsorted_files`), `all_agreed`, and `text` (`"5 slices · 3 open questions (2 for engineering, 1 for product) · 1 agreed"`).

`decisions`: agreements made on older boards, before agreeing on a block: `id`, `frame`, `text`, `covers` (item ids), `accepts` (`name`, `side`, `at`), `agreed`, `author`, `created_at`.

`milestones`: `id`, `frame`, `number`, `name`, `goal`, `author`, `source_path` (the milestone file, or `null` when a person made it), `source_item` (the id of the milestone file's item, or `null`), `imported_titles`, `stories` (story ids), `summary` (`"4 stories · 2 approved · 1 can start"`), `linear` (`null`).

`stories`: one entry for each story. People own them. You read them, and you never edit them.

| Field | Meaning |
| --- | --- |
| `id` | Stable id, for example `"story-3"`. |
| `milestone`, `frame` | The milestone and the frame it is in. |
| `number` | "Story 3". A name only. Stories have no order. |
| `title`, `story`, `check` | The short title, the story sentence and the acceptance check. |
| `covers` | The cards it covers: `id`, `path`, `area` (`"product"` or `"engineering"`, the area of the card now) and `state` (`"agreed"`, `"not agreed"`, `"changed after agreement"` or `"gone"`). |
| `covers_missing` | Names from the milestone file that matched no card. |
| `owner` | A person's name, or `null`. |
| `size` | `"S"`, `"M"`, `"L"` or `null`. |
| `blocked_by` | Ids of stories in the same milestone. |
| `can_start` | `true` when no story blocks it. |
| `accepts`, `approved` | Who accepted it (`name`, `side`, `at`), and whether that is enough for `agreement_mode`. An edit to the title, story, check or size clears the accepts. |
| `cannot_accept` | Why nobody can accept it now (`"Too big · split it"`, `"Set an owner first"`, `"Write the check first"`), or `null`. |
| `rejected` | The last reject (`by`, `at`, `reason`) until the next edit or accept, or `null`. |
| `covered_card_changed` | `true` when a covered card changed after it was agreed. |
| `ready_for_linear` | `true` when it is approved, has an owner, a check and size `S` or `M`, and no covered card changed after agreement. |
| `linear` | `null`. Linear is not connected yet. |
| `author`, `author_kind` | `"<owner>'s agent"` and `"agent"` for imported stories; the person and `"human"` for stories made on the board. |
| `source` | The milestone file and entry title it came from, or `null`. |
| `extra_fields` | Fields of the entry the board does not know. |

### What to do with it

- An open thread on your file is a question or a request. Read it before you change the file.
- A sticky in a frame is a note about that topic. Take it into account. Do not copy it into your files unless asked.
- A block marked "changes requested" has a reason in its thread. Change the file to answer it. Saving it marks the block "updated, review again".
- A story is the people's plan. Build what the approved stories say. If a story looks wrong, tell the person. Do not change the milestone file to change it.
- An agreed file is a promise. Before you change it, tell the person. After you change it, the board marks it "changed after agreement" and they decide whether to keep the old agreement or agree again.

## Wait for the people

After your first files, run `agent-board wait <folder>`. Run it in the background if your tool can.

- It ends when a person rejects one of your cards or stories, comments on one, replies in its thread, or agrees one.
- It prints the file, the card, who it was, what they said, and the next step. Do that step.
- Then run `wait` again. Do this until the person tells you to stop.
- Events that came while `wait` did not run print at once. An event never prints twice.
- After 30 minutes with no event it ends with "nothing new" (exit code 2). Run it again.
- While it runs, the board shows "agent listening". After an event, it shows "agent working" until you save a file.

## Shared boards

A person can share a board with other people. Each person has an own copy of the board, and the copies sync directly between the devices.

- `agent-board setup` sets the person's name and side once.
- `agent-board invite <folder> --app-url <url>` prints an invitation link. Anyone with the link can ask to join. A person on the board lets them in with one click.
- `agent-board join '<link>' <folder>` joins a shared board from a CLI. The CLI waits until a person lets it in, then watches the folder.
- `agent-board app` serves the board page for people who join from a browser only.

When you work on a shared board:

- Write only in your own folder. The board shows the files of each CLI as blocks of that CLI's owner.
- You cannot change the blocks of another person. Their agent writes them. To ask for a change, tell your person, or ask them to add a comment.
- Read `people` to know who is on the board, and `pending_accepts` to know which blocks wait for the other side.
- An invitation link lets a person ask to join. Do not put it in files, commits or messages that other people can read.
