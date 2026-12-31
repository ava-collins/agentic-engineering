// Shared by the scripts that read git.

import { spawnSync } from 'node:child_process';

export type GitResult = { status: number; stdout: string; stderr: string };

/** Runs git and reports how it went. A non-zero exit is a result, not an error. */
export function git(
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): GitResult {
  const r = spawnSync('git', args, {
    ...options,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
  });
  return {
    status: r.status ?? -1,
    stdout: r.stdout ?? '',
    stderr: r.error?.message ?? r.stderr ?? '',
  };
}

/** Exit 2 always means the same thing: the question could not be answered. */
export function cannotTell(reason: string): never {
  console.error(`cannot tell: ${reason.trim()}`);
  process.exit(2);
}
