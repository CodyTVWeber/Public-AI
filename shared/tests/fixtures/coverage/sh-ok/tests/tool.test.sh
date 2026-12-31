#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$("$root/tool.sh" hi)"
[ "$out" = "ok:hi" ]
