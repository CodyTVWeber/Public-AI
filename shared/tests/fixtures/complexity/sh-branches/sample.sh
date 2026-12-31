#!/usr/bin/env bash
ignored='if elif && ||'
sample() {
  local flag="$1"
  if [ "$flag" = a ] && [ -n "$2" ]; then
    echo a
  elif [ "$flag" = b ] || [ "$flag" = c ]; then
    echo b
  fi
  case "$flag" in
    x)
      echo x
      ;;
    y|z)
      echo y
      ;;
  esac
  for item in "$@"; do
    while [ -n "$item" ]; do
      item=""
    done
  done
}
