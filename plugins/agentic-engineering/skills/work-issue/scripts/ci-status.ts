#!/usr/bin/env node
// Did CI pass for this exact commit?
//
//   node ci-status.ts <full commit hash>
//
// Run it inside the project's checkout. Prints JSON: the commit, the result and
// every GitHub Actions run for that commit, each at its latest attempt. It sees
// GitHub Actions only, not checks that other services report.
//
// Exit codes:
//   0  passed      every run finished, at least one succeeded, and the rest
//                  succeeded, were skipped or were neutral
//   1  failed      a finished run has any other conclusion, even if another
//                  run is still going
//   2  the answer could not be read
//   3  unfinished  nothing has failed, but a run has not finished
//   4  none        there are no runs, or only skipped and neutral ones
//
// Needs `gh`, signed in. No other dependencies. Node.js 24 runs this directly.

import { spawnSync } from 'node:child_process';
import { cannotTell } from './lib.ts';

type Run = {
  id: number;
  workflow: string;
  event: string;
  attempt: number;
  status: string;
  conclusion: string; // empty until the run finishes
  url: string;
};
type Result = 'passed' | 'failed' | 'unfinished' | 'none';

const EXIT: Record<Result, number> = { passed: 0, failed: 1, unfinished: 3, none: 4 };
const LIMIT = 100;
const FIELDS = {
  databaseId: 'number',
  workflowName: 'string',
  event: 'string',
  attempt: 'number',
  status: 'string',
  conclusion: 'string',
  headSha: 'string',
  url: 'string',
} as const;

function judge(runs: Run[]): Result {
  const finished = runs.filter((run) => run.status === 'completed');
  if (finished.some((run) => !['success', 'skipped', 'neutral'].includes(run.conclusion))) return 'failed';
  if (finished.length < runs.length) return 'unfinished';
  return finished.some((run) => run.conclusion === 'success') ? 'passed' : 'none';
}

const commit = process.argv[2] ?? '';
if (!/^[0-9a-f]{40}$/.test(commit)) cannotTell('usage: ci-status.ts <full commit hash>');

const gh = spawnSync(
  'gh',
  ['run', 'list', '--commit', commit, '--limit', String(LIMIT), '--json', Object.keys(FIELDS).join(',')],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
if (gh.error) cannotTell(gh.error.message);
if (gh.status !== 0) cannotTell(gh.stderr || `gh exited ${gh.status}`);

let listed: unknown;
try {
  listed = JSON.parse(gh.stdout);
} catch {
  cannotTell('could not understand the output of gh');
}

const isRun = (run: unknown): run is Record<string, never> =>
  typeof run === 'object' &&
  run !== null &&
  Object.entries(FIELDS).every(([field, type]) => typeof (run as Record<string, unknown>)[field] === type);
if (!Array.isArray(listed) || !listed.every(isRun)) cannotTell('could not understand the output of gh');
if (listed.length >= LIMIT) cannotTell(`gh returned ${LIMIT} runs, so there may be more`);
if (listed.some((run) => run.headSha !== commit)) cannotTell('gh returned a run for another commit');

const runs: Run[] = listed.map((run) => ({
  id: run.databaseId,
  workflow: run.workflowName,
  event: run.event,
  attempt: run.attempt,
  status: run.status,
  conclusion: run.conclusion,
  url: run.url,
}));
const result = judge(runs);
console.log(JSON.stringify({ commit, result, runs }, null, 2));
process.exitCode = EXIT[result];
