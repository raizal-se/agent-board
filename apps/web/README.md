# @agent-board/web

The board page. A React app with two [Excalidraw](https://github.com/excalidraw/excalidraw)
canvases: the epic's task map, and one board per task. The Yjs document is the source of truth;
Excalidraw is only the view. All rules (who can do what, claims, task status, approvals, Needs you)
come from `packages/model/src/v2/rules`.

The page runs in one of two ways:

- **Served by the CLI** (`agent-board watch <folder>`). The page talks to the CLI over the `/sync`
  websocket on `127.0.0.1`, and the CLI keeps the folder and the board in step.
- **Opened from an invite link** (`<app URL>/#<board>.<secret>.<root>`). The browser is a peer of
  the board by itself, through Trystero and WebRTC. This is how a person with no CLI joins, and the
  only way sales joins. Both screens show the same 3-digit code, so a member can check who is
  asking to join.

A document with `meta.schema = 2` opens as a v2 epic. A board made with agent-board 1 is not moved
to v2: it keeps opening as the old file board.

How the board works: [docs/design.md](../../docs/design.md), "What changed on 2026-12-15", and the
spec in [docs/v2-brief.md](../../docs/v2-brief.md).

## The screens

In the order a person meets them (screenshots from `e2e/v2-team.e2e.ts`):

1. **Epic board:** brief and customer voice, dashboard with Needs you and live activity, the task
   map, and the epic chat with its To picker.
   ![Epic board](../../docs/demo/v2-01-epic-board.png)
2. **Task board:** the components with their author chips, the pins, and the right panel with the
   summary and the approval slots.
   ![Task board](../../docs/demo/v2-02-task-board.png)
3. **A comment:** a click on a component makes a pin and opens the thread panel. The composer at the bottom of the right Threads panel starts a thread about the whole task, with no pin; the list labels it "Task".
   ![Comment pin](../../docs/demo/v2-03-comment-pin.png)
4. **Change card:** the agent's reply lists the changed components, with **Show change** and
   **Undo**.
   ![Change card](../../docs/demo/v2-04-change-card.png)
5. **Decision:** the thread marked as a decision, added to the task summary.
   ![Decision](../../docs/demo/v2-05-decision.png)
6. **Approved:** one engineering approval (a product approval is optional; here Dewi gave one too).
   ![Approved](../../docs/demo/v2-06-approved.png)
7. **Still OK:** after a change, each approver sees before and after.
   ![Still OK](../../docs/demo/v2-07-still-ok.png)
8. **Approved again** after Still OK.
   ![Approved again](../../docs/demo/v2-08-reapproved.png)

## Develop

Node 22 or newer and pnpm. From the repo root:

```sh
pnpm install
agent-board watch ./some-folder   # in one terminal (see apps/cli/README.md)
pnpm dev                          # in another: Vite on http://127.0.0.1:5173
```

Vite forwards `/sync` to the CLI on port 4747, so the dev page shows the board of the running
`watch`. Without a running `watch`, the page shows the "no board" screen, or joins the last invite
this browser opened.

## Build

```sh
pnpm --filter @agent-board/web build
```

The build goes to `dist/`. It includes Excalidraw's fonts, so the page loads nothing from outside,
and a `.br` and `.gz` copy of each text file, which the CLI serves as they are. The CLI serves
`dist/` for `watch`, and `agent-board app` serves it alone for invite links. Any static host works
too.

## Source

| Folder | Part |
| --- | --- |
| `src/main.tsx` | Start-up: served by the CLI, an invite link, or no board. |
| `src/App.tsx` | Opens a v2 epic, or the old file board for a v1 board. |
| `src/v2/state.ts` | `useEpic(doc)`: the epic as a plain snapshot, read again after each change. |
| `src/v2/EpicApp.tsx` | The v2 app: switches between the epic board and a task board. |
| `src/v2/epic/` | Epic board: top bar, brief, dashboard, Needs you, task map, order strip, epic chat, proposal card. |
| `src/v2/task/` | Task board: canvas with components (HTML, Mermaid, markdown), summary and approval slots, Still OK. |
| `src/v2/thread/` | Pins, the thread panel, the task-level thread composer, pick up and release, the change card, the decision box. |
| `src/blocks/` | The HTML and markdown renderers the components reuse. |
| `src/canvas/` | Excalidraw helpers both canvases use (elements, fit, activation). |
| `src/board/connection.ts` | The connection to the CLI or to the peers. |
| `src/peer/` | The browser as a peer: the join screen with the 3-digit code, the shared bar, letting guests in. |

## Tests

```sh
pnpm --filter @agent-board/web test        # vitest, unit tests next to the source
pnpm --filter @agent-board/web typecheck
pnpm --filter @agent-board/web e2e         # Playwright
```

The end-to-end tests in `e2e/` build the page once, then drive it through the real CLI on a temp
folder. Chromium does not start inside a sandbox, so run them outside one. To run one file, pass its
name, for example `pnpm --filter @agent-board/web e2e v2-team`.

`v2-team.e2e.ts` is the two-person test: two CLIs (product and engineering), a sales browser, and a
scripted agent that only writes files and runs `wait` and `reply`. It saves the screenshots above to
`docs/demo/` (set `SHOTS_DIR` to save them elsewhere).
