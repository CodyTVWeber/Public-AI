#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

check="$here/../check-backup-evidence.sh"

repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b main
mkdir -p "$repo/src" "$repo/.ai"
printf 'Merge policy: conservative\n' > "$repo/docs-policy.md"
printf 'x\n' > "$repo/README.md"
git -C "$repo" add -- .
git -C "$repo" commit -q -m base

out="$("$check" --help)"; rc=$?
assert_rc "AC-9 help exits 0" 0 $rc
assert_contains "AC-9 help names usage" "$out" "Usage:"

out="$(cd "$repo" && "$check" --bogus 2>&1)"; rc=$?
assert_rc "AC-9 bad flag exits 2" 2 $rc

printf 'code\n' > "$repo/src/app.ts"
git -C "$repo" add -- src/app.ts
out="$(cd "$repo" && "$check")"; rc=$?
assert_rc "AC-9 undeclared environments skip" 0 $rc

printf '%s\n' '{"environments":["test","prod"]}' > "$repo/.ai/environments.json"
git -C "$repo" add -- .ai/environments.json src/app.ts
out="$(cd "$repo" && "$check")"; rc=$?
assert_rc "AC-9 medium change without evidence fails" 1 $rc

printf '%s\n' '{"environments":[{"name":"test","schema":true,"data":true,"taken_before_deploy":true}]}' > "$repo/.ai/backup-evidence.json"
git -C "$repo" add -- .ai/backup-evidence.json
out="$(cd "$repo" && "$check")"; rc=$?
assert_rc "AC-9 missing prod backup fails" 1 $rc

printf '%s\n' '{"environments":[{"name":"test","schema":true,"data":true,"taken_before_deploy":true},{"name":"prod","schema":true,"data":true,"taken_before_deploy":true}]}' > "$repo/.ai/backup-evidence.json"
git -C "$repo" add -- .ai/backup-evidence.json
out="$(cd "$repo" && "$check")"; rc=$?
assert_rc "AC-9 both environments backed up passes" 0 $rc

printf '%s\n' '{"environments":[{"name":"test","schema":true,"data":false,"taken_before_deploy":true},{"name":"prod","schema":true,"data":true,"taken_before_deploy":true}]}' > "$repo/.ai/backup-evidence.json"
git -C "$repo" add -- .ai/backup-evidence.json
out="$(cd "$repo" && "$check")"; rc=$?
assert_rc "AC-9 missing data backup fails" 1 $rc

git -C "$repo" reset -q --hard
mkdir -p "$repo/.ai"
printf '%s\n' '{"environments":["test","prod"]}' > "$repo/.ai/environments.json"
git -C "$repo" add -- .ai/environments.json
git -C "$repo" commit -q -m environments
printf 'docs\n' > "$repo/guide.md"
git -C "$repo" add -- guide.md
out="$(cd "$repo" && "$check")"; rc=$?
assert_rc "AC-9 low tier skips" 0 $rc

finish
