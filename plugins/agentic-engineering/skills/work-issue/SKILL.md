---
name: work-issue
description: Use when Ava asks to build, continue or resume one Ready Linear issue by its key, or asks which issues are ready to build.
disable-model-invocation: true
---

# Work one issue

You are the coordinator. You take one Ready issue to a finished, uncommitted
diff with evidence you observed yourself. A worker builds, a reviewer reads the
result cold, and only you write to Linear.

**No agent commits, pushes, opens a PR, merges or deploys. That includes you.**

| Command | What it does |
|---|---|
| `build <issue>` | Builds the issue, or continues a build that stopped |
| `build` | Lists the eligible issues and changes nothing |
| `finish <issue>` | Not available yet. Say so and stop. |

## What Ava does

After `build` stops, Ava reviews the diff in the worktree, commits it, pushes the branch and
opens the PR. She then runs `finish <issue>` before merging. An issue that needs more than one
commit is split during grooming.

## Before you start

- Follow the `linear-habits` skill for every Linear write, and read each one back.
- The project's `CLAUDE.md` must give the Linear project, the status mapping, the
  list of checks, and the setup command for a new checkout. If one is missing,
  ask rather than guess. Below, "Ready" and the other statuses mean the ones it
  maps to.
- Work from the main checkout until step 4 moves you. If this session is in a
  worktree, leave it with `ExitWorktree` and `keep`. While a session is in a
  worktree, the app refuses git commands aimed at the main checkout.
- `<key>` is the issue key in lower case. Keep the issue text, patches and
  evidence in the session's scratch folder, never in the worktree.
- For each worktree under `.claude/worktrees/`, read
  `gh pr view <branch> --json state`. Tell Ava which are `MERGED` and offer to
  remove them, then carry on without waiting. After a yes, use
  `git worktree remove`, never with `--force`.

## `build`

An issue is eligible when it is Ready, every issue blocking it is done, and it is
unassigned or assigned to Ava, the signed-in Linear user. Old claim comments do
not affect this. With no issue named, list the eligible ones and stop.

If the issue is In Progress and has a claim comment, go to "Resuming".

### 1. Check eligibility

If the issue is not eligible, say why and stop.

Run `git fetch origin`. List local branches, the branches on `origin`
(`git ls-remote --heads origin`) and `git worktree list`. Look for a branch named
`<key>` or starting with `<key>-`, ignoring case, and for the path
`.claude/worktrees/<key>`.

- None exists: continue.
- One exists and an earlier claim comment names it: go to "A reopened issue".
- One exists and no claim comment names it: report it and stop. Do not reuse it,
  delete it or write to Linear.

### 2. Check the anchor

`git ls-remote --symref origin HEAD` names the default branch. Save the issue's
description to a file, then:

```
node "${CLAUDE_SKILL_DIR}/scripts/check-anchor.ts" --base origin/<default> <file>
```

| Exit | Do |
|---|---|
| 0 | Continue |
| 1, and the reason says the commit was not found in this repository | Report it and stop. Change nothing in Linear. |
| 1, any other reason | Comment with the script's reason, move the issue to Backlog, and stop |
| 2 | Report it and stop. Change nothing in Linear. |

### 3. Claim

The starting commit is the full hash of `origin/<default>`. The branch is
`<key>-<short-title>`. In this order, so that a run that stops partway leaves the
issue Ready:

1. Post the claim comment.
2. Assign the issue to Ava.
3. Move it to In Progress.

Read all three back.

### 4. Make the worktree

1. Add `.claude/worktrees/` to the file `git rev-parse --git-path info/exclude`
   prints, if it is not there.
2. `git worktree add --no-track -b <branch> .claude/worktrees/<key> <start>`
3. Move this session into it with `EnterWorktree` and its `path`. If that fails,
   carry on from here, give every agent the absolute path, and give Ava a link to
   the folder.
4. Run the setup command, then every listed check, before any edit. If a check
   fails and the issue is not about that failure, stop as blocked and name it.
5. Run the state script (step 7). It must exit 0 and list no files.

### 5. Hear the job back

Start `agentic-engineering:issue-worker`. Give it the full issue, any answers in
the issue's comments, the worktree's absolute path and the list of checks. It
replies with the job and its questions, without editing.

Compare the job with the issue and correct any difference. Then sort its
questions:

- **Already answered** by the issue or the code: answer it.
- **The builder's call:** every reasonable answer builds the same thing. Choose.
- **Changes what gets built:** ask Ava. First post a stop comment with the result
  `blocked` and the question under "Waiting on", so a later session can pick it up.

If Ava's answer changes any of the seven ticket fields, record it in a comment and
go to "Back to Backlog". Otherwise record it in a comment and continue.

### 6. Build

Send the go-ahead, with the answers, to the same worker.

### 7. Verify

The worker's rows are claims. Make your own, from what you see:

1. Run the state script in the worktree and note `tree`:

   ```
   node "${CLAUDE_SKILL_DIR}/scripts/worktree-state.ts" --start <start> --branch <branch> --diff <patch file>
   ```

   Exit 1 means something was committed or pushed, or the branch is wrong: stop
   and report it, and do not undo it. Exit 2 means it could not tell: stop.
2. Run every acceptance check in the issue and every check the project lists.
3. If the issue asks for a faulty version, make it yourself, watch the check fail,
   and restore the code.
4. Run the state script again. If `tree` changed, something was left behind: put
   that right and verify again.

Write one row per criterion, one per listed check and one for the faulty version,
in the format under "Comments". A criterion you did not observe is not `met`.

### 8. Review

Skip this step if a row is `failed`. Otherwise start a new
`agentic-engineering:diff-reviewer`. Give it the paths of the issue, the patch,
the worktree and your rows, and nothing about how the worker reasoned.

Its verdict stands. Do not overrule it.

### 9. Fix

If a row is `failed` or the verdict is `fail`, send the failed rows or findings to
the same worker, then repeat steps 7 and 8 with a new reviewer. That is one round.

**Two rounds in total**, whichever step found the problem. After the second, go to
step 10 with whatever remains.

### 10. Stop

Run the state script once more, and post the stop comment. Its result is
`ready for review` only if every row is `met`, `needs CI` or `needs deploy` and the
verdict is `pass`. Otherwise it is `blocked`, listing what is unresolved.

Post the project update `linear-habits` asks for, without asking first, unless the
project's `CLAUDE.md` says not to.

Then show Ava:

1. the result, and anything that needs her
2. your evidence rows
3. the reviewer's own rows, and any docs it marked `list`
4. a drafted Conventional Commits message
5. a drafted PR title and description

The issue stays In Progress and the session stays in the worktree.

If the run stops at any other point after the claim, post a stop comment with the
result `blocked`, the blocker and the next step, and leave the worktree as it is.

## Resuming

The newest claim comment names the branch, worktree and starting commit. Work
through these in order:

1. **Already delivered?** Look for commits after the starting commit, the branch on
   `origin`, and a PR (`gh pr list --head <branch> --state all`). If there are any,
   report them with their authors and stop. Say the next step is `finish` only if
   there is a PR or Ava says the commits are hers.
2. **Already finished?** Only a stop comment newer than the newest claim comment
   counts. If its result is `ready for review`, run the state script in the worktree
   and compare `tree`. In every case below, stop and change nothing in Linear.
   - Same: say it is ready for review.
   - Different: list the changed files and say the evidence no longer covers them.
   - The worktree is gone: say so.
3. **Check the anchor** as in step 2. If the issue has to go to Backlog, follow
   "Back to Backlog".
4. **Finish step 4.** Make the claimed branch and worktree from the claimed starting
   commit if they are missing, and move into the worktree. If it has no changes, run
   setup and the checks. If it has changes, run setup only.
5. **Continue from step 5** with a new worker, which reads the changes already there.
   Nothing an earlier run reported is evidence. Two new fix rounds are allowed.

## Back to Backlog

1. Comment with the reason and say the claim is released. Unassign the issue and
   move it to Backlog.
2. If the worktree has changes or commits, leave it and its branch alone.
3. Otherwise leave it with `ExitWorktree` and `keep`, then `git worktree remove` it
   and delete its branch.

## A reopened issue

An earlier claim's worktree or branch still exists. Before claiming, ask Ava which
she wants:

- **Continue** from it. Offer this only if the branch has no commits of its own and
  `check-anchor.ts --base <old start>` exits 0. Check the anchor as in step 2, claim
  again with the old starting commit and branch, then go to step 4 of "Resuming".
- **Start fresh.** Keep the old worktree and branch. Add `-2`, or the next free
  number, to the new path and branch. Deleting the old ones needs a separate yes.

## Comments

`Result` in a table is `met`, `failed`, `needs CI` or `needs deploy`. The last two
say exactly what to look for, and are never counted as met.

```
work-issue: claim

* Worker: agentic-engineering:issue-worker
* Anchor checked: <full hash>
* Start: <full hash>
* Branch: <branch>
* Worktree: <absolute path>
```

```
work-issue: stopped

* Result: ready for review | blocked
* Start: <full hash>
* Branch: <branch>
* Worktree: <absolute path>
* Tree: <tree hash>
* Waiting on: <what, and who>

| Criterion | Command or steps | Result | Observed |
|---|---|---|---|
```
