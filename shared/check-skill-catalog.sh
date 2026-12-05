#!/usr/bin/env bash
set -euo pipefail
usage() {
  cat <<'EOF'
Usage: check-skill-catalog.sh [--root DIR]
Fails unless the manifest classes core, support, aliases, design, experimental,
and other partition every SKILL.md name, and skills/CATALOG.md has one row
"| name | class |" for that name. Each manifest bundle must name existing skills
and rules/ files, and no bundle may share a skill's name.
Name: frontmatter name, else the skill directory basename.
Exit: 0 ok, 1 mismatch, 2 usage
EOF
}
root=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --root) root="${2:-}"; [ -n "$root" ] || { usage >&2; exit 2; }; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done
if [ -z "$root" ]; then
  root="$(git rev-parse --show-toplevel 2>/dev/null)" || { usage >&2; exit 2; }
fi
CLASSES="core support aliases design experimental other"
bad=0
skill_awk() {
  cat <<'AWK'
function base_dir(path, n, parts) {
  n = split(path, parts, "/")
  if (n < 2) return path
  return parts[n - 1]
}
function emit() {
  if (cur == "") return
  if (name == "") name = base_dir(cur)
  print name
}
FNR == 1 {
  emit()
  cur = FILENAME
  name = ""
  depth = 0
  got = 0
}
got { next }
/^---$/ { depth++; next }
depth == 1 && /^name:[[:space:]]/ {
  sub(/^name:[[:space:]]*/, "")
  gsub(/["\047 ]/, "")
  name = $0
  got = 1
}
END { emit() }
AWK
}
SKILL_AWK=$(skill_awk)
catalog_awk() {
  cat <<'AWK'
BEGIN {
  while ((getline line < skills) > 0) if (line != "") skill[line] = 1
  close(skills)
  while ((getline line < classes) > 0) {
    split(line, a, "\t")
    if (a[1] != "") class[a[1]] = a[2]
  }
  close(classes)
}
{
  if (match($0, /^\| `[a-z0-9-]+`/)) {
    name = $0
    sub(/^\| `/, "", name)
    sub(/`.*/, "", name)
    if (!(name in skill)) print "extra\t" name
  }
  for (name in class) {
    needle = "| `" name "` | " class[name] " |"
    if (index($0, needle)) hits[name]++
  }
}
END {
  for (name in skill) {
    c = (name in class) ? class[name] : ""
    h = hits[name] + 0
    if (h != 1) print "row\t" name "\t" c "\t" h
  }
}
AWK
}
CATALOG_AWK=$(catalog_awk)
resolve_manifest() {
  if [ -f "$root/repo/setup-repo/assets/skills-manifest.json" ]; then
    printf '%s\n' "$root/repo/setup-repo/assets/skills-manifest.json"
  elif [ -f "$root/repo/setup-repo/assets/skills-manifest.json" ]; then
    printf '%s\n' "$root/repo/setup-repo/assets/skills-manifest.json"
  fi
}
resolve_catalog() {
  if [ -f "$root/skills/CATALOG.md" ]; then
    printf '%s\n' "$root/skills/CATALOG.md"
  elif [ -f "$root/CATALOG.md" ]; then
    printf '%s\n' "$root/CATALOG.md"
  fi
}
require_files() {
  manifest="$(resolve_manifest)"
  catalog="$(resolve_catalog)"
  [ -n "$manifest" ] && [ -f "$manifest" ] || fail "missing skills manifest"
  [ -n "$catalog" ] && [ -f "$catalog" ] || fail "missing catalog"
  [ "$bad" -eq 0 ]
}
skill_roots() {
  [ -d "$root/skills" ] && printf '%s\n' "$root/skills"
  for domain in development repo understand writing life engineering experimental start-here; do
    [ -d "$root/$domain" ] && printf '%s\n' "$root/$domain"
  done
}
list_skills() {
  local trees=() tree files=() file
  while IFS= read -r tree; do
    [ -n "$tree" ] && trees+=("$tree")
  done < <(skill_roots)
  [ ${#trees[@]} -eq 0 ] && return 0
  while IFS= read -r -d '' file; do
    files+=("$file")
  done < <(find "${trees[@]}" \( -type f -o -type l \) -name SKILL.md -print0)
  [ ${#files[@]} -eq 0 ] && return 0
  awk "$SKILL_AWK" "${files[@]}"
}
list_manifest() {
  jq -r --arg classes "$CLASSES" '
    ($classes | split(" ")) as $names
    | . as $m
    | $names[] as $class
    | ($m[$class] // [])[]
    | select(type == "string" and . != "")
    | "\($class)\t\(.)"
  ' "$manifest"
}
report_dups() {
  local label="$1" file="$2" name
  while IFS= read -r name; do
    [ -n "$name" ] && fail "duplicate $label: $name"
  done < <(sort "$file" | uniq -d)
}
report_only() {
  local label="$1" left="$2" right="$3" name
  while IFS= read -r name; do
    [ -n "$name" ] && fail "$label: $name"
  done < <(comm -23 "$left" "$right")
}
check_catalog() {
  local kind name class hits
  while IFS=$'\t' read -r kind name class hits; do
    [ -n "$kind" ] || continue
    case "$kind" in
      row) fail "catalog row for $name ($class): found $hits" ;;
      extra) fail "catalog names an unknown skill: $name" ;;
    esac
  done < <(awk -v skills="$work/skills" -v classes="$work/classes" "$CATALOG_AWK" "$catalog")
}
rule_missing() {
  [ -f "$root/shared/$1" ] || [ -f "$root/repo/setup-repo/assets/rules/$1" ]
}
check_bundles() {
  local kind bundle name
  while IFS=$'\t' read -r kind bundle name; do
    [ -n "$kind" ] || continue
    case "$kind" in
      name) grep -qxF "$bundle" "$work/skills" && fail "bundle shares a skill name: $bundle" ;;
      skill) grep -qxF "$name" "$work/skills" || fail "bundle $bundle names an unknown skill: $name" ;;
      rule) rule_missing "$name" || fail "bundle $bundle names a missing rule: $name" ;;
    esac
  done < <(jq -r '
    .bundles // {} | to_entries[] | .key as $b
    | "name\t\($b)",
      ((.value.skills // [])[] | "skill\t\($b)\t\(.)"),
      ((.value.rules // [])[] | "rule\t\($b)\t\(.)")
  ' "$manifest")
}
fail() { printf 'check-skill-catalog: %s\n' "$1" >&2; bad=1; }
main() {
  require_files || exit 1
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  list_skills | sort > "$work/skills"
  list_manifest | sort > "$work/manifest"
  cut -f2 "$work/manifest" | sort > "$work/manifest-names"
  sort -t $'\t' -k2,2 -k1,1 "$work/manifest" | awk -F'\t' 'NF >= 2 && !seen[$2]++ { print $2 "\t" $1 }' > "$work/classes"
  report_dups skill "$work/skills"
  report_dups manifest "$work/manifest-names"
  report_only "skill missing from manifest" "$work/skills" "$work/manifest-names"
  report_only "manifest name has no SKILL.md" "$work/manifest-names" "$work/skills"
  check_catalog
  check_bundles
  [ "$bad" -eq 0 ]
}
main
