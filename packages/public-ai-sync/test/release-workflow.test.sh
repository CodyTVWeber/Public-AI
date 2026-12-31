#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../repo/test-lib.sh"
repo_root="$(cd "$here/../../.." && pwd)"
wf="$repo_root/.github/workflows/release.yml"

[ -f "$wf" ] && ok || bad "release.yml missing"
assert_contains "tag trigger" "$(cat "$wf")" 'tags:'
assert_contains "v glob" "$(cat "$wf")" '"v*"'
assert_contains "daily schedule" "$(cat "$wf")" "schedule:"
assert_contains "monday through saturday cron" "$(cat "$wf")" 'cron: "0 12 * * 1-6"'
assert_not_contains "no sunday cron star" "$(cat "$wf")" 'cron: "0 12 * * *"'
assert_not_contains "no sunday zero" "$(cat "$wf")" '0 12 * * 0'
assert_not_contains "no sunday seven" "$(cat "$wf")" '0 12 * * 7'
assert_contains "workflow_dispatch" "$(cat "$wf")" "workflow_dispatch"
assert_not_contains "no reusable caller" "$(cat "$wf")" "workflow_call"
[ ! -f "$repo_root/.github/workflows/public-ai-sync-bump.yml" ] && ok || bad "bump workflow still present"
assert_contains "pypi environment" "$(cat "$wf")" "environment: pypi"
assert_contains "npm environment" "$(cat "$wf")" "environment: npm"
assert_contains "crates environment" "$(cat "$wf")" "environment: crates-io"
assert_contains "rubygems environment" "$(cat "$wf")" "environment: rubygems"
assert_contains "nuget environment" "$(cat "$wf")" "environment: nuget"
assert_contains "maven environment" "$(cat "$wf")" "environment: maven-central"

jobs="$(grep -E '^  (bump|version|pypi|npm|crates-io|rubygems|nuget|maven-central|summary|github-release):' "$wf" | tr -d ' :')"
assert_contains "bump job" "$jobs" "bump"
assert_contains "version job" "$jobs" "version"
assert_contains "pypi job" "$jobs" "pypi"
assert_contains "npm job" "$jobs" "npm"
assert_contains "crates-io job" "$jobs" "crates-io"
assert_contains "rubygems job" "$jobs" "rubygems"
assert_contains "nuget job" "$jobs" "nuget"
assert_contains "maven-central job" "$jobs" "maven-central"
assert_contains "summary job" "$jobs" "summary"
assert_contains "github-release job" "$jobs" "github-release"

need_version="$(grep -c 'needs: version' "$wf")"
assert_eq "registry and github-release jobs need version" "7" "$need_version"
assert_contains "github-release needs version" "$(cat "$wf")" $'github-release:\n    needs: version'
registry_if="$(grep -c "always() && !cancelled() && needs.version.result == 'success'" "$wf")"
assert_eq "six registry jobs run after skipped bump" "6" "$registry_if"
assert_contains "version needs bump" "$(cat "$wf")" "needs: bump"
assert_contains "summary needs registries" "$(cat "$wf")" "needs: [version, pypi, npm, crates-io, rubygems, nuget, maven-central]"
assert_contains "summary always runs" "$(cat "$wf")" "if: \${{ always() && needs.version.result == 'success' }}"
assert_contains "github release create" "$(cat "$wf")" "release-notes.mjs"
assert_contains "contents write" "$(cat "$wf")" "contents: write"
assert_contains "skip unchanged output" "$(cat "$wf")" "skipped"
assert_contains "sync tests excluded from pack paths" "$(cat "$repo_root/packages/public-ai-sync/scripts/pack-paths.mjs")" "packages/public-ai-sync/test"
assert_contains "pypi oidc" "$(cat "$wf")" "id-token: write"
assert_contains "maven secrets" "$(cat "$wf")" "MAVEN_CENTRAL_USERNAME"
assert_contains "cargo token fallback" "$(cat "$wf")" "CARGO_REGISTRY_TOKEN"
assert_contains "cargo token in env" "$(cat "$wf")" "env.CARGO_REGISTRY_TOKEN"
assert_contains "pypi publish gate" "$(cat "$wf")" "vars.PUBLISH_PYPI"
assert_contains "npm publish gate" "$(cat "$wf")" "vars.PUBLISH_NPM"
assert_contains "crates publish gate" "$(cat "$wf")" "vars.PUBLISH_CRATES_IO"
assert_contains "rubygems publish gate" "$(cat "$wf")" "vars.PUBLISH_RUBYGEMS"
assert_contains "rubygems oidc owner" "$(cat "$wf")" "owner:"
assert_contains "rubygems owner fallback" "$(cat "$wf")" "vars.RUBYGEMS_OWNER || '257491'"
assert_contains "nuget publish gate" "$(cat "$wf")" "vars.PUBLISH_NUGET"
assert_contains "gate script" "$(cat "$wf")" "packages/release-gate.sh"
assert_contains "summary script" "$(cat "$wf")" "packages/release-summary.sh"
assert_not_contains "no packagist job" "$jobs" "packagist"
assert_not_contains "no go job" "$jobs" $'\ngo\n'
finish
