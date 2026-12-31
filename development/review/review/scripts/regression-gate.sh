#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'USAGE'
Usage: regression-gate.sh <repo-dir> [--base REF] [--only-failed] [--discover-only]
  Finds the repo's regression command, refuses a dirty tree, runs it, prints JSON on stdout:
  {status: passed|failed|skipped, command, source, scope: full|failed-groups, log_tail (last 40 lines)}
  Failure adds failed_groups[] and env_hints[]. Never pushes, merges, or posts.
Discovery order (first hit wins; this is the one canonical order for the gate):
  1. Documented gate: first `backticked` command (starting with a known runner) on a line
     mentioning "PIR end gate", "system regression" or "regression gate" in AGENTS.md,
     docs/rules/testing.md, tests/system/README.md
  2. Explicit regression target: package.json script test:system:regression | test:regression |
     regression; Makefile target regression
  3. Fallback chain, lint -> typecheck -> unit tests, joined with &&, first ecosystem found:
     package.json scripts (lint, typecheck|type-check|check-types, test) | Makefile targets
     (lint, typecheck, test; else check) | pom.xml (mvn verify) | Python config
     (ruff check, mypy, pytest when configured)
  Nothing found -> status skipped (exit 0).
Failed groups: after a failure the log is read for Maven surefire/failsafe classes (+ module from
  target/surefire-reports), JS runner `FAIL <path>` files, and pytest `FAILED <nodeid>` ids. Unknown
  format -> no groups; the full run stays the only mode. With groups, {command, groups, module, sha}
  is saved in <git-dir>/regression-gate-failed.json (untracked); a passing full run removes it.
  A saved set narrows only a Maven command (-Dtest, -pl), `<pnpm|npm|yarn> test`, or `pytest`;
  lint/typecheck parts of a chain are skipped in a narrowed run.
Default mode with saved groups = failed-first: run the narrowed command; still failing -> report
  scope failed-groups and stop; passing -> continue with the full run (scope full).
--only-failed  run just the narrowed command from the saved state; adds full_run_required: true
               (the full gate is still required before merge-ready). No saved state -> exit 3
--base REF  on failure, rerun in a temporary local clone at REF (only the narrowed command when a
            narrowed set exists); each failure also failing there is labelled pre_existing; adds
            base_status, pre_existing, new_failures, failures[] (failure lines, or group names when
            narrowed; pre_existing true = every failure also fails on base: report, do not block)
--discover-only  print {command, source} and exit without running
env_hints: generic log patterns (JDK too old, missing cloud region, registry 401, command not found)
  mark a failure as likely environmental; status stays failed
Exit: 0 passed/skipped, 1 failed, 2 usage, 3 precondition (not a git repo, dirty tree, no state for --only-failed)
USAGE
}

die() { echo "regression-gate: $1" >&2; exit "${2:-2}"; }

repo=""
base=""
discover_only=false
only_failed=false
while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --base) [[ $# -ge 2 ]] || die "--base needs a value"; base="$2"; shift 2 ;;
    --discover-only) discover_only=true; shift ;;
    --only-failed) only_failed=true; shift ;;
    -*) die "unknown flag: $1" ;;
    *) [[ -z "$repo" ]] || die "extra argument: $1"; repo="$1"; shift ;;
  esac
done
[[ -n "$repo" ]] || { usage; exit 2; }
[[ -d "$repo" ]] || die "not a directory: $repo"
repo="$(cd "$repo" && pwd)"

CMD=""
SOURCE=""

span_command() {
  local span
  while IFS= read -r span; do
    span="${span#\`}"
    span="${span%\`}"
    case "$span" in
      npm\ *|pnpm\ *|yarn\ *|make\ *|mvn\ *|./mvnw*|./gradlew*|gradle\ *|pytest*|python3\ *|uv\ *|poetry\ *|cargo\ *|go\ *|bash\ *|sh\ *|./*)
        printf '%s\n' "$span"; return 0 ;;
    esac
  done < <(printf '%s\n' "$1" | grep -o '`[^`]*`' || true)
  return 1
}

doc_command() {
  local f line span
  for f in AGENTS.md docs/rules/testing.md tests/system/README.md; do
    [[ -f "$repo/$f" ]] || continue
    while IFS= read -r line; do
      span="$(span_command "$line")" || continue
      CMD="$span"; SOURCE="$f"; return 0
    done < <(grep -Ei 'pir end gate|system[ -]regression|regression gate' "$repo/$f" || true)
  done
  return 1
}

pkg_runner() {
  if [[ -f "$repo/pnpm-lock.yaml" ]]; then echo "pnpm run"
  elif [[ -f "$repo/yarn.lock" ]]; then echo "yarn"
  else echo "npm run"; fi
}

pkg_has_script() {
  [[ -f "$repo/package.json" ]] || return 1
  jq -e --arg s "$1" '(.scripts // {}) | has($s)' "$repo/package.json" >/dev/null 2>&1
}

pkg_script_is_placeholder() {
  jq -e --arg s "$1" '(.scripts[$s] // "") | test("no test specified")' "$repo/package.json" >/dev/null 2>&1
}

make_has_target() {
  [[ -f "$repo/Makefile" ]] || return 1
  grep -Eq "^$1[[:space:]]*:" "$repo/Makefile"
}

explicit_command() {
  local s
  for s in test:system:regression test:regression regression; do
    if pkg_has_script "$s"; then
      CMD="$(pkg_runner) $s"; SOURCE="package.json:$s"; return 0
    fi
  done
  if make_has_target regression; then
    CMD="make regression"; SOURCE="Makefile:regression"; return 0
  fi
  return 1
}

join_and() {
  local out="" p
  for p in "$@"; do out="${out:+$out && }$p"; done
  printf '%s' "$out"
}

fallback_command() {
  node_fallback || make_fallback || maven_fallback || python_fallback
}

node_fallback() {
  local parts=() s runner
  [[ -f "$repo/package.json" ]] || return 1
  runner="$(pkg_runner)"
  pkg_has_script lint && parts+=("$runner lint")
  for s in typecheck type-check check-types; do
    if pkg_has_script "$s"; then parts+=("$runner $s"); break; fi
  done
  if pkg_has_script test && ! pkg_script_is_placeholder test; then parts+=("$runner test"); fi
  accept_chain package.json ${parts[@]+"${parts[@]}"}
}

make_fallback() {
  local parts=() s
  [[ -f "$repo/Makefile" ]] || return 1
  for s in lint typecheck test; do
    make_has_target "$s" && parts+=("make $s")
  done
  if [[ ${#parts[@]} -eq 0 ]] && make_has_target check; then parts+=("make check"); fi
  accept_chain Makefile ${parts[@]+"${parts[@]}"}
}

maven_fallback() {
  [[ -f "$repo/pom.xml" ]] || return 1
  if [[ -x "$repo/mvnw" ]]; then CMD="./mvnw -B verify"; else CMD="mvn -B verify"; fi
  SOURCE="pom.xml"
}

python_fallback() {
  local parts=()
  python_present || return 1
  python_tool_present ruff.toml ruff && parts+=("ruff check .")
  python_tool_present mypy.ini mypy && parts+=("mypy .")
  if pytest_present; then parts+=("pytest"); fi
  accept_chain python ${parts[@]+"${parts[@]}"}
}

accept_chain() {
  local source="$1"
  shift
  [[ $# -gt 0 ]] || return 1
  CMD="$(join_and "$@")"
  SOURCE="$source"
}

python_present() {
  [[ -f "$repo/pyproject.toml" || -f "$repo/pytest.ini" || -f "$repo/setup.cfg" || -f "$repo/ruff.toml" || -f "$repo/mypy.ini" ]]
}

python_tool_present() {
  [[ -f "$repo/$1" ]] || pyproject_section "$2"
}

pytest_present() {
  [[ -f "$repo/pytest.ini" || -d "$repo/tests" ]] || pyproject_section pytest
}

pyproject_section() {
  [[ -f "$repo/pyproject.toml" ]] && grep -q '^\[tool\.'"$1" "$repo/pyproject.toml"
}

doc_command || explicit_command || fallback_command || true

if [[ "$discover_only" == true ]]; then
  jq -n --arg c "$CMD" --arg s "$SOURCE" '{command: (if $c == "" then null else $c end), source: (if $s == "" then null else $s end)}'
  exit 0
fi

git -C "$repo" rev-parse --git-dir >/dev/null 2>&1 || die "not a git repo: $repo" 3
[[ -z "$(git -C "$repo" status --porcelain)" ]] || die "dirty working tree; commit or stash first: $repo" 3
git_dir="$(git -C "$repo" rev-parse --absolute-git-dir)"

lib_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$lib_dir/lib-gate-groups.sh"
. "$lib_dir/lib-gate-narrow.sh"
. "$lib_dir/lib-gate-report.sh"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
ESC="$(printf '\033')"
NCMD=""
BASE_SHA=""
G_JSON="$NO_GROUPS"

run_only_failed() {
  local log="$tmp/only.log" f
  f="$(state_path)"
  [[ -f "$f" ]] || die "no saved failed groups; run the full gate first ($f)" 3
  CMD="$(jq -r .command "$f")"
  SOURCE="$(jq -r '.source // ""' "$f")"
  NCMD="$(narrow_from_state)" || die "saved failed groups cannot narrow: $CMD" 3
  if ! run_logged "$NCMD" "$log"; then report_failure "$NCMD" "$log" failed-groups; fi
  passed_json "$NCMD" "$log" failed-groups | jq '. + {full_run_required: true}'
}

run_failed_first() {
  local log="$tmp/narrow.log"
  state_matches_command || return 0
  NCMD="$(narrow_from_state)" || return 0
  if run_logged "$NCMD" "$log"; then return 0; fi
  report_failure "$NCMD" "$log" failed-groups
}

run_full() {
  local log="$tmp/head.log"
  if ! run_logged "$CMD" "$log"; then report_failure "$CMD" "$log" full; fi
  state_clear
  passed_json "$CMD" "$log" full
}

skipped_json() {
  echo "regression-gate: no regression command found; skipped" >&2
  jq -n '{status: "skipped", command: null, source: null, log_tail: "", scope: "full"}'
}

run_logged() {
  local rc=0
  run_in "$repo" "$2" "$1" || rc=$?
  [[ $rc -eq 0 ]] || echo "regression-gate: failed (exit $rc): $1" >&2
  return "$rc"
}

run_in() {
  local dir="$1" log="$2" cmd="${3:-$CMD}" rc=0
  (cd "$dir" && bash -c "$cmd") >"$log" 2>&1 || rc=$?
  return "$rc"
}

clean_log() {
  sed "s/${ESC}\[[0-9;]*[A-Za-z]//g" "$1" | iconv -c -f UTF-8 -t UTF-8 2>/dev/null || cat "$1"
}

failure_lines() {
  clean_log "$1" \
    | grep -E 'FAIL|ERROR|not ok|AssertionError|Error:|✗|✕' \
    | sed -E -e 's/\([0-9.]+ ?m?s\)//g' -e 's/[0-9.]+ ?m?s$//' -e 's/[[:space:]]+$//' \
    | sort -u || true
}

if [[ "$only_failed" == true ]]; then
  run_only_failed
elif [[ -z "$CMD" ]]; then
  skipped_json
else
  run_failed_first
  run_full
fi
