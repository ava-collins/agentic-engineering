import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { run, tempDir, write } from './helpers.ts';

const COMMIT = '5d932e71550abf28971e30dc1f60ae38cbbc7282';

// One run as `gh run list` really returned it for the NEWS repository.
const REAL = {
  attempt: 1,
  conclusion: 'success',
  databaseId: 44778704452,
  event: 'push',
  headSha: COMMIT,
  status: 'completed',
  url: 'https://github.com/o/r/actions/runs/44778704452',
  workflowName: 'CI',
};
const done = (conclusion: string, more = {}) => ({ ...REAL, conclusion, ...more });
const waiting = (status: string) => ({ ...REAL, status, conclusion: '' });

/** Runs the script with a stand-in `gh` that prints the given text and records its arguments. */
function ci(output: unknown, { exit = 0, commit = COMMIT } = {}) {
  const dir = tempDir();
  write(dir, 'out.json', typeof output === 'string' ? output : JSON.stringify(output));
  write(
    dir,
    'gh',
    `#!/bin/sh\nprintf '%s\\n' "$@" > '${dir}/args'\ncat '${dir}/out.json'\n[ ${exit} = 0 ] || echo 'gh: broken' >&2\nexit ${exit}\n`,
    0o755,
  );
  const env = { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}` };
  const r = run('ci-status.ts', [commit], { cwd: dir, env });
  const args = join(dir, 'args');
  return {
    ...r,
    json: r.stdout === '' ? null : JSON.parse(r.stdout),
    ghArgs: existsSync(args) ? readFileSync(args, 'utf8').trimEnd().split('\n') : null,
  };
}

for (const [name, runs, exit, result] of [
  ['every run succeeded', [done('success'), done('success', { event: 'pull_request' })], 0, 'passed'],
  ['a run was skipped beside a success', [done('success'), done('skipped')], 0, 'passed'],
  ['a run was neutral beside a success', [done('neutral'), done('success')], 0, 'passed'],
  ['an older run failed and the newest succeeded', [done('success'), done('failure')], 1, 'failed'],
  ['a run was cancelled', [done('success'), done('cancelled')], 1, 'failed'],
  ['a run timed out', [done('success'), done('timed_out')], 1, 'failed'],
  ['a run needs action', [done('success'), done('action_required')], 1, 'failed'],
  ['a conclusion is unknown', [done('success'), done('something_new')], 1, 'failed'],
  ['one failed while another is queued', [waiting('queued'), done('failure')], 1, 'failed'],
  ['one succeeded while another is in progress', [done('success'), waiting('in_progress')], 3, 'unfinished'],
  ['one was skipped while another is queued', [done('skipped'), waiting('queued')], 3, 'unfinished'],
  ['there are no runs', [], 4, 'none'],
  ['every run was skipped or neutral', [done('skipped'), done('neutral')], 4, 'none'],
] as const) {
  test(`${result} when ${name}`, () => {
    const r = ci(runs);
    assert.equal(r.status, exit, r.stderr);
    assert.equal(r.json.result, result);
    assert.equal(r.json.commit, COMMIT);
    assert.equal(r.json.runs.length, runs.length);
  });
}

test('reports what is needed to find each run', () => {
  assert.deepEqual(ci([REAL]).json.runs, [
    {
      id: 44778704452,
      workflow: 'CI',
      event: 'push',
      attempt: 1,
      status: 'completed',
      conclusion: 'success',
      url: 'https://github.com/o/r/actions/runs/44778704452',
    },
  ]);
});

test('asks gh for exactly this commit and for 100 runs', () => {
  const args = ci([REAL]).ghArgs ?? [];
  assert.equal(args[args.indexOf('--commit') + 1], COMMIT);
  assert.equal(args[args.indexOf('--limit') + 1], '100');
});

const cannotTell = (r: ReturnType<typeof ci>, reason: RegExp) => {
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^cannot tell: /);
  assert.match(r.stderr, reason);
  assert.equal(r.json, null);
};

test('exits 2 when the list may be cut off', () => {
  cannotTell(ci(Array(100).fill(REAL)), /100/);
});

test('99 runs is a complete list', () => {
  assert.equal(ci(Array(99).fill(REAL)).status, 0);
});

test('exits 2 when gh returns a run for another commit', () => {
  cannotTell(ci([REAL, { ...REAL, headSha: '0'.repeat(40) }]), /another commit/);
});

test('exits 2 when gh fails, whatever it printed', () => {
  cannotTell(ci([REAL], { exit: 1 }), /gh: broken/);
});

test('exits 2 when the output is not JSON', () => {
  cannotTell(ci('Welcome to gh'), /understand/);
});

test('exits 2 when a run is missing a field', () => {
  const { conclusion: _, ...partial } = REAL;
  cannotTell(ci([partial]), /understand/);
});

test('exits 2 when the output is not a list', () => {
  cannotTell(ci({ message: 'Not Found' }), /understand/);
});

for (const commit of ['5d932e7', 'main', `${COMMIT}0`]) {
  test(`exits 2 without asking gh when given ${commit}`, () => {
    const r = ci([REAL], { commit });
    cannotTell(r, /full commit hash/);
    assert.equal(r.ghArgs, null);
  });
}

test('exits 2 when gh is not installed', () => {
  const r = run('ci-status.ts', [COMMIT], { cwd: tempDir(), env: { PATH: tempDir() } });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^cannot tell: /);
});
