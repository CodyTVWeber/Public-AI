PASS=0
FAIL=0

ok() { PASS=$((PASS + 1)); }
bad() { FAIL=$((FAIL + 1)); printf 'FAIL: %s\n' "$1" >&2; [ -z "${2:-}" ] || printf '      %s\n' "$2" >&2; }

assert_rc() { [ "$2" -eq "$3" ] && ok || bad "$1" "expected rc $2, got $3"; }
assert_eq() { [ "$2" = "$3" ] && ok || bad "$1" "expected '$2', got '$3'"; }
assert_contains() { case "$2" in *"$3"*) ok ;; *) bad "$1" "missing '$3' in: ${2:0:300}" ;; esac; }
assert_not_contains() { case "$2" in *"$3"*) bad "$1" "unexpected '$3' in: ${2:0:300}" ;; *) ok ;; esac; }

skip_unless_cli() {
  local eco="$1" cli="$2"
  command -v "$cli" >/dev/null 2>&1 && return 0
  SKIP_REASON="SKIP $eco: $cli not installed"
  return 1
}

skip_unless_host() {
  local eco="$1" host="$2"
  nc -z -w 3 "$host" 443 >/dev/null 2>&1 && return 0
  SKIP_REASON="SKIP $eco: network unreachable ($host)"
  return 1
}

report_skip() {
  [ -n "${SKIP_REASON:-}" ] || return 1
  printf '%s\n' "$SKIP_REASON"
  SKIP_REASON=""
}

new_tmp() {
  TMPROOT="$(mktemp -d)"
  trap 'rm -rf "$TMPROOT"' EXIT
  unset PUBLIC_AI_PRIVACY_PATTERNS
  export XDG_CONFIG_HOME="$TMPROOT/xdg-config"
}

new_repo() {
  local dir="$1" seed="${TMPROOT:-}/.seed-repo"
  if [ -z "${TMPROOT:-}" ]; then
    mkdir -p "$dir"
    git -C "$dir" init -q
    git_identity "$dir"
    return
  fi
  if [ ! -d "$seed/.git" ]; then
    mkdir -p "$seed"
    git -C "$seed" init -q
    git_identity "$seed"
  fi
  mkdir -p "$(dirname "$dir")"
  cp -a "$seed" "$dir"
}

git_identity() {
  printf '[user]\n\tname = tester\n\temail = tester.example\n[commit]\n\tgpgsign = false\n[core]\n\tfsync = none\n[gc]\n\tauto = 0\n' >> "$1/.git/config"
}

json_esc() {
  local s=$1
  s=${s//\\/\\\\}
  s=${s//\"/\\\"}
  s=${s//$'\n'/\\n}
  printf '%s' "$s"
}

finish() {
  par_wait
  printf '%s: %d passed, %d failed\n' "$(basename "$0")" "$PASS" "$FAIL"
  [ "$FAIL" -eq 0 ]
}

test_jobs() { echo "${TEST_JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}"; }

throttle() {
  local n
  n="$(test_jobs)"
  while [ "$(jobs -rp | wc -l)" -ge "$n" ]; do sleep 0.05; done
}

par() {
  mkdir -p "$TMPROOT/.par"
  throttle
  if [ "$(test_jobs)" -le 1 ]; then
    ( PASS=0; FAIL=0; "$2"; printf '%d %d\n' "$PASS" "$FAIL" > "$TMPROOT/.par/$1.count" ) 2> "$TMPROOT/.par/$1.err"
  else
    ( PASS=0; FAIL=0; "$2"; printf '%d %d\n' "$PASS" "$FAIL" > "$TMPROOT/.par/$1.count" ) 2> "$TMPROOT/.par/$1.err" &
  fi
}

par_wait() {
  local f p q
  wait
  [ -d "${TMPROOT:-/nonexistent}/.par" ] || return 0
  for f in "$TMPROOT"/.par/*.count; do
    read -r p q < "$f"
    PASS=$((PASS + p)); FAIL=$((FAIL + q))
  done
  for f in "$TMPROOT"/.par/*.err; do cat "$f" >&2; done
  rm -rf "$TMPROOT/.par"
}

bg() {
  local k="$1"; shift
  mkdir -p "$TMPROOT/bg"
  throttle
  if [ "$(test_jobs)" -le 1 ]; then
    ( "$@" > "$TMPROOT/bg/$k" 2>/dev/null; echo $? > "$TMPROOT/bg/$k.rc" )
  else
    ( "$@" > "$TMPROOT/bg/$k" 2>/dev/null; echo $? > "$TMPROOT/bg/$k.rc" ) &
  fi
}
bg_wait() { wait; }
bg_out() { cat "$TMPROOT/bg/$1"; }
bg_rc() { cat "$TMPROOT/bg/$1.rc"; }
