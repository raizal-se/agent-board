# agent-board: design

Status: agreed in a grilling session on 2026-11-20, updated on 2026-11-21 after the screen
review, on 2026-11-22 as the build went on, on 2026-11-25 for the new planning flow
(section 16), on 2026-11-26 for the team roles (section 16.9), on 2026-12-13 when the fun vote
was removed, and on 2026-12-15 for v2 (see "What changed on 2026-12-15"). "agent-board" is a working name.

Why the product exists, and what planning means here: [why.md](why.md). When a design choice is in
doubt, choose the one that makes the work more fun.

## What changed on 2026-12-15

**v2: a chat-first, async board.** The full spec is [v2-brief.md](v2-brief.md); the build plan is
[plan/v2.md](plan/v2.md). Where this section and the older sections below disagree, this section
wins. The older sections stay as the record of v1.

- **No session.** The live session, its timer, its phases and the session bar are gone. People
  work async; every change shows live for whoever is online. People who were away get a catch-up
  list. See [how-we-work.md](how-we-work.md).
- **Slices, halves and homework are gone** (section 16 is v1). In their place:
  - an **epic** (one Yjs document, `meta.schema = 2`) with a brief, a customer voice, an epic chat,
    a dashboard and a task map;
  - **tasks**, each with its own board, ordered by "must be done before" **links**;
  - **components** on a task board: a page (`.html`), a diagram (`.mmd`, Mermaid) or markdown
    (`.md`);
  - **threads**: a pin on a spot of a component, with a chat. A thread is a comment, a question or
    a decision;
  - a **summary** per task (goal, decided, open, done when, size), drafted by an agent.
- **Both boards are Excalidraw canvases.** The task map lays out the cards from the links the first
  time; after that people may move them. Solid arrows are confirmed links, dashed grey arrows are
  links an agent suggested. There is no longest-path line.
- **The board holds the content.** In v1 a file block belonged to the one CLI that wrote it. In v2
  every component is a chain of versions on the board, and every person's CLI mirrors the epic
  into the same folder layout (`epic.md`, `proposal.md`, `NN-task-slug/summary.md` and the
  components). Any claimer's agent may change any component in the task. Undo writes an earlier
  version back on every copy. A deleted file is a `gone` version; a rename keeps the component.
- **Claims and leases.** One person picks up a thread; only their agent edits from it. Two pick-ups
  at once resolve the same way on every copy: the earlier time wins, and on a tie the lower device
  id. The first write from a working thread takes a lease on the component. A write from another
  agent meanwhile is put back from the board: "Waiting its turn: Arif's agent is changing Pay
  screen". An edit with no claim is allowed only on a component this person's agent wrote, while
  nobody else's claim touches it.
- **Approval per task.** One product and one engineering approval, no open questions, a summary,
  and all earlier tasks approved. A change to the summary or any component, even a typo, resets
  the approvals; each approver sees before and after and clicks **Still OK**. Section 6 (agreement per
  slice) is v1.
- **Signed records.** Versions, claims, approvals, leases and accepted suggestions are signed by
  the device that made them. Every peer puts back a change that fails the signature, comes from a
  non-member, or breaks a rule for the member's side (for example a claim or an approval written by
  a sales device).
- **Sales** comments, writes the customer voice and suggests answers. Sales picks up no threads and
  does not approve.
- **Needs you** replaces homework: at most 3 items for the viewer (a question for them, a task they
  can approve, a link to confirm, a change to something they wrote). There are no reminders.
- **Joining** shows a 3-digit code on both screens, to read out on a call. It replaces the device
  fingerprint in the join screen (section 9).
- **Agents:** `agent-board wait` prints v2 events (a message to the agent from the thread's
  claimer, a split request from the epic chat, an undo, a put-back). The new `agent-board reply`
  posts the agent's answer with a change card and moves the thread to change-ready. board.json is
  not written for v2 epics. See [agents.md](agents.md).
- **v1 boards are not migrated.** An existing v1 board keeps opening as the old file board.
  `agent-board watch` on a new folder creates a v2 epic named after the folder.
- **Not in v2 yet:** pushing approved tasks to Linear (one issue per task, links as "blocks"), and
  a phone layout.

## What changed on 2026-12-13

- **The fun vote is removed.** The session bar no longer asks "Was that fun?", and board.json has
  no `fun` field. The product owner decided it is not a planning step. An old board that has fun
  votes in its doc still opens; the board ignores them.

## What changed on 2026-11-26

- **Sales, the customer voice** (section 16.9). A person can join as sales: by approval, or with a
  sales invite (`agent-board invite <folder> --for Sari --side sales`). Sales writes the customer
  voice on the brief and asks questions. Sales gives no ✓, does not answer, does not mark the brief
  ready, owns no half and has no agent. A disabled control tells why.
- **Homework** (section 16.9). A person puts one name on an open question. The name is a person of
  the side that answers. The homework ends with the answer.
- The agents see the customer voice and sales questions in `wait` and in the export.

## What changed on 2026-11-25

- **New planning flow** (section 16, agreed in a grilling session today). A brief, then slices
  that each have a product half and an engineering half, then questions between the sides, then
  agreement per slice. It replaces the four areas, agreement per card, and milestone files with
  stories. Section 16 wins where it disagrees with sections 3, 5 and 6.
- **Personal invites** (section 9.1). A member makes a link for one named person:
  `agent-board invite <folder> --for Budi --side engineering`, or "Invite a person" in the People
  panel. While a member device is online (a running `watch` counts), that person gets in with no
  click. The name and side come from the link. A member can list and cancel open invites.
- The plain invite link does not change. It still needs a member to approve each guest.
- **Agents take part in the flow** (sections 8 and 16). `wait` also ends when the brief is ready,
  the slices are set, a question comes in for the agent's side, its question is answered (or its
  suggestion accepted), the other side changes a slice, or a slice is agreed or changed after
  agreement. The agent prompt and `docs/agents.md` walk the agent through the flow. A recorded demo
  (`apps/web/e2e/demo.e2e.ts`) runs two scripted agents that use only files and `wait`.
- **The agent waits for the people** (sections 8 and 10). `agent-board wait <folder>` ends when a
  person rejects, comments on or agrees one of the agent's cards, and prints what to do. The
  agent acts and runs it again. The board shows "agent listening" and "agent working".

## What changed on 2026-11-22

- The canvas is **Excalidraw**, not React Flow (section 11). The Yjs doc stays the source of truth.
- A feature board is **one big frame with four areas**: Product, Engineering, Agreed, Milestone.
  A file says its area with `area:` front matter or the `board:area` meta tag; a person can switch it.
- **Agree and reject are buttons on the card**. Agree takes a snapshot, shown as a snapshot card in
  the Agreed area. Reject needs a reason. Both are entries in the card's comment thread.
- **Milestones and stories are built** (section 5). An agent writes `<feature>/milestone-<n>.md`;
  the board imports it once into draft stories in the Milestone area.
- **Peer to peer is built, and joining needs no code** (sections 9, 9.1 and 10). A guest needs only
  a browser: open the invite link, type a name, pick a side. A member lets them in with one click.
  The typed join code (CPace) is dropped; the reason is in section 9.1.
- **"Connect your agent"** on the board page gives each person a prompt to paste into their own
  agent (section 8).

## What changed on 2026-11-21

- New rule: **layout is free, meaning is in the fields** (section 3.1).
- "Slices" are now **milestones** with **stories** (section 5). The third phase is now **Plan**.
- Stories have **no order**. "Blocked by" decides what starts first (section 5.4).
- Each story shows a **UI preview and an engineering preview** from the agreed snapshots (section 5.3).
- Agents still **only write files**. Links inside files become arrows. Agent findings go into
  review files (sections 4.3 and 8).
- **Sticky notes and accepts are for humans only** (sections 4.2 and 8).
- Frozen snapshots move to **v1**, because story previews need them (sections 6 and 12).
- Section 15 lists the decisions that still need a final yes.

## 1. What it is

An ideation and planning board for a product team and an engineering team. Agents do most of the
work. Humans stay in the loop and make every decision.

Each person works with their own AI agents. The agents write artifacts (markdown docs, mermaid
diagrams, HTML mockups) as files in the person's repo. The board streams those files into blocks on
one shared canvas.

The board supports one process, in three phases:

1. **Diverge.** Product brings the feature design. Engineering brings the system design. Each
   side made theirs with their own agents before the meeting.
2. **Converge.** Both sides meet in the middle, talk, adjust and agree on one concept.
3. **Plan.** An agent proposes a first cut of stories for a milestone. The team edits and accepts
   them together in a planning session (a modern grooming). Approved stories go to Linear.

The board is chaotic on purpose, like Miro. It must still be easy to read for humans and for
agents. The zones, the decisions, the milestones and the stories give it structure.

## 2. Users

- A small, trusted team: 2 to 6 people on one board.
- Product people and engineers. Each person has a side, product or engineering.
- Team members are in Indonesia and Singapore. There is no shared VPN yet.
- This is an internal company tool.

## 3. The board

- **One board for each project.**
- **Feature frames.** A feature is a frame on the board, like a Miro frame. People work inside it.
- **Four zones in each feature frame:** product, engineering, agreed, milestone. Zones are soft
  colour areas, not strict boxes.
- **Loose notes.** Sticky notes can also sit outside any frame.
- **Edges.** Arrows with an optional label, between any two blocks. A human draws them on the board,
  or an agent declares them in a file (section 4.3).
- **No links between features in v1.** A block can name another feature in text, but it gets no
  live edge.

### 3.1 Layout is free, meaning is in the fields

- Position, size, tilt and overlap are free. They carry **no meaning**.
- Meaning lives in fields: `state`, `zone`, `blocked_by`, `links`, `accepts`, `author`.
- **The zone comes from the state, not from the position.** An agreed block stays agreed if someone
  drags it out of the green area. A block can sit anywhere and keep its badge.
- Agents read the fields in the JSON export. They never need `x` and `y` to understand the board.
- The `x` and `y` position lives only in the board, never in the file.

## 4. Blocks

### 4.1 File blocks

File blocks show content that an agent wrote. Only the owner's agent changes the content, in the
owner's repo. Everyone can move, link and comment on a file block.

| Type | Source | Renderer |
|---|---|---|
| Markdown | `.md` file | Markdown renderer. Mermaid code fences render with [Pele](https://pele.run/) (MIT, from Obsidian). |
| HTML | `.html` file | Sandboxed iframe. Scripts and CDN links work. The page has no access to the board, cookies or other blocks. |

HTML designs are throwaway. The team rebuilds them later as Next.js and React code.

**One file for each mockup state.** If a story needs a different look of a page (for example the
error state of the card form), the agent writes it as its own file: `card-form.html` and
`card-form-error.html`. A block always renders the page as it opens.

**How a file becomes a block:**

- Each person runs the CLI and shares one folder, for example `board/`.
- A subfolder picks the feature frame: `board/checkout/api.md` lands in the "checkout" frame. If the
  frame does not exist, the board makes it.
- The block lands in the owner's side zone, in the next free spot.
- Each save streams to the board. A dot on the block shows that its file is changing.
- **A deleted file** marks its block as gone and hides it. Its edges and comments stay. Anyone can
  open it from the list of hidden blocks.
- **A renamed file** keeps the same block if the CLI detects the rename.

### 4.2 Board-native items

People make these on the board.

- **Sticky note:** free text. **Humans only.** Agents never write sticky notes.
- **Decision block:** a short note with the decision, the blocks it covers and who agreed.
- **Milestone and story blocks:** see section 5.

### 4.3 Links in files

An agent never draws on the board. It declares links in a file it owns, and the CLI turns each link
into an edge.

In a markdown file, in the front matter:

```markdown
---
links:
  - to: checkout/api.md
    label: calls
---
```

In an HTML file:

```html
<meta name="board:link" content="checkout/db-schema.md | reads status">
```

- An edge from a file link always points **from the file that holds the link**.
- The edge belongs to that file. If the agent removes the link, the edge goes away.
- Edges from files look different from edges drawn by humans (dotted, with the file name in the
  label).

### 4.4 Review files

Agents put findings (for example "the timeout is 30s in api.md but 60s in payment-sequence.md") in
a review file in their owner's folder, for example `board/checkout/review.md`. The review file links
to the files it talks about. It shows as a normal file block. When the finding is fixed, the owner's
agent updates or deletes the review file.

## 5. Milestones and stories

### 5.1 Milestone

A milestone is the **goal of a phase**: what the engineers build first.

- Fields: number, name, goal. Example: "Milestone 1 · Pay by card. Goal: a shopper can pay by card,
  with 3DS."
- A milestone belongs to **one feature frame**.
- A milestone holds stories.
- In Linear, a milestone becomes a **Linear milestone**.

### 5.2 Story

A story is one user story or one single feature. It must be small enough to build, test and merge
fast.

**Fields on a story:**

- id (set by the board, for example `story-3`)
- number (a name only, not an order: "Story 3")
- title (short, used as the Linear issue title)
- story ("As a …, I want …, so that …")
- covers (the agreed blocks it covers)
- one acceptance check ("We know it works when …")
- owner
- size: S or M. The board flags an L story as "split it". An L story cannot be approved.
- blocked by (other stories in the same milestone)
- accepts (one product, one engineering)
- Linear issue ID and status, after the push
- author (a person, or a person's agent)

### 5.3 Story block

A story block is a block like a file block, not a small ticket. It is made so a person understands
the story in a few seconds without opening anything.

- A big story number and the short title.
- The story sentence.
- **Product half:** a rendered preview of the agreed UI mockup it covers. A backend-only story shows
  "No UI for this story".
- **Engineering half:** a rendered preview of the agreed engineering block it covers (a mermaid
  diagram, API lines or a table change). If there is none, the half shows that it is empty, in the
  same way.
- The previews come from the **agreed snapshots**. A thin "from snapshot" tag points back to the
  source block. If the source changed after agreement, the preview shows "changed after agreement".
- A quiet footer: the acceptance check, size, owner, "can start" or "blocked by", accepts, and the
  Linear ID and status.

A file in `covers` goes to the product half or the engineering half by the **side of its owner**.

### 5.4 Blocking

- Stories have **no order**. Moving a story on the board changes nothing.
- A story can be blocked by other stories **in the same milestone**.
- Blocking shows as a "blocks" arrow between story blocks.
- A story with no open blockers shows **"can start"**. The others show "blocked by Story N".
- Approved does not mean "can start". A story can be approved and still blocked.

### 5.5 The first cut comes from an agent

The agent reads the JSON export of the board and writes a markdown file in its owner's folder, one
file per milestone, for example `board/checkout/milestone-1.md`. The CLI turns each entry into a
draft story block, with the previews already filled in. From then on, the stories are board-native
and the team owns them. The file is read once, at import. Later changes on the board do not go back
into the file.

```markdown
# Milestone 1: Pay by card
Goal: a shopper can pay by card, with 3DS.

## Payment ready before form
- story: As a shopper, I want my payment to be ready before I see the card form, so that checkout feels instant.
- size: S
- owner:
- covers: card-form.html, payment-sequence.md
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

The `#` heading is the milestone. Each `##` heading is one story title. The fields under it are
fixed. `blocked-by` names other story titles in the same file.

### 5.6 Approval

- A story is approved when one product person and one engineer accept it.
- Each accept shows the person's name on the story.
- **Only humans accept.** Agents never accept.
- An edit to the title, story, check or size of an approved story resets both accepts. Moving it,
  changing the owner or changing "blocked by" does not.
- Only approved stories can go to Linear.

### 5.7 Linear

- Any team member can volunteer to push approved stories to Linear, with their own Linear access.
- The milestone becomes a Linear milestone. Each story becomes an issue with the short title.
- "Blocked by" becomes a Linear "blocked by" relation.
- The board records the Linear issue ID on the story, so nobody pushes it twice.
- The push is one way. Anyone can click "refresh" to pull the newest status onto the stories.
  Linear owns the status.

## 6. Agreement

- Both sides agree in the meeting, and someone writes a decision block.
- The agreed blocks move to the agreed zone (their state becomes "agreed") and get a frozen
  snapshot. **Snapshots are in v1**, because story previews use them.
- If the owner's file changes after the agreement, the block shows "changed after agreement". The
  change does not overwrite the snapshot silently.
- A human chooses "keep snapshot" or "agree again". Agreeing again needs one product person and one
  engineer, like a story.

## 7. People and presence

- Live cursors with names.
- A list of who is online.
- A dot on a block while its file changes.
- Each person has a name and a side, set once in the CLI setup.
- Agent work looks different from human work (a colour and a small mark), so people can tell them
  apart.

## 8. Agents

Agents drive the work. Humans stay in the loop.

**Agents can read:**

- Everything on the board, from all participants: every file block, its current content, its agreed
  snapshot, edges, frames, zones, decisions, milestones and stories.
- They read it through the JSON export.
- Agents **cannot** read other people's repos. Only what is in the shared folders and on the board.

**Agents can write, only through files in their owner's folder:**

- File blocks (markdown and HTML).
- Links between blocks (section 4.3).
- Review files with findings (section 4.4).
- Milestone files with draft stories (section 5.5).
- The brief and slice proposals, `slice:`, questions and suggested answers (section 16).

**Agents change only their own items.** They can add, edit and delete what their owner's files
produce. They never change items from other people or other agents.

**Agents never:**

- write to the board directly
- write sticky notes or comments
- accept a story or an agreement

Each owner prompts their own agent during the meeting. No shared agent sits on the board in v1.

**Connect your agent:** the board page has a "Connect your agent" button. It shows a prompt to copy
into any agent. The prompt tells the agent to run `agent-board join '<invite link>' <folder>` and keep
it running, so the folder streams to the board as that person's files. It also says how to read the
board export, which files the agent may write, and the rules above. So a person who has only joined
in a browser can still hand the work to their own agent.

**Agent watch:** an agent cannot see the board change by itself. So the prompt tells it to run
`agent-board wait <folder>` as soon as it is connected, act on what it prints, and run it again until
its person says stop.

- `wait` reads `.agent-board/board.json` and ends at the first new event for this folder's agent.
  It works with or without `watch`; without `watch`, board.json does not change.
- "This folder's agent" means the file cards whose owner is the folder's person (from
  `.agent-board/owner.json`, which also gives the side), and the planning flow of section 16 as it
  is seen from that side.
- The events are rows in one table (`EVENT_KINDS` in `apps/cli/src/agent-wait.ts`). Each row says
  how to find the event in the export and what to print. Each event has an id that is stable on the
  board: the id of a thread entry, a question or an answer, or a hash of what changed.

  | Kind | How `wait` finds it in board.json | What it prints, and the next step |
  |---|---|---|
  | comment | a comment or thread reply with no verdict on the agent's cards, also from the agent's own person | `COMMENT <path> (card "<title>")`, who and the text; change the file, or tell the person |
  | brief-ready | `brief.<frame>.ready` is set (both sides; id: frame and time) | `BRIEF READY`, who and the goal; product agent writes `slices.md`, engineering agent reads the brief |
  | slices-set | the list of `slices` of a frame (id: hash of ids, titles and goals) | `SLICES SET` and the list; write your half of each slice |
  | question-for-you | an open question `to` the agent's side, not from its own agent (id: question, and follow-up if any) | `QUESTION <id>`, who and the ask; suggest an answer in `answers:`, or say in the chat that the person must decide |
  | answered | an answer on a question the agent asked, or on its suggestion that a person accepted (id: the answer) | `ANSWERED <id>`, who, the question and the answer; change the half to match |
  | slice-changed | the other side's half of a slice (id: hash of its files and their content) | `SLICE CHANGED` and the files; read it, raise a question if it does not fit (at most 3 open) |
  | slice-agreed | `slices[].agreement.current` (id: slice and version) | `SLICE AGREED`, who gave the ✓; tell the person |
  | changed-after-agreement | an agreement that is not current (id: slice and agreed version) | `CHANGED AFTER AGREEMENT`; tell the person |

- An old board can have agree and reject entries in a thread. They do not wake `wait`.
- The output is short: one header line, three or four lines for each event, and the command to run again.
  Exit code 0 means events, 2 means "nothing new" after the timeout (default 30 minutes).
- **Never twice, never lost:** `wait` keeps the ids it printed in `.agent-board/wait-cursor.json`.
  Only the CLI writes it. Events that came while no `wait` ran print at once. On the first run, all
  events so far print.
- **Listening and working:** while `wait` runs, it writes a heartbeat to `.agent-board/agent.json`
  every 2 seconds. After an event it writes "working". `watch` reads the file each second:
  - "agent listening" while the beat is fresher than 10 seconds and the `wait` process is alive;
  - "agent working" after an event, until the next change to one of the person's files (at most
    30 minutes);
  - nothing otherwise.

  `watch` sends the state to its page and, on a shared board, to the peers in presence. The board
  shows it in the header, in the list of people, and next to the agent's cards.

**Trust:** files can contain instructions for other agents, if they are about the project. This is
accepted because the board is a trusted space for trusted people. It is a known risk, and we review
it if the board is ever opened to more people.

## 9. Network and sync

The goal is fully peer-to-peer. The team runs no server.

- **Sync:** Yjs. Each peer keeps a full copy of the board in the browser (IndexedDB).
- **Transport:** WebRTC data channels between peers.
- **Finding peers:** [Trystero](https://github.com/dmotz/trystero). It sends the WebRTC handshake
  through free public relays (Nostr or BitTorrent trackers), encrypted with the room secret. The
  relays never see board content.
- **NAT traversal:** free public STUN servers. There is no TURN relay in v1.
- **Peers:** every browser and every CLI is a full peer. The person who made the board is the
  "host" only in the sense that they sent the invite. When their CLI is offline, the others keep
  working with each other.
- **App hosting:** the web app is static and needs no CLI. It is planned for Cloudflare Pages, on a
  personal free account, and holds only the app code. It is not deployed yet: for now the host runs
  `agent-board app` and puts a tunnel in front of it (for example `bb connect expose`). The CLI takes
  that address as `--app-url`, so the invite link opens the right page.
- **Invite link:** `<app URL>/#<board id>.<secret>.<root key>`. Everything after `#` stays in the
  browser; browsers never send that part to a server. The secret encrypts the room. The root key is
  the device that made the board: every approved device leads back to it.
- **If a direct link fails** because of a strict network, the board says so clearly. Tailscale or a
  company VPN comes later for those cases.

### 9.1 Joining a board

1. A member sends the invite link in Slack (`agent-board invite <folder> --app-url <URL>` prints it).
2. The guest opens the link in a browser. No install, no terminal.
3. The guest types a name and picks Product or Engineering, then taps "Ask to join".
4. Every approved member's page shows "Dewi (product) wants to join", with a short device
   fingerprint, and **Approve / Deny**. One click. The other members see "Raizal is handling this".
5. The guest sees "Waiting for Raizal to let you in", then "You're in".

- Each device makes its own key pair (ed25519) on first use.
- The board keeps a signed list of approved devices. Each entry is signed by an approved device and
  leads back to the root key in the link. An approved device rejoins later with no prompt.
- After the first sync, the guest checks that the device that approved it is on that list.
- Any approved member can approve new devices and revoke a device. The list travels with the board,
  so no single "host" is needed.
- One pending request per guest device, a rate limit on requests, and names are normalized and kept
  short.
- **Why no typed code (CPace):** a code helps only if it is a secret that the two people share and
  nobody else knows. Here the only shared secret is the invite link, and everyone invited has it.
  The relays never see the handshake in clear, because the room secret encrypts it. So a code adds
  steps for a non-technical guest and no real guarantee. The fingerprint is the check for people who
  want one.
- A person with an agent can also join from the CLI: `agent-board join '<invite link>' <folder>`.
  Their CLI is a peer that streams their folder; a member approves it the same way.
- Plain words on screen: "Raizal is offline, you're still working on your own copy", "Your network
  blocks a direct link to Dewi; ask them to try another Wi-Fi or a phone hotspot". No ports, relays or
  keys.

**Personal invites (built on 2026-11-25).** A member can make a link for one person:
`agent-board invite <folder> --for "Budi" --side engineering [--uses 1] [--expires 7d]`, or
"Invite a person" in the People panel (name, side, then copy the link). The default is 1 use and 7
days. The maximum is 30 days and 50 uses.

1. The link is the plain invite link with a 4th part after `#`: a **ticket**
   `{v, boardId, tid, name, side, uses, exp, by}`, signed with the ed25519 key of the member device
   that made it, with its own domain string (`agent-board/ticket/v1`). The part after `#` never goes
   to the server that serves the app. A link with 3 parts works as before.
2. The guest opens the link. There is no form: the name and side come from the ticket, and the
   guest can not change them. The guest sends the ticket in its ask.
3. The member device that gets the ask (a page or a running CLI) checks the ticket: right board,
   good signature, the issuer is on the approved list (not revoked), not expired, not cancelled, and
   uses left. If all is good, it approves at once: a signed member entry (`by` = the approving
   device, as with a click), plus a record of the use, in one change. The guest sees "You're in.
   Raizal invited you." The members see "Budi joined with an invite from Raizal".
4. If one check fails, the ask is a normal request, and a person approves or denies it.

- **What the board keeps.** Three maps, so that two members who write at the same time never drop
  each other's change (a Yjs map keeps one value per key): `tickets` (tid → what the ticket says,
  with no signature), `ticketUses` (`tid|device` → one use) and `ticketCancels` (tid → the cancel).
  The board keeps no signature, so the board can not be used to make a link. Only members write the
  board: the gate drops changes from a device that is not let in.
- **One use, one device.** A member desk spends the use in the same change that approves the
  device. A second device that asks the same member with a used 1-use link gets a normal request.
  The same device that asks again (a reload) does not spend a second use.
- **Known gap: two members at the same time.** If two member devices each get an ask for the last
  use of a ticket at the same moment, before their changes sync, both can approve. One ticket can
  then let in one device too many. We accept this: it needs two online members and two guests with
  the same link within a second, and a member can remove the extra device. There is no lock.
- **The ticket is a bearer token.** Whoever opens the link first gets in, as the person named in it.
  Send it to that person only, in a private message. If a link leaks: cancel it
  (`agent-board invite <folder> --cancel <id>`, or Cancel in the People panel). If someone already
  used it, remove that device from the board. A ticket from a member that is later revoked stops
  working.
- The rate limit (5 asks a minute) counts asks with a ticket too.
- `agent-board invite <folder> --list` shows the open invites: id, name, side, uses left and end
  time. The CLI writes the tickets it makes and cancels into `.agent-board/tickets.json`; the running
  `watch` puts them into the board within 2 s.

### 9.2 When nobody is online

- The board lives in each peer's local copy (IndexedDB in a browser, a file next to the folder for
  the CLI). The next person who opens it syncs from whoever is online.
- Anyone can save the board as a JSON file.
- An always-on seed peer comes in v2.

## 10. The CLI

The CLI runs on each person's laptop.

- **Setup, once:** `agent-board setup --name <name> --side <side>` saves your name and side and
  makes this device's key.
- **Commands:** `watch <folder>`, `invite <folder> --app-url <URL>`, `join '<invite link>' <folder>`,
  `wait <folder> [--timeout 30m]` (for agents, section 8) and `app` (serves the web app alone, for
  browser-only guests).
- **Personal invites:** `invite <folder> --for <name> --side <side> [--uses <n>] [--expires 7d]`,
  `invite <folder> --list` and `invite <folder> --cancel <id>` (section 9.1).
- **State in `.agent-board/`:** `board.json` (the export), `owner.json` (the folder's person, written
  by `watch`), `wait-cursor.json` (the events `wait` printed) and `agent.json` (the heartbeat of
  `wait`). Agents only read this folder.
- **Joins the room** the same way a browser does: Trystero, then a member approves the device.
- **Owner check:** every peer rejects a change to a file item that does not come from its owner's
  device.
- **Watches the shared folder** and streams each file to its block.
- **Reads links** from front matter and `board:link` meta tags, and turns them into edges.
- **Imports a milestone file** as a milestone with draft story blocks.
- **Exports the board as JSON** for agents, with all the fields from section 3.1 and the content of
  every file block and snapshot.

## 11. Stack

- **Canvas:** [Excalidraw](https://github.com/excalidraw/excalidraw) 0.18 (MIT), self-hosted with
  its fonts in our build. Each folder is an Excalidraw frame split into four areas. File blocks are
  locked embeddables that render our own markdown, mermaid and HTML blocks. Notes, shapes and arrows
  are Excalidraw's own tools.
- **Sync:** Yjs. **The Yjs doc is the source of truth; Excalidraw is only the view.** A bridge
  (`apps/web/src/canvas/sync.ts`) maps the doc to scene elements and back, never moves an element
  the user is dragging, and never echoes its own writes.
- **Mermaid:** Pele.
- **Peer discovery:** Trystero.

**Why not the others:**

- **tldraw** has the best canvas, but production use needs a paid license key, and its sync uses a
  server.
- **xyflow / React Flow** was the first canvas (slices 1 and 2). We left it on 2026-11-22: building a
  free whiteboard (drawing, notes, arrows, selection, touch) on it meant rebuilding Excalidraw.
  Excalidraw's custom embed renderer worked for our blocks (spike, 2026-11-22).
- **AFFiNE / BlockSuite** is too heavy to extract.
- **No open-source project** covers most of this design. These projects are worth reading:
  - [doop](https://github.com/kgoedecke/doop) (AGPL): sandboxed HTML frames, per-frame history, MCP tools.
  - [Noteriv](https://github.com/thejacedev/Noteriv) (MIT): Yjs over WebRTC with markdown and mermaid.

## 12. Scope

### v1

- The one-day spike (section 13).
- The CLI: setup, join, the folder watch, links from files, the milestone import and the JSON export.
- Joining with a Slack link and a code. The list of approved devices.
- A canvas with feature frames, four zones, labeled edges, cursors and the online list.
- Markdown blocks with Pele, and sandboxed HTML blocks.
- Sticky notes and decision blocks.
- Frozen snapshots and "changed after agreement".
- Milestones and story blocks with UI and engineering previews, blocking and "can start".
- Story approval, the push to Linear (milestone, issues, blocked-by relations) and the refresh
  from Linear.

### v2

- A sketch layer: boxes, arrows and text that anyone can edit.
- Sketch to mermaid: an agent reads the sketch from the JSON export and writes a mermaid diagram
  into its owner's markdown file.
- Mermaid to editable shapes: start with flowcharts. The result is a board-native copy, and the
  owner's file does not change. Excalidraw's MIT converter may be reusable as a parser for more
  types (unverified).
- The per-block history view.
- An always-on seed peer.
- A "hide agent items" filter.

### Later

- Links between features, and blocking across milestones.
- A live read API for agents.
- Live agent presence on the board (for example "Mei Ling's agent is reading api.md").
- Figma embed blocks.
- Tailscale or a company VPN for peers whose networks block direct links.

## 13. The one-day spike

The spike must prove these points before the build starts:

1. A markdown block with a mermaid diagram (rendered by Pele) lives inside a frame on the canvas, and it
   updates live when its file changes.
2. A sandboxed HTML block works inside the same frame. **Five or more HTML thumbnails on screen at
   once** stay smooth (one story map has several previews).
3. Two browsers on different networks (one in Indonesia, one in Singapore) sync one Yjs document
   through Trystero and public STUN.
4. **Three peers, where one pair cannot link directly.** A change from A still reaches C through B.
5. The CLI, on Node, joins the same room through Trystero and streams a file.
6. A link in a file's front matter becomes an edge on the board, and it goes away when the link is
   removed.
7. The join code is bound to the key exchange.

If point 3, 4 or 5 fails, revisit the network section before more work.

## 14. Open facts to check

These came from web research and were not verified at the source.

- Trystero: its current state, and whether it runs in Node for the CLI.
- How often direct WebRTC links fail between the team's real networks.
- Cloudflare Pages: whether the move toward Workers static assets affects a new Pages site.
- Pele: whether it runs offline in the browser.
- Tailscale: the free plan is for non-commercial use, so company use needs a paid plan.
- ngrok: its free terms for company use, if a tunnel is ever needed.
- Linear API: milestones and "blocked by" relations can be created with a personal key.

## 15. Decisions to confirm

These were proposed in the review and need a final yes.

1. Blocking only inside one milestone (section 5.4).
2. "Blocked by" is pushed to Linear as a relation (section 5.7).
3. Which edits reset accepts: title, story, check and size only (section 5.6).
4. The side of a covered file comes from its owner's side (section 5.3).
5. Agreeing again after a change needs one product person and one engineer (section 6).
6. A file link edge points from the file that holds the link (section 4.3).

### 15.1 Open points from the second screen review (2026-11-22)

Details are in `screens-review.md`, part 2. Each point needs a decision.

7. **A story covers a changed snapshot.** Story 2 is approved, but its engineering preview shows
   `last_error`, which was added after the agreement. Proposal: a story whose covered block is
   "changed after agreement" shows a warning and cannot be pushed until someone chooses "keep
   snapshot" or "agree again".
8. **The milestone file after import.** The file is read once, but it is also a file block. Proposal:
   after the import, the file block shows "imported · N stories". If the agent saves the file again,
   the block offers "import new entries". Existing stories never change from the file.
9. **Several covered files on one side.** Proposal: the half shows the first covered file and a
   "+1" tag. The opened story shows all of them.
10. **A split L story.** Proposal: a human marks it "split into Story 1, Story 3, …". It is then
    hidden like a gone file, and its arrows move to the new stories.
11. **Owner and check are required.** Proposal: nobody can accept a story with no owner or no
    acceptance check.
12. **Connect Linear.** Proposal: each person pastes their own Linear key in the board settings. It
    stays on that device. The Linear team and project are board fields.
13. **Phase.** Proposal: the phase (diverge, converge, plan) is a label on each feature frame, not a
    mode of the whole board. It locks nothing.
14. **One join request, several members.** Proposal: when one member opens the request, the other
    pages show "Dewi is handling this". A code expires after one wrong try or 5 minutes.
15. **Forwarding.** Each peer forwards each update it gets to every other peer it can reach. The
    network panel shows "synced through Tan", not "no link".
16. **Comment threads.** Proposal: a comment thread is a board-native item, pinned to a block or a
    story. Humans only. It is in the JSON export.

## 16. Planning flow (agreed on 2026-11-25)

This section replaces the four areas (section 3), cards agreed one by one (section 6), and
milestone files with stories (section 5). Where they disagree, this section wins.

### 16.1 Why

- The old flow had no shared question to answer. Agents wrote cards, and nothing drove the session.
- People agreed on cards, then built stories from the cards: the same work twice.
- The two agents did not talk. People did all the cross-checks.

### 16.2 The session

The board is for a **live session** of 30 to 60 minutes. People and their agents are on the board
at the same time. Async use still works, but it comes second.

```mermaid
flowchart LR
  B["1. Brief"] --> S["2. Slices"] --> D["3. Draft"] --> C["4. Challenge"]
  C --> Q{"Open questions?"}
  Q -->|yes| H["People answer"] --> D
  Q -->|no| A["5. Agree per slice"] --> L["6. Ship"]
```

1. **Brief.** One per feature board: the problem, the goal and the limits.
   - An agent may propose it as `brief.md`. A person writes it in the page or imports the file
     with "Use this".
   - A person marks it **ready**. That is the only gate a person sets. Agents do not start the
     slices before it is ready.
2. **Slices.** A slice is one vertical piece of value, for example "Pay by card". It has a product
   half and an engineering half.
   - When the brief is ready, the product agent proposes `slices.md`: an ordered list, each entry
     an id, a title and a one-line goal.
   - A person imports it with "Use this". From then on, the doc owns the slices. People rename,
     merge, reorder and delete them in the page.
   - When the agent changes `slices.md` again, the page shows "new proposal: review changes".
   - The engineering agent may propose a split or a merge as a question (16.4).
   - Delete a slice: its files go to Unsorted. Files are never deleted.
3. **Draft.** Each agent writes its side of each slice as md or HTML files.
   - A file names its slice: `slice: pay-by-card` in md front matter, or
     `<meta name="agent-board-slice" content="pay-by-card">` in HTML.
   - The side of a file is the side of the person whose CLI watches it (`setup --side`).
   - A **half** is all the files of one side in one slice. One side may have many files.
   - A file with no slice, or a slice that does not exist, goes to **Unsorted**.
4. **Challenge.** Each agent reads the halves of the other side and raises questions without being
   asked (16.4). Agent watch (section 8) wakes the agent when the other side changes a slice.
5. **Agree per slice** (16.5).
6. **Ship.** The agreed slices, in slice order, are the milestone (16.6).

### 16.3 Layout

- The **session bar** across the top: the phase (Brief, Draft, Challenge, Agree) and counts, for
  example "5 slices · 3 open questions (2 for engineering) · 1 agreed". The board works out the
  phase from the slice states. People do not set it.
- The **brief** under the bar.
- **One column per slice**, in slice order: a status chip (drafting, N open questions, ready to
  agree, agreed, changed after agreement), the product half, the engineering half, the questions.
- **Unsorted** is the last column.
- The board lays out the columns. People may move cards inside a column, not between columns. To
  move a card to another slice, the agent changes the file.
- Stickies, drawings and comments stay. They are free discussion around the columns. They block
  nothing.

### 16.4 Questions

A question is a first-class item. It belongs to a slice, it is for one side (product or
engineering), and **an open question blocks agreement on its slice**.

- **Agents** raise questions in the front matter of their file:
  ```yaml
  questions:
    - to: engineering
      ask: What happens if 3DS times out?
  ```
  - The id is a hash of the file path and the text.
  - If the agent removes an open question from its file, the question is withdrawn.
  - At most 3 open questions show for each agent in each slice. The others wait, and the page says
    "2 more queued".
  - When a person has answered a question, a change to the file does not change the question.
  - Agents do not raise questions on an agreed slice.
- **People** raise questions in the page.
- **Suggested answers.** The agent of the side the question is for may write one:
  ```yaml
  answers:
    - question: q-3f2a
      text: The intent stays open for 10 minutes, then the card form shows "try again".
  ```
  The page shows "Suggested by Claude (engineering)" with **Accept** and **Edit**.
- **Only a person closes a question:** Accept on a suggestion, or their own text. Any person on the
  side the question is for may answer.
- **Follow-up.** A person on the asking side may reopen an answered question with a follow-up. The
  follow-up counts in the limit of 3.
- Agent watch wakes the asking agent when its question is answered, and the answering agent when a
  question for its side comes in.

### 16.5 Agree per slice

- A slice can be agreed when it has a product half and an engineering half, and no open questions.
- One product person and one engineering person each give a ✓. The board takes a snapshot of every
  file of the slice.
- Two people of the same side who ✓ at the same time count once: agreement is per side.
- When a file of an agreed slice changes, the slice shows "changed after agreement" and goes back
  to open. Both ✓ are cleared.
- Agree and reject on a single card are gone. To push back, raise a question.

### 16.6 Ship

- The agreed slices, in slice order, are the **milestone**. `board.json` has a `milestone` list.
- "Copy as tickets" makes one markdown ticket per agreed slice: the goal, both halves (from the
  snapshot), and the answered questions.
- Linear sync and PR status come later.

### 16.7 Old boards

No migration. An old board opens in the new layout. Its cards go to Unsorted. Old agreements,
milestones and stories are not shown. The export says so once, in `notes`.

### 16.8 Build order

On one branch, one after the other, because they share the model:

1. **Model and files:** brief, slices, questions, answers, slice agreement, the export.
2. **Page:** the columns, the session bar, questions and answers, "Copy as tickets".
3. **Agent side:** the prompt, the `wait` events (question for my side, answer to my question,
   suggestion accepted, slice agreed, slice changed by the other side), `docs/agents.md`, and a
   demo with two agents, recorded as a video.

### 16.9 Team roles: sales, homework (built on 2026-11-26)

The rules in `how-we-work.md` give the session two more parts. The board now supports them.

**Sales is the customer voice.** Sales is a person side, not a half: a slice still has a product
half and an engineering half.

- A person joins as sales from a browser: by approval (pick "Sales" on the join screen), or with a
  sales invite. A CLI never joins as sales. `setup --side sales`, `watch --side sales` and `join`
  with a sales invite stop with "Sales has no agent yet. Join the board in the browser with a
  sales invite."
- Sales can:
  - write the customer voice of a brief (product can also write it; engineering cannot),
  - ask product or engineering a question, and ask a follow-up on a sales question,
  - comment, and add stickies.
- Sales cannot give a ✓, answer a question, mark the brief ready, or write the brief. Each
  disabled control has a tooltip that tells why.
- A slice is agreed with one product ✓ and one engineering ✓, as before.
- The session bar counts the open sales questions ("1 from sales"). Sales has its own colour
  (purple) and label.
- The export: `brief[frame].customer_voice` (`text`, `by`, `at`, or `null`),
  `session[frame].open_from_sales`, and people with `side: "sales"`.
- The agents: `wait` prints `CUSTOMER VOICE` when the voice changes, and the voice under
  `BRIEF READY`. A sales question for the agent's side prints as `QUESTION`, with "(Sales asks for
  the customer.)".

**Homework.** A question that is still open after the session gets one name.

- Any person can set it, change it, or remove it. The name must be a person on the side that
  answers the question.
- The question shows "Homework: Budi". The session bar shows the count for each name. The person
  sees "You have N homework questions" at the top.
- The homework ends when the question is answered.
- The export: `questions[].homework` (`name`, `by`, `at`, or `null`) and `session[frame].homework`
  (`name`, `count`).

