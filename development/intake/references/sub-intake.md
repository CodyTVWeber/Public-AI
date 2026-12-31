# Sub-intake

A sub-intake reads its own input and prints one JSON object per admitted item. It appends that object to `.ai/intake/signals.jsonl`. It does not triage, rank, plan, write a tracker issue, or route. Empty stdout means nothing was admitted. Exit 0 on a clean drop. Exit 2 on bad args.

One parser owns the mapping table: `scripts/lib/parse.mjs` (rules in `scripts/lib/parse-rules.mjs`). Thin CLIs (`intake-bugs`, `intake-ci`, `intake-logs`, `intake-vuln`, `intake-perf`, `intake-deps`, `intake-clean-code`) call it with a source name. Failures that cannot map go to `.ai/intake/unparsed/<source>.jsonl`. `signal.mjs` builds, validates, and appends the object. `scripts/check-signal.mjs` admits one object onto the same queue.

| Field | Required | Meaning |
| --- | --- | --- |
| `id` / `fingerprint` | yes | `signalFingerprint` ([Fingerprint](../../../docs/glossary.md#fingerprint)): sha256 of `source` + `payload.source_id` + space-normalized `title`. `id` equals `fingerprint` |
| `source` | yes | Stable non-empty name (`logs`, `bug-form`, `ci`, `email`, …) |
| `kind` | yes | `bug`, `feature`, `chore`, `security`, `debt` |
| `title` | yes | One line |
| `summary` | yes | Short fact; defaults to `actual` or `title` |
| `refs` | yes | URL or pointer list; empty when none |
| `created` / `updated` | yes | Timestamps; `created` stays on a fingerprint update |
| `payload` | yes | Source facts. `source_id` required. Optional: `occurred_at`, `raw_ref`, `expected`, `actual`, `desired`, `context`, `greenfield`, `why_no_script` |
| `tier` | yes | `push`, `pull`, `parse`, `ai`. `why_no_script` required when `tier` is `ai` |

| Sub-intake | Admits when | Maps into |
| --- | --- | --- |
| [intake-logs](../intake-logs/SKILL.md) | `level` is `error` and `message` contains the pattern | `payload.actual` is the message. `payload.context` is level and service. `kind` `bug`. `tier` `parse` |
| [intake-bugs](../intake-bugs/SKILL.md) | Form has `title` and `actual` | `payload.expected`, `actual`, `desired`. `payload.context` is `steps`. `kind` `bug`. `tier` `parse` |
| [intake-ci](../intake-ci/SKILL.md) | `conclusion` is `failure` | `title` is the check name. `payload.actual` is `log_tail`. `kind` `bug`. `tier` `parse` |
| [intake-repo-issues](../intake-repo-issues/SKILL.md) | Scheduled window pull for a watched repo | One digest signal per repo per window. Counts, trend, themes, duplicates, stale, hotspot overlap. `kind` `bug`. `tier` `pull` |
| [discover](../../plan/discover/discover.md) | Confirmed `bet.md` Draft cards | `source` `discover`. One signal per card. `kind` `feature`. `tier` `parse`. Script `emit-cards.mjs` |
| [contract-pipeline](../../contract-pipeline/README.md) | An RFP file is ready for work | `source` `rfp`. One signal per file. `kind` `feature`. `payload.greenfield` true. `tier` `parse`. Script `emit-rfp.mjs` |
| feature-form | `title` and `desired` are set | `kind` `feature`. `payload.greenfield` true. `payload.desired` is the ask |
| [intake-vuln](../intake-vuln/SKILL.md) | An identifier and a package are set | `title` is the identifier. `payload.actual` is the advisory. `payload.context` is the package. `kind` `bug`. `tier` `parse` |
| [intake-perf](../intake-perf/SKILL.md) | A metric crosses a stated line | `payload.actual` is the metric. `payload.context` is the baseline. `kind` `bug`. `tier` `parse` |
| [intake-deps](../intake-deps/SKILL.md) | A package and a wanted/current/actual value are set | `title` is the package. `payload.actual` is the wanted or current value. `kind` `chore`. `tier` `parse` |
| [intake-clean-code](../intake-clean-code/SKILL.md) | A path and a finding or rule are set | `title` is the path. `payload.actual` is the finding. `kind` `debt`. `tier` `parse` |
| replay | A session id and a failing step are set | `payload.context` is the steps. `payload.actual` is the last step. `kind` `bug` |

feature-form and replay are rows in this table. They have no script.

## Deterministic first

Tier order is fixed. An intake never moves back up it.

1. The source pushes
2. A script pulls through an API or export
3. A script parses a file or feed
4. Fallback only: an AI agent or bot scrapes a site, queries a database, or reads messy text when no deterministic path exists

AI output enters only as a standard signal object. `scripts/check-signal.mjs` still decides admission. Each AI fallback item records `tier: ai` and `payload.why_no_script`. A source that repeats an AI fallback gets a script; its tier then moves up. Never replace a working script with AI.

## Transport

- Push: `scripts/intake-push.mjs` verifies an HMAC signature and appends the raw event to `.ai/intake/spool/<source>.jsonl`. No parse. No route. The parser that drains the spool writes the signal. HTTP front: `scripts/intake-webhook.mjs` (`POST /intake/push?source=NAME`, headers `x-intake-signature` or `x-hub-signature-256`).
- Pull: `scripts/intake-pull.mjs` runs the sub-intake with a cursor from `.ai/intake/cursor/<source>.json` (`position` = latest `occurred_at`, `seen` = emitted fingerprints), emits items that are newer by timestamp or unseen by fingerprint, appends each admitted signal to `.ai/intake/signals.jsonl`, advances the cursor after a successful emit, and drains the push spool into the same stream. Empty stdout when nothing is new. A schedule triggers it; it never busy-polls. Config runner: `scripts/intake-run.mjs --config FILE` runs each source through `intake-pull` (default) or `via: check-signal` ([config.example.json](../config.example.json)).
- Queue: `.ai/intake/signals.jsonl` is the one intake output. `append` validates, dedupes by fingerprint, and updates the existing line instead of duplicating. `request` reads this queue.
- Unparsed: a sub-intake that cannot map a raw item, or any lane that cannot parse a non-empty line, writes it to `.ai/intake/unparsed/<source>.jsonl`. An AI fallback maps each unparsed item into a signal with `tier: ai`, then `check-signal` admits or rejects it.

## Personal sources

`life/` skills and `writing/process-recording` stay local. Emit a signal only when an item asks for a codebase or AI-setup change.

1. `change-request.mjs` `isChangeRequest(text)` — deterministic `yes` / `no` / `unknown`
2. `yes` → `change-request.mjs` / `emitChangeRequest` → `signal.mjs` `append` → `.ai/intake/signals.jsonl` (`tier` `parse`)
3. `no` → keep the personal flow; never append
4. `unknown` → AI decides; on yes, emit with `tier` `ai` and `payload.why_no_script`

Private content never enters the public repo. Generic titles and facts only.

## Output

Intake ends at `.ai/intake/signals.jsonl`. `request` reads that queue. Intake does not write dated markdown issues or route to pipeline stages.
