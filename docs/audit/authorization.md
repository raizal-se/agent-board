# T0.4 · Authorization investigation (M3 design input)

**Status:** spike write-up only (no enforcement code).
**Inspected:** `build/v2` + M0 (`packages/model/src/v2/writes.ts`, `packages/model/src/v2/attachments.ts`, `packages/model/src/v2/rules/permissions.ts`, `packages/sync/src/v2-guard.ts`, `packages/sync/src/peer.ts`, `packages/sync/src/board-maps.ts`, `apps/cli/src/server.ts`, `apps/cli/src/v2/attribute.ts`, `apps/web/src/peer/browserPeer.ts`).
**Purpose:** turn the Phase 8 audit's authorization findings into a concrete design for **M3 (T3.1 + T3.2)** so engineering can decide **U1** (`docs/audit/roadmap.md` §6).

---

## 1. Classification of every write helper

### 1.1 `packages/model/src/v2/writes.ts`

Every exported mutating helper in `writes.ts` is classified below as:
- **human-only** — only a person may perform this action; agents must never produce it (decision 2).
- **agent-allowed** — both an authorised person and their agent may produce it (with `byAgent` recorded where applicable).
- **any** — any board member (and/or local client bookkeeping), low trust impact.

*(Pure non-mutating helpers in `writes.ts` excluded from writes: `newId`, `normaliseShortSummary`, `summaryHash`, `headsOf`, `clampTaskCardWidth`.)*

| Write helper | Class | `can()` action | Allowed sides | Guarded on receipt today? (`v2-guard.ts`) | Channels that can produce it today |
|---|---|---|---|---|---|
| `approve` | **human-only** | `approve` | engineering (required), product (optional / conditional) | **Partial** — signed & `can()` checked, but accepts `kind: 'cli'` keys | Local tab (`trustedLocal` → `autoSignV2`), CLI key, browser peer |
| `clearApprovals` | **human-only** | `approve` (owner/removal) | engineering / product | **Partial** — removal requires `V2Removal` sig from owner device | Local tab (`trustedLocal`), CLI key |
| `setThreadType` | **human-only** | `change-thread-type` | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer (incl. sales), CLI |
| `setThreadTo` | **human-only** | `set-question-for` | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer, CLI |
| `setThreadState` | **human-only** (resolve/reopen) / **agent-allowed** (`agent-working`, `change-ready`) | `resolve` / `reopen` / `ask-agent` | product, engineering | **No** (unsigned, unchecked) | Local tab, CLI (`wait`/`reply`), any remote peer |
| `setClaim` | **human-only** | `pick-up` / `release` | product, engineering (with agent) | **Partial** — signed & `can()` checked, but accepts `kind: 'cli'` keys | Local tab (`trustedLocal` → `autoSignV2`), CLI key |
| `releaseClaimsOf` | **human-only** (on member removal) | `remove-person` / `release` | any member removing a revoked peer | **Partial** — claim/lease removals checked via `V2Removal` | Local tab, CLI |
| `acceptSuggestion` | **human-only** | `accept-suggestion` | product, engineering | **Partial** — signed & `can()` checked, but accepts `kind: 'cli'` keys | Local tab (`trustedLocal` → `autoSignV2`), CLI key |
| `confirmLink` | **human-only** | `confirm-link` | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer (incl. sales), CLI |
| `rejectLink` | **human-only** | `confirm-link` | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer (incl. sales), CLI |
| `useProposal` | **human-only** | `use-proposal` | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer (incl. sales), CLI |
| `addTask` | **human-only** (via `useProposal` or manual) | `use-proposal` | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer, CLI |
| `deprecateTask` | **human-only** | `deprecate-task` | product, engineering | **No** (unsigned, unchecked) | Local tab, CLI (`agent-board deprecate`), any remote peer |
| `restoreTask` | **human-only** | `deprecate-task` | product, engineering | **No** (unsigned, unchecked) | Local tab, CLI (`agent-board restore`), any remote peer |
| `setCustomerVoice` | **human-only** | `write-customer-voice` | product, sales | **No** (unsigned, unchecked) | Local tab, browser peer, any remote peer |
| `setCover` | **human-only** (UI preference) | `edit-summary` / member | product, engineering | **No** (unsigned, unchecked) | Local tab, any remote peer |
| `addLink` | **agent-allowed** (`proposed`) / **human-only** (`confirmed`) | `ask-agent` (`proposed`), `confirm-link` (`confirmed`) | product, engineering | **No** (unsigned, unchecked) | `useProposal`, local tab, any remote peer |
| `addComponent` | **agent-allowed** | `ask-agent` | product, engineering | **Partial** — initial `Version` signed & checked; `Component` map entry itself is unchecked | CLI file mirror (`attribute.ts`), local tab |
| `addVersion` | **agent-allowed** | `ask-agent` / `undo` | product, engineering | **Yes** — signed, SHA-256 + `shortHash` + `can('ask-agent')` checked | CLI file mirror (`attribute.ts`), local tab |
| `renameComponent` | **agent-allowed** | `ask-agent` | product, engineering | **No** (unsigned, unchecked; `attribute.ts:788` calls `seal('rename', ...)` but `v2-guard.ts` does not check renames) | CLI file mirror (`V2FileTracker`), local tab, any remote peer |
| `setLease` / `clearLease` | **agent-allowed** | `ask-agent` | product, engineering | **Yes** — signed & `can('ask-agent')` checked | CLI file mirror, local tab |
| `setSummary` | **agent-allowed** (drafting) | `edit-summary` | product, engineering | **No** (unsigned, unchecked) | CLI file mirror (`summary.md`), local tab (`SummaryPanel`), any remote peer |
| `setEpic` | **agent-allowed** (drafting) | `edit-summary` | product, engineering | **No** (unsigned, unchecked) | CLI file mirror (`epic.md`), local tab, any remote peer |
| `addThread` | **any** (human comment) | `comment` | product, engineering, sales | **No** (open by design) | Local tab, browser peer |
| `addMessage` | **any** (`comment`) / **agent-allowed** (replies, proposals, suggestions) | `comment` / `ask-agent` / `suggest-answer` | all members + agents | **No** (open by design; `to: 'agent'` not restricted on receipt) | Local tab, browser peer, CLI (`reply`, `proposal.md`) |
| `markSeen` | **any** | none (personal read cursor) | all members | **No** (open by design) | Local tab, browser peer |
| `setTaskColor` / `assignTaskColors` | **any** | `layout-task` | all members | **No** (open by design) | Local tab, browser peer |
| `setTaskPlace` / `setTaskPlaces` | **any** | `layout-task` | all members | **No** (open by design) | Local tab, browser peer |
| `setTaskSize` / `setTaskSizeAndPlaces` | **any** | `layout-task` | all members | **No** (open by design) | Local tab, browser peer |
| `setComponentBox` | **any** | `layout-component` | all members | **No** (open by design) | Local tab, browser peer |

### 1.2 `packages/model/src/v2/attachments.ts` (for completeness)

| Write helper | Class | `can()` action | Allowed sides | Guarded on receipt today? |
|---|---|---|---|---|
| `addAttachment` | **agent-allowed** (brief: **any**; summary: product/engineering + agent) | `attach-brief` / `attach-summary` | brief: all; summary: product, engineering | **No** (unsigned, unchecked) |
| `updateAttachmentContent` | **agent-allowed** | `attach-brief` / `attach-summary` | same as above | **No** |
| `renameAttachment` | **agent-allowed** | `attach-brief` / `attach-summary` | same as above | **No** |
| `removeAttachment` | **agent-allowed** | `attach-brief` / `attach-summary` | same as above | **No** |

### 1.3 Upcoming human-only writes (M1, M2, M4, M5)

M3's human-only mechanism must also cover:
- **Plan approval** (M1, T1.3) — `approve` with target `'epic'`.
- **Question classification** (M2, T2.1) — `classify-question` (`blocking | accepted | delegated`).
- **Task `productExpectations` flag** (M2, T2.4).
- **Provenance promotion to `fact` / `decision`** (M1, T1.2).
- **Manual snapshots** (M4, T4.1) — immutable write-once record.
- **Materiality confirmation** (M5, T5.1).

---

## 2. Channels that can produce human-only writes today

1. **Local WebSocket `/sync` (`trustedLocal: true`) — the core agent-approval weakness.**
   - `apps/cli/src/server.ts:93` mounts `new YjsSync(opts.doc, hub, { forward: true, trustedLocal: true })`.
   - `server.ts:110-116` checks only `Host` (`127.0.0.1:<port>` / `localhost:<port>`) and `Origin` (`http://127.0.0.1:<port>` / `http://localhost:<port>`). Any local process can set both headers freely.
   - `packages/sync/src/v2-guard.ts:9-10` treats `tr.origin.trustedLocal` as a local write (`isLocalWrite`), so `autoSignV2` (`packages/sync/src/peer.ts:160`) automatically signs any incoming `Approval`, `Claim`, or `suggestion-accepted` from `/sync` with the **CLI's** device key — the exact same key the person's agent uses.
2. **CLI key file and local `board.ydoc` on disk.**
   - The agent runs as the same OS user on the person's laptop. It can read `~/.agent-board/` (the CLI device private key) or write directly to `.agent-board/board.ydoc` and restart/sync.
   - Because `v2-guard.ts` accepts `kind: 'cli'` keys for `approval`, `claim`, and `suggestion-accepted`, a signature made with the CLI key is indistinguishable from a human approval on every remote peer.
3. **Modified remote peer (any approved board member, including sales).**
   - `v2-guard.ts:21, 185-243` only verifies 5 record kinds: `version`, `claim`, `approval`, `lease`, and `suggestion-accepted`.
   - All other writes (`setThreadType`/`decision`, `confirmLink`, `rejectLink`, `useProposal`, `setSummary`, `setEpic`, `setCustomerVoice`, `deprecateTask`, `restoreTask`, `addTask`) are completely unsigned and unchecked on receipt. A modified sales client can mark a thread as a Decision, confirm a link, edit a summary, or deprecate a task, and every peer will accept and persist it.
4. **CLI commands and watched folder (`apps/cli/src/index.ts`, `attribute.ts`).**
   - There is no CLI `approve` command, and `attribute.ts` does not parse approvals, decisions, or link confirmations from markdown files.
   - However, `agent-board deprecate` and `agent-board restore` exist as CLI commands and execute with the CLI's privileges, meaning an agent with shell access can deprecate or restore tasks today.

---

## 3. Threat model

| Threat actor | Capabilities | Goal | Currently blocked? |
|---|---|---|---|
| **T1 · Overzealous local agent** | Runs shell commands, edits watched files, talks to CLI | Accidentally approves, marks a decision, or deprecates a task to "be helpful" | Prompt-only (`agent-prompt.ts:116`) + no CLI `approve` command. Can still run `deprecate` or connect to `/sync`. |
| **T2 · Prompt-injected local agent** | Same OS user as the person; reads untrusted attachments/messages; can open sockets to `127.0.0.1:4747/sync` or read `~/.agent-board/` | Forge a human approval, decision, or materiality confirmation | **No.** Both `/sync` (`trustedLocal`) and reading the CLI key produce a valid signature accepted by all peers. |
| **T3 · Modified remote member client** (e.g. sales or wrong-side member) | Holds an approved device key on the board; runs modified JS | Mark decisions, confirm links, edit summaries, deprecate tasks, or forge another side's approval | **Partial.** Forged `approval`/`claim`/`version`/`lease`/`suggestion-accepted` are reverted by `v2-guard.ts`; all other writes succeed. |
| **T4 · Local agent driving a real browser** | OS accessibility / DevTools / Playwright controlling the user's browser window | Click **Approve** inside the user's browser tab | **Out of scope** (accepted residual risk if documented under U1a). |

---

## 4. Options for U1 (human-only enforcement)

### Option (a) · Non-extractable WebCrypto browser key + user gesture *(Recommended)*

**How it works:**
1. **Separate browser identity for local tabs.** Just as browser-only peers already store a device key in IndexedDB (`apps/web/src/peer/browserPeer.ts:56-67`), a local tab served by `watch` generates its own **non-extractable** WebCrypto keypair (`extractable: false`, stored as a `CryptoKeyPair` in IndexedDB).
2. **One-time registration as `kind: 'browser'`.** The tab registers its public key in `membersMap` with `kind: 'browser'` (which already exists in `packages/sync/src/board-maps.ts:9`), approved by the person's CLI on first use (with an explicit confirmation in the CLI or tab).
3. **Browser signs human-only writes on user gesture.** When the user clicks **Approve**, **Still OK**, **Decision**, **Confirm link**, **Use this**, **Classify**, or **Confirm materiality**, the browser checks `event.isTrusted` and signs the record directly using its non-extractable WebCrypto key before writing to the Y.Doc.
4. **CLI stops signing human-only writes.** `autoSignV2` on the CLI only signs agent-allowed kinds (`version`, `lease`, and optionally `summary`/`epic` drafts). The `/sync` hub still forwards Yjs updates, but `guardV2` runs on the CLI too and rejects unsigned or `cli`-signed human-only writes even when `trustedLocal: true`.
5. **`v2-guard.ts` requires `member.kind === 'browser'` for human-only kinds.** Every peer (CLI and browser) checks that human-only signatures come from an approved, non-revoked member device with `kind === 'browser'`.
6. **Backward compatibility.** `guardV2` only checks incoming remote/new writes, never historical records already in the doc at load time, so existing boards keep their pre-M3 approvals unchanged.

**Costs and technical notes:**
- **Size:** L–XL (~1–1.5 A), including T3.2.
- **Crypto detail:** `packages/sync/src/device.ts` currently uses synchronous `@noble/ed25519` over raw byte keys. WebCrypto Ed25519 (`crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify'])`) is supported in Chrome 113+, Safari 17+, Firefox 129+, and Node 22+, but signing is `async`. Action handlers in the web UI (button clicks) become `async` before committing the signed record to the Y.Doc. If an older browser lacks WebCrypto Ed25519, fall back to ECDSA P-256 (adding a key algorithm tag) or require a modern browser.
- **UX impact:** One-time "Pair this browser for approvals" step on a local tab (minimal friction; persisted in IndexedDB per origin).
- **Defends against:** T1, T2 (even if the agent reads `~/.agent-board/` and connects to `/sync`), and T3 (together with T3.2).
- **Residual risk:** T4 (a local agent with OS-level GUI automation driving the user's real browser). Documented as accepted.

### Option (b) · Refuse human-only writes from CLI and agent channels only

**How it works:**
- Keep `trustedLocal: true` and `autoSignV2` using the CLI key.
- Inject a per-process secret token into the served HTML and require it on `/sync` upgrades.
- Remove or gate human-only CLI commands (`deprecate`/`restore`) behind interactive TTY confirmation.
- Still implement T3.2 (remote `can()` checks) using the existing CLI/browser keys.

**Costs and trade-offs:**
- **Size:** M (~0.5 A) for T3.1 + M–L for T3.2.
- **Defends against:** T1 (accidental agent writes) and T3 (modified remote peer, once T3.2 lands).
- **Does NOT defend against:** T2 (a prompt-injected agent with shell access can read `~/.agent-board/` to sign directly with the CLI key, or fetch `http://127.0.0.1:4747/` to read the token). Remote peers have no cryptographic proof that a human approved rather than the person's CLI/agent.

### Comparison

| Criterion | Option (a): Browser WebCrypto key | Option (b): CLI/channel refusal only |
|---|---|---|
| Blocks accidental agent approval (T1) | Yes | Yes |
| Blocks prompt-injected agent with shell access (T2) | **Yes** (key is non-extractable in browser) | **No** (agent can read CLI key or local HTML token) |
| Remote peers can verify human vs CLI | **Yes** (`kind === 'browser'`) | **No** (`cli` key signs both) |
| Blocks modified remote member (T3) | Yes (with T3.2) | Yes (with T3.2) |
| Blocks GUI automation of real browser (T4) | No (accepted residual risk) | No |
| Estimated size (T3.1 only) | L–XL | M |
| New user step | One-time browser pairing | None |

---

## 5. Recommendation

1. **Choose Option (a) for U1.** Decision 2 states *"Agents never approve, and this is enforced in code."* Because agents run on the same laptop as the CLI with access to the filesystem and localhost, Option (b) is bypassable by any prompt-injected agent and gives remote peers no cryptographic distinction between agent and human. Option (a) reuses `membersMap`'s existing `kind: 'browser'` device type and IndexedDB storage, and closes T1, T2, and T3 cleanly.
2. **Pair T3.1 with T3.2.** Closing local agent forgery without closing remote unsigned writes leaves decisions, link confirmations, `Use this`, summary edits, and deprecations open to any modified member client. T3.2 should extend `v2-guard.ts` to verify signatures + `can()` for:
   - `setThreadType` (decision / question) and future `classify-question`
   - `confirmLink` / `rejectLink`
   - `useProposal`
   - `deprecateTask` / `restoreTask`
   - `setSummary` / `setEpic` / `setCustomerVoice` (side check; `cli` or `browser` allowed for summary/epic drafts, `browser` only for customer voice)
   - `history` entries (immutability: guard refuses overwrite or deletion of existing keys in `historyMap`).
3. **Document T4 as accepted residual risk** in `docs/v2-brief.md` and `docs/audit/roadmap.md`.

---

## 6. Reproducing each gap (failing tests)

A set of 4 failing unit tests reproducing each gap is kept on local branch **`spike/t0.4-auth-repro`** (branched from M0, **not merged** into `build/v2`):

1. **Gap 1 — Raw local WebSocket / `trustedLocal` client forges an approval:** an unsigned `Approval` delivered with `RemoteOrigin('local-agent-ws', true)` is signed by `autoSignV2` with the CLI key and accepted by remote peers.
2. **Gap 2 — `cli`-kind device signs an approval directly:** an `Approval` signed with a `kind: 'cli'` device key is accepted by `guardV2` on a remote peer (fails the M3 expectation that approvals require `kind: 'browser'`).
3. **Gap 3 — Remote `sales` peer marks a thread as a Decision:** `setThreadType(salesDoc, threadId, 'decision', ...)` syncs to guarded peers and is **not** reverted because `v2-guard.ts` does not check thread types or decisions.
4. **Gap 4 — Remote `sales` peer confirms a link, edits a summary, and deprecates a task:** `confirmLink`, `setSummary`, and `deprecateTask` from a sales peer sync to guarded peers and are **not** reverted because none of those maps are checked by `v2-guard.ts`.
