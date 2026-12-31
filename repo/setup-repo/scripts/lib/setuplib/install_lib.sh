files_json="[]"

SCRIPT_COPIES=(
  "scripts|scripts/clean-code|sh"
  "scripts/cleancode|scripts/clean-code/cleancode|mjs"
  "scripts/cleancode/adapters/claude|scripts/clean-code/cleancode/adapters/claude|mjs"
  "scripts/gitscan|scripts/clean-code/gitscan|mjs"
  "scripts/adapters/claude|scripts/clean-code/adapters/claude|sh"
)

LINTER_HINTS=(
  "package.json|JS/TS -> assets/lint/eslint.clean-code.js"
  "build.gradle.kts build.gradle pom.xml|Kotlin/Java -> assets/lint/detekt-clean-code.yml"
  "pyproject.toml requirements.txt|Python -> assets/lint/ruff-clean-code.toml"
)

LEGACY_FILES=(scripts/clean-code/claude-pre-tool-guard.sh .claude/ai-guardrails.json)

install_copies() {
  local i
  for ((i = 0; i < ${#copies[@]}; i += 2)); do copy_file "${copies[i]}" "$target/${copies[i + 1]}"; done
}

install_files() {
  local row from to ext
  [ "$rules" -ne 1 ] || install_rules
  for row in "${SCRIPT_COPIES[@]}"; do
    IFS='|' read -r from to ext <<<"$row"
    copy_dir "$ASSETS/$from" "$target/$to" "*.$ext"
  done
  [ "$dry" -eq 1 ] || chmod +x "$target/scripts/clean-code/"*.sh "$target/scripts/clean-code/adapters/claude/"*.sh 2>/dev/null || true
  return 0
}

install_rules() {
  local f guard="$PACK_DIR/repo/guard/research-latest-main.md"
  [ -d "$RULES_SOURCE" ] || die 2 "no rules source: run from a full pack checkout (shared/ or rules/)"
  for f in "$RULES_SOURCE/"*.md; do
    [ "$(basename "$f")" = README.md ] || copy_file "$f" "$target/.ai/rules/$(basename "$f")"
  done
  copy_dir "$RULES_SOURCE/conversation" "$target/.ai/rules/conversation" "*.md"
  [ ! -f "$guard" ] || copy_file "$guard" "$target/.ai/rules/research-latest-main.md"
}

copy_dir() {
  local src_dir="$1" dest_dir="$2" pattern="$3" f
  for f in "$src_dir"/$pattern; do [ -f "$f" ] && copy_file "$f" "$dest_dir/$(basename "$f")"; done
  return 0
}

copy_file() {
  local src="$1" dest="$2" rel status
  rel="${dest#"$target"/}"
  status="$(copy_status "$src" "$dest" "$rel")"
  record "$rel" "$status" "$src"
  case "$status" in create|overwrite) ;; *) return 0 ;; esac
  [ "$dry" -eq 1 ] && return 0
  mkdir -p "$(dirname "$dest")"
  cp "$src" "$dest"
  [ ! -x "$src" ] || chmod +x "$dest"
}

copy_status() {
  local src="$1" dest="$2" rel="$3"
  if [ ! -e "$dest" ]; then echo create
  elif cmp -s "$src" "$dest"; then echo same
  elif [ "$force" -eq 1 ] || wants_overwrite "$rel"; then echo overwrite
  else echo differs
  fi
}

wants_overwrite() {
  local item
  for item in "${overwrites[@]+"${overwrites[@]}"}"; do [ "$item" = "$1" ] && return 0; done
  return 1
}

record() {
  files_json="$(jq -c --arg p "$1" --arg s "$2" --arg src "$3" '. + [{path:$p,status:$s,src:$src}]' <<<"$files_json")"
}
