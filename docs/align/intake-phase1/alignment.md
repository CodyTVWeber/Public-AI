# Alignment: intake phase 1

## Work

Ship Public-AI pack intake Phase 1: vuln/perf parsers, generic pull adapters (advisories/outdated/logs), webhook front for push, pull→queue runner, GHA→signals bridge. No JoJo wiring.

## Agreed

- Extend `development/intake/`; never copy into consumers
- Vendor-neutral; `repo/check-vendor-specificity.sh --all` must pass
- AI output only as signals through `check-signal` / `signal.append`
- Small independent PRs off `main`; merge with `--merge` when green
- Align-to-monitor per PR; lite verify for Low, full for Medium

## Assumptions

- Kickoff names complete Phase 1 scope; Confirmed by kickoff author
- Current signal shape (`signal.mjs` + `parse.mjs`) is the contract to extend

## Open questions

None blocking.

## Outcome

none

## Aligned

Aligned: yes

Confirmed by: kickoff author (cloud Phase 1 go)

Request: none
