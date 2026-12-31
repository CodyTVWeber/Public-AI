# Intake

Ends at `.ai/intake/signals.jsonl`. Full chain starts at `request`: [Flow](../chains/README.md#flow).

| Skill | Does |
| --- | --- |
| [intake](SKILL.md) | Admit signals; triage path feeds `request` |
| [intake-logs](intake-logs/SKILL.md) | Admit an error log line as a signal |
| [intake-bugs](intake-bugs/SKILL.md) | Admit a bug form as a signal |
| [intake-ci](intake-ci/SKILL.md) | Admit a failed check as a signal |

Tiers and transport: [Deterministic first](references/sub-intake.md#deterministic-first) · [Transport](references/sub-intake.md#transport) · `scripts/intake-push.mjs` · `scripts/intake-pull.mjs` · `scripts/check-signal.mjs`
