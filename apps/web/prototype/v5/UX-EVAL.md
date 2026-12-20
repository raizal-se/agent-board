## 1. Overall verdict

The prototype covers the whole agreed journey, and several pieces are already close to the agreements:
- Brief publish acknowledgment
- the Task map delegation conflict check
- Evolution's planned-versus-deployed reconciliation
- focus mode, ⌘K, and scroll restore on back
- the explicit offline banners

The biggest problem is state that doesn't carry across views. After I agreed U12 and generated a Brief, other views kept showing the old state:
- Brief §4/§8 and Workshop's sources still treat U12 as undecided.
- The Task workspace still says OR-4 is blocked.
- The Presentation slide still says "Open decision: U12" next to a "Snapshot up to date" badge.
- The Evolution candidate still says the unit "is not decided".
- Brief generation reports "Brief v3 · Complete", but the Brief still shows v2 and Workshop now offers "Sources for Brief v4".

For a product whose promise is "one shared record", stale state is the most damaging thing it can show. Second come layout collisions in the Feature map and Workshop canvas, and naming, version and back-button patterns that differ from view to view.

## 2. Findings by severity

### Blocker

**B1. Brief generation reports success but no new version appears, and it takes you out of Workshop**
- **View:** Workshop `#workshop/roadmap` → Brief `#brief/v3`.
- **What I did:** "Generate from suggestion".
- **What happened:**
  - A purple "Generating 36%" bar appeared, then the app jumped to `#brief/v3` on its own.
  - The Brief still reads "Working draft for v2" and its version tabs are Working draft / v1 / Compare. There is no v3.
  - The Agents panel says "Generate Brief v3 · Complete".
  - The Plan map eyebrow says "Brief v1 published · v3 draft".
  - Workshop's Brief tab then shows "Sources for Brief V4".
- **Why it matters:** the Workshop/Brief agreements say generating a Brief doesn't change approvals, people can keep collecting while it runs, and versions are explicit and comparable. Here the user can't tell which Brief exists, and the navigation interrupts their collecting.
- **Fix:**
  - Stay in Workshop and show a toast with "Open Brief v3".
  - Actually create v3 in the Brief's version tabs, and keep v2 as the previous draft.
  - Derive the version label from one source so the Plan map eyebrow, Workshop and Agents panel agree.

**B2. Agreeing U12 doesn't reach the other views**
- **Views:** Brief `#brief`, Task workspace `#tasks/OR-4`, Task map card, Workshop, Presentation, Evolution `#evolution/candidate`.
- **What I did:** in Plan map, decided U12 as Product and then confirmed as Theo. The toast said "U12 agreed · OR-4 can proceed".
- **What happened:**
  - **Brief:** §4's illustrated flow still shows "Unit undecided · U12 ! Undecided", and §8 still asks "What does the For-you badge count?".
  - **Task workspace OR-4:** the pill says "Ready to start", but the body says "Task contract · New · needs U12" and "OR-4 stays blocked until U12 is agreed".
  - **Task map card:** "U12 confirmed" and "Theo · New · needs U12" sit on the same card.
  - **Workshop:** the source "Open question · U12" still reads "Unanswered question — carried as uncertainty".
  - **Presentation:** the slide still says "Open decision: U12" while the header badge says "Snapshot up to date".
  - **Evolution candidate:** "badge unit is not decided".
- **Why it matters:** the shared-interactions doc and the Plan map/Task map agreements say a decision updates every view that depends on it, and Presentation must flag when its sources change. Here people would act on outdated facts.
- **Fix:**
  - Every view should read the U12 status from the decision record.
  - Presentation should show "Source changed · U12 agreed → refresh" instead of "up to date".
  - Brief §8 should show "Agreed: each action once (You + Theo)" with a link to the decision.

### Major

**M1. Feature map cards overlap each other** (`#features`)
- At the default 63% zoom:
  - Feature 01's "Case 02" row disappears under Feature 02.
  - Feature 02's step row runs past its card.
  - "Step 07 · Approved again" sits on top of Feature 03.
- Most text is about 7 px at this zoom, and the search placeholder is cut off ("Search features, cases, st").
- **Why it matters:** the Feature map agreement is to verify each journey step against evidence, and that's hard to do when you can't tell which feature a row belongs to.
- **Fix:** lay feature cards out with no overlap (let each card grow to fit its rows), open at Fit with at least 80% zoom, and give the search a fixed width.

**M2. The wrong product's screenshots are used as evidence**
- **Where:**
  - Feature map comparison `#features` → "Compare 'Plan review' label": the v2.6.0 baseline image is the Checkout demo.
  - The Presentation cover slide image is also the Checkout demo.
  - Brief §4: "Screenshots captured on the Checkout demo fixture".
- The v2.7.0 side of the comparison is a "Capture pending" placeholder, yet "Approve v2.7.0 as baseline" is enabled while 2 diffs are open.
- **Why it matters:** CASE.md switched the case to Agent Board, and both the evidence agreements and the Feature map baseline rules require like-for-like captures before a baseline can be replaced.
- **Fix:**
  - Show "No Agent Board capture" rather than another product's screenshot.
  - Disable "Approve as baseline" until both sides have captures and no diffs are open, and say why.

**M3. For you isn't grouped and doesn't update when you finish your part**
- **View:** For you, opened from the header.
- **What happened:**
  - "Needs action" is a flat list of 3 items with no group headings.
  - After I decided U12 as Product, the item stayed in my "Needs action" and the count stayed at 3 until Theo confirmed.
  - Theo's agent's Story proposal never appears in the list.
- **Why it matters:** the shared-interactions agreement says For you groups decisions, reviews, questions and agent requests, and counts actions for the person viewing.
- **Fix:**
  - Add group headings with per-group counts.
  - Once my half of a dual approval is done, move the item to "Following · waiting on Theo".
  - Include pending agent proposals.

**M4. The Plan map pre-selects the agent's recommendation as if it were the human's choice**
- **View:** `#plan/count`, U12 panel.
- **What happened:**
  - The "Each action once" radio is checked before anyone decides.
  - The panel's subtitle reads "· Decided by You (Product), confirmed by Theo (Engineering)" (with a stray leading dot) while the question is still open.
  - After agreement, the "Rejected alternatives (2)" disclosure shows ▶ (collapsed) but lists all three options, including the agreed one. The card type stays "Open question" with an "Agreed" pill, and the C3 card still shows "1 open".
- **Why it matters:** "Agents write, people decide". The Plan map agreement says rejected options are kept, which means the agreed one must not be listed among them.
- **Fix:**
  - Leave the radios empty and tag the agent's option "Recommended by agent" in purple.
  - Phrase the subtitle as a future step ("Needs: You (Product) → Theo (Engineering)").
  - After agreement, change the card type to Decision, list only the 2 rejected options, and recount C3.

**M5. Some agent actions stay enabled while the agent is offline**
- **What I did:** disconnected in the Agents panel.
- **What worked:** Presentation, Workshop and Story show clear offline banners.
- **What didn't:**
  - Brief's "Ask agent" (9 buttons), Workshop's selection-toolbar "Ask AI / Summarize / Investigate", and Story's "Discuss with agent" all stay enabled.
  - Workshop keeps "Generate brief" as the primary button next to "Connect your agent", so two main actions compete.
- **Why it matters:** the agreement for disconnected states is that manual work stays available and agent actions say why they're unavailable.
- **Fix:** show agent actions as disabled with a "Connect agent" tooltip, and while offline make "Connect your agent" the only primary button.

**M6. Opening a Workshop artifact also turns on focus mode, and the viewer has no link of its own**
- **What I did:** opened the roadmap artifact.
- **What happened:**
  - Focus mode came on too, and the "Exit focus" pill covers the viewer's "Close" button.
  - The URL doesn't change, so the open artifact can't be linked to.
  - Escape closes both the viewer and focus mode, and focus lands on the canvas rather than the card I opened.
- **Why it matters:** the shared interactions say clicking a reference opens an overlay, the overlay can be linked to, and closing it returns you to where you were.
- **Fix:** keep focus mode separate from the viewer, give the viewer a route (`#workshop/roadmap/a/<id>`), and return focus to the card that opened it.

**M7. Version names and dates contradict each other**
- **Workshop:** "Changes since Brief v2" refers to an unpublished draft. The versions list reads "Brief v2 · Fri 16:05", "v1 · Thu 11:40".
- **CASE.md:** v1 was published 18 Dec, and the snapshot is "19 Dec 10:42". 19 Dec 2026 is a Saturday.
- **Story:** "Live · v2.7.0 (projected)" pairs "Live" with "projected".
- **Evolution:** shows "Deployed ✓" for Dec 22/23, which is after today.
- **Fix:** use one date format and one source for dates, and use only "Published v1 / Working draft (v2)". Show projected deploys as "Planned · 22 Dec" without the deployed check.

**M8. The Planning scenario shows releases that shouldn't exist yet**
- **Where:** Story in the Planning scenario.
- **What happened:** it offers "v2.7.0 / v2.6.0" tabs, "Read v2.7.0 Version Story" and "Evolution · v2.7.0".
- **Also:** in the same scenario, the Story's call to action is "Decide U12" while the Task map's is "Confirm D07 derivation (OR-1)".
- **Fix:** use the scenario's stage to decide what appears, and have one "next action" source that both views read.

### Minor

**m1. Disabled controls look enabled**
- **Publish dialog:** when disabled, "Publish v2" looks the same as when enabled (same background, opacity 1, pointer cursor).
- **Plan map:** the checked criterion box in the Task workspace looks disabled.
- **Fix:** use a distinct disabled style (reduced contrast, `cursor: not-allowed`) and explain why the control is unavailable.

**m2. Brief reader**
- The side panel showed §8 while I was reading §1, and two chapters looked highlighted at the same time (current and selected).
- "Publish v2" is a prominent primary button while 2 required reviews are still pending.
- Compare says "3 sections differ", but "Changed sections only" is off by default. It also shows "1 questions", plus "Next unresolved" and review progress while in compare mode.
- Reviewer rows wrap badly ("Lena QA / and / release").
- The header scrolls away.

**m3. Task map filters and selection**
- "Blocked" with 0 matches dims every card and shows no "Nothing blocked" message.
- "Mine" highlights OR-1 and OR-4, which are Theo's tasks.
- "Parallel work (1)" opens a panel that says "3 actionable now".
- Cards chosen for delegation stay dimmed by the active filter.
- Delegation offers to "Start 3 separate assignments" on Kai's, Theo's and Lena's tasks from my agent, with no note about whose agent will run each one.

**m4. Lines and colours don't mean the same thing everywhere**
- The agreement is solid lines for confirmed links, dashed for proposals, and purple for agent.
- The Task map uses dashed brown for "waiting" and dashed blue for "partial".
- The Feature map's offline banner is purple, while other views use beige.
- **Fix:** keep dashed lines for proposals only and show waiting with a label or icon. Reserve purple for agent-authored content.

**m5. Some links don't go where their label says**
- Story's "Workshop & Brief" link lands on `#workshop/roadmap`.
- The Plan map's "Brief v1 · Open questions" link points at v1 after a newer draft exists.
- Internal links carry ↗ (external) icons: "Open plan ↗", "Verify in Feature map ↗", "Open ↗" on cards.
- Hovering OR-1 in Evolution shows no preview, which breaks the agreement that hovering a reference shows its title, status and relationship.

**m6. Workshop canvas**
- It opened at 120%, with the inspector covering cards.
- The display-mode buttons are labelled "C / P / E" (screen readers get single letters).
- The floating "1 selected" toolbar covers a proposed finding's sources and actions, and it stays after navigating away.
- Proposed findings hang outside the "Badge evidence" group's boundary.
- Times mix "05:14 PM" with 24-hour format.
- The text reads "1 proposed findings".

**m7. Evolution and Presentation**
- **Evolution:** the candidate page has no visible "rc.1 failed" status in its header (it's only in the banner). Two "Production" deploy rows are told apart only by the word "later".
- **Presentation:** full screen shows both an "Exit focus" pill and "Exit (Esc)". Each outline card shows 6 always-visible buttons (Up / Down / Duplicate / Hide / Lock / Remove).

**m8. Empty scenario**
- Story shows two primary buttons ("Save idea & start Story" and "Open Workshop…").
- "Save idea" is enabled with an empty text box.
- "What happens next", the Task map and the Feature map empty states mention IDs that don't exist yet (U12, D07–D09, OR-1…OR-6).
- Story has no back arrow, while other views do.

**m9. Accessibility basics**
- There are nested `<main>` landmarks: the Brief's article sits inside the app's `main`.
- Task cards are focusable `<article>`s with no role or name.
- Labels on dimmed connections and the "Double-click to open" hint are very low contrast.
- The keyboard focus ring is visible (good).

### Polish

- **Agents panel:** "Disconnect" is styled as the primary green button.
- **Focus mode:** the "Press Esc to exit focus mode" toast lingers after you've exited.
- **Story:** "Simulate missing capture" and the Brief's "Simulate" reviewer control sit among real product controls. Move them into the scenario panel.
- **Story:** "Hide review" and "Close review" do the same thing. The proposal review shows published and proposed text side by side with no highlighting of what changed.
- **Story:** the scroll-spy lags one section behind.
- **⌘K:**
  - Brief appears as a top-level "Workspace", although the agreement keeps it out of primary navigation.
  - Searching "#306" finds only OR-3, not the PR or the release reconciliation.

## 3. Cross-view consistency issues

- **Page title:** Workshop's H1 is "Planning pipeline", while Brief's H1 is the increment title, and Task map, Feature map and Evolution use the view name or release name.
- **Eyebrow and breadcrumb:** they disagree on Brief ("Planning pipeline · Workshop · Brief" vs "Planning pipeline > Brief"). Workshop's eyebrow says "For you increment · v2.7.0".
- **Agent status wording:** "Your agent connected / offline" (Workshop), "Agent connected / No agent · manual work available" (Brief), "Agents •" (header), "Offline · Manual work ready" (empty Story).
- **Connect button:** "Connect" is a quiet link in the Brief, "Connect your agent" is a button in Workshop, and "Connect agent" appears in the panel and banners.
- **Back buttons:**
  - The header arrow is missing when Brief is the first page you land on, and on the empty Story.
  - Task workspace adds its own "← Task map", and the Feature map comparison adds "< Feature map".
  - The header arrow is labelled after the parent view ("Back to Workshop") even when you arrived from somewhere else.
- **Brief in the rail:** it's nested under Workshop on most views but vanishes from the rail on Story, and ⌘K lists it as a top-level workspace.
- **Version and date sources:** v2/v3/v4 and Fri/Thu/19 Dec/17:18 differ between Workshop, Brief, Plan map, Agents and Presentation.
- **Default zoom:** Workshop 120% / 82%, Task map 80–82%, Feature map 63%. Each canvas picks its own and none opens at Fit.
- **Offline banner colour:** beige (Story, Presentation, Workshop) vs purple (Feature map).
- **Line styles:** dashed means a proposal in Workshop and the Plan map, but "waiting" or "partial" in the Task map.
- **↗ icon:** used for in-app navigation in Task map and Task workspace, but not in Story or Evolution.
- **Empty-state layout:** a full page (Story), a small top card (Task map) and a tall card with a page header (Feature map).

## 4. What I couldn't check

- **Narrow viewport:** Browser MCP can't resize the user's tab, so mobile and tablet layouts are untested.
- **Things I didn't try:**
  - Plan map partial agreement, beyond the U12 dual approval.
  - The Task map Delivery view and Phase outcomes.
  - The Feature map Test case view and Import report.
  - Evolution's Verify, Compare and PRs tabs, and the "Simulate GitHub outage" state.
  - Presentation export (.pptx), Branding and the dual-screen presenter.
- **Workshop interactions not tried:** drag, connect, note and screenshot.
- **Brief edit and suggest flows:** I didn't try them, and I didn't complete Publish. I only checked the dialog.
- **Screen reader:** no screen reader pass and no full keyboard-only walk through. I spot-checked Tab order and focus rings only.
- **Loading states:** apart from Brief generation, the prototype resolves instantly, so I saw none.

Session note: I changed simulated state in your tab while testing (U12 decided and confirmed, a finding accepted, the OR-5→OR-6 link confirmed, Brief generation started, the agent disconnected and reconnected). I then switched the scenario back to Delivery, which resets simulated edits, and left the tab on `#brief/count`. No files edited, no servers started, nothing committed; screenshots exist only in the session's tool output.
