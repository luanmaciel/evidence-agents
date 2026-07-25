# evidence-agents

Reviewer subagents for [Claude Code](https://claude.com/claude-code), written
from your own production failures instead of generic best practices.

A generic reviewer tells you to "validate inputs" and "consider edge cases".
It reads well and catches nothing, because it is guessing at what your system
gets wrong. Your git log already knows what your system gets wrong. This repo is
a method for turning that log into a reviewer, plus the three agents I got out of
doing it.

## The method

**1. Harvest your actual failures.** Not hypothetical ones:

```bash
git log --since="3 months ago" --grep="fix\|bug\|corrig\|revert" --oneline
```

Read the diffs. Group them. You are looking for the same mistake made twice —
that is a class, and a class is what an agent can catch.

**2. Write the class into the agent, with the evidence.** Every rule in an agent
here traces back to a specific incident, named in the file. This matters more
than it sounds: an agent told *"dedup by period and newest source, not by whole
row"* checks it. An agent told *"be careful with duplicates"* nods and moves on.
The evidence section is also what stops you from accumulating rules nobody can
justify a year later.

**3. Make it run the check, not eyeball it.** The single highest-value line in
these agents is some version of *"do not report a suspicion without running the
number"*. Visual inspection approves broken things confidently. Recomputing from
source does not.

**4. Give it a verdict vocabulary and permission to say nothing is wrong.**
Every agent ends with `MATCHES`/`DIVERGES`, `SAFE`/`NEEDS WORK`, and an explicit
*"if you find nothing, say so — do not invent problems to look useful"*. Without
that line, a reviewer with nothing to report will manufacture something, and you
will spend your afternoon on it.

**5. One question per agent.** The moment a reviewer owns both "is the layout
broken" and "is the number right", it does neither. The number reviewer here has
exactly one question and no opinions about CSS.

## What's inside

| Agent | The one question it asks |
|---|---|
| [`number-reviewer`](agents/number-reviewer.md) | Is this computed number actually correct? |
| [`access-reviewer`](agents/access-reviewer.md) | Does this data reach only the people allowed to see it? |
| [`business-need-analyst`](agents/business-need-analyst.md) | What does the person asking actually need? |

And one workflow, [`change-with-review.js`](workflows/change-with-review.js):
need → concept → implementation → review, with up to two correction cycles
before it comes back to you.

These came out of a production-planning system for a mid-size manufacturing
plant — 46 daily users across eight departments, spreadsheets in, one HTML
dashboard out. The bugs cited in them are real and they were expensive. Your
system fails differently: **treat the agents as worked examples, run step 1 on
your own repo, and rewrite the evidence sections.** An agent carrying my
incidents will not catch yours.

## Install

Drop what you want into your project:

```bash
mkdir -p .claude/agents .claude/workflows
cp agents/*.md .claude/agents/
cp workflows/*.js .claude/workflows/
```

Then invoke by name — `> use the number-reviewer on this diff` — or let Claude
pick them up from the description line. The workflow runs with the `Workflow`
tool.

`model: sonnet` is set on each agent on purpose: the reviewers run often, and
running them often matters more than running them smart. The orchestrating
session stays on the strongest model available; the fleet does not need to.

## Why bother

I maintain a production system alone. The review layer is the entire reason that
is not reckless: every new computed number gets recomputed from source by
something that did not write it, and every new data field gets checked against
who is allowed to see it, before either reaches the people who make decisions
from them at 06:30.

That is not a claim about AI being careful. It is a claim about *cheap* review
being run every time instead of thorough review being run when someone
remembers.

MIT.
