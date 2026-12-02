# Verify and monitor sub-skills

Date: 2026-12-01
**Branch:** `cursor/verify-monitor-subskills-ea7e`
**Status:** draft

## Context

Read from: `origin/main` `e8b20f5`.

Align dir `docs/align/verify-monitor-subskills/` is working notes. Leave it uncommitted. Ticket: none.

`assess.sh`: size large, vagueness low, `suggest_align` false. `ui` true because the task says UI. There is no screen, so there is no design frame.

Parents: [`verify`](../../../../skills/development/build/verify/verify.md) loads [`verify-change`](../../../../skills/development/build/verify-change/verify-change.md). [`monitor`](../../../../skills/development/ship/monitor/monitor.md) is the post-deploy skill. Database procedures already live in each parent's `references/database.md`. Success sentences do not.

## Terms

| Term | Meaning |
| --- | --- |
| success | Predicate that a change type met its claim. Same text for local and deployed |
| verify | Pull-request pass-fail evidence, before merge. The alias loads `verify-change` |
| monitor | Post-deploy health signals for a set window, after `watch` |
| route | Where the signal is written: PR body, log, or read-only query |
| cross-layer gap | Every layer can pass and a failure between layers can still be missed |
| trace id | An id the service already emits that ties one request log to one session |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Where the predicate lives | `skills/development/shared/success`, one JSON file, `define.sh` prints it | A copy in each sub-skill. Nesting under the parent directory (catalog keys on directory name). One skill with no sub-skills |
| What a sub-skill adds | Timing and route only | Restating `success[]` |
| Which types get a sub-skill | UI and database, both parents | Backend, edge, and deep client (notes in the module) |
| Cross-layer gap | `define.sh` returns `cross_layer.solved: false`. Parents record it | A reconciler |

## Why this approach

Two parents ask the same question. [business-capability-structure](../../../../rules/business-capability-structure.md) says two consumers lift to the nearest `shared/`. The nearest parent of `build/` and `ship/` is `development/`. Sub-skills match review stages: siblings, catalogued, loaded by the parent. The script is the single callable. The markdown tells the agent when to call it.

## Concrete steps

One slice. One checkout. Worktrees are banned. One implementer owns every file below. Do not commit `docs/align/`.

1. Add `skills/development/shared/success/scripts/definitions.json` with this shape. `success` arrays exist only here.

```json
{
  "cross_layer": {
    "status": "flagged",
    "solved": false,
    "note": "Each layer can pass and a failure between layers can still be missed. Record the flag. Do not reconcile the layers."
  },
  "types": {
    "ui": {
      "status": "defined",
      "success": [
        "The person finishes the named job on the screen",
        "Empty, loading, error, and success states match the claim"
      ],
      "where": {
        "local": { "route": "pr-proof", "evidence": ["image", "video", "log"] },
        "deployed": { "route": "logging", "evidence": ["log"] }
      }
    },
    "database": {
      "status": "defined",
      "success": [
        "The stored object matches the claimed outcome",
        "A read of that object shows the same claim a person would check"
      ],
      "where": {
        "local": {
          "route": "pr-proof",
          "evidence": ["query", "script"],
          "steps": ["BEFORE", "APPLIED", "AFTER", "ROLLED_BACK"]
        },
        "deployed": {
          "route": "emulate-human-steps",
          "evidence": ["query"],
          "read_only": true,
          "steps": ["BASELINE", "AFTER"]
        }
      }
    },
    "backend": {
      "status": "noted",
      "note": "Logging plus a trace id that correlates a request log to a session. No sub-skill.",
      "where": {
        "local": { "route": "pr-proof", "evidence": ["curl", "log"] },
        "deployed": { "route": "logging", "evidence": ["log"], "trace_id": true }
      }
    },
    "client": {
      "status": "noted",
      "note": "Deep client-side logic. Deployed signals are logs. No sub-skill.",
      "where": {
        "local": { "route": "pr-proof", "evidence": ["log", "video"] },
        "deployed": { "route": "logging", "evidence": ["log"] }
      }
    }
  }
}
```

2. Add `skills/development/shared/success/scripts/define.sh`. Bash, no comments, functions at or under the profile `b` warn cap (20 lines). Exit 0 and print JSON. Exit 2 on `--help` missing args, an unknown `--type`, an unknown `--where`, or an extra argument. `--help` lists the four types and both where values. Stdout fields: `type`, `where`, `status`, `route`, `evidence`, `cross_layer`, plus `success` when defined, `note` when noted, and any of `steps`, `read_only`, `trace_id` present on that where-object. `success` is the type array, not a per-where copy. `cross_layer` is the top-level object on every response.

3. Add `skills/development/shared/success/scripts/tests/define.test.sh`. Source `scripts/tests/lib.sh` the same way `skills/development/ship/monitor/scripts/tests/window.test.sh` does. Cases:
   - ui local: exit 0, `route` `pr-proof`, `status` `defined`, `cross_layer.solved` false, `cross_layer.status` `flagged`
   - ui deployed: `route` `logging`, and `success` deep-equals ui local
   - database local: `steps` is BEFORE, APPLIED, AFTER, ROLLED_BACK
   - database deployed: `read_only` true, `route` `emulate-human-steps`, `steps` is BASELINE, AFTER, and those steps do not contain APPLIED or ROLLED_BACK
   - backend deployed: `status` `noted`, `trace_id` true, no `success` key
   - client deployed: `status` `noted`, `route` `logging`
   - `--type no-such`, `--where side`, missing value, unknown flag: exit 2
   - `--help`: exit 0 and the text names `ui` and `deployed`
   - Each string in any `success` array is absent from `success.md`, `verify-change.md`, `monitor.md`, and the four sub-skill markdown files

4. Skill files. Each skill is `<name>.md` plus `SKILL.md` as a relative symlink. Body at or under about 60 lines. Frontmatter `name` equals the directory. Description says when to use it. No time-relative wording. Do not paste `success[]` or the `cross_layer.note` string.

   - `skills/development/shared/success/success.md` (`name: success`). States that `define.sh` is the predicate. Table of type and status (`defined` or `noted`) with no success sentences. Points at `scripts/define.sh`. States that `cross_layer.solved` false means record the flag and stop. `references/backend.md`: deployed backend checks use logs plus a trace id the service already emits; it ties a request log to a session; do not invent a header. `references/client.md`: deep client logic; deployed signals are logs; no sub-skill. `README.md`: one short install note, same role as `skills/development/ship/monitor/README.md`.
   - `skills/development/build/verify-ui/verify-ui.md`. Timing: pull request, before merge. Command: `define.sh --type ui --where local`. Route: PR Proof, evidence from the JSON. Record `cross_layer`. Not here: database, backend, client.
   - `skills/development/build/verify-database/verify-database.md`. Command: `--type database --where local`. Procedure stays [`database`](../../../../skills/development/build/verify-change/references/database.md). A unit test that reads one migration file is not that proof. Route stdout to PR Proof.
   - `skills/development/ship/monitor-ui/monitor-ui.md`. Timing: the post-deploy window. Command: `--type ui --where deployed`. Route: logging. A log line that the named job finished. The parent playbook writes the monitoring log. Do not drive a browser.
   - `skills/development/ship/monitor-database/monitor-database.md`. Command: `--type database --where deployed`. Route: emulate the human checks as read-only SELECT. BASELINE stands in for BEFORE. The live object is AFTER. Do not apply. Do not roll back. Procedure pointer: [`database`](../../../../skills/development/ship/monitor/references/database.md).

5. Wire parents. Edit the `.md` files (the symlink follows).
   - `verify-change.md`: add a Change types section. Rows: UI → `verify-ui`; database → `verify-database`; backend → no sub-skill, `status: noted`, kinds `curl` and `log` still apply; client → no sub-skill, kinds `log` and `video` still apply. Timing is the pull request. Say the predicate is `define.sh` and that `cross_layer` is recorded and not reconciled. Replace the Database section body with a pointer to `verify-database` so the BEFORE/APPLIED/AFTER/ROLLED_BACK lines stay in one procedure file.
   - `monitor.md`: same dispatch for the post-deploy window. UI → `monitor-ui` (logging). Database → `monitor-database` (emulate human steps). Backend → noted, logging plus trace id. Client → noted, logging. Replace the Database section body with a pointer to `monitor-database`.
   - Leave `verify.md` as the alias. Do not change chain phase order.

6. One sentence at the top of each `references/database.md`: the predicate is `define.sh --type database` with `--where local` or `--where deployed`; this file is the procedure. Do not copy `success[]` into those files.

7. Register the five skills as class `support` in `skills/repo/setup-repo/assets/skills-manifest.json` and `skills/CATALOG.md` (one row each, alphabetical). Does cells:
   - `success`: Whether a UI or database change succeeded
   - `verify-ui`: PR proof for a UI change, via the shared success predicate
   - `verify-database`: PR proof for a database change, via the shared success predicate
   - `monitor-ui`: Post-deploy UI signals from logs, via the shared success predicate
   - `monitor-database`: Post-deploy database signals as read-only checks, via the shared success predicate
   - Use those same Does cells in `skills/development/build/README.md`, `skills/development/ship/README.md`, and a `skills/development/shared/README.md` (one line per child). Add a shared row to `skills/development/README.md`. Mention shared in the development line of `skills/README.md`.
   - `rules/skills-tree.md`: replace the `development/shared/` bullet. State that `development/shared/success` holds the predicate and that callers are `build/verify-change` and `ship/monitor`. Keep the chains-scripts lift candidate as its own bullet. Run `scripts/lint/check-copies.sh --fix` so `skills/repo/setup-repo/assets/rules/skills-tree.md` matches.
   - In `skills/repo/setup-repo/README.md`, extend the support-skill list so it names `success`, `verify-ui`, `verify-database`, `monitor-ui`, and `monitor-database`.

8. Run, and leave green: `skills/development/shared/success/scripts/tests/define.test.sh`, `scripts/lint/check-skill-catalog.sh`, `scripts/lint/check-links.sh`, `scripts/lint/check-copies.sh`, `scripts/lint/lint-docs.sh`.

9. Commit on `cursor/verify-monitor-subskills-ea7e`. Do not push. Do not open a pull request. Subject at or under 72 characters: `feat: share success checks for verify and monitor`.

## Risks

- (non-blocking) Backend and client sub-skills wait for a later change. The notes are the stand-in.
- A layer can pass while a failure between layers is invisible. This change records that and does not close it.

## Design source of truth

No frame. Assess marked `ui` from the word UI. Nothing in this change is pixel authority.

## Monitoring plan

No runtime change: monitoring skipped.

This change does not deploy a service. Offer stands: a service change that deploys would carry a Monitoring plan.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- A reconciler for the cross-layer gap
- Sub-skills for backend, edge functions, or deep client-side logic
- Editing `verify.md`, chain aliases, or phase order
- Committing `docs/align/`
- Worktrees
