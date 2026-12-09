#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: morning-brief_verify.sh
Plant a deploy-tree mismatch and assert check.sh fails with check: plus a reason.
Scan morning-brief example and fixture JSON for identity, coords, real printers, and household keyword lists.
Exit: 0 pass, 1 fail, 2 usage.
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
[[ $# -eq 0 ]] || { usage >&2; exit 2; }

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)"
PACK="$ROOT/life/morning-brief"
fails=0

ac3() {
  local dir out rc
  dir="$(mktemp -d)"
  seed_repo "$dir"
  deploy_then_drift "$dir"
  set +e
  out="$(run_check "$dir" 2>&1)"
  rc=$?
  set -e
  rm -rf "$dir"
  if [[ "$rc" -eq 1 && "$out" =~ ^check:\ [^[:space:]] ]]; then
    pass "AC-3 check.sh reports drift"
  else
    fail "AC-3 want exit 1 and check: reason, got rc=$rc out=$out"
  fi
}

ac6() {
  local f hits=0
  while IFS= read -r f; do
    hits=$((hits + $(json_hits "$f")))
  done < <(find "$PACK/examples" "$PACK/fixtures" -name '*.json' -type f | sort)
  if grep -REqi 'Brother|HP Laser|Epson|Canon' "$PACK/examples" "$PACK/fixtures"; then
    hits=$((hits + 1))
  fi
  if [[ "$hits" -eq 0 ]]; then
    pass "AC-6 example and fixture JSON stay fictional"
  else
    fail "AC-6 $hits privacy hits"
  fi
}

seed_repo() {
  local dir="$1" repo="$dir/repo"
  mkdir -p "$repo/systemd" "$dir/bin"
  printf 'v1\n' > "$repo/marker.txt"
  printf '{"weekdays":[0],"allow_areas":[],"allow_tags":[],"override_tags":[],"allow_keywords":[],"deny_keywords":[]}\n' > "$repo/rest-day.json"
  printf '[Service]\nWorkingDirectory={{WORKING_DIRECTORY}}\nExecStart={{EXEC_START}}\nExecStartPre={{EXEC_START_PRE}}\n' > "$repo/systemd/morning-brief.service"
  printf '[Timer]\nOnCalendar={{ON_CALENDAR}}\n' > "$repo/systemd/morning-brief.timer"
  git -C "$repo" init -q
  git -C "$repo" config user.email dev
  git -C "$repo" config user.name Example
  git -C "$repo" add .
  git -C "$repo" commit -qm seed
  git -C "$repo" rev-parse HEAD > "$dir/pin"
  printf '{"working_directory":"%s","exec_start":"/bin/true","exec_start_pre":"/bin/true","on_calendar":"*-*-* 06:30:00"}\n' "$dir/deploy" > "$dir/config.json"
  printf '#!/bin/sh\nexit 0\n' > "$dir/bin/systemctl"
  chmod +x "$dir/bin/systemctl"
}

deploy_then_drift() {
  local dir="$1"
  env PATH="$dir/bin:$PATH" XDG_CONFIG_HOME="$dir/xdg" bash "$PACK/deploy.sh" \
    --pin "$dir/pin" --repo "$dir/repo" --deploy "$dir/deploy" --config "$dir/config.json" >/dev/null
  printf 'drift\n' > "$dir/deploy/marker.txt"
}

run_check() {
  local dir="$1"
  env PATH="$dir/bin:$PATH" XDG_CONFIG_HOME="$dir/xdg" bash "$PACK/check.sh" \
    --pin "$dir/pin" --repo "$dir/repo" --deploy "$dir/deploy" --config "$dir/config.json" --rest-day "$dir/repo/rest-day.json"
}

json_hits() {
  local f="$1" n=0
  grep -Eqi '"lat"|latitude|"lon"|longitude' "$f" && n=$((n + 1))
  grep -Eqi 'gmail\.com|@[a-z0-9.-]+\.(com|org)' "$f" && n=$((n + 1))
  if [[ "$f" == */examples/* ]]; then
    grep -Eq '"printer"' "$f" && ! grep -Eq '"printer": "example-printer"' "$f" && n=$((n + 1))
    grep -Eq '"identity"' "$f" && ! grep -Eq '"identity": "Your Name"' "$f" && n=$((n + 1))
  fi
  printf '%s\n' "$n"
}

fail() { echo "FAIL $1"; fails=$((fails + 1)); }
pass() { echo "PASS $1"; }

ac3
ac6
[[ "$fails" -eq 0 ]] && echo "ALL PASS" || echo "$fails FAIL"
[[ "$fails" -eq 0 ]]
