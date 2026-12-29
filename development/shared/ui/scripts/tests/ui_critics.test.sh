#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
root="$(cd "$here/../../../../.." && pwd)"
era="$root/development/shared/ui/references/ui_era-critic.md"
slop="$root/development/shared/ui/references/ui_anti-ai-slop-critic.md"
review="$root/development/review/review-ui/review-ui.md"
verify="$root/development/build/verify-ui/verify-ui.md"
issues="$root/development/build/verify-ui/references/ui-issues.md"

[ -f "$era" ] && ok || bad "era critic exists"
[ -f "$slop" ] && ok || bad "slop critic exists"
for f in "$review" "$verify" "$issues"; do
  grep -q 'ui_era-critic.md' "$f" && ok || bad "era linked from $(basename "$f")"
  grep -q 'ui_anti-ai-slop-critic.md' "$f" && ok || bad "slop linked from $(basename "$f")"
done
grep -q 'Skip any listed = bug' "$review" && ok || bad "review-ui skip is bug"
grep -q 'Skip any listed = bug' "$verify" && ok || bad "verify-ui skip is bug"
grep -q 'Skip when listed = bug' "$issues" && ok || bad "ui-issues skip is bug"
grep -q '1980s' "$era" && grep -q '1990s' "$era" && grep -q '2000s' "$era" && grep -q '2010s' "$era" && grep -q '2020s' "$era" && ok || bad "five eras"
for dim in 'Flat / material / crafted' 'Spacing' 'Type' 'Color' 'Depth' 'Motion'; do
  grep -q "$dim" "$era" && ok || bad "era dim $dim"
done
grep -q 'Visual appearance only' "$slop" && ok || bad "slop is visual only"
grep -q '## Not here' "$slop" && ok || bad "slop Not here"
grep -q 'Feel' "$slop" && ok || bad "slop excludes feel"
finish
