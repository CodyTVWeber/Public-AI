#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: run-all.sh [--fast] [-j|--jobs N] [--timings FILE] [--changed BASE] [-h|--help]
Runs every *.test.sh (bash) and *.test.mjs (node --test) under pack domain trees.
  (default)  full run: every test file
  --fast     smoke tier: skips the test files whose basename is listed in
             repo/slow.list (one basename per line, the slowest quarter by wall time)
  --changed BASE
             tests repo/activate-ai.mjs selects for git diff BASE...HEAD.
             When that selector reports a full suite, every test file runs
  -j, --jobs N
             test files run at once (default: RUN_ALL_JOBS, else CPU count minus the
             1-minute load average, at least 1, so concurrent runs share the machine).
             Each file's output prints when it ends; failures end with a FAIL line
  --timings FILE
             write <seconds><TAB><file relative to repo> per test file, sorted by file
  A BASE equal to HEAD falls back to HEAD~1 with a warning
Exit: 0 all passed, 1 at least one failed, 2 usage, 3 when --changed cannot read the diff
EOF2
}

cpu_count() { getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4; }

load_one() {
  local raw="${RUN_ALL_LOAD:-}"
  [ -n "$raw" ] || raw="$(cut -d' ' -f1 /proc/loadavg 2>/dev/null || sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | awk '{print $1}')"
  case "$raw" in ''|*[!0-9.]*) echo 0 ;; *) echo "${raw%%.*}" ;; esac
}

fast=0
timings=""
changed_base=""
activated_mode=""
cpus="$(cpu_count)"
jobs="${RUN_ALL_JOBS:-}"
if [ -z "$jobs" ]; then
  load="$(load_one)"
  jobs=$((cpus - load))
  [ "$jobs" -ge 1 ] || jobs=1
  [ "$jobs" -ge "$cpus" ] || echo "run-all: load $load on $cpus CPUs; running $jobs test files at once" >&2
fi
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --fast) fast=1 ;;
    -j|--jobs) jobs="${2:-}"; shift ;;
    --timings) timings="${2:-}"; [ -n "$timings" ] || { usage >&2; exit 2; }; shift ;;
    --changed)
      changed_base="${2:-}"
      [ -n "$changed_base" ] || { usage >&2; exit 2; }
      shift
      ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done
case "$jobs" in ''|*[!0-9]*|0) usage >&2; exit 2 ;; esac

export TEST_JOBS=1
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
slow_list="$root/repo/slow.list"
activated=""
if [ -n "$changed_base" ]; then
  if [ "$(git -C "$root" rev-parse "$changed_base" 2>/dev/null)" = "$(git -C "$root" rev-parse HEAD 2>/dev/null)" ]; then
    echo "run-all: WARNING base $changed_base equals HEAD (already pushed?); diffing HEAD~1 instead" >&2
    changed_base="HEAD~1"
  fi
  activated="$(node "$root/repo/activate-ai.mjs" --print tests --root "$root" "$changed_base")" || exit $?
  activated_mode="$(printf '%s\n' "$activated" | head -n 1)"
fi
work="$(mktemp -d "${TMPDIR:-/tmp}/run-all.XXXXXX")"
trap 'rm -rf "$work"' EXIT
count=0
skipped=0

is_slow() { [ -f "$slow_list" ] && grep -qxF -- "$(basename "$1")" "$slow_list"; }

list_tests() {
  if [ -n "$changed_base" ] && [ "$activated_mode" != full ]; then
    printf '%s\n' "$activated" | tail -n +2 | while IFS= read -r rel; do
      [ -n "$rel" ] || continue
      case "$rel" in *.test.sh|*.test.mjs) ;; *) continue ;; esac
      [ -f "$root/$rel" ] || continue
      printf '%s\0' "$root/$rel"
    done
    return
  fi
  scan_tests
}

scan_tests() {
  for tree in development repo understand writing life engineering experimental start-here shared packages/public-ai-sync; do
    [ -d "$root/$tree" ] || continue
    find "$root/$tree" -type f \( -name '*.test.sh' -o -name '*.test.mjs' \) \
      -not \( -path '*/setup-repo/assets/*' -not -path '*/setup-repo/assets/scripts/tests/*' \) \
      -not -path '*/node_modules/*' \
      -print0 2>/dev/null
  done
}

now_ms() { node -p 'Date.now()'; }

run_one() {
  local t="$1" id="$2" rc started ended ms
  started="$(now_ms)"
  case "$t" in
    *.test.mjs) node --test "$t" >"$work/$id.log" 2>&1 ;;
    *) bash "$t" >"$work/$id.log" 2>&1 ;;
  esac
  rc=$?
  [ "$rc" -eq 0 ] || echo "FAIL $t (exit $rc)" >>"$work/$id.log"
  ended="$(now_ms)"
  ms=$((ended - started))
  printf '%d.%03d\t%s\n' "$((ms / 1000))" "$((ms % 1000))" "${t#"$root"/}" >"$work/$id.time"
  echo "$rc" >"$work/$id.rc"
}

flush_done() {
  local rc_file id
  for rc_file in "$work"/*.rc; do
    [ -e "$rc_file" ] || continue
    id="$(basename "$rc_file" .rc)"
    cat "$work/$id.log"
    mv "$rc_file" "$work/$id.done"
  done
}

while IFS= read -r -d '' t; do
  if [ "$fast" -eq 1 ] && is_slow "$t"; then
    skipped=$((skipped + 1))
    continue
  fi
  count=$((count + 1))
  while [ "$(jobs -rp | wc -l)" -ge "$jobs" ]; do
    flush_done
    sleep 0.1
  done
  run_one "$t" "$count" </dev/null &
done < <(sort -z < <(list_tests))
wait
flush_done

[ -z "$timings" ] || cat "$work"/*.time 2>/dev/null | sort -t "$(printf '\t')" -k2 >"$timings"
failed="$(cat "$work"/*.done 2>/dev/null | grep -cvx 0)"
scope="full"
[ -n "$changed_base" ] && [ "$activated_mode" != full ] && scope="activated"
echo "run-all: $count test files, $failed failed, $skipped skipped ($scope)"
[ "$scope" = activated ] && [ "$count" -eq 0 ] && echo "run-all: no test file maps to the changed paths (docs-only or untested); nothing was checked"
[ "$failed" -eq 0 ]
