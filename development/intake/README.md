# Intake

Admit a sub-intake signal. The core writes a dated issue and routes it. Ranking and the tracker request live in [`request`](../request/README.md).

| Skill | Does |
| --- | --- |
| [intake](SKILL.md) | Admit a signal, recreate the issue, write the bug writeup, mock a greenfield surface, route to plan or align |
| [intake-logs](intake-logs/SKILL.md) | Admit an error log line as a signal |
| [intake-bugs](intake-bugs/SKILL.md) | Admit a bug form as a signal; intake writes the bug writeup |
| [intake-ci](intake-ci/SKILL.md) | Admit a failed check as a signal |
| [intake-repo-issues](intake-repo-issues/SKILL.md) | Admit one issue-window digest signal per watched repo |

Transport and dedupe: [Deterministic first](references/sub-intake.md#deterministic-first) · [Transport](references/sub-intake.md#transport) · `scripts/intake-push.mjs` · `scripts/intake-pull.mjs` · `scripts/check-signal.mjs --seen`
