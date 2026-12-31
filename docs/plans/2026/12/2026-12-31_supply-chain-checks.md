# Plan: supply-chain checks

## Context
Kickoff adds two generic npm supply-chain checks under `shared/`, shipped through `public-ai-sync`. Align: `docs/align/supply-chain-checks/` (scratch).

## Goal
Release-age and npm-audit gates consumers can run after sync, with offline behavior, tests, optional release-pipeline hooks, and docs.

## Slices
1. Shared helpers + both checks + shell wrappers
2. Tests under `shared/tests/`
3. Sync tools, release-pipeline optional commands, CI snippet, docs

## Acceptance criteria
- AC-1…AC-6 from align `spec.md`

## Verification
Kickoff gate script list; `node --test` on both test files (22 cases).

## Risks
- Pack has no lockfiles → document skip, no self CI enforce
- Template YAML cannot hold `#` comments → snippet file beside host templates
