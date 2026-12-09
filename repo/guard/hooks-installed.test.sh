#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../test-lib.sh"
new_tmp

tool="$here/hooks-installed.sh"
adapter="$here/adapters/claude/hooks-installed.sh"
repo="$TMPROOT/repo"
new_repo "$repo"

out="$("$tool" "$repo")"; rc=$?
assert_rc "no hook exits 1" 1 $rc
assert_contains "no hook names the installer" "$out" "repo/install-hooks.sh"

mkdir -p "$repo/.git/hooks"
printf '#!/bin/sh\nexit 0\n' > "$repo/.git/hooks/commit-msg"
out="$("$tool" "$repo")"; rc=$?
assert_rc "foreign hook exits 1" 1 $rc
assert_contains "foreign hook says so" "$out" "not this repo's"

printf '#!/usr/bin/env bash\n# managed-by: repo/install-hooks.sh\nexit 0\n' > "$repo/.git/hooks/commit-msg"
out="$("$tool" "$repo")"; rc=$?
assert_rc "managed hook exits 0" 0 $rc
assert_eq "managed hook is silent" "" "$out"

out="$("$tool" "$TMPROOT")"; rc=$?
assert_rc "not a repo exits 0" 0 $rc

rm "$repo/.git/hooks/commit-msg"
if command -v jq >/dev/null 2>&1; then
  out="$(printf '{"cwd":"%s"}' "$repo" | "$adapter")"; rc=$?
  assert_rc "adapter exits 0" 0 $rc
  assert_eq "adapter event" "SessionStart" "$(jq -r .hookSpecificOutput.hookEventName <<<"$out")"
  assert_contains "adapter context" "$out" "install-hooks.sh"
fi
finish
