#!/usr/bin/env bash
set -euo pipefail

main() {
  {
    printf '| Registry | Result |\n'
    printf '| --- | --- |\n'
    row pypi "${ROW_PYPI:-}"
    row npm "${ROW_NPM:-}"
    row crates-io "${ROW_CRATES_IO:-}"
    row rubygems "${ROW_RUBYGEMS:-}"
    row nuget "${ROW_NUGET:-}"
    row maven-central "${ROW_MAVEN_CENTRAL:-}"
  } | tee -a "${GITHUB_STEP_SUMMARY:-/dev/stdout}"
}

row() {
  local name="$1" spec="$2" status out
  status="${spec%%,*}"
  out="${spec#*,}"
  printf '| %s | %s |\n' "$name" "$(cell "$status" "$out")"
}

cell() {
  local status="$1" out="$2"
  case "$status" in
    failure|cancelled) printf 'failed\n' ;;
    skipped) printf 'skipped\n' ;;
    *) printf '%s\n' "${out:-unknown}" ;;
  esac
}

main
