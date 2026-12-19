# Plan map UX agreement

**Locked on 19 December 2026.** These eight decisions define the experience to prototype. The current pilot still uses whole-plan approval.

After [Brief publication](brief-ux.md), people can start manually or request a proposed map. Generated nodes link to the relevant Brief section and evidence. Carry unresolved items into planning. Preserve unrelated decisions and manual positions when revising a map.

## 1. A readable mind map

Show a hierarchy on the whiteboard. Support automatic layout and manual positioning. Expand a node to explore evidence, alternatives, rationale, assumptions, dependencies, visuals, discussions and agreement status without opening every branch.

## 2. Product direction and capabilities

Organize the map around four kinds of branches. Adapt them for migrations, infrastructure and other work without screens.

- **Product direction** covers the problem, objectives, success criteria, scope and exclusions.
- **Capabilities** contain expected behavior, flows, business rules, technical approach and decisions.
- **Shared considerations** cover concerns such as architecture, security and performance across branches.
- **Risks and uncertainties** make unresolved issues discoverable across the plan. Show each issue in context on the affected branch too.

## 3. Semantic zoom

At a distance show titles, structure and status. At normal zoom add a short description and counts of decisions, open questions, sources and diagrams. Expand a card in place for illustrated behavior, reasoning and review actions. Double-click for full-width reading. Preserve the reader’s position on return.

## 4. Decision branches

Show competing approaches side by side while a decision is open. Each alternative can include a description, diagrams, trade-offs, evidence, feasibility, agent recommendations and discussion. Once decided, collapse to the selected direction. Keep rejected options and the history of who decided, when and why. Let people reopen a decision when new evidence emerges.

## 5. Uncertainty and blocking

Show questions, assumptions, contradictions, risks and blockers on affected nodes. Let readers filter unresolved issues, investigate with an agent and trace affected decisions and tasks. An unresolved question blocks only work that needs its answer. Independent work continues.

## 6. Incremental agreement

Product and Engineering agree on shared direction and constraints. Individual branches can then reach agreement independently. Show partial agreement at the parent level. For example, credit card work can proceed while bank transfer terms remain unresolved. Tasks still need to meet their own readiness checks. Preserve agreement on unrelated branches when another branch changes.

## 7. Changes during execution

Keep a proposed change separate from the current agreement until accepted. An agent can trace dependencies, explain likely effects and recommend blocking. Humans confirm impact and decide what to block. Reopen only affected agreements for review.

| Impact | What happens |
|---|---|
| Unaffected | Continue normally. |
| Potentially affected | Show a warning and allow work to continue during investigation. |
| Confirmed conflict | Block dependent work until the conflict is resolved. |
| Already merged | Investigate whether corrective work is needed. |
| Already deployed | Flag for remediation and verification. |

## 8. Handoff to the Task map

Follow the [Task map UX agreement](task-map-ux.md) for execution and delivery. Select one or more agreed branches and request an execution proposal. Check existing work and dependencies across branches. Identify shared prerequisites once, propose phases with expected outcomes, and show which tasks can run in parallel. Link every task to its originating plan nodes. Distinguish dependencies from current blockers.

Let people rearrange, split, merge, edit or reject proposed tasks before committing them. Incremental proposals preserve existing tasks and arrangements. Generating a proposal never commits work automatically.

## Prototype checks

- Explore a capability from overview to full-width detail, trace a requirement to the Brief and return to the same location.
- Resolve a decision, inspect the rejected alternatives and reopen it with new evidence.
- Agree on one payment method while another is blocked. Confirm that independent work can proceed.
- Propose a requirement change during execution. Follow the warning, human decision and selective block. Check that merged and deployed work stays visible.
- Generate tasks from two branches sharing a prerequisite. Add a third branch later and verify that the proposal reuses existing work and preserves manual edits.
