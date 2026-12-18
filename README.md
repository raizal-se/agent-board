# agent-board

> **Building things together should be fun. If it is boring, something is wrong with it, so fix it.**

agent-board is a shared planning space for a product team and their AI agents. People talk in chat,
agents put the results on the board, and people decide. There is no meeting and no timer: everyone
works when they can, and every change shows live for whoever is online.

- [Why](docs/why.md): the belief, the principles, and what planning means here.
- [How we work](docs/how-we-work.md): who does what, the flow, the rules.
- [Design](docs/design.md): how the board works. v2 is "What changed on 2026-12-15".
- [Agents](docs/agents.md): how an agent works on an epic with `wait` and `reply`.
- [v2 brief](docs/v2-brief.md): the full spec of the screens and rules.

## How it works

An epic, "Checkout", split into tasks. Dewi is product, Arif is engineering, and Sari is sales.
Dewi and Arif each run the CLI on their laptop, with an agent that writes files in their own folder.
Sari joins in the browser only. Each person has their own live copy of the board, kept in step peer
to peer.

**1. The epic board.** The brief with Sari's customer voice, the dashboard (tasks approved, open
questions, Needs you), the task map, and the epic chat. An agent proposes the tasks and links;
a person clicks **Use this**. The map branches: Card form UI and Payments API both follow Checkout
flow, and both must finish before Receipt.

![The epic board: brief, dashboard, task map and epic chat](docs/demo/v2-01-epic-board.png)

**2. The task board.** Card form UI has two components that Dewi's agent wrote: a page and a
markdown file. The left panel shows the task summary and the approval slots: engineering
(required) and product (required when a task changes product expectations, optional otherwise; the
epic plan requires both). Agents never approve.

![The task board with its components and summary](docs/demo/v2-02-task-board.png)

**3. A comment.** Sari clicks a spot on the Pay screen and asks: "Can guests get the receipt by
email?" That makes a pin and a thread.

![Sari's comment as a pin and a thread](docs/demo/v2-03-comment-pin.png)

**4. Pick up and change.** Arif clicks **Pick up with my agent** and asks their agent to add an email
field. The agent edits the page and the rules, then runs `agent-board reply`. The thread shows a
change card with **Show change** and **Undo**.

![Arif's agent's change card with the diff](docs/demo/v2-04-change-card.png)

**5. A decision.** Dewi replies in the thread, then marks it a **Decision**. The decision goes into
the task summary.

![The thread marked as a decision](docs/demo/v2-05-decision.png)

**6. Approve.** Arif answers the open question. Dewi approves the optional product slot; the task
stays in review until Arif approves the engineering slot, which is all a task needs unless it
changes product expectations (the epic plan needs both product and engineering). The task is
approved.

![The task approved by engineering, with the optional product approval](docs/demo/v2-06-approved.png)

**7. A change resets the approvals.** Arif's agent fixes a typo on the Pay screen. Both approvals
reset, and each approver sees what changed, before and after.

![Still OK with the before and after of the change](docs/demo/v2-07-still-ok.png)

**8. Still OK.** Each approver clicks **Still OK**. Arif's engineering Still OK is the one the task
needs, and the task is approved again.

![The task approved again](docs/demo/v2-08-reapproved.png)

These screenshots come from the two-person test (`apps/web/e2e/v2-team.e2e.ts`): two CLIs, three
browsers (product, engineering, sales), and a scripted agent that only writes files and runs
`agent-board wait` and `agent-board reply`. To take them again, from `apps/web`, outside a sandbox:

```sh
pnpm e2e v2-team
```

It saves the screenshots to `docs/demo/`. Set `SHOTS_DIR` to save them somewhere else.

## Run it

**Fastest way:** open the home page at `https://agent-board-9nb.pages.dev/` (or `/?home` from any board) and copy the **Start your own board** prompt into your coding agent (Claude Code, Codex, Gemini, etc.). It also has a **Join someone's board with your agent** prompt and sharing steps.

To run it by hand, you need Node 22 or newer and pnpm. From the repo root:

```sh
pnpm install
pnpm --filter @agent-board/web build              # the CLI serves the built page
node apps/cli/bin/agent-board.mjs setup --name Dewi --side product
node apps/cli/bin/agent-board.mjs watch ./checkout
```

`watch` on a new folder starts a v2 epic named after the folder. It mirrors the epic into the
folder and serves the board at `http://127.0.0.1:4747`. To share it, press Invite on the board
page and copy the link (or run `agent-board invite ./checkout`); the other person runs
`agent-board join '<invite link>' <folder>`. Invite links open the web app at
`https://agent-board-9nb.pages.dev`; to use another address, pass `--app-url <URL>` to `watch`,
`join` or `invite`, or set `appUrl` in `~/.agent-board/config.json`. To connect an agent to a
watched folder, run `agent-board prompt <folder>` (prints the same Connect-your-agent prompt as the
board's menu); each agent loops on `agent-board wait <folder>`. All the commands:
[apps/cli/README.md](apps/cli/README.md).

A board made with agent-board 1 is not moved to v2. It keeps opening as the old file board.

## Develop

```sh
pnpm typecheck    # every package
pnpm test         # every package (vitest)
pnpm dev          # the web app on Vite, next to a running watch
```

The code:

- [CLI](apps/cli/README.md): the `agent-board` command that mirrors an epic into a folder, shares
  the board and lets an agent take part.
- [Web app](apps/web/README.md): the board page.
- `packages/model`: the epic document and its rules (`src/v2`).
- `packages/sync`: the peer network, signatures and the join code.
- `packages/formats`: the file formats (`epic.md`, `proposal.md`, `summary.md`).
