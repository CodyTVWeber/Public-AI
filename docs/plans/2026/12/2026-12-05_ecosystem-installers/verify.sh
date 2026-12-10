#!/usr/bin/env bash
set -euo pipefail
root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/out"
mkdir -p "$out"
log="$out/verify.txt"
: >"$log"
fail=0

run_one() {
  local name="$1"
  local outfile="$2"
  shift 2
  if "$@" >"$outfile" 2>&1; then
    echo "PASS $name" | tee -a "$log"
  else
    echo "FAIL $name" | tee -a "$log"
    fail=1
  fi
}

run_one ecosystem-install.test.sh "$out/ecosystem.txt" \
  bash "$root/packages/public-ai-sync/test/ecosystem-install.test.sh"
run_one public-ai-sync-consumer.test.sh "$out/consumer.txt" \
  bash "$root/packages/public-ai-sync/test/public-ai-sync-consumer.test.sh"

check_no_registry_publish() {
  local base="origin/main" rel path name
  local -a added=()
  while IFS= read -r rel; do added+=("$rel"); done < <(git -C "$root" diff --name-only --diff-filter=A "${base}...HEAD" -- .github/workflows 2>/dev/null || true)
  for rel in "${added[@]}"; do
    [[ -z "$rel" ]] && continue
    path="$root/$rel"
    name="${rel##*/}"
    if grep -qiE 'pypi|packagist|crates\.io|rubygems|nuget\.org|maven.*deploy|publish.*registry' "$path"; then
      echo "registry publish workflow: $name"
      return 1
    fi
    if grep -qiE 'registry\.npmjs|npm publish' "$path" && [[ "$name" != public-ai-sync-bump.yml ]]; then
      echo "registry publish workflow: $name"
      return 1
    fi
  done
  echo "no new registry publish workflows"
}

run_one no-registry-publish "$out/registry-guard.txt" check_no_registry_publish

exit "$fail"