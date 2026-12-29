---
name: linear-habits
description: Use before any write to Linear - before posting a comment, editing an issue description, moving a status, assigning an issue, adding a relation, or posting a project update. Also use when deciding whether progress belongs in a comment or in the description, and when a plan change reopens a groomed issue.
---

# Linear habits

An issue gets claimed, built, reviewed and closed, often by four different
sessions, and every one of them writes to Linear. Left to guess, each session
invents its own habits. These are the rules, so none of them has to.

Every rule below names an outcome ("post a comment", "move the issue to Done"),
never a tool, because each client names the Linear MCP server's tools
differently.

## Writers

Only the coordinating session writes to Linear. Workers and reviewers propose.

Read every write back and compare it with what you meant to write. If they
differ, fix it and read it back again. A write you did not read back is a write
you hope happened.

## The description is the contract

The description holds the seven grooming fields, with the anchor line last. It
has one current version.

Claims, progress, evidence, blockers and handoffs are comments. None of them
edits the description.

Do not tick off acceptance criteria inside the description as the work goes. The
next session then reads a contract that says the work is half done, and nothing
says who changed it or why.

## A change of plan

A change of plan is the only thing that edits the description. It:

1. edits the description,
2. replaces the anchor line, then
3. posts a comment with what changed, why, and the old and new anchor.

If any of the seven fields changed, the issue goes back to Backlog until both
grooming gates pass again.

A recheck that changes nothing leaves the description and its anchor alone, and
posts a comment naming the commit it checked.

## The anchor line

Exactly this form:

```
Anchor: <full commit hash> <YYYY-MM-DD> -- <path> <path>
```

The commit is a pushed commit whose code you read. The date is the day you read
it. The paths are the ones the issue leans on.

A groomed project carries the same line in its description, with every path its
issues cite.

Generate it rather than typing it:

```
bash "${CLAUDE_SKILL_DIR}/scripts/anchor-line.sh" <path> <path>
```

## Statuses

Each move has one trigger, and only the coordinating session makes it.

| From | To | Trigger |
|---|---|---|
| Backlog | Ready | both grooming gates pass and the owner approves |
| Ready | In Progress | the claim: the issue is assigned, with a comment naming the worker and the anchor |
| In Progress | Done | after the evidence comment |
| any | Backlog | a recheck or a plan change reopens it |

Every move gets a comment saying why.

A blocked issue keeps its status and gets a comment naming the blocker and the
next step, plus a blocked-by relation when the blocker is another issue. A status
says where the work is; a blocker says why it stopped.

Status names differ between Linear teams, and many have no Ready. The project's
`CLAUDE.md` says which of its statuses stands for each name here. If it does not
and a name is missing from the team, ask before moving anything.

## Project updates

Post one at the end of every session that moved a status or changed the project's
health.

Health counts only issues that were started and then got stuck. An issue waiting
its turn behind another issue is not blocked.

| Health | When |
|---|---|
| On track | no started issue is stuck |
| At risk | every stuck issue has a next step |
| Off track | one does not |

The body names the commit `main` is at, then Done, Next and Blocked, each a list
of issue keys or "None". Blocked lists only the stuck issues.
