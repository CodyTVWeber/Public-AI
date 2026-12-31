# Intake

Ends at `.ai/intake/signals.jsonl`. Ranking and the tracker request live in [`request`](../request/README.md). Bug recreate and greenfield mocks live in [`align`](../plan/align/README.md). Full chain: [Flow](../chains/README.md#flow).

| Skill | Does |
| --- | --- |
| [intake](SKILL.md) | Admit signals into `.ai/intake/signals.jsonl` |
| [intake-logs](intake-logs/SKILL.md) | Admit an error log line as a signal |
| [intake-bugs](intake-bugs/SKILL.md) | Admit a bug form as a signal |
| [intake-ci](intake-ci/SKILL.md) | Admit a failed check as a signal |
| [intake-repo-issues](intake-repo-issues/SKILL.md) | Admit one issue-window digest signal per watched repo |

Tiers and transport: [Deterministic first](references/sub-intake.md#deterministic-first) · [Transport](references/sub-intake.md#transport) · [Personal sources](references/sub-intake.md#personal-sources) · `signal.mjs` · `change-request.mjs` · `scripts/intake-push.mjs` · `scripts/intake-pull.mjs` · `scripts/check-signal.mjs` · `scripts/emit-change-request.mjs`
