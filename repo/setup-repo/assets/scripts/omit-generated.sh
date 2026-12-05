#!/usr/bin/env bash

omitted() {
  local path base
  path="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  base="${path##*/}"
  case "$base" in
    package-lock.json|npm-shrinkwrap.json|yarn.lock|pnpm-lock.yaml|bun.lock|bun.lockb|go.sum) return 0 ;;
    composer.lock|gemfile.lock|cargo.lock|poetry.lock|pipfile.lock|flake.lock) return 0 ;;
    *.lock|*lock.json|*lock.yaml|*.snap|*.min.js|*.min.css|*.generated.*) return 0 ;;
  esac
  case "/$path/" in
    */generated/*|*/__generated__/*) return 0 ;;
  esac
  return 1
}
