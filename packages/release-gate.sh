#!/usr/bin/env bash
set -euo pipefail

registry="${1:?registry}"
kind="${2:?kind}"

main() {
  if [ "${RELEASE_DRY_RUN:-false}" = true ]; then
    emit dry-run none
    return 0
  fi
  case "$kind" in
    oidc) gate_oidc ;;
    cargo) gate_cargo ;;
    maven) gate_maven ;;
    *) echo "release-gate: unknown kind $kind" >&2; exit 2 ;;
  esac
}

gate_oidc() {
  local flag
  flag="$(publish_flag "$registry")"
  if [ "${RELEASE_GATE:-}" = true ]; then
    emit publish none
    return 0
  fi
  emit skipped none
  notice "repository variable $flag is not true"
}

gate_cargo() {
  if [ -n "${CARGO_REGISTRY_TOKEN:-}" ]; then
    emit publish token
    return 0
  fi
  if [ "${RELEASE_GATE:-}" = true ]; then
    emit publish oidc
    return 0
  fi
  emit skipped none
  notice "CARGO_REGISTRY_TOKEN empty and PUBLISH_CRATES_IO is not true"
}

gate_maven() {
  MISSING=""
  append_empty MAVEN_CENTRAL_USERNAME
  append_empty MAVEN_CENTRAL_PASSWORD
  append_empty MAVEN_GPG_PRIVATE_KEY
  append_empty MAVEN_GPG_PASSPHRASE
  if [ -z "$MISSING" ]; then
    emit publish none
    return 0
  fi
  emit skipped none
  notice "empty secrets: $MISSING"
}

publish_flag() {
  case "$1" in
    pypi) printf 'PUBLISH_PYPI\n' ;;
    npm) printf 'PUBLISH_NPM\n' ;;
    crates-io) printf 'PUBLISH_CRATES_IO\n' ;;
    rubygems) printf 'PUBLISH_RUBYGEMS\n' ;;
    nuget) printf 'PUBLISH_NUGET\n' ;;
    *) printf 'PUBLISH_UNKNOWN\n' ;;
  esac
}

append_empty() {
  local name="$1" value="${!1:-}"
  if [ -n "$value" ]; then
    return 0
  fi
  if [ -n "$MISSING" ]; then
    MISSING="$MISSING $name"
  else
    MISSING="$name"
  fi
}

emit() {
  local result="$1" auth="$2"
  printf 'result=%s\n' "$result" >> "${GITHUB_OUTPUT:?}"
  printf 'auth=%s\n' "$auth" >> "${GITHUB_OUTPUT:?}"
}

notice() {
  printf '::notice title=%s::skip publish: %s\n' "$registry" "$1"
}

main
