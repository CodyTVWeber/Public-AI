## What changed

Adds two numbers in a client module. Task linked in the description.

## Where

- [`src/math.js`](https://example.test/forge/blob/main/src/math.js) — client math, no screen

## Diagram

```mermaid
flowchart LR
  Caller --> add
```

## Proof

| Claim | Kind | Checked | Result |
| --- | --- | --- | --- |
| add(2, 3) returns 5 | build | `npm run verify` | pass |

```
# tests 1
ok 1 - add returns the sum of two numbers
tests 1
pass 1
```

## Try it

1. Paste into a terminal: it clones the branch and runs the declared gate. Expect the add test to pass.

```sh
d=$(mktemp -d) && git clone -q --branch feat/math https://example.test/forge/app "$d" \
  && (cd "$d" && npm run verify)
```

## Risk

`low`: client math. Merge policy: `balanced` (docs/rules/risk-tiers.md).

## Review guide

- **Size:** small client module
- **Start here:** src/math.js
- **Look hard:** src/math.js add
- **Skim:** test file
- **Not in this change:** UI
- **Stack:** stands alone
- **Decisions to check:** none

## Build

- Command: `npm run verify`
- CI: https://example.test/ci/1
- Result: 1 passed
