#!/usr/bin/env node
// Does a ticket still match the code it was groomed against?
//
//   node check-anchor.ts --base <commit> [description file]
//
// Reads an issue description from the file, or from standard input when there
// is none, and finds its anchor line:
//
//   Anchor: <full commit hash> <YYYY-MM-DD> -- <path> <path>
//
// Compares the anchor commit with --base. HEAD and local edits do not matter.
//
// Exit codes:
//   0  the anchor holds: the cited paths are the same in both commits
//   1  it does not hold (each reason printed)
//   2  the description, the repository or --base could not be read
//
// No dependencies. Node.js 24 runs this file directly.

import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { cannotTell, git } from './lib.ts';

function fail(...reasons: string[]): never {
  for (const reason of reasons) console.error(reason);
  process.exit(1);
}

let base: string | undefined;
let file: string | undefined;
try {
  const args = parseArgs({ options: { base: { type: 'string' } }, allowPositionals: true });
  base = args.values.base;
  file = args.positionals[0];
} catch (error) {
  cannotTell((error as Error).message);
}
if (base === undefined) cannotTell('usage: check-anchor.ts --base <commit> [description file]');

let description: string;
try {
  description = readFileSync(file ?? 0, 'utf8');
} catch (error) {
  cannotTell((error as Error).message);
}

// Paths in an anchor are relative to the repository root, wherever this runs.
const top = git(['rev-parse', '--show-toplevel']);
if (top.status !== 0) cannotTell(top.stderr);
const cwd = top.stdout.replace(/\n$/, '');

const isCommit = (ref: string) => git(['cat-file', '-e', `${ref}^{commit}`], { cwd }).status === 0;
if (!isCommit(base)) cannotTell(`base commit ${base} not found`);

const line = description.split(/\r?\n/).findLast((l) => l.startsWith('Anchor:'));
if (line === undefined) fail('no Anchor line in the description');

// Linear stores rich text, so an anchor read back from it can differ from the
// one written: a dash for `--`, a backslash before punctuation, and asterisks
// where a path had underscores (`__init__` comes back as `**init**`).
const plain = line.replace(/\\([^A-Za-z0-9\s])/g, '$1').replaceAll('*', '_');
const match = /^Anchor:\s+([0-9a-f]{40})\s+\d{4}-\d{2}-\d{2}\s+(?:--|–|—)(?:\s+(.*))?$/.exec(plain.trimEnd());
if (match === null) fail(`malformed Anchor line: ${line}`);

const anchor = match[1];
const paths = (match[2] ?? '').split(/\s+/).filter((path) => path !== '');
if (paths.length === 0) fail('the Anchor line cites no paths');
if (!isCommit(anchor)) fail(`anchor commit ${anchor} not found in this repository`);

const ancestor = git(['merge-base', '--is-ancestor', anchor, base], { cwd });
if (ancestor.status === 1) fail(`anchor commit ${anchor} is not an ancestor of ${base}`);
if (ancestor.status !== 0) cannotTell(ancestor.stderr);

// git diff prints nothing for a path that never existed, which looks unchanged.
const existed = (path: string) =>
  git(['cat-file', '-e', `${anchor}:${path.replace(/\/$/, '')}`], { cwd }).status === 0;
const absent = paths.filter((path) => !existed(path));
if (absent.length > 0) fail(...absent.map((path) => `no such path at the anchor: ${path}`));

const diff = git(
  ['--literal-pathspecs', 'diff', '--no-renames', '--name-only', '-z', anchor, base, '--', ...paths],
  { cwd },
);
if (diff.status !== 0) cannotTell(diff.stderr);
const changed = diff.stdout.split('\0').filter((path) => path !== '');
if (changed.length > 0) fail(...changed.map((path) => `changed: ${path}`));

console.log(`ok: ${paths.length} cited path${paths.length === 1 ? '' : 's'} unchanged since ${anchor}`);
