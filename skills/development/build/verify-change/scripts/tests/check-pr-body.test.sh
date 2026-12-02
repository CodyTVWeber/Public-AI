#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"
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

1. Run `npm run export` — you should see `attempt 2 ok`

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
sed -i 's/| log |/| script |/' "$TMPROOT/noscriptfence.md"
out="$("$tool" "$TMPROOT/noscriptfence.md")"; rc=$?
assert_rc "script kind no fence fails" 1 $rc
assert_contains "stdout fence" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "stdout fence"

awk '/^## Try it$/{print "```mermaid"; print "A --> B"; print "```"; print ""} 1' \
  "$TMPROOT/noscriptfence.md" > "$TMPROOT/mermonly.md"
out="$("$tool" "$TMPROOT/mermonly.md")"; rc=$?
assert_rc "mermaid fence is not stdout" 1 $rc
assert_contains "mermaid is not stdout" "$(printf '%s' "$out" | jq -r '.missing | join(" ")')" "stdout fence"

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