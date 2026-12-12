# Repo declaration

App repos declare how verify and watch run. Public-AI-shaped repos omit the file and keep the defaults.

Path: `.ai/verify.json` at the git top level. JSON object. Unknown keys are ignored.

| Key | Type | Default | Means |
| --- | --- | --- | --- |
| `gate` | string | `repo/run-all.sh --changed {base}` | Command verify runs. `{base}` is the PR base ref |
| `end_gate` | string | empty | Extra command after `gate` (a mock regression suite). Empty = skip |
| `merge_policy` | string | `docs/rules/ai-merge-policy.md` | Path relative to the git top level. Same `Merge policy: <profile>` line `merge-policy.sh` already parses |
| `ci` | `auto` \| `local` \| `dispatch` | `auto` | Quality gate source |
| `ci_workflow` | string | empty | Workflow name when `ci` is `dispatch` |

`ci` values:

| Value | Quality gate |
| --- | --- |
| `auto` | CI log (`ci-failure-tail.sh`) |
| `local` | stdout of `gate` (and `end_gate`) |
| `dispatch` | Trigger `ci_workflow` and wait; if the host cannot dispatch, run `gate` and record that CI is manual |

Resolve: `scripts/verify-change_resolve.sh [--repo DIR]`. Missing file → defaults, `source` `default`. Present → `source` `.ai/verify.json`.

Example for an app repo whose proof is a Vitest-proved client change:

```json
{
  "gate": "npm run verify",
  "end_gate": "npm run regression",
  "merge_policy": "docs/rules/risk-tiers.md",
  "ci": "local"
}
```

The merge-policy file is a markdown file with `Merge policy: balanced` (or `conservative` / `yolo`).

`.automation.yml` (scheduled jobs) is a different file. Verify does not read it.
