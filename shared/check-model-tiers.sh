#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-model-tiers.sh [--root DIR]
Reads the tiers from shared/pick-model.md (backticked rows of its "## Tiers" table) and the
rows "| Provider | `tier` | ... | Verified |" of shared/model-ids.md.
Fails when a provider lacks a row for a tier, a row names an unknown tier, or a Verified cell
is neither YYYY-MM-DD nor "Not verified: <reason>".
Stderr: one line per problem   Exit: 0 ok, 1 problem, 2 usage
EOF2
}

root=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --root) root="${2:-}"; [ -n "$root" ] || { usage >&2; exit 2; }; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done
[ -n "$root" ] || root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

tree="$root/shared/pick-model.md"
ids="$root/shared/model-ids.md"
for f in "$tree" "$ids"; do
  [ -f "$f" ] || { echo "check-model-tiers: missing $f" >&2; exit 2; }
done

tiers="$(awk '/^## /{on=($0=="## Tiers")} on && /^\| `[a-z-]+` \|/{split($0,c,"`"); printf "%s ", c[2]}' "$tree")"
[ -n "$tiers" ] || { echo "check-model-tiers: no tiers in $tree" >&2; exit 1; }

awk -F'|' -v tiers="$tiers" '
  function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
  BEGIN { n = split(tiers, t, " "); for (i = 1; i <= n; i++) known[t[i]] = 1 }
  /^## /{ stop = 1 }
  stop || $0 !~ /^\| / { next }
  {
    provider = trim($2); tier = trim($3); verified = trim($(NF - 1))
    if (tier !~ /^`[a-z-]+`$/) next
    gsub(/`/, "", tier)
    if (!(provider in providers)) count++
    providers[provider] = 1
    have[provider SUBSEP tier] = 1
    if (!(tier in known)) { printf "check-model-tiers: %s row names unknown tier %s\n", provider, tier; bad = 1 }
    if (verified !~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/ && verified !~ /^Not verified: ./) {
      printf "check-model-tiers: %s %s Verified cell is neither a date nor Not verified: %s\n", provider, tier, verified; bad = 1
    }
  }
  END {
    if (!count) { print "check-model-tiers: no provider rows"; bad = 1 }
    for (p in providers) for (i = 1; i <= n; i++) if (!((p SUBSEP t[i]) in have)) {
      printf "check-model-tiers: %s has no row for tier %s\n", p, t[i]; bad = 1
    }
    exit bad
  }
' "$ids" >&2
