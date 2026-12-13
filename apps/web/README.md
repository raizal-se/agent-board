# @agent-board/web

The board page. A React app on an [Excalidraw](https://github.com/excalidraw/excalidraw) canvas.
The Yjs doc is the source of truth; Excalidraw is only the view.

The page runs in one of two ways:

- **Served by the CLI** (`agent-board watch <folder>`). The page talks to the CLI over the `/sync`
  websocket on `127.0.0.1`, and the CLI keeps the folder and the board in step.
- **Opened from an invite link** (`<app URL>/#<board>.<secret>.<root>`). The browser is a peer of
  the board by itself, through Trystero and WebRTC. This is how a guest with no CLI joins, and the
  only way sales joins.

How the board works: [docs/design.md](../../docs/design.md). The planning flow is section 16.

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
| `src/App.tsx` | The board page. |
| `src/canvas/` | The Excalidraw canvas and the bridge between the Yjs doc and the scene (`sync.ts`, `writeBack.ts`). |
| `src/board/` | The connection to the CLI, actions, and the layout of the flow (brief, slices, questions). |
| `src/blocks/` | Markdown and HTML blocks, comment threads, dialogs, the full and compare views. |
| `src/peer/` | The browser as a peer: the join screen, the shared bar, approval of guests. |
| `src/PhoneStrip.tsx` | The layout on a phone. |

## Tests

```sh
pnpm --filter @agent-board/web test        # vitest, unit tests next to the source
pnpm --filter @agent-board/web typecheck
pnpm --filter @agent-board/web e2e         # Playwright
```

The end-to-end tests in `e2e/` build the page once, then drive it through the real CLI on a temp
folder. Chromium does not start inside a sandbox, so run them outside one. To run one file, pass its
name, for example `pnpm --filter @agent-board/web e2e flow`.

The demos record the planning flow as video, with scripted agents that use only files and `wait`:

- `demo.e2e.ts`: two people (product and engineering) and their two agents.
- `demo-team.e2e.ts`: three browsers (product, engineering, sales), with the customer voice,
  homework, the agreement and "Copy as tickets".

With `SHOTS_DIR` set, the team demo also saves a screenshot of each step. The ones in
`docs/demo/` and the root README come from `SHOTS_DIR=$PWD/../../docs/demo pnpm e2e demo-team`.
