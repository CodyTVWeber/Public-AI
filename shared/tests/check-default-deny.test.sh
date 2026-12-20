#!/usr/bin/env bash
set -euo pipefail
ids=(
  "AC-8"
)
: "${ids[@]}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node --test "$here/check-default-deny.test.mjs"
