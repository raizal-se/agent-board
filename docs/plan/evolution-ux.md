# Evolution UX agreement

**Locked on 19 December 2026.** These ten decisions define the experience to prototype. Evolution helps readers understand what changed, why, when and where to check it.

## Existing release delta

Use the repository’s GitHub Releases for both staging and production. Link each environment entry to its original GitHub release so readers can open the existing notes. Generating or sending deployment announcements is outside Evolution’s scope. The illustrated notes below are a board view of the existing release evidence.

The team already produces a release delta. The PR title becomes the commit message title, and the existing release process uses those commit titles to build the delta. Use this list as the starting point for Evolution. Readers can inspect original entries even before an agent connects or illustrated notes are published.

Keep each original title alongside any rewritten explanation. A single product change can group several entries. Keep unmatched entries visible. Use repository, PR and commit identifiers when available. A title alone cannot establish a unique match, prove deployment to an environment or confirm a visible change. The supplied pre-deployment announcement confirms PR numbers, titles, authors, service-specific version ranges and dependency annotations. Repository identity, commit SHAs and final deployment results still need separate evidence.

### Worked example from the SSL request announcement

The goal is to ship #3199. The selected services ship everything already on main. Present the full scope before asking for readiness feedback. In this workflow, an individual PR cannot be unchecked to exclude it from the build.

| Service | Current production | Proposed target | PR entries |
|---|---|---|---:|
| eudr-api | v0.857.0 | v0.869.3 | 6 |
| eudr-fe | v0.859.1 | v0.869.3 | 12 |
| supplier-portal | v0.857.0 | v0.869.3 | 7 |

The 25 service entries contain 21 distinct PR numbers. #3197 appears in all three services, #3199 in the frontend and supplier portal, and #3206 in the API and frontend. Show one change across its service rows when identity is confirmed. Retain each service’s deployment status. Scope PR numbers by repository across reports.

| Signal | How the candidate should present it |
|---|---|
| Co-changed | The PR touched another service. Show the relationship without assuming that service must deploy. |
| Requires | Check the required service against the target environment and proposed scope. #3194 names the API and mitigation-compiler. #3193 also requires mitigation-compiler. Ask the owner whether to include it or confirm compatibility before treating the question as resolved. |
| Safe to defer | Preserve the stated reason. For #3205, the v2 flag has no row yet, so v1 keeps sending. Recheck this assumption if the flag changes. |
| Migration | The announcement reports that production migrations were applied earlier. Keep that statement separate from proof of application deployment. |
| Coordination | Preserve the release reason, requested owner responses, on-call audience and proposed time in WIB and SGT. Placeholder times remain unset. Silence is not an explicit approval. |

These are candidate details. Reconcile each service against actual deployment evidence before describing the target as live.

## 1. Release timeline and perspectives

Default to a chronological release timeline with unreleased changes separate. Switch between Releases, Features, PRs and Compare over the same evidence. Let readers trace one feature across releases or locate a specific implementation change.

## 2. Illustrated release entries

Explain the change and motivation. Show before-and-after captures, navigation steps, prerequisites, expected behavior and direct environment links where available. Offer replay and open the relevant [Feature map](feature-map-ux.md) comparison. Expand technical details for requirements, decisions, [tasks](task-map-ux.md), PRs, verification and limitations. Use diagrams, API examples or implementation summaries for changes without screens.

## 3. Agent proposals and human publication

Agents group existing delta entries into product changes, separate technical work, add evidence and propose verification instructions. Flag unexplained changes, regressions and missing evidence. People edit, regenerate, reorganize and approve individual entries before publication. Record deployment history independently of editorial review.

## 4. Environments

Use one filterable timeline for staging, production and other environments. Compare current contents, pending promotions and environment-only hotfixes. Preserve available revisions, PRs, deployment times, results and verification evidence. Keep failures, partial deployments and rollbacks visible. Mark unknowns explicitly.

## 5. Comparing releases

Default to net changes between endpoints, accounting for reversals and superseded work. Offer historical progression through intermediate releases. Combine product, visual, technical and verification differences. Allow an optional agent explanation. Flag uncertainty when the available evidence cannot establish the final state.

## 6. Release candidates

Show proposed scope, merged and staged changes, outstanding verification, dependencies, migrations, configuration changes and release risks. Allow inclusion or deferral where feasible. Preview release notes and compare the candidate with production. Existing CI/CD performs deployments. Evolution observes the result.

## 7. Readiness and risk

Projects define required, waivable, advisory and informational checks. Required checks must pass to mark a candidate ready. A human can accept a waivable risk with a rationale, accountable person and follow-up work. Advisory and informational checks remain visible. Record deployments even when readiness checks remain unmet.

## 8. Reconciliation

Preserve the candidate and observed deployment separately. Identify missing, unexpected, reverted and partially deployed changes. Update task delivery observations, flag affected features for verification and propose release note corrections. Agents investigate discrepancies. Humans acknowledge them and create follow-up work.

## 9. Guided verification

Walk through changes one at a time. Show prerequisites, where to navigate, expected results, screenshots, environment links and journey replay. Filter by feature, environment or change category. Allow verification, issue reporting, skipping and resuming. Keep manual results separate from automated evidence. Attach screenshots and comments to issues and link corrective tasks to the release, feature and original work.

## 10. Historical snapshots and live traceability

Default to **As released** and offer **Current state**. Preserve published notes, the original delta, evidence versions, requirements, decisions and verification history. Record corrections as amendments. Retain removed features, reversals and rollback rationale. Identify unavailable evidence. Trace backward to the original requirement or forward through later changes.

## Prototype checks

- Open a release with only its existing delta. Group two titles under one illustrated change, trace both originals and keep an unmatched entry visible.
- Compare staging and production with an environment-only hotfix. Reconcile a missing planned PR and an unexpected deployment without rewriting the candidate.
- Inspect a release with an accepted risk. Replay a changed step, report a regression, resume verification and distinguish manual results from automated checks.
- Compare endpoints across a reverted change. Find the reversal in historical progression and verify that a later amendment preserves the original snapshot.
