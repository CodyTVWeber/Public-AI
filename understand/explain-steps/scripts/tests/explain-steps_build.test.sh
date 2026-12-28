#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/.." && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

annotate="$root/explain-steps_annotate.py"
pdf="$root/explain-steps_pdf.py"
build="$root/explain-steps_build.sh"
check="$root/explain-steps_check.sh"
lib="$root/explain-steps_lib.py"

ensure_py() {
  local cand deps="/tmp/explain-steps-pydeps"
  for cand in "${EXPLAIN_STEPS_PYTHON:-}" /tmp/explain-steps-venv/bin/python python3; do
    [ -n "$cand" ] && py_has_pdf "$cand" && { PY="$cand"; return 0; }
  done
  export PYTHONPATH="$deps${PYTHONPATH:+:$PYTHONPATH}"
  py_has_pdf python3 && { PY=python3; return 0; }
  python3 -m pip install -q --disable-pip-version-check --target "$deps" Pillow reportlab || {
    SKIP_REASON="SKIP python: pip failed"
    return 1
  }
  py_has_pdf python3 && { PY=python3; return 0; }
  SKIP_REASON="SKIP python: pip failed"
  return 1
}

py_has_pdf() {
  "$1" -c "from PIL import Image; from reportlab.pdfgen import canvas" >/dev/null 2>&1
}

if ! ensure_py; then
  report_skip
  finish
  exit 0
fi
export PYTHON="$PY"

make_src() {
  "$PY" - "$1" <<'PY'
from PIL import Image
import sys
im = Image.new("RGB", (120, 80), (40, 80, 120))
im.putpixel((8, 8), (1, 2, 3))
im.putpixel((90, 40), (9, 9, 8))
im.save(sys.argv[1])
PY
}

write_spec() {
  cat > "$1" <<EOF
{
  "title": "How to tap Next",
  "out": "$TMPROOT/guide.pdf",
  "sources": [
    {"vendor": "Example Vendor", "url": "https://example.test/help", "note": "sample help screens"}
  ],
  "steps": [
    {
      "n": 1,
      "text": "On your phone, open the app.",
      "images": [
        {
          "src": "$TMPROOT/phone.png",
          "out": "$TMPROOT/step-1-phone.png",
          "role": "phone",
          "pad": [24, 24, 24, 24],
          "marks": [
            {"shape": "rect", "box": [70, 30, 110, 55], "width": 4, "radius": 8, "badge": {"n": 1, "x": 8, "y": 40, "rad": 10}}
          ]
        }
      ]
    },
    {
      "n": 2,
      "text": "On your computer, click Next.",
      "images": [
        {
          "src": "$TMPROOT/phone.png",
          "out": "$TMPROOT/step-2-phone.png",
          "role": "phone",
          "pad": [24, 24, 24, 24]
        },
        {
          "src": "$TMPROOT/phone.png",
          "out": "$TMPROOT/step-2-computer.png",
          "role": "computer",
          "crop": [40, 10, 120, 70],
          "pad": [20, 20, 20, 20],
          "attribution": "Example screens from Example Vendor's help page",
          "marks": [
            {"shape": "circle", "kind": "warn", "cx": 90, "cy": 40, "rx": 12, "ry": 10, "width": 3, "badge": {"n": 1, "x": 44, "y": 20, "rad": 8}}
          ]
        }
      ]
    }
  ]
}
EOF
}

make_src "$TMPROOT/phone.png"
write_spec "$TMPROOT/spec.json"

out="$("$PY" "$annotate" -h)"; assert_rc "annotate help" 0 $?
assert_contains "annotate usage" "$out" "Usage:"
"$PY" "$annotate" >/dev/null 2>&1; assert_rc "annotate usage exit" 2 $?

"$PY" "$annotate" "$TMPROOT/spec.json" >/dev/null
assert_rc "annotate spec" 0 $?
[ -f "$TMPROOT/step-1-phone.png" ] && ok || bad "wrote step-1"

keep="$("$PY" - "$TMPROOT/phone.png" "$TMPROOT/step-1-phone.png" <<'PY'
from PIL import Image
import sys
src = Image.open(sys.argv[1])
out = Image.open(sys.argv[2])
print(src.getpixel((8, 8)))
print(out.getpixel((32, 32)))
print(out.size[0] > src.size[0])
PY
)"
assert_contains "content pixel kept" "$keep" "(1, 2, 3)"
assert_contains "padded wider" "$keep" "True"

colors="$("$PY" - "$lib" "$TMPROOT/step-1-phone.png" "$TMPROOT/step-2-computer.png" <<'PY'
import importlib.util, sys
from PIL import Image
spec = importlib.util.spec_from_file_location("lib", sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
print(mod.mark_rgb({}))
print(mod.mark_rgb({"kind": "warn"}))
print(mod.mark_rgb({"kind": "issue"}))
print("go_drawn=" + str(Image.open(sys.argv[2]).getpixel((24, 58)) == mod.GO_RGB))
print("warn_drawn=" + str(Image.open(sys.argv[3]).getpixel((24, 24)) == mod.WARN_RGB))
print("issue_drawn=" + str(Image.open(sys.argv[2]).getpixel((24, 58)) == mod.ISSUE_RGB))
PY
)"
assert_contains "default kind go" "$colors" "(16, 160, 80)"
assert_contains "warn rgb" "$colors" "(230, 126, 34)"
assert_contains "issue rgb" "$colors" "(200, 32, 32)"
assert_contains "go pixels drawn" "$colors" "go_drawn=True"
assert_contains "warn pixels drawn" "$colors" "warn_drawn=True"
assert_contains "no issue pixels" "$colors" "issue_drawn=False"

cat > "$TMPROOT/bad-kind.json" <<EOF
{"title": "x", "steps": [{"text": "x", "images": [{"src": "$TMPROOT/phone.png", "out": "$TMPROOT/bad.png", "marks": [{"shape": "rect", "box": [1, 1, 10, 10], "kind": "purple"}]}]}]}
EOF
"$PY" "$annotate" "$TMPROOT/bad-kind.json" >/dev/null 2>&1
assert_rc "bad kind" 1 $?

fit="$("$PY" - "$TMPROOT/step-2-computer.png" <<'PY'
from PIL import Image
import sys
im = Image.open(sys.argv[1])
w, h = im.size
xs = [x for y in range(max(0, h - 24), h) for x in range(w) if im.getpixel((x, y)) != (255, 255, 255)]
print(bool(xs) and min(xs) >= 4 and max(xs) <= w - 5)
PY
)"
assert_contains "attribution fits width" "$fit" "True"

"$PY" "$pdf" "$TMPROOT/spec.json" --out "$TMPROOT/guide.pdf" >/dev/null
assert_rc "pdf spec" 0 $?
[ -f "$TMPROOT/guide.pdf" ] && ok || bad "wrote pdf"

chk="$("$check" "$TMPROOT/guide.pdf" --pages 2)"
assert_rc "check two pages" 0 $?
assert_contains "check ok" "$chk" '"ok":true'

"$check" "$TMPROOT/guide.pdf" --pages 9 >/dev/null 2>&1
assert_rc "check wrong pages" 1 $?

text="$(pdftotext "$TMPROOT/guide.pdf" - 2>/dev/null || true)"
if [ -n "$text" ]; then
  assert_contains "step text" "$text" "open the app"
  assert_contains "phone caption" "$text" "On your phone"
  assert_contains "computer caption" "$text" "On your computer"
else
  ok
fi

"$PY" "$lib" sources "$TMPROOT/spec.json" "$TMPROOT/SOURCES" >/dev/null
assert_contains "sources vendor" "$(cat "$TMPROOT/SOURCES")" "Example Vendor"
assert_contains "sources url" "$(cat "$TMPROOT/SOURCES")" "https://example.test/help"

cat > "$TMPROOT/spec.yaml" <<'YAML'
title: How to tap Next
steps:
  - text: On your phone, open the app.
    images:
      - src: phone.png
        out: yaml-phone.png
        role: phone
YAML
out="$("$PY" "$annotate" "$TMPROOT/spec.yaml" 2>&1)"
assert_rc "yaml annotate" 0 $?
[ -f "$TMPROOT/yaml-phone.png" ] && ok || bad "yaml wrote png"

pages="$TMPROOT/pages"
rm -rf "$pages"
out="$(bash "$build" "$TMPROOT/spec.json" --out "$TMPROOT/built.pdf" --pages "$pages")"
assert_rc "build" 0 $?
[ -f "$TMPROOT/built.pdf" ] && ok || bad "build pdf"
[ -f "$TMPROOT/SOURCES" ] && ok || bad "build sources"
if command -v pdftoppm >/dev/null 2>&1; then
  ls "$pages"/page*.png >/dev/null 2>&1 && ok || bad "pdftoppm pages"
fi

"$PY" "$pdf" /no/such.json >/dev/null 2>&1
assert_rc "missing spec" 1 $?

finish
