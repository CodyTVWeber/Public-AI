# Repo declaration

App repos declare how verify, watch, and the default change chain run. Public-AI-shaped repos omit the file and keep the defaults.

Path: `.ai/verify.json` at the git top level. JSON object. Unknown keys are ignored.

`.mr-size` stays PR slicing and risk only (`repo_type`, `risk_tolerance`, `risk`). Pipeline profile lives here.

| Key | Type | Default | Means |
| --- | --- | --- | --- |
| `gate` | string | `repo/run-all.sh --changed {base}` | Command verify runs. `{base}` is the PR base ref |
| `end_gate` | string | empty | Extra command after `gate` (a mock regression suite). Empty = skip |
| `merge_policy` | string | `docs/rules/ai-merge-policy.md` | Path relative to the git top level. Same `Merge policy: <profile>` line `merge-policy.sh` already parses |
| `ci` | `auto` \| `local` \| `dispatch` | `auto` | Quality gate source |
| `ci_workflow` | string | empty | Workflow name when `ci` is `dispatch` |
| `profile` | `docs` \| `static-site` \| `app` | `app` | Default change-pipeline shape for this repo |
| `ui_verify` | `none` \| `lite` \| `full` | from `profile` | UI proof depth (`docs`→`none`, `static-site`→`lite`, `app`→`full`) |

`ci` values:

| Value | Quality gate |
| --- | --- |
| `auto` | CI log (`ci-failure-tail.sh`) |
| `local` | stdout of `gate` (and `end_gate`) |
| `dispatch` | Trigger `ci_workflow` and wait; if the host cannot dispatch, run `gate` and record that CI is manual |

`profile` defaults:

| Profile | Default chain | `ui_verify` | Skips |
| --- | --- | --- | --- |
| `docs` | align → plan → implement → review → verify (+ watch when `ci` is not `local`) | `none` | `verify-ui`, `review-ui`, `deploy`, `monitor`; watch when `ci: local` |
| `static-site` | align → implement → verify (+ watch when `ci` is not `local`) | `lite` | `plan`, `review`, `deploy`, `monitor`; watch when `ci: local` |
| `app` | align → plan → implement → review → verify → watch → deploy → monitor | `full` | none |

An explicit user request ("run full verify", `/align-to-monitor`, or a named shorter chain) overrides the repo default for that run.

Resolve: `scripts/verify-change_resolve.sh [--repo DIR]`. Missing file → defaults, `source` `default`. Present → `source` `.ai/verify.json`. Stdout includes `profile`, `default_chain` (JSON array of phases), and `ui_verify`.

Example for an app repo whose proof is a Vitest-proved client change:

```json
{
  "gate": "npm run verify",
  "end_gate": "npm run regression",
  "merge_policy": "docs/rules/risk-tiers.md",
  "ci": "local",
  "profile": "app"
}
```

Example for a docs or rules repo:

```json
{
  "ci": "local",
  "profile": "docs"
}
```

Example for a static HTML site:

```json
{
  "ci": "auto",
  "profile": "static-site",
  "ui_verify": "lite"
}
```

The merge-policy file is a markdown file with `Merge policy: balanced` (or `conservative` / `yolo`).

`.automation.yml` (scheduled jobs) is a different file. Verify does not read it.
