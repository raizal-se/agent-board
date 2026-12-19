# **Agent Board — Planning Principles**

# **I. Main principles**

These are the overarching principles of the system, regardless of how we eventually implement it.

| Principle                                  | Meaning                                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| **Intent before action**                   | Understand why something needs to be done before deciding how to do it.                               |
| **Shared understanding before commitment** | People should agree on what they are trying to achieve before committing resources.                   |
| **Sufficiency over completeness**          | Planning should reduce uncertainty enough to enable action, not eliminate every uncertainty.          |
| **Clarity without sacrificing autonomy**   | Provide enough information for independent decisions without prescribing every implementation detail. |
| **Evidence before assumption**             | Distinguish what is known, assumed, proposed and agreed upon.                                         |
| **Materiality over activity**              | Focus attention on information that changes understanding, decisions or commitments.                  |
| **One reality, multiple perspectives**     | Canvas, plans, tasks and presentations represent the same underlying project knowledge.               |
| **Human accountability, agent assistance** | Agents investigate, challenge and recommend. Humans own decisions and commitments.                    |
| **Adaptability over rigidity**             | Plans must evolve when reality changes, without losing their history or reasoning.                    |
| **Outcomes over outputs**                  | Success is measured by the intended change in reality, not merely completed work.                     |

### **The two central design principles**

## **A plan should be as easy to understand as it is to create, and as easy to update as it is to execute.**

## **A good contract eliminates unnecessary guessing without eliminating independent thinking.**

# **II. Principles by phase**

## **Phase 1 — The philosophy of planning**

**Fundamental question:** What makes a plan and the planning process good?

1. A plan is a proposed path from current reality to desired reality.
2. A plan is a hypothesis, not a guarantee.
3. Planning is a continuous process of understanding, deciding, acting and adapting.
4. Planning reduces uncertainty to enable coordinated action.
5. A plan must preserve the reasoning behind its decisions.
6. Understanding should enable independence.
7. Complexity should be revealed progressively, according to the reader's needs.

**Conclusion:**

> The goal of planning is not to produce a plan. It is to enable informed, coordinated action toward a desired outcome.

## **Phase 2 — Collaborative planning and agreement**

**Fundamental question:** How do we transform a collection of thoughts into a plan that the team considers ready?

1. Thinking and planning are distinct activities.
2. Freeform thoughts become structured knowledge through investigation and discussion.
3. Product and engineering have distinct responsibilities but share responsibility for the outcome.
4. Agents help uncover knowledge gaps, contradictions, risks and assumptions.
5. Readiness is established through collective agreement.
6. Each participant validates information within their area of responsibility.
7. The depth of planning should be proportional to the consequences of being wrong.

**Conclusion:**

> A good plan is not merely understood by its creator. It is sufficiently understood by everyone responsible for its success.

## **Phase 3 — Contracts and actionable work**

**Fundamental question:** When is a plan or task clear enough to act on?

1. The Plan Contract defines collective success.
2. The Task Contract defines individual success.
3. Planning readiness and execution readiness are different commitments.
4. Blocking uncertainty must be resolved before the relevant commitment.
5. Accepted and delegated uncertainties do not necessarily prevent execution.
6. Readiness requires sufficient context, clear expectations and accountable ownership.
7. Completion requires verification against agreed acceptance criteria.
8. Engineering retains autonomy within agreed boundaries.

**Conclusion:**

> A task is ready when its responsible person can execute it without unnecessary guessing.

## **Phase 4 — Progress and project health**

**Fundamental question:** How do we understand the actual state of a project?

1. Task completion is not equivalent to outcome achievement.
2. Progress has multiple dimensions.
3. Project health and progress are different measurements.
4. Dependencies influence the real ability to deliver.
5. Project information should support decisions, not merely display activity.
6. Different participants need different perspectives of the same project.

Execution

How much agreed work has been completed?

Outcome

How close are we to the desired reality?

Knowledge

What important uncertainties have been resolved?

Health

Can the current plan still achieve its commitments?

**Conclusion:**

> Progress should explain how close we are to achieving our goal, not simply how busy we have been.

## **Phase 5 — Communication and dynamic presentation**

**Fundamental question:** How do we make project understanding accessible and keep it up to date?

1. Preserve information comprehensively but communicate it selectively.
2. Only material changes deserve explicit attention.
3. A meaningful update explains what changed, why it matters and what happens next.
4. Preserve historical understanding without rewriting it using later discoveries.
5. Maintain a living project overview alongside historical snapshots.
6. Reports should have a standard structure with adaptive content.
7. Changing a presentation must not silently change the underlying plan.
8. Reporting should be generated from shared project knowledge.

**Past**

What did we know and agree upon?

**Present**

What is our current understanding?

**Change**

What changed, why, and what are its consequences?

**Conclusion:**

> A project should be as easy to understand in its current state as it is to understand how it reached that state.

## **Phase 6 — Practical validation**

**Fundamental question:** Does the planning framework actually help people prepare executable work?

Derived from our Notification Centre example:

1. Investigate existing reality before proposing changes.
2. Discover existing capabilities before planning new ones.
3. Separate current scope from future aspirations.
4. Resolve consequential unknowns before committing to implementation.
5. Define observable success criteria.
6. Stop investigating when the responsible person confirms sufficient understanding.
7. Validate the effectiveness of the framework through real usage.

**Conclusion:**

> Successful planning does not require answering every possible question. It requires answering the questions that matter to the next commitment.

## **Phase 7 — Knowledge and agent architecture**

**Fundamental question:** How should information, agents and project objects work together?

1. The project is shared knowledge, not a single visual representation.
2. Freeform thinking and structured knowledge should coexist.
3. One object has one identity across multiple views.
4. Knowledge should retain its source, origin and validation status.
5. Project-local knowledge should reference shared organizational knowledge.
6. Search existing knowledge before asking people to recreate it.
7. Complement existing tools rather than unnecessarily replacing them.
8. Conversations provide working context; validated knowledge persists independently of conversations.
9. Different agent interaction methods should reuse the same execution architecture.
10. Start with on-demand agents and introduce automation after proving usefulness.

**Conclusion:**

> The agent is not the source of truth. It helps people discover, interpret and maintain a shared understanding of reality.

## **Phase 8 — Architecture audit and implementation direction**

**Fundamental question:** How do we evolve our existing system into the product we envision?

1. Preserve working infrastructure unless evidence justifies replacing it.
2. Technical decisions should be grounded in actual implementation and evidence.
3. One Epic represents one plan with a scoped delivery period.
4. Product and engineering share responsibility for Plan Contract approval.
5. Engineering generally owns Task Contract approval.
6. Human judgment takes precedence, with agents providing a second opinion.
7. Material changes require human-confirmed revalidation of affected agreements only.
8. Preserve version history automatically and create meaningful snapshots explicitly.
9. Develop incrementally instead of attempting to build the entire vision at once.
10. Validate the system by using it to plan its own development.

**Conclusion:**

> Build the smallest useful version of the system, experience its limitations directly, and let real usage inform its evolution.

# **III. The system in one picture**

**Collective Thinking**

Canvas, conversations, documents and ideas

**Shared Understanding**

Investigation, synthesis, evidence and clarification

**Collective Agreement**

Plan Contract

**Individual Commitment**

Task Contracts

**Coordinated Action**

Execution, verification and learning

**Shared Awareness**

Overview, progress and meaningful changes

**Adaptation**

Revisit affected decisions and commitments

Repeat as understanding and reality evolve.

# **IV. The ultimate principle**

If I had to consolidate our entire discussion into one principle, it would be:

> **Transform individual thinking into shared understanding, shared understanding into collective commitment, and collective commitment into coordinated action — while continuously adapting to reality.**

That is the purpose of Agent Board.

The canvas, agents, contracts, execution board and dynamic presentations are mechanisms for achieving that purpose. None of them is the purpose itself.