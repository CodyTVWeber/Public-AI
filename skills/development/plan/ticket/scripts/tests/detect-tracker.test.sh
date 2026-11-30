#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"
new_tmp

tool="$here/../detect-tracker.sh"
repo="$TMPROOT/repo"
new_repo "$repo"

run() { env -u AI_TRACKER "$tool" --dir "$repo" "$@"; }
check() {
  local label="$1" want="$2" how="$3"
  shift 3
  local out
  out="$(run "$@")"
  assert_eq "$label tracker" "$want" "$(jq -r .tracker <<<"$out")"
  assert_eq "$label how" "$how" "$(jq -r .how <<<"$out")"
}

check "github ssh" github remote --remote ssh://github.com/o/r.git --clis ""
check "github https" github remote --remote https://github.com/o/r --clis ""
check "gitlab ssh" gitlab remote --remote ssh://gitlab.example.test/g/r.git --clis ""
check "gitlab https" gitlab remote --remote https://gitlab.example.test/g/r --clis ""
check "linear" linear remote --remote https://linear.app/team --clis ""
check "jira" jira remote --remote https://jira.example.test/x --clis ""
check "unknown host glab" gitlab cli --remote https://git.example.test/a --clis glab
check "unknown host gh" github cli --remote https://git.example.test/a --clis gh
check "both clis" none none --remote https://git.example.test/a --clis glab,gh
check "no clis" none none --remote https://git.example.test/a --clis ""

git -C "$repo" config ai.tracker jira
check "git config wins" jira config --remote ssh://github.com/o/r.git --clis gh
out="$(AI_TRACKER=linear "$tool" --dir "$repo" --remote ssh://github.com/o/r.git)"
assert_eq "env wins" config "$(jq -r .how <<<"$out")"
assert_eq "env value" linear "$(jq -r .tracker <<<"$out")"
git -C "$repo" config ai.tracker bogus
check "invalid config ignored" github remote --remote ssh://github.com/o/r.git --clis ""
git -C "$repo" config --unset ai.tracker
git -C "$repo" remote add origin ssh://gitlab.example.test/g/r.git
check "origin default" gitlab remote --clis ""

"$tool" --bogus >/dev/null 2>&1
assert_rc "bad flag" 2 $?
"$tool" -h >/dev/null 2>&1
assert_rc "help" 0 $?

finish
