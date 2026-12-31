# Intake

The layer in front of align. A sub-intake prints a signal. The core writes a dated issue and routes it. That route is the next input.

| Skill | Does |
| --- | --- |
| [intake](SKILL.md) | Triage any source (dedupe, classify, rank, yes, `request`); admit a signal's dated issue and route to plan or align |
| [intake-logs](intake-logs/SKILL.md) | Admit an error log line as a signal |
| [intake-bugs](intake-bugs/SKILL.md) | Admit a bug form as a signal |
| [intake-ci](intake-ci/SKILL.md) | Admit a failed check as a signal |

Transport and dedupe: [Deterministic first](references/sub-intake.md#deterministic-first) · [Transport](references/sub-intake.md#transport) · `scripts/intake-push.mjs` · `scripts/intake-pull.mjs` · `scripts/check-signal.mjs --seen`
