// Shared by the script tests: throwaway git repositories and a script runner.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';

const SCRIPTS = join(import.meta.dirname, '..');
const made: string[] = [];

after(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

export type Result = { status: number; stdout: string; stderr: string };

export function tempDir(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'work-issue-')));
  made.push(dir);
  return dir;
}

function spawn(
  command: string,
  args: string[],
  options: { cwd: string; input?: string; env?: NodeJS.ProcessEnv },
): Result {
  const r = spawnSync(command, args, { ...options, encoding: 'utf8' });
  if (r.error) throw r.error;
  return { status: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
}

/** Runs one of the scripts under test, by file name. */
export function run(
  script: string,
  args: string[],
  options: { cwd: string; input?: string; env?: NodeJS.ProcessEnv },
): Result {
  return spawn(process.execPath, [join(SCRIPTS, script), ...args], options);
}

/** Runs git for test setup and returns its trimmed output. Throws if it fails. */
export function sh(repo: string, ...args: string[]): string {
  const r = spawn('git', args, { cwd: repo });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

export function write(repo: string, path: string, content: string, mode?: number): void {
  const full = join(repo, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  if (mode !== undefined) chmodSync(full, mode);
}

/** Commits the given files and returns the full hash. */
export function commit(repo: string, files: Record<string, string>, message: string): string {
  for (const [path, content] of Object.entries(files)) write(repo, path, content);
  sh(repo, 'add', '-A');
  sh(repo, 'commit', '-q', '-m', message);
  return sh(repo, 'rev-parse', 'HEAD');
}

/** A repository on `main` with one commit. */
export function makeRepo(): string {
  const repo = tempDir();
  sh(repo, 'init', '-q', '-b', 'main');
  sh(repo, 'config', 'user.name', 'Test');
  sh(repo, 'config', 'user.email', 'test@example.com');
  sh(repo, 'config', 'commit.gpgsign', 'false');
  commit(repo, { 'app/a.ts': 'a\n', 'app/my_file.ts': 'm\n', '.gitignore': 'ignored/\n' }, 'start');
  return repo;
}
