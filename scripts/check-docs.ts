#!/usr/bin/env node
// Can a person find every doc by following links from the root README?
//
//   node scripts/check-docs.ts
//
// Two rules, for every Markdown file git tracks or would add:
//   - it is linked from the nearest README.md or index.md above it
//   - its relative links lead to files that are in the repository
//
// Letter case has to match exactly, because a wrong case works on a Mac and
// fails on GitHub. Links in code or comments, full URLs and #fragments are
// ignored. A link to a folder lists that folder's README.md. An image does not
// list anything. Symlinks are skipped. Code that is only indented, with no
// fence around it, is read as text.
//
// Exit codes:
//   0  both rules hold
//   1  at least one problem (each one printed as `<path>: <reason>`)
//   2  the repository could not be read
//
// No dependencies. Node.js 24 runs this file directly.

import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

type Link = { target: string; image: boolean };

function cannotTell(reason: string): never {
  console.error(`cannot tell: ${reason.trim()}`);
  process.exit(2);
}

function git(args: string[], cwd?: string): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.error) cannotTell(r.error.message);
  if (r.status !== 0) cannotTell(r.stderr);
  return r.stdout;
}

/** The text with code and comments taken out, so that only real links are left. */
function withoutCode(text: string): string {
  const kept: string[] = [];
  let fence: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    const mark = /^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence === null) {
      if (mark !== null && !(mark[1][0] === '`' && mark[2].includes('`'))) fence = mark[1];
      else kept.push(line);
    } else if (
      mark !== null &&
      mark[1][0] === fence[0] &&
      mark[1].length >= fence.length &&
      mark[2].trim() === ''
    ) {
      fence = null;
    }
  }
  return kept
    .join('\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, '');
}

function linksIn(markdown: string): Link[] {
  const links: Link[] = [];
  const clean = (target: string) => target.replace(/^<(.*)>$/, '$1');

  const definitions = new Map<string, string>();
  const text = withoutCode(markdown).replace(
    /^ {0,3}\[([^\]]+)\]:\s*(<[^>\n]*>|\S+).*$/gm,
    (_, label: string, target: string) => {
      definitions.set(label.toLowerCase(), clean(target));
      return '';
    },
  );
  // A definition is a link only if something uses it.
  for (const [label, target] of definitions) {
    if (text.toLowerCase().includes(`[${label}]`)) links.push({ target, image: false });
  }

  function inline(part: string): void {
    const pattern =
      /(!?)\[((?:[^[\]]|!?\[[^[\]]*\](?:\([^()]*\))?)*)\]\(\s*(<[^>\n]*>|[^\s()]+(?:\([^\s()]*\)[^\s()]*)*)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
    for (const [, bang, label, target] of part.matchAll(pattern)) {
      links.push({ target: clean(target), image: bang === '!' });
      if (label.includes('](')) inline(label);
    }
  }
  inline(text);
  return links;
}

/** The path a link leads to from the repository root, or null if it is not relative. */
function resolveLink(from: string, target: string): string | null {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#|\?)/i.test(target)) return null;
  let path = target.replace(/[?#].*$/, '');
  try {
    path = decodeURIComponent(path);
  } catch {
    // Not percent-encoded, so use it as written.
  }
  const full = path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(from), path);
  return posix.normalize(full || '.').replace(/(.)\/$/, '$1');
}

const top = git(['rev-parse', '--show-toplevel']).replace(/\n$/, '');
const listed = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], top);

const paths = new Set<string>(); // everything a link may lead to
const docs: string[] = [];
const folders = new Set<string>(['.']);
for (const path of new Set(listed.split('\0').filter((p) => p !== ''))) {
  const stat = lstatSync(join(top, path), { throwIfNoEntry: false });
  if (stat === undefined) continue; // tracked, but deleted here
  paths.add(path);
  for (let dir = posix.dirname(path); !folders.has(dir); dir = posix.dirname(dir)) folders.add(dir);
  if (stat.isFile() && /\.md$/i.test(path)) docs.push(path);
}
docs.sort();

const problems: string[] = [];
const lists = new Map<string, Set<string>>();
for (const doc of docs) {
  const found = new Set<string>();
  for (const { target, image } of linksIn(readFileSync(join(top, doc), 'utf8'))) {
    const path = resolveLink(doc, target);
    if (path === null) continue;
    if (folders.has(path)) {
      if (!image) found.add(posix.join(path, 'README.md'));
    } else if (paths.has(path)) {
      if (!image) found.add(path);
    } else {
      problems.push(`${doc}: broken link to ${target}. Fix the path, including its letter case.`);
    }
  }
  lists.set(doc, found);
}

/** The nearest README.md or index.md above a doc. */
function parentOf(doc: string): string | null {
  let dir = posix.dirname(doc);
  const name = posix.basename(doc);
  const own = posix.join(dir, 'README.md');
  // A README, or an index with no README beside it, is listed from further up.
  if (name === 'README.md' || (name === 'index.md' && !paths.has(own))) {
    if (dir === '.') return null;
    dir = posix.dirname(dir);
  }
  for (; ; dir = posix.dirname(dir)) {
    for (const parent of ['README.md', 'index.md']) {
      const path = posix.join(dir, parent);
      if (paths.has(path) && path !== doc) return path;
    }
    if (dir === '.') return null;
  }
}

for (const doc of docs) {
  if (doc === 'README.md') continue;
  const parent = parentOf(doc);
  if (parent === null) {
    problems.push(`${doc}: there is no README.md or index.md above it. Add one that links to it.`);
  } else if (!lists.get(parent)?.has(doc)) {
    problems.push(`${doc}: not listed by its parent. Add a link to it in ${parent}.`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
console.log(`ok: ${docs.length} docs are listed by their parents, and no relative link is broken`);
