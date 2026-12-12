#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../post-description.sh"
template="$here/../../assets/pr-body.md"
export GIT_AUTHOR_NAME=tester GIT_AUTHOR_EMAIL=tester GIT_COMMITTER_NAME=tester GIT_COMMITTER_EMAIL=tester
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
unset PIR_FORGE

mkdir -p "$TMPROOT/bin"
for cli in glab gh; do
  printf '#!/usr/bin/env bash\nprintf "%%s\\n" "$*" >>"$STUBS/calls.log"\n' >"$TMPROOT/bin/$cli"
  chmod +x "$TMPROOT/bin/$cli"
done
export PATH="$TMPROOT/bin:$PATH"
export STUBS="$TMPROOT"

make_repo() {
  git init -q -b main "$TMPROOT/$1"
  git -C "$TMPROOT/$1" remote add origin "$2"
}

body="$TMPROOT/ok.md"
cat > "$body" <<'EOF'
## What changed

Adds a retry so a transient failure no longer drops the export. Task linked in the description.

## Where

- [`src/export.ts:30`](https://example.test/forge/blob/main/src/export.ts#L30) — local dev at `http://localhost:3000/export`

## Diagram

```mermaid
flowchart LR
  Client --> Export
```

## Proof

| Claim | Kind | Checked | Result |
| --- | --- | --- | --- |
| retries then succeeds | log | `npm run export` | pass |

```
attempt 2 ok
```

## Try it

1. Paste into a terminal: it clones the branch, builds, starts the app, checks, and stops it. Expect `PASS retry` and no `FAIL`

```sh
d=$(mktemp -d) && git clone -q --branch feat/retry https://example.test/forge/app "$d" \
  && bash "$d/docs/plans/2026/12/2026-12-03_retry/try-it.sh"
```

## Risk

`medium`: changes how failures are reported. Merge policy: `conservative` (docs/rules/ai-merge-policy.md); one approval.

## Review guide

- **Size:** 40 changed lines in 3 files, 2 commits
- **Start here:** src/export.ts
- **Look hard:** src/export.ts:30 retry bound
- **Skim:** snapshots
- **Not in this change:** backoff tuning
- **Stack:** stands alone
- **Decisions to check:** is three retries enough?

## Build

- Command: `npm test`
- CI: https://example.test/ci/1
- Result: 120 passed
EOF
printf '%s\n' '{"kinds":["log"]}' > "$TMPROOT/scope-ok.json"
printf '%s\n' '{"kinds":["image"]}' > "$TMPROOT/scope-image.json"

calls() { cat "$TMPROOT/calls.log" 2>/dev/null || true; }
reset_calls() { rm -f "$TMPROOT/calls.log"; }

make_repo gl https://gitlab.example.test/grp/proj
make_repo gh https://github.example.test/grp/proj

cd "$TMPROOT/gl" || exit 2
reset_calls
out="$("$tool" "$body" "$TMPROOT/scope-ok.json" 5 2>/dev/null)"; rc=$?
assert_rc "gitlab post rc" 0 $rc
assert_eq "gitlab posted" true "$(jq -r .posted <<<"$out")"
assert_contains "glab update call" "$(calls)" "mr update 5 --description"
assert_contains "glab body sent" "$(calls)" "Adds a retry"

reset_calls
out="$("$tool" "$body" "$TMPROOT/scope-image.json" 5 2>/dev/null)"; rc=$?
assert_rc "failing proof gate rc" 1 $rc
assert_eq "failing proof gate not posted" false "$(jq -r .posted <<<"$out")"
assert_eq "failing proof gate named" false "$(jq -r '.gates[] | select(.name == "proof-check") | .ok' <<<"$out")"
assert_eq "no forge call after failing proof gate" "" "$(calls)"

reset_calls
out="$("$tool" "$template" "$TMPROOT/scope-ok.json" 5 2>/dev/null)"; rc=$?
assert_rc "failing body gate rc" 1 $rc
assert_eq "failing body gate named" false "$(jq -r '.gates[] | select(.name == "check-pr-body") | .ok' <<<"$out")"
assert_eq "no forge call after failing body gate" "" "$(calls)"

reset_calls
mkdir -p "$TMPROOT/ev"
out="$("$tool" "$body" "$TMPROOT/scope-ok.json" 5 --evidence-dir "$TMPROOT/ev" 2>/dev/null)"; rc=$?
assert_rc "failing evidence gate rc" 1 $rc
assert_eq "no forge call after failing evidence gate" "" "$(calls)"

reset_calls
out="$("$tool" "$body" "$TMPROOT/scope-ok.json" 5 --dry-run 2>/dev/null)"; rc=$?
assert_rc "dry-run rc" 0 $rc
assert_eq "dry-run not posted" false "$(jq -r .posted <<<"$out")"
assert_eq "dry-run no forge call" "" "$(calls)"

cd "$TMPROOT/gh" || exit 2
reset_calls
out="$("$tool" "$body" "$TMPROOT/scope-ok.json" 9 2>/dev/null)"; rc=$?
assert_rc "github post rc" 0 $rc
assert_contains "gh edit call" "$(calls)" "pr edit 9 --body-file"

printf '#!/usr/bin/env bash\nexit 1\n' >"$TMPROOT/bin/gh"
chmod +x "$TMPROOT/bin/gh"
reset_calls
out="$("$tool" "$body" "$TMPROOT/scope-ok.json" 9 --fallback-file "$TMPROOT/apply.md" 2>"$TMPROOT/err")"; rc=$?
assert_rc "forge write fallback rc" 4 $rc
assert_eq "fallback not posted" false "$(jq -r .posted <<<"$out")"
assert_eq "fallback path" "$TMPROOT/apply.md" "$(jq -r .fallback.path <<<"$out")"
assert_contains "fallback instruction" "$(jq -r .fallback.instruction <<<"$out")" "Apply it with the host PR tool"
assert_contains "fallback stderr" "$(cat "$TMPROOT/err")" "Forge write failed"
[ -f "$TMPROOT/apply.md" ]
assert_rc "fallback file written" 0 $?
assert_contains "fallback body" "$(cat "$TMPROOT/apply.md")" "Adds a retry"

"$tool" >/dev/null 2>&1
assert_rc "no args" 2 $?
"$tool" "$body" "$TMPROOT/scope-ok.json" x >/dev/null 2>&1
assert_rc "non-numeric number" 2 $?
"$tool" "$TMPROOT/missing.md" "$TMPROOT/scope-ok.json" 5 >/dev/null 2>&1
assert_rc "missing body file" 2 $?

finish
