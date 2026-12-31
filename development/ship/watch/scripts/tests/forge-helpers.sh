export GIT_AUTHOR_NAME=tester GIT_AUTHOR_EMAIL=tester GIT_COMMITTER_NAME=tester GIT_COMMITTER_EMAIL=tester
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
unset PIR_FORGE

tests_dir=$(cd "$(dirname "${BASH_SOURCE[1]}")" && pwd)
scripts=$(cd "$tests_dir/.." && pwd)
forge=$(cd "$scripts/../../../shared/forge/scripts" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
real_git=$(command -v git)
pass=0
fail=0

. "$tests_dir/../../../../shared/tests/check.sh"

jcheck() {
  check "$1" "$3" "$(printf '%s' "$out" | jq -c "$2")"
}

run() {
  rc=0
  out=$("$@" 2>"$tmp/stderr") || rc=$?
  err=$(<"$tmp/stderr")
}

finish() {
  printf '%s: pass=%s fail=%s\n' "$(basename "${BASH_SOURCE[1]}")" "$pass" "$fail"
  [ "$fail" -eq 0 ]
}

mk_repo() {
  local dir=$1 url=$2
  git init -q --bare -b main "$dir/origin.git"
  git init -q -b main "$dir/work"
  printf 'one\n' >"$dir/work/a.txt"
  git -C "$dir/work" add a.txt
  git -C "$dir/work" commit -q -m init
  git -C "$dir/work" remote add origin "$url"
  git -C "$dir/work" config "url.$dir/origin.git.insteadOf" "$url"
  git -C "$dir/work" push -q origin main
  git -C "$dir/work" fetch -q origin
}

push_from_other_clone() {
  local dir=$1 file=$2
  rm -rf "$dir/other"
  git clone -q "$dir/origin.git" "$dir/other"
  printf 'x\n' >"$dir/other/$file"
  git -C "$dir/other" add "$file"
  git -C "$dir/other" commit -q -m "add $file"
  git -C "$dir/other" push -q origin main
}

stub_bin() {
  mkdir -p "$tmp/bin"
  stubs="$tmp/stubs"
  mkdir -p "$stubs"
  : >"$stubs/calls.log"
  export STUBS=$stubs
  export PATH="$tmp/bin:$PATH"
}

no_mutations() {
  if grep -Eq 'POST|PUT|PATCH|DELETE|--method| create | merge | comment | note ' "$stubs/calls.log"; then
    fail=$((fail + 1))
    printf 'FAIL %s: mutating call seen\n' "$1" >&2
    cat "$stubs/calls.log" >&2
  else
    pass=$((pass + 1))
  fi
}

stub_show() { local d; IFS= read -r -d '' d <"$1" || true; printf '%s' "$d"; }

glab() {
  printf '%s\n' "$*" >>"$STUBS/calls.log"
  if [ -f "$STUBS/cli.fail" ]; then
    echo "auth error" >&2
    return 1
  fi
  if [ -f "$STUBS/cli.down" ]; then
    echo "read: connection reset by peer" >&2
    return 1
  fi
  if [ -f "$STUBS/cli.flaky" ] && [ "$(stub_show "$STUBS/cli.flaky")" -gt 0 ]; then
    echo $(($(stub_show "$STUBS/cli.flaky") - 1)) >"$STUBS/cli.flaky"
    echo "read: connection reset by peer" >&2
    return 1
  fi
  mr_file() {
    local n=${1##*merge_requests/}
    n=${n%%[!0-9]*}
    if [ -f "$STUBS/mr-$n.json" ]; then echo "mr-$n.json"; else echo mr.json; fi
  }
  case "$*" in
    *merge_requests/*/discussions*) stub_show "$STUBS/discussions.json" ;;
    *merge_requests/*/approvals*) stub_show "$STUBS/approvals.json" ;;
    *merge_requests/*/commits*) stub_show "$STUBS/commits.json" ;;
    *commits/*/statuses*) stub_show "$STUBS/statuses.json" ;;
    "api user") stub_show "$STUBS/user.json" ;;
    *pipelines/*/jobs*) stub_show "$STUBS/jobs.json" ;;
    *jobs/*/trace*) stub_show "$STUBS/trace.txt" ;;
    *merge_requests/[0-9]*) stub_show "$STUBS/$(mr_file "$*")" ;;
    *merge_requests\?state=merged*) stub_show "$STUBS/mr_merged.json" ;;
    *merge_requests\?*) stub_show "$STUBS/mr_list.json" ;;
    *)
      echo "unexpected: $*" >&2
      return 1
      ;;
  esac
}

gh() {
  printf '%s\n' "$*" >>"$STUBS/calls.log"
  if [ -f "$STUBS/cli.fail" ]; then
    echo "auth error" >&2
    return 1
  fi
  if [ -f "$STUBS/cli.down" ]; then
    echo "read: connection reset by peer" >&2
    return 1
  fi
  if [ -f "$STUBS/cli.flaky" ] && [ "$(stub_show "$STUBS/cli.flaky")" -gt 0 ]; then
    echo $(($(stub_show "$STUBS/cli.flaky") - 1)) >"$STUBS/cli.flaky"
    echo "read: connection reset by peer" >&2
    return 1
  fi
  case "$*" in
    "pr list --state merged"*) stub_show "$STUBS/gh_merged.json" ;;
    "pr list"*) stub_show "$STUBS/gh_list.json" ;;
    "pr view"*) stub_show "$STUBS/gh_view.json" ;;
    "api graphql"*) stub_show "$STUBS/gh_graphql.json" ;;
    "api user") stub_show "$STUBS/user.json" ;;
    "api repos/"*compare*) stub_show "$STUBS/compare.txt" ;;
    "run view"*) stub_show "$STUBS/trace.txt" ;;
    *)
      echo "unexpected: $*" >&2
      return 1
      ;;
  esac
}

make_stub_clis() {
  stub_bin
  export -f stub_show glab gh
}
