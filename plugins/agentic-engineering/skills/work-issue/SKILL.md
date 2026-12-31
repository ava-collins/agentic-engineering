---
name: work-issue
description: Use when Ava asks to build, continue or resume one Ready Linear issue by its key, asks which issues are ready to build, or asks whether an issue's PR is clear to merge.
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
| `finish <issue>` | Says whether the issue's open PR is clear to merge, and closes the issue out after the merge |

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

## `finish`

You judge the PR; you never change it. Never commit, push, merge, fix code, write on
the PR, or rerun a failed job. A problem means "not clear", not a fix round.

Every run starts over. Redo each local check and review below, and reuse nothing from
an earlier `finish` comment. Only CI results carry over, because GitHub holds them.

Work from the main checkout: if this session is in a worktree, leave it with
`ExitWorktree` and `keep`.

### 1. Find the issue, claim and PR

The newest claim comment names the branch and starting commit. A stop comment counts
only if it is newer than that claim. If there is no claim comment, say so and stop.

Run `git fetch origin`, then
`gh pr list --head <branch> --state all --json number,url,state,baseRefName,headRefOid`.

| PRs for the branch | Do |
|---|---|
| Exactly one open | Continue |
| None open, one merged | Go to "After the merge" |
| None, only closed ones, or several open | Say so and stop. Change nothing. |

Before a merge, the issue must be In Progress or in the open-PR status. Otherwise say so
and stop, changing nothing. If it is In Progress, move it to the open-PR status, if the
project has one. The comment in step 7 gives the reason for the move.

If the PR's base is not the default branch, that is a "not clear" reason, naming the base.

**After any problem from here on, carry on** with every step that can still run, so Ava
gets all the reasons at once. A row nobody reached is `not checked`, never `met`.

### 2. Compare the code

`<head>` is the PR's `headRefOid`. If git does not have it, run
`git fetch origin pull/<number>/head`. Compare `git rev-parse <head>^{tree}` with
`Tree` in the stop comment. The state script does not apply here.

Treat the PR as **different** if the trees differ, no stop comment counts, it says
`blocked`, it has no tree hash, or the issue's activity shows that any of the seven
ticket fields changed after it.

- **Same:** the stop comment's rows stand.
- **Different:** tell Ava what differs. Her own edits are expected, not an error. Then
  recheck, carrying no row over from `build`:
  1. `git worktree add --detach .claude/worktrees/<key>-check <head>`, and run setup there.
  2. Run every acceptance check in the issue, its faulty version, and every check the
     project lists. Restore the code after the faulty version, and see that
     `git status --porcelain` is empty.
  3. Save `git diff $(git merge-base <head> origin/<default>) <head>` as the patch, so
     changes merged in from the default branch are not taken for this issue's work. Give
     a new `agentic-engineering:diff-reviewer` the paths of the issue, the patch, that
     worktree and your rows. Its verdict stands: `fail` is a "not clear" reason.
  4. Remove the worktree.

### 3. Read CI for that commit

```
node "${CLAUDE_SKILL_DIR}/scripts/ci-status.ts" <head>
```

Give it the PR's head commit, never the branch's newest run. If it lists no runs, or a
workflow that runs on `pull_request` has no such run yet, look again for 2 minutes
before you accept the list.

| Exit | Do |
|---|---|
| 0 | Continue |
| 1 | "Not clear": CI failed. Name the runs. |
| 2 | "Not clear": CI could not be read. Give the reason. |
| 3 | Wait in the background, up to 30 minutes, then "not clear: CI has not finished", naming the runs |
| 4 | "Not clear": no CI run for this commit |

The script shows only the latest attempt of each run. For a run with `attempt` above 1,
read the earlier ones with `gh run view <id> --attempt <n>`:

- **The issue's Check asks for repeat runs:** any failed attempt is "not clear", whoever
  started it.
- **It does not:** the latest attempt decides. Name the earlier failure in the comment.

**Repeat runs.** Start them only if the issue's Check asks, only when the latest attempt
passed, and always on the same run: `gh run rerun <id>`. The first pass counts as one.
Wait for each to finish before the next. Record what each attempt's log shows.

### 4. Settle the `needs CI` rows

Read the log of every run of `<head>` that has the step:
`gh run view <id> --log`, with `--attempt <n>` for repeats. The row is `met` only if every
one shows what it asks for. Link each run and quote the line. If one does not show it, the
row is `failed`.

### 5. Check the merged result

Skip this if `origin/<default>` is still the starting commit. Otherwise:

1. `git worktree add --detach .claude/worktrees/<key>-merge origin/<default>`
2. In it, `git merge --no-commit --no-ff <head>`. A conflict is a "not clear" reason.
3. If it merged, run setup and every check the project lists. A failure is a "not clear"
   reason.
4. `git merge --abort` if a merge is in progress, then remove the worktree.

### 6. Look again

Just before answering, run `git fetch origin` and read the PR and CI again.

- The PR's head changed: start `finish` over from step 1.
- The default branch moved: repeat step 5.
- CI changed: repeat steps 3 and 4.

### 7. Answer

The answer is `clear to merge` only if there is no "not clear" reason and every row is
`met` or `needs deploy`. List the `needs deploy` rows separately; they do not block the
merge.

See that no `-check` or `-merge` worktree is left. If one has changes from a check you
ran, `git restore` them and delete only files the checks made, then remove it without
`--force`.

Post one `work-issue: finish` comment, clear or not, and read it back. If the run moved
the issue's status, post the project update by the same rule as `build`. Then tell Ava the
answer, the reasons and the default-branch commit it was judged against.

### After the merge

Find the newest `work-issue: finish` comment.

- **It says `clear to merge` for the PR's last commit** (its `headRefOid`):
  - No `needs deploy` rows: move the issue to Done if it is not there, and say why in a
    `work-issue: after merge` comment.
  - `needs deploy` rows: unless every one is already recorded as `met`, move the issue to
    In Progress. Ask Ava for the results you cannot observe yourself. Record each in a
    `work-issue: after merge` comment, with every row and its latest result; rows without
    one stay `needs deploy`. Results in earlier `after merge` comments count. When all are
    `met`, move the issue to Done. A `failed` one keeps it In Progress: name it.
- **Anything else:** say the merge has no final evidence, and stop. Change nothing.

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

A `finish` table may also say `not checked`.

```
work-issue: finish

* PR: <url>
* Commit: <full hash>
* Tree matches the reviewed diff: yes | no, rechecked and reviewed again
* CI: <run links and results>
* Judged against: <default branch> at <full hash>
* Answer: clear to merge | not clear: <reasons>

| Criterion | Command or steps | Result | Observed |
|---|---|---|---|
```

```
work-issue: after merge

* PR: <url>
* Status: Done | In Progress: <what is left, and who>

| Criterion | Command or steps | Result | Observed |
|---|---|---|---|
```
