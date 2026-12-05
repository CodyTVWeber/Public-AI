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
| xAI | `standard` | `grok-4.5` | `reasoning_effort` | 2026-12-05 |
| xAI | `fast` | `grok-4.3` | `reasoning_effort` | 2026-12-05 |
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
| Cursor | `smart` | Grok 4.7 | slug suffix | 2026-12-05 |
| Cursor | `standard` | Grok 4.5 | slug suffix | 2026-12-05 |
| Cursor | `fast` | Composer 2.5 | slug suffix | 2026-12-05 |

- xAI pins: `grok-4.7` smart (docs: "for most new work"); `grok-4.5` standard; `grok-4.3` fast, with `grok-4.5` as its escalation. No `grok-4.4` is listed. Skipped `grok-4.6`: same $2/$6 as 4.5 but about 2x the output tokens, so Artificial Analysis cost per index task is $0.84 vs $0.36 for 4.5 (4.7: $2.36 at high). `grok-4.3` ($1.25/$2.50) has no per-task data and a lower Intelligence Index (38 vs 54); weigh it against 4.5 for anything beyond clear steps. Each pin has only a per-version `-latest` alias
- Cursor: `fast` is Composer 2.5, about $0.07 per task (Artificial Analysis) and ahead of `grok-4.3` on Vals Terminal-Bench 2.1 (58.4 vs 41.9); `standard` is Grok 4.5, ahead of Composer on SWE-Bench Pro (64.7 vs 54). Composer is not in the xAI API, so on the API `grok-4.3` stays `fast`. SpaceX owns Cursor and xAI (closed 2026-08-14), which sets availability, not quality
- Frontier, for the pick-model escalation: Anthropic `claude-fable-*` (Claude Code `fable`); OpenAI Astra, already its `smart` row
- Never map `fast` to a "(Fast)" variant: same model on faster infrastructure at a higher price (Composer 2.5 (Fast) $3/$15 vs $0.5/$2.5)
- Meta: the Model API lists the Muse family; no Llama model there. Muse Wonder is preview
- Mistral: Large 4 takes `reasoning_effort` `low` to `high` only
- Cursor and Claude Code spawn slugs and CLI profiles: [implementers](../development/chains/plan-implement-review/references/implementers.md)

## Factors

Per-provider ratings for the [pick-model](pick-model.md) factors, in its order: budget, ability for the task, speed (intelligence is the tier). Relative labels, as of 2026-12-05; cost cells read `fast / standard / smart`. Verify on your own workload before relying on a cell.

| Provider | Budget: cost per task | Ability: best for | Speed |
|---|---|---|---|
| Anthropic, Claude Code | `$` / `$$` / `$$$`; Haiku at high effort is verbose (about 3x GPT-6 Luna output tokens) [c][f] | UI and frontend in an existing codebase, writing, agentic coding [a][b] | fast / medium / Not verified: no figure [g] |
| OpenAI | `$` / `$$` / `$$$`; terse output [h][i] | Matching a spec or screenshot, computer use, charts, frontend [a][a] | medium / Not verified: no figure / Not verified: no figure [g] |
| Google | `$` / `$$` to `$$$` by effort (Neon 28M output tokens at low, 283M at xhigh) / Not verified: no figure [i] | Long context, vision and mixed media (vendor-claimed), cheap exploration [a][b] | fast / Not verified: no figure / Not verified: no figure [g] |
| xAI | `$` / `$$` / `$$$`; per index task 4.5 $0.36, 4.6 $0.84, 4.7 $2.36 [d][l] | Bulk and agentic coding on a budget; UI trails the leaders [a][d] | medium / medium / medium (4.7: about 85 tokens/s, 33-51 s to first token) [d][d] |
| Cursor | `$` / `$$` / `$$$`; Composer 2.5 about $0.07 per task [n] | Composer: everyday coding; Grok 4.5: harder tasks [o][n] | fast / medium / medium (Composer faster than Grok 4.5) [o] |
| Meta | Not verified: not researched | Not verified: not researched | Not verified: not researched |
| Mistral | Not verified: not researched | Not verified: not researched | Not verified: not researched |
| DeepSeek | Not verified: not researched | Not verified: not researched | Not verified: not researched |

- Caching: reads cost 0.1x input on most Claude models (0.05x on Sonnet 5.5 and Opus 5.5) [c], 0.1x on OpenAI [h], 0.25x on Grok 4.7 [e]; changing top-level Claude effort mid-conversation can invalidate the cache [f]
- Batch: 50% off on Claude [c] and OpenAI [h]. Fast, priority, and Grok 4.7 "(Fast)" modes cost 2x or more: never for `fast` [c][h][p]
- Effort: Claude effort scales every output token, tool calls included; lower effort means fewer and terser calls [f]. Claude 4.7 and later tokenizers emit about 30% more tokens for the same text [c]
- Quota: Grok Build's weekly pool covers Grok 4.7, 4.6, 4.5, and Composer 2.5; rates apply beyond it [e]. Claude Code plan quotas: Not verified: not researched

| Key | Source |
|---|---|
| a | https://www.subframe.com/tips/best-ai-model-for-ui-design, https://gate.ai/blog/best-frontend-coding-llms-in-2026-top-7-ai-models-ranked |
| b | https://ofox.ai/blog/gemini-4-neon-vs-claude-opus-5-5-vs-gpt-6-2-sol/ |
| c | https://platform.claude.com/docs/en/about-claude/pricing |
| d | https://artificialanalysis.ai/models/comparisons/grok-4-7-vs-grok-4-6 |
| e | https://docs.grok.com/build/agents-window/models-and-pricing |
| f | https://platform.claude.com/docs/en/build-with-claude/effort |
| g | https://www.requesty.ai/blog/gemini-4-hydrogen-vs-gemini-3-8-flash-luna-terra-haiku-sonnet |
| h | https://developers.openai.com/api/docs/pricing |
| i | https://artificialanalysis.ai/models/gemini-4-neon |
| l | https://artificialanalysis.ai/articles/grok-4-5-brings-spacexai-to-the-the-intelligence-frontier |
| n | https://benchlm.ai/compare/composer-2-5-vs-grok-4-3 |
| o | https://docs.grok.com/build/agents-window/help/models-and-usage/grok-4-5 |
| p | https://docs.grok.com/developers/release-notes |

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
