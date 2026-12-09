#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ui_capture="$here/../../../shared/ui/scripts/ui-capture.mjs"
evidence_check="$here/../../implement/scripts/evidence-check.sh"

usage() {
  cat <<'EOT'
Usage: verify-change_capture-before-after.sh --topic T --build CMD --start CMD --base-ref REF [--path URLPATH] [--out DIR]
       verify-change_capture-before-after.sh --topic T --build CMD --start CMD --copy-only [--grep TEXT] [--path URLPATH] [--out DIR]
Captures the before/after screenshot pair for a UI change: build, serve, capture, check. One call, no serial retries.
Run it from the feature checkout (the project that resolves Playwright). Nothing app-specific is built in.
  --topic T          name for the default out dir
  --base-ref REF     ref of the "before" tree; a fresh local clone is checked out at it, never the feature branch
  --build CMD        build command; runs in the after tree and, in parallel, in the fresh base clone (it must install deps itself)
  --start CMD        start command; must contain {port}; runs in each built tree on its own free port
  --path URLPATH     screen to capture (default /)
  --out DIR          evidence dir (default /tmp/pir-<topic>/evidence); writes before/before.png and after/after.png
  --copy-only        no base build: build after, grep the bundle, capture one after shot, check it alone
  --grep TEXT        with --copy-only: fixed text to find in the built bundle dir
  --bundle-dir DIR   built bundle dir, relative to the after tree (default: first of dist, build, out, .next)
  --timeout S        seconds per build and per server start (default 900)
  --port-start N     first port to try (default 4100); the next free port is used, a holder is never touched
  --capture-cmd CMD  replaces ui-capture.mjs; {url} and {out} are replaced, CMD must write the PNG to {out}
Reuse: when OUT/before/before.json exists and before-fresh.sh exits 0 for --base-ref, the base build and capture are skipped.
Stops only the servers it started and removes its clone. Uploading to the forge stays a separate step (implement/scripts/upload-evidence.mjs).
stdout JSON: {before, after, check, ports} ; --copy-only: {after, check, ports, bundle_match: {text, present, dir}}
Exit: 0 ok, 1 capture failed, 2 usage, 3 precondition (missing tool, not a git repo, bad ref, no free port)
EOT
}

topic=""; base_ref=""; build=""; start=""; urlpath="/"; out=""; copy_only=0; grep_text=""; bundle_dir=""
timeout=900; port_start=4100; capture_cmd=""
work=""; pgids=(); ports_used=(); reused=0

die() { echo "verify-change_capture-before-after: $1" >&2; exit "${2:-2}"; }
need() { [ $# -ge 2 ] || die "$1 needs a value"; }

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --copy-only) copy_only=1; shift; continue ;;
    esac
    need "$@"
    case "$1" in
      --topic) topic="$2" ;;
      --base-ref) base_ref="$2" ;;
      --build) build="$2" ;;
      --start) start="$2" ;;
      --path) urlpath="$2" ;;
      --out) out="$2" ;;
      --grep) grep_text="$2" ;;
      --bundle-dir) bundle_dir="$2" ;;
      --timeout) timeout="$2" ;;
      --port-start) port_start="$2" ;;
      --capture-cmd) capture_cmd="$2" ;;
      *) die "unknown argument: $1" ;;
    esac
    shift 2
  done
}

validate_args() {
  [ -n "$topic" ] || die "--topic is required"
  [ -n "$build" ] || die "--build is required"
  [ -n "$start" ] || die "--start is required"
  case "$start" in *"{port}"*) ;; *) die "--start must contain {port}" ;; esac
  [ "$copy_only" -eq 1 ] || [ -n "$base_ref" ] || die "--base-ref is required without --copy-only"
  [ -z "$grep_text" ] || [ "$copy_only" -eq 1 ] || die "--grep needs --copy-only"
  case "$timeout" in ''|*[!0-9]*) die "--timeout must be an integer" ;; esac
  case "$port_start" in ''|*[!0-9]*) die "--port-start must be an integer" ;; esac
  [ -n "$out" ] || out="/tmp/pir-$topic/evidence"
}

check_tools() {
  local t
  for t in node git nc jq; do command -v "$t" >/dev/null 2>&1 || die "$t not found" 3; done
  top="$(git rev-parse --show-toplevel 2>/dev/null)" || die "not inside a git repository" 3
  [ -n "$capture_cmd" ] && return 0
  node -e 'const r=require("node:module").createRequire(process.cwd()+"/package.json");try{r.resolve("playwright")}catch{r.resolve("@playwright/test")}' >/dev/null 2>&1 \
    || die "playwright not found from the project; npm install --save-dev playwright" 3
}

cleanup() {
  local g
  for g in ${pgids[@]+"${pgids[@]}"}; do kill -- "-$g" 2>/dev/null; wait "$g" 2>/dev/null; done
  [ -z "$work" ] || rm -rf "$work"
}

next_free_port() {
  local p="$1"
  while nc -z localhost "$p" >/dev/null 2>&1; do p=$((p + 1)); [ "$p" -le 65000 ] || die "no free port" 3; done
  echo "$p"
}

run_bg() {
  local dir="$1" cmd="$2" log="$3" exitfile="${4:-}"
  set -m
  if [ -n "$exitfile" ]; then
    ( cd "$dir" && bash -c "$cmd" >"$log" 2>&1; echo $? >"$exitfile.tmp"; mv "$exitfile.tmp" "$exitfile" ) &
  else
    ( cd "$dir" && exec bash -c "$cmd" >"$log" 2>&1 ) &
  fi
  last_pgid=$!
  set +m
}

build_tree() {
  local dir="$1" name="$2"
  run_bg "$dir" "$build" "$work/$name-build.log" "$work/$name-build.exit"
  pgids+=("$last_pgid")
}

await_build() {
  local name="$1"
  "$here/wait-until.sh" --exit-file "$work/$name-build.exit" --timeout "$timeout" >"$work/wait.log" 2>&1 && return 0
  echo "verify-change_capture-before-after: $name build failed; tail of $work/$name-build.log:" >&2
  tail -n 15 "$work/$name-build.log" >&2
  return 1
}

start_server() {
  local dir="$1" name="$2" port="$3"
  run_bg "$dir" "${start//\{port\}/$port}" "$work/$name-start.log"
  pgids+=("$last_pgid")
  "$here/wait-until.sh" --port "$port" --timeout "$timeout" >"$work/wait.log" 2>&1 && return 0
  echo "verify-change_capture-before-after: $name server not ready on $port; tail of $work/$name-start.log:" >&2
  tail -n 15 "$work/$name-start.log" >&2
  return 1
}

shoot() {
  local url="$1" dest="$2" cmd shots
  mkdir -p "$(dirname "$dest")"
  if [ -n "$capture_cmd" ]; then
    cmd="${capture_cmd//\{url\}/$url}"
    bash -c "${cmd//\{out\}/$dest}" >"$work/capture.log" 2>&1 && [ -f "$dest" ] && return 0
    tail -n 15 "$work/capture.log" >&2
    return 1
  fi
  shots="$work/shots-$(basename "$dest" .png)"
  node "$ui_capture" "$url" --out "$shots" --viewport desktop --scheme light >"$work/capture.log" 2>&1 || { tail -n 15 "$work/capture.log" >&2; return 1; }
  cp "$(find "$shots" -name '*.png' | sort | head -n 1)" "$dest"
}

prepare_base() {
  local sha
  sha="$(git -C "$top" rev-parse --verify --quiet "$base_ref^{commit}")" || die "base ref not found: $base_ref" 3
  git clone -q --local "$top" "$work/base" || die "clone failed" 3
  git -C "$work/base" checkout -q --detach "$sha" || die "checkout of $base_ref failed" 3
}

try_reuse_before() {
  local json="$out/before/before.json" first
  [ -f "$json" ] || return 1
  "$here/before-fresh.sh" "$json" "$base_ref" --repo "$top" >/dev/null 2>&1 || return 1
  first="$(jq -r '.files[0] // empty' "$json")"
  [ -n "$first" ] && [ -f "$out/before/$first" ] || return 1
  before_png="$out/before/$first"
  reused=1
}

find_bundle() {
  local d
  if [ -n "$bundle_dir" ]; then echo "$top/$bundle_dir"; return; fi
  for d in dist build out .next; do [ -d "$top/$d" ] && { echo "$top/$d"; return; }; done
  echo "$top/dist"
}

bundle_match_json() {
  local dir present=false
  dir="$(find_bundle)"
  [ -d "$dir" ] || { echo "verify-change_capture-before-after: bundle dir not found: $dir" >&2; return 1; }
  grep -rqF -- "$grep_text" "$dir" 2>/dev/null && present=true
  jq -nc --arg t "$grep_text" --arg d "$dir" --argjson p "$present" '{text:$t,present:$p,dir:$d}'
}

ports_json() { jq -nc --arg b "${before_port:-}" --arg a "$after_port" '{before:(if $b=="" then null else ($b|tonumber) end),after:($a|tonumber)}'; }

run_pair() {
  local url_b url_a
  before_png="$out/before/before.png"; after_png="$out/after/after.png"
  mkdir -p "$out"
  try_reuse_before || { prepare_base; build_tree "$work/base" base; }
  build_tree "$top" after
  [ "$reused" -eq 1 ] || await_build base || return 1
  await_build after || return 1
  after_port="$(next_free_port "$port_start")"
  if [ "$reused" -eq 0 ]; then
    before_port="$(next_free_port "$port_start")"
    [ "$before_port" -ne "$after_port" ] || after_port="$(next_free_port $((before_port + 1)))"
  fi
  [ "$reused" -eq 1 ] || start_server "$work/base" base "$before_port" || return 1
  start_server "$top" after "$after_port" || return 1
  [ "$reused" -eq 1 ] || shoot "http://localhost:$before_port$urlpath" "$before_png" || return 1
  shoot "http://localhost:$after_port$urlpath" "$after_png" || return 1
  check_json="$("$evidence_check" --before "$before_png" --after "$after_png")"; check_rc=$?
  jq -nc --arg b "$before_png" --arg a "$after_png" --argjson c "$(jq -c . <<<"$check_json" 2>/dev/null || echo null)" --argjson p "$(ports_json)" \
    '{before:$b,after:$a,check:$c,ports:$p}'
  return "$check_rc"
}

run_copy_only() {
  local match="null"
  after_png="$out/after/after.png"
  mkdir -p "$out"
  build_tree "$top" after
  await_build after || return 1
  [ -z "$grep_text" ] || match="$(bundle_match_json)" || return 1
  after_port="$(next_free_port "$port_start")"
  start_server "$top" after "$after_port" || return 1
  shoot "http://localhost:$after_port$urlpath" "$after_png" || return 1
  check_json="$("$evidence_check" "$after_png")"; check_rc=$?
  jq -nc --arg a "$after_png" --argjson c "$(jq -c . <<<"$check_json" 2>/dev/null || echo null)" --argjson p "$(ports_json)" --argjson m "$match" \
    '{after:$a,check:$c,ports:$p,bundle_match:$m}'
  return "$check_rc"
}

main() {
  parse_args "$@"
  validate_args
  check_tools
  work="$(mktemp -d)"
  trap cleanup EXIT
  if [ "$copy_only" -eq 1 ]; then run_copy_only; else run_pair; fi
  [ $? -eq 0 ] || exit 1
}

main "$@"
