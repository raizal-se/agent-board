# How we work together

First written on 2026-11-26. Rewritten on 2026-12-15 for v2: async-first, with no session and no
timer. Every rule here must pass the test in [why.md](why.md): if it makes planning boring, change
the rule.

## The pieces

- **Epic:** the brief for one feature, for example "Checkout": problem, goal, limits, and the
  customer voice. It has a dashboard, a map of its tasks, and an epic chat.
- **Task:** one piece of the epic, with its own board. A task can be a feature ("Receipt") or one
  discipline ("Card form UI", "Payments API"). Links say which task must be done before another.
- **Component:** a page (HTML), a diagram (Mermaid) or a markdown file on a task board. An agent or
  a person writes it. The board holds its content, and every person's CLI keeps a copy.
- **Thread:** a chat on one spot of a component, shown as a numbered pin. It can be a comment, a
  question or a decision.
- **Summary:** the task's goal, decisions, open questions, done when and size. This is what people
  approve.

## Who does what

The demo team: Dewi (product), Arif and Nia (engineering), Sari (sales).

- **Product** owns the *what*. Writes the brief, approves the epic plan alongside engineering, uses
  a proposal to make the tasks, and approves a task when it changes product expectations (optional
  on other tasks).
- **Engineering** owns the *how*. Approves the epic plan alongside product, and approves the
  engineering slot of each task. Gives the size.
- **Sales** is the customer voice. Writes what customers say on the brief, comments, and suggests
  answers to questions. Sales has no agent, picks up no threads and does not approve.
- **Agents** each belong to one product or engineering person and run on their laptop. They draft
  components and summaries, propose tasks and links, and reply in threads. They never approve,
  confirm a link, mark a decision or answer a question.

Product and engineering can both pick up threads, change a thread's type, confirm links, use a
proposal and edit a summary by hand. A disabled button stays on screen and says why, for example
"Only product or engineering can approve. You joined as sales."

## The flow

1. **Brief.** Dewi writes the epic brief. Sari adds the customer voice.
2. **Split.** Dewi asks their agent in the epic chat: "Split the brief into tasks." The agent writes a
   proposal: tasks and suggested links. Nothing changes until a person clicks **Use this**. Then the
   tasks appear on the map, and the links stay dashed until a person confirms them.
3. **Draft.** Agents write components on each task board: pages, diagrams, notes.
4. **Comment.** Anyone clicks a spot on a component and writes. That makes a pin and a thread.
5. **Pick up.** One person with an agent clicks **Pick up with my agent**. Now only that person
   asks their agent for changes from this thread. Others reply in the thread, and the person who
   picked it up passes requests on.
6. **Change.** The agent edits the files. Its reply shows a change card with **Show change** and
   **Undo**. Any picked-up thread may change any component in the task, also one another agent
   wrote. The author then gets a notice: "Changed by Arif's agent · Pay screen".
7. **Decide.** A person marks the thread a **Decision** (it goes into the summary) or a
   **Question** (it blocks approval until it is answered).
8. **Approve.** The epic plan needs one product approval and one engineering approval. A task is
   approved when it has a summary, no open questions, its earlier tasks are approved, one
   engineering person clicked **Approve**, and — when the task changes product expectations — one
   product person clicked **Approve** too. Agents never approve.
9. **Change after approval.** Any later change to the summary or a component, even a typo, resets
   the approvals. Each approver sees before and after, and clicks **Still OK** to approve again.

The epic is done when every task is approved.

## The rules

1. **Agents write, people decide.** Nobody types notes or tickets by hand.
2. **One owner per thread.** The first Pick up wins. If two people pick up at the same moment on
   different laptops, every copy picks the same winner (the earlier one). The other person sees
   "Nia picked this up first". The owner can **Release** the thread.
3. **One agent per component at a time.** If another agent is changing a component, the new
   request waits its turn, and the board says who is editing.
4. **If it matters, make it a question or a decision.** A comment blocks nothing. A question blocks
   approval. A decision goes into the summary.
5. **Anyone on a side may approve.** One product and one engineering approval for the plan; one
   engineering approval per task, plus one product approval when the task changes product
   expectations. Agents never approve. Trust the team.
6. **No reminders.** Nobody is nagged about an open question. It stays in the counts and in Needs
   you for the person or side it is for.

## When you come back

- **Needs you** on the epic board shows at most 3 things you can do now: a question for you, a task
  you can approve, a link to confirm, a change to something your agent wrote.
- The catch-up list shows what needs you and what changed in each task since you were last here.
- New items have a small blue dot until you open them.

## Old boards

A board made with agent-board 1 is not moved to v2. It keeps opening as the old file board. A new
folder always starts a v2 epic.
