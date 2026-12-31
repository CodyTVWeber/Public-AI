# Alignment: reusable intake-feeds workflow

## Work

Ship a DRY Public-AI pack for per-repo deps/findings feeds: generic package-manager exporters, ecosystem detect, reusable `workflow_call` intake-feeds, consumer config template, and Public-AI as first thin caller. No other consumer repos in this step.

## Agreed

- Exporters live in the pack (npm/pnpm/yarn/uv/pip formats)
- Reusable workflow detects ecosystems, builds advisories/outdated feeds, optional clean-code + measure/extra commands, runs `intake-run`, uploads `intake-signals`
- Inputs: `config_path`, `pack_ref`, `extra_feeds_command`, `measure_command`; contents read-only; no secrets
- Thin caller ~10 lines; Public-AI consumes itself
- Small PRs; merge when green; vendor check must pass

## Assumptions

- Kickoff names complete Step A scope; Confirmed by kickoff author
- JoJo Phase 2 exporters are the reference shape to lift into the pack

## Open questions

None blocking.

## Outcome

none

## Aligned

Aligned: yes

Confirmed by: kickoff author (cloud Phase 3 Step A)

Request: none
