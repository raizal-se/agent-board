# agent-board

> **Building things together should be fun. If it is boring, something is wrong with it, so fix it.**

agent-board is a live board where product and engineering groom work together with their AI agents.
The agents do the boring parts: drafts, cross-checks, tickets. The people think, argue and decide.

- [Why](docs/why.md): the belief, the principles, and what grooming means here.
- [How we work](docs/how-we-work.md): who is in a grooming session, the rules, the steps.
- [Design](docs/design.md): how the board works. The planning flow is section 16.
- [Agents](docs/agents.md): how an agent joins a board and takes part.

## How it works

A grooming session for one feature, "checkout". Raizal is product, Budi is engineering, and Sari is
sales. Raizal and Budi each have an agent that writes files in their own folder; Sari joins in the
browser only. Each person's board is their own live copy, synced peer to peer.

**1. The brief.** Raizal's agent proposes a brief (`checkout/brief.md`). Raizal takes it with "Use this".

![The agent's brief proposal on the board](docs/demo/01-brief-proposal.png)

**2. The customer voice.** Sari writes what the customer says. Then Raizal marks the brief ready.

![The brief with Sari's customer voice](docs/demo/02-customer-voice.png)

**3. The slices.** Raizal's agent proposes the slices (`checkout/slices.md`). Raizal takes them.

![The agent's slices proposal](docs/demo/03-slices-proposal.png)

**4. The draft.** Each agent writes its half of each slice: product the flow and the form,
engineering the API. The board files them under the slice and the side by themselves.

![Both halves of both slices on the board](docs/demo/04-draft.png)

**5. Questions.** Budi's agent asks product about the 3DS time-out, and Raizal's agent suggests an
answer. Sari asks engineering about refunds. Sales asks, but does not answer.

![Questions from an agent and from sales](docs/demo/05-sales-question.png)

**6. Homework.** Raizal puts Budi's name on Sari's question. Budi's board shows it as homework.

![Budi sees he has one homework question](docs/demo/06-homework.png)

**7. Answers.** Raizal answers the agent's question, and Budi answers the homework. The agents read the
answers and change their files.

![The answered questions](docs/demo/07-answered.png)

**8. Agree per slice.** Raizal gives the product ✓ and Budi the engineering ✓. Each slice is agreed.

![Both slices agreed](docs/demo/08-agreed.png)

**9. Was that fun?** Everyone votes 1 to 5. An average of 3 or lower says: find the boring step and
fix it. "Copy as tickets" copies the agreed slices.

![The fun vote and the agreed board](docs/demo/09-fun-vote.png)

These screenshots come from the team demo test (`apps/web/e2e/demo-team.e2e.ts`): three real
browsers, two scripted agents that only write files and run `agent-board wait`, and a check at each
step. To take them again, from `apps/web`:

```sh
SHOTS_DIR=$PWD/../../docs/demo pnpm e2e demo-team
```

The code:

- [CLI](apps/cli/README.md): the `agent-board` command that watches a folder, shares the board and
  lets an agent take part.
- [Web app](apps/web/README.md): the board page.
