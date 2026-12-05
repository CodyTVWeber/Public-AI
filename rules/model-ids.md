# Model ids

Tier → model per provider, for [pick-model](pick-model.md). IDs churn: check the provider's page before relying on a row; refresh a row and its date on change.

| Provider | Tier | Model | Effort control | Verified |
|---|---|---|---|---|
| Anthropic | `smart` | `claude-opus-5-5` | `output_config.effort` | 2026-12-04 |
| Anthropic | `standard` | `claude-sonnet-5-5` | `output_config.effort` | 2026-12-04 |
| Anthropic | `fast` | `claude-haiku-5-5` | `output_config.effort` | 2026-12-04 |
| OpenAI | `smart` | withheld: version-pin check | `reasoning.effort` | 2026-12-04 |
| OpenAI | `standard` | withheld: version-pin check | `reasoning.effort` | 2026-12-04 |
| OpenAI | `fast` | `gpt-6-luna` | `reasoning.effort` | 2026-12-04 |
| Google | `smart` | `gemini-4-carbon` | thinking level | 2026-12-04 |
| Google | `standard` | `gemini-4-neon` | thinking level | 2026-12-04 |
| Google | `fast` | `gemini-4-hydrogen` | thinking level | 2026-12-04 |
| xAI | `smart` | withheld: version-pin check | none listed | 2026-12-04 |
| xAI | `standard` | withheld: version-pin check | none listed | Not verified: no tier labels; lowest listed price |
| xAI | `fast` | withheld: version-pin check | none listed | Not verified: no small model listed |
| Meta | `smart` | withheld: version-pin check | none listed | 2026-12-04 |
| Meta | `standard` | withheld: version-pin check | none listed | 2026-12-04 |
| Meta | `fast` | withheld: version-pin check | none listed | 2026-12-04 |
| Mistral | `smart` | `mistral-large-4-0` | none listed | 2026-12-04 |
| Mistral | `standard` | `mistral-large-4-0` | none listed | Not verified: no current medium model; Medium 3.5 deprecated |
| Mistral | `fast` | Mistral Small 4 | none listed | Not verified: API id not on the models page |
| DeepSeek | `smart` | `deepseek-v4-pro` | thinking mode | Not verified: pricing page unreachable; id from its search snippet |
| DeepSeek | `standard` | `deepseek-flash` | thinking mode | Not verified: pricing page unreachable; id from its search snippet |
| DeepSeek | `fast` | `deepseek-flash` | thinking off | Not verified: pricing page unreachable; id from its search snippet |
| Claude Code | `smart` | `opus` | `--effort`, agent `effort` | 2026-12-04 |
| Claude Code | `standard` | `sonnet` | `--effort`, agent `effort` | 2026-12-04 |
| Claude Code | `fast` | `haiku` | `--effort`, agent `effort` | 2026-12-04 |
| Cursor | `smart` | Grok 4.7 | slug suffix | Not verified: display name only; docs redirect to Grok Build |
| Cursor | `standard` | Composer 2.5 | slug suffix | Not verified: display name only; docs redirect to Grok Build |
| Cursor | `fast` | Composer 2.5 (Fast) | slug suffix | Not verified: display name only; docs redirect to Grok Build |

- Anthropic: `claude-fable-5-2` sits above Opus for the hardest work; Claude Code alias `fable`
- Meta: the Model API lists the Muse family; no Llama model there. Its `smart` model is preview
- Withheld ids: `scripts/check-privacy.sh` blocks `name-N.N` tokens. Read them from Sources until a `version` line in `.privacyexempt` covers this file
- Cursor and Claude Code spawn slugs and CLI profiles: [implementers](../skills/development/chains/plan-implement-review/references/implementers.md)

## Sources

| Provider | Page |
|---|---|
| Anthropic | https://platform.claude.com/docs/en/models/overview |
| OpenAI | https://developers.openai.com/api/docs/models |
| Google | https://aistudio.google.com/docs/models |
| xAI | https://docs.grok.com/docs/models |
| Meta | https://dev.meta.ai/docs/models.md |
| Mistral | https://docs.mistral.ai/models |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing |
| Claude Code | https://code.claude.com/docs/en/model-config |
| Cursor | https://docs.grok.com/build/agents-window/models-and-pricing |
