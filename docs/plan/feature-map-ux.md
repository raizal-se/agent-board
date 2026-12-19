# Feature map UX agreement

**Locked on 19 December 2026.** These ten decisions define the experience to prototype. Readers should be able to follow a product journey without running the application, investigate a change and trace it to the relevant [plan](plan-map-ux.md), [task](task-map-ux.md) and release.

## 1. Product canvas

Open on a whiteboard showing features and their relationships. Offer a searchable navigator. Zoom into a feature container for its description, staging and production URLs, health and nested test cases. Each case explains the title, intent, scenario, expected result, observed result and verdict. Zoom further to see connected screenshot cards in execution order.

## 2. Journey and Test case views

Default to **Journey**. Show common steps once and branch at points where paths diverge. Switch to **Test case** for each test's complete sequence in an independent container. Selecting a branch highlights the matching cases. Selecting a case highlights its path. Grouping similar steps preserves the individual capture, run, environment and version behind each step.

## 3. Screenshots and replay

Show the step number, screen, screenshot, action, expected result and status at reading scale. Offer step-by-step replay with highlighted interaction targets. Let people toggle overlays and inspect the original capture at full resolution.

Expand for preconditions, masked inputs, observed results, assertions, environment, browser, viewport, time, test code, task, PR and historical differences. Support discussions pinned to a region and agent investigation.

## 4. Change detection

Distinguish changes in pixels and styling, UI structure, content, actions, step order or routing, and functional assertions. Highlight affected cards and connections. Filter by category. Allow scoped comparison rules for dynamic values. Run deterministic checks when the necessary evidence exists. Explain unavailable checks. A passing functional test can still contain an unexpected visual change.

## 5. Comparison references

Default to the last human-approved baseline for the case and relevant test conditions. Offer the previous execution, current production, a release, a PR or a chosen run as alternatives. Flag browser, viewport, environment or other compatibility issues before comparing. New cases require initial baseline review. Preserve prior baselines and reasons for replacement. A deployment alone never changes a baseline.

## 6. Investigation

Open a detected change in a full-width workspace with side-by-side, overlay, slider and differences-only modes. Show related requirements, tasks, PRs and release evidence. Let people pin discussions to regions. An agent can investigate likely causes, agreement with requirements, other affected scenarios, missing assertions and corrective options. Separate confirmed facts from hypotheses and cite the evidence.

## 7. Individual review and baseline approval

Review differences independently, even within a single screenshot. Preserve the original evidence and review history.

| Classification | Available action |
|---|---|
| Expected change | Accept and link supporting work. |
| Unexpected regression | Create or link a corrective task. |
| Needs investigation | Assign a person or agent. |
| Dynamic content | Configure a scoped comparison rule. |
| Test problem | Flag the test for correction. |
| Deferred issue | Record the reason and responsible person. |

Accepting one difference leaves its neighbors unchanged. A human reviews and explicitly approves the replacement baseline separately.

## 8. Importing evidence

Start with agent-assisted and CLI imports. Support manual uploads, CI/CD collection and native reporters progressively. Use one structure across frameworks. Each feature contains cases, each case has runs, and each run records ordered steps, execution conditions, version and verdict. Steps retain screenshots, actions, expectations and observations where available.

Agents can propose grouping, descriptions, step explanations and links to work. Identify missing data explicitly. A screenshot alone cannot establish a passing assertion.

## 9. Coverage gaps

Connect agreed requirements and acceptance criteria to implementation, test code, execution evidence and previous regressions. Show planned, implemented, tested and verified states independently. Include scenarios without tests. From a gap, request a test proposal, delegate implementation, link an existing test, record manual verification or document why automation is excluded.

## 10. Feature health

Show a concise overall status alongside independent indicators for functional results, unexecuted cases, pending visual reviews, coverage gaps, confirmed regressions and verification freshness. Show when and where the last verification occurred. Each indicator opens its evidence. Missing or stale evidence stays visible.

Filter the product canvas by failures, unexpected visual changes, coverage gaps, confirmed regressions, stale verification, affected release or PR, and staging versus production differences. The exact rules for calculating the overall label remain open.

## Prototype checks

- Find checkout, follow a shared payment step into two outcomes, switch views and replay one exact test run.
- Import a partial report. Verify missing evidence stays visible and a planned scenario without a test still appears.
- Compare a passing run with an approved baseline. Inspect an intentional redesign, a missing voucher field and a changing timestamp on one screen. Accept only the redesign and verify the baseline remains unchanged.
- Flag an incompatible comparison. Reopen a compatible pair from [Evolution](evolution-ux.md) and return to the same release after inspecting the affected step.
- Filter for stale or missing verification, trace the gap to a requirement and request a test proposal.
