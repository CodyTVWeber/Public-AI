#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../repo/test-lib.sh"
repo_root="$(cd "$here/../../.." && pwd)"
gate="$repo_root/packages/release-gate.sh"
summary="$repo_root/packages/release-summary.sh"
new_tmp

run_gate() {
  local registry="$1" kind="$2" out="$TMPROOT/out" log
  shift 2
  : > "$out"
  log="$(env GITHUB_OUTPUT="$out" "$@" bash "$gate" "$registry" "$kind" 2>&1)"
  GATE_RC=$?
  GATE_LOG="$log"
  GATE_RESULT="$(sed -n 's/^result=//p' "$out" | tail -1)"
  GATE_AUTH="$(sed -n 's/^auth=//p' "$out" | tail -1)"
}

run_gate pypi oidc RELEASE_DRY_RUN=true
assert_rc "dry-run rc" 0 "$GATE_RC"
assert_eq "dry-run result" dry-run "$GATE_RESULT"

run_gate pypi oidc RELEASE_GATE=true
assert_eq "oidc gate on" publish "$GATE_RESULT"
assert_not_contains "oidc on has no notice" "$GATE_LOG" "skip publish"

run_gate pypi oidc RELEASE_GATE=
assert_eq "oidc gate off" skipped "$GATE_RESULT"
assert_contains "oidc skip notice" "$GATE_LOG" "PUBLISH_PYPI"
assert_contains "oidc skip workflow command" "$GATE_LOG" "::notice title=pypi::"

run_gate crates-io cargo CARGO_REGISTRY_TOKEN=tok
assert_eq "cargo token result" publish "$GATE_RESULT"
assert_eq "cargo token auth" token "$GATE_AUTH"

run_gate crates-io cargo CARGO_REGISTRY_TOKEN= RELEASE_GATE=true
assert_eq "cargo oidc result" publish "$GATE_RESULT"
assert_eq "cargo oidc auth" oidc "$GATE_AUTH"

run_gate crates-io cargo CARGO_REGISTRY_TOKEN= RELEASE_GATE=
assert_eq "cargo neither skipped" skipped "$GATE_RESULT"
assert_contains "cargo skip names both" "$GATE_LOG" "CARGO_REGISTRY_TOKEN"

run_gate maven-central maven \
  MAVEN_CENTRAL_USERNAME=u MAVEN_CENTRAL_PASSWORD=p \
  MAVEN_GPG_PRIVATE_KEY=k MAVEN_GPG_PASSPHRASE=s
assert_eq "maven complete" publish "$GATE_RESULT"

run_gate maven-central maven \
  MAVEN_CENTRAL_USERNAME=u MAVEN_CENTRAL_PASSWORD= \
  MAVEN_GPG_PRIVATE_KEY=k MAVEN_GPG_PASSPHRASE=s
assert_eq "maven missing password" skipped "$GATE_RESULT"
assert_contains "maven names empty secret" "$GATE_LOG" "MAVEN_CENTRAL_PASSWORD"
assert_not_contains "maven omits set secret" "$GATE_LOG" "MAVEN_GPG_PRIVATE_KEY"

sum_out="$TMPROOT/sum"
: > "$sum_out"
table="$(
  GITHUB_STEP_SUMMARY="$sum_out" \
    ROW_PYPI=success,publish \
    ROW_NPM=success,skipped \
    ROW_CRATES_IO=success,dry-run \
    ROW_RUBYGEMS=failure,publish \
    ROW_NUGET=skipped, \
    ROW_MAVEN_CENTRAL=success,skipped \
    bash "$summary"
)"
assert_contains "summary published" "$table" "| pypi | publish |"
assert_contains "summary skipped var" "$table" "| npm | skipped |"
assert_contains "summary dry-run" "$table" "| crates-io | dry-run |"
assert_contains "summary failed job" "$table" "| rubygems | failed |"
assert_contains "summary github skip" "$table" "| nuget | skipped |"
assert_contains "summary maven skip" "$table" "| maven-central | skipped |"
finish
