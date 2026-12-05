# Model ids

Tier → model per provider, for [pick-model](pick-model.md). IDs churn: check the provider's page before relying on a row; refresh a row and its date on change.

Model holds an alias or family name, meaning the newest model of that size. `family-*`: the API has no alias, so send the newest matching id on the Sources page. Pin a version only where the version changes the size class (xAI).

| Provider | Tier | Model | Effort control | Verified |
|---|---|---|---|---|
| Anthropic | `smart` | Opus: newest `claude-opus-*` | `output_config.effort` | 2026-12-05 |
| Anthropic | `standard` | Sonnet: newest `claude-sonnet-*` | `output_config.effort` | 2026-12-05 |
| Anthropic | `fast` | Haiku: newest `claude-haiku-*` | `output_config.effort` | 2026-12-05 |
| OpenAI | `smart` | Astra: newest `gpt-*-astra` | `reasoning.effort` | 2026-12-05 |
| OpenAI | `standard` | Sol: newest `gpt-*-sol` | `reasoning.effort` | 2026-12-05 |
| OpenAI | `fast` | Luna: newest `gpt-*-luna` | `reasoning.effort` | 2026-12-05 |
| Google | `smart` | Carbon: newest `gemini-*-carbon` | thinking level | 2026-12-05 |
| Google | `standard` | Neon: newest `gemini-*-neon` | thinking level | 2026-12-05 |
| Google | `fast` | Hydrogen: newest `gemini-*-hydrogen` | thinking level | 2026-12-05 |
| xAI | `smart` | `grok-4.7` | `reasoning_effort` | 2026-12-05 |
| xAI | `standard` | `grok-4.3` | `reasoning_effort` | Not verified: no tier labels; lowest listed price |
| xAI | `fast` | `grok-4.3` | `reasoning_effort` | Not verified: no small model listed |
| Meta | `smart` | Muse Wonder: newest `muse-wonder-*` | none listed | 2026-12-05 |
| Meta | `standard` | Muse Spark: newest `muse-spark-*` | none listed | 2026-12-05 |
| Meta | `fast` | Muse Ember: newest `muse-ember-*` | none listed | 2026-12-05 |
| Mistral | `smart` | `mistral-large-latest` | `reasoning_effort` | 2026-12-05 |
| Mistral | `standard` | `mistral-large-latest` | `reasoning_effort` | Not verified: no current medium model; Medium 3.5 deprecated |
| Mistral | `fast` | `mistral-small-latest` | `reasoning_effort` | 2026-12-05 |
| DeepSeek | `smart` | Pro: newest `deepseek-*-pro` | thinking mode | Not verified: pricing page unreachable; id from its search snippet |
| DeepSeek | `standard` | `deepseek-flash` | thinking mode | Not verified: pricing page unreachable; id from its search snippet |
| DeepSeek | `fast` | `deepseek-flash` | thinking off | Not verified: pricing page unreachable; id from its search snippet |
| Claude Code | `smart` | `opus` | `--effort`, agent `effort` | 2026-12-05 |
| Claude Code | `standard` | `sonnet` | `--effort`, agent `effort` | 2026-12-05 |
| Claude Code | `fast` | `haiku` | `--effort`, agent `effort` | 2026-12-05 |
| Cursor | `smart` | Grok 4.7 | slug suffix | Not verified: display name only; docs redirect to Grok Build |
| Cursor | `standard` | Composer 2.5 | slug suffix | Not verified: display name only; docs redirect to Grok Build |
| Cursor | `fast` | Composer 2.5 | slug suffix | Not verified: display name only; docs redirect to Grok Build |

- xAI pins: `grok-4.7` has a larger base than `grok-4.6` at the same price; `grok-4.3` is the cheaper "fast, reliable" model. Each has only a per-version `-latest` alias
- Frontier, for the pick-model escalation: Anthropic `claude-fable-*` (Claude Code `fable`); OpenAI Astra, already its `smart` row
- Never map `fast` to a "(Fast)" variant: same model on faster infrastructure at a higher price (Composer 2.5 (Fast) $3/$15 vs $0.5/$2.5)
- Meta: the Model API lists the Muse family; no Llama model there. Muse Wonder is preview
- Mistral: Large 4 takes `reasoning_effort` `low` to `high` only
- Cursor and Claude Code spawn slugs and CLI profiles: [implementers](../skills/development/chains/plan-implement-review/references/implementers.md)

## Sources

| Provider | Page |
|---|---|
| Anthropic | https://platform.claude.com/docs/en/models/overview |
| OpenAI | https://developers.openai.com/api/docs/models |
| Google | https://aistudio.google.com/docs/models |
| xAI | https://docs.grok.com/docs/models |
| xAI sizes | https://docs.grok.com/build/agents-window/help/models-and-usage/grok-4-7 |
| Meta | https://dev.meta.ai/docs/models.md |
| Mistral | https://docs.mistral.ai/models |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing |
| Claude Code | https://code.claude.com/docs/en/model-config |
| Cursor | https://docs.grok.com/build/agents-window/models-and-pricing |
