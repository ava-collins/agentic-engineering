# Agentic Engineering

A Claude Code plugin that takes a Linear issue from a rough draft to a pull request that is clear
to merge. Agents groom the issue, build it, check it and review it. A person approves the issue,
commits the code and merges it.

It is for a developer who wants agents to do more of the work without giving up control of what
ships.

## Overview

```mermaid
flowchart LR
  draft[Draft issue] --> groom[groom-issue]
  groom --> approve([Person approves])
  approve --> build[work-issue build]
  build --> pr([Person reviews, commits, opens PR])
  pr --> finish[work-issue finish]
  finish --> merge([Person merges])
```

Four ideas shape the design:

- **Agents never commit, push or merge.** A build ends as an uncommitted diff with its evidence.
  A script checks that nothing was committed and that the branch was not pushed.
- **Facts get a script, and judgments get a fresh reader.** Whether CI passed for one exact commit
  is a script's exit code. Whether a diff meets the issue is decided by an agent that never saw how
  it was built.
- **A worker's report is a claim.** The coordinating session runs every check again itself and
  records what it saw.
- **"Cannot tell" is its own answer.** The plugin's TypeScript scripts use exit code 2 when they
  could not find out, so a check that broke is never mistaken for a pass.

### It has said no to a green build

The first real issue it took on was a speed check for [NEWS](https://github.com/ava-collins/NEWS),
another of my projects. CI passed on the
[first pull request](https://github.com/ava-collins/NEWS/pull/2), but the issue also asked for five
runs of 150 ms or less, and three were slower. `finish` answered "not clear", and I closed the pull
request without merging it.

I raised the limits in the issue, and it was built again from the start. All five runs met the new
300 ms limit, and the [second pull request](https://github.com/ava-collins/NEWS/pull/3) was merged.
The merged code had the same git tree hash as the code the reviewer had read.

## Contents

`plugins/agentic-engineering` is the plugin:

| Part | What it does |
| --- | --- |
| `groom-issue` skill | Checks that an issue names one outcome, a check that would catch a wrong build, and a place to stop |
| `linear-habits` skill | Keeps every write to Linear consistent, whichever session makes it |
| `work-issue` skill | `build` takes one Ready issue to a reviewed, uncommitted diff. `finish` says whether its pull request is clear to merge |
| `ready-reviewer` agent | Reads a draft issue cold and lists the choices it leaves open |
| `issue-worker` agent | Builds one issue in its own git worktree, after saying the job back |
| `diff-reviewer` agent | Reads the finished diff cold and gives a verdict on each criterion |

`.claude` links to those skills and agents, so sessions in this repository use the plugin they are
changing.

`.claude-plugin` lists the plugin so that Claude Code can install it from this repository.

`scripts` holds the check that every doc is linked from the README above it and that no relative link is
broken. It runs in CI with the tests.

## Docs

### Architecture

- [How it works](docs/how-it-works.md): an issue's path from draft to merged, and who does what at
  each step

### Decisions

- [Design decisions](docs/design-decisions.md): why agents stop at a diff, what became a script, and
  the approaches that were turned down
- [Case study: the NEWS trial](docs/case-study-news.md): the first real issue, with its evidence and
  what the trial left unfixed

### Using it

- [The plugin](plugins/agentic-engineering/README.md): what a project needs before using it, and each
  skill, agent and script
- [Agent instructions](CLAUDE.md): how this repository tracks and checks its own work

## Commands

Install the plugin:

```bash
claude plugin marketplace add ava-collins/agentic-engineering
claude plugin install agentic-engineering@agentic-engineering
```

Run the tests. They need Node 24 and git, with nothing to install:

```bash
node --test "plugins/agentic-engineering/skills/*/scripts/tests/*.test.ts"
```

## Credits

The grooming and Linear skills and the `ready-reviewer` agent are adapted from Steve Kinney's
[Agentic Engineering Playbook](https://stevekinney.com/courses/agentic-engineering-playbook). Two of
the four ideas above are his too: giving facts to scripts and judgments to fresh readers, and
treating a worker's report as a claim. `work-issue`, its scripts and its two agents are my extension
of that approach. [NOTICE.md](NOTICE.md) lists the files that contain his text.

## License

[The Unlicense](LICENSE), except for the text listed in [NOTICE.md](NOTICE.md).
