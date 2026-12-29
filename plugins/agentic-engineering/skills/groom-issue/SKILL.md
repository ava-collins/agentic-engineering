---
name: groom-issue
description: Use when preparing a Linear issue or ticket draft for implementation, deciding whether an issue meets the Definition of Ready, or reporting acceptance gaps in a draft before a reviewer or a builder sees it.
---

# Groom an issue

Run the structure check on the draft first:

```
node "${CLAUDE_SKILL_DIR}/scripts/check-structure.ts" <draft path>
```

If it exits non-zero, return its message and stop.

Then read the draft and the relevant source. Return the caller, starting state,
user action, expected observation, check, failure witness, and delivery boundary.

Identify the smallest plausible faulty implementation. Explain whether the
proposed check would fail against it.

Return Ready only when the contract and required verification are usable. Return
a draft and one decision question otherwise. Report the revision you inspected.

Leave tracker updates with the coordinating session.

## Definition of Ready

An issue is Ready when it names one outcome and tells the agent where to stop:

1. A real caller
2. A starting state
3. An observable result
4. A check that distinguishes success from a plausible bug
5. A clear place to stop

The test is a fresh reviewer: Ready means a reviewer who has not seen the
conversation has no open question whose answer would change what gets built.

## The two gates

| Gate | Question | Form |
|---|---|---|
| Structure | Are all seven fields present and non-empty? | `scripts/check-structure.ts`, an exit code |
| Meaning | Would a wrong implementation pass this check? | the `ready-reviewer` subagent, read-only |

A mechanical fact gets a script. A judgment gets a reviewer that has not seen the
conversation.

## Sorting what the reviewer returns

A reviewer asked to find guesses always finds some. Do not wait for zero. Sort
each item into one of three piles:

- **Already answered.** The ticket or the prototype settles it.
- **The builder's call.** Every reasonable answer builds the same thing, or the
  check would catch a bad one.
- **Changes what gets built.** Nobody has decided, and two builders would ship
  different things.

The issue is Ready when the third pile is empty. If you move it with a question
still open, write down which one and why on the ticket, so the next reader knows
it was a decision and not an oversight.

## The anchor line

Every groom writes a fresh anchor as the last line of the description:

```
Anchor: <full commit hash> <YYYY-MM-DD> -- <path> <path>
```

Generate it rather than typing it:

```
bash "${CLAUDE_SKILL_DIR}/../linear-habits/scripts/anchor-line.sh" <path> <path>
```

A recheck that finds nothing to change is not a groom: leave the anchor alone and
record what you checked in a comment.

## Template

`${CLAUDE_SKILL_DIR}/templates/ticket.md` holds the seven fields and the anchor line, in order.
