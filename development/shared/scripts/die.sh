die() {
  printf '%s\n' "$2" >&2
  exit "$1"
}
