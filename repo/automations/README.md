# Automation config

Current. Per-repo settings for every Public-AI automation live in one file at the target repo's root: `.automation.yml`. The automation validates it first and runs on the resolved values. Rules for the automations: [automations](../../shared/automations.md).

## Files

| File | Holds |
|---|---|
| `automation.schema.json` | JSON Schema draft 2020-12; the one definition of every key, type, and default |
| `example.automation.yml` | A valid file covering every job; copy it to `.automation.yml` |
| `automations_validate.mjs` | Validator and CLI |
| `automations_check-schema.mjs` | The schema keywords the validator implements, plus default filling |
| `automations_parse-yaml.mjs` | Strict YAML subset parser |

## Format

- YAML is the only format. `.automation.json` is not read: one file, one format.
- Subset: block mappings and lists, one-line `[a, b]` lists, `[]`, `{}`, quoted or plain strings, integers, decimals, `true`, `false`, `null`, `#` comments. Anything else is invalid: anchors, aliases, tags, block scalars (`|`, `>`), multi-document files, tabs, duplicate keys, non-empty `{...}`.
- Quote every cron string and any value that starts with `*`, `[`, `{`, `&`, `!`, `|`, `>`, `%`, `@`, or a backtick, or contains `: `.
- `yes`, `no`, `on`, `off` are strings, so `enabled: yes` fails the type check.
- Size cap: 256 KB.

## Validate

```sh
node repo/automations/automations_validate.mjs --config .automation.yml --job deps --print
```

| Exit | Meaning | Automation does |
|---|---|---|
| 0 | Valid, and the job is present and `enabled` | Runs on the printed resolved JSON |
| 1 | File missing, unreadable, over the cap, or invalid | Stops; changes nothing; reports the errors |
| 2 | Bad invocation or unknown job key | Stops; changes nothing |
| 3 | Valid, job absent or `enabled: false` | Stops silently |

Without `--job` the exit is 0 for any valid file. Errors print one per line on stderr as `/path/to/key: problem`.

## Keys

Every object rejects keys not listed here (`additionalProperties: false`).

| Key | Type | Default | Notes |
|---|---|---|---|
| `version` | integer | required | Must be `1` |
| `timezone` | string | required | IANA zone, checked against the runtime database |
| `owner_ref` | opaque ref | required | Handle of the repo owner. Never a name |
| `visibility` | `public` or `private` | `public` | `public` applies the strict privacy rules |
| `production_read` | boolean | `false` | `true` only when read-only production access is set up outside the repo |
| `rules` | list of paths | `[AGENTS.md]` | Read first on every run |
| `risk_file` | path | none | Risk-tier doc of the repo |
| `exclusions` | list of globs | `[]` | Never read for changes, never edited |
| `protected_paths` | list of globs | `[]` | Added to the shared Hold list |
| `checks` | map of name to check | `{}` | Names match `^[a-z][a-z0-9_]{0,39}$` |
| `jobs` | map | required | Absent or disabled job: that automation stops |

A check is `run` (command, required), `cwd` (path, default `.`), `timeout_seconds` (1–7200, default 600). Exit 0 is green. No `env` key: nothing secret travels in this file.

Keys every job has: `enabled` (boolean, default `false`), `schedule` (five-field cron, UTC, required when enabled), `mode` (`report` or `fix`, default `report`), `auto_merge` (boolean, default `false`), `exclusions` (globs, default `[]`).

| Job key | Extra keys (default) |
|---|---|
| `deps` | `levels` {`patch` `true`, `minor` `true`, `major` fixed `true` (const: no repo skips majors)}, `ecosystems` (list of {`ecosystem`: npm, pip, uv, composer, cargo, gem, maven, dotnet; `path` `.`}; required), `ignore` (list of {`package`, `levels` (patch or minor only), `reason`}), `pins` (list of {`package`, `version`}), `gate_checks` (required), `security_first` (`true`), `coverage` (`thin`) |
| `clean_code` | `areas` (empty: every top-level folder), `judgment_only` (globs), `thresholds` {`file_lines` 200, `file_lines_hard` 400, `function_lines` 20, `params` 3, `nesting` 3}, `scan_check`, `copies_list`, `rules_home`, `findings_file` (`docs/clean-code-findings.md`), `gate_checks` |
| `speed` | `baseline_file` (`perf/baseline.json`), `targets_file`, `measure_check` (required), `runs` (3), `min_gain_pct` (5), `metrics` (required; {`name`, `unit`, `better` `lower`, `target`, `max_regression` 5, `production` `false`}), `tie_break`, `hold_paths`, `gate_checks` |
| `health_sweep` | `suite_check` (required), `fix_red_checks` (`[]`), `sweep_checks` (`[]`; weekly full-repo list for `ai-health --sweep`) |
| `retro` | `cadence` (`weekly`), `sources` (transcripts, review_comments), `min_occurrences` (3) |
| `fix_from_logs` | `log_sources` (required; list of {`ref`, `kind`}), `simple_fix` (`pr`), `complex` (`report`; `ticket` needs `ticket`), `ticket` {`system`: github_issues, asana, jira, linear; `target` opaque ref}, `since_hours` (24), `warn_threshold` (3), `flow_check`, `gate_checks` |

Rules the schema enforces for an enabled job:

- `schedule` is required.
- `mode: fix` requires `gate_checks` (not `health_sweep` or `retro`).
- `deps` also requires `ecosystems`; `speed` requires `measure_check` and `metrics`; `health_sweep` requires `suite_check`; `fix_from_logs` requires `log_sources`.
- `complex: ticket` requires `ticket`.
- A key ending `_check` or `_checks` names entries of `checks`; a name that is not defined is invalid.

## Refs and secrets

- `owner_ref`, `log_sources[].ref`, and `ticket.target` are opaque handles: lowercase letters, digits, `_`, `-`, starting with a letter, 2–63 characters. A URL, token, or name does not fit the pattern.
- Credentials, tokens, project ids, and hostnames never go in this file. How a ref reaches a real source or ticket queue is set up outside the repo.

```yaml
version: 1
timezone: America/Chicago
owner_ref: owner-primary
jobs: {}
```

## Adding the file to a repo

1. Copy `example.automation.yml` to `.automation.yml` at the repo root; keep only the jobs the repo runs; set `enabled` per job.
2. Run the validator; fix every error line.
3. Commit it. A repo that guards its root entries lists `.automation.yml` as an allowed root file.
4. This repo's own file is `.automation.yml` at the root. It enables the four jobs that run on it: clean_code, speed, health_sweep, retro. It has no `deps` job.
