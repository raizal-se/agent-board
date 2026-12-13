# @agent-board/cli

The `agent-board` command. It runs on each person's laptop. It watches a folder, shows it as a live
board in the browser, shares the board with other people peer to peer, and lets an agent take part
through `wait`.

How the CLI fits the whole design: [docs/design.md](../../docs/design.md), section 10. How an agent
uses it: [docs/agents.md](../../docs/agents.md).

## Run it

Node 22 or newer and pnpm. From the repo root:

```sh
pnpm install
pnpm --filter @agent-board/web build   # the CLI serves the built page from apps/web/dist
pnpm --filter @agent-board/cli start -- <command>
```

Or call the bin directly: `node apps/cli/bin/agent-board.mjs <command>`. The bin runs the
TypeScript source through tsx, so there is no build step for the CLI itself. A relative folder is
read from where you typed the command, also through `pnpm`. The examples below write
`agent-board` for either form.

## First time

```sh
agent-board setup --name Raizal --side product
```

This saves your name and side in `~/.agent-board/config.json` and makes this device's key. The side
is `product` or `engineering`. Sales has no agent and no CLI: a sales person joins in the browser.

## Commands

| Command | What it does |
| --- | --- |
| `setup --name <name> --side <side>` | Save your name and side, and make this device's key. |
| `watch <folder>` | Show the folder as a board at `http://127.0.0.1:4747`, live. |
| `invite <folder> --app-url <URL>` | Share the board. Prints a link; a member approves each guest on the board page. |
| `invite <folder> --for <name> --side <side>` | A personal invite for one person. They get in with no click while a member device is online. |
| `invite <folder> --list` | The personal invites that are still open. |
| `invite <folder> --cancel <id>` | Cancel a personal invite before it is used. |
| `join '<invite link>' <folder>` | Join a shared board into the folder, then watch it. |
| `wait <folder>` | For agents: wait for the next event for this folder's agent, print it with the next step, and exit. |
| `app` | Serve the web app alone (the page an invite link opens), on port 4748. |

`agent-board --help` prints every option.

### Options

- `watch` and `join`: `--port <n>` (default 4747), `--name`, `--side`, `--app-url <URL>`, `--poll`
  (poll the folder instead of native file events), `--quiet`.
- `invite --for`: `--side product|engineering|sales`, `--uses <n>` (default 1), `--expires <time>`
  (default `7d`, at most `30d`). Whoever has the link first can use it, so send it to that person
  only.
- `wait`: `--timeout <time>` (default `30m`; exits with code 2 and "nothing new"), `--name <name>`
  (whose agent this is; default: the person `watch` runs as for this folder). It exits 0 with the
  events. Each event is printed once.
- `app`: `--port <n>` (default 4748), `--host <host>` (default `127.0.0.1`; `0.0.0.0` for other
  devices).

## A typical session

```sh
# You
agent-board watch ./checkout-feature
agent-board invite ./checkout-feature --for Budi --side engineering --app-url https://board.example

# Budi, with the link you sent
agent-board join 'https://board.example/#…' ./checkout-feature

# Each person's agent, in a loop
agent-board wait ./checkout-feature
```

The agent only writes files in the folder and reads `.agent-board/board.json`. It never edits the
board directly.

## What it writes

In the watched folder, `.agent-board/`:

- `board.json`: the board as JSON, for agents.
- `owner.json`: the person `watch` runs as for this folder.
- `wait-cursor.json`: the events `wait` already printed.
- `agent.json`: the heartbeat of `wait`, so the board shows "agent listening" or "agent working".

In your home folder, `~/.agent-board/`: `config.json` (name and side) and `device.json` (this
device's key).

## Environment

| Variable | Use |
| --- | --- |
| `AGENT_BOARD_HOME` | Use another folder than `~/.agent-board` (tests, a second identity). |
| `AGENT_BOARD_WEB_DIR` | Serve the web app from another folder than `apps/web/dist`. |
| `AGENT_BOARD_RELAYS` | Comma-separated Nostr relays for peer discovery, instead of Trystero's public list. |
| `AGENT_BOARD_TRACE=1` | Log a timing trace: file events, doc updates per second, event-loop stalls. |

## Source

| File | Part |
| --- | --- |
| `src/index.ts` | Argument parsing and the commands. |
| `src/board.ts` | Starts a board: doc, folder watcher, server, network. |
| `src/watcher.ts`, `src/sweep.ts` | File events, and a sweep that finds saves the OS reports late. |
| `src/board-writer.ts` | Files to blocks, links to edges. |
| `src/server.ts` | Serves the web app and the `/sync` websocket on 127.0.0.1. |
| `src/network.ts` | Peer to peer: Trystero, WebRTC through node-datachannel. |
| `src/tickets.ts`, `src/commands.ts` | Invites, personal invites, join, setup. |
| `src/agent-wait.ts` | `wait`: the events for an agent and the next step to take. |
| `src/store.ts` | Saves the doc and writes `board.json`. |
| `src/config.ts` | Name, side and the config folder. |

## Tests

```sh
pnpm --filter @agent-board/cli test        # vitest
pnpm --filter @agent-board/cli typecheck
```
