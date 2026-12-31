# Alignment: multi-root intake feeds

## Work

Extend the Public-AI intake-feeds pack so nested and Composer manifests are first-class: multi-root detection, composer audit/outdated exporters, optional `roots` workflow input, root stamped on feed rows. Public-AI only; no consumer caller PRs.

## Agreed

- Find manifests anywhere (node lock+package.json, uv/pyproject, requirements*, composer), skip `node_modules` / `vendor` / `.venv` / `dist`
- Optional `roots` input limits or overrides discovery
- Composer exporters are package-manager format (same lane as npm/pip)
- Tests cover nested npm, composer, and mixed fixtures
- Vendor check stays clean

## Assumptions

- Kickoff names complete Step A2 scope; Confirmed by kickoff author
- Root path on each feed row is relative to the repo checkout

## Open questions

None blocking.

## Outcome

none

## Aligned

Aligned: yes

Confirmed by: kickoff author (cloud Phase 3 Step A2)

Request: none
