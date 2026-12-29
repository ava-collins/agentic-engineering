---
name: delivery-loop
description: Use when taking queued Ready issues through build, review and release - picking the next eligible issue, handing it to a fresh worker, or closing one out with evidence. Invoke-only, because it pushes and merges.
disable-model-invocation: true
---

# Delivery loop

Takes one argument, the mode:

| Mode | Does |
|---|---|
| `plan` | report what could run, in waves, and change nothing |
| `next` | take one eligible issue through the whole loop |
| `run` | keep going until nothing is eligible or something fails |

Use the `linear-habits` skill for every tracker write along the way.

## Pick one unblocked Ready issue

An issue is eligible when it is Ready, every issue blocking it is done, and
nobody holds a claim on it.

**None is a valid answer.** Report that nothing is eligible rather than inventing
work or offering a draft.

Never put two issues that touch the same files in the same wave. Two workers
editing the same row each pass their own checks and collide at merge. Serialize
them with a blocked-by relation.

## Hand it to a fresh worker

Claim first: assign the issue, move its status, comment with the worker and the
anchor commit, and read the claim back. An invisible claim is not a claim.

Then recheck the plan against the anchor commit, limited to the paths the issue
cites. If any part needs revisiting, the issue goes back to grooming and the loop
moves on.

Give the worker its own checkout, made with `wt switch --create` so the project's
hooks run. Do not use `git worktree add`: the new checkout then has no settings
file and no inspector port, and the development server refuses to start.

If nobody has approved the project's hooks, stop and offer three choices: approve
the hooks, pass `--yes`, or release the claim. Approving hooks is the owner's
call, not the loop's.

The worker's packet is the issue, the design states, the revision and checkout
path, the anchor, the first check to run, and the finish condition. Before it
edits anything, have it say the job back.

Ask for a diff, one evidence row per criterion, and a run of the checks the
repository's affected-check selector picks for that diff. The issue's checks show
the new behavior works; the selector's show nothing else broke.

Only the coordinator writes to the tracker.

## Close out with evidence

Rerun every acceptance check and the selector's checks yourself. A worker's
report is a claim.

Then the gates the issue's delivery boundary names, in order. Stop at the first
one that fails and report it.

1. **Review.** An independent reviewer returns a verdict per criterion. Show the
   reviewer's own rows, not a sentence about them.
2. **CI.** The required checks passed on the exact commit to be merged. A squash
   merge makes a new commit, so compare trees:
   `git rev-parse '<head>^{tree}' '<merged>^{tree}'` prints the same line twice.
3. **Deployment.** The revision serving traffic is the commit that passed, and
   the live smoke check passes.
4. **Closeout.** The issue records the evidence, then moves to Done.

Link the pull request to the issue **without a closing word** - "Part of", not
"Closes". A closing word lets a merge close the issue ahead of these gates,
before a migration has run against live data.

A live check can still fail after the merge. Record the failure and keep the
issue open. A rollback puts the previous version in front of traffic and changes
nothing else, so `main` still holds the change that failed: revert it on `main`
or fix it before anything else merges.

Whoever starts a server stops it before reporting, by its process ID, never by
name.
