# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A small, trusted team of 2 to 6 people on one board: product people and engineers, each on one side (product or engineering). Team members are in Indonesia and Singapore and work async across time zones; some have only minutes between other work. It is an internal company tool. Each person works with their own AI coding agents.

## Product Purpose

Agent Board is a shared planning space where a product team and their agents turn an idea into an agreed plan, executable tasks and traceable delivery. Agents write most of the plan and much of the code; people make every decision. Success: both sides can say "We know what we build, why, and roughly how", and anyone can see what was agreed, who agreed it, and whether what shipped matches the plan.

Belief and test: building things together should be fun; if a step is boring, something is wrong with it. Steps to watch: waiting for an agent, re-approving after a small change, catching up after a day away.

## Positioning

The board is the meeting: async-first, with one signed record from idea to release. Agents write; only people approve tasks, confirm links, mark decisions and answer questions. Every blocked thing says the next step and who can take it.

## Operating Context

Design work currently targets the integrated prototype only: `apps/web/prototype/parallel/` (no backend). Its eight views form one journey: Story → Workshop → Brief → Plan map → Task map → Feature map → Evolution → Presentation, inside a shared shell with For you (what needs me), View as, scenarios (Empty, Delivery, Offline) and an agent connection. The shipped v2 board in `apps/web/src/v2` is out of scope for design work unless the user names it.

Shared rules every prototype view follows are in `apps/web/prototype/parallel/CASE.md` §0 (agreed values read from shared state, date format, offline behaviour, canvases open at Fit, solid vs dashed links, visible disabled reasons, empty scenario shows nothing that doesn't exist yet, shell back arrow only).

## Capabilities and Constraints

- Chat is the main input; agents put results on the board; people decide.
- Approvals: the epic plan by one product and one engineering person; each task by an engineer, plus product when it changes product expectations. Agents never approve.
- No reminders: open items stay counted in For you for the person they're for.
- Disabled actions stay visible, with the reason on hover and focus.
- Canvases (Workshop, Plan map, Task map) pan and zoom the same way; they open at Fit, minimum 80%.
- Presentation exports to PPTX only.
- Terminology: Epic, Story, Workshop, Brief, Plan map, Task map, Feature map, Evolution, Presentation, For you, decision, open question, Still OK.

## Evidence on Hand

- Example case: Agent Board itself (`apps/web/prototype/parallel/CASE.md`, `sample.js`). Real commits mixed with illustrative tags and PRs, labelled as illustrative (CASE.md §15).
- Screenshots: `apps/web/prototype/parallel/captures/ab-*.png` are real Agent Board screens showing a demo epic ("Checkout"); caption them "Agent Board screen · demo data · captured 15 Dec (f8a6fdc)".
- UX evaluation and usability results: `UX-EVAL.md`, `USABILITY-TEST.md` (agent walkthrough ease 6.3/10 on build r2; people testing not yet done).
- No adoption numbers, testimonials or measured business results exist; do not invent them.

## Product Principles

1. Agents write, people decide.
2. Show the next step, not the rule.
3. Async, but live: catching up must be short and each line says what to do.
4. Decisions don't get lost in chat; open questions stay visible until resolved.
5. One owner per change.

## Accessibility & Inclusion

WCAG 2.2 AA: full keyboard use with focus that never drops to the page body, visible focus rings, toggles that announce their state, contrast to AA, and touch targets of at least 40px on coarse pointers.
