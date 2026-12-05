# Glossary

Overloaded terms in this pack. One meaning per row. Rule: [glossary-overloaded-terms](../rules/glossary-overloaded-terms.md).

## AI files

Files that support, shape, and enforce how the AI behaves.

| Scope | Means |
|---|---|
| This pack | Instruction and enforcement together. Instruction: rules, skills, entry files (`AGENTS.md`, vendor redirects), prompts, templates, catalogs. Enforcement: hooks (adapters and settings), linting (analyzers, git hooks, CI), privacy and size gates |
| Density | The same files as a writing surface: short, one-screen, skim-able |
| Casual | Files the AI generated. Not this term |

Kinds: **rules** (always-on floors), **skills** (procedures), **hooks** (when a check fires; adapters and settings fold in), **linting** (scripts that fail a miss; CI is the same scripts later). Enforcement is the skeleton those files wrap ([muscles-and-skeleton](../rules/muscles-and-skeleton.md)).

Not AI files: product code, plan docs, tests of the checks, install records (`.ai/guardrails.json`).

Misleading names: **AI guardrails** as a synonym (drops skills; the setup-repo heading is the floors). **Agent files** in `AGENTS.md` means vendor redirects, not this set.

## AI guardrails

| Scope | Means |
|---|---|
| setup-repo / AGENTS section | Installed floors: rules, analyzer, git and agent hooks, CI, the pasted AGENTS heading |
| Narrow | The enforcement half of AI files (hooks, lint, CI) named as if it were the whole |
| Casual | The whole of AI files. Use **AI files** |

## Agent files

| Scope | Means |
|---|---|
| AGENTS.md pointers | Vendor entry files that only redirect (`CLAUDE.md`, `GEMINI.md`) |
| Casual | AI files. Use **AI files** |
