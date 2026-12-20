# v3 Build Evaluation — Gemini 4 Neon

Overall, `apps/web/prototype/v3/` is a clean, faithful build: `rules.test.mjs` passes 16/16, `blockedBy`/`waitingOn`/`devAssert` are solid, and desktop **For you**, **Plan** and **Progress** read calmly with clear next steps. Below are four **MUST FIX** defects (caught from the code and desktop screenshots; excluding the known 390px `For you` layout break) and five **SHOULD FIX** polish items.

---

## MUST FIX

### 1. `.zero` CSS collision breaks header buttons and `For you 0` badge (UI/UX)
- **Where:** `styles.css:398`; visible in `d-empty-You-plan.png`, `d-planning-Theo-for-you.png`, `d-planning-You-plan.png`.
- **Problem:** `.zero` (meant for `<p class="zero">` in `for-you.js:136`) overrides `.eb.zero` (`0 done`, `0 at risk`) and `.badge.zero` (`0`), injecting `padding: 14px 16px`, `margin-bottom: 10px` and `17px` type. In Empty and Planning, header buttons balloon out of the 60px top bar and the `0` badge overflows its pill.
- **Exact change:** Scope `styles.css:398–400` to `p.zero` (or rename the empty-state class to `.fy-zero`).

### 2. Duplicate panel and duplicate DOM IDs when opening `#U12` on `For you` (UI/UX · WCAG 2.2 AA)
- **Where:** `sheet.js:154`, `shell.js:201–215, 282`; visible in `d-delivery-You-U12sheet.png`.
- **Problem:** Opening `#U12` while `U12` is selected in `For you` renders the entire `U12` form twice side-by-side (detail pane + right sheet), duplicating `id="opt-U12-*"` and `name="choice-U12"`. Clicking a `<label for="opt-U12-action">` inside the sheet toggles the *middle* pane's radio, and arrow-key radio navigation breaks across both panels.
- **Exact change:** On desktop `For you`, if `openSheet(id)` targets an item already listed in `Needs you`, select that row instead of opening a second copy (or hide `.fy-detail` when the sheet shows the same target). Also prefix radio `id`/`name` in `sheet.js:154` with a panel scope (`fy-` vs `sheet-`), matching `chatBar`.

### 3. `"On track"` can never appear (Fidelity · Principles)
- **Where:** `rules.js:514–517`, `shell.js:139`, `progress.js:18, 89`; visible in `d-planning-You-plan.png` and `d-empty-You-plan.png`.
- **Problem:** Violates `v3-decisions.md` §1 #8 / §3 and `contracts-and-health-proposal.md` §4 (*"When the [At risk] list is empty, it reads On track"*). When `risk.count === 0`, the header still prints `⚠ 0 at risk` and Progress prints `⚠ At risk 0 · Nothing at risk`. Worse, `rules.js:514` unconditionally appends `'outcome: no usability run yet'`, so `epicLine().worst` can never equal `'On track'`.
- **Exact change:** When a plan exists and `line.risk.count === 0`, render the third Epic line slot as `✓ On track` (green `ok` tone) in `shell.js:139` and `progress.js:89`, while keeping `Unknown` separate so unmeasured outcomes stay honest.

### 4. Focus drops to `document.body` and receipt is invisible when acting outside `For you` (Principles · WCAG 2.2 AA)
- **Where:** `store.js:583`, `shell.js:257–265`.
- **Problem:** `PRODUCT.md` requires *"focus that never drops to the page body"* and §10 requires *"every §3 action with a receipt"*. `perform()` sets `ui.focusKey = 'receipt-N'`, which only renders inside `For you`. Acting from `Plan` (`Agree as Product`, inline `Still OK`) or inside an Item sheet destroys the clicked button, finds no `[data-key="receipt-N"]`, drops focus to `<body>`, and shows no visible receipt.
- **Exact change:** In `shell.js:render()`, if `focusKey` finds no element, focus `[data-key="sheet-title"]` (if a sheet is open) or `#panel`'s first heading/status container. Render a compact inline receipt banner in `Plan` and open sheets when acting outside `For you`.

---

## SHOULD FIX

1. **Surface criteria met in the desktop header (`shell.js:137` · *Outcomes over outputs*):** `d-delivery-You-for-you.png` shows `✓ 3/6 done`, hiding criteria progress until you open Progress. Change to `3/6 tasks · 2/4 met` when criteria exist.
2. **Self-edit contract bug (`store.js:279` · Logic):** If `You` edits `OR-5` and checks *Users affected*, `t.contract.signed[by]` is `undefined`, so `You` gets asked `Still OK` on your own edit. Change `t.contract.signed[by] != null` to `R.contractSigners(s, t).includes(by)`.
3. **Missing action verb on `rc.1` catch-up line (`rules.js:411` · `PRODUCT.md` #3):** `d-delivery-You-for-you.png` shows `→ Lena` beside `→ Kai decides`. Use `verb([r.owner], 'decides', 'decide')` for all risk kinds.
4. **Duplicate `History >` link on desktop `Plan` (`plan.js:32, 159` · UI/UX):** `d-delivery-You-plan.png` shows `History >` both top-right and in the footer. Remove one.
5. **Drop `role="tooltip"` on always-visible inline reasons (`shell.js:101` · Accessibility):** Inline reasons (`Choose an option first`) are always visible in product views; keep `aria-describedby` without `role="tooltip"` except in the Demo tooltip context.

---

## Verdict

**FIX MUST ITEMS**

## Verification

Verified against the updated code, `node apps/web/prototype/v3/rules.test.mjs` (**27/27 passing**), and the refreshed desktop and 390px phone screenshots:

- **MUST 1 (`.zero` collision):** **Resolved.** Renamed to `.fy-zero` (`styles.css:400`). Confirmed in `d-empty-You-plan.png`, `d-planning-Theo-for-you.png` and `d-planning-You-plan.png`: header chips and the `For you 0` badge align cleanly.
- **MUST 2 (Duplicate panel and DOM IDs):** **Resolved.** Confirmed in `d-delivery-You-U12sheet.png`: `For you` defers to the open right sheet (`"Open in the panel on the right"`) rather than duplicating controls, and form/radio IDs are panel-scoped (`fy-`, `sheet-`).
- **MUST 3 (`"On track"` never appears):** **Resolved.** Confirmed in `d-planning-You-plan.png`, `d-planning-Theo-for-you.png` and `rules.test.mjs` (`N3`): `✓ On track` appears in the header and Progress when a plan has zero risks, while `Unknown` stays separate. Keeping the phone worst-line chip matches `v3-decisions.md`.
- **MUST 4 (Focus drop and missing receipts outside `For you`):** **Resolved.** Verified in `shell.js:105–110, 267–283`, `progress.js:103` and `sheet.js:513`: `receiptBanner` renders and focuses receipts inline in `Plan`, `Progress` and sheets, with a sheet-title / panel-heading fallback so focus never drops to `document.body`.
- **SHOULD items & regressions:** SHOULD 2–5 are fixed (confirmed `→ Lena decides` in `d-delivery-You-for-you.png`, single `History` link in `d-planning-You-plan.png`, `N-S2`/`N-S3` passing); rejecting SHOULD 1 to match the record's `"3/6 done"` header is acceptable. No regressions found, and the refreshed 390px phone screens (`m-delivery-You-for-you.png`, `m-planning-Theo-for-you.png`) are clean and readable.

### Final verdict
**SHIP-READY**
