import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { beforeEach, describe, test } from 'node:test';
import { commit, makeRepo, run, sh, tempDir, write } from './helpers.ts';

const BRANCH = 'ava-1-thing';

let main: string; // the ordinary checkout, with a bare `origin`
let start: string;
let startTree: string;

beforeEach(() => {
  main = makeRepo();
  start = sh(main, 'rev-parse', 'HEAD');
  startTree = sh(main, 'rev-parse', 'HEAD^{tree}');
  const origin = tempDir();
  sh(origin, 'init', '-q', '--bare', '-b', 'main');
  sh(main, 'remote', 'add', 'origin', origin);
  sh(main, 'push', '-q', 'origin', 'main');
});

function state(cwd: string, ...extra: string[]) {
  const r = run('worktree-state.ts', ['--start', start, '--branch', BRANCH, ...extra], { cwd });
  return { status: r.status, stderr: r.stderr, json: r.stdout === '' ? null : JSON.parse(r.stdout) };
}

const indexHash = (repo: string) =>
  createHash('sha256')
    .update(readFileSync(resolve(repo, sh(repo, 'rev-parse', '--git-path', 'index'))))
    .digest('hex');

// `build` runs the script in a linked worktree, where `.git` is a file and the
// index lives elsewhere, so every case runs in both kinds of checkout.
for (const kind of ['an ordinary checkout', 'a linked worktree'] as const) {
  describe(`in ${kind}`, () => {
    let repo: string;

    beforeEach(() => {
      if (kind === 'a linked worktree') {
        repo = join(tempDir(), 'linked');
        sh(main, 'worktree', 'add', '-q', '-b', BRANCH, repo, start);
      } else {
        repo = main;
        sh(repo, 'switch', '-q', '-c', BRANCH);
      }
    });

    test('nothing changed: the tree is the starting tree and no files are listed', () => {
      const s = state(repo);
      assert.equal(s.status, 0, s.stderr);
      assert.deepEqual(s.json, {
        start,
        head: start,
        branch: BRANCH,
        tree: startTree,
        files: [],
        committed: false,
        pushed: false,
      });
    });

    test('a new untracked file is listed and changes the hash', () => {
      write(repo, 'app/new.ts', 'x\n');
      const s = state(repo);
      assert.equal(s.status, 0, s.stderr);
      assert.deepEqual(s.json.files, [{ status: 'A', path: 'app/new.ts' }]);
      assert.notEqual(s.json.tree, startTree);
    });

    test('the hash equals the tree of a commit later made from the same files', () => {
      write(repo, 'app/new.ts', 'x\n');
      write(repo, 'app/run.sh', '#!/bin/sh\n', 0o755);
      write(repo, 'ignored/big.bin', 'not committed\n');
      write(repo, 'app/my_file.ts', 'edited\n');
      rmSync(join(repo, 'app/a.ts'));
      const s = state(repo);
      assert.deepEqual(s.json.files, [
        { status: 'D', path: 'app/a.ts' },
        { status: 'M', path: 'app/my_file.ts' },
        { status: 'A', path: 'app/new.ts' },
        { status: 'A', path: 'app/run.sh' },
      ]);
      sh(repo, 'add', '-A');
      sh(repo, 'commit', '-q', '-m', 'work');
      assert.equal(sh(repo, 'rev-parse', 'HEAD^{tree}'), s.json.tree);
    });

    test('a tracked file that matches an ignore rule stays in the hash', () => {
      write(repo, 'ignored/kept.ts', 'tracked anyway\n');
      sh(repo, 'add', '-f', 'ignored/kept.ts');
      const s = state(repo);
      assert.equal(s.status, 0, s.stderr);
      assert.deepEqual(s.json.files, [{ status: 'A', path: 'ignored/kept.ts' }]);
    });

    test('the real index and git status are untouched', () => {
      write(repo, 'app/new.ts', 'x\n');
      write(repo, 'app/a.ts', 'staged\n');
      sh(repo, 'add', 'app/a.ts');
      const status = sh(repo, 'status', '--porcelain');
      const index = indexHash(repo);
      assert.equal(state(repo).status, 0);
      assert.equal(indexHash(repo), index);
      assert.equal(sh(repo, 'status', '--porcelain'), status);
    });
  });
}

describe('elsewhere', () => {
  beforeEach(() => {
    sh(main, 'switch', '-q', '-c', BRANCH);
  });

  test('an ignored file changes nothing', () => {
    write(main, 'ignored/x', 'x\n');
    const s = state(main);
    assert.equal(s.json.tree, startTree);
    assert.deepEqual(s.json.files, []);
  });

  test('running from a subfolder covers the whole repository', () => {
    write(main, 'top.ts', 'x\n');
    const s = state(join(main, 'app'));
    assert.equal(s.status, 0, s.stderr);
    assert.deepEqual(s.json.files, [{ status: 'A', path: 'top.ts' }]);
  });

  test('a file name with a space and an accent is listed as it is', () => {
    write(main, 'app/é b.ts', 'x\n');
    assert.deepEqual(state(main).json.files, [{ status: 'A', path: 'app/é b.ts' }]);
  });

  test('--diff writes a patch, including new files, that rebuilds the same tree', () => {
    write(main, 'app/new.ts', 'x\n');
    write(main, 'app/a.ts', 'edited\n');
    const patch = join(tempDir(), 'out.patch');
    const s = state(main, '--diff', patch);
    assert.equal(s.status, 0, s.stderr);
    const other = tempDir();
    sh(main, 'worktree', 'add', '-q', '--detach', join(other, 'w'), start);
    sh(join(other, 'w'), 'apply', '--index', patch);
    assert.equal(sh(join(other, 'w'), 'write-tree'), s.json.tree);
  });

  test('a commit exits 1, with files still relative to the start', () => {
    commit(main, { 'app/new.ts': 'x\n' }, 'work');
    const s = state(main);
    assert.equal(s.status, 1);
    assert.equal(s.json.committed, true);
    assert.equal(s.json.pushed, false);
    assert.deepEqual(s.json.files, [{ status: 'A', path: 'app/new.ts' }]);
    assert.equal(s.json.tree, sh(main, 'rev-parse', 'HEAD^{tree}'));
  });

  test('a branch pushed and then reset locally exits 1', () => {
    commit(main, { 'app/new.ts': 'x\n' }, 'work');
    sh(main, 'push', '-q', 'origin', BRANCH);
    sh(main, 'reset', '-q', '--hard', start);
    const s = state(main);
    assert.equal(s.status, 1);
    assert.equal(s.json.committed, false);
    assert.equal(s.json.pushed, true);
  });

  test('a longer branch name on origin is not mistaken for this one', () => {
    sh(main, 'push', '-q', 'origin', `${BRANCH}:other/${BRANCH}`);
    assert.equal(state(main).json.pushed, false);
  });

  test('another branch checked out exits 1 and names it', () => {
    sh(main, 'switch', '-q', 'main');
    const s = state(main);
    assert.equal(s.status, 1);
    assert.equal(s.json.branch, 'main');
  });

  test('a detached HEAD exits 1 with an empty branch', () => {
    sh(main, 'switch', '-q', '--detach');
    const s = state(main);
    assert.equal(s.status, 1);
    assert.equal(s.json.branch, '');
  });

  // Node itself exits 1 when a script is missing or crashes, and prints a stack
  // trace, so these check the message as well as the code.
  const cannotTell = (s: ReturnType<typeof state>) => {
    assert.equal(s.status, 2);
    assert.match(s.stderr, /^cannot tell: /);
    assert.equal(s.json, null);
  };

  test('a missing origin exits 2', () => {
    sh(main, 'remote', 'remove', 'origin');
    cannotTell(state(main));
  });

  test('an unreachable origin exits 2', () => {
    sh(main, 'remote', 'set-url', 'origin', join(tempDir(), 'nowhere'));
    cannotTell(state(main));
  });

  test('an unknown starting commit exits 2', () => {
    start = '0'.repeat(40);
    cannotTell(state(main));
  });

  test('a missing index exits 2 instead of guessing', () => {
    rmSync(join(main, '.git/index'));
    cannotTell(state(main));
  });

  test('outside a git repository exits 2', () => {
    cannotTell(state(tempDir()));
  });

  test('a patch path that cannot be written exits 2', () => {
    cannotTell(state(main, '--diff', join(tempDir(), 'no', 'such', 'folder.patch')));
  });

  test('missing arguments exit 2', () => {
    const r = run('worktree-state.ts', ['--start', start], { cwd: main });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /usage/);
  });
});
