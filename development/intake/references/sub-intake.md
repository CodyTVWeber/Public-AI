# Sub-intake

A sub-intake reads its own input and prints one JSON object per admitted item. It does not write the issue and it does not route. Empty stdout means nothing was admitted. Exit 0 on a clean drop. Exit 2 on bad args.

`scripts/check-signal.mjs` accepts the object. `scripts/lib/signal.mjs` builds it.

| Field | Required | Meaning |
| --- | --- | --- |
| `source` | yes | `logs`, `bug-form`, `feature-form`, `ci`, `vuln`, `perf`, `replay`, `repo-issues` |
| `source_id` | yes | Stable id from the source |
| `kind` | yes | `bug` or `feature` |
| `title` | yes | One line |
| `greenfield` | no | `true` when no product surface exists. `kind` `feature` is greenfield when the issue is written |
| `occurred_at` | no | Timestamp from the source |
| `raw_ref` | no | Pointer to the original payload |
| `expected` | no | What should happen |
| `actual` | no | What did happen |
| `desired` | no | What the person wants instead |
| `context` | no | Source facts the issue keeps |
| `fingerprint` | no | sha256 of `source` + `source_id` + normalized `title` |
| `tier` | no | Intake tier label; AI path uses `ai-fallback` |
| `why_no_script` | no | Why no deterministic path exists; required when `tier` is `ai-fallback` |

| Sub-intake | Admits when | Maps into |
| --- | --- | --- |
| [intake-logs](../intake-logs/SKILL.md) | `level` is `error` and `message` contains the pattern | `actual` is the message. `context` is level and service. `kind` `bug` |
| [intake-bugs](../intake-bugs/SKILL.md) | Form has `title` and `actual` | `expected`, `actual`, `desired`. `context` is `steps`. `kind` `bug` |
| [intake-ci](../intake-ci/SKILL.md) | `conclusion` is `failure` | `title` is the check name. `actual` is `log_tail`. `kind` `bug` |
| [intake-repo-issues](../intake-repo-issues/SKILL.md) | Scheduled window pull for a watched repo | One digest signal per repo per window. Counts, trend, themes, duplicates, stale, hotspot overlap. `kind` `bug` |
| feature-form | `title` and `desired` are set | `kind` `feature`. `greenfield` true. `desired` is the ask |
| vuln | An identifier and a package are set | `title` is the identifier. `actual` is the advisory. `kind` `bug` |
| perf | A metric crosses a stated line | `actual` is the metric. `context` is the baseline. `kind` `bug` |
| replay | A session id and a failing step are set | `context` is the steps. `actual` is the last step. `kind` `bug` |

feature-form, vuln, perf, and replay are rows in this table. They have no script.

## Deterministic first

Tier order is fixed. An intake never moves back up it.

1. The source pushes
2. A script pulls through an API or export
3. A script parses a file or feed
4. Fallback only: an AI agent or bot scrapes a site, queries a database, or reads messy text when no deterministic path exists

AI output enters only as a standard signal object. `scripts/check-signal.mjs` still decides admission. Each AI fallback item records `tier: ai-fallback` and `why_no_script`. A source that repeats an AI fallback gets a script; its tier then moves up. Never replace a working script with AI.

## Transport

- Push: `scripts/intake-push.mjs` verifies an HMAC signature and appends the raw event to `.ai/intake/spool/<source>.jsonl`. No parse. No route.
- Pull: `scripts/intake-pull.mjs` runs the sub-intake with a cursor from `.ai/intake/cursor/<source>.json` (`position` = latest `occurred_at`, `seen` = emitted fingerprints), emits items that are newer by timestamp or unseen by fingerprint, advances the cursor after a successful emit, and drains the push spool into the same stream. Empty stdout when nothing is new. A schedule triggers it; it never busy-polls.
- Dedupe: `check-signal.mjs --seen <file>` drops a fingerprint already in that file and appends on admit.
- Unparsed: a sub-intake that cannot map a raw item, or any lane that cannot parse a non-empty line, writes it to `.ai/intake/unparsed/<source>.jsonl`. An AI fallback maps each unparsed item into a signal with `tier: ai-fallback`, then `check-signal` admits or rejects it.
