# Spec: intake phase 1

## Goal

Deterministic intake pack pieces so consumer automations can stop detecting with AI.

## Scope

1. vuln + perf parse rules and thin CLIs; document deps + clean-code sources
2. Pull adapters: advisory feed, outdated packages, logs window (generic JSON contracts)
3. HTTP webhook front for `intake-push`
4. Config-driven runner: pull → signals.jsonl
5. Bridge: ai-health failing checks append to signals.jsonl

## Non-goals

JoJo wiring, vendor adapters, Cursor Automation prompt edits, unparsed AI drain job.

## Acceptance

- AC-1: vuln row with id+package admits; missing fields → unparsed
- AC-2: perf row with metric past line admits; under line → skip
- AC-3: advisory/outdated detectors emit tier pull signals from fixture JSONL
- AC-4: webhook accepts HMAC POST and spools; bad sig → 401
- AC-5: runner runs configured sources via intake-pull and appends queue
- AC-6: ai-health sweep appends failingSignals to the queue
- AC-7: `repo/check-vendor-specificity.sh --all` exits 0

## Verification

system: node --test on new and touched intake/ai-health tests; vendor check --all; gate `repo/run-all.sh --changed origin/main`

## Constraints

ban-comments; file ≤ ~200 lines; function ≤ ~40 (profile b); no vendor product names outside allowlist.
