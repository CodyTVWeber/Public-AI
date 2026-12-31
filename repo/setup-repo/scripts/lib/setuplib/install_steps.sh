install_claude_link() {
  local link="$target/.claude/rules" want="../.ai/rules"
  if [ "$rules" -ne 1 ] || [ "$claude_link" -ne 1 ]; then
    link_json skipped "no .claude/rules link requested"; return 0
  fi
  if [ -L "$link" ] && [ "$(readlink "$link")" = "$want" ]; then
    link_json same ".claude/rules links to .ai/rules"
  elif [ -e "$link" ] || [ -L "$link" ]; then
    link_json conflict ".claude/rules exists and is not a link to .ai/rules: move its files into .ai/rules, or rerun bootstrap.sh --upgrade for an old install"
  else
    [ "$dry" -eq 1 ] || { mkdir -p "$target/.claude"; ln -s "$want" "$link"; }
    link_json create "links .claude/rules to .ai/rules"
  fi
}

install_githooks() {
  local current
  if [ "$githooks" -ne 1 ]; then
    hooks_json skipped "call scripts/clean-code/check-clean-code.sh (pre-commit) and pre-push-gate.sh (pre-push) from the repo hooks"
    return 0
  fi
  copy_dir "$ASSETS/githooks" "$target/.githooks" "*"
  [ "$dry" -eq 1 ] || chmod +x "$target/.githooks/"* 2>/dev/null || true
  current="$(git -C "$target" config --local --get core.hooksPath || true)"
  if [ -n "$current" ] && [ "$current" != ".githooks" ]; then
    hooks_json foreign "core.hooksPath is already $current: call .githooks/pre-commit and pre-push from it"; return 0
  fi
  if [ "$current" = ".githooks" ]; then hooks_json active "core.hooksPath=.githooks"; return 0; fi
  [ "$dry" -eq 1 ] || git -C "$target" config --local core.hooksPath .githooks
  hooks_json set "core.hooksPath=.githooks"
}

install_settings() {
  local flags=()
  [ "$dry" -eq 1 ] && flags+=(--dry-run)
  if [ -z "$groups" ]; then settings='{"status":"skipped","missing":[]}'; return 0; fi
  settings="$(node "$SETTINGS_MERGE" "$target/.claude/settings.json" "$groups" "${flags[@]+"${flags[@]}"}")" || {
    echo "settings.json is not valid JSON: merge the hooks by hand" >&2
    settings='{"status":"invalid","missing":[]}'
  }
}

install_doc() {
  local name
  if [ "$doc" -ne 1 ]; then doc_json='{"status":"skipped","path":null}'; return 0; fi
  name="$(doc_target)"
  if [ -f "$target/$name" ] && grep -q "## Clean code and small MRs" "$target/$name"; then
    doc_json="$(jq -nc --arg p "$name" --arg s same '{status:$s,path:$p}')"; return 0
  fi
  [ "$dry" -eq 1 ] || { [ -f "$target/$name" ] && echo; cat "$ASSETS/doc-snippet.md"; } >> "$target/$name"
  doc_json="$(jq -nc --arg p "$name" --arg s create '{status:$s,path:$p}')"
}

linter_hints() {
  local row files hint f hit
  {
    for row in "${LINTER_HINTS[@]}"; do
      IFS='|' read -r files hint <<<"$row"
      hit=0
      for f in $files; do [ -f "$target/$f" ] && hit=1 && break; done
      [ "$hit" -eq 1 ] && printf '%s\n' "$hint"
    done
    true
  } | jq -Rnc '[inputs | select(length > 0)]'
}

legacy_install() {
  local f
  for f in "${LEGACY_FILES[@]}"; do [ -f "$target/$f" ] && return 0; done
  [ -d "$target/.claude/rules" ] && [ ! -L "$target/.claude/rules" ] && [ -f "$target/.claude/rules/clean-code.md" ] && return 0
  grep -qs 'claude-pre-tool-guard' "$target/.claude/settings.json" "$target/.claude/settings.local.json"
}

write_stderr_report() {
  ! legacy_install || echo "notice: setup-repo renamed hook scripts and flags and moved rules, skills and the record to .ai/ (claude-hooks is now agent-hooks, claude-pre-tool-guard.sh is now push-mr-guard.sh, .claude/rules is now .ai/rules); re-run bootstrap.sh $target --upgrade"
  echo "setup-repo install$([ "$dry" -eq 1 ] && echo ' (dry run)'): $(jq -r '[.[] | select(.status=="create" or .status=="overwrite")] | length' <<<"$files_json") files written"
  jq -r '.[] | select(.status=="differs") | "skipped (exists, differs; use --force): " + .path' <<<"$files_json"
  jq -r '.note // empty' <<<"$git_hooks"
  jq -r 'select(.status == "conflict") | "claude link: " + .note' <<<"$claude_link_json"
  jq -r '"agent hooks: " + .status' <<<"$settings"
  jq -r '"doc: " + .status + " " + (.path // "")' <<<"$doc_json"
  jq -r 'if length == 0 then "no known stack detected: pick a linter that can cap nesting, params and function length" else "linter snippets to merge by hand (SKILL.md step 7):", (.[] | "  " + .) end' <<<"$linters"
}

doc_target() {
  if [ -f "$target/AGENTS.md" ] && { [ ! -f "$target/CLAUDE.md" ] || grep -q '@AGENTS.md' "$target/CLAUDE.md"; }; then
    echo AGENTS.md
  else
    echo CLAUDE.md
  fi
}

link_json() { claude_link_json="$(jq -nc --arg s "$1" --arg note "$2" '{status:$s,note:$note}')"; }
hooks_json() { git_hooks="$(jq -nc --arg s "$1" --arg note "$2" '{status:$s,note:$note}')"; }
