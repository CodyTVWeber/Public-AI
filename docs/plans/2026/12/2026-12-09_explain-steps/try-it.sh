#!/usr/bin/env bash
set -uo pipefail

REF="cursor/explain-steps-d875"
KEEP=0
DIR=""

usage() {
  printf 'Usage: try-it.sh [--ref BRANCH|SHA] [--keep] [--dir DIR] [--help]\n  Builds a synthetic explainer PDF. TRY_IT_URL set: git clone that url first.\n'
}

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --ref) REF="$2"; shift 2 ;;
    --keep) KEEP=1; shift ;;
    --dir) DIR="$2"; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

OWN=0
[ -n "$DIR" ] || { DIR="$(mktemp -d)"; OWN=1; }
cleanup() {
  if [ "$KEEP" -eq 1 ]; then echo "kept: dir=$DIR"; return; fi
  [ "$OWN" -eq 0 ] || rm -rf "$DIR"
}
trap cleanup EXIT

command -v git >/dev/null || { echo "missing prerequisite: git"; exit 2; }
command -v python3 >/dev/null || { echo "missing prerequisite: python3"; exit 2; }

if [ -n "${TRY_IT_URL:-}" ]; then
  git clone -q --branch "$REF" "$TRY_IT_URL" "$DIR/src" || { echo "FAIL clone $REF"; exit 1; }
  SRC="$DIR/src"
else
  SRC="$(cd "$(dirname "$0")/../../../../.." && pwd)"
fi

wait_ready() {
  local i=0
  until [ -f "$SRC/understand/explain-steps/scripts/explain-steps_build.sh" ]; do
    i=$((i + 1))
    [ "$i" -lt 5 ] || { echo "FAIL not ready"; exit 1; }
  done
}
wait_ready

setup_py() {
  python3 -m venv "$DIR/py" || { echo "FAIL venv"; exit 1; }
  "$DIR/py/bin/pip" -q install Pillow reportlab || { echo "FAIL pip Pillow reportlab"; exit 1; }
  export PYTHON="$DIR/py/bin/python"
}

write_fixture() {
  "$PYTHON" - "$DIR/phone.png" <<'PY'
from PIL import Image
import sys
im = Image.new("RGB", (120, 80), (40, 80, 120))
im.putpixel((8, 8), (1, 2, 3))
im.save(sys.argv[1])
PY
  cat > "$DIR/spec.json" <<EOF
{
  "title": "How to tap Next",
  "out": "$DIR/guide.pdf",
  "sources": [{"vendor": "Example Vendor", "url": "https://example.test/help", "note": "sample help screens"}],
  "steps": [
    {"n": 1, "text": "On your phone, open the app.",
     "images": [{"src": "$DIR/phone.png", "out": "$DIR/s1.png", "role": "phone", "pad": [24, 24, 24, 24],
       "marks": [{"shape": "rect", "kind": "go", "box": [70, 30, 110, 55], "width": 4, "radius": 8,
         "badge": {"n": 1, "x": 8, "y": 40, "rad": 10}}]}]},
    {"n": 2, "text": "On your computer, click Next.",
     "images": [
       {"src": "$DIR/phone.png", "out": "$DIR/s2p.png", "role": "phone", "pad": [24, 24, 24, 24]},
       {"src": "$DIR/phone.png", "out": "$DIR/s2c.png", "role": "computer", "pad": [20, 20, 20, 20],
         "attribution": "Example screens from Example Vendor's help page",
         "marks": [{"shape": "circle", "kind": "warn", "cx": 90, "cy": 40, "rx": 12, "ry": 10, "width": 3,
           "badge": {"n": 1, "x": 4, "y": 20, "rad": 8}}]}
     ]}
  ]
}
EOF
}

setup_py
write_fixture
echo "> bash explain-steps_build.sh spec.json --out guide.pdf"
out="$(bash "$SRC/understand/explain-steps/scripts/explain-steps_build.sh" "$DIR/spec.json" --out "$DIR/guide.pdf" --pages "$DIR/pages")"
echo "< $out"
[ -f "$DIR/guide.pdf" ] || { echo "FAIL wrote pdf"; exit 1; }
echo "PASS wrote pdf"
echo "> explain-steps_check.sh guide.pdf --pages 2"
chk="$("$SRC/understand/explain-steps/scripts/explain-steps_check.sh" "$DIR/guide.pdf" --pages 2)"
echo "< $chk"
printf '%s' "$chk" | grep -q '"ok":true' || { echo "FAIL letter pages"; exit 1; }
echo "PASS letter landscape two pages"
[ -f "$DIR/SOURCES" ] || { echo "FAIL SOURCES"; exit 1; }
grep -q "Example Vendor" "$DIR/SOURCES" || { echo "FAIL SOURCES vendor"; exit 1; }
echo "PASS SOURCES"
echo "ALL PASS"
