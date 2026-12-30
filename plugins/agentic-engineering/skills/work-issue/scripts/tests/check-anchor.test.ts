import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { commit, makeRepo, run, sh, tempDir, write } from './helpers.ts';

let repo: string;
let A: string; // the anchor commit

beforeEach(() => {
  repo = makeRepo();
  A = sh(repo, 'rev-parse', 'HEAD');
});

const check = (description: string, base: string) =>
  run('check-anchor.ts', ['--base', base], { cwd: repo, input: description });
const anchor = (paths: string, commitHash = A) => `Anchor: ${commitHash} 2026-12-30 -- ${paths}`;

test('holds when the cited files are unchanged', () => {
  const base = commit(repo, { 'app/b.ts': 'b\n' }, 'other file');
  const r = check(`Caller: someone\n\n${anchor('app/a.ts')}\n`, base);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ok: 1 cited path unchanged since /);
});

test('reads the description from a file', () => {
  write(repo, 'ticket.md', anchor('app/a.ts app/my_file.ts'));
  const r = run('check-anchor.ts', ['--base', A, 'ticket.md'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ok: 2 cited paths unchanged/);
});

test('works from a subfolder', () => {
  const r = run('check-anchor.ts', ['--base', A], { cwd: `${repo}/app`, input: anchor('app/a.ts') });
  assert.equal(r.status, 0, r.stderr);
  const base = commit(repo, { 'app/a.ts': 'changed\n' }, 'change');
  const changed = run('check-anchor.ts', ['--base', base], { cwd: `${repo}/app`, input: anchor('app/a.ts') });
  assert.equal(changed.status, 1);
  assert.match(changed.stderr, /changed: app\/a\.ts/);
});

test('fails when a cited file changed', () => {
  const r = check(anchor('app/a.ts'), commit(repo, { 'app/a.ts': 'changed\n' }, 'change'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed: app\/a\.ts/);
});

test('fails when a file in a cited folder changed', () => {
  const r = check(anchor('app'), commit(repo, { 'app/a.ts': 'changed\n' }, 'change'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed: app\/a\.ts/);
});

test('fails when a cited file was renamed', () => {
  sh(repo, 'mv', 'app/a.ts', 'app/z.ts');
  const r = check(anchor('app/a.ts'), commit(repo, {}, 'rename'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed: app\/a\.ts/);
});

test('compares with --base, not HEAD', () => {
  const base = commit(repo, { 'app/a.ts': 'changed\n' }, 'change');
  sh(repo, 'checkout', '-q', A);
  const r = check(anchor('app/a.ts'), base);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed: app\/a\.ts/);
});

test('ignores local edits', () => {
  write(repo, 'app/a.ts', 'edited\n');
  assert.equal(check(anchor('app/a.ts'), A).status, 0);
});

test('fails when there is no anchor line', () => {
  const r = check('Caller: someone\n', A);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no Anchor line/);
});

test('fails when the anchor line is malformed', () => {
  const r = check('Anchor: main yesterday -- app/a.ts', A);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /malformed/);
});

test('fails when the anchor line cites no paths', () => {
  const r = check(`Anchor: ${A} 2026-12-30 --`, A);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /cites no paths/);
});

test('fails when the anchor commit is unknown here', () => {
  const r = check(anchor('app/a.ts', '0'.repeat(40)), A);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not found/);
});

test("fails when the anchor is outside the base's history", () => {
  sh(repo, 'checkout', '-q', '-b', 'side');
  const side = commit(repo, { 'app/side.ts': 's\n' }, 'side');
  const r = check(anchor('app/a.ts', side), A);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not an ancestor/);
});

test('fails when a cited path did not exist at the anchor', () => {
  const r = check(anchor('app/typo.ts'), A);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no such path at the anchor: app\/typo\.ts/);
});

for (const [name, line] of [
  ['an em dash', (a: string) => `Anchor: ${a} 2026-12-30 — app/my_file.ts`],
  ['an en dash', (a: string) => `Anchor: ${a} 2026-12-30 – app/my_file.ts`],
  ['escaped punctuation', (a: string) => `Anchor: ${a} 2026-12-30 -- app/my\\_file.ts`],
] as const) {
  test(`understands ${name} from a rich-text editor`, () => {
    const r = check(line(A), A);
    assert.equal(r.status, 0, r.stderr);
  });
}

test('understands an anchor captured from Linear', () => {
  // Read back verbatim from a comment on AVA-54, except for the commit hash.
  // It was posted with `docs/__init__.py`; Linear returned the underscores as bold.
  const captured =
    'Anchor: 354d5d76ef7478f82e0620dab93f6de5a7da2ec1 2026-12-30 -- app/my_test_file.ts CLAUDE.md docs/**init**.py plugins/agentic-engineering/skills/linear-habits/scripts/anchor-line.sh';
  const base = commit(
    repo,
    {
      'app/my_test_file.ts': '1',
      'CLAUDE.md': '2',
      'docs/__init__.py': '3',
      'plugins/agentic-engineering/skills/linear-habits/scripts/anchor-line.sh': '4',
    },
    'fixture files',
  );
  const r = check(captured.replace('354d5d76ef7478f82e0620dab93f6de5a7da2ec1', base), base);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ok: 4 cited paths/);
});

test('exits 2 when the base commit is unknown', () => {
  assert.equal(check(anchor('app/a.ts'), '0'.repeat(40)).status, 2);
});

test('exits 2 when --base is missing', () => {
  assert.equal(run('check-anchor.ts', [], { cwd: repo, input: anchor('app/a.ts') }).status, 2);
});

test('exits 2 when the description file cannot be read', () => {
  assert.equal(run('check-anchor.ts', ['--base', A, 'missing.md'], { cwd: repo }).status, 2);
});

test('exits 2 outside a git repository', () => {
  const r = run('check-anchor.ts', ['--base', A], { cwd: tempDir(), input: anchor('app/a.ts') });
  assert.equal(r.status, 2);
});
