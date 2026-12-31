#!/usr/bin/env bash
set -euo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/../../../shared/scripts/die.sh"
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/../../../shared/scripts/repo-root.sh"

fail() { die "${2:-2}" "new-doc: $1"; }

usage() {
  cat <<'USAGE'
Usage: new-doc.sh spec|adr|glossary|alignment|architecture|bug <topic> [--slug S] [--date YYYY-MM-DD] [--root DIR]
       new-doc.sh -h|--help
Scaffolds one doc from assets/templates. Never overwrites.
Exit: 0 ok, 2 usage, 3 precondition
USAGE
}

KIND="" TOPIC="" SLUG="" DATE="" ROOT="" DOCS_ROOT="" TOPIC_DIR="" ADR_DIR=""
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATES="$here/../assets/templates"
INTAKE_TEMPLATES="$here/../../../intake/assets/templates"
KINDS='spec|adr|glossary|alignment|architecture|bug'

slugify() {
  tr '[:upper:]' '[:lower:]' <<<"$1" | tr -cs '[:alnum:]' '-' | sed 's/^-*//;s/-*$//'
}

docs_root_of() {
  local row
  for row in docs doc; do
    [[ -d "$ROOT/$row" ]] && { echo "$row"; return; }
  done
  echo docs
}

adr_dir_of() {
  local row
  for row in docs/adr adr; do
    [[ -d "$ROOT/$row" ]] && { echo "$row"; return; }
  done
  echo "$TOPIC_DIR/adr"
}

convention_of() {
  local docs_note adr_note
  if [[ -d "$ROOT/$DOCS_ROOT" ]]; then docs_note="existing $DOCS_ROOT/"; else docs_note="default $DOCS_ROOT/"; fi
  case "$ADR_DIR" in
    docs/adr|adr) adr_note="shared existing $ADR_DIR/" ;;
    *) adr_note="topic adr/" ;;
  esac
  echo "$docs_note, $adr_note"
}

render() {
  local body title="$TOPIC"
  [[ "$KIND" == adr ]] && title="${SLUG//-/ }"
  body="$(cat "$(template_of)")"
  body="${body//\{\{TITLE\}\}/$title}"
  body="${body//\{\{DATE\}\}/$DATE}"
  printf '%s\n' "$body"
}

template_of() {
  if [[ "$KIND" == bug ]]; then echo "$INTAKE_TEMPLATES/bug.md"
  else echo "$TEMPLATES/$KIND.md"
  fi
}

write_new() {
  local target="$1" content="$2"
  mkdir -p "$(dirname "$target")"
  if ! (set -o noclobber; printf '%s' "$content" > "$target") 2>/dev/null; then
    fail "exists, not overwriting: $target" 3
  fi
}

free_adr_name() {
  local name n=1
  name="$DATE-$SLUG.md"
  while [[ -e "$ROOT/$ADR_DIR/$name" ]]; do
    n=$((n + 1))
    name="$DATE-$SLUG-$n.md"
  done
  echo "$name"
}

target_of() {
  if [[ "$KIND" == adr ]]; then echo "$ADR_DIR/$(free_adr_name)"
  else echo "$TOPIC_DIR/$KIND.md"
  fi
}

set_option() {
  [[ -n "${2:-}" ]] || fail "$1 needs a value"
  case "$1" in --slug) SLUG="$2" ;; --date) DATE="$2" ;; *) ROOT="$2" ;; esac
}

set_positional() {
  if [[ -z "$KIND" ]]; then KIND="$1"
  elif [[ -z "$TOPIC" ]]; then TOPIC="$1"
  else fail "extra argument: $1"
  fi
}

parse_args() {
  DATE="$(date +%F)"
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --slug|--date|--root) set_option "$1" "${2:-}"; shift 2 ;;
      -*) fail "unknown option: $1" ;;
      *) set_positional "$1"; shift ;;
    esac
  done
}

validate() {
  [[ "$KIND" =~ ^($KINDS)$ ]] || { usage >&2; exit 2; }
  [[ -n "$TOPIC" && -n "$(slugify "$TOPIC")" ]] || fail "topic needed"
  [[ "$DATE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || fail "bad --date: $DATE"
  ROOT="${ROOT:-$(repo_root)}"
  [[ -d "$ROOT" ]] || fail "not a directory: $ROOT" 3
  ROOT="$(cd "$ROOT" && pwd)"
  [[ -f "$(template_of)" ]] || fail "missing template: $KIND" 3
  SLUG="$(slugify "${SLUG:-$TOPIC}")"
}
main() {
  parse_args "$@"
  validate
  DOCS_ROOT="$(docs_root_of)"
  TOPIC_DIR="$DOCS_ROOT/align/$(slugify "$TOPIC")"
  ADR_DIR="$(adr_dir_of)"
  local convention target
  convention="$(convention_of)"
  target="$(target_of)"
  write_new "$ROOT/$target" "$(render)"$'\n'
  jq -n --arg kind "$KIND" --arg path "$target" --arg topic_dir "$TOPIC_DIR" \
    --arg adr_dir "$ADR_DIR" --arg convention "$convention" \
    '{kind:$kind, path:$path, topic_dir:$topic_dir, adr_dir:$adr_dir, convention:$convention}'
}

main "$@"
