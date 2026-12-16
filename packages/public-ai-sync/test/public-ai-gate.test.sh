#!/usr/bin/env bash
set -u
set -o pipefail
here="$(cd "$(dirname "$0")" && pwd)"
GATE="$here/../assets/public-ai-gate.mjs"
INSTALL='if [ -n "$PUBLIC_AI_STUB_FAIL" ]; then echo stub-fail >&2; exit 1; fi; mkdir -p .cursor/skills/align-to-monitor; printf m > AGENTS.md; printf m > .cursor/skills/align-to-monitor/SKILL.md'
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
unset GIT_DIR GIT_WORK_TREE
cd "$root"
git init -q
pass=0
fail=0

gate() {
  env -u CURSOR_PROJECT_DIR PUBLIC_AI_GATE_INSTALL="$INSTALL" "$@" node "$GATE"
}

reset() {
  rm -rf .public-ai .cursor/skills AGENTS.md .git/public-ai-gate .public-ai-gate-state
}

installed_state() {
  if [ -f .cursor/skills/align-to-monitor/SKILL.md ] && [ -f AGENTS.md ]; then
    echo yes
  else
    echo no
  fi
}

run() {
  label="$1"
  expect="$2"
  payload="$3"
  shift 3
  code=0
  out="$(printf '%s' "$payload" | gate "$@")" || code=$?
  got="$(printf '%s' "$out" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const reason=j.reason?" :: "+j.reason:"";console.log(j.permission+"/"+j.decision+reason)}catch(e){console.log("BADJSON "+s)}})')"
  want=0
  [ "$expect" = deny ] && want=2
  ok=0
  case "$got" in "$expect"*) ok=1 ;; esac
  [ "$code" -eq "$want" ] || ok=0
  if [ "$ok" -eq 1 ]; then
    r=PASS
    pass=$((pass + 1))
  else
    r=FAIL
    fail=$((fail + 1))
  fi
  printf '%s | %-58s | exit %s | %s\n' "$r" "$label" "$code" "$got"
}

require() {
  case "$got" in
    $2) ;;
    *) printf 'FAIL | %s | %s\n' "$1" "$got"; fail=$((fail + 1));;
  esac
}

base="\"conversation_id\":\"conv-A\",\"generation_id\":\"g1\",\"workspace_roots\":[\"$PWD\"]"

echo "== Cursor dialect (Agents Window / cloud payload shape)"
reset
run "1 AC-1 write, no install -> deny, install runs" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$PWD/hello.txt\",\"content\":\"x\"}}"
echo "   installed after step 1: $(installed_state)"
[ "$(installed_state)" = yes ] || { printf 'FAIL | AC-1 markers missing after install\n'; fail=$((fail + 1)); }
run "2 write again, installed, nothing read -> deny" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$PWD/hello.txt\"}}"
run "3 read AGENTS.md (beforeReadFile)" allow "{$base,\"hook_event_name\":\"beforeReadFile\",\"file_path\":\"$PWD/AGENTS.md\",\"content\":\"\",\"attachments\":[]}"
run "4 AC-2 StrReplace, only AGENTS.md read -> deny" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"StrReplace\",\"tool_input\":{\"file_path\":\"$PWD/hello.txt\"}}"
require "AC-2 names session and missing skill" "*conv-A*.cursor/skills/align-to-monitor/SKILL.md*"
run "5 read align-to-monitor via Read tool (preToolUse)" allow "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Read\",\"tool_input\":{\"path\":\"$PWD/.cursor/skills/align-to-monitor/SKILL.md\"}}"
run "6 AC-3 StrReplace, both read -> allow" allow "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"StrReplace\",\"tool_input\":{\"file_path\":\"$PWD/hello.txt\"}}"
run "7 shell write (sed -i), both read -> allow" allow "{$base,\"hook_event_name\":\"beforeShellExecution\",\"command\":\"sed -i s/a/b/ hello.txt\",\"cwd\":\"$PWD\"}"
run "8 shell read-only (ls) -> allow" allow "{$base,\"hook_event_name\":\"beforeShellExecution\",\"command\":\"ls -la && git status 2>/dev/null\",\"cwd\":\"$PWD\"}"
run "9 different session conv-B, both installed -> deny (per-session reads)" deny "{\"conversation_id\":\"conv-B\",\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$PWD/hello.txt\"}}"

echo "== reads before install do not count"
reset
run "10 read AGENTS.md before install" allow "{$base,\"hook_event_name\":\"beforeReadFile\",\"file_path\":\"$PWD/AGENTS.md\",\"content\":\"\"}"
run "11 write -> deny + install" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Write\",\"tool_input\":{}}"
run "12 write -> deny (early AGENTS read ignored)" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Write\",\"tool_input\":{}}"

echo "== shell writes"
reset
run "13 AC-4 shell echo >> file, no install -> deny + install" deny "{$base,\"hook_event_name\":\"beforeShellExecution\",\"command\":\"echo hi >> hello.txt\",\"cwd\":\"$PWD\"}"
echo "   installed after step 13: $(installed_state)"
[ "$(installed_state)" = yes ] || { printf 'FAIL | AC-4 markers missing after shell install\n'; fail=$((fail + 1)); }
run "14 preToolUse Shell cat > file, unread -> deny" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Shell\",\"tool_input\":{\"command\":\"cat > hello.txt <<'EOF'\nhi\nEOF\"}}"
run "15 shell cat AGENTS.md + skill (postToolUse records)" allow "{$base,\"hook_event_name\":\"postToolUse\",\"tool_name\":\"Shell\",\"tool_input\":{\"command\":\"cat AGENTS.md .cursor/skills/align-to-monitor/SKILL.md\"},\"tool_output\":\"{}\"}"
run "16 shell sed -i after shell reads -> allow" allow "{$base,\"hook_event_name\":\"beforeShellExecution\",\"command\":\"sed -i s/a/b/ hello.txt\"}"
run "17 Delete tool -> allow" allow "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Delete\",\"tool_input\":{\"path\":\"hello.txt\"}}"
run "18 Grep tool -> allow" allow "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Grep\",\"tool_input\":{\"pattern\":\"x\"}}"

echo "== install failure fails closed"
reset
run "19 install fails -> deny" deny "{$base,\"hook_event_name\":\"preToolUse\",\"tool_name\":\"Write\",\"tool_input\":{}}" PUBLIC_AI_STUB_FAIL=1
require "19 command string in the deny message" "*install failed*mkdir -p*"

echo "== Grok Build TUI dialect (camelCase keys)"
reset
gb="\"sessionId\":\"grok-1\",\"cwd\":\"$PWD\",\"workspaceRoot\":\"$PWD\",\"hookEventName\":\"pre_tool_use\",\"hook_event_name\":\"PreToolUse\""
run "20 search_replace, no install -> deny + install" deny "{$gb,\"toolName\":\"search_replace\",\"toolInput\":{\"file_path\":\"hello.txt\"}}"
echo "   installed after step 20: $(installed_state)"
run "21 write_file, unread -> deny" deny "{$gb,\"toolName\":\"write_file\",\"toolInput\":{\"file_path\":\"hello.txt\"}}"
run "22 read_file AGENTS.md (post_tool_use)" allow "{$gb,\"hookEventName\":\"post_tool_use\",\"hook_event_name\":\"PostToolUse\",\"toolName\":\"read_file\",\"toolInput\":{\"target_file\":\"$PWD/AGENTS.md\"}}"
run "23 read_file skill (pre_tool_use)" allow "{$gb,\"toolName\":\"read_file\",\"toolInput\":{\"target_file\":\"$PWD/.cursor/skills/align-to-monitor/SKILL.md\"}}"
run "24 search_replace -> allow" allow "{$gb,\"toolName\":\"search_replace\",\"toolInput\":{\"file_path\":\"hello.txt\"}}"
run "25 run_terminal_command write, other session -> deny" deny "{$gb,\"sessionId\":\"grok-2\",\"toolName\":\"run_terminal_command\",\"toolInput\":{\"command\":\"echo x > hello.txt\"}}"

echo
echo "passed=$pass failed=$fail"
[ "$fail" -eq 0 ]
