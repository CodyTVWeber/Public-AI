#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF2'
Usage: shot.sh [-o DIR] [-s WxH] AGENDA.html
Full-page screenshots DIR/light.png and DIR/dark.png; prints DIR.
  -o DIR   output dir (env SHOT_DIR; default: new temp dir)
  -s WxH   window size; height must cover the page (env SHOT_SIZE; default 1280x3200)
Dark is rendered from a temp copy with the dark media query forced on.
Browser: env CHROME, else Chrome, Chromium, Edge, Brave on macOS or PATH.
Exit: 0 ok, 1 no browser or capture failed, 2 usage
EOF2
}

find_browser() {
  [ -z "${CHROME:-}" ] || { printf '%s\n' "$CHROME"; return 0; }
  local app candidate
  for app in "Google Chrome" "Chromium" "Microsoft Edge" "Brave Browser"; do
    candidate="/Applications/$app.app/Contents/MacOS/$app"
    [ -x "$candidate" ] && { printf '%s\n' "$candidate"; return 0; }
  done
  for candidate in google-chrome google-chrome-stable chromium chromium-browser chrome microsoft-edge brave-browser; do
    command -v "$candidate" && return 0
  done
  return 1
}

capture() {
  local page="$1" png="$2"
  "$browser" "${flags[@]}" --screenshot="$png" "file://${page// /%20}" >/dev/null 2>&1 \
    || { echo "shot: capture failed for $page" >&2; exit 1; }
}

out="${SHOT_DIR:-}"
size="${SHOT_SIZE:-1280x3200}"
while getopts ":o:s:h" opt; do
  case "$opt" in
    o) out="$OPTARG" ;;
    s) size="$OPTARG" ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done
shift $((OPTIND - 1))
[ $# -eq 1 ] && [ -f "$1" ] || { usage >&2; exit 2; }
case "$size" in
  [0-9]*x[0-9]*) ;;
  *) usage >&2; exit 2 ;;
esac

page="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
browser="$(find_browser)" || { echo "shot: no Chrome, Chromium, Edge, or Brave found; set CHROME=/path/to/browser" >&2; exit 1; }
[ -x "$browser" ] || { echo "shot: CHROME is not executable: $browser" >&2; exit 1; }

[ -n "$out" ] || out="$(mktemp -d)"
mkdir -p "$out"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

flags=(--headless=new --disable-gpu --hide-scrollbars --window-size="${size/x/,}")
[ "$(id -u)" -ne 0 ] || flags+=(--no-sandbox)

capture "$page" "$out/light.png"
sed 's/(prefers-color-scheme: *dark)/all/' "$page" > "$work/dark.html"
capture "$work/dark.html" "$out/dark.png"
echo "$out"
