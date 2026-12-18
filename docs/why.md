# Why agent-board exists

First written on 2026-11-26. Rewritten on 2026-12-15 for v2, when the board became async-first.

## Why

> **Building things together should be fun. If it is boring, something is wrong with it, so fix it.**

Planning a feature is often the most boring part of software. One person types while everyone
watches. Afterwards someone writes it all again as tickets. We do not accept that.

In v1 we fixed this with a live session: everyone in the same 30 to 60 minutes, with a timer. That
worked when people could meet. It did not work for a team in different time zones, or for a sales
person who has ten minutes between calls. The people who were not there had to catch up anyway. So
v2 drops the session. The board is the meeting.

## How

1. **Chat is the input.** People do not build the board by hand. They ask, in a thread or in the
   epic chat, and an agent writes the result on the board.
2. **Agents write, people decide.** Agents draft pages, diagrams, notes and the task summary. Only a
   person approves a task, confirms a link, marks a decision or answers a question.
3. **Async, but live.** There is no meeting and no timer. Everyone who is online sees each change
   as it happens. Someone who was away gets a catch-up list: what needs them, and what changed.
4. **One owner per change.** One person picks up a thread. Only their agent edits from it. Two
   agents never edit the same component at the same time.
5. **Decisions do not get lost in chat.** A thread can be marked a decision or a question.
   Decisions go into the task summary. Open questions block approval.
6. **Show the next step, not the rule.** A blocked thing says what to do next and who can do it:
   "Next: answer 1 question", "Approve after 2 and 3".
7. **No reminders.** An open question stays in the counts and in Needs you for the person or side
   it is for. Nobody gets a nag.

Fun comes from flow, progress and good arguments. Progress you can see is a big part of it: a page
changes while you read the thread, a question closes, a task turns green.

## What

agent-board v2: a shared planning space for a product team and their agents. An epic is split into
tasks. Each task has a board with components. People comment on the components, and the person who
picks up a comment has their agent do the work. The epic plan is approved by one product person and
one engineering person; each task is approved by one engineering person, plus one product person
when the task changes product expectations. Agents never approve. How it works:
[how-we-work.md](how-we-work.md) and [design.md](design.md#what-changed-on-2026-12-15).

## What planning is

> **Planning is when product and engineering turn an idea into work that both sides understand and
> agree to build.**

- **In:** an idea or a problem. On the board, this is the **epic brief**.
- **Out:** an **agreed plan** (approved by product and engineering) and **approved tasks**. Each
  task has a summary (goal, decisions, done when, size), its components, no open questions,
  engineering approval, and product approval when it changes product expectations.
- **Done** when every task is approved: both sides can say "We know what we build, why, and roughly
  how."

Planning is **not**:

- sprint planning (who builds it, and when),
- estimation theatre (arguing about points),
- design review of finished design or code,
- a status meeting.

When these leak in, it gets boring. Keep them out.

## The test

The belief is also the test: **boring means something is wrong.** When a step drags, find out
which one, and fix it in the product or in how we work.

Steps to watch first:

- **Waiting for an agent.** Does the person have something else to do while it works?
- **Approving again after a small change.** Does Still OK keep it to one click?
- **Catching up after a day away.** Is the list short, and does each line say what to do?
