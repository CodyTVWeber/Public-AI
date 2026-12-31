# Intake

Ends at `.ai/intake/signals.jsonl`. Ranking and the tracker request live in [`request`](../request/README.md). Bug recreate and greenfield mocks live in [`align`](../plan/align/README.md). Full chain: [Flow](../chains/README.md#flow).

| Skill | Does |
| --- | --- |
| [intake](SKILL.md) | Admit signals into `.ai/intake/signals.jsonl` |
| [intake-logs](intake-logs/SKILL.md) | Admit an error log line as a signal |
| [intake-bugs](intake-bugs/SKILL.md) | Admit a bug form as a signal |
| [intake-ci](intake-ci/SKILL.md) | Admit a failed check as a signal |
| [intake-vuln](intake-vuln/SKILL.md) | Admit an advisory row as a signal |
| [intake-perf](intake-perf/SKILL.md) | Admit a metric past its line as a signal |
| [intake-deps](intake-deps/SKILL.md) | Admit an outdated package row as a signal |
| [intake-clean-code](intake-clean-code/SKILL.md) | Admit a clean-code finding as a signal |
| [intake-repo-issues](intake-repo-issues/SKILL.md) | Admit one issue-window digest signal per watched repo |
| [factory](factory/README.md) | Hourly runner: check, admit, gate, and spawn one fixer per finding |

Tiers and transport: [Deterministic first](references/sub-intake.md#deterministic-first) · [Transport](references/sub-intake.md#transport) · [Personal sources](references/sub-intake.md#personal-sources) · [Pull adapters](references/pull-adapters.md) · [Thin feeds caller](references/intake-feeds-caller.md) · `exporters/` · `signal.mjs` · `change-request.mjs` · `emit-findings.mjs` · `scripts/intake-push.mjs` · `scripts/intake-webhook.mjs` · `scripts/intake-pull.mjs` · `scripts/intake-run.mjs` · `scripts/check-signal.mjs` · [config.example.json](config.example.json) · [assets/config.consumer.json](assets/config.consumer.json)
