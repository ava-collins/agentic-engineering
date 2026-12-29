#!/usr/bin/env bash
# Print the anchor line for an issue description, filled in by the shell so
# nobody copies a commit hash by hand.
#
#   bash .claude/skills/linear-habits/scripts/anchor-line.sh app/routes.ts app/components
#
# The paths are the ones the issue leans on, because the recheck at the claim
# compares only those. The `--` is git's path separator, so everything after it
# pastes straight into that recheck.

set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "usage: anchor-line.sh <path> [path...]" >&2
  exit 64
fi

printf 'Anchor: %s %s -- %s\n' "$(git rev-parse HEAD)" "$(date +%F)" "$*"
