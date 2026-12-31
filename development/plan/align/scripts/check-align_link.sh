ADR_HEADINGS=("Context" "Decision" "Alternatives" "Consequences")
ADR_NAME_RE='^[0-9]{4}-[0-9]{2}-[0-9]{2}-.+\.md$'
ADR_STATUS='^(proposed|accepted|superseded)$'

link_targets() {
  soft md_prose "$1" | soft grep -noE '\]\([^)]+\)' | soft sed -E 's/^([0-9]+):\]\((.*)\)$/\1\t\2/'
}

check_placeholders() {
  local file="$1" n
  soft grep -n '{{' "$file" | while IFS=: read -r n _; do v placeholder "${file#"$DIR"/}" "$n" "fill-in left"; done
}

check_links() {
  local file="$1" n target path
  while IFS=$'\t' read -r n target; do
    path="${target%%#*}"
    case "$path" in ""|http://*|https://*|mailto:*|*"{{"*) continue ;; esac
    [[ -e "$(dirname "$file")/$path" ]] || v broken-link "${file#"$DIR"/}" "$n" "$target"
  done < <(link_targets "$file")
}

linked_adrs() {
  local f target
  for f in spec.md alignment.md; do
    [[ -f "$DIR/$f" ]] || continue
    link_targets "$DIR/$f" | cut -f2 | sed 's/#.*//' | while IFS= read -r target; do
      [[ "$(basename "$target")" =~ $ADR_NAME_RE && -f "$DIR/$target" ]] && echo "$DIR/$target"
    done
  done
}

adr_files() {
  { soft find "$DIR/adr" -maxdepth 1 -name '*.md'; linked_adrs; } | sort -u
}

adr_header() { soft head -n 10 "$1" | soft grep -m1 "^$2:" | soft sed "s/^$2: *//"; }

check_supersedes() {
  local file="$1" value="$2" path
  [[ -n "$value" && "$value" != none ]] || return 0
  path="$(sed -E 's/^\[[^]]*\]\(([^)]*)\)$/\1/' <<<"$value")"
  [[ -e "$(dirname "$file")/$path" ]] || v adr-field "${file#"$DIR"/}" 0 "Supersedes target '$path' not found"
}

check_adr_fields() {
  local file="$1" rel base date status supersedes
  rel="${file#"$DIR"/}"
  base="$(basename "$file")"
  [[ "$base" =~ $ADR_NAME_RE ]] || { v adr-name "$rel" 0 "expected YYYY-MM-DD-<slug>.md"; return 0; }
  date="$(adr_header "$file" Date)"
  status="$(adr_header "$file" Status)"
  supersedes="$(adr_header "$file" Supersedes)"
  [[ "$date" == "${base:0:10}" ]] || v adr-field "$rel" 0 "Date '$date' differs from the file name date"
  [[ "$status" =~ $ADR_STATUS ]] || v adr-field "$rel" 0 "Status '$status' is not proposed, accepted or superseded"
  [[ -n "$supersedes" ]] || v adr-field "$rel" 0 "Supersedes line missing (use none)"
  check_supersedes "$file" "$supersedes"
  check_headings "$rel" "${ADR_HEADINGS[@]}"
}

scan_markdown() {
  local f
  while IFS= read -r f; do check_adr_fields "$f"; done < <(adr_files)
  while IFS= read -r f; do check_placeholders "$f"; check_links "$f"; done < <(find "$DIR" -name '*.md' | sort)
}
