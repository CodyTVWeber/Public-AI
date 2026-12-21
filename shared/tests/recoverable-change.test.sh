#!/usr/bin/env bash
set -euo pipefail
ids=(
  "AC-1"
  "AC-2"
  "AC-3"
  "AC-4"
  "AC-5"
  "AC-6"
  "AC-7"
  "AC-10"
  "AC-11"
)
: "${ids[@]}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node --test "$here/recoverable-change.test.mjs"
