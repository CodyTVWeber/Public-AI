#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF2'
Usage: shot.sh [-o DIR] [-s WxH] DECK.html [SLIDE...]
Screenshots slides (default: all) to DIR/<n>.png with animation off; prints DIR.
  -o DIR   output dir (env SHOT_DIR; default: new temp dir)
  -s WxH   window size (env SHOT_SIZE; default 1600x900)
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

out="${SHOT_DIR:-}"
size="${SHOT_SIZE:-1600x900}"
while getopts ":o:s:h" opt; do
  case "$opt" in
    o) out="$OPTARG" ;;
    s) size="$OPTARG" ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done
shift $((OPTIND - 1))
[ $# -ge 1 ] && [ -f "$1" ] || { usage >&2; exit 2; }
case "$size" in
  [0-9]*x[0-9]*) ;;
  *) usage >&2; exit 2 ;;
esac

deck="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
shift

browser="$(find_browser)" || { echo "shot: no Chrome, Chromium, Edge, or Brave found; set CHROME=/path/to/browser" >&2; exit 1; }
[ -x "$browser" ] || { echo "shot: CHROME is not executable: $browser" >&2; exit 1; }

[ -n "$out" ] || out="$(mktemp -d)"
mkdir -p "$out"

slides=("$@")
if [ ${#slides[@]} -eq 0 ]; then
  total="$(grep -c '<section class="slide' "$deck" || true)"
  [ "$total" -gt 0 ] || { echo "shot: no slides in $deck" >&2; exit 1; }
  slides=($(seq 1 "$total"))
fi

flags=(--headless=new --disable-gpu --hide-scrollbars --window-size="${size/x/,}")
[ "$(id -u)" -ne 0 ] || flags+=(--no-sandbox)

for n in "${slides[@]}"; do
  "$browser" "${flags[@]}" --screenshot="$out/$n.png" "file://${deck// /%20}?still#$n" >/dev/null 2>&1 \
    || { echo "shot: capture failed for slide $n" >&2; exit 1; }
done
echo "$out"
