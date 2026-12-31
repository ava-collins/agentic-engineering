import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';

const SCRIPT = join(import.meta.dirname, '..', 'check-docs.ts');
const made: string[] = [];
after(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

function folder(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-docs-'));
  made.push(dir);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

function repo(files: Record<string, string>): string {
  const dir = folder(files);
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: dir }).status, 0);
  return dir;
}

function check(cwd: string) {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd, encoding: 'utf8' });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

function passes(files: Record<string, string>) {
  const r = check(repo(files));
  assert.equal(r.status, 0, r.err);
}

function fails(files: Record<string, string>, ...expected: RegExp[]) {
  const r = check(repo(files));
  assert.equal(r.status, 1, r.out + r.err);
  assert.equal(r.err.trim().split('\n').length, expected.length, r.err);
  for (const pattern of expected) assert.match(r.err, pattern);
}

describe('listed by its parent', () => {
  test('a linked doc passes', () => passes({ 'README.md': '[A](docs/a.md)', 'docs/a.md': '' }));

  test('an unlisted doc fails and names the parent to fix', () =>
    fails({ 'README.md': 'hi', 'docs/a.md': '' }, /^docs\/a\.md: not listed.*README\.md/m));

  test('a link from somewhere other than the parent does not count', () =>
    fails(
      { 'README.md': '[A](docs/a.md)', 'docs/a.md': '[B](b.md)', 'docs/b.md': '' },
      /^docs\/b\.md: not listed/m,
    ));

  test('the nearest README is the parent, not the root one', () =>
    fails(
      { 'README.md': '[D](docs/README.md) [A](docs/a.md)', 'docs/README.md': '', 'docs/a.md': '' },
      /^docs\/a\.md: not listed.*docs\/README\.md/m,
    ));

  test('an index.md is a parent too', () =>
    passes({ 'README.md': '[D](docs/index.md)', 'docs/index.md': '[A](a.md)', 'docs/a.md': '' }));

  test('with both, the README must link the index', () =>
    fails(
      { 'README.md': '[D](d/README.md)', 'd/README.md': '', 'd/index.md': '' },
      /^d\/index\.md: not listed.*d\/README\.md/m,
    ));

  test('a folder README must be listed above it', () =>
    fails({ 'README.md': '', 'a/b/README.md': '' }, /^a\/b\/README\.md: not listed/m));

  test('a link to a folder lists its README', () =>
    passes({ 'README.md': '[A](a/)', 'a/README.md': '' }));

  test('an image does not list a doc', () =>
    fails({ 'README.md': '![A](a.md)', 'a.md': '' }, /^a\.md: not listed/m));

  test('a doc with no README above it fails', () =>
    fails({ 'a.md': '' }, /^a\.md: .*no README\.md/m));

  test('a used reference link counts, an unused one does not', () => {
    passes({ 'README.md': 'See [the doc][a].\n\n[a]: a.md', 'a.md': '' });
    fails({ 'README.md': 'hi\n\n[a]: a.md', 'a.md': '' }, /^a\.md: not listed/m);
  });
});

describe('what counts as a link', () => {
  test('code and comments do not', () => {
    for (const text of [
      '`[A](a.md)`',
      '``x ` [A](a.md)``',
      '```\n[A](a.md)\n```',
      '~~~~md\n```\n[A](a.md)\n~~~~',
      '<!-- [A](a.md) -->',
      '`a.md`',
    ]) {
      fails({ 'README.md': text, 'a.md': '' }, /^a\.md: not listed/m);
    }
  });

  test('titles, fragments, angle brackets, escapes and root paths do', () => {
    passes({ 'README.md': '[A](a.md "A title")', 'a.md': '' });
    passes({ 'README.md': '[A](a.md#part)', 'a.md': '' });
    passes({ 'README.md': '[A](<my doc.md>)', 'my doc.md': '' });
    passes({ 'README.md': '[A](my%20doc.md)', 'my doc.md': '' });
    passes({ 'README.md': '[A](/a.md)', 'a.md': '' });
  });

  test('a linked badge is read as both links', () =>
    fails({ 'README.md': '[![x](gone.png)](a.md)', 'a.md': '' }, /^README\.md: broken link.*gone\.png/m));
});

describe('broken links', () => {
  test('a missing file fails', () =>
    fails({ 'README.md': '[A](gone.md)' }, /^README\.md: broken link.*gone\.md/m));

  test('different letter case fails, even on a Mac', () =>
    fails(
      { 'README.md': '[A](A.md) [a](a.md)', 'a.md': '' },
      /^README\.md: broken link.*A\.md/m,
    ));

  test('a link out of the repository fails', () =>
    fails({ 'README.md': '[A](../x.md)' }, /^README\.md: broken link/m));

  test('an ignored file is not there for anyone else', () =>
    fails(
      { 'README.md': '[A](a.md)', 'a.md': '', '.gitignore': 'a.md\n' },
      /^README\.md: broken link/m,
    ));

  test('URLs and fragments are left alone', () =>
    passes({ 'README.md': '[a](https://example.com/x.md) [b](#here) [c](mailto:a@b.c) [d](//x.y/z)' }));

  test('links to files that are not Markdown, and to folders, are fine', () =>
    passes({ 'README.md': '[L](LICENSE) [S](src) [root](.)', LICENSE: '', 'src/a.ts': '' }));

  test('every problem is reported', () =>
    fails(
      { 'README.md': '[A](gone.md)', 'b.md': '' },
      /^README\.md: broken link/m,
      /^b\.md: not listed/m,
    ));
});

describe('which files', () => {
  test('symlinks are skipped', () => {
    const dir = repo({ 'README.md': '[A](a.md)', 'a.md': '' });
    symlinkSync('a.md', join(dir, 'link.md'));
    assert.equal(check(dir).status, 0);
  });

  test('a tracked file that was deleted is skipped', () => {
    const dir = repo({ 'README.md': 'hi', 'a.md': '' });
    spawnSync('git', ['add', '-A'], { cwd: dir });
    rmSync(join(dir, 'a.md'));
    assert.equal(check(dir).status, 0);
  });

  test('it checks the whole repository from a subfolder', () => {
    const dir = repo({ 'README.md': 'hi', 'sub/a.md': '' });
    const r = check(join(dir, 'sub'));
    assert.equal(r.status, 1);
    assert.match(r.err, /^sub\/a\.md: not listed/m);
  });

  test('outside a git repository exits 2', () => {
    const r = check(folder({ 'README.md': '' }));
    assert.equal(r.status, 2);
    assert.match(r.err, /^cannot tell: /);
  });
});
