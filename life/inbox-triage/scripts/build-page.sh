#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF2'
Usage: build-page.sh OUT_DIR [DATA_JS]
Copies assets/page into OUT_DIR. DATA_JS (default: data.example.js) becomes OUT_DIR/data.js.
Runs node --check on data.js and app.js.
Exit: 0 ok, 1 syntax error, 2 usage
EOF2
}

case "${1:-}" in -h|--help) usage; exit 0 ;; "") usage >&2; exit 2 ;; esac
out="$1"
here="$(cd "$(dirname "$0")/.." && pwd)"
src="$here/assets/page"
data="${2:-$src/data.example.js}"
[ -f "$data" ] || { echo "missing $data" >&2; exit 2; }

mkdir -p "$out"
cp "$src/index.html" "$src/style.css" "$src/app.js" "$src/model.mjs" "$src/dom.mjs" "$out/"
cp "$data" "$out/data.js"
node --check "$out/data.js"
node --check "$out/model.mjs"
node --check "$out/dom.mjs"
node --check "$out/app.js"
echo "built $out"
