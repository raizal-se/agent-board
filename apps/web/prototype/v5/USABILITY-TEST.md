# Agent Board prototype: ease-of-use test

The same 5 tasks are used for the agent walkthrough and for sessions with people, so the results can be compared.

## How to run a session (people)

- **Who:** 3–5 people who haven't seen the prototype. At least one engineer and one person from product or design.
- **Setup:** open `http://127.0.0.1:4763/parallel/#story`, or the deployed URL, in the **Delivery** scenario. Switching scenario resets the tab, so do that between participants.
- **Time:** about 30 minutes per person.
- **Script:**
  1. Say: "We're testing the prototype, not you. Please think aloud. I can't help during a task."
  2. Read one task card. Start a timer, and stop it when they say "done" or give up.
  3. Don't explain anything until all 5 tasks are finished.
- **After each task, ask the Single Ease Question (SEQ):** "Overall, how easy or difficult was this task?" 1 = very difficult … 7 = very easy.
- **What to record per task:**
  - Success: yes, partly, or no, judged against the criteria below.
  - Time.
  - Wrong turns: the views they opened that didn't help.
  - Their SEQ score.
  - Any quote that explains a low score.
- **At the end, ask:**
  1. "Describe Agent Board to a colleague in one sentence."
  2. "What was the most confusing moment?"

**Reading the SEQ:** the average across many products is about 5.5. A task averaging below 5 needs attention, and below 4 is a blocker.

## Tasks

The participant sees only the task card, not the criteria.

### T1. Find what needs you
> You're Kai, an engineer who just joined the "Planning pipeline" work. Find everything that is waiting on you and say which one you'd do first.

**Success:**
- They open **For you**.
- They name the open items by group: decisions, reviews, and agent requests.
- They choose one item and say why.

**Partly:** they find the items through other views and never use For you.

### T2. Get a decision made
> The team can't agree what the "For you" badge number should count. As the product lead, make that decision and get Engineering to confirm it.

**Success:**
- They reach the U12 question in the Plan map.
- They choose an option, decide as Product, and confirm as Theo.
- They can say what changed afterwards: for example, OR-4 is no longer blocked, or the item moved to Done.

### T3. Turn notes into a new Brief draft
> The team collected sources in Workshop. Create a new Brief draft from them, then find what changed compared with the published Brief.

**Success:**
- They generate the draft from Workshop.
- They open the new draft.
- They use Compare, or name at least 2 changed sections.

### T4. Who can work on what right now
> Can the task that makes the badge count correctly (OR-4) start today? Who could work in parallel with it?

**Success:**
- They say whether OR-4 is blocked and give the reason.
- They name at least one task that can run in parallel.

### T5. Is the release safe to ship
> You're Lena from QA. What is live in production right now, and can the release candidate go out?

**Success:**
- They say v2.7.0 is live, deployed 19 Dec.
- They say rc.1 failed and can't go out as is.
- They point to the cause or the next step.

## Scoring

- **Per task:** report the success rate, median time, median SEQ, and the top issue.
- **Overall ease out of 10:** (mean SEQ − 1) / 6 × 10, quoted together with the success rate. It's meaningful only from people; an agent's numbers are used only to compare rounds.

## Results

| Round | Who | T1 | T2 | T3 | T4 | T5 | Overall |
|---|---|---|---|---|---|---|---|
| 1 · 19 Dec | Agent walkthrough (fresh Opus, no docs) | 3 · partly | 5 · yes | 4 · yes | 5 · partly | 6 · yes | 6.0 / 10 (agent; compare rounds only) |
| 2 · 19 Dec (build r2) | Agent walkthrough (new fresh Opus) | 5 · yes | 5 · yes | 4 · yes | 6 · yes | 4 · yes | 6.3 / 10 (agent; compare rounds only) |

### Round 1 issues (agent walkthrough)

- **T1:** you can't view the app as another person. For you is always the product lead's view, and "Mine" means the product lead. Project team names look clickable but do nothing. OR-3 offers "Take task" to its own assignee.
- **T2:** "Decide as Product" is below the fold. After deciding, "Confirm as Theo" is out of view at the top of the panel.
- **T3:**
  - "Generate brief" opens three more choices, and the differences between them aren't explained.
  - Compare opens against the earlier draft and says "No sections differ"; it should default to the published version.
  - A new draft already says "7 of 9 reviewed".
  - The number of sources is 6 in one place and 3 in another.
- **T4:**
  - Parallel work isn't shown on the task page.
  - OR-6 depends on OR-4, yet it's listed as "actionable now".
- **T5:** no major issues. "Evolution" is understood only after reading the subtitle "Release history".

### Round 2 issues (agent walkthrough, build r2)

An earlier round-2 run was discarded: the browser had cached round-1 code. The server now sends `Cache-Control: no-store`, and the scenario panel shows the build label.

- **T1:** nothing says whose For you you're looking at. "For you · 5" should say "For You (Product lead)", and switching person needs a more visible way in than the avatar.
- **T2:** "Decide as Product" still reads as being at the bottom of a long panel. Confirming only works through "Simulate Theo confirming"; a real user expects "Request confirmation from Theo" and a sign that Theo was notified.
- **T3:**
  - After generating, the success notice is easy to miss, and the button already offers v4.
  - "Compare" looks like a version tab rather than an action.
  - The word-level diff in §9 interleaves old and new text until it can't be read; it should show whole sentences as removed or added.
- **T4:** the prerequisite row "OR-1 … D07 + U12 wait" makes it unclear whether OR-1 is done.
- **T5:** "What's live" needs a second view, and release history is full of jargon ("production-only hotfix", "unmatched entry", "Original delta only"). Story's "Releases" button and Evolution's "Releases" tab duplicate each other.

### Round 3 fixes (build r3, not yet re-tested)

- For you names whose list it is ("For You · Product lead"), with a "Viewing as" switch at the top of the panel.
- U12: "Request confirmation from Theo" shows "Waiting on Theo · requested …" and notifies Theo. The simulate button is now a small "Prototype: act as Theo" link.
- Workshop: a result card appears after generating, with "Open Brief v3" and "Compare with Published v1" (`#brief/compare`).
- Brief: "Compare versions" is a button, and changes show as whole sentences marked Added, Removed or Changed.
- Task page: each prerequisite has its own status (✓ OR-1 done, ✓ D07 agreed, U12 waiting).
- Evolution: a "Live in production / Next" line at the top, with jargon replaced by plain words.
- Story: "Releases" renamed to "Open release history in Evolution".
