#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../../.." && pwd)"
pat="$root/development/build/verify-change/references/device-emulator.md"
fac="$root/development/intake/factory/README.md"
hist="$root/docs/2026-12-31-ai-factory-hourly-runner.md"
fail=0
need() {
  local spec file rest id re
  spec="$1"
  file="${spec%%|*}"
  rest="${spec#*|}"
  id="${rest%%|*}"
  re="${rest#*|}"
  grep -Eq "$re" "$file" || { echo "$id miss: $re in $file"; fail=1; }
}
need "$pat|AC-1|verify-change"
need "$pat|AC-1|test device identity"
need "$pat|AC-2|production logs"
need "$pat|AC-2|transport/TLS"
need "$pat|AC-2|fails on the old code"
need "$pat|AC-2|Save wire payloads"
need "$fac|AC-3|synthetic"
need "$pat|AC-4|min_risk"
need "$fac|AC-4|device-integration path"
need "$pat|AC-5|gateway/bridge"
need "$pat|AC-5|Never a vendor or brand name"
need "$hist|AC-6|One-way risk ratchet"
git -C "$root" diff --quiet HEAD -- docs/2026-12-31-ai-factory-hourly-runner.md \
  || { echo "AC-6 miss: historical factory doc changed"; fail=1; }
exit "$fail"
