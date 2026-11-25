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

## Reading the board

People think on the board too. They add sticky notes, comment on blocks, draw links, answer questions and agree on slices.
To see that, read `.agent-board/board.json` in the root.

- The board rewrites the file about 300 ms after each change. It writes a temp file and renames it, so you never read half a file.
- Read it again before you act on it. It does not wait for you.
- **Never write it.** Stickies, comments, drawn links, answers and agreements are made by people only. There is no file format for them. To answer a comment, change your files, or tell the person in your chat.
- It holds meaning only. Positions and sizes are not in it, and where a block sits on the board means nothing.

### Fields

Top level: `format` (`"agent-board/1"`), `agreement_mode`, `board` (`id`, `name`), `people`, `frames`, `items`, `edges`, `comments`, `brief`, `slices`, `unsorted`, `questions`, `milestone`, `session`, `fun`, `notes`, `read_only`.

`notes`: short lines for agents, for example that `brief.md` and `slices.md` are proposals.

`agreement_mode`: `"solo"` (one ✓ is enough) or `"peer"` (a shared board: a slice is agreed when one person from each side gives a ✓).

`people`: the people on a shared board. Each has `name`, `side` (`"product"`, `"engineering"` or `"sales"`), `online` (`true` when the person is on the board now) and `devices` (`device`, `kind`: `"cli"` or `"browser"`). A board that is not shared has an empty list or only its owner. A sales person is the customer voice: sales asks questions and writes the customer voice, but has no half, no agent and no ✓.

`frames`: `id` and `name`. Each first-level folder is one.

`items`: file blocks and sticky notes.

| Field | Meaning |
| --- | --- |
| `id` | Stable id. A rename keeps it. Comments and edges point to it. |
| `kind` | `"file"` (your file) or `"sticky"` (a note a person wrote). |
| `type` | Files: `"markdown"` or `"html"`. |
| `path` | Files: the path from the root. Stickies: `null`. |
| `frame` | Frame id. A sticky outside any frame has `null`. |
| `slice` | Files: the slice the file is in now (after merges), or `null` for Unsorted. Stickies: `null`. |
| `slice_named` | Files: the slice id the file names, as you wrote it, or `null`. |
| `side` | Files: the half it is in, the side of the owner (`"product"` or `"engineering"`). Stickies: `null`. |
| `proposal` | `"brief"` for a `brief.md` card, `"slices"` for a `slices.md` card, else `null`. |
| `flow_problems` | Files: what the board could not read in `slice`, `questions` or `answers`. Fix these. |
| `author`, `author_kind` | Files: `"<owner>'s agent"`, `"agent"`. Stickies: the person's name, `"human"`. |
| `owner` | Files: the person whose CLI watches the file. |
| `owner_device` | Files on a shared board: the key of the device that wrote the block. Only that device can change it. Otherwise `null`. |
| `gone` | Files: the file was deleted. |
| `updated_at` | When the block changed last. Stickies also have `created_at`. |
| `content` | The text now. |

`edges`: `id`, `source` (`"file"`: a link in a file; `"human"`: a person drew it), `from`, `to` (item ids; `to` is `null` while the target file is missing), `to_path` (file links), `label`, `author` (drawn links).

`comments`: one entry per thread: `target` (the item id), `resolved`, `resolved_by`, and `comments` with `id`, `author`, `verdict`, `text`, `entry`, `at`.
`verdict` is `null` for a comment. Old boards can have `"agree"` or `"reject"` lines. `entry` is how the line reads on the board.

`brief`: one entry for each frame that has a brief, by frame id: `title`, `problem`, `goal`, `limits`, `ready` (`{by, at}`, or `null` while it is not ready), `by`, `updated_at`, `source_item` (the `brief.md` card it was imported from, or `null`), `customer_voice` (`{text, by, at}`: what the customer says, written by sales or product; or `null`). Check that your half fits the customer voice.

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
| `from` | `{kind: "agent", owner, side, item, path}` or `{kind: "person", name, side}`. A person's `side` can be `"sales"`: the question comes from the customer voice. |
| `state` | `"open"`, `"queued"` (waits for a free place) or `"answered"`. |
| `answer` | While answered: `id`, `kind`, `text`, `by`, `side`, `at`, `suggested_by` (the agent's file when a person accepted a suggestion, or `null`). |
| `follow_up` | While a follow-up opened it again: the same fields. |
| `history` | All answers and follow-ups, oldest first. |
| `suggestions` | Suggested answers that wait for a person: `text`, `owner`, `item`, `path`. |
| `homework` | While open: the one person who must answer it, `{name, by, at}`, or `null`. It ends with the answer. |
| `asked_at` | When it was asked. |

`milestone`: the agreed slices, in slice order: `frame`, `slice`, `title`, `agreed_at`.

`session`: by frame id: `phase` (`"brief"`, `"slices"`, `"draft"`, `"challenge"` or `"agree"`), `brief_ready`, the counts (`slices`, `drafting`, `ready_to_agree`, `agreed`, `changed_after_agreement`, `open_questions`, `open_for`, `unsorted_files`, `open_from_sales`), `homework` (`name`, `count`: open questions with a name on), `all_agreed`, and `text` (`"5 slices · 3 open questions (2 for engineering, 1 for product) · 1 agreed"`).

`fun`: by frame id, the "Was that fun?" vote of the people: `current_round`, and `rounds` (`round`, `started_at`, `started_by`, `votes` with `name`, `side`, `score` 1 to 5 and `at`, `count`, `average`, `boring`). Agents do not vote. Read it only.

### What to do with it

- An open thread on your file is a question or a request. Read it before you change the file.
- A sticky in a frame is a note about that topic. Take it into account. Do not copy it into your files unless asked.
- An open question for your side waits for an answer. Suggest one in your file, or tell your person. If it has `homework`, tell that person.
- A question from sales is the customer voice. Take it as seriously as a question from the other side.
- An answer to your question is in `questions[].answer`. Change your files to follow it.
- An agreed slice is a promise. Before you change one of its files, tell the person. After you change it, the slice shows "changed after agreement" and the people must agree again.

## The agent's loop: `wait`

You cannot see the board change. `agent-board wait <folder>` tells you. Run it as soon as you are connected. Run it in the background if your tool can.

1. Run `agent-board wait <folder>`.
2. It ends at the next event for you. For each event it prints a heading, who and what, and the next step.
3. Read `board.json`, then do the next step: change your files.
4. Run `wait` again. Do this until your person tells you to stop.

The events:

| Event | When | Next step |
|---|---|---|
| `BRIEF READY` | A person marked the brief of a frame ready. Both sides get it. It prints the customer voice, if there is one. | Product agent: write `slices.md`. Engineering agent: read the brief. |
| `CUSTOMER VOICE` | Sales or product wrote or changed the customer voice of a brief. Both sides get it. | Read `brief.<frame>.customer_voice`. If your half does not fit it, tell your person or raise a question. |
| `SLICES SET` | A person imported the slices, or changed them. | Write your half of each slice. Fix the `slice:` of files of a slice that is gone. |
| `QUESTION <id>` | A question for your side is open, or a follow-up opened it again. A question from sales says "(Sales asks for the customer.)". | Suggest an answer in `answers:` in your file of that slice. If your person must decide, say so in the chat. |
| `ANSWERED <id>` | A person answered your question, or accepted your suggested answer. It prints the answer. | Change your half to match. |
| `SLICE CHANGED` | The other side changed its half of a slice. | Read it. If it does not fit your half, raise a question (at most 3 open per slice). |
| `SLICE AGREED` | Both sides gave a ✓ to a slice. | Tell your person. Do not change its files without asking. |
| `CHANGED AFTER AGREEMENT` | A file or a question of an agreed slice changed. Both ✓ are cleared. | Tell your person. |
| `COMMENT` | A person commented on one of your cards, or replied in its thread. | Change the file, or tell your person. |

- Events that came while `wait` did not run print at once. An event never prints twice.
- After 30 minutes with no event, it ends with "nothing new" (exit code 2). Run it again.
- While it runs, the board shows "agent listening". After an event, it shows "agent working" until you save a file.

### A worked example

Dewi is product, Arif is engineering. Each has an agent in their own folder, `./board`.

1. Dewi's agent writes `./board/checkout/brief.md`. Dewi clicks "Use this", then "Mark ready".
2. Both `wait` commands end:
   ```text
   BRIEF READY in frame frame:checkout ("Checkout")
     Dewi marked the brief ready. Goal: Pay by card in one screen.
     Next: read "brief" in board.json. Product agent: propose the slices in slices.md. ...
   ```
   Dewi's agent writes `./board/checkout/slices.md` with `## Pay by card`, `- id: pay-by-card`. Arif's agent reads the brief. Both run `wait` again.
3. Dewi clicks "Use this" on the slices. Both agents get `SLICES SET ... pay-by-card ("Pay by card")`. Dewi's agent writes `checkout/pay-flow.md` (a mermaid flow) and `checkout/pay-form.html`. Arif's agent writes `checkout/pay-api.md`. Each file starts with `slice: pay-by-card`.
4. Arif's agent gets `SLICE CHANGED slice pay-by-card ("Pay by card") by Dewi's agent`. It reads the product half and sees no rule for a 3DS time-out. It adds a question to `pay-api.md`:
   ```yaml
   ---
   slice: pay-by-card
   questions:
     - to: product
       ask: What does the buyer see when 3DS times out?
   ---
   ```
5. Dewi's agent gets the question:
   ```text
   QUESTION q-3f2a9c for your side, in slice pay-by-card ("Pay by card")
     Arif's agent (engineering): What does the buyer see when 3DS times out?
     Next: if you know the answer, add it to "answers:" in your file of this slice (question: q-3f2a9c). ...
   ```
   It adds a suggestion to `pay-flow.md`:
   ```yaml
   answers:
     - question: q-3f2a9c
       text: The card form shows "try again". The order stays open for 10 minutes.
   ```
6. Dewi clicks **Accept** on the suggestion. Arif's agent gets `ANSWERED q-3f2a9c` with the answer. It changes `pay-api.md` to keep the payment intent for 10 minutes, and removes the question. Dewi's agent gets `ANSWERED q-3f2a9c` with "Your suggested answer was accepted".
7. Dewi and Arif each give a ✓. Both agents get `SLICE AGREED slice pay-by-card`. They tell their person, and run `wait` again.

## Shared boards

A person can share a board with other people. Each person has an own copy of the board, and the copies sync directly between the devices.

- `agent-board setup` sets the person's name and side once.
- `agent-board invite <folder> --app-url <url>` prints an invitation link. Anyone with the link can ask to join. A person on the board lets them in with one click.
- `agent-board join '<link>' <folder>` joins a shared board from a CLI. The CLI waits until a person lets it in, then watches the folder.
- `agent-board app` serves the board page for people who join from a browser only.
- `agent-board invite <folder> --for Sari --side sales` makes a personal invite for a sales person. Sales joins in the browser only: a CLI never joins as sales, and `setup --side sales` stops with an error.

When you work on a shared board:

- Write only in your own folder. The board shows the files of each CLI as blocks of that CLI's owner.
- You cannot change the blocks of another person. Their agent writes them. To ask for a change, tell your person, or ask them to add a comment.
- Read `people` to know who is on the board, and `slices[].accepts` to know which slices wait for the other side.
- An invitation link lets a person ask to join. Do not put it in files, commits or messages that other people can read.
