# Agentic Engineering

A Claude Code plugin that takes Linear issues from draft to merged pull request. Sessions here load the plugin from this checkout.

## Where things are tracked

- Work from a Linear issue takes its scope and criteria from the issue. Do not widen it.
- An issue's description is its contract: report progress, evidence and handoffs in comments, never by editing it. Follow the `linear-habits` skill for every Linear write.
- Work is tracked in the `Agentic Engineering` project, team `AVA`.

| Skill's name | Status here                                    |
| ------------ | ---------------------------------------------- |
| Backlog      | Backlog                                        |
| Ready        | Todo                                           |
| In Progress  | In Progress, then In Review while a PR is open |
| Done         | Done                                           |

## Gates

An issue reaches Ready only after both grooming gates pass:

1. Structure: `node .claude/skills/groom-issue/scripts/check-structure.ts <draft>`
2. Meaning: the `ready-reviewer` subagent, which reads the draft cold.

A draft that passes the structure script has not been groomed. The script checks
that the seven fields exist; only the reviewer checks whether they mean anything.

## Checks

A new checkout needs no setup: there are no packages to install. The scripts run
directly on Node 24.

- `node --test "plugins/agentic-engineering/skills/*/scripts/tests/*.test.ts"`
- `claude plugin validate .`
- `claude plugin validate plugins/agentic-engineering`
- `node --test "scripts/tests/*.test.ts"`
- `node scripts/check-docs.ts`

Every doc is linked from the nearest README above it. `check-docs.ts` fails when one is not.

## Layout

The plugin's source is `plugins/agentic-engineering/`. Most skills and all agents
under `.claude/` are links to it. Other projects on this Mac load the plugin from
this checkout, so a change here reaches them before it is merged.

## Writers

Only the coordinating session writes to Linear. Workers and reviewers propose.
