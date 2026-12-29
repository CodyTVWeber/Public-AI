#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../test-lib.sh"
new_tmp

check="$here/../check-mr-size.sh"
app_check="$here/../check-mr-size-app.sh"
support_check="$here/../check-mr-size-support.sh"
docs_check="$here/../check-mr-size-docs.sh"
repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b main
printf 'base\n' > "$repo/base.txt"
git -C "$repo" add -- base.txt
git -C "$repo" commit -q -m base
git -C "$repo" checkout -q -b feature

add_file() {
  stage_file "$1" "$2"
  git -C "$repo" commit -q -m "$1"
}

stage_file() {
  local path="$1" lines="$2"
  mkdir -p "$(dirname "$repo/$path")"
  seq 1 "$lines" > "$repo/$path"
  git -C "$repo" add -- "$path"
}

run_size() {
  (cd "$repo" && MR_BASE=main MR_SIZE_HARD=10 MR_SIZE_SOFT=5 "$@")
}

stage_file docs/guide.md 40
stage_file README.md 20
stage_file .claude/settings.json 30
stage_file .cursor/rules/style.mdc 15
stage_file scripts/clean-code/check.sh 25
stage_file scripts/lint/run-lint.sh 12
stage_file repo/guard/privacy.sh 12
stage_file .githooks/pre-commit 8
stage_file eslint.config.js 16
git -C "$repo" commit -q -m setup
out="$(run_size "$check")"; rc=$?
assert_rc "docs and support stay under their own budgets" 0 $rc
assert_contains "docs counted on their own" "$out" "mr-size docs: 60 changed lines"
assert_contains "support counted on its own" "$out" "mr-size support: 118 changed lines"
assert_contains "app total excludes docs and support" "$out" "mr-size app: 0 changed lines"
assert_not_contains "app hard limit does not fire" "$out" "BLOCKED app:"

add_file src/app.ts 6
out="$(run_size "$check")"; rc=$?
assert_rc "app lines under the hard limit pass" 0 $rc
assert_contains "app warning uses the app soft limit" "$out" "WARN app:"
assert_contains "app total is the product file" "$out" "mr-size app: 6 changed lines"

add_file src/more.ts 20
out="$(run_size "$check")"; rc=$?
assert_rc "app lines over the hard limit block" 1 $rc
assert_contains "block names the app bucket" "$out" "BLOCKED app:"
assert_contains "app total is only product lines" "$out" "mr-size app: 26 changed lines"
out="$(run_size "$support_check")"; rc=$?
assert_rc "support check ignores the app overflow" 0 $rc
out="$(run_size "$docs_check")"; rc=$?
assert_rc "docs check ignores the app overflow" 0 $rc

out="$(cd "$repo" && MR_BASE=main MR_SIZE_SUPPORT_HARD=10 "$support_check")"; rc=$?
assert_rc "support check blocks on the support limit" 1 $rc
assert_contains "support block names the bucket" "$out" "BLOCKED support:"
out="$(cd "$repo" && MR_BASE=main MR_SIZE_DOCS_HARD=10 "$docs_check")"; rc=$?
assert_rc "docs check blocks on the docs limit" 1 $rc
assert_contains "docs block names the bucket" "$out" "BLOCKED docs:"
out="$(run_size "$app_check")"; rc=$?
assert_rc "app check blocks on its own" 1 $rc

printf 'risk: low\n' > "$repo/.mr-size"
git -C "$repo" add -- .mr-size
git -C "$repo" commit -q -m risk
out="$(run_size "$check")"; rc=$?
assert_rc "low-risk app overflow is advisory" 0 $rc
assert_contains "low-risk line" "$out" "low-risk repo (.mr-size): size is advisory"
printf 'risk: none\n' > "$repo/.mr-size"
git -C "$repo" add -- .mr-size
git -C "$repo" commit -q -m norisk
out="$(run_size "$check")"; rc=$?
assert_rc "no-risk app overflow is advisory" 0 $rc
assert_contains "no-risk line" "$out" "low-risk repo (.mr-size): size is advisory"
rm -f "$repo/.mr-size"
git -C "$repo" add -- .mr-size
git -C "$repo" commit -q -m unrisk

git -C "$repo" mv docs/guide.md src/from-doc.ts
printf '%s\n' "$(seq 1 30)" > "$repo/src/from-doc.ts"
git -C "$repo" add -- src/from-doc.ts
git -C "$repo" commit -q -m rename
out="$(run_size "$check")"; rc=$?
assert_rc "a doc renamed into product code counts as app" 1 $rc
assert_contains "renamed file is in the app total" "$out" "BLOCKED app:"

stage_file src/hooks/useThing.ts 9
stage_file src/rules/price.ts 4
git -C "$repo" commit -q -m nested
out="$(run_size "$check")"; rc=$?
assert_rc "nested app hooks and rules still block as app" 1 $rc
assert_contains "app code under hooks/ stays on the app budget" "$out" "mr-size app: 69 changed lines"
assert_contains "support total ignores nested app dirs" "$out" "mr-size support: 118 changed lines"

stage_file package-lock.json 40
stage_file nested/foo/package-lock.json 20
stage_file yarn.lock 15
stage_file pnpm-lock.yaml 12
stage_file bun.lock 8
stage_file bun.lockb 6
stage_file npm-shrinkwrap.json 9
stage_file go.sum 11
stage_file src/generated/api.ts 30
stage_file src/__generated__/types.ts 18
stage_file src/client.generated.ts 14
stage_file src/app.min.js 22
stage_file src/app.min.css 7
stage_file src/Thing.snap 16
git -C "$repo" commit -q -m generated
out="$(GIT_LITERAL_PATHSPECS=1 run_size "$check")"; rc=$?
assert_rc "generated and lock files do not change the exit" 1 $rc
assert_contains "lockfiles omitted from app" "$out" "mr-size app: 69 changed lines"
assert_contains "support total ignores lockfiles" "$out" "mr-size support: 118 changed lines"
assert_not_contains "directory table omits package-lock" "$out" "package-lock"
assert_not_contains "directory table omits generated dir" "$out" "generated/"

add_header_file() {
  local path="$1" lines="$2" header
  read -r header
  mkdir -p "$(dirname "$repo/$path")"
  { printf '%s\n' "$header"; seq 1 "$lines"; } > "$repo/$path"
  git -C "$repo" add -- "$path"
  git -C "$repo" commit -q -m "$path"
}

stage_file plain/app.ts 9
stage_file frontend/src/api/model/old.ts 4
git -C "$repo" commit -q -m plain
git -C "$repo" commit -q --allow-empty -m marker
before="$(run_size "$check")"
add_header_file frontend/src/api/endpoint/new.ts 50 <<<"/** Generated by orval v7. Do not edit manually. */"
add_header_file plain/app.ts 20 <<<"// plain header"
add_header_file frontend/src/api/model/old.ts 30 <<<"// DO NOT EDIT"
git -C "$repo" rm -q -- frontend/src/api/model/old.ts
git -C "$repo" commit -q -m "delete old"
add_header_file frontend/src/api/schema/gone.ts 7 <<<"// @generated"
mid="$(run_size "$check")"
assert_contains "header-marked added file omitted, plain modified file counted" "$mid" "mr-size app: 90 changed lines"
git -C "$repo" checkout -q -b gen-base
add_header_file frontend/src/api/schema/del.ts 60 <<<"// @generated"
git -C "$repo" checkout -q feature
git -C "$repo" merge -q gen-base -m merge >/dev/null
git -C "$repo" rm -q -- frontend/src/api/schema/del.ts
git -C "$repo" commit -q -m "delete generated"
after="$(run_size "$check")"
assert_contains "deleted header-marked file omitted" "$after" "mr-size app: 90 changed lines"

make_stale_clone() {
  local name="$1" default="$2" source="$TMPROOT/$1-src" remote="$TMPROOT/$1-remote.git"
  git init -q --bare -b "$default" "$remote"
  new_repo "$source"
  git -C "$source" checkout -q -b "$default"
  printf 'base\n' > "$source/base.txt"
  git -C "$source" add -- base.txt
  git -C "$source" commit -q -m base
  git -C "$source" push -q "$remote" "$default"
  git -C "$source" checkout -q -b feat/presentation
  seq 1 30 > "$source/feature.txt"
  git -C "$source" add -- feature.txt
  git -C "$source" commit -q -m feature
  git clone -q --local "$source" "$TMPROOT/$name"
  git -C "$TMPROOT/$name" remote set-url origin "$remote"
  git -C "$TMPROOT/$name" fetch -q origin
  git -C "$TMPROOT/$name" checkout -q -b work "origin/$default"
}

make_stale_clone stale main
stale="$TMPROOT/stale"
assert_eq "fixture origin/HEAD is stale" "origin/feat/presentation" "$(git -C "$stale" symbolic-ref --short refs/remotes/origin/HEAD)"
assert_eq "stale origin/HEAD loses to origin/main" "origin/main" "$(cd "$stale" && "$check" --print-base)"

git -C "$stale" remote set-url origin "$TMPROOT/does-not-exist.git"
assert_eq "unreachable origin falls back offline" "origin/main" "$(cd "$stale" && "$check" --print-base)"

make_stale_clone custom develop
custom="$TMPROOT/custom"
git -C "$custom" update-ref refs/remotes/origin/main "$(git -C "$custom" rev-parse origin/develop)"
assert_eq "remote default beats a legacy origin/main" "origin/develop" "$(cd "$custom" && "$check" --print-base)"

help="$("$check" --help)"
assert_contains "help states app defaults" "$help" "MR_SIZE_SOFT (600) / MR_SIZE_HARD (1200)"
assert_contains "help states support defaults" "$help" "MR_SIZE_SUPPORT_SOFT (1200) / MR_SIZE_SUPPORT_HARD (2400)"
assert_contains "help states docs defaults" "$help" "MR_SIZE_DOCS_SOFT (3000) / MR_SIZE_DOCS_HARD (6000)"

defaults="$TMPROOT/defaults"
new_repo "$defaults"
git -C "$defaults" checkout -q -b main
printf 'base\n' > "$defaults/base.txt"
git -C "$defaults" add -- base.txt
git -C "$defaults" commit -q -m base
git -C "$defaults" checkout -q -b feature
add_default() {
  mkdir -p "$(dirname "$defaults/$1")"
  seq 1 "$2" > "$defaults/$1"
  git -C "$defaults" add -- "$1"
  git -C "$defaults" commit -q -m "$1"
}
run_default() {
  (cd "$defaults" && unset MR_SIZE_SOFT MR_SIZE_HARD MR_SIZE_SUPPORT_SOFT MR_SIZE_SUPPORT_HARD \
    MR_SIZE_DOCS_SOFT MR_SIZE_DOCS_HARD && MR_BASE=main "$check")
}
add_default src/app.ts 1000
add_default scripts/tool.sh 2000
add_default docs/guide.md 5000
out="$(run_default)"; rc=$?
assert_rc "default limits pass under every hard limit" 0 $rc
assert_contains "app over 600 warns by default" "$out" "WARN app:"
assert_contains "support over 1200 warns by default" "$out" "WARN support:"
assert_contains "docs over 3000 warns by default" "$out" "WARN docs:"
assert_not_contains "nothing blocks under the defaults" "$out" "BLOCKED"
add_default src/more.ts 201
out="$(run_default)"; rc=$?
assert_rc "app over 1200 blocks by default" 1 $rc
assert_contains "default app block names the bucket" "$out" "BLOCKED app:"
add_default scripts/more.sh 401
add_default docs/more.md 1001
out="$(run_default)"; rc=$?
assert_contains "support over 2400 blocks by default" "$out" "BLOCKED support:"
assert_contains "docs over 6000 blocks by default" "$out" "BLOCKED docs:"

finish
