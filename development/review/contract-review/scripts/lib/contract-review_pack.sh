pack_rel_docs() {
  local d="$1"
  find "$d" -type f \( -name '*.md' -o -name '*.txt' \) ! -name 'set.json' | sed "s|^$d/||" | sort
}

pack_abs() {
  printf '%s/%s\n' "$1" "$2"
}

require_dir() {
  [ -d "$1" ] || die_missing "$2" "no such directory: $1"
}

require_file() {
  [ -f "$1" ] || die_missing "$2" "no such file: $1"
}

grep_hit_sum() {
  local pattern="$1" dir="$2"
  { grep -RciE --include='*.md' --include='*.txt' -e "$pattern" "$dir" || true; } \
    | awk -F: '{ s += $2 } END { print s + 0 }'
}

grep_file_count() {
  local pattern="$1" dir="$2"
  { grep -RliE --include='*.md' --include='*.txt' -e "$pattern" "$dir" || true; } \
    | awk 'NF { n++ } END { print n + 0 }'
}

die_missing() {
  printf '%s: %s\n' "$1" "$2" >&2
  exit 3
}
