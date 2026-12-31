# Design decisions

Why `work-issue` is built the way it is, and what was turned down.

[Back to the overview](../README.md)

## Where it started

The grooming and Linear skills are adapted from Steve Kinney's
[Agentic Engineering Playbook](https://stevekinney.com/courses/agentic-engineering-playbook). The
course also has a [delivery loop](https://stevekinney.com/courses/agentic-engineering-playbook/delivery-loop),
which takes an issue through build, review and release, and pushes and merges along the way.

I wanted to keep committing and merging in my own hands, and the loop relied on tools my projects did
not have. So I kept its principles and designed `work-issue` around a different stopping point.

## Automate the middle, and keep both ends

The owner approves each issue before it is built, and commits and merges after. Agents do everything
between.

Deciding what to build and accepting the result are where a person's judgment matters most. Claiming
the issue, making a worktree, running checks and collecting evidence take time but little judgment.

The cost is that work waits for the owner twice: once at the diff, and once at the merge.

## Instructions, plus small scripts

| Approach | Trade-off |
| --- | --- |
| Instructions only | Quickest to write, but "never commit" depends on agents following text |
| **Instructions plus small check scripts** (chosen) | Yes-or-no facts get a script and judgments get an agent, at the cost of a few scripts to test and maintain |
| A program that runs every step | Most predictable, but harder to stop and ask a question, and a lot to build before the loop has worked once |

Three questions became scripts, because each has one right answer that an agent could get wrong:

- Does the issue still match the code it was groomed against?
- Is the build still uncommitted and not pushed, and exactly what is in it?
- Did CI pass for this exact commit?

A script can report that an agent committed something, but it cannot prevent it. If that happens, the
run stops and says so.

## Compare contents, not commits

A commit made after the review has a new hash even if its files are the same, so commit hashes cannot
show that the reviewed code is the code in the pull request. A git tree hash depends only on the
files.

The state script works out the tree hash that a commit would have, using a temporary copy of the git
index so that the real one is not touched. `finish` compares it with the pull request.

## A reviewer with no backstory

The reviewer gets the issue, the diff and the evidence. It is not told how the worker reasoned,
because a good explanation can make a wrong change look right. The coordinator cannot overrule its
verdict, and each fix round gets a new reviewer.

## Prove that the check can fail

A check that passes on correct code shows little if it would also pass on broken code. When an issue
describes a wrong build, the coordinator makes that wrong build, watches the check fail, and then
restores the code. It compares the tree hash before and after, so the wrong build cannot be left
behind.

## Stop after two rounds

An agent that keeps failing can keep trying for a long time. After two fix rounds the run stops and
shows what is unresolved.

## One issue at a time

`work-issue` does not run a queue or build issues in parallel. I wanted it to work several times on
single issues before adding either.

## Read next

- [How it works](how-it-works.md): the steps these decisions produced
- [Case study: the NEWS trial](case-study-news.md): how they held up
