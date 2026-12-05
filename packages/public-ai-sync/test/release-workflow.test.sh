#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../repo/test-lib.sh"
repo_root="$(cd "$here/../../.." && pwd)"
wf="$repo_root/.github/workflows/release.yml"

[ -f "$wf" ] && ok || bad "release.yml missing"
assert_contains "tag trigger" "$(cat "$wf")" 'tags:'
assert_contains "v glob" "$(cat "$wf")" '"v*"'
assert_contains "workflow_dispatch" "$(cat "$wf")" "workflow_dispatch"
assert_contains "pypi environment" "$(cat "$wf")" "environment: pypi"
assert_contains "npm environment" "$(cat "$wf")" "environment: npm"
assert_contains "crates environment" "$(cat "$wf")" "environment: crates-io"
assert_contains "rubygems environment" "$(cat "$wf")" "environment: rubygems"
assert_contains "nuget environment" "$(cat "$wf")" "environment: nuget"
assert_contains "maven environment" "$(cat "$wf")" "environment: maven-central"

jobs="$(grep -E '^  (version|pypi|npm|crates-io|rubygems|nuget|maven-central):' "$wf" | tr -d ' :')"
assert_contains "version job" "$jobs" "version"
assert_contains "pypi job" "$jobs" "pypi"
assert_contains "npm job" "$jobs" "npm"
assert_contains "crates-io job" "$jobs" "crates-io"
assert_contains "rubygems job" "$jobs" "rubygems"
assert_contains "nuget job" "$jobs" "nuget"
assert_contains "maven-central job" "$jobs" "maven-central"

needs="$(grep -E 'needs:' "$wf" | tr -d ' ' | sort -u | tr '\n' ' ')"
assert_eq "registry jobs need version only" "needs:version " "$needs"
assert_contains "pypi oidc" "$(cat "$wf")" "id-token: write"
assert_contains "maven secrets" "$(cat "$wf")" "MAVEN_CENTRAL_USERNAME"
assert_contains "cargo token fallback" "$(cat "$wf")" "CARGO_REGISTRY_TOKEN"
assert_contains "cargo token in env" "$(cat "$wf")" "env.CARGO_REGISTRY_TOKEN"
assert_not_contains "no packagist job" "$jobs" "packagist"
assert_not_contains "no go job" "$jobs" $'\ngo\n'
finish
