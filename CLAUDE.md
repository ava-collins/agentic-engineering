# Agentic Engineering

Workshop repository for the Agentic Engineering Playbook.

## Where things are tracked

- Work from a Linear issue takes its scope and criteria from the issue. Do not widen it.
- An issue's description is its contract: report progress, evidence and handoffs in comments, never by editing it. Follow the `linear-habits` skill for every Linear write.
- Work is tracked in the `Agentic Engineering` project, team `AVA`.

| Skill's name | Status here |
|---|---|
| Backlog | Backlog |
| Ready | Todo |
| In Progress | In Progress, then In Review while a PR is open |
| Done | Done |

## Gates

An issue reaches Ready only after both grooming gates pass:

1. Structure: `node .claude/skills/groom-issue/scripts/check-structure.ts <draft>`
2. Meaning: the `ready-reviewer` subagent, which reads the draft cold.

A draft that passes the structure script has not been groomed. The script checks
that the seven fields exist; only the reviewer checks whether they mean anything.

## Writers

Only the coordinating session writes to Linear. Workers and reviewers propose.
