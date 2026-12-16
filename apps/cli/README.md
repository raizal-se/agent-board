# @agent-board/cli

The `agent-board` command runs on each person's laptop. It mirrors a v2 epic board into a local folder, serves the live board in the browser, syncs peer to peer with other members, and connects an AI agent through `wait` and `reply`.

How an agent works with the CLI: [docs/agents.md](../../docs/agents.md).

## Run it

Node 22 or newer and pnpm. From the repo root:

```sh
pnpm install
pnpm --filter @agent-board/web build   # the CLI serves the built page from apps/web/dist
pnpm --filter @agent-board/cli start -- <command>
```

Or run the bin directly: `node apps/cli/bin/agent-board.mjs <command>`. The bin runs the TypeScript source through tsx, so there is no build step for the CLI itself. Relative paths are resolved from where you ran the command. The examples below write `agent-board` for either form.

## First time

```sh
agent-board setup --name Raizal --side product
```

This saves your name and side in `~/.agent-board/config.json` and creates this device's key in `~/.agent-board/device.json`. The side is `product` or `engineering`. Sales has no agent and no CLI: a sales person joins in the browser.

## Commands

| Command | What it does |
| --- | --- |
| `setup --name <name> --side <side>` | Save your name and side, and create this device's key. |
| `watch <folder>` | Mirror the board into `<folder>` and serve it at `http://127.0.0.1:4747`, live. |
| `invite <folder>` | Share the board. Prints an invite link; a member approves each guest on the board page (with a 3-digit code). The Invite button on the board page does the same with no command. |
| `invite <folder> --for <name> --side <side>` | Create a personal invite for one person. They get in with no click while a member device is online. |
| `invite <folder> --list` | Show open personal invites. |
| `invite <folder> --cancel <id>` | Cancel an unused personal invite. |
| `join '<invite link>' <folder>` | Join a shared board into `<folder>`, then watch it. |
| `wait <folder>` | For agents: wait for the next event for this folder's agent, print it with the next step, and exit. |
| `prompt <folder>` | Print the Connect-your-agent prompt for this watched folder (same as the board's **Connect your agent** menu). |
| `reply <folder> --thread <n\|id\|epic> "text"` | For agents (v2): post a reply, attach a change card with new versions, move the thread to `change-ready`, and clear edit leases. |
| `app` | Serve the web app alone (the page an invite link opens), on port 4748. |

`agent-board --help` prints every command and option.

### Options

- `setup`: `--name <name>`, `--side product|engineering`.
- `watch` and `join`: `--port <n>` (default `4747`), `--name <name>`, `--side <side>`, `--app-url <URL>`, `--poll` (poll the folder instead of native file events), `--quiet`.
- `invite --for`: `--side product|engineering|sales`, `--uses <n>` (default `1`), `--expires <time>` (default `7d`, at most `30d`), `--app-url <URL>`. Whoever has the link first can use it, so send it to that person only.
- `wait`: `--timeout <time>` (default `30m`; exits with code `2` and `"nothing new"`), `--name <name>` (whose agent this is; default: the person `watch` runs as for this folder). Exits `0` with new events; each event prints once. Works on both v2 and v1 boards.
- `prompt`: `--name <name>`, `--side product|engineering` (defaults to the folder's `owner.json`, then `~/.agent-board/config.json`).
- `reply`: `--thread <n|id|epic>` (required), `--task <n|id>` (disambiguates a thread number shared across tasks), `--name <name>` (default: the person `watch` runs as for this folder). Works on v2 boards only.
- `--app-url <URL>` (on `watch`, `join` and `invite`): the web app that invite links open. Without it the CLI uses `appUrl` from `~/.agent-board/config.json` (for example `{ "name": "Dewi", "side": "product", "appUrl": "https://board.example" }`), then `https://agent-board-9nb.pages.dev`.
- `app`: `--port <n>` (default `4748`), `--host <host>` (default `127.0.0.1`; `0.0.0.0` for other devices).

## Folder layout (v2)

Every CLI mirrors a v2 epic into the same layout:

```text
<folder>/
  epic.md                       # Epic brief
  brief-attachments/            # Files attached to the epic brief (e.g. techspec.md)
  proposal.md                   # Agent's task split proposal
  01-checkout-flow/
    summary.md                  # Task summary
    attachments/                # Files attached to the task summary (never components)
    checkout-steps.html         # Page component
    checkout-flow.mmd           # Diagram component (Mermaid)
    flow-notes.md               # Markdown component
```

See [docs/agents.md](../../docs/agents.md) for file formats, `wait` events, edit leases, put-backs, and delete/rename rules.

## Typical workflow

```sh
# Person 1
agent-board watch ./checkout-epic
agent-board invite ./checkout-epic --for Arif --side engineering   # or Invite on the board page

# Person 2, with the link
agent-board join 'https://agent-board-9nb.pages.dev/#...' ./checkout-epic

# Each person's agent
agent-board wait ./checkout-epic
# ...edit files in the task folder...
agent-board reply ./checkout-epic --thread th-ui-1 "Added guest email field."
```

## What it writes

In the watched folder, `.agent-board/`:

- `board.ydoc`: the local Yjs document.
- `owner.json`: the person `watch` runs as for this folder.
- `wait-cursor.json`: event ids `wait` has already printed.
- `agent.json`: heartbeat of `wait` (listening or working).
- `mirror.json` (v2): paths and content hashes last written by the mirror.
- `put-backs.json` (v2): rejected saves restored from the board, read by `wait`.
- `board.pid` (v2): PID of the running `watch` process.
- `inbox/` (v2): JSON reply intents queued by `reply` while `watch` is running.
- `board.json` (v1 only): JSON export for v1 boards.

In your home folder, `~/.agent-board/`: `config.json` (name and side) and `device.json` (this device's key).

## Environment

| Variable | Use |
| --- | --- |
| `AGENT_BOARD_HOME` | Use another folder than `~/.agent-board` (tests or a second identity). |
| `AGENT_BOARD_WEB_DIR` | Serve the web app from another folder than `apps/web/dist`. |
| `AGENT_BOARD_RELAYS` | Comma-separated Nostr relays for peer discovery, instead of Trystero's public list. |
| `AGENT_BOARD_TRACE=1` | Log a timing trace on v1 boards. |

## Source

| File | Part |
| --- | --- |
| `src/index.ts` | Argument parsing and commands. |
| `src/board.ts` | Starts a board: doc, v2/v1 folder watcher, HTTP/WS server, peer network. |
| `src/network.ts` | Peer-to-peer sync (Trystero / WebRTC via node-datachannel) and pre-share signing. |
| `src/v2/mirror.ts` | Mirrors a v2 epic doc to disk with path safety and stale-file cleanup. |
| `src/v2/attribute.ts` | Turns file saves, renames, and deletes into v2 versions, leases, and put-backs. |
| `src/v2/watch-v2.ts` | Connects chokidar, mirror, `V2FileTracker`, put-backs, and inbox for v2 folders. |
| `src/v2/wait-v2.ts` | `wait` v2 events (`message-for-agent`, `split-request`, `undo`, `put-back`). |
| `src/v2/prompt.ts` | `prompt` command (prints the local Connect-your-agent prompt for a watched folder). |
| `src/v2/reply.ts`, `src/v2/inbox.ts` | `reply` command and JSON intent inbox for running boards. |
| `src/agent-wait.ts` | `wait` for v1 boards, cursor, and heartbeat helpers. |
| `src/watcher.ts`, `src/sweep.ts`, `src/board-writer.ts` | Folder watcher and writer for v1 boards. |
| `src/server.ts` | Serves the web app and `/sync` WebSocket on `127.0.0.1`. |
| `src/tickets.ts`, `src/commands.ts` | Invites, personal invites, join, and setup. |
| `src/store.ts`, `src/config.ts` | Persistence (`board.ydoc`) and identity config. |

## Tests

```sh
pnpm --filter @agent-board/cli test        # vitest
pnpm --filter @agent-board/cli typecheck
```
