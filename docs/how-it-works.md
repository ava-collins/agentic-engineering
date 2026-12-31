# How it works

An issue's path from draft to merged, and who does what at each step.

[Back to the overview](../README.md)

## Who does what

| Role | Does | Never does |
| --- | --- | --- |
| **Owner**, a person | Approves the issue, reviews and commits the diff, opens the pull request, merges | |
| **Coordinator**, the main Claude Code session | Runs the steps, repeats every check itself, writes to Linear | Commits, pushes, merges |
| **Worker**, the `issue-worker` agent | Builds one issue in its own worktree | Commits, writes to Linear, widens the issue |
| **Reviewers**, the `ready-reviewer` and `diff-reviewer` agents | Read a draft or a diff cold | Edit anything |

## 1. Groom: is this issue ready to build?

An issue has seven fields: caller, starting state, user action, expected observation, check, failure
witness and delivery boundary. The failure witness is a plausible wrong build, and what the check
would show against it.

A draft passes two gates:

1. **Structure.** A script confirms that all seven fields are there and filled in.
2. **Meaning.** The `ready-reviewer` agent, which has not seen the conversation, lists every choice
   it would have to guess. The issue is ready when none of those guesses would change what gets
   built.

Grooming ends with an anchor line: the commit the issue was checked against, and the files it relies
on. Then the owner approves the issue.

## 2. Build: from a Ready issue to an uncommitted diff

`work-issue build <issue>` does this:

1. **Checks the anchor.** If the files the issue relies on have changed since grooming, it goes back
   to the backlog.
2. **Claims the issue** in Linear, naming the branch, the worktree and the starting commit.
3. **Makes a worktree** and runs the project's checks before any edit, so a failure that was already
   there is not blamed on the new work.
4. **Hears the job back.** The worker says what it will build, what it will leave alone, how it will
   prove each criterion, and what it is unsure of. Questions that would change what gets built go to
   the owner.
5. **Builds.** The worker makes the change and reports one row of evidence for each criterion.
6. **Verifies.** The coordinator runs every check again. If the issue describes a wrong build, the
   coordinator makes it, watches the check fail, and restores the code.
7. **Reviews.** A new `diff-reviewer` gets the issue, the diff and the evidence, but not the worker's
   reasoning. The coordinator cannot overrule its verdict.
8. **Fixes** what was found, for two rounds at most.
9. **Stops,** with the evidence, a drafted commit message and a drafted pull request description.

The owner then reviews the diff, commits it and opens the pull request.

## 3. Finish: is the pull request clear to merge?

`work-issue finish <issue>` judges the pull request and never changes it:

- It compares the pull request's code with the code that was reviewed. If they differ, it runs the
  checks and the review again on what was pushed.
- It reads the CI result for that exact commit, not the branch's newest run.
- It reads the CI logs for any criterion that could only be seen there.
- If the default branch has moved, it tests the merged result in a temporary worktree.

The answer is "clear to merge", or "not clear" with every reason it found. After the owner merges, it
closes the issue. If something can only be checked after a deploy, the issue stays open until that is
done.

## Picking up where a session stopped

Nothing important lives only in a conversation. The claim, the evidence and the result are comments on
the Linear issue, and the code is in the worktree. A new session can continue from those alone.

The stop comment includes a git tree hash, which identifies the exact contents of every file. That is
how a later session can tell whether the evidence still covers the code.

## Read next

- [Design decisions](design-decisions.md): why it works this way
- [Case study: the NEWS trial](case-study-news.md): these steps on a real issue
- [The plugin](../plugins/agentic-engineering/README.md): how to use it in a project
