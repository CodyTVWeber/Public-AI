#!/usr/bin/env bash
set -euo pipefail

MAX_BYTES=32768
KIND_OK="image video curl query log diagram script build"

usage() {
  cat <<'EOF'
Usage: check-evidence-dir.sh DIR [--allow-pending]
Checks the plan sibling folder: kinds.json, evidence.md, no binaries, each file
≤ 32768 bytes. kinds includes script → a .sh; query → a .sql or .sh.
Empty kinds[] (no product evidence) is valid and needs no script.
try-it.sh (the Try it script a reviewer runs) must start with #! and have --help,
git clone, a trap ... EXIT cleanup, and a readiness wait (assets/try-it.sh is the skeleton).
When it leaves the app running (MANUAL=1) it also needs --check, --stop, --no-open, an open
step, and a MANUAL STEPS block (LOG_EVIDENCE=1 also needs --logs, tail -f, the log path, Look for, Must be absent), and fails while a REPLACE: placeholder remains in MANUAL_STEPS.
It holds one-off checks of this MR only; lasting behavior is an atdd row. Fails on a
unit runner (vitest, jest, pnpm/npm/yarn [run] test) and on an unscoped mvn test|verify, gradle test,
go test, or pytest. Scoped = -Dtest=, -Dit.test=, --tests, -run, -k, or a test path.
Stdout: {"ok","missing":[],"kinds":[],"files":[]}. Exit: 0 ok, 1 missing, 2 usage.
EOF
}

allow_pending=false
dir=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --allow-pending) allow_pending=true; shift ;;
    -*) echo "unknown flag: $1" >&2; usage >&2; exit 2 ;;
    *) [ -z "$dir" ] || { usage >&2; exit 2; }; dir="$1"; shift ;;
  esac
done
[ -n "$dir" ] || { usage >&2; exit 2; }
[ -d "$dir" ] || { echo "no such directory: $dir" >&2; exit 2; }
dir="$(cd "$dir" && pwd)"

check_kinds_file() {
  local kinds k
  [ -f "$dir/kinds.json" ] || { add "kinds.json: missing"; return 0; }
  jq -e 'type == "object" and (.kinds | type == "array") and (.reason | type == "string" and length > 0)' \
    "$dir/kinds.json" >/dev/null 2>&1 || { add "kinds.json: need {kinds[], reason}"; return 0; }
  kinds_json=$(jq -c '.kinds' "$dir/kinds.json")
  kinds=$(jq -r '.kinds[]' "$dir/kinds.json")
  while IFS= read -r k; do
    [ -n "$k" ] || continue
    kind_ok "$k" || add "kinds.json: unknown kind $k"
  done <<<"$kinds"
}

check_evidence_md() {
  local body
  [ -f "$dir/evidence.md" ] || { add "evidence.md: missing"; return 0; }
  body=$(cat "$dir/evidence.md")
  printf '%s\n' "$body" | awk 'NR<=10 && /^Date: [0-9]{4}-[0-9]{2}-[0-9]{2}/ { found=1 } END { exit found ? 0 : 1 }' \
    || add "evidence.md: Date: YYYY-MM-DD in first 10 lines"
  printf '%s\n' "$body" | grep -E '^## Proof' >/dev/null || add "evidence.md: ## Proof"
  if printf '%s\n' "$body" | grep -E 'https?://' >/dev/null; then
    :
  elif [ "$allow_pending" = true ] && printf '%s\n' "$body" | grep -E '^PR: pending' >/dev/null; then
    :
  else
    add "evidence.md: PR URL (or PR: pending with --allow-pending)"
  fi
  if printf '%s\n' "$body" | grep -F '{{' >/dev/null; then add "evidence.md: leftover {{placeholder}}"; fi
}

check_kind_files() {
  local kinds="$1"
  case ",$(jq -r 'join(",")' <<<"$kinds")," in
    *,script,*) has_ext sh || add "script: need a .sh in the folder" ;;
  esac
  case ",$(jq -r 'join(",")' <<<"$kinds")," in
    *,query,*)
      has_ext sql || has_ext sh || add "query: need a .sql or a .sh"
      ;;
  esac
}

UNIT_RUNNER_RE='(^|[^[:alnum:]_-])(vitest|jest)([^[:alnum:]_-]|$)|(pnpm|npm|yarn)[[:space:]]+(run[[:space:]]+)?test'
SUITE_RUNNER_RE='(^|[^[:alnum:]_-])pytest([^[:alnum:]_-]|$)|mvn[^|;&]*[[:space:]](test|verify)([^[:alnum:]_-]|$)|go[[:space:]]+test|gradle(w)?[^|;&]*[[:space:]]test([^[:alnum:]_-]|$)'
SCOPE_RE='-Dtest=|-Dit\.test=|--tests|[[:space:]]-run[[:space:]=]|[[:space:]]-k[[:space:]]|[[:alnum:]_/.-]+\.py|::|_test\.go'

check_try_it_script() {
  local f="$dir/try-it.sh"
  [ -f "$f" ] || return 0
  head -n1 "$f" | grep '^#!' >/dev/null || add "try-it.sh: needs a #! line"
  grep -Eq -- '--help' "$f" || add "try-it.sh: needs --help"
  grep -Eq 'git clone' "$f" || add "try-it.sh: must git clone the branch into a temp dir"
  grep -Eq '^[[:space:]]*trap[^#]*EXIT' "$f" || add "try-it.sh: needs a trap ... EXIT teardown"
  grep -Eq "$UNIT_RUNNER_RE" "$f" && add "try-it.sh: invokes a unit test runner; unit tests belong to CI"
  grep -E "$SUITE_RUNNER_RE" "$f" | grep -Ev -e "$SCOPE_RE" >/dev/null && add "try-it.sh: invokes an unscoped test suite; scope to the change's system or API tests (-Dtest=, -Dit.test=, --tests, -run, -k, or a test path)"
  grep -Eqi 'ready' "$f" || add "try-it.sh: needs a readiness wait (wait_ready)"
  if grep -Eq '^MANUAL=1' "$f"; then check_try_it_manual "$f"; fi
}

check_try_it_manual() {
  local f="$1" flag
  for flag in --check --stop --no-open; do
    grep -Eq -- "$flag" "$f" || add "try-it.sh: leaves the app running, needs $flag"
  done
  grep -Eq '(^|[^[:alnum:]_])(open|xdg-open)[[:space:]]' "$f" || add "try-it.sh: leaves the app running, needs an open/xdg-open step to the manual test page"
  if grep -Eq '^LOG_EVIDENCE=1' "$f"; then check_try_it_log "$f"; fi
  if grep -Fq 'REPLACE:' "$f"; then add "try-it.sh: MANUAL_STEPS still has a REPLACE: placeholder"; fi
  grep -Fq 'MANUAL STEPS' "$f" || add "try-it.sh: leaves the app running, needs a MANUAL STEPS block"
}

check_try_it_log() {
  local f="$1" needle
  for needle in '--logs' 'tail -f' 'app.log' 'Look for' 'Must be absent'; do
    grep -Fq -- "$needle" "$f" || add "try-it.sh: LOG_EVIDENCE=1 needs $needle in MANUAL STEPS"
  done
}

scan_files() {
  local f rel bytes
  while IFS= read -r -d '' f; do
    rel="${f#"$dir"/}"
    bytes=$(wc -c <"$f" | tr -d ' ')
    is_bin "$rel" && add "binary: $rel"
    [ "$bytes" -le "$MAX_BYTES" ] || add "over ${MAX_BYTES}B: $rel"
    files_json=$(jq -c --arg p "$rel" --argjson b "$bytes" '. + [{path:$p,bytes:$b}]' <<<"$files_json")
  done < <(find "$dir" -type f ! -path '*/.*' -print0 | sort -z)
}

has_ext() { find "$dir" -type f -name "*.$1" ! -path '*/.*' | grep . >/dev/null; }
is_bin() { case "${1##*.}" in png|jpg|jpeg|gif|webp|pdf|zip|gz|ico|mov|mp4) return 0 ;; esac; return 1; }
kind_ok() { case " $KIND_OK " in *" $1 "*) return 0 ;; esac; return 1; }
add() { missing=$(jq -c --arg m "$1" '. + [$m]' <<<"$missing"); }

missing="[]"
kinds_json="[]"
files_json="[]"
check_kinds_file
check_evidence_md
[ "$kinds_json" != "[]" ] && check_kind_files "$kinds_json"
check_try_it_script
scan_files
ok=true
[ "$missing" = "[]" ] || ok=false
jq -nc --argjson ok "$ok" --argjson missing "$missing" --argjson kinds "$kinds_json" --argjson files "$files_json" \
  '{ok:$ok,missing:$missing,kinds:$kinds,files:$files}'
[ "$ok" = true ]
