# Release pipeline

Config-driven path from a change to production. Consumers supply `release-pipeline.json`. Pipeline code stays generic.

## Placement

| Piece | Path |
| --- | --- |
| CLI and modules | `shared/release-pipeline/` |
| Schema and example | `schema/`, `examples/` |
| CI templates | `ci/github/`, `ci/forgejo/` |
| Current doc | this file |

`shared/` is in the public-ai-sync core path list, so consumers receive this folder.

## Config

Default path: `release-pipeline.json` at the repo root. A committed `release-pipeline.path` file may name another relative path. Environment variables do not change the path.

`release-pipeline.sh config-check` validates the file, rejects unknown keys, and prints defaults applied.

Safe defaults: gate closed, bypass off, auto-deploy off, reports required when a report command is named.

Config holds variable names, never secret values.

### Consumer keys

| Key | Role | Default |
| --- | --- | --- |
| `approver_names` | When non-empty, `approved_by` must be in this list | `[]` |
| `approval_form` | Path of the written approval form | empty |
| `per_deploy` | Each production deploy needs a covering approval | `true` |
| `bypass` | `"off"` or `{flag_file, flag_key, value:"off"}`. `"on"` fails. The live flag is the committed flag file | `"off"` |
| `deliver_to` | Packet delivery folder | `packet.output_dir` |
| `contents` | Packet sections to seal | full section list |

These keys are the schema names. Nested `gate.approver_roles` remains the role list.

## Checks

`checks` runs the configured command list in order and stops on the first failure.

Built-in commands: `lint-shell` (Bash syntax, then shellcheck; default `git ls-files '*.sh'`; `--include-untracked` walks the working tree; outside a git repo falls back to that walk), `lint-clean-code` and `lint-docs` (the synced tools, never copies), `import-cycles` (optional; runs `shared/check-import-cycles.mjs`, config via `.ai/import-cycles.json` or flags), `complexity` (optional; runs `shared/check-complexity.mjs`, config via `.ai/complexity.json` or flags), `architecture` (optional; runs `shared/check-architecture.mjs`, config via `.ai/architecture.json` or flags), `stability` (optional; runs `shared/check-stability.mjs`, config via `.ai/stability.json` or flags), `release-age` and `npm-audit` (optional supply-chain; config via `.ai/supply-chain.json` or flags; release-age skips first-party via default `public-ai-sync` and config `first_party`; no third-party ignore lists), `db-ephemeral` (throwaway container from `database.ephemeral_image`).

Optional checks entries:

```json
[
  { "name": "import-cycles", "run": "release-pipeline import-cycles", "required": false },
  { "name": "complexity", "run": "release-pipeline complexity", "required": false },
  { "name": "architecture", "run": "release-pipeline architecture", "required": false },
  { "name": "stability", "run": "release-pipeline stability", "required": false },
  { "name": "release-age", "run": "release-pipeline release-age --lockfile package-lock.json", "required": false },
  { "name": "npm-audit", "run": "release-pipeline npm-audit --level high", "required": false }
]
```



## Database

Migrations are checksummed. `db-migrate` is plan-only until `--execute`. `db-checks` matches checksums and, when `RELEASE_DATABASE` is set, applies migrations twice and compares the schema snapshot. `verify-structure` is read-only.

## Staging

`promote` updates the staging branch after checks pass. A conflict stops and pushes nothing. `staging-deploy` runs the report hook, then the staging deploy command. `staging-tests` runs the suites and writes staging evidence. An empty required suite fails. An empty optional suite reports `SKIP`.

Promote and deploy stay plan-only until `--execute`.

## Approval

A record is a `key=value` file in the approvals folder plus the written approval document. `approval-check` validates required fields, role, optional `approver_names`, denied patterns, UTC window, document hash, and commit coverage. An approval covers a later commit only when every changed file matches `gate.covered_paths`.

## Gate

`gate` reads the committed bypass flag file only. Environment and CI variables with the same name are ignored. The command always exits 0 and writes `decision` and `reason`. A gated run ends cleanly. `bypass-audit` fails when a CI or repository variable with the flag name exists.

## Pre-deploy report

`pre-deploy-report` runs the configured read-only command, saves the report, and blocks when a required report is missing or fails. `auto-deploy` proceeds without a person only when `auto_deploy` is `when_idle`, the gate decision is `deploy`, and `active_sessions` is `0`. An unknown count stops. `off` never auto-deploys.

## Runner audit

`runner-audit` lists runners read-only and checks every `runs-on` label. A production-only label with no runner on the test host passes with a note. The same label served by a test runner fails. An unserved label that is not production-only fails.

## Packet, rollback, monitor, rehearsal

`packet` seals only after the gate decision is `deploy`. The packet holds instructions, variable names, staging evidence marked not production verification, migration hashes, rollback steps, and copies of the approval, evidence, and report. `manifest.sha256` covers every packet file. Later steps refuse a changed packet.

`rollback` is plan-only by default. Execute restores a scratch database and swaps only with `--swap`. The failed database is renamed and kept. `monitor` is read-only and prints `ROLLBACK REQUIRED` on failure. `rehearse` runs the stand-in path; a rehearsal approval cannot open production.

## Manual steps and commissioning

`exec-guard` refuses a privileged step without a named operator, a controlled-host flag, a target, and a backup location. CI context, production path overrides, and an outside window also refuse. `commission` is check-only by default. `--apply` marks mapped rows only when every record passes. Staging results never satisfy a production verification record.

## CI templates

`ci/github/` and `ci/forgejo/` hold checks, promote, staging, gate, and production workflows. Copy them into `.github/workflows/` or `.forgejo/workflows/`. Each job runs `npm ci`, then `pin-check`, then a committed pipeline command. The production job uses `production.runner_label` and runs only when the gate output is `deploy`. No workflow sets the bypass flag. A consumer that mirrors actions changes only the action reference prefix. Runner labels stay in config and in the copied workflow `runs-on` lines. Optional supply-chain steps: paste [ci/supply-chain-steps.yml](ci/supply-chain-steps.yml) into the checks job after `npm ci`.

`production-deploy` stays plan-only until `--execute`. Execute with `auto_deploy` off needs the execution guard. `when_idle` execute proceeds only on zero active sessions.

## CLI

```sh
bash shared/release-pipeline/release-pipeline.sh config-check
bash shared/release-pipeline/release-pipeline.sh checks
```

After sync, consumers run `bash .public-ai/shared/release-pipeline/release-pipeline.sh <command>`. The sync tool table also maps `release-pipeline`, so `npx public-ai-sync release-pipeline <command>` runs the same script.

## Offline install

Mirror the pack repository to the self-hosted Git host and tag the pinned release there. Point `publicAiSync.source` at that mirror. Set `publicAiSync.ref` to the tag name. Sync clones with `--branch`, so `ref` must be a tag or branch name. A bare commit id fails with a clear message. Record the tag commit id in `release-pipeline.pin`. Sync writes `.public-ai/SYNC_COMMIT`. `pin-check` compares those two files.

Install the sync package from the same mirror, or vendor the tarball, so install needs no outside network. CI runs `npm ci`, then `pin-check`.

`shared/` is in the public-ai-sync core path list, so a default sync installs `shared/release-pipeline/`. A local directory that is not a Git checkout still copies in place, which keeps existing local-source installs working. A local Git mirror clones at the named tag.
