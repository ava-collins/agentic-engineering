#!/usr/bin/env node
// Is a build still an uncommitted, unpushed diff, and what exactly is in it?
//
//   node worktree-state.ts --start <commit> --branch <name> [--diff <file>]
//
// Run it inside the worktree. Prints JSON: the starting commit, HEAD, the
// checked-out branch, the changed files relative to the starting commit, and
// `tree`, a git tree hash of everything a commit made now would contain. Any
// later commit of the same files has that same tree, so the two can be compared.
//
// With --diff, also writes the full patch, new files included, to that file.
//
// Exit codes:
//   0  on the named branch, nothing committed, nothing pushed
//   1  something was committed, the branch is on origin, or another branch is
//      checked out (the JSON is still printed)
//   2  the repository, origin or the starting commit could not be read
//
// Never changes the worktree or its index.
//
// No dependencies. Node.js 24 runs this file directly.

import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { cannotTell, git } from './lib.ts';

type State = {
  start: string;
  head: string;
  branch: string; // empty when HEAD is detached
  tree: string;
  files: { status: string; path: string }[];
  committed: boolean;
  pushed: boolean;
};

let startRef: string | undefined;
let branchName: string | undefined;
let patch: string | undefined;
try {
  const { values } = parseArgs({
    options: { start: { type: 'string' }, branch: { type: 'string' }, diff: { type: 'string' } },
  });
  startRef = values.start;
  branchName = values.branch;
  patch = values.diff;
} catch (error) {
  cannotTell((error as Error).message);
}
if (startRef === undefined || branchName === undefined) {
  cannotTell('usage: worktree-state.ts --start <commit> --branch <name> [--diff <file>]');
}

const top = git(['rev-parse', '--show-toplevel']);
if (top.status !== 0) cannotTell(top.stderr);
const cwd = top.stdout.replace(/\n$/, '');

/** Runs git at the repository root and gives up with exit 2 if it fails. */
function read(args: string[], env?: NodeJS.ProcessEnv): string {
  const r = git(args, { cwd, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...env } });
  if (r.status !== 0) cannotTell(r.stderr || `git ${args[0]} failed`);
  return r.stdout;
}

/** The tree a commit of the current files would have, built in a scratch index. */
function currentTree(): string {
  // Ask git for the index: in a linked worktree it is not at .git/index.
  const index = resolve(cwd, read(['rev-parse', '--git-path', 'index']).replace(/\n$/, ''));
  const scratch = mkdtempSync(join(tmpdir(), 'worktree-state-'));
  // cannotTell() exits the process, which skips `finally`.
  process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
  const env = { GIT_INDEX_FILE: join(scratch, 'index') };
  // Starting from an empty index would silently drop tracked files that match an
  // ignore rule, so a missing index is an error.
  try {
    copyFileSync(index, env.GIT_INDEX_FILE);
  } catch (error) {
    cannotTell((error as Error).message);
  }
  read(['add', '-A'], env);
  return read(['write-tree'], env).trim();
}

const start = read(['rev-parse', '--verify', '--quiet', `${startRef}^{commit}`]).trim();
const head = read(['rev-parse', '--verify', 'HEAD']).trim();
const branch = read(['branch', '--show-current']).trim();

// Ask origin itself. A local record of what was pushed can be out of date.
read(['remote', 'get-url', 'origin']);
const pushed = read(['ls-remote', '--heads', 'origin', `refs/heads/${branchName}`]).trim() !== '';

const tree = currentTree();

const fields = read(['diff', '--no-renames', '--name-status', '-z', start, tree]).split('\0');
const files: State['files'] = [];
for (let i = 0; i + 1 < fields.length; i += 2) {
  files.push({ status: fields[i], path: fields[i + 1] });
}

if (patch !== undefined) {
  // git writes the file itself, so content that is not UTF-8 survives. The
  // options undo personal diff settings that would make the patch unusable.
  read([
    ...['-c', 'diff.noprefix=false', '-c', 'diff.mnemonicPrefix=false'],
    ...['diff', '--no-renames', '--binary', '--no-color', '--no-ext-diff', '--no-textconv'],
    ...[`--output=${resolve(patch)}`, start, tree],
  ]);
}

const state: State = { start, head, branch, tree, files, committed: head !== start, pushed };
console.log(JSON.stringify(state, null, 2));
process.exitCode = state.committed || state.pushed || branch !== branchName ? 1 : 0;
