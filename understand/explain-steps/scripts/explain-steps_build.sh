#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
py="${PYTHON:-python3}"

usage() {
  cat <<'EOF'
Usage: explain-steps_build.sh SPEC.json|SPEC.yaml [--out FILE.pdf] [--pages DIR]
Annotate images, write the PDF, write SOURCES next to it, render pages with pdftoppm when present.
Exit: 0 ok, 1 build failed, 2 usage.
EOF
}

spec=""
out=""
pages=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --out) [ $# -ge 2 ] || { usage >&2; exit 2; }; out="$2"; shift 2 ;;
    --pages) [ $# -ge 2 ] || { usage >&2; exit 2; }; pages="$2"; shift 2 ;;
    -*) echo "unknown flag: $1" >&2; usage >&2; exit 2 ;;
    *) [ -z "$spec" ] || { usage >&2; exit 2; }; spec="$1"; shift ;;
  esac
done
[ -n "$spec" ] && [ -f "$spec" ] || { usage >&2; exit 2; }

"$py" "$here/explain-steps_annotate.py" "$spec"
if [ -n "$out" ]; then
  "$py" "$here/explain-steps_pdf.py" "$spec" --out "$out"
else
  out="$("$py" "$here/explain-steps_pdf.py" "$spec" | tail -n 1)"
fi

src_out="$(dirname "$out")/SOURCES"
"$py" "$here/explain-steps_lib.py" sources "$spec" "$src_out"

if command -v pdftoppm >/dev/null 2>&1; then
  [ -n "$pages" ] || pages="${out%.pdf}-pages"
  mkdir -p "$pages"
  pdftoppm -png "$out" "$pages/page"
  echo "$pages"
fi
echo "$out"
