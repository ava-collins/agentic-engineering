# The Agentic Engineering plugin

Three skills and three agents for Claude Code that take a Linear issue from draft to a pull request
that is clear to merge. [How it works](../../docs/how-it-works.md) explains the steps.

[Back to the overview](../../README.md)

## What you need

- [Claude Code](https://claude.com/claude-code), with Linear's MCP server connected
- Git and Node 24
- The GitHub CLI, `gh`, signed in. Only `work-issue` uses it
- CI on GitHub Actions, for `work-issue finish`

## Install

```bash
claude plugin marketplace add ava-collins/agentic-engineering
claude plugin install agentic-engineering@agentic-engineering
```

## Set up a project

The skills read these from the project's `CLAUDE.md`, and ask if one is missing:

- the Linear project and team
- which of your Linear statuses stand for Backlog, Ready, In Progress and Done
- the checks to run, usually the same ones CI runs
- the command that sets up a new checkout

This repository's [CLAUDE.md](../../CLAUDE.md) is an example.

`work-issue` is written for me, and its instructions call the owner "Ava". Change the name if you use
it yourself.

## Skills

| Skill | Use it to |
| --- | --- |
| [groom-issue](skills/groom-issue/SKILL.md) | Turn a draft into an issue that is ready to build. It uses a [ticket template](skills/groom-issue/templates/ticket.md) |
| [linear-habits](skills/linear-habits/SKILL.md) | Keep comments, statuses and descriptions consistent. Claude uses it before any write to Linear |
| [work-issue](skills/work-issue/SKILL.md) | Build one Ready issue, then find out whether its pull request is clear to merge. It runs only when you ask for it by name |

```text
/agentic-engineering:work-issue build            list the issues that are ready to build
/agentic-engineering:work-issue build <issue>    build one, or continue one that stopped
/agentic-engineering:work-issue finish <issue>   judge its open pull request, or close it after the merge
```

## Agents

| Agent | Does | Can edit |
| --- | --- | --- |
| [ready-reviewer](agents/ready-reviewer.md) | Reads a draft issue cold and lists the choices it leaves open | No |
| [issue-worker](agents/issue-worker.md) | Says the job back, then builds it in a worktree | Yes |
| [diff-reviewer](agents/diff-reviewer.md) | Reads a finished diff cold and gives a verdict on each criterion | No |

## Scripts

The skills run these. The TypeScript ones run directly on Node with nothing to install, and exit with 2
when they could not find the answer.

| Script | Answers |
| --- | --- |
| `groom-issue/scripts/check-structure.ts` | Does the draft have all seven fields, filled in? |
| `linear-habits/scripts/anchor-line.sh` | Prints the line that ties an issue to a commit and its files |
| `work-issue/scripts/check-anchor.ts` | Have the files the issue relies on changed since it was groomed? |
| `work-issue/scripts/worktree-state.ts` | Is the build still uncommitted and not pushed, and what is in it? |
| `work-issue/scripts/ci-status.ts` | Did GitHub Actions pass for this exact commit? |

## Change it

The `work-issue` scripts have tests. From the root of the repository:

```bash
node --test "plugins/agentic-engineering/skills/*/scripts/tests/*.test.ts"
```

Then check that the plugin is still valid:

```bash
claude plugin validate plugins/agentic-engineering
```
