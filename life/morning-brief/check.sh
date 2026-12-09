#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'USAGE'
Usage: check.sh --pin FILE --repo DIR --deploy DIR --config FILE --rest-day FILE
Compare the deploy dir and installed units to the pin SHA tree. Fetch is allowed.
Fail: "check: <reason>" on stderr, exit 1. Pass: OK.
USAGE
}

pin=""
repo=""
deploy=""
config=""
rest=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --pin) pin="${2:-}"; shift 2 ;;
    --repo) repo="${2:-}"; shift 2 ;;
    --deploy) deploy="${2:-}"; shift 2 ;;
    --config) config="${2:-}"; shift 2 ;;
    --rest-day) rest="${2:-}"; shift 2 ;;
    *) usage; exit 2 ;;
  esac
done
[[ -n "$pin" && -n "$repo" && -n "$deploy" && -n "$config" && -n "$rest" ]] || { usage; exit 2; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FILL="$HERE/scripts/morning-brief_fill-unit.mjs"

fail() {
  local r="${1:-}"
  [[ -n "${r// }" ]] || r="unknown"
  echo "check: $r" >&2
  exit 1
}

[[ -f "$pin" ]] || fail "pin file missing"
[[ -f "$rest" ]] || fail "rest-day JSON missing"
[[ -d "$deploy" ]] || fail "deploy dir missing"
[[ -f "$config" ]] || fail "config missing"

read_sha() {
  local raw sha
  raw="$(tr -d '[:space:]' < "$1")"
  if [[ "$raw" == \{* ]]; then
    sha="$(jq -r '.sha // empty' "$1" 2>/dev/null)" || fail "pin JSON is invalid"
    printf '%s\n' "$sha"
  else
    printf '%s\n' "$raw"
  fi
}

sha="$(read_sha "$pin")"
[[ -n "$sha" ]] || fail "pin has no SHA"

git -C "$repo" fetch --quiet >/dev/null 2>&1 || true

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git -C "$repo" archive "$sha" | tar -x -C "$work" || fail "cannot read pin SHA tree"

if ! diff -rq --exclude local_rules.json --exclude caches --exclude logs --exclude venv --exclude node_modules --exclude engine --exclude calendar.json --exclude '*.pdf' "$work" "$deploy" >/dev/null; then
  fail "deploy dir differs from pin tree"
fi

sysdir=""
if [[ -d "$work/life/morning-brief/systemd" ]]; then
  sysdir="$work/life/morning-brief/systemd"
elif [[ -d "$work/systemd" ]]; then
  sysdir="$work/systemd"
fi

xdg="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
if [[ -n "$sysdir" ]]; then
  shopt -s nullglob
  for src in "$sysdir"/*.service "$sysdir"/*.timer; do
    filled="$(mktemp)"
    fill_err="$(mktemp)"
    if ! node "$FILL" "$src" "$filled" "$config" >"$fill_err" 2>&1; then
      rm -f "$filled" "$fill_err"
      fail "cannot fill unit $(basename "$src")"
    fi
    rm -f "$fill_err"
    dest="$xdg/$(basename "$src")"
    [[ -f "$dest" ]] || { rm -f "$filled"; fail "installed unit missing: $(basename "$src")"; }
    cmp -s "$filled" "$dest" || { rm -f "$filled"; fail "installed unit differs: $(basename "$src")"; }
    rm -f "$filled"
  done
  shopt -u nullglob
fi

echo OK
