#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'USAGE'
Usage: deploy.sh --pin FILE --repo DIR --deploy DIR --config FILE
Copy the pin SHA tree into the deploy dir and install differing systemd --user units.
Runs systemctl --user daemon-reload when a unit is copied. Never start, enable, or restart.
Exit: 0 ok, 2 usage.
USAGE
}

pin=""
repo=""
deploy=""
config=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --pin) pin="${2:-}"; shift 2 ;;
    --repo) repo="${2:-}"; shift 2 ;;
    --deploy) deploy="${2:-}"; shift 2 ;;
    --config) config="${2:-}"; shift 2 ;;
    *) usage; exit 2 ;;
  esac
done
[[ -n "$pin" && -n "$repo" && -n "$deploy" && -n "$config" ]] || { usage; exit 2; }
[[ -f "$pin" && -d "$repo" && -f "$config" ]] || { echo "deploy: pin, repo, and config must exist" >&2; exit 2; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FILL="$HERE/scripts/morning-brief_fill-unit.mjs"
EXCLUDES=(--exclude local_rules.json --exclude caches --exclude logs --exclude venv --exclude node_modules --exclude engine)

read_sha() {
  local raw
  raw="$(tr -d '[:space:]' < "$1")"
  if [[ "$raw" == \{* ]]; then
    jq -r '.sha // empty' "$1"
  else
    printf '%s\n' "$raw"
  fi
}

sync_tree() {
  local src="$1" dest="$2"
  mkdir -p "$dest"
  if command -v rsync >/dev/null 2>&1; then
    rsync -a --delete "${EXCLUDES[@]}" "$src/" "$dest/"
  else
    tar -C "$src" --exclude=local_rules.json --exclude=caches --exclude=logs --exclude=venv --exclude=node_modules --exclude=engine -cf - . | tar -C "$dest" -xf -
  fi
}

sha="$(read_sha "$pin")"
[[ -n "$sha" ]] || { echo "deploy: pin has no SHA" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git -C "$repo" archive "$sha" | tar -x -C "$work"
sync_tree "$work" "$deploy"

sysdir=""
if [[ -d "$work/life/morning-brief/systemd" ]]; then
  sysdir="$work/life/morning-brief/systemd"
elif [[ -d "$work/systemd" ]]; then
  sysdir="$work/systemd"
fi

xdg="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$xdg"
copied=0
if [[ -n "$sysdir" ]]; then
  shopt -s nullglob
  for src in "$sysdir"/*.service "$sysdir"/*.timer; do
    filled="$(mktemp)"
    node "$FILL" "$src" "$filled" "$config"
    dest="$xdg/$(basename "$src")"
    if [[ -f "$dest" ]] && cmp -s "$filled" "$dest"; then
      rm -f "$filled"
      continue
    fi
    [[ -f "$dest" ]] && cp "$dest" "$dest.bak"
    cp "$filled" "$dest"
    rm -f "$filled"
    copied=1
  done
  shopt -u nullglob
fi

if [[ "$copied" -eq 1 ]]; then
  systemctl --user daemon-reload
fi
