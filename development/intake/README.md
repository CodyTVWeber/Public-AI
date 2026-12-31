# Intake

Intake ends at one validated signal on `.ai/intake/signals.jsonl`. `request` reads that queue. Ranking and the tracker request live in [`request`](../request/README.md).

| Skill | Does |
| --- | --- |
| [intake](SKILL.md) | Admit a source as a signal on the queue |
| [intake-logs](intake-logs/SKILL.md) | Admit an error log line as a signal |
| [intake-bugs](intake-bugs/SKILL.md) | Admit a bug form as a signal |
| [intake-ci](intake-ci/SKILL.md) | Admit a failed check as a signal |

Transport and dedupe: [Deterministic first](references/sub-intake.md#deterministic-first) · [Transport](references/sub-intake.md#transport) · `signal.mjs` · `scripts/intake-push.mjs` · `scripts/intake-pull.mjs` · `scripts/check-signal.mjs`
