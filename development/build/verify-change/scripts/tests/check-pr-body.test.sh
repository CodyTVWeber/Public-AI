#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../check-pr-body.sh"
template="$here/../../assets/pr-body.md"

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
d=$(mktemp -d) && git clone -q --branch feat/retry https://example.test/forge/app.git "$d" \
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

out="$("$tool" "$body")"; rc=$?
assert_rc "valid body passes" 0 $rc
assert_eq "tier parsed" medium "$(printf '%s' "$out" | jq -r .tier)"
assert_eq "ok true" true "$(printf '%s' "$out" | jq -r .ok)"

cat > "$TMPROOT/three.md" <<'EOF'
## What changed

Small fix.

## Where

- [`src/a.ts:1`](https://example.test/a) — local

## Diagram

```mermaid
flowchart LR
  A --> B
```

## Proof

| Claim | Kind | Checked | Result |
| --- | --- | --- | --- |
| works | log | `make test` | pass |

```
ok
```

## Try it

1. Step one — see one
2. Step two — see two
3. Step three — see three

```sh
echo "PASS one"; echo "FAIL none"
```

## Risk

`low`: tiny. Merge policy: balanced.

## Review guide

- **Size:** 1 line
- **Start here:** a.ts
- **Look hard:** a.ts:1
- **Skim:** none
- **Not in this change:** none
- **Stack:** alone
- **Decisions to check:** none

## Build

- Command: `make`
- CI: https://example.test/1
- Result: green
EOF
out="$("$tool" "$TMPROOT/three.md")"; rc=$?
assert_rc "three Try it steps pass" 0 $rc

{
  sed 's/^3\. .*/3. s\n4. s\n5. s\n6. s\n7. s\n8. s\n9. too/' "$TMPROOT/three.md"
} > "$TMPROOT/nine.md"
out="$("$tool" "$TMPROOT/nine.md")"; rc=$?
assert_rc "nine Try it steps fail" 1 $rc
assert_contains "caps at 8" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "at most 8 steps"

sed '/^## Diagram/,/^```$/d' "$body" > "$TMPROOT/nodiagram.md"
out="$("$tool" "$TMPROOT/nodiagram.md")"; rc=$?
assert_rc "runtime without Diagram fails" 1 $rc
assert_contains "needs Diagram" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "Diagram"

cat > "$TMPROOT/nobehave.md" <<'EOF'
## What changed

Doc wording only. No behavior change.

## Where

- [`docs/a.md:1`](https://example.test/docs/a) — n/a

## Proof

| Claim | Kind | Checked | Result |
| --- | --- | --- | --- |
| docs only | — | n/a | no behavior change |

## Try it

1. Read the page — wording matches

## Risk

`low`: docs. Merge policy: balanced.

## Review guide

- **Size:** 1 line
- **Start here:** docs/a.md
- **Look hard:** wording
- **Skim:** none
- **Not in this change:** runtime
- **Stack:** alone
- **Decisions to check:** none

## Build

- Command: `make lint`
- CI: https://example.test/1
- Result: green
EOF
out="$("$tool" "$TMPROOT/nobehave.md")"; rc=$?
assert_rc "no-behavior without Diagram passes" 0 $rc

sed 's/| pass: .*$/| pass/' "$body" | sed '/^```/d' > "$TMPROOT/noscriptfence.md"
sed 's/| log |/| script |/' "$TMPROOT/noscriptfence.md" > "$TMPROOT/nsf.md" && mv "$TMPROOT/nsf.md" "$TMPROOT/noscriptfence.md"
out="$("$tool" "$TMPROOT/noscriptfence.md")"; rc=$?
assert_rc "script kind no fence fails" 1 $rc
assert_contains "stdout fence" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "stdout fence"

awk '/^## Try it$/{print "```mermaid"; print "A --> B"; print "```"; print ""} 1' \
  "$TMPROOT/noscriptfence.md" > "$TMPROOT/mermonly.md"
out="$("$tool" "$TMPROOT/mermonly.md")"; rc=$?
assert_rc "mermaid fence is not stdout" 1 $rc
assert_contains "mermaid is not stdout" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "stdout fence"

awk '/^## Proof/{p=1} /^## Try it/{p=0} p && /^```/ && !d {print; print "FAIL: 1 check"; print "1 FAIL"; d=1; next} 1' "$body" > "$TMPROOT/failproof.md"
out="$("$tool" "$TMPROOT/failproof.md")"; rc=$?
assert_rc "Proof output with FAIL fails" 1 $rc
assert_contains "failing proof message" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "failing run"

try_body() {
  REPL="$1" awk '/^## Try it$/{print; print ""; print ENVIRON["REPL"]; print ""; skip=1; next} /^## /{skip=0} !skip' "$body" > "$TMPROOT/try.md"
  "$tool" "$TMPROOT/try.md"
}
tmiss() { printf '%s' "$1" | jq -r '.missing | join(" | ")'; }
fence_of() { printf '1. Paste it, expect PASS\n\n```sh\n%s\n```\n' "$1"; }
boot='d=$(mktemp -d) && git clone -q --branch feat/x https://example.test/forge/app.git "$d" && bash "$d/docs/plans/2026/12/2026-12-03_x/try-it.sh"'

out="$(try_body "$(fence_of "$boot")")"; rc=$?
assert_rc "plan-folder script: clone + try-it.sh passes" 0 $rc

out="$(try_body "$(fence_of 'd=$(mktemp -d) && git clone -q --branch feat/math https://example.test/forge/app "$d" && (cd "$d" && npm run verify)')")"; rc=$?
assert_rc "declared gate: clone + npm run verify passes" 0 $rc

out="$(try_body "$(fence_of 'd=$(mktemp -d) && git clone -q --branch feat/math https://example.test/forge/app "$d" && (cd "$d" && npx vitest run)')")"; rc=$?
assert_rc "declared gate: clone + npx vitest passes" 0 $rc

out="$(try_body "$(fence_of '(cd app && npm run verify)')")"; rc=$?
assert_rc "declared gate: test command without clone fails" 1 $rc
assert_contains "declared gate: names clone" "$(tmiss "$out")" "git clone"

gate_repo="$TMPROOT/gate-repo"
mkdir -p "$gate_repo/.ai"
printf '%s\n' '{"gate":"scripts/run-verify.sh"}' > "$gate_repo/.ai/verify.json"
REPL="$(fence_of 'd=$(mktemp -d) && git clone -q --branch feat/x https://example.test/a.git "$d" && bash "$d/scripts/run-verify.sh"')" \
  awk '/^## Try it$/{print; print ""; print ENVIRON["REPL"]; print ""; skip=1; next} /^## /{skip=0} !skip' "$body" > "$TMPROOT/try-gate.md"
out="$("$tool" --repo "$gate_repo" "$TMPROOT/try-gate.md")"; rc=$?
assert_rc "declared gate: clone + verify.json gate passes" 0 $rc

out="$(try_body "$(fence_of 'bash docs/plans/2026/12/2026-12-03_x/try-it.sh')")"; rc=$?
assert_rc "plan-folder script: run without clone fails" 1 $rc
assert_contains "plan-folder script: names clone" "$(tmiss "$out")" "git clone"

out="$(try_body "$(fence_of 'git clone -q --branch x https://example.test/a.git d && bash d/scripts/try-it.sh')")"; rc=$?
assert_rc "plan-folder script: outside a plan folder fails" 1 $rc

out="$(try_body "$(fence_of 'git clone -q --branch <branch> https://example.test/a.git d && bash d/docs/plans/2026/12/2026-12-03_x/try-it.sh')")"; rc=$?
assert_rc "plan-folder script: placeholder in bootstrap fails" 1 $rc

out="$(try_body "$(fence_of 'curl -s https://test.example.test/items/demo-1 | grep -q demo && echo "PASS get" || echo "FAIL get"')")"; rc=$?
assert_rc "live URL: deployed check passes" 0 $rc

out="$(try_body "$(fence_of 'curl -s http://localhost:3000/items/demo-1 | grep -q demo && echo "PASS get" || echo "FAIL get"')")"; rc=$?
assert_rc "live URL: localhost assumes a running app" 1 $rc
assert_contains "live URL: names running app" "$(tmiss "$out")" "assumes a running app"

out="$(try_body "$(fence_of 'echo "PASS ok" || echo "FAIL ok"')")"; rc=$?
assert_rc "live URL: pass/fail block passes" 0 $rc

out="$(try_body "$(fence_of 'ID=<id>; echo "PASS $ID" || echo "FAIL $ID"')")"; rc=$?
assert_rc "live URL: <id> placeholder fails" 1 $rc
assert_contains "live URL: names placeholder" "$(tmiss "$out")" "placeholder"

long="$(for i in $(seq 1 16); do echo "echo \"PASS $i\" || echo \"FAIL $i\""; done)"
out="$(try_body "$(fence_of "$long")")"; rc=$?
assert_rc "live URL: 16 lines fails" 1 $rc
assert_contains "live URL: names cap" "$(tmiss "$out")" "cap 15"
short="$(printf '%s\n' "$long" | head -15)"
out="$(try_body "$(fence_of "$short")")"; assert_rc "live URL: 15 lines passes" 0 $?

out="$(try_body "$(fence_of 'curl -s https://test.example.test/export')")"; rc=$?
assert_rc "live URL: no pass/fail output fails" 1 $rc
assert_contains "live URL: names pass/fail" "$(tmiss "$out")" "pass and fail"

out="$(try_body '1. Run `npm run export` — you should see `attempt 2 ok`
2. Call the endpoint — you get 200')"; rc=$?
assert_rc "prose steps only fails" 1 $rc
assert_contains "prose names paste block" "$(tmiss "$out")" "paste block"

out="$(try_body '1. Open http://localhost:3000/export — you should see the export page')"; rc=$?
assert_rc "prose localhost step fails" 1 $rc

out="$(try_body "$(fence_of "$boot")
2. Re-run with --keep, open http://localhost:3000/export — you see the export page")"; rc=$?
assert_rc "B plus manual localhost step passes" 0 $rc

sed 's/| log |/| image |/' "$TMPROOT/try.md" > "$TMPROOT/screen.md"
out="$("$tool" "$TMPROOT/screen.md")"; assert_rc "screen-only proof with prose steps passes" 0 $?

out="$("$tool" "$template")"; rc=$?
assert_rc "unfilled template fails" 1 $rc
assert_eq "template missing list not empty" true "$(printf '%s' "$out" | jq '.missing | length > 0')"

{
  sed -n '1,/^## Where$/p' "$body" | sed '$d'
  for i in $(seq 1 10); do echo "extra line $i"; done
  sed -n '/^## Where/,$p' "$body"
} > "$TMPROOT/longwc.md"
out="$("$tool" "$TMPROOT/longwc.md")"; rc=$?
assert_rc "What changed over 8 lines fails" 1 $rc
assert_contains "what changed limit" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "What changed:"

variant() { sed "$1" "$body" > "$TMPROOT/v.md"; "$tool" "$TMPROOT/v.md"; }
miss() { printf '%s' "$1" | jq -r '.missing | join(" | ")'; }

out="$(variant '/^## Build/,/^- Result/d')"; rc=$?
assert_rc "missing Build fails" 1 $rc
assert_contains "names Build header" "$(miss "$out")" "## Build"

out="$(variant 's/`medium`: //')"; assert_contains "no tier" "$(miss "$out")" "risk tier"
out="$(variant 's/Merge policy: `conservative`/Merge policy: `<profile>`/')"; assert_contains "merge policy placeholder" "$(miss "$out")" "Merge policy"
out="$(variant 's/^1\. .*/Run it/')"; assert_contains "Try it needs numbered step" "$(miss "$out")" "Try it"

out="$(variant 's/`medium`:/`high`:/')"; rc=$?
cp "$TMPROOT/v.md" "$TMPROOT/high.md"
assert_rc "high without rollback fails" 1 $rc
assert_contains "rollback required" "$(miss "$out")" "Rollback"
{ cat "$TMPROOT/high.md"; printf '\n## Rollback\n\nRevert this merge.\n'; } > "$TMPROOT/v2.md"
out="$("$tool" "$TMPROOT/v2.md")"; assert_rc "high with rollback passes" 0 $?

printf '%s\n' "$(cat "$body")" | "$tool" - > /dev/null; assert_rc "stdin works" 0 $?
out="$("$tool" "$TMPROOT/none.md" 2>&1)"; assert_rc "missing file" 2 $?
out="$("$tool" 2>&1)"; assert_rc "usage" 2 $?
finish