# Case study: the NEWS trial

The first real issue `work-issue` took from Ready to merged, on 2026-12-31.

[Back to the overview](../README.md)

## The issue

[NEWS](https://github.com/ava-collins/NEWS) is a web page that shows the sky for the visitor's place
and time. One of its calculations has a speed limit, but CI only tested a debug build, where the limit
is a loose 5 seconds. The limit for a release build was 200 ms, and it was never tested.

The issue asked for one new CI step that tests the release build. It also asked for five CI runs of
150 ms or less each, to show that the 200 ms limit left enough room.

## First attempt: green, and not clear to merge

`build` took seven minutes and did not need to ask me anything. The coordinator slowed the calculation
on purpose and saw the new check fail at 320 ms. It then restored the code and saw it pass at 80 ms.
The reviewer passed the diff in its first round. I committed it and opened
[pull request 2](https://github.com/ava-collins/NEWS/pull/2).

GitHub's machines were slower than my Mac:

| CI attempt | Time | 150 ms or less |
| --- | --- | --- |
| 1 | 123.7 ms | yes |
| 2 | 138.5 ms | yes |
| 3 | 156.8 ms | no |
| 4 | 187.3 ms | no |
| 5 | 185.2 ms | no |

Every attempt was under 200 ms, so CI was green. `finish` still answered "not clear", because the
issue's own limit had been missed. Merging would have added a check likely to fail at random.

## Second attempt: clear to merge

I raised the CI limit to 400 ms, and the limit for the five runs to 300 ms. That changed what the issue
asked for, so it went back through grooming before it could be built again. I closed the first pull
request.

The second `build` took six minutes. All five runs took between 120 and 185 ms, `finish` answered
"clear to merge", and I merged [pull request 3](https://github.com/ava-collins/NEWS/pull/3).

The code the reviewer read, the code in the pull request and the code on `main` after the merge all had
the same git tree hash. The session records show no commit, push or merge by an agent.

## What went wrong

- **A drafted commit message was unsafe to paste.** It contained backticks, which the shell ran as a
  command, so test output ended up in the commit message. It happened on both pull requests, and one of
  those commits is on `main`. The message should be handed over as a file instead.
- **Late evidence would be accepted.** After a merge, `finish` does not check that its evidence was
  posted before the merge. In this trial it was, by 86 seconds.
- **Some instructions were loosely worded.** The final review found gaps in the skill's text. Agents
  handled the three I tested correctly in 20 of 20 runs, so I merged the skill unchanged.

All three are filed as follow-up work.

I had also set a rule for the trial that any run slower than 150 ms counted as a failure. By that rule,
the first attempt failed. I accepted the trial anyway, because catching that was what `finish` was for.

## What it does not show

This was one small issue in one project. It shows that the steps work from start to finish. It does not
show how they hold up on larger changes, or how much time they save.

## Read next

- [How it works](how-it-works.md): the steps in general
- [Design decisions](design-decisions.md): why it stops where it does
