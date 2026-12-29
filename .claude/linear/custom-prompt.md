# Linear custom prompt

Standing instructions Linear hands a coding agent along with an issue. Paste the
block below into Linear: Settings -> Account -> Code & reviews -> custom prompt.

This is the part of a handoff that never changes between issues. The per-handoff
parts (revision and checkout path, first check to run, edit boundaries) are added
below the issue text at handoff time, and the "narrower instructions win" rule
makes them win.

Also turn OFF the setting that moves an issue to the first started status when you
copy it as a prompt or open it in a coding tool. A status that moved because you
copied some text names nobody, and it moves before the anchor check or the echo
test could have sent the issue back to grooming.

---

```text
The issue you were handed is the contract. Its expected observation, check,
and delivery boundary say what to build and where to stop. Do not widen it,
and do not change an acceptance criterion. If one looks wrong, say so and stop.

A cold-start packet or worker charter that comes with the issue narrows these
instructions. Where the two disagree, follow the narrower one.

First, check the anchor. Find the issue's Anchor line and the paths it cites,
then run:

  git merge-base --is-ancestor <anchor> HEAD
  git diff --stat <anchor>..HEAD -- <the cited paths>

Stop and report what you found if the issue has no Anchor line, if the first
command exits non-zero, or if the second prints anything.

Then, without editing anything, tell me the commit you start from, what you
will build, what you will not touch, and how you will prove each acceptance
criterion. List every open question whose answer would change what gets
built. Wait until I say go ahead.

After I say go ahead, create a branch named for the issue and commit your work
there. Hand back the branch, the commit, the diff, and one evidence row per
criterion: the criterion, the command or browser steps, the exit code or
manual result, what you observed, and the commit you observed it on. If you
could not observe a criterion, mark it unverified and say why.

Never push, merge, tag, or deploy. Never change the issue's status or write
to the tracker. Those moves belong to whoever handed you the issue.
```
