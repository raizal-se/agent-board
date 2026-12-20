# R2 · Astra

## 1. What to keep and what breaks

### Opus

**Adopt** the separation of signed intent from changing observations, the uncounted catch-up lines and the assertion connecting every “Waiting on Theo” to Theo’s list. Naming who can move work forward helps both sides of a handoff.

**Principles and handoffs.** Counting records undermines *one reality, multiple perspectives*. Three draft parts could produce three obligations for one Agree. Conversely, the rule omits a ready task awaiting Start and a proposed dependency awaiting judgment. The assertion misses actions absent from both places. Routing an unaddressed question to the blocked owner bypasses its raiser. Reconfirming a whole part after any answer violates *materiality over activity*. Resolving U12 should change OR-4’s test without making Lena reapprove unrelated OR-6 work.

**Usability.** The permanent Epic line competes with navigation on a phone. A newcomer has to distinguish Notes, Plan and Part before finding where to type. Tagging every sentence makes agreement slow to scan. The walkthrough budgets one click for Take even when the contract needs reading in a panel. That panel earns its space on desktop if the list stays visible and keyboard focus returns to the row.

### Neon

**Adopt** chat scoped to the selected item, sources inside Plan, the first missing prerequisite and a single summary above tasks. Reviewing a proposed dependency alongside the task saves a trip if a person can explicitly reject the link.

**Principles and handoffs.** Met and Unmeasured cannot express a measured failure. That loses evidence precisely when the team should adapt (*evidence before assumption*). Requiring deployment for every Done conflates a verified task with release status (*Phase 4.2*). The walkthrough never shows Theo taking OR-4. U12 plus OR-1 cannot supply ownership. The four predicates omit Take, Start and missing-owner assignment, so zero can mislead.

**Usability.** Letting the count determine whether a drawer opens makes arrival unpredictable. On phones, finding an explanation may mean closing For you, choosing Progress and guessing between Outcome checks and Release check. That costs three taps before reading evidence. The zero-click summary assumes Progress is visible. A newcomer also has to distinguish an agreed task contract from an agreed task awaiting prerequisites.

## 2. Where my proposal fell short

I hid tasks under examples. Kai knows “OR-3” but may have to open several examples to find it. A task serving two criteria makes that worse. My ten clicks excluded other tasks and assumed each visit began in exactly the right place. I also gave every suggested dependency a place in the queue, violating *sufficiency over completeness*. Keep the concrete example where interpretations diverge. Requiring one per criterion adds writing without testing understanding.

## 3. Revised design

Three stable destinations. Open an empty Epic on Plan, return visits on For you even at zero, and direct links at their target. Keep only the title and navigation fixed.

```text
Planning pipeline       [For you 1]  Plan  Progress
Find and act on every pending item without help.

Needs you                         | U12 · Blocks OR-4 only
> Decide how to count · U12       | Three questions in one row
                                  | [Count 3 actions] [Count 1 row]
Since your last visit             | [Count blockers] needs classification
#306 missing in production        | [Ask Theo]    [Why these options?]
Kai checks the deploy             | [Doesn't block…]
```

Select the first action initially. After acting, leave a receipt in place (“Theo confirms next”) and update the count. Show material changes to work I own, signed or raised, including who acts next. Keep these separate from obligations.

```text
Plan (before signing)             Progress (later, illustrative)
Why · scope · exclusions          Done     2/6 live · fixture 15/15
Trust the number                  Unknown  Usability · second role
  Badge matches list total        At risk  #306 Kai · staging Lena
  U12 open · OR-4 waits           Trust the number
[Sources] [History]                 Expected 3 · production unknown
Product ✓  [Agree as engineer]    Tasks
                                    OR-4 · Ready · Theo [Start]
[Add a thought or source…]          OR-3 · #306 missing · Kai
```

Rough notes stay in Sources until someone requests a draft. Progress pairs the agreement with evidence for that version and environment. Here both sides chose three, Theo approved and took OR-4, and OR-1 is live. Selecting a risk, criterion or task opens the same detail area with its cause, evidence and next action. Each risk clears through corrected facts or an explicit nonblocking decision, with no summary override.

```text
Phone
[For you 1]  Plan  Progress
Decide how to count · U12
  Blocks OR-4 only
  Three questions in one row
  [Count 3 actions]
  [Count 1 row]
  [Compare options]
  [Doesn't block…]
Since your last visit …
```

On phones expand the selected row inline. Preserve scroll and visible focus on collapse. Announce changes, explain disabled actions on focus and use 40px minimum targets. Keep chat available on every item.

**Concepts.** One Epic plan with named parts and criteria, questions, decisions, tasks and sources (including evidence). Agreement is draft, agreed or changed. Questions block by default or don't block with owner and reason. Answers become decisions. Tasks wait, become ready, start and finish against verified criteria. Track deployment separately. Criteria are met, missed or unknown.

**Attention.** Derive one action per independent required choice or executable next step, with one named person. Include blocking questions (addressee, otherwise raiser), decisions, required signatures and reviews, Take, Start, due verification and unresolved risks. Missing assignee routes assignment to the Epic owner. Suppress downstream actions until possible. Use these same IDs for controls, waiting labels, list and uncapped badge. Reading clears nothing. Test against independently enumerated expected actions per person, including a fourth action and zero. Flag stale data offline.

## 4. Decisions still needed

- **Can Take approve?** Offer explicit “Approve and take” to an eligible engineer with the terms visible. Keep approval alone for others’ work. Product joins only for changed user expectations.
- **When does a link need attention?** Include it in contract review. After signing, request a decision only if it would change readiness or scope. Suggestions never block by themselves.
- **What reopens?** Show a behavior diff and affected tasks. Count a signer’s explicit choice as confirmation of that exact change. Ask remaining affected signers for Still OK once. Stale direction warns. Preserve prior terms for work underway.
- **What proves understanding?** Give Product and Engineering the same unseen variation separately. If two questions get answered, both should predict one remaining action and explain why production remains unverified. Measure disagreements alongside taps and time.
