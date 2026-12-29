#!/usr/bin/env node
// Structure gate for a workshop issue draft.
//
// Reads a draft from the file path given, or from standard input when there is
// none. A draft has seven fields, each on a line that starts with its label and
// a colon. An indented line continues the field above it.
//
// Exit codes:
//   0  all seven fields present and non-empty
//   1  at least one field missing or empty (each one printed)
//   2  the draft could not be read
//
// This gate checks that the fields exist. Whether they mean anything is the
// ready-reviewer subagent's job.
//
// No dependencies. Node.js 24 runs this file directly.

import { readFileSync } from 'node:fs';

const FIELDS = [
  'Caller',
  'Starting state',
  'User action',
  'Expected observation',
  'Check',
  'Failure witness',
  'Delivery boundary',
] as const;

function parse(text: string): Map<string, string> {
  const found = new Map<string, string>();
  let current: string | null = null;

  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') continue;

    // An indented line continues the field above it.
    if (/^\s/.test(line) && current !== null) {
      const soFar = found.get(current) ?? '';
      found.set(current, `${soFar} ${line.trim()}`.trim());
      continue;
    }

    const label = FIELDS.find((field) => line.startsWith(`${field}:`));
    if (label !== undefined) {
      current = label;
      found.set(label, line.slice(label.length + 1).trim());
      continue;
    }

    // Any other unindented line (Title, Anchor, prose) ends the current field.
    current = null;
  }

  return found;
}

const path = process.argv[2];

let text: string;
try {
  text = readFileSync(path ?? 0, 'utf8');
} catch (error) {
  const where = path ?? 'standard input';
  console.error(`cannot read ${where}: ${(error as Error).message}`);
  process.exit(2);
}

const draft = parse(text);
const problems: string[] = [];

for (const field of FIELDS) {
  if (!draft.has(field)) problems.push(`missing: ${field}`);
  else if (draft.get(field) === '') problems.push(`empty: ${field}`);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}

console.log('ok: all seven fields are present and non-empty');
